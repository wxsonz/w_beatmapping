# CONTRACT: ui/steps/

## Job
Turn from page to page, and show where that is on the way to a chart.

## Publishes
- `STEPS`, `t_step`; `steps_create(parts, turn) -> t_steps`: `now()`, `go(page)`, `allow(is_ok)`

## Behaviours
- **B1** When a page is shown, then the large keys name the page before and the one after; where there is none, the key is gone.
- **B2** When a large key is pressed, then `turn` is asked for that page; only `go` shows it.
- **B3** When a page is shown, then its lamp is lit and those before it are marked done.
- **B4** When it goes on or back, then `data-way` says so, and the new page comes in from that side (theme.css).
