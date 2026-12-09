"""報告の PDF のリンク（spec §5.5・§5.7）の定義を、ブックの印刷設定から読む。

Google スプレッドシートは印刷設定をファイルに持てない。メニュー「報告の PDF」が、PDF 出力の
URL を窓に出す。URL に入れる範囲・向き・縮小は、生成器が Report に入れた印刷設定を唯一の
定義として読む（定義を二重に持たない）。`{id}` と `{gid}` は実行時スクリプトが入れる。
xbar-r-gas `3c686de` の `src/printing.py` を写して、Report の 1 つだけにした。

openpyxl は import しない（ワークシートの属性を読むだけ）。
"""

from __future__ import annotations

import re

from . import spec

# PDF 出力の URL。`{id}` はスプレッドシートの ID、`{gid}` はシートの ID（実行時スクリプトが入れる）。
EXPORT_URL = (
    "https://docs.google.com/spreadsheets/d/{id}/export?format=pdf&gid={gid}"
    "&range={area}&size=A4&portrait={portrait}&scale={scale}&fzr=false"
    "&gridlines=false&top_margin=0.3&bottom_margin=0.3&left_margin=0.25&right_margin=0.25"
)
SCALE_FIT_WIDTH = 2  # 幅を 1 ページに合わせる（縦は何ページでもよい）
SCALE_FIT_PAGE = 4  # 1 ページに収める
_AREA = re.compile(r"^(?:'?[^'!]+'?!)?\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)$")


class PrintError(ValueError):
    """印刷設定を読めない。"""


def report_url_template(wb) -> str:
    """Report の PDF の URL（`{id}`・`{gid}` は残す）。"""
    ws = wb[spec.SHEET_REPORT]
    match = _AREA.match(str(ws.print_area or ""))
    if not match:
        raise PrintError(f"{ws.title}: 印刷範囲を読めない: {ws.print_area!r}")
    first_column, first_row, last_column, last_row = match.groups()
    area = f"{first_column}{first_row}%3A{last_column}{last_row}"
    fit_page = ws.page_setup.fitToHeight == 1
    return (
        EXPORT_URL.replace("{area}", area)
        .replace(
            "{portrait}", "true" if ws.page_setup.orientation == "portrait" else "false"
        )
        .replace("{scale}", str(SCALE_FIT_PAGE if fit_page else SCALE_FIT_WIDTH))
    )
