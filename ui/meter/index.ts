// A row of LEDs that shows how loud the sound is. The lamps and their colours
// are the page's; this only lights them.

/* dB from one lamp to the next, and at the last one. An average level: a
 * loud song sits near -13 dB, though its peaks reach 0 */
const LAMP_DB = 1.5;
const TOP_DB = -9;

/* how many of `lamps` are lit at an average level of 0..1 */
export function meter_lit(level: number, lamps: number): number
{
	const under = TOP_DB - 20 * Math.log10(Math.max(1e-9, level));
	const lit = lamps - Math.ceil(under / LAMP_DB);

	return Math.min(lamps, Math.max(0, lit));
}

/* the answer lights the row for a level */
export function meter_create(row: HTMLElement): (level: number) => void
{
	const lamps = [...row.children];

	return (level) =>
	{
		const lit = meter_lit(level, lamps.length);

		lamps.forEach((lamp, i) => lamp.classList.toggle("lit", i < lit));
	};
}
