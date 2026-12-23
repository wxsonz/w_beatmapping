# CONTRACT: core/project/

## Job
Turn the work on a song into text that can be saved, and back.

## Publishes
- `project_pack(work) -> string`, `project_unpack(text) -> t_project | null`

## Behaviours
- **B1** When work is packed and unpacked, then it is the same.
- **B2** When parts of the text are missing or wrong, then the rest is kept: a note of an unknown kind is left out, a number that is none gets its usual value.
- **B3** When the text is no work of this page, or of a later version, then the answer is null.
