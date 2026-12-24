// One tempo and one beat for a whole song, from its onset curve. audio-hud's
// live detector (dsp/engine/engine_rhythm.ts), turned to a song that is all
// there: decisions/003.
import type { t_tempo_sure } from "../../shared/index.ts";
import type { t_onsets } from "./tempo_onsets.ts";
import
{
	tempo_beat_sure, tempo_bpm_sure, tempo_lean,
} from "./tempo_sure.ts";

const BPM_MIN = 60;
const BPM_MAX = 260;
/* tempos music is made at more often than their neighbours */
const COMMON: ReadonlySet<number> = new Set([
	80, 90, 100, 110, 120, 125, 128, 130, 135, 140, 145, 150, 155, 160, 170,
	174, 175, 180, 190, 200,
]);

export const TEMPO_TUNE =
{
	/* the votes are taken over windows this long, this far apart */
	window_s: 8,
	step_s: 4,
	/* frames each side the curve's local mean is taken over */
	local: 8,
	/* places of one beat the curve is folded onto */
	bins: 48,
	/* the exact tempo is within this share of the voted one, looked for in
	 * pieces of piece_s seconds */
	span: 0.02,
	piece_s: 16,
	/* a whole BPM with this share of the best fold's score is taken */
	whole: 0.97,
	/* s: a hit's time minus its frame's start. The median over 111 charted
	 * songs, measured in the drum game */
	lag_s: 0.008,
} as const;

/* a strong hit: louder than this share of the frames; the sound starts with
 * the first hit this large next to it. Measured: decisions/008 */
const STRONG_AT = 0.95;
const START_SHARE = 0.15;

/* the frames with something in them, and how much */
type t_hits = { at: number[]; v: number[]; fps: number; frames: number };

/* log-compressed (one loud part must not outvote the song), minus its local
 * mean, never below 0 */
function detrend(curve: Float32Array): Float64Array
{
	const n = curve.length, sums = new Float64Array(n + 1);
	const x = new Float64Array(n);
	const mean = Math.max(1e-9, curve.reduce((a, b) => a + b, 0) / (n || 1));

	/* 1. compressed, with its running sum */
	for (let i = 0; i < n; i++)
	{
		x[i] = Math.log(1 + curve[i] / mean);
		sums[i + 1] = sums[i] + x[i];
	}
	/* 2. minus the mean around each frame */
	for (let i = 0; i < n; i++)
	{
		const a = Math.max(0, i - TEMPO_TUNE.local);
		const b = Math.min(n, i + TEMPO_TUNE.local + 1);

		x[i] = Math.max(0, x[i] - (sums[b] - sums[a]) / (b - a));
	}
	return x;
}

/* the autocorrelation of one window up to max_lag; null for silence */
function window_ac(win: Float64Array, max_lag: number): Float64Array | null
{
	const mean = win.reduce((a, b) => a + b, 0) / win.length;
	const x = win.map((v) => v - mean);
	const all = x.reduce((a, b) => a + b * b, 0);
	const ac = new Float64Array(max_lag + 2);

	/* 1. silence repeats nothing */
	if (all < 1)
		return null;
	/* 2. the share of itself the window meets at each lag */
	for (let lag = 10; lag <= max_lag; lag++)
	{
		let s = 0;

		for (let i = 0; i + lag < x.length; i++)
			s += x[i] * x[i + lag];
		ac[lag] = s / all;
	}
	return ac;
}

function read_at(a: Float64Array, x: number): number
{
	const i = Math.floor(x);

	return a[i] + (a[i + 1] - a[i]) * (x - i);
}

/* The best whole BPM, or 0 when nothing repeats, and every BPM's votes from
 * BPM_MIN up. The beat, two beats and half
 * a beat must agree: a cross-rhythm has nothing at half its spacing. */
function voted_bpm(
	y: Float64Array, fps: number): { best: number; votes: Float64Array }
{
	const win = Math.floor(TEMPO_TUNE.window_s * fps);
	const max_lag = Math.ceil((120 * fps) / BPM_MIN) + 2;
	const votes = new Float64Array(BPM_MAX - BPM_MIN + 1);
	let best = 0, best_s = 0;

	/* 1. every window votes */
	const step = Math.floor(TEMPO_TUNE.step_s * fps);

	for (let from = 0; from + win <= y.length; from += step)
	{
		const ac = window_ac(y.slice(from, from + win), max_lag);

		for (let i = 0; ac && i < votes.length; i++)
		{
			const lag = (60 * fps) / (BPM_MIN + i);

			votes[i] += Math.max(0, read_at(ac, lag)
				+ 0.5 * read_at(ac, 2 * lag) + 0.5 * read_at(ac, lag / 2));
		}
	}
	/* 2. times how usual the tempo is */
	for (let i = 0; i < votes.length; i++)
	{
		const bpm = BPM_MIN + i;
		const usual = Math.exp(-0.5 * (Math.log2(bpm / 140) / 0.9) ** 2);

		votes[i] *= usual * (COMMON.has(bpm) ? 1.12 : 1);
		if (votes[i] > best_s)
		{
			best_s = votes[i];
			best = bpm;
		}
	}
	return { best, votes };
}

/* the hits folded onto one beat */
function fold(h: t_hits, bpm: number): Float64Array
{
	const n = TEMPO_TUNE.bins, out = new Float64Array(n);
	const per_frame = (n * bpm) / (60 * h.fps);

	for (let i = 0; i < h.at.length; i++)
		out[Math.floor(h.at[i] * per_frame) % n] += h.v[i];
	return out;
}

/* the BPM within `span` of `mid` whose fold is sharpest: a tempo a little off
 * smears the hits over the beat */
function sharpest(h: t_hits, mid: number, span: number, step: number): number
{
	const steps = Math.round(span / step);
	let best = mid, best_s = -1;

	/* 1. every step of the span */
	for (let k = -steps; k <= steps; k++)
	{
		const s = sharpness(h, mid * (1 + k * step));

		if (s > best_s)
		{
			best_s = s;
			best = mid * (1 + k * step);
		}
	}
	return best;
}

function sharpness(h: t_hits, bpm: number): number
{
	return fold(h, bpm).reduce((a, b) => a + b * b, 0);
}

/* the voted BPM made exact, and each piece's own */
function exact_bpm(
	h: t_hits, voted: number): { bpm: number; pieces: number[] }
{
	const found: number[] = [];

	/* 1. in pieces: a pause or a tempo change moves the beat, and must not
	 * smear the search. Their median */
	const piece = Math.floor(TEMPO_TUNE.piece_s * h.fps);

	for (let from = 0; from < h.frames; from += piece)
	{
		const a = h.at.findIndex((t) => t >= from);
		const b = h.at.findLastIndex((t) => t < from + piece) + 1;
		const part = { ...h, at: h.at.slice(a, b), v: h.v.slice(a, b) };

		if (a >= 0 && b - a > 100)
			found.push(sharpest(part, voted, TEMPO_TUNE.span, 0.0005));
	}
	const mid = found.sort((a, b) => a - b)[found.length >> 1] ?? voted;
	/* 2. over the whole song, in steps of a twentieth of a beat at its end */
	const beats = Math.max(1, (h.frames / h.fps) * (mid / 60));
	const step = Math.min(0.0005, Math.max(0.00002, 0.05 / beats));
	const best = sharpest(h, mid, 0.0015, step);
	/* 3. a whole number when it fits as well */
	const whole = Math.round(best);
	const near = Math.abs(whole / best - 1) < 0.002;

	if (near && sharpness(h, whole) >= TEMPO_TUNE.whole * sharpness(h, best))
		return { bpm: whole, pieces: found };
	return { bpm: Math.round(best * 1000) / 1000, pieces: found };
}

/* the place of the beat that is hit hardest, s after the song's start */
function hardest(h: t_hits, bpm: number): number
{
	const n = TEMPO_TUNE.bins, beat_s = 60 / bpm;
	const hard = fold({ ...h, v: h.v.map((x) => x * x) }, bpm);
	const near = (at: number, reach: number): number[] =>
		Array.from({ length: 2 * reach + 1 },
			(_, i) => hard[(at + i - reach + n) % n]);
	const total = (a: number[]): number => a.reduce((x, y) => x + y, 0);
	let best = 0;

	/* 1. the bin with the most around it, then the middle of that */
	for (let b = 1; b < n; b++)
	{
		if (total(near(b, 2)) > total(near(best, 2)))
			best = b;
	}
	const around = near(best, 3);
	const off = total(around.map((w, i) => w * (i - 3))) / total(around);
	const phase_s = ((best + 0.5 + off) / n) * beat_s;

	return phase_s;
}

/* a curve's frames with something in them, and how much */
function hits_of(y: Float64Array, fps: number): t_hits
{
	const h: t_hits = { at: [], v: [], fps, frames: y.length };

	y.forEach((v, t) =>
	{
		if (v > 0)
		{
			h.at.push(t);
			h.v.push(v);
		}
	});
	return h;
}

/* a curve folded onto the beat, with bin 0 centred on phase_s */
function fold_from(curve: Float32Array, fps: number,
	at: { bpm: number; phase_s: number }): Float64Array
{
	const h = hits_of(detrend(curve), fps), beat = (60 * fps) / at.bpm;
	const first = at.phase_s * fps - beat / TEMPO_TUNE.bins / 2;

	return fold({ ...h, at: h.at.map((t) => t - first + beat) }, at.bpm);
}

/* the frame the sound starts at: the first hit that is something next to the
 * song's strong ones. Silence in a file is often a faint noise */
function sound_start(curve: Float32Array): number
{
	const strong = Float32Array.from(curve).sort()[
		Math.floor(curve.length * STRONG_AT)];

	return Math.max(0, curve.findIndex((v) => v > START_SHARE * strong));
}

export type t_found =
{ bpm: number; beat_s: number; sure: Omit<t_tempo_sure, "bar"> };

/* null when nothing repeats */
export function tempo_find(o: t_onsets): t_found | null
{
	/* 1. the exact tempo */
	const y = detrend(o.curve), { best, votes } = voted_bpm(y, o.fps);

	if (best === 0)
		return null;
	const h = hits_of(y, o.fps), { bpm, pieces } = exact_bpm(h, best);
	const beat_s = 60 / bpm;
	/* 2. the hardest hit place is the beat, or half a beat off it */
	const hard_s = hardest(h, bpm);
	const lean = tempo_lean(o.bands.map(
		(band) => fold_from(band, o.fps, { bpm, phase_s: hard_s })));
	const phase_s = hard_s + (lean < 0 ? beat_s / 2 : 0);
	/* 3. the first beat of the sound, at most a quarter beat before it */
	const start_s = sound_start(o.curve) / o.fps;
	const first = Math.ceil((start_s - phase_s) / beat_s - 0.25);
	const { sure, doubt } = tempo_bpm_sure({
		bpm, pieces, fold: fold(h, bpm),
		vote: (whole) => votes[whole - BPM_MIN] ?? 0,
	});

	return {
		bpm, beat_s: TEMPO_TUNE.lag_s + phase_s + first * beat_s,
		sure: { bpm: sure, beat: tempo_beat_sure(lean), doubt },
	};
}
