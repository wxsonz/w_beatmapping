// The way an osu! slider goes, as short straight pieces with their lengths:
// lines, perfect circles, Bezier and Catmull curves, as osu! draws them.
import type { t_chart, t_note, t_point } from "../../shared/index.ts";

type t_xy = { readonly x: number; readonly y: number };

/* the pieces: `at` is how far along each point is, px */
export type t_curve =
{
	readonly points: readonly t_xy[];
	readonly at: readonly number[];
	readonly length: number;
};

/* a Bezier is cut into this many pieces for each px between its anchors, and
 * no more than that */
const PIECES_PER_PX = 0.18;
const PIECES_MOST = 160;
/* an arc may be off by this, px: osu!'s own tolerance */
const ARC_OFF = 0.1;

function apart(a: t_xy, b: t_xy): number
{
	return Math.hypot(a.x - b.x, a.y - b.y);
}

function bezier(p: readonly t_xy[]): t_xy[]
{
	/* 1. as fine as it is long */
	const far = p.slice(1).reduce((sum, b, i) => sum + apart(p[i], b), 0);
	const n = p.length <= 2 ? 1 : Math.max(4,
		Math.min(PIECES_MOST, Math.ceil(far * PIECES_PER_PX)));

	/* 2. de Casteljau at each step */
	return Array.from({ length: n + 1 }, (_, i) =>
	{
		const u = i / n, x = p.map((a) => a.x), y = p.map((a) => a.y);

		for (let k = p.length - 1; k > 0; k--)
			for (let j = 0; j < k; j++)
			{
				x[j] += (x[j + 1] - x[j]) * u;
				y[j] += (y[j + 1] - y[j]) * u;
			}
		return { x: x[0], y: y[0] };
	});
}

/* the circle through three points, from the first over the second to the
 * third; null when they are on a line */
function arc([a, b, c]: readonly t_xy[]): t_xy[] | null
{
	/* 1. its middle */
	const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));

	if (Math.abs(d) < 1e-3)
		return null;
	const [aa, bb, cc] = [a, b, c].map((p) => p.x ** 2 + p.y ** 2);
	const x = (aa * (b.y - c.y) + bb * (c.y - a.y) + cc * (a.y - b.y)) / d;
	const y = (aa * (c.x - b.x) + bb * (a.x - c.x) + cc * (b.x - a.x)) / d;
	/* 2. from angle to angle, the way that passes the second */
	const r = apart(a, { x, y }), turn = 2 * Math.PI;
	const from = Math.atan2(a.y - y, a.x - x);
	const past = (p: t_xy): number =>
		(Math.atan2(p.y - y, p.x - x) - from + 2 * turn) % turn;
	const sweep = past(b) < past(c) ? past(c) : past(c) - turn;
	const step = 2 * Math.acos(Math.max(0, 1 - ARC_OFF / r));
	const n = Math.max(2, Math.ceil(Math.abs(sweep) / Math.max(step, 1e-3)));

	return Array.from({ length: n + 1 }, (_, i) => ({
		x: x + r * Math.cos(from + (sweep * i) / n),
		y: y + r * Math.sin(from + (sweep * i) / n),
	}));
}

function catmull(p: readonly t_xy[]): t_xy[]
{
	const pieces = 24;

	return p.slice(1).flatMap((c, i) =>
	{
		/* 1. the two points of this piece, and one more either side */
		const b = p[i], a = p[i - 1] ?? b;
		const d = p[i + 2] ?? { x: 2 * c.x - b.x, y: 2 * c.y - b.y };
		const mix = (k: "x" | "y", u: number): number => 0.5 * (2 * b[k]
			+ (c[k] - a[k]) * u
			+ (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u
			+ (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3);

		/* 2. points along it */
		return Array.from({ length: pieces + 1 }, (_, k) =>
			({ x: mix("x", k / pieces), y: mix("y", k / pieces) }));
	});
}

/* Bezier curves joined where an anchor is there twice */
function joined(p: readonly t_xy[]): t_xy[]
{
	const out: t_xy[] = [];
	let from = 0;

	for (let i = 1; i <= p.length; i++)
	{
		if (i < p.length && (i === p.length - 1 || apart(p[i], p[i - 1]) > 0))
			continue;
		out.push(...bezier(p.slice(from, i)));
		from = i;
	}
	return out;
}

/* the letter osu! has for this way: its own, else by its points */
export function curve_letter(note: t_note): string
{
	if (note.shape !== "")
		return note.shape;
	if (note.path.length <= 2)
		return "L";
	return note.path.length === 3 ? "P" : "B";
}

export function curve_of(note: t_note): t_curve
{
	/* 1. its points, straight where nothing else fits */
	const { path } = note, letter = curve_letter(note);
	let points: readonly t_xy[] = path;

	if (letter === "P" && path.length === 3)
		points = arc(path) ?? path;
	else if (letter === "C")
		points = catmull(path);
	else if (letter !== "L")
		points = joined(path);
	/* 2. how far along each is */
	const at = [0];

	for (let i = 1; i < points.length; i++)
		at.push(at[i - 1] + apart(points[i - 1], points[i]));
	return { points, at, length: at[at.length - 1] ?? 0 };
}

/* the place so far along; past the end it goes straight on */
export function curve_at(c: t_curve, far: number): t_xy
{
	if (c.points.length < 2)
		return c.points[0] ?? { x: 0, y: 0 };
	let i = c.at.findIndex((at) => at >= far);

	i = Math.max(1, i < 0 ? c.points.length - 1 : i);
	const a = c.points[i - 1], b = c.points[i];
	const u = (far - c.at[i - 1]) / (c.at[i] - c.at[i - 1] || 1);

	return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
}

/* a slide that covers this much more than its time allows was made faster on
 * purpose; less is only the end of its curve cut off */
const FASTER = 1.3;

/* what osu! needs for a slider that takes `beats` for one slide at `px` a
 * beat: its visible length, and how much faster than usual it is */
export function curve_speed(length: number, beats: number, px: number)
	: { readonly length: number; readonly times: number }
{
	const usual = beats * px;

	if (usual <= 0 || length <= 0)
		return { length: Math.max(length, 1), times: 1 };
	if (length >= usual - 0.5 && length <= usual * FASTER)
		return { length: usual, times: 1 };
	const times = Math.min(10, Math.max(0.1, length / usual));

	/* its time counts most: past those limits its length gives way */
	return { length: usual * times, times };
}

/* x of a stream or a laser so many ticks after its start. Where two points
 * are at the same tick, it is a jump, over at once */
export function curve_x(path: readonly t_point[], tick: number): number
{
	const i = path.findIndex((p) => p.tick > tick);

	if (i <= 0)
		return i === 0 ? path[0].x : path[path.length - 1]?.x ?? 0;
	const a = path[i - 1], b = path[i];

	return a.x + ((b.x - a.x) * (tick - a.tick)) / (b.tick - a.tick);
}

/* px a slider covers in a beat there, at the chart's own speed */
export function curve_beat_px(chart: t_chart, tick: number): number
{
	const speed = chart.effects.findLast((e) => e.tick <= tick)?.speed ?? 1;

	return (chart.rules.sv ?? 1.4) * 100 * speed;
}
