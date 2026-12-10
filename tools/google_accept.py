"""Google の上の受入（spec §5.6。焼き込み受入）。

例ごとに、調査の雛形（`src.workbook.build_study`）へ設定と測定値を書き、シート `_accept` に
「読むセル・独立の期待値・幅・合否の式」を行ごとに焼き込んだ `.xlsx` を作る。controller が
Drive に変換ありで上げ、`_accept!A1` の 1 セル（`book=<名前>¦n=<判定の数>¦bad=<食い違い>¦
first=<食い違ったラベル>`）だけを読み、読み戻しのファイルに写す。突き合わせはシートの中で行う
（Sheets の接続の値は表示の桁の文字列なので、1e-9 の照合はシートの中で差を取る。xbar-r-gas
LEARNINGS 2026-12-06）。

    .venv/bin/python -m tools.google_accept build    # out/accept/ に組み、上げるものを出す
    .venv/bin/python -m tools.google_accept requests Ledger=<シート ID> Latest=<シート ID>
    .venv/bin/python -m tools.google_accept values <名前>   # 後直しの後に書く台帳の行（範囲と値の JSON）
    .venv/bin/python -m tools.google_accept check    # 読み戻しで合否（0 合格・1 食い違い・3 読み戻し不足）

台帳の例（名前が `latest` で始まるもの）は、上げた後、読む前に `requests` の要求
（`src.fixups.ledger_requests`。台帳の行数と Latest の式）を 1 回の `batchUpdate` で送る。
`latest_after` は空の台帳で、後直しの後に `values` の行を `update_values` で書いてから読む
（転記の後の Latest。R-27）。

期待値は `tools.accept_examples`（独立の手計算。`src` を import しない）と、この道具の中の
台帳の手計算（`latest_expected`）だけから作る。`src` を import するのはブックを組む所だけ。
読むセルの一覧（名前の対応）は P1 の値の照合（`tests/test_formula_values.py`）と同じ物を使う。
"""

from __future__ import annotations

import hashlib
import json
import sys
from dataclasses import dataclass
from pathlib import Path

from src import fixups, i18n, spec
from src.ledger_book import build_ledger
from src.workbook import build_study
from tests.test_formula_values import (
    ANOVA_NAMES,
    AR_NAMES,
    CONFIG_KEYS,
    EXAMPLES,
    PCT_SOURCE,
    REPORT_NAMES,
)
from tests.test_view_formulas import _want_reason
from tools import accept_examples

REPO = Path(__file__).resolve().parent.parent
OUT = REPO / "out" / "accept"
READBACKS = REPO / "tests" / "fixtures" / "google_readback"
ACCEPT_SHEET = "_accept"
PAIR = "¦"
BOOK_COUNT = 38  # 例 32・E01 の en と th・感度の版・台帳の 3 冊
FIRST_CHECK_ROW = 5
LAST_CHECK_ROW = 400
REL_TOL = 1e-9  # spec §5.6
ABS_TOL = 1e-12
TEXT_LANGUAGES = ("en", "th")  # E01 をこの言語でも上げ、判定と理由の文を読む
# 式を 1 つ壊す版: 例・壊す名前・食い違うはずのラベルの全部（AR_EV に依る AR の値だけ。
# 判定は ANOVA 法なので Report は変わらない。ndc は切り捨てで変わらない）
SENSITIVE = (
    "E01",
    "AR_EV",
    (
        "ar.ev",
        "ar.av",
        "ar.grr",
        "ar.tv",
        "ar.ev_pct",
        "ar.av_pct",
        "ar.grr_pct",
        "ar.pv_pct",
        "ar.grr_tol_pct",
    ),
)


@dataclass
class Check:
    label: str
    ref: str  # 読むセル（名前か番地。先頭の = は付けない）
    want: object  # 数・真偽・文字・None（空のはず）
    tol: float = ABS_TOL


@dataclass
class AcceptBook:
    name: str  # 読み戻しのファイルの名前（`<例>-<中身の指紋 10 桁>`）
    workbook: object
    checks: list[Check]
    expect_bad: tuple[str, ...] | None = None  # 感度の版: 食い違うはずのラベルの全部
    writes: list[list] | None = (
        None  # 後直しの後に台帳の行 2 から書く値（latest_after）
    )
    ledger: bool = False  # 台帳の冊（上げた後に台帳の後直しを送る）


# --- 調査の例 ---------------------------------------------------------------


def _used_scale(example: dict) -> float:
    config = example["config"]
    values = [
        example["values"][who][t][j]
        for who in spec.APPRAISERS[: config["appraisers"]]
        for t in range(config["trials"])
        for j in range(config["parts"])
    ]
    return max(abs(v) for v in values if isinstance(v, int | float))


def study_checks(example: dict, language: str = "ja") -> list[Check]:
    """P1 の値の照合（test_study_formulas_match_the_independent_expected_values）と同じ読み。"""
    want = accept_examples.expected(example)
    tol = ABS_TOL
    if want["verdict_reason"] == spec.REASON_ZERO:
        tol = 1e-7 * _used_scale(example)  # R-20: 丸めの誤差の幅で照らす
    checks = [
        Check("missing", "AR_MISSING", want["missing"]),
        Check("ready", "CALC_READY", want["ready"]),
        Check("tolerance", "CALC_TOLERANCE", want["tolerance"]),
        Check("spec_warning", "R_SPEC_WARNING", want["spec_warning"]),
        Check("resolution_note", "R_RESOLUTION_NOTE", want["resolution_note"]),
        Check("verdict", "R_VERDICT", want["verdict"]),
        Check("verdict_reason", "R_REASON", want["verdict_reason"]),
    ]
    if want["ready"]:
        for key, name in AR_NAMES.items():
            checks.append(Check(f"ar.{key}", name, want["ar"][key], tol))
        for key, name in ANOVA_NAMES.items():
            checks.append(Check(f"anova.{key}", name, want["anova"][key], tol))
        for key, name in REPORT_NAMES.items():
            checks.append(Check(f"selected.{key}", name, want["selected"][key], tol))
        for i, letter in enumerate("abc"):
            for kind, row in (
                ("xbar", spec.ar_mean_row(i)),
                ("rbar", spec.ar_range_row(i)),
            ):
                key = f"{kind}_{letter}"
                ref = spec.absolute(spec.SHEET_AR, f"{spec.AR_TOTAL_COLUMN}{row}")
                checks.append(Check(f"ar.{key}", ref, want["ar"][key], tol))
    report = spec.SHEET_REPORT
    checks.append(
        Check(
            "text.verdict",
            spec.absolute(report, spec.REPORT_VERDICT_CELL),
            i18n.text(f"verdict.{want['verdict']}", language),
        )
    )
    checks.append(
        Check(
            "text.reason",
            spec.absolute(report, spec.REPORT_REASON_CELL),
            _want_reason(example, language),
        )
    )
    return checks


def fill_study(wb, example: dict, language: str = "ja") -> None:
    """設定と測定値を書く（P1 の `book_for` と同じ置き方。R-22 の境目は式）。"""
    config = wb[spec.SHEET_CONFIG]
    config[spec.CONFIG["CFG_LANG"].cell] = language
    for key, name in CONFIG_KEYS.items():
        value = example["config"][key]
        config[spec.CONFIG[name].cell] = PCT_SOURCE if value == "=PCT" else value
    grid = wb[spec.SHEET_INPUT]
    for i, appraiser in enumerate(spec.APPRAISERS):
        for t in range(spec.MAX_TRIALS):
            for j, col in enumerate(spec.PART_COLUMNS):
                grid[f"{col}{spec.input_trial_row(i, t)}"] = example["values"][
                    appraiser
                ][t][j]


def _break(wb, name: str) -> None:
    """感度の版: 名前の指すセルの式に (1+1E-6) を掛ける。"""
    sheet, cell = spec.study_names()[name].split("!")
    target = wb[sheet.strip("'")][cell.replace("$", "")]
    target.value = f"=({target.value[1:]})*(1+1E-6)"


# --- 台帳の例（Latest） -----------------------------------------------------

LATEST_ROWS = (  # (gauge_id, study_date, transferred_at)。None は手で消した行
    ("G-001", 46000.0, 46001.5),
    ("G-001", 46100.0, 46101.5),  # 調査日が新しい
    ("G-002", 46200.0, 46201.25),
    None,  # 窓の中の空の行（手で消した）
    ("G-002", 46200.0, 46201.75),  # 同じ調査日で転記が新しい
    ("g-002", 46000.0, 46000.5),  # 小文字は別の計測器
    ("001", 46050.0, 46050.5),  # 文字のまま
    ("G-003", 46300.0, 46300.5),
    ("G-003", 46250.0, 46350.5),  # 転記は新しいが調査日が古い
)
OVERFLOW_ROWS = spec.LEDGER_MAX_ROWS + 3
# 空の台帳に後直しの後で書く行（転記の後の Latest。R-27）
AFTER_ROWS = (
    ("G-010", 46000.0, 46000.5),
    ("G-010", 46100.0, 46100.5),
    ("001", 46050.0, 46050.5),
)


def _cell(value: object) -> object:
    """update_values に渡す値（空は空の文字列。接続の約束）。"""
    return "" if value is None else value


def _ledger_row(index: int, gid: str, day: float, at: float) -> dict[str, object]:
    """台帳の 1 行（27 列）。値は代表値（現場の値を使わない）。"""
    verdicts = spec.VERDICTS[:3]
    return {
        "transferred_at": at,
        "study_date": day,
        "gauge_id": gid,
        "gauge_name": f"gauge {index}",
        "characteristic": "length",
        "unit": "mm",
        "lsl": 9.0,
        "usl": 11.0,
        "appraisers": 3,
        "parts": 10,
        "trials": 3,
        "method": "ANOVA",
        "basis": "TV",
        "ev_pct": 5.0 + index,
        "av_pct": 2.0,
        "grr_pct": 6.5 + index,
        "pv_pct": 99.0,
        "ndc": 12 - index % 5,
        "grr_tol_pct": None if index % 2 else 8.25,
        "grr_pct_ar": 6.0,
        "grr_pct_anova": 6.5,
        "verdict": verdicts[index % 3],
        "r_out": 0,
        "performed_by": "QA",
        "due_date": day + 365,
        "study_url": f"https://example.invalid/{index}",
        "study_id": f"id-{index}",
    }


def latest_expected(rows: list[dict]) -> list[dict]:
    """独立の手計算: 計測器（文字列が完全に同じ）ごとに、調査日が新しく、同じなら転記が新しい行。

    並びは計測器の番号（大文字小文字を区別しない。Google の SORT）、同じなら転記の日時。
    """
    newest: dict[str, dict] = {}
    for row in rows:
        best = newest.get(row["gauge_id"])
        if best is None or (row["study_date"], row["transferred_at"]) > (
            best["study_date"],
            best["transferred_at"],
        ):
            newest[row["gauge_id"]] = row
    return sorted(
        newest.values(), key=lambda r: (r["gauge_id"].lower(), r["transferred_at"])
    )


def _ledger_book(rows: list[dict | None]):
    wb = build_ledger("ja")
    ws = wb[spec.SHEET_LEDGER]
    for offset, row in enumerate(rows):
        if row is None:
            continue
        r = spec.LEDGER_FIRST_ROW + offset
        for key, value in row.items():
            ws[f"{spec.ledger_column(key)}{r}"] = value
    return wb


def latest_checks(rows: list[dict | None]) -> list[Check]:
    filled = [r for r in rows if r is not None]
    want = latest_expected(filled)
    checks = []
    for k, row in enumerate(want):
        r = spec.LATEST_FIRST_ROW + k
        for index, key in enumerate(spec.LATEST_COLUMNS):
            col = chr(ord("A") + index)
            ref = spec.absolute(spec.SHEET_LATEST, f"{col}{r}")
            checks.append(Check(f"latest.{k}.{key}", ref, row[key]))
    end = spec.LATEST_FIRST_ROW + len(want)
    checks.append(
        Check("latest.end", spec.absolute(spec.SHEET_LATEST, f"A{end}"), None)
    )
    over = max(0, len(filled) - spec.LEDGER_MAX_ROWS)
    checks.append(Check("latest.overflow", spec.LATEST_OVERFLOW_NAME, over))
    return checks


def _overflow_rows() -> list[dict]:
    return [
        _ledger_row(i, f"G-{i:04d}", 46000.0 + i % 7, 46000.5 + i)
        for i in range(OVERFLOW_ROWS)
    ]


def _overflow_checks(rows: list[dict]) -> list[Check]:
    window = rows[: spec.LEDGER_MAX_ROWS]
    want = latest_expected(window)
    latest = spec.SHEET_LATEST
    last = spec.LATEST_FIRST_ROW + spec.LEDGER_MAX_ROWS + 10
    return [
        Check(
            "latest.count",
            f"COUNTA({latest}!$A${spec.LATEST_FIRST_ROW}:$A${last})",
            len(want),
        ),
        Check(
            "latest.first",
            spec.absolute(latest, f"A{spec.LATEST_FIRST_ROW}"),
            want[0]["gauge_id"],
        ),
        Check(
            "latest.last",
            spec.absolute(latest, f"A{spec.LATEST_FIRST_ROW + len(want) - 1}"),
            want[-1]["gauge_id"],
        ),
        Check("latest.overflow", spec.LATEST_OVERFLOW_NAME, len(rows) - len(window)),
    ]


# --- `_accept` のシート ------------------------------------------------------


def _ok_formula(row: int, want: object) -> str:
    got, exp, tol = f"B{row}", f"C{row}", f"E{row}"
    if want is None:
        body = f'{got}=""'
    elif isinstance(want, bool):
        body = f"AND(ISLOGICAL({got}),{got}={'TRUE' if want else 'FALSE'})"
    elif isinstance(want, int | float):
        body = f"IF(ISNUMBER({got}),ABS({got}-{exp})<={REL_TOL}*ABS({exp})+{tol},FALSE)"
    else:
        body = f"AND(ISTEXT({got}),EXACT({got},{exp}))"
    return f"=IF(ISERROR({got}),FALSE,{body})"


def add_accept_sheet(wb, name: str, checks: list[Check]) -> None:
    assert len(checks) <= LAST_CHECK_ROW - FIRST_CHECK_ROW + 1, len(checks)
    ws = wb.create_sheet(ACCEPT_SHEET)
    labels = f"A{FIRST_CHECK_ROW}:A{LAST_CHECK_ROW}"
    oks = f"D{FIRST_CHECK_ROW}:D{LAST_CHECK_ROW}"
    ws["A1"] = (
        f'="book={name}{PAIR}n="&COUNTA({labels})&"{PAIR}bad="&(COUNTA({labels})-COUNTIF({oks},TRUE))'
        f'&"{PAIR}first="&IFNA(TEXTJOIN(",",TRUE,FILTER({labels},{oks}<>TRUE)),"")'
    )
    for offset, check in enumerate(checks):
        row = FIRST_CHECK_ROW + offset
        ws[f"A{row}"] = check.label
        ws[f"B{row}"] = f"={check.ref}"
        if check.want is not None and not isinstance(check.want, bool):
            ws[f"C{row}"] = check.want
        ws[f"D{row}"] = _ok_formula(row, check.want)
        ws[f"E{row}"] = check.tol


def fingerprint(wb) -> str:
    """ブックの中身の指紋。1 つでも変われば名前が変わる。

    全セルの値と式・表示形式（General 以外）・入力規則・条件付き書式・名前付き範囲（P2b で
    表示形式・入力規則・条件付き書式を足した。P2a の最終レビューの Ruling）。
    """
    digest = hashlib.sha256()
    for ws in wb.worksheets:
        digest.update(ws.title.encode())
        for row in ws.iter_rows():
            for cell in row:
                if cell.value is not None:
                    digest.update(f"{cell.coordinate}={cell.value!r}\n".encode())
                if cell.number_format != "General":
                    digest.update(f"{cell.coordinate}#{cell.number_format}\n".encode())
        for v in ws.data_validations.dataValidation:
            rule = (
                str(v.sqref),
                v.type,
                v.operator,
                v.formula1,
                v.formula2,
                v.showErrorMessage,
                v.error,
            )
            digest.update(f"dv={rule!r}\n".encode())
        for conditional in ws.conditional_formatting:
            for rule in conditional.rules:
                dxf = rule.dxf
                look = (
                    dxf.fill.bgColor.rgb
                    if dxf and dxf.fill and dxf.fill.bgColor
                    else None,
                    dxf.font.color.rgb if dxf and dxf.font and dxf.font.color else None,
                    bool(dxf and dxf.font and dxf.font.b),
                )
                digest.update(
                    f"cf={conditional.sqref}|{rule.priority}|{rule.formula}|{look}\n".encode()
                )
    for key in sorted(wb.defined_names):
        digest.update(f"{key}={wb.defined_names[key].attr_text}\n".encode())
    return digest.hexdigest()[:10]


# 名前の指紋に入れる後直しの要求の正規形（シートの ID は固定の値）
CANONICAL_IDS = {spec.SHEET_LEDGER: 0, spec.SHEET_LATEST: 1}


def book_name(
    stem: str,
    wb,
    checks: list[Check],
    writes: list[list] | None = None,
    ledger: bool = False,
) -> str:
    """名前 = 生成器のブックの中身と、読むセル・期待値・幅・合否の式・後から書く値の指紋。

    台帳の冊（`ledger`）は、上げた後に送る後直しの要求（`fixups.ledger_requests`）も入れる。
    期待値・合否の式・後直しを直したら名前が変わり、古い読み戻しは使われない。`_accept` を
    足す前に決める（名前を A1 に入れるため）。
    """
    digest = hashlib.sha256(fingerprint(wb).encode())
    if ledger:
        digest.update(json.dumps(fixups.ledger_requests(CANONICAL_IDS)).encode())
    for check in checks:
        layout = (
            check.label,
            check.ref,
            check.want,
            check.tol,
            _ok_formula(0, check.want),
        )
        digest.update(repr(layout).encode())
    digest.update(repr((REL_TOL, PAIR, writes)).encode())
    return f"{stem}-{digest.hexdigest()[:10]}"


def _finish(
    stem: str,
    wb,
    checks: list[Check],
    expect_bad: tuple[str, ...] | None = None,
    writes: list[list] | None = None,
    ledger: bool = False,
) -> AcceptBook:
    name = book_name(stem, wb, checks, writes, ledger=ledger)
    add_accept_sheet(wb, name, checks)
    return AcceptBook(name, wb, checks, expect_bad, writes, ledger)


def books() -> list[AcceptBook]:
    out = []
    for example in EXAMPLES:
        wb = build_study("ja")
        fill_study(wb, example)
        out.append(_finish(example["id"], wb, study_checks(example)))
    by_id = {e["id"]: e for e in EXAMPLES}
    for language in TEXT_LANGUAGES:
        wb = build_study(language)
        fill_study(wb, by_id["E01"], language)
        out.append(_finish(f"E01_{language}", wb, study_checks(by_id["E01"], language)))
    eid, broken, labels = SENSITIVE
    wb = build_study("ja")
    fill_study(wb, by_id[eid])
    _break(wb, broken)
    out.append(
        _finish(f"{eid}_broken", wb, study_checks(by_id[eid]), expect_bad=labels)
    )
    rows = [
        None if r is None else _ledger_row(i, *r) for i, r in enumerate(LATEST_ROWS)
    ]
    out.append(_finish("latest", _ledger_book(rows), latest_checks(rows), ledger=True))
    overflow = _overflow_rows()
    out.append(
        _finish(
            "latest_overflow",
            _ledger_book(overflow),
            _overflow_checks(overflow),
            ledger=True,
        )
    )
    after = [_ledger_row(i, *r) for i, r in enumerate(AFTER_ROWS)]
    writes = [[_cell(row[key]) for key in spec.LEDGER_COLUMNS] for row in after]
    out.append(
        _finish(
            "latest_after",
            _ledger_book([]),
            latest_checks(after),
            writes=writes,
            ledger=True,
        )
    )
    return out


# --- 読み戻しと合否 ---------------------------------------------------------


def parse(text: str) -> dict[str, str]:
    pairs = dict(part.split("=", 1) for part in text.strip().split(PAIR))
    if set(pairs) != {"book", "n", "bad", "first"}:
        raise ValueError(f"A1 の項目が違う: {sorted(pairs)}")
    return pairs


def judge(book: AcceptBook, text: str) -> list[str]:
    """読み戻しの A1 の文字列で 1 冊を判定する。食い違いの文の一覧（空なら合格）。"""
    got = parse(text)
    problems = []
    if got["book"] != book.name:
        problems.append(f"{book.name}: 別のブックの読み戻し（{got['book']}）")
    if int(got["n"]) != len(book.checks):
        problems.append(f"{book.name}: 判定の数 {got['n']}（定義 {len(book.checks)}）")
    bad, first = int(got["bad"]), got["first"]
    if book.expect_bad is None and bad:
        problems.append(f"{book.name}: 食い違い {bad} — {first}")
    if book.expect_bad is not None and set(first.split(",")) != set(book.expect_bad):
        problems.append(f"{book.name}: 感度の版の食い違いが定義と違う（{first}）")
    return problems


def _readback(name: str) -> Path:
    """読み戻しのファイル: 1 行目にスプレッドシートの ID、2 行目に `_accept!A1` の文字列。

    controller が Google から読んで手で写す。道具は本当に読んだかを確かめられない（名前と
    判定の数が合わない写しは落とす）。ID は記録で、判定には使わない。
    """
    return READBACKS / f"{name}.readback.txt"


READBACK_LINES = 2  # ID と A1 の文字列


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build(out: Path = OUT) -> list[str]:
    """ブックを書き、読み戻しの無いものを `名前<TAB>ファイル参照` の行で返す。"""
    out.mkdir(parents=True, exist_ok=True)
    lines = []
    for book in books():
        path = out / f"{book.name}.xlsx"
        book.workbook.save(path)
        if not _readback(book.name).exists():
            lines.append(f"{book.name}\tsha256:{_sha256(path)}:{path.resolve()}")
    return lines


def check() -> tuple[int, list[str]]:
    problems, missing = [], []
    for book in books():
        path = _readback(book.name)
        if not path.exists():
            missing.append(book.name)
            continue
        lines = path.read_text(encoding="utf-8").splitlines()
        if len(lines) != READBACK_LINES or PAIR not in lines[1]:
            problems.append(f"{book.name}: 読み戻しの形が違う（{len(lines)} 行）")
            continue
        try:
            problems += judge(book, lines[1])
        except ValueError as error:
            problems.append(f"{book.name}: 読み戻しが読めない（{error}）")
    if missing:
        return 3, [f"読み戻しが無い: {name}" for name in missing]
    return (1 if problems else 0), problems


def main(argv: list[str]) -> int:
    if argv == ["build"]:
        lines = build()
        print(
            "\n".join(lines) if lines else "上げるものは無い（読み戻しがそろっている）"
        )
        return 0
    if len(argv) == 3 and argv[0] == "requests":
        ids = dict(arg.split("=", 1) for arg in argv[1:])
        print(json.dumps(fixups.ledger_requests({k: int(v) for k, v in ids.items()})))
        return 0
    if len(argv) == 2 and argv[0] == "values":
        book = next((b for b in books() if b.name == argv[1] and b.writes), None)
        if book is None:
            print(
                f"後から書く行を持つブックではない: {argv[1]}（build の一覧の latest_after の名前）"
            )
            return 2
        last = spec.LEDGER_FIRST_ROW + len(book.writes) - 1
        end = spec.ledger_column(spec.LEDGER_COLUMNS[-1])
        cell_range = f"{spec.SHEET_LEDGER}!A{spec.LEDGER_FIRST_ROW}:{end}{last}"
        print(
            json.dumps({"range": cell_range, "values": book.writes}, ensure_ascii=False)
        )
        return 0
    if argv == ["check"]:
        code, lines = check()
        print("\n".join(lines) if lines else f"受入 {BOOK_COUNT} 冊 すべて定義どおり")
        return code
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
