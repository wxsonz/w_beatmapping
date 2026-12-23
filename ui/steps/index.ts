// The steps to a chart: which page is shown, the two large keys that turn it,
// and the lamps between them. ui/theme.css shows what belongs to each page.

export const STEPS = ["timing", "game", "sections", "notes",
	"export"] as const;
export type t_step = typeof STEPS[number];

export type t_steps_parts =
{
	/* gets `data-page`, and `data-way` for the way it came */
	readonly root: HTMLElement;
	readonly back: HTMLButtonElement;
	readonly next: HTMLButtonElement;
	/* one item for each step, in order; their words name the keys */
	readonly lamps: HTMLElement;
};
export type t_steps =
{
	readonly now: () => t_step;
	readonly go: (page: t_step) => void;
	/* the next step can be taken, or not yet */
	readonly allow: (is_ok: boolean) => void;
};

/* `turn` is asked for a step on or back; `go` takes it */
export function steps_create(
	p: t_steps_parts, turn: (to: t_step) => void): t_steps
{
	const lamps = [...p.lamps.children] as HTMLElement[];
	const now = (): t_step => p.root.dataset.page as t_step;
	const near = (by: 1 | -1): t_step | undefined =>
		STEPS[STEPS.indexOf(now()) + by];
	const label = (key: HTMLButtonElement, by: 1 | -1): void =>
	{
		const i = STEPS.indexOf(now()) + by;

		key.hidden = !STEPS[i];
		key.querySelector("b")!.textContent = lamps[i]?.textContent ?? "";
	};

	for (const [key, by] of [[p.back, -1], [p.next, 1]] as const)
		key.addEventListener("click", () =>
		{
			const to = near(by);

			if (to)
				turn(to);
		});
	return {
		now,
		go: (page) =>
		{
			/* 1. the page, and where it comes in from */
			const at = STEPS.indexOf(page);

			if (page !== now())
				p.root.dataset.way = at < STEPS.indexOf(now()) ? "back" : "on";
			p.root.dataset.page = page;
			/* 2. the keys and the lamps say where that is */
			label(p.back, -1);
			label(p.next, 1);
			lamps.forEach((lamp, i) =>
			{
				lamp.ariaCurrent = i === at ? "step" : null;
				lamp.classList.toggle("done", i < at);
			});
		},
		allow: (is_ok) =>
		{
			p.next.disabled = !is_ok;
		},
	};
}
