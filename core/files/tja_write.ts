// A .tja written: one text with every difficulty of a song, a line of digits
// for each bar.
import
{
	BRANCH_WAYS, branches_at, branches_show, branches_take,
} from "../branches/index.ts";
import { MARK } from "../games/index.ts";
import
{
	timing_bar_of, timing_bar_tick, timing_meter_at,
} from "../timing/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type
{
	t_branch, t_chart, t_effect, t_note, t_timing, t_way,
} from "../../shared/index.ts";
import
{
	files_line, files_name, files_num,
} from "./files_shared.ts";
import type { t_file, t_sheet } from "./files_shared.ts";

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

/* after a branch a player may come from any of its ways: how fast it is and
 * whether it is go-go is said there, though nothing changes */
function said_again(effects: readonly t_effect[],
	again: ReadonlySet<number>): t_effect[]
{
	return [...effects, ...[...again].filter((tick) =>
		!effects.some((e) => e.tick === tick)).map((tick) =>
		({ ...effects.findLast((e) => e.tick < tick)
			?? { speed: 1, is_hot: false }, tick }))]
		.sort((a, b) => a.tick - b.tick);
}

/* every digit and every command, in order; commands before the digit on the
 * same place */
function marks_of(chart: t_chart, timing: t_timing,
	again: ReadonlySet<number>): t_mark[]
{
	const out: t_mark[] = [];
	const cmd = (tick: number, text: string): number =>
		out.push({ tick, text, is_cmd: true });
	const starts = new Set(chart.notes.map((n) => n.at));

	/* 1. tempos, speeds, go-go */
	for (const { tick, bpm } of timing.tempos ?? [])
		cmd(tick, `#BPMCHANGE ${files_num(bpm)}`);
	let speed = 1, is_hot = false;

	for (const e of said_again(chart.effects, again))
	{
		const is_said = again.has(e.tick);

		if (e.speed !== speed || is_said)
			cmd(e.tick, `#SCROLL ${files_num(e.speed)}`);
		if (e.is_hot !== is_hot || is_said)
			cmd(e.tick, e.is_hot ? "#GOGOSTART" : "#GOGOEND");
		({ speed, is_hot } = e);
	}
	/* 2. the notes; a long one has an end */
	for (const note of chart.notes)
	{
		out.push({ tick: note.at, text: digit_of(note), is_cmd: false });
		if (note.to > note.at)
		{
			/* it ends before its branch does: what is after that belongs to
			 * all ways */
			const cut = (branches_at(chart, note.at)?.to ?? Infinity) - APART;

			out.push({ text: "8", is_cmd: false, tick: Math.min(cut,
				note.to - (starts.has(note.to) ? APART : 0)) });
		}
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

/* one way through the chart: the bars from one to another, not with it */
type t_lane_of = { readonly chart: t_chart; readonly marks: readonly t_mark[] };

function lines_between(timing: t_timing, { marks }: t_lane_of,
	[from, to]: readonly [number, number],
	sections: ReadonlySet<number>): string[]
{
	const lines: string[] = [];

	for (let bar = from; bar < to; bar++)
	{
		/* 1. what counts for the whole bar, then its digits */
		const start = timing_bar_tick(timing, bar);
		const end = timing_bar_tick(timing, bar + 1);
		const meter = timing_meter_at(timing, bar);

		if (sections.has(bar) && (bar > from || from === 0))
			lines.push("#SECTION");
		if (meter.bar === bar && (bar > 0 || meter.num !== meter.den))
			lines.push(`#MEASURE ${meter.num}/${meter.den}`);
		lines.push(...bar_lines(marks.filter((m) =>
			m.tick >= start && m.tick < end), start, end - start));
	}
	return lines;
}

/* a stretch of the course: one way, or a branch with three */
type t_stretch = { readonly from: number; readonly to: number;
	readonly branch: t_branch | null };

function stretches_of(chart: t_chart, timing: t_timing,
	last: number): t_stretch[]
{
	/* on whole bars, and all of the branch: what is in a bar beside it comes
	 * along, as every way has that too */
	const bar_at = (tick: number, by: 1 | -1): number =>
		by * Math.ceil(by * timing_bar_of(timing, tick) - 1e-6);
	const out: t_stretch[] = [];
	let from = 0;

	/* 1. what is before each branch, and the branch; then the rest */
	for (const branch of chart.branches ?? [])
	{
		const at = Math.max(from, bar_at(branch.at, -1));

		out.push({ from, to: at, branch: null },
			{ from: at, to: Math.max(at, bar_at(branch.to, 1)), branch });
		from = Math.max(at, bar_at(branch.to, 1));
	}
	return [...out, { from, to: Math.max(from, last + 1), branch: null }];
}

function course_lines(sheet: t_sheet, chart: t_chart): string[]
{
	/* 1. the chart in each of its ways */
	const { timing } = sheet, branches = chart.branches ?? [];
	const again = new Set(branches.filter((b) => BRANCH_WAYS.some(
		({ way }) => b.ways[way].effects.length > 0) || branches_take(
		chart, b).effects.length > 0).map((b) => b.to));
	const lane = (way: t_way): t_lane_of =>
	{
		const one = branches_show(chart, way);

		return { chart: one, marks: marks_of(one, timing, again) };
	};
	const lanes = { n: lane("n"), e: lane("e"), m: lane("m") };
	const last = Math.max(0, ...Object.values(lanes).map(({ marks }) =>
		Math.floor(timing_bar_of(timing, marks.at(-1)?.tick ?? 0) + 1e-9)));
	const sections = new Set(branches.filter((b) => b.section >= 0)
		.map((b) => Math.round(timing_bar_of(timing, b.section))));
	const lines: string[] = [], balloons: number[] = [];

	/* 2. stretch by stretch; the balloons are counted as they are written */
	const put = (one: t_lane_of, { from, to }: t_stretch): void =>
	{
		const at = timing_bar_tick(timing, from);
		const end = timing_bar_tick(timing, to);

		balloons.push(...one.chart.notes.filter((n) => n.kind === "balloon"
			&& n.at >= at && n.at < end).map((n) => n.hits));
		lines.push(...lines_between(timing, one, [from, to], sections));
	};

	for (const one of stretches_of(chart, timing, last))
	{
		if (sections.has(one.from) && one.from > 0)
			lines.push("#SECTION");
		if (one.branch)
			lines.push(`#BRANCHSTART ${files_line(one.branch.rule)}`);
		for (const { way } of one.branch ? BRANCH_WAYS : [])
		{
			lines.push(`#${way.toUpperCase()}`);
			put(lanes[way], one);
		}
		if (one.branch)
			lines.push("#BRANCHEND");
		else
			put(lanes.m, one);
	}
	/* 3. the head */
	return [`COURSE:${tja_course(chart.name)}`,
		`LEVEL:${Math.round(chart.level)}`, `BALLOON:${balloons.join(",")}`,
		"", "#START", ...lines, "#END", ""];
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
