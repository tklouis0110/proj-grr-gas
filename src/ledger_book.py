"""openpyxl で GRR の台帳（spec §5.2。Ledger・Latest・Config・lang）を組む。

台帳にスクリプトは付けない（R-09）。転記は調査ファイルのスクリプトが Ledger に書く（P3）。
Latest は計測器ごとの最新の行と次回期限（数式は formulas.ledger_formulas）。
"""

from __future__ import annotations

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment
from openpyxl.worksheet.datavalidation import DataValidation

from . import formulas, i18n, layout, spec, styles
from .layout import NF_DATE, NF_DATETIME, NF_GENERAL, NF_INT, NF_PCT, NF_TEXT
from .localization import add_language_sheet, fit_header, fit_row

LEDGER_FORMATS = {
    "transferred_at": NF_DATETIME,
    "study_date": NF_DATE,
    "gauge_id": NF_TEXT,  # 「001」を数にしない（R-19）
    "gauge_name": NF_TEXT,
    "characteristic": NF_TEXT,
    "unit": NF_TEXT,
    "lsl": NF_GENERAL,
    "usl": NF_GENERAL,
    "appraisers": NF_INT,
    "parts": NF_INT,
    "trials": NF_INT,
    "method": NF_TEXT,
    "basis": NF_TEXT,
    "ev_pct": NF_PCT,
    "av_pct": NF_PCT,
    "grr_pct": NF_PCT,
    "pv_pct": NF_PCT,
    "ndc": NF_INT,
    "grr_tol_pct": NF_PCT,
    "grr_pct_ar": NF_PCT,
    "grr_pct_anova": NF_PCT,
    "verdict": NF_TEXT,
    "r_out": NF_INT,
    "performed_by": NF_TEXT,
    "due_date": NF_DATE,
    "study_url": NF_TEXT,
    "study_id": NF_TEXT,
}
_WIDTHS = {"transferred_at": 18, "study_url": 30, "study_id": 24, "gauge_name": 18}
_NUMBER_FORMATS = (NF_DATE, NF_DATETIME, NF_INT, NF_PCT)


def _column_cells(ws, col: str, first: int, last: int, number_format: str) -> None:
    number = number_format in _NUMBER_FORMATS
    cell_font = styles.font(number=number)
    for row in range(first, last + 1):
        cell = ws[f"{col}{row}"]
        cell.number_format = number_format
        cell.font = cell_font


def _sheet_ledger(wb: Workbook, language: str) -> None:
    ws = wb.create_sheet(spec.SHEET_LEDGER)
    ws.sheet_view.showGridLines = True
    for key in spec.LEDGER_COLUMNS:
        col = spec.ledger_column(key)
        layout.header(ws, f"{col}{spec.LEDGER_HEADER_ROW}", f"@ledger.{key}")
        ws.column_dimensions[col].width = _WIDTHS.get(key, 11)
        _column_cells(
            ws, col, spec.LEDGER_FIRST_ROW, spec.LEDGER_LAST_ROW, LEDGER_FORMATS[key]
        )
    fit_header(ws, spec.LEDGER_HEADER_ROW)
    # 行を消すのは Ledger を開いた人なので、ここにも「行を消さない」を出す（field-ops の所見）
    layout.note(ws[f"A{spec.LEDGER_HEADER_ROW}"], i18n.text("latest.note", language))
    ws.sheet_properties.tabColor = styles.rgb("head")
    layout.finalize_sheet(ws, f"A{spec.LEDGER_FIRST_ROW}")


def _latest_column(key: str) -> str:
    """Latest の列の文字（LATEST_COLUMNS の並びで A から）。"""
    return chr(ord("A") + spec.LATEST_COLUMNS.index(key))


def _sheet_latest(wb: Workbook) -> None:
    ws = wb.create_sheet(spec.SHEET_LATEST)
    last_column = chr(ord("A") + len(spec.LATEST_COLUMNS) - 1)  # H
    layout.setup_sheet(ws, "LATEST", "title.Latest", last_column)
    # 旗の列 L は行 2〜1001 にかかるので、L にかかる結合を作らない（題も結合しない）
    for key in spec.LATEST_COLUMNS:
        col = _latest_column(key)
        layout.header(ws, f"{col}{spec.ROW_HEADER}", f"@ledger.{key}")
        ws.column_dimensions[col].width = _WIDTHS.get(key, 12)
        _column_cells(
            ws, col, spec.LATEST_FIRST_ROW, spec.LATEST_LAST_ROW, LEDGER_FORMATS[key]
        )
    fit_header(ws, spec.ROW_HEADER)
    layout.write_formulas(ws, formulas.ledger_formulas()[spec.SHEET_LATEST])
    warning = formulas.ledger_view_formulas()[spec.SHEET_LATEST]
    layout.write_formulas(ws, warning)
    for coordinate in warning:
        ws[coordinate].font = styles.font("red", bold=True)
        # J2 の数の手前（E〜I）で結合して折り返す。旗の列 L にはかからない（red-team の所見）
        row = int(coordinate[1:])
        ws.merge_cells(f"{coordinate}:I{row}")
        ws[coordinate].alignment = Alignment(wrap_text=True, vertical="top")
        fit_row(ws, row, "latest.overflow", coordinate[0], "I")
    ws[spec.LATEST_OVERFLOW_CELL].number_format = NF_INT
    ws[spec.LATEST_OVERFLOW_CELL].font = styles.font("red", bold=True, number=True)
    ws.column_dimensions[spec.LATEST_FLAG_COLUMN].hidden = True
    verdict_col = _latest_column("verdict")
    due_col = _latest_column("due_date")
    first, last = spec.LATEST_FIRST_ROW, spec.LATEST_LAST_ROW
    for level, formatting in styles.verdict_fills().items():
        ws.conditional_formatting.add(
            f"{verdict_col}{first}:{verdict_col}{last}",
            FormulaRule(formula=[f'${verdict_col}{first}="{level}"'], **formatting),
        )
    ws.conditional_formatting.add(
        f"{due_col}{first}:{due_col}{last}",
        FormulaRule(
            formula=[f"AND(ISNUMBER(${due_col}{first}),${due_col}{first}<TODAY())"],
            **styles.overdue(),
        ),
    )
    layout.print_layout(ws, f"A1:{last_column}{last}", fit_height=0)
    layout.finalize_sheet(ws, f"A{spec.LATEST_FIRST_ROW}")


def _sheet_config(wb: Workbook, language: str) -> None:
    ws = wb.create_sheet(spec.SHEET_CONFIG)
    layout.setup_sheet(ws, "CONFIGURATION", "title.LedgerConfig", "B")
    layout.widths(ws, {"A": 34, "B": 40})
    cell = spec.LEDGER_LANGUAGE_CELL
    row = int(cell[1:])
    layout.label(ws, f"A{row}", "@config.CFG_LANG")
    ws[cell] = language
    layout.style_input(ws[cell], NF_GENERAL)
    layout.note(ws[cell], i18n.text("note.CFG_LANG", language))
    listed = ",".join(spec.LANGUAGES)
    validation = DataValidation(type="list", formula1=f'"{listed}"', allow_blank=False)
    validation.error = i18n.text("valid.list", language).replace("{list}", listed)
    validation.errorTitle = i18n.text("valid.title", language)
    layout.add_validation(ws, validation, cell)
    layout.label(ws, f"A{row + 2}", "@latest.note")
    ws[f"A{row + 2}"].font = styles.font("gg4")
    layout.finalize_sheet(ws)


def build_ledger(language: str = "ja") -> Workbook:
    """台帳を組む。`language` は言語のセルの初めの値と、メモ・入力規則の文の言語。"""
    i18n.check_language(language)
    wb = layout.new_workbook()
    _sheet_ledger(wb, language)
    _sheet_latest(wb)
    _sheet_config(wb, language)
    add_language_sheet(wb, spec.LEDGER_LANGUAGE_NAME)
    layout.register_names(wb, spec.ledger_names())
    layout.check_sheet_order(wb, spec.LEDGER_SHEETS)
    wb.active = 0
    return wb
