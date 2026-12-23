// Where a song changes: each bar's sound is measured, and the song is cut
// where the bars after differ most from the bars before, into lengths people
// use. The numbers were fitted on charted songs: decisions/009.
import { fft_run, fft_tables } from "../fft/index.ts";
import { timing_beat_len } from "../timing/index.ts";
import { BAR_BEATS } from "../../shared/index.ts";
import type { t_timing } from "../../shared/index.ts";

/* a window of about this long, every half of it */
const WINDOW_S = 0.093;
/* so many bands between these, each a step higher in pitch */
const BANDS = 16;
const LOW_HZ = 40;
const HIGH_HZ = 11025;
/* power that counts as none */
const FLOOR = 1e-3;
/* how much the sound says against its hits */
const SOUND_SAYS = 2;
/* bars compared either side of a cut */
const REACHES = [1, 4];
/* a bar this much quieter than the middle one has nothing left to cut */
const QUIET = 0.15;
/* the longest section, and what a length costs next to 8 bars */
const LONGEST = 16;
const COST = { four: 0.7, long: 0.3, even: 1, odd: 1.5, three: 2, tiny: 2.5 };
/* the song's last hit and its echo are no section: its last has as many bars
 * at least */
const LAST_LEAST = 3;

export type t_sections_ask =
{
	readonly mono: Float32Array;
	readonly rate: number;
	readonly timing: t_timing;
};

function length_cost(bars: number): number
{
	if (bars === 8)
		return 0;
	if (bars < 4)
		return bars === 3 ? COST.three : COST.tiny;
	if (bars === 4)
		return COST.four;
	if (bars === 12 || bars === 16)
		return COST.long;
	return bars % 2 === 0 ? COST.even : COST.odd;
}

/* the bars up to the last that is not a fade or silence */
function heard_bars(s: t_sections_ask, bars: number): number
{
	const len = BAR_BEATS * timing_beat_len(s.timing, s.rate);
	const loud = Array.from({ length: bars }, (_, bar) =>
	{
		const from = Math.round(s.timing.offset + bar * len);
		const part = s.mono.subarray(
			Math.max(0, from), Math.max(0, Math.round(from + len)));

		return Math.sqrt(part.reduce((a, v) => a + v * v, 0) / len);
	});
	const usual = [...loud].sort((a, b) => a - b)[bars >> 1];

	return loud.findLastIndex((v) => v >= QUIET * usual) + 1;
}

/* for every bar, how loud each band is and how much it gains in hits */
function measure(
	s: t_sections_ask, bars: number): { sound: number[][]; hits: number[][] }
{
	const size = 2 ** Math.round(Math.log2(s.rate * WINDOW_S));
	const tables = fft_tables(size), hop = size / 2;
	const re = new Float64Array(size), im = new Float64Array(size);
	const hann = re.map((_, k) =>
		0.5 - 0.5 * Math.cos((2 * Math.PI * k) / size));
	const band_of = Array.from({ length: size / 2 + 1 }, (_, k) =>
		Math.floor((BANDS * Math.log((k * s.rate) / size / LOW_HZ))
			/ Math.log(HIGH_HZ / LOW_HZ)));
	const empty = (): number[][] =>
		Array.from({ length: bars }, () => new Array<number>(BANDS).fill(0));
	const sound = empty(), hits = empty();
	const frames = new Array<number>(bars).fill(0);
	const bar_len = BAR_BEATS * timing_beat_len(s.timing, s.rate);
	let before = new Array<number>(BANDS).fill(0);

	for (let at = 0; at + size <= s.mono.length; at += hop)
	{
		const bar = Math.floor((at + hop - s.timing.offset) / bar_len);

		if (bar < 0 || bar >= bars)
			continue;
		/* 1. one window's spectrum */
		for (let k = 0; k < size; k++)
			re[tables.rev[k]] = s.mono[at + k] * hann[k];
		im.fill(0);
		fft_run(tables, re, im);
		/* 2. its bands, added to its bar */
		const now = new Array<number>(BANDS).fill(0);

		band_of.forEach((band, k) =>
		{
			if (band >= 0 && band < BANDS)
				now[band] += re[k] * re[k] + im[k] * im[k];
		});
		now.forEach((power, band) =>
		{
			now[band] = Math.log10(power + FLOOR);
			sound[bar][band] += now[band];
			hits[bar][band] += Math.max(0, now[band] - before[band]);
		});
		before = now;
		frames[bar]++;
	}
	/* 3. a bar's mean */
	for (const all of [sound, hits])
		all.forEach((bar, i) => bar.forEach((v, band) =>
		{
			bar[band] = v / Math.max(1, frames[i]);
		}));
	return { sound, hits };
}

function mean(v: readonly number[]): number
{
	return v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
}

function spread(v: readonly number[]): number
{
	const m = mean(v);

	return Math.sqrt(mean(v.map((x) => (x - m) ** 2)));
}

/* how much the `reach` bars after each bar's start differ from those before,
 * against how much the song's bars differ at all */
function change(rows: readonly number[][], reach: number): number[]
{
	const band = (from: number, to: number, b: number): number =>
		mean(rows.slice(from, to).map((r) => r[b]));
	const bands = rows[0].map((_, b) => b);
	const usual = mean(bands.map((b) => spread(rows.map((r) => r[b]))));

	return rows.map((_, i) => i === 0 ? 0 : Math.sqrt(mean(bands.map((b) =>
		(band(i, i + reach, b) - band(Math.max(0, i - reach), i, b)) ** 2)))
		/ (usual + 1e-6));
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

/* `all_bars`: how many the song has */
export function sections_find(s: t_sections_ask, all_bars: number): number[]
{
	const bars = heard_bars(s, all_bars);

	/* 1. the change at every bar */
	const { sound, hits } = measure(s, bars);
	const raw = new Array<number>(bars).fill(0);

	for (const reach of REACHES)
	{
		const a = change(sound, reach), b = change(hits, reach);

		raw.forEach((_, i) =>
		{
			raw[i] += SOUND_SAYS * a[i] + b[i];
		});
	}
	/* 2. against this song's usual, so that a cut must earn its place */
	const usual = mean(raw.slice(1)), wide = spread(raw.slice(1));

	return best_cuts(raw.map((v) => (v - usual) / (wide + 1e-9)));
}
