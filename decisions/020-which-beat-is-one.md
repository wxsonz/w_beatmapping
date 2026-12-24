# 020 Bar 1 is where the music changes, not where the sound starts

Status: accepted
Date: 2026-12-25

## Context
On a song that fades in (125 BPM) the BPM and the beat were right, but BAR 1 was at 3.0 s, on the third beat of a bar: the fade was loud enough there. The owner heard the bar at 4.0 s, where a synth comes in. Nothing looked for which beat starts a bar.

## Choice
- Seven signs are measured on every beat, over the whole song, and summed for each of the four beats of a bar (`core/tempo/tempo_bar.ts`): the chords change, the bass changes, both also half a beat early, the sound changes, there is a kick, the snare is on the next beat and the third.
- BAR 1 is the first beat from the start of the sound that starts a bar. What sounds before it is a pickup.
- Its chance goes into the offset's mark, and under 90% the page says that BAR 1 could be on another beat.

## Why
Charted songs with one tempo and no other meter, whose tempo and beat were right. The weights were fitted on every second song of the library, and tried on the others (which also helped to choose between a few versions, so a little of their score is luck):

| | BAR 1 on the chart's place in the bar |
|---|---|
| before (493 songs) | 72% |
| now, songs fitted on (494) | 98.4% |
| **now, the others (500)** | **97.6%** |

| On the others, said | songs | was right |
|---|---|---|
| 90% and up | 471 | 99% |
| 70 to 90% | 14 | 86% |
| below | 15 | 60% |

- Without the early changes the song above came out a beat early: pop often changes its chords before the bar.
- A sign that hardly differs between the beats says nothing, or faint noise decides (a metronome has no bars).

## Not done
- Bars of 3 beats. How far an intro in another tempo is from the rest: BAR 1 is on the main part's beat.
