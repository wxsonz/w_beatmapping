// What a song sounds like at every half beat: how loud each band is, how much
// it gains in hits, and which notes of the scale sound.
import { fft_run, fft_tables } from "../fft/index.ts";
import { timing_bar_at, timing_bar_of_sample } from "../timing/index.ts";
import type { t_timing } from "../../shared/index.ts";

export type t_sections_ask =
{
	readonly mono: Float32Array;
	readonly rate: number;
	readonly timing: t_timing;
};
export type t_measured =
{
	/* a row for every slot: SLOTS of them a bar */
	readonly tone: number[][];
	readonly notes: number[][];
	readonly hits: number[][];
};

/* a bar's parts that are compared one with one: half beats */
export const SLOTS = 8;
/* a window of about this long, every quarter of it */
const WINDOW_S = 0.186;
/* so many bands between these, each a step higher in pitch */
const BANDS = 24;
const LOW_HZ = 40;
const HIGH_HZ = 11025;
/* the notes are read between these: under it they blur, over it are only
 * overtones */
const NOTE_LOW_HZ = 120;
const NOTE_HIGH_HZ = 2100;
const NOTES = 12;
/* power that counts as none */
const FLOOR = 1e-3;
/* a bar this much quieter than the middle one has nothing left to cut */
const QUIET = 0.15;

/* the bars up to the last that is not a fade or silence */
export function sections_heard(s: t_sections_ask, bars: number): number
{
	const loud = Array.from({ length: bars }, (_, bar) =>
	{
		const from = Math.round(timing_bar_at(s.timing, s.rate, bar));
		const to = Math.round(timing_bar_at(s.timing, s.rate, bar + 1));
		const part = s.mono.subarray(Math.max(0, from), Math.max(0, to));

		return Math.sqrt(part.reduce((a, v) => a + v * v, 0) / (to - from));
	});
	const usual = [...loud].sort((a, b) => a - b)[bars >> 1];

	return loud.findLastIndex((v) => v >= QUIET * usual) + 1;
}

/* which band and which note each line of a spectrum is; -1: none */
function lines_of(size: number, rate: number)
	: { band: Int8Array; note: Int8Array }
{
	/* 1. none, until its pitch says so */
	const band = new Int8Array(size / 2 + 1).fill(-1), note = band.slice();

	for (let k = 1; k < band.length; k++)
	{
		const hz = (k * rate) / size;

		if (hz >= LOW_HZ && hz < HIGH_HZ)
			band[k] = Math.floor((BANDS * Math.log(hz / LOW_HZ))
				/ Math.log(HIGH_HZ / LOW_HZ));
		if (hz > NOTE_LOW_HZ && hz < NOTE_HIGH_HZ)
			note[k] = (Math.round(NOTES * Math.log2(hz / 440)) + 10 * NOTES)
				% NOTES;
	}
	return { band, note };
}

/* the power of every line in the window at `at` and in the one `hop` after it.
 * Both go through one transform, one as its real half and one as its
 * imaginary: that takes half the time */
function spectra_create(mono: Float32Array, size: number, hop: number)
	: (at: number) => [Float64Array, Float64Array]
{
	const tables = fft_tables(size);
	const re = new Float64Array(size), im = new Float64Array(size);
	const one = new Float64Array(size / 2 + 1), two = one.slice();
	const hann = re.map((_, k) =>
		0.5 - 0.5 * Math.cos((2 * Math.PI * k) / size));

	return (at) =>
	{
		/* 1. in together; past the end there is silence */
		for (let k = 0; k < size; k++)
		{
			re[tables.rev[k]] = mono[at + k] * hann[k];
			im[tables.rev[k]] = (mono[at + hop + k] ?? 0) * hann[k];
		}
		fft_run(tables, re, im);
		/* 2. apart: what is even in the lines is the first one's */
		for (let k = 1; k <= size / 2; k++)
		{
			const m = size - k;

			one[k] = ((re[k] + re[m]) ** 2 + (im[k] - im[m]) ** 2) / 4;
			two[k] = ((im[k] + im[m]) ** 2 + (re[m] - re[k]) ** 2) / 4;
		}
		return [one, two];
	};
}

export function sections_measure(s: t_sections_ask, bars: number): t_measured
{
	const size = 2 ** Math.round(Math.log2(s.rate * WINDOW_S));
	const hop = size / 4, lines = lines_of(size, s.rate);
	const spectra = spectra_create(s.mono, size, hop);
	const empty = (wide: number): number[][] => Array.from(
		{ length: bars * SLOTS }, () => new Array<number>(wide).fill(0));
	const out = { tone: empty(BANDS), notes: empty(NOTES), hits: empty(BANDS) };
	const windows = new Array<number>(bars * SLOTS).fill(0);
	const held: { before: number[] | null } = { before: null };
	/* 1. one window's notes and bands, added to its slot */
	const add = (slot: number, power: Float64Array): void =>
	{
		const now = new Array<number>(BANDS).fill(0);

		for (let k = 1; k < power.length; k++)
		{
			if (lines.band[k] >= 0)
				now[lines.band[k]] += power[k];
			if (lines.note[k] >= 0)
				out.notes[slot][lines.note[k]] += Math.sqrt(power[k]);
		}
		for (let band = 0; band < BANDS; band++)
		{
			now[band] = Math.log10(now[band] + FLOOR);
			out.tone[slot][band] += now[band];
			out.hits[slot][band] +=
				Math.max(0, now[band] - (held.before ?? now)[band]);
		}
		held.before = now;
		windows[slot]++;
	};

	/* 2. all windows, two at a time */
	for (let at = 0; at + size <= s.mono.length; at += 2 * hop)
		spectra(at).forEach((power, i) =>
		{
			const slot = Math.floor(SLOTS * timing_bar_of_sample(
				s.timing, s.rate, at + i * hop + size / 2));

			if (slot >= 0 && slot < windows.length)
				add(slot, power);
		});
	/* 3. a slot's mean */
	for (const rows of Object.values(out))
		rows.forEach((row, i) => row.forEach((v, k) =>
		{
			row[k] = v / Math.max(1, windows[i]);
		}));
	return out;
}
