// Where beats and bars fall, through every change of tempo and meter, and
// which timing may be set. A tick is a part of a beat (BEAT_TICKS), a beat is
// a quarter note.
import { BEAT_TICKS, BPM_HI, BPM_LO } from "../../shared/index.ts";
import type { t_meter, t_tempo, t_timing } from "../../shared/index.ts";

/* a bar with no meter written is 4/4 */
export const METER: t_meter = { bar: 0, num: 4, den: 4 };
export const METER_NUM_MOST = 32;
export const METER_DENS = [2, 4, 8, 16];

/* the timing as it may be stored: whole samples, a tempo in range; null
 * when a value is not a number at all */
export function timing_clean(offset: number, bpm: number): t_timing | null
{
	if (!Number.isFinite(offset) || !Number.isFinite(bpm))
		return null;
	return { offset: Math.round(offset), bpm: timing_bpm(bpm) };
}

function timing_bpm(bpm: number): number
{
	return Math.min(BPM_HI, Math.max(BPM_LO, bpm));
}

/* samples in one beat at the song's first tempo (not whole: nothing
 * accumulates it) */
export function timing_beat_len(t: t_timing, rate: number): number
{
	return (60 * rate) / t.bpm;
}

/* a tick's sample. Each tempo starts exactly where the one before it ends */
export function timing_tick_at(
	t: t_timing, rate: number, tick: number): number
{
	let at = t.offset, from = 0, bpm = t.bpm;

	for (const next of t.tempos ?? [])
	{
		if (next.tick >= tick)
			break;
		at += ((next.tick - from) / BEAT_TICKS) * (60 * rate) / bpm;
		from = next.tick;
		bpm = next.bpm;
	}
	return at + ((tick - from) / BEAT_TICKS) * (60 * rate) / bpm;
}

/* a sample as ticks from bar 1, not whole: the way back */
export function timing_tick_of(
	t: t_timing, rate: number, sample: number): number
{
	let at = t.offset, from = 0, bpm = t.bpm;

	/* 1. on to the last tempo that starts before it */
	for (const next of t.tempos ?? [])
	{
		const end = at + ((next.tick - from) / BEAT_TICKS) * (60 * rate) / bpm;

		if (end >= sample)
			break;
		at = end;
		from = next.tick;
		bpm = next.bpm;
	}
	/* 2. from there on it is one tempo */
	return from + ((sample - at) * bpm / (60 * rate)) * BEAT_TICKS;
}

/* the tempo and the meter in force somewhere */
export function timing_bpm_at(t: t_timing, tick: number): number
{
	return t.tempos?.findLast((one) => one.tick <= tick)?.bpm ?? t.bpm;
}

export function timing_meter_at(t: t_timing, bar: number): t_meter
{
	return t.meters?.findLast((one) => one.bar <= bar) ?? METER;
}

export function timing_meter_ticks(meter: t_meter): number
{
	return (meter.num * 4 * BEAT_TICKS) / meter.den;
}

/* where a bar starts, ticks. `bar` counts from 0 and may be a part of one */
export function timing_bar_tick(t: t_timing, bar: number): number
{
	let tick = 0, from = 0, len = timing_meter_ticks(METER);

	for (const next of t.meters ?? [])
	{
		if (next.bar > bar)
			break;
		tick += (next.bar - from) * len;
		from = next.bar;
		len = timing_meter_ticks(next);
	}
	return tick + (bar - from) * len;
}

/* the way back: 2.5 is the middle of the third bar */
export function timing_bar_of(t: t_timing, tick: number): number
{
	let at = 0, from = 0, len = timing_meter_ticks(METER);

	for (const next of t.meters ?? [])
	{
		const start = at + (next.bar - from) * len;

		if (start > tick)
			break;
		at = start;
		from = next.bar;
		len = timing_meter_ticks(next);
	}
	return from + (tick - at) / len;
}

export function timing_bar_at(t: t_timing, rate: number, bar: number): number
{
	return timing_tick_at(t, rate, timing_bar_tick(t, bar));
}

export function timing_bar_of_sample(
	t: t_timing, rate: number, sample: number): number
{
	return timing_bar_of(t, timing_tick_of(t, rate, sample));
}

/* the sample beat `n` falls on; beat 0 is bar 1's first */
export function timing_beat_at(t: t_timing, rate: number, n: number): number
{
	return timing_tick_at(t, rate, n * BEAT_TICKS);
}

/* the first beat at or after a sample, never before bar 1 */
export function timing_beat_from(
	t: t_timing, rate: number, sample: number): number
{
	const n = timing_tick_of(t, rate, sample) / BEAT_TICKS;

	return Math.max(0, Math.ceil(n - 1e-9));
}

export type t_click = { readonly at: number; readonly is_bar: boolean };

/* a click for each beat of the meter in the samples from..to (`to` not
 * included), from bar 1 on */
export function timing_clicks(t: t_timing, rate: number,
	from: number, to: number): t_click[]
{
	/* 1. from the bar the stretch starts in */
	const out: t_click[] = [];

	for (let bar = Math.max(0, Math.floor(
		timing_bar_of_sample(t, rate, from) - 1e-9)); ; bar++)
	{
		const start = timing_bar_tick(t, bar);
		const { num } = timing_meter_at(t, bar);
		const len = timing_bar_tick(t, bar + 1) - start;

		if (timing_tick_at(t, rate, start) >= to)
			return out;
		/* 2. its beats inside the stretch */
		for (let k = 0; k < num; k++)
		{
			const at = timing_tick_at(t, rate, start + (len * k) / num);

			if (at >= from && at < to)
				out.push({ at, is_bar: k === 0 });
		}
	}
}

/* another tempo from a tick on; null takes the one there away. At bar 1 it is
 * the song's own */
export function timing_set_tempo(
	t: t_timing, tick: number, bpm: number | null): t_timing
{
	if (tick <= 0)
		return bpm === null ? t : { ...t, bpm: timing_bpm(bpm) };
	const others = (t.tempos ?? []).filter((one) => one.tick !== tick);
	const one: t_tempo[] = bpm === null
		? [] : [{ tick: Math.round(tick), bpm: timing_bpm(bpm) }];

	return { ...t, tempos: [...others, ...one]
		.sort((a, b) => a.tick - b.tick) };
}

/* another meter from a bar on; null takes the one there away. What comes
 * after keeps its bar */
export function timing_set_meter(
	t: t_timing, bar: number, meter: Omit<t_meter, "bar"> | null): t_timing
{
	const others = (t.meters ?? []).filter((one) => one.bar !== bar);
	const one = meter && METER_DENS.includes(meter.den)
		? [{ bar, den: meter.den, num: Math.max(1,
			Math.min(METER_NUM_MOST, Math.round(meter.num))) }] : [];

	return { ...t, meters: [...others, ...one].sort((a, b) => a.bar - b.bar) };
}

/* the places like one place: the same part of every `every` ticks of a bar,
 * in each bar that starts in from..to (`to` not included). `every` 0: once a
 * bar */
export function timing_places(t: t_timing, tick: number, every: number,
	room: { readonly from: number; readonly to: number }): number[]
{
	/* 1. how far into its bar, and into its part of it */
	const own = Math.floor(timing_bar_of(t, tick) + 1e-9);
	const into = tick - timing_bar_tick(t, own);
	const first = every > 0 ? into % every : into, out: number[] = [];

	/* 2. the same in all of them */
	for (let bar = Math.max(0, Math.floor(timing_bar_of(t, room.from) + 1e-9));
		timing_bar_tick(t, bar) < room.to; bar++)
	{
		const start = timing_bar_tick(t, bar);
		const end = Math.min(room.to, timing_bar_tick(t, bar + 1));

		for (let at = start + first; at < end; at += every || Infinity)
			if (at >= room.from)
				out.push(at);
	}
	return out;
}

function part_name(part: number): string
{
	const den = [2, 3, 4, 6, 8, 12, 16, 24, 48].find((d) =>
		Math.abs(part * d - Math.round(part * d)) < 1e-6);

	return den ? ` and ${Math.round(part * den)}/${den}` : " and a bit";
}

/* a place in words: "bar 3, beat 2 and 1/4" */
export function timing_name(t: t_timing, tick: number): string
{
	const bar = Math.floor(timing_bar_of(t, tick) + 1e-9);
	const beat = (4 * BEAT_TICKS) / timing_meter_at(t, bar).den;
	const at = (tick - timing_bar_tick(t, bar)) / beat;
	const whole = Math.floor(at + 1e-6), part = at - whole;

	return `bar ${bar + 1}, beat ${whole + 1}${
		part > 1e-6 ? part_name(part) : ""}`;
}
