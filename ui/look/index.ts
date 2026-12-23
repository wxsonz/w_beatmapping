// The colours of the canvases, out of theme.css, and what the options change
// about the page's look.
import type { t_options } from "../options/index.ts";
import type { t_look } from "../track/index.ts";

/* every colour a canvas uses, by the name it has in theme.css */
const NAMES =
{
	back: "--screen", grid: "--screen-grid", beat: "--screen-beat",
	bar: "--screen-bar", wave: "--screen-wave",
	wave_core: "--screen-wave-core", sample: "--screen-sample",
	one: "--screen-one", head: "--screen-head", text: "--print",
	beam: "--screen-beam", beam_out: "--screen-beam-out",
	beam_in: "--screen-beam-in", font: "--big", note_rim: "--note-rim",
	note_ink: "--ink", note_pick: "--note-pick", don: "--note-don",
	ka: "--note-ka", roll: "--note-roll", balloon: "--note-balloon",
	white: "--note-white", blue: "--note-blue", gold: "--note-gold",
	pink: "--note-pink", orange: "--note-orange", cyan: "--note-cyan",
	magenta: "--note-magenta", green: "--note-green",
} as const satisfies Record<keyof t_look, string>;

/* a new object: whoever draws keeps one and copies this into it */
export function look_read(css: CSSStyleDeclaration): t_look
{
	return Object.fromEntries(Object.entries(NAMES).map(([key, name]) =>
		[key, css.getPropertyValue(name).trim()])) as t_look;
}

/* theme.css has the rest, for these three */
export function look_apply(root: HTMLElement, now: t_options): void
{
	root.toggleAttribute("data-calm", now.is_calm);
	root.toggleAttribute("data-bold", now.is_bold);
	root.toggleAttribute("data-safe", now.is_safe);
}
