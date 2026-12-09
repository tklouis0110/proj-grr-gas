"""数式の文字列の形（Google 側の書き方・名前の参照・ガード）。値の照合は test_formula_values。"""

from __future__ import annotations

import re

import pytest

from src import formulas, spec

GOOGLE_FUNCTIONS = {
    "ABS", "AND", "ARRAYFORMULA", "AVERAGE", "COUNT", "COUNTA", "DEVSQ", "EDATE", "EXACT", "FDIST",
    "FILTER", "IF", "INDEX", "INT", "ISNUMBER", "MATCH", "MAX", "MIN", "N", "NOT", "OR",
    "ROUNDDOWN", "SORT", "SQRT", "SUM", "SUMPRODUCT",
}  # fmt: skip
_STRINGS = re.compile(r'"(?:[^"]|"")*"')
_FUNCTION = re.compile(r"\b([A-Z][A-Z0-9.]*)\(")
_NAME = re.compile(r"(?<![!$A-Za-z0-9_])([A-Z][A-Z0-9]*_[A-Z0-9_]+)(?![(!A-Za-z0-9_])")


def _all() -> list[tuple[str, str, str]]:
    out = []
    for book in (formulas.study_formulas(), formulas.ledger_formulas()):
        for sheet, cells in book.items():
            out.extend((sheet, cell, text) for cell, text in cells.items())
    return out


ALL = _all()


def test_there_are_formulas_to_check():
    assert len(ALL) > 1000  # 何も見ずに緑にならない（Latest の 1,000 行の旗を含む）


@pytest.mark.parametrize("label", ["functions", "names", "iferror", "equals"])
def test_formula_text(label):
    names = spec.study_names() | spec.ledger_names()
    bad = []
    for sheet, cell, text in ALL:
        bare = _STRINGS.sub('""', text)
        if label == "equals" and not text.startswith("="):
            bad.append((sheet, cell))
        if label == "iferror" and (
            "IFERROR" in bare or "LET(" in bare or "_xl" in bare
        ):
            bad.append((sheet, cell))
        if label == "functions":
            bad.extend(
                (sheet, cell, fn)
                for fn in _FUNCTION.findall(bare)
                if fn not in GOOGLE_FUNCTIONS
            )
        if label == "names":
            bad.extend((sheet, cell, n) for n in _NAME.findall(bare) if n not in names)
    assert not bad, bad[:10]


def test_every_computed_name_has_a_formula():
    study = formulas.study_formulas()
    for name, ref in spec.study_names().items():
        sheet, cell = ref.split("!")
        if sheet in (spec.SHEET_AR, spec.SHEET_ANOVA, spec.SHEET_REPORT):
            assert cell.replace("$", "") in study[sheet], name


def test_input_is_read_only_through_the_used_grid():
    """Input の入力のセルを読むのは AR の「使うセルの表」だけで、どれも ISNUMBER で確かめる。"""
    readers = []
    for sheet, cell, text in ALL:
        for ref in re.findall(r"Input!\$?[A-Z]+\$?\d+", text):
            readers.append((sheet, cell))
            assert sheet == spec.SHEET_AR, (sheet, cell)
            assert f"ISNUMBER({ref})" in text, (cell, text)
    assert len(readers) == 2 * 90  # 90 セル × （ISNUMBER と値）


def test_arithmetic_waits_for_ready():
    """空文字が算術で 0 になる前に止める: 集計より後の式は CALC_READY の IF で始まる。"""
    gated = [*spec.AR_SUMMARY[spec.AR_SUMMARY.index("AR_SCALE") :], *spec.ANOVA_SUMMARY]
    gated.remove("CALC_TOLERANCE")
    study = formulas.study_formulas()
    for name in gated:
        sheet, cell = spec.study_names()[name].split("!")
        assert study[sheet][cell.replace("$", "")].startswith("=IF(CALC_READY,"), name


def test_zero_band_is_r20():
    text = formulas.study_formulas()[spec.SHEET_AR][spec.AR_CELLS["AR_ZERO"]]
    assert "1E-7*AR_SCALE" in text


def test_latest_grows_without_a_fixed_size():
    latest = formulas.ledger_formulas()[spec.SHEET_LATEST]
    heads = [
        latest[f"{chr(65 + i)}{spec.LATEST_FIRST_ROW}"]
        for i in range(len(spec.LATEST_COLUMNS))
    ]
    for text in heads:
        assert "ARRAYFORMULA(SORT(FILTER(" in text and "ARRAY_CONSTRAIN" not in text
        assert text.startswith('=IF(SUM($L$2:$L$1001)=0,"",')
    flags = [c for c in latest if c.startswith(spec.LATEST_FLAG_COLUMN)]
    assert len(flags) == spec.LEDGER_MAX_ROWS
    assert (
        "EXACT(Ledger!$C$2:$C$1001,Ledger!C2)" in latest["L2"]
    )  # 大文字と小文字を分ける（R-19）
