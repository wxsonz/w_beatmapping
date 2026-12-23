# CONTRACT: ui/search/

## Job
Run the searches for the tempo and for the sections, and show how they end.

## Publishes
- `search_create(parts) -> { tempo(), sections(), verdict(), forget() }`

## Uses
- `ui/song_worker/`, `ui/session/`, `ui/timing_bar/`, `ui/track/`, `ui/board/`

## Behaviours
- **B1** When a search ends, then what it found is one change that can be taken back.
- **B2** When another song is open by then, or the timing the sections were searched with is another one, then the answer is thrown away.
- **B3** When nothing was found, then the track says so in its own way and the words say what to do.
