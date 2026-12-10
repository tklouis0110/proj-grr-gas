"""台帳の後直し（src/fixups.ledger_requests）。"""

from __future__ import annotations

import copy
import re

import pytest

from src import fixups, formulas, spec
from src.ledger_book import build_ledger
from src.workbook import build_study

IDS = {spec.SHEET_LEDGER: 11, spec.SHEET_LATEST: 22}


def _kinds() -> list[str]:
    return [next(iter(r)) for r in fixups.ledger_requests(IDS)]


def _one(kind: str, nth: int = 0) -> dict:
    return [r[kind] for r in fixups.ledger_requests(IDS) if kind in r][nth]


def test_requests_come_in_order():
    """行数 → 書式 → Latest の頭の式 → 旗 → 超えた行の数（行数を先に広げないと参照が伸びる）。"""
    assert _kinds() == [
        "updateSheetProperties",
        "copyPaste",
        "updateCells",
        "repeatCell",
        "updateCells",
    ]


def test_widened_rows_get_the_formats_of_row_2():
    paste = _one("copyPaste")
    assert paste["pasteType"] == "PASTE_FORMAT"
    src, dst = paste["source"], paste["destination"]
    assert (src["sheetId"], src["startRowIndex"], src["endRowIndex"]) == (11, 1, 2)
    assert (
        dst["startRowIndex"] == spec.LEDGER_LAST_ROW - 1
    )  # 行 1001（変換で落ちた行）から
    assert dst["endRowIndex"] == fixups.LEDGER_ROW_COUNT
    assert (src["startColumnIndex"], src["endColumnIndex"]) == (
        0,
        len(spec.LEDGER_COLUMNS),
    )
    assert (dst["startColumnIndex"], dst["endColumnIndex"]) == (
        0,
        len(spec.LEDGER_COLUMNS),
    )


def test_ledger_requests_widen_the_sheet_before_writing_the_formulas():
    requests = fixups.ledger_requests(IDS)
    grid = requests[0]["updateSheetProperties"]
    assert grid["properties"]["sheetId"] == 11
    assert grid["properties"]["gridProperties"]["rowCount"] > spec.LEDGER_LAST_ROW
    assert all("updateSheetProperties" not in r for r in requests[1:])


def test_ledger_requests_write_the_latest_formulas_unchanged():
    cells = formulas.ledger_formulas()[spec.SHEET_LATEST]
    heads = _one("updateCells", 0)
    assert heads["start"] == {
        "sheetId": 22,
        "rowIndex": spec.LATEST_FIRST_ROW - 1,
        "columnIndex": 0,
    }
    got = [v["userEnteredValue"]["formulaValue"] for v in heads["rows"][0]["values"]]
    want = [
        cells[f"{chr(ord('A') + i)}{spec.LATEST_FIRST_ROW}"]
        for i in range(len(spec.LATEST_COLUMNS))
    ]
    assert got == want
    overflow = _one("updateCells", 1)
    assert (
        overflow["rows"][0]["values"][0]["userEnteredValue"]["formulaValue"]
        == (cells[spec.LATEST_OVERFLOW_CELL])
    )
    assert (overflow["start"]["rowIndex"], overflow["start"]["columnIndex"]) == (1, 9)


def test_flag_formula_copied_down_gives_every_row():
    """Google の repeatCell の動きをまねて照らす（本当の確かめは Google の上の latest の受入）。

    repeatCell は相対の参照（Ledger!C2 など）を行ごとにずらす。写した結果が P1 の式と同じ。"""
    cells = formulas.ledger_formulas()[spec.SHEET_LATEST]
    flag = _one("repeatCell")
    rng = flag["range"]
    assert (rng["startRowIndex"], rng["endRowIndex"]) == (1, spec.LEDGER_LAST_ROW)
    assert rng["startColumnIndex"] == fixups.column_index(spec.LATEST_FLAG_COLUMN)
    first = flag["cell"]["userEnteredValue"]["formulaValue"]
    for row in range(spec.LEDGER_FIRST_ROW, spec.LEDGER_LAST_ROW + 1):
        moved = re.sub(r"(?<![$\w])([A-Z]+)2(?!\d)", rf"\g<1>{row}", first)
        assert moved == cells[f"{spec.LATEST_FLAG_COLUMN}{row}"], row


def test_column_index():
    assert [fixups.column_index(c) for c in ("A", "L", "Z", "AA")] == [0, 11, 25, 26]


# --- P2b: 調査の雛形と台帳の後直し（入力規則・条件付き書式・表示形式・図・ロケール） ---


BOOKS = {"study": build_study, "ledger": build_ledger}


def _meta(wb, conditional=0, charts=()):
    return {
        "sheets": {
            ws.title: {
                "sheetId": 100 + i,
                "conditionalFormats": conditional,
                "charts": list(charts),
            }
            for i, ws in enumerate(wb.worksheets)
        },
        "sampleRangeEmpty": fixups.sample_ranges(),
    }


def _request_kinds(requests):
    return [next(iter(r)) for r in requests]


def test_conditional_formulas_lose_every_named_range():
    """Google の条件付き書式は名前も別のシートも直に見られない（変換で全部落ちた）。"""
    wb = build_study()
    names = set(wb.defined_names)
    formulas_by_sheet = {
        ws.title: [f for _, f, _ in fixups.conditional_rules(wb, ws)]
        for ws in wb.worksheets
    }
    sent = [f for fs in formulas_by_sheet.values() for f in fs]
    assert len(sent) == 15
    for formula in sent:
        bare = formula.split('"')[::2]  # 文字の外
        assert not any(name in part for part in bare for name in names), formula
    assert formulas_by_sheet["Input"][3] == (
        'OR(1>INDIRECT("Config!B12"),ROW()-3>INDIRECT("Config!B14"),'
        'AND(COLUMN()>1,COLUMN()-1>INDIRECT("Config!B13")))'
    )
    assert formulas_by_sheet["Report"] == [f'$Z$5="{k}"' for k in spec.VERDICTS]


def test_conditional_rules_are_resent_strongest_first_after_deleting_the_converted():
    wb = build_ledger()
    requests = fixups._conditional_requests(wb, _meta(wb, conditional=5))
    latest = 100 + wb.sheetnames.index(spec.SHEET_LATEST)
    deletes = [r for r in requests if "deleteConditionalFormatRule" in r]
    adds = [
        r["addConditionalFormatRule"]
        for r in requests
        if "addConditionalFormatRule" in r
    ]
    assert len(deletes) == 5 * len(wb.worksheets)
    assert _request_kinds(requests).index("addConditionalFormatRule") > max(
        i
        for i, k in enumerate(_request_kinds(requests))
        if k == "deleteConditionalFormatRule"
        and requests[i]["deleteConditionalFormatRule"]["sheetId"] == latest
    )
    assert [a["index"] for a in adds] == [0, 1, 2, 3, 4]
    pass_rule = adds[0]["rule"]["booleanRule"]
    assert pass_rule["condition"]["values"][0]["userEnteredValue"] == '=$D4="PASS"'
    assert pass_rule["format"]["textFormat"]["bold"] is True


def test_validations_follow_the_book_and_reject_like_excel():
    wb = build_study()
    rules = {
        r["setDataValidation"]["range"]["startRowIndex"]: r["setDataValidation"]["rule"]
        for r in fixups._validation_requests(wb, _meta(wb))
        if r["setDataValidation"]["range"]["sheetId"] == 100  # Config
    }
    assert len(fixups._validation_requests(wb, _meta(wb))) == 19
    appraisers = rules[11]["condition"]["values"][0]["userEnteredValue"]
    assert appraisers == "=AND(ISNUMBER(B12),B12=INT(B12),B12>=2,B12<=3)"
    assert rules[10]["condition"]["values"][0]["userEnteredValue"] == (
        "=AND(ISNUMBER(B11),B11>=0)"
    )
    assert rules[3]["condition"] == {
        "type": "ONE_OF_LIST",
        "values": [{"userEnteredValue": v} for v in ("ja", "en", "th")],
    }
    assert all(rule["strict"] for rule in rules.values())
    assert rules[3]["showCustomUi"] and not rules[11]["showCustomUi"]


def test_study_has_three_stages_and_refuses_a_used_file():
    wb = build_study()
    stages = fixups.build_stages(wb, _meta(wb, charts=[7]), kind="study", language="th")
    assert len(stages) == 3
    assert stages[0][0]["updateSpreadsheetProperties"]["properties"] == {
        "timeZone": "Asia/Bangkok",
        "locale": "th_TH",
    }
    assert _request_kinds(stages[1]) == ["deleteEmbeddedObject"] + ["addChart"] * 4
    cleared = [r["updateCells"] for r in stages[2]]
    assert all(set(c) == {"range", "fields"} for c in cleared)
    assert len(cleared) == len(fixups.sample_ranges()) == 4
    meta = _meta(wb)
    del meta["sampleRangeEmpty"]
    with pytest.raises(fixups.FixupError, match="使い始めた"):
        fixups.build_stages(wb, meta, kind="study", language="ja")


def test_samples_fill_every_used_cell_and_the_limits_hold_them():
    wb = build_study()
    filled = [
        r["updateCells"]
        for r in fixups._sample_requests(_meta(wb))
        if "rows" in r["updateCells"]
    ]
    values = [
        cell["userEnteredValue"]["numberValue"]
        for block in filled[1:]
        for row in block["rows"]
        for cell in row["values"]
    ]
    assert len(values) == 90
    low, high = (v for _, v in fixups.SAMPLE_LIMITS)
    assert low < min(values) and max(values) < high
    parts = {round(v, 1) for v in values}
    assert len(parts) >= 10  # 部品ごとに違う（PV > 0。図に線が出る）


def test_ledger_stage_reformats_before_the_r27_copy():
    """行 2 の形式の文字列ごと行 1001〜2001 へ写す（下書きで、先に写すと TEXT の型だけになった）。"""
    wb = build_ledger()
    (stage,) = fixups.build_stages(wb, _meta(wb), kind="ledger", language="ja")
    kinds = _request_kinds(stage)
    first_format = next(
        i
        for i, r in enumerate(stage)
        if "repeatCell" in r
        and "numberFormat" in r["repeatCell"]["cell"].get("userEnteredFormat", {})
    )
    assert first_format < kinds.index("copyPaste")
    assert kinds.index("updateSheetProperties") < kinds.index("copyPaste")
    assert stage[-1]["updateSheetProperties"]["properties"]["hidden"] is True


def test_charts_read_the_p1b_tables_row_by_row():
    wb = build_study()
    stage = fixups._chart_requests(wb, _meta(wb))
    anchors = [
        r["addChart"]["chart"]["position"]["overlayPosition"]["anchorCell"]
        for r in stage
    ]
    want = [
        spec.REPORT_CHART_ANCHORS[k]
        for k in ("components", "range", "mean", "interaction")
    ]
    assert [(a["rowIndex"] + 1, a["columnIndex"]) for a in anchors] == [
        (int(w[1:]), fixups.column_index(w[0])) for w in want
    ]
    line = stage[1]["addChart"]["chart"]["spec"]["basicChart"]
    domain = line["domains"][0]["domain"]["sourceRange"]["sources"][0]
    assert (
        domain["startRowIndex"],
        domain["startColumnIndex"],
        domain["endColumnIndex"],
    ) == (
        spec.AR_CHART_HEADER_ROW - 1,
        0,
        11,
    )
    for series in line["series"]:
        source = series["series"]["sourceRange"]["sources"][0]
        assert source["endRowIndex"] - source["startRowIndex"] == 1  # 行に並ぶ系列
        assert (source["startColumnIndex"], source["endColumnIndex"]) == (0, 11)
    assert (
        line["series"][0]["lineStyle"]["type"] == "DOTTED"
    )  # UCL_R を先に（下に）描く
    assert [c.key for c in fixups.CHARTS] == list(spec.REPORT_CHART_ANCHORS)


def _perfect_after(kind):
    wb = BOOKS[kind]()
    want = fixups.expected_summary(wb, kind=kind, language="ja")
    after = copy.deepcopy(want)
    after["numberFormats"] = {
        k: (None if v == "General" else v) for k, v in want["numberFormats"].items()
    }
    return want, after


@pytest.mark.parametrize("kind", ["study", "ledger"])
def test_check_passes_on_the_definition_and_names_each_drift(kind):
    want, after = _perfect_after(kind)
    assert fixups.check_readback(want, after) == []
    after["timeZone"] = "America/Los_Angeles"
    first = next(iter(after["sheets"].values()))
    first["hidden"] = not first["hidden"]
    problems = fixups.check_readback(want, after)
    assert len(problems) == 2
    assert problems[0].startswith("タイムゾーン")


def test_check_reads_formats_charts_and_the_text_probe():
    want, after = _perfect_after("study")
    after["charts"] = after["charts"][:3]
    after["numberFormats"]["Report!H5"] = None
    assert len(fixups.check_readback(want, after)) == 2
    want, after = _perfect_after("ledger")
    after["textProbe"] = {"C1001": 1, "G1001": 1}
    after["sheets"][spec.SHEET_LEDGER]["rows"] = 1000
    assert len(fixups.check_readback(want, after)) == 2


def test_input_validations_cover_the_whole_input_ranges_and_are_read_at_both_corners():
    wb = build_study()
    ranges = [
        r["setDataValidation"]["range"]
        for r in fixups._validation_requests(wb, _meta(wb))
        if r["setDataValidation"]["range"]["sheetId"] == 101  # Input
    ]
    got = [fixups.a1_of(r) for r in ranges]
    assert got == [spec.INPUT_RANGES[k] for k in ("IN_A", "IN_B", "IN_C")]
    want = fixups.expected_summary(wb, kind="study", language="ja")
    assert {"B4", "K6", "B9", "K11", "B14", "K16"} <= set(
        want["sheets"]["Input"]["validations"]
    )
    read = fixups.readback_ranges(wb, kind="study")
    assert {"Input!K6", "Input!K11", "Input!K16", "Config!B4"} <= set(read)
    assert want["sheets"]["Config"]["validations"]["B20"] == [
        True,
        "ONE_OF_LIST",
        ["ANOVA", "AR"],
    ]


def test_style_hex_reads_sent_and_google_colours_as_the_same_step():
    for token in ("outk", "amber", "red", "gg1", "gg3", "text", "white"):
        hex_color = fixups.styles.rgb(token)
        assert fixups.style_hex(fixups.color_style(hex_color)) == hex_color.upper()
    google = {"rgbColor": {"red": 0.87058824, "green": 0.96862745, "blue": 0.9098039}}
    assert fixups.style_hex(google) == "DEF7E8"  # 232/255 を float32 で持つ
    assert fixups.style_hex(None) is None


def test_validation_corners_carry_the_formula_seen_from_that_cell():
    """Google は範囲の右下を読むと、その番地から見た式を返す（P2b の読み戻しで見た）。"""
    want = fixups.expected_summary(build_study(), kind="study", language="ja")
    inputs = want["sheets"]["Input"]["validations"]
    assert inputs["K6"][2] == ["=AND(ISNUMBER(K6),K6>=-1E+307,K6<=1E+307)"]
    assert inputs["B4"][2] == ["=AND(ISNUMBER(B4),B4>=-1E+307,B4<=1E+307)"]


def _readback(kind):
    from tools import fixups_readback as fr

    return fr.readback_path(kind)


@pytest.mark.parametrize("kind", ["study", "ledger"])
def test_cli_check_reads_the_google_readback_and_the_before_one(kind, capsys):
    """`python -m src.fixups --check` が照らし終えて 0・1 を返す（KeyError で落ちない）。"""
    after = _readback(kind)
    assert fixups.main(["--file", kind, "--check", str(after)]) == 0
    assert "定義と同じ" in capsys.readouterr().out
    before = after.with_name(after.name.replace(".after.", ".before."))
    assert fixups.main(["--file", kind, "--check", str(before)]) == 1
    assert "食い違い" in capsys.readouterr().out


def test_cli_writes_the_stages_and_refuses_bad_arguments(tmp_path, capsys):
    import json

    wb = build_ledger()
    meta = tmp_path / "meta.json"
    meta.write_text(json.dumps(_meta(wb)), encoding="utf-8")
    out = tmp_path / "fx"
    assert (
        fixups.main(["--file", "ledger", "--meta", str(meta), "--out", str(out)]) == 0
    )
    assert [p.name for p in out.iterdir()] == ["fixups-1.json"]
    with pytest.raises(SystemExit):
        fixups.main(["--file", "ledger", "--meta", str(meta)])  # --out が無い
    meta.write_text(json.dumps({"sheets": {}}), encoding="utf-8")
    assert (
        fixups.main(["--file", "ledger", "--meta", str(meta), "--out", str(out)]) == 1
    )
    assert "シートが無い" in capsys.readouterr().err


def test_check_names_row_height_locale_and_missing_sheet_drift():
    want, after = _perfect_after("study")
    after["layout"]["Report"]["rowHeights"]["14"] += 2
    after["locale"] = "en_US"
    del after["sheets"]["Coef"]
    problems = fixups.check_readback(want, after)
    assert len(problems) == 3
    assert problems[0].startswith("ロケール")
    assert any(p.startswith("Coef: 読み戻しにシートが無い") for p in problems)
    assert any(p.startswith("Report 行 14 の高さ") for p in problems)


def test_unknown_validations_stop_instead_of_passing_silently():
    from openpyxl.worksheet.datavalidation import DataValidation

    with pytest.raises(fixups.FixupError, match="未知の入力規則の種類"):
        fixups._validation_condition(DataValidation(type="textLength"), "B4")
    odd = DataValidation(
        type="decimal", operator="notBetween", formula1="0", formula2="1"
    )
    with pytest.raises(fixups.FixupError, match="未知の入力規則の比べ方"):
        fixups._validation_condition(odd, "B4")


def test_a_name_that_is_not_replaced_stops_the_conditional_rule():
    from openpyxl.workbook.defined_name import DefinedName

    wb = build_study()
    wb.defined_names.add(DefinedName("lowName", attr_text="Config!$B$12"))
    with pytest.raises(fixups.FixupError, match="名前が残った"):
        fixups.conditional_formula(wb, "Input", "lowName>1")


def test_cli_clears_old_stage_files(tmp_path):
    import json

    out = tmp_path / "fx"
    out.mkdir()
    (out / "fixups-3.json").write_text("[]", encoding="utf-8")
    wb = build_ledger()
    meta = tmp_path / "meta.json"
    meta.write_text(json.dumps(_meta(wb)), encoding="utf-8")
    assert (
        fixups.main(["--file", "ledger", "--meta", str(meta), "--out", str(out)]) == 0
    )
    assert sorted(p.name for p in out.iterdir()) == ["fixups-1.json"]
