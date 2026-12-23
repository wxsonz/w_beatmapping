# CONTRACT: ui/song_file/

## Job
Turn an audio file into a decoded song.

## Publishes
- `song_file_read(file) -> t_song_file`: the `t_song`, plus the `AudioBuffer` to play

## Uses
- `core/audio_header/`: `audio_header_rate()`

## Behaviours
- **B1** When the file is audio, then the song is at the file's own rate, so a sample here is a sample there.
- **B2** When it is not audio, or the browser cannot decode it, then the code is `song-not-audio`.

## Limits of this contract
- **MP3 delay**: decoders may disagree about the silence an encoder adds at the start. Checked 2026-12-23 with one MP3 made by ffmpeg: Chromium starts it on the same ms as the WAV and Ogg of the same sound. Not checked: MP3s without that encoder's tag, Firefox, and the drum game's own decoder.
- Memory: a 4 minute song is about 130 MB while open (stereo and mono, 32-bit).
