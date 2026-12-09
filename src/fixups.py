"""Drive の変換の後直し（Sheets API の `batchUpdate` の `requests`）。

P2a: 台帳の行数と Latest の式。Drive の変換は、値も式も無い行（書式だけの行）を落とし、
シートを 1,000 行にする。そのとき、シートの外を指す参照（`Ledger!$C$2:$C$1001`）は
「シートの終わりまで」に変わり、行が増えるとついて伸びる。Latest の FILTER は、伸びた台帳の
範囲と 1,000 行の旗の列（`L2:L1001`）の大きさが合わず `#N/A` になる（空の台帳に 1 行
転記しただけで Latest が出ない）。そこで、先に台帳を `LEDGER_ROW_COUNT` 行に広げ、広げた行へ
行 2 の書式（計測器の番号の `@` など）を写し、その後で Latest の式を書き直す（参照がシートの
中に入り、伸びない）。1 回の `batchUpdate` で順に当たる。
"""

from __future__ import annotations

from . import formulas, spec

LEDGER_LAST_COLUMN = len(spec.LEDGER_COLUMNS)  # 列の数（27）
# 台帳の行数。窓（行 2〜1001）の終わりがシートの最後の行に触れないよう、窓より大きくする
# （最後の行に触れる範囲は、行を足すとついて伸びる）。
LEDGER_ROW_COUNT = 2001


def column_index(letters: str) -> int:
    """`A` → 0、`AA` → 26。"""
    index = 0
    for char in letters:
        index = index * 26 + ord(char) - ord("A") + 1
    return index - 1


def _formula(value: str) -> dict:
    return {"userEnteredValue": {"formulaValue": value}}


def _rows(sheet_id: int, first: int, last: int) -> dict:
    """台帳の行 first〜last（1 始まり・両端を含む）の 27 列の範囲。"""
    return {
        "sheetId": sheet_id,
        "startRowIndex": first - 1,
        "endRowIndex": last,
        "startColumnIndex": 0,
        "endColumnIndex": LEDGER_LAST_COLUMN,
    }


def ledger_requests(sheet_ids: dict[str, int]) -> list[dict]:
    """台帳のスプレッドシートに送る要求（順に当てる）。`sheet_ids` はシートの名前 → ID。"""
    ledger, latest = sheet_ids[spec.SHEET_LEDGER], sheet_ids[spec.SHEET_LATEST]
    cells = formulas.ledger_formulas()[spec.SHEET_LATEST]
    first, flag = spec.LATEST_FIRST_ROW, spec.LATEST_FLAG_COLUMN
    head_formulas = [
        _formula(cells[f"{chr(ord('A') + i)}{first}"])
        for i in range(len(spec.LATEST_COLUMNS))
    ]
    overflow = spec.LATEST_OVERFLOW_CELL
    return [
        {
            "updateSheetProperties": {
                "properties": {
                    "sheetId": ledger,
                    "gridProperties": {"rowCount": LEDGER_ROW_COUNT},
                },
                "fields": "gridProperties.rowCount",
            }
        },
        {
            # 変換は行 1001 から先の書式を持たない（落ちた行）。行 2 の書式を写す
            "copyPaste": {
                "source": _rows(ledger, spec.LEDGER_FIRST_ROW, spec.LEDGER_FIRST_ROW),
                "destination": _rows(ledger, spec.LEDGER_LAST_ROW, LEDGER_ROW_COUNT),
                "pasteType": "PASTE_FORMAT",
            }
        },
        {
            "updateCells": {
                "start": {"sheetId": latest, "rowIndex": first - 1, "columnIndex": 0},
                "rows": [{"values": head_formulas}],
                "fields": "userEnteredValue",
            }
        },
        {
            # 旗の式は行 2 の式を下へ写す（相対の参照 Ledger!C2 などが行ごとにずれる）
            "repeatCell": {
                "range": {
                    "sheetId": latest,
                    "startRowIndex": spec.LEDGER_FIRST_ROW - 1,
                    "endRowIndex": spec.LEDGER_LAST_ROW,
                    "startColumnIndex": column_index(flag),
                    "endColumnIndex": column_index(flag) + 1,
                },
                "cell": _formula(cells[f"{flag}{spec.LEDGER_FIRST_ROW}"]),
                "fields": "userEnteredValue",
            }
        },
        {
            "updateCells": {
                "start": {
                    "sheetId": latest,
                    "rowIndex": int(overflow[1:]) - 1,
                    "columnIndex": column_index(overflow[0]),
                },
                "rows": [{"values": [_formula(cells[overflow])]}],
                "fields": "userEnteredValue",
            }
        },
    ]
