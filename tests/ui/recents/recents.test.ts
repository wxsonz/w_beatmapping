import assert from "node:assert/strict";
import { test } from "node:test";
import { recents_when } from "../../../ui/recents/index.ts";

test("how long ago, in words", () =>
{
	assert.equal(recents_when(-5), "just now");
	assert.equal(recents_when(59_000), "just now");
	assert.equal(recents_when(60_000), "1 minute ago");
	assert.equal(recents_when(3 * 3_600_000 + 1), "3 hours ago");
	assert.equal(recents_when(86_400_000 * 40), "40 days ago");
});
