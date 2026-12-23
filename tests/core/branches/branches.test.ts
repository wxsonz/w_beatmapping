import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	branches_add, branches_at, branches_drop, branches_rule, branches_show,
} from "../../../core/branches/index.ts";
import { games_note } from "../../../core/games/index.ts";
import type { t_chart } from "../../../shared/index.ts";

const don = (at: number) => games_note({ kind: "don", at });
const START: t_chart = { id: "1", game: "tja", name: "Oni", level: 1, keys: 4,
	rules: {}, notes: [don(0), don(10), don(15), don(20)],
	effects: [{ tick: 5, speed: 2, is_hot: true }] };
const ats = (c: t_chart): number[] => c.notes.map((n) => n.at);

test("B1 B3 each way has its own notes, and gets them back", () =>
{
	const all = branches_add(START, 10, 20);
	const normal = branches_show(all, "n");
	const thin = { ...normal, notes: normal.notes.filter((n) => n.at !== 15) };

	assert.deepEqual(ats(normal), [0, 10, 15, 20]);
	assert.deepEqual(ats(branches_show(thin, "m")), [0, 10, 15, 20]);
	assert.deepEqual(ats(branches_show(branches_show(thin, "e"), "n")),
		[0, 10, 20]);
	assert.equal(branches_at(all, 19)?.at, 10);
	assert.equal(branches_at(all, 20), null);
	assert.equal(branches_add(all, 15, 30), all);
	assert.equal(branches_add(START, 9, 9), START);
});

test("B2 the speed after a branch is the same whichever way it went", () =>
{
	const all = branches_show(branches_add(START, 10, 20), "n");
	const slow = { ...all, effects: [...all.effects,
		{ tick: 12, speed: 0.5, is_hot: false }] };
	const again = branches_show(branches_show(branches_show(
		branches_add(START, 10, 20), "n"), "m"), "n");

	/* it is put right as soon as another way is shown */
	for (const way of ["e", "m"] as const)
		assert.equal(branches_show(slow, way).effects.findLast(
			(e) => e.tick <= 12)?.speed, 2, way);
	assert.deepEqual(again.effects, START.effects);
	/* a way that is slow to its end: from 20 on it is as before */
	const [b] = branches_add(START, 10, 20).branches!;
	const slow_way = { notes: [],
		effects: [{ tick: 12, speed: 0.5, is_hot: false }] };
	const other = branches_show({ ...START, branches: [
		{ ...b, ways: { ...b.ways, n: slow_way } }] }, "n");

	assert.deepEqual(other.effects.map((e) => [e.tick, e.speed, e.is_hot]),
		[[5, 2, true], [12, 0.5, false], [20, 2, true]]);
});

test("B4 dropped, the shown way stays", () =>
{
	const all = branches_show(branches_add(START, 10, 20), "e");
	const less = { ...all, notes: all.notes.slice(0, 2) };

	assert.deepEqual(ats(branches_drop(less, less.branches![0])), [0, 10]);
	assert.deepEqual(branches_drop(less, less.branches![0]).branches, []);
	assert.deepEqual(branches_rule("r,5,20"),
		{ by: "r", expert: 5, master: 20 });
	assert.equal(branches_rule("").by, "");
});
