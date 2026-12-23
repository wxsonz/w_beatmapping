// The shapes and limits more than one folder uses. Every field: FIELDS.md.

/* where the beats of a song are: one tempo, for now */
export type t_timing =
{
	/* the audio sample bar 1 starts at; may be before the audio */
	readonly offset: number;
	readonly bpm: number;
};

/* a decoded song: one channel, at the file's own rate */
export type t_song =
{
	readonly name: string;
	readonly rate: number;
	readonly mono: Float32Array;
};

/* the game a chart is for: osu!'s four modes, or a .tja */
export type t_game = "osu" | "taiko" | "catch" | "mania" | "tja";

/* what else a found BPM could be */
export type t_tempo_doubt = "double" | "half" | "changes";

export type t_tempo_sure =
{
	/* chances, 0..1, that a charter would write the same */
	readonly bpm: number;
	readonly beat: number;
	readonly doubt: t_tempo_doubt;
};

export type t_tempo_result =
	| {
		readonly ok: true;
		readonly timing: t_timing;
		readonly sure: t_tempo_sure;
	}
	| { readonly ok: false; readonly code: "tempo-no-beat" };

/* a chance from here on is called sure; below, the doubt is told */
export const SURE = 0.9;
export const BPM_LO = 10;
export const BPM_HI = 1000;
/* beats in a bar, until a chart can say otherwise */
export const BAR_BEATS = 4;

/* a note's place is a whole number of these from bar 1: one beat divides by
 * 2, 3, 4, 5, 7, 9, 64 and 192 without a rest */
export const BEAT_TICKS = 20160;
export type t_note_kind = "don" | "ka" | "roll" | "balloon";

/* one note of a taiko chart */
export type t_note =
{
	readonly kind: t_note_kind;
	readonly is_big: boolean;
	/* ticks; `to` is where a roll or balloon ends, else the same as `at` */
	readonly at: number;
	readonly to: number;
	/* what pops a balloon; 0 for the others */
	readonly hits: number;
};

/* where the pointer is in the song, from whichever picture it is on */
export type t_spot =
{
	/* not snapped to anything */
	readonly tick: number;
	/* so far from a note still is on it, ticks */
	readonly reach: number;
	/* bars from bar 1, for cutting: 2.5 is the middle of the third */
	readonly bar: number;
};

/* what a picture's pointer is: its cursor (theme.css), and whether a drag
 * writes; else a drag moves the picture */
export type t_hand = { readonly cursor: string; readonly is_pen: boolean };
