# CONTRACT: ui/tip/

## Job
Show the page's own tooltips.

## Publishes
- `tip_create(root, tip)`: from now on `tip` shows the `data-tip` of whatever in `root` is pointed at

## Behaviours
- **B1** When something with `data-tip` is pointed at, or reached with the keyboard, then its text shows under it, or over it where there is no room, always inside the window.
- **B2** When the pointer leaves or presses, then it goes.
- **B3** Nothing on the page has a `title`: the browser's own tooltip never shows.
