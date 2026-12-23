// The tempo of a song and a beat to start from.
import type { t_song, t_tempo_result } from "../../shared/index.ts";
import { tempo_find } from "./tempo_detect.ts";
import { tempo_onsets } from "./tempo_onsets.ts";

export function tempo_detect(
	song: Pick<t_song, "mono" | "rate">): t_tempo_result
{
	const found = tempo_find(tempo_onsets(song.mono, song.rate));

	if (!found)
		return { ok: false, code: "tempo-no-beat" };
	return {
		ok: true,
		timing: {
			offset: Math.round(found.beat_s * song.rate), bpm: found.bpm,
		},
		sure: found.sure,
	};
}
