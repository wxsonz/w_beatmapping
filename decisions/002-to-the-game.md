# 002 Charts reach the drum game as `.tkc` files the page writes

Status: proposed, not built
Date: 2026-12-23

## Context
The one tie to the drum game is export without steps by hand. A web page can't start programs or write where it likes.

## Choice
The page writes the game's own format (`.tkc`, `game/CHART_FORMAT.md` in the game's repo) into a song folder the user picks once, through the File System Access API. `t_timing.offset` already counts samples from the start of the audio, as `.tkc` does. For everyone else, and for browsers without that API: a download (`.osz` for osu!).

## Why
No server, no helper program, and the game needs no new format. The API is in Chromium browsers; Firefox and Safari don't let a page pick a folder to write to.

## To check when building it
- The game reads a song's charts when it starts or when its own maker saves. To show a new one at once it has to look again, for example when its window gets the focus.
- MP3 offsets (ui/song_file/CONTRACT.md).
- The browser may ask for the permission again on a later visit.
