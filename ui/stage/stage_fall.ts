// The games whose notes fall: mania's columns, catch's field from above, and
// the lanes and lasers of sdvx.
import { curve_x } from "../../core/curve/index.ts";
import
{
	MARK, OSU_FIELD, SDVX, games_tool, games_tool_at,
} from "../../core/games/index.ts";
import
{
	timing_bar_of, timing_bar_tick, timing_meter_at,
} from "../../core/timing/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_note, t_spot } from "../../shared/index.ts";
import { note_colour } from "../note/index.ts";
import
{
	GHOST, PAST, draw_disc, draw_doomed, draw_handle, draw_ring,
	scene_notes,
} from "./stage_scene.ts";
import type { t_painter, t_scene } from "./stage_scene.ts";

/* a beat, the line notes are hit on (from below) and a note's height, of
 * the stage's height; a column at most so wide, px */
const BEAT = 0.2;
const JUDGE = 0.13;
const NOTE_PX = 13;
const COLUMN_PX = 68;
const ARCADE_PX = 430;
const LASER_PX = 26;
const LINE_PX = 9;
const GRID = 0.3;
/* catch: a fruit of size 4 */
const FRUIT = 27;

type t_place =
{
	/* the field's left and width, the line's y, a beat's height, px */
	readonly x: number;
	readonly w: number;
	readonly judge: number;
	readonly beat: number;
	readonly columns: number;
};

export function fall_place({ w, h, chart }: Pick<t_scene, "w" | "h" | "chart">)
	: t_place
{
	const { game, keys } = chart;
	const columns = { mania: keys, sdvx: 6 }[game as string] ?? 1;
	const most = { mania: keys * COLUMN_PX, sdvx: ARCADE_PX }[game as string]
		?? 1.2 * h;
	const wide = Math.min(w - 40, most);

	return { w: wide, x: (w - wide) / 2, judge: h * (1 - JUDGE),
		beat: h * BEAT, columns };
}

function y_of(s: t_scene, p: t_place, tick: number): number
{
	return p.judge - ((tick - s.now) / BEAT_TICKS) * p.beat;
}

/* a lane's left and width */
export function fall_lane(p: t_place, game: string, lane: number)
	: { x: number; w: number }
{
	const one = p.w / p.columns;

	if (game === "mania")
		return { x: p.x + lane * one, w: one };
	return lane >= SDVX.fx
		? { x: p.x + one * (1 + 2 * (lane - SDVX.fx)), w: 2 * one }
		: { x: p.x + one * (1 + lane), w: one };
}

function draw_grid(g: CanvasRenderingContext2D, s: t_scene,
	p: t_place): void
{
	/* 1. the field and its columns */
	const { look, timing } = s, column = p.w / p.columns;
	const bottom = s.now - ((s.h - p.judge) / p.beat) * BEAT_TICKS;
	const top = s.now + (p.judge / p.beat) * BEAT_TICKS;
	const step = BEAT_TICKS / (p.beat / s.snap >= LINE_PX ? s.snap : 1);

	g.fillStyle = look.grid;
	g.globalAlpha = 0.32;
	g.fillRect(p.x, 0, p.w, s.h);
	g.globalAlpha = 0.8;
	for (let i = 0; i <= p.columns; i++)
		g.fillRect(Math.round(p.x + i * column), 0, 1, s.h);
	/* 2. bars, beats, parts of beats */
	g.font = `13px ${look.font}`;
	for (let bar = Math.max(0, Math.floor(timing_bar_of(timing, bottom)));
		timing_bar_tick(timing, bar) <= top; bar++)
	{
		const start = timing_bar_tick(timing, bar);
		const end = timing_bar_tick(timing, bar + 1);
		const beat = (end - start) / timing_meter_at(timing, bar).num;
		const y = Math.round(y_of(s, p, start)), is_cut = s.cuts.includes(bar);

		g.fillStyle = look.beat;
		for (let tick = start + step; tick < end; tick += step)
		{
			g.globalAlpha = (tick - start) % beat === 0 ? 2.4 * GRID : GRID;
			g.fillRect(p.x, Math.round(y_of(s, p, tick)), p.w, 1);
		}
		g.globalAlpha = 1;
		g.fillStyle = is_cut ? look.one : look.bar;
		g.fillRect(p.x, y - 1, p.w, is_cut ? 3 : 2);
		g.textAlign = "end";
		g.fillText(String(bar + 1), p.x - 7, y + 5);
		g.textAlign = "start";
	}
	/* 3. the line they are hit on */
	g.fillStyle = look.text;
	g.fillRect(p.x, p.judge - 1, p.w, 3);
}

/* a tap or a hold in its column */
function draw_block(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	note: t_note): void
{
	const { game } = s.chart, { look } = s;
	const lane = fall_lane(p, game, note.lane);
	const is_fx = game === "sdvx" && note.lane >= SDVX.fx;
	const y = y_of(s, p, note.at), to = y_of(s, p, note.to);
	const high = is_fx ? NOTE_PX * 1.5 : NOTE_PX, light = g.globalAlpha;
	const colour = look[note_colour(s.chart, note)];

	/* 1. a hold's body, then the head with its rim */
	g.fillStyle = colour;
	if (note.to > note.at)
	{
		g.globalAlpha = light * 0.55;
		g.fillRect(lane.x + 4, to, lane.w - 8, y - to);
		g.globalAlpha = light;
		g.fillRect(lane.x + 4, to - 2, lane.w - 8, 4);
	}
	if (s.picked.has(note))
	{
		g.fillStyle = look.note_pick;
		g.fillRect(lane.x - 2, to - high - 4, lane.w + 4, y - to + high + 8);
	}
	g.fillStyle = look.note_ink;
	g.fillRect(lane.x + 1, y - high, lane.w - 2, high);
	g.fillStyle = colour;
	g.fillRect(lane.x + 3, y - high + 2, lane.w - 6, high - 4);
}

/* where across the stage a point of a path is */
function across(p: t_place, note: t_note, x: number): number
{
	return p.x + (x / (note.kind === "laser"
		? SDVX.laser_most : OSU_FIELD.w)) * p.w;
}

/* a line along the points of a path: a laser, a juice stream */
function draw_path(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	note: t_note): void
{
	const { look } = s, light = g.globalAlpha;
	const points = note.path.map((q) => ({ x: across(p, note, q.x),
		y: y_of(s, p, note.at + q.tick) }));
	const line = (wide: number, colour: string, alpha: number): void =>
	{
		g.beginPath();
		for (const { x, y } of points)
			g.lineTo(x, y);
		g.lineWidth = wide;
		g.lineJoin = "miter";
		g.strokeStyle = colour;
		g.globalAlpha = light * alpha;
		g.stroke();
	};

	/* 1. the line, a bright core in it */
	if (s.picked.has(note))
		line(LASER_PX + 8, look.note_pick, 1);
	line(LASER_PX, look[note_colour(s.chart, note)], 0.62);
	line(4, look.note_rim, 0.9);
	g.globalAlpha = light;
	/* 2. what can be taken hold of */
	if (s.picked.has(note) || games_tool(s.chart.game, s.hand.cursor)?.kind
		=== note.kind)
		for (const { x, y } of points)
			draw_handle(g, x, y, look);
}

function draw_fruit(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	note: t_note): void
{
	const k = p.w / OSU_FIELD.w, { look } = s;
	const y = y_of(s, p, note.at), to = y_of(s, p, note.to);

	/* 1. a shower is the whole field */
	if (note.kind === "bananas")
	{
		const light = g.globalAlpha;

		g.fillStyle = s.picked.has(note) ? look.note_pick : look.gold;
		g.globalAlpha = light * 0.3;
		g.fillRect(p.x, to, p.w, y - to);
		g.globalAlpha = light;
		g.fillRect(p.x, y - 3, p.w, 3);
		g.fillRect(p.x, to, p.w, 3);
		return;
	}
	if (note.kind === "stream")
		draw_path(g, s, p, note);
	/* 2. a fruit, larger for a new combo's first */
	const at = { x: across(p, note, note.path[0].x), y,
		r: FRUIT * k * (1.4 - 0.1 * (s.chart.rules.cs ?? 4)) };

	if (s.picked.has(note))
		draw_disc(g, { ...at, r: at.r + 4 }, look.note_pick);
	draw_disc(g, at, look.note_rim);
	draw_disc(g, { ...at, r: at.r * 0.84 }, look[note_colour(s.chart, note)]);
	if ((note.marks & MARK.combo) !== 0)
		draw_ring(g, { ...at, r: at.r * 0.45 }, 3, look.note_ink);
}

function draw_note(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	note: t_note): void
{
	if (s.chart.game === "catch")
		draw_fruit(g, s, p, note);
	else if (note.kind === "laser")
		draw_path(g, s, p, note);
	else
		draw_block(g, s, p, note);
}

function draw(g: CanvasRenderingContext2D, s: t_scene): void
{
	/* 1. wide notes first, narrow ones and lasers over them */
	const p = fall_place(s);
	const from = s.now - ((s.h - p.judge) / p.beat + 1) * BEAT_TICKS;
	const notes = scene_notes(s, from,
		s.now + (p.judge / p.beat + 1) * BEAT_TICKS);
	const order = (n: t_note): number => n.kind === "laser" ? 2
		: Number(s.chart.game !== "sdvx" || n.lane < SDVX.fx);

	draw_grid(g, s, p);
	for (const layer of [0, 1, 2])
		for (let i = notes.length - 1; i >= 0; i--)
			if (order(notes[i]) === layer)
			{
				g.globalAlpha = notes[i].to < s.now - 1 ? PAST : 1;
				draw_note(g, s, p, notes[i]);
			}
	/* 2. what a press would do, and the plate that catches */
	g.globalAlpha = GHOST;
	if (s.ghost && !s.ghost.is_erase)
		draw_note(g, s, p, s.ghost.note);
	else if (s.ghost)
		draw_doomed(g, { ...middle(s, p, s.ghost.note), r: 12 }, s.look);
	g.globalAlpha = 1;
	if (s.chart.game === "catch")
		draw_plate(g, s, p, notes);
}

/* the catcher stands where the notes are caught */
function draw_plate(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	notes: readonly t_note[]): void
{
	const all = notes.filter((n) => n.path.length > 0);
	const last = all.findLast((n) => n.at <= s.now);
	const next = all.find((n) => n.at > s.now);
	const from = last && curve_x(last.path, s.now - last.at);
	const to = next?.path[0].x ?? from ?? 256;
	const gone = last ? Math.max(0, s.now - last.to) : 0;
	const share = next && last && s.now > last.to
		? gone / (next.at - last.to || 1) : Number(!last);
	const x = (from ?? to) + (to - (from ?? to)) * Math.min(1, share);

	g.fillStyle = s.look.text;
	g.fillRect(p.x + (x / OSU_FIELD.w) * p.w - 42, p.judge + 6, 84, 8);
}

function middle(s: t_scene, p: t_place, note: t_note)
	: { x: number; y: number }
{
	const lane = fall_lane(p, s.chart.game, note.lane);

	return { y: y_of(s, p, note.at) - NOTE_PX / 2, x: note.path.length > 0
		? across(p, note, note.path[0].x) : lane.x + lane.w / 2 };
}

/* is a point on a note */
function is_on(s: t_scene, p: t_place, note: t_note,
	at: { x: number; y: number }): boolean
{
	const y = y_of(s, p, note.at), to = y_of(s, p, note.to);
	const is_there = at.y <= y + 5 && at.y >= to - NOTE_PX - 4;
	const lane = fall_lane(p, s.chart.game, note.lane);

	/* 1. over the whole field, or on a lane */
	if (note.kind === "bananas")
		return is_there;
	if (note.path.length === 0)
		return is_there && at.x >= lane.x && at.x < lane.x + lane.w;
	/* 2. or along a path */
	/* a path: beside its line there, or on a slam */
	const tick = s.now + ((p.judge - at.y) / p.beat) * BEAT_TICKS - note.at;
	const x = across(p, note, curve_x(note.path,
		Math.max(0, Math.min(note.to - note.at, tick))));
	const slam = note.path.some((q, i) => i > 0
		&& q.tick === note.path[i - 1].tick
		&& Math.abs(y_of(s, p, note.at + q.tick) - at.y) < LASER_PX / 2
		&& (across(p, note, q.x) - at.x)
			* (across(p, note, note.path[i - 1].x) - at.x) <= 0);

	return slam || (at.y <= y + 20 && at.y >= to - 20
		&& Math.abs(at.x - x) < LASER_PX);
}

function spot(s: t_scene, x: number, y: number): t_spot
{
	/* 1. when, and across the field */
	const p = fall_place(s), { game, keys } = s.chart;
	const tick = s.now + ((p.judge - y) / p.beat) * BEAT_TICKS;
	const share = Math.min(1, Math.max(0, (x - p.x) / p.w));
	const column = Math.min(p.columns - 1, Math.floor(share * p.columns));
	const reach = Math.min((NOTE_PX / p.beat) * BEAT_TICKS,
		0.6 * BEAT_TICKS / s.snap);
	/* at the sides of the BT lanes are the knobs' */
	const side = column === 0 ? SDVX.laser : SDVX.laser + 1;
	const kind = games_tool_at(game, s.hand.cursor, game === "sdvx"
		&& (column === 0 || column === p.columns - 1) ? side : 0);
	/* 2. what is under it, what is drawn last first */
	const near = scene_notes(s, tick - BEAT_TICKS, tick + BEAT_TICKS)
		.filter((n) => is_on(s, p, n, { x, y }));
	const wide = (n: t_note): number => n.kind === "laser" ? 0
		: fall_lane(p, game, n.lane).w;
	const hit = near.filter((n) => !kind || kind.kind === n.kind
		|| n.kind !== "laser").sort((a, b) => wide(a) - wide(b))
		.find((n) => !kind?.lanes || (n.lane >= kind.lanes[0]
			&& n.lane <= kind.lanes[1])) ?? null;
	const base = { tick, reach, hit, bar: timing_bar_of(s.timing, tick) };

	if (game === "catch")
		return { ...base, lane: 0, row: share,
			x: Math.round(share * OSU_FIELD.w) };
	if (game === "sdvx")
		return { ...base, x: Math.round(share * SDVX.laser_most),
			lane: kind?.kind === "laser" ? side
				: Math.min(3, Math.max(0, column - 1)), row: share };
	return { ...base, lane: column, row: (column + 0.5) / keys };
}

export const STAGE_FALL: t_painter = { draw, spot };
