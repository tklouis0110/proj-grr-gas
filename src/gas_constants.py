"""実行時スクリプト（`gas/`）が読む定数を、生成器の定義から書き出す。

シート名・名前付き範囲・台帳の列・メモと入力の案内の文・ロケール・PDF のリンクの形は、
生成器（`spec`・`fixups`・`printing`・3 言語で組んだブック）が唯一の定義。スクリプトの側に
手で写さない（片方だけ直すと、エラーなく食い違う）。`gas/Constants.js` はこの出力そのもので、
検査（`tests/test_gas_constants.py`）が、置いてあるファイルと出力が同じことを見る。

    python -m src.gas_constants --out gas/Constants.js

xbar-r-gas `3c686de` の `src/gas_constants.py` を写して直した（罫線・版を外し、台帳の転記・
測る順番・メニューの文を足した）。メモと入力規則の案内の文は、3 言語でビルドした調査の雛形が
付ける文そのもの（`texts` は 3 言語の組の表）。メニューと窓の文は `src/locales/gas.json`
（`lang` シートには入れない。シートの文ではない）。
"""

from __future__ import annotations

import argparse
import functools
import json
import sys
from collections.abc import Sequence
from datetime import date
from pathlib import Path

from openpyxl.workbook import Workbook

from . import fixups, i18n, printing, spec
from .layout import NF_TEXT
from .ledger_book import LEDGER_FORMATS
from .workbook import build_study

HEADER = (
    "// このファイルは生成器が書き出す（python -m src.gas_constants --out gas/Constants.js）。\n"
    "// 手で直さない。定義は生成器にある: シート名・名前・台帳の列は src/spec.py、測る順番の\n"
    "// 表の形と転記の読み先は src/gas_constants.py、PDF のリンクの形は src/printing.py、\n"
    "// メモと入力の案内の文は 3 言語でビルドしたブック（src/localization.py・src/locales/ui.json。\n"
    "// 案内の文の組み方とロケールは src/fixups.py）、メニューと窓の文は src/locales/gas.json。\n"
)
FOOTER = (
    "\nif (typeof module !== 'undefined') {\n  module.exports = GRR_CONSTANTS;\n}\n"
)

# 最後に当てた言語を覚える、ファイルのプロパティのキー（xbar ADR-019）。
LANGUAGE_KEY = "grr.language.applied"
UI_CATALOG = Path(__file__).with_name("locales") / "gas.json"

# 台帳の列 → 調査ファイルの読み先（名前付き範囲）。`@` で始まるものはスクリプトが作る値。
# spec §5.2 の 27 列の順（`spec.LEDGER_COLUMNS`）と同じ数・同じキーであることを検査が見る。
LEDGER_SOURCES = {
    "transferred_at": "@now",
    "study_date": "CFG_STUDY_DATE",
    "gauge_id": "CFG_GAUGE_ID",
    "gauge_name": "CFG_GAUGE_NAME",
    "characteristic": "CFG_CHAR",
    "unit": "CFG_UNIT",
    "lsl": "CFG_LSL",
    "usl": "CFG_USL",
    "appraisers": "CFG_APPRAISERS",
    "parts": "CFG_PARTS",
    "trials": "CFG_TRIALS",
    "method": "CFG_METHOD",
    "basis": "CFG_BASIS",
    "ev_pct": "R_EV_PCT",
    "av_pct": "R_AV_PCT",
    "grr_pct": "R_GRR_PCT",
    "pv_pct": "R_PV_PCT",
    "ndc": "R_NDC",
    "grr_tol_pct": "R_GRR_TOL_PCT",
    "grr_pct_ar": "R_GRR_PCT_AR",
    "grr_pct_anova": "R_GRR_PCT_ANOVA",
    "verdict": "R_VERDICT",
    "r_out": "R_R_OUT",
    "performed_by": "CFG_PERFORMED_BY",
    "due_date": "R_DUE_DATE",
    "study_url": "@url",
    "study_id": "@id",
}
# 列の種類（数の列は数でなければ空のセル。spec §5.2「数の列で値が無いとき」）
LEDGER_NUMBER_COLUMNS = (
    "lsl",
    "usl",
    "appraisers",
    "parts",
    "trials",
    "ev_pct",
    "av_pct",
    "grr_pct",
    "pv_pct",
    "ndc",
    "grr_tol_pct",
    "grr_pct_ar",
    "grr_pct_anova",
    "r_out",
)
LEDGER_DATE_COLUMNS = ("transferred_at", "study_date", "due_date")
# 書く前に `@` を置く列: 台帳の生成器が文字の形式にした列の全部（R-19。後直しが書式を写したのは
# 2,001 行までなので、それより先の行と、人が足した行も「001」を文字のまま書く）
LEDGER_TEXT_FORMAT_COLUMNS = tuple(
    key for key in spec.LEDGER_COLUMNS if LEDGER_FORMATS.get(key) == NF_TEXT
)
# 転記で読む名前のうち、台帳の列の読み先でないもの（止める理由を決める）
TRANSFER_NAMES = ("R_VERDICT", "CFG_LEDGER_URL")
# 調査日の範囲（spec の入力規則と同じ年。通し番号は 1899-12-30 が 0）
_EPOCH = date(1899, 12, 30)
STUDY_DATE_SERIALS = (
    (date(spec.STUDY_DATE_MIN_YEAR, 1, 1) - _EPOCH).days,
    (date(spec.STUDY_DATE_MAX_YEAR, 12, 31) - _EPOCH).days,
)
LEDGER_WARN_ROWS = (
    950  # 転記の行がこの数以上なら知らせる（R-23。Latest は 1,000 行まで）
)

# 測る順番（Order。spec §5.2・R-15）。値で書く範囲は A6:L29（作り直すときはこの範囲を消す）。
ORDER = {
    "seedRow": 6,  # A 乱数の種（文）・B 種・C 作った日時（文）・D 日時
    "headerRow": 8,  # A 測定者・B 回・C 測る順番の見出し
    "firstSequenceRow": 9,  # 測定者 × 回 の行（最大 9 行）。C〜L が盲検の番号（測る順）
    "mapHeaderRow": 19,  # A 盲検の番号・B 部品の番号・C 注意
    "firstMapRow": 20,  # 部品ごとに 1 行（最大 10 行）
    "firstColumn": 1,
    "lastColumn": 12,
    "lastRow": 29,
    "blindMin": 100,
    "blindMax": 999,
}
# 測る順番の表の文のセル（[行, 列, 文のキー]）。言語を替えると書き直す。
ORDER_LABELS = (
    (ORDER["seedRow"], 1, "order.seed"),
    (ORDER["seedRow"], 3, "order.created"),
    (ORDER["headerRow"], 1, "order.appraiser"),
    (ORDER["headerRow"], 2, "order.trial"),
    (ORDER["headerRow"], 3, "order.sequence"),
    (ORDER["mapHeaderRow"], 1, "order.blind"),
    (ORDER["mapHeaderRow"], 2, "order.part"),
    (ORDER["mapHeaderRow"], 3, "order.caution"),
)


class ConstantsError(ValueError):
    """定数を書き出せない定義（言語で食い違うメモ・案内の文など）。"""


def ui_texts() -> dict[str, list[str]]:
    """メニューと窓の文（キー → 3 言語）。欠け・重なりは止まる。"""
    records = json.loads(UI_CATALOG.read_text(encoding="utf-8"))
    texts: dict[str, list[str]] = {}
    for record in records:
        key = record["key"]
        if key in texts:
            raise ConstantsError(f"gas.json のキーが重なっている: {key}")
        values = [record.get(language, "") for language in i18n.LANGUAGES]
        if not all(values):
            raise ConstantsError(f"gas.json の {key} に欠けた言語がある")
        texts[key] = values
    return texts


@functools.cache
def language_books() -> tuple[Workbook, ...]:
    """調査の雛形の 3 言語のブック（`i18n.LANGUAGES` の順）。読むだけなので 1 回だけ組む。"""
    return tuple(build_study(language=language) for language in i18n.LANGUAGES)


class _TextTable:
    """3 言語の文の組の表（同じ組は 1 回だけ。番号は出てきた順）。"""

    def __init__(self) -> None:
        self.rows: list[list[str]] = []
        self._index: dict[tuple[str, ...], int] = {}

    def add(self, texts: tuple[str, ...]) -> int:
        if texts not in self._index:
            self._index[texts] = len(self.rows)
            self.rows.append(list(texts))
        return self._index[texts]


def _note_cells(ws) -> set[tuple[int, int]]:
    return {(c.row, c.column) for c in ws._cells.values() if c.comment is not None}


def _notes(books: tuple[Workbook, ...], table: _TextTable) -> list[dict]:
    """シートごとの、メモのあるセルを囲む範囲（box）と、その中のメモのセル。

    3 言語でメモのあるセルの組が違えば止まる（言語を替えると、メモが残るか消えるセルが出る）。
    """
    found: list[dict] = []
    for ws in books[0].worksheets:
        cells = _note_cells(ws)
        for book in books[1:]:
            if _note_cells(book[ws.title]) != cells:
                raise ConstantsError(f"{ws.title} のメモのセルが言語で違う")
        if not cells:
            continue
        rows = [row for row, _ in cells]
        columns = [column for _, column in cells]
        found.append(
            {
                "sheet": ws.title,
                "row": min(rows),
                "column": min(columns),
                "rows": max(rows) - min(rows) + 1,
                "columns": max(columns) - min(columns) + 1,
                "cells": [
                    [
                        row,
                        column,
                        table.add(
                            tuple(
                                book[ws.title].cell(row, column).comment.text
                                for book in books
                            )
                        ),
                    ]
                    for row, column in sorted(cells)
                ],
            }
        )
    return found


def _validations(books: tuple[Workbook, ...], table: _TextTable) -> list[dict]:
    """案内の文を持つ入力規則の範囲（後直しが規則を送る範囲と同じ切り方）と文の番号。"""
    found: list[dict] = []
    for ws in books[0].worksheets:
        per_language = [
            [
                (target, fixups.validation_message(validation))
                for validation, target in fixups.validation_targets(book[ws.title])
            ]
            for book in books
        ]
        ranges = [[target for target, _ in targets] for targets in per_language]
        if any(other != ranges[0] for other in ranges[1:]):
            raise ConstantsError(f"{ws.title} の入力規則の範囲が言語で違う")
        for index, target in enumerate(ranges[0]):
            texts = tuple(targets[index][1] for targets in per_language)
            if not any(texts):
                continue
            if not all(texts):
                raise ConstantsError(f"{ws.title}!{target} の案内の文が言語で欠ける")
            found.append({"sheet": ws.title, "range": target, "text": table.add(texts)})
    return found


def _ledger() -> dict:
    if tuple(LEDGER_SOURCES) != spec.LEDGER_COLUMNS:
        raise ConstantsError("LEDGER_SOURCES の列が spec.LEDGER_COLUMNS と違う")
    names = spec.study_names()
    for key, source in LEDGER_SOURCES.items():
        if not source.startswith("@") and source not in names:
            raise ConstantsError(f"台帳の {key} の読み先 {source} が名前付き範囲に無い")
    for name in TRANSFER_NAMES:
        if name not in names:
            raise ConstantsError(f"転記で読む {name} が名前付き範囲に無い")
    return {
        "sheet": spec.SHEET_LEDGER,
        "columns": list(spec.LEDGER_COLUMNS),
        "sources": LEDGER_SOURCES,
        "numberColumns": list(LEDGER_NUMBER_COLUMNS),
        "dateColumns": list(LEDGER_DATE_COLUMNS),
        "textFormatColumns": list(LEDGER_TEXT_FORMAT_COLUMNS),
        "transferNames": list(TRANSFER_NAMES),
        "studyDateSerials": list(STUDY_DATE_SERIALS),
        "studyDateYears": [spec.STUDY_DATE_MIN_YEAR, spec.STUDY_DATE_MAX_YEAR],
        "firstRow": spec.LEDGER_FIRST_ROW,
        "maxRows": spec.LEDGER_MAX_ROWS,
        "warnRows": LEDGER_WARN_ROWS,
        "idColumn": spec.LEDGER_COLUMNS.index("study_id") + 1,
    }


def constants() -> dict:
    """スクリプトが読む定数の全部（JSON にできる形）。"""
    books = language_books()
    table = _TextTable()
    language = spec.CONFIG["CFG_LANG"]
    return {
        "sheets": {
            "config": spec.SHEET_CONFIG,
            "order": spec.SHEET_ORDER,
            "report": spec.SHEET_REPORT,
        },
        "languageCell": language.cell,
        "languages": list(i18n.LANGUAGES),
        "locales": {code: fixups.LOCALES[code] for code in i18n.LANGUAGES},
        "languageKey": LANGUAGE_KEY,
        "notes": _notes(books, table),
        "validations": _validations(books, table),
        "texts": table.rows,
        "ui": ui_texts(),
        "verdicts": [spec.VERDICT_PASS, spec.VERDICT_COND, spec.VERDICT_FAIL],
        "methods": [spec.METHOD_ANOVA, spec.METHOD_AR],
        "bases": [spec.BASIS_TV, spec.BASIS_TOL],
        "reasonCell": spec.REPORT_REASON_CELL,
        "sizes": {
            "CFG_APPRAISERS": [spec.MIN_APPRAISERS, spec.MAX_APPRAISERS],
            "CFG_PARTS": [spec.MIN_PARTS, spec.MAX_PARTS],
            "CFG_TRIALS": [spec.MIN_TRIALS, spec.MAX_TRIALS],
        },
        "appraiserNames": [f"CFG_NAME_{letter}" for letter in spec.APPRAISERS],
        "appraiserLetters": list(spec.APPRAISERS),
        "ledger": _ledger(),
        "order": ORDER,
        "orderLabels": [list(label) for label in ORDER_LABELS],
        "pdf": printing.report_url_template(books[0]),
    }


def render() -> str:
    """`gas/Constants.js` の中身。"""
    body = json.dumps(constants(), ensure_ascii=False, indent=2)
    return f"{HEADER}var GRR_CONSTANTS = {body};\n{FOOTER}"


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m src.gas_constants",
        description="実行時スクリプトが読む定数（gas/Constants.js）を書き出します。",
    )
    parser.add_argument("--out", type=Path, required=True, help="書き出すファイル")
    args = parser.parse_args(argv)
    try:
        text = render()
    except Exception as exc:  # noqa: BLE001 - CLI境界ではトレースバックを見せない
        print(f"定数を書き出せませんでした: {exc}", file=sys.stderr)
        return 1
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(text, encoding="utf-8")
    print(f"定数を書き出しました: {args.out}（{len(text)} 文字）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
