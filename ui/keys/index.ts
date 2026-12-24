// The keyboard: one table of what every key does on which page. The help window
// is made of the same table, so it cannot be wrong.
import type { t_step } from "../steps/index.ts";

export type t_key =
{
	/* the pages it is for; empty: all of them */
	readonly pages: readonly t_step[];
	/* KeyboardEvent.code; Ctrl is Command on a Mac */
	readonly code: string;
	readonly ctrl?: boolean;
	/* undefined: with Shift and without */
	readonly shift?: boolean;
	/* held down it goes on */
	readonly repeats?: boolean;
	/* for the help; without words it is not listed */
	readonly says?: string;
	readonly does: (e: KeyboardEvent) => void;
};

const NAMES: Record<string, string> =
{
	ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
	BracketLeft: "[", BracketRight: "]", Slash: "?",
	Minus: "-", Equal: "+", Comma: ",", Period: ".", PageUp: "Page Up",
	PageDown: "Page Down",
};

/* "Ctrl+Z" */
export function keys_name(k: Pick<t_key, "code" | "ctrl" | "shift">): string
{
	const name = NAMES[k.code] ?? k.code.replace(/^(Key|Digit)/, "");

	return [k.ctrl ? "Ctrl" : "", k.shift && k.code !== "Slash" ? "Shift" : "",
		name].filter((x) => x !== "").join("+");
}

/* the focus is where text is typed or chosen */
export function keys_is_typing(on: EventTarget | null): boolean
{
	return on instanceof HTMLInputElement && on.type !== "range"
		&& on.type !== "checkbox" || on instanceof HTMLTextAreaElement
		|| on instanceof HTMLSelectElement;
}

/* Space is no part of a number, and a list opens with Alt+down as well: there
 * it plays, as everywhere */
function is_spare(on: EventTarget | null, code: string): boolean
{
	return code === "Space" && (on instanceof HTMLSelectElement
		|| on instanceof HTMLInputElement && on.type === "number");
}

/* the key's row, null when it is none of ours. Not while something is typed,
 * and a key that presses a button does that */
export function keys_find(table: readonly t_key[], e: KeyboardEvent,
	page: t_step): t_key | null
{
	/* 1. what has the focus comes first */
	const on = e.target;
	const is_pressing = on instanceof HTMLButtonElement
		&& (e.code === "Enter" || e.code === "Space");
	const is_sliding = on instanceof HTMLInputElement && on.type === "range"
		&& e.code.startsWith("Arrow");

	const is_typing = keys_is_typing(on) && !is_spare(on, e.code);

	if (is_typing || is_pressing || is_sliding || e.altKey)
		return null;
	/* 2. the first row that fits */
	return table.find((k) => k.code === e.code
		&& (k.pages.length === 0 || k.pages.includes(page))
		&& (k.ctrl ?? false) === (e.ctrlKey || e.metaKey)
		&& (k.shift === undefined || k.shift === e.shiftKey)
		&& (k.repeats === true || !e.repeat)) ?? null;
}

/* the table as a list for people, for one page */
export function keys_list(list: HTMLElement, table: readonly t_key[],
	page: t_step): void
{
	const make = (tag: string, text: string): HTMLElement =>
	{
		const one = list.ownerDocument.createElement(tag);

		one.textContent = text;
		return one;
	};
	/* 1. what is said for which keys */
	/* rows that do the same are one */
	const rows = new Map<string, string[]>();

	for (const k of table)
		if (k.says && (k.pages.length === 0 || k.pages.includes(page)))
			rows.set(k.says, [...rows.get(k.says) ?? [], keys_name(k)]);
	/* 2. a line for each */
	list.replaceChildren(...[...rows].map(([says, names]) =>
	{
		const term = make("dt", ""), pair = make("div", "");

		term.append(...names.map((name) => make("kbd", name)));
		pair.append(term, make("dd", says));
		return pair;
	}));
}
