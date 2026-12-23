// memon 1.0.0: jubeat charts as JSON, every difficulty in one file.
import { games_note } from "../games/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_chart, t_note, t_timing } from "../../shared/index.ts";
import
{
	NO_META, files_float, files_in_order, files_name, files_num,
	files_retime,
} from "./files_shared.ts";
import type { t_file, t_read, t_sheet } from "./files_shared.ts";

const VERSION = "1.0.0";
/* ticks in a beat, from the usual to the finest this editor has */
const RESOLUTIONS = [240, 480, 960, 3360, 6720, BEAT_TICKS];
const LEVELS = ["BSC", "ADV", "EXT"];
/* a preview nobody said the length of, s */
const PREVIEW_S = 15;

function resolution_of(ticks: readonly number[]): number
{
	return RESOLUTIONS.find((r) => ticks.every(
		(tick) => (tick * r) % BEAT_TICKS === 0)) ?? BEAT_TICKS;
}

export function memon_write(sheet: t_sheet): t_file[]
{
	/* 1. the timing all of them share */
	const { meta, rate, timing } = sheet;
	const tempos = [{ tick: 0, bpm: timing.bpm }, ...timing.tempos ?? []];
	const grid = resolution_of(tempos.map((t) => t.tick));
	const names = new Set<string>();
	/* 2. a name for each, its own one again with a number */
	const name_of = (chart: t_chart): string =>
	{
		const base = LEVELS.find((l) =>
			chart.name.toUpperCase().startsWith(l)) ?? (chart.name || "EXT");
		let name = base;

		for (let i = 2; names.has(name); i++)
			name = `${base} ${i}`;
		names.add(name);
		return name;
	};
	const data = Object.fromEntries(sheet.charts.map((chart) =>
	{
		const resolution = resolution_of(
			chart.notes.flatMap((n) => [n.at, n.to]));
		const at = (tick: number): number => (tick * resolution) / BEAT_TICKS;

		return [name_of(chart), { level: chart.level, resolution,
			notes: chart.notes.map((n) => ({ n: n.lane, t: at(n.at),
				...n.to > n.at ? { l: at(n.to - n.at), p: Number(n.shape) || 0 }
					: {} })) }];
	}));

	return [{ name: `${files_name(meta.title)}.memon`, text: JSON.stringify({
		version: VERSION,
		metadata: { title: meta.title, artist: meta.artist, audio: sheet.audio,
			...meta.preview < 0 ? {} : { preview: { duration: PREVIEW_S,
				start: Number(files_num(meta.preview / rate, 3)) } } },
		timing: { offset: Number(files_num(timing.offset / rate)),
			resolution: grid, bpms: tempos.map((t) => ({
				beat: (t.tick * grid) / BEAT_TICKS, bpm: t.bpm })) },
		data }, null, "\t") }];
}

type t_json = Readonly<Record<string, unknown>>;

function as_object(x: unknown): t_json
{
	return typeof x === "object" && x !== null && !Array.isArray(x)
		? x as t_json : {};
}

function as_list(x: unknown): readonly unknown[]
{
	return Array.isArray(x) ? x : [];
}

/* ticks of the file's own, or a whole and a part of a beat */
function ticks_of(x: unknown, resolution: number): number
{
	const [whole, num, den] = as_list(x).map((n) => files_float(String(n)));

	return Math.round(BEAT_TICKS * (Array.isArray(x)
		? whole + num / (den || 1) : files_float(String(x)) / resolution));
}

function timing_of(x: t_json, rate: number): t_timing
{
	/* 1. in order, the first is the song's */
	const resolution = files_float(String(x.resolution), 240) || 240;
	const all = as_list(x.bpms).map(as_object).map((b) => ({
		tick: ticks_of(b.beat, resolution),
		bpm: files_float(String(b.bpm), 120) || 120 }))
		.sort((a, b) => a.tick - b.tick);
	const offset = Math.round(files_float(String(x.offset)) * rate);

	return { offset, bpm: all[0]?.bpm ?? 120,
		tempos: all.slice(1).filter((t) => t.tick > 0) };
}

function note_of(x: t_json, resolution: number): t_note | null
{
	const lane = files_float(String(x.n), -1), at = ticks_of(x.t, resolution);
	const long = x.l === undefined ? 0 : ticks_of(x.l, resolution);

	if (!Number.isInteger(lane) || lane < 0 || lane > 15 || at < 0)
		return null;
	return games_note({ kind: long > 0 ? "hold" : "tap", at, to: at + long,
		lane, shape: long > 0 ? String(files_float(String(x.p))) : "" });
}

export function memon_read(text: string, rate: number): t_read | null
{
	/* 1. is it one */
	let file: t_json = {};

	try
	{
		file = as_object(JSON.parse(text.replace(/^\ufeff/, "")));
	}
	catch
	{
		return null;
	}
	const data = as_object(file.data), meta = as_object(file.metadata);

	if (!String(file.version ?? "").startsWith("1.")
		|| Object.keys(data).length === 0)
		return null;
	/* 2. the charts, each with its own timing or the common one */
	const common = as_object(file.timing), timing = timing_of(common, rate);
	const start = as_object(meta.preview).start;
	const text_of = (x: unknown): string => typeof x === "string" ? x : "";

	return { timing, audio: text_of(meta.audio), lost: [],
		meta: { ...NO_META, title: text_of(meta.title),
			artist: text_of(meta.artist), preview: start === undefined
				? -1 : Math.round(files_float(String(start)) * rate) },
		charts: Object.entries(data).map(([name, x]) =>
		{
			const one = as_object(x);
			const resolution = files_float(String(one.resolution), 240) || 240;
			const from = one.timing === undefined ? timing
				: timing_of({ ...common, ...as_object(one.timing) }, rate);
			const notes = as_list(one.notes).map((n) =>
				note_of(as_object(n), resolution)).filter((n) => n !== null);

			return files_retime({ game: "jubeat" as const, name, keys: 16,
				level: files_float(String(one.level), 1), rules: {},
				effects: [], notes: files_in_order(notes) },
			{ from, to: timing, rate });
		}) };
}
