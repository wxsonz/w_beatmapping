// The page's own windows: help, options, and a question. The browser keeps the
// focus in them and gives it back, Escape closes them, and so does a press
// beside them.

export type t_dialog = { readonly toggle: () => void };

/* a press beside it, or on a key for that, closes it */
function dialog_leave(box: HTMLDialogElement): void
{
	box.addEventListener("click", (e) =>
	{
		const is_close = e.target instanceof Element
			&& e.target.closest("[data-close]") !== null;

		if (e.target === box || is_close)
			box.close();
	});
}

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
	/* 2. and it is left */
	dialog_leave(box);
	return { toggle };
}

/* a question: what is given to it is done when `yes` is pressed, and not when
 * it is left in another way */
export function dialog_ask(box: HTMLDialogElement, yes: HTMLButtonElement)
	: (does: () => void) => void
{
	const held: { does: () => void } = { does: () => undefined };

	/* 1. it is left, or answered */
	dialog_leave(box);
	yes.addEventListener("click", () =>
	{
		box.close();
		held.does();
	});
	/* 2. each time it is asked about something else */
	return (does) =>
	{
		held.does = does;
		box.showModal();
	};
}
