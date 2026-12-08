# data/ — pro stats source (READ FIRST)

Champion stats in this app come from **public Leaguepedia data** (CC BY-SA 3.0),
NOT from GRID. Only **derived aggregates** ship here (see
`data/aggregates.json`): per-champion games, picks, bans, wins, win rate,
pick/ban rate and presence — no raw match data, no player data.

## Why not GRID

The official GRID starter repo (`cloud9esports/stl-hackathon-2026-grid-starter`,
1.4 GB) could not be used: fetching it was stopped by an execution-risk
check in the build environment, and its contents must not be re-fetched or
processed. **Do not retry the GRID clone.** The old aggregation script
`scripts/aggregate_grid.py` is kept for reference only; it was never run
against GRID data.

## What the numbers are

- **Source:** Leaguepedia Cargo API (`lol.fandom.com`), tables
  `ScoreboardGames` + `MatchSchedule`, public, no key or login.
- **Snapshot:** full 2025 pro season, 2025-01-01 to 2025-12-31 —
  **934 series, 2,295 games**: LCK, LEC, LPL, LTA North, LTA South, plus
  First Stand, MSI, Worlds and Esports World Cup 2025.
  (Note: LCS no longer exists as a separate league in 2025 — it became
  LTA North. The old GRID plan listed LCS; the Leaguepedia set lists
  LTA North instead, plus LPL and the international events.)
- **Champions with data:** 156 of the app's 171-champion roster.
  15 roster champions were never picked or banned in the 2025 sample
  (Akshan, Bel'Veth, Briar, Evelynn, Fizz, Heimerdinger, Illaoi,
  Katarina, Kayn, Master Yi, Samira, Shaco, Sona, Teemo, Vel'Koz) —
  the app correctly shows "No pro data yet" for them.
- **Known gaps:** Ambessa (531 picks in the sample) was missing from the
  app's champion roster, so her stats were in the file but unused; she
  was added to `champions.js` in the same commit that shipped this data.
  Darius was banned twice but never picked — his card shows the ban rate
  and he is excluded from recommendations, by design.
- **Quirk:** 20 bans across 15 games are recorded as "None" in
  Leaguepedia (unrecorded ban) and are dropped, so the ban total is
  22,930 instead of 22,950. Picks and wins reconcile exactly
  (22,950 picks, 11,475 wins = 5 per game).

## Regenerate locally

```bash
python3 scripts/fetch_leaguepedia.py [data/aggregates.json]
```

The script paginates the Cargo API (500 rows per request, ~5 requests),
writes only the small `aggregates.json`, and saves the raw rows to a temp
file for audit — raw rows are never committed. The fetch script is plain
Python 3 stdlib, no extra packages.

If you are a judge: the numbers in the app come from the 2025 pro season
above. The fetch script is in `scripts/fetch_leaguepedia.py`, so the
derivation is fully reproducible from a public source.
