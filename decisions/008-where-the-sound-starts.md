# 008 The sound starts at the first hit that is something

Status: accepted
Date: 2026-12-24

## Context
On a song with 0.9 s of silence the offset was two beats early, in the silence: its faint noise (-84 dB) counted as sound. The beat itself was right to 2 ms.

## Choice
BAR 1 is the first beat from the first hit that has 15% of the strength of the song's strong hits (its 95th percentile).

## Why
On 159 charted songs whose tempo and beat were right:

| Limit | BAR 1 on the chart's place in the bar | later than the chart's |
|---|---|---|
| none (before) | 70% | 2 |
| 10% | 80% | 3 |
| **15%** | 82% | 3 |
| 20% | 83% | 3 |
| 30% | 81% | 5 |
| 50% | 78% | 17 |

The songs that miss start with a pickup, or on another beat than the first: which beat starts a bar was not looked for then. It is now: decisions/020.
