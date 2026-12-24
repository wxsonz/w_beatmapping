// The notes page's tools on the deck: what the game at hand has to write with,
// its switches, how fine the grid is, how often to hit a balloon. It shows a
// pen and asks for changes to it.
import { GAMES, games_hand_keys } from "../../core/games/index.ts";
import { NOTES_SNAPS } from "../../core/notes/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_game } from "../../shared/index.ts";
import { keys_name } from "../keys/index.ts";
import { pen_tool } from "../pen/index.ts";
import type { t_fill, t_pen } from "../pen/index.ts";
import { strip_create } from "../strip/index.ts";
import type { t_strip_parts } from "../strip/index.ts";
import { tool_keys_create } from "../tool_keys/index.ts";

const HITS_MOST = 999;
/* the tools every game has: their keys go by the game */
const EVERY = ["listen", "pick", "erase"] as const;
const TIPS = {
	listen: "click a place to play from there",
	pick: "click or draw a box around notes, drag them, stretch their ends."
		+ " Holding Ctrl does the same with any tool",
	erase: "click a note, or drag over many",
} as const;

export type t_pen_bar_parts =
{
	/* the row of tools; the game's own go before its last one */
	readonly tools: HTMLElement;
	readonly marks: HTMLElement;
	readonly snap: t_strip_parts;
	readonly hits: t_strip_parts;
	/* what one click writes, and how often in a fill */
	readonly fills: HTMLElement;
	readonly every: HTMLSelectElement;
	readonly new_key: () => HTMLButtonElement;
};
export type t_pen_bar =
	{ readonly show: (pen: t_pen, game: t_game | null) => void };

/* a grid that was typed: any part a beat divides into, else the old one */
export function pen_bar_snap(typed: number, was: number): number
{
	const want = Math.round(typed), most = NOTES_SNAPS[NOTES_SNAPS.length - 1];

	return want >= 1 && want <= most && BEAT_TICKS % want === 0 ? want : was;
}

/* some steps finer or coarser along the usual ones */
export function pen_bar_roll(was: number, by: number): number
{
	const at = NOTES_SNAPS.findLastIndex((n) => n <= was) + by;

	return NOTES_SNAPS[Math.max(0, Math.min(NOTES_SNAPS.length - 1, at))];
}

/* a key as the deck has them: its value, its word, the letter for it */
function key_of(p: t_pen_bar_parts, one: { value: string; label: string;
	tip: string; key: string }): HTMLButtonElement
{
	const key = p.new_key(), icon = key.ownerDocument.createElement("i");

	key.type = "button";
	key.value = one.value;
	key.dataset.tip = `${one.tip}: ${keys_name({ code: one.key })}`;
	key.ariaKeyShortcuts = keys_name({ code: one.key });
	key.ariaLabel = one.label;
	key.append(icon, one.label);
	return key;
}

export function pen_bar_create(p: t_pen_bar_parts, now: () => t_pen,
	set: (change: Partial<t_pen>) => void): t_pen_bar
{
	const h: { game: t_game | null } = { game: null };
	const keys = tool_keys_create(p.tools, (tool) => set({ tool }));
	const set_hits = (want: number): void => set({ hits: Number.isFinite(want)
		? Math.max(1, Math.min(HITS_MOST, Math.round(want))) : now().hits });
	/* 1. the keys of another game */
	const refill = (game: t_game): void =>
	{
		const erase = p.tools.lastElementChild!;

		for (const old of p.tools.querySelectorAll("[data-own]"))
			old.remove();
		for (const { tool, label, tip, key } of GAMES[game].kinds)
		{
			const one = key_of(p, { value: tool, label, tip, key });

			one.dataset.own = "";
			erase.before(one);
		}
		for (const tool of EVERY)
		{
			const key = p.tools.querySelector<HTMLElement>(
				`[value=${tool}]`)!;
			const name = keys_name({ code: games_hand_keys(game)[tool] });

			key.dataset.tip = `${TIPS[tool]}: ${name}`;
			key.ariaKeyShortcuts = name;
		}
		p.marks.replaceChildren(...GAMES[game].marks.map((mark, i) =>
		{
			const one = key_of(p, { ...mark, value: String(mark.bit),
				tip: i === 0 ? `${mark.tip}. Shift does it for one note`
					: mark.tip });

			one.addEventListener("click",
				() => set({ marks: now().marks ^ mark.bit }));
			return one;
		}));
	};

	/* 2. a key pressed with the right button goes to that button */
	p.tools.addEventListener("contextmenu", (e) =>
	{
		const key = e.target instanceof Element
			? e.target.closest("button") : null;

		e.preventDefault();
		if (key && key.value !== "listen")
			set({ right: key.value });
	});
	const fills = tool_keys_create(p.fills,
		(fill) => set({ fill: fill as t_fill }));
	p.every.addEventListener("change",
		() => set({ every: Number(p.every.value) * BEAT_TICKS }));
	/* 3. the two readouts, typed or rolled */
	p.snap.input.addEventListener("change", () => set({
		snap: pen_bar_snap(p.snap.input.valueAsNumber, now().snap) }));
	strip_create(p.snap,
		(by) => set({ snap: pen_bar_roll(now().snap, by) }));
	p.hits.input.addEventListener("change",
		() => set_hits(p.hits.input.valueAsNumber));
	strip_create(p.hits, (by) => set_hits(now().hits + by));
	return {
		show: (pen, game) =>
		{
			if (game && game !== h.game)
				refill(game);
			h.game = game;
			keys.show(pen.tool);
			fills.show(pen.fill);
			p.every.value = String(pen.every / BEAT_TICKS);
			const right = game && pen_tool(pen, game, true);

			for (const key of p.tools.querySelectorAll("button"))
			{
				const is_left = key.value === pen.tool;
				const hand = key.value === right ? "right" : "";

				key.dataset.hand = is_left ? "left" : hand;
				key.ariaDescription = hand && "on the right mouse button";
			}
			for (const key of p.marks.querySelectorAll("button"))
				key.ariaPressed = String((pen.marks & Number(key.value)) !== 0);
			p.snap.input.value = String(pen.snap);
			p.hits.input.value = String(pen.hits);
			p.hits.field.hidden = pen.tool !== "balloon";
		},
	};
}
