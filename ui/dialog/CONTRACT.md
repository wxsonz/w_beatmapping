# CONTRACT: ui/dialog/

## Job
Open and close a window over the page.

## Publishes
- `dialog_create(box, key) -> { toggle() }`

## Behaviours
- **B1** When its key is pressed, then it opens and has the focus; Escape, a press beside it or a `data-close` key in it closes it and the focus is back on its key.
