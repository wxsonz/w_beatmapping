import assert from "node:assert/strict";
import { test } from "node:test";
import { GAMES, GAME_IDS } from "../../../core/games/index.ts";
import type { t_game } from "../../../shared/index.ts";
import { keys_name } from "../../../ui/keys/index.ts";
import { writing_keys } from "../../../ui/writing/index.ts";
import type { t_writing_desk } from "../../../ui/writing/index.ts";

test("B2 keys are named as they are printed", () =>
{
	assert.equal(keys_name({ code: "KeyZ", ctrl: true, shift: true }),
		"Ctrl+Shift+Z");
	assert.equal(keys_name({ code: "Digit3" }), "3");
	assert.equal(keys_name({ code: "Slash", shift: true }), "?");
	assert.equal(keys_name({ code: "ArrowLeft" }), "left");
});

test("no key of a game's page is there twice", () =>
{
	const desk = {} as t_writing_desk;

	/* mania with every number of columns it can have */
	const charts = GAME_IDS.flatMap((game): { game: t_game; keys: number }[] =>
		game === "mania"
			? Array.from({ length: 10 }, (_, i) => ({ game, keys: i + 1 }))
			: [{ game, keys: GAMES[game].lanes }]);

	for (const chart of charts)
	{
		const { game } = chart, table = writing_keys(desk, chart);
		const all = table.map((k) => `${keys_name(k)} ${k.shift ?? "any"}`);

		assert.equal(new Set(all).size, all.length, `${game} ${chart.keys}`);
		/* these belong to every page */
		for (const code of ["KeyI", "Comma", "Period", "Space", "Slash"])
			assert.ok(table.every((k) => k.code !== code), `${game} ${code}`);
	}
});
