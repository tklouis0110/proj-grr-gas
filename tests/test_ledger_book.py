"""保存して読み直した台帳（spec §5.2・R-19・R-23）。"""

from __future__ import annotations

import re

from openpyxl.utils import range_boundaries

from src import formulas, i18n, spec, styles

JAPANESE = re.compile(r"[぀-ヿ㐀-鿿]")


def test_sheets_names_and_language(ledger, ledger_books):
    assert tuple(ledger.sheetnames) == spec.LEDGER_SHEETS
    assert ledger[spec.SHEET_LANGUAGE].sheet_state == "hidden"
    saved = {name: dn.attr_text for name, dn in ledger.defined_names.items()}
    assert saved == spec.ledger_names()
    for language in spec.LANGUAGES:
        config = ledger_books[language][spec.SHEET_CONFIG]
        assert config[spec.LEDGER_LANGUAGE_CELL].value == language
    lang = ledger[spec.SHEET_LANGUAGE]
    assert lang[spec.LANG_INDEX_CELL].value == formulas.language_index("LG_LANG")


def test_ledger_header_follows_the_27_keys(ledger):
    ws = ledger[spec.SHEET_LEDGER]
    for key in spec.LEDGER_COLUMNS:
        cell = ws[f"{spec.ledger_column(key)}{spec.LEDGER_HEADER_ROW}"]
        assert cell.value == i18n.cell(f"ledger.{key}"), key
    assert ws[f"AB{spec.LEDGER_HEADER_ROW}"].value is None
    assert ws.freeze_panes == "A2"


def test_gauge_id_column_keeps_text(ledger):
    """「001」を数にしない（R-19）。書式は値より先に、転記の行の全部に置く。"""
    ws = ledger[spec.SHEET_LEDGER]
    col = spec.ledger_column("gauge_id")
    for row in (spec.LEDGER_FIRST_ROW, spec.LEDGER_LAST_ROW):
        assert ws[f"{col}{row}"].number_format == "@"
    date_col = spec.ledger_column("study_date")
    assert ws[f"{date_col}{spec.LEDGER_LAST_ROW}"].number_format == "yyyy-mm-dd"


def test_latest_formulas_are_written_unchanged(ledger):
    ws = ledger[spec.SHEET_LATEST]
    cells = formulas.ledger_formulas()[spec.SHEET_LATEST]
    for coordinate, text in cells.items():
        assert ws[coordinate].value == text, coordinate
    assert len(cells) > spec.LEDGER_MAX_ROWS
    warning = formulas.ledger_view_formulas()[spec.SHEET_LATEST][
        spec.LATEST_WARNING_CELL
    ]
    assert ws[spec.LATEST_WARNING_CELL].value == warning
    assert (
        "LATEST_OVERFLOW>0" in warning and i18n.expression("latest.overflow") in warning
    )


def test_latest_has_no_merge_over_the_flag_column(ledger):
    """旗の列 L（行 2〜1001）にかかる結合をしない（P1a の最終の確認 Minor）。"""
    ws = ledger[spec.SHEET_LATEST]
    flag = ord(spec.LATEST_FLAG_COLUMN) - ord("A") + 1
    for merged in ws.merged_cells.ranges:
        min_col, _, max_col, _ = range_boundaries(str(merged))
        assert not (min_col <= flag <= max_col), str(merged)
    assert ws.column_dimensions[spec.LATEST_FLAG_COLUMN].hidden


def test_latest_colours_verdict_and_overdue(ledger):
    ws = ledger[spec.SHEET_LATEST]
    rules = {str(cf.sqref): list(cf.rules) for cf in ws.conditional_formatting}
    first, last = spec.LATEST_FIRST_ROW, spec.LATEST_LAST_ROW
    verdicts = rules[f"D{first}:D{last}"]
    assert {r.formula[0] for r in verdicts} == {
        f'$D{first}="{v}"' for v in spec.VERDICTS
    }
    (overdue,) = rules[f"G{first}:G{last}"]
    assert "TODAY()" in overdue.formula[0]
    assert overdue.dxf.fill.bgColor.rgb == styles.argb("red")


def test_ledger_language_cell_rejects_other_codes(ledger):
    ws = ledger[spec.SHEET_CONFIG]
    (dv,) = ws.data_validations.dataValidation
    assert str(dv.sqref) == spec.LEDGER_LANGUAGE_CELL
    assert dv.formula1 == '"ja,en,th"' and dv.showErrorMessage


def test_no_japanese_outside_the_catalog(ledger):
    for ws in ledger.worksheets:
        if ws.title == spec.SHEET_LANGUAGE:
            continue
        for row in ws.iter_rows():
            for cell in row:
                if isinstance(cell.value, str):
                    assert not JAPANESE.search(cell.value), (ws.title, cell.coordinate)


def test_header_rows_fit_the_longest_language(ledger):
    from tests.test_study_book import _header_need

    for sheet, row in (
        (spec.SHEET_LEDGER, spec.LEDGER_HEADER_ROW),
        (spec.SHEET_LATEST, spec.ROW_HEADER),
    ):
        ws = ledger[sheet]
        assert (ws.row_dimensions[row].height or 0) >= _header_need(ws, row), sheet
    ws = ledger[spec.SHEET_LEDGER]
    assert (
        ws.row_dimensions[spec.LEDGER_HEADER_ROW].height >= 3 * styles.WRAP_LINE_HEIGHT
    )


def test_text_format_stops_at_the_last_ledger_row(ledger):
    """`@` を置くのは 1,001 行目まで。1,002 行目から先は P3 の転記が書く前に `@` を置く（申し送り）。"""
    ws = ledger[spec.SHEET_LEDGER]
    col = spec.ledger_column("gauge_id")
    assert spec.LEDGER_LAST_ROW == 1001
    assert ws[f"{col}{spec.LEDGER_LAST_ROW}"].number_format == "@"
    assert ws[f"{col}{spec.LEDGER_LAST_ROW + 1}"].number_format == "General"
