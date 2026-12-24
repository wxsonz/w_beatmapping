# CONTRACT: ui/song_worker/

## Job
Run `core/tempo/` and `core/sections/`'s search off the page's thread.

## Publishes
- `song_worker_tempo(start, song) -> Promise<t_tempo_result | null>`, `song_worker_sections(start, song, timing) -> Promise<t_sections_found | null>`
- `worker_entry.ts`: the bundle `dist/song_worker.js`

## Behaviours
- **B1** When asked, then the page keeps drawing while the worker runs, and the worker ends with its answer.
- **B2** When the worker cannot start or breaks, then the answer is null: the page never waits for ever.

## Limits of this contract
- Not promised: that the song asked about is still open when the answer comes. The caller checks.
