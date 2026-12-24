import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	ZOOM_NONE, board_head_at, board_layout, board_line_at, board_line_of,
	board_lines_crossed, board_zoom,
} from "../../../ui/board/board_layout.ts";
import type { t_layout } from "../../../ui/board/board_layout.ts";

const ROOM = { w: 1200, h: 500 }, BARS = 33;
const SONG = { cuts: [0, 8, 12, 28], bars: BARS, room: ROOM, rows: 1,
	zoom: ZOOM_NONE };

function overlap(l: t_layout): boolean
{
	return l.tiles.some((a, i) => l.tiles.some((b, k) => k > i
		&& a.x < b.x + b.w && b.x < a.x + a.w
		&& a.y < b.y + b.h && b.y < a.y + a.h));
}

test("B1 every bar is in one place, whatever the arrangement", () =>
{
	for (const kind of ["line", "rows", "boxes"] as const)
	{
		const l = board_layout(kind, SONG);
		const bars = l.tiles.flatMap((t) => t.lines).flatMap((line) =>
			Array.from({ length: line.bars }, (_, i) => line.bar + i));

		assert.deepEqual(bars, Array.from({ length: BARS }, (_, i) => i));
		assert.ok(!overlap(l), kind);
		assert.ok(l.tiles.every((t) => t.x >= 0 && t.x + t.w <= l.w
			&& t.y + t.h <= l.h), kind);
		if (kind !== "line")
			assert.equal(l.w, ROOM.w);
	}
});

test("B1 rows share one bar width, boxes have a line a bar", () =>
{
	const rows = board_layout("rows", SONG).tiles;
	const wide = rows.map((t) => Math.round(t.lines[0].w / t.bars));

	assert.equal(new Set(wide).size, 1);
	assert.deepEqual(board_layout("boxes", SONG).tiles.map(
		(t) => t.lines.length), [8, 4, 16, 5]);
});

test("B4 a point and the bar there find the same line", () =>
{
	const l = board_layout("boxes", SONG);
	const { tile, line } = board_line_of(l, 9.5)!;
	const { x, y } = l.tiles[tile];

	assert.deepEqual([tile, line.bar], [1, 9]);
	assert.deepEqual(board_line_at(l, x + line.x + 5, y + line.y + 5),
		{ tile, line });
	assert.equal(board_line_at(l, 2, 2), null);
	assert.deepEqual([board_head_at(l, x + 9, y + 9), board_head_at(l,
		x + line.x, y + line.y + 1)], [1, -1]);
	assert.equal(board_line_of(l, -0.5), null);
});

test("B9 zoomed, bars are that much wider and still in one place", () =>
{
	for (const kind of ["line", "rows", "boxes"] as const)
	{
		const bar = (times: number): number =>
		{
			const l = board_layout(kind, { ...SONG, zoom: board_zoom(times) });
			const { line, tile } = board_line_of(l, 9)!;

			assert.ok(!overlap(l), `${kind} ${times}`);
			assert.ok(l.tiles[tile].x + l.tiles[tile].w <= l.w);
			assert.ok(l.tiles[0].h < 5 * board_layout(kind, SONG).tiles[0].h);
			return line.w / line.bars;
		};

		assert.ok(Math.abs(bar(500) / bar(1) - 500) < 1e-6, kind);
		assert.ok(bar(0.3) < bar(1));
	}
});

test("B16 room before the first beat for a big note, however far in", () =>
{
	for (const kind of ["line", "rows", "boxes"] as const)
		for (const times of [0.3, 1, 8, 400])
		{
			const l = board_layout(kind, { ...SONG, zoom: board_zoom(times) });
			const line = l.tiles[1].lines[0], bar = line.w / line.bars;
			/* a big note's radius: ui/board/board_notes.ts, ui/note/ */
			const r = 1.5 * Math.min(line.h * 0.23, bar / 20);
			const head = { line: 0, rows: 66, boxes: 40 }[kind];

			assert.ok(line.x - r >= head, `${kind} ${times}: ${line.x} ${r}`);
		}
});

test("B17 a way over the board: the lines it is on, in its order", () =>
{
	const l = board_layout("rows", SONG), [one, two, three] = l.tiles;
	const x = one.x + one.lines[0].x + 100;

	/* 1. straight up over three sections, the gaps between them left out */
	const up = board_lines_crossed(l, { x, y: three.y + 9 },
		{ x, y: one.y + 9 });

	assert.deepEqual(up.map((c) => c.tile), [2, 1, 0]);
	assert.deepEqual([up[1].from.x, Math.round(up[1].from.y),
		Math.round(up[1].to.y)], [x, two.y + two.h, two.y]);
	/* 2. along one, and beside all */
	assert.deepEqual(board_lines_crossed(l, { x, y: one.y + 9 },
		{ x: x + 50, y: one.y + 9 }).map((c) => [c.from.x, c.to.x]),
	[[x, x + 50]]);
	assert.deepEqual(board_lines_crossed(l, { x: 2, y: 0 }, { x: 2, y: 400 }),
		[]);
});
