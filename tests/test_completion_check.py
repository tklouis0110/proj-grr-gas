"""完成物の読み戻しの照らし（tools.completion_check）。応答は定義から組んだ偽物で、1 つずつ壊す。

生の応答から読み戻しを組む `fixups_readback.build_after` は P2b の試験が守るので、ここでは偽物に
替え（組んだ読み戻しを返す）、渡された応答がその読みのファイルであることを見る。

本物の完成物の読みは P4 の Task 3 で照らす（repo に置かない。ID とメールの形を持ち込まない）。
"""

from __future__ import annotations

import copy
import json

import pytest
from openpyxl.utils import get_column_letter, range_boundaries
from openpyxl.utils.cell import column_index_from_string, coordinate_from_string

from src import fixups, gas_constants
from tools import completion_check as cc
from tools import fixups_readback as fr

STUDY_ID = "S" * 30
LEDGER_ID = "L" * 30


def _cell_block(title: str, cell: str, value: dict) -> dict:
    letters, row = coordinate_from_string(cell)
    return {
        "properties": {"title": title},
        "data": [
            {
                "startRow": row - 1,
                "startColumn": column_index_from_string(letters) - 1,
                "rowData": [{"values": [value]}] if value else [],
            }
        ],
    }


def _messages(kind: str) -> dict:
    """セルごとに 1 つの値（本物は同じセルを 2 回読めば、どちらも入力規則とメモを持つ）。"""
    cells: dict[tuple[str, str], dict] = {}
    for name, (message, custom) in cc.message_cells(cc.workbook(kind)).items():
        title, _, cell = name.partition("!")
        rule = {"condition": {"type": "CUSTOM_FORMULA"}}
        if message is not None:
            rule["inputMessage"] = message
        if custom:
            rule["showCustomUi"] = True
        cells.setdefault((title, cell), {})["dataValidation"] = rule
    if kind == "study":
        c = gas_constants.constants()
        for box in c["notes"]:
            for row, column, text in box["cells"]:
                cell = f"{get_column_letter(column)}{row}"
                cells.setdefault((box["sheet"], cell), {})["note"] = c["texts"][text][0]
    sheets = [_cell_block(title, cell, value) for (title, cell), value in cells.items()]
    return {
        "spreadsheetId": STUDY_ID if kind == "study" else LEDGER_ID,
        "sheets": sheets,
    }


def _after(kind: str) -> dict:
    after = copy.deepcopy(cc._expected(kind))
    after["numberFormats"] = {
        c: (None if v == "General" else v) for c, v in after["numberFormats"].items()
    }
    return after


def _names(kind: str) -> dict:
    """生成器のブックの名前を、Google の GridRange の形で（シートの ID はシートの順）。"""
    wb = cc.workbook(kind)
    sheet_ids = {title: index for index, title in enumerate(wb.sheetnames)}
    ranges = []
    for name, defined in wb.defined_names.items():
        sheet, _, area = defined.attr_text.rpartition("!")
        min_col, min_row, max_col, max_row = range_boundaries(area.replace("$", ""))
        ranges.append(
            {
                "name": name,
                "range": {
                    "sheetId": sheet_ids[sheet.strip("'")],
                    "startRowIndex": min_row - 1,
                    "endRowIndex": max_row,
                    "startColumnIndex": min_col - 1,
                    "endColumnIndex": max_col,
                },
            }
        )
    sheets = [{"properties": {"sheetId": i, "title": t}} for t, i in sheet_ids.items()]
    return {"namedRanges": ranges, "sheets": sheets}


def _write_good(folder) -> None:
    for kind, names in cc.RAW_FILES.items():
        sid = STUDY_ID if kind == "study" else LEDGER_ID
        for name in names:
            raw: dict = {"spreadsheetId": sid}
            if name == "messages":
                raw = _messages(kind)
            elif name == "names":
                raw.update(_names(kind))
            elif name == "url":
                title, _, cell = cc.ledger_url_cell().partition("!")
                url = cc.LEDGER_URL.format(LEDGER_ID)
                raw["sheets"] = [
                    _cell_block(title, cell, {"userEnteredValue": {"stringValue": url}})
                ]
            elif name == "rows":
                raw["sheets"] = [_cell_block("Ledger", "A2", {})]
                block = raw["sheets"][0]["data"][0]
                block["rowMetadata"] = [{"pixelSize": 21}] * 2000
                block["columnMetadata"] = [{"pixelSize": 100}] * 27
            elif name == "cells" and kind == "ledger":
                raw["sheets"] = [
                    _cell_block("Ledger", cell, {}) for cell in fixups.TEXT_PROBE_READ
                ]
            (folder / f"{kind}.{name}.json").write_text(
                json.dumps({"content": raw}, ensure_ascii=False), encoding="utf-8"
            )


def _edit(folder, file: str, change) -> None:
    path = folder / file
    data = json.loads(path.read_text(encoding="utf-8"))
    change(data.get("content", data))
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")


@pytest.fixture
def built(monkeypatch):
    """build_after の偽物。組んだ読み戻しを kind ごとに返し、受けた応答を残す。"""
    state = {"after": {k: _after(k) for k in cc.RAW_FILES}, "calls": []}

    def fake(kind, props, cells, layout, charts, samples=None, *, partial=False):
        state["calls"].append((kind, props, cells, layout, charts, samples, partial))
        return copy.deepcopy(state["after"][kind])

    monkeypatch.setattr(fr, "build_after", fake)
    return state


@pytest.fixture
def good(tmp_path, built):
    assert built["calls"] == []  # 偽の build_after を先に置く
    _write_good(tmp_path)
    return tmp_path


def test_after_is_built_from_the_reads(good, built):
    assert cc.check(good, STUDY_ID, LEDGER_ID) == []
    study, ledger = sorted(built["calls"], key=lambda c: c[0] != "study")
    assert study[0] == "study" and ledger[0] == "ledger"
    assert study[4]["spreadsheetId"] == STUDY_ID  # 2 段目の応答
    assert study[5] is not None and ledger[4] is None and ledger[5] is None
    assert not study[6] and not ledger[6]  # 感度の版（partial）で組まない


def test_good_completion_passes(good):
    assert cc.check(good, STUDY_ID, LEDGER_ID) == []


def test_cli_says_same_and_exits_zero(good, capsys):
    code = cc.main(
        ["check", "--dir", str(good), "--study-id", STUDY_ID, "--ledger-id", LEDGER_ID]
    )
    assert code == 0
    assert capsys.readouterr().out.strip() == "完成物の読み戻し: 定義と同じ"


def test_probe_value_in_row_1001_fails(good, built):
    """完成の台帳に確かめの値（行 1001 の「001」）があれば赤。"""

    built["after"]["ledger"]["textProbe"] = dict(fixups.TEXT_PROBE_READ)
    problems = cc.check(good, STUDY_ID, LEDGER_ID)
    assert any(p.startswith("ledger: 行 1001") for p in problems), problems


def test_value_in_ledger_rows_fails(good):
    def change(raw):
        raw["sheets"] = [
            _cell_block("Ledger", "A2", {"userEnteredValue": {"stringValue": "001"}})
        ]

    _edit(good, "ledger.rows.json", change)
    assert cc.check(good, STUDY_ID, LEDGER_ID) == ["台帳の Ledger に値がある: ['A2']"]


def test_response_of_another_file_fails(good):
    def change(raw):
        raw["spreadsheetId"] = LEDGER_ID

    _edit(good, "study.cells.json", change)
    problems = cc.check(good, STUDY_ID, LEDGER_ID)
    assert problems == [
        f"study.cells.json の spreadsheetId {LEDGER_ID!r}（study は {STUDY_ID!r}）"
    ]


def test_missing_read_fails(good):
    (good / "study.names.json").unlink()
    assert cc.check(good, STUDY_ID, LEDGER_ID) == ["読みが無い: study.names.json"]


def test_input_message_differs_fails(good):
    def change(raw):
        for sheet in raw["sheets"]:
            rule = sheet["data"][0]["rowData"][0]["values"][0].get("dataValidation")
            if rule and "inputMessage" in rule:
                rule["inputMessage"] += "x"
                return

    _edit(good, "study.messages.json", change)
    problems = cc.check(good, STUDY_ID, LEDGER_ID)
    assert len(problems) == 1 and problems[0].startswith(
        "study: 案内の文・showCustomUi"
    )


def test_custom_ui_dropped_fails(good):
    def change(raw):
        for sheet in raw["sheets"]:
            rule = sheet["data"][0]["rowData"][0]["values"][0].get("dataValidation")
            if rule and rule.get("showCustomUi"):
                del rule["showCustomUi"]
                return

    _edit(good, "ledger.messages.json", change)
    problems = cc.check(good, STUDY_ID, LEDGER_ID)
    assert len(problems) == 1 and problems[0].startswith(
        "ledger: 案内の文・showCustomUi"
    )


def test_note_differs_fails(good):
    def change(raw):
        for sheet in raw["sheets"]:
            value = sheet["data"][0]["rowData"][0]["values"][0]
            if "note" in value:
                value["note"] = "利用者の文"
                return

    _edit(good, "study.messages.json", change)
    problems = cc.check(good, STUDY_ID, LEDGER_ID)
    assert len(problems) == 1 and problems[0].startswith("study: メモ ")


def test_unread_message_cell_fails(good):
    def change(raw):
        raw["sheets"] = raw["sheets"][1:]

    _edit(good, "study.messages.json", change)
    problems = cc.check(good, STUDY_ID, LEDGER_ID)
    assert problems and problems[0].startswith(
        "study: 案内の文とメモのセルを読んでいない"
    )


def test_missing_named_range_fails(good):
    def change(raw):
        raw["namedRanges"] = [n for n in raw["namedRanges"] if n["name"] != "R_VERDICT"]

    _edit(good, "study.names.json", change)
    assert cc.check(good, STUDY_ID, LEDGER_ID) == [
        "study: 名前付き範囲が無い: R_VERDICT"
    ]


def test_ledger_url_of_another_file_fails(good):
    def change(raw):
        value = raw["sheets"][0]["data"][0]["rowData"][0]["values"][0]
        value["userEnteredValue"]["stringValue"] = cc.LEDGER_URL.format(STUDY_ID)

    _edit(good, "study.url.json", change)
    problems = cc.check(good, STUDY_ID, LEDGER_ID)
    assert len(problems) == 1 and problems[0].startswith("雛形の CFG_LEDGER_URL")


def test_private_text_in_a_response_fails(good):
    def change(raw):
        raw["owner"] = "x"

    _edit(good, "ledger.props.json", change)
    assert cc.check(good, STUDY_ID, LEDGER_ID) == [
        "メールの形・ouid・owner がある: ledger.props.json"
    ]


def test_same_ids_fail(good):
    assert "雛形と台帳の ID が同じ" in cc.check(good, STUDY_ID, STUDY_ID)


def test_logic_reads_the_ledger_id_from_the_url():
    assert cc.ledger_id_by_logic(cc.LEDGER_URL.format(LEDGER_ID)) == LEDGER_ID


def test_p2b_readback_before_fixups_fails_the_check(good, built):
    """感度: 変換しただけのファイルの読み戻し（P2b の before）を置くと赤になる。"""
    for kind in ("study", "ledger"):
        before = fr.readback_path(kind, "before").read_text(encoding="utf-8")
        built["after"][kind] = json.loads(before)
    problems = cc.check(good, STUDY_ID, LEDGER_ID)
    assert any(p.startswith("study: タイムゾーン") for p in problems)
    assert any(p.startswith("ledger: Ledger: 行数") for p in problems)


def test_reads_carry_spreadsheet_id_and_the_extra_ranges():
    study, ledger = cc.reads("study"), cc.reads("ledger")
    for got in (study, ledger):
        assert all(r["fields"][0] == "spreadsheetId" for r in got.values())
    assert set(study) == set(cc.RAW_FILES["study"]) - {"reply2"}
    assert set(ledger) == set(cc.RAW_FILES["ledger"])
    assert study["url"]["ranges"] == ["Config!B28"]
    assert ledger["rows"]["ranges"] == ["Ledger!A2:AA2001"]
    assert "Config!B4:B28" in study["messages"]["ranges"]


def test_unread_ledger_rows_fail(good):
    """Ledger の行を読んでいない（ranges の付け忘れ・別のシート）なら「空」と読まない。"""

    def change(raw):
        raw["sheets"] = []

    _edit(good, "ledger.rows.json", change)
    problems = cc.check(good, STUDY_ID, LEDGER_ID)
    assert len(problems) == 1 and "台帳の Ledger の行を読んでいない" in problems[0]


def test_truncated_ledger_rows_fail(good):
    """Ledger の行を範囲の一部だけ読んだ（空のセルの rowData は省かれる）なら「空」と読まない。"""

    def change(raw):
        block = raw["sheets"][0]["data"][0]
        block["rowMetadata"] = block["rowMetadata"][:999]

    _edit(good, "ledger.rows.json", change)
    problems = cc.check(good, STUDY_ID, LEDGER_ID)
    assert (
        len(problems) == 1 and "台帳の Ledger の行を全部は読んでいない" in problems[0]
    )


def test_reads_of_ledger_rows_ask_for_the_size():
    fields = cc.reads("ledger")["rows"]["fields"]
    assert "sheets.data.rowMetadata.pixelSize" in fields
    assert "sheets.data.columnMetadata.pixelSize" in fields


def test_unread_row_1001_cells_fail(good):
    def change(raw):
        raw["sheets"] = raw["sheets"][:1]

    _edit(good, "ledger.cells.json", change)
    problems = cc.check(good, STUDY_ID, LEDGER_ID)
    assert len(problems) == 1 and "行 1001 のセルを読んでいない" in problems[0]


def test_unread_url_cell_fails(good):
    def change(raw):
        raw["sheets"] = []

    _edit(good, "study.url.json", change)
    problems = cc.check(good, STUDY_ID, LEDGER_ID)
    assert len(problems) == 1 and "CFG_LEDGER_URL のセルを読んでいない" in problems[0]


def test_reply_of_another_file_fails(good):
    def change(raw):
        raw["spreadsheetId"] = "X" * 30

    _edit(good, "study.reply2.json", change)
    problems = cc.check(good, STUDY_ID, LEDGER_ID)
    assert len(problems) == 1 and problems[0].startswith("study.reply2.json の")


def test_named_range_pointing_elsewhere_fails(good):
    def change(raw):
        for named in raw["namedRanges"]:
            if named["name"] == "CFG_LEDGER_URL":
                named["range"]["startRowIndex"] += 1
                named["range"]["endRowIndex"] += 1

    _edit(good, "study.names.json", change)
    assert cc.check(good, STUDY_ID, LEDGER_ID) == [
        "study: 名前付き範囲 CFG_LEDGER_URL: Config!B29:B29（定義は Config!B28:B28）"
    ]


def test_after_that_cannot_be_built_fails(good, monkeypatch):
    def broken(*_args, **_kwargs):
        raise fr.RawError("表示形式のセルを読んでいない")

    monkeypatch.setattr(fr, "build_after", broken)
    problems = cc.check(good, STUDY_ID, LEDGER_ID)
    assert problems == [
        "study: 読み戻しを組めない: 表示形式のセルを読んでいない",
        "ledger: 読み戻しを組めない: 表示形式のセルを読んでいない",
    ]
