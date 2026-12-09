"""配色・書体・行の高さを openpyxl の書式にする（xbar-r-gas 3c686de の styles を写して直した）。

**生 HEX を他のモジュールに書かない。ここが唯一の出口。** 色が要るところは `argb()` /
`rgb()` を経由する。

見た目の正本は plugin `meltec-excel`（skill `finance-excel`。読んだ版は `PALETTE_VERSION`）。
ここに持つのは plugin の役の名前（`HEAD`・`GG0`〜`GG4`・`TEXT`・`BLUE`・`RED`・`TOTAL`・`OUTK`）と
値だけ。`amber`（`COND`）と `white` は plugin に相当の無い「保つ」色（xbar と同じ）。
配色は 1 つだけ持つ（xbar の比較用の配色は写さない）。

使い方: ブックを組む前に `register_styles(wb)` を 1 回呼び、以後は
`cell.style = STYLE_INPUT` のように名前で当てる。
"""

from openpyxl.styles import Alignment, Border, Font, NamedStyle, PatternFill, Side
from openpyxl.utils.indexed_list import IndexedList
from openpyxl.workbook import Workbook

from . import spec

PALETTE_VERSION = "meltec-excel 0.9.1"
TOKENS: dict[str, str] = {
    "head": "#121A16",
    "gg0": "#F0F4F2",
    "gg1": "#E2E9E6",
    "gg2": "#CCD7D1",
    "gg3": "#A5B6AD",
    "gg4": "#5C7066",
    "text": "#262626",
    "blue": "#0000FF",
    "red": "#C00000",
    "total": "#23CC68",
    "outk": "#DEF7E8",
    "amber": "#E2A33B",  # 保つ（COND。plugin に黄・橙が無い）
    "white": "#FFFFFF",  # 保つ（濃い地の上の文字）
}

# --- 書体と行の高さ（plugin の日本語版の決まり。1 つのファイルで言語を替えるので 3 言語とも）---
FONT_TEXT = "Noto Sans JP"  # 文字（ラベル・文章）
FONT_NUMBER = "Arial"  # 数（数・日付）
SIZE = 9
ROW_HEIGHT = 14.25  # 中身の 1 行の行（シートの既定）
WRAP_LINE_HEIGHT = 16.5  # 折り返す文の 1 行（Noto Sans JP 9 の折り返しは約 16pt）
MAX_ROW_HEIGHT = 400

# --- スタイルの名前（Excel の組み込みと重ならないよう接頭辞を付ける）---
STYLE_EYEBROW = "grr_eyebrow"
STYLE_HEADING = "grr_heading"
STYLE_BAND = "grr_band"
STYLE_HEADER_ROW = "grr_header_row"
STYLE_HEADER_ROW_INPUT = "grr_header_row_input"
STYLE_INPUT = "grr_input"
STYLE_INPUT_SINGLE = "grr_input_single"
STYLE_FORMULA = "grr_formula"


def rgb(token: str) -> str:
    """役の名前を 6 桁の HEX にする（"head" → "121A16"）。"""
    return TOKENS[token].removeprefix("#")


def argb(token: str) -> str:
    """役の名前を 8 桁の ARGB にする（"head" → "FF121A16"）。セルの色用。

    6 桁のまま openpyxl に渡すとアルファ `00` を補われる。
    """
    return "FF" + rgb(token)


def font(token: str = "text", *, bold: bool = False, number: bool = False) -> Font:
    """9pt の文字。`number=True` は数のセル（Arial）。"""
    return Font(
        name=FONT_NUMBER if number else FONT_TEXT,
        size=SIZE,
        bold=bold,
        color=argb(token),
    )


def wrap_height(lines: int) -> float:
    """折り返す文の行の高さ（行数 × 16.5pt。上限 400）。"""
    return min(MAX_ROW_HEIGHT, max(1, lines) * WRAP_LINE_HEIGHT)


def _side(style: str, token: str) -> Side:
    return Side(style=style, color=argb(token))


def _box(style: str, token: str) -> Border:
    side = _side(style, token)
    return Border(left=side, right=side, top=side, bottom=side)


def title_underline() -> Border:
    """題の行の、題のセルより右のセルに引く中太の線。"""
    return Border(bottom=_side("medium", "head"))


def _eyebrow() -> NamedStyle:
    style = NamedStyle(name=STYLE_EYEBROW)
    style.font = font("gg4")
    style.alignment = Alignment(vertical="bottom")
    return style


def _heading() -> NamedStyle:
    style = NamedStyle(name=STYLE_HEADING)
    style.font = font("head", bold=True)
    style.border = title_underline()
    style.alignment = Alignment(vertical="bottom")
    return style


def _band() -> NamedStyle:
    style = NamedStyle(name=STYLE_BAND)
    style.font = font("white", bold=True)
    style.fill = PatternFill("solid", fgColor=argb("head"))
    style.alignment = Alignment(vertical="center")
    return style


def _header_row(name: str, line_token: str) -> NamedStyle:
    style = NamedStyle(name=name)
    style.font = font("text", bold=True)
    style.fill = PatternFill("solid", fgColor=argb("gg1"))
    style.border = Border(bottom=_side("thin", line_token))
    style.alignment = Alignment(horizontal="center", vertical="bottom", wrap_text=True)
    return style


def _input_cell() -> NamedStyle:
    """見出しの行の下に並ぶ入力のセル（白・GG2 の 4 辺の細線・BLUE の文字）。"""
    style = NamedStyle(name=STYLE_INPUT)
    style.font = font("blue", number=True)
    style.border = _box("thin", "gg2")
    style.alignment = Alignment(vertical="center")
    return style


def _input_single() -> NamedStyle:
    """1 つだけの入力のセル（GG0 の地・GG4 の hair の枠・BLUE）。"""
    style = NamedStyle(name=STYLE_INPUT_SINGLE)
    style.font = font("blue")
    style.fill = PatternFill("solid", fgColor=argb("gg0"))
    style.border = _box("hair", "gg4")
    style.alignment = Alignment(vertical="center")
    return style


def _formula_cell() -> NamedStyle:
    style = NamedStyle(name=STYLE_FORMULA)
    style.font = font("text")
    style.alignment = Alignment(vertical="center")
    return style


def verdict_fills() -> dict[str, dict]:
    """判定のセルの条件付き書式（判定のキー → `FormulaRule` の書式）。

    面は bgColor で指定する（FormulaRule の dxf の面は bgColor の側）。
    色の合図: PASS 緑・COND 黄・FAIL 赤・NA 灰（spec §5.4。xbar の合図の意味を保つ）。
    """
    return {
        spec.VERDICT_PASS: {
            "font": Font(bold=True, color=argb("text")),
            "fill": PatternFill(bgColor=argb("outk")),
        },
        spec.VERDICT_COND: {
            "font": Font(bold=True, color=argb("text")),
            "fill": PatternFill(bgColor=argb("amber")),
        },
        spec.VERDICT_FAIL: {
            "font": Font(bold=True, color=argb("white")),
            "fill": PatternFill(bgColor=argb("red")),
        },
        spec.VERDICT_NA: {
            "font": Font(color=argb("gg4")),
            "fill": PatternFill(bgColor=argb("gg1")),
        },
    }


def unused_cells() -> dict:
    """使わない行・列（a・r・n の外。spec §5.2 の灰色）。罫線は使わない（spec §5.5）。"""
    return {
        "font": Font(color=argb("gg3")),
        "fill": PatternFill(bgColor=argb("gg1")),
    }


def over_limit() -> dict:
    """範囲が UCL_R を超えたセル（spec §5.3 の赤）。"""
    return {"font": Font(bold=True, color=argb("red"))}


def overdue() -> dict:
    """台帳の Latest の、期限を過ぎた次回期限（spec §5.6）。"""
    return {
        "font": Font(bold=True, color=argb("white")),
        "fill": PatternFill(bgColor=argb("red")),
    }


def register_styles(wb: Workbook) -> None:
    """名前付きスタイルを登録し、ブックの既定（Normal）を 9pt にする。1 回だけ呼ぶ。"""
    # openpyxl に公開の読み口が無いので、セルに書式を付ける前に既定の文字の表を置き換える。
    default = font("text")
    wb._fonts = IndexedList([default])
    wb._named_styles["Normal"].font = default
    for build in (
        _eyebrow,
        _heading,
        _band,
        lambda: _header_row(STYLE_HEADER_ROW, "gg4"),
        lambda: _header_row(STYLE_HEADER_ROW_INPUT, "blue"),
        _input_cell,
        _input_single,
        _formula_cell,
    ):
        style = build()
        if style.name not in wb.named_styles:
            wb.add_named_style(style)
