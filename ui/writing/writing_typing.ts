// Notes typed like words: a key writes at the playhead, keys pressed together
// are one chord, and when all are let go the playhead goes one step on. A key
// that stays down while the playhead walks makes the note as long as the way.
import { games_long_of } from "../../core/games/index.ts";
import type { t_game, t_note } from "../../shared/index.ts";
import type { t_pen_owner } from "../pen/index.ts";

export type t_typing_parts =
{
	readonly pen: t_pen_owner;
	readonly game: () => t_game | null;
	readonly is_playing: () => boolean;
	/* the playhead's place on the grid, one step of it, and the way there */
	readonly here: () => number;
	readonly step: () => number;
	readonly go: (tick: number) => void;
	readonly say: (note: t_note, what: string) => void;
};
/* what a key writes with, and where */
export type t_typed = { readonly code: string; readonly tool: string;
	readonly lane: number; readonly is_more: boolean };
export type t_typing =
{
	readonly down: (one: t_typed) => void;
	readonly up: (code: string) => void;
	/* a step on or back with keys held: false when none is */
	readonly walk: (by: 1 | -1) => boolean;
	/* the window is left: nobody hears the keys go up */
	readonly forget: () => void;
};

export function typing_create(p: t_typing_parts): t_typing
{
	const h: { keys: Map<string, t_typed>; at: number; is_long: boolean } =
		{ keys: new Map(), at: 0, is_long: false };
	const forget = (): void =>
	{
		h.keys.clear();
		h.is_long = false;
	};

	return {
		forget,
		down: (one) =>
		{
			/* 1. while the song plays each note is where it is heard */
			if (p.is_playing() || p.pen.now().fill !== "one")
			{
				const note = p.pen.write({ ...one, tick: p.here() });

				if (note && p.pen.now().fill === "one")
					p.say(note, "written at");
				return;
			}
			/* 2. at rest a chord stays together */
			if (h.keys.size === 0)
				h.at = p.here();
			const note = p.pen.write({ ...one, tick: h.at });

			if (!note)
				return;
			h.keys.set(one.code, one);
			p.say(note, "written at");
		},
		up: (code) =>
		{
			if (!h.keys.delete(code) || h.keys.size > 0)
				return;
			/* 3. all are up: on to the next step. A long one has brought the
			 * playhead to its end */
			if (!h.is_long && !p.is_playing())
				p.go(h.at + p.step());
			h.is_long = false;
		},
		walk: (by) =>
		{
			const game = p.game();

			if (h.keys.size === 0 || !game || p.is_playing())
				return false;
			/* 4. every held one ends at the playhead */
			const to = Math.max(h.at, p.here() + by * p.step());

			for (const one of h.keys.values())
			{
				const long = to > h.at ? games_long_of(game, one.tool) : null;
				const note = p.pen.write({ ...one, tick: h.at,
					...long ? { tool: long, to } : {} });

				if (note)
					p.say(note, "written at");
			}
			h.is_long = to > h.at;
			p.go(to);
			return true;
		},
	};
}
