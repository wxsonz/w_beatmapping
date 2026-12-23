# CONTRACT: core/fft/

## Job
Turn a stretch of sound into its spectrum.

## Publishes
- `fft_tables(size) -> t_fft`: once per size, a power of two up to 65536
- `fft_run(tables, re, im)`: in place; sample `k` goes into `re[tables.rev[k]]` first

## Behaviours
- **B1** When a pure tone of k turns goes in, then all of it is in bins k and size - k.
