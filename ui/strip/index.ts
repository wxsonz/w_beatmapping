// A small ribbed strip beside a readout: roll it with the wheel or drag it up
// and down. Its ribs move with it.

/* wheel px that make one step: a mouse notch is more, a touchpad adds up */
const WHEEL_PX = 50;
/* px of dragging to one step, and px the ribs move for it */
const DRAG_PX = 5;
const RIB_PX = 2;

export type t_strip_parts =
{
	/* the wheel counts over all of this, the readout too */
	readonly field: HTMLElement;
	readonly strip: HTMLElement;
	readonly input: HTMLInputElement;
};

/* `step` runs with whole steps, up is more; `is_fine` while Shift is held */
export function strip_create(p: t_strip_parts,
	step: (steps: number, is_fine: boolean) => void): void
{
	const held = { wheel: 0, slide: 0, from_y: 0, is_held: false };
	const roll = (steps: number, is_fine: boolean): void =>
	{
		held.slide -= steps * RIB_PX;
		p.strip.style.setProperty("--slide", `${held.slide}px`);
		step(steps, is_fine);
	};

	/* 1. the wheel; with Shift some browsers turn it sideways */
	p.field.addEventListener("wheel", (e) =>
	{
		e.preventDefault();
		if (p.input.matches(":disabled"))
			return;
		held.wheel += (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 33 : 1);
		if (Math.abs(held.wheel) < WHEEL_PX)
			return;
		roll(-Math.sign(held.wheel), e.shiftKey);
		held.wheel = 0;
	}, { passive: false });
	/* 2. dragging the strip */
	p.strip.addEventListener("pointerdown", (e) =>
	{
		e.preventDefault();
		if (p.input.matches(":disabled"))
			return;
		p.strip.setPointerCapture(e.pointerId);
		Object.assign(held, { from_y: e.clientY, is_held: true });
	});
	p.strip.addEventListener("pointermove", (e) =>
	{
		const steps = Math.trunc((held.from_y - e.clientY) / DRAG_PX);

		if (!held.is_held || steps === 0)
			return;
		held.from_y -= steps * DRAG_PX;
		roll(steps, e.shiftKey);
	});
	p.strip.addEventListener("lostpointercapture", () =>
	{
		held.is_held = false;
	});
}
