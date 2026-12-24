# CONTRACT: core/games/

## Job
Say what each game has: its notes, lanes, switches, numbers and difficulty names.

## Publishes
- `GAMES`, `GAME_IDS`, `games_kind(game, kind)`, `games_lanes(game, keys)`, `games_lane_name(game, lane, keys)`, `games_voice(game, note)`, `games_note(note)`, `games_tool(game, tool)`, `games_tool_on(game, tool, lane)`, `games_tool_at(game, tool, lane)`, `games_type_keys(game, keys)`, `games_hand_keys(game)`, `games_long_of(game, tool)`, `games_fit(game, kind, lane)`, `games_rows(game, keys)`, `games_row_of(game, keys, note)`, `games_row_at(game, keys, share)`
- `MARK`, `SDVX`, `MAIMAI`, `OSU_FIELD`

## Behaviours
- **B1** When two kinds or switches of a game are looked at, then their keys differ, so that the keyboard picks each.
- **B2** When a game has lanes, then each has a name of its own to be read aloud.
- **B4** When a tool points at a lane its kind cannot be on, then `games_fit` gives the nearest it can.
- **B5** When a lane is turned into a row and back, then it is the same lane.
- **B3** When two notes have the same voice, then they cannot be at the same time; slides that leave one button different ways can.
- **B6** When keys that write are asked for, then they are the ones the game is played with, and no tool or switch of that game has one of them.
- **B7** When a tap or a hold is on a lane its kind cannot be on, then `games_tool_on` gives the kind that can, as long as that one.
