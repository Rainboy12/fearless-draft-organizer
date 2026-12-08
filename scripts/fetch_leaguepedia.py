#!/usr/bin/env python3
"""Build data/aggregates.json from the PUBLIC Leaguepedia Cargo API (no key, no login).

Usage:
    python3 scripts/fetch_leaguepedia.py [output.json]

What it does
------------
Queries lol.fandom.com Cargo API (ScoreboardGames joined to MatchSchedule)
for the full 2025 pro season — LCK, LEC, LPL, LTA North, LTA South, plus
First Stand, MSI, Worlds and Esports World Cup — and emits per-champion
DERIVED aggregates (games, picks, bans, wins, win rate, pick/ban rate,
presence). No raw match data is written to the output file.

Why Leaguepedia and not GRID: the official GRID starter repo
(cloud9esports/stl-hackathon-2026-grid-starter, 1.4 GB) could not be
fetched in the build environment — its clone was stopped by an
execution-risk check and its contents must not be re-fetched or processed.
Leaguepedia is public (CC BY-SA 3.0) and needs no key. The output schema is
identical to scripts/aggregate_grid.py so the app reads it unchanged.

Rates: winRate = wins/picks, pickRate = picks/games,
       banRate = bans/games, presence = (picks+bans)/games.

Notes:
  * A handful of games have an unrecorded ban ("None" in Leaguepedia);
    those bans are dropped, so sum(bans) is slightly below 10 x games.
  * Champions never picked/banned in the sample (e.g. Teemo, Master Yi)
    simply have no entry; the app shows "No pro data yet" for them.
  * The raw Cargo rows are saved to a temp file for audit only and are
    never written into the repo.
"""

import json
import sys
import tempfile
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

API = "https://lol.fandom.com/api.php"
UA = {"User-Agent": "FearlessDraftOrganizer/1.0 (hackathon research)"}

LEAGUE_PATTERNS = [
    ("LCK", "LCK/2025 Season%"),
    ("LEC", "LEC/2025 Season%"),
    ("LPL", "LPL/2025 Season%"),
    ("LTA North", "LTA North/2025 Season%"),
    ("LTA South", "LTA South/2025 Season%"),
]
EVENT_PAGES = [
    ("First Stand 2025", "2025 First Stand"),
    ("MSI 2025", "2025 Mid-Season Invitational"),
    ("Worlds 2025", "2025 Season World Championship%"),
    ("Esports World Cup 2025", "Esports World Cup 2025"),
]

FIELDS = (
    "ScoreboardGames.GameId,ScoreboardGames.DateTime_UTC,"
    "MatchSchedule.OverviewPage,ScoreboardGames.MatchId,"
    "ScoreboardGames.Team1,ScoreboardGames.Team2,ScoreboardGames.WinTeam,"
    "ScoreboardGames.Team1Picks,ScoreboardGames.Team2Picks,"
    "ScoreboardGames.Team1Bans,ScoreboardGames.Team2Bans"
)


def build_where():
    ors = [f"MatchSchedule.OverviewPage LIKE '{p}'" for _, p in LEAGUE_PATTERNS]
    ors += [f"MatchSchedule.OverviewPage LIKE '{p}'" for _, p in EVENT_PAGES]
    return (
        "(" + " OR ".join(ors) + ")"
        " AND MatchSchedule.OverviewPage NOT LIKE '%Showmatch%'"
        " AND ScoreboardGames.DateTime_UTC >= '2025-01-01 00:00:00'"
        " AND ScoreboardGames.DateTime_UTC < '2026-01-01 00:00:00'"
    )


def fetch_page(offset, limit=500):
    params = {
        "action": "cargoquery",
        "format": "json",
        "tables": "ScoreboardGames,MatchSchedule",
        "join_on": "ScoreboardGames.MatchId=MatchSchedule.MatchId",
        "fields": FIELDS,
        "where": build_where(),
        "limit": str(limit),
        "offset": str(offset),
    }
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.load(resp)


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("data/aggregates.json")
    games = []
    offset = 0
    while True:
        data = fetch_page(offset)
        rows = [r["title"] for r in data.get("cargoquery", [])]
        print(f"offset {offset}: {len(rows)} rows")
        if not rows:
            break
        games.extend(rows)
        if len(rows) < 500:
            break
        offset += 500
        time.sleep(1.0)
    raw_path = Path(tempfile.gettempdir()) / "fdo-leaguepedia-games.json"
    raw_path.write_text(json.dumps(games, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"total games fetched: {len(games)} (raw rows saved to {raw_path}, not committed)")

    picks = defaultdict(int)
    wins = defaultdict(int)
    bans = defaultdict(int)
    series = set()
    skipped = 0
    for g in games:
        t1, t2 = g.get("Team1", ""), g.get("Team2", "")
        winner = g.get("WinTeam", "")
        # "None" = unrecorded ban in Leaguepedia; drop it, keep the game.
        p1 = [c.strip() for c in (g.get("Team1Picks") or "").split(",") if c.strip() and c.strip() != "None"]
        p2 = [c.strip() for c in (g.get("Team2Picks") or "").split(",") if c.strip() and c.strip() != "None"]
        b1 = [c.strip() for c in (g.get("Team1Bans") or "").split(",") if c.strip() and c.strip() != "None"]
        b2 = [c.strip() for c in (g.get("Team2Bans") or "").split(",") if c.strip() and c.strip() != "None"]
        if len(p1) != 5 or len(p2) != 5:
            skipped += 1
            continue
        series.add(g.get("MatchId", ""))
        win_picks = p1 if winner == t1 else p2 if winner == t2 else []
        for c in p1 + p2:
            picks[c] += 1
        for c in win_picks:
            wins[c] += 1
        for c in b1 + b2:
            bans[c] += 1
    total_games = len(games) - skipped
    print(f"games used: {total_games}, skipped (incomplete picks): {skipped}, series: {len(series)}")

    champions = {}
    for name in sorted(set(picks) | set(bans)):
        pg = picks[name]
        b = bans[name]
        w = wins[name]
        champions[name] = {
            "games": pg,
            "picks": pg,
            "bans": b,
            "wins": w,
            "winRate": round(w / pg, 4) if pg else 0,
            "pickRate": round(pg / total_games, 4) if total_games else 0,
            "banRate": round(b / total_games, 4) if total_games else 0,
            "presence": round((pg + b) / total_games, 4) if total_games else 0,
        }

    leagues = [name for name, _ in LEAGUE_PATTERNS] + [name for name, _ in EVENT_PAGES]
    result = {
        "meta": {
            "source": "Leaguepedia (lol.fandom.com) Cargo API, ScoreboardGames + MatchSchedule, 2025 pro season",
            "series_count": len(series),
            "games_count": total_games,
            "leagues": leagues,
            "champions_with_data": len(champions),
            "bans_note": "counted from Leaguepedia ScoreboardGames Team1Bans/Team2Bans",
            "license": "Derived aggregates only. Source data: Leaguepedia (CC BY-SA 3.0), https://lol.fandom.com. No raw match data is included.",
            "generated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "snapshot": "2025-01-01 to 2025-12-31 (full 2025 pro season)",
        },
        "champions": champions,
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote {out}: {len(champions)} champions, {len(series)} series, {total_games} games.")


if __name__ == "__main__":
    main()
