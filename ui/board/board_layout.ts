// Where every section goes on the board, in each of the three arrangements.
// Plain numbers: px from the board's top left, before scrolling.

export type t_arrangement = "line" | "rows" | "boxes";
export type t_rect =
	{ readonly x: number; readonly y: number;
		readonly w: number; readonly h: number };

/* a run of bars drawn as one line of the waveform, from its tile's corner */
export type t_line = t_rect & { readonly bar: number; readonly bars: number;
	/* one bar of a box: it is cut above or below, not left or right */
	readonly is_box?: boolean };

/* one section. Its head, with its number, is `head` px at the left or top */
export type t_tile = t_rect &
{
	readonly bar: number;
	readonly bars: number;
	readonly lines: readonly t_line[];
};
export type t_layout =
{
	readonly tiles: readonly t_tile[];
	/* all there is to scroll over */
	readonly w: number;
	readonly h: number;
};
export type t_room = { readonly w: number; readonly h: number };

/* how the board is laid out: `x` times as wide, `y` times as high */
export type t_zoom = { readonly x: number; readonly y: number };
export const ZOOM_NONE: t_zoom = { x: 1, y: 1 };
/* heights follow the zoom only this far; widths as far as there are samples */
const HIGH = [0.5, 1.9];

const PAD = 14;
const GAP = 8;
/* a row: its head, how high it may be, and bars it has room for at least */
export const ROW_HEAD = 72;
const ROW_LOW = 50;
const ROW_HIGH = 84;
/* and with many lanes: px for each of them, and for the numbers */
const LANE_LOW = 9;
const LANE_HIGH = 15;
const LANE_BOX = 6;
const NUMBERS = 22;
const ROW_BARS = 8;
/* the long line: px a bar, its head on top, its height at most */
const LINE_BAR = 76;
export const TOP_HEAD = 30;
const LINE_HIGH = 170;
/* a box: at least this wide; a bar a line, its number before the wave */
const BOX_WIDE = 210;
const BOX_LINE = 25;
const BOX_NUMBER = 60;

/* before a line's first bar there is room for a note on its first beat: a big
 * one is so much of the line's height or of a bar, whichever is less */
const LEAD = { high: 0.35, bar: 0.075, least: 8 } as const;

type t_part = { bar: number; bars: number };

export function board_zoom(times: number): t_zoom
{
	return { x: times, y: Math.max(HIGH[0], Math.min(HIGH[1], times)) };
}

/* px before the first bar; with many lanes notes are small */
function lead_of(high: number, bar: number, rows: number): number
{
	return LEAD.least + Math.round(rows > 1 ? LEAD.least
		: Math.min(LEAD.high * high, LEAD.bar * bar));
}

/* what every arrangement is made for */
type t_ask = Omit<t_board_of, "cuts" | "bars">;

function as_line(
	parts: readonly t_part[], { room, zoom, rows }: t_ask): t_layout
{
	const bar = LINE_BAR * zoom.x;
	/* 1. as high as its lanes need, in the middle */
	const h = Math.round(Math.max(TOP_HEAD + 40,
		Math.min(zoom.y * Math.max(LINE_HIGH,
			TOP_HEAD + NUMBERS + rows * LANE_HIGH * 1.3), room.h - 2 * PAD)));
	const y = Math.max(PAD, Math.round((room.h - h) / 2));
	const lead = lead_of(h - TOP_HEAD, bar, rows);
	/* 2. one after the other */
	const tiles = parts.map((p, i) => ({
		...p, x: PAD + p.bar * bar + i * (GAP + lead), y,
		w: lead + p.bars * bar, h,
		lines: [{ ...p, x: lead, y: TOP_HEAD, w: p.bars * bar,
			h: h - TOP_HEAD }],
	}));
	const last = tiles[tiles.length - 1];

	return { tiles, w: last.x + last.w + PAD, h: room.h };
}

function as_rows(
	parts: readonly t_part[], { room, zoom, rows }: t_ask): t_layout
{
	/* 1. heights first: the room before the first note goes by them */
	const longest = Math.max(ROW_BARS, ...parts.map((p) => p.bars));
	const wide = room.w - 2 * PAD - ROW_HEAD;
	const fit = (room.h - 2 * PAD + GAP) / parts.length - GAP;
	const low = Math.max(ROW_LOW, NUMBERS + rows * LANE_LOW);
	const high = Math.max(ROW_HIGH, NUMBERS + rows * LANE_HIGH);
	/* heights are whole px: a picture moved by whole px stays as sharp */
	const h = Math.round(zoom.y * Math.max(low, Math.min(high, fit)));
	/* 2. a bar as wide as the longest section allows, for all of them */
	const once = lead_of(h / zoom.y, wide / longest, rows);
	const bar = zoom.x * Math.max(1, (wide - once) / longest);
	const head = ROW_HEAD + lead_of(h, bar, rows);
	const tiles = parts.map((p, i) => ({
		...p, x: PAD, y: PAD + i * (h + GAP), w: head + p.bars * bar, h,
		lines: [{ ...p, x: head, y: 0, w: p.bars * bar, h }],
	}));

	return {
		tiles, h: 2 * PAD - GAP + parts.length * (h + GAP),
		w: Math.max(room.w, 2 * PAD + head + longest * bar),
	};
}

function as_boxes(
	parts: readonly t_part[], { room, zoom, rows }: t_ask): t_layout
{
	/* 1. as many side by side as fit, and each row as high as its highest */
	const wide = room.w - 2 * PAD + GAP;
	const across = Math.max(1, Math.floor(wide / (BOX_WIDE + GAP)));
	const w = BOX_NUMBER + zoom.x
		* Math.max(20, wide / across - GAP - BOX_NUMBER);
	const line = Math.round(zoom.y * Math.max(BOX_LINE, rows * LANE_BOX));
	const tiles: t_tile[] = [];
	let y = PAD;

	for (let from = 0; from < parts.length; from += across)
	{
		const row = parts.slice(from, from + across);

		row.forEach((p, i) => tiles.push({
			...p, x: PAD + i * (w + GAP), y, w,
			h: TOP_HEAD + p.bars * line,
			lines: Array.from({ length: p.bars }, (_, k) => ({
				bar: p.bar + k, bars: 1, x: BOX_NUMBER, is_box: true,
				y: TOP_HEAD + k * line, w: w - BOX_NUMBER, h: line,
			})),
		}));
		y += TOP_HEAD + GAP
			+ Math.max(...row.map((p) => p.bars)) * line;
	}
	/* 2. what they take */
	return {
		tiles, h: y - GAP + PAD,
		w: Math.max(room.w, 2 * PAD - GAP
			+ Math.min(across, parts.length) * (w + GAP)),
	};
}

const ARRANGE = { line: as_line, rows: as_rows, boxes: as_boxes };

/* a song cut into sections, `bars` long, for a board of this size */
export type t_board_of =
{
	readonly cuts: readonly number[];
	readonly bars: number;
	readonly room: t_room;
	readonly zoom: t_zoom;
	/* lanes on every line */
	readonly rows: number;
};

export function board_layout(kind: t_arrangement, b: t_board_of): t_layout
{
	return ARRANGE[kind](b.cuts.map((bar, i) =>
		({ bar, bars: (b.cuts[i + 1] ?? b.bars) - bar })), b);
}

export type t_place = { readonly tile: number; readonly line: t_line };

/* the line under a point of the board, null between them */
export function board_line_at(
	layout: t_layout, x: number, y: number): t_place | null
{
	for (const [tile, t] of layout.tiles.entries())
	{
		const line = t.lines.find((l) => y >= t.y + l.y
			&& y < t.y + l.y + l.h && x >= t.x && x < t.x + t.w);

		if (line)
			return { tile, line };
	}
	return null;
}

/* the line a bar is on; `bar` may be a part of one. Null off the board */
export function board_line_of(layout: t_layout, bar: number): t_place | null
{
	const tile = layout.tiles.findIndex(
		(t) => bar >= t.bar && bar < t.bar + t.bars);
	const line = layout.tiles[tile]?.lines.find(
		(l) => bar >= l.bar && bar < l.bar + l.bars);

	return line ? { tile, line } : null;
}

export function board_is_box(line: t_line): boolean
{
	return line.is_box === true;
}

export function board_is_row(tile: t_tile): boolean
{
	return tile.lines[0].y === 0;
}

/* the section whose head, with its number, is under a point; -1: none */
export function board_head_at(layout: t_layout, x: number, y: number): number
{
	return layout.tiles.findIndex((t) => x >= t.x && y >= t.y
		&& (board_is_row(t) ? x < t.x + ROW_HEAD - 6 && y < t.y + t.h
			: x < t.x + t.w && y < t.y + TOP_HEAD - 4));
}

/* a point of the board */
export type t_at = { readonly x: number; readonly y: number };
export type t_crossed = { readonly line: t_line; readonly tile: number;
	readonly from: t_at; readonly to: t_at };

/* the lines a way straight from `a` to `b` goes over, in its order, and where
 * it comes in and goes out */
export function board_lines_crossed(
	layout: t_layout, a: t_at, b: t_at): t_crossed[]
{
	const dx = b.x - a.x, dy = b.y - a.y;
	const at = (share: number): t_at =>
		({ x: a.x + dx * share, y: a.y + dy * share });
	const out: (t_crossed & { readonly share: number })[] = [];

	for (const [tile, t] of layout.tiles.entries())
	{
		/* 1. not near this section at all */
		if (Math.max(a.y, b.y) < t.y || Math.min(a.y, b.y) >= t.y + t.h
			|| Math.max(a.x, b.x) < t.x || Math.min(a.x, b.x) >= t.x + t.w)
			continue;
		for (const line of t.lines)
		{
			/* 2. the part of the way inside, from both pairs of edges; the
			 * room before the first beat is the line's too */
			let from = 0, to = 1;

			for (const [start, way, least, most] of [
				[a.x, dx, t.x + (board_is_row(t) ? ROW_HEAD : 0), t.x + t.w],
				[a.y, dy, t.y + line.y, t.y + line.y + line.h - 1e-6]])
			{
				const one = (least - start) / way, two = (most - start) / way;

				if (way === 0)
					to = start >= least && start <= most ? to : -1;
				else
				{
					from = Math.max(from, Math.min(one, two));
					to = Math.min(to, Math.max(one, two));
				}
			}
			if (from <= to)
				out.push({ line, tile, from: at(from), to: at(to),
					share: from });
		}
	}
	return out.sort((one, two) => one.share - two.share);
}
