import assert from "node:assert/strict";
import { test } from "node:test";
import { sections_roles } from "../../../core/sections/index.ts";
import type { t_heard } from "../../../core/sections/index.ts";

/* bars as full as `full` says, in every sound; none is like another but those
 * 32 bars apart in `again` */
function heard_of(full: readonly number[], again: readonly number[]): t_heard
{
	return {
		sound: Array.from({ length: 6 }, () => [...full]),
		alike: full.map((_, a) => Float64Array.from(full, (_, b) =>
			a === b || (Math.abs(a - b) === 32
				&& again.includes(Math.min(a, b))) ? 1 : 0)),
	};
}

function bars_of(parts: readonly (readonly [number, number])[]): number[]
{
	return parts.flatMap(([bars, full]) => new Array<number>(bars).fill(full));
}

test("B11 a song's form: the full part that comes back is the chorus", () =>
{
	/* 1. thin, usual, full, thin, usual, full again, thin */
	const full = bars_of([[8, -1], [8, 0], [8, 1.2], [8, -1.2], [8, 0],
		[8, 0], [8, 1.2], [4, -1]]);
	const again = [16, 17, 18, 19, 20, 21, 22, 23];
	const cuts = [0, 8, 16, 24, 32, 40, 48, 56];

	assert.deepEqual(sections_roles(heard_of(full, again), cuts, 62),
		["intro", "verse", "chorus", "break", "verse", "verse", "chorus",
			"outro"]);
	/* 2. cut finer: a piece of two bars is a break, an intro has no holes */
	assert.deepEqual(sections_roles(heard_of(full, again),
		[0, 4, 6, 8, 16, 24, 32, 38, 40, 48, 56, 61], 62),
	["intro", "intro", "intro", "verse", "chorus", "break", "verse", "break",
		"verse", "chorus", "outro", "outro"]);
});

test("B11 there is always a chorus, never a tiny one beside it", () =>
{
	const flat = heard_of(bars_of([[32, 0]]), []);
	const roles = sections_roles(flat, [0, 8, 16, 24], 32);

	assert.equal(roles.filter((role) => role === "chorus").length >= 1, true);
	/* one short thin piece is all there is: still the best there is */
	assert.deepEqual(
		sections_roles(heard_of([-2, -2], []), [0], 2), ["chorus"]);
	const spike = heard_of(
		bars_of([[16, 0], [2, 2], [14, 0], [16, 1.5], [4, -1]]), []);

	assert.deepEqual(sections_roles(spike, [0, 8, 16, 18, 32, 48], 52),
		["intro", "verse", "break", "verse", "chorus", "outro"]);
	assert.deepEqual(sections_roles({ alike: [], sound: [] }, [0], 4), []);
});
