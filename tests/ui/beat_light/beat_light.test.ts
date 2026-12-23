import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	beat_light_bar, beat_light_create,
} from "../../../ui/beat_light/index.ts";

test("B1 brightest on the beats, most on the first, in order", () =>
{
	const bar = beat_light_bar(120);
	const lit = bar.filter(({ light }) => light > 0);

	assert.deepEqual(lit.map(({ offset }) => offset), [0, 0.25, 0.5, 0.75, 1]);
	assert.ok(lit[0].light > lit[1].light);
	assert.ok(bar.every((s, i) => i === 0 || s.offset > bar[i - 1].offset));
});

test("B2 never more than 3 flashes a second", () =>
{
	for (const bpm of [60, 145, 180, 181, 260, 360, 361, 700])
	{
		const flashes = beat_light_bar(bpm)
			.filter(({ light, offset }) => light > 0 && offset < 1).length;

		assert.ok(flashes / (240 / bpm) <= 3, `${flashes} at ${bpm}`);
	}
});

test("B3 B4 it is held to the song, and still when asked", () =>
{
	const made: { currentTime: number; is_on: boolean }[] = [];
	const element = { animate: () =>
	{
		const one = { currentTime: 0, is_on: true,
			cancel: () => { one.is_on = false; } };

		made.push(one);
		return one;
	} } as unknown as Element;
	const shining = [{ element, look: () => ({}) }];
	const light = beat_light_create(shining, () => false);

	/* a bar of 120 BPM is 2000 ms; 10 ms off is left alone, 500 is not */
	light.start(120);
	made[0].currentTime = 2010;
	light.follow(7);
	assert.equal(made[0].currentTime, 2010);
	light.follow(-0.75);
	assert.equal(made[0].currentTime, 500);
	light.stop();
	assert.equal(made[0].is_on, false);
	beat_light_create(shining, () => true).start(120);
	assert.equal(made.length, 1);
});
