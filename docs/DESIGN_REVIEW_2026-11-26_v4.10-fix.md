---
title: design-review — v4.10 の直しの短いレビュー（DESIGN_REVIEW_2026-11-26_v4.10.md の R-01〜R-17 の直し）
created: 2026-11-26
対象: 18648d9..c9ef418
target: git diff 18648d9 c9ef418 の 2 commit（46e2e66 reviewer-eval の席の決め方の直し・c9ef418 design-review の指摘の直し）。設計文書（scripts/design-docs.txt の一覧に当たる PROCESS.md・scripts/pointer.template.md・backbone/adapter-6.4.1-tp.1.md・backbone/prompts/ の 3 本・backbone/roles/README.md と business/ の 3 本・.claude/skills/promote-review/SKILL.md・DECISIONS.md・GLOSSARY.md）と、一覧の外の scripts/README.md・spec docs/superpowers/specs/2026-11-23-review-restructure-design.md・scripts/review-roles.mjs・scripts/reviewer-eval.mjs とその試験。振り分けは docs/superpowers/plans/2026-11-25-v4.10-release.ledger.md の `Design:` の行（作業ツリーの版）
method: 文脈を持たない子 1 本。前の報告の指摘ごとに、直しの行を c9ef418 の現物で読み、同じ規則を書いたほかの場所（PROCESS §6.8・scripts/README「確認点の役」・backbone/roles/README.md・adapter の対応表・spec 2 §2.3）を grep で突き合わせた。直しの差分に限ったので、台帳は指摘ごとの突き合わせに代えた。引用はどれも出力の前に再読した。pointer の区画（:42-49）と adapter の前もっての答え（:75-82）は差分に入っていないことを確かめた。作業ツリーの CHANGELOG.md（未 commit）は既知の課題の行だけを読んだ。読み取りのみで、本書だけを書いた。試験は回していない
---

# design-review — v4.10 の直しの短いレビュー

場所の略は前の報告と同じ（「pointer」= scripts/pointer.template.md、「adapter」= backbone/adapter-6.4.1-tp.1.md、「spec2」= docs/superpowers/specs/2026-11-23-review-restructure-design.md、「roles/」= backbone/roles/、「prompts/」= backbone/prompts/、「plan」= docs/superpowers/plans/2026-11-25-v4.10-release.md、「ledger」= 同 .ledger.md の作業ツリーの版）。行番号は c9ef418 のもの。

## 一覧

| 前回 ID | 判定 | 根拠 | 新しい指摘 |
|---|---|---|---|
| R-01 | 直った | pointer:93 | — |
| R-02 | 直った | PROCESS:614、prompts/role-review.md:29、scripts/README:462 | — |
| R-03 | 直った（申し送りの 1 行が無い） | PROCESS:490、pointer:56、adapter:66 | — |
| R-04 | 直った | review-roles.mjs:141-147、review-roles.test.mjs:360-373、PROCESS:107・610、adapter:65、scripts/README:468、spec2:118・134 | N-6 |
| R-05 | 直った | PROCESS:556、prompts/spec-challenge.md:12、plan-challenge.md:13 | N-3 |
| R-06 | 直った | PROCESS:947 | N-1 |
| R-07 | 直っていない（残した） | pointer:10・13・30 | — |
| R-08 | 直った | PROCESS:597 | — |
| R-09 | 直った | PROCESS:627・610、adapter:66、roles/README.md:9-24、roles/business/*.md:3、GLOSSARY.md:45 | N-4・N-5 |
| R-10 | 直っていない（一部を残した） | scripts/README:403-405（直した部分）、scripts/design-docs.txt（変わらず） | — |
| R-11 | 直った | PROCESS:946・648 | — |
| R-12 | 直った | 旧 PROCESS:612・614 は消え、参照も残っていない | — |
| R-13 | 直った | PROCESS:54・771 | — |
| R-14 | 直った | pointer:88、GLOSSARY.md:24 | — |
| R-15 | 直った | PROCESS:491 | N-2 |
| R-16 | 直った | DECISIONS.md:123 | — |
| R-17 | 直った | .claude/skills/promote-review/SKILL.md:30・39 | — |

新しい指摘 6（沈黙×委譲時 1・沈黙×稀 2・手間×稀 3）。

## 直した指摘の判定

- **R-01 直った**: pointer:93「（`git -C <vault> log -1`）」。破った形（コード repo の HEAD を見る）は起きない（再読済）
- **R-02 直った**: PROCESS:614 は merge の表の「扱い」の列に従い、「CRITICAL は記録だけにしない」。実装の review-roles.mjs:194 `c >= 7 ? 'use' : c >= 5 || severity === 'CRITICAL' ? 'verify' : 'record'`・:239 の表示名（そのまま／確かめる／記録だけ）・:270 の表の見出しの「扱い」と合う。role-review.md:29 の controller への文は消え、scripts/README:462 は「正本はこのスクリプト」。「設計の正は spec」の行（旧 PROCESS:624）は消えた（再読済）
- **R-03 直った**: PROCESS:490「直さずに残した Critical・Important と、確認点の役の CRITICAL〔§6.8〕」、pointer:56「（PROCESS §6.6。確認点の役の CRITICAL を含む）」、adapter:66 も同じ。旧 PROCESS:621 は消えた。区画（pointer:46・adapter:79）は「（Critical・Important）」のままで、spec2:18・285 のとおり変えていない。ただし前の報告の修正にあった「次に区画を変える版で『残り（PROCESS §6.6）』にそろえる候補を CHANGELOG・HANDOFF に 1 行」は、c9ef418 にも作業ツリーの CHANGELOG の既知の課題（R-07・R-10 の行はある）にも無い。既知の課題に 1 行足すことを勧める（+1 行）（再読済）
- **R-04 直った**: review-roles.mjs:141-147 が 50 行未満でも security・data-migration の「パスか `**Roles:**`」を見る。試験 review-roles.test.mjs:360-373 が 30 行の認証のパス → security だけ、スキーマ → data-migration だけ、Roles の 2 つ、49 行のほか → 0 を固める。破った形（executing-plans の 30 行の認証の直しで役が 0）は起きない。PROCESS:107・610、adapter:65、scripts/README:468、spec2:118・134 は同じ規則で合う。50 行未満では targeted・red-team を呼ばないことも scripts/README:468 の「ほかは呼ばない」と合う。spec2:153 の要約の 1 文だけが前のまま（N-6）（再読済）
- **R-05 直った**: PROCESS:556 の列挙に「確認点の挑戦の子〔§6.8〕」、spec-challenge.md:12・plan-challenge.md:13 に「`用紙:` が指す用紙は読まない（PROCESS §6.7）」。挑戦の子が用紙を辿る形は雛形が禁じる。同じく spec のパスを受け取る役の子は列挙にも包みにも無い（N-3）（再読済）
- **R-06 直った**: PROCESS:947 に `Select: <確認点> — <select が選んだ役>、…（review-roles: <n>）`。pending-work の読み取り（pending-work.mjs:260 の `ROLE_LINE`・:261 の `ROLE_HEAD`）は `Role:` で始まる行だけを読むので、`Select:` の行が R3・F3 を乱すことは無い。ただし §6.8 の手順の 6「記録する」（PROCESS:601）が `Role:` だけを挙げる（N-1）（再読済）
- **R-08 直った**: PROCESS:597「task の確認と最後の確認では…`select` が…決める（spec と plan の確認点で足す子は下の表の挑戦の子に決まっている）」。`select spec` を打つ形は起きない（再読済）
- **R-09 直った**: 50・100・200 の写しは設計文書から消え、scripts/README:468-477（スクリプトの写しの表）だけに残る。PROCESS:627 の例外は 4 つ、:610 は「`select` が選んだ」、adapter:66 は「`review-roles.mjs select` が選んだ役の子」、roles/README.md:9-22 は 2 列、business の 3 本の :3 から「差分 50 行以上」が消え、GLOSSARY.md:45 は「PROCESS §7「同じ所見の型」の回数」。試験 roles.test.mjs:85 の正規表現は 2 列の表でも当たる。ただし §7 の例外の文が ASK の 20 行の正本を取り違え（N-4）、scripts/README:481 が roles/README に無くなった列を指す（N-5）（再読済）
- **R-11 直った**: PROCESS:946「役は役のファイルか挑戦の子の雛形の名前（`spec-challenge`・`plan-challenge`）か…」、PROCESS:648「除く役は…`backbone/roles/README.md`「見直しの記録」」。roles/README.md:31 の除く役と pending-work.mjs:243 の `R3_EXCLUDED` は同じ 6 つ（再読済）
- **R-12 直った**: 挑戦の子の観点と「小さな作業」の 2 行は §6.8 から消え、設計文書に「挑戦の子の観点」「小さな作業」を指す参照は残っていない（再読済）
- **R-13 直った**: PROCESS:54 に「確認点の子〔§6.6〜§6.8〕には spec・plan のパスを渡す」、PROCESS:771 に「（確認点の子の例外は §1.2）」（再読済）
- **R-14 直った**: pointer:88 の列挙に「役の子・挑戦の子」、GLOSSARY.md:24 に「/ 役の子」（PROCESS:40 の役割の表と合う）（再読済）
- **R-15 直った**: PROCESS:491 で「1 件でも当たれば止まる。」が plan レビューの子の文の直後に来て、挑戦の子の所見で止まる読みは消えた。括弧の書き方が §6.8 の ASK と張り合う（N-2）（再読済）
- **R-16 直った**: DECISIONS.md:123 の一覧に「確認点の型（役の子・挑戦の子。PROCESS §6.8）」（再読済）
- **R-17 直った**: promote-review SKILL.md:30 は `claude --add-dir <vault>`、`pending-work --template` は手順 1 の先頭（:39）（再読済）

46e2e66 の README・spec の文（scripts/README:493・spec2:214 の「通過の行か旧版（通過）の行」）は reviewer-eval.mjs:342-371 の `PLACED = /^通過/` と旧版の括弧の中の読み方に合う。

## 残した R-07・R-10 の理由

### R-07（残す）— 理由は pointer:10・13 には成り立ち、pointer:30 には弱い
- 成り立つ所: pointer.test.mjs:79-80 は「## vault の場所」〜「## 読む順」の間（pointer:8-15）に `tklouis0110/vault`・「vault が 2 つある」・「pending-work が無い」があることを確かめる。前の報告の修正のうち pointer:10 の括弧を消すのと pointer:13 の括弧を書き換えるのは、この計画済みの試験を赤にする（plan:33「計画済みのテストを変えない」）。決めたこと 9 から外す Ruling は ledger:51 にある
- 弱い所: pointer:30 の重複（「`pending-work.mjs` が無ければ vault の場所が分からないので、止まって聞く（上の「vault の場所」）」）は試験の切り出しの外で、出どころは spec 1 の W-3（2026-11-22-new-project-two-modes-design.md:366-368）であって W-1 ではない。:30 を消すこと（±0 行・約 50 字）は試験を変えずにできた。ledger:44・51 の「W-1 の文で試験が字を固める」は :30 には当たらない。手間の型なので、残しても損は読む字数だけ（再読済）

### R-10（一部残す）— 理由の事実は成り立つが、振り分けが決めたこと 9 と合わない
- 成り立つ所: review-due.test.mjs:48-53 は一覧を `deepEqual`（:51-52）で固め（Ruling R10）、spec2:210 は一覧を列挙する。scripts/README.md を足すと計画済みの試験と spec の文が変わる。直した部分（scripts/README:403-405 の `review-roles.mjs`・`roles/` の行と `prompts/` の行）は :395 の写す物の列挙と合う
- 合わない所: R-10 は「沈黙 × 稀」で、plan:59 の決めたこと 9 は「沈黙・赤の型を全部直し…spec の決めたことを変える所見は止まって聞く」。この振り分けでは行き先は「残す」でなく「聞く」（spec2 §2.3 を変える R-04 は同じ理由で聞いた。ledger:41・50）。R-07 には決めたこと 9 から外す Ruling（ledger:51）があるが、R-10 には無い。穴は今も開いている: 46e2e66 と c9ef418 は scripts/README を変えたが、review-due は数えない（今回この短いレビューに入ったのは、ledger の FIXBASE の Ruling で範囲を 18648d9 からにしたから）
- 提案: Task 3 の止まりの問いに R-10 を足す（足す〔design-docs.txt +1 行・spec2:210 と review-due.test.mjs:51-52 を書き戻す〕／既知の課題のまま）。聞かないなら、R-07 と同じ形の Ruling を ledger に 1 行足す（再読済）

## 新しい指摘

並びは 沈黙×委譲時 → 沈黙×稀 → 手間×稀。

### N-1 §6.8 の手順の「記録する」が `Select:` の行を挙げない（R-06 の直しの残り）
- 等級: 沈黙 × 委譲時
- 事実: PROCESS:947「| 選んだ役 | 同上 | `Select: <確認点> — …`（task の確認と最後の確認。…§6.8）」。一方 §6.8 の 6 段の最後 PROCESS:601「6. **記録する**: 確認点ごと・役ごとに `Role:` の行を 1 行（§11.5。…）」は `Select:` を挙げない。ほかの観測の行は手順の側にも名前がある（`Chain:` は PROCESS:492、`Role:` は :601）（再読済）
- 具体例: 守った = 最後の確認で select が testing・maintainability・security を返し、ledger に `Select: final — testing、maintainability、security（review-roles: 3）` と `Role: final …` の 3 行が並ぶ／破った = §6.8 の 1〜6 を順に回す controller が 6 の「`Role:` の行」だけを書く。赤にならず、R-06 で足した「足し外しが無いかの突き合わせ」の材料が残らない
- 正本: PROCESS:947（§11.5 の行の形）。手順の側は名前と参照だけを持つ
- 修正: PROCESS:601 を「6. **記録する**: task の確認と最後の確認では `Select:` の行を 1 行、確認点ごと・役ごとに `Role:` の行を 1 行（§11.5。…）」に書き換え（±0 行）

### N-2 「挑戦の子の所見は止まりにしない」が §6.8 の ASK の「S1〜S6 に当たるものは聞く」と張り合う（R-15 の直しから）
- 等級: 沈黙 × 稀
- 事実: PROCESS:491「同時に plan の挑戦の子（…）を出し、所見は §6.8 の扱いで plan に直す（挑戦の子の所見は止まりにしない）。」。PROCESS:618「**ASK**…controller が直すかを決めて `Ruling:` を書く（§11.2 の Q2）。§11.1 の S1〜S6 に当たるものだけオーナーに聞く」。PROCESS:490「§11.1 の事前の基準に当たる止まりは phase を問わず残す」。plan レビューの子は挑戦の子と同時に出るので、挑戦の子の所見を受けて足した決めたことを見ない（:491）（再読済）
- 具体例: 守った = plan の挑戦の子が「移行の順で本番 DB の列を先に消す」CRITICAL を出し、直す判断が S1（戻せない）に当たる → §6.8:618 のとおり聞く／破った = :491 の括弧を字どおりに読み、S1 に当たる直しを Ruling だけで plan に入れて dry-run へ進む。plan レビューの子はその決めたことを見ていないので、誰も止めない
- 正本: PROCESS:490・618（§11.1 の基準に当たる止まりは残す）。:491 の括弧は「所見の数では止まらない」の意図（R-15）
- 修正: PROCESS:491 の「（挑戦の子の所見は止まりにしない）」を「（所見の数では止まらない。直す判断が §11.1 の基準に当たれば §6.8 の ASK のとおり聞く）」に書き換え（±0 行）

### N-3 用紙を読まない約束が挑戦の子だけで、同じく spec のパスを受け取る役の子に無い（R-05 の直しの隣）
- 等級: 沈黙 × 稀
- 事実: PROCESS:556 の列挙は「…design-review・確認点の挑戦の子〔§6.8〕」で、役の子は無い。役の子にも PROCESS:603「役のファイル…・review-package・spec と plan のパスを渡す」、包み prompts/role-review.md:9「- spec: [SPEC_FILE]」。包みの約束 :16 は「repo の今の中身を読む・検索する…のはよい」で、`用紙:` を辿らない句が無い。spec は PROCESS:555 で `用紙:` が用紙を指す（再読済）
- 具体例: 守った = security の役の子が review-package と spec 本文だけを読む／破った = 役の子が spec の `用紙:` を辿り、答えの無い問いと AI の推奨を前提に「決めたとおり」と読んで所見を落とす。所見の形は揃うので誰も気づかない
- 正本: PROCESS:556（§6.7 の隔離の列挙）
- 修正: PROCESS:556 の「確認点の挑戦の子〔§6.8〕」を「確認点の挑戦の子と役の子〔§6.8〕」に（±0 行）。prompts/role-review.md:16 の約束 2 の末尾に「spec の `用紙:` が指す用紙は読まない（PROCESS §6.7）」を足す（±0 行）

### N-4 §7 の 4 つ目の例外が、ASK の「20 行」の正本を review-roles.mjs としている（R-09 の直しから）
- 等級: 手間 × 稀
- 事実: PROCESS:627「確認点の役の選び方と所見の振り分けの目安の値（正本は project_template の `review-roles.mjs`。§6.8）」。§6.8 の「振り分け」は AUTO-FIX・ASK（PROCESS:599「下の扱いで振り分ける」・:616）で、その値は PROCESS:618「20 行を超える直し」だけ。review-roles.mjs に 20 は無い（:18 `LIMITS = { none: 50, security: 100, redTeam: 200 }`、確からしさの線は :194）（再読済）
- 具体例: 守った = ASK の目安を 20 から変える版で §6.8:618 の 1 か所を直す／破った = §7 の例外を読んで review-roles.mjs で 20 を探し、無いので値がどこにあるか迷うか、スクリプトに使われない定数を足す
- 正本: PROCESS:618（20 はここにしか無い）
- 修正: PROCESS:627 の「確認点の役の選び方と所見の振り分けの目安の値（正本は project_template の `review-roles.mjs`。§6.8）」を「確認点の役の選び方と所見のまとめ方の値（正本は project_template の `review-roles.mjs`）と、ASK の目安の行数（§6.8 に置く）」に書き換え（±0 行）

### N-5 scripts/README が、roles/README に無くなった「呼ぶ確認点」を指す（R-09 の直しから）
- 等級: 手間 × 稀
- 事実: scripts/README:481「役の一覧（出どころ・呼ぶ確認点）と R3 の見直しの記録は `backbone/roles/README.md`」。roles/README.md:9-22 は「役 | 出どころ」の 2 列になり、:24「呼ぶ確認点と条件は…scripts/README「確認点の役（review-roles）」の表」で scripts/README に戻す。roles/README.md:3 も同じ参照を持つ。spec2:182（roles/README は「どの確認点で呼ぶか」を持つ）も前のまま（再読済）
- 具体例: 守った = 呼ぶ条件を scripts/README:466-479 の表で引く／破った = :481 に従って roles/README を開き、条件が無く :24 で scripts/README に戻される（往復 1 回）
- 正本: scripts/README:466-479（スクリプトの写しの表。roles/README.md:3・24 もここを指す）
- 修正: scripts/README:481 の「役の一覧（出どころ・呼ぶ確認点）」を「役の一覧（出どころ）」に（±0 行）。roles/README.md:24 は :3 と同じ参照なので削除（−1 行）。spec2:182 は spec の記録なので変えない

### N-6 spec2 §2.3 の要約の 1 文が、書き戻した表と違う線を言う（R-04 の直しの残り）
- 等級: 手間 × 稀
- 事実: spec2:153「**小さな作業で変わること**: …最後の確認の役は 50 行以上で、task の役は認証・秘密・スキーマに触れたときだけ…」。同じ §2.3 の書き戻した表 spec2:134「差分が 50 行未満なら、security・data-migration の「パスか `**Roles:**`」のほかは呼ばない」、spec2:118 も同じ（再読済）
- 具体例: 守った = spec の §2.3 を読む人が :134 の表と :153 の要約で同じ線を読む／破った = :153 だけを読み、executing-plans の 30 行の認証の直しで security が呼ばれたのを review-roles の誤りと見て報告する
- 正本: spec2:134（R-04 の書き戻し。実装 review-roles.mjs:141-147 と合う）
- 修正: spec2:153 の「最後の確認の役は 50 行以上で、」を「最後の確認の役は 50 行以上（security・data-migration の「パスか `**Roles:**`」は行数に依らない）で、」に書き換え（±0 行）

## 優先

1. **N-1**（沈黙×委譲時）: R-06 で足した `Select:` の行が、手順どおりに回すと書かれない。1 句で直る
2. **N-2・N-3**（沈黙×稀）: R-15・R-05 の直しの隣。止まりの基準と隔離の約束が、それぞれ片側だけになった。どちらも句の書き換え
3. **R-10 の振り分け**: 決めたこと 9 では「聞く」。Task 3 の止まりの問いに足すか、Ruling を書く

N-4〜N-6 は句の書き換え（N-5 は −1 行）。6 件とも ±0 行（計 −1 行）で、計画済みの試験には当たらない（N-5 の roles/README.md は roles.test.mjs:82-88 が役の行と挑戦の子・包み・見直しの表だけを見る）。

## 数

前回 17 件のうち 直った 15（R-01〜R-06・R-08・R-09・R-11〜R-17。R-03 は申し送りの 1 行が無い）／直っていない 2（R-07 は残した、R-10 は一部を残した）。新しい指摘 6（沈黙×委譲時 1〔N-1〕・沈黙×稀 2〔N-2・N-3〕・手間×稀 3〔N-4・N-5・N-6〕）。
