// The pointer on the board: with a hand that writes, a press goes to the pen;
// else a drag moves the board and a click is a click.
import type { t_hand, t_note, t_spot } from "../../shared/index.ts";

/* a press that moved less than this is a click */
const CLICK_PX = 3;
const ZOOM_PER_PX = 0.002;
/* a stroke that starts straight down stays on its beat, over all the lines it
 * goes to; so far to the side before it left the first one, it does not */
const DOWN_PX = 6;
const ASIDE_PX = 24;
/* held this near the edge the board comes along, px and px a frame */
const EDGE_PX = 30;
const EDGE_STEP = 14;
/* the wheel with Alt: px for one step */
const SNAP_PX = 40;

export type t_board_pointer =
{
	readonly hand: () => t_hand;
	/* where in the song a point of the canvas is, null beside the bars */
	readonly spot: (x: number, y: number) => t_spot | null;
	/* the notes in a box over the board, its corners with the scrolling */
	readonly inside: (a: t_corner, b: t_corner) => readonly t_note[];
	readonly scroll: () => { left: number; top: number };
	readonly scroll_to: (left: number, top: number) => void;
	/* the wheel without Ctrl, px */
	readonly wheel: (px: number, is_sideways: boolean) => void;
	readonly zoom: (times: number, x: number, y: number) => void;
	readonly point: (spot: t_spot | null) => void;
	readonly press: (spot: t_spot, is_right: boolean) => void;
	readonly drag: (spot: t_spot) => void;
	readonly release: () => void;
	/* the lines between two corners, each from where to where */
	readonly trail: (a: t_corner, b: t_corner) => t_spot["trail"];
	/* what is held goes over places, not to one */
	readonly is_stroke: () => boolean;
	readonly room: () => { readonly w: number; readonly h: number };
	/* a finer or a coarser grid */
	readonly snap: (by: 1 | -1) => void;
	readonly click: (spot: t_spot) => void;
	/* something is held: the board does not follow the playhead */
	readonly hold: (is_held: boolean) => void;
};

export type t_corner = { readonly x: number; readonly y: number };
type t_drag =
	/* from where, the last place it was on, and the corner before; and if it
	 * keeps to its beat: undefined while nobody can say */
	| { kind: "pen"; from: t_corner; spot: t_spot; last: t_corner;
		is_down?: boolean }
	| { kind: "pan"; x: number; y: number; left: number; top: number;
		has_moved: boolean };
type t_pen_drag = Extract<t_drag, { kind: "pen" }>;

/* a stroke's corner: straight down it stays where it started across */
function straight(d: t_pen_drag, to: t_corner): t_corner
{
	const dx = Math.abs(to.x - d.from.x), dy = Math.abs(to.y - d.from.y);

	if (d.is_down === undefined && Math.max(dx, dy) >= DOWN_PX)
		d.is_down = dy > 2 * dx;
	/* 1. it goes aside: it was not meant to be straight */
	if (d.is_down && dx > ASIDE_PX && dy < 2 * dx)
		d.is_down = false;
	return d.is_down === false ? to : { x: d.from.x, y: to.y };
}

/* how far the board comes along, held at an edge or past it */
function pull(at: number, size: number): number
{
	if (at < EDGE_PX)
		return -EDGE_STEP * Math.min(1, (EDGE_PX - at) / EDGE_PX);
	return at <= size - EDGE_PX ? 0
		: EDGE_STEP * Math.min(1, (at - size + EDGE_PX) / EDGE_PX);
}

export function board_pointer(
	canvas: HTMLCanvasElement, p: t_board_pointer): void
{
	const held: { drag: t_drag | null; frame: number; wheel: number } =
		{ drag: null, frame: 0, wheel: 0 };
	/* what the pen holds goes to a place of the window */
	const pen_to = (d: t_pen_drag, x: number, y: number,
		is_more: boolean): void =>
	{
		const { left, top } = p.scroll();
		const at = { x: x + left, y: y + top };
		const to = p.is_stroke() ? straight(d, at) : at;

		/* a box goes on beside the bars, a note stays where it was */
		d.spot = p.spot(to.x - left, y) ?? d.spot;
		p.drag({ ...d.spot, is_more, inside: p.inside(d.from, at),
			trail: p.trail(d.last, to) });
		d.last = to;
	};
	/* at an edge the board comes along, a frame at a time, as long as there
	 * is more of it */
	const follow = (d: t_pen_drag, x: number, y: number,
		is_more: boolean): void =>
	{
		cancelAnimationFrame(held.frame);
		const { w, h } = p.room(), was = p.scroll();
		const dx = pull(x, w), dy = pull(y, h);

		if (held.drag !== d || (dx === 0 && dy === 0))
			return;
		held.frame = requestAnimationFrame(() =>
		{
			p.scroll_to(was.left + dx, was.top + dy);
			const now = p.scroll();

			if (held.drag !== d
				|| (now.left === was.left && now.top === was.top))
				return;
			pen_to(d, x, y, is_more);
			follow(d, x, y, is_more);
		});
	};
	const let_go = (): t_drag | null =>
	{
		const was = held.drag;

		cancelAnimationFrame(held.frame);
		held.drag = null;
		p.hold(false);
		if (was?.kind === "pen")
			p.release();
		return was;
	};

	/* 1. the wheel: scroll, with Ctrl zoom, with Alt the grid */
	canvas.addEventListener("wheel", (e) =>
	{
		const is_sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
		const line_px = e.deltaMode === 1 ? 33 : 1;
		const px = (is_sideways ? e.deltaX : e.deltaY) * line_px;

		e.preventDefault();
		if (e.altKey)
		{
			held.wheel += px;
			if (Math.abs(held.wheel) >= SNAP_PX)
				p.snap(held.wheel < 0 ? 1 : -1);
			held.wheel = Math.abs(held.wheel) >= SNAP_PX ? 0 : held.wheel;
		}
		else if (e.ctrlKey)
			p.zoom(Math.exp(-px * ZOOM_PER_PX), e.offsetX, e.offsetY);
		else
			p.wheel(px, is_sideways || e.shiftKey);
		/* something else is under a pointer that rests */
		if (!held.drag)
			p.point(p.spot(e.offsetX, e.offsetY));
	}, { passive: false });
	canvas.addEventListener("contextmenu", (e) => e.preventDefault());
	/* 2. a press: the pen's, or the board is taken along */
	canvas.addEventListener("pointerdown", (e) =>
	{
		const spot = p.spot(e.offsetX, e.offsetY), { is_pen } = p.hand();

		if (held.drag || (e.button === 2 && !is_pen))
			return;
		e.preventDefault();
		canvas.setPointerCapture(e.pointerId);
		p.hold(true);
		if (is_pen && e.button !== 1 && spot)
		{
			const { left, top } = p.scroll();
			const from = { x: e.offsetX + left, y: e.offsetY + top };

			held.drag = { kind: "pen", spot, from, last: from };
			p.press({ ...spot, is_more: e.shiftKey }, e.button === 2);
			return;
		}
		held.drag = { kind: "pan", x: e.offsetX, y: e.offsetY,
			...p.scroll(), has_moved: false };
	});
	canvas.addEventListener("pointermove", (e) =>
	{
		const d = held.drag, spot = p.spot(e.offsetX, e.offsetY);

		if (!d)
			p.point(spot && { ...spot, is_more: e.shiftKey });
		else if (d.kind === "pen")
		{
			pen_to(d, e.offsetX, e.offsetY, e.shiftKey);
			follow(d, e.offsetX, e.offsetY, e.shiftKey);
		}
		if (d?.kind !== "pan")
			return;
		const dx = e.offsetX - d.x, dy = e.offsetY - d.y;

		d.has_moved ||= Math.hypot(dx, dy) >= CLICK_PX;
		if (d.has_moved)
			p.scroll_to(d.left - dx, d.top - dy);
	});
	/* 3. let go; a press that stayed is a click, the middle button's too */
	canvas.addEventListener("pointerup", (e) =>
	{
		const was = let_go(), spot = p.spot(e.offsetX, e.offsetY);

		if (was?.kind === "pan" && !was.has_moved && e.button !== 2 && spot)
			p.click(spot);
		p.point(spot);
	});
	canvas.addEventListener("pointercancel", let_go);
	canvas.addEventListener("pointerleave", () => p.point(null));
}
