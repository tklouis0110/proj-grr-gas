"""`lang` シート（言語の文の表）と、3 言語のいちばん長い文に合わせた行の高さ。

xbar-r-gas 3c686de の localization の `_add_language_table`・`_fit_text` を写して直した。
xbar と違い、日本語の文を後から式に置き換えない（生成器は初めから i18n の式で書く）。
"""

from __future__ import annotations

import math
import re
import unicodedata

from openpyxl.utils import column_index_from_string, get_column_letter
from openpyxl.workbook import Workbook
from openpyxl.worksheet.worksheet import Worksheet

from . import formulas, i18n, spec, styles

# 列の幅 1 に入る半角の字数の見積もり（多く見積もる側に倒す。足りないと文が切れる。
# xbar-r-excel LEARNINGS 2026-09-11「折り返しの容量は列の幅から計算できない」）
_FILL = 0.85


def _units(text: str) -> float:
    """表示の幅（全角 2・半角 1・タイ語の上下の記号 0）。"""
    total = 0.0
    for ch in text:
        if unicodedata.combining(ch):
            continue
        total += 2.0 if unicodedata.east_asian_width(ch) in {"W", "F", "A"} else 1.0
    return total


def lines_needed(text: str, width: float) -> int:
    per_line = max(6.0, width * _FILL)
    return sum(max(1, math.ceil(_units(part) / per_line)) for part in text.split("\n"))


def fit_row(ws: Worksheet, row: int, key: str, first: str, last: str) -> None:
    """結合した first:last の幅に、3 言語のいちばん長い文が収まる行の高さにする。"""
    width = sum(
        ws.column_dimensions[get_column_letter(col)].width or 13
        for col in range(
            column_index_from_string(first), column_index_from_string(last) + 1
        )
    )
    lines = max(lines_needed(value, width) for value in i18n.TEXTS[key])
    ws.row_dimensions[row].height = max(
        ws.row_dimensions[row].height or styles.ROW_HEIGHT, styles.wrap_height(lines)
    )


_LANG_CELL = re.compile(
    rf"^=INDEX\({re.escape(spec.SHEET_LANGUAGE)}!\$B\$(\d+):\$D\$\1,1,"
    rf"{re.escape(spec.LANG_INDEX_NAME)}\)$"
)


def header_lines(ws: Worksheet, row: int) -> int:
    """行の中の `lang` の式のセルごとに、その列の幅で 3 言語の文が要る行数の最大。"""
    keys = {r: k for k, r in i18n.ROWS.items()}
    lines = 1
    for cell in ws[row]:
        found = _LANG_CELL.match(str(cell.value or ""))
        if found:
            width = ws.column_dimensions[get_column_letter(cell.column)].width or 13
            key = keys[int(found.group(1))]
            lines = max(lines, *(lines_needed(v, width) for v in i18n.TEXTS[key]))
    return lines


def fit_header(ws: Worksheet, row: int) -> None:
    """見出しの行を、3 言語のいちばん長い見出しが折り返して収まる高さにする。"""
    ws.row_dimensions[row].height = max(
        ws.row_dimensions[row].height or styles.ROW_HEIGHT,
        styles.wrap_height(header_lines(ws, row)),
    )


def add_language_sheet(wb: Workbook, language_name: str) -> Worksheet:
    """`lang` を末尾に足して隠す。A キー・B ja・C en・D th・E 選んだ言語・G 言語のキー・H 番号。"""
    ws = wb.create_sheet(spec.SHEET_LANGUAGE)
    ws.append(["key", *spec.LANGUAGES, "selected", None, "code", "index"])
    for key, values in i18n.TEXTS.items():
        row = i18n.ROWS[key]
        ws.cell(row, 1, key)
        for col, value in enumerate(values, start=2):
            ws.cell(row, col, value)
        ws.cell(row, 5, f"=INDEX(B{row}:D{row},1,{spec.LANG_INDEX_NAME})")
    for row, code in enumerate(spec.LANGUAGES, start=spec.LANG_FIRST_ROW):
        ws.cell(row, 7, code)
    ws[spec.LANG_INDEX_CELL] = formulas.language_index(language_name)
    for col, width in {"A": 24, "B": 48, "C": 48, "D": 48, "E": 48}.items():
        ws.column_dimensions[col].width = width
    ws.freeze_panes = "B2"
    ws.sheet_state = "hidden"
    return ws
