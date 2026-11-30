#!/usr/bin/env python3
"""Build data/data.js for the 'Alumni Gridiron' mockup (placeholder name).

Data: nflverse (CC-BY 4.0). Downloads public release files if missing:
  players.csv, stats_player_week_<season>.parquet, snap_counts_<season>.csv,
  draft_picks.csv, teams_colors_logos.csv, roster_weekly_<season>.csv
Jersey numbers come from the weekly roster, joined on gsis_id.
Official school logos and NFL headshot URLs are not written into the public file.
Salary estimates come from the nflverse contracts release (Over The Cap), joined on
gsis_id, then otc_id, then name + college + draft year. They are stored in dollars
on each player (apy, cv, rv) and always presented as estimates in the UI.
Output: data/data.js  ->  window.DATA = {...}  (embedded so index.html works offline)

Run:  python build_data.py [--season 2026] [--raw ./raw]
Needs: pandas, pyarrow

Exits non-zero (and does not replace data/data.js) if a download fails, a file
is empty or not the expected format, or the finished snapshot looks broken.
A timestamp-only change is left unwritten so a scheduled run can skip the commit.
"""
import argparse, json, os, re, sys, urllib.request, datetime
import pandas as pd

def fail(msg):
    print("ERROR:", msg, file=sys.stderr)
    sys.exit(1)

def need_columns(df, cols, label):
    missing = [c for c in cols if c not in df.columns]
    if missing:
        fail(label + " is missing columns: " + ", ".join(missing))

# Release asset paths checked against nflverse-data on 2026-11-29.
# stats_player/stats_player_week_<season>.parquet is the live weekly file.
# player_stats/stats_player_week_<season>.parquet is not published (404).
BASE = "https://github.com/nflverse/nflverse-data/releases/download"
SCHOOLS = [
    # Official primaries/secondaries, plus Sunday Night accents that meet WCAG AA on the dark surfaces
    # (#080b11, #10161f, #171f2c): contrast >= 4.5 for text, and for button fill vs on-fill text.
    # If the official primary is too dark on Sunday Night (navy, or scarlet as text), use the official
    # secondary or a same-hue lightened variant. Button fills prefer the official primary when white
    # (or dark) text on that fill already passes. espnId is dropped from the public file.
    # Chart colours stay distinguishable when all six schools share one chart (three reds, three navies).
    dict(id="ohio-state", name="Ohio State", short="OSU", mono="OS", espnId=194,
         primary="#BB0000", secondary="#A7B1B7",
         onDark="#BB0000", onDarkFg="#FFFFFF", onDarkText="#FF3030",
         onDark2="#C9D1D6", onDark2Fg="#10151C",
         chart="#BB0000", chartDark="#E31C1C"),
    dict(id="alabama", name="Alabama", short="BAMA", mono="AL", espnId=333,
         primary="#9E1B32", secondary="#B5BCC1",
         onDark="#9E1B32", onDarkFg="#FFFFFF", onDarkText="#E2546D",
         onDark2="#D0D5D9", onDark2Fg="#10151C",
         chart="#8A9096", chartDark="#B5BCC1"),
    dict(id="georgia", name="Georgia", short="UGA", mono="GA", espnId=61,
         primary="#BA0C2F", secondary="#1A1A1A",
         onDark="#BA0C2F", onDarkFg="#FFFFFF", onDarkText="#F34164",
         onDark2="#E6E6E6", onDark2Fg="#10151C",
         chart="#1A1A1A", chartDark="#F2F2F2"),
    dict(id="michigan", name="Michigan", short="MICH", mono="MI", espnId=130,
         primary="#00274C", secondary="#FFCB05",
         onDark="#FFCB05", onDarkFg="#10151C", onDarkText="#FFCB05",
         onDark2="#7FB2E5", onDark2Fg="#10151C",
         chart="#00274C", chartDark="#FFCB05"),
    dict(id="penn-state", name="Penn State", short="PSU", mono="PS", espnId=213,
         primary="#041E42", secondary="#96BEE6",
         onDark="#96BEE6", onDarkFg="#10151C", onDarkText="#96BEE6",
         onDark2="#FFFFFF", onDark2Fg="#10151C",
         chart="#4F8FD6", chartDark="#96BEE6"),
    dict(id="notre-dame", name="Notre Dame", short="ND", mono="ND", espnId=87,
         primary="#0C2340", secondary="#C99700",
         onDark="#C99700", onDarkFg="#10151C", onDarkText="#C99700",
         onDark2="#9FB6D6", onDark2Fg="#10151C",
         chart="#B8860B", chartDark="#C99700"),
]
# Alias table: every spelling seen in the nflverse players / draft / contracts files
ALIASES = {
    "ohio state": "ohio-state", "ohio st.": "ohio-state", "ohio st": "ohio-state", "ohio state university": "ohio-state",
    "alabama": "alabama", "alabama university": "alabama",
    "georgia": "georgia", "uga": "georgia",
    "michigan": "michigan", "university of michigan": "michigan",
    "penn state": "penn-state", "penn st.": "penn-state", "penn st": "penn-state", "pennsylvania state": "penn-state",
    "notre dame": "notre-dame",
}
# NOTE: "Ohio", "Miami (Ohio)", "Michigan State/Michigan St.", "Georgia Tech", "Georgia Southern",
# "Alabama A&M" etc. are DIFFERENT schools and are intentionally NOT aliased.

def norm(name):
    return ALIASES.get(re.sub(r"\s+", " ", str(name).strip().lower()))

def person_key(name):
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]+", "", str(name).lower())).strip()

def dollars_from_millions(millions):
    """Over The Cap figures in the nflverse file are millions of dollars."""
    if pd.isna(millions):
        return None
    return int(round(float(millions) * 1_000_000))

def looks_like_html(blob):
    head = blob.lstrip()[:300].lower()
    return head.startswith(b"<") or head.startswith(b"<!doctype") or b"<html" in head

def acceptable_download(dest, blob):
    if len(blob) < 1000 or looks_like_html(blob):
        return False
    if dest.endswith(".parquet"):
        return blob[:4] == b"PAR1"
    # CSV releases: a header row, not a GitHub error page.
    line = blob.split(b"\n", 1)[0]
    return b"," in line and not line.lower().startswith(b"<!doctype")

def fetch(url, dest):
    """Download a public nflverse release file. Reuses dest only when it still looks valid."""
    os.makedirs(os.path.dirname(dest) or ".", exist_ok=True)
    if os.path.exists(dest):
        with open(dest, "rb") as f:
            cached = f.read(4096)
        if os.path.getsize(dest) > 1000 and acceptable_download(dest, cached):
            print("using cached", dest)
            return
        print("cached file looks wrong, redownloading", dest)
        os.remove(dest)
    print("downloading", url)
    req = urllib.request.Request(url, headers={"User-Agent": "alumnitracker-build (hobby fan site; nflverse CC-BY-4.0)"})
    tmp = dest + ".partial"
    try:
        try:
            with urllib.request.urlopen(req, timeout=180) as resp:
                status = getattr(resp, "status", 200)
                if status != 200:
                    fail(f"download failed (HTTP {status}): {url}")
                blob = resp.read()
        except SystemExit:
            raise
        except Exception as exc:
            fail(f"download failed: {url} ({exc})")
        if not acceptable_download(dest, blob):
            kind = "HTML error page" if looks_like_html(blob) else f"{len(blob)} bytes, not a usable data file"
            fail(f"download looks broken ({kind}): {url}")
        with open(tmp, "wb") as f:
            f.write(blob)
        os.replace(tmp, dest)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)

POS_GROUP_ORDER = ["QB", "RB", "WR", "TE", "OL", "DL", "LB", "DB", "SPEC"]
# A sack on this site is a defensive sack. Quarterback sacks taken live in
# sacks_suffered and are never written into the sack field.
DEFENSE_GROUPS = {"DL", "LB", "DB"}
STAT_FIELDS = ["w", "tm", "opp", "cmp", "att", "pyd", "ptd", "int", "car", "ryd", "rtd", "rec", "tgt", "recyd",
               "rectd", "fp", "ppr", "tks", "tka", "tfl", "sk", "dint", "pd", "ff", "dtd", "fgm", "fga", "xpm", "xpa", "stt", "imp",
               "osn", "dsn", "ssn"]  # snaps: offense, defense, special teams (nflverse snap_counts, PFR-sourced)

def impact(r):
    """Impact points = PPR fantasy points + simple IDP points + simple kicker points (documented on Methodology page)."""
    idp = (r.def_tackles_solo * 1.0 + r.def_tackle_assists * 0.5 + r.def_tackles_for_loss * 1.0 + r.def_sacks * 4.0
           + r.def_interceptions * 6.0 + r.def_pass_defended * 1.5 + r.def_fumbles_forced * 3.0
           + (r.def_tds + r.fumble_recovery_tds) * 6.0 + r.def_safeties * 2.0)
    k = r.fg_made * 3.0 - r.fg_missed * 1.0 + r.pat_made * 1.0 - r.pat_missed * 1.0
    return float(r.fantasy_points_ppr + idp + k)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--season", type=int, default=2026)
    ap.add_argument("--raw", default="raw")
    ap.add_argument("--out", default="data/data.js")
    a = ap.parse_args()
    raw = a.raw
    fetch(f"{BASE}/players/players.csv", f"{raw}/players.csv")
    fetch(f"{BASE}/stats_player/stats_player_week_{a.season}.parquet", f"{raw}/stats_week_{a.season}.parquet")
    fetch(f"{BASE}/snap_counts/snap_counts_{a.season}.csv", f"{raw}/snap_counts_{a.season}.csv")
    fetch(f"{BASE}/draft_picks/draft_picks.csv", f"{raw}/draft_picks.csv")
    fetch(f"{BASE}/teams/teams_colors_logos.csv", f"{raw}/teams_colors_logos.csv")
    fetch(f"{BASE}/weekly_rosters/roster_weekly_{a.season}.csv", f"{raw}/roster_weekly_{a.season}.csv")
    fetch(f"{BASE}/contracts/historical_contracts.parquet", f"{raw}/historical_contracts.parquet")

    players = pd.read_csv(f"{raw}/players.csv", low_memory=False)
    stats = pd.read_parquet(f"{raw}/stats_week_{a.season}.parquet")
    draft = pd.read_csv(f"{raw}/draft_picks.csv", low_memory=False)
    need_columns(players, ["college_name", "gsis_id", "display_name", "position", "position_group", "latest_team", "status", "years_of_experience", "draft_year", "headshot", "pfr_id", "last_season"], "players.csv")
    need_columns(stats, ["player_id", "week", "season", "game_id", "team", "opponent_team", "completions", "attempts", "passing_yards", "passing_tds", "passing_interceptions", "carries", "rushing_yards", "rushing_tds", "receptions", "targets", "receiving_yards", "receiving_tds", "fantasy_points", "fantasy_points_ppr", "def_tackles_solo", "def_tackle_assists", "def_tackles_for_loss", "def_sacks", "def_interceptions", "def_pass_defended", "def_fumbles_forced", "def_tds", "fumble_recovery_tds", "fg_made", "fg_att", "fg_missed", "pat_made", "pat_att", "pat_missed", "special_teams_tds", "def_safeties"], "weekly stats")
    need_columns(draft, ["gsis_id", "round", "pick", "probowls", "allpro", "car_av", "college", "season"], "draft_picks.csv")
    ids = [s["id"] for s in SCHOOLS]

    # ---- 1. membership of each player under three counting rules --------------------------
    # flags bitmask: 1 = exact (college_name equals the school), 2 = final (FIRST school listed), 4 = any (listed anywhere)
    # nflverse lists schools most-recent-first, e.g. Jameson Williams (Ohio State -> Alabama) = "Alabama; Ohio State",
    # Dillon Gabriel (UCF -> Oklahoma -> Oregon) = "Oregon; Oklahoma; UCF". So the school he played for last is the FIRST entry.
    def membership(cn):
        out = {}
        if not isinstance(cn, str):
            return out
        parts = [x.strip() for x in cn.split(";") if x.strip()]
        norm_parts = [norm(x) for x in parts]
        for sid in ids:
            f = 0
            if len(parts) == 1 and norm_parts[0] == sid:
                f |= 1
            if norm_parts and norm_parts[0] == sid:
                f |= 2
            if sid in norm_parts:
                f |= 4
            if f:
                out[sid] = f
        return out

    players["mem"] = players.college_name.map(membership)
    players = players[players.mem.map(len) > 0].copy()

    # ---- 2. "in the league" ---------------------------------------------------------------
    # Rostered this season (last_season >= season) and not CUT/RET/EXE-type status.
    stats_ids = set(stats.player_id.unique())
    in_scope = (players.last_season >= a.season) | players.gsis_id.isin(stats_ids)
    players = players[in_scope].copy()
    status_map = {"ACT": "Active", "DEV": "Practice squad", "RES": "Injured reserve", "RSR": "Injured reserve",
                  "RSN": "Injured reserve", "PUP": "Injured reserve", "NWT": "Injured reserve", "SUS": "Suspended",
                  "EXE": "Exempt", "CUT": "Released", "RET": "Retired", "INA": "Inactive"}
    players["status_label"] = players.status.map(status_map).fillna("Other")
    players["in_league"] = ~players.status_label.isin(["Released", "Retired"])

    # ---- 3. draft + honors join -----------------------------------------------------------
    d = draft[draft.gsis_id.notna()].drop_duplicates("gsis_id").set_index("gsis_id")
    def dget(g, col):
        try:
            v = d.at[g, col]
            return None if pd.isna(v) else v
        except KeyError:
            return None

    prow = []
    for _, r in players.iterrows():
        g = r.gsis_id
        rnd, pk = dget(g, "round"), dget(g, "pick")
        prow.append({
            "id": g, "n": r.display_name, "pos": r.position, "pg": r.position_group, "tm": r.latest_team if isinstance(r.latest_team, str) else "",
            "st": r.status_label, "lg": bool(r.in_league), "xp": None if pd.isna(r.years_of_experience) else int(r.years_of_experience),
            "dy": None if pd.isna(r.draft_year) else int(r.draft_year),
            "dr": None if rnd is None else int(rnd), "dk": None if pk is None else int(pk),
            "pb": int(dget(g, "probowls") or 0), "ap": int(dget(g, "allpro") or 0),
            "av": None if dget(g, "car_av") is None else int(dget(g, "car_av")),
            "col": r.college_name, "m": r.mem,
        })

    # ---- 4. weekly stats rows for those players -------------------------------------------
    snaps = pd.read_csv(f"{raw}/snap_counts_{a.season}.csv")
    need_columns(snaps, ["game_type", "pfr_player_id", "week", "offense_snaps", "defense_snaps", "st_snaps", "team", "opponent"], f"snap_counts_{a.season}.csv")
    snaps = snaps[snaps.game_type == "REG"]
    pfr2g = {r.pfr_id: r.gsis_id for r in players.itertuples() if isinstance(r.pfr_id, str)}
    snaps["gsis"] = snaps.pfr_player_id.map(pfr2g)
    snaps = snaps[snaps.gsis.notna()]
    snapk = {(r.gsis, int(r.week)): (int(r.offense_snaps), int(r.defense_snaps), int(r.st_snaps), r.team, r.opponent) for r in snaps.itertuples()}
    st = stats[stats.player_id.isin(players.gsis_id) & (stats.season == a.season)].copy()
    num = st.select_dtypes('number').columns
    st[num] = st[num].fillna(0)
    pg_of = {p["id"]: p.get("pg") for p in prow}
    sacks_kept = 0.0
    sacks_dropped = 0.0
    rows = {}
    for r in st.itertuples(index=False):
        raw_sk = float(r.def_sacks or 0)
        if pg_of.get(r.player_id) in DEFENSE_GROUPS:
            sk = raw_sk
            sacks_kept += raw_sk
        else:
            # def_sacks on a quarterback or other non-defender is not a defensive sack.
            sk = 0.0
            sacks_dropped += raw_sk
        row = [int(r.week), r.team, r.opponent_team, int(r.completions), int(r.attempts), int(r.passing_yards), int(r.passing_tds),
               int(r.passing_interceptions), int(r.carries), int(r.rushing_yards), int(r.rushing_tds), int(r.receptions), int(r.targets),
               int(r.receiving_yards), int(r.receiving_tds), round(float(r.fantasy_points), 2), round(float(r.fantasy_points_ppr), 2),
               int(r.def_tackles_solo), int(r.def_tackle_assists), int(r.def_tackles_for_loss), sk, int(r.def_interceptions),
               int(r.def_pass_defended), int(r.def_fumbles_forced), int(r.def_tds + r.fumble_recovery_tds), int(r.fg_made), int(r.fg_att),
               int(r.pat_made), int(r.pat_att), int(r.special_teams_tds), round(impact(r), 2)]
        sn = snapk.pop((r.player_id, int(r.week)), None)
        row += list(sn[:3]) if sn else [0, 0, 0]
        rows.setdefault(r.player_id, []).append(row)
    # games where a player took snaps but recorded no box-score stat (most offensive linemen): zero stat row + snaps
    zero = [0] * (len(STAT_FIELDS) - 6)
    for (g, w), sn in snapk.items():
        if sum(sn[:3]) <= 0:
            continue
        rows.setdefault(g, []).append([w, sn[3], sn[4]] + zero + list(sn[:3]))
    for g in rows:
        rows[g].sort(key=lambda x: x[0])

    # Jersey numbers from the weekly roster. Latest week that lists a number wins.
    # A missing number stays missing; the page falls back to initials rather than guessing.
    roster = pd.read_csv(f"{raw}/roster_weekly_{a.season}.csv", low_memory=False)
    need_columns(roster, ["gsis_id", "jersey_number", "week"], f"roster_weekly_{a.season}.csv")
    jersey = {}
    numbered = roster[roster.gsis_id.notna() & roster.jersey_number.notna()].copy()
    numbered["week"] = pd.to_numeric(numbered.week, errors="coerce").fillna(0)
    numbered = numbered.sort_values("week")
    for r in numbered.drop_duplicates("gsis_id", keep="last").itertuples(index=False):
        raw_n = r.jersey_number
        if isinstance(raw_n, float) and raw_n == int(raw_n):
            raw_n = int(raw_n)
        text_n = str(raw_n).strip()
        if text_n.endswith(".0"):
            text_n = text_n[:-2]
        if text_n and text_n.lower() != "nan":
            jersey[r.gsis_id] = text_n
    for p in prow:
        if p["id"] in jersey:
            p["jn"] = jersey[p["id"]]

    # ---- salary estimates from Over The Cap, via the nflverse contracts release -----------
    # historical_contracts stores value and apy in millions of dollars.
    # One current contract per player (the larger APY if two rows are marked active).
    # The rookie deal is the largest contract signed in that player's draft year.
    contract_cols = ["player", "is_active", "year_signed", "value", "apy", "otc_id", "gsis_id", "college", "draft_year"]
    contracts = pd.read_parquet(f"{raw}/historical_contracts.parquet", columns=contract_cols)
    need_columns(contracts, contract_cols, "historical_contracts.parquet")
    kept_ids = {p["id"] for p in prow}
    otc_to = {}
    name_to = {}
    for r in players.itertuples(index=False):
        gid = r.gsis_id
        if not isinstance(gid, str) or gid not in kept_ids:
            continue
        if pd.notna(r.otc_id):
            otc_to[int(r.otc_id)] = gid
        if pd.isna(r.draft_year) or not isinstance(r.college_name, str):
            continue
        dy = int(r.draft_year)
        nm = person_key(r.display_name)
        for part in r.college_name.split(";"):
            sid = norm(part)
            if sid:
                name_to.setdefault((nm, sid, dy), set()).add(gid)

    def resolve_gid(row):
        g = row.gsis_id
        if isinstance(g, str) and g in kept_ids:
            return g
        if pd.notna(row.otc_id):
            hit = otc_to.get(int(row.otc_id))
            if hit:
                return hit
        if pd.isna(row.draft_year) or not isinstance(row.college, str):
            return None
        cands = name_to.get((person_key(row.player), norm(row.college), int(row.draft_year)))
        if cands and len(cands) == 1:
            return next(iter(cands))
        return None

    active = contracts.loc[contracts.is_active, contract_cols].copy()
    if active.empty:
        fail("contracts file has no current (is_active) deals")
    if not (0.05 <= float(active.apy.median()) <= 10000):
        fail("contract APY does not look like millions of dollars from Over The Cap")
    active["gid"] = [resolve_gid(r) for r in active.itertuples(index=False)]
    active = active[active.gid.notna()].sort_values(["apy", "value"], ascending=False).drop_duplicates("gid")
    apy_of = {}
    cv_of = {}
    for r in active.itertuples(index=False):
        apy_of[r.gid] = dollars_from_millions(r.apy)
        cv_of[r.gid] = dollars_from_millions(r.value)
    draft_year_num = pd.to_numeric(contracts.draft_year, errors="coerce")
    year_signed_num = pd.to_numeric(contracts.year_signed, errors="coerce")
    rookie = contracts.loc[draft_year_num.notna() & (year_signed_num == draft_year_num), contract_cols].copy()
    rookie["gid"] = [resolve_gid(r) for r in rookie.itertuples(index=False)]
    rookie = rookie[rookie.gid.notna()].sort_values("value", ascending=False).drop_duplicates("gid")
    rv_of = {r.gid: dollars_from_millions(r.value) for r in rookie.itertuples(index=False)}
    if len(apy_of) < 100:
        fail(f"only {len(apy_of)} alumni matched a current contract (expected at least 100)")
    for p in prow:
        apy, cv, rv = apy_of.get(p["id"]), cv_of.get(p["id"]), rv_of.get(p["id"])
        if apy:
            p["apy"] = apy
            p["cv"] = cv or 0
        if rv:
            p["rv"] = rv

    # ---- 5. drafted-from history per school (draft file uses 'Ohio St.' etc., so normalise) --
    draft["sid"] = draft.college.map(norm)
    dh = {}
    for sid in ids:
        sub = draft[(draft.sid == sid) & (draft.season >= 2010)]
        dh[sid] = {int(y): [int(len(g)), int((g["round"] == 1).sum())] for y, g in sub.groupby("season")}

    if st.empty or not st.week.notna().any():
        fail(f"no weekly stat rows for season {a.season} after joining alumni")
    latest_week = int(st.week.max())
    # games per week from the FULL stats file (not just our schools) to detect a week still in progress
    gpw = {int(w): int(n) for w, n in stats[stats.season == a.season].groupby("week").game_id.nunique().items()}
    prior = sorted(v for w, v in gpw.items() if w < latest_week)
    typical = prior[len(prior) // 2] if prior else 16
    partial = [w for w, v in gpw.items() if v < 0.75 * typical]
    complete = [w for w in sorted(gpw) if w not in partial]
    default_week = max(complete) if complete else latest_week
    meta = {
        "title": "Alumni Gridiron (placeholder name)", "season": a.season, "latestWeek": latest_week,
        "weeks": sorted(int(w) for w in st.week.unique()), "gamesByWeek": gpw, "partialWeeks": partial, "defaultWeek": default_week,
        "built": datetime.datetime.now().strftime("%Y-%m-%d %H:%M %Z").strip(),
        "sources": ["nflverse players.csv", f"nflverse stats_player_week_{a.season}", f"nflverse snap_counts_{a.season}", "nflverse draft_picks.csv", "nflverse historical_contracts (Over The Cap, estimates)", "nflverse teams_colors_logos.csv (team names)", f"nflverse roster_weekly_{a.season} (jersey numbers)"],
        "positionGroups": POS_GROUP_ORDER, "statFields": STAT_FIELDS,
    }
    schools = []
    for sch in SCHOOLS:
        row = dict(sch)
        row.pop("espnId", None)  # only ever used to hotlink an official logo
        schools.append(row)
    teams = pd.read_csv(f"{raw}/teams_colors_logos.csv")
    need_columns(teams, ["team_abbr", "team_name"], "teams_colors_logos.csv")
    nfl = {}
    for _, r in teams.iterrows():
        nfl[str(r.team_abbr)] = {"name": r.team_name}
    data = {"meta": meta, "schools": schools, "players": prow, "stats": rows, "draftHist": dh, "nflTeams": nfl}

    # ---- refuse to replace a good snapshot with an empty or broken one ----------------------
    stat_rows = sum(len(v) for v in rows.values())
    in_league = {}
    for sid in ids:
        in_league[sid] = sum(1 for p in prow if p["lg"] and (p["m"].get(sid, 0) & 2))
    problems = []
    if len(prow) < 100:
        problems.append(f"only {len(prow)} players kept (expected at least 100)")
    if stat_rows < 200:
        problems.append(f"only {stat_rows} stat rows (expected at least 200)")
    if latest_week < 1 or not complete:
        problems.append(f"no completed week (latest {latest_week}, complete {complete})")
    if len(nfl) < 32:
        problems.append(f"only {len(nfl)} NFL teams (expected at least 32)")
    if len(schools) != len(SCHOOLS):
        problems.append("school list was not written in full")
    for sid, n in in_league.items():
        if n < 20:
            problems.append(f"{sid} has only {n} alumni in the league under the final-school rule")
    bad_row = next((len(row) for rs in rows.values() for row in rs if len(row) != len(STAT_FIELDS)), None)
    if bad_row is not None:
        problems.append(f"a stat row has {bad_row} fields, expected {len(STAT_FIELDS)}")
    if problems:
        for p in problems:
            print("ERROR:", p, file=sys.stderr)
        fail("refusing to write data/data.js because the snapshot looks empty or broken")

    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    text = "window.DATA = " + json.dumps(data, separators=(",", ":"), default=lambda o: int(o) if hasattr(o, "item") else str(o)) + ";\n"
    if not text.startswith("window.DATA = ") or len(text) < 100_000:
        fail(f"refusing to write a {len(text)} byte data file")
    def without_built(s):
        return re.sub(r'"built":"[^"]*"', '"built":""', s, count=1)
    if os.path.exists(a.out):
        with open(a.out) as f:
            previous = f.read()
        if without_built(previous) == without_built(text):
            print("data unchanged apart from the build timestamp; leaving", a.out, "as-is")
            # fall through to the summary, but do not rewrite the file
            text = None
    wrote = text is not None
    if wrote:
        tmp = a.out + ".tmp"
        try:
            with open(tmp, "w") as f:
                f.write(text)
            os.replace(tmp, a.out)
        finally:
            if os.path.exists(tmp):
                os.remove(tmp)

    # ---- console summary --------------------------------------------------------------------
    print(f"season {a.season}, stats through week {latest_week} (games per week: {gpw}; partial: {partial}; default view week {default_week}); players kept: {len(prow)}; stat rows: {stat_rows}")
    for sid in ids:
        c = {"exact": 0, "final": 0, "any": 0}
        for p in prow:
            if not p["lg"] or sid not in p["m"]:
                continue
            f = p["m"][sid]
            c["exact"] += bool(f & 1); c["final"] += bool(f & 2); c["any"] += bool(f & 4)
        print(f"  {sid:12s} in league now -> exact {c['exact']:3d} | final {c['final']:3d} | any {c['any']:3d}")
    has = sum(1 for p in prow if p.get("jn"))
    print(f"jersey numbers present: {has} / {len(prow)} ({100 * has / len(prow):.1f}%) among kept players")
    paid = [p for p in prow if p.get("apy")]
    print(f"current contracts matched: {len(paid)} / {len(prow)}; rookie deals matched: {sum(1 for p in prow if p.get('rv'))}")
    print(f"defensive sacks counted: {sacks_kept:g}; sacks on non-defenders dropped: {sacks_dropped:g}")
    print(("wrote " if wrote else "kept ") + a.out, os.path.getsize(a.out) // 1024, "KB")

if __name__ == "__main__":
    main()
