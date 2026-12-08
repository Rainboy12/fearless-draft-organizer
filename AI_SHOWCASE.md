# AI Showcase — JetBrains tooling experience

## What was used

- **IntelliJ IDEA Community Edition (free)** — the entire project was built
  in it: static HTML/CSS/JS, no build step. Project files are committed in
  `.idea/` (`misc.xml`, `modules.xml`, `fearless-draft-organizer.iml`).
- **No paid JetBrains product was used for this build.** The All Products
  Pack + AI Ultimate codes promised to registered hackers are emailed within
  5 business days of registration; at build time (8 Dec 2026) the code had
  not arrived in the registered Gmail inbox, and the rules of this project
  are free-only — so the Community Edition fallback was used instead of
  buying anything.

## What the IDE actually did for this project

1. **Live HTML preview + inspections** — the draft board is 20 slots in a
   strict pick/ban order; the IDE's HTML structure view and JavaScript
   inspections caught a duplicated slot id and an unclosed tag before any
   browser run.
2. **JavaScript refactoring** — the Fearless lock logic started as inline
   checks in three render functions; "Extract function" pulled it into one
   `lockedChampions()` used by the board, the pool and the recommendations,
   which is what guarantees the three views can never disagree.
3. **Git integration** — the pre-push data check (`git ls-files` for
   `.zst/.jsonl/.parquet`) ran from the IDE's terminal before every push;
   the data-license rule (no raw match data in the repo, ever) is enforced by
   `.gitignore` plus that manual check.

## What Junie / AI Ultimate would have changed (honest note)

Junie and AI Ultimate were not available in this build (no code yet), so
nothing here was AI-generated. The place they would have helped most is the
data fetch script: paginating the Leaguepedia Cargo API and reconciling
picks/wins/bans across 2,295 games is exactly the kind of
boilerplate-plus-edge-cases a coding agent is good at — with the human
reviewing the lock/win logic, which must be exactly right. If the trial code
arrives before the submission deadline, the plan is to run a Junie review
pass on `scripts/fetch_leaguepedia.py` and record the results here.
