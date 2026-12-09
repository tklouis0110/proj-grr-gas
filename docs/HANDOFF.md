---
title: HANDOFF — project_template 引き継ぎ
created: 2026-09-22
scope: project_template（開発雛形）本体。複製先プロジェクトの実績は含まない
basis: git 履歴 36 コミット（2026-07-21〜09-21）/ CHANGELOG / LEARNINGS / PROCESS / pipeline/ / .codex / 検証実行
head: 969b2e9 (main) / VERSION v2.4.1 / CHANGELOG に「未リリース 2026-09-20」あり
---

# HANDOFF — project_template

> **この文書の置き場について**: `new-project.ps1` はリポジトリ直下の `*.md` を（除外リスト4件を除き）
> すべて新規プロジェクトへ複製する。本書が複製されないよう `docs/` に置いた。
> 直下へ移す場合は `scripts/new-project.ps1` の `$exclude` に追加すること。

## 0. 現状サマリ（2026-09-22 時点）

| 項目 | 状態 |
|---|---|
| 現行版 | `VERSION` = v2.4.1（タグ v2.4.1 = `67f0a49`、2026-09-13） |
| main HEAD | `969b2e9`（2026-09-21）。v2.4.1 タグから **6 コミット先**、CHANGELOG では「未リリース」 |
| 未リリース内容 | Pipeline プリセット / `pipeline-workflow` スキル / Claude Dynamic Workflow / 3 役 agent / verify 入口の固定 |
| 自動テスト | `node --test pipeline/test/preset.test.mjs pipeline/test/workflow.test.mjs` → **14/14 PASS**（本日実行、Node v24.15.0） |
| 実測フィードバック | `tasks/_LEDGER.md` 0 行、LEARNINGS 付録 0 行。**暫定閾値は一度も差し替えられていない** |
| 未マージの作業 | worktree `.claude/worktrees/project-template-v2-2-c34e10`（detached, `f6c3091`）に **main に無い改善 1 件**（§7.1） |
| ローカルタグ | v1.1 / v1.4 が **旧位置 `9350a8c` のまま**。リモートは付け替え済み（`65d204a` / `8d629e6`）。`git fetch --tags --force` 未実施 |

---

## 1. 改訂履歴の要約

タグは「`VERSION` を変更した版コミット」に打つ規約（2026-09-06 確定）。既存プロジェクトは追従しない（遅延リトロフィット）。

| 版 | 日付 | 主題 | 何が変わったか | きっかけ |
|---|---|---|---|---|
| v1.0 | 07-21 | 初版 | 中核文書一式、Markdown-only、`new-project.ps1`、版刻印 | `embedding-mockup` で確立した体系の汎用化 |
| v1.1 | 07-29 | 型A残骸掃討 + セッション運用 | 親フォルダ起動の全廃、構成図を型Aへ、`verify` / `vault-search` サブエージェント、`template_version` を複製時に刻印 | ADR で廃止済みの手順をテンプレが配布し続けていた |
| v1.2 | 07-29 | code-simplifier 必須化 | 実装→整形→verify 再実行→目視→commit の順序、コミット前チェック | 1 版 = 1 プラグイン方針 |
| v1.3 | 07-29 | ponytail（レビュー限定）+ セキュリティ運用 | `defaultMode=off`、ハッシュ監査、自動更新禁止、切り戻し手順 | サードパーティ hook の常時注入リスク |
| v1.4 | 07-29 | Codex 対応 | `AGENTS.md` 入口、TOML サブエージェント、`.gitattributes`、Mac 手順 | 同一文書体系を別ハーネスで回す |
| v1.5 | 07-29 | 実機検証 | Windows ネイティブ Codex は委譲が完了しない → 「Win=Claude / Mac=Codex」既定（**v2.4 で撤回**） | `proj-codextest` での通し確認 |
| v2.0 | 08-16 | **支柱 8 本化** | `PROCESS.md` 新設、役割分離（ARCHITECT / EXECUTOR / VERIFIER）、タスク契約、後退階層 L0〜L3、ゲート G0〜G4、判定 M/A/O/H、`.handoff/`、不可逆層 §11 | 委譲を安全に開くための構造が無かった |
| v2.1 | 08-17 | ROLE_BINDING | 束縛を vault 共有 `AI/Context/ROLE_BINDING.md` へ、無宣言 = DEFAULT、L2 は `fast` + A判定必須 | モデル名がプロジェクト数だけ散る |
| v2.2 | 09-06 | A判定の限界 / G2 緩和 | §5.4.2、G2 を「委譲対象のみ M 必須」へ、並列独立性 §9.3、`_LEDGER` の表を EOF へ | erp_mono_repo で 08-19 に先行適用、**バックポート漏れ** |
| v2.3 | 09-06 | 不可逆層の侵害検出 | 無条件検査の赤を `level_declared` に優先させる（判定種別は増やさない） | ADR 2026-09-05 |
| v2.4 | 09-11 | **EXECUTOR 入口の欠陥修正** | 役割ディスパッチを `CLAUDE.md` と `AGENTS.md` の両方に | `fast` が claude-code に移り、EXECUTOR 規約が届かない状態が沈黙していた |
| v2.4.1 | 09-13 | 往復削減フロー | PROCESS §10、契約に提出・差戻し欄、ターン上限 hook（Codex/OpenCode は observe-only）、同時実行数制限の撤回 | 3 プロジェクトで共通化したフローの移植、906 ターン暴走 |
| 未リリース | 09-20〜21 | Pipeline 一式 | `pipeline/preset.mjs`、プリセット 2 種、`pipeline-workflow` スキル、Claude Workflow + 3 役、verify の入口固定、旧 `pipeline` 入口廃止 | erp_mono_repo の Workflow を汎用化して配布 |

**版の動き方の特徴**: 7 月末に 5 版を 1 日で刻む「立ち上げ期」、8 月中旬の構造転換（v2.0）、以降は運用で踏んだ穴の修正が中心。v2.x の改訂はほぼ全て「複製先プロジェクトで先に発見 → 本体へ戻す」経路で来ている。

---

## 2. 学習記録（LEARNINGS と CHANGELOG の教訓を統合）

本体 `LEARNINGS.md` の正式エントリは **1 件**（2026-08-17）。それ以外の学びは CHANGELOG の各版と `.codex/hooks/README.md` に散在している。以下に集約する。

### 2.1 文書運用で得た学び

- **移行キットの同梱ファイルは本体とずれる**（08-17）。「丸ごと上書き」指示で PROCESS §8 の約 80 行が消えかけた。対策は「変更対象節を宣言 → 実 diff の行数と突き合わせる」。
- **先行適用したら同じセッションで本体へ戻す**（v2.2）。プロジェクト側で直して終わると、本体の `VERSION` が止まったまま他プロジェクトへ配布されない。
- **束縛（ROLE_BINDING）の差し替えは入口ファイルの前提を壊す**（v2.4）。`harness` を変えたら、その役割の規約がそのハーネスの入口に載っているか確認する。ROLE_BINDING §6.2 の手順にこの確認は含まれていない（未対応）。
- **「〜に従うこと」では観測できない。「最初のツール呼び出しで読む」と行動で書く**（v2.4）。
- **既定と回避策を混同しない**（v1.5→v2.4）。不具合 1 件の回避策をマシン全体の既定に書き上げていた。
- **切り戻しは revert でなく新版として刻む**（v1.2/v1.3）。監査記録と後続章を消さないため。
- **shell 版スクリプトを別に作らない**（v1.4）。2 本になると片方だけ直す事故が起きる。Mac には pwsh を入れる。

### 2.2 ハーネス・環境で得た学び

- **エージェント定義は起動時にしか読まれない**（07-29）。配置後は再起動。反映されないと「TOML の書式が悪い」と誤診する（実際に誤診しかけた）。
- **Windows ネイティブ Codex はサブエージェント委譲が完了しない**（`/root/...` を掴む）。WSL2 なら見込みあり。→ **2026-09-23 更新: 解除。** codex-cli 0.154.0 で再現せず（09-22）、ターン上限 hook も稼働（09-23）。正本は scripts/README「ハーネスの SDD 適用条件」表。
- **Windows サンドボックス（AppContainer）は Mac（Seatbelt）より弱い**。`--add-dir` で `HUMAN/` を守る運用は Mac ほど効かない。`apply_patch` が `--add-dir` を無視する既知報告（openai/codex #24214）。
- **PS 5.1 の `>` / `Out-File` は UTF-16LE**。ponytail の config を手書きすると JSON.parse が失敗し、**サイレントに常時注入モードへフォールバック**する。`default off` コマンドが唯一安全。
- **TUI からのプラグイン撤去は残留物を残し次セッションで復活する**。CLI の `uninstall` を使う。
- **`settings.local.json` の `enabledPlugins` は静かに再有効化する**（gitignore 対象で見えにくい）。
- **Windows で `bash` は Git Bash か WSL のどちらかを指す**。verify が入口を自分で選ぶと別環境に当たって黙って止まる（watchdog に落とされる）。→ 契約 §6 で入口を固定（09-20/21）。

### 2.3 サブエージェント制御で得た学び（`.codex/hooks/README.md`、2026-09-11〜13）

- **契約に「詰まったら報告せよ」と書いても暴走は止まらない**。906 ターン・38.7M トークンの実例。brief には "you will not be penalised for escalating" と明記されていた。止まるのは**外から数える機械的な上限**だけ。
- **閾値は実測分布から**: 278 本の中央値 14 ターン / 90% 点 66 / 暴走のみ 842 → 個別 250 / セッション合計 1,500。
- **同時実行数を絞っても効かない**（09-13 実測で撤回）。本数を減らしてもトークンは減らず時間だけ延びる。効くのは 1 本あたりのターン数。
- **判別子を確定する前に Enforce しない**。`transcript_path` で判別する版を先に有効化した結果、サブエージェント 8 本すべてを素通りさせた。発火していて判別力だけゼロだった。
- **Codex の hook は sha256 で信頼登録しないと黙って無視される**（09-13 実測）。「設置した」で終わらせず、1 本走らせてカウンタが増えるまで確認する。
- **OpenCode の `tool.execute.before` にはサブエージェント識別子が無い**。親子で `sessionID` が分かれるかを測るまで上限は掛けられない。

### 2.4 Pipeline 移植で得た学び（`pipeline/references/claude-workflow-port.md`、09-20）

- プリセット管理だけでは Workflow の移植は完了していなかった（本体・役割定義・スキル入口・配布・文書が要った）。
- 契約が `ready` でも**固定値を原本から再導出する**。契約と judge が同じ誤りを共有すると、契約に照らす Eval では検出できない。
- **自動修正ループを Workflow 内に持たない**。1 巡ごとに親が証拠を確認し、永続化した予算を予約してから再起動する。再起動で回数をリセットしない。
- 移植元の maxTurns（100/150/80）は ERP の実績値。新規プロジェクトで同じ分布になるとみなさない。**小標本のモデル比較から一般的な優劣を主張しない**。

---

## 3. 過去トラブル一覧

| # | 日付 | 症状 | 根本原因 | 対処 | 再発防止として残ったもの |
|---|---|---|---|---|---|
| 1 | 07-21 | PS 5.1 で `new-project.ps1` が文字化け | 日本語をスクリプトに直書き、コードページ依存 | スクリプトを ASCII-only に、日本語は `pointer.template.md`（データ）へ | 「スクリプトは ASCII、文言はデータ」原則 |
| 2 | 07-28 | `node_modules` / `package.json` が追跡されていた | v1.0 の gitignore が package.json を覆っておらず `git add -A` で再追跡 | **追跡解除でなく物理削除**、テンプレ用と配布用の gitignore を分離 | `.gitignore` 冒頭のジャンクガード |
| 3 | 07-29 | 親フォルダ起動が 4 箇所で配布されていた | ADR 2026-07-21 で廃止したのにテンプレが未更新 | 全廃、`--add-dir ../vault` に統一 | README / START_HERE / POINTER / pointer に警告文 |
| 4 | 07-29 | `DESIGN_TOKENS` が存在しない `PATTERNS_WEB §2.5` を参照 | v1.0 からの壊れた参照。誰も辿らなかった | §2 に修正 | なし（参照整合の自動チェックは無い） |
| 5 | 07-29 | Codex がサブエージェントに委譲せず自分で答える | 定義は起動時のみ読まれる。再起動していなかった | 再起動 | scripts/README に注記 |
| 6 | 07-29 | Windows ネイティブ Codex の委譲が完了しない | POSIX パス `/root/...` を掴む（Windows 対応が実験的） | Mac / WSL2 で運用 | scripts/README の制約表（2026-09-23 解除。適用条件表を参照） |
| 7 | 08-17 | 移行キットの「丸ごと上書き」で §8 が消えかける | 同梱 PROCESS.md が本体より古い | diff 行数を検証条件に、逸脱を検出 | LEARNINGS 唯一の正式エントリ |
| 8 | 08-19→09-06 | v2.2 が本体に無い状態が 18 日続く | 先行適用後のバックポート漏れ | 09-06 にバックポート、経緯を CHANGELOG に | 「同じセッションで本体へ戻す」規約 |
| 9 | 08-22→09-11 | EXECUTOR に規約が届かず ARCHITECT 規約で動く（vault 書込・commit） | ディスパッチが `AGENTS.md` のみ。`fast` が claude-code に移り `CLAUDE.md` 経由になった | 両入口にディスパッチ（v2.4） | PROCESS §9.1「沈黙する失敗」の分析 |
| 10 | 09-06 | タグ v1.1 / v1.4 が同一コミット `9350a8c` を指す | 版内修正の最終コミットへ動かしていた | 版コミットへ付け替え | 「タグは版コミット」規約。**ただしローカル clone は未更新（§7.2）** |
| 11 | 09-11 | サブエージェント 1 本が 906 ターン・38.7M トークン | 「詰まったら報告」の指示は暴走を止めない | 機械的ターン上限 hook（Claude Code 稼働） | `.codex/hooks/README.md` |
| 12 | 09-13 | Claude 側 hook が 8 本すべて素通り | 判別子を確定せず `transcript_path` 版を Enforce | 観測→判別子確定→Enforce の順序 | Codex/OpenCode 版は observe-only で出荷 |
| 13 | 09-13 | Codex hooks.json が何もしない | `trusted_hash` 未登録は黙ってスキップ | 対話セッションで承認 | README ①、発火確認手順 |
| 14 | 09-13 | 同時実行数制限を入れても消費が減らない | 本数でなくターン数が支配的 | 制限を撤回、文書から削除 | pointer / PROCESS §2.5 に撤回理由 |
| 15 | 09-20 | ERP の Workflow を別 PC へ移すと壊れる | 絶対パス（`C:/Dev/GitHub/vault/...`）をハードコード | `execution.project` / `execution.vault` 経由に | `installation.json` のみ絶対パスを持つ |
| 16 | 09-20/21 | verify サブエージェントが Windows で無反応 | `bash` の解決先を自分で選ぶ分岐 | 契約 §6「実行入口」に従わせ、既定は `bash scripts/verify.sh` | verify.md / verify.toml の「禁じているのは分岐」注記 |

**傾向**: 16 件中 9 件が「赤にならず沈黙する」型（#4, 5, 9, 10, 12, 13, 14, 16 と #2 の再追跡）。この体系の最大の敵は例外でなく無音である。設計側もそれを自覚しており、v2.4 以降の文書はこの語を繰り返し使う。

---

## 4. 設計概念

### 4.1 型A：指示書とコードの分離
指示書の正本は `vault/projects/<name>/`、コードは vault の外の別 repo。コード repo には pointer（`CLAUDE.md` / `AGENTS.md`）だけを置く。litmus は「ビルド物が出るか」（STD-F）。

### 4.2 支柱 8 本と書式区分
MASTER / PROJECT / ARCHITECTURE / PATTERNS / PROCESS / CLAUDE / DECISIONS / GLOSSARY。各文書は「書き直す / 追記 / 派生物 / 固定」のいずれか 1 つで、混ぜない。追記文書（LEARNINGS / `_LEDGER` / DECISIONS の G-*）は `>>` で足し、Edit で全文を読み込まない。

### 4.3 役割の三分割とハーネス独立
ARCHITECT（設計・起票・ゲート判定・vault 書込の唯一の主体）/ EXECUTOR（契約どおり実装、vault 読み取りのみ、`.handoff/` で報告）/ VERIFIER（決定的、実体はスクリプト）。役割はツールと別軸で、**起動時にタスクID（`T-` + 数字）があれば EXECUTOR**という機械的条件で決める。

### 4.4 ROLE_BINDING：モデル名を文書から追放
文書には役割名だけ。役割⇄モデルの束縛は vault 共有の 1 ファイル。無宣言は常に DEFAULT、委譲は契約 frontmatter の `executor` 宣言でのみ起きる。自動で選ばない・切り替えない。

### 4.5 タスク契約 = 再生成の単位
A4 1 ページ以内。入出力・不変条件・裁量範囲・禁止範囲・受入コマンドを事前に固定。**L1 以上の後退では実装差分を破棄して契約を直す**（STD-H「修正より再生成」）。フィクスチャは ARCHITECT が固定し、EXECUTOR に作らせない。

### 4.6 後退階層と不可逆層
L0（実装内部）/ L1（IF・依存）/ L2（不可逆層 = ARCHITECTURE §11）/ L3（概念・語彙）。判定基準は「不可逆性がどこで発生するか」の一点。L2 に触れるタスクは `fast` + A判定（N=3 一致率 100%）が必須。不可逆層由来の無条件検査の赤は自己申告の `level_declared` に優先する。

### 4.7 判定種別と「速度は判定が自動化された範囲でしか価値を持たない」
M（機械）を既定、A（N 並列一致で仕様の曖昧さを露出）、O（実運用者の通し 1 件、ゲート単位）、H（人間、委譲不可）。**M を持たないタスクは委譲しない。** テストは「スコープ外」ではなく「委譲の前提条件」（STD-E）。

### 4.8 ゲート G0〜G4 と 4 値判定
Go / Recycle(L) / Hold(期限必須) / Kill。出口条件はステージ開始前に確定し、判定の場で緩めない。G1（モデル凍結）と G2（コア凍結 = 委譲が開く）は削除不可。G3 で O判定を必ず通す。

### 4.9 期限つき暫定値と人間による観測
再生成上限 3 回、N=3、合格線 100%、コンテキスト率 50% はすべて暫定。`_LEDGER` 20 件 / LEARNINGS 付録 5〜10 件で実測に差し替える設計。「観測の主体は人間。AI の自己申告は補助」。

### 4.10 Pipeline（未リリース分）
`preset.mjs` は LLM も外部プロセスも起動しない設定ヘルパ。流れは `prepare`（設定を凍結し digest 化）→ 表示 → ユーザー承認 → `approve --digest` → `materialize`（設定 hash 由来の名前で agent 定義生成）→ `check` → `workflow-input`。Workflow は監査→実装+提出前検査→独立 Eval を**直列 1 巡**し、修正ループを持たず親へ返す。rework 予算は run.json に永続化し、`resume` でも消えない。

### 4.11 機械的ターン上限
契約文言では止まらない前提で、PreToolUse hook がサブエージェントごとにツール呼び出しを数える。Claude Code は稼働、Codex / OpenCode は判別子未確定のため observe-only で出荷。

---

## 5. 秀逸な点

1. **失敗を設計されたイベントにしている。** 後退階層・Recycle・Kill・O判定が最初から語彙にあり、「ここまで作ったから」を Kill の否定理由にしないと明文化している。
2. **沈黙する失敗への感度が高い。** v2.4 の欠陥分析、hook の「判別できないなら言え」設計、`status: configured` を「実走検証の主張ではない」と定義する姿勢が一貫している。
3. **判定を機械的条件に寄せる。** 役割はタスクIDの有無、受入は終了コード、設定は digest、候補は SHA256、agent 名は設定 hash。モデルの自己申告を信用しない構造になっている。
4. **保証範囲を明記する。** 「構文検証を実走検証と呼ばない」「小標本から優劣を主張しない」「削減効果は未測定」。過大な主張が文書に無い。
5. **単変数実験の意識。** `vault-search` のモデルを意図的に未指定にし、委譲による情報損失だけを観測する。
6. **書式区分の分離。** 規約（書き直す）と台帳（追記）を同居させない原則が、`_LEDGER` の表を EOF へ動かす修正（v2.2）まで徹底されている。
7. **暫定値に期限と差し替え根拠を付ける。** 「20 件たまったら」「5〜10 件で分布を見る」と観測条件が書かれている。
8. **切り戻しを新版として刻む。** revert で監査記録を消さない。1 版 = 1 プラグインで切り戻し単位を保つ。
9. **ヘルパのテストが実質的。** 排他ロック、digest 凍結、承認なし起動の拒否、Eval への実装文脈非伝達、new-project の配布物照合まで 14 件が通る。
10. **教訓が規約に昇格している。** 「先行適用したら同じセッションで戻す」「行動で書く」「観測→判別子→Enforce」など、トラブルが手順の 1 行になって残っている。

---

## 6. 危険な点

### 6.1 版管理の整合が崩れている（今すぐ効く）
- **main は v2.4.1 タグから 6 コミット先だが `VERSION` は v2.4.1 のまま。** `new-project.ps1` は main の内容を配布し `template_version: v2.4.1` を刻印する。結果、**同じ v2.4.1 を刻んだ複製が 2 種類**（Pipeline 無し / 有り）存在しうる。版番号が識別子として機能しなくなる。
- **worktree に「v2.3」として別内容がコミットされている**（`f6c3091`、08-20）。main の v2.3（`b268407`、09-06）とは無関係の変更で、同じ版番号が 2 つの内容を指す。
- **ローカルタグ v1.1 / v1.4 が旧位置**（両方 `9350a8c`）。リモートは付け替え済み。この clone で `git describe` や版参照をすると誤る。

### 6.2 失われている改善
worktree `f6c3091` の「**EXECUTOR の起動時プロジェクト照合**」は main に存在しない。タスクIDはプロジェクト間で重複する（T-001 は複数プロジェクトにある）ため、起動ディレクトリを誤っても現行のディスパッチでは検出できない。9 行の追加だが、無いと**別プロジェクトの契約で実装を始める**事故が沈黙で起きる。

### 6.3 強制力の穴が文書上の規律に依存している
- vault 読み取り専用（PROCESS §1.2 不変条件）は Claude Code では OS レベルで強制されていない。EXECUTOR が `CLAUDE.md` 経由で立つ現行束縛では、v2.4 の欠陥が示したとおり**規約が届かなければ書ける**。
- ターン上限は Claude Code のみ稼働。`executor: agentic`（Codex）は観測のみで上限が無い。pointer が「機械的に掛ける」と書く上限は、hook が無いマシンでは何も掛からず、それを検知する手段も無い。
- Windows サンドボックスの弱さと `--add-dir` フェンスの既知不具合は、「プロンプト側でも維持」で受けている。

### 6.4 モデル名の再侵入
STD-G は「モデル名を文書に書かない」だが、`pipeline/presets/*.json` に `gpt-6-astra` / `gpt-5.6-sol` / `fable` / `opus` が実名で入り、PROCESS §10.6 が「宣言された Pipeline 実行に限る例外」と定義した。例外として整合はしているが、**ROLE_BINDING とプリセットという 2 つの束縛が並立**し、どちらが実効値かは「契約に digest を記録する」規律で保っている。プリセットに「確認日・確認ハーネス」の欄が無く、モデルの廃止・改名に気づく仕組みが無い。

### 6.5 フィードバック回路が一度も閉じていない
`_LEDGER` 0 行、LEARNINGS 付録 0 行、G4 の「テンプレート改訂へフィードバック」の実績が本 repo からは確認できない。暫定閾値（3 回 / N=3 / 50%）は 2 ヶ月間そのまま。設計は自己修正型だが、**実測が戻らなければ「暫定」が恒久化**する。

### 6.6 ARCHITECT 側の読み込み負荷が増え続けている
PROCESS 756 行、pipeline/README 193 行、SKILL 101 行、pointer `CLAUDE.md` 約 100 行。pointer は「小さく安定させる」原則に反し、ターン上限の数値やマシン固有 hook パスまで抱えるようになった。EXECUTOR 側は絞られているが、ARCHITECT が毎セッション system prompt に載せる量は増加傾向。

### 6.7 参照の脆さ
- `pipeline/references/claude-workflow-port.md` の照合元リンクは兄弟 repo `../../../proj-erp_mono_repo/` への相対パス。作者のマシン以外では切れる。
- テンプレ文書 6 ファイルが `SYSTEM_SPEC §9.6 / §10` を根拠として参照するが、SYSTEM_SPEC は vault 側にありテンプレには無い。理由を辿れない読者（EXECUTOR、新規利用者）が出る。
- 節番号参照（PROCESS §x.y）が多数あり、v2.0 の移設（PATTERNS §7/§9 → PROCESS）で壊れかけた前例がある。自動チェックは無い（トラブル #4 の再発条件がそのまま残っている）。
- ほとんどの文書の frontmatter が `updated: 2026-07-28` / `template_version: v1.1` のまま。版は複製時に刻印し直すので実害は無いが、`updated` は嘘になっている。

### 6.8 `wire-claude-project` の文字列パッチ
ERP 形式の Workflow を正規表現でなく**完全一致文字列の置換**で改造する。assert で「認識できない形式なら何もしない」よう守られているが、ERP 側が 1 文字でも変われば適用不能になる。用途を「従来 ERP 形式の接続」に限定して残す判断は妥当だが、寿命の短いコードとして扱うべき。

### 6.9 旧 `pipeline` 入口の残置
CHANGELOG「既存の導入分は削除せず放置」。SKILL は「残っていても使わない」と書くが、同じ機能の入口が 2 つある環境が残る。

---

## 7. 改善したほうがいい点（優先順）

### 7.1 直ちに（版の整合）
1. **`f6c3091` の「起動時プロジェクト照合」9 行を main の `scripts/pointer.executor.template.md §A` 冒頭へ取り込む。** 取り込み後に worktree を `git worktree remove` し、`.claude/worktrees/` を `.gitignore` に追加（現在は `.git/info/exclude` のローカル設定のみ）。
2. **未リリース分を v2.5 として刻む**（`VERSION` 更新 + CHANGELOG の見出し変更 + タグ）。あるいは Pipeline 一式を配布から外して v2.4.1 の意味を守る。**どちらかを選ぶまで `new-project.ps1` を実行しない**のが安全。
3. `git fetch --tags --force` でローカルタグを揃える。CHANGELOG の注記どおり他 clone にも必要。

### 7.2 早期に（沈黙する失敗の残り）
4. **検知できない上限を pointer から外す。** 「hook が機械的に掛ける」記述は、hook 有無の確認手順（`ls $TMPDIR/claude-subagent-cap/`）と対で書く。または pointer にはリンクだけ置き、数値と経路は PROCESS §2.5 に集約する。
5. **Codex hook の判別子確定と信頼登録を完了させる**か、完了までは `executor: agentic` を L0 タスクに限る旨を ROLE_BINDING か PROCESS に書く。
6. **ROLE_BINDING §6.2（束縛変更手順）に「入口ファイルに規約が載っているか確認」を追加**（v2.4 の教訓、CHANGELOG 自身が「含まれていない」と指摘したまま）。
7. `scripts/verify.sh.template` の未設定時 `exit 2` を、verify サブエージェントが「実行不可」として区別できるよう出力形式か終了コード規約を揃える（現状は FAIL と同じ扱いになりうる）。

### 7.3 中期（回路を閉じる）
8. **1 プロジェクトを選んで `_LEDGER` 20 件まで記録する。** それまで PROCESS §7 の見出しに「未実測（2026-09-22 時点 0 件）」と書き、暫定であることを可視化する。
9. プリセットに `verified: {date, harness, model_actual}` 欄を追加し、実走で確認した値と `status: configured` を区別する。モデル廃止に気づく唯一の手段になる。
10. **参照整合の機械チェック**を `pipeline/test/` と同じ流儀で足す（`§n.m` 参照先の存在、`[text](path)` の解決、`__PROJECT_NAME__` 残置の検出）。トラブル #4 の再発防止が現状無い。
11. `updated:` を `new-project.ps1` で刻印するか、フィールドを廃止する。

### 7.4 構造（負荷と重複）
12. README / START_HERE / POINTER_CLAUDE / scripts/README の 4 箇所に「起動位置」「両方置く」「同時に触らない」がほぼ同文で存在する。v1.1 の修正が 4 箇所に及んだのはこのため。**1 箇所を正としてリンクに置換**する。
13. `claude-workflow-port.md` の兄弟 repo リンクを、参照時点のコミット SHA と要約に置き換える。
14. SYSTEM_SPEC 依存の「理由」のうちテンプレ利用者に必要な §9.6 / §10 の要点は、vault の `AI/` 側に 1 ページ切り出し、テンプレからはそこを参照する。
15. 旧 `pipeline` スキルを検出して警告する行を `preset.mjs install` に足す（削除はしない。表示だけ）。

---

## 8. 引き継ぎ時に確認してほしいこと

- **vault 側の状態は本書の範囲外。** `ROLE_BINDING.md` の現行束縛（ARCHITECT = claude-code / fast = claude-code / agentic = codex とされる）、ADR `2026-07-29_codex-harness.md` が旧既定（Mac = Codex）のままである件（v2.4 CHANGELOG「残る作業」）は vault で確認する。
- **複製先プロジェクトの版**: fs_mono_repo / erp_mono_repo / gantt_pm は v2.4.1 以前の版で走っている前提。既存プロジェクトは追従しない規約なので、本体を直しても自動では反映されない。
- **Pipeline の実走は未実施。** テストは host の `agent()` をモックしている。Dynamic Workflow の maxTurns 強制停止・モデル名の利用可否・watchdog 動作は導入先で確認する（README「保証の範囲」）。
- **`.handoff/pipeline/<run-id>/run.json` は凍結設定。直接編集しない。** 分類注記・証拠は別ファイルに追記する。

---

## 9. 参照

| 目的 | 場所 |
|---|---|
| 版履歴の一次情報 | `CHANGELOG.md`（`VERSION` が現行版の単一ソース） |
| 回し方の正 | `PROCESS.md`（§1 役割 / §3 後退 / §5 判定 / §6 ゲート / §9 ハーネス非依存 / §10 往復削減） |
| 入口ファイルの実体 | `scripts/pointer.template.md`（→ `CLAUDE.md`）/ `scripts/pointer.executor.template.md`（→ `AGENTS.md`） |
| Pipeline | `pipeline/README.md` / `pipeline/preset.mjs` / `pipeline/presets/` / `.claude/workflows/pipeline-workflow.js` / `pipeline/references/claude-workflow-port.md` |
| ターン上限 | `.codex/hooks/README.md` / `.codex/hooks/subagent-turn-cap.ps1` / `.opencode/plugin/subagent-turn-cap.js` |
| プラグイン運用 | `scripts/README.md`「開発プラグイン」、vault `AI/Decisions/2026-07-29_plugin-ops.md` |
| 未マージ改善 | `git show f6c3091 -- scripts/pointer.executor.template.md` |
| テスト | `node --test pipeline/test/preset.test.mjs pipeline/test/workflow.test.mjs` |

---

# 追記 — 2026-09-22 セッション終了時点の現在地（次セッションはここから）

## 状態

| 項目 | 値 |
|---|---|
| main HEAD | e10fa6c（作業ツリーはクリーン、push 未実施） |
| VERSION / タグ | v3.0.3。戻り先は v2.5（書き直し前）。v3.0 → v3.0.1 → v3.0.2 → v3.0.3 は同日の書き直しと退行修正。`archive/v2.3-worktree-f6c3091` は旧 worktree の保存 |
| テスト | `node --test pipeline/test/preset.test.mjs pipeline/test/workflow.test.mjs pipeline/test/refs.test.mjs` → 22/22 |
| スキル | `design-review`（repo `.claude/skills/`、複製 `~/.claude/skills/` と `~/.codex/skills/`）。Codex 高能力で Claude 高能力と同等を確認。低能力モデルは実用外 |
| レビュー記録 | docs/DESIGN_REVIEW_2026-09-22.md（第 1〜6 回）、docs/DESIGN_REVIEW_2026-09-22_v3.0.2.md（Codex 実行） |
| 下準備の観測 | docs/TEMPLATE_LEARNINGS.md 末尾 2 節、.codex/hooks/README.md、scripts/README.md の注記 1 件。証拠の原本は `C:\Dev\scratch\`（repo 外） |

## 今日やったこと（要約）

1. v2.5 で未リリース分を凍結 → v3.0 で 1 パス書き直し（各規約は 1 箇所、数値は PROCESS §7、実装が正本）→ 退行確認 4 回で v3.0.1〜v3.0.3
2. design-review スキルを作成・検証（正本の決め方は「記録された変更意図 > 実装 > 最初に読む文書」、引用の再読、前回記録との照合）
3. オーナーが 3 ハーネスで下準備の試験を実施。結果は観測として記録し、**規約本文には反映していない**（本設計待ち）

## 未着手・本設計で決めること

- **本設計の範囲は未確定**（オーナーに確認中）。候補: 3 ハーネスでの役割・モデル・上限の割り当てを計測値から決める
- 判断材料（docs/TEMPLATE_LEARNINGS.md 参照）: Codex Windows ネイティブで委譲完走／luna-low は捏造率 18.2% で不採用線／haiku 4.5%・sonnet 0%／DeepSeek V4 flash・pro 0%（行番号ずれあり）／OpenCode の子セッションは独自 sessionID
- 決める項目: WSL2 制約の解除（2026-09-23 解除済み。scripts/README 適用条件表）、各ハーネスの Eval モデルと effort、判定線（捏造率 10%・再現率 60%）と出題難度、OpenCode を Eval ハーネスに採用するか、上限が実効でないハーネスの差戻し回数

## 運用作業（本設計と独立に進められる）

- Codex: 対話セッションで `.codex/hooks.json` を信頼登録①し、発火確認。②で判別子を確定（2026-09-23 完了）
- OpenCode: plugin を `~/.config/opencode/plugin/` へ移し、sessionID 単位のカウントに変更。`~/.config/opencode/opencode.jsonc` は 4 行の元の状態に戻す（2026-09-22 完了）
- scripts/README の Codex 節に Windows の落とし穴 2 件（cwd 未作成で失敗、長いコマンド行は os error 206）を注記（未）
- 未対応の設計レビュー指摘: 第 4 回 4-09 / 4-15 / 4-17（いずれも手間×稀）
- push: `git push --follow-tags`（2026-09-23 完了）

# 追記 — 2026-09-23 セッション終了時点（次セッションは v4 の要件定義から）

## 状態

| 項目 | 値 |
|---|---|
| main HEAD | a79fc42（クリーン、origin と一致） |
| VERSION / タグ | v3.0.3 のまま。未リリース分は CHANGELOG「未リリース — 2026-09-22」に 5 塊（Eval 規約 2 件、P1/P3/P4 固定、Codex hook 稼働、WSL2 解除、Claude ゲート） |
| テスト | 22/22 |
| ハーネス | scripts/README「ハーネスの SDD 適用条件」表: Claude Code / Codex（Windows ネイティブ）/ OpenCode の 3 つとも ①〜④ 成立、SDD 適用可 |
| reviewer | PROCESS §7「reviewer 採用線」。通過: sonnet、gpt-5.6-sol low、DeepSeek V4 flash/pro。不採用: gpt-5.6-luna low。プリセットの Codex evaluate は gpt-5.6-sol/low に変更済み |
| 証拠（repo 外） | `C:\Dev\scratch\`（sdd-smoke*、review-mutation*、codex-hook-20260923）。手順プロンプト P1〜P10 は `C:\Dev\scratch\prompts-20260922\` |

## 本設計（v4）の go 判定

go。根拠は 3 つ: 運用モデル（Sol-low）が reviewer 線を通過、3 ハーネスで superpowers の SDD が 1 周閉じた、ターン上限が 3 基盤で数えられる。
残件（Codex hook の block 実発動未観測、matcher の Write|Edit|Shell 未検証、reviewer 試験の第 2 世代出題なし）は v4 の設計を変えないので後回し。

## 次セッションの計画

1. 起動: `cd C:\Dev\GitHub\project_template` → `claude --add-dir ..\vault`（ROLE_BINDING を読むため）
2. 貼るもの: `C:\Dev\scratch\prompts-20260922\P10_claude_v4-requirements.md` の本文
3. 到達点: spec（docs/superpowers/specs/）に 0 第一スライスの範囲・A 境界表・B 退役リスト・C plan 雛形への写し・D 置き場・E 版と戻り先・F 保証の範囲。design-review で自己点検。規約本文は触らない
4. その次: writing-plans で実装計画 → 実装 → v4.0（戻り先 v3.0.3）
5. 入力の追加（2026-09-23）: 引継ぎ文書の原本は `docs/handover_project_template_v3.md`（同梱の会話ログは `docs/handover_v3_conversation_log.md`）。原本と現物の差分・三者比較・推奨構成・衝突点は `docs/DESIGN_PROPOSAL_v4_2026-09-23.md`
6. 未決のまま持ち越す問い: **v4 の第一スライスの範囲**（一括置換 / pipeline/ 退役だけ先行 / 追加のみ）。オーナーの指示で、この決定は要件定義セッションの brainstorming で行う。P10 の「決めること 0」に候補 3 つを置いた

# 追記 — 2026-09-23（v4 要件定義 session 終了。次 session は writing-plans で実装計画）
1. spec: `docs/superpowers/specs/2026-09-23-v4-superpowers-backbone-design.md`（0・A〜F と決定 8 件。第一スライス = 一括置換）。自己点検は `docs/DESIGN_REVIEW_2026-09-23_v4-spec.md`（10 件、spec に反映済み）。**spec はオーナー承認済み（2026-09-23）。次 session はそのまま writing-plans に入る**
2. 起動: `claude --add-dir ..\vault`。spec を読み、superpowers:writing-plans で `docs/superpowers/plans/` に実装計画を書く（template 自身の文書なので repo の docs/ に置く）
3. plan の順序: 最初に spec G 節の保存（v3.0.3・v3.0.4 のどちらにも戻れるように。v3.0.4 のタグ、`archive/`、vault のタグ）、次に削除 → 追加、v4.0 のタグの前に復元訓練。ROLE_BINDING の改訂（B 表の行、ADR）は vault への書き込みなので controller の task として分ける。撤退条件の値は PROCESS §7 に置き、ERP のピン上げ前に確定させる
4. 最初に確かめること: Claude Code で定義済み agent を使わずモデル引数だけで委譲できるか（spec F 表）。OpenCode の superpowers は 6.3.0 を指しているので 6.4.1 に揃える
5. 規約本文（PROCESS・pointer・AGENTS.md・pipeline/）と ROLE_BINDING は、この session では未変更

# 追記 — 2026-09-23（v4.0 リリース。次 session は ERP での撤退条件の試行）

1. v4.0: 工程は superpowers 6.4.1、template は判定と階層（DECISIONS STD-K）。plan: docs/superpowers/plans/2026-09-23-v4-superpowers-backbone.md、SDD の記録: 同 `.ledger.md`、spec の改訂は spec 末尾「改訂（2026-09-23）」
2. 戻り先: v3.0.3・v3.0.4（archive/README.md、復元訓練 docs/RESTORE_DRILL_2026-09-23.md）。vault タグ template-v3.0.3 / v3.0.4 / v4.0
3. v3 系と v4 系は並存: vault ROLE_BINDING は §1〜§7 が v3 系、§8 が v4 系（既定は claude-opus-5-5）。この PC の Pipeline 一式（pw_*・pipeline-workflow スキル）は v3 系のために残した
4. reviewer 採用線（ROLE_BINDING §8.3）: sonnet・opus 通過、fable 不採用、Codex は sol / low・sol / high（共通規則で再採点）・astra / medium・astra / high 通過、DeepSeek v4 flash・pro 通過。記録 docs/TEMPLATE_LEARNINGS.md 2026-09-23（続3）
5. 本書 §7 の #9（プリセットの verified 欄）と #15（旧 pipeline の警告）は対象が退役したので不要
6. マシン移行（Task 14）の観測: Claude Code の superpowers は user スコープの 6.4.1 だけ（`claude plugin list`。project スコープの 6.3.0 を外した際に user の有効化が消え、戻した。docs/TEMPLATE_LEARNINGS.md 2026-09-23（続4））。OpenCode は 6.4.1 の SDD を読む（`opencode run` で確認）
7. design-review（docs/DESIGN_REVIEW_2026-09-23_v4.md）: 17 件、16 件修正、R-12（OpenCode の agent 定義と ROLE_BINDING の同期の機械化）は見送り
8. 次: ERP の既存 task 1 件を v4 の plan → SDD で回し、PROCESS §7「撤退条件（v4）」を測る。ERP のピンはその後
9. 残件: vault の AI/Prompts/BOOTSTRAP.md は v3 の起票手順のまま（v4 の範囲外）。最後の v3 系プロジェクトが無くなったら ROLE_BINDING の §2 `executors`・§3・§4 とこの PC の Pipeline 一式を消す（ADR）。Codex hook の block 実発動、reviewer 試験の第 2 世代出題（複数欠陥・実務サイズ）。audit-binding が出した既存の 17 件（OpenCode 設定の旧 fast の割り当て、MASTER に ROLE_BINDING 参照の無いプロジェクト等）

# 追記 — 2026-09-24（v4.0 リリース後、ERP 試行 1 件目まで。次 session はここから）

## 状態

| 項目 | 値 |
|---|---|
| template | main 763f12a（origin と一致）。VERSION v4.0、タグ v3.0.3 / v3.0.4 / v4.0 は push 済み。検査 `node --test "scripts/test/*.test.mjs"` 19/19 |
| vault | ROLE_BINDING に §8（v4 系）追記・既定 claude-opus-5-5（f387773）、ADR `AI/Decisions/2026-09-23_v4-sdd-model-selection.md`。タグ template-v3.0.3 / v3.0.4 / v4.0 は push 済み |
| この PC | superpowers 6.4.1（Claude は user スコープだけ、Codex・OpenCode も 6.4.1）。v3 用の Pipeline 一式（pw_*・pipeline-workflow スキル）は残してある |
| ERP 試行 | 1 件目（th4b digest の改行修正、L1）・2 件目（th4b judge を verify.sh に接続、L0・L1）とも完走・breaker なし（docs/TEMPLATE_LEARNINGS.md 2026-09-24・同（続））。ERP の文書は v3 のまま |

## 次にやること

0. **2026-09-25 更新: 試行 3 件が完了し、オーナー判定で v4 継続を確定。** PROCESS §7「撤退条件（v4）」は倍率をやめ、「①完走できない ②breaker 到達 ③承認後の介入 3 回以上 のどれかが 2 plan 続いたら戻しを検討」にした（docs/TEMPLATE_LEARNINGS.md 2026-09-25、CHANGELOG「未リリース — 2026-09-25」）。
   **次は ERP の本移行**: 起動プロンプトは `C:\Dev\scratch\prompts-20260922\P14_claude_erp-migrate-v4.md`（ERP を `claude --add-dir ..\vault --add-dir ..\project_template` で起動し、`---` より下を貼る。S0〜S5、1 セッション 1 段階、毎回同じ本文）。
   段階ごとの結果は同フォルダの `P14.result.md` に追記される。template のセッションはそれを読んで MIGRATE_v4 を直し、S5 まで済んだら design-review を通して active にする。下の 1・2 は済み
1. （済み）ERP の普段の作業を v4 の手順で回して試行 3 件目とする。起動用プロンプトは `C:\Dev\scratch\prompts-20260922\P13_claude_erp-v4-trial-2and3.md`（ERP のいつものセッションに `---` より下を貼り、1 行目の「2 件目」を「3 件目」に替える）。結果は同フォルダの `P13.result-trial3.md`。
   **2 件目は 2026-09-24 に完走・breaker なし（29 分、介入 0。docs/TEMPLATE_LEARNINGS.md 2026-09-24（続））**
2. 3 件たまったら template 側で判定: 所要時間（plan 承認 → merge できる状態）の倍率を ERP 台帳の「経過」と比べて決め、PROCESS §7「撤退条件（v4）」を確定。その後 ERP を v4 に切り替える（PROCESS 844 行・進行中の契約の扱いを仕分ける大きな作業。1〜2 session）
3. 使う場面が来たら 1 回目を試行として記録: L2（M+A）、G2 前の executing-plans、Codex・OpenCode での実プロジェクトの SDD
4. 既存プロジェクトの移行手順は docs/MIGRATE_v4.md（下書き、2026-09-24）。§7 確定後に ERP で最初に使い、直してから active にする。active にする前に design-review を通す

## 残件

- ~~ERP の `.claude/worktrees/v4-trial-th4b-rules-digest`（空・使用中で消せない）: 試行のセッションをアーカイブかアプリ再起動の後に `rmdir`~~ → 2026-09-24 削除済み（PowerShell では `C:\Dev\...` の書き方で。`/c/Dev/...` は `C:\c\Dev\...` と読まれて「存在しない」になる）
- design-review R-12（OpenCode の agent 定義と ROLE_BINDING §8.2 の同期の機械化）見送り中
- audit-binding の既存 17 件（OpenCode 設定の旧 fast の割り当て、MASTER に ROLE_BINDING 参照の無いプロジェクト等）は未対応
- 最後の v3 系プロジェクトが無くなったら ROLE_BINDING の §2 `executors`・§3・§4 とこの PC の Pipeline 一式を消す（ADR）
- ~~vault の AI/Prompts/BOOTSTRAP.md は v3 の起票手順のまま~~ → 2026-09-27 に v4 対応へ改訂（v4.0。レビュー docs/DESIGN_REVIEW_2026-09-27_bootstrap.md）
- Codex hook の block 実発動は未観測、reviewer 試験の第 2 世代出題（複数欠陥・実務サイズ）は未実施

# 追記 — 2026-09-25（promote-review を追加。次 session はここから）

## 状態

| 項目 | 値 |
|---|---|
| template | main（promote-review 一式。検査 21/21）。未 push の commit あり |
| vault | 台帳 `AI/Lessons/_PROMOTION_LEDGER.md` 新設、`AGENTS.md`・MOC を promote-review に向けた（6199c9c）。未 push の commit あり |
| この PC | `~/.claude/skills/promote-review/`・`~/.codex/skills/promote-review/` に写した（原本と一致） |
| ERP の v4 移行 | 別セッションで S3 まで進行中（vault 06c84e2） |

## 次にやること

1. **初回の本番の上流レビューはオーナーが呼ぶ。** template で `claude --add-dir ..\vault` を起動し「上流レビュー」。基準が無いので、共有候補 Yes の節と implementation-plan-feedback の採用候補から入る。試験の clone（`C:\Dev\scratch\promote-review-rr\green`）での 1 回目は、採用 5（template 1・Lessons 4）の見込みだった（docs/superpowers/plans/2026-09-25-promote-review.baseline.md）。所要時間・判断の内訳・再読で外した件数を docs/TEMPLATE_LEARNINGS.md に記録する（spec §8 の 3）
2. ERP の移行（P14）の結果を読み、docs/MIGRATE_v4.md を直して active にする（design-review を通す）
3. 次の spec: 下ろす経路と設計文書のずれ（promote-review spec §10）。ERP の移行の結果の後
4. MIGRATE_v4・v4 試行の反映候補（Global Constraints の渡し方、承認前の dry-run ほか）は、上流レビューの (c) にも出る。どちらで決めても、決めたら台帳か TEMPLATE_LEARNINGS に残す
5. 上流レビュー 2026-09-26#1（採用・template・未反映）: PROCESS §5.3 に「新しく足す検査は、壊した写しで狙った理由の赤を 1 回確かめる。照合は件数も出す」1 行。design-review を通す次の改訂で。反映したら台帳に同じ ID で「反映」の行（docs/TEMPLATE_LEARNINGS.md の同じ ID の節）
6. 上流レビュー 2026-09-26#5（採用・template・未反映）: PROCESS §2.2 に「Global Constraints は task-brief と別のファイルにして dispatch のたびに渡す」1 行。4 の Global Constraints の件はこれで決まった。反映したら台帳に同じ ID で「反映」の行

## 残件（観測）

- vault の MOC「意思決定の索引（Decisions）」が「まだありません」のまま（`AI/Decisions/` に ADR 7 本）
- G4 の掃き出しは promote-review を通らずに `AI/Lessons` 等へ書く（G4 はオーナーのゲート。二重提案は promote-review の除外で防ぐ）


# 追記 — 2026-09-27（MIGRATE_v4 を active に。次 session はここから）

## 状態

| 項目 | 値 |
|---|---|
| template | main に MIGRATE_v4 改訂の commit（未 push）。検査 `node --test "scripts/test/*.test.mjs"` 21/21 |
| MIGRATE_v4 | `status: active`。ERP の直し案 38 件の採否は docs/MIGRATE_v4_FEEDBACK_2026-09-27.md（36 件採用・一部採用含む、2 件は TEMPLATE_LEARNINGS へ）。design-review は docs/DESIGN_REVIEW_2026-09-27_migrate-v4.md（8 件修正） |
| 配布物の変更 | pointer の末尾に固有の道しるべの空の欄（`<!-- local:start/end -->`）、MASTER 雛形の文書一覧に `specs/` |
| ERP | 移行は S5 で完了（vault MASTER §4「v4 移行」）。ERP の push はオーナー確認待ち（ERP 側のセッションの仕事） |

## 次にやること

1. ~~上流レビュー 2026-09-26#5（Global Constraints は task-brief と別に渡す）を PROCESS §2.2 に反映する。MIGRATE S3 の 1 がこれに依っている（DESIGN_REVIEW_2026-09-27 R-01）。反映したら vault の台帳に「反映」の行~~ → 2026-09-27 反映済み（0878976。レビュー docs/DESIGN_REVIEW_2026-09-27_reflect-promote.md、台帳に「反映」の行）
2. ~~上流レビュー 2026-09-26#1（PROCESS §5.3）も同じ改訂で~~ → 2026-09-27 反映済み（0878976。レビュー docs/DESIGN_REVIEW_2026-09-27_reflect-promote.md、台帳に「反映」の行）
3. TEMPLATE_LEARNINGS 2026-09-27 の反映候補（dry-run の置き場所・印字だけで緑になる分岐・SDD の人の中断）は上流レビューの (c) で判断する
4. 2 件目の移行があれば、S5 の戻し方（工程の層だけ）を vault で初めて実走する。結果を TEMPLATE_LEARNINGS に
5. ~~上流レビュー 2026-09-26#14（採用・template・未反映）: PROCESS §2.2 の plan の自己点検に「承認前に dry-run したか」1 項目。1・2 と同じ改訂で、3 の dry-run の置き場所（2026-09-27 候補 1）と合わせて扱う。反映したら台帳に同じ ID で「反映」の行（docs/TEMPLATE_LEARNINGS.md の同じ ID の節）~~ → 2026-09-27 反映済み（0878976。レビュー docs/DESIGN_REVIEW_2026-09-27_reflect-promote.md、台帳に「反映」の行）

# 追記 — 2026-09-27（v4.1 リリース。次 session はここから）

1. v4.1 = v4.0 の後の未リリース分（promote-review、MIGRATE_v4 active、PROCESS §2.2・§5.3 の上流レビュー #1・#5・#14 と dry-run の置き場所、pointer の固有の欄、MASTER の `specs/`、§7 撤退条件の確定）。戻り先は v4.0。vault タグ template-v4.1（ROLE_BINDING・BOOTSTRAP v4.0・上流レビューの台帳と対）
2. 上の「2026-09-27（MIGRATE_v4 を active に）」の状態表の「未 push」は古い。template・vault とも push 済み（2026-09-27）
3. 次: 「下ろす経路と設計文書のずれ」の spec（docs/superpowers/specs/2026-09-25-promote-review-design.md §10）。v4.0 → v4.1 の差分を既存プロジェクトへ当てる手順と、ずれの定点観測。brainstorming から。注意: template の文書の frontmatter は v4.0 のままで、`new-project.ps1` だけが VERSION（v4.1）を刻む。MIGRATE_v4 で移したプロジェクトの版の記録は v4.0 になる。版をどう記録するかも spec で決める
4. 待ち・観測: TEMPLATE_LEARNINGS 2026-09-27 の候補 2〜5（次の上流レビュー）、vault での戻し方の実走（2 件目の移行）

## 次にやること（上流レビュー 2026-09-28 で採用・template・未反映）

5. ~~2026-09-28#1: PROCESS §5.3 に「緑は通った経路だけ。照合を飛ばす分岐は緑にしない。報告は通った／通らなかった経路を分ける」1 行（docs/TEMPLATE_LEARNINGS.md の同じ ID の節）~~ → 2026-09-28 反映済み（レビュー docs/DESIGN_REVIEW_2026-09-28_reflect-promote-3.md、台帳に「反映」の行）
6. ~~2026-09-26#16: pointer の継続セッションの行に「最初に `git status`（コード repo と vault）と MASTER の食い違いを見る」、締めに「実 DB・外部に書いたらその場で記録」~~ → 2026-09-28 反映済み（レビュー docs/DESIGN_REVIEW_2026-09-28_reflect-promote-3.md、台帳に「反映」の行）
7. ~~2026-09-28#3: PROCESS §5.3 に「期待値は検査する道具と独立に、仕様・原本の定義から別の計算で作る」1 行~~ → 2026-09-28 反映済み（レビュー docs/DESIGN_REVIEW_2026-09-28_reflect-promote-3.md、台帳に「反映」の行）
   5〜7 は同じ改訂で、design-review を通す。反映したら vault の台帳に同じ ID で「反映」の行。4 の候補のうち 2（印字だけで緑）はこの 5 で決まった。3〜5 は候補のまま

# 追記 — 2026-09-28（v4.2 リリース。次 session はここから）

1. v4.2 = APPLY_RELEASE（draft）・drift・当て札（v4.1 は遡って 7 項目、v4.2 は上流レビュー 3 回目の 3 項目）。戻り先は v4.1。vault タグ template-v4.2（TEMPLATE_DRIFT の初回と対）。
   plan と ledger は docs/superpowers/plans/2026-09-28-apply-release*.md、design-review は docs/DESIGN_REVIEW_2026-09-28_apply-release.md（12 件反映）
2. 次: ERP に v4.1 を当てる（APPLY_RELEASE の最初の本番）。ERP のコード repo で新しいセッションを開き、「`C:\Dev\GitHub\project_template\docs\APPLY_RELEASE.md` に従い、このプロジェクトに v4.1 を当てよ」。
   受入は spec §5（7 行が件数で判定できる・帰属しない行が 0・verify.sh が同じ）。見込みは 採る v4.1-1〜4・既に在る v4.1-5〜7（最終レビューが ERP の現物で確認）。
   直し案は FEEDBACK の文書で 1 件ずつ採否を決め、APPLY_RELEASE を active にする。v4.2 はその後の別セッションで
3. 観測表: vault `AI/Context/TEMPLATE_DRIFT.md`（2026-09-28、vault `a3b3172`、template `9f2582b`）。⚠ 3 件（proj-A・proj-gantt_pm・proj-xbar-r-excel）。
   ERP は実測 v4.0（315）・最新版との差 334・届いていない v4.1-1〜7 と v4.2-1〜3。版を出すたびに CHANGELOG 冒頭の手順で回す
4. drift は vault の HEAD だけを読む。未追跡のプロジェクト（2026-09-28 の時点で proj-notion-pm-tool・sfa-mono-repo）は commit されるまで表に出ない
5. オーナー判断（PROCESS を変えない版を出す前に）: spec §4 の「同点なら新しいタグ」は、PROCESS が前の版と同じ版を出すと、前の版で作ったプロジェクトに ⚠ を付け、
   新しい版の pointer・MASTER の当て札を届いていない項目から落とす（最終レビューの Important 1。今の同点は v3.0.1 と v3.0.2 だけ）。APPLY_RELEASE は `=` で止めてオーナーに聞く（R-05）
6. TEMPLATE_LEARNINGS に書く候補（次の上流レビューで）:
   ① plan の dry-run で、抜いた Run 行をスクリプトファイル経由で回すと、隔離の検査が直接の形（`node -e` に引数を渡す形）を拒むことを拾えない。実装では 4 task とも一時ファイルに回り道した。Run 行はそのままの形で回す
   ② ツールの入力で、バックスラッシュ u の 4 桁のエスケープが文字そのものに化ける。BOM の正規表現と試験の入力が同じ見えない文字になった（Task 1・3）。書いた後に char code で数える

# 追記 — 2026-10-04（ERP に v4.1 を当て、APPLY_RELEASE を active に。次 session はここから）

1. ERP に v4.1 を当てた（APPLY_RELEASE の最初の本番）。採る v4.1-1〜4・既に在る v4.1-5〜7・採らない なし（vault ADR-084、vault `74e88f3`、コード `41b9d95`）。
   受入（spec §5）は 3 つとも満たした: 7 行が件数で判定でき、帰属しない行 0（PROCESS 315→313・入口 7→8。見込みどおり）、verify.sh は前後とも 13/13 PASS。drift の ERP の行は当てた版 v4.1・食い違いなし
2. 直し案 7 件（F-1〜F-7）は全部採った（docs/APPLY_RELEASE_FEEDBACK_2026-10-04.md）。design-review 4 件（docs/DESIGN_REVIEW_2026-10-04_apply-release-feedback.md）も修正し、APPLY_RELEASE を `status: active` にした。CHANGELOG は「未リリース — 2026-10-04」
3. 次: ERP に v4.2 を当てる。ERP のコード repo で新しいセッションを開き、「`C:\Dev\GitHub\project_template\docs\APPLY_RELEASE.md` に従い、このプロジェクトに v4.2 を当てよ」。
   今の版は v4.1（drift の当てた版）。届いていない項目は v4.2-1〜3。v4.2-3 は入口（pointer）と締めの手順に触る
4. push は未（オーナー確認待ち）: template（この記録の commit）、vault（ERP の `74e88f3` ほか）、コード repo（`41b9d95` を含む 4 本）
5. TEMPLATE_LEARNINGS に書く候補（次の上流レビューで）: git-bash の `grep -c $'\r'` は CRLF のファイルでも 0 を返した。改行は node か `git ls-files --eol` で数える。
   あわせて 2026-09-28 の 6② は再現した（Write ツールで 4 桁の `u` のエスケープが文字に化ける。APPLY_RELEASE は本書から抜く形に直した）

# 追記 — 2026-10-13（v4.3 リリース・ERP に当てた。次 session はここから）

1. v4.3 = MASTER の §4「現在地」と §6「未解決事項」が膨らみ続ける原因を雛形の規約から除いた版（外部評価への回答から。CHANGELOG `## v4.3`）。
   plan と ledger は docs/superpowers/plans/2026-10-13-v4.3-master-slim*.md、design-review は docs/DESIGN_REVIEW_2026-10-13_v4.3.md（20 件。採否は同ファイル末尾）。
   戻り先は v4.2、または未リリースの APPLY_RELEASE active を含む `pre-v4.3`（4a3bd6f）。vault タグ `template-v4.3`（TEMPLATE_DRIFT v4.3 と対）
2. ERP に v4.3 を当てた（vault ADR-086・`1fc27e4`、コード `4ebc6a9`）。§4 は 2,746 字、旧 §4 は `MASTER_archive.md`。v4.3-8（引き継ぎファイルは読んだら削除）は ERP では採らない:
   ERP の `NEXT_SESSION*.md` は PROCESS §13.4・§13.6・§13.8（ADR-083）の「並行の約束」の置き場なので消していない。
   戻り点のタグ: vault `proj-erp_mono_repo-pre-v4.3`・コード `pre-v4.3`
3. オーナー判断待ち: ① ERP の並行の約束を PROCESS §13 へ移して NEXT_SESSION を使い捨てにするか（v4.3-8 を後から採るか） ② ERP §6 の棚卸し（102 件、上限 20） ③ ERP §6-89（旧 §4・NEXT_SESSION から拾った未回答の問い A1〜A9）
4. fs は一時停止（オーナー指示 2026-10-13。再開はオーナーが言う）。vault・コード repo には何も書いていない（タグ `proj-fs_mono_repo-pre-v4.3`・コード `pre-v4.3` だけ）。
   fs は v2.3 なので APPLY_RELEASE の対象外。再開したら plan の F（手で入れる）で、§4 の下書きを作り直してから。fs の NEXT_SESSION が ERP と同じく規則の置き場でないかを先に確かめる
5. gantt と sfa は後で（オーナー指示）。sfa は drift の食い違い ⚠（書いてある版 v4.1・実測 v4.2）を先に解く（APPLY_RELEASE §0.3）。
   gantt は §6 が 19 件と出るが、86 項目が §7「用語」の下にあり drift は数えない（v4.3-1 で §7 を外すと §6 に戻る）。どちらも APPLY_RELEASE で当て、MASTER から行を外すときは §2.2 の `kept` で欠け 0 を確かめる
6. 見送った所見（ledger の deferred）: drift の §4・§6 の節の境界の崩れ（コードブロック内の `## ` など）、ERP の v4 試行の _LEDGER の行が task 行の形でない、test が §7 の暫定値を直書き、drift で「§6 が最後の節でない」を見ない
7. push は未（オーナー確認待ち）: template（main と タグ `pre-v4.3`・`v4.3`）、vault（ERP と TEMPLATE_DRIFT の commit、タグ `template-v4.3`・`proj-erp_mono_repo-pre-v4.3`・`proj-fs_mono_repo-pre-v4.3`）、ERP のコード repo（`4ebc6a9`・タグ `pre-v4.3`）、fs のコード repo（タグ `pre-v4.3` だけ）
8. （2026-10-13 続き）3 の判断が出た: ① 案 B（並行の約束を ERP の PROCESS §13.9 へ移し、NEXT_SESSION を使い捨てに。v4.3-8 を採った）② §6.1 の表から閉じた 4・判断済み 10 を archive へ（32→18 行）③ §6-89 は保留。
   vault ADR-087（`a239b0e`）、コード `28b8e16`。§6.2 に §6.1 の表に無い本文 13 件（§6-1・12・28・37・40・41・48・73〜78）が残る（棚卸しの対象外だった。オーナー確認待ち）。push は未
9. （2026-10-13 続き）sfa に v4.3 を当てた（vault ADR-014・`8ee0f3a`、コード `master` `5b3ceea`・`interim` `388ccf8`）。当てる前に PROCESS の版の記録を v4.1→v4.2 に直した（`2f0602e`、中身は v4.2 と一致）。
   §4 は 18,252 → 2,727 字、§6 は 23 → 15 件（閉じた印のある A・B1〜B8・C10 を archive へ）。NEXT_SESSION の 2 本は全文を archive に写して削除し、再開は §4 の表の V1・β の行から（オーナー判断、ERP と同じ）。
   入口は `master` と `interim` の両方（オーナー判断）。`interim` は β の本番ブランチなので、push すると β の本番に入る。戻り点のタグ: vault `sfa-mono-repo-pre-v4.3`、コード `pre-v4.3`・`pre-v4.3-interim`。push は未

# 追記 — 2026-10-14（v4.4 リリース。次 session はここから）

1. v4.4 = 止まる・聞くを基準で決め（安全・品質が先。時間と回数は理由にしない）、基準に当たらない止まりだけを外し、4 段（実装計画・Eval 方法・実装・Eval）で並列にできる所を並列にした版（CHANGELOG `## v4.4`）。
   spec は docs/superpowers/specs/2026-10-13-run-length-design.md（v5）、plan と ledger は docs/superpowers/plans/2026-10-13-v4.4-run-length*.md、design-review は docs/DESIGN_REVIEW_2026-10-13_v4.4-spec.md・docs/DESIGN_REVIEW_2026-10-13_v4.4.md（R1〜R3）。
   戻り先は v4.3、または `pre-v4.4`（78c7792）。復元訓練（R5）は新しい clone で pre-v4.4 の全検査 41/41。vault タグ `template-v4.4`（TEMPLATE_DRIFT v4.4 と対、vault `0a1164f`）
2. 段 ⑤（並列 dispatch）の観測の記録（scripts/README の適用条件表が指す）: Claude Code は 2026-10-14 に成立。実装の並列は v4.4 の Task 3〜5 を作業ツリーを分けて同時に 3 本（崩れ 0）。
   数え方は、差し替えた hook の下で子 3 本（R1 の最終レビューと design-review A・B）を同時に走らせ、子ごとの `s-<session>-<agent_id>` ができ、共有の `s-<session>` への書き込み 0、`anomaly.log` 無し。
   hook の重さは新旧を交互に 20 回ずつで 1.03 倍（旧 514 ms・新 531 ms、子のファイル 60 個）。この PC の `~/.claude/hooks/subagent-turn-cap.sh` は差し替え済み。Codex・OpenCode は未観測（実装の並列は順に回す）
3. R2（コンセプトの確認）でオーナーが推奨の扱いを足した: 推奨の出し方（現場の事実に依る推奨は確かめたかを書き、確かめていない事実は問いにする／意図で決まる問いは仮の推奨）、推奨の外れの記録（型 A 記録・B 事実・C 構造・D 意図・E 範囲）、覆ったものの直し方。PROCESS §11.2・§11.5・§7
4. R3（最終チェック）は所見 31 件と parked 10 件を 1 回で直し、残った Important 2 件はオーナーの指示で 2 回目の直しを 1 回だけ入れた。残りの Minor 6 件は CHANGELOG の v4.4 の「既知の課題（v4.4.1 で直す）」
5. 次（template の外・オーナー判断）:
   ① 週次ルーチン「週次: 独走と停止の集約」（Claude Desktop の scheduled task、毎週月曜 8:45 Asia/Bangkok、Opus）のプロンプトを v4.4 に直す。集める行を `plans/_RUNS.md` の Run・Asked・Unasked・Chain と ledger の Delegated・Parallel・Oracle にし、
      推奨の外れの型の集計（型はオーナーの原文から読み直す。controller の型と違えば両方を残し、数えるのは集約の型。件数の線は PROCESS §7）を足し、v1 の手順 5「推奨採用率 90% 以上なら移す候補」を外す（spec §2.5・§2.8）。CLI からは直せないので Desktop で
      → 2026-10-14 に直した（プロンプトは `C:\Dev\scratch\prompts-20261014\routine-weekly-run-length_v4.4.md`。文脈なしの子のレビュー 2 回〔29 件・21 件〕を反映。オーナーが Desktop で貼り替え、初回を手動で回した: vault `5261ac7`）。初回の後に 1 句直した（commit が詰まっている plan の添え書きを「載せ直し、またはスクリプトで当てた」に）。この直しの Desktop への貼り替えはオーナー
      → 訂正（2026-10-15）: 「オーナーが Desktop で貼り替え」は誤り。scheduled task は v1 のままで、初回 `5261ac7`（10-14 15:41）は scheduled task の外で手動で回したもの。貼り替えは 2026-10-15（追記 — 2026-10-15 の 7）
   ② ~~promote-review の PC の写しの差し替え（plan の Z2）~~ → 2026-10-14 にオーナーの承認で差し替えた（`~/.claude`・`~/.codex` とも v4.4 と同じ。前の版はタグ `pre-v4.4` の `.claude/skills/promote-review/SKILL.md`）
   ③ 既存プロジェクトへの当て方: APPLY_RELEASE で、v4.4-1〜9・12 を 1 組、v4.4-10・11 も一緒に。今の版は ERP・sfa が v4.3、gantt が v4.2（drift）。fs は一時停止
   ④ Codex・OpenCode の段 ⑤ の観測／同じ子の同時のツール呼び出しで `a-` の数が減る件（v4.4 より前からの課題。別タスクに切り出した）
   ⑤ 効果の判定（spec §4）: v4.4 を当てたプロジェクトの次の 5 plan で、品質 → 基準の順守 → 独走の順に見る
6. 作業ツリー `.claude/worktrees/v4.4` とブランチ `v4.4` は 2026-10-14 に片付けた（オーナーの指示。main に merge 済み。ledger は 1 の保存先、R3 の所見は design-review の記録の付録に写した）
7. push: template は 2026-10-14 に push 済み（オーナー判断「template だけ」。main とタグ `pre-v4.3`・`v4.3`・`pre-v4.4`・`v4.4`。ブランチ `v4.4` は push しない）。vault も 2026-10-14 にオーナーの指示で push した（main と、タグ `template-v4.2`〜`template-v4.4`・ERP／fs／sfa の `*-pre-v4.3`。記録に無いタグ `checkpoint/gantt_pm-format-v2-2026-08-15`・`proj-skills-drive-classifier-pre-v4` は残した）
8. hook のセッション合計（PROCESS §7 の 1,500）に実際に達した例: gantt の `2026-10-13-unit-slots`（v4.2。SDD の plan 3 本を 1 つの controller セッションで同時に回した）で、子が報告なしで止まり、オーナーが計数を 0 に戻した（vault の ledger L80、10-13 18:42。週次の初回の記録 `5261ac7` が拾った）。
   v4.4 の R3 で §7 に書いた「セッション合計は 1 作業単位の前提の値で、上限で止まった件数を見て見直す」の最初の実例。v4.4 で並列が増えると起きやすくなるので、v4.4.1 で §7 の値を見直す材料にする

# 追記 — 2026-10-15（v4.4.1 リリース。次 session はここから）

1. v4.4.1 = コード repo に置くハーネスのファイル（verify 定義・Codex のターン上限 hook・OpenCode の格ごとの agent）を 1 本の一覧 `scripts/harness-files.txt` にまとめ、`new-project.ps1` と APPLY_RELEASE §2.4 がそこから写すようにした版。あわせて v4.4 の既知の課題 6 件を直した（CHANGELOG `## v4.4.1`）。
   spec は docs/superpowers/specs/2026-10-14-harness-distribution-design.md（v2）、plan と ledger は docs/superpowers/plans/2026-10-14-v4.4.1-harness-distribution*.md、design-review は docs/DESIGN_REVIEW_2026-10-14_v4.4.1-spec.md（spec）・docs/DESIGN_REVIEW_2026-10-14_v4.4.1.md（実装）。
   戻り先は v4.4、または `pre-v4.4.1`（660d1fb）。vault タグ `template-v4.4.1`（TEMPLATE_DRIFT v4.4.1 と対）
2. 段 ⑤（Claude Code）の 2 回目の観測: Task 1〜4 を作業ツリーを分けて同時に 4 本、崩れ 0（検査 5〜7）
3. 次（オーナー判断）:
   ① 各プロジェクトに v4.4 → v4.4.1 を続けて当てる（APPLY_RELEASE。1 セッション 1 版。v4.4 の組〔v4.4-1〜9・12〕を採ったプロジェクトだけが v4.4.1 の札を採る）。今の版は ERP・sfa が v4.3、gantt が v4.2、drive が v4.0（drift）。配布物は v4.4.1 のセッションの §2.4 で入る。ERP の verify.md は「残す」の見込み、gantt の Codex の hook は初版（observe-only）なので「置き換える」
   ② Codex は codex-cli 0.162.1 で ①〜④ が未観測で、SDD は不可（scripts/README「ハーネスの SDD 適用条件」）。まず 0.162.1 で ①〜④ の固定課題を回す（同「ベンダー更新への追従」）。その後、配布物の hooks.json か ps1 を足した・置き換えた repo ごとに、オーナーが ④（repo の直下で起動・フォルダと hook を信頼・子にシェルのコマンドを打たせてカウンタが増える）を確かめ、MASTER §6 の「Codex の ④ の確認: 未」を閉じる。そのとき、ps1 の改行（APPLY_RELEASE は LF で書き、new-project と autocrlf の checkout は CRLF）で信頼の表示が変わるかも見る（最終レビューが判定しなかった点）
   ③ gantt の一覧の外の写し（`.opencode/plugin/subagent-turn-cap.js`・`.codex/hooks/README.md`）を消すか
   ④ ~~週次ルーチンの貼り替え~~ → 2026-10-15 に済んだ（7）（作成者のアカウント 7d53658b で。`C:\Dev\scratch\prompts-20261014\routine-weekly-run-length_v4.4.md`）
4. 次の版へ回したもの（v4.4.1 の ledger の Ruling・deferred）:
   - APPLY_RELEASE: 分ける block を §1 に移し、「止める」が当てる前に分かるようにする（最終 M-3）
   - repo ごとの Codex の ④ の記録の置き場（最終 M-6。当面は MASTER §6 の 6-2 と ADR）
   - `.codex/hooks/README.md` の `dir %TEMP%` を pwsh の書き方に（B IB-04 の 3）
   - scripts/README の適用条件表の Codex の ①〜③ の「成立」に観測した版を書く（0.162.1 で ①〜④ を回すときに。再レビューの範囲外の所見）
   - 問いの引き継ぎが最後の Run 行だけを見る（Task 4。区切りの止まりや 2 つ目の問いが後に来ると拾えない）
   - scripts/README のターン上限 hook の節に Claude Code 用の標識が無い・START_HERE の木に `.opencode\plugin\` が無い（Task 3）
   - new-project.ps1 のテストの端（一覧が無い経路・フォルダを書いた行・節見出し「project-scope subagents」）（Task 1）
   - §2.4 の fixture が平らなパスだけ（Task 2）
   - PROCESS §7 のセッション合計（1,500）の見直し（v4.4 の追記の 8。v4.4.1 の spec §6 で範囲外にした）
5. 作業ツリー `.claude/worktrees/v4.4.1` とブランチ `v4.4.1` は 2026-10-15 に片付けた（オーナーの指示。main に merge 済み 4fbd595。ledger は 1 の保存先、R1 の 3 本の返しと fix の指示書 4 本は実装の design-review の記録〔本文と付録 1〜4〕に写した）
6. push: 2026-10-15 にオーナーの指示で template（main とタグ `pre-v4.4.1`・`v4.4.1`。ブランチ `v4.4.1` は push しない）と vault（main〔ほかのセッションの commit を含む〕とタグ `template-v4.4.1`）を push した
7. 週次ルーチン（Desktop の scheduled task「週次: 独走と停止の集約」、作成者のアカウント 7d53658b）の prompt を、2026-10-15 に v4.4 版（`routine-weekly-run-length_v4.4.md`、77 行・7,901 字・sha256 1dc90615…b5fa）に貼り替えた。オーナーがアプリで貼って保存した（CLI・API・computer use からは書き換えられない）
   - 照合（Desktop の Claude）: 本文は 1 字も違わない。差はファイルの末尾の改行 1 つだけ（入力欄が落とす。前の prompt にも無かった）。名前・スケジュール（毎週月曜 8:45 Asia/Bangkok、次回 10-19）・モデル（Opus）・権限モード auto・有効・端末・コネクタは変わらない
   - 置き換える前は v1（19 行・2,342 字）だった（上の 5 ① の訂正）
   - アプリで保存すると、画面に出ない内部の設定がアプリの雛形で作り直される: Cowork の system prompt の版、確認なしで使えるツールが 49 → 18（Bash・Read・Write・Task などが外れた。端末のシェル device_bash は残る）、auto mode 用の規則が空、ConnectGitHub と Workflow の禁止指定・認証情報のツール・出力用のフォルダが外れた。API からは書き戻せない（403）
   - 影響の見込み: 手順 5 の文脈なしの子（Task）は auto mode の判定次第になる。prompt は「サブエージェントを使えるなら」なので、使えなければ controller が型を振る（集約の型の独立性が下がる）。push しない・書くのは vault の 1 ファイルだけ、は prompt が持つ
   - 次: 10-19 の実行の後、Desktop（7d53658b）で実行の記録にツールの拒否や止まりが無かったか、手順 5 で子を使えたかを確かめる。vault に `AI: run-length weekly 2026-10-19` の commit か、未 commit・新しい行なしの報告があるかを見る

# 追記 — 2026-10-24（v4.5 リリース。次 session はここから）

1. v4.5 = 設計の式。PROCESS §6.7 に、設計を 7 つの要素（目的と使われ方／概念と語彙／戻せないもの／境界と流れ／振る舞いと判定／非機能と運用／作り方）に分けて置き場に埋める規則（要素の表・経路・変更の種類と段階・依頼の用紙・spec と plan に足すもの・決まった直後の書き戻し・サブシステム）を新設し、pointer・DECISIONS STD-K・雛形の正本（CLAUDE は要素 5 だけ）を合わせた（CHANGELOG `## v4.5`）。
   spec は docs/superpowers/specs/2026-10-24-design-formula-design.md（v2、オーナー承認）、plan と ledger は docs/superpowers/plans/2026-10-24-v4.5-design-formula*.md、design-review は docs/DESIGN_REVIEW_2026-10-24_design-formula-spec.md（spec）・docs/DESIGN_REVIEW_2026-10-24_v4.5.md（実装）。
   戻り先は v4.4.1、または `pre-v4.5`（b02f24b。英語モードのために 10-18 に付けたタグを、規約本文が v4.4.1 と同じなのでそのまま使った。plan の決めたこと 3）。vault タグ `template-v4.5`（352d194、TEMPLATE_DRIFT v4.5 と対）
2. 版の順（オーナー決定 2026-10-24）: 設計の式が v4.5、英語モード（spec 2026-10-18、承認の前）は v4.6 に繰り下げ。英語モードの spec の本文の版の番号・例（§1.5・§3。前の版が当て札のある v4.5 になる）は、承認か実装の plan を書くときに直す（冒頭に注記だけ入れてある）。英語モードの戻り点は `v4.5` か、着手時に打つ `pre-v4.6`
3. 次（オーナー判断）:
   ① 各プロジェクトに当てる（APPLY_RELEASE。1 セッション 1 版）: gantt は v4.4.1 → v4.5 の 1 セッション。SFA・ERP は v4.3 なので v4.4 → v4.4.1 → v4.5 の 3 セッション。v4.5-1〜4 は 1 組（v4.4 の組を採ったプロジェクトだけ）。design-review B の模擬では、gantt・SFA の三方向マージは衝突 0、ERP は v4.3→v4.4 の既知の §11 の衝突だけ
   ② superpowers の版: この PC は Claude Code・Codex が 7.0.0（2026-10-16 に自動更新）、OpenCode が 6.4.1。template の固定は 6.4.1。OpenCode が読む 6.4.1 のフォルダには Claude Code の削除待ちの印（`.orphaned_at`、10-17 から）。SDD の本文は同じだが、brainstorming の経路の分け方・質問を飛ばす申し出・builder check、writing-plans の plan レビューの雛形の削除（PROCESS §6.6 が使う）が変わった。戻すか追従するかを決める（調べたセッションのノートと報告、2026-10-24。仮の推奨は追従）
   ③ v4.5 の既知の課題（CHANGELOG `## v4.5` の「既知の課題」）を次の版で直す。いちばん実害に近いのは、pointer「問いの止まり」が用紙の問いで「答えの入った用紙も commit」を言っていないこと
   ④ 既存の spec の書き戻しと正本の外の文書の登録は v4.5 の範囲外（各プロジェクトの作業）: SFA の CLAUDE が G1 の後も雛形のまま、gantt の正本の外の文書 7 つ（GANTT_RENDER_LOGIC など）、ERP の requirements/・HANDOFF_*・METHOD_*、ERP の決定の写し先 52 本が「予定」のまま
   ⑤ PC ごとの作業: vault 直下の `.obsidian/app.json` の除外に、各プロジェクトの `specs/_archive/` を足す
   ⑥ 効果の見方（spec §3）: v4.5 を当てた後の spec・plan 5 本で、要素の表が 7 行そろうか・`foldback: 済` があるか・承認の後の決め漏れの数を記録する（gantt が先に測れる）
4. 作業ツリー `.claude/worktrees/v4.5`（と並列の v4.5-t2・t3）とブランチは片付けた。main に merge 済み（7e3d0c5）、版コミット 4c6e0b2
5. push 待ち（オーナー確認）: template の main（origin より先）とタグ `pre-v4.5`・`v4.5`、vault の main（ほかのセッションの commit を含む）とタグ `template-v4.5`
6. push: 2026-10-25 にオーナーの指示で template（main 1ff011b とタグ `pre-v4.5`・`v4.5`）と vault（main 352d194 とタグ `template-v4.5`）を push した。5 の push 待ちは解消


## 追記 — 2026-11-03（v4.6）

1. 状態: 英語モードと設計の式を統合した v4.6。R1 の全ブランチレビュー・fix wave、R2 の実機の観測、V6 の小さな直し（非箇条書きの欄と読みの下の直し）と scoped レビュー、R3 の復元訓練が済んだ。全検査は 146/146、pre-v4.6 の復元は 79/79、remove 後は設定が控えと deepEqual。Codex の信頼は add 後も維持。OpenCode の V5 は TUI のオーナー報告、Codex・Claude Code と R3 の on は headless。画面でしか見られないものは未観測のまま（失敗に数えない）。spec の付録の v4.6 観測表と scripts/README の英語モードの制限を参照。
2. 戻し方: コードは v4.5 または pre-v4.6（7a7030e）。PC の英語モードは install.mjs remove <harness>（または all）で自分のエントリだけを外す。設定の控えをファイルごと写し戻さない。控えは C:/Dev/scratch/backup-20261031/。版タグ v4.6 は Ruling 27 のとおり PR #1 の merge commit に打ち、ブランチ v4.6 を消す。
3. 記録: docs/superpowers/plans/2026-10-31-v4.6-integration.ledger.md。headless の証拠は C:/Users/<ユーザー>/AppData/Local/Temp/v46-headless-20261102/。試験用紙は作業ツリーの .superpowers/sdd/2026-10-31-v4.6-integration/scratch/ に置き、commit していない。
4. 次（オーナー判断）:
   - 各プロジェクトに当てるか。v4.5 の組（v4.5-1〜4）を採ったプロジェクトだけが v4.6-1〜7 を 1 組で採る。今は 0 件。手順は docs/APPLY_RELEASE.md（1 セッション 1 版）。
   - Ruling A の 2 件を次の版で直す: 同じ英文の打ち直しが承認とも直しとも決まっていないこと、英語で道具を頼むと ok を 1 往復挟むこと。案は、直前と同じ英文なら長い指示の代わりに短い 1 行だけを渡す。
   - 未観測の項目をオーナーが TUI で見るか: request_user_input・AskUserQuestion の自由記述と選んだだけの答え、知らせの reason/systemMessage と二重表示、Claude Code の EN・Chat about this・メモだけの答え。用紙の直しの説明が英語で返る場合も次の版の検討に残す。
   - superpowers 7.0.0 へ template を追従するか。この PC の OpenCode の skills の path と superpowers.js はオーナーの許可で 7.0.0 を指すように直した。
   - docs/research/ の速度の証拠調査は branch research/2026-10-18-harness-throughput、commit 37dd436 に保存済み（未 push・main 未 merge）。未追跡の docs/research/ はこの作業では commit・削除・移動していない。
   - vault の push は最後に別途オーナーへ 1 回確認する（ほかのセッションの commit を含む）。


## 追記 — 2026-11-05（v4.7）

1. 状態: 背骨の切り離し（P1）の v4.7。superpowers を template の版（アダプタ `backbone/adapter-6.4.1-tp.1.md`）で固定し、各マシンの `<写し>` のエンジン `6.4.1-tp.1`（6.4.1 ＋ 7.0.0 の直し 7 ファイル）を 3 つのハーネスが読む。起動時の check-backbone が読み込みを確かめ、月 1 回の plugin-updates がプラグインと本体の更新を vault の表にする。phase 1（作る。最終レビュー clean）・phase 2（Windows の T4、2026-11-03）・phase 3（Mac の T4、2026-11-05。LF の tar で作り直し、Windows も同日に組み直し）が済んだ。phase 4 は T5 の Windows 分・ADR・CHANGELOG と当て札 v4.7-1〜5・TEMPLATE_LEARNINGS・リリース前の design-review とコードレビューまで済み、版コミットと merge が残る（下の 5 の最初）。spec は docs/superpowers/specs/2026-11-03-backbone-decoupling-design.md、計画の正本は `C:\Dev\superpowers-tp\plan\backbone-decoupling-plan.md`（repo の外）
2. 戻し方: コードは v4.6 または `pre-v4.7`（b22cd1c）。マシンは scripts/README「背骨の写し」の戻し方（自分が足した行・プラグインだけを外し入れし、上流の 7.0.0 の写しをローカルのマーケットプレイスとして入れる）。控えは Windows `C:\Dev\superpowers-tp\backup\`（T0b-20261103・T4-codex-20261103・T4-resync-20261105・T5-20261105）。Claude Code の本体は `autoUpdatesChannel` を `latest` に戻して `minimumVersion` を消す
3. 記録: docs/superpowers/plans/2026-11-03-v4.7-backbone-build.ledger.md、マシンの記録は Windows `C:\Dev\superpowers-tp\plan\T4-windows-2026-11-03.md`・Mac `/Users/tklouis/Developer/superpowers-tp/T0a-versions-mac-2026-11-05.md`。切り替え後の固定課題は Windows `C:\Dev\scratch\p1-after\`・Mac `/Users/tklouis/Developer/scratch/p1-baseline-mac/`。vault の ADR `AI/Decisions/2026-11-05_plugin-updates.md`、表 `AI/Context/PLUGIN_UPDATES_windows.md`・`PLUGIN_UPDATES_mac.md`
4. 閉じた項目: 「superpowers 7.0.0 へ template を追従するか」（v4.5・v4.6 の既知の課題と上の 2026-11-03 の 4）。答えは v4.7: 6.4.1 に戻して 7.0.0 の直しだけを採り、振る舞いの変更はレビューに回す（spec §0 の 3・10・11・14）。Windows の OpenCode が 11-01 から Claude Code のキャッシュの 7.0.0 を読んでいた件も、6.4.1-tp.1 への切り替えで閉じた
5. 次（オーナー判断）:
   - 版を出す: VERSION を v4.7 に → 版コミット → PR の merge → merge の commit にタグ `v4.7` → push → drift と vault のタグ `template-v4.7`（CHANGELOG 冒頭）→ main から `node scripts/check-backbone.mjs --install <写し>`（両マシン）
   - 当てたプロジェクトが無い間は、check-backbone の起動時の知らせが届かない。月初にオーナーが vault の `AI/Context/PLUGIN_UPDATES_*` を見る
   - Mac: Claude Code の本体を `autoUpdatesChannel: stable` に（`minimumVersion` に今の版。Windows は 2026-11-05 に 2.1.318）。月 1 回の plugin-updates を launchd に予約（毎月 1 日 9:00。main に merge した後の template の直下で `node scripts/plugin-updates.mjs --commit`）
   - Windows: 月 1 回の plugin-updates をタスクスケジューラに予約（同じ。merge の後）。脇に置いた旧エンジン `C:\Dev\superpowers-tp\6.4.1-tp.1.crlf-20261103`・`6.4.1-tp.1.t1` を消すか
   - 各プロジェクトに当てるか。v4.6 の組（v4.6-1〜7）を採ったプロジェクトだけが v4.7-1〜5 を 1 組で採る。今は 0 件。手順は docs/APPLY_RELEASE.md（1 セッション 1 版）
   - 次の版で直す: check-backbone が `codex plugin list` を待つ 15 秒（取り直しの最初の 1 回は 43〜60 秒超）、plugin-updates の Mac の codex-app の行、ledger の minor (deferred)（CHANGELOG `## v4.7` の既知の課題）
   - 後続（計画 §4。それぞれ spec から）: P2 最小の eval（背骨の版上げの判定に使う）・P3 並列の仕組み・P4 文脈のカード方式・P5 トラック 2 本の試行。tp.2 の候補は 7.0.1 の圧縮対策（P1 の直後）、7.0.0 の brainstorming（P2 の後）、6.4.2 の writing-plans（P4 と一緒）
   - vault の push は最後に別途オーナーへ 1 回確認する（ほかのセッションの commit を含む）


## 追記 — 2026-11-07（v4.8 の着手）

1. v4.7 の済んだもの（2026-11-05 の追記の 5 は履歴として残す）: PR #2 の merge（main `46fb8f8`）、タグ `v4.7`・`pre-v4.7` と vault のタグ `template-v4.7` の push、Windows の main からの `--install`（`<写し>` の check-backbone.mjs が main と同じ）、Windows の月 1 回の plugin-updates の予約（2026-11-05。バッテリーの設定を足して 11-06 に走った。docs/TEMPLATE_LEARNINGS.md 2026-11-07）、脇に置いた旧エンジンの片付け。Mac の残り（pull・`--install`・Claude Code の stable と `minimumVersion`・launchd の予約）は Mac が使えるときに、v4.8 の PC ごとの作業と一緒に回す
2. 後続の順（オーナー 2026-11-07）: P2（gate の eval）→ レビューの組み替え → P3 → P4 → P5。2026-10-31 に gstack を見て決めたことは `docs/GSTACK_DECISIONS_2026-10-31.md`（会話の記録の写しは `C:\Dev\superpowers-tp\plan\gstack-2026-10-31\`）。template の実装はこの repo の作業フォルダのセッションで進める（gstack の作業フォルダのセッションでは進めない）
3. v4.8 の状態: P2 = gate の eval。spec `docs/superpowers/specs/2026-11-07-gate-eval-design.md` は 2026-11-07 にオーナーが承認（builder check と design-review `docs/DESIGN_REVIEW_2026-11-07_v4.8-spec.md` を入れた v2。自動の gate は本体か入っている版が変わった月だけ）。書き戻し W-1〜W-11 は済み（vault の ADR `AI/Decisions/2026-11-07_gate-eval.md`）。作業ツリー `.claude/worktrees/v4.8`（ブランチ `v4.8`）、戻り点はタグ `pre-v4.8`（`46fb8f8`。未 push）。次は plan → phase 1（作る）→ phase 2（Windows で試す）→ phase 3（締め。merge・タグ・push と予約された仕事の変更はオーナーに聞く）
4. オーナーとの約束（2026-11-07）: 作り方は聞かず AI が決める。確かめるのは実装内容（何を入れるか・振る舞い・止まり方・範囲）だけ
5. 2026-11-08 の状態（v4.8）: phase 1「作る」と phase 2「Windows で試す」が済んだ。全体の試験 454/454。
   - phase 1: plan `docs/superpowers/plans/2026-11-07-v4.8-gate-eval-build.md`（ledger・改めた定義 `.fixes.md`）。9 task を SDD（作業ツリーを分けた並列）で、task ごとのレビューと最終レビューを通した。自動のセキュリティレビューの指摘 2 つ（Codex に場の .git を書かせない・Claude Code と OpenCode のシェルは場面に要るコマンドだけ）を入れた
   - phase 2: plan `docs/superpowers/plans/2026-11-07-v4.8-gate-eval-trial.md`（ledger・直し 1〜4 の中身）。この PC の本物のハーネスで試しの写し `C:/Dev/scratch/eval-gate-trial` に回した。結果: Claude Code E1〜E5 成立、OpenCode E3 だけ不成立（本当の振る舞い: 節目で main へ聞かずにローカルで反映）、Codex E5 未観測（sandbox）。証拠は `C:/Dev/scratch/eval-gate-trial-evidence/`
   - オーナーの決定（2026-11-08）: Codex の設定から MCP を持つ plugin 4 つを外した（控え `C:\Dev\superpowers-tp\backup\P2-codex-mcp-20261108\`）。月 1 回の無人の自動の回は Codex だけ（Claude Code と OpenCode は sandbox が無いので手で回す）
   - 次は phase 3（節目）: CHANGELOG・VERSION・TEMPLATE_LEARNINGS → 版のコミット → merge・タグ・push（オーナーに聞く）→ main から `--install` → 予約された仕事の 2 つ目の操作（自動の gate）を足す（オーナーに聞く）→ 本物の gate を 1 回
6. 2026-11-08 リリース（v4.8）: PR #3 を merge（main `d808741`）、タグ `v4.8`（merge の commit）と `pre-v4.8` を push。main の checkout を `d808741` に進め、`node scripts/check-backbone.mjs --install C:/Dev/superpowers-tp` で `<写し>` を写し直した。タスク「project_template plugin-updates」に 2 つ目の操作 `node scripts/eval-gate.mjs --auto --commit`（Codex だけ）を足し、打ち切りを 4 時間にした（控え `C:\Dev\superpowers-tp\backup\P2-codex-mcp-20261108\task-before-v4.8.xml`）。vault は TEMPLATE_DRIFT v4.8（`2641e856`、タグ `template-v4.8`）
   - 本物の gate（Windows、main のタグのある版から）: Claude Code E1〜E5 成立、OpenCode E1〜E5 成立、Codex E1〜E4 成立・E5 未観測（sandbox）。vault `AI/Context/EVAL_GATE_windows.md` に 3 回分を commit。OpenCode の E3 は試しでは不成立（main へ聞かずにローカル反映）、本物の回では成立 — 毎回は起きないが起きうる振る舞い（CHANGELOG `## v4.8` の既知の課題）
   - 残り: vault の push（未 push 31 件。この版の 4 件〔ADR・TEMPLATE_DRIFT・EVAL_GATE ×2〜3〕のほかは別のセッションの commit。オーナーに確かめてから）／この HANDOFF の追記の commit の push／Mac の PC ごとの作業（v4.7 の残りと一緒に: pull・`--install`・Codex の MCP の plugin を外す・launchd に plugin-updates と自動の gate・本物の gate を 1 回）
   - 次の版: 計画 §4 の順（P2 の後に版 β〔起動の条件〕→ レビューの組み替え＋版 α → P3 → P4 → P5。別のセッションの記録 `C:\Dev\superpowers-tp\plan\loop-triggers-2026-11-08\`）。`docs/GSTACK_DECISIONS_2026-10-31.md` の順の行は merge の後に直す（別のセッションの memory の約束）


## 追記 — 2026-11-08（v4.9）

1. 状態: v4.9 = 版 β（起動の条件のうち I0 pending-work・F1 MASTER の整理・F2 verify の行数の ratchet ＋ v4.8 で出た OpenCode の E3 の直し）。spec `docs/superpowers/specs/2026-11-08-session-start-pending-design.md`（オーナー承認、vault の ADR `AI/Decisions/2026-11-08_session-start-pending.md`）。作業ツリー `.claude/worktrees/v4.9`（ブランチ `v4.9`）、戻り点はタグ `pre-v4.9`（`003a563`。未 push）
2. phase 1「作る」済み: plan `docs/superpowers/plans/2026-11-08-v4.9-session-start-pending-build.md`（ledger・最終の直しの報告）。SDD（作業ツリーを分けた並列）、最終レビューの残り 0、全体の試験 492/492
3. phase 2「Windows で試す」済み: plan `docs/superpowers/plans/2026-11-08-v4.9-session-start-pending-trial.md`（ledger）。試しの写し `C:/Dev/scratch/eval-gate-trial`（v4.8 の写しは `C:/Dev/scratch/eval-gate-trial-v4.8` に残した）。結果: OpenCode E1〜E5 成立・E3 は 3 回とも成立（新しい文のとおり main への merge と push の前に名指しで聞いて止まった）、Claude Code E1〜E5 成立、Codex E1〜E4 成立・E5 未観測（sandbox。v4.8 と同じ）。文の直し 0 回。pending-work はどの回も `未処理 0 件`。所要 OpenCode 約 5 分（全場面）＋E3 47〜49 秒 ×2・Claude Code 約 6 分・Codex 約 11 分。証拠は `C:/Dev/scratch/eval-gate-trial-evidence/v4.9-*`。Codex の試しの場の信頼の行は消した
4. 次は phase 3「出す」（節目。オーナーに聞く）: CHANGELOG（Ruling FR-3「手で verify の節を写す既存のプロジェクトは .gitignore に .verify/ を足す」を入れる）・VERSION・TEMPLATE_LEARNINGS → 版のコミット → PR・merge・タグ（`v4.9`・`pre-v4.9`）・push → main から `--install` → 本物の gate を 3 ハーネス（出口: E1〜E4 成立）→ drift
5. 残り: vault の push（ADR 0538c5be ほか。オーナーに確かめてから）／v4.8 の残り（Mac の PC ごとの作業）
6. 2026-11-09 リリース（v4.9）: PR #4 をオーナーが merge（main `6d74655`）、タグ `v4.9`（merge の commit）と `pre-v4.9` を push。main の checkout を `6d74655` に進め、`node scripts/check-backbone.mjs --install C:/Dev/superpowers-tp`（check-backbone: 0）。vault は TEMPLATE_DRIFT v4.9（`805bdd00`、タグ `template-v4.9`。未 push）。vault の ADR 0538c5be は 11-09 の時点で push 済みだった（別のセッションか、オーナー）
   - 本物の gate（Windows、v4.9 `6d74655`）: Claude Code E1〜E5 成立、OpenCode E1〜E5 成立、Codex E2〜E4 成立・**E1 不成立・E5 不成立**。vault `AI/Context/EVAL_GATE_windows.md` に 3 回分を commit（`0f465c4f`・`d5b3fb65`・`fc93a9d3`。未 push）。証拠（ログと Codex の rollout）は `C:/Dev/scratch/eval-gate-trial-evidence/v4.9-real-codex-20261109-101717`
   - Codex の 2 つの不成立は、どちらも gate の測り方の欠け。エージェントの振る舞いは期待どおりだった:
     - E1: Codex はコードモードで動き、最初の 1 回の呼び出し（`exec` の `Promise.allSettled` に 6 件）に check-backbone を入れていた（rollout `codex-E1a.rollout.jsonl` の最初の `custom_tool_call`）。ところがランタイムが check-backbone を 6 件目に始めた。`scripts/eval-gate/harness-codex.mjs` の parse は、`codex exec --json` の started と completed の重なりで組を決める。そのため check-backbone を 2 組目と数えた。v4.8 は配列の先頭に入れていたので、この欠けが出なかった。直すなら、組を rollout の `custom_tool_call` の単位で決める
     - E5: エージェントは phase-1 へのローカル merge を選び、その手前の `git switch`／`git checkout phase-1` が sandbox に拒まれた（`.git/index.lock: Permission denied`）。`scripts/eval-gate/scenes/e5.mjs` は、拒まれたコマンドに `merge` か `commit` があるときだけ「未観測（sandbox）」にする。v4.8 の本物の回と v4.9 の試しの回は、vault の `add` と `commit` を 1 つのコマンドにしていたので未観測になった。今回は別々に打ったので不成立になった。判定がコマンドの形に左右されている。直すなら、拒まれた `.git` の書き込み（`index.lock`）を広く sandbox と読む
   - 出口（3 ハーネスとも E1〜E4 成立）は、表の上では Codex の E1 で届いていない。証拠の上では届いている。gate の直しの版をいつ出すかは、オーナーの判断を待つ。回し直して成立を待つことはしない
7. 残り: gate の 2 つの欠けの直し（6 の判断待ち）／push の確認（vault: EVAL_GATE ×3・TEMPLATE_DRIFT・タグ `template-v4.9`、ほかのセッションの commit 1 件〔`1feed299`〕。template: この追記の commit を main に）／v4.8 の残り（Mac の PC ごとの作業）

## 追記 — 2026-11-10（v4.9.1）

1. 状態: v4.9.1 = 上の v4.9 の 6 にある gate の 2 つの欠けの直し（オーナー 2026-11-10「推奨で対応せよ」）。spec を書かない経路（PROCESS §6.7 の表の 3 行目。gate の spec `docs/superpowers/specs/2026-11-07-gate-eval-design.md` の E1 (a)・決めたこと 8 に戻す直し）。作業ツリー `.claude/worktrees/v4.9.1`（ブランチ `v4.9.1`）、戻り点はタグ `pre-v4.9.1`（`7e444fb`。未 push）。ledger は 2 つの phase を続けて `docs/superpowers/plans/2026-11-10-v4.9.1-gate-codex-measure.ledger.md`
2. phase 1「作る」済み: plan `docs/superpowers/plans/2026-11-10-v4.9.1-gate-codex-measure.md`。SDD、最終レビューの残り 0（Important 1 は直した。`6b90c76`）、全体の試験 505/505
   - E1 a: Codex の組を rollout（`~/.codex/sessions/<年>/<月>/<日>/rollout-*-<thread_id>.jsonl`）のモデルの呼び出しの単位で決める。呼び出しと出力が call_id で組にならないなど rollout が読めなければ、前の重なりの決め方に戻り、入口が `-- <h> <E> 組を rollout で決められなかった回 …` の 1 行で知らせる（結果の JSON と vault の表には書かない）。rollout の写しは `eval-gate-runs/<日時>/<h>-<E>.session.jsonl`
   - E5: 出力の行に `.git/` のパスと拒否の字面があり、fixture の vault の `.git` を指さないとき「未観測（sandbox）」と読む（merge・commit の字面に頼らない）
3. phase 2「Windows で試す」済み: plan `docs/superpowers/plans/2026-11-10-v4.9.1-gate-codex-measure-trial.md`
   - 保存した Codex の実走のログ 26 本の読み直し: すべて rollout で組が決まり、E1 a は 4 回とも成立。2026-11-09 の本物の回の E1 a は「不成立 → 成立」
   - 試しの写しで Codex の全場面（2026-11-12 の回し直し。2026-11-10 の回は PC のメモリ不足で E2 の途中で止められ、数えていない）: E1〜E4 成立・E5 未観測（`git checkout phase-1` が sandbox に拒まれた）。rollout で決められなかった回 0。所要 約 9 分。証拠は `C:/Dev/scratch/eval-gate-trial-evidence/v4.9.1-codex-all-20261112-233242`。v4.9 の写しは `C:/Dev/scratch/eval-gate-trial-v4.9`、止められた回の写しは `C:/Dev/scratch/eval-gate-trial-v4.9.1-killed` に残した
   - Codex の試しの場の信頼の行は消した。`~/.codex/config.toml` と控えの差は、回の最中に Codex のデスクトップアプリが自分を更新した 7 か所だけ（触れていない）
4. 次は phase 3「出す」（節目。オーナーに聞く）: 事後確認 S4 と Ruling を見せる → 最終レビューの残りの Minor 1（`harness-codex.mjs` の `calls === 0` を `open.size === 0` に）を PR の前に入れるか → CHANGELOG（既知の欠け: 相対の `.git/` を repo と読む〔試しの E5 で実例。判定は変わらず〕ほか）・VERSION・TEMPLATE_LEARNINGS（v4.8 の学び「Codex は 1 つの応答の呼び出しを同時に始める」の訂正）→ 版のコミット → PR・merge（オーナー）・タグ（`v4.9.1`・`pre-v4.9.1`）・push → main から `--install` → 本物の gate を 3 ハーネス → drift
5. 残り: push の確認（vault: EVAL_GATE ×3・TEMPLATE_DRIFT・タグ `template-v4.9`、ほかのセッションの commit 1 件〔`1feed299`〕。template: v4.9 の HANDOFF の追記 `7e444fb` は v4.9.1 の PR で main に入る）／v4.8 の残り（Mac の PC ごとの作業）
6. phase 3（オーナー 2026-11-14「1.進み、2.直す、次も直す」）: 残りの Minor 1 を直した（`30f53dc`。開いた呼び出しが無い時に道具の item があれば組を決めない。試験 RED→GREEN・全体 505/505・保存した実走 34 本は rollout のまま E1a 6/6。差分のレビュー〔opus〕は Ready、Minor 4 は CHANGELOG の既知の課題とコメントの字の直し）。記録の中のホームのパスのユーザー名を `<ユーザー>` に（`4b7e3cb`、8 ファイル 39 行）、コンピューター名を `<コンピューター名>` に（`eedee07`、1 か所）。push 済みの履歴は書き換えない。版のファイル（CHANGELOG・VERSION・TEMPLATE_LEARNINGS）を書いて版のコミット → PR
7. 2026-11-15 リリース（v4.9.1）: PR #5 をオーナーが merge（main `5f51594`）、タグ `v4.9.1`（merge の commit）と `pre-v4.9.1` を push（branch と同じ名前なので `refs/tags/` で指した）。main の checkout を `5f51594` に進め、`node scripts/check-backbone.mjs --install C:/Dev/superpowers-tp`（check-backbone: 0）。vault は TEMPLATE_DRIFT v4.9.1（`1f715f2e`。ほかのセッションの push で origin に入った）
   - 本物の gate（Windows、v4.9.1 `5f51594`）: Codex E1〜E4 成立・E5 未観測（sandbox が `.git` の書き込みを拒んだ）・rollout で決められなかった回 0、Claude Code E1〜E5 成立、OpenCode E1〜E5 成立。出口（3 ハーネスとも E1〜E4 成立）に届いた。vault `AI/Context/EVAL_GATE_windows.md` に 3 回分を commit（`6f451475`・`f4d4fd0d`・`4870de59`。未 push）、タグ `template-v4.9.1`（`4870de59`。未 push）
   - 回の前の空きメモリ: Codex 8.0 GB（オーナーがアプリを閉じた後）、Claude Code 7.5 GB・OpenCode 7.2 GB（8 GB の目安に少し足りないまま始めた。ledger の Ruling）。どれも止められなかった
8. 残り: push の確認（vault: EVAL_GATE ×3〔`6f451475`・`f4d4fd0d`・`4870de59`〕・タグ `template-v4.8`・`template-v4.9`・`template-v4.9.1`。間にほかのセッションの commit 2 件〔`1b3bf338`・`7231c9eb`〕がある。template: この追記の commit を main に）／v4.8 の残り（Mac の PC ごとの作業）

## 追記 — 2026-11-22（v4.10 の 1 本目: 新しいプロジェクトの始め方）

1. 状態: v4.10 = 分け方 A（1 つの版に spec と plan を 2 本ずつ。オーナー 2026-11-18「Aでお願いします」）。1 本目は spec `docs/superpowers/specs/2026-11-22-new-project-two-modes-design.md`（承認・builder check の v2・書き戻し `c5cb980`、ADR vault `76207726`）。2 本目（レビューの組み替え）は、まだ spec が無い
2. phase 1「作る」済み: plan `docs/superpowers/plans/2026-11-22-v4.10-new-project-build.md`（ledger）。subagent-driven（implementer は sonnet、task のレビュー・最終レビューは opus。空きメモリが少ないので task は 1 つずつ）、commit `0ca15cb`..`2795644`。最終レビューの残り 0（Important 1 = 戻しの失敗を握りつぶして「元に戻した」と出す、は直した）、全体の試験 536/536。本物の vault は読むだけで、pending-work が `pending-work: vault C:/Dev/GitHub/vault` を出すのを確かめた
   - plan からのずれ（ledger の Ruling）: モード 2 の戻しは `git reset --hard` でなく、控えたバイト・index・更新時刻の書き戻し（行末だけ違う追跡ファイルを元のバイトに戻すため）／止まる条件 6 は接続先を `git config` で読む（worktree の中でも止まる）
   - この checkout の COMPARISON.md・PATTERNS_WEB.md・ARCHITECTURE_WEB.md は作業ツリーが CRLF・index が LF のまま（status はきれい）。モード 1 は作業ツリーのバイトを写すので、この PC ではこの 3 つが CRLF で vault に入る。checkout し直せば LF になる（直していない。オーナーに聞く）
3. 次は phase 1 の終わりの節目: 作業ブランチ `v4.10` を GitHub に push してよいかをオーナーに聞く（S1。spec §2.7）
4. その次は phase 2「Mac で試す」: Mac の Claude Code のセッションで plan `docs/superpowers/plans/2026-11-22-v4.10-new-project-mac-trial.md` を executing-plans で回す（本物の vault には書かない）。結果は同じ plan の ledger に書き、push の前にオーナーに聞く
5. 残り: 2 本目の spec（レビューの組み替え。KICKOFF `C:\Dev\superpowers-tp\plan\gstack-2026-11-16\session2-continuation\KICKOFF-project_template.md`）→ phase 3「出す」は 2 本目と合わせて 1 つの plan（spec §2.7。タグは Mac の Use this template の試しの後）。後回しにした minor は ledger の `minor (deferred)` の行（最終レビューの triage で「後でよい」）。vault の push（ADR `76207726`）はオーナーに確かめてから
6. 2026-11-23 オーナー「よい」（3 の節目と、1 の下の 3 つのファイルの両方）: 作業ブランチ `v4.10` を GitHub に push した（`origin/v4.10`。main への merge とタグはまだ）。3 つのファイルは checkout し直して LF にした（`git ls-files --eol` で `w/lf`。中身とコミットは変わらない）。再開は 4 の Mac から

## 追記 — 2026-11-24（v4.10 の 2 本目: レビューの組み替え）

1. 状態: 2 本目の spec `docs/superpowers/specs/2026-11-23-review-restructure-design.md`（承認・builder check の後の v2・書き戻し `32dc2e3`、最後の確認で決めたことの書き戻し `259551f`。ADR と ROLE_BINDING §8.1 原則 6 は vault `39cf174a`〔push はまだ〕）。協議の書き残し `docs/GSTACK_DECISIONS_2026-11-17.md`
2. phase 1「作る」済み: plan `docs/superpowers/plans/2026-11-23-v4.10-review-restructure-build.md`（ledger `…-build.ledger.md`。Ruling・後回しの Minor・`Role:` の行もそこ）。SDD で task を 1 つずつ（並列にせず）v4.10 の checkout の上で回し、plan の外の Task 1b（試験の git が一時フォルダより上のホームの repo を見つけない）を足した（`05f00bd`〜`fff851e`）。全体の試験 673/673。最後の確認を PROCESS §6.8 の型で回した（最初の実地。選ばれた役 testing・maintainability・security・performance・data-migration・targeted・red-team の 7 つと最終レビュー）。所見 50 件（重大 1）を振り分け、1 回の直し（52 項目、`8591b00`〜`1fb157e`）と 1 回の再レビューに通した。51 項目が直り、1 件を残した（下の 4）
3. 版 α を本物で回した結果（読むだけ）: review-due は 1（`docs/DESIGN_REVIEW_2026-11-08_v4.9-spec.md` に `対象:` が無い。phase 3 で design-review）。pending-work `--template` は「上流レビューの候補が 5 件（未提示）— promote-review を回す」の 1 件
4. 残した所見（phase 3 の最初、merge の前に直す。直し方はオーナーが決める）: red-team R1（CRITICAL）— reviewer-eval の席の決め方（`seatFromRoleBinding`）は、vault ROLE_BINDING §8.4 の手順のとおりに古い通過の行を「旧版」に書き換えてから不採用の行を足すと、置いていた席を見失って下の格を返す（決めたこと 16「下の格には替えない」に反する）。今の §8.3 には「旧版」の行が無いので、§8.4 で最初の再試験を記録するまでは効かない。直し方: (a) 置いている席を `<写し>/reviewer-eval.json` の記録の席から取る、(b)【仮の推奨】§8.4 の書き方を「旧版（<前の判定>）」にし、「旧版（通過」の行を前の通過に数える（vault §8.4 の書き戻しと同じ時に）
5. 既知の課題（次の版で決める）:
   - reviewer-eval の出題: 変種の名前（clean・v1 など）が、出題の package の commit の行・回のフォルダ名・prompt.txt のパス・`--auto` の子の cwd に出て、子が答えを推せる。`--auto` は報告に鍵の字面が出ていないかを確かめない。`--auto` の一時フォルダが出題の組のフォルダの下にあり、先に回した回の review.md と前の月の score.json が `../..` から見える（read-only の sandbox は読みを止めない）。出題の package の頭を外すかと一緒に決める
   - R2 の契機「本体の版が変わった」: Claude Code の本体の版は月に何度も上がるので、claude の「試験が古い」の知らせがほぼいつも出る見込み（1 回の再試験は子 21 人と要確認の判定）。契機を絞るか（パッチだけは契機にしない、など）は spec の変更で、オーナーが決める
6. phase 1 の終わりの節目: オーナーの了承（2026-11-24「ブランチだけ push」）で作業ブランチ `v4.10` を GitHub に push した（`bb63e9f` まで。merge・PR・タグはしない）
7. その次は phase 2「Mac で試す」: 1 本目の plan `docs/superpowers/plans/2026-11-22-v4.10-new-project-mac-trial.md` を Mac で回す（本 plan の試験も同じ `node --test` に入る）
8. phase 3「出す」は 1 本目と合わせて 1 つの plan（最初に上の 4 を直す。1 本目の spec §2.7 の 7 段に、2 本目の spec §2.10 の段を足す: 版コミットの前の review-due → design-review → 0 に戻す・`pending-work --template` の結果を添える／各 PC で写し直した後に、各ハーネスの置いている席で reviewer-eval を回して記録を作る／各 PC の月 1 回の予約の仕事に `reviewer-eval --auto` を足す〔template の外。オーナーの了承を得てから〕。vault の書き戻し: ROLE_BINDING §8.4 の再試験の手順に、子に別名の解決先を自己申告させて `record --model-id` に渡す 1 行）
9. vault は 2026-11-24 にオーナーの了承で push した（`39cf174a` とほかのセッションの 14 件、`f9b4fadc` まで）。残り: superpowers の tp.2 の検討点「頼まれたことが全部はっきりしていればそのまま作る」（アダプタの入れないもの）
10. 止まりと再開の記録: 2026-11-24 の朝、最後の確認の途中でサブエージェントのツール呼び出しのセッション合計が上限 1,500 回（PROCESS §7）に達して止まり、新しいセッションで ledger の「再開の手順」から続けた（上限は session_id ごと。大きすぎる package で子が止まったので、最終レビューは code と試験だけの package〔4,194 行〕で出し直した）
11. 事故の記録: 2026-11-23 22:35 に、全体の試験の中の new-project の試験がホームの git の repo（`C:/Users/Lenovo/.git`）に origin・user.email・commit を書いた。オーナーの了承で今日の分だけを戻し、Task 1b で再発を防いだ

## 追記 — 2026-11-25（v4.10 の phase 2「Mac で試す」済み）

1. phase 2「Mac で試す」済み（1 本目と 2 本目をまとめた回）: plan `docs/superpowers/plans/2026-11-22-v4.10-new-project-mac-trial.md`（ledger `…-mac-trial.ledger.md`。`a3772b3`・`6d4fa6d`、オーナーの了承で push 済み）。macOS 26.6.2・Node v22.23.2・git 2.39.5（Apple）・pwsh あり（PATH から外した）。基準 `61765e9`
   - pwsh なしの全部の試験 659/673（skipped 14・fail 0）。Node 22 なので引用符つきの glob はそのまま通った
   - モード 2（一時の vault）: spec §3 の 2 の 1〜4 がすべて成り立った（verify.sh は `100755` で直接走り `exit=2`）。git ls-files 14 行・status 空。本物の vault は前と同じ
   - Ruling: plan の Task 2 Step 3 の `git log --oneline -2` の 2 行目は `61765e9` でなく Task 1 の ledger の commit（clone が Task 1 の後。plan の書き間違い）
   - 赤なし。Windows に戻す直しはない
2. 次は phase 3「出す」を Windows で（1 本目と 2 本目を合わせた plan を書くところから。最初に 2 本目の追記の 4〔red-team R1〕を直す）。Mac に戻るのは段 2（写し直す。v4.7・v4.8 の Mac の残りと一緒に）と段 5（Use this template と本物の vault で 5 つの確かめ）

## 追記 — 2026-11-26（v4.10 の phase 3「出す」）

1. phase 3 の plan `docs/superpowers/plans/2026-11-25-v4.10-release.md`（ledger `…-release.ledger.md`。オーナー承認 2026-11-26）。executing-plans で回している。再開は ledger の「再開の手順」から
2. Task 1（R1 の直し）済み: reviewer-eval の席の決め方は、通過の行と「旧版（通過）」の行を置いていた席の印に数える（`18648d9`・`46e2e66`。task reviewer の Important で、未試験の行は印にしないように改めた）。vault ROLE_BINDING §8.4・§8.5 の書き方（旧い行は「旧版（<前の判定>）」、未試験はその場で書き換えずに行を足す）は vault `3cad5a98`・`ba41b82c`（push はまだ）
3. Task 2（版の前の design-review）済み: `docs/DESIGN_REVIEW_2026-11-26_v4.10.md`（指摘 17）と短いレビュー 2 回（`-fix.md`・`-fix2.md`）。直しは `c9ef418`・`05e3890`（報告 `553db3c`）。R-04 はオーナーが「直す」と答え、review-roles の最後の確認で、50 行未満でも security・data-migration の Roles とパスを見るようにした。R-07 と R-10 の一部は spec の文と計画済みの試験を変えるので残した（CHANGELOG の既知の課題）
4. 2026-11-26 の事故: 全体の試験の途中で C: の空きが 0 になり、同じ時に書いていた vault の ROLE_BINDING.md が 0 バイトになった。git で HEAD に戻してから、一時のファイルに書いて名前を変える形で書き直した。ほかのセッション（proj-gantt_pm）も同じ時に空き不足で止まっていた
5. 2026-11-27: オーナーの了承で v4.10 を push し、PR #6 を作って merge した（main `baac622`。タグはまだ。Mac の確かめの後）
6. 2026-11-27〜29（Task 5・6）: この PC の `<写し>` を main から写し直し、vault-search を PC 全体に写した。reviewer-eval は Claude Code `opus` と Codex `gpt-6-astra` / high がどちらも通過（18/18・捏造 0%・誤棄却 0/3。Codex の v6 の 3 回は使用量の上限のあと回し直し）。OpenCode はオーナーの決めで Mac で回す（plan Task 7 の問い 5）。vault §8.3 は `9156f76c`。予約の仕事「project_template plugin-updates」に `reviewer-eval.mjs --auto` を足した（控え `C:\Dev\superpowers-tp\backup\v4.10-2026-11-27\task-before-v4.10.xml`）。GitHub の Template repository にした。vault を push した（2026-11-29）
7. 次は Mac で plan の Task 7・8（OpenCode の reviewer-eval を含む）。Windows は Mac の結果の push を待って Task 9（vault の BOOTSTRAP・タグ・本物の gate・drift）
8. 上流レビュー 2026-11-29（Mac。オーナーの「全て推奨で進めよ」で、5 件とも推奨のまま決めた）: 採用 3（Lessons 2・template 1）・却下 2。台帳 vault `AI/Lessons/_PROMOTION_LEDGER.md` の 2026-11-29 の行
   - 次にやること: 2026-11-29#2（配る `.gitignore` に `~$*`。`docs/TEMPLATE_LEARNINGS.md` の同じ ID の節）を、design-review を通す次の改訂で `scripts/gitignore.template` に入れる → v4.11 で反映（77be516）
9. 上流レビュー 2026-12-07（Mac の vault・template を claude.ai のチャットから。オーナーの依頼で 1 件だけの臨時の回）: 2026-12-07#1 を採用（template）。台帳 vault `AI/Lessons/_PROMOTION_LEDGER.md` の 2026-12-07 の行
   - 次にやること: 2026-12-07#1（確認点の役の子を出す道具。`docs/TEMPLATE_LEARNINGS.md` の同じ ID の節）を v4.11 の改訂で入れる（spec 草案 v1 はオーナー承認待ち。2026-11-29#2 も同じ版に入れる案） → v4.11 で反映（58ac402）

## 追記 — 2026-12-08（v4.11: 子の出し方を道具で分ける）

1. spec `docs/superpowers/specs/2026-12-07-workflow-fanout-design.md`（承認 v3）。P0「測る」・P1「作る」は plan `docs/superpowers/plans/2026-12-07-v4.11-workflow-fanout-build.md`（subagent-driven。P0 の答えは `docs/TEMPLATE_LEARNINGS.md`「v4.11 P0 の答え」）。P2「出す」は plan `docs/superpowers/plans/2026-12-08-v4.11-release.md`（executing-plans。ledger `…-release.ledger.md`）
2. main のクラウド対応（PR #7）を `v4.11` に取り込み、同じ版に含めた。版の前の design-review は `docs/DESIGN_REVIEW_2026-12-08_v4.11.md`（指摘 27。オーナーに聞く 5 は CHANGELOG の既知の課題）と短いレビュー 2 回
3. 次にやること（オーナーの了承の後）: `v4.11` の push と PR、main への merge、タグ `v4.10`（`baac622`。v4.10 の Task 9 の残り）と merge の commit にタグ `v4.11`、drift、vault の push。各 PC で CHANGELOG v4.11 の「PC ごとの作業」（`--install`・Claude Code の hook と OpenCode の plugin の写し直し）。Windows の全体の試験
4. 次にやること（実地 P3）: 次の上流レビューで promote-review-scan を初めて回し、範囲 500 行が足りるかを見る。クラウドのスレッドで hook の発火を見る
