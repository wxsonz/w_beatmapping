# CONTRACT: ui/files_desk/

## Job
Take in songs, charts, archives and saved work; keep the work; give out files.

## Publishes
- `files_desk_create(calls) -> { open(files), open_saved(id), changed(), save(), is_safe(), song() }`
- `files_out_create(parts) -> { cards(), toggle(chart, is_in), download(card), to_folder(card), refresh() }`

## Uses
- `core/files/`, `core/project/`, `core/tags/`, `core/zip/`, `ui/session/`, `ui/shelf/`, `ui/song_file/`

## Behaviours
- **B1** When a song is dropped that was worked on before, then it opens as it was left.
- **B2** When charts come with their song, together or one after the other, then the song opens with their timing, nothing is detected and nobody is asked how it is cut.
- **B3** When charts are dropped on an open song, then they are more difficulties, every note where it sounds; the first ones bring their timing.
- **B4** When something changed, then it is saved a moment later; when that fails it is said once, and `is_safe` is false.
- **B5** When a folder was written, then it is written again after every save, until that fails; the song only the first time.
- **B6** When another song is opened after a folder was written, then that folder is left alone.
- **B7** When a song is new, then its title and artist are what its file says, else the title is the file's name.
