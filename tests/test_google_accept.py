"""Google の上の受入の道具（tools/google_accept）と台帳の後直し（src/fixups）。手元の試験。"""

from __future__ import annotations

import json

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


def test_book_count_constant_matches(books):
    assert len(books) == google_accept.BOOK_COUNT


def test_ledger_names_follow_the_fixups(books, monkeypatch):
    """後直しの要求を変えると台帳の冊の名前が変わり、調査の冊は変わらない。"""
    monkeypatch.setattr(google_accept.fixups, "LEDGER_ROW_COUNT", 3001)
    again = {b.name.rsplit("-", 1)[0]: b.name for b in google_accept.books()}
    for book in books:
        stem = book.name.rsplit("-", 1)[0]
        assert (again[stem] != book.name) == stem.startswith("latest"), stem


def _readbacks_in(tmp_path, monkeypatch, books, edit=None):
    monkeypatch.setattr(google_accept, "READBACKS", tmp_path)
    for book in books:
        bad = ",".join(book.expect_bad) if book.expect_bad else ""
        count = len(book.expect_bad) if book.expect_bad else 0
        text = f"book={book.name}¦n={len(book.checks)}¦bad={count}¦first={bad}"
        (tmp_path / f"{book.name}.readback.txt").write_text(
            f"ID\n{text}\n", encoding="utf-8"
        )
    if edit:
        edit(tmp_path / f"{books[0].name}.readback.txt")
    monkeypatch.setattr(google_accept, "books", lambda: books)
    return google_accept.check()


def test_check_passes_on_clean_readbacks(tmp_path, monkeypatch, books):
    assert _readbacks_in(tmp_path, monkeypatch, books) == (0, [])


def test_check_reports_a_missing_readback_with_code_3(tmp_path, monkeypatch, books):
    code, lines = _readbacks_in(tmp_path, monkeypatch, books, lambda p: p.unlink())
    assert code == 3 and lines == [f"読み戻しが無い: {books[0].name}"]


@pytest.mark.parametrize(
    "body",
    [
        "ID\nbook=X¦n=79¦bad=1¦first=ar.ev\n",  # 別のブック・食い違い
        "book=only-one-line\n",  # 1 行だけ
        "ID\nbook=X n=79\n",  # A1 の形が違う
        "ID\nbook=X¦n=many¦bad=0¦first=\n",  # 数でない
    ],
)
def test_check_reports_bad_readbacks_with_code_1(tmp_path, monkeypatch, books, body):
    def edit(path):
        path.write_text(body, encoding="utf-8")

    code, lines = _readbacks_in(tmp_path, monkeypatch, books, edit)
    assert code == 1 and len(lines) >= 1 and lines[0].startswith(books[0].name)


def test_cli_values_gives_the_after_rows(books, capsys):
    after = next(b for b in books if b.writes)
    assert google_accept.main(["values", after.name]) == 0
    out = json.loads(capsys.readouterr().out)
    assert out["range"] == "Ledger!A2:AA4"
    assert out["values"] == after.writes
    assert google_accept.main(["values", books[0].name]) == 2


def test_cli_requests_gives_the_ledger_requests(capsys):
    assert google_accept.main(["requests", "Ledger=11", "Latest=22"]) == 0
    got = json.loads(capsys.readouterr().out)
    assert got == google_accept.fixups.ledger_requests(
        {spec.SHEET_LEDGER: 11, spec.SHEET_LATEST: 22}
    )


def test_ledger_books_are_marked_explicitly(books):
    """台帳の冊は名前の頭でなく印で決める（P2a の再レビュー Minor 1）。"""
    marked = [b.name.rsplit("-", 1)[0] for b in books if b.ledger]
    assert marked == ["latest", "latest_overflow", "latest_after"]


def test_parse_refuses_a_cell_without_the_four_items_even_under_python_O():
    with pytest.raises(ValueError, match="項目"):
        google_accept.parse("book=x¦n=1¦bad=0")


def test_names_follow_formats_validations_and_conditional_formats():
    """表示形式・入力規則・条件付き書式を変えると名前が変わる（P2a の最終レビューの Ruling）。"""
    from src.workbook import build_study

    base = google_accept.fingerprint(build_study("ja"))
    wb = build_study("ja")
    wb["Report"]["B11"].number_format = "0.00"
    assert google_accept.fingerprint(wb) != base
    wb = build_study("ja")
    wb["Config"].data_validations.dataValidation[0].formula1 = '"ja,en"'
    assert google_accept.fingerprint(wb) != base
    wb = build_study("ja")
    next(iter(wb["Report"].conditional_formatting)).rules[0].formula = ['R_VERDICT="X"']
    assert google_accept.fingerprint(wb) != base


def test_names_follow_the_colours_and_the_strictness():
    from src.workbook import build_study

    base = google_accept.fingerprint(build_study("ja"))
    wb = build_study("ja")
    rule = next(iter(wb["Report"].conditional_formatting)).rules[0]
    rule.dxf.fill.bgColor.rgb = "FF000000"
    assert google_accept.fingerprint(wb) != base
    wb = build_study("ja")
    wb["Config"].data_validations.dataValidation[0].showErrorMessage = False
    assert google_accept.fingerprint(wb) != base
