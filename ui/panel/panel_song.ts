// The fields that are not about notes: the chart's own numbers, what changes
// from the playhead on, and the song's details.
import { GAMES } from "../../core/games/index.ts";
import
{
	METER_DENS, METER_NUM_MOST, timing_bar_of, timing_bar_tick, timing_bpm_at,
	timing_meter_at, timing_name, timing_set_meter, timing_set_tempo,
} from "../../core/timing/index.ts";
import { BPM_HI, BPM_LO } from "../../shared/index.ts";
import type
{
	t_chart, t_effect, t_meta, t_timing,
} from "../../shared/index.ts";
import type { t_field, t_group } from "./index.ts";

export type t_chart_set = (change: Partial<t_chart>, what: string) => void;

export function panel_chart(chart: t_chart, set: t_chart_set): t_group
{
	/* 1. its name and how hard it is */
	const { levels, keys, rules } = GAMES[chart.game];
	const own: t_field[] = [
		{ id: "chart_name", kind: "text", label: "name", value: chart.name,
			offers: levels, set: (name) => set({ name }, "the chart's name") },
		{ id: "level", kind: "number", label: "level", least: 0, most: 99,
			step: 0.1, value: chart.level,
			set: (level) => set({ level }, "the level") }];
	const columns: t_field[] = !keys ? [] : [{ id: "keys", kind: "number",
		label: "columns", least: keys.least, most: keys.most, step: 1,
		tip: "fewer: the notes of those that go are gone too",
		value: chart.keys, set: (to) =>
		{
			const count = Math.round(to);

			set({ keys: count, notes: chart.notes.filter((n) =>
				n.lane < count) }, "the columns");
		} }];

	/* 2. the game's own numbers */
	return { id: "chart", title: "this difficulty", fields: [...own,
		...columns, ...rules.map((r): t_field => ({ id: `rule_${r.id}`,
			kind: "number", label: r.label, least: r.least, most: r.most,
			step: r.step, value: chart.rules[r.id] ?? r.usual,
			set: (to) => set({ rules: { ...chart.rules, [r.id]: to } },
				r.label) }))] };
}

export type t_here_ask =
{
	readonly chart: t_chart;
	readonly timing: t_timing;
	/* the playhead on the grid */
	readonly tick: number;
	readonly set_timing: (to: t_timing) => void;
	readonly set_chart: t_chart_set;
	readonly go: (tick: number) => void;
};

/* the effect in force from a tick on, changed; one that changes nothing
 * there is taken out */
function with_effect(chart: t_chart, tick: number,
	change: Partial<t_effect>): t_effect[]
{
	const before = chart.effects.filter((e) => e.tick < tick);
	const now = chart.effects.findLast((e) => e.tick <= tick)
		?? { tick, speed: 1, is_hot: false };
	const was = before[before.length - 1] ?? { speed: 1, is_hot: false };
	const next = { ...now, ...change, tick };
	const is_same = next.speed === was.speed && next.is_hot === was.is_hot;

	return [...before, ...is_same ? [] : [next],
		...chart.effects.filter((e) => e.tick > tick)];
}

/* every change there is, as a key that goes there and one that takes it
 * away */
function change_fields(a: t_here_ask): t_field[]
{
	const { timing, chart } = a;
	/* 1. what a change looks like */
	const row = (id: string, tick: number, says: string,
		drop: () => void): t_field[] => [
		{ id: `go_${id}`, kind: "act", does: () => a.go(tick),
			label: `${timing_name(timing, tick)}: ${says}`, tip: "go there" },
		{ id: `drop_${id}`, kind: "act", label: "take away", does: drop,
			tip: `without it: ${says}` }];

	/* 2. tempos, meters, then speed and kiai */
	return [...(timing.tempos ?? []).flatMap(({ tick, bpm }) =>
		row(`t${tick}`, tick, `${Number(bpm.toFixed(3))} BPM`, () =>
			a.set_timing(timing_set_tempo(timing, tick, null)))),
	...(timing.meters ?? []).flatMap(({ bar, num, den }) =>
		row(`m${bar}`, timing_bar_tick(timing, bar), `${num}/${den}`, () =>
			a.set_timing(timing_set_meter(timing, bar, null)))),
	...chart.effects.flatMap((e) => row(`e${e.tick}`, e.tick,
		`speed ${Number(e.speed.toFixed(3))}${e.is_hot ? ", kiai" : ""}`, () =>
			a.set_chart({ effects: chart.effects.filter((o) => o !== e) },
				"an effect")))];
}

export function panel_here(a: t_here_ask): t_group[]
{
	/* 1. what is in force at the playhead */
	const { timing, tick, chart } = a;
	const bar = Math.floor(timing_bar_of(timing, tick) + 1e-9);
	const meter = timing_meter_at(timing, bar);
	const now = chart.effects.findLast((e) => e.tick <= tick);
	const set_effect = (change: Partial<t_effect>, what: string): void =>
		a.set_chart({ effects: with_effect(chart, tick, change) }, what);
	const set_meter = (num: number, den: number): void =>
		a.set_timing(timing_set_meter(timing, bar, { num, den }));
	const changes = change_fields(a);

	/* 2. changed, it is so from there on */
	return [{ id: "here", title: `from ${timing_name(timing, tick)} on`,
		fields: [
			{ id: "bpm_here", kind: "number", label: "BPM", least: BPM_LO,
				most: BPM_HI, step: 0.001, value: timing_bpm_at(timing, tick),
				set: (to) => a.set_timing(timing_set_tempo(timing, tick, to)) },
			{ id: "meter_num", kind: "number", label: "beats in a bar",
				least: 1, most: METER_NUM_MOST, step: 1, value: meter.num,
				tip: "from this bar on",
				set: (to) => set_meter(Math.round(to), meter.den) },
			{ id: "meter_den", kind: "pick", label: "each a",
				value: String(meter.den), options: METER_DENS.map((d) =>
					[String(d), `1/${d} note`]),
				set: (to) => set_meter(meter.num, Number(to)) },
			{ id: "speed", kind: "number", label: "note speed", least: 0.1,
				most: 10, step: 0.05, value: now?.speed ?? 1,
				set: (speed) => set_effect({ speed }, "the note speed") },
			{ id: "hot", kind: "check", label: "kiai / go-go",
				value: now?.is_hot ?? false,
				set: (is_hot) => set_effect({ is_hot }, "kiai") }] },
	...changes.length > 0
		? [{ id: "changes", title: "changes", fields: changes }] : []];
}

/* the song's details; `head` is the playhead, samples */
export function panel_meta(meta: t_meta, by: { readonly rate: number;
	readonly head: () => number;
	readonly set: (change: Partial<t_meta>) => void }): t_group
{
	/* 1. what is typed */
	const line = (id: "title" | "artist" | "creator" | "tags",
		label: string): t_field => ({ id: `meta_${id}`, kind: "text", label,
		value: meta[id], set: (to) => by.set({ [id]: to }) });

	/* 2. and where the preview starts, in seconds */
	return { id: "meta", title: "the song", fields: [line("title", "title"),
		line("artist", "artist"), line("creator", "chart by"),
		line("tags", "tags"),
		{ id: "preview", kind: "number", label: "preview starts at (s)",
			least: 0, most: 36000, step: 0.001, value: meta.preview < 0
				? null : meta.preview / by.rate,
			set: (to) => by.set({ preview: Math.round(to * by.rate) }) },
		{ id: "preview_here", kind: "act", label: "preview from the playhead",
			does: () => by.set({ preview: Math.round(by.head()) }) }] };
}
