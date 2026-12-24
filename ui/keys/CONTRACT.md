# CONTRACT: ui/keys/

## Job
Know what every key does on every page, for the keyboard and for the help.

## Publishes
- `keys_find(table, event, page)`, `keys_list(list, table, page)`, `keys_name(key)`, `t_key`

## Behaviours
- **B1** When something is typed into, or a key would press the button or move the slider that has the focus, then it is not taken away from it.
- **B3** When Space is pressed in a number or a list, then it is the page's: neither needs it.
- **B2** When the help is shown, then it lists the keys of the page it was opened on, those that do the same together.
