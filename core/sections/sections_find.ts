// Where a song changes: four clues for every bar line, and the cuts with the
// most of them for the least cost. The numbers were fitted on charted songs
// and on one the owner cut by ear: decisions/009 and 018.
import
{
	sections_alike, sections_contrast, sections_mean, sections_repeats,
} from "./sections_alike.ts";
import
{
	SLOTS, sections_heard, sections_measure,
} from "./sections_measure.ts";
import { sections_sound } from "./sections_roles.ts";
import type { t_heard } from "./sections_roles.ts";
import type { t_sections_ask } from "./sections_measure.ts";

export type { t_sections_ask } from "./sections_measure.ts";

/* bars either side of a cut whose tone is compared; and whose hits */
const TONE_REACHES = [2, 4];
const HITS_REACH = 2;
/* clues that differ by less than this do not differ: rounding */
const NOTHING = 1e-4;
/* the longest section, and what a length costs: 8 bars are a gain, so are 12
 * and 16; a break of 2 costs little more than any even length */
const LONGEST = 16;
const COST =
{
	eight: -0.5, long: -0.2, some: 0.2, two: 0.5, odd: 1, three: 1.5, one: 3,
};
/* the song's last hit and its echo are no section: its last has as many bars
 * at least */
const LAST_LEAST = 3;

function length_cost(bars: number): number
{
	if (bars === 8)
		return COST.eight;
	if (bars === 12 || bars === 16)
		return COST.long;
	if (bars <= 3)
		return [COST.one, COST.two, COST.three][bars - 1];
	if (bars === 4 || bars === 6)
		return COST.some;
	return bars % 2 === 0 ? COST.two : COST.odd;
}

/* how much the hits of the bars from each bar on differ from those before */
function hits_change(hits: readonly number[][], bars: number): number[]
{
	const mean = (from: number, to: number, band: number): number =>
		sections_mean(hits.slice(from * SLOTS, to * SLOTS)
			.map((row) => row[band]));

	return Array.from({ length: bars }, (_, i) => i === 0 ? 0
		: Math.hypot(...hits[0].map((_, band) =>
			mean(i, i + HITS_REACH, band)
				- mean(Math.max(0, i - HITS_REACH), i, band))));
}

/* against this song's usual: a cut must earn its place in it */
function against_usual(v: readonly number[]): number[]
{
	const rest = v.slice(1), usual = sections_mean(rest);
	const wide = Math.sqrt(sections_mean(rest.map((x) => (x - usual) ** 2)));

	return v.map((x) => wide < NOTHING ? 0 : (x - usual) / wide);
}

/* the cuts with the most change for the least cost, by the best way to every
 * bar from the ones before */
function best_cuts(gain: readonly number[]): number[]
{
	const best = [0], from = [0];

	/* 1. the best last section to end at each bar; the song's is
	 * as long as it is */
	for (let end = 1; end <= gain.length; end++)
	{
		best[end] = -Infinity;
		for (let len = 1; len <= Math.min(LONGEST, end); len++)
		{
			const start = end - len;
			const is_last = end === gain.length;

			if (is_last && len < Math.min(LAST_LEAST, end))
				continue;
			const cost = is_last ? 0 : length_cost(len);
			const sum = best[start] - cost + (start > 0 ? gain[start] : 0);

			if (sum > best[end])
			{
				best[end] = sum;
				from[end] = start;
			}
		}
	}
	/* 2. back along it */
	const cuts: number[] = [];

	for (let at = gain.length; at > 0; at = from[at])
		cuts.unshift(from[at]);
	return cuts;
}

/* the bars to cut at, and what was heard */
export type t_sections_found = t_heard & { readonly cuts: number[] };

/* `all_bars`: how many the song has */
export function sections_find(
	s: t_sections_ask, all_bars: number): t_sections_found
{
	const bars = sections_heard(s, all_bars);

	if (bars === 0)
		return { cuts: [0], alike: [], sound: [] };
	/* 1. which bars are alike: by their tone, and by their notes too */
	const measured = sections_measure(s, bars);
	const { tone, notes, hits } = measured;
	const middle = [...notes.flat()].sort((a, b) => a - b)[notes.length * 6];
	const by_tone = sections_alike(tone);
	const by_notes = sections_alike(notes.map((row) =>
	{
		const loud = row.map((v) => Math.log1p(v / (middle + 1e-9)));
		const usual = sections_mean(loud);

		return loud.map((v) => v - usual);
	}));
	const by_both = by_tone.map((row, a) =>
		row.map((v, b) => (v + by_notes[a][b]) / 2));
	/* 2. the clues, each worth the same */
	const clues = [
		...TONE_REACHES.map((reach) => sections_contrast(by_tone, reach)),
		hits_change(hits, bars), sections_repeats(by_both),
	].map(against_usual);

	const gain = clues[0].map((_, i) =>
		sections_mean(clues.map((clue) => clue[i])));

	return { cuts: best_cuts(against_usual(gain)), alike: by_both,
		sound: sections_sound(measured) };
}
