import assert from "node:assert/strict";
import { test } from "node:test";
import { games_note } from "../../../core/games/index.ts";
import { project_pack, project_unpack } from "../../../core/project/index.ts";
import type { t_project } from "../../../core/project/index.ts";

const WORK: t_project = {
	meta: { title: "a", artist: "b", creator: "c", tags: "", preview: 5 },
	timing: { offset: -3, bpm: 151.5, tempos: [{ tick: 9, bpm: 1200 }],
		meters: [{ bar: 2, num: 7, den: 8 }] },
	cutting: { every: 8, own: [0, 4], is_said: true,
		names: { 0: "intro", 4: "chorus" } }, at: 0,
	charts: [{ id: "x", game: "sdvx", name: "n", level: 3, keys: 8,
		rules: {}, effects: [{ tick: 4, speed: 2, is_hot: true }],
		notes: [games_note({ kind: "laser", at: 5, to: 9, lane: 7,
			path: [{ x: 0, y: 0, tick: 0 }, { x: 50, y: 0, tick: 4 }] })] }],
};

test("B1 there and back", () =>
{
	assert.deepEqual(project_unpack(project_pack(WORK)), WORK);
});

test("B2 what is broken is left out, the rest is kept", () =>
{
	const text = project_pack(WORK).replace(`"kind":"laser"`, `"kind":"x"`)
		.replace(`"bpm":151.5`, `"bpm":"fast"`)
		.replace(`"0":"intro"`, `"0":"noise"`);
	const back = project_unpack(text)!;

	assert.equal(back.charts[0].notes.length, 0);
	assert.equal(back.timing.bpm, 120);
	assert.equal(back.meta.title, "a");
	assert.deepEqual(back.cutting.names, { 4: "chorus" });
	assert.equal(project_unpack(`{"w_oditor":1}`)!.charts.length, 0);
});

test("B3 what is not ours is null", () =>
{
	for (const text of ["", "{}", "[]", `{"w_oditor":99}`, "null"])
		assert.equal(project_unpack(text), null, text);
});

test("B1 a branch comes back with all its ways", () =>
{
	const part = { notes: WORK.charts[0].notes, effects: [] };
	const branch = { at: 0, to: 9, rule: "p,1,2", section: -1,
		ways: { n: part, e: { notes: [], effects: [] }, m: part } };
	const chart = { ...WORK.charts[0], branches: [branch],
		way: "e" as const };
	const [back] = project_unpack(
		project_pack({ ...WORK, charts: [chart] }))!.charts;

	assert.deepEqual(back.branches, [branch]);
	assert.equal(back.way, "e");
});
