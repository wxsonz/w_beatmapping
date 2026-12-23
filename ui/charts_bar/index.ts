// Which chart is worked on: a list of the song's difficulties, and keys for one
// more, a copy, and one less.
import { GAMES } from "../../core/games/index.ts";
import type { t_chart } from "../../shared/index.ts";

export type t_charts_bar_parts =
{
	readonly list: HTMLSelectElement;
	readonly add: HTMLButtonElement;
	readonly copy: HTMLButtonElement;
	readonly drop: HTMLButtonElement;
};
export type t_charts_bar_calls =
{
	readonly pick: (at: number) => void;
	readonly add: () => void;
	readonly copy: () => void;
	readonly drop: () => void;
};
export type t_charts_bar =
	{ readonly show: (charts: readonly t_chart[], at: number) => void };

/* "osu!mania 7K: Hard, level 12" */
export function charts_bar_name(chart: t_chart): string
{
	const { name, keys } = GAMES[chart.game];

	return `${name}${keys ? ` ${chart.keys}K` : ""}: ${
		chart.name || "no name"}`;
}

export function charts_bar_create(
	p: t_charts_bar_parts, calls: t_charts_bar_calls): t_charts_bar
{
	const h = { shown: "" };

	/* 1. what is pressed is only asked for */
	p.list.addEventListener("change", () => calls.pick(p.list.selectedIndex));
	p.add.addEventListener("click", calls.add);
	p.copy.addEventListener("click", calls.copy);
	p.drop.addEventListener("click", calls.drop);
	/* 2. what is there is shown */
	return {
		show: (charts, at) =>
		{
			/* the list is only made anew when a name changed */
			const names = charts.map(charts_bar_name), now = names.join("\n");

			if (now !== h.shown)
				p.list.replaceChildren(...names.map((name) =>
				{
					const one = p.list.ownerDocument.createElement("option");

					one.textContent = name;
					return one;
				}));
			h.shown = now;
			p.list.selectedIndex = at;
			p.copy.disabled = p.drop.disabled = charts.length === 0;
		},
	};
}
