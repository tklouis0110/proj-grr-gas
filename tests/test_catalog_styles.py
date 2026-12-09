"""言語の文の表（i18n）と見た目の出口（styles）。"""

from __future__ import annotations

import re

import pytest
from openpyxl import Workbook

from src import i18n, spec, styles

JAPANESE = re.compile(r"[぀-ヿ㐀-鿿]")
THAI = re.compile(r"[฀-๿]")


def test_catalog_has_three_nonempty_languages():
    assert len(i18n.TEXTS) >= 180
    for key, values in i18n.TEXTS.items():
        assert len(values) == 3, key
        assert all(value.strip() for value in values), key


def test_english_and_thai_are_translated():
    """en と th に日本語が残らない。th は全部の文にタイ文字がある（訳し忘れを拾う）。"""
    for key, (_, en, th) in i18n.TEXTS.items():
        assert not JAPANESE.search(en), key
        assert not JAPANESE.search(th), key
        assert THAI.search(th), key


def test_placeholders_match_across_languages():
    """`{k}` などの差し込みは 3 言語で同じ（式の SUBSTITUTE と生成器の replace が当たる）。"""
    for key, values in i18n.TEXTS.items():
        found = [sorted(re.findall(r"\{[a-z]+\}", value)) for value in values]
        assert found[0] == found[1] == found[2], key


def test_every_config_item_has_a_label_and_a_note():
    for item in spec.CONFIG_ITEMS:
        assert f"config.{item.key}" in i18n.TEXTS
        assert f"note.{item.key}" in i18n.TEXTS
    for key in spec.LEDGER_COLUMNS:
        assert f"ledger.{key}" in i18n.TEXTS
    for verdict in spec.VERDICTS:
        assert f"verdict.{verdict}" in i18n.TEXTS
    for reason in spec.REASONS:
        assert f"reason.{reason}" in i18n.TEXTS


def test_guide_says_do_not_delete_ledger_rows():
    """P1a の最終の確認の Ruling: 台帳の行を手で消すと Latest が壊れる → Guide に書く。"""
    assert "台帳の行を消さない" in i18n.text("guide.7.body", "ja")
    assert "Do not delete ledger rows" in i18n.text("guide.7.body", "en")


def test_expression_points_at_the_catalog_row():
    row = i18n.ROWS["title.Config"]
    assert row == spec.LANG_FIRST_ROW
    assert i18n.expression("title.Config") == "INDEX(lang!$B$2:$D$2,1,LANG_INDEX)"
    assert i18n.cell("title.Config").startswith("=INDEX(")
    assert i18n.text("title.Config", "en") == "Study settings"
    with pytest.raises(ValueError):
        i18n.text("title.Config", "fr")
    with pytest.raises(KeyError):
        i18n.text("missing", "ja")


def test_styles_are_the_only_hex_exit():
    assert styles.argb("head") == "FF121A16"
    assert styles.rgb("amber") == "E2A33B"
    assert set(styles.verdict_fills()) == set(spec.VERDICTS)
    assert styles.wrap_height(3) == 49.5
    assert styles.wrap_height(100) == styles.MAX_ROW_HEIGHT


def test_register_styles_once_and_9pt_default():
    wb = Workbook()
    styles.register_styles(wb)
    styles.register_styles(wb)
    names = [s for s in wb.named_styles if s.startswith("grr_")]
    assert len(names) == len(set(names)) == 8
    assert wb._named_styles["Normal"].font.sz == styles.SIZE
