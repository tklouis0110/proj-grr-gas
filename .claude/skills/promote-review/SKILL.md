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

- 起動: template（`project_template`）で `claude --add-dir <vault>`（`<vault>` は手順 1 の `node scripts/pending-work.mjs --template` が 1 行目に出す場所）。vault の `AI/` と template の `docs/` に書く
- 件数（1 回の候補数、保留の上限）は template の PROCESS §7「上流レビューの候補数」「上流レビューの保留」の行が正
- vault に書くのはこのセッション本体だけ（PROCESS §1.2）。子（vault-search と、手順 2 の Workflow の子）は読むだけ

## 手順

### 1. 開始を確かめて表示する

1. 次を実行する:
   - template で `node scripts/pending-work.mjs --template`（R3 の候補・上流レビューの候補の数・週次の集約の止まり。出た行は手順 1 の表示に添え、R3 の候補はこのレビューの議題に足す）
   - `git -C <vault> log -1 --format='%h %ad %s'`
   - `git -C <vault> status --short -- AI/`
   - template で `git status --short -- docs/HANDOFF.md docs/TEMPLATE_LEARNINGS.md`
2. 次のどれかなら止めて、理由をオーナーに示す（推測で進めない）:
   - `node scripts/pending-work.mjs --template` の 1 行目が `pending-work: vault <場所>` でない（vault が見つからない・2 つある。`<vault>` が決まらない）
   - vault の `AI/`、または template の `docs/HANDOFF.md`・`docs/TEMPLATE_LEARNINGS.md` に未コミットの変更がある（他のセッションの作業の可能性）
   - vault が最新か分からない（HEAD を見せてオーナーに確かめる。pull はオーナーが行う）
3. 台帳 vault `AI/Lessons/_PROMOTION_LEDGER.md` で、判断欄が「範囲」の行のうち最後の行から、基準 commit と読み残し（理由欄）を読む。`git -C <vault> merge-base --is-ancestor <基準> HEAD` が失敗したら止める。「範囲」の行が無ければ初回
4. 開始を表示する: 基準 commit、vault HEAD、前回以降に増えた学び（`git -C <vault> diff --stat <基準>..HEAD -- 'projects/*/LEARNINGS.md'` のファイル数と追加行数）、持ち越し（最新の行が保留か未提示の ID）の件数

### 2. 候補を拾う

LEARNINGS を全文読み込まない（1 ファイルで 1 万行を超えるものがある）。候補は次の入り口から拾う（差分は下の「差分」の項の Workflow の子、印と持ち越しはこのセッション）。

- **差分**: 基準から HEAD までの `projects/*/LEARNINGS.md` の差分を、Workflow の子に読ませる（本体は差分の中身を読まない。文脈を使わず、止まっても範囲ごとに残る）。前回の「範囲」の行に読み残しがあれば、そこに書いたプロジェクトと基準ごとに、そのプロジェクトをその基準から読み直す（基準が今回と違えば、そのプロジェクトだけで Workflow をもう 1 回呼ぶ）。初回は基準が無いので、差分は読まない
  1. 差分をプロジェクトごとにファイルへ書き出し、行数だけを見る（`<一時フォルダ>` はセッションの scratchpad など。repo の中に置かない。`$out` は基準ごとのフォルダなので、前回の基準から読み直す回の差分が今回の差分を上書きしない。読み直しもこの形で、そのプロジェクトだけ書き出す）:
     ```bash
     out=<一時フォルダ>/promote-review-diff/<基準>; mkdir -p "$out"
     for f in $(git -C <vault> diff --name-only <基準>..HEAD -- 'projects/*/LEARNINGS.md'); do
       p=$(basename "$(dirname "$f")")
       git -C <vault> diff -U0 <基準>..HEAD -- "$f" > "$out/$p.diff"
       echo "$p $(wc -l < "$out/$p.diff")"
     done
     ```
     書き出しが 0 件なら Workflow を呼ばない。ただし今回の差分も読み直しの対象も 0 件のときだけで（差分からの候補は 0、読み残しなしとして手順 3 へ）。前回の読み残しが残っていれば、そのプロジェクトと基準の分は書き出して呼ぶ
  2. Workflow を呼ぶ前に `node scripts/check-backbone.mjs --disk` を回し、`2 GB 未満` の行が出たら Workflow を呼ばず、4. の差分の fallback で読む（空きの不足をオーナーに 1 行で知らせる。PROCESS §11.4）。Workflow tool を name `promote-review-scan` で呼ぶ。args は `{"vault": "<vault の絶対パス>", "base": "<基準>", "files": [{"project": "<p>", "diff": "<$out/<p>.diff の絶対パス>", "lines": <行数>}, …]}`（JSON の値のまま渡す。文字列にしない）。オーナーが `/promote-review` を起動したことが opt-in（PROCESS §11.4）
  3. 戻り値の `candidates`（学び・出典・引用・他プロジェクトの当たり `others`・引用の再読 `quote_ok`）を手順 3 の材料にする。`quote_ok` が false の候補は 1 枚にしない（手順 4 の再読と同じ扱い。外した件数を終わりに示す）。`quote_ok` が null の候補（確かめの子が戻らなかった）は 1 枚にせず、確かめ未了として手順 6 の「範囲」の行に `<project> 基準 <基準>` と学び 1 行・出典で書く（`failed` と同じく、そのプロジェクトをその基準から読み直す形）（次の回で拾い直す）。`failed` の範囲は読み残しとして、`<project> 基準 <基準>`（そのプロジェクトをその基準から読み直す形。範囲の行番号はその回の書き出しのものなので書かない）で「範囲」の行に書く。読み直し（古い基準）で、同じプロジェクトの今回の差分と同じ候補が出たら、出典（パスと見出し）で 1 つにまとめる
  4. Workflow が無いハーネス（Codex・OpenCode）や、Workflow が使えないときは、このセッションが `git -C <vault> diff <基準>..HEAD -- 'projects/*/LEARNINGS.md'` の追加行を読む（`-U0` を付けると追加行だけになる。v4.10 までの形）。読み切れなかった部分は読み残しにする
- **印**: 全プロジェクトの LEARNINGS から「共有候補?」が Yes の行を grep で拾う（見出しと前後 1〜2 行だけを見る。節を読むのは選んだ後）。template `docs/TEMPLATE_LEARNINGS.md` の「→ 反映候補」と、vault `AI/Lessons/template-defects-carryover.md` の未解消の行も同じく拾う
- **持ち越し**: 台帳で最新の行が「保留」か「未提示」の ID

候補になるもの:

- (a) 「共有候補?」が Yes の節
- (b) 印が無くても、同じ学びが複数のプロジェクトで出ているもの（何プロジェクトからかは PROCESS §7「蒸留の契機」の行が正）。Workflow の候補は戻り値の `others` で数える。fallback（2. の 4.）で読んだ学びだけ、他プロジェクトの LEARNINGS をこのセッションが grep で引いて確かめる（見るのは当たった行と前後 1〜2 行だけ）
- (c) template の未反映の反映候補（上の「印」で拾った 2 つ）
- (d) vault `AI/Lessons/implementation-plan-feedback.md`: 初回は「採用候補」、以後は節「独走と停止」の前回以降の追記（週次の集約。PROCESS §11.5 の行。`none` の止まりと、覆した Ruling のうち基準に当たっていたもの、推奨の外れの型で累計が PROCESS §7 の件数に達したもの（PROCESS §11.2）を候補にする）

候補にしないもの: (b) の基準に届かず、印も無いもの（(d) は (b) の基準と印の有無を問わない。件数は PROCESS §7）／台帳で採用・却下済みのもの（出典で照合する。拾った候補（差分・印のどちらからでも）の出典が台帳にあれば、その行の候補 ID を使う。却下の後に新しい再発があれば、その証拠を添えて出し直す）／vault `AI/Lessons`（週次レビューの記録 `implementation-plan-feedback.md` を除く）・`AI/Decisions` に同じ学びがあるもの（`AI/Knowledge/00_Knowledge_MOC.md` と grep で確かめる）／template `docs/TEMPLATE_LEARNINGS.md` の「上流レビューで採用」の節（採用済み）／プロジェクト固有のドメイン判断（各プロジェクトの DECISIONS の ADR）。

vault-search は読むだけの子で、git を使えず、返す件数も少ない。差分は手順 2 の Workflow の子が読み（無いときはこのセッション）、印はこのセッションが拾う。「これがあればこうだった」の材料は、まず (b) の `others` か grep で当たった他プロジェクトの行から取る。当たりが無いときだけ、選んだ候補について vault-search で広く引く（PROCESS §10 と同じ使い方）。
段階が変わるたびに 1 行表示する（例: 「候補を拾っています: 12 プロジェクトの差分を確認中」）。

### 3. 選ぶ

並べ方: 持ち越しの保留 → 繰り返しの多さ（プロジェクト数 × 回数）→ 損の大きさ（手戻り・master に入った欠陥・停止）→ 新しさ（持ち越しの未提示も同じ基準で並べる）。(c) は 1 プロジェクト由来でも全体に効くので、繰り返しの多さを飛ばし、損の大きさから並べる。
上位を PROCESS §7「上流レビューの候補数」だけ選び、一覧（学び 1 行と出典）を表示する。
候補が 0 件なら、その旨を表示し、手順 6 の「範囲」の行だけを足して手順 7 へ進む。

### 4. 判断材料を 1 枚ずつ作って出す

1 枚ずつ作って出し、オーナーの判断を受けてから次の 1 枚に進む。まとめて出して一括で判断させない。
1 枚はセッション本体が作る。出典は要約でなく現物を読む（PROCESS §2.1）。欄の順は固定:

~~~
### <候補 ID> <学び 1 行>
- 学び: <1〜2 文>。出典: <パス>「<見出し>」（<プロジェクト数> プロジェクト・<回数> 回）
- 当該事象: <どこで（プロジェクト・task・日付）、何が起きて、どれだけの損が出たか（手戻りの回数・時間、master に入った欠陥、止まった時間）。記録に無い損は「記録なし」>。<一致したときだけ「（再読済）」>
- これがあればこうだった: <他プロジェクトの同種の事象 1〜3 件。「この学びがあれば <何が> 避けられた」>。<一致したときだけ「（再読済）」>
- 上げる先: <Lessons / Decisions / template> — <理由>
- 全体に適用したときのリスク: <一般化しすぎ・他プロジェクトの決定との衝突・手間と速度への影響・守っているつもりになる危険>
- 上げない場合のリスク: <再発の実績から見た、また起きる見込み>
- 推奨: <採用 / 保留 / 却下> — <理由>
~~~

- **出す前に引用を再読する。** 当該事象と「これがあればこうだった」の引用を 1 件ずつ現物で読み直し、一致したものにだけ「（再読済）」を付ける。一致しないもの・確かめられないものは 1 枚に書かず、その旨と件数をオーナーに示す（出典が見つからない候補を推測で埋めない）
- 同種の事象が見つからないときは作らず、「他プロジェクトで同種の記録なし」と書く
- 上げる先が template か Decisions なら、「全体に適用したときのリスク」の欄に、構造的な安全性（SDD の reviewer gate・fix round・`verify.sh`・高性能モデルの Eval）に触れないかを必ず書く。弱める内容（SDD を迂回する、reviewer を省く・下げる、reviewer 席の採用線を緩める、`verify.sh` を関門から外す、件数・時間を理由に PROCESS §11.1 の基準に当たる止まりや質問を外す）なら推奨は原則「却下」か「保留」
- オーナーに選んでもらう: 採用 / 保留 / 却下（上げる先の変更も受ける）。同じ ID が続けて保留になった回数（今回を含む）が PROCESS §7「上流レビューの保留」の回数に達するなら、保留で終わらせず、その場で採用か却下かを決めてもらう

### 5. 採用したものを書き込む

| 上げる先 | 書くもの |
|---|---|
| Lessons | vault `AI/Lessons/<YYYY-MM-DD>_<題>.md` を 1 本（frontmatter `type: lesson`・`created`・`sources`。本文: 学び・当該事象・適用する条件としない条件・出典）。vault `AI/Knowledge/00_Knowledge_MOC.md` の「落とし穴の索引（Lessons）」に 1 行 |
| Decisions | vault `AI/Decisions/<YYYY-MM-DD>_<題>.md` を ADR として（frontmatter `type: decision`・`status: accepted`・`shared_with`）。他の文書の書き換えが要るなら、その文書の変更手順（例: ROLE_BINDING §8.4）に乗せ、ADR の本文に候補 ID と「反映したら `_PROMOTION_LEDGER.md` に同じ ID で「反映」の行を足す」を書く |
| template | template `docs/TEMPLATE_LEARNINGS.md` の末尾に「上流レビューで採用・未反映 <候補 ID>」の 1 節（学び・当該事象・直す文書と箇所の案・リスク・「反映したら `_PROMOTION_LEDGER.md` に同じ ID で「反映」の行を足す」）と、template `docs/HANDOFF.md` の最新の追記節の「次にやること」に候補 ID 付きで 1 行（その節に「次にやること」が無ければ足す）。**規約本文はこのレビューでは直さない**（design-review を通す次の改訂で直す） |

出典のプロジェクトの `LEARNINGS.md` には何も書き足さない。

### 6. 台帳に追記する

vault `AI/Lessons/_PROMOTION_LEDGER.md` に 1 行ずつ `>>` で追記する（Edit で全文を読み込まない）。列:

`| 日付 | 基準 commit | 候補 ID | 学び（短く） | 出典 | 判断 | 上げる先 | 書き込んだパス | 理由 | 反映状況 |`

- 判断欄の値は 5 つ: 採用・保留・却下（オーナーの判断）、未提示（拾ったが出さなかった）、範囲（その回の区切り）。これに、後から反映した作業が足す「反映」がある
- 基準 commit: 反映以外の行は、手順 1 の vault HEAD。反映の行は「—」
- 候補 ID は `<日付>#<番号>`（番号は、台帳にあるその日付の最大の番号の次から順に）。持ち越しを出すときは前回と同じ ID。出典欄には、同じ学びが出たすべての出典を書く
- 反映状況: Lessons は「反映済み」。Decisions は、他の文書の書き換えが要るとき「未反映」、要らなければ「反映済み」。template は「未反映」。反映の行は「反映済み <commit>」
- 未提示: 印の無い候補（(b) と (d)）で出さなかったもの（PROCESS §7「上流レビューの候補数」に入らなかったもの、オーナーが途中で止めたときの残り）に 1 行ずつ残す。同じ ID の最新の行がすでに未提示なら足さない。印のある候補（(a)・(c)）は毎回印から拾い直せるので、未提示の行は要らない
- 保留の回数は、同じ ID の保留の行を続けて数える（間に未提示の行があっても途切れとは見なさず、数にも入れない）
- 最後に、その回の区切りとして「範囲」の行を 1 行足す: 候補 ID は `<日付>#範囲`、理由欄に読み残し（無ければ「なし」。初回は「初回: 印の無い過去の学びは対象外」）。次回はこの行から基準と読み残しを読む。Workflow を使った回は、理由欄の頭に `Workflow: promote-review-scan — agent <n> — 範囲 <ranges>・候補 <candidates の数>・読めなかった <failed の数>・確かめ未了 <quote_ok が null の数> — ` を書く（`<n>` はその回に Workflow が使った子の数。2 回呼んだら足した数。数は戻り値の `agents`）（PROCESS §11.5 の `Workflow:` の行の代わり。合格 (a)・(b) の数え先）

### 7. 締める

1. add の直前に、手順 1 の 2 つの status をもう一度見る。書いたパスは、vault なら `git -C <vault> diff -- <パス>`、template なら `git diff -- <パス>` で自分の変更だけか確かめる。自分が書いたもの以外の変更があれば止めて、オーナーに示す
2. vault を commit する。書いたパスだけを指定する（`git -C <vault> add <パス>...`。`add -A` を使わない）
3. template に書いたなら、template も同じく書いたパスだけを commit する
4. push はオーナーに確かめてから
5. 終わりを表示する: 判断の一覧（ID・学び・判断・上げる先）、書いたファイル、commit、読み残し、再読で外した引用の件数

## よくある失敗

| 失敗 | 直し方 |
|---|---|
| 傾向をまとめて記録し、判断を求めずに終わる | 1 枚ずつ出して判断を受ける。判断の無い回は完了にしない（候補が 0 件の回だけは、その旨を表示して範囲の行だけ足す） |
| 当該事象を書かずに「これがあればこうだった」を書く | 当該事象が先。記録に無い損は「記録なし」 |
| 同種の事象が見つからず、それらしい事例を作る | 「他プロジェクトで同種の記録なし」と書く。出す前に再読する |
| 「（再読済）」を書式のまま付ける | 現物を読み直して一致したときだけ付ける。外した件数はオーナーに示す |
| 候補を多数まとめて出す | PROCESS §7 の件数だけ。印の無い候補（(b)・(d)）の残りは台帳に「未提示」で残す。印のある候補は次回も印から拾い直せる |
| template の規約本文をその場で直す | TEMPLATE_LEARNINGS と HANDOFF に積むだけ。直すのは design-review を通す改訂 |
| LEARNINGS を全文読む | 差分は git diff、印は grep。節を読むのは選んだ候補だけ |
| vault-search に差分の読み取りや全件の走査を任せる | vault-search は git を使えず、返す件数も少ない。差分は手順 2 の Workflow（`promote-review-scan`）に、本体が書き出したファイルのパスで渡す。vault-search は候補ごとの同種の事象を引くのに使う |
| 差分を本体が開いて読み、Workflow に中身を渡す | 本体は書き出して行数だけを見る。中身は子が読む（本体の文脈を使わない） |
| 出典の LEARNINGS に「昇格済み」と書き足す | 書かない。台帳が索引 |
| 他のセッションの変更まで commit する | 手順 1 と commit の直前に status を見る。書いたパスだけを add する。`add -A` を使わない |
