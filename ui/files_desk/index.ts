// Everything that comes in: songs, charts, whole archives, work saved before.
// And what is kept by itself while somebody works.
import { NO_META, files_is_chart, files_read, files_retime }
	from "../../core/files/index.ts";
import type { t_read } from "../../core/files/index.ts";
import { GAMES } from "../../core/games/index.ts";
import { project_pack, project_unpack } from "../../core/project/index.ts";
import { tags_read } from "../../core/tags/index.ts";
import { zip_read } from "../../core/zip/index.ts";
import type { t_chart } from "../../shared/index.ts";
import { session_work } from "../session/index.ts";
import type { t_session_owner, t_work } from "../session/index.ts";
import type { t_shelf } from "../shelf/index.ts";
import { song_file_read } from "../song_file/index.ts";
import type { t_song_file } from "../song_file/index.ts";
import type { t_word } from "../words/index.ts";

export { files_out_create } from "./files_out.ts";
export type { t_files_out, t_folder } from "./files_out.ts";

/* what the archive of the work calls it */
export const WORK_NAME = "work.json";
/* the work is saved this long after the last change */
const SAVE_MS = 700;
const ARCHIVES = /\.(osz|zip|wod)$/i;
const AUDIO = /\.(ogg|oga|opus|mp3|wav|flac|m4a|aac|webm)$/i;

export type t_opened = Extract<t_song_file, { ok: true }>;
export type t_files_calls =
{
	readonly session: t_session_owner;
	readonly shelf: t_shelf;
	readonly say: (code: t_word) => void;
	/* things to know that are not in the words */
	readonly tell: (text: string) => void;
	/* a song is open; `is_new`: nothing is known about it yet */
	readonly opened: (song: t_opened, work: t_work, is_new: boolean) => void;
	/* charts came to the open song */
	readonly added: () => void;
	readonly now_ms: () => number;
	/* SHA-256 in hex; "" where the browser has none */
	readonly sha: (bytes: ArrayBuffer) => Promise<string>;
	readonly new_id: () => string;
	/* the work was saved, or could not be */
	readonly saved: (is_ok: boolean) => void;
};
export type t_files_desk =
{
	readonly open: (files: readonly File[]) => Promise<void>;
	readonly open_saved: (id: string) => Promise<void>;
	/* the session changed: it is saved in a moment */
	readonly changed: () => void;
	readonly save: () => Promise<void>;
	/* nothing would be lost if the page closed now */
	readonly is_safe: () => boolean;
	/* the song's file, and its SHA-256 */
	readonly song: () => { readonly file: File; readonly sha: string } | null;
};

type t_held =
{
	song: { file: File; sha: string } | null;
	/* charts that wait for their song */
	waiting: { name: string; text: string }[];
	saved: t_work | null;
	timer: ReturnType<typeof setTimeout> | undefined;
	is_failed: boolean;
};

/* files out of their archives; the names lose their folders */
async function unpack(files: readonly File[]): Promise<File[]>
{
	const all = await Promise.all(files.map(async (file) =>
	{
		if (!ARCHIVES.test(file.name))
			return [file];
		const inside = await zip_read(new Uint8Array(await file.arrayBuffer()));

		return (inside ?? []).map(({ name, bytes }) =>
			new File([bytes.slice()], name.split("/").pop() ?? name));
	}));

	return all.flat();
}

/* text in the one or the other way old charts were saved in */
async function text_of(file: File): Promise<string>
{
	const bytes = await file.arrayBuffer();

	try
	{
		return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
	}
	catch
	{
		return new TextDecoder("shift_jis").decode(bytes);
	}
}

/* "osu!mania, TJA": what the list says of it */
function says_of(work: t_work): string
{
	const notes = work.charts.reduce((n, c) => n + c.notes.length, 0);
	const games = [...new Set(work.charts.map((c) => GAMES[c.game].name))];

	const many = notes === 1 ? "1 note" : `${notes} notes`;

	return [...games, ...notes > 0 ? [many] : []].join(", ");
}

function work_of(read: t_read, song: File, new_id: () => string): t_work
{
	const work = session_work(song.name.replace(/\.[^.]+$/, ""));

	/* a chart that is there goes straight to its notes: nobody is asked how
	 * to cut the song, it is 8 bars until somebody cuts it */
	return { ...work, timing: read.timing, at: read.charts.length > 0 ? 0 : -1,
		cutting: read.charts.length > 0
			? { ...work.cutting, own: null, is_said: true } : work.cutting,
		meta: read.meta.title ? { ...NO_META, ...read.meta } : work.meta,
		charts: read.charts.map((c): t_chart => ({ ...c, id: new_id() })) };
}

export function files_desk_create(calls: t_files_calls): t_files_desk
{
	const h: t_held = { song: null, waiting: [], saved: null,
		timer: undefined, is_failed: false };
	const { session, shelf, say } = calls;

	/* 1. saved: the work, never the song again */
	const work_now = (): t_work =>
	{
		const { meta, timing, cutting, charts, at } = session.now();

		return { meta, timing, cutting, charts, at };
	};
	const save = async (): Promise<void> =>
	{
		clearTimeout(h.timer);
		const { song } = session.now(), work = work_now();

		if (!song || !h.song)
			return;
		const is_ok = await shelf.save({ id: h.song.sha, name:
			[work.meta.artist, work.meta.title].filter((x) => x).join(" - ")
				|| song.name, saved_ms: calls.now_ms(), says: says_of(work),
		work: project_pack(work) });

		if (is_ok)
			h.saved = work;
		if (!is_ok && !h.is_failed)
			say("not-saved");
		h.is_failed = !is_ok;
		calls.saved(is_ok);
	};
	/* 2. a song, with the work that came along or was done before */
	const open_song = async (file: File,
		given: ((rate: number) => t_work | null) | null): Promise<void> =>
	{
		say("reading");
		const read = await song_file_read(file);

		if (!read.ok)
		{
			say(read.code);
			return;
		}
		await save();
		const bytes = await file.arrayBuffer(), sha = await calls.sha(bytes)
			|| `${file.name} ${file.size}`;
		const before = given ? null
			: (await shelf.list()).find((one) => one.id === sha);
		const work = given?.(read.song.rate)
			?? (before ? project_unpack(before.work) : null);

		h.song = { file, sha };
		h.waiting = [];
		const fresh = session_work(file.name.replace(/\.[^.]+$/, ""));
		const { title, artist } = tags_read(new Uint8Array(bytes));

		/* new: named as its file says, else as the file is */
		calls.opened(read, work ?? { ...fresh, meta: { ...fresh.meta, artist,
			title: title || fresh.meta.title } }, !work);
		h.saved = work_now();
		/* it is only kept once it can be found again: with its work */
		if (await shelf.keep(sha, file))
			await save();
	};
	/* 3. charts to the song that is open, on its timing */
	const add = (texts: t_held["waiting"]): void =>
	{
		const { song, charts, timing } = session.now();
		const read = song && files_read(texts, song.rate);

		if (!song || !read)
		{
			say("chart-broken");
			return;
		}
		const is_first = charts.every((c) => c.notes.length === 0);

		session.grab();
		if (is_first)
		{
			session.set_timing({ tempos: undefined, meters: undefined,
				...read.timing });
			if (read.meta.title)
				session.set_meta(read.meta);
		}
		session.add_charts(read.charts.map((c) => ({ ...files_retime(c,
			{ from: read.timing, to: is_first ? read.timing : timing,
				rate: song.rate }), id: calls.new_id() })));
		calls.added();
		tell_lost(read, `${read.charts.length} difficulties added`);
	};
	const tell_lost = (read: t_read, what: string): void =>
		calls.tell(read.lost.length > 0
			? `${what}; left out: ${read.lost.join(", ")}` : what);

	return {
		open: async (dropped) =>
		{
			/* 1. what is in there */
			const files = await unpack(dropped);
			const work = files.find((f) => f.name === WORK_NAME);
			const charts = files.filter((f) => f !== work
				&& files_is_chart(f.name));
			const texts = await Promise.all(charts.map(async (f) =>
				({ name: f.name, text: await text_of(f) })));
			const named = files_read([...texts, ...h.waiting], 48000)?.audio
				.toLowerCase();
			const songs = files.filter((f) => AUDIO.test(f.name)
				|| f.type.startsWith("audio/"));
			const song = songs.find((f) => f.name.toLowerCase() === named)
				?? songs.sort((a, b) => b.size - a.size)[0];
			const packed = work ? project_unpack(await text_of(work)) : null;

			/* 2. a song, with what is known of it */
			const all = [...texts, ...h.waiting];

			if (song && packed)
				await open_song(song, () => packed);
			else if (song && all.length > 0)
				await open_song(song, (rate) =>
				{
					const read = files_read(all, rate);

					if (read)
						tell_lost(read, `${read.charts.length} difficulties`);
					return read && work_of(read, song, calls.new_id);
				});
			else if (song)
				await open_song(song, null);
			/* 3. charts alone, or nothing of ours; the browser may still know
			 * a song by a name that this page does not */
			else if (texts.length > 0 && session.now().song)
				add(texts);
			else if (texts.length > 0)
			{
				h.waiting = files_read(texts, 48000) ? texts : [];
				say(h.waiting.length > 0 ? "chart-first" : "chart-broken");
			}
			else
				say("not-ours");
		},
		open_saved: async (id) =>
		{
			const one = (await shelf.list()).find((s) => s.id === id);
			const file = await shelf.song(id);

			if (!one || !file)
				say("gone");
			else
				await open_song(file, () => project_unpack(one.work));
		},
		changed: () =>
		{
			clearTimeout(h.timer);
			if (h.song)
				h.timer = setTimeout(() => void save(), SAVE_MS);
		},
		save,
		is_safe: () =>
		{
			const now = work_now(), was = h.saved;

			return !session.now().song || (!h.is_failed && was !== null
				&& was.charts === now.charts && was.timing === now.timing
				&& was.meta === now.meta && was.cutting === now.cutting);
		},
		song: () => h.song,
	};
}
