// Notes as in a mirror, and moved from lane to lane, as each game's lanes lie:
// in a row, around a ring, or in a square.
import { MAIMAI, OSU_FIELD, SDVX } from "../games/index.ts";
import { ways_flip, ways_turn } from "../ways/index.ts";
import type { t_game, t_note, t_point } from "../../shared/index.ts";

function flip_x(path: readonly t_point[], wide: number): t_point[]
{
	return path.map((p) => ({ ...p, x: wide - p.x }));
}

/* an area of maimai's glass: A and B lie as the buttons, D and E between */
function area_of(lane: number): { from: number; is_between: boolean } | null
{
	const { a, b, c, d, e } = MAIMAI;

	if (lane === c)
		return null;
	const from = [a, e, d, b, 0].find((one) => lane >= one)!;

	return { from, is_between: from === d || from === e };
}

function flip_glass(note: t_note): t_note
{
	const area = area_of(note.lane);

	if (!area)
		return note;
	const i = note.lane - area.from;
	const to = area.is_between ? (8 - i) % 8 : 7 - i;

	return { ...note, lane: area.from + to, shape: ways_flip(note.shape) };
}

/* a tail 0..2 is to the left or right, 3..5 above or below */
function flip_panel(note: t_note): t_note
{
	const tail = Number(note.shape);

	return { ...note, lane: note.lane - (note.lane & 3) + 3 - (note.lane & 3),
		shape: note.shape !== "" && tail < 3 ? String(2 - tail) : note.shape };
}

function flip_arcade(note: t_note): t_note
{
	const pair = note.lane < SDVX.laser ? SDVX.fx : SDVX.laser;
	const sum = note.lane < SDVX.fx ? 3 : 2 * pair + 1;

	return { ...note, lane: sum - note.lane,
		path: flip_x(note.path, SDVX.laser_most) };
}

/* left is right; on a drum, skin is rim */
export function notes_flip(
	notes: readonly t_note[], game: t_game, keys: number): t_note[]
{
	return notes.map((note) =>
	{
		/* 1. across a field, over columns, or as the machine is built */
		if (game === "osu" || game === "catch")
			return { ...note, path: flip_x(note.path, OSU_FIELD.w) };
		if (game === "mania")
			return { ...note, lane: keys - 1 - note.lane };
		if (game === "sdvx")
			return flip_arcade(note);
		if (game === "jubeat")
			return flip_panel(note);
		if (game === "maimai")
			return flip_glass(note);
		/* 2. a drum has no sides: its two colours change */
		if (note.kind !== "don" && note.kind !== "ka")
			return note;
		return { ...note, kind: note.kind === "don" ? "ka" : "don" };
	});
}

/* so many lanes on, where the kind has them; null when one has no such lane.
 * The ring goes round, and what is drawn on it with it */
export function notes_shift(notes: readonly t_note[], by: number,
	{ game, keys }: { readonly game: t_game; readonly keys: number })
	: t_note[] | null
{
	/* 1. the ring */
	if (game === "maimai")
		return notes.map((note) =>
		{
			const area = area_of(note.lane);

			return !area ? note : { ...note,
				lane: area.from + (((note.lane - area.from + by) % 8) + 8) % 8,
				shape: ways_turn(note.lane, note.shape, by) };
		});
	/* 2. a row of lanes, for an arcade three rows */
	const row = (at: number): number =>
		[SDVX.fx, SDVX.laser, 8].findIndex((end) => at < end);
	const fits = (from: number, to: number): boolean =>
	{
		if (game === "sdvx")
			return to >= 0 && row(from) === row(to);
		return to >= 0 && to < (game === "jubeat" ? 16 : keys);
	};

	return notes.every((n) => fits(n.lane, n.lane + by))
		? notes.map((n) => ({ ...n, lane: n.lane + by })) : null;
}
