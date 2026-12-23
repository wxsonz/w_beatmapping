// A chart as an .osu file (format 14), for each of osu!'s four modes.
import { curve_letter, curve_of, curve_speed } from "../curve/index.ts";
import { GAMES, MARK } from "../games/index.ts";
import
{
	timing_bar_of, timing_bar_tick, timing_bpm_at, timing_meter_at,
	timing_tick_at,
} from "../timing/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_chart, t_note, t_timing } from "../../shared/index.ts";
import
{
	files_effect_at, files_last_tick, files_line, files_name, files_num,
} from "./files_shared.ts";
import type { t_file, t_sheet } from "./files_shared.ts";

const MODES = ["osu", "taiko", "catch", "mania"];
const SAMPLE = "0:0:0:0:";

/* the chart being written, with what every line needs */
type t_ask =
{
	readonly sheet: t_sheet;
	readonly chart: t_chart;
	readonly sv: number;
	readonly ms: (tick: number) => number;
};
/* a slider needs its own speed when its length and its time do not fit */
type t_drawn = { readonly line: string; readonly speed: number };

/* osu! times a slider by the tempo at its start: over a change of tempo a
 * beat is more px, or less */
function px_a_beat(ask: t_ask, note: t_note): number
{
	const { timing, rate } = ask.sheet;
	const long = (timing_tick_at(timing, rate, note.to)
		- timing_tick_at(timing, rate, note.at)) / rate;
	const beats = (long * timing_bpm_at(timing, note.at)) / 60;

	return ask.sv * 100 * files_effect_at(ask.chart.effects, note.at).speed
		* beats / ((note.to - note.at) / BEAT_TICKS);
}

/* a stream moves sideways at will, a slider's ball always as fast: what is
 * missing sideways goes up or down, which catch does not look at */
function stream_line(ask: t_ask, note: t_note): t_drawn
{
	/* 1. fast enough for its fastest part */
	const path = note.path.filter((p, i) => i === 0
		|| p.tick > note.path[i - 1].tick);
	const usual = px_a_beat(ask, note);
	const steps = path.slice(1).map((p, i) =>
		({ dx: p.x - path[i].x, beats: (p.tick - path[i].tick) / BEAT_TICKS }));
	const most = Math.max(usual, ...steps.map((s) =>
		Math.abs(s.dx) / s.beats));
	const times = Math.min(10, most / usual), fast = usual * times;
	let y = 192;

	/* 2. each point as far as the ball gets */
	const points = steps.map(({ beats, dx }, i) =>
	{
		const dy = Math.sqrt(Math.max(0, (beats * fast) ** 2 - dx ** 2));

		y += y > 192 ? -dy : dy;
		return `${Math.round(path[i + 1].x)}:${Math.round(y)}`;
	});
	const beats = (note.to - note.at) / BEAT_TICKS / note.hits;

	return { speed: times, line:
		`L|${points.join("|")},${note.hits},${files_num(beats * fast, 4)}` };
}

function slider_line(ask: t_ask, note: t_note): t_drawn
{
	if (note.kind === "stream")
		return stream_line(ask, note);
	const beats = (note.to - note.at) / BEAT_TICKS / note.hits;
	const fit = curve_speed(
		curve_of(note).length, beats, px_a_beat(ask, note));
	const points = note.path.slice(1).map((p) =>
		`${Math.round(p.x)}:${Math.round(p.y)}`);

	return { speed: fit.times, line: `${curve_letter(note)}|${
		points.join("|")},${note.hits},${files_num(fit.length, 4)}` };
}

function roll_line(ask: t_ask, note: t_note): t_drawn
{
	const px = ((note.to - note.at) / BEAT_TICKS) * px_a_beat(ask, note);

	return { speed: 1,
		line: `L|${Math.round(256 + px)}:192,1,${files_num(px, 4)}` };
}

/* the bits of hitSound: they are the marks' own, but a drum's */
function sounds_of(chart: t_chart, note: t_note): number
{
	if (chart.game !== "taiko")
		return note.marks & (MARK.whistle | MARK.finish | MARK.clap);
	return MARK.clap * Number(note.kind === "ka")
		+ MARK.finish * Number((note.marks & MARK.big) !== 0);
}

function object_line(ask: t_ask, note: t_note): t_drawn
{
	/* 1. what every object starts with */
	const { chart, ms } = ask, at = ms(note.at), to = ms(note.to);
	const x = chart.game === "mania"
		? Math.floor(((note.lane + 0.5) * 512) / chart.keys)
		: Math.round(note.path[0]?.x ?? 256);
	const y = chart.game === "osu" ? Math.round(note.path[0]?.y ?? 192) : 192;
	const combo = chart.game === "osu" || chart.game === "catch"
		? (note.marks & MARK.combo) * 4 : 0;
	const sound = sounds_of(chart, note);
	const start = (type: number): string =>
		`${x},${y},${at},${type + combo},${sound}`;

	/* 2. and what its kind adds */
	if (note.kind === "hold")
		return { speed: 1, line: `${start(128)},${to}:${SAMPLE}` };
	if (note.kind === "spinner" || note.kind === "bananas"
		|| note.kind === "balloon")
		return { speed: 1, line: `256,192,${at},${8 + combo},${
			sound},${to},${SAMPLE}` };
	if (note.kind === "slider" || note.kind === "stream"
		|| note.kind === "roll")
	{
		const { line, speed } = note.kind === "roll"
			? roll_line(ask, note) : slider_line(ask, note);

		return { speed, line: `${start(2)},${line}` };
	}
	return { speed: 1, line: `${start(1)},${SAMPLE}` };
}

/* osu! counts a bar in whole beats: where a meter has none, every bar gets
 * a point of its own */
function red_ticks(t: t_timing, last: number): number[]
{
	const out = new Set([0, ...(t.tempos ?? []).map((one) => one.tick),
		...(t.meters ?? []).map((one) => timing_bar_tick(t, one.bar))]);

	for (let bar = 0; timing_bar_tick(t, bar) <= last; bar++)
	{
		const meter = timing_meter_at(t, bar);

		if (meter.bar === bar || (meter.num * 4) % meter.den !== 0)
			out.add(timing_bar_tick(t, bar));
	}
	return [...out].sort((a, b) => a - b);
}

/* red points for the beats, green ones for speeds and kiai */
function timing_lines(ask: t_ask, own: ReadonlyMap<number, number>,
	last: number): string[]
{
	/* 1. every tick where something changes, a fast slider's start and the
	 * next note after it too */
	const { sheet: { timing }, chart, ms } = ask;
	const red = red_ticks(timing, last), is_red = new Set(red);
	const ticks = new Set([...red, ...chart.effects.map((e) => e.tick),
		...own.keys()]);
	const lines: string[] = [];
	let speed = 1, hot = false;

	for (const tick of [...ticks].sort((a, b) => a - b))
	{
		const effect = files_effect_at(chart.effects, tick);
		const now = effect.speed * (own.get(tick) ?? 1);
		const end = `2,0,60,`;

		/* 2. a red one starts at speed 1 again */
		if (is_red.has(tick))
		{
			const meter = timing_meter_at(timing,
				Math.floor(timing_bar_of(timing, tick) + 1e-9));

			lines.push(`${ms(tick)},${
				files_num(60000 / timing_bpm_at(timing, tick), 12)},${
				Math.ceil((meter.num * 4) / meter.den)},${end}1,${
				Number(effect.is_hot)}`);
			[speed, hot] = [1, effect.is_hot];
		}
		if (now !== speed || effect.is_hot !== hot)
			lines.push(`${ms(tick)},${files_num(-100 / now, 12)},4,${end}0,${
				Number(effect.is_hot)}`);
		[speed, hot] = [now, effect.is_hot];
	}
	return lines;
}

function difficulty_lines({ chart, sv }: t_ask): string[]
{
	const rule = (id: string, other: number): string =>
		files_num(chart.rules[id] ?? GAMES[chart.game].rules
			.find((r) => r.id === id)?.usual ?? other, 1);

	return [`HPDrainRate:${rule("hp", 5)}`,
		`CircleSize:${chart.game === "mania" ? chart.keys : rule("cs", 5)}`,
		`OverallDifficulty:${rule("od", 5)}`, `ApproachRate:${rule("ar", 5)}`,
		`SliderMultiplier:${files_num(sv, 2)}`, "SliderTickRate:1"];
}

function meta_lines({ sheet: { meta }, chart }: t_ask): string[]
{
	/* the plain names are ASCII, as osu! wants them for file names */
	const plain = (text: string): string =>
		files_line(text.replace(/[^\x20-\x7e]/g, "")) || files_line(text);

	return [`Title:${plain(meta.title)}`,
		`TitleUnicode:${files_line(meta.title)}`,
		`Artist:${plain(meta.artist)}`,
		`ArtistUnicode:${files_line(meta.artist)}`,
		`Creator:${files_line(meta.creator)}`,
		`Version:${files_line(chart.name)}`, "Source:",
		`Tags:${files_line(meta.tags)}`, "BeatmapID:0", "BeatmapSetID:-1"];
}

function chart_file(sheet: t_sheet, chart: t_chart): t_file
{
	/* 1. the notes, and which of them need a speed of their own */
	const { meta, rate, timing } = sheet;
	const ask: t_ask = { sheet, chart,
		sv: chart.rules.sv ?? 1.4,
		ms: (tick) =>
			Math.round((timing_tick_at(timing, rate, tick) / rate) * 1000) };
	const drawn = chart.notes.map((note) => object_line(ask, note));
	const own = new Map<number, number>();

	drawn.forEach(({ speed }, i) =>
	{
		if (speed !== 1)
			own.set(chart.notes[i].at, speed);
		else if (own.size > 0 && !own.has(chart.notes[i].at))
			own.set(chart.notes[i].at, 1);
	});
	/* 2. all the parts */
	const preview = meta.preview < 0
		? -1 : Math.round((meta.preview / rate) * 1000);
	const text = ["osu file format v14", "", "[General]",
		`AudioFilename: ${sheet.audio}`, "AudioLeadIn: 0",
		`PreviewTime: ${preview}`, "Countdown: 0", "SampleSet: Soft",
		"StackLeniency: 0.7", `Mode: ${MODES.indexOf(chart.game)}`,
		"LetterboxInBreaks: 0", "WidescreenStoryboard: 0", "",
		"[Metadata]", ...meta_lines(ask), "", "[Difficulty]",
		...difficulty_lines(ask), "", "[Events]", "", "[TimingPoints]",
		...timing_lines(ask, own, files_last_tick([chart])), "",
		"[HitObjects]", ...drawn.map((d) => d.line), ""].join("\r\n");
	const name = files_name(`${meta.artist} - ${meta.title} (${
		meta.creator}) [${chart.name}]`);

	return { text, name: `${name}.osu` };
}

export function osu_write(sheet: t_sheet): t_file[]
{
	return sheet.charts.map((chart) => chart_file(sheet, chart));
}
