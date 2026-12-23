// How a note looks, the same on the lane and on the board. The sizes are the
// drum game's own: a beat of the lane is 250 px, a note's radius 35, a big 53.
import type { t_note } from "../../shared/index.ts";

export const NOTE_R = 35;
export const NOTE_BIG_R = 53;
const FULL = 2 * Math.PI;
/* the white rim, of the radius; none on a note smaller than this, px */
const RIM = 0.13;
const RIM_FROM = 5;
/* a balloon's number, of the radius; none under this many px */
const WORDS = 0.8;
const WORDS_FROM = 9;

export type t_note_look =
{
	readonly don: string;
	readonly ka: string;
	readonly roll: string;
	readonly balloon: string;
	readonly note_rim: string;
	readonly note_ink: string;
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

export function note_draw(g: CanvasRenderingContext2D, note: t_note,
	at: t_note_at, look: t_note_look): void
{
	const r = at.r * (note.is_big ? NOTE_BIG_R / NOTE_R : 1);
	const rim = r >= RIM_FROM ? r * RIM : 0;
	const { x, y, to_x } = at, right = Math.max(x, to_x);

	/* 1. the body: round, or stretched to where it ends */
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
	g.fillStyle = look[note.kind];
	g.fill();
	/* 2. a long one has a head to hold, a balloon how often to hit it */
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
