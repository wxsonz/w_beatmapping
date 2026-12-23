import assert from "node:assert/strict";
import { test } from "node:test";
import { GAMES, GAME_IDS, MARK } from "../../../core/games/index.ts";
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
		wrote: () => {}, picked: () => {},
	});

	pen.set({ tool: "don" });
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

test("B1 B2 B7 written on the grid, held, changed, never doubled", () =>
{
	const { pen, says } = desk();

	stroke(pen, 3.2);
	assert.equal(says(), "don3");
	stroke(pen, 8, 8.1);
	stroke(pen, 5, 6, 7.1);
	assert.equal(says(), "don3 don7 don8");
	pen.set({ tool: "ka", marks: MARK.big });
	stroke(pen, 3.1);
	assert.equal(says(), "big ka3 don7 don8");
	stroke(pen, 3, 12);
	assert.equal(says(), "don7 don8 big ka12");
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

test("B4 B6 the eraser, any tool's right button, and the ghost", () =>
{
	const { pen, says } = desk();

	for (const n of [1, 2, 3, 4])
		stroke(pen, n);
	pen.press(spot(1), true);
	pen.release();
	assert.equal(says(), "don2 don3 don4");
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
	stroke(pen, 1);
	stroke(pen, 4, 5, 6, 7);
	assert.equal(session.undo(), "the notes");
	assert.equal(says(), "don1");
	session.redo();
	assert.equal(says(), "don1 don7");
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
	assert.equal(drag(at(240, 200), at(240, 200), true).path.length, 2);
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
				pen.write(beat * 4 * Q, 2);
			const { notes } = session.now();

			assert.deepEqual(notes.map((n) => n.kind),
				[kind, kind, kind, kind], `${game} ${tool}`);
		}
});
