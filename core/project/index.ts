// The work on a song as text, and back. What comes back may be from an older
// page or a broken disk, so every part of it is looked at.
import { GAMES, GAME_IDS, games_note } from "../games/index.ts";
import { SECTION_ROLES } from "../sections/index.ts";
import type { t_role } from "../sections/index.ts";
import { timing_clean } from "../timing/index.ts";
import type
{
	t_branch, t_chart, t_effect, t_meta, t_note, t_point, t_timing, t_way,
	t_way_part,
} from "../../shared/index.ts";

const VERSION = 1;

/* all that is saved of a song's work: as ui/session has it */
export type t_project =
{
	readonly meta: t_meta;
	readonly timing: t_timing;
	readonly cutting: { readonly every: number; readonly is_said: boolean;
		readonly own: readonly number[] | null;
		readonly names?: Readonly<Record<number, t_role>> };
	readonly charts: readonly t_chart[];
	readonly at: number;
};
type t_json = Readonly<Record<string, unknown>>;

export function project_pack(work: t_project): string
{
	const { meta, timing, cutting, charts, at } = work;

	/* the first name of the page: kept, so that every .wod opens */
	return JSON.stringify({ w_oditor: VERSION, meta, timing, cutting, charts,
		at });
}

function as_object(x: unknown): t_json
{
	return typeof x === "object" && x !== null ? x as t_json : {};
}

function as_list(x: unknown): readonly t_json[]
{
	return Array.isArray(x) ? x.map(as_object) : [];
}

function num(x: unknown, other: number, least = -Infinity): number
{
	return typeof x === "number" && Number.isFinite(x) && x >= least
		? x : other;
}

function text(x: unknown): string
{
	return typeof x === "string" ? x : "";
}

function point_of(p: t_json): t_point
{
	return { x: num(p.x, 0), y: num(p.y, 0), tick: num(p.tick, 0) };
}

function note_of(chart: t_json, n: t_json): t_note | null
{
	const kind = GAMES[chart.game as t_chart["game"]].kinds
		.find((k) => k.kind === n.kind)?.kind;
	const at = Math.round(num(n.at, -1));

	if (!kind || at < 0)
		return null;
	return games_note({ kind, at, to: Math.round(num(n.to, at, at)),
		lane: num(n.lane, 0, 0), marks: num(n.marks, 0, 0),
		hits: num(n.hits, 0, 0), shape: text(n.shape),
		path: as_list(n.path).map(point_of) });
}

/* notes and changes, of a chart or of one way of a branch */
function part_of(chart: t_json, one: t_json): t_way_part
{
	const effects: t_effect[] = as_list(one.effects).map((e) => ({
		tick: num(e.tick, 0, 0), speed: num(e.speed, 1, 0.01),
		is_hot: e.is_hot === true }));

	return { effects: effects.sort((a, b) => a.tick - b.tick),
		notes: as_list(one.notes).map((n) => note_of(chart, n))
			.filter((n) => n !== null)
			.sort((a, b) => a.at - b.at || a.lane - b.lane) };
}

function way_of(x: unknown): t_way
{
	return x === "n" || x === "e" ? x : "m";
}

function branch_of(chart: t_json, b: t_json): t_branch
{
	const ways = as_object(b.ways);
	const way = (one: t_way): t_way_part =>
		part_of(chart, as_object(ways[one]));

	return { at: num(b.at, 0, 0), to: num(b.to, 0, 0), rule: text(b.rule),
		section: num(b.section, -1), ways:
			{ n: way("n"), e: way("e"), m: way("m") } };
}

function chart_of(c: t_json, i: number): t_chart | null
{
	/* 1. a game this page knows */
	if (!GAME_IDS.includes(c.game as t_chart["game"]))
		return null;
	/* 2. its parts, each looked at and in order */
	const branches = as_list(c.branches).map((b) => branch_of(c, b))
		.filter((b) => b.to > b.at).sort((a, b) => a.at - b.at)
		.filter((b, k, all) => k === 0 || b.at >= all[k - 1].to);
	const rules = Object.entries(as_object(c.rules))
		.filter((r): r is [string, number] => typeof r[1] === "number");

	return { id: text(c.id) || String(i), game: c.game as t_chart["game"],
		name: text(c.name), level: num(c.level, 1), keys: num(c.keys, 4, 1),
		rules: Object.fromEntries(rules), ...part_of(c, c),
		...branches.length > 0 ? { branches, way: way_of(c.way) } : {} };
}

function timing_of(t: t_json): t_timing
{
	const clean = timing_clean(num(t.offset, 0), num(t.bpm, 120))!;
	const tempos = as_list(t.tempos).map((one) =>
		({ tick: num(one.tick, 0), bpm: num(one.bpm, 120, 0.001) }));
	const meters = as_list(t.meters).map((one) => ({ bar: num(one.bar, 0, 0),
		num: num(one.num, 4, 1), den: num(one.den, 4, 1) }));

	return { ...clean, bpm: num(t.bpm, 120, 0.001),
		...tempos.length > 0 ? { tempos: tempos.filter((o) => o.tick > 0)
			.sort((a, b) => a.tick - b.tick) } : {},
		...meters.length > 0
			? { meters: meters.sort((a, b) => a.bar - b.bar) } : {} };
}

/* what sections were called by hand, by the bar they start at */
function names_of(x: unknown): Record<number, t_role>
{
	return Object.fromEntries(Object.entries(as_object(x))
		.filter((one): one is [string, t_role] => /^\d+$/.test(one[0])
			&& SECTION_ROLES.includes(one[1] as t_role)));
}

/* null when it is none of ours, or from a later page than this */
export function project_unpack(packed: string): t_project | null
{
	/* 1. is it one */
	let x: t_json = {};

	try
	{
		x = as_object(JSON.parse(packed));
	}
	catch
	{
		return null;
	}
	if (num(x.w_oditor, 0) < 1 || num(x.w_oditor, 0) > VERSION)
		return null;
	/* 2. each part of it */
	const charts = as_list(x.charts).map(chart_of).filter((c) => c !== null);
	const meta = as_object(x.meta), cut = as_object(x.cutting);
	const own = Array.isArray(cut.own) ? [...new Set([0, ...cut.own
		.filter((bar) => Number.isInteger(bar) && bar > 0)])]
		.sort((a, b) => a - b) : null;
	const names = names_of(cut.names);

	return { charts, timing: timing_of(as_object(x.timing)),
		at: Math.min(charts.length - 1, Math.max(0, num(x.at, 0))),
		meta: { title: text(meta.title), artist: text(meta.artist),
			creator: text(meta.creator), tags: text(meta.tags),
			preview: num(meta.preview, -1) },
		cutting: { own, is_said: cut.is_said === true,
			every: Math.round(num(cut.every, 8, 1)),
			...Object.keys(names).length > 0 ? { names } : {} } };
}
