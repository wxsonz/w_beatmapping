// What a cut or a join would do, shown on the board before it is done.
import type { t_mark } from "../../core/sections/index.ts";
import type { t_look } from "../track/index.ts";
import { board_is_box, board_line_of } from "./board_layout.ts";
import type { t_layout } from "./board_layout.ts";

/* the cut's dashes, px */
const DASH = [7, 5];

/* a cut: a dashed line where it goes. A join: a frame around the two that
 * become one */
export function board_mark_draw(g: CanvasRenderingContext2D,
	layout: t_layout, mark: t_mark, look: t_look): void
{
	const place = board_line_of(layout, mark.bar);

	if (!place)
		return;
	/* 1. the two around the cut */
	const tile = layout.tiles[place.tile], { line } = place;

	g.strokeStyle = look.one;
	g.lineWidth = 3;
	g.beginPath();
	if (mark.is_join)
	{
		for (const t of [layout.tiles[place.tile - 1], tile])
			if (t)
				g.rect(t.x + 1.5, t.y + 1.5, t.w - 3, t.h - 3);
		g.stroke();
		return;
	}
	/* 2. the cut: across a box between two bars, else down the row */
	const x = tile.x + line.x + ((mark.bar - line.bar) / line.bars) * line.w;

	g.setLineDash(DASH);
	if (board_is_box(line))
	{
		g.moveTo(tile.x, tile.y + line.y);
		g.lineTo(tile.x + tile.w, tile.y + line.y);
	}
	else
	{
		g.moveTo(x, tile.y);
		g.lineTo(x, tile.y + tile.h);
	}
	g.stroke();
	g.setLineDash([]);
}
