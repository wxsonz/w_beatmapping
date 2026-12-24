// The offset and the BPM as readouts: typed into, rolled, or dragged.
import { BPM_HI, BPM_LO } from "../../shared/index.ts";
import type { t_tempo_sure, t_timing } from "../../shared/index.ts";
import { mark_show } from "./timing_bar_mark.ts";
import { roll_create } from "./timing_bar_roll.ts";
import { strip_create } from "../strip/index.ts";
import type { t_strip_parts } from "../strip/index.ts";

export type t_readout = t_strip_parts & { readonly mark: HTMLElement };

export type t_timing_fields =
{
	readonly offset_ms: t_readout;
	readonly bpm: t_readout;
	/* the user asked for less motion */
	readonly is_still: () => boolean;
};

/* a step of the strip is 1 ms or 1 BPM; with Shift this much of it */
const FINE = 0.1;
/* the readouts blink this often; under 3 a second (WCAG 2.3.1) */
const BLINKS = 3;
const BLINK_MS = 420;
/* when nothing was found they shake like a head: px to either side */
const SHAKE_PX = [0, -9, 9, -7, 7, -4, 4, 0];
const SHAKE_MS = 620;

export type t_timing_bar =
{
	/* a search begins: both numbers fall to zero */
	readonly drop: () => void;
	/* it is over: they climb to the timing shown last; when that was found,
	 * they blink and are marked with how sure it is, until they are changed.
	 * otherwise they shake. Resolves when they are there */
	readonly rise: (sure: t_tempo_sure | null) => Promise<void>;
	readonly show: (t: t_timing, rate: number) => void;
};

/* `set` asks for a change; what is shown comes back through show() */
export function timing_bar_create(f: t_timing_fields,
	set: (change: Partial<t_timing>) => void): t_timing_bar
{
	const held = { rate: 44100, bpm: 120, offset: 0 };
	/* the detector's own numbers, and how sure it was */
	const found: { sure: t_tempo_sure | null; bpm: number; offset: number } =
		{ sure: null, bpm: 0, offset: 0 };
	const offset_ms = f.offset_ms.input, bpm = f.bpm.input;
	const smp = (ms: number): number => (ms * held.rate) / 1000;

	const roll = roll_create(() => draw(), f.is_still);
	const by_hand = (change: Partial<t_timing>): void =>
	{
		roll.stop();
		set(change);
	};
	/* whole numbers on the way, the exact ones when there */
	const draw = (): void =>
	{
		const lift = roll.lift(), ms = (held.offset * 1000) / held.rate;
		const text = (x: number, digits: number): string => String(
			Number((x * lift).toFixed(lift < 1 ? 0 : digits)));

		offset_ms.value = text(ms, 3);
		bpm.value = text(held.bpm, 4);
		/* an offset is only as found with the BPM it was found for */
		const is_bpm = found.sure !== null && held.bpm === found.bpm;
		const is_offset = is_bpm && held.offset === found.offset;

		mark_show(f.bpm.mark, is_bpm ? found.sure!.bpm : null);
		mark_show(f.offset_ms.mark, is_offset
			? found.sure!.beat * found.sure!.bar : null);
	};

	/* 1. what is typed or rolled is asked for */
	bpm.min = String(BPM_LO);
	bpm.max = String(BPM_HI);
	offset_ms.addEventListener("change",
		() => by_hand({ offset: smp(offset_ms.valueAsNumber) }));
	bpm.addEventListener("change", () => by_hand({ bpm: bpm.valueAsNumber }));
	strip_create(f.offset_ms, (steps, is_fine) =>
		by_hand({ offset: held.offset + smp(steps * (is_fine ? FINE : 1)) }));
	strip_create(f.bpm, (steps, is_fine) =>
		by_hand({ bpm: held.bpm + steps * (is_fine ? FINE : 1) }));
	/* 2. what is shown is what was decided */
	return {
		drop: () =>
		{
			found.sure = null;
			draw();
			roll.drop();
		},
		rise: async (sure) =>
		{
			const { bpm: at_bpm, offset } = held;

			await roll.rise();
			Object.assign(found, { sure, bpm: at_bpm, offset });
			draw();
			for (const field of sure ? [offset_ms, bpm] : [])
				field.animate([{ color: "transparent", offset: 0,
					easing: "steps(2, jump-none)" }],
				{ duration: BLINK_MS, iterations: BLINKS });
			for (const { field } of sure || f.is_still()
				? [] : [f.offset_ms, f.bpm])
				field.animate(SHAKE_PX.map(
					(px) => ({ transform: `translateX(${px}px)` })), SHAKE_MS);
		},
		show: (t, rate) =>
		{
			Object.assign(held, { rate, bpm: t.bpm, offset: t.offset });
			draw();
		},
	};
}
