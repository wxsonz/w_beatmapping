// A .tja read: every difficulty in it, with all ways of its branches. What
// people write by hand is taken as it is meant.
import { branches_take } from "../branches/index.ts";
import { MARK, games_note } from "../games/index.ts";
import { timing_meter_ticks } from "../timing/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type
{
	t_chart, t_effect, t_meter, t_note, t_tempo, t_timing, t_way, t_way_part,
} from "../../shared/index.ts";
import
{
	NO_META, WHOLE, files_effects, files_float, files_retime,
} from "./files_shared.ts";
import type { t_read } from "./files_shared.ts";

/* reading: where a course has got to */
type t_walk =
{
	tick: number;
	bar: number;
	meter: number;
	readonly notes: t_note[];
	readonly effects: t_effect[];
	readonly tempos: t_tempo[];
	readonly meters: t_meter[];
	/* the roll that has no end yet */
	open: t_note | null;
	readonly balloons: number[];
	bpm: number;
	/* each branch's rule, start and end; and where counting starts anew */
	readonly branches: { rule: string; at: number; to: number;
		section: number }[];
	section: number;
	readonly lost: Set<string>;
};
/* digits, and commands between them, of the bar being read */
type t_cell = string | { readonly cmd: string };

/* a line of our own: so many balloons were in the ways left out here */
const SKIP = "#_SKIP";
const COURSES = ["Easy", "Normal", "Hard", "Oni", "Edit"];
const HOT = { tick: 0, speed: 1, is_hot: false };
const KINDS: Record<string, t_note["kind"]> =
{
	1: "don", 2: "ka", 3: "don", 4: "ka", 5: "roll", 6: "roll",
	7: "balloon", 9: "balloon", A: "don", B: "ka",
};

function command(w: t_walk, line: string, tick: number): void
{
	/* 1. its word and its number */
	const [, word, rest] = /^#(\w+)\s*(.*)$/.exec(line) ?? [];
	const now = w.effects[w.effects.length - 1] ?? HOT;

	if (word === "BPMCHANGE")
	{
		w.bpm = files_float(rest, w.bpm);
		w.tempos.push({ tick, bpm: w.bpm });
	}
	else if (word === "SCROLL")
		w.effects.push({ ...now, tick, speed: files_float(rest, 1) });
	else if (word === "GOGOSTART" || word === "GOGOEND")
		w.effects.push({ ...now, tick, is_hot: word === "GOGOSTART" });
	/* 2. a wait: the beat's quarter before it is stretched */
	else if (word === "DELAY" && tick > 0)
	{
		const quarter = Math.min(tick, BEAT_TICKS / 4);
		const secs = (quarter / BEAT_TICKS) * (60 / w.bpm);
		const bent = secs + files_float(rest);

		if (bent > 0.001)
			w.tempos.push({ tick: tick - quarter, bpm: (60 * quarter)
				/ BEAT_TICKS / bent }, { tick, bpm: w.bpm });
	}
}

function put_digit(w: t_walk, digit: string, tick: number): void
{
	const kind = KINDS[digit];

	/* 1. the end of a roll */
	if (digit === "8" && w.open)
	{
		w.notes.push({ ...w.open, to: Math.max(w.open.at + 1, tick) });
		w.open = null;
	}
	if (!kind || w.open)
		return;
	/* 2. a note, or the start of one */
	const note = games_note({ kind, at: tick,
		marks: "346AB".includes(digit) ? MARK.big : 0 });

	if (kind === "roll" || kind === "balloon")
		w.open = { ...note, hits: kind === "balloon"
			? w.balloons.shift() ?? 5 : 0 };
	else
		w.notes.push(note);
}

/* a bar is over: its digits are spread over it */
function end_bar(w: t_walk, cells: readonly t_cell[]): void
{
	const count = cells.filter((c) => typeof c === "string").length || 1;
	const step = w.meter / count;
	let i = 0;

	/* 1. the digits share the bar, commands stand between them */
	for (const cell of cells)
	{
		const tick = Math.round(w.tick + i * step);

		if (typeof cell !== "string")
			command(w, cell.cmd, tick);
		else
		{
			put_digit(w, cell, tick);
			i++;
		}
	}
	/* 2. the next bar */
	w.tick += w.meter;
	w.bar++;
}

/* commands that count for the whole bar; true when it was one */
function bar_command(w: t_walk, line: string): boolean
{
	const meter = /^#MEASURE\s+([\d.]+)\s*\/\s*([\d.]+)/.exec(line);

	/* 1. the meter */
	if (meter)
	{
		const num = Math.max(1, files_float(meter[1], 4));
		const den = files_float(meter[2], 4) || 4;
		/* a whole is two halves; what is no meter is so many 16ths */
		const twice = den === 1 ? 2 : 1;
		const one = [1, 2, 4, 8, 16].includes(den) && Number.isInteger(num)
			? { num: num * twice, den: den * twice }
			: { num: Math.max(1, Math.round((num / den) * 16)), den: 16 };

		w.meters.push({ bar: w.bar, ...one });
		w.meter = timing_meter_ticks({ bar: 0, ...one });
		return true;
	}
	/* 2. where a branch is; what is in it comes as in any other place */
	const [, branch, rule] = /^#(BRANCHSTART|BRANCHEND|SECTION)\s*(.*)$/
		.exec(line) ?? [];
	const open = w.branches.at(-1);

	if (branch === "SECTION")
		w.section = w.tick;
	if (branch === "BRANCHSTART")
	{
		w.branches.push({ rule, at: w.tick, to: -1, section: w.section });
		w.section = -1;
	}
	if (branch === "BRANCHEND" && open)
		open.to = w.tick;
	if (line.startsWith("#LEVELHOLD"))
		w.lost.add("a way that is held to the end");
	return branch !== undefined
		|| /^#(LEVELHOLD|BARLINE|LYRIC|START)/.test(line);
}

/* a course's lines: those that all ways have, and the branches' */
type t_piece = readonly string[] | { readonly rule: string;
	readonly ways: Map<t_way, string[]> };

function pieces_of(body: readonly string[]): t_piece[]
{
	const out: t_piece[] = [];
	let same: string[] = [], branch: Extract<t_piece, { rule: string }> | null
		= null, lines: string[] = same;

	out.push(same);
	for (const line of body)
	{
		const way = /^#([NEM])\b/.exec(line)?.[1].toLowerCase() as t_way;

		/* 1. a branch ends where it says, or where the next one starts */
		if (/^#BRANCH(START|END)/.test(line))
		{
			branch = line.startsWith("#BRANCHEND") ? null
				: { rule: line.slice(12).trim(), ways: new Map() };
			same = [];
			out.push(...branch ? [branch, same] : [same]);
			lines = same;
		}
		else if (branch && way)
		{
			/* 2. the lines that come belong to this way */
			lines = branch.ways.get(way) ?? [];
			branch.ways.set(way, lines);
		}
		else
			lines.push(line);
	}
	return out;
}

/* the balloons in there: their hits are in one list, in the file's order */
function balloons_in(lines: readonly string[]): number
{
	let is_open = false, count = 0;

	for (const c of lines.filter((l) => !l.startsWith("#")).join(""))
	{
		if (!is_open && "79".includes(c))
			count++;
		is_open = c === "8" ? false : is_open || "5679".includes(c);
	}
	return count;
}

/* one way through all of it, as if there were no other. A way that a branch
 * does not have goes as the hardest that it has */
function lines_of(pieces: readonly t_piece[], way: t_way): string[]
{
	return pieces.flatMap((piece) =>
	{
		if (!("rule" in piece))
			return piece;
		const own = [way, "m", "e", "n"].find((one) =>
			piece.ways.has(one as t_way));

		return [`#BRANCHSTART ${piece.rule}`,
			...[...piece.ways].flatMap(([one, lines]) => one === own ? lines
				: [`${SKIP} ${balloons_in(lines)}`]), "#BRANCHEND"];
	});
}

type t_course = Omit<t_chart, "id"> & { readonly timing: t_timing };
type t_course_of = { readonly head: ReadonlyMap<string, string>;
	readonly start: t_timing; readonly lost: Set<string> };
type t_walked = { readonly course: t_course; readonly end: number;
	readonly branches: t_walk["branches"] };

function read_way({ head, start, lost }: t_course_of,
	body: readonly string[], way: t_way): t_walked
{
	/* 1. digit by digit; each way may have its own list of balloons */
	const own = head.get({ n: "BALLOONNOR", e: "BALLOONEXP",
		m: "BALLOONMAS" }[way]);
	const w: t_walk = { tick: 0, bar: 0, meter: WHOLE, notes: [],
		effects: [], tempos: [], meters: [], open: null, bpm: start.bpm,
		balloons: (own ?? head.get("BALLOON") ?? "").split(/[,\s]+/)
			.filter((n) => n !== "").map((n) => files_float(n, 5)),
		branches: [], section: -1, lost };
	let cells: t_cell[] = [];

	for (const line of body)
	{
		if (line.startsWith(SKIP))
			w.balloons.splice(0, own === undefined
				? Number(line.slice(SKIP.length)) : 0);
		/* a branch starts there even when the comma before it was forgotten */
		const is_bars = line.startsWith("#") && (cells.length === 0
			|| line.startsWith("#BRANCH"));

		if (line.startsWith(SKIP) || (is_bars && bar_command(w, line)))
			continue;
		if (line.startsWith("#"))
			cells.push({ cmd: line });
		for (const c of line.startsWith("#") ? "" : line)
		{
			if (c === ",")
			{
				end_bar(w, cells);
				cells = [];
			}
			else if (/[0-9A-F]/.test(c))
				cells.push(c);
		}
	}
	/* 2. as a chart */
	const name = head.get("COURSE") ?? "Oni";
	const by_number = COURSES[Number(name)];
	const first = w.tempos.findLast((t) => t.tick === 0);

	return { branches: w.branches, end: w.tick, course: {
		game: "tja", name: by_number ?? name, keys: 4, rules: {},
		level: files_float(head.get("LEVEL"), 1),
		notes: w.notes.sort((a, b) => a.at - b.at),
		effects: files_effects(w.effects),
		timing: { ...start, bpm: first?.bpm ?? start.bpm,
			tempos: w.tempos.filter((t) => t.tick > 0),
			meters: w.meters } } };
}

/* the master way, and in its branches the others: each is read with its own
 * tempos, then put where it sounds */
function read_course(of: t_course_of, body: readonly string[],
	rate: number): t_course
{
	const pieces = pieces_of(body);
	const main = read_way(of, lines_of(pieces, "m"), "m");
	const { course, branches } = main;
	const part = (way: t_way, i: number): t_way_part =>
		branches_take(others[way].course, { ...branches[i],
			...others[way].branches[i] });

	/* 1. most have none */
	if (branches.length === 0)
		return course;
	const others = { m: main,
		n: read_way(of, lines_of(pieces, "n"), "n"),
		e: read_way(of, lines_of(pieces, "e"), "e") };
	const to_main = (way: t_way, i: number): t_way_part =>
	{
		return branches_take(files_retime({ ...course, ...part(way, i) },
			{ from: others[way].course.timing, to: course.timing, rate }),
			{ at: branches[i].at - 1, to: ends[i] });
	};
	/* 2. ways should be as long as each other. Where one is not, it is cut
	 * where the master way ends, but not when that is the end of all */
	const longest = Math.max(...Object.values(others).map((o) => o.end));
	const ends = branches.map((b) => b.to === main.end ? longest : b.to);

	/* 3. a branch without a bar is none */
	return { ...course, way: "m", branches: branches.map((b, i) => ({ ...b,
		to: ends[i], ways:
			{ n: to_main("n", i), e: to_main("e", i), m: to_main("m", i) } }))
		.filter((b) => b.to > b.at) };
}

export function tja_read(text: string, rate: number): t_read | null
{
	/* 1. the head's lines, and a course for each #START */
	const head = new Map<string, string>(), courses: t_course[] = [];
	const lost = new Set<string>();
	let body: string[] | null = null;
	const start = (): t_timing => ({ bpm: files_float(head.get("BPM"), 120),
		offset: Math.round(-files_float(head.get("OFFSET")) * rate) });

	for (const raw of text.replace(/^\ufeff/, "").split(/\r?\n/))
	{
		const line = raw.replace(/\/\/.*$/, "").trim();
		const [, key, value] = /^([A-Z0-9]+):(.*)$/.exec(line) ?? [];

		if (line.startsWith("#START"))
			body = /P2/.test(line) ? null : [];
		else if (line.startsWith("#END") && body)
		{
			courses.push(read_course({ head, start: start(), lost }, body,
				rate));
			body = null;
		}
		else if (body)
			body.push(line);
		else if (key)
			head.set(key, value.trim());
	}
	if (courses.length === 0)
		return null;
	/* 2. all on the first one's timing */
	const { timing } = courses[0];
	const demo = files_float(head.get("DEMOSTART"), -1);

	return { timing, audio: head.get("WAVE") ?? "", lost: [...lost],
		meta: { ...NO_META,
			title: head.get("TITLEJA") ?? head.get("TITLE") ?? "",
			artist: (head.get("SUBTITLE") ?? "").replace(/^(--|\+\+)/, ""),
			creator: head.get("MAKER") ?? "",
			preview: demo < 0 ? -1 : Math.round(demo * rate) },
		charts: courses.map(({ timing: from, ...chart }) =>
			files_retime(chart, { from, to: timing, rate })) };
}
