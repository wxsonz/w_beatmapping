// What the tools of the notes page do: turns presses and drags on any picture
// into notes. It asks for changes, the session makes them.
import { GAMES, games_tool } from "../../core/games/index.ts";
import
{
	notes_flip, notes_near, notes_put, notes_snap,
} from "../../core/notes/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_chart, t_note, t_spot } from "../../shared/index.ts";
import { pen_drag, pen_end, pen_new } from "./pen_make.ts";
import type { t_making } from "./pen_make.ts";
import { pen_between, pen_by, pen_move, pen_paste } from "./pen_pick.ts";
import type { t_by } from "./pen_pick.ts";
import
{
	pen_point_add, pen_point_at, pen_point_drop, pen_point_move,
} from "./pen_points.ts";

export { pen_tail, pen_tail_panel, pen_timed } from "./pen_make.ts";
export type { t_by } from "./pen_pick.ts";

export type t_pen =
{
	/* "listen", "pick", "erase", or one of the game's: core/games */
	readonly tool: string;
	/* the switches new notes get, bits */
	readonly marks: number;
	/* parts of a beat it writes on */
	readonly snap: number;
	/* for the next balloon */
	readonly hits: number;
};
/* the note a press would make, or take away */
export type t_ghost = { readonly note: t_note; readonly is_erase: boolean };

export type t_pen_calls =
{
	readonly chart: () => t_chart | null;
	/* what follows is a change of its own */
	readonly grab: () => void;
	readonly set_notes: (notes: readonly t_note[], what?: string) => void;
	/* the last tick a note can be on */
	readonly last: () => number;
	/* a note was written: it is heard */
	readonly wrote: (note: t_note) => void;
	/* other notes are picked now */
	readonly picked: () => void;
};

export type t_pen_owner =
{
	readonly now: () => t_pen;
	readonly set: (change: Partial<t_pen>) => void;
	readonly ghost: (spot: t_spot | null) => t_ghost | null;
	/* `is_right`: the other button, it always erases */
	readonly press: (spot: t_spot, is_right: boolean) => void;
	readonly drag: (spot: t_spot) => void;
	readonly release: () => void;
	/* a note with the tool in hand, without a pointer */
	readonly write: (tick: number, lane: number) => t_note | null;
	readonly picked: () => readonly t_note[];
	readonly pick: (notes: readonly t_note[]) => void;
	/* the picked ones, each changed */
	readonly change: (what: string, to: (note: t_note) => t_note) => void;
	readonly move: (by: t_by) => void;
	readonly remove: () => void;
	readonly flip: () => void;
	readonly copy: () => number;
	/* what was copied, from a tick on; it is picked */
	readonly paste: (tick: number) => number;
	/* a drag over an empty place is going on */
	readonly is_band: () => boolean;
};

/* what is held: a new note, a point or the end of one, picked notes, an
 * empty place, or the eraser */
type t_held =
	| { readonly how: "new" | "end"; readonly note: t_note;
		readonly others: readonly t_note[] }
	| { readonly how: "point"; readonly note: t_note; readonly i: number;
		readonly others: readonly t_note[] }
	| { readonly how: "move"; readonly notes: readonly t_note[];
		readonly others: readonly t_note[] }
	| { readonly how: "band"; readonly before: readonly t_note[] }
	| { readonly how: "erase" };

type t_desk =
{
	pen: t_pen;
	held: t_held | null;
	from: t_spot | null;
	/* the pointer went further than a hand shakes */
	is_moved: boolean;
	picked: ReadonlySet<t_note>;
	clip: readonly t_note[];
};

/* the note under the pointer: what the picture says, else by its tick */
function under(chart: t_chart, spot: t_spot): t_note | null
{
	return spot.hit !== undefined ? spot.hit
		: notes_near(chart.notes, spot);
}

function making(chart: t_chart, pen: t_pen, last: number): t_making | null
{
	const kind = games_tool(chart.game, pen.tool);
	const known = GAMES[chart.game].marks.reduce((all, m) => all | m.bit, 0);

	return kind && { chart, kind, last, step: BEAT_TICKS / pen.snap,
		marks: pen.marks & known, hits: pen.hits };
}

/* a note this tool may take hold of: a short one for a short, a long one
 * only for its own kind */
function is_ours(m: t_making, note: t_note): boolean
{
	const has = (kind: string): boolean => GAMES[m.chart.game].kinds
		.some((k) => k.kind === kind && k.is_long);

	return note.kind === m.kind.kind
		|| (!has(note.kind) && !m.kind.is_long);
}

/* what a press with a writing tool takes hold of */
function hold_writing(
	m: t_making, spot: t_spot): Extract<t_held, { note: t_note }>
{
	/* 1. nothing of its kind there: a new one */
	const { chart } = m, near = under(chart, spot);
	const old = near && is_ours(m, near) ? near : null;
	const others = chart.notes.filter((n) => n !== old);

	if (!old)
		return { how: "new", others, note: pen_new(m, spot) };
	/* 2. a short one becomes the tool's kind and goes along */
	if (!m.kind.is_long)
		return { how: "new", others, note: { ...pen_new(m, spot),
			at: old.at, to: old.at, lane: old.lane,
			path: old.path.length > 0 ? old.path : [] } };
	/* 3. a long one is held by a point, a new one between two, or its end */
	const i = pen_point_at(old, spot);
	const more = i < 0 || spot.is_more ? pen_point_add(m, old, spot) : null;

	if (more)
		return { how: "point", others, ...more };
	return i >= 0 ? { how: "point", others, note: old, i }
		: { how: spot.is_now ? "new" : "end", others,
			note: old.kind === "balloon" ? { ...old, hits: m.hits }
				: { ...old, marks: m.marks } };
}

/* what a press with the picking tool takes hold of */
function hold_picking(h: t_desk, chart: t_chart, spot: t_spot): t_held
{
	const near = under(chart, spot);
	const rest = (notes: readonly t_note[]): t_note[] =>
	{
		const gone = new Set(notes);

		return chart.notes.filter((n) => !gone.has(n));
	};

	/* 1. an empty place: what is dragged over is picked */
	if (!near)
	{
		h.picked = spot.is_more ? h.picked : new Set();
		return { how: "band", before: [...h.picked] };
	}
	/* 2. a point or the end of one that is picked already */
	const i = h.picked.has(near) ? pen_point_at(near, spot) : -1;

	if (i >= 0)
		return { how: "point", note: near, i, others: rest([near]) };
	if (!spot.is_now && near.to > near.at
		&& Math.abs(near.to - spot.tick) < spot.reach / 1.5
		&& Math.abs(near.to - spot.tick) < Math.abs(near.at - spot.tick))
	{
		h.picked = new Set([near]);
		return { how: "end", note: near, others: rest([near]) };
	}
	/* 3. it, with the others if it is one of them */
	if (spot.is_more)
		h.picked = h.picked.has(near)
			? new Set([...h.picked].filter((n) => n !== near))
			: new Set([...h.picked, near]);
	else if (!h.picked.has(near))
		h.picked = new Set([near]);
	const notes = chart.notes.filter((n) => h.picked.has(n));

	return { how: "move", notes, others: rest(notes) };
}

/* a hand that only shook moves nothing */
function is_shaking(from: t_spot, to: t_spot): boolean
{
	return Math.abs(to.tick - from.tick) <= from.reach / 3
		&& to.lane === from.lane
		&& Math.hypot((to.x ?? 0) - (from.x ?? 0),
			(to.y ?? 0) - (from.y ?? 0)) < 3;
}

export function pen_create(calls: t_pen_calls): t_pen_owner
{
	const h: t_desk = {
		pen: { tool: "listen", marks: 0, snap: 4, hits: 5 }, held: null,
		from: null, is_moved: false, picked: new Set(), clip: [],
	};
	const step = (): number => BEAT_TICKS / h.pen.snap;
	const room = (chart: t_chart): t_making | null =>
		making(chart, h.pen, calls.last());
	/* 1. the picked ones that still are there */
	const picked = (): readonly t_note[] => h.picked.size === 0 ? []
		: calls.chart()?.notes.filter((n) => h.picked.has(n)) ?? [];
	const pick = (notes: readonly t_note[]): void =>
	{
		h.picked = new Set(notes);
		calls.picked();
	};
	/* 2. notes over the others; `is_pick`: they are the picked ones */
	const put = (others: readonly t_note[], notes: readonly t_note[],
		is_pick: boolean, what?: string): void =>
	{
		const chart = calls.chart();

		if (!chart)
			return;
		if (is_pick)
			h.picked = new Set(notes);
		calls.set_notes(notes.length === 0 ? others
			: notes_put(others, notes, chart.game), what);
		if (is_pick)
			calls.picked();
	};
	const replace = (what: string, to: readonly t_note[]): void =>
	{
		const was = new Set(picked());

		calls.grab();
		put((calls.chart()?.notes ?? []).filter((n) => !was.has(n)), to, true,
			what);
	};
	const erase = (chart: t_chart, spot: t_spot, is_right: boolean): boolean =>
	{
		/* 3. the right button on a bend straightens it, else the note goes */
		const one = under(chart, spot);
		const less = one && is_right ? pen_point_drop({ chart, step: step(),
			last: calls.last() }, one, pen_point_at(one, spot)) : null;

		if (one)
			calls.set_notes(chart.notes.flatMap((n) =>
				n !== one ? [n] : less ?? []));
		return less === null;
	};
	const drag = (chart: t_chart, held: t_held, spot: t_spot): void =>
	{
		/* 4. each kind of hold, from how it was when it was taken */
		const m = { chart, step: step(), last: calls.last() };

		if (held.how === "erase")
			erase(chart, spot, false);
		else if (held.how === "band")
			pick([...held.before,
				...spot.inside ?? pen_between(chart, h.from!, spot)]);
		else if (held.how === "move")
			put(held.others, pen_move(chart, held.notes,
				pen_by(h.from!, spot, m.step), m.last), true);
		else if (held.how === "point")
			put(held.others, [pen_point_move(m, held.note, held.i, spot)],
				h.pen.tool === "pick");
		else if (held.how === "end")
			put(held.others, [pen_end(m, held.note, spot)],
				h.pen.tool === "pick");
		else
			put(held.others, [pen_drag(room(chart)!, held.note, spot)], false);
	};

	return {
		now: () => h.pen,
		set: (change) =>
		{
			h.pen = { ...h.pen, ...change };
		},
		ghost: (spot) =>
		{
			/* 5. what is held shows itself */
			const chart = calls.chart(), m = chart && room(chart);

			if (!spot || h.held || !chart)
				return null;
			const near = under(chart, spot);

			if (h.pen.tool === "erase")
				return near && { note: near, is_erase: true };
			return m && !(near && is_ours(m, near))
				? { note: pen_new(m, spot), is_erase: false } : null;
		},
		press: (spot, is_right) =>
		{
			/* 6. the eraser */
			const chart = calls.chart();

			calls.grab();
			h.from = spot;
			h.is_moved = false;
			if (!chart)
				return;
			if (is_right || h.pen.tool === "erase")
			{
				h.held = erase(chart, spot, is_right) ? { how: "erase" } : null;
				return;
			}
			/* 7. what is there is picked, or a note is written */
			const m = room(chart);

			if (!m)
			{
				h.held = hold_picking(h, chart, spot);
				calls.picked();
				return;
			}
			const held = hold_writing(m, spot);

			h.held = held;
			put(held.others, [held.note], false);
			calls.wrote(held.note);
		},
		drag: (spot) =>
		{
			const chart = calls.chart();

			if (!h.held || !h.from || !chart)
				return;
			h.is_moved ||= !is_shaking(h.from, spot);
			if (h.is_moved || h.held.how === "erase")
				drag(chart, h.held, spot);
		},
		release: () =>
		{
			h.held = null;
		},
		write: (tick, lane) =>
		{
			const chart = calls.chart(), m = chart && room(chart);
			const note = m && pen_new(m, { tick, lane, reach: 0, bar: 0 });

			if (!chart || !note)
				return null;
			calls.grab();
			put(chart.notes, [note], false);
			calls.wrote(note);
			return note;
		},
		picked, pick,
		change: (what, to) => replace(what, picked().map(to)),
		move: (by) =>
		{
			const chart = calls.chart();

			if (chart)
				replace("moved notes",
					pen_move(chart, picked(), by, calls.last()));
		},
		remove: () => replace("deleted notes", []),
		flip: () =>
		{
			const chart = calls.chart();

			if (chart)
				replace("flipped notes",
					notes_flip(picked(), chart.game, chart.keys));
		},
		copy: () =>
		{
			h.clip = picked();
			return h.clip.length;
		},
		paste: (tick) =>
		{
			const chart = calls.chart();
			const at = notes_snap(tick, step(), calls.last());
			const kinds = chart && GAMES[chart.game].kinds;
			const notes = pen_paste(h.clip, at, calls.last()).filter((n) =>
				kinds?.some((k) => k.kind === n.kind));

			if (!chart || notes.length === 0)
				return 0;
			calls.grab();
			put(chart.notes, notes, true, "pasted notes");
			return notes.length;
		},
		is_band: () => h.held?.how === "band",
	};
}
