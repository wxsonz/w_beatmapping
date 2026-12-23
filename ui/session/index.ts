// The song being worked on, its timing, its game and its sections: the only
// writer of them (FLOW-1).
import
{
	SECTION_BARS, SECTION_BARS_MOST, sections_bars, sections_every,
	sections_move, sections_toggle,
} from "../../core/sections/index.ts";
import { timing_clean } from "../../core/timing/index.ts";
import type
{
	t_game, t_note, t_song, t_timing,
} from "../../shared/index.ts";

const UNTIMED: t_timing = { offset: 0, bpm: 120 };

/* how the song is cut: every so many bars, or by `own` where that is not
 * null. Some of those may be past the song's end, by a new timing */
type t_cutting =
{
	readonly every: number;
	readonly own: readonly number[] | null;
};

/* nobody said how yet: all one */
const UNCUT: t_cutting = { every: SECTION_BARS, own: [0] };

export type t_session =
{
	readonly song: t_song | null;
	readonly timing: t_timing;
	readonly game: t_game | null;
	/* the bars the sections start at: core/sections */
	readonly cuts: readonly number[];
	readonly cutting: t_cutting;
	/* somebody or the search said how to cut it */
	readonly is_cut: boolean;
	/* there is a change to the cuts to take back */
	readonly can_undo: boolean;
	/* in order and apart: core/notes */
	readonly notes: readonly t_note[];
	readonly can_undo_notes: boolean;
};

type t_held =
{ -readonly [K in keyof t_session]: t_session[K] } &
{
	/* the cuttings before, the last one last */
	readonly past: t_cutting[];
	/* a cut is being moved: all of that is one change */
	is_moving: boolean;
	/* the same two for the notes */
	readonly past_notes: (readonly t_note[])[];
	is_writing: boolean;
};

/* the part others get: what is held now, and the ways to change it */
export type t_session_owner =
{
	readonly now: () => t_session;
	readonly open: (song: t_song) => void;
	readonly set_timing: (change: Partial<t_timing>) => void;
	readonly set_game: (game: t_game) => void;
	readonly toggle_cut: (bar: number) => void;
	/* `i`: which of the cuts. Everything moved after one grab is one change */
	readonly grab_cut: () => void;
	readonly move_cut: (i: number, bar: number) => void;
	readonly set_cuts: (cuts: readonly number[]) => void;
	/* the same length for all */
	readonly cut_every: (bars: number) => void;
	readonly undo_cut: () => void;
	/* every set after one grab is one change */
	readonly grab_notes: () => void;
	readonly set_notes: (notes: readonly t_note[]) => void;
	readonly undo_notes: () => void;
};

/* `changed` runs after every change, with the new state */
export function session_create(
	changed: (s: t_session) => void): t_session_owner
{
	const held: t_held = {
		song: null, timing: UNTIMED, game: null, cuts: [0], cutting: UNCUT,
		is_cut: false, can_undo: false, past: [], is_moving: false,
		notes: [], can_undo_notes: false, past_notes: [], is_writing: false,
	};
	const bars = (): number => held.song ? sections_bars(
		held.timing, held.song.rate, held.song.mono.length) : 1;
	/* 1. after every change: the cuts there are, then it is told */
	const tell = (): void =>
	{
		const end = bars(), { own, every } = held.cutting;

		held.cuts = own?.filter((bar) => bar < end)
			?? sections_every(end, every);
		held.is_cut = held.cutting !== UNCUT;
		held.can_undo = held.past.length > 0;
		held.can_undo_notes = held.past_notes.length > 0;
		changed(held);
	};
	/* 2. a new cutting; one that changes nothing is not one to take back */
	const cut = (own: readonly number[] | null, every: number): void =>
	{
		const before = held.cutting;

		if (String(own ?? sections_every(bars(), every)) !== String(held.cuts)
			|| every !== before.every || before === UNCUT)
		{
			held.past.push(before);
			held.cutting = { own, every };
		}
		held.is_moving = false;
		tell();
	};
	const every_now = (): number => held.cutting.every;

	/* 3. every change goes through here */
	return {
		now: () => held,
		open: (song) =>
		{
			held.song = song;
			held.timing = UNTIMED;
			held.cutting = UNCUT;
			held.past.length = 0;
			held.notes = [];
			held.past_notes.length = 0;
			tell();
		},
		set_timing: (change) =>
		{
			const want = { ...held.timing, ...change };

			held.timing = timing_clean(want.offset, want.bpm) ?? held.timing;
			tell();
		},
		set_game: (game) =>
		{
			held.game = game;
			tell();
		},
		toggle_cut: (bar) => cut(sections_toggle(held.cuts, bar), every_now()),
		grab_cut: () =>
		{
			held.is_moving = false;
		},
		move_cut: (i, bar) =>
		{
			const own = sections_move(held.cuts, i, bar, bars());
			const is_same = own[i] === held.cuts[i];

			if (!is_same && held.is_moving)
				held.cutting = { own, every: every_now() };
			else if (!is_same)
				cut(own, every_now());
			held.is_moving ||= !is_same;
			tell();
		},
		set_cuts: (cuts) => cut(cuts, every_now()),
		cut_every: (each) =>
		{
			if (Number.isFinite(each))
				cut(null, Math.min(SECTION_BARS_MOST,
					Math.max(1, Math.round(each))));
			else
				tell();
		},
		undo_cut: () =>
		{
			held.cutting = held.past.pop() ?? held.cutting;
			held.is_moving = false;
			tell();
		},
		grab_notes: () =>
		{
			held.is_writing = false;
		},
		set_notes: (notes) =>
		{
			if (JSON.stringify(notes) === JSON.stringify(held.notes))
				return;
			if (!held.is_writing)
				held.past_notes.push(held.notes);
			held.is_writing = true;
			held.notes = notes;
			tell();
		},
		undo_notes: () =>
		{
			held.notes = held.past_notes.pop() ?? held.notes;
			held.is_writing = false;
			tell();
		},
	};
}
