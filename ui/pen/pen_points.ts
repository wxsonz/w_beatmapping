// The points of notes with a shape: which one is under the pointer, one more
// between two, one moved, one taken out.
import { OSU_FIELD, SDVX } from "../../core/games/index.ts";
import { notes_snap } from "../../core/notes/index.ts";
import type { t_note, t_point, t_spot } from "../../shared/index.ts";
import { pen_timed } from "./pen_make.ts";
import type { t_making } from "./pen_make.ts";

/* a point is under the pointer this near, of the field's width */
const NEAR = 0.035;

type t_room = Pick<t_making, "chart" | "step" | "last">;

function wide_of(note: t_note): number
{
	return note.kind === "laser" ? SDVX.laser_most : OSU_FIELD.w;
}

/* how near a point is, 1 is just near enough; along the time a tick counts,
 * on the field the height */
function far_of(note: t_note, p: t_point, spot: t_spot): number
{
	const dx = ((spot.x ?? 0) - p.x) / wide_of(note) / NEAR;

	return spot.is_now
		? Math.hypot(dx, ((spot.y ?? 0) - p.y) / wide_of(note) / NEAR)
		: Math.max(Math.abs(dx) / 2,
			Math.abs(spot.tick - note.at - p.tick) / spot.reach);
}

/* the point under the pointer, -1: none. Only in a picture with a width */
export function pen_point_at(note: t_note, spot: t_spot): number
{
	if (spot.x === undefined || note.path.length < 2
		|| (note.kind === "slider") !== (spot.is_now ?? false))
		return -1;
	const far = note.path.map((p) => far_of(note, p, spot));
	const best = Math.min(...far);

	return best <= 1 ? far.lastIndexOf(best) : -1;
}

/* one more point where the pointer is on the note, and which it is; null
 * where the picture does not say */
export function pen_point_add(m: t_room, note: t_note, spot: t_spot)
	: { readonly note: t_note; readonly i: number } | null
{
	/* 1. between the two it is nearest to */
	const { path } = note, { x, y } = spot;

	if (x === undefined || path.length < 2
		|| (note.kind === "slider") !== (spot.is_now ?? false))
		return null;
	const tick = notes_snap(spot.tick, m.step, m.last) - note.at;
	const between = (a: t_point, b: t_point): number => spot.is_now
		? Math.hypot(x - a.x, (y ?? 0) - a.y) + Math.hypot(x - b.x,
			(y ?? 0) - b.y) - Math.hypot(a.x - b.x, a.y - b.y)
		: Number(tick < a.tick || tick > b.tick);
	const costs = path.slice(1).map((b, i) => between(path[i], b));
	const i = 1 + costs.indexOf(Math.min(...costs));
	const point = { x: Math.round(x), y: spot.is_now ? Math.round(y ?? 0) : 0,
		tick: spot.is_now ? 0 : tick };

	return { i, note: { ...note,
		path: [...path.slice(0, i), point, ...path.slice(i)] } };
}

/* a point goes with the pointer */
export function pen_point_move(m: t_room, note: t_note, i: number,
	spot: t_spot): t_note
{
	/* 1. on the field it goes anywhere, and the slider takes as long as it
	 * gets */
	const { path } = note, last = path.length - 1;
	const x = Math.round(Math.max(0,
		Math.min(wide_of(note), spot.x ?? path[i].x)));
	const put = (point: t_point): t_point[] =>
		path.map((p, k) => k === i ? point : p);

	if (spot.is_now)
		return pen_timed(m, { ...note, path: put({ x, tick: 0, y: Math.round(
			Math.max(0, Math.min(OSU_FIELD.h, spot.y ?? 0))) }) });
	/* 2. along the time it stays between its neighbours; a laser may have
	 * two at one tick */
	const gap = note.kind === "laser" ? 0 : m.step;
	const want = notes_snap(spot.tick, m.step, m.last) - note.at;
	const next = i === last ? Infinity : path[i + 1].tick - gap;
	const tick = i === 0 ? 0
		: Math.max(path[i - 1].tick + gap, Math.min(want, next));

	return { ...note, path: put({ x, y: 0, tick }),
		to: i === last ? note.at + tick : note.to };
}

/* without one of the points between its ends; null for those */
export function pen_point_drop(
	m: t_room, note: t_note, i: number): t_note | null
{
	const less = { ...note, path: note.path.filter((_, k) => k !== i) };

	if (i < 1 || i >= note.path.length - 1)
		return null;
	return note.kind === "slider" ? pen_timed(m, less) : less;
}
