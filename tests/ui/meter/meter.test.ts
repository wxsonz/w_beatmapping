import assert from "node:assert/strict";
import { test } from "node:test";
import { meter_lit } from "../../../ui/meter/index.ts";

const db = (x: number): number => 10 ** (x / 20);

test("B1 dark when silent, full from -9 dB", () =>
{
	assert.equal(meter_lit(0, 20), 0);
	assert.equal(meter_lit(db(-60), 20), 0);
	assert.equal(meter_lit(db(-8.9), 20), 20);
	assert.equal(meter_lit(1, 20), 20);
});

test("B2 a lamp every 1.5 dB", () =>
{
	for (let i = 1; i <= 20; i++)
		assert.equal(meter_lit(db(-8.9 - 1.5 * i), 20), 20 - i);
});
