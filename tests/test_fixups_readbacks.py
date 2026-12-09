"""Google の上の後直しの読み戻し（spec §6 の P2 の出口「後直しの読み戻しの食い違い 0」）。

後直しの定義が変われば名前が変わり、読み戻しが無いと赤になる（上げ直す）。感度: 後直しの前の
読み戻し（変換しただけのファイル）は、同じ照合で食い違いを出すはず。
"""

from __future__ import annotations

import json

import pytest

from src import fixups
from tools import fixups_readback as fr

# 後直しの前の読み戻しで、少なくとも出るはずの食い違いの頭（変換が落とす・変えるもの）
BEFORE_MUST_FAIL = {
    "study": ("タイムゾーン", "Input: 条件付き書式", "Report: 条件付き書式", "図の"),
    "ledger": ("タイムゾーン", "Ledger: 行数", "行 1001"),
}


@pytest.mark.parametrize("kind", ["study", "ledger"])
def test_fixups_on_google_match_the_definition(kind):
    assert fr.check(kind) == []


@pytest.mark.parametrize("kind", ["study", "ledger"])
def test_the_check_fails_on_the_file_before_fixups(kind):
    path = fr.readback_path(kind, "before")
    assert path.exists(), f"感度の読み戻しが無い: {path.name}"
    before = json.loads(path.read_text(encoding="utf-8"))
    want = fixups.expected_summary(fr.workbook(kind), kind=kind, language="ja")
    problems = fixups.check_readback(want, before)
    for head in BEFORE_MUST_FAIL[kind]:
        assert any(p.startswith(head) for p in problems), (head, problems)
