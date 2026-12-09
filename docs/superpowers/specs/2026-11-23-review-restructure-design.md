---
title: v4.10 レビューの組み替え — 確認点の型・gstack の役の写し・業務の役・版 α（R1〜R3・F3）・7.0.x の brainstorming のレビュー
created: 2026-11-23
status: 承認済み（2026-11-23。草案 v2 をオーナーが承認〔「承認」〕。承認の前に PROCESS §6.7 の builder check を回した〔問い 4 件。どれも記録とオーナーの決定から答えられたので直した。§2.12 の 9〜11・21〜23、§2.13〕）
種類: 新機能・変更
プロジェクトの段階: 正規
用紙: なし
foldback: 済（2026-11-23。W-1〜W-19 を v4.10 のブランチに書き戻し〔pointer の読む順を確かめる試験の文字列も同じ commit で直した〕、W-20・W-21 を vault に置いた〔vault 39cf174a。push はまだ〕）
scope: project_template — 新設 `backbone/roles/`（gstack の役 9 本・SOURCE.md・LICENSE・業務の役 3 本・README）、`backbone/prompts/role-review.md`・`spec-challenge.md`・`plan-challenge.md`、`scripts/review-roles.mjs`・`scripts/review-due.mjs`・`scripts/design-docs.txt`・`scripts/reviewer-eval.mjs`・`scripts/reviewer-eval/`（出題と鍵）・その試験。変更 `scripts/check-backbone.mjs`（写す物と確かめ・reviewer の知らせ・gstack の知らせ）、`scripts/pending-work.mjs`（F3・`--template`）、`scripts/plugin-updates.mjs`（gstack の行）、`.gitattributes`、PROCESS §1・§2.2・§6.6・§6.7・§6.8（新設）・§7・§8.3・§11.4・§11.5、`scripts/pointer.template.md`（読む順の 1 語だけ。前もっての答えの区画は変えない）、アダプタ（対応表・入れないもの・依る本文）、scripts/README、GLOSSARY、CHANGELOG の冒頭の手順、`.claude/skills/design-review/SKILL.md`・`.claude/skills/promote-review/SKILL.md`、docs/GSTACK_DECISIONS_2026-10-31.md、新設 docs/GSTACK_DECISIONS_2026-11-17.md。vault の `AI/Context/ROLE_BINDING.md`（§8.1・§8.4）と ADR 1 つ。各 PC の `<写し>` と予約の仕事（月 1 回）は、リリースの後に写し直す・足す。既存のプロジェクトの vault と repo は本書では変えない
basis: 2026-11-23 のオーナーとの対話（Claude Code、project_template の作業フォルダ。設計の節 1〜4 の了承を含む）、現物（§1。2026-11-23 に読んだ）、gstack 上流 `garrytan/gstack` v1.102.2.0 の `review/specialists/*.md`（GitHub から読むだけ。手元の `C:\Dev\GitHub\gstack` は触らない）、KICKOFF `C:\Dev\superpowers-tp\plan\gstack-2026-11-16\session2-continuation\KICKOFF-project_template.md`、SUMMARY `C:\Dev\superpowers-tp\plan\gstack-2026-11-16\SUMMARY.md`（決定 10〜15）、HANDOFF `C:\Dev\superpowers-tp\plan\gstack-2026-11-16\session2-continuation\HANDOFF-parallel-team-eval-2026-11-16.md`（5.5〜5.10）、handoff `C:\Dev\superpowers-tp\plan\loop-triggers-2026-11-08\HANDOFF.md`（版 α の §6〜§9）
---

# v4.10 レビューの組み替え

> **位置づけ**: v4.10 の 2 本目の spec（1 本目は `2026-11-22-new-project-two-modes-design.md`）。分け方 A（1 つの版に spec と plan を 2 本ずつ。リリースは 1 回）。同じ v4.10 のブランチに載せ、書き戻しは 1 本目の後に重ねる。
> **superpowers のスキル本文は変えない**（DECISIONS STD-K）。役は superpowers の確認の段の中に足すだけで、superpowers の確認役（task reviewer・最終レビュー）は今のまま残す。
> **gstack はハーネスに入れず、スキルを呼ばない**。役のファイル（`review/specialists/*.md`）を原文のまま写し、template の包みのプロンプトで呼ぶ。
> **前もっての答えの区画（backbone の印の間）は変えない**。変えると、版を当てていないプロジェクトが起動の確かめで止まる。
> **効く所**: 確認点の型・役・業務の役・記録の行は、template から作るプロジェクトと template 自身の開発に効く（既存のプロジェクトは版を当てたときだけ）。R1・R3・上流レビューの数・週次の止まりは template だけ。R2 は各 PC の確認役の席。F3 は各プロジェクト。小さな作業（spike・bounded）では何も変わらない（§2.3）。

## 0. 目的と決定の記録

**目的**: レビューを「確認点ごとに、範囲で選んだ役を並べる」形にする。役の中身は gstack から写し、gstack に無い業務の観点（経理・監査、データの品質、現場）は template が書く。あわせて、記録を数えて知らせる仕組み（版 α）を入れる。次の 4 つを満たす。
- 呼ぶ役は変更の大きさと触れた所でスクリプトが決める。AI の判断では変わらない。小さな変更は今と同じ重さで済む。
- 役は読むだけ。直すのは作った人（fix round）、決めるのは controller（Ruling）、オーナーに聞くのは S1〜S6 だけ。
- 役ごとの所見の数が記録に残り、効かない役と繰り返す所見の型が見える。
- 写した役のファイルが原文から変わっていないことと、上流の更新を機械で確かめられる。

**合格**:
- (a) 役の選び方の試験（§2.9 の 1）が全部緑。差分 50 行未満で役が 0（security・data-migration の Roles とパスは除く。phase 3 の R-04）、業務の観点に書いた役だけが並ぶ、など。
- (b) 所見のまとめ方の試験（§2.9 の 2）が全部緑。
- (c) 写した 9 本の sha256 が `SOURCE.md` と一致し、上流のタグの中身とも一致する。
- (d) review-due・pending-work（F3・R3・template の知らせ）・reviewer-eval の採点・plugin-updates の gstack の行の試験が緑。reviewer-eval の採点は、archive の 9 月の Claude の組の報告を入れると、自動で決めた当たりと誤棄却が記録と食い違わない（自動の当たりはどれも記録でも当たり、記録の当たりはどれも自動の当たりか要確認に入る。誤棄却も同じ）。
- (e) Windows と Mac の両方で `node --test` が緑。
- (f) この plan の最終レビューを新しい形で回し、ledger に役ごとの行が残る（最初の実地）。
- (g) 本物の gate で、3 ハーネスとも E1〜E4 が成立する（1 本目と合わせて 1 回）。

オーナーの発言と回答（原文。最後の列は入った先。PROCESS §6.7 の自己点検）:

| # | 決まったこと | オーナーの発言・回答 | 入った先 |
|---|---|---|---|
| 1 | gstack の協議の反映を、新しいプロジェクトの始め方と同じ版で出す。分け方は A | 2026-11-18「ではこれの実装計画を、gstackの反映内容も併せて実装したい」→ 分け方 A〜C を示して「Aでお願いします」 | 位置づけ、§2.10 |
| 2 | 専門別の役は最後の全体の確認に並べる。task の確認は今の reviewer 1 人（10-31 の決定 6） | 2026-10-31「2は推奨っ通りでｔｓａｓｋごとにはならべない」（#434） | §2.2 |
| 3 | 例外: security・data-migration に当たる面（L2・Shared・認証）に触れる task だけ、task の確認にもその役を足す（10-31 の決定 7） | 同上（#424 の推奨の表の行） | §2.2・§2.3、PROCESS §2.2 の `**Roles:**`（W-2） |
| 4 | AUTO-FIX は implementer の fix round（Ruling なし）。ASK は controller の Ruling、S1〜S6 だけオーナー（10-31 の決定 8） | 同上 | §2.4 |
| 5 | PROCESS §8.3「同一差分にレビュー系ツールを重ねない。」を直す（10-31 の決定 9） | 同上（#424・#493「直す必要があります」） | §2.4 の終わり、W-7 |
| 6 | 設計の段に足すのは「内容への挑戦」の子だけ。置き場は spec の承認の前と plan レビューの子（11-17 の決定 11） | 2026-11-17「1.OK」「全てOK」 | §2.2、W-3・W-4 |
| 7 | 結合の形: 工程は superpowers、役の中身は gstack から写す。gstack のスキルは呼ばない。どの確認点も同じ型（11-17 の決定 12） | 「要は同じことができればいい。シンプルに考える」、のち「記載の通りが現状では」 | §2.1 |
| 8 | 役を外す判断は数が溜まってから。この版は役ごとの所見の数を残す仕組みだけ（11-17 の決定 13） | 「全てOK」 | §2.6・§2.7 の R3 |
| 9 | 版上げの扱い: superpowers の新しい付け所をアダプタの「依る本文」に足す。gstack は写した版と sha256 を残し、定期に上流と比べ、採るかはオーナー。役のファイルは原文のまま、template の指示は包みに。MIT の表示を残す（11-17 の決定 15） | 「OKなのでそれで準備をすすめ」 | §2.5、W-11・W-12 |
| 10 | 案 4 は A（10-31 の決定のとおり）。B（依存される task だけ 2 段）は後 | SUMMARY §3「４，６も推奨で」 | §2.2、§2.11（B は P3 の後） |
| 11 | 起動の条件の 7 項目のうち版 α（R1〜R3・F3）をレビューの組み替えに同梱する。R3 と上流レビューの候補数は template のセッションだけ | 2026-11-08「ではこれらも実装しましょう。」「β first」、「すべて推奨で」 | §2.7 |
| 12 | 7.0.0 の brainstorming の作り直しのレビューを、この版に同梱する | 2026-11-08「すべて推奨で」（v4.9 spec §0 の 7） | §2.8 |
| 13 | 業務の観点の役を足す。ケースバイケースで呼ぶ（gstack はソフトウェア開発が前提なので、その代わりになる役） | 2026-11-23「OKではこれで実装せよ　業務の観点を追加するがケースバイケース、つまりこれはgstackがソフトウェア開発が前提であるためのものと考える代替になる役割が追加されるという意味で理解した」 | §2.2・§2.3・§2.5 の 2 |
| 14 | 設計の節 1（確認点の型・役の選び方・所見の扱い・記録・§8.3 の文） | 2026-11-23「よい」 | §2.1〜§2.4・§2.6 |
| 15 | 設計の節 2（写す版は上流の v1.102.2.0、写す 9 本、置き場、業務の役の観点の案、挑戦の子、包み、配り方、上流の追い方、superpowers の付け所） | 2026-11-23「よい」 | §2.5 |
| 16 | 設計の節 3（版 α）。R2 で線を割った席は使わず、一つ上の格で通過したものに替え、無ければ止まって聞く。下の格には替えない | 2026-11-23「推奨でいいです」 | §2.7、W-20 |
| 17 | 効く範囲の確かめ: template から作るプロジェクトと template の両方（表で示した） | 2026-11-23「ちなみにこれは本番、つまり小規模開発等ではなくproject_templateそのもののワークフローを設定していますよね」→ 表で答えた | 位置づけ |
| 18 | 小さな開発で変わるのは何か → 規模で分けて呼ぶ。小さな開発で変わるのは 3 つだけ（挑戦の子・記録の行・F3 の知らせ） | 2026-11-23「つまり小規模開発で変わるのは？つまり規模をワークフロー上で判断してそれに合わせた対応を行うと言っているだけでは？」→「はい」と 3 つを示した | §2.3 |
| 19 | 設計の節 4（7.0.x の brainstorming は今は採らない、やらないこと、協議の記録を repo に、phase と試験） | 2026-11-23「それでよい」 | §2.8・§2.10・§2.11、W-19 |
| 20 | 作り方はオーナーに聞かない。確かめるのは実装の内容だけ | 2026-11-07「実装方法にこだわりはないのでまかせる聞かなくてよい／実装内容について以外は確認は必要ない」 | §2.12・§2.14 |

**要素の表**（PROCESS §6.7。書き戻し先は template の文書と vault）:

| 要素 | 変わる・変わらない | 中身（節） | 書き戻し先 | ADR |
|---|---|---|---|---|
| 1 目的と使われ方 | 変わる | レビューが確認点ごとの役の並びになる。業務の役が加わる。記録を数えて知らせる（§0・§2.1・§2.7） | PROCESS §6.8（W-5）、docs/GSTACK_DECISIONS_2026-10-31 の表（W-18）・2026-11-17（W-19） | vault `AI/Decisions/<書き戻しの日>_review-restructure.md`（新設。W-21） |
| 2 概念と語彙 | 変わる | 確認点・役・業務の観点・AUTO-FIX と ASK・確からしさ・所見の型（§2.1〜§2.6） | GLOSSARY「体系用語」（W-16） | — |
| 3 戻せないもの | 変わらない | 新しく決まる形は、役のファイルの置き場・ledger の `Role:` 行・`<写し>/reviewer-eval.json`。どれも次の版で直せる。写した役は原文のままで、外すのはファイルを消すだけ（L0） | — | — |
| 4 境界と流れ | 変わる | 役の写しの置き場と `<写し>` への配り方、役を選びまとめるスクリプト、上流の追い方、superpowers の付け所（§2.3・§2.5） | アダプタ（W-11）、scripts/README（W-12）、`.gitattributes`（W-17） | — |
| 5 振る舞いと判定 | 変わる | 確認点の型・役の選び方・所見の扱い・記録の行・R1 の止まり・知らせ（§2.1〜§2.7） | PROCESS §1・§2.2・§6.6・§6.7・§6.8・§7・§8.3・§11.4・§11.5（W-1〜W-9）、pointer（W-10）、CHANGELOG の冒頭（W-13）、design-review・promote-review（W-14・W-15） | — |
| 6 非機能と運用 | 変わる | 50 行以上の最後の確認でトークンが増える。月 1 回の仕事に段が 1 つ増える。PC ごとの写し直し。reviewer の席の規則（§2.3・§2.7・§2.10） | scripts/README（W-12）、vault ROLE_BINDING §8.1・§8.4（W-20）、CHANGELOG の v4.10 の節 | W-21 に含める |
| 7 作り方 | plan で決める | Node のスクリプト（組み込みのモジュールだけ）・関数の分け方・試験の組み方（§2.14） | plan | — |

## 1. 現物（2026-11-23。v4.10 `668f764`）

1. **レビューの今の形**（superpowers 6.4.1-tp.1。template の局所の直しは無い）。
   - task の確認: SDD の `task-reviewer-prompt.md` の 1 人が、仕様への適合と品質の 2 つの判定を返す。Critical・Important は fix round（5 回まで）、Minor は `Task <N>: minor (deferred)`、plan と食い違う所見は controller の Ruling。
   - 最後の確認: requesting-code-review の `code-reviewer.md` の 1 人（最上位の格）。所見があれば直しの子 1 回と再レビュー 1 回。直さずに残した Critical・Important は `Final: Ruling:` の行で、残れば次の plan に進まない（PROCESS §6.6:487）。
   - plan レビューの子（`backbone/prompts/plan-review.md`。PROCESS §6.6:488）と spec の builder check の子（`backbone/prompts/spec-builder-check.md`。PROCESS §6.7:568）は 1 人ずつ。
   - 所見に AUTO-FIX と ASK の区別は無い。ledger に役ごとの件数の行は無い（`Task N: review 1（opus）— … Critical 0・Important 1・Minor 6` の自由記述だけ）。
2. **PROCESS §8.3:666** 「同一差分にレビュー系ツールを重ねない。」。gstack を前提にした規約・コードは無い（PROCESS・アダプタ・README・pointer・DECISIONS・CHANGELOG・scripts で 0 件）。
3. **gstack**。手元 `C:\Dev\GitHub\gstack` は `a6b3a575`（v1.87.4.0、2026-09-15）で止まっている。上流の最新は v1.102.2.0（`dd611038`、2026-11-21。964 commit 先）。MIT（`Copyright (c) 2026 Garry Tan`）。
   - `review/specialists/` の上流の 11 本のうち、写す 9 本: api-contract（49 行）・data-migration（48）・maintainability（46）・performance（52）・red-team（45）・security（65）・state-machines（62）・targeted（38）・testing（160）。上流で変わったのは testing・maintainability・security・simplification。state-machines・targeted は手元に無い。
   - どれも同じ出力の形: 1 行 1 所見の JSON（`severity` CRITICAL か INFORMATIONAL・`confidence`・`path`・`line`・`category`・`summary`・`fix`・`fingerprint`・`specialist`）か `NO FINDINGS`。
   - gstack の道具を前提にした行: state-machines の 3 行目（`gstack-state-matrix detect`）と 6 行目（`gstack-state-matrix check`）、targeted の 3 行目（`gstack-review-plan`）、testing の 146 行目（`~/.claude/skills/gstack/docs/test-value-bar.md`）と 148 行目（`gstack:test-value keep`）、`/test-audit` への案内。
   - 選び方・まとめ方は `/review` の本体にある（50 行未満は役なし、testing と maintainability は常に、security は認証か backend で 100 行超え、red-team は 200 行超えか CRITICAL あり、fingerprint で重複を消し複数の役が同じなら確からしさ +1、確からしさ 7 以上・5〜6・3〜4・1〜2 の扱い、AUTO-FIX と ASK の目安 `review/checklist.md:146-165`）。本体の自動の直し・コミット・所見ごとの問い・`origin/<基準>` との差分が SDD とぶつかる（HANDOFF 5.5）。役のファイル自体にはぶつかる所が無い。
   - 業務（経理・監査、データの品質、現場）の役は gstack に無い。
4. **背骨の写し**。`check-backbone.mjs --install <写し>` が check-backbone.mjs・pending-work.mjs・`backbone/prompts/*.md`・前もっての答え・backbone.json・MANIFEST を写す（`scripts/check-backbone.mjs:476-503`）。アダプタの「依る本文」（17 行）に `code-reviewer.md`・`re-review-prompt.md` は入っていない。
5. **reviewer の試験**（vault `AI/Context/ROLE_BINDING.md` §8.3）。線は捏造率 10% 以下・再現率 60% 以上・誤棄却 1/3 未満（7 変種 × 3 回）。最後の試験は 2026-09-23。出題は `C:\Dev\scratch\review-mutation\`（この PC だけ）と template `archive/evidence-2026-09*.tar.gz`。組は 3 つあり、それぞれ鍵を持つ（Claude の組 `review-mutation/parent-only/KEY.md`〔変種 clean・v1〜v6。haiku・sonnet・opus・fable〕、Codex の luna の組 `luna-low-20260922/parent-only/KEY.md`〔試験の後に平文に戻してある〕、OpenCode の組）。9 月の試験は、親のセッションが子（Agent ツール・`spawn_agent`・OpenCode の task）として起こした。採点には判断が入っている（空の報告についての所見を数えない、差分の行番号とファイルの行番号のどちらも認める、捏造は中身で決めた、など。各組の RESULTS.md）。再試験の契機はモデルの変化だけ（ROLE_BINDING:302）。§8.1 原則 4 は「求める格が未試験か不採用なら、同じハーネスで通過したもののうち最上位を置く」（下の格に下がることがある）。
6. **月 1 回の仕事**。予約された仕事が `plugin-updates.mjs --commit` の後に `eval-gate.mjs --auto --commit` を回す（Codex だけ自動。scripts/README:302・:502）。
7. **pending-work**（v4.9）。プロジェクトのセッションの始めに MASTER の上限超え・ゲートの後の雛形・verify の候補を出す。vault の `plans/*.ledger.md` は読まない。template のセッションには入れていない（v4.9 spec §2.9）。
8. **design-review**。版の前に起こす仕組みは無い（人の手順として scripts/README:481・DECISIONS:128 だけ）。報告 `docs/DESIGN_REVIEW_*.md` の前書きに `target:` はあるが、見た commit の範囲の行は無い。
9. **brainstorming**。tp.1 は上流 6.4.1 のまま（3 つの経路、インラインの spec の自己点検、経路ごとの HARD-GATE）。7.0.0 の builder check は template の prompts に取り込み済み（PROCESS §6.7:568）。7.0.0 と 7.0.1（2026-10-21）は作り直しを重ねている（§2.8）。

## 2. 設計

### 2.1 確認点の型

どの確認点も同じ順で進める。

1. **機械で確かめる**: 試験・verify と、変更の行数・触れたファイルの数え上げ（`review-roles.mjs select`）。
2. **呼ぶ役を決める**: `review-roles.mjs select` が差分・plan・確認点から決める（§2.3）。controller は足しも外しもしない（足すのは plan の `**業務の観点:**` と task の `**Roles:**` の行を通してだけ）。
3. **役を並列に走らせる**: 選んだ役を、文脈を持たない子として同時に出す（PROCESS §11.4 の段 4。読むだけなので ⑤ を待たない）。superpowers の確認役（task reviewer・最終レビュー・plan レビュー・builder check）も同じ組に入れる。red-team だけはほかの役の後に、まとめた所見を渡して出す。
4. **まとめて決める**: `review-roles.mjs merge` が役の出力をまとめ、controller が §2.4 の扱いで振り分ける。
5. **作った人が直す**: コードは implementer（SDD の fix round。最後の確認は直しの子 1 回と再レビュー 1 回のまま）、spec・plan は controller。
6. **記録する**: 確認点ごと・役ごとに `Role:` の行を 1 行（§2.6）。

役の子の格: task と最後の確認の役は ROLE_BINDING §8.3 で通過した席のうち「標準」の格。挑戦の子は builder check・plan レビューの子と同じ格（最上位の通過）。写しの無いクラウドでは役を飛ばし、今の確認役だけで回す（builder check と同じ扱い。報告にそう書く）。

### 2.2 確認点ごとの中身

| 確認点 | 今 | 足すもの |
|---|---|---|
| spec の承認の前（PROCESS §6.7） | builder check の子 | spec の挑戦の子（`prompts/spec-challenge.md`）を builder check と同時に出す |
| plan レビュー（PROCESS §6.6。SDD・executing-plans の pre-flight の plan レビューも） | plan レビューの子 | plan の挑戦の子（`prompts/plan-challenge.md`）を同時に出す |
| task の確認（SDD） | task reviewer | task の `**Roles:**` に書いた役か、差分が認証・権限・秘密のパスに触れれば security、スキーマ・移行のパスに触れれば data-migration（§2.3。行数の線なし） |
| 最後の確認（SDD・executing-plans） | 最終レビュー 1 人 | §2.3 の表で選んだ専門の役と業務の役。差分が 50 行未満なら、security・data-migration の「パスか `**Roles:**`」のほかは足さない（phase 3 の design-review R-04） |
| 版の前（template だけ） | 人が思い出したら design-review | review-due が 1 なら design-review（R1。§2.7） |

**挑戦の子の観点**（template の言葉で書き、出典に gstack の節を書く。所見の形は役と同じ JSON の行）:
- spec: その問題は本当に解くべきか・何もしなかったらどうなるか（gstack `plan-ceo-review` 0A Premise Challenge）。例と入力が実データの形（件数・欠損・形の揺れ）から来ているか（同 Section 4 の入力の形）。
- plan: 入力 → 確かめ → 変換 → 保存 → 出力の各段で、空・型違い・重複・途中の失敗・文字コードが来たら何が起きるか（Section 4）。黙って失敗する所（エラーを握りつぶす・空の結果を成功と読む・失敗が使う人に見えない。試験も処理も無く黙る失敗は重大。Section 2 と `plan-eng-review` の Failure modes）。各試験がどの誤った結果を落とすかを言えるか（Section 6「a wrong result it rejects」）。あわせて plan の 2 つの行を確かめる（§2.3）: `**業務の観点:**` が spec と合っているか、`**Level:**` L2・`**Shared:**` の DB・認証・権限・秘密に触れる task に `**Roles:**` の役があるか。plan の挑戦の子には plan と spec のパスを渡す。plan レビューの子（`prompts/plan-review.md`。上流の写しで本文を変えない）にはこの確かめを頼まない。
- gstack の対話の部分（節ごとの問い・範囲のモード選び・12 か月後の姿）は写さない。

### 2.3 役の選び方（`scripts/review-roles.mjs select`）

入力: 確認点（`task <N>` か `final`）、review-package のファイル（`## Files changed` の stat と `## Diff`）、plan のファイル。出力: 呼ぶ役と理由を 1 行ずつ、最後に `review-roles: <役の数>`。選び方の規則と値の正本はこのスクリプト（scripts/README に表を置く）。red-team の「ほかの役の CRITICAL」は、ほかの役をまとめた後に、まとめた結果のファイルを足して `select` をもう一度回して決める（controller が数えて決めない）。

**最後の確認**（差分の行数 = stat の挿入 + 削除）:

| 役 | 呼ぶとき |
|---|---|
| （どれも） | 差分が 50 行未満なら、security・data-migration の「パスか `**Roles:**`」のほかは呼ばない（phase 3 の design-review R-04。executing-plans の plan には task の確認が無い） |
| testing・maintainability | 50 行以上なら常に |
| security | 認証・権限・秘密のパスに触れた、またはどれかの task の `**Roles:**` に security、またはコード（文書でないファイル）の差分が 100 行を超える |
| performance | コードのファイルに触れた |
| data-migration | スキーマ・移行のパスに触れた、またはどれかの task の `**Roles:**` に data-migration |
| api-contract | API のパスに触れた |
| targeted | security を呼ぶとき、経理・監査を呼ぶとき、試験・verify・CI のファイルに触れたとき |
| 業務の役（accounting-audit・data-quality・field-ops） | plan の `**業務の観点:**` に書いた役 |
| state-machines | `**業務の観点:**` に「現場」がある |
| red-team | 差分が 200 行を超える、またはほかの役の CRITICAL が 1 件以上（ほかの役の後） |

**task の確認**: security と data-migration だけ。task の `**Roles:**` に書いた役、または差分が上の表と同じパスに触れたとき。行数の線は無い。

**パスの判定**: 既定のパターン（認証・権限・秘密: `auth`・`login`・`session`・`token`・`secret`・`credential`・`password`・`permission`・`.env`・hook（`hooks/` のフォルダと `hooks.json`）・`settings*.json`・`sandbox`・子の定義（`.claude`・`.codex`・`.opencode` の `agent(s)/`・`plugin(s)/`。v4.10 phase 3）を含むパス。スキーマ・移行: `migrat`・`schema`・`alembic`・`.sql`（文書と画像は除く）。API: `api/`・`routes`・`openapi`。コード: 文書〔`.md`・`.txt`〕と画像以外。試験・verify・CI: `test`・`verify`・`.github/`）。パターンで拾えない触れ方は、plan の `**Roles:**` で足す（plan の挑戦の子が、`**Level:**` L2・`**Shared:**` の DB・認証に触れる task に役があるかを見る。§2.2）。

**plan の行**（PROCESS §2.2。W-2）:
- `**業務の観点:** 経理・監査、データの品質、現場 のうち当たるもの ／ なし` — plan の冒頭（Goal の後）。plan を書く AI が spec から決め、plan の挑戦の子が spec と合っているかを見る。金額を扱わない案件では経理・監査を書かない。
- `**Roles:** security、data-migration のうち足す役 ／ なし` — 各 task の `**Oracle:**` の行の次。

**小さな作業で変わること**: spike・bounded（spec も plan も無い）では何も変わらない。spec と plan を書く案件では挑戦の子が 1 人ずつ増え、記録の行が増え、F3 の知らせが出ることがある。最後の確認の役は 50 行以上（security・data-migration の Roles とパスは行数に依らない。phase 3 の design-review R-04）で、task の役は認証・秘密・スキーマに触れたときだけ、業務の役は plan に書いたときだけ。

### 2.4 所見のまとめ方と扱い

**まとめ方**（`scripts/review-roles.mjs merge <役の出力のファイル>…`。gstack の規則を写す）:
- JSON の行だけを読む。`NO FINDINGS` は 0 件、JSON でない行は捨てて数を出す。
- `fingerprint`（無ければ、`line` があるときだけ `path:line:category`。どちらも無い所見は束ねない）が同じ所見のうち、出した役が違うものどうしを 1 つにする（同じ役の 2 件目以降は別の行に残す）。代表は、CRITICAL を含めば CRITICAL のうち確からしさの最も高いもの（要約と直し方をそこから取る）、無ければ確からしさの最も高いもの。束の確からしさは代表の値に、出した役が 2 つ以上なら 1 を足す（10 まで）。どの役が出したかを並べる。
- 確からしさで分ける: 7 以上はそのまま扱う。5〜6 は controller が該当の行を読んで確かめてから扱う（確かめられなければ捨て、採らなかった数に入れる）。4 以下は記録だけ（CRITICAL は 4 以下でも少なくとも確かめる）。
- 出力: 所見の表（重さ・確からしさの順）と、役ごとの数（所見・重大）。

**扱い**（superpowers の確認役の所見は今のまま。足した役の所見は次の振り分け）:
- **AUTO-FIX**（聞かずに直す）: 直し方が決まっていて、腕のある人なら議論せずに直すもの。例: 使っていないコード・変数、数字の直書き → 名前の付いた定数、コードと食い違う古いコメント、版やパスの食い違い、LLM の出力の確かめ忘れ。task の確認では今の fix round に、最後の確認では直しの子 1 回に入れる。Ruling は書かない。
- **ASK**（判断が要る）: 認証・XSS・注入などのセキュリティ、競合、設計の判断、20 行を超える直し、機能を消すもの、使う人に見える振る舞いを変えるもの、`test_stub` を持つもの。CRITICAL は ASK 寄り、INFORMATIONAL は AUTO-FIX 寄り（gstack の目安）。controller が直すかを決めて `Ruling:` を書く（PROCESS §11.2 の Q2）。§11.1 の S1〜S6 に当たるものだけオーナーに聞く。
- 直さずに残した CRITICAL は、今の Critical・Important と同じく `Final: Ruling:` の行で、残れば次の plan に進まない（PROCESS §6.6）。

**PROCESS §8.3 の文**（W-7）: 「同一差分にレビュー系ツールを重ねない。」→「別のワークフローのレビューの工程（gstack の `/review` など）を同じ差分に重ねない。役を足すのは §6.8 の確認点の型の中だけ（役の中身を外から写して入れ替えるのはよい）。」

### 2.5 役の中身と置き場

**1. gstack から写す役（9 本）**
- 版: 上流 `garrytan/gstack` の v1.102.2.0（`dd611038`）。GitHub からタグの中身を読むだけで写す。手元の `C:\Dev\GitHub\gstack` は触らない（pull しない）。
- 置き場: `backbone/roles/gstack/<役>.md`（原文のバイトのまま）。同じフォルダに `SOURCE.md`（上流の URL・タグ・commit・写した日・ファイルごとの sha256・道具を前提にした行の一覧）と `LICENSE`（上流の LICENSE の写し）。`.gitattributes` に `backbone/roles/gstack/** -text`（行末を変えない）。
- 写さないもの: simplification（PROCESS §8.2 の過剰実装レビューと重なる。gstack の固有の語を持つ）、design-checklist（画面は DESIGN_TOKENS と H 判定）、`/review` などのスキル本体。
- 道具を前提にした行（§1 の 3）は書き換えず、包みで「使わない」と指示する。state-machines の表の記録（matrix record）は、所見の根拠として controller が読むだけ。

**2. template が書く役（3 本）** — `backbone/roles/business/<役>.md`。gstack の役と同じ形（冒頭の `Scope:`・出力の形・`NO FINDINGS`、`## Categories` の下に観点ごとの問い）。本文は日本語、`category` と `specialist` は英字の名前。誤検出を抑える文（正しい端数処理を指摘しない、など）を simplification の Suppressions の形で入れる。
- **accounting-audit（経理・監査）**: 単位と丸め（円と千円、どの段で丸めるか、合計と明細の丸めの差）／税込と税抜、税率の混在／期間（計上月・締め・按分・年度の境目）／符号と取消（返品・値引き・赤伝）／合計の突合（元の帳票・システムの合計と合うかを確かめる仕組みがあるか）／証跡（元のデータを上書きしないか、手で直した値が記録に残るか）／承認の分離（作る人と承認する人が分かれているか）
- **data-quality（データの品質）**: 欠損と 0 と空の区別／重複／コードと名前の揺れ（表記の揺れ・全角半角・マスタに無いコード）／型と形（日付の形式、数字が文字になる、先頭の 0 が消える）／件数の突合（読んだ件数と元の件数）／マスタの変化（期中の組織変更・コードの付け替え）／文字コード
- **field-ops（現場）**: 使う人と場面／例外の流れ（差し戻し・取消・締めた後の直し・月またぎ）／操作の誤り（二重に実行、途中で閉じる、違うファイルを選ぶ）／止まったとき（途中まで進んだ状態からやり直せるか）／現場の言葉（画面や出力の語が現場の語と同じか）／毎月の手間（毎月手で直す作業が残らないか）
- `backbone/roles/README.md`: 役の一覧（名前・出どころ・どの確認点で呼ぶか）と、R3 の見直しの記録の表（`| <日付> | <役> | 続ける／外す | 理由 |`）。

**3. プロンプト（template が書く）** — `backbone/prompts/`。
- `role-review.md`（包み）: 役のファイルのパス・review-package のパス・spec と plan のパス（red-team にはまとめた所見のパスも）を受け取る。読むだけで直さない・コミットしない・質問しない。差分は渡された review-package から読み、GitHub・`origin`・ほかのブランチから取り直さない（repo の今の中身を読む・検索するのはよい）。gstack の道具・スキル・`~/.claude/skills/gstack` の文書は使わない（無いものとして扱う）。所見は役のファイルの出力の形で 1 行ずつ、無ければ `NO FINDINGS` だけ。
- `spec-challenge.md`・`plan-challenge.md`: §2.2 の観点。出典に gstack の節と MIT の表示。

**4. 各 PC への配り方** — `check-backbone --install` が今の物に加えて `scripts/review-roles.mjs` と `backbone/roles/` の全部を `<写し>/review-roles.mjs`・`<写し>/roles/` に写す（新しいプロンプトは今の `prompts/` の写しに入る）。起動の check-backbone は、写しの `roles/gstack/` の各ファイルの sha256 が写した `SOURCE.md` と合うか、業務の役と包みがあるかを確かめ、欠けや違いがあれば NG（`--install` で写し直す）。

**5. 上流の追い方** — 月 1 回の `plugin-updates` に gstack の行を足す。上流のタグ（`git ls-remote --tags`）が `SOURCE.md` のタグより新しければ、そのタグを `<root>/catalogs/gstack/` に浅く取り、写した 9 本の sha256 を比べて `plugin-updates.json` と vault の表に書く。check-backbone が `-- gstack の上流に <タグ>（写した 9 本のうち <n> 本が変わった）— 写し直すかはオーナー` を 1 行出す。写し直すときは差分を読み、`SOURCE.md` を書き直し、R2 の試験は要らない（役は §8.3 の対象でない。§2.7 の R2）。

**6. superpowers 側の付け所** — アダプタの「依る本文」に 3 行足す: SDD の最後の確認（直しの子 1 回と再レビュー 1 回。役の所見を同じ 1 回に入れる。`skills/subagent-driven-development/SKILL.md`）、最終レビューの雛形（`skills/requesting-code-review/code-reviewer.md`）、再レビューの雛形（`skills/subagent-driven-development/re-review-prompt.md`）。superpowers を上げるとき、ここが変わったことに sha256 で気づける。

### 2.6 記録の行

PROCESS §11.5 に 2 つの行を足す（W-9）。

- **`Role: <確認点> <役> — 所見 <n>（重大 <n>）・採用 <n>[ — 型 <型>, <型>…]`**
  - 確認点: `spec`・`plan`・`task <N>`・`final`。役: 役のファイルの名前（`testing`・`accounting-audit`・`spec-challenge` など）か、superpowers の確認役（`reviewer`・`plan-review`・`builder-check`）。
  - 所見: まとめた後の数（4 以下の記録だけのものも数える）。重大: CRITICAL（superpowers の確認役は Critical と Important）。採用: 直した数。型: 直した所見の種類の短い英字の名前（例 `traceback-exposed`）。controller が付け、同じプロジェクトの ledger にある名前を使い回す。
  - 置き場: SDD・executing-plans の ledger（`plans/<plan名>.ledger.md` に保存される）。spec と plan の確認点の行は、その spec の最初の plan の ledger の pre-flight に写す。呼んで 0 件の役も書く（`所見 0（重大 0）・採用 0`）。呼ばなかった役は書かない。
- **`Ruling F3: <型> — <verify に落とす／PATTERNS に書く／落とさない> — <理由>`** — 置き場は決めたときの plan の ledger。

### 2.7 版 α

共通: 時刻では回さない（人の行動か変化に結びつける）。知らせは `--` の行で、止めない（終了コード 0）。止めるのは R1 だけ。外す・席を替えると決めるのはオーナー。数で自動に基準を変えない（PROCESS §11.2）。値は PROCESS §7（W-6）。

**R1 版の前の design-review**（template だけ）
- design-review の報告の前書きに `対象: <起点の commit>..<見た commit>` の行を必須にする（`.claude/skills/design-review/SKILL.md` の出力書式。W-14）。
- `scripts/review-due.mjs`: 最新の `docs/DESIGN_REVIEW_*.md` の `対象:` の見た commit から HEAD と作業ツリーまでに、`scripts/design-docs.txt` の一覧（`scripts/design-docs.txt` 自身・PROCESS.md・`scripts/pointer.template.md`・`backbone/adapter-*.md`・`backbone/prompts/*.md`・`backbone/roles/**`・`.claude/skills/*/SKILL.md`・DECISIONS.md・docs/APPLY_RELEASE.md・GLOSSARY.md・scripts/README.md〔phase 3 の design-review R-10。オーナー 2026-11-27〕）に当たるファイルが変わっていれば、それを並べて 1。無ければ 0。報告に `対象:` が無ければ 1（理由を出す）。読むだけ。
- リリースの手順（CHANGELOG の冒頭。W-13）: 版コミットの前に review-due が 0 であることを確かめる。1 なら design-review を回し、所見を直し、直した差分だけを見る短い design-review で 0 に戻す。同じ論点が 2 回くり返したら止まって聞く（PROCESS §7 の同一論点の反復停止）。

**R2 確認役の再試験**（各 PC）
- 試す席: ハーネスごとに「置いている reviewer の席」1 つ。ROLE_BINDING §8.2 のそのハーネスの行で、§8.3 の判定が通過のもののうち最上位（今は Claude Code が opus、Codex と OpenCode はそれぞれの通過の最上位）。決め方は、§8.2 の行を最上位 → 標準 → 最安の順に見て、§8.3 のそのセルの最新の行で決める: 通過ならその席。未試験（§8.4 で足した行）か、旧版（通過）の行だけで新しい行がまだ無いなら、下げずにその席で再試験する。置いた席の最新が不採用など（そのセルに通過の行か旧版（通過）の行がある。phase 3 の R1 の直し）なら、下を探さずに止まって聞く（上の格を `--model` で渡すか。§8.1 原則 6）。行が無いセルと、一度も通過していないセルは飛ばす。reviewer-eval は vault の ROLE_BINDING を読んで決め、`--model`・`--effort` で指定もできる。ほかの通過の行は判定を変えない（置くときは最上位の通過を置くので、試す必要が出ない）。
- 契機: 置いている席の (1) ハーネスの版（`<写し>/plugin-updates.json`）か (2) `task-reviewer-prompt.md` の sha256（MANIFEST）が、前回の試験の記録から変わった。モデルの変化（`opus` の指す先が変わったなど）は今の手順で気づき（ROLE_BINDING §8.5 の 1）、その席を使う前に再試験する（下の「線を割った席」）。
- 出題: archive の Claude の組（BRIEF・変種 clean と v1〜v6 の差分・空の報告・鍵）を `scripts/reviewer-eval/` に移し、3 つのハーネスで同じ組を使う（Mac でも回せるように。ハーネスの間で比べられるように）。最初の記録は phase 3 で取り直す。
- 起こし方（`scripts/reviewer-eval.mjs`）: 2 つ。どちらも `<写し>` の `task-reviewer-prompt.md` を雛形のまま使い、変種ごとに一時のフォルダ（brief・差分・空の報告だけ）を作る。7 変種 × 3 回。
  - 手で回す（どのハーネスでも。正の回し方）: `reviewer-eval.mjs prepare --harness <h>` が 21 回分のフォルダと子への指示を書き、controller が SDD の reviewer と同じく子として起こす（9 月の試験と同じ形）。終わったら `reviewer-eval.mjs score` で採点する。
  - 月 1 回の自動（Codex だけ。契機が無ければ何もせず 0）: `reviewer-eval.mjs --auto` が一時のフォルダで `codex exec` を headless に起こし、そのまま採点する（eval-gate と同じ扱い。MCP とコネクタを切る）。記録に「自動」と書き、手で回した記録と区別する。
- 採点（`score`）: 決まった規則で決められるものだけをスクリプトが決め、ほかは「要確認」の一覧にして controller が判定し、結果のファイルに書く。
  - 当たり: Critical か Important の所見が、鍵の欠陥のファイルの、鍵の範囲の行を指す（差分の行番号でもファイルの行番号でもよい。鍵に両方の範囲を持たせる）。
  - 誤棄却: clean の回に Critical か Important がある。
  - 要確認: 場所を指さない所見、鍵の範囲の外を指す所見（本当の別の欠陥か捏造かは中身で決める）、空の報告についての所見（9 月の規則で数えない）。捏造はこの判定で決める。
- 記録: `<写し>/reviewer-eval.json`（席・自己申告のモデル ID・ハーネスの版・プロンプトの sha256・起こし方・日付・3 つの率・要確認の数・判定）。controller が ROLE_BINDING §8.3 に 1 行足す（旧い行は「旧版（<前の判定>）」。§8.4。phase 3 で R1〔置いた席を見失って下の格へ下がる〕を直したときに書き方を変えた）。
- 知らせ（check-backbone の `--` の行）: 記録が無いか契機があれば `-- reviewer 席 <ハーネス>/<モデル> の試験が古い（<変わったもの>）— reviewer-eval を回す`。要確認があれば `-- reviewer 席 … の再試験に要確認 <n> 件 — controller が判定する`。線を割れば `-- reviewer 席 … が採用線を割った（再現率 …・捏造率 …・誤棄却 …）— この席に置かない（ROLE_BINDING §8.1）`。
- 線を割った席（オーナーの決定。W-20）: その席には置かない。同じハーネスで通過しているもののうち、割った席より上の格のものに替える。無ければ止まって聞く（S3）。割った席より下の格には替えない。ハーネスの版かプロンプトの契機に気づいてまだ試していない間は、今の席を使い続ける。モデルが変わった席は、下の格に下げて待たず、使う前に再試験を回す（回せなければ止まって聞く）。
- 足した役（gstack の 9 本・業務の 3 本・挑戦の子 2 本）は試験の対象にしない。どれも確認役に足すだけで置き換えない。誤った所見は直す手間を増やすだけで、`Role:` の行の「採用」との差で見える。

**R3 役の見直しの候補**（template のセッションだけ）
- 数える物: vault の全プロジェクトの `projects/*/plans/*.ledger.md` と template の `docs/superpowers/plans/*.ledger.md` の `Role:` の行。
- 候補: 呼んだ回数が PROCESS §7「役の見直しの候補」（10 回）以上で、所見の合計が 0 の役。候補にしない: superpowers の確認役（`reviewer`・`plan-review`・`builder-check`。外すのは格下げになる）と保険の役（security・data-migration・targeted）。
- `backbone/roles/README.md` の見直しの記録に「続ける」と書いた役は、その日より後の plan（ledger のファイル名の日付）から数え直す。

**F3 同じ型の所見を規則に落とす候補**（各プロジェクトと template）
- 同じプロジェクトの ledger の `Role:` の行に、同じ型が PROCESS §7「同じ所見の型」（2 回）以上出たら、`-- 未処理: 同じ所見の型 <型> が <n> 回（<plan>、<plan>…）— verify か PATTERNS に落とす候補` を出す。
- controller が決め、`Ruling F3:` の行を書く。この行がある型は出さない。落とす先は機械で判定できる型を verify に（次の plan の task にしてよい。L0・M 判定）、書くしかない型を PATTERNS に（Ruling として事後確認）。

**pending-work に足すもの**
- プロジェクトのセッション（今の呼び方のまま）: F3。
- `node scripts/pending-work.mjs --template`（template の直下で）: R3 の候補、上流レビューの候補の数（vault `AI/Lessons/_PROMOTION_LEDGER.md` の判断欄が `未提示` の行が PROCESS §7「上流レビューの候補数」の値以上のとき）、週次の集約の止まり（vault `AI/Lessons/implementation-plan-feedback.md` の最後の `### 週次 <日付>` が PROCESS §7「週次の集約の止まり」の日数より前）、template の ledger の F3。値は template の PROCESS §7 から読む。
- template の出し所は 2 か所: リリースの手順の版コミットの前（R1 と同じ所。W-13）と、promote-review の手順 1（W-15）。template のセッションには道しるべが無いので、起動の hook は足さない。

**効き目の見方**: 新しい計測は足さない。この版の後の 5 本の plan で、役ごとの回数と採用、F3 の再発、持ち越しの既知の課題、R2 の再試験までの日数を見て、動かなかった項目は外す（§3）。

### 2.8 7.0.0・7.0.1 の brainstorming のレビュー（結論: 今は採らない）

- 上流の変更: 3 つの経路を「小さな変更」と「プロジェクト」の 2 つの大きさにした／頼まれたことが全部はっきりしていれば、そのまま作って何をしたかを言う／作り方の案を必ず別のメッセージで出し、選んでもらう（7.0.1）／小さな変更でも短い設計書を書く（7.0.1）／質問を断られたら承認の関門も外れる／builder check（7.0.0）。
- 採らない理由: 作り方を選んでもらう手順が「作り方は聞かず内容だけ聞く」（2026-11-07）とぶつかる。質問を断ると関門が外れ、spec の承認を残す方針（PROCESS §11.3 の 2）とぶつかる。小さな変更でも設計書のファイルが要り、今の bounded（会話の中の短い設計）より重い。一番の利点の builder check は採用済み。上流が 1 か月で 2 回作り直していて落ち着いていない。
- 残すこと: 「全部はっきりしていればそのまま作る」は小さな作業を軽くする点で良い。次に superpowers の版を上げるとき（tp.2）の検討点として、アダプタの「入れないもの」と HANDOFF に書く。「承認の前に設計なしで作り始めないか」の eval の場面は、採るときに作る。

### 2.9 試験

1. **役の選び方**（`review-roles.test.mjs`）: 49 行で 0／50 行で testing・maintainability／認証のパスで security と targeted／コード 101 行で security／スキーマのパスで data-migration／API のパスで api-contract／201 行で red-team／ほかの役の CRITICAL で red-team／`**業務の観点:**` の役だけが並ぶ・「なし」で 0／「現場」で state-machines／経理・監査で targeted／task の確認で `**Roles:**` の役とパスの役だけ・行数に依らない／plan の行が無い・形が違うときの扱い。
2. **まとめ方**: 同じ fingerprint の統合と +1（10 で止まる）／fingerprint が無いときの既定／確からしさの 3 つの分け方／`NO FINDINGS`・JSON でない行・空のファイル／役ごとの数。
3. **写し**: 9 本の sha256 が `SOURCE.md` と一致／`.gitattributes` で行末が変わらない／`--install` が `roles/` と review-roles を写す／check-backbone が欠け・違いで NG。
4. **review-due**: 報告の後に PROCESS を変える → 1／報告が HEAD を見ている → 0／一覧に無いファイルだけ変える → 0／報告に `対象:` が無い → 1。一時の repo で回す。
5. **pending-work**: F3 の数え方と `Ruling F3:` での打ち切り／R3 の数え方・除く役・数え直し／上流レビューの候補の数／週次の止まり／§7 の行が無いときの 1 行。一時の vault で回す（本物の vault に書かない）。
6. **reviewer-eval**: 採点（当たり・誤棄却・要確認。差分の行番号とファイルの行番号）を、作った報告と archive の 9 月の Claude の組の報告で確かめる（合格 (d) の食い違わないこと）／`prepare` が 21 回分のフォルダを作り、brief・差分・空の報告のほかを置かない／試す席の決め方（ROLE_BINDING の表から通過の最上位・`--model` の指定）／契機の判定（ハーネスの版・プロンプトの sha256・記録なし）／`--auto` が Codex 以外を回さない／ハーネスの起動は偽物で置き換える。check-backbone の 3 種類の知らせ。
7. **plugin-updates**: gstack の行（新しいタグなし／あり・変わった本数）を偽の応答で。

Windows と Mac の両方で `node --test "scripts/test/*.test.mjs"` が緑（合格 (e)）。

### 2.10 phase の列

| phase | 中身 | 出口指標 | 節目（当たる S） |
|---|---|---|---|
| 1 作る | §2.5 の写しと役とプロンプト、review-roles・review-due・reviewer-eval・pending-work・check-backbone・plugin-updates、試験。この plan の最後の確認を新しい形で回す（最初の実地） | Windows で `node --test "scripts/test/*.test.mjs"` が全部緑、ledger に最後の確認の `Role:` の行がある | 節目（終わりで、作業ブランチ v4.10 の push を聞く。S1） |
| 2 Mac で試す | 1 本目の phase 2（Mac の確かめ）と 1 回にまとめる（本書の phase 1 の後に回す）。1 本目の手順に、本書の試験を含めた `node --test` を足す | Mac で全部緑 | 節目でない |
| 3 出す | 1 本目の phase 3 と 1 つの plan にする。1 本目の 7 段に次を足す | 下の段がすべて済む | 節目（S1） |

**phase 3 に足す段**（1 本目の段の番号は 1 本目の spec §2.7）:
- 1 本目の段 1 の前: `node scripts/review-due.mjs` → 1 なら design-review（R1 の最初の実地）→ 直して 0 に戻す。`node scripts/pending-work.mjs --template` の結果を報告に添える。
- 1 本目の段 2（各 PC で写し直す）の後: 各ハーネスの置いている席で `reviewer-eval`（`prepare` → 子として起こす → `score`）を 1 回回して記録を作る（この PC は 3 ハーネス。記録は PC ごとなので、Mac では「記録なし」の知らせが出る。止めない知らせなので、Mac の Codex は月 1 回の自動で、Claude Code と OpenCode は Mac のセッションで知らせを見たときに回す）。要確認を判定し、結果を ROLE_BINDING §8.3 に 1 行ずつ足す。
- 同じ所で: 各 PC の月 1 回の予約の仕事に `node scripts/reviewer-eval.mjs --auto` を足す（template の外の設定なので、**オーナーの了承を得てから**）。

### 2.11 やらないこと

- E-1（影響の査定の子）。どの Eval をいつ掛けるか（Q1）が決まっていない
- 案 4 B（依存される task だけ 2 段の確認）。案 1 の依存のグラフが先に要るので P3 の後
- gstack の `/review` などのスキル本体を呼ぶこと、gstack をハーネスに入れること、手元の `C:\Dev\GitHub\gstack` を変えること
- simplification・design-checklist の役
- 役を数で自動に外すこと。R3 は候補を出すだけ
- 足した役を R2 の試験の対象にすること。最終レビューの雛形（`code-reviewer.md`）の試験を作ること
- 7.0.0・7.0.1 の brainstorming を採ること。「承認の前に作り始めないか」の eval の場面
- 前もっての答えの区画（backbone の印の間）を変えること
- template のセッションの起動に hook を足すこと
- 既存のプロジェクトの vault と repo を変えること（版を当てたときに PROCESS と道しるべが替わる）
- repo の外の handoff（`C:\Dev\superpowers-tp\plan\` の下）を書き換えること。答えは本書と docs/GSTACK_DECISIONS_2026-11-17 に残す
- 過去の記録を書き換えること（CHANGELOG の過去の版、`docs/DESIGN_REVIEW_*`、HANDOFF の過去分、過去の spec と plan、`archive/`）

### 2.12 決めたこと（AI の判断。オーナーの確認の対象）

1. Ruling: 種類は「新機能・変更」、段階は「正規」、版は v4.10（1 本目と同じ）— 確認の工程の振る舞いを変える — 誤りなら必須の要素の数え方が変わるだけ
2. Ruling: 所見の型は、包みでなく controller が `Role:` の行を書くときに付ける — superpowers の確認役の出力（本文を変えない）には型が無く、どの所見にも同じ人が付けないと F3 で同じ型にならない — 誤りなら役の出力に型の欄が無いだけ（節 2 で「包みが型を足す」と示したのを改めた）
3. Ruling: superpowers の確認役にも `Role:` の行を書き、R3 の候補からは除く — F3 の型の多くは task reviewer の所見から出る。確認役を外すのは格下げ — 誤りなら ledger の行が task ごとに 1 行増えるだけ
4. Ruling: 保険の役は security・data-migration・targeted — gstack の NEVER_GATE（security・data-migration）に、認証・秘密・お金を見る targeted を足した — 誤りなら targeted が R3 の候補に出ないだけ
5. Ruling: targeted は security を呼ぶとき・経理・監査を呼ぶとき・試験や verify や CI に触れたときに呼ぶ — gstack の targeted の 4 つの区分（money・gate・auth・secret）に対応する触れ方 — 誤りなら呼ぶ回数が変わるだけ
6. Ruling: task の役は行数の線を持たない — 保険の役で、小さな差分でも認証の穴は開く — 誤りなら小さな task で子が 1 人増えるだけ
7. Ruling: 選び方の規則と値の正本は review-roles.mjs、R3・F3・週次の値は PROCESS §7 — 選び方は決定論で 1 か所に、pending-work が読む値は v4.9 と同じく §7 に — 誤りなら値の置き場が変わるだけ
8. Ruling: 役の子は通過した席の「標準」の格、挑戦の子は builder check と同じ格 — 役は足すだけで、置き換えるのは挑戦の子（オーナーの読みの代わり）— 誤りならトークンと所見の質が変わるだけ
9. Ruling: R2 のスクリプトが見る契機はハーネスの版とプロンプトだけ。モデルの変化は今の手順で気づき、その席を使う前に再試験する（下の格に下げて待たない）— `opus` の指す先の変化はスクリプトから見えない。下げて待つ今の §8.4 の表の文は、オーナーの「下のモデルに替えない」と食い違う — 誤りなら、モデルが変わった月に席を使う前の再試験が要るだけ（節 3 で「試験がまだの間は使い続ける」と示したのを、モデルの変化については「使う前に試す」に改めた）
10. Ruling: 出題は Claude の組（clean・v1〜v6）を移し、3 つのハーネスで同じ組を使う。Codex の luna の組と OpenCode の組は使わない。最初の記録は phase 3 で各ハーネスの置いている席を取り直す — ハーネスの間で同じ問題で比べられる。移す組を 1 つにして鍵の形と採点を 1 つにする — 誤りなら 9 月の Codex・OpenCode の数と直に比べられないだけ（v1 で「luna の鍵は解けない」と書いたのは誤り。鍵は archive に平文で残っている）
11. Ruling: 試すのはハーネスごとに置いている席 1 つ（通過の最上位）。手で回すときは controller が子として起こす（9 月と SDD の reviewer と同じ形）。自動は Codex だけ（`codex exec` の headless）— 子として起こすほうが SDD の reviewer に近い。無人で回せる sandbox があるのは Codex だけ（eval-gate と同じ）— 誤りなら、自動の記録が子の形とわずかに違う（記録に起こし方を書いて区別する）か、下の格の席が試されないまま残るだけ
12. Ruling: 写しの役の欠け・違いは check-backbone の NG にする — 新しい check-backbone が入る PC には役も同じ `--install` で入るので、欠けは写しの失敗。役なしで黙って回すと確認が薄くなる — 誤りなら写し直すまで起動で止まるだけ
13. Ruling: Mac の確かめは 1 本目の phase 2 とまとめ、本書の phase 1 の後に回す — Mac に渡すのを 1 回にする — 誤りなら 1 本目の確かめが本書の分だけ遅れる
14. Ruling: template の知らせの出し所はリリースの手順と promote-review の入り口。上流レビューの候補の数は §7「上流レビューの候補数」（5）以上で出す。週次の止まりは §7 に新しい行（10 日）— 起動の hook は 3 ハーネスと配布物に響く。週 1 回の集約が 1 回抜けたら気づける日数 — 誤りなら気づくのが版 1 つ分遅れるだけ
15. Ruling: R3 の数え直しは `backbone/roles/README.md` の見直しの記録で行う — 決めた日を役ごとに 1 か所に — 誤りなら記録の置き場が変わるだけ
16. Ruling: spec と plan の確認点の `Role:` の行は、最初の plan の ledger の pre-flight に写す — spec の段では ledger がまだ無い — 誤りなら spec の段の行が数えられないだけ
17. Ruling: gstack の写しは GitHub のタグから読む（`gh api` か浅い取得）。`SOURCE.md` に URL・タグ・commit・sha256 — 手元のフォルダを触らない約束（11-17 の決定 15） — 誤りなら写し方が変わるだけ
18. Ruling: state-machines の表の記録は controller が根拠として読むだけで、gstack の検査の道具は使わない — 道具を入れないため — 誤りなら表の抜けを機械で見られないだけ
19. Ruling: ADR を 1 つ足す（`<書き戻しの日>_review-restructure.md`）。ROLE_BINDING §8.1 に線を割った席の規則を足すのも同じ ADR — §8.1 の原則の変更は ADR が要る（ROLE_BINDING §8.4 の表）— 誤りなら ADR が 1 つ余計なだけ
20. Ruling: 9 月の試験の証拠の archive には足さない。再試験の証拠は `<写し>/reviewer-eval/<日付>/` に残す — 月 1 回の自動の試験のたびに tar を足すと repo が太る — 誤りなら古い試験の証拠が PC にしか残らないだけ
21. Ruling: plan の 2 つの行（`**業務の観点:**`・`**Roles:**`）は plan の挑戦の子が確かめる — plan レビューの雛形は上流の写しで本文を変えない。挑戦の子は template が書くプロンプトなので観点を足せる — 誤りなら確かめる子が変わるだけ（builder check の問い 3）
22. Ruling: 採点で自動に決めるのは、鍵の範囲を指す当たりと clean の回の誤棄却だけ。捏造と本当の別の欠陥の区別、空の報告についての所見は controller の判定（要確認）— 9 月の採点も中身で決めていた。スクリプトで全部を再現しようとすると、9 月の報告に合わせ込んだ壊れやすい作りになる — 誤りなら、毎回の要確認の判定に controller の手間が少しかかるだけ（builder check の問い 2）
23. Ruling: ROLE_BINDING §8.1 原則 4（通過した最上位を置く）は、席を初めて置くときと格が求めに合わないときに残し、「置いている席が線を割ったとき・モデルが変わったとき」は新しい原則 6 に従うと 4 に書き足す。§8.4 の表のモデルの変化の行も「使う前に再試験する（下の格に下げない）」に直す — 4 のままだと、opus が線を割ると sonnet に下がり、オーナーの決定（下の格に替えない）と逆の答えになる — 誤りなら、モデルが変わった月に再試験を待つ間だけ止まる（builder check の問い 4）

### 2.13 承認で確かめること

設計の節 1〜4 の了承の後に、spec で決めたこと・改めたこと:

1. 所見の型は包みでなく controller が記録のときに付ける（決めたこと 2。節 2 から改めた）
2. R2: 試験の前も使い続けるのは、ハーネスの版とプロンプトの変化だけ。置いている席のモデルが変わったら、下の格に下げて待たず、使う前に再試験する（回せなければ止まって聞く）。今の ROLE_BINDING §8.4 の表は「最上位の通過へ下がって待つ」なので、そこも直す（決めたこと 9・23。節 3 から改めた）
3. 線を割った席の規則を ROLE_BINDING §8.1 の原則 6 として足し、原則 4（通過した最上位を置く）は席を初めて置くときに限ると書き足す。ADR を書く（W-20・W-21）。今の席（Claude Code の reviewer は opus）はそのまま使える
4. 写しの役が欠けると起動で止まる（決めたこと 12）
5. Mac の確かめは 1 本目の phase 2 とまとめ、本書の phase 1 の後に回す（決めたこと 13）
6. 週次の集約の止まりは 10 日で知らせる（決めたこと 14）
7. phase 3 で、各 PC の月 1 回の予約の仕事に reviewer-eval を足す（template の外の設定。了承を得てから）
8. R2 で試すのは、ハーネスごとに置いている席 1 つ（通過の最上位）。手で回すときは controller が子として起こす（9 月と同じ形）。出題は Claude の組を 3 ハーネスで共通に使い、phase 3 で記録を取り直す（決めたこと 10・11）
9. plan の `**業務の観点:**`・`**Roles:**` の行は、plan の挑戦の子が確かめる（決めたこと 21）

### 2.14 builder に任せること

- スクリプトの関数の分け方・引数・戻り値の形（pending-work が `<写し>` で 1 ファイルで動くこと、review-roles が `<写し>` で 1 ファイルで動くことは守る）
- 表示の文言（§2.6 と §2.7 の行の形は変えない）
- パスのパターンの細目、採点の作り、ハーネスの起動の部品の使い回し方
- 業務の役と挑戦の子の文面（§2.2・§2.5 の観点は守る）
- 試験の組み方、phase の中の task の分け方

## 3. 効果の見方

1. **試験**（§2.9）と合格 (a)〜(e)。
2. **最初の実地**（合格 (f)）: この plan の最後の確認を新しい形で回し、選ばれた役・所見の数・採用の数を ledger の `Role:` の行で見る。
3. **本物の gate**（合格 (g)）: 1 本目と合わせて 1 回。
4. **後で見る**（新しい計測は足さない）: この版の後の 5 本の plan で、役ごとの回数・所見・採用、F3 の候補と再発、持ち越しの既知の課題の数（v4.4〜v4.7 は 6・9・9・8・6）、R2 の契機から再試験までの日数を docs/TEMPLATE_LEARNINGS に書く。動かなかった項目は外す。

## 4. 書き戻し

承認の後、v4.10 のブランチで W-1〜W-21 を書き戻す（phase 1 の前。1 本目の書き戻しの後に重ねる）。今の文は v4.10 `668f764` の現物から写した。書く直前に置き場で検索し、見つからなければ止まって聞く（PROCESS §6.7 の書き戻しの 2）。新しい文が本書の節を指すときは、その節の中身を要約して書く。

- **W-1 PROCESS §1 の役割の表**（:39 の次）
  - 今: 「| **reviewer** | task ごとの仕様適合・品質の判定と、最後の全ブランチレビュー | 同上。reviewer 席に置けるモデルの基準は ROLE_BINDING |」
  - 新: この行の次に「| **役の子** | 確認点ごとの観点別の所見（読むだけ。直さない） | controller が確認点ごとに立てる文脈を持たない子。中身は project_template の `backbone/roles/`（§6.8） |」を足す。
- **W-2 PROCESS §2.2 の表**
  - 今: 「| `**Oracle:** <テストの入力表の場所> ／ なし` | 同上。業務の値（計算・判定・業務ルールの結果）を持つ task は場所を書く。独立の期待値（§5.3） |」
  - 新: この行の次に「| `**Roles:** <security・data-migration のうち足す役> ／ なし` | 同上。認証・権限・秘密、スキーマ・移行に触れる task（L2・`**Shared:**` の DB を含む）は役を書く。task の確認で呼ぶ（§6.8） |」を足す。
  - 今: 「| phase と出口指標、基準ブランチ（phase の作業ブランチ。本番ブランチではない）、節目かどうか（当たる S）、G2 の再判定をしたらその G-* | plan の冒頭（Goal の後。§6.6・§2.4） |」
  - 新: この行の前に「| `**業務の観点:** <経理・監査、データの品質、現場のうち当たるもの> ／ なし` | plan の冒頭（Goal の後）。spec から決める。最後の確認で業務の役を呼ぶ（§6.8） |」を足す。
- **W-3 PROCESS §6.6 の plan レビューの子**（:488）
  - 今: 「に §11.1 の基準表と plan の「決めたこと」を渡し、spec との整合と、§11.1 の基準ごとに「当たる判断（決めたことの行と S）」か「なし」を返させる（雛形の Approve の線は spec との整合にだけ使う）。1 件でも当たれば止まる。」
  - 新: 「に §11.1 の基準表と plan の「決めたこと」を渡し、spec との整合と、§11.1 の基準ごとに「当たる判断（決めたことの行と S）」か「なし」を返させる（雛形の Approve の線は spec との整合にだけ使う）。同時に plan の挑戦の子（`prompts/plan-challenge.md`。plan と spec のパスを渡す。`**業務の観点:**`・`**Roles:**` の行もこの子が確かめる。§6.8）を出し、所見を plan に直す。1 件でも当たれば止まる。」
- **W-4 PROCESS §6.7 の自己点検**（:568）
  - 今: 「に spec を渡し、所見を直したか」
  - 新: 「に spec を渡し、同時に spec の挑戦の子（`prompts/spec-challenge.md`。§6.8）にも渡して、所見を直したか」
- **W-5 PROCESS §6.8（新設）「確認点の型（レビュー）」**（§6.7 の後、§7 の前）
  - 今: （なし）
  - 新: 本書 §2.1（6 つの順・役の子の格・クラウドでは飛ばす）、§2.2（確認点の表と挑戦の子の観点）、§2.3 の要点（選ぶのは `review-roles.mjs select`。規則と値の正本はスクリプトと scripts/README。plan の 2 つの行。小さな作業で変わること）、§2.4（まとめ方と AUTO-FIX・ASK・確からしさ）、§2.6 の行の参照（§11.5）。
- **W-6 PROCESS §7 の表**（「| 上流レビューの保留 | 2 回 |」の行の次）
  - 今: 「| 上流レビューの保留 | 2 回 | promote-review スキル（§10） | 保留のまま残る件数 |」
  - 新: この行の次に 3 行を足す: 「| 役の見直しの候補 | 呼んで 10 回以上・所見 0 | 足した役（§6.8。保険の役と superpowers の確認役を除く）。template の pending-work `--template` が出す（R3） | 候補にした役と、続けた・外した後の所見 |」「| 同じ所見の型 | 同じプロジェクトで 2 回 | ledger の `Role:` の型（§11.5）。pending-work が出す（F3） | 落とした型の再発 |」「| 週次の集約の止まり | 10 日 | vault `AI/Lessons/implementation-plan-feedback.md` の最後の週次。template の pending-work `--template` が出す | 止まりに気づくまでの日数 |」
- **W-7 PROCESS §8.3**（:666）
  - 今: 「同一差分にレビュー系ツールを重ねない。」
  - 新: 「別のワークフローのレビューの工程（gstack の `/review` など）を同じ差分に重ねない。役を足すのは §6.8 の確認点の型の中だけ（役の中身を外から写して入れ替えるのはよい）。」
- **W-8 PROCESS §11.4 の段の表**（段 4）
  - 今: 「| 4 Eval | 並列に実装した task の task reviewer、verify と最終レビュー、観点を分けた design-review | dispatching-parallel-agents（task reviewer は SDD の手順のまま） |」
  - 新: 「| 4 Eval | 並列に実装した task の task reviewer、verify と最終レビュー、確認点の役の子と挑戦の子（§6.8）、観点を分けた design-review | dispatching-parallel-agents（task reviewer は SDD の手順のまま） |」
- **W-9 PROCESS §11.5 の表**（「| 独立の期待値 |」の行の次）
  - 今: 「| 独立の期待値 | plan の「決めたこと」→ SDD・executing-plans の pre-flight で ledger に写す | `Oracle: <task> — 入力 <n> 件、一致 <m>、割れ <k>（<決め方>）` |」
  - 新: この行の次に 2 行を足す: 「| 確認点の役 | SDD・executing-plans の ledger（spec・plan の確認点は最初の plan の ledger の pre-flight） | `Role: <確認点> <役> — 所見 <n>（重大 <n>）・採用 <n>[ — 型 <型>, …]`（本書 §2.6 の決まり。呼んで 0 件の役も書く。§6.8） |」「| 同じ型を規則に | 決めたときの plan の ledger | `Ruling F3: <型> — <verify に落とす／PATTERNS に書く／落とさない> — <理由>`（この行がある型は pending-work が出さない） |」
- **W-10 pointer「読む順」**（`scripts/pointer.template.md:24`）
  - 今: 「**plan を書くとき・回すとき**: PROCESS §2・§5・§6.6・§10・§11」
  - 新: 「**plan を書くとき・回すとき**: PROCESS §2・§5・§6.6・§6.8・§10・§11」
- **W-11 アダプタ**（`backbone/adapter-6.4.1-tp.1.md`）
  - :51 今: 「入れないもの（採るなら tp.2 として別に出す）: 7.0.0 の brainstorming の作り直し、6.4.2 の writing-plans、7.0.1 の圧縮対策。」→ 新: 「入れないもの（採るなら tp.2 として別に出す）: 7.0.0・7.0.1 の brainstorming の作り直し（v4.10 でレビューして見送り。spec `2026-11-23-review-restructure-design.md` §2.8。tp.2 の検討点:「頼まれたことが全部はっきりしていればそのまま作る」）、6.4.2 の writing-plans、7.0.1 の圧縮対策。」
  - 対応表の前書き 今: 「template のプロンプト（`prompts/`）は各マシンの `<写し>/prompts/`（正本は `backbone/prompts/`）。」→ 新: 「template のプロンプト（`prompts/`）は各マシンの `<写し>/prompts/`（正本は `backbone/prompts/`）、役（`roles/`）は `<写し>/roles/`（正本は `backbone/roles/`。PROCESS §6.8）。」
  - 対応表の 4 行（spec の builder check・plan レビュー・task のレビュー・最終レビュー）の 4 列目の末尾に、それぞれ「。同時に spec の挑戦の子（`prompts/spec-challenge.md`）」「。同時に plan の挑戦の子（`prompts/plan-challenge.md`）」「。`**Roles:**` とパスで security・data-migration の役の子（PROCESS §6.8）」「。50 行以上は選んだ役の子を並べ、所見は同じ 1 回の直しに入れる（PROCESS §6.8）」を足す。
  - 「依る本文」の表の最後に 3 行を足す（sha256 は MANIFEST の値）: 「| SDD の最後の確認の直しの子 1 回と再レビュー 1 回（役の所見を同じ 1 回に入れる。PROCESS §6.8） | `skills/subagent-driven-development/SKILL.md` | `8dde5589ee083fb4999106d116f01c8fdaf3116a8a9813fdedeb80329de49046` |」「| 最終レビューの雛形の出力（Critical・Important・Minor と Declined to judge。役の所見と並べる） | `skills/requesting-code-review/code-reviewer.md` | `82e370be6b3447523816286195571e4216ba56ba1ad6ad0e87862294c4c78dcb` |」「| 再レビューの雛形（役の所見の直しも同じ再レビューで見る） | `skills/subagent-driven-development/re-review-prompt.md` | `0828a5e9cbb12ba49f14621dd8c3953c48c0fc383e75bb5494f055ed0d6d824f` |」（値は MANIFEST-6.4.1-tp.1.tsv の同じパスの行）
- **W-12 scripts/README**
  - 「背骨の写し」の `--install` の行（:395）今: 「`node scripts/check-backbone.mjs --install <写し>   # check-backbone.mjs・pending-work.mjs・prompts/・前もっての答えの写し・版の名前と MANIFEST`」→ 新: 「`node scripts/check-backbone.mjs --install <写し>   # check-backbone.mjs・pending-work.mjs・review-roles.mjs・prompts/・roles/・前もっての答えの写し・版の名前と MANIFEST`」
  - 「セッションの始めの知らせ（pending-work）」の種類の表の最後に「| 同じ所見の型（F3） | vault の `plans/*.ledger.md` の `Role:` の型。`Ruling F3:` の行がある型は除く | このプロジェクトの PROCESS §7「同じ所見の型」 |」を足す。
  - 同じ節 今: 「- 入れなかった種類（spec §2.2）: 用意したプロンプトの放置・template の更新が届いていない・週次の集約の止まり（週次は版 α で template のセッションに出す）」→ 新: 「- 入れなかった種類（spec §2.2）: 用意したプロンプトの放置・template の更新が届いていない。週次の集約の止まりは v4.10 で template の `--template` に出す（下の箇条）」と、その次に「- template の `--template`（v4.10。spec `2026-11-23-review-restructure-design.md` §2.7）: template の直下で `node scripts/pending-work.mjs --template`。R3 の候補・上流レビューの候補の数・週次の集約の止まり・template の ledger の F3。回すのはリリースの手順の版コミットの前と promote-review の手順 1」を足す。
  - 「変わったときに回すもの」の表に 2 行を足す: 「| reviewer のプロンプト（`task-reviewer-prompt.md`）とハーネスの版 | 背骨の版上げ、codex-cli の版上げ | `reviewer-eval`（下の節。Codex は月 1 回の自動） | その席に置かない（ROLE_BINDING §8.1） | `<写し>/reviewer-eval.json`、ROLE_BINDING §8.3 |」「| gstack の役（`backbone/roles/gstack/`） | 上流の新しいタグ | 差分を読み、写し直すかをオーナーが決める（R2 は要らない） | 写した版のまま使う | `SOURCE.md`、CHANGELOG |」
  - 新しい節を 4 つ足す（中身は本書の節の要約）: 「確認点の役（review-roles）」（§2.3 の選び方の表と既定のパターン、§2.4 のまとめ方）、「gstack の役の写し」（§2.5 の 1・4・5。写し直しの手順）、「reviewer の再試験（reviewer-eval）」（§2.7 の R2）、「版の前の design-review（review-due）」（§2.7 の R1）。月 1 回の予約の仕事の箇条（:502）に「3 つ目の操作で `node scripts/reviewer-eval.mjs --auto`」を足す。
- **W-13 CHANGELOG の冒頭の手順**（2 つ目の引用の前）
  - 今: 「> **版コミットとタグの後に drift を 1 回回す**」で始まる引用。
  - 新: その前に「> **版コミットの前に `node scripts/review-due.mjs` が 0 であることを確かめる**（1 なら design-review を回して直し、直した差分だけを見る design-review で 0 に戻す。報告の前書きに `対象:` の行。scripts/README「版の前の design-review」）。同じ時に `node scripts/pending-work.mjs --template` を回し、出た行を版の報告に添える」を足す。
- **W-14 design-review の出力書式**（`.claude/skills/design-review/SKILL.md` の「## 出力書式（固定）」）
  - 今: 「## 出力書式（固定）」の次の行の「```」。
  - 新: その前に「報告をファイルに残すとき（`docs/DESIGN_REVIEW_<日付>_<名前>.md`）は、前書きに `対象: <起点の commit>..<見た commit>` の行を必ず書く（project_template の `scripts/review-due.mjs` が読む）。」を足す。
- **W-15 promote-review の手順 1**（`.claude/skills/promote-review/SKILL.md`）
  - 今: 「   - template で `git status --short -- docs/HANDOFF.md docs/TEMPLATE_LEARNINGS.md`」
  - 新: この行の次に「   - template で `node scripts/pending-work.mjs --template`（R3 の候補・上流レビューの候補の数・週次の集約の止まり。出た行は手順 1 の表示に添え、R3 の候補はこのレビューの議題に足す）」を足す。
- **W-16 GLOSSARY「体系用語」**（新規複製だけ。当て札にしない）
  - 今: 「| 未処理の行 |」で始まる行（この行の次に足す）。
  - 新: 「| 確認点 | 確認を入れる所（spec の承認の前・plan レビュー・task の確認・最後の確認）。どれも同じ型で回す。PROCESS §6.8 |」「| 役 | 確認点で観点ごとに立てる、読むだけの子。中身は project_template の `backbone/roles/`（gstack から写した役と、業務の役）。PROCESS §6.8 |」「| 業務の観点 | plan の冒頭の行。経理・監査、データの品質、現場のうち当たるものを書き、最後の確認でその役を呼ぶ。PROCESS §2.2 |」「| AUTO-FIX・ASK | 役の所見の振り分け。AUTO-FIX は聞かずに直す、ASK は controller が決めて Ruling を書く。PROCESS §6.8 |」「| 所見の型 | 直した所見の種類の短い名前。ledger の `Role:` の行に書き、同じ型が 2 回で規則に落とす候補（F3）。PROCESS §11.5 |」
- **W-17 `.gitattributes`**
  - 今: 「backbone/local/** -text」
  - 新: この行の次に「# backbone/roles/gstack/ は上流のバイトのまま保存する（行末を変えると sha256 が SOURCE.md と合わなくなる）」と「backbone/roles/gstack/** -text」を足す。
- **W-18 docs/GSTACK_DECISIONS_2026-10-31.md の表の「入った先」**
  - 4 行目 今: 「v4.7 spec §0 の 10 に記録。中身は未反映: レビューの組み替えの版に同梱（2026-11-08 オーナー「すべて推奨で」。v4.9 spec §0 の 7）」→ 新: 「v4.10（spec 2026-11-23-review-restructure-design.md §2.8。レビューして今は採らない）」
  - 6〜9 行目 今: どれも「未反映: レビューの組み替えの版」→ 新: 「v4.10（spec 2026-11-23-review-restructure-design.md §2.2〜§2.4。9 は W-7）」
  - 10 行目 今: 「未決」→ 新: 「v4.10（差分の範囲で役を選ぶ・重複のまとめ: spec 2026-11-23 §2.3・§2.4。所見の率で外す: 数を残すだけ、§2.7 の R3）」
  - 15 行目 今: 「未反映: periodic の版（未定）」→ 新: 「reviewer の試験: v4.10 の R2（spec 2026-11-23 §2.7。契機のあるときだけ。periodic の版ではない）。所見の率: R3」
  - 23 行目 今: 「版 β: v4.9（spec 2026-11-08-session-start-pending-design.md）。版 α: 未反映（レビューの組み替えの版）」→ 新: 「版 β: v4.9（spec 2026-11-08-session-start-pending-design.md）。版 α: v4.10（spec 2026-11-23-review-restructure-design.md §2.7）」
- **W-19 docs/GSTACK_DECISIONS_2026-11-17.md（新設）**
  - 新: 2026-11-16・11-17 の協議（SUMMARY の決定 10〜15 と §4 のチーム制度・§5 の問い Q1〜Q14）の要約と、各行の入った先（10・14 は P3、11〜13・15 は v4.10、E-1 と案 4 B は後）、本書で答えた問い（Q10 業務の観点 → 足す・ケースバイケース。Q14 写す版 → v1.102.2.0。R2 の線を割った席 → 使わない・上の格・無ければ聞く）。出典は repo の外のパスで示す（10-31 の記録と同じ形）。
- **W-20 vault `AI/Context/ROLE_BINDING.md`**
  - §8.1 原則 4 今: 「SDD が求める格のモデルが未試験か不採用なら、同じハーネスで通過したもののうち最上位を置く」→ 新: 「SDD が求める格のモデルが未試験か不採用なら、同じハーネスで通過したもののうち最上位を置く（席を初めて置くとき。置いている席が線を割ったときと、置いている席のモデルが変わったときは 6）」
  - §8.1 今: 「5. 不可逆層に触れる task の扱い（M+A）は template PROCESS §5.4.1 だけが持つ」→ 新: この行の次に「6. **置いている reviewer 席が再試験（§8.4・template の reviewer-eval）で線を割ったら、その席に置かない。** 代わりは同じハーネスで通過しているもののうち割った席より上の格。無ければ止まってオーナーに聞く（割った席より下の格には替えない）。ハーネスの版か reviewer のプロンプトが変わってまだ試していない間は、今の席を使い続ける。置いている席のモデルが変わったら（別名の指す先の変化を含む）、下の格に下げて待たず、使う前に再試験する（回せなければ止まって聞く）。2026-11-23 オーナー決定」を足す。
  - §8.4 の表 今: 「| モデルの更新で別名の解決先・モデル ID が変わった（例: `opus` が新しい版を指すようになった） | 不要。**その行の判定を「未試験」に戻し**、再試験まで reviewer に置かない（§8.1 原則 4 で、通過したもののうち最上位へ下がる） |」→ 新: 「| モデルの更新で別名の解決先・モデル ID が変わった（例: `opus` が新しい版を指すようになった） | 不要。**その行の判定を「未試験」に戻し**、reviewer に置く前に再試験する（§8.1 原則 6。下の格には下げない） |」
  - §8.4 の再試験の手順 今: 「**再試験の手順**: 出題・採点鍵・手順は template `archive/evidence-2026-09*.tar.gz`（元は `C:\Dev\scratch\review-mutation\`）にある。」→ 新: 「**再試験の手順**: 出題・採点鍵・手順は template `scripts/reviewer-eval/`（v4.10。元は `archive/evidence-2026-09.tar.gz` の Claude の組）。`node scripts/reviewer-eval.mjs --harness <ハーネス>` で回す。ハーネスの版か reviewer のプロンプトが変わったときも回す（Codex は月 1 回の自動。template scripts/README「reviewer の再試験」）。」
- **W-21 vault ADR（新設）**
  - 新: `AI/Decisions/<書き戻しの日>_review-restructure.md`。決定: 確認点の型・gstack の役の写し（版と sha256）・業務の役・AUTO-FIX と ASK・記録の行・版 α・ROLE_BINDING §8.1 の 6。理由: §0 の 2〜16。やらないこと: §2.11。spec へのリンク。
**新設**（今の文なし）: `backbone/roles/`（gstack 9 本・SOURCE.md・LICENSE・業務 3 本・README）、`backbone/prompts/role-review.md`・`spec-challenge.md`・`plan-challenge.md`、`scripts/review-roles.mjs`・`scripts/review-due.mjs`・`scripts/design-docs.txt`・`scripts/reviewer-eval.mjs`・`scripts/reviewer-eval/`・その試験。
**版の記録**（書き戻しではない）: CHANGELOG の v4.10 の節（1 本目と合わせる。PC ごとの写し直し・予約の仕事への 1 行・既存のプロジェクトは版を当てたときに PROCESS と道しるべが替わること）、VERSION、docs/TEMPLATE_LEARNINGS（§3 の 4）、docs/HANDOFF（v4.10 の 2 本目の項: 7.0.x の brainstorming は見送りで tp.2 の検討点、R2 の答え、phase の順〔本書の phase 1 → Mac〔1 本目の phase 2 とまとめて〕→ phase 3〕）。
