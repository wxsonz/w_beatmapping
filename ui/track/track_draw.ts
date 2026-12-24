// The picture of the track: the waveform on a laser grid whose lines are the
// beats, bar 1, the playhead.
import { peaks_range } from "../../core/peaks/index.ts";
import type { t_peaks } from "../../core/peaks/index.ts";
import
{
	timing_bar_at, timing_bar_of_sample, timing_beat_len, timing_meter_at,
} from "../../core/timing/index.ts";
import { BAR_BEATS } from "../../shared/index.ts";
import type { t_timing } from "../../shared/index.ts";
import type { t_beam } from "./track_beam.ts";
import
{
	track_grid_kind, track_grid_step, track_grid_strength,
} from "./track_grid.ts";
import { track_pen } from "./track_pen.ts";
import { track_sample_mark, track_samples_draw } from "./track_samples.ts";
import type { t_samples } from "./track_samples.ts";
import { track_sections_draw } from "./track_sections.ts";
import type { t_sections } from "./track_sections.ts";
import { TAG, track_view_sample, track_view_x } from "./track_view.ts";
import type { t_view } from "./track_view.ts";
import type { t_note_look } from "../note/index.ts";

/* the colours (CSS) and the font family of the screen */
export type t_look = t_note_look &
{
	readonly back: string;
	readonly grid: string;
	readonly beat: string;
	readonly bar: string;
	readonly wave: string;
	readonly wave_core: string;
	readonly sample: string;
	readonly one: string;
	readonly head: string;
	readonly text: string;
	/* the dot's light: its own colour, and the two a lens pulls out and in */
	readonly beam: string;
	readonly beam_out: string;
	readonly beam_in: string;
};

export type t_scene =
{
	readonly peaks: t_peaks;
	readonly rate: number;
	readonly timing: t_timing;
	readonly view: t_view;
	readonly head: number;
	/* 0..1: how much of the screen, from the left, is drawn already */
	readonly shown: number;
	readonly beam: t_beam;
	/* null: bar 1 to hold in their place */
	readonly sections: t_sections | null;
};
type t_size = { readonly w: number; readonly h: number };

/* fewer samples a pixel than this: a line from sample to sample */
const LINE_UNDER = 2;
/* the loudest sample reaches this share of the height, from the middle */
const WAVE_UP = 0.42;
/* with sections shown, the bar numbers matter most: larger, and the wave
 * keeps to what is under the ribbon */
const NUMBER_FONT = 12;
const NUMBER_FONT_BIG = 17;
/* level lines across the screen, and how much of the wave is its core */
const LEVELS = 8;
const CORE = 0.45;

function line(
	g: CanvasRenderingContext2D, x: number, h: number, colour: string): void
{
	g.fillStyle = colour;
	g.fillRect(Math.round(x), 0, 1, h);
}

/* the middle of the wave, and px for its loudest sample */
function wave_place(s: t_scene, size: t_size): { mid: number; up: number }
{
	const top = s.sections ? TAG.top + TAG.height : 0;
	const room = size.h - top;

	return {
		mid: top + room / 2, up: (room * WAVE_UP) / (s.peaks.loudest || 1),
	};
}

function samples_of(s: t_scene, size: t_size): t_samples
{
	return { mono: s.peaks.mono, view: s.view, ...wave_place(s, size) };
}

function draw_wave(
	g: CanvasRenderingContext2D, s: t_scene, size: t_size,
	look: t_look): void
{
	const { mid, up } = wave_place(s, size);

	/* 1. close: the samples themselves */
	if (s.view.per_px < LINE_UNDER)
	{
		track_samples_draw(g, samples_of(s, size), size.w, look);
		return;
	}
	/* 2. far: each pixel's lowest to highest, its inner part brighter */
	for (let x = 0; x < size.w; x++)
	{
		const a = track_view_sample(s.view, x);
		const r = peaks_range(s.peaks, a, a + s.view.per_px);

		if (!r)
			continue;
		const tall = Math.max(1, (r[1] - r[0]) * up);

		g.fillStyle = look.wave;
		g.fillRect(x, mid - r[1] * up, 1, tall);
		g.fillStyle = look.wave_core;
		g.fillRect(x, mid - r[1] * up * CORE, 1, Math.max(1, tall * CORE));
	}
}

function draw_levels(
	g: CanvasRenderingContext2D, size: t_size, look: t_look): void
{
	g.fillStyle = look.grid;
	for (let i = 1; i < LEVELS; i++)
		g.fillRect(0, Math.round((size.h * i) / LEVELS), size.w, 1);
}

function draw_beats(
	g: CanvasRenderingContext2D, s: t_scene, size: t_size,
	look: t_look): void
{
	/* 1. the beats after bar 1, each as strong as its kind has room for */
	const beat_px = timing_beat_len(s.timing, s.rate) / s.view.per_px;
	const every = track_grid_step(beat_px);
	const bars = Math.max(1, every / BAR_BEATS);
	const first = Math.max(0, Math.floor(timing_bar_of_sample(
		s.timing, s.rate, s.view.start) / bars) * bars);
	/* a bar's line, or one of its beats'; false: past the right edge */
	const put = (bar: number, kind: number): boolean =>
	{
		const x = track_view_x(s.view, timing_bar_at(s.timing, s.rate, bar));
		const strength = track_grid_strength(kind, beat_px);

		if (x > size.w)
			return false;
		g.globalAlpha = strength.line;
		line(g, x, size.h, kind === 1 ? look.beat : look.bar);
		g.globalAlpha = strength.number;
		if (strength.number > 0)
			g.fillText(String(bar + 1), x + 6, 18);
		return true;
	};

	for (let bar = first; ; bar += bars)
	{
		if (bar > 0 && !put(bar, track_grid_kind(bar * BAR_BEATS)))
			break;
		const { num } = timing_meter_at(s.timing, bar);

		for (let k = 1; every === 1 && k < num; k++)
			put(bar + k / num, 1);
		if (bar === 0 && track_view_x(s.view, s.timing.offset) > size.w)
			break;
	}
	g.globalAlpha = 1;
	/* 2. the sections, or bar 1 to hold */
	if (s.sections)
	{
		g.font = `${NUMBER_FONT}px ${look.font}`;
		track_sections_draw(g, s.sections, size, look);
		return;
	}
	const x = track_view_x(s.view, s.timing.offset);

	g.fillStyle = look.one;
	g.fillRect(Math.round(x) - 1, 0, 3, size.h);
	/* its tag has the playhead's colour while it is on it */
	if (Math.abs(s.timing.offset - s.head) < 1)
		g.fillStyle = look.head;
	g.fillRect(Math.round(x), TAG.top, TAG.width, TAG.height);
	g.fillStyle = look.back;
	g.fillText("BAR 1", x + 8, TAG.top + 16.5);
	track_sample_mark(g, samples_of(s, size), s.timing.offset, look);
}

export function track_draw(
	g: CanvasRenderingContext2D, size: t_size, s: t_scene, look: t_look): void
{
	const edge = size.w * s.shown;

	/* 1. from the back to the front, up to the edge */
	if (!s.sections)
		draw_levels(g, size, look);
	g.save();
	g.beginPath();
	g.rect(0, 0, edge, size.h);
	g.clip();
	g.font = `12px ${look.font}`;
	draw_wave(g, s, size, look);
	g.font = `${s.sections ? NUMBER_FONT_BIG : NUMBER_FONT}px ${look.font}`;
	draw_beats(g, s, size, look);
	line(g, track_view_x(s.view, s.head), size.h, look.head);
	g.restore();
	/* 2. the dot that draws it, until it is all there */
	if (s.shown < 1)
		s.beam(g, size, look, track_pen(s, {
			edge, ...wave_place(s, size),
		}));
}
