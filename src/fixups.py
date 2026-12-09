"""Drive の変換の後直し（Sheets API の `batchUpdate` の `requests`）。

生成器が出す `.xlsx` は Drive の変換でスプレッドシートになる（spec §5.8）。変換は、入力規則の
拒否・条件付き書式の順と名前付き範囲・図・ロケール・タイムゾーン・大きい表の表示形式を落とす
か変える（xbar-r-gas ADR-008・011・020）。ここでは、生成器が組んだブック（openpyxl の
Workbook）を唯一の定義として読み、変換後のスプレッドシートに当てる要求の列を作る（定義を
二重に持たない。図だけは生成器が組まない〔R-25〕ので、ここの `CHARTS` が定義）。

    python -m src.fixups --file study --lang ja --meta meta.json --out out/fixups
    python -m src.fixups --file study --lang ja --check after.json

`--meta`・`--check` の JSON は `tools.fixups_readback` が Google の生の応答から組む。

台帳（P2a）: Drive の変換は、値も式も無い行（書式だけの行）を落とし、シートを 1,000 行に
する。そのとき、シートの外を指す参照（`Ledger!$C$2:$C$1001`）は「シートの終わりまで」に
変わり、行が増えるとついて伸びる。Latest の FILTER は、伸びた台帳の範囲と 1,000 行の旗の列
（`L2:L1001`）の大きさが合わず `#N/A` になる。そこで、先に台帳を `LEDGER_ROW_COUNT` 行に
広げ、広げた行へ行 2 の書式を写し、その後で Latest の式を書き直す（R-27。`ledger_requests`）。

**段はどれも、1 つのスプレッドシートに 1 回だけ送る**（条件付き書式を入れる要求は 2 回送ると
二重に入る。行数の固定は、転記の後の台帳に当てると行を消す。P2a の Ruling）。
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

from openpyxl.utils import get_column_letter, range_boundaries
from openpyxl.workbook import Workbook
from openpyxl.worksheet.worksheet import Worksheet

from . import formulas, i18n, spec, styles
from .ledger_book import build_ledger
from .workbook import build_study

BUILDERS = {"study": build_study, "ledger": build_ledger}

# スプレッドシートのタイムゾーンとロケール（spec §5.9。xbar と同じ。当て推量）
TIME_ZONE = "Asia/Bangkok"
LOCALES = {"ja": "ja_JP", "en": "en_US", "th": "th_TH"}

LEDGER_LAST_COLUMN = len(spec.LEDGER_COLUMNS)  # 列の数（27）
# 台帳の行数。窓（行 2〜1001）の終わりがシートの最後の行に触れないよう、窓より大きくする
# （最後の行に触れる範囲は、行を足すとついて伸びる）。
LEDGER_ROW_COUNT = 2001

# 表示形式を入れ直す範囲の最短の行数。変換は大きい表の 200〜300 行目あたりから下の表示形式を
# 落とす（xbar ADR-020）。日付の形式のセルは短くても入れ直す。
FORMAT_RUN_MIN_ROWS = 40
DATE_FORMATS = ("yyyy-mm-dd", "yyyy-mm-dd hh:mm:ss")

# 図の大きさの換算（列幅の文字数 → ピクセル）
PIXELS_PER_CHAR = 7
COLUMN_PADDING_PIXELS = 5
DEFAULT_COLUMN_WIDTH = 8.43


class FixupError(ValueError):
    """後直しを作れない入力（シートが無い・未知の入力規則など）。"""


# --- 番地と色 -----------------------------------------------------------


def column_index(letters: str) -> int:
    """`A` → 0、`AA` → 26。"""
    index = 0
    for char in letters:
        index = index * 26 + ord(char) - ord("A") + 1
    return index - 1


def grid_range(sheet_id: int, a1: str) -> dict:
    """`B4:K6` → Sheets API の GridRange（0 始まり・終わりは含まない）。"""
    min_col, min_row, max_col, max_row = range_boundaries(a1)
    return {
        "sheetId": sheet_id,
        "startRowIndex": min_row - 1,
        "endRowIndex": max_row,
        "startColumnIndex": min_col - 1,
        "endColumnIndex": max_col,
    }


def color_style(hex_color: str) -> dict:
    """`FFC00000`（ARGB）か `C00000` → ColorStyle。Google は 1/255 刻みに切り捨てるので、
    段の真ん中（(n + 0.5) / 255）を小数 4 桁で送る（xbar-r-gas の `color_style`）。"""
    rgb = hex_color[-6:]
    red, green, blue = (
        min(1.0, round((int(rgb[i : i + 2], 16) + 0.5) / 255, 4)) for i in (0, 2, 4)
    )
    return {"rgbColor": {"red": red, "green": green, "blue": blue}}


def _first_cell(a1: str) -> str:
    return a1.split(":")[0].replace("$", "")


def _sheet_info(meta: dict, title: str) -> dict:
    try:
        return meta["sheets"][title]
    except KeyError as error:
        raise FixupError(f"変換後のスプレッドシートにシートが無い: {title}") from error


def _formula(value: str) -> dict:
    return {"userEnteredValue": {"formulaValue": value}}


# --- 1. 設定 -------------------------------------------------------------


def _settings_requests(language: str) -> list[dict]:
    return [
        {
            "updateSpreadsheetProperties": {
                "properties": {"timeZone": TIME_ZONE, "locale": LOCALES[language]},
                "fields": "timeZone,locale",
            }
        }
    ]


# --- 2. 台帳の行数と Latest の式（R-27） ------------------------------------


def _rows(sheet_id: int, first: int, last: int) -> dict:
    """台帳の行 first〜last（1 始まり・両端を含む）の 27 列の範囲。"""
    return {
        "sheetId": sheet_id,
        "startRowIndex": first - 1,
        "endRowIndex": last,
        "startColumnIndex": 0,
        "endColumnIndex": LEDGER_LAST_COLUMN,
    }


def ledger_requests(sheet_ids: dict[str, int]) -> list[dict]:
    """台帳のスプレッドシートに送る要求（順に当てる）。`sheet_ids` はシートの名前 → ID。"""
    ledger, latest = sheet_ids[spec.SHEET_LEDGER], sheet_ids[spec.SHEET_LATEST]
    cells = formulas.ledger_formulas()[spec.SHEET_LATEST]
    first, flag = spec.LATEST_FIRST_ROW, spec.LATEST_FLAG_COLUMN
    head_formulas = [
        _formula(cells[f"{chr(ord('A') + i)}{first}"])
        for i in range(len(spec.LATEST_COLUMNS))
    ]
    overflow = spec.LATEST_OVERFLOW_CELL
    return [
        {
            "updateSheetProperties": {
                "properties": {
                    "sheetId": ledger,
                    "gridProperties": {"rowCount": LEDGER_ROW_COUNT},
                },
                "fields": "gridProperties.rowCount",
            }
        },
        {
            # 変換は行 1001 から先の書式を持たない（落ちた行）。行 2 の書式を写す
            "copyPaste": {
                "source": _rows(ledger, spec.LEDGER_FIRST_ROW, spec.LEDGER_FIRST_ROW),
                "destination": _rows(ledger, spec.LEDGER_LAST_ROW, LEDGER_ROW_COUNT),
                "pasteType": "PASTE_FORMAT",
            }
        },
        {
            "updateCells": {
                "start": {"sheetId": latest, "rowIndex": first - 1, "columnIndex": 0},
                "rows": [{"values": head_formulas}],
                "fields": "userEnteredValue",
            }
        },
        {
            # 旗の式は行 2 の式を下へ写す（相対の参照 Ledger!C2 などが行ごとにずれる）
            "repeatCell": {
                "range": {
                    "sheetId": latest,
                    "startRowIndex": spec.LEDGER_FIRST_ROW - 1,
                    "endRowIndex": spec.LEDGER_LAST_ROW,
                    "startColumnIndex": column_index(flag),
                    "endColumnIndex": column_index(flag) + 1,
                },
                "cell": _formula(cells[f"{flag}{spec.LEDGER_FIRST_ROW}"]),
                "fields": "userEnteredValue",
            }
        },
        {
            "updateCells": {
                "start": {
                    "sheetId": latest,
                    "rowIndex": int(overflow[1:]) - 1,
                    "columnIndex": column_index(overflow[0]),
                },
                "rows": [{"values": [_formula(cells[overflow])]}],
                "fields": "userEnteredValue",
            }
        },
    ]


# --- 3. 表示形式 ----------------------------------------------------------


def _format_type(pattern: str) -> str:
    if pattern in DATE_FORMATS:
        return "DATE_TIME" if "h" in pattern else "DATE"
    if pattern == "@":
        return "TEXT"
    return "NUMBER"


def number_format_runs(wb: Workbook) -> list[tuple[str, str, str]]:
    """入れ直す表示形式の範囲（シート名, A1, 形式）。同じ列で同じ形式が続く範囲のうち、
    `FORMAT_RUN_MIN_ROWS` 行以上のものと、日付の形式のもの。隣り合う列で行と形式が同じ範囲は
    1 つの四角にまとめる。シートの順・左の列・上の行の順（xbar-r-gas の `number_format_runs`）。"""
    runs = []
    for ws in wb.worksheets:
        columns: dict[int, dict[int, str]] = {}
        for (row, column), cell in ws._cells.items():
            if cell.number_format != "General":
                columns.setdefault(column, {})[row] = cell.number_format
        spans: list[tuple[int, int, int, int, str]] = []
        for column in sorted(columns):
            found = columns[column]
            rows = sorted(found)
            start = previous = rows[0]
            for row in [*rows[1:], None]:
                if row == previous + 1 and found[row] == found[start]:
                    previous = row
                    continue
                pattern = found[start]
                if (
                    previous - start + 1 >= FORMAT_RUN_MIN_ROWS
                    or pattern in DATE_FORMATS
                ):
                    _add_span(spans, column, start, previous, pattern)
                if row is not None:
                    start = previous = row
        for left, right, top, bottom, pattern in sorted(
            spans, key=lambda s: (s[0], s[2])
        ):
            first = f"{get_column_letter(left)}{top}"
            last = f"{get_column_letter(right)}{bottom}"
            runs.append(
                (ws.title, first if first == last else f"{first}:{last}", pattern)
            )
    return runs


def _add_span(spans: list, column: int, top: int, bottom: int, pattern: str) -> None:
    """すぐ左の列に行と形式が同じ範囲があれば、その四角を右へ広げる。"""
    for index, (left, right, *rest) in enumerate(spans):
        if right == column - 1 and tuple(rest) == (top, bottom, pattern):
            spans[index] = (left, column, top, bottom, pattern)
            return
    spans.append((column, column, top, bottom, pattern))


def _number_format_requests(wb: Workbook, meta: dict) -> list[dict]:
    return [
        {
            "repeatCell": {
                "range": grid_range(_sheet_info(meta, title)["sheetId"], area),
                "cell": {
                    "userEnteredFormat": {
                        "numberFormat": {
                            "type": _format_type(pattern),
                            "pattern": pattern,
                        }
                    }
                },
                "fields": "userEnteredFormat.numberFormat",
            }
        }
        for title, area, pattern in number_format_runs(wb)
    ]


def number_format_cells(wb: Workbook) -> dict[str, str]:
    """読み戻して照らすセル（範囲ごとの先頭と最後）→ 形式。"""
    cells = {}
    for title, area, pattern in number_format_runs(wb):
        first, _, last = area.partition(":")
        for corner in (first, last or first):
            cells[f"{title}!{corner}"] = pattern
    return cells


# 変換の後に読み戻して形式を確かめる 1 セルずつ（P1b の申し送り。General は形式を持たない）
FORMAT_PROBES = {
    spec.SHEET_REPORT: ("H6", "I6", "K6", "H5", "B11"),
    spec.SHEET_LATEST: ("A4",),
    # R-27 が行 2 の書式を写した行（行 2001 は変換で落ちた行。ブックには無いので行 2 の形式）
    spec.SHEET_LEDGER: ("A2001", "C2001", "Y2001"),
}


def _probe_format(wb: Workbook, title: str, cell: str) -> str:
    row = int("".join(ch for ch in cell if ch.isdigit()))
    if title == spec.SHEET_LEDGER and row > spec.LEDGER_LAST_ROW:
        cell = cell.replace(str(row), str(spec.LEDGER_FIRST_ROW))
    return wb[title][cell].number_format


# 台帳の行 1001 に書いて読み戻す値（Sheets の接続の書き込みは USER_ENTERED。`@` の列は
# 「001」を文字のまま持ち、書式の無い列〔G = lsl。数の列で形式なし〕は数 1 にする）
TEXT_PROBE_WRITE = {"C1001": "001", "G1001": "001"}
TEXT_PROBE_READ = {"C1001": "001", "G1001": 1}


# --- 4. 入力規則 ---------------------------------------------------------


_COMPARE = {
    "greaterThanOrEqual": ">=",
    "greaterThan": ">",
    "lessThanOrEqual": "<=",
    "lessThan": "<",
    "equal": "=",
    "notEqual": "<>",
}


def _validation_condition(validation, cell: str) -> dict:
    """openpyxl の入力規則 → Sheets API の条件。`cell` は範囲の左上（相対参照）。

    Google に「整数」「小数の範囲」の条件の形はあるが、変換と同じく式で表す（xbar ADR-011
    V-08）。リストは `"ja,en,th"` の値の並び。
    """
    kind, low, high = validation.type, validation.formula1, validation.formula2
    if kind == "list":
        items = low.strip('"').split(",")
        return {
            "type": "ONE_OF_LIST",
            "values": [{"userEnteredValue": item} for item in items],
        }
    if kind not in ("whole", "decimal", "date"):
        raise FixupError(f"未知の入力規則の種類: {cell} {kind!r}")
    parts = [f"ISNUMBER({cell})"]
    if kind == "whole":
        parts.append(f"{cell}=INT({cell})")
    operator = validation.operator or "between"
    if operator == "between":
        parts += [f"{cell}>={low}", f"{cell}<={high}"]
    elif operator in _COMPARE:
        parts.append(f"{cell}{_COMPARE[operator]}{low}")
    else:
        raise FixupError(f"未知の入力規則の比べ方: {cell} {operator!r}")
    return {
        "type": "CUSTOM_FORMULA",
        "values": [{"userEnteredValue": f"=AND({','.join(parts)})"}],
    }


def validation_targets(ws: Worksheet) -> list[tuple[object, str]]:
    return [
        (validation, cell_range.coord)
        for validation in ws.data_validations.dataValidation
        for cell_range in validation.sqref.ranges
    ]


def validation_message(validation) -> str:
    """入力規則の案内の文（`inputMessage`）。題とエラーの文を改行でつなぐ。"""
    return "\n".join(t for t in (validation.errorTitle, validation.error) if t)


def _validation_rule(validation, target: str) -> dict:
    rule = {
        "condition": _validation_condition(validation, _first_cell(target)),
        "strict": bool(validation.showErrorMessage),
        "showCustomUi": validation.type == "list",
    }
    message = validation_message(validation)
    if message:
        rule["inputMessage"] = message
    return rule


def _validation_requests(wb: Workbook, meta: dict) -> list[dict]:
    return [
        {
            "setDataValidation": {
                "range": grid_range(_sheet_info(meta, ws.title)["sheetId"], target),
                "rule": _validation_rule(validation, target),
            }
        }
        for ws in wb.worksheets
        for validation, target in validation_targets(ws)
    ]


# --- 5. 条件付き書式 ------------------------------------------------------


_NAME = re.compile(r"\b[A-Z][A-Z0-9_]*\b")


def conditional_formula(wb: Workbook, title: str, formula: str) -> str:
    """条件付き書式の式の名前付き範囲を番地に置き換える。

    Google の条件付き書式の式は名前付き範囲も別のシートも直には見られない（xbar ADR-011
    V-16）。同じシートの名前は絶対の番地、別のシートの名前は `INDIRECT("シート!番地")` にする。
    """

    def replace(match: re.Match) -> str:
        name = match.group(0)
        if name not in wb.defined_names:
            return name
        sheet, _, cell = wb.defined_names[name].attr_text.partition("!")
        if sheet == title:
            return cell
        return f'INDIRECT("{sheet}!{cell.replace("$", "")}")'

    # 文字の中（"PASS" など）は置き換えない
    parts = formula.split('"')
    parts[::2] = [_NAME.sub(replace, part) for part in parts[::2]]
    left = [
        name
        for part in parts[::2]
        for name in wb.defined_names
        if re.search(rf"\b{re.escape(name)}\b", part, flags=re.I)
    ]
    if left:
        raise FixupError(f"条件付き書式に置き換えられない名前が残った: {title} {left}")
    return '"'.join(parts)


def conditional_rules(wb: Workbook, ws: Worksheet) -> list[tuple[str, str, dict]]:
    """条件付き書式を強い順に（範囲, Google の式, 書式）で返す。"""
    found = []
    for conditional in ws.conditional_formatting:
        for rule in conditional.rules:
            dxf, cell_format = rule.dxf, {}
            if (
                dxf is not None
                and dxf.fill is not None
                and dxf.fill.bgColor is not None
            ):
                cell_format["backgroundColorStyle"] = color_style(dxf.fill.bgColor.rgb)
            if dxf is not None and dxf.font is not None and dxf.font.color is not None:
                cell_format["textFormat"] = {
                    "foregroundColorStyle": color_style(dxf.font.color.rgb)
                }
                if dxf.font.b:
                    cell_format["textFormat"]["bold"] = True
            formula = conditional_formula(wb, ws.title, rule.formula[0])
            found.append(
                (
                    rule.priority,
                    ",".join(str(r) for r in conditional.sqref.ranges),
                    formula,
                    cell_format,
                )
            )
    return [(a1, formula, fmt) for _, a1, formula, fmt in sorted(found)]


def _conditional_requests(wb: Workbook, meta: dict) -> list[dict]:
    requests = []
    for ws in wb.worksheets:
        info = _sheet_info(meta, ws.title)
        # 変換で入った規則を全部消してから、強い順に入れ直す（変換は順と名前を変える）
        requests.extend(
            {"deleteConditionalFormatRule": {"sheetId": info["sheetId"], "index": 0}}
            for _ in range(info["conditionalFormats"])
        )
        for index, (a1, formula, cell_format) in enumerate(conditional_rules(wb, ws)):
            requests.append(
                {
                    "addConditionalFormatRule": {
                        "index": index,
                        "rule": {
                            "ranges": [grid_range(info["sheetId"], a1)],
                            "booleanRule": {
                                "condition": {
                                    "type": "CUSTOM_FORMULA",
                                    "values": [{"userEnteredValue": f"={formula}"}],
                                },
                                "format": cell_format,
                            },
                        },
                    }
                }
            )
    return requests


# --- 6. 図（R-25。Report の 4 つ） -------------------------------------------


@dataclass(frozen=True)
class Series:
    source: str  # 見出しのセルから値の最後まで（`AR!A14:K14`。見出しは系列の名前）
    color: str  # 色の役（styles.TOKENS）
    dotted: bool = False
    line: bool = True  # 偽は点だけ（線の幅 0）


@dataclass(frozen=True)
class Chart:
    key: str  # spec.REPORT_CHART_ANCHORS のキー（題は図の上のセルの式）
    kind: str  # COLUMN か LINE
    domain: str  # 横軸（見出しのセルを含む。系列と同じ向き・同じ長さ）
    series: tuple[Series, ...]
    width_columns: int  # 図の幅（Report の列の数）
    height_rows: int  # 図の高さ（行の数）


def _ar_row(row: int) -> str:
    return f"{spec.SHEET_AR}!A{row}:{spec.PART_COLUMNS[-1]}{row}"


_APPRAISER_COLORS = ("head", "total", "amber")
_PARTS_AXIS = _ar_row(spec.AR_CHART_HEADER_ROW)

CHARTS = (
    Chart(
        "components",
        "COLUMN",
        f"{spec.SHEET_REPORT}!A{spec.REPORT_COMPONENT_FIRST_ROW - 1}:A{spec.REPORT_COMPONENT_FIRST_ROW + len(spec.REPORT_COMPONENTS) - 1}",
        tuple(
            Series(
                f"{spec.SHEET_REPORT}!{col}{spec.REPORT_COMPONENT_FIRST_ROW - 1}:{col}{spec.REPORT_COMPONENT_FIRST_ROW + len(spec.REPORT_COMPONENTS) - 1}",
                color,
            )
            for col, color in zip(
                (
                    spec.REPORT_COMPONENT_COLUMNS[k]
                    for k in ("contrib", "pct", "tol_pct")
                ),
                ("gg3", "head", "total"),
                strict=True,
            )
        ),
        6,
        17,
    ),
    Chart(
        "range",
        "LINE",
        _PARTS_AXIS,
        (
            *(
                Series(_ar_row(spec.ar_range_row(i)), color)
                for i, color in enumerate(_APPRAISER_COLORS)
            ),
            Series(_ar_row(spec.ar_line_row("UCL_R")), "red", dotted=True),
        ),
        6,
        17,
    ),
    Chart(
        "mean",
        "LINE",
        _PARTS_AXIS,
        (
            *(
                Series(_ar_row(spec.ar_mean_row(i)), color, line=False)
                for i, color in enumerate(_APPRAISER_COLORS)
            ),
            Series(_ar_row(spec.ar_line_row("XBARBAR")), "gg4"),
            Series(_ar_row(spec.ar_line_row("XBAR_UCL")), "red", dotted=True),
            Series(_ar_row(spec.ar_line_row("XBAR_LCL")), "red", dotted=True),
        ),
        6,
        17,
    ),
    Chart(
        "interaction",
        "LINE",
        _PARTS_AXIS,
        tuple(
            Series(_ar_row(spec.ar_mean_row(i)), color)
            for i, color in enumerate(_APPRAISER_COLORS)
        ),
        6,
        17,
    ),
)


def _source(meta: dict, a1_with_sheet: str) -> dict:
    sheet, _, area = a1_with_sheet.partition("!")
    return {
        "sourceRange": {
            "sources": [grid_range(_sheet_info(meta, sheet)["sheetId"], area)]
        }
    }


def _series_entry(meta: dict, series: Series, kind: str) -> dict:
    entry = {
        "series": _source(meta, series.source),
        "targetAxis": "LEFT_AXIS",
        "colorStyle": color_style(styles.rgb(series.color)),
    }
    if kind == "LINE":
        entry["lineStyle"] = {
            "type": "DOTTED" if series.dotted else "SOLID",
            "width": 2 if series.line else 0,
        }
        entry["pointStyle"] = (
            {"shape": "CIRCLE", "size": 5}
            if not series.line or not series.dotted
            else {"size": 0}
        )
    return entry


def _chart_spec(chart: Chart, meta: dict) -> dict:
    # 系列が行に並ぶ図（AR の行）は、見出しを左の列に持つ。headerCount は向きに沿って 1
    entries = [_series_entry(meta, s, chart.kind) for s in chart.series]
    # 点線を先に描き、実線を上にする（後の系列が上に描かれる）
    entries.sort(key=lambda e: e.get("lineStyle", {}).get("type") != "DOTTED")
    return {
        "titleTextFormat": {"bold": True, "fontSize": styles.SIZE},
        "fontName": styles.FONT_TEXT,
        "backgroundColorStyle": color_style(styles.rgb("white")),
        "hiddenDimensionStrategy": "SHOW_ALL",
        "basicChart": {
            "chartType": chart.kind,
            "legendPosition": "TOP_LEGEND",
            "headerCount": 1,
            "axis": [
                {"position": "BOTTOM_AXIS", "format": {"fontSize": styles.SIZE}},
                {"position": "LEFT_AXIS", "format": {"fontSize": styles.SIZE}},
            ],
            "domains": [{"domain": _source(meta, chart.domain)}],
            "series": entries,
        },
    }


# Report の列の幅（openpyxl の文字数）→ px。行は既定の高さ（pt）→ px。
def _column_pixels(width: float) -> int:
    return round(width * PIXELS_PER_CHAR + COLUMN_PADDING_PIXELS)


def _chart_size(wb: Workbook, chart: Chart) -> tuple[int, int]:
    ws = wb[spec.SHEET_REPORT]
    anchor = spec.REPORT_CHART_ANCHORS[chart.key]
    min_col, _, _, _ = range_boundaries(anchor)
    width = sum(
        _column_pixels(
            ws.column_dimensions[get_column_letter(c)].width or DEFAULT_COLUMN_WIDTH
        )
        for c in range(min_col, min_col + chart.width_columns)
    )
    height = round(chart.height_rows * styles.ROW_HEIGHT * 4 / 3)
    return width, height


def _chart_requests(wb: Workbook, meta: dict) -> list[dict]:
    info = _sheet_info(meta, spec.SHEET_REPORT)
    requests: list[dict] = [
        {"deleteEmbeddedObject": {"objectId": chart_id}}
        for chart_id in info.get("charts", [])
    ]
    for chart in CHARTS:
        min_col, min_row, _, _ = range_boundaries(spec.REPORT_CHART_ANCHORS[chart.key])
        width, height = _chart_size(wb, chart)
        requests.append(
            {
                "addChart": {
                    "chart": {
                        "spec": _chart_spec(chart, meta),
                        "position": {
                            "overlayPosition": {
                                "anchorCell": {
                                    "sheetId": info["sheetId"],
                                    "rowIndex": min_row - 1,
                                    "columnIndex": min_col - 1,
                                },
                                "widthPixels": width,
                                "heightPixels": height,
                            }
                        },
                    }
                }
            }
        )
    return requests


# --- 7. 図を作る間だけ入れる見本のデータ ---------------------------------------
# 図は系列にデータがある状態で作る。データが無い状態で作ると、Google は系列の色・線の種類・
# マーカーを捨てる（xbar-r-gas の 2026-12-06 の確かめ）。作った後に値だけを消す。


# 見本の規格（公差 4。見本の値 10.0〜11.9 を挟む）。%公差の系列にも値を持たせる
SAMPLE_LIMITS = (("CFG_LSL", 9), ("CFG_USL", 13))


def _config_cell(key: str) -> str:
    return next(item.cell for item in spec.CONFIG_ITEMS if item.key == key)


def sample_ranges() -> list[str]:
    """見本の値を入れる範囲（`Input!B4:K6` の形）。どれも空だと確かめてから入れる。

    Input の 3 つの入力の範囲と、Config の規格の下限・上限（隣り合う 2 セル）。
    """
    cells = [_config_cell(key) for key, _ in SAMPLE_LIMITS]
    return [
        *(
            f"{spec.SHEET_INPUT}!{spec.INPUT_RANGES[key]}"
            for key in sorted(spec.INPUT_RANGES)
        ),
        f"{spec.SHEET_CONFIG}!{cells[0]}:{cells[-1]}",
    ]


def _sample_value(appraiser: int, trial: int, part: int) -> float:
    """部品ごとに違い、測定者と回で少しずれる値（同じ入力には同じ出力）。"""
    return round(10 + 0.2 * part + 0.03 * appraiser + 0.01 * ((part + trial) % 3), 4)


def _sample_requests(meta: dict) -> list[dict]:
    *inputs, limits = sample_ranges()
    sheet, _, area = limits.partition("!")
    requests = [
        {
            "updateCells": {
                "range": grid_range(_sheet_info(meta, sheet)["sheetId"], area),
                "rows": [
                    {"values": [{"userEnteredValue": {"numberValue": value}}]}
                    for _, value in SAMPLE_LIMITS
                ],
                "fields": "userEnteredValue",
            }
        }
    ]
    for appraiser, name in enumerate(inputs):
        sheet, _, area = name.partition("!")
        min_col, min_row, max_col, max_row = range_boundaries(area)
        rows = [
            {
                "values": [
                    {
                        "userEnteredValue": {
                            "numberValue": _sample_value(appraiser, t, p)
                        }
                    }
                    for p in range(max_col - min_col + 1)
                ]
            }
            for t in range(max_row - min_row + 1)
        ]
        requests.append(
            {
                "updateCells": {
                    "range": grid_range(_sheet_info(meta, sheet)["sheetId"], area),
                    "rows": rows,
                    "fields": "userEnteredValue",
                }
            }
        )
    return requests


def _clear_sample_requests(meta: dict) -> list[dict]:
    """見本の値を消す（値だけ。書式と入力規則は残す）。"""
    return [
        {
            "updateCells": {
                "range": grid_range(_sheet_info(meta, sheet)["sheetId"], area),
                "fields": "userEnteredValue",
            }
        }
        for sheet, _, area in (name.partition("!") for name in sample_ranges())
    ]


# --- 8. 仕上げ（lang を隠す） -----------------------------------------------


def hidden_sheets(wb: Workbook) -> list[str]:
    return [ws.title for ws in wb.worksheets if ws.sheet_state != "visible"]


def _hide_requests(wb: Workbook, meta: dict) -> list[dict]:
    return [
        {
            "updateSheetProperties": {
                "properties": {
                    "sheetId": _sheet_info(meta, title)["sheetId"],
                    "hidden": True,
                },
                "fields": "hidden",
            }
        }
        for title in hidden_sheets(wb)
    ]


# --- まとめ ---------------------------------------------------------------


def build_stages(
    wb: Workbook, meta: dict, *, kind: str, language: str
) -> list[list[dict]]:
    """後直しの要求を、送る順の段で返す。段ごとに 1 回の `batchUpdate` で送る。

    台帳: 1 段（設定 → 表示形式 → 行数と Latest の式〔R-27〕→ 入力規則 → 条件付き書式 →
    lang を隠す）。
    調査の雛形: 3 段（1. 設定 → 表示形式 → 入力規則 → 条件付き書式 → lang を隠す → 見本の
    データを入れる、2. 図〔見本が計算された後〕、3. 見本のデータを消す）。見本は、入れる範囲が
    全部空だと確かめた印（`sampleRangeEmpty`）があるときだけ入れる。**2 段目が失敗しても
    3 段目は必ず送る。** 1 段目（分けて送ったならその全部）が success でなければ 2・3 段目を
    送らない。段を 1 つでも送ったファイルに `build_stages` を組み直さない（meta の条件付き
    書式の数と図の ID が古く、二重に入る）。途中で失敗したファイルは、見本が残っていないかを
    読んでから捨て、新しく上げ直す（R-17）。照らした台帳（行 1001 に「001」を書いたもの）は
    配らない（完成物は P4 で新しく作る）。
    """
    common = [
        *_settings_requests(language),
        # 表示形式を先に入れ直す（R-27 の写しが行 2 の形式の文字列ごと行 1001〜2001 へ写す）
        *_number_format_requests(wb, meta),
        *(ledger_requests(_sheet_ids(wb, meta)) if kind == "ledger" else []),
        *_validation_requests(wb, meta),
        *_conditional_requests(wb, meta),
        *_hide_requests(wb, meta),
    ]
    if kind == "ledger":
        return [common]
    if meta.get("sampleRangeEmpty") != sample_ranges():
        raise FixupError(
            f"見本のデータを入れる範囲が全部空だと確かめた印（sampleRangeEmpty: "
            f"{sample_ranges()}）が無い。使い始めたスプレッドシートには当てない"
        )
    return [
        [*common, *_sample_requests(meta)],
        _chart_requests(wb, meta),
        _clear_sample_requests(meta),
    ]


def _sheet_ids(wb: Workbook, meta: dict) -> dict[str, int]:
    return {ws.title: _sheet_info(meta, ws.title)["sheetId"] for ws in wb.worksheets}


# --- 読み戻しの照合 ---------------------------------------------------------


def _pixels(points: float) -> int:
    return round(points * 4 / 3)


def layout_expected(wb: Workbook) -> dict[str, dict]:
    """変換の後も残っているはずの行の高さ（px）と隠す列（P1b の申し送り）。"""
    out = {}
    for ws in wb.worksheets:
        heights = {
            str(row): _pixels(dim.height)
            for row, dim in sorted(ws.row_dimensions.items())
            if dim.height is not None and dim.height != styles.ROW_HEIGHT
        }
        hidden = sorted(c for c, d in ws.column_dimensions.items() if d.hidden)
        if heights or hidden:
            out[ws.title] = {"rowHeights": heights, "hiddenColumns": hidden}
    return out


def _corners(area: str) -> list[str]:
    """範囲の左上と右下（1 セルなら 1 つ）。入力規則が範囲の終わりまで当たったかを見る。"""
    first, _, last = area.replace("$", "").partition(":")
    return [first] if not last or last == first else [first, last]


def validation_key(validation, cell: str) -> list:
    """入力規則を照らす形: [拒否するか, 条件の種類, 条件の値の全部（並びのまま）]。

    `cell` はそのセルから見た式にする（Google は相対の式を読んだセルから見た形で返す。
    範囲の右下 K6 は `ISNUMBER(K6)`）。
    """
    condition = _validation_condition(validation, cell)
    return [
        bool(validation.showErrorMessage),
        condition["type"],
        [value["userEnteredValue"] for value in condition["values"]],
    ]


def style_hex(style: dict | None) -> str | None:
    """ColorStyle → `C00000`。送る値（段の真ん中）も Google の値（段の下端）も同じ段になる。"""
    if not style:
        return None
    rgb = style.get("rgbColor", {})
    return "".join(
        # 送る値は段の真ん中 ±0.013、Google の値は段の下端を float32 で持つ（232/255 が
        # 0.9098039 になり、255 倍は 231.99999）。+0.01 で両方とも同じ段に落ちる
        f"{int(rgb.get(key, 0) * 255 + 0.01):02X}"
        for key in ("red", "green", "blue")
    )


def rule_colors(cell_format: dict) -> list:
    """条件付き書式の書式を照らす形: [地の色, 文字の色, 太字か]。"""
    text = cell_format.get("textFormat", {})
    return [
        style_hex(cell_format.get("backgroundColorStyle")),
        style_hex(text.get("foregroundColorStyle")),
        bool(text.get("bold", False)),
    ]


def a1_of(grid: dict) -> str:
    """GridRange → `B8:K8`（1 セルなら `B10`）。"""
    first = f"{get_column_letter(grid.get('startColumnIndex', 0) + 1)}{grid.get('startRowIndex', 0) + 1}"
    last = f"{get_column_letter(grid['endColumnIndex'])}{grid['endRowIndex']}"
    return first if first == last else f"{first}:{last}"


def _anchor_index(chart: Chart) -> tuple[int, int]:
    """図の左上（0 始まりの行・列。`addChart` の応答の anchorCell と同じ数え方）。"""
    min_col, min_row, _, _ = range_boundaries(spec.REPORT_CHART_ANCHORS[chart.key])
    return min_row - 1, min_col - 1


def expected_summary(wb: Workbook, *, kind: str, language: str) -> dict:
    """後直しを送った後に、読み戻して突き合わせるもの（`--check` の JSON と同じ形）。"""
    sheets = {}
    for ws in wb.worksheets:
        sheets[ws.title] = {
            "hidden": ws.title in hidden_sheets(wb),
            "conditionalRules": [
                [a1, f"={formula}", *rule_colors(fmt)]
                for a1, formula, fmt in conditional_rules(wb, ws)
            ],
            "validations": {
                corner: validation_key(validation, corner)
                for validation, target in validation_targets(ws)
                for corner in _corners(target)
            },
            "charts": len(CHARTS)
            if kind == "study" and ws.title == spec.SHEET_REPORT
            else 0,
        }
    if kind == "ledger":
        sheets[spec.SHEET_LEDGER]["rows"] = LEDGER_ROW_COUNT
    probes = {
        f"{title}!{cell}": _probe_format(wb, title, cell)
        for title, cells in FORMAT_PROBES.items()
        if title in wb.sheetnames
        for cell in cells
    }
    return {
        "timeZone": TIME_ZONE,
        "locale": LOCALES[language],
        "sheets": sheets,
        "numberFormats": {**number_format_cells(wb), **probes},
        "layout": layout_expected(wb),
        "charts": (
            [
                [
                    *_anchor_index(c),
                    len(c.series),
                    len(c.series),
                    sum(s.dotted for s in c.series),
                ]
                for c in CHARTS
            ]
            if kind == "study"
            else []
        ),
        "sampleCells": 0 if kind == "study" else None,
        "textProbe": TEXT_PROBE_READ if kind == "ledger" else None,
    }


def readback_ranges(wb: Workbook, *, kind: str) -> list[str]:
    """後直しの後に `get_spreadsheet`（`includeGridData`）で読む範囲（`シート!A1`）。

    入力規則の範囲の左上と右下・表示形式を照らすセル・行 1001 の値（台帳）。見本の範囲は
    値だけを別に読む（入力規則まで読むと 90 セル分の応答になる）。
    同じ入力には同じ出力（シートの順・番地の順）。
    """
    names = [
        f"{ws.title}!{corner}"
        for ws in wb.worksheets
        for _, target in validation_targets(ws)
        for corner in _corners(target)
    ]
    names += list(expected_summary(wb, kind=kind, language="ja")["numberFormats"])
    if kind == "ledger":
        names += [f"{spec.SHEET_LEDGER}!{cell}" for cell in TEXT_PROBE_READ]
    order = {title: index for index, title in enumerate(wb.sheetnames)}
    return sorted(set(names), key=lambda n: (order[n.partition("!")[0]], n))


def layout_ranges(wb: Workbook) -> list[str]:
    """行の高さと隠す列を読む範囲（`layout_expected` のシートごとに A1 から最後の行・列まで）。"""
    out = []
    for title, want in layout_expected(wb).items():
        rows = [int(r) for r in want["rowHeights"]] or [1]
        columns = [column_index(c) + 1 for c in want["hiddenColumns"]] or [1]
        out.append(f"{title}!A1:{get_column_letter(max(columns))}{max(rows)}")
    return out


def check_readback(expected: dict, after: dict) -> list[str]:
    """読み戻し（`--check` の JSON）を定義と突き合わせ、食い違いの文の列を返す（空なら合格）。"""
    problems = []
    for key, label in (("locale", "ロケール"), ("timeZone", "タイムゾーン")):
        if after.get(key) != expected[key]:
            problems.append(f"{label}: {after.get(key)!r}（定義は {expected[key]!r}）")
    if expected["sampleCells"] is not None and after.get("sampleCells") != 0:
        problems.append(
            f"見本のデータが残っている（値の数 {after.get('sampleCells')!r}）"
        )
    got_charts = after.get("charts", [])
    if got_charts != expected["charts"]:
        problems.append(
            f"図の [行・列・系列・色を持つ系列・点線] {got_charts}"
            f"（定義は {expected['charts']}。CHARTS の順）"
        )
    if (
        expected["textProbe"] is not None
        and after.get("textProbe") != expected["textProbe"]
    ):
        problems.append(
            f"行 1001 に書いた値 {after.get('textProbe')}（定義は {expected['textProbe']}）"
        )
    found = after.get("numberFormats", {})
    for cell in sorted(set(expected["numberFormats"]) | set(found)):
        want = expected["numberFormats"].get(cell)
        if want == "General":
            want = None  # 形式を持たない
        if found.get(cell) != want:
            problems.append(f"表示形式 {cell}: {found.get(cell)!r}（定義は {want!r}）")
    for title, want in expected["sheets"].items():
        got = after.get("sheets", {}).get(title)
        if got is None:
            problems.append(f"{title}: 読み戻しにシートが無い")
            continue
        if bool(got.get("hidden", False)) != want["hidden"]:
            problems.append(
                f"{title}: 非表示 {got.get('hidden', False)}（定義は {want['hidden']}）"
            )
        if "rows" in want and got.get("rows") != want["rows"]:
            problems.append(f"{title}: 行数 {got.get('rows')}（定義は {want['rows']}）")
        if got.get("charts", 0) != want["charts"]:
            problems.append(
                f"{title}: 図の数 {got.get('charts', 0)}（定義は {want['charts']}）"
            )
        if got.get("conditionalRules", []) != want["conditionalRules"]:
            problems.append(
                f"{title}: 条件付き書式の範囲・式・色と順 {got.get('conditionalRules', [])}"
                f"（定義は {want['conditionalRules']}）"
            )
        validations = got.get("validations", {})
        for cell in sorted(set(want["validations"]) | set(validations)):
            if validations.get(cell) != want["validations"].get(cell):
                problems.append(
                    f"{title}!{cell}: 入力規則 {validations.get(cell)}"
                    f"（定義は {want['validations'].get(cell)}）"
                )
    for title, want in expected["layout"].items():
        got = after.get("layout", {}).get(title, {})
        for row, pixels in want["rowHeights"].items():
            if abs(got.get("rowHeights", {}).get(row, -99) - pixels) > 1:
                problems.append(
                    f"{title} 行 {row} の高さ {got.get('rowHeights', {}).get(row)}（定義は {pixels} px）"
                )
        if got.get("hiddenColumns", []) != want["hiddenColumns"]:
            problems.append(
                f"{title}: 隠す列 {got.get('hiddenColumns')}（定義は {want['hiddenColumns']}）"
            )
    return problems


# --- CLI ----------------------------------------------------------------


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m src.fixups",
        description="変換後のスプレッドシートに当てる後直しの要求（JSON）を出します。",
    )
    parser.add_argument("--file", choices=tuple(BUILDERS), default="study")
    parser.add_argument("--lang", choices=i18n.LANGUAGES, default="ja")
    parser.add_argument("--meta", type=Path, help="変換後のシートの情報（JSON）")
    parser.add_argument("--out", type=Path, help="要求を書き出すフォルダ")
    parser.add_argument(
        "--check", type=Path, help="後直しの後の読み戻し（JSON）を照らす"
    )
    return parser


def _check(wb: Workbook, kind: str, language: str, after_path: Path) -> int:
    expected = expected_summary(wb, kind=kind, language=language)
    after = json.loads(after_path.read_text("utf-8"))
    problems = check_readback(expected, after)
    sheets = expected["sheets"].values()
    counted = (
        f"シート {len(sheets)}・"
        f"入力規則 {sum(len(s['validations']) for s in sheets)}・"
        f"条件付き書式 {sum(len(s['conditionalRules']) for s in sheets)}・"
        f"表示形式 {len(expected['numberFormats'])}・"
        f"図 {len(expected['charts'])}・"
        f"行の高さ {sum(len(s['rowHeights']) for s in expected['layout'].values())}"
    )
    for problem in problems:
        print(f"X {problem}")
    verdict = "定義と同じ" if not problems else f"食い違い {len(problems)} 件"
    print(f"後直しの読み戻し: {verdict}（照合: {counted}）")
    return 1 if problems else 0


def main(argv: Sequence[str] | None = None) -> int:
    parser = _parser()
    args = parser.parse_args(argv)
    if (args.check is None) == (args.meta is None or args.out is None):
        parser.error(
            "--meta と --out（要求を出す）か、--check（読み戻しを照らす）を指定する"
        )
    try:
        wb = BUILDERS[args.file](args.lang)
        if args.check is not None:
            return _check(wb, args.file, args.lang, args.check)
        meta = json.loads(args.meta.read_text(encoding="utf-8"))
        stages = build_stages(wb, meta, kind=args.file, language=args.lang)
        args.out.mkdir(parents=True, exist_ok=True)
        for old in args.out.glob("fixups-*.json"):
            old.unlink()  # 別のファイル向けの古い段を残さない（台帳の 1 段と調査の 3 段）
        sizes = []
        for number, requests in enumerate(stages, start=1):
            text = json.dumps(requests, ensure_ascii=False, separators=(",", ":"))
            (args.out / f"fixups-{number}.json").write_text(text, encoding="utf-8")
            sizes.append(f"{number} 段目 {len(requests)} 件・{len(text)} 文字")
    except (FixupError, OSError, ValueError) as exc:
        print(f"後直しを作れませんでした: {exc}", file=sys.stderr)
        return 1
    print(f"後直しを書き出しました: {args.out}/fixups-<段>.json（{' / '.join(sizes)}）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
