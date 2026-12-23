// What the dot thinks when it found nothing: it draws a dizzy face that shakes
// its head, and goes.
import type { t_beam_line, t_point } from "./track_beam.ts";

export const FACE_S = 2;

/* the face, 1 is half its width: two crossed eyes, one larger, and a mouth
 * that gave up */
const EYES = [{ x: -0.58, y: -0.3, r: 0.25 }, { x: 0.55, y: -0.36, r: 0.33 }];
const MOUTH = { y: 0.5, half: 0.62, high: 0.12, waves: 2.5 };
const MOUTH_STEPS = 28;
/* its half width: a share of the screen's height, px at most */
const SIZE = 0.3;
const SIZE_MOST = 150;
/* it comes and goes in this long, and shakes so often, so far */
const COME_S = 0.18;
const GO_S = 0.45;
const SHAKES = 3.5;
const SHAKE = 0.42;
/* its lines are redrawn a little off this often, by so much */
const REDRAWS = 11;
const OFF = 0.035;

/* -1..1, the same for the same number */
function chance(n: number): number
{
	const x = Math.sin(n * 78.233 + 3.1) * 43758.5453;

	return 2 * (x - Math.floor(x)) - 1;
}

/* the face `at_s` after it failed; null when it is over */
export function track_face(
	size: { readonly w: number; readonly h: number },
	at_s: number, is_still: boolean): t_beam_line | null
{
	if (at_s >= FACE_S)
		return null;
	/* 1. where it is: shaking less and less */
	const half = Math.min(SIZE_MOST, size.h * SIZE);
	const calm = (1 - at_s / FACE_S) ** 1.5;
	const turn = is_still
		? 0 : SHAKE * calm * Math.sin(at_s * SHAKES * 2 * Math.PI);
	const look = is_still ? 0 : Math.floor(at_s * REDRAWS);
	const lit = Math.min(1, at_s / COME_S, (FACE_S - at_s) / GO_S);
	const place = (x: number, y: number, n: number): t_point => [
		size.w / 2 + half * (x + turn + OFF * chance(look * 97 + n)),
		size.h / 2 + half * (y + OFF * chance(look * 89 + n + 0.5)),
	];
	/* 2. its lines */
	const eyes = EYES.flatMap(({ x, y, r }, i) => [-1, 1].map((way, k) => [
		place(x - r, y - r * way, 4 * i + 2 * k),
		place(x + r, y + r * way, 4 * i + 2 * k + 1),
	]));
	const mouth = Array.from({ length: MOUTH_STEPS + 1 }, (_, i) =>
	{
		const u = i / MOUTH_STEPS;

		return place(MOUTH.half * (2 * u - 1), MOUTH.y + MOUTH.high
			* Math.sin(2 * Math.PI * (MOUTH.waves * u + at_s)), 20);
	});

	return {
		parts: [...eyes, mouth].map((at) => ({ at, lit })),
		dot: null, thick: Math.min(0.62, half / 170),
	};
}
