// The notes page's tools on the deck: what the game at hand has to write with,
// its switches, how fine the grid is, how often to hit a balloon. It shows a
// pen and asks for changes to it.
import { GAMES } from "../../core/games/index.ts";
import { NOTES_SNAPS } from "../../core/notes/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_game } from "../../shared/index.ts";
import type { t_pen } from "../pen/index.ts";
import { strip_create } from "../strip/index.ts";
import type { t_strip_parts } from "../strip/index.ts";
import { tool_keys_create } from "../tool_keys/index.ts";

const HITS_MOST = 999;

export type t_pen_bar_parts =
{
	/* the row of tools; the game's own go before its last one */
	readonly tools: HTMLElement;
	readonly marks: HTMLElement;
	readonly snap: t_strip_parts;
	readonly hits: t_strip_parts;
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
	key.dataset.tip = `${one.tip}: ${one.key.slice(3)}`;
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
		p.marks.replaceChildren(...GAMES[game].marks.map((mark) =>
		{
			const one = key_of(p, { ...mark, value: String(mark.bit) });

			one.addEventListener("click",
				() => set({ marks: now().marks ^ mark.bit }));
			return one;
		}));
	};

	/* 2. the two readouts, typed or rolled */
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
			for (const key of p.marks.querySelectorAll("button"))
				key.ariaPressed = String((pen.marks & Number(key.value)) !== 0);
			p.snap.input.value = String(pen.snap);
			p.hits.input.value = String(pen.hits);
			p.hits.field.hidden = pen.tool !== "balloon";
		},
	};
}
