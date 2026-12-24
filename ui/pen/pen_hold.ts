// What a press takes hold of: a note that is there, a point of it, its end,
// an empty place. Plain functions: ui/pen/index.ts holds it.
import { GAMES, games_voice } from "../../core/games/index.ts";
import { notes_from } from "../../core/notes/index.ts";
import type { t_chart, t_note, t_spot } from "../../shared/index.ts";
import { pen_new } from "./pen_make.ts";
import type { t_making } from "./pen_make.ts";
import { pen_point_add, pen_point_at } from "./pen_points.ts";
import { pen_is_same, pen_under } from "./pen_stroke.ts";

/* what is held: a new note, a point or the end of one, picked notes, an
 * empty place, a stroke that writes or takes away, or the eraser. `old`: a
 * click that goes nowhere takes this one away */
export type t_held =
	| { readonly how: "new" | "end"; readonly note: t_note;
		readonly others: readonly t_note[]; readonly m: t_making | null;
		readonly old?: t_note }
	| { readonly how: "point"; readonly note: t_note; readonly i: number;
		readonly others: readonly t_note[]; readonly old?: t_note }
	| { readonly how: "move"; readonly notes: readonly t_note[];
		readonly others: readonly t_note[] }
	| { readonly how: "band"; readonly before: readonly t_note[] }
	| { readonly how: "paint"; readonly m: t_making;
		readonly is_erase: boolean }
	| { readonly how: "erase" };

/* a note this tool may take hold of: a short one for a short, a long one
 * only for its own kind */
export function pen_is_ours(m: t_making, note: t_note): boolean
{
	const has = (kind: string): boolean => GAMES[m.chart.game].kinds
		.some((k) => k.kind === kind && k.is_long);

	return note.kind === m.kind.kind
		|| (!has(note.kind) && !m.kind.is_long);
}

/* the note a short tool would change: the one under the pointer, else the one
 * in the very place it would write to, however far that is zoomed in */
export function pen_there(m: t_making, spot: t_spot): t_note | null
{
	const { chart, chart: { game, notes } } = m;
	const near = pen_under(chart, spot);

	if (near && pen_is_ours(m, near))
		return near;
	const fresh = pen_new(m, spot);

	for (let i = notes_from(notes, fresh.at);
		i < notes.length && notes[i].at === fresh.at; i++)
		if (pen_is_ours(m, notes[i])
			&& games_voice(game, notes[i]) === games_voice(game, fresh))
			return notes[i];
	return null;
}

/* a press with a tool that writes long notes */
export function pen_hold_long(m: t_making, spot: t_spot): t_held
{
	/* 1. nothing of its kind there: a new one */
	const { chart } = m, near = pen_under(chart, spot);
	const old = near && pen_is_ours(m, near) ? near : null;
	const others = chart.notes.filter((n) => n !== old);

	if (!old)
		return { how: "new", others, note: pen_new(m, spot), m };
	/* 2. by a point, a new one between two, or its end */
	const is_same = pen_is_same(m, old), gone = is_same ? { old } : {};
	const i = pen_point_at(old, spot);
	const more = i < 0 || spot.is_more ? pen_point_add(m, old, spot) : null;

	if (more)
		return { how: "point", others, ...more, ...spot.is_more ? {} : gone };
	return i >= 0 ? { how: "point", others, note: old, i, ...gone }
		: { how: spot.is_now ? "new" : "end", others, m, ...gone,
			note: old.kind === "balloon" ? { ...old, hits: m.hits }
				: { ...old, marks: old.marks | m.marks } };
}

/* a press with the picking tool, and what is picked from then on */
export function pen_hold_pick(chart: t_chart, spot: t_spot,
	was: ReadonlySet<t_note>)
	: { readonly held: t_held; readonly picked: ReadonlySet<t_note> }
{
	const near = pen_under(chart, spot);
	const rest = (gone: ReadonlySet<t_note>): t_note[] =>
		chart.notes.filter((n) => !gone.has(n));

	/* 1. an empty place: what is dragged over is picked */
	if (!near)
	{
		const picked = spot.is_more ? was : new Set<t_note>();

		return { picked, held: { how: "band", before: [...picked] } };
	}
	/* 2. a point or the end of one that is picked already */
	const i = was.has(near) ? pen_point_at(near, spot) : -1;
	const only = new Set([near]);

	if (i >= 0)
		return { picked: was,
			held: { how: "point", note: near, i, others: rest(only) } };
	if (!spot.is_now && near.to > near.at
		&& Math.abs(near.to - spot.tick) < spot.reach / 1.5
		&& Math.abs(near.to - spot.tick) < Math.abs(near.at - spot.tick))
		return { picked: only,
			held: { how: "end", note: near, others: rest(only), m: null } };
	/* 3. it, with the others if it is one of them */
	const toggled = was.has(near) ? [...was].filter((n) => n !== near)
		: [...was, near];
	const kept = was.has(near) ? was : only;
	const picked = spot.is_more ? new Set(toggled) : kept;

	return { picked, held: { how: "move", others: rest(picked),
		notes: chart.notes.filter((n) => picked.has(n)) } };
}

/* a hand that only shook moves nothing */
export function pen_is_shaking(from: t_spot, to: t_spot): boolean
{
	return Math.abs(to.tick - from.tick) <= from.reach / 3
		&& to.lane === from.lane
		&& Math.hypot((to.x ?? 0) - (from.x ?? 0),
			(to.y ?? 0) - (from.y ?? 0)) < 3;
}
