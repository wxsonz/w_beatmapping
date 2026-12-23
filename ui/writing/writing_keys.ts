// What the keys do on the notes page: the same for every game, and the tools
// and switches of the game at hand.
import { GAMES } from "../../core/games/index.ts";
import type { t_game } from "../../shared/index.ts";
import type { t_key } from "../keys/index.ts";
import type { t_writing_desk } from "./index.ts";

type t_does = () => void;

function key(code: string, says: string, does: t_does,
	more: Partial<t_key> = {}): t_key
{
	return { pages: ["notes"], code, says, does, ...more };
}

const HELD = { repeats: true, shift: false };
const SHIFT = { repeats: true, shift: true };
const CTRL = { ctrl: true };

/* the tools; the digits write into a lane straight away */
function tool_keys(d: t_writing_desk, game: t_game | null): t_key[]
{
	const { kinds, marks } = game ? GAMES[game] : { kinds: [], marks: [] };
	const has_lanes = game !== null
		&& (GAMES[game].lanes > 1 || GAMES[game].keys !== null);
	const digits = has_lanes ? "1234567890".split("") : [];

	/* 1. the same for all games, then the game's own */
	return [
		key("KeyV", "listen", () => d.set_pen({ tool: "listen" })),
		key("KeyS", "select", () => d.set_pen({ tool: "pick" })),
		key("KeyE", "erase", () => d.set_pen({ tool: "erase" })),
		...kinds.map((k) =>
			key(k.key, k.label, () => d.set_pen({ tool: k.tool }))),
		...marks.map((m) => key(m.key, `${m.label} on or off`, () =>
			d.set_pen({ marks: d.now().marks ^ m.bit }))),
		...game === "tja" ? [key("KeyW", "show another way of the branches",
			d.next_way)] : [],
		...digits.map((n, i) => key(`Digit${n}`,
			"write into that lane at the playhead, also while it plays",
			() => d.write(i))),
	];
}

export function writing_keys(
	d: t_writing_desk, game: t_game | null): t_key[]
{
	const move = "move what is selected: in time, or to another lane";

	return [
		/* 1. what is with Ctrl or Shift comes first: it is told apart */
		key("KeyA", "select all", d.pick_all, CTRL),
		key("KeyC", "copy", () => d.copy(false), CTRL),
		key("KeyX", "cut out", () => d.copy(true), CTRL),
		key("KeyV", "paste at the playhead", d.paste, CTRL),
		key("KeyD", "copy right after", d.twice, CTRL),
		key("KeyH", "flip as in a mirror", d.flip, CTRL),
		key("ArrowLeft", move, () => d.move(-1, 0), SHIFT),
		key("ArrowRight", move, () => d.move(1, 0), SHIFT),
		key("ArrowUp", move, () => d.move(0, -1), SHIFT),
		key("ArrowDown", move, () => d.move(0, 1), SHIFT),
		key("Enter", "select the note at the playhead", d.pick_here,
			{ shift: true }),
		/* 2. the playhead, and writing with it */
		key("Enter", "write with the tool at the playhead",
			() => d.write(null), { shift: false }),
		key("ArrowLeft", "one step of the grid back or on",
			() => d.walk(-1), HELD),
		key("ArrowRight", "one step of the grid back or on",
			() => d.walk(1), HELD),
		key("ArrowUp", "the section before or after", () => d.jump(-1), HELD),
		key("ArrowDown", "the section before or after", () => d.jump(1), HELD),
		key("Home", "the start, the last note", () => d.far(0)),
		key("End", "the start, the last note", () => d.far(1)),
		key("BracketLeft", "another lane for Enter", () => d.turn_lane(-1),
			{ repeats: true }),
		key("BracketRight", "another lane for Enter", () => d.turn_lane(1),
			{ repeats: true }),
		key("Minus", "a coarser or finer grid", () => d.snap(-1)),
		key("Equal", "a coarser or finer grid", () => d.snap(1)),
		key("Delete", "delete what is selected", d.remove),
		key("Backspace", "delete what is selected", d.remove),
		key("Escape", "select nothing", d.unpick),
		...tool_keys(d, game),
	];
}
