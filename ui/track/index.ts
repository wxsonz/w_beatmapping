// The song as one track: scroll, zoom, bar 1 to drag, a click to seek. With a
// song in, it draws only when something changed (TS-10).
import type { t_peaks } from "../../core/peaks/index.ts";
import type { t_mark } from "../../core/sections/index.ts";
import type { t_hand, t_song, t_timing } from "../../shared/index.ts";
import { track_beam_create } from "./track_beam.ts";
import type { t_beam } from "./track_beam.ts";
import { track_draw } from "./track_draw.ts";
import type { t_look } from "./track_draw.ts";
import { FACE_S, track_face } from "./track_face.ts";
import
{
	track_bar_near, track_blocks, track_cut_near,
} from "./track_sections.ts";
import type { t_sections } from "./track_sections.ts";
import { track_trace } from "./track_trace.ts";
import
{
	TAG, track_view_clean, track_view_sample, track_view_snap, track_view_x,
	track_view_zoom,
} from "./track_view.ts";
import type { t_view } from "./track_view.ts";

export type { t_look } from "./track_draw.ts";
export
{
	TRACE_DOT_S, TRACE_MIDDLE, TRACE_ROUND_S, TRACE_TAIL_S,
} from "./track_trace.ts";

/* px either side of bar 1's line that take hold of it */
const GRAB_PX = 8;
/* a press that moved less than this is a click */
const CLICK_PX = 3;
const ZOOM_PER_PX = 0.002;
/* how long the dot takes to draw a new song */
const SWIPE_MS = 1300;
/* found sections blink this often; under 3 a second (WCAG 2.3.1) */
const BLINKS = 3;
const BLINK_MS = 420;
/* a place shown is this share of the screen from its left */
const SHOW_AT = 0.1;

type t_drag =
{
	kind: "offset" | "view" | "cut";
	from_x: number;
	from_y: number;
	/* the offset, the view's start, or which cut, when the drag began */
	from: number;
	has_moved: boolean;
};

type t_held =
{
	song: t_song | null;
	peaks: t_peaks | null;
	timing: t_timing;
	head: number;
	/* the song plays: nothing holds on to a head that runs */
	is_rolling: boolean;
	view: t_view;
	is_whole: boolean;
	drag: t_drag | null;
	/* the sections' first bars, null while they are not shown; and what a
	 * click would do to them */
	cuts: readonly number[] | null;
	roles: readonly string[];
	mark: t_mark | null;
	hand: t_track_hand;
	frame: number;
	/* drawing a new song in: when it began (0: at the next frame), how far
	 * it is */
	opened_ms: number;
	shown: number;
	/* when the ribbon began to blink (0: at the next frame), null: it does
	 * not; and whether it is lit now */
	blink_ms: number | null;
	is_lit: boolean;
	/* the same for the face of a search that failed */
	fail_ms: number | null;
	beam: t_beam;
};

/* `grabs_cuts`: a cut can be taken hold of and moved */
export type t_track_hand = Omit<t_hand, "is_pen">
	& { readonly grabs_cuts: boolean };

export type t_track_calls =
{
	readonly set_offset: (sample: number) => void;
	/* a click, and the pointer passing by: null when it leaves */
	readonly click: (sample: number) => void;
	readonly point: (sample: number | null) => void;
	/* a cut is taken hold of, then moved */
	readonly grab_cut: () => void;
	readonly move_cut: (i: number, bar: number) => void;
	readonly pixel_ratio: () => number;
	readonly look: t_look;
	/* the user asked for less motion */
	readonly is_still: () => boolean;
};

export type t_track =
{
	readonly open: (song: t_song, peaks: t_peaks) => void;
	readonly set_timing: (t: t_timing) => void;
	/* the bars to show them from; null: bar 1 can be dragged instead */
	readonly set_sections: (cuts: readonly number[] | null,
		roles: readonly string[]) => void;
	readonly set_mark: (mark: t_mark | null) => void;
	readonly set_hand: (hand: t_track_hand) => void;
	/* `follow`: turn the page when the head runs out of it */
	readonly set_head: (sample: number, follow: boolean) => void;
	/* the sections were found: they blink */
	readonly blink: () => void;
	/* a search failed: the dot makes a face */
	readonly fail: () => void;
	/* where each section is on the screen, px; empty when not shown */
	readonly blocks: () => { x: number; w: number }[];
	/* scroll there, if it is out of view */
	readonly show: (sample: number) => void;
	/* the whole song in view */
	readonly fit: () => void;
	readonly view: () => t_view;
};

function room_of(canvas: HTMLCanvasElement, h: t_held)
	: { width: number; length: number }
{
	return {
		width: canvas.clientWidth, length: h.song?.mono.length ?? 0,
	};
}

function sections_of(h: t_held): t_sections | null
{
	return h.song && h.cuts && {
		timing: h.timing, rate: h.song.rate, length: h.song.mono.length,
		view: h.view, cuts: h.cuts, roles: h.roles,
		mark: h.mark, is_lit: h.is_lit,
	};
}

/* on bar 1's line, or on its tag */
function is_on_bar_one(h: t_held, x: number, y: number): boolean
{
	const right = x - track_view_x(h.view, h.timing.offset);
	const is_tag = y >= TAG.top && y <= TAG.top + TAG.height;

	return right >= -GRAB_PX && right <= (is_tag ? TAG.width : GRAB_PX);
}

function paint(canvas: HTMLCanvasElement, h: t_held, calls: t_track_calls,
	now_ms: number): void
{
	const ratio = calls.pixel_ratio();
	const g = canvas.getContext("2d");
	const size = { w: canvas.clientWidth, h: canvas.clientHeight };

	/* 1. as sharp as the screen */
	if (canvas.width !== Math.round(size.w * ratio)
		|| canvas.height !== Math.round(size.h * ratio))
	{
		canvas.width = Math.round(size.w * ratio);
		canvas.height = Math.round(size.h * ratio);
	}
	if (!g)
		return;
	g.setTransform(ratio, 0, 0, ratio, 0, 0);
	g.fillStyle = calls.look.back;
	g.fillRect(0, 0, size.w, size.h);
	/* 2. the song, or the empty screen */
	if (h.song && h.peaks)
	{
		track_draw(g, size, {
			peaks: h.peaks, rate: h.song.rate, timing: h.timing,
			view: h.view, head: h.head, shown: h.shown,
			beam: h.beam, sections: sections_of(h),
		}, calls.look);
		const face = h.fail_ms === null ? null : track_face(
			size, (now_ms - h.fail_ms) / 1000, calls.is_still());

		if (face)
			h.beam(g, size, calls.look, face);
		return;
	}
	h.beam(g, size, calls.look,
		track_trace(size, calls.is_still() ? null : now_ms / 1000));
}

/* the ribbon's blink; true while it goes on */
function blink_on(h: t_held, is_still: boolean, now_ms: number): boolean
{
	if (h.blink_ms === null)
		return false;
	h.blink_ms ||= now_ms;
	const turns = (now_ms - h.blink_ms) / BLINK_MS;

	if (is_still || turns >= BLINKS)
		h.blink_ms = null;
	h.is_lit = h.blink_ms === null || turns % 1 >= 0.5;
	return h.blink_ms !== null;
}

/* the face; true while it is there */
function fail_on(h: t_held, now_ms: number): boolean
{
	if (h.fail_ms === null)
		return false;
	h.fail_ms ||= now_ms;
	if (now_ms - h.fail_ms >= FACE_S * 1000)
		h.fail_ms = null;
	return h.fail_ms !== null;
}

/* the dot drawing a new song in; true while there is more to move */
function move_on(h: t_held, is_still: boolean, now_ms: number): boolean
{
	if (is_still)
		h.shown = 1;
	if (!h.song)
		return !is_still;
	h.opened_ms ||= now_ms;
	if (h.shown < 1)
		h.shown = Math.min(1, (now_ms - h.opened_ms) / SWIPE_MS);
	return h.shown < 1;
}

/* what a press here takes hold of, and where that is now */
function hold(h: t_held, x: number, y: number)
	: Pick<t_drag, "kind" | "from">
{
	const s = sections_of(h);

	if (!s && is_on_bar_one(h, x, y))
		return { kind: "offset", from: h.timing.offset };
	const cut = s && h.hand.grabs_cuts ? track_cut_near(s, x, GRAB_PX) : 0;

	return cut > 0
		? { kind: "cut", from: cut } : { kind: "view", from: h.view.start };
}

/* bar 1 under the pointer; near a resting playhead it is on it, not with
 * Shift: that is the fine hand everywhere */
function drag_offset(
	h: t_held, d: t_drag, dx: number, is_fine: boolean): number
{
	const to = d.from + dx * h.view.per_px;

	return is_fine || h.is_rolling || !d.has_moved
		? to : track_view_snap(h.view, to, h.head);
}

/* the pointer with nothing held: its cursor says what a press would do */
function hover(canvas: HTMLCanvasElement, h: t_held, e: PointerEvent,
	calls: t_track_calls): void
{
	const { kind } = h.song
		? hold(h, e.offsetX, e.offsetY) : { kind: "view" };

	canvas.dataset.cursor = kind === "view" ? h.hand.cursor : "move_x";
	if (h.song)
		calls.point(kind === "view"
			? track_view_sample(h.view, e.offsetX) : null);
}

/* the pointer: hold something, move it, let go */
function listen_pointer(canvas: HTMLCanvasElement, h: t_held,
	calls: t_track_calls, look: (v: t_view) => void): void
{
	/* 1. press: what is under it */
	canvas.addEventListener("pointerdown", (e) =>
	{
		if (!h.song || e.button > 1)
			return;
		const held = e.button === 0 ? hold(h, e.offsetX, e.offsetY)
			: { kind: "view" as const, from: h.view.start };

		e.preventDefault();
		canvas.setPointerCapture(e.pointerId);
		h.drag = {
			...held, from_x: e.offsetX, from_y: e.offsetY, has_moved: false,
		};
		if (held.kind === "cut")
			calls.grab_cut();
	});
	/* 2. move: the offset, a cut, the view, or only the cursor */
	canvas.addEventListener("pointermove", (e) =>
	{
		const d = h.drag, s = sections_of(h);

		if (!d)
		{
			hover(canvas, h, e, calls);
			return;
		}
		const dx = e.offsetX - d.from_x;

		d.has_moved ||= Math.hypot(dx, e.offsetY - d.from_y) >= CLICK_PX;
		if (d.kind === "offset")
			calls.set_offset(drag_offset(h, d, dx, e.shiftKey));
		else if (s && d.kind === "cut" && d.has_moved)
			calls.move_cut(d.from, track_bar_near(s, e.offsetX)
				|| (dx < 0 ? 0 : Infinity));
		else if (d.kind !== "cut" && d.has_moved)
			look({ ...h.view, start: d.from - dx * h.view.per_px });
	});
	/* 3. let go: a press that stayed is a click */
	canvas.addEventListener("pointerup", (e) =>
	{
		const d = h.drag;

		h.drag = null;
		if (d && !d.has_moved && e.button === 0 && d.kind === "view")
			calls.click(track_view_sample(h.view, d.from_x));
		hover(canvas, h, e, calls);
	});
	canvas.addEventListener("pointercancel", () =>
	{
		h.drag = null;
	});
	canvas.addEventListener("pointerleave", () =>
	{
		calls.point(null);
	});
}

export function track_create(
	canvas: HTMLCanvasElement, bar: HTMLInputElement,
	calls: t_track_calls): t_track
{
	const h: t_held = {
		song: null, peaks: null, timing: { offset: 0, bpm: 120 }, head: 0,
		is_rolling: false,
		view: { start: 0, per_px: 1 }, is_whole: true, drag: null, frame: 0,
		cuts: null, roles: [], mark: null,
		hand: { cursor: "", grabs_cuts: false },
		opened_ms: 0, shown: 0, blink_ms: null, is_lit: true, fail_ms: null,
		beam: track_beam_create(),
	};
	const redraw = (): void =>
	{
		h.frame ||= requestAnimationFrame((now_ms) =>
		{
			h.frame = 0;
			const is_drawing = move_on(h, calls.is_still(), now_ms);
			const is_blinking = blink_on(h, calls.is_still(), now_ms);
			const is_failing = fail_on(h, now_ms);

			paint(canvas, h, calls, now_ms);
			if (is_drawing || is_blinking || is_failing)
				redraw();
		});
	};
	const look = (v: t_view): void =>
	{
		/* 1. the view, then the scroll bar under it */
		const room = room_of(canvas, h);

		h.view = track_view_clean(v, room);
		h.is_whole = h.view.start === 0
			&& h.view.per_px >= room.length / Math.max(1, room.width);
		const half = (room.width * h.view.per_px) / 2;

		bar.min = String(-half);
		bar.max = String(room.length - half);
		bar.value = String(h.view.start);
		redraw();
	};

	/* 2. wheel scrolls, with Ctrl it zooms at the pointer */
	canvas.addEventListener("wheel", (e) =>
	{
		const is_sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
		const line_px = e.deltaMode === 1 ? 33 : 1;
		const by = (is_sideways ? e.deltaX : e.deltaY) * line_px;

		e.preventDefault();
		if (e.ctrlKey)
			look(track_view_zoom(h.view, room_of(canvas, h), e.offsetX,
				Math.exp(by * ZOOM_PER_PX)));
		else
			look({ ...h.view, start: h.view.start + by * h.view.per_px });
	}, { passive: false });
	bar.addEventListener("input",
		() => look({ ...h.view, start: bar.valueAsNumber }));
	listen_pointer(canvas, h, calls, look);
	/* a whole song in view stays whole */
	new ResizeObserver(() => look(h.is_whole
		? { start: 0, per_px: Infinity } : h.view)).observe(canvas);

	return {
		open: (song, peaks) =>
		{
			h.song = song;
			h.peaks = peaks;
			h.fail_ms = null;
			h.drag = null;
			h.head = 0;
			h.opened_ms = 0;
			h.shown = 0;
			look({ start: 0, per_px: Infinity });
		},
		set_timing: (t) =>
		{
			h.timing = t;
			redraw();
		},
		set_sections: (cuts, roles) =>
		{
			if (cuts === h.cuts && String(roles) === String(h.roles))
				return;
			/* what is held is let go only when it is no longer there */
			h.drag = (cuts === null) === (h.cuts === null) ? h.drag : null;
			h.roles = roles;
			h.cuts = cuts;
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
			h.hand = hand;
			canvas.dataset.cursor = hand.cursor;
		},
		set_head: (sample, follow) =>
		{
			const right = track_view_sample(h.view, canvas.clientWidth);
			const ran_out = h.head <= right && sample > right;

			h.head = sample;
			h.is_rolling = follow;
			if (follow && ran_out && !h.drag)
				look({ ...h.view, start: sample });
			redraw();
		},
		blink: () =>
		{
			h.blink_ms = 0;
			redraw();
		},
		fail: () =>
		{
			h.fail_ms = 0;
			redraw();
		},
		blocks: () =>
		{
			const s = sections_of(h);

			return s ? track_blocks(s, canvas.clientWidth) : [];
		},
		show: (sample) =>
		{
			const x = track_view_x(h.view, sample);
			const width = canvas.clientWidth;

			if (x < 0 || x > width)
				look({ ...h.view,
					start: sample - SHOW_AT * width * h.view.per_px });
		},
		fit: () => look({ start: 0, per_px: Infinity }),
		view: () => h.view,
	};
}
