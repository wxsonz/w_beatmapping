// A Fourier transform of a power of two, for whoever listens to the song.

export type t_fft =
{
	size: number;
	cos: Float64Array;
	sin: Float64Array;
	/* where each sample goes before fft_run() */
	rev: Uint16Array;
};

export function fft_tables(size: number): t_fft
{
	const bits = Math.log2(size);
	const t = {
		size, cos: new Float64Array(size / 2),
		sin: new Float64Array(size / 2), rev: new Uint16Array(size),
	};

	/* 1. the turns, then every index with its bits reversed */
	for (let i = 0; i < size / 2; i++)
	{
		t.cos[i] = Math.cos((2 * Math.PI * i) / size);
		t.sin[i] = -Math.sin((2 * Math.PI * i) / size);
	}
	for (let i = 1; i < size; i++)
		t.rev[i] = (t.rev[i >> 1] >> 1) | ((i & 1) << (bits - 1));
	return t;
}

/* radix 2, in place; the input is already in bit-reversed order */
export function fft_run(t: t_fft, re: Float64Array, im: Float64Array): void
{
	/* 1. pairs, then fours, eights, ... each from the two halves before */
	for (let half = 1; half < t.size; half *= 2)
	{
		const step = t.size / 2 / half;

		for (let from = 0; from < t.size; from += 2 * half)
		{
			for (let k = 0; k < half; k++)
			{
				const a = from + k, b = a + half;
				const c = t.cos[k * step], s = t.sin[k * step];
				const x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;

				re[b] = re[a] - x;
				im[b] = im[a] - y;
				re[a] += x;
				im[a] += y;
			}
		}
	}
}
