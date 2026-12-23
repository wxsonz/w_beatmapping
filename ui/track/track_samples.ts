// The waveform from close by: a line from sample to sample. Closer still, the
// samples themselves are dots and the line between them steps back: nothing,
// an offset least of all, falls between two dots.
import type { t_look } from "./track_draw.ts";
import { track_ramp } from "./track_grid.ts";
import { track_view_sample, track_view_x } from "./track_view.ts";
import type { t_view } from "./track_view.ts";

/* room between two samples, px: dots start here, and are full from there */
const DOT_NONE_PX = 4;
const DOT_FULL_PX = 13;
const DOT_R_PX = 3.4;
/* what is left of the line when the dots are full */
const LINE_LEAST = 0.4;

export type t_samples =
{
	readonly mono: Float32Array;
	readonly view: t_view;
	/* the middle of the screen, and px for a level of 1 */
	readonly mid: number;
	readonly up: number;
};

/* 0: only the line; 1: dots, and little line */
export function track_dots_strength(per_px: number): number
{
	return track_ramp(1 / per_px, DOT_NONE_PX, DOT_FULL_PX);
}

export function track_samples_draw(
	g: CanvasRenderingContext2D, s: t_samples, width: number,
	look: t_look): void
{
	const dots = track_dots_strength(s.view.per_px);
	const from = Math.max(0, Math.floor(s.view.start));
	const to = Math.min(s.mono.length,
		Math.ceil(track_view_sample(s.view, width)) + 1);

	/* 1. the line: its soft edge goes first, then it gets finer */
	g.beginPath();
	for (let i = from; i < to; i++)
		g.lineTo(track_view_x(s.view, i), s.mid - s.mono[i] * s.up);
	g.globalAlpha = 1 - dots;
	g.strokeStyle = look.wave;
	g.lineWidth = 4;
	g.stroke();
	g.globalAlpha = 1 - (1 - LINE_LEAST) * dots;
	g.strokeStyle = look.wave_core;
	g.lineWidth = 1.5 - 0.5 * dots;
	g.stroke();
	/* 2. the dots */
	g.globalAlpha = dots;
	g.fillStyle = look.sample;
	for (let i = from; dots > 0 && i < to; i++)
		track_sample_dot(g, s, i, DOT_R_PX * dots);
	g.globalAlpha = 1;
}

/* the dot bar 1 is on, over its line */
export function track_sample_mark(g: CanvasRenderingContext2D,
	s: t_samples, at: number, look: t_look): void
{
	const dots = track_dots_strength(s.view.per_px);

	if (dots === 0 || at < 0 || at >= s.mono.length)
		return;
	g.globalAlpha = dots;
	g.fillStyle = look.one;
	track_sample_dot(g, s, at, DOT_R_PX * 2.1);
	g.fillStyle = look.text;
	track_sample_dot(g, s, at, DOT_R_PX * 1.1);
	g.globalAlpha = 1;
}

function track_sample_dot(g: CanvasRenderingContext2D, s: t_samples,
	i: number, r: number): void
{
	g.beginPath();
	g.arc(track_view_x(s.view, i), s.mid - s.mono[i] * s.up, r, 0,
		2 * Math.PI);
	g.fill();
}
