// The keys that choose a game. One that is not ready yet, marked `wip` in
// index.html, asks first.
import { GAMES } from "../../core/games/index.ts";
import type { t_game } from "../../shared/index.ts";
import { dialog_ask } from "../dialog/index.ts";

export type t_game_row_parts =
{
	/* a key for each game, its id in data-game */
	readonly row: HTMLElement;
	/* the question, its title and its yes */
	readonly box: HTMLDialogElement;
	readonly title: HTMLElement;
	readonly yes: HTMLButtonElement;
};
export type t_game_row_calls =
{
	/* there are notes for it already */
	readonly is_written: (game: t_game) => boolean;
	readonly pick: (game: t_game) => void;
};
export type t_game_row = { readonly show: (game: t_game | null) => void };

export function game_row_create(
	parts: t_game_row_parts, calls: t_game_row_calls): t_game_row
{
	const keys = [...parts.row.children] as HTMLButtonElement[];
	const ask = dialog_ask(parts.box, parts.yes);
	/* 1. asked about, until something is written for it */
	const press = (key: HTMLButtonElement): void =>
	{
		const game = key.dataset.game as t_game;

		if (!key.classList.contains("wip") || calls.is_written(game))
		{
			calls.pick(game);
			return;
		}
		parts.title.textContent = `${GAMES[game].name} is not ready yet`;
		ask(() => calls.pick(game));
	};

	for (const key of keys)
		key.addEventListener("click", () => press(key));
	/* 2. the one that is chosen */
	return {
		show: (game) =>
		{
			for (const key of keys)
				key.ariaPressed = String(key.dataset.game === game);
		},
	};
}
