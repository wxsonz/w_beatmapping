import assert from "node:assert/strict";
import { test } from "node:test";
import { FACE_S, track_face } from "../../../ui/track/track_face.ts";

const SIZE = { w: 1500, h: 560 };

function middle(at_s: number, is_still: boolean): number
{
	const xs = track_face(SIZE, at_s, is_still)!.parts
		.flatMap(({ at }) => at.map(([x]) => x));

	return (Math.min(...xs) + Math.max(...xs)) / 2 - SIZE.w / 2;
}

test("B14 a face that shakes its head, and goes", () =>
{
	const seen = Array.from({ length: 40 },
		(_, i) => middle(0.02 + i * 0.045, false));

	assert.ok(Math.min(...seen) < -25 && Math.max(...seen) > 25,
		String(seen));
	assert.ok(Math.abs(middle(1, true)) < 20);
	assert.equal(track_face(SIZE, FACE_S, false), null);
});
