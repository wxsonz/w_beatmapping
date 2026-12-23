// Charts to and from the files the games' own communities use. Text in, text
// out: archives and audio are the page's.
import { GAMES } from "../games/index.ts";
import type { t_game } from "../../shared/index.ts";
import
{
	files_from_bar_1, files_name, files_retime,
} from "./files_shared.ts";
import type { t_file, t_read, t_sheet } from "./files_shared.ts";
import { ksh_read, ksh_write } from "./ksh.ts";
import { memon_read, memon_write } from "./memon.ts";
import { osu_read } from "./osu_read.ts";
import { osu_write } from "./osu_write.ts";
import { simai_read, simai_write } from "./simai.ts";
import { tja_read } from "./tja_read.ts";
import { tja_write } from "./tja_write.ts";
import { tkc_write } from "./tkc_write.ts";

export { NO_META, files_name, files_retime } from "./files_shared.ts";
export type { t_file, t_read, t_sheet } from "./files_shared.ts";

export type t_format =
{
	readonly id: string;
	/* what it is called, and what the download ends in */
	readonly label: string;
	readonly ext: string;
	readonly tip: string;
	readonly games: readonly t_game[];
	/* what the audio has to be called: its own name when null */
	readonly audio: string | null;
	readonly write: (sheet: t_sheet) => t_file[];
	/* what charts of it cannot say, in words */
	readonly has: { readonly speed: boolean; readonly hot: boolean;
		readonly meter: boolean };
};

/* the two drum games have the same notes: a chart goes into either's file */
function as_game(game: t_game, write: t_format["write"]): t_format["write"]
{
	const rules = Object.fromEntries(
		GAMES[game].rules.map((r) => [r.id, r.usual]));

	return (sheet) => write({ ...sheet, charts: sheet.charts.map((c) =>
		c.game === "taiko" || c.game === "tja"
			? { ...c, game, rules: { ...rules, ...c.rules } } : c) });
}

export const FORMATS: readonly t_format[] = [
	{ id: "osz", label: "osu!", ext: ".osz", audio: null,
		tip: "opens in osu! with a double click",
		games: ["osu", "taiko", "catch", "mania", "tja"],
		write: as_game("taiko", osu_write),
		has: { speed: true, hot: true, meter: true } },
	{ id: "tja", label: "TJA", ext: ".zip", audio: null,
		tip: "a .tja and the song, for taiko simulators",
		games: ["tja", "taiko"], write: as_game("tja", tja_write),
		has: { speed: true, hot: true, meter: true } },
	{ id: "tkc", label: "A Drum Game", ext: ".zip", audio: null,
		tip: "a .tkc for each difficulty and the song",
		games: ["tja", "taiko"], write: tkc_write,
		has: { speed: true, hot: true, meter: true } },
	{ id: "memon", label: "memon", ext: ".zip", audio: null,
		tip: "a .memon with every difficulty and the song",
		games: ["jubeat"], write: memon_write,
		has: { speed: false, hot: false, meter: false } },
	{ id: "simai", label: "simai", ext: ".zip", audio: "track",
		tip: "a maidata.txt with every difficulty and the song",
		games: ["maimai"], write: simai_write,
		has: { speed: true, hot: false, meter: false } },
	{ id: "ksh", label: "K-Shoot MANIA", ext: ".zip", audio: null,
		tip: "a .ksh for each difficulty and the song",
		games: ["sdvx"], write: ksh_write,
		has: { speed: false, hot: false, meter: true } },
];

/* what a format would leave out of these charts, in words */
export function files_lost(format: t_format, sheet: t_sheet): string[]
{
	const { has } = format, { charts, timing } = sheet;
	const some = (is: (e: { speed: number; is_hot: boolean }) => boolean)
		: boolean => charts.some((c) => c.effects.some(is));
	const lost: string[] = [];

	/* 1. what the format has no word for */
	if (!has.speed && some((e) => e.speed !== 1))
		lost.push("speed changes");
	if (!has.hot && some((e) => e.is_hot))
		lost.push("kiai and go-go");
	if (!has.meter && timing.meters && timing.meters.length > 0)
		lost.push("meters (the notes keep their time)");
	/* 2. what only a drum of its own has */
	if (format.id === "osz" && charts.some((c) =>
		c.notes.some((n) => n.kind === "balloon")))
		lost.push("the hits of a balloon: osu! works them out itself");
	if (format.id !== "tja" && charts.some((c) => c.branches?.length))
		lost.push("the ways of a branch, but the one that is shown");
	return lost;
}

const READERS: readonly [RegExp, (text: string, rate: number) =>
	t_read | null][] = [[/\.osu$/i, osu_read], [/\.tja$/i, tja_read],
	[/\.(memon|json)$/i, memon_read], [/\.txt$/i, simai_read],
	[/\.ksh$/i, ksh_read]];

export function files_is_chart(name: string): boolean
{
	return READERS.some(([like]) => like.test(name));
}

/* every chart in these files, on the timing of the first; null when there is
 * none that can be read */
export function files_read(
	files: readonly t_file[], rate: number): t_read | null
{
	/* 1. each by its reader, bar 1 before its first note */
	const reads = files.map(({ name, text }) =>
	{
		const read = READERS.find(([like]) => like.test(name))?.[1](text, rate);

		return read && files_from_bar_1(read, rate);
	}).filter((r) => r !== null && r !== undefined);
	const first = reads[0];

	/* 2. together */
	return first ? { ...first, lost: [...new Set(reads.flatMap((r) => r.lost))],
		charts: reads.flatMap((r) => r.charts.map((c) => files_retime(c,
			{ from: r.timing, to: first.timing, rate }))) } : null;
}

/* the name a download gets */
export function files_title(sheet: t_sheet): string
{
	return files_name([sheet.meta.artist, sheet.meta.title]
		.filter((x) => x !== "").join(" - "));
}
