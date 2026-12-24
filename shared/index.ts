// The shapes and limits more than one folder uses. Every field: FIELDS.md.

/* another tempo from a tick on, another meter from a bar on (0 is bar 1) */
export type t_tempo = { readonly tick: number; readonly bpm: number };
export type t_meter =
	{ readonly bar: number; readonly num: number; readonly den: number };

/* where the beats of a song are */
export type t_timing =
{
	/* the audio sample bar 1 starts at; may be before the audio */
	readonly offset: number;
	/* the tempo it starts with, and those after it in order */
	readonly bpm: number;
	readonly tempos?: readonly t_tempo[];
	/* in order; a bar before the first is 4/4 */
	readonly meters?: readonly t_meter[];
};

/* a decoded song: one channel, at the file's own rate */
export type t_song =
{
	readonly name: string;
	readonly rate: number;
	readonly mono: Float32Array;
};

/* the game a chart is for: osu!'s four modes, a .tja, or an arcade game */
export type t_game = "osu" | "taiko" | "catch" | "mania" | "tja" | "jubeat"
	| "maimai" | "sdvx";

/* what else a found BPM could be */
export type t_tempo_doubt = "double" | "half" | "changes";

export type t_tempo_sure =
{
	/* chances, 0..1, that a charter would write the same: the BPM, which half
	 * of a beat is the beat, and which beat starts a bar */
	readonly bpm: number;
	readonly beat: number;
	readonly bar: number;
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
/* beats in a bar whose meter nobody wrote */
export const BAR_BEATS = 4;

/* a note's place is a whole number of these from bar 1: one beat divides by
 * 2, 3, 4, 5, 7, 9, 64 and 192 without a rest */
export const BEAT_TICKS = 20160;
/* every kind of every game: core/games says which has which */
export type t_note_kind = "don" | "ka" | "roll" | "balloon"
	| "circle" | "slider" | "spinner" | "fruit" | "stream" | "bananas"
	| "tap" | "hold" | "slide" | "touch" | "touch_hold" | "laser";

/* a point of a note that has a shape: a slider's, a stream's, a laser's.
 * `tick` counts from the note's start */
export type t_point =
	{ readonly x: number; readonly y: number; readonly tick: number };

/* one note of any game */
export type t_note =
{
	readonly kind: t_note_kind;
	/* ticks; `to` is where a long one ends, else the same as `at` */
	readonly at: number;
	readonly to: number;
	/* the column, panel, button or knob, from 0; 0 where a game has none */
	readonly lane: number;
	/* switches that are on, as bits: core/games names them for each game */
	readonly marks: number;
	/* what pops a balloon; how often a slider is gone along */
	readonly hits: number;
	/* a maimai slide's way, as simai writes it ("-5"); a jubeat hold's tail
	 * ("0".."5") */
	readonly shape: string;
	/* osu! and catch in osu! px; a laser's x is 0..50 */
	readonly path: readonly t_point[];
};

/* what a chart says beside its notes, from a tick on */
export type t_effect =
{
	readonly tick: number;
	/* how fast notes come, 1 is usual */
	readonly speed: number;
	/* kiai, go-go */
	readonly is_hot: boolean;
};

/* the ways a TJA's branch can go: normal, expert, master */
export type t_way = "n" | "e" | "m";
export type t_way_part = { readonly notes: readonly t_note[];
	readonly effects: readonly t_effect[] };
/* a stretch of a chart with three ways through it, in ticks. The chart itself
 * has the notes of the way that is shown; `ways` keeps the others' */
export type t_branch =
{
	readonly at: number;
	readonly to: number;
	/* as TJA has it: "p,70,90", what is counted and from where on */
	readonly rule: string;
	/* where the counting starts anew before it, -1: nowhere */
	readonly section: number;
	readonly ways: Readonly<Record<t_way, t_way_part>>;
};

/* one difficulty for one game */
export type t_chart =
{
	readonly id: string;
	readonly game: t_game;
	/* its name as the game shows it ("Oni", "EXT", "my Insane") */
	readonly name: string;
	readonly level: number;
	/* mania: columns. Elsewhere it does not count */
	readonly keys: number;
	/* core/games' rules, by id */
	readonly rules: Readonly<Record<string, number>>;
	readonly notes: readonly t_note[];
	/* in order */
	readonly effects: readonly t_effect[];
	/* in order, none over another; and the way that is shown, usually "m" */
	readonly branches?: readonly t_branch[];
	readonly way?: t_way;
};

/* what is known about the song; `preview` is a sample, -1: nobody said */
export type t_meta =
{
	readonly title: string;
	readonly artist: string;
	readonly creator: string;
	readonly tags: string;
	readonly preview: number;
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
	/* the lane the pointer is on, and where on a playfield, where the
	 * picture has them; `row` is how far down the lanes, 0..1 */
	readonly lane?: number;
	readonly x?: number;
	readonly y?: number;
	readonly row?: number;
	/* the note under it, by a picture that sees that better than a tick
	 * does; null: none */
	readonly hit?: t_note | null;
	/* the picture shows one moment: a drag on it says where, not when */
	readonly is_now?: boolean;
	/* Shift is held: one more, or the other of big and small */
	readonly is_more?: boolean;
	/* the pointer is on what stands for a whole section: from, to in ticks */
	readonly section?: { readonly from: number; readonly to: number };
	/* the ways the pointer went since the last drag, one for each line it
	 * was on; without it, it went straight from there to here */
	readonly trail?: readonly (readonly [t_spot, t_spot])[];
	/* the notes inside the box drawn so far, by a picture where a box is no
	 * stretch of time */
	readonly inside?: readonly t_note[];
};

/* what a picture's pointer is: its cursor (theme.css), and whether a drag
 * writes; else a drag moves the picture */
export type t_hand = { readonly cursor: string; readonly is_pen: boolean };
