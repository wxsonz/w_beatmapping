// A drum's note drawn once and then copied: thousands of small ones are on the
// board at a time, and a copy costs far less than its circles.
import { MARK } from "../../core/games/index.ts";
import type { t_note } from "../../shared/index.ts";
import { NOTE_BIG_R, NOTE_R, note_draw } from "./index.ts";
import type { t_note_at, t_note_look } from "./index.ts";

/* larger ones are few, and are drawn: a copy between two px is a bit soft */
const STAMP_R = 14;

export type t_note_stamps = (g: CanvasRenderingContext2D, note: t_note,
	at: t_note_at) => void;

export function note_stamps_create(
	look: t_note_look, pixel_ratio: () => number): t_note_stamps
{
	/* all of one size: the board has only one at a time. This is asked for
	 * every note there is, so nothing is made to look one up */
	const kept = { r: 0, ratio: 0, small: new Map<string, ImageBitmap>(),
		big: new Map<string, ImageBitmap>() };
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

	/* 2. copied where it goes; a long one is drawn */
	return (g, note, at) =>
	{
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
		const of = (note.marks & MARK.big) === 0 ? kept.small : kept.big;
		const stamp = of.get(note.kind) ?? make(note, at.r, ratio);

		of.set(note.kind, stamp);
		const size = stamp.width / ratio;
		const half = Math.ceil(at.r * NOTE_BIG_R / NOTE_R) + 1;

		g.drawImage(stamp, Math.round((at.x - half) * ratio) / ratio,
			Math.round((at.y - half) * ratio) / ratio, size, size);
	};
}
