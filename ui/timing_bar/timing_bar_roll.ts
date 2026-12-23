// The numbers' ride while the tempo is looked for: down to zero, there until
// an answer comes, and up again.

const DROP_MS = 200;
/* zero is shown at least this long: an answer can come at once */
const ZERO_MS = 180;
const RISE_MS = 650;

export type t_roll =
{
	/* 0..1: how much of the numbers is shown */
	readonly lift: () => number;
	readonly drop: () => void;
	/* resolves when the numbers are up, or were taken over */
	readonly rise: () => Promise<void>;
	/* up at once: someone set a number by hand */
	readonly stop: () => void;
};

/* `moved` runs whenever the lift has changed; `is_still`: no ride, only the
 * numbers */
export function roll_create(
	moved: () => void, is_still: () => boolean): t_roll
{
	const held = {
		lift: 1, frame: 0, drop_ms: 0, rise_ms: 0, is_rising: false,
		done: (): void => {},
	};
	const stop = (): void =>
	{
		cancelAnimationFrame(held.frame);
		Object.assign(held, { lift: 1, frame: 0, is_rising: false });
		held.done();
	};
	/* 1. where the numbers are at now_ms; the times are set as it passes */
	const ride = (now_ms: number): void =>
	{
		held.drop_ms ||= now_ms;
		const down = (now_ms - held.drop_ms) / DROP_MS;

		if (held.is_rising && now_ms >= held.drop_ms + DROP_MS + ZERO_MS)
			held.rise_ms ||= now_ms;
		const up = held.rise_ms ? (now_ms - held.rise_ms) / RISE_MS : 0;

		if (up >= 1)
			stop();
		else
		{
			held.lift = held.rise_ms ? 1 - (1 - up) ** 3
				: Math.max(0, 1 - down);
			/* at zero, with no answer yet, there is nothing to draw */
			held.frame = down < 1 || held.is_rising
				? requestAnimationFrame(ride) : 0;
		}
		moved();
	};

	/* 2. the two ends of the ride */
	return {
		stop, lift: () => held.lift,
		drop: () =>
		{
			stop();
			Object.assign(held, { drop_ms: 0, rise_ms: 0 });
			if (!is_still())
				held.frame = requestAnimationFrame(ride);
		},
		rise: () => new Promise((resolve) =>
		{
			held.done = resolve;
			if (held.lift === 1 && !held.frame)
			{
				resolve();
				return;
			}
			held.is_rising = true;
			held.frame ||= requestAnimationFrame(ride);
		}),
	};
}
