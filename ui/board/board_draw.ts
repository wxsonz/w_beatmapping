// The picture of the board: a plate for each section, on it its bars, large
// numbers first and the waveform small under them.
import { peaks_range } from "../../core/peaks/index.ts";
import type { t_peaks } from "../../core/peaks/index.ts";
import { BAR_BEATS, BEAT_TICKS } from "../../shared/index.ts";
import type { t_note } from "../../shared/index.ts";
import { note_draw } from "../note/index.ts";
import type { t_ghost } from "../pen/index.ts";
import type { t_look } from "../track/index.ts";
import { ROW_HEAD, TOP_HEAD, board_is_box } from "./board_layout.ts";
import type { t_line, t_rect, t_tile } from "./board_layout.ts";
import type { t_moment } from "./board_motion.ts";

/* the song as the board needs it: bar 0 starts at `from`, samples */
export type t_song_bars =
{
	readonly peaks: t_peaks;
	readonly from: number;
	readonly bar_len: number;
};
/* the wave's lowest and highest at every px of a line, -1..1 */
export type t_outline = Float32Array;

/* a bar number needs this much, px */
const NUMBER_PX = 46;
/* the wave while notes are written over it */
const WAVE_UNDER = 0.45;
/* how strong a plate is: every second one less, and while it plays */
const PLATE = [0.24, 0.13];
const PLATE_PLAYS = 0.5;
/* the light: its sheet's size, px it reaches out, how far its colours are
 * apart at rest and at full speed, and its tail at full speed */
const GLOW_SIZE = 64;
const GLOW_OUT = 30;
/* px it reaches in before it is even, and how bright it gets */
const GLOW_IN = 14;
const GLOW_MOST = 0.8;
const SPLIT = [4, 20];
const TAIL = 150;

/* the part of a line that is in sight, px from its left */
export type t_part = { readonly from: number; readonly to: number };

export function board_outline(
	s: t_song_bars, line: t_line, part: t_part): t_outline
{
	/* 1. as many steps as px, each its lowest and highest */
	const wide = Math.max(1, Math.ceil(part.to - part.from));
	const out = new Float32Array(2 * wide);
	const step = (line.bars * s.bar_len) / line.w;
	const start = s.from + line.bar * s.bar_len + part.from * step;

	for (let x = 0; x < wide; x++)
	{
		const r = peaks_range(s.peaks, start + x * step,
			start + (x + 1) * step);

		out[2 * x] = (r?.[0] ?? 0) / (s.peaks.loudest || 1);
		out[2 * x + 1] = (r?.[1] ?? 0) / (s.peaks.loudest || 1);
	}
	return out;
}

function draw_wave(g: CanvasRenderingContext2D, wave: t_outline,
	at: { x: number; mid: number; up: number }): void
{
	const wide = wave.length / 2;

	/* 1. along the top, back along the bottom */
	g.beginPath();
	for (let x = 0; x < wide; x++)
		g.lineTo(at.x + x, at.mid - wave[2 * x + 1] * at.up - 0.5);
	for (let x = wide - 1; x >= 0; x--)
		g.lineTo(at.x + x, at.mid - wave[2 * x] * at.up + 0.5);
	g.fill();
}

/* one line's bars: a number where each starts, as many as there is room for.
 * A bar that starts out of sight has its number at the edge */
function draw_bars(g: CanvasRenderingContext2D, line: t_line, part: t_part,
	look: t_look): void
{
	/* 1. every, every 2nd, 4th, ... */
	const is_box = board_is_box(line), bar_px = line.w / line.bars;
	const small = is_box || line.h < 40;
	const high = line.y + (small ? 16 : 21);
	let every = 1;

	while (every * bar_px < NUMBER_PX && !is_box)
		every *= 2;
	g.font = `${small ? 14 : 17}px ${look.font}`;
	/* 2. only those in sight */
	const last = Math.min(line.bars - 1, Math.floor(part.to / bar_px));

	for (let i = Math.floor(part.from / bar_px); i <= last; i++)
	{
		const x = line.x + i * bar_px;
		const is_cut_off = i * bar_px < part.from;

		g.fillStyle = look.bar;
		if (!is_box && i > 0 && !is_cut_off)
		{
			g.globalAlpha *= 0.35;
			g.fillRect(x, line.y, 1, line.h);
			g.globalAlpha /= 0.35;
		}
		if (i % every === 0 && !(is_box && is_cut_off))
			g.fillText(String(line.bar + i + 1), is_box ? 10
				: Math.max(x, line.x + part.from) + 7, high);
	}
}

/* the grid notes are written on: beats, then their parts, each kind coming
 * in with the room between its lines */
function draw_grid(g: CanvasRenderingContext2D, line: t_line,
	s: { part: t_part; snap: number }, look: t_look): void
{
	const beat_px = line.w / line.bars / BAR_BEATS, was = g.globalAlpha;

	/* 1. the parts first, the beats over them; a bar has its own line */
	g.fillStyle = look.beat;
	for (const [parts, light] of [[s.snap, 0.4], [1, 0.55]])
	{
		const px = beat_px / parts;
		const share = Math.min(1, Math.max(0, (px - 7) / 12));

		if (share === 0)
			continue;
		g.globalAlpha = was * light * share;
		for (let n = Math.ceil(s.part.from / px); n * px <= s.part.to; n++)
			if (n % (parts * BAR_BEATS) !== 0)
				g.fillRect(line.x + n * px, line.y + line.h * 0.3, 1,
					line.h * 0.7);
	}
	g.globalAlpha = was;
}

/* what is written: the notes, the one a press would write, the grid */
export type t_written =
{
	readonly notes: readonly t_note[];
	readonly ghost: t_ghost | null;
	/* parts of a beat; 0: nothing is written on this page, so no grid */
	readonly snap: number;
};

/* a small note's radius on a line, px */
export function board_note_r(line: t_line): number
{
	const beat_px = line.w / line.bars / BAR_BEATS;

	return Math.max(1.5, Math.min(line.h * 0.23, beat_px * 0.2));
}

function draw_notes(g: CanvasRenderingContext2D, line: t_line,
	s: { part: t_part; written: t_written }, look: t_look): void
{
	const tick_px = line.w / line.bars / BAR_BEATS / BEAT_TICKS;
	const zero = line.bar * BAR_BEATS * BEAT_TICKS;
	const r = board_note_r(line), was = g.globalAlpha;
	const { notes, ghost } = s.written;
	/* 1. a roll over the line's end goes on on the next one */
	const put = (note: t_note, light: number): void =>
	{
		const x = (note.at - zero) * tick_px, to = (note.to - zero) * tick_px;
		const is_long = note.to > note.at;

		if (to < s.part.from - 2 * r || x > s.part.to + 2 * r
			|| (is_long ? to <= 0 : x < 0) || x >= line.w)
			return;
		g.globalAlpha = was * light;
		note_draw(g, note, {
			r, x: line.x + Math.max(x, Math.min(0, s.part.from)),
			to_x: line.x + Math.min(to, line.w),
			y: line.y + line.h * (board_is_box(line) ? 0.5 : 0.62),
		}, look);
	};

	/* 2. the first one on top, as in the game */
	for (const note of notes.toReversed())
		put(note, ghost?.is_erase && ghost.note === note ? 0.35 : 1);
	if (ghost && !ghost.is_erase)
		put(ghost.note, 0.55);
	g.globalAlpha = was;
}

export type t_tile_look =
{
	readonly at: t_moment;
	/* which section, from 0 */
	readonly index: number;
	readonly plays: boolean;
	/* for each of its lines the part in sight and its wave; null: none is */
	readonly seen: readonly (t_seen | null)[];
	readonly written: t_written;
};
export type t_seen = { readonly part: t_part; readonly wave: t_outline };

export function board_tile_draw(g: CanvasRenderingContext2D, tile: t_tile,
	s: t_tile_look, look: t_look): void
{
	const { rect, done } = s.at;
	const is_row = tile.lines[0].x === ROW_HEAD;
	const mid = tile.h / 2 + 1;
	const long = tile.bars === 1 ? "1 bar" : `${tile.bars} bars`;

	/* 1. the plate and its head, as large as it is on its way */
	g.save();
	g.translate(rect.x, rect.y);
	g.scale(rect.w / tile.w, rect.h / tile.h);
	g.beginPath();
	g.rect(0, 0, tile.w, tile.h);
	g.clip();
	g.fillStyle = look.beat;
	g.globalAlpha = s.plays ? PLATE_PLAYS : PLATE[s.index % 2];
	g.fillRect(0, 0, tile.w, tile.h);
	g.globalAlpha = 0.95;
	g.fillRect(0, 0, is_row ? ROW_HEAD - 6 : tile.w,
		is_row ? tile.h : TOP_HEAD - 4);
	/* 2. what is on it comes in as it lands */
	g.globalAlpha = done ** 3;
	g.fillStyle = look.text;
	g.font = `${is_row ? 20 : 16}px ${look.font}`;
	g.fillText(String(s.index + 1), 10, is_row ? mid : 19);
	g.font = `10px ${look.font}`;
	g.fillText(long, is_row ? 10 : 46, is_row ? mid + 16 : 18);
	tile.lines.forEach((line, i) =>
	{
		const seen = s.seen[i];
		const high = board_is_box(line) ? line.h : line.h * 0.52;

		if (!seen)
			return;
		/* 3. each line: the wave, dimmer under notes, then what counts */
		g.fillStyle = look.wave_core;
		g.globalAlpha = done ** 3 * (s.written.snap > 0 ? WAVE_UNDER : 1);
		draw_wave(g, seen.wave, {
			x: line.x + seen.part.from, mid: line.y + line.h - high / 2,
			up: high * 0.42,
		});
		g.globalAlpha = done ** 3;
		if (s.written.snap > 0)
			draw_grid(g, line, { part: seen.part, snap: s.written.snap }, look);
		draw_bars(g, line, seen.part, look);
		draw_notes(g, line, { part: seen.part, written: s.written }, look);
	});
	g.restore();
}

export type t_glow = (g: CanvasRenderingContext2D, at: t_moment) => void;

/* a soft patch of light in each of the lens's three colours */
export function board_glow_create(look: t_look): t_glow
{
	/* 1. each drawn once, then only stretched: brightest on the plate's rim,
	 * nearly dark inside, so that what is on it can be read */
	const sheets = [look.beam_in, look.beam, look.beam_out].map((colour) =>
	{
		const o = new OffscreenCanvas(GLOW_SIZE, GLOW_SIZE).getContext("2d")!;
		const mid = GLOW_SIZE / 2;
		const ball = o.createRadialGradient(mid, mid, 0, mid, mid, mid);

		for (const [at, light] of [[0, 0.1], [0.18, 0.34], [0.33, 1],
			[0.52, 0.36], [0.78, 0.09], [1, 0]])
			ball.addColorStop(at, `rgb(255 255 255 / ${light})`);
		o.fillStyle = ball;
		o.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
		o.globalCompositeOperation = "source-in";
		o.fillStyle = colour;
		o.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
		return o.canvas;
	});

	/* 2. around the plate, with a tail over it: the faster, the longer and
	 * the further its colours come apart. "screen": light on light stays
	 * light, it never burns the numbers out */
	return (g, { rect, speed, light }) =>
	{
		const split = SPLIT[0] + (SPLIT[1] - SPLIT[0]) * speed;

		g.save();
		g.globalCompositeOperation = "screen";
		g.globalAlpha = GLOW_MOST * light * light;
		sheets.forEach((sheet, i) => draw_frame(g, sheet, {
			x: rect.x + (i - 1) * split, y: rect.y + (i - 1) * split * 0.6,
			w: rect.w, h: rect.h,
		}, TAIL * speed));
		g.restore();
	};
}

/* a sheet's soft edge around a rectangle, whatever its shape: the corners as
 * they are, the sides stretched between them, the top one up into a tail */
function draw_frame(g: CanvasRenderingContext2D, sheet: OffscreenCanvas,
	r: t_rect, tail: number): void
{
	/* 1. where each of the three columns and rows is from and goes to */
	const half = GLOW_SIZE / 2, deep = Math.min(GLOW_IN, r.w / 2, r.h / 2);
	const from = [[0, half - 1], [half - 1, 2], [half + 1, half - 1]];
	const edge = GLOW_OUT + deep;
	const across = [[r.x - GLOW_OUT, edge], [r.x + deep, r.w - 2 * deep],
		[r.x + r.w - deep, edge]];
	const down = [[r.y - GLOW_OUT - tail, edge + tail],
		[r.y + deep, r.h - 2 * deep], [r.y + r.h - deep, edge]];

	/* 2. the nine parts, without those that have no size */
	for (const [i, [x, w]] of across.entries())
	{
		for (const [k, [y, h]] of down.entries())
		{
			if (w > 0 && h > 0)
				g.drawImage(sheet, from[i][0], from[k][0], from[i][1],
					from[k][1], x, y, w, h);
		}
	}
}
