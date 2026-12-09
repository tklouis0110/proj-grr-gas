"""言語の受入（spec §6 の P3 の出口「言語の受入（ja→en→th→ja）の定義どおり」）。

日本語でビルドした調査の雛形から状態（メモ・入力規則の案内の文・Config の値・名前付き範囲・
ロケール）を組み、実際の gas/ をエミュレータ（tools/gas_emulator.js。Node）で動かして、
開く → 測る順番を作る → 言語を en → th → ja と替える。替えるたびに、メモ・案内の文・ロケール・
測る順番の表の文が、その言語でビルドした雛形（生成器の定義）と同じになることを見る。
Google の上で単純トリガーが発火することと、画面での見え方は H（R-16）。
"""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

import pytest

from src import fixups, gas_constants, i18n, spec
from src.workbook import build_study

REPO = Path(__file__).resolve().parent.parent
EMULATOR = REPO / "tools" / "gas_emulator.js"
NODE = shutil.which("node")


def _notes(wb) -> dict[str, dict[str, str]]:
    return {
        ws.title: {
            f"{cell.row},{cell.column}": cell.comment.text
            for cell in ws._cells.values()
            if cell.comment is not None
        }
        for ws in wb.worksheets
    }


def _help_texts(wb) -> dict[str, dict[str, str]]:
    return {
        ws.title: {
            target: fixups.validation_message(validation)
            for validation, target in fixups.validation_targets(ws)
            if fixups.validation_message(validation)
        }
        for ws in wb.worksheets
    }


def study_state(language: str = "ja") -> dict:
    """その言語でビルドした雛形の状態（エミュレータの形。Config の値は式でないものだけ）。"""
    wb = build_study(language=language)
    notes = _notes(wb)
    helps = _help_texts(wb)
    sheets = {}
    for sheet_id, ws in enumerate(wb.worksheets):
        cells = {}
        if ws.title == spec.SHEET_CONFIG:
            for item in spec.CONFIG_ITEMS:
                value = ws[item.cell].value
                if value is not None and not str(value).startswith("="):
                    cells[f"{item.row},2"] = value
        sheets[ws.title] = {
            "sheetId": sheet_id,
            "cells": cells,
            "notes": notes[ws.title],
            "validations": {
                target: {"helpText": text} for target, text in helps[ws.title].items()
            },
        }
    return {
        "spreadsheetId": "1TemplateTemplateTemplate0123456789",
        "url": "https://docs.google.com/spreadsheets/d/1TemplateTemplateTemplate0123456789/edit",
        "timeZone": fixups.TIME_ZONE,
        "locale": fixups.LOCALES[language],
        "now": "2026-12-09T10:00:00+07:00",
        "properties": {},
        "names": spec.study_names(),
        "sheets": sheets,
    }


def run(state: dict, event: str, tmp: Path, *args: str) -> dict:
    source = tmp / "state.json"
    target = tmp / "out.json"
    source.write_text(json.dumps(state, ensure_ascii=False), encoding="utf-8")
    done = subprocess.run(
        [NODE, str(EMULATOR), str(source), event, str(target), *args],
        capture_output=True,
        text=True,
        check=False,
    )
    assert done.returncode == 0, done.stderr + done.stdout
    return json.loads(target.read_text(encoding="utf-8"))


@pytest.mark.skipif(NODE is None, reason="node が無い")
def test_language_round_trip_matches_each_language_build(tmp_path: Path) -> None:
    ui = gas_constants.ui_texts()
    labels = gas_constants.ORDER_LABELS
    result = run(study_state("ja"), "open", tmp_path)
    assert result["writes"]["menus"][0]["name"] == "GRR"
    result = run(result["state"], "menu:grrMakeOrder", tmp_path)
    assert result["writes"]["grids"], "測る順番を書いていない"
    previous = "ja"
    for language in ("en", "th", "ja"):
        result = run(
            result["state"],
            "edit-language",
            tmp_path,
            "--value",
            language,
            "--old",
            previous,
        )
        state, writes = result["state"], result["writes"]
        assert writes["errors"] == [], language
        built = build_study(language=language)
        expected_notes = _notes(built)
        expected_helps = _help_texts(built)
        for title, sheet in state["sheets"].items():
            assert sheet["notes"] == expected_notes[title], (language, title)
            got = {r: v["helpText"] for r, v in sheet["validations"].items()}
            assert got == expected_helps[title], (language, title)
        assert state["locale"] == fixups.LOCALES[language]
        assert state["properties"][gas_constants.LANGUAGE_KEY] == language
        order = state["sheets"][spec.SHEET_ORDER]["cells"]
        index = i18n.LANGUAGES.index(language)
        for row, column, key in labels:
            assert order[f"{row},{column}"] == ui[key][index], (language, key)
        # 言語を替えて書いたのは、メモ・案内の文・表の文・ロケールだけ（Config の値・Order の番号は書かない）
        assert {(w["sheet"], w["row"]) for w in writes["values"]} <= {
            (spec.SHEET_ORDER, row) for row, _, _ in labels
        }
        assert writes["grids"] == [] and writes["cleared"] == []
        previous = language


@pytest.mark.skipif(NODE is None, reason="node が無い")
def test_reopening_in_the_same_language_writes_nothing(tmp_path: Path) -> None:
    """覚えた言語と同じなら、開いても何も書かない（開くたびに文を書き直さない）。"""
    first = run(study_state("ja"), "open", tmp_path)
    again = run(first["state"], "open", tmp_path)
    writes = again["writes"]
    assert (
        writes["notes"] == [] and writes["helpTexts"] == [] and writes["locale"] is None
    )


@pytest.mark.skipif(NODE is None, reason="node が無い")
def test_first_open_of_the_template_writes_nothing_but_remembers(
    tmp_path: Path,
) -> None:
    """日本語でビルドした雛形を日本語で開くと、文はもう同じなので書かず、言語だけ覚える。"""
    result = run(study_state("ja"), "open", tmp_path)
    writes = result["writes"]
    assert (
        writes["notes"] == [] and writes["helpTexts"] == [] and writes["locale"] is None
    )
    assert result["state"]["properties"][gas_constants.LANGUAGE_KEY] == "ja"
