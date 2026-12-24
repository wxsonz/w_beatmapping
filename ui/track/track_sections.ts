// The sections on the track: a ribbon over the waveform, a block a section.
import { sections_bar_at, sections_bars } from "../../core/sections/index.ts";
import type { t_mark } from "../../core/sections/index.ts";
import { timing_bar_at } from "../../core/timing/index.ts";
import type { t_timing } from "../../shared/index.ts";
import type { t_look } from "./track_draw.ts";
import { TAG, track_view_sample, track_view_x } from "./track_view.ts";
import type { t_view } from "./track_view.ts";

export type t_sections =
{
	readonly timing: t_timing;
	readonly rate: number;
	readonly length: number;
	readonly view: t_view;
	/* the bars they start at */
	readonly cuts: readonly number[];
	/* what each is in the song's form, "": nobody knows */
	readonly roles: readonly string[];
	/* what a click would cut or join; null: nothing */
	readonly mark: t_mark | null;
	/* the ribbon is lit: not in the dark half of a blink */
	readonly is_lit: boolean;
};
type t_size = { readonly w: number; readonly h: number };

/* how strong a block is, every second one less, and its shade on the wave */
const BLOCK = [0.95, 0.6];
const SHADE = 0.1;
/* room a block's number needs, px */
const NUMBER_PX = 26;

function bar_x(s: t_sections, bar: number): number
{
	return track_view_x(s.view, timing_bar_at(s.timing, s.rate, bar));
}

/* the bar whose start is nearest, 0 when there is none to cut at */
export function track_bar_near(s: t_sections, x: number): number
{
	const at = track_view_sample(s.view, x);
	const bar = Math.round(sections_bar_at(s.timing, s.rate, at));

	return bar > 0 && bar < sections_bar_at(s.timing, s.rate, s.length)
		? bar : 0;
}

/* which cut is within `reach` px, 0 when none that may be moved is */
export function track_cut_near(
	s: t_sections, x: number, reach: number): number
{
	return s.cuts.reduce((best, bar, i) =>
	{
		const far = Math.abs(bar_x(s, bar) - x);
		const least = best === 0
			? reach : Math.abs(bar_x(s, s.cuts[best]) - x);

		return i > 0 && far <= least ? i : best;
	}, 0);
}

/* the part of the screen each section has, px */
export function track_blocks(
	s: t_sections, width: number): { x: number; w: number }[]
{
	const end = track_view_x(s.view, s.length);

	return s.cuts.map((bar, i) =>
	{
		const next = s.cuts[i + 1];
		const from = Math.max(0, bar_x(s, bar));
		const to = Math.min(width, next === undefined ? end : bar_x(s, next));

		return { x: from, w: Math.max(0, to - from) };
	});
}

export function track_sections_draw(g: CanvasRenderingContext2D,
	s: t_sections, size: t_size, look: t_look): void
{
	const bars = sections_bars(s.timing, s.rate, s.length);

	/* 1. on its own ground, a block for each, its words where they can be
	 * seen */
	g.fillStyle = look.back;
	g.fillRect(0, TAG.top, size.w, TAG.height);
	track_blocks(s, size.w).forEach(({ x: from, w }, i) =>
	{
		const bar = s.cuts[i], next = s.cuts[i + 1], to = from + w;

		if (w <= 0)
			return;
		const long = (next ?? bars) - bar;

		g.fillStyle = look.beat;
		g.globalAlpha = BLOCK[i % 2] * (s.is_lit ? 1 : 0.15);
		g.fillRect(from, TAG.top, to - from, TAG.height);
		g.globalAlpha = i % 2 ? 0 : SHADE;
		g.fillRect(from, 0, to - from, size.h);
		g.globalAlpha = 1;
		g.fillStyle = look.text;
		if (to - from > NUMBER_PX)
			g.fillText(String(i + 1), from + 8, TAG.top + 16.5);
		g.globalAlpha = 0.75;
		const says = s.roles[i] || (long === 1 ? "1 bar" : `${long} bars`);

		const after = 18 + g.measureText(String(i + 1)).width;

		if (to - from > after + 8 + g.measureText(says).width)
			g.fillText(says, from + after, TAG.top + 16.5);
		g.globalAlpha = 1;
	});
	/* 2. the cuts, and where the next one would go */
	g.fillStyle = look.one;
	for (const bar of s.cuts)
		g.fillRect(Math.round(bar_x(s, bar)) - 1, TAG.top, 3, size.h);
	if (s.mark)
		draw_mark(g, s, size, look);
}

/* the scissors' line where a cut would go, over all of the strip; the tape's
 * band over a cut that would go away */
function draw_mark(g: CanvasRenderingContext2D, s: t_sections, size: t_size,
	look: t_look): void
{
	if (!s.mark)
		return;
	const x = Math.round(bar_x(s, s.mark.bar));

	g.strokeStyle = look.one;
	g.lineWidth = 3;
	g.beginPath();
	/* 1. a cut to go away: a band over it */
	if (s.mark.is_join)
	{
		g.fillStyle = look.one;
		g.globalAlpha = 0.4;
		g.fillRect(x - 9, 0, 18, size.h);
		g.globalAlpha = 1;
		return;
	}
	/* 2. a new one: dashes */
	g.setLineDash([7, 5]);
	g.moveTo(x, 0);
	g.lineTo(x, size.h);
	g.stroke();
	g.setLineDash([]);
}
