import assert from "node:assert/strict";
import { test } from "node:test";
import { GAMES, GAME_IDS, MARK } from "../../../core/games/index.ts";
import { timing_places } from "../../../core/timing/index.ts";
import { BEAT_TICKS } from "../../../shared/index.ts";
import type { t_game, t_note, t_song, t_spot } from "../../../shared/index.ts";
import { pen_create } from "../../../ui/pen/index.ts";
import type { t_pen_owner } from "../../../ui/pen/index.ts";
import { session_chart, session_create } from "../../../ui/session/index.ts";
import type { t_session_owner } from "../../../ui/session/index.ts";

const Q = BEAT_TICKS / 4;

/* `n`: quarters of a beat */
const spot = (n: number): t_spot =>
	({ tick: n * Q, reach: Q * 0.4, bar: 0 });

function desk(game: t_game = "taiko"): { pen: t_pen_owner;
	session: t_session_owner;
	says: () => string }
{
	/* 1. a minute of silence at 120 BPM, and a pen over it */
	const session = session_create(() => {});

	session.open({ name: "", rate: 1000,
		mono: new Float32Array(60000) } as t_song);
	session.add_charts([session_chart("1", game)]);
	const pen = pen_create({
		chart: () => session.now().chart, grab: session.grab,
		set_notes: session.set_notes, last: () => 100 * BEAT_TICKS,
		wrote: () => {}, picked: () => {}, filled: () => {},
		/* sections of four beats */
		places: (tick, fill, every) => timing_places(session.now().timing,
			tick, every, fill === "song" ? { from: 0, to: 12 * BEAT_TICKS }
				: { from: tick - tick % (4 * BEAT_TICKS),
					to: tick - tick % (4 * BEAT_TICKS) + 4 * BEAT_TICKS }),
	});

	pen.set({ tool: "don", right: GAMES[game].right });
	return {
		session, pen,
		says: () => session.now().notes.map((n) =>
			[(n.marks & MARK.big) !== 0 ? "big " : "", n.kind, n.at / Q,
				n.to > n.at ? `-${n.to / Q}` : ""].join("")).join(" "),
	};
}

function stroke(pen: t_pen_owner, ...at: number[]): void
{
	pen.press(spot(at[0]), false);
	for (const n of at.slice(1))
		pen.drag(spot(n));
	pen.release();
}

test("B1 B2 B7 a click writes, changes, and takes away what it wrote", () =>
{
	const { pen, says } = desk();

	stroke(pen, 3.2);
	stroke(pen, 8, 8.1);
	assert.equal(says(), "don3 don8");
	pen.set({ tool: "ka", marks: MARK.big });
	stroke(pen, 3.1);
	assert.equal(says(), "big ka3 don8");
	/* a switch that is off now is no other note */
	pen.set({ marks: 0 });
	stroke(pen, 3);
	assert.equal(says(), "don8");
});

test("B1 dragged it paints every step, however fast, and stops at none", () =>
{
	const { pen, says } = desk();

	stroke(pen, 1);
	pen.set({ tool: "ka" });
	/* 1. over the don too: it becomes one of them */
	stroke(pen, 0, 4);
	assert.equal(says(), "ka0 ka1 ka2 ka3 ka4");
	/* 2. begun on one of its own it takes away, and leaves the others */
	pen.set({ tool: "don" });
	stroke(pen, 6);
	pen.set({ tool: "ka" });
	stroke(pen, 2, 8);
	assert.equal(says(), "ka0 ka1 don6");
	/* 3. a roll in the way stays */
	pen.set({ tool: "roll" });
	stroke(pen, 10, 12);
	pen.set({ tool: "ka" });
	stroke(pen, 9, 13);
	assert.equal(says(), "ka0 ka1 don6 ka9 roll10-12 ka12 ka13");
});

test("B12 the right button has the other tool, Shift the other size", () =>
{
	const { pen, says } = desk();
	const right = (n: number): void =>
	{
		pen.press(spot(n), true);
		pen.release();
	};

	right(1);
	stroke(pen, 2);
	pen.press({ ...spot(3), is_more: true }, false);
	pen.release();
	assert.equal(says(), "ka1 don2 big don3");
	/* 1. the left one has it: the right one gets the first */
	pen.set({ tool: "ka" });
	right(4);
	assert.equal(says(), "ka1 don2 big don3 don4");
	/* 2. what is put there, and beside a tool that does not write */
	pen.set({ right: "erase" });
	right(4);
	pen.set({ tool: "pick", right: "ka" });
	right(1);
	assert.equal(says(), "don2 big don3");
});

test("B13 a fill: the same beat in all of the section, or the song", () =>
{
	const { pen, session, says } = desk();
	const at = (from: number): t_spot => ({ ...spot(from), section: {
		from: from * Q, to: (from + 16) * Q } });

	/* 1. the place that is clicked, in every beat */
	pen.set({ fill: "section" });
	assert.equal(pen.ghost(spot(18))?.more?.length, 3);
	stroke(pen, 18);
	assert.equal(says(), "don18 don22 don26 don30");
	/* 2. what is there already stays, and all of them go together */
	pen.set({ fill: "song", every: 0 });
	stroke(pen, 18);
	assert.equal(says(), "don2 don18 don22 don26 don30 don34");
	assert.equal(pen.ghost(spot(18))?.is_erase, true);
	stroke(pen, 18);
	assert.equal(says(), "don22 don26 don30");
	assert.equal(session.undo(), "the notes");
	assert.equal(says(), "don2 don18 don22 don26 don30 don34");
	/* 3. a section's head does it for that one, on its first beat */
	pen.set({ fill: "one", every: BEAT_TICKS });
	pen.press(at(0), true);
	assert.equal(says(),
		"ka0 don2 ka4 ka8 ka12 don18 don22 don26 don30 don34");
	pen.set({ tool: "erase" });
	pen.press(at(16), false);
	assert.equal(says(), "ka0 don2 ka4 ka8 ka12 don34");
	pen.set({ tool: "pick" });
	pen.press(at(0), false);
	assert.equal(pen.picked().length, 5);
});

test("B14 the lane says which tap or hold it is", () =>
{
	const { pen, session } = desk("sdvx");
	const on = (n: number, lane: number, is_right: boolean): void =>
	{
		pen.press({ ...spot(n), lane, hit: null }, is_right);
		pen.release();
	};

	pen.set({ tool: "bt" });
	on(0, 2, false);
	on(0, 4, false);
	on(8, 5, true);
	on(8, 6, false);
	assert.deepEqual(session.now().notes.map((n) => [n.kind, n.lane]),
		[["tap", 2], ["tap", 4], ["hold", 5], ["laser", 6]]);
});

test("B15 painted across the lanes, each step where the pointer was", () =>
{
	const { pen, session } = desk("mania");
	const at = (n: number, lane: number): t_spot => ({ ...spot(n), lane,
		row: (lane + 0.5) / 4, hit: null });
	const says = (): string => session.now().notes.map((n) =>
		`${n.at / Q}:${n.lane}`).join(" ");

	pen.set({ tool: "tap" });
	pen.press(at(0, 0), false);
	pen.drag(at(3, 3));
	pen.release();
	assert.equal(says(), "0:0 1:1 2:2 3:3");
	/* straight across it is a chord; on two lines, what each was over */
	pen.press(at(8, 0), false);
	pen.drag({ ...at(40, 0), trail: [[at(8, 0), at(8, 2)],
		[at(40, 0), at(41, 0)]] });
	pen.release();
	assert.equal(says(),
		"0:0 1:1 2:2 3:3 8:0 8:1 8:2 40:0 41:0");
});

test("B3 B5 a roll as long as it is dragged, what was under it is back", () =>
{
	const { pen, says } = desk();

	stroke(pen, 6);
	pen.set({ tool: "roll" });
	stroke(pen, 20);
	assert.equal(says(), "don6 roll20-24");
	pen.press(spot(4), false);
	pen.drag(spot(9));
	assert.equal(says(), "roll4-9 roll20-24");
	pen.drag(spot(2));
	assert.equal(says(), "roll4-5 don6 roll20-24");
	pen.release();
	/* its own tool takes hold of its end */
	stroke(pen, 22, 30);
	assert.equal(says(), "roll4-5 don6 roll20-30");
	pen.set({ tool: "balloon", hits: 9 });
	stroke(pen, 40);
	assert.match(says(), /balloon40-44$/);
});

test("B4 B6 the eraser, on either button, and the ghost", () =>
{
	const { pen, says } = desk();

	for (const n of [1, 2, 3, 4])
		stroke(pen, n);
	pen.set({ right: "erase" });
	pen.press(spot(1), true);
	pen.release();
	assert.equal(says(), "don2 don3 don4");
	assert.equal(pen.ghost(spot(3))?.is_erase, true);
	assert.deepEqual([pen.ghost(spot(9.3))?.note.at, pen.ghost(null)],
		[9 * Q, null]);
	pen.set({ tool: "erase" });
	assert.equal(pen.ghost(spot(9)), null);
	assert.equal(pen.ghost(spot(3))?.is_erase, true);
	stroke(pen, 2, 3);
	assert.equal(says(), "don4");
	pen.set({ tool: "listen" });
	assert.equal(pen.ghost(spot(9)), null);
});

test("session B6 one stroke is one change, back and forth", () =>
{
	const { pen, session, says } = desk();

	stroke(pen, 1);
	stroke(pen, 4, 5, 6, 7);
	assert.equal(session.undo(), "the notes");
	assert.equal(says(), "don1");
	session.redo();
	assert.equal(says(), "don1 don4 don5 don6 don7");
	session.undo();
	session.set_timing({ bpm: 90 });
	session.set_timing({ bpm: 91 });
	assert.deepEqual([session.redo(), session.undo()], [null, "the timing"]);
	assert.equal(session.now().timing.bpm, 120);
	session.undo();
	assert.equal(says(), "");
});

test("B8 picked, moved together, copied, pasted, flipped, deleted", () =>
{
	const { pen, session, says } = desk();

	for (const n of [1, 2, 3, 9])
		stroke(pen, n);
	pen.set({ tool: "pick" });
	/* 1. dragged over an empty place, then by one of them */
	stroke(pen, 0.5, 2.5);
	assert.equal(pen.picked().length, 2);
	stroke(pen, 2, 6);
	assert.equal(says(), "don3 don5 don6 don9");
	assert.equal(pen.picked().length, 2);
	/* 2. a copy somewhere else, as ka */
	assert.equal(pen.copy(), 2);
	assert.equal(pen.paste(20 * Q), 2);
	pen.flip();
	assert.equal(says(), "don3 don5 don6 don9 ka20 ka21");
	pen.move({ ticks: -40 * Q, lanes: 0, x: 0, y: 0 });
	assert.equal(says(), "ka0 ka1 don3 don5 don6 don9");
	pen.remove();
	session.undo();
	assert.equal(says(), "ka0 ka1 don3 don5 don6 don9");
});

test("B9 osu!: a slider takes as long as it is, is bent, and unbent", () =>
{
	const { pen, session } = desk("osu");
	const at = (x: number, y: number): t_spot =>
		({ tick: 0, reach: Q, bar: 0, x, y, is_now: true });
	const drag = (a: t_spot, b: t_spot, is_right = false): t_note =>
	{
		pen.press({ ...a, hit: session.now().notes[0] ?? null }, is_right);
		pen.drag(b);
		pen.release();
		return session.now().notes[0];
	};

	pen.set({ tool: "slider" });
	/* 280 px at 1.4 is two beats */
	assert.equal(drag(at(100, 100), at(380, 100)).to, 8 * Q);
	const bent = drag(at(240, 104), at(240, 200));

	assert.deepEqual(bent.path.map((p) => [p.x, p.y]),
		[[100, 100], [240, 200], [380, 100]]);
	assert.ok(bent.to > 8 * Q);
	assert.equal(drag(at(240, 200), at(240, 200)).path.length, 2);
	/* a click that goes nowhere takes it away, a drag by its end does not */
	assert.equal(drag(at(380, 100), at(300, 100)).path[1].x, 300);
	assert.equal(drag(at(300, 100), at(300, 100)), undefined);
});

test("B10 a laser: straight sideways is a slam, Shift is a point more", () =>
{
	const { pen, session } = desk("sdvx");
	const at = (n: number, x: number, is_more = false): t_spot => ({
		...spot(n), x, lane: 6, is_more });

	pen.set({ tool: "laser_l" });
	pen.press(at(0, 0), false);
	pen.drag(at(0, 50));
	assert.deepEqual(session.now().notes[0].path.map((p) => [p.x, p.tick]),
		[[0, 0], [50, 0]]);
	pen.drag(at(8, 50));
	pen.release();
	pen.press({ ...at(4, 25), hit: session.now().notes[0] }, false);
	pen.drag(at(4, 0));
	pen.release();
	assert.deepEqual(session.now().notes[0].path.map((p) => [p.x, p.tick / Q]),
		[[0, 0], [0, 4], [50, 8]]);
});

test("B11 every tool of every game writes a note without a pointer", () =>
{
	for (const game of GAME_IDS)
		for (const { tool, kind } of GAMES[game].kinds)
		{
			const { pen, session } = desk(game);

			pen.set({ tool });
			for (const beat of [0, 9, 18, 27])
				pen.write({ tick: beat * 4 * Q, lane: GAMES[game].kinds.find(
					(k) => k.tool === tool)!.lanes?.[0] ?? 2, tool });
			const { notes } = session.now();

			assert.deepEqual(notes.map((n) => n.kind),
				[kind, kind, kind, kind], `${game} ${tool}`);
		}
});
