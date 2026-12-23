// The pointer on the board: with a hand that writes, a press goes to the pen;
// else a drag moves the board and a click is a click.
import type { t_hand, t_note, t_spot } from "../../shared/index.ts";

/* a press that moved less than this is a click */
const CLICK_PX = 3;
const ZOOM_PER_PX = 0.002;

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
	readonly click: (spot: t_spot) => void;
	/* something is held: the board does not follow the playhead */
	readonly hold: (is_held: boolean) => void;
};

export type t_corner = { readonly x: number; readonly y: number };
type t_drag =
	/* from where, and the last place it was on */
	| { kind: "pen"; from: t_corner; spot: t_spot }
	| { kind: "pan"; x: number; y: number; left: number; top: number;
		has_moved: boolean };

export function board_pointer(
	canvas: HTMLCanvasElement, p: t_board_pointer): void
{
	const held: { drag: t_drag | null } = { drag: null };
	const let_go = (): t_drag | null =>
	{
		const was = held.drag;

		held.drag = null;
		p.hold(false);
		if (was?.kind === "pen")
			p.release();
		return was;
	};

	/* 1. the wheel: scroll, with Ctrl zoom */
	canvas.addEventListener("wheel", (e) =>
	{
		const is_sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
		const line_px = e.deltaMode === 1 ? 33 : 1;
		const px = (is_sideways ? e.deltaX : e.deltaY) * line_px;

		e.preventDefault();
		if (e.ctrlKey)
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

			held.drag = { kind: "pen", spot,
				from: { x: e.offsetX + left, y: e.offsetY + top } };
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
			p.point(spot);
		else if (d.kind === "pen")
		{
			/* a box goes on beside the bars, a note stays where it was */
			const { left, top } = p.scroll();

			d.spot = spot ?? d.spot;
			p.drag({ ...d.spot, is_more: e.shiftKey, inside: p.inside(d.from,
				{ x: e.offsetX + left, y: e.offsetY + top }) });
		}
		if (d?.kind !== "pan")
			return;
		const dx = e.offsetX - d.x, dy = e.offsetY - d.y;

		d.has_moved ||= Math.hypot(dx, dy) >= CLICK_PX;
		if (d.has_moved)
			p.scroll_to(d.left - dx, d.top - dy);
	});
	/* 3. let go; a press that stayed is a click */
	canvas.addEventListener("pointerup", (e) =>
	{
		const was = let_go(), spot = p.spot(e.offsetX, e.offsetY);

		if (was?.kind === "pan" && !was.has_moved && e.button === 0 && spot)
			p.click(spot);
		p.point(spot);
	});
	canvas.addEventListener("pointercancel", let_go);
	canvas.addEventListener("pointerleave", () => p.point(null));
}
