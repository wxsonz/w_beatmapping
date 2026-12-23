// What every format's reader and writer share: a chart on its way in or out,
// numbers as text, and places put back on the grid they were written on.
import { METER, timing_bar_tick, timing_tick_at, timing_tick_of }
	from "../timing/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type
{
	t_branch, t_chart, t_effect, t_meta, t_note, t_timing, t_way_part,
} from "../../shared/index.ts";

/* what a writer gets: charts of one game, the song they are for */
export type t_sheet =
{
	readonly meta: t_meta;
	readonly timing: t_timing;
	readonly rate: number;
	/* samples in the song */
	readonly length: number;
	/* the audio's file name beside the charts, and its SHA-256 in hex */
	readonly audio: string;
	readonly sha: string;
	readonly charts: readonly t_chart[];
};

/* what a reader found; `lost` says in words what it had to leave out */
export type t_read =
{
	readonly meta: t_meta;
	readonly timing: t_timing;
	readonly audio: string;
	readonly charts: readonly Omit<t_chart, "id">[];
	readonly lost: readonly string[];
};
export type t_file = { readonly name: string; readonly text: string };

/* a whole note, ticks: grids are parts of it in most formats */
export const WHOLE = 4 * BEAT_TICKS;
/* a file's time and the grid's may be this far apart: files round to 1 ms */
const NEAR_S = 0.0016;
const GRIDS = [1, 2, 3, 4, 6, 8, 5, 7, 12, 16, 9, 10, 24, 32, 48, 64, 96];

export const NO_META: t_meta =
	{ title: "", artist: "", creator: "", tags: "", preview: -1 };

export function files_gcd(a: number, b: number): number
{
	return b === 0 ? Math.abs(a) : files_gcd(b, a % b);
}

/* plain decimals, no more than needed */
export function files_num(n: number, digits = 6): string
{
	const text = n.toFixed(digits);

	return text.includes(".") ? text.replace(/\.?0+$/, "") : text;
}

/* a number out of a file; `other` when there is none */
export function files_float(text: string | undefined, other = 0): number
{
	const n = Number.parseFloat(text ?? "");

	return Number.isFinite(n) ? n : other;
}

/* one line of text, whatever was typed */
export function files_line(text: string): string
{
	return text.replace(/\s+/g, " ").trim();
}

/* a name every system can store */
export function files_name(text: string): string
{
	return files_line(text).replace(/[\\/:*?"<>|\u0000-\u001f]/g, "")
		.replace(/^\.+|\.+$/g, "").slice(0, 120).trim() || "chart";
}

/* `key: value` or `key=value` lines as a table; the first of a key counts */
export function files_table(
	lines: readonly string[], sign: string): Map<string, string>
{
	const out = new Map<string, string>();

	for (const line of lines)
	{
		const at = line.indexOf(sign), key = line.slice(0, at).trim();

		if (at > 0 && !out.has(key))
			out.set(key, line.slice(at + 1).trim());
	}
	return out;
}

/* the tick a sample was meant to be: the coarsest grid that is near enough */
export function files_tick(
	t: t_timing, rate: number, sample: number): number
{
	const raw = timing_tick_of(t, rate, sample);

	for (const parts of GRIDS)
	{
		const step = BEAT_TICKS / parts;
		const at = Math.round(raw / step) * step;

		if (Math.abs(timing_tick_at(t, rate, at) - sample) < NEAR_S * rate)
			return at;
	}
	return Math.round(raw);
}

/* notes and effects cannot be before bar 1: bar 1 moves back for them, by
 * whole bars */
export function files_from_bar_1(read: t_read, rate: number): t_read
{
	/* 1. how many bars */
	const first = Math.min(0, ...read.charts.flatMap((c) =>
		c.notes.map((n) => n.at)));

	if (first >= 0)
		return read;
	const meter = read.timing.meters?.find((m) => m.bar === 0) ?? METER;
	const bar = timing_bar_tick({ ...read.timing, meters: [meter] }, 1);
	const bars = Math.ceil(-first / bar), by = bars * bar;
	const late = <T extends { readonly tick: number }>(one: T): T =>
		({ ...one, tick: one.tick + by });

	/* 2. everything later by as many */
	return { ...read,
		timing: { ...read.timing,
			offset: Math.round(timing_tick_at(read.timing, rate, -by)),
			tempos: read.timing.tempos?.map(late),
			meters: read.timing.meters?.map((m) =>
				m.bar === 0 ? m : { ...m, bar: m.bar + bars }) },
		charts: read.charts.map((c) => ({ ...c,
			notes: c.notes.map((n) => ({ ...n, at: n.at + by, to: n.to + by })),
			effects: c.effects.map(late) })) };
}

/* in order, one at a tick, and only where something changes */
export function files_effects(all: readonly t_effect[]): t_effect[]
{
	const by_tick = new Map([...all].sort((a, b) => a.tick - b.tick)
		.map((e) => [e.tick, e]));
	let speed = 1, is_hot = false;

	return [...by_tick.values()].filter((e) =>
	{
		const is_same = e.speed === speed && e.is_hot === is_hot;

		speed = e.speed;
		is_hot = e.is_hot;
		return !is_same;
	});
}

export function files_in_order(notes: readonly t_note[]): t_note[]
{
	return [...notes].sort((a, b) => a.at - b.at || a.lane - b.lane);
}

/* the effect in force at a tick */
export function files_effect_at(
	effects: readonly t_effect[], tick: number): t_effect
{
	return effects.findLast((e) => e.tick <= tick)
		?? { tick: 0, speed: 1, is_hot: false };
}

/* the last bar anything of these charts is in */
export function files_last_tick(charts: readonly t_chart[]): number
{
	return charts.reduce((most, c) => c.notes.reduce((m, n) =>
		Math.max(m, n.to), most), 0);
}

/* a chart made for one timing, on another of the same song: every note stays
 * where it sounds */
export function files_retime<T extends Omit<t_chart, "id">>(chart: T,
	by: { readonly from: t_timing; readonly to: t_timing;
		readonly rate: number }): T
{
	const { from, to, rate } = by;
	const tick = (was: number): number =>
		files_tick(to, rate, timing_tick_at(from, rate, was));

	/* 1. the same timing: nothing to do */
	if (JSON.stringify(from) === JSON.stringify(to))
		return chart;
	/* 2. every place, at the same time in the song as before; the ways of a
	 * branch that are not shown go along */
	const part = (one: t_way_part): t_way_part =>
	{
		const { notes, effects } = files_retime({ ...chart, ...one,
			branches: undefined }, by);

		return { notes, effects };
	};
	const branches = chart.branches?.map((b): t_branch => ({ ...b,
		at: tick(b.at), to: tick(b.to),
		section: b.section < 0 ? -1 : tick(b.section),
		ways: { n: part(b.ways.n), e: part(b.ways.e), m: part(b.ways.m) } }));

	return { ...chart, ...branches ? { branches } : {},
		notes: files_in_order(chart.notes.map((n) =>
		{
			const at = Math.max(0, tick(n.at));

			return { ...n, at, to: Math.max(at, tick(n.to)),
				path: n.path.map((p) => ({ ...p, tick: p.tick === 0 ? 0
					: Math.max(0, tick(n.at + p.tick) - at) })) };
		})),
		effects: files_effects(chart.effects.map((e) =>
			({ ...e, tick: Math.max(0, tick(e.tick)) }))) };
}
