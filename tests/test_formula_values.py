"""src/formulas.py の式を手元の評価器で値にし、独立の手計算（tools/accept_examples.py）と照らす。

照らす幅は相対 1e-9（spec §5.6）。p 値は scipy の同じ関数なので同じ幅で照らせる（Google の FDIST との差は P2）。
"""

from __future__ import annotations

import json
import math
from datetime import date
from pathlib import Path

import pytest

from src import coefficients, formulas, spec
from tests.formula_eval import Book, FormulaError
from tools import accept_examples

FIXTURE = Path(__file__).with_name("fixtures") / "grr_examples.json"
EXAMPLES = json.loads(FIXTURE.read_text(encoding="utf-8"))
CONFIG_KEYS = {
    "lsl": "CFG_LSL",
    "usl": "CFG_USL",
    "resolution": "CFG_RESOLUTION",
    "method": "CFG_METHOD",
    "basis": "CFG_BASIS",
    "limit_ok": "CFG_LIMIT_OK",
    "limit_ng": "CFG_LIMIT_NG",
    "ndc_min": "CFG_NDC_MIN",
    "spread": "CFG_SPREAD",
    "alpha": "CFG_ALPHA",
    "appraisers": "CFG_APPRAISERS",
    "parts": "CFG_PARTS",
    "trials": "CFG_TRIALS",
}
PCT_SOURCE = "=R_METRIC"  # R-22: 境目の例は、判定に使う %GRR を指す式にする


def book_for(example: dict) -> Book:
    config: dict[str, object] = {}
    for item in spec.CONFIG_ITEMS:
        config[item.cell] = item.default
    for key, name in CONFIG_KEYS.items():
        value = example["config"][key]
        config[spec.CONFIG[name].cell] = PCT_SOURCE if value == "=PCT" else value
    grid: dict[str, object] = {}
    for i, appraiser in enumerate(spec.APPRAISERS):
        for t in range(spec.MAX_TRIALS):
            for j, col in enumerate(spec.PART_COLUMNS):
                grid[f"{col}{spec.input_trial_row(i, t)}"] = example["values"][
                    appraiser
                ][t][j]
    coef: dict[str, object] = {}
    for offset, row in enumerate(coefficients.table_rows()):
        for col, value in zip("ABCDEF", row, strict=True):
            coef[f"{col}{spec.COEF_FIRST_ROW + offset}"] = value
    cells: dict[str, dict[str, object]] = {
        spec.SHEET_CONFIG: config,
        spec.SHEET_COEF: coef,
    }
    for sheet, by_cell in formulas.study_formulas().items():
        cells.setdefault(sheet, {}).update(by_cell)
    cells[spec.SHEET_INPUT].update(grid)
    return Book(cells, spec.study_names())


def _same(got: object, want: object, abs_tol: float = 1e-12) -> bool:
    if want is None:
        return got in ("", None)
    if isinstance(want, bool):
        return got is want
    if isinstance(want, int | float):
        return isinstance(got, int | float) and math.isclose(
            got, want, rel_tol=1e-9, abs_tol=abs_tol
        )
    return got == want


AR_NAMES = {
    "rbarbar": "AR_RBARBAR",
    "xdiff": "AR_XDIFF",
    "xbarbar": "AR_XBARBAR",
    "rp": "AR_RP",
    "ucl_r": "AR_UCL_R",
    "r_out": "AR_R_OUT",
    "xbar_ucl": "AR_XBAR_UCL",
    "xbar_lcl": "AR_XBAR_LCL",
    "ev": "AR_EV",
    "av": "AR_AV",
    "grr": "AR_GRR",
    "pv": "AR_PV",
    "tv": "AR_TV",
    "ev_pct": "AR_EV_PCT",
    "av_pct": "AR_AV_PCT",
    "grr_pct": "AR_GRR_PCT",
    "pv_pct": "AR_PV_PCT",
    "ndc": "AR_NDC",
    "grr_tol_pct": "AR_GRR_TOL_PCT",
}
ANOVA_NAMES = {
    key: f"AN_{key.upper()}"
    for key in [
        "ss_p",
        "ss_a",
        "ss_ap",
        "ss_e",
        "ss_t",
        "df_p",
        "df_a",
        "df_ap",
        "df_e",
        "df_t",
        "ms_p",
        "ms_a",
        "ms_ap",
        "ms_e",
        "f",
        "p",
        "pooled",
        "var_e",
        "var_a",
        "var_ap",
        "var_p",
        "ev",
        "av",
        "int",
        "grr",
        "pv",
        "tv",
        "ev_pct",
        "av_pct",
        "int_pct",
        "grr_pct",
        "pv_pct",
        "contrib_ev",
        "contrib_av",
        "contrib_int",
        "contrib_grr",
        "contrib_pv",
        "ndc",
        "grr_tol_pct",
    ]
}
REPORT_NAMES = {
    "ev_pct": "R_EV_PCT",
    "av_pct": "R_AV_PCT",
    "grr_pct": "R_GRR_PCT",
    "pv_pct": "R_PV_PCT",
    "ndc": "R_NDC",
    "grr_tol_pct": "R_GRR_TOL_PCT",
}


def _oracle(example: dict) -> dict:
    return accept_examples.expected(example)


@pytest.mark.parametrize("example", EXAMPLES, ids=[e["id"] for e in EXAMPLES])
def test_study_formulas_match_the_independent_expected_values(example):
    book = book_for(example)
    want = _oracle(example)
    checked = 0
    mismatches = []
    # R-20: GRR が「0」の例では、σ と平方和は丸めの誤差（1e-8 ほど）しか持たない。その幅で照らす。
    abs_tol = 1e-12
    if want["verdict_reason"] == spec.REASON_ZERO:
        abs_tol = 1e-7 * book.name("AR_SCALE")

    def check(label: str, name: str, value: object) -> None:
        nonlocal checked
        got = book.name(name)
        checked += 1
        if not _same(got, value, abs_tol):
            mismatches.append(f"{label}: {name} = {got!r}, 期待 {value!r}")

    check("missing", "AR_MISSING", want["missing"])
    check("ready", "CALC_READY", want["ready"])
    check("tolerance", "CALC_TOLERANCE", want["tolerance"])
    check("spec_warning", "R_SPEC_WARNING", want["spec_warning"])
    check("resolution_note", "R_RESOLUTION_NOTE", want["resolution_note"])
    check("verdict", "R_VERDICT", want["verdict"])
    check("verdict_reason", "R_REASON", want["verdict_reason"])
    if want["ready"]:
        for key, name in AR_NAMES.items():
            check(f"ar.{key}", name, want["ar"][key])
        for key, name in ANOVA_NAMES.items():
            check(f"anova.{key}", name, want["anova"][key])
        for key, name in REPORT_NAMES.items():
            check(f"selected.{key}", name, want["selected"][key])
        for i, letter in enumerate("abc"):
            for kind, row in (
                ("xbar", spec.ar_mean_row(i)),
                ("rbar", spec.ar_range_row(i)),
            ):
                got = book.value(spec.SHEET_AR, f"{spec.AR_TOTAL_COLUMN}{row}")
                checked += 1
                if not _same(got, want["ar"][f"{kind}_{letter}"], abs_tol):
                    mismatches.append(
                        f"ar.{kind}_{letter} = {got!r}, 期待 {want['ar'][f'{kind}_{letter}']!r}"
                    )
    assert not mismatches, "\n".join(mismatches)
    assert checked >= (7 if not want["ready"] else 77), checked


def test_unused_cells_do_not_change_the_result():
    """E09b は E02 の使わないセルに 99 を入れたもの。結果が同じこと（spec §5.6 の例 9）。"""
    by_id = {e["id"]: e for e in EXAMPLES}
    small, filled = book_for(by_id["E02"]), book_for(by_id["E09b"])
    for name in ("AR_GRR", "AN_GRR", "AN_SS_T", "R_VERDICT", "AR_COUNT"):
        assert small.name(name) == filled.name(name), name


def test_incomplete_input_counts_the_missing_cells():
    book = book_for({e["id"]: e for e in EXAMPLES}["E09a"])
    assert book.name("R_MISSING") == 1
    assert book.name("R_VERDICT") == spec.VERDICT_NA
    assert book.name("AN_GRR") == ""


def test_evaluator_raises_on_arithmetic_with_text():
    """評価器が文字の算術を見逃さないこと（壊した式で 1 回赤になる）。"""
    book = Book({"S": {"A1": "x", "A2": "=A1*2"}}, {})
    with pytest.raises(FormulaError):
        book.value("S", "A2")


def _with_config(eid: str, **cells: object) -> Book:
    book = book_for({e["id"]: e for e in EXAMPLES}[eid])
    for key, value in cells.items():
        book.cells[spec.SHEET_CONFIG][spec.CONFIG[key].cell] = value
    return book


@pytest.mark.parametrize(
    ("eid", "key", "value"),
    [
        ("E01", "CFG_SPREAD", None),
        ("E10c", "CFG_NDC_MIN", None),
        ("E05", "CFG_ALPHA", None),
        ("E01", "CFG_LIMIT_OK", None),
        ("E14", "CFG_LIMIT_NG", None),
        ("E01", "CFG_METHOD", "anova?"),
        ("E01", "CFG_BASIS", None),
        ("E01", "CFG_PARTS", 11),
        ("E01", "CFG_TRIALS", 2.5),
        ("E01", "CFG_APPRAISERS", 1),
        ("E01", "CFG_APPRAISERS", 4),
        ("E01", "CFG_PARTS", 4),
        ("E01", "CFG_TRIALS", 1),
        ("E09a", "CFG_ALPHA", None),  # 設定の不備は入力の不足より先（§5.4 の 0）
        ("E13", "CFG_SPREAD", 0),
        ("E13", "CFG_SPREAD", -6),
        ("E01", "CFG_ALPHA", 7),
        ("E10c", "CFG_NDC_MIN", 0),
        ("E01", "CFG_NDC_MIN", 4.5),
        ("E01", "CFG_LIMIT_OK", 50),  # OK が NG より大きい
        ("E01", "CFG_LIMIT_NG", 150),
        ("E01", "CFG_LIMIT_OK", -1),
        ("E01", "CFG_METHOD", "anova"),  # リストの値は大文字と小文字まで同じもの
        ("E01", "CFG_BASIS", "tv"),
    ],
)
def test_broken_settings_give_na_config(eid, key, value):
    """R-24: 判定に使う設定が空・範囲外なら、黙って判定せず NA（CONFIG）にする。"""
    book = _with_config(eid, **{key: value})
    assert (book.name("R_VERDICT"), book.name("R_REASON")) == ("NA", spec.REASON_CONFIG)


def _serial(y: int, m: int, d: int) -> float:
    return float((date(y, m, d) - date(1899, 12, 30)).days)


@pytest.mark.parametrize(
    ("start", "months", "due"),
    [
        ((2026, 1, 31), 12, (2027, 1, 31)),
        ((2024, 2, 29), 12, (2025, 2, 28)),
        ((2026, 8, 31), 6, (2027, 2, 28)),
    ],
)
def test_due_date_adds_months_and_clamps_to_month_end(start, months, due):
    book = _with_config("E01", CFG_STUDY_DATE=_serial(*start), CFG_INTERVAL_M=months)
    assert book.name("R_DUE_DATE") == _serial(*due)


def test_due_date_is_empty_without_interval_or_date():
    assert (
        _with_config(
            "E01", CFG_STUDY_DATE=_serial(2026, 1, 31), CFG_INTERVAL_M=None
        ).name("R_DUE_DATE")
        == ""
    )
    assert _with_config("E01").name("R_DUE_DATE") == ""


def test_latest_flags_pick_the_newest_row_per_exact_gauge_id():
    """新しい調査日、同じなら新しい転記の日時。番号は大文字と小文字を分ける（R-19）。"""
    col = spec.ledger_column
    rows = [  # (gauge_id, study_date, transferred_at, 期待の旗)
        ("G-001", 46000.0, 46001.5, 0),
        ("G-001", 46100.0, 46101.5, 1),  # 調査日が新しい
        ("G-002", 46200.0, 46201.25, 0),
        ("G-002", 46200.0, 46201.75, 1),  # 同じ調査日で転記が新しい
        ("g-002", 46000.0, 46000.5, 1),  # 小文字は別の計測器
        ("001", 46050.0, 46050.5, 1),
    ]
    ledger: dict[str, object] = {}
    for offset, (gid, day, at, _) in enumerate(rows):
        r = spec.LEDGER_FIRST_ROW + offset
        ledger[f"{col('gauge_id')}{r}"] = gid
        ledger[f"{col('study_date')}{r}"] = day
        ledger[f"{col('transferred_at')}{r}"] = at
    latest = formulas.ledger_formulas()[spec.SHEET_LATEST]
    book = Book(
        {spec.SHEET_LEDGER: ledger, spec.SHEET_LATEST: latest}, spec.ledger_names()
    )
    got = [
        book.value(
            spec.SHEET_LATEST, f"{spec.LATEST_FLAG_COLUMN}{spec.LEDGER_FIRST_ROW + i}"
        )
        for i in range(len(rows))
    ]
    assert got == [float(flag) for *_, flag in rows]
    empty = spec.LEDGER_FIRST_ROW + len(rows)
    assert book.value(spec.SHEET_LATEST, f"{spec.LATEST_FLAG_COLUMN}{empty}") == 0.0


def test_evaluator_raises_on_a_cycle():
    book = Book({"S": {"A1": "=A2", "A2": "=A1+1"}}, {})
    with pytest.raises(FormulaError):
        book.value("S", "A1")


def test_pooling_at_alpha_exactly_pools():
    """p ≥ α でプールする（§5.4）。α に p そのものを入れる（R-22 と同じ作り）。"""
    book = _with_config("E05", CFG_ALPHA="=AN_P")
    assert book.name("AN_POOLED") is True
    assert _with_config("E05", CFG_ALPHA="=AN_P*1.000001").name("AN_POOLED") is False


@pytest.mark.parametrize("rows", [999, 1000, 1003])
def test_latest_counts_ledger_rows_beyond_the_limit(rows):
    """R-23: Latest が見るのは台帳の 1,000 行まで。超えた数を出す（P1b が警告に使う）。"""
    col = spec.ledger_column("gauge_id")
    ledger = {f"{col}{spec.LEDGER_FIRST_ROW + i}": f"G-{i}" for i in range(rows)}
    latest = formulas.ledger_formulas()[spec.SHEET_LATEST]
    book = Book(
        {spec.SHEET_LEDGER: ledger, spec.SHEET_LATEST: latest}, spec.ledger_names()
    )
    assert book.name("LATEST_OVERFLOW") == float(max(0, rows - spec.LEDGER_MAX_ROWS))


def test_coarse_gauge_is_always_zero():
    """R-18・R-20: 全測定者・全回が同じ小数を読む粗い計測器は、形と桁と方式によらず NA（ZERO）。"""
    import random

    rng = random.Random(20261209)
    base = {e["id"]: e for e in EXAMPLES}["E01"]
    for _ in range(40):
        a, n, r = rng.choice((2, 3)), rng.randint(5, 10), rng.choice((2, 3))
        digits, offset = (
            rng.choice((1, 2, 3, 4)),
            rng.choice((0.0, 1.0, 123.4, 98765.4)),
        )
        parts = [round(offset + rng.uniform(-5, 5), digits) for _ in range(10)]
        values = {k: [list(parts) for _ in range(3)] for k in "ABC"}
        for method in ("ANOVA", "AR"):
            example = {
                "id": "fuzz",
                "config": {
                    **base["config"],
                    "appraisers": a,
                    "parts": n,
                    "trials": r,
                    "method": method,
                },
                "values": values,
            }
            book = book_for(example)
            assert book.name("R_REASON") == spec.REASON_ZERO, (
                a,
                n,
                r,
                digits,
                offset,
                method,
            )
