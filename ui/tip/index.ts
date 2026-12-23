// The page's own tooltips: one label that shows the data-tip of what is under
// the pointer or has the focus. Its look and its delay are in theme.css.

const GAP_PX = 8;

export function tip_create(root: HTMLElement, tip: HTMLElement): void
{
	const hide = (): void =>
	{
		tip.classList.remove("on");
	};
	const show = (target: EventTarget | null): void =>
	{
		/* 1. the nearest thing with something to say */
		const from = target instanceof Element
			? target.closest<HTMLElement>("[data-tip]") : null;

		if (!from)
		{
			hide();
			return;
		}
		tip.textContent = from.dataset.tip!;
		/* 2. under its middle, or over it, but inside the window */
		const at = from.getBoundingClientRect();
		const { offsetWidth: w, offsetHeight: h } = tip;
		const x = at.left + at.width / 2 - w / 2;
		const is_low = at.bottom + GAP_PX + h > root.clientHeight;

		tip.style.left =
			`${Math.max(GAP_PX, Math.min(root.clientWidth - w - GAP_PX, x))}px`;
		tip.style.top =
			`${is_low ? at.top - GAP_PX - h : at.bottom + GAP_PX}px`;
		tip.classList.add("on");
	};

	root.addEventListener("pointerover", (e) => show(e.target));
	root.addEventListener("pointerleave", hide);
	root.addEventListener("pointerdown", hide);
	root.addEventListener("focusin", (e) =>
	{
		if (e.target instanceof Element && e.target.matches(":focus-visible"))
			show(e.target);
	});
	root.addEventListener("focusout", hide);
}
