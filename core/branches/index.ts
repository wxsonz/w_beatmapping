// Three ways through a stretch of a drum chart. A chart has the notes of one
// way at a time, so every tool works on it as on any other; the others wait
// in its branches, and showing another way changes them over.
import type
{
	t_branch, t_chart, t_effect, t_note, t_way, t_way_part,
} from "../../shared/index.ts";

export const BRANCH_WAYS: readonly { readonly way: t_way;
	readonly label: string }[] = [{ way: "n", label: "normal" },
	{ way: "e", label: "expert" }, { way: "m", label: "master" }];
/* what most charts have */
export const BRANCH_RULE = "p,70,90";

type t_chart_part = Pick<t_chart, "notes" | "effects" | "branches" | "way">;
type t_state = Pick<t_effect, "speed" | "is_hot">;

const USUAL: t_state = { speed: 1, is_hot: false };

export function branches_label(way: t_way | undefined): string
{
	return BRANCH_WAYS.find((one) => one.way === (way ?? "m"))!.label;
}

export function branches_at(
	chart: Pick<t_chart, "branches">, tick: number): t_branch | null
{
	return chart.branches?.find((b) => tick >= b.at && tick < b.to) ?? null;
}

/* the notes and changes that start in there */
export function branches_take(
	{ notes, effects }: Pick<t_chart, "notes" | "effects">,
	{ at, to }: Pick<t_branch, "at" | "to">): t_way_part
{
	return { notes: notes.filter((n) => n.at >= at && n.at < to),
		effects: effects.filter((e) => e.tick >= at && e.tick < to) };
}

function state_at(effects: readonly t_effect[], tick: number): t_state
{
	return effects.findLast((e) => e.tick <= tick) ?? USUAL;
}

/* what comes after a branch is as fast as it was, whatever the way did */
function held(effects: readonly t_effect[], tick: number,
	want: t_state): readonly t_effect[]
{
	const { speed, is_hot } = state_at(effects, tick);

	return speed === want.speed && is_hot === want.is_hot ? effects
		: [...effects.filter((e) => e.tick !== tick),
			{ tick, speed: want.speed, is_hot: want.is_hot }]
			.sort((a, b) => a.tick - b.tick);
}

/* the same chart with another way shown */
export function branches_show<T extends t_chart_part>(chart: T, way: t_way): T
{
	const all = chart.branches ?? [], was = chart.way ?? "m";
	const inside = (tick: number): boolean =>
		branches_at(chart, tick) !== null;

	if (all.length === 0 || way === was)
		return chart;
	/* 1. what is shown now is put back, the other way taken out */
	const branches = all.map((b) =>
		({ ...b, ways: { ...b.ways, [was]: branches_take(chart, b) } }));
	const notes: readonly t_note[] = [
		...chart.notes.filter((n) => !inside(n.at)),
		...branches.flatMap((b) => b.ways[way].notes)]
		.sort((a, b) => a.at - b.at || a.lane - b.lane);
	let effects: readonly t_effect[] = [
		...chart.effects.filter((e) => !inside(e.tick)),
		...branches.flatMap((b) => b.ways[way].effects)]
		.sort((a, b) => a.tick - b.tick);

	/* 2. nothing of it goes on after the branch */
	for (const { to } of all)
		if (!inside(to))
			effects = held(effects, to, state_at(chart.effects, to));
	return { ...chart, notes, effects, branches, way };
}

/* three ways where there was one, each with the notes that are there */
export function branches_add<T extends t_chart_part>(
	chart: T, at: number, to: number): T
{
	const all = chart.branches ?? [];
	const part = branches_take(chart, { at, to });

	if (to <= at || all.some((b) => b.at < to && b.to > at))
		return chart;
	return { ...chart, way: chart.way ?? "m", branches: [...all,
		{ at, to, rule: BRANCH_RULE, section: at,
			ways: { n: part, e: part, m: part } }]
		.sort((a, b) => a.at - b.at) };
}

/* only the way that is shown is left */
export function branches_drop<T extends t_chart_part>(
	chart: T, branch: t_branch): T
{
	return { ...chart, branches:
		chart.branches?.filter((b) => b.at !== branch.at) };
}

/* a rule's three parts; `by` "" when TJA has it in a way that is not known */
export function branches_rule(rule: string)
	: { by: string; expert: number; master: number }
{
	const [by, expert, master] = rule.split(",").map((one) => one.trim());

	return { by: /^[pr]$/.test(by ?? "") ? by : "",
		expert: Number(expert) || 0, master: Number(master) || 0 };
}
