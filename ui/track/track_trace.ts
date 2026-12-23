// The empty screen's trace: a dot in the middle that, once a second, whirls out
// into a pair of notes for a blink and falls back. Never twice the same.
import type { t_beam_line, t_point } from "./track_beam.ts";

type t_size = { readonly w: number; readonly h: number };

/* one round, s: a dot, whirling out, the notes, falling back */
export const TRACE_DOT_S = 0.5;
const OUT_S = 0.13;
const NOTES_S = 0.2;
const BACK_S = 0.17;
export const TRACE_ROUND_S = TRACE_DOT_S + OUT_S + NOTES_S + BACK_S;
/* once round the notes, too fast to see: the eye gets a line. How long that
 * line stays lit is a little more than once round */
const LAP_S = 0.06;
export const TRACE_TAIL_S = 0.075;
/* the line is cut into parts of one brightness, each of so many steps */
const PARTS = 64;
const STEPS = 4;
/* the dot swells by this much before it bursts */
const SWELL = 0.55;
/* the notes' height and their middle, as shares of the screen's */
const TALL = 0.36;
export const TRACE_MIDDLE = 0.37;
/* in note heights: the middle of a head, its size, the circle's */
const HEAD_X = 0.42;
const HEAD_RX = 0.19;
const HEAD_RY = 0.14;
const CIRCLE = 0.5;
/* the notes reach from the beam, 1 up, to under the heads: this centres them */
const DOWN = 0.43;

/* a number from -1 to 1 that is always the same for the same n and seed */
function chance(n: number, seed: number): number
{
	const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;

	return 2 * (x - Math.floor(x)) - 1;
}

function smooth(x: number): number
{
	const u = Math.min(1, Math.max(0, x));

	return u * u * (3 - 2 * u);
}

function between(a: t_point, b: t_point, u: number): t_point
{
	return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}

function head(x: number, u: number): t_point
{
	return [x + HEAD_RX * Math.cos(2 * Math.PI * u),
		DOWN + HEAD_RY * Math.sin(2 * Math.PI * u)];
}

/* the notes as one closed stroke, u from 0 to 1, up is minus: round the left
 * head, over the beam, round the right head, and the same way back */
export function track_trace_notes(u: number): t_point
{
	const left = HEAD_RX - HEAD_X, right = HEAD_RX + HEAD_X;
	const corners: t_point[] = [[left, DOWN], [left, DOWN - 1],
		[right, DOWN - 1], [right, DOWN]];
	const at = (((u % 1) + 1) % 1) * 10;

	/* 1. two tenths a head, one tenth a stem or the beam */
	if (at < 2)
		return head(-HEAD_X, at / 2);
	if (at >= 5 && at < 7)
		return head(HEAD_X, (at - 5) / 2);
	/* 2. there and back over the three straight lines */
	const way = at < 5 ? at - 2 : 10 - at;
	const i = Math.min(2, Math.floor(way));

	return between(corners[i], corners[i + 1], way - i);
}

/* how far out the dot is, and how much of a note its circle is, 0..1 each */
function shape_at(t: number): { out: number; note: number }
{
	const s = t % TRACE_ROUND_S;
	const near = Math.min(
		(s - TRACE_DOT_S) / OUT_S, (TRACE_ROUND_S - s) / BACK_S);

	return { out: smooth(near), note: smooth(near * 2 - 1) };
}

/* a hand that shakes: waves along the stroke, that every round starts
 * elsewhere and that creep on while the notes are there */
function shake(lap: number, round: number, seed: number): number
{
	return [[1, 0.03], [3, 0.028], [8, 0.011], [13, 0.008]].reduce(
		(sum, [waves, much], i) => sum + much * Math.sin(
			2 * Math.PI * waves * lap + 9 * chance(round, seed + i) + lap), 0);
}

/* the dot at t seconds, in note heights from the middle */
export function track_trace_at(t: number): t_point
{
	/* 1. on its circle, on the notes, or on the way from one to the other */
	const { out, note } = shape_at(t);
	const lap = t / LAP_S, round = Math.floor(t / TRACE_ROUND_S);
	const a = 2 * Math.PI * lap;
	const [x, y] = between([CIRCLE * Math.cos(a), CIRCLE * Math.sin(a)],
		track_trace_notes(lap), note);
	/* 2. shaken most as it changes; every round leans and stretches its way */
	const wild = 1 + 6 * note * (1 - note);
	const lean = 0.16 * chance(round, 5);
	const wide = 1 + 0.12 * chance(round, 7);

	return [out * (x * wide - y * lean + wild * shake(lap, round, 10)),
		out * (y + x * lean + wild * shake(lap, round, 20))];
}

/* the whole line now; null: the notes, still, for who wants no motion */
export function track_trace(size: t_size, time_s: number | null): t_beam_line
{
	/* 1. from note heights to the screen */
	const tall = size.h * TALL;
	const place = ([x, y]: t_point): t_point =>
		[size.w / 2 + x * tall, size.h * TRACE_MIDDLE + y * tall];
	const count = PARTS * STEPS;
	const point = (i: number): t_point => place(time_s === null
		? track_trace_notes(i / count)
		: track_trace_at(Math.max(0, time_s - (i / count) * TRACE_TAIL_S)));
	const parts = Array.from({ length: PARTS }, (_, k) => ({
		at: Array.from({ length: STEPS + 1 }, (_, i) => point(k * STEPS + i)),
		lit: time_s === null ? 0.75 : (1 - k / PARTS) ** 0.7,
	}));

	if (time_s === null)
		return { thick: 1, dot: null, parts };
	/* 2. the dot, swelling up to the burst */
	const swell = smooth((time_s % TRACE_ROUND_S) / TRACE_DOT_S);
	const calm = 1 - shape_at(time_s).out;

	return {
		thick: 1, parts, dot: { at: point(0), big: 1 + SWELL * swell * calm },
	};
}
