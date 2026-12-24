# w_beatmapping

A chart editor for rhythm games as a static web page. What it is and what works: [README.md](README.md).

## Code design
Follow my Code Book: ~/_research/software/me/code-book.md (read it first, then the chapters it names). Kind: web (TypeScript on Node, no framework).
Check command: `npm run check`. One folder's gate: `npm run check:folder <folder>` (for example `core/tempo`).
Differences from the book: none.
Start from: something pure → `core/timing/`; something on the page → `ui/timing_bar/`.

## Rules that are easy to break here
- Simple first: one step of the editor at a time, and only what that step needs. Rows of 8 bars are the owner's method, not a default to improve away.
- The look is decisions/004: controls are on the deck, the song is on the screen, every colour is in `ui/theme.css`. Plain rectangles, never skewed. Red and blue on the screen are for notes only.
- Taiko is not the only game (decisions/005): nothing in `core/timing/`, `ui/track/` or `ui/player/` knows one.
- Only `ui/session/` changes the timing. Everyone else asks (FLOW-1, FLOW-2).
- An offset is whole samples at the file's own rate, never ms or seconds.
- Nothing leaves the user's computer: no uploads, no analytics, no fonts or scripts from elsewhere.
