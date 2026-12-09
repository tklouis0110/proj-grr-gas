---
title: LEDGER
owner: Takeru
created: 2026-08-16
updated: 2026-10-13
status: template
template_version: v4.0
---

# LEDGER — task 実測台帳

**書式区分: 追記のみ（append-only）。支柱ではない。**
書き直さない・並べ替えない・消さない。LEARNINGS と同じクラスの文書。

> **追記は `>>` / `Add-Content` で行う**（Edit で全文を読み込まない）。
>
> ```powershell
> Add-Content -Path tasks/_LEDGER.md -Value "| 2026-10-01-foo#3 | G2 | L0 | L0 | M | 1 | 0 | - | accepted 経過18 介入0 |" -Encoding UTF8
> ```
>
> ```bash
> printf '%s\n' "| 2026-10-01-foo#3 | G2 | L0 | L0 | M | 1 | 0 | - | accepted 経過18 介入0 |" >> tasks/_LEDGER.md
> ```
>
> `結果` 列は撤退条件の実測用に `accepted 経過<分> 介入<回>` の書式で書く（PROCESS §7 撤退条件）。`介入` は PROCESS §11.1 の基準に当たらない止まり（`plans/_RUNS.md` の Run の `none`）の回数で、経過は Run の start から数える。経過と介入は plan の最後の task の行にだけ書き、他の task の行は `-` にする（値は plan 単位）。

規約と閾値は PROCESS §5 / §7 が正。本書は実測だけを持つ。1 行 = plan の task 1 件（`<plan名>#<task 番号>`）。
fix round と保留の数は plan の `.ledger.md`（PROCESS §3.2）から数える。

## 指標の読み方（PROCESS §7 の差し替え根拠）

| 指標 | 意味するもの | 直す場所 |
|------|--------------|---------|
| **一発通過率**（fix round 0 で accepted） | plan の記述品質 | 低い → task の `Run:` / `Expected:` か Global Constraints の不足 |
| **実績L > 宣言L の割合** | 計画の浅さ | 高い → ゲート出口条件が甘い。G1 を見直す |
| **fix round が breaker に達した task** | task の粒度か plan の穴 | 多い → task を分割、plan を直す |
| **一致率** | **仕様の曖昧さの直接指標** | テンプレ改訂の効果測定の**主指標**。版数はここに紐づける |
| **保留の数** | reviewer 所見のうち受け入れなかったもの | 多い → reviewer の格か Review Focus を見直す |

> **ROLE_BINDING を変更したら、ここに区切り行を入れる**（対応表が変われば指標の意味が変わる）。
> `| — | — | — | — | — | — | — | — | ROLE_BINDING 変更 YYYY-MM-DD: xxx |`

G4（close-out）でテンプレート本体へフィードバックする。

> **観測の主体は人間。** AI の自己申告は補助。判定は verify の終了コードが正。

---

## 台帳

| plan#task | gate | 宣言L | 実績L | Eval | fix round | 保留 | 一致率 | 結果 |
|-----------|------|-------|-------|------|-----------|------|--------|------|

<!-- 以降、下に追記する。ここから記録開始。 -->
