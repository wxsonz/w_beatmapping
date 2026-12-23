// The onset curve: how much louder the spectrum got, 100 times a second.
// At 44100 Hz the same numbers as TaikoAudio::flux() of the drum game.

import { fft_run, fft_tables } from "../fft/index.ts";

/* the window: the power of two nearest this, 1024 samples at 44100 Hz. The
 * same time at every rate, or a beat would read later at one than another */
const WINDOW_S = 0.0232;
const FRAMES_PER_S = 100;
/* the bands' upper ends, Hz: kick, body, snare and voice. Hats are above */
const BAND_HZ = [200, 900, 5000];
/* the lowest bins hold DC and rumble */
const SKIP_BINS = 2;

export type t_onsets =
{
	readonly curve: Float32Array;
	/* the same for the parts of the spectrum that tell a beat from an
	 * off-beat, each on its own */
	readonly bands: readonly Float32Array[];
	/* frames a second: not exactly 100, the hop is whole samples */
	readonly fps: number;
};

export function tempo_onsets(mono: Float32Array, rate: number): t_onsets
{
	const hop = Math.max(1, Math.floor(rate / FRAMES_PER_S));
	const curve = new Float32Array(Math.ceil(mono.length / hop));
	const bands = BAND_HZ.map(() => new Float32Array(curve.length));
	const size = 2 ** Math.round(Math.log2(rate * WINDOW_S));
	const tables = fft_tables(size);
	const re = new Float64Array(size), im = new Float64Array(size);
	const before = new Float64Array(size / 2 + 1);
	const band_of = re.map((_, k) =>
		BAND_HZ.findIndex((hz) => (k * rate) / size < hz));
	const hann = re.map((_, k) =>
		0.5 - 0.5 * Math.cos((2 * Math.PI * k) / size));

	for (let t = 0; t < curve.length; t++)
	{
		/* 1. the frame under a Hann window, silence past the end */
		for (let k = 0; k < size; k++)
			re[tables.rev[k]] = (mono[t * hop + k] ?? 0) * hann[k];
		im.fill(0);
		fft_run(tables, re, im);
		/* 2. what every bin gained since the frame before */
		let gained = 0;

		for (let k = 1; k <= size / 2; k++)
		{
			const m = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
			const gain = t > 0 ? Math.max(0, m - before[k]) : 0;

			if (k >= SKIP_BINS)
				gained += gain;
			if (band_of[k] >= 0)
				bands[band_of[k]][t] += gain;
			before[k] = m;
		}
		curve[t] = gained;
	}
	return { curve, bands, fps: rate / hop };
}
