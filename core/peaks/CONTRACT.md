# CONTRACT: core/peaks/

## Job
Answer the lowest and highest sample of any stretch of a song.

## Publishes
- `peaks_build(mono) -> t_peaks`: once a song; `loudest` is its loudest sample
- `peaks_range(p, from, to) -> [lo, hi] | null`: samples from..to, `to` not included

## Behaviours
- **B1** When the stretch is 64 samples or shorter, then the answer is exact.
- **B2** When it is longer, then nothing inside it is missed; up to half its length past either end may be counted too.
- **B3** When the stretch is outside the song, or the song is empty, then the answer is null.
- **B4** When the stretch is the whole song, then only a handful of pairs are read (a frame costs its pixels, TS-10).

## Limits of this contract
- Trusts: `mono` is not written after `peaks_build`; the pairs would be stale.
