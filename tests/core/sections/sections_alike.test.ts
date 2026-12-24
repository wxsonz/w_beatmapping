import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	sections_contrast, sections_repeats,
} from "../../../core/sections/sections_alike.ts";

/* bars that are alike when `same` says so */
function alike_of(bars: number,
	same: (a: number, b: number) => boolean): Float64Array[]
{
	return Array.from({ length: bars }, (_, a) =>
		Float64Array.from({ length: bars }, (_, b) => same(a, b) ? 1 : 0));
}

/* the bars with the highest values, in order */
function highest(v: readonly number[], count: number): number[]
{
	return v.map((_, i) => i).sort((a, b) => v[b] - v[a]).slice(0, count)
		.sort((a, b) => a - b);
}

test("B4 a repeat is seen where it begins and ends, both times", () =>
{
	/* bars 5..9 come again as 15..19, each unlike all others */
	const alike = alike_of(26, (a, b) => a === b
		|| (Math.abs(a - b) === 10 && Math.min(a, b) >= 5
			&& Math.min(a, b) < 10));

	assert.deepEqual(highest(sections_repeats(alike), 4), [5, 10, 15, 20]);
});

test("B4 the contrast is highest between two blocks", () =>
{
	const alike = alike_of(20, (a, b) => (a < 7) === (b < 7));

	assert.deepEqual(highest(sections_contrast(alike, 4), 1), [7]);
	assert.equal(sections_contrast(alike, 4)[13], 0);
});
