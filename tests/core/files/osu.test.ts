import assert from "node:assert/strict";
import { test } from "node:test";
import { osu_read } from "../../../core/files/osu_read.ts";
import { osu_write } from "../../../core/files/osu_write.ts";
import { GAMES, games_note } from "../../../core/games/index.ts";
import { BEAT_TICKS as B } from "../../../shared/index.ts";
import type { t_game, t_note } from "../../../shared/index.ts";

const RATE = 48000;
const TIMING = { offset: 4800, bpm: 150, tempos: [{ tick: 17 * B, bpm: 200 }],
	meters: [{ bar: 2, num: 3, den: 4 }] };
const META = { title: "T", artist: "A", creator: "C", tags: "x", preview: -1 };
const at = (x: number, y = 0, tick = 0): t_note["path"][number] =>
	({ x, y, tick });
const NOTES: Partial<Record<t_game, t_note[]>> = {
	osu: [games_note({ kind: "circle", at: 0, marks: 5, path: [at(9, 8)] }),
		games_note({ kind: "slider", at: B, to: 3 * B, hits: 2,
			path: [at(100, 100), at(240, 100)] }),
		games_note({ kind: "slider", at: 4 * B, to: 5 * B,
			path: [at(0, 0), at(100, 100), at(300, 0)] }),
		games_note({ kind: "spinner", at: 17 * B, to: 20 * B })],
	taiko: [games_note({ kind: "don", at: 0, marks: 1 }),
		games_note({ kind: "ka", at: B / 3 }),
		games_note({ kind: "roll", at: B, to: 2 * B }),
		games_note({ kind: "balloon", at: 18 * B, to: 19 * B, hits: 10 })],
	catch: [games_note({ kind: "fruit", at: 0, path: [at(77)] }),
		games_note({ kind: "stream", at: B, to: 3 * B, path: [at(100),
			at(200, 0, B), at(50, 0, 2 * B)] })],
	mania: [games_note({ kind: "tap", at: 0, lane: 6 }),
		games_note({ kind: "hold", at: B / 4, to: 17 * B, lane: 2 })],
};

for (const [game, notes] of Object.entries(NOTES) as [t_game, t_note[]][])
	test(`B1 ${game}: what is written is read again`, () =>
	{
		const rules = Object.fromEntries(
			GAMES[game].rules.map((r) => [r.id, r.usual]));
		const effects = [{ tick: 2 * B, speed: 1.5, is_hot: true }];
		const chart = { id: "1", game, name: "N", level: 0,
			keys: game === "mania" ? 7 : 4, rules, notes, effects };
		const [file] = osu_write({ meta: META, timing: TIMING, rate: RATE,
			length: 9e6, audio: "a.mp3", sha: "", charts: [chart] });
		const read = osu_read(file.text, RATE)!;

		assert.deepEqual(read.timing, TIMING);
		assert.deepEqual(read.meta, META);
		assert.deepEqual(read.charts[0].notes, notes);
		assert.deepEqual(read.charts[0].rules, rules);
		assert.deepEqual(read.charts[0].effects
			.filter((e) => e.is_hot).at(0), effects[0]);
	});
