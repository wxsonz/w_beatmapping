// The highest and lowest sample of any stretch of a song, fast at every zoom:
// min/max pairs over 32 samples, then 64, 128, ... up to the whole song.

/* samples in one pair of the first level */
const BASE = 32;

type t_level = { span: number; lo: Float32Array; hi: Float32Array };

export type t_peaks =
{
	readonly mono: Float32Array;
	readonly levels: readonly t_level[];
	/* the loudest sample, for the drawing's scale */
	readonly loudest: number;
};

function peaks_first(mono: Float32Array): t_level
{
	const n = Math.ceil(mono.length / BASE);
	const out = {
		span: BASE, lo: new Float32Array(n), hi: new Float32Array(n),
	};

	/* 1. each pair from its own samples */
	for (let i = 0; i < n; i++)
	{
		let lo = Infinity, hi = -Infinity;

		for (const v of mono.subarray(i * BASE, (i + 1) * BASE))
		{
			lo = Math.min(lo, v);
			hi = Math.max(hi, v);
		}
		out.lo[i] = lo;
		out.hi[i] = hi;
	}
	return out;
}

function peaks_above(below: t_level): t_level
{
	const n = Math.ceil(below.lo.length / 2);
	const out = {
		span: below.span * 2,
		lo: new Float32Array(n), hi: new Float32Array(n),
	};

	/* 1. each pair from two below; an odd last one stands alone */
	for (let i = 0; i < n; i++)
	{
		const b = Math.min(2 * i + 1, below.lo.length - 1);

		out.lo[i] = Math.min(below.lo[2 * i], below.lo[b]);
		out.hi[i] = Math.max(below.hi[2 * i], below.hi[b]);
	}
	return out;
}

export function peaks_build(mono: Float32Array): t_peaks
{
	const levels: t_level[] = [];
	let loudest = 0;

	/* 1. each level from the one below, until one pair holds the song */
	if (mono.length > 0)
		levels.push(peaks_first(mono));
	while (levels.length > 0 && levels[levels.length - 1].lo.length > 1)
		levels.push(peaks_above(levels[levels.length - 1]));
	/* 2. that pair has the loudest sample */
	if (levels.length > 0)
	{
		const top = levels[levels.length - 1];

		loudest = Math.max(-top.lo[0], top.hi[0]);
	}
	return { mono, levels, loudest };
}

/* [lowest, highest] over the samples from..to (`to` not included), or null
 * outside the song. A stretch over 64 samples may reach up to half its own
 * length past either end: less than a pixel when a pixel is what is asked */
export function peaks_range(
	p: t_peaks, from: number, to: number): [number, number] | null
{
	/* 1. the part inside the song */
	const a = Math.max(0, Math.floor(from));
	const b = Math.min(p.mono.length, Math.max(a + 1, Math.ceil(to)));
	let lo = Infinity, hi = -Infinity;

	if (a >= b || to <= 0)
		return null;
	/* 2. the biggest pairs at most half as long; the samples when none is.
	 * This is asked for every px of a wave, so the level is worked out and
	 * not looked for: each is twice the one before */
	const nth = 31 - Math.clz32((b - a) / (2 * BASE));
	const level = nth < 0 ? undefined
		: p.levels[Math.min(nth, p.levels.length - 1)];
	const span = level?.span ?? 1;
	const lows = level?.lo ?? p.mono, highs = level?.hi ?? p.mono;

	for (let i = Math.floor(a / span); i * span < b; i++)
	{
		if (lows[i] < lo)
			lo = lows[i];
		if (highs[i] > hi)
			hi = highs[i];
	}
	return [lo, hi];
}
