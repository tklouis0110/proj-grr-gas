---
title: v4.7 背骨の切り離し — superpowers の版に縛られない契約・アダプタ・エンジンと、プラグインの更新方針（P1）
created: 2026-11-03
status: 承認済み（2026-11-03。v2 = v1 に builder check〔問い 5 件 → 決めたこと 12〜16〕と design-review〔docs/DESIGN_REVIEW_2026-11-03_v4.7-spec.md、R-01〜R-15〕を入れた版。オーナー 2026-11-03「1.spec2の概要を--今まで話してきた内容という理解でよいか 2.Macは現在使えないため少なくても今夜、これらの実装が終わった後でいいのでは？ 3.承認が終われば実装せよ、使用する予定があるため早急に」→ 1 に「その理解でよい〔足したのは決めたこと 1〜16 の AI の判断だけ〕」と答え、承認と読んだ。§2.10 の問い 1 は Mac の T4 の直前）
種類: 変更・統合
プロジェクトの段階: 正規
用紙: なし
scope: project_template — 新設 `backbone/`（アダプタ・template が持つプロンプト・MANIFEST・build・local）と `scripts/check-backbone.mjs`・そのテスト、PROCESS（§6.6・§6.7・§8.3）、scripts/pointer.template.md、DECISIONS STD-K、scripts/README、GLOSSARY、START_HERE・README の参照、archive（7.0.0 の tar と SHA256SUMS）、CHANGELOG・VERSION・docs/TEMPLATE_LEARNINGS・docs/HANDOFF。両マシン（Windows の PC と Mac）の 3 ハーネスの設定と `<写し>` には、実装の後にマシンごとに入れる（T4）。vault の ADR `AI/Decisions/2026-07-29_plugin-ops.md` は T5 で Supersedes で改める。各プロジェクトの vault と repo は本書では変えない
basis: 計画 `C:\Dev\superpowers-tp\plan\backbone-decoupling-plan.md`（v2.3。§0 の 1〜15 はオーナー承認済み）、T0a-2 の design-review `C:\Dev\superpowers-tp\plan\design-review-T0a2-2026-11-03.md`（R-01〜R-18。計画 v2.3 に入れ済み）、T0a-1 の記録 `C:\Dev\superpowers-tp\T0a-versions-windows-2026-11-01.md`（§6 は 2026-11-03 の取り直し）、T1 の記録 `C:\Dev\superpowers-tp\records\T1-tests-2026-11-03\`、2026-10-31〜11-03 のオーナーとの対話（Claude Code）、v4.6 の spec・CHANGELOG `## v4.6`、本書 v1 の design-review `docs/DESIGN_REVIEW_2026-11-03_v4.7-spec.md`（R-01〜R-15。オーナー 2026-11-03「全て推奨で設定を行う」で推奨の直しを採った）
foldback: 2026-11-03 W-1〜W-20 を v4.7 ブランチに書き戻した（W-14 の本体の行に確認コマンドを残し、layout・hooks のテストの行を直した。T4 で確かめる形に依る scripts/README「背骨の写し」の行は T4 の後に同じ節を直す。決めたこと 5）
next: 済み（v4.7 の版コミット 2026-11-05。両マシンの T4・T5 の Windows 分・リリース前の design-review とコードレビューまで）。残りは merge の後のマシンの作業（docs/HANDOFF.md の v4.7 の 5）と、計画 §4 の P2〜P5（それぞれ spec から）
---

# v4.7 背骨の切り離し（P1）

> **位置づけ**: v4.7 の設計の正は本書。手順・コマンド・試験の数は計画（v2.3）を正として引き、本書は何を・なぜ・どこに・どう確かめるかを書く。両者が食い違えば本書が勝つ。
> **superpowers のスキル本文は変えない**（DECISIONS STD-K）。エンジンは上流のファイルを選んで組み立てるだけ。

## 0. 目的と決定の記録

**目的**: template（ハーネス）が、各ハーネスがたまたま自動で上がった superpowers の版に縛られないようにする。P1 で行うのは 3 つ。① 版の固定（template が決めた版だけを読む）② 読み込みの確かめ（どのマシンの Claude Code・Codex・OpenCode でも、同じ背骨が読み込まれていることを機械で確かめる）③ template が頼るプロンプトの引き取り。PROCESS に残る superpowers の本文への依存を切り離すのは P4。新しい版は確かめて良いものを採るが、採るかは人がレビューして決める。

決定の正本は計画 §0 の表（理由は計画 §5）。オーナーの発言と回答（原文。→ の後が読み）:

| # | 決まったこと（計画 §0） | オーナーの発言・回答 |
|---|---|---|
| 1 | 基本設計（品質のとり方・人の止まり・設計の承認・plan の承認とレビュー）は superpowers のまま。現行から変えない | 2026-10-31「基本設計はやはりsuperpowersでよいと考える、品質のとり方、人が止まるところ、設計の承認、planの承認はレビュー含め必要な手順と考える（FBせよ）」「1については現行からかえる必要はない」 |
| 2 | ハーネス自体は superpowers に依存しない（契約・アダプタ・エンジンの 3 層） | 「OpenCode等の都合もありますのでバージョンもですが機能として読み込まれるようにsuperpowersの版に頼らない構成にすべきでは？」 → 3 層の案を出し、計画にした |
| 3 | superpowers は 6.4.1 に戻し、7.0.0 の改善は採る（直しは採る。振る舞いの変更はレビューにかける） | 「6.4.1に戻してください。そのほかの部分で改善部分は7.0.0を取り入れてください」 → 不具合・セキュリティの直しは採り、振る舞いの変更はレビューに回すと読んだ |
| 4 | Codex・OpenCode を使う前提は捨てない | 2 と同じ発言（「OpenCode等の都合もありますので」） |
| 5 | 自動で上がらないのは背骨（superpowers）だけ。ローカルのマーケットプレイスから入るので上がらない。ほかのプラグインは、Claude Code の公式マーケットプレイスは自動更新のまま、ponytail は止めたまま。更新情報の確認と適用の判断は人（自動で上がったものは上がった後に確かめる）。確認の重さはプラグインの性質で 3 段 | 「自動で上がるのは他のスキルとの兼ね合い上よくないでしょう」「基本的には分離すべきだと思うが更新情報の確認と摘要の判断は必要と考える」 → 3 段の区分は AI の案で、6 の行の指示で計画に入れた。2026-11-03「自動更新はしてもいいのでは？設計書に反映しなければいいだけでは？」→ 背骨は止まったままと答え、「公式は自動更新のまま、ponytail は止めたまま」を推奨。2026-11-04 にその推奨を選んだ（初めの「止める方向」を改めた） |
| 6 | 開始時に更新を確かめ、レビューしてから実装する（T0a・T0b） | 2026-10-31「現在Templateの作業は別作業が実行中ですのでまずは設計案を」／「実際に開始するときに更新を確認しレビューしたうえで実装しよう」 |
| 7 | 7.0.0 より新しい superpowers は P1 に入れない。定期の更新確認とレビューで判断を仰ぐ | 「1.定期更新とレビューでこちらへ判断を仰ぐ」 |
| 8 | P1 は v4.7 として v4.6 の後に出す | 問い「2.どちらを推奨する？その理由は？」に推奨を返し、「全て推奨で設定する」 → 推奨を承認 |
| 9 | Claude Code 本体は `autoUpdatesChannel: stable`。切り替えは T5 で、それまで変えない | 問い「3.Stableチャンネルとは何か」に答えと推奨を返し、同上 |
| 10 | 7.0.0 の brainstorming の作り直しは、P2（eval）の後に tp.2 の候補としてレビュー | 問い「4.いつがよいか」に推奨を返し、同上 |
| 11 | 6.4.2 の writing-plans は、P4（カード方式）の設計と一緒にレビュー | 同上 |
| 12 | 使うマシンは Windows の PC と Mac。どちらにも同じ背骨を入れ、同じ手順で切り替える | 2026-11-01「Macでも使用しています」 |
| 13 | Codex の 2 重登録は `codex plugin remove superpowers@openai-curated-remote` で直す（config の `enabled = false` は効かない）。Codex のセッションを閉じた後に行う | 2026-11-03「全て推奨で設定を行う、このGstackの差分を実装したい」 → そのとき開いていた 3 つの推奨と、続く推奨（13〜15 と、T5 の「Codex・OpenCode の本体は知らせだけ」）の承認と読んだ |
| 14 | 7.0.1 の圧縮対策は P1 に入れず、P1 の直後に tp.2 の最初の候補としてレビュー（SDD・executing-plans・writing-skills） | 同上 |
| 15 | hooks/run-hook.cmd は 7.0.0 を採る（「赤なら採らない」の例外） | 同上 |

進め方への発言: 2026-11-02「現在プロジェクトテンプレートを再度更新しています。更新が終わったら再度確認をして最適な適用設計を検討してください」 → v4.6 の merge の後に確かめ直し、計画 §6（A-01〜A-07）を足した。2026-11-03「終わった」 → v4.6 の merge（`b22cd1c`、タグ `v4.6`）。本書はその上に書く。

**要素の表**（PROCESS §6.7。書き戻し先は template の文書。決めたこと 1）:

| 要素 | 変わる・変わらない | 中身（節） | 書き戻し先 | ADR |
|---|---|---|---|---|
| 1 目的と使われ方 | 変わる | 背骨の版に縛られない。P1 は版の固定・読み込みの確かめ・プロンプトの引き取り（本文の切り離しは P4）（§0・§2.1） | DECISIONS STD-K | STD-K をその場で改訂（ID は変えない。A-01） |
| 2 概念と語彙 | 変わる | 背骨・契約・アダプタ・エンジン（§2.1） | GLOSSARY「体系用語」 | — |
| 3 戻せないもの | 変わらない | 必須（統合）だが、プロジェクトの不可逆層には触れない。マシンの設定は自分のエントリを外して戻せ、template はタグで戻せる（§2.4・§2.6） | — | — |
| 4 境界と流れ | 変わる | template（契約・アダプタ）／`<写し>`（エンジン・check-backbone・プロンプトと前もっての答えの写し）／ハーネスの境界、起動時の check-backbone（§2.1・§2.3） | PROCESS §6.6・§6.7・§8.3、pointer「工程」、scripts/README「背骨の版（アダプタ）」「背骨の写し」「ハーネスの SDD 適用条件」、README・START_HERE・POINTER_CLAUDE の参照 | — |
| 5 振る舞いと判定 | 変わる | 版や前もっての答えが合わなければ止まる（S5）。終了コードの規則・厳しく見るのは呼んだハーネス・クラウドでは「背骨は未確認」（§2.3） | （要素 4 と同じ節。中身は §2.3） | — |
| 6 非機能と運用 | 変わる | 更新の方針（区分 3 段・月 1 回の `plugin-updates`・stable・本体は知らせだけ・セキュリティの早道）と 2 マシン（§2.4・§2.5） | scripts/README「ベンダー更新への追従」「開発プラグイン」 | vault `AI/Decisions/2026-07-29_plugin-ops.md` を Supersedes で改める（T5） |
| 7 作り方 | plan で決める | check-backbone は node、`build` は bash（A-04）。ほかは plan | plan | — |

## 1. 現物

1. **template**（2026-11-03）: v4.6 は main に merge 済み（`b22cd1c`、タグ `v4.6`）。作業ツリー `.claude/worktrees/v4.7` はブランチ `v4.7` で、`b22cd1c` から切った。タグ `pre-v4.7` はまだ無い。v4.7 の当て札の前提になる v4.6 の組を採ったプロジェクトは 0 件
2. **template の記録上の版**: scripts/README「superpowers の版」は 6.4.1（`archive/superpowers-6.4.1.tar.gz`、sha256 `6d234e9d…14b4`）。同じ README の版表は 2026-09-23 のまま（Claude Code 2.1.280 など）
3. **Windows の PC**（2026-11-03 の取り直し）: Claude Code 2.1.316（`autoUpdatesChannel` は latest）、Codex CLI 0.166.0、OpenCode 1.19.5（Codex と OpenCode は 11-01 から 2 日で上がった。上げ方は未確認）。上流の最新は v7.0.1、公式カタログの superpowers は 7.0.0（`bb92a777`）のまま
4. **各ハーネスが読む superpowers**（同日）: Claude Code は `superpowers@claude-plugins-official` 7.0.0（user スコープ）。Codex は 7.0.0（claude-plugins-official）と 7.0.1（openai-curated-remote。config.toml に行が無い）の 2 重登録で、`enabled = false` は効かない（§0 の 13）。OpenCode は v4.6 の作業で Claude Code のキャッシュの 7.0.0 に向け直した（オーナー許可。A-02）ので、別のハーネスのキャッシュに依っている。英語モード（v4.6）は 3 つのハーネスに入っている
5. **Mac**: 記録はまだ無い（T0a-1。Mac の T4 の直前に取る。§2.10 の問い 1 の答え）
6. **T1（Windows で済み、2026-11-03）**: エンジン `C:\Dev\superpowers-tp\6.4.1-tp.1\` を組み立てた。`upstream/6.4.1/` は上流のタグ v6.4.1 と全ファイル一致。`upstream/7.0.0/` は上流のタグ v7.0.0 から作った（tar の sha256 `dcf05b36…0e90`）。MANIFEST は 231 行（6.4.1 が 213・7.0.0 が 7・local が 11）。壊した local で build が赤になることも確かめた。version の書き換えで赤になった試験は無い。run-hook.cmd の Windows の試験は 12 件中 1 件赤（§0 の 15）。環境だけの赤（rsync・yq・dot・symlink など）は Mac で回し直す
7. **template が頼る superpowers の本文**: scripts/README「ベンダー更新への追従」の superpowers の行が十数か所を挙げる。PROCESS §6.6 が使う plan-document-reviewer の雛形は 6.4.2 で上流から消え、7.0.0 にも無い。v4.5・v4.6 の spec は 7.0.0 の builder check でレビューしたが、PROCESS・pointer・scripts/README に builder check を呼ぶ文は無い（A-05）
8. **スキルの大きさ**: 6.4.1 の SDD（32,577 バイト）・writing-skills・executing-plans は 20,000 を超え、圧縮の後に後半が切れうる。今の 7.0.0 と同じで、tp.1 で悪くはならない（7.0.1 の直しは §0 の 14）

## 2. 設計

### 2.1 構成（3 層）

| 層 | 持ち主 | 置き場 | 中身 |
|---|---|---|---|
| 契約 | template | PROCESS（P4 でカード） | 工程の段と入出力・止まる基準・承認点・並列の条件（P1 では今の PROCESS。工程の順序は STD-K のとおり superpowers） |
| アダプタ | template | `backbone/adapter-<版の名前>.md` | 契約の段 → superpowers のスキル・スクリプトの対応表、前もっての答え（pointer の backbone 区画の正本）、依る本文の一覧（ファイルと sha256。scripts/README「ベンダー更新への追従」の superpowers の行の十数か所と、PROCESS §2.2 が依る task-brief・implementer と reviewer の雛形）、T0a の版の記録と T1 の試験の要点、既知の課題（run-hook.cmd の 1 件の赤。上流への報告は P1 の外） |
| エンジン | 上流（写し） | `<写し>/<版の名前>/` | 上流のファイルをそのまま組み立てたもの。本文を書き換えない |

- `<写し>` はマシンごとに 1 つ: Windows `C:\Dev\superpowers-tp\` ／ Mac `/Users/tklouis/Developer/superpowers-tp/`。直下にエンジン・`check-backbone.mjs`・`prompts/`（決めたこと 3）・アダプタの前もっての答えの節の写し（決めたこと 16。ファイル名は builder）を置く
- template が持つプロンプト: `backbone/prompts/plan-review.md`（6.4.1 の plan-document-reviewer-prompt.md が元）と `backbone/prompts/spec-builder-check.md`（7.0.0 の builder-check-prompt.md が元）。上流の文を写すので、各ファイルの頭に LICENSE（MIT）と出所（版・ファイル・sha256）を書く
- `backbone/` には T1 の `build`・`make-manifest`・採るファイルの一覧・`local/`・MANIFEST と、`archive/` に 7.0.0 の tar と SHA256SUMS の行を移す

### 2.2 エンジン `6.4.1-tp.1`

- 土台は 6.4.1。7.0.0 から 7 ファイルを置き換える: `hooks/session-start`・`hooks/run-hook.cmd`・SDD の `sdd-workspace`・executing-plans の `task-done`・requesting-code-review と systematic-debugging の SKILL.md・brainstorming の `server.cjs`。どれも不具合・セキュリティの直し（中身と一緒に回す上流の試験は計画 §2）
- マニフェスト 11 個は `version` だけを `6.4.1-tp.1` に書き換える（ハーネスの一覧で区別するため。スキルの本文ではない）。MANIFEST では元の版を `local` とし、書き換えた後の sha256 を持つ（照合から外さない）
- 入れないもの: 7.0.0 の brainstorming の作り直し（§0 の 10）、6.4.2 の writing-plans（§0 の 11）、7.0.1 の圧縮対策（§0 の 14）。採るなら tp.2 として別に出す

### 2.3 check-backbone（読み込みの確かめ）

- 原本は template の `scripts/check-backbone.mjs`（node。JSON とコメント付きの JSON を読み、sha256 は crypto で取る）。各マシンの `<写し>` の直下に 1 つ写す。コード repo には配らない（`scripts/harness-files.txt` の「PC 全体に 1 回置くもの」と同じ扱い）。原本を変えたら、その版の CHANGELOG の「PC ごとの作業」に書き、scripts/README の手順で写し直す
- 呼ぶのは pointer。最初のツール呼び出しで `--harness <claude|codex|opencode>`（自分のハーネスの名前。CLAUDE.md と AGENTS.md は同じ本文なので pointer に値を書かない）を付けて走らせ、0 以外なら止まって報告する（S5）。見つからなければ推測で進めず止まって聞く。vault を pointer の探し方の 3（クラウド実行時）で見つけたときは走らせず、報告に「背骨は未確認」と書く
- 見るもの: 各ハーネスが実際に読む場所（Claude Code は `installed_plugins.json` の `installPath`、Codex は `codex plugin list` の superpowers の行とパス、OpenCode は `skills.paths` と `plugin/superpowers.js` の参照先。`plugin/` のほかのファイルは数えない）。そこの MANIFEST のファイルの sha256 をアダプタの版の MANIFEST と比べる（ハーネスが書く `.in_use/`・`.orphaned_at` は数えない）。2 重登録・別のハーネスのキャッシュを読んでいること（A-02）・`plugin-updates` の表の差も見る
- 前もっての答えの照合（決めたこと 16）: cwd の CLAUDE.md（無ければ AGENTS.md）の backbone 区画を、`<写し>` にあるアダプタの前もっての答えの節の写しとバイト単位で比べ、違えば 1（S5。表示は「このプロジェクトに新しい template の版を先に当てる」）。比べるのは中身で版の名前ではない（印に版の名前を書かない）ので、マシンだけが新しい版に上がっても、前もっての答えが変わっていなければ止まらない。印の無いプロジェクト（v4.7 を当てていない）は check-backbone を呼ばないので影響しない。cwd に CLAUDE.md・AGENTS.md が無いか、印が無いとき（T4 で template などから手で走らせたとき）は、照合しないと 1 行表示し、照合の分では 1 にしない
- 機能の検査（安く確かめられるもの）: Claude Code は `claude plugin list` で `superpowers@superpowers-tp` が有効か。OpenCode はプラグインを node で import でき、`skills.paths` が実在するか。Codex は有効な superpowers が `superpowers@superpowers-tp` の 1 つだけか。セッションの中でスキルが見えるかは P2 の eval
- 見る範囲（決めたこと 15）: `--harness` で渡したハーネスを厳しく見る（下の終了コードはこれに当てる）。ほかの 2 つの不一致は 1 行ずつ表示して 0。引数が無ければ 3 つとも厳しく見る。設定のフォルダがマシンに無いハーネスは「入っていない」と 1 行出して飛ばす（1 にしない）。設定のフォルダがあって superpowers が見つからなければ、厳しく見るハーネスでは 1（ほかの 2 つでは表示して 0）。厳しく見ないハーネスはファイルだけで見て、ハーネスのコマンド（`claude plugin list`・`codex plugin list`）は走らせない（起動を待たせないため。2026-11-03 の T4 で、厳しく見ない codex の一覧の打ち切りを待って 16 秒かかった）
- 終了コード: 一致 0／不一致・見つからない・2 重登録・前もっての答えの不一致 1。未確認（`codex plugin list` が sandbox で動かずキャッシュの一覧で代えたとき）・別のキャッシュ・`plugin-updates` の表の差は 1 行ずつ表示して 0。ただし未確認でキャッシュに superpowers のフォルダが 2 つ以上あれば 1
- 確かめ方: `scripts/test/` の node --test を両マシンで通す（ケースは計画 T3 から `warn-only` を除き、版の差を `plugin-updates` の表の差に替え、入っていないハーネス・ほかのハーネスの不一致・前もっての答えの不一致を足す）。1 ファイルを壊した写しで、狙った理由で赤になる（PROCESS §5.3）。pointer.template の backbone 区画とアダプタの前もっての答えの節がバイト単位で一致し、cwd の区画が `<写し>` の写しと 1 バイト違えば 1 になる

### 2.4 ハーネスの切り替えと戻し方（マシンごと）

- 切り替えるセッション以外が動いていないときに行い、確かめは新しいセッションで行う。順はマシンごとに OpenCode → Codex → Claude Code（OpenCode が Claude Code のキャッシュに依っているため。A-02）。Mac は入っているハーネスだけ

| ハーネス | 切り替え | 確かめること |
|---|---|---|
| Claude Code | マーケットプレイス `superpowers-tp` を登録 → 公式の superpowers を user スコープから外す → `superpowers@superpowers-tp` を user スコープに入れる | superpowers が 1 つだけで版が `6.4.1-tp.1`。新しいセッションで using-superpowers が注入され、SDD が読める（段 ①）。user スコープの他のプラグインが有効のまま |
| Codex | config.toml に local のマーケットプレイスと `superpowers@superpowers-tp` を足し、`superpowers@claude-plugins-official` と `superpowers@openai-curated-remote` の 2 つを `codex plugin remove` で外す（`enabled = false` には頼らない。§0 の 13 と同じ理由。決めたこと 12） | 有効な superpowers が `superpowers@superpowers-tp` の 1 つだけ。`codex exec` でスキルが 1 組だけ読まれる（段 ①） |
| OpenCode | `skills.paths` と `plugin/superpowers.js` を `<写し>/6.4.1-tp.1/` に向ける | `opencode run` で skill ツールから SDD が読める（段 ①） |

- マーケットプレイスの形は、版のフォルダそのものを登録するのを第 1 案にする（名前を `superpowers-tp` にする書き換えは local に足す）。`<写し>/marketplace/` の包みは代わり。最初のマシンの T4 の最初に確かめる
- 各ハーネスで英語モードが入ったままであること（`install.mjs status all`）も確かめる（A-03）。その後、段 ①〜④（Claude Code は ⑤ も）を固定課題で 1 周し、check-backbone が緑
- 段の合格は「切り替える前より悪くならない」で、全段の成立ではない（Codex の ④ などを成立させるのは P1 の外。決めたこと 13）。比べる元として、T4 の前にマシンとハーネスごとに今のエンジンで段の基準を取る（Windows は scripts/README の適用条件表の観測を、版が変わっていなければ使ってよい。Mac は初めての観測）
- Windows は T1 の写しを使う。Mac は v4.7 のブランチを取り込み、`backbone/build` で組み立てて上流の試験を macOS の bash で回す（実際は、Windows も T4 の前に template の `backbone/build` で組み直し〔phase 1 で local が増えたため〕、Mac の T4 で tar を上流のタグから LF で作り直した後に両マシンとも組み直した。v4.7 の ledger）。T4 の直前に各マシンで版をもう一度取る（公式カタログが 7.0.1 に進むと 7.0.0 のキャッシュに削除待ちの印が付くので、上がっていたら OpenCode を先に `<写し>/upstream/7.0.0/` へ向ける）
- 控え（T0b）は日付付きのフォルダに取り、差分を見るためだけに使う。戻し方は英語モードと同じく、自分が足した行・プラグインだけを外し入れする（控えをファイルごと写し戻さない。A-03）。Claude Code と Codex は上流の 7.0.0 の写しをローカルのマーケットプレイスとして入れ直す（公式やカタログからだと確かめていない新しい版に上がりうる。決めたこと 12）。Codex の外した 2 つは戻さない（2 重登録になる）。OpenCode はその 7.0.0 に向け直す。控えとの差分が P1 の行だけであることを確かめ、template はタグ `pre-v4.7` へ

### 2.5 プラグインの更新方針

| 区分 | 確認と適用 |
|---|---|
| ① 工程の契約に関わる（アダプタのあるもの: superpowers） | 差分 → アダプタ → eval → レビュー → オーナーの承認 → 境目で切り替え |
| ② 毎回のセッションに入り込む（hook・MCP・apps を持つもの） | hook・注入される文・MCP のツール一覧の差分 → gate の eval → 適用 |
| ③ 呼んだときだけ効く（スキル・コマンドだけのもの） | リリースノートと説明文（description）の差分 → 月 1 回まとめて |

- 所属はハーネスごとに `plugin-updates` の表の区分の列が持つ（元は T0a の記録の区分の列）。code-simplifier・ponytail（工程に使うがアダプタが無い）は scripts/README「開発プラグイン」の手順のままで、`plugin-updates` は差を知らせるだけ
- 更新の道はマーケットプレイスごとに数える（Claude Code の claude-plugins-official と ponytail、Codex の 5 つ、OpenCode の参照先）。セキュリティの直しは早道（gate の eval だけで数日以内）。P2 までは eval を段 ①〜④ の固定課題で代える
- 自動更新: 背骨はローカルのマーケットプレイス `superpowers-tp` から入るので上がらない。ほかのプラグインは、Claude Code の公式マーケットプレイスは自動更新のまま、ponytail は止めたまま（§0 の 5）。自動で上がったものは、`plugin-updates` が前回からの入っている版（sha だけのカタログでは commit）の変化で差に数え（カタログの版と同じでも）、区分の確認を上がった後に行う（問題があれば無効にする）。表には版の動きだけが出るので、中身はリリースノートと入っているフォルダで確かめる。Codex の `openai-curated-remote` はマーケットプレイスごとは外さない（オーナーが使う gmail・calendar などの apps も消える）。config の外で superpowers が戻ったら、check-backbone が 2 重登録で 1 を返して止まる。直しは `codex plugin remove` をもう一度で、docs/TEMPLATE_LEARNINGS に書く（決めたこと 14）
- `plugin-updates`: T4 の前に作る（切り替えの前に、更新に気づく手段を用意する）。カタログだけを新しくし、入っている版との差・区分・変わった hook と説明文と MCP の設定を表にする。月 1 回の予約された仕事で回す（Windows はタスクスケジューラ、Mac は launchd。template の外）。表は vault の `AI/Context/` にマシンごとの書き直す文書として置き、パスだけを指定して commit する。差がある月は check-backbone が 1 行で知らせる
- 本体: Claude Code は両マシンで `stable`（§0 の 9。T5 で切り替え、入れ方で効くかを確かめる）。Codex・OpenCode の本体は止めず、上がる道と止め方を確かめて知らせだけにする（§0 の 13 の行の読み）。`plugin-updates` の表に本体の行を入れる（Codex は npm の CLI とデスクトップアプリの 2 系統）
- scripts/README の「自動更新は止めない」と四半期の定期確認は、月 1 回の `plugin-updates` に寄せる（vault の ADR を Supersedes で改める。古い ADR の頭に新しい ADR への 1 行を書き、PROCESS §8・scripts/README「開発プラグイン」の参照は変えない）

### 2.6 版・当て札・戻り点・PR

- 版は v4.7（§0 の 8）。当て札のある版（PROCESS・pointer・DECISIONS）。**v4.6 の組（v4.6-1〜7）を採ったプロジェクトだけが採る**（今は 0 件。古いプロジェクトは 1 セッション 1 版で順に）。版のタグは両マシンの T4 の後に打つので、タグのある v4.7 はどのマシンでも check-backbone が緑の状態で当たる（決めたこと 6）
- 札にしないもの: `backbone/` と check-backbone（PC 全体に 1 回置くもの。当て札で当てうるファイルにも `harness-files.txt` にも入れない。A-06）、GLOSSARY の 4 語（新規複製だけ）、scripts/README。CHANGELOG の v4.7 の節に `- **PC ごとの作業**:` で背骨の写し（scripts/README「背骨の写し」）を書く
- 当て札の下書き（確かめる行は v4.6 のそのファイルに 0 件と確かめ済み。v4.7 に 1 件以上。最終形は builder）:

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.7-1 | §6.6 の plan レビューの雛形を背骨の写しの `prompts/plan-review.md` に | `vault:PROCESS.md` §6.6 | `vault:PROCESS.md` `prompts/plan-review.md` |
| v4.7-2 | §6.7 の自己点検に spec の builder check（承認の前）と、子の列挙に「spec の builder check」 | `vault:PROCESS.md` §6.7 | `vault:PROCESS.md` `prompts/spec-builder-check.md`／`vault:PROCESS.md` `spec の builder check・design-review` |
| v4.7-3 | §8.3 の使う版をアダプタに | `vault:PROCESS.md` §8.3 | `vault:PROCESS.md` `backbone/adapter-` |
| v4.7-4 | pointer: 前もっての答えを backbone の印で囲む／起動時の check-backbone | `code:CLAUDE.md` 工程 | `code:CLAUDE.md` `<!-- backbone:start`／`code:CLAUDE.md` `check-backbone.mjs` |
| v4.7-5 | STD-K の改訂（表題・版の置き場・戻り先・依る本文の確かめ・改訂の行） | `vault:DECISIONS.md` STD-K | `vault:DECISIONS.md` `superpowers はアダプタの向こうに置く`／`vault:DECISIONS.md` `pre-v4.7` |

- 戻り点はタグ `pre-v4.7`（承認と控えの後、v4.6 の後の main `b22cd1c` に打つ）。マシンは §2.4 の戻し方
- 進め方は次の phase の列（計画 §6.3。出口指標と節目は本書の承認で決まる。PROCESS §6.6）。プロジェクトへの当て込みはその後、各プロジェクトのセッションで行う

| phase | 中身 | 出口指標 | 節目 |
|---|---|---|---|
| 1 作る | T2（契約・アダプタ・プロンプト・STD-K）・T3（check-backbone）・T5 の `plugin-updates` を並べて作る（ファイルが重ならない。pointer とアダプタの一致の試験は T2 の後） | `node --test "scripts/test/*.test.mjs"` が通る（§3 の 2・4） | — |
| 2 Windows の T4 | 段の基準を取る → OpenCode → Codex → Claude Code（§2.4） | §3 の 1・3 が Windows で成り立つ | 終わりに v4.7 のブランチを push してよいかを聞く（S1） |
| 3 Mac の T4 | 版の記録（T0a-1。この phase の最初。§2.10 の問い 1 の答え）と段の基準 → `backbone/build` → 切り替え（§2.4） | Mac で `node --test` が通り、§3 の 1・3 が成り立つ | オーナーの操作（Mac でコマンドを回す） |
| 4 締め | T5 の設定（stable など）・T6・T7 → 版のコミットとタグ → merge（下の PR） | §3 の 1〜5 がそろう（5 は最初の月の表） | merge とタグの push を聞く（S1） |

- PR: v4.7 のブランチの PR に載せ、版のコミットの後に main へ merge し、merge の commit に版のタグ `v4.7` を打ってタグと一緒に push する（v4.6 と同じ。vault のタグと TEMPLATE_DRIFT も同じ）。v4.7 の CHANGELOG と HANDOFF で「superpowers 7.0.0 へ追従するか」の項目を閉じる（A-07）

### 2.7 やらないこと

- 7.0.0 より新しい superpowers を入れること（§0 の 7）。7.0.1 の圧縮対策（§0 の 14）、7.0.0 の brainstorming と 6.4.2 の writing-plans（§0 の 10・11）
- PROCESS から superpowers の本文への依存を切り離すこと（P4）。セッションの中でスキルが見えるかの eval（P2）
- superpowers の本文を書き換えること（STD-K）。run-hook.cmd の赤を上流に報告すること
- Codex・OpenCode の本体の更新を止めること（知らせだけ）。段 ①〜④ をすべて成立させること（Codex の ④ など。決めたこと 13）。WSL2（ハーネスが無い）
- 各プロジェクトへの当て込み（各プロジェクトのセッション）。英語モードの Ruling A の 2 件（別のトラック。版は P1 の後。計画 §6.4）

### 2.8 決めたこと（AI の判断。オーナーの確認の対象）

1. Ruling: template 自身の spec だが、PROCESS §6.7 の要素の表・書き戻しの節・frontmatter（種類・プロジェクトの段階・用紙）を持たせる（v4.5 の spec〔2026-10-24-design-formula-design.md〕の §2.11 の 12 と、やらないことの「template 自身の spec には当てない」の例外）— 計画 T0b が要素の表を見込み、書き戻し先が 7 つの文書に散るので、今の文の検索で並行のトラックの先書きを捕まえられる — 誤りなら形の手間だけ
2. Ruling: 種類は「変更・統合」、プロジェクトの段階は「正規」— 背骨の版の決め方を変え（変更）、template の外の部品とハーネスをつなぐ（統合）。template は全プロジェクトが使う — 誤りなら必須の要素の数え方が変わるだけ（3 以外の 1〜6 は「変わる」、3 は理由つき）
3. Ruling: plan レビューと builder check の雛形は、check-backbone と同じ手順で各マシンの `<写し>/prompts/` にも写し、PROCESS はその写しを指す（正本は template の `backbone/prompts/`）— コード repo のセッションは template の場所を知らない。今まではプラグインの中の雛形を読めていた — 誤りなら写す手順が 1 つ増える／写さないと子が雛形を見つけられず止まる
4. Ruling: check-backbone の行は pointer「工程」の最初の箇条に置き、backbone の印の外に置く。読む順の `git status` と同じ呼び出しでよい — 行の中身はマシンの置き場で版に依らないので、アダプタと一致させる区画に入れない — 誤りなら版を上げるたびに pointer の 2 か所を直す手間
5. Ruling: 書き戻しは、承認・控え・タグ `pre-v4.7` の後、実装の plan の最初の task の前に v4.7 ブランチで行う。T4 で確かめる形（マーケットプレイスの形・Codex の止め方）に依る scripts/README の行は、T4 の後に同じ節を直す — 戻り点より前に書くと `pre-v4.7` が新しい文を含む。main とプロジェクトには merge まで届かない — 誤りなら scripts/README を 2 度直す手間
6. Ruling: v4.7 を当てる条件（両マシンの T4 の後）は版のタグの時点で満たされるので、APPLY_RELEASE は変えない（計画 T6 の APPLY_RELEASE の行は採らない）。CHANGELOG の当て札の前書きに 1 文書く — 版のタグは両マシンの T4 の後に打ち（計画 §6.3）、APPLY_RELEASE はタグのある版だけを当てる。版ごとの条件は前書きが持つ（v4.6 の形）— 誤りなら、写しの無い新しいマシンで当てたときに check-backbone が見つからず pointer が止まって聞く（赤で気づく。§2.3 のクラウドの見分けが前提）
7. Ruling: GLOSSARY に足すのは背骨・契約・アダプタ・エンジンの 4 語。版の名前と写しの置き場は scripts/README「背骨の写し」で定める（計画 T0b の見込みの 2 語は GLOSSARY に入れない）— 計画 T6 に合わせる。2 つはマシンの手順の語 — 誤りなら後で 2 行足すだけ
8. → §2.10 の問い 1（承認済みの順〔計画 §6.3 の 1〕を変えるので、Ruling にせずオーナーに聞く。design-review の R-10）
9. Ruling: scripts/README の「superpowers の版」を「背骨の版（アダプタ）」に改め、組み立て・check-backbone とプロンプトの写し・切り替え・戻し方は新しい節「背骨の写し（マシンごとに1回）」に分ける — 版の正本（template）とマシンの手順は読む人と時点が違う（英語モード・ターン上限 hook の節と同じ形）— 誤りなら節を 1 つに戻す手間
10. Ruling: 「superpowers の版」を指す参照（START_HERE・README・scripts/README の冒頭）と、POINTER_CLAUDE の pointer の解説（前もっての答えの正本と背骨の確かめ）も書き戻しで付け替える（計画は挙げていない）— 節の名前を変えると参照が切れる。解説が古いと、それを読んで pointer.template を直し、アダプタとの一致の試験が赤になる — 誤りなら付け替えの 4 行が無駄になるだけ
11. Ruling: scripts/README の版表の superpowers の 3 行と本体の 3 行は、check-backbone と `plugin-updates` の表を指す 2 行にする（モデルの行は残す）— superpowers の版は check-backbone が毎回確かめ、本体の版はマシンごとに月 1 回 `plugin-updates` の表が持つ。アダプタの版の記録は版を決めた時点のもので、毎セッションの比べる元にしない（design-review の R-01）— 誤りなら版の記録が 2 か所に戻る
12. Ruling: Codex では `superpowers@claude-plugins-official` と `superpowers@openai-curated-remote` の 2 つを `codex plugin remove` で外し、`superpowers@superpowers-tp` だけを残す。`enabled = false` には頼らない。戻すときは Claude Code と同じく上流の 7.0.0 の写しをローカルのマーケットプレイスとして入れる — `enabled = false` は効かなかった（§0 の 13 と同じ理由）。カタログから入れると確かめていない新しい版が入りうる。これで check-backbone の「未確認でキャッシュに superpowers のフォルダが 2 つ以上なら 1」が成り立つ — 誤りなら外す手順が 1 つ多いだけ／戻すにはローカルの 7.0.0 のマーケットプレイスが要る
13. Ruling: 段 ①〜④ の合格は「切り替える前より悪くならない」で、「全段が成立」ではない。T4 の前にマシンとハーネスごとに今のエンジンで基準を取る（Windows は scripts/README の適用条件表の観測を、版が変わっていなければ使う。Mac は初めての観測）。Codex の ④ などを成立させるのは P1 の外 — P1 は版の固定と読み込みの確かめ。段の成立はハーネス本体の都合で、全段を合格の線にすると P1 が P1 の外の課題で止まる — 誤りなら、全段の成立が要る場で ④ などの観測を足す手間（基準があるので差は見える）
14. Ruling: Codex の `openai-curated-remote` はマーケットプレイスごとは外さず残す。config の外で superpowers が戻ったら、check-backbone が 2 重登録で 1 を返して止まり、直しは `codex plugin remove` をもう一度（docs/TEMPLATE_LEARNINGS に書く）。W-16 は「止められるマーケットプレイスは止め、止められないものは 2 重登録の検出と `plugin-updates` の表で見張る」に改める — マーケットプレイスごと外すと、オーナーが使う gmail・calendar などの apps も消える。戻っても赤で気づける — 誤りなら戻るたびに remove を 1 回打つ手間。2026-11-04: 「止められるマーケットプレイスは止め」は §0 の 5 の改めで外した（W-15・W-16 の自動更新の文は書き戻しの時の記録。今の文は scripts/README「いつ見るか」）
15. Ruling: check-backbone は呼んだハーネス（`--harness <claude|codex|opencode>`）を厳しく見て終了コードの規則を当て、ほかの 2 つの不一致は 1 行ずつ表示して 0 にする。pointer の行は自分のハーネスの名前を渡すと書き、値を書き込まない。引数が無ければ 3 つとも厳しく見る。設定のフォルダがマシンに無いハーネスは「入っていない」として飛ばし（1 にしない）、設定のフォルダがあって superpowers が見つからなければ（厳しく見るハーネスで）1 — CLAUDE.md と AGENTS.md は同じ pointer なので値を固定できない。別のハーネスの不一致で今のセッションを止めない。Mac に無いハーネスで毎回止まる（design-review の R-10）のを防ぐ — 誤りなら、別のハーネスの不一致で止まるのがそのハーネスを開くときまで遅れる
16. Ruling: 前もっての答えは版の名前でなく中身（バイト）で比べる。check-backbone が cwd の CLAUDE.md（無ければ AGENTS.md）の backbone 区画を、`<写し>` にあるアダプタの前もっての答えの節の写し（check-backbone・プロンプトと同じ手順で写す。ファイル名は builder）とバイト単位で比べ、違えば 1（S5。表示はこのプロジェクトに新しい template の版を先に当てるよう言う）。印の文に版の名前を書かない — マシンを上げた後に当て込みが遅れたプロジェクトでも、前もっての答えが変わっていなければ止めない。印の無いプロジェクト（v4.7 を当てていない）は check-backbone を呼ばないので影響しない — 誤りなら、前もっての答えの外のアダプタの差ではプロジェクトが止まらない（そのときは比べる節を広げる）

### 2.9 builder に任せること

- アダプタの形（対応表・前もっての答えの節・依存の一覧の列）、pointer の印の行の字面、書き戻しの新しい文の最終の字面（意味は変えない）、当て札の行と確かめる行の最終形
- check-backbone の作り（期待する版と MANIFEST の見つけ方、出力の形、テストの組み方、前もっての答えの写しのファイル名）と、`plugin-updates` の置き場・書き方・カタログだけを新しくするコマンドの確かめ
- 直すテストの行: `layout.test.mjs:147`（`## superpowers の版`）、`hooks.test.mjs:115`（`v4.4 が依る本文`。依存の一覧はアダプタへ移る）。`decisions.test.mjs:16` と `formula-entry.test.mjs:29` は STD-K の残す文を見るので、緑のままであることを確かめる
- plan の分け方

### 2.10 オーナーに聞くこと（承認の止まりで）

1. 問い: 「Mac の版の記録（T0a-1）は spec の承認の前に取りますか、Mac の T4 の直前に取りますか」 — 推奨: 「Mac の T4 の直前」。決めたこと 15 の後は、Mac に入っていないハーネスは赤にならず飛ばされる。Mac の記録で変わりうるのはマシンごとの手順（scripts/README「背骨の写し」。要素 4 の書き戻し先）で、3 層・check-backbone の規則・方針ではない。待つと、Mac に依らない T2・T3・T5 も止まる — 誤りなら: Mac で違う入れ方が見つかったとき、Mac の T4 の前に「背骨の写し」の節と §2.4 の Mac の行を直す
   - **答え（2026-11-03）**: 「Macは現在使えないため少なくても今夜、これらの実装が終わった後でいいのでは？」 → Mac の T4 の直前（推奨どおり）

## 3. 効果の見方

1. どのマシンの入っている各ハーネスでも、check-backbone が緑で、superpowers が 1 つだけ・版が `6.4.1-tp.1`
2. 1 ファイルを壊した写し・2 重登録・見つからない・前もっての答えの違いの場合に、check-backbone が狙った理由で 1 を返す（PROCESS §5.3）
3. 段 ①〜④（Claude Code は ⑤ も）の 1 周が両マシンで、切り替える前の基準より悪くならない。英語モードが入ったまま
4. pointer.template の backbone 区画とアダプタの前もっての答えの節がバイト単位で一致する（テスト）。PROCESS の plan レビューと builder check の雛形が背骨の写しを指し、上流の版を替えても消えない
5. 最初の月の `plugin-updates` の表が vault に書かれ、差がある月に check-backbone が 1 行で知らせる。次に公式カタログが進んでも、どのハーネスの superpowers も変わらない

## 4. 書き戻し

承認の後に書き戻す（時点は決めたこと 5）。`foldback:` は承認の後に書く（PROCESS §6.7）。今の文は v4.7 の作業ツリーの現物から写した（どれも置き場で 1 件）。

- **W-1 PROCESS §6.6** 今「文脈を持たない plan レビューの子（writing-plans の plan-document-reviewer の雛形。」
  → 新「文脈を持たない plan レビューの子（雛形は各マシンの背骨の写しの `prompts/plan-review.md`〔置き場は pointer。写しの無いクラウドでは plan の承認を待つ。正本は project_template の `backbone/prompts/`〕。」（文の残りは今のまま）
- **W-2 PROCESS §6.7 自己点検** 今「「変わる」行に書き戻し先と「今の文」の引用があるか」（この箇条の次に、同じ字下げで足す）
  → 新「- [ ] （spec）承認の前に、文脈を持たない spec の builder check の子（雛形は背骨の写しの `prompts/spec-builder-check.md`。渡すのは spec のパス。格は §6.6 の plan レビューの子と同じ）に spec を渡し、所見を直したか」
- **W-3 PROCESS §6.7 子の列挙** 今「子（§5.3 の期待値・§6.6 の plan レビュー・design-review）には」
  → 新「子（§5.3 の期待値・§6.6 の plan レビュー・spec の builder check・design-review）には」
- **W-4 PROCESS §8.3** 今「使う版は `scripts/README.md`「superpowers の版」が正。」
  → 新「使う版は project_template のアダプタ（`backbone/adapter-<版の名前>.md`）が正。各マシンのハーネスがその版を読み込んでいるかは、起動時の check-backbone が確かめる（pointer）。」
- **W-5 STD-K 表題**（STD-K はその場で改訂。ID は変えない。規約の一覧の文は変えない） 今「## STD-K: 工程の背骨は superpowers。template は判定と階層だけを持つ」
  → 新「## STD-K: 工程の背骨は superpowers。ただし template は契約を持ち、superpowers はアダプタの向こうに置く。版はアダプタが決める」
- **W-6 STD-K 版の置き場** 今「使う版は `scripts/README.md`「superpowers の版」に固定する。」
  → 新「使う版はアダプタ（project_template の `backbone/adapter-<版の名前>.md`）が決め、各マシンのハーネスは上流のファイルだけで組み立てた写し（エンジン）を読む。読み込みは起動時の check-backbone が確かめる。」
- **W-7 STD-K 戻り先** 今「戻り先は template repo の `v3.0.3`・`v3.0.4` タグ（手順は template repo の `archive/README.md`）。」
  → 新「戻り先は template repo の `v3.0.3`・`v3.0.4` タグ（手順は template repo の `archive/README.md`）。背骨の切り離しの前へは `pre-v4.7`（マシンの戻し方は scripts/README「背骨の写し」）。」
- **W-8 STD-K 依る本文の確かめ** 今「superpowers の版を上げるときは scripts/README「ベンダー更新への追従」の試験で、依る本文が変わっていないかを確かめる。」
  → 新「superpowers の版を上げるときは、アダプタの依存の一覧（ファイルと sha256）で、依る本文が変わっていないかを確かめる。」
- **W-9 STD-K 改訂の行** 今（なし。W-8 の箇条の次に足す）
  → 新「- **改訂（v4.7）**: 表題と、版の置き場（scripts/README → アダプタ）・戻り先（`pre-v4.7` を足す）・依る本文の確かめ（ベンダー更新の試験 → アダプタの依存の一覧）の 3 文。背骨は superpowers のまま。ID は変えない（PROCESS・scripts/README と各プロジェクトの三方向マージに波及するため。spec は project_template の docs/superpowers/specs/2026-11-03-backbone-decoupling-design.md）」
- **W-10 pointer 前もっての答え** 今「**superpowers の止まりへの前もっての答え**（PROCESS §11.3 で「前もって答える」としたものと、§11.4 の並列だけ。ユーザーの指示としてスキルより優先する）:」と、区画の最後の箇条の終わり「読むだけの並列は ⑤ を待たない（PROCESS §11.4）」
  → 新: 前の行に「<!-- backbone:start — この印の間の正本は project_template のアダプタの前もっての答えの節。手で直さず、アダプタから丸ごと写す（check-backbone がマシンの写しとバイト単位で比べる） -->」、最後の箇条の次の行に「<!-- backbone:end -->」（間の本文は今のまま。印に版の名前を書かない。決めたこと 16）
- **W-11 pointer 背骨の確かめ** 今「- 工程は superpowers のスキルに従う: brainstorming → using-git-worktrees → writing-plans →」（この箇条の前に足す）
  → 新「- **背骨の確かめ**: 最初のツール呼び出しで（読む順の `git status` と同じ呼び出しでよい）`node <写し>/check-backbone.mjs --harness <名前>` を走らせる（`<写し>` は Windows `C:\Dev\superpowers-tp` ／ Mac `/Users/tklouis/Developer/superpowers-tp`。`<名前>` は自分のハーネスの `claude`・`codex`・`opencode`）。0 以外なら止まって報告する（S5）。ファイルが見つからなければ推測で進めず止まって聞く。vault を上の「vault の場所」の 3（クラウド実行時）で見つけたときは走らせず、報告に「背骨は未確認」と書く」
- **W-12 scripts/README 背骨の版** 今「## superpowers の版（工程の背骨。版の正本はここ）」（見出しから「## OpenCode の格ごとの agent（`.opencode/agent/`）」の前まで）
  → 新「## 背骨の版（アダプタ）」: 3 層と版の正本（`backbone/adapter-<版の名前>.md`）、今の版 `6.4.1-tp.1` の中身と MANIFEST、元の tar（6.4.1・7.0.0 と SHA256SUMS）、版を上げるときは「ベンダー更新への追従」の superpowers の行（本書 §2.1・§2.2）。ハーネスの表と 2 つのスコープの段落は W-13 の節へ移す
- **W-13 scripts/README 背骨の写し** 今（なし。W-12 の節の次に足す）
  → 新「## 背骨の写し（マシンごとに1回）」: `<写し>` の置き場、`backbone/build` での組み立て、check-backbone・`prompts/`・前もっての答えの節の写し（template を pull したら写し直す）、切り替えの表・確かめ・戻し方・控え（本書 §2.3・§2.4）。版の名前と写しの置き場の語もここで定める
- **W-14 scripts/README 版表の本体と superpowers**（決めたこと 11） 今「| Claude Code | 2.1.280 |」から「| superpowers（OpenCode） | 6.4.1 |」で始まる行までの 6 行
  → 新「| ハーネス本体（3 つ） | マシンごとの `plugin-updates` の表（vault の `AI/Context/`） | `plugin-updates` | 月 1 回 |」「| superpowers（3 ハーネス） | アダプタの版（今は 6.4.1-tp.1） | 起動時の check-backbone | — |」の 2 行。モデルの行は残す。あわせて「変わったときに回すもの」のハーネス本体の行の記録先「本節の版表、」を「マシンごとの `plugin-updates` の表、」に替える（今の文は scripts/README の「| ハーネス本体（Claude Code・Codex CLI・OpenCode） | codex-cli の版上げ |」で始まる行の中の「本節の版表、」）
- **W-15 scripts/README ベンダー更新の冒頭と superpowers の行**（※ 2026-11-04 に §0 の 5 で自動更新の文を改めた。今の文は scripts/README「ベンダー更新への追従」の冒頭） 今「（Claude Code は `autoUpdatesChannel: latest` で自動更新、プラグインも自動で上がる）」と「| superpowers | 6.4.1 → 次の版 |」で始まる行の全体
  → 新「（Claude Code は `autoUpdatesChannel: stable`。Codex・OpenCode の本体は止めず、上がったことに気づける形にする。プラグインは下の区分のとおり人が確かめてから上げる）」／「| superpowers（区分 ①） | 6.4.1-tp.1 → 次の版 | 上流の差分 → 新しいアダプタ（依存の一覧の sha256 の差）→ eval（P2 までは段 ①〜④）→ design-review → オーナーの承認 → 境目で各マシンを切り替え | 前のアダプタの版に戻す（「背骨の写し」の戻し方） | アダプタ、`archive/` に元の tar、CHANGELOG |」。モデル・ハーネス本体・hook・英語モードの行は残す
- **W-16 scripts/README いつ見るか**（※ 2026-11-04 に §0 の 5 で自動更新の文を改めた。今の文は scripts/README「いつ見るか」） 今「- 月に 1 回、上の確認コマンドを流して版表と比べる（差があれば上の表の試験）」と「- 自動更新は止めない（セキュリティ修正も止まるため）。止めずに「気づいたら試験」で追う」
  → 新「- 月に 1 回、予約された仕事で `plugin-updates` が回り、差を vault の `AI/Context/` のマシンごとの表に書く。差がある月は起動時の check-backbone が 1 行で知らせる（差があれば上の表の試験）」／「- プラグインの自動更新は、止められるマーケットプレイスは止め、止められないもの（Codex の `openai-curated-remote` など）は check-backbone の 2 重登録の検出と `plugin-updates` の表で見張る（決めたこと 14）。確認と適用は下の区分の表のとおり人が判断する。セキュリティの直しは早道（gate の eval だけで数日以内）」。続けて小節「### プラグインの区分」に §2.5 の表・更新の道・本体の扱いを書く
- **W-17 scripts/README 開発プラグインの定期確認** 今「- **四半期の定期確認**: `claude plugin list`・settings.json・config.json・`.ponytail-active` を」（続く 2 行も消す）
  → 新「- **定期確認**: 月 1 回の `plugin-updates`（「ベンダー更新への追従」の「いつ見るか」）に寄せる（上の「状態確認」も同じ月に両マシンで回し、台帳に書く）。ponytail は導入時監査のハッシュの照合を続ける」
- **W-18 scripts/README `fork_turns`** 今「独立の期待値の子と plan レビューの子では必須。PROCESS §5.3・§6.6」
  → 新「独立の期待値の子・plan レビューの子・spec の builder check の子では必須。PROCESS §5.3・§6.6・§6.7」
- **W-19 参照の付け替え**（決めたこと 10） 今 scripts/README「マシンごとに 1 回、下の「ターン上限 hook」と「superpowers の版」の導入を済ませておく。」／README「版の固定と導入は [scripts/README.md](./scripts/README.md)「superpowers の版」」／START_HERE「版と導入は `scripts/README.md`「superpowers の版」。」／POINTER_CLAUDE「〔PROCESS §11.3。superpowers の版で変わる〕」
  → 新: scripts/README は「superpowers の版」を「背骨の写し」に、README と START_HERE は「背骨の版（アダプタ）」と「背骨の写し」に替える。POINTER_CLAUDE は「〔PROCESS §11.3。backbone の印の間で、正本はアダプタ〕、背骨の確かめ（check-backbone）」に替える
- **W-20 GLOSSARY 体系用語**（新規複製だけ。札にしない） 今「| 変更の種類 | 新機能 / 変更 / 段階移行 / 統合。種類ごとに必須の要素がある。PROCESS §6.7 |」（この行の次に 4 行足す）
  → 新「| 背骨 | 工程（spec → plan → 実行 → 締め）を回す仕組み。今は superpowers。DECISIONS STD-K |」「| 契約 | template が持つ、superpowers に無い規約（STD-K の決定の一覧）。今は PROCESS |」「| アダプタ | 契約の段と superpowers の版の対応・前もっての答えの正本・依る本文の一覧。project_template の `backbone/adapter-<版の名前>.md` |」「| エンジン | 上流のファイルだけで組み立てた superpowers の固定の写し。各マシンの `<写し>/<版の名前>/`。合っているかは check-backbone が確かめる |」

**新設**（今の文なし）: `backbone/adapter-6.4.1-tp.1.md`・`backbone/prompts/plan-review.md`・`backbone/prompts/spec-builder-check.md`・`backbone/MANIFEST-6.4.1-tp.1.tsv`・`backbone/build`・`backbone/make-manifest`・`backbone/adopt-6.4.1-tp.1.tsv`・`backbone/local/6.4.1-tp.1/`（T1 から移す）、`scripts/check-backbone.mjs` とそのテスト（`scripts/test/`）、`plugin-updates`（置き場は builder）、`archive/superpowers-7.0.0.tar.gz` と `archive/SHA256SUMS`・`archive/README` の行。版の記録（書き戻しではない）: CHANGELOG の v4.7 の節と当て札、VERSION、docs/TEMPLATE_LEARNINGS（切り替えで観測したこと。マシンごと）、docs/HANDOFF（A-07 を閉じる）
