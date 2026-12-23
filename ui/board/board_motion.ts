// How sections travel over the board: they fall out of the strip above it one
// after the other, or slide to where they belong now.
import type { t_rect } from "./board_layout.ts";

export type t_move =
{
	readonly from: t_rect;
	readonly start_ms: number;
	readonly ms: number;
	/* px it drifts aside on its way */
	readonly sway: number;
	/* it falls in the light; else it only slides */
	readonly is_fall: boolean;
};
export type t_moment =
{
	readonly rect: t_rect;
	/* 0: not begun, 1: there */
	readonly done: number;
	/* how fast it is, 1 at its start, and how bright its light is, 0..1 */
	readonly speed: number;
	readonly light: number;
};

const FALL_MS = 760;
const SLIDE_MS = 320;
/* from one to the next, and all of them at most */
const APART_MS = 95;
const ALL_APART_MS = 1100;
/* the light after it landed */
const GLOW_MS = 380;
/* chance: part of the wait for one, and px aside */
const CHANCE_WAIT = 0.6;
const CHANCE_SWAY = 46;
/* how far it goes past its place before it settles */
const OVER = 1.1;

/* -1..1, the same for the same number: no two sections alike, no clock */
function chance(n: number): number
{
	const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;

	return 2 * (x - Math.floor(x)) - 1;
}

export function board_fall(
	from: readonly t_rect[], now_ms: number): t_move[]
{
	const apart = Math.min(APART_MS, ALL_APART_MS / from.length);

	return from.map((rect, i) => ({
		from: rect, ms: FALL_MS, is_fall: true,
		start_ms: now_ms
			+ apart * Math.max(0, i + CHANCE_WAIT * chance(i + 1)),
		sway: CHANCE_SWAY * chance(i + 100),
	}));
}

export function board_slide(
	from: readonly t_rect[], now_ms: number): t_move[]
{
	return from.map((rect) => ({
		from: rect, ms: SLIDE_MS, is_fall: false, start_ms: now_ms, sway: 0,
	}));
}

export function board_moment(
	move: t_move | undefined, to: t_rect, now_ms: number): t_moment
{
	/* 1. how far on it is */
	if (!move)
		return { rect: to, done: 1, speed: 0, light: 0 };
	const since = now_ms - move.start_ms;
	const u = Math.min(1, Math.max(0, since / move.ms)), left = 1 - u;
	const calm = 1 - left ** 3;
	/* a fall goes a little too far and comes back */
	const fall = move.is_fall
		? 1 - left ** 3 * (1 + OVER) + OVER * left ** 2 : calm;
	const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
	/* 2. its place, and its light: bright on the way, then fading */
	const glow = Math.max(0, 1 - Math.max(0, since - move.ms) / GLOW_MS);

	return {
		done: u, speed: u > 0 ? left ** 2 : 0,
		light: move.is_fall && u > 0 ? glow : 0,
		rect: {
			x: mix(move.from.x, to.x, calm)
				+ move.sway * Math.sin(Math.PI * u) * left,
			y: mix(move.from.y, to.y, fall),
			w: mix(move.from.w, to.w, calm), h: mix(move.from.h, to.h, calm),
		},
	};
}

export function board_is_over(move: t_move, now_ms: number): boolean
{
	return now_ms >= move.start_ms + move.ms + (move.is_fall ? GLOW_MS : 0);
}
