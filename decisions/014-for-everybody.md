# 014 For everybody: keyboard, words, less light

Status: accepted
Date: 2026-12-24

## Context
The page is pictures on canvases. Who cannot see them well, cannot use a pointer, or cannot stand flashing light must be able to make a chart too.

## Choice
- Everything a pointer can do on a canvas has a key, and the details panel has the same in real form fields. One table (`ui/keys/`) runs the keys and is the help window (?), so the help cannot be wrong.
- What the keyboard did is said in words in a live region: "tap on column 2 written at bar 1, beat 1".
- The browser's own fields, buttons, lists and dialogs are used: focus, Escape and screen readers work as everywhere.
- Colour is never all there is: ka has a ring, lanes have places, pressed keys are lower.
- Options: less light and motion, more contrast, colours after Okabe and Ito. The system's own wish for less motion counts without asking.
- The beat's light stays under 3 flashes a second and changes about 10%.
- `tests/ui/main/browser_access.test.ts` opens every page at 1280x720 and at 960x540 (a usual screen at 200%): each control has a name, is 24 px at least, and is inside the window.
