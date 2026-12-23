// Where a branch is on the board's lines: a band under its bars, and the way
// that is shown in words.
import { branches_label } from "../../core/branches/index.ts";
import { timing_bar_of } from "../../core/timing/index.ts";
import type { t_look } from "../track/index.ts";
import type { t_line } from "./board_layout.ts";
import type { t_part, t_written } from "./board_notes.ts";

const HIGH = 3;
/* the word needs this much, px */
const WORD_PX = 60;

export function board_branch_draw(g: CanvasRenderingContext2D, line: t_line,
	s: { part: t_part; written: t_written }, look: t_look): void
{
	const { written: { chart, timing }, part } = s, light = g.globalAlpha;
	const px = (tick: number): number =>
		(timing_bar_of(timing, tick) - line.bar) * line.w / line.bars;

	for (const { at, to } of chart?.branches ?? [])
	{
		/* 1. the part of it on this line and in sight */
		const start = px(at), from = Math.max(start, part.from, 0);
		const end = Math.min(px(to), part.to, line.w);

		if (end <= from)
			continue;
		g.fillStyle = look.text;
		g.globalAlpha = light * 0.1;
		g.fillRect(line.x + from, line.y, end - from, line.h);
		g.globalAlpha = light * 0.8;
		g.fillRect(line.x + from, line.y + line.h - HIGH, end - from, HIGH);
		/* 2. which way, where it begins */
		g.font = `10px ${look.font}`;
		if (start === from && end - from > WORD_PX && line.h > 30)
			g.fillText(branches_label(chart!.way), line.x + from + 6,
				line.y + line.h - HIGH - 4);
	}
	g.globalAlpha = light;
}
