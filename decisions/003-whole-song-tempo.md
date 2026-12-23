# 003 The tempo is audio-hud's detector, over the whole song

Status: accepted
Date: 2026-12-23

## Context
audio-hud finds the tempo of what plays now, from the last 8 s. Here the whole song is there.

## Choice
Its votes (the beat, two beats and half a beat must agree) from windows over the whole song, then its fold of one beat to make the BPM exact and to place the beat.

## Why
Measured with `npm run truth` on the drum game's library: charts with one tempo, the answer against the BPM and OFFSET the chart states.

| Songs | BPM exact | half or double | wrong | beat within 20 ms, of the exact |
|---|---|---|---|---|
| 140, not used for tuning | 123 | 15 | 2 | 105 of 123 |

The beats that miss are mostly on the off-beat, hence BAR 1 to drag (much fewer since decisions/006). Half or double is typed over; there were ÷2 and ×2 keys, and the owner found them useless. `lag_s` (8 ms) was set on 111 other songs.

To repeat it, ten of these side by side, with n from 300 to 309: `npm run truth -- <library> <n> 10 14`.
