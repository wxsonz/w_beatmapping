// A drum's notes, thousands at a time: a small one is drawn once and then
// copied, and the smallest are one shape for each
// colour, filled once. A graphics card takes long over many copies.
import { MARK } from "../../core/games/index.ts";
import type { t_note } from "../../shared/index.ts";
import { BY_KIND, NOTE_BIG_R, NOTE_R, note_draw } from "./index.ts";
import type { t_note_at, t_note_colour, t_note_look } from "./index.ts";

/* larger ones are few, and are drawn: a copy between two px is a bit soft */
const STAMP_R = 14;
/* smaller ones have no rim and are dots. Without a graphics card larger dots
 * would take longer than copies */
const DOT_R = 4;

export type t_note_stamps =
{
	readonly put: (g: CanvasRenderingContext2D, note: t_note,
		at: t_note_at) => void;
	/* the dots put since the last time are only there after this */
	readonly end: (g: CanvasRenderingContext2D) => void;
};

/* dots, and rolls as thin as dots, gathered by their colour */
type t_dots = Map<t_note_colour, Path2D>;

function add_dot(dots: t_dots, colour: t_note_colour, at: t_note_at,
	r: number): void
{
	const shape = dots.get(colour) ?? new Path2D();
	const right = Math.max(at.x, at.to_x);

	dots.set(colour, shape);
	shape.moveTo(at.x, at.y + r);
	shape.arc(at.x, at.y, r, Math.PI / 2, -Math.PI / 2);
	shape.arc(right, at.y, r, -Math.PI / 2, Math.PI / 2);
	shape.closePath();
}

export function note_stamps_create(
	look: t_note_look, pixel_ratio: () => number): t_note_stamps
{
	/* all of one size: the board has only one at a time. This is asked for
	 * every note there is, so nothing is made to look one up */
	const kept = { r: 0, ratio: 0, small: new Map<string, ImageBitmap>(),
		big: new Map<string, ImageBitmap>() };
	const dots: t_dots = new Map();
	/* 1. one note in the middle of a sheet just as large, sharp on screen */
	const make = (note: t_note, r: number, ratio: number): ImageBitmap =>
	{
		const half = Math.ceil(r * NOTE_BIG_R / NOTE_R) + 1;
		const size = Math.ceil(2 * half * ratio);
		const o = new OffscreenCanvas(size, size).getContext("2d")!;

		o.scale(ratio, ratio);
		note_draw(o as unknown as CanvasRenderingContext2D, note,
			{ x: half, to_x: half, y: half, r }, look);
		return o.canvas.transferToImageBitmap();
	};

	/* 2. a dot waits for the others; what is larger is copied where it goes,
	 * a long one drawn */
	const put: t_note_stamps["put"] = (g, note, at) =>
	{
		const is_big = (note.marks & MARK.big) !== 0;
		const real_r = at.r * (is_big ? NOTE_BIG_R / NOTE_R : 1);

		if (real_r < DOT_R)
		{
			add_dot(dots, BY_KIND[note.kind] ?? "white", at, real_r);
			return;
		}
		if (note.to > note.at || at.to_x > at.x || at.r > STAMP_R)
		{
			note_draw(g, note, at, look);
			return;
		}
		const ratio = pixel_ratio();

		if (at.r !== kept.r || ratio !== kept.ratio)
		{
			Object.assign(kept, { r: at.r, ratio });
			kept.small.clear();
			kept.big.clear();
		}
		const of = is_big ? kept.big : kept.small;
		const stamp = of.get(note.kind) ?? make(note, at.r, ratio);

		of.set(note.kind, stamp);
		const size = stamp.width / ratio;
		const half = Math.ceil(at.r * NOTE_BIG_R / NOTE_R) + 1;

		g.drawImage(stamp, Math.round((at.x - half) * ratio) / ratio,
			Math.round((at.y - half) * ratio) / ratio, size, size);
	};

	return {
		put,
		end: (g) =>
		{
			for (const [colour, shape] of dots)
			{
				g.fillStyle = look[colour];
				g.fill(shape);
			}
			dots.clear();
		},
	};
}
