# CONTRACT: ui/shelf/

## Job
Keep the songs that were worked on in the browser.

## Publishes
- `shelf_create(indexedDB) -> t_shelf`: `list()`, `save(one)`, `keep(id, file)`, `song(id)`, `drop(id)`

## Behaviours
- **B1** When work is saved, then it is in `list()` after the page is loaded again, the last one first, and `song()` gives its file back.
- **B2** When the browser has no store or it is full, then `save` and `keep` answer false and nothing breaks.
