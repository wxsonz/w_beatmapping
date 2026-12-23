// The notes of a taiko chart: always in order, never two in one place and
// none inside a roll or balloon, as the game's own format wants it.
import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_note } from "../../shared/index.ts";

/* parts of a beat a note can be set to */
export const NOTES_SNAPS = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48];
/* a roll is heard this often in a beat */
const ROLL_HITS = 4;

/* the nearest place on a grid of `step` ticks, from bar 1 to `last` */
export function notes_snap(tick: number, step: number, last: number): number
{
	const most = Math.floor(last / step) * step;

	return Math.max(0, Math.min(most, Math.round(tick / step) * step));
}

/* the next place on the grid either way, from anywhere */
export function notes_step(tick: number, step: number, by: 1 | -1): number
{
	const at = tick / step;

	return Math.max(0, step * (by > 0
		? Math.floor(at + 1e-3) + 1 : Math.ceil(at - 1e-3) - 1));
}

/* a note may start where a roll ends, not before */
function is_apart(a: t_note, b: t_note): boolean
{
	return a.at !== b.at && (a.at < b.at ? a.to <= b.at : b.to <= a.at);
}

/* with this one too, without those it is on top of */
export function notes_put(notes: readonly t_note[], one: t_note): t_note[]
{
	return [...notes.filter((n) => is_apart(n, one)), one]
		.sort((a, b) => a.at - b.at);
}

/* the note at a place: the nearest start within `reach`, else the roll or
 * balloon it is in */
export function notes_near(
	notes: readonly t_note[], tick: number, reach: number): t_note | null
{
	const far = (n: t_note): number => Math.abs(n.at - tick);
	const near = notes.filter((n) => far(n) <= reach)
		.sort((a, b) => far(a) - far(b))[0];

	return near ?? notes.find((n) => tick > n.at && tick < n.to) ?? null;
}

export type t_hit =
{
	readonly tick: number;
	readonly is_ka: boolean;
	readonly is_big: boolean;
};

/* what is heard when it is played: a roll and a balloon are many hits */
export function notes_hits(notes: readonly t_note[]): t_hit[]
{
	return notes.flatMap(({ kind, is_big, at, to, hits }) =>
	{
		const count = kind === "roll"
			? Math.max(1, Math.ceil((to - at) / BEAT_TICKS * ROLL_HITS))
			: Math.max(1, hits);

		return Array.from({ length: count }, (_, i) => ({
			tick: at + (to - at) * (i / count), is_ka: kind === "ka", is_big,
		}));
	});
}
