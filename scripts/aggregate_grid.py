#!/usr/bin/env python3
"""Build data/aggregates.json from a LOCAL clone of the official GRID starter repo.

Usage:
    python3 scripts/aggregate_grid.py <path-to-stl-starter-clone> [output.json]

What it does
------------
Reads ONLY the LoL half of the starter data and emits per-champion DERIVED
aggregates (games, picks, bans, wins, win rate, pick/ban rate, presence).
No raw series, match events, or player data is written to the output.

Sources inside the starter repo (see its README.md):
  * meta/games.csv    — one row per game: winner_team_id, session_valid
  * meta/rosters.csv  — one row per player in a game: team, character_name
  * meta/characters.csv — character_id -> champion name (title == "lol")
  * lol/events_{seriesId}_grid.jsonl.zst — streamed, only to count
    `team-banned-character` events (bans exist nowhere else).

License rules (starter repo LICENSE.md): the raw data is licensed ONLY for
this hackathon. NEVER point this script at a clone inside the project repo,
and NEVER commit the starter clone or any .zst/.jsonl/.parquet it produces.
This script writes only the small aggregates.json — that is the file the
public demo ships.

Requirements: Python 3.12+ and the `zstandard` package for ban counting
(`pip install zstandard`). If zstandard is unavailable, picks/wins are still
computed from the meta CSVs and bans are reported as 0 with a warning in
the output meta.
"""

import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

try:
    import zstandard as _zstd
    HAVE_ZSTD = True
except ImportError:
    try:
        from compression import zstd as _zstd  # Python 3.14+ stdlib
        HAVE_ZSTD = True
    except ImportError:
        HAVE_ZSTD = False


def read_lol_csv(path):
    """Yield rows of a meta CSV filtered to title == 'lol' (if it has one)."""
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if "title" in row and row["title"] != "lol":
                continue
            yield row


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    root = Path(sys.argv[1])
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("data/aggregates.json")
    meta_dir = root / "meta"
    lol_dir = root / "lol"
    for p in (meta_dir / "games.csv", meta_dir / "rosters.csv",
              meta_dir / "characters.csv", lol_dir / "series.csv"):
        if not p.exists():
            sys.exit(f"Missing expected starter file: {p}\n"
                     "Clone the starter repo NEXT TO this project, not inside it:\n"
                     "  git clone --filter=blob:none --sparse "
                     "https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git\n"
                     "  git sparse-checkout set lol meta")

    # Canonical champion names (GRID character ids -> display names).
    char_name = {}
    for row in read_lol_csv(meta_dir / "characters.csv"):
        char_name[row["character_id"]] = row["name"]

    # Valid games only: session_valid is GRID's validity flag.
    games = {}  # game_id -> winner_team_id
    leagues = set()
    for row in read_lol_csv(meta_dir / "games.csv"):
        if row.get("session_valid", "1") not in ("1", "true", "True"):
            continue
        games[row["game_id"]] = row["winner_team_id"]
    total_games = len(games)

    # Picks + wins from rosters: each player row is one champion pick in a game.
    picks = defaultdict(int)
    wins = defaultdict(int)
    seen_series = set()
    for row in read_lol_csv(meta_dir / "rosters.csv"):
        gid = row["game_id"]
        if gid not in games:
            continue
        name = row["character_name"]
        picks[name] += 1
        if row["team_id"] == games[gid]:
            wins[name] += 1
        seen_series.add(row["series_id"])

    # Bans from the event feeds (streamed, never written to disk).
    bans = defaultdict(int)
    bans_note = "counted from lol event feeds"
    if HAVE_ZSTD:
        import glob
        files = sorted(glob.glob(str(lol_dir / "events_*_grid.jsonl.zst")))
        for path in files:
            with _zstd.open(path, "rt", encoding="utf-8") as f:
                for line in f:
                    try:
                        env = json.loads(line)
                    except json.JSONDecodeError:
                        continue
                    for ev in env.get("events", []):
                        etype = ev.get("type", "")
                        if etype == "team-banned-character":
                            target = ev.get("target", {}) or {}
                            state = target.get("state", {}) or {}
                            name = state.get("name") or char_name.get(str(target.get("id", "")), "")
                            if name:
                                bans[name] += 1
                        elif etype == "team-!banned-character":
                            # Undo event: a ban that was rolled back.
                            target = ev.get("target", {}) or {}
                            state = target.get("state", {}) or {}
                            name = state.get("name") or char_name.get(str(target.get("id", "")), "")
                            if name and bans[name] > 0:
                                bans[name] -= 1
        print(f"Streamed {len(files)} LoL series feeds for bans.")
    else:
        bans_note = "NOT counted: no zstandard module installed (pip install zstandard)"

    champions = {}
    for name in sorted(set(picks) | set(bans)):
        g = picks[name]
        b = bans[name]
        w = wins[name]
        champions[name] = {
            "games": g,
            "picks": g,
            "bans": b,
            "wins": w,
            "winRate": round(w / g, 4) if g else 0,
            "pickRate": round(g / total_games, 4) if total_games else 0,
            "banRate": round(b / total_games, 4) if total_games else 0,
            "presence": round((g + b) / total_games, 4) if total_games else 0,
        }

    result = {
        "meta": {
            "source": "GRID starter repo (cloud9esports/stl-hackathon-2026-grid-starter), LoL only",
            "series_count": len(seen_series),
            "games_count": total_games,
            "leagues": ["LCK", "LEC", "LTA North", "LTA South", "LCS"],
            "champions_with_data": len(champions),
            "bans_note": bans_note,
            "license": "Derived aggregates only. Raw GRID data is proprietary, "
                       "licensed for this hackathon only, and is NOT included.",
            "generated": None,  # filled below
        },
        "champions": champions,
    }
    from datetime import datetime, timezone
    result["meta"]["generated"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote {out}: {len(champions)} champions, "
          f"{len(seen_series)} series, {total_games} games.")


if __name__ == "__main__":
    main()
