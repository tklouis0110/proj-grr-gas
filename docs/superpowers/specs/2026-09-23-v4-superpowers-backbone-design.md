---
title: v4 設計 — superpowers を工程の背骨にし、template をドメイン層に降格する
created: 2026-09-23
status: 承認済み（オーナー、2026-09-23）
scope: project_template 本体と、vault の ROLE_BINDING（改訂は実装 session で ADR を書いて行う）。既存プロジェクトは追従しない
basis: docs/handover_project_template_v3.md（D1〜D7）、docs/DESIGN_PROPOSAL_v4_2026-09-23.md、docs/TEMPLATE_LEARNINGS.md（2026-09-22〜23）、superpowers 6.4.1 のスキル本文、2026-09-23 の要件定義 session（brainstorming）
next: writing-plans で実装計画（次 session）
---

# v4 設計 — superpowers を工程の背骨にする

> **位置づけ**: 本書は v4.0 の要求仕様。実装計画は本書を正として writing-plans で作る。
> 数値（閾値・上限・判定線）は本書に書かない。値の置き場は PROCESS §7、または D 節で ROLE_BINDING へ移すと決めたもの。
> 証拠の原本は repo 外（`C:\Dev\scratch\`。G 節で `archive/evidence-2026-09/` に写す）。値は `docs/TEMPLATE_LEARNINGS.md` と `scripts/README.md`「ハーネスの SDD 適用条件」が持つ。

## 0. 範囲と決定の記録

**第一スライス = 一括置換。** v4.0 の 1 版で、背骨の置換（引継ぎ D1）と `pipeline/` の退役を行う。
plan の中では「削除 → 追加」の順に並べる（引継ぎ D4）。PROCESS §8.3 の superpowers 禁止も同じ版で外すので、
v4.0 の時点で工程状態の正は 1 つ（superpowers の spec・plan・ledger）になる。

要件定義 session（2026-09-23）でオーナーが決めたこと:

| # | 論点 | 決定 |
|---|---|---|
| 1 | 第一スライスの範囲 | 一括置換（上記） |
| 2 | モデルを誰が選ぶか | SDD の Model Selection に寄せる。controller が task ごとに格（最安 / 標準 / 最上位）を選ぶ。契約 frontmatter の `executor` 宣言は廃止 |
| 3 | 格 → モデルの対応表の置き場 | ROLE_BINDING（全プロジェクト共通）。形は「ハーネス × 格 → モデル」。ハーネスは人が起動時に選ぶ（自動化しない） |
| 4 | 修正か再生成か | L0・L1 は SDD の fix round と Ruling。L2・L3 は停止し、spec・plan を直して該当 task の差分を捨てる（STD-H を縮める） |
| 5 | plan の中身 | writing-plans のまま（テストも実装コードも plan に書く）。背骨から逸脱しない |
| 6 | 契約雛形 | `tasks/_TEMPLATE.md` は plan に吸収して退役 |
| 7 | Learning の回路 | pull 型に切り替え、SDD ledger を回収する（A 表の末尾 4 行） |
| 8 | spec・plan の置き場 | vault が正本（`vault/projects/<name>/specs/`・`plans/`）。指示書・設計文書はすべて vault、というセカンドブレイン構想は変えない。コード repo に写しが増えることは禁止しない |
| 9 | 過去版の保存 | 過去版に必ず戻れること、再現性を完全に保管すること。戻り先は v3.0.3 と v3.0.4 の両方。保管先は template repo の `archive/`（G 節） |

DESIGN_PROPOSAL §6 の衝突点 6 件への答え:

| 衝突 | v4 の答え |
|---|---|
| テストを書くのは誰か | planner が plan に書く（= ARCHITECT のフィクスチャ固定）。implementer は計画済みのテストを変えない。足すのは可 |
| 修正か再生成か | 決定 4 |
| 受入の再実行 | reviewer は再実行しない（SDD の仕様のまま）。controller が finishing の前に `verify.sh` を 1 回走らせる（verification-before-completion の検証コマンドにする） |
| commit の主体 | implementer が worktree のブランチで commit。merge は controller が finishing-a-development-branch で行う |
| 委譲の条件 | SDD を使うのは G2 通過後だけ。G2 前は brainstorming の spike / bounded か executing-plans（委譲しない）。M判定の無い task、H を含む task は SDD に載せない |
| 人への質問 | 宛先は controller。controller は Ruling で決めて進む。止まるのは SDD の 4 条件と L2・L3 の検知だけ |

## superpowers 側の所有（6.4.1 で確認）

| スキル | 所有するもの |
|---|---|
| brainstorming | 要求の分類（spike / bounded / architectural）、承認ゲート、spec の書式と自己点検 |
| writing-plans | plan の書式（Global Constraints・Review Focus・Interfaces・2〜5 分のステップ）、No Placeholders、実行方法の選択の受け渡し |
| subagent-driven-development | task ごとの新しい implementer と reviewer、pre-flight scan、Model Selection、fix round の上限と breaker、Ruling、ledger、最終の全ブランチレビュー |
| executing-plans | 同じ plan を委譲せず親が実行する経路。最後に 1 回だけ新しい reviewer |
| verification-before-completion | 完了を名乗る前に、新しく走らせた検証の出力を示す規律 |
| requesting-code-review | reviewer への依頼書式（code-reviewer.md）。最終レビューが使う |

## A. 境界表（各規約は 1 箇所だけが所有する）

両方に写すことは禁止。superpowers に無い規約だけを template が持つ。

| 規約 | 所有 | v4 での置き場 | 現行で置き換わるもの |
|---|---|---|---|
| 工程の順序（brainstorming → worktree → writing-plans → SDD または executing-plans → finishing） | superpowers | スキル本文 | PROCESS §1 の工程分担、§10.1・§10.2 |
| 工程の状態（spec・plan・ledger） | superpowers（置き場は vault。決定 8） | vault の `specs/`・`plans/`、ledger はコード repo の作業フォルダ（git 管理外） | `.handoff/<ID>/returned/`、`run.json` |
| task の粒度、ステップ、TDD | superpowers | writing-plans / SDD | 契約サイズの規則（PROCESS §4.1） |
| 2 段レビュー、最終レビュー、差し戻しを Critical・Important・❌ に限る | superpowers | SDD の reviewer プロンプト | PROCESS §10.3 の大半 |
| fix round の上限、breaker、Ruling | superpowers | SDD | PROCESS §7「同一論点の反復停止」の EXECUTOR 分、「Pipeline の差戻し」 |
| モデルの格の基準 | superpowers | SDD の Model Selection | 契約 frontmatter の `executor`、ROLE_BINDING §3 の分割表 |
| 人への質問の宛先、commit の主体 | superpowers | SDD / finishing | PROCESS §2.2 の EXECUTOR 境界、commit 禁止 |
| 完了前の検証 | superpowers | verification-before-completion | — |
| ハーネス × 格 → モデル、reviewer の席に置けるモデルの基準（reviewer 採用線） | ROLE_BINDING | vault（改訂は実装 session。§1 原則の変更なので ADR が要る） | `pipeline/presets`、PROCESS §7 の reviewer 採用線の行 |
| 判定種別 M / A / O / H、「M の無い task は委譲しない」 | template | PROCESS §5 | （そのまま） |
| フィクスチャの固定（planner がテストを書き、implementer は変えない） | template | PROCESS §5.3 を書き直し、plan の Global Constraints に 1 行 | 「EXECUTOR はフィクスチャを作らない」 |
| L0〜L3、L2・L3 の停止と再生成 | template | PROCESS §3・§4（範囲を縮める） | STD-H の適用範囲 |
| 委譲を開く時点 = G2 | template | PROCESS §2.4 / STD-E | PROCESS §2.1「レビューが要るものは委譲しない」 |
| ゲート G0〜G4、4 値判定、O判定 | template | PROCESS §6 | （そのまま） |
| A判定（L2 は同じ brief を N 本の worktree に渡して出力を比べる） | template | PROCESS §5.4 | 契約を入力にしていた部分 |
| plan に載せる追加規約（C 節） | template | PROCESS の新しい 1 節 | 契約の frontmatter、§5.6 の起票前チェック |
| 受入の最終判定 = `verify.sh` の終了コード（不可逆層由来の無条件ステップを含む） | template | PROCESS §9.2 | 独立 Eval が受入を再実行していた部分 |
| vault に書くのは controller（= ARCHITECT）だけ | template | PROCESS §1.2 | — |
| 数値の表 | template | PROCESS §7（reviewer 採用線は ROLE_BINDING へ移し、§7 冒頭に例外として明記） | — |
| 監査証跡の連鎖（LEARNINGS、DECISIONS の G-*、ADR） | template | そのまま | — |
| ledger の回収：SDD が作業フォルダを削除する前に、ledger を**丸ごと** vault の plan の隣へ保存し、L1 以上の Ruling と保留にした所見だけ LEARNINGS に 1 行ずつ追記する（保存ファイルの有無で観測できる） | template | PROCESS §3.2 を書き直し、pointer の締めの手順に 1 行 | 後退報告（`.handoff/` 経由） |
| 引く時点：不具合調査の着手時と、Review Focus を書くときに vault-search を当てる。Review Focus の行には引いた LEARNINGS のパスを添える（観測点） | template | PROCESS に 1 節 | （新規。close-out 待ちの push 型をやめる） |
| 蒸留の契機：同じ教訓が複数のプロジェクトで出たら `AI/Lessons` へ（件数は PROCESS §7） | template | LEARNINGS 雛形の「使い方」 | 「close-out 時に蒸留」（G4 の蒸留は最後の掃き出しとして残す） |
| §7 の暫定値を実測で差し替える | — | **v4 とは別の作業** | — |

独自の tier（core / full）は作らない。brainstorming の分類と「G2 の前か後か」で SDD の可否を切る（引継ぎ D3 の代わり）。

## B. 退役・残置リスト

| 項目 | 扱い | 理由 |
|---|---|---|
| `pipeline/preset.mjs`、`pipeline/README.md`、`pipeline/references/` | 削る | 設定の凍結・承認・agent の生成は SDD と ROLE_BINDING に置き換わる。経緯は v3.0.3・v3.0.4 タグに残る（G 節） |
| `pipeline/presets/*.json`（`_history` を含む） | 削る | 値は ROLE_BINDING の対応表へ移す（ROLE_BINDING の改訂と同じ session で） |
| `.claude/workflows/pipeline-workflow.js`、`pipeline/skills/pipeline-workflow/` | 削る | SDD の task loop と重なる |
| `pipeline/test/` の preset・workflow・workflow-smoke | 削る | 検査対象が無くなる |
| `pipeline/test/refs.test.mjs` | 残す（`scripts/` 配下へ移す） | 参照整合の検査はドメイン層（HANDOFF §7 #10） |
| `.claude/agents/pipeline-*.md`（3 本） | 削る | implementer / reviewer は SDD のプロンプトが持つ |
| マシン側の `pw_*` agent と pipeline-workflow スキル（`~/.claude`・`~/.codex`） | 削る（手順を CHANGELOG に書く） | repo の外に残ると、同じ入口が 2 つある状態が続く（HANDOFF §6.9 と同じ形） |
| `.handoff/`（`pipeline/` と `<ID>/returned/`） | 削る | 工程の状態は plan と ledger へ |
| PROCESS §1 役割表・§1.1 | 書き換える | 役割は controller / implementer / reviewer に寄せる。§1 には §1.2 と「VERIFIER = スクリプト」だけ残す |
| PROCESS §2.1 | 書き換える | 「レビューが要るものは委譲しない」を「実装の委譲は G2 通過後に SDD で。reviewer gate を必ず通す」に。読む作業の委譲（vault-search・verify 等）は残す |
| PROCESS §2.2 | 削る | implementer に渡すのは brief と Global Constraints だけ（SDD が所有） |
| PROCESS §3.2 | 書き換える | 後退報告を ledger の回収に置き換える（A 表） |
| PROCESS §4（§4.2 を含む） | 範囲を縮める | 再生成は L2・L3 に限る。§4.2「契約はハーネス非依存」は plan に読み替え、frontmatter `executor` の例外文を削る |
| PROCESS §5.3・§5.6 | 書き換える | C 節の追加規約へ |
| PROCESS §5.4.1 | 書き換える | 「契約に `executor: fast` を宣言」を削る。L2 は Eval M+A（同じ brief を N 本の worktree）で、格は SDD の選び方に従う |
| PROCESS §6.4 の G2・G4 必達 | 書き換える | G2 の「`tasks/_TEMPLATE.md` を調整済み」を「C 節の追加規約を本プロジェクト用に調整済み」に。G4 の「`tasks/` の accepted 分を archive」を `plans/` に |
| PROCESS §7 の各行 | 行ごとに整理 | 「Pipeline の差戻し」「agent の maxTurns」「契約の長さ」は削る。「同一論点の反復停止」は ARCHITECT 分だけ残す。「再生成の上限」は L2・L3 に。reviewer 採用線は ROLE_BINDING へ移して参照を残す。hook・A判定・コンテキスト率は残す。足す行：蒸留の契機の件数、撤退条件（E 節） |
| PROCESS §10.4 の `executor: fast` の注記 | 削る | `executor` が無くなる |
| PROCESS §8.3 | 削る（逆向きに書き直す） | v4 の前提と正反対 |
| PROCESS §9.1 | 書き換える | 入口は 2 つとも残し、中身を同じ ARCHITECT pointer にする。タスク ID による役割の判定と pipeline-workflow の例外は削る（v4 には単独で起動する EXECUTOR が無い） |
| PROCESS §9.4 の EXECUTOR 起動 | 削る | 同上 |
| PROCESS §9.5 | 書き換える | 対象を `tasks/` から `plans/` の完了分に替える |
| PROCESS §10.1〜10.4 | 削る | SDD が所有（「verify に集約」は §9.2 にある） |
| PROCESS §10.5 | 削る | `pipeline/` と一緒に退役 |
| `scripts/pointer.template.md` | 書き換える | spec・plan の置き場（vault）、ledger の回収、引く時点、締めの手順から `.handoff/` を外す |
| `scripts/pointer.executor.template.md` | 削る | `AGENTS.md` は ARCHITECT pointer と同じ内容で配る |
| `tasks/_TEMPLATE.md` | 削る | plan に吸収（決定 6） |
| `tasks/_LEDGER.md` | 書き換える | `executor`・再生成の列を、Level・Eval・fix round 数・保留数に替える |
| DECISIONS STD-J | Supersedes で退役 | `pipeline/` の退役 |
| DECISIONS STD-G | 書き換える | モデル選択は SDD、対応表は ROLE_BINDING。Pipeline の例外文を削る |
| DECISIONS STD-H | 範囲を縮める | L2・L3 だけにする |
| DECISIONS 新しい STD | 足す | superpowers を背骨にする判断（引継ぎ D1・D6）を標準判断として記録する |
| `.claude/agents/vault-search.md` と `.codex/agents/vault-search.toml` | 書き換える | 今は「vault 全体を grep しない。projects は当該プロジェクトだけ」で、他プロジェクトの LEARNINGS を引けない。pull 型の探索対象に `projects/*/LEARNINGS.md` を加える |
| ROLE_BINDING（vault。実装 session で ADR を書いて改訂） | 書き換える | §1 原則 3・4 を「モデルの格は SDD の controller が選ぶ。ハーネスは人が選ぶ」に改訂。§2 を「ハーネス × 格 → モデル」の対応表に。reviewer 採用線を追加。§3（分割表、§3.2 の L2 規則）と §4（宣言のしかた）は削る（L2 は PROCESS §5.4.1 だけに置く） |
| HANDOFF §7 の #9（preset の verified 欄）・#15（旧 pipeline の警告） | 不要になる | 対象が退役する |
| `verify.md` / `verify.toml`、`scripts/verify.*`、ターン上限 hook | 残す | 置き場は D 節 |

## C. plan への写し（PROCESS の新しい 1 節。writing-plans の本文は改変しない）

| 追加するもの | plan のどこに | 由来 |
|---|---|---|
| 「implementer は計画済みのテストを変えない（足すのは可）」 | Global Constraints に 1 行 | PROCESS §5.3 |
| 「ARCHITECTURE §11 の要素に触れる変更は Level が L2 の task だけ。ほかの task で必要になったら BLOCKED で返す」 | Global Constraints に 1 行 | PROCESS §3.1。後退の検知を implementer の既存の出口に載せる |
| PATTERNS・GLOSSARY の制約（原文のまま） | Global Constraints | 旧契約 §3 への転記 |
| `**Level:** L0〜L3 **Eval:** M / M+A / M+H` | 各 task の見出しの直下に 1 行 | 旧契約の frontmatter |
| Eval の意味：M = task の `Run:` / `Expected:` と `verify.sh`、M+A = 同じ brief を N 本の worktree に渡して出力を比べる、H を含む task は SDD に載せない | PROCESS の同じ節（plan には書かない） | PROCESS §5.2・§5.4 |
| 「judge が緑でも守られた証拠にならない面」と、vault-search で引いた過去の失敗 | Review Focus | 旧契約 §6、pull 型 |
| 匿名化チェック（外部モデルの格を使う task） | plan の自己点検に 1 項目 | PROCESS §5.6 |
| plan の置き場 `vault/projects/<name>/plans/` | pointer に 1 行（スキルの既定を上書き） | 決定 8 |
| 契約監査（pipeline-planner） | **足さない**。SDD の pre-flight scan の表が同じ役割 | — |

## D. 置き場

| もの | v4 での置き場 | 理由 |
|---|---|---|
| 適用条件表（4 段ゲート） | `scripts/README` のまま | 「判定はここだけ」を維持。ROLE_BINDING の対応表は SDD「可」のハーネスだけを載せる |
| reviewer 採用線（基準） | ROLE_BINDING へ移す。PROCESS §7 の行は参照にする | モデルを受け入れるかどうかの基準で、全プロジェクト共通。モデル入れ替えが 1 ファイルで済む |
| 格 → モデルの対応表 | ROLE_BINDING | 決定 3 |
| 子 agent の定義 | Claude Code・Codex は配らない（controller が Agent / `spawn_agent` にモデルを直接渡す）。OpenCode だけ、格ごとの `.opencode/agent/` を配る | OpenCode の `task` は定義済みの agent 経由でしかモデルを変えられない |
| ターン上限 hook（`.claude/hooks`・`.codex/hooks`・`.opencode/plugin`） | 今の場所のまま（マシンごとに導入） | 背骨に無い安全装置。OpenCode は observe-only のまま |
| design-review スキル | template repo の `.claude/skills/`（正本）と各マシンの複製。プロジェクトへは配らない | template 文書の保守用。説明文の「task-contract、workflow」の語は実装 session で直す |
| superpowers の版 | `scripts/README` が正本（ピン留めする版と導入手順。引継ぎ D6）。CHANGELOG は変更の記録だけ | 現在 Claude・Codex は 6.4.1、OpenCode の `skills.paths` は 6.3.0 を指している。実装 session で揃える |

## E. 版と戻り先

| 項目 | 内容 |
|---|---|
| 版 | v4.0（工程の所有者が変わる破壊的変更）。タグは VERSION を変えたコミットに打つ |
| 戻り先 | `v3.0.3`（既存タグ）と `v3.0.4`（v4 の作業の前に、今の main を版コミットにしてタグを打つ）の両方。手順は G 節。既存プロジェクトは追従しない |
| CHANGELOG | 「未リリース — 2026-09-22」の塊は **v3.0.4 の節**にする（v4.0 には取り込まない）。「v4.0」節は ①破壊的変更（背骨の交代、PROCESS §8.3 の反転）②削ったもの（B 表）③足したもの（C 節、pull 型、ledger 回収）④マシンごとの移行手順（`pw_*` とスキルの削除、ROLE_BINDING 改訂の ADR）⑤v3.0.3・v3.0.4 への戻し方（G 節） の順に書く |
| `new-project.ps1` の配布物 | やめる：`pipeline-workflow.js`、`tasks/_TEMPLATE.md`、pointer.executor 由来の `AGENTS.md`、Pipeline の案内表示。替える：`AGENTS.md` を `CLAUDE.md` と同じ ARCHITECT pointer に。足す：`vault/projects/<name>/specs/`・`plans/`、OpenCode の格ごとの agent 定義、`.gitignore` に SDD の作業フォルダ。そのまま：`verify.md` / `verify.toml` / `verify.*` |
| 撤退条件（引継ぎ D5・4.3） | 観測するもの：①退行確認（ERP の既存タスク 1 件を v4 の plan → SDD で完走させ `verify.sh` が通るか）②wall-clock（依頼から承認できる状態まで）③fix round と人の介入の回数。値は実装 session で PROCESS §7 に置き、ERP のピンを上げる前に確定させる |

## F. 保証の範囲

| 検証済みと言えること（証拠は `C:\Dev\scratch\`、記録は TEMPLATE_LEARNINGS） | 言えないこと |
|---|---|
| Claude Code・Codex（Windows ネイティブ）・OpenCode の 3 ハーネスで 4 段ゲートが成立し、SDD が 1 周閉じる（小さな固定課題） | Codex hook の block（exit 2）の実発動は未観測 |
| reviewer 採用線を通過：sonnet、gpt-5.6-sol low、DeepSeek V4 flash / pro。luna-low は不採用 | Codex の matcher は Write\|Edit\|Shell のうち Shell しか観測していない |
| ターン上限は 3 基盤で数えられる。強制で止めるのは Claude Code と Codex | reviewer 試験は極小 diff（単一欠陥）だけ。複数欠陥・実務サイズは未試験 |
| — | OpenCode の上限は observe-only（数えるだけ） |
| — | 実プロジェクトでの SDD 完走、wall-clock の改善、最終の全ブランチレビュー、A判定（N 本の worktree）は未実施 |
| — | ROLE_BINDING 対応表から設定への同期（audit-binding）、pull 型 Learning の効果は未構築・未測定 |
| — | Claude Code で定義済み agent を使わず、Agent ツールのモデル引数だけで委譲する経路は未観測（ゲート②は定義済み agent 経由で観測した）。実装 session の最初に確かめる |

## G. 保存と再現性（オーナー要求 2026-09-23）

**要求**: 過去版に必ず戻れること。再現に要るものは完全に保管する。戻り先は v3.0.3 と v3.0.4 の両方。
**約束できる範囲**: ファイル・設定・手順は完全に復元でき、v4.0 のタグを打つ前に復元訓練で確かめる。
モデルの振る舞いは復元できない（API モデルは廃止され、出力も毎回同じではない）。モデル ID と試験日を記録して追えるようにするだけ。

| 対象 | 保存（v4 の削除 task より前に行う） | 復元 |
|---|---|---|
| template v3.0.3 | 既存タグ（リモートにある）。動かさない・消さない | `git checkout v3.0.3` |
| template v3.0.4 | 今の main（未リリース分を含む）を VERSION = v3.0.4 の版コミットにし、タグを打って push | `git checkout v3.0.4` |
| すべてのタグ・archive タグ・リモートのブランチ | 削除・移動しない（CHANGELOG の既存規則）。v4.0 にもタグを打つ | — |
| vault の対応状態（ROLE_BINDING） | 改訂の前に vault へ `template-v3.0.3`・`template-v3.0.4` タグ（ROLE_BINDING は 09-16 以降変わっていないので同じ commit でよい）。改訂の後に `template-v4.0` | `git -C ../vault checkout <タグ> -- AI/Context/ROLE_BINDING.md` |
| superpowers 本体 | `archive/superpowers-6.3.0/` と `archive/superpowers-6.4.1/`（plugin cache の写し、LICENSE を同梱。どのハーネスにも読み込ませない） | plugin cache または OpenCode の `skills.paths` をここに向ける |
| 試験の証拠（`C:\Dev\scratch\`） | `archive/evidence-2026-09/`（キャッシュ・`node_modules`・入れ子の `.git` を除く。秘密情報が無いことを確かめてから commit） | 参照のみ（F 表と reviewer 採用線の根拠） |
| マシン側の状態 | `archive/machine-v3/` に写す：`~/.claude/agents/pw_*`、pipeline-workflow スキル（`~/.claude/skills`・`~/.codex/skills`）、ターン上限 hook の設定、OpenCode のグローバル設定（既存のバックアップを含む）。認証情報は写さない | 版ごとの CHANGELOG の手順、`node pipeline/preset.mjs install`、写しからのコピー |
| 配布からの除外 | `archive/` は `new-project.ps1` の配布対象・参照整合の検査対象に入れない | — |
| 復元訓練 | v3.0.3・v3.0.4 それぞれを別の clone に展開し、その版のテストを流す。`preset.mjs install` を一時ホーム（`--claude-home` / `--codex-home`）に向けて走らせ、`archive/machine-v3/` と比べる。結果を `docs/` に記録する | — |

## 範囲外（v4.0 では扱わない）

- 引継ぎの機構 #3〜#7：スラッシング上限は SDD の fix round 上限と既存のターン上限 hook で足りるので追加しない。careful / freeze、クロスモデルレビュー（ハーネスをまたぐ dispatch が要る）、ゲートの必須 / 参考ラベル、plan → QA のファイル結合は後続
- 引継ぎ D7 の文書横断の整合チェッカ、4.6 の監査文書とエージェント経路の分離、会話ログの削除テスト・読取率テスト
- 引継ぎ D2 の `template_version` マニフェストと同期スクリプト
- PROCESS §7 の暫定値の実測差し替え（ERP・xbar-r の `_LEDGER` は条件を満たしている。別作業）

## 次 session（writing-plans）への注意

- plan の最初は G 節の保存（v3.0.4 の版コミットとタグ、`archive/`、vault のタグ）。最後の task（v4.0 のタグ）の前に復元訓練を置く
- plan は「削除 → 追加」の順。ROLE_BINDING の改訂（B 表の ROLE_BINDING 行、ADR）は vault への書き込みを伴うので、controller が行う task として分ける
- 規約本文を変えたら design-review で全体を点検し、`docs/DESIGN_REVIEW_<日付>*.md` に記録する
- この repo（template 本体）は vault の外にある。本書と v4 の plan は template 自身の設計文書なので、従来どおり repo の `docs/` に置く

## 改訂（2026-09-23、実装 session でのオーナー決定）

承認後にオーナーが決めたことで、上の表と食い違う点。plan（docs/superpowers/plans/2026-09-23-v4-superpowers-backbone.md）はこの改訂に従う。

| 上の記述 | 改訂 | 理由 |
|---|---|---|
| B 表「マシン側の `pw_*` agent と pipeline-workflow スキル」を削る | v3 系プロジェクトが残る間は**消さない**。最後の v3 系プロジェクトが無くなったら消す | v3 系と v4 系を並べて使う。呼び出す名前が違うので衝突しない |
| B 表 ROLE_BINDING の §2 を置き換え、§3・§4 を削る | §1〜§7 は v3 系用に残し、v4 系の規則を **§8 として追記**する。§2 の既定だけ claude-opus-5-5 に上げる | 既存プロジェクトの契約が §2〜§4 を参照している。既定の引き上げは Opus 5.5 の一般提供による |
| G 表 `archive/superpowers-*/` 等のディレクトリ | **tar.gz** で置く（`archive/README.md`） | 写しの中の CLAUDE.md・agent 定義・.gitignore がハーネスや git に拾われないように |
| D 表・F 表の reviewer 採用線 | 上位の格（opus・fable・gpt-5.6-sol/high・gpt-6-astra/high）も同じ出題で試験し、ROLE_BINDING §8.3 に**モデル ID 付き**で記録する。別名の解決先が変わったら「未試験」に戻す | モデルの更新で採用が変わるため（オーナー指摘） |
| （新規） | 提供元の更新（ハーネス本体・プラグイン・hook の仕様）への追従手順を scripts/README「ベンダー更新への追従」に置く。モデルの更新は ROLE_BINDING §8.5 | 自動更新で振る舞いが変わっても赤にならないため |
| C 表「judge が緑でも守られた証拠にならない面」を Review Focus に | **Global Constraints** に書く。Review Focus には vault-search で引いた過去の失敗だけを残す | SDD の task reviewer に渡るのは brief・report・diff と Global Constraints で、Review Focus は渡らない（design-review 2026-09-23 R-01） |
| DECISIONS STD-E「PoC 段階はテストを書かない」 | PoC でも実装は委譲しない（executing-plans）。テストは writing-plans の plan のとおり書く。テストを持たない探索は brainstorming の spike で回す | spec 決定 5（plan にテストも書く）と executing-plans の TDD に合わせる（design-review 2026-09-23 R-04） |
