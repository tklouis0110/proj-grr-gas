---
title: v4.11 子の出し方を道具で分ける — 確認点と SDD は Agent、大量の読むだけの展開は Workflow（オーナーの入口から）
created: 2026-12-07
status: 承認済み v3（2026-12-07 オーナー「その他は推奨設定で良いです」。§5 の 3 点は推奨どおり。PROCESS §6.7 の builder check の子・spec の挑戦の子は v2 に対して実施済み。所見の扱いは §6）
種類: 変更
プロジェクトの段階: 正規
用紙: なし
foldback: 未
scope: project_template — PROCESS §6.8・§7・§8.3・§9・§11.4・§11.5、DECISIONS（STD-L を新設）、`.claude/skills/promote-review/SKILL.md`、ターン上限の hook 3 本の値（`.claude/hooks/subagent-turn-cap.sh`・`.codex/hooks/subagent-turn-cap.ps1`・`.opencode/plugin/subagent-turn-cap.js`）と試験、`scripts/check-backbone.mjs`（ディスクの空き）、CHANGELOG・VERSION
basis: 2026-12-07 のオーナーとの対話（claude.ai のチャットで草案 v1、Claude Code のセッションで v1 の精査と v2 の方針）、上流レビュー 2026-12-07#1（採用・template）、Claude Code の文書（2026-12-07 に読んだ: workflows・sub-agents・settings・settings-reference・env-vars）、現物（§1）
---

# v4.11 子の出し方を道具で分ける

> **位置づけ**: 上流レビュー 2026-12-07#1 を反映する改訂。草案 v1（ultracode を常時 on にし、確認点を保存した workflow で回す）を、精査（§1.4）とオーナーの判断（§0 の 5〜7）で置き換えた。
> **superpowers のスキル本文は変えない**（DECISIONS STD-K）。工程の順序と状態、implementer・task reviewer の出し方、fix round は今のまま。
> **Dynamic workflow は有効のまま**（`disableWorkflows` は使わない）。**ultracode は常時 on にしない**（§2.1。見直しの条件は §2.6）。
> **Codex・OpenCode は今のまま**（子の同時 dispatch）。Workflow は Claude Code にしか無い。

## 0. 目的と決定の記録

**目的**: 子をどの道具で出すかを規約で決める。途中で controller が判断する並列は Agent、件数が多く手順が決まった読むだけの展開は Workflow。Workflow はオーナーが起動した入口（スキル・保存した workflow・発言）からだけ動かし、opt-in をハーネスの条件どおりに満たす。

1. 確認点で Workflow を誤って呼ぶこと（空のスクリプト、opt-in なし）が無くなる
2. 大量の読むだけの展開（この版では上流レビューの読み残し）が、止まっても再開でき、所見の本文が controller の文脈に入らない形で回る
3. 入れ子（Agent の 3 層）・セッション合計・ディスクの線を template の値として持ち、マルチタスクの量を測りながら上げられる

**合格**（版の後の plan 10 本と、通常の上流レビュー 2 回で測る）:
- (a) Workflow の誤り 0: 確認点・SDD で Workflow を呼んだ件が 0 件。数える先は `plans/_RUNS.md` の Asked/Unasked、plan の ledger の `Final review:` の行、各プロジェクトの LEARNINGS の grep（`Workflow`）。あわせて規約で、Workflow を呼んだら ledger に `Workflow:` の行を 1 行書く（§2.2。呼んだのに行が無い件も数えられるよう、LEARNINGS の grep を残す）
- (b) 上流レビューの読み残し: 通常の上流レビュー（オーナーが特定の 1 件だけを頼んだ臨時の回は数えない）2 回のうちに、`_PROMOTION_LEDGER.md` の「範囲」の行の読み残しが「なし」になる。基準は版を出した時点の `git diff --stat <基準>..HEAD -- 'projects/*/LEARNINGS.md'` の実数（2026-12-07 は 3f15f66..HEAD で 19 ファイル・追加 8,322 行。うち proj-fs_mono_repo が約 4,500 行）
- (c) ハーネス非依存の維持: Codex・OpenCode で gate の E1〜E4 が今までどおり成立する。promote-review は今も Claude Code だけのスキル（`claude --add-dir` で起動）なので、移植はしない。SKILL.md に「Workflow が無ければ同じ手順を子で順に回す」と書くだけ
- (d) P0 の問い（§2.8）の答えが `docs/TEMPLATE_LEARNINGS.md` にある

**オーナーの発言と回答**（原文。最後の列は入った先。PROCESS §6.7 の自己点検）:

| # | 決まったこと | オーナーの発言・回答 | 入った先 |
|---|---|---|---|
| 1 | Dynamic workflow を有効のまま使う | 「Dynamic workflowを有効にしたい」 | §2.1 |
| 2 | 方針 | 「コンセプトは最大効率最大品質、マルチエージェントとサブエージェントのネストでとにかくマルチタスク」 | §0、§2.4・§2.5 |
| 3 | 上流レビュー 2026-12-07#1 は template へ | 「採用（template）」 | §2.2 |
| 4 | 改訂まで進める | 「続けて改訂まで進める」 | 本書 |
| 5 | 子と Workflow は用途が違う | 「用途が違うという認識だったのだが」 | §2.2 |
| 6 | 指示書で定義して分けて使う | 「それは指示書の中で定義して分けて使用できないのか」 | §2.2・§2.3 |
| 7 | 設定は査定して推奨のものにする | 「査定して推奨する設定にすればいいのでは？」 | §2.1（査定は §2.6） |
| 8 | §5 の 3 点（セッション合計 5,000・ディスクの線 20 GB／10 GB・入口は上流レビューだけ）と spec の承認 | 「その他は推奨設定で良いです」 | §2.1・§2.3・§2.5 |
| 9 | ディスクの線を 5 GB で知らせ、2 GB で重い作業を始めないに変える | 「５GB、２GBに制限を変えてください」 | §2.5 |

## 1. 現物（2026-12-07 に読んだ）

### 1.1 template の規約
- PROCESS §11.4 の末尾: 「並列は各ハーネスの子の同時 dispatch で行い、ハーネス固有の一括実行の機能には寄せない（§9）」
- PROCESS §6.8 の 3: 「選んだ役を文脈を持たない子として同時に出す」。道具は書いていない
- PROCESS §9: 「ハーネス依存を 3 点に閉じ込める」
- 確認点の型の元の gstack の `/review`（Review Army。`review/sections/review-army.md` の Step 4.5。2026-12-07 に Mac の gstack 1.87.4.0 で読んだ）は「launch an independent subagent via the Agent tool. Launch ALL selected specialists in a single message」と道具を決めている。template は役の中身（`backbone/roles/gstack/`）だけを写し、gstack のスキルは呼ばない（SOURCE.md）ので、この出し方の 1 行は template のプロジェクトに届いていない。§2.2 はこれを PROCESS に戻す
- DECISIONS STD-J（退役）・STD-K: v3 の pipeline-workflow を、起動の儀式・Workflow の外にある修正ループ・JSON スキーマによる判定の 3 点で退役した
- PROCESS §7: サブエージェントのツール呼び出しは「個別 250 / セッション合計 1,500」（`.claude/hooks/subagent-turn-cap.sh`。環境変数 `CLAUDE_SESSION_SUBAGENT_CAP` で上書きできる）
- コード repo に配るファイルは `scripts/harness-files.txt`（new-project と APPLY_RELEASE §2.4 が読む）。template の直下のパスがそのままコード repo のパスになる

### 1.2 誤りの記録（上流レビュー 2026-12-07#1 の出典）

| いつ | どこ | 何が起きたか | 損 |
|---|---|---|---|
| 2026-12-06 | proj-xbar-r-gas の Run 6（P4 の最後の確認、役 9 つ） | Workflow を空で呼んだ | 記録上なし |
| 2026-12-07 | proj-gantt-gas の plan `2026-12-07-stage3-mfg-fg-counts`（最後の確認、役 6 つ） | 役 6 つを Workflow 1 本で出した | なし（「中身と費用は Agent 6 本と同じ」） |
| 2026-12-07 | proj-xbar-r-gas の P7c（記録外） | Workflow を空のスクリプトで呼んだ | 空振り 1 回とバグ報告 1 件 |
| 2026-12-07 | proj-gantt-gas（記録外） | 役 6 つを Workflow で出し、「オーナーの opt-in が無い」でバグ報告 | バグ報告 1 件 |

- 件数: 記録にあるのは 2 件（xbar-r-gas は `_RUNS.md` の Run 6、gantt-gas は LEARNINGS:209 と plan の ledger）。記録外の 2 件はバグ報告のスクリーンショットで、gantt-gas の 1 件は記録の件と同じ事件の見込みがある。実数は 3〜4 回
- 自動で起動する設定は無かった（Mac の `~/.claude/settings.json` に `ultracode`・workflow の設定なし）。原因は、規約が道具を決めていないことと、役を並べてまとめる形が Workflow の典型の使い方に似ていることによる、モデルの選び間違い
- Mac の `~/.claude` に旧 Pipeline の残り（`pipeline-workflow`・`pw_*`）は無い（オーナーが確かめた）

### 1.3 Claude Code の仕様（文書。2026-12-07）
- **opt-in**: オーナーの発言の `ultracode` の語か「workflow を使って」／`/effort ultracode`（そのセッション）／settings の `"ultracode": true`（どの settings ファイルにも書ける）／**オーナーが起動したスキル・slash コマンドの手順が Workflow を呼ぶとき**／**オーナーが保存した workflow を名前で呼ぶとき**。規約（PROCESS・CLAUDE.md）に書いただけでは opt-in にならない
- 発言に `ultracode` の語があるだけでそのターンは opt-in になる（2026-12-07 の本書の対話で、設計の話題として書いた語で起きた）
- **ultracode が on のとき**: 「Claude plans a workflow for each substantive task」。ハーネスがモデルに渡す指示は「どの作業も既定で workflow を組む・トークンの費用は制約にしない・一人で進めるのは会話と機械的な編集だけ」。あわせて Large workflow の警告・Agent の同時実行の上限・auto mode の最初の承認が外れる
- 保存した workflow: `.claude/workflows/<名前>.js`（project）と `~/.claude/workflows/`（個人）。`/<名前>` で呼び、`args` を受け取る。CLI は「Yes, and don't ask again for <name> in <path>」を出す（保存・同梱・plugin の workflow を名前で呼んだときだけ）
- スクリプトはファイルも shell も触れない。`import()` 不可、`Date.now()`・`Math.random()`・引数なしの `new Date()` は例外
- 上限: 同時 min(16, CPU−2)（この Mac は CPU 8 で 6 本）、`CLAUDE_CODE_WORKFLOW_MAX_CONCURRENT_AGENTS`（1〜256）、1 回 1,000 本、無進捗の子の再起動は 5 回まで。`workflow()` の入れ子は 1 段まで
- 大きさの目安 `workflowSizeGuideline`: `small`（5 本未満）・`medium`（10 本未満、既定。Pro プランでは `small`）・`large`（50 本未満）・`unrestricted`
- **入れ子**: Agent で出した子は既定で親の下 3 層まで子を出せる（`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`。1 で入れ子なし）。Workflow はすべてのサブエージェントから外される。Workflow の `agent()` の子が Agent を持つかは文書に無い
- **クラウド**: repo が 1 つのセッションでは `.claude/settings.json` を読む。クラウドのプロジェクトの中・複数 repo のセッションでは読まない（複数 repo は `enabledPlugins` などだけ）。`~/.claude/` は読まない

### 1.4 草案 v1 の精査（v2 で変えた理由）

| v1 | 精査 | v2 |
|---|---|---|
| ultracode を常時 on（コード repo の settings） | ハーネスの指示が「どの作業も workflow で」と毎ターン入り、SDD・spec・plan の書き方（STD-K）とぶつかる。§8.3 の 1 文がそれに勝つかは測るまで分からない | 常時 on にしない（§2.1）。査定は §2.6 |
| 確認点を保存した workflow `review-point` で回す | 確認点は役の結果を見て AUTO-FIX/ASK・red-team を controller が決める作業（Agent の用途）。所見はファイルに書いて merge でまとめるので、文脈の節約も小さい。役の子の格（ROLE_BINDING §8.3 の「標準」）と読むだけの縛りの渡し方も抜けていた | 確認点は Agent（§2.2） |
| 「クラウドでも効く」 | クラウドのプロジェクト・複数 repo のセッションでは読まれない | 書かない |
| `new-project.mjs` が settings を配る | 配る仕組みは `harness-files.txt`。template の直下にも置くことになり、自前の settings.json を持つ repo では §2.4 で毎回「止める」になる | settings は配らない |
| §11.4 だけ直す | §9 の「3 点に閉じ込める」と食い違う | §9 に 1 文（§2.2） |

## 2. 設計

### 2.1 推奨の設定

| 設定 | 値 | 置き場 |
|---|---|---|
| `disableWorkflows` | 置かない（有効のまま） | — |
| `ultracode` | 置かない（常時 on にしない） | — |
| `workflowSizeGuideline` | 置かない（既定） | — |
| サブエージェントのセッション合計の既定 | 5,000（§2.5） | hook 3 本（Claude Code の `.sh`・Codex の `.ps1`・OpenCode の plugin）。PROCESS §7 は 1 行で全ハーネスの値を持つので、3 本とも変える |
| `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` | 置かない（既定 3） | — |

- hook の配り方: Codex の `.ps1` はコード repo への配布物（`harness-files.txt`）なので APPLY_RELEASE §2.4 で当たる。Claude Code の `.sh` と OpenCode の plugin は PC 全体に 1 回置くもので、CHANGELOG の当て札に「各 PC で写し直す」手順を 1 行書く

Workflow の起動はオーナーの入口に限る（§2.3）。入口が無いまま大量の読むだけの作業に当たったら、controller は「workflow で回しますか」と 1 行で聞く（オーナーの「はい」がそのまま opt-in になる）。

### 2.2 子の出し方（2026-12-07#1 の反映）

PROCESS §11.4 の表に「Claude Code の道具」の列を足す。

| 段 | 同時に回すもの | Claude Code の道具 |
|---|---|---|
| 1 実装計画 | 調べもの、plan レビュー、phase ごとの plan | Agent（1 回の返事で並べる） |
| 2 Eval 方法 | 独立の期待値の子 | Agent |
| 3 実装 | 条件 1〜4 を満たす task | Agent（SDD のまま） |
| 4 Eval | 確認点の役の子・挑戦の子・superpowers の確認役、design-review の観点 | Agent |
| 大量の読むだけの展開 | §2.3 の表の作業 | Workflow（オーナーの入口から） |

- §11.4 の末尾の書き換え: 「並列は各ハーネスの子の同時 dispatch で行う。Claude Code では段 1〜4 を Agent で出す（1 回の返事に並べる。入れ子は §7 の深さまで）。Workflow は §2.3 の入口から始まる大量の読むだけの展開にだけ使う（STD-L）。ultracode が on でも段 1〜4 は Agent」
- §6.8 の 3 に「Claude Code では Agent を 1 回の返事に並べて出す。Workflow にしない」を足す
- §11.5 に観測の行 `Workflow: <入口> <起動した理由> <agent の数>` を足す（Workflow を呼んだら ledger に 1 行。合格 (a) の数え先）
- §8.3 に 1 文: 「ultracode が on でも工程は superpowers。spec・plan・ledger の状態と SDD の task の回し方を workflow のスクリプトに移さない」
- §9 に 1 文: 「Workflow は Claude Code だけの入口（§11.4）。入口の手順は Workflow の無いハーネスでは子を順に出す形で書く」

### 2.3 Workflow の入口

この版で作る入口は上流レビューの 1 つだけ。

| 作業 | 入口 | 中身 |
|---|---|---|
| 上流レビューの差分の読み込み | オーナーが `/promote-review` を起動 → SKILL.md の手順 2 が Workflow を呼ぶ | 本体が `git -C <vault> diff -U0 <基準>..HEAD -- projects/<p>/LEARNINGS.md > <一時フォルダ>/<p>.diff` をプロジェクトごとに書き出す（本体は中身を読まない）。Workflow は書き出したファイルのパスの一覧を `args` で受け、プロジェクトごとの pipeline で回す: 差分から候補を拾う → 他プロジェクトの LEARNINGS を grep → 候補の引用を別の子が現物で反証。戻り値は候補の一覧（ID 案・学び 1 行・出典・繰り返しの数）だけ。判断の 1 枚とオーナーの判断は今のまま本体が行う |

- 差分の書き出しを本体が行うのは、`agent()` の子が vault の git を使えるかが未確認だから（P0 の 5）。使えれば子が直接取る形にしてよい
- 1 ファイルの差分が子 1 本で読み切れないとき（P0 の 6）は、節の見出しで切って複数の子に分ける
- Workflow の無いハーネス・Workflow が使えないとき: SKILL.md に「同じ手順を子で順に回す」と書く
- 子は読むだけ（vault への書き込みは本体だけ。PROCESS §1.2）
- 次の版の候補（この版では作らない）: reviewer-eval の要確認の判定（当たりと誤棄却は `reviewer-eval.mjs` が規則で自動判定し、要確認は件数が少ない。採点の規則も変わるので別の改訂）、全プロジェクトの点検・集計（実データの件数を測ってから）

### 2.4 入れ子
- Agent の入れ子は既定の 3 層を §7 の値として持つ。役の子・挑戦の子は「読むだけ」を下の子に引き継ぐ（`role-review.md` の約束 1 に 1 文）
- Workflow の `agent()` の子の入れ子は P0 で測ってから使う

### 2.5 上限の値（PROCESS §7）

| 項目 | 今 | 案 | 理由 |
|---|---|---|---|
| サブエージェントのツール呼び出しのセッション合計 | 1,500 | 5,000 | 2026-11-24 に確認点 1 回で 1,500 に達した（HANDOFF の 2026-11-26 の節の 10）。個別の 250 は暴走の歯止めとして残す |
| 入れ子の深さ | （無し） | 3（Claude Code の既定） | 実測で変える |
| ディスクの空き | （無し） | 5 GB 未満でセッションの始めに知らせ、2 GB 未満で重い作業（並列の組・全体の試験・Workflow）を始めない | 空きが尽きると、同じ時に書いたファイルが壊れる（2026-11-26 に vault の ROLE_BINDING.md が 0 バイト。git で戻した）。空きを使ったのは並列に限らない（proj-gantt_pm では pytest の一時フォルダ 1.3 GB と指紋 1 回 240 MB）ので、線は原因を問わず書き込みを守るためのもの |

- 見るのは `check-backbone.mjs`。起動時に作業ツリーのドライブと一時フォルダ（`TMPDIR`・`%TEMP%`）の空きを 1 行で出す。終了コードは変えない（0 のまま。gate の E1 の意味を変えない）
- controller は重い作業の前に `node <写し>/check-backbone.mjs --disk` で測り直し、2 GB 未満なら始めずにオーナーに知らせる（§11.4 に 1 文）

### 2.6 査定（ultracode を常時 on にするか）

| | 常時 on | 入口から（推奨） |
|---|---|---|
| 得るもの | 入口の無い大量の作業でも Claude が自分で workflow を組む | 大量の作業はもともとオーナーが起動する（上流レビュー。次の版の候補の採点・点検も同じ）。入口から同じ効果 |
| SDD・確認点 | ハーネスの指示で workflow に寄る見込み（STD-K と衝突） | Agent のまま |
| トークン | 「費用は制約にしない」方向。Agent の同時実行の上限も外れる | 入口の作業の分だけ |
| 承認 | auto mode で最初の起動も聞かれない | 保存した workflow は「don't ask again」で 2 回目から聞かれない |

- 推奨は入口から。見直しの条件: 「workflow で回しますか」の 1 行の問いが plan 10 本で 3 回以上出たら、`/effort ultracode` で SDD を 1 本回して §2.2 の線引きが守られるかを測り、守られればコード repo の settings に `ultracode` を足す案を次の版で出す

### 2.7 DECISIONS STD-L（新設）
- **状況**: 確認点の役の子を Workflow で出す誤りが 2 日に 3〜4 回起きた（§1.2）。規約は道具を決めていなかった
- **決定**: Claude Code の段 1〜4 の並列は Agent。Workflow はオーナーの入口（スキル・保存した workflow・発言）から始まる大量の読むだけの展開にだけ使う。ultracode は常時 on にしない
- **理由**: 途中で controller が判断する作業は Agent の用途で、Workflow は手順の決まった大量の展開の用途。入口に限ると opt-in がハーネスの条件どおりに満たされる
- **影響/トレードオフ**: Claude Code だけの入口が増える（Workflow の無いハーネスでは順に回す）。入口の無い大量の作業は 1 行の問いが要る

### 2.8 phase
- **P0 測る**（Mac。P1 の前の関門。空き 5 GB 以上で）:
  1. スキルの手順から Workflow を呼んで、opt-in の扱いになるか（承認を求められても、オーナーの起動として通るか）
  2. Workflow に `args`（パスの配列）を渡せるか
  3. `agent()` の子に Agent があるか
  4. ターン上限の hook が Workflow の子を数えるか
  5. `agent()` の子が Bash で `git -C <vault>` を使い、`--add-dir` の vault を読めるか
  6. 約 4,500 行の差分ファイルを子 1 本が読み切って候補を返せるか
- **P0 の結果で分ける**:
  - 1 か 2 が不成立: Workflow の入口は作らない。この版は §2.2（道具の規約）・§2.4・§2.5 だけにし、入口は次の版で別の形を考える
  - 4 が不成立: Workflow の子は hook の上限の外で走る。Workflow 自身の上限（1 回 1,000 本・再起動 5 回）で足りるとし、§7 にそう書く
  - 3 が不成立: §2.4 の Workflow の入れ子は書かない
  - 5 が不成立: §2.3 のとおり本体が書き出す
  - 6 が不成立: §2.3 のとおり節で切る
- **P1 作る**: §2.2〜2.5・2.7。上流レビュー 2026-11-29#2（配る `.gitignore` に `~$*`）も同じ版に入れる
- **P2 出す**: `review-due.mjs` が 0 になるまで design-review → VERSION を v4.11 → CHANGELOG（既存プロジェクトへの当て札: PROCESS の変更と、Codex の hook の値。Claude Code・OpenCode の hook は各 PC で写し直す）→ タグ → drift。`_PROMOTION_LEDGER.md` に 2026-12-07#1 の「反映」の行
- **P3 実地**: 次の通常の上流レビューを promote-review の Workflow で回し、合格 (b) を数える。proj-gantt-gas・proj-xbar-r-gas の次の plan 10 本で合格 (a) を数える

## 3. 退役した pipeline-workflow との違い（STD-K の 3 つの理由）

| STD-K の理由 | pipeline-workflow（v3） | 本書 |
|---|---|---|
| 起動の儀式が長い | 承認・materialize・`args.tasks` 16 項目の手組み | オーナーがスキルか名前で呼ぶだけ |
| 修正ループが Workflow の外 | 不合格なら全体を起動し直す | 工程の中では使わない。直すものは無い（読むだけ） |
| JSON スキーマによる判定 | 形式の不備で INCOMPLETE | 判定は本体（上流レビューの判断の 1 枚） |

## 4. リスク
- **入口の作業が少なく、マルチタスクの量が増えない**: 増やす主な手段は Agent の入れ子とセッション合計（§2.5）。§2.6 の見直しの条件で ultracode を再査定する
- **スキルの手順からの Workflow の起動が opt-in と扱われない**: P0 の 1。扱われなければ、上流レビューは保存した workflow をオーナーが名前で呼ぶ形にする
- **ハーネス非依存の後退**: 入口の手順に順に回す形を書く（合格 (c)）
- **ディスク**: §2.5 の線
- **SDD の reviewer gate・fix round・`verify.sh`・高性能モデルの Eval**: 触れない

## 5. オーナーに決めてもらうこと
1. サブエージェントのセッション合計: 3 つのハーネスとも 5,000（案）か、ほかの値か
2. ディスクの空きの線: 20 GB で知らせ、10 GB で重い作業を始めない（案）でよいか → オーナーが 5 GB／2 GB に変えた（§0 の 9）
3. この版で作る Workflow の入口: 上流レビューだけ（案）でよいか

## 6. 承認の前の確かめ（v2 に対して。2026-12-07）

| 子 | 所見 | 扱い |
|---|---|---|
| builder check | 1 入口の数が決まらない | §2.3 を上流レビューだけに絞り、§5 の 3 で聞く |
| builder check | 2 上限 1,500 は hook 3 本に直書き。Claude Code の hook は配布物でない | §2.1 で 3 本とも変え、配り方を書いた |
| builder check | 3 P0 の不成立のときの進め方が無い | §2.8 に関門と分岐を書いた |
| builder check | 4 Codex・OpenCode の promote-review をどこまで作るか | 移植しない（合格 (c)） |
| builder check | 5 採点の多数決を正式な判定にするか | 採点の入口をこの版から外した（§2.3 の次の版の候補） |
| builder check | 6 ディスクの線を誰が・いつ・どこで見るか | §2.5 に書いた（終了コードは変えない、`--disk`、作業ツリーと一時フォルダ） |
| builder check | 7 子が vault の git を使えるか | P0 の 5。本体が書き出す形を既定にした |
| 挑戦（CRITICAL） | 合格 (a) の数え先では 4 件のうち 1 件しか拾えない。feedback/drafts はこの Mac に無い | 数え先に ledger と LEARNINGS を足し、`Workflow:` の行を規約にした。drafts は外した（2026-12-07 に `~/.claude/feedback` が無いことを確かめた） |
| 挑戦 | 読み残しの原因が文脈・手数の不足だという事実が無い | 合格 (b) を通常の回に限った。原因が回の選び方なら (b) は満たせないので、P3 で範囲の行に読み残しの理由を書く |
| 挑戦 | 6,985 行は古い。今は 8,322 行 | 合格 (b) を版の時点の実数にした（2026-12-07 に数え直した） |
| 挑戦 | 採点を大量の展開とみる前提が現物と合わない | 採点の入口を外した |
| 挑戦 | ディスクの事故の原因は並列とは限らない | §2.5 の理由を「原因を問わず書き込みを守る」に直し、重い作業全般を止める線にした |
| 挑戦 | 「4 回」は同じ事件の二重数えの見込み | 3〜4 回と書いた |
| 挑戦 | 子が vault の git を使える前提 | builder check の 7 と同じ扱い |
