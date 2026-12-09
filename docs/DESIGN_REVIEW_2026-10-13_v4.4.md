---
title: design-review — v4.4 実装（止まる基準と並列）
created: 2026-10-14
target: branch v4.4、pre-v4.4..673c141（PROCESS・scripts/pointer.template.md・POINTER_CLAUDE・README・START_HERE・scripts/README・DECISIONS・CHANGELOG・tasks/_LEDGER・promote-review・hook 2 本・テスト）
reviewer: claude-opus-5-5 × 3（文脈を持たない子を dispatching-parallel-agents で同時に。SDD の最終レビュー・design-review A〔template の文書どうし〕・B〔superpowers 6.4.1 の本文と実行できるか〕）
related: docs/DESIGN_REVIEW_2026-10-13_v4.4-spec.md（前回。A・B が手順 8 で照合）、docs/superpowers/plans/2026-10-13-v4.4-run-length.md
---

# design-review — v4.4 実装

3 本は R1 で同時に走らせ、差し替えた hook の下での初めての並列の子（G5-5 の観測）を兼ねた。所見は束ねて 1 回の fix wave にした（SDD の最終レビューの手順）。

## 採否（controller、2026-10-14）

最終レビュー: Ready to merge = With fixes（Critical 0、Important 2、Minor 10、deferred minor の triage で「merge の前に直す」3）。A 19 件・B 14 件。
採る: 最終 I1・I2・M1〜M10、triage 31・97・109、A の IA-01〜16・18〜19、B の IB-01〜14（重なりを束ねて fix wave の W1〜W45 と PowerShell の上限のテスト）。
採らない: IA-17（「同時に触るのは並列の phase だけ」の 4 か所。入口の文書ごとに 1 行の道しるべとして要り、pointer.test がその語を守っている）。
最終レビューの triage で leave とした deferred minor 13 件は次の版へ（理由は同レビューの表）。

| 束 | 所見 | 直し（fix wave） |
|---|---|---|
| 検査 7 の時点と戻し方 | 最終 I1・IB-09・IB-11・最終 M7 | W1〜W3 |
| Files を広げる手順 | 最終 M8・IB-05 | W4 |
| 段 ⑤ の範囲・1 回目・hook の版 | IB-04・IB-08・IA-03・IA-10 | W5・W24・W28・W30・W33・W41 |
| A判定の N 本の段 | IB-13・IA-11 | W6 |
| dry-run と plan レビューの順 | IB-03・最終 M3・IA-05 | W7・W22 |
| 最終レビューの残りの数え方 | IB-01 | W8 |
| plan レビューの子の返しの形 | IB-02 | W9 |
| 節目かどうかを spec に | IA-04 | W10・W42 |
| Eval に O は無い | IA-13 | W11 |
| §11.3 の 5 行目の置き場 | triage 31・IA-12・IB-14 | W12 |
| 上書きは 2 方向 | IB-06 | W13・W35 |
| 事前と不要の排他 | IA-15 | W14 |
| reason の優先・Run の start と締め | IA-16・IA-01・最終 M4 | W15・W21 |
| 並列の phase の vault | 最終 M9・IA-08 | W16・W27 |
| Delegated の範囲 | 最終 M10 | W17 |
| 並列の組を閉じた行 | IB-07 | W18・W26 |
| context はユーザーが見る | IA-02 | W19・W25 |
| 所掌の列挙 | IA-14 | W20・W34・W36 |
| vault のパス | IA-07 | W26 |
| _LEDGER の経過・介入は plan 単位 | IA-06 | W37 |
| 改版の試験の依る本文 | IB-10 | W31 |
| Claude Code の fork 型の子 | 最終 M6 | W32 |
| 並列の phase の finishing | IB-12 | W23 |
| Codex の hook の信頼の再確認 | 最終 I2 | W38 |
| CHANGELOG の重さと連動 | 最終 M1・M2・IA-18 | W39・W40 |
| STD-K の当て札 | IA-09 | W43・W44 |
| pwsh の catch の順 | triage 109 | W45 |
| PowerShell の上限のテスト | 最終 M5 | 追加のテスト |
| 記録ファイル | triage 97・IA-19 | 本書 |
| Claude Code の段 ⑤ | G5-5 | W29 |



## 最終レビュー（SDD、opus）の要約

Ready to merge = With fixes。Critical 0。
- Important 1: 検査 7「組を閉じる前に HEAD = BASE」が、閉じた task から順に取り込む手順と両立しない（→ W1）
- Important 2: Codex の hook を差し替えると、ハッシュで登録するマシンでは黙って外れ、子の上限が消えるのに、CHANGELOG に信頼の再確認が無い（→ W38）
- Minor 1〜10: CHANGELOG の重さの数値（→ W39）・v4.4-10 の連動（→ W40）・pointer の dry-run の時点（→ W22）・Run 行と締めの commit の順（→ W21・W15）・PowerShell の上限のテスト（→ 追加）・Claude Code の fork 型の子（→ W32）・§4 から §11.4 へ（→ W3）・Files を広げる手順（→ W4）・並列の phase の Run 番号（→ W16）・Delegated の範囲（→ W17）
- deferred minor の triage: merge の前に直す 3（§11.3 の 5 行目 → W12、本書 → triage 97、PowerShell の catch の順 → W45）、次の版 13

## fix wave の再レビュー（opus）

W1〜W45 と追加のテスト、すべて ADDRESSED（BEFORE は消え、AFTER は 1 回、特殊文字は無傷）。hooks.test 15/15。
新しい breakage は Minor 10 件で、R3（オーナーの指示で足した最終チェック）の直しで扱う（SDD の ledger に parked と Ruling）。うち 2 件（§2.1 の Delegated の範囲、検査 7 の閉じの条件と revert）は R3 で必ず直す。

## design-review A（実装）— v4.4 run-length × template 自身の文書の整合

対象: worktree `.claude/worktrees/v4.4`、範囲 `pre-v4.4..HEAD`（78c7792..673c141）。行番号はすべて HEAD 673c141。
観点 A: 規約は 1 箇所に 1 回・観測できる・重複なし・矛盾なし・数値は §7 だけ・参照が解決する・pointer（毎セッション）と PROCESS が一致・CHANGELOG の当て札がブランチの中身どおり。
台帳: scratchpad `dr2-A-ledger.md`（102 行・主題 67）。設計の正: spec §0（オーナー決定は蒸し返さない）、SDD ledger の Ruling。
確かめたこと: CHANGELOG の当て札の確かめる行 14 件は、すべて v4.3 で 0 件・HEAD で 1 件以上（`git show` と `grep -cF` で確認）。当て札の表は件数のうえでは正しい。

### 一覧

| ID | 種別 | リスク | 場所 | 一言 | 前回 ID |
|---|---|---|---|---|---|
| IA-01 | 観測不能 | 沈黙×毎セッション | PROCESS.md:784・:518、pointer:35・:59・:65-76、tasks/_LEDGER.md:25 | Run 行の start が何の時刻か決まっておらず、Run 行を書くことが締めの手順に無い | —（A-01 の直しの後） |
| IA-02 | 矛盾・値の散在 | 沈黙×毎セッション | PROCESS.md:511・:540、pointer:63・:70 | controller は context 率を読めないとしたのに、締め 1 と §8.1 は「逼迫時」の判断を controller に求める。後回しの先も 2 通り | —（A-02 の直しの後） |
| IA-03 | 矛盾 | 手間×毎セッション（速度） | scripts/README.md:158・:167、pointer:47 ↔ PROCESS.md:777・:576 | 段 ⑤ が未観測なら「並列にしない」とだけ書かれている。読むだけの並列の扱いも、1 回目の観測の道も無い（scripts/README は適用可否の正） | — |
| IA-04 | 観測不能 | 沈黙×委譲時 | PROCESS.md:482・:484・:108、pointer:44・:45・:51 | phase が節目かどうかを書く所が無い。承認と merge を外す前提が、オーナーの見ない所で決まる | — |
| IA-05 | 矛盾 | 沈黙×委譲時 | pointer:37 ↔ PROCESS.md:120 | pointer の dry-run が「実行の前」だけで、節目の plan の「承認の前」が抜けている | — |
| IA-06 | 値の散在 | 沈黙×委譲時 | tasks/_LEDGER.md:25・:27、PROCESS.md:518・:784 | 経過と介入は plan・Run 単位の値なのに task 行に書く。Run が複数の plan をまたぐと所要時間の起点がずれる | A-04（一部） |
| IA-07 | 値の散在 | 沈黙×委譲時 | pointer:35・:39・:71・:72・:74 | vault のパスの書き方が 4 通りある。締め 2 の `tasks/_LEDGER.md` はコード repo からの相対パス | — |
| IA-08 | 矛盾 | 手間×委譲時 | PROCESS.md:626、pointer:21-22・:75 | 並列の phase は vault の作業ツリーを共有するのに、起動時の点検と締め 5 の commit が他の phase の未コミット分を考えていない | —（A-06 の残り） |
| IA-09 | 矛盾 | 沈黙×稀 | CHANGELOG.md:22・:33-42・:57、PROCESS.md:715 | STD-K の追記に当て札も「新規プロジェクトに効く」も無い | — |
| IA-10 | 矛盾 | 沈黙×稀 | scripts/README.md:223・:224・:136、PROCESS.md:160、.codex/hooks/README.md:97 | ⑤ と hook の新しい確認が、更新時の試験にも、発火の確認の正本にも無い | —（A-11 の残り） |
| IA-11 | 矛盾 | 手間×稀 | PROCESS.md:321・:763・:765・:767 | A判定の N 本の並列の道具・条件が 3 通りに読める | — |
| IA-12 | 矛盾 | 手間×稀 | PROCESS.md:724 ↔ §6.6（:479-490）、pointer:45 | §11.3 の 5 の置き場「§6.6」に finishing の文が無い。判定欄の条件も pointer と違う | A-09（一部） |
| IA-13 | 矛盾 | 手間×稀 | PROCESS.md:484 ↔ :104・:367・:732 | 節目の条件「`**Eval:**` に O」。O は Eval の値に無く、ゲートで行う | — |
| IA-14 | 矛盾 | 手間×稀 | PROCESS.md:15-16 ↔ :25、DECISIONS.md:122、POINTER_CLAUDE.md:64-73 | 「〜だけを持つ」「書くもの」の列挙に §11・§6.6・前もっての答えが無い | — |
| IA-15 | 矛盾 | 手間×稀 | PROCESS.md:684・:686 ↔ :692-695・:724 | 確認の時点の「事前」と「不要」が重なる（基準に当たり、かつ記録から導けるもの） | — |
| IA-16 | 観測不能 | 手間×稀 | PROCESS.md:792 ↔ :490・:679 | reason の分類が重なる（red と S5、breaker と S5、gate と S3）。どちらを書くかの優先が無い | — |
| IA-17 | 重複 | 手間×稀 | PROCESS.md:624、README.md:53、POINTER_CLAUDE.md:26、scripts/README.md:69 | 「同時に触るのは並列の phase だけ」が 4 箇所にあり、README は太字の規則と括弧の例外が逆を向く | — |
| IA-18 | 矛盾 | 手間×稀 | CHANGELOG.md:20 ↔ progress.md:36・:113 | hook の重さ「+18%」は先行測定の値。交互に測った G5-2 は 1.03 倍 | — |
| IA-19 | 矛盾（参照） | 手間×稀 | CHANGELOG.md:14 | 指している `docs/DESIGN_REVIEW_2026-10-13_v4.4.md` が HEAD に無い（R1 で作る予定） | — |

並べ方: 沈黙×毎セッション → 手間×毎セッション（v4.4 の主題が独走の長さ＝速度なので 2 位に上げた）→ 沈黙×委譲時 → 手間×委譲時 → 沈黙×稀 → 手間×稀。

### 指摘

#### IA-01 Run 行の start が何の時刻か決まっておらず、Run 行を書くことが締めの手順に無い
- 事実: PROCESS.md:784 の書式は `Run <n>: start <ISO 時刻> stop <ISO 時刻> plan …` だけで、start の定義が無い。pointer:35 は「止まるたびに …_RUNS.md に Run 行を 1 行」と書くが、締めの手順 :65-76 と停止時の報告 :59 には Run 行が無い。PROCESS.md:518（所要時間）と tasks/_LEDGER.md:25（経過）は、どちらも「Run の start」から数える（再読済）
- 具体例: 守った場合は、オーナーが plan を承認した時刻を start に控え、止まるときに Run 行を書いて締めの commit に含める。破った場合は、start をセッションの開始や最初の commit の時刻で埋めて独走の長さがずれる。stop の後に書いた行が未コミットで残り、次のセッションの起動時点検（pointer:21-22）がそれを「締めを飛ばした痕跡」と読む
- 正本: PROCESS §11.5（書式）と pointer の締め（いつ書くか）。spec §0 #3 が独走の観測を求めており、§7 撤退条件 ③ もこの行で数える
- 修正: pointer:76 を書き換える（±0）。締め 6 を「（止まるときだけ）`_RUNS.md` に Run 行を足して commit → ユーザーがセッションを切る」にする。pointer:35 からは「止まるたびに…Run 行を 1 行」を削る（−1 句）。PROCESS.md:784 の start に「前の止まりが解けた時刻（オーナーの答え・承認）」を 1 句足す（±0 行）

#### IA-02 controller は context 率を読めないとしたのに、「逼迫時」の判断を controller に求めている
- 事実: PROCESS.md:511 は「50% でセッションを畳む（見るのはユーザー。controller は値を読めない）」、pointer:63 も同じ趣旨。一方 PROCESS.md:540 は「コンテキストが逼迫しているなら（§7）実行を次セッション冒頭に回す」、pointer:70 は「コンテキスト逼迫時は省略し、次の plan の締めか次のセッションの冒頭に回す」（再読済）
- 具体例: 守った場合は、ユーザーが「畳んで」と言ったときだけ整形を後回しにする。破った場合は、controller が手応えで「逼迫」と決め、整形と §8.1 のコミット前チェックを黙って飛ばす
- 正本: pointer の締め 1。根拠は、v4.4 の Task 3 の Ruling が pointer の後回しの先を直していることと、START_HERE.md:130 が締めの正を pointer としていること
- 修正: PROCESS.md:540 を削除する（−1）。pointer:70 の「コンテキスト逼迫時」を「ユーザーがセッションを畳むよう求めたとき」に書き換える（±0）

#### IA-03 段 ⑤ の範囲と 1 回目の観測が、scripts/README と pointer に無い
- 事実: PROCESS.md:777 は「⑤ の 1 回目の観測は、事後の検査 5〜7 を付けて本番の作業で回してよい…読むだけの並列（段 1・2・4 と不具合調査）は ⑤ を待たない」と書く。scripts/README.md:158 は「⑤ が未観測のハーネスでは並列にせず順に回す」、:167 は「並列は ⑤ も成立したとき」。pointer:47 は「未観測なら順に回す」だけで、1 回目の道が無い。PROCESS.md:576 は、適用可否の正を scripts/README としている（再読済）
- 具体例: 守った場合は、Codex で ⑤ が未観測でも、plan レビューと期待値の子を dispatching-parallel-agents で同時に出す。実装の並列は、検査 5〜7 を付けて 1 回目の観測にする。破った場合は、scripts/README（正）に従って読むだけの並列まで順に回す。Codex・OpenCode では ⑤ を観測する手段が無く、並列が始まらない（現在 3 ハーネスとも ⑤ は未観測）
- 正本: PROCESS §11.4:777。記録された意図は、Task 1 の Ruling（1 回目の道と読むだけは待たない）、Task 3 の Ruling、CHANGELOG.md:21
- 修正: scripts/README.md:158 の後半を「⑤ が未観測のハーネスでの扱い（読むだけの並列・1 回目の観測）は PROCESS §11.4」に書き換える（±0）。:167 を「（作業ツリーを分けた実装の並列は ⑤ も成立したとき）」にする（±0）。pointer:47 の「（未観測なら順に回す）」を「（未観測なら順に回す。1 回目の観測は PROCESS §11.4）」にする（±0）

#### IA-04 phase が節目かどうかを書く所が無い
- 事実: PROCESS.md:482 は「phase の列と各 phase の出口指標は spec に書き、spec の承認で決まる」、:108 の plan 冒頭は「phase と出口指標、基準ブランチ…G2 の再判定をしたらその G-*」。節目かどうかは :484 の条件で決まり、pointer:44・:45・:51 はそれを根拠に plan の承認と finishing のメニューを外す。その判定を書く欄はどこにも無い（再読済）
- 具体例: 守った場合は、spec の phase 表に「P2: 節目でない（L1 のみ・外部反映なし）」と書かれ、オーナーがそれを承認する。破った場合は、P3 に拠点向けの入力ルール（S2）が入っているのに、controller が節目でないと読み、承認を待たずに次の plan へ進む。それが見えるのは事後の Chain 行だけになる
- 正本: PROCESS §6.6:482。spec §2.0.1 の 2 は「phase の列と出口指標まで 1 回で決める」で、spec の承認がこの判定の唯一の確認点になる
- 修正: PROCESS.md:482 を「phase の列・各 phase の出口指標・節目かどうか（当たる S）」に書き換える（±0）。:108 にも「節目かどうか」を足す（±0）

#### IA-05 pointer の dry-run が「実行の前」だけで、節目の「承認の前」が抜けている
- 事実: PROCESS.md:120 は「実行の前に dry-run する（節目の phase の plan は承認の前に。節目でない phase の plan は承認を待たないので実行の前に）」。pointer:37 は「plan には PROCESS §2.2 の追加規約を載せ、実行の前に dry-run する」（再読済）
- 具体例: 守った場合は、節目の plan を dry-run で直してからオーナーに出す。破った場合は、オーナーの承認の後に dry-run で plan を直すことになり、承認した中身が変わる。この plan でも dry-run で 4 件を直している
- 正本: PROCESS §2.2:120（Task 2 の Ruling で Important に上げた）
- 修正: pointer:37 の「実行の前に dry-run する」を「dry-run する（時点は PROCESS §2.2）」に書き換える（±0）

#### IA-06 経過と介入は plan・Run 単位の値なのに task 行に書く
- 事実: tasks/_LEDGER.md:27 は「1 行 = plan の task 1 件」、:25 は「介入は…Run の none の回数で、経過は Run の start から数える」。PROCESS.md:518 の ③ は「1 plan で 3 回以上」で、所要時間は「Run の start → merge できる状態」。:784 の Run 行は `plan <plan 名>[, <plan 名>…]` で、複数の plan をまたぐ（再読済）
- 具体例: 守った場合は、経過と介入を plan の最後の task の行にだけ書き、Chain でつないだ 2 本目は Chain 行の時刻から数える。破った場合は、task ごとに同じ介入を書いて合計が task 数倍になる。2 本目の経過に 1 本目の時間が入り、drift の「経過の中央値」が膨らむ
- 正本: PROCESS §7 ③（オーナー回答 A-04「変える」）。_LEDGER はその写しなので、粒度だけを合わせる（意味は変えない）
- 修正: tasks/_LEDGER.md:25 を「経過・介入は plan の最後の task の行にだけ書く（他は `-`）。Chain でつないだ plan の経過は前の plan の Chain 行の時刻から」に書き換える（±0）。PROCESS.md:518 の所要時間にも同じ起点を 1 句足す（±0）

#### IA-07 vault のパスの書き方が 4 通りあり、締め 2 がコード repo からの相対パスになっている
- 事実: pointer:35・:39 は `../vault/projects/__PROJECT_NAME__/…`、:71 は `plans/<plan名>.ledger.md`、:72 は「tasks/_LEDGER.md へ task ごとに 1 行 append」、:74 は `vault/projects/__PROJECT_NAME__/LEARNINGS.md`（再読済）
- 具体例: 守った場合は、plan を閉じたら `../vault/projects/<名>/tasks/_LEDGER.md` に追記する。破った場合は、コード repo の直下で `>> tasks/_LEDGER.md` を打ち、赤になるか、コード repo に `tasks/_LEDGER.md` ができる。Task 3 の Ruling は同じ理由で _RUNS.md だけを直した
- 正本: `../vault/projects/__PROJECT_NAME__/` で書く形（pointer:35・:39、Task 3 の Ruling）
- 修正: pointer:71・:72・:74 を `../vault/projects/__PROJECT_NAME__/…` に書き換える（±0）

#### IA-08 並列の phase で vault の作業ツリーを共有するのに、起動時の点検と締め 5 が他の phase の未コミット分を考えていない
- 事実: PROCESS.md:626 は、パス指定の commit を「番号を採る書き込み」だけに求め、「LEARNINGS と plans/_RUNS.md は追記だけ」とする。pointer:21-22 は起動時に `git -C ../vault status --short -- projects/__PROJECT_NAME__/` で「締めを飛ばしたセッションの痕跡」を見る。:75 は「5. commit」とだけ書く（再読済）
- 具体例: 守った場合は、自分の phase が書いた path だけを commit し、他の phase の追記は痕跡と読まない。破った場合は、phase B の起動時に phase A の未コミットの追記を痕跡と読んでユーザーに尋ねる。あるいは phase A の書きかけを自分の commit に混ぜる
- 正本: PROCESS §9.3（並列の phase の約束）。spec §5 のリスク「書き込み経路が phase の数だけに増える」の受け皿にあたる
- 修正: PROCESS.md:626 の「その場でパス指定の commit」を「vault の commit はすべてパス指定（番号を採る書き込みはその場で）」に書き換える（±0）。pointer:22 に「（並列の phase では他の phase の行を除いて）」を足す（±0）

#### IA-09 STD-K の追記に当て札も「新規プロジェクトに効く」も無い
- 事実: CHANGELOG.md:22 は「DECISIONS STD-K: …上書きするのは PROCESS §11.3・§11.4 で判定したものだけ」。当て札の表 :33-42 に `vault:DECISIONS.md` が無く、:57 の慣行「新規プロジェクトに効く」も書かれていない。当てた先の PROCESS.md:715 は「（DECISIONS STD-K）」を根拠に指している（再読済）
- 具体例: 守った場合は、当てる人が STD-K の 2 行も入れるか、入れないと分かる。破った場合は、当てたプロジェクトの §11.3 が指す STD-K に上書きの文が無く、根拠が宙に浮く
- 正本: CHANGELOG の当て札の表（当てる人が最初に読む）
- 修正: 当て札 v4.4-11 を足す（+1。`vault:DECISIONS.md` STD-K、確かめる行 `PROCESS §11.3・PROCESS §11.4`）。代わりに :22 の本文行を当て札の内容欄へ寄せて削る（−1）

#### IA-10 ⑤ と hook の新しい確認が、更新時の試験にも発火の確認の正本にも無い
- 事実: scripts/README.md:223 のハーネス更新は「①〜④ を固定課題で 1 周」、:224 の hook 仕様は「④ の発火確認」。PROCESS.md:160 は発火の確認の正を `.codex/hooks/README.md` とするが、同ファイル:97 は「a-<agent_id> が増える」だけ。子ごとの `s-<session>-<agent_id>`・anomaly.log の確認は scripts/README.md:136 にしか無い（再読済）
- 具体例: 守った場合は、Claude Code の版を上げたら ⑤ も「未観測」に戻し、並列の 1 周で確かめる。破った場合は、版上げで作業ツリーの隔離が変わっても ⑤ が「成立」のまま残る。.codex 側の手順で hook を入れた人が、合計の数え落としを確かめない
- 正本: scripts/README「ハーネスの SDD 適用条件」（⑤ の定義）と「ターン上限 hook」（CHANGELOG.md:20 の PC ごとの作業が指す）
- 修正: scripts/README.md:223 を「①〜⑤」にする（±0）。:224 を「④・⑤（子ごとのファイル）」にする（±0）。.codex/hooks/README.md:97 の注釈を「a-<agent_id> が増える（並列は scripts/README「ターン上限 hook」）」にする（±0）

#### IA-11 A判定の N 本の並列の道具・条件が 3 通りに読める
- 事実: PROCESS.md:763 は段 4 に「A判定の N 本（§5.4）」を置き、道具を dispatching-parallel-agents とする（:765 も段 4 に使うとする）。:767 は「書く課題は段 3 の subagent-driven-development で、条件 1〜4 で決める」、:321 は「同じ task の N 本には §11.4 の条件 1〜4 を掛けない」（再読済）
- 具体例: 守った場合は、N 本を §5.4 の手順（条件 7 だけ）で同時に出す。破った場合は、:767 に従って N 本に条件 1〜4 を掛ける。`Files:` が全部重なるので、いつも順に回すことになる
- 正本: §5.4:321。Task 2 の Ruling と spec §2.6 の「条件 1〜4 は別の task 同士」に合う
- 修正: PROCESS.md:767 の末尾に「（A判定の N 本は §5.4）」を足す（±0）

#### IA-12 §11.3 の 5 の置き場「§6.6」に finishing の文が無い
- 事実: PROCESS.md:724 は「ローカル merge は前もって答える（残りの所見が 0 のときだけ）…→ §6.6・pointer」。§6.6（:479-490）には merge・finishing・基準ブランチの文が無い。pointer:45 は「節目でない phase で…0 なら」と、条件に phase も含めている（再読済）
- 具体例: 守った場合は、§11.3 から pointer に飛び、節目でない phase に限ってローカル merge を選ぶ。破った場合は、§11.3 の判定欄だけを読み、節目の phase でもメニューを出さずに merge する
- 正本: pointer:45（行動は置き場に 1 回だけ。§11.3:716）
- 修正: PROCESS.md:724 の判定欄を「ローカル merge は前もって答える。push と本番ブランチへの反映は残す → pointer」に書き換える（±0。条件の再説と §6.6 を外す）

#### IA-13 節目の条件「`**Eval:**` に O」が Eval の値と食い違う
- 事実: PROCESS.md:484 は「`**Eval:**` に H・O（S4。事後確認はこの phase の終わりで見せる）」。:104 の Eval は `M / M+A / M+H` で、:367 は O を「ゲートでのみ実施する」とし、:732 も「O はゲート」（再読済）
- 具体例: 守った場合は、H を含む phase だけを節目にし、O はゲートで扱う。破った場合は、O を phase の終わりの事後確認として見せようとし、§5.5 と食い違う
- 正本: §5.5・§11.3 の 13
- 修正: PROCESS.md:484 の「H・O」を「H」に書き換える（±0）

#### IA-14 所掌の列挙が v4.4 の追加を含まない
- 事実: PROCESS.md:15-16 は「本書は superpowers に無い規約——判定種別・…・学びの回路——だけを持つ」、:25 は「止まる・聞く・並列の基準は §11 に置く」。DECISIONS.md:122 も同じ列挙。POINTER_CLAUDE.md:64-73 の「書く（小さく、変わらないもの）」には前もっての答えが無いが、その答えは superpowers の版で変わる（scripts/README.md:225）（再読済）
- 具体例: 守った場合は、superpowers の版上げのとき、列挙を見て §11.3・pointer の答えも突き合わせる。破った場合は、列挙だけを見て §11 を「superpowers と重なる規約」と読み、消すか移す
- 正本: PROCESS.md:25 と §11（記録された意図: spec §2.0）
- 修正: PROCESS.md:16、DECISIONS.md:122 の列挙に「止まる・聞く・並列の基準（§11）・phase（§6.6）」を足す（±0）。POINTER_CLAUDE.md:69 の「工程の入口」に「superpowers の止まりへの前もっての答え（PROCESS §11.3。版で変わる）」を足す（±0）

#### IA-15 確認の時点の「事前」と「不要」が重なる
- 事実: PROCESS.md:684 の事前は「S1・S2・S3・S5・S6 のどれかに当たる」で止まる。:686 の不要は「記録から導ける（§11.2 の Q1 不成立）か…」で聞かない。:724 は push を、記録の有無に関わらず「残す」としている（再読済）
- 具体例: 守った場合は、記録に「push してよい」とあっても、§11.3 で残すとした push は止まって聞く。破った場合は、:686 を根拠に push・本番への反映を黙って進める
- 正本: §11.2（資格）と §11.3 の「残す」。spec:220 は「基準に当たる止まりは 1 つも外さない」
- 修正: PROCESS.md:684 の条件欄を「…に当たり、記録から導けない（§11.2）。§11.3 で残すとした止まりは記録があっても残す」に書き換える（±0）

#### IA-16 reason の分類が重なる
- 事実: PROCESS.md:792 は `red`（verify・出口指標の赤）・`breaker`・`gate` と `S1`〜`S6` を並べた分類にしている。一方 :490 は出口指標の赤による停止を「S5」とし、:679 は反復・再生成の上限を S5 とする（再読済）
- 具体例: 守った場合は、2 回目の赤で止まったら決まった 1 つ（例 `red`）を書く。破った場合は、同じ止まりをセッションによって `red` と `S5` に分けて書き、週次の集約の内訳がずれる
- 正本: §11.5:792
- 修正: PROCESS.md:792 に優先の 1 句「複数に当たれば gate・breaker・red・context・env を S より先に」を足す（±0）

#### IA-17 「同時に触るのは並列の phase だけ」が 4 箇所にある
- 事実: PROCESS.md:624「同一プロジェクトを 2 つのセッションで同時に触るのは、並列の phase（§6.6）だけ」と同じことが README.md:53、POINTER_CLAUDE.md:26、scripts/README.md:69 にも書かれている。README.md:53 は太字が「1プロジェクト＝1セッション＝どちらか一方のツール」で、例外が括弧に入っている（再読済）
- 具体例: 守った場合は、3 文書が §9.3 へのリンクだけを持つ。破った場合は、次に約束を変えたとき 4 箇所を直す必要がある（HANDOFF.md:230 の v1.1 と同じ型）
- 正本: PROCESS §9.3:624
- 修正: README.md:53、POINTER_CLAUDE.md:26、scripts/README.md:69-70 を「同時作業は PROCESS §9.3」のリンク 1 句にする（−1〜2）

#### IA-18 CHANGELOG の hook の重さが先行測定の値になっている
- 事実: CHANGELOG.md:20 は「子のファイル 60 個で 1 回あたり +18%（測定）」。progress.md:36 は先行測定（+18%）、:113 は「G5-2: 新旧を交互に 20 回ずつ…1.03 倍」（再読済）
- 具体例: 守った場合は、版の記録に交互の測定（1.03 倍）を書く。破った場合は、+18% を根拠に hook の差し替えを渋る PC が出る
- 正本: G5-2（d16bc97 で測り方を交互に直した後の値）
- 修正: CHANGELOG.md:20 の「+18%（測定）」を「1.03 倍（新旧を交互に 20 回）」に書き換える（±0）

#### IA-19 CHANGELOG が指す実装の design-review の記録が無い
- 事実: CHANGELOG.md:14 は「docs/DESIGN_REVIEW_2026-10-13_v4.4.md（実装）」を指しているが、HEAD にこのファイルが無い（ls で確認）。progress.md の Task 6 deferred に「R1 で作る」とある（再読済）
- 具体例: 守った場合は、版コミットの前にこの記録ができている。破った場合は、版のリンクが切れたまま残る
- 正本: CHANGELOG.md:14
- 修正: 本レビューの記録をそのパスに置いてから版コミットする（±0）

### 文書別の要約提案

| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| PROCESS.md | 794 | 役割と委譲（§1・§2）／後退と再生成（§3・§4）／判定 M・A・O・H（§5）／ゲートと phase（§6）／閾値は §7 だけ／止まる・聞く・並列と観測の行（§11） | −3〜5（:540 の削除、:724 の行動の再説、:765-767 の dispatching-parallel-agents の本文の要約をスキル名への参照にする） |
| scripts/pointer.template.md | 96 | vault の場所／読む順／工程と前もっての答え（§11.3 を指す）／セッション運用と締め（Run 行を締めへ）／委譲 | −1（:57 は :54 の §11.1 S5 に含まれる）。他は ±0 の書き換え |
| scripts/README.md | 520 | 導入手順／適用条件 ①〜⑤（⑤ の扱いは PROCESS §11.4 を指す）／superpowers の版と更新の試験 | ±0〜−1（:69-70 の再説） |
| CHANGELOG.md | 687 | v4.4 の節と当て札 v4.4-1〜11 | ±0 |
| DECISIONS.md | 156 | STD-K の決定の列挙に §11・§6.6 | ±0 |
| tasks/_LEDGER.md | 54 | 結果列は plan の最後の task の行だけ | ±0 |
| README.md／POINTER_CLAUDE.md／START_HERE.md | 67／81／138 | 同時作業は §9.3 へのリンク | −1〜2 |
| .codex/hooks/README.md | 103 | 発火の確認から並列の確認（scripts/README）を指す | ±0 |
| .claude/skills/promote-review/SKILL.md | 140 | 変更なし（(d) は §11.5 と一致） | 0 |

### 優先 3 件

1. **IA-01（判定の土台）**: v4.4 の効果判定（spec §4）、撤退条件 ③、_LEDGER の経過は、どれも Run 行の start に依る。その start が定義されておらず、書く時点も締めに入っていない。このままだと観測が黙ってずれる。直しは pointer の締め 6 と §11.5 の 1 句（±0）
2. **IA-03（速度）**: 適用可否の正である scripts/README が「⑤ 未観測なら並列にしない」とだけ書いている。今は 3 ハーネスとも未観測なので、読むだけの並列まで止まり、Codex・OpenCode では ⑤ を観測する道も無い。オーナーの「並列を積極的に」が始まらない。3 か所の書き換え（±0）
3. **IA-04（安全）**: 節目かどうかが、承認・merge を外す唯一の前提なのに、spec にも plan にも書く欄が無い。オーナーが承認しないまま判定が決まる。§6.6:482 と §2.2:108 の書き換え（±0）。次点は IA-02（毎 plan、締め 1 を controller の手応えで飛ばせる）と IA-05（節目の plan で、承認の後に dry-run が入る）

### 台帳の数

主題 67 / 重複 1 / 矛盾 13（IA-02・03・05・08・09・10・11・12・13・14・15・18・19）/ 観測不能 3（IA-01・04・16）/ 値の散在 2（IA-06・07）
前回 17 件（A-01〜A-17）のうち 再現 2 / 解消 14 / 消失→再判定 1

### 前回の記録との照合（docs/DESIGN_REVIEW_2026-10-13_v4.4-spec.md の A-*。手順 2〜7 の後に読んだ）

| 前回 ID | 判定 | 今回 |
|---|---|---|
| A-01 | 解消 | §11.5 に Run・Asked（覆した）・Unasked・Chain、置き場 `_RUNS.md`。ただし start の定義と締めでの位置は IA-01（新） |
| A-02 | 解消 | 締めの 2 段、context 率はユーザーが見る。controller に「逼迫」を判断させる文が残ったのは IA-02（新） |
| A-03 | 解消 | pointer:27 に §6.6・§11。plan への追加は §2.2 の表に（:105-109） |
| A-04 | 再現（一部） | ③ は none を数える形に直った。経過・介入の _LEDGER との二重と粒度は IA-06 |
| A-05 | 解消 | §2.1:83-84 に G2 を含む 4 条件、判定は task ごと・実行は plan ごと |
| A-06 | 解消 | README・POINTER_CLAUDE・scripts/README が §9.3 を指し、採番は §9.3:626。vault の作業ツリーの共有の残りは IA-08（新） |
| A-07 | 解消 | §5.4:321 は Shared が なし のときだけ同時、条件 7 は起動直後。道具の 3 通りは IA-11（新） |
| A-08 | 解消 | §5.3:286 にデータ越境の点検 |
| A-09 | 再現（一部） | §11.3:716「表は判定と置き場まで」。5 の判定欄が条件を再説し、置き場 §6.6 に文が無いのは IA-12 |
| A-10 | 解消 | 手順書は APPLY_RELEASE・MIGRATE だけ（§11.2:699）。dry-run の時点の後の精緻化が pointer に届いていないのは IA-05（新） |
| A-11 | 解消 | STD-K:129-130、scripts/README:225 の依る本文。⑤ を更新の試験に入れていないのは IA-10（新） |
| A-12 | 解消 | §1:38 の責務 |
| A-13 | 解消 | promote-review:61 の (d) |
| A-14 | 解消 | §11.2:709 |
| A-15 | 解消 | §2.5 の 1 行を削除（layout.test の否定の語にもある） |
| A-16 | 解消 | pointer:46・:95 の local 枠 |
| A-17 | 消失→再判定 | 今回の台帳（文書）に無い。台帳に戻して再判定した。受入のコマンドは spec §3 と CHANGELOG.md:680 で同じ `node --test "scripts/test/*.test.mjs"`。progress.md に 59/59 の記録がある。本レビューは読み取り専用なので実行しておらず、赤かどうかは判定しない（文書の矛盾としては無し） |

## design-review（実装）観点 B — superpowers 6.4.1 との適合と実行可能性

- 対象: project_template v4.4（作業ツリー `.claude/worktrees/v4.4`、`pre-v4.4..HEAD` = 78c7792..673c141）。場所は HEAD 673c141 の file:line
- 正: spec `docs/superpowers/specs/2026-10-13-run-length-design.md`（§0 は再論しない）。実走の記録: `.superpowers/sdd/2026-10-13-v4.4-run-length/progress.md`（以下 ledger。作業ツリーを片付けた後は docs/superpowers/plans/2026-10-13-v4.4-run-length.ledger.md）
- 略: SP = superpowers 6.4.1 `skills/`。SDD = subagent-driven-development/SKILL.md、EP = executing-plans/SKILL.md、PDR = writing-plans/plan-document-reviewer-prompt.md、FDB = finishing-a-development-branch/SKILL.md、UGW = using-git-worktrees/SKILL.md、DPA = dispatching-parallel-agents/SKILL.md、US = using-superpowers/SKILL.md
- 台帳: scratchpad `dr2-B-ledger.md`（72 行）

### 一覧

| ID | 種別 | リスク | 場所 | 一言 | 前回 ID |
|---|---|---|---|---|---|
| IB-01 | 観測可能性 | 沈黙×委譲時 | PROCESS.md:485, pointer:45 | 連結の条件「残り 0」が ledger から読めない（`Final:` は EP だけ、重さの欄なし） | B-02 の修正の穴 |
| IB-02 | 観測可能性 | 沈黙×委譲時 | PROCESS.md:486 | 承認の代わりの plan レビューの子の雛形は「Approve unless」で、基準の返し方が無い（6.4.1 で孤立した雛形） | B-03 の修正の穴 |
| IB-03 | 矛盾 | 沈黙×委譲時 | PROCESS.md:760, :486-487 | 段 1 で dry-run と plan レビューを同時に → dry-run で直した plan がレビューされない | — |
| IB-04 | 矛盾 | 沈黙×委譲時 | PROCESS.md:777 | 読むだけの並列・⑤ の 1 回目が hook の写しの版を条件にしない（旧 hook は合計を数え落とす） | B-09 の修正の穴 |
| IB-05 | 矛盾 | 沈黙×委譲時 | PROCESS.md:751 | 条件 5 に fix round の Ruling で Files を広げる場合が無く、実走は Ruling で外れを採った | — |
| IB-06 | 矛盾 | 沈黙×委譲時 | PROCESS.md:715, DECISIONS.md:129 | 上書きの範囲の宣言が「足す側」（§11.1 の事前の止まり > SDD の 4 つ）を含まない | — |
| IB-07 | 観測可能性 | 沈黙×委譲時 | PROCESS.md:789, :85 | 並列の結果の行が無い。実走は 2 組に `Parallel:` 6 行、`Delegated:` 0 行 | — |
| IB-08 | 矛盾・値の散在 | 手間×委譲時 | scripts/README.md:158, :167, pointer:47, PROCESS.md:777 | 段 ⑤ の範囲が 4 か所で違う（README は読むだけの並列まで止める） | B-09 の修正の穴 |
| IB-09 | 矛盾 | 手間×委譲時 | PROCESS.md:752-753, :774-775 | 検査 7「組を閉じる前に HEAD = BASE」が逐次の取り込みと両立しない。条件 6 の戻し方が無い | B-05 の修正の穴 |
| IB-10 | 矛盾（一覧の欠け） | 沈黙×稀 | scripts/README.md:225 | 改版の試験の「依る本文」に UGW Step 0・PDR・ledger の行の形・SDD/EP の「4 つだけ」が無い | （B-12 は解消。新規） |
| IB-11 | 矛盾 | 沈黙×稀 | PROCESS.md:775 | 並列の task の L3 の巻き戻しが下流の task を打ち消さない | B-04 の修正の穴 |
| IB-12 | 矛盾 | 赤×稀 | pointer:45, PROCESS.md:489, :625 | 並列の phase では finishing の前もっての答え（ローカル merge）が実行できる形でない | B-06 の修正の穴 |
| IB-13 | 矛盾 | 手間×稀 | PROCESS.md:763, :767, :321 | A判定の N 本の使うスキルが 3 か所で食い違う | — |
| IB-14 | 矛盾 | 手間×稀 | PROCESS.md:724 | §11.3 行 5 の置き場「§6.6」に記述が無い（deferred minor のまま） | — |

### 指摘

#### IB-01 連結の条件「残り 0」が ledger から読めない
- 事実: PROCESS.md:485「前の plan の最終レビューの残り（ledger の `Final:`・parked の行のうち Critical・Important）が 0」。`Final:` 行は EP だけが定め（SP/EP:263・272・281・287。重さの欄なし、`Final: Ruling:` は Declined to judge と直さない所見の両方）、SDD は最終の残りを「park with rulings」とし接頭辞を定めない（SP/SDD:465-466）（再読済）
- 具体例: 守った = SDD の最終レビューで直さずに残した Important を `Final: Ruling: Important — <所見> — …` と書き、連結の前に 0 件を grep で確かめる。破った = SDD の plan で残りを重さなしの parked 行で書き、compaction の後に「`Final:` 行が無い＝0」と読んで finishing をメニュー無しのローカル merge で通す。SP/SDD:467-469 が残りをオーナーに届ける唯一の場所とするメニューが出ず、所見は節目まで届かない
- 正本: PROCESS §6.6 の条件を残し、行の形を SDD・EP 共通に決める。理由: B-02 の修正意図（残りが届く場所を残す）を機械で確かめられる形にする
- 修正: PROCESS.md:485 書き換え「（ledger の `Final:`・parked の行のうち Critical・Important）」→「（最終レビューで直さずに残した Critical・Important。SDD でも EP の形 `Final: Ruling: <重さ> — <所見> — …` で ledger に書く）」±0 行

#### IB-02 承認の代わりの plan レビューの子の雛形が基準の判定に向かない
- 事実: PROCESS.md:486「plan レビューの子（writing-plans の plan-document-reviewer の雛形）に §11.1 の基準表と plan の「決めたこと」を渡し…基準に当たる判断の有無を返させる」。雛形は「Approve unless there are serious gaps」、出力は `Status: Approved | Issues Found` だけ（SP/PDR:33-34, :38-43）。6.4.1 の SKILL.md はどれもこの雛形を指さず、SP/writing-plans/SKILL.md:155 は自己点検を「not a subagent dispatch」とする（再読済）
- 具体例: 守った = dispatch に「基準ごとに『当たる: <決めたことの行> — <S>』か『なし』を返す。Approve の線は spec 整合にだけ使う」と書き、全基準の返しを見て始める。破った = 雛形に基準表を添えただけで、子は Buildability を見て `Approved` を返し、欄が無いので controller が「当たり 0」と読み、S2 に当たる決めたこと（帳票の丸め）を承認なしで実装に入る
- 正本: PROCESS §6.6 に返しの形を書く。理由: 節目でない phase ではこの子がオーナーの承認の代わり（PROCESS.md:723）で、基準の当てはめの唯一の外の目
- 修正: PROCESS.md:486 書き換え（「…の有無を返させる」→「…を基準ごとに『当たる判断（決めたことの行と S）』か『なし』で返させる。雛形の Approve の線は spec 整合にだけ使う」）±0 行。雛形の版依存は IB-10

#### IB-03 段 1 の dry-run と plan レビューの同時実行
- 事実: PROCESS.md:760「1 実装計画 | 調べもの…、dry-run、plan レビュー、…」を同時に回す。PROCESS.md:486-487「1 件でも当たれば止まる。当たらなければ dry-run（§2.2）を通して、承認を待たずに始める」（再読済）
- 具体例: 守った = 子が返ってから dry-run を回し、dry-run で plan を直したら直した版で子をもう 1 回。破った = 同時に出し、dry-run が plan を直して「決めたこと」に足す（v4.4 では 4 件。plan:62-64）。子は直す前の版を Approved とし、足された判断は基準の目を通らずに承認なしで始まる。SP/DPA:42-43・:131（related なら並列にしない）にも当たる
- 正本: PROCESS §6.6 の順（レビュー → dry-run）。理由: 承認の代わりの目が、始める版を見ている必要
- 修正: PROCESS.md:760 削除「dry-run、」±0 行（同時に回すなら同じ欄に「dry-run で plan を直したら plan レビューをやり直す」±0）

#### IB-04 読むだけの並列と ⑤ の 1 回目が hook の写しの版を条件にしない
- 事実: PROCESS.md:777「読むだけの並列（段 1・2・4 と不具合調査）は ⑤ を待たない（書き込みが重ならない）」。pre-v4.4 の hook は共有の `s-<session>` を読んで +1 して書く（pre-v4.4:.claude/hooks/subagent-turn-cap.sh:32）。差し替えは「PC ごとの作業」で当て札に無い（CHANGELOG.md:20, :27-42）（再読済）
- 具体例: 守った = その PC・repo の hook が子ごとのファイルを作る版（scripts/README.md:136 の確認）であることを確かめてから同時に出す。破った = 当て札 v4.4-2 だけを当てたプロジェクト（Codex の hook は repo ごとの写し）や別の PC で reviewer 3 本を同時に出し、hook が同じ `s-<session>` を書き合い、§7 のセッション合計 1,500（PROCESS.md:508）が黙って遅れる。この版の 1 回目の並列（ledger:56）も差し替え（ledger:114）の前に走った
- 正本: 「書き込みが重ならない」に hook のカウンタを含める。理由: B-09 で直した数え落としは、hook の写しの版が揃って初めて消える
- 修正: PROCESS.md:777 書き換え（「（書き込みが重ならない）」→「（書き込みが重ならない。hook の写しが子ごとのファイルの版であること。scripts/README「ターン上限 hook」）」）±0。CHANGELOG.md:34（v4.4-2）に「hook の写しを先に差し替える」±0

#### IB-05 条件 5 に fix round の Ruling で Files を広げる場合が無い
- 事実: PROCESS.md:751「差分が宣言した `Files:` に収まる。はみ出たら並列の結果を採らず、他を取り込んだ後に順に回し直す」。実走は Task 3 の fix round の Ruling で Files の外の PROCESS.md を変え、結果を採った（ledger:72, :78, :111）（再読済）
- 具体例: 守った = 広げる前に、組の他の task の `Files:`・`**Shared:**` と重ならないこと（条件 1・3）を確かめ `Parallel:` 行に足す。重なれば順に回す。破った = 他の task も同じ文書を触る組で Ruling で広げ、「Ruling による外れ」として採り、merge で一方の変更が消える。決定論の条件が Ruling で黙って外れる
- 正本: 条件 5 に Ruling の扱いを 1 文。理由: spec §0「条件が決まっていれば問題ない」は外れ方も決定論であることが前提
- 修正: PROCESS.md:751 の後に追加 +1 行（上の守った例の文）。代わりに消す行: 無し（決定論の穴を塞ぐ）

#### IB-06 上書きの範囲の宣言が「足す側」を含まない
- 事実: PROCESS.md:715「上書きするのは下の表で「前もって答える」としたものと、§11.4 の並列…だけ」（DECISIONS.md:129 も同じ）。§11.1 の事前（PROCESS.md:676-679, :684。S2 業務ルール・S3 範囲の外・S5 推奨に当て推量）は、SP/SDD:19-20「A running plan does not wait on a human」・:27-31「Four things stop you, and only these」より多く止める（再読済）
- 具体例: 守った = SDD の実行中に「前の月の出荷を取り消せるか」（S2）が出たら pointer:35 に従って止まる。破った = 「上書きは表の行と並列だけ」（PROCESS.md:715・pointer:42）を読み、SDD の「4 つだけ」が残ると解して S2 を Ruling で進める（spec §1.1 の fg-cancel の型）
- 正本: 上書きは 2 方向と書く。理由: 実際の規約（pointer:35・§11.1）は足す側も上書きし、US:65 の「明示」に乗っているのは pointer:35
- 修正: PROCESS.md:715 書き換え（「上書きは外す側〔下の表の『前もって答える』と §11.4 の並列〕と足す側〔§11.1 の事前の基準。SDD・EP の『止まるのは 4 つだけ』より広い〕だけ」）±0。DECISIONS.md:129 同じ ±0。pointer:42 は外す側の見出しなのでそのまま

#### IB-07 並列の結果の行が無く、初回で観測の行がぶれた・欠けた
- 事実: PROCESS.md:789 の `Parallel:` は dispatch の前の 1 行だけ。実走の ledger は 2 組に `Parallel:` 6 行（ledger:54-56, :68, :87, :111。不変条件・dispatch・検査・閉じを自由文で）、`Delegated:` は 0 行（PROCESS.md:85 は SDD に出した task ごとに 1 行。6 task を SDD。plan:59）（再読済）
- 具体例: 守った = 組ごとに開始 1 行と閉じ 1 行（`Parallel: close BASE <sha7> — 検査 5/6/7 — 順に戻した task`）、SDD の task ごとに `Delegated:`。破った = 週次の集約が `Parallel:` を数えて 6 組と読み、spec §4 の P（spec:363「組の数…条件 5・6 で順に戻した回数」）が出せない。`Delegated:` 0 は H1 の外れ（spec:359）と区別できない
- 正本: PROCESS §11.5 の表に閉じの行の形。理由: 独走と並列の判定の材料はこの行だけ（PROCESS.md:794）
- 修正: PROCESS.md:789 の後に閉じの行 +1 行。pointer:71（締め 2）の「保存ファイルがあることを確かめる」に「（`Delegated:`・`Parallel:` の行も）」±0。代わりに消す行: 無し

#### IB-08 段 ⑤ の範囲が 4 か所で違う
- 事実: scripts/README.md:158「⑤ が未観測のハーネスでは並列にせず順に回す」（例外なし。:155 は「判定はここだけ」）。PROCESS.md:777 は実装の並列（段 3）だけ・1 回目は本番の作業で可・読むだけは待たない。pointer:47 は 1 回目の道を書かない（再読済）
- 具体例: 守った = ⑤ が未観測でも reviewer・期待値の子は DPA で同時に出し、実装の並列の 1 回目は検査 5〜7 を付けて回す。破った = README に従い、Claude Code（HEAD で未観測。README.md:166）でも reviewer を順に出す。pointer:47 だけを読む controller は 1 回目を回さず、Codex・OpenCode の ⑤ がいつまでも未観測
- 正本: PROCESS.md:777。理由: 記録された意図（CHANGELOG.md:21、Task 1・3 の Ruling ledger:26・:70）と一致
- 修正: README.md:158 書き換え（→「作業ツリーを分けた実装の並列を順に回す（範囲と 1 回目の観測は PROCESS §11.4）」）±0。README.md:167「並列は」→「実装の並列は」±0。pointer:47 の「実装の並列（…）は…（PROCESS §11.4）」を「ハーネスの条件（段 ⑤）は PROCESS §11.4」に 削除（約 1 行分）

#### IB-09 検査 6・7 の時点が逐次の取り込みと合わない
- 事実: PROCESS.md:753「組を閉じる前に、controller の作業ツリーが `HEAD = BASE`…」、PROCESS.md:774「レビューが閉じた task から `git merge --no-ff` で取り込む」。実走は「最初の取り込みの前に」で確かめ（ledger:68, :111）、組が重なり BASE が 2 つあった（ledger:85, :87）。条件 6（PROCESS.md:752）の「順に回す側へ戻す」は取り込んだ後の戻し方が無い（revert -m 1 は L2・L3 だけ。PROCESS.md:775）（再読済）
- 具体例: 守った = 最初の merge の前（組ごとの BASE で）に不変条件を確かめ、条件 6 が赤なら取り込んだ merge commit を `git revert -m 1` で戻して順に回す。破った = 文言どおり組を閉じる前に確かめ、HEAD ≠ BASE を「崩れ」と読んで正しい組の結果を捨てる。または条件 6 の赤で `reset --hard` を使い、兄弟の取り込みまで消す
- 正本: 実走の読み。理由: 子の書き込みが controller のツリーに落ちたかを見る目的に合い、逐次の取り込みと両立する
- 修正: PROCESS.md:753「組を閉じる前に」→「最初の取り込みの前に（組ごとの BASE で）」±0。PROCESS.md:775「並列の task の L2・L3 の巻き戻しは」→「並列の task の取り込みを戻すとき（条件 6・L2・L3）は」±0

#### IB-10 改版の試験の「依る本文」の欠け
- 事実: scripts/README.md:225 の一覧に、UGW の Step 0（pointer:46 が名指し。SP/UGW:41-45）、PDR（PROCESS.md:486。6.4.1 でどの SKILL.md も指さない）、ledger の行の形（`Final:`・parked・`Task <N>: complete`。PROCESS.md:485, :774）、SDD・EP の「止まるのは 4 つだけ」（IB-06）が無い。DECISIONS.md:130 はこの一覧を正とする（再読済）
- 具体例: 守った = 次の版で PDR が消えた・`Final:` の形が変わったことを差分で拾い、PROCESS §6.6 を直す。破った = 一覧に無いので見ず、plan レビューの子が雛形無しで dispatch され、連結の条件が別の形の行を 0 と読む
- 正本: scripts/README.md:225。理由: STD-K（DECISIONS.md:130）がここを指す
- 修正: README.md:225 の括弧内に 4 項目を足す ±0 行

#### IB-11 並列の task の L3 の巻き戻しが下流を打ち消さない
- 事実: PROCESS.md:775「並列の task の L2・L3 の巻き戻しは merge commit の `git revert -m 1`」。L3 は「破棄。下流 task も全て再生成」（PROCESS.md:174）（再読済）
- 具体例: 守った = L3 の task の merge と、それを `Consumes` した後の task の取り込みも打ち消す。破った = その task の merge だけを revert し、概念を使った後続の task が plan のブランチに残る
- 正本: PROCESS §3 の L3。理由: 後退階層の定義
- 修正: PROCESS.md:775 に「L3 は下流の task の取り込みも同じく打ち消す」±0

#### IB-12 並列の phase で finishing の前もっての答えが実行できる形でない
- 事実: pointer:45「基準ブランチは plan の冒頭に書いた phase の作業ブランチ」、PROCESS.md:489・:625「phase ごとに別の作業ツリーとブランチ」。FDB の Option 1 は main の作業ツリーで `git checkout <base-branch>`（SP/FDB:90-96）。SP/UGW:33 は linked worktree の中では新しい worktree を作らない（再読済）
- 具体例: 守った = phase B の plan を phase B の作業ツリーで phase-b の上に回し、finishing は「そのまま」を選び、取り込みは節目。破った = phase B の作業ツリーでは plan のブランチが切られず「phase-b を phase-b へ merge」になるか、plan のブランチを切っても main の作業ツリーでの `git checkout phase-b` が「already checked out」で赤
- 正本: pointer の finishing の答え。理由: 前もって答えた手順が並列の phase でも動く必要がある
- 修正: pointer:45 に「並列の phase では plan を phase の作業ツリーで回し、finishing は『そのまま』を選ぶ（取り込みは節目）」+0（同じ行）。オーナーの判断が要るなら節目で聞く

#### IB-13 A判定の N 本のスキルの割り当て
- 事実: PROCESS.md:763 段 4 の「A判定の N 本（§5.4）」の使うスキルは DPA。PROCESS.md:767「同じファイルを書く課題には使わない…書く課題は段 3 の subagent-driven-development で、条件 1〜4 で決める」。PROCESS.md:321 は N 本に条件 1〜4 を掛けない（再読済）
- 具体例: 守った = N 本は §5.4 の手順（作業ツリーごとの implementer、⑤ と条件 7、採る 1 本だけ取り込む）で回す。破った = DPA の「Integrate all changes」（SP/DPA:85）に従い N 本を取り込もうとする、または条件 1〜4 で「Files が重なる」と判定して順に回す
- 正本: PROCESS §5.4。理由: N 本の手順を持つ節
- 修正: PROCESS.md:763 から「A判定の N 本（§5.4）、」を削り、PROCESS.md:762（段 3）に「A判定の N 本（§5.4 の手順）」±0

#### IB-14 §11.3 行 5 の置き場
- 事実: PROCESS.md:724「ローカル merge は前もって答える…→ §6.6・pointer」。§6.6（PROCESS.md:479-490）に finishing・ローカル merge の記述は無い。ledger:31 の deferred minor のまま（再読済）
- 具体例: 守った = 行 5 から pointer:45 に行き着く。破った = §6.6 を読んで答えが無く、finishing のメニューを出して止まる（Run の `none`）
- 正本: pointer:45。理由: 行動は置き場に 1 回（PROCESS.md:716）
- 修正: PROCESS.md:724「→ §6.6・pointer」→「→ pointer」±0

### 文書別の要約提案

| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| PROCESS.md | 794 | §6.6 phase と連結の 2 条件（残りの行の形つき）／§11.1〜11.2 基準・資格／§11.3 判定表（上書きは 2 方向）／§11.4 条件 1〜7（時点を取り込みに合わせる）・段の表・SDD の道具／§11.5 観測の行（開始と閉じ） | ±0〜+2（IB-05・IB-07 の +2、IB-03・IB-13 は語の削除） |
| scripts/pointer.template.md | 96 | 前もっての答え 4 行（finishing に並列の phase）＋並列 1 行（⑤ は §11.4 へ参照） | 約 -1 行分（pointer:47 の ⑤ の再説） |
| scripts/README.md | 520 | 適用条件表（⑤ は実装の並列だけ）／改版の試験の依る本文の一覧 | ±0 |
| DECISIONS.md | 156 | STD-K の上書き 2 方向と依る本文の参照 | ±0 |

### 優先 3 件

安全・品質を先に、次に文脈を持たない子の判断、次に並列（速度）。

1. **IB-01（連結の安全弁が読めない）**: 次の plan へ進む条件「最終レビューの残り 0」を、SDD・EP 共通の `Final: Ruling: <重さ> — …` 行で数える（PROCESS.md:485 書き換え ±0）。今の文言は SDD の plan では 0 と読めてしまい、残りの所見がオーナーに届く唯一のメニューを黙って飛ばす
2. **IB-02・IB-03（承認の代わりの目）**: plan レビューの子に基準ごとの返しの形を指定し（PROCESS.md:486 ±0）、dry-run はレビューの後（PROCESS.md:760 の「dry-run、」を削る）。今は雛形が「Approve unless」で、直した後の plan を見ないまま承認なしで始まり得る
3. **IB-08（段 ⑤ の範囲）**: scripts/README.md:158・:167 を「作業ツリーを分けた実装の並列だけ」に直し、pointer:47 の再説を PROCESS §11.4 への参照に。今は「判定はここだけ」の README が読むだけの並列（reviewer・期待値の子）まで止め、dispatching-parallel-agents を積極的に使う方針と逆に働く

### 台帳の数

主題 約 50（行 72）/ 重複 2（段 ⑤ の範囲 4 か所、上書きの範囲 3 か所）/ 矛盾 11（IB-03〜06・08〜14）/ 観測不能 3（IB-01・02・07）/ 値の散在 1（IB-08）
前回（docs/DESIGN_REVIEW_2026-10-13_v4.4-spec.md の B-01〜B-12）12 件のうち 再現 0 / 解消 10（B-02〜B-07・B-09〜B-12）/ 消失→再判定 2（B-01 → PROCESS.md:782-790 で解消、B-08 → PROCESS.md:106 で解消）。
解消した修正のうち 6 件に新しい穴: B-02→IB-01、B-03→IB-02、B-04→IB-11、B-05→IB-09、B-06→IB-12、B-09→IB-04・IB-08。B-12 の一覧は前回の例示どおり入ったが、前回の例示に無かった本文が欠ける（IB-10）。

## R2・R3（2026-10-14。コンセプトの確認と最終チェック）

### R2 — コンセプトの共通認識

オーナーの答え「推奨について以外は共通認識」。推奨の扱いを足した（spec v5 §0 の R2・§2.3・§2.8、commit d4ebe8d・8a4bb45）:
推奨の出し方（事実に依る推奨は確かめたかを書き、確かめていない事実は問いにする／意図で決まる問いは仮の推奨と前提にした意図）、
推奨の外れの記録（型 A 記録・B 事実・C 構造・D 意図・E 範囲。A・C・E は同じ型の累計、B・D は出し方を守らずに外れたものの累計が PROCESS §7 の件数で見直しの候補）、
覆ったものの直し方（spec とオーナーの答えの原文から書き、覆った選択を前提にしたテスト・期待値は独立の期待値の子が作り直す）。

### R3 — 最終チェック（文脈を持たない子 2 本を同時に、opus）

| 子 | 観点 | Critical | Important | Minor | 記録 |
|---|---|---|---|---|---|
| (a) | spec §0 のオーナーの発言・回答と R2 のコンセプトが文に入っているか | 0 | 4（RA-01〜04） | 8（RA-05〜12） | 本書末尾の付録 R3 (a) |
| (b) | v4.3 までの規約が壊れていないか・矛盾が残っていないか | 0 | 7（RB-01〜07） | 12（RB-08〜19） | 同 付録 R3 (b) |

主なもの: 問いが出るたびに締めの 6（セッションを切る）まで行く（RB-02）／単独の「節目」がゲートと衝突（RB-03）／当て札の連動の不足（RB-04）／plan レビューの子・期待値の子の格の置き場が無い（RB-05）／§2.4 の G-* に 1 行が追記のみの書式と衝突（RB-06）／出口指標の 1 回目の赤の扱い（RB-07）／APPLY_RELEASE に DECISIONS・_LEDGER の当て方が無い（RB-01）／質問の資格に §11.3 の例外が無い（RA-01）／`Asked:` に表示の欄が無い（RA-02）／promote-review の除外が (d) を落とす（RA-03）／リリースの後の作業が追跡されていない（RA-04）。

**採否**: (a) 12・(b) 19 と、R1 の後に parked にした 10 件をすべて採り、1 回の fix wave（1ac6175）。子の案より小さくしたもの: RB-03 は §6.6 に単独の「節目」の定義と GLOSSARY／RB-04 は「v4.4-1〜9・12 は 1 組で採る」／RB-17 は ⑤ の扱いだけ／RA-01 は §11.3 で残すとした止まりの例外だけ。

**再レビュー（opus）**: 46 項目すべて入った。所見 31 のうち 28 解消。直した文から新しい所見 Important 2（RR-01 当て札を戻すと台帳の行が消える／RR-02 問いの止まりの前の Ruling・事後確認が見せられずに落ちる）・Minor 9。
SDD は 2 回目の fix wave を持たないので止まってオーナーに聞き、オーナーの指示で 2 回目の直しを 1 回だけ入れた（RR-01〜11）。

**2 回目の直し（0a6b0a9）と再レビュー（opus）**: 13 項目すべて入った。RR は 9 解消・一部 1・未解消 1。新しい所見は Critical・Important 0、Minor 6（RS-01〜06）。
オーナーの指示（Minor だけなら次の版へ）で、6 件は CHANGELOG の v4.4 の節「既知の課題（v4.4.1 で直す）」に残した。

**R5 復元訓練**: 新しい clone で `pre-v4.4` に戻し、全検査 41/41。v4.3..pre-v4.4 の差は docs の 5 ファイルだけ。

## 付録 — R3 の所見の原文（SDD の作業フォルダから写した。作業ツリーは 2026-10-14 に片付けた）

### 付録 R3 (a)

Critical 0。外した止まり＝オーナーが外してよいとしたもの（§11.3 の 3・4・5・6・9・10、A-15 の §2.5 の 1 行）。残す止まりは §11.1・§11.3・§6.6・pointer に残る。数値は §7 だけ（守られている）。

- RA-01 Important — PROCESS:693・700 vs 685。§11.2「両方満たすときだけ」「Q1 不成立→聞かない」に、§11.3 で残すとした止まりの例外が無い（§11.1 の事前の行にだけある）。§11.3 に行の無い S1・S2（他の phase が使っているものを変える、照会の送付）は例外にも入らない。案: Q1 の行に「ただし §11.3 で残すとした止まりと、S1・S2 の外への反映は、記録があっても止まる（§11.1）」
- RA-02 Important — PROCESS:803（720・518）。`Asked:` に当て推量・仮の表示があったかの欄が無く、B・D の「表示の無い外れ」を集約が選び分けられない（spec §2.4 も欠け）。案: `— 表示 <確かめた／当て推量／仮／なし>` を足す
- RA-03 Important — promote-review:63 vs 61・115。「候補にしないもの: (b) の基準に届かず、印も無いもの」が (d)（1 プロジェクトだけで溜まった型・none・覆った Ruling）を字面で除く。案: 「(d) は (b) の基準と印の有無を問わない（件数は PROCESS §7）」
- RA-04 Important — CHANGELOG:10〜25、HANDOFF。週次ループの直し（採用率の手順を外す・型の集計）と spec §4 の効果の判定がどこにも追跡されていない。案: 未リリースの節に「リリースの後の作業（template の外）」
- RA-05 Minor — PROCESS:720。両方の型を残すとき、§7 の件数をどちらで数えるか無い。案: 「数えるのは集約の型」
- RA-06 Minor — PROCESS:727 vs 285。直しの task が `Oracle: なし` のときに割れる。案: 「直しの task は `**Oracle:**` を なし にしない」か「なし なら controller が原文から書き直す」
- RA-07 Minor — CHANGELOG:13・16・18。13 は B・D を記録しないとも読める、16 は「節目でない phase で」を落とす、18 は B・D の数え方を落とす
- RA-08 Minor — CHANGELOG:33 v4.4-1。§11 冒頭「安全・品質が先」の段落を確かめる行が無い。案: `vault:PROCESS.md` `安全・品質が先`（v4.3 0・v4.4 1 を子が確認）
- RA-09 Minor — DECISIONS:119 STD-K の「速度 > トークン > Eval に逆行」が条件なしで残る。案: 「（v4.4 以降、止まる・聞くは安全・品質が先。PROCESS §11）」
- RA-10 Minor — promote-review:92。弱める内容の一覧に「件数・時間を理由に §11.1 の基準に当たる止まりや質問を外す」が無い
- RA-11 Minor — PROCESS:518・720・815。週次の集約が何でどこに書くかが PROCESS に無い（promote-review:61 だけ）。案: §11.5 末尾に 1 行
- RA-12 Minor — PROCESS:804。`Unasked:` の「v4.3 なら聞いていた問いだけ」の限定が落ちた（spec §2.4）

### 付録 R3 (b)

Critical 0・Important 7・Minor 12。テスト 6 本 fail 0。当て札の確かめる行 17 個は v4.3 に 0・HEAD に 1 以上（誤り 0）。

- RB-01 Important — APPLY_RELEASE に DECISIONS（v4.4-11）と tasks/_LEDGER（v4.4-9）の当て方・commit・restore・戻し方が無い → G18
- RB-02 Important — pointer は §11.1 の問いが出るたびに締めの 6（セッションを切る）まで行く。Run の start「答え」は同じセッションの前提、並列の組の間の整形 commit は検査 7 を崩す → G1（問いの止まりと区切りの止まり）
- RB-03 Important — 単独の「節目」が GLOSSARY・STD-I・MASTER の「節目＝ゲート」と衝突 → G2・G2b（§6.6 の定義と GLOSSARY）
- RB-04 Important — 当て札の「一緒に採る」の不足（§11.5 を 1・2・5・7 が前提、5 は 4・8 が要る、10 に 6・7、10 の当てる先の漏れ）→ G3（1〜9・12 は 1 組）
- RB-05 Important — plan レビューの子・期待値の子の格の置き場が無く、Model Selection で最安に出せる → G4・G4b
- RB-06 Important — §2.4「G-* に 1 行」が追記のみ・Supersedes の書式と衝突、pointer「指示書は書き換えない」、§6.4 G2 → G5・G5b
- RB-07 Important — 出口指標の 1 回目の赤の扱いが無い → G6
- RB-08 Minor — セッション合計 1,500 は 1 作業単位の前提、hook の上限で止まった reason が無い → G7
- RB-09 Minor — `cd <path> &&` は隔離ガードが拒否、子の toplevel 確認が空回り → G8
- RB-10 Minor — gitignore.template に `.claude/worktrees/` が無く検査 7 が `?? .claude/` で崩れる（子が実測）→ G9・G9b
- RB-11 Minor — pointer の local 枠の印の行を書き換え、三方向マージで意味の衝突 → G10
- RB-12 Minor — pointer「次の plan の締めに回す」が §8.1 の順に反する → G11
- RB-13 Minor — MASTER §2 に plans/_RUNS.md が無い → G12・G12b
- RB-14 Minor — Oracle の写し先が SDD だけ、締めの 2 に Oracle が無い → G13・G13b
- RB-15 Minor — §11.2 が Unasked を指さない、範囲が広がった → F6・G14
- RB-16 Minor — 撤退条件の根拠の値は v4.3 の数え方 → G15
- RB-17 Minor — README の hook の確認が外れたとき ⑤ を戻さない、「4 段」→ G16
- RB-18 Minor — Asked に表示の欄が無い、週次の集約の所在 → F2・F5
- RB-19 Minor — pointer の scripts/README がコード repo の scripts を指す → G17

### 付録 R3 の直しの再レビュー（RR。2 回目の直しの元）

- RR-01 Important — APPLY_RELEASE:208・216・224 の戻し方の checkout の除外「追記の文書（DECISIONS・LEARNINGS・MASTER_archive）」に tasks/_LEDGER が無い。当てる commit に _LEDGER が入るようになったので、戻すと当てた後に足した台帳の行が消える
- RR-02 Important — PROCESS:486（§6.6 の「節目」）は「その止まりで出してよい」、:490 と pointer:60 は「前の止まりからの Ruling と事後確認の一覧」、pointer:58 の問いの止まりは一覧を出さない。問いの止まりの前の Ruling と事後確認 S4 が見せられずに落ちる
- RR-03 Minor — pointer:35「止まるときは締めの 5 で Run 行を書く」・PROCESS:817「締めの commit」が、問いの止まり（_RUNS.md だけを commit）と書き分けていない。並列の組の途中で controller の作業ツリーを commit すると検査 7 が崩れる
- RR-04 Minor — pointer:45「選ばずに止まり、節目で聞く」は、どちらの止まりにも当たらず答えが来ない
- RR-05 Minor — PROCESS:486「ゲートをまたぐ phase」はゲートが phase の途中にある場合を許し、「ゲートも節目」が成り立たない（ゲートは phase の終わりに置く、が GLOSSARY にだけある）
- RR-06 Minor — MASTER:96「節目とその出口条件は PROCESS §6.4 が正」が「節目＝ゲート」のまま
- RR-07 Minor — 当て札の漏れ: (a) §6.4 G2 の注記がどの札にも無い (b) pointer「その他のルール」が v4.4-10 に無い (c) GLOSSARY の変更に札が無い (d) v4.4-11 の「状況の列挙」は「決定」の列挙で、状況の変更（F14）が書かれていない
- RR-08 Minor — PROCESS:488 plan レビューの子の格「reviewer 席と同じ〔ROLE_BINDING §8.1〕」は段を決めず（最安も採用線を通っている）、採用線の節は §8.3
- RR-09 Minor — CHANGELOG:19「止まるとき（6）」、spec §2.2・§2.4 に 2 種類の止まりと hook の上限が無い
- RR-10 Minor — pointer:58 問いの止まりでは問いが MASTER にも残らず、答えの前にセッションが切れると次から見えない
- RR-11 Minor — pointer:47・71 の体裁（空白・括弧の重なり）
