// What can be done to the picked notes together: moved, copied, put
// somewhere, and which ones a drag over an empty place takes in.
import
{
	OSU_FIELD, games_row_of, games_rows,
} from "../../core/games/index.ts";
import { notes_move, notes_shift } from "../../core/notes/index.ts";
import type { t_chart, t_note, t_spot } from "../../shared/index.ts";

export type t_by =
	{ readonly ticks: number; readonly lanes: number;
		readonly x: number; readonly y: number };

/* on the field: as far as all of them can go */
function move_field(notes: readonly t_note[], by: t_by): t_note[]
{
	const all = notes.flatMap((n) => n.path);
	const room = (key: "x" | "y", most: number, want: number): number =>
		Math.round(Math.max(-Math.min(...all.map((p) => p[key])),
			Math.min(most - Math.max(...all.map((p) => p[key])), want)));

	if (all.length === 0 || (by.x === 0 && by.y === 0))
		return [...notes];
	const x = room("x", OSU_FIELD.w, by.x), y = room("y", OSU_FIELD.h, by.y);

	return notes.map((n) => ({ ...n,
		path: n.path.map((p) => ({ ...p, x: p.x + x, y: p.y + y })) }));
}

/* a square of panels: across and down, none over the edge */
function move_square(notes: readonly t_note[], by: number): t_note[]
{
	const down = Math.round(by / 4), across = by - 4 * down;
	const fits = notes.every(({ lane }) =>
	{
		const col = (lane & 3) + across, row = (lane >> 2) + down;

		return col >= 0 && col < 4 && row >= 0 && row < 4;
	});

	return fits ? notes.map((n) => ({ ...n, lane: n.lane + by })) : [...notes];
}

export function pen_move(chart: t_chart, notes: readonly t_note[], by: t_by,
	last: number): t_note[]
{
	/* 1. in time, then to other lanes or across the field */
	const { game } = chart;
	const timed = by.ticks === 0 ? [...notes]
		: notes_move(notes, { ticks: by.ticks, lanes: 0 }, { last, lanes: 99 });

	if (game === "osu" || game === "catch")
		return move_field(timed, game === "catch" ? { ...by, y: 0 } : by);
	if (by.lanes === 0 || games_rows(game, chart.keys) === 1)
		return timed;
	return game === "jubeat" ? move_square(timed, by.lanes)
		: notes_shift(timed, by.lanes, chart) ?? timed;
}

/* how far the pointer went, on the grid */
export function pen_by(from: t_spot, to: t_spot, step: number): t_by
{
	return {
		ticks: to.is_now ? 0 : Math.round((to.tick - from.tick) / step) * step,
		lanes: (to.lane ?? 0) - (from.lane ?? 0),
		x: (to.x ?? 0) - (from.x ?? 0), y: (to.y ?? 0) - (from.y ?? 0),
	};
}

/* the notes between two places: in time and lanes, or on the field those
 * that can be seen now */
export function pen_between(chart: t_chart, a: t_spot, b: t_spot): t_note[]
{
	const between = (n: number, one = 0, two = 0): boolean =>
		n >= Math.min(one, two) && n <= Math.max(one, two);

	/* 1. on a field: what is there now, inside the box */
	if (a.is_now)
		return chart.notes.filter((n) => n.path.length > 0
			&& Math.abs(n.at - a.tick) <= a.reach
			&& between(n.path[0].x, a.x, b.x)
			&& between(n.path[0].y, a.y, b.y));
	/* 2. along the song: in this time, on these lanes */
	const is_one = games_rows(chart.game, chart.keys) === 1
		&& chart.game !== "catch";

	return chart.notes.filter((n) => n.at <= Math.max(a.tick, b.tick)
		&& n.to >= Math.min(a.tick, b.tick)
		&& (is_one || a.row === undefined || Math.abs(games_row_of(chart.game,
			chart.keys, n) - ((a.row ?? 0) + (b.row ?? 0)) / 2)
			<= Math.abs((a.row ?? 0) - (b.row ?? 0)) / 2
				+ 0.5 / games_rows(chart.game, chart.keys)));
}

/* copies that start at a tick */
export function pen_paste(clip: readonly t_note[], at: number,
	last: number): t_note[]
{
	const first = Math.min(...clip.map((n) => n.at));

	return clip.map((n) => ({ ...n, at: n.at - first + at,
		to: n.to - first + at })).filter((n) => n.to <= last);
}
