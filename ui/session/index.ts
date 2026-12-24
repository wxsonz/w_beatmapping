// The song being worked on, its timing, its sections and its charts: the only
// writer of them (FLOW-1). Every state it was in can be gone back to.
import { GAMES } from "../../core/games/index.ts";
import
{
	SECTION_BARS, SECTION_BARS_MOST, sections_bars, sections_every,
	sections_move, sections_toggle,
} from "../../core/sections/index.ts";
import type { t_role } from "../../core/sections/index.ts";
import { timing_clean } from "../../core/timing/index.ts";
import type
{
	t_chart, t_game, t_meta, t_note, t_song, t_timing,
} from "../../shared/index.ts";

/* how the song is cut: every so many bars, or by `own` where that is not
 * null. Some of those may be past the song's end, by a new timing */
type t_cutting =
{
	readonly every: number;
	readonly own: readonly number[] | null;
	/* somebody or the search said how */
	readonly is_said: boolean;
	/* what somebody called the section that starts at a bar */
	readonly names?: Readonly<Record<number, t_role>>;
};

/* all that is saved, and all that can be taken back */
export type t_work =
{
	readonly meta: t_meta;
	readonly timing: t_timing;
	readonly cutting: t_cutting;
	readonly charts: readonly t_chart[];
	/* which of the charts is worked on; -1: there is none */
	readonly at: number;
};

export type t_session = t_work &
{
	readonly song: t_song | null;
	/* the bars the sections start at: core/sections */
	readonly cuts: readonly number[];
	readonly chart: t_chart | null;
	readonly game: t_game | null;
	readonly notes: readonly t_note[];
	/* what would be taken back or done again, in a word; null: nothing */
	readonly can_undo: string | null;
	readonly can_redo: string | null;
};

const NO_NOTES: readonly t_note[] = [];
const NEW: t_work = {
	meta: { title: "", artist: "", creator: "", tags: "", preview: -1 },
	timing: { offset: 0, bpm: 120 }, charts: [], at: -1,
	cutting: { every: SECTION_BARS, own: [0], is_said: false },
};
/* so many states are kept */
const PAST_MOST = 500;

type t_step = { readonly work: t_work; readonly what: string };
type t_held =
{
	work: t_work;
	song: t_song | null;
	past: t_step[];
	next: t_step[];
	/* changes of this name go on being one change; "": none do */
	joins: string;
	seen: t_session;
};

/* the part others get: what is held now, and the ways to change it */
export type t_session_owner =
{
	readonly now: () => t_session;
	/* another song, with the work on it or a new one */
	readonly open: (song: t_song, work?: t_work) => void;
	/* somebody took hold of something: what comes is another change */
	readonly grab: () => void;
	readonly undo: () => string | null;
	readonly redo: () => string | null;
	readonly set_timing: (change: Partial<t_timing>) => void;
	readonly set_meta: (change: Partial<t_meta>) => void;
	readonly toggle_cut: (bar: number) => void;
	/* `i`: which of the cuts */
	readonly move_cut: (i: number, bar: number) => void;
	readonly set_cuts: (cuts: readonly number[]) => void;
	readonly name_cut: (bar: number, role: t_role) => void;
	/* the same length for all */
	readonly cut_every: (bars: number) => void;
	/* a chart more, worked on from now on */
	readonly add_charts: (charts: readonly t_chart[]) => void;
	readonly pick_chart: (at: number) => void;
	readonly drop_chart: () => void;
	readonly set_chart: (change: Partial<t_chart>, what?: string) => void;
	readonly set_notes: (notes: readonly t_note[], what?: string) => void;
};

/* nothing done yet on a song called so */
export function session_work(title: string): t_work
{
	return { ...NEW, meta: { ...NEW.meta, title } };
}

/* an empty chart for a game, named as its hardest usual one */
export function session_chart(id: string, game: t_game): t_chart
{
	const { levels, rules, lanes } = GAMES[game];

	return {
		id, game, level: 1, keys: lanes === 1 ? 4 : lanes, notes: [],
		effects: [], name: levels[Math.min(levels.length - 1, 3)],
		rules: Object.fromEntries(rules.map((r) => [r.id, r.usual])),
	};
}

function same_notes(
	a: readonly t_note[], b: readonly t_note[]): boolean
{
	const like = (one: t_note, two: t_note): boolean => one === two
		|| JSON.stringify(one) === JSON.stringify(two);

	return a.length === b.length && a.every((one, i) => like(one, b[i]));
}

/* what others see of a state */
function seen_of(h: Omit<t_held, "seen">): t_session
{
	const { work, song } = h, { own, every } = work.cutting;
	const bars = song
		? sections_bars(work.timing, song.rate, song.mono.length) : 1;
	const chart = work.charts[work.at] ?? null;

	return {
		...work, song, chart, game: chart?.game ?? null,
		notes: chart?.notes ?? NO_NOTES,
		cuts: own?.filter((bar) => bar < bars) ?? sections_every(bars, every),
		can_undo: h.past[h.past.length - 1]?.what ?? null,
		can_redo: h.next[h.next.length - 1]?.what ?? null,
	};
}

/* `changed` runs after every change, with the new state */
export function session_create(
	changed: (s: t_session) => void): t_session_owner
{
	const start = { work: NEW, song: null, past: [], next: [], joins: "" };
	const h: t_held = { ...start, seen: seen_of(start) };
	const tell = (): void =>
	{
		h.seen = seen_of(h);
		changed(h.seen);
	};
	/* 1. a change, kept with the state before it; more of the same thing in
	 * one go are one change */
	const set = (what: string, change: Partial<t_work>): void =>
	{
		if (h.joins !== what)
			h.past.push({ work: h.work, what });
		if (h.past.length > PAST_MOST)
			h.past.shift();
		h.next = [];
		h.joins = what;
		h.work = { ...h.work, ...change };
		tell();
	};
	/* 2. from one pile of states to the other */
	const step = (from: t_step[], to: t_step[]): string | null =>
	{
		const one = from.pop();

		if (!one)
			return null;
		to.push({ work: h.work, what: one.what });
		h.work = one.work;
		h.joins = "";
		tell();
		return one.what;
	};
	const cut = (own: readonly number[] | null, every: number,
		names = h.work.cutting.names): void =>
	{
		const was = h.work.cutting;

		if (!was.is_said || every !== was.every
			|| String(own ?? "all") !== String(was.own ?? "all"))
			set("the sections", { cutting:
				{ ...was, own, every, is_said: true, ...names && { names } } });
		else
			tell();
	};
	const every_now = (): number => h.work.cutting.every;

	/* 3. every change goes through here */
	return {
		now: () => h.seen,
		open: (song, work = NEW) =>
		{
			Object.assign(h, { song, work, past: [], next: [], joins: "" });
			tell();
		},
		grab: () =>
		{
			h.joins = "";
		},
		undo: () => step(h.past, h.next),
		redo: () => step(h.next, h.past),
		set_timing: (change) =>
		{
			const want = { ...h.work.timing, ...change };
			const clean = timing_clean(want.offset, want.bpm);

			if (clean)
				set("the timing", { timing: { ...want, ...clean } });
			else
				tell();
		},
		set_meta: (change) => set("the song's details",
			{ meta: { ...h.work.meta, ...change } }),
		toggle_cut: (bar) =>
			cut(sections_toggle(h.seen.cuts, bar), every_now()),
		move_cut: (i, bar) =>
		{
			const { song, timing, cuts } = h.seen;

			if (!song)
				return;
			const own = sections_move(cuts, i, bar,
				sections_bars(timing, song.rate, song.mono.length));
			const { [cuts[i]]: name, ...others } =
				h.work.cutting.names ?? {};

			/* its name goes along */
			cut(own, every_now(),
				name ? { ...others, [own[i]]: name } : undefined);
		},
		name_cut: (bar, role) =>
		{
			const was = h.work.cutting;

			set("a section's name", { cutting:
				{ ...was, names: { ...was.names, [bar]: role } } });
		},
		set_cuts: (cuts) => cut(cuts, every_now()),
		cut_every: (each) => cut(null, Number.isFinite(each)
			? Math.min(SECTION_BARS_MOST, Math.max(1, Math.round(each)))
			: every_now()),
		add_charts: (charts) => set("a new chart", {
			charts: [...h.work.charts, ...charts],
			at: h.work.charts.length }),
		pick_chart: (at) =>
		{
			/* looking at another one is no change to take back */
			h.work = { ...h.work,
				at: Math.max(0, Math.min(h.work.charts.length - 1, at)) };
			h.joins = "";
			tell();
		},
		drop_chart: () => set("a deleted chart", {
			charts: h.work.charts.filter((_, i) => i !== h.work.at),
			at: Math.min(h.work.at, h.work.charts.length - 2) }),
		set_chart: (change, what = "the chart") => set(what, {
			charts: h.work.charts.map((one, i) =>
				i === h.work.at ? { ...one, ...change } : one) }),
		set_notes: (notes, what = "the notes") =>
		{
			if (h.seen.chart && !same_notes(notes, h.seen.notes))
				set(what, { charts: h.work.charts.map((one, i) =>
					i === h.work.at ? { ...one, notes } : one) });
		},
	};
}
