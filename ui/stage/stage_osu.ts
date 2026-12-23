// The field of osu!: circles with their closing rings, sliders with their
// ball, spinners. It shows one moment; a press on it says where.
import { curve_at, curve_of } from "../../core/curve/index.ts";
import type { t_curve } from "../../core/curve/index.ts";
import { MARK, OSU_FIELD, games_tool } from "../../core/games/index.ts";
import { timing_bar_of } from "../../core/timing/index.ts";
import type { t_note, t_spot } from "../../shared/index.ts";
import type { t_note_colour } from "../note/index.ts";
import
{
	GHOST, draw_disc, draw_doomed, draw_handle, draw_ring, scene_can_hit,
	scene_notes, scene_until, scene_window,
} from "./stage_scene.ts";
import type { t_painter, t_scene } from "./stage_scene.ts";

/* the field with room for circles on its edge, osu! px */
const MARGIN = 56;
/* what is over is still seen for this long, s: at rest longer, to be taken
 * hold of */
const GONE_S = { plays: 0.24, rests: 0.9 };
const COMBOS: readonly t_note_colour[] = ["cyan", "orange", "green", "pink"];
/* the parts of a slider's body, of its radius */
const BODY = 1.84;

type t_place = { readonly x: number; readonly y: number;
	readonly k: number; readonly r: number };
type t_combo = { readonly number: number; readonly colour: t_note_colour };

/* curves and combos are worked out once for each note and chart */
const KNOWN = { curves: new WeakMap<t_note, t_curve>(),
	combos: new WeakMap<readonly t_note[], Map<t_note, t_combo>>() };

export function osu_curve(note: t_note): t_curve
{
	const known = KNOWN.curves.get(note) ?? curve_of(note);

	KNOWN.curves.set(note, known);
	return known;
}

/* seconds a note is seen before it is hit, by the approach rate */
export function osu_preempt(ar: number): number
{
	return ar < 5 ? 1.2 + (0.6 * (5 - ar)) / 5 : 1.2 - (0.75 * (ar - 5)) / 5;
}

function place_of(s: t_scene): t_place
{
	const k = Math.min(s.w / (OSU_FIELD.w + 2 * MARGIN),
		s.h / (OSU_FIELD.h + 2 * MARGIN));

	return { k, x: (s.w - OSU_FIELD.w * k) / 2, y: (s.h - OSU_FIELD.h * k) / 2,
		r: (54.4 - 4.48 * (s.chart.rules.cs ?? 4)) * k };
}

/* the number and the colour of every note, counted from each new combo */
function combos_of(notes: readonly t_note[]): Map<t_note, t_combo>
{
	const known = KNOWN.combos.get(notes);
	let number = 0, colour = -1;

	/* 1. worked out once for the same notes */
	if (known)
		return known;
	/* 2. counted from each new combo on */
	const all = new Map(notes.map((note) =>
	{
		if (number === 0 || (note.marks & MARK.combo) !== 0)
		{
			number = 0;
			colour++;
		}
		number++;
		return [note, { number, colour: COMBOS[colour % COMBOS.length] }];
	}));

	KNOWN.combos.set(notes, all);
	return all;
}

function draw_field(g: CanvasRenderingContext2D, s: t_scene,
	p: t_place): void
{
	const w = OSU_FIELD.w * p.k, h = OSU_FIELD.h * p.k;

	/* 1. the field's lines */
	/* a grid of 32 px, stronger in the middle */
	g.fillStyle = s.look.grid;
	for (let i = 0; i <= 16; i++)
	{
		g.globalAlpha = i === 8 ? 0.9 : 0.4;
		g.fillRect(Math.round(p.x + (w * i) / 16), p.y, 1, h);
	}
	for (let i = 0; i <= 12; i++)
	{
		g.globalAlpha = i === 6 ? 0.9 : 0.4;
		g.fillRect(p.x, Math.round(p.y + (h * i) / 12), w, 1);
	}
	g.globalAlpha = 1;
}

/* a slider's body along its curve, up to its length */
function draw_body(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	note: t_note): void
{
	const { points } = osu_curve(note), light = g.globalAlpha;
	const line = (wide: number, colour: string): void =>
	{
		g.lineWidth = wide;
		g.strokeStyle = colour;
		g.stroke();
	};

	/* 1. rim, then the inside */
	g.beginPath();
	for (const { x, y } of points)
		g.lineTo(p.x + x * p.k, p.y + y * p.k);
	g.lineJoin = g.lineCap = "round";
	if (s.picked.has(note))
		line(p.r * 2 + 8, s.look.note_pick);
	line(p.r * 2, s.look.note_rim);
	line(p.r * BODY, s.look.back);
	g.globalAlpha = light * 0.35;
	line(p.r * BODY, s.look[combos_of(s.chart.notes).get(note)?.colour
		?? "cyan"]);
	g.globalAlpha = light;
	g.lineCap = "butt";
	/* 2. an arrow where it turns back */
	const end = points[points.length - 1], near = points[points.length - 2];

	if (note.hits < 2 || !near)
		return;
	const a = Math.atan2(near.y - end.y, near.x - end.x);

	g.save();
	g.translate(p.x + end.x * p.k, p.y + end.y * p.k);
	g.rotate(a);
	g.fillStyle = s.look.note_rim;
	g.beginPath();
	g.moveTo(p.r * 0.5, 0);
	g.lineTo(-p.r * 0.3, -p.r * 0.5);
	g.lineTo(-p.r * 0.3, p.r * 0.5);
	g.fill();
	g.restore();
}

function draw_circle(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	note: t_note): void
{
	const combo = combos_of(s.chart.notes).get(note);
	const at = { x: p.x + note.path[0].x * p.k,
		y: p.y + note.path[0].y * p.k, r: p.r };

	/* 1. the disc and its number */
	if (s.picked.has(note))
		draw_disc(g, { ...at, r: at.r + 5 }, s.look.note_pick);
	draw_disc(g, at, s.look.note_rim);
	draw_disc(g, { ...at, r: at.r * 0.87 }, s.look[combo?.colour ?? "cyan"]);
	g.fillStyle = s.look.note_ink;
	g.font = `${p.r * 0.75}px ${s.look.font}`;
	g.textAlign = "center";
	g.fillText(String(combo?.number ?? ""), at.x, at.y + p.r * 0.27);
	g.textAlign = "start";
}

function draw_spinner(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	note: t_note): void
{
	const whole = note.to - note.at || 1;
	const left = Math.max(0, Math.min(1, (note.to - s.now) / whole));
	const at = { x: s.w / 2, y: s.h / 2 }, r = 170 * p.k;

	draw_ring(g, { ...at, r }, s.picked.has(note) ? 9 : 4,
		s.picked.has(note) ? s.look.note_pick : s.look.magenta);
	draw_ring(g, { ...at, r: r * left }, 5, s.look.note_rim);
	draw_disc(g, { ...at, r: 8 }, s.look.magenta);
}

/* one note at its moment */
function draw_note(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	note: t_note): void
{
	/* 1. it comes in, and goes when it is over */
	const until = scene_until(s, note.at), since = -scene_until(s, note.to);
	const preempt = osu_preempt(s.chart.rules.ar ?? 9);
	const gone = s.is_playing ? GONE_S.plays : GONE_S.rests;

	if (until > preempt || since > gone)
		return;
	const light = since > 0 ? 1 - since / gone
		: Math.min(1, (1.5 * (preempt - until)) / preempt + 0.05);

	g.globalAlpha = light;
	if (note.kind === "spinner")
	{
		draw_spinner(g, s, p, note);
		return;
	}
	if (note.kind === "slider")
		draw_body(g, s, p, note);
	draw_circle(g, s, p, note);
	/* 2. the ring that closes on it, or the ball on its way */
	const x = p.x + note.path[0].x * p.k, y = p.y + note.path[0].y * p.k;

	if (until > 0)
		draw_ring(g, { x, y, r: p.r * (1 + (3 * until) / preempt) }, 3,
			s.look[combos_of(s.chart.notes).get(note)?.colour ?? "cyan"]);
	else if (note.kind === "slider" && s.now < note.to)
	{
		const curve = osu_curve(note);
		const way = ((s.now - note.at) / (note.to - note.at)) * note.hits;
		const part = way % 1, is_back = Math.floor(way) % 2 === 1;
		const ball = curve_at(curve,
			curve.length * (is_back ? 1 - part : part));

		draw_disc(g, { x: p.x + ball.x * p.k, y: p.y + ball.y * p.k,
			r: p.r * 0.8 }, s.look.gold);
	}
}

function seen(s: t_scene): t_note[]
{
	return scene_notes(s,
		...scene_window(s, GONE_S.rests, osu_preempt(s.chart.rules.ar ?? 9)));
}

function draw(g: CanvasRenderingContext2D, s: t_scene): void
{
	/* 1. the field, the notes, the next one on top */
	const p = place_of(s), notes = seen(s);
	const is_bending = games_tool("osu", s.hand.cursor)?.kind === "slider";

	draw_field(g, s, p);
	for (const note of notes.toReversed())
		draw_note(g, s, p, note);
	/* 2. the points of a slider that can be bent */
	g.globalAlpha = 1;
	for (const note of notes)
		if (note.kind === "slider" && !s.is_playing && (s.picked.has(note)
			|| (is_bending && scene_can_hit(s, note))))
			for (const { x, y } of note.path)
				draw_handle(g, p.x + x * p.k, p.y + y * p.k, s.look);
	/* 3. what a press would do */
	if (s.ghost?.is_erase && s.ghost.note.path.length > 0)
		draw_doomed(g, { x: p.x + s.ghost.note.path[0].x * p.k,
			y: p.y + s.ghost.note.path[0].y * p.k, r: p.r * 0.6 }, s.look);
	else if (s.ghost && !s.ghost.is_erase && s.ghost.note.path.length > 0)
	{
		g.globalAlpha = GHOST;
		draw_circle(g, s, p, s.ghost.note);
		g.globalAlpha = 1;
	}
}

/* how far a point is from a note, in circles */
function far_from(note: t_note, x: number, y: number, r: number): number
{
	const points = note.kind === "slider" ? osu_curve(note).points : note.path;

	if (note.kind === "spinner")
		return Math.hypot(x - 256, y - 192) < 170 ? 0.99 : 9;
	return Math.min(...points.map((q, i) =>
	{
		/* the line from the point before */
		const b = points[i - 1] ?? q, dx = q.x - b.x, dy = q.y - b.y;
		const u = Math.max(0, Math.min(1, ((x - b.x) * dx + (y - b.y) * dy)
			/ (dx * dx + dy * dy || 1)));

		return Math.hypot(x - b.x - u * dx, y - b.y - u * dy);
	})) / r;
}

function spot(s: t_scene, px: number, py: number): t_spot
{
	const p = place_of(s);
	const x = Math.max(0, Math.min(OSU_FIELD.w, (px - p.x) / p.k));
	const y = Math.max(0, Math.min(OSU_FIELD.h, (py - p.y) / p.k));
	const [, to] = scene_window(s, 0, osu_preempt(s.chart.rules.ar ?? 9) / 2);
	const hit = seen(s).find((note) => scene_can_hit(s, note)
		&& scene_until(s, note.at) < osu_preempt(s.chart.rules.ar ?? 9)
		&& -scene_until(s, note.to) < GONE_S.rests
		&& far_from(note, x, y, p.r / p.k) <= 1) ?? null;

	return { tick: s.now, bar: timing_bar_of(s.timing, s.now), hit,
		reach: to - s.now, is_now: true, lane: 0,
		x: Math.round(x), y: Math.round(y) };
}

export const STAGE_OSU: t_painter = { draw, spot };
