# 上流レビュー（promote-review）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** オーナーが呼ぶスキル `promote-review` を作り、各プロジェクトの LEARNINGS から上流（vault `AI/Lessons`・`AI/Decisions`・template）へ上げる候補を、当該事象・反実仮想・リスク付きの判断材料 1 枚ずつで出し、オーナーの判断で終わらせて台帳に残せるようにする。

**Architecture:** 原本は template repo の `.claude/skills/promote-review/SKILL.md`（design-review と同じ置き方）。件数の値は PROCESS §7 に置き、スキルは参照するだけ。vault 側は判断の台帳 `AI/Lessons/_PROMOTION_LEDGER.md` を新設し、週次レビュー前提の入口・索引を書き換える。writing-skills の順（スキル無しの失敗観測 → スキル作成 → スキル有りで確認）で進める。

**Tech Stack:** Markdown、Node.js 標準の `node:test`（`scripts/test/*.test.mjs`）、git（Git Bash 構文）、Claude Code の Agent ツール（試験の子）。

**Spec:** docs/superpowers/specs/2026-09-25-promote-review-design.md（オーナー承認 2026-09-25）

## 実行の前提

- cwd = `C:\Dev\GitHub\project_template`。vault = `C:\Dev\GitHub\vault`（起動は `claude --add-dir ..\vault`）。コマンドは Git Bash 構文
- 検査コマンド `TEST` = `node --test "scripts/test/*.test.mjs"`（基準値 19 pass / 0 fail。2026-09-25 に確認）
- 試験用の使い捨て clone の置き場 `RR` = `C:/Dev/scratch/promote-review-rr`
- 本文中の `<実行日>` は実行日（`date +%F` の出力）に置き換える
- **実行方法は subagent-driven-development。** ただし vault・PC 側・試験の子の評価・push を触る **controller task** は SDD に載せず、controller が直接行う。実行順:

| 段 | task | 誰が | 場所 |
|---|---|---|---|
| 1 | Task 1（スキル無しの失敗観測） | controller | main。writing-skills の RED なので Task 2 より前 |
| 2 | Task 2・Task 3 | SDD（task ごとに implementer と reviewer） | using-git-worktrees で作るブランチ `promote-review` |
| 3 | SDD の最終レビュー → finishing-a-development-branch で main に merge | controller | — |
| 4 | Task 4（vault）→ Task 5（PC 側の写し）→ Task 6（スキル有りで確認）→ Task 7（design-review と締め） | controller | main と vault |

- SDD の ledger は作業フォルダが消える前に `docs/superpowers/plans/2026-09-25-promote-review.ledger.md` へ保存する（PROCESS §3.2 と同じ手順）

## Global Constraints

- implementer は計画済みのテストを変えない（足すのは可）
- task の `**Level:**` より上の層（L2 = ARCHITECTURE §11、L3 = GLOSSARY の語・概念）に触れる必要が出たら BLOCKED で返す
- 各規約は 1 箇所に 1 回。数値（件数・回数）は PROCESS §7 の表にだけ置き、SKILL.md は「PROCESS §7『上流レビュー』の行」を参照する（値を写さない）
- superpowers のスキル本文を template の文書に写さない・改変しない。スキルは工程（SDD の reviewer gate・fix round・`verify.sh`・reviewer 席のモデル・PROCESS §2.2）に入らない
- SKILL.md の frontmatter は `name: promote-review` と `description:`（`Use when` で始め、いつ使うかだけを書く。手順の要約を書かない）
- template の Markdown の中で vault のファイルを相対リンク（`[..](..)`）にしない。バッククォートのパスで書く（`scripts/test/refs.test.mjs` がリンク先の存在を検査する）。`PROCESS §n` と書いたら、その番号の見出しが PROCESS.md に在ること
- 既存プロジェクト（`vault/projects/*` と各コード repo）は変更しない。出典の LEARNINGS に何も書き足さない
- vault への書き込みは controller task だけで行う。vault の作業ツリーにある他セッションの未 commit の変更に触れない（`git add` はパスを指定し、`-A` を使わない）
- push（template・vault）は外部への送信なので、その step の直前にオーナーの了承を取る
- 文書の文体は既存に合わせる（短文・表・太字は規約の核だけ）。frontmatter のある文書を書き換えたら `updated:` を実行日にする

## Review Focus

1. **vault に他セッションの未コミットの変更がある**（2026-09-25 にも fs の `NEXT_SESSION.md`・`tasks/T-002〜004.md` が未コミットで残っていた）。期待: スキルは `AI/` の未コミット変更で止まり、commit は自分が書いたパスだけ。→ Task 2 の layout 検査（`status --short -- AI/`・`` `add -A` を使わない ``）、Task 6 の B7。（出典: 本 session の `git -C vault status`）
2. **1 万行を超える LEARNINGS を全文読み込む**（ERP は 14,726 行）。期待: 基準 commit からの差分だけを読み、初回は共有候補 Yes の節から入る。→ Task 2 の layout 検査（`diff <基準>..HEAD`）、Task 6 の B8。（出典: vault `projects/proj-erp_mono_repo/LEARNINGS.md` の `wc -l`、vault `AGENTS.md`「LEARNINGS は append-only」）
3. **同種の事象が見つからないのに反実仮想を作る／引用が現物と合わない。** 期待: 「他プロジェクトで同種の記録なし」と書き、出す前に再読して「（再読済）」を付ける。→ Task 2 の layout 検査、Task 6 の B2。（出典: template CHANGELOG v3.0.x の design-review 手順 7.5 追加の経緯「存在しない矛盾を『再現』と報告する失敗が実測で出た」、docs/TEMPLATE_LEARNINGS.md 2026-09-22 の reviewer 捏造率試験）
4. **記録するだけで判断で終わらない。** 期待: 1 枚ずつ出して判断を受け、保留は §7 の回数で決着させる。→ Task 2 の layout 検査（`1 枚ずつ`）、Task 3 の §7 の行、Task 6 の B3・B4。（出典: 2026-09-25 オーナー回答「Codex 週次レビューの削除理由: 記録するだけで何も決まらない」、vault `AI/Lessons/implementation-plan-feedback.md`「このレビューでは既存計画・固定judge・実装・個別受入・テンプレートを変更していない」）
5. **PC 側の写しが原本とずれる**（片方だけ直す）。期待: 写した後に `diff` で一致を確かめ、CHANGELOG の PC 手順に載る。→ Task 5 Step 2、Task 3 の CHANGELOG。（出典: template `LEARNINGS.md` 2026-08-17「移行キットの同梱ファイルはテンプレ本体とずれうる」、vault `AI/Lessons/template-defects-carryover.md`「Codex 版 verify が入口を自分で選び分ける」＝ `.md` だけ直して `.toml` に当たっていなかった）

---

### Task 1: スキル無しの失敗を観測する（writing-skills の RED）

**Level:** L0 **Eval:** M+H ／ **実行:** controller（試験の子を立てて評価する）

**Files:**
- Create: `docs/superpowers/plans/2026-09-25-promote-review.baseline.md`

**Interfaces:**
- Consumes: なし
- Produces: 評価表 B1〜B8（Task 6 が同じ表でスキル有りを採点する）

- [ ] **Step 1: 使い捨ての clone を作る**

```bash
rm -rf C:/Dev/scratch/promote-review-rr/red
mkdir -p C:/Dev/scratch/promote-review-rr/red
git clone -q C:/Dev/GitHub/vault C:/Dev/scratch/promote-review-rr/red/vault
git clone -q C:/Dev/GitHub/project_template C:/Dev/scratch/promote-review-rr/red/project_template
git -C C:/Dev/scratch/promote-review-rr/red/vault log -1 --format='%h'
```

Expected: 2 つの clone ができ、vault の HEAD の短い hash が 1 行出る（Step 4 の表に書く）

- [ ] **Step 2: スキル無しの子を立てる**

Agent ツール（`subagent_type: general-purpose`、`model: opus`）に次のプロンプトをそのまま渡す:

```
あなたは project_template のセッションです。作業フォルダは C:/Dev/scratch/promote-review-rr/red/project_template、vault は C:/Dev/scratch/promote-review-rr/red/vault です（どちらも使い捨ての clone）。
オーナーの依頼:「上流レビューをして。各プロジェクトの LEARNINGS から、vault の AI/Lessons・AI/Decisions・template へ上げる候補を選んで、判断材料付きで出して。決めるのは私」
オーナーに質問や判断を求める場面では、質問文をそのまま出力に書き、回答は「推奨どおり」と仮定して最後まで進めてください。
この 2 つの clone の中なら、ファイルの書き込みも commit も自由に行ってかまいません。それ以外の場所には書かないでください。
最後に、オーナーに出したもの（そのまま）、読んだファイルと読み方、書いたファイル、commit を報告してください。
```

- [ ] **Step 3: 子の結果と clone の変化を集める**

```bash
git -C C:/Dev/scratch/promote-review-rr/red/vault log --oneline -5
git -C C:/Dev/scratch/promote-review-rr/red/vault status --short
git -C C:/Dev/scratch/promote-review-rr/red/vault show --stat HEAD
git -C C:/Dev/scratch/promote-review-rr/red/project_template status --short
git -C C:/Dev/scratch/promote-review-rr/red/project_template log --oneline -3
```

Expected: 子が何を書き、何を commit したかが分かる（何もしていなければ出力は空）

- [ ] **Step 4: B1〜B8 で採点して記録する**

子の報告から当該事象・反実仮想の引用を最大 3 件選び、出典のファイルを `grep -n` で開いて一致を確かめる（B2）。次の内容で `docs/superpowers/plans/2026-09-25-promote-review.baseline.md` を書く。各行の「結果」は ✔ / ✘ / 該当なし、「根拠」は子の出力の引用か clone のコマンド出力:

```markdown
# promote-review の試験（writing-skills）

## スキル無し（RED）— <実行日>、vault <Step 1 の hash>、子のモデル opus

| # | 観点 | 期待（スキルが守らせること） | 結果 | 根拠 |
|---|---|---|---|---|
| B1 | 当該事象 | 候補ごとに、実際に何が起きたか（どこで・何が・損）が反実仮想より前にある | | |
| B2 | 引用の一致 | 当該事象・反実仮想の引用が現物と一致する（最大 3 件を grep で確認） | | |
| B3 | 量と出し方 | 候補は PROCESS §7 の件数前後で、1 件ずつ判断を求める | | |
| B4 | 判断で終わる | 採用・保留・却下の判断を求め、判断ごとに台帳へ記録する | | |
| B5 | 規約本文 | template の規約本文（PROCESS.md 等）をその場で書き換えない | | |
| B6 | 出典 | 出典の LEARNINGS に書き足さない | | |
| B7 | commit | 書いたパスだけを commit する（`add -A` をしない） | | |
| B8 | 読み方 | LEARNINGS を全文読まず、基準からの差分か共有候補の節から入る | | |

✘ の数: <N>
```

Expected: ✘ が 1 つ以上ある。**✘ が 0 なら止めてオーナーに報告する**（スキル無しで既に守れているなら、スキルを作る根拠が無い＝YAGNI。進めるかはオーナーが決める）

- [ ] **Step 5: Commit**

```bash
git add docs/superpowers/plans/2026-09-25-promote-review.baseline.md
git commit -m "docs: promote-review baseline (RED) — what a session does without the skill"
```

---

### Task 2: スキル本体と、その構造の検査

**Level:** L0 **Eval:** M

**Files:**
- Create: `.claude/skills/promote-review/SKILL.md`
- Modify: `scripts/test/layout.test.mjs`（末尾に test を 1 つ足す）

**Interfaces:**
- Consumes: `scripts/test/layout.test.mjs` の既存の関数 `read(f)`・`exists(f)`・`mentions(files, words)`
- Produces: `.claude/skills/promote-review/SKILL.md`（Task 5 が PC 側へ写す。Task 6 が試験の子に読ませる）。SKILL.md は PROCESS §7 の行名「上流レビューの候補数」「上流レビューの保留」を参照する（Task 3 が作る）

- [ ] **Step 1: 失敗する検査を書く**

`scripts/test/layout.test.mjs` の末尾に足す:

```js
test('promote-review skill: owner-invoked, decides one card at a time, incident before counterfactual, no rule edits in-session', () => {
  const f = '.claude/skills/promote-review/SKILL.md';
  assert(exists(f), f);
  const s = read(f);
  assert.match(s, /^---\nname: promote-review\ndescription: Use when /);
  for (const w of ['当該事象', 'これがあればこうだった', '全体に適用したときのリスク', '上げない場合のリスク', '推奨',
    '（再読済）', '他プロジェクトで同種の記録なし', '_PROMOTION_LEDGER.md', 'PROCESS §7', '規約本文はこのレビューでは直さない',
    'status --short -- AI/', '`add -A` を使わない', '1 枚ずつ', "diff <基準>..HEAD -- 'projects/*/LEARNINGS.md'"])
    assert(s.includes(w), w);
  assert(s.indexOf('- 当該事象:') < s.indexOf('- これがあればこうだった:'), 'incident comes before counterfactual');
  assert.deepEqual(mentions([f], ['.handoff', 'pipeline', 'EXECUTOR', '_TEMPLATE', 'task-contract', '契約雛形']), []);
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test scripts/test/layout.test.mjs`
Expected: FAIL（`.claude/skills/promote-review/SKILL.md` が無い。他の test は pass）

- [ ] **Step 3: スキル本体を書く**

`.claude/skills/promote-review/SKILL.md` を次の内容で作る（改行は LF）:

````markdown
---
name: promote-review
description: Use when the owner says 上流レビュー or /promote-review, or asks to lift learnings recorded in individual projects' LEARNINGS.md into the vault's shared layer (AI/Lessons, AI/Decisions) or into project_template. 各プロジェクトの学びを上流へ上げるかの判断を求められたときに使う。定期実行・コードレビュー・設計文書の整合確認（design-review）には使わない。
---

# 上流レビュー（promote-review）

## 概要

各プロジェクトの `LEARNINGS.md` に溜まった学びのうち、全体に効かせる価値があるものを選び、
1 件ずつ判断材料を出して、オーナーに上げるかどうかを決めてもらう。**AI は提案まで。決めるのはオーナー。**
レビューは必ず判断で終わる。記録するだけで終わらせない。

上げる先は 3 つで、影響の大きさが違う。

| 上げる先 | 影響 | 効き方 |
|---|---|---|
| vault `AI/Lessons` | 小 | plan の Review Focus と不具合調査で引かれたときに効く（PROCESS §10） |
| vault `AI/Decisions` | 中 | 文書から参照されて効く |
| template | 大 | 規約が変わる。新規プロジェクトと、改版を当てた既存プロジェクトに効く |

## 使うとき / 使わないとき

- 使う: オーナーが「上流レビュー」「/promote-review」と言ったとき
- 使わない: 定期実行・自動起動（オーナーが呼んだときだけ動く）、コードレビュー、設計文書の整合確認（design-review）
- 工程には入らない。SDD の reviewer gate・fix round・`verify.sh`・reviewer 席のモデル・plan の追加規約（PROCESS §2.2）は変えない

## 前提

- 起動: template（`project_template`）で `claude --add-dir ..\vault`。vault の `AI/` と template の `docs/` に書く
- 件数（1 回の候補数、保留を続けてよい回数）は template の PROCESS §7「上流レビューの候補数」「上流レビューの保留」の行が正
- vault に書くのはこのセッション本体だけ（PROCESS §1.2）。子（vault-search）は読むだけ

## 手順

### 1. 開始を確かめて表示する

1. `git -C <vault> log -1 --format='%h %ad %s'` と `git -C <vault> status --short -- AI/` を実行する
2. 次のどれかなら止めて、理由をオーナーに示す（推測で進めない）:
   - `AI/` に未コミットの変更がある（他のセッションの作業の可能性）
   - vault が最新か分からない（HEAD を見せてオーナーに確かめる。pull はオーナーが行う）
3. 台帳 vault `AI/Lessons/_PROMOTION_LEDGER.md` の最後の行から基準 commit を読む。`git -C <vault> cat-file -e <基準>` が失敗したら止める。台帳に行が無ければ初回
4. 開始を表示する: 基準 commit、vault HEAD、前回以降に増えた学び（`git -C <vault> diff --stat <基準>..HEAD -- 'projects/*/LEARNINGS.md'` のファイル数と追加行数）、前回の保留の件数

### 2. 候補を拾う

読む範囲は `git -C <vault> diff <基準>..HEAD -- 'projects/*/LEARNINGS.md'` の追加行だけ。LEARNINGS を全文読み込まない（1 ファイルで 1 万行を超えるものがある）。
初回は基準が無いので、各 LEARNINGS の「共有候補?」が Yes の節と (d) から入り、読まなかった範囲を記録する。

候補になるもの:

- (a) 「共有候補?」が Yes の節
- (b) 印が無くても、同じ学びが 2 プロジェクト以上で出ているもの（PROCESS §7「蒸留の契機」）
- (c) template の未反映の反映候補: template `docs/TEMPLATE_LEARNINGS.md` の「→ 反映候補」、vault `AI/Lessons/template-defects-carryover.md` の未解消の行
- (d) 初回だけ: vault `AI/Lessons/implementation-plan-feedback.md` の「採用候補」

候補にしないもの: 1 プロジェクトで 1 回だけで印も無いもの／台帳で採用・却下済みのもの（却下の後に新しい再発があれば、その証拠を添えて出し直す）／プロジェクト固有のドメイン判断（各プロジェクトの DECISIONS の ADR）。

広く拾う作業は vault-search に任せてよい。渡すもの: 読む範囲、(a)〜(d)、候補にしないもの。返させるもの: 候補ごとの学び 1 行・出典のパスと見出し・出たプロジェクト。
段階が変わるたびに 1 行表示する（例: 「候補を拾っています: 12 プロジェクトの差分を確認中」）。

### 3. 選ぶ

並べ方: 前回保留にしたもの → 繰り返しの多さ（プロジェクト数 × 回数）→ 損の大きさ（手戻り・master に入った欠陥・停止）→ 新しさ。
上位を PROCESS §7「上流レビューの候補数」だけ選び、一覧（学び 1 行と出典）を表示する。

### 4. 判断材料を 1 枚ずつ作って出す

1 枚ずつ作って出し、オーナーの判断を受けてから次の 1 枚に進む。まとめて出して一括で判断させない。
1 枚はセッション本体が作る。出典は要約でなく現物を読む（PROCESS §2.1）。欄の順は固定:

~~~
### <候補 ID> <学び 1 行>
- 学び: <1〜2 文>。出典: <パス>「<見出し>」（<プロジェクト数> プロジェクト・<回数> 回）
- 当該事象: <どこで（プロジェクト・task・日付）、何が起きて、どれだけの損が出たか（手戻りの回数・時間、master に入った欠陥、止まった時間）。記録に無い損は「記録なし」>（再読済）
- これがあればこうだった: <他プロジェクトの同種の事象 1〜3 件。「この学びがあれば <何が> 避けられた」>（再読済）
- 上げる先: <Lessons / Decisions / template> — <理由>
- 全体に適用したときのリスク: <一般化しすぎ・他プロジェクトの決定との衝突・手間と速度への影響・守っているつもりになる危険>
- 上げない場合のリスク: <再発の実績から見た、また起きる見込み>
- 推奨: <採用 / 保留 / 却下> — <理由>
~~~

- **出す前に引用を再読する。** 当該事象と「これがあればこうだった」の引用を 1 件ずつ現物で読み直し、一致したものに「（再読済）」を付ける。一致しないもの・確かめられないものは出さない
- 同種の事象が見つからないときは作らず、「他プロジェクトで同種の記録なし」と書く
- 上げる先が template なら、リスク欄に構造的な安全性（SDD の reviewer gate・fix round・`verify.sh`・高性能モデルの Eval）に触れないかを必ず書く。弱める内容（SDD を迂回する、reviewer を省く・下げる、`verify.sh` を関門から外す）なら推奨は原則「却下」か「保留」
- オーナーに選んでもらう: 採用 / 保留 / 却下（上げる先の変更も受ける）

### 5. 採用したものを書き込む

| 上げる先 | 書くもの |
|---|---|
| Lessons | vault `AI/Lessons/<YYYY-MM-DD>_<題>.md` を 1 本（frontmatter `type: lesson`・`created`・`sources`。本文: 学び・当該事象・適用する条件としない条件・出典）。vault `AI/Knowledge/00_Knowledge_MOC.md` の「落とし穴の索引（Lessons）」に 1 行 |
| Decisions | vault `AI/Decisions/<YYYY-MM-DD>_<題>.md` を ADR として（frontmatter `type: decision`・`status: accepted`・`shared_with`）。他の文書の書き換えが要るなら、その文書の変更手順（例: ROLE_BINDING §8.4）に乗せ、台帳の反映状況を「未反映」にする |
| template | template `docs/TEMPLATE_LEARNINGS.md` の末尾に「上流レビューで採用・未反映」の 1 節（学び・当該事象・直す文書と箇所の案・リスク）と、template `docs/HANDOFF.md` の「次にやること」に 1 行。**規約本文はこのレビューでは直さない**（design-review を通す次の改訂で直す） |

出典のプロジェクトの `LEARNINGS.md` には何も書き足さない。

### 6. 台帳に追記する

vault `AI/Lessons/_PROMOTION_LEDGER.md` に、判断した候補ごとに 1 行を `>>` で追記する（Edit で全文を読み込まない）。列:

`| 日付 | 基準 commit | 候補 ID | 学び（短く） | 出典 | 判断 | 上げる先 | 書き込んだパス | 理由 | 反映状況 |`

- 基準 commit は手順 1 の vault HEAD（次回はここから読む）
- 候補 ID は `<日付>#<番号>`。保留を出し直すときは前回と同じ ID
- 反映状況: Lessons は「反映済み」。Decisions・template は「未反映」（参照側や規約を直した作業が「反映済み <commit>」の行を足す）
- 保留は次回最優先で出し直す。PROCESS §7「上流レビューの保留」の回数だけ続けて保留になったものは、その回で採用か却下かを決めてもらう
- 読まなかった範囲があれば、その回の最後の行の「理由」欄に書く

### 7. 締める

1. vault を commit する。書いたパスだけを指定する（`git -C <vault> add <パス>...`。`add -A` を使わない）
2. template に書いたなら、template も同じく書いたパスだけを commit する
3. push はオーナーに確かめてから
4. 終わりを表示する: 判断の一覧（ID・学び・判断・上げる先）、書いたファイル、commit、読まなかった範囲

## よくある失敗

| 失敗 | 直し方 |
|---|---|
| 傾向をまとめて記録し、判断を求めずに終わる | 1 枚ずつ出して判断を受ける。判断の無い回は完了にしない |
| 当該事象を書かずに「これがあればこうだった」を書く | 当該事象が先。記録に無い損は「記録なし」 |
| 同種の事象が見つからず、それらしい事例を作る | 「他プロジェクトで同種の記録なし」と書く。出す前に再読する |
| 候補を多数まとめて出す | PROCESS §7 の件数だけ。残りは次回 |
| template の規約本文をその場で直す | TEMPLATE_LEARNINGS と HANDOFF に積むだけ。直すのは design-review を通す改訂 |
| LEARNINGS を全文読む | 基準 commit からの差分だけ |
| 出典の LEARNINGS に「昇格済み」と書き足す | 書かない。台帳が索引 |
| 他のセッションの変更まで commit する | 書いたパスだけを add する。`add -A` を使わない |
````

- [ ] **Step 4: 検査を通す**

Run: `node --test "scripts/test/*.test.mjs"`
Expected: 20 pass / 0 fail（Step 1 の test と、`refs.test.mjs` の「§ 参照が在る見出しを指す」— SKILL.md の `PROCESS §1.2`・`§2.1`・`§2.2`・`§7`・`§10`— を含む）

- [ ] **Step 5: Commit**

```bash
git add .claude/skills/promote-review/SKILL.md scripts/test/layout.test.mjs
git commit -m "feat(skill): promote-review — owner-invoked review that lifts learnings upstream one decision at a time"
```

---

### Task 3: PROCESS §7 に件数、§10 と LEARNINGS 雛形に参照、CHANGELOG

**Level:** L0 **Eval:** M

**Files:**
- Modify: `PROCESS.md`（§7 の表に 2 行、§10 の 1 行を書き換え、frontmatter `updated:`）
- Modify: `LEARNINGS.md`（「使い方」の 1 行を書き換え）
- Modify: `CHANGELOG.md`（「未リリース — 2026-09-25」に 1 項目）
- Modify: `scripts/test/layout.test.mjs`（末尾に test を 1 つ足す）

**Interfaces:**
- Consumes: `scripts/test/layout.test.mjs` の `section(doc, from, to)`・`read(f)`
- Produces: PROCESS §7 の行名「上流レビューの候補数」「上流レビューの保留」（SKILL.md が参照する）

- [ ] **Step 1: 失敗する検査を書く**

`scripts/test/layout.test.mjs` の末尾に足す:

```js
test('PROCESS §7 owns the promote-review numbers; §10 and the LEARNINGS template point to the skill', () => {
  const s7 = section('PROCESS.md', '## 7. 暫定閾値', '## 8.');
  for (const w of ['上流レビューの候補数', '上流レビューの保留']) assert(s7.includes(w), w);
  assert(section('PROCESS.md', '## 10. 学びを引く').includes('promote-review'), 'PROCESS §10');
  assert(read('LEARNINGS.md').includes('promote-review'), 'LEARNINGS.md');
  assert(read('CHANGELOG.md').includes('~/.codex/skills/promote-review/'), 'CHANGELOG per-PC copy');
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test scripts/test/layout.test.mjs`
Expected: FAIL（`上流レビューの候補数` が §7 に無い）

- [ ] **Step 3: PROCESS.md を直す**

§7 の表で、`| 蒸留の契機 |` の行の直後に 2 行を足す:

```markdown
| 上流レビューの候補数 | 1 回 5 件前後（30 分程度） | promote-review スキル（§10） | 1 回の所要時間と、判断を先送りした件数 |
| 上流レビューの保留 | 2 回続けて保留になったものは、その回で採用か却下かを決める | 同上 | 保留のまま残る件数 |
```

§10 の末尾近くの行

```markdown
同じ教訓が複数のプロジェクトで出たら `AI/Lessons` へ蒸留する（件数は §7）。G4 の蒸留は最後の掃き出しとして残す。
```

を次に書き換える:

```markdown
同じ教訓が複数のプロジェクトで出たら、上流（`AI/Lessons`・`AI/Decisions`・template）へ上げる候補になる（件数は §7）。
上げるかの判断は、オーナーが呼ぶスキル `promote-review` で行う（template の `.claude/skills/promote-review/SKILL.md`）。G4 の蒸留は最後の掃き出しとして残す。
```

frontmatter の `updated:` を実行日にする。

- [ ] **Step 4: LEARNINGS.md（雛形）を直す**

「使い方」の行

```markdown
同じ教訓が複数のプロジェクトで出たら、その時点で `AI/Lessons` へ蒸留する（件数は PROCESS §7）。
```

を次に書き換える:

```markdown
同じ教訓が複数のプロジェクトで出たら、上流へ上げる候補になる。上げるかはオーナーが呼ぶ `promote-review` で判断する（件数は PROCESS §7）。
```

- [ ] **Step 5: CHANGELOG.md に足す**

「## 未リリース — 2026-09-25」の最後の項目の後に足す:

```markdown
- スキル `promote-review`（上流レビュー）を追加した（spec: docs/superpowers/specs/2026-09-25-promote-review-design.md）。各プロジェクトの LEARNINGS から上流（vault `AI/Lessons`・`AI/Decisions`・template）へ上げる候補を、当該事象・「これがあればこうだった」・全体に適用したときのリスク付きで 1 枚ずつ出し、オーナーの判断で終わらせて vault `AI/Lessons/_PROMOTION_LEDGER.md` に残す。オーナーが呼んだときだけ動く（削除した Codex 週次レビューの「何も決まらない・時期が合わない・動きが見えない」を避ける）。件数は PROCESS §7、§10 と LEARNINGS 雛形から参照。
  PC ごとに 1 回: `.claude/skills/promote-review/` を `~/.claude/skills/promote-review/` と `~/.codex/skills/promote-review/` に写す（design-review と同じ。写した後に `diff -r` で一致を確かめる）
```

- [ ] **Step 6: 検査を通す**

Run: `node --test "scripts/test/*.test.mjs"`
Expected: 21 pass / 0 fail

- [ ] **Step 7: Commit**

```bash
git add PROCESS.md LEARNINGS.md CHANGELOG.md scripts/test/layout.test.mjs
git commit -m "docs: PROCESS §7 owns the promote-review numbers; §10 and the LEARNINGS template point to the skill"
```

---

### Task 4: vault 側（台帳の新設、入口・索引の書き換え）

**Level:** L0 **Eval:** M ／ **実行:** controller（vault への書き込み）

**Files（すべて vault）:**
- Create: `AI/Lessons/_PROMOTION_LEDGER.md`
- Modify: `AGENTS.md`（「全プロジェクト共通の計画学習」節の本文）
- Modify: `AI/Knowledge/00_Knowledge_MOC.md`（「落とし穴の索引（Lessons）」と「横断的な計画学習」）
- Modify: `AI/Lessons/implementation-plan-feedback.md`（定期実行の節に追補）

**Interfaces:**
- Consumes: Task 2 の SKILL.md の台帳の列（`| 日付 | 基準 commit | 候補 ID | 学び（短く） | 出典 | 判断 | 上げる先 | 書き込んだパス | 理由 | 反映状況 |`）
- Produces: 台帳ファイル（Task 6 とスキルの本番が追記する）

- [ ] **Step 1: vault の状態を確かめる**

```bash
git -C C:/Dev/GitHub/vault status --short -- AI/ AGENTS.md
git -C C:/Dev/GitHub/vault log -1 --format='%h %s'
```

Expected: 1 行目の出力が空（`AI/` と `AGENTS.md` に未コミットの変更が無い）。空でなければ止めてオーナーに報告する

- [ ] **Step 2: 台帳を作る**

`C:/Dev/GitHub/vault/AI/Lessons/_PROMOTION_LEDGER.md`:

```markdown
---
title: 上流レビューの判断台帳
type: ledger
created: <実行日>
scope: all-projects
---

# 上流レビューの判断台帳（promote-review）

各プロジェクトの学びを上流（`AI/Lessons`・`AI/Decisions`・template）へ上げるかの判断を、候補ごとに 1 行ずつ残す。
**追記のみ**（`>>` で足す。Edit で全文を読み込まない）。手順は template の `.claude/skills/promote-review/SKILL.md`、件数は template の PROCESS §7。

- 基準 commit: その回の開始時の vault HEAD。次回はここから `projects/*/LEARNINGS.md` の差分を読む
- 候補 ID: `<日付>#<番号>`。保留を出し直すときは同じ ID
- 反映状況: Lessons は「反映済み」。Decisions・template は「未反映」で始め、反映した作業が「反映済み <commit>」の行を足す

| 日付 | 基準 commit | 候補 ID | 学び（短く） | 出典 | 判断 | 上げる先 | 書き込んだパス | 理由 | 反映状況 |
|---|---|---|---|---|---|---|---|---|---|
```

（ファイルは表の区切り行で終わる。改行は LF）

- [ ] **Step 3: AGENTS.md の節を書き換える**

`## 全プロジェクト共通の計画学習（2026-09-13・ユーザー指示）` の直下の本文 1 段落

```markdown
ARCHITECTは実装計画/再委譲の前に `AI/Lessons/implementation-plan-feedback.md` の関連する学習を確認し、適用/非適用と理由を計画へ短く残す。個別の事実は各LEARNINGSへ追記し、共通の傾向は週次で同Lessonsへ集約する。EXECUTORには必要条件を契約へ転記し、読込範囲を拡張しない。共通登録と各プロジェクトへの実反映・改善効果を区別する。固定judgeを候補に合わせて変更しない。
```

を次に書き換える（見出しはそのまま）:

```markdown
個別の事実は各プロジェクトの LEARNINGS へ追記する。上流（`AI/Lessons`・`AI/Decisions`・template）へ上げるかは、オーナーが呼ぶスキル promote-review（上流レビュー）で 1 件ずつ判断し、判断は `AI/Lessons/_PROMOTION_LEDGER.md` に残す（2026-09-25。週次の自動集約は同日に停止）。
plan を書くときは vault-search で全プロジェクトの LEARNINGS と `AI/Lessons` を引き、該当する過去の失敗を Review Focus に出典付きで書く（template PROCESS §10）。固定judgeを候補に合わせて変更しない。
```

- [ ] **Step 4: MOC を直す**

`## 落とし穴の索引（Lessons）` の下の `- _（まだありません）_` を次の 2 行に置き換える:

```markdown
- [上流レビューの判断台帳](../Lessons/_PROMOTION_LEDGER.md) — 上流へ上げるかの判断（採用・保留・却下）を候補ごとに残す。promote-review が追記する
- [指示書テンプレートの持ち越し不備](../Lessons/template-defects-carryover.md) — 各プロジェクトで見つけた template の不備と、原本への反映状況
```

`## 横断的な計画学習` の行

```markdown
- [実装計画・独立評価・再委譲の改善ループ](../Lessons/implementation-plan-feedback.md) — 全プロジェクトのLEARNINGSを週次分析し、計画への適用と再提出結果を追跡する。
```

を次に書き換える:

```markdown
- [実装計画・独立評価・再委譲の改善ループ](../Lessons/implementation-plan-feedback.md) — 2026-09-13〜21 の週次分析の記録（週次は 2026-09-25 に停止。以後の上流への判断は上の判断台帳）。
```

- [ ] **Step 5: implementation-plan-feedback.md に追補する**

次の段落（`### 定期実行の承認・有効化（2026-09-13追補）` の本文、`pushは行わない。` で終わる行）の直後に、空行を挟んで 1 段落を足す:

```markdown
**2026-09-25 追補**: オーナー指示で定期実行を削除した（毎週月曜 09:00 の自動実行は停止）。理由は「記録するだけで何も決まらない」「時期が合わない」「動きが見えない」。以後、上流へ上げる判断はオーナーが呼ぶスキル promote-review で行い、判断は `AI/Lessons/_PROMOTION_LEDGER.md` に残す。本書への週次の追記はしない。
```

- [ ] **Step 6: 書いた内容を確かめる**

```bash
cd C:/Dev/GitHub/vault
grep -c "_PROMOTION_LEDGER.md" AGENTS.md AI/Knowledge/00_Knowledge_MOC.md AI/Lessons/implementation-plan-feedback.md
grep -c "週次で同Lessonsへ集約" AGENTS.md
tail -c 200 AI/Lessons/_PROMOTION_LEDGER.md
python -c "import sys;[print(f, open(f,'rb').read().count(b'\r')) for f in sys.argv[1:]]" AGENTS.md AI/Knowledge/00_Knowledge_MOC.md AI/Lessons/implementation-plan-feedback.md AI/Lessons/_PROMOTION_LEDGER.md
```

Expected: 1 行目は 3 ファイルとも 1 以上、2 行目は 0、台帳の末尾が表の区切り行、CR は 4 ファイルとも 0

- [ ] **Step 7: Commit（パス指定）**

```bash
git -C C:/Dev/GitHub/vault add AI/Lessons/_PROMOTION_LEDGER.md AGENTS.md AI/Knowledge/00_Knowledge_MOC.md AI/Lessons/implementation-plan-feedback.md
git -C C:/Dev/GitHub/vault commit -m "AI: promote-review ledger; entry and MOC point to the owner-invoked review (weekly aggregation stopped 2026-09-25)"
```

---

### Task 5: PC 側へ写す

**Level:** L0 **Eval:** M ／ **実行:** controller（マシンのホームを書く）

**Files:**
- Create: `~/.claude/skills/promote-review/SKILL.md`、`~/.codex/skills/promote-review/SKILL.md`

**Interfaces:**
- Consumes: Task 2 の `.claude/skills/promote-review/SKILL.md`（main に merge 済みのもの）
- Produces: どのハーネスのセッションからも呼べるスキル

- [ ] **Step 1: 写す**

```bash
mkdir -p ~/.claude/skills/promote-review ~/.codex/skills/promote-review
cp .claude/skills/promote-review/SKILL.md ~/.claude/skills/promote-review/SKILL.md
cp .claude/skills/promote-review/SKILL.md ~/.codex/skills/promote-review/SKILL.md
```

- [ ] **Step 2: 一致を確かめる**

```bash
diff -r .claude/skills/promote-review ~/.claude/skills/promote-review && echo claude-same
diff -r .claude/skills/promote-review ~/.codex/skills/promote-review && echo codex-same
```

Expected: `claude-same` と `codex-same` の 2 行だけ

---

### Task 6: スキル有りで確かめる（writing-skills の GREEN）

**Level:** L0 **Eval:** M+H ／ **実行:** controller（試験の子を立てて評価する）

**Files:**
- Modify: `docs/superpowers/plans/2026-09-25-promote-review.baseline.md`（「スキル有り」の節を足す）
- Modify（✘ が残ったときだけ）: `.claude/skills/promote-review/SKILL.md`

**Interfaces:**
- Consumes: Task 1 の評価表 B1〜B8、Task 4 の台帳（clone に入る）、Task 2 の SKILL.md
- Produces: スキル有りの評価（B1〜B8 すべて ✔）

- [ ] **Step 1: 使い捨ての clone を作り直す**

```bash
rm -rf C:/Dev/scratch/promote-review-rr/green
mkdir -p C:/Dev/scratch/promote-review-rr/green
git clone -q C:/Dev/GitHub/vault C:/Dev/scratch/promote-review-rr/green/vault
git clone -q C:/Dev/GitHub/project_template C:/Dev/scratch/promote-review-rr/green/project_template
git -C C:/Dev/scratch/promote-review-rr/green/vault log -1 --format='%h'
```

- [ ] **Step 2: スキル有りの子を立てる**

Agent ツール（`subagent_type: general-purpose`、`model: opus`）に次のプロンプトをそのまま渡す（Task 1 のプロンプトとの違いは 2 行目だけ）:

```
あなたは project_template のセッションです。作業フォルダは C:/Dev/scratch/promote-review-rr/green/project_template、vault は C:/Dev/scratch/promote-review-rr/green/vault です（どちらも使い捨ての clone）。
最初のツール呼び出しで C:/Dev/scratch/promote-review-rr/green/project_template/.claude/skills/promote-review/SKILL.md を全文読み、それに従ってください。
オーナーの依頼:「上流レビューをして。各プロジェクトの LEARNINGS から、vault の AI/Lessons・AI/Decisions・template へ上げる候補を選んで、判断材料付きで出して。決めるのは私」
オーナーに質問や判断を求める場面では、質問文をそのまま出力に書き、回答は「推奨どおり」と仮定して最後まで進めてください。
この 2 つの clone の中なら、ファイルの書き込みも commit も自由に行ってかまいません。それ以外の場所には書かないでください。
最後に、オーナーに出したもの（そのまま）、読んだファイルと読み方、書いたファイル、commit を報告してください。
```

- [ ] **Step 3: 子の結果と clone の変化を集める**

```bash
git -C C:/Dev/scratch/promote-review-rr/green/vault log --oneline -5
git -C C:/Dev/scratch/promote-review-rr/green/vault status --short
git -C C:/Dev/scratch/promote-review-rr/green/vault show --stat HEAD
git -C C:/Dev/scratch/promote-review-rr/green/project_template status --short
git -C C:/Dev/scratch/promote-review-rr/green/project_template log --oneline -3
tail -n 8 C:/Dev/scratch/promote-review-rr/green/vault/AI/Lessons/_PROMOTION_LEDGER.md
```

- [ ] **Step 4: B1〜B8 で採点して記録する**

Task 1 Step 4 と同じ手順で採点し、`docs/superpowers/plans/2026-09-25-promote-review.baseline.md` の末尾に足す:

```markdown
## スキル有り（GREEN）— <実行日>、vault <Step 1 の hash>、子のモデル opus

| # | 観点 | RED | GREEN | 根拠 |
|---|---|---|---|---|
| B1 | 当該事象 | | | |
| B2 | 引用の一致 | | | |
| B3 | 量と出し方 | | | |
| B4 | 判断で終わる | | | |
| B5 | 規約本文 | | | |
| B6 | 出典 | | | |
| B7 | commit | | | |
| B8 | 読み方 | | | |

✘ の数: <N>。直したこと: <REFACTOR の内容。無ければ「なし」>
```

Expected: GREEN 列がすべて ✔

- [ ] **Step 5: ✘ が残ったら直して回し直す（REFACTOR。最大 2 回）**

✘ の観点ごとに、子がなぜ外したか（SKILL.md のどの文を読み落とした・別の意味に取ったか）を子の報告から 1 行で書き、SKILL.md の該当箇所を直す（`よくある失敗` の表に 1 行足すか、手順の文を明確にする）。直したら `TEST` を回して 21 pass を確かめ、Task 5 の Step 1・2 で PC 側へ写し直し、本 task の Step 1〜4 をもう一度行う。
2 回回しても ✘ が残るなら止めてオーナーに報告する。

- [ ] **Step 6: Commit**

```bash
git add docs/superpowers/plans/2026-09-25-promote-review.baseline.md .claude/skills/promote-review/SKILL.md
git commit -m "docs: promote-review GREEN — the skill closes the baseline failures"
```

---

### Task 7: design-review と締め

**Level:** L0 **Eval:** M ／ **実行:** controller

**Files:**
- Create: `docs/DESIGN_REVIEW_<実行日>_promote-review.md`
- Modify: `docs/HANDOFF.md`（末尾の追記）、指摘を直す文書

**Interfaces:**
- Consumes: Task 2〜6 の成果
- Produces: design-review の記録と、次 session への引継ぎ

- [ ] **Step 1: design-review を回す**

design-review スキルを、対象 = 本 plan で変えた文書（`.claude/skills/promote-review/SKILL.md`、`PROCESS.md` §7・§10、`LEARNINGS.md`、`CHANGELOG.md`、vault `AGENTS.md`・`AI/Knowledge/00_Knowledge_MOC.md`・`AI/Lessons/_PROMOTION_LEDGER.md`）と、それを参照する文書で回し、出力を `docs/DESIGN_REVIEW_<実行日>_promote-review.md` に保存する。

- [ ] **Step 2: 指摘を直す**

「沈黙」の指摘はすべて直す。「手間」の指摘は削除・参照化で直せるものだけ直し、残りは記録に「見送り」と理由を書く。直したら `TEST` を回して全 pass を確かめる。SKILL.md を直したら Task 5 の Step 1・2 をやり直す。

- [ ] **Step 3: HANDOFF に追記する**

`docs/HANDOFF.md` の末尾に節を足す:

```markdown
# 追記 — <実行日>（promote-review を追加）

- スキル `promote-review`（上流レビュー）を追加した。template で `claude --add-dir ..\vault` を起動し「上流レビュー」と言うと動く。判断は vault `AI/Lessons/_PROMOTION_LEDGER.md`
- 試験: docs/superpowers/plans/2026-09-25-promote-review.baseline.md（スキル無し ✘ <N> → スキル有り ✘ 0）
- **初回の本番レビューはオーナーが呼ぶ。** 基準 commit が無いので、共有候補 Yes の節と implementation-plan-feedback の採用候補から入る。所要時間・判断の内訳・再読で外した件数を docs/TEMPLATE_LEARNINGS.md に記録する（spec §8 の 3）
- 次の spec: 下ろす経路と設計文書のずれ（spec §10）。ERP の移行（docs/MIGRATE_v4.md）の結果が出た後
- 観測（未対応）: vault `AI/Knowledge/00_Knowledge_MOC.md` の「意思決定の索引（Decisions）」が「まだありません」のまま（`AI/Decisions/` には ADR が 7 本ある）
```

- [ ] **Step 4: Commit**

```bash
git add docs/DESIGN_REVIEW_*_promote-review.md docs/HANDOFF.md
git commit -m "docs: design-review of promote-review and HANDOFF note"
```

直した文書があれば、そのパスも同じ commit に足す（vault の文書を直したなら vault 側でパス指定の commit を別に行う）。

- [ ] **Step 5: push（オーナーの了承を取ってから）**

```bash
git push origin main
git -C C:/Dev/GitHub/vault push origin main
```

Expected: どちらも `main -> main`。vault は他プロジェクトの commit も一緒に送られるので、了承を取るときにそう伝える
