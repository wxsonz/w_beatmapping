// What part of a song's form each section is: intro, verse, break, chorus,
// outro. The chorus is what is full, comes back, and stands where one usually
// does: its weights were fitted on charts that mark it (decisions/019). The
// others are named around it.
import { sections_mean } from "./sections_alike.ts";
import type { t_alike } from "./sections_alike.ts";
import { sections_letters } from "./sections_letters.ts";
import { SLOTS } from "./sections_measure.ts";
import type { t_measured } from "./sections_measure.ts";

export const SECTION_ROLES =
	["intro", "verse", "break", "chorus", "outro"] as const;
export type t_role = typeof SECTION_ROLES[number];
/* what was heard in a song: how alike its bars are, and a row for each of
 * SOUNDS with a value for every bar, against the song's usual */
export type t_heard =
	{ readonly alike: t_alike; readonly sound: readonly number[][] };

/* which bands each sound is the mean of; the last two of the hits */
const SOUNDS = [[0, 24], [0, 5], [7, 14], [14, 24], [0, 24], [14, 24]];
const LOUD = 0, LOW = 1;
const HITS_FROM = 4;
/* bars that must be alike in a row to be a repeat, this far away at least */
const RUN = 4;
const APART = 8;
const REPEAT = 0.45;
/* where in a song choruses are, 0..1, and how wide that is */
const PLACES = [0.45, 0.8];
const WIDE = 0.12;
/* no longer than this many bars counts for more */
const LONG = 16;
/* what each clue is worth: see sections_clues() */
const WORTH = [
	0.9, 0.29, -0.02, 1.22, -0.12, -0.23,
	1.68, -0.14, 0.59, -0.41,
	-0.82, 3.51, -0.57, 0.55, -0.2, -0.17, 0.38, 0,
];
const NEVER = -2.16;
/* sections with one letter count half for each other */
const TOGETHER = 0.5;
/* choruses in a row are as long as this, or they are none */
const CHORUS_BARS = 4;
/* a section this far under the usual is thin: a break, as a very short one */
const THIN = -0.6;
const BREAK_BARS = 2;
/* no intro goes on past this many bars, no outro is longer; the first full
 * section of so many ends the intro */
const EDGE_BARS = 16;
const FULL_BARS = 8;

/* every value against their mean, 1 is the usual distance from it */
function against_mean(v: readonly number[]): number[]
{
	const mean = sections_mean(v);
	const wide = Math.sqrt(sections_mean(v.map((x) => (x - mean) ** 2)));

	return v.map((x) => (x - mean) / (wide + 1e-3));
}

export function sections_sound({ tone, hits }: t_measured): number[][]
{
	const bars = Array.from({ length: tone.length / SLOTS }, (_, i) => i);

	return SOUNDS.map(([from, to], i) => against_mean(bars.map((bar) =>
		sections_mean((i < HITS_FROM ? tone : hits)
			.slice(bar * SLOTS, (bar + 1) * SLOTS)
			.map((row) => sections_mean(row.slice(from, to)))))));
}

/* how much each bar comes back: its best repeat, its third, how many, and how
 * alike the whole song is to it */
function comes_back(alike: t_alike): number[][]
{
	/* 1. for each bar: the runs of bars from it on, against all others */
	const rows = alike.map((row, a) =>
	{
		const runs = Array.from(row, (_, b) => Math.abs(a - b) < APART ? 0
			: sections_mean(Array.from({ length: RUN },
				(_, i) => alike[a + i]?.[b + i] ?? 0)));
		const best = [...runs].sort((x, y) => y - x);
		const far = row.filter((_, b) => Math.abs(a - b) >= APART);

		return [best[0], best[2] ?? 0,
			Math.min(6, runs.filter((v) => v >= REPEAT).length) / 3,
			5 * sections_mean(far)];
	});

	/* 2. a row for each of them */
	return [0, 1, 2, 3].map((k) => rows.map((row) => row[k]));
}

/* a row for each section: the six sounds, the four of coming back, then where
 * it is and how long */
export function sections_clues(heard: t_heard, cuts: readonly number[])
	: number[][]
{
	/* 1. the song as far as it was heard; past that is only its fade */
	const bars = heard.alike.length;
	const by_bar = [...heard.sound, ...comes_back(heard.alike)];

	return cuts.map((from, i) =>
	{
		const to = Math.min(bars, cuts[i + 1] ?? bars);
		const at = (from + to) / 2 / bars;

		/* 2. each clue's mean over its bars */
		return [...by_bar.map((row) => sections_mean(row.slice(from, to))),
			at, at * at, Number(i === 0), Number(to === bars),
			...PLACES.map((p) => Math.exp(-(((at - p) / WIDE) ** 2))),
			Number(at < 0.1), Math.min(LONG, to - from) / 8];
	});
}

/* only those that are long enough, with their neighbours; the best one is a
 * chorus in any case */
function long_enough(much: readonly number[], long: readonly number[])
	: boolean[]
{
	const best = Math.max(...much), is_over = much.map((v) => v >= 0);

	return much.map((v, i) =>
	{
		const from = is_over.lastIndexOf(false, i) + 1;
		const next = is_over.indexOf(false, i);
		const to = next < 0 ? much.length : next;

		return v === best || (is_over[i] && CHORUS_BARS
			<= long.slice(from, to).reduce((a, b) => a + b, 0));
	});
}

/* a role for each section; [] when nothing was heard */
export function sections_roles(heard: t_heard, cuts: readonly number[],
	bars: number): t_role[]
{
	const clues = sections_clues(heard, cuts), end = heard.alike.length;
	const letters = sections_letters(heard.alike, cuts, bars);
	const long = cuts.map((from, i) => (cuts[i + 1] ?? bars) - from);

	if (end === 0)
		return [];
	/* 1. how much each is a chorus, with those of its letter */
	const own = clues.map((row) => row.reduce(
		(sum, v, i) => sum + v * WORTH[i], NEVER));
	const of_letter = (v: readonly number[]): number[] =>
		v.map((one, i) => letters[i] === "" ? one
			: sections_mean(v.filter((_, k) => letters[k] === letters[i])));
	const shared = of_letter(own);
	const much = own.map((v, i) =>
		(1 - TOGETHER) * v + TOGETHER * shared[i]);
	const heard_only = much.map((v, i) => cuts[i] < end ? v : -Infinity);
	const is_chorus = long_enough(heard_only, long);
	/* 2. what is before the first and after the last, as far as it is short;
	 * between them the thin and the short ones are breaks */
	const first = is_chorus.indexOf(true), last = is_chorus.lastIndexOf(true);
	const is_thin = of_letter(clues.map((row) =>
		(row[LOUD] + row[LOW]) / 2)).map((v) => v < THIN);

	const body = cuts.findIndex((from, i) => i > 0 && (i >= first
		|| from >= EDGE_BARS || (long[i] >= FULL_BARS && !is_thin[i])));

	return cuts.map((from, i) =>
	{
		if (is_chorus[i])
			return "chorus";
		if (i === 0 || i < body)
			return "intro";
		if (from >= end || (i > last && end - from <= EDGE_BARS))
			return "outro";
		return is_thin[i] || long[i] <= BREAK_BARS ? "break" : "verse";
	});
}
