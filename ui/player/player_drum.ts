// The drum: a low skin for don, the wooden rim for ka. Made of two tones, so
// that no sound file has to come along.

/* a hit in the song's samples, for the player to sound */
export type t_drum_hit =
{
	readonly at: number;
	readonly is_ka: boolean;
	readonly is_big: boolean;
};
type t_drum_tone = { readonly from: number; readonly to: number;
	readonly secs: number; readonly loud: number };

/* Hz it starts at and falls to, how long, how loud */
const DON: readonly t_drum_tone[] = [
	{ from: 210, to: 62, secs: 0.2, loud: 0.75 },
	{ from: 700, to: 160, secs: 0.03, loud: 0.3 },
];
const KA: readonly t_drum_tone[] = [
	{ from: 1250, to: 820, secs: 0.055, loud: 0.42 },
	{ from: 2900, to: 1900, secs: 0.022, loud: 0.2 },
];
const BIG = 1.35;

export function player_drum(
	out: AudioNode, at_s: number, hit: Omit<t_drum_hit, "at">): void
{
	for (const t of hit.is_ka ? KA : DON)
	{
		const tone = out.context.createOscillator();
		const level = out.context.createGain();
		const end_s = at_s + t.secs * (hit.is_big ? BIG : 1);

		/* 1. it falls in pitch and dies away */
		tone.type = "triangle";
		tone.frequency.setValueAtTime(t.from, at_s);
		tone.frequency.exponentialRampToValueAtTime(t.to, end_s);
		level.gain.setValueAtTime(t.loud * (hit.is_big ? BIG : 1), at_s);
		level.gain.exponentialRampToValueAtTime(0.004, end_s);
		tone.connect(level).connect(out);
		tone.start(at_s);
		tone.stop(end_s);
	}
}
