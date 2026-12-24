// A song cut into sections: the bars the sections start at, 0 for bar 1's.
// Always in order, always from 0.
import { timing_bar_of_sample } from "../timing/index.ts";
import type { t_timing } from "../../shared/index.ts";

export { sections_find } from "./sections_find.ts";
export type { t_sections_ask, t_sections_found } from "./sections_find.ts";
export { sections_letters } from "./sections_letters.ts";
export { SECTION_ROLES, sections_roles } from "./sections_roles.ts";
export type { t_heard, t_role } from "./sections_roles.ts";
export type { t_alike } from "./sections_alike.ts";

/* a section, until somebody says otherwise; and the longest to ask for */
export const SECTION_BARS = 8;
export const SECTION_BARS_MOST = 64;
/* going back from this near a section's start goes to the one before, bars */
const BACK_BARS = 0.5;

/* bars from bar 1 to the song's end, the last one begun counted whole */
export function sections_bars(
	t: t_timing, rate: number, length: number): number
{
	return Math.max(1,
		Math.ceil(timing_bar_of_sample(t, rate, length) - 1e-9));
}

/* where a sample is, in bars from bar 1: 2.5 is the middle of the third */
export function sections_bar_at(
	t: t_timing, rate: number, sample: number): number
{
	return timing_bar_of_sample(t, rate, sample);
}

export function sections_every(bars: number, each: number): number[]
{
	return Array.from({ length: Math.ceil(bars / each) }, (_, i) => i * each);
}

/* the start of the next section, or of this one or the one before */
export function sections_jump(
	cuts: readonly number[], from: number, by: 1 | -1): number
{
	if (by > 0)
		return cuts.find((c) => c > from + 0.01) ?? cuts[cuts.length - 1];
	return cuts.findLast((c) => c < from - BACK_BARS) ?? 0;
}

/* a cut at `bar`, or none if there was one; bar 1's stays */
export function sections_toggle(
	cuts: readonly number[], bar: number): number[]
{
	if (bar <= 0 || cuts.includes(bar))
		return cuts.filter((c) => c === 0 || c !== bar);
	return [...cuts, bar].sort((a, b) => a - b);
}

/* cut number `i` moved to `bar`, no further than one bar from the next cut
 * either side */
export function sections_move(cuts: readonly number[], i: number,
	bar: number, bars: number): number[]
{
	if (i <= 0 || i >= cuts.length)
		return [...cuts];
	const least = cuts[i - 1] + 1, most = (cuts[i + 1] ?? bars) - 1;

	return cuts.map((c, k) =>
		k === i ? Math.max(least, Math.min(most, bar)) : c);
}

/* what a click cuts with: "listen" leaves the sections alone */
export type t_cut_tool = "listen" | "cut" | "join";
/* the bar a click would cut at, or whose cut it would take away */
export type t_mark = { readonly bar: number; readonly is_join: boolean };

/* what a tool would do at a place, in bars from bar 1; null: nothing */
export function sections_aim(tool: t_cut_tool, cuts: readonly number[],
	bars: number, at: number): t_mark | null
{
	/* 1. a cut at the nearest bar without one */
	if (tool === "cut")
	{
		const bar = Math.round(at);

		return bar > 0 && bar < bars && !cuts.includes(bar)
			? { bar, is_join: false } : null;
	}
	/* 2. the nearest cut there is, however far; bar 1's stays */
	const near = tool === "join" ? cuts.slice(1).sort(
		(a, b) => Math.abs(a - at) - Math.abs(b - at))[0] : undefined;

	return near === undefined ? null : { bar: near, is_join: true };
}
