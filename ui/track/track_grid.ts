// Which beat lines there is room for. Every kind of line (a beat, a bar, 2, 4,
// 8 bars, ...) comes in as its lines move apart, so that a zoom never shows
// more of them than the eye can part.
import { BAR_BEATS } from "../../shared/index.ts";

/* lines nearer than NONE_PX are not drawn; from FULL_PX on, at full strength */
const NONE_PX = 26;
const FULL_PX = 130;
/* the most a kind may have: a beat, a bar, and the owner's 8-bar row */
const BEAT_MOST = 0.5;
const BAR_MOST = 0.7;
const ROW_BEATS = 8 * BAR_BEATS;
/* room a bar's number needs, and has all its strength with */
const NUMBER_NONE_PX = 44;
const NUMBER_FULL_PX = 90;

export function track_ramp(px: number, none: number, full: number): number
{
	const u = Math.min(1, Math.max(0, (px - none) / (full - none)));

	return u * u * (3 - 2 * u);
}

/* the largest kind of line beat `n` is on, in beats: 1, a bar, 2 bars, ... */
export function track_grid_kind(n: number): number
{
	if (n % BAR_BEATS !== 0 || n === 0)
		return n === 0 ? Infinity : 1;
	let kind = BAR_BEATS;

	while (n % (2 * kind) === 0)
		kind *= 2;
	return kind;
}

/* the smallest kind with anything to draw, for a loop to step by */
export function track_grid_step(beat_px: number): number
{
	let kind = beat_px > NONE_PX ? 1 : BAR_BEATS;

	while (kind > 1 && kind * beat_px <= NONE_PX)
		kind *= 2;
	return kind;
}

/* how strong a kind's line and its number are, 0..1 */
export function track_grid_strength(
	kind: number, beat_px: number): { line: number; number: number }
{
	const px = kind * beat_px;
	const bar_most = kind >= ROW_BEATS ? 1 : BAR_MOST;
	const most = kind < BAR_BEATS ? BEAT_MOST : bar_most;

	return {
		line: most * track_ramp(px, NONE_PX, FULL_PX),
		number: kind < BAR_BEATS
			? 0 : track_ramp(px, NUMBER_NONE_PX, NUMBER_FULL_PX),
	};
}
