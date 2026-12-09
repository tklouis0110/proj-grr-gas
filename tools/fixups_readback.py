"""後直しの前後に Google から読んだ生の応答から、`src.fixups` に渡す JSON を組む。

どのセル・どの範囲を読むかは `src.fixups` の定義（`readback_ranges`・`layout_ranges`・
`sample_ranges`）が決める。ここで定義を二重に持たない（xbar-r-gas の `tools/fixups_readback`
を小さくして写した）。

    python -m tools.fixups_readback ranges --file study
    python -m tools.fixups_readback meta --file study --sheets pre.json --samples samples.json \\
        --out meta.json
    python -m tools.fixups_readback after --file study --props props.json --cells cells.json \\
        --layout layout.json [--charts reply-2.json --samples samples.json] --out after.json
    python -m tools.fixups_readback check --file study

生の応答（controller が Sheets の接続の応答をそのままファイルに書いたもの。`{"content": …}`
の包みはあってもよい）。読み方の `fields` は `ranges` の出力が並べる:

- `meta --sheets`: 後直しの前の `get_spreadsheet`（シートの ID と名前・図の ID・条件付き書式）。
- `meta --samples`: 見本の範囲の `get_spreadsheet`（`includeGridData`。値が 1 つでもあれば止まる）。
- `after --props`: 後直しの後の `get_spreadsheet`（ロケール・タイムゾーン・シート・条件付き書式の式）。
- `after --cells`: `readback_ranges` の `get_spreadsheet`（`includeGridData`。入力規則・表示形式・値）。
- `after --layout`: `layout_ranges` の `get_spreadsheet`（`includeGridData`。行の高さ・隠す列）。
- `after --samples`: 見本を消した後の、見本の範囲の `get_spreadsheet`（値だけ。調査の雛形）。
- `after --charts`: 2 段目（図）を送った応答。見本を消した後の読み戻しには系列が出ないので、
  図の系列・色・点線はここから数える（調査の雛形だけ）。

読み戻しのファイルは controller の写しで、道具は本当に読んだかを確かめられない（P2a の
Ruling）。名前は定義の指紋で、後直しの定義が変われば古い読み戻しは使われない。
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from collections.abc import Sequence
from pathlib import Path

from openpyxl.utils import get_column_letter, range_boundaries

from src import fixups

REPO = Path(__file__).resolve().parent.parent
READBACKS = REPO / "tests" / "fixtures" / "google_readback"
LANGUAGE = "ja"  # 後直しを Google で確かめる言語（P2b。ほかの言語のロケールは試験だけ）

PRE_FIELDS = [
    "spreadsheetId",
    "sheets.properties.sheetId",
    "sheets.properties.title",
    "sheets.properties.gridProperties.rowCount",
    "sheets.charts.chartId",
    "sheets.conditionalFormats.ranges.sheetId",
]
PROPS_FIELDS = [
    "properties.locale",
    "properties.timeZone",
    "sheets.properties.title",
    "sheets.properties.hidden",
    "sheets.properties.gridProperties.rowCount",
    "sheets.charts.chartId",
    "sheets.conditionalFormats.ranges",
    "sheets.conditionalFormats.booleanRule.condition.values.userEnteredValue",
    "sheets.conditionalFormats.booleanRule.format.backgroundColorStyle",
    "sheets.conditionalFormats.booleanRule.format.textFormat",
]
CELL_FIELDS = [
    "sheets.properties.title",
    "sheets.data.startRow",
    "sheets.data.startColumn",
    "sheets.data.rowData.values.userEnteredValue",
    "sheets.data.rowData.values.userEnteredFormat.numberFormat.pattern",
    "sheets.data.rowData.values.dataValidation.strict",
    "sheets.data.rowData.values.dataValidation.condition.type",
    "sheets.data.rowData.values.dataValidation.condition.values.userEnteredValue",
]
# 見本の範囲は値だけを読む（入力規則の中身まで読むと応答が大きく、写し誤る）
SAMPLE_FIELDS = [
    "sheets.properties.title",
    "sheets.data.startRow",
    "sheets.data.startColumn",
    "sheets.data.rowData.values.userEnteredValue",
    # 空のセルの rowData は省かれるので、範囲の広さは行と列の metadata の数で確かめる
    "sheets.data.rowMetadata.pixelSize",
    "sheets.data.columnMetadata.pixelSize",
]
LAYOUT_FIELDS = [
    "sheets.properties.title",
    "sheets.data.startRow",
    "sheets.data.startColumn",
    "sheets.data.rowMetadata.pixelSize",
    "sheets.data.columnMetadata.hiddenByUser",
]


# 変換の直後の Ledger の行数（書式だけの行を落とした数。P2a）。これでなければ後直しを組まない
CONVERTED_LEDGER_ROWS = 1000


class RawError(ValueError):
    """生の応答が、組む JSON の元として足りない・合わない。"""


def load_raw(raw: dict) -> dict:
    """接続の応答の `{"content": …}` の包みを外す。"""
    return raw.get("content", raw)


def load(path: Path) -> dict:
    return load_raw(json.loads(path.read_text(encoding="utf-8")))


def workbook(kind: str):
    return fixups.BUILDERS[kind](LANGUAGE)


# --- 名前（指紋） -----------------------------------------------------------


def readback_name(kind: str) -> str:
    """読み戻しのファイルの名前。後直しの定義（期待するもの・送る要求の形）の指紋。"""
    wb = workbook(kind)
    sheets = {
        ws.title: {"sheetId": i, "conditionalFormats": 0, "charts": []}
        for i, ws in enumerate(wb.worksheets)
    }
    meta = {"sheets": sheets, "sampleRangeEmpty": fixups.sample_ranges()}
    stages = fixups.build_stages(wb, meta, kind=kind, language=LANGUAGE)
    summary = fixups.expected_summary(wb, kind=kind, language=LANGUAGE)
    digest = hashlib.sha256(
        json.dumps([stages, summary], sort_keys=True, ensure_ascii=False).encode()
    ).hexdigest()[:10]
    return f"fixups-{kind}-{LANGUAGE}-{digest}"


def readback_path(kind: str, stage: str = "after") -> Path:
    return READBACKS / f"{readback_name(kind)}.{stage}.json"


# --- 生のグリッドを番地の表にする --------------------------------------------


def cell_table(raw: dict) -> dict[str, dict[str, dict]]:
    """`includeGridData` の応答 → シート名 → 番地（`B4`）→ セルの中身。"""
    out: dict[str, dict[str, dict]] = {}
    for sheet in raw.get("sheets", []):
        title = sheet.get("properties", {}).get("title")
        if title is None:
            raise RawError("シートの名前（sheets.properties.title）が無い応答")
        cells = out.setdefault(title, {})
        for block in sheet.get("data", []):
            top, left = block.get("startRow", 0), block.get("startColumn", 0)
            for r, row in enumerate(block.get("rowData", [])):
                for c, value in enumerate(row.get("values", [])):
                    if value:
                        cells[f"{get_column_letter(left + c + 1)}{top + r + 1}"] = value
    return out


def block_starts(raw: dict) -> set[str]:
    """応答のブロックの左上（`シート!B4`）。Google は空のセルの rowData を省くので、範囲を
    読んだかは左上で見る（読む範囲は 1 セルか、左上が決まった範囲だけ）。"""
    out = set()
    for sheet in raw.get("sheets", []):
        title = sheet.get("properties", {}).get("title")
        for block in sheet.get("data", []):
            top, left = block.get("startRow", 0), block.get("startColumn", 0)
            out.add(f"{title}!{get_column_letter(left + 1)}{top + 1}")
    return out


def _require_read(raw: dict, names: list[str], what: str) -> None:
    starts = block_starts(raw)
    missing = [
        n
        for n in names
        if f"{n.partition('!')[0]}!{n.partition('!')[2].split(':')[0]}" not in starts
    ]
    if missing:
        raise RawError(f"{what}を読んでいない（応答に左上のブロックが無い）: {missing}")


def _require_whole(raw: dict, names: list[str]) -> None:
    """範囲ごとに、左上のブロックの行と列の metadata の数が範囲の大きさと同じこと。"""
    sizes = {}
    for sheet in raw.get("sheets", []):
        title = sheet.get("properties", {}).get("title")
        for block in sheet.get("data", []):
            top, left = block.get("startRow", 0), block.get("startColumn", 0)
            key = f"{title}!{get_column_letter(left + 1)}{top + 1}"
            sizes[key] = (
                len(block.get("rowMetadata", [])),
                len(block.get("columnMetadata", [])),
            )
    short = []
    for name in names:
        title, _, area = name.partition("!")
        min_col, min_row, max_col, max_row = range_boundaries(area)
        want = (max_row - min_row + 1, max_col - min_col + 1)
        got = sizes.get(f"{title}!{get_column_letter(min_col)}{min_row}")
        if got != want:
            short.append(f"{name}（行と列 {got}）")
    if short:
        raise RawError(f"見本の範囲を全部は読んでいない: {short}")


def _value(cell: dict):
    entered = cell.get("userEnteredValue", {})
    return next(iter(entered.values()), None) if entered else None


def _cells_in(area: str) -> list[str]:
    min_col, min_row, max_col, max_row = range_boundaries(area)
    return [
        f"{get_column_letter(c)}{r}"
        for r in range(min_row, max_row + 1)
        for c in range(min_col, max_col + 1)
    ]


# --- meta ---------------------------------------------------------------


def build_meta(kind: str, sheets_raw: dict, samples_raw: dict | None) -> dict:
    """後直しの前の `--meta` の JSON。調査の雛形は、見本の範囲が全部読まれて空のときだけ。"""
    wb = workbook(kind)
    sheets = {}
    for sheet in sheets_raw.get("sheets", []):
        props = sheet["properties"]
        sheets[props["title"]] = {
            "sheetId": props["sheetId"],
            "conditionalFormats": len(sheet.get("conditionalFormats", [])),
            "charts": [chart["chartId"] for chart in sheet.get("charts", [])],
        }
    missing = [title for title in wb.sheetnames if title not in sheets]
    if missing:
        raise RawError(
            f"シートが応答に無い: {missing}（fields に sheets.properties を）"
        )
    if kind == "ledger":
        rows = next(
            (
                s["properties"].get("gridProperties", {}).get("rowCount")
                for s in sheets_raw.get("sheets", [])
                if s["properties"]["title"] == fixups.spec.SHEET_LEDGER
            ),
            None,
        )
        if rows != CONVERTED_LEDGER_ROWS:
            raise RawError(
                f"Ledger の行数が {rows}（変換の直後は {CONVERTED_LEDGER_ROWS}）。"
                "後直しを送った・使い始めた台帳には当てない（行数の固定で行が消える）"
            )
    meta = {"spreadsheetId": sheets_raw.get("spreadsheetId"), "sheets": sheets}
    if kind == "study":
        if samples_raw is None:
            raise RawError("調査の雛形は --samples（見本の範囲の読み）が要る")
        table = cell_table(samples_raw)
        filled = [
            f"{name}:{cell}"
            for name in fixups.sample_ranges()
            for cell in _cells_in(name.partition("!")[2])
            if _value(table.get(name.partition("!")[0], {}).get(cell, {})) is not None
        ]
        if filled:
            raise RawError(
                f"見本の範囲に値がある（使い始めたファイルに当てない）: {filled}"
            )
        _require_read(samples_raw, fixups.sample_ranges(), "見本の範囲")
        meta["sampleRangeEmpty"] = fixups.sample_ranges()
    return meta


# --- after --------------------------------------------------------------


def _chart_counts(reply: dict) -> list[list[int]]:
    """図ごとの [左上の行, 列, 系列, 色を持つ系列, 点線の系列]（応答の順 = 送った順）。"""
    counts = []
    for item in reply.get("replies", []):
        chart = item.get("addChart", {}).get("chart")
        if chart is None:
            continue
        series = chart["spec"]["basicChart"].get("series", [])
        anchor = chart["position"]["overlayPosition"]["anchorCell"]
        counts.append(
            [
                anchor.get("rowIndex", 0),
                anchor.get("columnIndex", 0),
                len(series),
                sum(1 for s in series if "colorStyle" in s),
                sum(
                    1 for s in series if s.get("lineStyle", {}).get("type") == "DOTTED"
                ),
            ]
        )
    return counts


def build_after(
    kind: str,
    props_raw: dict,
    cells_raw: dict,
    layout_raw: dict,
    charts_raw: dict | None,
    samples_raw: dict | None = None,
    *,
    partial: bool = False,
) -> dict:
    """後直しの後の `--check` の JSON（`src.fixups.check_readback` が読む形）。"""
    wb = workbook(kind)
    table = cell_table(cells_raw)
    expected = fixups.expected_summary(wb, kind=kind, language=LANGUAGE)
    sheets = {}
    for sheet in props_raw.get("sheets", []):
        props = sheet["properties"]
        title = props["title"]
        validations = {}
        for cell in expected["sheets"].get(title, {}).get("validations", {}):
            rule = table.get(title, {}).get(cell, {}).get("dataValidation")
            if rule is not None:
                condition = rule.get("condition", {})
                validations[cell] = [
                    bool(rule.get("strict", False)),
                    condition.get("type"),
                    [v.get("userEnteredValue") for v in condition.get("values", [])],
                ]
        sheets[title] = {
            "hidden": bool(props.get("hidden", False)),
            "rows": props.get("gridProperties", {}).get("rowCount"),
            "conditionalRules": [
                [
                    ",".join(fixups.a1_of(r) for r in rule["ranges"]),
                    ",".join(
                        v.get("userEnteredValue", "")
                        for v in rule["booleanRule"]["condition"]["values"]
                    ),
                    *fixups.rule_colors(rule["booleanRule"].get("format", {})),
                ]
                for rule in sheet.get("conditionalFormats", [])
            ],
            "charts": len(sheet.get("charts", [])),
            "validations": validations,
        }
    if (
        not partial
    ):  # 後直しの前の読み（感度の版）だけ、読めないセルを食い違いのまま残す
        _require_read(cells_raw, list(expected["numberFormats"]), "表示形式のセル")
    formats = {}
    for name in expected["numberFormats"]:
        title, _, cell = name.partition("!")
        pattern = (
            table.get(title, {})
            .get(cell, {})
            .get("userEnteredFormat", {})
            .get("numberFormat", {})
            .get("pattern")
        )
        formats[name] = pattern
    after = {
        "locale": props_raw.get("properties", {}).get("locale"),
        "timeZone": props_raw.get("properties", {}).get("timeZone"),
        "sheets": sheets,
        "numberFormats": formats,
        "layout": _layout(layout_raw),
        "charts": _chart_counts(charts_raw) if charts_raw else [],
    }
    if kind == "study":
        if samples_raw is None:
            raise RawError(
                "調査の雛形は --samples（見本を消した後の見本の範囲の読み）が要る"
            )
        samples = cell_table(samples_raw)
        _require_read(samples_raw, fixups.sample_ranges(), "見本の範囲")
        if not partial:
            _require_whole(samples_raw, fixups.sample_ranges())
        after["sampleCells"] = sum(
            1
            for name in fixups.sample_ranges()
            for cell in _cells_in(name.partition("!")[2])
            if _value(samples.get(name.partition("!")[0], {}).get(cell, {})) is not None
        )
    else:
        after["textProbe"] = {
            cell: _value(table.get(fixups.spec.SHEET_LEDGER, {}).get(cell, {}))
            for cell in fixups.TEXT_PROBE_READ
        }
    return after


def _layout(raw: dict) -> dict:
    out = {}
    for sheet in raw.get("sheets", []):
        title = sheet["properties"]["title"]
        heights, hidden = {}, []
        for block in sheet.get("data", []):
            top, left = block.get("startRow", 0), block.get("startColumn", 0)
            for index, row in enumerate(block.get("rowMetadata", [])):
                if "pixelSize" in row:
                    heights[str(top + index + 1)] = row["pixelSize"]
            for index, column in enumerate(block.get("columnMetadata", [])):
                if column.get("hiddenByUser"):
                    hidden.append(get_column_letter(left + index + 1))
        out[title] = {"rowHeights": heights, "hiddenColumns": sorted(hidden)}
    return out


# --- check（verify が回す） ---------------------------------------------------


def check(kind: str) -> list[str]:
    """読み戻しのファイル（後直しの後）を定義と突き合わせる。無ければその旨の 1 行。"""
    path = readback_path(kind)
    if not path.exists():
        return [f"読み戻しが無い: {path.name}（後直しを上げ直して読む）"]
    after = json.loads(path.read_text(encoding="utf-8"))
    wb = workbook(kind)
    expected = fixups.expected_summary(wb, kind=kind, language=LANGUAGE)
    return fixups.check_readback(expected, after)


# --- CLI ----------------------------------------------------------------


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="python -m tools.fixups_readback")
    sub = parser.add_subparsers(dest="command", required=True)
    ranges = sub.add_parser("ranges", help="読む範囲と fields を出す")
    ranges.add_argument("--file", choices=tuple(fixups.BUILDERS), required=True)
    meta = sub.add_parser("meta")
    meta.add_argument("--file", choices=tuple(fixups.BUILDERS), required=True)
    meta.add_argument("--sheets", type=Path, required=True)
    meta.add_argument("--samples", type=Path)
    meta.add_argument("--out", type=Path, required=True)
    after = sub.add_parser("after")
    after.add_argument("--file", choices=tuple(fixups.BUILDERS), required=True)
    after.add_argument("--props", type=Path, required=True)
    after.add_argument("--cells", type=Path, required=True)
    after.add_argument("--layout", type=Path, required=True)
    after.add_argument("--charts", type=Path)
    after.add_argument("--samples", type=Path)
    after.add_argument(
        "--partial",
        action="store_true",
        help="後直しの前の読み（感度の版）。読めなかったセルを食い違いとして残す",
    )
    after.add_argument("--out", type=Path, required=True)
    checker = sub.add_parser("check")
    checker.add_argument("--file", choices=tuple(fixups.BUILDERS), required=True)
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = _parser().parse_args(argv)
    try:
        if args.command == "ranges":
            wb = workbook(args.file)
            print(
                json.dumps(
                    {
                        "name": readback_name(args.file),
                        "pre": {"fields": PRE_FIELDS},
                        "samples": {
                            "ranges": fixups.sample_ranges(),
                            "fields": SAMPLE_FIELDS,
                        }
                        if args.file == "study"
                        else None,
                        "props": {"fields": PROPS_FIELDS},
                        # 台帳の後直しの後に Ledger の行 1001 に書く値（Task 4 の Step 5）
                        "textProbeWrite": fixups.TEXT_PROBE_WRITE
                        if args.file == "ledger"
                        else None,
                        "cells": {
                            "ranges": fixups.readback_ranges(wb, kind=args.file),
                            "fields": CELL_FIELDS,
                        },
                        "layout": {
                            "ranges": fixups.layout_ranges(wb),
                            "fields": LAYOUT_FIELDS,
                        },
                    },
                    ensure_ascii=False,
                    indent=1,
                )
            )
            return 0
        if args.command == "meta":
            samples = load(args.samples) if args.samples else None
            result = build_meta(args.file, load(args.sheets), samples)
        elif args.command == "after":
            charts = load(args.charts) if args.charts else None
            samples = load(args.samples) if args.samples else None
            result = build_after(
                args.file,
                load(args.props),
                load(args.cells),
                load(args.layout),
                charts,
                samples,
                partial=args.partial,
            )
        else:
            problems = check(args.file)
            for problem in problems:
                print(f"X {problem}")
            print(
                f"後直しの読み戻し（{args.file}）: "
                + ("定義と同じ" if not problems else f"食い違い {len(problems)} 件")
            )
            return 1 if problems else 0
    except (RawError, fixups.FixupError, KeyError, OSError, ValueError) as error:
        print(f"組めませんでした: {error}", file=sys.stderr)
        return 1
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(
        json.dumps(result, ensure_ascii=False, indent=1, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    print(f"書きました: {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
