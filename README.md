# Fearless Draft Organizer

A **Modular Draft Organizer** for League of Legends with full **Fearless Draft**
support — built for the **Cloud9 x JetBrains: Sky's The Limit** hackathon,
**Category 2 — LoL Macro Scouting & Draft Management**.

**Live demo:** https://rainboy12.github.io/fearless-draft-organizer/
**Devpost:** submission pending (deadline 13 Jan 2027 02:00 WIB)

## The problem

In Fearless Draft, a champion picked in an earlier game of a series can never
be picked again. By game 4 and 5 of a best-of-5, the champion pool has shrunk
by up to 40 picks — and most draft tools still show the full roster as if
nothing happened. Coaches plan one game at a time and walk into game 5 with
no jungle or support left that their players actually play.

## What this does

- **Series draft board (BO3 / BO5)** — full LoL pick/ban order (10 bans,
  10 picks), per game, with team names and a series scoreboard.
- **Fearless lock tracking** — every champion picked in an earlier game is
  locked out of later games automatically. Bans do *not* lock (correct
  Fearless rules). Locked champions are visible, counted, and unpickable.
- **Pool remaining by role** — live Top / Jungle / Mid / ADC / Support counts
  so a coach sees the game-5 squeeze before it happens.
- **Coach recommendations** — per-role top picks ranked by a draft score
  (win rate × 0.7 + presence × 0.3), computed only from champions that are
  still legally pickable under Fearless rules.
- **Champion pool** — search, role filter, sort by draft score / win rate /
  presence / name. Every card shows pro win rate, pick rate, ban rate and
  W–L from 2025 pro aggregates (Leaguepedia).
- **Persistence** — series state saves in the browser; export/import the
  whole series as JSON to share prep between coach and analyst.

## Data

Stats come from the **full 2025 pro season on Leaguepedia — 934 series,
2,295 games (LCK, LEC, LPL, LTA North, LTA South, plus First Stand, MSI,
Worlds and Esports World Cup 2025)**. Only **derived aggregates** ship here
(see `data/aggregates.json`); no raw match data is included — see
`data/README.md`. Regenerate locally with:

```bash
python3 scripts/fetch_leaguepedia.py [data/aggregates.json]
```

> **Status (8 Dec 2026):** live pro data is in — champion cards show real
> win/pick/ban rates from the 2025 season. Note: the official GRID starter
> data was NOT used — its 1.4 GB download was blocked by an
> execution-risk check in the build environment, so the stats come from
> public Leaguepedia data (CC BY-SA 3.0) instead. LCS no longer exists as
> a separate league in 2025 (it became LTA North).

## Run it

Zero-dependency static site. Any static host works:

```bash
# local preview
python3 -m http.server -d . 8000
# then open http://localhost:8000
```

Or open `index.html` directly — everything except the aggregates fetch works
from `file://` too.

## JetBrains tools

Built in **IntelliJ IDEA Community Edition** (free) — project files in
`.idea/`. The All Products Pack trial code for registered hackers is emailed
within 5 business days of registration; it had not arrived when this was
built, so no paid JetBrains product was used. See `AI_SHOWCASE.md` and
`METHODOLOGY.md`.

## License

MIT — see `LICENSE`. Not affiliated with Riot Games, Cloud9, GRID, or
JetBrains. League of Legends champions are named for identification; no Riot
artwork or assets are used.
