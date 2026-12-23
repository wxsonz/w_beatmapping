// How a note looks, the same on the stage and on the board: its colour in each
// game, and a drum's note. The drum's sizes are the drum game's own: a beat of
// the lane is 250 px, a note's radius 35, a big 53.
import { MARK, SDVX } from "../../core/games/index.ts";
import type { t_chart, t_note } from "../../shared/index.ts";

export { note_stamps_create } from "./note_stamps.ts";
export type { t_note_stamps } from "./note_stamps.ts";

export const NOTE_R = 35;
export const NOTE_BIG_R = 53;
const FULL = 2 * Math.PI;
/* the white rim, of the radius; none on a note smaller than this, px */
const RIM = 0.13;
const RIM_FROM = 5;
/* a balloon's number, of the radius; none under this many px */
const WORDS = 0.8;
const WORDS_FROM = 9;

/* every colour a note can have; ui/theme.css has them as --note-... */
export const NOTE_COLOURS = ["don", "ka", "roll", "balloon", "white", "blue",
	"gold", "pink", "orange", "cyan", "magenta", "green"] as const;
export type t_note_colour = typeof NOTE_COLOURS[number];
export type t_note_look = Readonly<Record<t_note_colour, string>> &
{
	readonly note_rim: string;
	readonly note_ink: string;
	/* around what is picked */
	readonly note_pick: string;
	readonly font: string;
};
export type t_note_at =
{
	readonly x: number;
	readonly y: number;
	/* of a small note */
	readonly r: number;
	/* where a roll or balloon ends */
	readonly to_x: number;
};

export const BY_KIND: Partial<Record<t_note["kind"], t_note_colour>> =
{
	don: "don", ka: "ka", roll: "roll", balloon: "balloon",
	circle: "blue", slider: "green", spinner: "magenta",
	fruit: "green", stream: "cyan", bananas: "gold",
	tap: "pink", hold: "pink", slide: "cyan", touch: "blue",
	touch_hold: "green",
};

export function note_colour(
	{ game, keys }: Pick<t_chart, "game" | "keys">, note: t_note)
	: t_note_colour
{
	/* 1. columns: every second one, and the middle */
	if (game === "mania")
	{
		const from_edge = Math.min(note.lane, keys - 1 - note.lane);

		if (keys % 2 === 1 && note.lane === keys >> 1)
			return "gold";
		return from_edge % 2 === 0 ? "white" : "blue";
	}
	/* 2. an arcade's own */
	if (game === "sdvx" && note.kind === "laser")
		return note.lane === SDVX.laser ? "cyan" : "magenta";
	if (game === "sdvx")
		return note.lane >= SDVX.fx ? "orange" : "white";
	if (game === "jubeat")
		return note.kind === "hold" ? "orange" : "gold";
	if (game === "maimai" && note.lane < 8 && (note.marks & MARK.brk) !== 0)
		return "orange";
	return BY_KIND[note.kind] ?? "white";
}

/* a drum's note: round, or stretched to where it ends */
export function note_draw(g: CanvasRenderingContext2D, note: t_note,
	at: t_note_at, look: t_note_look): void
{
	const is_big = (note.marks & MARK.big) !== 0;
	const r = at.r * (is_big ? NOTE_BIG_R / NOTE_R : 1);
	const rim = r >= RIM_FROM ? r * RIM : 0;
	const { x, y, to_x } = at, right = Math.max(x, to_x);

	/* 1. the body */
	g.beginPath();
	g.arc(x, y, r, FULL / 4, -FULL / 4);
	g.arc(right, y, r, -FULL / 4, FULL / 4);
	g.closePath();
	g.fillStyle = look.note_rim;
	g.fill();
	g.beginPath();
	g.arc(x, y, r - rim, FULL / 4, -FULL / 4);
	g.arc(right, y, r - rim, -FULL / 4, FULL / 4);
	g.closePath();
	g.fillStyle = look[BY_KIND[note.kind] ?? "white"];
	g.fill();
	/* 2. a ka is told from a don without its colour: a ring in it */
	if (note.kind === "ka" && r >= RIM_FROM)
	{
		g.beginPath();
		g.arc(x, y, r * 0.42, 0, FULL);
		g.lineWidth = r * 0.12;
		g.strokeStyle = look.note_rim;
		g.stroke();
	}
	/* 3. a long one has a head to hold, a balloon how often to hit it */
	if (right === x || r < RIM_FROM)
		return;
	g.beginPath();
	g.arc(x, y, r - rim, 0, FULL);
	g.fillStyle = look.note_rim;
	g.globalAlpha *= 0.4;
	g.fill();
	g.globalAlpha /= 0.4;
	if (note.kind !== "balloon" || r < WORDS_FROM)
		return;
	g.fillStyle = look.note_ink;
	g.font = `${r * WORDS}px ${look.font}`;
	g.textAlign = "center";
	g.fillText(String(note.hits), x, y + r * WORDS * 0.36);
	g.textAlign = "start";
}
