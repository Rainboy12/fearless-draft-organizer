# Methodology

## Category

**Category 2 — LoL: Macro Scouting & Draft Management System**, following the
"Modular Draft Organizer" blueprint, with Fearless Draft as the core rule.

## The problem, as a coach experiences it

Fearless Draft (used in LCK Cup 2025, LEC Winter 2025 and the LTA splits —
all covered by the GRID starter data) changes drafting from a one-game puzzle
into a five-game resource problem. Each game removes up to 10 champions from
the pool forever. The failure mode is not "we lost the draft in game 1", it
is "we arrive at game 5 with no jungler our player trusts, because we burned
three of them in games we were already winning".

Existing draft tools model one game. This tool models the series.

## Approach

1. **Model the series, not the game.** State is a BO3/BO5 series: per-game
   draft boards in the official LoL pick/ban order, per-game winners, and a
   series scoreboard. The Fearless lock set is derived, never hand-entered:
   the union of all *picks* (not bans — bans do not lock under Fearless
   rules) from earlier games.
2. **Make the shrinking pool visible.** Locked champions, per-role remaining
   counts, and recommendations that only ever rank champions still legally
   pickable. A recommendation that suggests a locked champion is a bug, and
   the code treats it as one.
3. **Ground recommendations in pro data, not opinion.** Per-champion win
   rate, pick rate, ban rate and presence are derived from the official GRID
   starter dataset: 745 LoL series / 1,741 games across LCK, LEC, LTA North,
   LTA South and LCS (2025–2026 seasons). Draft score = win rate × 0.7 +
   presence × 0.3, so a high-win-rate niche pick and a high-presence staple
   both surface, but for different reasons a coach can read off the card.
4. **Keep the data license clean.** Raw GRID data is proprietary and licensed
   for this hackathon only. The public repo and demo contain only derived
   per-champion aggregates (counts and rates). The aggregation script
   (`scripts/aggregate_grid.py`) is public so judges can reproduce the
   numbers from the starter repo; the raw files never enter this repo
   (`.gitignore` + `data/README.md` + a pre-push check).

## How the tools solved the category problem

- **IntelliJ IDEA Community Edition (free JetBrains IDE):** the whole app is
  vanilla HTML/CSS/JS with no build step — the IDE's live HTML preview,
  JavaScript inspections and Git integration were the workflow. The `.idea/`
  project files are committed as evidence of the tooling.
- **Data work:** the GRID starter README documents the event format
  (`team-picked-character` / `team-banned-character`) and the `meta/`
  lookup tables; the aggregation design follows it exactly — picks and wins
  from `meta/rosters.csv` joined to `meta/games.csv` (winner + validity
  flag), bans streamed from the `.zst` event feeds with undo (`!`) events
  subtracted. No raw feed is ever written to disk by the script.
- **Deliberate non-use of AI codegen for the draft rules:** the Fearless
  lock logic is six lines and must be exactly right; it was written and
  reviewed by hand rather than generated, because a wrong lock is a wrong
  draft.

## What is not in scope (honest limits)

- No live match data: the tool is a preparation and in-series tracker, not a
  live draft client. Stats are a season aggregate, not a per-patch or
  per-matchup model.
- No matchup/counter modeling yet: recommendations rank champions, they do
  not model enemy composition. That is the natural next step (counter pairs
  from the same GRID feeds).
- Aggregates pending: the shipped `data/aggregates.json` is a labeled
  placeholder until the aggregation script is run against a local starter
  clone (see README). The tracker works fully without it.
