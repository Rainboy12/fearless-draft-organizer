# data/ — GRID data rules (READ FIRST)

Raw GRID data from the official Cloud9 starter repo
(`cloud9esports/stl-hackathon-2026-grid-starter`) is licensed **for this
hackathon only**. It must NEVER be committed to this repo or redistributed.

- `data/raw/` is git-ignored. It is a local-only working copy used to
  compute aggregates. It is never pushed, never deployed to GitHub Pages.
- `data/aggregates.json` is the ONLY data file that ships. It contains
  derived, per-champion aggregates (games, picks, bans, wins, win rate,
  pick/ban rate) — no raw series, no raw match events, no player data.
- To regenerate it locally:
  1. Clone the starter repo somewhere OUTSIDE this repo
     (e.g. `/tmp/stl-starter`).
  2. Run `python3 scripts/aggregate_grid.py /tmp/stl-starter data/aggregates.json`.
  3. Verify no raw file landed in git: `git status` must not show `data/raw/`.

If you are a judge: the numbers in the app come from 745 GRID LoL series
(LCK, LEC, LTA North/South, LCS). The aggregation script is in
`scripts/aggregate_grid.py` so the derivation is fully reproducible.
