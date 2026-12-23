import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	track_grid_kind, track_grid_step, track_grid_strength,
} from "../../../ui/track/track_grid.ts";

test("B10 a beat is a beat, a bar, or as many bars as it starts", () =>
{
	assert.deepEqual([1, 2, 4, 8, 12, 16, 32, 96].map(track_grid_kind),
		[1, 1, 4, 8, 4, 16, 32, 32]);
});

test("B10 at every zoom, few lines, and none that pops in", () =>
{
	/* the strength of all lines in 1000 px, from 0.05 to 2000 px a beat */
	let before = 0;

	for (let px = 0.05; px < 2000; px *= 1.02)
	{
		let sum = 0;

		for (let kind = 1; kind < 1e6; kind = kind === 1 ? 4 : kind * 2)
			sum += (1000 / (kind * px)) * track_grid_strength(kind, px).line;
		assert.ok(sum < 22, `${sum} lines' worth at ${px} px a beat`);
		assert.ok(px < 0.06 || Math.abs(sum - before) < 1.2,
			`from ${before} to ${sum} at ${px}`);
		before = sum;
	}
});

test("B10 the step skips only what is not drawn", () =>
{
	for (const px of [0.2, 3, 11.5, 30, 400])
	{
		const step = track_grid_step(px);

		assert.ok(track_grid_strength(step, px).line > 0);
		if (step > 1)
			assert.equal(
				track_grid_strength(step === 4 ? 1 : step / 2, px).line, 0);
	}
});
