// A chart's notes: always in order, never two in one place, as every game's
// own format wants it. Plain functions from notes to notes.
import { GAMES, MARK, games_kind, games_voice } from "../games/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_game, t_note } from "../../shared/index.ts";

export { notes_reuse } from "./notes_reuse.ts";
export type { t_part } from "./notes_reuse.ts";

/* parts of a beat a note can be set to */
export const NOTES_SNAPS = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48];
/* a roll is heard this often in a beat */
const ROLL_HITS = 4;

/* the nearest place on a grid of `step` ticks, from bar 1 to `last` */
export function notes_snap(tick: number, step: number, last: number): number
{
	const most = Math.floor(last / step) * step;

	return Math.max(0, Math.min(most, Math.round(tick / step) * step));
}

/* the next place on the grid either way, from anywhere */
export function notes_step(tick: number, step: number, by: 1 | -1): number
{
	const at = tick / step;

	return Math.max(0, step * (by > 0
		? Math.floor(at + 1e-3) + 1 : Math.ceil(at - 1e-3) - 1));
}

/* a slide's button is free again at once: what goes on is on the glass */
function busy_to(n: t_note): number
{
	return n.kind === "slide" ? n.at : n.to;
}

/* a note may start where a long one ends, not before */
function is_apart(a: t_note, b: t_note, game: t_game): boolean
{
	if (games_voice(game, a) !== games_voice(game, b))
		return true;
	return a.at !== b.at && (a.at < b.at
		? busy_to(a) <= b.at : busy_to(b) <= a.at);
}

function in_order(a: t_note, b: t_note): number
{
	return a.at - b.at || a.lane - b.lane;
}

/* with these too, without those they are on top of */
export function notes_put(notes: readonly t_note[],
	more: readonly t_note[], game: t_game): t_note[]
{
	/* 1. only notes near the new ones can be in their way */
	const from = Math.min(...more.map((n) => n.at));
	const to = Math.max(...more.map((n) => n.to));

	return [...notes.filter((n) => n.to < from || n.at > to
		|| more.every((one) => is_apart(n, one, game))), ...more]
		.sort(in_order);
}

/* what a place is: on some lane, or on any */
export type t_near =
	{ readonly tick: number; readonly reach: number; readonly lane?: number };

/* the note at a place: the nearest start within reach, else the long one it
 * is in */
export function notes_near(
	notes: readonly t_note[], place: t_near): t_note | null
{
	const { tick, reach, lane } = place;
	let best: t_note | null = null, around: t_note | null = null;

	for (const n of notes)
	{
		const far = Math.abs(n.at - tick);

		/* 1. they are in order: past the place there is none */
		if (n.at > tick + reach)
			break;
		if (lane !== undefined && n.lane !== lane)
			continue;
		/* 2. the nearest start, and what lasts over the place */
		if (far <= reach && (!best || far < Math.abs(best.at - tick)))
			best = n;
		if (tick > n.at && tick < n.to)
			around ??= n;
	}
	return best ?? around;
}

/* the first note at or after a tick: notes are in order, so this is quick */
export function notes_from(notes: readonly t_note[], tick: number): number
{
	let lo = 0, hi = notes.length;

	while (lo < hi)
	{
		const mid = (lo + hi) >> 1;

		if (notes[mid].at < tick)
			lo = mid + 1;
		else
			hi = mid;
	}
	return lo;
}

/* the longest note there is, ticks: how far back a window has to look */
export function notes_longest(notes: readonly t_note[]): number
{
	return notes.reduce((most, n) => Math.max(most, n.to - n.at), 0);
}

/* the notes a stretch shows, those that only end in it too */
export function notes_between(notes: readonly t_note[],
	from: number, to: number, longest: number): t_note[]
{
	const out: t_note[] = [];

	for (let i = notes_from(notes, from - longest);
		i < notes.length && notes[i].at <= to; i++)
	{
		if (notes[i].to >= from)
			out.push(notes[i]);
	}
	return out;
}

/* moved by ticks and lanes together, as far as all of them can go */
export function notes_move(notes: readonly t_note[],
	by: { readonly ticks: number; readonly lanes: number },
	room: { readonly last: number; readonly lanes: number }): t_note[]
{
	if (notes.length === 0)
		return [];
	const ticks = Math.max(-Math.min(...notes.map((n) => n.at)),
		Math.min(room.last - Math.max(...notes.map((n) => n.to)), by.ticks));
	const lanes = Math.max(-Math.min(...notes.map((n) => n.lane)),
		Math.min(room.lanes - 1 - Math.max(...notes.map((n) => n.lane)),
			by.lanes));

	return notes.map((n) => ({ ...n, at: n.at + ticks, to: n.to + ticks,
		lane: n.lane + lanes }));
}

export { notes_flip, notes_shift } from "./notes_turn.ts";

export type t_hit =
{
	readonly tick: number;
	readonly is_ka: boolean;
	readonly is_big: boolean;
};

function sounds_ka(note: t_note, game: t_game): boolean
{
	const is_osu = GAMES[game].marks.some((m) => m.bit === MARK.whistle);

	return note.kind === "ka" || note.kind === "laser"
		|| note.kind === "slide" || note.kind === "touch"
		|| (is_osu && (note.marks & (MARK.whistle | MARK.clap)) !== 0);
}

/* what is heard when it is played: a drum's roll and balloon are many hits,
 * a slider one at each end, any other note one */
export function notes_hits(
	notes: readonly t_note[], game: t_game): t_hit[]
{
	const big = GAMES[game].marks.find((m) => m.label === "big")?.bit
		?? MARK.finish;

	return notes.flatMap((note) =>
	{
		/* 1. how many, over all of it */
		const { kind, at, to, hits } = note;
		const is_big = (note.marks & big) !== 0;
		const is_ka = sounds_ka(note, game);
		let count = 1, parts = 1;

		if (kind === "roll")
			count = parts = Math.max(1,
				Math.ceil((to - at) / BEAT_TICKS * ROLL_HITS));
		else if (kind === "balloon")
			count = parts = Math.max(1, hits);
		else if (kind === "slider" || kind === "stream")
			[count, parts] = [Math.max(1, hits) + 1, Math.max(1, hits)];
		/* 2. evenly */
		return Array.from({ length: count }, (_, i) => ({
			tick: at + (to - at) * (i / parts), is_ka, is_big,
		}));
	});
}

/* one note in words, for the line that is read aloud */
export function notes_say(note: t_note, game: t_game): string
{
	const on = GAMES[game].marks.filter((m) => (note.marks & m.bit) !== 0)
		.map((m) => m.label);

	return [...on, games_kind(game, note.kind).label].join(" ");
}
