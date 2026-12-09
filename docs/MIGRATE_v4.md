---
title: MIGRATE_v4 — 既存プロジェクトを v4 の工程に移す
owner: Takeru
created: 2026-09-24
updated: 2026-09-27
status: active
executed_by: controller（= ARCHITECT）
scope: 1 プロジェクト（vault の projects/<name>/ とそのコード repo）
template_version: v4.0
---

# MIGRATE_v4 — 既存プロジェクトを v4 の工程に移す

最初の本移行（ERP、2026-09-25〜27）で出た直し案を 2026-09-27 に入れ（採否と理由は docs/MIGRATE_v4_FEEDBACK_2026-09-27.md）、
design-review（docs/DESIGN_REVIEW_2026-09-27_migrate-v4.md）を通して `active` にした。

**あなたは controller（= ARCHITECT）である。本書を上から実行する。**
起動用のプロンプトは「`C:\Dev\GitHub\project_template\docs\MIGRATE_v4.md` に従い、このプロジェクトを移行せよ」と、
プロジェクト固有の事情（進行中の作業・使うハーネス）を数行書くだけにする。手順をプロンプトに写さない。

**移行は任意（DECISIONS STD-K「既存プロジェクトは追従しない」は変わらない）。** オーナーがプロジェクトごとに決める。
移さないプロジェクトは v3 以前の工程のまま動く（ROLE_BINDING §1〜§7 と、この PC の Pipeline 一式を残してあるため）。

**ファイルを同梱しない。** 写す内容は template repo の `main` から取る。S0 で `main` の commit hash（以下 `<src>`）を MASTER に記録し、
以降はすべて `git show <src>:<path>` で取る（移行の途中で template が進んでも、写す元が動かない）。
同梱した写しは本体とずれ、丸ごと上書きでプロジェクト固有の記述を消しかけた前例がある（LEARNINGS 2026-08-17）。

---

## 0. 実行の規則

### 0.1 まず適用可否を判定する

次のいずれかに当たるなら**移行しない。** オーナーにそう報告して終わる。

- 直近 1 か月に作業が無く、再開の予定も無い → 移す手間が回収できない
- 残作業が 2 週間以内で終わる
- vault の `ARCHITECTURE.md` に `## 11. 不可逆層` で始まる見出しが無い（template v1.x 相当）→ L2 の判定が立たない。
  先に v2 の移行手順の S1（不可逆層の確定）を済ませるか、移さない

### 0.2 1 セッション = 1 段階

S0〜S5 を 1 セッションでまとめない。各段階の末尾で MASTER の「v4 移行」節（§0.9）を更新して commit し、`/clear` を勧めて止まる。
例外: S0 は調査なので、続けて S1 に進んでよい。

### 0.3 冪等

各段階の冒頭の**適用済み判定**を満たしていれば、その段階を飛ばす。

### 0.4 逸脱は推測で読み替えない

このプロジェクトの文書が、元にした template の版から手直しされていることがある（節番号のずれ、独自の節、削った節）。
本書の想定と違う構造を見つけたら、読み替えて進めず、止めてオーナーに報告する。

```
逸脱を検出しました。
- 文書: <ファイル名>
- 期待: <本書が想定する構造>
- 実際: <このプロジェクトの構造>
- 案: <読み替え 2 案と、それぞれの影響>
```

その構造をプロジェクトの ADR が決めていることがある（例: 節番号を振り直さない、と決めた ADR）。あれば報告に添える。
theirs（`<src>`）の形を採るなら、その ADR の見出しに `（Superseded by STD-K）` を付ける（削らない）。

### 0.5 遡及しない

終わった作業に v4 の plan・ledger・Level を後付けしない。移行前の task は `tasks/` と `.handoff/` の形のまま残す。

### 0.6 戻れる状態を先に作る

戻り点（S0）を打つ前に、何も書き換えない。

### 0.7 答えは本文で受け取る

オーナーの答え（承認・案の番号・「推奨どおり＋N 点」の N 点の本文）が、空欄・プレースホルダ・本文の無い参照のまま届いたら、推測で埋めずに聞き直す。
起動プロンプトに答えの欄を持たせると、差し込み忘れがそのまま届く。

### 0.8 S2〜S3 の間はほかのセッションを止める

S2 の冒頭から S3 の締めまで、このプロジェクトのほかのセッション（ほかのハーネス・端末のものを含む）を止める。
S2 で PROCESS の節が動き、S3 で入口が替わるまで、PROCESS と入口が食い違うため。S2・S3 のそれぞれで、書く前にオーナーに確かめる
（アプリのセッション一覧に、Codex や端末のセッションは出ない）。

### 0.9 記録の置き場

| 何を | どこに |
|---|---|
| 移行の状態（版・戻り点・`<src>`・各段階の commit hash・残る判断） | MASTER「現在地」に S0 で立てる「v4 移行」節。**移行のセッションは「現在地」の中ではこの節だけを上書きする**（トラック別の節などには触れない）。MASTER のほかの箇所は、S1・S2・S3 の操作が名指しした所だけを直す |
| 進行中の作業の行き先（S1） | MASTER「未解決事項」。移行が S5 で閉じるまで消さない（決着した項目を消す規約のプロジェクトでも） |
| オーナーの判断 | S0〜S2 の分（仕分け・§0.4 の答え）は S2 で ADR 1 本にまとめる。S3 の入口の置き換えの判断は S3 で ADR を 1 本足す |
| 詰まった点 | このプロジェクトの LEARNINGS と、template 用の直し案（template への書き込みは template のセッションで行う） |

---

## S0 — 棚卸しと戻り点

**適用済み判定**: コード repo に `pre-v4`、vault に `<name>-pre-v4` のタグがある → S1 へ

### 操作

1. 現在の版を読む: vault の各文書の frontmatter `template_version` を列挙する。値が文書ごとに違ってよい（そのまま記録する）。
   先頭の UTF-8 BOM を落として読む（落とさないと `^---` の判定が外れ、「版なし」に見える）
2. 手直しの量を測る: **`PROCESS.md` だけ**を測る（S2 で三方向で組み直すのはこれだけ）。
   作業ツリーでなく index 同士（LF）で比べる。Windows で `core.autocrlf=true` だと作業ツリーは CRLF で、全行が差になる

   ```bash
   # <scratch> は作業用の一時フォルダ。<template> のタグを全部試す
   git -C <vault> show HEAD:projects/<name>/PROCESS.md > <scratch>/ours.md
   for t in $(git -C <template> tag -l 'v*'); do
     git -C <template> show "$t:PROCESS.md" > <scratch>/base.md 2>/dev/null || continue
     echo "$t $(diff <scratch>/base.md <scratch>/ours.md | grep -c '^[<>]')"
   done
   ```

   frontmatter の版で差が最小にならないとき、またはその差が ours の行数の半分を超えるときは、元にした版の記録が当てにならない。§0.4 で報告する。
   MASTER・DECISIONS・LEARNINGS・ARCHITECTURE など内容の文書は測らない（雛形との差がそのまま中身なので、必ず半分を超える）
3. 進行中の作業を列挙する: vault の `tasks/T-*`（未 close のもの）、コード repo の `.handoff/`、未 merge のブランチ、残っている worktree。
   契約の無い作業も拾う: MASTER「現在地」の各節（トラック別の節を含む）が指す次の作業と、契約の無い計画文書（`_PLAN_*` など）
4. 戻り点を打つ（**push まで**）

   ```bash
   git -C <code repo> tag pre-v4 && git -C <code repo> push origin pre-v4
   git -C <vault> tag <name>-pre-v4 && git -C <vault> push origin <name>-pre-v4
   ```

   vault は全プロジェクトで 1 つの repo なので、タグ名にプロジェクト名を入れる
5. MASTER「現在地」に「v4 移行」節を立てる（§0.9）: 移行前の版（1 の結果）、戻り点のタグ名 2 つ、手直しの量（2 の結果）、写す元 `<src>`（template `main` の commit hash）

### 締め

1〜3 の結果と §0.4 の報告をオーナーに見せ、S1 の仕分け（進行中の作業をどうするか）の承認を取る。

---

## S1 — 進行中の作業の仕分け

**適用済み判定**: S0 で列挙した進行中の作業すべてに、MASTER「未解決事項」か LEDGER の行で行き先が書いてある → S2 へ

進行中の作業は**途中で工程を替えない。** どちらの規則で作ったかが分からなくなる。1 件ずつ次のどれかにする。

| 行き先 | いつ | 何をする |
|---|---|---|
| 旧工程で終える | 残りが小さい、受入の途中 | 移行はその作業が close するまで S2 に進まない |
| 止める | 当面再開しない | 契約があれば LEDGER に `parked` の行を足す（宣言の列は契約の frontmatter から写し、実測の列は `-`）。`.handoff/<T-xxx>/` はそのまま残す |
| v4 で作り直す | 着手前か、ほぼ手付かず | 契約を close（`superseded`）し、S4 で spec・plan から起こす |

契約の無い作業（トラックの次の一手・計画文書）は LEDGER に載せない（task 単位の台帳で、宣言の列が埋まらない）。行き先は MASTER「未解決事項」にだけ書く。

### 締め

仕分けをオーナーに見せて承認を取り、MASTER「未解決事項」に行き先を書く（§0.9。移行が閉じるまで残す）。

---

## S2 — vault 側の文書

**適用済み判定**: vault の `PROCESS.md` の frontmatter が `template_version: v4.0` → S3 へ

書く前に、ほかのセッションが止まっていることをオーナーに確かめる（§0.8）。

### 操作

1. **PROCESS.md を三方向で組み直す**（丸ごと上書きしない）
   - base = 元にした版の `PROCESS.md`（S0 の 2）、ours = このプロジェクトの `PROCESS.md`、theirs = `<src>` の `PROCESS.md`。
     3 本とも `git show` で取り出し、LF 同士で比べる（S0 の 2 と同じ理由）
   - ours − base（このプロジェクトが足した・直した部分）を列挙し、1 件ずつ「theirs でも要る / theirs が同じことを持つ / theirs と衝突する」に分ける。
     「同じことを持つ」には、theirs のどの節がその目的を満たすかを書く（この一覧をオーナーへの報告と LEARNINGS に残す）
   - 次の 3 つは「衝突する」に数える: 節番号が theirs とぶつかる（入口・MASTER の「PROCESS §n」の参照が壊れる）／
     theirs が書き換えた節の上に載った追記／古い役割モデル（v3 の EXECUTOR・契約・`.handoff/`）の語で書かれた独自の節
   - theirs に「要る」ものだけを足す。「衝突する」ものは §0.4 で報告する。
     独自の節を移すときの既定の案は「逐語で移し、見出しの番号だけを変える。語の書き直しは別の作業にし、MASTER『v4 移行』節の残る判断に書く」
   - 検証: 仕上がりと theirs の差の行数（`diff theirs final | grep -c '^[<>]'`）が、「要る」と判定した部分の行数と合う（合わなければ何かが漏れたか、紛れ込んだ）。
     数え方: 足した行は 1 行、置き換えた行は `<` と `>` の 2 行
   - 節番号を動かしたら、その番号を参照している箇所（入口・MASTER・契約雛形。追記の文書と過去の plan は除く）の一覧をここで作る。張り替えは S3 で入口と一緒に行う
2. **DECISIONS.md**: STD-K をファイルの末尾に足す（DECISIONS は追記の文書なので、先頭の STD の並びには挿さない）。
   本文は `<src>` の DECISIONS から写し、「既存プロジェクトは追従しない」の文は「<日付> に v4 へ移行（MIGRATE_v4）」に替える。
   このプロジェクトが STD-J を持っていれば、見出しに `（Superseded by STD-K）` を付ける（削らない）。
   S0〜S2 のオーナーの判断を ADR 1 本にまとめて足す（§0.9）
3. **tasks/_LEDGER.md**: 列を `<src>` の `tasks/_LEDGER.md` の見出しに揃える（Eval・fix round・保留）。既存の行は書き換えない。見出しの下に「<日付> から v4 の列」と 1 行。
   LEDGER が自前の列体系の切り替えの規約（区切り行を置いて新しい表を始める、など）を持つなら、それに従う
4. **フォルダ**: `specs/`・`plans/`・`plans/_archive/` のうち無いものを作り、`.gitkeep` を置く（git は空のフォルダを追跡しない。`new-project.ps1` と同じ）。
   移行前の試行で `plans/` が既にあることがある。Obsidian の除外設定に `projects/<name>/plans/_archive/` を足すようオーナーに伝える
5. **MASTER.md**: 文書一覧に `specs/`・`plans/` の行を `<src>` の MASTER から写す。ROLE_BINDING の参照を §8（v4 系）にする。`template_version: v4.0`
6. **GLOSSARY.md** が無ければ、止めて報告する（L3 の判定が立たない）

`ARCHITECTURE`・`PATTERNS`・`GLOSSARY`・`PROJECT`・`CLAUDE` の本文は変えない。v4 は工程の層だけを替える。

### 締め

vault を commit する（このプロジェクトのフォルダだけを pathspec で指定する）。hash を「v4 移行」節に書く。

---

## S3 — コード repo 側

**適用済み判定**: コード repo の `CLAUDE.md` が「このセッションは **controller（= ARCHITECT）**」を含む → S4 へ

書く前に、ほかのセッションが止まっていることをオーナーに確かめる（§0.8）。

### 操作

1. **入口**: `CLAUDE.md` と `AGENTS.md` を `<src>` の `scripts/pointer.template.md` で置き換える（`__PROJECT_NAME__` を置換。2 本は同じバイトにする）
   - 置き換える前に、旧入口のプロジェクト固有の行（起動コマンド、固有の禁止事項、トラックの運用など）を列挙し、
     1 件ずつ行き先の案（vault の `CLAUDE.md`／プロジェクトの PROCESS の固有の節／pointer の固有の欄／捨てる）を付けてオーナーに聞く
   - pointer と逆のことを言う行（セッションの区切り・pull の担い手・worktree の可否など）は、行き先を聞く前に §0.4 で報告する
   - 行き先ごとに、移した規則が読まれる場面を確かめる。pointer は vault の `CLAUDE.md` を初回と仕様が変わったときにしか読ませず、
     継続セッションは MASTER の「現在地」と「未解決事項」だけを読む。SDD の子には plan しか渡らない。
     足りなければ、毎回読ませたい道しるべ（数行）を pointer の固有の欄（`<!-- local:start -->` と `<!-- local:end -->` の間）に置き、
     子に要る規則は「plan の Global Constraints へ写す」とプロジェクトの PROCESS に書く（Global Constraints を dispatch のたびに別に渡すのは PROCESS §2.2）
   - S2 で作った参照の一覧を張り替える（入口の分は置き換えで消える）
2. **.gitignore**: `.superpowers/` と `.claude/worktrees/` を足す
3. **旧工程のファイルを外す**: `.claude/agents/pipeline-*.md`、`.claude/workflows/pipeline-workflow.js`、`.claude/skills/pipeline/`、
   `.codex/`・`.opencode/` の同類（例 `.opencode/agent/pipeline-*.md`）。`pre-v4` タグから戻せるので削除してよい。
   外すファイルを参照している文書（契約雛形など）を grep で拾い、張り替えるか残すかを決める。
   **追跡済みの `.handoff/` は消さない**（LEARNINGS などがリンクする恒久記録のことがある）。消してよいのは未追跡の残骸だけ
4. **v4 の配布物を足す**: `.claude/agents/verify.md`・`.codex/agents/verify.toml` は `<src>` の版を土台にし、
   このプロジェクトが測って直した差（maxTurns・環境の節など）だけを足す。置き換える前に `<src>` と diff を取り、差を 1 件ずつオーナーに見せる。
   OpenCode を使うなら `.opencode/agent/sdd-*.md`。
   v4.4.1 以降は、配布物の一覧 `scripts/harness-files.txt`（Codex のターン上限 hook を含む）の各パスを `<src>` から写す（verify の 2 つは上のとおり差を足す）。`.codex/hooks.json` か `.codex/hooks/subagent-turn-cap.ps1` を足した・置き換えたら APPLY_RELEASE §2.4 の 6（Codex の ④ をオーナーが確かめるまで Codex で SDD を使わない）
5. `bash scripts/verify.sh` が移行前と同じ結果になることを確かめる（工程のファイルしか触っていないので、変わったら何かを壊している）
   - **書き換えの前に**（HEAD が `pre-v4` と同じで、作業ツリーがクリーンなうちに）1 回走らせて記録し、書き換えの後に同じ環境変数で走らせ、PASS の行と終了コードを比べる
   - 失敗した step しか出さない形なら、SKIP を黙って通しうる子を単体でも回す
   - ほかのセッションに verify を走らせない（使い捨ての DB などの名前が固定で、同時に走ると互いを壊すことがある）

### 締め

コード repo を commit する（push はオーナーに確認してから）。S3 で vault に書いたもの（移した規則・参照の張り替え・ADR・「v4 移行」節の hash）は、
vault でこのプロジェクトのフォルダだけを pathspec で指定して commit する。
報告に「S2・S3 の間に開いていたセッションは古い入口を文脈に持つ。再開せず、新しく始める」と書く。

---

## S4 — v4 での最初の 1 件

**適用済み判定**: MASTER「現在地」に「移行後 1 件目」の plan 名があり、その `.ledger.md` が `plans/` にある → S5 へ
（移行前に試行として v4 で回した plan の ledger は数えない）

1. 次の作業を 1 件選ぶ。選ぶ前に確かめる:
   - その作業がほかのトラック・セッションの持ち物に入るなら、それが止まっていること
   - plan に固有名詞（製品型番など）が載るなら、PROCESS §2.2 のデータ越境の自己点検を plan を書く前にかけ、子をどの格（送り先）で回すかをオーナーに確かめたこと

   MASTER の「v4 移行」節に「移行後 1 件目: <plan 名>」と書いてから、brainstorming → writing-plans → subagent-driven-development（G2 前なら executing-plans）→ finishing で回す。
   plan には PROCESS §2.2 の追加規約を載せ、承認前に dry-run する（§2.2。ERP で隔離の検査が拒否した形: 環境変数で起動を変える前置き `PYTHONPATH=… python`・複合コマンド・heredoc）
2. ledger を回収し（PROCESS §3.2）、`tasks/_LEDGER.md` に task ごとに 1 行
3. 詰まった点を、このプロジェクトの LEARNINGS と、template の `docs/TEMPLATE_LEARNINGS.md` 用の文案に書く（template への書き込みは template のセッションで行う）

### 締め

未 push の commit を「v4 移行」節に並べ、S5 に入る前に push するかをオーナーに聞く（push するまで、この PC の外では移行後の状態を取り出せない）。

---

## S5 — 締めと戻し方の確認

1. **戻し方の確認**: 捨てる worktree で、下の「戻し方」の表のコマンドを当てる。確かめること（当てたパス = 表のコマンドに書いたパス）:
   - 当てたパスと戻り点の差（`git diff --stat <tag> -- <当てたパス>`）に出るのが、移行で足したファイル（コードの `.opencode/agent/sdd-*.md` など）だけ
   - 当てたパスの外に、当てる前からの差が変わらない（業務の commit が残る）

   vault では必ず worktree を切る（vault は共有 repo で、main にほかのプロジェクトの未 commit の差分があり得る。main でブランチを切ると巻き込む）。
   済んだら worktree とブランチを消す。
   （ERP では 2026-09-27 に、clone して `pre-v4` で `verify.sh` が通ることも確かめた。以降の移行では行わない）
2. MASTER の「v4 移行」節を移行後の状態で上書きする（戻り点のタグ名は残す）
3. オーナーに報告: 移行前の版、仕分けの結果、S4 の所要時間と詰まった点、戻り点、未 push の commit

---

## 戻し方

戻り点のタグの後ろには、移行の commit だけでなく、並行トラックの作業と S4 で回した業務の commit も乗る。
**タグへ丸ごと戻す（`git checkout pre-v4 -- .`、`checkout <tag> -- projects/<name>/`）と、それらも消える**（ERP の S5 で実測）。
戻すのは工程の層だけにする。

| 戻すもの | 手順 |
|---|---|
| コード repo | `git -C <code repo> checkout pre-v4 -- CLAUDE.md AGENTS.md .gitignore .claude/ .codex/ .opencode/` |
| vault のこのプロジェクト | `git -C <vault> checkout <name>-pre-v4 -- projects/<name>/PROCESS.md`（S3 で張り替えた契約雛形などがあれば一緒に）。移行以外の変更も乗る文書（MASTER など）の参照は、S2 で作った一覧を逆にたどって手で戻す。追記の文書（DECISIONS・LEARNINGS・LEDGER）は戻さず、DECISIONS に「v4 から戻す」ADR を足して STD-K に Superseded の印を付ける |
| マシン側 | 何もしない（Pipeline 一式と ROLE_BINDING §1〜§7 は、最後の旧工程プロジェクトが無くなるまで残す） |

当てる前に、`git log <tag>..HEAD -- <当てるパス>` に移行の commit だけが出ることを確かめる。ほかの commit が出たら、その変更を戻した後に当て直すかを先に決める。
`checkout <tag> -- <path>` は移行後に足したファイル（`plans/`・`specs/`・`.opencode/agent/sdd-*.md`）を消さない。旧工程はそれらを読まないので残してよい。

## 中断・再開

どの段階で止まっても、次のセッションは本書を上から読み、各段階の適用済み判定で現在地を決める。
S2 と S3 の途中で止まったときは、その段階の操作を最初からやり直す（commit 前なら `git restore` で戻してから）。
