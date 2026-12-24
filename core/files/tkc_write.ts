// A chart for the drum game this editor was made beside: its .tkc, version 1.
import { MARK } from "../games/index.ts";
import
{
	timing_bar_of, timing_bar_tick, timing_meter_at,
} from "../timing/index.ts";
import type { t_chart, t_note, t_timing } from "../../shared/index.ts";
import
{
	WHOLE, files_line, files_name, files_num,
} from "./files_shared.ts";
import type { t_file, t_sheet } from "./files_shared.ts";
import { tja_course } from "./tja_write.ts";

const DEN_MOST = 192;
/* a place this near to a part of a beat is on it: ticks are rounded */
const ON_IT = 0.75;
const KINDS: Record<string, string> = { Easy: "easy", Normal: "normal",
	Hard: "hard", Oni: "oni", Edit: "ura" };

/* BAR:BEAT+NUM/DEN, a beat being one of the bar's own meter */
function place(t: t_timing, tick: number): string
{
	const bar = Math.floor(timing_bar_of(t, tick) + 1e-9);
	const beat = WHOLE / timing_meter_at(t, bar).den;
	const in_bar = tick - timing_bar_tick(t, bar);
	const whole = Math.floor(in_bar / beat), rest = in_bar - whole * beat;
	let num = 0, den = 1, off = rest;

	/* 1. the first part of a beat it is on; else the nearest one there is */
	for (let d = 1; d <= DEN_MOST && off > ON_IT; d++)
	{
		const n = Math.min(d - 1, Math.round((rest / beat) * d));
		const far = Math.abs(rest - (n / d) * beat);

		if (far < off)
			[num, den, off] = [n, d, far];
	}
	/* 2. bars from 1, beats from 0 */
	return `${bar + 1}:${whole}${num > 0 ? `+${num}/${den}` : ""}`;
}

function note_line(t: t_timing, note: t_note): string
{
	const is_big = (note.marks & MARK.big) !== 0, at = place(t, note.at);

	if (note.kind === "balloon")
		return `${at} balloon ${Math.max(1, note.hits)} to ${
			place(t, note.to)}`;
	if (note.kind === "roll")
		return `${at} ${is_big ? "ROLL" : "roll"} to ${place(t, note.to)}`;
	const letter = note.kind === "ka" ? "k" : "d";

	return `${at} ${is_big ? letter.toUpperCase() : letter}`;
}

function map_lines(t: t_timing, chart: t_chart): string[]
{
	/* 1. tempos and meters */
	const lines = [`tempo 1:0 ${files_num(t.bpm)}`,
		...(t.tempos ?? []).map((one) =>
			`tempo ${place(t, one.tick)} ${files_num(one.bpm)}`),
		...(t.meters ?? []).map((one) =>
			`meter ${one.bar + 1} ${one.num}/${one.den}`)];
	let speed = 1, hot_from = -1;
	const last = chart.notes.reduce((m, n) => Math.max(m, n.to), 0);

	/* 2. speeds, and go-go as stretches */
	for (const e of chart.effects)
	{
		if (e.speed !== speed)
			lines.push(`scroll ${place(t, e.tick)} ${files_num(e.speed)}`);
		if (e.is_hot && hot_from < 0)
			hot_from = e.tick;
		else if (!e.is_hot && hot_from >= 0)
		{
			lines.push(`gogo ${place(t, hot_from)} - ${place(t, e.tick)}`);
			hot_from = -1;
		}
		speed = e.speed;
	}
	if (hot_from >= 0)
		lines.push(`gogo ${place(t, hot_from)} - ${place(t,
			timing_bar_tick(t, Math.ceil(timing_bar_of(t,
				Math.max(last, hot_from) + 1))))}`);
	return lines;
}

/* text the format reads as one value */
function quoted(text: string): string
{
	return `"${files_line(text).replace(/"/g, "'")}"`;
}

export function tkc_write(sheet: t_sheet): t_file[]
{
	const { meta, timing, rate } = sheet;

	return sheet.charts.map((chart) =>
	{
		/* 1. the head, the map, the notes */
		const lines = ["taiko-chart 1", `id: ${chart.id}`,
			`title: ${quoted(meta.title || "untitled")}`,
			...meta.artist ? [`artist: ${quoted(meta.artist)}`] : [],
			`audio: ${quoted(sheet.audio)}`, `audio-sha256: ${sheet.sha}`,
			`rate: ${rate}`, `offset: ${timing.offset}`,
			...meta.preview < 0 ? [] : [`preview: ${meta.preview}`],
			`name: ${quoted(chart.name || "Oni")}`,
			`kind: ${KINDS[tja_course(chart.name)]}`,
			`level: ${Math.max(1, Math.min(20, Math.round(chart.level)))}`,
			...meta.creator ? [`creator: ${quoted(meta.creator)}`] : [],
			"source: made w_beatmapping", "", ...map_lines(timing, chart), "",
			"notes", ...chart.notes.map((n) => note_line(timing, n)), ""];

		/* 2. one file for each difficulty */
		return { text: lines.join("\n"),
			name: `${files_name(`${meta.title} [${chart.name}]`)}.tkc` };
	});
}
