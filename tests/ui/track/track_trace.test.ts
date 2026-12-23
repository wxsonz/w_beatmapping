import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	TRACE_ROUND_S, TRACE_TAIL_S, track_trace_at, track_trace_notes,
} from "../../../ui/track/track_trace.ts";

type t_at = (u: number) => readonly [number, number];

/* the longest step of a curve over 0..end in n steps */
function longest(at: t_at, end: number, n: number): number
{
	const p = Array.from({ length: n + 1 }, (_, i) => at((i / n) * end));

	return Math.max(...p.slice(1).map(([x, y], i) =>
		Math.hypot(x - p[i][0], y - p[i][1])));
}

test("B7 the notes are one closed stroke", () =>
{
	assert.ok(longest(track_trace_notes, 1, 1000) < 0.02);
	assert.deepEqual(track_trace_notes(0), track_trace_notes(1));
});

test("B7 the dot never jumps, and stays on the screen", () =>
{
	const end = TRACE_ROUND_S * 5;

	assert.ok(longest(track_trace_at, end, 100_000) < 0.05);
	for (let t = 0; t < end; t += 0.001)
		assert.ok(Math.hypot(...track_trace_at(t)) < 1.1);
});

test("B7 dot, notes, dot; and no two rounds alike", () =>
{
	/* the line is all in the middle before the dot leaves it */
	for (const round of [0, 1, 2])
		assert.equal(Math.hypot(
			...track_trace_at(round * TRACE_ROUND_S + TRACE_TAIL_S)), 0);
	const far = (t: number): number =>
		Math.hypot(...track_trace_at(t).map(
			(v, i) => v - track_trace_at(t + TRACE_ROUND_S)[i]));

	assert.ok(far(0.75) > 0.01);
});
