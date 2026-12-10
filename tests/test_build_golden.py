"""CLI（python -m src.build）と全部の数式の golden（xbar-r-gas の test_formula_golden を写した）。

取り直し方（**意図した変更のときだけ。差分を目で見てから commit する**）:

    UPDATE_FORMULA_GOLDEN=1 .venv/bin/python -m pytest -q tests/test_build_golden.py

この golden は今の生成器の出力を固めた回帰の網で、値が合う証拠ではない（値は
test_formula_values・test_view_formulas・test_study_book、Google の上は P2）。
名前の指す先だけを動かしても数式の文字は変わらないので、名前は test_*_book が別に見る。
"""

from __future__ import annotations

import os
from pathlib import Path

import pytest

from src import build, spec

GOLDEN_DIR = Path(__file__).parent / "golden"
UPDATING = os.environ.get("UPDATE_FORMULA_GOLDEN") == "1"


def _dump(wb) -> str:
    """`シート名!番地<TAB>数式` を 1 行ずつ（条件付き書式の式も）。"""
    lines = []
    for ws in wb.worksheets:
        for row in ws.iter_rows():
            for cell in row:
                value = cell.value
                if isinstance(value, str) and value.startswith("="):
                    lines.append(f"{ws.title}!{cell.coordinate}\t{value}")
        for cf in ws.conditional_formatting:
            for rule in cf.rules:
                lines.append(f"{ws.title}!cf:{cf.sqref}\t={rule.formula[0]}")
    return "\n".join(lines) + "\n"


@pytest.mark.parametrize("kind", ["study", "ledger"])
def test_formulas_match_golden(books, kind):
    path = GOLDEN_DIR / f"formulas_{kind}.txt"
    actual = _dump(books[(kind, "ja")])
    if UPDATING:
        path.write_text(actual, encoding="utf-8")
        pytest.skip(f"golden を取り直した: {path.name}")
    expected = path.read_text(encoding="utf-8")
    if actual == expected:
        return
    want = dict(line.split("\t", 1) for line in expected.splitlines())
    got = dict(line.split("\t", 1) for line in actual.splitlines())
    differing = sorted(k for k in set(want) | set(got) if want.get(k) != got.get(k))
    report = "\n".join(
        f"  {k}\n    golden: {want.get(k)}\n    actual: {got.get(k)}"
        for k in differing[:10]
    )
    pytest.fail(f"{kind}: 数式が {len(differing)} セル変わった\n{report}")


def test_golden_is_not_empty():
    for kind, minimum in (("study", 480), ("ledger", 1010)):
        lines = (
            (GOLDEN_DIR / f"formulas_{kind}.txt")
            .read_text(encoding="utf-8")
            .splitlines()
        )
        assert len(lines) >= minimum, kind


@pytest.mark.parametrize("kind", ["study", "ledger"])
def test_formulas_are_the_same_in_every_language(books, kind):
    """言語は lang の式だけで替わる。数式（条件付き書式を含む）は 3 言語で 1 文字も違わない。"""
    dumps = {language: _dump(books[(kind, language)]) for language in spec.LANGUAGES}
    assert dumps["ja"] == dumps["en"] == dumps["th"]


def test_output_names():
    assert build.output_name("study") == "grr_study.xlsx"
    assert build.output_name("ledger", "th") == "grr_ledger_th.xlsx"
    with pytest.raises(ValueError):
        build.output_name("study", "fr")


def test_main_writes_and_refuses_to_overwrite(tmp_path, capsys):
    out = tmp_path / "out"
    assert (
        build.main(["--file", "study", "--lang", "en", "--out", str(out), "--force"])
        == 0
    )
    assert (out / "grr_study_en.xlsx").exists()
    assert build.main(["--file", "ledger", "--out", str(out)]) == 0
    assert (out / "grr_ledger.xlsx").exists()
    # 自動の実行（端末でない）では、--force なしに上書きしない
    assert build.main(["--file", "ledger", "--out", str(out)]) == 1
    assert "上書きをやめました" in capsys.readouterr().err
