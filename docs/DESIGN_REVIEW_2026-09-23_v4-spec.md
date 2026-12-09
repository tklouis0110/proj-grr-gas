---
title: 設計レビュー — v4 spec の自己点検
created: 2026-09-23
target: docs/superpowers/specs/2026-09-23-v4-superpowers-backbone-design.md（規約本文は未変更）
method: design-review スキル（台帳は作業フォルダで作成、repo には置かない）
harness: Claude Code（Opus 5.5）
---

# 設計レビュー — v4 spec の自己点検（2026-09-23）

突合の相手: PROCESS / DECISIONS / scripts/README / pointer / vault-search 定義 / ROLE_BINDING（読むだけ）/ superpowers 6.4.1。
指摘はすべて spec 側で反映済み（規約本文は次 session 以降で変える）。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 |
|---|---|---|---|---|
| R-01 | 矛盾 | 沈黙 × 毎回 | .claude/agents/vault-search.md:51-52 | pull 型なのに、vault-search が他プロジェクトの LEARNINGS を探索対象にしていない |
| R-02 | 観測可能性 | 沈黙 × plan ごと | spec A 表「ledger の回収」 | SDD が作業フォルダを消す前の選択的な転記は、忘れても赤にならない |
| R-03 | 矛盾 | 赤 × ゲート時 | PROCESS.md:448, 464 | G2・G4 の必達が退役する `tasks/_TEMPLATE.md`・`tasks/` を要求したまま（B 表に無い） |
| R-04 | 矛盾 | 沈黙 × L2 時 | PROCESS.md:235, 328, 674 / ROLE_BINDING §3.2 | `executor: fast` を前提にした規約が B 表に無く、L2 規則が ROLE_BINDING と重なる |
| R-05 | 矛盾 | 手間 × 稀 | spec「次 session への注意」 | 「原則 3・4 の例外」は却下した選択肢の語。決定 2 は改訂 |
| R-06 | 値の散在 | 手間 × 稀 | spec A 表「蒸留の契機」 | spec に件数（値）が書かれていた。spec 冒頭の「数値は書かない」に反する |
| R-07 | 重複 | 手間 × 稀 | spec D 表「superpowers の版」 | 版の記録先が CHANGELOG と scripts/README の 2 つ |
| R-08 | 観測可能性 | 沈黙 × 毎回 | spec A 表「引く時点」 | vault-search を引いたかどうかが観測できない |
| R-09 | 保証の過大 | 沈黙 × 委譲時 | spec D 表「子 agent の定義」 | Claude Code でモデル引数だけで委譲する経路は未観測なのに F 表に無い |
| R-10 | 欠落 | 手間 × 稀 | spec B 表 | A 表で置き換えるとした PROCESS §2.1 の行が B 表に無い |

## 指摘

### R-01 vault-search が他プロジェクトの LEARNINGS を引けない
- 事実: 「vault 全体を grep しない。」「例外: `projects/<プロジェクト名>/` 配下の探索は…当該フォルダ内を」.claude/agents/vault-search.md:51-52、.codex/agents/vault-search.toml:53-54（再読済）
- 具体例: 守った場合 = ERP の不具合調査で xbar-r の同種の落とし穴が返る / 破った場合 = 当該プロジェクトしか探さず「該当なし」が返り、pull 型が静かに空振りする
- 正本: spec（決定 7 の pull 型）
- 修正: spec B 表に vault-search 2 定義の書き換えの行を追加（+1 行）

### R-02 ledger の回収が観測できない
- 事実: SDD の flow「Final review clean: delete this plan's workspace」（superpowers 6.4.1 subagent-driven-development/SKILL.md）（再読済）
- 具体例: 守った場合 = vault の plan の隣に ledger がある / 破った場合 = 作業フォルダが消え、L1 の Ruling が LEARNINGS に残らない
- 正本: spec A 表
- 修正: 回収を「ledger を丸ごと vault に保存（ファイルの有無で観測）＋ L1 以上だけ LEARNINGS に 1 行」に書き換え。pointer の締めの手順に 1 行（±0 行）

### R-03 G2・G4 の必達が退役物を要求する
- 事実: 「`tasks/_TEMPLATE.md` を本プロジェクト用に調整済み」PROCESS.md:448、「`tasks/` の accepted 分を archive」PROCESS.md:464（再読済）
- 具体例: 守った場合 = G2 が C 節の追加規約の調整を確かめる / 破った場合 = 存在しない雛形の確認で G2 を通せない
- 正本: spec（決定 6）
- 修正: spec B 表に PROCESS §6.4 の行を追加（+1 行）

### R-04 `executor` 前提の規約が残る
- 事実: 「契約に `executor: fast` を宣言し、N=3 で回す」PROCESS.md:328、「処理系の指定（frontmatter `executor`）は…契約 §6 に書く」PROCESS.md:235（再読済）
- 具体例: 守った場合 = L2 task は Eval M+A だけで表す / 破った場合 = 存在しない `executor` 欄を探して L2 の A判定が回らない
- 正本: spec（決定 2）。L2 規則は PROCESS §5.4.1 だけに置き、ROLE_BINDING §3.2 からは削る
- 修正: spec B 表に §4.2・§5.4.1・§10.4 と ROLE_BINDING の行を追加（+4 行）

### R-05〜R-10
- R-05: spec の「原則 3・4 の例外」を「B 表の ROLE_BINDING 行」への参照に置き換え（±0 行）
- R-06: 「2 プロジェクト」を「複数のプロジェクト（件数は PROCESS §7）」に。§7 に足す行として B 表に明記（±0 行）
- R-07: 版の正本を scripts/README に。CHANGELOG は変更の記録だけ（±0 行）
- R-08: Review Focus の行に引いた LEARNINGS のパスを添える、を追加（±0 行）
- R-09: F 表に「モデル引数だけの委譲は未観測。実装 session の最初に確かめる」を追加（+1 行）
- R-10: B 表に PROCESS §2.1 の行を追加（+1 行）

## 優先 3 件（速度 > トークン > Eval）

1. R-01 と R-08：pull 型の中身。直さないと Learning の改善が空振りする
2. R-03 と R-04：退役物への参照が残ると、G2 や L2 で作業が止まる
3. R-02：v4 で消える唯一の記録経路（後退報告の後継）

## 台帳の数

主題 12 / 重複 2 / 矛盾 5 / 観測不能 2 / 値の散在 1
前回記録（DESIGN_REVIEW_2026-09-22*）は v3 規約本文が対象で、本 spec とは対象が異なるため照合しない。
