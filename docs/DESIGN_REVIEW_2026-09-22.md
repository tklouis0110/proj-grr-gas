---
title: DESIGN_REVIEW 2026-09-22 — design-review スキル初回実行の記録
created: 2026-09-22
scope: project_template 本体（HEAD 969b2e9 / VERSION v2.4.1 / 未リリース Pipeline 一式を含む）
method: .claude/skills/design-review/SKILL.md に従うサブエージェント実行。全体 1 回 + 例示・根拠の突合を追加した後の部分再実行 1 回
owner_priority: 1. 速度 / 2. トークン量 / 3. Eval の過剰棄却
---

# 設計レビュー記録（2026-09-22）

> 本書は `docs/` に置く（`new-project.ps1` の複製対象外）。docs/HANDOFF.md は同日の引き継ぎ評定で、本書はその後にスキル化したレビューの出力を保存したもの。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 |
|---|---|---|---|---|
| R-01 | 矛盾 | 沈黙×委譲時 | PROCESS:58,170 / pointer.executor:36,48 / _TEMPLATE:63,133 / workflow.js:83 | 報告の書き手と置き場が 3 通り |
| R-02 | 矛盾 | 赤×委譲時 | workflow.js:64,67,82 | 「不明は不明と記せ」と注入しつつ unverified≠空で INCOMPLETE。受入外コマンドの非 0 も不合格 |
| R-08 | 矛盾 | 沈黙×毎セッション | PROCESS:69,186 / pointer.template:96 / pipeline/README:110,173 | 締めの「.handoff は取り込んだら削除」が run.json と rework 予算を消す |
| R-09 | 矛盾 | 沈黙×委譲時 | pointer.executor:35 / PROCESS:637-638 / verify.md:20 | Windows は .ps1 と書く pointer vs 既定 `bash scripts/verify.sh`・分岐禁止 |
| R-17 | 矛盾（例示） | 沈黙×委譲時 | pipeline/README:54,92 / pointer.*:5-7 / PROCESS:609-612 | 起動例 `... で T-123 を進めて` を冒頭に出すと親が EXECUTOR と判定される |
| R-18 | 矛盾（根拠） | 沈黙×稀 | DECISIONS:62-63 / PROCESS:619-624 | STD-F「CLAUDE.md のみ」vs §9.1「両方必ず」 |
| R-05 | 矛盾 | 手間×委譲時 | SKILL:35,53 / preset.mjs:172 / pipeline/README:108,171 | digest 不変の rework でも毎回人の再承認 |
| R-04 | 矛盾 | 手間×委譲時 | workflow.js:15,101 / PROCESS:31,135,748,751 | 全タスク直列固定（ERP 共有 DB 由来）vs 並列可・同時実行数は絞らない・ERP 制約を持ち込まない |
| R-03 | 矛盾 | 手間×委譲時 | workflow.js:130,134 / PROCESS:707 / pipeline/README:164 | Eval の既定焦点が契約全体で監査と二重。受入再実行と証拠再利用が衝突 |
| R-06 | 矛盾 | 手間×委譲時 | _TEMPLATE(169 行) / PROCESS:223,488 / DECISIONS:92 | 「A4 1 ページ」の雛形が 3 ページ超 |
| R-19 | 矛盾（根拠） | 手間×委譲時 | DECISIONS:74-75 / pipeline/README:62-68 | STD-G「モデル名を書かない」vs README の Astra/Sol/fable/opus 表 |
| R-20 | 矛盾 | 沈黙×稀 | DECISIONS:74,78-79 / pipeline/README:47-48 | 「束縛は 1 箇所」の場所が MASTER §5 / ROLE_BINDING / presets の 3 つ |
| R-21 | 矛盾 | 赤×委譲時 | PROCESS:671-672 / pointer.executor:21-23 | 「契約ファイルだけコピー」運用だと EXECUTOR 必読の PATTERNS/GLOSSARY が無い |
| R-22 | 矛盾 | 手間×稀 | pointer.template:82 / pipeline/README:55,62 | 「モデル・effort を途中で切り替えない」の主体が無限定。Pipeline は run ごとの effort 変更を許す |
| R-07 | 冗長 | 手間×毎セッション | PROCESS:685-756 / pointer.template:48,50 | §10 の半分は EXECUTOR 向け文で、転記先 4 箇所に複製済み |
| R-11 | 重複 | 手間×委譲時 | SKILL:60-95 / pipeline/README:128-176 / PROCESS:723-756 | Workflow が機械強制する規則を 3 文書が文章で反復 |
| R-16 | 冗長 | 手間×毎セッション | PROCESS:135-142 / pointer.template:113-115 | ターン上限の説明が同節内で 2 回 + pointer に丸写し |
| R-23 | 重複 | 手間×稀 | PROCESS:606-617 / pointer.*:3-11 | ディスパッチ本文が 3 箇所 |
| R-10 | 値の散在 | 手間×稀 | PROCESS:243,485 / pointer.executor:46 / pointer.template:68 / workflow.js:117 / preset.mjs:179 | 反復上限が 3・3・2・2・1〜2 |
| R-12 | 矛盾 | 赤×稀 | preset.mjs:156 / workflow.js:17-19 | `--vault` 任意で prepare が通り、Workflow が「承認が要る」と誤った理由で停止 |
| R-14 | 矛盾 | 手間×稀 | START_HERE:97-106 / README:13 | 生成物ツリーに pipeline 配布物が無い |
| R-15 | 観測不能 | 稀 | port.md:19-32 / pipeline/README:180-188 | Pipeline 導入判断が ADR でなく手順書に埋まる |
| O-01 | 観測不能 | 沈黙×委譲時 | PROCESS:659 / pipeline/README:71 / pointer.template:82 | 「別の作業ツリーを見ているか確認」「機械的上限の確認が済むまで」「途中で切り替えない」に検査手段が無い |

## 主要指摘の詳細

### R-01 報告の書き手と置き場が 3 通り
- 事実: 「EXECUTOR は `.handoff/<ID>.report.md` に書く」（PROCESS:170, pointer.executor:36,48）／「返り値で返し ARCHITECT が REPORT.md へ保存」（PROCESS:700, _TEMPLATE:63）／Workflow は `.handoff/<ID>/returned/REPORT.md`（workflow.js:83,123）。
- 具体例: 単独起動の EXECUTOR が _TEMPLATE §3 を読み「返り値で返す」だけで終わると、対話セッションに返り値は無く報告が消える。赤にならない。
- 正本: workflow.js の場所 `.handoff/<ID>/returned/REPORT.md`。書き手は「ファイルを書ける環境なら EXECUTOR、Workflow の agent なら親」の 1 文にする。
- 修正: PROCESS:58-59,170,177／pointer.executor:36,48／_TEMPLATE:133-134 を書き換え、PROCESS:700 前半を削除。

### R-02 Eval が正直に「未確認」を書くと INCOMPLETE
- 事実: `completed = PASS && !unverified.length && evidence>0`（workflow.js:64）。同時に全 agent へ「不明は不明と記す」（:82）を注入。`exitCodes.every(exit===0)`（:67）は受入外の診断コマンドにも exit 0 を要求。
- 具体例: Eval が実効 model を確認できず unverified に 1 行書く → INCOMPLETE で親へ戻り、実装は合格なのに 1 巡が無駄になる。
- 修正: :82 を削除（実効値は `run.actual` で親が記録）、:67 の every 節を削除し受入コマンド分だけ exit 0 を要求、`unverified` を必須項目に限定し `notes` を分ける。test/workflow.test.mjs:60 も更新。

### R-08 締めの `.handoff/` 削除が rework 予算を消す
- 事実: 「取り込んだら削除。溜めない」（PROCESS:69）／「run.json は `.handoff/pipeline/` に保存。予算をリセットして続行しない」（pipeline/README:110,173）。
- 具体例: 締めで `.handoff/` を空にすると、翌セッションの `resume` が run.json を見つけられず新 run＝予算 0 から始まる。
- 修正: PROCESS:69 と pointer.template:96 を「`.handoff/<ID>/` と `.handoff/pipeline/<run>/` は契約の accepted/killed 確定時に削除」に。

### R-17 起動例が役割ディスパッチに違反
- 事実: 「起動時の指示に T-番号があれば EXECUTOR。本書はここで読み終える」（pointer.template:5-7）。起動例「`$pipeline-workflow pipeline_workflow_codex で T-123 を進めて`」（pipeline/README:54）。
- 具体例: この指示を冒頭に出した親セッションは AGENTS.md §A に従い、契約と PATTERNS だけ読んで実装を始め、承認も REPORT も書かない。
- 修正: ディスパッチ条件を「指示の先頭が `/pipeline-workflow` `$pipeline-workflow` なら ARCHITECT」で限定するか、条件自体を「`EXECUTOR T-nnn` の明示句」に狭める。PROCESS:606-617 の雛形ブロックは pointer への参照 1 行に置換。

### R-05 digest 不変の rework でも再承認
- 事実: 「設定を変えたら…再承認」（SKILL:35）vs「既存 run は resume で新しい確認を要求」（SKILL:53）。`resume` が `approval = null`（preset.mjs:172）。
- 具体例: 1 差戻しごとに helper 5 回 + 人の承認待ち 1 回。
- 修正: preset.mjs:172 で approval を消さず `check` の digest 一致に任せる。SKILL:53、README:108,171-172 の再承認記述を削除。

### R-04 直列固定の根拠が ERP 共有 DB
- 事実: 「All tasks are sequential」（workflow.js:15）／PROCESS:31「EXECUTOR は並列可」、:135「同時実行数は絞らない」、:748「ERP 由来の環境制約は持ち込まない」。
- 修正: 監査は並列、実装/Eval は `environmentNotes` に共有資源宣言があるタスクのみ直列。

### R-06 契約雛形が自分の「A4 1 ページ」を満たせない
- 事実: 雛形 169 行。§3 提出・差戻し条件 10 行、§6 実行入口・判定盲点 12 行は今回の追加。契約は監査・実装・Eval で 3〜4 回読まれる。
- 修正: §3:58-67 を 3 行に、frontmatter 解説 14-32 を参照 1 行に、97-101 を 1 行に。「A4 1 ページ」は PROCESS §7 表の「本文 ≤ 80 行」へ集約。計 −28。

### R-07 / R-11 / R-16 重複・冗長
- PROCESS §10 の EXECUTOR 向け文（697-700, 709-714, 718-721）を削除、§10.6-10.7 を pipeline/README への参照 3 行に。計 −46。
- SKILL:60-95「共通の実行規則」36 行は Workflow と helper が機械検査する内容。3 行に。計 −33。
- pointer.template:113-115 を「PROCESS §2.5 参照」1 行に。PROCESS:140-142 を 1 行に。

### R-18 / R-19 / R-20 根拠（ADR）の陳腐化
- STD-F「CLAUDE.md のみ」→「CLAUDE.md と AGENTS.md（PROCESS §9.1）」に書き換え。
- STD-G と pipeline/README:65-68 の表: 表を削除し `node pipeline/preset.mjs list` 参照に。README:62-63 の「Astra / high」を「ROLE_BINDING の ARCHITECT 束縛」に。
- STD-G 内の「MASTER §5 の表 1 か所」（:74）と「実体は ROLE_BINDING」（:78-79）を 1 文に統合し、Pipeline プリセットを例外として明記。

## 文書別の要約提案

| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| PROCESS.md | 756 | §10 は 10.1 固定項目 / 10.3 戻し先 / 10.5 文脈の 3 節。Pipeline は README 参照 1 段落。§9 のディスパッチ雛形と起動位置は参照化 | −60 |
| tasks/_TEMPLATE.md | 169 | frontmatter・§1-9 の見出しと空欄・起票前チェック。規約文は参照 | −28 |
| pipeline/skills/pipeline-workflow/SKILL.md | 101 | 入口 / 起動時 7 手順 / プリセット管理 | −33 |
| pipeline/README.md | 193 | install / 起動例 / プリセット管理 / PC 移行 / Workflow 入力書式 | −15 |
| scripts/pointer.template.md | 122 | ディスパッチ / vault の場所 / 読む順 / 締めの手順 | −5 |
| scripts/pointer.executor.template.md | 56 | 書き換えのみ（入口・上限値・報告経路） | 0 |
| .claude/workflows/pipeline-workflow.js | 146 | 合格条件を「必須未確認のみ」に、直列を宣言時のみに | +4 |
| START_HERE.md | 146 | 生成物ツリーを README 参照に | −38 |
| DECISIONS.md | 140 | STD-F/G 書き換え、Pipeline 導入判断を STD-J として追加 | +6 |

## 優先 3 件（オーナー優先順位に沿う）

1. **速度**: R-05（digest 不変の rework で再承認しない）+ R-04（直列は共有資源を宣言したタスクだけ）。1 差戻しあたり人待ち 1 回と helper 5 回が消え、独立タスクの壁時計時間が 1/N になる。
2. **トークン**: R-06 / R-07 / R-11（契約雛形 −28、PROCESS §10 −46、SKILL −33）。契約は 1 タスクで 3〜4 回、§10 は毎起票・毎回収、SKILL は毎起動で読まれる。
3. **Eval の過剰棄却**: R-02（unverified を必須項目に限定、`exitCodes.every` を削除、「不明は不明と記せ」の注入を削除）+ R-03（Eval 焦点の既定を `judgeBlindFaces` に）。

沈黙系（R-01 報告経路、R-08 `.handoff` 削除、R-09 verify 入口、R-17 起動例、R-18 STD-F）は行数が増えない書き換えなので、上の 3 件と同じコミットで直す。

## 台帳の数

全体実行: 主題 33 / 重複 10 / 矛盾 10 / 観測不能 3 / 値の散在 2
部分再実行（pointer 2 種・pipeline/README・DECISIONS・PROCESS §9）: 主題 32 / 重複 4 / 矛盾 9 / 観測不能 3 / 値の散在 1

## スキル側の学び

- 台帳を規約文だけで作ると、**例示が規約に違反する**ケースと**根拠（ADR）が陳腐化した**ケースを落とす。台帳に「例示」「根拠」の種別を入れて解決した（SKILL.md 手順 2・3）。
- スキル無しでも矛盾の発見自体は強い。スキルの価値は網羅の手順、具体例、リスク等級、削減見込み、オーナー優先順位での並べ替えにある。

---

# 第 2 回実行（同日・全設計文書 27 ファイル・HEAD 8afe4c0）

台帳 ledger3.md: 主題 40 / 重複 27 / 矛盾 11 / 観測不能 6 / 値の散在 6。docs/ は未読で独立実行。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 |
|---|---|---|---|---|
| 2-01 | 矛盾 | 沈黙×委譲時 | PROCESS:170,700 / _TEMPLATE:63,133 / pointer.executor:36,48 / workflow.js:123 | EXECUTOR 報告の主体・場所が 4 通り（第 1 回 R-01 と同一） |
| 2-02 | 矛盾 | 沈黙×委譲時 | PROCESS:635-639 / verify.md:20-29 | §9.2「ps1=Windows」vs verify.md「既定 bash verify.sh」（第 1 回 R-09） |
| 2-03 | 冗長 | 手間×毎セッション | new-project.ps1:125-133 / .claude/agents/pipeline-*.md | **新規**: 実行時は pw_* 生成 agent を使うのに論理役割 3 定義を全プロジェクトへ配布し、毎セッション system prompt に常駐 |
| 2-04 | 重複 | 手間×毎セッション | pointer.template:113-115,34-54,84,91-102 | pointer に PROCESS §2.5 / MASTER §3 / §8.1 の複製と経緯文。−15 行可 |
| 2-05 | 矛盾 | 赤×委譲時 | workflow.js:65-67 / pipeline-planner.md:10 / PROCESS:699,741 | 陽性対照・変異検査を要求しつつ `exitCodes.every(exit===0)`。正直に記録した候補が INCOMPLETE（第 1 回 R-02 の一部） |
| 2-06 | 観測不能 | 赤×委譲時 | workflow.js:64,105,140 / planner.md:12 / evaluator.md:11 | `unverified` が「必須未確認」と「未確認」で揺れ、1 件で全停止。accept は完全文字列一致 |
| 2-07 | 冗長 | 手間×委譲時 | SKILL:53,74-75 / pipeline/README:105,108,171 / PROCESS:730-731 | digest 不変の resume でも再提示→再承認→approve→check（第 1 回 R-05） |
| 2-08 | 冗長 | 手間×委譲時 | workflow.js:100-112 / pipeline/README:161 | **新規**: rework 起動でも契約 hash 不変の全タスクを再監査（監査は maxTurns 100 × 高 effort） |
| 2-09 | 値の散在 | 手間×委譲時 | PROCESS:223,488 / DECISIONS:92 / _TEMPLATE:166 | 「A4 1 ページ」が 4 箇所、雛形 169 行、行数で書かれず観測不能（第 1 回 R-06） |
| 2-10 | 値の散在 | 沈黙×委譲時 | pointer.executor:46（3）/ pointer.template:68・workflow.js:117（2） | 反復停止が EXECUTOR 経路だけ 3 回（第 1 回 R-10） |
| 2-11 | 矛盾 | 沈黙×稀 | PROCESS:25-26 vs 34-35 / DECISIONS:74 vs 78-79 / GLOSSARY:24 / pipeline/README:65-68 | モデル名の置き場が同じ節内で 2 通り。README の表が presets を複製（第 1 回 R-19/R-20） |
| 2-12 | 矛盾（根拠） | 手間×稀 | DECISIONS:62-63 / CLAUDE.md:40-51 / ARCHITECTURE:52-63 vs new-project.ps1 | STD-F「CLAUDE.md のみ」、構成図に AGENTS.md/.handoff/verify が無い（第 1 回 R-18） |
| 2-13 | 重複 | 手間×初回 | PROCESS:723-757 / pipeline/README:128-178 / SKILL:60-95 | Pipeline 運用規則が 4 箇所（第 1 回 R-11） |
| 2-14 | 冗長 | 手間×初回 | PROCESS:494-583 | **新規**: §8（90 行）は人の手順が主。ARCHITECT に要るのは §8.1 のチェック 12 行。−43 行可 |
| 2-15 | 重複 | 手間×稀 | POINTER_CLAUDE:57-73 / README:55-81 / scripts/README:56-79,172-203 / new-project.ps1:194-205 / PROCESS:673 | **新規**: 起動位置の禁止と起動コマンドが 6 箇所 |
| 2-16 | 矛盾 | 赤×稀 | scripts/README:40 / pipeline/README:36 / new-project.ps1:127 | scripts/README「スキル入口を配布」だが ps1 は配らない |
| 2-17 | 矛盾 | 手間×稀 | CHANGELOG:10 vs 18 | 同一版内で「互換入口を追加」と「廃止」 |
| 2-18 | 矛盾 | 沈黙×稀 | scripts/README:155-156 / pointer.template:22-26 / vault-search.* | **新規**: 「WSL2 パスは pointer に記載済み」だが無い。vault 探索順が 3 定義で違う |
| 2-19 | 冗長 | 手間×初回 | PROCESS:606-617,139-142 | §9.1 のディスパッチ本文 12 行は雛形の複製。§2.5 の段落連結は継ぎ足し痕 |
| 2-20 | 重複 | 手間×初回 | CLAUDE.md:22-51,79-96 / ARCHITECTURE:15-22,48-63,69-90 | **新規**: 技術スタック・デザイン・ディレクトリ・依存・実装順序の 5 節が両方にある。−32 行可 |
| 2-21 | 値の散在 | 手間×稀 | pipeline-*.md:5 / preset.mjs:85 | **新規**: maxTurns 100/150/80 が frontmatter と生成器に二重ハードコード。「強制停止未確認」注記が 6 箇所 |
| 2-22 | 矛盾（小） | 手間×稀 | _TEMPLATE:19 / PROCESS:96-101 | 「EXECUTOR が読む唯一の設計由来文書」だが PATTERNS/GLOSSARY も読む |

## 新規指摘の要点

- **2-03**: `preset.mjs` は agent 本文をテンプレ clone 側の `.claude/agents/pipeline-*.md` から読む（preset.mjs:73）。プロジェクト側の 3 定義は誰も呼ばず、呼ぶことは禁止（planner.md:17）。new-project.ps1:127-128 のリストから 3 件を外すだけで、全プロジェクトの毎セッション常駐分が消える。
- **2-08**: rework 経路の契約は定義上不変（変わっていれば FAIL_CONTRACT で親へ戻る）なのに、workflow.js:101 は毎回全タスクを再監査する。`tasks[i].audit` に前回結果を渡してスキップする 2 行で、差戻し 1 回あたり監査 1 工程分が消える。
- **2-05 / 2-06**: 第 1 回 R-02 をさらに分解。(a) `exitCodes.every` は受入外の診断コマンド（陽性対照・変異検査）の非 0 も不合格にする。規約が要求する行動を取った候補だけが落ちる逆インセンティブ。(b) `unverified` の意味が文書間で揺れ、監査段階で 1 件でも入ると実装前に run 全体が止まる。accept の完全文字列一致は、契約 §6 を `bash scripts/verify.sh` 1 本にする運用で回避。
- **2-14 / 2-20 / 2-15**: 初回セッションの読み込み量。PROCESS §8 は導入・切替の人の手順が 90 行、CLAUDE.md と ARCHITECTURE の 5 節重複、起動位置の 6 重化。合計で PROCESS −110、CLAUDE.md −32、pointer −15、scripts/README −28 の削減見込み。

## 優先 3 件（第 2 回）

1. **速度**: 2-07（同 digest の再承認を省く）+ 2-08（rework で監査をスキップ）。差戻し 1 回あたり人待ち 1 回と監査 1 工程が消える。
2. **トークン**: 2-03（pipeline-*.md 3 件の配布停止）+ 2-04（pointer −15）が毎セッション分。2-13/2-14/2-19/2-20 が初回分。新規追加は 2-08 の 2 行と閾値表の 1 行のみ。
3. **Eval の過剰棄却**: 2-05（`exitCodes.every` を削除し `t.accept` 各 cmd の exit 0 のみ要求）+ 2-06（`unverifiedRequired` に改名、planner.md:12 を「必須未確認」に）。

## 2 回の実行の比較

- 再現: 報告経路、verify 入口、A4 1 ページ、反復上限の散在、STD-F/G の陳腐化、Pipeline 規則の 4 重化、Eval の停止条件は両回で検出。
- 第 2 回のみ: 2-03、2-08、2-14、2-15、2-18、2-20、2-21。
- **第 1 回のみ（第 2 回で消失）**: R-17 起動例 `T-123` が役割ディスパッチに反する、R-04 直列固定が「並列可・同時実行数は絞らない」と衝突、R-08 締めの `.handoff/` 削除が rework 予算を消す、R-12 `--vault` 不足の停止名。
- 含意: 1 回の実行は網羅を保証しない。指摘の正本は**両回の和集合**とする。次の更新後は、前回記録の ID を台帳に照合して「再現 / 解消 / 消失」を記す手順をスキルに足す価値がある（未実装）。
- 台帳外の補足: `.claude/worktrees/project-template-v2-2-c34e10/` に v2.2 時点の複製が残り、Grep に旧版の行が混ざる。HANDOFF §7.1 のとおり 9 行を取り込んでから削除する。

---

# 第 3 回実行（同日・Codex 経路と Claude Code 経路の整合・HEAD 8f47bc2）

台帳 ledger4.md: 主題 98（ハーネス対 8 組）/ 重複 16 / 矛盾 13 / 観測不能 4 / 値の散在 6。docs/ は未読。
事実: Claude 側 hook `~/.claude/hooks/subagent-turn-cap.sh` は repo に無く、このマシンにのみ存在（2026-09-13 版、判別子 `agent_id`、250/1500/通知 100）。Codex 版 `.codex/hooks/subagent-turn-cap.ps1` は 250/1500・通知なし・`$Enforce=$false`。OpenCode 版は `CAP=250` が未参照。

## 一覧

| ID | 種別 | リスク | 区分 | 場所 | 一言 |
|---|---|---|---|---|---|
| 3-01 | 矛盾 | 沈黙×毎セッション | 両方だが不一致 | pointer.template:58-119 | CLAUDE.md §B は Claude 専用手順（code-simplifier・/clear・statusline・pull）だが Codex ARCHITECT の送り先でもある |
| 3-02 | 矛盾 | 沈黙×委譲時 | 両方だが不一致 | pointer.executor:35 / PROCESS:636-639 / new-project.ps1:141 | EXECUTOR 側の検証入口が OS 分岐のまま。verify 側は分岐を外した |
| 3-03 | 観測不能 | 沈黙×委譲時 | Codex のみ | .codex/hooks.json:9 / PROCESS:137,140-142 | Codex の上限 hook は `powershell` 前提で、委譲が動く Mac/WSL2 では起動しない。matcher のツール名も未検証 |
| 3-04 | 値の散在 | 沈黙×委譲時 | Claude のみ | PROCESS:137 / pipeline/README:113-126 | Claude 側の上限 hook は repo 外・導入手順なし。新 PC では無防備のまま差戻し 2 回が走る |
| 3-05 | 矛盾 | 沈黙×委譲時 | 両方で不成立 | PROCESS:670-672 / scripts/README:184 | 「EXECUTOR に vault を読み取りのみで渡す」機構がどちらにも無く、起動例は両方 `--add-dir`。Codex は `--add-dir` 無しで読み可・書き拒否になる事実が §9.4 に接続されていない |
| 3-08 | 矛盾 | 沈黙×委譲時 | 両方だが不一致 | scripts/README:159-163 / pipeline/README:62-63 / PROCESS:597 / CHANGELOG:79-82 | ARCHITECT を Codex で回せるかが 4 文書で食い違い。v2.4 の未決が Pipeline 未リリースで暗黙に決まった |
| 3-09 | 矛盾 | 沈黙×委譲時 | 両方だが不一致 | PROCESS:25-26 / DECISIONS:74 / MASTER:109 | 束縛の所在が「MASTER §5 表」と「ROLE_BINDING」で残存。`audit-binding.ps1` のパスも 2 通り |
| 3-14 | 矛盾 | 沈黙×委譲時 | 両方だが不一致 | PROCESS:58 / workflow.js:76 | 報告経路が 3 形（再現） |
| 3-07 | 重複 | 手間×毎セッション | 両方だが不一致 | SKILL.md | 両ハーネスに同じ 101 行を読ませるが約 1/4 は相手側専用。承認規則が 4 回 |
| 3-06 | 矛盾 | 手間×委譲時 | 両方だが不一致 | workflow.js:129-137 / preset.mjs:67-71 / presets | Eval の出力契約・呼出文脈・effort（opus/max vs Astra/medium）がハーネスで違い、棄却率の差がハーネス差か設定差か切り分け不能 |
| 3-16 | 値の散在 | 手間×委譲時 | 両方だが不一致 | PROCESS:485 / pointer.executor:46 / js:117 / TOML | 反復・停止回数が 5 軸。maxTurns は Claude の md にのみあり Codex TOML は無制限 |
| 3-11 | 矛盾 | 沈黙×稀 | Codex のみ | scripts/README:155-157 / CHANGELOG:253 | 「WSL パスは pointer の探索順に記載済み」は現行 pointer で偽 |
| 3-15 | 観測不能 | 沈黙×稀 | Codex のみ | PROCESS:734 / SKILL:46 / preset.mjs:82 | `fork_turns: "none"` は散文のみ。生成 TOML にも run.json にも無い |
| 3-10 | 重複 | 手間×稀 | 両方だが不一致 | .codex/agents/*.toml / scripts/README:224,253 | verify/vault-search の md⇄toml は手コピーで既にずれ（toml:28 の 1 行、WSL パス、maxTurns）。README:253「検証コマンドは自動検出」は verify.toml の「推測しない」と矛盾 |
| 3-12 | 冗長 | 手間×稀 | 両方で不成立 | PROCESS:588,560 / .opencode/ | OpenCode が入口と上限プラグインだけ存在し、委譲・整形代替・pipeline は無い |
| 3-13 | 重複 | 手間×稀 | 両方だが不一致 | scripts/README:40 / README:55-81 / POINTER_CLAUDE:57-69 | 生成物一覧・起動コマンド・起動位置が 5〜6 箇所。pipeline 追加分で一部が古い |

## 主要指摘の要点

- **3-01**: Codex の ARCHITECT は AGENTS.md → CLAUDE.md §B へ送られるが、§B の締め手順は code-simplifier・`/clear`・statusline・pull と Claude 専用。PROCESS §8.4（Codex は整形を明示依頼）と scripts/README（Codex 内で pull 不可、`/new`）が届かず、整形パスを飛ばして commit する。修正は §B をハーネス中立にし −28 行（122→94、毎セッション注入分）。
- **3-03 / 3-04**: ターン上限は「機械的に掛ける」と書くが、Claude 側 hook は repo 外で導入手順が無く、Codex 側は `powershell` 前提で Mac/WSL2 では起動しない。どちらのハーネスも新 PC では無防備。修正は hook を repo に同梱し、hooks.json を `pwsh` か bash 版に、PROCESS §2.5 の併記 5 行を hooks/README への参照 1 行に。
- **3-05**: §9.4 の「読み取りのみで渡す」に対応するコマンドがどちらにも無い。Codex は `--add-dir` 無しで読み可・書き拒否（scripts/README:184 の観測事実）なので、EXECUTOR 用起動 1 行を置けば Codex 側は機構で守れる。Claude Code には機構が無い旨を明記する。
- **3-06**: Claude の Eval は schema と js:140-143 で機械判定、Codex の Eval は親が渡す散文次第。「改善提案・好み・契約外の最適化を不合格にしない」を js から preset.mjs の共通文へ移して Codex 生成 TOML にも載せる。effort は根拠が出るまで同段に揃える。
- **3-08**: 「ARCHITECT を Codex で回すことは束縛で宣言されていない」（scripts/README）と「Codex の親は Astra/high」（pipeline/README）が同時に守れない。scripts/README の値複製を捨て ROLE_BINDING へのポインタだけ残し、未決は vault の ADR で閉じる。
- **3-10**: `.codex/agents/*.toml` を preset.mjs で `.claude/agents/*.md` から生成する（pipeline 役は既にそうしている）。手書き TOML −137 行。

## 優先 3 件（第 3 回）

1. **速度**: 3-04 + 3-03。上限を「実際に掛かる」状態にする。906 ターン暴走が最大の時間損失で、現状は両ハーネスとも新 PC で無防備。
2. **速度・沈黙**: 3-02。EXECUTOR pointer §A:35 と PROCESS §9.2 の OS 分岐を「契約 §6 の入口、既定 `bash scripts/verify.sh`」に揃える。未リリースで直したはずの分岐が EXECUTOR の唯一の入口に残っている。
3. **Eval の過剰棄却**: 3-06。評価規則を単一源にし、effort を揃えてから棄却率を比較する。

トークンは 3-01（§B −28 行、毎セッション）と 3-07（SKILL −12 行、起動ごと）が直接効く。

## 3 回の実行を通した所見

- 3 回すべてで再現: 報告経路 3 形、verify 入口の OS 分岐、反復上限の散在、束縛の所在 2 説、Pipeline 規則の多重化、Eval の停止条件。**これらは確定した指摘として扱ってよい。**
- ハーネス対で切ると初めて出た: 3-01（§B が Claude 専用）、3-03/3-04（hook が両方とも実効でない）、3-05（読み取り専用の機構が無い）、3-06（Eval 規則の単一源化）、3-08（ARCHITECT on Codex の未決）、3-10（TOML の生成物化）。

---

# 第 4 回実行（同日・v3.0 の退行確認・HEAD 2aac8b3）

台帳 ledger5.md: 主題 58 / 重複 14 / 矛盾 9 / 観測不能 3 / 値の散在 4。docs/ は未読。

総評（サブエージェント）: 「正本を 1 つに」はおおむね達成。残るのは (a) 書き直した規約と実装を突き合わせていない新規の矛盾 6 件、(b) 手順系文書（README / START_HERE / POINTER_CLAUDE / scripts/README）の重複。

| ID | 種別 | リスク | 区分 | 一言 | v3.0.1 |
|---|---|---|---|---|---|
| 4-01 | 矛盾 | 沈黙×委譲時 | 新規 | Eval の必須項目は「契約 §6 の表」と書いたが実装は監査 LLM の `judgeBlindFaces` を必須にしていた | 修正（`requiredFaces`） |
| 4-02 | 矛盾 | 沈黙×委譲時 | 新規 | §10.3 に無い停止条件が実装に 3 つ（evidence 空・submissionGaps・candidateVerified） | 修正（§10.3 に明記） |
| 4-03 | 矛盾 | 赤×委譲時 | 新規 | 起動時照合「契約は ../vault 配下」と「契約をコード repo にコピー」運用が両立しない | 修正（コピー運用を削除） |
| 4-04 | 矛盾 | 沈黙×委譲時 | 新規 | 「本文 80 行以内」を空欄の雛形（111 行）が満たせない | 修正（ファイル全体 220 行） |
| 4-05 | 矛盾 | 沈黙×委譲時 | 新規 | `.handoff/<ID>/` の削除時期と recycled の扱いが 3 出典で割れる | 修正（確定時に統一） |
| 4-06 | 観測不能 | 沈黙×委譲時 | 残存 | `executor: default` を Workflow が通す | 修正（fast/agentic 以外は拒否） |
| 4-07 | 観測不能 | 沈黙×委譲時 | 残存 | L2 契約を Pipeline で回すと A判定が起きない | 修正（SKILL・§10.3 に明記） |
| 4-08 | 観測不能 | 手間×委譲時 | 残存 | `artifacts` / 返却先の中身が未定義 | 修正（README に定義） |
| 4-09 | 冗長 | 手間×委譲時 | 残存 | §10.1〜10.4 が §2.2・§5.1・§5.3・§9.2 の再掲 | 未対応（−7 行見込み） |
| 4-10 | 矛盾 | 沈黙×稀 | 残存 | vault に複製される文書が複製されない START_HERE / README / scripts/ を「正」と指す | 修正（書式区分を MASTER §2 へ、冒頭に注記） |
| 4-11 | 値の散在 | 沈黙×稀 | 新規 | §7 が rework_limit の値を写し、同一 issue 2 回・maxTurns が表に無い | 修正 |
| 4-12 | 矛盾 | 沈黙×稀 | 残存 | verify.ps1 雛形のヘッダと本文が矛盾 | 修正 |
| 4-13 | 壊れた参照 | 手間×稀 | 新規 | `PROCESS §8.4`（廃止）、`STD-A〜I`、refs.test が無名 §n を素通り | 修正（refs.test 強化） |
| 4-14 | 重複 | 冗長 | 残存 | G-001 書式が PROCESS と DECISIONS に同文 | 修正（DECISIONS 参照） |
| 4-15 | 重複 | 冗長 | 残存 | 生成物一覧 4 回、両入口必須の理由 5 回、手動複製手順 2 本 | 未対応（−37 行見込み） |
| 4-16 | 冗長 | 冗長 | 残存 | 束縛値の写し、雛形に残った実ログ、frontmatter 未更新など小物 | 一部修正（POINTER_CLAUDE・CLAUDE.md・LEARNINGS 付録） |
| 4-17 | 冗長 | 手間×稀 | 残存 | `wire-claude-project` + smoke（86 行）は ERP 形式専用 | 未対応（ERP 側の判断待ち） |

## 4 回を通した所見

- v3.0 の書き直しは「規約の正本 1 つ」を達成したが、規約を書き換えた 5 箇所で実装との突合を落とした。**書き直し後の退行確認は必須**で、design-review を「更新後に回す」運用が正しかった。
- 未対応 3 件（4-09 / 4-15 / 4-17）はいずれも「手間×稀」以下で、約 130 行の削減見込み。次の更新時にまとめる。
- 暫定閾値（220 行・2 回・50%）は依然として実測 0 件。

---

# 第 5 回（同日・design-review スキル自体の点検・v3.0.1 → v3.0.2）

## スキルの設計に対する所見

- **期待どおりか**: 網羅の手順（台帳）、固定書式、リスク等級、削減見込み、優先 3 件は 5 回の実行すべてで再現した。更新後のレビューとして機能している
- **矛盾**: 手順 7「正本は実装と一致する側」が、第 4 回で実際に破られた（書き直し直後は実装のほうが誤っており、レビュー担当は CHANGELOG の意図を優先して正解した）。決め方を「記録された変更意図 > 実装 > 最初に読む文書 > 新しい側」に改めた
- **論理の一貫性**: 「更新後に回す」用途なのに前回記録との照合手順が無かった。独立性を保つため手順 8 として最後に置いた。「スクラッチパッド」は Claude Code 固有の語なので除去した
- **他ハーネス・他モデルでの再現性**（代理実験。Codex・オープンウェイトは本セッションから起動できないため、能力の違うモデル 3 種で同一範囲を実行）:

| 実行 | 主題数 | 指摘数 | 現物と一致した指摘 | 備考 |
|---|---|---|---|---|
| 高能力（第 1〜4 回） | 33〜98 | 16〜23 | ほぼ全件 | 正本の判断で意図を優先できた |
| 中能力（sonnet 相当） | 34 | 6 | 6 / 6 | 前回記録との照合も手順どおり。実在の欠陥 4 件を発見 |
| 低能力（haiku 相当、再読ガード前） | 25 | 8 | 3 / 8 | 前回記録の内容を「再現」と書き、「現物読確認待ち」のまま出力 |
| 低能力（再読ガード後） | 6 | 6 | 6 / 6（ただし指摘の質は低い） | 捏造は消えたが発見数が 1/4 に落ち、補完的な規約を「重複」と誤分類 |

結論: 出力の形はモデルを問わず保たれる。**指摘の正しさと網羅性はモデル能力に依存し、低能力モデルでは実用にならない。** Codex の高能力モデルで同等になるかは未検証。スキルは Codex の skills 形式（frontmatter の name / description）と互換で、`~/.codex/skills/design-review/` に配置済み

## 中能力モデルの実行で見つかり、v3.0.2 で直した欠陥

| ID | 一言 | 修正 |
|---|---|---|
| 5-01 | pointer 2 種が PROCESS §7 の値（2 回・50%）を写していた | §7 参照のみに |
| 5-02 | pipeline/README「INCOMPLETE は unverifiedRequired だけ」が実装より狭い | 完了条件を列挙 |
| 5-03 | 監査が 1 件でも不合格なら run 全体が止まる仕様が未記載 | README に明記 |
| 5-04 | SKILL「実装と Eval は直列」の主語が曖昧 | タスク内は常に直列、並列はタスク単位と明記 |

---

# 第 6 回（同日・Codex 側で実行・v3.0.2 → v3.0.3）

オーナーが Codex で `$design-review` を実行した記録: [DESIGN_REVIEW_2026-09-22_v3.0.2.md](DESIGN_REVIEW_2026-09-22_v3.0.2.md)。

| 実行 | 主題数 | 指摘数 | 現物と一致 | 前回照合 | 備考 |
|---|---|---|---|---|---|
| Codex（高能力） | 37 | 9 | 9 / 9（再読済） | 21 件を再現 2 / 解消 17 / 消失→再判定 2 | モックで制御フローまで検証。9 件すべて修正採用 |
| Claude 高能力（第 1〜4 回） | 33〜98 | 16〜23 | ほぼ全件 | — | |
| Claude 中能力 | 34 | 6 | 6 / 6 | 手順どおり | |
| Claude 低能力 | 6〜25 | 6〜8 | 3〜6 / 8 | 誤り含む | 実用外 |

結論: **Codex の高能力モデルでは同等の出力になる。** スキルの手順 7（変更意図を先に見る）と手順 8（照合は最後）も守られた。特筆すべきは、第 5 回の修正（§7 の値を pointer から外す）が EXECUTOR から上限を隠した点を、規約の読込境界（§2.2）と突き合わせて検出したこと。設計文書の更新は、こうした「別の規約との受渡し」を毎回崩しうるので、更新後のレビューは省略しない。

修正は v3.0.3（CHANGELOG）。未対応は無し。
