---
title: 設計レビュー — v4 規約本文（v3.0.4..c90878f）
created: 2026-09-23
target: v3.0.4..c90878f（規約本文・配布物・vault の ROLE_BINDING §8 と ADR 2026-09-23_v4-sdd-model-selection は読むだけ）
method: design-review スキル（台帳は repo 外の作業フォルダで作成、repo には置かない）
harness: Claude Code（Opus 5.5）
---

# 設計レビュー — v4 規約本文（2026-09-23）

突合の相手: PROCESS / scripts/pointer.template.md / DECISIONS / scripts/README / README / START_HERE / POINTER_CLAUDE / ARCHITECTURE / MASTER /
PATTERNS / GLOSSARY / LEARNINGS / tasks/_LEDGER / CHANGELOG（v4.0 節）/ verify・vault-search 定義（Claude・Codex）/ `.opencode/agent/*.md` /
new-project.ps1 / vault の ROLE_BINDING・ADR（読むだけ）/ superpowers 6.4.1（writing-plans・subagent-driven-development。関係する箇所だけ executing-plans）。
正本は spec（docs/superpowers/specs/2026-09-23-v4-superpowers-backbone-design.md、末尾の「改訂」を含む）。
最終の全ブランチレビューで直した #1〜#12a は再掲しない。直し方が足りないものだけ、その旨を書く（R-09）。
plan（docs/superpowers/plans/…md）は完了した派生物として扱い、引用された箇所だけ見た。
本記録は指摘だけで、規約本文は変えていない。`node --test "scripts/test/*.test.mjs"` は 19/19 通過（2026-09-23）。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 |
|---|---|---|---|---|
| R-01 | 矛盾 | 沈黙 × 委譲時（毎 plan） | PROCESS.md:103, 271-272 | 「judge が緑でも…」を Review Focus に書くが、SDD の task reviewer には Review Focus が渡らない |
| R-02 | 矛盾 | 沈黙 × plan ごと（G2 前はすべて） | PROCESS.md:175 / pointer:35, 55 | ledger の回収が SDD だけを対象にしている。executing-plans も同じ作業フォルダを消す |
| R-03 | 矛盾 | 沈黙 × 委譲時（Claude Code の毎 plan） | ROLE_BINDING.md:265, 269 / pointer:69 | 最終レビューに「最上位のセルをそのまま」渡すと、採用線で不採用の `fable` が座る |
| R-04 | 矛盾 | 沈黙 × plan ごと（G2 前） | PROCESS.md:133 / DECISIONS.md:48 | PoC は「テストを書かない」が、指定した経路（writing-plans → executing-plans）は TDD |
| R-05 | 矛盾 | 沈黙 × 委譲時（H を含む plan） | PROCESS.md:106 | 「M+H の task は SDD に載せない」を SDD は実行できない（plan の全 task を止まらず回す） |
| R-06 | 観測可能性 | 沈黙 × plan ごと | PROCESS.md:180 | LEARNINGS へ写す「L1 以上の Ruling」を ledger の上で判定できない |
| R-07 | 保証の過大 | 沈黙 × 委譲時 | PROCESS.md:541 | 「子には入口ファイルでなく brief が渡る」は未観測。子が pointer を読むと controller の手順（vault への append）を受け取る |
| R-08 | 矛盾 | 手間 × 毎セッション | pointer:69 / verify.md:13 | 「子のモデルは委譲のたびに格を明示」と、verify・vault-search の「モデルを継承」がぶつかる |
| R-09 | 矛盾（直し方の不足） | 沈黙 × 稀（L2・L3 時） | PROCESS.md:205-211 | 破棄して再生成しても、同じ plan で SDD を再開すると `complete` 行の task を飛ばす |
| R-10 | 欠落 | 沈黙 × 稀（L3 時） | PROCESS.md:100, 162-163 | 後退の BLOCKED トリガーが L2（§11）しか Global Constraints に載らない。L3 の検知が無い |
| R-11 | 観測可能性 | 沈黙 × 稀（ERP 試行） | PROCESS.md:474 / tasks/_LEDGER.md:50 | 撤退条件の「所要時間・人の介入回数」に記録する列が無い |
| R-12 | 値の散在・重複 | 沈黙 × 稀（モデル更新時） | .opencode/agent/*.md:4 / ROLE_BINDING.md:274, 305, 320 / scripts/README.md:196 | OpenCode のモデル値が ROLE_BINDING の写しで、同期の規則が 4 箇所にあり機械化されていない |
| R-13 | 重複 | 手間 × 委譲時 | PROCESS.md:23, 108, 287, 541 / DECISIONS.md:84 | SDD の dispatch の中身と L2 の規則を複数箇所で言い直している（R-01 の原因） |
| R-14 | 矛盾 | 手間 × 委譲時 | PROCESS.md:229, 554, 562 / verify.md:21 | `Run:` の意味が 2 つ（writing-plans = step ごとのテスト、template = verify.sh の入口） |
| R-15 | 欠落 | 手間 × 稀（L2 時） | PROCESS.md:287-297 | M+A の N 本を SDD にどう載せるか（並列禁止・ledger・一致率の記録）が決まっていない |
| R-16 | 冗長 | 手間 × 稀 | PROCESS.md:515, 523 | v4 の順序では ponytail をかけてよい差分が残らない |
| R-17 | 値の散在 | 手間 × 稀 | MASTER.md:34, 45 / PROCESS.md:109, 443, 600 | archive の対象（spec を含むか）と時点（完了時か G4 か）が文書で違う |

## 指摘

### R-01 「judge が緑でも守られた証拠にならない面」が reviewer に届かない
- 事実: 「「judge が緑でも守られた証拠にならない面」を controller が plan の Review Focus に書く。 reviewer が直接確かめる面であり、」PROCESS.md:271、
  「implementer と reviewer に渡るのは plan の Global Constraints と task 本文だけ。」PROCESS.md:108。SDD の task reviewer の入力は
  「the same brief file, the report file, and the review package — plus the global constraints」subagent-driven-development/SKILL.md:325-327。
  writing-plans の Review Focus は「for each line, add the test that pins it to the task that owns the code」writing-plans/SKILL.md:88-89（再読済）
- 具体例: 守った場合 = 「CSV の列順が変わっても取り込める」を task reviewer が差分で確かめる / 破った場合 = Review Focus に書いた面を task reviewer は一度も見ず、
  writing-plans の規則でテスト化もできない（定義上テストで証明できない面）ので、どの席も確かめないまま緑になる
- 正本: 意図は spec C 表（reviewer に確かめさせる）。置き場は SDD の仕組みで決まる → reviewer に確実に渡る Global Constraints
- 修正: PROCESS.md:103 の「judge が緑でも…」を Global Constraints の行に移し、Review Focus には「vault-search で引いた過去の失敗」だけを残す（書き換え ±0 行）。
  PROCESS.md:271 の「Review Focus に書く」を「Global Constraints に書く（task reviewer に原文で渡る）」に（±0 行）。spec C 表 141 行は「改訂」節に 1 行足す（+1 行）

### R-02 ledger の回収が executing-plans の経路で発火しない
- 事実: 「subagent-driven-development は最終レビューが clean になると作業フォルダを削除する。 その前に controller が回収する。」PROCESS.md:175、
  「SDD で plan を回したなら、`plans/<plan名>.ledger.md` の保存ファイルがあることを確かめる」pointer:55。executing-plans も
  「"Final review clean: delete this plan's workspace"」executing-plans/SKILL.md:87、「The workspace and ledger are shared with superpowers:subagent-driven-development」同:121（再読済）
- 具体例: 守った場合 = G2 前の plan を executing-plans で回し、Ruling の入った ledger が vault の `plans/` に残る / 破った場合 = pointer の条件「SDD で回したなら」に当たらないので確かめもされず、
  G2 前（全プロジェクトの最初の周回）の Ruling と `_LEDGER` の元データが作業フォルダごと消える
- 正本: PROCESS §3.2 の意図（「唯一の逆流経路」PROCESS.md:184）。superpowers 側は 2 スキルで ledger を共有している
- 修正: PROCESS.md:175、pointer:35、pointer:55 の「subagent-driven-development」「SDD で」を「subagent-driven-development または executing-plans」に（書き換え ±0 行）

### R-03 最終レビューの席に不採用のモデルが座る
- 事実: 「委譲のたびに、controller はこの表のセルをそのまま渡す。」ROLE_BINDING.md:265、「| claude-code | `sonnet` | `opus` | `fable` |」同:269、
  「| claude-code | `fable` | `claude-fable-5-1` | 不採用（誤棄却 1/3） |」同:286。pointer は「格 → モデルは vault の `AI/Context/ROLE_BINDING.md` §8.2」pointer:69（再読済）
- 具体例: 守った場合 = 最終レビューを `opus`（通過）で dispatch する（v4 の SDD 実行はそうした。plans/…ledger.md:26 の Ruling） / 破った場合 = SDD の
  「dispatch it on the most capable available model」subagent-driven-development/SKILL.md:193-194 に従い §8.2 の最上位セル `fable` を渡し、誤棄却のある reviewer が全ブランチを判定する。例外は §8.1 の 4（同:260）にあるが、pointer は §8.2 しか指さない
- 正本: ROLE_BINDING §8.1 の 4（ADR 2026-09-23_v4-sdd-model-selection 決定 4）
- 修正: pointer:69 の「§8.2」を「§8（reviewer 席は §8.1 の 4）」に（±0 行）。ROLE_BINDING.md:265 に「reviewer 席は §8.1 の 4 に従う」を足し、同じ内容の §8.1 の 4 の後半を参照に替える（vault 側。±0 行）

### R-04 PoC の「テストを書かない」と superpowers の TDD
- 事実: 「PoC 段階: 仕様が動くのでテストは負債になる。書かない代わりに委譲しない（executing-plans で controller が実装する）」PROCESS.md:133、
  「PoC 段階: テストを書かない。その代わり実装を委譲しない。」DECISIONS.md:48、同旨 START_HERE.md:120・CLAUDE.md:56-57。
  spec は「writing-plans のまま（テストも実装コードも plan に書く）」spec:30、「task の粒度、ステップ、TDD | superpowers」spec:66。executing-plans は「TDD is the per-task gate」executing-plans/SKILL.md:17（再読済）
- 具体例: 守った場合 = PoC でも plan にテストを書き、executing-plans が TDD で回す（委譲しないだけ） / 破った場合 = controller が PROCESS に従ってテストの step を飛ばし、executing-plans の完了条件を黙って満たさない。逆に TDD に従えば PROCESS と STD-E を黙って破る。どちらでも赤にならない
- 正本: spec（決定 5 と A 表の TDD 行）。PoC で本当にテストを持たないなら brainstorming の spike / bounded（plan を作らない経路）で回す
- 修正: PROCESS.md:133 を「PoC 段階: 実装を委譲しない（executing-plans）。テストは writing-plans の plan のとおり書く。テストを持たない探索は brainstorming の spike で回す」に（±0 行）。
  DECISIONS.md:48-50 の STD-E の「テストを書かない」を同じ趣旨に書き換え、START_HERE.md:120・CLAUDE.md:56-57 は STD-E への参照だけにする（−1 行）

### R-05 「M+H の task は SDD に載せない」を SDD は実行できない
- 事実: 「**M+H** = H を含む。plan に書いてよいが SDD に載せない（controller が実装する）。」PROCESS.md:106。SDD は
  「Execute all tasks from the plan without stopping.」subagent-driven-development/SKILL.md:17（再読済）
- 具体例: 守った場合 = H の task は別の plan に分け、controller が executing-plans で回す / 破った場合 = 同じ plan を SDD にかけると H の task も implementer に dispatch され、
  「H は委譲不可」（PROCESS §5.2）が黙って破られる。controller が途中で自分で実装すると SDD の review と ledger の外に出る
- 正本: PROCESS §5.2（H は委譲不可）。実行の仕方は superpowers の側に合わせる（plan 単位で経路を選ぶ）
- 修正: PROCESS.md:106 を「**M+H** = H を含む。SDD で回す plan には入れず、別の plan にして executing-plans で回す」に（±0 行）

### R-06 LEARNINGS へ写す「L1 以上」を ledger で判定できない
- 事実: 「→ L1 以上の Ruling と保留にした所見だけ LEARNINGS に 1 行ずつ append」PROCESS.md:180。SDD の Ruling の書式は
  「`Ruling: <what you decided> — <why> — <what it costs if wrong>`」subagent-driven-development/SKILL.md:23 で、層を持たない（再読済）
- 具体例: 守った場合 = どの Ruling を写したかを、ledger と LEARNINGS を並べて第三者が確かめられる / 破った場合 = controller の判断で選び、写さなかった Ruling が L0 だったのか漏れなのかを後から区別できない（v4 自身の ledger の Ruling 行も層を持たない。plans/…ledger.md:24-26）
- 正本: spec A 表（L1 以上だけ）。基準を ledger 上の文字で判定できる形にする
- 修正: PROCESS.md:180 を「`Task <N>: Ruling` のうち task N の `**Level:**` が L1 以上のもの、pre-flight の Ruling、`parked` の行を LEARNINGS に 1 行ずつ append」に（書き換え ±0 行）

### R-07 子が入口ファイルを読まないことは観測されていない
- 事実: 「子には入口ファイルでなく SDD の brief（plan の task 本文と Global Constraints）が渡る。」PROCESS.md:541。入口の本文は
  「このセッションは **controller（= ARCHITECT）**。」pointer:5、締めの手順は「`vault/projects/__PROJECT_NAME__/LEARNINGS.md` へ **append**」pointer:58（再読済）。
  spec F 表（spec:168-178）にこの挙動の観測は無く、SDD の 1 周試験の課題フォルダ（`C:\Dev\scratch\sdd-smoke*`）には `CLAUDE.md`・`AGENTS.md` が無かった
- 具体例: 守った場合 = 子の報告に vault への書き込みが一度も出ない（1 周を pointer 入りのコード repo で回して確かめる） / 破った場合 = 子が起動時に pointer を読み、自分を controller と読んで vault を読み回すか LEARNINGS に append する。PROCESS §1.2 の不変条件が機構なしで破られ、赤にならない
- 正本: spec F 表の書き方（未観測は未観測と書く）
- 修正: PROCESS.md:541 の後半を「子が入口ファイルを読むかは未観測（v4.0 のタグ前に、pointer を置いたコード repo で SDD を 1 周回して確かめる）」に書き換え（±0 行）。
  読むと分かったら pointer:5 の後ろに「subagent-driven-development の子として dispatch されたなら本書に従わず、brief だけに従う」を 1 行（+1 行。代わりに pointer:4 を削る −1 行）

### R-08 子のモデル：明示するのか継承するのか
- 事実: 「子のモデルは委譲のたびに格を明示する。」pointer:69、「model は意図的に指定していない（メイン会話のモデルを継承する）。」.claude/agents/verify.md:13、
  同旨 .claude/agents/vault-search.md:9（再読済）
- 具体例: 守った場合 = verify を最安の格で呼ぶ（スクリプトを 1 本走らせて要約するだけ） / 破った場合 = pointer の委譲節の直前の行が verify・vault-search を挙げているので、controller は「格を明示」をどちらに当てるか毎回迷う。継承なら controller の既定（ROLE_BINDING §2 の `effort: max`）でスクリプト実行を要約する
- 正本: 定義側（単変数の観測という記録された意図）。pointer の行は SDD の子に限る
- 修正: pointer:69 を「SDD の子（implementer・reviewer）のモデルは委譲のたびに格を明示する。…」に（±0 行）。R-03 と同じ行なので 1 回で直す

### R-09 破棄して再生成しても、SDD の再開が task を飛ばす（最終レビュー #4 の直し方の不足）
- 事実: 「git revert --no-edit <該当 task の最初の commit>^..<最後の commit>   # L2」PROCESS.md:208、「task ごとの開始 commit と commit 範囲は SDD の ledger（§3.2）にある。」同:211。
  SDD は「tasks with a `Task <N>: complete` line are DONE — do not re-dispatch them」subagent-driven-development/SKILL.md:142-143（再読済）
- 具体例: 守った場合 = spec・plan を直した後、再生成する task が新しく dispatch される / 破った場合 = 完了後に不可逆層の無条件検査が赤になって L2 が確定（PROCESS §3.1）、revert して plan を同じファイルのまま直すと、SDD は ledger の `complete` 行を見てその task を飛ばし、差分が打ち消されたまま次へ進む
- 正本: PROCESS §4（再生成する）。superpowers の再開規則は変えない
- 修正: PROCESS.md:211 の後ろに「直した plan は別のファイル名で保存する（SDD は plan ごとに作業フォルダを分けるので、旧 ledger の `complete` 行を引き継がない）」を 1 行（+1 行。代わりに PROCESS.md:217 の理由 3 を削る −1 行。DECISIONS.md:93 STD-H の理由と同文）

### R-10〜R-17

- **R-10** 事実: 「plan の各 task の `**Level:**` より上の階層に触れる必要が生じた時点がトリガー。」「implementer は BLOCKED で返す（plan の Global Constraints に 1 行。§2.2）。」PROCESS.md:162-163、
  その 1 行は「ARCHITECTURE §11 の要素に触れる変更は Level が L2 の task だけ。」PROCESS.md:100（再読済）。
  具体例: 守った場合 = GLOSSARY の語の意味を変える必要に気づいた implementer が BLOCKED で返す / 破った場合 = GC に L3 の行が無いので implementer は語彙を変えて DONE にし、L3 が fix round で直される。
  正本: PROCESS §3.1。修正: PROCESS.md:100 を「task の `**Level:**` より上の層（L2 = ARCHITECTURE §11、L3 = GLOSSARY の語・概念）に触れる必要が出たら BLOCKED で返す」に（±0 行）
- **R-11** 事実: 「所要時間（plan の承認 → merge できる状態）と人の介入回数は 1 件目では記録だけにし、3 件たまったら ERP `tasks/_LEDGER.md` の「経過」（準備 → 納品）と比べて」PROCESS.md:474、
  v4 の台帳の列は「| plan#task | gate | 宣言L | 実績L | Eval | fix round | 保留 | 一致率 | 結果 |」tasks/_LEDGER.md:50。ERP の台帳には「経過」列がある（vault proj-erp_mono_repo/tasks/_LEDGER.md:105）（再読済）。
  具体例: 守った場合 = 試行 3 件の所要時間と介入回数が台帳に並ぶ / 破った場合 = 置き場が無く会話に消え、spec E の「撤退条件を ERP のピンを上げる前に確定」ができない。
  正本: spec E 表。修正: tasks/_LEDGER.md:50 の「結果」列の書式に「`accepted 経過<分> 介入<回>`」を足す（1 行の書き換え ±0。列は増やさない）
- **R-12** 事実: 「model: deepseek/deepseek-v4-flash」.opencode/agent/sdd-cheap.md:4、同期の規則が ROLE_BINDING.md:274・305・320 と scripts/README.md:196 の 4 箇所（再読済）。
  具体例: 守った場合 = ROLE_BINDING の OpenCode 行を変えた日に、template と全コード repo の `.opencode/agent/*.md` が同じ値になる / 破った場合 = 既存のコード repo の写しが古い値のまま動き、`audit-binding.ps1` は §8.2 を読まない（ROLE_BINDING.md:306）ので赤にならない。
  正本: ROLE_BINDING §8.5 手順 4。修正: ROLE_BINDING.md:274・305 と scripts/README.md:196 の後半を §8.5 への参照に（−2 行）。template 側は scripts/test/layout.test.mjs に「`../vault` があれば §8.2 の OpenCode 行と `.opencode/agent/*.md` の `model:` が一致する」検査を 1 本（+8 行程度。代わりに上の −2 行）
- **R-13** 事実: 「implementer と reviewer には plan の Global Constraints と task 本文だけが渡る（§2.2）。」PROCESS.md:23、同旨 PROCESS.md:108・287・541。
  「不可逆層（L2）に触れる task は最上位の格に逃げず、M+A を必須とする（PROCESS §5.4.1）。」DECISIONS.md:84 は ROLE_BINDING.md:261「M+A は template PROCESS §5.4.1 だけが持つ」と同じ規則の写し（再読済）。
  具体例: 守った場合 = dispatch の中身は SDD の本文だけが持ち、PROCESS は §2.2 の 1 箇所で参照する / 破った場合 = SDD の実際の入力（report・review package・前 task の interface）とずれた要約が 4 箇所に残り、R-01 の見落としを生んだ。
  正本: superpowers（spec A 表）。修正: PROCESS.md:23 の 2 文目と PROCESS.md:541 の 2 文目を削る（−2 行）。DECISIONS.md:84 を「L2 の扱いは PROCESS §5.4.1」に（±0 行）
- **R-14** 事実: 「例外は受入コマンドの実行入口（`bash scripts/verify.sh`。§9.2）で、task の `Run:` に書く。」PROCESS.md:229、「plan が入口を固定し、子はそれを呼ぶだけ」PROCESS.md:562。
  writing-plans の `Run:` は「Run: `pytest tests/path/test.py::test_name -v`」「Expected: FAIL with "function not defined"」writing-plans/SKILL.md:120-121。
  verify.md は「plan の task の `Run:` に指定があればそれを」.claude/agents/verify.md:21（再読済）。
  具体例: 守った場合 = 各 task の最後の step の `Run:` が `bash scripts/verify.sh` / 破った場合 = verify に渡した `Run:` が 1 テストの pytest で、「受入判定の唯一の実体」を通らないまま PASS が返る。
  正本: writing-plans（`Run:` は step のコマンド）。修正: PROCESS.md:229 を「task の最後の step の `Run:` を `bash scripts/verify.sh` にする」に、verify.md:21・verify.toml:22 の「`Run:` に指定があれば」を「plan が指定した verify の入口」に（±0 行）
- **R-15** 事実: 「各 worktree で implementer を 1 本ずつ立てる（SDD の dispatch を worktree ごとに分ける）。」PROCESS.md:296。SDD は「Never dispatch multiple implementation subagents in parallel (conflicts).」subagent-driven-development/SKILL.md:282（再読済）。
  具体例: 守った場合 = N 本を順に dispatch し、採用した 1 本だけを plan のブランチに取り込み、一致率を ledger に `Task <N>: Ruling:` で残す / 破った場合 = 毎回 controller が並列の可否と review の対象を判断し、一致率は ledger にも台帳にも経路が無い。
  正本: PROCESS §5.4（A判定）。修正: PROCESS.md:296 の括弧を上の「守った場合」の 1 文に書き換え（±0 行）
- **R-16** 事実: 「同一の差分に整形とレビューの両方をかけない」PROCESS.md:515、「§8.2 の ponytail は SDD の reviewer が見ていない差分に限る」PROCESS.md:523、
  整形は「SDD の最終レビューの後に入るので、reviewer を通らない」PROCESS.md:490（再読済）。
  具体例: SDD の経路では reviewer が見ていない差分 = 整形の差分だけで、そこには §8.2 がかけるのを禁じる。かけてよい差分が残らない。
  修正: PROCESS.md:523 の括弧を削る（§8.2 自身の条件で足りる。±0 行）
- **R-17** 事実: 「| specs/・plans/（`*.ledger.md` を含む） | spec・plan・SDD ledger | **派生物（archive）** |」MASTER.md:34、「派生物: … （spec・plan・ledger）。完了したら archive」MASTER.md:45、
  「plan は寿命の短い派生物（G4 でまとめて `plans/_archive/` へ。§9.5）」PROCESS.md:109（再読済）。
  具体例: 守った場合 = G4 で `plans/` の完了分だけを移す / 破った場合 = MASTER に従って plan の完了ごとに spec まで移し、Obsidian の除外に入った spec を次の plan の `Spec:` が指す。
  正本: PROCESS §9.5（spec 決定 8 で spec は vault の正本）。修正: MASTER.md:34 を「plans/（`*.ledger.md` を含む）」に、MASTER.md:45 の括弧を「（plan・ledger）。G4 で archive」に（±0 行）

## 文書別の要約提案

| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| PROCESS.md | 615 | §1.2 vault 書き込み・§2.2 plan の追加規約・§3 層と §3.2 回収・§5 判定・§6 ゲート・§7 数値 | −3（R-13 の 2 行、R-09 の 1 行）。SDD の手順の言い直しをさらに探せば −10 前後 |
| scripts/pointer.template.md | 77 | vault の場所・読む順・工程の入口・締めの手順 | ±0（R-02・R-03・R-08 は書き換え） |
| DECISIONS.md | 159 | STD-A〜K の決定行 | −1〜−2（R-04・R-13） |
| scripts/README.md | 513 | 起動コマンド・適用条件表・superpowers の版・ベンダー更新 | −1（R-12） |
| vault ROLE_BINDING.md（読むだけ） | 330 | §8.1 原則・§8.2 表・§8.3 採用線・§8.5 手順 | −2（R-12）。§8.2 の注記を §8.1 の 4 へ参照化（R-03） |

## 優先 3 件（速度 > トークン > Eval）

1. R-01・R-05・R-04：plan を書くたびに踏む。Review Focus の置き場、H task の分け方、PoC のテストは、どれも plan の形を決める規約で、v4.0 の最初の plan から効く
2. R-02・R-06：学びの回路（pull 型の供給元）。executing-plans の経路で ledger が消えると、G2 前の Ruling が LEARNINGS に届かない
3. R-03：Claude Code の毎 plan の最終レビュー。pointer の 1 語（§8.2 → §8）で済む

v4.0 のタグ前に直すもの: R-01〜R-05、R-09（いずれも書き換えだけで、行数は増えない）。R-07 はタグ前に 1 周の観測で決着させる。

## 台帳の数

主題 24 / 重複 3 / 矛盾 9 / 観測不能 3 / 値の散在 2

前回記録（docs/DESIGN_REVIEW_2026-09-23_v4-spec.md、対象は spec）との照合: 10 件のうち 解消 8（R-01 vault-search.md:40・53、R-03 PROCESS.md:427・443、R-04 `executor` の記述なし、
R-06 PROCESS.md:473、R-07 scripts/README.md:172、R-08 PROCESS.md:612、R-09 scripts/README.md:164、R-10 PROCESS.md:82）/
一部再現 1（R-02：保存は観測できるようになったが、LEARNINGS への選別が観測できない → 今回 R-06）/ 消失 1（R-05：spec 内の文言で、規約本文に該当なし）。

## 対応（2026-09-23）

| ID | 対応 |
|---|---|
| R-01 | 修正（PROCESS.md、docs/superpowers/specs/2026-09-23-v4-superpowers-backbone-design.md） |
| R-02 | 修正（PROCESS.md、scripts/pointer.template.md） |
| R-03 | 修正（上書き: pointer は §8→§8.1 の 4 参照に一本化） |
| R-03（ROLE_BINDING） | vault 側は controller が修正 |
| R-04 | 修正（PROCESS.md、DECISIONS.md、START_HERE.md、CLAUDE.md、docs/superpowers/specs/2026-09-23-v4-superpowers-backbone-design.md） |
| R-05 | 修正（PROCESS.md） |
| R-06 | 修正（PROCESS.md） |
| R-07 | 修正（上書き: 未観測を明示し、pointer 冒頭に「子なら本書に従わない」を追加） |
| R-08 | 修正（上書き: pointer:69 を SDD の子限定の文言に） |
| R-09 | 修正（PROCESS.md） |
| R-10 | 修正（PROCESS.md） |
| R-11 | 修正（tasks/_LEDGER.md） |
| R-12 | 見送り — 検査が vault に依存するため。同期の手順は ROLE_BINDING §8.5 |
| R-13 | 修正（PROCESS.md、DECISIONS.md） |
| R-14 | 修正（PROCESS.md、.claude/agents/verify.md、.codex/agents/verify.toml） |
| R-15 | 修正（PROCESS.md） |
| R-16 | 修正（PROCESS.md） |
| R-17 | 修正（MASTER.md） |
