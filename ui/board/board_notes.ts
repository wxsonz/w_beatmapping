// The notes on the board's lines, one row for each lane, and the grid they are
// written on. Only what a line shows is looked at, however long the chart is.
import { games_row_of, games_rows } from "../../core/games/index.ts";
import { notes_between, notes_longest } from "../../core/notes/index.ts";
import
{
	timing_bar_of, timing_bar_tick, timing_meter_at,
} from "../../core/timing/index.ts";
import { BAR_BEATS, BEAT_TICKS } from "../../shared/index.ts";
import type { t_chart, t_note, t_timing } from "../../shared/index.ts";
import { note_colour } from "../note/index.ts";
import type { t_note_stamps } from "../note/index.ts";
import type { t_ghost } from "../pen/index.ts";
import type { t_look } from "../track/index.ts";
import { board_is_box } from "./board_layout.ts";
import type { t_layout, t_line } from "./board_layout.ts";
import type { t_corner } from "./board_pointer.ts";

/* the part of a line that is in sight, px from its left */
export type t_part = { readonly from: number; readonly to: number };

/* what is written: the notes, the one a press would write, the grid */
export type t_written =
{
	readonly chart: t_chart | null;
	readonly timing: t_timing;
	readonly longest: number;
	readonly picked: ReadonlySet<t_note>;
	readonly ghost: t_ghost | null;
	/* parts of a beat; 0: nothing is written on this page, so no grid */
	readonly snap: number;
};
export const BOARD_EMPTY: t_written =
{
	chart: null, timing: { offset: 0, bpm: 120 }, longest: 0,
	picked: new Set(), ghost: null, snap: 0,
};

/* the lanes start under the bars' numbers, px */
const NUMBERS = 20;
/* lines this close come in slowly, and are all there with that much more */
const GRID_PX = 7;
const GRID_IN = 12;
/* a note of catch is under the pointer this near, of the field */
const NEAR_X = 0.07;

/* as the board has it to say again: the longest note worked out once */
export function board_written(chart: t_chart | null,
	was: t_written): Pick<t_written, "chart" | "longest">
{
	return { chart, longest: chart?.notes === was.chart?.notes
		? was.longest : notes_longest(chart?.notes ?? []) };
}

/* the rows' top and height on a line */
function band(line: t_line): { top: number; high: number }
{
	const top = board_is_box(line) ? 1 : NUMBERS;

	return { top: line.y + top, high: line.h - top - 1 };
}

/* how far down the rows a part of the line's height is */
export function board_share_at(line: t_line, down: number): number
{
	const { top, high } = band(line);

	return Math.max(0, Math.min(1, (line.y + down * line.h - top) / high));
}

function has_rows(chart: t_chart): boolean
{
	return games_rows(chart.game, chart.keys) > 1 || chart.game === "catch";
}

/* how far down a line its notes are when there are no lanes, px */
export function board_flat(line: t_line): number
{
	return line.h * (board_is_box(line) ? 0.5 : 0.62);
}

/* a small note's radius on a line, px */
export function board_note_r(line: t_line, { chart }: t_written): number
{
	const beat_px = line.w / line.bars / BAR_BEATS;
	const rows = chart && has_rows(chart)
		? Math.max(5, games_rows(chart.game, chart.keys)) : 0;
	const high = rows > 0 ? band(line).high / rows * 0.42 : line.h * 0.23;

	return Math.max(1.5, Math.min(high, beat_px * 0.2));
}

/* the note there: the nearest start in this row, else the one around it */
export function board_note_at(w: t_written,
	at: { readonly tick: number; readonly reach: number },
	row: number): t_note | null
{
	const { chart } = w;

	if (!chart)
		return null;
	/* 1. those that touch the place, in its row */
	const rows = games_rows(chart.game, chart.keys);
	const near = chart.game === "catch" ? NEAR_X : 0.5 / rows + 1e-6;
	const all = notes_between(chart.notes, at.tick - at.reach,
		at.tick + at.reach, w.longest).filter((n) => n.kind === "bananas"
		|| Math.abs(games_row_of(chart.game, chart.keys, n) - row) <= near);
	/* 2. a start wins over what only lasts there */
	const far = (n: t_note): number => Math.abs(n.at - at.tick);
	const starts = all.filter((n) => far(n) <= at.reach);

	return starts.sort((a, b) => far(a) - far(b))[0]
		?? all.find((n) => n.at <= at.tick && n.to >= at.tick - at.reach)
		?? null;
}

/* the notes that are seen in a box over the board */
export function board_notes_in(layout: t_layout, w: t_written,
	a: t_corner, b: t_corner): t_note[]
{
	/* 1. every line it touches, and from where to where */
	const { chart, timing } = w, found = new Set<t_note>();
	const [left, right] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
	const [up, down] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];

	for (const tile of chart ? layout.tiles : [])
		for (const line of tile.lines)
		{
			const x = tile.x + line.x, y = tile.y + line.y;
			const bar = (px: number): number => line.bar + line.bars
				* Math.max(0, Math.min(1, (px - x) / line.w));

			if (y > down || y + line.h < up || x > right || x + line.w < left)
				continue;
			/* 2. the notes there, those with rows only where they are */
			const { top, high } = band(line);
			const from = timing_bar_tick(timing, bar(left));
			const to = timing_bar_tick(timing, bar(right));

			for (const n of notes_between(chart!.notes, from, to, w.longest))
			{
				const at = has_rows(chart!) && n.kind !== "bananas"
					? tile.y + top + high
						* games_row_of(chart!.game, chart!.keys, n)
					: y + line.h / 2;

				if (at >= up && at <= down)
					found.add(n);
			}
		}
	return [...found];
}

/* the grid: beats of each bar's meter, then parts of beats, each kind coming
 * in with the room between its lines */
export function board_grid_draw(g: CanvasRenderingContext2D, line: t_line,
	s: { part: t_part; written: t_written }, look: t_look): void
{
	/* 1. the bars in sight */
	const { written: { timing, snap, chart }, part } = s;
	const bar_px = line.w / line.bars, light = g.globalAlpha;
	const last = Math.min(line.bars - 1, Math.floor(part.to / bar_px));
	const { top, high } = band(line);
	const share = (px: number): number =>
		Math.min(1, Math.max(0, (px - GRID_PX) / GRID_IN));

	g.fillStyle = look.beat;
	for (let i = Math.floor(part.from / bar_px); i <= last; i++)
	{
		/* 2. a bar's lines; it has one of its own at its start */
		const start = timing_bar_tick(timing, line.bar + i);
		const long = timing_bar_tick(timing, line.bar + i + 1) - start;
		const beat = long / timing_meter_at(timing, line.bar + i).num;

		for (const [step, strong] of [[BEAT_TICKS / snap, 0.4], [beat, 0.55]])
		{
			const px = (step / long) * bar_px;

			g.globalAlpha = light * strong * share(px);
			if (share(px) === 0)
				continue;
			for (let k = Math.max(1, Math.ceil((part.from - i * bar_px) / px));
				k * px < Math.min(bar_px - 0.01, part.to - i * bar_px); k++)
				g.fillRect(line.x + i * bar_px + k * px,
					line.y + line.h * 0.3, 1, line.h * 0.7);
		}
	}
	/* 3. the lanes */
	const rows = chart ? games_rows(chart.game, chart.keys) : 1;

	g.globalAlpha = light * 0.28;
	for (let i = 0; rows > 1 && i <= rows; i++)
		g.fillRect(line.x + part.from, Math.round(top + (high * i) / rows),
			part.to - part.from, 1);
	g.globalAlpha = light;
}

/* where a note goes on a line, px */
type t_at =
{
	readonly x: number;
	readonly to_x: number;
	readonly y: number;
	readonly r: number;
	/* px a tick, and px across a row or the field */
	readonly tick_px: number;
	readonly wide: number;
};

/* a note with a shape as a line, how far left as how high */
function draw_shape(g: CanvasRenderingContext2D, note: t_note, at: t_at,
	colour: string): void
{
	const is_laser = note.kind === "laser";
	const most = is_laser ? 50 : 512;
	/* 1. how high a point is */
	/* a laser moves inside its row, a stream over all of them */
	const y = (x: number): number => is_laser
		? at.y + (x / most - 0.5) * at.wide
		: at.y + ((x - note.path[0].x) / most) * at.wide;

	/* 2. the line through all of them */
	g.beginPath();
	for (const p of note.path)
		g.lineTo(at.x + p.tick * at.tick_px, y(p.x));
	g.lineWidth = Math.max(2, at.r * 0.7);
	g.strokeStyle = colour;
	g.stroke();
}

/* a line in sight, what is on it, and how it is drawn */
export type t_line_look =
{
	readonly part: t_part;
	readonly written: t_written;
	readonly look: t_look;
	readonly stamps: t_note_stamps;
};

function draw_one(g: CanvasRenderingContext2D, note: t_note, at: t_at,
	s: t_line_look): void
{
	/* 1. what is picked has light around it */
	const { x, to_x, y, r } = at, { look } = s;
	const chart = s.written.chart!, long = Math.max(0, to_x - x);

	if (s.written.picked.has(note))
	{
		g.fillStyle = look.note_pick;
		g.fillRect(x - r - 3, y - r - 3, long + 2 * r + 6, 2 * r + 6);
	}
	if (chart.game === "taiko" || chart.game === "tja")
	{
		s.stamps.put(g, note, at);
		return;
	}
	/* 2. a body as long as it lasts, and a head */
	const colour = look[note_colour(chart, note)], light = g.globalAlpha;

	if (note.path.length > 1 && (note.kind === "laser"
		|| note.kind === "stream"))
		draw_shape(g, note, at, colour);
	else if (long > 0)
	{
		g.globalAlpha = light * 0.55;
		g.fillStyle = colour;
		g.fillRect(x, y - r * 0.7, long, r * 1.4);
		g.globalAlpha = light;
		g.fillRect(to_x - 2, y - r * 0.9, 3, r * 1.8);
	}
	g.fillStyle = look.note_ink;
	g.fillRect(x - r * 0.6 - 1, y - r - 1, r * 1.2 + 2, 2 * r + 2);
	g.fillStyle = colour;
	g.fillRect(x - r * 0.6, y - r, r * 1.2, 2 * r);
}

/* where a note is on a line; null when it is not on it */
function placer(line: t_line, chart: t_chart,
	s: t_line_look): (note: t_note) => t_at | null
{
	/* 1. where its rows are */
	const { part, written: { timing } } = s;
	const r = board_note_r(line, s.written);
	const bar_px = line.w / line.bars, { top, high } = band(line);
	const x_of = (tick: number): number =>
		(timing_bar_of(timing, tick) - line.bar) * bar_px;
	const rows = games_rows(chart.game, chart.keys);
	const flat = line.y + board_flat(line);

	return (note) =>
	{
		const x = x_of(note.at), to = x_of(note.to);

		if ((note.to > note.at ? to <= 0 : x < -1e-6) || x >= line.w - 1e-6)
			return null;
		/* 2. its row; cut off where the line is, and far out of sight */
		const from = Math.max(x, Math.min(0, part.from));

		return { r, x: line.x + from,
			to_x: line.x + Math.min(to, line.w, part.to + 9),
			y: has_rows(chart) ? top + high
				* games_row_of(chart.game, chart.keys, note) : flat,
			tick_px: (to - x) / (note.to - note.at || 1),
			wide: chart.game === "catch" ? high : (0.8 * high) / rows,
		};
	};
}

/* the notes of a line that are in sight, those too that began before it */
function in_sight(notes: readonly t_note[], line: t_line, s: t_line_look,
	longest: number): t_note[]
{
	const { part, written: { timing } } = s, bar_px = line.w / line.bars;
	const r = board_note_r(line, s.written);
	const tick_of = (px: number): number =>
		timing_bar_tick(timing, line.bar + px / bar_px);

	return notes_between(notes, tick_of(part.from - 2 * r),
		tick_of(part.to + 2 * r), longest);
}

export function board_notes_draw(g: CanvasRenderingContext2D, line: t_line,
	s: t_line_look): void
{
	/* 1. the first one on top, as in the game */
	const { chart, longest } = s.written;

	if (!chart)
		return;
	const place = placer(line, chart, s);

	for (const note of in_sight(chart.notes, line, s, longest).reverse())
	{
		const at = place(note);

		if (at)
			draw_one(g, note, at, s);
	}
	s.stamps.end(g);
}

/* crossed out: a press takes it away */
function draw_gone(g: CanvasRenderingContext2D, { x, y, r }: t_at,
	look: t_look): void
{
	const strong = g.globalAlpha, half = Math.max(2.5, r * 0.8);

	/* 1. dimmed, then a light cross */
	g.globalAlpha = 0.6 * strong;
	g.fillStyle = look.back;
	g.fillRect(x - r - 2, y - r - 2, 2 * r + 4, 2 * r + 4);
	g.globalAlpha = strong;
	g.strokeStyle = look.text;
	g.lineWidth = Math.max(1.5, r * 0.25);
	g.beginPath();
	for (const way of [1, -1])
	{
		g.moveTo(x - half, y - way * half);
		g.lineTo(x + half, y + way * half);
	}
	g.stroke();
}

/* what a press would write, or take away */
export function board_ghost_draw(g: CanvasRenderingContext2D, line: t_line,
	s: t_line_look): void
{
	/* 1. one, or all of a fill, in order of time */
	const { chart, ghost } = s.written, light = g.globalAlpha;

	if (!chart || !ghost)
		return;
	const place = placer(line, chart, s), { note, more = [] } = ghost;
	const all = [...in_sight([note], line, s, note.to - note.at),
		...in_sight(more, line, s, 0)];

	/* 2. fainter than what is there */
	g.globalAlpha = light * (ghost.is_erase ? 1 : 0.55);
	for (const one of all)
	{
		const at = place(one);

		if (at && ghost.is_erase)
			draw_gone(g, at, s.look);
		else if (at)
			draw_one(g, one, at, s);
	}
	s.stamps.end(g);
	g.globalAlpha = light;
}
