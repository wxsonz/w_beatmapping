// The sixteen panels of jubeat: a marker grows on a panel until it is to be
// hit, a hold's tail runs to it from another panel.
import { timing_bar_of } from "../../core/timing/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_note, t_spot } from "../../shared/index.ts";
import { note_colour } from "../note/index.ts";
import { pen_tail_panel } from "../pen/index.ts";
import
{
	GHOST, draw_doomed, scene_can_hit, scene_notes, scene_until,
	scene_window,
} from "./stage_scene.ts";
import type { t_painter, t_scene } from "./stage_scene.ts";

/* a marker is seen this long before its hit, and its flash after, s */
const LEAD_S = 0.55;
const FLASH_S = 0.22;
/* between two panels, of a panel */
const GAP = 0.09;
const PAD = 12;

type t_place =
	{ readonly x: number; readonly y: number; readonly size: number };

function place_of(s: t_scene): t_place
{
	const all = Math.min(s.w, s.h) - 2 * PAD;

	return { size: all / (4 + 3 * GAP),
		x: (s.w - all) / 2, y: (s.h - all) / 2 };
}

function corner(p: t_place, panel: number): { x: number; y: number }
{
	const step = p.size * (1 + GAP);

	return { x: p.x + (panel & 3) * step, y: p.y + (panel >> 2) * step };
}

/* a hold's tail: an arrow from its panel to the head's, nearer as it ends */
function draw_tail(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	note: t_note): void
{
	const a = corner(p, pen_tail_panel(note.lane, note.shape));
	const b = corner(p, note.lane), half = p.size / 2;
	const done = Math.max(0, Math.min(1,
		(s.now - note.at) / (note.to - note.at)));
	const x = a.x + (b.x - a.x) * done + half;
	const y = a.y + (b.y - a.y) * done + half;

	/* 1. the way it still has to go */
	g.strokeStyle = s.look.orange;
	g.lineWidth = p.size * 0.16;
	g.beginPath();
	g.moveTo(x, y);
	g.lineTo(b.x + half, b.y + half);
	g.stroke();
	/* 2. its head, pointing there */
	g.save();
	g.translate(x, y);
	g.rotate(Math.atan2(b.y - a.y, b.x - a.x));
	g.fillStyle = s.look.note_rim;
	g.beginPath();
	g.moveTo(p.size * 0.3, 0);
	g.lineTo(-p.size * 0.2, -p.size * 0.26);
	g.lineTo(-p.size * 0.2, p.size * 0.26);
	g.fill();
	g.restore();
}

/* the marker opens from the middle, then flashes */
function draw_marker(g: CanvasRenderingContext2D, s: t_scene, p: t_place,
	note: t_note): void
{
	const { x, y } = corner(p, note.lane), until = scene_until(s, note.at);
	const is_held = s.now >= note.at && s.now < note.to;
	const size = p.size * Math.min(1, Math.max(0.12, 1 - until / LEAD_S));
	const at = { x: x + (p.size - size) / 2, y: y + (p.size - size) / 2 };
	const light = is_held || until >= 0 ? 1 : 1 + until / FLASH_S;

	/* 1. only from a while before it to just after */
	if (until > LEAD_S || light <= 0)
		return;
	if (s.picked.has(note))
	{
		g.strokeStyle = s.look.note_pick;
		g.lineWidth = 6;
		g.strokeRect(x - 1, y - 1, p.size + 2, p.size + 2);
	}
	/* 2. it grows until it fills the panel */
	g.globalAlpha *= 0.25 + 0.6 * light;
	g.fillStyle = s.look[note_colour(s.chart, note)];
	g.fillRect(at.x, at.y, size, size);
	g.fillStyle = s.look.back;
	if (until > 0)
		g.fillRect(at.x + size * 0.3, at.y + size * 0.3, size * 0.4,
			size * 0.4);
}

function draw(g: CanvasRenderingContext2D, s: t_scene): void
{
	/* 1. the panels */
	const p = place_of(s);
	const notes = scene_notes(s, ...scene_window(s, FLASH_S, LEAD_S));

	for (let panel = 0; panel < 16; panel++)
	{
		const { x, y } = corner(p, panel);

		g.fillStyle = s.look.grid;
		g.globalAlpha = 0.5;
		g.fillRect(x, y, p.size, p.size);
		g.globalAlpha = 1;
		g.strokeStyle = s.look.beat;
		g.lineWidth = 2;
		g.strokeRect(x, y, p.size, p.size);
	}
	/* 2. the markers, the tails over them */
	for (const note of notes.toReversed())
	{
		g.save();
		draw_marker(g, s, p, note);
		g.restore();
	}
	for (const note of notes)
		if (note.to > note.at && note.to > s.now
			&& scene_until(s, note.at) < LEAD_S)
			draw_tail(g, s, p, note);
	/* 3. what a press would do */
	if (!s.ghost)
		return;
	const { x, y } = corner(p, s.ghost.note.lane);

	if (s.ghost.is_erase)
		draw_doomed(g, { x: x + p.size / 2, y: y + p.size / 2,
			r: p.size * 0.3 }, s.look);
	else
	{
		g.globalAlpha = GHOST;
		g.fillStyle = s.look[note_colour(s.chart, s.ghost.note)];
		g.fillRect(x, y, p.size, p.size);
		g.globalAlpha = 1;
	}
}

function spot(s: t_scene, x: number, y: number): t_spot
{
	const p = place_of(s), step = p.size * (1 + GAP);
	const at = (n: number): number =>
		Math.max(0, Math.min(3, Math.floor(n / step)));
	const lane = 4 * at(y - p.y) + at(x - p.x);
	const near = scene_notes(s, ...scene_window(s, FLASH_S, LEAD_S))
		.filter((n) => n.lane === lane && scene_can_hit(s, n));

	return { tick: s.now, bar: timing_bar_of(s.timing, s.now), lane,
		is_now: true, reach: BEAT_TICKS / s.snap,
		hit: near.sort((a, b) =>
			Math.abs(a.at - s.now) - Math.abs(b.at - s.now))[0] ?? null };
}

export const STAGE_PANELS: t_painter = { draw, spot };
