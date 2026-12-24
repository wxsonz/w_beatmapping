// The two searches, for the tempo and for the sections: each asked of a
// worker, shown while it runs, and thrown away when the song is another one
// by then.
import
{
	sections_bars, sections_letters, sections_roles,
} from "../../core/sections/index.ts";
import type { t_heard, t_role } from "../../core/sections/index.ts";
import { SURE } from "../../shared/index.ts";
import type { t_song, t_tempo_result, t_timing } from "../../shared/index.ts";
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
	/* which bars are alike is known now */
	readonly heard: () => void;
	readonly new_worker: () => Worker;
};
export type t_search =
{
	readonly tempo: () => Promise<void>;
	readonly sections: () => Promise<void>;
	/* which bars are alike is found out, unless it is known; and a letter for
	 * each section by it, "" for one that never comes back */
	readonly listen: () => Promise<void>;
	readonly letters: () => string[];
	/* what part of the song's form each section is: as somebody said, else as
	 * it sounds; "" while nobody knows */
	readonly roles: () => (t_role | "")[];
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
	if (found.sure.beat < SURE)
		return "offbeat";
	return found.sure.bar < SURE ? "bar" : "detected";
}

/* what was heard, and in what; empty when it could not be */
type t_heard_in = { readonly song: t_song; readonly timing: t_timing;
	readonly found: t_heard };
const NOTHING: t_heard = { alike: [], sound: [] };

export function search_create(p: t_search_parts): t_search
{
	const h: { verdict: t_word; is_busy: boolean; heard: t_heard_in | null } =
		{ verdict: "detected", is_busy: false, heard: null };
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
		const found = await song_worker_sections(p.new_worker, song, timing);
		const cuts = found?.cuts;

		for (const key of p.keys)
			key.disabled = false;
		/* 4. it may be another song by now, or another page */
		if (!is_open(song) || session.now().timing !== timing)
			return;
		h.heard = { song, timing, found: found ?? NOTHING };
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
	const is_heard = (): boolean => h.heard?.song === session.now().song
		&& h.heard?.timing === session.now().timing;
	const now_heard = (): t_heard =>
		(is_heard() ? h.heard?.found : null) ?? NOTHING;
	const bars_now = (): number =>
	{
		const { song, timing } = session.now();

		return song ? sections_bars(timing, song.rate, song.mono.length) : 1;
	};
	const listen = async (song: t_song): Promise<void> =>
	{
		/* 5. once for a song and its timing, and one at a time: when it is
		 * another by then, again */
		if (h.is_busy || is_heard())
			return;
		const { timing } = session.now();

		h.is_busy = true;
		const found = await song_worker_sections(p.new_worker, song, timing);

		h.is_busy = false;
		if (!is_heard())
			h.heard = { song, timing, found: found ?? NOTHING };
		p.heard();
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
		listen: on_song(listen),
		letters: () => sections_letters(
			now_heard().alike, session.now().cuts, bars_now()),
		roles: () =>
		{
			const { cuts, cutting: { names } } = session.now();
			const roles = sections_roles(now_heard(), cuts, bars_now());

			return cuts.map((bar, i) => names?.[bar] ?? roles[i] ?? "");
		},
		verdict: () => h.verdict,
		forget: () =>
		{
			h.verdict = "detected";
		},
	};
}
