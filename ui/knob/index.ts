// A range input turned like a knob: drag up or right, wheel, arrow keys.

/* px of dragging from one end to the other */
const TRAVEL_PX = 160;
/* the share of the range one wheel notch turns */
const NOTCH = 0.04;
/* degrees to either side of straight up */
const TURN_DEG = 135;

/* `knob` is the round thing, `input` the range inside it; `changed` runs with
 * 0..1 at every turn, and once now */
export function knob_create(knob: HTMLElement, input: HTMLInputElement,
	changed: (share: number) => void): void
{
	const held = { x: 0, y: 0, from: 0, is_held: false };
	const lo = Number(input.min), hi = Number(input.max);
	const share = (): number => (input.valueAsNumber - lo) / (hi - lo);
	const show = (): void =>
	{
		knob.style.setProperty("--turn",
			`${(share() * 2 - 1) * TURN_DEG}deg`);
		changed(share());
	};
	const turn = (to: number): void =>
	{
		input.valueAsNumber = lo + Math.min(1, Math.max(0, to)) * (hi - lo);
		show();
	};

	/* 1. dragging: up and right are more */
	knob.addEventListener("pointerdown", (e) =>
	{
		e.preventDefault();
		input.focus({ focusVisible: false } as FocusOptions);
		knob.setPointerCapture(e.pointerId);
		Object.assign(held,
			{ x: e.clientX, y: e.clientY, from: share(), is_held: true });
	});
	knob.addEventListener("pointermove", (e) =>
	{
		const moved = e.clientX - held.x + held.y - e.clientY;

		if (held.is_held)
			turn(held.from + moved / TRAVEL_PX);
	});
	knob.addEventListener("lostpointercapture", () =>
	{
		held.is_held = false;
	});
	/* 2. the wheel; the arrow keys are the input's own */
	knob.addEventListener("wheel", (e) =>
	{
		e.preventDefault();
		turn(share() - Math.sign(e.deltaY) * NOTCH);
	}, { passive: false });
	input.addEventListener("input", show);
	show();
}
