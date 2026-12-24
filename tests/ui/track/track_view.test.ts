import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	track_view_clean, track_view_sample, track_view_snap, track_view_x,
	track_view_zoom,
} from "../../../ui/track/track_view.ts";

const ROOM = { width: 1000, length: 4_000_000 };

test("B2 the view stops half a screen past either end", () =>
{
	const far = { start: 1e9, per_px: 100 };

	assert.equal(track_view_clean(far, ROOM).start, 3_950_000);
	assert.equal(
		track_view_clean({ ...far, start: -1e9 }, ROOM).start, -50_000);
});

test("B3 zoom holds the sample under the pointer, from song to sample", () =>
{
	let v = track_view_clean({ start: 0, per_px: Infinity }, ROOM);
	const under = track_view_sample(v, 700);

	assert.equal(v.per_px, 4000);
	for (let i = 0; i < 100; i++)
		v = track_view_zoom(v, ROOM, 700, 0.8);
	assert.equal(v.per_px, 0.05);
	assert.ok(Math.abs(track_view_x(v, under) - 700) < 0.01);
	for (let i = 0; i < 100; i++)
		v = track_view_zoom(v, ROOM, 700, 1.25);
	assert.equal(v.per_px, 4000);
});

test("B1 bar 1 snaps to a near playhead, by pixels and not by time", () =>
{
	const far = { start: 0, per_px: 100 }, near = { start: 0, per_px: 0.05 };

	assert.equal(track_view_snap(far, 10_800, 10_000), 10_000);
	assert.equal(track_view_snap(far, 9_200, 10_000), 10_000);
	assert.equal(track_view_snap(far, 11_000, 10_000), 11_000);
	assert.equal(track_view_snap(near, 10_001, 10_000), 10_001);
});
