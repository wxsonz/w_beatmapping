import assert from "node:assert/strict";
import { test } from "node:test";
import { mark_level } from "../../../ui/timing_bar/timing_bar_mark.ts";

test("B8 sure from 90%, likely from 70%, unsure below", () =>
{
	assert.deepEqual([0, 0.69, 0.7, 0.89, 0.9, 1].map(mark_level),
		["unsure", "unsure", "likely", "likely", "sure", "sure"]);
});
