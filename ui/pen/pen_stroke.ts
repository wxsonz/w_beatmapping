// A stroke of the pen: every place of the grid the pointer went over, the
// notes that go there, and those that are taken away.
import
{
	games_row_at, games_row_of, games_rows, games_voice,
} from "../../core/games/index.ts";
import { notes_from, notes_near } from "../../core/notes/index.ts";
import type { t_chart, t_note, t_spot } from "../../shared/index.ts";
import { pen_new } from "./pen_make.ts";
import type { t_making } from "./pen_make.ts";
import { pen_between } from "./pen_pick.ts";

/* from one place to another, on one line of a picture */
export type t_run = readonly [t_spot, t_spot];

/* the note under the pointer: what the picture says, else by its tick */
export function pen_under(chart: t_chart, spot: t_spot): t_note | null
{
	return spot.hit !== undefined ? spot.hit
		: notes_near(chart.notes, { tick: spot.tick, reach: spot.reach });
}

/* the way since `last` */
export function pen_runs(last: t_spot, spot: t_spot): readonly t_run[]
{
	return spot.is_now ? [[spot, spot]] : spot.trail ?? [[last, spot]];
}

/* a stroke keeps to its kind's lanes; an arcade's halves lie over them */
function can_be(m: t_making, { lane = 0 }: t_spot): boolean
{
	const { lanes } = m.kind;

	return !lanes || (lane >= lanes[0] && lane <= lanes[1])
		|| m.kind.tool === "fx";
}

/* the places of the grid along a run, in the lanes it goes through */
export function pen_cells(m: t_making, [a, b]: t_run): t_spot[]
{
	/* 1. as many as there are steps or lanes between the two */
	const { chart: { game, keys }, step } = m, rows = games_rows(game, keys);
	const from = Math.round(a.tick / step), to = Math.round(b.tick / step);
	const has_rows = a.row !== undefined && b.row !== undefined;
	const row = (s: t_spot): number =>
		Math.min(rows - 1, Math.floor((s.row ?? 0) * rows));
	const over = has_rows ? Math.abs(row(b) - row(a)) : 0;
	const count = b.is_now ? 0 : Math.max(Math.abs(to - from), over);

	/* 2. evenly between */
	return Array.from({ length: count + 1 }, (_, i) =>
	{
		const share = count === 0 ? 1 : i / count;
		const mix = (one = 0, two = 0): number => one + (two - one) * share;
		const near = share < 0.5 ? a : b;
		const lanes = has_rows && game !== "sdvx"
			? games_row_at(game, keys, mix(a.row, b.row)) : {
				lane: near.lane, x: near.x === undefined
					? undefined : mix(a.x, b.x) };

		return { ...near, ...lanes, hit: undefined,
			tick: Math.round(mix(from, to)) * step };
	}).filter((spot) => can_be(m, spot));
}

/* the last note before a tick that has a place on the field: the next one is
 * put beside it */
function before(notes: readonly t_note[], tick: number): t_note[]
{
	for (let i = notes_from(notes, tick) - 1; i >= 0; i--)
		if (notes[i].path.length > 0)
			return [notes[i]];
	return [];
}

/* a new note at each place, each knowing the one before it */
export function pen_news(m: t_making, spots: readonly t_spot[]): t_note[]
{
	const out: t_note[] = [];

	/* 1. only on a field does it matter where the one before is */
	if (m.chart.game !== "osu" && m.chart.game !== "catch")
		return spots.map((spot) => pen_new(m, spot));
	/* 2. there each goes on from the last one, old or new */
	for (const spot of spots)
	{
		const [old] = before(m.chart.notes, spot.tick);
		const last = out[out.length - 1];
		const near = last && (!old || last.at >= old.at) ? last : old;

		out.push(pen_new({ ...m, chart: { ...m.chart,
			notes: near ? [near] : [] } }, spot));
	}
	return out;
}

/* is it what this pen writes already? A switch it does not have on counts
 * for nothing */
export function pen_is_same(m: t_making, note: t_note): boolean
{
	return note.kind === m.kind.kind && (m.marks & ~note.marks) === 0
		&& (note.kind !== "balloon" || note.hits === m.hits);
}

/* the chart's notes that start when some others do */
export function pen_at(chart: t_chart, notes: readonly t_note[]): t_note[]
{
	const ticks = new Set(notes.map((n) => n.at));

	return chart.notes.filter((n) => ticks.has(n.at));
}

/* what is new of some notes: not where the same is, nor inside a long one */
export function pen_fresh(
	m: t_making, notes: readonly t_note[]): readonly t_note[]
{
	/* 1. what is there, by its place: only at these ticks */
	const { chart } = m, { game } = chart;
	const key = (n: t_note): string => `${n.at} ${games_voice(game, n)}`;
	const there = new Map(pen_at(chart, notes).map((n) => [key(n), n]));
	const long = chart.notes.filter((n) => n.to > n.at && n.kind !== "slide");

	/* 2. each place once */
	return [...new Map(notes.map((n) => [key(n), n])).values()].filter((n) =>
	{
		const old = there.get(key(n));

		return !(old && pen_is_same(m, old)) && !long.some((one) =>
			n.at >= one.at && n.at < one.to
				&& games_voice(game, one) === games_voice(game, n));
	});
}

/* the notes a run goes over */
export function pen_over(chart: t_chart, [a, b]: t_run): t_note[]
{
	const { game, keys } = chart;
	/* 1. what is under its end, and between: catch by where it falls */
	const last = pen_under(chart, b), under = last ? [last] : [];
	const near = (n: t_note): boolean => a.row === undefined
		|| game !== "catch" || Math.abs(games_row_of(game, keys, n)
			- ((a.row ?? 0) + (b.row ?? 0)) / 2) < 0.1
				+ Math.abs((a.row ?? 0) - (b.row ?? 0)) / 2;

	return b.is_now ? under : [...under, ...pen_between(chart, a, b)
		.filter((n) => near(n) && (a.row !== undefined
			|| n.lane === (a.lane ?? 0) || n.lane === (b.lane ?? 0)))];
}
