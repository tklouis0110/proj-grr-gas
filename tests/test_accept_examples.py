"""独立の手計算（tools/accept_examples.py）の確かめ。

1. ANOVA の平方和を、最小二乗の当てはめ（numpy）の残差から別に出して合わせる（spec §5.6）。
2. 例が狙った性質を持つこと（controller の期待。例が狙いを外すと、受入が何も確かめない）。
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
import pytest

from tools import accept_examples

EXAMPLES = {
    e["id"]: e
    for e in json.loads(
        (Path(__file__).with_name("fixtures") / "grr_examples.json").read_text("utf-8")
    )
}


def _rss(design: np.ndarray, y: np.ndarray) -> float:
    beta, *_ = np.linalg.lstsq(design, y, rcond=None)
    resid = y - design @ beta
    return float(resid @ resid)


def _least_squares_ss(example: dict) -> dict[str, float]:
    c = example["config"]
    a, n, r = c["appraisers"], c["parts"], c["trials"]
    rows = [
        (i, j, example["values"]["ABC"[i]][t][j])
        for i in range(a)
        for t in range(r)
        for j in range(n)
    ]
    y = np.array([v for *_, v in rows], dtype=float)
    one = np.ones((len(rows), 1))
    part = np.array([[1.0 if j == k else 0.0 for k in range(n)] for _, j, _ in rows])
    app = np.array([[1.0 if i == k else 0.0 for k in range(a)] for i, _, _ in rows])
    cell = np.array(
        [
            [1.0 if (i, j) == (p, q) else 0.0 for p in range(a) for q in range(n)]
            for i, j, _ in rows
        ]
    )
    rss0 = _rss(one, y)
    rss_p = _rss(np.hstack([one, part]), y)
    rss_pa = _rss(np.hstack([one, part, app]), y)
    rss_full = _rss(cell, y)
    return {
        "ss_t": rss0,
        "ss_p": rss0 - rss_p,
        "ss_a": rss_p - rss_pa,
        "ss_ap": rss_pa - rss_full,
        "ss_e": rss_full,
    }


@pytest.mark.parametrize("eid", ["E01", "E02", "E03a", "E03b", "E05", "E06", "E07"])
def test_sums_of_squares_match_least_squares(eid):
    want = _least_squares_ss(EXAMPLES[eid])
    got = accept_examples.expected(EXAMPLES[eid])["anova"]
    for key, value in want.items():
        assert math.isclose(got[key], value, rel_tol=1e-9, abs_tol=1e-12), key


def test_examples_hit_their_target():
    e = {k: accept_examples.expected(v) for k, v in EXAMPLES.items()}
    assert e["E04"]["ar"]["av"] == 0.0  # AV の中が負
    assert (
        e["E05"]["anova"]["p"] < 0.25 and not e["E05"]["anova"]["pooled"]
    )  # 交互作用が効く
    assert e["E01"]["anova"]["pooled"]
    assert (
        e["E06"]["anova"]["var_a"] == 0.0 and e["E06"]["anova"]["pooled"]
    )  # 負の分散成分を 0 に
    assert (
        e["E07"]["ar"]["r_out"] >= 1 and e["E07"]["verdict"] == "PASS"
    )  # 判定は変わらない
    assert (e["E08a"]["verdict"], e["E08a"]["verdict_reason"]) == ("NA", "NO_TOL")
    assert e["E08b"]["verdict"] == "PASS" and e["E08b"]["tolerance"] is None
    assert (e["E09a"]["verdict"], e["E09a"]["missing"]) == ("NA", 1)
    assert e["E09b"]["selected"] == e["E02"]["selected"]
    assert e["E10a"]["verdict"] == "PASS" and e["E10b"]["verdict"] == "COND"
    assert e["E10c"]["selected"]["ndc"] == 4 and e["E10c"]["verdict"] == "COND"
    assert e["E10c"]["selected"]["grr_tol_pct"] <= 10
    for zero in ("E11", "E11b"):
        assert (e[zero]["verdict"], e[zero]["verdict_reason"]) == ("NA", "ZERO")
    assert e["E11"]["anova"]["f"] is None and e["E11"]["anova"]["p"] is None
    assert e["E12a"]["spec_warning"] and e["E12a"]["tolerance"] is None
    assert e["E12b"]["resolution_note"]
    assert e["E13"]["verdict"] == "COND"
    assert (
        e["E15"]["anova"]["f"] is None and not e["E15"]["anova"]["pooled"]
    )  # MS_E=0・MS_AP>0
    assert e["E15"]["verdict"] == "PASS"
    assert (e["E15b"]["verdict"], e["E15b"]["verdict_reason"]) == (
        "NA",
        "ZERO",
    )  # AR の GRR だけ 0
    assert e["E10d"]["selected"]["ndc"] == EXAMPLES["E10d"]["config"]["ndc_min"]
    assert e["E10d"]["verdict"] == "PASS"  # ndc = 下限ちょうどは下げない
    assert (e["E16"]["verdict"], e["E16"]["verdict_reason"]) == (
        "NA",
        "ZERO",
    )  # ZERO は NO_TOL より先
    for no_tol in ("E17", "E18"):
        assert (e[no_tol]["verdict"], e[no_tol]["verdict_reason"]) == ("NA", "NO_TOL")
    assert e["E19"]["verdict"] == "PASS" and e["E20"]["verdict"] == "FAIL"  # 分母 TOL
    assert e["E21"]["verdict"] == "PASS"  # AR 方式
    assert (
        e["E22"]["selected"]["ndc"] < 5 and e["E22"]["verdict"] == "COND"
    )  # AR の ndc の格下げ
    assert (
        min(v for row in EXAMPLES["E23"]["values"]["A"] for v in row if v is not None)
        < 0
    )
    verdicts = {x["verdict"] for x in e.values()}
    assert verdicts == {"PASS", "COND", "FAIL", "NA"}
    assert e["E14"]["verdict"] == "FAIL"


def test_main_writes_every_example(tmp_path):
    out = tmp_path / "expected.json"
    fixture = Path(__file__).with_name("fixtures") / "grr_examples.json"
    assert accept_examples.main([str(fixture), str(out)]) == 0
    written = json.loads(out.read_text("utf-8"))
    assert len(written) == len(EXAMPLES)
    assert accept_examples.main([str(fixture)]) != 0
