// The board's picture, kept: while a song plays or the pointer moves only the
// playhead and one note change, so what is under them is copied, not drawn.
import type { t_layout } from "./board_layout.ts";
import type { t_written } from "./board_notes.ts";

/* all that the picture is made from */
export type t_kept_of =
{
	readonly layout: t_layout;
	readonly left: number;
	readonly top: number;
	readonly plays: number;
	readonly w: number;
	readonly h: number;
	readonly ratio: number;
	readonly written: t_written;
};
export type t_kept =
{
	readonly put: (g: CanvasRenderingContext2D, of: t_kept_of,
		draw: (g: CanvasRenderingContext2D) => void) => void;
	/* the next one is drawn, whatever it is made from */
	readonly forget: () => void;
};

/* whether a picture of one is a picture of the other: the note a press would
 * write is drawn over it, the one an eraser would take is not */
export function board_is_kept(a: t_kept_of, b: t_kept_of): boolean
{
	const erased = ({ ghost }: t_written): unknown =>
		(ghost?.is_erase ? ghost.note : null);
	const same = (["layout", "left", "top", "plays", "w", "h",
		"ratio"] as const).every((key) => a[key] === b[key]);

	return same && (["chart", "timing", "snap"] as const)
		.every((key) => a.written[key] === b.written[key])
		&& a.written.picked.size === b.written.picked.size
		&& [...a.written.picked].every((n) => b.written.picked.has(n))
		&& erased(a.written) === erased(b.written);
}

export function board_kept_create(): t_kept
{
	const held: { of: t_kept_of | null; g: CanvasRenderingContext2D | null } =
		{ of: null, g: null };

	return {
		put: (g, of, draw) =>
		{
			/* 1. drawn when it is made from something else */
			if (!held.of || !held.g || !board_is_kept(held.of, of))
			{
				held.g ??= new OffscreenCanvas(1, 1).getContext("2d",
					{ alpha: false }) as unknown as CanvasRenderingContext2D;
				if (held.g.canvas.width !== of.w
					|| held.g.canvas.height !== of.h)
					Object.assign(held.g.canvas, { width: of.w, height: of.h });
				held.g.setTransform(of.ratio, 0, 0, of.ratio, 0, 0);
				draw(held.g);
				held.of = of;
			}
			/* 2. copied px by px */
			g.save();
			g.setTransform(1, 0, 0, 1, 0, 0);
			g.drawImage(held.g.canvas, 0, 0);
			g.restore();
		},
		forget: () =>
		{
			held.of = null;
		},
	};
}
