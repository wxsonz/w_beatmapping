# CONTRACT: ui/charts_bar/

## Job
Show the song's difficulties and which one is worked on.

## Publishes
- `charts_bar_create(parts, calls) -> { show(charts, at) }`, `charts_bar_name(chart)`

## Behaviours
- **B1** When a difficulty is picked, or one more, a copy or one less is wanted, then it is asked for through `calls`; the list shows what it is given.
