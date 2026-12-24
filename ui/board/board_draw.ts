// The picture of the board: a plate for each section, on it its bars, large
// numbers first and the waveform small under them.
import { peaks_range } from "../../core/peaks/index.ts";
import type { t_peaks } from "../../core/peaks/index.ts";
import type { t_look } from "../track/index.ts";
import { board_branch_draw } from "./board_branch.ts";
import
{
	ROW_HEAD, TOP_HEAD, board_is_box, board_is_row,
} from "./board_layout.ts";
import type { t_line, t_rect, t_tile } from "./board_layout.ts";
import type { t_moment } from "./board_motion.ts";
import
{
	board_ghost_draw, board_grid_draw, board_notes_draw,
} from "./board_notes.ts";
import type { t_line_look, t_part, t_written } from "./board_notes.ts";
import type { t_note_stamps } from "../note/index.ts";

/* the song as the board needs it: the sample at a bar or a part of one */
export type t_song_bars =
{
	readonly peaks: t_peaks;
	readonly at: (bar: number) => number;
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
const PLATE_CHORUS = 0.38;
/* the light: its sheet's size, px it reaches out, how far its colours are
 * apart at rest and at full speed, and its tail at full speed */
const GLOW_SIZE = 64;
const GLOW_OUT = 30;
/* px it reaches in before it is even, and how bright it gets */
const GLOW_IN = 14;
const GLOW_MOST = 0.8;
const SPLIT = [4, 20];
const TAIL = 150;

export function board_outline(
	s: t_song_bars, line: t_line, part: t_part): t_outline
{
	/* 1. as many steps as px, each its lowest and highest */
	const wide = Math.max(1, Math.ceil(part.to - part.from));
	const out = new Float32Array(2 * wide);
	const step = line.bars / line.w, first = line.bar + part.from * step;
	let to = s.at(first);

	for (let x = 0; x < wide; x++)
	{
		const from = to;

		to = s.at(first + (x + 1) * step);
		const r = peaks_range(s.peaks, from, to);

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
		if (!is_box && !is_cut_off)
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

/* the part of the song a section is: the same letter comes again */
function draw_letter(g: CanvasRenderingContext2D, tile: t_tile,
	letter: string, look: t_look): void
{
	const right = board_is_row(tile) ? ROW_HEAD - 6 : tile.w;

	g.fillStyle = look.head;
	g.font = `15px ${look.font}`;
	g.fillText(letter, right - g.measureText(letter).width - 7, 19);
}

/* a section's number, and a few words with it */
function draw_name(g: CanvasRenderingContext2D, tile: t_tile,
	{ index, says }: { index: number; says: string }, look: t_look): void
{
	const is_row = board_is_row(tile), mid = tile.h / 2 + 1;

	g.fillStyle = look.text;
	g.font = `${is_row ? 20 : 16}px ${look.font}`;
	g.fillText(String(index + 1), 10, is_row ? mid : 19);
	g.font = `10px ${look.font}`;
	g.fillText(says, is_row ? 10 : 46, is_row ? mid + 16 : 18);
}

/* the pointer is on a section's head: lit, with what a click there does */
export function board_head_draw(g: CanvasRenderingContext2D, tile: t_tile,
	s: { index: number; says: string }, look: t_look): void
{
	const is_row = board_is_row(tile);
	const w = is_row ? ROW_HEAD - 6 : tile.w;
	const h = is_row ? tile.h : TOP_HEAD - 4;

	/* 1. over what was there */
	g.save();
	g.translate(tile.x, tile.y);
	g.fillStyle = look.beat;
	g.fillRect(0, 0, w, h);
	g.strokeStyle = look.text;
	g.lineWidth = 2;
	g.strokeRect(1, 1, w - 2, h - 2);
	draw_name(g, tile, s, look);
	g.restore();
}

/* the same letter: the same part again; `role`: what it is in the song's
 * form. Either may be "" */
export type t_part_name =
	{ readonly letter: string; readonly role: string };
export type t_tile_look =
{
	readonly at: t_moment;
	/* which section, from 0 */
	readonly index: number;
	readonly plays: boolean;
	readonly part: t_part_name;
	/* for each of its lines the part in sight and its wave; null: none is */
	readonly seen: readonly (t_seen | null)[];
	readonly written: t_written;
	readonly stamps: t_note_stamps;
};
export type t_seen = { readonly part: t_part; readonly wave: t_outline };

function plate_of(s: t_tile_look): number
{
	if (s.plays)
		return PLATE_PLAYS;
	return s.part.role === "chorus" ? PLATE_CHORUS : PLATE[s.index % 2];
}

export function board_tile_draw(g: CanvasRenderingContext2D, tile: t_tile,
	s: t_tile_look, look: t_look): void
{
	const { rect, done } = s.at;
	const is_row = board_is_row(tile);
	const long = tile.bars === 1 ? "1 bar" : `${tile.bars} bars`;
	const { role } = s.part;
	/* a row is as long as it looks, a box has room for both */
	const says = is_row ? role || long
		: [role, long].filter((x) => x !== "").join(", ");

	/* 1. the plate and its head, as large as it is on its way */
	g.save();
	g.translate(rect.x, rect.y);
	g.scale(rect.w / tile.w, rect.h / tile.h);
	g.beginPath();
	g.rect(0, 0, tile.w, tile.h);
	g.clip();
	g.fillStyle = look.beat;
	g.globalAlpha = plate_of(s);
	g.fillRect(0, 0, tile.w, tile.h);
	g.globalAlpha = 0.95;
	g.fillRect(0, 0, is_row ? ROW_HEAD - 6 : tile.w,
		is_row ? tile.h : TOP_HEAD - 4);
	/* 2. what is on it comes in as it lands */
	g.globalAlpha = done ** 3;
	draw_name(g, tile, { index: s.index, says }, look);
	draw_letter(g, tile, s.part.letter, look);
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
			board_grid_draw(g, line, { part: seen.part, written: s.written },
				look);
		board_branch_draw(g, line, { part: seen.part, written: s.written },
			look);
		draw_bars(g, line, seen.part, look);
		board_notes_draw(g, line, line_look(s, seen, look));
	});
	g.restore();
}

function line_look(s: t_tile_look, { part }: t_seen, look: t_look): t_line_look
{
	return { part, written: s.written, stamps: s.stamps, look };
}

/* over a tile that is there already: the note a press would write */
export function board_tile_ghost(g: CanvasRenderingContext2D, tile: t_tile,
	s: t_tile_look, look: t_look): void
{
	/* 1. inside its plate */
	g.save();
	g.translate(s.at.rect.x, s.at.rect.y);
	g.beginPath();
	g.rect(0, 0, tile.w, tile.h);
	g.clip();
	/* 2. on each line that is seen */
	tile.lines.forEach((line, i) =>
	{
		const seen = s.seen[i];

		if (seen)
			board_ghost_draw(g, line, line_look(s, seen, look));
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
