---
title: GLOSSARY
owner: Takeru
created: 2026-06-25
updated: 2026-09-23
status: template
template_version: v3.0
---

# GLOSSARY — 用語集

チームや AI が同じ意味で言葉を使うための辞書。語の意味だけを書く（エンティティの関係と結合キーは ARCHITECTURE「データモデル」。PROCESS §6.7）。

## 技術用語

| 用語 | 定義 |
|------|------|
| [用語] | [定義] |

## 体系用語（テンプレート標準・変更しない）

| 用語 | 定義 |
|------|------|
| controller（= ARCHITECT）/ implementer / reviewer / VERIFIER / 役の子 | 役割。PROCESS §1。対応表は ROLE_BINDING（MASTER §5 はポインタ） |
| L0〜L3 | 後退階層。PROCESS §3 |
| 不可逆層 | 実装を捨てても消えないもの。ARCHITECTURE §11 |
| M / A / O / H 判定 | 受入判定の種別。PROCESS §5.2 |
| ゲート / Recycle / Kill | ゲートと判定語彙。PROCESS §6（ゲートは節目の phase の終わりに置く） |
| 節目 / 節目の phase | オーナーが止まって確かめる phase とその終わり。単独の「節目」は節目の phase の終わり。PROCESS §6.6 |
| 書式区分 | 書き直す / 追記 / 派生物 / 固定。MASTER §2 |
| 設計の式 / 要素 | 設計を 7 つの要素に分け、要素ごとに決まった置き場（正本）に埋める規則。PROCESS §6.7 |
| 依頼の用紙 | 依頼を要素ごとに書く用紙（`specs/*-brief.md`）。本文はオーナーの原文。PROCESS §6.7 |
| 書き戻し | 決まった設計を、実装の前に要素の置き場へ書き直すこと。PROCESS §6.7 |
| 変更の種類 | 新機能 / 変更 / 段階移行 / 統合。種類ごとに必須の要素がある。PROCESS §6.7 |
| 背骨 | 工程（spec → plan → 実行 → 締め）を回す仕組み。今は superpowers。DECISIONS STD-K |
| 契約 | template が持つ、superpowers に無い規約（STD-K の決定の一覧）。今は PROCESS |
| アダプタ | 契約の段と superpowers の版の対応・前もっての答えの正本・依る本文の一覧。project_template の `backbone/adapter-<版の名前>.md` |
| エンジン | 上流のファイルだけで組み立てた superpowers の固定の写し。各マシンの `<写し>/<版の名前>/`。合っているかは check-backbone が確かめる |
| gate の eval | 本物のハーネスを headless で動かし、止まりと読み込みが働くかを、ログのツール呼び出しと git・ファイルの状態から機械で決める試験。場面 E1〜E5 ごとに 成立／不成立／未観測。PROCESS §6 のゲート・scripts/README の段 ①〜⑤ とは別。project_template の scripts/README「gate の eval」 |
| 未処理の行 | pending-work がセッションの始めに出す `-- 未処理:` の行。そのセッションで片付けられるたまった仕事を知らせ、止めない。project_template の scripts/README「セッションの始めの知らせ」 |
| 確認点 | 確認を入れる所（spec の承認の前・plan レビュー・task の確認・最後の確認）。どれも同じ型で回す。PROCESS §6.8 |
| 役 | 確認点で観点ごとに立てる、読むだけの子。中身は project_template の `backbone/roles/`（gstack から写した役と、業務の役）。PROCESS §6.8 |
| 業務の観点 | plan の冒頭の行。経理・監査、データの品質、現場のうち当たるものを書き、最後の確認でその役を呼ぶ。PROCESS §2.2 |
| AUTO-FIX・ASK | 役の所見の振り分け。AUTO-FIX は聞かずに直す、ASK は controller が決めて Ruling を書く。PROCESS §6.8 |
| 所見の型 | 直した所見の種類の短い名前。ledger の `Role:` の行に書き、同じ型が PROCESS §7「同じ所見の型」の回数に達したら規則に落とす候補（F3）。PROCESS §11.5 |
| `<vault>` | セッションの始めに pending-work が `pending-work: vault <場所>` で出す vault の場所（接続先が `tklouis0110/vault` のものだけ）。クラウド実行時は pointer「vault の場所」のクラウドの行。pointer と PROCESS はこの場所でパスを書く。project_template の scripts/README「セッションの始めの知らせ」 |
| 行数の ratchet | verify の任意の節。上限を新しく超えたファイルだけを赤にする。PROCESS §9.2 |

## ドメイン用語（任意 / 編集して使う）

特定事業に依存しないのが基本。ここに扱う事業・領域の用語を追記する。

| 用語 | 定義 |
|------|------|
| [事業固有語] | [定義] |

## プロジェクト固有

| 用語 | 定義 |
|------|------|
| [略語・愛称] | [定義] |
