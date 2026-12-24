// The ring of maimai: notes come out of the middle to the eight buttons,
// stars slide over the glass, its areas are touched.
import { MAIMAI, MARK, games_tool } from "../../core/games/index.ts";
import { timing_bar_of } from "../../core/timing/index.ts";
import { ways_button, ways_points, ways_wait } from "../../core/ways/index.ts";
import type { t_way_point } from "../../core/ways/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_note, t_spot } from "../../shared/index.ts";
import { note_colour } from "../note/index.ts";
import
{
	GHOST, draw_disc, draw_doomed, draw_ring, scene_can_hit, scene_notes,
	scene_until, scene_window,
} from "./stage_scene.ts";
import type { t_painter, t_scene } from "./stage_scene.ts";

/* the ring, and where notes come from, of the stage's half size */
const RING = 0.84;
const FROM = 0.22;
const LEAD_S = 0.62;
const GONE_S = 0.2;
const NOTE = 0.085;
const TOUCH = 0.1;
const DOTS = 14;
/* how far out each kind of area is, of the ring: A and B at the buttons, D
 * and E between them */
const AREAS = { a: 0.76, b: 0.4, d: 0.86, e: 0.62 };

type t_place =
	{ readonly x: number; readonly y: number; readonly r: number };

function place_of(s: t_scene): t_place
{
	return { x: s.w / 2, y: s.h / 2, r: (Math.min(s.w, s.h) / 2) * RING };
}

/* where a lane is, of the ring's radius */
export function ring_lane(lane: number): t_way_point
{
	const { a, b, c, d, e } = MAIMAI;

	if (lane === c)
		return { x: 0, y: 0 };
	if (lane >= a)
		return ways_button(lane - a, AREAS.a);
	if (lane >= e)
		return ways_button(lane - e - 0.5, AREAS.e);
	if (lane >= d)
		return ways_button(lane - d - 0.5, AREAS.d);
	return lane >= b ? ways_button(lane - b, AREAS.b) : ways_button(lane);
}

function at_of(p: t_place, q: t_way_point): { x: number; y: number }
{
	return { x: p.x + q.x * p.r, y: p.y + q.y * p.r };
}

function draw_glass(g: CanvasRenderingContext2D, s: t_scene,
	p: t_place): void
{
	const glass = games_tool("maimai", s.hand.cursor)?.lanes?.[0] === 8;

	/* 1. the ring and its buttons */
	draw_disc(g, { ...p, r: p.r * 1.12 }, s.look.back);
	g.globalAlpha = 0.35;
	draw_disc(g, { ...p, r: p.r * 1.12 }, s.look.grid);
	g.globalAlpha = 1;
	draw_ring(g, p, 3, s.look.bar);
	g.font = `${p.r * 0.075}px ${s.look.font}`;
	g.textAlign = "center";
	for (let lane = 0; lane < 8; lane++)
	{
		const { x, y } = at_of(p, ways_button(lane, 1.13));

		draw_disc(g, { ...at_of(p, ways_button(lane)), r: 6 }, s.look.bar);
		g.fillStyle = s.look.text;
		g.fillText(String(lane + 1), x, y + p.r * 0.027);
	}
	g.textAlign = "start";
	/* 2. the areas, clearer when they are written on */
	g.globalAlpha = glass ? 0.6 : 0.15;
	for (let lane = 8; lane < MAIMAI.lanes; lane++)
		draw_ring(g, { ...at_of(p, ring_lane(lane)), r: p.r * TOUCH }, 1.5,
			s.look.beat);
	g.globalAlpha = 1;
}

/* a line of dots along a slide's way, those the star passed gone */
function draw_way(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	note: t_note): void
{
	const start = note.at + ways_wait(note), until = scene_until(s, note.at);
	const done = Math.max(0, Math.min(1,
		(s.now - start) / (note.to - start || 1)));
	const light = until > 0 ? 1 - until / LEAD_S : 1;

	if (light <= 0 || s.now > note.to)
		return;
	g.save();
	for (const way of ways_points(note.lane, note.shape))
	{
		/* 1. points at even steps along it */
		const far = [0];

		for (let i = 1; i < way.length; i++)
			far.push(far[i - 1] + Math.hypot(way[i].x - way[i - 1].x,
				way[i].y - way[i - 1].y));
		const whole = far[far.length - 1], count = Math.ceil(whole * DOTS);
		const point = (share: number): t_way_point =>
		{
			const want = share * whole;
			const i = Math.max(1, far.findIndex((f) => f >= want));
			const u = (want - far[i - 1]) / (far[i] - far[i - 1] || 1);

			return { x: way[i - 1].x + (way[i].x - way[i - 1].x) * u,
				y: way[i - 1].y + (way[i].y - way[i - 1].y) * u };
		};

		g.globalAlpha = 0.75 * light;
		for (let i = Math.ceil(done * count); i <= count; i++)
			draw_disc(g, { ...at_of(p, point(i / count)), r: p.r * 0.026 },
				s.look[s.picked.has(note) ? "gold" : "cyan"]);
		/* 2. the star on it */
		g.globalAlpha = light;
		if (s.now >= note.at)
			draw_star(g, { ...at_of(p, point(done)), r: p.r * NOTE },
				s.look.cyan);
	}
	g.restore();
}

function draw_star(g: CanvasRenderingContext2D, at: t_place,
	colour: string): void
{
	g.beginPath();
	for (let i = 0; i < 10; i++)
	{
		const a = (i * Math.PI) / 5 - Math.PI / 2;
		const r = i % 2 === 0 ? at.r * 1.15 : at.r * 0.5;

		g.lineTo(at.x + r * Math.cos(a), at.y + r * Math.sin(a));
	}
	g.closePath();
	g.fillStyle = colour;
	g.fill();
}

/* a tap, hold or star on its way out of the middle */
function draw_button(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	note: t_note): void
{
	const out = (until: number): number => until > LEAD_S ? FROM
		: FROM + (1 - FROM) * Math.min(1, 1 - until / LEAD_S);
	const head = scene_until(s, note.at), r = p.r * NOTE;
	const is_over = note.kind === "slide"
		? head < -GONE_S : scene_until(s, note.to) < -GONE_S;
	const colour = s.look[note_colour(s.chart, note)];
	const at = at_of(p, ways_button(note.lane, out(head)));

	/* 1. two at once are gold in the game */
	if (head > LEAD_S || is_over)
		return;
	if (note.kind === "hold")
	{
		const tail = at_of(p, ways_button(note.lane,
			out(scene_until(s, note.to))));

		g.beginPath();
		g.moveTo(at.x, at.y);
		g.lineTo(tail.x, tail.y);
		g.lineCap = "round";
		g.lineWidth = 2 * r;
		g.strokeStyle = s.picked.has(note) ? s.look.note_pick : s.look.note_rim;
		g.stroke();
		g.lineWidth = 1.5 * r;
		g.strokeStyle = colour;
		g.stroke();
		g.lineCap = "butt";
	}
	/* 2. the head */
	if (s.picked.has(note))
		draw_disc(g, { ...at, r: r * 1.4 }, s.look.note_pick);
	if (note.kind === "slide")
		draw_star(g, { ...at, r: r * 1.2 }, colour);
	else
	{
		draw_disc(g, { ...at, r }, s.look.note_rim);
		draw_disc(g, { ...at, r: r * 0.8 }, colour);
		draw_disc(g, { ...at, r: r * 0.25 }, s.look.note_rim);
	}
	if ((note.marks & MARK.ex) !== 0)
		draw_ring(g, { ...at, r: r * 1.25 }, 3, s.look.note_rim);
}

/* a touch closes in on its area; a held one runs out around it */
function draw_touch(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	note: t_note): void
{
	const until = scene_until(s, note.at), r = p.r * TOUCH;
	const at = at_of(p, ring_lane(note.lane));
	const colour = s.look[note_colour(s.chart, note)];
	const left = Math.max(0, Math.min(1,
		(note.to - s.now) / (note.to - note.at || 1)));

	/* 1. its ring closes in */
	if (until > LEAD_S || scene_until(s, note.to) < -GONE_S)
		return;
	if (s.picked.has(note))
		draw_disc(g, { ...at, r: r * 1.3 }, s.look.note_pick);
	draw_disc(g, { ...at, r: r * 0.45 }, colour);
	draw_ring(g, { ...at, r: r * (0.75 + Math.max(0, until / LEAD_S)) },
		r * 0.25, colour);
	if ((note.marks & MARK.firework) !== 0)
		draw_star(g, { ...at, r: r * 0.4 }, s.look.note_rim);
	/* 2. held, the time that is left goes round */
	if (note.to === note.at || until > 0)
		return;
	g.beginPath();
	g.arc(at.x, at.y, r * 1.25, -Math.PI / 2,
		-Math.PI / 2 + 2 * Math.PI * left);
	g.lineWidth = r * 0.25;
	g.strokeStyle = s.look.gold;
	g.stroke();
}

function draw_note(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	note: t_note): void
{
	if (note.lane >= 8)
		draw_touch(g, s, p, note);
	else
		draw_button(g, s, p, note);
}

function draw(g: CanvasRenderingContext2D, s: t_scene): void
{
	const p = place_of(s);
	const notes = scene_notes(s, ...scene_window(s, GONE_S, LEAD_S));

	/* 1. the glass, the ways, the notes over them */
	draw_glass(g, s, p);
	for (const note of notes.toReversed())
		if (note.kind === "slide")
			draw_way(g, s, p, note);
	for (const note of notes.toReversed())
		draw_note(g, s, p, note);
	/* 2. what a press would do */
	if (!s.ghost)
		return;
	const at = at_of(p, ring_lane(s.ghost.note.lane));

	if (s.ghost.is_erase)
		draw_doomed(g, { ...at, r: p.r * NOTE }, s.look);
	else
	{
		g.globalAlpha = GHOST;
		draw_disc(g, { ...at, r: p.r * NOTE },
			s.look[note_colour(s.chart, s.ghost.note)]);
		g.globalAlpha = 1;
	}
}

/* the lane nearest to a point: a button or an area; a slide's or a touch's
 * tool only finds its own */
function nearest(s: t_scene, x: number, y: number): number
{
	const tool = games_tool("maimai", s.hand.cursor);
	const [from, to] = tool?.kind === "slide" || (tool?.lanes?.[0] ?? 0) > 0
		? tool?.lanes ?? [0, 40] : [0, 40];
	const far = Array.from({ length: to - from + 1 }, (_, i) =>
	{
		const at = ring_lane(from + i);

		return Math.hypot(at.x - x, at.y - y);
	});

	return from + far.indexOf(Math.min(...far));
}

function spot(s: t_scene, x: number, y: number): t_spot
{
	const p = place_of(s);
	const lane = nearest(s, (x - p.x) / p.r, (y - p.y) / p.r);
	const near = scene_notes(s, ...scene_window(s, GONE_S, LEAD_S))
		.filter((n) => n.lane === lane && scene_can_hit(s, n));

	return { tick: s.now, bar: timing_bar_of(s.timing, s.now), lane,
		is_now: true, reach: BEAT_TICKS / s.snap,
		hit: near.sort((a, b) =>
			Math.abs(a.at - s.now) - Math.abs(b.at - s.now))[0] ?? null };
}

export const STAGE_RING: t_painter = { draw, spot };
