# 019 The form of a song: names for sections, and how sure they are

Status: accepted
Date: 2026-12-24

## Context
009 found places and gave no names, because nothing said what a section is. The owner pointed out that the songs of music games have a form: the chorus comes back, and the rest stands around it, "intro > verse > break > chorus > outro" or "chorus > break > verse > break > chorus > outro".

## Choice
- The chorus is found first: how full a section sounds, how much it comes back, and where in the song it is, each with a weight. Sections with one letter count half for each other. It is 4 bars at least, and there is always one.
- The others are named around it: the intro up to the first full section, the outro after the last chorus, between them a break where it is thin or 2 bars long, else a verse.
- The page shows the form in a line. A press on a section's number, or 1 to 5, gives another name; what a person said stays.

## Why
Charts mark their chorus (`#GOGOSTART`). The weights were fitted on 183 songs and tried on 197 others. The rules for short choruses, breaks and intros were changed a little after a first look at those 197 (0.768 before, 0.769 after); the weights were not:

| agreement with the charter, 0..1 | new songs |
|---|---|
| the loudest 40% of the song | 0.70 |
| the chorus found | 0.77 |

On half of them it is right (0.8 and more), on 9% it is wrong (under 0.5). That is why a name is easy to change. Only the chorus could be checked: nothing in a chart says what is a verse or a break, those are rules of thumb.

Tried and dropped: scoring the whole form at once (how many choruses, how long, how far apart). It added 0.003.
