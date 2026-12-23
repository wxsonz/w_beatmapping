// Light that swells on every beat. The browser runs it by itself, so it costs
// the page no work; while the song plays it is held to the song.
import { BAR_BEATS } from "../../shared/index.ts";

/* no more flashes a second than this (WCAG 2.3.1): faster songs get one on
 * every 2nd or 4th beat */
const FLASHES_PER_S = 3;
/* bar 1's beat against the others, 0..1 */
const FIRST = 1;
const OTHERS = 0.7;
/* it swells in this part of a beat, and is gone after that part */
const SWELL = 0.22;
const GONE = 0.75;
/* further off than this from the song, it is put right */
const OFF_MS = 20;

export type t_light_step =
	{ readonly offset: number; readonly light: number };

/* one bar of light: at each beat its brightest, 0..1 */
export function beat_light_bar(bpm: number): t_light_step[]
{
	let every = 1;

	/* 1. the beats there may be a flash on */
	while (every < BAR_BEATS && bpm / 60 / every > FLASHES_PER_S)
		every *= 2;
	const beats = Array.from(
		{ length: BAR_BEATS / every }, (_, i) => i * every);
	/* 2. down after each, up just before the next */
	const steps = beats.flatMap((beat) => [
		{ offset: beat / BAR_BEATS, light: beat === 0 ? FIRST : OTHERS },
		{ offset: (beat + GONE * every) / BAR_BEATS, light: 0 },
		{ offset: (beat + every - SWELL) / BAR_BEATS, light: 0 },
	]);

	return [...steps, { offset: 1, light: FIRST }];
}

/* something that shines: what it looks like at a light of 0..1 */
export type t_shining =
{
	readonly element: Element;
	readonly look: (light: number) => Keyframe;
};

export type t_beat_light =
{
	readonly start: (bpm: number) => void;
	readonly stop: () => void;
	/* the song plays and is here, in bars from bar 1 */
	readonly follow: (bar: number) => void;
};

export function beat_light_create(
	all: readonly t_shining[], is_still: () => boolean): t_beat_light
{
	const held: { bpm: number; running: Animation[] } =
		{ bpm: 0, running: [] };
	/* 1. off, all of it */
	const stop = (): void =>
	{
		for (const one of held.running)
			one.cancel();
		Object.assign(held, { bpm: 0, running: [] });
	};

	/* 2. on, and held to the song */
	return {
		stop,
		start: (bpm) =>
		{
			if (bpm === held.bpm || is_still())
				return;
			stop();
			held.bpm = bpm;
			held.running = all.map(({ element, look }) => element.animate(
				beat_light_bar(bpm).map(({ offset, light }) =>
					({ ...look(light), offset, easing: "ease-out" })),
				{ duration: (60000 * BAR_BEATS) / bpm, iterations: Infinity }));
		},
		follow: (bar) =>
		{
			const bar_ms = (60000 * BAR_BEATS) / held.bpm;
			const want = (bar - Math.floor(bar)) * bar_ms;

			for (const one of held.running)
			{
				const off = Math.abs(Number(one.currentTime) % bar_ms - want);

				if (Math.min(off, bar_ms - off) > OFF_MS)
					one.currentTime = want;
			}
		},
	};
}
