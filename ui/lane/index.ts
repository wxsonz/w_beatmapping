// The lane as the drum game shows it: notes fly to the judge mark at the
// game's own speed. Notes can be written on it. It draws only when something
// changed (TS-10).
import { timing_tick_of } from "../../core/timing/index.ts";
import { BAR_BEATS, BEAT_TICKS } from "../../shared/index.ts";
import type
{
	t_hand, t_note, t_spot, t_timing,
} from "../../shared/index.ts";
import { NOTE_BIG_R, NOTE_R, note_draw } from "../note/index.ts";
import type { t_ghost } from "../pen/index.ts";
import type { t_look } from "../track/index.ts";

/* the drum game's play screen, in its px: scripts/player.gd */
const GAME = { lane: 130, beat: 250, judge: 413, wide: 1920 } as const;
/* notes past the mark, and the one a press would write */
const PAST = 0.28;
const GHOST = 0.5;
/* the mark lights up this long after a note, beats */
const LIT_BEATS = 0.35;
/* lines closer than this, px, are not drawn */
const LINE_PX = 9;
const GRID = 0.28;

type t_held =
{
	timing: t_timing;
	rate: number;
	/* bars that start a section */
	cuts: readonly number[];
	notes: readonly t_note[];
	ghost: t_ghost | null;
	/* parts of a beat with a line each */
	snap: number;
	head: number;
	is_playing: boolean;
	hand: t_hand;
	/* the pointer, null when it is not over the lane */
	x: number | null;
	is_held: boolean;
	frame: number;
};

export type t_lane_calls =
{
	readonly press: (spot: t_spot, is_right: boolean) => void;
	/* a press with a hand that does not write */
	readonly click: (spot: t_spot) => void;
	readonly drag: (spot: t_spot) => void;
	readonly release: () => void;
	readonly point: (spot: t_spot | null) => void;
	/* the wheel: one part of a beat on, or back */
	readonly step: (by: 1 | -1) => void;
	readonly pixel_ratio: () => number;
	readonly look: t_look;
};

export type t_lane =
{
	readonly set_song: (timing: t_timing, rate: number,
		cuts: readonly number[]) => void;
	readonly set_notes: (notes: readonly t_note[], snap: number) => void;
	readonly set_ghost: (ghost: t_ghost | null) => void;
	readonly set_hand: (hand: t_hand) => void;
	readonly set_head: (sample: number, is_playing: boolean) => void;
};

/* how large the game's px are here, where the mark is, a beat's width */
export function lane_scale(w: number, h: number)
	: { k: number; judge: number; beat: number }
{
	const k = Math.min(w / GAME.wide, h / GAME.lane);

	return {
		k, beat: GAME.beat * k,
		judge: Math.max(NOTE_BIG_R * k + 12, w * (GAME.judge / GAME.wide)),
	};
}

type t_place =
{
	readonly w: number;
	readonly h: number;
	readonly k: number;
	readonly judge: number;
	readonly beat: number;
	/* the tick at the mark */
	readonly now: number;
};

function x_of(p: t_place, tick: number): number
{
	return p.judge + ((tick - p.now) / BEAT_TICKS) * p.beat;
}

/* beats, parts of beats, then bars with their numbers */
function draw_lines(g: CanvasRenderingContext2D, h: t_held, p: t_place,
	look: t_look): void
{
	/* 1. the grid that is written on, as far as it can be told apart */
	const parts = p.beat / h.snap >= LINE_PX ? h.snap : 1;
	const first = Math.max(0, Math.floor(
		(p.now / BEAT_TICKS - p.judge / p.beat) * parts));
	const count = Math.ceil((p.w / p.beat) * parts) + 1;

	for (let n = first; n <= first + count; n++)
	{
		const x = Math.round(x_of(p, (n / parts) * BEAT_TICKS));
		const beat = n / parts, bar = beat / BAR_BEATS;

		/* 2. a bar is a whole line, a section's is the ribbon's colour */
		if (bar % 1 === 0)
		{
			const is_cut = h.cuts.includes(bar);

			g.globalAlpha = 1;
			g.fillStyle = is_cut ? look.one : look.bar;
			g.fillRect(x - 1, 0, is_cut ? 3 : 2, p.h);
			g.font = `${Math.round(11 + 4 * p.k)}px ${look.font}`;
			g.fillText(String(bar + 1), x + 8, 17 + 2 * p.k);
			continue;
		}
		g.fillStyle = look.beat;
		g.globalAlpha = beat % 1 === 0 ? 2 * GRID : GRID;
		g.fillRect(x, p.h / 2 - NOTE_BIG_R * p.k, 1, 2 * NOTE_BIG_R * p.k);
	}
	g.globalAlpha = 1;
}

/* two rings, filled with light just after a note went through */
function draw_judge(g: CanvasRenderingContext2D, h: t_held, p: t_place,
	look: t_look): void
{
	const last = h.notes.findLast((n) => n.at <= p.now);
	const since = last ? (p.now - last.at) / BEAT_TICKS : Infinity;
	/* 1. how much light is left in it */
	const lit = last && h.is_playing && p.now < last.to
		? 0.7 : Math.max(0, 1 - since / LIT_BEATS);
	const ring = (r: number, wide: number, colour: string): void =>
	{
		g.beginPath();
		g.arc(p.judge, p.h / 2, r * p.k, 0, 2 * Math.PI);
		g.lineWidth = wide;
		g.strokeStyle = colour;
		g.stroke();
	};

	/* 2. the rings, the light in the inner one */
	ring(NOTE_BIG_R, 2, look.beat);
	ring(NOTE_R, 3, look.text);
	if (!last || !h.is_playing || lit <= 0)
		return;
	g.globalAlpha = 0.75 * lit;
	g.fillStyle = look[last.kind];
	g.fill();
	g.globalAlpha = 1;
}

function paint(canvas: HTMLCanvasElement, h: t_held,
	{ look, pixel_ratio }: t_lane_calls): void
{
	const g = canvas.getContext("2d"), ratio = pixel_ratio();
	const w = canvas.clientWidth, tall = canvas.clientHeight;

	/* 1. as sharp as the screen, and empty but for the hit band */
	if (canvas.width !== Math.round(w * ratio)
		|| canvas.height !== Math.round(tall * ratio))
		Object.assign(canvas, { width: Math.round(w * ratio),
			height: Math.round(tall * ratio) });
	if (!g || w === 0)
		return;
	const p = { w, h: tall, now: now_of(h), ...lane_scale(w, tall) };

	g.setTransform(ratio, 0, 0, ratio, 0, 0);
	g.fillStyle = look.back;
	g.fillRect(0, 0, w, tall);
	g.fillStyle = look.grid;
	g.globalAlpha = 0.42;
	g.fillRect(0, (tall - 0.8 * GAME.lane * p.k) / 2, w,
		0.8 * GAME.lane * p.k);
	g.globalAlpha = 1;
	draw_lines(g, h, p, look);
	draw_judge(g, h, p, look);
	/* 2. the notes, the next one on top, those gone by faint */
	const put = (note: t_note): void => note_draw(g, note, {
		x: x_of(p, note.at), to_x: x_of(p, note.to), y: tall / 2,
		r: NOTE_R * p.k,
	}, look);

	for (const note of h.notes.toReversed())
	{
		if (x_of(p, note.to) < -p.beat || x_of(p, note.at) > w + p.beat)
			continue;
		const is_past = note.to < p.now - 1;

		g.globalAlpha = is_past ? PAST : 1;
		put(note);
	}
	/* 3. what a press would do */
	if (h.ghost && !h.ghost.is_erase)
	{
		g.globalAlpha = GHOST;
		put(h.ghost.note);
	}
	else if (h.ghost)
		draw_doomed(g, h.ghost.note, p, look);
	g.globalAlpha = 1;
}

/* the note the eraser would take: crossed out */
function draw_doomed(g: CanvasRenderingContext2D, note: t_note, p: t_place,
	look: t_look): void
{
	const x = x_of(p, note.at), y = p.h / 2, r = NOTE_R * p.k * 0.62;

	g.globalAlpha = 1;
	g.strokeStyle = look.back;
	g.lineWidth = 7 * p.k;
	g.beginPath();
	g.moveTo(x - r, y - r);
	g.lineTo(x + r, y + r);
	g.moveTo(x + r, y - r);
	g.lineTo(x - r, y + r);
	g.stroke();
}

function now_of(h: t_held): number
{
	return timing_tick_of(h.timing, h.rate, h.head);
}

/* the place in the song under an x of the lane */
function spot_at(canvas: HTMLCanvasElement, h: t_held, x: number): t_spot
{
	const s = lane_scale(canvas.clientWidth, canvas.clientHeight);
	const tick = now_of(h) + ((x - s.judge) / s.beat) * BEAT_TICKS;

	return {
		tick, bar: tick / BEAT_TICKS / BAR_BEATS,
		reach: (NOTE_R * s.k * BEAT_TICKS) / s.beat
			* Math.min(1, 3 / h.snap),
	};
}

function listen(canvas: HTMLCanvasElement, h: t_held,
	calls: t_lane_calls): void
{
	const spot = (x: number): t_spot => spot_at(canvas, h, x);

	/* 1. the wheel moves the song under the mark */
	canvas.addEventListener("wheel", (e) =>
	{
		e.preventDefault();
		calls.step((e.deltaY || e.deltaX) > 0 ? 1 : -1);
	}, { passive: false });
	canvas.addEventListener("contextmenu", (e) => e.preventDefault());
	/* 2. a press writes, or erases */
	canvas.addEventListener("pointerdown", (e) =>
	{
		if (e.button === 1 || h.is_held)
			return;
		e.preventDefault();
		if (!h.hand.is_pen)
		{
			calls.click(spot(e.offsetX));
			return;
		}
		canvas.setPointerCapture(e.pointerId);
		h.is_held = true;
		calls.press(spot(e.offsetX), e.button === 2);
	});
	canvas.addEventListener("pointermove", (e) =>
	{
		h.x = e.offsetX;
		if (h.is_held)
			calls.drag(spot(h.x));
		else
			calls.point(spot(h.x));
	});
	/* 3. let go */
	const release = (): void =>
	{
		if (h.is_held)
			calls.release();
		h.is_held = false;
	};

	canvas.addEventListener("pointerup", release);
	canvas.addEventListener("pointercancel", release);
	canvas.addEventListener("pointerleave", () =>
	{
		h.x = null;
		calls.point(null);
	});
}

export function lane_create(
	canvas: HTMLCanvasElement, calls: t_lane_calls): t_lane
{
	const h: t_held = {
		timing: { offset: 0, bpm: 120 }, rate: 44100, cuts: [], notes: [],
		ghost: null, snap: 4, head: 0, is_playing: false,
		hand: { cursor: "", is_pen: false }, x: null, is_held: false,
		frame: 0,
	};
	const redraw = (): void =>
	{
		h.frame ||= requestAnimationFrame(() =>
		{
			h.frame = 0;
			paint(canvas, h, calls);
		});
	};
	/* 1. every change is drawn once, in the next frame */
	const set = (change: Partial<t_held>): void =>
	{
		Object.assign(h, change);
		redraw();
	};

	/* 2. the pointer, the size, and what others may set */
	listen(canvas, h, calls);
	new ResizeObserver(redraw).observe(canvas);
	return {
		set_song: (timing, rate, cuts) => set({ timing, rate, cuts }),
		set_notes: (notes, snap) => set({ notes, snap }),
		set_ghost: (ghost) =>
		{
			if (ghost || h.ghost)
				set({ ghost });
		},
		set_hand: (hand) =>
		{
			canvas.dataset.cursor = hand.cursor;
			h.hand = hand;
		},
		set_head: (head, is_playing) =>
		{
			/* the song moved under a pointer that rests */
			set({ head, is_playing });
			if (h.x !== null && !h.is_held)
				calls.point(spot_at(canvas, h, h.x));
		},
	};
}
