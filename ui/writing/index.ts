// The notes page: the pen, the two pictures it writes on, the panel beside
// them, and everything the keyboard can do there. What it does without a
// pointer it also says in words.
import
{
	BRANCH_WAYS, branches_label, branches_show,
} from "../../core/branches/index.ts";
import
{
	GAMES, games_lane_name, games_lanes, games_tool, games_tool_on,
} from "../../core/games/index.ts";
import
{
	notes_hits, notes_near, notes_reuse, notes_say, notes_snap, notes_step,
} from "../../core/notes/index.ts";
import
{
	timing_bar_of, timing_bar_tick, timing_name, timing_places, timing_tick_at,
	timing_tick_of,
} from "../../core/timing/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_game, t_note, t_spot } from "../../shared/index.ts";
import type { t_board } from "../board/index.ts";
import type { t_key } from "../keys/index.ts";
import
{
	panel_branch, panel_chart, panel_here, panel_notes,
} from "../panel/index.ts";
import type { t_panel } from "../panel/index.ts";
import { pen_create } from "../pen/index.ts";
import type { t_ghost, t_pen, t_pen_owner } from "../pen/index.ts";
import { pen_bar_roll } from "../pen_bar/index.ts";
import type { t_pen_bar } from "../pen_bar/index.ts";
import type { t_player } from "../player/index.ts";
import type { t_session_owner } from "../session/index.ts";
import type { t_stage } from "../stage/index.ts";
import { writing_keys } from "./writing_keys.ts";
import { typing_create } from "./writing_typing.ts";

export { writing_keys } from "./writing_keys.ts";

export type t_writing_parts =
{
	readonly session: t_session_owner;
	readonly player: t_player;
	/* the pictures and the deck are made after this: asked for when used */
	readonly stage: () => t_stage;
	readonly board: () => t_board;
	readonly panel: () => t_panel;
	readonly bar: () => t_pen_bar;
	/* this page is the one shown */
	readonly is_here: () => boolean;
	/* other notes are picked, or none */
	readonly picked: (count: number) => void;
	readonly say: (what: string) => void;
	readonly jump: (by: 1 | -1) => void;
	/* for each section the part of the song it is, "": like no other */
	readonly letters: () => readonly string[];
};
export type t_writing =
{
	readonly pen: t_pen_owner;
	/* everything on the page as it is now */
	readonly show: () => void;
	readonly show_panel: () => void;
	readonly set_pen: (change: Partial<t_pen>) => void;
	readonly point: (spot: t_spot | null) => void;
	readonly press: (spot: t_spot, is_right: boolean) => void;
	/* the playhead one part of a beat on, or back */
	readonly walk: (by: 1 | -1) => void;
	/* the grid finer, or coarser */
	readonly snap: (by: 1 | -1) => void;
	/* what a click on a section's head does, in a word */
	readonly head_says: () => string;
	readonly keys: () => readonly t_key[];
	/* empty sections get the notes of a written one that sounds alike; how
	 * many would */
	readonly reuse: () => void;
	readonly reusable: () => number;
	/* a key went up; null: nobody knows which are still down */
	readonly key_up: (code: string | null) => void;
	/* while Ctrl is held the tool that writes is the one that selects */
	readonly lend: (is_held: boolean) => void;
};

/* what a desk can be asked for by its keys */
export type t_writing_desk =
{
	readonly set_pen: (change: Partial<t_pen>) => void;
	readonly now: () => t_pen;
	readonly walk: (by: 1 | -1) => void;
	readonly jump: (by: 1 | -1) => void;
	/* to the start or the end of the song */
	readonly far: (to: 0 | 1) => void;
	/* a key that writes: with a tool, or into a lane, or both as they are */
	readonly write: (code: string, tool: string | null, lane: number | null,
		is_more: boolean) => void;
	/* one step back, and what is there goes */
	readonly take_back: () => void;
	/* a click writes one note, all of the section, all of the song */
	readonly next_fill: () => void;
	readonly turn_lane: (by: 1 | -1) => void;
	readonly pick_here: () => void;
	readonly pick_all: () => void;
	readonly unpick: () => void;
	readonly move: (steps: number, lanes: number) => void;
	readonly remove: () => void;
	readonly copy: (is_cut: boolean) => void;
	readonly paste: () => void;
	readonly twice: () => void;
	readonly reuse: () => void;
	readonly flip: () => void;
	readonly snap: (by: 1 | -1) => void;
	/* of a TJA's branches */
	readonly next_way: () => void;
};

function counted(n: number): string
{
	return `${n} note${n === 1 ? "" : "s"}`;
}

const FILLS = [["one", "a click writes one note"],
	["section", "a click fills its section"],
	["song", "a click fills the song"]] as const;
const HEAD_SAYS: Readonly<Record<string, string>> =
	{ listen: "play", pick: "select", erase: "clear" };

export function writing_create(p: t_writing_parts): t_writing
{
	const h: { ghost: t_ghost | null; lane: number; heard: unknown;
		game: t_game | null; lent: string | null } =
		{ ghost: null, lane: 0, heard: null, game: null, lent: null };
	const { session, player } = p;
	const rate = (): number => session.now().song?.rate ?? 44100;
	const now_tick = (): number =>
		timing_tick_of(session.now().timing, rate(), player.head());
	const last = (): number =>
	{
		const { song, timing } = session.now();

		return song ? timing_tick_of(timing, rate(), song.mono.length) : 0;
	};
	const step = (): number => BEAT_TICKS / pen.now().snap;
	/* the playhead's place on the grid */
	const here = (): number => notes_snap(now_tick(), step(), last());
	const place = (tick: number): string =>
		timing_name(session.now().timing, tick);
	/* the section a place is in, in ticks */
	const section = (tick = here()): { at: number; to: number } =>
	{
		const { cuts, timing } = session.now();
		const bar = timing_bar_of(timing, tick) + 1e-9;
		const i = cuts.findLastIndex((cut) => cut <= bar);
		const next = cuts[i + 1] ?? Math.ceil(timing_bar_of(timing, last()));

		return { at: timing_bar_tick(timing, cuts[i] ?? 0),
			to: timing_bar_tick(timing, next) };
	};
	/* the notes with every empty section filled that can be */
	const reused = (): ReturnType<typeof notes_reuse> =>
	{
		const { notes, cuts, timing } = session.now(), letters = p.letters();

		return notes_reuse(notes, cuts.map((cut, i) => ({
			at: timing_bar_tick(timing, cut), letter: letters[i] ?? "",
			to: i + 1 < cuts.length
				? timing_bar_tick(timing, cuts[i + 1]) : last(),
		})));
	};
	const go = (tick: number): void =>
		player.seek(timing_tick_at(session.now().timing, rate(), tick));

	const pen = pen_create({
		chart: () => session.now().chart, grab: session.grab,
		set_notes: session.set_notes, last,
		places: (tick, fill, every) =>
		{
			const { at, to } = section(tick);
			const room = fill === "song"
				? { from: 0, to: last() } : { from: at, to };

			return timing_places(session.now().timing, tick, every, room)
				.filter((one) => one <= last());
		},
		filled: (count, is_erase) =>
		{
			const did = is_erase ? "taken away" : "written";

			p.say(count > 0 ? `${counted(count)} ${did}`
				: "nothing to do here: only short notes fill");
		},
		wrote: (note) =>
		{
			const game = session.now().game;
			const [hit] = game ? notes_hits([note], game) : [];

			if (hit)
				player.tap(hit);
		},
		picked: () =>
		{
			show_chart();
			show_panel();
			p.picked(pen.picked().length);
		},
	});

	/* no tool yet: the first of the game, so that a click writes */
	pen.set({ tool: "" });
	/* 1. seen: both pictures, the deck, the panel */
	const show_chart = (): void =>
	{
		const { chart, timing } = session.now(), picked = pen.picked();

		p.stage().set_chart(chart, pen.now().snap, picked);
		p.board().set_written({ chart, timing, ghost: h.ghost,
			picked: new Set(picked), snap: p.is_here() ? pen.now().snap : 0 });
	};
	const show_panel = (): void =>
	{
		const { chart, timing } = session.now();

		if (!chart || !p.is_here())
			return;
		p.panel().show([...panel_notes({ chart, timing, picked: pen.picked(),
			snap: pen.now().snap, change: pen.change, flip: desk.flip,
			twice: desk.twice, remove: desk.remove }),
		...panel_here({ chart, timing, tick: here(), go,
			set_timing: session.set_timing, set_chart: session.set_chart }),
		...panel_branch({ chart, tick: here(), section: section(),
			set_chart: session.set_chart }),
		panel_chart(chart, session.set_chart)]);
	};
	/* 2. heard: only when it changed; notes at one time are one sound */
	const show_hits = (): void =>
	{
		const { notes, game, timing } = session.now(), is_on = p.is_here();
		const key = JSON.stringify([timing, game, is_on]);
		const was = h.heard as [unknown, string] | null;

		if (was?.[0] === notes && was[1] === key)
			return;
		h.heard = [notes, key];
		const hits = is_on && game ? notes_hits(notes, game) : [];
		const once = new Map(hits.map((one) =>
			[`${Math.round(one.tick)} ${one.is_ka}`, one]));

		player.set_hits([...once.values()].map(({ tick, is_ka, is_big }) =>
			({ at: timing_tick_at(timing, rate(), tick), is_ka, is_big })));
	};
	const show = (): void =>
	{
		const { timing, cuts, game } = session.now(), { tool } = pen.now();
		const is_known = ["listen", "pick", "erase"].includes(tool)
			|| (game !== null && games_tool(game, tool) !== null);

		if (!is_known && game)
			pen.set({ tool: GAMES[game].kinds[0].tool });
		/* what is under the pointer was a note of the game before, and the
		 * right button had its tool */
		if (game !== h.game)
		{
			pen.set({ right: game ? GAMES[game].right : "" });
			h.game = game;
			h.ghost = null;
			p.stage().set_ghost(null);
		}
		p.stage().set_song(timing, rate(), cuts);
		p.bar().show(pen.now(), game);
		show_chart();
		show_hits();
		show_panel();
	};
	const point = (spot: t_spot | null): void =>
	{
		const ghost = p.is_here() ? pen.ghost(spot) : null;

		/* the pen gives the same one again while the pointer stays in place */
		if (ghost === h.ghost || (!ghost?.more && !h.ghost?.more
			&& JSON.stringify(ghost) === JSON.stringify(h.ghost)))
			return;
		h.ghost = ghost;
		p.stage().set_ghost(ghost);
		show_chart();
	};

	/* 3. what the keyboard does, said in words */
	const lane_name = (lane: number): string =>
	{
		const { chart } = session.now();

		return chart ? games_lane_name(chart.game, lane, chart.keys) : "";
	};
	const say_note = (note: t_note, what: string): void =>
	{
		const { game } = session.now(), lane = lane_name(note.lane);

		if (game)
			p.say([notes_say(note, game), lane && `on ${lane}`, what,
				place(note.at)].filter((x) => x !== "").join(" "));
	};
	const typing = typing_create({
		pen, here, step, say: say_note, game: () => session.now().game,
		is_playing: player.is_playing,
		go: (tick) => go(Math.min(last(), tick)),
	});
	const desk: t_writing_desk = {
		set_pen: (change) =>
		{
			pen.set(change);
			show();
			point(null);
		},
		now: pen.now,
		walk: (by) =>
		{
			if (typing.walk(by))
				return;
			const tick = Math.min(last(), notes_step(now_tick(), step(), by));

			go(tick);
			p.say(place(tick));
		},
		jump: p.jump,
		far: (to) =>
		{
			const { notes } = session.now();

			go(to === 0 ? 0 : notes[notes.length - 1]?.to ?? last());
			p.say(to === 0 ? "the start" : "the last note");
		},
		write: (code, tool, want, is_more) =>
		{
			const { chart } = session.now();
			const count = chart ? games_lanes(chart.game, chart.keys) : 0;
			const lane = want ?? h.lane % (count || 1);
			const kind = chart && games_tool_on(chart.game,
				tool ?? pen.now().tool, lane);

			if (!kind || lane >= count)
				return;
			h.lane = lane;
			typing.down({ code, tool: kind.tool, lane, is_more });
		},
		take_back: () =>
		{
			/* 1. like the last letter of a word */
			if (pen.picked().length > 0)
			{
				desk.remove();
				return;
			}
			const tick = notes_step(now_tick(), step(), -1);
			const { notes } = session.now();
			const gone = notes.filter((n) => n.at === tick);

			go(tick);
			session.grab();
			if (gone.length > 0)
				session.set_notes(notes.filter((n) => n.at !== tick));
			p.say(gone.length > 0
				? `${counted(gone.length)} deleted at ${place(tick)}`
				: `nothing at ${place(tick)}`);
		},
		next_fill: () =>
		{
			const at = FILLS.findIndex(([fill]) => fill === pen.now().fill);
			const [fill, says] = FILLS[(at + 1) % FILLS.length];

			desk.set_pen({ fill });
			p.say(says);
		},
		turn_lane: (by) =>
		{
			const { chart } = session.now();
			const count = chart ? games_lanes(chart.game, chart.keys) : 1;

			h.lane = (h.lane + by + count) % count;
			p.say(lane_name(h.lane) || "there is only one lane");
		},
		pick_here: () =>
		{
			const { notes } = session.now();
			const at = { tick: here(), reach: step() / 2 };
			const note = notes_near(notes, { ...at, lane: h.lane })
				?? notes_near(notes, at);

			pen.pick(note ? [note] : []);
			if (note)
				say_note(note, "picked at");
			else
				p.say("no note here");
		},
		pick_all: () =>
		{
			pen.pick(session.now().notes);
			p.say(`${counted(pen.picked().length)} picked`);
		},
		unpick: () => pen.pick([]),
		move: (steps, lanes) =>
		{
			/* on a field lanes are places across it */
			const is_field =
				["osu", "catch"].includes(session.now().game ?? "");

			pen.move({ ticks: steps * step(), lanes: is_field ? 0 : lanes,
				x: is_field ? lanes * 16 : 0, y: 0 });
			const [first] = pen.picked();

			if (first)
				p.say(`moved to ${place(first.at)} ${lane_name(first.lane)}`);
		},
		remove: () =>
		{
			/* what is picked, else what is at the playhead */
			const { notes } = session.now();

			if (pen.picked().length === 0)
				pen.pick(notes.filter((n) => n.at === here()));
			const count = pen.picked().length;

			if (count > 0)
				pen.remove();
			p.say(count > 0 ? `${counted(count)} deleted`
				: "nothing is selected, and no note is here");
		},
		copy: (is_cut) =>
		{
			p.say(`${counted(pen.copy())} ${is_cut ? "cut" : "copied"}`);
			if (is_cut && pen.picked().length > 0)
				pen.remove();
		},
		paste: () =>
		{
			const count = pen.paste(here());

			p.say(count > 0 ? `${counted(count)} pasted at ${place(here())}`
				: "nothing to paste: copy notes first");
		},
		twice: () =>
		{
			/* right after them, from the next whole beat on */
			const picked = pen.picked();
			const start = picked[0]?.at ?? 0;
			const end = Math.max(0, ...picked.map((n) => n.to)) + 1;
			const beats = Math.ceil((end - start) / BEAT_TICKS);

			if (pen.copy() > 0)
				p.say(`${counted(pen.paste(start + beats * BEAT_TICKS))
				} copied after`);
		},
		reuse: () =>
		{
			const { notes, filled } = reused();
			const list = filled.map((i) => i + 1).join(", ");

			if (list !== "")
				session.set_notes(notes, "patterns used again");
			p.say(list !== "" ? `patterns used again in section ${list}`
				: "write a section with a letter first: the empty ones with "
					+ "that letter get its notes");
		},
		flip: () =>
		{
			pen.flip();
			p.say(`${counted(pen.picked().length)} flipped`);
		},
		snap: (by) =>
		{
			desk.set_pen({ snap: pen_bar_roll(pen.now().snap, by) });
			p.say(`snap 1/${pen.now().snap}`);
		},
		next_way: () =>
		{
			const { chart } = session.now();
			const ways = BRANCH_WAYS.map((one) => one.way);
			const next = ways[(ways.indexOf(chart?.way ?? "m") + 1) % 3];

			if (!chart?.branches?.length)
			{
				p.say("no branches yet: branch a section in the details");
				return;
			}
			session.set_chart(branches_show(chart, next), "the way shown");
			p.say(`the ${branches_label(next)} way is shown`);
		},
	};

	return {
		pen, show, show_panel, point, set_pen: desk.set_pen, walk: desk.walk,
		press: (spot, is_right) =>
		{
			pen.press(spot, is_right);
			h.lane = spot.lane ?? h.lane;
			point(null);
		},
		snap: desk.snap, reuse: desk.reuse,
		reusable: () => reused().filled.length,
		head_says: () => HEAD_SAYS[pen.now().tool] ?? "fill",
		keys: () => writing_keys(desk, session.now().chart),
		lend: (is_held) =>
		{
			const { game } = session.now(), { tool } = pen.now();

			if (is_held && h.lent === null && game && games_tool(game, tool))
			{
				h.lent = tool;
				desk.set_pen({ tool: "pick" });
			}
			else if (!is_held && h.lent !== null)
			{
				if (tool === "pick")
					desk.set_pen({ tool: h.lent });
				h.lent = null;
			}
		},
		key_up: (code) => code === null ? typing.forget() : typing.up(code),
	};
}
