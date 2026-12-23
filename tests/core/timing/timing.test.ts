import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	timing_beat_at, timing_beat_from, timing_clean,
} from "../../../core/timing/index.ts";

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
