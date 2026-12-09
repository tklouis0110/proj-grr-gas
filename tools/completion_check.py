"""完成物（台帳 1・調査の雛形 1）の読み戻しを定義と照らす（spec §6 の P4 の出口「完成物の読み戻し」）。

後直しの読み戻しを、生の応答から `tools.fixups_readback.build_after` で組み（読みのファイルと
組んだ JSON が食い違わないように、ここで組む）、`src.fixups.check_readback` で照らす。台帳は、行 1001 に確かめの値が無いこと（完成の台帳には書かない。P2b の Ruling）を見る。
加えて、P2b・P3 の Ruling で P4 に回したもの:

- 生の応答がどれも、そのファイルの spreadsheetId を持つ（別のファイルの応答を写していない）
- 入力規則の案内の文（inputMessage。題とエラーの文）と showCustomUi が生成器の定義と同じ
- 雛形のメモの文が実行時スクリプトの定数（ja）と同じ（違うと GAS が利用者の文と読んで言語を当てない）
- 生成器のブックの名前付き範囲が全部あり、同じシートの同じ番地を指す
- 雛形の CFG_LEDGER_URL が台帳の URL で、`gas/Logic.js` の ledgerIdFromUrl が台帳の ID を返す
- 台帳の Ledger のデータの行（2〜2001 行）に値が無い
- 生の応答にメールの形・ouid・owner が無い

    python -m tools.completion_check reads --file study
    python -m tools.completion_check check --dir <dir> --study-id <ID> --ledger-id <ID>

`reads` は読む範囲と fields（どれも spreadsheetId を含む）を出す。<dir> に置くもの（Sheets の
接続の応答をそのまま。`{"content": …}` の包みはあってよい）は `RAW_FILES`（`<kind>.<名前>.json`）。
`study.reply2.json` は雛形の 2 段目（図）を送った `update_spreadsheet` の応答（図の系列を数える）。
"""

from __future__ import annotations

import argparse
import functools
import json
import re
import subprocess
import sys
from collections.abc import Sequence
from pathlib import Path

from openpyxl.utils import get_column_letter, range_boundaries

from src import fixups, gas_constants, spec
from tools import fixups_readback as fr

REPO = Path(__file__).resolve().parent.parent
LOGIC = REPO / "gas" / "Logic.js"
LANGUAGE = fr.LANGUAGE
LEDGER_URL = "https://docs.google.com/spreadsheets/d/{}/edit"
# 生成器のブックは組むのに秒かかる（照らしの中で何度も使う。変えない）
workbook = functools.cache(fr.workbook)
PRIVATE = re.compile(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|ouid|"owner')

GRID = ["sheets.properties.title", "sheets.data.startRow", "sheets.data.startColumn"]
MESSAGE_FIELDS = [
    "spreadsheetId",
    *GRID,
    "sheets.data.rowData.values.note",
    "sheets.data.rowData.values.dataValidation.inputMessage",
    "sheets.data.rowData.values.dataValidation.showCustomUi",
]
NAME_FIELDS = [
    "spreadsheetId",
    "namedRanges.name",
    "namedRanges.range",
    "sheets.properties.sheetId",
    "sheets.properties.title",
]
VALUE_FIELDS = ["spreadsheetId", *GRID, "sheets.data.rowData.values.userEnteredValue"]
# 空のセルの rowData は省かれるので、Ledger の行は範囲の広さを行と列の metadata の数で確かめる
ROWS_FIELDS = [
    *VALUE_FIELDS,
    "sheets.data.rowMetadata.pixelSize",
    "sheets.data.columnMetadata.pixelSize",
]

# 読みの名前 → 置くファイル（<kind>.<名前>.json）。どれも spreadsheetId を照らす
RAW_FILES = {
    "study": (
        "props",
        "cells",
        "layout",
        "samples-after",
        "reply2",
        "messages",
        "names",
        "url",
    ),
    "ledger": ("props", "cells", "layout", "messages", "names", "rows"),
}


def ledger_rows_range() -> str:
    """台帳の Ledger のデータの行の全部（見出しの次の行から後直しが広げた最後の行まで）。"""
    last = get_column_letter(len(spec.LEDGER_COLUMNS))
    return f"{spec.SHEET_LEDGER}!A2:{last}{fixups.LEDGER_ROW_COUNT}"


def ledger_url_cell() -> str:
    cell = next(i.cell for i in spec.CONFIG_ITEMS if i.key == "CFG_LEDGER_URL")
    return f"{spec.SHEET_CONFIG}!{cell}"


def note_ranges(kind: str) -> list[str]:
    if kind != "study":
        return []
    return [
        f"{box['sheet']}!{get_column_letter(box['column'])}{box['row']}:"
        f"{get_column_letter(box['column'] + box['columns'] - 1)}"
        f"{box['row'] + box['rows'] - 1}"
        for box in gas_constants.constants()["notes"]
    ]


def message_cells(wb) -> dict[str, tuple[str | None, bool]]:
    """入力規則の左上と右下 → (案内の文, showCustomUi)。後直しが送る定義（`fixups`）と同じ。"""
    out = {}
    for ws in wb.worksheets:
        for validation, target in fixups.validation_targets(ws):
            message = fixups.validation_message(validation) or None
            for corner in fixups._corners(target):
                out[f"{ws.title}!{corner}"] = (message, validation.type == "list")
    return out


def reads(kind: str) -> dict:
    """完成物で読むもの（範囲と fields）。after の元の 4 つは fixups_readback と同じ範囲。"""
    wb = workbook(kind)
    out = {
        "props": {"fields": ["spreadsheetId", *fr.PROPS_FIELDS]},
        "cells": {
            "ranges": fixups.readback_ranges(wb, kind=kind),
            "fields": ["spreadsheetId", *fr.CELL_FIELDS],
        },
        "layout": {
            "ranges": fixups.layout_ranges(wb),
            "fields": ["spreadsheetId", *fr.LAYOUT_FIELDS],
        },
        "messages": {
            "ranges": [*message_cells(wb), *note_ranges(kind)],
            "fields": MESSAGE_FIELDS,
        },
        "names": {"fields": NAME_FIELDS},
    }
    if kind == "study":
        out["samples-after"] = {
            "ranges": fixups.sample_ranges(),
            "fields": ["spreadsheetId", *fr.SAMPLE_FIELDS],
        }
        out["url"] = {"ranges": [ledger_url_cell()], "fields": VALUE_FIELDS}
    else:
        out["rows"] = {"ranges": [ledger_rows_range()], "fields": ROWS_FIELDS}
    return out


def ledger_id_by_logic(url: str) -> str | None:
    """`gas/Logic.js` の ledgerIdFromUrl（転記が台帳を開く ID）。node で呼ぶ。"""
    script = (
        "const L = require(process.argv[1]);"
        "process.stdout.write(JSON.stringify(L.ledgerIdFromUrl(process.argv[2])));"
    )
    done = subprocess.run(
        ["node", "-e", script, str(LOGIC), url],
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(done.stdout)


def _expected(kind: str) -> dict:
    expected = fixups.expected_summary(workbook(kind), kind=kind, language=LANGUAGE)
    if kind == "ledger":
        # 完成の台帳には確かめの値を書かない（行 1001 は空のまま）
        expected["textProbe"] = dict.fromkeys(fixups.TEXT_PROBE_READ)
    return expected


def _check_messages(kind: str, raw: dict) -> list[str]:
    wb = workbook(kind)
    table = fr.cell_table(raw)
    want = message_cells(wb)
    problems = []
    try:
        fr._require_read(raw, list(want) + note_ranges(kind), "案内の文とメモのセル")
    except fr.RawError as exc:
        return [str(exc)]
    for name, (message, custom) in want.items():
        title, _, cell = name.partition("!")
        rule = table.get(title, {}).get(cell, {}).get("dataValidation")
        if rule is None:
            problems.append(f"入力規則が無い: {name}")
            continue
        got = (rule.get("inputMessage"), bool(rule.get("showCustomUi", False)))
        if got != (message, custom):
            problems.append(
                f"案内の文・showCustomUi {name}: {got!r}（定義は {(message, custom)!r}）"
            )
    if kind == "study":
        constants = gas_constants.constants()
        for box in constants["notes"]:
            for row, column, text in box["cells"]:
                cell = f"{get_column_letter(column)}{row}"
                got = table.get(box["sheet"], {}).get(cell, {}).get("note")
                if got != constants["texts"][text][0]:
                    problems.append(f"メモ {box['sheet']}!{cell}: {got!r}")
    return problems


def _cell_value(raw: dict, name: str):
    title, _, cell = name.partition("!")
    return fr._value(fr.cell_table(raw).get(title, {}).get(cell, {}))


def check(folder: Path, study_id: str, ledger_id: str) -> list[str]:
    """完成物の読み戻しの食い違いの文の列（空なら合格）。"""
    problems = []
    if study_id == ledger_id:
        problems.append("雛形と台帳の ID が同じ")
    ids = {"study": study_id, "ledger": ledger_id}
    raws: dict[str, dict[str, dict]] = {}
    for kind, names in RAW_FILES.items():
        raws[kind] = {}
        for name in names:
            path = folder / f"{kind}.{name}.json"
            if not path.exists():
                problems.append(f"読みが無い: {path.name}")
                continue
            text = path.read_text(encoding="utf-8")
            if PRIVATE.search(text):
                problems.append(f"メールの形・ouid・owner がある: {path.name}")
            raw = fr.load_raw(json.loads(text))
            raws[kind][name] = raw
            if raw.get("spreadsheetId") != ids[kind]:
                problems.append(
                    f"{path.name} の spreadsheetId {raw.get('spreadsheetId')!r}"
                    f"（{kind} は {ids[kind]!r}）"
                )
    for kind in RAW_FILES:
        got = raws[kind]
        problems += [f"{kind}: {p}" for p in _check_after(kind, got)]
        if "messages" in got:
            problems += [f"{kind}: {p}" for p in _check_messages(kind, got["messages"])]
        if "names" in got:
            problems += [f"{kind}: {p}" for p in _check_names(kind, got["names"])]
    if "url" in raws["study"]:
        problems += _check_url(raws["study"]["url"], ledger_id)
    if "rows" in raws["ledger"]:
        problems += _check_rows(raws["ledger"]["rows"])
    return problems


def _check_after(kind: str, got: dict[str, dict]) -> list[str]:
    """生の応答から後直しの読み戻しを組んで、定義と照らす（台帳は行 1001 が空）。"""
    need = ["props", "cells", "layout"] + (
        ["samples-after", "reply2"] if kind == "study" else []
    )
    if any(name not in got for name in need):
        return []  # 読みが無いことは check が出している
    if kind == "ledger":
        probes = [f"{spec.SHEET_LEDGER}!{cell}" for cell in fixups.TEXT_PROBE_READ]
        try:
            fr._require_read(got["cells"], probes, "行 1001 のセル")
        except fr.RawError as exc:
            return [str(exc)]
    try:
        after = fr.build_after(
            kind,
            got["props"],
            got["cells"],
            got["layout"],
            got.get("reply2"),
            got.get("samples-after"),
        )
    except fr.RawError as exc:
        return [f"読み戻しを組めない: {exc}"]
    return fixups.check_readback(_expected(kind), after)


def _a1(sheet: str, min_col: int, min_row: int, max_col: int, max_row: int) -> str:
    return (
        f"{sheet}!{get_column_letter(min_col)}{min_row}:"
        f"{get_column_letter(max_col)}{max_row}"
    )


def _check_names(kind: str, raw: dict) -> list[str]:
    """名前付き範囲が全部あり、生成器のブックと同じシートの同じ番地を指す。"""
    titles = {
        s["properties"].get("sheetId", 0): s["properties"]["title"]
        for s in raw.get("sheets", [])
    }
    have = {}
    for named in raw.get("namedRanges", []):
        grid = named.get("range", {})
        have[named["name"]] = _a1(
            titles.get(grid.get("sheetId", 0), "?"),
            grid.get("startColumnIndex", 0) + 1,
            grid.get("startRowIndex", 0) + 1,
            grid.get("endColumnIndex", 0),
            grid.get("endRowIndex", 0),
        )
    problems = []
    for name, defined in sorted(workbook(kind).defined_names.items()):
        sheet, _, area = defined.attr_text.rpartition("!")
        want = _a1(sheet.strip("'"), *range_boundaries(area.replace("$", "")))
        if name not in have:
            problems.append(f"名前付き範囲が無い: {name}")
        elif have[name] != want:
            problems.append(f"名前付き範囲 {name}: {have[name]}（定義は {want}）")
    return problems


def _check_url(raw: dict, ledger_id: str) -> list[str]:
    try:
        fr._require_read(raw, [ledger_url_cell()], "CFG_LEDGER_URL のセル")
    except fr.RawError as exc:
        return [str(exc)]
    url = _cell_value(raw, ledger_url_cell())
    if url != LEDGER_URL.format(ledger_id):
        return [f"雛形の CFG_LEDGER_URL {url!r}（台帳の URL でない）"]
    if ledger_id_by_logic(url) != ledger_id:
        return ["Logic.ledgerIdFromUrl が台帳の ID を返さない"]
    return []


def _check_rows(raw: dict) -> list[str]:
    """台帳の Ledger のデータの行に値が無い（範囲の全部を読んだことも確かめる）。"""
    try:
        fr._require_read(raw, [ledger_rows_range()], "台帳の Ledger の行")
    except fr.RawError as exc:
        return [str(exc)]
    filled = sorted(fr.cell_table(raw).get(spec.SHEET_LEDGER, {}))
    if filled:
        return [f"台帳の Ledger に値がある: {filled[:10]}"]
    # 値が無いと読むのは、範囲の全部を読んだときだけ（空のセルの rowData は省かれる）
    try:
        fr._require_whole(raw, [ledger_rows_range()])
    except fr.RawError as exc:
        return [f"台帳の Ledger の行を全部は読んでいない: {exc}"]
    return []


# --- CLI ----------------------------------------------------------------


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="python -m tools.completion_check")
    sub = parser.add_subparsers(dest="command", required=True)
    read = sub.add_parser("reads", help="読む範囲と fields を出す")
    read.add_argument("--file", choices=tuple(fixups.BUILDERS), required=True)
    checker = sub.add_parser("check")
    checker.add_argument("--dir", type=Path, required=True)
    checker.add_argument("--study-id", required=True)
    checker.add_argument("--ledger-id", required=True)
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = _parser().parse_args(argv)
    if args.command == "reads":
        print(json.dumps(reads(args.file), ensure_ascii=False, indent=1))
        return 0
    try:
        problems = check(args.dir, args.study_id, args.ledger_id)
    except (fr.RawError, OSError, ValueError, subprocess.CalledProcessError) as exc:
        print(f"照らせませんでした: {exc}", file=sys.stderr)
        return 2
    for problem in problems:
        print(f"X {problem}")
    print(
        "完成物の読み戻し: 定義と同じ"
        if not problems
        else f"完成物の読み戻し: 食い違い {len(problems)} 件"
    )
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main())
