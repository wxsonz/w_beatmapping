// The two searches, for the tempo and for the sections: each asked of a
// worker, shown while it runs, and thrown away when the song is another one
// by then.
import { SURE } from "../../shared/index.ts";
import type { t_song, t_tempo_result } from "../../shared/index.ts";
import type { t_board } from "../board/index.ts";
import type { t_session_owner } from "../session/index.ts";
import
{
	song_worker_sections, song_worker_tempo,
} from "../song_worker/index.ts";
import type { t_step } from "../steps/index.ts";
import type { t_timing_bar } from "../timing_bar/index.ts";
import type { t_track } from "../track/index.ts";
import type { t_word } from "../words/index.ts";

export type t_search_parts =
{
	readonly session: t_session_owner;
	readonly timing_bar: t_timing_bar;
	readonly track: t_track;
	readonly board: t_board;
	/* the keys that start the search for sections */
	readonly keys: readonly HTMLButtonElement[];
	readonly page: () => t_step;
	readonly say: (code: t_word) => void;
	readonly new_worker: () => Worker;
};
export type t_search =
{
	readonly tempo: () => Promise<void>;
	readonly sections: () => Promise<void>;
	/* what the last search for a tempo came to */
	readonly verdict: () => t_word;
	readonly forget: () => void;
};

function verdict_of(found: t_tempo_result | null): t_word
{
	if (!found)
		return "worker-failed";
	if (!found.ok)
		return found.code;
	if (found.sure.bpm < SURE)
		return found.sure.doubt;
	return found.sure.beat < SURE ? "offbeat" : "detected";
}

export function search_create(p: t_search_parts): t_search
{
	const h: { verdict: t_word } = { verdict: "detected" };
	const { session, track } = p;
	const is_open = (song: t_song): boolean => session.now().song === song;
	const tempo = async (song: t_song): Promise<void> =>
	{
		/* 1. asked, while the numbers fall to zero */
		p.say("detecting");
		p.timing_bar.drop();
		const found = await song_worker_tempo(p.new_worker, song);

		/* 2. another song may be open by now */
		if (!is_open(song))
			return;
		session.grab();
		if (found?.ok)
			session.set_timing(found.timing);
		else
			track.fail();
		await p.timing_bar.rise(found?.ok ? found.sure : null);
		if (!is_open(song))
			return;
		h.verdict = verdict_of(found);
		if (p.page() === "timing")
			p.say(h.verdict);
	};
	const sections = async (song: t_song): Promise<void> =>
	{
		const { timing } = session.now();

		/* 3. one search at a time */
		for (const key of p.keys)
			key.disabled = true;
		p.say("finding");
		const cuts = await song_worker_sections(p.new_worker, song, timing);

		for (const key of p.keys)
			key.disabled = false;
		/* 4. it may be another song by now, or another page */
		if (!is_open(song) || session.now().timing !== timing)
			return;
		session.grab();
		if (cuts)
		{
			session.set_cuts(cuts);
			track.blink();
			p.board.fall();
		}
		else
			track.fail();
		if (p.page() === "sections")
			p.say(cuts ? "found" : "worker-failed");
	};
	const on_song = (search: (song: t_song) => Promise<void>) =>
		async (): Promise<void> =>
		{
			const { song } = session.now();

			if (song)
				await search(song);
		};

	return {
		tempo: on_song(tempo), sections: on_song(sections),
		verdict: () => h.verdict,
		forget: () =>
		{
			h.verdict = "detected";
		},
	};
}
