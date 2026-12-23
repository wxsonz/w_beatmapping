// Where beats fall, and which timing may be set.
import { BEAT_TICKS, BPM_HI, BPM_LO } from "../../shared/index.ts";
import type { t_timing } from "../../shared/index.ts";

/* the timing as it may be stored: whole samples, a tempo in range; null
 * when a value is not a number at all */
export function timing_clean(offset: number, bpm: number): t_timing | null
{
	if (!Number.isFinite(offset) || !Number.isFinite(bpm))
		return null;
	return {
		offset: Math.round(offset),
		bpm: Math.min(BPM_HI, Math.max(BPM_LO, bpm)),
	};
}

/* samples in one beat (not whole: nothing accumulates it) */
export function timing_beat_len(t: t_timing, rate: number): number
{
	return (60 * rate) / t.bpm;
}

/* the sample beat `n` falls on; beat 0 is bar 1's first */
export function timing_beat_at(t: t_timing, rate: number, n: number): number
{
	return t.offset + n * timing_beat_len(t, rate);
}

/* the first beat at or after a sample, never before bar 1 */
export function timing_beat_from(
	t: t_timing, rate: number, sample: number): number
{
	const n = (sample - t.offset) / timing_beat_len(t, rate);

	return Math.max(0, Math.ceil(n - 1e-9));
}

/* a sample as ticks from bar 1, not whole; and back */
export function timing_tick_of(
	t: t_timing, rate: number, sample: number): number
{
	return ((sample - t.offset) / timing_beat_len(t, rate)) * BEAT_TICKS;
}

export function timing_tick_at(
	t: t_timing, rate: number, tick: number): number
{
	return timing_beat_at(t, rate, tick / BEAT_TICKS);
}
