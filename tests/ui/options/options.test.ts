import assert from "node:assert/strict";
import { test } from "node:test";
import { options_read } from "../../../ui/options/index.ts";

test("B1 what cannot be read is as usual", () =>
{
	const usual = options_read(null);

	assert.equal(usual.is_calm, false);
	assert.equal(usual.has_hits, true);
	for (const broken of ["", "{", "null", "[]", "7", `{"is_calm":"yes"}`])
		assert.deepEqual(options_read(broken), usual, broken);
	assert.deepEqual(options_read(`{"is_calm":true,"old":1}`),
		{ ...usual, is_calm: true });
});
