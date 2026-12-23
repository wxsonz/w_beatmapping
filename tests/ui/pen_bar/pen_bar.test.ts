import assert from "node:assert/strict";
import { test } from "node:test";
import { pen_bar_roll, pen_bar_snap } from "../../../ui/pen_bar/index.ts";

test("B1 grids a beat divides into, typed or rolled", () =>
{
	assert.deepEqual([5, 7, 9, 48, 11, 0, 49, NaN].map(
		(n) => pen_bar_snap(n, 4)), [5, 7, 9, 48, 4, 4, 4, 4]);
	assert.deepEqual([pen_bar_roll(4, 1), pen_bar_roll(4, -1),
		pen_bar_roll(5, 1), pen_bar_roll(1, -1), pen_bar_roll(48, 9)],
	[6, 3, 6, 1, 48]);
});
