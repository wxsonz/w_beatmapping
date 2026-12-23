import assert from "node:assert/strict";
import { test } from "node:test";
import { BEAT_TICKS } from "../../../shared/index.ts";
import type { t_song, t_spot } from "../../../shared/index.ts";
import { pen_create } from "../../../ui/pen/index.ts";
import type { t_pen_owner } from "../../../ui/pen/index.ts";
import { session_create } from "../../../ui/session/index.ts";
import type { t_session_owner } from "../../../ui/session/index.ts";

const Q = BEAT_TICKS / 4;

/* `n`: quarters of a beat */
const spot = (n: number): t_spot =>
	({ tick: n * Q, reach: Q * 0.4, bar: 0 });

function desk(): { pen: t_pen_owner; session: t_session_owner;
	says: () => string }
{
	/* 1. a minute of silence at 120 BPM, and a pen over it */
	const session = session_create(() => {});

	session.open({ name: "", rate: 1000,
		mono: new Float32Array(60000) } as t_song);
	return {
		session,
		pen: pen_create({
			notes: () => session.now().notes, grab: session.grab_notes,
			set_notes: session.set_notes, last: () => 100 * BEAT_TICKS,
			wrote: () => {},
		}),
		says: () => session.now().notes.map((n) =>
			[n.is_big ? "big " : "", n.kind, n.at / Q,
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
	pen.set({ tool: "ka", is_big: true });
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

test("session B6 one stroke is one change to take back", () =>
{
	const { pen, session, says } = desk();

	stroke(pen, 1);
	stroke(pen, 1);
	stroke(pen, 4, 5, 6, 7);
	session.undo_notes();
	assert.equal(says(), "don1");
	session.set_timing({ bpm: 90 });
	assert.equal(says(), "don1");
	session.undo_notes();
	assert.deepEqual([says(), session.now().can_undo_notes], ["", false]);
});
