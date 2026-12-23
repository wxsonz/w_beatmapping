# 004 The look: a studio deck with a vector screen

Status: accepted (the owner asked for more of it the same day)
Date: 2026-12-23

## Context
The page was to stay barebone until a theme. The owner then asked for one now, for ease of use: a mix of CARI's [Laser Grid](https://cari.institute/aesthetics/laser-grid) and [Cassette Futurism](https://cari.institute/aesthetics/cassette-futurism), because this is a tool for sound.

## Choice
- Cassette futurism is the machine: everything pressed or typed into is a key, a readout or a label on a metal deck.
- Laser grid is the screen: everything that is the song. The grid is not decoration, its upright lines are the beats and bars. The empty screen has no grid: the owner had the floor taken out.
- All colours and type are in `ui/theme.css`; the canvas gets its colours from there. Red and blue are not used on the screen: they are kept for notes. Notes are to be the brightest thing on it, so the waveform is dim.
- Two fonts under the OFL, in `fonts/`, put inside `theme.css` by the build: Michroma for numbers and the name, Barlow Condensed for words.
- One dot, as on an oscilloscope, is what moves: with no song it stands in the middle and once a second bursts into a pair of notes for 0.2 s, shaky and never twice the same (once a second is far under the 3 flashes of WCAG 2.3.1). When a song is opened the same dot draws its waveform, once. Its light is thick, soft and white-hot in the middle, with the colours pulled apart as by a cheap lens: the owner tried a fine sharp line and found it lifeless. Only the dot is drawn so; the waveform and the beat lines stay sharp, they are measured against.
- The readouts blink when the tempo is found. The meter shows the sound as it leaves the knob, not the knob's setting.
- Plain rectangles. Once a song is in, nothing moves by itself: it is looked at for hours. Who asked their system for less motion gets the trace still and the song at once.

## Why
What can be pressed is told apart from what is only shown at a glance, and a new part of the editor has a place to go: controls on the deck, the song on the screen.
