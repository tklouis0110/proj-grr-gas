---
title: 下ろす経路と設計文書のずれ — template の改版を既存プロジェクトへ当てる手順（APPLY_RELEASE）と定点観測（drift）
created: 2026-09-28
status: 承認済み（オーナー、2026-09-28）
scope: project_template（CHANGELOG の当て札、docs/APPLY_RELEASE.md、scripts/drift.mjs とその試験）、vault の AI/Context/TEMPLATE_DRIFT.md。既存プロジェクトの文書は本書では変えない（ERP への最初の適用は v4.2 の後の別セッション）
basis: 2026-09-27〜28 の brainstorming（オーナーとの対話）、promote-review spec §10、docs/MIGRATE_v4.md（active）、docs/MIGRATE_v4_FEEDBACK_2026-09-27.md、docs/TEMPLATE_LEARNINGS.md 2026-09-27、vault 24 プロジェクトの実測と ERP での三方向マージの試験（§8）
review: docs/DESIGN_REVIEW_2026-09-28_apply-release-spec.md（R-01〜R-05 を本書に反映済み）
next: writing-plans で実装計画
---

# 下ろす経路と設計文書のずれ — APPLY_RELEASE と drift

> **位置づけ**: 本書は promote-review spec（docs/superpowers/specs/2026-09-25-promote-review-design.md）§10「範囲外（次の spec）」の設計。
> 実装計画は本書を正として writing-plans で作る。規約本文（PROCESS・pointer）は本書では変えない。

## 0. 目的と決定の記録

**目的**: template の改版（例: v4.1 で PROCESS に入れた上流レビュー #1・#5・#14）が既存プロジェクトに**届く道**を作り、
どのプロジェクトに何が届いていないかを**見える**ようにする。今は CHANGELOG が「v4.0 から v4.1 への差分を当てる手順は次の spec で作る」と書いたまま、
v4 系のプロジェクト（ERP）でも PROCESS に #1・#5・#14 が 0 件（2026-09-27 実測）。

2026-09-27〜28 の brainstorming でオーナーが決めたこと:

| # | 論点 | 決定 |
|---|---|---|
| 1 | ERP の v4.1 の差分 | 今は手で当てない。本書の手順の最初の本番にする（ERP で近く plan を書く予定が無いため） |
| 2 | 当てる単位 | **版を単位に当て、版の中の項目ごとに採否を記録する**（MIGRATE_v4_FEEDBACK と同じ形）。丸ごと当てる案（promote-review だけ断れない）と、項目をばらばらに当てる案（版の番号が意味を失う）は採らない |
| 3 | 観測の契機 | **版を出すときと、オーナーが呼んだとき**。定期実行はしない（2026-09-25 に削除した週次レビューの「時期が合わない」を避ける） |
| 4 | 観測表の置き場 | vault `AI/Context/TEMPLATE_DRIFT.md`（書き直す文書）。template には置かない（プロジェクト名の一覧が template に載り、プロジェクト側から見えにくい） |
| 5 | プロジェクト側の記録 | 判断は DECISIONS に**当てた版ごとに ADR 1 本**、状態は PROCESS の `template_version` だけ。MASTER に進行中の節は作らない |
| 6 | 当て札の置き場と粒度 | CHANGELOG の版の節。v4.1 なら 7 項目 |
| 7 | 版として保管 | 当てる中身は**タグを打った版だけ**から取る（`git show <tag>:<path>`）。未リリースの commit は当てない。本書の成果物も v4.2 として刻んでから使う |
| 8 | 後から書く当て札 | 中身はタグから、当て札は main の CHANGELOG から読む。読んだ main の hash を ADR に残す（v4.1 の当て札は v4.1 のタグより後に書くため） |
| 9 | 手順と観測の中身 | §3・§4・§5 をセクションごとに承認（「1 セッション 1 版」「独自の量が保たれるかの検査」「MASTER 行数を参考列に」を含む） |

**前提（変えないもの）**: DECISIONS STD-K「既存プロジェクトは追従しない」。当てるのは任意で、オーナーがプロジェクトごとに決める。
v2 以前のプロジェクトが v4 に来る道は MIGRATE_v4 で、本書はそれを置き換えない。

## 1. 範囲

含む:
- CHANGELOG の各版の節に「既存プロジェクトへの当て札」の表（§2）。v4.1 の分は遡って書く
- 手順書 `docs/APPLY_RELEASE.md`（§3）。v4 系のプロジェクトに版を 1 つずつ当てる。controller が上から実行する
- 観測スクリプト `scripts/drift.mjs` と試験 `scripts/test/drift.test.mjs`（§4・§5）。出力は vault `AI/Context/TEMPLATE_DRIFT.md`
- CHANGELOG 冒頭（タグの規約の行の隣）に「版コミットとタグの後に drift を 1 回回す」の 1 行
- v4.2 としての版コミット（本書の成果物を刻む）

含まない（§9）:
- 既存プロジェクトへの実際の適用（ERP の v4.0→v4.1 は v4.2 の後の別セッション）
- v2 以前のプロジェクトの移行（MIGRATE_v4）
- コード repo の観測（vault プロジェクトとコード repo の対応表が無い）
- 規約本文（PROCESS・pointer）の変更

## 2. 当て札（CHANGELOG）

**形**: 各版の節の末尾に `### 既存プロジェクトへの当て札` を置き、1 行 1 項目の表にする。

| 列 | 中身 |
|---|---|
| ID | `<版>-<連番>`（例 `v4.1-1`）。一度振ったら変えない |
| 内容 | 1 行の要旨と出典（上流レビューの ID など） |
| 当てる先 | ファイル（`vault:PROCESS.md`・`vault:MASTER.md`・`code:CLAUDE.md` の形）と節 |
| 確かめる行 | **当てる先のファイルごとに 1 つ**の固定文字列（grep -F で数える）。前の版のそのファイルで 0 件、この版で 1 件以上 |

- 載せないもの: template 自身にしか関係しない変更（`POINTER_CLAUDE.md`・`scripts/test/`・`docs/`）と、PC ごとに 1 回で済む作業（スキルの写し。CHANGELOG の既存の「PC ごとに 1 回」の注記のまま）
- 当て札は後から足し・直してよい（決定 8）。直したら ID は変えず、内容と確かめる行を直す

**v4.1 の当て札（本書で書く中身）**。確かめる行の件数は 2026-09-28 に v4.0・v4.1 のタグで実測した（§8）:

| ID | 内容 | 当てる先と確かめる行 |
|---|---|---|
| v4.1-1 | #5 Global Constraints を task-brief と別のファイルにし、implementer と reviewer の両方に渡す | `vault:PROCESS.md` §2.2 `Global Constraints は task-brief と別のファイル`／`code:CLAUDE.md` 工程節 `Global Constraints を task-brief と別に渡す`（pointer には PROCESS と同じ文字列が無い） |
| v4.1-2 | #14 承認前の dry-run（実装と同じ隔離の中で回す） | `vault:PROCESS.md` §2.2 `plan の自己点検に 1 項目足す（dry-run）`／`code:CLAUDE.md` 工程節 `dry-run` |
| v4.1-3 | #1 新しく足す検査は壊した写しで赤を確かめる | `vault:PROCESS.md` §5.3 `壊した写しで 1 回` |
| v4.1-4 | 上流レビュー（§7「蒸留の契機」の意味の変更と 2 行、§10 の参照、pointer の Review Focus に AI/Lessons） | `vault:PROCESS.md` §7・§10 `上流レビューの候補にする`／`code:CLAUDE.md` `AI/Lessons` |
| v4.1-5 | §7 撤退条件（v4）の確定 | `vault:PROCESS.md` §7 `2 plan 続いたら` |
| v4.1-6 | pointer 末尾の固有の欄 | `code:CLAUDE.md` `local:start` |
| v4.1-7 | MASTER の文書一覧に `specs/` 行 | `vault:MASTER.md` `\| specs/ \|` |

## 3. 当てる手順（docs/APPLY_RELEASE.md）

**起動**: 「`C:\Dev\GitHub\project_template\docs\APPLY_RELEASE.md` に従い、このプロジェクトに v<版> を当てよ」と固有の事情を数行。手順をプロンプトに写さない（MIGRATE_v4 と同じ）。
**1 セッション 1 版。** 2 版以上遅れていれば古い版から順に、版ごとに新しいセッションで当て、ADR と commit を分ける。

### 0. 可否と前提

- **今の版**が**当てる版の 1 つ前のタグ**であることを確かめる。今の版は、DECISIONS に「当てる」ADR があればその版、無ければ観測と同じ測り方（§4）での PROCESS の実測の最近版。
  frontmatter の版と今の版が違えば止めて報告する（MIGRATE_v4 §0.4 の形式）。ADR を優先するのは、採らない項目が多いと当てた後も実測の最近版が前の版のまま残りうるため
- vault とコード repo の `git status`・`git log -3` を見る。当てる間はそのプロジェクトのほかのセッションを止める（入口と PROCESS が途中で変わる）。当てる前に開いていたセッションは、終わった後に再開せず新しく始める
- template の main の hash を `<src>` として控える（当て札はここから読む。中身は `<前の版>`・`<版>` のタグから読む）

### 1. 採否

- 当て札の各行に、その行の差分（`git diff <前の版> <版> -- <ファイル>` の該当 hunk）と、プロジェクトの現物での確かめる行の件数を添えてオーナーに出す
- 状態は 3 つ: **採る**／**既に在る**（現物で確かめる行が既に 1 件以上。そのプロジェクトが出どころの項目など）／**採らない**（理由を書いてもらう）
- 答えが空欄・プレースホルダなら書かずに聞く（MIGRATE_v4 §0.7）

### 2. 当てる

- 対象は当て札の「当てる先」に出るファイルだけ
- **規約の文書（`vault:PROCESS.md`、`code:CLAUDE.md`・`code:AGENTS.md`）は三方向マージ**: base = `<前の版>:<path>`、theirs = `<版>:<path>`、ours = 現物。
  BOM と CRLF をそろえて比べ、書き戻すときは元の改行・BOM に戻す。pointer は base・theirs の `__PROJECT_NAME__` を new-project.ps1 と同じ規則で置き換えてから比べる。`AGENTS.md` は `CLAUDE.md` と同じ本文にし、`diff` 0 を確かめる
- **書き直す文書（`vault:MASTER.md`）はマージしない。** 当て札の内容を、プロジェクトの表や節の形に合わせて手で入れる
- **frontmatter は theirs を採らない**（template 自身の `status: template` などが入る）。上げるのは 4 の PROCESS の `template_version`・`updated` だけで、**他の文書（手で直した MASTER を含む）の `template_version` は触らない**（MIGRATE_v4 S0 と同じく文書ごとに違ってよい。状態は PROCESS の版だけ）
- 衝突の解き方:
  - **位置の衝突**（独自の節がマージの位置の後ろにある、固有の欄の印の名前が違う）→ theirs の文を同じ意味の位置に置き、**ours 側の独自の節は残す**。1 件ずつ ADR に 1 行
  - **意味の衝突**（プロジェクトが同じ行を書き換えていた）→ 止めて報告する（MIGRATE_v4 §0.4）
- 採らない行は、その hunk を外す。既に在る行は触らない

### 3. 確かめる

- **確かめる行の件数**: 採る・既に在る行は 1 件以上、採らない行は 0 件。当てる先のファイルごとに数える
- **独自の量**: 三方向マージした文書ごとに、frontmatter を除いて、当てる前の `diff(現物, <前の版>)` の `<`・`>` 行（L0 行、その数 L0）と、
  当てた後の `diff(現物, <版>)` の `<`・`>` 行（L1 行、その数 L1）を出す。**L0 行と L1 行を並べ替えて突き合わせ、増えた行・消えた行のすべてを
  「採らない項目」「既に在る項目」「位置の衝突の解き方」のどれかに 1 行ずつ帰属させる。** 帰属しない行が 1 行でもあれば先に進まない。
  既に在る項目は、プロジェクトの文言が theirs と同じなら差が減り（ERP の PROCESS の v4.1-5: 315→313）、違えば theirs の行の分だけ増える（ERP の入口の v4.1-6: 7→8）ので、数の式では判定しない。
  独自の節を衝突の片側ごと捨てると、帰属しない行が大量に出る（§8 の試験で 315→24）
- コード repo で `bash scripts/verify.sh` を当てる前と同じ HEAD の条件で 1 回ずつ走らせ、結果が同じことを確かめる（入口だけの変更なので変わらないはず）

### 4. 記録

- DECISIONS に ADR を 1 本。見出しは固定の形:
  `ADR-<番号>: template v<版> を当てる（採る <ID…>／既に在る <ID…>／採らない <ID…>）（<日付>）`。
  本文に `<src>`、各行の状態と採らない理由、衝突の解き方、L0・L1。ADR 番号は書く直前に pull して取る
- PROCESS の `template_version` を `v<版>` に、`updated` を当日に上げる
- vault はパスを指定して commit（`git commit -- <パス>`）、コード repo も commit。push はオーナーに聞いてから

### 戻し方

当てた commit が触った工程の層のパス（当てる先のファイル。DECISIONS は除く）だけを、当てる前の commit から checkout する。
ADR は消さず、`ADR-<番号>: template v<版> の当て込みを戻す（<日付>）` を 1 本足す（追記の文書から行を消さない。MIGRATE_v4 の戻し方と同じ考え方）。
`template_version` は前の版に戻す。

## 4. 定点観測（scripts/drift.mjs → vault AI/Context/TEMPLATE_DRIFT.md）

**起動**: `node scripts/drift.mjs --vault <vault のパス>`。template repo の中で走らせる（タグを `git show` で読む）。出力ファイルを上書きし、vault にはパスを指定して commit する。
**契機**: 版コミットとタグの後に 1 回（CHANGELOG 冒頭の 1 行）、ほかはオーナーが呼んだとき。Node にするのは、Windows・Mac・WSL で同じ結果を出すため（git-bash の sed が CR を落とす罠を避ける）。

**測り方**:
- 対象は vault の `projects/*/` のディレクトリ（zip などのファイルは数えない）
- 比べる文書は PROCESS だけ（MIGRATE_v4 S0-3。内容の文書は差分を測らない）。BOM を落とし、CRLF を LF にし、**frontmatter を除いて**比べる（§3 の 3 の L0・L1 と同じ数え方。frontmatter は `updated` などプロジェクトごとに必ず違う）
- 比べる相手は `^v\d+(\.\d+)*$` に当たるタグのうち `PROCESS.md` を持つもの（`archive/…` のタグは除く）
- 差は行の差分の `<`・`>` 行の数。最小のタグを「実測の最近版」とし、その値を「独自の量」とする。同点なら新しいタグを採り、`=` を付ける

**表の列**（行はプロジェクト名の順）:

| 列 | 出し方 |
|---|---|
| プロジェクト | ディレクトリ名 |
| 書いてある版 | PROCESS の `template_version`。PROCESS が無ければ他の文書で最も多い値に「（PROCESS なし）」 |
| 実測の最近版（独自の量） | 上の測り方。PROCESS が無ければ `—` |
| 最新版との差 | 最新タグの PROCESS との差の行数 |
| 当てた版 | DECISIONS の見出し `template v<版> を当てる` のうち最も新しい版（後に `の当て込みを戻す` があればそれを除く）。無ければ `—` |
| 食い違い | 書いてある版が「今の版」（当てた版があればそれ、無ければ実測の最近版）と違えば ⚠ |
| 届いていない項目 | 今の版が v4 系のときだけ。今の版より新しい版の当て札の ID のうち、ADR の見出しに出ないもの |
| MASTER 行数 | 参考。表の頭に template の MASTER の行数も書く |

**表の頭**: 測った日、template と vault の HEAD の hash、最新タグ、書いてある版と実測の分布（件数）。
**決定性**: 同じ入力（2 つの HEAD）なら同じ出力（LF・BOM なし・日付以外は同じバイト）。

**今の値の例**（2026-09-28 の実測、§8）: ERP は「書いてある版 v4.0、実測 v4.0（315）、最新版との差 330、届いていない項目 v4.1-1〜7」。
proj-A（v2.4.1 → 実測 v2.5（0））・proj-gantt_pm（v2.4.1+5f272fe → v2.5（22））・proj-xbar-r-excel（v2.0 → v2.1（68））に ⚠。

## 5. 試験と受入

**drift.mjs**（`node --test "scripts/test/*.test.mjs"` に載る）:
- 実際のタグから合成したプロジェクトで: v2.3 の PROCESS そのまま → v2.3（0）／同じ中身に BOM と CRLF → v2.3（0）／frontmatter だけ v2.4.1 に書き換え → ⚠／ADR の見出しに `template v4.1 を当てる` → 当てた版 v4.1、届いていない項目は空／同じ ADR で PROCESS の中身は v4.0 のまま（採らない項目が多い場合）・frontmatter は v4.1 → ⚠ が付かない／その後に `の当て込みを戻す` の ADR → 当てた版 `—`
- **当て札の判別力**: CHANGELOG の当て札の各行・各ファイルについて、確かめる行が `<前の版>:<ファイル>` で 0 件、`<版>:<ファイル>` で 1 件以上（code: は `scripts/pointer.template.md`、vault: は同名の template のファイルで数える）
- 新しく足す検査なので PROCESS §5.3（#1）に従い、壊した写しで 1 回、狙った理由で赤になることを確かめて記録する（例: BOM を落とす処理を外す → BOM の試験が赤。当て札の確かめる行を前の版にも在る文字列に替える → 判別力の試験が赤）
- 陽性対照: 変えていない写しで同じ経路を走らせて緑（exit 0）

**APPLY_RELEASE.md**: 最初の本番は ERP の v4.0→v4.1（v4.2 を出した後の別セッション）。受入:
- 当て札の 7 行すべてが確かめる行の件数で判定できる（見込みは採る v4.1-1〜4、既に在る v4.1-5〜7。§8）
- 独自の量の突き合わせで帰属しない行が 0（見込みは PROCESS 315→313 で動いた 2 行が v4.1-5、入口 7→8 で動いた 3 行が v4.1-6。frontmatter を除いた値）
- verify.sh の結果が当てる前と同じ
- 出た直し案は MIGRATE_v4 と同じく FEEDBACK の文書で 1 件ずつ採否を決め、手順書を `draft` から `active` にする

## 6. 変更するファイル

| repo | パス | 変更 |
|---|---|---|
| template | `CHANGELOG.md` | v4.1 の節に当て札（§2。v4.1 の既存の文は書き換えない）。冒頭に drift の 1 行と、「既存プロジェクトは追従しない」の後に「当てるなら docs/APPLY_RELEASE.md（任意）」。v4.2 の節（本書の成果物と APPLY_RELEASE への参照。当て札は「既存プロジェクトに当てる項目なし」と書く） |
| template | `docs/APPLY_RELEASE.md` | 新規（§3）。`status: draft` |
| template | `scripts/drift.mjs` | 新規（§4） |
| template | `scripts/test/drift.test.mjs` | 新規（§5） |
| template | `scripts/README.md` | drift の 1 行 |
| template | `VERSION` | v4.2 |
| template | `docs/HANDOFF.md` | 次にやること（ERP に v4.1 を当てる） |
| vault | `AI/Context/TEMPLATE_DRIFT.md` | 新規（drift の初回の出力） |

## 7. リスク

- **三方向マージの片側を丸ごと採ると独自の節が消える**（§8 で実測）。§3 の 3 の独自の量の突き合わせ（行の帰属）で止める
- **当て札の確かめる行が弱い**と、当てていないのに「在る」と数える。§5 の判別力の試験で、前の版で 0 件であることを CHANGELOG の全行について常に確かめる。ただし現物の独自の文に同じ文字列がたまたま在る場合は拾えない（1 の採否で hunk と並べて見せるのはそのため）
- **frontmatter の版を信じると外す**（12 件中 3 件が実測と違う）。可否（§3 の 0）も観測も、frontmatter でなく今の版（当てる ADR、無ければ実測の最近版）で判定する
- **観測表が古くなる**: 版を出すときに回すので、版の合間の変化（プロジェクト側の編集）は反映されない。必要ならオーナーが呼ぶ
- **ERP の DECISIONS は 3 トラックが採番する**: ADR 番号は書く直前に pull して取る

## 8. 実測（2026-09-27〜28、scratchpad。どのファイルも書き換えていない）

- **版の分布**（vault 24 プロジェクト、PROCESS の frontmatter）: PROCESS なし 12（他の文書は v1.0〜v1.5）、v2.x 10、v4.0 2（ERP・proj-notion-pm-tool。後者は 2026-09-28 時点で未コミット）
- **frontmatter は物差しにならない**: ERP は PROCESS だけ v4.0 で他の 10 文書は v1.5。template 自身も PROCESS は中身が v4.1 で `v4.0`、MASTER は `v3.0`
- **実測の最近版**（BOM・CRLF をそろえ frontmatter を除き、全 `v*` タグの PROCESS と比べた。同点は 0 件）: proj-A v2.5（0）、proj-gantt_pm v2.5（22）、proj-xbar-r-excel v2.1（68）、proj-fs_mono_repo v2.3（141）、proj-production-control-short-term v2.3（0）、v2.1 の 5 件 v2.1（4〜17）、ERP v4.0（315）、proj-notion-pm-tool v4.0（9）。
  frontmatter を含めると ERP は 319 で、§3 の式と数が合わなくなる（→ 観測も frontmatter を除く）
- **ERP の PROCESS に v4.0→v4.1 を三方向マージ**: #1・#5・#14 の 3 hunk はそのまま入った。衝突 3（frontmatter／§7 の上流レビューの行／§10 の末尾。ERP は §10 の後に §11〜13 を持つ）
  - §10 の末尾の衝突を「theirs を採る」で解くと §11〜13 が消え、独自の量（frontmatter 除く）が 315→24。theirs の文を置いて ours の §11〜13 を残すと 313
  - 差の 2 行は §7 の撤退条件の行で、ERP には v4.1 の文が既にあった（v4.1-5 は ERP の試行が出どころ）→「既に在る」の状態が要る
- **ERP の入口に v4.0→v4.1 を三方向マージ**（`__PROJECT_NAME__` を置き換えた後）: 独自の量 7 行（`erp-local` の欄）。衝突 1（v4.1 の空の `local` の欄と `erp-local` の欄）。
  ours の欄を残して解くと 7→8（v4.1 の空の欄の 2 行が増え、空行 1 行が消える）。既に在る項目で差が増えるので、§3 の 3 は数の式でなく行の帰属で判定する（design-review R-01）
- **ERP の MASTER**: `specs/` の行を既に持つ（文言は ERP のもの）。表は ERP が書き直しているので、マージでは衝突になる（→ §3 の 2 で MASTER はマージしない）
- **確かめる行の判別力**: PROCESS の 5 つの文字列は v4.0 で 0 件・v4.1 で 1 件。pointer の `dry-run`・`AI/Lessons`、MASTER の `| specs/ |` も v4.0 で 0・v4.1 で 1。pointer に `Global Constraints は task-brief と別` は無い（→ ファイルごとに確かめる行を置く）

## 9. 範囲外

- 既存プロジェクトへの実際の適用（ERP は v4.2 の後の別セッションで、本書の受入を兼ねる）
- v2 以前のプロジェクトを v4 へ移すこと（MIGRATE_v4）。観測表に載せるだけ
- コード repo の pointer のずれの観測（vault プロジェクトとコード repo の対応表を作るなら別の spec）
- 内容の文書（MASTER の書式・行数）を template に寄せること。観測は行数を参考に出すだけ

## 次 session（writing-plans）への注意

- plan は PROCESS §2.2 の追加規約に従う（Global Constraints を別ファイルで両方に渡す、承認前の dry-run を実装と同じ隔離の中で、Level・Eval 行、Review Focus）
- 2026-09-28 の上流レビュー 3 回目（`82790c4`、template に採用・未反映 3 件: PROCESS §5.3 ×2、pointer）が v4.2 までに反映されたら、v4.2 の当て札はその項目を持つ（本書の §6 の「当てる項目なし」を書き換える）
- drift.mjs は vault を読むだけ。vault への書き込み（出力と commit）は controller が行う
