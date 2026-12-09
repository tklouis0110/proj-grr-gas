"""実行時スクリプト（gas/）の置き方の検査: 権限・使うサービス・送るファイル・メニューと窓の文のキー。

振る舞いは Node のテスト（gas/tests/）が見る。
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from src import gas_constants

REPO = Path(__file__).resolve().parent.parent
GAS = REPO / "gas"


def test_ui_texts_have_three_languages_and_the_keys_the_script_uses() -> None:
    data = gas_constants.constants()
    ui = data["ui"]
    assert all(len(values) == 3 and all(values) for values in ui.values())
    code = (GAS / "Code.js").read_text(encoding="utf-8")
    used = set(re.findall(r"grrText_\(book, '([a-z_.]+)'\)", code))
    used |= set(
        re.findall(
            r"'(transfer\.[a-z_]+)'", (GAS / "Logic.js").read_text(encoding="utf-8")
        )
    )
    used |= {label[2] for label in data["orderLabels"]}
    assert used <= set(ui), sorted(used - set(ui))
    assert set(ui) - used <= {
        "transfer.near",
        "transfer.over",
    }  # ledgerNotice が返すキー


def test_manifest_asks_only_for_sheets_and_the_menu() -> None:
    """権限は spreadsheets（台帳を openById で開く）と script.container.ui（メニュー・窓）だけ。"""
    manifest = json.loads((GAS / "appsscript.json").read_text(encoding="utf-8"))
    assert manifest == {
        "timeZone": "Asia/Bangkok",
        "exceptionLogging": "STACKDRIVER",
        "runtimeVersion": "V8",
        "oauthScopes": [
            "https://www.googleapis.com/auth/spreadsheets",
            "https://www.googleapis.com/auth/script.container.ui",
        ],
    }


def test_script_uses_only_the_needed_services() -> None:
    """時間のトリガー・外への通信・Drive・メールを使わない。Logic は Google のサービスを呼ばない。"""
    code = (GAS / "Code.js").read_text(encoding="utf-8")
    assert re.search(r"^function onOpen\(", code, flags=re.M)
    assert re.search(r"^function onEdit\(", code, flags=re.M)
    for forbidden in (
        "ScriptApp",
        "UrlFetchApp",
        "DriveApp",
        "MailApp",
        "GmailApp",
        "CalendarApp",
        "DocumentApp",
        "openByUrl",
        "getActiveUser",
        "getEffectiveUser",
        "deleteRow",
        "insertRow",
        "appendRow",
    ):
        assert forbidden not in code, forbidden
    # 台帳を開くので、付いているファイルだけに限る印（@OnlyCurrentDoc の行）を置かない
    assert not re.search(r"^ \* @OnlyCurrentDoc", code, flags=re.M)
    assert code.count("openById(") == 1
    logic = (GAS / "Logic.js").read_text(encoding="utf-8").split("var GrrLogic", 1)[1]
    for service in (
        "SpreadsheetApp",
        "PropertiesService",
        "HtmlService",
        "Utilities",
        "GRR_CONSTANTS",
    ):
        assert service not in logic, service


def test_only_the_four_script_files_are_pushed() -> None:
    assert (GAS / ".claspignore").read_text(encoding="utf-8").split() == [
        "**/**",
        "!appsscript.json",
        "!Constants.js",
        "!Logic.js",
        "!Code.js",
    ]
