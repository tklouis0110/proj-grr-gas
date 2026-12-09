"""言語の文の表（`src/locales/ui.json`）と、`lang` シートを引く式。

openpyxl にも Google にも依らない（コア）。シートに出す文はどれも、文そのものでなく
`INDEX(lang!$B$r:$D$r,1,LANG_INDEX)` の式で書く。言語を替えると式がすぐに替わり、
数式はどの言語の版でも同じになる（xbar ADR-019。言語ごとに違うのは言語のセル・メモ・
入力規則の文だけ）。メモと入力規則の文は生成の言語で書き、実行時スクリプトが替える（P3）。
"""

from __future__ import annotations

import json
from pathlib import Path

from . import spec

LANGUAGES = spec.LANGUAGES
CATALOG = Path(__file__).with_name("locales") / "ui.json"
RECORDS: list[dict[str, str]] = json.loads(CATALOG.read_text(encoding="utf-8"))
TEXTS: dict[str, tuple[str, ...]] = {
    record["key"]: tuple(record[language] for language in LANGUAGES)
    for record in RECORDS
}
if len(TEXTS) != len(RECORDS):
    raise ValueError("言語の文のキーが重なっている")
ROWS = {key: row for row, key in enumerate(TEXTS, start=spec.LANG_FIRST_ROW)}


def check_language(language: str) -> None:
    """知らない言語のキーは ValueError（生成器と CLI が同じ文で止まる）。"""
    if language not in LANGUAGES:
        raise ValueError(f"Unsupported language: {language}")


def text(key: str, language: str) -> str:
    """1 つの言語の文。知らない言語は ValueError、知らないキーは KeyError。"""
    return TEXTS[key][LANGUAGES.index(language)]


def expression(key: str) -> str:
    """選んだ言語の文を引く式（先頭の `=` なし。式の中に入れる）。"""
    row = ROWS[key]
    return f"INDEX({spec.SHEET_LANGUAGE}!$B${row}:$D${row},1,{spec.LANG_INDEX_NAME})"


def cell(key: str) -> str:
    """セルにそのまま入れる式（`=INDEX(…)`）。"""
    return "=" + expression(key)
