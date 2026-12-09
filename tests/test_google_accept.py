"""Google の上の受入の道具（tools/google_accept）と台帳の後直し（src/fixups）。手元の試験。"""

from __future__ import annotations

import pytest

from src import spec
from tests.test_formula_values import EXAMPLES
from tools import google_accept


@pytest.fixture(scope="module")
def books():
    return google_accept.books()


def test_every_example_has_a_book_and_the_extras(books):
    names = [b.name.rsplit("-", 1)[0] for b in books]
    assert names[: len(EXAMPLES)] == [e["id"] for e in EXAMPLES]
    assert names[len(EXAMPLES) :] == [
        "E01_en",
        "E01_th",
        "E01_broken",
        "latest",
        "latest_overflow",
        "latest_after",
    ]


def test_names_are_stable_and_follow_the_contents(books):
    again = google_accept.books()
    assert [b.name for b in books] == [b.name for b in again]
    assert len({b.name.rsplit("-", 1)[1] for b in books}) == len(books)


def test_study_books_read_the_same_cells_as_the_p1_value_check(books):
    """P1 の照合（ready の例は 77 以上・そうでなければ 7）に文の 2 つを足した数。"""
    by_name = {b.name.rsplit("-", 1)[0]: b for b in books}
    for example in EXAMPLES:
        book = by_name[example["id"]]
        ready = google_accept.accept_examples.expected(example)["ready"]
        assert len(book.checks) == (79 if ready else 9), example["id"]
        labels = [c.label for c in book.checks]
        assert len(labels) == len(set(labels)), example["id"]


def test_accept_sheet_rows_follow_the_checks(books):
    book = books[0]
    ws = book.workbook[google_accept.ACCEPT_SHEET]
    assert book.name in ws["A1"].value
    for offset, check in enumerate(book.checks):
        row = google_accept.FIRST_CHECK_ROW + offset
        assert ws[f"A{row}"].value == check.label
        assert ws[f"B{row}"].value == f"={check.ref}"
        assert ws[f"D{row}"].value.startswith(f"=IF(ISERROR(B{row}),FALSE,")
    assert ws[f"A{google_accept.FIRST_CHECK_ROW + len(book.checks)}"].value is None


@pytest.mark.parametrize(
    ("want", "fragment"),
    [
        (None, 'B5=""'),
        (True, "AND(ISLOGICAL(B5),B5=TRUE)"),
        (False, "AND(ISLOGICAL(B5),B5=FALSE)"),
        (3, "ABS(B5-C5)<=1e-09*ABS(C5)+E5"),
        (2.5, "ABS(B5-C5)<=1e-09*ABS(C5)+E5"),
        ("PASS", "AND(ISTEXT(B5),EXACT(B5,C5))"),
    ],
)
def test_ok_formula_by_kind(want, fragment):
    assert fragment in google_accept._ok_formula(5, want)


def test_sensitive_book_breaks_the_named_cell(books):
    broken = next(b for b in books if b.name.startswith("E01_broken"))
    sheet, cell = spec.study_names()["AR_EV"].replace("$", "").split("!")
    assert broken.workbook[sheet][cell].value.endswith("*(1+1E-6)")
    assert broken.expect_bad[0] == "ar.ev"
    assert set(broken.expect_bad) <= {c.label for c in broken.checks}


def test_latest_expected_is_the_newest_row_per_exact_id():
    rows = [r for r in google_accept.LATEST_ROWS if r is not None]
    full = [google_accept._ledger_row(i, *r) for i, r in enumerate(rows)]
    got = [
        (r["gauge_id"], r["study_date"]) for r in google_accept.latest_expected(full)
    ]
    assert got == [
        ("001", 46050.0),
        ("G-001", 46100.0),
        ("g-002", 46000.0),
        ("G-002", 46200.0),
        ("G-003", 46300.0),
    ]


def test_judge_reads_the_one_cell():
    book = google_accept.AcceptBook("X-1", None, [google_accept.Check("a", "A", 1)] * 2)
    assert google_accept.judge(book, "book=X-1¦n=2¦bad=0¦first=") == []
    assert google_accept.judge(book, "book=X-2¦n=2¦bad=0¦first=")
    assert google_accept.judge(book, "book=X-1¦n=1¦bad=0¦first=")
    assert google_accept.judge(book, "book=X-1¦n=2¦bad=1¦first=a")
    sensitive = google_accept.AcceptBook(
        "X-1", None, book.checks, expect_bad=("a", "b")
    )
    assert google_accept.judge(sensitive, "book=X-1¦n=2¦bad=2¦first=b,a") == []
    assert google_accept.judge(sensitive, "book=X-1¦n=2¦bad=0¦first=")
    assert google_accept.judge(sensitive, "book=X-1¦n=2¦bad=1¦first=a")  # b が落ちない
    # ブック全体がエラーで全部落ちても、感度の版の合格にしない
    assert google_accept.judge(sensitive, "book=X-1¦n=2¦bad=3¦first=a,b,c")


def _e01_book(example: dict, checks=None) -> str:
    wb = google_accept.build_study("ja")
    google_accept.fill_study(wb, example)
    return google_accept.book_name(
        "E01", wb, checks or google_accept.study_checks(example)
    )


def test_name_changes_when_one_input_or_one_expected_value_changes():
    """生成器のブックの 1 セル・期待値の 1 つ・合否の幅のどれが変わっても名前が変わる。"""
    import copy

    example = EXAMPLES[0]
    base = _e01_book(example)
    assert _e01_book(copy.deepcopy(example)) == base
    moved = copy.deepcopy(example)
    moved["values"]["A"][0][0] += 0.001
    assert _e01_book(moved) != base
    checks = google_accept.study_checks(example)
    checks[0] = google_accept.Check(checks[0].label, checks[0].ref, 99)
    assert _e01_book(example, checks) != base
    loose = google_accept.study_checks(example)
    loose[-1] = google_accept.Check(loose[-1].label, loose[-1].ref, loose[-1].want, 1.0)
    assert _e01_book(example, loose) != base


def test_after_book_writes_rows_in_ledger_column_order(books):
    after = next(b for b in books if b.name.startswith("latest_after"))
    assert len(after.writes) == len(google_accept.AFTER_ROWS)
    gid = spec.LEDGER_COLUMNS.index("gauge_id")
    assert [row[gid] for row in after.writes] == ["G-010", "G-010", "001"]
    assert all(len(row) == len(spec.LEDGER_COLUMNS) for row in after.writes)
    assert all(v is not None for row in after.writes for v in row)
    ws = after.workbook[spec.SHEET_LEDGER]
    assert ws[f"C{spec.LEDGER_FIRST_ROW}"].value is None  # 台帳は空で上げる
