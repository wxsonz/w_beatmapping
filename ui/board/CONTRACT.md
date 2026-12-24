# CONTRACT: ui/board/

## Job
Show a song's sections laid out, to arrange, to cut, to write notes on and to listen to.

## Publishes
- `board_create(canvas, calls) -> t_board`: `open(song, peaks)`, `set_sections(timing, cuts, parts)`, `fall()`, `arrange(kind)`, `set_written(written)`, `set_mark(mark)`, `set_hand(hand)`, `set_head(sample, follow)`
- `t_arrangement`: `line`, `rows`, `boxes`

## Uses
- `core/peaks/`, `core/sections/`, `core/timing/`, `ui/note/`, `t_ghost` of `ui/pen/`; `t_look` of `ui/track/`; `calls.blocks()` says where the strip over it shows the sections

## Behaviours
- **B1** When arranged as a line, then all sections are side by side and it scrolls sideways; as rows, one section is one row and a bar is as wide in all of them; as boxes, one section is one box and one bar one line.
- **B2** When a song gets its first cuts, or `fall()` is called, then each section falls out of its block on the strip, one after the other, in a soft light with its colours apart, and lands in its place.
- **B3** When the cuts or the arrangement change, then every section slides from where it was.
- **B4** When its hand does not write, then a click tells where in the song it was and a drag moves the board. When it writes, then `press`, `drag` and `release` are told, and only the middle button moves the board; let go where it was, it is a click. The wheel scrolls, with Alt it asks for another grid.
- **B5** When the playhead enters a section, then that one is lit and brought into sight; one larger than the window is turned like a page while it plays.
- **B6** When nothing changes, then nothing is drawn.
- **B7** When `calls.is_still()`, then nothing falls or slides: it is there.
- **B8** It fills whatever size its canvas has.
- **B9** When Ctrl is held with the wheel, then it zooms in to one sample a px, and what is under the pointer stays there. Heights follow only a little. Arranging it goes back to no zoom.
- **B10** When a mark is set, then the cut it stands for is a dashed line (across a box, down a row), a join a frame around the two sections.
- **B12** When a game has lanes, then each line has a row for each, and is higher.
- **B13** When a box is drawn with "pick", then `drag` gets the notes that are seen in it, over as many lines as it touches.
- **B11** When something is written, then the notes are on their beats, a roll goes on on the next line, and the grid's lines come in with the room between them.
- **B15** When a chart has branches, then their bars have a band, with the way that is shown in words.
- **B14** When only the playhead or the pointer moved, then the picture of the sections and their notes is copied, not drawn again. Scrolled up or down, only what comes into sight is drawn.
- **B16** However it is arranged and zoomed, there is room before a line's first beat for a big note.
- **B17** When something is dragged, then `trail` says every line it went over and from where to where. A stroke that starts straight down stays on its beat. Held near an edge, the board comes along.
- **B19** When sections are the same part of the song, then their heads have the same letter; its head also says what it is in the song's form, and a chorus has a brighter plate.
- **B18** When the pointer is on a section's head, then the spot has that `section`, and the head is lit with `calls.head_says()`.
