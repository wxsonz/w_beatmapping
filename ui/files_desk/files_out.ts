// Everything that goes out: which charts into which file, downloads, and
// folders that are kept up to date while somebody works.
import { FORMATS, files_lost, files_name, files_title }
	from "../../core/files/index.ts";
import type { t_file, t_format, t_sheet } from "../../core/files/index.ts";
import { project_pack } from "../../core/project/index.ts";
import { zip_write } from "../../core/zip/index.ts";
import { charts_bar_name } from "../charts_bar/index.ts";
import type { t_card } from "../out/index.ts";
import type { t_session_owner } from "../session/index.ts";
import { WORK_NAME } from "./index.ts";

const WORK_CARD = "wod";
/* what every player of these files can surely play */
const COMMON = /\.(mp3|ogg)$/i;

/* the part of a folder's handle this needs (File System Access) */
type t_writable = { readonly write: (data: string | Blob) => Promise<void>;
	readonly close: () => Promise<void> };
export type t_folder =
{
	readonly name: string;
	readonly getDirectoryHandle: (name: string,
		o: { create: boolean }) => Promise<t_folder>;
	readonly getFileHandle: (name: string, o: { create: boolean }) =>
		Promise<{ readonly createWritable: () => Promise<t_writable> }>;
};
export type t_out_parts =
{
	readonly session: t_session_owner;
	readonly song: () => { readonly file: File; readonly sha: string } | null;
	readonly give: (name: string, bytes: Uint8Array) => void;
	/* asks for a folder; null when nobody chose one */
	readonly pick_folder: () => Promise<t_folder | null>;
	readonly tell: (text: string) => void;
	readonly failed: () => void;
	readonly changed: () => void;
};
export type t_files_out =
{
	readonly cards: () => t_card[];
	readonly toggle: (chart: string, is_in: boolean) => void;
	readonly download: (card: string) => Promise<void>;
	readonly to_folder: (card: string) => Promise<void>;
	/* the folders written before, again with the work as it is now */
	readonly refresh: () => Promise<void>;
	/* another song is open: those folders are not its */
	readonly forget: () => void;
};

type t_kept = { readonly format: t_format; readonly folder: t_folder };

export function files_out_create(p: t_out_parts): t_files_out
{
	const h: { out: Set<string>; kept: Map<string, t_kept> } =
		{ out: new Set(), kept: new Map() };
	const charts_of = (f: t_format): t_sheet["charts"] =>
		p.session.now().charts.filter((c) => f.games.includes(c.game));
	/* 1. the chosen charts as the writers want them */
	const sheet_of = (f: t_format): t_sheet | null =>
	{
		const { song, meta, timing } = p.session.now(), own = p.song();
		const end = own?.file.name.match(/\.[^.]+$/)?.[0] ?? "";

		return song && own && { meta, timing, rate: song.rate,
			length: song.mono.length, sha: own.sha,
			audio: f.audio ? `${f.audio}${end}` : files_name(
				own.file.name.slice(0, own.file.name.length - end.length))
				+ end,
			charts: charts_of(f).filter((c) => !h.out.has(c.id)) };
	};
	const hint_of = (f: t_format, { audio }: t_sheet): string =>
		COMMON.test(audio) || f.id === "tkc" ? ""
			: `not every player knows ${audio.match(/\.[^.]+$/)?.[0]
				?? "this"} songs: .mp3 and .ogg are safe`;
	const tip_of = (f: t_format): string =>
	{
		const kept = h.kept.get(f.id);

		return kept
			? `kept up to date in the folder ${kept.folder.name}` : f.tip;
	};
	/* 2. into a folder: the charts, and the song once */
	const write_to = async (folder: t_folder, files: readonly t_file[],
		song: { name: string; file: File } | null): Promise<void> =>
	{
		const put = async (name: string, data: string | Blob): Promise<void> =>
		{
			const file = await (await folder.getFileHandle(name,
				{ create: true })).createWritable();

			await file.write(data);
			await file.close();
		};

		for (const { name, text } of files)
			await put(name, text);
		if (song)
			await put(song.name, song.file);
	};

	return {
		cards: () => [...FORMATS.flatMap((f): t_card[] =>
		{
			const sheet = sheet_of(f), charts = charts_of(f);

			return !sheet || charts.length === 0 ? [] : [{ id: f.id,
				label: f.label, lost: files_lost(f, sheet),
				hint: hint_of(f, sheet), tip: tip_of(f),
				charts: charts.map((c) => ({ id: c.id, count: c.notes.length,
					name: charts_bar_name(c), is_in: !h.out.has(c.id) })) }];
		}), { id: WORK_CARD, label: "w_beatmapping", charts: [], lost: [],
			hint: "",
			tip: "the whole work with the song, to go on with on another"
				+ " computer: drop it here" }],
		toggle: (chart, is_in) =>
		{
			if (is_in)
				h.out.delete(chart);
			else
				h.out.add(chart);
			p.changed();
		},
		download: async (card) =>
		{
			/* 1. the work itself, or a format */
			const own = p.song(), format = FORMATS.find((f) => f.id === card);
			const sheet = sheet_of(format ?? FORMATS[0]);
			const utf8 = new TextEncoder();

			if (!own || !sheet)
				return;
			const texts = format ? format.write(sheet)
				: [{ name: WORK_NAME, text: project_pack(p.session.now()) }];
			/* 2. with the song, as one file */
			const name = `${files_title(sheet) || "song"}${
				format && format.ext === ".zip" ? ` (${format.label})` : ""}${
				format ? format.ext : ".wod"}`;

			p.give(name, zip_write([...texts.map((f) =>
				({ name: f.name, bytes: utf8.encode(f.text) })),
			{ name: format ? sheet.audio : own.file.name,
				bytes: new Uint8Array(await own.file.arrayBuffer()) }]));
			p.tell(`${name} is in your downloads`);
		},
		to_folder: async (card) =>
		{
			/* 1. where to: a folder of its own in there */
			const format = FORMATS.find((f) => f.id === card);
			const sheet = sheet_of(format ?? FORMATS[0]), own = p.song();
			const inside = own && await p.pick_folder();

			if (!inside || !sheet || !own)
				return;
			try
			{
				const folder = await inside.getDirectoryHandle(
					files_title(sheet) || "song", { create: true });

				await write_to(folder, format ? format.write(sheet)
					: [{ name: WORK_NAME,
						text: project_pack(p.session.now()) }],
				{ name: format ? sheet.audio : own.file.name,
					file: own.file });
				/* 2. from now on it goes along with the work */
				if (format)
					h.kept.set(format.id, { format, folder });
				p.tell(`written into ${inside.name}/${folder.name}${
					format ? ", and again after every change" : ""}`);
				p.changed();
			}
			catch
			{
				p.failed();
			}
		},
		forget: () =>
		{
			h.kept.clear();
			h.out.clear();
		},
		refresh: async () =>
		{
			for (const [id, { format, folder }] of h.kept)
			{
				const sheet = sheet_of(format);

				try
				{
					if (sheet && sheet.charts.length > 0)
						await write_to(folder, format.write(sheet), null);
				}
				catch
				{
					h.kept.delete(id);
					p.failed();
					p.changed();
				}
			}
		},
	};
}
