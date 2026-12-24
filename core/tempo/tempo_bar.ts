// Which beat starts a bar: the one the chords, the bass and the sound change on
// (or half a beat before it: pop is often early), with the kick on it and the
// snare after it. The weights were fitted on charted songs: decisions/020.
import { BAR_BEATS } from "../../shared/index.ts";
import { fft_run, fft_tables } from "../fft/index.ts";
import type { t_onsets } from "./tempo_onsets.ts";

/* what each sign says, and half of how much it differs between the beats in a
 * usual song: one that differs less than that says little */
const SIGNS =
{
	chord: { says: 1.1, least: 0.039 },
	chord_early: { says: 0.89, least: 0.026 },
	bass: { says: 2.01, least: 0.0113 },
	bass_early: { says: 1.22, least: 0.0075 },
	tone: { says: 1.02, least: 0.32 },
	kick: { says: 1.66, least: 0.072 },
	snare: { says: 0.86, least: 0.194 },
} as const;
/* and how much it says that the sound starts there */
const FIRST_SAYS = 0.17;
/* a window of about this long, two in each half beat, these beats into it */
const WINDOW_S = 0.093;
const PLACES = [0.04, 0.29];
/* Hz: the bass is between the first two, the chords up to the third */
const NOTE_HZ = [40, 200, 2500];
const NOTES = 12;
/* the bands of the tone: so many, each so many octaves, from here up */
const BANDS = 6;
const BAND_OCTAVES = 1.25;
const BAND_HZ = 60;
const FLOOR = 1e-6;
/* half beats compared on either side of a change */
const CHORD_HALVES = 2;
const BASS_HALVES = 4;
const TONE_HALVES = 8;
/* frames of the onset curve that belong to a hit: before it and after */
const HIT = [3, 5];

export type t_bar_ask =
{
	readonly mono: Float32Array;
	readonly rate: number;
	readonly onsets: t_onsets;
	readonly bpm: number;
	/* the first beat of the sound, and how late the curve shows a hit */
	readonly beat_s: number;
	readonly lag_s: number;
};
type t_rows = number[][];
type t_differ = (a: readonly number[], b: readonly number[]) => number;

function sum(a: readonly number[]): number
{
	return a.reduce((x, y) => x + y, 0);
}

/* what sounds in every half beat from `from_s` on: notes of the scale, of the
 * chords and of the bass, and how loud each band is */
function listen(a: t_bar_ask, from_s: number, halves: number)
	: { chord: t_rows; bass: t_rows; tone: t_rows }
{
	const size = 2 ** Math.round(Math.log2(a.rate * WINDOW_S));
	const tables = fft_tables(size), beat_s = 60 / a.bpm;
	const re = new Float64Array(size), im = new Float64Array(size);
	const hann = re.map((_, k) =>
		0.5 - 0.5 * Math.cos((2 * Math.PI * k) / size));
	const rows = (wide: number): t_rows => Array.from({ length: halves },
		() => new Array<number>(wide).fill(0));
	const out = { chord: rows(NOTES), bass: rows(NOTES), tone: rows(BANDS) };
	/* 1. what each line of the spectrum is */
	const hz = Array.from(re, (_, k) => (k * a.rate) / size);
	const note = hz.map((f) =>
		(Math.round(NOTES * Math.log2(f / 440)) + 10 * NOTES) % NOTES);
	const band = hz.map((f) =>
		Math.floor(Math.log2(f / BAND_HZ) / BAND_OCTAVES));

	for (let i = 0; i < halves * PLACES.length; i++)
	{
		/* 2. a window's spectrum; past either end there is silence */
		const half = Math.floor(i / PLACES.length);
		const at = Math.round((from_s + (half / 2
			+ PLACES[i % PLACES.length]) * beat_s) * a.rate);

		for (let k = 0; k < size; k++)
			re[tables.rev[k]] = (a.mono[at + k] ?? 0) * hann[k];
		im.fill(0);
		fft_run(tables, re, im);
		/* 3. shared out */
		for (let k = 2; k < size / 2; k++)
		{
			const m = Math.hypot(re[k], im[k]);

			if (hz[k] > NOTE_HZ[0] && hz[k] < NOTE_HZ[2])
				(hz[k] > NOTE_HZ[1] ? out.chord : out.bass)[half][note[k]]
					+= m;
			if (band[k] >= 0 && band[k] < BANDS)
				out.tone[half][band[k]] += m * m;
		}
	}
	out.tone = out.tone.map((row) => row.map((v) => Math.log(FLOOR + v)));
	return out;
}

/* notes against one another, however loud all of them are */
function level(rows: t_rows): t_rows
{
	return rows.map((row) =>
	{
		const soft = row.map(Math.sqrt), mean = sum(soft) / soft.length;

		return soft.map((v) => v - mean);
	});
}

/* 0: the same notes; 1: nothing in common; 2: the opposite */
function notes_differ(a: readonly number[], b: readonly number[]): number
{
	const dot = (x: readonly number[], y: readonly number[]): number =>
		sum(x.map((v, i) => v * y[i]));

	return 1 - dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b) + 1e-12);
}

function tone_differs(a: readonly number[], b: readonly number[]): number
{
	return sum(a.map((v, i) => Math.abs(v - b[i])));
}

/* how much changes at the start of each row: the `wide` rows after it against
 * those before it */
function changes(rows: t_rows, wide: number, differ: t_differ): number[]
{
	/* 1. running sums, so that a mean is one step */
	const sums: t_rows = [rows[0].map(() => 0)];

	for (const row of rows)
		sums.push(row.map((v, i) => sums[sums.length - 1][i] + v));
	const mean = (from: number): number[] =>
		sums[from + wide].map((v, i) => (v - sums[from][i]) / wide);

	/* 2. none where one side is not whole */
	return rows.map((_, i) => i < wide || i + wide > rows.length
		? 0 : differ(mean(i), mean(i - wide)));
}

/* what a sign says for each beat of the bar, against the others */
function sign_says(
	name: keyof typeof SIGNS, four: readonly number[]): number[]
{
	const { says, least } = SIGNS[name], mean = sum(four) / four.length;
	const wide = Math.sqrt(sum(four.map((v) => (v - mean) ** 2))
		/ four.length);

	return four.map((v) => (says * (v - mean)) / (wide + least));
}

/* how many beats after the first beat of the sound a bar starts, 0..3, and the
 * chance of that */
export function tempo_bar(a: t_bar_ask): { beats: number; sure: number }
{
	const beat_s = 60 / a.bpm;
	/* 1. every half beat from a bar before the first beat on: a sound that is
	 * all there at once is a change like any other */
	const from_s = a.beat_s - BAR_BEATS * beat_s;
	const halves = 2 * Math.max(0,
		Math.floor((a.mono.length / a.rate - from_s) / beat_s) - 1);

	if (halves <= 2 * TONE_HALVES)
		return { beats: 0, sure: 1 / BAR_BEATS };
	const heard = listen(a, from_s, halves);
	/* 2. a sign's mean on each beat of the bar, or half a beat before it */
	const on_beats = (of: (half: number) => number, early: 0 | 1): number[] =>
	{
		const all = new Array<number>(BAR_BEATS).fill(0), count = [...all];

		for (let i = TONE_HALVES + early; i + TONE_HALVES <= halves; i += 2)
		{
			const beat = ((i + early) / 2) % BAR_BEATS;

			all[beat] += of(i);
			count[beat]++;
		}
		return all.map((v, k) => v / Math.max(1, count[k]));
	};
	const hit = (curve: Float32Array) => (half: number): number =>
	{
		const at = Math.round(
			(from_s + (half / 2) * beat_s - a.lag_s) * a.onsets.fps);

		return Math.log(1e-3 + sum([...curve.subarray(
			Math.max(0, at - HIT[0]), at + HIT[1] + 1)]));
	};
	const chord = changes(level(heard.chord), CHORD_HALVES, notes_differ);
	const bass = changes(level(heard.bass), BASS_HALVES, notes_differ);
	const tone = changes(heard.tone, TONE_HALVES, tone_differs);
	const [kick, body, snap] = a.onsets.bands.map(hit);
	const snare = on_beats((i) => body(i) + snap(i), 0);
	/* 3. what all of them say for each beat */
	const signs = [
		sign_says("chord", on_beats((i) => chord[i], 0)),
		sign_says("chord_early", on_beats((i) => chord[i], 1)),
		sign_says("bass", on_beats((i) => bass[i], 0)),
		sign_says("bass_early", on_beats((i) => bass[i], 1)),
		sign_says("tone", on_beats((i) => tone[i], 0)),
		sign_says("kick", on_beats(kick, 0)),
		sign_says("snare", snare.map((_, k) => snare[(k + 1) % 4]
			+ snare[(k + 3) % 4] - snare[k] - snare[(k + 2) % 4])),
		[FIRST_SAYS, 0, 0, 0],
	];
	const says = Array.from({ length: BAR_BEATS }, (_, k) =>
		Math.exp(sum(signs.map((four) => four[k]))));
	const most = Math.max(...says);

	return { beats: says.indexOf(most), sure: most / sum(says) };
}
