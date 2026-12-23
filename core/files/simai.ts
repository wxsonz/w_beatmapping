// simai's maidata.txt: maimai charts as text, a comma for each step of time.
import { MARK, games_lane_name, games_note, MAIMAI } from "../games/index.ts";
import
{
	timing_bar_tick, timing_bpm_at, timing_tick_at, timing_tick_of,
} from "../timing/index.ts";
import { ways_parse, ways_wait } from "../ways/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type
{
	t_chart, t_effect, t_note, t_tempo, t_timing,
} from "../../shared/index.ts";
import
{
	NO_META, WHOLE, files_effects, files_float, files_gcd, files_in_order,
	files_line, files_num,
} from "./files_shared.ts";
import type { t_file, t_read, t_sheet } from "./files_shared.ts";

const LEVELS = ["EASY", "BASIC", "ADVANCED", "EXPERT", "MASTER",
	"Re:MASTER", "ORIGINAL"];
/* steps in a whole note, at most */
const DIV_MOST = 768;
/* from here on a level has a plus */
const PLUS = 0.6;

/* a length as a part of a whole note; in seconds when the tempo changes in
 * it, since simai goes by the tempo at its start */
function length_of(sheet: t_sheet, from: number, to: number): string
{
	const { timing, rate } = sheet;
	const by = files_gcd(to - from, WHOLE);
	const is_even = !timing.tempos?.some((t) => t.tick > from && t.tick < to);

	return is_even ? `${WHOLE / by}:${(to - from) / by}`
		: files_num((timing_tick_at(timing, rate, to)
			- timing_tick_at(timing, rate, from)) / rate, 4);
}

function slide_text(sheet: t_sheet, note: t_note): string
{
	const start = note.at + ways_wait(note);
	const long = length_of(sheet, start, note.to);
	const beat_s = 60 / timing_bpm_at(sheet.timing, note.at);

	if (ways_wait(note) === BEAT_TICKS && long.includes(":"))
		return `${note.shape}[${long}]`;
	/* 1. a wait of its own is written in seconds */
	const { timing, rate } = sheet;
	const secs = (from: number, to: number): string => files_num(
		(timing_tick_at(timing, rate, to) - timing_tick_at(timing, rate, from))
			/ rate, 5);

	return beat_s > 0 ? `${note.shape}[${secs(note.at, start)}##${
		secs(start, note.to)}]` : "";
}

function note_text(sheet: t_sheet, note: t_note): string
{
	/* 1. where, and its switches */
	const is_touch = note.lane >= MAIMAI.b;
	const name = is_touch
		? games_lane_name("maimai", note.lane, 0).replace("touch ", "")
		: String(note.lane + 1);
	const on = (bit: number, letter: string): string =>
		(note.marks & bit) !== 0 ? letter : "";
	const marks = is_touch ? on(MARK.firework, "f")
		: on(MARK.brk, "b") + on(MARK.ex, "x");

	/* 2. and how long */
	if (note.kind === "slide")
		return name + marks + slide_text(sheet, note);
	if (note.to === note.at)
		return name + marks;
	const long = length_of(sheet, note.at, note.to);

	return `${name}h${marks}[${long.includes(":") ? "" : "#"}${long}]`;
}

/* what is hit at one time; stars from one button are written as one */
function cell_text(sheet: t_sheet, notes: readonly t_note[]): string
{
	const stars = new Map<number, string>(), out: string[] = [];

	for (const note of notes)
	{
		const star = stars.get(note.lane);

		if (note.kind !== "slide")
			out.push(note_text(sheet, note));
		else
			stars.set(note.lane, star === undefined ? note_text(sheet, note)
				: `${star}*${slide_text(sheet, note)}`);
	}
	return [...out, ...stars.values()].join("/");
}

function chart_text(sheet: t_sheet, chart: t_chart): string
{
	/* 1. what is at each tick */
	const { timing } = sheet, cells = new Map<number, t_note[]>();
	const tempos = new Map((timing.tempos ?? []).map((t) => [t.tick, t.bpm]));
	const lines = [`(${files_num(timing.bpm)})`];
	const speeds = new Map(chart.effects.map((e) => [e.tick, e.speed]));

	for (const note of chart.notes)
		cells.set(note.at, [...cells.get(note.at) ?? [], note]);
	const ticks = [...cells.keys(), ...tempos.keys(), ...speeds.keys()]
		.sort((a, b) => a - b);
	const last = ticks[ticks.length - 1] ?? 0;

	/* 2. a line for each bar, on the coarsest grid that has it all */
	for (let bar = 0; timing_bar_tick(timing, bar) <= last; bar++)
	{
		const start = timing_bar_tick(timing, bar);
		const long = timing_bar_tick(timing, bar + 1) - start;
		const mine = ticks.filter((t) => t >= start && t < start + long);
		const step = Math.max(WHOLE / DIV_MOST, mine.reduce(
			(g, t) => files_gcd(g, t - start), files_gcd(long, WHOLE)));
		const texts = new Array<string>(Math.round(long / step)).fill("");

		for (const tick of new Set(mine))
		{
			const bpm = tempos.get(tick), speed = speeds.get(tick);

			texts[Math.round((tick - start) / step)]
				+= [bpm && `(${files_num(bpm)}){${WHOLE / step}}`,
					speed && `<HS*${files_num(speed)}>`,
					cell_text(sheet, cells.get(tick) ?? [])]
					.filter((t) => t).join("");
		}
		lines.push(`{${WHOLE / step}}${texts.join(",")},`);
	}
	return [...lines, "E"].join("\n");
}

function level_text(level: number): string
{
	return `${Math.floor(level)}${level % 1 >= PLUS - 1e-9 ? "+" : ""}`;
}

export function simai_write(sheet: t_sheet): t_file[]
{
	/* 1. a number for each difficulty: its name's, else a free one */
	const { meta, timing, rate } = sheet, taken = new Set<number>();
	const parts = sheet.charts.map((chart) =>
	{
		const own = LEVELS.findIndex((l) =>
			l.toLowerCase() === chart.name.toLowerCase()) + 1;
		const n = own > 0 && !taken.has(own) ? own
			: [5, 4, 3, 2, 6, 7, 1].find((k) => !taken.has(k)) ?? 7;

		taken.add(n);
		return `&lv_${n}=${level_text(chart.level)}\n&inote_${n}=${
			chart_text(sheet, chart)}\n`;
	});

	return [{ name: "maidata.txt", text: [`&title=${files_line(meta.title)}`,
		`&artist=${files_line(meta.artist)}`,
		`&des=${files_line(meta.creator)}`,
		`&first=${files_num(timing.offset / rate)}`, "", ...parts]
		.join("\n") }];
}

/* reading: a length is in ticks, or in seconds when the file says so */
type t_long = { readonly ticks: number; readonly secs: number };
type t_span = { readonly wait: t_long | null; readonly long: t_long };

/* "8:3", "2" (seconds), either with "160#" before it */
function long_of(text: string, bpm: number): t_long
{
	const [, own, rest] = /^(?:([\d.]*)#)?(.*)$/.exec(text) ?? [];
	const [div, count] = rest.split(":").map((n) => files_float(n));

	if (!rest.includes(":"))
		return { ticks: 0, secs: files_float(rest) };
	const ticks = (WHOLE / (div || 4)) * count;

	return own ? { ticks: 0, secs: (ticks / BEAT_TICKS)
		* (60 / files_float(own, bpm)) } : { ticks, secs: 0 };
}

function span_of(text: string, bpm: number): t_span
{
	const [wait, rest] = text.split("##"), own = /^([\d.]+)#/.exec(text);

	if (rest !== undefined)
		return { wait: { ticks: 0, secs: files_float(wait) },
			long: long_of(rest, bpm) };
	return { long: long_of(text, bpm), wait: own
		? { ticks: 0, secs: 60 / files_float(own[1], bpm) } : null };
}

/* the state of a walk along a chart */
type t_walk =
{
	tick: number;
	step: number;
	bpm: number;
	readonly notes: t_note[];
	readonly tempos: t_tempo[];
	readonly effects: t_effect[];
	readonly lost: Set<string>;
	readonly timing: t_timing;
	readonly rate: number;
};

function after(w: t_walk, from: number, long: t_long): number
{
	if (long.secs === 0)
		return Math.round(from + long.ticks);
	const at = timing_tick_at(w.timing, w.rate, from) + long.secs * w.rate;

	return Math.round(timing_tick_of(w.timing, w.rate, at));
}

const AREAS: Record<string, number> = { A: MAIMAI.a, B: MAIMAI.b,
	C: MAIMAI.c, D: MAIMAI.d, E: MAIMAI.e };

/* the slides of a star: "-4q7[4:1]*-3[8:1]b" */
function add_slides(w: t_walk, note: t_note, text: string): void
{
	for (const one of text.split("*"))
	{
		/* 1. its way without its lengths */
		const spans = [...one.matchAll(/\[([^\]]*)\]/g)]
			.map((m) => span_of(m[1], w.bpm));
		const shape = one.replace(/\[[^\]]*\]/g, "").replace(/[bx?!$@]/g, "");

		if (!ways_parse(shape) || spans.length === 0)
		{
			w.lost.add(`a slide that could not be read: ${one}`);
			continue;
		}
		/* 2. it waits, then takes the sum of them */
		const start = after(w, note.at, spans[0].wait
			?? { ticks: BEAT_TICKS, secs: 0 });
		const to = Math.max(start + 1,
			spans.reduce((at, s) => after(w, at, s.long), start));
		const usual = ways_wait({ at: note.at, to, path: [] });

		w.notes.push({ ...note, kind: "slide", shape, to,
			path: start - note.at === usual ? []
				: [{ x: 0, y: 0, tick: start - note.at }] });
	}
}

function add_note(w: t_walk, text: string): void
{
	/* 1. where, its letters, and the way if it has one */
	const [, area, number, letters, rest] =
		/^([ABCDE]?)([1-8]?)([bxhf$@?!]*)(.*)$/.exec(text) ?? [];
	const at = Math.round(w.tick);

	if (!area && !number)
		return;
	const i = Number(number || 1) - 1, is_hold = letters.includes("h");
	const lane = area === "C" ? MAIMAI.c : (AREAS[area] ?? 0) + i;
	const button = MARK.brk * Number(letters.includes("b"))
		| MARK.ex * Number(letters.includes("x"));
	const marks = area
		? MARK.firework * Number(/f/.test(letters + rest)) : button;
	const base = games_note({ kind: area ? "touch" : "tap", at, lane, marks });

	if (!area && !is_hold && /^[-<>^vVpqszw]/.test(rest))
	{
		add_slides(w, base, rest);
		return;
	}
	if (!is_hold)
	{
		w.notes.push(base);
		return;
	}
	/* 2. a hold; one without a length is as short as it gets */
	const long = /\[([^\]]*)\]/.exec(rest)?.[1];
	const to = long === undefined ? at + BEAT_TICKS / 16
		: after(w, at, span_of(long, w.bpm).long);

	w.notes.push({ ...base, to: Math.max(at + 1, to),
		kind: area ? "touch_hold" : "hold" });
}

/* `(bpm)`, `{div}` and `<HS*2>` before a cell's notes; the rest is those */
function add_head(w: t_walk, text: string): string
{
	return text.replace(/\(([\d.]+)\)|\{(#?)([\d.]+)\}|<HS?\*([\d.]+)>/g,
		(_, bpm, is_secs, div, speed) =>
		{
			/* 1. each sign in brackets does its part and is gone */
			if (bpm)
			{
				w.bpm = files_float(bpm, w.bpm);
				w.tempos.push({ tick: Math.round(w.tick), bpm: w.bpm });
			}
			else if (speed)
				w.effects.push({ tick: Math.round(w.tick), is_hot: false,
					speed: files_float(speed, 1) });
			else
				w.step = is_secs ? files_float(div) * (w.bpm / 60) * BEAT_TICKS
					: WHOLE / (files_float(div, 4) || 4);
			return "";
		});
}

function walk(text: string, timing: t_timing, rate: number,
	lost: Set<string>): t_walk
{
	const w: t_walk = { tick: 0, step: BEAT_TICKS, bpm: timing.bpm,
		notes: [], tempos: [], effects: [], lost, timing, rate };

	/* commas between brackets do not exist in simai: each is a step */
	for (const cell of text.replace(/\|\|[^\n]*/g, "").replace(/\s+/g, "")
		.split(","))
	{
		const notes = add_head(w, cell);

		if (/^E(?![1-8])/.test(notes))
			break;
		for (const one of notes.split(/[/`]/))
			for (const part of /^[1-8]{2,}$/.test(one) ? one : [one])
				add_note(w, part);
		w.tick += w.step;
	}
	return w;
}

export function simai_read(text: string, rate: number): t_read | null
{
	/* 1. `&key=value`, a value may be many lines */
	const table = new Map(text.replace(/^\ufeff/, "").split(/^&/m).slice(1)
		.map((part) =>
		{
			const at = part.indexOf("=");

			return [part.slice(0, at).trim(), part.slice(at + 1).trim()];
		}));
	const bodies = LEVELS.map((name, i) =>
		({ name, body: table.get(`inote_${i + 1}`) ?? "",
			level: table.get(`lv_${i + 1}`) ?? "" }))
		.filter((one) => one.body !== "");

	if (bodies.length === 0)
		return null;
	/* 2. the first one's tempos are the song's, then every note */
	const lost = new Set<string>();
	const offset = Math.round(files_float(table.get("first")) * rate);
	const found = walk(bodies[0].body, { offset, bpm: 120 }, rate, new Set())
		.tempos;
	const bpm = found.findLast((t) => t.tick === 0)?.bpm ?? 120;
	const timing = { offset, bpm, tempos: found.filter((t, i) => t.tick > 0
		&& t.bpm !== (found[i - 1]?.bpm ?? bpm)) };

	return { timing, audio: "track.mp3", lost: [...lost],
		meta: { ...NO_META, title: table.get("title") ?? "",
			artist: table.get("artist") ?? "",
			creator: table.get("des") ?? "" },
		charts: bodies.map(({ name, body, level }) =>
		{
			const w = walk(body, timing, rate, lost);

			return { game: "maimai" as const, name, keys: 41, rules: {},
				level: files_float(level, 1) + (level.includes("+") ? 0.7 : 0),
				notes: files_in_order(w.notes),
				effects: files_effects(w.effects) };
		}) };
}
