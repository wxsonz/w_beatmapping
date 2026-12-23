// The board's kept picture is thrown away when, and only when, it is wrong.
import assert from "node:assert/strict";
import { test } from "node:test";
import { games_note } from "../../../core/games/index.ts";
import { board_is_kept } from "../../../ui/board/board_kept.ts";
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
	assert.ok(board_is_kept(OF, with_written({ picked: new Set() })));
});

test("B14 drawn anew when anything in it is another", () =>
{
	for (const more of [{ left: 1 }, { top: 1 }, { plays: 1 }, { w: 8 },
		{ h: 8 }, { ratio: 2 }, { layout: { ...OF.layout } }])
		assert.ok(!board_is_kept(OF, { ...OF, ...more }), String(more));
	for (const more of [{ picked: new Set([NOTE]) }, { snap: 4 },
		{ timing: { offset: 0, bpm: 120 } },
		{ ghost: { ...GHOST, is_erase: true } }])
		assert.ok(!board_is_kept(OF, with_written(more)), String(more));
});
