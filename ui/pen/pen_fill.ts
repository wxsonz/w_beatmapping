// One click for many notes: the same place in every beat of a section or of
// the song. Where all of them are there already, it takes them away.
import type { t_chart, t_note, t_spot } from "../../shared/index.ts";
import type { t_making } from "./pen_make.ts";
import { pen_at, pen_fresh, pen_is_same, pen_news } from "./pen_stroke.ts";
import { games_voice } from "../../core/games/index.ts";

export type t_filled =
{
	/* what is new, or what goes */
	readonly notes: readonly t_note[];
	readonly is_erase: boolean;
	/* the one at the pointer, for the picture of one moment */
	readonly note: t_note;
};

/* `ticks`: the places it goes to */
export function pen_fill(m: t_making, spot: t_spot,
	ticks: readonly number[]): t_filled | null
{
	/* 1. the one pointed at stays where the pointer is, the others go where
	 * notes without a place go; fruit fall in one line */
	const { chart } = m, on = Math.round(spot.tick / m.step) * m.step;
	const is_field = chart.game === "osu";
	const all = pen_news(m, ticks.map((tick) => ({ ...spot, tick,
		x: is_field && tick !== on ? undefined : spot.x })));
	const fresh = pen_fresh(m, all);

	if (all.length === 0)
		return null;
	const note = all.find((n) => n.at === on) ?? all[0];

	if (fresh.length > 0)
		return { notes: fresh, note, is_erase: false };
	/* 2. nothing new: the same ones go */
	const key = (n: t_note): string =>
		`${n.at} ${games_voice(chart.game, n)}`;
	const keys = new Set(all.map(key));
	const gone = pen_at(chart, all).filter((n) => keys.has(key(n))
		&& pen_is_same(m, n));

	return gone.length > 0 ? { notes: gone, is_erase: true,
		note: gone.find((n) => n.at === on) ?? gone[0] } : null;
}

/* the notes that start in a section */
export function pen_inside(chart: t_chart,
	{ from, to }: { readonly from: number; readonly to: number }): t_note[]
{
	return chart.notes.filter((n) => n.at >= from && n.at < to);
}
