// The games a chart can be for: which notes they have, on how many lanes, and
// what can be switched on for a note. Everything else asks here, so that a
// game is added in one place.
import type { t_game, t_note, t_note_kind } from "../../shared/index.ts";

/* how a game shows its notes: along a lane, falling down columns, or on a
 * field where they appear in their place */
export type t_stage_kind = "lane" | "fall" | "field";
export type t_kind =
{
	/* the tool that makes it: its kind, or a name where lanes of one kind
	 * are apart */
	readonly tool: string;
	readonly kind: t_note_kind;
	readonly label: string;
	/* KeyboardEvent.code that picks it */
	readonly key: string;
	readonly is_long: boolean;
	/* the lanes it can be on: first and last; null: every lane */
	readonly lanes: readonly [number, number] | null;
	readonly tip: string;
};
/* something a note can have: a bit of t_note.marks */
export type t_mark_kind =
{
	readonly bit: number;
	readonly label: string;
	readonly key: string;
	readonly tip: string;
};
/* a number of the whole chart, as the game's own file calls it */
export type t_rule =
{
	readonly id: string;
	readonly label: string;
	readonly least: number;
	readonly most: number;
	readonly usual: number;
	readonly step: number;
};
/* a key that writes at the playhead, as the game itself is played: with a
 * tool, or into a lane with whatever writes there */
export type t_type_key =
	{ readonly code: string; readonly tool: string | null;
		readonly lane: number };
/* the keys of the tools every game has */
export type t_hand_keys = { readonly listen: string; readonly pick: string;
	readonly erase: string; readonly fill: string };
export type t_game_kind =
{
	readonly name: string;
	readonly stage: t_stage_kind;
	readonly kinds: readonly t_kind[];
	/* the tool on the right button until another is put there; the left one
	 * starts with the first of `kinds` */
	readonly right: string;
	readonly marks: readonly t_mark_kind[];
	readonly rules: readonly t_rule[];
	/* lanes it has; where a chart can choose, `keys` says between what */
	readonly lanes: number;
	readonly keys: { readonly least: number; readonly most: number } | null;
	/* names people give its difficulties, easy first */
	readonly levels: readonly string[];
};

/* the bits of t_note.marks */
export const MARK = { big: 1, combo: 1, whistle: 2, finish: 4, clap: 8,
	brk: 1, ex: 2, firework: 4, wide: 1 } as const;
/* sdvx: the lanes after its four BT */
export const SDVX = { fx: 4, laser: 6, laser_most: 50 } as const;
/* maimai: the eight buttons, then the areas of the glass */
export const MAIMAI = { b: 8, c: 16, d: 17, e: 25, a: 33, lanes: 41 } as const;
export const OSU_FIELD = { w: 512, h: 384 } as const;

const SOUNDS: readonly t_mark_kind[] = [
	{ bit: MARK.whistle, label: "whistle", key: "KeyW",
		tip: "a whistle with the hit" },
	{ bit: MARK.finish, label: "finish", key: "KeyG",
		tip: "a cymbal with the hit" },
	{ bit: MARK.clap, label: "clap", key: "KeyC", tip: "a clap with the hit" },
];
const COMBO: t_mark_kind = { bit: MARK.combo, label: "new combo", key: "KeyQ",
	tip: "count from 1 again, in the next colour" };
const BIG: t_mark_kind = { bit: MARK.big, label: "big", key: "KeyG",
	tip: "big notes and rolls" };
const rule = (id: string, label: string, usual: number,
	most = 10, step = 0.1): t_rule =>
	({ id, label, least: 0, most, usual, step });
const HP = rule("hp", "HP drain", 5), OD = rule("od", "accuracy", 7);
const AR = rule("ar", "approach rate", 9);
const SV: t_rule = { id: "sv", label: "slider speed", least: 0.4, most: 3.6,
	usual: 1.4, step: 0.1 };
const OSU_LEVELS = ["Easy", "Normal", "Hard", "Insane", "Expert"];

const DRUM: readonly t_kind[] = [
	{ tool: "don", kind: "don", label: "don",
		key: "Digit1", is_long: false, lanes: null,
		tip: "the drum's skin: click, or drag to paint" },
	{ tool: "ka", kind: "ka", label: "ka",
		key: "Digit2", is_long: false, lanes: null,
		tip: "the drum's rim: click, or drag to paint" },
	{ tool: "roll", kind: "roll", label: "roll",
		key: "KeyR", is_long: true, lanes: null,
		tip: "press where it starts, drag to where it ends" },
	{ tool: "balloon", kind: "balloon", label: "balloon",
		key: "KeyB", is_long: true,
		lanes: null, tip: "press where it starts, drag to where it ends" },
];
const TAP = (tip: string, lanes: t_kind["lanes"] = null): t_kind =>
	({ tool: "tap", kind: "tap", label: "tap",
		key: "KeyT", is_long: false, lanes, tip });
const HOLD = (tip: string, lanes: t_kind["lanes"] = null): t_kind =>
	({ tool: "hold", kind: "hold", label: "hold",
		key: "KeyH", is_long: true, lanes, tip });

const LASER = "press where the knob starts, drag to where it goes;"
	+ " straight sideways is a slam. With Shift, one more point";

export const GAMES: Readonly<Record<t_game, t_game_kind>> =
{
	osu: {
		name: "osu!", stage: "field", lanes: 1, keys: null, right: "slider",
		levels: OSU_LEVELS, marks: [COMBO, ...SOUNDS],
		rules: [HP, rule("cs", "circle size", 4), AR, OD, SV],
		kinds: [
			{ tool: "circle", kind: "circle", label: "circle",
				key: "KeyT", is_long: false,
				lanes: null, tip: "click the field to put one there, now" },
			{ tool: "slider", kind: "slider", label: "slider",
				key: "KeyR", is_long: true,
				lanes: null, tip: "press where it starts, drag to its end;"
					+ " bend it with the middle handle" },
			{ tool: "spinner", kind: "spinner", label: "spinner",
				key: "KeyB", is_long: true,
				lanes: null, tip: "it fills the field: drag its end below" },
		],
	},
	taiko: {
		name: "osu!taiko", stage: "lane", lanes: 1, keys: null, kinds: DRUM,
		right: "ka",
		levels: ["Kantan", "Futsuu", "Muzukashii", "Oni", "Inner Oni"],
		marks: [BIG], rules: [HP, OD, SV],
	},
	catch: {
		name: "osu!catch", stage: "fall", lanes: 1, keys: null,
		right: "stream",
		levels: ["Cup", "Salad", "Platter", "Rain", "Overdose"],
		marks: [COMBO, ...SOUNDS],
		rules: [HP, rule("cs", "fruit size", 4), AR, SV],
		kinds: [
			{ tool: "fruit", kind: "fruit", label: "fruit",
				key: "KeyT", is_long: false,
				lanes: null, tip: "click where it falls" },
			{ tool: "stream", kind: "stream", label: "juice stream",
				key: "KeyR",
				is_long: true, lanes: null,
				tip: "press where it starts, drag to its end" },
			{ tool: "bananas", kind: "bananas", label: "bananas",
				key: "KeyB", is_long: true,
				lanes: null, tip: "a shower: press its start, drag its end" },
		],
	},
	mania: {
		name: "osu!mania", stage: "fall", lanes: 4, right: "hold",
		keys: { least: 1, most: 10 }, levels: OSU_LEVELS, marks: SOUNDS,
		rules: [HP, OD],
		kinds: [TAP("click a column"),
			HOLD("press where it starts, drag to where it ends")],
	},
	tja: {
		name: "TJA", stage: "lane", lanes: 1, keys: null, kinds: DRUM,
		right: "ka",
		levels: ["Easy", "Normal", "Hard", "Oni", "Edit"], marks: [BIG],
		rules: [],
	},
	jubeat: {
		name: "jubeat", stage: "field", lanes: 16, keys: null, right: "hold",
		levels: ["BSC", "ADV", "EXT"], marks: [], rules: [],
		kinds: [TAP("click a panel to put one there, now"),
			HOLD("press a panel, drag to where its tail starts")],
	},
	maimai: {
		name: "maimai", stage: "field", lanes: MAIMAI.lanes, keys: null,
		right: "hold",
		levels: ["EASY", "BASIC", "ADVANCED", "EXPERT", "MASTER",
			"Re:MASTER"],
		rules: [],
		marks: [
			{ bit: MARK.brk, label: "break", key: "KeyG",
				tip: "worth more: hit it exactly" },
			{ bit: MARK.ex, label: "EX", key: "KeyX", tip: "easier to hit" },
			{ bit: MARK.firework, label: "firework", key: "KeyF",
				tip: "for touches: it goes off when hit" },
		],
		kinds: [
			TAP("click a button on the ring", [0, 7]),
			HOLD("press a button; drag its end below", [0, 7]),
			{ tool: "slide", kind: "slide", label: "slide",
				key: "KeyR", is_long: true,
				lanes: [0, 7], tip: "press a button, drag to where it goes" },
			{ tool: "touch", kind: "touch", label: "touch",
				key: "KeyC", is_long: false,
				lanes: [8, 40], tip: "click an area of the glass" },
			{ tool: "touch_hold", kind: "touch_hold", label: "touch hold",
				key: "KeyB",
				is_long: true, lanes: [8, 40],
				tip: "press an area; drag its end below" },
		],
	},
	sdvx: {
		name: "SDVX", stage: "fall", lanes: 8, keys: null, right: "bt_hold",
		levels: ["light", "challenge", "extended", "infinite"], rules: [],
		marks: [{ bit: MARK.wide, label: "wide", key: "KeyG",
			tip: "a laser over the double width" }],
		kinds: [
			{ ...TAP("click one of the four lanes", [0, 3]), tool: "bt",
				label: "BT" },
			{ ...HOLD("press where it starts, drag to where it ends",
				[0, 3]), tool: "bt_hold", label: "BT hold", key: "KeyH" },
			{ ...TAP("click the left or the right half", [4, 5]),
				tool: "fx", label: "FX", key: "KeyU" },
			{ ...HOLD("press where it starts, drag to where it ends",
				[4, 5]), tool: "fx_hold", label: "FX hold", key: "KeyN" },
			{ tool: "laser_l", kind: "laser", label: "left laser",
				key: "KeyL", is_long: true, lanes: [6, 6], tip: LASER },
			{ tool: "laser_r", kind: "laser", label: "right laser",
				key: "KeyR", is_long: true, lanes: [7, 7], tip: LASER },
		],
	},
};
export const GAME_IDS = Object.keys(GAMES) as t_game[];

export function games_kind(game: t_game, kind: t_note_kind): t_kind
{
	const { kinds } = GAMES[game];

	return kinds.find((one) => one.kind === kind) ?? kinds[0];
}

export function games_tool(game: t_game, tool: string): t_kind | null
{
	return GAMES[game].kinds.find((one) => one.tool === tool) ?? null;
}

/* the tool for a lane, as like the one in hand as can be: the same if it can
 * be there, else as long as that one; null: the game has no such lane */
export function games_tool_on(
	game: t_game, tool: string, lane: number): t_kind | null
{
	const now = games_tool(game, tool);
	const all = GAMES[game].kinds.filter(({ lanes }) =>
		!lanes || (lane >= lanes[0] && lane <= lanes[1]));

	return all.find((k) => k === now)
		?? all.find((k) => k.is_long === (now?.is_long ?? false))
		?? all[0] ?? null;
}

/* with a pointer the plain taps and holds go by the lane that is pointed at:
 * nobody has to change tools to write into the next lane */
export function games_tool_at(
	game: t_game, tool: string, lane = 0): t_kind | null
{
	const now = games_tool(game, tool);
	const is_plain = now?.lanes?.[0] === 0
		&& (now.kind === "tap" || now.kind === "hold");

	return is_plain ? games_tool_on(game, tool, lane) : now;
}

/* the lane of a tool nearest to the one pointed at: a kind that is only on
 * some of a game's lanes stays on those */
export function games_fit(game: t_game, kind: t_kind, lane: number): number
{
	const [first, last] = kind.lanes ?? [0, Infinity];

	if (lane >= first && lane <= last)
		return lane;
	/* 1. an arcade's half of the lanes */
	if (game === "sdvx" && first === SDVX.fx && lane < SDVX.fx)
		return SDVX.fx + (lane >> 1);
	if (game === "sdvx" && first === 0 && lane < SDVX.laser)
		return lane === SDVX.fx ? 0 : 3;
	/* 2. the glass's middle, or the nearest button */
	if (game === "maimai")
		return first === 0 ? lane % 8 : MAIMAI.c;
	return Math.min(last, Math.max(first, lane));
}

/* sdvx as it lies in front of the player: knob, FX, four BT, FX, knob */
const SDVX_ROWS = [6, 4, 0, 1, 2, 3, 5, 7];

/* the rows a chart takes on the board: a lane each, the glass of maimai one
 * together */
export function games_rows(game: t_game, keys: number): number
{
	return game === "maimai" ? 9 : games_lanes(game, keys);
}

/* how far down its rows a note is, 0..1 */
export function games_row_of(
	game: t_game, keys: number, note: t_note): number
{
	const rows = games_rows(game, keys);

	if (game === "catch")
		return (note.path[0]?.x ?? OSU_FIELD.w / 2) / OSU_FIELD.w;
	const row = game === "sdvx"
		? SDVX_ROWS.indexOf(note.lane) : Math.min(rows - 1, note.lane);

	return (row + 0.5) / rows;
}

/* the way back: the lane there, and where across for a game without */
export function games_row_at(game: t_game, keys: number, share: number)
	: { readonly lane: number; readonly x?: number }
{
	const rows = games_rows(game, keys);
	const row = Math.max(0, Math.min(rows - 1, Math.floor(share * rows)));

	if (game === "catch")
		return { lane: 0, x: Math.round(share * OSU_FIELD.w) };
	if (game === "maimai" && row === 8)
		return { lane: MAIMAI.c };
	return { lane: game === "sdvx" ? SDVX_ROWS[row] : row };
}

/* lanes a chart has: a mania chart's own number of keys, else the game's */
export function games_lanes(game: t_game, keys: number): number
{
	return GAMES[game].keys ? keys : GAMES[game].lanes;
}

const AREAS = [["A", 8, MAIMAI.a], ["E", 8, MAIMAI.e], ["D", 8, MAIMAI.d],
	["C", 1, MAIMAI.c], ["B", 8, MAIMAI.b]] as const;

/* what a lane is called, in words that are also read aloud */
export function games_lane_name(
	game: t_game, lane: number, keys: number): string
{
	/* 1. games with one lane need no name */
	if (games_lanes(game, keys) === 1)
		return "";
	if (game === "jubeat")
		return `row ${(lane >> 2) + 1}, column ${(lane & 3) + 1}`;
	if (game === "sdvx" && lane >= SDVX.laser)
		return lane === SDVX.laser ? "left laser" : "right laser";
	if (game === "sdvx" && lane >= SDVX.fx)
		return lane === SDVX.fx ? "FX left" : "FX right";
	if (game === "sdvx")
		return `BT ${"ABCD"[lane]}`;
	/* 2. maimai: a button, or an area of the glass as simai names it */
	if (game === "maimai" && lane >= 8)
	{
		const area = AREAS.find(([, , from]) => lane >= from)!;

		return area[1] === 1 ? "touch C"
			: `touch ${area[0]}${lane - area[2] + 1}`;
	}
	return game === "maimai" ? `button ${lane + 1}` : `column ${lane + 1}`;
}

/* notes with the same voice cannot be at the same time; null: with nobody */
export function games_voice(game: t_game, note: t_note): string
{
	if (GAMES[game].lanes === 1)
		return "";
	/* many slides may leave one button at once, each another way */
	return note.kind === "slide"
		? `slide ${note.lane} ${note.shape}` : String(note.lane);
}

/* a new note, its unused fields as they should be */
export function games_note(
	note: Pick<t_note, "kind" | "at"> & Partial<t_note>): t_note
{
	return { to: note.at, lane: 0, marks: 0, shape: "", path: [],
		hits: note.kind === "slider" || note.kind === "stream" ? 1 : 0,
		...note };
}

export
{
	games_hand_keys, games_long_of, games_type_keys,
} from "./games_keys.ts";
