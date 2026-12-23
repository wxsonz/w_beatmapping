// What the tools of the notes page do: turns presses and drags on the lane or
// the board into notes. It asks for changes, the session makes them.
import { notes_near, notes_put, notes_snap } from "../../core/notes/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_note, t_spot } from "../../shared/index.ts";

export type t_pen_tool =
	"listen" | "don" | "ka" | "roll" | "balloon" | "erase";
export type t_pen =
{
	readonly tool: t_pen_tool;
	readonly is_big: boolean;
	/* parts of a beat it writes on */
	readonly snap: number;
	/* for the next balloon */
	readonly hits: number;
};
/* the note a press would make, or take away */
export type t_ghost = { readonly note: t_note; readonly is_erase: boolean };

export type t_pen_calls =
{
	readonly notes: () => readonly t_note[];
	/* a press begins: all until the next one is one change */
	readonly grab: () => void;
	readonly set_notes: (notes: readonly t_note[]) => void;
	/* the last tick a note can be on */
	readonly last: () => number;
	/* a note was written: it is heard */
	readonly wrote: (note: t_note) => void;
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
};

/* what is held: a note over the others, or the eraser */
type t_held =
	| { readonly note: t_note; readonly others: readonly t_note[] }
	| "eraser" | null;

function is_long(tool: string): boolean
{
	return tool === "roll" || tool === "balloon";
}

/* the note a press at a place is about: one there to take hold of, else new */
function note_at(pen: t_pen, calls: t_pen_calls, spot: t_spot)
	: { note: t_note; old: t_note | null }
{
	/* 1. one there, if this tool can change it: hits into hits, a roll or
	 * balloon only with its own tool */
	const { tool, is_big, snap, hits } = pen;
	const kind = tool === "listen" || tool === "erase" ? "don" : tool;
	const near = notes_near(calls.notes(), spot.tick, spot.reach);
	const is_ours = near && (near.kind === kind
		|| (!is_long(near.kind) && !is_long(kind)));
	const old = is_ours ? near : null;
	/* 2. as the tool makes it, a roll one beat long at first */
	const step = BEAT_TICKS / snap;
	const at = old?.at ?? notes_snap(spot.tick, step, calls.last());
	const to = is_long(kind) ? old?.to ?? at + BEAT_TICKS : at;

	return { old, note: {
		kind, at, to, is_big: is_big && kind !== "balloon",
		hits: kind === "balloon" ? hits : 0,
	} };
}

/* the held note with the pointer elsewhere: a hit moves, a roll ends there */
function moved(pen: t_pen, note: t_note, spot: t_spot, last: number): t_note
{
	const step = BEAT_TICKS / pen.snap;
	const at = notes_snap(spot.tick, step, last);

	return is_long(note.kind)
		? { ...note, to: Math.max(note.at + step, at) }
		: { ...note, at, to: at };
}

export function pen_create(calls: t_pen_calls): t_pen_owner
{
	const h: { pen: t_pen; held: t_held; from: number } = {
		pen: { tool: "don", is_big: false, snap: 4, hits: 5 },
		held: null, from: 0,
	};
	const erase = (spot: t_spot): void =>
	{
		const all = calls.notes();
		const one = notes_near(all, spot.tick, spot.reach);

		if (one)
			calls.set_notes(all.filter((n) => n !== one));
	};

	return {
		now: () => h.pen,
		set: (change) =>
		{
			h.pen = { ...h.pen, ...change };
		},
		ghost: (spot) =>
		{
			/* 1. what is held shows itself */
			if (!spot || h.held || h.pen.tool === "listen")
				return null;
			if (h.pen.tool !== "erase")
				return { note: note_at(h.pen, calls, spot).note,
					is_erase: false };
			const note = notes_near(calls.notes(), spot.tick, spot.reach);

			return note && { note, is_erase: true };
		},
		press: (spot, is_right) =>
		{
			/* 2. the eraser */
			calls.grab();
			if (is_right || h.pen.tool === "erase")
			{
				h.held = "eraser";
				erase(spot);
				return;
			}
			/* 3. a new note, or hold of one: it takes the tool's kind */
			const { note, old } = note_at(h.pen, calls, spot);
			const others = calls.notes().filter((n) => n !== old);

			h.held = { note, others };
			h.from = spot.tick;
			calls.set_notes(notes_put(others, note));
			calls.wrote(note);
		},
		drag: (spot) =>
		{
			if (h.held === "eraser")
				erase(spot);
			/* 4. a hand that only shook moves nothing */
			if (!h.held || h.held === "eraser"
				|| Math.abs(spot.tick - h.from) <= spot.reach / 3)
				return;
			h.from = NaN;
			const { note, others } = h.held;

			calls.set_notes(notes_put(others,
				moved(h.pen, note, spot, calls.last())));
		},
		release: () =>
		{
			h.held = null;
		},
	};
}
