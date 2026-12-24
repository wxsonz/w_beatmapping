// The lane of the drum games: notes fly to the judge mark at the games' own
// speed.
import { branches_label } from "../../core/branches/index.ts";
import { MARK } from "../../core/games/index.ts";
import
{
	timing_bar_of, timing_bar_tick, timing_meter_at,
} from "../../core/timing/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_note, t_spot } from "../../shared/index.ts";
import
{
	NOTE_BIG_R, NOTE_R, note_colour, note_draw,
} from "../note/index.ts";
import
{
	GHOST, PAST, draw_doomed, draw_ring, scene_notes,
} from "./stage_scene.ts";
import type { t_painter, t_scene } from "./stage_scene.ts";

/* the drum game's play screen, in its px: scripts/player.gd */
const GAME = { lane: 130, beat: 250, judge: 413, wide: 1920 } as const;
/* the mark lights up this long after a note, beats */
const LIT_BEATS = 0.35;
/* lines closer than this, px, are not drawn */
const LINE_PX = 9;
const GRID = 0.28;

/* how large the game's px are here, where the mark is, a beat's width */
export function lane_scale(w: number, h: number)
	: { k: number; judge: number; beat: number }
{
	const k = Math.min(w / GAME.wide, h / GAME.lane);

	return {
		k, beat: GAME.beat * k,
		judge: Math.max(NOTE_BIG_R * k + 12, w * (GAME.judge / GAME.wide)),
	};
}

type t_place = ReturnType<typeof lane_scale>;

/* `speed`: while it plays every note comes at its own, as in the game; at
 * rest all are on the grid, to be written on */
function x_of(s: t_scene, p: t_place, tick: number, speed = 1): number
{
	return p.judge + ((tick - s.now) / BEAT_TICKS) * p.beat * speed;
}

function speed_of(s: t_scene, tick: number): number
{
	return s.is_playing
		? s.chart.effects.findLast((e) => e.tick <= tick)?.speed ?? 1 : 1;
}

/* the grid that is written on: parts of beats as far as they can be told
 * apart, beats of the meter, bars. A section's bar is in the ribbon's
 * colour */
function draw_lines(g: CanvasRenderingContext2D, s: t_scene,
	p: t_place): void
{
	const { look, timing } = s;
	const left = s.now - (p.judge / p.beat) * BEAT_TICKS;
	const right = s.now + ((s.w - p.judge) / p.beat) * BEAT_TICKS;
	const step = BEAT_TICKS / (p.beat / s.snap >= LINE_PX ? s.snap : 1);
	const tall = NOTE_BIG_R * p.k;

	for (let bar = Math.max(0, Math.floor(timing_bar_of(timing, left)));
		timing_bar_tick(timing, bar) <= right; bar++)
	{
		/* 1. the lines in a bar */
		const start = timing_bar_tick(timing, bar);
		const end = timing_bar_tick(timing, bar + 1);
		const beat = (end - start) / timing_meter_at(timing, bar).num;
		const speed = speed_of(s, start), is_cut = s.cuts.includes(bar);
		const x = Math.round(x_of(s, p, start, speed));

		g.fillStyle = look.beat;
		for (let tick = start + step; !s.is_playing && tick < end; tick += step)
		{
			g.globalAlpha = (tick - start) % beat === 0 ? 2 * GRID : GRID;
			g.fillRect(Math.round(x_of(s, p, tick)), s.h / 2 - tall,
				1, 2 * tall);
		}
		/* 2. its own, with its number */
		g.globalAlpha = 1;
		g.fillStyle = is_cut ? look.one : look.bar;
		g.fillRect(x - 1, 0, is_cut ? 3 : 2, s.h);
		g.font = `${Math.round(11 + 4 * p.k)}px ${look.font}`;
		g.fillText(String(bar + 1), x + 8, 17 + 2 * p.k);
	}
}

/* where a branch is: its band is lighter, with the way that is shown under
 * it, so that colour is not all that says it */
function draw_branches(
	g: CanvasRenderingContext2D, s: t_scene, p: t_place): void
{
	const band = 0.8 * GAME.lane * p.k, low = (s.h + band) / 2;

	for (const { at, to } of s.chart.branches ?? [])
	{
		/* 1. as far as it is in sight */
		const from = Math.max(0, x_of(s, p, at));
		const end = Math.min(s.w, x_of(s, p, to));

		if (end <= from)
			continue;
		g.fillStyle = s.look.beat;
		g.globalAlpha = 0.28;
		g.fillRect(from, low - band, end - from, band);
		g.globalAlpha = 1;
		g.fillRect(from, low - 3, end - from, 3);
		/* 2. its name, where there is room under the band */
		g.fillStyle = s.look.text;
		g.font = `${Math.round(9 + 3 * p.k)}px ${s.look.font}`;
		if (end - from > 60 && s.h - low > 10)
			g.fillText(`${branches_label(s.chart.way)} way`, from + 8,
				Math.min(s.h - 3, low + 11 + 2 * p.k));
	}
}

/* two rings, filled with light just after a note went through */
function draw_judge(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	last: t_note | undefined): void
{
	const since = last ? (s.now - last.at) / BEAT_TICKS : Infinity;
	const lit = last && s.now < last.to ? 0.7 : 1 - since / LIT_BEATS;
	const at = { x: p.judge, y: s.h / 2 };

	draw_ring(g, { ...at, r: NOTE_BIG_R * p.k }, 2, s.look.beat);
	draw_ring(g, { ...at, r: NOTE_R * p.k }, 3, s.look.text);
	if (!last || !s.is_playing || lit <= 0)
		return;
	g.globalAlpha = 0.75 * Math.min(1, lit);
	g.fillStyle = s.look[note_colour(s.chart, last)];
	g.fill();
	g.globalAlpha = 1;
}

function draw(g: CanvasRenderingContext2D, s: t_scene): void
{
	/* 1. the hit band, warm in kiai or go-go */
	const p = lane_scale(s.w, s.h), { look } = s;
	const band = 0.8 * GAME.lane * p.k;
	const is_hot = s.chart.effects.findLast((e) => e.tick <= s.now)?.is_hot;

	g.fillStyle = is_hot ? look.don : look.grid;
	g.globalAlpha = is_hot ? 0.2 : 0.42;
	g.fillRect(0, (s.h - band) / 2, s.w, band);
	g.globalAlpha = 1;
	draw_branches(g, s, p);
	draw_lines(g, s, p);
	/* 2. the notes, the next one on top, those gone by faint. A slow one
	 * is in sight for longer */
	const slow = s.is_playing ? Math.max(0.1,
		Math.min(1, ...s.chart.effects.map((e) => e.speed))) : 1;
	const wide = (px: number): number =>
		(px / p.beat / slow + 1) * BEAT_TICKS;
	const notes = scene_notes(s, s.now - wide(p.judge), s.now + wide(s.w));
	const put = (note: t_note): void =>
	{
		const speed = speed_of(s, note.at), x = x_of(s, p, note.at, speed);
		const at = { x, y: s.h / 2, r: NOTE_R * p.k,
			to_x: x + ((note.to - note.at) / BEAT_TICKS) * p.beat * speed };

		if (at.to_x < -p.beat || x > s.w + p.beat)
			return;
		if (s.picked.has(note))
		{
			const r = at.r * ((note.marks & MARK.big) !== 0
				? NOTE_BIG_R / NOTE_R : 1) + 5;

			g.fillStyle = look.note_pick;
			g.beginPath();
			g.roundRect(x - r, at.y - r, at.to_x - x + 2 * r, 2 * r, r);
			g.fill();
		}
		note_draw(g, note, at, look);
	};

	draw_judge(g, s, p, notes.findLast((n) => n.at <= s.now));
	for (const note of notes.reverse())
	{
		g.globalAlpha = note.to < s.now - 1 ? PAST : 1;
		put(note);
	}
	/* 3. what a press would do */
	g.globalAlpha = GHOST;
	for (const note of s.ghost
		? [s.ghost.note, ...s.ghost.more ?? []] : [])
	{
		const x = x_of(s, p, note.at);

		if (!s.ghost?.is_erase)
			put(note);
		else if (x > 0 && x < s.w)
			draw_doomed(g, { x, y: s.h / 2, r: NOTE_R * p.k * 0.62 }, look);
	}
	g.globalAlpha = 1;
}

function spot(s: t_scene, x: number): t_spot
{
	const p = lane_scale(s.w, s.h);
	const tick = s.now + ((x - p.judge) / p.beat) * BEAT_TICKS;

	return { tick, lane: 0, bar: timing_bar_of(s.timing, tick),
		reach: (NOTE_R * p.k * BEAT_TICKS) / p.beat * Math.min(1, 3 / s.snap) };
}

export const STAGE_LANE: t_painter = { draw, spot };
