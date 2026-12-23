import assert from "node:assert/strict";
import { test } from "node:test";
import { lane_scale } from "../../../ui/stage/index.ts";

test("B1 the drum game's proportions at any width", () =>
{
	assert.deepEqual(lane_scale(1920, 150), { k: 1, judge: 413, beat: 250 });
	assert.deepEqual(lane_scale(960, 90), { k: 0.5, judge: 206.5, beat: 125 });
	/* too low for its width: the notes still fit */
	assert.equal(lane_scale(1920, 65).k, 0.5);
});
