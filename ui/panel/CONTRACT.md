# CONTRACT: ui/panel/

## Job
Show fields for what is picked, for the chart, the place and the song.

## Publishes
- `panel_create(root) -> { show(groups) }`, `t_field`, `t_group`
- `panel_notes(ask)`, `panel_chart(chart, set)`, `panel_here(ask)`, `panel_branch(ask)`, `panel_meta(meta, by)`: the groups for each

## Uses
- `core/branches/`, `core/timing/`, `core/games/`, `core/ways/`, `ui/pen/`; asks for changes through the fields' `set` (FLOW-2)

## Behaviours
- **B1** When the same fields are shown again, then only their values change; the focus and what is being typed stay.
- **B2** When notes do not agree on a value, then the field is empty or half on; setting it sets all of them.
- **B3** When a number is typed that is none, then the old one is back; one out of range is held to it.
- **B5** When the chart is a TJA, then a section can get three ways, and which one is shown, what decides it and whether it stays can be set.
- **B4** When something is set for a place, then it holds from there on, and is in the list of changes, where it can be gone to and taken away.
