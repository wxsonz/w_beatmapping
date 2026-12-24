// The names of sections: given by hand, kept, moved along and taken back.
import assert from "node:assert/strict";
import { test } from "node:test";
import { session_create } from "../../../ui/session/index.ts";
import type { t_song } from "../../../shared/index.ts";

test("B8 a name stays with its section, moved or cut anew", () =>
{
	/* 1. a minute at 120 BPM: 30 bars */
	const session = session_create(() => {});
	const names = (): unknown => session.now().cutting.names;

	session.open({ name: "", rate: 1000,
		mono: new Float32Array(60000) } as t_song);
	session.set_cuts([0, 8, 16]);
	session.name_cut(8, "chorus");
	assert.deepEqual(names(), { 8: "chorus" });
	/* 2. dragged over some bars: the name goes along, none stays behind */
	session.grab();
	for (const bar of [9, 10, 11])
		session.move_cut(1, bar);
	assert.deepEqual(session.now().cuts, [0, 11, 16]);
	assert.deepEqual(names(), { 11: "chorus" });
	/* 3. all of that is one change; cut anew, the name is still there */
	session.undo();
	assert.deepEqual(session.now().cuts, [0, 8, 16]);
	assert.deepEqual(names(), { 8: "chorus" });
	session.cut_every(4);
	assert.deepEqual(names(), { 8: "chorus" });
	/* 4. a name is a change of its own */
	session.undo();
	session.undo();
	assert.equal(names(), undefined);
});
