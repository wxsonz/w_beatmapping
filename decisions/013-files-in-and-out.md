# 013 Files: kept here, in and out

Status: accepted
Date: 2026-12-24

## Context
A static page has no server (001). People's charts are in osu!, TJA, memon, simai and K-Shoot files. The only bridge to the owner's drum game is an export (002).

## Choice
- Work is kept by itself in the browser (IndexedDB), a moment after each change, with the song's file. The start page lists it. The same song file finds its work again by its SHA-256.
- A `.wod` is a zip of the work and the song, to take it elsewhere.
- Read and written: `.osz`/`.osu`, `.tja`, `.memon`, `maidata.txt`, `.ksh`. Written only: `.tkc`. A chart may come before its song, with it, or onto one that is open.
- What a format cannot say is said in words before the download.
- Where the browser can write into folders, one is picked once and then written again after every save: with the drum game's song folder that is the automatic export. Only files with the names this page makes are written.
- Readers take what people write by hand, not only the letter of the format. Tested on 276 of the owner's TJA files, 2,170 difficulties there and back as TJA and as osu!: every note is there, 2.5 ms off at most (osu! writes whole milliseconds). Checked with the games themselves too: the drum game's core reads 399 written `.tkc` files with every note, 1.8 ms off at most; osu!lazer's own decoder reads 402 written `.osu` files of all four modes with every note, its kind, its column or place, 1.4 ms off at most.

## Not kept
Storyboards, hit sound files, SDVX camera and FX sounds, TJA branches but the master way.
