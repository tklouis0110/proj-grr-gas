---
title: v4.11 design-review の直し（a6c01af..5f3ee8d）の短いレビュー
created: 2026-12-08
対象: a6c01af..5f3ee8d
target: `git diff a6c01af 5f3ee8d` のうち PROCESS.md（§11.4 の 938 行・§11.5 の 949・953 行）、scripts/pointer.template.md（72 行）、scripts/README.md（125 行）、.codex/hooks/README.md（11 行）、scripts/harness-files.txt（5 行）。突き合わせ先は PROCESS §7 の「ディスクの空き」の行（639）、§6.8 の手順 6（601）、.claude/skills/promote-review/SKILL.md の手順 6 の 2.（65）、.claude/hooks/subagent-turn-cap.sh（24-31）、scripts/test/workflow-fanout.test.mjs:48、CHANGELOG.md v4.11
method: .claude/skills/design-review/SKILL.md の手順を直しの差分に絞って当てた。指摘は docs/DESIGN_REVIEW_2026-12-08_v4.11-fix.md の F-01〜F-04。`Workflow:` の行の書式は試験が固定しているので変えない前提で、直しが各指摘に答えているか、同じ内容を書く他の場所と合うか、新しい矛盾が入っていないかを grep で見た。読むだけで、本書のほかは書いていない
---

## 結論

F-01〜F-04 の直しは、どれも指摘に答えていて、新しい矛盾は文書の本文には入っていない。新しい指摘は 1 件（CHANGELOG の古い一文）。

- F-01: `空き` の欄を `Parallel:` だけに残し（`<GB か 未確認>`）、`Select:` から外した。Workflow と全体の試験は欄を持たず、線を下回ったときだけ知らせる（938 行）。SKILL.md:65 の「2 GB 未満なら Workflow を呼ばず、オーナーに 1 行で知らせる」、§7:639 の線、試験が固定する `Workflow:` の書式（workflow-fanout.test.mjs:48）と合う。`Select:` に空きを書けと言う本文はもう無い（601・953）。
- F-02: pointer:72 の「子がツールを 1 回以上呼んだ後に（hook はツールの呼び出しで数える）」は、hook が `a-<agent_id>` を書く条件（subagent-turn-cap.sh:24-31、PreToolUse で agent_id のある呼び出し）と合う。
- F-03: scripts/README.md:125 と .codex/hooks/README.md:11 は「各スレッドの controller が起動の報告で」に揃い、pointer:72 と同じ。「最初のスレッド」「初めて出した」は repo に残っていない。
- F-04: harness-files.txt:5 は hook を .codex/hooks/README.md、vault-search を scripts/README.md と分けて指す。scripts/README.md:125 に vault-search の説明がある。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 | 前回 ID |
|---|---|---|---|---|---|
| G-01 | 矛盾（古い記述） | 手間 × 稀 | CHANGELOG.md:23 | v4.11 の変更点の一文が「`Parallel:`・`Select:` の行に空きを書く」のまま。直しで `Select:` は外れた | F-01 の直し |

## 指摘

### G-01 CHANGELOG が `Select:` に空きを書くと言っている
- 事実: CHANGELOG.md:23「controller は重い作業（並列の組・全体の試験・Workflow）の前に測り、`Parallel:`・`Select:` の行に空きを書く（PROCESS §7・§11.4・§11.5）」。PROCESS.md:938・:949・:953 は、空きを書くのは `Parallel:` だけで、`Select:` に欄は無い（再読済）。CHANGELOG.md:26 の「直しを見た短いレビュー」の一文は、この点を直したとは言っていない
- 具体例: 守った = v4.11 を適用する人が CHANGELOG を読み、`Parallel:` にだけ空きを書く／破った = CHANGELOG を信じて `Select:` に `— 空き <GB>` を足し、§11.5 の書式と合わない行を ledger に書く。pending-work は `Select:` の欄を読まないので赤にはならない
- 正本: PROCESS.md:938・:949・:953
- 修正: 書き換え（±0 行）。CHANGELOG.md:23 の「`Parallel:`・`Select:` の行に空きを書く」を「並列の組の `Parallel:` の行に空きを書く（Workflow と全体の試験は欄が無く、線を下回ったときだけ知らせる）」にする。版の前に直せば足りる

## 文書別の要約提案

直しの差分に絞ったレビューなので、削減の提案は出さない。

## 優先 3 件

1. G-01: CHANGELOG.md:23 を PROCESS の現行に合わせる。ほかに急ぐものは無い。

## 台帳の数

主題 4（F-01〜F-04）/ 重複 0 / 矛盾 1（G-01）/ 観測不能 0 / 値の散在 0 / 参照の誤り 0。前回 4 件のうち、指摘に答えた直しは 4。直しが入れた新しい食い違いは、差分の外の CHANGELOG に 1。
