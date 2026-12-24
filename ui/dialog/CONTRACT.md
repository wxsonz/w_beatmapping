# CONTRACT: ui/dialog/

## Job
Open and close a window over the page.

## Publishes
- `dialog_create(box, key) -> { toggle() }`
- `dialog_ask(box, yes) -> ask(does)`

## Behaviours
- **B1** When its key is pressed, then it opens and has the focus; Escape, a press beside it or a `data-close` key in it closes it and the focus is back where it was before.
- **B2** When something is asked, then it is done only when `yes` is pressed.
