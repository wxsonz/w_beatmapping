// How far to trust a found tempo and beat, and which half of the beat is the
// beat. The numbers were fitted on one half of 736 charted songs and tried on
// the other: decisions/006.
import type { t_tempo_doubt } from "../../shared/index.ts";

/* bins of a fold that belong to a hit on its bin 0: a low drum's hit is
 * spread, and late */
const BEFORE = 3;
const AFTER = 5;
/* from `lean` to a chance: how much one unit of it says */
const LEAN_SAYS = 6.2;
/* the tempo's chance: a sum of what the three measures say */
const RIVAL_SAYS = 5.4;
const SHARP_SAYS = 2.55;
const BPM_SAYS = 0.0339;
const BASE = -7.83;
/* pieces of the song with another tempo than the whole: when fewer than this
 * share agree, the tempo changes, and no single one is right */
const AGREE = 0.8;
const AGREE_SPAN = 0.003;
const CHANGES_SURE = 0.4;

function chance(says: number): number
{
	return 1 / (1 + Math.exp(-says));
}

/* Above 0: the beat is at bin 0 of the folds; below: half a beat later. Each
 * band has one say, however loud it is. High bands have none: hats love the
 * off-beat. */
export function tempo_lean(folds: readonly Float64Array[]): number
{
	const near = (fold: Float64Array, at: number): number =>
		fold.reduce((sum, v, i) =>
		{
			const late = (i - at + fold.length) % fold.length;

			return late <= AFTER || late >= fold.length - BEFORE
				? sum + v : sum;
		}, 0);

	return folds.reduce((sum, fold) => sum + Math.log(
		(near(fold, 0) + 1) / (near(fold, fold.length / 2) + 1)), 0);
}

/* the chance that the beat is on the side the lean chose */
export function tempo_beat_sure(lean: number): number
{
	return chance(LEAN_SAYS * Math.abs(lean));
}

export type t_tempo_case =
{
	readonly bpm: number;
	/* the vote a whole BPM got, 0 out of range */
	readonly vote: (bpm: number) => number;
	/* the hits folded onto one beat, and the exact tempo of each piece */
	readonly fold: Float64Array;
	readonly pieces: readonly number[];
};

/* the chance that the BPM is the one a charter would write, and what it could
 * be instead */
export function tempo_bpm_sure(
	c: t_tempo_case): { sure: number; doubt: t_tempo_doubt }
{
	/* 1. a rival: the same beat counted twice as fast or half as fast */
	const near = (bpm: number): number => Math.max(
		...[-1, 0, 1].map((d) => c.vote(Math.round(bpm + d))));
	const own = near(c.bpm), twice = near(c.bpm * 2), half = near(c.bpm / 2);
	const rival = Math.log(own / (Math.max(twice, half) + 0.02 * own));
	/* 2. hits close together on the beat, not smeared over it */
	const sum = c.fold.reduce((a, b) => a + b, 0);
	const sharp = Math.log(c.fold.length
		* c.fold.reduce((a, b) => a + b * b, 0) / (sum * sum));
	const sure = chance(BASE + RIVAL_SAYS * rival + SHARP_SAYS * sharp
		+ BPM_SAYS * c.bpm);
	/* 3. a tempo that changes */
	const agree = c.pieces.filter(
		(p) => Math.abs(p / c.bpm - 1) < AGREE_SPAN).length;

	if (agree < AGREE * c.pieces.length)
		return { sure: Math.min(sure, CHANGES_SURE), doubt: "changes" };
	return { sure, doubt: twice >= half ? "double" : "half" };
}
