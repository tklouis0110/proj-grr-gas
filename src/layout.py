"""シートを組む共通の道具（見出し・帯・入力と計算のセル・入力規則・印刷・名前）。

xbar-r-gas 3c686de の workbook の `_setup_sheet`・`_section_label`・`_style_input`・
`_set_print_layout`・`_finalize_sheet` を写して直した。文は i18n の式で書く。
"""

from __future__ import annotations

from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.utils import column_index_from_string, get_column_letter
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.page import PageMargins
from openpyxl.worksheet.worksheet import Worksheet

from . import i18n, spec, styles

COMMENT_AUTHOR = "GRR Builder"

# 表示形式（数のセルは Arial。値の大きさが分からない計算の値は General で丸めない）
NF_GENERAL = "General"
NF_TEXT = "@"
NF_PCT = "0.0"
NF_INT = "0"
NF_P = "0.0000"
NF_COEF = "0.0000"
NF_DATE = "yyyy-mm-dd"
NF_DATETIME = "yyyy-mm-dd hh:mm:ss"


def new_workbook() -> Workbook:
    wb = Workbook()
    wb.remove(wb.active)
    styles.register_styles(wb)
    return wb


def setup_sheet(ws: Worksheet, eyebrow: str, title_key: str, last_column: str) -> None:
    """1 行目にアイブロウ（ASCII。言語で替えない）、2 行目に題（lang の式）と題の下の線。"""
    ws[f"A{spec.ROW_EYEBROW}"] = eyebrow
    ws[f"A{spec.ROW_EYEBROW}"].style = styles.STYLE_EYEBROW
    ws[f"A{spec.ROW_TITLE}"] = i18n.cell(title_key)
    ws[f"A{spec.ROW_TITLE}"].style = styles.STYLE_HEADING
    for col in range(2, column_index_from_string(last_column) + 1):
        ws.cell(spec.ROW_TITLE, col).border = styles.title_underline()
    ws.row_dimensions[spec.ROW_EYEBROW].height = styles.ROW_HEIGHT
    ws.row_dimensions[spec.ROW_TITLE].height = styles.ROW_HEIGHT
    ws.sheet_view.showGridLines = False
    ws.sheet_view.zoomScale = 100
    ws.sheet_properties.tabColor = styles.rgb("head")
    ws.sheet_format.defaultRowHeight = styles.ROW_HEIGHT
    ws.sheet_format.customHeight = True


def band(ws: Worksheet, row: int, key: str, last_column: str) -> None:
    """節の帯（HEAD の地に白の太字）。A から last_column まで結合する。"""
    ws.merge_cells(f"A{row}:{last_column}{row}")
    ws[f"A{row}"] = i18n.cell(key)
    ws[f"A{row}"].style = styles.STYLE_BAND
    ws.row_dimensions[row].height = styles.ROW_HEIGHT


def label(ws: Worksheet, coordinate: str, value: str, *, bold: bool = False) -> None:
    """ラベル。`@` で始まれば lang のキー、そうでなければ言語に依らない記号の文。"""
    ws[coordinate] = i18n.cell(value[1:]) if value.startswith("@") else value
    ws[coordinate].font = styles.font(bold=bold)


def header(ws: Worksheet, coordinate: str, value, *, input_below: bool = False) -> None:
    """列の見出し（下に入力のセルを持つ列は下線が BLUE）。数の見出しは Arial。"""
    cell = ws[coordinate]
    if isinstance(value, str) and value.startswith("@"):
        cell.value = i18n.cell(value[1:])
    else:
        cell.value = value
    cell.style = (
        styles.STYLE_HEADER_ROW_INPUT if input_below else styles.STYLE_HEADER_ROW
    )
    if isinstance(value, int):
        cell.font = styles.font(bold=True, number=True)


def style_input(cell, number_format: str, *, table: bool = False) -> None:
    """入力のセル。`table=True` は見出しの行の下に並ぶ表の入力。"""
    cell.style = styles.STYLE_INPUT if table else styles.STYLE_INPUT_SINGLE
    cell.number_format = number_format
    number = number_format not in (NF_GENERAL, NF_TEXT) or table
    cell.font = styles.font("blue", number=number)


def style_formula(
    cell, number_format: str = NF_GENERAL, *, number: bool = True
) -> None:
    """計算のセル。数を返すセルは Arial（`number=False` は文を返すセル）。"""
    cell.style = styles.STYLE_FORMULA
    cell.number_format = number_format
    cell.font = styles.font(number=number)


def note(cell, text: str, *, width: int = 320, height: int = 160) -> None:
    comment = Comment(text, COMMENT_AUTHOR)
    comment.width = width
    comment.height = height
    cell.comment = comment


def add_validation(ws: Worksheet, validation: DataValidation, cell_range: str) -> None:
    validation.showErrorMessage = True
    validation.errorStyle = "stop"
    ws.add_data_validation(validation)
    validation.add(cell_range)


def widths(ws: Worksheet, by_column: dict[str, float]) -> None:
    for column, width in by_column.items():
        ws.column_dimensions[column].width = width


def print_layout(
    ws: Worksheet, area: str, *, landscape: bool = True, fit_height: int = 1
) -> None:
    """A4。幅は 1 ページ、縦は `fit_height` ページ（0 は何ページでも）。"""
    ws.print_area = area
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.orientation = "landscape" if landscape else "portrait"
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = fit_height
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_margins = PageMargins(
        left=0.25, right=0.25, top=0.3, bottom=0.3, header=0.15, footer=0.15
    )


def finalize_sheet(ws: Worksheet, freeze: str | None = None) -> None:
    """固定の枠を置き、保存時の選択を A1 に戻す。"""
    if freeze:
        ws.freeze_panes = freeze
    if ws.sheet_view.selection:
        ws.sheet_view.selection[0].activeCell = "A1"
        ws.sheet_view.selection[0].sqref = "A1"
    ws.sheet_view.topLeftCell = "A1"


def write_formulas(ws: Worksheet, cells: dict[str, str]) -> None:
    for coordinate, formula in cells.items():
        ws[coordinate] = formula


def register_names(wb: Workbook, names: dict[str, str]) -> None:
    for name, reference in names.items():
        wb.defined_names.add(DefinedName(name, attr_text=reference))


def check_sheet_order(wb: Workbook, expected: tuple[str, ...]) -> None:
    """シートの並びが spec と同じこと（index のずれは例外にならず黙って並びだけ変わる）。"""
    if tuple(wb.sheetnames) != expected:
        raise ValueError(f"シートの並びが spec と違う: {wb.sheetnames} != {expected}")


def column_letters(first: str, last: str) -> list[str]:
    start, end = column_index_from_string(first), column_index_from_string(last)
    return [get_column_letter(i) for i in range(start, end + 1)]
