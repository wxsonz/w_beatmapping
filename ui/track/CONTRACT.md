# CONTRACT: ui/track/

## Job
Show the song as one track to move around in.

## Publishes
- `track_create(canvas, scroll_bar, calls) -> t_track`: `open(song, peaks)`, `set_timing(t)`, `set_sections(cuts, roles)`, `set_mark(mark)`, `set_hand(hand)`, `fit()`, `blink()`, `fail()`, `blocks()`, `show(sample)`, `set_head(sample, follow)`, `view()`
- `TRACE_ROUND_S`, `TRACE_DOT_S`, `TRACE_TAIL_S`, `TRACE_MIDDLE`: when and where the empty screen shows only the dot, for the page's tests

## Uses
- `core/peaks/`, `core/timing/`; asks for changes through `calls` (`set_offset`, `click`, `point`, `grab_cut`, `move_cut`), never makes them (FLOW-2); `calls.look` (`t_look`) is every colour it draws with

## Behaviours
- **B1** When bar 1's line or its tag is dragged, then the new offset is asked for at every move; one pixel is `per_px` samples. Within 9 px of a resting playhead it is exactly on it, unless Shift is held; on it, its tag has the playhead's colour.
- **B2** When the track is dragged elsewhere, the wheel turned or the bar moved, then the view scrolls and the timing stays.
- **B3** When Ctrl is held with the wheel, then it zooms, from the whole song to 20 px a sample, and the sample under the pointer stays there.
- **B4** When the track is clicked, then `click` gets that sample; a press that moved, in any direction, is not a click.
- **B5** When the playhead leaves the view while following, then the next page is shown.
- **B6** When a song is open and nothing changes, then nothing is drawn.
- **B7** When no song is open, then a dot stands in the middle and once a second bursts into a pair of notes for a fifth of a second, a little different each time; with a song, the grid's upright lines are its beats and bars.
- **B8** When a song is opened, then the same dot draws its waveform from left to right in 1.3 s; it can be used meanwhile.
- **B9** When `calls.is_still()`, then the trace is a still line and a song is there at once.
- **B10** When the zoom changes, then each kind of line (beat, bar, 2, 4, 8 bars, ...) and its numbers fade in with the room between its lines: no kind pops in, none is too dense to look at, and every 8th bar is the strongest.
- **B11** When it is given sections, then a ribbon over the waveform shows a block for each with its number and its role, or its length while that is not known, and bar 1 cannot be dragged. Its cuts can be dragged from bar to bar anywhere on the strip if the hand `grabs_cuts`; then the cursor is `move_x`, else the hand's own. `set_mark` shows the cut or join a click would make over the whole height.
- **B12** When there is room between the samples, then each is a dot and the line between them gets finer and fainter; bar 1's line has a larger dot on the sample it starts at. An offset is always on a dot: there is nothing finer in the file.
- **B13** When sections were found (`blink`), then the ribbon blinks three times, not when `is_still()`.
- **B14** When a search failed (`fail`), then the dot draws a dizzy face that shakes its head for 2 s; it stands still when `is_still()`.
- **B15** When sections are shown, then the bar numbers are larger, and the waveform keeps to the part under the ribbon.
