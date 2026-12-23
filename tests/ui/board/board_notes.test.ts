// A box over the board takes the notes that are seen in it, and no others.
import assert from "node:assert/strict";
import { test } from "node:test";
import { games_note } from "../../../core/games/index.ts";
import { BAR_BEATS, BEAT_TICKS } from "../../../shared/index.ts";
import { ZOOM_NONE, board_layout } from "../../../ui/board/board_layout.ts";
import { BOARD_EMPTY, board_notes_in } from "../../../ui/board/board_notes.ts";
import type { t_written } from "../../../ui/board/board_notes.ts";
import { session_chart } from "../../../ui/session/index.ts";

const BAR = BAR_BEATS * BEAT_TICKS;
/* two rows of 8 bars; a note at the start of bars 2 and 10 in every lane */
const LAYOUT = board_layout("rows", { cuts: [0, 8], bars: 16, rows: 4,
	room: { w: 1200, h: 500 }, zoom: ZOOM_NONE });
const NOTES = [1, 9].flatMap((bar) => [0, 1, 2, 3].map((lane) =>
	games_note({ kind: "tap", at: bar * BAR, lane })));
const WRITTEN: t_written = { ...BOARD_EMPTY,
	chart: { ...session_chart("1", "mania"), keys: 4, notes: NOTES } };

/* where on the board a part of a section's row is, both 0..1 */
function place(tile: number, x: number, y: number): { x: number; y: number }
{
	const t = LAYOUT.tiles[tile], line = t.lines[0];

	return { x: t.x + line.x + x * line.w, y: t.y + line.y + y * line.h };
}

test("B13 only the rows that the box covers", () =>
{
	const all = board_notes_in(LAYOUT, WRITTEN, place(0, 0, 0),
		place(0, 0.5, 1));
	const upper = board_notes_in(LAYOUT, WRITTEN, place(0, 0, 0),
		place(0, 0.5, 0.6));

	assert.equal(all.length, 4);
	assert.ok(upper.length > 0 && upper.length < 4, String(upper.length));
	assert.deepEqual(board_notes_in(LAYOUT, WRITTEN, place(0, 0.5, 0),
		place(0, 1, 1)), []);
});

test("B13 over as many lines as it touches, drawn from any corner", () =>
{
	assert.equal(board_notes_in(LAYOUT, WRITTEN, place(1, 0.5, 1),
		place(0, 0, 0)).length, 8);
});
