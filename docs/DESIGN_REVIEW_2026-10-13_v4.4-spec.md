---
title: design-review — v4.4 spec（止まる基準・質問の資格・phase・並列・独立の期待値）
created: 2026-10-13
target: docs/superpowers/specs/2026-10-13-run-length-design.md（e8f280c、オーナー承認済みの v3）
reviewer: claude-opus-5-5 × 2（文脈を持たない子を並列に。A = template の現行文書との整合、B = superpowers 6.4.1 の本文・scripts・3 ハーネスとの整合と実行できるか）。スキル design-review
related: docs/DESIGN_REVIEW_2026-10-13_v4.3.md（前回。A が同じ規約に触れる 3 件を照合）
---

# design-review — v4.4 spec

spec を書いたセッション（controller）は書き手と同じ盲点を持つので、レビューは文脈を引き継がない子 2 本に観点を分けて並列に出し、和集合を正本にした（spec §0 のコンセプト「Eval は文脈を引き継がない子」を本レビューにも当てた）。
行番号は e8f280c のもの。各子の台帳（A 110 行・B 88 行）は作成セッションの scratchpad に置き、版には含めない。

## 採否（controller、2026-10-13）

29 件（A 17・B 12）。重なり 4 組（A-01≈B-01、A-05≈B-11、A-11≈B-12、A-16⊂B-10）を束ね、25 論点。
**採る 23・オーナーに聞く 2**（A-04・A-15。承認済みの spec §2.0 の S3「オーナーが決めたことを変える」と S5 に当たるため、controller の Ruling にしない。plan の承認でまとめて聞く）。直しはすべて spec v4 と plan に入れる。

| ID | 採否 | 直し方（spec v4・plan） |
|---|---|---|
| A-01・B-01 | 採る | `Run`・`Asked`（結果に「覆した」を足す）・`Unasked`・`Chain` は vault `plans/_RUNS.md`（プロジェクトごと・追記のみ。plan の寿命に縛られない）。`Delegated`・`Parallel`・`Oracle` は task に紐づくので ledger。週次の集約は両方を読む |
| A-02 | 採る | 締めを「plan ごと（1〜5）」と「止まるとき（6 と停止時の報告）」の 2 段に。context 率の観測者はユーザー。「作業単位を畳む」を「セッションを畳む」に。START_HERE の再説は pointer への参照に |
| A-03 | 採る | plan への追加（phase と出口指標・`**Shared:**`・`**Oracle:**`・「決めたこと」の節・G2 の行）は PROCESS §2.2 の表に 1 行ずつ置き、§11 からは指すだけ。pointer の読む範囲に §6・§11 |
| A-04 | **オーナーに聞く** | §7 撤退条件 ③「plan 承認後の人の介入が 1 plan で 3 回以上」は基準に当たる質問まで数え、聞く側を「戻す」方向に押す（§0 #1・#4 と逆）。推奨: ③ を「基準に当たらない止まり（Run の `none`）が 1 plan で 3 回以上」に、所要時間の起点を Run の start に、_LEDGER の `介入` を同じ意味に |
| A-05・B-11 | 採る | 委譲の条件に「対象モジュールが G2 Go（全体か G-* の対象モジュール限定）」を足す。判定は task ごと、実行方法は plan ごと（条件を満たさない task は別の plan。PROCESS §2.2 の既存の規約）。L2 は §5.4.1 の M+A |
| A-06・B-06 | 採る | README・POINTER_CLAUDE・scripts/README の「同時に触らない」を PROCESS §9.3 への参照に。並列の phase は phase ごとに作業ツリーとブランチ。番号を採る書き込み（MASTER §6・G-*・ADR）は書く直前に読み直して最大の次を採り、その場で commit。MASTER §4 は自分の行だけ |
| A-07・B-05 | 採る | A判定の N 本を同時に回すのは `**Shared:**` が `なし` のときだけ。作業ツリーの照合は子の起動直後（事前）。組を閉じる前に controller のツリーが `HEAD = BASE`・未コミットなしのままかを確かめ、崩れたら組の結果を採らず順に回す。子は作業ツリーの絶対パスでコマンドを打つ。SDD の scripts は controller のツリーで叩く |
| A-08 | 採る | 独立の期待値の子に渡す原本も PROCESS §2.2「データ越境」の点検を通す |
| A-09 | 採る | §11 の判定表は「残す／外す／前もって答える → 置き場」まで。行動は phase の節と pointer に 1 回だけ書く |
| A-10 | 採る | 「手順書の確認は聞く」は template の手順書（APPLY_RELEASE・MIGRATE）だけ。superpowers の確認は §11 の判定表に従う。dry-run の「承認前に」を「実行の前に」 |
| A-11・B-12 | 採る | STD-K の影響に 1 行: superpowers の止まり・並列の禁止を上書きするのは PROCESS §11 で判定したものだけ（using-superpowers の「ユーザーの指示が優先」に依る）。並列の運用は SDD の本文と scripts に依る。scripts/README の superpowers 改版の試験に、依る本文の一覧 |
| A-12 | 採る | PROCESS §1 の controller の責務「ゲート判定」を「ゲート判定の準備と、記録済みの条件による再判定（初回の判定と Kill はオーナー。§11 S3）」に |
| A-13 | 採る | promote-review の (d) を「初回は採用候補、以後は節『独走と停止』の前回以降の追記」に。PC の写し（`~/.claude/skills`・`~/.codex/skills`）も合わせる |
| A-14 | 採る | 節目で覆った Ruling の直しは、次の plan に task として足す（その Ruling を `Consumes` した後続の task も対象）。fix round は plan の中だけ |
| A-15 | **オーナーに聞く** | PROCESS §2.5「同じサブエージェントを短時間に何度も呼ばない」は値が無く観測できず、段 2・4 の同時 dispatch と字面で食い違う。推奨: 消す（歯止めは hook のターン数。§2.5 の 1 行目・§7） |
| A-16 | 採る（B-10 と合わせる） | worktree の前もって答えは、pointer の local 枠から慣行を書いた vault の節を指す 1 行。spec の ERP の例は外す |
| A-17 | 採る | 受入は `node --test "scripts/test/*.test.mjs"`。PROCESS には退役した語と他プロジェクトの節番号を写さない（layout.test・refs.test） |
| B-02 | 採る | 節目でない phase で次の plan へ進む条件に「最終レビューの残り（ledger の `Final:`・parked のうち Critical・Important）が 0」。残れば節目と同じく止まる |
| B-03 | 採る | plan レビューの子に §11 の基準表と plan の「決めたこと」を渡し、基準に当たる判断の有無を返させる。1 件でもあれば止まる |
| B-04 | 採る | `Parallel:` 行に BASE・task ごとのブランチと作業ツリー。取り込みは `git merge --no-ff`。並列の task の L2・L3 の巻き戻しは merge commit の `revert -m 1`。作業ツリーとブランチの片付けは組を閉じるとき controller |
| B-07 | 採る | 期待値の子の dispatch に読まない先（vault の `plans/`・ledger・`.superpowers/`）を書き、読んだファイルの一覧を返させ、controller が確かめてから `Oracle:` を書く。Codex は `fork_turns: "none"`。pointer の「子なら従わない」を controller が dispatch した子すべてに広げる |
| B-08 | 採る | task の見出しの直下に `**Oracle:** <テストの入力表の場所> ／ なし` を宣言し、対象をそれで引く。plan を書く間の結果は plan の「決めたこと」に、SDD の pre-flight で ledger に写す |
| B-09 | 採る | scripts/README の SDD 適用条件に段 ⑤（並列 dispatch: 同時に走る・作業ツリーが分かれる・hook の合計が子の和と一致）。未観測のハーネスは順に回す。hook のセッション合計を子ごとのファイルの和にして、同時でも数え落とさない（.claude・.codex）。Claude Code の段 ⑤ は v4.4 のリリース前に 1 周観測する |
| B-10 | 採る | pointer に前もって書く答えを §2.0.1 の 3〜6 に広げ、スキル名と手順で書く: writing-plans の承認待ちと brainstorming の HARD-GATE の plan レビュー／finishing の 3 択・基準ブランチの確認・`git pull`（ローカルだけのブランチでは飛ばす）／main・master で始める同意／worktree の同意 |


## design-review A — v4.4 run-length spec × template 現行文書の整合（2026-10-13）

対象: docs/superpowers/specs/2026-10-13-run-length-design.md（e8f280c。以下 spec。行番号は e8f280c）。
突き合わせ: PROCESS.md・scripts/pointer.template.md・POINTER_CLAUDE.md・DECISIONS.md・CHANGELOG.md・scripts/README.md・docs/APPLY_RELEASE.md・MASTER.md・LEARNINGS.md・tasks/_LEDGER.md・scripts/drift.mjs・scripts/test/、広げた先 README.md・START_HERE.md・.claude/skills/promote-review/SKILL.md・vault（ERP PROCESS §13.8/13.9、AI/Lessons/implementation-plan-feedback.md）。
台帳: scratchpad/dr-A-ledger.md（110 行）。オーナーの決定（spec §0）は争わず、規約への落とし方だけを見た。

### 一覧

| ID | 種別 | リスク | 場所 | 一言 | 前回 ID |
|---|---|---|---|---|---|
| A-01 | 観測不能 | 沈黙 × 毎セッション | spec:251-259・329、PROCESS.md:186-187 | 覆した Ruling を書く行が無く、plan の外の Run・Asked・Chain に置き場が無い | — |
| A-02 | 矛盾 | 沈黙 × 毎セッション | spec:209・238、scripts/pointer.template.md:49・53・64、START_HERE.md:130、PROCESS.md:486 | 作業単位を「節目の phase まで」にすると締めの 6 が毎 plan 止め、context 率を見る者がいない | R-03（解消済みの語が再び 2 つの意味に） |
| A-03 | 重複 | 沈黙 × 毎セッション | scripts/pointer.template.md:27、PROCESS.md:93-94、spec:203・227・236・266・274 | §11 と phase の節が plan を書くときの読む範囲に無く、plan への追加が §2.2 の表の外に散る | — |
| A-04 | 値の散在 | 沈黙 × 毎セッション | PROCESS.md:493、tasks/_LEDGER.md:25、spec:175・328 | §7 撤退条件 ③ が質問の回数を失敗の印にし、経過・介入が Run・Asked と二重 | R-19（解消済み。同じ台帳の列） |
| A-05 | 矛盾 | 沈黙 × 委譲時 | spec:202・222-223・228、DECISIONS.md:48、PROCESS.md:106・139・332 | 委譲の 3 条件に G2 が無く、L2 を controller に回し、task 単位で plan 単位の規約と合わない | — |
| A-06 | 矛盾 | 沈黙 × 委譲時 | spec:5・236、README.md:53、POINTER_CLAUDE.md:26、scripts/README.md:69-71、MASTER.md:116、scripts/pointer.template.md:61 | 並列の phase が「同時に触らない」と採番（§6・G-*・ADR）の単一の書き手の前提を壊す | R-11（解消済みの規則の前提） |
| A-07 | 矛盾 | 沈黙 × 委譲時 | spec:274・281・290、PROCESS.md:597 | A判定の N 本の同時実行が `**Shared:**` の条件を通らず、作業ツリーの確認が事後 | — |
| A-08 | 矛盾 | 沈黙 × 委譲時 | spec:159・303、PROCESS.md:119-123 | 独立の期待値の子に渡す原本にデータ越境の点検が掛からない | — |
| A-09 | 重複 | 手間 × 毎セッション | spec:202-209・233-240 | §2.0.1 の判定表が行動まで持ち、phase の節・pointer の前もって答えと二重 | — |
| A-10 | 矛盾 | 手間 × 毎セッション | spec:108・184、PROCESS.md:113、scripts/pointer.template.md:36 | 「手順書が確認を求める所は聞く」と「承認前に dry-run」が、外す止まり（3〜6）を打ち消す | — |
| A-11 | 矛盾 | 沈黙 × 稀 | DECISIONS.md:121-123、spec:289・360、scripts/README.md:224 | superpowers の止まり・並列禁止の上書きが STD-K と版上げの試験に入っていない | — |
| A-12 | 矛盾 | 沈黙 × 稀 | PROCESS.md:38、spec:160・225 | ゲート判定の主体が §1（controller）と S3（オーナー）で違う | — |
| A-13 | 観測不能 | 沈黙 × 稀 | spec:263、.claude/skills/promote-review/SKILL.md:61 | 週次の集約を読む者が template の中に無い（promote-review は初回だけ読む） | — |
| A-14 | 矛盾 | 手間 × 委譲時 | spec:170・245、PROCESS.md:183・212 | 節目で覆った Ruling を「fix round で直す」が、作業フォルダも implementer も残っていない | — |
| A-15 | 観測不能 | 手間 × 委譲時 | PROCESS.md:152、spec:288 | 「同じサブエージェントを短時間に何度も呼ばない」は値が無く、4 段の同時 dispatch と字面で食い違う | — |
| A-16 | 矛盾 | 手間 × 稀 | spec:205、POINTER_CLAUDE.md:73、vault ERP PROCESS.md:938 | worktree の前もって答えを local 枠に本文で書く案と、ERP の例が現行と合わない | — |
| A-17 | 値の散在 | 赤 × 稀 | spec:205・236・295・315、CHANGELOG.md:646、scripts/test/layout.test.mjs:112-113、scripts/test/refs.test.mjs:40-52 | 受入のコマンドが Node 24 で赤、spec の文言を PROCESS に写すと template の検査が赤 | — |

### 指摘

#### A-01 覆した Ruling を書く行が無く、plan の外の Run・Asked・Chain に置き場が無い
- 事実: spec:329「C 基準の順守 | `none` の止まり、オーナーが覆した Ruling のうち §2.0 の基準に当たっていたもの」。行の型は spec:251-257 の Run／Asked／Chain／Delegated／Unasked だけ。ledger は plan ごと（PROCESS.md:186-187 `.superpowers/sdd/<plan>/progress.md` → `plans/<plan名>.ledger.md`）（再読済）
- 具体例: 守 = 節目で見せた Ruling をオーナーが覆し、それが S2 に当たると 1 行残り、C が 1 件になって §2.0 に足される / 破 = 覆したことを書く行が無いので週次の集約（spec:263 の 7 種）にも入らず、C は常に 0 に見える。spec 作成中の質問（spec:89-98 で要る 39 件のうち 14 件）・ゲート・plan の境目の Run・Asked・Chain は書く ledger が無い（Chain は前の plan の作業フォルダが消えた後に起きる。PROCESS.md:183）
- 正本: spec §2.4（観測の書式の唯一の置き場）。基準期間を置かずに当てる（spec §4）ので、観測が唯一の戻り線
- 修正: spec:253 の結果に「覆した」を足し、節目で見せた Ruling の結果も同じ `Asked:` 行で残す（新しい型は作らない。±0）。spec:251 の後に「plan の外の行は次に始める plan の ledger の pre-flight に、spec 作成中の分は spec の『決めたこと』に同じ書式で書く。週次の集約は spec も読む」（+1）。代わりに spec:246 を削る（spec:259・329 と同旨。−1）

#### A-02 作業単位を「節目の phase まで」にすると締めの 6 が毎 plan 止め、context 率を見る者がいない
- 事実: spec:209「作業単位を「節目の phase まで」にし、締めの手順は plan ごとに行う。context が §7 を超えたら畳む」、scripts/pointer.template.md:64「6. ユーザーがセッションを切る」、同:53「ユーザー側: コンテキスト率が PROCESS §7 の暫定値を超えたら作業単位を畳みにいく」（再読済）
- 具体例: 守 = plan A の締め 1〜5 を済ませて Chain で plan B へ。50% はユーザーが見て畳ませ、Run 行は `context` / 破 = 締めを plan ごとに回すと 6 で毎 plan 止まり Chain が出ない（H2 が偽に見える）。6 を飛ばすと、無人の独走で context 率を見る者がいない（controller はその値を読めない）。PROCESS.md:486「50% で作業単位を畳む」は phase の途中で切る意味になり、v4.3 の R-03 で 1 つにした語が再び 2 つの意味になる。START_HERE.md:130 も旧い定義を再説する
- 正本: pointer（セッション運用・締めの正本。START_HERE.md:130 自身が「pointer が正」）
- 修正: pointer:55-64 を「plan ごと（1〜5）」と「止まるとき（6・停止時の報告）」の 2 段に（±0〜+1）。pointer:49 の報告を「節目の phase の終わり（か §11 の基準）で止まった。Ruling の一覧・未決の問い・push 待ち」に（±0）。spec:209・238 と PROCESS.md:486 の「作業単位を畳む」を「セッションを畳む（観測はユーザー）」に（±0）。START_HERE.md:130 の 2 文目を消す（−0、1 文）

#### A-03 §11 と phase の節が plan を書くときの読む範囲に無く、plan への追加が §2.2 の表の外に散る
- 事実: scripts/pointer.template.md:27「**plan を書くとき・回すとき**: PROCESS §2・§5・§10」、PROCESS.md:93-94「plan の書式は writing-plans が持つ（…）。本書はそこに次だけを足す。」、spec:274「`**Shared:**`（task に 1 行…）」を §11 に置く（spec:266）（再読済）
- 具体例: 守 = plan を書く controller が §2.2 の表から `**Shared:**`・Ruling の節（spec:203）・G2 の行（spec:227）・phase の持ち分（spec:236）を拾い、§11 で止まるかを決める / 破 = pointer の範囲どおり §2・§5・§10 だけ読み、`**Shared:**` を書かない（並列の条件 3 が判定できない）、§11 を読まず従来どおり plan ごとに承認を待つ。phase の節は §6 に入るので「ゲート判定時」にしか読まれない
- 正本: PROCESS §2.2 の表（DECISIONS.md:123「plan に写す追加規約は PROCESS §2.2 に置く」）
- 修正: pointer:27 を「…PROCESS §2・§5・§6（phase）・§10・§11」に（±0）。plan への追加 4 つを §2.2 の表に 1 行ずつ（+4）。代わりに §11・phase の節では定義せず §2.2 を指す（spec の該当 4 文を参照に。−4）

#### A-04 §7 撤退条件 ③ が質問の回数を失敗の印にし、経過・介入が Run・Asked と二重
- 事実: PROCESS.md:493「③ plan 承認後の人の介入が 1 plan で 3 回以上。所要時間（plan の承認 → merge できる状態）は記録だけにする」、tasks/_LEDGER.md:25「`accepted 経過<分> 介入<回>`」、spec:175「推奨の採用率、…は、止まりや質問を外す根拠にしない」（再読済）
- 具体例: 守 = S2 の業務ルールを 1 plan で 3 回聞いても撤退の数に入らず、経過は Run 行から取る / 破 = fg-cancel 型の S2 の問いが 2 plan 続けて 3 回出ると ③ に当たり「v3.0.4 への戻しを検討」になる（回数が質問を外す圧になる）。節目でない plan には承認が無いので経過の起点が無く、_LEDGER の経過（drift が中央値を出す）と Run 行が別の数になる。spec:328 の戻し条件は §7 の撤退条件と別の置き場
- 正本: PROCESS §7（撤退と数値の唯一の置き場。PROCESS.md:25）
- 修正: PROCESS.md:493 の ③ を「§11 の基準に当たらない止まり（Run の `none`）が 1 plan で 3 回以上」に、所要時間の起点を「Run の start」に（±0）。tasks/_LEDGER.md:25 の `介入<回>` を `none<回>` に（±0。drift は経過しか読まない）。撤退条件の行から spec §4 の戻し条件を指す 1 句（±0）

#### A-05 委譲の 3 条件に G2 が無く、L2 を controller に回し、task 単位で plan 単位の規約と合わない
- 事実: spec:222「条件は 3 つ: `Run:`／`Expected:` がある、`**Level:**` が L0〜L1、`**Eval:**` が M」、spec:228「変えないもの: STD-E の意味（M 判定の無い委譲はしない）」、DECISIONS.md:48「**PoC 段階**: **実装を委譲しない**」、PROCESS.md:139「それ以前は subagent-driven-development に実装を出さない」（再読済）
- 具体例: 守 = G2 前のプロジェクトでは、3 条件を満たす task も G-* の対象モジュール限定 Go が無ければ executing-plans / 破 = §2.1 だけ読んだ controller が G2 前の task を SDD に出す（STD-E を黙って破る）。spec:223「満たさない task（L2 以上…）は controller が executing-plans で回す」は PROCESS.md:332「controller が自分で実装して済ませない」（L2 は N 本の M+A）と逆。spec:202「task ごとに」は PROCESS.md:106「M+H は…別の plan にして」（plan 単位）と合わない
- 正本: DECISIONS STD-E と PROCESS §2.4・§5.4.1（spec:228 自身が「変えない」とする。spec の STD-E の要約のほうが誤り）
- 修正: spec:222 に 4 つ目「対象モジュールが G2 Go（全体か G-* の対象モジュール限定）」（±0）。spec:223 を「L2 は §5.4.1 の M+A、M+H・実機・設計は別の plan にして executing-plans」に（±0）。spec:202 の「task ごとに」を「plan ごとに（条件を満たさない task は別の plan に分ける）」に（±0）。spec:228 の括弧を「G2 前は実装を委譲しない」に（±0）

#### A-06 並列の phase が「同時に触らない」と採番の単一の書き手の前提を壊す
- 事実: README.md:53「**1プロジェクト＝1セッション＝どちらか一方のツール**（同時に触らない）」、POINTER_CLAUDE.md:26「同じプロジェクトを2つのツールで同時に触らないこと（LEARNINGS と MASTER「現在地」が衝突する）」、spec:236 の共有ファイルは「MASTER・LEARNINGS・ledger の置き場」だけ（再読済）
- 具体例: 守 = phase A・B を別セッションで回し、MASTER §4 は自分のトラックの行だけ、§6 の番号・DECISIONS の G-*・ADR は書く直前に pull して最大の次 / 破 = A・B が同時に L2 の問いを §6 に足し（PROCESS.md:189）、どちらも「MASTER と MASTER_archive を通じた最大の次」（MASTER.md:116）で同じ番号を取る。spec:227 の G2 再判定で両方が同じ G-* 番号を足す。pointer:61「MASTER「現在地」を**上書き更新**」で相手の行を消す。spec:5 の範囲に README・POINTER_CLAUDE・scripts/README.md:69-71 が無く、3 文書は禁止のまま残る
- 正本: PROCESS §9.3（spec の範囲に入る。他の 3 文書はここを指す）
- 修正: README.md:53・POINTER_CLAUDE.md:26・scripts/README.md:69-71 を「同時に触るのは PROCESS §11 の並列の phase だけ（§9.3）」の参照に（−2）。spec:236 の共有ファイルに DECISIONS を足し、採番は docs/APPLY_RELEASE.md:178 と同じく書く直前に pull して最大の次、と 1 句（±0）。pointer:61 に「並列の phase では自分のトラックの行だけ」（±0）

#### A-07 A判定の N 本の同時実行が `**Shared:**` の条件を通らず、作業ツリーの確認が事後
- 事実: spec:290「§5.4「N 本を順に dispatch」を「§9.3 の隔離を確かめて同時に」に」。条件 3（spec:274、`**Shared:**` が重ならない）は「2 つの作業」の間だけ。PROCESS.md:597「起動後、実際に別の作業ツリーを見ているかを1回確認する」に対し spec:281 の条件 7 は「事後の検査」（再読済）
- 具体例: 守 = `**Shared:**` に DB スキーマを持つ L2 の task の N 本は順に、`なし` の task だけ同時 / 破 = 同じ開発 DB に N 本が同時にマイグレーションを当て、出力が混ざる。作業ツリーの照合は緑なので「独立性のない一致率100%」（PROCESS.md:592）が黙って出る。条件 7 を事後に見ると、上書きは起きた後
- 正本: PROCESS §9.3（隔離の担保の正本）
- 修正: spec:290 を「task の `**Shared:**` が `なし` なら §9.3 の隔離を確かめて同時に。あれば順に」に（±0）。spec:281 の条件 7 を事前の判定（起動直後）へ移す（±0）

#### A-08 独立の期待値の子に渡す原本にデータ越境の点検が掛からない
- 事実: spec:303「渡すのは spec・原本（帳票・業務ルールの出典）・テストの入力の一覧だけ」。PROCESS.md:119「外部 API で動く格を使う task があるなら、plan は社外に出る」の点検（121-123）は plan とフィクスチャだけ。spec:159 は S2 に「外部 API で動く格へのデータ」（再読済）
- 具体例: 守 = 期待値の子に渡す原本を匿名化するか、ローカルで動く格にする / 破 = 顧客名・単価の入った帳票の原本を、外部 API の格の子にそのまま渡す（plan の点検は通っている）
- 正本: PROCESS §2.2「データ越境」
- 修正: spec §2.7（spec:303 の後）に「子に渡す原本も §2.2 のデータ越境の点検を通す」（+1）。代わりに spec:310（A判定との違いの説明）は PROCESS に写さない（−1）

#### A-09 §2.0.1 の判定表が行動まで持ち、phase の節・pointer の前もって答えと二重
- 事実: spec:209「作業単位を「節目の phase まで」にし、締めの手順は plan ごとに行う」と spec:238「pointer の「作業単位」を「**節目の phase まで**」に読み替える」。spec:203 の代替（plan レビューの子と dry-run）と spec:234。spec:202・204・205 と spec:240（再読済）
- 具体例: 守 = §11 の表は「残す／外す／前もって答える」と置き場だけで、行動は phase の節と pointer の 1 か所 / 破 = 片方だけ直り、§11 と §6 で節目でない phase の扱いが食い違う（継ぎ足しの典型）
- 正本: phase の節（PROCESS §6 側）と pointer（前もって書く答え）
- 修正: §11 に置く判定表の「判定」列を「残す／外す／前もって答える（→ 置き場）」に縮める（17 行、行数 ±0・字数減）。spec:316「規約は 1 箇所に 1 回」をこの表にも当てると明記

#### A-10 「手順書が確認を求める所は聞く」と「承認前に dry-run」が、外す止まり（3〜6）を打ち消す
- 事実: spec:184「規約・手順書が確認を求めている所は、手順書に従って聞く（記録が「聞く」と決めている）」、spec:108 は plan の承認を手順書の確認に数える。PROCESS.md:113「承認に出す前に dry-run する」、scripts/pointer.template.md:36「承認前に dry-run する」（再読済）
- 具体例: 守 = 節目でない plan は承認を待たず、実行の前に dry-run / 破 = controller が spec:184 を読み writing-plans の承認待ちを「手順書の確認」として残す（独走が延びない）。承認を外した plan では「承認前」という dry-run の時点が無くなる
- 正本: spec §2.0.1（スキルの確認の扱いはここで決める）
- 修正: spec:184 の 2 文目を「template の手順書（APPLY_RELEASE・MIGRATE）が確認を求める所は聞く。superpowers の確認は §2.0.1 に従う」に（±0）。PROCESS.md:113・pointer:36 の「承認に出す前に／承認前に」を「実行の前に」に（±0）

#### A-11 superpowers の止まり・並列禁止の上書きが STD-K と版上げの試験に入っていない
- 事実: DECISIONS.md:123「…だけを持ち、plan に写す追加規約は PROCESS §2.2 に置く。**同じ規約を両方に書かない。**」、spec:289「SDD 本文の「implementer を並列に出さない」を pointer で上書き」、scripts/README.md:224 の試験は「template が持つ規約と重ならないか」と ①③ だけ（再読済）
- 具体例: 守 = superpowers を上げるとき、using-superpowers の「ユーザーの指示が優先」が残るかを試験で確かめる / 破 = 新しい版でその一文が変わり、pointer の前もって答え（§2.0.1 の 3〜6）と並列の上書きが黙って効かなくなる。spec:360 は次 session の注意にしか書いていない
- 正本: DECISIONS STD-K（根拠）と scripts/README「ベンダー更新への追従」（試験の正本）
- 修正: STD-K の影響に「superpowers の既定の止まり・並列の禁止を上書きするのは PROCESS §11 で判定したものだけ（using-superpowers のユーザー指示優先に依る）」（+1）。scripts/README.md:224 の試験に「その優先が残っているか」（±0）。代わりに PROCESS.md:152 を消す（A-15。−1）

#### A-12 ゲート判定の主体が §1（controller）と S3（オーナー）で違う
- 事実: PROCESS.md:38 controller の責務に「ゲート判定」、spec:160 S3「Go／Recycle／Hold／Kill」、spec:225「G2 の初回の判定はゲート（S3）で、オーナーが決める」（再読済）
- 具体例: 守 = controller が出口条件の充足を示し、オーナーが Go を決めて G-* に記録 / 破 = §1 を読んだ controller が自分で G2 Go を判定して G-* に書き、§2.0.1 の 8（ゲートは残す）が効かない
- 正本: spec S3（記録された意図。§0 #1 のオーナーの訂正）
- 修正: PROCESS.md:38 の「ゲート判定」を「ゲート判定の準備（判定はオーナー。§11 S3）」に（±0）

#### A-13 週次の集約を読む者が template の中に無い
- 事実: spec:263 の scheduled task は `AI/Lessons/implementation-plan-feedback.md` に追記。.claude/skills/promote-review/SKILL.md:61「(d) 初回だけ: vault `AI/Lessons/implementation-plan-feedback.md` の「採用候補」」。vault AI/Lessons/implementation-plan-feedback.md:65 は前の週次を「記録するだけで何も決まらない」で削除（再読済）
- 具体例: 守 = 上流レビューのたびに節「独走と停止」の前回以降の追記を候補の入り口にし、spec §4 の C・`none` を判断にかける / 破 = 2 回目以降の promote-review は同ファイルを読まず、集約は積もるだけ（前の削除理由の再現）。spec:347 は「時期が合わない」にしか手を打たない
- 正本: promote-review（上流へ上げる判断の唯一の経路。PROCESS.md:635）
- 修正: promote-review SKILL.md:61 を「初回は『採用候補』、以後は節『独走と停止』の前回以降の追記」に（±0）

#### A-14 節目で覆った Ruling を「fix round で直す」が、作業フォルダも implementer も残っていない
- 事実: spec:245「覆ったものは L0・L1 の fix round で直す」、spec:170「覆ったら fix round で直す」、PROCESS.md:183「最終レビューが clean になると作業フォルダを削除する」（再読済）
- 具体例: 守 = 覆った Ruling を直す task を次の plan に足し、その Ruling を `Consumes` した後続の task も対象にする / 破 = fix round を開こうとしても implementer も作業フォルダも無く、直しが plan の外の手直しになる（verify と最終レビューを通らない）
- 正本: PROCESS §4（PROCESS.md:212。fix round は plan の中だけ）
- 修正: spec:170・245 の「fix round で直す」を「直しの task を次の plan に足す」に（±0）

#### A-15 「同じサブエージェントを短時間に何度も呼ばない」は値が無く、4 段の同時 dispatch と字面で食い違う
- 事実: PROCESS.md:152「同じサブエージェントを短時間に何度も呼ばない」、spec:288「独立の期待値の子（§2.7）を、フィクスチャの組ごとに同時に」。spec:287 は §2.5 のうち 153 行だけを変える（再読済）
- 具体例: 守・破とも書けない（「短時間」「何度も」に値が無い）。段 2・4 の同時 dispatch は字面で破る
- 正本: PROCESS §7 と hook（1 本あたりのターン数。PROCESS.md:150）
- 修正: PROCESS.md:152 を消す（−1）

#### A-16 worktree の前もって答えを local 枠に本文で書く案と、ERP の例が現行と合わない
- 事実: spec:205「pointer の local 枠にプロジェクトの慣行を書く（例: ERP は worktree を切らない。PROCESS §13.9 約束 1）」、POINTER_CLAUDE.md:73「vault の固有の節を指す数行で、規約の本文は書かない」、vault projects/proj-erp_mono_repo/PROCESS.md:938「SDD の plan は `.claude/worktrees/` に worktree を切ってよい」（再読済）
- 具体例: 守 = local 枠は worktree の慣行を書いた vault の節（ERP なら §13.8）を指す 1 行 / 破 = 例に従い ERP の local 枠に「worktree を切らない」と書き、SDD の plan も同じチェックアウトで回す（ERP §13.8 と逆）
- 正本: POINTER_CLAUDE.md:73（local 枠の約束）
- 修正: spec:205 を「local 枠から、慣行を書いた vault の節を指す」にし、例を外す（±0）

#### A-17 受入のコマンドが Node 24 で赤、spec の文言を PROCESS に写すと template の検査が赤
- 事実: spec:315「`node --test scripts/test/` が緑」に対し CHANGELOG.md:646・scripts/README.md:514 は `node --test "scripts/test/*.test.mjs"`（Node v24.15.0 で前者を実行し `Cannot find module '…\scripts\test'`、fail 1 を実測）。spec:295「v4.0 で退役した pipeline（STD-J）」の語は layout.test.mjs:112-113 が PROCESS に禁じ、spec:205・236 の「PROCESS §13.9」は refs.test.mjs:40-52 が template の PROCESS の見出しを探して赤（再読済）
- 具体例: 守 = 受入は正本のコマンドで回し、PROCESS には退役語と他プロジェクトの節番号を写さない / 破 = spec のまま写して受入が赤になり、原因を規約の側で探す
- 正本: CHANGELOG「版の上げ方」（コマンド）と scripts/test（実装）
- 修正: spec:315 を `node --test "scripts/test/*.test.mjs"` に（±0）。spec:295 の理由を「§9 のハーネス非依存に合わない」だけに（±0）。spec:205・236 から ERP の節番号を外す（A-16 と同時。±0）

### 文書別の要約提案

| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| spec | 362 | §0 決定と訂正／§2.0 S1〜S6・確認の時点・Q1・Q2／§2.0.1 判定（列は残す・外す・置き場）／§2.1〜2.7 の変更点／§3 受入・§4 判定 | −2（246、310 を写さない）＋判定列の字数 |
| PROCESS.md | 635 | §1 controller は phase ごとに 1（ゲートは準備まで）／§2.2 の表に plan の追加 4 行／§7 撤退条件 ③ を `none` に／§11 基準・資格・判定・並列の条件 | −1（152）、§11 の判定列は参照だけ |
| scripts/pointer.template.md | 84 | 読む範囲に §6・§11／工程の前もって答え 3 つ／締めを plan ごとと止まるときの 2 段／並列は自分の行だけ | ±0〜+1 |
| README.md | 67 | 同時作業は PROCESS §9.3 を指す | ±0 |
| START_HERE.md | 138 | §6 は pointer への参照だけ | −0（1 文） |
| POINTER_CLAUDE.md | 81 | 26 を §9.3 の参照に | ±0 |
| scripts/README.md | 519 | 69-71 を参照に、224 の試験に優先の確認 | −2 |
| DECISIONS.md | 154 | STD-K に上書きの範囲 1 行 | +1 |
| tasks/_LEDGER.md | 54 | 結果列の `介入` を `none` に | ±0 |
| .claude/skills/promote-review/SKILL.md | 140 | (d) の入り口を「独走と停止」の追記へ | ±0 |

### 優先 3 件

原則（安全・品質が先）の下で、速度 > トークン > 判定の過剰棄却の順に並べた。
1. **A-05**（安全・速度）: H1（SDD を既定で開く）の柱。書いたままだと G2 前の SDD（STD-E 違反）か、L2 を controller が実装する（§5.4.1 違反）が黙って起きる。条件に G2 を 1 句足し、L2・M+H の行き先と判定の単位（plan）を直すだけ（±0）
2. **A-01**（安全）: 基準期間を置かずに当てるので、観測が唯一の戻り線。覆した Ruling の行と plan の外の行の置き場が無いと、spec §4 の Q・C の悪化が見えず「戻す」が発火しない（+1・−1）
3. **A-02**（速度・安全）: 締めの 6 を plan ごとに回すと Chain が出ず独走が延びない。6 を飛ばすと context 率を見る者がいない。締めを 2 段に分け、context の観測者をユーザーと明記（±0〜+1）

（次点: A-04。§7 撤退条件 ③ は、基準に当たる質問を数えて「戻す」方向に押す。オーナーの原則と逆）

### 台帳の数

主題 60（台帳の行 110）/ 重複 2 / 矛盾 10 / 観測不能 3 / 値の散在 2
前回（docs/DESIGN_REVIEW_2026-10-13_v4.3.md）20 件のうち、今回と同じ規約に触れる 3 件を照合: 再現 0 / 解消 3 / 消失→再判定 0
- R-03（作業単位の 2 つの意味）: 解消（MASTER.md:80 は「今の plan に関係するものだけ」）。ただし v4.4 で語が再び 2 つの意味になる → A-02
- R-11（§6 の次の番号）: 解消（MASTER.md:116）。並列の phase がその規則の単一の書き手の前提を崩す → A-06
- R-19（task の実測と §7）: 解消（PROCESS.md:477、drift に介入の列は無い）。同じ台帳の `介入` の列が v4.4 の計測と二重 → A-04

## design-review B — v4.4 run-length spec × superpowers 6.4.1（本文・道具・3 ハーネス）

対象: `docs/superpowers/specs/2026-10-13-run-length-design.md`（e8f280c、362 行。作業ツリーと差分なし）
観点: spec と superpowers 6.4.1 の本文・道具との整合と、実行できるか。台帳: `dr-B-ledger.md`（88 行）。前回記録との照合（手順 8）は指示により省略。

略号（場所の列）:
SPEC = 上の spec ／ PR = `project_template/PROCESS.md` ／ PT = `project_template/scripts/pointer.template.md` ／ RM = `project_template/scripts/README.md` ／ DEC = `project_template/DECISIONS.md`
HK-C = `project_template/.claude/hooks/subagent-turn-cap.sh` ／ HK-X = `project_template/.codex/hooks/subagent-turn-cap.ps1` ／ ERP = `vault/projects/proj-erp_mono_repo/PROCESS.md`
superpowers 6.4.1（`~/.claude/plugins/cache/claude-plugins-official/superpowers/6.4.1/skills/`）: US = using-superpowers/SKILL.md ／ BS = brainstorming/SKILL.md ／ WP = writing-plans/SKILL.md ／ PDR = writing-plans/plan-document-reviewer-prompt.md ／
SDD = subagent-driven-development/SKILL.md ／ IMP = 同 implementer-prompt.md ／ SWS = 同 scripts/sdd-workspace ／ RP = 同 scripts/review-package ／ EP = executing-plans/SKILL.md ／
FDB = finishing-a-development-branch/SKILL.md ／ UGW = using-git-worktrees/SKILL.md ／ CXT = using-superpowers/references/codex-tools.md ／ TDD-W = test-driven-development/writing-good-tests.md

実地の確認（scratchpad、repo 外）: (a) 本レビューの子で `cd /c/Users` の次の Bash 呼び出しの `pwd` が project_template に戻った（Claude Code の子は呼び出しごとに cwd が戻る）。
(b) 使い捨て repo で、BASE から 2 本の worktree ブランチを作り、controller 側から `review-package PLAN BASE t1`・`BASE t2` が通り、`--no-ff` merge 後も task の SHA が残った。task の worktree の中で `sdd-workspace` を叩くと別の workspace が返った。
(c) upstream の無いローカルブランチで `git pull` は exit 1（"There is no tracking information"）。
(d) 本レビューの子（Claude Code）の文脈には repo の `CLAUDE.md` が注入されていた。

### 一覧

| ID | 種別 | リスク | 場所 | 一言 |
|---|---|---|---|---|
| B-01 | 観測可能性 | 沈黙×毎セッション | SPEC:251-257, SPEC:263 | Run・Asked・Chain の置き場が plan ごとの ledger だけ。plan をまたぐ Run と、ledger の無い工程（spec・plan）の Asked は書く所が無い |
| B-02 | 矛盾 | 沈黙×委譲時 | SPEC:204, SPEC:234 | finishing のメニューを省くと、SDD が最終レビューの残りの所見をオーナーへ届ける唯一の場所が消える |
| B-03 | 矛盾 | 沈黙×委譲時 | SPEC:203 | plan 承認の代わり（plan-document-reviewer）は S1〜S6 を見ない。基準の当てはめが Ruling を書いた controller の自己判定だけになる |
| B-04 | 矛盾 | 沈黙×委譲時 | SPEC:292-293 | 並列の組の状態（task のブランチ・作業ツリー・BASE）と取り込み方が無い。SDD の再開と PROCESS §4 の打ち消しが崩れる |
| B-05 | 観測可能性 | 沈黙×委譲時 | SPEC:281 | 検査 7 は 1 回の照合で、赤のときの行動が無い。Claude Code の子は呼び出しごとに cwd が戻る |
| B-06 | 矛盾 | 沈黙×委譲時 | SPEC:236 | 並列の phase を同じチェックアウト・ブランチ（一般化元の ERP の形）で回すと、SDD の BASE..HEAD に他の phase の commit が入る |
| B-07 | 観測可能性 | 沈黙×委譲時 | SPEC:303 | 独立の期待値の子の隔離が機構で担保されない（vault の plans/ を読める・pointer が子を controller と読ませる・Codex の既定 fork_turns は all） |
| B-08 | 観測可能性 | 沈黙×委譲時 | SPEC:302, SPEC:306 | 対象を「Expected の形」で引けない（writing-plans の Expected は PASS/FAIL で、値はテストのコードの中） |
| B-09 | 矛盾・値の散在 | 沈黙×委譲時 | SPEC:294 | hook のセッション合計は排他なしの読み書きで、並列の子で数え落とす。適用条件表に並列の段が無い（3 ハーネスとも未観測） |
| B-10 | 矛盾・値の散在 | 手間×毎セッション | SPEC:240, SPEC:203-205, SPEC:218 | 外すとした止まり #4・#5・#6 が本文の文言では外れない（pointer に #4 が無い・HARD-GATE・基準ブランチ・main/master の同意） |
| B-11 | 矛盾 | 手間×委譲時 | SPEC:202, SPEC:222-223 | 実行方法を task 単位で混ぜるが、スキルは plan 単位で、最終レビューの直し方も違う。PROCESS §2.2 は別 plan |
| B-12 | 矛盾 | 手間×稀 | SPEC:289, SPEC:292, SPEC:360 | STD-K は工程と状態を superpowers に置く。並列の運用を pointer で持つなら、依る本文を改版時の確認に載せる |

### 指摘

#### B-01 観測の行の置き場が plan ごとの ledger だけ

- 事実: SPEC:251「controller は独走 1 回ごとに ledger へ 1 行: `Run <n>: …`」、SPEC:263 は「全プロジェクトの ledger の `Run`・`Asked`…行」を集める。ledger は skill の開始時に plan ごとの workspace に作られ（SDD:136-149）、最終レビューが clean で消える（SDD:482-485。保存は plan ごと PR:183-187）（再読済）
- 具体例: 守った = plan A の実行中に S6 で止まった Run を plan A の ledger に書く。破った（書けない）= spec の承認待ちの Run と Asked（§1.2 の要る質問 39 件のうち 14 件は spec・設計の工程）は ledger がまだ無い。A→B を `Chain` でつないだ Run は、stop の時刻が決まるとき A の workspace は消えている。集約は黙って少なく数え、§4 の H3・C の内訳が偏る
- 正本: plan の寿命から切り離した、プロジェクトごとの追記専用のファイル。理由: ledger は superpowers の状態（STD-K）で、寿命が plan に縛られる
- 修正: SPEC:251-257 書き換え（`Run`・`Asked`・`Unasked`・`Chain` は vault `plans/_RUNS.md` に追記のみ。`Delegated`・`Parallel`・`Oracle` は task に紐づくので ledger のまま）+1 行。SPEC:263 の集める先に同ファイルを足す ±0。代わりに SPEC:184 の「引いた記録を ledger か spec・plan に 1 行」を SPEC:257 の `Unasked` 行への参照にする -0〜1 行（同じ記録の二重）

#### B-02 finishing を省くと最終レビューの残りの所見が届かない

- 事実: SDD:467-469「There is no second fix wave — residual load-bearing findings surface to your human partner when finishing-a-development-branch presents the options.」SPEC:204 は節目でない phase の finishing を「ローカル merge を前もって答える」（再読済）
- 具体例: 守った = 最終レビューの Important が 1 波で直りきらず load-bearing と Ruling した plan は、節目でなくてもそこで止まって Ruling を出す。破った = 同じ plan を `Chain` で次の plan へ進め、次の plan がその所見の上に task を積む（S1「他の phase が既に使っているものを変える」に育つ）。オーナーは節目で初めて見る。EP の self-review（EP:253-258「merge 前にオーナーが足りるか決める」）も同じ形で消える
- 正本: SDD の届け先を残す。理由: finishing の 3 択は「統合の判断」と「残りの所見の届け先」の 2 役を持ち、SPEC:204 は前者だけを判定した
- 修正: SPEC:234 書き換え（「出口指標を満たし、かつ最終レビューの残り — ledger の `Final:`・parked の行のうち Critical・Important — が 0 なら」）+0〜1 行。SPEC:204 の判定欄に「残りがあれば節目と同じく止まる」を足す ±0

#### B-03 plan 承認の代わりが基準（S1〜S6）を見ない

- 事実: SPEC:203「plan の Ruling 一覧が基準に当たらなければ、新しい文脈の plan レビュー（…plan-document-reviewer）と dry-run（…）で代える」。PDR:33-34「Approve unless there are serious gaps — missing requirements from the spec, contradictory steps, placeholder content…」（観点は Completeness・Spec Alignment・Decomposition・Buildability。PDR:20-25）（再読済）
- 具体例: 守った = plan レビューの子に PROCESS §11 の基準表と plan の「決めたこと」を渡し、「基準に当たる判断の有無」を返させ、1 件でもあれば止まる。破った = controller が自分の Ruling（例: 帳票の丸めを社内の様式と変える = S2）を「当たらない」と分類し、子は Spec Alignment だけを見て Approve、承認なしで実装に入る。なお WP:54-90 の plan の見出しには Ruling の節が無い（SPEC:244 は「決めたこと」の節を置くとするが、PROCESS §2.2 の追加規約の表に行が無い）
- 正本: 基準の当てはめにも新しい文脈の目を通す。理由: §0 #1 の安全優先。§5 のリスク 2「基準の当てはめを誤る」への手当てが「迷ったら止まる」だけで、当てはめた本人の外の目が無い
- 修正: SPEC:203 書き換え（子に §11 の表と「決めたこと」を渡し、基準に当たる判断の有無を返させる）+1 行。PR §2.2 の表に「『決めたこと』の節（Review Focus の後）」1 行 +1。代わりに SPEC:244 の置き場の説明を §2.2 の表への参照にする -1

#### B-04 並列の組の状態と取り込み方が ledger に無い

- 事実: SPEC:293「レビューが閉じた task から取り込む。ledger の `Task <N>: complete` の形は変えず、組を 1 行で残す: `Parallel: Task <a>, <b>, … — 条件 1〜4 の根拠`」。SDD:141-144 再開は「`Task <N>: complete` の無い task から」、PR:216-219 は L2/L3 を ledger の commit 範囲で revert/reset（再読済）
- 具体例: 守った = dispatch の前に `Parallel: BASE <sha7> — Task 2 → <ブランチ> @<作業ツリー>, Task 3 → … — 条件 1〜4` を書き、取り込みは `git merge --no-ff`（実地 (b): no-ff なら task の SHA が plan のブランチに残り、完了行の範囲がそのまま使えた）。破った = compaction 後、ledger にブランチの記録が無いので、commit を持つ Task 3 を最初から再 dispatch（SDD:131-134 が「最も高い失敗」と呼ぶもの）。rebase で取り込み、完了行の範囲が plan のブランチから消え、L2 の revert が別の差分を打ち消す。L3 の `reset --hard <開始 commit>` を並列の task に使うと BASE まで戻り、兄弟の task も消える。task の作業ツリーとブランチの片付けの持ち主も無い（FDB の Step 6 は自分の作業ツリーだけ）
- 正本: 組の状態を ledger に置く。理由: SDD:150-152「The ledger is your recovery map」
- 修正: SPEC:293 書き換え（Parallel 行に BASE・task ごとのブランチと作業ツリー、取り込みは `--no-ff`、並列の task の L2/L3 は merge commit の `revert -m 1`、片付けは組を閉じるとき controller）+2 行。代わりに SPEC:292 の「（design-review で詰める）」を削る ±0

#### B-05 作業ツリーの独立の検査が 1 回の照合で、行動が無い

- 事実: SPEC:281「7. 各 implementer が別の作業ツリーにいる（`git rev-parse --show-toplevel` の照合。§9.3）」（5・6 にある「赤なら」の行動が無い）。PR:597「起動後、実際に別の作業ツリーを見ているかを1回確認する」（再読済）
- 具体例: 守った = 組の間、controller の作業ツリーが `HEAD = BASE` かつ `git status --porcelain` 空のままであることを組を閉じる前に確かめ、崩れたら組の結果を採らず順に回す。破った = 実地 (a) のとおり Claude Code の子は Bash の呼び出しごとに cwd が戻る。IMP:42 は `Work from: [directory]` だけなので、1 回目の照合は緑で、2 回目以降の書き込みが controller のツリーに落ちる。task のブランチには差分が無く検査 5 も通る。UGW:100 は worktree を作れないとき「今のディレクトリで作業する」。SWS:45-46 は cwd のツリーで workspace を決めるので（実地 (b)）、scripts を task の作業ツリーで叩くと ledger が分かれる
- 正本: 1 回の照合でなく、組の前後の不変条件で拾う。理由: cwd の戻りは照合の後に起きる
- 修正: SPEC:281 書き換え（上の不変条件と赤の行動。task の作業ツリーを作れなければ並列にしない。SDD の scripts は controller のツリーで叩く）+1〜2 行。PR:597 は本検査への参照に ±0

#### B-06 並列の phase を同じブランチで回すと SDD の範囲が混ざる

- 事実: SPEC:236「並列の phase は別セッション … （ERP PROCESS §13.9 の約束 2〜4・7 を一般化する）」。ERP:970-971「worktree は切らない。同じ `master` チェックアウトで**セッションだけ分ける**」。SDD:248-249 は BASE を `git rev-parse HEAD`、SDD:290 は `review-package PLAN_FILE BASE HEAD`（再読済）
- 具体例: 守った = phase ごとに別の作業ツリーとブランチで SDD を回し、合わせるのは phase の終わり（ローカル merge）か節目。破った = 2 つの phase が同じ master で走り、phase A の Task 2 の BASE..HEAD に phase B の commit が入る。task reviewer は他の phase の差分を見て、完了行と L2 の revert 範囲（PR:216）が他の phase の commit を含む
- 正本: 並列の phase の条件に「phase ごとに別の作業ツリーとブランチ」を足す。理由: SDD の範囲は 1 本のブランチを 1 つの plan が占める前提。ERP の約束は手作業のトラック用で、ERP 自身も SDD の plan は worktree（ERP:938-940）
- 修正: SPEC:236 書き換え（条件に 1 つ足す）+0〜1 行

#### B-07 独立の期待値の子の隔離が機構で担保されない

- 事実: SPEC:303「渡すのは spec・原本…テストの入力の一覧だけ。**controller の期待値と plan のコードは渡さない**」。PT:6 で本書に従わないのは「subagent-driven-development または executing-plans の子」だけ。CXT:17-18「the default `"all"` copies your entire transcript into the child」（再読済）
- 具体例: 守った = 子の dispatch に「vault の plans/・ledger・`.superpowers/` を読まない」と書き、子は読んだファイルの一覧を返し、controller が plans/ の無いことを確かめてから `Oracle:` 行を書く。Codex は `fork_turns: "none"`。破った = 子は vault を読める（PR:53-61）うえ、実地 (d) のとおり Claude Code の子には `CLAUDE.md`（pointer）が届き、PT:5「このセッションは controller」に従って MASTER から plan を開き期待値を写す。Codex で fork_turns を指定せず、controller の会話（期待値を含む）が子に写る。一致 100%・割れ 0 となり、§5「誤りは余計な確認の側に倒れる」の前提が崩れる
- 正本: 渡さないだけでなく、読まなかったことを観測する。理由: この仕組みの価値は独立性だけ
- 修正: SPEC:303 書き換え（禁止の読み先・読んだファイルの一覧の返却と確認）+1 行。PT:6 書き換え（「controller が dispatch した子（implementer・reviewer・plan レビュー・期待値の子）」）±0。PR:560「子が入口ファイルを読むかは未観測」を Claude Code は観測済みに ±0。Codex の fork_turns は RM の Codex 欄に 1 行 +1。代わりに SPEC:307 の格の行を SDD の Model Selection への参照にする -1

#### B-08 独立の期待値の対象を Expected の形で引けない

- 事実: SPEC:302「対象: `Expected` がフィクスチャの値…を持つ task。…線は task の `Expected` の形で決定論的に引ける」。WP:132-133「Run: `pytest …` / Expected: PASS」（値はテストのコードの中。WP:112-116）（再読済）
- 具体例: 守った = task の見出しの直下に `**Oracle:** <テストの入力表の場所> ／ なし` を宣言し、それで対象を引く（TDD-W:27-30 の表駆動の `want` と同じ形なので、入力の列だけを子に渡せる）。破った = 全 task の Expected が PASS/FAIL なので、業務の値を持つ task が「値を持たない」と読まれて黙って外れる。`Oracle:` 行が出ないことと「割れ 0」が区別できず、§4 の O が判定できない。記録先も、SPEC:306「ledger の pre-flight」だが ledger は SDD の開始時に作られる（SDD:136-149）ので、plan を書く間の結果は plan に置く必要がある
- 正本: plan の宣言で引く。理由: §2.6 の `**Shared:**` と同じく、宣言から決定論的に決める形に揃える
- 修正: SPEC:302 書き換え（`**Oracle:**` 宣言。PR §2.2 の表に 1 行）+1 行。SPEC:306 書き換え（plan の「決めたこと」に書き、SDD の pre-flight で ledger に写す）±0

#### B-09 hook のセッション合計が並列で数え落ちる・並列の段が未観測

- 事実: HK-C:32 `s="$dir/s-$session"; m=$(( $(cat "$s" …) + 1 )); printf '%s' "$m" > "$s"`、HK-X:45-51 の Bump も Get-Content → +1 → Set-Content で排他が無い。RM:161-167 の適用条件は ①〜④ だけで、SPEC:294 は「列を 1 つ足す」（再読済）
- 具体例: 守った = ハーネスごとに並列 dispatch を 1 周観測し（同時実行・作業ツリーの隔離・合計カウンタが子の呼び出し数の和と一致）、成立したハーネスだけ並列にする。破った = 3 本の子の hook が同時に `s-<session>` を読み、3 回分が 1 回に潰れる。PR:149-151 が速度の歯止めとして頼るセッション合計 1,500（PR:483）が、黙って遅れて発火する
- 正本: RM の表に段 ⑤（並列）を足し、未観測は「順に回す」と読む。理由: RM:159 の「未観測なら…と読む」と同じ流儀
- 修正: SPEC:294 書き換え（「列」→「段 ⑤。未観測のハーネスは順に回す」）±0。HK-C・HK-X の合計を排他付き（ロック）か子ごとのファイルの和に書き換え +2〜3 行（各）。代わりに RM:166 の④の説明の重複分を参照にする -1

#### B-10 外すとした止まり（#4・#5・#6）が本文の文言では外れない

- 事実: US:65「Only skip skill workflows or instructions when your human partner has explicitly told you to.」SPEC:240「pointer に前もって書く答え（§2.0.1 の 3・5・6）」（#4 が無い）。BS:51-54「do not turn one approval into permission to skip the rest of the selected path」（SPEC:203 の出どころは writing-plans だけ）（再読済）
- 具体例: 守った = pointer に、スキルと手順の名前で「writing-plans の plan のレビュー待ちと brainstorming の HARD-GATE の plan レビューは、節目でない phase では §11 の代わりで済ませて待たない」「finishing は節目でない phase ではメニューを出さず 1 を、基準ブランチ <名前> へ（`git pull` は飛ばす）」「main/master で実装してよい／worktree を切る」と書く。破った = 次の 4 つで止まる・赤になる。(1) #4 が pointer の答えに無く、WP:169-173 の「wait for that review before implementation」と BS の HARD-GATE を明示で外す文が無い。(2) FDB:49-51「If it is not already known, ask … Confirm before merging」で、SPEC:204 の「作業の基準ブランチ」は定義が無く、本番ブランチ（SPEC:158）との線も無い。(3) ローカルだけの統合ブランチなら FDB:95 の `git pull` が exit 1（実地 (c)）。(4) SDD:128-129・EP:112-113「Never start implementation on a main/master branch without your human partner's explicit consent.」が §1.4・§2.0.1 に無く、SPEC:205 の例「ERP は worktree を切らない」は ERP:938-940（SDD の plan は `.claude/worktrees/` に切ってよい）とずれる。ERP の約束 1 のまま master で executing-plans を回すと、EP:112-113 の同意を plan ごとに求められる
- 正本: 外す止まりは pointer に「スキル名・手順・何を出さずに何をするか」で書く。理由: US:65 の「明示」を満たし、スキルが止まる瞬間に読まれているのは pointer
- 修正: SPEC:240 書き換え（答えを 3・4・5・6 に。基準ブランチの決め方と pull の扱い、main/master の同意か worktree の慣行を足す）+2 行。SPEC:203 の出どころに brainstorming を足す ±0。SPEC:205 の例を ERP:938-940 に合わせる ±0。SPEC:218 の列挙と SPEC:240 の集合の違い（9・10 は pointer の外）を注で揃える ±0。§1.4 の表（SPEC:131）に main/master の同意と基準ブランチの確認を足す +0（同じ行に）。代わりに SPEC:139 の「pointer と PROCESS に」を「pointer に（判定の表は PROCESS §11）」に書き換え ±0

#### B-11 実行方法の task 単位の混在

- 事実: SPEC:222-223「委譲の可否を task 単位で決める…満たす task は subagent-driven-development、満たさない task…は controller が executing-plans で回す」。PR:106「**M+H** = H を含む。SDD で回す plan には入れず、別の plan にして executing-plans で回す」（再読済）
- 具体例: 守った = 条件を満たさない task（M+H・L2・設計）を別の plan に分け、1 本の plan は 1 つの実行方法で回す。破った = 1 本に混ぜ、WP:175-192 の handoff（plan 単位の 2 択）に答えられず、最終レビューの所見を SDD 式（SDD:458-465、子が直し再レビュー）か EP 式（EP:277-289、controller が直し再レビューなし）かで直すかが決まらない。controller の直しは task レビューを通らない（SDD:408-409）
- 正本: plan 単位（PR:106）。理由: 記録された既存の規約で、スキルの handoff・最終レビューと一致する
- 修正: SPEC:222-223 書き換え（「task ごとに判定し、満たさない task は別の plan に分ける」）±0。SPEC:202 の「task ごとに」を「plan ごとに（task の判定で plan を分ける）」に ±0

#### B-12 STD-K と並列の運用・改版時の確認

- 事実: DEC:121「工程の順序と状態（spec・plan・ledger）、task の粒度、2 段レビュー、fix round…は superpowers が持つ」、DEC:125「判断の基準（何を委譲してよいか、いつ止めるか）だけを持つ」。RM:224 の改版時の確認は ①③ と task-brief だけ、SPEC:360 は US の優先順位だけ（再読済）
- 具体例: 守った = 改版のとき、v4.4 が依る本文（US:65、SDD:282 の並列禁止、SDD:467-469 の届け先、FDB の 3 択と基準ブランチ、WP の handoff、BS の HARD-GATE、RP の引数と SWS の場所）を差分で確かめる。破った = superpowers が並列の手順を持ったり review-package の引数を変えたりしても、pointer の上書きが残り、同じ工程を 2 つ持つ（DEC:125 が避けたもの）。§2.0・§2.6 の条件 1〜7 は「判断の基準」に入るが、BASE・取り込み・ledger の行（SPEC:292-293）は工程
- 正本: STD-K に「止まる基準と並列の条件は template が持つ。並列の運用は superpowers の本文に依る」を 1 行。理由: DEC:125 の範囲を明文にし、依る本文を改版の確認に載せる
- 修正: DEC STD-K の影響に 1 行 +1。RM:224 の確認欄に依る本文の一覧 +0（同じ行に）。代わりに SPEC:360 を RM:224 への参照にする -1

### 文書別の要約提案

| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| SPEC | 362 | §0 決定と訂正 ／ §2.0 基準・時点・資格 ／ §2.0.1 判定表（出どころを file:line で持てば §1.4 の表は不要）／ §2.2・§2.6・§2.7 の運用（本レビューの不変条件・宣言を足す）／ §4 判定の順 | -8（§1.4 の表 SPEC:129-136 を §2.0.1 の出どころへ寄せる）、本レビューの修正で +10〜14。純増 +2〜6 |
| PR・PT・RM・DEC | 635・84・519・154 | 本 spec では未変更（plan で反映）。本レビューの修正が触る行は上の各指摘に記載 | — |

### 優先 3 件

安全・品質を先に、そのうえで速度・トークン・過剰棄却の順。

1. **B-02・B-03（連結の安全弁）**: 節目でない phase から次の plan へ進む条件に「最終レビューの残りの所見が 0」を足す。plan レビューの子に §11 の基準を渡す。連結は速度の主な源なので、ここが自己判定だけだと品質が先に崩れる（SPEC:203・204・234 の書き換え、+2 行程度）
2. **B-10（止まりが実際に外れるように）**: pointer の前もった答えを #3〜#6 にし、スキル名と手順で書く。基準ブランチの名前と pull、main/master の同意も書く。今の文言のままでは、外すはずの止まりが毎 plan 残り、速度の改善が出ない（SPEC:240 ほか、+2 行）
3. **B-04・B-05・B-06（並列を実行できる形に）**: ledger に組の状態（BASE・ブランチ・作業ツリー）を書く。取り込みは `--no-ff` にする。controller のツリーが BASE のままであることを不変条件として確かめる。phase ごとに作業ツリーとブランチを分ける。B-09 の段 ⑤ が観測されるまでは、並列は「順に回す」を既定にする

### 台帳の数

主題 75（行 88、複数行の主題の群 13）/ 重複 2（§1.4 と §2.0.1 の止まりの一覧〔役割が違うので許容〕、SPEC:184 と SPEC:257）/ 矛盾 7（B-02・03・04・06・10・11・12）/ 観測不能 4（B-01・05・07・08）/ 値の散在 2（SPEC:218 と SPEC:240 の外す集合、RM の段と SPEC:294 の「列」）
PROCESS §8.3（ワークフロー系スキルを重ねない）との食い違いは無い: SPEC は Workflow ツールを退け（SPEC:295）、並列は superpowers の SDD の上書きで行い、dispatching-parallel-agents も superpowers のスキル。
