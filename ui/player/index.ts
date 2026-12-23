// Plays the song with a click on every beat. Song and clicks are started on the
// sound card's own clock, so they cannot drift apart.
import { timing_clicks } from "../../core/timing/index.ts";
import type { t_timing } from "../../shared/index.ts";
import { player_drum } from "./player_drum.ts";
import type { t_drum_hit } from "./player_drum.ts";

export type { t_drum_hit } from "./player_drum.ts";

/* clicks are handed over this far ahead, this often */
const AHEAD_S = 0.12;
const PUMP_MS = 30;
const CLICK_S = 0.04;
/* samples the level is the average of: about a twentieth of a second */
const LEVEL_SIZE = 2048;

type t_held =
{
	context: AudioContext | null;
	/* song and clicks go through it, then to the speakers */
	master: { gain: GainNode; meter: AnalyserNode; tick: GainNode } | null;
	/* 0..1, the knobs': everything, and the clicks alone */
	volume: number;
	tick: number;
	sound: AudioBuffer | null;
	source: AudioBufferSourceNode | null;
	/* the context's time at which sample 0 sounds (or would have), at the
	 * speed it plays with */
	zero_s: number;
	speed: number;
	/* where the song waits when it is not playing */
	rest: number;
	/* clicks before this sample have been handed over */
	clicked: number;
	timer: ReturnType<typeof setInterval> | undefined;
	/* the chart's, in order, and the next of them to hand over */
	hits: readonly t_drum_hit[];
	next_hit: number;
	has_drum: boolean;
};

export type t_player =
{
	readonly load: (sound: AudioBuffer) => void;
	readonly play: () => void;
	readonly pause: () => void;
	readonly seek: (sample: number) => void;
	/* 0..1, as turned: the ear's scale, not the gain */
	readonly set_volume: (share: number) => void;
	/* the same for the clicks alone, before the volume */
	readonly set_tick: (share: number) => void;
	/* 1 is as recorded; the pitch goes with it */
	readonly set_speed: (times: number) => void;
	/* the drum on the chart's hits, or silence */
	readonly set_drum: (is_on: boolean) => void;
	/* the drum plays these along with the song */
	readonly set_hits: (hits: readonly t_drum_hit[]) => void;
	/* one hit now, for a note just written */
	readonly tap: (hit: Omit<t_drum_hit, "at">) => void;
	/* how loud the speakers' sound is now: the average level, 0..1 */
	readonly level: () => number;
	readonly is_playing: () => boolean;
	/* the sample being heard now */
	readonly head: () => number;
};

function click(out: AudioNode, at_s: number, is_bar: boolean): void
{
	const context = out.context;
	const tone = context.createOscillator(), level = context.createGain();

	tone.frequency.value = is_bar ? 1700 : 1050;
	level.gain.setValueAtTime(1, at_s);
	level.gain.exponentialRampToValueAtTime(0.004, at_s + CLICK_S);
	tone.connect(level).connect(out);
	tone.start(at_s);
	tone.stop(at_s + CLICK_S);
}

/* the sample leaving the speakers: the card is a little behind its clock */
function heard(h: t_held): number
{
	if (!h.source || !h.context || !h.sound)
		return h.rest;
	const now_s = h.context.currentTime - (h.context.outputLatency || 0);
	const at = (now_s - h.zero_s) * h.sound.sampleRate * h.speed;

	return Math.min(h.sound.length, Math.max(h.rest, at));
}

/* hands over the clicks of the next AHEAD_S, with the timing as it is now */
function pump(h: t_held, timing: t_timing): void
{
	/* 1. up to where, in samples */
	if (!h.context || !h.master || !h.sound)
		return;
	const rate = h.sound.sampleRate * h.speed;
	const until = (h.context.currentTime + AHEAD_S - h.zero_s) * rate;

	/* 2. every beat from the last one handed over */
	const to = Math.min(until, h.sound.length);

	for (const { at, is_bar } of timing_clicks(
		timing, h.sound.sampleRate, h.clicked, to))
		click(h.master.tick, h.zero_s + at / rate, is_bar);
	/* 3. the chart's hits in the same stretch */
	for (; h.next_hit < h.hits.length && h.hits[h.next_hit].at < to;
		h.next_hit++)
	{
		const hit = h.hits[h.next_hit];

		if (hit.at >= h.clicked && h.has_drum)
			player_drum(h.master.gain, h.zero_s + hit.at / rate, hit);
	}
	h.clicked = Math.max(h.clicked, until);
}

/* a context may only start after a click or a key, so it is made then */
function open_master(h: t_held): { context: AudioContext; out: GainNode }
{
	/* 1. everything goes through one gain, and is measured after it */
	h.context ??= new AudioContext();
	if (!h.master)
	{
		const gain = h.context.createGain(), tick = h.context.createGain();
		const meter = h.context.createAnalyser();

		meter.fftSize = LEVEL_SIZE;
		gain.gain.value = h.volume ** 2;
		tick.gain.value = h.tick ** 2;
		tick.connect(gain);
		gain.connect(meter).connect(h.context.destination);
		h.master = { gain, meter, tick };
	}
	void h.context.resume();
	return { context: h.context, out: h.master.gain };
}

/* a jump would crackle */
function turn(node: GainNode | undefined, share: number): void
{
	node?.gain.setTargetAtTime(share ** 2, node.context.currentTime, 0.015);
}

function level_now(h: t_held): number
{
	if (!h.source || !h.master)
		return 0;
	const wave = new Float32Array(LEVEL_SIZE);

	h.master.meter.getFloatTimeDomainData(wave);
	return Math.sqrt(wave.reduce((a, v) => a + v * v, 0) / LEVEL_SIZE);
}

function stop(h: t_held): void
{
	h.rest = heard(h);
	clearInterval(h.timer);
	if (h.source)
	{
		h.source.onended = null;
		h.source.stop();
	}
	h.source = null;
}

/* `timing` is asked for at every beat, `changed` runs on play and on stop */
export function player_create(
	timing: () => t_timing, changed: () => void): t_player
{
	const h: t_held = {
		context: null, master: null, volume: 1, tick: 1,
		sound: null, source: null, zero_s: 0, rest: 0,
		clicked: 0, timer: undefined, hits: [], next_hit: 0, speed: 1,
		has_drum: true,
	};
	const pause = (): void =>
	{
		stop(h);
		changed();
	};
	const play = (): void =>
	{
		/* 1. from where it rests, or over again from the end */
		if (!h.sound || h.source)
			return;
		const { context, out } = open_master(h);

		if (h.rest >= h.sound.length)
			h.rest = 0;
		/* 2. the song, a moment from now so that nothing is late */
		const source = context.createBufferSource();
		const start_s = context.currentTime + 0.05;
		const from_s = h.rest / h.sound.sampleRate;

		source.buffer = h.sound;
		source.playbackRate.value = h.speed;
		source.connect(out);
		source.start(start_s, from_s);
		source.onended = () =>
		{
			h.rest = h.sound?.length ?? 0;
			clearInterval(h.timer);
			h.source = null;
			changed();
		};
		h.source = source;
		h.zero_s = start_s - from_s / h.speed;
		/* 3. its clicks */
		h.clicked = h.rest;
		h.next_hit = 0;
		h.timer = setInterval(() => pump(h, timing()), PUMP_MS);
		pump(h, timing());
		changed();
	};

	return {
		play, pause,
		load: (sound) =>
		{
			stop(h);
			h.sound = sound;
			h.rest = 0;
			changed();
		},
		seek: (sample) =>
		{
			const was = h.source !== null;

			stop(h);
			h.rest = Math.min(h.sound?.length ?? 0, Math.max(0, sample));
			if (was)
				play();
			else
				changed();
		},
		set_volume: (share) =>
		{
			h.volume = share;
			turn(h.master?.gain, share);
		},
		set_tick: (share) =>
		{
			h.tick = share;
			turn(h.master?.tick, share);
		},
		set_hits: (hits) =>
		{
			h.hits = [...hits].sort((a, b) => a.at - b.at);
			h.next_hit = 0;
		},
		set_drum: (is_on) =>
		{
			h.has_drum = is_on;
		},
		set_speed: (times) =>
		{
			const was = h.source !== null;

			stop(h);
			h.speed = times;
			if (was)
				play();
		},
		tap: (hit) =>
		{
			const { context, out } = open_master(h);

			player_drum(out, context.currentTime, hit);
		},
		level: () => level_now(h),
		is_playing: () => h.source !== null,
		head: () => heard(h),
	};
}
