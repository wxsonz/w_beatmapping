import assert from "node:assert/strict";
import { test } from "node:test";
import { GAMES, GAME_IDS, games_note } from "../../../core/games/index.ts";
import
{
	NOTES_SNAPS, notes_between, notes_flip,
	notes_hits, notes_longest, notes_move,
	notes_near, notes_put, notes_reuse, notes_snap, notes_step,
} from "../../../core/notes/index.ts";
import { BEAT_TICKS } from "../../../shared/index.ts";
import type { t_note } from "../../../shared/index.ts";

const don = (at: number): t_note => games_note({ kind: "don", at });
const roll = (at: number, to: number): t_note =>
	games_note({ kind: "roll", at, to });
const put = (notes: t_note[], one: t_note): t_note[] =>
	notes_put(notes, [one], "taiko");
const hold = (lane: number, at: number, to: number): t_note =>
	games_note({ kind: "hold", lane, at, to });

test("B1 in order, none on top of another", () =>
{
	const two = put(put([], don(30)), don(10));

	assert.deepEqual(two.map((n) => n.at), [10, 30]);
	assert.deepEqual(put(two, { ...don(10), kind: "ka" })
		.map((n) => n.kind), ["ka", "don"]);
	/* a roll swallows what is in it, not what is at its end */
	const all = put(two, roll(5, 30));

	assert.deepEqual(all.map((n) => n.kind), ["roll", "don"]);
	assert.deepEqual(put(all, don(20)).map((n) => n.at), [20, 30]);
	assert.deepEqual(put([roll(0, 50)], roll(40, 90)).length, 1);
	assert.deepEqual(put([roll(0, 50)], roll(50, 90)).length, 2);
});

test("B1 lanes, and slides from one button", () =>
{
	const two = notes_put([hold(0, 0, 90)], [hold(1, 10, 50)], "mania");

	assert.equal(two.length, 2);
	assert.equal(notes_put(two, [hold(0, 20, 30)], "mania").length, 2);
	const slide = (shape: string, at = 0): t_note =>
		games_note({ kind: "slide", at, to: at + 500, shape });
	const three = notes_put([slide("-4")], [slide("-6"), slide("-4", 100)],
		"maimai");

	assert.equal(three.length, 3);
	assert.equal(notes_put(three, [slide("-4")], "maimai").length, 3);
});

test("B2 on the grid, inside the song", () =>
{
	for (const snap of NOTES_SNAPS)
		assert.equal(BEAT_TICKS % snap, 0);
	assert.equal(notes_snap(149, 100, 1000), 100);
	assert.equal(notes_snap(-80, 100, 1000), 0);
	assert.equal(notes_snap(5000, 100, 1050), 1000);
	assert.deepEqual([notes_step(100, 100, 1), notes_step(100, 100, -1),
		notes_step(150, 100, 1), notes_step(150, 100, -1),
		notes_step(0, 100, -1)], [200, 0, 200, 100, 0]);
});

test("B3 the nearest in reach, else the roll around it", () =>
{
	const all = [don(10), don(20), roll(100, 200)];

	assert.equal(notes_near(all, { tick: 16, reach: 10 }), all[1]);
	assert.equal(notes_near(all, { tick: 50, reach: 10 }), null);
	assert.equal(notes_near(all, { tick: 160, reach: 10 }), all[2]);
	const two = [hold(0, 0, 50), hold(3, 5, 9)];

	assert.equal(notes_near(two, { tick: 4, reach: 9, lane: 3 }), two[1]);
	assert.equal(notes_near(two, { tick: 4, reach: 9, lane: 2 }), null);
});

test("B4 rolls and balloons are many hits, a slider its ends", () =>
{
	const hits = notes_hits([don(0), roll(0, BEAT_TICKS),
		{ ...roll(0, 100), kind: "balloon", hits: 5 }], "taiko");

	assert.equal(hits.length, 1 + 4 + 5);
	assert.deepEqual(hits.slice(5).map((h) => h.tick), [0, 20, 40, 60, 80]);
	assert.deepEqual(notes_hits([games_note(
		{ kind: "slider", at: 0, to: 90, hits: 3 })], "osu")
		.map((h) => h.tick), [0, 30, 60, 90]);
});

test("B5 a window finds what a full search finds", () =>
{
	const notes = notes_put([], Array.from({ length: 400 }, (_, i) =>
		hold(i % 7, i * 13, i * 13 + (i % 5) * 60)), "mania");
	const longest = notes_longest(notes);

	for (const [from, to] of [[0, 100], [999, 1400], [5100, 9999], [7, 7]])
		assert.deepEqual(notes_between(notes, from, to, longest),
			notes.filter((n) => n.to >= from && n.at <= to));
});

test("B6 moved together, as far as there is room", () =>
{
	const two = [hold(1, 50, 80), hold(3, 90, 90)];
	const moved = notes_move(two, { ticks: -70, lanes: 5 },
		{ last: 1000, lanes: 6 });

	assert.deepEqual(moved.map((n) => [n.lane, n.at, n.to]),
		[[3, 0, 30], [5, 40, 40]]);
});

test("B7 flipped twice, every kind of every game is as it was", () =>
{
	for (const game of GAME_IDS)
		for (const { kind, lanes } of GAMES[game].kinds)
			for (const lane of new Set([lanes?.[0] ?? 0, lanes?.[1] ?? 0]))
			{
				const path = ["osu", "catch", "sdvx"].includes(game)
					? [{ x: 10, y: 20, tick: 0 }, { x: 50, y: 0, tick: 9 }]
					: [];
				const note = games_note({ kind, at: 0, to: 9, lane, path,
					shape: kind === "slide" ? "pp4" : "" });
				const once = notes_flip([note], game, 4);

				assert.deepEqual(notes_flip(once, game, 4), [note],
					`${game} ${kind} ${lane}`);
				/* the middle of the glass is its own mirror */
				if (lane !== 16 && kind !== "roll" && kind !== "balloon"
					&& kind !== "spinner" && kind !== "bananas")
					assert.notDeepEqual(once, [note], `${game} ${kind}`);
			}
});

test("B8 a written part is copied to the empty ones with its letter", () =>
{
	const part = (at: number, to: number, letter: string)
		: { at: number; to: number; letter: string } => ({ at, to, letter });
	const parts = [part(0, 100, "A"), part(100, 200, ""), part(200, 300, "A"),
		part(300, 400, "A"), part(400, 450, "A"), part(450, 550, "")];
	/* 1. from the nearest; the third has its own already, and keeps it */
	const written = [don(10), roll(60, 90), don(230)];
	const { notes, filled } = notes_reuse(written, parts);

	assert.deepEqual(filled, [3, 4]);
	assert.deepEqual(notes.map((n) => n.at), [10, 60, 230, 330, 430]);
	/* 2. two as near: the one before; what is cut off is left out */
	const between = notes_reuse([don(10), roll(40, 90), don(480)],
		[part(0, 100, "A"), part(100, 150, "A"), part(450, 550, "A")]);

	assert.deepEqual(between.notes.map((n) => n.at), [10, 40, 110, 480]);
	/* 3. a long note that reaches in takes the room; nothing to do is that */
	assert.deepEqual(notes_reuse([don(10), roll(150, 250)],
		parts.slice(0, 3)).filled, []);
	assert.deepEqual(notes_reuse([], parts), { notes: [], filled: [] });
});
