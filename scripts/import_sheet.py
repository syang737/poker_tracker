"""Convert the Google Sheet's "Raw Data" tab (exported as CSV) into a SQL import script.

Usage:
    python scripts/import_sheet.py raw.csv --email you@example.com -o import.sql

Then paste import.sql into the Supabase SQL editor. It runs as a single atomic block and refuses
to run if that user already has sessions, so it can't double-import.

A report of every judgement call (defaulted venues, unusual stakes, In/Out that disagree with
Net) goes to stderr. Review it before running the SQL.

Standard library only.
"""

from __future__ import annotations

import argparse
import csv
import re
import sys
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal

# ---------------------------------------------------------------------------
# Venue metadata. Edit this table if a guess is wrong; unknown venues default to a live casino.
# ---------------------------------------------------------------------------
VENUES: dict[str, tuple[str, bool]] = {
    # name: (kind, is_online)
    "Amazon Pokernow": ("online_site", True),
    "ClubGG": ("online_site", True),
    "Pokerstars": ("online_site", True),
    "TinyLeagues": ("online_site", True),
    "Tufts": ("club", False),
    "Ktown Underground": ("club", False),
    "Home Game": ("home", False),
    "Pinto game": ("home", False),
    "GroupMe": ("home", False),
    "Amazon": ("home", False),
    "Webull WTC": ("home", False),
    "Hard Rock Tampa": ("casino", False),
    "Hard Rock Hollywood": ("casino", False),
    "Live!": ("casino", False),
    "Parx": ("casino", False),
    "Palms": ("casino", False),
    "MGM Grand": ("casino", False),
    "Aria": ("casino", False),
    "Venetian": ("casino", False),
    "Win Derby": ("casino", False),
}

# Rows from these venues whose note says "Monthly Sum" are monthly totals, not sessions.
SUMMARY_TAG = "monthly-summary"

TABLE_GAMES = [
    # (pattern, canonical name); checked in order, first match wins
    (r"pai gow", "Pai Gow"),
    (r"blackjack|\bbj\b", "Blackjack"),
    (r"roulette", "Roulette"),
    (r"craps", "Craps"),
]
TOURNAMENT_RE = re.compile(r"tournament|\bmtt\b|bounty", re.I)
STAKE_RE = re.compile(r"\d*\.?\d+(?:/\d*\.?\d+)+")


@dataclass
class ParsedStakes:
    format: str  # cash | tournament | table_game
    games: list[str]
    stakes: str | None
    big_blind: Decimal | None
    notes: list[str] = field(default_factory=list)  # leftover words worth keeping


def _game_for(fragment: str) -> str:
    f = fragment.lower()
    if "big o" in f:
        return "Big O"
    if "5 card" in f:
        return "PLO5"
    if "plo" in f:
        return "PLO"
    if "6+" in f:
        return "Short Deck"
    return "NLH"


def _clean_stake(s: str) -> str:
    # ".5/1" -> "0.5/1", ".25/.50" -> "0.25/0.5"
    parts = []
    for p in s.split("/"):
        d = Decimal(p)
        parts.append(format(d.normalize(), "f"))
    return "/".join(parts)


def parse_stakes(raw: str) -> ParsedStakes:
    text = raw.strip()
    low = text.lower()

    for pattern, name in TABLE_GAMES:
        if re.search(pattern, low):
            notes = [text] if text.lower() != name.lower() else []
            return ParsedStakes("table_game", [name], None, None, notes)

    if TOURNAMENT_RE.search(text):
        notes = [text] if text.lower() != "tournament" else []
        return ParsedStakes("tournament", ["NLH"], None, None, notes)

    if low == "mixed":
        return ParsedStakes("cash", ["Mixed"], None, None)

    parts = [p.strip() for p in re.split(r"\s+\+\s+|\s+and\s+", text) if p.strip()]
    stakes: list[str] = []
    games: list[str] = []
    notes: list[str] = []
    for part in parts:
        m = STAKE_RE.search(part)
        if m:
            stakes.append(_clean_stake(m.group()))
            rest = (part[: m.start()] + part[m.end() :]).strip()
        else:
            rest = part
        game = _game_for(rest)
        if game not in games:
            games.append(game)
        # Keep words that aren't a recognised game marker (e.g. "late night", "RMB", "Rock").
        leftover = re.sub(r"big o|5 card|plo|6\+", "", rest, flags=re.I).strip()
        if leftover:
            notes.append(leftover)

    big_blind = None
    if len(stakes) == 1:
        big_blind = Decimal(stakes[0].split("/")[1])
    return ParsedStakes("cash", games or ["NLH"], " + ".join(stakes) or None, big_blind, notes)


def parse_money(s: str) -> Decimal | None:
    s = s.strip().replace("$", "").replace(",", "")
    return Decimal(s) if s else None


def parse_date(s: str) -> date:
    s = s.strip()
    for fmt in ("%m/%d/%Y", "%m/%d/%y"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            pass
    raise ValueError(f"Unrecognised date: {s!r}")


@dataclass
class Row:
    line: int
    date: date
    venue: str
    stake_raw: str
    parsed: ParsedStakes
    buy_in: Decimal | None
    cash_out: Decimal | None
    net: Decimal
    notes: str | None
    tags: list[str]


def read_rows(path: str, report: list[str]) -> list[Row]:
    rows: list[Row] = []
    with open(path, newline="", encoding="utf-8") as f:
        reader = csv.reader(f)
        header = [h.strip().lower() for h in next(reader)]
        col = {name: header.index(name) for name in ("date", "game type", "stake", "in", "out", "net", "notes")}
        for line, r in enumerate(reader, start=2):
            if not r or not r[col["date"]].strip():
                continue
            venue = r[col["game type"]].strip()
            stake_raw = r[col["stake"]].strip()
            buy_in = parse_money(r[col["in"]])
            cash_out = parse_money(r[col["out"]])
            net = parse_money(r[col["net"]])
            if net is None:
                if buy_in is None or cash_out is None:
                    report.append(f"line {line}: no Net and no In/Out; skipped")
                    continue
                net = cash_out - buy_in
            note_parts = [n for n in [r[col["notes"]].strip()] if n]
            tags: list[str] = []

            if buy_in is not None and cash_out is not None and cash_out - buy_in != net:
                report.append(
                    f"line {line}: In {buy_in} / Out {cash_out} disagree with Net {net}; "
                    "kept Net, moved In/Out to notes"
                )
                note_parts.append(f"Sheet In/Out: {buy_in}/{cash_out}")
                buy_in = cash_out = None

            parsed = parse_stakes(stake_raw)
            note_parts.extend(parsed.notes)

            if note_parts and note_parts[0].lower() == "monthly sum":
                note_parts.pop(0)
                tags.append(SUMMARY_TAG)
            elif venue == "TinyLeagues":
                tags.append(SUMMARY_TAG)

            rows.append(
                Row(
                    line=line,
                    date=parse_date(r[col["date"]]),
                    venue=venue,
                    stake_raw=stake_raw,
                    parsed=parsed,
                    buy_in=buy_in,
                    cash_out=cash_out,
                    net=net,
                    notes="; ".join(note_parts) or None,
                    tags=tags,
                )
            )
    return rows


def sql_str(v: str | None) -> str:
    return "null" if v is None else "'" + v.replace("'", "''") + "'"


def sql_num(v: Decimal | None) -> str:
    return "null" if v is None else str(v)


def sql_arr(items: list[str]) -> str:
    return "array[" + ", ".join(sql_str(i) for i in items) + "]::text[]" if items else "'{}'::text[]"


def build_sql(rows: list[Row], email: str) -> str:
    """One DO block: atomic, no temp tables, no reliance on session state between statements
    (the Supabase SQL editor doesn't guarantee one connection across statements)."""
    venues = sorted({r.venue for r in rows})
    user_lookup = f"select id from auth.users where lower(email) = lower({sql_str(email)})"
    out = [
        "-- Generated by scripts/import_sheet.py. Run once in the Supabase SQL editor.",
        "-- Everything is in one block, so it either fully succeeds or changes nothing.",
        "do $import$",
        "declare",
        "  uid uuid;",
        "begin",
        f"  {user_lookup} into uid;",
        "  if uid is null then",
        "    raise exception 'No user with that email. Create your account in the app first.';",
        "  end if;",
        "  if not exists (select 1 from pg_constraint where conname = 'sessions_format_check'",
        "                 and pg_get_constraintdef(oid) like '%table_game%') then",
        "    raise exception 'Run supabase/migrations/0002_table_games.sql first.';",
        "  end if;",
        "  if exists (select 1 from public.sessions where user_id = uid) then",
        "    raise exception 'This user already has sessions; refusing to import twice.';",
        "  end if;",
        "",
        "  insert into public.venues (user_id, name, kind, is_online_default)",
        "  select uid, v.name, v.kind, v.is_online from (values",
    ]
    vals = []
    for v in venues:
        kind, online = VENUES.get(v, ("casino", False))
        vals.append(f"    ({sql_str(v)}, {sql_str(kind)}, {str(online).lower()})")
    out.append(",\n".join(vals))
    out += [
        "  ) as v(name, kind, is_online)",
        "  on conflict (user_id, lower(name)) do nothing;",
        "",
        "  insert into public.sessions",
        "    (user_id, date, venue_id, is_online, format, games, stakes, big_blind, buy_in, cash_out, net, tags, notes)",
        "  select uid, s.date::date, v.id, v.is_online_default, s.format, s.games, s.stakes, s.big_blind::numeric,",
        "         s.buy_in::numeric, s.cash_out::numeric, s.net::numeric, s.tags, s.notes",
        "  from (values",
    ]
    vals = []
    for r in rows:
        p = r.parsed
        vals.append(
            "    ("
            + ", ".join(
                [
                    sql_str(r.date.isoformat()),
                    sql_str(r.venue),
                    sql_str(p.format),
                    sql_arr(p.games),
                    sql_str(p.stakes),
                    sql_num(p.big_blind),
                    sql_num(r.buy_in),
                    sql_num(r.cash_out),
                    sql_num(r.net),
                    sql_arr(r.tags),
                    sql_str(r.notes),
                ]
            )
            + ")"
        )
    out.append(",\n".join(vals))
    out += [
        "  ) as s(date, venue, format, games, stakes, big_blind, buy_in, cash_out, net, tags, notes)",
        "  join public.venues v on v.user_id = uid and lower(v.name) = lower(s.venue);",
        "end",
        "$import$;",
        "",
        "-- Reconciliation: should match the sheet's Total.",
        "select count(*) as sessions, sum(net) as total_net",
        f"from public.sessions where user_id = ({user_lookup});",
        "",
    ]
    return "\n".join(out)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("csv", help="CSV export of the 'Raw Data' tab")
    ap.add_argument("--email", required=True, help="the email you sign in to the app with")
    ap.add_argument("-o", "--out", help="write SQL to this file (UTF-8) instead of stdout")
    args = ap.parse_args(argv)

    report: list[str] = []
    rows = read_rows(args.csv, report)

    unknown = sorted({r.venue for r in rows} - VENUES.keys())
    for v in unknown:
        report.append(f"venue {v!r}: not in VENUES table; defaulted to live casino")
    for r in rows:
        if r.parsed.notes:
            report.append(f"line {r.line}: stake {r.stake_raw!r} -> {r.parsed.stakes} {r.parsed.games}; "
                          f"kept {r.parsed.notes} in notes")

    by_format: dict[str, list[Row]] = {}
    for r in rows:
        by_format.setdefault(r.parsed.format, []).append(r)

    err = sys.stderr
    err.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[attr-defined]
    print(f"Parsed {len(rows)} sessions, total net {sum(r.net for r in rows)}", file=err)
    for fmt, rs in sorted(by_format.items()):
        print(f"  {fmt:<11} {len(rs):>4} rows  net {sum(r.net for r in rs)}", file=err)
    summaries = [r for r in rows if SUMMARY_TAG in r.tags]
    print(f"  tagged {SUMMARY_TAG}: {len(summaries)} rows", file=err)
    if report:
        print("\nReview:", file=err)
        for line in report:
            print("  - " + line, file=err)

    sql = build_sql(rows, args.email)
    if args.out:
        with open(args.out, "w", encoding="utf-8", newline="\n") as f:
            f.write(sql)
        print(f"\nWrote {args.out}", file=err)
    else:
        # Windows consoles/redirects default to cp1252; notes can contain any character.
        sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[attr-defined]
        sys.stdout.write(sql)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
