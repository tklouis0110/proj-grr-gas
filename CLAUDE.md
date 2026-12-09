---
title: CLAUDE
owner: Takeru
created: 2026-06-25
updated: 2026-09-23
status: template
template_version: v3.0
---

# [プロジェクト名] — 仕様書

> **位置づけ**: 本書は要素 5「振る舞いと判定」の正本（PROCESS §6.7）。ほかの要素は PROCESS §6.7 の表の置き場が持ち、本書には書かない（二重管理になる）。全体像は `MASTER.md`、設計判断は `DECISIONS.md`。
> 2パターン（PoC→本番）で進める場合、本書は **パターンA（PoC）** の仕様とし、本番は `ARCHITECTURE_WEB.md` を参照する。
>
> **本書はコード repo ではなく vault 側にある。** コード repo 直下の `CLAUDE.md` は
> vault への道しるべ（pointer）であって、本書とは別物。

## モジュール仕様

モジュールの責務・入出力の型・検証手段は ARCHITECTURE「モジュール構成と責務」。本書はモジュールごとの振る舞いだけを書く。

### `[module_a]`

- 業務ルール・計算: [...]
- 期待出力: [入力ごとの期待出力の置き場（フィクスチャ。PROCESS §5.3 の Oracle）]

### `[module_b]`

- 業務ルール・計算: [...]
- 期待出力: [...]

### `[ui]`

- 画面ごとの表示と操作: [起動・画面構成・主要操作]
