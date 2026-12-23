// A made-up song whose hats, between the beats, are louder than its drum.

export type t_hat_song =
	{ bpm: number; first_s: number; rate: number; secs: number };

export function hat_song(c: t_hat_song): Float32Array
{
	const out = new Float32Array(Math.round(c.secs * c.rate));
	const beat = (60 * c.rate) / c.bpm;
	/* 1. a tone that dies away */
	const add = (at: number, hz: number, much: number, gone_s: number): void =>
	{
		for (let i = 0; i < gone_s * 5 * c.rate && at + i < out.length; i++)
			out[at + i] += much * Math.exp(-i / c.rate / gone_s)
				* Math.sin((2 * Math.PI * hz * i) / c.rate);
	};

	/* 2. a drum on the beat: a thump, its body, its snap; then the hat */
	for (let at = c.first_s * c.rate; at < out.length; at += beat)
	{
		add(Math.round(at), 90, 0.2, 0.03);
		add(Math.round(at), 420, 0.1, 0.02);
		add(Math.round(at), 1900, 0.06, 0.01);
		add(Math.round(at + beat / 2), 9000, 0.6, 0.012);
	}
	return out;
}
