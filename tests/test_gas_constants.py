"""実行時スクリプトの定数（gas/Constants.js）と、スクリプトの置き方の検査。

定数は生成器が唯一の定義。置いてあるファイルが生成器の出力と同じことを見る（手で直した・
生成器を変えて書き出し直していない、を止める）。スクリプトの振る舞いは Node のテスト
（gas/tests/）と言語の受入（tests/test_gas_language.py）が見る。
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

from src import fixups, gas_constants, i18n, printing, spec
from src.workbook import build_study

REPO = Path(__file__).resolve().parent.parent
GAS = REPO / "gas"
OUT = REPO / "out" / "_tests" / "gas"


@pytest.fixture(scope="module")
def data() -> dict:
    return gas_constants.constants()


def test_constants_file_is_the_generator_output() -> None:
    assert (GAS / "Constants.js").read_text(
        encoding="utf-8"
    ) == gas_constants.render(), (
        "gas/Constants.js が生成器の出力と違う。"
        "python -m src.gas_constants --out gas/Constants.js で書き出し直す"
    )


def test_rendered_file_is_a_script_and_a_node_module() -> None:
    text = gas_constants.render()
    header = text.split("var GRR_CONSTANTS", 1)[0]
    for source in (
        "src/spec.py",
        "src/gas_constants.py",
        "src/printing.py",
        "src/fixups.py",
        "src/locales/gas.json",
    ):
        assert source in header, source
    body = re.search(r"^var GRR_CONSTANTS = (\{.*?\n\});\n", text, flags=re.M | re.S)
    assert body and json.loads(body.group(1)) == gas_constants.constants()
    assert text.endswith(
        "if (typeof module !== 'undefined') {\n  module.exports = GRR_CONSTANTS;\n}\n"
    )


def test_cli_writes_the_file(capsys: pytest.CaptureFixture[str]) -> None:
    target = OUT / "Constants.js"
    assert gas_constants.main(["--out", str(target)]) == 0
    assert target.read_text(encoding="utf-8") == gas_constants.render()
    assert "定数を書き出しました" in capsys.readouterr().out


def test_cli_reports_a_failure_without_a_traceback(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    def broken() -> str:
        raise gas_constants.ConstantsError("書き出せない定義")

    monkeypatch.setattr(gas_constants, "render", broken)
    assert gas_constants.main(["--out", str(OUT / "never.js")]) == 1
    captured = capsys.readouterr()
    assert "定数を書き出せませんでした: 書き出せない定義" in captured.err
    assert "Traceback" not in captured.err


# --- 台帳の列（spec §5.2）---


def test_ledger_columns_follow_the_spec(data: dict) -> None:
    ledger = data["ledger"]
    assert ledger["columns"] == list(spec.LEDGER_COLUMNS)
    assert len(ledger["columns"]) == 27
    assert ledger["sheet"] == "Ledger"
    assert (ledger["firstRow"], ledger["maxRows"], ledger["warnRows"]) == (2, 1000, 950)
    assert ledger["idColumn"] == 27  # study_id は AA 列
    # 台帳の生成器が文字の形式（@）にした列の全部（手で書いた期待値）
    assert ledger["textFormatColumns"] == [
        "gauge_id",
        "gauge_name",
        "characteristic",
        "unit",
        "method",
        "basis",
        "verdict",
        "performed_by",
        "study_url",
        "study_id",
    ]
    assert ledger["transferNames"] == ["R_VERDICT", "CFG_LEDGER_URL"]
    # 2000-01-01 と 2100-12-31 の通し番号（1899-12-30 が 0）
    assert ledger["studyDateSerials"] == [36526, 73415]
    assert ledger["studyDateYears"] == [2000, 2100]
    # 手で書いた期待値（spec §5.2 の中身の列）
    assert ledger["sources"]["grr_pct"] == "R_GRR_PCT"
    assert ledger["sources"]["verdict"] == "R_VERDICT"
    assert ledger["sources"]["due_date"] == "R_DUE_DATE"
    assert ledger["sources"]["study_date"] == "CFG_STUDY_DATE"
    assert {k for k, v in ledger["sources"].items() if v.startswith("@")} == {
        "transferred_at",
        "study_url",
        "study_id",
    }
    assert set(ledger["numberColumns"]) | set(ledger["dateColumns"]) <= set(
        ledger["columns"]
    )


def test_every_ledger_source_is_a_study_name() -> None:
    names = spec.study_names()
    for key, source in gas_constants.LEDGER_SOURCES.items():
        assert source.startswith("@") or source in names, key


def test_ledger_sources_out_of_step_with_the_spec_stop(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sources = dict(gas_constants.LEDGER_SOURCES)
    sources.pop("unit")
    monkeypatch.setattr(gas_constants, "LEDGER_SOURCES", sources)
    with pytest.raises(gas_constants.ConstantsError, match=r"spec\.LEDGER_COLUMNS"):
        gas_constants.constants()


def test_unknown_ledger_source_stops(monkeypatch: pytest.MonkeyPatch) -> None:
    sources = dict(gas_constants.LEDGER_SOURCES, unit="CFG_NO_SUCH")
    monkeypatch.setattr(gas_constants, "LEDGER_SOURCES", sources)
    with pytest.raises(gas_constants.ConstantsError, match="名前付き範囲に無い"):
        gas_constants.constants()


# --- 言語（メモ・案内の文・ロケール）---


@pytest.fixture(scope="module")
def books() -> dict[str, object]:
    return {language: build_study(language=language) for language in i18n.LANGUAGES}


def test_language_tables(data: dict) -> None:
    assert data["languages"] == ["ja", "en", "th"]
    assert data["locales"] == {"ja": "ja_JP", "en": "en_US", "th": "th_TH"}
    assert data["languageKey"] == "grr.language.applied"
    assert data["languageCell"] == "B4"
    assert data["sheets"] == {"config": "Config", "order": "Order", "report": "Report"}
    assert len({tuple(row) for row in data["texts"]}) == len(data["texts"])


def test_notes_are_the_notes_of_each_language_build(data: dict, books: dict) -> None:
    """定数から引いたメモが、その言語でビルドした雛形のメモとセルごとに同じ。全部のメモを覆う。"""
    for index, language in enumerate(data["languages"]):
        built = {
            (ws.title, cell.row, cell.column): cell.comment.text
            for ws in books[language].worksheets
            for cell in ws._cells.values()
            if cell.comment is not None
        }
        from_constants = {}
        for box in data["notes"]:
            for row, column, text in box["cells"]:
                assert box["row"] <= row < box["row"] + box["rows"]
                assert box["column"] <= column < box["column"] + box["columns"]
                from_constants[(box["sheet"], row, column)] = data["texts"][text][index]
        assert from_constants == built, language
    # 手で数えた値（Config の 25 項目のうちメモのある 25 セルと Input の 1 セル）
    assert sum(len(box["cells"]) for box in data["notes"]) == 26


def test_help_texts_are_the_input_messages_the_fixups_send(
    data: dict, books: dict
) -> None:
    """案内の文が、後直しがその言語の雛形に送る `inputMessage` と、範囲ごとに同じ。"""
    for index, language in enumerate(data["languages"]):
        wb = books[language]
        sent = {
            (ws.title, target): fixups.validation_message(validation)
            for ws in wb.worksheets
            for validation, target in fixups.validation_targets(ws)
            if fixups.validation_message(validation)
        }
        from_constants = {
            (v["sheet"], v["range"]): data["texts"][v["text"]][index]
            for v in data["validations"]
        }
        assert from_constants == sent, language
    assert len(data["validations"]) == 19  # Config 16・Input 3（P2b の読み戻しの数）


def test_notes_that_differ_by_language_stop(monkeypatch: pytest.MonkeyPatch) -> None:
    def broken():
        ja, en, th = (build_study(language=code) for code in i18n.LANGUAGES)
        en[spec.SHEET_CONFIG]["B5"].comment = None
        return (ja, en, th)

    monkeypatch.setattr(gas_constants, "language_books", broken)
    with pytest.raises(gas_constants.ConstantsError, match="メモのセルが言語で違う"):
        gas_constants.constants()


# --- メニューと窓の文（src/locales/gas.json）---


def test_menu_names_match_the_guide_and_the_order_note() -> None:
    """Guide と Order の案内が書くメニューの名前（「GRR → …」）が、メニューの文と同じ。"""
    ui = gas_constants.ui_texts()
    for index, language in enumerate(i18n.LANGUAGES):
        title = ui["menu.title"][index]
        for key in ("guide.1.body", "order.note"):
            text = i18n.text(key, language)
            assert f"{title} → {ui['menu.order'][index]}" in text, (key, language)
        assert f"{title} → {ui['menu.transfer'][index]}" in i18n.text(
            "guide.7.body", language
        )


def test_ui_catalog_without_a_language_stops(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    catalog = tmp_path / "gas.json"
    catalog.write_text(
        json.dumps([{"key": "x", "ja": "あ", "en": "a"}]), encoding="utf-8"
    )
    monkeypatch.setattr(gas_constants, "UI_CATALOG", catalog)
    with pytest.raises(gas_constants.ConstantsError, match="欠けた言語"):
        gas_constants.ui_texts()


def test_ui_catalog_with_a_repeated_key_stops(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    record = {"key": "x", "ja": "あ", "en": "a", "th": "ก"}
    catalog = tmp_path / "gas.json"
    catalog.write_text(json.dumps([record, record]), encoding="utf-8")
    monkeypatch.setattr(gas_constants, "UI_CATALOG", catalog)
    with pytest.raises(gas_constants.ConstantsError, match="重なっている"):
        gas_constants.ui_texts()


# --- 測る順番・PDF ---


def test_order_table_fits_the_order_sheet(data: dict) -> None:
    order = data["order"]
    # 測定者 × 回 は最大 9 行、対応表は最大 10 行。消す範囲 A6:L29 は Order の印刷範囲 A1:L40 の中
    rows = spec.MAX_APPRAISERS * spec.MAX_TRIALS
    assert order["firstSequenceRow"] + rows - 1 < order["mapHeaderRow"]
    assert order["firstMapRow"] + spec.MAX_PARTS - 1 == order["lastRow"] == 29
    assert order["lastColumn"] - 2 == spec.MAX_PARTS  # C〜L が測る順の 10 列
    assert order["seedRow"] > 4  # Order の案内（A4）を消さない
    assert build_study()[spec.SHEET_ORDER].print_area == "'Order'!$A$1:$L$40"
    for row, column, _ in data["orderLabels"]:
        assert order["seedRow"] <= row <= order["lastRow"]
        assert order["firstColumn"] <= column <= order["lastColumn"]


def test_pdf_link_is_the_report_print_area(data: dict) -> None:
    assert data["pdf"] == (
        "https://docs.google.com/spreadsheets/d/{id}/export?format=pdf&gid={gid}"
        "&range=A1%3AL68&size=A4&portrait=false&scale=4&fzr=false"
        "&gridlines=false&top_margin=0.3&bottom_margin=0.3&left_margin=0.25&right_margin=0.25"
    )


def test_pdf_without_a_print_area_stops() -> None:
    wb = build_study()
    wb[spec.SHEET_REPORT].print_area = None
    with pytest.raises(printing.PrintError, match="印刷範囲"):
        printing.report_url_template(wb)


# --- スクリプトの置き方 ---
