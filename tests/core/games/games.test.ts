import assert from "node:assert/strict";
import { test } from "node:test";
import
{
	GAMES, GAME_IDS, MAIMAI, games_fit, games_lane_name, games_lanes,
	games_long_of, games_note, games_row_at, games_row_of, games_rows,
	games_tool, games_tool_on, games_type_keys,
} from "../../../core/games/index.ts";
import type { t_game } from "../../../shared/index.ts";

/* keys the page itself uses while notes are written */
const TAKEN = ["KeyV", "KeyS", "KeyE", "KeyA", "Space", "KeyZ", "KeyY"];

test("B1 every tool and switch has a key of its own", () =>
{
	for (const id of GAME_IDS)
	{
		const keys = [...GAMES[id].kinds, ...GAMES[id].marks]
			.map((one) => one.key);

		assert.equal(new Set([...keys, ...TAKEN]).size,
			keys.length + TAKEN.length, id);
	}
});

test("B2 every lane has a name of its own", () =>
{
	for (const id of GAME_IDS)
	{
		const count = games_lanes(id, 7);
		const names = Array.from({ length: count },
			(_, lane) => games_lane_name(id, lane, 7));

		assert.equal(new Set(names).size, count, id);
	}
	assert.equal(games_lane_name("maimai", MAIMAI.c, 0), "touch C");
	assert.equal(games_lane_name("maimai", MAIMAI.d + 7, 0), "touch D8");
	assert.equal(games_lane_name("maimai", MAIMAI.a, 0), "touch A1");
	assert.equal(games_lane_name("jubeat", 6, 0), "row 2, column 3");
	assert.equal(games_lane_name("sdvx", 7, 0), "right laser");
});

test("B4 a tool stays on the lanes of its kind", () =>
{
	const fit = (tool: string, lane: number): number =>
		games_fit("sdvx", games_tool("sdvx", tool)!, lane);

	assert.deepEqual([fit("fx", 1), fit("fx", 2), fit("bt", 5), fit("bt", 2),
		fit("laser_r", 0)], [4, 5, 3, 2, 7]);
	assert.equal(games_fit("maimai", games_tool("maimai", "touch")!, 3), 16);
	assert.equal(games_fit("maimai", games_tool("maimai", "tap")!, 9), 1);
	for (const id of GAME_IDS)
		assert.equal(new Set(GAMES[id].kinds.map((k) => k.tool)).size,
			GAMES[id].kinds.length);
});

test("B6 B7 the keys that write, and the kind a lane has", () =>
{
	const lanes = (id: t_game, keys: number): string =>
		games_type_keys(id, keys).map((k) => k.code.slice(-1)
			+ (k.tool ?? k.lane)).join(" ");

	assert.equal(lanes("taiko", 0), "Dka Fdon Jdon Kka");
	assert.equal(lanes("mania", 4), "D0 F1 J2 K3 10 21 32 43");
	assert.equal(lanes("mania", 2), "10 21");
	assert.equal(games_type_keys("jubeat", 0).length, 16);
	assert.equal(games_type_keys("maimai", 0).length, 8);
	const on = (id: t_game, tool: string, lane: number): string | undefined =>
		games_tool_on(id, tool, lane)?.tool;

	assert.deepEqual([on("sdvx", "bt", 4), on("sdvx", "bt_hold", 5),
		on("sdvx", "fx", 0), on("sdvx", "bt", 7), on("maimai", "hold", 20),
		on("maimai", "slide", 3), on("taiko", "pick", 0)],
	["fx", "fx_hold", "bt", "laser_r", "touch_hold", "slide", "don"]);
	assert.deepEqual(GAME_IDS.map((id) =>
		games_long_of(id, GAMES[id].kinds[0].tool)), ["slider", "roll",
		"stream", "hold", "roll", "hold", "hold", "bt_hold"]);
});

test("B5 rows and lanes, there and back", () =>
{
	for (const id of ["mania", "sdvx", "jubeat"] as const)
		for (let lane = 0; lane < games_rows(id, 7); lane++)
			assert.equal(games_row_at(id, 7, games_row_of(id, 7,
				games_note({ kind: "tap", at: 0, lane }))).lane, lane, id);
	assert.equal(games_row_at("catch", 0, 0.5).x, 256);
});
