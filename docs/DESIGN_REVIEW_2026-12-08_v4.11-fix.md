---
title: v4.11 版の前の design-review の直し（0935504..a6c01af）の短いレビュー
created: 2026-12-08
対象: 0935504..a6c01af
target: `git diff 0935504 a6c01af` のうち docs/DESIGN_REVIEW_2026-12-08_v4.11.md を除く 15 ファイル（.claude/skills/promote-review/SKILL.md、.claude/workflows/promote-review-scan.js、.codex/hooks/README.md、GLOSSARY.md、PROCESS.md §11.4・§11.5、backbone/prompts/plan-challenge.md・spec-challenge.md、docs/APPLY_RELEASE.md §2.4、scripts/README.md、scripts/design-docs.txt、scripts/harness-files.txt、scripts/pointer.template.md、scripts/test/cloud・review-due・workflow-scan.test.mjs）。突き合わせ先は同じ主題を持つ PROCESS.md §2.5・§6.6〜§6.8・§7・§11.1・§11.5、CHANGELOG.md v4.11、.claude/hooks/subagent-turn-cap.sh、.claude/settings.json、scripts/review-due.mjs、docs/TEMPLATE_LEARNINGS.md「v4.11 P0 の答え」
method: .claude/skills/design-review/SKILL.md の手順を直しの差分に絞って当てた（台帳は repo の外。行は現物から作り、出力前に引用を再読）。各直しが元の指摘（docs/DESIGN_REVIEW_2026-12-08_v4.11.md の一覧と各指摘の「修正」「処置」）の求めたことをしているか、求めていないことをしていないか、同じ規約を持つほかの場所と合うか、直しで新しい矛盾・黙った規約・誤った参照が入っていないかを見た。`node --test` で cloud・review-due・workflow-scan・pointer の試験（48 件、緑）を回し、review-due.mjs の globToRegExp で新しい 3 行が当たることを確かめた。読むだけで、本書のほかは書いていない
---

行番号は a6c01af のもの。

## 結論

直した 22 件は、どれも指摘が求めたことをしていて、求めていないことはしていない（B-05・A-04 は処置の欄どおり一部だけ直した）。次の点は実装と合っていた。

- pointer の確かめのパス `${TMPDIR:-/tmp}/claude-subagent-cap/a-<agent_id>` は hook（.claude/hooks/subagent-turn-cap.sh:30-31）と同じ。
- 戻り値の `agents` は、範囲ごとの pick と候補ごとの check の数の和で、戻らなかった子も入る（promote-review-scan.js:86-107）。SKILL.md:132 の説明もこれと合う。
- design-docs.txt に足した 3 行は review-due の glob で当たる。`.claude/workflows/*.js` はフォルダをまたがない。
- 止まりに付けた S2・S5・reason `env` は、PROCESS §11.1 の基準表と §11.5:957 の分類に合う。
- `pull --rebase --autostash` を書いている所はほかに無い。cloud.test.mjs:60 の「pull --rebase」もそのまま含む。

新しい指摘は 4 件。どれも稀にしか踏まず、沈黙して毎セッション規約が破られるものは無い。

- F-01: §11.4 で空きを測れと言う作業と、§11.5 で空きを書く行が食い違う。
- F-02: hook の発火の確かめで、ツールを呼ばない子を「発火なし」と取り違えうる。
- F-03: 発火を確かめる担い手が、pointer では各スレッド、README 2 つでは最初のスレッドになっている。
- F-04: harness-files.txt の「仕組みは .codex/hooks/README.md」が vault-search も指すが、その説明は向こうに無い。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 | 前回 ID |
|---|---|---|---|---|---|
| F-01 | 矛盾（規約と記録の欄） | 沈黙 × 委譲時 | PROCESS.md:938・:949・:953・:639 | 空きを測る作業（並列の組・全体の試験・Workflow）と、空きを書く行（`Parallel:`・`Select:`）が合わない | A-04 の直し |
| F-02 | 矛盾（実装と） | 手間 × 稀 | scripts/pointer.template.md:72、.claude/hooks/subagent-turn-cap.sh:24・30-31 | 「子を初めて出した後に `a-<agent_id>` を見る」だと、ツールを呼ばなかった子では hook が動いていても「発火なし」で止まる | B-01 の直し |
| F-03 | 矛盾（担い手） | 手間 × 稀 | scripts/README.md:125、.codex/hooks/README.md:11、pointer:72 | 確かめるのが「最初のスレッドの controller」（README 2 つ）と、各スレッドの起動の報告（pointer）で違う | B-01 の直し |
| F-04 | 参照の誤り | 手間 × 稀 | scripts/harness-files.txt:5 | 「（仕組みは .codex/hooks/README.md）」が vault-search も指すが、vault-search の説明は scripts/README.md:125 にしか無い | B-04 の直し |

## 指摘

### F-01 空きを測る作業と、空きを書く行が合わない
- 事実: PROCESS.md:938「重い作業（並列の組・全体の試験・Workflow）の前に…`--disk` で空きを測り…測った空きは `Parallel:`・`Select:` の行に書く（§11.5）」。:953 の `Select:` は「task の確認と最後の確認」（段 4 の役の組）の行で、:938 と :639 の「重い作業」に入っていない。全体の試験と Workflow は測る作業に入っているが、:955 の `Workflow:` の行にも、ほかの行にも空きの欄が無い（再読済）
- 具体例: 守った = Workflow の前に `--disk` を回し、空きを書く場所があってその回の ledger に残る／破った = `Select:` を書くときに、測れと言われていないので起動時の値を写して空きの欄を埋める。一方、Workflow の前に測ったかどうかはどこにも残らない。どちらも赤にならない
- 正本: §7:639 の「重い作業」の列（見直しの指標「止めた件数」を数えるのは測る作業の側）
- 修正: 書き換え（±0 行）。PROCESS.md:938 と :639 の重い作業に「確認点の役の組（段 4）」を足し、`Select:` の欄に測る根拠を与える。Workflow の空きは `Workflow:` の行（:955）の尻に ` — 空き <GB>` を 1 項足す。全体の試験は書く行が無いので、:938 に「全体の試験の空きは ledger に書かない（止めたときだけ Run 行）」と 1 句足す。クラウドで書く値は :949・:953 の書式に「（クラウドは `未確認`）」と書き添えて、:938 の「空きは未確認」と同じ語にする。spec §2.5 に触れるなら、オーナーに聞く

### F-02 ツールを呼ばない子では、hook が動いていても「発火なし」で止まる
- 事実: pointer:72「子を初めて出した後に `ls "${TMPDIR:-/tmp}/claude-subagent-cap/"` で `a-<agent_id>` があるかを見て…無ければ子を出すのをやめて止まって報告する（reason `env`。ターン上限が掛かっていない）」。subagent-turn-cap.sh は PreToolUse の hook で、:24 は `agent_id` の無い呼び出しで抜け、:30-31 で `a-$agent` を書くのは子がツールを呼んだときだけ（再読済）
- 具体例: 守った = 1 回以上ツールを呼んだ子が戻った後に見て、`a-` があれば「発火あり」と報告する／破った = brief だけで答えてツールを呼ばなかった子の後に見て、`a-` が無いのでスレッドを `env` で止める
- 正本: hook の実装（数えるのはツールの呼び出し）
- 修正: 書き換え（±0 行）。pointer:72 の「子を初めて出した後に」を「ツールを呼んだ子が初めて戻った後に」にする

### F-03 確かめる担い手が、pointer では各スレッド、README では最初のスレッド
- 事実: scripts/README.md:125「最初のスレッドの controller が子を 1 本走らせた後に…確かめる（pointer「クラウド実行時」の 1）」。.codex/hooks/README.md:11「最初のスレッドの controller が確かめる。pointer「クラウド実行時」の 1」。pointer:72 の 1 は `CLAUDE_CODE_REMOTE` が true のスレッドが毎回読む「起動の報告」に入っている（再読済）
- 具体例: 守った = どのスレッドも最初の子の後に確かめ、報告に 1 行書く（pointer どおり）／破った = README を読んだオーナーが「最初のスレッドで済んだ」と思い、後のスレッドの報告にある「発火なし」の止まりを想定外と受け取る
- 正本: pointer:72（確かめを受け持つのは pointer。README 2 つはそこを指しているだけ）
- 修正: 書き換え（±0 行）。scripts/README.md:125 と .codex/hooks/README.md:11 の「最初のスレッドの controller が」を「各スレッドの controller が」にする

### F-04 「仕組みは .codex/hooks/README.md」が vault-search も指している
- 事実: scripts/harness-files.txt:5「Claude Code の hook と vault-search は、PC 全体に加えてクラウドのスレッド用に repo にも置く（仕組みは .codex/hooks/README.md）」。.codex/hooks/README.md には vault-search の行が 0 件。vault-search を repo に置く理由と、手元でどちらの版が勝つかは scripts/README.md:125 にある（再読済）
- 具体例: 守った = vault-search を repo に置く理由を scripts/README.md:125 で読む／破った = 一覧から .codex/hooks/README.md を開き、vault-search の扱いが見つからない
- 正本: hook は .codex/hooks/README.md（PROCESS.md:163）、vault-search は scripts/README.md:125
- 修正: 書き換え（±0 行）。括弧を「（hook の仕組みは .codex/hooks/README.md、vault-search は scripts/README「ターン上限 hook」のクラウドの段）」にする

## 文書別の要約提案

直しの差分に絞ったレビューなので、文書ごとの削減は出さない。上の 4 件はどれも ±0 行。

## 優先 3 件

1. F-01: 記録の欄と測る規約を合わせる。今のままだと、§7 の「止めた件数で見直す」の数が取れない。
2. F-02: クラウドの最初の子で、誤って止まるのを防ぐ。
3. F-03: README 2 つの担い手を pointer に合わせる。F-04 は同じ機会に括弧を直せば足りる。

## 台帳の数

主題 22（直した指摘ごと）/ 重複 0 / 矛盾 3（F-01〜F-03）/ 観測不能 0 / 値の散在 0 / 参照の誤り 1（F-04）。
前回 27 件（直した 22・オーナーに聞く 5。B-05 は一部）のうち、直しが求めた形になっている 22（B-05・A-04 は処置の欄どおり一部）。直しが入れた新しい食い違い 4。
