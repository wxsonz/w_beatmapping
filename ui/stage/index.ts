// The chart as its game shows it. Notes can be written on it. One canvas, a
// painter for each way games show notes; it draws only when something changed
// (TS-10).
import { notes_longest } from "../../core/notes/index.ts";
import { timing_tick_of } from "../../core/timing/index.ts";
import type
{
	t_chart, t_game, t_hand, t_note, t_spot, t_timing,
} from "../../shared/index.ts";
import type { t_ghost } from "../pen/index.ts";
import type { t_look } from "../track/index.ts";
import { STAGE_FALL } from "./stage_fall.ts";
import { STAGE_LANE } from "./stage_lane.ts";
import { STAGE_OSU } from "./stage_osu.ts";
import { STAGE_PANELS } from "./stage_panels.ts";
import { STAGE_RING } from "./stage_ring.ts";
import type { t_painter, t_scene } from "./stage_scene.ts";

export { lane_scale } from "./stage_lane.ts";

const PAINTERS: Readonly<Record<t_game, t_painter>> =
{
	taiko: STAGE_LANE, tja: STAGE_LANE, catch: STAGE_FALL, mania: STAGE_FALL,
	sdvx: STAGE_FALL, osu: STAGE_OSU, jubeat: STAGE_PANELS,
	maimai: STAGE_RING,
};

type t_held =
{
	timing: t_timing;
	rate: number;
	cuts: readonly number[];
	chart: t_chart | null;
	longest: number;
	picked: ReadonlySet<t_note>;
	ghost: t_ghost | null;
	snap: number;
	/* the playhead, samples */
	head: number;
	is_playing: boolean;
	hand: t_hand;
	/* the pointer, null when it is not over the stage */
	at: { x: number; y: number } | null;
	is_held: boolean;
	frame: number;
};

export type t_stage_calls =
{
	readonly press: (spot: t_spot, is_right: boolean) => void;
	/* a press with a hand that does not write */
	readonly click: (spot: t_spot) => void;
	readonly drag: (spot: t_spot) => void;
	readonly release: () => void;
	readonly point: (spot: t_spot | null) => void;
	/* the wheel: one part of a beat on, or back */
	readonly step: (by: 1 | -1) => void;
	/* the wheel with Alt: a finer or a coarser grid */
	readonly snap: (by: 1 | -1) => void;
	readonly pixel_ratio: () => number;
	/* its colours may change: `redraw` after that */
	readonly look: t_look;
};

export type t_stage =
{
	readonly set_song: (timing: t_timing, rate: number,
		cuts: readonly number[]) => void;
	readonly set_chart: (chart: t_chart | null, snap: number,
		picked: readonly t_note[]) => void;
	readonly set_ghost: (ghost: t_ghost | null) => void;
	readonly set_hand: (hand: t_hand) => void;
	readonly set_head: (sample: number, is_playing: boolean) => void;
	/* other colours */
	readonly redraw: () => void;
};

/* this moment as the painters need it; null before there is a chart */
function scene_of(canvas: HTMLCanvasElement, h: t_held,
	look: t_look): t_scene | null
{
	return h.chart && { ...h, chart: h.chart, look,
		now: timing_tick_of(h.timing, h.rate, h.head),
		w: canvas.clientWidth, h: canvas.clientHeight };
}

function paint(canvas: HTMLCanvasElement, h: t_held,
	calls: t_stage_calls): void
{
	const g = canvas.getContext("2d"), ratio = calls.pixel_ratio();
	const s = scene_of(canvas, h, calls.look);

	if (!g || !s || s.w === 0)
		return;
	/* 1. a clean picture */
	/* as sharp as the screen, and empty */
	const w = Math.round(s.w * ratio), tall = Math.round(s.h * ratio);

	if (canvas.width !== w || canvas.height !== tall)
		Object.assign(canvas, { width: w, height: tall });
	g.setTransform(ratio, 0, 0, ratio, 0, 0);
	g.fillStyle = s.look.back;
	g.fillRect(0, 0, s.w, s.h);
	/* 2. the game's own on it */
	PAINTERS[s.chart.game].draw(g, s);
}

function listen(canvas: HTMLCanvasElement, h: t_held,
	calls: t_stage_calls): void
{
	const spot = (e: PointerEvent): t_spot | null =>
	{
		const s = scene_of(canvas, h, calls.look);

		return s && { ...PAINTERS[s.chart.game].spot(s, e.offsetX, e.offsetY),
			is_more: e.shiftKey };
	};

	/* 1. the wheel moves the song, with Alt the grid */
	canvas.addEventListener("wheel", (e) =>
	{
		e.preventDefault();
		const by = (e.deltaY || e.deltaX) > 0 ? 1 : -1;

		if (e.altKey)
			calls.snap(by > 0 ? -1 : 1);
		else
			calls.step(by);
	}, { passive: false });
	canvas.addEventListener("contextmenu", (e) => e.preventDefault());
	/* 2. a press writes; the middle button plays from there */
	canvas.addEventListener("pointerdown", (e) =>
	{
		const at = spot(e);

		if (h.is_held || !at)
			return;
		e.preventDefault();
		if (!h.hand.is_pen || e.button === 1)
		{
			calls.click(at);
			return;
		}
		canvas.setPointerCapture(e.pointerId);
		h.is_held = true;
		calls.press(at, e.button === 2);
	});
	canvas.addEventListener("pointermove", (e) =>
	{
		const at = spot(e);

		h.at = { x: e.offsetX, y: e.offsetY };
		if (at && h.is_held)
			calls.drag(at);
		else
			calls.point(at);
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
		h.at = null;
		calls.point(null);
	});
}

export function stage_create(
	canvas: HTMLCanvasElement, calls: t_stage_calls): t_stage
{
	const h: t_held = {
		timing: { offset: 0, bpm: 120 }, rate: 44100, cuts: [], chart: null,
		longest: 0, picked: new Set(), ghost: null, snap: 4, head: 0,
		is_playing: false, hand: { cursor: "", is_pen: false }, at: null,
		is_held: false, frame: 0,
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
		set_chart: (chart, snap, picked) => set({ chart, snap,
			picked: new Set(picked), longest: chart?.notes === h.chart?.notes
				? h.longest : notes_longest(chart?.notes ?? []) }),
		set_ghost: (ghost) =>
		{
			if (ghost || h.ghost)
				set({ ghost });
		},
		set_hand: (hand) =>
		{
			canvas.dataset.cursor = hand.cursor;
			set({ hand });
		},
		set_head: (head, is_playing) =>
		{
			/* the song moved under a pointer that rests */
			set({ head, is_playing });
			const s = h.at && !h.is_held && !is_playing
				? scene_of(canvas, h, calls.look) : null;

			if (s && h.at)
				calls.point(PAINTERS[s.chart.game].spot(s, h.at.x, h.at.y));
		},
		redraw,
	};
}
