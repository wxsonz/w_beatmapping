// A made-up song: a click on every beat, softer ones halfway, a little noise.

export type t_click_song =
	{ bpm: number; first_s: number; rate: number; secs: number };

export function click_song(c: t_click_song): Float32Array
{
	const out = new Float32Array(Math.round(c.secs * c.rate));
	const half = (30 * c.rate) / c.bpm;
	let seed = 7;

	/* 1. noise from a fixed seed, once the song has started */
	for (let i = Math.round(c.first_s * c.rate); i < out.length; i++)
	{
		seed = (seed * 48271) % 2147483647;
		out[i] = (seed / 2147483647 - 0.5) * 0.004;
	}
	/* 2. the clicks: 1500 Hz, gone after 30 ms */
	for (let k = 0; c.first_s * c.rate + k * half < out.length; k++)
	{
		const at = Math.round(c.first_s * c.rate + k * half);

		for (let i = 0; i < 0.03 * c.rate && at + i < out.length; i++)
			out[at + i] += (k % 2 ? 0.25 : 0.8) * Math.exp(-i / c.rate / 0.006)
				* Math.sin((2 * Math.PI * 1500 * i) / c.rate);
	}
	return out;
}
