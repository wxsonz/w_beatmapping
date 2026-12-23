// What people need differently: less light and motion, more contrast, colours
// that do not rest on red and green. Kept in the browser.

export type t_options =
{
	/* less flashing and motion, also when the system does not ask for it */
	readonly is_calm: boolean;
	readonly is_bold: boolean;
	/* notes in colours that colour-blind people can tell apart */
	readonly is_safe: boolean;
	/* a drum on every hit of the chart */
	readonly has_hits: boolean;
};
type t_name = keyof t_options;

const USUAL: t_options =
	{ is_calm: false, is_bold: false, is_safe: false, has_hits: true };
const NAMES = Object.keys(USUAL) as t_name[];

/* what was kept, or the usual; never anything but yes and no */
export function options_read(kept: string | null): t_options
{
	const of = (x: unknown): Partial<Record<t_name, unknown>> =>
		typeof x === "object" && x !== null ? x : {};

	/* 1. only yes and no are taken over */
	try
	{
		const was = of(JSON.parse(kept ?? "{}"));

		return Object.fromEntries(NAMES.map((name) =>
			[name, typeof was[name] === "boolean" ? was[name] : USUAL[name]],
		)) as t_options;
	}
	catch
	{
		return USUAL;
	}
}

/* one checkbox for each, named by `data-option` */
export function options_create(box: HTMLElement, start: t_options,
	changed: (now: t_options) => void): { readonly now: () => t_options }
{
	const h = { now: start };

	/* 1. each box starts as it was kept, and tells */
	for (const tick of box.querySelectorAll<HTMLInputElement>("[data-option]"))
	{
		const name = tick.dataset.option as t_name;

		tick.checked = start[name];
		tick.addEventListener("change", () =>
		{
			h.now = { ...h.now, [name]: tick.checked };
			changed(h.now);
		});
	}
	return { now: () => h.now };
}
