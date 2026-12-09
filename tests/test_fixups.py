"""台帳の後直し（src/fixups.ledger_requests）。"""

from __future__ import annotations

import re

from src import fixups, formulas, spec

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
