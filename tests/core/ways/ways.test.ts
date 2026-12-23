import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	WAYS, ways_button, ways_fits, ways_flip, ways_parse, ways_points,
	ways_simple, ways_turn, ways_wait,
} from "../../../core/ways/index.ts";
import { BEAT_TICKS } from "../../../shared/index.ts";

test("B1 every sign, chains, and nonsense", () =>
{
	assert.deepEqual(ways_parse("pp4V35-2"), [
		{ sign: "pp", by: null, to: 3 }, { sign: "V", by: 2, to: 4 },
		{ sign: "-", by: null, to: 1 }]);
	for (const bad of ["", "-9", "x4", "-4k", "V3"])
		assert.equal(ways_parse(bad), null, bad);
});

test("B2 from its button to the last, never far outside", () =>
{
	const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

	for (const { sign } of WAYS)
		for (let lane = 0; lane < 8; lane++)
		{
			const to = (lane + 4) % 8;
			const shape = sign === "V" ? `V${((lane + 2) % 8) + 1}${to + 1}`
				: `${sign}${to + 1}`;
			const [way] = ways_points(lane, shape);
			const a = ways_button(lane), b = ways_button(to);
			const end = way[way.length - 1];

			assert.ok(near(way[0].x, a.x) && near(way[0].y, a.y), shape);
			assert.ok(near(end.x, b.x) && near(end.y, b.y), shape);
			assert.ok(way.every((p) => Math.hypot(p.x, p.y) < 1.01), shape);
		}
	assert.equal(ways_points(0, "w5").length, 3);
	/* > goes right at the top, left at the bottom */
	assert.ok(ways_points(0, ">3")[0].length < ways_points(4, ">7")[0].length);
});

test("B3 the simple way always fits", () =>
{
	for (let lane = 0; lane < 8; lane++)
		for (let to = 0; to < 8; to++)
			assert.ok(ways_fits(lane, ways_simple(lane, to)),
				`${lane} ${ways_simple(lane, to)}`);
	assert.equal(ways_fits(0, "-2"), false);
	assert.equal(ways_fits(0, "w4"), false);
});

test("B4 turned with its button it is the same way; flipped twice too", () =>
{
	for (const shape of ["-4", ">3", "<5", "^3", "v4", "p2", "qq7", "s5",
		"V35", "w5", "-4q7-2"])
	{
		const from = ways_points(0, shape)[0];
		const there = ways_points(3, ways_turn(0, shape, 3))[0];
		const angle = (3 * Math.PI) / 4;

		assert.equal(there.length, from.length, shape);
		for (const [i, { x, y }] of from.entries())
			assert.ok(Math.hypot(
				x * Math.cos(angle) - y * Math.sin(angle) - there[i].x,
				x * Math.sin(angle) + y * Math.cos(angle) - there[i].y)
				< 1e-6, `${shape} at ${i}`);
		assert.equal(ways_flip(ways_flip(shape)), shape);
	}
});

test("a star waits a beat, less when it is short, or as it says", () =>
{
	const wait = (to: number, path: { x: number; y: number;
		tick: number }[] = []): number => ways_wait({ at: 0, to, path });

	assert.equal(wait(4 * BEAT_TICKS), BEAT_TICKS);
	assert.equal(wait(BEAT_TICKS), BEAT_TICKS / 2);
	assert.equal(wait(BEAT_TICKS, [{ x: 0, y: 0, tick: 7 }]), 7);
});
