// Patterns used again: a song's parts come back, and so do their notes.
import type { t_note } from "../../shared/index.ts";

/* a section in ticks; those with the same letter are the same part of the
 * song, "" is like none */
export type t_part =
	{ readonly at: number; readonly to: number; readonly letter: string };

function notes_in(notes: readonly t_note[], part: t_part): t_note[]
{
	return notes.filter((n) => n.at >= part.at && n.at < part.to);
}

/* what is written in one part, copied to every empty one with its letter: from
 * the nearest, the one before if two are as near. What has notes stays as it
 * is. `filled`: which got some */
export function notes_reuse(notes: readonly t_note[],
	parts: readonly t_part[]): { notes: t_note[]; filled: number[] }
{
	/* 1. what each has; a long note that reaches in takes its room */
	const own = parts.map((part) => notes_in(notes, part));
	const is_free = parts.map((part) =>
		!notes.some((n) => n.at < part.to
			&& (n.at >= part.at || n.to > part.at)));
	const filled: number[] = [], more: t_note[] = [];

	/* 2. each empty one asks its nearest twin */
	parts.forEach((part, i) =>
	{
		const [twin] = parts.map((_, k) => k)
			.filter((k) => is_free[i] && part.letter !== ""
				&& parts[k].letter === part.letter && own[k].length > 0)
			.sort((a, b) => Math.abs(a - i) - Math.abs(b - i) || a - b);
		const by = twin === undefined ? 0 : part.at - parts[twin].at;
		const copies = twin === undefined ? [] : own[twin]
			.map((n) => ({ ...n, at: n.at + by, to: n.to + by }))
			.filter((n) => n.at < part.to && n.to <= part.to);

		if (copies.length > 0)
			filled.push(i);
		more.push(...copies);
	});
	if (filled.length === 0)
		return { filled, notes: [...notes] };
	return { filled, notes: [...notes, ...more]
		.sort((a, b) => a.at - b.at || a.lane - b.lane) };
}
