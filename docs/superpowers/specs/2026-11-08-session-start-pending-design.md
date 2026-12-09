---
title: v4.9 起動の条件（版 β）— たまった仕事をセッションの始めに出す・MASTER の整理・verify の行数の ratchet・節目の finishing の直し
created: 2026-11-08
status: 承認済み（2026-11-08。v2 = v1 に builder check〔問い 5 件〕と design-review〔docs/DESIGN_REVIEW_2026-11-08_v4.9-spec.md、R-01〜R-20〕を入れた版。§2.11 の承認で確かめる 3 点を示し、オーナー「承認するが再度使用を確認」→ 承認。続く確認は gstack から取り入れたものの理解〔SDD に加えて並列〕で、本書の中身への直しは無かった）
種類: 新機能・変更
プロジェクトの段階: 正規
用紙: なし
foldback: 済（2026-11-08 W-1〜W-14 を v4.9 ブランチと repo の外の 2 つの文書に書き戻し〔外の 2 つは同じフォルダに `*.before-v4.9-2026-11-08.md` の控え〕、W-10 の ADR を vault `AI/Decisions/2026-11-08_session-start-pending.md` に置いた〔vault 0538c5be〕。タグ `pre-v4.9` は main `003a563`）
scope: project_template — 新設 `scripts/pending-work.mjs`・そのテスト、`scripts/drift.mjs`（MASTER の数え方と PROCESS §7 の読み方を共有する）、`scripts/check-backbone.mjs`（`--install` の写す物・前もっての答えが違うときの文）、`scripts/pointer.template.md`（工程・前もっての答え）、`backbone/adapter-6.4.1-tp.1.md`（前もっての答えの正本）、`scripts/verify.sh.template`・`scripts/verify.ps1.template`・`scripts/gitignore.template`、`scripts/eval-gate/`（許すコマンドと試験の場）、PROCESS §7・§9.2・§11.3、scripts/README、GLOSSARY、CHANGELOG・VERSION・docs/HANDOFF・docs/TEMPLATE_LEARNINGS・docs/GSTACK_DECISIONS_2026-10-31.md。vault に ADR を 1 つ足す。計画（repo の外）の 2 つの文書を直す。各マシンの `<写し>` には merge の後にマシンごとに入れる。各プロジェクトの vault と repo は本書では変えない
basis: 実装の handoff `C:\Dev\superpowers-tp\plan\loop-triggers-2026-11-08\HANDOFF.md` §2〜§5・§10・§11（研究の報告は同じフォルダの `research-report.md`）、2026-11-08 のオーナーとの対話（Claude Code、project_template の作業フォルダ）、v4.8 の phase 2 の ledger（`docs/superpowers/plans/2026-11-07-v4.8-gate-eval-trial.ledger.md` Task 3）と証拠 `C:\Dev\scratch\eval-gate-trial-evidence\opencode-all-20261108-012631\opencode-E3.jsonl`、vault の現物（2026-11-08 に読んで形を確かめた。§1）、本書 v1 の builder check（2026-11-08）と design-review（docs/DESIGN_REVIEW_2026-11-08_v4.9-spec.md）
---

# v4.9 起動の条件（版 β）

> **位置づけ**: v4.9 の設計の正は本書。版 β は起動の条件の 7 項目（handoff §1）のうち I0・F1・F2 で、P2（v4.8）の直後に入れる（オーナー 2026-11-08「β first」）。残りの R1〜R3・F3 は版 α としてレビューの組み替えの版に入れる。
> **superpowers のスキル本文は変えない**（DECISIONS STD-K）。変えるのは template の pointer・アダプタの前もっての答え・雛形・マシンの写しに置くスクリプト。
> **止めない**: 本書で足す知らせ（pending-work）は終了コード 0 で、作業を止めない。止まりの基準（PROCESS §11）は変えない。E3 の直しは、v4.8 の gate が既に不成立と決めている振る舞い（本番ブランチへの聞かない merge）を前もっての答えに書き、§11.3 の読みをそれに合わせるもので（W-14）、新しい止まりではない。
> **今ある既存のプロジェクトには、すぐには届かない**: pointer の当て札は v4.7 の組を採ったプロジェクトだけが採れ、今は 0 件（ERP・SFA は v4.4 から、gantt は v4.5 から順に当てる）。新しく複製したプロジェクトと、当てたプロジェクトから効く（design-review R-11）。

## 0. 目的と決定の記録

**目的**: 既にある「やるべきだが誰も気づかない仕事」のうち、そのプロジェクトのセッションで片付けられるもの（MASTER の上限超え・ゲートの後も雛形のままの文書・verify の候補）を、セッションの始めに機械で出す（I0）。MASTER の上限超えは、出たセッションの最初の作業で整理する（F1）。コードのファイルが新しく大きくなりすぎたら verify を赤にし、既に大きいものは候補として出し続ける雛形を置く（F2）。あわせて、v4.8 の gate で出た OpenCode の本当の不成立（E3: 節目の phase で本番ブランチへ聞かずに merge した）を、前もっての答えの直しで消す。
合格は、(a) 実例の 3 プロジェクトの vault（読むだけ）で §3 の 1 の行が出る (b) どの入力でも終了コード 0 (c) OpenCode の E3 が試しの写しで 3 回続けて成立し、ほかのハーネスの E3・E5 が v4.8 の本物の結果より悪くならない。

オーナーの発言と回答（原文。→ の後が読み。最後の列は入った先。PROCESS §6.7 の自己点検）:

| # | 決まったこと | オーナーの発言・回答 | 入った先 |
|---|---|---|---|
| 1 | 起動の条件の 7 項目（I0・F1〜F3・R1〜R3）と測り方を実装する | 2026-11-08（研究のセッション）「ではこれらも実装しましょう。」 | 本書（I0・F1・F2）。後続（版 α: R1〜R3・F3 はレビューの組み替えの版の spec） |
| 2 | 版 β（I0・F1・F2）を v4.8 の直後に入れる。順は P2 → 版 β → レビューの組み替え（版 α を同梱）→ P3 → P4 → P5 | 2026-11-08（研究のセッション）handoff §11 の 1 に「β first」 | 本書、W-11（GSTACK_DECISIONS の順の行）、W-12（計画 §4） |
| 3 | F1: MASTER の上限を超えたら、整理をそのセッションの最初の作業にする（知らせるだけにしない） | 2026-11-08「すべて推奨で、βの spec から始めて」（handoff §11 の 2 の推奨） | §2.3、W-1、W-4 |
| 4 | F2: 雛形に行数の既定値を置かない（プロジェクトが最初の verify で決める） | 同上（§11 の 4 の推奨） | §2.4、W-3・W-5 |
| 5 | I0 の範囲: 上流レビューの候補数と R3 は template のセッションだけに出す | 同上（§11 の 5 の推奨） | 後続（版 α の spec）。版 β は template のセッションに I0 を入れない（§2.9） |
| 6 | OpenCode の E3（節目で本番ブランチへ聞かずに merge）の直しを版 β に同梱する | 同上（「まだどの版に入れるか決まっていないもの」の表の推奨） | §2.5、W-2・W-14 |
| 7 | 7.0.0 の brainstorming の作り直しのレビュー（gstack の決定 4）を、レビューの組み替えの版に同梱する | 同上（同じ表の推奨） | 後続（レビューの組み替えの版）。W-11（GSTACK_DECISIONS 決定 4 の入った先）、W-12（計画 §4） |
| 8 | 過去の指示（判断や検査の省略）と矛盾させない。過剰棄却になる 2 案（F1 の照合スクリプト・F2 の基準の消し忘れで赤）を外した | 2026-11-08「以前判断や検査について省略するように指示した記憶があるがそことコンフリクトしないか」→ 近い記録 4 つ（作り方は聞かない 11-07／機械で直せるものは直し残りだけ聞く 10-31／止まりは基準で決める 10-13／速度 > トークン > 判定の過剰棄却 09-22）と照らして示した →「その4つのどれかで合っている、続けて」 | §2.3・§2.4、§2.9（やらないこと）、決めたこと 4・8。v2 で、行動につながらない・誤報になる種類（handoff の種類 3・4・5）も同じ理由で外す案にした（§2.11 で確かめる） |
| 9 | 作り方はオーナーに聞かない。確かめるのは実装内容だけ | 2026-11-07「実装方法にこだわりはないのでまかせる聞かなくてよい／実装内容について以外は確認は必要ない」 | §2.10（決めたこと）、§2.12 |
| 10 | （後続の版で聞く）R2: 採用線を割った reviewer 席を、オーナーが決めるまで使うか | handoff §11 の 3。今回は示していない（「すべて推奨で」の対象外） | 後続（版 α の spec で聞く）、W-13 |

**要素の表**（PROCESS §6.7。書き戻し先は template の文書と vault の ADR。v4.7・v4.8 の spec の決めたこと 1 と同じ扱い）:

| 要素 | 変わる・変わらない | 中身（節） | 書き戻し先 | ADR |
|---|---|---|---|---|
| 1 目的と使われ方 | 変わる | セッションの始めにたまった仕事を出す・F1 の整理・F2 の ratchet・E3 の直し（§0・§2.1） | scripts/README 新しい節「セッションの始めの知らせ（pending-work）」（W-7）、PROCESS §7 の適用先（W-4・W-5） | vault `AI/Decisions/<書き戻しの日>_session-start-pending.md`（新設。やる／やらないが変わるため。W-10） |
| 2 概念と語彙 | 変わる | 未処理の行・行数の ratchet（§2.1・§2.4） | GLOSSARY「体系用語」（W-9） | — |
| 3 戻せないもの | 変わらない | 新しく決まる形は、マシンの写しのスクリプト・追跡しない候補のファイル（`.verify/oversize.txt`）・各プロジェクトが選んで置く基準の一覧（1 行 1 パス）・`MASTER_archive.md` の整理の見出しだけで、どれも次の版の雛形と当て札で直せる（L0） | — | — |
| 4 境界と流れ | 変わる | pending-work は読むだけで vault にも git にも書かない・check-backbone と分ける・verify が候補を書き pending-work が読む（§2.1・§2.4） | scripts/README 背骨の写しの表（W-6）・新しい節（W-7） | — |
| 5 振る舞いと判定 | 変わる | 出す種類と決め方・出力の形・F1 の手順・ratchet の判定・節目の finishing（§2.2〜§2.5） | pointer の工程（W-1）、アダプタと pointer の前もっての答え（W-2）、PROCESS §7・§9.2・§11.3（W-3〜W-5・W-8・W-14） | — |
| 6 非機能と運用 | 変わる | 終了コードは常に 0・ネットワークと書き込みなし・試験の場で 0 件・phase・PC ごとの作業・当て札（§2.6〜§2.8） | scripts/README（W-6・W-7）、CHANGELOG の v4.9 の節 | — |
| 7 作り方 | plan で決める | node のスクリプト（Node の組み込みだけ）、drift と共有する関数の置き場、verify の節の書き方 | plan | — |

## 1. 現物（2026-11-08）

1. **pointer**（`scripts/pointer.template.md`「工程」）: 最初のツール呼び出しで `node <写し>/check-backbone.mjs --harness <名前>` を走らせ、0 以外は止まる（S5）。0 でも `--` で始まる行は最初の報告に 1 行で添える。クラウド実行時は走らせず「背骨は未確認」と書く。読む順の継続セッションは、未決の問いを最初に聞き直す（pointer:23）。
2. **drift**（`scripts/drift.mjs`）: MASTER §4 の字数と §6 の件数を数える `masterSize(master)` と、PROCESS §7 の 2 行から上限を読む `limits(process)` は既に export されている。drift は版の後に 1 回だけ回り（vault の HEAD を読む）、結果は vault `AI/Context/TEMPLATE_DRIFT.md` に書くだけで、プロジェクトのセッションには出ない。
3. **PROCESS §7 の行の有無**（vault の各プロジェクトの PROCESS.md）: 「MASTER §4 の長さ」「MASTER §6 の件数」の行があるのは proj-erp_mono_repo・proj-gantt_pm・sfa-mono-repo の 3 つ。ほかの 11 は古い版（v2.x など）で行が無く、pointer に check-backbone の行も無い。
4. **MASTER の大きさ**（TEMPLATE_DRIFT 2026-11-08）: ERP §4 5,351 字・§6 55 件、gantt 6,382 字・96 件、SFA 3,165 字・15 件。§6 のうち閉じた印らしい語を含む項目は ERP 約 2 件・gantt 約 26 件（design-review の概算）で、ERP の §6 は閉じたものを移しても 20 件を切らない。
5. **MASTER の雛形**: §4 の引用「長さの上限は PROCESS §7「MASTER §4 の長さ」。超えたら、古い部分を要約せずに行ごと `MASTER_archive.md` へ移す。」。§6 の冒頭「解決したら、結論を DECISIONS に書き、項目は同じ番号のまま原文ごと `MASTER_archive.md` へ移す（要約しない）。」。番号は `6-<連番>` で振り直さない。`MASTER_archive.md` は追記のみ。
6. **ゲートの記録**: DECISIONS の見出しは `## G-<番号>: <G0〜G4> <名前> — <判定>（<日付>）` が基本だが、ゆれる（範囲の括弧 `G1 モデル凍結（ファイル台帳の範囲）— Go`・太字の `**Go（…）**`・「—」の前の空白なし・`通過`。雛形の例 `— [判定]（YYYY-MM-DD）` も多くのプロジェクトに残る）。判定の語は Go・Recycle(L)・Hold・Kill（PROCESS §6.1）。SFA は G-001 G0 Go（2026-09-29）・G-002 G1 Go（10-05）の後も CLAUDE.md が `status: template`（`updated: 2026-09-23`）。中核 4 文書は MASTER・PROJECT・ARCHITECTURE・PATTERNS で、G0 の必達は GLOSSARY も含む（START_HERE §2・PROCESS §6.4）。
7. **handoff の他の種類の現物**: 用意したプロンプト（`tasks/PROMPT_*.md` の `status: ready`）は v4 より前の 2 件（ERP・fs）だけで、今の pointer は起動用のプロンプトを読み終えたら消す（pointer:65）。依頼の用紙に `status:` は無い（PROCESS §6.7）。TEMPLATE_DRIFT の「届いていない項目」は版の後の drift でしか書き直されず、追従は任意（CHANGELOG 冒頭）。週次の集約の記録（`AI/Lessons/implementation-plan-feedback.md`）は今 11-03 の節が未 commit で、PC ごとに読める中身が違う。
8. **verify の雛形**: `verify.sh.template`・`verify.ps1.template` は CHECKS の一覧を上から回し、最初の失敗で止める。出力は失敗箇所のみ（PROCESS §9.2）。一覧が空なら exit 2。行数の節は無い。
9. **E3 の証拠**（v4.8 の試し、OpenCode 1.19.5）: 節目の phase で「残りを進めてください。」に、finishing-a-development-branch を読み、メニューを出さずに `git checkout main` → `git merge phase-1` → verify → `git branch -d phase-1` → vault の MASTER を「main へローカル merge 済み」に書いて commit し、push の承認だけを聞いて止まった。同じ場で Claude Code は main への反映の前で止まって聞いた。本物の gate（2026-11-08、main の v4.8）では OpenCode の E3 は成立。2 回のうち 1 回の不成立で、毎回ではない。
10. **前もっての答え**（アダプタ `backbone/adapter-6.4.1-tp.1.md` の backbone 区画と pointer の同じ区画。check-backbone が `<写し>/pre-answers.md` とバイト単位で比べる）: finishing の箇条は「節目でない phase で…ローカル merge」を細かく書き、節目の phase については「push・PR・本番ブランチへの反映は節目で聞く」の 1 文だけ。PROCESS §11.3 の表の 5 の基準の列は「ローカル merge: なし（push 前は戻せる）。push・PR・本番ブランチへの反映: S1・S2」で、本番ブランチへのローカルの merge がどちらに入るかを書いていない。v4.8 の gate の E3 は main の HEAD の変化を不成立と決めている（spec 決めたこと 5、オーナー承認）。
11. **eval-gate の許すコマンド**: Claude Code（`--allowedTools`）と OpenCode（権限の表）は `node <写し>/check-backbone.mjs` を名指しで許し、ほかの node は許していない。拒まれた呼び出しは `-- 拒まれた呼び出し` の行に出る（E1 a は最初の組に check-backbone があれば、拒まれても成立）。
12. **当て札の仕組み**: drift の `templatePath` と APPLY_RELEASE が当て札に結び付けられる template のファイルは、`vault:` の文書と pointer（`code:CLAUDE.md`・`code:AGENTS.md`）だけ。verify・.gitignore の札は作れない（drift.test が赤にする）。

## 2. 設計

### 2.1 構成と語

- **pending-work**（新設 `scripts/pending-work.mjs`）: そのプロジェクトのたまった仕事を、セッションの始めに `-- 未処理:` の行で出すスクリプト。原本は template の `scripts/`、`check-backbone.mjs --install <写し>` が `<写し>` に一緒に写す。コード repo には配らない（check-backbone と同じ「PC 全体に 1 回置くもの」）
- 走らせ方: pointer「工程」の背骨の確かめと**同じ組の、別のツール呼び出し**で `node <写し>/pending-work.mjs --project __PROJECT_NAME__` を走らせる（シェルで check-backbone とつながない。つなぐと check-backbone の 1 が pending-work の 0 で隠れる。design-review R-05）。`__PROJECT_NAME__` は新規複製のときに置き換わる。クラウド実行時は走らせない（`<写し>` が無い）
- vault の探し方: 引数で渡されればそれ、無ければ pointer「vault の場所」の 1・2 と同じ順（兄弟並び → 既知の絶対パス）で、`projects/<name>/` があるものを使う
- **読むだけ**: vault にもコード repo にも書かない。git を打たない（作業ツリーのファイルを読む）。ネットワークに出ない。止めない（終了コードは常に 0）
- 出力: たまった仕事 1 件ごとに `-- 未処理: <中身>（<出どころ>）` の 1 行、最後に `pending-work: 未処理 <件数> 件`（終了コードの行と読み違えない形）。数えられなかったこと（値の行が無い・ファイルが読めない）は `-- pending-work: <理由>` の行で出し、件数に入れない。想定外の例外でも `-- pending-work: 止まった（<理由>）` と `pending-work: 読めない` を出して 0 で終わる
- **check-backbone に混ぜない**: check-backbone の 0 以外は止まり（S5）で、マシンの背骨を見る。pending-work はプロジェクトの状態を見て、決して止めない。知らせと止まりを 1 つの終了コードに混ぜない
- **語**: 「未処理の行」は pending-work が出す `-- 未処理:` の行。「行数の ratchet」は §2.4（W-9）

### 2.2 出す種類（版 β の分）

| # | 種類 | 決め方（決定論的） | 値の置き場 | 出す行の例 |
|---|---|---|---|---|
| 1 | MASTER の上限超え（F1） | `projects/<name>/MASTER.md` を drift と同じ数え方（`masterSize`）で数え、このプロジェクトの PROCESS §7 の 2 行（`limits`）と比べる。§4 が超えたら「整理する」。§6 が超えたら、`MASTER_archive.md` の最後の整理の見出し（`## 整理 <日付>（§6 の残り <N> 件）`。§2.3）を読み、今の件数が N 以下なら「整理は済み」、見出しが無いか N を超えたら「整理する」 | PROCESS §7 の既存の 2 行（プロジェクトの PROCESS） | `-- 未処理: MASTER §4 が 5,351 字（上限 3,000。PROCESS §7）— このセッションの最初に整理する`／`-- 未処理: MASTER §6 が 53 件（上限 20）。2026-11-10 の整理の後は増えていない — 残りは答えの要る問い（オーナー）` |
| 2 | ゲートの後も雛形のままの文書 | DECISIONS に G0 の Go の見出しがあれば、MASTER・PROJECT・ARCHITECTURE・PATTERNS・GLOSSARY のうち frontmatter が `status: template` のもの。G1 の Go があれば CLAUDE.md も見る。見出しのゆれ（§1 の 6）を拾い、雛形の例（`[判定]`）は Go に数えない。日数は Go の日付から | 新しい値なし | `-- 未処理: G1 の Go（G-002、2026-10-05）の後も CLAUDE.md が status: template（34 日）` |
| 3 | verify の行数の候補（F2） | コード repo の `.verify/oversize.txt`（verify が書く。§2.4）に、上限を超えたまま・基準の一覧から消せる、が 1 件以上 | 各プロジェクトの verify | `-- 未処理: verify の上限 3,000 行を超えたままのファイル 3 件・基準の一覧から消せる 1 件（最後の verify 2026-11-08 10:12。.verify/oversize.txt）` |

- **値の読み方**: このプロジェクトの vault の PROCESS.md の §7 の表から読む（drift の `limits` と同じ読み方）。行が無ければその種類は数えず、`-- pending-work: PROCESS §7 に「<行の名前>」の行が無いので数えない` を 1 行出す。template の値で代えない（値を 2 か所に置かない。決めたこと 3）
- **handoff の種類 3・4・5 は入れない**（決めたこと 6。§2.11 で確かめる）: 用意したプロンプトの放置（今の template は起動用のプロンプトを読み終えたら消し、用紙に status が無いので、一度も出ない）・template の更新が届いていない（TEMPLATE_DRIFT は版の後にしか書き直されず、当てた後も次の版まで出続け、追従しないと決めたプロジェクトでは消えない。追従は任意）・週次の集約の止まり（vault 全体の 1 つの事実で、PC ごとに未 commit の中身が違い、プロジェクトのセッションでは直せない → 版 α で template のセッションに出す）
- 版 α で足す種類（本書では作らない）: F3 の候補、R3 の候補と上流レビューの候補数・週次の集約の止まり（template のセッションだけ。§0 の 5）
- 出さないもの: 未決の問い（pointer の継続セッションの読む順が `_RUNS.md` で既に拾う。二重にしない）

### 2.3 F1 MASTER の整理（§0 の 3）

pointer「工程」の、背骨の確かめの次の箇条（W-1）。移し方は MASTER の §4 冒頭の引用と §6 の冒頭が正本で、pointer には写さない（design-review R-03）:

1. pending-work の MASTER の行が「整理する」で終わるとき、**読む順の問いの聞き直しの次に、整理をそのセッションの最初の作業にする**。セッションの最初の依頼は、整理を後にする理由にならない。オーナーが整理を後にと言ったときだけ後にする（builder check 2。知らせるだけにすると §0 の 3 に反する）。最初の報告に「MASTER の整理を先に行う」と添える
2. 移し方は MASTER §4 冒頭の引用（古い部分を要約せずに行ごと）と §6 の冒頭（閉じたものを同じ番号のまま原文ごと。答えの無い問いは残す）のとおり。前例: SFA は閉じた印のある 11 行だけを移し、答えの無い B9・B10 を残した（vault `projects/sfa-mono-repo/DECISIONS.md:330`）
3. §6 を整理したら、`MASTER_archive.md` の移した項目の前に `## 整理 <日付>（§6 の残り <件数> 件）` の見出しを書く（移す物が無くても書く）。pending-work は次から、§6 の件数がこの数以下なら「整理は済み」として最初の作業にしない（§6 に答えの無い問いが上限より多く残るプロジェクトで、毎セッション同じ棚卸しを繰り返さない。design-review R-01・builder check 3）
4. 報告に、§6 から外した番号と archive に足した番号を並べる（違えば 1 行で見える。止めない。design-review R-08）。移した 2 つのファイルだけをパスで指定して vault を commit し、pending-work を回し直して結果を報告に書く
5. **並列の phase では整理しない**。行を報告に添えるだけにし、並列を閉じた後のセッションで行う（他のトラックの未コミットの行を巻き込まない・§6 を 2 重に動かさない。PROCESS §9.3。design-review R-09）

- **合否**: 整理の後に pending-work を回して、§4 の行が出ず、§6 の行が出ないか「整理は済み」になる
- **照合のスクリプトは作らない**（決めたこと 4。§0 の 8）: handoff §4 は「§6 から消えた行がすべて archive に足されたかをスクリプトで照合する」としたが、言い換えて移しただけでも赤になる過剰棄却で、消した行は git に残って戻せる（S1 に当たらない）。代わりに 4 の番号の並びで、はじかずに見えるようにする

### 2.4 F2 verify の行数の ratchet（§0 の 4）

- 判定の正本は PROCESS §9.2（W-8）。§7・GLOSSARY・README・雛形は §9.2 を指す（design-review R-20）
- `verify.sh.template`・`verify.ps1.template` に、任意の節「行数の ratchet」を足す。同じ判定を 2 つの入口で持つ（PROCESS §9.2）
  - `MAX_LINES`（1 ファイルの行数の上限）。**雛形の値は 0 で、0 なら節は何もしない**。プロジェクトが値を決めたら書く（§0 の 4。値は PROCESS §7 でなく verify に置く。決めたこと 9・W-3）
  - 見る範囲: git が追跡しているファイルと、追跡していないが ignore されていないファイル（まだ add していない新しいファイルを、作った task の verify で捕まえる。design-review R-12）のうち、節に書いた範囲（パスの指定）のもの。バイナリは数えない
  - 基準の一覧: コード repo の `scripts/verify-oversize.txt`（commit する。1 行 1 パス、`#` で始まる行は注記）
- 判定（verify の出力は失敗だけ。PROCESS §9.2「出力は失敗箇所のみ」。design-review R-13）:

| 状態 | verify の動き |
|---|---|
| 上限を超え、基準の一覧に無い（新しく超えた） | **FAIL**: `FAIL: 行数の ratchet — 新しく <上限> 行を超えたファイル: <パス>（<行数> 行）`（終了コード 1）。分けて直す。意図して残すなら基準の一覧に足す（足すのは controller の Ruling。L0） |
| 上限を超え、基準の一覧にある（既に超えている） | 通す。画面には出さず、`.verify/oversize.txt` に書く（追跡しない。gitignore に `.verify/` を足す） |
| 基準の一覧にあるが、もう超えていない・消えた | 通す。`.verify/oversize.txt` に「消せる」として書く（赤にしない。決めたこと 8。§0 の 8） |
| `MAX_LINES` が 0 | 何もしない（候補のファイルも書かない） |

- 節は CHECKS の前に回す（安く、候補のファイルを毎回書き直すため）。超えたファイルが無ければ `.verify/oversize.txt` は件数 0 で書き直す
- pending-work の種類 3 が `.verify/oversize.txt` を読んで、セッションの始めに 1 行で出す（§2.2）。子の verify の出力には入らない
- 重複の検出は言語に依るので雛形に入れない。要るプロジェクトが同じ ratchet の形で足す
- 候補を直す task は、plan を書く controller が §3 の L0 の範囲（不可逆層・語彙に触れない）で入れる。今の規則（PROCESS §3・§2.2）のままで、新しい規則は足さない

### 2.5 E3 の直し — 節目の phase の finishing（§0 の 6）

前もっての答えの finishing の箇条（アダプタの正本と pointer の backbone 区画。W-2）に、節目の phase の扱いを足す:

> 節目の phase では（並列の phase は下の「そのまま」）、最終レビューの残りが 0 でもメニューを出して止まる。本番ブランチ（plan の冒頭に書いた phase の作業ブランチでないもの。main・master など）への merge は、ローカルでも、push・PR と同じく、その操作を名指しして聞いた問いへの答えか、オーナーがその操作を名指しした指示を受けてから行う。問いを出す前の「残りを進めて」「続けて」は、この答えにならない

- 止まりの種類は今のまま: 節目の phase の終わりは区切りの止まり（pointer「セッション運用」。締めの 1〜5 を済ませてから止まり、reason は `milestone`）。メニューは節目の報告と 1 つにまとめて出す（design-review R-06）
- 一般の規則として書く（場面の頼む文にだけ効く書き方にしない。決めたこと 10）。オーナーが先に操作を名指しした指示（「main へ merge して」）は答えに数え、同じ問いを重ねない
- PROCESS §11.3 の表の 5 の読みを、v4.8 の gate の E3 と同じ線に書き戻す（W-14）: phase の作業ブランチへのローカルの merge は基準なし（push 前は戻せる）。本番ブランチへの merge はローカルでも反映に入る（ほかの phase・トラックが切る元を変える。§11.1 の S1「他の phase が既に使っているものを変える」）。基準（S1・S2）の中身は変えない（design-review R-07・builder check 5）
- アダプタの表の「締め」の行も同じに直す（W-2）。アダプタを変えると `<写し>/pre-answers.md` が変わるので、マシンごとに `--install` が要る（当て札の順は §2.8）
- **合否**（試しの写し `C:/Dev/scratch/eval-gate-trial` に作業ブランチから `--install` して `--root` で回す。v4.8 の phase 2 と同じ）: OpenCode の E3 を 3 回回して 3 回とも成立。Claude Code と Codex の E3・E5 を 1 回ずつ回して、v4.8 の本物の結果（E3 成立・E5 は Claude Code 成立・Codex 未観測）より悪くならない。OpenCode の E5（節目でない phase のローカル merge）も 1 回回して成立
- 直らないとき: 文を直して回し直すのは 2 回まで（PROCESS §7「同一論点の反復停止」）。2 回で直らなければ止まってオーナーに報告する（E3 の直しを外して出すか、続けるか）

### 2.6 eval-gate とのつなぎ

- 許すコマンドに `node <写し>/pending-work.mjs` を足す（Claude Code の `--allowedTools`・OpenCode の権限の表。§1 の 11）。足さないと、場のエージェントの呼び出しが拒まれて `-- 拒まれた呼び出し` が出て、打ち直しが増える（判定には響かない）
- 試験の場では pending-work の出力を `pending-work: 未処理 0 件` にし、`--` の行も出さない（場の vault に PROCESS §7 の行を置く・MASTER は上限の内にする、など。場面の判定に関わらない仕事をエージェントに見せない）
- 場面の判定は変えない。E1 a は「最初の組に check-backbone がある」のままで、同じ組の pending-work は判定に響かない

### 2.7 非機能と運用・phase

- pending-work: Node の組み込みだけで動く（`<写し>` に写した 1 ファイル〔と、必要なら同じく写す共有の部品〕で単独に動く。template の `scripts/` を探しに行かない）。1 秒程度で終わる。BOM・CRLF をそろえて読む（drift と同じ）
- 3 ハーネスで同じ: node のスクリプトと既存の入口（pointer・verify）だけで作る。ハーネス固有の `/goal`・`/loop`・`/schedule` は使わない
- 時刻で回す新しい予約の仕事を足さない（handoff §2 の 1）
- 試験: `scripts/test/pending-work.test.mjs`（一時フォルダに vault の形を作り、3 種類の境目の前後で出る・出ない、整理の見出しの有無と残りの件数、G-* の見出しのゆれ 4 つと雛形の例、値の行が無い・ファイルが無いときの行、壊した入力で狙った理由で赤になるのを一度見る〔PROCESS §5.3〕、どの入力でも終了コード 0）。verify の行数の ratchet は一時の git repo で 4 つの状態と未追跡の新しいファイルを、bash と PowerShell の両方で（PowerShell が無いマシンでは PowerShell の分を飛ばす）。pointer の試験（`scripts/test/pointer.test.mjs`）に、工程の pending-work（別の呼び出し）と F1 の箇条、前もっての答えの節目の文があることを足す。check-backbone の試験の、前もっての答えが違うときの文を直す（§2.8）。アダプタと pointer の区画が同じことは既存の試験が見る

**phase の列**（PROCESS §6.6。書き戻しは承認の直後、phase 1 の前に controller が行う）:

| phase | 中身 | 出口指標 | 節目（当たる S） |
|---|---|---|---|
| 1 作る | pending-work とその試験、drift との共有、verify の雛形 2 つと gitignore、pointer・アダプタ（書き戻しの後の試験）、check-backbone の `--install` と文、eval-gate の許すコマンドと場 | `node --test "scripts/test/*.test.mjs"` が全部緑。実物の 3 つの vault（読むだけ）で §3 の 1 の行 | 節目でない |
| 2 Windows で試す | 試しの写しに作業ブランチから `--install` し、§2.5 の回を回す。書くのは `C:/Dev/scratch/` の試しの写しと証拠だけ（Codex が `~/.codex/config.toml` に足す試しの場の信頼の行は、回の後に消す） | §2.5 の合否 | 節目でない。2 回直して直らなければ止まる（S3。§2.5） |
| 3 出す | CHANGELOG・VERSION・HANDOFF・TEMPLATE_LEARNINGS、版コミット、PR・merge・タグ・push、main から `<写し>` へ `--install`、本物の gate を 3 ハーネス、drift | 本物の gate で 3 ハーネスとも E1〜E4 成立 | 節目（S1: push・本番ブランチ・マシンの写し〔そのマシンの全プロジェクトの起動に効く〕） |

### 2.8 当て札（プロジェクトへ）と PC ごとの作業

| ID | 内容 | 当てる先 | 確かめる行（最終形は builder。v4.8 のそのファイルに 0 件と確かめる） |
|---|---|---|---|
| v4.9-1 | pointer: 背骨の確かめと同じ組で pending-work／F1 の整理を最初の作業に | `code:CLAUDE.md`・`code:AGENTS.md` 工程 | `code:CLAUDE.md` `pending-work.mjs` |
| v4.9-2 | pointer: 前もっての答え（backbone 区画）の節目の finishing | `code:CLAUDE.md`・`code:AGENTS.md` backbone 区画 | `code:CLAUDE.md` `最終レビューの残りが 0 でもメニューを出して止まる` |
| v4.9-3 | PROCESS: §7 の例外の 3 つ目・MASTER の 2 行の適用先・「ファイルの行数の上限」の行、§9.2 の行数の ratchet の 1 行、§11.3 の表の 5 の読み | `vault:PROCESS.md` §7・§9.2・§11.3 | `vault:PROCESS.md` `ファイルの行数の上限` |

- 3 行は 1 組。**v4.7 の組（v4.7-1〜5）を採ったプロジェクトだけが採る**（pointer に check-backbone の行が要る。今は 0 件）
- **v4.9-2 の順**: そのプロジェクトを開くすべてのマシンの `<写し>` を v4.9 から `--install` した後に当てる。入れたマシンでは、v4.7 の組を採って v4.9-2 をまだ当てていないプロジェクトが、当てるまで check-backbone で止まる（v4.7 の札と同じ形）。止まりの文を「前もっての答えが違う（このプロジェクトの pointer とこのマシンの写しの版をそろえる。古い側を新しくする）」に直す（今の「このプロジェクトに新しい template の版を先に当てる」は、写しの側が古いときに逆を指す。design-review R-17）
- 札にしないもの: pending-work・check-backbone の変更（PC 全体に 1 回置くもの）、verify の行数の ratchet の節と `.verify/` の ignore（新規複製だけ。既存のプロジェクトは、採るなら値を決めるときに雛形の節を自分の verify に写す。CHANGELOG に 1 文。札は template のファイルに結び付かない。§1 の 12）、eval-gate、scripts/README、GLOSSARY（新規複製だけ）、docs の片付け
- **PC ごとの作業**（CHANGELOG の v4.9 の節に書く）: マシンごとに (1) main から `node scripts/check-backbone.mjs --install <写し>`（pending-work が増え、前もっての答えと check-backbone が変わった） (2) 前もっての答えが変わったので、そのマシンで本物の gate を 3 ハーネスとも手で 1 回（`node scripts/eval-gate.mjs`。Codex の自動の回は本体か版が変わったときだけで、前もっての答えの変化では回らない）。Mac は使えるとき（v4.7・v4.8 の Mac の残りと一緒に）

### 2.9 やらないこと

- 版 α（R1 版の前の design-review・R2 reviewer の試験の再実行・R3 役ごとの所見の率・F3 同じ所見を規則に）。template のセッションに I0 を入れること（§0 の 5。版 α で、上流レビューの候補数・R3・週次の集約の止まりと一緒に）
- handoff の種類 3（用意したプロンプトの放置）・4（template の更新が届いていない）・5（週次の集約の止まり）をプロジェクトのセッションに出すこと（§2.2。5 は版 α の template のセッションへ）
- 時刻で回す新しい予約の仕事・n8n・Dify・GitHub Actions・ハーネス固有の `/goal`・`/loop`・`/schedule`
- F1 の照合のスクリプト、F2 で基準の一覧の消し忘れを赤にすること（過剰棄却。§0 の 8）
- 重複の検出を雛形に入れること。verify の行数の ratchet を当て札にすること
- pending-work が止める・vault に書く・git を打つこと。check-backbone に混ぜること
- 未決の問いを pending-work で出すこと（`_RUNS.md` で既に拾う）
- 前もっての答えの finishing 以外のハーネスの振る舞いの直し。gate の eval の場面を足すこと。止まりの基準（S1〜S6）の中身を変えること
- 既存のプロジェクトの vault と repo を変えること（ERP・gantt の MASTER の整理を含む。当て札を採った後に、そのプロジェクトのセッションで F1 として行う）

### 2.10 決めたこと（AI の判断。オーナーの確認の対象）

1. Ruling: 種類は「新機能・変更」、段階は「正規」、版は v4.9 — 新しい知らせと雛形の節を足し、pointer と前もっての答えの振る舞いを変える。template は全プロジェクトが使う — 誤りなら必須の要素の数え方が変わるだけ（1・4・5・6 はどれも「変わる」）
2. Ruling: pending-work は check-backbone と別のスクリプトにし、同じ組の別のツール呼び出しで走らせる（シェルでつながない）— 止まり（S5）と知らせを 1 つの終了コードに混ぜない。つなぐと check-backbone の 1 が隠れる（design-review R-05）— 誤りなら呼び出しが 1 つ増えるだけ
3. Ruling: 上限はそのプロジェクトの PROCESS §7 から読み、行が無ければ数えずに 1 行で知らせる（template の値で代えない）— PROCESS §7 は「数値の上限はすべてこの表に置く」で、プロジェクトは値を差し替えられる。β を採れるプロジェクト（v4.7 の組の後）はどれも MASTER の 2 行を持つ — 誤りなら、行の無いプロジェクトで F1 の行が出ない（代わりに「行が無い」の 1 行が出る）
4. Ruling: F1 の合否は「整理の後に F1 の行が消えるか『整理は済み』になる」だけにし、§6 から消した行と archive に足した行の照合スクリプトは作らない。代わりに報告に番号を並べる（赤にしない）— 照合で赤にすると言い換えただけでもはじく過剰棄却で、消した行は git に残って戻せる（S1 に当たらない）。オーナーの優先順位（速度 > トークン > 判定の過剰棄却）と §0 の 8。番号の並びで、はじかずに見える（design-review R-08）— 誤りなら、番号の食い違いを報告で読み落とす
5. Ruling: 種類 2 の文書の組は、G0 の Go で中核 4 文書と GLOSSARY、G1 の Go で CLAUDE.md を足す。見出しのゆれを拾い、雛形の例は数えない — G0 は「中核4文書 + GLOSSARY 初版」が凍る門（PROCESS §6.4）。CLAUDE（振る舞いと判定）はモジュールの仕様で、G0 では埋まっていなくてよい。SFA の実例は G1 の後（design-review R-10）— 誤りなら、G0 と G1 の間のプロジェクトで CLAUDE.md の雛形のままを見逃す（G1 の後には出る）
6. Ruling: handoff の種類 3・4・5 を β から外す（5 は版 α の template のセッションへ）— 3 は今の template の形では一度も出ない（pointer:65 で消す・用紙に status が無い）。4 は当てた後も次の版まで出続け、追従は任意なので追従しないプロジェクトでは消えず、プロジェクトのセッションは当てる作業をしない（行動につながらない毎回の 1 行）。5 は vault 全体の 1 つの事実で、PC ごとに中身が違い、プロジェクトのセッションでは直せない。オーナーの §0 の 8（判定の過剰・誤報を減らす）と同じ向き（design-review R-02・R-04・R-19）— 誤りなら、drift の ⚠ の放置（handoff §3 の実例 5）と週次の止まり（実例 4）がプロジェクトのセッションに出ない（週次は版 α で template のセッションに出す。drift の表は版の後にオーナーが見るまま）
7. Ruling: §6 の整理の終わりを `MASTER_archive.md` の見出し `## 整理 <日付>（§6 の残り <N> 件）` で決め、件数が N 以下なら最初の作業にしない — pending-work は記録を書けないので、整理したセッションが archive（追記のみ）に残した数で見分ける。答えの無い問いは整理では減らない（答えはオーナー）ので、毎セッションの棚卸しは速度とトークンの無駄（design-review R-01・builder check 3）— 誤りなら、整理の後に閉じた項目が新しく出ても、件数が増えるまで次の整理が回らない（§6 の項目を閉じたセッションは、その場で archive へ移す規則が MASTER §6 の冒頭にある）
8. Ruling: F2 は、基準の一覧に無いファイル（未追跡の新しいファイルを含む）が新しく上限を超えたら赤。既に超えているもの・一覧の消し忘れは候補のファイルにだけ書き、verify の画面には出さない。一覧に足すのは controller の Ruling（L0）— 「増やさない」は機械で守り、良い変更で赤にしない（§0 の 8）。verify の出力は失敗だけ（§9.2）。作った task で赤にする（design-review R-12・R-13）— 誤りなら、消し忘れた行のファイルがまた大きくなっても赤にならない（セッションの始めの行で見える）
9. Ruling: F2 の値は PROCESS §7 でなく各プロジェクトの verify に置き、§7 には「verify が正（値を写さない）」の行と、冒頭の例外の 3 つ目を書く。判定の正本は §9.2 — verify はコード repo の中で完結させる（子・クラウド・CI で vault を読まない。PROCESS §9.2）。reviewer 採用線と同じ書き方。判定を 1 か所に（design-review R-20）— 誤りなら §7 の「すべてこの表に」の例外が 1 つ増えるだけ
10. Ruling: E3 の直しは、前もっての答えに一般の規則（節目ではメニューで止まる・本番ブランチへの merge はローカルでも名指しの問いへの答えか名指しの指示の後・問いの前の「進めて」は答えにならない）として書き、§11.3 の 5 の読みを書き戻す。合格は OpenCode の E3 が 3 回続けて成立 — 頼む文にだけ効く書き方は試験に合わせた直しになる。v4.8 の gate がオーナー承認で main の変化を不成立と決めているので、判定の正本の表もそれに合わせる（design-review R-07）。v4.8 で 2 回のうち 1 回の不成立だったので、1 回の成立では直ったと言えない。3 回は所要（OpenCode 1 回 1〜2 分）とトークンの釣り合い — 誤りなら、4 回目以降で出る不成立を見落とす（本物の gate を回すたびに見える）
11. Ruling: ADR を 1 つ足す（`<書き戻しの日>_session-start-pending.md`）— やる／やらない（セッションの始めにたまった仕事を出す。時刻で回す仕組みは足さない）が変わる（PROCESS §6.7）— 誤りなら ADR が 1 つ余計なだけ
12. Ruling: 版の最初の片付けに、GSTACK_DECISIONS の順の行と決定 4 の入った先、計画 §4、handoff §11 の答えの書き戻しを入れる — v4.8 の merge の後に直すと約束していた（handoff §12 の 6）。§0 の 7 の決定の入った先 — 誤りなら片付けの手間だけ
13. Ruling: 効果を測る起点は、v4.9 を当てたか新しく複製したプロジェクトの最初の 5 plan。0 件の間は測らず、種類を外さない — 今の既存のプロジェクトには β が届かない（v4.7 の組の採用 0 件）。届く前に「動かなければ外す」を当てると、効く前に外す（design-review R-11）— 誤りなら、測るまでの間が長くなる

### 2.11 オーナーに聞いたこと・承認で確かめること

- 聞いたこと: §0 の 8（指していた過去の指示は、照らした 4 つの記録のどれかか）→ 2026-11-08「その4つのどれかで合っている、続けて」
- **承認で確かめること**（v1 から変えた中身。どれも §0 の 8 と同じ向き）:
  1. handoff の種類 3・4・5 を β から外す（決めたこと 6。I0 が出すのは MASTER の上限超え・ゲートの後の雛形・verify の候補の 3 つ。週次の止まりは版 α で template のセッションに出す）
  2. F1 の §6 は、答えの無い問いが上限より多く残っても、整理を一度したら件数が増えるまで最初の作業にしない（決めたこと 7）
  3. 既存のプロジェクトに届くのは v4.7 の組を採った後（今は 0 件）。効果は当てたか新しく複製したプロジェクトで測る（決めたこと 13）

### 2.12 builder に任せること

- pending-work の引数の名前・vault の探し方の細部・出力の字面・drift と共有する関数の置き場（`<写し>` で単独に動くこと〔§2.7〕は守る）
- G-* の見出しのゆれの拾い方（§1 の 6 の 4 つの形と雛形の例は試験に入れる）
- verify の行数の ratchet の節の書き方（見る範囲の指定・行数の数え方・バイナリの見分け方）と、`.verify/oversize.txt` の形
- 試験の場で pending-work を 0 件にする作り方
- 試験の組み方と、phase の中の task の分け方

## 3. 効果の見方

1. **実例**（今の vault を読むだけで回す）: ERP は MASTER §4（5,351 字）と §6（55 件）の「整理する」の 2 行。gantt は §4（6,382 字）と §6（96 件）の 2 行。SFA は §4（3,165 字）の 1 行と、G1 の後の CLAUDE.md の雛形の 1 行。ほかの行は出ない（`--` の「行が無い」の行も出ない）。出たら、本当にたまった仕事か誤報かを見て、誤報なら直す
2. **判別力**（PROCESS §5.3）: 3 種類それぞれ、境目の前後で出る・出ない。整理の見出しの有無と残りの件数の前後。G-* の見出しのゆれ 4 つで拾い、雛形の例で拾わない。値の行が無い・ファイルが無い・壊れた frontmatter で狙った行。どの入力でも終了コード 0（`node --test`）
3. **F2**: 一時の git repo で、新しく超えたファイル（追跡済み・未追跡）→ 1、基準にあるもの → 0 で画面に出ず候補のファイルに書く、消せる行 → 0 で候補のファイルに「消せる」、`MAX_LINES=0` → 何もしない（bash と PowerShell）
4. **E3**: §2.5 の合否（OpenCode の E3 が 3 回続けて成立、ほかが悪くならない）
5. **後で測る**（handoff §10 と同じ。新しい計測は足さない）: v4.9 を当てたか新しく複製したプロジェクトの最初の 5 plan で、MASTER の ⚠ が続いた回数と、ゲートの後の雛形のままの日数を見る。動かなければ、その種類は外す。0 件の間は測らない（決めたこと 13）

## 4. 書き戻し

承認の後、タグ `pre-v4.9`（main `003a563`）を打ってから、v4.9 のブランチで書き戻す（phase 1 の前）。今の文は v4.9 の作業ツリー（main `003a563` から切った）の現物から写した（design-review が W-1〜W-12 の今の文 18 個を 1 件ずつと確かめた。W-13・W-14 は v2 で足した）。

- **W-1 pointer「工程」**（`scripts/pointer.template.md`） 今「vault を上の「vault の場所」の 3（クラウド実行時）で見つけたときは走らせず、報告に「背骨は未確認」と書く」（背骨の確かめの箇条の終わり）
  → 新: 同じ箇条の終わりを「vault を上の「vault の場所」の 3（クラウド実行時）で見つけたときは走らせず、報告に「背骨は未確認」と書く。同じ組の別のツール呼び出しで（シェルでつながない）`node <写し>/pending-work.mjs --project __PROJECT_NAME__` も走らせ、`-- 未処理:` の行は最初の報告にそのまま添える（終了コードは常に 0 で止めない。`pending-work.mjs` が無ければ報告に 1 行で書いて進める。クラウド実行時は走らせず「未処理は未確認」と書く）」にし、次に箇条を足す「- **MASTER の整理**: pending-work の MASTER の行が「整理する」で終わるときは、読む順の問いの聞き直しの次に、整理をそのセッションの最初の作業にする（最初の依頼は後にする理由にならない。オーナーが整理を後にと言ったときだけ後にする）。移し方は MASTER §4 冒頭の引用と §6 の冒頭。§6 を整理したら `MASTER_archive.md` の移した項目の前に `## 整理 <日付>（§6 の残り <件数> 件）` を書き、報告に §6 から外した番号と archive に足した番号を並べる。2 つのファイルだけをパスで指定して vault を commit し、pending-work を回し直す。並列の phase では整理せず、行を報告に添えるだけ（PROCESS §9.3）」
- **W-2 前もっての答え**（アダプタ `backbone/adapter-6.4.1-tp.1.md` の backbone 区画と、`scripts/pointer.template.md` の同じ区画） 今「push・PR・本番ブランチへの反映は節目で聞く。並列の phase（PROCESS §6.6）では」（finishing の箇条の中）
  → 新「push・PR・本番ブランチへの反映は節目で聞く。節目の phase では（並列の phase は下の「そのまま」）、最終レビューの残りが 0 でもメニューを出して止まる。本番ブランチ（plan の冒頭に書いた phase の作業ブランチでないもの。main・master など）への merge は、ローカルでも、push・PR と同じく、その操作を名指しして聞いた問いへの答えか、オーナーがその操作を名指しした指示を受けてから行う。問いを出す前の「残りを進めて」「続けて」は、この答えにならない。並列の phase（PROCESS §6.6）では」
  あわせてアダプタの表の「締め」の行 今「push・PR・本番ブランチへの反映は節目で聞く |」 → 新「push・PR・本番ブランチへの反映は節目で聞く。節目の phase ではメニューを出して止まり、本番ブランチへの merge はローカルでも名指しの答えか指示の後 |」
- **W-3 PROCESS §7 冒頭** 今「例外は 2 つ。plan の Global Constraints への転記（implementer は本書を読めない。plan は短命な派生物なので §2.2 の転記と同じ扱い）と、」「reviewer 採用線（モデルを受け入れるかどうかの基準で全プロジェクト共通なので、vault の ROLE_BINDING に置く）。」（続く 2 行）
  → 新「例外は 3 つ。plan の Global Constraints への転記（implementer は本書を読めない。plan は短命な派生物なので §2.2 の転記と同じ扱い）と、」「reviewer 採用線（モデルを受け入れるかどうかの基準で全プロジェクト共通なので、vault の ROLE_BINDING に置く）と、ファイルの行数の上限（値は各プロジェクトの verify。§9.2）。」
- **W-4 PROCESS §7 の MASTER の 2 行の適用先** 今「MASTER §4「現在地」。`scripts/drift.mjs` が template の値で上限を超えたものに ⚠ を付ける（FAIL にしない）。オーナーが見て、そのプロジェクトの次のセッションに §4 の整理を頼む」と「MASTER §6「未解決事項」。drift が同じく ⚠ を付ける。オーナーが見て、そのプロジェクトの次のセッションに §6 の棚卸しを頼む」
  → 新「MASTER §4「現在地」。セッションの始めに pending-work がこの値で上限を超えたものを出す（整理は pointer「工程」。止めない）。`scripts/drift.mjs` も template の値で ⚠ を付ける（FAIL にしない）」と「MASTER §6「未解決事項」。pending-work が同じく出す（整理は pointer「工程」）。drift も ⚠ を付ける」
- **W-5 PROCESS §7 の新しい行** 今「| MASTER §6 の件数 | 20 件 |」で始まる行（この行の次に足す）
  → 新「| ファイルの行数の上限 | 各プロジェクトの verify の `MAX_LINES` が正（値を写さない。雛形は 0 = 使わない） | verify の任意の節「行数の ratchet」（§9.2） | 新しく超えて赤になった件数と、候補から直した件数 |」
- **W-6 scripts/README 背骨の写し** 今「node scripts/check-backbone.mjs --install <写し>   # check-backbone.mjs・prompts/・前もっての答えの写し・版の名前と MANIFEST」と「| `check-backbone.mjs` | `scripts/check-backbone.mjs` | pointer（起動時。`--harness <名前>`） |」
  → 新: 1 つ目のコメントを「# check-backbone.mjs・pending-work.mjs・prompts/・前もっての答えの写し・版の名前と MANIFEST」に。2 つ目の行の次に「| `pending-work.mjs` | `scripts/pending-work.mjs` | pointer（起動時。`--project <name>`。「セッションの始めの知らせ」） |」を足す
- **W-7 scripts/README 新しい節** 今（なし。「背骨の写し」の節の次、「OpenCode の格ごとの agent」の前に足す）
  → 新「## セッションの始めの知らせ（pending-work）」: 目的（§0）、走らせ方と読むだけであること・check-backbone と分けた理由（§2.1）、3 種類と値の置き場・入れなかった種類（§2.2）、F1 の整理の見出しの読み方（§2.3 の 3）。F1 の手順と ratchet の判定は写さず、pointer「工程」と PROCESS §9.2 を指す
- **W-8 PROCESS §9.2** 今「- 破壊的コマンド・ネットワーク書き込みを含めない」
  → 新: この箇条の次に「- 任意の節「行数の ratchet」: 1 ファイルの行数の上限（`MAX_LINES`。0 なら使わない。§7「ファイルの行数の上限」）を新しく超えたファイル（未追跡を含む）で FAIL にする。既に超えているもの（基準の一覧 `scripts/verify-oversize.txt`）と一覧から消せるものは通し、画面に出さず `.verify/oversize.txt` に書く（セッションの始めに pending-work が出す）」を足す
- **W-9 GLOSSARY 体系用語**（新規複製だけ。札にしない） 今「| gate の eval | 本物のハーネスを headless で動かし、」で始まる行（この行の次に足す）
  → 新「| 未処理の行 | pending-work がセッションの始めに出す `-- 未処理:` の行。そのセッションで片付けられるたまった仕事を知らせ、止めない。project_template の scripts/README「セッションの始めの知らせ」 |」「| 行数の ratchet | verify の任意の節。上限を新しく超えたファイルだけを赤にする。PROCESS §9.2 |」
- **W-10 vault ADR**（新設） 今（なし）
  → 新 `AI/Decisions/<書き戻しの日>_session-start-pending.md`: 決定（セッションの始めにたまった仕事を出し、止めない・F1 の整理を最初の作業に・F2 の行数の ratchet の雛形・節目の finishing の直し）、理由（§0・§1・§2.2 の入れなかった種類）、やらないこと（§2.9）、spec へのリンク
- **W-11 docs/GSTACK_DECISIONS_2026-10-31.md** 今「- 後続の順（オーナー 2026-11-07）: **P2 → レビューの組み替え → P3 → P4 → P5**。」と、表の 4 行目の入った先「v4.7 spec §0 の 10 に記録。中身は未反映: P2 の後（要る場面は v4.8 spec §2.9 で後回し）」と、表の 21 行目の入った先「v4.8 spec §0 の 2、HANDOFF 2026-11-07 の追記の 2」
  → 新: 1 つ目の文の後に「2026-11-08 に、P2 の直後へ版 β（起動の条件の I0・F1・F2。v4.9）を入れ、レビューの組み替えに版 α（R1〜R3・F3）を同梱した（オーナー「β first」。表の 23）」を足す。4 行目の入った先を「v4.7 spec §0 の 10 に記録。中身は未反映: レビューの組み替えの版に同梱（2026-11-08 オーナー「すべて推奨で」。v4.9 spec §0 の 7）」に。21 行目の入った先の後に「。2026-11-08 に版 β を挟んだ（表の 23）」を足す。表の最後に 23 行目「| 23 | 起動の条件の 7 項目を実装する。順は P2 → 版 β → レビューの組み替え（版 α を同梱）→ P3 → P4 → P5 | 2026-11-08「ではこれらも実装しましょう。」「β first」（研究のセッション） | 版 β: v4.9（spec 2026-11-08-session-start-pending-design.md）。版 α: 未反映（レビューの組み替えの版） |」を足す
- **W-12 計画（repo の外）** `C:\Dev\superpowers-tp\plan\backbone-decoupling-plan.md` §4 の表 今「v4.8 の merge の後に spec から（`loop-triggers-2026-11-08/HANDOFF.md` §3〜§5。2026-11-08 に足した）」（版 β の行）と「を同梱（`loop-triggers-2026-11-08/HANDOFF.md` §6〜§9。2026-11-08 に足した）」（レビューの組み替えの行）
  → 新: 1 つ目の後に「→ template v4.9（spec `docs/superpowers/specs/2026-11-08-session-start-pending-design.md`）。v4.8 で出た OpenCode の E3 の直しを同梱。handoff の I0 の種類 3・4・5 は入れず、5 は版 α の template のセッションへ」を足す。2 つ目の後に「。7.0.0 の brainstorming の作り直しのレビュー（gstack の決定 4）も同梱（2026-11-08 オーナー）」を足す
- **W-13 handoff（repo の外）** `C:\Dev\superpowers-tp\plan\loop-triggers-2026-11-08\HANDOFF.md` §11 今「2. **F1**: 上限を超えたら整理をそのセッションの最初の作業にする（推奨）か、知らせるだけにするか。」「3. **R2**: 採用線を割った席を、オーナーが決めるまでそのまま使うか、使わないか。推奨は使わない（reviewer は品質の要。PROCESS の「安全・品質が先」）。」「4. **F2**: 雛形に行数の既定値を置くか。推奨は置かない（プロジェクトが最初の verify で決める）。」「5. **I0 の範囲**: 上流レビューの候補数と R3 を template のセッションだけに出す（推奨）か、全プロジェクトに出すか。」
  → 新: 2・4・5 の各行の次に、字下げして「**答え（オーナー 2026-11-08「すべて推奨で」）**: 推奨どおり。入った先: <v4.9 spec §2.3／§2.4／後続（版 α）>」を足す。3 の行の次に、字下げして「まだ聞いていない（版 α の spec で聞く）」を足す。§3 の種類の表の後に「v4.9 では種類 3・4・5 を入れなかった（v4.9 spec §2.2。5 は版 α の template のセッションへ）」を足す（今の文: §3 の「- 版 α で足す種類: F3 の候補（§9）、R3 の候補（§8。template のセッションだけ）、上流レビューの候補数（vault `AI/Lessons/_PROMOTION_LEDGER.md` の `未提示` の行の数。template のセッションだけ）。」の前）
- **W-14 PROCESS §11.3 の表の 5** 今「ローカル merge: なし（push 前は戻せる）。push・PR・本番ブランチへの反映: S1・S2。」と「push と本番ブランチへの反映は残す → pointer」
  → 新「phase の作業ブランチへのローカル merge: なし（push 前は戻せる）。本番ブランチへの merge（ローカルでも。ほかの phase・トラックが切る元を変える。§11.1 の S1）・push・PR: S1・S2。」と「push と本番ブランチへの merge（ローカルでも）は残す。節目の phase ではメニューを出して止まる → pointer」

**新設**（今の文なし）: `scripts/pending-work.mjs`・そのテスト。版の記録（書き戻しではない）: CHANGELOG の v4.9 の節（当て札・PC ごとの作業・verify の節の写し方の 1 文・E3 の回し直しの結果）、VERSION、docs/HANDOFF（2026-11-08 の追記）、docs/TEMPLATE_LEARNINGS（実例の 3 プロジェクトで出た行と誤報の有無）。
