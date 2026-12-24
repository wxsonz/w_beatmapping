// How alike any two bars of a song are, and what that says about where it
// changes. A bar is compared half beat by half beat, so a pattern counts and
// not only its mean.
import { SLOTS } from "./sections_measure.ts";

/* [bar][other bar]: 1 is the same, 0 has nothing to do with it */
export type t_alike = readonly Float64Array[];

/* a repeat is among this share of the most alike pairs, and not a bar's own
 * neighbours */
const REPEATS = 0.1;
const APART = 4;
/* the bars before and after that a repeat is looked for in */
const REACH = 4;

export function sections_mean(v: ArrayLike<number>): number
{
	let sum = 0;

	for (let i = 0; i < v.length; i++)
		sum += v[i];
	return sum / Math.max(1, v.length);
}

/* `rows`: SLOTS for each bar. What every slot has says nothing: it goes */
export function sections_alike(rows: readonly number[][]): t_alike
{
	/* 1. each slot against the song's mean, all of one size */
	const usual = rows[0].map((_, k) => sections_mean(rows.map((r) => r[k])));
	const clean = rows.map((row) =>
	{
		const off = row.map((v, k) => v - usual[k]);
		const size = Math.hypot(...off) + 1e-6;

		return Float64Array.from(off, (v) => v / size);
	});
	const bars = rows.length / SLOTS;
	const out = Array.from({ length: bars }, () => new Float64Array(bars));

	/* 2. every pair once: slot with slot */
	for (let a = 0; a < bars; a++)
		for (let b = a; b < bars; b++)
		{
			let sum = 0;

			for (let i = 0; i < SLOTS; i++)
			{
				const x = clean[a * SLOTS + i], y = clean[b * SLOTS + i];

				for (let k = 0; k < x.length; k++)
					sum += x[k] * y[k];
			}
			out[a][b] = out[b][a] = sum / SLOTS;
		}
	return out;
}

/* for every bar: how much the `reach` bars from it are like each other, and
 * those before it too, but not the ones like the others */
export function sections_contrast(alike: t_alike, reach: number): number[]
{
	const block = (a: number, a_to: number, b: number, b_to: number): number =>
		sections_mean(alike.slice(a, a_to)
			.map((row) => sections_mean(row.subarray(b, b_to))));

	return alike.map((_, i) =>
	{
		const from = Math.max(0, i - reach), to = i + reach;

		return i === 0 ? 0 : block(from, i, from, i) + block(i, to, i, to)
			- 2 * block(from, i, i, to);
	});
}

/* the likeness from which on two bars are a repeat */
function repeat_from(alike: t_alike): number
{
	const all = Float64Array.from(alike.flatMap((row, i) =>
		[...row.subarray(i + APART)])).sort();

	return all.length === 0 ? 1 : all[Math.floor(all.length * (1 - REPEATS))];
}

/* for every bar: how much the places in the song it repeats differ from those
 * the bars before it repeat, as distances. Where a repeat begins or ends that
 * is a lot */
export function sections_repeats(alike: t_alike): number[]
{
	/* 1. how strong a repeat is, and its mean over some bars */
	const bars = alike.length, least = repeat_from(alike);
	const strength = (bar: number, away: number): number =>
	{
		const v = alike[bar][bar + away] ?? 0;

		return Math.max(0, v - least) / (1 - least + 1e-6);
	};
	const near = (from: number, to: number, away: number): number =>
	{
		let sum = 0;

		for (let bar = from; bar < to; bar++)
			sum += strength(bar, away);
		return sum / (to - from);
	};

	/* 2. at every distance: the bars before against those from here on */
	return alike.map((_, i) =>
	{
		let sum = 0;

		for (let away = -bars + 1; i > 0 && away < bars; away++)
			sum += (near(Math.max(0, i - REACH), i, away)
				- near(i, Math.min(bars, i + REACH), away)) ** 2;
		return Math.sqrt(sum);
	});
}
