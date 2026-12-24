# 009 Finding sections: where the sound changes, no names

Status: its measure is replaced by 018; its "no names" by 019
Date: 2026-12-24

## Context
The owner wants tools on the sections page that help to cut a song. A search is only worth its key if it beats the default of 8 bars each.

## Choice
- Every bar is measured: how loud 16 bands are, and how much they gain in hits. A bar line's change is how much the bars after it differ from those before (1 and 4 bars either side). The cuts are the ones with the most change for the least cost, where a length costs nothing at 8 bars, a little at 12 and 16, more at 4, most at odd ones.
- It finds changes only. It does not know what a section is (intro, verse, chorus), and the page does not pretend to.
- The search replaces the cuts, so there is undo.

## Why
The library's charts mark their chorus (`#GOGOSTART`, `#GOGOEND`). Tuned on 75 charted songs of one tempo, tried on 74 others with 258 marks on a bar line:

| On the songs not tuned on | marks found | bars a section |
|---|---|---|
| 8 bars each | 25% | 7.6 |
| found | 42% | 8.7 |

A mark is a charter's taste, and a song has more sections than its chorus, so 100% is not the aim. Forbidding sections of 1 or 2 bars made it worse: some breaks are that short. Only the song's last is kept from being one, and its fade is not searched.
