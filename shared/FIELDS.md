# FIELDS: shared fields (FLOW-9)

One row per field more than one folder reads. Change the row with the field.

| Field | Type | Unit | Writer | Readers | Meaning |
|---|---|---|---|---|---|
| `t_timing.offset` | integer | samples | ui/session | track, timing_bar, player | audio sample bar 1 starts at, negative = before the audio. Same as a `.tkc`'s `offset` |
| `t_timing.bpm` | number | quarter notes / min | ui/session | track, timing_bar, player | the song's tempo, `BPM_LO`..`BPM_HI` |
| `t_song.name` | string | - | ui/song_file | main | the audio file's name |
| `t_song.rate` | integer | Hz | ui/song_file | all | the file's own sample rate, never the sound card's |
| `t_song.mono` | Float32Array | -1..1 | ui/song_file | peaks, tempo, track | the channels' mean |
| `t_game` | `osu`, `taiko`, `catch`, `mania`, `tja` | - | ui/session | main | the game the chart is for: osu!'s four modes, or a `.tja` |
| `t_tempo_result` | object | - | core/tempo | ui/song_worker, main | the timing found, or the code `tempo-no-beat` |
| `t_tempo_sure.bpm`, `.beat` | number | chance 0..1 | core/tempo | timing_bar, main | how likely the BPM is the charted one, and the offset on the beat and not half a beat off |
| `t_tempo_sure.doubt` | `t_tempo_doubt`: `double`, `half`, `changes` | - | core/tempo | main | what the BPM could be instead |
| `SURE` | number | chance | shared | timing_bar, main | from here on a chance is called sure (0.9) |
| `BPM_LO`, `BPM_HI` | number | BPM | shared | timing, timing_bar | the tempo range that can be set (10..1000) |
| `BAR_BEATS` | integer | beats | shared | track, player | beats in a bar (4) |
| `BEAT_TICKS` | integer | ticks / beat | shared | notes, timing, pen, lane, board | a note's place is a whole number of these (20160) |
| `t_note.kind`, `.is_big` | `t_note_kind`: `don`, `ka`, `roll`, `balloon`; boolean | - | ui/session (made by ui/pen) | notes, note, lane, board, main | what it is |
| `t_note.at`, `.to` | integer | ticks from bar 1 | ui/session | same | where it is, and where a roll or balloon ends (else = `at`) |
| `t_note.hits` | integer | hits | ui/session | same | what pops a balloon, 0 for the others |
| `t_spot` | object | ticks, bars | lane, board | pen, main | where the pointer is in the song |
| `t_hand` | object | - | main | track, board, lane | the picture's cursor, and whether a drag writes |
