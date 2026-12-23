# 006 The kick decides the beat, and the detector says how sure it is

Status: accepted
Date: 2026-12-24

## Context
The owner tried a song (145 BPM) and got an offset half a beat late: its hats, between the beats, are louder than its kick, and the detector added all of the spectrum up. They also asked to be told whether to trust an answer.

## Choice
- The tempo is found as before. Which half of the beat is the beat is then voted on by three bands on their own (under 200 Hz, to 900, to 5000), each with one say. Above 5 kHz there is no say.
- Two chances come with an answer, one per readout: that the BPM is the charted one (is there a rival at half or double, are the hits close together, how fast is it), and that the beat is on the right side. Pieces of the song that disagree cap the first at 0.4: the tempo changes.
- The page shows them as a bar with an icon (tick, wave, question mark), and says what else it could be when one is under 90%.

## Why
736 charted songs of one tempo from the drum game's library, fitted on one half, tried on the other (320 of it, `npm run truth`):

| | Before | Now |
|---|---|---|
| beat right, of the songs with the right tempo | 92% | 95% |

| On the songs not fitted on | said | was right |
|---|---|---|
| BPM, 90% and up (179 songs) | 96% | 94% |
| BPM, 70 to 90% (81) | 83% | 81% |
| BPM, below (60) | 38% | 53% |
| beat, 90% and up (214) | 98% | 100% |
| beat, 70 to 90% (30) | 82% | 90% |
| beat, below (22) | 60% | 64% |

"Right" is what the charts of that library say. Most BPM misses are half or double, which other charters may write the other way. In 269 songs that change their tempo, only some change enough for the pieces to disagree: a short slow part goes unnoticed.
