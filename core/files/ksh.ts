// .ksh: an SDVX chart for K-Shoot MANIA and the like, a row of characters for
// each step of time. https://github.com/kshootmania/ksm-chart-format
import { MARK, SDVX, games_note } from "../games/index.ts";
import
{
	timing_bar_tick, timing_meter_at, timing_meter_ticks,
} from "../timing/index.ts";
import type
{
	t_chart, t_meter, t_note, t_point, t_tempo, t_timing,
} from "../../shared/index.ts";
import
{
	NO_META, WHOLE, files_float, files_gcd, files_in_order, files_line,
	files_name, files_num, files_table,
} from "./files_shared.ts";
import type { t_file, t_read, t_sheet } from "./files_shared.ts";

/* the format counts 192 steps in a whole note; a laser that moves in 6 of
 * them or less is a slam */
const UNIT = WHOLE / 192;
const SLAM = 6;
const PLACES = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmno";
const LEVELS = ["light", "challenge", "extended", "infinite"];

/* a run on a lane in steps, a laser with where it is at each point */
type t_run = { readonly from: number; readonly to: number;
	readonly points: readonly { readonly at: number; readonly x: number }[];
	readonly is_wide: boolean };

function run_of(note: t_note): t_run
{
	/* 1. slams take their 6 steps, less where the next point is nearer */
	const from = Math.round(note.at / UNIT);
	const points: { at: number; x: number }[] = [];

	note.path.forEach((p, i) =>
	{
		const was = points[points.length - 1];
		const next = note.path.slice(i + 1).find((q) => q.tick > p.tick);
		const room = next ? Math.round((next.tick - p.tick) / UNIT) : Infinity;
		const at = from + Math.round(p.tick / UNIT);

		points.push({ x: Math.round(p.x), at: was && at <= was.at
			? was.at + Math.max(1, Math.min(SLAM, room >> 1)) : at });
	});
	return { from, points, is_wide: (note.marks & MARK.wide) !== 0,
		to: points[points.length - 1]?.at ?? Math.round(note.to / UNIT) };
}

/* two runs that touch would be read as one: the first ends a little sooner */
function apart(runs: readonly t_run[]): t_run[]
{
	return runs.map((run, i) =>
	{
		const next = runs[i + 1];

		return !next || run.points.length > 0 || run.to < next.from
			|| run.to === run.from ? run : { ...run, to: next.from
				- Math.max(1, Math.min(SLAM, (next.from - run.from) >> 1)) };
	});
}

/* what a lane shows at a step */
function letter(runs: readonly t_run[], lane: number, at: number): string
{
	const run = runs.find((r) => at >= r.from
		&& (r.points.length > 0 || r.to === r.from ? at <= r.to : at < r.to));
	const is_fx = lane >= SDVX.fx;

	/* 1. a laser: a place, a line that goes on, or nothing */
	if (lane >= SDVX.laser)
	{
		const point = run?.points.find((p) => p.at === at);

		if (point)
			return PLACES[Math.max(0, Math.min(50, point.x))];
		return run ? ":" : "-";
	}
	/* 2. a button: hit, held or nothing, the two signs swapped for FX */
	if (!run)
		return "0";
	return (run.to === run.from) !== is_fx ? "1" : "2";
}

type t_ask = { readonly sheet: t_sheet;
	readonly lanes: readonly (readonly t_run[])[] };

function bar_rows({ sheet: { timing }, lanes }: t_ask, bar: number): string[]
{
	/* 1. every step where something begins, turns or ends */
	const start = Math.round(timing_bar_tick(timing, bar) / UNIT);
	const end = Math.round(timing_bar_tick(timing, bar + 1) / UNIT);
	const tempos = new Map((timing.tempos ?? []).map((t) =>
		[Math.round(t.tick / UNIT), t.bpm]));
	const near = lanes.map((runs) =>
		runs.filter((r) => r.to >= start && r.from < end));
	const at = [...tempos.keys(), ...near.flat().flatMap((r) =>
		[r.from, r.to, ...r.points.map((p) => p.at),
			...r.points.length > 0 ? [r.to + 1] : []])]
		.filter((n) => n > start && n < end);
	const step = at.reduce((g, n) => files_gcd(g, n - start), end - start);
	const meter = timing_meter_at(timing, bar), rows: string[] = [];

	/* 2. a row for each step, what changes before it */
	if (bar === 0 || meter.bar === bar)
		rows.push(`beat=${meter.num}/${meter.den}`);
	for (let n = start; n < end; n += step)
	{
		const bpm = tempos.get(n);
		const line = near.map((runs, lane) => letter(runs, lane, n)).join("");

		if (bpm !== undefined || (n === 0 && tempos.size > 0))
			rows.push(`t=${files_num(bpm ?? timing.bpm)}`);
		for (const lane of [SDVX.laser, SDVX.laser + 1])
			if (near[lane].some((r) => r.from === n && r.is_wide))
				rows.push(`laserrange_${lane === SDVX.laser ? "l" : "r"}=2x`);
		rows.push(`${line.slice(0, 4)}|${line.slice(4, 6)}|${line.slice(6)}`);
	}
	return [...rows, "--"];
}

/* a tempo, or from the slowest to the fastest */
function tempo_text(t: t_timing): string
{
	const all = [t.bpm, ...(t.tempos ?? []).map((one) => one.bpm)];
	const least = Math.min(...all), most = Math.max(...all);

	return least === most ? files_num(least)
		: `${files_num(least)}-${files_num(most)}`;
}

function chart_file(sheet: t_sheet, chart: t_chart): t_file
{
	/* 1. the runs on each lane */
	const { meta, timing, rate } = sheet;
	const lanes = Array.from({ length: 8 }, (_, lane) =>
		apart(chart.notes.filter((n) => n.lane === lane).map(run_of)));
	const last = Math.max(0, ...lanes.flat().map((r) => r.to)) * UNIT;
	const preview = Math.max(0, Math.round((meta.preview / rate) * 1000));
	const level = Math.max(0, LEVELS.indexOf(chart.name.toLowerCase()));
	/* 2. the head, then every bar */
	const lines = [`title=${files_line(meta.title)}`,
		`artist=${files_line(meta.artist)}`,
		`effect=${files_line(meta.creator)}`, "jacket=", "illustrator=",
		`difficulty=${LEVELS[level]}`,
		`level=${Math.max(1, Math.min(20, Math.round(chart.level)))}`,
		`t=${tempo_text(timing)}`, `m=${sheet.audio}`, "mvol=100",
		`o=${Math.round((timing.offset / rate) * 1000)}`, "bg=desert",
		"layer=arrow", `po=${preview}`, "plength=15000", "total=0",
		"chokkakuvol=50", "filtertype=peak", "pfiltergain=50", "ver=171",
		"--"];

	for (let bar = 0; timing_bar_tick(timing, bar) <= last; bar++)
		lines.push(...bar_rows({ sheet, lanes }, bar));
	return { text: `\ufeff${lines.join("\r\n")}\r\n`,
		name: `${files_name(`${meta.title} [${chart.name}]`)}.ksh` };
}

export function ksh_write(sheet: t_sheet): t_file[]
{
	return sheet.charts.map((chart) => chart_file(sheet, chart));
}

/* reading: what each lane is in the middle of */
type t_open = { from: number; points: t_point[]; is_wide: boolean };
type t_walk =
{
	bar: number;
	tick: number;
	meter: t_meter;
	readonly open: (t_open | null)[];
	readonly wide: boolean[];
	readonly notes: t_note[];
	readonly tempos: t_tempo[];
	readonly meters: t_meter[];
};

/* points of a laser, those of a slam at one tick */
function laser_of(lane: number, o: t_open): t_note
{
	const path = o.points.map((p, i) =>
	{
		const was = o.points[i - 1];
		const is_slam = was && p.x !== was.x
			&& p.tick - was.tick <= SLAM * UNIT;

		return is_slam ? { ...p, tick: was.tick } : p;
	});

	return games_note({ kind: "laser", at: o.from, lane, path,
		to: o.from + path[path.length - 1].tick,
		marks: o.is_wide ? MARK.wide : 0 });
}

function close(w: t_walk, lane: number, tick: number): void
{
	const o = w.open[lane];

	w.open[lane] = null;
	if (o && lane >= SDVX.laser && o.points.length > 1)
		w.notes.push(laser_of(lane, o));
	else if (o && lane < SDVX.laser)
		w.notes.push(games_note({ kind: "hold", at: o.from, to: tick, lane }));
}

function read_row(w: t_walk, row: string, tick: number): void
{
	/* 1. buttons: a chip is over at once, FX has the signs swapped */
	const signs = row.replace(/\|/g, "");

	for (let lane = 0; lane < SDVX.laser; lane++)
	{
		const sign = signs[lane] ?? "0", chip = lane < SDVX.fx ? "1" : "2";

		if (sign === "0" || sign === chip)
			close(w, lane, tick);
		if (sign === chip)
			w.notes.push(games_note({ kind: "tap", at: tick, lane }));
		else if (sign !== "0")
			w.open[lane] ??= { from: tick, points: [], is_wide: false };
	}
	/* 2. lasers: a place, on its way, or none */
	for (let lane = SDVX.laser; lane < SDVX.laser + 2; lane++)
	{
		const sign = signs[lane] ?? "-", x = PLACES.indexOf(sign);

		if (sign === "-")
			close(w, lane, tick);
		if (x < 0)
			continue;
		const o = w.open[lane] ??= { from: tick, points: [],
			is_wide: w.wide[lane] };

		o.points.push({ x, y: 0, tick: tick - o.from });
		w.wide[lane] = false;
	}
}

function read_bar(w: t_walk, lines: readonly string[]): void
{
	/* 1. a meter before its rows counts for it, else for the next */
	const is_row = (line: string): boolean => /^[^|=]{4}\|/.test(line);
	const count = lines.filter(is_row).length || 1;
	const options = (line: string): [string, string] =>
	{
		const at = line.indexOf("=");

		return [line.slice(0, at), line.slice(at + 1)];
	};
	const set_meter = (text: string, bar: number): void =>
	{
		const [num, den] = text.split("/").map((n) => files_float(n, 4));

		if (num !== w.meter.num || den !== w.meter.den)
			w.meters.push({ bar, num, den });
		w.meter = { bar, num, den };
	};
	const first = lines.findIndex(is_row);

	for (const line of lines.slice(0, Math.max(0, first)))
		if (line.startsWith("beat="))
			set_meter(line.slice(5), w.bar);
	const long = timing_meter_ticks(w.meter), later: string[] = [];
	let i = 0;

	/* 2. row by row */
	lines.forEach((line, k) =>
	{
		const tick = w.tick + Math.round((long * i) / count);
		const [key, value] = options(line);

		if (is_row(line))
		{
			read_row(w, line, tick);
			i++;
		}
		else if (key === "t")
			w.tempos.push({ tick, bpm: files_float(value, 120) });
		else if (key === "beat" && k > first)
			later.push(value);
		else if (key.startsWith("laserrange_"))
			w.wide[key.endsWith("l") ? SDVX.laser : SDVX.laser + 1]
				= value === "2x";
	});
	w.tick += long;
	w.bar++;
	for (const text of later)
		set_meter(text, w.bar);
}

export function ksh_read(text: string, rate: number): t_read | null
{
	/* 1. the head, and the bars after it */
	const lines = text.replace(/^\ufeff/, "").split(/\r?\n/)
		.map((l) => l.trimEnd()).filter((l) => !/^(\/\/|;)/.test(l));
	const from = lines.indexOf("--");
	const head = files_table(lines.slice(0, Math.max(0, from)), "=");

	if (from < 0 || !head.has("title") || !head.has("t"))
		return null;
	const w: t_walk = { bar: 0, tick: 0, meter: { bar: 0, num: 4, den: 4 },
		open: new Array<null>(8).fill(null),
		wide: new Array<boolean>(8).fill(false),
		notes: [], tempos: [], meters: [] };
	let bar: string[] = [];

	/* 2. bar by bar */
	for (const line of lines.slice(from + 1))
	{
		if (line !== "--")
			bar.push(line);
		else
		{
			read_bar(w, bar);
			bar = [];
		}
	}
	for (let lane = 0; lane < 8; lane++)
		close(w, lane, w.tick);
	const bpm = w.tempos.findLast((t) => t.tick === 0)?.bpm
		?? files_float(head.get("t"), 120);
	const ms = (key: string): number =>
		Math.round((files_float(head.get(key)) / 1000) * rate);

	return { audio: (head.get("m") ?? "").split(";")[0],
		timing: { offset: ms("o"), bpm, meters: w.meters,
			tempos: w.tempos.filter((t) => t.tick > 0) },
		lost: /^(fx-[lr]|zoom_|tilt|stop)/m.test(text)
			? ["sound effects, camera moves and stops of the .ksh"] : [],
		meta: { ...NO_META, title: head.get("title") ?? "",
			artist: head.get("artist") ?? "", creator: head.get("effect") ?? "",
			preview: head.has("po") ? ms("po") : -1 },
		charts: [{ game: "sdvx", name: head.get("difficulty") ?? "infinite",
			level: files_float(head.get("level"), 1), keys: 8, rules: {},
			notes: files_in_order(w.notes), effects: [] }] };
}
