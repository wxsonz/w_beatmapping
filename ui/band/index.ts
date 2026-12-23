// The box that is drawn around notes to select them: a frame over the page,
// from where the pointer went down to where it is.

export function band_create(box: HTMLElement,
	canvases: readonly HTMLElement[], is_on: () => boolean): void
{
	for (const canvas of canvases)
	{
		const from = { x: 0, y: 0 };

		/* 1. from where it was pressed */
		canvas.addEventListener("pointerdown", (e) =>
			Object.assign(from, { x: e.clientX, y: e.clientY }));
		/* 2. to where it is */
		canvas.addEventListener("pointermove", (e) =>
		{
			box.hidden = !is_on();
			if (box.hidden)
				return;
			/* no further than the picture it was started on */
			const room = canvas.getBoundingClientRect();
			const x = Math.max(room.left, Math.min(room.right, e.clientX));
			const y = Math.max(room.top, Math.min(room.bottom, e.clientY));

			Object.assign(box.style, {
				left: `${Math.min(from.x, x)}px`,
				top: `${Math.min(from.y, y)}px`,
				width: `${Math.abs(x - from.x)}px`,
				height: `${Math.abs(y - from.y)}px` });
		});
		/* 3. gone when it is let go */
		for (const end of ["pointerup", "pointercancel"])
			canvas.addEventListener(end, () =>
			{
				box.hidden = true;
			});
	}
}
