# Picture comparison tools

Python 3 with Pillow, numpy and PyYAML. They cut what an agent has to open: read the
text report, open only the pictures it names. Output goes outside the repository
(default `/home/claude/gen/compare-out/<game>/`; writing inside a git checkout is
refused), because pictures of the original are never published.

## How to use it

1. Keep `<game>/compare.yaml` beside `ORIGINAL-VS-OURS.md` (format below); save shots as `<id>.png` in two folders outside the repo.
2. Shoot ours in Classic, same spot, with `RabMenu.hideBadge(true)`.
3. `python3 tools/compare/pairs.py <game>/compare.yaml ORIG_DIR OURS_DIR`
4. Read the report. Open only the pictures under LOOK AT THESE; never open the `ok` ones.
5. Fix, reshoot, rerun (`--only id1,id2` for a few). Exit 1 = a pair that used to match is broken or missing.
6. A wanted change: write it in ORIGINAL-VS-OURS.md, then `--accept id`.
7. Decoded pictures: `python3 tools/compare/sheet.py DIR` and open the pages (`-r`, `--match`).
8. Title and flash checks: shoot every 100 ms, `python3 tools/compare/film.py DIR`; read the text, open a strip page only if in doubt.
9. Reuse what is saved with the game for driving the original; do not write new pair or diff scripts.

## compare.yaml

    game: aotd              # names the output folder (default: the folder the list is in)
    scale: 1                # pixels in the original's shot per original pixel (2 for a doubled DOSBox window)
    # ours_scale: 3         # the same for our shots, if different
    # crop: [0, 0, 320, 200]       # the original's picture area, in the shot file's pixels
    # ours_crop: [0, 0, 960, 600]  # ours, in our file's pixels
    # size: [320, 200]      # force the compared size
    tolerance: 24           # a pixel differs if R, G or B is further apart than this
    threshold: 0.5          # percent of a region allowed to differ
    shift: 4                # search this far for a misplacement (0 = off)
    worse_by: 0.1           # percentage points that count as worse or better
    regions:                # rectangles [x, y, width, height] in the original's pixels
      view: [0, 0, 320, 160]
      panel: {rect: [0, 160, 320, 40], threshold: 0.1}   # its own limit or tolerance
    ignore: []              # rectangles never counted (a clock, a flickering light)
    points:
      - id: r16_clock       # shots are r16_clock.png in both folders unless orig: / ours: say otherwise
        what: the clock at 12:06
      - id: chart
        what: the navigation chart
        regions: [view]     # some of the game's regions, or a mapping of its own
        threshold: 2
        ignore: [[150, 90, 12, 12]]   # the mouse pointer

Every setting above `points` can also be given on one point. A region `all` (the whole
picture) is always measured.

## What pairs.py writes

- `report.txt` (also printed): the pairs to look at, one `ok` line, and what got worse, better, new or missing.
- `<id>.png`: original, ours, difference (red pixels; yellow boxes are regions over their limit), at most 800 wide.
- `numbers.json`: per region the percentage differing, the mean difference, the limit; the shift.
- `last.json`: what change tracking remembers. "Used to match" stays until the pair matches again
  or is `--accept`ed, so rerunning does not clear a failure. Keep the output folder between runs.

A pair is listed when a region is over its limit, when ours only fits after being moved
(reported as out of place; the numbers are measured after the move), when the two shots
are not the same shape, or when a shot is missing.

## Tests

`python3 tests/compare.py`
