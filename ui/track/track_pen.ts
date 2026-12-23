// A new song is drawn by the dot of the empty screen: it swings between the
// highest and the lowest sample as it runs, and its line cools behind it.
import { peaks_range } from "../../core/peaks/index.ts";
import type { t_beam_line, t_point } from "./track_beam.ts";
import type { t_scene } from "./track_draw.ts";
import { track_view_sample } from "./track_view.ts";

/* px from one swing to the next, and how long the line behind stays lit */
const SWING_PX = 13;
const TAIL_PX = 460;

/* where the dot turns at swing `i`, as a level: up on even ones */
function level_at(s: t_scene, i: number): number
{
	const from = track_view_sample(s.view, i * SWING_PX);
	const [low, high] = peaks_range(
		s.peaks, from, from + SWING_PX * s.view.per_px) ?? [0, 0];

	return i % 2 === 0 ? high : low;
}

/* the dot at x = `edge` with its tail; `up` is px for a level of 1 */
export function track_pen(s: t_scene,
	at: { edge: number; mid: number; up: number }): t_beam_line
{
	const last = Math.max(1, Math.floor(at.edge / SWING_PX));
	const count = Math.min(last, Math.floor(TAIL_PX / SWING_PX));
	const turn = (i: number): t_point =>
		[i * SWING_PX, at.mid - level_at(s, i) * at.up];

	return {
		thick: 0.62, dot: { at: turn(last), big: 1 },
		parts: Array.from({ length: count }, (_, k) => ({
			at: [turn(last - k - 1), turn(last - k)],
			lit: 0.85 * (1 - k / count) ** 2,
		})),
	};
}
