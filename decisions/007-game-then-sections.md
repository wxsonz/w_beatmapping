# 007 The game is asked for before the sections

Status: accepted
Date: 2026-12-24

## Context
After the timing, the owner wants to be asked which game the chart is for, shown by the games' own icons in the look of the screen's light; then the song is cut into sections, or left at 8 bars each.

## Choice
- Three steps in one page, `body[data-page]`: timing, game, sections. Next and back are always at the bottom right.
- The icons are osu!'s mode icons (ppy/osu-resources, CC BY-NC 4.0), redrawn as SVG from their geometry, credited on the page. The TJA drum is ours.
- One SVG filter, `#tube`, does the light: a little uneven, blurred at three sizes, its colours pulled apart. It is drawn once.
- Sections are cut on the ribbon over the waveform, on bars only. The default is there already, so skipping is going on.
- The page dances: the icons and a haze swell on every beat (`ui/beat_light/`), at most 3 times a second. Mostly they grow; the light goes up by a tenth, more was too much on a dark screen. So does the question on the sections page. This is the one page that moves while nothing happens (TS-10): the owner asked for it, the browser runs it without our code, and it ends with the page.

## Why
- osu!'s brand rules forbid effects on the round osu! logo, and its trademark is not covered by the licence: only the mode icons are used, never the logo.
- CC BY-NC means w_beatmapping may not be sold, nor carry ads, while they are in it.

## Not done
- IIDX has no icon yet: a game is offered once it can be charted.
