"""生の応答から後直しの JSON を組む道具（tools/fixups_readback）。手元の試験。"""

from __future__ import annotations

import json

import pytest

from src import fixups, spec
from tools import fixups_readback as fr


def _grid(title, cells, top=0, left=0):
    """番地 → セルの中身 の表を、`includeGridData` の応答の 1 ブロックにする。"""
    rows = {}
    for (r, c), value in cells.items():
        rows.setdefault(r, {})[c] = value
    data = [
        {
            "values": [rows.get(r, {}).get(c, {}) for c in range(max(rows[r]) + 1)]
            if r in rows
            else []
        }
        for r in range(max(rows) + 1)
    ]
    return {
        "properties": {"title": title},
        "data": [{"startRow": top, "startColumn": left, "rowData": data}],
    }


def _reads(names, values=None):
    """`get_spreadsheet` の応答の形: 読んだ範囲ごとに左上を持つブロック（空なら rowData 無し）。"""
    from openpyxl.utils import range_boundaries

    values = values or {}
    sheets = {}
    for name in names:
        title, _, area = name.partition("!")
        min_col, min_row, _, _ = range_boundaries(area)
        _, _, max_col, max_row = range_boundaries(area)
        block = {
            "startRow": min_row - 1,
            "startColumn": min_col - 1,
            "rowMetadata": [{"pixelSize": 19}] * (max_row - min_row + 1),
            "columnMetadata": [{"pixelSize": 80}] * (max_col - min_col + 1),
        }
        if name in values:
            block["rowData"] = [{"values": [values[name]]}]
        sheets.setdefault(title, []).append(block)
    return {
        "sheets": [{"properties": {"title": t}, "data": d} for t, d in sheets.items()]
    }


def test_cell_table_reads_offsets_and_skips_empty_cells():
    raw = {
        "content": {
            "sheets": [
                _grid(
                    "Config",
                    {(0, 0): {"userEnteredValue": {"stringValue": "ja"}}, (1, 0): {}},
                    top=3,
                    left=1,
                )
            ]
        }
    }
    table = fr.cell_table(fr.load_raw(raw))
    assert table == {"Config": {"B4": {"userEnteredValue": {"stringValue": "ja"}}}}


def test_meta_refuses_a_filled_sample_range_and_counts_rules():
    wb = fr.workbook("study")
    pre = {
        "spreadsheetId": "X",
        "sheets": [
            {
                "properties": {"title": t, "sheetId": i},
                **(
                    {"charts": [{"chartId": 9}], "conditionalFormats": [{}, {}]}
                    if t == "Report"
                    else {}
                ),
            }
            for i, t in enumerate(wb.sheetnames)
        ],
    }
    empty = _reads(fixups.sample_ranges())
    meta = fr.build_meta("study", pre, empty)
    assert meta["sheets"]["Report"] == {
        "sheetId": 5,
        "conditionalFormats": 2,
        "charts": [9],
    }
    assert meta["sampleRangeEmpty"] == fixups.sample_ranges()
    one = {"userEnteredValue": {"numberValue": 1}}
    filled = _reads(fixups.sample_ranges(), {fixups.sample_ranges()[0]: one})
    with pytest.raises(fr.RawError, match="値がある"):
        fr.build_meta("study", pre, filled)
    with pytest.raises(fr.RawError, match="読んでいない"):
        fr.build_meta("study", pre, _reads(["Input!A1", *fixups.sample_ranges()[1:]]))


def _style(hex_color):
    if hex_color is None:
        return None
    return {
        "rgbColor": {
            k: int(hex_color[i : i + 2], 16) / 255
            for k, i in (("red", 0), ("green", 2), ("blue", 4))
            if int(hex_color[i : i + 2], 16)
        }
    }


def _grid_range(a1):
    from openpyxl.utils import range_boundaries

    min_col, min_row, max_col, max_row = range_boundaries(a1)
    return {
        "startRowIndex": min_row - 1,
        "endRowIndex": max_row,
        "startColumnIndex": min_col - 1,
        "endColumnIndex": max_col,
    }


def _raw_from_definition(kind):
    """定義どおりに後直しが効いたときの、Google の生の応答（の形）を作る。"""
    from openpyxl.utils.cell import column_index_from_string, coordinate_from_string

    wb = fr.workbook(kind)
    want = fixups.expected_summary(wb, kind=kind, language="ja")
    props = {
        "properties": {"locale": want["locale"], "timeZone": want["timeZone"]},
        "sheets": [],
    }
    for t in wb.sheetnames:
        sheet = want["sheets"][t]
        rules = []
        for a1, formula, bg, fg, bold in sheet["conditionalRules"]:
            fmt = {"textFormat": {"bold": bold} if bold else {}}
            if bg:
                fmt["backgroundColorStyle"] = _style(bg)
            if fg:
                fmt["textFormat"]["foregroundColorStyle"] = _style(fg)
            rules.append(
                {
                    "ranges": [_grid_range(a1)],
                    "booleanRule": {
                        "condition": {"values": [{"userEnteredValue": formula}]},
                        "format": fmt,
                    },
                }
            )
        props["sheets"].append(
            {
                "properties": {
                    "title": t,
                    "hidden": sheet["hidden"],
                    "gridProperties": {"rowCount": sheet.get("rows", 1000)},
                },
                "conditionalFormats": rules,
                "charts": [{"chartId": i} for i in range(sheet["charts"])],
            }
        )
    cells = {}
    for name, pattern in want["numberFormats"].items():
        title, _, cell = name.partition("!")
        fmt = {"numberFormat": {"pattern": pattern}}
        cells.setdefault(title, {})[cell] = (
            {} if pattern == "General" else {"userEnteredFormat": fmt}
        )
    for title, sheet in want["sheets"].items():
        for cell, (strict, kind_, values) in sheet["validations"].items():
            condition = {
                "type": kind_,
                "values": [{"userEnteredValue": v} for v in values],
            }
            rule = {"strict": strict, "condition": condition}
            cells.setdefault(title, {}).setdefault(cell, {})["dataValidation"] = rule
    if kind == "ledger":
        ledger = cells[spec.SHEET_LEDGER]
        ledger.setdefault("C1001", {})["userEnteredValue"] = {"stringValue": "001"}
        ledger["G1001"] = {"userEnteredValue": {"numberValue": 1}}

    def block(title, table):
        data = []
        for cell, value in table.items():
            col, row = coordinate_from_string(cell)
            data.append(
                {
                    "startRow": row - 1,
                    "startColumn": column_index_from_string(col) - 1,
                    "rowData": [{"values": [value]}],
                }
            )
        return {"properties": {"title": title}, "data": data}

    cells_raw = {"sheets": [block(t, c) for t, c in cells.items()]}
    layout = {"sheets": []}
    for title, w in want["layout"].items():
        rows = [{} for _ in range(max(int(r) for r in w["rowHeights"]))]
        for r, px in w["rowHeights"].items():
            rows[int(r) - 1] = {"pixelSize": px}
        cols = [{} for _ in range(26)]
        for c in w["hiddenColumns"]:
            cols[fixups.column_index(c)] = {"hiddenByUser": True}
        layout["sheets"].append(
            {
                "properties": {"title": title},
                "data": [{"rowMetadata": rows, "columnMetadata": cols}],
            }
        )
    charts = samples = None
    if kind == "study":
        samples = _reads(fixups.sample_ranges())
        replies = []
        for row, col, n, _, dotted in want["charts"]:
            series = [
                {"colorStyle": {}, "lineStyle": {"type": "DOTTED"}}
                for _ in range(dotted)
            ] + [{"colorStyle": {}} for _ in range(n - dotted)]
            position = {"anchorCell": {"rowIndex": row, "columnIndex": col}}
            chart = {
                "spec": {"basicChart": {"series": series}},
                "position": {"overlayPosition": position},
            }
            replies.append({"addChart": {"chart": chart}})
        charts = {"replies": [{}, *replies]}
    return want, props, cells_raw, layout, charts, samples


@pytest.mark.parametrize("kind", ["study", "ledger"])
def test_after_from_raw_matches_the_definition_when_google_did_everything(kind):
    """定義どおりの生の応答から組んだ JSON が照合を通る（読み方と照らし方の往復）。"""
    want, props, cells, layout, charts, samples = _raw_from_definition(kind)
    after = fr.build_after(kind, props, cells, layout, charts, samples)
    assert fixups.check_readback(want, after) == []


def test_round_trip_catches_each_drift_in_the_raw_study():
    want, props, cells, layout, charts, samples = _raw_from_definition("study")
    report = next(s for s in props["sheets"] if s["properties"]["title"] == "Report")
    report["charts"] *= 2  # 2 段目を 2 回送った（図が 8 つ）
    rules = report["conditionalFormats"]
    rules[0]["booleanRule"]["format"], rules[2]["booleanRule"]["format"] = (
        rules[2]["booleanRule"]["format"],
        rules[0]["booleanRule"]["format"],
    )  # PASS と FAIL の色が入れ替わった
    config = next(s for s in cells["sheets"] if s["properties"]["title"] == "Config")
    for row in (r for b in config["data"] for r in b["rowData"]):
        for value in row.get("values", []):
            rule = value.get("dataValidation", {})
            if rule.get("condition", {}).get("type") == "ONE_OF_LIST":
                rule["condition"]["values"] = rule["condition"]["values"][:1]
    charts["replies"][1], charts["replies"][4] = (
        charts["replies"][4],
        charts["replies"][1],
    )
    shown = next(s for s in layout["sheets"] if s["properties"]["title"] == "Report")
    shown["data"][0]["columnMetadata"] = []  # 隠す列が見えた
    one = {"userEnteredValue": {"numberValue": 1}}  # Input!B4 に見本が残った
    samples = _reads(fixups.sample_ranges(), {fixups.sample_ranges()[0]: one})
    problems = fixups.check_readback(
        want, fr.build_after("study", props, cells, layout, charts, samples)
    )
    heads = [
        "見本のデータが残っている",
        "図の [行・列",
        "Report: 図の数",
        "Report: 条件付き書式",
        "Config!B4: 入力規則",
        "Config!B20: 入力規則",
        "Config!B21: 入力規則",
        "Config!B25: 入力規則",
        "Report: 隠す列",
    ]
    for head in heads:
        assert any(p.startswith(head) for p in problems), (head, problems)
    assert len(problems) == len(heads)


def test_chart_counts_come_from_the_add_chart_reply():
    series = [
        {"colorStyle": {}, "lineStyle": {"type": "DOTTED"}},
        {"colorStyle": {}},
        {},
    ]
    chart = {
        "spec": {"basicChart": {"series": series}},
        "position": {"overlayPosition": {"anchorCell": {"rowIndex": 32}}},
    }
    reply = {"replies": [{}, {"addChart": {"chart": chart}}]}
    assert fr._chart_counts(reply) == [[32, 0, 3, 2, 1]]


def test_names_follow_the_fixups_definition(monkeypatch):
    before = fr.readback_name("study")
    assert before == fr.readback_name("study")
    monkeypatch.setattr(fixups, "CHARTS", fixups.CHARTS[:3])
    assert fr.readback_name("study") != before
    assert fr.readback_name("ledger").startswith("fixups-ledger-ja-")


def test_cli_ranges_lists_what_to_read(capsys):
    assert fr.main(["ranges", "--file", "ledger"]) == 0
    out = json.loads(capsys.readouterr().out)
    assert out["samples"] is None
    assert "Ledger!C1001" in out["cells"]["ranges"]
    assert out["layout"]["ranges"] == fixups.layout_ranges(fr.workbook("ledger"))


def test_study_after_needs_the_sample_read_and_the_cells_read_skips_the_input_body():
    _, props, cells, layout, charts, _ = _raw_from_definition("study")
    with pytest.raises(fr.RawError, match="--samples"):
        fr.build_after("study", props, cells, layout, charts, None)
    read = fixups.readback_ranges(fr.workbook("study"), kind="study")
    assert not any(":" in name for name in read)  # 範囲は読まない（角のセルだけ）


def test_after_refuses_a_sample_read_without_the_sample_sheets():
    _, props, cells, layout, charts, _ = _raw_from_definition("study")
    with pytest.raises(fr.RawError, match="見本の範囲を読んでいない"):
        fr.build_after("study", props, cells, layout, charts, {"sheets": []})
    shifted = _reads(["Input!A1", *fixups.sample_ranges()[1:]])  # 別の範囲を読んだ
    with pytest.raises(fr.RawError, match="見本の範囲を読んでいない"):
        fr.build_after("study", props, cells, layout, charts, shifted)
    cells["sheets"] = [
        s for s in cells["sheets"] if s["properties"]["title"] != "Report"
    ]
    with pytest.raises(fr.RawError, match="表示形式のセルを読んでいない"):
        fr.build_after(
            "study", props, cells, layout, charts, _reads(fixups.sample_ranges())
        )


def test_meta_refuses_a_ledger_that_is_no_longer_fresh():
    wb = fr.workbook("ledger")
    pre = {
        "sheets": [
            {
                "properties": {
                    "title": t,
                    "sheetId": i,
                    "gridProperties": {"rowCount": 2001},
                }
            }
            for i, t in enumerate(wb.sheetnames)
        ]
    }
    with pytest.raises(fr.RawError, match="Ledger の行数が 2001"):
        fr.build_meta("ledger", pre, None)
    for sheet in pre["sheets"]:
        sheet["properties"]["gridProperties"]["rowCount"] = 1000
    assert fr.build_meta("ledger", pre, None)["sheets"]["Ledger"]["sheetId"] == 0


def test_a_rule_with_an_extra_range_is_drift():
    want, props, cells, layout, charts, samples = _raw_from_definition("study")
    report = next(s for s in props["sheets"] if s["properties"]["title"] == "Report")
    rule = report["conditionalFormats"][0]
    rule["ranges"].append(dict(rule["ranges"][0], startRowIndex=40, endRowIndex=41))
    problems = fixups.check_readback(
        want, fr.build_after("study", props, cells, layout, charts, samples)
    )
    assert [p.split(":")[0] for p in problems] == ["Report"]


def test_partial_read_keeps_unread_cells_as_drift():
    want, props, cells, layout, _charts, _samples = _raw_from_definition("ledger")
    cells["sheets"] = [
        s for s in cells["sheets"] if s["properties"]["title"] != "Latest"
    ]
    with pytest.raises(fr.RawError, match="表示形式のセル"):
        fr.build_after("ledger", props, cells, layout, None)
    after = fr.build_after("ledger", props, cells, layout, None, partial=True)
    assert any(
        p.startswith("表示形式 Latest!A4") for p in fixups.check_readback(want, after)
    )


def test_after_refuses_a_sample_read_of_only_the_corner_cells():
    _, props, cells, layout, charts, _ = _raw_from_definition("study")
    corners = _reads([n.split(":")[0] for n in fixups.sample_ranges()])
    with pytest.raises(fr.RawError, match="全部は読んでいない"):
        fr.build_after("study", props, cells, layout, charts, corners)
