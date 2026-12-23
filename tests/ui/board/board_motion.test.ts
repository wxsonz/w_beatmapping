import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	board_fall, board_is_over, board_moment,
} from "../../../ui/board/board_motion.ts";

const FROM = { x: 100, y: -24, w: 80, h: 24 };
const TO = { x: 14, y: 300, w: 700, h: 60 };

test("B2 sections fall one after the other, and end in their place", () =>
{
	const moves = board_fall(Array.from({ length: 12 }, () => FROM), 1000);
	const starts = moves.map((m) => m.start_ms);

	assert.ok(Math.max(...starts) - 1000 <= 1200, String(starts));
	assert.ok(new Set(starts).size > 10);
	for (const m of moves)
	{
		assert.deepEqual(board_moment(m, TO, 0).rect, FROM);
		assert.deepEqual(board_moment(m, TO, 9000).rect, TO);
		assert.equal(board_moment(m, TO, 9000).light, 0);
		assert.ok(board_moment(m, TO, m.start_ms + 200).light > 0);
		assert.ok(!board_is_over(m, m.start_ms) && board_is_over(m, 9000));
	}
});
