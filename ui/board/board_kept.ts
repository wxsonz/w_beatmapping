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
/* what is to be drawn: from the top of the window, px */
export type t_strip = { readonly from: number; readonly to: number };
export type t_kept =
{
	/* `draw` is asked for the part that is not there yet */
	readonly put: (g: CanvasRenderingContext2D, of: t_kept_of,
		draw: (g: CanvasRenderingContext2D, strip: t_strip) => void) => void;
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

/* only scrolled up or down, by whole px of the screen: the part that comes
 * into sight. null: all of it has to be drawn */
export function board_strip(was: t_kept_of, now: t_kept_of): t_strip | null
{
	const px = (now.top - was.top) * now.ratio, by = Math.round(px);
	const high = now.h / now.ratio, step = Math.abs(by) / now.ratio;

	if (by === 0 || Math.abs(px - by) > 1e-3 || Math.abs(by) >= now.h
		|| !board_is_kept({ ...was, top: now.top }, now))
		return null;
	return by > 0 ? { from: high - step, to: high } : { from: 0, to: step };
}

export function board_kept_create(): t_kept
{
	const held: { of: t_kept_of | null; g: CanvasRenderingContext2D | null } =
		{ of: null, g: null };
	/* 1. a picture of the right size, empty when it was not */
	const sheet = (of: t_kept_of): CanvasRenderingContext2D =>
	{
		held.g ??= new OffscreenCanvas(1, 1).getContext("2d",
			{ alpha: false }) as unknown as CanvasRenderingContext2D;
		if (held.g.canvas.width !== of.w || held.g.canvas.height !== of.h)
			Object.assign(held.g.canvas, { width: of.w, height: of.h });
		held.g.setTransform(1, 0, 0, 1, 0, 0);
		return held.g;
	};

	return {
		put: (g, of, draw) =>
		{
			/* 2. made from something else: moved, or drawn whole */
			if (!held.of || !board_is_kept(held.of, of))
			{
				const strip = held.of && board_strip(held.of, of);
				const { from, to } = strip ?? { from: 0, to: of.h / of.ratio };
				const on = sheet(of);

				if (strip)
					on.drawImage(on.canvas, 0,
						Math.round((held.of!.top - of.top) * of.ratio));
				on.scale(of.ratio, of.ratio);
				on.save();
				on.beginPath();
				on.rect(0, from, of.w / of.ratio, to - from);
				on.clip();
				draw(on, { from, to });
				on.restore();
				held.of = of;
			}
			/* 3. copied px by px */
			g.save();
			g.setTransform(1, 0, 0, 1, 0, 0);
			g.drawImage(held.g!.canvas, 0, 0);
			g.restore();
		},
		forget: () =>
		{
			held.of = null;
		},
	};
}
