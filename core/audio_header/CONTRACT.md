# CONTRACT: core/audio_header/

## Job
Read the sample rate out of an audio file's bytes.

## Publishes
- `audio_header_rate(bytes) -> Hz`: WAV, Ogg Vorbis or Opus, FLAC, MP3; 0 for anything else

## Behaviours
- **B1** When the file is one of those, then the rate in its header is the answer.
- **B2** When an MP3 starts with an ID3 tag, then the tag is skipped (a cover picture holds bytes that look like a frame).
- **B3** When the file is empty, cut short or something else, then the answer is 0, never a throw.

## Limits of this contract
- Trusts: nothing; the bytes come from outside. No fuzz target yet (PROOF-11): B3's test cuts and scrambles real headers.
