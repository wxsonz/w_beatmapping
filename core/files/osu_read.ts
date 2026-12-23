// An .osu file of any of the four modes as a chart: its red points become
// tempos and bars, its milliseconds places on the grid.
import { curve_at, curve_of } from "../curve/index.ts";
import { GAMES, MARK, games_note } from "../games/index.ts";
import { timing_bpm_at, timing_tick_at } from "../timing/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type
{
	t_effect, t_game, t_meter, t_note, t_note_kind, t_point, t_tempo, t_timing,
} from "../../shared/index.ts";
import
{
	files_effect_at, files_effects, files_float, files_in_order,
	files_table, files_tick,
} from "./files_shared.ts";
import type { t_read } from "./files_shared.ts";

const BALLOON = "osu!taiko does not say how many hits pop a balloon:"
	+ " they are set to 10";
const MODES: readonly t_game[] = ["osu", "taiko", "catch", "mania"];
/* a bar cut short by a red point is counted in parts of this many a beat */
const FINE = 4;
/* so far off the grid a red point may be before the tempo is bent to it, s */
const OFF_S = 0.002;
/* points of a stream closer to the line than this are not needed, px */
const FLAT_PX = 1;
/* and its turns are on this grid, ticks: osu! rounds its points to px */
const TURN = BEAT_TICKS / 48;

type t_red =
	{ readonly at: number; readonly len: number; readonly meter: number };
type t_ask =
{
	readonly game: t_game;
	readonly timing: t_timing;
	readonly rate: number;
	readonly effects: readonly t_effect[];
	readonly keys: number;
	readonly sv: number;
};

/* the lines of each [Part] */
function parts_of(text: string): Map<string, string[]>
{
	const out = new Map<string, string[]>();
	let part: string[] = [];

	for (const raw of text.split(/\r?\n/))
	{
		const line = raw.trim(), name = /^\[(\w+)\]$/.exec(line)?.[1];

		if (name)
			out.set(name, part = []);
		else if (line !== "" && !line.startsWith("//"))
			part.push(line);
	}
	return out;
}

/* bars of a stretch of beats: whole ones, then what is left as a bar of its
 * own */
function stretch_meters(
	from: number, beats: number, meter: number): t_meter[]
{
	const whole = Math.floor(beats / meter + 1e-9);
	const rest = Math.round((beats - whole * meter) * FINE);
	const out: t_meter[] = [];

	if (whole > 0)
		out.push({ bar: from, num: meter, den: 4 });
	if (rest > 0)
		out.push(rest % FINE === 0
			? { bar: from + whole, num: rest / FINE, den: 4 }
			: { bar: from + whole, num: rest, den: 4 * FINE });
	return out;
}

function timing_of(reds: readonly t_red[], rate: number): t_timing
{
	/* 1. the first is bar 1 */
	const first = reds[0] ?? { at: 0, len: 500, meter: 4 };
	const tempos: t_tempo[] = [], meters: t_meter[] = [];
	const at_ms = (ms: number): number => (ms / 1000) * rate;
	let t: t_timing = { offset: Math.round(at_ms(first.at)),
		bpm: 60000 / first.len, tempos, meters };
	let bar = 0, tick = 0;

	reds.forEach((red, i) =>
	{
		/* 2. how many beats it lasts, on a fine grid */
		const next = reds[i + 1];
		const bpm = 60000 / red.len, meter = Math.max(1, red.meter);

		if (i > 0 && bpm !== timing_bpm_at(t, tick))
			tempos.push({ tick, bpm });
		if (!next)
		{
			meters.push({ bar, num: meter, den: 4 });
			return;
		}
		const from = timing_tick_at(t, rate, tick), to = at_ms(next.at);
		const real = ((to - from) / rate) * (bpm / 60);
		const beats = Math.max(1, Math.round(real * FINE)) / FINE;

		/* 3. bent when it would drift from the next one */
		if (Math.abs(real - beats) * (60 / bpm) > OFF_S)
		{
			const bent = (beats * 60 * rate) / (to - from);

			if (tick === 0)
				t = { ...t, bpm: bent };
			else
				tempos.splice(tempos.findIndex((one) => one.tick >= tick) >>> 0,
					1, { tick, bpm: bent });
		}
		const bars = stretch_meters(bar, beats, meter);

		meters.push(...bars);
		bar += Math.ceil(beats / meter - 1e-9);
		tick += beats * BEAT_TICKS;
	});
	/* 4. without what changes nothing */
	return { ...t, meters: meters.filter((m, i) => i === 0
		? m.num !== 4 || m.den !== 4
		: m.num !== meters[i - 1].num || m.den !== meters[i - 1].den) };
}

/* the points a stream really turns at */
function thin(points: readonly t_point[]): t_point[]
{
	if (points.length <= 2)
		return [...points];
	const a = points[0], b = points[points.length - 1];
	const off = points.map((p) => Math.abs(p.x - a.x
		- ((b.x - a.x) * (p.tick - a.tick)) / (b.tick - a.tick || 1)));
	const far = Math.max(...off), i = off.indexOf(far);

	return far <= FLAT_PX ? [a, b]
		: [...thin(points.slice(0, i + 1)).slice(0, -1),
			...thin(points.slice(i))];
}

function slider_of(ask: t_ask, f: readonly string[], base: t_note): t_note
{
	/* 1. its points and how long one slide takes */
	const [letter, ...rest] = f[5].split("|");
	const hits = Math.max(1, Math.round(files_float(f[6], 1)));
	const speed = files_effect_at(ask.effects, base.at).speed;
	const xy = rest.map((p) => p.split(":").map((n) => files_float(n)));
	const path = [base.path[0],
		...xy.map(([x, y]) => ({ x, y, tick: 0 }))];
	const usual = ["", "L", "P"][path.length - 1] ?? "B";
	const drawn: t_note = { ...base, path, kind: "slider", hits,
		shape: letter === usual ? "" : letter };
	const curve = curve_of(drawn), px = files_float(f[7], curve.length);
	const { timing, rate } = ask, beats = (px * hits) / (ask.sv * 100 * speed);
	/* by the tempo at its start, whatever comes after */
	const long = (beats * 60 * rate) / timing_bpm_at(timing, base.at);
	const to = Math.max(base.at + 1, files_tick(timing, rate,
		timing_tick_at(timing, rate, base.at) + long));

	/* 2. a drum's roll has no shape, a stream only its way sideways */
	if (ask.game === "taiko")
		return { ...base, kind: "roll", to, path: [], hits: 0 };
	if (ask.game === "osu")
		return { ...drawn, to };
	const one = (to - base.at) / hits;
	/* its turns before the end, then where it is at the end: a curve may be
	 * longer than the slider goes */
	const turns = curve.points.map((p, i) => ({ x: Math.round(p.x), y: 0,
		tick: Math.round((one * curve.at[i]) / (px || 1) / TURN) * TURN }))
		.filter((p, i, all) => p.tick < one
			&& (i === 0 || p.tick > all[i - 1].tick));
	const end_x = Math.round(curve_at(curve, px).x);

	return { ...drawn, kind: "stream", to, shape: "",
		path: thin([...turns, { x: end_x, y: 0, tick: Math.round(one) }]) };
}

const LONG: Partial<Record<t_game, t_note_kind>> =
	{ osu: "spinner", taiko: "balloon", catch: "bananas" };
const SHORT: Partial<Record<t_game, t_note_kind>> =
	{ osu: "circle", catch: "fruit" };

function note_of(ask: t_ask, line: string): t_note | null
{
	/* 1. where and when */
	const f = line.split(","), { game } = ask;
	const [x, y, ms, type, sound] = f.map((n) => files_float(n));
	const at_ms = (n: number): number =>
		files_tick(ask.timing, ask.rate, (n / 1000) * ask.rate);
	const at = at_ms(ms);

	if (f.length < 5)
		return null;
	/* 2. mania: a column */
	if (game === "mania")
	{
		const lane = Math.min(ask.keys - 1,
			Math.max(0, Math.floor((x * ask.keys) / 512)));
		const is_long = (type & 128) !== 0;
		const to = is_long ? at_ms(files_float(f[5]?.split(":")[0], ms)) : at;

		return games_note({ kind: to > at ? "hold" : "tap", at, to, lane,
			marks: sound & (MARK.whistle | MARK.finish | MARK.clap) });
	}
	/* 3. a drum: rim or skin, large or small */
	const is_drum = game === "taiko";
	const own = (sound & (MARK.whistle | MARK.finish | MARK.clap))
		| MARK.combo * Number((type & 4) !== 0);
	const marks = is_drum ? Number((sound & MARK.finish) !== 0) : own;
	const place = { x, y: y * Number(game !== "catch"), tick: 0 };
	const path = is_drum ? [] : [place];
	const drum = (sound & (MARK.whistle | MARK.clap)) !== 0 ? "ka" : "don";

	/* 4. and what kind it is */
	if ((type & 8) !== 0)
		return games_note({ kind: LONG[game] ?? "spinner", at, marks, path: [],
			to: Math.max(at + 1, at_ms(files_float(f[5], ms))),
			hits: is_drum ? 10 : 0 });
	if ((type & 2) !== 0 && f[5])
		return slider_of(ask, f,
			games_note({ kind: "slider", at, marks,
				path: [{ x, y, tick: 0 }] }));
	return games_note({ at, marks, path,
		kind: is_drum ? drum : SHORT[game] ?? "circle" });
}

type t_line = { readonly at: number; readonly len: number;
	readonly meter: number; readonly is_red: boolean; readonly hot: boolean };

function point_of(line: string): t_line
{
	const f = line.split(",").map((n) => files_float(n));

	return { at: f[0], len: f[1], meter: f[2] || 4,
		is_red: f.length < 7 ? f[1] > 0 : f[6] === 1,
		hot: ((f[7] ?? 0) & 1) === 1 };
}

export function osu_read(text: string, rate: number): t_read | null
{
	/* 1. its parts */
	const parts = parts_of(text);
	const table = (name: string): Map<string, string> =>
		files_table(parts.get(name) ?? [], ":");
	const general = table("General"), meta = table("Metadata");
	const rules = table("Difficulty");
	const game = MODES[files_float(general.get("Mode"))];

	if (!/^\s*osu file format v/.test(text.replace(/^\ufeff/, "")) || !game)
		return null;
	/* 2. where the beats are, how fast it comes */
	const lines = (parts.get("TimingPoints") ?? []).map(point_of);
	const timing = timing_of(lines.filter((l) => l.is_red && l.len > 0)
		.sort((a, b) => a.at - b.at), rate);
	const effects = files_effects(lines.map((l) => ({
		tick: files_tick(timing, rate, (l.at / 1000) * rate),
		speed: l.is_red ? 1
			: Math.min(10, Math.max(0.1, Number((-100 / l.len).toFixed(6)))),
		is_hot: l.hot })));
	const keys = Math.max(1,
		Math.round(files_float(rules.get("CircleSize"), 4)));
	const ask: t_ask = { game, timing, rate, effects, keys,
		sv: files_float(rules.get("SliderMultiplier"), 1.4) };
	/* 3. the notes */
	const notes = (parts.get("HitObjects") ?? [])
		.map((line) => note_of(ask, line)).filter((n) => n !== null);
	const ids = { hp: "HPDrainRate", cs: "CircleSize", ar: "ApproachRate",
		od: "OverallDifficulty", sv: "SliderMultiplier" };
	const own = Object.entries(ids).filter(([id]) =>
		GAMES[game].rules.some((r) => r.id === id));
	const preview = files_float(general.get("PreviewTime"), -1);

	return { timing, audio: general.get("AudioFilename") ?? "",
		lost: notes.some((n) => n.kind === "balloon") ? [BALLOON] : [],
		meta: {
			title: meta.get("TitleUnicode") || meta.get("Title") || "",
			artist: meta.get("ArtistUnicode") || meta.get("Artist") || "",
			creator: meta.get("Creator") ?? "", tags: meta.get("Tags") ?? "",
			preview: Math.max(-1, Math.round((preview / 1000) * rate)) },
		charts: [{ game, name: meta.get("Version") ?? "", level: 0,
			keys: game === "mania" ? keys : 4, effects,
			notes: files_in_order(notes),
			rules: Object.fromEntries(own.map(([id, key]) =>
				[id, files_float(rules.get(key), 5)])) }] };
}
