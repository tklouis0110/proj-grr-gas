---
title: design-review — APPLY_RELEASE（draft）と CHANGELOG の当て札・冒頭、scripts/README の drift
created: 2026-09-28
target: docs/APPLY_RELEASE.md、CHANGELOG.md（冒頭 2 か所・当て札 2 表）、scripts/README.md（drift の節）。main ccf3eed（plan docs/superpowers/plans/2026-09-28-apply-release.md の Task 1〜4 を merge した直後）
related: docs/superpowers/specs/2026-09-28-apply-release-design.md、docs/MIGRATE_v4.md、PROCESS §2.2・§5.3、scripts/drift.mjs、scripts/pointer.template.md、plan の ledger（Task 5 input の ruling）
---

# design-review — APPLY_RELEASE と当て札

読者: APPLY_RELEASE は、版を当てるセッションの controller が上から実行する（当てるたびに 1 回）。CHANGELOG の冒頭と当て札は template の持ち主（版を出すとき）と、当てる controller（1 の 1）が読む。scripts/README の drift の節は template の持ち主が読む。
照合の相手は spec §3・§4・§7、MIGRATE_v4 §0.4・§0.7・§0.8、pointer の「その他のルール」（pull は人が行う）。
入力として plan の ledger の「Task 5 input」（task review の APPLY_RELEASE の minor a〜h、最終レビューの Minor 1〜3、同点の `=` の止め規則、v4.1-6 の部分一致）をすべて台帳に入れて判定した。
行番号は修正前（ccf3eed）のもの。「当てるたび」は、手順書を 1 回実行するたびに踏むこと。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 | 前回 ID |
|---|---|---|---|---|---|
| R-01 | 矛盾（spec の規約と手順の置き場） | 沈黙 × 当てるたび | APPLY_RELEASE:87-88 | frontmatter の規則が衝突の解き方の中にだけある | — |
| R-02 | 矛盾（例示が同主題の規約に反する） | 沈黙 × 当てるたび | APPLY_RELEASE:144-145 | コード repo の commit だけパスを指定しない | — |
| R-03 | 観測可能性 | 沈黙 × 当てるたび | APPLY_RELEASE:50・53 | 「既に在る」の件数は部分一致で、別の文でも 1 件になる | — |
| R-04 | 矛盾（手順が自分の前提を満たせない） | 赤 × 当てるたび | APPLY_RELEASE:59-70・77・113 | 作業用の関数が別々の Bash 呼び出しに残らない | — |
| R-05 | 観測可能性 | 沈黙 × 稀 | APPLY_RELEASE:35-36 | 実測の最近版に `=`（同点）が付いたとき今の版が決まらない | — |
| R-06 | 矛盾（例示が spec の規約に反する） | 沈黙 × 稀 | APPLY_RELEASE:156-163 | 戻し方が触っていない MASTER も戻し、確かめる前に戻す | — |
| R-07 | 矛盾（順序） | 手間 × 当てるたび | APPLY_RELEASE:35・41 | template の鮮度の確認が、それを使う drift の後にある | — |
| R-08 | 矛盾 | 手間 × 当てるたび | APPLY_RELEASE:41・131 | pull の担い手が同じ文書の中で違う | — |
| R-09 | 手間 | 手間 × 当てるたび | APPLY_RELEASE:35・149 | drift を「template の直下で」走らせる（controller はコード repo に居る） | — |
| R-10 | 観測可能性 | 赤 × 稀 | APPLY_RELEASE:92 | 採る項目と採らない項目が同じ hunk にあるときの規則が無い | — |
| R-11 | 矛盾 | 手間 × 稀 | APPLY_RELEASE:175-176 | 中断・再開の restore に DECISIONS が無く、vault だけ commit 済みを見落とす | — |
| R-12 | 重複 | 手間 × 稀 | CHANGELOG:4 | 「1 セッション 1 版」が手順書と CHANGELOG の 2 か所 | — |

## 指摘

### R-01 frontmatter の規則が衝突の解き方の中にだけある
- 事実: 「衝突（`<<<<<<<`〜`>>>>>>>`）を解いてから書き戻す: / **frontmatter は theirs を採らない**」（APPLY_RELEASE:87-88）。spec は無条件に「frontmatter は theirs を採らない」（spec:104）（再読済）
- 具体例: 守った場合 — ERP の PROCESS は `updated:` が 3 者で違って衝突になり、ours に戻す。破った場合 — theirs だけが frontmatter の 1 行（例 `title:`）を変えた版は衝突にならず、merge-file が黙って theirs の行を入れる。3 の 2 は frontmatter を除いて数えるので、どこでも赤にならない
- 正本: spec:104（無条件）
- 修正: APPLY_RELEASE:87-88 を衝突の箇条の外に出し、「衝突が無くても。書き戻す前に merged.md の先頭の `---`〜`---` を ours.md の同じ部分に置き換える」（書き換え +1 行）

### R-02 コード repo の commit だけパスを指定しない
- 事実: 「`git -C <code> add CLAUDE.md AGENTS.md` / `git -C <code> commit -m "entry: …"`」（APPLY_RELEASE:144-145）。同じ文書が「commit はパスを指定する（4 の 3 と同じ）」（APPLY_RELEASE:171）（再読済）
- 具体例: 守った場合 — コード repo で別のトラックが何かを stage していても、入口の 2 ファイルだけが commit に入る。破った場合 — 別のトラックの stage 済みのファイルが「entry: template … を当てる」の commit に吸い込まれる（ERP で実際に起きた型: vault `projects/proj-erp_mono_repo/LEARNINGS.md` L10543）
- 正本: APPLY_RELEASE:140・171（パスを指定する）と spec:126
- 修正: :144-145 の 2 行を `git -C <code> commit -m "…" -- CLAUDE.md AGENTS.md` の 1 行に（書き換え −1 行）

### R-03 「既に在る」の件数は部分一致
- 事実: 「現物での確かめる行の件数: `grep -cF -- '<確かめる行>' <現物>`」（APPLY_RELEASE:50）、「**既に在る** — 現物に確かめる行が既に 1 件以上ある」（APPLY_RELEASE:53）。spec は「現物の独自の文に同じ文字列がたまたま在る場合は拾えない（1 の採否で hunk と並べて見せるのはそのため）」（spec:194）（再読済）
- 具体例: 守った場合 — 件数と一緒に当たった行を見せ、オーナーが「同じ意味」と確かめて既に在るにする。破った場合 — ERP の入口の `erp-local:start` が v4.1-6 の `local:start` に当たり、件数だけで既に在るとされる（最終レビューが ERP の CLAUDE.md:80 で確認）
- 正本: spec:194（hunk と並べて見せ、オーナーが決める）
- 修正: :50 に「1 件以上なら当たった行も `grep -nF` で添える」、:53 に「件数は部分一致なので、当たった行が hunk と同じ意味かをオーナーが見て決める」（追加 +1 行。代わりに消すもの: なし。spec:194 の手当てを手順に落とす行で、ほかに置き場が無い）

### R-04 作業用の関数が別々の Bash 呼び出しに残らない
- 事実: 「作業用の関数を先に用意する」の block（APPLY_RELEASE:59-70）で `lf`・`body`・`named`・`put` を定義し、別の block（:77-84、:113-116）で使う（再読済）
- 具体例: 守った場合 — 1 つのシェルで上から打つ人。破った場合 — Claude Code の controller は Bash の呼び出しごとにシェルが新しくなるので、3 の 2 の block が `body: command not found` で空のファイルを作り、全行が帰属しない行になって先に進めない（安全側に止まるが、手順が終わらない）
- 正本: 手順書の前提（上から実行できること）
- 修正: 関数の block の後に「`<scratch>/fns.sh` に保存し（heredoc・echo で書かない）、各 block の先頭で `source <scratch>/fns.sh`」の 2 行、使う 2 つの block の先頭に `source` を 1 行ずつ（追加 +4 行。代わりに消すもの: なし。関数を template のスクリプトにする案は spec §6 のファイル一覧の外なので採らない）

### R-05 実測の最近版に `=` が付いたとき今の版が決まらない
- 事実: 「今の版は「当てた版」、それが `—` なら「実測の最近版」（末尾の `=` と括弧の数は除く）」（APPLY_RELEASE:36）。drift は「同点なら新しいタグを採り、`=` を付ける」（spec:143、scripts/drift.mjs:142-145）（再読済）
- 具体例: 守った場合 — 今のタグで同点は v3.0.1 と v3.0.2 だけで、v4 系には無い（ERP の v4.0→v4.1 は影響なし）。破った場合 — PROCESS を変えない版（v3.0.2 がそうだった）を出した後、その前の版で作ったプロジェクトは新しい方が今の版になり、⚠ が付き、新しい版の pointer・MASTER の当て札が届いていない項目から消え、0 の 1 は「当てる物が無い」と読む
- 正本: 手順は止めてオーナーに聞く（spec の同点の規則そのものはオーナー判断。HANDOFF に「PROCESS を変えない版を出す前に決める」として残す）
- 修正: :36 の「末尾の `=` と」を消し、「実測の最近版に `=` が付いていたら止めてオーナーに聞く」を足す（書き換え +1 行）

### R-06 戻し方が触っていない MASTER も戻し、確かめる前に戻す
- 事実: 「当てた commit が触った工程の層のパス…だけを、当てる前の commit から checkout する」（APPLY_RELEASE:153、spec:130）。block は PROCESS と MASTER を固定で `checkout <vc>^` し、`log` と同じ block に並ぶ（APPLY_RELEASE:156-161）。「先に上の 2 行の `log` を見る」（:163）（再読済）
- 具体例: 守った場合 — ERP（v4.1-7 は既に在る）では当てた commit が MASTER を触らないので、MASTER は戻さない。破った場合 — block をそのまま流すと、締めのたびに書き直される MASTER の現在地が当てる前の版に戻り、4 の 3 の commit で確定する
- 正本: spec:130
- 修正: :156-163 を 2 段に分ける（1: `git show --name-only` で触ったパスを出し `log` を見る、2: そのパスだけ checkout）（書き換え +8 行）

### R-07 template の鮮度の確認が drift の後にある
- 事実: 0 の 1 で drift（template のタグと HEAD の当て札を読む）を走らせ（APPLY_RELEASE:35）、0 の 4 で「template の `main` とタグが最新であることを確かめる」（:41）。drift は `git show HEAD:CHANGELOG.md` を読む（scripts/drift.mjs:177）（再読済）
- 具体例: 守った場合 — 鮮度を先に確かめ、`main` の最新で drift を読む。破った場合 — template が古い・別のブランチのとき、0 の 1 の今の版と届いていない項目がずれたまま判断し、0 の 4 で pull を頼んでからやり直す
- 正本: 使う前に確かめる（順序だけ）
- 修正: :41 を 0 の 1 に移し、「`main` 以外に居たら止めて聞く」を足す（並べ替え +1 行）

### R-08 pull の担い手が同じ文書の中で違う
- 事実: 「古ければオーナーに pull を頼む（pull は人が行う）」（APPLY_RELEASE:41）。「ADR 番号は書く直前に `git -C <vault> pull` の後で取る」（:131）。pointer は「pull は起動前に人が行う（Codex はサンドボックス内で pull できない）」（再読済）
- 具体例: 守った場合 — ADR を書く直前にオーナーに pull を頼み、最新の番号の次を取る。破った場合 — Codex の controller が :131 のとおり pull を打って失敗する、または pull をせずに他のトラックと番号がぶつかる
- 正本: pointer（人が行う）。spec:124 の「書く直前に pull して取る」の意図（最新の番号）はオーナーの pull で満たす
- 修正: :131 を「書く直前にオーナーに vault の pull を頼み（0 の 1 と同じ）、その後の最大の番号の次を取る」に（書き換え +1 行）

### R-09 drift を「template の直下で」走らせる
- 事実: 「template の直下で `node scripts/drift.mjs --vault <vault>` を走らせ」（APPLY_RELEASE:35）、4 の 4 も `node scripts/drift.mjs`（:149）（再読済）
- 具体例: 守った場合 — コード repo に居る controller が `node <template>/scripts/drift.mjs --vault <vault>` を打つ（drift は template を自分の場所から探すので、どこからでも同じ結果）。破った場合 — cwd を template に移すと、以後のコード repo 向けのコマンドの相対パスを取り違える
- 正本: drift の仕様（scripts/drift.mjs の TEMPLATE は自分の場所から決まる）
- 修正: :35・:149 を `node <template>/scripts/drift.mjs` に（書き換え ±0 行）。CHANGELOG:8 は template の持ち主が template で回す手順なので変えない

### R-10 採る項目と採らない項目が同じ hunk にあるとき
- 事実: 「**採らない行**は、merged.md のその hunk を ours の文に戻す」（APPLY_RELEASE:92）。v4.1-1 と v4.1-2 は v4.1 の pointer の同じ 1 行（`scripts/pointer.template.md` v4.1:34「…承認前に dry-run する。dispatch のたびに Global Constraints を task-brief と別に渡す…」）（再読済）
- 具体例: 守った場合 — v4.1-1 を採り v4.1-2 を採らないなら、その行から dry-run の文だけを外す。破った場合 — hunk ごと ours に戻して v4.1-1 の文も消え、3 の 1 で v4.1-1 が 0 件になって止まる（赤）
- 正本: 採否は項目単位（spec 決定 2）
- 修正: :92 に 1 文（追加 +1 行。代わりに消すもの: なし）

### R-11 中断・再開の restore に DECISIONS が無い
- 事実: 「commit の前に止まったら、`git -C <vault> restore -- projects/<name>/PROCESS.md projects/<name>/MASTER.md` と …」（APPLY_RELEASE:175）。4 の 1 は commit の前に DECISIONS に ADR を足す（:131）。「commit の後なら、4 の 4（drift の行）で当たったかを確かめ」（:176）で、drift は vault しか見ない（再読済）
- 具体例: 守った場合 — 4 の 1 の後に止まったら、DECISIONS の書きかけの ADR も戻してからやり直す。破った場合 — 書きかけの ADR が残り、やり直しで ADR が 2 本になる。vault だけ commit したところで止まると、drift は当たったと示し、コード repo の入口が未 commit のまま残る
- 正本: 4 の順序（DECISIONS は commit の前に書く）
- 修正: :175 に DECISIONS を足し、vault だけ commit 済みの場合の 1 行を足す（+2 行）

### R-12 「1 セッション 1 版」が 2 か所
- 事実: 「当てるなら docs/APPLY_RELEASE.md（任意。1 セッション 1 版。…）」（CHANGELOG:4）、「**1 セッション 1 版。**」（APPLY_RELEASE:22）（再読済）
- 具体例: 守った場合 — 規則は手順書にだけあり、CHANGELOG は手順書を指す。破った場合 — 規則を変えるときに CHANGELOG の冒頭を直し忘れる
- 正本: APPLY_RELEASE:22
- 修正: CHANGELOG:4 から「1 セッション 1 版。」を削除（−1 文）

### 採らなかったもの
- **`diff --minimal` と drift が末尾の改行で違う**（task review の minor h）: 末尾の改行の有無だけが違うと、diff は最後の行を `<`・`>` の 2 行と数え、drift は 0 と数える。3 の 2 の `comm -3` に帰属しない行として出て止まる（赤）ので、書き足さない。ERP の PROCESS と入口はどちらも末尾が改行（最終レビューが確認）

## 文書別の要約提案

| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| docs/APPLY_RELEASE.md | 176（修正後 197） | 0 可否（template の鮮度 → 今の版と同点・⚠ で止める → 他セッション停止 → `<src>` → verify）／1 採否（hunk と件数と当たった行、オーナーが 3 状態）／2 当てる（関数は fns.sh、PROCESS と入口は三方向・frontmatter は ours、MASTER は手）／3 確かめる（件数、L0・L1 の帰属、verify）／4 記録（固定の見出しの ADR、PROCESS の版、パス指定の commit）と戻し方 | 0（今回は足す方。draft の最初の本番の後に FEEDBACK で削る） |
| CHANGELOG.md（冒頭） | 8 | 追従しない・当てるなら APPLY_RELEASE／タグの規約／drift を回す | 1 文 |
| scripts/README.md（drift） | 3 | drift が何を表にするか、回し方と当てる手順への参照 | 0 |

## 優先 3 件

オーナーの優先（速度 > トークン > 判定）と、最初の本番（ERP の v4.0→v4.1）で踏むかで並べた。

1. R-04（関数が残らない）: 直さないと ERP の本番が 3 の 2 で止まり、終わらない
2. R-01・R-02（frontmatter と commit のパス）: 赤にならずに規約が破られる。ERP でも踏みうる
3. R-03（既に在るの部分一致）: ERP の v4.1-6 で実際に当たる。オーナーの判断に当たった行を添える

## 台帳の数

主題 17 / 重複 1 / 矛盾 7 / 観測不能 4 / 値の散在 0
前回（docs/DESIGN_REVIEW_2026-09-28_apply-release-spec.md、spec が対象）5 件のうち 再現 0 / 解消 5（R-01 帰属で判定 → 3 の 2、R-02 1 セッション 1 版 → :22、R-03 PROCESS の版だけ → 2.3、R-04 ADR 優先 → 0 の 2・3、R-05 CHANGELOG 冒頭 → CHANGELOG:4）/ 消失→再判定 0

## 反映（2026-09-28）

12 件とも反映した（plan Task 5 Step 2）。APPLY_RELEASE は 176 → 197 行、CHANGELOG は 1 文を削除。
反映後の確かめ: `node --test "scripts/test/*.test.mjs"` 35 pass / 0 fail（ADR の見出しの契約の試験を含む）。APPLY_RELEASE に生の U+FEFF は 0、エスケープの文字列は 3、CR は 0（char code で数えた）。
spec の決定（spec §0 の表）を変える指摘は無い。R-05 の同点の規則そのもの（spec §4）はオーナー判断として HANDOFF に残す。
