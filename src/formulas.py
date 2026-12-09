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

from . import spec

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
        ranges = f"{spec.PART_COLUMNS[0]}{range_row}:{spec.PART_COLUMNS[-1]}{range_row}"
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


def _range_row(i: int) -> str:
    row = spec.ar_range_row(i)
    return f"{spec.PART_COLUMNS[0]}{row}:{spec.PART_COLUMNS[-1]}{row}"


def _ar_summary() -> dict[str, str]:
    z = spec.ZERO_RATIO
    used = spec.AR_USED_RANGE
    part_means = f"{spec.PART_COLUMNS[0]}{spec.AR_PART_MEAN_ROW}:{spec.PART_COLUMNS[-1]}{spec.AR_PART_MEAN_ROW}"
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
        cells[f"{spec.ANOVA_TOTAL_COLUMN}{row}"] = (
            f"=SUM({spec.PART_COLUMNS[0]}{row}:{spec.PART_COLUMNS[-1]}{row})"
        )
    return cells


def _anova_summary() -> dict[str, str]:
    z = spec.ZERO_RATIO
    ar = spec.SHEET_AR
    part_means = f"{ar}!{spec.PART_COLUMNS[0]}{spec.AR_PART_MEAN_ROW}:{spec.PART_COLUMNS[-1]}{spec.AR_PART_MEAN_ROW}"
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
    count = f"Ledger!${spec.ledger_column('gauge_id')}${spec.LEDGER_FIRST_ROW}:${spec.ledger_column('gauge_id')}${spec.LATEST_COUNT_LAST_ROW}"
    latest[spec.LATEST_OVERFLOW_CELL] = (
        f"=MAX(0,COUNTA({count})-{spec.LEDGER_MAX_ROWS})"
    )
    return {spec.SHEET_LATEST: latest}
