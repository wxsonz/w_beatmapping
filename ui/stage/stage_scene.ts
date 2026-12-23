// What a stage's painters share: the moment to be drawn, and small helpers.
import { games_tool } from "../../core/games/index.ts";
import { notes_between } from "../../core/notes/index.ts";
import { timing_tick_at } from "../../core/timing/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type
{
	t_chart, t_hand, t_note, t_spot, t_timing,
} from "../../shared/index.ts";
import type { t_ghost } from "../pen/index.ts";
import type { t_look } from "../track/index.ts";

export type t_scene =
{
	readonly chart: t_chart;
	readonly timing: t_timing;
	readonly rate: number;
	/* bars that start a section */
	readonly cuts: readonly number[];
	/* parts of a beat with a line each */
	readonly snap: number;
	/* the longest note, ticks */
	readonly longest: number;
	readonly picked: ReadonlySet<t_note>;
	readonly ghost: t_ghost | null;
	readonly hand: t_hand;
	readonly is_playing: boolean;
	/* the playhead, ticks */
	readonly now: number;
	readonly w: number;
	readonly h: number;
	readonly look: t_look;
};
export type t_painter =
{
	readonly draw: (g: CanvasRenderingContext2D, s: t_scene) => void;
	/* the place in the song and on the lanes under a point */
	readonly spot: (s: t_scene, x: number, y: number) => t_spot;
};

/* notes gone by, and the one a press would write */
export const PAST = 0.28;
export const GHOST = 0.5;

/* seconds until a tick is there; less than 0: it was */
export function scene_until(s: t_scene, tick: number): number
{
	return (timing_tick_at(s.timing, s.rate, tick)
		- timing_tick_at(s.timing, s.rate, s.now)) / s.rate;
}

/* the ticks from so many seconds before now to so many after, roughly */
export function scene_window(
	s: t_scene, before_s: number, after_s: number): [number, number]
{
	const beat_s = scene_until(s, s.now + BEAT_TICKS) || 0.5;

	return [s.now - (2 * before_s / beat_s) * BEAT_TICKS,
		s.now + (2 * after_s / beat_s) * BEAT_TICKS];
}

export function scene_notes(
	s: t_scene, from: number, to: number): t_note[]
{
	return notes_between(s.chart.notes, from, to, s.longest);
}

/* a hand that writes takes hold only of what is at this moment, any other
 * of all that can be seen */
export function scene_can_hit(s: t_scene, note: t_note): boolean
{
	const writes = games_tool(s.chart.game, s.hand.cursor) !== null;
	const half = BEAT_TICKS / s.snap / 2;

	return !writes || (note.at <= s.now + half && note.to >= s.now - half)
		|| (note.path.length > 1 && s.picked.has(note));
}

export function draw_ring(g: CanvasRenderingContext2D,
	at: { x: number; y: number; r: number }, wide: number,
	colour: string): void
{
	g.beginPath();
	g.arc(at.x, at.y, Math.max(0, at.r), 0, 2 * Math.PI);
	g.lineWidth = wide;
	g.strokeStyle = colour;
	g.stroke();
}

export function draw_disc(g: CanvasRenderingContext2D,
	at: { x: number; y: number; r: number }, colour: string): void
{
	g.beginPath();
	g.arc(at.x, at.y, Math.max(0, at.r), 0, 2 * Math.PI);
	g.fillStyle = colour;
	g.fill();
}

/* the note the eraser would take: crossed out */
export function draw_doomed(g: CanvasRenderingContext2D,
	at: { x: number; y: number; r: number }, look: t_look): void
{
	const { x, y, r } = at;

	g.globalAlpha = 1;
	/* 1. a dark cross under a light one */
	for (const [colour, wide] of [[look.back, 0.5], [look.text, 0.2]] as const)
	{
		g.strokeStyle = colour;
		g.lineWidth = Math.max(2, r * wide);
		g.beginPath();
		g.moveTo(x - r, y - r);
		g.lineTo(x + r, y + r);
		g.moveTo(x + r, y - r);
		g.lineTo(x - r, y + r);
		g.stroke();
	}
}

/* a point of a shape to take hold of */
export function draw_handle(g: CanvasRenderingContext2D, x: number,
	y: number, look: t_look): void
{
	g.fillStyle = look.note_ink;
	g.fillRect(x - 7, y - 7, 14, 14);
	g.fillStyle = look.note_pick;
	g.fillRect(x - 5, y - 5, 10, 10);
}
