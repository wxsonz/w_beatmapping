// What the keys do on the notes page: the same for every game, and the tools
// and switches of the game at hand.
import
{
	GAMES, games_hand_keys, games_type_keys,
} from "../../core/games/index.ts";
import type { t_chart } from "../../shared/index.ts";
import type { t_key } from "../keys/index.ts";
import type { t_writing_desk } from "./index.ts";

type t_does = (e: KeyboardEvent) => void;
type t_chart_like = Pick<t_chart, "game" | "keys">;

function key(code: string, says: string, does: t_does,
	more: Partial<t_key> = {}): t_key
{
	return { pages: ["notes"], code, says, does, ...more };
}

const HELD = { repeats: true, shift: false };
const SHIFT = { repeats: true, shift: true };
const CTRL = { ctrl: true };

/* the tools, and the keys that write as the game is played */
function tool_keys(d: t_writing_desk, chart: t_chart_like | null): t_key[]
{
	const game = chart?.game ?? null, hand = games_hand_keys(game);
	const { kinds, marks } = game ? GAMES[game] : { kinds: [], marks: [] };
	const label = (tool: string | null): string =>
		kinds.find((k) => k.tool === tool)?.label ?? "a note in its lane";
	/* 1. with Shift a tool goes to the other button of the mouse */
	const take = (tool: string) => (e: KeyboardEvent): void =>
		d.set_pen(e.shiftKey ? { right: tool } : { tool });

	/* 2. the same for all games, then the game's own */
	return [
		key(hand.listen, "listen", () => d.set_pen({ tool: "listen" })),
		key(hand.pick, "select; holding Ctrl is the same for a moment",
			() => d.set_pen({ tool: "pick" })),
		key(hand.erase, "erase", take("erase")),
		key(hand.fill, "a click writes one note, a whole section, the song",
			d.next_fill),
		...kinds.map((k) => key(k.key,
			`${k.label}, with Shift on the right button`, take(k.tool))),
		...marks.map((m) => key(m.key, `${m.label} on or off`, () =>
			d.set_pen({ marks: d.now().marks ^ m.bit }))),
		...game === "tja" ? [key("KeyW", "show another way of the branches",
			d.next_way)] : [],
		...chart ? games_type_keys(chart.game, chart.keys).map((one) =>
			key(one.code, `write ${label(one.tool)} at the playhead, also `
				+ "while it plays; hold it and go right for a long one",
			(e) => d.write(one.code, one.tool, one.lane, e.shiftKey))) : [],
	];
}

export function writing_keys(
	d: t_writing_desk, chart: t_chart_like | null): t_key[]
{
	const move = "move what is selected: in time, or to another lane";

	return [
		/* 1. what is with Ctrl or Shift comes first: it is told apart */
		key("KeyA", "select all", d.pick_all, CTRL),
		key("KeyC", "copy", () => d.copy(false), CTRL),
		key("KeyX", "cut out", () => d.copy(true), CTRL),
		key("KeyV", "paste at the playhead", d.paste, CTRL),
		key("KeyD", "fill empty sections from written ones with their letter",
			d.reuse, { ctrl: true, shift: true }),
		key("KeyD", "copy right after", d.twice, CTRL),
		key("KeyH", "flip as in a mirror", d.flip, CTRL),
		key("ArrowLeft", move, () => d.move(-1, 0), SHIFT),
		key("ArrowRight", move, () => d.move(1, 0), SHIFT),
		key("ArrowUp", move, () => d.move(0, -1), SHIFT),
		key("ArrowDown", move, () => d.move(0, 1), SHIFT),
		key("Enter", "select the note at the playhead", d.pick_here,
			{ shift: true }),
		/* 2. the playhead, and writing with it */
		key("Enter", "write with the tool at the playhead, then go on",
			() => d.write("Enter", null, null, false), { shift: false }),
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
		key("Minus", "a coarser or finer grid, or Alt+wheel",
			() => d.snap(-1)),
		key("Equal", "a coarser or finer grid, or Alt+wheel",
			() => d.snap(1)),
		key("Delete", "delete what is selected, or at the playhead", d.remove),
		key("Backspace", "one step back, and delete there", d.take_back,
			{ repeats: true }),
		key("Escape", "select nothing", d.unpick),
		...tool_keys(d, chart),
	];
}
