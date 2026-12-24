// What the tools of the notes page do: turns presses and drags on any picture
// into notes, a tool on each button of the mouse. It asks for changes, the
// session makes them.
import { GAMES, games_tool_at } from "../../core/games/index.ts";
import
{
	notes_flip, notes_put, notes_snap,
} from "../../core/notes/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type
{
	t_chart, t_game, t_note, t_spot,
} from "../../shared/index.ts";
import { pen_fill, pen_inside } from "./pen_fill.ts";
import
{
	pen_hold_long, pen_hold_pick, pen_is_shaking, pen_there,
} from "./pen_hold.ts";
import type { t_held } from "./pen_hold.ts";
import { pen_drag, pen_end, pen_new } from "./pen_make.ts";
import type { t_making } from "./pen_make.ts";
import { pen_between, pen_by, pen_move, pen_paste } from "./pen_pick.ts";
import type { t_by } from "./pen_pick.ts";
import
{
	pen_point_at, pen_point_drop, pen_point_move,
} from "./pen_points.ts";
import
{
	pen_cells, pen_fresh, pen_is_same, pen_news, pen_over, pen_runs,
	pen_under,
} from "./pen_stroke.ts";

export { pen_tail, pen_tail_panel, pen_timed } from "./pen_make.ts";
export type { t_by } from "./pen_pick.ts";

/* what one click writes: a note, or the same place in all of a section or
 * the song */
export type t_fill = "one" | "section" | "song";
export type t_pen =
{
	/* "listen", "pick", "erase", or one of the game's: core/games */
	readonly tool: string;
	/* the tool on the right button, while the left one writes */
	readonly right: string;
	/* the switches new notes get, bits */
	readonly marks: number;
	/* parts of a beat it writes on */
	readonly snap: number;
	/* for the next balloon */
	readonly hits: number;
	readonly fill: t_fill;
	/* a fill has a note every so many ticks; 0: once a bar */
	readonly every: number;
};
/* the note a press would make, or take away; a fill's others with it */
export type t_ghost = { readonly note: t_note; readonly is_erase: boolean;
	readonly more?: readonly t_note[] };

export type t_pen_calls =
{
	readonly chart: () => t_chart | null;
	/* what follows is a change of its own */
	readonly grab: () => void;
	readonly set_notes: (notes: readonly t_note[], what?: string) => void;
	/* the last tick a note can be on */
	readonly last: () => number;
	/* the places like one place, in its section or the song */
	readonly places: (tick: number, fill: "section" | "song",
		every: number) => readonly number[];
	/* a note was written: it is heard */
	readonly wrote: (note: t_note) => void;
	/* many were written or taken away with one press */
	readonly filled: (count: number, is_erase: boolean) => void;
	/* other notes are picked now */
	readonly picked: () => void;
};

/* a note written without a pointer; `to`: a long one ends there */
export type t_write = { readonly tick: number; readonly lane: number;
	readonly tool: string; readonly is_more?: boolean; readonly to?: number };

export type t_pen_owner =
{
	readonly now: () => t_pen;
	readonly set: (change: Partial<t_pen>) => void;
	readonly ghost: (spot: t_spot | null) => t_ghost | null;
	readonly press: (spot: t_spot, is_right: boolean) => void;
	readonly drag: (spot: t_spot) => void;
	readonly release: () => void;
	readonly write: (one: t_write) => t_note | null;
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
	/* a drag that goes over places, not to one, is going on */
	readonly is_stroke: () => boolean;
};

type t_desk =
{
	pen: t_pen;
	held: t_held | null;
	from: t_spot | null;
	/* where the pointer was before the last drag */
	last: t_spot | null;
	/* the pointer went further than a hand shakes */
	is_moved: boolean;
	/* what is held was taken with the picking tool: it stays picked */
	is_pick: boolean;
	picked: ReadonlySet<t_note>;
	clip: readonly t_note[];
	/* what a click here would do, kept while the pointer stays in place */
	seen: { readonly key: string; readonly chart: t_chart;
		readonly ghost: t_ghost | null } | null;
};

/* the tool on a button. With a tool that does not write on the left one, the
 * right one erases; two buttons never have the same */
export function pen_tool(
	{ tool, right }: t_pen, game: t_game, is_right: boolean): string
{
	const { kinds } = GAMES[game];

	if (!is_right)
		return tool;
	if (tool === "pick" || tool === "erase")
		return "erase";
	if (right !== tool)
		return right;
	return kinds[0].tool === tool ? GAMES[game].right : kinds[0].tool;
}

function making(chart: t_chart, pen: t_pen, last: number,
	spot?: Pick<t_spot, "lane" | "is_more">): t_making | null
{
	/* 1. Shift is the other of what the first switch says */
	const kind = games_tool_at(chart.game, pen.tool, spot?.lane);
	const { marks } = GAMES[chart.game];
	const known = marks.reduce((all, m) => all | m.bit, 0) & pen.marks;
	const turned = spot?.is_more && kind && !kind.is_long
		? marks[0]?.bit ?? 0 : 0;

	return kind && { chart, kind, last, step: BEAT_TICKS / pen.snap,
		marks: known ^ turned, hits: pen.hits };
}

export function pen_create(calls: t_pen_calls): t_pen_owner
{
	const h: t_desk = {
		pen: { tool: "listen", right: "", marks: 0, snap: 4, hits: 5,
			fill: "one", every: BEAT_TICKS },
		held: null, from: null, last: null, is_moved: false,
		is_pick: false,
		picked: new Set(), clip: [], seen: null,
	};
	const step = (): number => BEAT_TICKS / h.pen.snap;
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
	const without = (chart: t_chart, notes: readonly t_note[]): void =>
	{
		const gone = new Set(notes);

		if (gone.size > 0)
			calls.set_notes(chart.notes.filter((n) => !gone.has(n)));
	};
	const replace = (what: string, to: readonly t_note[]): void =>
	{
		const was = new Set(picked());

		calls.grab();
		put((calls.chart()?.notes ?? []).filter((n) => !was.has(n)), to, true,
			what);
	};
	/* 3. a note goes, or only the bend of it that is pointed at */
	const take_off = (chart: t_chart, one: t_note, spot: t_spot): boolean =>
	{
		const less = pen_point_drop({ chart, step: step(),
			last: calls.last() }, one, pen_point_at(one, spot));

		calls.set_notes(chart.notes.flatMap((n) =>
			n !== one ? [n] : less ?? []));
		return less === null;
	};
	/* 4. one click for many */
	const filled = (m: t_making, spot: t_spot): ReturnType<typeof pen_fill> =>
	{
		const fill = !spot.section && h.pen.fill === "song"
			? "song" : "section";
		const at = spot.section?.from ?? notes_snap(spot.tick, m.step, m.last);

		return m.kind.is_long ? null : pen_fill(m,
			{ ...spot, tick: at, hit: undefined },
			calls.places(at, fill, h.pen.every));
	};
	const fill_now = (m: t_making, spot: t_spot): t_note | null =>
	{
		const all = filled(m, spot);

		if (all?.is_erase)
			without(m.chart, all.notes);
		else if (all)
			put(m.chart.notes, all.notes, false);
		calls.filled(all?.notes.length ?? 0, all?.is_erase ?? false);
		if (all && !all.is_erase)
			calls.wrote(all.note);
		return all?.note ?? null;
	};
	/* 5. a press with a tool that writes */
	const hold_short = (m: t_making, spot: t_spot): t_held =>
	{
		const { chart } = m, old = pen_there(m, spot);
		const is_same = old !== null && pen_is_same(m, old);
		const others = chart.notes.filter((n) => n !== old);
		const fresh = pen_new(m, spot);
		const marks = old?.kind === fresh.kind ? old.marks : 0;
		const note = old ? { ...fresh, at: old.at, to: old.at, path: old.path,
			lane: old.lane, marks: fresh.marks | marks } : fresh;
		/* what has a place on a field goes along with the pointer */
		const is_placed = spot.is_now && note.path.length > 0;

		if (is_same && !is_placed)
			calls.set_notes(others);
		else if (!is_same)
		{
			put(others, [note], false);
			calls.wrote(note);
		}
		if (!is_placed)
			return { how: "paint", m, is_erase: is_same };
		return is_same ? { how: "new", others, m, note: old, old }
			: { how: "new", others, m, note };
	};
	const hold_long = (m: t_making, spot: t_spot): t_held =>
	{
		const held = pen_hold_long(m, spot);

		/* what a click may take away stays as it is until it is dragged */
		if (!("old" in held) && (held.how === "new" || held.how === "end"
			|| held.how === "point"))
		{
			put(held.others, [held.note], false);
			calls.wrote(held.note);
		}
		return held;
	};
	/* 6. a stroke: what it went over since the last drag */
	const paint = (chart: t_chart, held: Extract<t_held, { how: "paint" }>,
		spot: t_spot): void =>
	{
		const m = { ...held.m, chart }, runs = pen_runs(h.last!, spot);

		if (held.is_erase)
		{
			without(chart, runs.flatMap((run) => pen_over(chart, run))
				.filter((n) => n.kind === m.kind.kind));
			return;
		}
		const all = pen_fresh(m, pen_news(m, runs.flatMap((run) =>
			pen_cells(m, run))));

		if (all.length === 0)
			return;
		put(chart.notes, all, false);
		calls.wrote(all[all.length - 1]);
	};
	const drag = (chart: t_chart, held: t_held, spot: t_spot): void =>
	{
		/* 7. each kind of hold, from how it was when it was taken */
		const m = { chart, step: step(), last: calls.last() };

		if (held.how === "erase")
			without(chart, pen_runs(h.last!, spot).flatMap((run) =>
				pen_over(chart, run)));
		else if (held.how === "paint")
			paint(chart, held, spot);
		else if (held.how === "band")
			pick([...held.before,
				...spot.inside ?? pen_between(chart, h.from!, spot)]);
		else if (held.how === "move")
			put(held.others, pen_move(chart, held.notes,
				pen_by(h.from!, spot, m.step), m.last), true);
		else if (held.how === "point")
			put(held.others, [pen_point_move(m, held.note, held.i, spot)],
				h.is_pick);
		else if (held.how === "end" || !held.m)
			put(held.others, [pen_end(m, held.note, spot)], h.is_pick);
		else
			put(held.others, [pen_drag({ ...held.m, chart }, held.note, spot)],
				false);
	};
	/* 8. a press on what stands for a whole section */
	const press_section = (chart: t_chart, tool: string, spot: t_spot,
		section: { from: number; to: number }): void =>
	{
		const all = pen_inside(chart, section);

		if (tool === "pick")
			pick(spot.is_more ? [...h.picked, ...all] : all);
		if (tool !== "erase")
			return;
		without(chart, all);
		calls.filled(all.length, true);
	};
	/* 9. what a click there would do */
	const look = (chart: t_chart, spot: t_spot): t_ghost | null =>
	{
		const near = spot.section ? null : pen_under(chart, spot);
		const m = making(chart, h.pen, calls.last(), spot);

		if (h.pen.tool === "erase" && near)
			return { note: near, is_erase: true };
		if (h.pen.tool === "erase" && spot.section)
		{
			const [note, ...more] = pen_inside(chart, spot.section);

			return note ? { note, more, is_erase: true } : null;
		}
		if (!m)
			return null;
		if (spot.section || (h.pen.fill !== "one" && !m.kind.is_long))
		{
			const all = filled(m, spot);

			return all && { note: all.note, is_erase: all.is_erase,
				more: all.notes.filter((n) => n !== all.note) };
		}
		const old = m.kind.is_long ? near : pen_there(m, spot);

		if (old && pen_is_same(m, old))
			return m.kind.is_long ? null : { note: old, is_erase: true };
		return { note: pen_new(m, spot), is_erase: false };
	};

	return {
		now: () => h.pen,
		set: (change) =>
		{
			h.pen = { ...h.pen, ...change };
			h.seen = null;
		},
		ghost: (spot) =>
		{
			/* 10. what is held shows itself */
			const chart = calls.chart();

			if (!spot || h.held || !chart)
				return null;
			/* the same place in the same chart: the same answer */
			const { hit, tick, lane, x, y, is_more, section } = spot;
			const key = JSON.stringify([Math.round(tick / step()), lane, x, y,
				is_more, section?.from, hit?.at, hit?.lane,
				hit === undefined && h.pen.fill === "one" ? tick : ""]);

			if (h.seen?.key !== key || h.seen.chart !== chart)
				h.seen = { key, chart, ghost: look(chart, spot) };
			return h.seen.ghost;
		},
		press: (spot, is_right) =>
		{
			/* 11. the tool on that button */
			const chart = calls.chart();

			calls.grab();
			Object.assign(h, { from: spot, last: spot, is_moved: false,
				held: null, seen: null });
			if (!chart)
				return;
			const tool = pen_tool(h.pen, chart.game, is_right);
			const m = making(chart, { ...h.pen, tool }, calls.last(), spot);

			h.is_pick = tool === "pick";
			if (spot.section && !m)
				press_section(chart, tool, spot, spot.section);
			else if (tool === "erase")
			{
				const one = pen_under(chart, spot);
				const is_bend = one !== null && is_right
					&& !take_off(chart, one, spot);

				if (one && !is_right)
					without(chart, [one]);
				h.held = is_bend ? null : { how: "erase" };
			}
			else if (!m)
			{
				/* 12. what is there is picked, or a note is written */
				Object.assign(h, pen_hold_pick(chart, spot, h.picked));
				calls.picked();
			}
			else if (spot.section || (h.pen.fill !== "one" && !m.kind.is_long))
				fill_now(m, spot);
			else
				h.held = m.kind.is_long ? hold_long(m, spot)
					: hold_short(m, spot);
		},
		drag: (spot) =>
		{
			const chart = calls.chart();

			if (!h.held || !h.from || !chart)
				return;
			h.is_moved ||= !pen_is_shaking(h.from, spot);
			if (h.is_moved || h.held.how === "erase")
				drag(chart, h.held, spot);
			if (h.is_moved)
				h.last = spot;
		},
		release: () =>
		{
			/* 13. a click on what is there already takes it away */
			const { held, from, is_moved } = h, chart = calls.chart();

			h.held = null;
			if (held && "old" in held && held.old && !is_moved && chart
				&& from && chart.notes.includes(held.old))
				take_off(chart, held.old, from);
		},
		write: ({ tick, lane, tool, is_more, to }) =>
		{
			const chart = calls.chart(), spot = { tick, lane, is_more,
				reach: 0, bar: 0 };
			const m = chart
				&& making(chart, { ...h.pen, tool }, calls.last(), spot);

			if (!chart || !m)
				return null;
			calls.grab();
			if (h.pen.fill !== "one" && !m.kind.is_long)
				return fill_now(m, spot);
			const note = pen_new(m, spot);
			const long = to === undefined ? note
				: pen_drag(m, note, { ...spot, tick: to });

			put(chart.notes, [long], false);
			if (to === undefined)
				calls.wrote(long);
			return long;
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
		is_stroke: () => h.held?.how === "paint" || h.held?.how === "erase",
	};
}
