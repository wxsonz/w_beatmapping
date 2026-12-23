// A song from the user's own disk, decoded at the file's own sample rate.
// Nothing is uploaded: the page has nowhere to send it.
import { audio_header_rate } from "../../core/audio_header/index.ts";
import type { t_song } from "../../shared/index.ts";

export type t_song_file =
	| { ok: true; song: t_song; sound: AudioBuffer }
	| { ok: false; code: "song-not-audio" };

/* the channels' mean */
function to_mono(sound: AudioBuffer): Float32Array
{
	const n = sound.numberOfChannels;
	const mono = new Float32Array(sound.length);

	for (let c = 0; c < n; c++)
	{
		const one = sound.getChannelData(c);

		for (let i = 0; i < mono.length; i++)
			mono[i] += one[i] / n;
	}
	return mono;
}

export async function song_file_read(file: File): Promise<t_song_file>
{
	/* 1. a decoder resamples to its context's rate: ask for the file's own */
	const bytes = await file.arrayBuffer();
	const rate = audio_header_rate(new Uint8Array(bytes));

	if (rate === 0)
		return { ok: false, code: "song-not-audio" };
	/* 2. what the browser cannot decode is an answer too */
	try
	{
		const context = new OfflineAudioContext(1, 1, rate);
		const sound = await context.decodeAudioData(bytes);

		return {
			ok: true, sound,
			song: { name: file.name, rate, mono: to_mono(sound) },
		};
	}
	catch
	{
		return { ok: false, code: "song-not-audio" };
	}
}
