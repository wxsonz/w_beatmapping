# CONTRACT: core/tempo/

## Job
Find a song's tempo with the bar to start from.

## Publishes
- `tempo_detect({ mono, rate }) -> t_tempo_result`

## Behaviours
- **B1** When a song keeps one tempo, then `bpm` is that tempo, half of it or double it.
- **B2** When there are softer hits between the beats, then the offset is on the harder ones.
- **B3** When the song starts with silence, then the offset is in the first bar of the sound, also when the silence is a faint noise or a much quieter lead-in.
- **B6** When the hats between the beats are louder than the drum, then the offset is still on the drum.
- **B8** When the sound starts inside a bar, then the offset is the start of the next one: where the chords, the bass and the sound change, also when they do it half a beat early.
- **B7** When the answer could be wrong, then `sure` says so: `bpm`, `beat` and `bar` are chances, `doubt` is what else the BPM could be. A tempo that changes gets at most 0.4.
- **B4** When the audio is silent, empty or shorter than 8 s, then the code is `tempo-no-beat`.
- **B5** When it is run twice, then the answer is the same.

## Limits of this contract
- Not promised: bars of another length than 4 beats; the right one of a tempo and its double; anything but the main tempo of a song that changes it.
- Costs about a second: it runs in a worker (`ui/song_worker/`).
- How often it is right on real songs: `npm run truth -- <folder of TJA songs>`; the numbers are in decisions/003 and 020.
