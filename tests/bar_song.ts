// A made-up song with bars: a chord and a bass note that change with each, a
// kick and a snare. It may start inside a bar, and change its chords early.

export type t_bar_song =
{
	readonly bpm: number;
	/* where its first beat is, and how many beats before bar 1 that is */
	readonly first_s: number;
	readonly pickup: number;
	readonly rate: number;
	readonly secs: number;
	/* beats a chord comes before its bar */
	readonly early: number;
};

/* semitones over the bass, and the bass of each bar */
const CHORD = [12, 16, 19];
const ROOTS = [110, 87.31, 130.81, 98];

export function bar_song(c: t_bar_song): Float32Array
{
	const out = new Float32Array(Math.round(c.secs * c.rate));
	const beat = (60 * c.rate) / c.bpm, first = c.first_s * c.rate;
	const bar_one = first + c.pickup * beat;

	/* 1. the bass and the chord that sound at each sample */
	for (let i = Math.round(first); i < out.length; i++)
	{
		const bar = Math.floor((i - bar_one) / beat / 4 + c.early / 4);
		const root = ROOTS[((bar % 4) + 4) % 4], t = i / c.rate;

		out[i] = 0.12 * Math.sin(2 * Math.PI * root * t);
		for (const step of CHORD)
			out[i] += 0.05 * Math.sin(
				2 * Math.PI * root * 2 ** (step / 12) * t);
	}
	/* 2. the kick on 1 and 3, the snare on 2 and 4 */
	for (let k = 0; first + k * beat < out.length; k++)
	{
		const hz = (k - c.pickup) % 2 === 0 ? 60 : 1900;
		const at = Math.round(first + k * beat);

		for (let i = 0; i < 0.1 * c.rate && at + i < out.length; i++)
			out[at + i] += 0.5 * Math.exp(-i / c.rate / 0.02)
				* Math.sin((2 * Math.PI * hz * i) / c.rate);
	}
	return out;
}
