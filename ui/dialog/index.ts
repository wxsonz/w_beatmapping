// The page's own windows: help and options. The browser keeps the focus in
// them, Escape closes them, and so does a press beside them.

export type t_dialog = { readonly toggle: () => void };

export function dialog_create(
	box: HTMLDialogElement, key: HTMLButtonElement): t_dialog
{
	/* 1. its key opens it */
	const toggle = (): void =>
	{
		if (box.open)
			box.close();
		else
			box.showModal();
	};

	key.addEventListener("click", toggle);
	/* 2. a press beside it, or on a key for that, closes it */
	box.addEventListener("click", (e) =>
	{
		const is_close = e.target instanceof Element
			&& e.target.closest("[data-close]") !== null;

		if (e.target === box || is_close)
			box.close();
	});
	/* closed, the key that opened it has the focus again */
	box.addEventListener("close", () => key.focus({ preventScroll: true }));
	return { toggle };
}
