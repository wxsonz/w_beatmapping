// Which sections are the same part of the song, as the letters people write:
// A, B, A.
import { sections_mean } from "./sections_alike.ts";
import type { t_alike } from "./sections_alike.ts";

/* 4 of 5 pairs of sections this alike were given a close rhythm by
 * charters: decisions/018 */
const SAME = 0.5;
/* a single bar is like too many others, and so is a piece of a long one */
const BARS_LEAST = 2;
const SHARE_LEAST = 0.5;

type t_part = { readonly from: number; readonly bars: number };

/* bar by bar from both starts, as far as the shorter one goes */
function likeness(alike: t_alike, a: t_part, b: t_part): number
{
	const bars = Math.min(a.bars, b.bars), longer = Math.max(a.bars, b.bars);

	if (bars < BARS_LEAST || bars < SHARE_LEAST * longer)
		return 0;
	return sections_mean(Array.from({ length: bars },
		(_, i) => alike[a.from + i]?.[b.from + i] ?? 0));
}

/* a letter for each section; "" for one that never comes back. `alike` may
 * end before the song does: its fade is like nothing */
export function sections_letters(alike: t_alike, cuts: readonly number[],
	bars: number): string[]
{
	/* 1. each to the group it is most like, else it begins its own */
	const parts = cuts.map((from, i) =>
		({ from, bars: (cuts[i + 1] ?? bars) - from }));
	const groups: number[][] = [];

	parts.forEach((part, i) =>
	{
		const like = groups.map((group) => sections_mean(
			group.map((k) => likeness(alike, parts[k], part))));
		const best = like.indexOf(Math.max(...like));

		if (best >= 0 && like[best] >= SAME)
			groups[best].push(i);
		else
			groups.push([i]);
	});
	/* 2. letters for those with more than one, in order */
	const again = groups.filter((group) => group.length > 1);

	return parts.map((_, i) =>
	{
		const at = again.findIndex((group) => group.includes(i));
		const round = Math.floor(at / 26);
		const number = round > 0 ? String(round + 1) : "";

		return at < 0 ? "" : String.fromCharCode(65 + at % 26) + number;
	});
}
