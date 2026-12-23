import assert from "node:assert/strict";
import { test } from "node:test";
import { track_dots_strength } from "../../../ui/track/track_samples.ts";

test("B12 dots come in with the room between samples", () =>
{
	const at = [1, 4, 6, 9, 13, 20].map((px) => track_dots_strength(1 / px));

	assert.deepEqual([at[0], at[1], at[4], at[5]], [0, 0, 1, 1]);
	assert.ok(0 < at[2] && at[2] < at[3] && at[3] < 1);
});
