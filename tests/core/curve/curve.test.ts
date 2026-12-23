import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	curve_at, curve_of, curve_speed, curve_x,
} from "../../../core/curve/index.ts";
import { games_note } from "../../../core/games/index.ts";
import type { t_note } from "../../../shared/index.ts";

const slider = (...xy: [number, number][]): t_note => games_note({
	kind: "slider", at: 0, path: xy.map(([x, y]) => ({ x, y, tick: 0 })) });
const near = (a: number, b: number, by = 0.5): void =>
	assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);

test("B1 lines, circles and curves have the lengths they should", () =>
{
	near(curve_of(slider([0, 0], [30, 40])).length, 50);
	/* half a circle of radius 100, and its top */
	const half = curve_of(slider([0, 0], [100, -100], [200, 0]));

	near(half.length, Math.PI * 100);
	near(curve_at(half, half.length / 2).y, -100);
	/* three in a row are a line */
	near(curve_of(slider([0, 0], [50, 0], [90, 0])).length, 90);
	/* a corner: two straight Beziers joined at a double anchor */
	near(curve_of(slider([0, 0], [100, 0], [100, 0], [100, 80])).length, 180);
	/* x = 2ut*50 + 100uu ... : a known quadratic is a parabola */
	const bow = curve_of(
		{ ...slider([0, 0], [50, 100], [100, 0]), shape: "B" });

	near(curve_at(bow, bow.length / 2).y, 50);
	near(bow.length, 147.9);
});

test("B2 past its end it goes on", () =>
{
	const line = curve_of(slider([0, 0], [100, 0]));

	near(curve_at(line, 150).x, 150);
	near(curve_at(line, 25).x, 25);
});

test("B3 cut a little, or another speed", () =>
{
	assert.deepEqual(curve_speed(110, 1, 100), { length: 100, times: 1 });
	assert.deepEqual(curve_speed(300, 1, 100), { length: 300, times: 3 });
	assert.deepEqual(curve_speed(50, 1, 100), { length: 50, times: 0.5 });
});

test("B4 a slam jumps", () =>
{
	const path = [{ x: 0, y: 0, tick: 0 }, { x: 10, y: 0, tick: 10 },
		{ x: 50, y: 0, tick: 10 }, { x: 40, y: 0, tick: 20 }];

	assert.deepEqual([-5, 5, 9, 10, 15, 99].map((t) => curve_x(path, t)),
		[0, 5, 9, 50, 45, 40]);
});
