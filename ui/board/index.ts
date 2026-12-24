// The song's sections laid out on a board: they fall onto it when it is cut,
// can be arranged in three ways, zoomed into, cut and written on. It draws only
// when something changed (TS-10).
import type { t_peaks } from "../../core/peaks/index.ts";
import { sections_bar_at, sections_bars } from "../../core/sections/index.ts";
import type { t_mark } from "../../core/sections/index.ts";
import { games_row_at, games_rows } from "../../core/games/index.ts";
import
{
	timing_bar_at, timing_bar_of, timing_bar_tick,
} from "../../core/timing/index.ts";
import type
{
	t_hand, t_song, t_spot, t_timing,
} from "../../shared/index.ts";
import { note_stamps_create } from "../note/index.ts";
import type { t_note_stamps } from "../note/index.ts";
import type { t_look } from "../track/index.ts";
import
{
	board_glow_create, board_head_draw, board_outline, board_tile_draw,
	board_tile_ghost,
} from "./board_draw.ts";
import type
{
	t_glow, t_part_name, t_seen, t_song_bars, t_tile_look,
} from "./board_draw.ts";
import
{
	BOARD_EMPTY, board_flat, board_note_at, board_note_r, board_notes_in,
	board_share_at, board_written,
} from "./board_notes.ts";
import type { t_part, t_written } from "./board_notes.ts";
import
{
	ZOOM_NONE, board_head_at, board_is_box, board_layout, board_line_at,
	board_line_of, board_lines_crossed, board_zoom,
} from "./board_layout.ts";
import type
{
	t_arrangement, t_layout, t_line, t_place, t_rect, t_tile, t_zoom,
} from "./board_layout.ts";
import { board_kept_create } from "./board_kept.ts";
import type { t_kept, t_strip } from "./board_kept.ts";
import { board_mark_draw } from "./board_mark.ts";
import
{
	board_fall, board_is_over, board_moment, board_slide,
} from "./board_motion.ts";
import type { t_moment, t_move } from "./board_motion.ts";
import { board_pointer } from "./board_pointer.ts";

export type { t_arrangement } from "./board_layout.ts";

/* the widest view, and the closest: samples in a px */
const ZOOM_OUT = 0.25;
const ZOOM_IN_SAMPLES = 1;
/* the playhead, brought back into sight, is this share from the left */
const HEAD_AT = 0.1;
/* a note is hit within this much of its radius, px at least */
const REACH_PX = 5;
/* what falls starts as high as the ribbon's blocks, just over the board */
const BLOCK_PX = 24;

type t_held =
{
	song: t_song | null;
	peaks: t_peaks | null;
	timing: t_timing;
	/* null: the song is not cut yet, the board is empty */
	cuts: readonly number[] | null;
	parts: readonly t_part_name[];
	kind: t_arrangement;
	layout: t_layout | null;
	zoom: t_zoom;
	/* the waves of the lines in sight, until one is seen elsewhere */
	waves: Map<t_line, t_seen>;
	written: t_written;
	mark: t_mark | null;
	hand: t_hand;
	/* one for each tile, none when all are there */
	moves: t_move[];
	left: number;
	top: number;
	/* px of the screen in one px of the page */
	ratio: number;
	head: number;
	/* the section the playhead is in, and the one whose head the pointer is
	 * on; -1: none */
	plays: number;
	over: number;
	is_held: boolean;
	frame: number;
};

export type { t_part_name } from "./board_draw.ts";
export type t_board_calls =
{
	/* a hand that writes: a press, its drag, its end */
	readonly press: (spot: t_spot, is_right: boolean) => void;
	readonly drag: (spot: t_spot) => void;
	readonly release: () => void;
	/* what is held goes over places, not to one */
	readonly is_stroke: () => boolean;
	/* what a click on a section's head does, in a word */
	readonly head_says: () => string;
	/* the wheel with Alt: a finer or a coarser grid */
	readonly snap: (by: 1 | -1) => void;
	/* any other hand */
	readonly click: (spot: t_spot) => void;
	readonly point: (spot: t_spot | null) => void;
	/* where the strip over the board shows the sections, px */
	readonly blocks: () => readonly { x: number; w: number }[];
	readonly now_ms: () => number;
	readonly pixel_ratio: () => number;
	readonly look: t_look;
	readonly is_still: () => boolean;
};

export type t_board =
{
	readonly open: (song: t_song, peaks: t_peaks) => void;
	/* null: not cut yet. The first cuts fall, later ones slide. `parts`: what
	 * each is called */
	readonly set_sections: (timing: t_timing, cuts: readonly number[] | null,
		parts: readonly t_part_name[]) => void;
	/* all of them fall again */
	readonly fall: () => void;
	readonly arrange: (kind: t_arrangement) => void;
	readonly set_written: (written: Omit<t_written, "longest">) => void;
	/* the cut or join a click would make */
	readonly set_mark: (mark: t_mark | null) => void;
	readonly set_hand: (hand: t_hand) => void;
	readonly set_head: (sample: number, follow: boolean) => void;
};

/* the scroll held to what there is */
function scroll_to(canvas: HTMLCanvasElement, h: t_held,
	left: number, top: number): void
{
	const w = h.layout?.w ?? 0, tall = h.layout?.h ?? 0;
	/* on whole px of the screen: then a picture can be moved and stay sharp */
	const whole = (at: number): number => Math.round(at * h.ratio) / h.ratio;

	h.left = whole(Math.max(0, Math.min(w - canvas.clientWidth, left)));
	h.top = whole(Math.max(0, Math.min(tall - canvas.clientHeight, top)));
}

/* moved by the scroll here, not by the canvas: zoomed far in, those numbers
 * are too large for its precision */
function on_screen(h: t_held, at: t_moment): t_moment
{
	const { x, y, w, h: high } = at.rect;

	return { ...at, rect: { x: x - h.left, y: y - h.top, w, h: high } };
}

function bars_of(h: t_held): t_song_bars | null
{
	return h.song && h.peaks && {
		peaks: h.peaks,
		at: (bar) => timing_bar_at(h.timing, h.song!.rate, bar),
	};
}

/* the part of a line in sight with its wave, made when it is another part */
function seen_of(canvas: HTMLCanvasElement, h: t_held, tile: t_tile,
	line: t_line): t_seen | null
{
	/* 1. all of it while it moves or is small, else what the window shows */
	const y = tile.y + line.y - h.top, x = tile.x + line.x - h.left;
	const is_all = h.moves.length > 0 || h.zoom.x <= 1;
	const part: t_part = is_all ? { from: 0, to: line.w } : {
		from: Math.max(0, Math.floor(-x)),
		to: Math.min(line.w, Math.ceil(canvas.clientWidth - x)),
	};
	const s = bars_of(h), was = h.waves.get(line);

	if (!s || part.to <= part.from || (h.moves.length === 0
		&& (y > canvas.clientHeight || y + line.h < 0)))
		return null;
	if (was && was.part.from === part.from && was.part.to === part.to)
		return was;
	/* 2. kept until it is laid out anew */
	const seen = { part, wave: board_outline(s, line, part) };

	h.waves.set(line, seen);
	return seen;
}

/* what the board draws with, made once */
type t_tools = { readonly glow: t_glow; readonly stamps: t_note_stamps;
	readonly kept: t_kept };

/* every section in sight, each as it is at this moment */
function tiles_of(canvas: HTMLCanvasElement, h: t_held, now_ms: number,
	stamps: t_note_stamps): { tile: t_tile; s: t_tile_look }[]
{
	return h.layout!.tiles.flatMap((tile, i) =>
	{
		/* 1. where it is now; out of sight it is not drawn */
		const at = on_screen(h, board_moment(h.moves[i], tile, now_ms));
		const { x, y, w, h: high } = at.rect;

		if (x >= canvas.clientWidth || x + w <= 0 || y >= canvas.clientHeight
			|| y + high <= 0 || (at.done <= 0 && h.moves[i]?.is_fall))
			return [];
		return [{ tile, s: { at, index: i, plays: i === h.plays,
			part: h.parts[i] ?? { letter: "", role: "" },
			seen: tile.lines.map((line) => seen_of(canvas, h, tile, line)),
			written: h.written, stamps } }];
	});
}

function paint(canvas: HTMLCanvasElement, h: t_held, calls: t_board_calls,
	{ glow, stamps, kept }: t_tools): void
{
	const g = canvas.getContext("2d"), ratio = calls.pixel_ratio();
	const w = Math.round(canvas.clientWidth * ratio);
	const tall = Math.round(canvas.clientHeight * ratio);
	const { look } = calls;

	h.ratio = ratio;
	/* 1. as sharp as the screen, and empty */
	if (canvas.width !== w || canvas.height !== tall)
		Object.assign(canvas, { width: w, height: tall });
	/* a window can be too small to have a board */
	if (!g || w === 0 || tall === 0)
		return;
	const clear = (on: CanvasRenderingContext2D): void =>
	{
		on.fillStyle = look.back;
		on.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
	};

	g.setTransform(ratio, 0, 0, ratio, 0, 0);
	if (!h.layout)
	{
		clear(g);
		return;
	}
	/* 2. the sections, and the light of those that move over them */
	const now_ms = calls.now_ms(), tiles = tiles_of(canvas, h, now_ms, stamps);
	const draw = (on: CanvasRenderingContext2D, strip: t_strip): void =>
	{
		clear(on);
		for (const { tile, s } of tiles)
		{
			/* a note may reach a little over its line */
			const seen = tile.lines.map(({ y, h: high }, i) =>
				(s.at.rect.y + y - high < strip.to
					&& s.at.rect.y + y + 2 * high > strip.from
					? s.seen[i] : null));

			const { y, h: high } = s.at.rect;

			if (y < strip.to && y + high > strip.from)
				board_tile_draw(on, tile, { ...s, seen }, look);
		}
	};

	if (h.moves.length > 0)
	{
		draw(g, { from: 0, to: canvas.clientHeight });
		h.layout.tiles.forEach((tile, i) =>
		{
			const at = board_moment(h.moves[i], tile, now_ms);

			if (at.light > 0)
				glow(g, on_screen(h, at));
		});
		return;
	}
	/* 3. all at rest: the kept picture, and over it what a press would write,
	 * what a click would do, and the playhead */
	kept.put(g, { layout: h.layout, left: h.left, top: h.top, plays: h.plays,
		w, h: tall, ratio, written: h.written }, draw);
	if (h.written.ghost)
		for (const { tile, s } of tiles)
			board_tile_ghost(g, tile, s, look);
	g.translate(-h.left, -h.top);
	const over = h.layout.tiles[h.over];

	if (over)
		board_head_draw(g, over, { index: h.over, says: calls.head_says() },
			look);
	if (h.mark)
		board_mark_draw(g, h.layout, h.mark, look);
	draw_head(g, h, look);
}

function head_bar(h: t_held): number
{
	return h.song ? sections_bar_at(h.timing, h.song.rate, h.head) : -1;
}

function draw_head(
	g: CanvasRenderingContext2D, h: t_held, look: t_look): void
{
	const at = point_of(h, head_bar(h));

	if (!at)
		return;
	g.fillStyle = look.head;
	g.fillRect(Math.round(at.x) - 1, at.y, 2, at.h);
}

/* lanes on each line */
function rows_of(h: t_held): number
{
	const { chart } = h.written;

	return chart ? games_rows(chart.game, chart.keys) : 1;
}

/* where in the song a point of the window is, null beside the bars. A
 * section's head stands for all of it */
function spot_at(h: t_held, x: number, y: number): t_spot | null
{
	if (!h.layout)
		return null;
	const at = { x: x + h.left, y: y + h.top };
	const over = board_head_at(h.layout, at.x, at.y);
	const tile = h.layout.tiles[over];
	const place = tile ? { tile: over, line: tile.lines[0] }
		: board_line_at(h.layout, at.x, at.y);

	if (!place)
		return null;
	return { ...spot_on(h, place, at), ...tile ? { hit: null, section: {
		from: timing_bar_tick(h.timing, tile.bar),
		to: timing_bar_tick(h.timing, tile.bar + tile.bars) } } : {} };
}

/* a point of the board, on one of its lines */
function spot_on(h: t_held, place: t_place,
	at: { readonly x: number; readonly y: number }): t_spot
{
	/* 1. how far along the line */
	const { line } = place, tile = h.layout!.tiles[place.tile];
	const share = (n: number): number => Math.min(1, Math.max(0, n));
	const part = share((at.x - tile.x - line.x) / line.w);
	const down = share((at.y - tile.y - line.y) / line.h);
	const bar = line.bar + line.bars * part, { chart } = h.written;
	const tick = timing_bar_tick(h.timing, bar);
	const long = timing_bar_tick(h.timing, Math.floor(bar) + 1)
		- timing_bar_tick(h.timing, Math.floor(bar));
	/* 2. a box is cut between its lines, so there the height counts */
	const base = {
		tick, reach: Math.max(REACH_PX, board_note_r(line, h.written))
			* (line.bars * long) / line.w,
		bar: line.bar + (board_is_box(line) ? down : line.bars * part),
	};

	/* over or under a row of notes a box can be started */
	const aside = Math.abs(down * line.h - board_flat(line))
		> board_note_r(line, h.written) + REACH_PX;

	if (!chart || (rows_of(h) === 1 && chart.game !== "catch"))
		return h.hand.cursor === "pick" && aside
			? { ...base, hit: null } : base;
	/* 3. with lanes, the height says which */
	const row = board_share_at(line, share(down));

	return { ...base, row, ...games_row_at(chart.game, chart.keys, row),
		hit: board_note_at(h.written, base, row) };
}

/* where on the board a bar is, `bar` may be a part of one */
function point_of(h: t_held, bar: number): t_rect | null
{
	const place = h.layout && board_line_of(h.layout, bar);

	if (!h.layout || !place)
		return null;
	const { line } = place, tile = h.layout.tiles[place.tile];

	return { w: 0, h: line.h, y: tile.y + line.y, x: tile.x + line.x
		+ ((bar - line.bar) / line.bars) * line.w };
}

/* where each new section was before: the place of the one its first bar was
 * in, as it is now */
function places_before(h: t_held, was: t_layout | null,
	now_ms: number): t_rect[]
{
	return h.layout!.tiles.map((tile) =>
	{
		const i = was?.tiles.findIndex(
			(t) => tile.bar >= t.bar && tile.bar < t.bar + t.bars) ?? -1;

		return was && i >= 0
			? board_moment(h.moves[i], was.tiles[i], now_ms).rect : tile;
	});
}

export function board_create(
	canvas: HTMLCanvasElement, calls: t_board_calls): t_board
{
	const h: t_held = {
		song: null, peaks: null, timing: { offset: 0, bpm: 120 }, cuts: null,
		parts: [],
		kind: "rows", layout: null, zoom: ZOOM_NONE, waves: new Map(),
		written: BOARD_EMPTY, mark: null,
		hand: { cursor: "", is_pen: false }, moves: [], left: 0, top: 0,
		ratio: 1, head: 0, plays: -1, over: -1, is_held: false, frame: 0,
	};
	const tools: t_tools = { glow: board_glow_create(calls.look),
		stamps: note_stamps_create(calls.look, () => h.ratio),
		kept: board_kept_create() };
	/* 1. one frame at a time, more only while something moves */
	const redraw = (): void =>
	{
		h.frame ||= requestAnimationFrame(() =>
		{
			h.frame = 0;
			paint(canvas, h, calls, tools);
			if (h.moves.length === 0)
				return;
			if (h.moves.every((m) => board_is_over(m, calls.now_ms())))
				h.moves = [];
			redraw();
		});
	};
	/* 2. everything in its place, for the cuts and the room there are */
	const lay_out = (): void =>
	{
		const { song, cuts, timing, zoom } = h;
		const room = { w: canvas.clientWidth, h: canvas.clientHeight };

		h.layout = null;
		h.over = -1;
		tools.kept.forget();
		h.waves.clear();
		if (song && cuts && room.w > 0 && room.h > 0)
			h.layout = board_layout(h.kind, { cuts, room, zoom,
				rows: rows_of(h),
				bars: sections_bars(timing, song.rate, song.mono.length) });
		scroll_to(canvas, h, h.left, h.top);
		redraw();
	};
	const slide = (change: () => void): void =>
	{
		const was = h.layout, now_ms = calls.now_ms();

		change();
		lay_out();
		h.moves = was && h.layout && !calls.is_still() && h.zoom.x === 1
			? board_slide(places_before(h, was, now_ms), now_ms) : [];
	};
	const fall = (): void =>
	{
		const blocks = calls.blocks();

		scroll_to(canvas, h, 0, 0);
		h.moves = calls.is_still() || !h.layout ? [] : board_fall(
			h.layout.tiles.map((tile, i) => ({
				x: blocks[i]?.x ?? tile.x, w: blocks[i]?.w ?? tile.w,
				y: -BLOCK_PX, h: BLOCK_PX,
			})), calls.now_ms());
		redraw();
	};

	/* 3. closer, or away; what is under the pointer stays there */
	const zoom_to = (times: number, x: number, y: number): void =>
	{
		const s = bars_of(h), line = h.layout?.tiles[0].lines[0];

		if (!s || !h.layout || !line)
			return;
		const tick = spot_at(h, x, y)?.tick;
		const at = tick === undefined
			? null : timing_bar_of(h.timing, tick) - 1e-9;
		const bar = Math.max(0, Math.floor(at ?? 0));
		const most = (s.at(bar + 1) - s.at(bar)) / ZOOM_IN_SAMPLES * h.zoom.x
			/ (line.w / line.bars);

		h.zoom = board_zoom(
			Math.max(ZOOM_OUT, Math.min(most, h.zoom.x * times)));
		h.moves = [];
		const was = { w: h.layout.w, h: h.layout.h };

		lay_out();
		const to = at === null ? null : point_of(h, Math.max(0, at));

		if (to)
			scroll_to(canvas, h, to.x - x, to.y + to.h / 2 - y);
		else
			scroll_to(canvas, h, (h.left + x) * h.layout.w / was.w - x,
				(h.top + y) * h.layout.h / was.h - y);
	};
	const move_to = (left: number, top: number): void =>
	{
		scroll_to(canvas, h, left, top);
		redraw();
	};

	board_pointer(canvas, {
		hand: () => h.hand,
		spot: (x, y) => spot_at(h, x, y),
		inside: (a, b) => h.layout && h.hand.cursor === "pick"
			? board_notes_in(h.layout, h.written, a, b) : [],
		scroll: () => ({ left: h.left, top: h.top }),
		scroll_to: move_to,
		wheel: (px, is_sideways) => is_sideways || h.kind === "line"
			? move_to(h.left + px, h.top) : move_to(h.left, h.top + px),
		zoom: zoom_to,
		press: calls.press, drag: calls.drag, release: calls.release,
		click: calls.click, snap: calls.snap, is_stroke: calls.is_stroke,
		room: () => ({ w: canvas.clientWidth, h: canvas.clientHeight }),
		trail: (a, b) => h.layout ? board_lines_crossed(h.layout, a, b).map(
			({ tile, line, from, to }) => [spot_on(h, { tile, line }, from),
				spot_on(h, { tile, line }, to)] as const) : [],
		point: (spot) =>
		{
			const place = spot?.section && h.layout && board_line_of(h.layout,
				timing_bar_of(h.timing, spot.section.from) + 1e-9);
			const over = place ? place.tile : -1;

			calls.point(spot);
			if (over !== h.over)
				redraw();
			h.over = over;
		},
		hold: (is_held) =>
		{
			h.is_held = is_held;
		},
	});
	new ResizeObserver(() =>
	{
		h.moves = h.layout ? h.moves : [];
		lay_out();
	}).observe(canvas);

	return {
		open: (song, peaks) =>
		{
			Object.assign(h, { song, peaks, cuts: null, layout: null,
				moves: [], left: 0, top: 0, head: 0, plays: -1, over: -1,
				zoom: ZOOM_NONE, mark: null });
			redraw();
		},
		set_sections: (timing, cuts, parts) =>
		{
			const is_first = h.cuts === null && cuts !== null;

			if (JSON.stringify(parts) !== JSON.stringify(h.parts))
			{
				h.parts = parts;
				tools.kept.forget();
				redraw();
			}
			if (timing === h.timing && String(cuts) === String(h.cuts))
				return;
			slide(() => Object.assign(h, { timing, cuts }));
			if (is_first)
				fall();
		},
		fall,
		arrange: (kind) => slide(() =>
		{
			Object.assign(h, { kind, left: 0, top: 0, zoom: ZOOM_NONE });
		}),
		set_written: (written) =>
		{
			const rows = rows_of(h);

			h.written = { ...written,
				...board_written(written.chart, h.written) };
			/* other lanes want other heights */
			if (h.layout && rows !== rows_of(h))
				lay_out();
			else if (h.layout)
				redraw();
		},
		set_mark: (mark) =>
		{
			if (mark?.bar === h.mark?.bar && mark?.is_join === h.mark?.is_join)
				return;
			h.mark = mark;
			redraw();
		},
		set_hand: (hand) =>
		{
			canvas.dataset.cursor = hand.cursor;
			h.hand = hand;
		},
		set_head: (sample, follow) =>
		{
			if (h.layout && !h.is_held)
				follow_head(canvas, h, sample, follow);
			h.head = sample;
			const place = h.layout && board_line_of(h.layout, head_bar(h));

			h.plays = place ? place.tile : -1;
			if (h.layout)
				redraw();
		},
	};
}

/* the playhead goes to `sample`: another section is brought into sight; one
 * too large for the window is turned like a page */
function follow_head(canvas: HTMLCanvasElement, h: t_held, sample: number,
	follow: boolean): void
{
	/* 1. where it was and where it will be */
	const bar_at = (at: number): number =>
		h.song ? sections_bar_at(h.timing, h.song.rate, at) : -1;
	const to = point_of(h, bar_at(sample)), was = point_of(h, bar_at(h.head));
	const place = h.layout && board_line_of(h.layout, bar_at(sample));
	const w = canvas.clientWidth, tall = canvas.clientHeight;
	const is_seen = (p: t_rect): boolean => p.x >= h.left && p.x <= h.left + w
		&& p.y + p.h > h.top && p.y < h.top + tall;

	if (!h.layout || !to || !place)
		return;
	const tile = h.layout.tiles[place.tile];
	/* 2. a whole section fits, or only the playhead can be shown */
	if (tile.w <= w && tile.h <= tall)
	{
		if (place.tile !== h.plays)
			show_tile(canvas, h, tile);
	}
	else if (!is_seen(to) && (place.tile !== h.plays
		|| (follow && was && is_seen(was))))
		scroll_to(canvas, h, to.x - HEAD_AT * w, to.y - (tall - to.h) / 2);
}

function show_tile(
	canvas: HTMLCanvasElement, h: t_held, tile: t_rect): void
{
	const over = (from: number, size: number, at: number, room: number)
		: number => from < at || from + size > at + room
		? from - Math.max(0, room - size) / 2 : at;

	scroll_to(canvas, h,
		over(tile.x, tile.w, h.left, canvas.clientWidth),
		over(tile.y, tile.h, h.top, canvas.clientHeight));
}
