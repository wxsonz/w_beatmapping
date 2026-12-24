import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	timing_bar_of, timing_bar_tick, timing_beat_at, timing_beat_from,
	timing_clean, timing_clicks, timing_places, timing_set_meter,
	timing_set_tempo,
	timing_tick_at, timing_tick_of,
} from "../../../core/timing/index.ts";
import { BEAT_TICKS } from "../../../shared/index.ts";

test("B1 the offset is whole samples, the BPM in range", () =>
{
	assert.deepEqual(timing_clean(12.6, 120), { offset: 13, bpm: 120 });
	assert.equal(timing_clean(0, 5000)?.bpm, 1000);
	assert.equal(timing_clean(0, 0)?.bpm, 10);
	assert.equal(timing_clean(-500, 99.5)?.offset, -500);
});

test("B2 no number, no timing", () =>
{
	assert.equal(timing_clean(Number.NaN, 120), null);
	assert.equal(timing_clean(0, Infinity), null);
});

test("B3 beats are counted, not added up", () =>
{
	const t = { offset: 100, bpm: 120 };

	assert.equal(timing_beat_at(t, 44100, 10000), 100 + 10000 * 22050);
});

test("B4 the next beat, from bar 1 on", () =>
{
	const t = { offset: 1000, bpm: 60 };

	assert.equal(timing_beat_from(t, 48000, -9999), 0);
	assert.equal(timing_beat_from(t, 48000, 49000), 1);
	assert.equal(timing_beat_from(t, 48000, 49001), 2);
});

const TURNS = {
	offset: 1000, bpm: 120,
	tempos: [{ tick: 8 * BEAT_TICKS, bpm: 60 },
		{ tick: 12 * BEAT_TICKS, bpm: 240 }],
	meters: [{ bar: 1, num: 3, den: 4 }, { bar: 3, num: 7, den: 8 }],
};

test("B5 tempo changes: samples and ticks go both ways", () =>
{
	/* 120 BPM at 1000 Hz is 500 a beat, 60 is 1000, 240 is 250 */
	const at = (beat: number): number =>
		timing_tick_at(TURNS, 1000, beat * BEAT_TICKS);

	assert.deepEqual([0, 8, 10, 12, 16].map(at),
		[1000, 5000, 7000, 9000, 10000]);
	for (const beat of [-2, 0, 3.3, 8, 11.9, 12, 40])
		assert.ok(Math.abs(timing_tick_of(TURNS, 1000, at(beat))
			- beat * BEAT_TICKS) < 1e-6);
});

test("B6 meters: bars and ticks go both ways, clicks count them", () =>
{
	const beats = [0, 1, 2, 3, 4].map((bar) =>
		timing_bar_tick(TURNS, bar) / BEAT_TICKS);

	assert.deepEqual(beats, [0, 4, 7, 10, 13.5]);
	for (const bar of [-1, 0, 0.5, 1, 2.9, 3, 3.5, 9])
		assert.ok(Math.abs(timing_bar_of(TURNS,
			timing_bar_tick(TURNS, bar)) - bar) < 1e-9);
	const clicks = timing_clicks(TURNS, 1000, 0, 9001);

	assert.deepEqual(clicks.map((c) => Number(c.is_bar)).join(""),
		"100010010010000");
	assert.equal(clicks[4].at, 3000);
});

test("B7 changes are set, replaced and taken away, always in order", () =>
{
	const two = timing_set_tempo(timing_set_tempo(
		{ offset: 0, bpm: 100 }, 900, 150), 300, 5);

	assert.deepEqual(two.tempos, [{ tick: 300, bpm: 10 },
		{ tick: 900, bpm: 150 }]);
	assert.deepEqual(timing_set_tempo(two, 300, null).tempos,
		[{ tick: 900, bpm: 150 }]);
	assert.equal(timing_set_tempo(two, 0, 88).bpm, 88);
	const odd = timing_set_meter({ offset: 0, bpm: 100 }, 2,
		{ num: 99, den: 8 });

	assert.deepEqual(odd.meters, [{ bar: 2, num: 32, den: 8 }]);
	assert.deepEqual(timing_set_meter(odd, 2, null).meters, []);
});

test("B8 the same place in every beat, or once in every bar", () =>
{
	/* bars of 4, 3, 3 and 3.5 beats */
	const at = (beat: number, every: number, to = 13.5): number[] =>
		timing_places(TURNS, beat * BEAT_TICKS, every * BEAT_TICKS,
			{ from: 0, to: to * BEAT_TICKS }).map((n) => n / BEAT_TICKS);

	assert.deepEqual(at(5.5, 1, 7), [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5]);
	assert.deepEqual(at(4, 2), [0, 2, 4, 6, 7, 9, 10, 12]);
	/* the fourth beat: only bars that have one */
	assert.deepEqual(at(3, 0), [3, 13]);
	assert.deepEqual(timing_places(TURNS, 0, BEAT_TICKS,
		{ from: 5 * BEAT_TICKS, to: 8 * BEAT_TICKS })
		.map((n) => n / BEAT_TICKS), [5, 6, 7]);
});
