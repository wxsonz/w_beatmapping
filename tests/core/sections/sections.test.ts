import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	sections_aim, sections_bars, sections_every, sections_find,
	sections_jump, sections_letters, sections_move, sections_toggle,
} from "../../../core/sections/index.ts";

test("B1 every 8 bars, the last is what is left", () =>
{
	/* 120 BPM at 1000 Hz: a bar is 2000 samples */
	const t = { offset: 500, bpm: 120 };

	assert.equal(sections_bars(t, 1000, 500 + 20 * 2000), 20);
	assert.equal(sections_bars(t, 1000, 501 + 20 * 2000), 21);
	assert.equal(sections_bars(t, 1000, 100), 1);
	assert.deepEqual(sections_every(20, 8), [0, 8, 16]);
	assert.deepEqual(sections_every(16, 8), [0, 8]);
	assert.deepEqual(sections_every(1, 8), [0]);
});

test("B2 a toggle cuts, then joins; bar 1 stays", () =>
{
	assert.deepEqual(sections_toggle([0, 8, 16], 4), [0, 4, 8, 16]);
	assert.deepEqual(sections_toggle([0, 4, 8, 16], 4), [0, 8, 16]);
	assert.deepEqual(sections_toggle([0, 8], 0), [0, 8]);
});

test("B3 a cut stops a bar before its neighbours", () =>
{
	assert.deepEqual(sections_move([0, 8, 16], 1, 5, 20), [0, 5, 16]);
	assert.deepEqual(sections_move([0, 8, 16], 1, 40, 20), [0, 15, 16]);
	assert.deepEqual(sections_move([0, 8, 16], 1, 0, 20), [0, 1, 16]);
	assert.deepEqual(sections_move([0, 8, 16], 2, Infinity, 20), [0, 8, 19]);
	assert.deepEqual(sections_move([0, 8, 16], 0, 3, 20), [0, 8, 16]);
});

/* bars of noise at 120 BPM, each as loud as `loud` says */
function noise_song(loud: readonly number[], rate: number): Float32Array
{
	let seed = 7;

	return Float32Array.from({ length: loud.length * 2 * rate }, (_, i) =>
	{
		seed = (seed * 48271) % 2147483647;
		return (seed / 2147483647 - 0.5) * loud[Math.floor(i / (2 * rate))];
	});
}

test("B4 found: where the song changes, not every 8", () =>
{
	const rate = 22050, timing = { offset: 0, bpm: 120 };
	/* 4 quiet bars, 12 loud, 8 middling, 8 loud */
	const loud = [4, 12, 8, 8].flatMap(
		(n, i) => new Array<number>(n).fill([0.05, 0.9, 0.2, 0.9][i]));
	const cuts = sections_find(
		{ mono: noise_song(loud, rate), rate, timing }, 32).cuts;

	assert.deepEqual([4, 16, 24].filter((bar) => !cuts.includes(bar)), []);
	assert.ok(cuts[0] === 0 && cuts.length <= 5, String(cuts));
	/* a fade and silence after it are no sections of their own */
	const ends = [...loud, 0.02, 0.004, 0, 0];
	const with_end = sections_find(
		{ mono: noise_song(ends, rate), rate, timing }, 36).cuts;

	assert.ok(with_end.every((bar) => bar <= 24), String(with_end));
	const flat = new Float32Array(32 * 2 * rate);

	assert.deepEqual(sections_find({ mono: flat, rate, timing }, 32).cuts,
		[0, 8, 16, 24]);
	assert.deepEqual(sections_find({ mono: flat, rate, timing }, 1).cuts,
		[0]);
});

/* bars at 120 BPM, all as loud: a tune of 8 notes a bar for each letter */
function tune_song(bars: string, rate: number): Float32Array
{
	const slot = rate / 4;

	return Float32Array.from({ length: bars.length * 8 * slot }, (_, i) =>
	{
		const at = Math.floor(i / slot), tune = bars.charCodeAt(at >> 3);
		const hz = 220 * 2 ** (((tune * 5 + (at & 7) * tune) % 12) / 12);

		return 0.5 * Math.sin((2 * Math.PI * hz * i) / rate)
			* Math.exp((-3 * (i % slot)) / slot);
	});
}

test("B4 found: where another tune starts, as loud as the last", () =>
{
	const rate = 22050, timing = { offset: 0, bpm: 120 };
	const bars = "AAAAAAAA" + "CC" + "BBBBBBBB" + "AAAAAAAA" + "DDDDDD";

	const { cuts, alike } = sections_find(
		{ mono: tune_song(bars, rate), rate, timing }, bars.length);

	assert.deepEqual(cuts, [0, 8, 10, 18, 26]);
	/* B10: the tune that comes back has a letter, also when cut elsewhere */
	assert.deepEqual(sections_letters(alike, cuts, 32), ["A", "", "", "A", ""]);
	assert.deepEqual(sections_letters(alike, [0, 4, 8, 18, 22, 26, 29], 32),
		["A", "A", "", "A", "A", "B", "B"]);
	/* a single bar, or a piece of a long one, is like nothing */
	assert.deepEqual(sections_letters(alike, [0, 1, 18, 21], 32),
		["", "", "", ""]);
	assert.deepEqual(sections_letters([], [0, 8], 32), ["", ""]);
});

test("B5 jumps go to the next start, or back past the one just begun", () =>
{
	const cuts = [0, 8, 16];

	assert.deepEqual([-1, 0, 7.9, 8, 20].map((at) =>
		sections_jump(cuts, at, 1)), [0, 8, 8, 16, 16]);
	assert.deepEqual([20, 16.2, 8, 3, 0].map((at) =>
		sections_jump(cuts, at, -1)), [16, 8, 0, 0, 0]);
});

test("B9 what each tool aims at", () =>
{
	const cuts = [0, 8, 16];
	const aim = (tool: "listen" | "cut" | "join", at: number): unknown =>
		sections_aim(tool, cuts, 20, at)?.bar ?? null;

	assert.deepEqual([aim("cut", 4.4), aim("cut", 8.2), aim("cut", 0.3),
		aim("cut", 19.8), aim("listen", 4)], [4, null, null, null, null]);
	assert.deepEqual([aim("join", 1), aim("join", 13), aim("join", 19)],
		[8, 16, 16]);
	assert.equal(sections_aim("join", [0], 20, 4), null);
});
