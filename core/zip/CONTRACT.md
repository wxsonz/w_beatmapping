# CONTRACT: core/zip/

## Job
Put files into a zip archive and take them out.

## Publishes
- `zip_write(files) -> Uint8Array`, `zip_read(bytes) -> files | null`, `zip_crc(bytes)`

## Behaviours
- **B1** When files are written, then any zip program opens them, with their UTF-8 names; the same files make the same bytes.
- **B2** When an archive is read, then packed files come out as they went in.
- **B3** When it is no archive, or a broken one, then the answer is null.
