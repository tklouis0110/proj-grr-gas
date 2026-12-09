"""戻せないもの（spec §5.2）が spec の表のとおりであること。"""

from __future__ import annotations

import re

from src import spec

SPEC_LEDGER = [
    "transferred_at",
    "study_date",
    "gauge_id",
    "gauge_name",
    "characteristic",
    "unit",
    "lsl",
    "usl",
    "appraisers",
    "parts",
    "trials",
    "method",
    "basis",
    "ev_pct",
    "av_pct",
    "grr_pct",
    "pv_pct",
    "ndc",
    "grr_tol_pct",
    "grr_pct_ar",
    "grr_pct_anova",
    "verdict",
    "r_out",
    "performed_by",
    "due_date",
    "study_url",
    "study_id",
]
SPEC_CONFIG_KEYS = {
    "CFG_LANG", "CFG_GAUGE_ID", "CFG_GAUGE_NAME", "CFG_CHAR", "CFG_UNIT", "CFG_LSL", "CFG_USL",
    "CFG_APPRAISERS", "CFG_PARTS", "CFG_TRIALS", "CFG_NAME_A", "CFG_NAME_B", "CFG_NAME_C",
    "CFG_STUDY_DATE", "CFG_PERFORMED_BY", "CFG_RESOLUTION", "CFG_METHOD", "CFG_BASIS",
    "CFG_LIMIT_OK", "CFG_LIMIT_NG", "CFG_NDC_MIN", "CFG_SPREAD", "CFG_ALPHA", "CFG_INTERVAL_M",
    "CFG_LEDGER_URL",
}  # fmt: skip


def test_ledger_columns_follow_the_spec_table():
    assert list(spec.LEDGER_COLUMNS) == SPEC_LEDGER
    assert spec.ledger_column("transferred_at") == "A"
    assert spec.ledger_column("study_id") == "AA"
    assert set(spec.LATEST_COLUMNS) <= set(spec.LEDGER_COLUMNS)


def test_config_keys_and_defaults_follow_the_spec():
    assert {item.key for item in spec.CONFIG_ITEMS} == SPEC_CONFIG_KEYS
    rows = [item.row for item in spec.CONFIG_ITEMS]
    assert rows == list(range(spec.FIRST_ROW, spec.FIRST_ROW + len(rows)))
    defaults = {
        item.key: item.default for item in spec.CONFIG_ITEMS if item.default is not None
    }
    assert defaults == {
        "CFG_LANG": "ja",
        "CFG_APPRAISERS": 3,
        "CFG_PARTS": 10,
        "CFG_TRIALS": 3,
        "CFG_METHOD": "ANOVA",
        "CFG_BASIS": "TV",
        "CFG_LIMIT_OK": 10,
        "CFG_LIMIT_NG": 30,
        "CFG_NDC_MIN": 5,
        "CFG_SPREAD": 6,
        "CFG_ALPHA": 0.25,
        "CFG_INTERVAL_M": 12,
    }
    assert spec.CONFIG["CFG_SPREAD"].choices == (6, 5.15)
    assert spec.CONFIG["CFG_LANG"].choices == ("ja", "en", "th")


def test_input_ranges_are_three_by_ten():
    assert spec.INPUT_RANGES == {"IN_A": "B4:K6", "IN_B": "B9:K11", "IN_C": "B14:K16"}
    assert spec.input_mean_row(0) == 7 and spec.input_range_row(2) == 18
    assert spec.INPUT_PART_MEAN_ROW == 19 and spec.INPUT_RP_ROW == 20


def test_names_are_unique_and_never_look_like_cells():
    names = spec.study_names()
    summary = spec.AR_SUMMARY + spec.ANOVA_SUMMARY + spec.REPORT_VALUES
    assert len(set(summary)) == len(summary)
    for name in names:
        assert re.fullmatch(r"[A-Z][A-Z0-9_]*", name), name
        assert "_" in name, (
            name
        )  # 「l1」「AB12」のようにセル番地に読まれる名前を作らない
        assert not re.fullmatch(r"[A-Z]{1,3}\d+", name), name


def test_summary_cells_do_not_overlap_the_grids():
    assert spec.AR_FIRST_SUMMARY_ROW > spec.AR_PART_MEAN_ROW
    assert spec.ANOVA_FIRST_SUMMARY_ROW > spec.anova_within_row(spec.MAX_APPRAISERS - 1)
    cells = [*list(spec.AR_CELLS.values()), spec.AR_XBARBAR_CELL]
    assert len(set(cells)) == len(cells)


def test_keys_are_language_independent():
    assert spec.VERDICTS == ("PASS", "COND", "FAIL", "NA")
    assert spec.LANGUAGES == ("ja", "en", "th")
    assert spec.STUDY_SHEETS[0] == "Config" and spec.STUDY_SHEETS[-1] == "lang"
