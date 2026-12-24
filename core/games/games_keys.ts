// The keyboard as each game is played: which key writes what at the playhead,
// and where the tools every game has are when those keys are taken.
import type { t_game } from "../../shared/index.ts";
import { GAMES, games_lanes } from "./index.ts";
import type { t_hand_keys, t_type_key } from "./index.ts";

/* a lane for each letter, from lane 0 on; a space: none */
type t_row = { readonly keys: string; readonly tools?: readonly string[] };

/* osu!taiko's own: rim, skin, skin, rim */
const DRUM: t_row = { keys: "DFJK", tools: ["ka", "don", "don", "ka"] };
/* four keys under four fingers, then what lies under the thumbs */
const FOUR: t_row = { keys: "DFJK" };
const DIGITS: t_row = { keys: "1234567890" };
const ROWS: Readonly<Record<t_game, readonly t_row[]>> =
{
	osu: [{ keys: "ZX", tools: ["circle", "circle"] }],
	catch: [{ keys: "ZX", tools: ["fruit", "fruit"] }],
	taiko: [DRUM], tja: [DRUM],
	mania: [DIGITS],
	/* the panels as they lie on the machine */
	jubeat: [{ keys: "1234QWERASDFZXCV" }],
	maimai: [DIGITS],
	sdvx: [{ keys: "DFJKCM" }, DIGITS],
};
const MOST: Partial<Record<t_game, number>> = { maimai: 8 };
const HAND: t_hand_keys = { listen: "KeyV", pick: "KeyS", erase: "KeyE",
	fill: "KeyA" };
/* jubeat's panels take the left hand's letters */
const HAND_JUBEAT: t_hand_keys = { listen: "KeyL", pick: "KeyP",
	erase: "KeyN", fill: "KeyG" };

export function games_type_keys(game: t_game, keys: number): t_type_key[]
{
	/* maimai: the buttons */
	const lanes = Math.min(games_lanes(game, keys), MOST[game] ?? 99);
	/* 1. a mania chart with four columns is played with these four */
	const rows = game === "mania" && lanes === 4
		? [FOUR, ...ROWS[game]] : ROWS[game];

	/* 2. a key a lane, as many as there are; the drums' by their tool */
	return rows.flatMap(({ keys: row, tools }) =>
		[...row].slice(0, tools ? tools.length : lanes).map((c, i) => ({
			lane: tools ? 0 : i, tool: tools?.[i] ?? null,
			code: `${c < "A" ? "Digit" : "Key"}${c}`,
		})));
}

export function games_hand_keys(game: t_game | null): t_hand_keys
{
	return game === "jubeat" ? HAND_JUBEAT : HAND;
}

/* the long note a short one becomes when it is held */
export function games_long_of(game: t_game, tool: string): string | null
{
	const { kinds, right } = GAMES[game];
	const now = kinds.find((k) => k.tool === tool);
	const like = kinds.find((k) => k.is_long && now?.lanes
		&& k.lanes?.[0] === now.lanes[0]);

	if (!now || now.is_long)
		return null;
	return (like ?? kinds.find((k) => k.is_long && k.tool === right)
		?? kinds.find((k) => k.is_long))?.tool ?? null;
}
