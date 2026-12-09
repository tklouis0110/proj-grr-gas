"""P1b の最後の確認で見つかったものの試験（最終レビュー・確認点の役の所見）。"""

from __future__ import annotations

import re
from pathlib import Path

import pytest
from openpyxl.utils import range_boundaries

from src import build, formulas, i18n, spec, styles
from src.layout import NF_GENERAL, NF_PCT
from tests.formula_eval import Book
from tests.test_formula_values import EXAMPLES, book_for

# --- data-quality（CRITICAL）: 上に空の行があっても、1,001 行目より下の行を数える ---


@pytest.mark.parametrize(("blank_above", "below"), [(2, 2), (0, 3), (5, 0)])
def test_overflow_counts_only_rows_beyond_the_window(blank_above, below):
    col = spec.ledger_column("gauge_id")
    ledger = {}
    for i in range(spec.LEDGER_MAX_ROWS):
        if i >= blank_above:  # 上の blank_above 行は手で値を消した行
            ledger[f"{col}{spec.LEDGER_FIRST_ROW + i}"] = f"G-{i}"
    for k in range(below):
        ledger[f"{col}{spec.LEDGER_LAST_ROW + 1 + k}"] = f"X-{k}"
    latest = formulas.ledger_formulas()[spec.SHEET_LATEST]
    book = Book(
        {spec.SHEET_LEDGER: ledger, spec.SHEET_LATEST: latest}, spec.ledger_names()
    )
    assert book.name(spec.LATEST_OVERFLOW_NAME) == float(below)


# --- 最終レビュー Important・field-ops: Report の数のセルを丸めない ---


def test_report_spec_and_tolerance_are_not_rounded(study):
    ws = study[spec.SHEET_REPORT]
    for coordinate in ("H6", "I6", "K6"):
        assert ws[coordinate].number_format == NF_GENERAL, coordinate


def test_report_percent_format_only_on_percent_cells(study):
    """% の形（0.0）は % を引く式のセルだけ。ほかの数のセルは表に無ければ General。"""
    ws = study[spec.SHEET_REPORT]
    for coordinate, text in formulas.study_view_formulas()[spec.SHEET_REPORT].items():
        if ws[coordinate].number_format != NF_PCT:
            continue
        percent = "_PCT" in text or "R_METRIC" in text or "CONTRIB" in text
        assert percent or "100*" in text, (coordinate, text)


# --- field-ops: Input の 90 の入力のセルは数だけを通す ---


def test_input_cells_reject_text(study):
    ws = study[spec.SHEET_INPUT]
    covered = set()
    for dv in ws.data_validations.dataValidation:
        assert dv.type == "decimal" and dv.showErrorMessage and dv.allow_blank
        assert dv.error == i18n.text("valid.number_any", "ja")
        for cell_range in str(dv.sqref).split():
            covered.add(cell_range)
    assert covered == set(spec.INPUT_RANGES.values())


# --- testing: 赤の規則（範囲 R > UCL_R）を値で確かめる ---


def _over_rules():
    return [
        (range_boundaries(rng), formula)
        for rng, formula, kind in formulas.input_rules()
        if kind == "over"
    ]


def test_red_ranges_are_exactly_those_above_ucl():
    example = next(e for e in EXAMPLES if e["id"] == "E07")  # r_out > 0 の例
    book = book_for(example)
    ucl = book.name("AR_UCL_R")
    first = spec.PART_COLUMNS[0]
    reds = 0
    for (c1, r1, c2, _), formula in _over_rules():
        for col in range(c1, c2 + 1):
            letter = chr(ord("A") + col - 1)
            text = re.sub(rf"\b{first}{r1}\b", f"{letter}{r1}", formula)
            cell = f"ZZ{r1}{letter}"
            book.cells[spec.SHEET_INPUT][cell] = "=" + text
            got = bool(book.value(spec.SHEET_INPUT, cell))
            value = book.value(spec.SHEET_INPUT, f"{letter}{r1}")
            want = isinstance(value, float | int) and value > ucl
            assert got == want, (letter, r1)
            reds += got
    assert reds == book.name("AR_R_OUT") > 0


# --- testing: リストの入力規則は、その項目の choices と同じ文字 ---


def test_list_validations_match_each_items_choices(study):
    found = {}
    for dv in study[spec.SHEET_CONFIG].data_validations.dataValidation:
        found[str(dv.sqref)] = dv
    expected = {"CFG_SPREAD": ["6", "5.15"]}
    for item in spec.CONFIG_ITEMS:
        if not item.choices:
            continue
        listed = found[item.cell].formula1.strip('"').split(",")
        assert listed == expected.get(item.key, [str(c) for c in item.choices]), (
            item.key
        )


# --- testing: Latest の期限切れの式 ---


def test_overdue_rule_is_exact(ledger):
    ws = ledger[spec.SHEET_LATEST]
    first = spec.LATEST_FIRST_ROW
    formulas_found = [
        r.formula[0] for cf in ws.conditional_formatting for r in cf.rules
    ]
    assert f"AND(ISNUMBER($G{first}),$G{first}<TODAY())" in formulas_found


# --- field-ops: Ledger の見出しに「行を消さない」 ---


def test_ledger_header_warns_not_to_delete_rows(ledger_books):
    for language in spec.LANGUAGES:
        cell = ledger_books[language][spec.SHEET_LEDGER]["A1"]
        assert cell.comment is not None
        assert cell.comment.text == i18n.text("latest.note", language)


# --- targeted: golden を取り直す印が残ったまま verify を回さない ---


def test_verify_never_runs_with_the_golden_update_flag():
    root = Path(__file__).resolve().parent.parent
    verify = (root / "scripts" / "verify.sh").read_text(encoding="utf-8")
    line = next(x for x in verify.splitlines() if "pytest -q" in x)
    assert "env -u UPDATE_FORMULA_GOLDEN" in line


# --- testing: CLI の失敗の道と、端末での上書きの確かめ ---


def test_main_reports_failure_without_traceback(tmp_path, capsys):
    blocker = tmp_path / "file"
    blocker.write_text("x", encoding="utf-8")
    assert build.main(["--file", "study", "--out", str(blocker), "--force"]) == 1
    err = capsys.readouterr().err
    assert "作れませんでした" in err and "Traceback" not in err


@pytest.mark.parametrize(("answer", "code"), [("y", 0), ("n", 1)])
def test_terminal_overwrite_asks(tmp_path, monkeypatch, answer, code):
    out = tmp_path / "out"
    assert build.main(["--file", "ledger", "--out", str(out), "--force"]) == 0
    monkeypatch.setattr(build.sys.stdin, "isatty", lambda: True, raising=False)
    monkeypatch.setattr("builtins.input", lambda _prompt: answer)
    assert build.main(["--file", "ledger", "--out", str(out)]) == code


# --- maintainability: 言語のキーの確かめは明示の ValueError ---


def test_unknown_language_is_rejected_by_both_builders():
    from src.ledger_book import build_ledger
    from src.workbook import build_study

    for builder in (build_study, build_ledger):
        with pytest.raises(ValueError, match="Unsupported language"):
            builder("fr")


def test_reason_row_fits_every_reason(study):
    from src.localization import lines_needed

    ws = study[spec.SHEET_REPORT]
    row = int(spec.REPORT_REASON_CELL[1:])
    width = sum(ws.column_dimensions[c].width for c in "DEFGHIJKL")
    need = max(
        lines_needed(text, width)
        for key in (f"reason.{r}" for r in (*spec.REASONS, "NDC"))
        for text in i18n.TEXTS[key]
    )
    assert ws.row_dimensions[row].height >= styles.wrap_height(need)


# --- red-team: R-23 の警告の文が切れない・保存の途中の失敗で壊れたファイルを残さない ---


def test_overflow_warning_has_room_to_wrap(ledger):
    from src.localization import lines_needed

    ws = ledger[spec.SHEET_LATEST]
    cell = spec.LATEST_WARNING_CELL
    merged = [str(m) for m in ws.merged_cells.ranges if cell in m]
    assert merged == [f"{cell}:I{cell[1:]}"]
    assert ws[cell].alignment.wrap_text
    width = sum(ws.column_dimensions[c].width for c in "EFGHI")
    need = max(lines_needed(t, width) for t in i18n.TEXTS["latest.overflow"])
    assert ws.row_dimensions[int(cell[1:])].height >= styles.wrap_height(need)


def test_failed_save_leaves_no_file(tmp_path, monkeypatch, capsys):
    from openpyxl.workbook.workbook import Workbook

    def broken_save(_self, filename):
        Path(filename).write_bytes(b"half")
        raise OSError("disk full")

    monkeypatch.setattr(Workbook, "save", broken_save)
    out = tmp_path / "out"
    assert build.main(["--file", "study", "--out", str(out), "--force"]) == 1
    assert list(out.iterdir()) == []
    assert "作れませんでした" in capsys.readouterr().err
