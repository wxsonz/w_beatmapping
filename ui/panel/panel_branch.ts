// The fields for a TJA's branches: which way is shown, what decides it, and
// one more or one less.
import
{
	BRANCH_WAYS, branches_add, branches_at, branches_drop, branches_label,
	branches_rule, branches_show,
} from "../../core/branches/index.ts";
import type { t_branch, t_chart, t_way } from "../../shared/index.ts";
import type { t_field, t_group } from "./index.ts";
import type { t_chart_set } from "./panel_song.ts";

export type t_branch_ask =
{
	readonly chart: t_chart;
	/* the playhead, and the section it is in, ticks */
	readonly tick: number;
	readonly section: { readonly at: number; readonly to: number };
	readonly set_chart: t_chart_set;
};

const RULES = [["p", "good hits, %"], ["r", "drumroll hits"]] as const;

/* what decides the branch at the playhead */
function rule_fields({ chart, set_chart }: t_branch_ask,
	here: t_branch): t_field[]
{
	/* 1. its parts, each changed alone */
	const rule = branches_rule(here.rule);
	const set = (change: Partial<typeof rule>): void =>
	{
		const { by, expert, master } = { ...rule, ...change };

		set_chart({ branches: chart.branches!.map((b) => b.at === here.at
			? { ...b, rule: `${by || "p"},${expert},${master}` } : b) },
		"a branch's rule");
	};
	const from = (id: "expert" | "master"): t_field => ({ id: `from_${id}`,
		kind: "number", label: `${id} from`, least: -1000, most: 1000,
		step: 1, value: rule[id], set: (to) => set({ [id]: to }) });

	/* 2. a count that no play reaches is how a way is forced */
	return [{ id: "branch_by", kind: "pick", label: "decided by",
		options: RULES, value: rule.by || null, set: (by) => set({ by }),
		tip: "counted in the section before it" },
	from("expert"), from("master"),
	{ id: "branch_drop", kind: "act", label: "no branch here",
		tip: "only the way that is shown stays",
		does: () => set_chart(branches_drop(chart, here), "a branch") }];
}

export function panel_branch(a: t_branch_ask): t_group[]
{
	/* 1. only a TJA has them */
	const { chart, tick, section, set_chart } = a;
	const here = branches_at(chart, tick);
	const count = chart.branches?.length ?? 0;

	if (chart.game !== "tja")
		return [];
	/* 2. the way that is shown, in all of them at once */
	const shown: t_field[] = count === 0 ? [] : [{ id: "way_shown",
		kind: "pick", label: "way shown", value: chart.way ?? "m",
		options: BRANCH_WAYS.map(({ way, label }) => [way, label] as const),
		tip: "the notes of the other ways are kept: W shows the next one",
		set: (way) => set_chart(branches_show(chart, way as t_way),
			"the way shown") }];
	const is_free = !chart.branches?.some((b) =>
		b.at < section.to && b.to > section.at);
	const add: t_field = { id: "branch_add", kind: "act",
		label: "branch this section",
		tip: "three ways through it, each starting with the notes there are",
		does: () => set_chart(
			branches_add(chart, section.at, section.to), "a branch") };

	return [{ id: "branches", title: here
		? `a branch: ${branches_label(chart.way)} way` : "branches",
	fields: [...shown, ...here ? rule_fields(a, here) : [],
		...is_free ? [add] : []] }];
}
