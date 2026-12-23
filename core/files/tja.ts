// A .tja: one text with every difficulty of a song, a line of digits for each
// bar.
import { MARK, games_note } from "../games/index.ts";
import
{
	timing_bar_tick, timing_meter_at, timing_meter_ticks,
} from "../timing/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type
{
	t_chart, t_effect, t_meter, t_note, t_tempo, t_timing,
} from "../../shared/index.ts";
import
{
	NO_META, WHOLE, files_effects, files_float, files_line,
	files_name, files_num, files_retime,
} from "./files_shared.ts";
import type { t_file, t_read, t_sheet } from "./files_shared.ts";

const COURSES = ["Easy", "Normal", "Hard", "Oni", "Edit"];
/* a bar is written with this many digits at most */
const DIGITS_MOST = 3840;
/* a mark this near to a digit is on it, ticks */
const ON_IT = 0.75;
/* the end of a roll is this much before a note that starts there, ticks */
const APART = BEAT_TICKS / 48;

/* a digit or a command line, and where */
type t_mark =
	{ readonly tick: number; readonly text: string; readonly is_cmd: boolean };

/* the course a difficulty is: by its name, else the usual hard one */
export function tja_course(name: string): string
{
	const known: [RegExp, string][] = [[/easy|kantan/i, "Easy"],
		[/normal|futsuu/i, "Normal"], [/hard|muzukashii/i, "Hard"],
		[/edit|ura|inner/i, "Edit"]];

	return known.find(([like]) => like.test(name))?.[1] ?? "Oni";
}

function digit_of(note: t_note): string
{
	const is_big = (note.marks & MARK.big) !== 0;
	const small = { don: "1", ka: "2", roll: "5", balloon: "7" };
	const large = { don: "3", ka: "4", roll: "6", balloon: "7" };

	return (is_big ? large : small)[note.kind as keyof typeof small];
}

/* every digit and every command, in order; commands before the digit on the
 * same place */
function marks_of(chart: t_chart, timing: t_timing): t_mark[]
{
	const out: t_mark[] = [];
	const cmd = (tick: number, text: string): number =>
		out.push({ tick, text, is_cmd: true });
	const starts = new Set(chart.notes.map((n) => n.at));

	/* 1. tempos, speeds, go-go */
	for (const { tick, bpm } of timing.tempos ?? [])
		cmd(tick, `#BPMCHANGE ${files_num(bpm)}`);
	let speed = 1, is_hot = false;

	for (const e of chart.effects)
	{
		if (e.speed !== speed)
			cmd(e.tick, `#SCROLL ${files_num(e.speed)}`);
		if (e.is_hot !== is_hot)
			cmd(e.tick, e.is_hot ? "#GOGOSTART" : "#GOGOEND");
		({ speed, is_hot } = e);
	}
	/* 2. the notes; a long one has an end */
	for (const note of chart.notes)
	{
		out.push({ tick: note.at, text: digit_of(note), is_cmd: false });
		if (note.to > note.at)
			out.push({ text: "8", is_cmd: false,
				tick: note.to - (starts.has(note.to) ? APART : 0) });
	}
	return out.sort((a, b) => a.tick - b.tick
		|| Number(b.is_cmd) - Number(a.is_cmd));
}

/* the least digits a bar can have with every mark on one of them. A place on
 * a grid that no tick is on was rounded by half a tick: that is near enough.
 * When there is none, the count that is nearest to all of them */
function digits_for(marks: readonly t_mark[], start: number,
	long: number): number
{
	let best = DIGITS_MOST, best_off = Infinity;

	for (let count = 1; count <= DIGITS_MOST && best_off > ON_IT; count++)
	{
		/* 1. how far the worst of them is off, given up when that is more */
		const step = long / count;
		let off = 0;

		for (let i = 0; i < marks.length && off < best_off; i++)
		{
			const at = (marks[i].tick - start) / step;

			/* the bar's end is no digit of it */
			off = Math.max(off, Math.round(at) >= count ? Infinity
				: Math.abs(at - Math.round(at)) * step);
		}
		/* 2. the first that is better */
		if (off < best_off)
			[best, best_off] = [count, off];
	}
	return best;
}

/* one bar: digits on the coarsest grid that has them all, cut where a
 * command is */
function bar_lines(marks: readonly t_mark[], start: number,
	long: number): string[]
{
	/* 1. the grid */
	const count = digits_for(marks, start, long), step = long / count;
	const digits = new Array<string>(count).fill("0");
	const cmds: { at: number; text: string }[] = [];

	for (const { tick, text, is_cmd } of marks)
	{
		const at = Math.min(count - 1, Math.round((tick - start) / step));

		if (is_cmd)
			cmds.push({ at, text });
		else
			digits[at] = text;
	}
	/* 2. an empty bar is only a comma */
	if (cmds.length === 0 && digits.every((d) => d === "0"))
		return [","];
	const lines: string[] = [];
	let from = 0;

	for (const { at, text } of cmds)
	{
		if (at > from)
			lines.push(digits.slice(from, at).join(""));
		lines.push(text);
		from = at;
	}
	return [...lines, `${digits.slice(from).join("")},`];
}

function course_lines(sheet: t_sheet, chart: t_chart): string[]
{
	/* 1. the head */
	const { timing } = sheet, marks = marks_of(chart, timing);
	const balloons = chart.notes.filter((n) => n.kind === "balloon")
		.map((n) => n.hits);
	const lines = [`COURSE:${tja_course(chart.name)}`,
		`LEVEL:${Math.round(chart.level)}`, `BALLOON:${balloons.join(",")}`,
		"", "#START"];
	const last = marks[marks.length - 1]?.tick ?? 0;

	/* 2. bar by bar */
	for (let bar = 0, i = 0; timing_bar_tick(timing, bar) <= last; bar++)
	{
		const start = timing_bar_tick(timing, bar), from = i;
		const end = timing_bar_tick(timing, bar + 1);
		const meter = timing_meter_at(timing, bar);

		if (meter.bar === bar && (bar > 0 || meter.num !== meter.den))
			lines.push(`#MEASURE ${meter.num}/${meter.den}`);
		while (i < marks.length && marks[i].tick < end)
			i++;
		lines.push(...bar_lines(marks.slice(from, i), start, end - start));
	}
	return [...lines, "#END", ""];
}

export function tja_write(sheet: t_sheet): t_file[]
{
	const { meta, timing, rate } = sheet;
	const head = [`TITLE:${files_line(meta.title)}`,
		`SUBTITLE:--${files_line(meta.artist)}`,
		`BPM:${files_num(timing.bpm)}`, `WAVE:${sheet.audio}`,
		`OFFSET:${files_num(-timing.offset / rate)}`,
		...meta.preview < 0 ? []
			: [`DEMOSTART:${files_num(meta.preview / rate, 3)}`],
		`MAKER:${files_line(meta.creator)}`, ""];

	return [{ name: `${files_name(meta.title)}.tja`,
		text: [...head, ...sheet.charts.flatMap((c) => course_lines(sheet, c))]
			.join("\r\n") }];
}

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
	/* a part of a branch that is not read */
	is_other: boolean;
	readonly lost: Set<string>;
};
/* digits, and commands between them, of the bar being read */
type t_cell = string | { readonly cmd: string };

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
	/* 2. of a branch only the hardest way is read */
	if (line.startsWith("#BRANCHSTART"))
		w.lost.add("a branch: only its master way is read");
	if (/^#[NE]\b/.test(line))
		w.is_other = true;
	if (/^#(M\b|BRANCHEND)/.test(line))
		w.is_other = false;
	return /^#([NEM]\b|BRANCH|SECTION|LEVELHOLD|BARLINE|LYRIC|START)/
		.test(line);
}

type t_course = Omit<t_chart, "id"> & { readonly timing: t_timing };

function read_course(head: ReadonlyMap<string, string>,
	body: readonly string[], start: t_timing, lost: Set<string>): t_course
{
	/* 1. digit by digit */
	const w: t_walk = { tick: 0, bar: 0, meter: WHOLE, notes: [],
		effects: [], tempos: [], meters: [], open: null, bpm: start.bpm,
		balloons: (head.get("BALLOON") ?? "").split(/[,\s]+/)
			.filter((n) => n !== "").map((n) => files_float(n, 5)),
		is_other: false, lost };
	let cells: t_cell[] = [];

	for (const line of body)
	{
		if (cells.length === 0 && line.startsWith("#") && bar_command(w, line))
			continue;
		if (line.startsWith("#"))
			cells.push({ cmd: line });
		for (const c of line.startsWith("#") || w.is_other ? "" : line)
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

	return { game: "tja", name: by_number ?? name, keys: 4, rules: {},
		level: files_float(head.get("LEVEL"), 1),
		notes: w.notes.sort((a, b) => a.at - b.at),
		effects: files_effects(w.effects),
		timing: { ...start, bpm: first?.bpm ?? start.bpm,
			tempos: w.tempos.filter((t) => t.tick > 0),
			meters: w.meters } };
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
			courses.push(read_course(head, body, start(), lost));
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
