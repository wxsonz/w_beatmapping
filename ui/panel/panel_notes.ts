// The fields for what is picked: where, how long, on which lane, with what
// switched on, and what only some kinds have.
import
{
	GAMES, OSU_FIELD, SDVX, games_fit, games_kind, games_lane_name,
	games_lanes,
} from "../../core/games/index.ts";
import { notes_say } from "../../core/notes/index.ts";
import
{
	timing_bar_of, timing_bar_tick, timing_meter_at,
} from "../../core/timing/index.ts";
import
{
	WAYS, ways_fits, ways_parse, ways_simple,
} from "../../core/ways/index.ts";
import { BEAT_TICKS } from "../../shared/index.ts";
import type { t_chart, t_note, t_timing } from "../../shared/index.ts";
import { pen_tail_panel, pen_timed } from "../pen/index.ts";
import type { t_field, t_group } from "./index.ts";

export type t_notes_ask =
{
	readonly chart: t_chart;
	readonly timing: t_timing;
	readonly picked: readonly t_note[];
	/* parts of a beat */
	readonly snap: number;
	readonly change: (what: string, to: (n: t_note) => t_note) => void;
	readonly flip: () => void;
	readonly twice: () => void;
	readonly remove: () => void;
};

const CURVES = [["", "by its points"], ["B", "smooth"], ["L", "corners"],
	["P", "circle"], ["C", "Catmull"]] as const;

/* what all of them have, null when they do not agree */
function shared<T>(notes: readonly t_note[], of: (n: t_note) => T): T | null
{
	const first = of(notes[0]);

	return notes.every((n) => of(n) === first) ? first : null;
}

/* bar and beat of one note, as they are counted: from 1 */
function place_fields(a: t_notes_ask, note: t_note): t_field[]
{
	const { timing } = a;
	const bar = Math.floor(timing_bar_of(timing, note.at) + 1e-9);
	const beat = (4 * BEAT_TICKS) / timing_meter_at(timing, bar).den;
	const start = timing_bar_tick(timing, bar);
	/* 1. it moves as a whole */
	const move = (tick: number): void => a.change("moved notes", (n) =>
	{
		const at = Math.max(0, Math.round(tick));

		return { ...n, at, to: at + n.to - n.at };
	});

	/* 2. both are counted from 1, as people do */
	return [{ id: "bar", kind: "number", label: "bar", least: 1, most: 9999,
		step: 1, value: bar + 1, set: (to) => move(note.at - start
			+ timing_bar_tick(timing, Math.round(to) - 1)) },
	{ id: "beat", kind: "number", label: "beat", least: 1, most: 99,
		step: 1 / a.snap, value: (note.at - start) / beat + 1,
		set: (to) => move(start + (to - 1) * beat) }];
}

function length_field(a: t_notes_ask): t_field[]
{
	const long = a.picked.filter((n) =>
		games_kind(a.chart.game, n.kind).is_long);

	/* 1. only when all of them have a length */
	if (long.length !== a.picked.length)
		return [];
	/* 2. in beats */
	return [{ id: "beats", kind: "number", label: "beats long", most: 999,
		least: 1 / 48, step: 1 / a.snap,
		value: shared(long, (n) => (n.to - n.at) / BEAT_TICKS),
		set: (to) => a.change("a length", (n) =>
		{
			/* the points of a shape keep their share of it */
			const end = Math.round(to * BEAT_TICKS);
			const share = end / (n.to - n.at || 1);

			return { ...n, to: n.at + end, path: n.path.map((p) =>
				({ ...p, tick: Math.round(p.tick * share) })) };
		}) }];
}

function lane_field(a: t_notes_ask): t_field[]
{
	const { game, keys } = a.chart, kind = games_kind(game, a.picked[0].kind);
	const all = shared(a.picked, (n) => n.kind);
	const [from, to] = kind.lanes ?? [0, games_lanes(game, keys) - 1];
	const last = game === "sdvx" ? SDVX.laser - 1 : to;

	/* 1. only when they can all be on the same lanes */
	if (all === null || from >= last || all === "laser")
		return [];
	/* 2. by the lanes' names */
	return [{ id: "lane", kind: "pick", label: "lane",
		options: Array.from({ length: last - from + 1 }, (_, i) =>
			[String(from + i), games_lane_name(game, from + i, keys)]),
		value: shared(a.picked, (n) => String(n.lane)),
		set: (lane) => a.change("a lane", (n) => ({ ...n,
			lane: games_fit(game, { ...kind, lanes: [from, last] },
				Number(lane)) })) }];
}

/* a maimai slide: how it goes, and where to; or as simai writes it */
function way_fields(a: t_notes_ask, note: t_note): t_field[]
{
	const legs = ways_parse(note.shape), last = legs?.[legs.length - 1];
	const shape = (sign: string, to: number): string => sign === "V"
		? `V${((note.lane + 2) % 8) + 1}${to + 1}` : `${sign}${to + 1}`;
	const set = (to: string): void => a.change("a slide's way",
		(n) => ways_parse(to) ? { ...n, shape: to } : n);

	if (!legs || !last)
		return [];
	/* 1. only ways a machine can show */
	const signs = WAYS.filter(({ sign }) =>
		ways_fits(note.lane, shape(sign, last.to)));
	const way_to = (to: number): string =>
		ways_fits(note.lane, shape(last.sign, to))
			? shape(last.sign, to) : ways_simple(note.lane, to);
	const simple: t_field[] = legs.length > 1 ? [] : [
		{ id: "way", kind: "pick", label: "way", value: last.sign,
			options: signs.map((w) => [w.sign, w.label]),
			set: (sign) => set(shape(sign, last.to)) },
		{ id: "way_to", kind: "pick", label: "to button",
			value: String(last.to), options: Array.from({ length: 8 },
				(_, i) => [String(i), String(i + 1)]),
			set: (to) => set(way_to(Number(to))) }];

	return [...simple, { id: "simai", kind: "text", label: "in simai",
		value: note.shape, set,
		tip: "signs and buttons one after another chain: -4q7-2" }];
}

/* what only this kind has */
function kind_fields(a: t_notes_ask, note: t_note): t_field[]
{
	const { chart } = a;

	/* 1. the arcades' long notes */
	if (note.kind === "slide")
		return way_fields(a, note);
	if (note.kind === "hold" && chart.game === "jubeat")
		return [{ id: "tail", kind: "pick", label: "tail from",
			value: note.shape || "0", options: Array.from({ length: 6 },
				(_, i) => [String(i), games_lane_name("jubeat",
					pen_tail_panel(note.lane, String(i)), 0)]),
			set: (shape) => a.change("a tail", (n) => ({ ...n, shape })) }];
	/* 2. a slider */
	if (note.kind === "slider")
		return [{ id: "slides", kind: "number", label: "slides", least: 1,
			most: 99, step: 1, value: note.hits, tip: "how often it is gone"
				+ " along: 2 is there and back",
			set: (to) => a.change("a slider's slides", (n) =>
			{
				const hits = Math.round(to);

				return { ...n, hits, to: n.at
					+ Math.round(((n.to - n.at) / n.hits) * hits) };
			}) },
		{ id: "curve", kind: "pick", label: "curve", value: note.shape,
			options: CURVES, set: (shape) => a.change("a slider's curve",
				(n) => pen_timed({ chart, step: BEAT_TICKS / a.snap },
					{ ...n, shape })) }];
	return [];
}

function field_fields(a: t_notes_ask, note: t_note): t_field[]
{
	const { game } = a.chart, [head] = note.path;
	/* 1. every point goes along with the first */
	const at = (id: "x" | "y", most: number): t_field =>
		({ id, kind: "number", label: id, least: 0, most, step: 1,
			value: head[id], set: (to) => a.change("moved notes", (n) =>
			{
				const by = to - n.path[0][id];

				return { ...n, path: n.path.map((p) => ({ ...p, [id]:
					Math.max(0, Math.min(most, p[id] + by)) })) };
			}) });

	/* 2. fruit only have a place across */
	if (!head || (game !== "osu" && game !== "catch"))
		return [];
	return [at("x", OSU_FIELD.w),
		...game === "osu" ? [at("y", OSU_FIELD.h)] : []];
}

export function panel_notes(a: t_notes_ask): t_group[]
{
	/* 1. nothing picked: no fields */
	const { chart, picked } = a, one = picked.length === 1 ? picked[0] : null;

	if (picked.length === 0)
		return [];
	const marks = GAMES[chart.game].marks.map((m): t_field =>
		({ id: `mark_${m.bit}`, kind: "check", label: m.label, tip: m.tip,
			value: shared(picked, (n) => (n.marks & m.bit) !== 0),
			set: (is_on) => a.change(m.label, (n) => ({ ...n,
				marks: is_on ? n.marks | m.bit : n.marks & ~m.bit })) }));
	const hits: t_field[] = picked.some((n) => n.kind !== "balloon") ? []
		: [{ id: "pops", kind: "number", label: "hits", least: 1, most: 999,
			step: 1, value: shared(picked, (n) => n.hits),
			set: (to) => a.change("a balloon's hits",
				(n) => ({ ...n, hits: Math.round(to) })) }];

	/* 2. what fits, from common to rare, then what can be done */
	return [{ id: "picked",
		title: one ? notes_say(one, chart.game) : `${picked.length} notes`,
		fields: [...one ? place_fields(a, one) : [], ...length_field(a),
			...lane_field(a), ...one ? kind_fields(a, one) : [],
			...one ? field_fields(a, one) : [], ...hits,
			...picked.every((n) => n.kind === "balloon") ? [] : marks,
			{ id: "flip", kind: "act", label: "flip", does: a.flip,
				tip: "as in a mirror; on a drum don is ka: Ctrl+H" },
			{ id: "twice", kind: "act", label: "copy after", does: a.twice,
				tip: "the same again right after them: Ctrl+D" },
			{ id: "remove", kind: "act", label: "delete", does: a.remove,
				tip: "Delete" }] }];
}
