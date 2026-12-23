# CONTRACT: core/branches/

## Job
Three ways through a stretch of a chart: which one is shown, one more, one less.

## Publishes
- `branches_show(chart, way)`, `branches_add(chart, at, to)`, `branches_drop(chart, branch)`: a new chart each
- `branches_at(chart, tick)`, `branches_take(chart, { at, to })`, `branches_label(way)`, `branches_rule(rule)`, `BRANCH_WAYS`, `BRANCH_RULE`

## Behaviours
- **B1** When another way is shown, then the chart has its notes and speeds there, all else stays, and showing the first again brings back what was written.
- **B2** When a way ends with another speed or go-go, then what comes after the branch is as it was.
- **B3** When a branch is added, then all its ways have the notes that are there; never over another branch.
- **B4** When one is dropped, then the way that is shown stays.
