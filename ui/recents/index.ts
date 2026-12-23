// The list on the start page: the songs that were worked on, one key each, and
// a small one beside it that forgets it after a second press.
import type { t_saved } from "../shelf/index.ts";

export type t_recents_calls =
{
	readonly open: (id: string) => void;
	readonly drop: (id: string) => void;
	readonly now_ms: () => number;
};

const UNITS = [["day", 86400000], ["hour", 3600000],
	["minute", 60000]] as const;

/* "3 hours ago" */
export function recents_when(ago_ms: number): string
{
	const unit = UNITS.find(([, ms]) => ago_ms >= ms);

	if (!unit)
		return "just now";
	const count = Math.floor(ago_ms / unit[1]);

	return `${count} ${unit[0]}${count === 1 ? "" : "s"} ago`;
}

export function recents_show(list: HTMLElement,
	saved: readonly t_saved[], calls: t_recents_calls): void
{
	const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "")
		: HTMLElementTagNameMap[K] =>
	{
		const one = list.ownerDocument.createElement(tag);

		one.textContent = text;
		return one;
	};

	list.replaceChildren(...saved.map((one) =>
	{
		/* 1. the song, what is on it, when */
		const item = make("li"), open = make("button"), drop = make("button");

		open.type = drop.type = "button";
		open.append(make("b", one.name), make("span", [one.says,
			recents_when(calls.now_ms() - one.saved_ms)]
			.filter((x) => x !== "").join(", ")));
		open.addEventListener("click", () => calls.open(one.id));
		/* 2. forgotten only when it is pressed again */
		drop.textContent = "forget";
		drop.ariaLabel = `forget ${one.name}`;
		drop.addEventListener("click", () =>
		{
			if (drop.dataset.sure !== undefined)
			{
				calls.drop(one.id);
				return;
			}
			drop.dataset.sure = "";
			drop.textContent = "sure?";
			drop.ariaLabel = `press again to forget ${one.name} for good`;
		});
		drop.addEventListener("blur", () =>
		{
			delete drop.dataset.sure;
			drop.textContent = "forget";
			drop.ariaLabel = `forget ${one.name}`;
		});
		item.append(open, drop);
		return item;
	}));
}
