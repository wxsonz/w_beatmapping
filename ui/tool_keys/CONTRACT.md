# CONTRACT: ui/tool_keys/

## Job
Keep one key of a row down.

## Publishes
- `tool_keys_create(row, picked) -> t_tool_keys`: `show(value)`

## Behaviours
- **B2** When keys come or go in the row, then those there now are heard.
- **B1** When a key is pressed, then `picked` gets its value; it goes down only when `show` says so.
