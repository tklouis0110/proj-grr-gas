"""調査の雛形と台帳を 3 言語で 1 回だけ組み、保存して読み直して、全部の試験で持ち回る。

**保存した .xlsx から読み直す**のは、Google Drive の変換に渡す実物を見るため
（xbar-r-gas の tests/conftest と同じ）。置き場所は `out/_tests/`（`out/` は gitignore 済み）。
生成器は fixture の中で import する（調査の雛形と台帳を別の task で作るので、
まだ無いほうの import で全部の試験が落ちないように）。
"""

from __future__ import annotations

from pathlib import Path

import pytest
from openpyxl import load_workbook

from src import spec

BOOK_DIR = Path(__file__).resolve().parent.parent / "out" / "_tests"


def _built(kind: str, builder) -> dict:
    BOOK_DIR.mkdir(parents=True, exist_ok=True)
    out = {}
    for language in spec.LANGUAGES:
        path = BOOK_DIR / f"grr_{kind}_{language}.xlsx"
        builder(language).save(path)
        out[language] = load_workbook(path)
    return out


@pytest.fixture(scope="session")
def study_books() -> dict:
    from src.workbook import build_study

    return _built("study", build_study)


@pytest.fixture(scope="session")
def ledger_books() -> dict:
    from src.ledger_book import build_ledger

    return _built("ledger", build_ledger)


@pytest.fixture(scope="session")
def study(study_books):
    return study_books["ja"]


@pytest.fixture(scope="session")
def ledger(ledger_books):
    return ledger_books["ja"]


@pytest.fixture(scope="session")
def books(study_books, ledger_books) -> dict:
    """（種類, 言語）→ ブック。"""
    return {
        **{("study", lang): wb for lang, wb in study_books.items()},
        **{("ledger", lang): wb for lang, wb in ledger_books.items()},
    }
