"""見える式（formulas.study_view_formulas・ledger_view_formulas・input_rules）。

形（Google 側の書き方・名前）と、算術の値（評価器。test_formula_values の book_for に足して読む）。
文を返す式（`lang` の INDEX・SUBSTITUTE）の値は評価器で読まない（P2 が Google の上で読む）。
"""

from __future__ import annotations

import math
import re

import pytest

from src import formulas, i18n, spec
from tests.test_formula_values import EXAMPLES, book_for
from tests.test_formulas import GOOGLE_FUNCTIONS
from tools import accept_examples

# 見える式で足す関数（言語の番号・差し込み・条件付き書式の位置と今日）
VIEW_FUNCTIONS = GOOGLE_FUNCTIONS | {"ISNA", "SUBSTITUTE", "ROW", "COLUMN", "TODAY"}
_STRINGS = re.compile(r'"(?:[^"]|"")*"')
_FUNCTION = re.compile(r"\b([A-Z][A-Z0-9.]*)\(")
_NAME = re.compile(r"(?<![!$A-Za-z0-9_])([A-Z][A-Z0-9]*_[A-Z0-9_]+)(?![(!A-Za-z0-9_])")


def _view_texts() -> list[tuple[str, str]]:
    out = []
    for book in (formulas.study_view_formulas(), formulas.ledger_view_formulas()):
        for sheet, cells in book.items():
            out.extend((f"{sheet}!{cell}", text) for cell, text in cells.items())
    out.extend(("Input:rule", "=" + rule) for _, rule, _ in formulas.input_rules())
    for i in range(spec.MAX_APPRAISERS):
        for kind in ("trial", "mean", "range", "name"):
            out.append((f"label {i} {kind}", formulas.appraiser_label(i, kind)))
    return out


def test_view_formulas_use_google_functions_and_known_names():
    names = spec.study_names() | spec.ledger_names()
    texts = _view_texts()
    assert len(texts) > 100
    bad = []
    for where, text in texts:
        assert text.startswith("="), where
        bare = _STRINGS.sub('""', text)
        if "IFERROR" in bare or "LET(" in bare or "_xl" in bare:
            bad.append((where, "iferror"))
        bad.extend(
            (where, fn) for fn in _FUNCTION.findall(bare) if fn not in VIEW_FUNCTIONS
        )
        bad.extend((where, n) for n in _NAME.findall(bare) if n not in names)
    assert not bad, bad[:10]


def test_language_index_falls_back_to_japanese():
    text = formulas.language_index("CFG_LANG")
    assert text == (
        "=IF(ISNA(MATCH(CFG_LANG,lang!$G$2:$G$4,0)),1,MATCH(CFG_LANG,lang!$G$2:$G$4,0))"
    )


def test_reason_text_covers_every_reason_key():
    reason = formulas.study_view_formulas()[spec.SHEET_REPORT][spec.REPORT_REASON_CELL]
    for key in spec.REASONS:
        assert f'R_REASON="{key}"' in reason
        assert i18n.expression(f"reason.{key}") in reason
    assert '"{k}",R_MISSING' in reason  # 足りないセルの数を差し込む
    verdict = formulas.study_view_formulas()[spec.SHEET_REPORT][
        spec.REPORT_VERDICT_CELL
    ]
    for key in spec.VERDICTS:
        assert i18n.expression(f"verdict.{key}") in verdict


def test_unused_rules_cover_every_input_cell_and_read_the_settings():
    unused = [(rng, f) for rng, f, kind in formulas.input_rules() if kind == "unused"]
    text = " ".join(f for _, f in unused)
    for name in ("CFG_APPRAISERS", "CFG_TRIALS", "CFG_PARTS"):
        assert name in text
    covered = set()
    for rng, _ in unused:
        first, last = rng.split(":")
        r1, r2 = int(re.sub(r"\D", "", first)), int(re.sub(r"\D", "", last))
        covered.update(range(r1, r2 + 1))
    for i in range(spec.MAX_APPRAISERS):
        for t in range(spec.MAX_TRIALS):
            assert spec.input_trial_row(i, t) in covered
    over = [f for _, f, kind in formulas.input_rules() if kind == "over"]
    assert len(over) == spec.MAX_APPRAISERS and all("AR_UCL_R" in f for f in over)


# --- 値（評価器）---


def _view_book(example: dict):
    book = book_for(example)
    for sheet, cells in formulas.study_view_formulas().items():
        if sheet != spec.SHEET_LANGUAGE:
            book.cells.setdefault(sheet, {}).update(cells)
    return book


def _row(component: str) -> int:
    return spec.REPORT_COMPONENT_FIRST_ROW + spec.REPORT_COMPONENTS.index(component)


def _close(a: object, b: object) -> bool:
    return isinstance(a, float | int) and math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-9)


READY = [
    e
    for e in EXAMPLES
    if accept_examples.expected(e)["ready"]
    and accept_examples.expected(e)["verdict_reason"] not in ("ZERO", "CONFIG")
]


def test_there_are_ready_examples():
    assert len(READY) >= 15


@pytest.mark.parametrize("example", READY, ids=[e["id"] for e in READY])
def test_component_table_agrees_with_the_checked_names(example):
    book = _view_book(example)
    report = spec.SHEET_REPORT
    col = spec.REPORT_COMPONENT_COLUMNS

    def at(column: str, component: str) -> object:
        return book.value(report, f"{col[column]}{_row(component)}")

    for component, name in (
        ("EV", "R_EV_PCT"),
        ("AV", "R_AV_PCT"),
        ("GRR", "R_GRR_PCT"),
        ("PV", "R_PV_PCT"),
    ):
        assert _close(at("pct", component), book.name(name)), component
    contrib = {c: at("contrib", c) for c in ("EV", "AV", "GRR", "PV")}
    assert _close(contrib["GRR"] + contrib["PV"], 100.0)
    interaction = at("contrib", "INT")
    inner = contrib["EV"] + contrib["AV"] + (interaction or 0.0)
    assert _close(inner, contrib["GRR"])
    if book.name("CALC_TOLERANCE") == "":
        assert at("tol_pct", "GRR") == ""
    else:
        assert _close(at("tol_pct", "GRR"), book.name("R_GRR_TOL_PCT"))
    if example["config"]["method"] == spec.METHOD_AR:
        assert at("contrib", "INT") == "" and at("pct", "INT") == ""
    ndc = book.value(report, f"B{spec.REPORT_COMPONENT_FIRST_ROW + 5}")
    assert ndc == book.name("AR_NDC")  # AR の ndc（AR だけ 0 の例 E15 では空）


@pytest.mark.parametrize("example", READY[:4], ids=[e["id"] for e in READY[:4]])
def test_chart_lines_follow_the_used_parts(example):
    book = _view_book(example)
    parts = example["config"]["parts"]
    for key, name in (("UCL_R", "AR_UCL_R"), ("XBAR_LCL", "AR_XBAR_LCL")):
        row = spec.ar_line_row(key)
        for j, col in enumerate(spec.PART_COLUMNS, start=1):
            got = book.value(spec.SHEET_AR, f"{col}{row}")
            if j <= parts:
                assert _close(got, book.name(name)), (key, col)
            else:
                assert got == "", (key, col)


def test_component_table_is_empty_until_input_is_complete():
    incomplete = next(
        e
        for e in EXAMPLES
        if accept_examples.expected(e)["verdict_reason"] == "INCOMPLETE"
    )
    book = _view_book(incomplete)
    for column in ("contrib", "tol_pct"):
        cell = f"{spec.REPORT_COMPONENT_COLUMNS[column]}{_row('GRR')}"
        assert book.value(spec.SHEET_REPORT, cell) == ""


# --- 灰色の境目（条件付き書式の式に行と列の番号を入れて値にする。挑戦の子の所見）---

SIZES = [e for e in EXAMPLES if e["id"] in ("E01", "E02", "E03a", "E03b")]


def _grey_rules() -> list[tuple[tuple[int, int, int, int], str]]:
    from openpyxl.utils import range_boundaries

    return [
        (range_boundaries(rng), formula)
        for rng, formula, kind in formulas.input_rules()
        if kind == "unused"
    ]


def _want_grey(row: int, col: int, a: int, n: int, r: int) -> bool:
    """spec §5.2: 使う = 測定者 ≤ a かつ 回 ≤ r かつ 部品 ≤ n。使わない行・列を灰色にする。"""
    part = col - 1  # B → 部品 1
    is_part = 1 <= part <= len(spec.PART_COLUMNS)
    if row in (spec.ROW_HEADER, spec.INPUT_PART_MEAN_ROW):
        return is_part and part > n
    for i in range(spec.MAX_APPRAISERS):
        trials = [spec.input_trial_row(i, t) for t in range(spec.MAX_TRIALS)]
        if row in trials:
            if col > len(spec.PART_COLUMNS) + 1:  # L 列（回の行には何も無い）
                return False
            out = i >= a or trials.index(row) >= r
            return out or (is_part and part > n)
        if row in (spec.input_mean_row(i), spec.input_range_row(i)):
            return i >= a or (is_part and part > n)
    return False


@pytest.mark.parametrize("example", SIZES, ids=[e["id"] for e in SIZES])
def test_grey_cells_are_exactly_the_unused_ones(example):
    c = example["config"]
    a, n, r = c["appraisers"], c["parts"], c["trials"]
    book = book_for(example)
    rules = _grey_rules()
    probe = 0
    for row in range(spec.ROW_HEADER, spec.INPUT_RP_ROW + 1):
        for col in range(1, len(spec.PART_COLUMNS) + 3):  # A〜L
            got = False
            for (c1, r1, c2, r2), formula in rules:
                if c1 <= col <= c2 and r1 <= row <= r2:
                    probe += 1
                    cell = f"ZZ{probe}"
                    text = formula.replace("ROW()", str(row)).replace(
                        "COLUMN()", str(col)
                    )
                    book.cells[spec.SHEET_INPUT][cell] = "=" + text
                    got = got or bool(book.value(spec.SHEET_INPUT, cell))
            assert got == _want_grey(row, col, a, n, r), (row, col)
    assert probe > 100


# --- 判定と理由の文（lang の文を入れたブックで値にする。挑戦の子の所見）---


def _text_book(example: dict, language: str = "ja"):
    book = _view_book(example)
    lang = book.cells.setdefault(spec.SHEET_LANGUAGE, {})
    for key, values in i18n.TEXTS.items():
        row = i18n.ROWS[key]
        for col, value in zip("BCD", values, strict=True):
            lang[f"{col}{row}"] = value
    lang[spec.LANG_INDEX_CELL] = float(spec.LANGUAGES.index(language) + 1)
    return book


def _want_reason(example: dict, language: str) -> str:
    """独立の手計算（accept_examples）から、理由の欄に出るはずの文を組む。"""
    want = accept_examples.expected(example)
    say = i18n.text
    reason = want["verdict_reason"]
    if reason == spec.REASON_INCOMPLETE:
        return say("reason.INCOMPLETE", language).replace("{k}", str(want["missing"]))
    if reason:
        return say(f"reason.{reason}", language)
    c = example["config"]
    chosen = want["selected"]
    metric = (
        chosen["grr_tol_pct"] if c["basis"] == spec.BASIS_TOL else chosen["grr_pct"]
    )
    limit_ok = metric if c["limit_ok"] == "=PCT" else c["limit_ok"]
    if want["verdict"] == spec.VERDICT_COND and metric <= limit_ok:
        return say("reason.NDC", language)
    return ""


@pytest.mark.parametrize("example", EXAMPLES, ids=[e["id"] for e in EXAMPLES])
def test_verdict_and_reason_texts(example):
    want = accept_examples.expected(example)
    for language in ("ja", "th"):
        book = _text_book(example, language)
        report = spec.SHEET_REPORT
        verdict = book.value(report, spec.REPORT_VERDICT_CELL)
        assert verdict == i18n.text(f"verdict.{want['verdict']}", language)
        assert book.value(report, spec.REPORT_REASON_CELL) == _want_reason(
            example, language
        )


def test_ndc_downgrade_examples_exist():
    """理由の欄の ndc の格下げの分かれ道を通る例が 1 つ以上ある（何も見ずに緑にならない）。"""
    texts = [_want_reason(e, "ja") for e in EXAMPLES]
    assert texts.count(i18n.text("reason.NDC", "ja")) >= 1
    assert any(t.startswith("入力が不足") for t in texts)


def test_ndc_reason_holds_when_the_metric_sits_on_the_limit():
    """%GRR が合格の線ちょうど（R-22 の入れ方）で ndc が下限より小さいとき、格下げの文が出る。"""
    ndc_examples = [
        e for e in EXAMPLES if _want_reason(e, "ja") == i18n.text("reason.NDC", "ja")
    ]
    example = ndc_examples[0]
    book = _text_book(example)
    book.cells[spec.SHEET_CONFIG][spec.CONFIG["CFG_LIMIT_OK"].cell] = "=R_METRIC"
    assert book.name("R_VERDICT") == spec.VERDICT_COND
    reason = book.value(spec.SHEET_REPORT, spec.REPORT_REASON_CELL)
    assert reason == i18n.text("reason.NDC", "ja")
