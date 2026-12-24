// The tempo of a song and the bar to start from.
import type { t_song, t_tempo_result } from "../../shared/index.ts";
import { tempo_bar } from "./tempo_bar.ts";
import { TEMPO_TUNE, tempo_find } from "./tempo_detect.ts";
import { tempo_onsets } from "./tempo_onsets.ts";

export function tempo_detect(
	song: Pick<t_song, "mono" | "rate">): t_tempo_result
{
	/* 1. the beat, from its hits */
	const onsets = tempo_onsets(song.mono, song.rate);
	const found = tempo_find(onsets);

	if (!found)
		return { ok: false, code: "tempo-no-beat" };
	/* 2. the first bar that starts in the sound */
	const { bpm, beat_s } = found;
	const bar = tempo_bar(
		{ ...song, onsets, bpm, beat_s, lag_s: TEMPO_TUNE.lag_s });
	const first_s = beat_s + (bar.beats * 60) / bpm;

	return {
		ok: true,
		timing: {
			offset: Math.round(first_s * song.rate), bpm,
		},
		sure: { ...found.sure, bar: bar.sure },
	};
}
