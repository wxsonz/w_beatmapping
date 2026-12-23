# CONTRACT: ui/band/

## Job
Show the box that selects notes while it is drawn.

## Publishes
- `band_create(box, canvases, is_on)`

## Behaviours
- **B1** While `is_on` says that a box is drawn, the frame goes from where the pointer went down to where it is, inside that picture; let go, it is gone.
