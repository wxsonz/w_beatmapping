# CONTRACT: ui/game_row/

## Job
The keys that choose a game, and the question before one that is not ready.

## Publishes
- `game_row_create(parts, calls) -> { show(game) }`

## Uses
- `core/games/` for the names, `ui/dialog/` for the question

## Behaviours
- **B1** When a game is shown, then its key is the one that is pressed.
- **B2** When a key with the class `wip` is pressed and nothing is written for its game yet, then it is asked first, and only a yes picks it.

## Not promised
- Which games are ready: `ui/index.html` says so.
