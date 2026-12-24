// The stretch of song on screen, as plain numbers: scroll, zoom, places.

export type t_view =
{
	/* the sample at the left edge; before 0 there is nothing */
	readonly start: number;
	/* samples in one pixel */
	readonly per_px: number;
};

/* the track's width, px, and the song's length, samples */
export type t_room = { readonly width: number; readonly length: number };

/* bar 1's tag, px: a grip to drag it by; the sections' ribbon is as high */
export const TAG = { top: 26, width: 68, height: 24 } as const;
/* the closest zoom: 20 px a sample */
const PER_PX_MIN = 0.05;

/* bar 1 this near the playhead jumps onto it, px */
const SNAP_PX = 9;

/* where bar 1 is dragged to, or the playhead when that is near */
export function track_view_snap(v: t_view, to: number, head: number): number
{
	return Math.abs(to - head) <= SNAP_PX * v.per_px ? head : to;
}

/* held to what makes sense: out to the whole song, and half a screen of
 * nothing at either end */
export function track_view_clean(v: t_view, room: t_room): t_view
{
	const out = Math.max(PER_PX_MIN, room.length / Math.max(1, room.width));
	const per_px = Math.min(out, Math.max(PER_PX_MIN, v.per_px));
	const half = (room.width * per_px) / 2;

	return {
		per_px,
		start: Math.min(room.length - half, Math.max(-half, v.start)),
	};
}

export function track_view_sample(v: t_view, x: number): number
{
	return v.start + x * v.per_px;
}

export function track_view_x(v: t_view, sample: number): number
{
	return (sample - v.start) / v.per_px;
}

/* `times` more samples a pixel; the sample under `x` stays under it */
export function track_view_zoom(
	v: t_view, room: t_room, x: number, times: number): t_view
{
	const under = track_view_sample(v, x);
	const { per_px } = track_view_clean(
		{ start: v.start, per_px: v.per_px * times }, room);

	return track_view_clean({ start: under - x * per_px, per_px }, room);
}
