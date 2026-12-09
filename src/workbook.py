"""openpyxl で GRR の調査ファイル（雛形。spec §5.2）を組む。

xbar-r-gas 3c686de の workbook の組み立て方を写して直した。統計値は Python で計算しない。
番地と名前は spec、数式は formulas、文は i18n（lang の式）、色と書式は styles だけを正とする。
図そのものは作らない（Report に図のデータの表と題のセルを置き、図は P2 の後直しが作る）。
この `.xlsx` は Google Drive の変換に渡す入れ物で、Excel で開くためのものではない。
"""

from __future__ import annotations

from datetime import date

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment
from openpyxl.worksheet.datavalidation import DataValidation

from . import coefficients, formulas, i18n, layout, spec, styles
from .layout import NF_COEF, NF_DATE, NF_GENERAL, NF_INT, NF_P, NF_PCT, NF_TEXT
from .localization import add_language_sheet, fit_header, fit_row

# --- Config ---
_KIND_FORMATS = {
    spec.KIND_TEXT: NF_TEXT,
    spec.KIND_INT: NF_INT,
    spec.KIND_DATE: NF_DATE,
    spec.KIND_NUMBER: NF_GENERAL,
    spec.KIND_LIST: NF_GENERAL,
}
_CONFIG_FORMATS = {
    "CFG_LIMIT_OK": NF_PCT,
    "CFG_LIMIT_NG": NF_PCT,
    "CFG_ALPHA": "0.00",
    "CFG_SPREAD": "0.00",
}
_EPOCH = date(1899, 12, 30)  # 表計算の日付の通し番号の起点


def _serial(year: int, month: int, day: int) -> int:
    return (date(year, month, day) - _EPOCH).days


def _number(value: float) -> str:
    return str(int(value)) if float(value).is_integer() else str(value)


def config_format(item: spec.ConfigItem) -> str:
    return _CONFIG_FORMATS.get(item.key, _KIND_FORMATS[item.kind])


def config_validation(item: spec.ConfigItem, language: str) -> DataValidation | None:
    """spec.CONFIG の範囲とリストから入力規則を作る（R-24 と同じ所から作る）。文字の項目は無し。"""
    if item.kind == spec.KIND_TEXT:
        return None
    say = i18n.text
    if item.choices:
        listed = ",".join(
            _number(c) if not isinstance(c, str) else c for c in item.choices
        )
        dv = DataValidation(type="list", formula1=f'"{listed}"')
        message = say("valid.list", language).replace("{list}", listed)
    elif item.kind == spec.KIND_DATE:
        low, high = spec.STUDY_DATE_MIN_YEAR, spec.STUDY_DATE_MAX_YEAR
        dv = DataValidation(
            type="date",
            operator="between",
            formula1=str(_serial(low, 1, 1)),
            formula2=str(_serial(high, 12, 31)),
        )
        message = (
            say("valid.date", language)
            .replace("{min}", f"{low}-01-01")
            .replace("{max}", f"{high}-12-31")
        )
    else:
        kind = "whole" if item.kind == spec.KIND_INT else "decimal"
        if item.minimum is not None and item.maximum is not None:
            dv = DataValidation(
                type=kind,
                operator="between",
                formula1=_number(item.minimum),
                formula2=_number(item.maximum),
            )
            template = "valid.int" if kind == "whole" else "valid.number"
            message = (
                say(template, language)
                .replace("{min}", _number(item.minimum))
                .replace("{max}", _number(item.maximum))
            )
        elif item.minimum is not None:
            dv = DataValidation(
                type=kind, operator="greaterThanOrEqual", formula1=_number(item.minimum)
            )
            message = say("valid.number_min", language).replace(
                "{min}", _number(item.minimum)
            )
        else:
            dv = DataValidation(
                type=kind, operator="between", formula1="-1E+307", formula2="1E+307"
            )
            message = say("valid.number_any", language)
    dv.allow_blank = item.default is None
    dv.error = message
    dv.errorTitle = say("valid.title", language)
    return dv


def _sheet_config(wb: Workbook, language: str) -> None:
    ws = wb.create_sheet(spec.SHEET_CONFIG)
    layout.setup_sheet(ws, "CONFIGURATION", "title.Config", "B")
    layout.widths(ws, {"A": 34, "B": 40})
    layout.header(ws, f"A{spec.ROW_HEADER}", "@config.item")
    layout.header(ws, f"B{spec.ROW_HEADER}", "@config.value", input_below=True)
    for item in spec.CONFIG_ITEMS:
        layout.label(ws, f"{spec.CONFIG_LABEL_COLUMN}{item.row}", f"@config.{item.key}")
        cell = ws[item.cell]
        cell.number_format = config_format(
            item
        )  # 値より先に置く（"@" の番号を数にしない）
        cell.value = language if item.key == "CFG_LANG" else item.default
        layout.style_input(cell, config_format(item))
        layout.note(cell, i18n.text(f"note.{item.key}", language))
        validation = config_validation(item, language)
        if validation is not None:
            layout.add_validation(ws, validation, item.cell)
    fit_header(ws, spec.ROW_HEADER)
    last = spec.CONFIG_ITEMS[-1].row
    layout.print_layout(ws, f"A1:B{last}", landscape=False)
    layout.finalize_sheet(ws, f"A{spec.FIRST_ROW}")


# --- Input ---


def _grid_labels(ws, row_of_trial, row_of_mean, row_of_range) -> None:
    for i in range(spec.MAX_APPRAISERS):
        for t in range(spec.MAX_TRIALS):
            ws[f"A{row_of_trial(i, t)}"] = formulas.appraiser_label(i, "trial", t)
        ws[f"A{row_of_mean(i)}"] = formulas.appraiser_label(i, "mean")
        ws[f"A{row_of_range(i)}"] = formulas.appraiser_label(i, "range")
        for row in (
            *(row_of_trial(i, t) for t in range(spec.MAX_TRIALS)),
            row_of_mean(i),
            row_of_range(i),
        ):
            ws[f"A{row}"].font = styles.font()


def _part_header(ws, corner_key: str, total_key: str, *, input_below: bool) -> None:
    layout.header(ws, f"A{spec.ROW_HEADER}", f"@{corner_key}")
    for number, col in enumerate(spec.PART_COLUMNS, start=1):
        layout.header(ws, f"{col}{spec.ROW_HEADER}", number, input_below=input_below)
    layout.header(ws, f"{spec.INPUT_TOTAL_COLUMN}{spec.ROW_HEADER}", f"@{total_key}")
    fit_header(ws, spec.ROW_HEADER)


_RULE_STYLES = {"over": styles.over_limit, "unused": styles.unused_cells}


def _sheet_input(wb: Workbook, language: str) -> None:
    ws = wb.create_sheet(spec.SHEET_INPUT)
    layout.setup_sheet(ws, "DATA ENTRY", "title.Input", spec.INPUT_TOTAL_COLUMN)
    layout.widths(ws, {"A": 30, **dict.fromkeys(spec.PART_COLUMNS, 9), "L": 10})
    _part_header(ws, "input.corner", "input.total", input_below=True)
    _grid_labels(ws, spec.input_trial_row, spec.input_mean_row, spec.input_range_row)
    for rng in spec.INPUT_RANGES.values():
        for row in ws[rng]:
            for cell in row:
                layout.style_input(cell, NF_GENERAL, table=True)
        # 数だけを通す（文字は黙って「不足」に数えられる。field-ops の所見）
        numbers = DataValidation(
            type="decimal",
            operator="between",
            formula1="-1E+307",
            formula2="1E+307",
            allow_blank=True,
        )
        numbers.error = i18n.text("valid.number_any", language)
        numbers.errorTitle = i18n.text("valid.title", language)
        layout.add_validation(ws, numbers, rng)
    computed = formulas.study_formulas()[spec.SHEET_INPUT]
    layout.write_formulas(ws, computed)
    for coordinate in computed:
        layout.style_formula(ws[coordinate])
    layout.label(ws, f"A{spec.INPUT_PART_MEAN_ROW}", "@input.part_mean")
    layout.label(ws, f"A{spec.INPUT_RP_ROW}", "@input.rp", bold=True)
    first = spec.INPUT_RANGES["IN_A"].split(":")[0]
    layout.note(ws[first], i18n.text("note.input", language), width=360)
    for cell_range, formula, kind in formulas.input_rules():
        ws.conditional_formatting.add(
            cell_range, FormulaRule(formula=[formula], **_RULE_STYLES[kind]())
        )
    layout.print_layout(ws, f"A1:{spec.INPUT_TOTAL_COLUMN}{spec.INPUT_RP_ROW}")
    layout.finalize_sheet(ws, f"B{spec.FIRST_ROW}")


# --- Order（表は P3 のメニューが値で書く。ここは題と案内だけ）---


def _sheet_order(wb: Workbook) -> None:
    ws = wb.create_sheet(spec.SHEET_ORDER)
    layout.setup_sheet(ws, "MEASURING ORDER", "title.Order", "L")
    layout.widths(ws, dict.fromkeys(layout.column_letters("A", "L"), 10))
    ws.merge_cells("A4:L4")
    ws["A4"] = i18n.cell("order.note")
    ws["A4"].font = styles.font("gg4")
    ws["A4"].alignment = Alignment(wrap_text=True, vertical="top")
    fit_row(ws, 4, "order.note", "A", "L")
    layout.print_layout(ws, "A1:L40")
    layout.finalize_sheet(ws)


# --- AR・ANOVA（ラベルは記号。`@` で始まるものだけ lang の式）---

_AR_LABELS = {
    "AR_VALID": "@ar.valid",
    "AR_NEEDED": "@ar.needed",
    "AR_COUNT": "@ar.count",
    "AR_MISSING": "@ar.missing",
    "CALC_READY": "@ar.ready",
    "AR_SCALE": "@ar.scale",
    "CALC_TOLERANCE": "@ar.tolerance",
    "AR_RBARBAR": "R̿ = average of R̄ᵢ",
    "AR_XDIFF": "X̄diff = max X̄ᵢ − min X̄ᵢ",
    "AR_RP": "Rp = max X̄ⱼ − min X̄ⱼ",
    "AR_D4": "D4 (r)",
    "AR_K1": "K1 (r)",
    "AR_K2": "K2 (a)",
    "AR_K3": "K3 (n)",
    "AR_A2": "A2 (r)",
    "AR_UCL_R": "UCL_R = D4 · R̿",
    "AR_R_OUT": "@ar.r_out",
    "AR_XBAR_UCL": "X̿ + A2 · R̿",
    "AR_XBAR_LCL": "X̿ − A2 · R̿",
    "AR_EV": "EV = R̿ · K1",
    "AR_AV_INNER": "(X̄diff · K2)² − EV² / (n · r)",
    "AR_AV": "AV",
    "AR_GRR": "GRR = √(EV² + AV²)",
    "AR_PV": "PV = Rp · K3",
    "AR_TV": "TV = √(GRR² + PV²)",
    "AR_ZERO": "@ar.zero",
    "AR_EV_PCT": "%EV",
    "AR_AV_PCT": "%AV",
    "AR_GRR_PCT": "%GRR",
    "AR_PV_PCT": "%PV",
    "AR_NDC": "ndc = ⌊1.41 · PV / GRR⌋",
    "AR_GRR_TOL_PCT": "%GRR (TOL)",
}
_ANOVA_LABELS = {
    "AN_SS_P": "SS_P",
    "AN_SS_A": "SS_A",
    "AN_SS_T": "SS_T",
    "AN_SS_E": "SS_E",
    "AN_SS_AP": "SS_AP = SS_T − SS_P − SS_A − SS_E",
    "AN_DF_P": "df_P = n − 1",
    "AN_DF_A": "df_A = a − 1",
    "AN_DF_AP": "df_AP = (n − 1)(a − 1)",
    "AN_DF_E": "df_E = n · a · (r − 1)",
    "AN_DF_T": "df_T = n · a · r − 1",
    "AN_MS_P": "MS_P",
    "AN_MS_A": "MS_A",
    "AN_MS_AP": "MS_AP",
    "AN_MS_E": "MS_E",
    "AN_EPS": "@an.eps",
    "AN_MSE_ZERO": "@an.mse_zero",
    "AN_F": "F_AP = MS_AP / MS_E",
    "AN_P": "p = FDIST(F_AP, df_AP, df_E)",
    "AN_POOLED": "@an.pooled",
    "AN_MS_POOL": "MS_pool",
    "AN_VAR_E": "σ²_E",
    "AN_VAR_A": "σ²_A",
    "AN_VAR_AP": "σ²_AP",
    "AN_VAR_P": "σ²_P",
    "AN_EV": "EV = σ_E",
    "AN_AV": "AV = σ_A",
    "AN_INT": "INT = σ_AP",
    "AN_GRR": "GRR",
    "AN_PV": "PV = σ_P",
    "AN_TV": "TV = √(GRR² + PV²)",
    "AN_ZERO": "@ar.zero",
    "AN_EV_PCT": "%EV",
    "AN_AV_PCT": "%AV",
    "AN_INT_PCT": "%INT",
    "AN_GRR_PCT": "%GRR",
    "AN_PV_PCT": "%PV",
    "AN_CONTRIB_EV": "%σ² EV",
    "AN_CONTRIB_AV": "%σ² AV",
    "AN_CONTRIB_INT": "%σ² INT",
    "AN_CONTRIB_GRR": "%σ² GRR",
    "AN_CONTRIB_PV": "%σ² PV",
    "AN_NDC": "ndc = ⌊1.41 · PV / GRR⌋",
    "AN_GRR_TOL_PCT": "%GRR (TOL)",
}
_LINE_LABELS = {
    "UCL_R": "UCL_R",
    "XBARBAR": "X̿",
    "XBAR_UCL": "X̿ + A2 · R̿",
    "XBAR_LCL": "X̿ − A2 · R̿",
}


def summary_format(name: str) -> str:
    """計算の値の表示形式（名前の形から決める）。"""
    if name.endswith(("_PCT", "_TOL_PCT")) or "CONTRIB" in name:
        return NF_PCT
    if (
        name.endswith(("_NDC", "_NEEDED", "_COUNT", "_MISSING", "_R_OUT"))
        or "_DF_" in name
    ):
        return NF_INT
    if name == "AN_P":
        return NF_P
    if name.split("_")[-1] in {"D4", "K1", "K2", "K3", "A2"}:
        return NF_COEF
    return NF_GENERAL


_FLAGS = {"AR_VALID", "CALC_READY", "AR_ZERO", "AN_MSE_ZERO", "AN_POOLED", "AN_ZERO"}


def _summary(
    ws, cells: dict[str, str], labels: dict[str, str], name_column: str
) -> None:
    computed = formulas.study_formulas()[ws.title]
    for name, coordinate in cells.items():
        row = int(coordinate[1:])
        layout.label(ws, f"A{row}", labels[name])
        ws[coordinate] = computed[coordinate]
        layout.style_formula(
            ws[coordinate], summary_format(name), number=name not in _FLAGS
        )
        ws[f"{name_column}{row}"] = name
        ws[f"{name_column}{row}"].font = styles.font("gg4")


def _sheet_ar(wb: Workbook) -> None:
    ws = wb.create_sheet(spec.SHEET_AR)
    layout.setup_sheet(ws, "AVERAGE AND RANGE", "title.AR", spec.AR_TOTAL_COLUMN)
    layout.widths(ws, {"A": 30, **dict.fromkeys(spec.PART_COLUMNS, 9), "L": 10})
    _part_header(ws, "input.corner", "input.total", input_below=False)
    _grid_labels(ws, spec.ar_used_row, spec.ar_mean_row, spec.ar_range_row)
    layout.label(ws, f"A{spec.AR_PART_MEAN_ROW}", "@input.part_mean")
    computed = formulas.study_formulas()[spec.SHEET_AR]
    for coordinate, formula in computed.items():
        if coordinate in spec.AR_CELLS.values():
            continue
        ws[coordinate] = formula
        layout.style_formula(ws[coordinate])
    layout.band(ws, spec.AR_FIRST_SUMMARY_ROW - 1, "ar.summary", spec.AR_TOTAL_COLUMN)
    _summary(ws, spec.AR_CELLS, _AR_LABELS, spec.AR_NAME_COLUMN)
    layout.band(ws, spec.AR_CHART_HEADER_ROW - 1, "ar.chart", spec.AR_TOTAL_COLUMN)
    for number, col in enumerate(spec.PART_COLUMNS, start=1):
        layout.header(ws, f"{col}{spec.AR_CHART_HEADER_ROW}", number)
    for key in spec.AR_LINES:
        layout.label(ws, f"A{spec.ar_line_row(key)}", _LINE_LABELS[key])
    lines = formulas.study_view_formulas()[spec.SHEET_AR]
    layout.write_formulas(ws, lines)
    for coordinate in lines:
        layout.style_formula(ws[coordinate])
    last = spec.ar_line_row(spec.AR_LINES[-1])
    layout.print_layout(ws, f"A1:{spec.AR_TOTAL_COLUMN}{last}", fit_height=0)
    layout.finalize_sheet(ws, f"B{spec.FIRST_ROW}")


def _sheet_anova(wb: Workbook) -> None:
    ws = wb.create_sheet(spec.SHEET_ANOVA)
    layout.setup_sheet(ws, "ANOVA", "title.ANOVA", spec.ANOVA_TOTAL_COLUMN)
    layout.widths(ws, {"A": 34, **dict.fromkeys(spec.PART_COLUMNS, 9), "L": 10})
    _part_header(ws, "anova.within", "input.total", input_below=False)
    computed = formulas.study_formulas()[spec.SHEET_ANOVA]
    for i in range(spec.MAX_APPRAISERS):
        ws[f"A{spec.anova_within_row(i)}"] = formulas.appraiser_label(i, "name")
        ws[f"A{spec.anova_within_row(i)}"].font = styles.font()
    for coordinate, formula in computed.items():
        if coordinate in spec.ANOVA_CELLS.values():
            continue
        ws[coordinate] = formula
        layout.style_formula(ws[coordinate])
    layout.band(
        ws, spec.ANOVA_FIRST_SUMMARY_ROW - 1, "ar.summary", spec.ANOVA_TOTAL_COLUMN
    )
    _summary(ws, spec.ANOVA_CELLS, _ANOVA_LABELS, spec.ANOVA_NAME_COLUMN)
    last = spec.ANOVA_FIRST_SUMMARY_ROW + len(spec.ANOVA_SUMMARY) - 1
    layout.print_layout(ws, f"A1:{spec.ANOVA_TOTAL_COLUMN}{last}", fit_height=0)
    layout.finalize_sheet(ws, f"B{spec.FIRST_ROW}")


# --- Report ---

_REPORT_LABELS = {
    "A5": "@report.gauge",
    "G5": "@report.date",
    "J5": "@report.by",
    "A6": "@report.char",
    "D6": "@report.unit",
    "G6": "@report.spec",
    "J6": "@report.tol",
    "A7": "@report.size",
    "D7": "@report.method",
    "G7": "@report.basis",
    "J7": "@report.due",
    "A10": "@report.verdict",
    "A11": "@report.metric",
    "D11": "@report.ndc",
    "G11": "@report.limits",
    "J11": "@report.ndc_min",
    **{
        f"A{spec.REPORT_EXTRA_ROWS[key]}": label
        for key, label in (
            ("ndc", "ndc"),
            ("grr_tol", "@report.grr_tol"),
            ("f", "@report.f"),
            ("p", "@report.p"),
            ("pooled", "@report.pooled"),
        )
    },
}
_REPORT_BANDS = {
    4: "report.study",
    9: "report.verdict_band",
    13: "report.results",
    26: "report.notes",
    31: "report.charts",
}


def _report_formats() -> dict[str, str]:
    """Report の数のセルの表示形式。表に無い数のセル（規格・公差など）は General（丸めない）。"""
    row = spec.REPORT_EXTRA_ROWS
    out = {"H5": NF_DATE, "K7": NF_DATE, "B11": NF_PCT, "E11": NF_INT, "K11": NF_INT}
    for offset in range(len(spec.REPORT_COMPONENTS)):
        for col in spec.REPORT_COMPONENT_COLUMNS.values():
            out[f"{col}{spec.REPORT_COMPONENT_FIRST_ROW + offset}"] = NF_PCT
    pct_col = spec.REPORT_COMPONENT_COLUMNS["pct"]
    for col in ("B", "C", pct_col):
        out[f"{col}{row['ndc']}"] = NF_INT
    for col in ("B", "C"):
        out[f"{col}{row['grr_tol']}"] = NF_PCT
    out[f"C{row['f']}"] = "0.000"
    out[f"C{row['p']}"] = NF_P
    return out


_REPORT_TEXT = {"B5", "C5", "K5", "B6", "E6", "B7", "E7", "H7", "H11"}


def _verdict_range() -> str:
    """判定のセルと右隣の 1 列（結合して色を付ける）。"""
    cell = spec.REPORT_VERDICT_CELL
    return f"{cell}:{chr(ord(cell[0]) + 1)}{cell[1:]}"


def _report_merges() -> tuple[str, ...]:
    reason = spec.REPORT_REASON_CELL
    return (
        "C5:F5",
        _verdict_range(),
        f"{reason}:{spec.REPORT_LAST_COLUMN}{reason[1:]}",
    )


def _sheet_report(wb: Workbook) -> None:
    ws = wb.create_sheet(spec.SHEET_REPORT)
    last = spec.REPORT_LAST_COLUMN
    layout.setup_sheet(ws, "REPORT", "title.Report", last)
    layout.widths(ws, {"A": 16, **dict.fromkeys(layout.column_letters("B", last), 11)})
    for row, key in _REPORT_BANDS.items():
        layout.band(ws, row, key, last)
    for coordinate, value in _REPORT_LABELS.items():
        layout.label(ws, coordinate, value, bold=True)
    for merged in _report_merges():
        ws.merge_cells(merged)
    view = formulas.study_view_formulas()[spec.SHEET_REPORT]
    layout.write_formulas(ws, view)
    text_cells = {
        *_REPORT_TEXT,
        spec.REPORT_VERDICT_CELL,
        spec.REPORT_REASON_CELL,
        f"C{spec.REPORT_EXTRA_ROWS['pooled']}",
        *(formulas.chart_title_cell(a) for a in spec.REPORT_CHART_ANCHORS.values()),
    }
    formats = _report_formats()
    for coordinate in view:
        number = coordinate not in text_cells and not coordinate.startswith("A")
        fmt = formats.get(coordinate, NF_GENERAL)
        layout.style_formula(ws[coordinate], fmt, number=number)
    # 成分の表の見出し（行 14）と成分の名前（言語に依らない記号）
    header_row = spec.REPORT_COMPONENT_FIRST_ROW - 1
    layout.header(ws, f"A{header_row}", "@report.component")
    for key, col in spec.REPORT_COMPONENT_COLUMNS.items():
        layout.header(ws, f"{col}{header_row}", f"@report.{key}")
    fit_header(ws, header_row)
    for offset, component in enumerate(spec.REPORT_COMPONENTS):
        layout.label(ws, f"A{spec.REPORT_COMPONENT_FIRST_ROW + offset}", component)
    # 判定と理由と注意
    verdict = ws[spec.REPORT_VERDICT_CELL]
    verdict.font = styles.font(bold=True)
    verdict.alignment = Alignment(horizontal="center", vertical="center")
    for level, formatting in styles.verdict_fills().items():
        ws.conditional_formatting.add(
            _verdict_range(),
            FormulaRule(formula=[f'R_VERDICT="{level}"'], **formatting),
        )
    ws[spec.REPORT_REASON_CELL].alignment = Alignment(wrap_text=True, vertical="center")
    reason_row = int(spec.REPORT_REASON_CELL[1:])
    for key in (*spec.REASONS, "NDC"):
        fit_row(ws, reason_row, f"reason.{key}", spec.REPORT_REASON_CELL[0], last)
    for row, key in zip(
        spec.REPORT_NOTE_ROWS,
        ("note.r_out", "note.spec", "note.resolution"),
        strict=True,
    ):
        ws.merge_cells(f"A{row}:{last}{row}")
        ws[f"A{row}"].alignment = Alignment(wrap_text=True, vertical="center")
        fit_row(ws, row, key, "A", last)
    for anchor in spec.REPORT_CHART_ANCHORS.values():
        title = ws[formulas.chart_title_cell(anchor)]
        title.font = styles.font(bold=True)
        title.alignment = Alignment(horizontal="left", vertical="bottom")
    # 転記で読む値（隠す列 Y・Z）
    computed = formulas.study_formulas()[spec.SHEET_REPORT]
    for name, coordinate in spec.REPORT_CELLS.items():
        row = int(coordinate[1:])
        ws[f"{spec.REPORT_NAME_COLUMN}{row}"] = name
        ws[coordinate] = computed[coordinate]
        layout.style_formula(ws[coordinate])
    for col in (spec.REPORT_NAME_COLUMN, spec.REPORT_VALUE_COLUMN):
        ws.column_dimensions[col].hidden = True
    layout.print_layout(ws, spec.REPORT_PRINT_AREA)
    layout.finalize_sheet(ws)


# --- Coef・Guide ---


def _sheet_coef(wb: Workbook) -> None:
    ws = wb.create_sheet(spec.SHEET_COEF)
    layout.setup_sheet(ws, "COEFFICIENTS", "title.Coef", "F")
    layout.widths(ws, dict.fromkeys(layout.column_letters("A", "F"), 9))
    for name, col in spec.COEF_COLUMNS.items():
        layout.header(
            ws, f"{col}{spec.ROW_HEADER}", name.removeprefix("COEF_").replace("M", "m")
        )
    for offset, values in enumerate(coefficients.table_rows()):
        row = spec.COEF_FIRST_ROW + offset
        for col, value in zip(spec.COEF_COLUMNS.values(), values, strict=True):
            cell = ws[f"{col}{row}"]
            cell.value = value
            layout.style_formula(cell, NF_INT if col == "A" else NF_COEF)
    note_row = spec.COEF_FIRST_ROW + len(spec.COEF_M_VALUES) + 1
    for offset, key in enumerate(("coef.source", "coef.use")):
        row = note_row + offset
        ws.merge_cells(f"A{row}:F{row}")
        ws[f"A{row}"] = i18n.cell(key)
        ws[f"A{row}"].font = styles.font("gg4")
        ws[f"A{row}"].alignment = Alignment(wrap_text=True, vertical="top")
        fit_row(ws, row, key, "A", "F")
    layout.print_layout(ws, f"A1:F{note_row + 1}", landscape=False)
    layout.finalize_sheet(ws, f"A{spec.FIRST_ROW}")


GUIDE_SECTIONS = 8


def _sheet_guide(wb: Workbook) -> None:
    ws = wb.create_sheet(spec.SHEET_GUIDE)
    layout.setup_sheet(ws, "GUIDE", "title.Guide", "K")
    layout.widths(ws, dict.fromkeys(layout.column_letters("A", "K"), 12))
    row = spec.FIRST_ROW
    for number in range(1, GUIDE_SECTIONS + 1):
        layout.label(ws, f"A{row}", f"@guide.{number}.title", bold=True)
        body = f"guide.{number}.body"
        ws.merge_cells(f"A{row + 1}:K{row + 1}")
        ws[f"A{row + 1}"] = i18n.cell(body)
        ws[f"A{row + 1}"].font = styles.font()
        ws[f"A{row + 1}"].alignment = Alignment(wrap_text=True, vertical="top")
        fit_row(ws, row + 1, body, "A", "K")
        row += 3
    layout.print_layout(ws, f"A1:K{row}", landscape=False, fit_height=0)
    layout.finalize_sheet(ws)


def build_study(language: str = "ja") -> Workbook:
    """調査の雛形を組む。`language` は言語のセルの初めの値と、メモ・入力規則の文の言語。"""
    i18n.check_language(language)
    wb = layout.new_workbook()
    _sheet_config(wb, language)
    _sheet_input(wb, language)
    _sheet_order(wb)
    _sheet_ar(wb)
    _sheet_anova(wb)
    _sheet_report(wb)
    _sheet_coef(wb)
    _sheet_guide(wb)
    add_language_sheet(wb, "CFG_LANG")
    layout.register_names(wb, spec.study_names())
    layout.check_sheet_order(wb, spec.STUDY_SHEETS)
    wb.active = 0
    return wb
