"""GRR の数式の文字列（Google スプレッドシートの書き方。spec §5.3・§5.4・§5.2 の Latest）。

返すのは `{シート名: {番地: 数式}}`。どの式も先頭に `=` を付ける。
計算はすべてシートの数式で行う（GAS は計算しない）。書き方の約束:

- 入力の参照は AR シートの「使うセルの表」（使わない・数でないセルは空文字）を経由する。
  空のセルを直に `IF` で返すと 0 になる（Excel の書き方）ので、`ISNUMBER` で確かめてから返す。
- 集計（`AVERAGE`・`MAX`・`MIN`・`COUNT`・`DEVSQ`・`SUM`）は空文字を数えない。
  空文字は算術に入れると Google では 0 になるので、算術の前は必ず `CALC_READY` の `IF` で止める。
- `IFERROR` は使わない（誤りを正常な値に見せる。xbar-r-gas の LEARNINGS）。
- 「= 0」は R-20 の幅で読む（`spec.ZERO_RATIO`）。
"""

from __future__ import annotations

from . import i18n, spec

READY = "CALC_READY"


def _gate(body: str) -> str:
    """入力がそろうまで空文字（算術を空文字に触れさせない）。"""
    return f'=IF({READY},{body},"")'


def _lookup(table: str, by: str) -> str:
    return f"INDEX({table},MATCH({by},COEF_M,0))"


# --- AR シート ---


def _ar_used(appraiser: int, trial: int, column: str) -> str:
    part = spec.PART_COLUMNS.index(column) + 1
    source = f"{spec.SHEET_INPUT}!{column}{spec.input_trial_row(appraiser, trial)}"
    return (
        f"=IF(AND({appraiser + 1}<=CFG_APPRAISERS,{trial + 1}<=CFG_TRIALS,"
        f'{part}<=CFG_PARTS,ISNUMBER({source})),{source},"")'
    )


def _if_any(rng: str, body: str) -> str:
    return f'=IF(COUNT({rng})=0,"",{body})'


def _ar_grid() -> dict[str, str]:
    cells: dict[str, str] = {}
    for i in range(spec.MAX_APPRAISERS):
        first, last = spec.ar_used_row(i, 0), spec.ar_used_row(i, spec.MAX_TRIALS - 1)
        mean_row, range_row = spec.ar_mean_row(i), spec.ar_range_row(i)
        for t in range(spec.MAX_TRIALS):
            for col in spec.PART_COLUMNS:
                cells[f"{col}{spec.ar_used_row(i, t)}"] = _ar_used(i, t, col)
        for col in spec.PART_COLUMNS:
            rng = f"{col}{first}:{col}{last}"
            cells[f"{col}{mean_row}"] = _if_any(rng, f"AVERAGE({rng})")
            cells[f"{col}{range_row}"] = _if_any(rng, f"MAX({rng})-MIN({rng})")
        total = spec.AR_TOTAL_COLUMN
        block = f"{spec.PART_COLUMNS[0]}{first}:{spec.PART_COLUMNS[-1]}{last}"
        ranges = _part_span(range_row)
        cells[f"{total}{mean_row}"] = _if_any(block, f"AVERAGE({block})")
        cells[f"{total}{range_row}"] = _if_any(ranges, f"AVERAGE({ranges})")
    used = spec.AR_USED_RANGE
    first_row, last_row = (
        spec.ar_used_row(0, 0),
        spec.ar_used_row(spec.MAX_APPRAISERS - 1, spec.MAX_TRIALS - 1),
    )
    for col in spec.PART_COLUMNS:
        rng = f"{col}{first_row}:{col}{last_row}"
        cells[f"{col}{spec.AR_PART_MEAN_ROW}"] = _if_any(rng, f"AVERAGE({rng})")
    cells[spec.AR_XBARBAR_CELL] = _if_any(used, f"AVERAGE({used})")
    return cells


def _appraiser_cells(row_of) -> str:
    return ",".join(
        f"{spec.AR_TOTAL_COLUMN}{row_of(i)}" for i in range(spec.MAX_APPRAISERS)
    )


def _part_span(row: int) -> str:
    """部品の列（先頭〜末尾）にまたがる 1 行ぶんの範囲。"""
    return f"{spec.PART_COLUMNS[0]}{row}:{spec.PART_COLUMNS[-1]}{row}"


def _range_row(i: int) -> str:
    return _part_span(spec.ar_range_row(i))


def _ar_summary() -> dict[str, str]:
    z = spec.ZERO_RATIO
    used = spec.AR_USED_RANGE
    part_means = _part_span(spec.AR_PART_MEAN_ROW)
    means = _appraiser_cells(spec.ar_mean_row)
    rbars = _appraiser_cells(spec.ar_range_row)
    r_out = "+".join(
        f"SUMPRODUCT(ISNUMBER({_range_row(i)})*({_range_row(i)}>AR_UCL_R))"
        for i in range(spec.MAX_APPRAISERS)
    )
    bounds = (
        f"CFG_APPRAISERS=INT(CFG_APPRAISERS),CFG_PARTS=INT(CFG_PARTS),CFG_TRIALS=INT(CFG_TRIALS),"
        f"CFG_APPRAISERS>={spec.MIN_APPRAISERS},CFG_APPRAISERS<={spec.MAX_APPRAISERS},"
        f"CFG_PARTS>={spec.MIN_PARTS},CFG_PARTS<={spec.MAX_PARTS},"
        f"CFG_TRIALS>={spec.MIN_TRIALS},CFG_TRIALS<={spec.MAX_TRIALS}"
    )

    def pct(name: str) -> str:
        return _gate(f'IF(AR_ZERO,"",100*{name}/AR_TV)')

    by_name = {
        "AR_VALID": f"=IF(AND(ISNUMBER(CFG_APPRAISERS),ISNUMBER(CFG_PARTS),ISNUMBER(CFG_TRIALS)),AND({bounds}),FALSE)",
        "AR_NEEDED": "=IF(AR_VALID,CFG_APPRAISERS*CFG_PARTS*CFG_TRIALS,0)",
        "AR_COUNT": f"=COUNT({used})",
        "AR_MISSING": '=IF(AR_VALID,AR_NEEDED-AR_COUNT,"")',
        "CALC_READY": "=IF(AR_VALID,AR_MISSING=0,FALSE)",
        "AR_SCALE": _gate(f"MAX(ABS(MAX({used})),ABS(MIN({used})))"),
        "CALC_TOLERANCE": '=IF(AND(ISNUMBER(CFG_LSL),ISNUMBER(CFG_USL)),IF(CFG_USL>CFG_LSL,CFG_USL-CFG_LSL,""),"")',
        "AR_RBARBAR": _gate(f"AVERAGE({rbars})"),
        "AR_XDIFF": _gate(f"MAX({means})-MIN({means})"),
        "AR_RP": _gate(f"MAX({part_means})-MIN({part_means})"),
        "AR_D4": _gate(_lookup("COEF_D4", "CFG_TRIALS")),
        "AR_K1": _gate(_lookup("COEF_K1", "CFG_TRIALS")),
        "AR_K2": _gate(_lookup("COEF_K2", "CFG_APPRAISERS")),
        "AR_K3": _gate(_lookup("COEF_K3", "CFG_PARTS")),
        "AR_A2": _gate(_lookup("COEF_A2", "CFG_TRIALS")),
        "AR_UCL_R": _gate("AR_D4*AR_RBARBAR"),
        "AR_R_OUT": _gate(r_out),
        "AR_XBAR_UCL": _gate("AR_XBARBAR+AR_A2*AR_RBARBAR"),
        "AR_XBAR_LCL": _gate("AR_XBARBAR-AR_A2*AR_RBARBAR"),
        "AR_EV": _gate("AR_RBARBAR*AR_K1"),
        "AR_AV_INNER": _gate("(AR_XDIFF*AR_K2)^2-AR_EV^2/(CFG_PARTS*CFG_TRIALS)"),
        "AR_AV": _gate("IF(AR_AV_INNER<0,0,SQRT(AR_AV_INNER))"),
        "AR_GRR": _gate("SQRT(AR_EV^2+AR_AV^2)"),
        "AR_PV": _gate("AR_RP*AR_K3"),
        "AR_TV": _gate("SQRT(AR_GRR^2+AR_PV^2)"),
        "AR_ZERO": _gate(f"OR(AR_GRR<={z}*AR_SCALE,AR_TV<={z}*AR_SCALE)"),
        "AR_EV_PCT": pct("AR_EV"),
        "AR_AV_PCT": pct("AR_AV"),
        "AR_GRR_PCT": pct("AR_GRR"),
        "AR_PV_PCT": pct("AR_PV"),
        "AR_NDC": _gate(f'IF(AR_ZERO,"",ROUNDDOWN({spec.NDC_FACTOR}*AR_PV/AR_GRR,0))'),
        "AR_GRR_TOL_PCT": _gate(
            'IF(OR(AR_ZERO,CALC_TOLERANCE=""),"",100*CFG_SPREAD*AR_GRR/CALC_TOLERANCE)'
        ),
    }
    assert tuple(by_name) == spec.AR_SUMMARY
    return {spec.AR_CELLS[name]: formula for name, formula in by_name.items()}


# --- ANOVA シート ---


def _anova_within() -> dict[str, str]:
    cells: dict[str, str] = {}
    for i in range(spec.MAX_APPRAISERS):
        row = spec.anova_within_row(i)
        first, last = spec.ar_used_row(i, 0), spec.ar_used_row(i, spec.MAX_TRIALS - 1)
        for col in spec.PART_COLUMNS:
            rng = f"{spec.SHEET_AR}!{col}{first}:{col}{last}"
            cells[f"{col}{row}"] = _if_any(rng, f"DEVSQ({rng})")
        cells[f"{spec.ANOVA_TOTAL_COLUMN}{row}"] = f"=SUM({_part_span(row)})"
    return cells


def _anova_summary() -> dict[str, str]:
    z = spec.ZERO_RATIO
    ar = spec.SHEET_AR
    part_means = f"{ar}!{_part_span(spec.AR_PART_MEAN_ROW)}"
    means = ",".join(
        f"{ar}!{spec.AR_TOTAL_COLUMN}{spec.ar_mean_row(i)}"
        for i in range(spec.MAX_APPRAISERS)
    )
    within = (
        f"{spec.ANOVA_TOTAL_COLUMN}{spec.anova_within_row(0)}:"
        f"{spec.ANOVA_TOTAL_COLUMN}{spec.anova_within_row(spec.MAX_APPRAISERS - 1)}"
    )
    pooled = "IF(AN_POOLED,{p},{s})"

    def pct(name: str) -> str:
        return _gate(f'IF(AN_ZERO,"",100*{name}/AN_TV)')

    def contrib(name: str) -> str:
        return _gate(f'IF(AN_ZERO,"",100*{name}^2/AN_TV^2)')

    by_name = {
        "AN_SS_P": _gate(f"CFG_APPRAISERS*CFG_TRIALS*DEVSQ({part_means})"),
        "AN_SS_A": _gate(f"CFG_PARTS*CFG_TRIALS*DEVSQ({means})"),
        "AN_SS_T": _gate(f"DEVSQ({ar}!{spec.AR_USED_RANGE})"),
        "AN_SS_E": _gate(f"SUM({within})"),
        "AN_SS_AP": _gate("AN_SS_T-AN_SS_P-AN_SS_A-AN_SS_E"),
        "AN_DF_P": _gate("CFG_PARTS-1"),
        "AN_DF_A": _gate("CFG_APPRAISERS-1"),
        "AN_DF_AP": _gate("(CFG_PARTS-1)*(CFG_APPRAISERS-1)"),
        "AN_DF_E": _gate("CFG_PARTS*CFG_APPRAISERS*(CFG_TRIALS-1)"),
        "AN_DF_T": _gate("CFG_PARTS*CFG_APPRAISERS*CFG_TRIALS-1"),
        "AN_MS_P": _gate("AN_SS_P/AN_DF_P"),
        "AN_MS_A": _gate("AN_SS_A/AN_DF_A"),
        "AN_MS_AP": _gate("AN_SS_AP/AN_DF_AP"),
        "AN_MS_E": _gate("AN_SS_E/AN_DF_E"),
        "AN_EPS": _gate(f"{z}*AR_SCALE"),
        "AN_MSE_ZERO": _gate("AN_MS_E<=AN_EPS^2"),
        "AN_F": _gate('IF(AN_MSE_ZERO,"",AN_MS_AP/AN_MS_E)'),
        "AN_P": _gate('IF(AN_MSE_ZERO,"",FDIST(MAX(0,AN_F),AN_DF_AP,AN_DF_E))'),
        "AN_POOLED": _gate("IF(AN_MSE_ZERO,AN_MS_AP<=AN_EPS^2,AN_P>=CFG_ALPHA)"),
        "AN_MS_POOL": _gate("(AN_SS_AP+AN_SS_E)/(AN_DF_AP+AN_DF_E)"),
        "AN_VAR_E": _gate("MAX(0," + pooled.format(p="AN_MS_POOL", s="AN_MS_E") + ")"),
        "AN_VAR_A": _gate(
            "MAX(0,"
            + pooled.format(p="AN_MS_A-AN_MS_POOL", s="AN_MS_A-AN_MS_AP")
            + "/(CFG_PARTS*CFG_TRIALS))"
        ),
        "AN_VAR_AP": _gate("IF(AN_POOLED,0,MAX(0,(AN_MS_AP-AN_MS_E)/CFG_TRIALS))"),
        "AN_VAR_P": _gate(
            "MAX(0,"
            + pooled.format(p="AN_MS_P-AN_MS_POOL", s="AN_MS_P-AN_MS_AP")
            + "/(CFG_APPRAISERS*CFG_TRIALS))"
        ),
        "AN_EV": _gate("SQRT(AN_VAR_E)"),
        "AN_AV": _gate("SQRT(AN_VAR_A)"),
        "AN_INT": _gate("SQRT(AN_VAR_AP)"),
        "AN_GRR": _gate("SQRT(AN_VAR_E+AN_VAR_A+AN_VAR_AP)"),
        "AN_PV": _gate("SQRT(AN_VAR_P)"),
        "AN_TV": _gate("SQRT(AN_GRR^2+AN_PV^2)"),
        "AN_ZERO": _gate(f"OR(AN_GRR<={z}*AR_SCALE,AN_TV<={z}*AR_SCALE)"),
        "AN_EV_PCT": pct("AN_EV"),
        "AN_AV_PCT": pct("AN_AV"),
        "AN_INT_PCT": pct("AN_INT"),
        "AN_GRR_PCT": pct("AN_GRR"),
        "AN_PV_PCT": pct("AN_PV"),
        "AN_CONTRIB_EV": contrib("AN_EV"),
        "AN_CONTRIB_AV": contrib("AN_AV"),
        "AN_CONTRIB_INT": contrib("AN_INT"),
        "AN_CONTRIB_GRR": contrib("AN_GRR"),
        "AN_CONTRIB_PV": contrib("AN_PV"),
        "AN_NDC": _gate(f'IF(AN_ZERO,"",ROUNDDOWN({spec.NDC_FACTOR}*AN_PV/AN_GRR,0))'),
        "AN_GRR_TOL_PCT": _gate(
            'IF(OR(AN_ZERO,CALC_TOLERANCE=""),"",100*CFG_SPREAD*AN_GRR/CALC_TOLERANCE)'
        ),
    }
    assert tuple(by_name) == spec.ANOVA_SUMMARY
    return {spec.ANOVA_CELLS[name]: formula for name, formula in by_name.items()}


# --- Report（判定。spec §5.4 の 1〜6）---


def _setting_ok(item: spec.ConfigItem) -> str:
    """1 つの設定が、リストの値（文字は大文字小文字まで同じ）か、範囲内の数であること。"""
    key = item.key
    if item.choices:
        same = (
            f'EXACT({key},"{c}")' if isinstance(c, str) else f"{key}={c}"
            for c in item.choices
        )
        if isinstance(item.choices[0], str):
            return f"OR({','.join(same)})"
        return f"AND(ISNUMBER({key}),OR({','.join(same)}))"
    parts = [f"ISNUMBER({key})"]
    if item.kind == spec.KIND_INT:
        parts.append(f"{key}=INT({key})")
    if item.minimum is not None:
        parts.append(f"{key}>={item.minimum}")
    if item.maximum is not None:
        parts.append(f"{key}<={item.maximum}")
    return f"AND({','.join(parts)})"


def _settings_ok() -> str:
    """R-24: a・n・r が範囲内で、判定に使う設定がリストの値か範囲内の数で、OK の線 ≤ NG の線。"""
    each = ",".join(_setting_ok(spec.CONFIG[key]) for key in spec.JUDGE_SETTINGS)
    return f"AND(AR_VALID,{each},CFG_LIMIT_OK<=CFG_LIMIT_NG)"


def _report() -> dict[str, str]:
    def chosen(ar: str, anova: str) -> str:
        return f'=IF(CFG_METHOD="{spec.METHOD_AR}",{ar},{anova})'

    by_name = {
        "R_VERDICT": (
            f'=IF(R_REASON<>"","{spec.VERDICT_NA}",'
            f'IF(R_METRIC<=CFG_LIMIT_OK,IF(R_NDC<CFG_NDC_MIN,"{spec.VERDICT_COND}","{spec.VERDICT_PASS}"),'
            f'IF(R_METRIC<=CFG_LIMIT_NG,"{spec.VERDICT_COND}","{spec.VERDICT_FAIL}")))'
        ),
        "R_REASON": (
            f'=IF(NOT({_settings_ok()}),"{spec.REASON_CONFIG}",'
            f'IF(NOT({READY}),"{spec.REASON_INCOMPLETE}",IF(R_ZERO,"{spec.REASON_ZERO}",'
            f'IF(AND(CFG_BASIS="{spec.BASIS_TOL}",CALC_TOLERANCE=""),"{spec.REASON_NO_TOL}",""))))'
        ),
        "R_MISSING": "=AR_MISSING",
        "R_METRIC": f'=IF(CFG_BASIS="{spec.BASIS_TOL}",R_GRR_TOL_PCT,R_GRR_PCT)',
        "R_GRR_PCT": chosen("AR_GRR_PCT", "AN_GRR_PCT"),
        "R_GRR_TOL_PCT": chosen("AR_GRR_TOL_PCT", "AN_GRR_TOL_PCT"),
        "R_NDC": chosen("AR_NDC", "AN_NDC"),
        "R_EV_PCT": chosen("AR_EV_PCT", "AN_EV_PCT"),
        "R_AV_PCT": chosen("AR_AV_PCT", "AN_AV_PCT"),
        "R_PV_PCT": chosen("AR_PV_PCT", "AN_PV_PCT"),
        "R_GRR_PCT_AR": "=AR_GRR_PCT",
        "R_GRR_PCT_ANOVA": "=AN_GRR_PCT",
        "R_R_OUT": "=AR_R_OUT",
        "R_DUE_DATE": (
            "=IF(AND(ISNUMBER(CFG_STUDY_DATE),ISNUMBER(CFG_INTERVAL_M)),"
            'EDATE(CFG_STUDY_DATE,CFG_INTERVAL_M),"")'
        ),
        "R_SPEC_WARNING": "=IF(AND(ISNUMBER(CFG_LSL),ISNUMBER(CFG_USL)),CFG_USL<=CFG_LSL,FALSE)",
        "R_RESOLUTION_NOTE": "=IF(AND(ISNUMBER(CFG_RESOLUTION),ISNUMBER(CALC_TOLERANCE)),CFG_RESOLUTION>CALC_TOLERANCE/10,FALSE)",
        "R_ZERO": _gate(f'IF(CFG_METHOD="{spec.METHOD_AR}",AR_ZERO,AN_ZERO)'),
    }
    assert tuple(by_name) == spec.REPORT_VALUES
    return {spec.REPORT_CELLS[name]: formula for name, formula in by_name.items()}


# --- Input の計算の行（AR の値を見せるだけ）---


def _input_display() -> dict[str, str]:
    cells: dict[str, str] = {}
    for i in range(spec.MAX_APPRAISERS):
        for src_row, dst_row in (
            (spec.ar_mean_row(i), spec.input_mean_row(i)),
            (spec.ar_range_row(i), spec.input_range_row(i)),
        ):
            for col in (*spec.PART_COLUMNS, spec.AR_TOTAL_COLUMN):
                cells[f"{col}{dst_row}"] = f"={spec.SHEET_AR}!{col}{src_row}"
    for col in (*spec.PART_COLUMNS, spec.AR_TOTAL_COLUMN):
        cells[f"{col}{spec.INPUT_PART_MEAN_ROW}"] = (
            f"={spec.SHEET_AR}!{col}{spec.AR_PART_MEAN_ROW}"
        )
    cells[f"{spec.PART_COLUMNS[0]}{spec.INPUT_RP_ROW}"] = "=AR_RP"
    return cells


def study_formulas() -> dict[str, dict[str, str]]:
    """調査ファイルの数式（シート名 → 番地 → 数式）。"""
    return {
        spec.SHEET_INPUT: _input_display(),
        spec.SHEET_AR: {**_ar_grid(), **_ar_summary()},
        spec.SHEET_ANOVA: {**_anova_within(), **_anova_summary()},
        spec.SHEET_REPORT: _report(),
    }


# --- 台帳の Latest（計測器ごとの最新の行。spec §5.2）---


def _ledger_range(key: str) -> str:
    col = spec.ledger_column(key)
    return f"{spec.SHEET_LEDGER}!${col}${spec.LEDGER_FIRST_ROW}:${col}${spec.LEDGER_LAST_ROW}"


def _latest_flag(row: int) -> str:
    """台帳の行 `row` がその計測器の最新なら 1（新しい調査日、同じなら新しい転記の日時）。"""
    gid, date, at = (
        spec.ledger_column(k) for k in ("gauge_id", "study_date", "transferred_at")
    )
    ledger = spec.SHEET_LEDGER
    newer = (
        f"SUMPRODUCT(EXACT({_ledger_range('gauge_id')},{ledger}!{gid}{row})*"
        f"(({_ledger_range('study_date')}>{ledger}!{date}{row})+"
        f"({_ledger_range('study_date')}={ledger}!{date}{row})*({_ledger_range('transferred_at')}>{ledger}!{at}{row})))"
    )
    return f'=IF({ledger}!{gid}{row}="",0,IF({newer}=0,1,0))'


def latest_flag_range() -> str:
    col = spec.LATEST_FLAG_COLUMN
    return f"${col}${spec.LEDGER_FIRST_ROW}:${col}${spec.LEDGER_LAST_ROW}"


def _latest_column(key: str) -> str:
    flags = latest_flag_range()
    body = (
        f"SORT(FILTER({_ledger_range(key)},{flags}=1),"
        f"FILTER({_ledger_range('gauge_id')},{flags}=1),TRUE,"
        f"FILTER({_ledger_range('transferred_at')},{flags}=1),TRUE)"
    )
    return f'=IF(SUM({flags})=0,"",ARRAYFORMULA({body}))'


def ledger_formulas() -> dict[str, dict[str, str]]:
    """台帳ファイルの数式。Latest の各列は 1 つの式で下へ広がる（行数を固定しない）。"""
    latest: dict[str, str] = {}
    for index, key in enumerate(spec.LATEST_COLUMNS):
        col = chr(ord("A") + index)
        latest[f"{col}{spec.LATEST_FIRST_ROW}"] = _latest_column(key)
    for row in range(spec.LEDGER_FIRST_ROW, spec.LEDGER_LAST_ROW + 1):
        latest[f"{spec.LATEST_FLAG_COLUMN}{row}"] = _latest_flag(row)
    gid = spec.ledger_column("gauge_id")
    count = f"Ledger!${gid}${spec.LEDGER_FIRST_ROW}:${gid}${spec.LATEST_COUNT_LAST_ROW}"
    latest[spec.LATEST_OVERFLOW_CELL] = (
        f"=MAX(0,COUNTA({count})-{spec.LEDGER_MAX_ROWS})"
    )
    return {spec.SHEET_LATEST: latest}


# --- 見える式（P1b）: ラベル・図の線・報告の見える所・言語の番号。計算の名前は増やさない ---
# 文はどれも `lang` を引く式（i18n.expression）。ここの式は値の照合（test_view_values）と
# 数式の golden が守る。文を返す式（SUBSTITUTE・INDEX(lang…)）の値は P2 が Google の上で読む。


def _say(key: str) -> str:
    return i18n.expression(key)


def _fill(template: str, **parts: str) -> str:
    """`{k}` のような差し込みを含む式の雛形に、式を入れる（`str.format` は波かっこと当たる）。"""
    for key, value in parts.items():
        template = template.replace(f"<{key}>", value)
    return template


def language_index(language_name: str) -> str:
    """`lang!H2`: 言語のキーの番号（1 ja・2 en・3 th。知らないキーなら 1）。"""
    codes = spec.absolute(spec.SHEET_LANGUAGE, spec.LANG_CODE_RANGE)
    match = f"MATCH({language_name},{codes},0)"
    return f"=IF(ISNA({match}),1,{match})"


def appraiser_label(appraiser: int, kind: str, trial: int = 0) -> str:
    """Input・AR・ANOVA の A 列のラベル。名前が空なら A・B・C を出す。

    kind: "trial"（回の行）・"mean"・"range"・"name"（名前だけ）。
    """
    letter = spec.APPRAISERS[appraiser]
    who = f'IF(CFG_NAME_{letter}="","{letter}",CFG_NAME_{letter})'
    head = f'={_say("input.appraiser")}&" "&{who}'
    if kind == "name":
        return head
    if kind == "trial":
        return f'{head}&" · "&{_say("input.trial")}&" {trial + 1}"'
    return f'{head}&" · "&{_say("input." + kind)}'


def _ar_lines() -> dict[str, str]:
    """AR の図の線（行 55〜58）。使う部品の列だけに値を置く（図 2・3 のデータ）。"""
    sources = {
        "UCL_R": "AR_UCL_R",
        "XBARBAR": "AR_XBARBAR",
        "XBAR_UCL": "AR_XBAR_UCL",
        "XBAR_LCL": "AR_XBAR_LCL",
    }
    cells: dict[str, str] = {}
    for key in spec.AR_LINES:
        row = spec.ar_line_row(key)
        for part, col in enumerate(spec.PART_COLUMNS, start=1):
            cells[f"{col}{row}"] = _gate(f'IF({part}<=CFG_PARTS,{sources[key]},"")')
    return cells


# 成分ごとの σ の名前（AR 法・ANOVA 法）。AR 法に交互作用は無い。
_SIGMA = {
    "EV": ("AR_EV", "AN_EV"),
    "AV": ("AR_AV", "AN_AV"),
    "INT": (None, "AN_INT"),
    "GRR": ("AR_GRR", "AN_GRR"),
    "PV": ("AR_PV", "AN_PV"),
}


def _chosen(ar: str | None, anova: str) -> str:
    return f'IF(CFG_METHOD="{spec.METHOD_AR}",{ar or chr(34) * 2},{anova})'


def _report_components() -> dict[str, str]:
    """Report の成分の表（行 15〜19）: AR %TV・ANOVA %TV・選んだ方式の %寄与・%TV・%公差。"""
    col = spec.REPORT_COMPONENT_COLUMNS
    cells: dict[str, str] = {}
    for offset, component in enumerate(spec.REPORT_COMPONENTS):
        row = spec.REPORT_COMPONENT_FIRST_ROW + offset
        ar, anova = _SIGMA[component]
        if ar:
            cells[f"{col['ar_pct']}{row}"] = f"={ar}_PCT"
        cells[f"{col['anova_pct']}{row}"] = f"={anova}_PCT"
        ar_contrib = f"100*{ar}^2/AR_TV^2" if ar else None
        cells[f"{col['contrib']}{row}"] = _gate(
            f'IF(R_ZERO,"",{_chosen(ar_contrib, f"AN_CONTRIB_{component}")})'
        )
        cells[f"{col['pct']}{row}"] = "=" + _chosen(
            f"{ar}_PCT" if ar else None, f"{anova}_PCT"
        )

        def tol(sigma: str) -> str:
            return f"100*CFG_SPREAD*{sigma}/CALC_TOLERANCE"

        cells[f"{col['tol_pct']}{row}"] = _gate(
            f'IF(OR(R_ZERO,CALC_TOLERANCE=""),"",'
            f"{_chosen(tol(ar) if ar else None, tol(anova))})"
        )
    last = spec.REPORT_COMPONENT_FIRST_ROW + len(spec.REPORT_COMPONENTS)
    cells[f"B{last}"] = "=AR_NDC"  # 行 20: ndc
    cells[f"C{last}"] = "=AN_NDC"
    cells[f"{col['pct']}{last}"] = "=R_NDC"
    cells[f"B{last + 1}"] = "=AR_GRR_TOL_PCT"  # 行 21: %GRR（公差）
    cells[f"C{last + 1}"] = "=AN_GRR_TOL_PCT"
    cells[f"C{last + 2}"] = "=AN_F"  # 行 22〜24: 交互作用の F・p・プール
    cells[f"C{last + 3}"] = "=AN_P"
    cells[f"C{last + 4}"] = _fill(
        '=IF(AN_POOLED="","",IF(AN_POOLED,<yes>,<no>))',
        yes=_say("report.yes"),
        no=_say("report.no"),
    )
    return cells


def _report_view() -> dict[str, str]:
    """Report の上の段（調査・判定・注意）と図の題。"""
    verdict = _fill(
        '=IF(R_VERDICT="<P>",<p>,IF(R_VERDICT="<C>",<c>,IF(R_VERDICT="<F>",<f>,<n>)))',
        P=spec.VERDICT_PASS,
        C=spec.VERDICT_COND,
        F=spec.VERDICT_FAIL,
        p=_say("verdict.PASS"),
        c=_say("verdict.COND"),
        f=_say("verdict.FAIL"),
        n=_say("verdict.NA"),
    )
    reason = _fill(
        '=IF(R_REASON="<CONFIG>",<config>,IF(R_REASON="<INCOMPLETE>",SUBSTITUTE(<incomplete>,"{k}",R_MISSING),'
        'IF(R_REASON="<ZERO>",<zero>,IF(R_REASON="<NO_TOL>",<no_tol>,'
        'IF(AND(R_VERDICT="<COND>",R_METRIC<=CFG_LIMIT_OK),<ndc>,"")))))',
        CONFIG=spec.REASON_CONFIG,
        INCOMPLETE=spec.REASON_INCOMPLETE,
        ZERO=spec.REASON_ZERO,
        NO_TOL=spec.REASON_NO_TOL,
        COND=spec.VERDICT_COND,
        config=_say("reason.CONFIG"),
        incomplete=_say("reason.INCOMPLETE"),
        zero=_say("reason.ZERO"),
        no_tol=_say("reason.NO_TOL"),
        ndc=_say("reason.NDC"),
    )
    cells = {
        "B5": "=CFG_GAUGE_ID",
        "C5": "=CFG_GAUGE_NAME",
        "H5": "=CFG_STUDY_DATE",
        "K5": "=CFG_PERFORMED_BY",
        "B6": "=CFG_CHAR",
        "E6": "=CFG_UNIT",
        "H6": "=CFG_LSL",
        "I6": "=CFG_USL",
        "K6": "=CALC_TOLERANCE",
        "B7": '=CFG_APPRAISERS&" × "&CFG_PARTS&" × "&CFG_TRIALS',
        "E7": "=CFG_METHOD",
        "H7": "=CFG_BASIS",
        "K7": "=R_DUE_DATE",
        spec.REPORT_VERDICT_CELL: verdict,
        spec.REPORT_REASON_CELL: reason,
        "B11": "=R_METRIC",
        "E11": "=R_NDC",
        "H11": '=CFG_LIMIT_OK&" / "&CFG_LIMIT_NG',
        "K11": "=CFG_NDC_MIN",
    }
    r_out, spec_row, resolution = spec.REPORT_NOTE_ROWS
    cells[f"A{r_out}"] = _fill(
        '=IF(N(R_R_OUT)>0,SUBSTITUTE(<text>,"{k}",R_R_OUT),"")',
        text=_say("note.r_out"),
    )
    cells[f"A{spec_row}"] = f'=IF(R_SPEC_WARNING,{_say("note.spec")},"")'
    cells[f"A{resolution}"] = f'=IF(R_RESOLUTION_NOTE,{_say("note.resolution")},"")'
    for key, anchor in spec.REPORT_CHART_ANCHORS.items():
        cells[chart_title_cell(anchor)] = i18n.cell(f"chart.{key}")
    return cells


def chart_title_cell(anchor: str) -> str:
    """図の題のセル（図の左上の 1 つ上）。"""
    letters = "".join(ch for ch in anchor if ch.isalpha())
    return f"{letters}{int(anchor[len(letters) :]) - 1}"


def study_view_formulas() -> dict[str, dict[str, str]]:
    """調査ファイルの見える式（ラベルを除く）。シート名 → 番地 → 数式。"""
    report = {**_report_view(), **_report_components()}
    return {
        spec.SHEET_AR: _ar_lines(),
        spec.SHEET_REPORT: report,
        spec.SHEET_LANGUAGE: {spec.LANG_INDEX_CELL: language_index("CFG_LANG")},
    }


def ledger_view_formulas() -> dict[str, dict[str, str]]:
    """台帳の見える式（Latest の R-23 の警告と、言語の番号）。"""
    warning = _fill(
        '=IF(LATEST_OVERFLOW>0,SUBSTITUTE(<text>,"{k}",LATEST_OVERFLOW),"")',
        text=_say("latest.overflow"),
    )
    return {
        spec.SHEET_LATEST: {spec.LATEST_WARNING_CELL: warning},
        spec.SHEET_LANGUAGE: {
            spec.LANG_INDEX_CELL: language_index(spec.LEDGER_LANGUAGE_NAME)
        },
    }


def input_rules() -> list[tuple[str, str, str]]:
    """Input の条件付き書式（範囲, 式, 書式の名前）。先に並べたものが勝つ。

    "over": 範囲 R が UCL_R を超えたセル（赤。spec §5.3）。
    "unused": a・r・n の外のセル（灰色。spec §5.2）。名前付き範囲を式で読む。
    """
    first, last = spec.PART_COLUMNS[0], spec.PART_COLUMNS[-1]
    total = spec.INPUT_TOTAL_COLUMN
    part_of = f"COLUMN()-{spec.PART_COLUMNS.index(first) + 1}"  # B → 1
    rules: list[tuple[str, str, str]] = []
    for i in range(spec.MAX_APPRAISERS):
        row = spec.input_range_row(i)
        rules.append(
            (
                f"{first}{row}:{last}{row}",
                f"AND(ISNUMBER({first}{row}),ISNUMBER(AR_UCL_R),{first}{row}>AR_UCL_R)",
                "over",
            )
        )
    for i in range(spec.MAX_APPRAISERS):
        top = spec.input_trial_row(i, 0)
        bottom = spec.input_trial_row(i, spec.MAX_TRIALS - 1)
        rules.append(
            (
                f"A{top}:{last}{bottom}",
                f"OR({i + 1}>CFG_APPRAISERS,ROW()-{top - 1}>CFG_TRIALS,"
                f"AND(COLUMN()>1,{part_of}>CFG_PARTS))",
                "unused",
            )
        )
        rules.append(
            (
                f"A{spec.input_mean_row(i)}:{total}{spec.input_range_row(i)}",
                f"OR({i + 1}>CFG_APPRAISERS,"
                f"AND(COLUMN()>1,COLUMN()<{len(spec.PART_COLUMNS) + 2},{part_of}>CFG_PARTS))",
                "unused",
            )
        )
    for row in (spec.ROW_HEADER, spec.INPUT_PART_MEAN_ROW):
        rules.append((f"{first}{row}:{last}{row}", f"{part_of}>CFG_PARTS", "unused"))
    return rules
