// The ways a maimai slide can go, as simai writes them ("-5", "V35", "p2q7"):
// points on a circle of radius 1 around the middle, y down.

import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_note } from "../../shared/index.ts";

export type t_way_point = { readonly x: number; readonly y: number };
export type t_way = { readonly sign: string; readonly label: string };

/* the inner circle that p, q, s and z go around, and the outer ones of pp
 * and qq: their middle and size */
const INNER = 0.38;
const SIDE = { at: 0.45, r: 0.42 };
const ARC_STEP = Math.PI / 40;
const EIGHTH = Math.PI / 4;

/* every sign, in words */
export const WAYS: readonly t_way[] = [
	{ sign: "-", label: "straight" },
	{ sign: "^", label: "shorter way round the ring" },
	{ sign: ">", label: "round the ring, right at the top" },
	{ sign: "<", label: "round the ring, left at the top" },
	{ sign: "v", label: "by the middle" },
	{ sign: "p", label: "round the middle, left" },
	{ sign: "q", label: "round the middle, right" },
	{ sign: "pp", label: "loop, left" }, { sign: "qq", label: "loop, right" },
	{ sign: "s", label: "lightning, S" }, { sign: "z", label: "lightning, Z" },
	{ sign: "V", label: "by another button" },
	{ sign: "w", label: "fan" },
];

/* the angle of a button (0..7), clockwise from the right */
function angle(lane: number): number
{
	return (lane + 0.5) * EIGHTH - Math.PI / 2;
}

export function ways_button(lane: number, r = 1): t_way_point
{
	return { x: r * Math.cos(angle(lane)), y: r * Math.sin(angle(lane)) };
}

export type t_leg = { readonly sign: string; readonly by: number | null;
	readonly to: number };

/* "V35-2" as its legs, buttons from 0; null when it is no way */
export function ways_parse(shape: string): t_leg[] | null
{
	const legs: t_leg[] = [];
	const rest = shape.replace(/(pp|qq|[-<>^vpqszw])([1-8])|V([1-8])([1-8])/g,
		(_, sign, to, by, end) =>
		{
			legs.push(sign ? { sign, by: null, to: Number(to) - 1 }
				: { sign: "V", by: Number(by) - 1, to: Number(end) - 1 });
			return "";
		});

	return rest === "" && legs.length > 0 ? legs : null;
}

/* around a circle from one angle to another; `turn` 1 is clockwise */
function around(at: t_way_point, r: number,
	[from, to]: readonly [number, number], turn: 1 | -1): t_way_point[]
{
	const full = 2 * Math.PI;
	const sweep = ((turn * (to - from)) % full + full) % full || full;
	const n = Math.max(2, Math.ceil(sweep / ARC_STEP - 1e-9));

	return Array.from({ length: n + 1 }, (_, i) =>
	{
		const a = from + (turn * sweep * i) / n;

		return { x: at.x + r * Math.cos(a), y: at.y + r * Math.sin(a) };
	});
}

/* the angle at which a line from outside touches a circle, before going
 * around it in `turn` */
function touch(p: t_way_point, at: t_way_point, r: number,
	turn: 1 | -1): number
{
	const dx = p.x - at.x, dy = p.y - at.y;

	return Math.atan2(dy, dx)
		+ turn * Math.acos(Math.min(1, r / Math.hypot(dx, dy)));
}

/* straight to a circle, around it and straight on */
function by_circle(from: t_way_point, to: t_way_point,
	circle: { at: t_way_point; r: number }, turn: 1 | -1): t_way_point[]
{
	const { at, r } = circle;
	const on = touch(from, at, r, turn);
	const off = touch(to, at, r, -turn as 1 | -1);

	return [from, ...around(at, r, [on, off], turn), to];
}

function leg_points(from: number, leg: t_leg): t_way_point[]
{
	/* 1. the ring: which way depends on the half the button is in */
	const a = ways_button(from), b = ways_button(leg.to);
	const is_top = from >= 6 || from <= 1, middle = { x: 0, y: 0 };
	const near = (leg.to - from + 8) % 8;
	const turns = { "^": near <= 4, ">": is_top, "<": !is_top };

	if (leg.sign in turns)
		return around(middle, 1, [angle(from), angle(leg.to)],
			turns[leg.sign as keyof typeof turns] ? 1 : -1);
	/* 2. corners */
	if (leg.sign === "v")
		return [a, middle, b];
	if (leg.sign === "V")
		return [a, ways_button(leg.by!), b];
	if (leg.sign === "s" || leg.sign === "z")
	{
		const side = leg.sign === "s" ? -2 : 2;

		return [a, ways_button(from + side, INNER),
			ways_button(from - side, INNER), b];
	}
	/* 3. circles: the inner one, or one beside the middle */
	if (leg.sign === "p" || leg.sign === "q")
		return by_circle(a, b, { at: middle, r: INNER },
			leg.sign === "q" ? 1 : -1);
	if (leg.sign === "pp" || leg.sign === "qq")
	{
		const turn = leg.sign === "qq" ? 1 : -1;

		return by_circle(a, b, { r: SIDE.r,
			at: ways_button(from + 2 * turn, SIDE.at) }, turn);
	}
	return [a, b];
}

/* the lines a star goes along from a button: one, for a fan three; empty
 * when it is no way */
export function ways_points(lane: number, shape: string): t_way_point[][]
{
	const legs = ways_parse(shape), out: t_way_point[] = [];
	let from = lane;

	/* 1. a fan is three ways at once */
	if (!legs)
		return [];
	if (legs.length === 1 && legs[0].sign === "w")
		return [0, -1, 1].map((by) =>
			[ways_button(lane), ways_button(legs[0].to + by)]);
	/* 2. a chain is one, leg after leg */
	for (const leg of legs)
	{
		out.push(...leg_points(from, leg));
		from = leg.to;
	}
	return [out];
}

/* can a machine show it: straight ways not to a button beside, fans and
 * lightnings only across, corners two apart */
export function ways_fits(lane: number, shape: string): boolean
{
	let from = lane;

	return ways_parse(shape)?.every(({ sign, by, to }) =>
	{
		/* 1. how far on the ring, and by which button */
		const far = (to - from + 8) % 8, half = Math.min(far, 8 - far);
		const corner = by === null ? 0 : (by - from + 8) % 8;

		from = to;
		/* 2. what each sign can reach */
		if (sign === "-")
			return half >= 2;
		if (sign === "v" || sign === "^")
			return half !== 0 && half !== 4;
		if (sign === "w" || sign === "s" || sign === "z")
			return half === 4;
		return sign !== "V" || (corner === 2 && far >= 4 && far <= 7)
			|| (corner === 6 && far >= 1 && far <= 4);
	}) ?? false;
}

/* the simplest way from a button to another */
export function ways_simple(lane: number, to: number): string
{
	const half = Math.abs(((to - lane + 12) % 8) - 4);

	if (half === 0)
		return `>${to + 1}`;
	return `${half === 1 ? "^" : "-"}${to + 1}`;
}

/* the same figure from a button `by` further round */
export function ways_turn(lane: number, shape: string, by: number): string
{
	const is_top = (at: number): boolean => at >= 6 || at <= 1;
	const move = (at: number): number => (((at + by) % 8) + 8) % 8;
	let from = lane;

	return (ways_parse(shape) ?? []).map(({ sign, by: corner, to }) =>
	{
		/* 1. every button goes on by as many */
		/* > and < are told by the half they start in */
		const swaps = (sign === ">" || sign === "<")
			&& is_top(from) !== is_top(move(from));
		const other = sign === ">" ? "<" : ">";

		from = to;
		return `${swaps ? other : sign}${
			corner === null ? "" : move(corner) + 1}${move(to) + 1}`;
	}).join("");
}

const MIRROR: Record<string, string> = { ">": "<", "<": ">", p: "q", q: "p",
	pp: "qq", qq: "pp", s: "z", z: "s" };

/* as in a mirror: button 1 is 8 */
export function ways_flip(shape: string): string
{
	return (ways_parse(shape) ?? []).map(({ sign, by, to }) =>
		`${MIRROR[sign] ?? sign}${by === null ? "" : 8 - by}${8 - to}`)
		.join("");
}

/* how long a star waits before it slides: a beat, less for a short one; a
 * file may have said otherwise: that is kept in its path */
export function ways_wait(
	note: Pick<t_note, "at" | "to" | "path">): number
{
	return note.path[0]?.tick ?? Math.min(BEAT_TICKS, (note.to - note.at) / 2);
}
