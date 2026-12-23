# CONTRACT: core/tags/

## Job
Read the title and the artist out of a song's file.

## Publishes
- `tags_read(bytes) -> { title, artist }`, each "" when the file does not say

## Behaviours
- **B1** When it is an MP3 with ID3v2 (2.2, 2.3 or 2.4), a FLAC, or an Ogg with Vorbis or Opus in it, then its title and artist are read, in any of the encodings those have.
- **B2** When it has several artists, then all of them are said, with commas.
- **B3** When the tags are broken, cut short, or not there, then the answer is "", and it ends.
