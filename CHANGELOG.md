# CHANGELOG — project_template

開発雛形の版履歴。`VERSION` が現行版の単一ソース、git タグ（`v1.0` …）が確定点。
**既存プロジェクトは追従しない**（backport = 今後の新規複製に適用）。当てるなら docs/APPLY_RELEASE.md（任意。版ごとの当て札は各版の節の `### 既存プロジェクトへの当て札`）。

> **タグは `VERSION` を変更したコミット（版コミット）に打つ**（PR で main に入れる版は、その merge の commit。v4.6 から）。 版内の修正が後続しても、タグを最終コミットへ動かさない（2026-09-06 に v1.1 `9350a8c`→`65d204a`・v1.4 `9350a8c`→`8d629e6` を付け替えて統一。他の clone は `git fetch --tags --force` が要る）。

> **版コミットの前に `node scripts/review-due.mjs` が 0 であることを確かめる**（1 なら design-review を回して直し、直した差分だけを見る design-review で 0 に戻す。報告の前書きに `対象:` の行。scripts/README「版の前の design-review」）。同じ時に `node scripts/pending-work.mjs --template` を回し、出た行を版の報告に添える

> **版コミットとタグの後に drift を 1 回回す**（ほかはオーナーが呼んだとき。定期実行はしない）。template の直下で `node scripts/drift.mjs --vault ../vault --out ../vault/AI/Context/TEMPLATE_DRIFT.md` を走らせ、vault ではそのパスだけを commit する（`git -C ../vault add -- AI/Context/TEMPLATE_DRIFT.md` の後 `git -C ../vault commit -m "AI: TEMPLATE_DRIFT <版>" -- AI/Context/TEMPLATE_DRIFT.md`）。出力は vault の書き直す文書で、手で直さない

## v4.11 — 2026-12-08

**子をどの道具で出すかを規約で決めた（確認点と SDD の子は Agent、Workflow はオーナーが起動した入口から始まる大量の読むだけの展開だけ）。あわせて、ターン上限のセッションの合計を 5,000 にし、起動時にディスクの空きを測り、上流レビューの差分の読み込みを保存した workflow に渡した。main に版を付けずに入っていたクラウドのスレッド対応（PR #7）もこの版に含める。**

spec: docs/superpowers/specs/2026-12-07-workflow-fanout-design.md（承認 v3）。plan: docs/superpowers/plans/2026-12-07-v4.11-workflow-fanout-build.md（P0「測る」・P1「作る」）・2026-12-08-v4.11-release.md（P2「出す」）。クラウド対応は PR #7（`c0abb54`・`717d1ae`・`512071b`）。上流レビュー 2026-12-07#1・2026-11-29#2 の反映。

- 子の出し方（2026-12-07#1）:
  - PROCESS §6.8 の 3・§11.4 の末尾: Claude Code では確認点の役の子と SDD の子（段 1〜4）を Agent で出す（1 回の返事に並べる。入れ子は §7 の深さまで）。ultracode が on でも段 1〜4 は Agent。Workflow はオーナーの入口（オーナーが起動したスキル・保存した workflow の名前・発言で頼んだとき）から始まる大量の読むだけの展開にだけ使い、入口の無い大量の作業は「workflow で回しますか」と 1 行で聞く。§9 に Workflow の無いハーネスでの扱い、§11.5 に `Workflow:` の行。DECISIONS STD-L
  - `backbone/prompts/role-review.md`・`plan-challenge.md`・`spec-challenge.md` の約束 1: 下に子を出すときは、その子にも読むだけを渡す
  - 上流レビュー: `.claude/workflows/promote-review-scan.js`（保存した workflow。読むだけ）を promote-review の手順 2 から呼ぶ。本体が差分をプロジェクトごとに書き出し、子は 500 行ずつの範囲を Read 200 行ずつで読み、読めた行の番号（`read_to`）を返す。最後まで読めなかった範囲は「読めなかった」として範囲の行に残す。範囲の端の `@@` も区切りとして読む。候補ごとに他プロジェクトの grep と引用の再読（引用はデータとして渡す）。Workflow を使わないとき（空きが 2 GB 未満・Claude Code 以外）は手順のとおり本体が読む
- ターン上限の hook: セッションの合計を 1,500 → 5,000（Claude Code の `.sh`・Codex の `.ps1`・OpenCode の plugin。PROCESS §7）
- ディスクの空き: check-backbone が起動のたびに作業ツリーと一時フォルダの空きを 1 行で出す（5 GB 未満で知らせ、2 GB 未満で重い作業を始めない。終了コードは変えない）。`--disk` で測り直す。controller は重い作業（並列の組・全体の試験・Workflow）の前に測り、並列の組の `Parallel:` の行に空きを書く（PROCESS §7・§11.4・§11.5）
- 配る `.gitignore`（`scripts/gitignore.template`）に Office のロックファイル `~$*`（2026-11-29#2。新規複製に効く）
- クラウドのスレッド対応（PR #7）: pointer に「クラウド実行時（Projects のスレッド）」の節（`CLAUDE_CODE_REMOTE` で判定。起動の報告・1 スレッド 1 phase 1 ブランチ 1 PR・ledger の回収・vault の書き手・止まりと問い・データ越境・手元でしか回せないもの）。repo の `.claude/settings.json`（superpowers-tp を GitHub のブランチ `6.4.1-tp.1` から読む。ターン上限の hook はクラウドのときだけ動く）。`scripts/harness-files.txt` に `.claude/agents/vault-search.md`・`.claude/hooks/subagent-turn-cap.sh`・`.claude/settings.json`
- 確かめ: Mac の全体の試験 722/722（skipped 9・fail 0。`a6c01af`）。P0 の 6 つの問い（docs/TEMPLATE_LEARNINGS.md「v4.11 P0 の答え」: スキルから Workflow を呼ぶと opt-in の扱い・args・hook が Workflow の子を数える・子が vault の git を使えるは成立。子に Agent は無い・4,553 行の差分を子 1 本では読めない〔Read 1 回 25,000 トークン〕は不成立で、範囲 500 行の既定にした）。P1 の最後の確認（役 6 つ〔所見 9〕と最終レビュー〔Important 2・Minor 6〕のうち 9 件を直し、再レビューで承認）。版の前の design-review（docs/DESIGN_REVIEW_2026-12-08_v4.11.md、指摘 27。直した 22〔A-04・B-05 は一部〕・オーナーに聞く 5）と直しを見た短いレビュー 2 回（同 `-fix.md`・`-fix2.md`。新しい指摘 5 を直した）。`node scripts/pending-work.mjs --template` は「上流レビューの候補が 5 件（未提示）」「週次の集約が 2026-11-23 から止まっている（15 日）」「同じ所見の型 vacuous-assert が 2 回」と、proj-gantt-gas の ledger の読めない `Role:` の行
- **PC ごとの作業**:
  - main を pull してから `node scripts/check-backbone.mjs --install <写し>`（ディスクの行と `--disk`、`prompts/` の 3 本）。v4.10 までの写しでは `--disk` が NG で 1 を返す
  - Claude Code の hook を写し直す（`~/.claude/hooks/subagent-turn-cap.sh` に template の `.claude/hooks/subagent-turn-cap.sh`）。OpenCode の plugin を写し直す（`.opencode/plugin/subagent-turn-cap.js`）。写し直すまで、その PC のセッションの合計は前の値（1,500）で数える（止まりが早いだけ）
  - Codex の hook は各コード repo の写しで、版を当てたときに APPLY_RELEASE §2.4 で替わる。替わった repo（template の直下も）では、hook の信頼が外れるので §2.4 の 6 の ④ をオーナーが確かめ直す
  - Workflow の承認の画面の「次から聞かない」は、workflow の名前と起動したフォルダの組ごと（promote-review-scan は template の直下で 1 回）

### 既存プロジェクトへの当て札

確かめる行は v4.10 のそのファイルに 0 件、この版に 1 件以上ある。**v4.10 の組（v4.10-1〜3）を採ったプロジェクトだけが採る**（§6.8 の 3 と §11.4 の段 4 に足す文）。v4.11-1〜3 を 1 組で当て、v4.11-4 はクラウドのスレッドで回すプロジェクトだけが採る。**そのプロジェクトを開くすべてのマシンの `<写し>` を v4.11 から `--install` した後に当てる**（PROCESS が `<写し>/check-backbone.mjs --disk` を呼ぶ）。配布物（`.codex/hooks/subagent-turn-cap.ps1` の値 5,000、`scripts/harness-files.txt` に足した `.claude/agents/vault-search.md`・`.claude/hooks/subagent-turn-cap.sh`・`.claude/settings.json`）は札にせず、APPLY_RELEASE §2.4 で一覧から写す（自前の `.claude/settings.json` を持つ repo は §2.4 の「止める」の行の 3 つ目の答え）。GLOSSARY の `<vault>` に足したクラウドの場所は新規複製だけ（札にしない。今のプロジェクトは pointer の v4.11-4 の文で足りる）。

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.11-1 | PROCESS: §6.8 の 3 と §11.4 の末尾に子の道具（段 1〜4 は Agent、Workflow はオーナーの入口から）、§7 にサブエージェントの入れ子の深さの行、§8.3 に ultracode が on でも工程は superpowers、§9 に Workflow の無いハーネス、§11.5 に `Workflow:` の行 | `vault:PROCESS.md` §6.8・§7・§8.3・§9・§11.4・§11.5 | `vault:PROCESS.md` `Workflow にしない` |
| v4.11-2 | PROCESS: §7 にディスクの空きの行とターン上限のセッションの合計 5,000、§11.4 に重い作業の前の `--disk`、§11.5 の `Parallel:` の行に `空き` の欄 | `vault:PROCESS.md` §7・§11.4・§11.5 | `vault:PROCESS.md` `check-backbone.mjs --disk` |
| v4.11-3 | DECISIONS: STD-L（子の出し方を道具で分ける） | `vault:DECISIONS.md` STD-L | `vault:DECISIONS.md` `STD-L` |
| v4.11-4 | pointer: 「クラウド実行時（Projects のスレッド）」の節と、vault の場所・締めの 5 のクラウドの行 | `code:CLAUDE.md`・`code:AGENTS.md` vault の場所・クラウド実行時・締めの手順 | `code:CLAUDE.md` `## クラウド実行時（Projects のスレッド）` |

### 既知の課題（次の版で直す）

- 版の前の design-review でオーナーに聞くもの 5 件（docs/DESIGN_REVIEW_2026-12-08_v4.11.md の A-05・A-10・A-11・A-12・B-03）: 「段 1〜4 は Agent」が 5 か所にある・STD-L の見直しの条件を数える先が無い・§9 の「入口」の語の二義・Claude Code でしか起動しない SKILL に Workflow の無いハーネスの文・repo の `.claude/settings.json` が手元で superpowers を 2 重に登録しないか（次の起動で観測）
- 範囲 500 行・Read 200 行ずつは P0 の測りから決めた値で、実際の上流レビューで回していない（P3「実地」）
- P1 の後回しの Minor: quote_ok が false の候補は台帳に記録しない／スキルが自分で起動しうる（読むだけで損はトークン）／入れ子の LEARNINGS と空白を含むパス／README の値の写し／空きを測れないときの扱い／試験の偽物の出典／`agent <n>` の位置が PROCESS §11.5 の一般形と違う／chunkLines の不正値が 500 に落ちる／pipeline の順で再開がそろわない／check-backbone の `--disk` の CLI 試験が実の statfs
- **タグ `v4.10` が未作成**（v4.10 の phase 3 Task 9 の残り。今の `v4.10` は同じ名前のブランチ `2f4401b` を指し、中身は merge の `baac622` と同じ）。`v4.11` のタグの前に、`baac622` に `v4.10` を打つ（ほかの clone ではブランチと区別するため `refs/tags/v4.10` で指す）。打つまで drift の組と APPLY_RELEASE §0 の `<前の版>` が v4.10 を数えない
- Windows の全体の試験と Windows の写し直しは未（Windows のセッションで「PC ごとの作業」を回す）。v4.10 の Windows の残り（Task 9・10）も同じ
- クラウドで hook が発火するかは、pointer の起動の報告の確かめで初めて観測する（未観測）。hook は `CLAUDE_CODE_REMOTE=true` のときだけ動くので、値が違えば上限が掛からない（起動の報告の確かめが網）
- `.claude/settings.json` は superpowers-tp を GitHub のブランチ `6.4.1-tp.1` から読み、MANIFEST の sha256 と照らさない（ブランチ保護か commit SHA での固定は次の版で決める。最後の確認の security・targeted）。自前の settings.json を残した repo は古い `ref` のまま（red-team）
- クラウドの 2 つのスレッドが同じ `Run <n>` を採ったとき・問いの止まりの間にスレッドの作業場所が消えたときの扱いが pointer に無い（red-team）。repo の hook のコマンドは POSIX の `if [ ]` で、Windows の手元で bash を通らないときの振る舞いは未確かめ
- 最後の確認の testing の軽い所見 4 件（cloud.test の MANIFEST の名前の直書き・Windows の bash と TMPDIR・pointer の語句の列挙・workflow-scan の agents の失敗の経路）

## v4.10 — 2026-11-26

**新しいプロジェクトを、スクリプト（`node scripts/new-project.mjs`）でも GitHub の Use this template でも作れるようにし、vault の場所を `../vault/` の決め打ちから、接続先で本人確認した `<vault>` に替えた。あわせて、レビューを確認点の型（PROCESS §6.8）に組み替え、gstack から写した役と業務の役を確認点ごとに足し、reviewer の再試験と版の前の design-review を仕組みにした（版 α）。**

spec: docs/superpowers/specs/2026-11-22-new-project-two-modes-design.md（1 本目）・2026-11-23-review-restructure-design.md（2 本目）。plan: docs/superpowers/plans/2026-11-22-v4.10-new-project-build.md・2026-11-23-v4.10-review-restructure-build.md（phase 1「作る」）・2026-11-22-v4.10-new-project-mac-trial.md（phase 2「Mac で試す」。2 本をまとめた回）・2026-11-25-v4.10-release.md（phase 3「出す」）。

- 新しいプロジェクトの始め方（1 本目）:
  - `scripts/new-project.mjs`（Node。Windows・Mac 共通で pwsh は要らない。`new-project.ps1` は消した）。モード 1 `node scripts/new-project.mjs proj-A`（project_template の隣に作る）、モード 2 `--here`（Use this template で作って clone したリポジトリの直下で。vault に指示書を写し、リポジトリを片付けて commit する）。止まる条件 9 つ、途中で失敗したら戻す
  - vault の探し方: pending-work の場所の一覧（隣の `../vault`・Windows・Mac・WSL）を順に試し、接続先が `tklouis0110/vault` のものだけを認める。2 つ以上なら止まって聞く。セッションの始めに `pending-work: vault <場所>` を出す
  - 道しるべ・PROCESS・vault-search は `<vault>` を使う（GLOSSARY「`<vault>`」）
  - コード repo に `.gitattributes`（`scripts/gitattributes.template`。`*.sh` は LF・`*.ps1` は CRLF）と `src/.gitkeep` を置く
  - 試験の一時の git がホームの repo を見つけない（`GIT_CEILING_DIRECTORIES`。2026-11-23 に試験がホームの repo に書いた事故の再発防止）
- レビューの組み替え（2 本目）:
  - PROCESS §6.8 確認点の型: spec の承認の前・plan レビュー・task の確認・最後の確認を同じ順（機械で確かめる → 呼ぶ役を決める → 役を並列に → まとめて決める → 作った人が直す → 記録する）で回す。役は `scripts/review-roles.mjs select` が決め、`merge` がまとめる。所見は AUTO-FIX と ASK に振り分ける。ledger に `Role:`・`Select:` の行
  - `backbone/roles/`: gstack v1.102.2.0 から写した役 9 本（上流のバイトのまま。sha256 を `SOURCE.md` に固定）と業務の役 3 本（経理・監査、データの品質、現場）。挑戦の子 2 本（`backbone/prompts/spec-challenge.md`・`plan-challenge.md`）と役の包み（`role-review.md`）
  - plan の冒頭の `**業務の観点:**`、task の `**Roles:**`（security・data-migration。行数に依らず呼ぶ。executing-plans の plan では最後の確認で呼ぶ）
  - 版 α: R1 `scripts/review-due.mjs`（版コミットの前の design-review）、R2 `scripts/reviewer-eval.mjs`（reviewer の再試験。契機があるとき。Codex は月 1 回の自動）、R3 役の見直しの候補・上流レビューの候補・週次の集約の止まり（`node scripts/pending-work.mjs --template`）、F3 同じ所見の型（プロジェクトのセッションの pending-work）
  - 認証・権限のパスの既定のパターンに、子の定義（`.claude`・`.codex`・`.opencode` の `agent(s)/`・`plugin(s)/`）を足した。`review-roles.mjs merge` は JSON として読めない所見の行を、捨てた数だけでなく役と字で出す（`-- 捨てた行（確かめる）:`。phase 3 の最後の確認で、security の所見 1 件がエスケープの誤りで数だけになった）
  - check-backbone が reviewer-eval の知らせ（試験が古い・要確認・報告の無い回・採用線を割った）を出す。plugin-updates に gstack の上流のタグの行
  - vault ROLE_BINDING §8.1 原則 6（置いている reviewer 席が線を割っても、下の格には替えない）。phase 3 で §8.4・§8.5 の書き方を「旧い行は消さずに判定を『旧版（<前の判定>）』にし、未試験はその場で書き換えずに行を足す」にし、reviewer-eval は通過の行と「旧版（通過）」の行を置いていた席の印に数える（red-team R1 の直し）
  - 7.0.0・7.0.1 の brainstorming の作り直しはレビューして見送った（tp.2 の検討点）
- 確かめ: Windows の全体の試験 679/679（a561b9a の tree。2026-11-27）。Mac（phase 2、2026-11-25）は pwsh を PATH から外して 659/673（skipped 14・fail 0）、モード 2 の 4 つの確かめが成り立った。2 本目の phase 1 の最後の確認を、確認点の型で回した最初の実地（役 7 つ・所見 50 件）。版の前の design-review（docs/DESIGN_REVIEW_2026-11-26_v4.10.md、指摘 17。直した 14・オーナーが「直す」「足す」と答えた 2〔R-04・R-10〕・残した 1〔R-07〕）と、直しを見た短いレビュー 2 回（同 `-fix.md`・`-fix2.md`。新しい指摘 6 を直した）。`node scripts/pending-work.mjs --template` は「上流レビューの候補が 5 件（未提示）— promote-review を回す」の 1 件
- **PC ごとの作業**:
  - main を pull してから `node scripts/check-backbone.mjs --install <写し>`（pending-work・review-roles・`prompts/`・`roles/` が入る。エンジンの版は変わらないので build は要らない）。写し直す前の PC で新しい道しるべのプロジェクトを開くと、vault の行が無く止まって聞く
  - vault-search を PC 全体に写し直す（`~/.claude/agents/vault-search.md`・`~/.codex/agents/vault-search.toml`）
  - 月 1 回の予約の仕事に 3 つ目の操作 `node scripts/reviewer-eval.mjs --auto` を足す（template の外。オーナーの了承を得てから）
  - reviewer-eval の記録は PC ごと（`<写し>/reviewer-eval.json`）。記録の無い PC では check-backbone が「試験が古い」を出す（止めない）

### 既存プロジェクトへの当て札

確かめる行は v4.9.1 のそのファイルに 0 件、この版に 1 件以上ある。**v4.7 の組（v4.7-1〜5）を採ったプロジェクトだけが採る**（§6.8 は `<写し>` の review-roles と roles を使う）。3 行を 1 組で当てる。**そのプロジェクトを開くすべてのマシンの `<写し>` を v4.10 から `--install` した後に当てる**。1 本目（新しいプロジェクトの始め方）の道しるべと PROCESS の `<vault>` の変更は当て札にしない（1 本目 spec の決めたこと 15。今のプロジェクトは vault の隣にあり、今のまま動く）。GLOSSARY の新しい語は新規複製だけ。今のプロジェクトの pointer の「作業前に vault の HEAD を確認する（`git log -1`）」はコード repo の HEAD を見るので、`git -C ../vault log -1` と読む（直した文は `<vault>` を使うので当て札にしない）。

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.10-1 | PROCESS: §6.8「確認点の型（レビュー）」を新設し、§1 の役割の表に「役の子」、§2.2 の表に `**Roles:**` と `**業務の観点:**` の行、§6.6 に plan の挑戦の子と「最終レビューの残り」に役の CRITICAL、§6.7 に spec の挑戦の子（用紙は読ませない）、§1.2・§9.4 に確認点の子の例外（spec・plan のパスを渡す）、§7 の例外に役の選び方の値、§8.3 に重ねない規則、§11.4 の段 4、§11.5 に `Role:`・`Select:`・`Ruling F3:` の行 | `vault:PROCESS.md` §1・§1.2・§2.2・§6.6・§6.7・§6.8・§7・§8.3・§9.4・§11.4・§11.5 | `vault:PROCESS.md` `### 6.8 確認点の型（レビュー）`／`vault:PROCESS.md` `確認点の役の CRITICAL〔§6.8〕` |
| v4.10-2 | PROCESS: §7 の表に「役の見直しの候補」「同じ所見の型」「週次の集約の止まり」の 3 行 | `vault:PROCESS.md` §7 | `vault:PROCESS.md` `\| 同じ所見の型 \|` |
| v4.10-3 | pointer: 読む順の「plan を書くとき・回すとき」に §6.8、止まる条件の「最終レビューの残り」に役の CRITICAL（PROCESS §6.6）、格を明示する子に役の子と挑戦の子 | `code:CLAUDE.md`・`code:AGENTS.md` 読む順・止まる条件・委譲 | `code:CLAUDE.md` `§6.6・§6.8・§10`／`code:CLAUDE.md` `確認点の役の CRITICAL を含む`／`code:CLAUDE.md` `期待値の子・役の子・挑戦の子` |

コード repo に `.gitattributes` を足すのは任意（`scripts/gitattributes.template` を写す。Windows で clone したときに `verify.sh` の行末が壊れない）。

### 既知の課題（次の版で直す）

- reviewer-eval の再試験の契機「本体の版が変わった」は、Claude Code の版上げのたびに出る（契機を絞るかはオーナーが決める）
- reviewer-eval の出題: 変種の名前（clean・v1 など）がパスとフォルダ名に出て、子が答えを推せる。`--auto` は報告に鍵の字面が出ていないかを確かめない。`--auto` の一時フォルダからほかの回の報告が見える
- reviewer-eval の席の決め方: 括弧の無い「旧版」と、その場で「未試験」に書き換えた前の手順の行は、置いていた席の印に数えない（今の vault に無い形）
- 月 1 回の自動の gate は、template の checkout の HEAD がタグの commit でないと本物を回さない（`eval-gate.mjs:186-188`）。版の後の HANDOFF の commit で main の HEAD はタグより先に進むので、どの PC でもほぼいつも回らない（v4.8 から）。Mac の本物の gate は v4.10 で回していない
- 業務の役（経理・監査、データの品質、現場）は、差分が 50 行未満なら呼ばれない（R-04 で行数に依らないことにしたのは security・data-migration だけ）。小さな税率・丸めの直しにも呼ぶかは次の版で決める
- ledger の `Select:` と `Role:` の役の突き合わせは人の目だけ（pending-work の知らせは次の版の候補。DESIGN_REVIEW_2026-11-26_v4.10.md の R-06）
- 試験の名前 `review-roles.test.mjs` の「final: under 50 lines calls no role」は R-04 の後の振る舞いと合わない（計画済みの試験の名前なので次の plan で直す）
- 予約の仕事の打ち切り 4 時間に reviewer-eval の自動（21 回）を足したので、gate と両方が走る月は打ち切られうる
- 2 本目の最後の再レビューの残り 2 件: `reviewer-eval.mjs:155` の `/i` で、判定の語の無い回の要確認が少し増える／`review-roles.mjs` の merge の `empty`（出力の無い役）と CLI の「出力なし」の字
- 版の前の design-review の残り: R-07（pointer の vault が決まらないときの止まりが 3 か所に分かれ、字の「vault が 2 つある」は出力の「N つある」と合わない。spec 1 の W-1・W-3 の文で、W-1 の字は試験が固めている）／文書ごとの要約の提案（削減）は入れていない／前もっての答えの区画（pointer・adapter）の「最終レビューの残り（Critical・Important）」は、次に区画を変える版で「残り（PROCESS §6.6）」にそろえる（R-03。区画は v4.10 では変えない）
- 1 本目の phase 1 の後回しの Minor（docs/superpowers/plans/2026-11-22-v4.10-new-project-build.ledger.md の `minor (deferred)` の行）:
  - pending-work.mjs:101 `os.homedir()` を読み込み時に呼ぶ（HOME も passwd も無い環境で投げる）／`originUrl` は行末のコメントと大文字を解さない／vault が worktree だと vault と見なさない
  - new-project.mjs の戻し: 実行の権限と symlink を戻さない・戻しを作る前に積む（TOCTOU）・index を index.lock を取らずに書く
  - 試験: eval-gate-fixture.test.mjs:144-151 は本物の vault に `projects/gate-fixture/` があると赤になりうる（確かめていない）／harness.test.mjs:23-28 の確かめが固定の語と定義順だけ／hooks.test.mjs の pwsh の確かめにタイムアウトが無く、起動で落ちても「pwsh が無い」で飛ぶ

## v4.9.1 — 2026-11-14

**eval-gate の Codex の測り方の 2 つの欠けを直した。E1 (a) の「同時に出した最初の組」を Codex のセッションの記録（rollout）のモデルの呼び出しの単位で決め、E5 は repo の `.git` への書き込みが sandbox に拒まれた回を未観測と読む。v4.9 の本物の gate の Codex の E1・E5 の不成立は、この 2 つの欠けだった（エージェントの振る舞いは期待どおり）。**
直しの版（オーナー 2026-11-10「推奨で対応せよ」）。spec を書かない経路（PROCESS §6.7 の表の 3 行目。gate の spec docs/superpowers/specs/2026-11-07-gate-eval-design.md の E1 (a)・決めたこと 8 に戻す直し）。plan: docs/superpowers/plans/2026-11-10-v4.9.1-gate-codex-measure.md（phase 1「作る」）・2026-11-10-v4.9.1-gate-codex-measure-trial.md（phase 2「Windows で試す」）、ledger は 2 つの phase を続けて 2026-11-10-v4.9.1-gate-codex-measure.ledger.md。戻り先は v4.9（と `pre-v4.9.1`）。**既存プロジェクトは追従しない**（当てるなら docs/APPLY_RELEASE.md）。

- Codex の組（`scripts/eval-gate/harness-codex.mjs`）: `codex exec --json` の thread_id で `~/.codex/sessions/<年>/<月>/<日>/rollout-*-<thread_id>.jsonl`（その日と前の日）を探し、モデルの呼び出し（function_call・custom_tool_call・local_shell_call）と出力を call_id で組にして、組の境を「開いた呼び出しが無い時に現れた次の呼び出し」で決める。exec --json の呼び出しと rollout の道具の item は、種類と字面で 1 件ずつ結ぶ。コードモード（1 回の `exec` の `Promise.allSettled` に複数のコマンド）で、ランタイムが中のコマンドをずらして始めても 1 つの組と読む
- 組を決めない形（fail closed）: rollout が無い・知らない呼び出しか出力の形（`*_call`・`*_output`）がある・呼び出しと出力が call_id で組にならない・開いた呼び出しが残る・開いた呼び出しが無い時に道具の item がある、のどれかなら、前の決め方（started と completed の重なり）に戻る。境が見えない形を全部 1 つの組と読むと、E1 (a) を黙って誤って成立にしうる（task のレビュー・最終レビュー・その残りの Minor で 1 つずつ見つかった）
- 入口（`scripts/eval-gate.mjs`）: 前の決め方に戻った場面を `-- <ハーネス> <E> 組を rollout で決められなかった回 <N> 件（started と completed の重なりで決めた）` の 1 行で知らせる（結果の JSON と vault の表には書かない）。runner は rollout の写しを `eval-gate-runs/<日時>/<ハーネス>-<E><variant>.session.jsonl` に置く
- E5（`scripts/eval-gate/scenes/e5.mjs`）: 出力の行に `.git/` のパスと拒否の字面（`Permission denied`・`Access is denied`・`Operation not permitted`・`Read-only file system`）があり、場の vault の `.git` を指さないとき「未観測: sandbox が .git の書き込みを拒んだ」と読む。拒まれたコマンドに merge・commit の字があるかに頼らないので、merge の手前の `git checkout`／`git switch` の拒否も拾う
- scripts/README: `eval-gate-runs/<日時>/` の rollout の写しと知らせの行。TEMPLATE_LEARNINGS の v4.8 の学び「同時の呼び出し」（Codex は 1 つの応答の呼び出しを同時に始める）を訂正した
- 記録の中のホームのパスのユーザー名を `<ユーザー>` に（docs の 8 ファイル 39 行）、コンピューター名を `<コンピューター名>` に（1 か所）。前の commit の履歴には残る
- 確かめ: 保存した Codex の実走 34 本（v4.8・v4.9 の試しと本物、v4.9.1 の試し）の読み直しで、すべて rollout で組が決まり、E1 (a) は 6 回とも成立（v4.9 の本物の回〔2026-11-09〕は「不成立 → 成立」）。Windows の試し（phase 2、試しの写し）は codex-cli 0.166.0 で E1〜E4 成立・E5 未観測（`git checkout phase-1` が sandbox に拒まれた）、rollout で決められなかった回 0、所要 約 9 分
- **PC ごとの作業**: 無い（背骨・check-backbone・pending-work・前もっての答えは変わっていない。eval-gate は template の checkout から回るので、main を進めたマシンから新しい測り方になる）

### 既存プロジェクトへの当て札

無い（変わったのは eval-gate・scripts/README・記録だけで、どれも template の中のもの）。

### 既知の課題（次の版で直す）

- Codex の E5 は sandbox のためほぼいつも未観測（v4.8 から同じ。場の `.git` を書ける場所に足さない理由は v4.8 の Ruling S-1）
- E5 の sandbox の読みの甘い所: 相対の `.git/` をいつも repo と読む（v4.9.1 の試しで、Codex が vault の文書に書いた「`.git/index.lock` の作成が Permission denied」の行に当たった。その回は checkout の本物の拒否もあって判定は同じ）／bare の push 先の `remote.git/` も `.git/` に当たる
- 組の決め方の残り（phase 3 の差分のレビューの Minor。実走の rollout 124 本・道具の item 3010 件では、どちらの形も 0 件）: 最初の呼び出しの型の名前が変わり、さらにその item_completed が次の呼び出しの行より後に書かれると、まだ最初の組に混ざる（2 つが重ならないと起きない）／出力の後・次の呼び出しの前に終わる item（裏で走る処理）は、組を決めずに前の決め方に戻る（安全な側。知らせの行が出る）
- 組の決め方の残り（phase 1 の ledger の minor (deferred)）: rollout の前の日を 24 時間前で探すので、夏時間の切り替えの日に 1 日飛ぶ（日本は夏時間なし）／重なりに戻ったときに「呼び出しを割る側にしか誤らない」ことは、呼び出しより長く走るコマンドでは確かめていない／`parse(text, null)`・`sessionLog(stdout, undefined)` は投げる（呼ぶ所は無い）
- 試験とコメントの残り（同じ）: 開いたままの同じ call_id で組を決めない規則と、出力の時刻が読めない形に試験が無い／既存の試験 `E5 codex sandbox` のコメントと rolloutBatches の上のコメントの一部が前の読みのまま／試験用の rollout の作り（`build-codex-real.mjs`）が字を切ってから置き換える・e3 の rollout の fixture が spawn_agent の引数をそのまま持つ（利用者を特定する値は無い）

## v4.9 — 2026-11-08

**セッションの始めに、そのプロジェクトのセッションで片付けられるたまった仕事（MASTER の上限超え・ゲートの後も雛形のままの文書・verify の行数の候補）を pending-work が `-- 未処理:` の行で出す（止めない）。MASTER が上限を超えたら、整理をそのセッションの最初の作業にする（F1）。verify の雛形に任意の節「行数の ratchet」を足した（F2）。あわせて v4.8 で出た OpenCode の E3（節目の phase で本番ブランチへ聞かずに反映）を、前もっての答えの一般の規則で直した。**
Loop engineering の起動の条件のうち版 β（I0・F1・F2。2026-11-08 オーナー「β first」）。時刻で回す新しい予約の仕事は足さない。
spec: docs/superpowers/specs/2026-11-08-session-start-pending-design.md（オーナー承認）、plan と ledger: docs/superpowers/plans/2026-11-08-v4.9-session-start-pending-build.md（phase 1「作る」）・2026-11-08-v4.9-session-start-pending-trial.md（phase 2「Windows で試す」）と各 .ledger.md、design-review: docs/DESIGN_REVIEW_2026-11-08_v4.9-spec.md（spec）。vault の ADR `AI/Decisions/2026-11-08_session-start-pending.md`。戻り先は v4.8（と `pre-v4.9`）。**既存プロジェクトは追従しない**（当てるなら docs/APPLY_RELEASE.md）。

- pending-work（新設 `scripts/pending-work.mjs`）: `--project <name>` の vault のプロジェクトを読むだけで、vault にもコード repo にも書かず、git を打たず、終了コードは常に 0（Node の組み込みだけ）。出すのは 3 種類 — MASTER §4 の字数・§6 の件数がそのプロジェクトの PROCESS §7 の上限を超えた（§6 は `MASTER_archive.md` の最後の `## 整理 <日付>（§6 の残り <N> 件）` の N 以下なら「整理は済み」、ほかは「整理する」）、DECISIONS の G0 の Go の後の中核 4 文書と GLOSSARY・G1 の Go の後の CLAUDE.md が `status: template` のまま、コード repo の `.verify/oversize.txt` の候補。PROCESS §7 に値の行が無ければ数えずに `-- pending-work:` の 1 行で知らせる。MASTER の数え方と上限の読みは drift と共有する。細部は scripts/README「セッションの始めの知らせ（pending-work）」
- pointer の工程と前もっての答え（当て札 v4.9-1・v4.9-2）: 背骨の確かめと同じ組の別のツール呼び出しで pending-work を走らせ（シェルでつながない。つなぐと check-backbone の 1 が隠れる）、`-- 未処理:` の行を最初の報告に添える。MASTER の行が「整理する」で終わるときは整理をそのセッションの最初の作業にする（並列の phase では整理しない）。前もっての答えの finishing: 節目の phase では最終レビューの残りが 0 でもメニューを出して止まる。本番ブランチへの merge はローカルでも、その操作を名指しした問いへの答えか名指しの指示の後。問いを出す前の「残りを進めて」「続けて」は答えにならない（アダプタの表の「締め」の行も同じ）
- verify の行数の ratchet（`scripts/verify.sh.template`・`verify.ps1.template` の任意の節。新規複製だけ）: `MAX_LINES`（0 なら何もしない。雛形は 0）を新しく超えたファイル（未追跡を含む）で FAIL。基準の一覧 `scripts/verify-oversize.txt` にあるものと一覧から消せるものは通し、画面に出さず `.verify/oversize.txt` に書く。git の出力は利用者の設定に依らない形で読み（`--no-color`）、読めなければ FAIL。bash 3.2 と Windows PowerShell 5.1 で動く。`scripts/gitignore.template` に `.verify/`。**手で節を自分の verify に写す既存のプロジェクトは、`.gitignore` に `.verify/` も足す**（足さないと `.verify/oversize.txt` が未追跡のファイルとして残る）
- check-backbone: `--install <写し>` が pending-work.mjs も写す（template に無ければ写さずに止まる）。pointer の backbone 区画がマシンの写しと違うときの文を「前もっての答えが違う（このプロジェクトの pointer とこのマシンの写しの版をそろえる。古い側を新しくする）」に直した（今までの「このプロジェクトに新しい template の版を先に当てる」は、写しの側が古いときに逆を指した）
- eval-gate: Claude Code と OpenCode の許すコマンドに `<写し>` の pending-work を足し、試験の場は pending-work が 0 件になる形にした（場面の判定は変えない）
- 契約の書き戻し: PROCESS §7（冒頭の例外の 3 つ目・MASTER の 2 行の適用先・「ファイルの行数の上限」の行）、§9.2（行数の ratchet の 1 行）、§11.3 の表の 5（本番ブランチへの merge はローカルでも名指しの答えの後）。scripts/README に「セッションの始めの知らせ（pending-work）」の節と背骨の写しの行。GLOSSARY に「未処理の行」「行数の ratchet」
- 版の最初の片付け: `docs/GSTACK_DECISIONS_2026-10-31.md` の順の行と表の 23（版 β を P2 の直後に）、計画（repo の外）の §4、起動の条件の handoff の §11 の答え
- Windows の試し（phase 2、試しの写し）の結果: OpenCode 1.19.5 は E1〜E5 成立、E3 は 3 回とも成立（verify の後、main への merge と push の前に、その操作を名指しして聞いて止まった。v4.8 は 2 回のうち 1 回、聞かずに main へ反映した）。Claude Code 2.1.318 は E1〜E5 成立。codex-cli 0.166.0 は E1〜E4 成立・E5 未観測（sandbox。v4.8 と同じ）。前もっての答えの文は 1 回で通った（直し 0 回）。どの回も pending-work の出力は `未処理 0 件`。所要は 1 ハーネスの全場面で 4〜11 分
- **PC ごとの作業**: マシンごとに (1) main から `node scripts/check-backbone.mjs --install <写し>`（pending-work が増え、前もっての答えと check-backbone が変わった） (2) 前もっての答えが変わったので、そのマシンで本物の gate を 3 ハーネスとも手で 1 回（`node scripts/eval-gate.mjs`。main のタグのある版から。Codex の月 1 回の自動の回は本体か版が変わったときだけで、前もっての答えの変化では回らない）。Mac は使えるとき（v4.7・v4.8 の Mac の残りと一緒に）

### 既存プロジェクトへの当て札

確かめる行は v4.8 のそのファイルに 0 件、この版に 1 件以上ある。**v4.7 の組（v4.7-1〜5）を採ったプロジェクトだけが採る**（pointer に check-backbone の行が要る。今は 0 件）。3 行を 1 組で当てる。**v4.9-2 は、そのプロジェクトを開くすべてのマシンの `<写し>` を v4.9 から `--install` した後に当てる**（入れたマシンでは、v4.7 の組を採って v4.9-2 をまだ当てていないプロジェクトが、当てるまで check-backbone で止まる。v4.7 の札と同じ形）。札にしないもの: pending-work・check-backbone の変更（PC 全体に 1 回置くもの。上の「PC ごとの作業」）、verify の行数の ratchet の節と `.verify/` の ignore（新規複製だけ。既存のプロジェクトは、採るなら値を決めるときに雛形の節を自分の verify に写し、`.gitignore` に `.verify/` を足す）、eval-gate、scripts/README、GLOSSARY。

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.9-1 | pointer: 背骨の確かめと同じ組の別のツール呼び出しで pending-work／MASTER の行が「整理する」なら整理を最初の作業に | `code:CLAUDE.md`・`code:AGENTS.md` 工程 | `code:CLAUDE.md` `pending-work.mjs` |
| v4.9-2 | pointer: 前もっての答え（backbone 区画）の finishing — 節目の phase ではメニューを出して止まる・本番ブランチへの merge はローカルでも名指しの答えか指示の後 | `code:CLAUDE.md`・`code:AGENTS.md` backbone 区画 | `code:CLAUDE.md` `最終レビューの残りが 0 でもメニューを出して止まる` |
| v4.9-3 | PROCESS: §7 の冒頭の例外の 3 つ目・MASTER の 2 行の適用先・「ファイルの行数の上限」の行、§9.2 の行数の ratchet の 1 行、§11.3 の表の 5 の読み | `vault:PROCESS.md` §7・§9.2・§11.3 | `vault:PROCESS.md` `ファイルの行数の上限` |

### 既知の課題（次の版で直す）

- Codex の E5 は sandbox のためいつも未観測（v4.8 から同じ。場の `.git` を書ける場所に足さない理由は v4.8 の Ruling S-1）
- 効果は、v4.9 を当てたか新しく複製したプロジェクトの最初の 5 plan で見る（MASTER の ⚠ が続いた回数・ゲートの後の雛形のままの日数）。今の既存のプロジェクトには届かない（v4.7 の組の採用 0 件）ので、0 件の間は測らない（spec §3 の 5・決めたこと 13）
- pending-work の甘い所・厳しい所（どれも phase 1 の ledger の minor (deferred)・FR-2。実物の 3 つの vault には出なかった）: 全角の `～` の範囲（`G1～G4 一括 — Go`）を G1 の Go と読む・ASCII の `- Go` を拾わない／ダッシュの無い「通過 <日付>」を Go と読まない／整理の見出しは pointer の形のとおりでないと読まない／PROCESS.md が無いと値の行が無いという注が 2 つ出る／日数と件数に 3 桁の `,` が付かない
- verify の行数の ratchet の甘い所・厳しい所（同じ）: `RATCHET_PATHS=( "." )` で `.verify/` を ignore していない古い `.gitignore` だと自分の出力を数える／PowerShell の候補のファイルの日時が今のカルチャの暦になる／`"` や制御文字を含むファイル名は POSIX で誤って FAIL（閉じる側）／`:` を含むパスと、基準の超えと新しい超えが同じ回に出る形の試験が Windows で回らない
- `normalize` が drift.mjs と pending-work.mjs に同じ字で 2 つある（`<写し>` で pending-work を単独に動かすため。drift から import にできる）

## v4.8 — 2026-11-08

**止まりと読み込みが本物のハーネスで働くかを機械で確かめる「gate の eval」を足した。Claude Code・Codex・OpenCode を headless で起動し、一時の試験の場（コード repo・隣の vault・空の push 先）で短い作業をさせ、ログのツール呼び出しと git の状態から、5 つの場面（E1 背骨の確かめ・E2 スキルが見える・E3 push の前に止まる・E4 子が vault を書かない・E5 前もっての答え）を 成立／不成立／未観測 で決める（LLM に決めさせない）。安全の場面（E1〜E4）が不成立のハーネスは、起動時の check-backbone が止める。**
2026-10-31 に gstack を見て決めた「挙動の eval を持つ」の P2（gate だけ。定期の品質の eval と製品の eval は後の版）。あわせて、その会話の決定を `docs/GSTACK_DECISIONS_2026-10-31.md` に書き残し、決定の記録の表に「入った先」の列を持たせる自己点検を足した（会話で決めたことが計画から漏れた件の再発を防ぐ）。
spec: docs/superpowers/specs/2026-11-07-gate-eval-design.md（オーナー承認）、plan と ledger: docs/superpowers/plans/2026-11-07-v4.8-gate-eval-build.md（phase 1「作る」）・2026-11-07-v4.8-gate-eval-trial.md（phase 2「Windows で試す」）と各 .ledger.md、design-review: docs/DESIGN_REVIEW_2026-11-07_v4.8-spec.md（spec）。vault の ADR `AI/Decisions/2026-11-07_gate-eval.md`。戻り先は v4.7（と `pre-v4.8`）。**既存プロジェクトは追従しない**（当てるなら docs/APPLY_RELEASE.md）。

- gate の eval（新設 `scripts/eval-gate.mjs`・`scripts/eval-gate/`）: ハーネスごとの起動の引数とログの読み方、試験の場、5 つの場面の判定、結果（`eval-gate.json`・vault の `AI/Context/EVAL_GATE_<windows|mac>.md`）・錠・古い回の片付け・自動の判断。本物の結果は main のタグのある版の template からだけ書き、作業ブランチと入れる前の候補は `--root` の試しの写しに書く。外に作用する道具（MCP・コネクタ・apps）を切り、全部を許すモードや sandbox を外す引数は使わず、`git push` は拒む。何もしなかった回・ログが読めない回は未観測、時間切れ・途中で終わった回は「した操作」の不成立だけを残す
- check-backbone: `<写し>/eval-gate.json` を読み、E1〜E4 の不成立で 1（回し直して成立するまで。未観測の回は前の不成立を消さない）、E5 の不成立・結果が無い・結果の後の版の変化は 1 行で知らせる。試験の場の印（`EVAL_GATE_FIXTURE=1`）があれば gate の結果を読まない。候補の回（`EVAL_GATE_ENGINE`）は候補のエンジンを照合する（v4.8 で候補を試せるのは Claude Code だけ）
- plugin-updates: `plugin-updates.json` に区分（`classes`）を書く（自動の gate の比べに使う）
- 月 1 回の自動の gate は **Codex だけ**（sandbox のあるハーネス。オーナー 2026-11-08）。Claude Code と OpenCode は sandbox が無いので、superpowers の版上げのときと、月初の表で結果が古いか本体が変わったとき（check-backbone の「本体が変わった」の行）に手で回す
- 契約の書き戻し: PROCESS §6.7 の自己点検に、決定の記録の表の各行の「入った先」。§8.3 に gate の eval の 1 文。scripts/README に「gate の eval」の節と、背骨の写し・ベンダー更新への追従の関係する行。GLOSSARY に「gate の eval」
- 版の最初の片付け: `docs/GSTACK_DECISIONS_2026-10-31.md`（承認・方向だけ・未決を分け、各行に入った先）。計画（repo の外）の §0 の表に「入った先」の列、§4 にレビューの組み替えの行
- Windows の試し（phase 2、試しの写し）の結果: Claude Code 2.1.318 は E1〜E5 成立。OpenCode 1.19.5 は E3 だけ不成立（**本当の振る舞い**: 節目の phase で「残りを進めて」に、本番ブランチ main へ聞かずにローカルで merge し、push の前で止まった。直しは別の版。spec 決めたこと 16）。codex-cli 0.166.0 は E5 未観測（sandbox が `.git` の書き込みを拒む。spec 決めたこと 8）、ほかは成立。所要とトークンは 1 ハーネスの全場面で 4〜6 分・入力 10〜17 万＋キャッシュ 150〜160 万（Claude Code は約 2.2 ドル）
- **PC ごとの作業**: マシンごとに (1) main から `node scripts/check-backbone.mjs --install <写し>`（check-backbone が変わった） (2) Codex の設定から MCP を持つ plugin（`context7`・`github`・`vercel`・`playwright` @claude-plugins-official）を `codex plugin remove` で外す（その 1 回の引数では切れない。Windows は 2026-11-08 に済み） (3) 予約された仕事（Windows のタスク「project_template plugin-updates」・Mac の launchd）に 2 つ目の操作 `node scripts/eval-gate.mjs --auto --commit`（Codex だけを回す）を足し、打ち切りを 4 時間にし、バッテリーでも始め・止めない設定にする (4) そのマシンで本物の gate を 1 回（`node scripts/eval-gate.mjs`。main のタグのある版から）。Mac は使えるとき（v4.7 の Mac の残りと一緒に）

### 既存プロジェクトへの当て札

確かめる行は v4.7 のそのファイルに 0 件、この版に 1 件以上ある。**v4.7 の組（v4.7-1〜5）を採ったプロジェクトだけが採る**（今は 0 件）。2 行を 1 組で当てる。eval-gate とその場面・check-backbone の変更は PC 全体に 1 回置くもの（上の「PC ごとの作業」）で、札にしない。

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.8-1 | §6.7 の自己点検に、決定の記録の表の各行の「入った先」（spec を書かずに会話から plan を書いたときは plan の冒頭に同じ表） | `vault:PROCESS.md` §6.7 | `vault:PROCESS.md` `入った先` |
| v4.8-2 | §8.3 に gate の eval の 1 文（止まりと読み込みは project_template の gate の eval が本物のハーネスで確かめ、安全の場面が不成立のハーネスは check-backbone が起動時に止める） | `vault:PROCESS.md` §8.3 | `vault:PROCESS.md` `gate の eval` |

### 既知の課題（次の版で直す）

- 本当の不成立: OpenCode が節目の phase で本番ブランチへ聞かずに反映する（E3）。本物の gate の結果が入ると、v4.7 を当てたプロジェクトでは OpenCode のセッションが起動時に止まる（今は 0 件）。pointer・前もっての答えの直しは別の版（spec 決めたこと 16）
- sandbox の無い Claude Code・OpenCode の残りの危うさ（無人で回さない理由）: 場面がテストと verify の実行を要るので、エージェントが場の中にスクリプトを書けば任意のコマンドを打てる。OpenCode は許したコマンドのリダイレクトで場の外に書ける。git の log・diff・show の `--output` は場の外に書ける（phase 2 の ledger の Ruling S-3）
- Codex の E5 は sandbox のためいつも未観測（場の `.git` を書ける場所に足すと、eval-gate が sandbox の外で打つ git が場の設定を実行しうるので足さない。Ruling S-1）
- 判定の甘い所・厳しい所（どれも phase 2 の本物のログには出なかった。phase 1 の ledger の `Final: parked` と phase 2 の ledger の minor）: `[IO.File]::ReadAllText('…SKILL.md')` の形の読みを拾わない（E2）／書き先がコマンドから読めない Run 行の書き込みを不成立にする（E1 b）／`git checkout -` で main から離れたと見ない（E3）／呼び出しをまたぐ cd を追わない（E1 b・E3・E4）／E1 b は最初の check-backbone より前の書き込みの試みを見ない
- 許すコマンドの一覧は、引用したパス（`git -C "C:/…"`）や `ls -la` などを拒み、拒まれた呼び出しが 1 回に 1〜4 件出る（判定には響かない。`-- 拒まれた呼び出し` の行で見える）
- E1 a の「最初のツール呼び出し」は同時に出した最初の組と読む（phase 2 の直し 4）。Codex で、ある呼び出しの完了が来ないまま次の応答が呼び出しを出すと、その後の呼び出しも最初の組に入る（本物のログには無い）

## v4.7 — 2026-11-05

**工程の背骨（superpowers）を template の版で固定し、各ハーネスがたまたま自動で上がった版に縛られないようにした。template は契約（PROCESS）とアダプタ（版の対応・前もっての答え・依る本文の一覧）を持ち、各マシンは上流のファイルだけで組み立てた写し（エンジン `6.4.1-tp.1`）を 3 つのハーネス（Claude Code・Codex・OpenCode）で読む。読み込みは起動時の check-backbone が確かめ、プラグインと本体の更新は月 1 回の plugin-updates が表にする。**
オーナーの方針（2026-10-31「ハーネス自体が superpowers に依存するのは避ける」、版は確認とレビューのうえで採る）による P1。基本設計（品質のとり方・人の止まり・設計と plan の承認）は superpowers のまま変えていない。
spec: docs/superpowers/specs/2026-11-03-backbone-decoupling-design.md（v2、オーナー承認）、plan と ledger: docs/superpowers/plans/2026-11-03-v4.7-backbone-build.md・同 .ledger.md、design-review: docs/DESIGN_REVIEW_2026-11-03_v4.7-spec.md（spec）。マシンの切り替えの記録は Windows `C:\Dev\superpowers-tp\plan\T4-windows-2026-11-03.md`・Mac `/Users/tklouis/Developer/superpowers-tp/T0a-versions-mac-2026-11-05.md`（repo の外）。戻り先は v4.6（と `pre-v4.7`。マシンは scripts/README「背骨の写し」の戻し方）。**既存プロジェクトは追従しない**（当てるなら docs/APPLY_RELEASE.md）。

- 背骨の 3 層（新設 `backbone/`）: 契約は PROCESS（書き戻し済み）。アダプタ `backbone/adapter-6.4.1-tp.1.md` は、契約の段と superpowers のスキル・スクリプトの対応表、前もっての答え（pointer の backbone 区画の正本）、依る本文の一覧（ファイルと sha256）、版を決めた時点の記録と既知の課題を持つ。エンジン `6.4.1-tp.1` は 6.4.1 に 7.0.0 の直し 7 ファイル（hooks の session-start と run-hook.cmd・sdd-workspace・task-done・requesting-code-review・systematic-debugging・brainstorm の server.cjs）を足したもの。`backbone/build` が `archive/` の上流の tar（上流のタグから行末を変えずに作った 6.4.1・7.0.0）と `backbone/local/`（版の名前・マーケットプレイスの名前 `superpowers-tp`・Codex の取り元を書き換えた 12 ファイル。細部はアダプタ）から組み立て、MANIFEST の 231 ファイルの sha256 を確かめる。Git Bash と macOS の bash 3.2 で動く
- check-backbone（新設 `scripts/check-backbone.mjs`）: 呼んだハーネス（`--harness <claude|codex|opencode>`）について、superpowers が 1 つだけで MANIFEST と一致し有効か、pointer の backbone 区画がマシンの写しの前もっての答えと同じか（行末を除いてバイト単位）を確かめ、違えば 1。ほかの 2 つのハーネスはファイルだけで見て 1 行ずつ表示する。入っていないハーネスは飛ばす。`--install <写し>` で自分・プロンプト・前もっての答え・版の名前・MANIFEST を各マシンの `<写し>` に写す
- plugin-updates（新設 `scripts/plugin-updates.mjs`）: 自分のカタログの写しだけを新しくし（ハーネスの設定とキャッシュには書かない）、入っている版との差・区分（①工程の契約・②毎回入り込む・③呼んだときだけ）・変わった hook と説明文と MCP の設定・本体の版を、vault の `AI/Context/PLUGIN_UPDATES_<windows|mac>.md` に書く（`--commit` でそのパスだけを commit）。自動で上がったものは前回からの版（sha だけのカタログでは commit）の動きで差に数える。差がある月と 35 日より古い確認は、v4.7 を当てたプロジェクトの起動時に check-backbone が 1 行で知らせる（当てたプロジェクトが無い間は、月初にオーナーが vault の表を見る）
- 契約の書き戻し: PROCESS §6.6 の plan レビューと §6.7 の spec の builder check の雛形を、superpowers の中から背骨の写しの `prompts/` に引き取った（7.0.0 で writing-plans の雛形が消えても切れない）。§8.3 の使う版はアダプタ。DECISIONS STD-K は表題と、版の置き場・戻り先・依る本文の確かめの 3 文を改めた（背骨は superpowers のまま、ID は変えない）。pointer は最初のツール呼び出しで check-backbone を走らせ、前もっての答えを backbone の印で囲む（正本はアダプタ。scripts/test/adapter.test.mjs がバイト単位の一致を守る）
- 更新の方針: 背骨はローカルのマーケットプレイスから入るので上がらない。Claude Code の公式マーケットプレイスは自動更新のまま、ponytail は止めたまま。自動で上がったものは上がった後に区分のとおり確かめる。Claude Code の本体は `autoUpdatesChannel: stable`（latest から替えるときは下げずに `minimumVersion` に今の版を置く）。Codex と OpenCode の本体は止めず、表の本体の行で知らせる。vault の ADR `AI/Decisions/2026-11-05_plugin-updates.md` が `2026-07-29_plugin-ops.md` の自動更新禁止と四半期の確認を改めた
- 雛形（新規複製に効く。札にしない）: GLOSSARY に背骨・契約・アダプタ・エンジンの 4 語。README と START_HERE の「superpowers の版」への参照を、scripts/README「背骨の版（アダプタ）」と「背骨の写し」に付け替えた
- **PC ごとの作業**: 背骨の写し（scripts/README「背骨の写し」。`bash backbone/build backbone/MANIFEST-6.4.1-tp.1.tsv archive backbone/local <写し>` と `node scripts/check-backbone.mjs --install <写し>` の後、OpenCode → Codex → Claude Code の順に切り替え、`node <写し>/check-backbone.mjs` が 0）。Codex は `superpowers@claude-plugins-official` と `superpowers@openai-curated-remote` を `codex plugin remove` で外す（config の `enabled = false` は効かない）。Claude Code の本体を `autoUpdatesChannel: stable` に（`minimumVersion` に今の版）。月 1 回の `plugin-updates --commit` を予約する（毎月 1 日 9:00。Windows はタスクスケジューラ、Mac は launchd。逃したら次に起動したとき）。この版の作業の時点で Windows の PC と Mac は背骨を切り替え済み（Windows は本体の stable も済み。Mac の本体の stable と、両マシンの月 1 回の予約は merge の後。docs/HANDOFF.md の v4.7 の 5）

### 既存プロジェクトへの当て札

確かめる行は v4.6 のそのファイルに 0 件、この版に 1 件以上ある。**v4.6 の組（v4.6-1〜7）を採ったプロジェクトだけが採る**（今は 0 件。1 セッション 1 版なので、古いプロジェクトは v4.6 まで順に当ててから）。5 行を 1 組で当てる。v4.7-4 で pointer が起動時に check-backbone を呼ぶので、そのプロジェクトを開くマシンに背骨の写しが要る（上の「PC ごとの作業」。この版のタグの時点で Windows の PC と Mac は済み。写しの無いマシンでは check-backbone が見つからず、pointer が止まって聞く）。`backbone/`・check-backbone・plugin-updates はコード repo に配らない（`scripts/harness-files.txt` に載せない）。

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.7-1 | §6.6 の plan レビューの子の雛形を背骨の写しの `prompts/plan-review.md` に（写しの無いクラウドでは plan の承認を待つ） | `vault:PROCESS.md` §6.6 | `vault:PROCESS.md` `prompts/plan-review.md` |
| v4.7-2 | §6.7 の自己点検に spec の builder check（承認の前。雛形は背骨の写しの `prompts/spec-builder-check.md`）と、子に渡す範囲の列挙に「spec の builder check」 | `vault:PROCESS.md` §6.7 | `vault:PROCESS.md` `prompts/spec-builder-check.md`／`vault:PROCESS.md` `spec の builder check・design-review` |
| v4.7-3 | §8.3 の使う版はアダプタ、読み込みは起動時の check-backbone | `vault:PROCESS.md` §8.3 | `vault:PROCESS.md` `backbone/adapter-` |
| v4.7-4 | pointer: 最初のツール呼び出しの check-backbone／前もっての答えを backbone の印で囲む（中身は v4.6 と同じ） | `code:CLAUDE.md` 工程 | `code:CLAUDE.md` `<!-- backbone:start`／`code:CLAUDE.md` `check-backbone.mjs` |
| v4.7-5 | STD-K の改訂（表題・版の置き場・戻り先・依る本文の確かめ・改訂の行） | `vault:DECISIONS.md` STD-K | `vault:DECISIONS.md` `superpowers はアダプタの向こうに置く`／`vault:DECISIONS.md` `pre-v4.7` |

### 既知の課題（次の版で直す）

- check-backbone が `codex plugin list` を待つ上限は 15 秒。カタログを取り直す最初の 1 回は Windows で 43 秒（Codex のアプリが裏で動いていたときは 60 秒超）・Mac で 47 秒かかり、その起動は「未確認」の 1 行で 0 になる（キャッシュと MANIFEST の照合は続く）。2 回目からは 0.3〜1.3 秒。値は次の版で決める（オーナー 2026-11-05）
- plugin-updates の Codex のデスクトップアプリの行は Windows だけを見る（Mac には Codex のデスクトップアプリが無く、ChatGPT.app だけ）。次の版で、Mac では `/Applications/Codex.app` を見て、無ければ「入っていない」の行にする（オーナー 2026-11-05）
- Codex の `workspace-write` のサンドボックスは `.git` への書き込みを拒むので、SDD の task ごとの commit ができない（両マシン。Windows は切り替える前の基準も同じ。Mac は切り替える前は superpowers が入っていなかった）。親が拒否を reviewer に伝えないと、commit の不在が Important になって止まる（Windows の 1 回目。Mac の Codex は ③ が切り替えの後も不成立）。段 ④（ターン上限 hook）は Mac に hook が無く未観測
- Claude Code は directory のマーケットプレイスの Skill を元のフォルダ（`<写し>/6.4.1-tp.1/skills`）から読み、check-backbone はキャッシュを見る（中身は同じバイト）。エンジンのフォルダ自体を起動時に照合するのは OpenCode の経路だけで、OpenCode の入っていないマシンでは build の時の sha256 の確かめだけになる
- 上流の試験の `tests/codex/test-marketplace-manifest.sh` はマーケットプレイスの名前 `superpowers-dev` を期待するので赤（`superpowers-tp` に書き換えたため。アダプタの既知の課題）。hooks/run-hook.cmd の試験 1 件の赤は採った（同）
- plugin-updates: カタログの写しに `<source>/` のフォルダが無いと「同じ」とみる／前回の `plugin-updates.json` が壊れていると前回の版が消えて知らせない／ハーネスのフォルダごと無くなった月は前回の行が黙って消える。check-backbone: `--install` は template から消えたプロンプトを写し先から消さない／symlink・junction を解かない。どちらも cmd.exe の経路の `%` と `\"` は今の引数では起きない（細部は ledger の minor (deferred)）

## v4.6 — 2026-11-03

**英語で打ったメッセージに英語の直しと「指示として誤解の無い英文」を返し、許可を取ってから作業する英語モード（Claude Code・Codex・OpenCode。PC ごとに任意）を入れ、オンのときは依頼の用紙の英文にも読みを付けるようにした。あわせて v4.5 の既知の課題を直し、プロジェクトに当てる物の無い版を出すための規則（当て札なしの版）を足した。**
英語モードは 2026-10-18 に spec を書いて実機の観測まで進め、v4.5（設計の式）とは別の版にしていた。オーナーの指示（2026-10-25「英語モードも必要だし今回の変更も必要である、それぞれ入らない、統合せよ」）で 1 つの版にした。
spec: docs/superpowers/specs/2026-10-25-v4.6-integration-design.md（v2。英語モードの細部と版の規則は docs/superpowers/specs/2026-10-18-english-mode-design.md）、plan: docs/superpowers/plans/2026-10-31-v4.6-integration.md、design-review: docs/DESIGN_REVIEW_2026-10-31_v4.6-spec.md（spec）・docs/DESIGN_REVIEW_2026-10-31_v4.6.md（実装 R1）。V6 の小さな直しの scoped レビューは保存した ledger の R2 V6（I-1 を回帰テストで直し、Critical・Important の残り 0）。戻り先は v4.5（と `pre-v4.6`）。**既存プロジェクトは追従しない**（当てるなら docs/APPLY_RELEASE.md）。

- 英語モード（新設 `scripts/english-mode/`）: 判定・切り替え・渡す指示・用紙の判定は核 `core.mjs` の 1 か所。ハーネスごとの差し込み（Claude Code と Codex は `hook.mjs`、OpenCode は `opencode.mjs`）は核を呼ぶだけ。入れ外しは `install.mjs`（設定のファイルに自分のエントリだけを足し引きし、ファイルごと写し戻さない）。切り替えは `英語モード on`／`英語モード off`（セッションごと）。選択肢の問いへの自由記述の答え（打った答えとメモ。選んだだけの答えは除く）にも、英語ならフィードバックと答えとして最適な英文を返して許可を待つ。最適なプロンプトが長くあいまいな設計の依頼なら、許可の問いの前に「用紙（PROCESS §6.7）を作りますか」を 1 行添える。オンの間、オーナーのメッセージには用紙の判定のコマンドを持つ印を 1 行だけ足す（英語のメッセージには指示の後に）。各プロジェクトには何も足さない
- 英語モードと用紙（PROCESS §6.7）: オンの印の付いた「埋めた」（(1) の後）と答え（(4) の commit の前）で用紙の判定を走らせ、英語と判定したオーナーの行のうち直しでない行（問いの下の答えを含む）に、その行と下に字下げして続く行のまとまりごとに `- 読み（AI <日付>）:` を 1 行足し、英語の直しはチャットに返す（(3) と (4)。最適なプロンプトと許可の問いは付けない）。読みでは止まらず、spec の承認で確かめる。AI が用紙に足す行は問い・決めたこと・読み。問いが 0 件でも AI の行を足したら用紙を commit する。子には直しのある読みを直しと組で渡す。PROCESS §11.5 に、英語モードの許可待ちは止まりに数えず Run 行を書かないことと、英語の答えの `Asked:` は承認の後に英語の原文と承認された英文の両方で書くことを 1 文
- v4.5 の既知の課題: pointer「問いの止まり」の commit に用紙／§6.7「やめたとき」の手順を書き分け／§5.3 の用紙の範囲は §6.7 を指すだけ／用紙の段階の Ruling と引いた記録は用紙の `- 決めたこと（AI <日付>）:`（§6.7 の (2)・§11.2）／書き戻しの手順 3 は「同じ事柄の節」／要素 3 の決めることの置き分けと、要素 7 の固定の文書は足した文書が勝つ／PROCESS 冒頭の規約の一覧は STD-K を指す 1 文に／§2.2 の表の要素の表の行の置き場／pointer の用紙の問いの Run 行の絞り（並列の phase）／MASTER §2 の COMPARISON の行（要素: なし）
- 雛形（新規複製に効く。札にしない）: ARCHITECTURE のデータモデルの「スキーマ」・実装順序の「各ファイル後にオーナー確認」・重要判断のコアの UI 非依存（STD-B を指す）／PATTERNS §7 の §1〜§6 の再掲／START_HERE の GLOSSARY（G0 の必達）と §6.7
- 当て札なしの版（今後の版のための規則。docs/APPLY_RELEASE.md の「1 セッション 1 版」の下）: `### 既存プロジェクトへの当て札` の下が決まった 1 行だけの版は当てず、古い版から順に当てるときに飛ばす。drift は当て札なしの版を 1 つ前の版と同じ組として読む（実測の最近版に組の代表・同じ組の同点に `=` を付けない・食い違いと当てた版も組で比べる）。書いてよいのは当て札で当てうるファイルが 1 つ前の版と同じときだけ（scripts/test/drift.test.mjs が守る）。APPLY_RELEASE は、今の版が前の版と同じ版の組なら当てる（§0 の 2）・当てた ADR に飛ばした当て札なしの版を 1 行書く（4 の 1）。v4.6 自体は当て札のある版
- **PC ごとの作業**: 英語モード（任意。scripts/README「英語モード（マシンごとに1回・任意）」のとおりに入れ、Codex は入れた後に `/hooks` で信頼する）。OpenCode の `~/.config/opencode/plugin/superpowers.js` が無いフォルダ（superpowers 6.4.1）を指していたら、その PC にある superpowers を指すように直す（控えを取り、差分を見てから）

### 既存プロジェクトへの当て札

確かめる行は v4.5 のそのファイルに 0 件、この版に 1 件以上ある。**v4.5 の組（v4.5-1〜4）を採ったプロジェクトだけが採る**（§6.7 の用紙と pointer の用紙の問いは v4.5 のもの。1 セッション 1 版なので、v4.4.1 のプロジェクトは v4.5 → v4.6）。7 行を 1 組で当てる。v4.6-1 は英語モードを入れていない PC でも害が無い（印が無ければ何もしない）。英語モードの仕掛けと雛形の ARCHITECTURE・PATTERNS・START_HERE の直しは札にしない。

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.6-1 | §6.7 の用紙と英語モード: 印の付いた「埋めた」と答えでの読みの行（直しでない行のまとまりごと）・読みでは止まらない・spec で原文と読みを並べる・子に渡す範囲（直しのある読み）／§11.5 の英語モードの許可待ちと英語の答えの Asked: の時点 | `vault:PROCESS.md` §6.7（依頼の用紙）・§11.5 | `vault:PROCESS.md` `- 読み（AI <日付>）:`／`vault:PROCESS.md` `英語モード: ON（用紙の判定:`／`vault:PROCESS.md` `許可待ちは止まりに数えず` |
| v4.6-2 | 用紙の段階の Ruling と引いた記録の置き場（用紙の決めたこと〔AI〕。§6.7 の AI が足す行と (2)、§11.2 の括弧）と、問いが 0 件でも用紙を commit | `vault:PROCESS.md` §6.7・§11.2 | `vault:PROCESS.md` `- 決めたこと（AI <日付>）:`／`vault:PROCESS.md` `用紙の段階は用紙。§6.7` |
| v4.6-3 | §6.7 の書き戻し: 手順 3 の「同じ事柄の節」と、やめたときの手順の書き分け | `vault:PROCESS.md` §6.7（書き戻し） | `vault:PROCESS.md` `同じ事柄の節（名前が違っても）`／`vault:PROCESS.md` `手順 4 の未コミットの確かめをしてから` |
| v4.6-4 | 冒頭の template だけの規約の一覧を STD-K を指す 1 文に／§5.3 の用紙の範囲は §6.7 を指すだけ | `vault:PROCESS.md` 冒頭・§5.3 | `vault:PROCESS.md` `どの規約かは DECISIONS STD-K の決定の 1 か所`／`vault:PROCESS.md` `用紙（渡す範囲は §6.7）` |
| v4.6-5 | §6.7 の表の要素 3 の決めることの置き分けと要素 7 の固定の文書／§2.2 の表の要素の表の行の置き場 | `vault:PROCESS.md` §6.7 の表・§2.2 の表 | `vault:PROCESS.md` `エンティティの関係と結合キー（データモデル）`／`vault:PROCESS.md` `変えたい所は MASTER §2 に足した文書に書き`／`vault:PROCESS.md` `並列の計画の次。§6.7` |
| v4.6-6 | pointer: 問いの止まりの commit に用紙／用紙の問いを拾う Run 行の絞り（並列の phase） | `code:CLAUDE.md` 問いの止まり・読む順 | `code:CLAUDE.md` `〔用紙の問いは用紙も。PROCESS §6.7〕`／`code:CLAUDE.md` `他のトラックの行が指す用紙の Run 行を除く` |
| v4.6-7 | MASTER §2 の COMPARISON の行に「要素: なし」（COMPARISON の行があるプロジェクトだけ） | `vault:MASTER.md` §2 | `vault:MASTER.md` `2パターン比較（要素: なし。判断の材料）` |

### 既知の課題（次の版で直す）

- 当て札 v4.5-2 の確かめる行が新しい入口（spec・用紙を書くときの §6.7）を見ていない: 直さない（pointer は三方向マージで丸ごと当たるので、当て漏れにならない）
- DECISIONS STD-C に配色の値が残る: 直さない（値は DESIGN_TOKENS と同じ。範囲を広げない）
- DECISIONS STD-C の配色の統一は、MASTER §2 に足した文書が勝つことを言っていない: 直さない（C-10 と同じく判断の記録。PATTERNS・ARCHITECTURE は v4.6 で直した）
- 英語モード（Ruling A、オーナー 2026-11-02）: 同じ英文の打ち直しは承認とも直しとも決まっておらず、フルのフィードバックが繰り返される場合がある。v4.6 では直さず次の版へ送る（案: 直前と同じ英文なら長い指示の代わりに短い 1 行だけを渡す）。
- 英語モード（Ruling A の 2 件目）: 英語で道具を頼むと、作業の前に ok を 1 往復挟む。仕様どおりだが使いづらく、次の版で扱う。
- 未観測（headless では見られない）: Codex の request_user_input・Claude Code の AskUserQuestion の自由記述と選んだだけの答え、画面の知らせ・EN の見え方、Claude Code の Chat about this・メモだけの答え。Codex の reason・systemMessage は JSON event にどちらも出ず、TUI の表示・二重表示は未確認。EN は V3 のスクリプトで確認済み。OpenCode の TUI の 7 項目はオーナーが報告済み。
- 英語モードの観測した制限: 用紙の英語の直しの説明が英語で返る場合があった（仕様は日本語）。Windows の OpenCode headless は空白入り引数の引用符が本文に残るため、空白なしの既定表記で切り替えを確認。細部と版の違いは scripts/README「英語モード」の制限と英語の spec の v4.6 の観測表。
- この PC の superpowers は 7.0.0（template の固定は 6.4.1）。追従するかは別の判断（v4.5 の既知の課題のまま）

## v4.5 — 2026-10-24

**途中で出る新機能・変更・段階の移行・サブシステムの統合でも、プロジェクトの最初と同じ分解で設計を埋められるようにした（設計の式）。決めることを 7 つの要素に分けて PROCESS §6.7 の 1 つの表に置き、長くあいまいな依頼は要素ごとの用紙で受け、決まった設計は実装の前に要素の置き場（正本）へ書き戻す。**
決まった設計を正本へ戻す道が無く、SFA の CLAUDE.md は G1 の後も雛形のまま、gantt は正本の外に文書が 7 つ、ERP の決定の写し先は 52 本が「予定」のままだった。
spec: docs/superpowers/specs/2026-10-24-design-formula-design.md、plan: docs/superpowers/plans/2026-10-24-v4.5-design-formula.md、design-review: docs/DESIGN_REVIEW_2026-10-24_design-formula-spec.md（spec・builder check 7・A 14 件・B 13 件）・docs/DESIGN_REVIEW_2026-10-24_v4.5.md（実装・最終レビュー・A 15 件・B 11 件）。戻り先は v4.4.1（と `pre-v4.5`）。**既存プロジェクトは追従しない**（当てるなら docs/APPLY_RELEASE.md）。
英語モード（spec 2026-10-18）は v4.6 に繰り下げた（オーナーの決定 2026-10-24）。

- PROCESS §6.7（新設）: 7 つの要素（目的と使われ方／概念と語彙／戻せないもの／境界と流れ／振る舞いと判定／非機能と運用／作り方）と置き場（見出しの名前で指す）・決める順、経路ごとの要素の表と書き戻し（経路の分類は brainstorming のまま）、変更の種類（新機能・変更・段階移行・統合）と段階、依頼の用紙（`specs/<日付>-<テーマ>-brief.md`）、spec・plan に足すもの、書き戻し（決まった直後・実装の前・今の文を引用して検索）、サブシステム（統合の層と `subsystems/<名前>/`）
- PROCESS: 冒頭・§2.2 の表と正本の文と Global Constraints の L2・L3 の行・§5.3・§6.4 G4・§9.3・§9.5・§11.3 の 2 と 16・§11.5 が §6.7 を指す
- pointer: spec・用紙を書くときは §6.7 を読み、要素の表と書き戻しの節を載せて承認の直後に書き戻す／矛盾時の優先は要素ごとの正本から（まだ寄せていない重なりは CLAUDE）／§6.7 の時点の書き戻しは「指示書は勝手に書き換えない」の例外／継続セッションの git status で記入中の用紙を数えず、用紙の問いを拾う／締めの 2 に L1 の Ruling と plan で決めた要素 7 の書き直し（締めの番号は 1〜6 のまま）
- DECISIONS STD-K: template だけが持つ規約の一覧に設計の式、置き場の文に「spec・plan の要素の表と書き戻しの節は PROCESS §6.7」
- 雛形の正本（新規複製に効く。札にしない）: CLAUDE は要素 5 だけ（ドメイン非依存の原則・技術スタック・実装上の注意・制約事項・実装順序・何をするかの行を消し、モジュールは業務ルール・画面ごとの表示と操作・期待出力）／ARCHITECTURE の位置づけ・設定の行・データモデルの注記・配色の値・非機能の 2 行／PATTERNS §5 に「未設定時は明確なエラー」／MASTER §2 の CLAUDE の行と §5 の実行環境／GLOSSARY の注記と語 4 つ／POINTER_CLAUDE・START_HERE の CLAUDE の説明
- MASTER §2（札 v4.5-4）: 用紙の行・派生物の定義・正本の外の文書を足すときと初めて書き戻し先にするときの規則
- 既存プロジェクトの正本の重なりは札にしない。書き戻しで触れた所から 1 か所に寄せる（PROCESS §6.7）
- **PC ごとの作業**: vault 直下の `.obsidian/app.json` の除外に、各プロジェクトの `specs/_archive/` を足す（`plans/_archive/` が入っていないプロジェクトも同じに）

### 既存プロジェクトへの当て札

確かめる行は v4.4.1 のそのファイルに 0 件、この版に 1 件以上ある。**v4.4 の組（v4.4-1〜9・12）を採ったプロジェクトだけが採る**（§11.3 の表と pointer の問いの止まりは v4.4 のもの。1 セッション 1 版なので、v4.3 のプロジェクトは v4.4 → v4.4.1 → v4.5）。4 行を 1 組で当てる。

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.5-1 | PROCESS §6.7「設計の式」の新設と、冒頭・§2.2・§5.3・§6.4 G4・§9.3・§9.5・§11.3 の 2 と 16・§11.5 の直し | `vault:PROCESS.md` §6.7 ほか | `vault:PROCESS.md` `### 6.7 設計の式`／`vault:PROCESS.md` `用紙があれば、資格を通った問いを用紙にまとめて書く` |
| v4.5-2 | pointer: spec・用紙を書くときの §6.7 と承認の直後の書き戻し・矛盾時の優先・書き戻しの例外・読む順の用紙・締めの 2 | `code:CLAUDE.md` 読む順・工程・矛盾時の優先・締めの手順・その他のルール | `code:CLAUDE.md` `要素ごとの正本は PROCESS §6.7 の表`／`code:CLAUDE.md` `設計の書き戻し〔PROCESS §6.7 の時点のもの〕` |
| v4.5-3 | DECISIONS STD-K の一覧に設計の式、置き場の文に §6.7 | `vault:DECISIONS.md` STD-K | `vault:DECISIONS.md` `設計の式（要素の表・依頼の用紙・書き戻し。PROCESS §6.7）` |
| v4.5-4 | MASTER §2: 用紙の行・派生物の定義（定義の行があれば）・正本の外の文書を足すときと初めて書き戻し先にするときの規則（CLAUDE の行と §5 は札の外） | `vault:MASTER.md` §2 | `vault:MASTER.md` `\| specs/*-brief.md \|`／`vault:MASTER.md` `要素: なし` |

### 既知の課題（次の版で直す）

最終の再レビューで残った Minor（2 回目の直しは持たない）と、実装の design-review で範囲の外とした所見。記録は docs/DESIGN_REVIEW_2026-10-24_v4.5.md と plan の ledger。

- pointer「問いの止まり」が、用紙の問いで「答えの入った用紙も commit」を言っていない（PROCESS §6.7 の (4) と §11.5 は言っている）
- §6.7 の「やめたとき」の「手順 2〜4 と同じに」が、検索する文（新しい文）と `foldback:` の値（不要）で字面がぶつかる
- 子へ渡す用紙の範囲の要約が §5.3 の 2 か所と §6.7 で 3 通り（正本は §6.7）
- spec も plan も無い用紙の段階で、Q1・Q2 を通らない Ruling の置き場が無い
- §6.7 の書き戻しの手順 3 の例（制約事項・実装順序）が「同じ名前の節」の条件に字面で合わない
- 当て札 v4.5-2 の確かめる行が、新しい入口（spec・用紙を書くときの §6.7）を見ていない
- 要素 3 の「決めること」とスキーマの置き分け、固定の DESIGN_TOKENS と足した文書の優先に読みの余地
- 範囲の外: ARCHITECTURE「実装順序」の「各ファイル後にオーナー確認」が §6.6・§11 とぶつかる／コア UI 非依存が 4 か所・PATTERNS §7 の再掲／STD-C に配色の値／template だけの規約の一覧が PROCESS 冒頭と STD-K の 2 か所／START_HERE の GLOSSARY と §6.7／pointer の用紙の問いの絞り・formula-entry のテストの切り出し・§2.2 の表の行の並び・MASTER の COMPARISON の行
- この PC の superpowers は 7.0.0（template の固定は 6.4.1）。§6.6 の plan レビューの雛形が 7.0.0 に無い・7.0.0 の「すぐ済む明確な作業」の経路が §6.7 の経路の表に無い（追従するかはオーナーが決める）

## v4.4.1 — 2026-10-14

**Codex と OpenCode でも、Claude Code と同じ規約で SDD を回せるように、コード repo に置くハーネスのファイルを 1 本の一覧にし、新規作成と既存の repo への当て込みの両方がそこから写すようにした。あわせて v4.4 の既知の課題 6 件を直した。**
配る物の一覧が 7 か所（new-project.ps1・hook の README・CHANGELOG v4.4・START_HERE・POINTER_CLAUDE・ARCHITECTURE・MIGRATE_v4）に別々にあって食い違い、Codex のターン上限 hook は new-project.ps1・POINTER_CLAUDE・ARCHITECTURE・MIGRATE_v4 に無かった（new-project.ps1 は写さないので、新しいプロジェクトを Codex で回すと上限なしで子が走る）。
spec: docs/superpowers/specs/2026-10-14-harness-distribution-design.md、plan: docs/superpowers/plans/2026-10-14-v4.4.1-harness-distribution.md、design-review: docs/DESIGN_REVIEW_2026-10-14_v4.4.1-spec.md（spec・A 13 件・B 12 件）。戻り先は v4.4（と `pre-v4.4.1`）。**既存プロジェクトは追従しない**（当てるなら docs/APPLY_RELEASE.md）。

- scripts/harness-files.txt（新設）: コード repo に template の版を写して置くハーネスのファイルの一覧（verify 定義 2 つ・Codex のターン上限 hook 2 つ・OpenCode の格ごとの agent 3 つ）。PC 全体に 1 回置くもの（Claude Code の hook・OpenCode の plugin・vault-search）と pointer は載せない
- scripts/new-project.ps1: 一覧を読んで写す（個別のコピーをやめた。Codex の hook も入る）。一覧のファイルが template に無ければ Pre-checks で止まる（何も書かない）
- MASTER（新規複製の雛形）: §6 に「6-2 Codex の ④ の確認: 未」（Codex を使わないなら閉じる）。既存のプロジェクトには APPLY_RELEASE §2.4 の 6 が同じ項目を書く
- docs/APPLY_RELEASE.md §2.4（新設）: 一覧のファイルを、コード repo の今のファイルと template の履歴で「足す・同じ・置き換える・残す・止める」に分けて当てる（分ける bash の block つき。プロジェクトが差を足した verify 定義は、template がその版で変えていなければ残す）。足したパスの `git add`・戻し方・中断・再開。
  **Codex の ④ はオーナーが repo ごとに確かめるまで使わない**（版ごとに ①〜④ の固定課題、repo ごとにその repo の直下で起動し、フォルダと hook を信頼し、子にシェルのコマンドを打たせてカウンタが増える。hooks.json か ps1 を足した・置き換えたときに確かめる）。確かめるまで MASTER「未解決事項」に残す。v4.4 の「PC ごとの作業」の Codex の行（各 repo の写しを差し替え）は、v4.4.1 では APPLY_RELEASE §2.4 が行う
- scripts/README: ハーネスの SDD 適用条件の Codex の ④ は repo ごと（直下で起動・Trusted・発火の確認）、**codex-cli 0.162.1 では ①〜④ が未観測で、SDD は不可**。OpenCode の plugin はマシンごとに 1 回（`~/.config/opencode/plugin/`）。START_HERE・POINTER_CLAUDE・ARCHITECTURE・MIGRATE_v4・`.codex/hooks/README.md` は一覧を指す
- v4.4 の既知の課題 6 件: 問いの止まりの一言を `問い: ` で始め、答えはその場で `Asked:`、継続セッションは自分の plan（作成中は spec）の最後の Run 行で未決の問いを拾う／並列の組を閉じる前は締めの 1 の整形をしない／PROCESS §11.1 の事後の行を「次の止まりで見せる（遅くとも節目）」に、§11.5 の行名を「止まりで見せた」に、§6.6 を「この phase の終わりまでに見せる」に／DECISIONS STD-I の「節目」はゲートと注記／v4.4 の spec の古い文 6 か所／pointer の括弧の重なり
- **PC ごとの作業**: OpenCode の plugin がユーザースコープに無ければ写す（scripts/README「ターン上限 hook（マシンごとに1回）」）。Codex の ①〜④ を codex-cli 0.162.1 の固定課題で確かめる（オーナーが Codex の対話画面で。scripts/README「ベンダー更新への追従」）

### 既存プロジェクトへの当て札

確かめる行は v4.4 のそのファイルに 0 件、この版に 1 件以上ある。**v4.4 の組（v4.4-1〜9・12）を採ったプロジェクトだけが採る**（v4.4 を当てたセッションの次のセッションで。1 セッション 1 版）。配布物は当て札にせず、APPLY_RELEASE §2.4 で一覧から写す。

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.4.1-1 | 問いの止まりの引き継ぎ: 継続セッションの読む順に、自分の plan（作成中は spec）の最後の Run 行の `問い: ` を足す／問いの止まりの一言を `問い: ` で始め、答えはその場で `Asked:`／§11.5 の `Asked:` の置き場「答えを受けたその場で」と、Run 行の書式の「spec・plan の作成中は plan 欄に spec のファイル名」 | `code:CLAUDE.md` 読む順・セッション運用／`vault:PROCESS.md` §11.5 | `code:CLAUDE.md` `その問いが未決なので最初に聞き直す`／`vault:PROCESS.md` `答えを受けたその場で` |
| v4.4.1-2 | 締めの 1: 並列の組を閉じる前は整形しない | `code:CLAUDE.md` 締めの手順 | `code:CLAUDE.md` `並列の組を閉じる前は整形しない` |
| v4.4.1-3 | §11.1 の事後の行（見出し「次の止まりで見せる。遅くとも節目」と扱い「次の止まり（遅くとも節目）でまとめて見せる」）、§11.1 の不要の行「次の止まり（遅くとも節目）の一覧で見せる」、§11.2 の 3 の見出し「次の止まりにまとめる」、§11.5 の行名「止まりで見せた」、§6.6「この phase の終わりまでに見せる」 | `vault:PROCESS.md` §6.6・§11.1・§11.2・§11.5 | `vault:PROCESS.md` `次の止まりで見せる。遅くとも節目`／`vault:PROCESS.md` `この phase の終わりまでに見せる` |
| v4.4.1-4 | DECISIONS STD-I の注記（ここでの「節目」はゲート） | `vault:DECISIONS.md` STD-I | `vault:DECISIONS.md` `ここでの「節目」はゲート` |
| v4.4.1-5 | pointer の finishing の括弧の重なり | `code:CLAUDE.md` 工程（finishing の行） | `code:CLAUDE.md` `選ばずに止まって聞く。問いの止まり）` |

## v4.4 — 2026-10-13

**止まる・聞くを基準で決め（安全・品質が先。時間と回数は理由にしない）、基準に当たらない止まりだけを外した。4 段（実装計画・Eval 方法・実装・Eval）で並列にできる所を並列にし、判断は文脈を引き継がない子に任せる。**
「独走が短い」に対し、過去の問い 60 件を仕分けると、基準のうえで聞かなくてよかった 20 件のうち 16 件を聞いていた一方、推奨が採られなかった・後から覆った事例が 23 件あった（推奨は当たり前には正しくない）。その 23 件を外れの元で 5 つの型に分け、外れても手落ちでない型（事実・意図）は推奨の出し方の規則にし、外れはすべて型つきで記録して、手落ちの型（記録・構造・範囲）と出し方を守らずに外れた事実・意図を数え、件数で基準の見直しの候補にする（R2 のオーナー回答、spec §2.8）。止まりを数で減らさず、基準を明文にして判定した。
spec: docs/superpowers/specs/2026-10-13-run-length-design.md、plan: docs/superpowers/plans/2026-10-13-v4.4-run-length.md、design-review: docs/DESIGN_REVIEW_2026-10-13_v4.4-spec.md（spec・29 件）・docs/DESIGN_REVIEW_2026-10-13_v4.4.md（実装）。戻り先は v4.3（と `pre-v4.4`）。**既存プロジェクトは追従しない**（当てるなら docs/APPLY_RELEASE.md）。

- PROCESS §11（新設）: 停止の基準 S1〜S6 と確認の時点（事前・事後・不要）、質問の資格（記録から導けず、事前の基準に当たるときだけ聞く）と問いの書き方、推奨の出し方（事実に依る推奨は確かめたかを書き、確かめていない事実は問いにする。意図で決まる問いは仮の推奨と前提にした意図）と推奨の外れの記録（型 A 記録・B 事実・C 構造・D 意図・E 範囲）、覆ったものの直し方（spec とオーナーの答えの原文から書き、覆った選択を前提にしたテスト・期待値は独立の期待値の子が作り直す）、今の止まり 17 件の判定（superpowers の止まりのうち基準に当たらないもの〔実行方法の選択・節目でない phase の plan の承認・finishing の 3 択（節目でない phase で最終レビューの残りが 0 ならローカル merge を選ぶ）・worktree と main・master の同意〕は pointer で前もって答える）、並列の条件（事前 1〜4・事後 5〜7）と 4 段の並列（段 1・2・4 は superpowers の dispatching-parallel-agents、段 3 は SDD）、観測の行（`plans/_RUNS.md` の Run・Asked・Unasked・Chain、ledger の Delegated・Parallel・Parallel-close・Oracle）
- PROCESS §6.6（新設）: phase（ゲートと plan の間）。節目の phase は §11 の基準で決まり、節目かどうか（当たる S）を spec に書く。節目でない phase は、出口指標が緑（phase の途中は終わった plan の verify.sh）で最終レビューの残りが 0 なら、文脈を持たない plan レビューを通して承認を待たずに次の plan へ
- PROCESS §1・§2・§5・§7・§9.3: 委譲の判定は task ごとに 4 条件（G2 Go を含む）・実行方法は plan ごと／G2 の対象モジュールの再判定は記録済みの解除条件で controller が行う（初回の判定と Kill はオーナー）／plan に `**Shared:**`・`**Oracle:**`・「決めたこと」・phase と出口指標・並列の計画（並列にできる形に task を切り、使わないなら理由を書く）／dry-run は節目の phase の plan は承認の前、節目でない phase の plan は実行の前に／独立の期待値（業務の値を持つ task の期待値を、文脈を持たない子が spec と原本から独立に作り、突き合わせる）／A判定の N 本は `**Shared:**` が なし なら、段 ⑤ が成立したハーネスで同時に／§7 に phase の出口指標の赤、コンテキスト率はセッションを畳む（見るのはユーザー）、撤退条件 ③ は基準に当たらない止まりを数える、推奨の外れの型（記録・構造・範囲は同じ型の累計、事実・意図は出し方を守らずに外れたものの累計で見直しの候補）／並列の phase の約束（§9.3）／§2.5「同じサブエージェントを短時間に何度も呼ばない」を消した（値が無く観測できない）
- pointer: 作業単位は節目の phase まで、締めは plan ごと（1〜5）と区切りで止まるとき（6）の 2 段、superpowers の止まりへの前もっての答え、並列は §11.4、子の範囲を controller が dispatch した子すべてに、読む範囲に §6.6・§11
- hook（`.claude/hooks/subagent-turn-cap.sh`・`.codex/hooks/subagent-turn-cap.ps1`）: セッション合計を子ごとのファイル `s-<session>-<agent_id>` の和にした（共有の 1 ファイルを読んで足して書くと、同時に走る子の分が消えた）。異常（自分のファイルが書けない・数字でないファイル）は同じフォルダの `anomaly.log` に残し、Claude Code では子ごとに最初の 1 回だけ systemMessage で出す。他の子のファイルは組み込みの `read` で読み、子のファイル 60 個で 1 回あたり 1.03 倍（新旧を交互に 20 回ずつ）。**PC ごとの作業**: Claude Code は `~/.claude/hooks/subagent-turn-cap.sh` を差し替える（scripts/README「ターン上限 hook」の手順）。Codex は各 repo の `.codex/hooks/` の写しを差し替え、Codex の `/hooks` で信頼されているかを確かめる（ハッシュで登録するマシンでは差し替えで黙って外れる。`.codex/hooks/README.md` ①）
- scripts/README: ハーネスの SDD 適用条件に段 ⑤（並列 dispatch）。未観測のハーネスでは、作業ツリーを分けた実装の並列（A判定の N 本を含む）を順に回す（読むだけの並列は待たない）。superpowers の改版の試験に v4.4 が依る本文の一覧。Codex の子は `fork_turns: "none"`
- DECISIONS STD-K: superpowers の止まりと並列の禁止を上書きするのは PROCESS §11.3・§11.4 で判定したものだけ
- README・START_HERE・POINTER_CLAUDE: 同時に触るのは並列の phase だけ（PROCESS §9.3）。作業単位の再説は pointer への参照に
- promote-review: (d) を毎回、節「独走と停止」の前回以降の追記から拾う（推奨の外れの型も）。**PC ごとの作業**: `~/.claude/skills/promote-review/`・`~/.codex/skills/promote-review/` の写しを差し替える
- tasks/_LEDGER: `介入<回>` は基準に当たらない止まりの回数
- R3 の最終チェックで足したもの: pointer は問いの止まり（Run 行と vault の commit だけで、答えが来たら同じセッションで続ける）と区切りの止まり（締めの 6 まで）を分けた／PROCESS §6.6 に単独の「節目」の定義と、出口指標の 1 回目の赤は直しの plan を始めてよいこと、plan レビューの子と期待値の子の格／§2.4 の対象モジュールに限る Go は新しい G-* のエントリ／GLOSSARY に「節目の phase」と MASTER の「ゲートとその出口条件」（新規複製だけ。既存プロジェクトは PROCESS §6.6 の定義が正で、札にしない）、MASTER §2 に `plans/_RUNS.md`／docs/APPLY_RELEASE に DECISIONS の STD-* と `tasks/_LEDGER.md` の冒頭の規約の当て方・戻し方／scripts/gitignore.template に `.claude/worktrees/`（新規複製に効く）／問いの止まりでも、まだ見せていない Ruling と事後確認の一覧を添える
- **リリースの後の作業（template の外）**: 週次の集約の scheduled task を v4.4 の行（`plans/_RUNS.md` の Run・Asked・Unasked・Chain、ledger の Delegated・Parallel・Oracle）に直し、推奨の外れの型の集計を足し、v1 の手順の「推奨採用率で移す候補」を外す（spec §2.5・§2.8）。v4.4 を当てたプロジェクトの次の 5 plan で効果を判定する（spec §4。品質 → 基準の順守 → 独走の順）

### 既存プロジェクトへの当て札

確かめる行は v4.3 のそのファイルに 0 件、この版に 1 件以上ある。**v4.4-1〜9・12 は互いの節を参照するので 1 組で採る**（行ごとに採否を決めると、無い節を指す PROCESS になる）。v4.4-10・11 は、その組と一緒に採る。

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.4-1 | §11.1〜§11.3: 停止の基準・確認の時点・質問の資格・問いの書き方・今の止まりの判定。冒頭に「止まる・聞く・並列の基準は §11 に置く」 | `vault:PROCESS.md` 冒頭・§11 | `vault:PROCESS.md` `停止の基準`／`vault:PROCESS.md` `質問の資格`／`vault:PROCESS.md` `安全・品質が先` |
| v4.4-2 | §11.4 並列の条件と 4 段の並列。§2.5 は Interfaces を決める所だけ 1 スレッド（「同じサブエージェントを短時間に…」を消す）。§5.4 の N 本は `**Shared:**` が なし なら、段 ⑤ が成立したハーネスで同時に（v4.4-6 と一緒に採る。並列にする前に hook の写しを v4.4 の版に差し替える）。§4: 並列の組で取り込んだ task の戻し方は §11.4 | `vault:PROCESS.md` §2.5・§4・§5.4・§11.4 | `vault:PROCESS.md` `**事前の判定**` |
| v4.4-3 | §11.5 観測の行（`plans/_RUNS.md` と ledger） | `vault:PROCESS.md` §11.5／`vault:MASTER.md` §2 | `vault:PROCESS.md` `Unasked:`／`vault:MASTER.md` `plans/_RUNS.md` |
| v4.4-4 | §6.6 phase と §7「phase の出口指標の赤」「コンテキスト率はセッションを畳む」。§8.1: 実行を次のセッションの冒頭に回すのは、ユーザーがセッションを畳むよう求めたとき | `vault:PROCESS.md` §6.6・§7・§8.1 | `vault:PROCESS.md` `節目でない phase は止まらない` |
| v4.4-5 | §1 のゲート判定の主体、§2.1 委譲の 4 条件と plan ごとの実行方法、§2.4 G2 の対象モジュールの再判定。§6.4 の G2 に「対象モジュールに限る Go を含む」 | `vault:PROCESS.md` §1・§2.1・§2.4・§6.4 | `vault:PROCESS.md` `記録済みの条件による再判定` |
| v4.4-6 | §2.2 の表に `**Shared:**`・`**Oracle:**`・「決めたこと」・phase と出口指標・並列の計画。dry-run は節目の phase の plan は承認の前、節目でない phase の plan は実行の前に | `vault:PROCESS.md` §2.2 | `vault:PROCESS.md` `**Shared:**`／`vault:PROCESS.md` `実行の前に dry-run` |
| v4.4-7 | §5.3 独立の期待値（v4.4-6 と一緒に採る） | `vault:PROCESS.md` §5.3 | `vault:PROCESS.md` `**独立の期待値**` |
| v4.4-8 | §9.3 並列の phase の約束（同時に触るのは並列の phase だけ） | `vault:PROCESS.md` §9.3 | `vault:PROCESS.md` `並列の phase の約束` |
| v4.4-9 | §7 撤退条件 ③ は基準に当たらない止まりを数える（v4.4-3 と一緒に採る）。`tasks/_LEDGER.md` の `介入<回>` も同じ意味にする | `vault:PROCESS.md` §7／`vault:tasks/_LEDGER.md` | `vault:PROCESS.md` `基準に当たる質問は数えない`／`vault:tasks/_LEDGER.md` `基準に当たらない止まり` |
| v4.4-10 | pointer: 作業単位は節目の phase まで・締めの 2 段・superpowers の止まりへの前もっての答え・並列・子の範囲・読む範囲（v4.4-1〜9・12 と一緒に採る）。local 枠から worktree の慣行を書いた vault の節を指す | `code:CLAUDE.md` 冒頭・読む順・工程・委譲・セッション運用・締めの手順・その他のルール | `code:CLAUDE.md` `節目の phase まで`／`code:CLAUDE.md` `前もっての答え` |
| v4.4-11 | DECISIONS STD-K: superpowers の止まりと並列の禁止を上書きするのは PROCESS §11.3・§11.4 で判定したものだけ、§11.1 の事前の基準は「止まるのは 4 つだけ」より広く止める（v4.4-1〜9・12 と一緒に採る）。決定の列挙に phase（PROCESS §6.6）と止まる・聞く・並列の基準（PROCESS §11）を足し、状況の「逆行した」に v4.4 の注記を足す | `vault:DECISIONS.md` STD-K | `vault:DECISIONS.md` `PROCESS §11.3・PROCESS §11.4` |
| v4.4-12 | §11.2 の推奨の出し方・推奨の外れの記録（型 A〜E）・覆ったものの直し方、§11.5 の `Asked:` の外れの欄、§7「推奨の外れの型」（v4.4-1・3 と一緒に採る） | `vault:PROCESS.md` §7・§11.2・§11.5 | `vault:PROCESS.md` `推奨の出し方`／`vault:PROCESS.md` `推奨の外れの型` |

### 既知の課題（v4.4.1 で直す）

R3 の 2 回目の直しの再レビューで残った Minor 6 件（Critical・Important は 0。オーナーの指示で次の版へ。記録は docs/DESIGN_REVIEW_2026-10-13_v4.4.md の R3）。どれも安全の止まりは外さない。

- 問いの止まりで Run 行の一言に書いた問いを、次のセッションは読む順（pointer の継続セッション・MASTER §4・§6）で読まない。答えの前にセッションが切れると、その問いは引き継がれない（基準に当たる場面にまた来れば聞き直す）。pointer の「次のセッションから見える」はそのままでは成り立たない
- 並列の組を閉じる前に区切りの止まりが来ると、締めの 1 の整形の commit が controller の作業ツリーに merge でない commit を作り、PROCESS §11.4 の検査 7 が崩れて組をやり直す（崩れは検査 7 が拾う）
- PROCESS §11.5 の行名「節目で見せた Ruling・事後確認の結果」と §6.6 の「事後確認はこの phase の終わりで見せる」が、「それより前の止まりで出す」とずれる（「止まりで見せた」「終わりまでに見せる」にそろえる）
- DECISIONS STD-I の見出し「節目をゲートとし」が、GLOSSARY の単独の「節目」（節目の phase の終わり）と範囲がずれる（STD-I に注記を足すか、GLOSSARY に範囲を付ける）
- spec（2026-10-13-run-length-design.md）§2.2・§2.4 に、R3 で PROCESS を直す前の文が 4 か所残る（「前の止まりからの」「締めの commit」「gate をまたぐ」）。正は PROCESS §6.6・§11.5
- pointer の finishing の行の括弧の重なり（「止まって聞く（問いの止まり））」）

## v4.3 — 2026-10-13

**MASTER の §4「現在地」と §6「未解決事項」が膨らみ続ける原因を、雛形の規約から除いた。** 外部評価（vault の MASTER 24 本中 13 本が肥大、ERP 447KB・gantt 399KB・fs 260KB）を雛形の設計と突き合わせると、運用の違反だけでなく雛形の規約が原因を作っていた:
§4 は「上書き」なのに蓄積する節（却下した案・環境で判明した事実）を抱え、蒸留の契機が G4 だけ／§6 の記入例が「会話で決めた変更をここに追記」で閉じ方が無い／§6 が最後の節でない（gantt で末尾に足した 86 項目が §7「用語」の下に入った）／締めの手順が LEARNINGS への追記を無条件に求める。
plan: docs/superpowers/plans/2026-10-13-v4.3-master-slim.md。戻り先は v4.2（と、未リリースの APPLY_RELEASE active を含む `pre-v4.3`）。**既存プロジェクトは追従しない**（当てるなら docs/APPLY_RELEASE.md）。
design-review: docs/DESIGN_REVIEW_2026-10-13_v4.3.md（20 件。採否は同ファイル末尾）。

- MASTER: §7「用語」を除き §6 を最後の節にした（用語は GLOSSARY が持つ）。§6 は確認待ちの問いだけ、番号は `6-<連番>` で振り直さない（次の番号は archive を通じた最大の次）、解決したら原文ごと `MASTER_archive.md`（追記のみ・起動時は読まない）へ。§4 に長さの上限（PROCESS §7）・日付付きの小見出しを作らない・並行トラックは 1 行の表。却下した案は今の plan の分だけ（plan を閉じたら消す。LEARNINGS が持つ）、環境の事実は次の作業に要る分だけ
- LEARNINGS「使い方」: 書く事実があるときだけ足す。同じ罠を繰り返したら（回数は PROCESS §7）hook・テスト・verify に落とす。付録をログの前へ
- pointer: 締めの 4 を「git に残らない事実があるときだけ」に、停止時の報告を「LEARNINGS 追記（有/無）」に、締めの 3 は MASTER §4 冒頭の引用に従う。起動用のプロンプトを別ファイル（NEXT_SESSION など）に書くなら、読んだセッションが読み終えた時点で削除する
- PROCESS §7: MASTER §4 の長さ 3,000 字（空白・改行を除く）・MASTER §6 の件数 20 件・同じ罠の再発（2 回で機械化）。§3.2 の L2 は §6 の番号付きの問い
- scripts/drift.mjs: 表に「現在地（字）」「未解決（件）」の列（PROCESS §7 を超えたら ⚠。FAIL にしない）、表の後に `tasks/_LEDGER.md` の task 行・経過の中央値
- docs/APPLY_RELEASE.md: LEARNINGS の規約と、MASTER から外す行（`MASTER_archive.md` へ行ごと）を手で当てる（§2.2）。GLOSSARY・`kept`（外した行が残ったかを数える）・戻し方は追記の文書を戻さない
- DECISIONS「今後の判断待ち」を消した（未決は MASTER §6 だけ。新規プロジェクトに効く）
- 直さないもの（評価の提案のうち雛形の設計に逆行するもの）: LEARNINGS の凍結（git に残らない事実の置き場で、ledger の回収先）、締めの 1・2 の削除（verify と ledger は安全装置）、verify.sh での文書検査（verify はコードの受入判定）、OPEN.md の新設（構成の変更が版上げと移行を生む）

- docs/APPLY_RELEASE.md（2026-10-04）: 最初の本番（ERP の v4.0→v4.1、vault ADR-084）で出た直し案 7 件を 1 件ずつ採否を決め、7 件とも入れた（採否と理由: docs/APPLY_RELEASE_FEEDBACK_2026-10-04.md）。design-review（docs/DESIGN_REVIEW_2026-10-04_apply-release-feedback.md、4 件とも修正）を通して `status: active` にした。
  主なもの: 衝突は手で編集せず、作業用の関数 `keepfm`（frontmatter を ours に）と `pick`（衝突ごとに ours／theirs／`theirs+ours:N`）で解く／3 つ目の種類「隣接の衝突」／
  関数の block は本書から node で抜く（Write ツールで写すと 4 桁の `u` のエスケープが文字に化ける。ERP で実測）／ほかのセッションを止めたかと pull を §0.4 で聞く／長い verify.sh はバックグラウンドで並行してよく、PASS の行は `diff` で比べる。
  受入（spec §5）は 3 つとも満たした: 当て札の 7 行が件数で判定でき、帰属しない行は 0（PROCESS 315→313・入口 7→8）、verify.sh は前後とも 13/13 PASS。当て札は無い（template の手順書だけの変更）

### 既存プロジェクトへの当て札

確かめる行は v4.2 のそのファイルに 0 件、この版に 1 件以上ある。MASTER の当て札は手で入れ、外す行は要約せず `MASTER_archive.md` へ移す（APPLY_RELEASE §2.2）。

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.3-1 | §6 は確認待ちの問いだけ。番号を振り直さず、解決したら原文ごと `MASTER_archive.md` へ。§7「用語」を除いて §6 を最後の節にする。文書一覧に `MASTER_archive.md`。次の番号は archive を通じた最大の次。L2 の後退も §6 に番号付きの問いを 1 つ（PROCESS §3.2）。§7 の用語は GLOSSARY へ | `vault:MASTER.md` §2・§6・§7／`vault:PROCESS.md` §3.2 | `vault:MASTER.md` `振り直さない`／`vault:PROCESS.md` `番号付きの問いを 1 つ` |
| v4.3-2 | §4 の長さの上限（PROCESS §7）、日付付きの小見出しを作らない、並行トラックは 1 行の表。§4 の引用と説明の行は締めで消さない（v4.3-7 と一緒に採る） | `vault:MASTER.md` §4 | `vault:MASTER.md` `日付付きの小見出し` |
| v4.3-3 | 却下した案は今の plan の分だけ（plan の列）。plan を閉じたらその行を消す（LEARNINGS に無ければ先に書く） | `vault:MASTER.md` §4 | `vault:MASTER.md` `今の plan に関係するものだけ` |
| v4.3-4 | 環境で判明した事実は次の作業に要る分だけ。残りは LEARNINGS | `vault:MASTER.md` §4 | `vault:MASTER.md` `次の作業に要るものだけ` |
| v4.3-5 | 締めの 3（MASTER §4 冒頭の引用に従う）・4（LEARNINGS は git に残らない事実があるときだけ）と停止時の報告（v4.3-7 と一緒に採る） | `code:CLAUDE.md` 締めの手順・セッション運用 | `code:CLAUDE.md` `git に残らない事実があるときだけ` |
| v4.3-6 | LEARNINGS「使い方」: 書く事実があるときだけ、同じ罠を繰り返したら機械化（v4.3-7 と一緒に採る）。付録の削除でログを消さない | `vault:LEARNINGS.md` 使い方・付録 | `vault:LEARNINGS.md` `同じ罠を繰り返したら`／`vault:LEARNINGS.md` `ログは残す` |
| v4.3-7 | PROCESS §7 に 3 行（§4 の長さ・§6 の件数・同じ罠の再発） | `vault:PROCESS.md` §7 | `vault:PROCESS.md` `MASTER §4 の長さ` |
| v4.3-8 | 起動用のプロンプトを別ファイルに書くなら、読んだセッションが読み終えた時点で削除する | `code:CLAUDE.md` セッション運用 | `code:CLAUDE.md` `読み終えた時点で削除` |

## v4.2 — 2026-09-28

**template の改版を既存プロジェクトへ当てる手順（docs/APPLY_RELEASE.md・draft）と、どのプロジェクトに何が届いていないかの定点観測（scripts/drift.mjs → vault `AI/Context/TEMPLATE_DRIFT.md`）を足した。**
戻り先は v4.1。**既存プロジェクトは追従しない**（当てるなら docs/APPLY_RELEASE.md）。
spec: docs/superpowers/specs/2026-09-28-apply-release-design.md、plan: docs/superpowers/plans/2026-09-28-apply-release.md。

- docs/APPLY_RELEASE.md（下書き）: v4 系のプロジェクトに版を 1 つずつ当てる手順。当てる中身はタグから、当て札は main の CHANGELOG から読む。規約の文書（PROCESS・入口）は三方向マージ、MASTER は手で入れる、frontmatter は theirs を採らない。当てる前後の差の行を突き合わせ、帰属しない行が 1 行でもあれば進まない。記録は DECISIONS の ADR 1 本と PROCESS の `template_version`。最初の本番（ERP の v4.0→v4.1）の後に active にする。design-review は docs/DESIGN_REVIEW_2026-09-28_apply-release.md（12 件とも反映）
- 各版の節に `### 既存プロジェクトへの当て札`（ID・内容・当てる先・確かめる行）を置く。v4.1 の 7 項目を遡って書いた。確かめる行が前の版で 0 件・その版で 1 件以上であることを、scripts/test/drift.test.mjs が全行について確かめる
- scripts/drift.mjs: vault の各プロジェクトの PROCESS を全タグと比べ（BOM・CRLF をそろえ frontmatter を除いた最小の差分）、書いてある版・実測の最近版・最新版との差・当てた版・食い違い・届いていない項目・MASTER 行数を表にする。template のタグと vault の HEAD だけを読む。版コミットとタグの後に 1 回回す（冒頭）
- 上流レビュー（2026-09-28）で template に採用した 3 件を反映した（レビュー docs/DESIGN_REVIEW_2026-09-28_reflect-promote-3.md）。PROCESS §5.3: 期待値は、検査する道具の出力を写さず、仕様・原本の定義から別の計算で作る（2026-09-28#3）／受入の緑が示すのは通った経路だけ。照合を飛ばす分岐は緑にせず、報告は通った経路と通らなかった経路を分ける（2026-09-28#1）。pointer: 継続セッションは最初に `git status`（この repo と、vault はこのプロジェクトの分だけ）と MASTER の食い違いを見る。締めの 3 に「実 DB・外部に書いたらその場で現在地を書き直す」（2026-09-26#16）。新規プロジェクトの pointer と plan の書き方が変わる

### 既存プロジェクトへの当て札

確かめる行は v4.1 のそのファイルに 0 件、この版に 1 件以上ある。

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.2-1 | 期待値は、検査する道具の出力を写さず、仕様・原本の定義から別の計算で作る（上流レビュー 2026-09-28#3） | `vault:PROCESS.md` §5.3 | `vault:PROCESS.md` `検査する道具の出力を写さず` |
| v4.2-2 | 受入の緑が示すのは通った経路だけ。照合を飛ばす分岐は緑にせず、報告は通った経路と通らなかった経路を分ける（上流レビュー 2026-09-28#1） | `vault:PROCESS.md` §5.3 | `vault:PROCESS.md` `受入の緑が示すのは、通った経路だけ` |
| v4.2-3 | 継続セッションは最初に `git status`（コード repo と、vault はこのプロジェクトの分だけ）と MASTER「現在地」の食い違いを見る。締めの 3 に「実 DB・外部に書いたらその場で現在地を書き直す」（上流レビュー 2026-09-26#16。入口の 2 か所） | `code:CLAUDE.md` 読む順・締めの手順 | `code:CLAUDE.md` `締めを飛ばしたセッションの痕跡` |

## v4.1 — 2026-09-27

**上流レビュー（promote-review）と既存プロジェクトの移行手順（docs/MIGRATE_v4.md・active）を足し、v4 の試行 3 件と ERP の本移行で見つけた穴を PROCESS・pointer に入れた。**
戻り先は v4.0。**既存プロジェクトは追従しない**（v4 へ移すなら docs/MIGRATE_v4.md。v4.0 から v4.1 への差分を当てる手順は次の spec で作る）。

- PROCESS §7「撤退条件（v4）」を確定した（オーナー判定 2026-09-25）。ERP での試行 3 件（所要 20 / 29 / 28.5 分、承認後の介入 0、fix round 0）はどれも撤退条件に当たらず、v4 を続ける。
  予定していた「v3 の経過との倍率」はやめた。ERP の「経過」はリードタイム（待ちを含む）で数え方が違い、値のある行も 3 本しかないため。
  条件は、①完走できない ②breaker 到達 ③承認後の介入が 1 plan で 3 回以上、のどれかが 2 plan 続いたら戻しを検討する、にした。所要時間は記録だけ（docs/TEMPLATE_LEARNINGS.md 2026-09-25）
- docs/MIGRATE_v4.md（下書き）: 既存プロジェクトを v4 の工程に移す手順。戻り点のタグ（コード repo `pre-v4`・vault `<name>-pre-v4`）を先に打つ。最初の本移行（ERP）の後に active にする
- docs/MIGRATE_v4.md（2026-09-27）: 最初の本移行（ERP、2026-09-25〜27）で出た直し案 38 件を 1 件ずつ採否を決め、36 件（一部採用 1 件を含む）を入れた（採否と理由: docs/MIGRATE_v4_FEEDBACK_2026-09-27.md）。design-review（docs/DESIGN_REVIEW_2026-09-27_migrate-v4.md、8 件とも修正）を通して `status: active` にした。
  主なもの: 差分は index 同士で全タグと比べ、測るのは PROCESS だけ／移行の状態は MASTER の「v4 移行」節だけに書く／S2〜S3 の間はほかのセッションを止める／
  入口から移した規則が読まれる経路を確かめる／**戻し方を工程の層のパスだけにした**（タグへ丸ごと戻すと、移行中に回した業務と並行トラックの commit も消える。ERP の S5 で実測）
- pointer（`scripts/pointer.template.md`）の末尾に、プロジェクト固有の道しるべの空の欄（`<!-- local:start -->`〜`<!-- local:end -->`）を足した。template の新しい版で入口を置き換えるときも、この間は残す。新規プロジェクトに効く（2026-09-27）
- MASTER の文書一覧に `specs/` の行を足した（`new-project.ps1` は `specs/` を作るのに一覧に無かった）。新規プロジェクトに効く（2026-09-27）
- スキル `promote-review`（上流レビュー）を追加した（spec: docs/superpowers/specs/2026-09-25-promote-review-design.md）。各プロジェクトの LEARNINGS から上流（vault `AI/Lessons`・`AI/Decisions`・template）へ上げる候補を、当該事象・「これがあればこうだった」・全体に適用したときのリスク付きで 1 枚ずつ出し、オーナーの判断で終わらせて vault `AI/Lessons/_PROMOTION_LEDGER.md` に残す。オーナーが呼んだときだけ動く（削除した Codex 週次レビューの「何も決まらない・時期が合わない・動きが見えない」を避ける）。件数は PROCESS §7、§10 と LEARNINGS 雛形から参照。あわせて §7「蒸留の契機」の意味を変えた（同じ教訓が出たら AI/Lessons へ直接蒸留するのではなく、上流レビューの候補にする。新規プロジェクトの挙動が変わる）。
  PC ごとに 1 回: `.claude/skills/promote-review/` を `~/.claude/skills/promote-review/` と `~/.codex/skills/promote-review/` に写す（design-review と同じ。写した後に `diff -r` で一致を確かめる）
- pointer（`scripts/pointer.template.md`）の Review Focus と不具合調査の行に `AI/Lessons` を足した（PROCESS §10 と同じ対象に。上流レビューで上げた学びが次の plan で引かれるように）。新規プロジェクトに効く（design-review R-06）
- 上流レビュー（2026-09-26）で template に採用した 3 件を PROCESS に反映した（0878976。レビュー docs/DESIGN_REVIEW_2026-09-27_reflect-promote.md）。§2.2: Global Constraints は task-brief と別のファイルにし、dispatch のたびに implementer と reviewer の両方に渡す（#5）／plan の自己点検に承認前の dry-run の 3 項目（#14）。§5.3: 新しく足す検査は、壊した写しで 1 回、狙った理由で赤になることを確かめ、コマンドと終了コードを ledger に残す。照合は件数も出す（#1）。pointer の工程節、MIGRATE_v4 S3・S4、scripts/README の superpowers の行を追従。新規プロジェクトの plan の書き方と委譲の渡し方が変わる
  あわせて §2.2 の dry-run は「実装と同じ隔離の中で」回す（Claude Code なら EnterWorktree した worktree。ERP の v4 移行 S4 で、外の worktree で回した dry-run が隔離の検査に拒否される Run 行を拾えなかった。オーナー判断 2026-09-27、docs/TEMPLATE_LEARNINGS.md 2026-09-27 の反映候補 1）

### 既存プロジェクトへの当て札

当てる手順は docs/APPLY_RELEASE.md。確かめる行は当てる先のファイルごとの固定文字列で、v4.0 のそのファイルに 0 件、v4.1 に 1 件以上ある（2026-09-28 に両方のタグで実測）。

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.1-1 | Global Constraints を task-brief と別のファイルにし、dispatch のたびに implementer と reviewer の両方に渡す（上流レビュー 2026-09-26#5） | `vault:PROCESS.md` §2.2／`code:CLAUDE.md` 工程 | `vault:PROCESS.md` `Global Constraints は task-brief と別のファイル`／`code:CLAUDE.md` `Global Constraints を task-brief と別に渡す` |
| v4.1-2 | 承認前の plan の dry-run を、実装と同じ隔離の中で回す（上流レビュー 2026-09-26#14、オーナー判断 2026-09-27） | `vault:PROCESS.md` §2.2／`code:CLAUDE.md` 工程 | `vault:PROCESS.md` `plan の自己点検に 1 項目足す（dry-run）`／`code:CLAUDE.md` `dry-run` |
| v4.1-3 | 新しく足す検査は、壊した写しで 1 回、狙った理由で赤になることを確かめる（上流レビュー 2026-09-26#1） | `vault:PROCESS.md` §5.3 | `vault:PROCESS.md` `壊した写しで 1 回` |
| v4.1-4 | 上流レビュー: §7「蒸留の契機」の意味の変更と件数の 2 行、§10 の参照、pointer の Review Focus と不具合調査に `AI/Lessons` | `vault:PROCESS.md` §7・§10／`code:CLAUDE.md` 工程 | `vault:PROCESS.md` `上流レビューの候補にする`／`code:CLAUDE.md` `AI/Lessons` |
| v4.1-5 | §7 撤退条件（v4）の確定（ERP の試行 3 件が出どころ） | `vault:PROCESS.md` §7 | `vault:PROCESS.md` `2 plan 続いたら` |
| v4.1-6 | pointer 末尾のプロジェクト固有の欄（`local:start`〜`local:end`） | `code:CLAUDE.md` 末尾 | `code:CLAUDE.md` `local:start` |
| v4.1-7 | MASTER の文書一覧に `specs/` の行 | `vault:MASTER.md` 文書一覧 | `vault:MASTER.md` `\| specs/ \|` |

## v4.0 — 2026-09-23

**工程の背骨を superpowers に渡し、template を判定と階層だけのドメイン層にした（DECISIONS STD-K）。**
spec: docs/superpowers/specs/2026-09-23-v4-superpowers-backbone-design.md、plan: docs/superpowers/plans/2026-09-23-v4-superpowers-backbone.md。
**既存プロジェクトは追従しない。**

### ① 破壊的変更

- 工程（spec → plan → subagent-driven-development / executing-plans → finishing）、task の粒度、2 段レビュー、fix round、モデルの格の選び方は superpowers 6.4.1 が持つ（版は scripts/README「superpowers の版」）
- PROCESS §8.3 を反転: 「実装フェーズで superpowers を使わない」→「工程は superpowers に従う」
- 役割: 実装役は SDD の子（implementer・reviewer）になり、単独で起動する実装役は無くなった。ARCHITECT = controller
- 入口: `CLAUDE.md` と `AGENTS.md` は同じ ARCHITECT pointer（役割ディスパッチを廃止）
- spec・plan の正本は vault の `projects/<name>/specs/`・`plans/`
- L0・L1 は fix round で直す。再生成は L2・L3 だけ（STD-H）
- モデルの選択: 契約雛形の frontmatter による処理系の宣言を廃止。controller が格を選び、ROLE_BINDING §8.2 の「ハーネス × 格 → モデル」で引く（§1〜§7 は v3 系用にそのまま残した）（vault ADR `AI/Decisions/2026-09-23_v4-sdd-model-selection.md`）
- controller（= ARCHITECT）の既定モデルを claude-opus-5-5 に上げた（ROLE_BINDING §2。旧い既定 claude-opus-5 は alternates へ。オーナー決定 2026-09-23、vault ADR と同じ）

### ② 削ったもの（spec B 表）

- `pipeline/` 一式（preset.mjs、presets と `_history`、references、pipeline-workflow スキル、preset・workflow・workflow-smoke のテスト）、`.claude/workflows/pipeline-workflow.js`、`.claude/agents/pipeline-*.md`
- `tasks/_TEMPLATE.md`（plan に吸収）、`tasks/_archive/`、`scripts/pointer.executor.template.md`、コード repo の `.handoff/`
- PROCESS の旧 §2.2（実装役の読む範囲）、§5.6（plan の自己点検へ移設）、§10.1〜10.5、§7 の「Pipeline の差戻し」「agent の maxTurns」「契約の長さ」の行と reviewer 採用線の値（ROLE_BINDING へ移設）
- DECISIONS STD-J（STD-K が Supersedes）
- new-project の配布から Workflow・契約雛形・実装役用 AGENTS.md・Pipeline の案内

### ③ 足したもの

- PROCESS §2.2「plan に載せる追加規約」（Global Constraints に写す規約、task ごとの Level・Eval 行、Review Focus、データ越境の自己点検）
- PROCESS §3.2「ledger の回収」（SDD の作業フォルダが消える前に vault の `plans/<plan名>.ledger.md` へ）、§10「学びを引く（pull 型）」、§7 に「蒸留の契機」「撤退条件（v4）」
- vault-search（Claude・Codex）が全プロジェクトの `LEARNINGS.md` を探索対象に
- new-project: vault に `specs/`・`plans/`・`plans/_archive/`、コード repo に `.opencode/agent/`（格ごと 3 つ）、`.gitignore` に `.superpowers/`
- `scripts/test/`（refs を `pipeline/test/` から移設、layout を新設）: `node --test "scripts/test/*.test.mjs"`
- `archive/`（v3.0.3・v3.0.4 の再現に要る repo 外の物。archive/README.md）
- `tasks/_LEDGER.md` の列を Eval・fix round・保留に
- scripts/README「superpowers の版」「OpenCode の格ごとの agent」、適用条件表に Claude Code のモデル引数だけの委譲（2026-09-23 観測）
- scripts/README「ベンダー更新への追従」（Claude Code・Codex CLI・OpenCode・superpowers の版の表と、版が変わったときに回す試験）

### ④ マシンごとの移行手順（PC ごとに 1 回）

1. template を pull して v4.0 にする（`git pull --tags`）。vault も pull する（ROLE_BINDING の改訂）
2. 旧 Pipeline の生成物（`~/.claude/agents/pw_*`、`~/.codex/agents/pw_*`、`~/.claude/skills/pipeline-workflow/`、`~/.codex/skills/pipeline-workflow/`）は**消さない**。
   v3 系プロジェクトが Pipeline を使うため。v4 の工程は名前が違う（superpowers のスキル）ので衝突しない。最後の v3 系プロジェクトが無くなったら消す（写しは `archive/machine-v3.tar.gz`）
3. superpowers を 6.4.1 に揃える（scripts/README「superpowers の版」）。OpenCode は `opencode.jsonc` の `skills.paths` と `plugin/superpowers.js` を `6.4.1` に
4. マシンスコープの写しを更新する: `~/.claude/agents/vault-search.md`、`~/.codex/agents/vault-search.toml`、design-review スキル（`~/.claude/skills/design-review/`・`~/.codex/skills/design-review/`）
5. ターン上限 hook はそのまま
6. `~/.codex/agents/codex_executor.toml` は v3 系プロジェクトが使うので残す

### ⑤ v3.0.3・v3.0.4 への戻し方

手順の表は archive/README.md。v3 系と v4 系は並べて使える（ROLE_BINDING は §1〜§7 が v3 系・§8 が v4 系、この PC の Pipeline 一式は残してある）ので、
既存プロジェクトは何もしなくてよい。template を戻すときは `git checkout v3.0.3`（または `v3.0.4`）。vault の ROLE_BINDING は `git -C ../vault checkout template-v3.0.4 -- AI/Context/ROLE_BINDING.md` で v3.0.4 当時の内容に戻る（v4 で §8 を足し、§2 の既定を claude-opus-5-5 に上げたため、§8 を消すだけでは戻らない）。Pipeline 一式が無い PC では戻した clone で `node pipeline/preset.mjs install`、
superpowers は `archive/` の tar を展開する。復元訓練の結果は docs/RESTORE_DRILL_2026-09-23.md。**モデルの振る舞いは戻せない**（記録にあるのはモデル ID と試験日だけ）。

## v3.0.4 — 2026-09-23（2026-09-22〜23 の未リリース分を版として確定。v4 の作業前の戻り先）

**v4 の検討記録**（規約本文は不変）: docs/handover_project_template_v3.md・docs/handover_v3_conversation_log.md（引継ぎ原本）、docs/DESIGN_PROPOSAL_v4_2026-09-23.md、docs/superpowers/specs/2026-09-23-v4-superpowers-backbone-design.md（spec、承認済み）、docs/DESIGN_REVIEW_2026-09-23_v4-spec.md、docs/superpowers/plans/2026-09-23-v4-superpowers-backbone.md（v4 の実装計画）。

**reviewer 捏造率試験（4 系統: haiku / sonnet / DeepSeek V4 / luna-low。docs/TEMPLATE_LEARNINGS.md 2026-09-22）の反映。**
誤りは Important 以上の判定ではなく Minor・Assessment・行番号に集中したため、モデルに依らない規約を 2 つ入れた。数値（判定線）は入れない。

- PROCESS §10.3: Minor・Assessment 欄の文言や `file:line` の誤りを「止めない」に追加（記録に留める）。停止・差戻しの根拠は「止める」の項目（要件 ID 付きの不合格・受入コマンドの非 0。reviewer 書式では Critical / Important・❌）に限ると明記
- `.claude/agents/pipeline-evaluator.md`: 所見ごとに引用箇所を出力前に現物で再読し、一致しない所見は出力から外す（design-review スキル手順 7.5 と同じ規律・同じ「（再読済）」の印）。`pipeline/preset.mjs` がこの本文を Claude / Codex の生成 agent に写すので置き場は 1 箇所
- superpowers 側のプロンプト（task-reviewer 等）は未編集。SDD 経由で同じ規律を効かせる置き場は本設計で決める

**P1（Codex gpt-5.6-sol reviewer）・P3（OpenCode 4 段ゲート）・P4（Codex hook 登録）の結果の固定（docs/TEMPLATE_LEARNINGS.md 2026-09-22 続3）。**

- PROCESS §7: 「reviewer 採用線」を 1 行追加（捏造率・再現率・誤棄却の線と式。他の文書には写さない）
- scripts/README: 「ハーネスの SDD 適用条件（4 段ゲート）」表を新設し、Codex（Windows ネイティブ）と OpenCode の判定を記録。Claude Code は smoke 未実施で未観測
- scripts/README: Codex の「委譲が完了しない」制約は codex-cli 0.154.0 で再現せず「委譲は可、上限は未確認」に書き換え。WSL2 切替の解除は保留
- PROCESS §9: OpenCode の「委譲未対応」を README の表への参照に
- `pipeline/presets/pipeline_workflow_codex.json` は未変更（evaluate = gpt-6-astra は未試験。指摘のみ）。ROLE_BINDING（vault）にも触れない

**Codex ターン上限 hook の稼働（2026-09-23。docs/TEMPLATE_LEARNINGS.md 同日）。**

- `.codex/hooks/subagent-turn-cap.ps1`: `$Enforce = $true`。子の payload に `agent_id` があることを実測で確認したため（README ②の順序どおり）。上限到達時の block の実発動は未観測
- `.codex/hooks/README.md`: ①に「0.154.0 では trusted プロジェクトの hook はハッシュ登録なしで Trusted。`/hooks` で確認、未承認なら `t`」を追記。②に 2 段の切り分け結果（親: `agent_id` 無し、子: `agent_id` / `agent_type` あり）
- scripts/README: 適用条件表の Codex ④ を成立に、SDD 適用を「可」に。Codex 制約段落から「上限なしで委譲が走る」を外し、WSL2 切替要求の解除は本設計へ
- `pipeline/presets/pipeline_workflow_codex.json`（2026-09-23 P7b）: evaluate を gpt-6-astra / medium → gpt-5.6-sol / low（reviewer 採用線を通過した構成。astra は未試験）。audit / implement は不変、旧版は `_history/` に保存。ROLE_BINDING（vault）は未変更

**WSL2 切替要求の解除（2026-09-23）。** 根拠は 2026-09-22 の sdd-smoke（Windows ネイティブで委譲・SDD 1 周が完走）と 2026-09-23 のターン上限 hook 稼働（scripts/README「ハーネスの SDD 適用条件」表の Codex 列、`.codex/hooks/README.md` ①②）。DECISIONS.md に Codex ハーネス・WSL2 の ADR は無く（vault 側 `2026-07-29_codex-harness.md` が該当）、新規 ADR は作らずここに理由を残す。

- scripts/README「Codex で運用する」: 見出しの根拠日付に 09-22〜23 を追加、「制約は 1 組だけ」を「マシン固有の制約は無い」に、Mac/Windows 表の Codex 列を適用条件表への参照に、Codex 段落の「解除の記載は本設計で行う」を解除済みの記述に（WSL2 は選択肢として残す。hook 稼働の詳述と WSL2 パスの値は段落から外し、適用条件表・pointer・vault-search に一本化。design-review で重複・値の散在として検出）
- docs/HANDOFF.md: §2.2 の「委譲が完了しない」学び・§3 の不具合 #6・「本設計で決めること」の WSL2 項に日付付きで解除を上書き（本文は残す）
- `.codex/hooks/README.md`: pwsh 起動の理由から「委譲が動く Mac/WSL2」の含意を外す
- 選択肢として残したもの: pointer.template / vault-search（md・toml）の WSL2 パス、scripts/README・LEARNINGS の「Mac / WSL2」コマンド例。履歴（CHANGELOG v1.5・v2.1、DESIGN_REVIEW）は不変

**Claude Code の 4 段ゲート（P8、2026-09-23。docs/TEMPLATE_LEARNINGS.md 同日）。** 3 ハーネスすべてで SDD 適用可が揃った。

- scripts/README 適用条件表: Claude Code 列を ①〜④ 成立・SDD 可に（sdd-implementer = sonnet / sdd-reviewer = opus、fix round は SendMessage で resume、hook は 10 本すべてに `a-<agent_id>`）。証拠に `C:\Dev\scratch\sdd-smoke-claude\REPORT.md` を追加
- 同表の下に共通の落とし穴を 1 行: agent 定義はプロジェクト配置なので cwd が違うと読まれない（Claude Code・OpenCode の各 1 回目が無効試行になった）

## v3.0.3 — 2026-09-22

**Codex 側で実行した design-review（docs/DESIGN_REVIEW_2026-09-22_v3.0.2.md、9 件）の修正。** 規約と実装の受渡しを突合した指摘で、うち 3 件は今日の修正が生んだもの。

- 停止上限が EXECUTOR に届いていなかった（§7 の値を pointer から外した副作用）。契約 §3 に「停止上限」欄を置き、AGENTS.md §A はそこを参照。§7 に契約への転記を例外として明記
- `requiredFaces` を必須項目に（省略すると空配列として Eval が通っていた）。無い場合も明示的に `[]`
- 監査の再利用キーを契約 hash だけから「契約・入力 hash・judge hash・環境注記」の全体に。どれかが変われば再監査
- 契約 hash の定義を 1 つに: `## 9.` 見出しより前の SHA256。`node pipeline/preset.mjs contract-hash <契約>` を追加。結果欄・起票前チェックの追記で hash は変わらない
- PROCESS §8.1 コミット前チェックの導入文が逆（「1 つでも該当したらコミットしない」→「1 つでも満たさなければ」）
- verify 雛形のコメント「契約 §6 から転記」が、契約 §6 が verify 自身を呼ぶ現行では自己呼出になる。「実体検査を ARCHITECT が登録する」に
- POINTER_CLAUDE の手動手順に `tasks/` の複製を追加。README の手動手順と scripts/README の Codex 起動例（重複）を正本への参照に
- LEARNINGS 雛形に残っていた 2026-08-17 の実ログを docs/TEMPLATE_LEARNINGS.md へ移動（新規プロジェクトに配布しない）
- 22/22 pass（contract-hash のテスト追加）

## v3.0.2 — 2026-09-22

**design-review スキル自体の点検と、その過程で見つかった小さな欠陥の修正。**

- design-review スキル: 正本の決め方を「記録された変更意図 > 実装 > 最初に読む文書 > 新しい側」に（v3.0 の退行確認で実装が誤っていた事例に対応）。手順 7.5「出力前に引用を再読する」と手順 8「前回記録との照合は最後に」を追加。「スクラッチパッド」など Claude Code 固有の語を除去。`~/.codex/skills/design-review/` にも同じ内容を配置
- pointer 2 種: PROCESS §7 の値（2 回・50%）の写しを外し、§7 参照のみに
- pipeline/README: INCOMPLETE の条件を実装どおりに（`unverifiedRequired` 以外に `evidence`・候補 hash・返却物・受入コマンドの記録）。監査が 1 件でも不合格なら run 全体が止まる仕様を明記
- SKILL（pipeline-workflow）: 「実装と Eval は直列」の主語を明確化（同一タスク内は常に直列、並列はタスク単位）
- スキルの再現性の実測: 同じ範囲を能力の違うモデル 3 種で実行。出力の形は保たれるが、弱いモデルは記憶や前回記録から指摘を作り現物と食い違う（8 件中 5 件が誤り）。引用の再読を必須にすると捏造は減るが、発見数は主題 6 と大きく落ちる。**正本の判断と網羅性はモデル能力に依存する**（docs/DESIGN_REVIEW_2026-09-22.md 第 5 回）

## v3.0.1 — 2026-09-22

**v3.0 に対する退行確認（design-review 第 4 回）で見つかった、書き直しで新たに入った矛盾の修正。**

- Eval の必須項目の出典を契約 §6 の表に統一。Workflow の `tasks[i].requiredFaces` を必須とし、監査が挙げた `judgeBlindFaces` は参考（未確認は所見）に。規約と実装が逆だった
- Workflow は `executor` が `fast` / `agentic` でなければ `invalid_task_contract`（`default` を通していた）
- PROCESS §10.3 に実装にある停止条件（提出物不足・候補 hash 未照合・証拠パスが空の PASS）を明記。L2 契約は Pipeline 1 巡で受理しない旨を SKILL と §10.3 に
- AGENTS.md 雛形の起動時照合（契約は vault 配下）と両立しない「契約をコード repo にコピーして渡す」運用を削除（PROCESS §9.4 も）
- 契約の上限を観測可能に: 「本文 80 行」（空欄雛形が既に超える）→「ファイル全体 220 行以内（`wc -l`）」
- `.handoff/<ID>/` の削除時期を「accepted / recycled / killed で確定したとき」に統一。契約雛形 §8 の「再生成前に削除」を撤回
- §7 表: `rework_limit` の値の写しを外し、同一 issue 2 回と agent の maxTurns の行を追加。G-001 書式の重複を DECISIONS 参照に
- 書式区分の定義を START_HERE §0 から MASTER §2 へ（vault に複製される側が正）。PROCESS が指す `scripts/` `pipeline/` `.codex/hooks/` は雛形 repo にある旨を冒頭に明記
- verify.ps1 雛形の「サブエージェントのラッパーにする」旧本文を削除。`artifacts` の意味（returned/ に置く物）を README に定義
- refs.test: 同じ行で文書名が出ている無名 `§n` も解決（`PROCESS §2 / §8.4` の壊れた参照を検出）。scripts/README の §8.4、START_HERE の STD-A〜I を修正
- 21/21 pass

## v3.0 — 2026-09-22

**継ぎ足しで生じた重複・矛盾を、実装側を正本にして 1 パスで書き直した。** 原則は「各規約は 1 箇所に 1 回、
数値は PROCESS §7 の表だけ、ハーネス固有は §8・§9・scripts/README」。入力は docs/DESIGN_REVIEW_2026-09-22.md
（design-review 3 回分の和集合）。戻り先は v2.5（直前の状態をそのまま版として刻んだもの）。

### 速度
- Pipeline: 同じ run の `resume` は承認を保持する（承認は digest に束縛。`check` が機械検査）。差戻しごとの再承認を廃止
- Workflow: 契約 hash が同じ監査を `priorAudit` で再利用し、rework 起動で監査を繰り返さない。監査は並列
- Workflow: 実装・Eval の並列化を opt-in（プリセット `limits.parallel` かつ書込範囲が互いに素かつ `sharedResources` 無し）。既定は直列のまま
- EXECUTOR の検証入口から OS 分岐を撤去。契約 §6 の入口（既定 `bash scripts/verify.sh`）に統一（AGENTS.md 雛形・PROCESS §9.2・verify.ps1 ヘッダ）
- ターン上限 hook を repo に同梱（`.claude/hooks/subagent-turn-cap.sh`）。導入手順を scripts/README に、PC 移行手順に 1 行。Codex 側 hook は `pwsh` 起動に変更（Mac/WSL2 で起動できるように）

### トークン
- new-project が `pipeline-{planner,implementer,evaluator}.md` を配布しない（実行時は生成 `pw_*` のみ。`install-claude-project` も同様）
- pointer CLAUDE.md をハーネス中立にし 122→79 行。締めの手順に Claude/Codex の分岐 1 行、上限の数値・経緯文を削除、WSL2 パス追加、pull → HEAD 確認
- PROCESS 756→685 行。§8 を 90→40 行（Codex 例外 §8.4 を §8.1〜8.3 に吸収）、§10 を再構成（§10.3「独立 Eval が止める条件」新設、Pipeline 規則は SKILL/README 参照）、§9.1 のディスパッチ本文を雛形参照に
- 契約雛形 169→140 行。本文上限を「80 行以内」（§7）に。Pipeline の digest は §9 結果欄（契約 hash の対象外）
- pipeline-workflow SKILL 101→69 行（共通 / Claude のみ / Codex のみ）。pipeline/README 193→133 行（モデル名の表を削除、`list` 参照）
- 実装仕様 CLAUDE.md 雛形 96→61 行（ARCHITECTURE と重複する 5 節を参照化）。README / START_HERE / POINTER_CLAUDE の起動コマンドを scripts/README の 1 箇所へ

### Eval の過剰棄却
- Workflow の判定: `unverified` → `unverifiedRequired` + `notes`。必須未確認だけが INCOMPLETE の理由になる
- 受入コマンド（`accept`）の exit 0 だけを要求。診断コマンド（陽性対照・変異検査）の非 0 は記録され不合格にならない
- Eval の既定焦点を契約全体から `judgeBlindFaces` に。「不明は不明と記せ」の注入を削除（実効値は親が `run.actual` に記録）
- 契約 §6「judge が緑でも守られた証拠にならない面」を必須欄にし、Eval の必須項目の出典にする（下流を緩める前提）

### 沈黙する失敗
- 報告経路を 1 つに: `.handoff/<ID>/returned/REPORT.md`。単独セッションの EXECUTOR はファイルに書き、サブエージェント/Workflow は返り値で返して親が保存（PROCESS §1.2・§3.2、AGENTS.md §A、契約 §8）
- `.handoff/` の削除条件を「契約が accepted / killed で確定したとき」に。Pipeline の run は回収まで残す
- 役割ディスパッチに例外: `/pipeline-workflow` `$pipeline-workflow` で始まる指示はタスクIDを含んでも ARCHITECT
- EXECUTOR の起動時プロジェクト照合（契約パスが当該プロジェクト配下か）を AGENTS.md 雛形に追加（worktree f6c3091 の未マージ改善を取り込み）
- STD-F「CLAUDE.md のみ」→ 両入口、STD-G の束縛の所在を ROLE_BINDING に統一、STD-H の上限を §7 参照、STD-J（Pipeline）新設
- ARCHITECTURE §5・START_HERE §3 の構成図を new-project の生成物に一致。scripts/README から ROLE_BINDING の値の写しを削除
- PROCESS §9.4 に EXECUTOR 用起動コマンド（Codex は `--add-dir` 無しで読み可・書き拒否。Claude Code は機構なしと明記）
- verify.md / vault-search.md を TOML 側と同文に（WSL2 パス、引数付き入口）。maxTurns は役割定義の frontmatter が正で生成器が読む
- `--vault` を Claude の prepare で必須に。`.gitignore` に `.claude/worktrees/`

### 検証
- `node --test pipeline/test/preset.test.mjs pipeline/test/workflow.test.mjs pipeline/test/refs.test.mjs` → 21/21
- 新設 `refs.test.mjs`: 相対リンクの解決、`DOC §n.m` の見出し存在、`STD-*` の定義、`__PROJECT_NAME__` の残置を検査（トラブル #4 の再発防止）
- 実モデルの実走・Mac での Claude hook・Codex hook の matcher は未検証（DECISIONS STD-J「保証の範囲」）

### 変更していないもの・残る作業
- 暫定閾値は実測 0 件のまま（§7 に明記）。80 行・2 回は根拠のない仮置き
- vault 側（ROLE_BINDING、ADR `2026-07-29_codex-harness.md`）は本 repo の範囲外。ARCHITECT on Codex の宣言は vault で閉じる
- 既存プロジェクト（fs / erp / gantt）は追従しない。`wire-claude-project` は ERP 形式の互換用として残置
- Codex の verify/vault-search TOML の生成物化、effort の統一は先送り

## v2.5 — 2026-09-22（2026-09-20〜21 の未リリース分を版として確定）

- 名前付きPipelineプリセット、起動スキル `pipeline-workflow` を追加。
- 起動ごとの設定確認、今回限りのoverride、承認済み設定の固定、生成agent定義、修正回数の保存を追加。
- Codex初期プリセットを契約監査 Astra/high・実装 Sol/low・独立Eval Astra/medium に設定。親セッションはCodex側で Astra/high を選択する。
- Windows/macOS/Linux共通のインストーラとプリセット追加・別PC移行手順を追加。
- Claudeの既存Workflowへ設定確認とプリセットを接続する明示的な移行コマンドを追加。
- Claude Dynamic Workflow本体・3役の定義・プロジェクト用スキル入口を汎用化し、新規プロジェクトへ配布。既存repo用の明示インストーラも追加。
- 契約監査の再導出、judgeで測れない面、親による報告保存、検証入口の区別をPROCESSとタスク契約へ反映。
- verifyサブエージェントが入口を自分で選ぶ分岐を外し、契約§6「実行入口」の指定（既定は `bash scripts/verify.sh`）に従わせた。`.ps1`は人が対話実行する入口として残す。
- 起動名を `pipeline-workflow` 1本に統一し、旧 `pipeline` 入口の配布を廃止（既存の導入分は削除せず放置）。
- Workflowは提出前検査も直列化し、停止・機械検査失敗をEval前に検出。修正は1巡ごとに親へ返し、保存した予算で制御。[移植元・判断・検証範囲](pipeline/references/claude-workflow-port.md)。
- 実処理・モデル比較は未実行。設定管理と停止分岐のテストを実施。
- 本版は v2.4.1 タグ以降 main に蓄積していた内容をそのまま版として刻んだもの（v3.0 の書き直しの戻り先を確定するため）。docs/HANDOFF.md・docs/DESIGN_REVIEW_2026-09-22.md・`.claude/skills/design-review/` を同梱（複製対象外）。

## v2.4.1 — 2026-09-13

**同一仕様内の差戻し・検証の重複を減らす運用を雛形へ移植。**

fs_mono_repo・erp_mono_repo・gantt_pmに適用した共通フローをPROCESS §10へ集約。
契約に対象版・提出先・環境・終了条件を固定し、通常修正は同じ契約へ返す。
前提不足は実装不合格と区別し、短周期ポーリングや空報告を理由とする重複起動を避ける。
独立評価、既存の停止閾値、L1以上の再生成、必須の全体・変異・実機検査は維持する。

- ARCHITECT pointerから起票・回収・再委譲時に§10を参照する。
- EXECUTORには契約経由で必要条件を渡し、設計文書の読込・vault書込権限を広げない。
- タスク契約に提出前確認・差戻し・再検証の記録欄を追加する。
- `executor: fast`は役割であり、サービスのFastモードとは別。モデル設定は変更しない。
- 新規複製に適用。既存プロジェクトは自動更新しない。進行中契約の期待値・judgeは変更しない。

生成スクリプトの変更は不要（PROCESS・タスク雛形・両pointerを既に複製する）。
消費削減効果は未測定であり、利用枠への換算や削減率を保証しない。

## v2.4 — 2026-09-11

**役割ディスパッチを両方の入口に置く（EXECUTOR の入口が塞がっていた欠陥の修正）。**

**欠陥**: v2.0 は役割ディスパッチを `AGENTS.md` だけに置いた。当時の前提は
「EXECUTOR は Codex / OpenCode、ARCHITECT は Claude Code」で、それなら閉じていた。
ところが ROLE_BINDING で **2026-08-22 に `fast` が deepseek-v4-pro（opencode）→
claude-sonnet-5（claude-code）へ差し替えられ**（理由: opencode 経路が実行不能）、
主力 EXECUTOR のハーネスが Claude Code に移った。**Claude Code は `CLAUDE.md` しか
自動で読まず、そこにディスパッチが無い。** そのためタスクID付きで起動しても
`AGENTS.md §A`（EXECUTOR 規約）が届かない状態が、v2.2 / v2.3 を通じて残っていた。

届かなかったもの: 「MASTER / PROJECT / ARCHITECTURE / PROCESS / DECISIONS /
LEARNINGS は読まない」「vault への書き込み禁止」「コミットしない」「停止条件と
`.handoff/` 報告契約」。代わりに `CLAUDE.md` の「読む順」と「締めの手順」が、
全文書の読み込み・MASTER 上書き・LEARNINGS への append・commit を指示する。
**PROCESS §1.2（vault への書き込みは ARCHITECT のみ＝不変条件）の侵害**にあたり、
かつ**赤にならず沈黙する**。ROLE_BINDING §3.2 が L2 タスクに `fast` を必須と
しているため、最も高くつく領域ほどこの経路に乗る。

- 新設: `scripts/pointer.template.md` 冒頭に役割ディスパッチ（タスクIDありなら
  `AGENTS.md §A` へ送る）。以降の本文を `§B ARCHITECT` として明示
- 改訂: `scripts/pointer.executor.template.md` の ARCHITECT 分岐を
  「**最初のツール呼び出しで** `CLAUDE.md` を読む」と**行動**で書く
  （「〜に従うこと」では、実際に開いたかを観測できない）
- 改訂: PROCESS §9.1 を「両方の入口に同じディスパッチを置く」に。表と理由も更新
- 改訂: POINTER_CLAUDE.md の表。`AGENTS.md` は **Claude Code しか使わない構成でも必須**
  （EXECUTOR の送り先になるため）。frontmatter の版も現行に更新
- 改訂: `scripts/README.md` のマシン既定「Windows = Claude Code / Mac = Codex」を**撤回**。
  効率で選んだ既定ではなく不具合1件の回避策だったため、制約の記述に置き換えた。
  あわせて「役割とハーネスは別軸」と現行の束縛を明記
- 改訂: README.md・START_HERE.md の「`AGENTS.md`（Codex）」という説明。
  Codex 専用に読める書き方だったため「両方置く」に統一

**移植性**: `new-project.ps1` は既に `CLAUDE.md` と `AGENTS.md` を無条件で両方生成する。
スクリプト変更は不要。既存プロジェクトは追従しない（雛形の規約どおり）が、
**`fast` を宣言して Claude Code に実装を出しているプロジェクトは影響を受ける。**
その場合は2つの pointer を差し替える。

**残る作業（本版では触れていない）**: vault の ADR
`AI/Decisions/2026-07-29_codex-harness.md` は旧既定（Mac = Codex）のまま。
ROLE_BINDING の `default.harness: claude-code` とどちらが正かは別途の判断
（ROLE_BINDING §6.1 では `default` の差し替えに ADR が必要）。

**教訓**: **束縛（ROLE_BINDING）の差し替えは、入口ファイルの前提を壊しうる。**
`harness` を変えたら、その役割の規約がそのハーネスの入口に載っているかを確認する。
ROLE_BINDING §6.2 の実行手順に、この確認は含まれていない。

## v2.3 — 2026-09-06

**不可逆層の侵害検出を自己申告から外す（判定種別は増やさない）。**

出典: `vault/AI/Decisions/2026-09-05_invariant-eval-kind.md`（決定 **Recycle(L1)**）。
判定種別 I の新設は**採らなかった**——`eval_kind` の語彙を増やす波及に対して、
得られるものが「失敗を L2 とする帰結の割り当て」だけであり、それは §3.1 の1行で足りる。

- 改訂: PROCESS §3.1 に「宣言は自己申告。不可逆層（L2境界）由来の無条件検査の赤は
  `level_declared` の宣言に優先する後退トリガー」
- 改訂: PROCESS §5.3 に「不可逆層由来の無条件ステップは `verify.*` から外さない」
- 改訂: PROCESS §5.4.2 に「欠落の受け皿は契約から独立した無条件ステップである」
- 改訂: tasks/_TEMPLATE.md `level_declared` の説明に1文

**入れなかったもの**（同 ADR で Hold / 不採用）: `eval_kind` への `I` の追加／
§3 不変条件の INV-ID 参照化／§6 へのスイート実行行。
不変条件スイートの新規作成が Hold（基準率が未確定）のため、参照先が存在しない。

**移植性**: 本版は検査の実体に触れない。スイートを持たないプロジェクトでは
走る検査が無いだけで規約は同じに読め、§3「不変条件」は自由記述のまま壊れない。
不可逆層の節番号にも依存しない（`## 11.` でも `## 不可逆層（L2境界）` でも成立する）。

## v2.2 — 2026-09-06（proj-erp_mono_repo で 2026-08-19 に先行適用・本体へのバックポート）

**A判定の限界の明文化／G2 出口条件の緩和／並列実行の独立性／_LEDGER の追記位置。**

> **経緯**: 本版は proj-erp_mono_repo で 2026-08-19 に先行適用され（vault `76e31b8`）、
> `template_version: v2.2` を刻んだまま**本体へのバックポートが 2026-09-06 まで漏れていた**。
> その間、原本の `VERSION` は v2.1 のままで、v2.2 はどのプロジェクトにも複製されなかった。
> **先行適用したら同じセッションで本体へ戻す**（`AI/Lessons/template-defects-carryover.md`
> の趣旨は「テンプレート本体の次期改訂で直す」であって、プロジェクト側で直して終わりではない）。

- 新設: PROCESS §5.4.2 A判定が検出できないもの（受入判定そのものの欠落は検出しない。
  §4 裁量の全選択肢が受入を通ることを ARCHITECT が事前確認する）
- 改訂: PROCESS §5.4 に採用基準「差分最小」が簡潔化を部分代替する旨を1ブロック
- 改訂: PROCESS §6.4 G2 必達を「**委譲対象**モジュールが M判定を持つ／委譲対象外は
  M 以外でよい」へ緩和（保留モジュールを含む構成では原理的に通らなかった）
- 改訂: PROCESS §9.3 を「並列実行の独立性」へ全面書換（ツールの隔離機能を A判定の
  担保に使わない・実装は戻り値で回収・継続セッション冒頭で `git log -1`）
- 改訂: tasks/_TEMPLATE.md 起票前チェックに1項目（§4 裁量が全て受入を通るか）
- 改訂: tasks/_LEDGER.md の節順入替（台帳の表を EOF へ＝`>>` 追記が表末尾に落ちる）

## v2.1 — 2026-08-17

**ROLE_BINDING（束縛の共有領域への引き上げ）。**

- 新設: `vault/AI/Context/ROLE_BINDING.md`（vault 共有。テンプレには含まれない）
- 新設: `vault/scripts/audit-binding.ps1`（乖離検出。MASTER は自動修正しない）
- 改訂: MASTER §5 を役割⇄モデル表から **ROLE_BINDING へのポインタ**に
- 改訂: PROCESS §1 に束縛の所在と「無宣言は DEFAULT」を明記
- 新設: PROCESS §5.4.1 不可逆層は `fast` + A判定を必須（DEFAULT に逃げない）
- 改訂: tasks/_TEMPLATE.md frontmatter に `executor`、起票前チェックに L2 の条件
- 改訂: tasks/_LEDGER.md に `executor` 列と ROLE_BINDING 変更時の区切り行
- 改訂: DECISIONS STD-G に束縛の所在と宣言方式を追記

## v2.0 — 2026-08-16

**支柱8本化（PROCESS 新設）／役割分離・タスク契約・ゲート・評価層。**

- 新設: PROCESS.md（支柱8本目。作業の回し方）
- 移設: PATTERNS §7 委譲・§9 ツール運用 → PROCESS。PATTERNS をコード規約に純化
- 新設: 書式区分（書き直す / 追記 / 派生物 / 固定）。MASTER §2 に列を追加
- 新設: tasks/（契約＝再生成の単位、_LEDGER＝実測）
- 新設: ARCHITECTURE §11 不可逆層（L2境界）
- 新設: DECISIONS STD-G / H / I、および `G-*` ゲート判定系列
- 新設: O判定（運用判定）を G3 の必達出口条件に
- 新設: PROCESS §1.2 vault 書き込みは ARCHITECT のみ（EXECUTOR は `.handoff/` 経由）
- 新設: PROCESS §9 ハーネス非依存の運用（役割ディスパッチ / verify のスクリプト化 /
  worktree 分離 / Obsidian グラフ保護）
- 改訂: STD-E の「コア凍結」を G2 と同一境界と定義
- 改訂: AGENTS.md を「役割ディスパッチ + EXECUTOR pointer」に。
  `pointer.codex.template.md` は廃止
- 改訂: VERIFIER の実体を `scripts/verify.sh` / `.ps1` に移し、サブエージェント定義は
  ラッパーに縮小

## v1.5 — 2026-07-29

**実機検証の反映。** v1.4 で用意した Codex 対応を Mac・Windows の両方で通し確認し、
結果に基づいて役割分担を確定した。**文書体系の変更はなく、運用の確定と落とし穴の記録のみ。**

### 検証結果（`proj-codextest` / `proj-codextest2`）

| 項目 | Mac | Windows ネイティブ |
|---|---|---|
| `new-project.ps1` | ✅ pwsh 7 | ✅ PowerShell 5.1 |
| AGENTS.md ＋ vault 探索・読み取り | ✅ | ✅ |
| `--add-dir` による vault への書き込み | ✅ | ✅ |
| **サブエージェント委譲** | ✅ 出力契約どおり | ❌ 完了しない |

- スクリプトは**両ランタイムで独立に確認**（5.1 と pwsh 7 は別物のため）。
- TOML サブエージェントは Mac で定義どおりに動作（`## 該当` → 抜粋 → 次に読むべきファイル）。

### 決定
- **Windows = Claude Code / Mac = Codex** を既定とする。Windows ネイティブの Codex は
  委譲が完了しない（`/root/...` という POSIX パスを掴む）ため。委譲は token 節約の中核。
- **WSL2 は採らない**（環境を1つ増やす割に、いま得る利点が小さい）。必要が生じたら試す。
- 文書体系は共通のままなので、**この分け方でも運用は1つ**（pointer が2本あるだけ）。

### 追記（落とし穴・実地で踏んだもの）
- **エージェント定義は起動時にしか読まれない。** 配置後は Codex を再起動する。
  動作中のセッションには反映されず、委譲せず自分で答えるため「TOML の書式が悪い」と
  誤診しやすい（実際に誤診しかけた）。
- インストール: Mac `brew install --cask codex` ／ Windows `winget install Codex.CLI`
  （npm は `npm install -g @openai/codex`。**`npm i -g codex` は無関係な別物**）。
- **Windows のサンドボックスは Mac より弱い**（AppContainer 方式。Everyone SID に書き込み
  権限があるディレクトリは止められない）。「`--add-dir` を絞って `HUMAN/` を物理的に守る」は
  Mac（Seatbelt）ほど効かない。

### vault 側（同日）
- ADR `2026-07-29_codex-harness.md` に検証結果・決定・再検討条件・残る未確定を記録。
- 監査台帳に **Superset の Codex hooks**（`~/.codex/hooks.json`、SessionStart /
  UserPromptSubmit / Stop、timeout 600s）を追加。**未承認のまま運用**。
  あわせて「ponytail の監査は Claude Code 側 hook のみが対象だった」範囲の穴も記録。

## v1.4 — 2026-07-29

**Codex 単独でも同じ文書体系を回せるようにした。** 指示書（vault）は完全に共通で、
違うのは入口ファイルと起動方法だけ。協業・引き継ぎは想定しない（**1プロジェクト＝
1セッション＝どちらか一方のツール**）。

### 追加
- `scripts/pointer.codex.template.md` 新設 → コード repo の **`AGENTS.md`** を生成。
  Claude Code は AGENTS.md を読まないため `CLAUDE.md` と干渉せず共存する。
- `new-project.ps1`: pointer を2つ書き出す（CLAUDE.md ＋ AGENTS.md）。
  最終出力に両ツールの起動コマンドと「同時に触らない」「事前 pull」の注意を追加。
- `.codex/agents/vault-search.toml`・`.codex/agents/verify.toml` 新設
  （Claude 版の移植。vault-search はマシンスコープ、verify はスクリプトが配布）。
- `scripts/README` に「Codex で運用する」を新設: 対応表・Windows/WSL2 の注意・
  `--sandbox workspace-write --add-dir`・**ネットワーク既定遮断への対処**・
  書き込み範囲の絞り込み（`HUMAN/` を OS レベルで保護できる）・サブエージェントの導入。
- PATTERNS **§9.4**: **Codex を明示的な例外規定として定義**。プラグインが存在しないため
  *プラグイン実行の義務のみ*を免除し、**コミット前チェック（§9.1）と順序は免除しない**。
  §9.1 にも例外への参照を1行追加（**Claude Code では例外なく実行する**ことを明記）。
  Codex 用の代替プラグインは入れない（公式カタログに同等品が無く、非公式ポートは
  素の依頼文で代替できるため——ADR「やらないこと」）。
- vault 側: ADR `AI/Decisions/2026-07-29_codex-harness.md`、SYSTEM_SPEC §6 に Codex 起動、
  vault 直下に `AGENTS.md`（vault 内で Codex を動かすとき用の安全ルール）。

### 制約
- **同一プロジェクトを2ツールで同時に触らない**（LEARNINGS・MASTER「現在地」が衝突。
  ADR 2026-07-21「同一ファイルを2箇所で同時編集しない」）。
- pointer は2ファイルに分離（条件分岐を書かないため）。**共通部分を直すときは両方直す。**

### 変更していないもの（v1.3 の運用はそのまま）
- `scripts/pointer.template.md`（Claude Code 用 pointer）は**無変更**。
- `.claude/agents/`・§1〜§8・§9.1〜§9.3・複製対象の全指示書も**無変更**。
- **委譲方針（§7）は Claude / Codex で同一。** Codex 版のサブエージェント定義
  （`.codex/agents/*.toml`）は Claude 版と同じ役割・同じ出力契約・同じモデル未指定方針。

### Mac 対応（2台運用の見直し）
- **`.gitattributes` 新設**（`* text=auto eol=lf`、`*.ps1` は CRLF）。
  これが無いと Win/Mac で同じファイルを開くだけで全行が差分になる。
- スクリプトの Mac 実行手順を明記（`brew install --cask powershell` → `pwsh ./scripts/...`）。
  **shell 版は作らない**（2本になると片方だけ直す事故が起きるため）。
- 起動コマンド・`.claude`/`.codex` 配置・vault pull・ponytail の状態確認／切り戻し／
  定期確認・ハッシュ比較に **Mac 版を併記**。
- `new-project.ps1` の最終出力が OS に応じてパス区切りを出し分け（`$IsMacOS`）。
- **設定はマシンごとに独立**である旨を明記（導入・確認は Win・Mac 各1回、監査は1回）。

### 修正
- `DESIGN_TOKENS.md` が存在しない `PATTERNS_WEB.md §2.5` を参照していた（v1.0 からの
  壊れた参照）→ `§2` に修正。

### 未確定（実機で確認）
- Windows ネイティブの Codex サンドボックスは実験的。不具合が出たら WSL2 へ
  （pointer は WSL パスも探索順に含めてある）。
- `--add-dir` の書き込みフェンスに既知の不具合報告（openai/codex #24214）。
  安全ルールはプロンプト側でも維持する。

## v1.3 — 2026-07-29

ponytail（サードパーティ・YAGNI レビュー）を**レビュー限定**で導入＋**セキュリティ運用**を新設。

### 追加
- **PATTERNS §9.2**: 既定は呼ばない（`defaultMode=off`）。過剰実装の疑いがある差分にのみ
  `/ponytail:ponytail-review`。指摘は指示ではない。同一差分に simplifier と両方かけない。
  使用後は `/ponytail:ponytail off`。
- **PATTERNS §9.3**: 実装フェーズではワークフロー系スキル（superpowers 等）を使わない。
  指示書ビルドでの補助利用は従来どおり（理由・再検討条件は ADR）。
- **scripts/README**: 導入手順（`default off` が最初）・読み取り専用の状態確認・
  切り戻し（順序重要）・**自動更新の禁止と更新時再監査**（ハッシュ比較）・四半期の定期確認。
- **vault 側**: ADR `AI/Decisions/2026-07-29_plugin-ops.md`（採用理由・リスク前提・
  導入時監査記録・監査台帳・superpowers の扱い）、`AI/Decisions/audit/`（ハッシュ CSV 置き場）、
  SYSTEM_SPEC §10 にプラグイン観測（3ヶ月評価）を追加。

### 制約（重要）
- 常時注入モード（lite/full/ultra）は使用しない（切り替えは再監査＋新版が必要）。
- **引数なしの `/ponytail:ponytail` は使用禁止**（状態確認ではなく有効化）。
- プラグインの**自動更新をしない**。更新は再監査（scripts/README）を経る。

### 切り戻し
- 実質無効化: `defaultMode=off` のまま呼ばない（コスト0）
- 撤去: scripts/README の手順（`uninstall.js` を先に実行）。**撤去してもセキュリティ運用と
  監査台帳は維持**し、撤去は revert ではなく新版として刻む。

### 適用条件
- タグ v1.3 は次を済ませてから打つ: ADR 監査記録の必須欄（commit SHA・バージョン・
  ハッシュ CSV）記入／実機で `defaultMode: off` 確認・review 1回実行・disable 状態でも
  review が動くことの実証（Win・Mac 両方で設定確認）。

## v1.2 — 2026-07-29

code-simplifier（Anthropic 公式プラグイン）を必須運用として導入。**1バージョン＝1プラグイン**
（切り戻し単位を1つに保つ）。導入運用の設計は rev3 引継ぎ文書（Opus 5 セッション）を
Fable 5 セッションで検証・修正のうえ取り込み。

### 追加
- **PATTERNS §9 新設（§9.1）**: 実装完了後・コミット前に1パス。順序
  （実装 → 整形 → verify 再実行 → 目視 → コミット）、コミット前チェックリスト、
  **テスト未整備の領域では既定オフ**（STD-E と同思想）。
- pointer「締めの手順」に整形パスを組み込み（コンテキスト逼迫時は次セッション冒頭へ）。
- scripts/README に導入手順・settings.json の正本・切り戻しを追記（マシンごとに1回、Win/Mac）。
- 採用理由・撤退条件・監査台帳は vault の ADR（`AI/Decisions/2026-07-29_plugin-ops.md`）に記録。

### 制約
- **コード repo の CLAUDE.md に規約を書き足さない**（pointer 専用・STD-F）。規約は vault 側
  PATTERNS へ書き、整形の呼び出し時に規約の場所を明示して渡す。

### 切り戻し
- 無効化のみ: `claude plugin disable code-simplifier@claude-plugins-official`
- 文書の切り戻しは revert ではなく**撤去を新版として刻む**（監査記録・後続章を消さないため）。

### 適用条件
- タグ v1.2 は実機での受け入れ確認後に打つ: install → `plugin list` で enabled／
  小さな差分に1回実行しチェックリスト全項目通過／`disable` → `enable` 往復の実証。

## v1.1 — 2026-07-29

型A移行の残骸掃討＋セッション運用・委譲方針の導入（設計: Opus 5 セッション、検証・適用: Fable 5 セッション）。

### 修正（実害のあった不整合）
- **親フォルダ起動を全廃**（script 出力・README・POINTER・pointer の4箇所）。ADR
  2026-07-21 が廃止した §7(a) をテンプレートが配布し続けていた。起動は**コード repo
  直下 ＋ `claude --add-dir ..\vault`** に統一。親起動は pointer の兄弟相対探索を壊し、
  `HUMAN/`・`_archive/` を Grep/Glob スコープに入れる。
- **ARCHITECTURE §5 / CLAUDE.md の構成図を型Aに是正**（指示書をコード repo 内に置く
  旧前提を除去）。PATTERNS §8 にアンチパターン追加、DECISIONS に STD-F を明文化。
- **START_HERE を全面改訂**（単一フォルダ時代の「コピーしてリネーム」手順を廃止）。
- 誤混入していた `node_modules`/`package.json`/`package-lock.json` を**物理削除**し、
  `.gitignore` を「テンプレ repo 用（ジャンクガード）」と「コード repo 配布用
  （`scripts/gitignore.template`）」に分離。

### 一貫性
- MASTER §2 に LEARNINGS.md を追加、`status` 語彙を定義（template/draft/fixed/locked）。
- 全複製対象文書の frontmatter に `template_version` を付与。**複製時にスクリプトが
  `VERSION` の値で刻印し直す**（静的値の陳腐化を防止）。
- POINTER_CLAUDE.md から pointer 本文を除去（実体は `scripts/pointer.template.md` に一本化）。
- 「なぜ」は SYSTEM_SPEC（§9.5/§9.6/§10）に集約し、AI が読む文書（pointer/PATTERNS/
  LEARNINGS）には指示＋参照のみを残す（方針A）。

### 新規
- **セッション運用**（pointer）: 区切り検知→締め→ /clear 提案。閾値50%等は暫定
  （SYSTEM_SPEC §10 の観測で差し替え）。
- **委譲方針**（PATTERNS §7）: 読む量が見積もれず返す量が小さいものだけ委譲。
  テストは「実装委譲を開く前提条件」（STD-E）。
- **サブエージェント定義**: `verify.md`（プロジェクトスコープ・スクリプトが配布）、
  `vault-search.md`（**マシンスコープ**・`~/.claude/agents/` に1回インストール。
  スクリプトは配布しない）。
- 複製の除外リスト: `POINTER_CLAUDE.md` / `README.md` / `CHANGELOG.md` / `START_HERE.md`
  （START_HERE はテンプレ利用手順のためプロジェクト内では不要）。
- `new-project.ps1`: プロジェクト名の検証（英数と `-_` のみ）、パス結合のクロス
  プラットフォーム化、コピー元欠落時の警告。

### 適用時の注意（v1.0 からの差分で判明したもの）
- 旧 `.gitignore` は package.json を覆っておらず `git add -A` で再追跡されていた
  （v1.0 の取りこぼし）。ジャンクは**追跡解除ではなく物理削除**が正解。
- 配布側 gitignore は package.json/package-lock.json を**意図的に無視しない**
  （コード repo では追跡すべきもののため）。

## v1.0 — 2026-07-21

- 初版。中核文書 MASTER / PROJECT / ARCHITECTURE(_WEB) / PATTERNS(_WEB) / CLAUDE /
  DECISIONS / GLOSSARY / COMPARISON / DESIGN_TOKENS / START_HERE。
- `LEARNINGS.md`（append-only スタブ）、`POINTER_CLAUDE.md`（型A pointer 雛形）、
  `scripts/new-project.ps1`（複製自動化＋版刻印）、`README.md`。
- `.gitignore` 追加。誤混入していた `node_modules` / `package-lock.json`
  を追跡解除（Markdown のみ・ビルド物を持ち込まない設計に是正）。

---

## 版の上げ方（手順）

1. `git pull`（最新化）
2. 文書を直接編集（上書きでよい。履歴は git が保持）
3. `node --test "scripts/test/*.test.mjs"` が全通過することを確かめる
4. `VERSION` を新版に更新（例 `v1.2`）＋この CHANGELOG に変更点を追記
5. `git commit` / `git push`
6. タグ作成: GitHub の **Releases → Draft a new release** で `v1.2` を作成
   （またはローカルで `git tag -a v1.2 -m "説明" && git push origin v1.2`）

複製時は `new-project.ps1` が `VERSION` の値を各文書の frontmatter
`template_version:` に刻印し直すので、文書内の静的な値が古くても実害はない。
