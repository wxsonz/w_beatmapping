# CONTRACT: ui/timing_bar/

## Job
Let the timing be typed or rolled.

## Publishes
- `timing_bar_create(fields, set) -> t_timing_bar`: `show(timing, rate)`, `drop()`, `rise(sure)`

## Behaviours
- **B1** When an offset is typed in ms, then the nearest sample is asked for, and the field shows that sample's own ms.
- **B2** When a BPM is typed, then that BPM is asked for.
- **B5** When the wheel turns over a readout, or its strip is dragged, then one step more (up) or less (down) is asked for: 1 ms or 1 BPM, a tenth of it with Shift. The strip's ribs move along.
- **B8** When a timing was found, then each number is marked with how sure it is: a bar as long as the chance, and an icon: a green tick from 90%, a yellow wave from 70%, a red question mark below. The percentage is its tooltip. The offset's is the chance that both the beat and the bar are right. When a number is changed, by anyone, its mark goes; the offset's goes with the BPM too.
- **B6** When no song is open, then rolling does nothing.
- **B3** When a field is emptied, then the old value comes back.
- **B4** When a search begins (`drop`), then both numbers fall to zero and stay there; when it ends (`rise`), they climb to the timing shown last, and blink three times if it was found, or shake like a head if not. The timing itself is never zero meanwhile.
- **B7** When a number is set by hand during that, then the ride ends at once.
