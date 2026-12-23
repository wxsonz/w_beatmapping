import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	NOTES_SNAPS, notes_hits, notes_near, notes_put, notes_snap, notes_step,
} from "../../../core/notes/index.ts";
import { BEAT_TICKS } from "../../../shared/index.ts";
import type { t_note } from "../../../shared/index.ts";

const don = (at: number): t_note =>
	({ kind: "don", is_big: false, at, to: at, hits: 0 });
const roll = (at: number, to: number): t_note =>
	({ kind: "roll", is_big: false, at, to, hits: 0 });

test("B1 in order, none on top of another", () =>
{
	const two = notes_put(notes_put([], don(30)), don(10));

	assert.deepEqual(two.map((n) => n.at), [10, 30]);
	assert.deepEqual(notes_put(two, { ...don(10), kind: "ka" })
		.map((n) => n.kind), ["ka", "don"]);
	/* a roll swallows what is in it, not what is at its end */
	const all = notes_put(two, roll(5, 30));

	assert.deepEqual(all.map((n) => n.kind), ["roll", "don"]);
	assert.deepEqual(notes_put(all, don(20)).map((n) => n.at), [20, 30]);
	assert.deepEqual(notes_put([roll(0, 50)], roll(40, 90)).length, 1);
	assert.deepEqual(notes_put([roll(0, 50)], roll(50, 90)).length, 2);
});

test("B2 on the grid, inside the song", () =>
{
	for (const snap of NOTES_SNAPS)
		assert.equal(BEAT_TICKS % snap, 0);
	assert.equal(notes_snap(149, 100, 1000), 100);
	assert.equal(notes_snap(-80, 100, 1000), 0);
	assert.equal(notes_snap(5000, 100, 1050), 1000);
	assert.deepEqual([notes_step(100, 100, 1), notes_step(100, 100, -1),
		notes_step(150, 100, 1), notes_step(150, 100, -1),
		notes_step(0, 100, -1)], [200, 0, 200, 100, 0]);
});

test("B3 the nearest in reach, else the roll around it", () =>
{
	const all = [don(10), don(20), roll(100, 200)];

	assert.equal(notes_near(all, 16, 10), all[1]);
	assert.equal(notes_near(all, 50, 10), null);
	assert.equal(notes_near(all, 160, 10), all[2]);
});

test("B4 rolls and balloons are many hits", () =>
{
	const hits = notes_hits([don(0), roll(0, BEAT_TICKS),
		{ ...roll(0, 100), kind: "balloon", hits: 5 }]);

	assert.equal(hits.length, 1 + 4 + 5);
	assert.deepEqual(hits.slice(5).map((h) => h.tick), [0, 20, 40, 60, 80]);
});
