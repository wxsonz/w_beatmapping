import assert from "node:assert/strict";
import { test } from "node:test";
import { fft_run, fft_tables } from "../../../core/fft/index.ts";

test("B1 a tone is in its own bin", () =>
{
	const t = fft_tables(64);
	const re = new Float64Array(64), im = new Float64Array(64);

	for (let k = 0; k < 64; k++)
		re[t.rev[k]] = Math.cos((2 * Math.PI * 5 * k) / 64);
	fft_run(t, re, im);
	re.forEach((v, k) =>
		assert.ok(Math.abs(Math.hypot(v, im[k])
			- (k === 5 || k === 59 ? 32 : 0)) < 1e-9, `bin ${k}`));
});
