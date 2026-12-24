# FIELDS: shared fields (FLOW-9)

One row per field more than one folder reads. Change the row with the field.

| Field | Type | Unit | Writer | Readers | Meaning |
|---|---|---|---|---|---|
| `t_timing.offset` | integer | samples | ui/session | track, timing_bar, player | audio sample bar 1 starts at, negative = before the audio. Same as a `.tkc`'s `offset` |
| `t_timing.bpm` | number | quarter notes / min | ui/session | track, timing_bar, player | the song's tempo, `BPM_LO`..`BPM_HI` |
| `t_timing.tempos` | `t_tempo[]`: `tick`, `bpm` | ticks, BPM | ui/session | core/timing | the tempos after the first, in order |
| `t_timing.meters` | `t_meter[]`: `bar`, `num`, `den` | bars from 0 | ui/session | core/timing | the meter from a bar on; 4/4 before the first |
| `t_song.name` | string | - | ui/song_file | main | the audio file's name |
| `t_song.rate` | integer | Hz | ui/song_file | all | the file's own sample rate, never the sound card's |
| `t_song.mono` | Float32Array | -1..1 | ui/song_file | peaks, tempo, track | the channels' mean |
| `t_game` | `osu`, `taiko`, `catch`, `mania`, `tja`, `jubeat`, `maimai`, `sdvx` | - | ui/session | core/games, everything that shows notes | the game the chart is for |
| `t_tempo_result` | object | - | core/tempo | ui/song_worker, main | the timing found, or the code `tempo-no-beat` |
| `t_tempo_sure.bpm`, `.beat` | number | chance 0..1 | core/tempo | timing_bar, main | how likely the BPM is the charted one, and the offset on the beat and not half a beat off |
| `t_tempo_sure.bar` | number | chance 0..1 | core/tempo | timing_bar, search | how likely bar 1 starts on the beat a charter would start it on |
| `t_tempo_sure.doubt` | `t_tempo_doubt`: `double`, `half`, `changes` | - | core/tempo | main | what the BPM could be instead |
| `SURE` | number | chance | shared | timing_bar, main | from here on a chance is called sure (0.9) |
| `BPM_LO`, `BPM_HI` | number | BPM | shared | timing, timing_bar | the tempo range that can be set (10..1000) |
| `BAR_BEATS` | integer | beats | shared | track, player | beats in a bar of 4/4 |
| `BEAT_TICKS` | integer | ticks / beat | shared | notes, timing, pen, stage, board | a note's place is a whole number of these (20160) |
| `t_note.kind` | `t_note_kind` | - | ui/session (made by ui/pen, core/files) | core/notes, core/files, note, stage, board | what it is; `core/games` says which game has which |
| `t_note.at`, `.to` | integer | ticks from bar 1 | same | same | where it is, and where a long one ends (else = `at`) |
| `t_note.lane` | integer | from 0 | same | same | its column, panel, button or knob |
| `t_note.marks` | bits | - | same | same | switches: big, new combo, whistle, break...: `core/games` |
| `t_note.hits` | integer | hits | same | same | what pops a balloon; a slider's slides, 1 = no repeat |
| `t_note.shape` | string | - | same | same | a maimai slide's way in simai, a jubeat tail 0..5 |
| `t_note.path` | `t_point[]` | osu! px, or 0..50 for lasers; ticks from the note's start | same | same | the points of a note with a shape |
| `t_chart` | object | - | ui/session | core/files, everything that shows notes | one difficulty for one game: `name`, `level` (number), `keys` (mania columns), `rules` (numbers by core/games' id), `notes`, `effects`; TJA: `branches`, and `way`, the one that is shown |
| `t_branch`, `t_way`, `t_way_part` | object | tick | core/branches, core/files | core/files, core/project, ui/board, ui/stage, ui/panel | three ways through a stretch of a chart: `at`, `to`, `section` (tick, -1: none), `rule` (TJA's text), `ways` (notes and effects of each) |
| `t_meta` | object | `preview` in samples, -1 = none | ui/session | core/files | the song's title, artist, creator, tags |
| `t_effect` | `tick`, `speed`, `is_hot` | ticks, times | ui/session | core/files, stage | how fast notes come from here on, and kiai or go-go |
| `t_spot` | object | ticks, bars; `x`, `y` osu! px; `row` 0..1 | stage, board | pen, writing, main | where the pointer is in the song, on the lanes or the field, what is under it (`hit`), inside a box (`inside`), the ways it went over the lines (`trail`), and the section whose head it is on (`section`, ticks) |
| `t_point` | object | - | - | - | one point of `t_note.path` |
| `t_hand` | object | - | main | track, board, stage | the picture's cursor, and whether a drag writes |
