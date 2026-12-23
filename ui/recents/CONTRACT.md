# CONTRACT: ui/recents/

## Job
List the songs that were worked on, to go on with one.

## Publishes
- `recents_show(list, saved, calls)`, `recents_when(ago_ms)`

## Behaviours
- **B1** When a song is pressed, then `open` is asked for it.
- **B2** When "forget" is pressed, then it asks "sure?"; only a second press forgets, and leaving it takes the question back.
