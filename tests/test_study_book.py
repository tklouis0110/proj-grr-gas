"""保存して読み直した調査の雛形（spec §5.2・§5.4・§5.7）。"""

from __future__ import annotations

import re

import pytest

from src import formulas, i18n, spec, styles
from src.workbook import config_format
from tests.formula_eval import Book
from tests.test_formula_values import CONFIG_KEYS, EXAMPLES, PCT_SOURCE, book_for
from tests.test_view_formulas import VIEW_FUNCTIONS

JAPANESE = re.compile(r"[぀-ヿ㐀-鿿]")
_STRINGS = re.compile(r'"(?:[^"]|"")*"')
_FUNCTION = re.compile(r"\b([A-Z][A-Z0-9.]*)\(")
_LANG_ROW = re.compile(r"lang!\$B\$(\d+):\$D\$\1")


def _formulas(wb) -> dict[str, str]:
    """`Sheet!A1` → 数式（`lang` の E 列を除く）。"""
    out = {}
    for ws in wb.worksheets:
        for row in ws.iter_rows():
            for cell in row:
                if isinstance(cell.value, str) and cell.value.startswith("="):
                    out[f"{ws.title}!{cell.coordinate}"] = cell.value
    return out


def test_sheets_follow_the_spec_and_lang_is_hidden(study):
    assert tuple(study.sheetnames) == spec.STUDY_SHEETS
    assert study[spec.SHEET_LANGUAGE].sheet_state == "hidden"
    assert study.active.title == spec.SHEET_CONFIG


def test_defined_names_are_exactly_the_spec_names(study):
    saved = {name: dn.attr_text for name, dn in study.defined_names.items()}
    assert saved == spec.study_names()


def test_every_core_formula_is_written_unchanged(study):
    """src.formulas の式が 1 文字も変わらずに入っている（golden とは別の網）。"""
    checked = 0
    for book in (formulas.study_formulas(), formulas.study_view_formulas()):
        for sheet, cells in book.items():
            for coordinate, text in cells.items():
                assert study[sheet][coordinate].value == text, (sheet, coordinate)
                checked += 1
    assert (
        checked >= 469
    )  # AR 300・ANOVA 76・Report 75・Input 66・ほか（数え落としで緑にならない）


def _saved_book(wb, example: dict) -> Book:
    """保存したブックのセルと名前に、例の設定と入力を入れる（test_formula_values.book_for と同じ入れ方）。"""
    cells: dict[str, dict[str, object]] = {}
    for ws in wb.worksheets:
        cells[ws.title] = {
            c.coordinate: c.value
            for row in ws.iter_rows()
            for c in row
            if c.value is not None
        }
    for key, name in CONFIG_KEYS.items():
        value = example["config"][key]
        cells[spec.SHEET_CONFIG][spec.CONFIG[name].cell] = (
            PCT_SOURCE if value == "=PCT" else value
        )
    for i, appraiser in enumerate(spec.APPRAISERS):
        for t in range(spec.MAX_TRIALS):
            for j, col in enumerate(spec.PART_COLUMNS):
                coordinate = f"{col}{spec.input_trial_row(i, t)}"
                cells[spec.SHEET_INPUT][coordinate] = example["values"][appraiser][t][j]
    names = {name: dn.attr_text for name, dn in wb.defined_names.items()}
    return Book(cells, names)


SAVED_NAMES = (
    "R_VERDICT",
    "R_REASON",
    "R_MISSING",
    "R_METRIC",
    "R_NDC",
    "R_GRR_PCT_AR",
    "R_GRR_PCT_ANOVA",
    "R_GRR_TOL_PCT",
    "R_R_OUT",
)


@pytest.mark.parametrize("example", EXAMPLES, ids=[e["id"] for e in EXAMPLES])
def test_saved_book_gives_the_same_values_as_the_checked_formulas(study, example):
    """保存したブックを評価器で値にし、P1a で独立の手計算と照らした式（book_for）と比べる。"""
    saved, checked = _saved_book(study, example), book_for(example)
    for name in SAVED_NAMES:
        assert saved.name(name) == checked.name(name), name


def test_config_defaults_formats_and_language(study_books):
    for language in spec.LANGUAGES:
        ws = study_books[language][spec.SHEET_CONFIG]
        for item in spec.CONFIG_ITEMS:
            cell = ws[item.cell]
            want = language if item.key == "CFG_LANG" else item.default
            assert cell.value == want, (language, item.key)
            assert cell.number_format == config_format(item), item.key
            assert cell.comment is not None
            assert cell.comment.text == i18n.text(f"note.{item.key}", language)
    assert (
        study_books["ja"][spec.SHEET_CONFIG][
            spec.CONFIG["CFG_GAUGE_ID"].cell
        ].number_format
        == "@"
    )


def _validations(ws) -> dict[str, object]:
    out = {}
    for dv in ws.data_validations.dataValidation:
        for cell_range in str(dv.sqref).split():
            out[cell_range] = dv
    return out


def test_config_validations_come_from_spec_config(study):
    """入力規則は spec.CONFIG の範囲とリストから（R-24 と同じ所）。外れた値を拒む。"""
    found = _validations(study[spec.SHEET_CONFIG])
    for item in spec.CONFIG_ITEMS:
        if item.kind == spec.KIND_TEXT:
            assert item.cell not in found, item.key
            continue
        dv = found[item.cell]
        assert dv.showErrorMessage and dv.errorStyle == "stop", item.key
        assert dv.error, item.key
        assert dv.allow_blank == (item.default is None), item.key
        if item.choices:
            listed = dv.formula1.strip('"').split(",")
            assert listed == [str(c) for c in item.choices] or listed == ["6", "5.15"]
        elif item.kind == spec.KIND_INT:
            assert dv.type == "whole"
            assert (float(dv.formula1), float(dv.formula2)) == (
                item.minimum,
                item.maximum,
            )
        elif item.kind == spec.KIND_DATE:
            assert dv.type == "date"
            assert (int(dv.formula1), int(dv.formula2)) == (
                36526,
                73415,
            )  # 2000-01-01・2100-12-31
        elif item.minimum is not None and item.maximum is not None:
            assert dv.type == "decimal"
            assert (float(dv.formula1), float(dv.formula2)) == (
                item.minimum,
                item.maximum,
            )
    assert found[spec.CONFIG["CFG_RESOLUTION"].cell].operator == "greaterThanOrEqual"


def test_validation_messages_are_in_the_build_language(study_books):
    en = _validations(study_books["en"][spec.SHEET_CONFIG])
    th = _validations(study_books["th"][spec.SHEET_CONFIG])
    cell = spec.CONFIG["CFG_PARTS"].cell
    assert en[cell].error == "Enter a whole number from 5 to 10."
    assert "5" in th[cell].error and re.search(r"[฀-๿]", th[cell].error)


def test_input_cells_are_ninety_blank_inputs(study):
    ws = study[spec.SHEET_INPUT]
    count = 0
    for cell_range in spec.INPUT_RANGES.values():
        for row in ws[cell_range]:
            for cell in row:
                assert cell.value is None
                assert cell.style == styles.STYLE_INPUT
                count += 1
    assert count == 90


def test_input_has_grey_and_red_rules(study):
    rules = study[spec.SHEET_INPUT].conditional_formatting
    found = {str(cf.sqref): [r.formula[0] for r in cf.rules] for cf in rules}
    for cell_range, formula, _ in formulas.input_rules():
        assert formula in found[cell_range], cell_range
    grey = [
        r
        for cf in rules
        for r in cf.rules
        if r.dxf.fill is not None and r.dxf.fill.bgColor.rgb == styles.argb("gg1")
    ]
    assert len(grey) == sum(
        1 for *_, kind in formulas.input_rules() if kind == "unused"
    )


def test_report_verdict_colours_and_hidden_values(study):
    ws = study[spec.SHEET_REPORT]
    rules = [r for cf in ws.conditional_formatting for r in cf.rules]
    by_level = {r.formula[0]: r.dxf.fill.bgColor.rgb for r in rules}
    assert by_level['R_VERDICT="PASS"'] == styles.argb("outk")
    assert by_level['R_VERDICT="FAIL"'] == styles.argb("red")
    assert by_level['R_VERDICT="NA"'] == styles.argb("gg1")
    for col in (spec.REPORT_NAME_COLUMN, spec.REPORT_VALUE_COLUMN):
        assert ws.column_dimensions[col].hidden
    for name, coordinate in spec.REPORT_CELLS.items():
        assert ws[f"{spec.REPORT_NAME_COLUMN}{coordinate[1:]}"].value == name


def test_report_prints_on_one_a4_landscape_page(study):
    ws = study[spec.SHEET_REPORT]
    assert ws.page_setup.orientation == "landscape"
    assert int(ws.page_setup.paperSize) == int(ws.PAPERSIZE_A4)
    assert ws.sheet_properties.pageSetUpPr.fitToPage
    assert (ws.page_setup.fitToWidth, ws.page_setup.fitToHeight) == (1, 1)
    assert "$A$1:$L$68" in str(ws.print_area)


def test_chart_titles_sit_above_the_reserved_areas(study):
    ws = study[spec.SHEET_REPORT]
    for key, anchor in spec.REPORT_CHART_ANCHORS.items():
        title = ws[formulas.chart_title_cell(anchor)]
        assert title.value == i18n.cell(f"chart.{key}")
        assert ws[anchor].value is None  # 図を置く所は空けておく（図は P2）


def test_no_japanese_outside_the_catalog(study):
    """見える文はどれも lang の式。日本語の文がシートに直に書かれていない（3 言語で替わる）。"""
    for ws in study.worksheets:
        if ws.title == spec.SHEET_LANGUAGE:
            continue
        for row in ws.iter_rows():
            for cell in row:
                if isinstance(cell.value, str):
                    assert not JAPANESE.search(cell.value), (ws.title, cell.coordinate)


def test_every_lang_reference_points_at_its_key(study):
    lang = study[spec.SHEET_LANGUAGE]
    rows = set()
    for text in _formulas(study).values():
        rows.update(int(r) for r in _LANG_ROW.findall(text))
    assert len(rows) > 100
    keys = {row: key for key, row in i18n.ROWS.items()}
    for row in rows:
        assert lang[f"A{row}"].value == keys[row]
    assert lang[spec.LANG_INDEX_CELL].value == formulas.language_index("CFG_LANG")
    assert [lang[f"G{r}"].value for r in (2, 3, 4)] == list(spec.LANGUAGES)


def test_all_formulas_use_google_functions(study):
    bad = []
    for where, text in _formulas(study).items():
        bare = _STRINGS.sub('""', text)
        if "IFERROR" in bare or "LET(" in bare or "_xl" in bare:
            bad.append(where)
        bad.extend(
            (where, fn) for fn in _FUNCTION.findall(bare) if fn not in VIEW_FUNCTIONS
        )
    assert not bad, bad[:10]


def test_long_texts_have_room_for_the_longest_language(study):
    guide = study[spec.SHEET_GUIDE]
    heights = {r: guide.row_dimensions[r].height or 0 for r in range(5, 5 + 3 * 8, 3)}
    assert all(h >= 2 * styles.WRAP_LINE_HEIGHT for h in heights.values()), heights
    assert (
        heights[5 + 3 * 5] >= 4 * styles.WRAP_LINE_HEIGHT
    )  # 6. 判定（いちばん長いタイ語の文）


def _header_need(ws, row: int) -> float:
    """行の中の lang の見出しごとに、その列の幅で 3 言語が要る行数（試験の側で数え直す）。"""
    from openpyxl.utils import get_column_letter

    from src.localization import lines_needed

    keys = {r: k for k, r in i18n.ROWS.items()}
    lines = 1
    for cell in ws[row]:
        found = _LANG_ROW.search(str(cell.value or ""))
        if found and str(cell.value).startswith("=INDEX("):
            width = ws.column_dimensions[get_column_letter(cell.column)].width or 13
            for text in i18n.TEXTS[keys[int(found.group(1))]]:
                lines = max(lines, lines_needed(text, width))
    return styles.wrap_height(lines)


def test_header_rows_fit_the_longest_language(study):
    """見出しの行の高さは 3 言語のいちばん長い見出しで決める（タイ語が切れない。挑戦の子の所見）。"""
    rows = [
        (spec.SHEET_CONFIG, spec.ROW_HEADER),
        (spec.SHEET_INPUT, spec.ROW_HEADER),
        (spec.SHEET_AR, spec.ROW_HEADER),
        (spec.SHEET_ANOVA, spec.ROW_HEADER),
        (spec.SHEET_REPORT, spec.REPORT_COMPONENT_FIRST_ROW - 1),
    ]
    for sheet, row in rows:
        ws = study[sheet]
        assert (ws.row_dimensions[row].height or 0) >= _header_need(ws, row), sheet
    report = study[spec.SHEET_REPORT]
    header = report.row_dimensions[spec.REPORT_COMPONENT_FIRST_ROW - 1].height
    assert (
        header >= 4 * styles.WRAP_LINE_HEIGHT
    )  # タイ語の "AR %TV (ร้อยละ…)" は幅 11 で 4 行
