// The notes a pen makes: new ones where it points, and what dragging does to
// them in each game. Plain functions: ui/pen/index.ts holds the pen.
import { curve_beat_px, curve_of } from "../../core/curve/index.ts";
import
{
	OSU_FIELD, SDVX, games_fit, games_note,
} from "../../core/games/index.ts";
import type { t_kind } from "../../core/games/index.ts";
import { notes_snap } from "../../core/notes/index.ts";
import { ways_simple } from "../../core/ways/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type
{
	t_chart, t_note, t_point, t_spot,
} from "../../shared/index.ts";

/* what is written with, on which chart */
export type t_making =
{
	readonly chart: t_chart;
	readonly kind: t_kind;
	readonly marks: number;
	readonly hits: number;
	/* ticks between two places, and the last there is */
	readonly step: number;
	readonly last: number;
};

/* a note put by the beat alone goes this share of a slider's way from the
 * one before, turned by this much each time, so that none hide another */
const WALK = 0.8;
const TURN = 2.4;
const WALK_MOST = 230;
const EDGE = 40;

function hold(n: number, least: number, most: number): number
{
	return Math.max(least, Math.min(most, n));
}

function on_field(x: number, y: number): { x: number; y: number }
{
	return { x: Math.round(hold(x, 0, OSU_FIELD.w)),
		y: Math.round(hold(y, 0, OSU_FIELD.h)) };
}

/* from a place some px on, turned until it stays on the field */
function walk(from: t_point, px: number, seed: number): t_point
{
	for (let i = 0; i < 8; i++)
	{
		const a = seed * TURN + i * (Math.PI / 4);
		const x = from.x + px * Math.cos(a), y = from.y + px * Math.sin(a);

		if (x >= EDGE && x <= OSU_FIELD.w - EDGE
			&& y >= EDGE && y <= OSU_FIELD.h - EDGE)
			return { ...on_field(x, y), tick: 0 };
	}
	return { ...on_field(from.x + px / 2, OSU_FIELD.h / 2), tick: 0 };
}

/* where a note goes that was only given a time */
function place_of(chart: t_chart, at: number): t_point
{
	const before = chart.notes.findLast((n) => n.at < at && n.path.length > 0);

	if (!before)
		return { x: OSU_FIELD.w / 2, y: OSU_FIELD.h / 2, tick: 0 };
	const beats = (at - before.to) / BEAT_TICKS;
	const from = before.path[
		before.hits % 2 === 0 ? 0 : before.path.length - 1];

	return walk(from, Math.min(WALK_MOST,
		Math.max(0.25, beats) * curve_beat_px(chart, at) * WALK),
	Math.round((at / BEAT_TICKS) * 4));
}

/* the panels a tail can start from, in order: three beside, three above and
 * below */
export function pen_tail(panel: number, other: number): string | null
{
	const row = panel >> 2, col = panel & 3;

	if (panel === other)
		return null;
	if (other >> 2 === row)
		return String((other & 3) - Number((other & 3) > col));
	if ((other & 3) === col)
		return String(3 + (other >> 2) - Number(other >> 2 > row));
	return null;
}

/* the way back: the panel a tail starts from */
export function pen_tail_panel(panel: number, tail: string): number
{
	const row = panel >> 2, col = panel & 3, i = Number(tail) || 0;

	if (i < 3)
		return 4 * row + i + Number(i >= col);
	return 4 * (i - 3 + Number(i - 3 >= row)) + col;
}

/* a slider takes as long as its length says, on the grid */
export function pen_timed(m: Pick<t_making, "chart" | "step">,
	note: t_note): t_note
{
	const beats = curve_of(note).length / curve_beat_px(m.chart, note.at);
	const steps = Math.max(1, Math.round((beats * BEAT_TICKS) / m.step));

	return { ...note, to: note.at + steps * m.step * Math.max(1, note.hits) };
}

/* a new note at a place */
export function pen_new(m: t_making, spot: t_spot): t_note
{
	/* 1. what all have */
	const { chart, kind: { kind, is_long }, step } = m, { game } = chart;
	const at = notes_snap(spot.tick, step, m.last);
	const lane = games_fit(game, m.kind, spot.lane ?? 0);
	const note = games_note({ kind, at, lane,
		to: is_long ? at + BEAT_TICKS : at,
		marks: kind === "balloon" ? 0 : m.marks });

	/* 2. what only some have */
	if (kind === "balloon")
		return { ...note, hits: m.hits };
	if (kind === "slide")
		return { ...note, to: at + 2 * BEAT_TICKS,
			shape: ways_simple(lane, (lane + 4) % 8) };
	if (kind === "hold" && game === "jubeat")
		return { ...note, shape: "0" };
	if (kind === "laser")
	{
		const x = spot.x ?? (lane === SDVX.laser ? 0 : SDVX.laser_most);

		return { ...note, path: [{ x, y: 0, tick: 0 },
			{ x, y: 0, tick: BEAT_TICKS }] };
	}
	if ((game !== "osu" && game !== "catch")
		|| kind === "spinner" || kind === "bananas")
		return note;
	/* 3. a place on the field */
	const on = spot.x === undefined ? place_of(chart, at)
		: { ...on_field(spot.x, spot.y ?? 0), tick: 0 };
	const head = game === "catch" ? { ...on, y: 0 } : on;

	if (kind === "slider")
		return { ...note, path: [head,
			walk(head, curve_beat_px(chart, at), at / BEAT_TICKS)] };
	return { ...note, path: is_long
		? [head, { ...head, tick: BEAT_TICKS }] : [head] };
}

/* a drag on a picture of one moment: it says where */
function drag_place(m: t_making, note: t_note, spot: t_spot): t_note
{
	const { game } = m.chart, lane = spot.lane ?? note.lane;

	/* 1. what has a place on a field */
	if (note.kind === "slider")
		return pen_timed(m, { ...note, path: [note.path[0],
			{ ...on_field(spot.x ?? 0, spot.y ?? 0), tick: 0 }] });
	if (note.kind === "circle")
		return { ...note, path:
			[{ ...on_field(spot.x ?? 0, spot.y ?? 0), tick: 0 }] };
	/* 2. what goes to another button or panel */
	if (note.kind === "slide")
		return lane > 7 || lane === note.lane ? note
			: { ...note, shape: ways_simple(note.lane, lane) };
	if (note.kind === "hold" && game === "jubeat")
		return { ...note, shape: pen_tail(note.lane, lane) ?? note.shape };
	return note.to > note.at || note.path.length > 0 ? note
		: { ...note, lane: games_fit(game, m.kind, lane) };
}

/* a drag along the time */
function drag_time(m: t_making, note: t_note, spot: t_spot): t_note
{
	/* 1. a short one goes along */
	const { game } = m.chart, at = notes_snap(spot.tick, m.step, m.last);

	if (!m.kind.is_long)
		return { ...note, at, to: at,
			lane: games_fit(game, m.kind, spot.lane ?? note.lane),
			path: game === "catch" && spot.x !== undefined
				? [{ x: on_field(spot.x, 0).x, y: 0, tick: 0 }] : note.path };
	/* 2. a long one ends there; a laser may be over at once */
	const head = note.path[0], tail = note.path[note.path.length - 1];
	const x = Math.round(spot.x ?? tail?.x ?? 0);
	const is_slam = note.kind === "laser" && at <= note.at
		&& Math.abs(x - head.x) > 5;
	const to = is_slam ? note.at : Math.max(note.at + m.step, at);

	if (note.kind === "laser" || note.kind === "stream")
		return { ...note, to, path: [head,
			{ x: hold(x, 0, note.kind === "laser"
				? SDVX.laser_most : OSU_FIELD.w), y: 0, tick: to - note.at }] };
	if (note.kind !== "slider")
		return { ...note, to };
	/* 3. a slider gets as long as the time it takes */
	const px = ((to - note.at) / BEAT_TICKS) * curve_beat_px(m.chart, note.at);

	return { ...note, to, path: [head, walk(head, px, note.at / BEAT_TICKS)] };
}

/* a note just made, with the pointer elsewhere */
export function pen_drag(m: t_making, note: t_note, spot: t_spot): t_note
{
	return spot.is_now ? drag_place(m, note, spot) : drag_time(m, note, spot);
}

/* a long note's end somewhere else, its shape as it was */
export function pen_end(m: Pick<t_making, "step" | "last">, note: t_note,
	spot: t_spot): t_note
{
	const to = Math.max(note.at + m.step,
		notes_snap(spot.tick, m.step, m.last));
	const by = to - note.at, was = note.to - note.at;
	const fits = note.path.filter((p, i) => i === 0 || p.tick < by);
	const tail = note.path[note.path.length - 1];

	if (note.kind !== "laser" && note.kind !== "stream")
		return { ...note, to };
	return { ...note, to, path: by >= was
		? [...note.path.slice(0, -1), { ...tail, tick: by }]
		: [...fits, { ...tail, tick: by }] };
}
