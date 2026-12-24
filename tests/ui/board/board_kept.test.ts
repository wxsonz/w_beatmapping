// The board's kept picture is thrown away when, and only when, it is wrong.
import assert from "node:assert/strict";
import { test } from "node:test";
import { games_note } from "../../../core/games/index.ts";
import { board_is_kept, board_strip } from "../../../ui/board/board_kept.ts";
import type { t_kept_of } from "../../../ui/board/board_kept.ts";
import { BOARD_EMPTY } from "../../../ui/board/board_notes.ts";

const NOTE = games_note({ kind: "don", at: 9 });
const GHOST = { note: NOTE, is_erase: false };
const OF: t_kept_of = { layout: { tiles: [], w: 9, h: 9 }, left: 0, top: 0,
	plays: 0, w: 9, h: 9, ratio: 1, written: BOARD_EMPTY };

function with_written(more: object): t_kept_of
{
	return { ...OF, written: { ...BOARD_EMPTY, ...more } };
}

test("B14 kept while only the pointer's note is another", () =>
{
	assert.ok(board_is_kept(OF, { ...OF }));
	assert.ok(board_is_kept(OF, with_written({ ghost: GHOST })));
	assert.ok(board_is_kept(OF, with_written({
		ghost: { ...GHOST, is_erase: true } })));
	assert.ok(board_is_kept(OF, with_written({ picked: new Set() })));
});

test("B14 drawn anew when anything in it is another", () =>
{
	for (const more of [{ left: 1 }, { top: 1 }, { plays: 1 }, { w: 8 },
		{ h: 8 }, { ratio: 2 }, { layout: { ...OF.layout } }])
		assert.ok(!board_is_kept(OF, { ...OF, ...more }), String(more));
	for (const more of [{ picked: new Set([NOTE]) }, { snap: 4 },
		{ timing: { offset: 0, bpm: 120 } }])
		assert.ok(!board_is_kept(OF, with_written(more)), String(more));
});

test("B14 scrolled up or down, only what comes into sight is drawn", () =>
{
	const was = { ...OF, h: 200, top: 50, ratio: 2 };

	/* 1. 100 px high on a screen with 2 px in each */
	assert.deepEqual(board_strip(was, { ...was, top: 60 }),
		{ from: 90, to: 100 });
	assert.deepEqual(board_strip(was, { ...was, top: 49.5 }),
		{ from: 0, to: 0.5 });
	/* 2. all of it: half a px, too far, or something else too */
	for (const more of [{ top: 50.25 }, { top: 150 }, { top: 50 },
		{ top: 60, left: 1 }, { top: 60, plays: 1 }])
		assert.equal(board_strip(was, { ...was, ...more }), null);
});
