// A drum's notes, thousands at a time: a small one is drawn once, and then its
// pixels are put on a sheet by hand, one line of the board at a time. Copies
// made by the browser cost far more, most of all with a graphics card.
import { MARK } from "../../core/games/index.ts";
import type { t_note } from "../../shared/index.ts";
import { NOTE_BIG_R, NOTE_R, note_draw } from "./index.ts";
import type { t_note_at, t_note_look } from "./index.ts";

/* larger ones are few, and are drawn: a copy between two px is a bit soft */
const STAMP_R = 14;

/* from a note's middle to its stamp's edge: room for a big one */
function half_of(r: number): number
{
	return Math.ceil(r * NOTE_BIG_R / NOTE_R) + 1;
}

export type t_note_stamps =
{
	readonly put: (g: CanvasRenderingContext2D, note: t_note,
		at: t_note_at) => void;
	/* what was put since the last time is only there after this */
	readonly end: (g: CanvasRenderingContext2D) => void;
};

/* its pixels as 0xaabbggrr. For each row four places in `px`: where it
 * begins, is solid from, is solid to, and ends */
export type t_stamp = { readonly wide: number; readonly high: number;
	readonly px: Uint32Array; readonly rows: Int32Array };
/* a stamp's left upper corner, px of the screen */
type t_put = { readonly stamp: t_stamp; readonly x: number;
	readonly y: number };
/* a small note's radius, how long the note is, and px of the screen in one */
type t_size = { readonly r: number; readonly long: number;
	readonly ratio: number };

/* one colour over another one */
function blend(over: number, under: number): number
{
	if (under === 0 || over >>> 24 === 255)
		return over;
	if (over === 0)
		return under;
	const a = over >>> 24, b = ((under >>> 24) * (255 - a)) / 255, all = a + b;
	const part = (shift: number): number => Math.round((((over >>> shift)
		& 255) * a + ((under >>> shift) & 255) * b) / all) << shift;

	return ((Math.round(all) << 24) | part(16) | part(8) | part(0)) >>> 0;
}

export function note_stamp(px: Uint32Array, wide: number): t_stamp
{
	const high = px.length / wide, rows = new Int32Array(4 * high);

	for (let y = 0; y < high; y++)
	{
		/* 1. what is not empty, and the solid part from its first px on */
		let from = y * wide, to = from + wide;

		while (from < to && px[from] === 0)
			from++;
		while (to > from && px[to - 1] === 0)
			to--;
		let first = from;

		while (first < to && px[first] >>> 24 < 255)
			first++;
		let last = first;

		while (last < to && px[last] >>> 24 === 255)
			last++;
		rows.set([from, first, last, to], 4 * y);
	}
	return { wide, high, px, rows };
}

/* a stamp on a sheet with `across` px in a row, from its place `start` on.
 * All the time goes here: a solid px is only copied, an empty one not seen */
export function note_stamp_on(sheet: Uint32Array, across: number,
	start: number, { wide, high, px, rows }: t_stamp): void
{
	for (let y = 0; y < high; y++)
	{
		const by = start + y * (across - wide), first = rows[4 * y + 1];
		const last = rows[4 * y + 2], to = rows[4 * y + 3];

		for (let i = rows[4 * y]; i < first; i++)
			sheet[i + by] = blend(px[i], sheet[i + by]);
		for (let i = first; i < last; i++)
			sheet[i + by] = px[i];
		for (let i = last; i < to; i++)
			sheet[i + by] = blend(px[i], sheet[i + by]);
	}
}

/* one note on a sheet just as large, sharp on screen */
function stamp_make(note: t_note, look: t_note_look,
	{ r, long, ratio }: t_size): t_stamp
{
	const half = half_of(r), wide = Math.ceil((2 * half + long) * ratio);
	const high = Math.ceil(2 * half * ratio);
	const g = new OffscreenCanvas(wide, high).getContext("2d",
		{ willReadFrequently: true })!;

	g.scale(ratio, ratio);
	note_draw(g as unknown as CanvasRenderingContext2D, note,
		{ x: half, to_x: half + long, y: half, r }, look);
	return note_stamp(new Uint32Array(
		g.getImageData(0, 0, wide, high).data.buffer), wide);
}

/* the stamps of one size: the board has only one at a time */
function stamps_kept(look: t_note_look):
	(note: t_note, size: t_size) => t_stamp
{
	const kept = { r: 0, ratio: 0, small: new Map<string, t_stamp>(),
		big: new Map<string, t_stamp>(), long: new Map<string, t_stamp>() };

	/* 1. this is asked for every note there is, so nothing is made to look a
	 * short one up; the few long ones have a name with their length */
	return (note, size) =>
	{
		const { r, ratio, long } = size;
		const is_big = (note.marks & MARK.big) !== 0;

		if (r !== kept.r || ratio !== kept.ratio)
		{
			Object.assign(kept, { r, ratio });
			for (const all of [kept.small, kept.big, kept.long])
				all.clear();
		}
		const short = is_big ? kept.big : kept.small;
		const of = long > 0 ? kept.long : short;
		const name = long > 0
			? `${note.kind} ${is_big} ${note.hits} ${long}` : note.kind;
		const stamp = of.get(name) ?? stamp_make(note, look, size);

		of.set(name, stamp);
		return stamp;
	};
}

/* the stamps on a sheet as large as all of them, and where it goes */
function sheet_of(puts: readonly t_put[])
	: { image: ImageData; x: number; y: number }
{
	let x = Infinity, y = Infinity, right = 0, low = 0;

	/* 1. all of them are on one line of the board */
	for (const put of puts)
	{
		x = Math.min(x, put.x);
		y = Math.min(y, put.y);
		right = Math.max(right, put.x + put.stamp.wide);
		low = Math.max(low, put.y + put.stamp.high);
	}
	/* 2. in their order, a later one over an earlier one */
	const image = new ImageData(right - x, low - y);
	const sheet = new Uint32Array(image.data.buffer);

	for (const put of puts)
		note_stamp_on(sheet, right - x,
			(put.y - y) * (right - x) + put.x - x, put.stamp);
	return { image, x, y };
}

export function note_stamps_create(
	look: t_note_look, pixel_ratio: () => number): t_note_stamps
{
	const stamp_of = stamps_kept(look), puts: t_put[] = [];
	const held: { on: OffscreenCanvasRenderingContext2D | null } =
		{ on: null };
	/* 1. the sheet goes over a canvas, so that what is under it stays. A new
	 * one each time: one that was just drawn from is copied when written on */
	const end = (g: CanvasRenderingContext2D): void =>
	{
		if (puts.length === 0)
			return;
		const { image, x, y } = sheet_of(puts), ratio = pixel_ratio();
		const { width: w, height: h } = image;

		const on = held.on ??= new OffscreenCanvas(1, 1).getContext("2d",
			{ willReadFrequently: true })!;

		if (on.canvas.width < w || on.canvas.height < h)
			Object.assign(on.canvas, { width: Math.max(w, on.canvas.width),
				height: Math.max(h, on.canvas.height) });
		on.putImageData(image, 0, 0);
		g.drawImage(on.canvas, 0, 0, w, h,
			x / ratio, y / ratio, w / ratio, h / ratio);
		puts.length = 0;
	};

	/* 2. a large one is drawn over those before it */
	return {
		end,
		put: (g, note, at) =>
		{
			if (at.r > STAMP_R)
			{
				end(g);
				note_draw(g, note, at, look);
				return;
			}
			const ratio = pixel_ratio(), half = half_of(at.r);
			const long = Math.max(0,
				Math.round((at.to_x - at.x) * ratio) / ratio);

			puts.push({ stamp: stamp_of(note, { r: at.r, long, ratio }),
				x: Math.round((at.x - half) * ratio),
				y: Math.round((at.y - half) * ratio) });
		},
	};
}
