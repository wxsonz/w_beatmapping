# w_beatmapping
A chart editor for rhythm games, in the browser: osu!taiko and TJA first, the other osu! modes, jubeat, maimai and SDVX in progress. Nothing is uploaded.

**[Try it in the browser](https://wxsonz.github.io/w_beatmapping/)**: drop a song on the page, nothing to install.

![The notes page: the taiko lane on top, under it the whole song, a row for each section](.github/notes.png)

Run: `npm install` once, then `npm start` and open <http://127.0.0.1:8137/>
Check everything: `npm run check` (needs `chromium` on PATH)
To share it: a push to `main` puts it on GitHub Pages (`.github/workflows/pages.yml`). Elsewhere: `npm run build`, then put `dist/` on any static host.

## What works
Drop a song, a chart, or both. Five pages, **next** and **back** turn them; **?** lists every key of the page.
1. **Timing**: the BPM and the first beat are found, each with how sure it is; drag BAR 1, type or roll the numbers
2. **Game**: a song can have charts for several games. Only osu!taiko and TJA partly work so far; the others can be tried, but are dimmed, marked WIP, and ask first
3. **Sections**: **auto sectionize**, 8 bars each, or cut by hand with listen, cut and join
4. **Notes**: the game's own view, the whole song beside or under it, and the details of what is selected
   - a tool on each mouse button: don and ka, tap and hold, circle and slider; a right click on a tool puts it on the right button. The same note again takes it away
   - drag to paint, along a line or straight down over many sections; **snap** (or Alt+wheel) says how many parts of a beat; Shift is one big note
   - a click on a section's number fills it, a note on every beat; **the section** and **the song** do that from any place (A)
   - each section is called what it is in the song's form (intro, verse, break, chorus, outro), a guess that a click on its number changes
   - sections that sound alike have the same letter: **reuse patterns** (Ctrl+Shift+D) copies a written one to the empty ones with its letter, to be varied from there
   - **select** (S, or hold Ctrl): click, box, Shift adds; drag, stretch; copy, paste, copy after, flip. The middle button plays from there
   - the details: exact numbers for notes; tempo, meter, note speed and kiai from the playhead on
   - by keyboard, typed like words: the keys the game is played with (D F J K on a drum, digits for lanes, the square from 1 to V for jubeat) write and go one step on, together they are a chord, held with right they are a long note, Backspace takes the last one back; also while it plays (at 0.25 to 1 times the speed)
5. **Export**: `.osz`, TJA, memon, simai, K-Shoot MANIA, A Drum Game, or the whole work as `.wod`; as a download, or into a folder that is kept up to date (not in Firefox: it lets no page write into folders)

Work is saved in the browser by itself; the start page lists it. Undo and redo go back over everything, on every page. **options** has less light and motion, more contrast, and colours for colour-blind eyes.

## Not yet
IIDX; storyboards and key sounds.

## Layout
```
shared/     types and limits more than one folder uses; FIELDS.md
core/       pure: games/ (what each game has) notes/ branches/ timing/ sections/ curve/ ways/ files/ (every format) project/ zip/ tags/ tempo/ peaks/ fft/ audio_header/
ui/         the page; theme.css is its look, main.ts wires it. session/ owns the work; stage/ board/ track/ draw it; pen/ writing/ cutting/ change it; files_desk/ shelf/ out/ keep and export it; keys/ is every shortcut
cursors/    the tools as pictures, on their keys and as the pointer
fonts/      two OFL fonts, bundled into the look
tests/      the same tree; ui/main/ runs the built page in Chromium
tools/      build, dev server, tempo_truth, check/
decisions/  why it is shaped like this
```

## Licence
The code is [MIT](LICENSE). What is not ours has its own:

The osu! mode icons are redrawn from [ppy/osu-resources](https://github.com/ppy/osu-resources), CC BY-NC 4.0: w_beatmapping may not be sold while they are in it. The fonts: `fonts/README.md`.
