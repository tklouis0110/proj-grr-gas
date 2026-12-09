# __PROJECT_NAME__ — 開発の入口（コードのみ repo）

この repo は**コードのみ**。仕様（指示書）と spec・plan は second-brain vault 側にある。
`CLAUDE.md`（Claude Code）と `AGENTS.md`（Codex / OpenCode）は同じ本文（PROCESS §9.1）。
このセッションは **controller（= ARCHITECT）**。実装の委譲は superpowers の subagent-driven-development が行う。
**controller から dispatch された子（implementer・reviewer・plan レビュー・期待値の子など）なら、本書に従わない。渡された brief だけに従い、vault には書かない。**

## vault の場所

- 背骨の確かめと同じ組で走らせる pending-work（下の「工程」）が `pending-work: vault <場所>` の行で出す場所を使う。以下、この場所を `<vault>` と書く（接続先が `tklouis0110/vault` のものだけを pending-work が認める。探す場所の一覧は pending-work の中にだけある）
- クラウド実行時（判定は環境変数 `CLAUDE_CODE_REMOTE` が `true` であること。最初のツール呼び出しで `echo "$CLAUDE_CODE_REMOTE"` を見る。Codex・OpenCode と手元の Claude Code では空）: ワークスペースに追加された `vault` repo を `<vault>` とする（Projects のスレッドでは `/home/user/vault`。`git -C <vault> remote get-url origin` が `tklouis0110/vault` を指すことを確かめる。pending-work は走らせない）。クラウドで追加で守ることは下の「クラウド実行時（Projects のスレッド）」

**見つからない場合**（vault の行が無い・「vault が見つからない」「vault が 2 つある」と出た・pending-work が無い）: 代替探索・新規作成・推測で進めない。**停止してユーザーに尋ねる。**
起動位置はこの repo の直下（親フォルダから起動しない。PROCESS §9.4）。

## 読む順

- **継続セッション**: 最初に `git status --short`（この repo）を見て、pending-work が `<vault>` を出したら、次の呼び出しで `git -C <vault> status --short -- projects/__PROJECT_NAME__/`（vault はこのプロジェクトの分だけ）を見て、
  MASTER の「現在地」と食い違わないか確かめる（締めを飛ばしたセッションの痕跡。並列の phase では他の phase の行と未コミット分を除いて見る。オーナーが記入中の用紙〔`specs/*-brief.md`。PROCESS §6.7〕の未コミットも除く）。
  そのうえで MASTER の「現在地」と「未解決事項」のみ。ただし `<vault>/projects/__PROJECT_NAME__/plans/_RUNS.md` で、自分の phase の plan（spec・plan の作成中はその spec）を `plan` 欄に持つ最後の Run 行の一言が `問い: ` で始まり、その後に同じ問いの `Asked:` が無ければ、その問いが未決なので最初に聞き直す（`_RUNS.md` が無ければ何もしない）。用紙（PROCESS §6.7）の問いは、用紙のパスを `plan` 欄に持つ Run 行で同じに拾う（並列の phase では、MASTER「現在地」で他のトラックの行が指す用紙の Run 行を除く）。着手箇所に必要な文書だけを都度 read する
- **初回 / 仕様が変わったとき**: MASTER → PROJECT → ARCHITECTURE → PATTERNS → PROCESS → CLAUDE
  （本番なら続けて ARCHITECTURE_WEB → PATTERNS_WEB）
- **DESIGN_TOKENS** は UI を触るときだけ
- **ゲート判定時**: PROCESS §6。**spec・用紙を書くとき**: PROCESS §6.7。**plan を書くとき・回すとき**: PROCESS §2・§5・§6.6・§6.8・§10・§11（要素の表を持つ plan は §6.7 も）

矛盾時の優先: 要素ごとの正本は PROCESS §6.7 の表。まだ 1 か所に寄せていない重なりでは **CLAUDE > ARCHITECTURE(_WEB) > PATTERNS/PROCESS > PROJECT**（書き戻しで触れたら §6.7 の表の置き場へ寄せる）

## 工程（superpowers。PROCESS §2）

- **背骨の確かめ**: 最初のツール呼び出しで（読む順の `git status` と同じ呼び出しでよい）`node <写し>/check-backbone.mjs --harness <名前>` を走らせる（`<写し>` は Windows `C:/Dev/superpowers-tp` ／ Mac `/Users/tklouis/Developer/superpowers-tp`。`<名前>` は自分のハーネスの `claude`・`codex`・`opencode`）。0 以外なら止まって報告する（S5）。0 でも `--` で始まる行（プラグインの更新の差・古い確認など）は最初の報告に 1 行で添える。ファイルが見つからなければ推測で進めず止まって聞く。クラウド実行時（上の「vault の場所」）は走らせず、報告に「背骨は未確認」と書く。同じ組の別のツール呼び出しで（シェルでつながない）`node <写し>/pending-work.mjs --project __PROJECT_NAME__` も走らせ、`-- 未処理:` の行は最初の報告にそのまま添える（終了コードは常に 0 で止めない。`pending-work.mjs` が無ければ vault の場所が分からないので、止まって聞く（上の「vault の場所」）。クラウド実行時は走らせず「未処理は未確認」と書く）
- **MASTER の整理**: pending-work の MASTER の行が「整理する」で終わるときは、読む順の問いの聞き直しの次に、整理をそのセッションの最初の作業にする（最初の依頼は後にする理由にならない。オーナーが整理を後にと言ったときだけ後にする）。移し方は MASTER §4 冒頭の引用と §6 の冒頭。§6 を整理したら `MASTER_archive.md` の移した項目の前に `## 整理 <日付>（§6 の残り <件数> 件）` を書き、報告に §6 から外した番号と archive に足した番号を並べる。2 つのファイルだけをパスで指定して vault を commit し、pending-work を回し直す。並列の phase では整理せず、行を報告に添えるだけ（PROCESS §9.3）
- 工程は superpowers のスキルに従う: brainstorming → using-git-worktrees → writing-plans →
  subagent-driven-development または executing-plans（どちらにするかは PROCESS §2.1）→ finishing-a-development-branch
- **止まる・聞くは PROCESS §11**（停止の基準・確認の時点・質問の資格）。時間や回数を理由に止まりや質問を外さない。止まるときは Run 行を書く（区切りの止まりは締めの 5、問いの止まりは下の「問いの止まり」。PROCESS §11.5）
- **spec と plan の置き場は vault**: `<vault>/projects/__PROJECT_NAME__/specs/`・`plans/`（スキルの既定 `docs/superpowers/` を上書きする）
- **spec（小さな変更はチャットの設計）には PROCESS §6.7 の要素の表と書き戻しの節を載せ、承認の直後（writing-plans・実装の前）に controller が書き戻す**（PROCESS §6.7）
- plan には PROCESS §2.2 の追加規約を載せ、実行の前に dry-run する（節目の phase の plan は承認の前に。PROCESS §2.2）。dispatch のたびに Global Constraints を task-brief と別に渡す（PROCESS §2.2）
- Review Focus を書く前と不具合調査の着手時に `vault-search` に `<vault>` を渡して全プロジェクトの LEARNINGS と `AI/Lessons` を引き、行に出典パスを添える（PROCESS §10）
- **subagent-driven-development または executing-plans の最終レビューが clean になったら、作業フォルダを消す前に** ledger を `<vault>/projects/__PROJECT_NAME__/plans/<plan名>.ledger.md` に保存する（何を LEARNINGS・MASTER に写すかは PROCESS §3.2）
- 完了を名乗る前に `bash scripts/verify.sh` を 1 回走らせ、出力を示す（PROCESS §9.2）

<!-- backbone:start — この印の間の正本は project_template のアダプタの前もっての答えの節。手で直さず、アダプタから丸ごと写す（check-backbone がマシンの写しと行末を除いてバイト単位で比べる） -->
**superpowers の止まりへの前もっての答え**（PROCESS §11.3 で「前もって答える」としたものと、§11.4 の並列だけ。ユーザーの指示としてスキルより優先する）:

- **writing-plans の Execution Handoff**: 実行方法は聞かず PROCESS §2.1 で決める。節目でない phase では plan のレビューを待たず、PROCESS §6.6 の plan レビューの子で代える（**brainstorming の HARD-GATE** の plan レビューも同じ）。節目の phase では待つ
- **finishing-a-development-branch**: 節目でない phase で、最終レビューの残り（Critical・Important）が 0 なら、メニューを出さずに「ローカルで merge する」を選ぶ（番号で選ばない。メニューにローカル merge が無い〔detached HEAD など〕ときは選ばずに止まって聞く。問いの止まり）。基準ブランチは plan の冒頭に書いた phase の作業ブランチ（本番ブランチではない）。ローカルだけのブランチでは `git pull` を飛ばす。push・PR・本番ブランチへの反映は節目で聞く。節目の phase では（並列の phase は下の「そのまま」）、最終レビューの残りが 0 でもメニューを出して止まる。本番ブランチ（plan の冒頭に書いた phase の作業ブランチでないもの。main・master など）への merge は、ローカルでも、push・PR と同じく、その操作を名指しして聞いた問いへの答えか、オーナーがその操作を名指しした指示を受けてから行う。問いを出す前の「残りを進めて」「続けて」は、この答えにならない。並列の phase（PROCESS §6.6）では、最終レビューの残りが 0 なら、メニューを出さずに「そのまま」を選び、phase の作業ブランチの取り込みも節目で聞く
- **using-git-worktrees** の worktree の同意（Step 0）と、subagent-driven-development・executing-plans の Setup の **main・master で始める同意**: 下の local 枠が指す vault の節（worktree を切るか、main・master で回すか）に従い、聞かない。local 枠が何も指していなければ worktree を切る。基準のテストが赤のときは、スキルどおり聞く
- **並列**: 調べもの・plan レビュー・独立の期待値の子・reviewer・design-review など、状態を共有しない独立した課題は **dispatching-parallel-agents** で同時に出す。実装は、PROCESS §11.4 の条件を満たす task に限り、subagent-driven-development の「implementer を並列に出さない」に代えて同時に dispatch する。実装の並列（作業ツリーを分けるもの。A判定の N 本も）は雛形 repo（project_template）の scripts/README の段 ⑤ が成立したハーネスだけ（未観測なら順に回す。この PC の hook の写しの版は、同じ README「ターン上限 hook」の確認で確かめる。1 回目の観測と hook の写しの版は PROCESS §11.4）。読むだけの並列は ⑤ を待たない（PROCESS §11.4）
<!-- backbone:end -->

## セッション運用

**作業単位 = 節目の phase まで**（PROCESS §6.6）。plan が終わるたびに締めの 1〜5 を済ませ、節目でない phase では、PROCESS §6.6 の 2 つの条件（出口指標が緑・前の plan の最終レビューの残りが 0）を満たせば止まらずに次の plan へ進む。次を検知したら、締めの 6 まで行って停止する（区切りの止まり）。

- 節目の phase が終わった
- 前の plan の最終レビューの残り（PROCESS §6.6。確認点の役の CRITICAL を含む）がある、または phase の出口指標の赤が PROCESS §7 の回数に達した
- ユーザーが無関係な別作業を始めようとしている
- **同じ論点でのやり直しが PROCESS §7 の上限に達した**

**問いの止まり**: PROCESS §11.1 の事前の基準に当たる問い・判断が出たら、`<vault>/projects/__PROJECT_NAME__/plans/_RUNS.md` に Run 行（一言を `問い: ` で始めて書く。答えが来る前にセッションが切れても、次のセッションが読む順で拾う）を足し、そのパスだけを指定して vault を commit し〔用紙の問いは用紙も。PROCESS §6.7〕、まだ見せていない Ruling と事後確認の一覧を添えて問いを出す（PROCESS §11.2 の書き方・§6.6）。答えを使わない作業があれば先に進める。答えが来たら、その場で `Asked:` を足して `_RUNS.md` だけをパスで指定して commit し（同じく、用紙の問いは答えの入った用紙も）、同じセッションで続ける（Run の start は答えの時刻。締めの 1〜4・6 は行わず、plan が終われば 1〜5）。

区切りで止まるときの報告: 止まった理由（PROCESS §11.5 の分類）・まだ見せていない Ruling と事後確認の一覧・未決の問い・push を待つ commit・MASTER 更新 / LEARNINGS 追記（有/無）/ commit `<hash>`。→ セッションを切ることを推奨します。
次のセッションへの引き継ぎは MASTER「現在地」が持つ。起動用のプロンプトを別ファイル（`NEXT_SESSION.md` など）に書くなら、それを読んだセッションが読み終えた時点で削除して commit する（中身は git に残る）。
探索が行き止まりなら `/rewind` を提案する。`/clear` `/compact` `/rewind` `/new` は**ユーザーが入力するコマンド**で、AI は実行できない。
親セッションのモデル・effort は開始時に決め、途中で切り替えない。
ユーザー側: コンテキスト率が PROCESS §7 の暫定値を超えたらセッションを畳ませる（controller はその値を読めない）。同じ phase は次のセッションで続ける。

## クラウド実行時（Projects のスレッド）

`CLAUDE_CODE_REMOTE` が `true` のときだけ読む（上の「vault の場所」）。手元のセッションでは読まない。Projects では 1 スレッド = 1 つの controller で、スレッドごとに別の clone・作業場所を持つ。

1. **起動の報告**: 背骨の確かめと pending-work は走らせない（写しが無い）。最初の報告に「背骨は未確認」「未処理は未確認」と書き、superpowers のスキル（subagent-driven-development・writing-plans）が読めるかを 1 行添える。読めなければ止まって報告する（S5。PROCESS §11.1）。子がツールを 1 回以上呼んだ後に（hook はツールの呼び出しで数える） `ls "${TMPDIR:-/tmp}/claude-subagent-cap/"` で `a-<agent_id>` があるかを見て、次の報告に hook の発火の有無を 1 行添える。無ければ子を出すのをやめて止まって報告する（reason `env`。ターン上限が掛かっていない）
2. **1 スレッド = 1 phase = 1 ブランチ = 1 PR**: phase の作業ブランチで回し、節目で PR を出す。main（本番ブランチ）への取り込みは、手元と同じく、その操作を名指ししたオーナーの指示か答えを受けてから（上の「前もっての答え」）。並列の phase（PROCESS §6.6）は別のスレッドで回し、取り込んだ後の `verify.sh` は main の CI か統合のスレッドが回す
3. **ledger の回収**: スレッドの作業場所はスレッドとともに消え、`.superpowers/`（git 管理外）も消える。plan を閉じたら締めの 2 の保存を必ず行い、締めの 5 で vault とこの repo の作業ブランチを push する。区切りでも問いの止まりでも、vault に書いて push していない分を残してスレッドを終えない
4. **vault の書き手**: 番号を採る文書の書き込み（MASTER §6・DECISIONS の G-*・ADR）は、Project の指示で指定した 1 つのスレッドだけが行う。指定が無ければ、書く前に止まって聞く（S5）。ほかのスレッドは追記だけのファイル（LEARNINGS・`_RUNS.md`・自分の plan と ledger）と MASTER §4 の自分のトラックの行だけを書く。`_RUNS.md` の `Run <n>` は、書く直前に `git -C <vault> pull --rebase --autostash` してから最大の次を採り、その場でパス指定の commit と push をする。どの書き込みも push の前に `git -C <vault> pull --rebase --autostash` する（PROCESS §9.3）
5. **止まりと問い**: PROCESS §11.1 の基準に当たる止まり・問いは、スレッドで問いを出して答えを待つ（Run 行の扱いは手元と同じ）。plan・spec の確認点の子の雛形（背骨の写しの `prompts/`）が無いときの扱いは PROCESS §6.6〜§6.8
6. **データ越境**（PROCESS §2.2）: クラウドは社外の実行環境。原本（帳票・Excel・DB の抜き出し）、固有名詞（顧客名・仕入先名・製品型番）、実値（単価・原価・数量）を使う task はクラウドで回さない。plan に載った時点で止まって聞く（S2）。「手元の Claude Code で回す」だけでは越境は解けない（手元も外部 API で動く格）。匿名化するかローカルで動く格にするかは §2.2 の分類に従う。匿名化したフィクスチャで足りる task だけを回す
7. **手元でしか回せないもの**: Excel の実機・Mac 固有の道具・PC ごとに許可した DB・背骨の保守（check-backbone・eval-gate・superpowers-tp）は手元で回す。当たったら止まって報告する（reason `env`）

## 締めの手順

1〜5 は plan が終わるたびに、6 は区切りで止まるときだけ行う（問いの止まりでは行わない）。

1. 実装差分があれば整形（Claude Code: code-simplifier ／ Codex: PROCESS §8.1 の明示依頼）→ **verify を再実行** → PROCESS §8.1 のチェックで目視。並列の組を閉じる前は整形しない（組を閉じてから。PROCESS §11.4 の検査 7）
   （テスト未整備の領域と、ユーザーがセッションを畳むよう求めたときは省略し、次のセッションの冒頭に回す。PROCESS §8.1 の順を崩さない）
2. subagent-driven-development または executing-plans で plan を回したなら、`<vault>/projects/__PROJECT_NAME__/plans/<plan名>.ledger.md` の**保存ファイルがあることを確かめる**（`Delegated:`・`Parallel:`・`Parallel-close:`・`Oracle:` の行も）（無ければ `git log` から分かる範囲で書き起こす）。
   plan を閉じたら `<vault>/projects/__PROJECT_NAME__/tasks/_LEDGER.md` へ task ごとに 1 行 append する。L1 の Ruling で要素 3〜6（PROCESS §6.7）の中身が変わったものと、plan で決めた要素 7 は、正本へ書き直す（語彙と「不可逆層（L2境界）」は PROCESS §3）
3. MASTER「現在地」を**上書き更新**（MASTER §4 冒頭の引用に従う。引用は消さない。並列の phase では自分のトラックの行だけ。PROCESS §9.3）。実 DB や外部に書いた作業は git に出ないので、書いたその場で現在地を書き直しておく（締めを待たない）
4. `<vault>/projects/__PROJECT_NAME__/LEARNINGS.md` へ、**git に残らない事実があるときだけ** append（何を書くかは LEARNINGS「書く価値があるもの」と PROCESS §3.2。無ければ書かない。`>>` ／ `Add-Content -Encoding UTF8`。Edit で全文を読み込まない）
5. commit（止まるときは先に `<vault>/projects/__PROJECT_NAME__/plans/_RUNS.md` に Run 行を足す。PROCESS §11.5）
   クラウド実行時は、commit の後に vault とこの repo の作業ブランチを push する（push しないとスレッドの作業場所と一緒に消える。下の「クラウド実行時」の 3）
6. （区切りで止まるときだけ）ユーザーがセッションを切る（Claude Code `/clear`、Codex `/new`）

## 委譲（PROCESS §2 が正）

- **vault の探索は `vault-search`、検証（テスト・lint・型チェック）は `verify`** サブエージェントに委譲する
  （テスト整備前は lint・型チェックのみ）
- 本体では**実装対象の仕様そのもの**を read する（要約でなく現物）
- **設計は委譲しない。実装の委譲は subagent-driven-development で**（4 つの条件と、満たさない task を別の plan にすることは PROCESS §2.1。G2 の対象モジュールの再判定は §2.4）。
  条件を満たさない task の plan は executing-plans で自分が実装する
- controller が dispatch する子（implementer・reviewer・plan レビュー・期待値の子・役の子・挑戦の子）のモデルは dispatch のたびに格を明示する。格 → モデルは vault の `AI/Context/ROLE_BINDING.md` §8.2、reviewer 席（task のレビュー・最終レビュー・plan レビュー）に置けるモデルは §8.1 の 4（採用線を通過したものだけ）
- サブエージェントのターン上限は hook が機械的に掛ける。設置状態と確認方法は PROCESS §2.5

## その他のルール

- **作業前に vault の HEAD を確認する**（`git -C <vault> log -1`）。pull は起動前に人が行う（Codex はサンドボックス内で pull できない）
- 指示書は勝手に書き換えない（PROCESS §2.4 が書かせる ARCHITECTURE §4 の行、G-* のエントリ、設計の書き戻し〔PROCESS §6.7 の時点のもの〕は除く）。迷いは MASTER「未解決事項」、確定判断は DECISIONS.md
- **指示書をこの repo に複製しない。** 正本は vault 側（DECISIONS STD-F）
- vault の `HUMAN/`・`_archive/`・他プロジェクトは触らない（読み取り専用／対象外。vault-search の LEARNINGS 横断検索は読むだけ）

<!-- local:start — このプロジェクト固有の道しるべ（毎セッション読ませたい数行だけ。本文は vault に置く）。本書を template の新しい版で置き換えるときも、この印の間は残す -->
<!-- local:end -->
