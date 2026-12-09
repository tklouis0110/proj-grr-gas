"""GRR の調査ファイルと台帳の、戻せないもの（spec §5.2）。

シート名・名前付き範囲・Config のキー・Input の形・台帳の列の順とキー・判定のキー・
言語のキーを、ここだけで定義する。番地はこのモジュールを経由して使い、直書きしない。
openpyxl にも Google にも依らない（コア）。
"""

from __future__ import annotations

from typing import NamedTuple

# --- シート（名前は ASCII。言語で替えない）---
SHEET_CONFIG = "Config"
SHEET_INPUT = "Input"
SHEET_ORDER = "Order"
SHEET_AR = "AR"
SHEET_ANOVA = "ANOVA"
SHEET_REPORT = "Report"
SHEET_COEF = "Coef"
SHEET_GUIDE = "Guide"
SHEET_LANGUAGE = "lang"
STUDY_SHEETS = (
    SHEET_CONFIG,
    SHEET_INPUT,
    SHEET_ORDER,
    SHEET_AR,
    SHEET_ANOVA,
    SHEET_REPORT,
    SHEET_COEF,
    SHEET_GUIDE,
    SHEET_LANGUAGE,
)

SHEET_LEDGER = "Ledger"
SHEET_LATEST = "Latest"
LEDGER_SHEETS = (SHEET_LEDGER, SHEET_LATEST, SHEET_CONFIG, SHEET_LANGUAGE)

# --- キー ---
LANGUAGES = ("ja", "en", "th")
METHOD_ANOVA = "ANOVA"
METHOD_AR = "AR"
BASIS_TV = "TV"
BASIS_TOL = "TOL"
VERDICT_PASS = "PASS"
VERDICT_COND = "COND"
VERDICT_FAIL = "FAIL"
VERDICT_NA = "NA"
VERDICTS = (VERDICT_PASS, VERDICT_COND, VERDICT_FAIL, VERDICT_NA)
REASON_INCOMPLETE = "INCOMPLETE"
REASON_ZERO = "ZERO"
REASON_NO_TOL = "NO_TOL"
REASON_CONFIG = (
    "CONFIG"  # R-24: a・n・r が範囲外か、判定に使う設定が数・リストの値でない
)
REASONS = (REASON_CONFIG, REASON_INCOMPLETE, REASON_ZERO, REASON_NO_TOL)
JUDGE_SETTINGS = (  # R-24: 判定に使う設定（範囲・リストは CONFIG_ITEMS から）
    "CFG_METHOD",
    "CFG_BASIS",
    "CFG_LIMIT_OK",
    "CFG_LIMIT_NG",
    "CFG_NDC_MIN",
    "CFG_SPREAD",
    "CFG_ALPHA",
)

# --- 規模（R-07）---
APPRAISERS = ("A", "B", "C")
MIN_APPRAISERS, MAX_APPRAISERS = 2, 3
MIN_PARTS, MAX_PARTS = 5, 10
MIN_TRIALS, MAX_TRIALS = 2, 3
NDC_FACTOR = "1.41"  # spec §5.3: ndc = 1.41 × PV / GRR
ZERO_RATIO = "1E-7"  # R-20: 尺度に対する「0」の幅（数式に入れる文字列）

# --- 共通の行（どのシートも 1 行目にアイブロウ、2 行目に見出し、3 行目に表の見出し）---
ROW_EYEBROW = 1
ROW_TITLE = 2
ROW_HEADER = 3
FIRST_ROW = 4


def absolute(sheet: str, cell: str) -> str:
    """`Sheet!$B$4` の形（範囲 `B4:K6` も可）。"""
    parts = []
    for ref in cell.split(":"):
        letters = "".join(ch for ch in ref if ch.isalpha())
        digits = ref[len(letters) :]
        parts.append(f"${letters}${digits}")
    return f"{sheet}!{':'.join(parts)}"


# --- Config（A 列がラベル、B 列が値）---
CONFIG_LABEL_COLUMN = "A"
CONFIG_VALUE_COLUMN = "B"

KIND_LIST = "list"
KIND_TEXT = "text"
KIND_NUMBER = "number"
KIND_INT = "int"
KIND_DATE = "date"


class ConfigItem(NamedTuple):
    key: str  # 名前付き範囲の名前（spec §5.2 で固定）
    row: int
    kind: str
    default: object = None
    choices: tuple = ()
    minimum: float | None = None
    maximum: float | None = None

    @property
    def cell(self) -> str:
        return f"{CONFIG_VALUE_COLUMN}{self.row}"


CONFIG_ITEMS = (
    ConfigItem("CFG_LANG", 4, KIND_LIST, "ja", LANGUAGES),
    ConfigItem("CFG_GAUGE_ID", 5, KIND_TEXT),
    ConfigItem("CFG_GAUGE_NAME", 6, KIND_TEXT),
    ConfigItem("CFG_CHAR", 7, KIND_TEXT),
    ConfigItem("CFG_UNIT", 8, KIND_TEXT),
    ConfigItem("CFG_LSL", 9, KIND_NUMBER),
    ConfigItem("CFG_USL", 10, KIND_NUMBER),
    ConfigItem("CFG_RESOLUTION", 11, KIND_NUMBER, minimum=0),
    ConfigItem("CFG_APPRAISERS", 12, KIND_INT, 3, (), MIN_APPRAISERS, MAX_APPRAISERS),
    ConfigItem("CFG_PARTS", 13, KIND_INT, 10, (), MIN_PARTS, MAX_PARTS),
    ConfigItem("CFG_TRIALS", 14, KIND_INT, 3, (), MIN_TRIALS, MAX_TRIALS),
    ConfigItem("CFG_NAME_A", 15, KIND_TEXT),
    ConfigItem("CFG_NAME_B", 16, KIND_TEXT),
    ConfigItem("CFG_NAME_C", 17, KIND_TEXT),
    ConfigItem("CFG_STUDY_DATE", 18, KIND_DATE),
    ConfigItem("CFG_PERFORMED_BY", 19, KIND_TEXT),
    ConfigItem("CFG_METHOD", 20, KIND_LIST, METHOD_ANOVA, (METHOD_ANOVA, METHOD_AR)),
    ConfigItem("CFG_BASIS", 21, KIND_LIST, BASIS_TV, (BASIS_TV, BASIS_TOL)),
    ConfigItem("CFG_LIMIT_OK", 22, KIND_NUMBER, 10, (), 0, 100),
    ConfigItem("CFG_LIMIT_NG", 23, KIND_NUMBER, 30, (), 0, 100),
    ConfigItem("CFG_NDC_MIN", 24, KIND_INT, 5, (), 1, 100),
    ConfigItem("CFG_SPREAD", 25, KIND_LIST, 6, (6, 5.15)),
    ConfigItem("CFG_ALPHA", 26, KIND_NUMBER, 0.25, (), 0, 1),
    ConfigItem("CFG_INTERVAL_M", 27, KIND_INT, 12, (), 1, 120),
    ConfigItem("CFG_LEDGER_URL", 28, KIND_TEXT),
)
CONFIG = {item.key: item for item in CONFIG_ITEMS}
STUDY_DATE_MIN_YEAR, STUDY_DATE_MAX_YEAR = 2000, 2100  # 仏暦や数の日付を止める

# --- Input（AIAG の記録表。列 B〜K が部品 1〜10、A 列がラベル、L 列が行の集計）---
PART_COLUMNS = tuple("BCDEFGHIJK")
INPUT_LABEL_COLUMN = "A"
INPUT_TOTAL_COLUMN = "L"
BLOCK_HEIGHT = 5  # 回 3 行・平均・範囲


def input_trial_row(appraiser: int, trial: int) -> int:
    """測定者 0..2・回 0..2 の入力の行。"""
    return FIRST_ROW + BLOCK_HEIGHT * appraiser + trial


def input_mean_row(appraiser: int) -> int:
    return FIRST_ROW + BLOCK_HEIGHT * appraiser + MAX_TRIALS


def input_range_row(appraiser: int) -> int:
    return input_mean_row(appraiser) + 1


INPUT_PART_MEAN_ROW = FIRST_ROW + BLOCK_HEIGHT * MAX_APPRAISERS  # 19
INPUT_RP_ROW = INPUT_PART_MEAN_ROW + 1  # 20（値は B 列）
INPUT_RANGES = {
    f"IN_{name}": f"{PART_COLUMNS[0]}{input_trial_row(i, 0)}:"
    f"{PART_COLUMNS[-1]}{input_trial_row(i, MAX_TRIALS - 1)}"
    for i, name in enumerate(APPRAISERS)
}

# --- AR（平均・範囲法の計算）---
# 行 4〜12: 使うセルだけを写した表（測定者 i・回 t → 4 + 3i + t）。使わないセルは空文字。
# 行 13〜18: 測定者ごとの部品の平均と範囲（平均 13 + 2i、範囲 14 + 2i）。行 19: 部品の平均。
# L 列: 測定者の平均（平均の行）・測定者の R̄（範囲の行）・総平均（行 19）。
AR_TOTAL_COLUMN = "L"


def ar_used_row(appraiser: int, trial: int) -> int:
    return FIRST_ROW + MAX_TRIALS * appraiser + trial


def ar_mean_row(appraiser: int) -> int:
    return FIRST_ROW + MAX_TRIALS * MAX_APPRAISERS + 2 * appraiser  # 13・15・17


def ar_range_row(appraiser: int) -> int:
    return ar_mean_row(appraiser) + 1  # 14・16・18


AR_PART_MEAN_ROW = ar_range_row(MAX_APPRAISERS - 1) + 1  # 19
AR_USED_RANGE = (
    f"{PART_COLUMNS[0]}{ar_used_row(0, 0)}:"
    f"{PART_COLUMNS[-1]}{ar_used_row(MAX_APPRAISERS - 1, MAX_TRIALS - 1)}"
)
AR_FIRST_SUMMARY_ROW = AR_PART_MEAN_ROW + 2  # 21
AR_SUMMARY = (
    "AR_VALID",
    "AR_NEEDED",
    "AR_COUNT",
    "AR_MISSING",
    "CALC_READY",
    "AR_SCALE",
    "CALC_TOLERANCE",
    "AR_RBARBAR",
    "AR_XDIFF",
    "AR_RP",
    "AR_D4",
    "AR_K1",
    "AR_K2",
    "AR_K3",
    "AR_A2",
    "AR_UCL_R",
    "AR_R_OUT",
    "AR_XBAR_UCL",
    "AR_XBAR_LCL",
    "AR_EV",
    "AR_AV_INNER",
    "AR_AV",
    "AR_GRR",
    "AR_PV",
    "AR_TV",
    "AR_ZERO",
    "AR_EV_PCT",
    "AR_AV_PCT",
    "AR_GRR_PCT",
    "AR_PV_PCT",
    "AR_NDC",
    "AR_GRR_TOL_PCT",
)
AR_VALUE_COLUMN = "B"
AR_NAME_COLUMN = "C"
# 図の線（行 55〜58。部品の列 B〜K。図 2・3 のデータ。P1b）
AR_LINES = ("UCL_R", "XBARBAR", "XBAR_UCL", "XBAR_LCL")
AR_CHART_HEADER_ROW = AR_FIRST_SUMMARY_ROW + len(AR_SUMMARY) + 1  # 54


def ar_line_row(key: str) -> int:
    return AR_CHART_HEADER_ROW + 1 + AR_LINES.index(key)


# --- ANOVA（行 4〜6: 測定者 i・部品 j の回の平方和、L 列が測定者の和）---
ANOVA_TOTAL_COLUMN = "L"


def anova_within_row(appraiser: int) -> int:
    return FIRST_ROW + appraiser


ANOVA_FIRST_SUMMARY_ROW = anova_within_row(MAX_APPRAISERS - 1) + 2  # 8
ANOVA_SUMMARY = (
    "AN_SS_P",
    "AN_SS_A",
    "AN_SS_T",
    "AN_SS_E",
    "AN_SS_AP",
    "AN_DF_P",
    "AN_DF_A",
    "AN_DF_AP",
    "AN_DF_E",
    "AN_DF_T",
    "AN_MS_P",
    "AN_MS_A",
    "AN_MS_AP",
    "AN_MS_E",
    "AN_EPS",
    "AN_MSE_ZERO",
    "AN_F",
    "AN_P",
    "AN_POOLED",
    "AN_MS_POOL",
    "AN_VAR_E",
    "AN_VAR_A",
    "AN_VAR_AP",
    "AN_VAR_P",
    "AN_EV",
    "AN_AV",
    "AN_INT",
    "AN_GRR",
    "AN_PV",
    "AN_TV",
    "AN_ZERO",
    "AN_EV_PCT",
    "AN_AV_PCT",
    "AN_INT_PCT",
    "AN_GRR_PCT",
    "AN_PV_PCT",
    "AN_CONTRIB_EV",
    "AN_CONTRIB_AV",
    "AN_CONTRIB_INT",
    "AN_CONTRIB_GRR",
    "AN_CONTRIB_PV",
    "AN_NDC",
    "AN_GRR_TOL_PCT",
)
ANOVA_VALUE_COLUMN = "B"
ANOVA_NAME_COLUMN = "C"

# --- Report（判定と、転記で読む値。名前が契約で、番地は見た目の都合で動かしてよい）---
# 値は隠す列 Z（Y 列に名前）。見える報告（行 1〜66）は Z の名前を引く（P1b）。
REPORT_VALUE_COLUMN = "Z"
REPORT_NAME_COLUMN = "Y"
REPORT_FIRST_ROW = 5
REPORT_VALUES = (
    "R_VERDICT",
    "R_REASON",
    "R_MISSING",
    "R_METRIC",
    "R_GRR_PCT",
    "R_GRR_TOL_PCT",
    "R_NDC",
    "R_EV_PCT",
    "R_AV_PCT",
    "R_PV_PCT",
    "R_GRR_PCT_AR",
    "R_GRR_PCT_ANOVA",
    "R_R_OUT",
    "R_DUE_DATE",
    "R_SPEC_WARNING",
    "R_RESOLUTION_NOTE",
    "R_ZERO",
)

# Report の見える報告（P1b。A4 横 1 ページ）。成分の表は図 1 のデータ（図は P2 の後直しが作る）。
REPORT_LAST_COLUMN = "L"
REPORT_VERDICT_CELL = "B10"
REPORT_REASON_CELL = "D10"
REPORT_COMPONENTS = ("EV", "AV", "INT", "GRR", "PV")
REPORT_COMPONENT_FIRST_ROW = 15
REPORT_COMPONENT_COLUMNS = {
    "ar_pct": "B",
    "anova_pct": "C",
    "contrib": "D",
    "pct": "E",
    "tol_pct": "F",
}
# 成分の表の下の行（ndc・%GRR 公差・交互作用の F・p・プール）
REPORT_EXTRA_ROWS = {
    key: REPORT_COMPONENT_FIRST_ROW + len(REPORT_COMPONENTS) + offset
    for offset, key in enumerate(("ndc", "grr_tol", "f", "p", "pooled"))
}
REPORT_NOTE_ROWS = (27, 28, 29)
# 図の左上（題はその 1 つ上のセルの式。xbar ADR-025）。図の大きさは P2 が決める。
REPORT_CHART_ANCHORS = {
    "components": "A33",
    "range": "G33",
    "mean": "A51",
    "interaction": "G51",
}
REPORT_PRINT_AREA = "A1:L68"

# --- Coef（係数表。行 4〜12 が m = 2〜10）---
COEF_FIRST_ROW = 4
COEF_M_VALUES = tuple(range(2, 11))
COEF_COLUMNS = {
    "COEF_M": "A",
    "COEF_K1": "B",
    "COEF_K2": "C",
    "COEF_K3": "D",
    "COEF_D4": "E",
    "COEF_A2": "F",
}


# --- lang（言語の文の表。A キー・B ja・C en・D th・E 選んだ言語の文。G 言語のキー・H 言語の番号）---
LANG_FIRST_ROW = 2
LANG_CODE_RANGE = "G2:G4"
LANG_INDEX_NAME = "LANG_INDEX"
LANG_INDEX_CELL = "H2"


def _summary_cells(
    names: tuple[str, ...], column: str, first_row: int
) -> dict[str, str]:
    return {name: f"{column}{row}" for row, name in enumerate(names, start=first_row)}


AR_CELLS = _summary_cells(AR_SUMMARY, AR_VALUE_COLUMN, AR_FIRST_SUMMARY_ROW)
ANOVA_CELLS = _summary_cells(ANOVA_SUMMARY, ANOVA_VALUE_COLUMN, ANOVA_FIRST_SUMMARY_ROW)
REPORT_CELLS = _summary_cells(REPORT_VALUES, REPORT_VALUE_COLUMN, REPORT_FIRST_ROW)
AR_XBARBAR_CELL = f"{AR_TOTAL_COLUMN}{AR_PART_MEAN_ROW}"


def study_names() -> dict[str, str]:
    """調査ファイルの名前付き範囲（名前 → `Sheet!$X$n`）。"""
    names = {item.key: absolute(SHEET_CONFIG, item.cell) for item in CONFIG_ITEMS}
    names[LANG_INDEX_NAME] = absolute(SHEET_LANGUAGE, LANG_INDEX_CELL)
    names.update({key: absolute(SHEET_INPUT, rng) for key, rng in INPUT_RANGES.items()})
    names.update({key: absolute(SHEET_AR, cell) for key, cell in AR_CELLS.items()})
    names["AR_XBARBAR"] = absolute(SHEET_AR, AR_XBARBAR_CELL)
    names.update(
        {key: absolute(SHEET_ANOVA, cell) for key, cell in ANOVA_CELLS.items()}
    )
    names.update(
        {key: absolute(SHEET_REPORT, cell) for key, cell in REPORT_CELLS.items()}
    )
    last = COEF_FIRST_ROW + len(COEF_M_VALUES) - 1
    names.update(
        {
            key: absolute(SHEET_COEF, f"{col}{COEF_FIRST_ROW}:{col}{last}")
            for key, col in COEF_COLUMNS.items()
        }
    )
    return names


# --- 台帳（spec §5.2 の 27 列。GAS はこの順で書く）---
LEDGER_COLUMNS = (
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
)
LEDGER_HEADER_ROW = 1
LEDGER_FIRST_ROW = 2
LEDGER_MAX_ROWS = 1000  # Latest の式が見る行数（R-23）
LEDGER_LAST_ROW = LEDGER_FIRST_ROW + LEDGER_MAX_ROWS - 1
LEDGER_LANGUAGE_NAME = "LG_LANG"
LEDGER_LANGUAGE_CELL = "B4"  # 台帳の Config の言語のセル


def ledger_column(key: str) -> str:
    """台帳の列のキー → 列の英字（A〜AA）。"""
    index = LEDGER_COLUMNS.index(key) + 1
    letters = ""
    while index:
        index, rest = divmod(index - 1, 26)
        letters = chr(65 + rest) + letters
    return letters


# Latest: 3 行目が見出し、4 行目から計測器ごとの最新の行（1 つの式で出す）。
# 隠す列 LATEST_FLAG_COLUMN の行 k は、台帳の行 k が「その計測器の最新」なら 1。
LATEST_COLUMNS = (
    "gauge_id",
    "gauge_name",
    "study_date",
    "verdict",
    "grr_pct",
    "ndc",
    "due_date",
    "study_url",
)
LATEST_FIRST_ROW = 4
LATEST_FLAG_COLUMN = "L"
LATEST_OVERFLOW_NAME = "LATEST_OVERFLOW"
LATEST_OVERFLOW_CELL = (
    "J2"  # R-23: 台帳の 1,000 行を超えた行の数（P1b が警告の文に使う）
)
LATEST_COUNT_LAST_ROW = 100000  # あふれの数を数える範囲の終わり
LATEST_WARNING_CELL = "E2"  # R-23 の警告の文（J2 が 0 より大きいとき）
LATEST_LAST_ROW = LATEST_FIRST_ROW + LEDGER_MAX_ROWS - 1  # 書式を当てる終わり


def ledger_names() -> dict[str, str]:
    return {
        LEDGER_LANGUAGE_NAME: absolute(SHEET_CONFIG, LEDGER_LANGUAGE_CELL),
        LATEST_OVERFLOW_NAME: absolute(SHEET_LATEST, LATEST_OVERFLOW_CELL),
        LANG_INDEX_NAME: absolute(SHEET_LANGUAGE, LANG_INDEX_CELL),
    }
