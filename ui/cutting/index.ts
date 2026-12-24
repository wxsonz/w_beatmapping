// The sections page: what the pointer and the keys do to the cuts, on the
// strip and on the board alike.
import
{
	SECTION_ROLES, sections_aim, sections_bar_at, sections_bars,
	sections_jump,
} from "../../core/sections/index.ts";
import type { t_cut_tool, t_mark, t_role } from "../../core/sections/index.ts";
import { timing_bar_at } from "../../core/timing/index.ts";
import type { t_key } from "../keys/index.ts";
import type { t_player } from "../player/index.ts";
import type { t_session_owner } from "../session/index.ts";

export type t_cutting_parts =
{
	readonly session: t_session_owner;
	readonly player: t_player;
	/* what a click would do is shown there; null: nothing */
	readonly mark: (mark: t_mark | null) => void;
	/* another tool is in the hand */
	readonly shown: (tool: t_cut_tool) => void;
	/* the strip scrolls to a sample */
	readonly show: (sample: number) => void;
	readonly play_from: (sample: number) => void;
	readonly say: (what: string) => void;
	/* for each section the part of the song it is, "": like no other */
	readonly letters: () => readonly string[];
	/* and what it is in the song's form, "": nobody knows */
	readonly roles: () => readonly string[];
};
export type t_cutting_desk =
{
	readonly tool: () => t_cut_tool;
	readonly set_tool: (tool: t_cut_tool) => void;
	readonly point: (bar: number | null) => void;
	readonly click: (bar: number, sample: number) => void;
	/* the section a bar is in gets the next name there is */
	readonly rename: (bar: number) => void;
	/* the playhead to the next section, or back */
	readonly jump: (by: 1 | -1) => void;
	readonly keys: readonly t_key[];
};

export function cutting_create(p: t_cutting_parts): t_cutting_desk
{
	const h: { tool: t_cut_tool } = { tool: "cut" };
	const aim = (bar: number): t_mark | null =>
	{
		const { song, cuts, timing } = p.session.now();

		return song && sections_aim(h.tool, cuts,
			sections_bars(timing, song.rate, song.mono.length), bar);
	};
	const bar_now = (): number =>
	{
		const { song, timing } = p.session.now();

		return song
			? sections_bar_at(timing, song.rate, p.player.head()) : 0;
	};
	const point = (bar: number | null): void =>
		p.mark(bar === null ? null : aim(bar));
	const set_tool = (tool: t_cut_tool): void =>
	{
		h.tool = tool;
		p.shown(tool);
		p.say(tool);
	};
	/* 1. a cut at the playhead, or the one there taken away */
	const set_here = (is_cut: boolean): void =>
	{
		const { cuts } = p.session.now(), bar = Math.round(bar_now());
		const is_done = bar <= 0 || cuts.includes(bar) === is_cut;

		if (!is_done)
			p.session.toggle_cut(bar);
		const [was, now] = is_cut ? ["a cut", "cut"] : ["no cut", "joined"];

		p.say(is_done ? `${was} at bar ${bar + 1} already`
			: `${now} at bar ${bar + 1}`);
	};
	const name = (bar: number, role: t_role | null): void =>
	{
		const { cuts } = p.session.now();
		/* before bar 1 it is the first one's */
		const at = Math.max(0, cuts.findLastIndex((c) => c <= bar + 1e-6));
		const was = SECTION_ROLES.findIndex((one) => one === p.roles()[at]);
		const now = role ?? SECTION_ROLES[(was + 1) % SECTION_ROLES.length];

		p.session.name_cut(cuts[at], now);
		p.say(`section ${at + 1}: ${now}`);
	};
	const jump = (by: 1 | -1): void =>
	{
		const { song, cuts, timing } = p.session.now();

		if (!song)
			return;
		const bar = sections_jump(cuts, bar_now(), by);
		const at = Math.max(0, timing_bar_at(timing, song.rate, bar));

		p.player.seek(at);
		p.show(at);
		const at_cut = cuts.indexOf(bar), letter = p.letters()[at_cut];

		p.say([`section ${at_cut + 1}`, p.roles()[at_cut],
			letter && `part ${letter}`, `bar ${bar + 1}`]
			.filter(Boolean).join(", "));
	};
	/* 2. the keys: a step by bar for those who cut without a pointer */
	const by_bar = (by: 1 | -1): void =>
	{
		const { song, timing } = p.session.now();
		const bar = Math.max(0, by > 0 ? Math.floor(bar_now() + 1 + 1e-6)
			: Math.ceil(bar_now() - 1 - 1e-6));

		if (!song)
			return;
		p.player.seek(Math.max(0, timing_bar_at(timing, song.rate, bar)));
		p.say(`bar ${bar + 1}`);
	};
	const key = (code: string, says: string, does: () => void,
		more: Partial<t_key> = {}): t_key =>
		({ pages: ["sections"], code, says, does, ...more });

	return {
		tool: () => h.tool, set_tool, point, jump,
		rename: (bar) => name(bar, null),
		click: (bar, sample) =>
		{
			const mark = aim(bar);

			if (h.tool === "listen")
				p.play_from(sample);
			else if (mark)
				p.session.toggle_cut(mark.bar);
			point(bar);
		},
		keys: [
			key("KeyV", "listen: click a place to play from there",
				() => set_tool("listen")),
			key("KeyC", "cut: click a bar to cut there", () => set_tool("cut")),
			key("KeyJ", "join: click a cut to take it away",
				() => set_tool("join")),
			key("Enter", "cut at the playhead, also while it plays",
				() => set_here(true)),
			key("Delete", "take the cut at the playhead away",
				() => set_here(false)),
			key("Backspace", "take the cut at the playhead away",
				() => set_here(false)),
			...SECTION_ROLES.map((role, i) => key(`Digit${i + 1}`,
				`this section is: ${SECTION_ROLES.join(", ")}`,
				() => name(bar_now(), role))),
			key("ArrowLeft", "one bar back or on", () => by_bar(-1),
				{ repeats: true }),
			key("ArrowRight", "one bar back or on", () => by_bar(1),
				{ repeats: true }),
			key("ArrowUp", "the section before or after", () => jump(-1),
				{ repeats: true }),
			key("ArrowDown", "the section before or after", () => jump(1),
				{ repeats: true }),
		],
	};
}
