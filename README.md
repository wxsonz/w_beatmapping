# w_oditor
A chart editor for rhythm games, in the browser: osu! (all modes) and TJA first, IIDX probably next (decisions/005). So far: the timing, the game, the sections, and notes for osu!taiko and TJA. Nothing is saved or exported yet.

Run: `npm install` once, then `npm start` and open <http://127.0.0.1:8137/>
Check everything: `npm run check` (needs `chromium` on PATH)
To share it: `npm run build`, then put `dist/` on any static host.

## What works
Step 1, the timing of a song:
- open an audio file or drop it on the page: its BPM and first beat are found, each with how sure it is
- drag **BAR 1** or type the offset; type the BPM; or roll the wheel over either (Shift: tenths)
- the wheel or a drag scrolls, Ctrl+wheel zooms down to single samples
- a click moves the playhead; Space plays, with a click on every beat
- the knob at the top right is the volume, the small one under the metronome is the tick alone; the LEDs next to it show how loud it is

Step 2, **next**: pick the game: osu!, osu!taiko, osu!catch, osu!mania or TJA

Step 3, the sections: **auto sectionize**, or 8 bars each to skip it
- they fall onto the board under the strip; its three keys arrange them: one line, rows, boxes
- three tools, and the pointer looks like the one in hand: **listen** (V) plays from a click, **cut** (C) cuts at the nearest bar, **join** (J) takes the nearest cut away; all of them work on the strip and on the board
- a drag moves a cut on the strip
- **bars each** cuts the whole song into another length; **auto sectionize** cuts where the song changes
- Enter cuts at the playhead, also while the song plays; left and right jump between sections; Ctrl+wheel zooms the board

Step 4, the notes (osu!taiko and TJA): the lane on top is the drum game's, the board under it is the whole song, the strip at the bottom is for moving around
- **don** (D), **ka** (K): click to write, drag to move; **big** (G); **roll** (R), **balloon** (B): drag to where it ends; **erase** (E), or the right button with any tool
- **snap** is how many parts of a beat notes can be on; left and right or the wheel on the lane go one part on
- the drum plays along
- **undo** or Ctrl+Z takes back what was done on the page

## Next
- notes for the other games; selecting and copying notes
- export: osu! `.osz`, and `.tkc` straight into the drum game (decisions/002)

Nothing is saved yet: a reload starts over.

## Layout
```
shared/     types and limits more than one folder uses; FIELDS.md
core/       pure: tempo/ peaks/ timing/ sections/ notes/ fft/ audio_header/
ui/         the page; theme.css is its look, main.ts wires it: song_file/ session/ track/ board/ lane/ note/ pen/ pen_bar/ tool_keys/ steps/ words/ beat_light/ timing_bar/ player/ knob/ strip/ meter/ tip/ song_worker/
cursors/    the tools as pictures, on their keys and as the pointer
fonts/      two OFL fonts, bundled into the look
tests/      the same tree; ui/main/ runs the built page in Chromium
tools/      build, dev server, tempo_truth, check/
decisions/  why it is shaped like this
```

## Not ours
The osu! mode icons are redrawn from [ppy/osu-resources](https://github.com/ppy/osu-resources), CC BY-NC 4.0: w_oditor may not be sold while they are in it. The fonts: `fonts/README.md`.
