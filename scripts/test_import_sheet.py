from decimal import Decimal

import pytest

from import_sheet import parse_date, parse_money, parse_stakes


@pytest.mark.parametrize(
    "raw, fmt, games, stakes, bb",
    [
        (".5/1", "cash", ["NLH"], "0.5/1", Decimal("1")),
        (".5/1/2", "cash", ["NLH"], "0.5/1/2", Decimal("1")),
        (".25/.50", "cash", ["NLH"], "0.25/0.5", Decimal("0.5")),
        ("2/2 PLO", "cash", ["PLO"], "2/2", Decimal("2")),
        ("5/5 5 card", "cash", ["PLO5"], "5/5", Decimal("5")),
        ("2/5 + 5/5 big o", "cash", ["NLH", "Big O"], "2/5 + 5/5", None),
        ("5/5 5 card + 2/5", "cash", ["PLO5", "NLH"], "5/5 + 2/5", None),
        ("2/2 PLO + 2/5", "cash", ["PLO", "NLH"], "2/2 + 2/5", None),
        ("1/2 and 1/3", "cash", ["NLH"], "1/2 + 1/3", None),
        ("1/1 6+", "cash", ["Short Deck"], "1/1", Decimal("1")),
        ("Mixed", "cash", ["Mixed"], None, None),
        ("Blackjack", "table_game", ["Blackjack"], None, None),
        ("Free Bet BJ", "table_game", ["Blackjack"], None, None),
        ("Pai Gow Poker", "table_game", ["Pai Gow"], None, None),
        ("Roulette", "table_game", ["Roulette"], None, None),
        ("Turbo Bounty MTT", "tournament", ["NLH"], None, None),
        ("Tournament ", "tournament", ["NLH"], None, None),
    ],
)
def test_parse_stakes(raw, fmt, games, stakes, bb):
    p = parse_stakes(raw)
    assert (p.format, p.games, p.stakes, p.big_blind) == (fmt, games, stakes, bb)


def test_leftover_words_kept_as_notes():
    assert parse_stakes("late night 2/2 PLO").notes == ["late night"]
    assert parse_stakes("10/10 RMB").notes == ["RMB"]
    assert parse_stakes("1/2").notes == []


def test_parse_money():
    assert parse_money("$1,186.10") == Decimal("1186.10")
    assert parse_money("-$200.00") == Decimal("-200.00")
    assert parse_money(" ") is None


def test_parse_date_two_and_four_digit_years():
    assert parse_date("11/28/2022").isoformat() == "2022-11-28"
    assert parse_date("3/7/23").isoformat() == "2023-03-07"


def test_output_file_is_utf8_with_non_ascii_notes(tmp_path):
    from import_sheet import main

    csv_path = tmp_path / "raw.csv"
    csv_path.write_text(
        "Date,Game type,Stake,In ,Out,Net,Cumulative Net,Notes\n"
        "1/2/2023,Café Game,1/2,$100.00,$150.00,$50.00,$50.00,niño → river\n",
        encoding="utf-8",
    )
    out = tmp_path / "import.sql"
    assert main([str(csv_path), "--email", "me@example.com", "-o", str(out)]) == 0
    sql = out.read_text(encoding="utf-8")
    assert "niño → river" in sql and "'Café Game'" in sql
    sql.encode("utf-8")  # round-trips
