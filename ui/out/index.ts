// The last page: a card for each kind of file the charts can go into, with
// which charts, what the file cannot say, and the keys to get it.

export type t_card =
{
	readonly id: string;
	readonly label: string;
	readonly tip: string;
	readonly charts: readonly { readonly id: string; readonly name: string;
		readonly is_in: boolean; readonly count: number }[];
	readonly lost: readonly string[];
	/* something to know, "" for nothing */
	readonly hint: string;
};
export type t_out_calls =
{
	readonly toggle: (chart: string, is_in: boolean) => void;
	readonly download: (card: string) => void;
	/* null: this browser cannot write into folders */
	readonly to_folder: ((card: string) => void) | null;
};
export type t_out = { readonly show: (cards: readonly t_card[]) => void };

export function out_create(root: HTMLElement, calls: t_out_calls): t_out
{
	const h = { shown: "" };
	const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "")
		: HTMLElementTagNameMap[K] =>
	{
		const one = root.ownerDocument.createElement(tag);

		one.textContent = text;
		return one;
	};
	const key = (text: string, does: () => void): HTMLButtonElement =>
	{
		const one = make("button", text);

		one.type = "button";
		one.addEventListener("click", does);
		return one;
	};
	const card_of = (card: t_card): HTMLElement =>
	{
		/* 1. what it is, and which charts go in */
		const box = make("section"), charts = make("div");
		const chosen = card.charts.filter((c) => c.is_in).length;

		charts.append(...card.charts.map((c) =>
		{
			const label = make("label"), tick = make("input");

			tick.type = "checkbox";
			tick.checked = c.is_in;
			tick.addEventListener("change",
				() => calls.toggle(c.id, tick.checked));
			label.append(tick, make("span",
				`${c.name}, ${c.count} note${c.count === 1 ? "" : "s"}`));
			return label;
		}));
		box.append(make("h3", card.label), make("p", card.tip), charts);
		if (card.lost.length > 0)
			box.append(make("small", `left out: ${card.lost.join("; ")}`));
		if (card.hint)
			box.append(make("small", card.hint));
		/* 2. the keys */
		const keys = make("div"), get = key(`download for ${card.label}`,
			() => calls.download(card.id));

		get.className = "go";
		keys.append(get);
		if (calls.to_folder)
			keys.append(key("into a folder", () => calls.to_folder!(card.id)));
		for (const one of keys.querySelectorAll("button"))
			one.disabled = card.charts.length > 0 && chosen === 0;
		keys.className = "row";
		box.append(keys);
		return box;
	};

	return {
		show: (cards) =>
		{
			const now = JSON.stringify(cards);

			if (now !== h.shown)
				root.replaceChildren(...cards.map(card_of));
			h.shown = now;
		},
	};
}
