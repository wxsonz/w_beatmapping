import assert from "node:assert/strict";
import { test } from "node:test";
import { peaks_build, peaks_range } from "../../../core/peaks/index.ts";

/* a wave with no two stretches alike */
const MONO = Float32Array.from({ length: 5001 },
	(_, i) => Math.sin(i * i * 0.001) * (i / 5001));

function slow(from: number, to: number): [number, number]
{
	const part = MONO.subarray(Math.max(0, from), to);

	return [Math.min(...part), Math.max(...part)];
}

test("B1 a short stretch is exact", () =>
{
	const p = peaks_build(MONO);

	for (const [a, b] of [[0, 1], [10, 73], [4990, 5001], [31, 33]])
		assert.deepEqual(peaks_range(p, a, b), slow(a, b));
});

test("B2 a long stretch misses nothing and stays near", () =>
{
	const p = peaks_build(MONO);

	for (const [a, b] of [[0, 5001], [100, 900], [1234, 4321], [4000, 5001]])
	{
		const got = peaks_range(p, a, b), half = (b - a) / 2;
		const inner = slow(a, b), outer = slow(a - half, b + half);

		assert.ok(got && got[0] <= inner[0] && got[1] >= inner[1]);
		assert.ok(got[0] >= outer[0] && got[1] <= outer[1]);
	}
});

test("B3 outside the song there is nothing", () =>
{
	const p = peaks_build(MONO);

	assert.equal(peaks_range(p, -50, -10), null);
	assert.equal(peaks_range(p, 5001, 6000), null);
	assert.equal(peaks_range(peaks_build(new Float32Array(0)), 0, 9), null);
});

test("B4 the loudest sample, and few pairs at the top", () =>
{
	const p = peaks_build(MONO);

	assert.equal(p.loudest, Math.max(-slow(0, 5001)[0], slow(0, 5001)[1]));
	assert.equal(p.levels[p.levels.length - 1].lo.length, 1);
});
