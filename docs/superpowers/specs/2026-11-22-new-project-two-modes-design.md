---
title: v4.10 新しいプロジェクトの始め方 — new-project.mjs の 2 つのモード（いまのやり方と Use this template）・vault を接続先で本人確認して探す
created: 2026-11-22
status: 承認済み（2026-11-22。v1 をオーナーが承認〔「承認」〕。承認の後に PROCESS §6.7 の builder check を回し〔問い 5 件。承認の前に回すのを飛ばしていた〕、4 件を AI の判断で直し、1 件〔Mac の確かめでリリースを待つか〕をオーナーに聞いて v2 にした〔§2.10〕）
種類: 新機能・変更
プロジェクトの段階: 正規
用紙: なし
foldback: 済（2026-11-22。タグ `pre-v4.10` は main `25ef31e`。W-1〜W-14 を v4.10 のブランチに書き戻し、W-16 の ADR を vault `AI/Decisions/2026-11-22_new-project-two-modes.md` に置いた〔vault 76207726〕。W-15 は phase 3 の段 6）
scope: project_template — 新設 `scripts/new-project.mjs`・`scripts/gitattributes.template`・その試験、削除 `scripts/new-project.ps1`、`scripts/pending-work.mjs`（vault の探し方・vault の行）、`scripts/pointer.template.md`、`scripts/eval-gate/fixture.mjs`（場の vault の接続先）、`.claude/agents/vault-search.md`・`.codex/agents/vault-search.toml`、試験（layout・pending-work・pointer・refs・readme・harness・drift・eval-gate-fixture・hooks〔pwsh が無いときに飛ばす〕）、README・START_HERE・POINTER_CLAUDE・PROCESS §8.1・§9.1・§9.4・§10・ARCHITECTURE・GLOSSARY・scripts/README・`scripts/harness-files.txt`・`scripts/gitignore.template`・`.codex/agents/verify.toml`・`.codex/hooks/README.md`・docs/APPLY_RELEASE、CHANGELOG・VERSION・docs/HANDOFF。vault の `AI/Prompts/BOOTSTRAP.md` と ADR 1 つ。GitHub の設定（project_template を Template repository にする）。各 PC の `<写し>` と PC 全体の vault-search は、リリースの後に写し直す。既存のプロジェクトの vault と repo は本書では変えない
basis: 2026-11-18〜11-22 のオーナーとの対話（Claude Code、project_template の作業フォルダ。設計の節 1〜4 の了承を含む）、現物（§1。2026-11-22 に読んだ）、team-harness-kit（`C:\Dev\GitHub\team-harness-kit`。読むだけ）、KICKOFF `C:\Dev\superpowers-tp\plan\gstack-2026-11-16\session2-continuation\KICKOFF-project_template.md`（版の分け方 A）
---

# v4.10 新しいプロジェクトの始め方

> **位置づけ**: v4.10 の 1 本目の spec。v4.10 は、オーナーが選んだ分け方 A で作る。1 つの版に spec と plan を 2 本ずつ置き、1 本目が本書（新しいプロジェクトの始め方）、2 本目がレビューの組み替え（gstack の協議の反映・版 α・7.0.0 の brainstorming のレビュー）。リリースは 1 回にまとめる。
> **型A（DECISIONS STD-F）は変えない**: 指示書は vault に、コードは vault の外の別 repo に置く。vault の置き場・中身・構成も変えない。
> **superpowers のスキル本文は変えない**（DECISIONS STD-K）。
> **既存のプロジェクト**: 道しるべは、いつもの版の当て方（APPLY_RELEASE §2.4）で新しい本文に替わる。どのプロジェクトも vault の隣にあるので、当てる前も今のまま動く。

## 0. 目的と決定の記録

**目的**: 新しいプロジェクトを、GitHub の「Use this template」でも作れるようにする。いまのスクリプトのやり方も残す。次の 3 つを満たす。
- Mac でも pwsh なしで、PC が変わっても同じ手順で作れる。
- コードのリポジトリを GitHubDev に置いても vault を見つけられる。GitHubDev は vault と同じ親フォルダにならない。
- 名前が `vault` なだけの別フォルダには行き着かない。

**合格**:
- (a) 両モードで、同じ名前から同じ中身ができる。
- (b) 止まる条件 9 つのどれに当たっても、何も書かない。
- (c) 名前が `vault` なだけのフォルダを使わない。
- (d) Windows と Mac の両方で `node --test` が緑になる。Mac では §3 の 5 つの確かめも通る。
- (e) 本物の gate で、3 ハーネスとも E1〜E4 が成立する。

オーナーの発言と回答（原文。最後の列は入った先。PROCESS §6.7 の自己点検）:

| # | 決まったこと | オーナーの発言・回答 | 入った先 |
|---|---|---|---|
| 1 | Use this template で作れるようにする | 2026-11-18「Use this templateが一番簡単でシンプルですし、Macでも、PCが変わっても対応可能だからです」 | §2.1・§2.3 |
| 2 | 使うのはオーナーひとり。vault は今の設定のまま。ソースコードと記録・プロジェクト文書を分ける思想も同じ | 2026-11-18「やはり自分ひとりになりますね。vaultは今の設定から変えたくありませんし、vaultをセカンドブレインとしてプロジェクトソースコードと記録プロジェクト文書の分離は同じ思想で進めたいからです」 | 位置づけ、§2.8 |
| 3 | clone 先は GitHub または GitHubDev の直下。vault の中には入れない | 2026-11-18「clone場所はGitHubまたはGitHubDevの直下でvaultにはいれません」 | §2.3 の止まる条件 8 |
| 4 | GitHubDev は vault と同じ親フォルダにならない（道しるべの `../vault/` 決め打ちをやめる） | 2026-11-18「GitHubDevの場合は同じ親フォルダになりませんよ」 | §2.2、W-1〜W-5 |
| 5 | 名前の `vault` だけで探すと、別のフォルダに行き着く穴がある | 2026-11-18「vaultを探すロジックは？もしvaultという別のフォルダがあるとそこに行きつきませんか」 | §2.2 の本人確認 |
| 6 | スクリプトのやり方は残し、Use this template はオプションとして足す | 2026-11-18「スクリプトでのやり方は残しておいて、Use this templateはオプションの追加という形で実装可能か」 | §2.1（2 つのモード） |
| 7 | 場所の一覧はテンプレートに持ち、実行のたびに各場所を順に探す。その PC に無い場所は飛ばす | 2026-11-18「なるほどではリポジトリ（Use this templateの）に場所が追加されていき、実行せよで各場所に探しに行くと…Macの場合hWIndowsの場所をみてないので次のMacの場所に行くということでしょうか。」 | §2.2 |
| 8 | 新しい PC の置き方が違えば、一覧に足す | 2026-11-18「もし新しいPCができればこの一覧に追加すればいいということでよいか」 | §2.2、§2.8（PC ごとの登録は作らない） |
| 9 | 別のリポジトリ（project_kit）は作らない。project_template 自身をテンプレートにする | 2026-11-18「project_kitでなｋていいですよ。…結局GitHubでproject_templateを管理しているので増やす必要はないです」 | §2.1、§2.7 |
| 10 | テンプレートから作ったリポジトリの最初のコミットは、全部入りのままにする（履歴もそのまま） | 2026-11-18「その形でお願いします、履歴もそのままで」 | §2.4、§2.8 |
| 11 | gstack の協議の反映と同じ版で出す。分け方は A | 2026-11-18「ではこれの実装計画を、gstackの反映内容も併せて実装したい」→ 分け方 A〜C を示して「Aでお願いします」 | 位置づけ、§2.7 |
| 12 | 設計の節 1（全体の形と部品）・節 2（vault の探し方）・節 3（止まる条件と両モードの流れ）・節 4（試験・文書の直し・リリースの手順） | 2026-11-19〜11-22 各節に「よい」 | §2.1〜§2.7 |
| 13 | 作り方はオーナーに聞かない。確かめるのは実装の内容だけ | 2026-11-07「実装方法にこだわりはないのでまかせる聞かなくてよい／実装内容について以外は確認は必要ない」 | §2.9・§2.11 |
| 14 | spec を承認する | 2026-11-22「承認」（v1） | status |
| 15 | Mac で確かめ終えるまでリリース（タグと push）を待つ。作業ブランチを push して Mac に渡す（push はそのときに了承をもらう） | 2026-11-22 builder check の後の問い「Mac で確かめ終えるまで、リリース（タグと push）を待ちますか？」→「待つ（推奨）」 | §2.7（phase 2 と phase 3 の段 5） |

**要素の表**（PROCESS §6.7。書き戻し先は template の文書と vault）:

| 要素 | 変わる・変わらない | 中身（節） | 書き戻し先 | ADR |
|---|---|---|---|---|
| 1 目的と使われ方 | 変わる | 作り方が 2 つになる。project_template を GitHub のテンプレートにする（§0・§2.1） | README（W-6）、START_HERE §1（W-7）、scripts/README（W-10） | vault `AI/Decisions/<書き戻しの日>_new-project-two-modes.md`（新設。W-16） |
| 2 概念と語彙 | 変わる | `<vault>`（セッションの始めに見つけた vault の場所）、本人確認（接続先）（§2.2） | GLOSSARY「体系用語」（W-13） | — |
| 3 戻せないもの | 変わらない | 新しく決まる形は、配る `.gitattributes`・`src/.gitkeep`・vault のコミットの文言・pending-work の vault の行だけ。どれも次の版の雛形で直せる。Template repository の印は `gh repo edit --template=false` で外せる（L0） | — | — |
| 4 境界と流れ | 変わる | vault の探し方を pending-work の 1 か所にまとめる。new-project は 2 つのモードで同じ部品を使う。vault-search は渡された場所を使う（§2.1・§2.2） | pointer（W-1〜W-4）、vault-search（W-11）、scripts/README（W-10・W-14） | — |
| 5 振る舞いと判定 | 変わる | 止まる条件・流れ・失敗したときの戻し方・道しるべの vault の場所と読む順（§2.3〜§2.5） | pointer（W-1〜W-4）、PROCESS §9.4（W-5） | — |
| 6 非機能と運用 | 変わる | Mac で pwsh が要らなくなる。試験が両 OS で回る。リリースの手順と PC ごとの写し直し（§2.6・§2.7） | scripts/README（W-10）、CHANGELOG の v4.10 の節 | — |
| 7 作り方 | plan で決める | Node のスクリプト（組み込みのモジュールだけで書く）・関数の分け方・試験の組み方（§2.11） | plan | — |

## 1. 現物（2026-11-22。main `25ef31e`）

1. **`scripts/new-project.ps1`**（188 行）の流れ。
   - **書く前に止まる条件**:
     - 名前が `^[A-Za-z0-9][A-Za-z0-9_-]*$` に合わない。
     - `<project_template の親>/vault` が無い。
     - `projects/<名前>/` か、隣の `<名前>` がもうある。
     - 配布物の一覧（`scripts/harness-files.txt`。7 ファイル）のファイルが欠けている。
   - **vault 側**: 直下の `*.md` を写す（`POINTER_CLAUDE.md`・`README.md`・`CHANGELOG.md`・`START_HERE.md` を除く）。frontmatter の `template_version` を `VERSION` の値に書き替え、`tasks/` を写し、`specs/`・`plans/`・`plans/_archive/` を作って `.gitkeep` を置く。
   - **コード側**:
     - `src/`（空）・`.gitignore`・配布物 7 ファイル・`scripts/verify.sh` と `verify.ps1`・`CLAUDE.md` と `AGENTS.md` を置く。
     - `gitignore.template`・verify の雛形・`tasks/` が欠けていても、警告を出して続ける。
     - 最後に `git init` をする（git が無ければ飛ばす）。
   - **しないこと**: vault のコミット。
   - **Mac**: pwsh が要る（scripts/README:24〜33。「shell 版を別に作らない」方針）。
2. **`scripts/pending-work.mjs`**:
   - `findVault`（:96）は、`--vault` があればそこを使う。無ければ「`../vault` → `VAULT_CANDIDATES`（:92。`C:/Dev/GitHub/vault`・`/Users/tklouis/Developer/GitHub/vault`・`/mnt/c/Dev/GitHub/vault`）」の順に見て、`projects/<名前>/` がある最初のものを使う。
   - 名前だけで決めていて、接続先は見ていない。
   - `<写し>` に 1 ファイルで写して単独で動く。読むだけで、git は打たない（冒頭の注記 :3〜4）。
   - 出力の最後の行は `pending-work: 未処理 <件数> 件`。
3. **道しるべ**（`scripts/pointer.template.md`）:
   - 「vault の場所」（:8〜16）は、兄弟並び → 既知の絶対パス → クラウド実行時の順に探す。
   - `../vault/` の決め打ちは 10 か所（:10・21・23・38・42・63・77・78・80・81）。
   - 継続セッションでは、最初の呼び出しで `git -C ../vault status` を打つ（:21）。
   - pending-work が無ければ「報告に 1 行で書いて進める」（:33）。
4. **ほかの `../vault` の決め打ちと「兄弟並び」の前提**:
   - PROCESS:636・734・738
   - README:51〜52
   - scripts/README:10〜12・58〜59・65〜66・72〜74・547
   - vault-search（`.claude/agents/vault-search.md:25〜36`・`.codex/agents/vault-search.toml:25〜36`。名前の一覧で探す）
   - vault の `AI/Prompts/BOOTSTRAP.md:179・182・184〜186`
5. **vault と GitHubDev**:
   - vault の接続先は `https://github.com/tklouis0110/vault.git`。
   - この PC（Windows）に GitHubDev は無い。GitHubDev の置き場は PC によって違い、vault と同じ親フォルダにならない（オーナー、§0 の 4）。
6. **行末**:
   - この PC の Git は `core.autocrlf=true`（`C:/Program Files/Git/etc/gitconfig`）。
   - 既存の proj-gantt_pm と proj-erp_mono_repo は、どちらも `*.sh text eol=lf` を手で `.gitattributes` に足している。Windows で clone すると `.sh` が CRLF になって動かないため。gantt は 2026-09-07 に足した。ERP は `verify_design.sh` が「`000_baseline.sql\r: No such file or directory`」で落ちたのを実測している。
   - template 自身の `.gitattributes` には `* text=auto eol=lf`・`*.ps1 text eol=crlf` と、archive・backbone 用の行がある。
7. **eval-gate の試験の場**（`scripts/eval-gate/fixture.mjs:80〜`）:
   - 場の vault は `git init` しただけで、接続先が無い。
   - コード repo は vault の隣に置き、template の道しるべをそのまま使う。
   - 許すコマンドは、vault を相対（`../vault`）と絶対の両方で書いている（common.mjs:330〜332・harness-claude.mjs:36・harness-opencode.mjs:43）。
8. **GitHub**:
   - project_template は Private で、`isTemplate` は false。
   - Use this template で作ると、追跡しているファイルが 1 コミットで入り、履歴とタグは入らない（2026-11-18 に確かめた）。全部で 229 ファイル・8.0MB で、うち `docs/` と `archive/` が 6.5MB。
9. **team-harness-kit**:
   - GitHub のテンプレート（Private）で、作るのはコードのリポジトリだけ。
   - プロジェクト名はフォルダ名を使う。
   - vault は `../team-vault` か、`.env` の `TEAM_VAULT` で指す。
10. **試験**:
    - `scripts/test/layout.test.mjs` は new-project.ps1 を pwsh で回している（:46・:94）。pwsh の無い Mac では回らない。
    - ps1 が ASCII だけで書かれているかの試験がある（:50）。
11. **`new-project.ps1` という名前の出どころ**（過去の記録を除く）:
    - `.codex/agents/verify.toml:2`、`.codex/hooks/README.md:12`
    - ARCHITECTURE:53、POINTER_CLAUDE:28・30、PROCESS:681
    - README:17・28・33・59、START_HERE:29・34・97
    - docs/APPLY_RELEASE:81
    - scripts/README:3・21・28・83・90・100・150・469・603・801
    - `scripts/gitignore.template:1`、`scripts/harness-files.txt:3`

## 2. 設計

### 2.1 構成

| ファイル | 変更 |
|---|---|
| `scripts/new-project.mjs` | 新設。1 本で 2 つのモードを持つ。**モード 1**（隣に作る）: `node scripts/new-project.mjs <名前> [--vault <場所>]`。いまと同じく project_template の隣にコードのフォルダを作る。**モード 2**（その場で準備する。Use this template 用）: `node scripts/new-project.mjs --here [--vault <場所>]`。このスクリプトが置かれたリポジトリそのものを準備する |
| `scripts/new-project.ps1` | 消す。スクリプトを 2 本にしない（scripts/README:31〜33 の「shell 版を別に作らない」と同じ理由）。Mac で pwsh を要らなくする |
| `scripts/gitattributes.template` | 新設。コード repo の `.gitattributes`。中身は `*.sh text eol=lf` と `*.ps1 text eol=crlf` の 2 行と、理由のコメント（§1 の 6） |
| `scripts/pending-work.mjs` | vault の探し方（§2.2）と、vault の行の出力を足す。`<写し>` で 1 ファイルで単独に動くことと、読むだけ・git を打たないことは変えない |
| `scripts/pointer.template.md` | 「vault の場所」を書き直す。`../vault/` は `<vault>/` に変える（W-1〜W-4） |
| `scripts/eval-gate/fixture.mjs` | 場の vault に接続先を付ける（§2.6） |
| vault-search（`.claude`・`.codex`） | 呼び出し元が渡した vault の場所を使う。渡されなければ、隣の `../vault`（接続先が `tklouis0110/vault` のときだけ）。場所の一覧は持たない（W-11） |
| `scripts/test/hooks.test.mjs` | pwsh が無いマシンでは、pwsh を使う試験を飛ばす（pwsh の無い Mac で緑にするため） |

- **両モードで同じ結果になる**: 同じ名前で作れば、vault にできる中身も、コードのリポジトリに残るファイルも一致する（`.git` は除く）。
- **vault のコミットはスクリプトがする**（両モード）。`projects/<名前>/` だけをパスで指定してコミットするので、ほかのプロジェクトの書きかけは入らない。push は今どおり人がする。
- **コードのリポジトリ**: モード 2 ではスクリプトがコミットまでする。モード 1 は今どおり `git init`（ブランチは main）までで、コミットはしない。
- **足さないもの**: モード 1 に、GitHub にリポジトリを作る段も、GitHubDev に作るオプションも足さない。GitHubDev に置きたいときはモード 2 を使う。
- **変えないもの**: テンプレート直下の `CLAUDE.md`（要素 5「振る舞いと判定」の雛形。各プロジェクトの vault に写される）。

### 2.2 vault の探し方

探し方は `scripts/pending-work.mjs` の 1 か所だけに置く。new-project はこれを読み込んで使う。モード 1 では template の、モード 2 では展開したリポジトリの `scripts/pending-work.mjs` を使う。

**見る順**:
1. `--vault <場所>` を付けたときは、その場所だけを使い、本人確認はしない。人が指定したものを信じる。試験と、一覧に無い置き方の PC で一度だけ使うときのため。
2. 付けないときは、次の場所を順に見る。存在しない場所は飛ばす。
   - 隣の `../vault`（起点は、モード 1 では project_template の直下、モード 2 と起動時ではコードのリポジトリの直下）
   - `C:/Dev/GitHub/vault`（Windows）
   - `<ホーム>/Developer/GitHub/vault`（Mac。いまの `/Users/tklouis/...` をやめ、`os.homedir()` から組み立てる）
   - `/mnt/c/Dev/GitHub/vault`（WSL）
3. 新しい PC の置き方が違うときは、この一覧に 1 行足して版を出す（§0 の 8）。

**本人確認**:
- 見つけたフォルダの `.git/config` を読み、`[remote "origin"]` の `url` が `tklouis0110/vault` を指すものだけを vault と認める。
  - 認める書き方: https（`https://github.com/tklouis0110/vault(.git)`）、ssh（`git@github.com:tklouis0110/vault(.git)`）、ローカルのパス（`…/tklouis0110/vault(.git)`）。大文字と小文字は区別しない。
  - 名前の `tklouis0110/vault` は、一覧の隣に定数で 1 つだけ置く。
- git のコマンドは打たず、ファイルを読むだけで確かめる。`.git` がファイルになっているフォルダ（worktree など）は認めない。
- 同じフォルダを 2 回数えない。実際のパス（realpath）にそろえて比べ、Windows では大文字と小文字をそろえる。

**場面ごとの扱い**:

| 場面 | vault と認める条件 | 1 つも無いとき | 2 つ以上あるとき |
|---|---|---|---|
| セッションの始め（pending-work） | 本人確認を通り、`projects/<名前>/` がある | 今どおり `-- pending-work: vault が見つからない（projects/<名前>/）` を出す。止めない | `-- pending-work: vault が 2 つある（<場所>・<場所>）` を出す。止めない（道しるべに従って AI が止まって聞く） |
| 新しく作る（new-project） | 本人確認を通る（`projects/<名前>/` はまだ無くてよい） | 何も書かずに止まる | 何も書かずに止まる。どの場所も表示し、`--vault` で選ぶよう伝える |

- 1 つも無いときは、名前が `vault` で接続先が違ったフォルダも並べて表示する（原因が分かるように）。
- **vault の行**: pending-work は、vault が 1 つに決まったとき、出力の最初に `pending-work: vault <場所>` を出す。場所は `/` 区切りの絶対パス。最後の行（`pending-work: 未処理 <件数> 件`）は変えない。
- **道しるべ**: この行の場所を `<vault>` として使う（W-1）。vault がどこにあるかは pending-work の結果を見るまで分からないので、継続セッションの `git -C <vault> status` は、pending-work の結果を見た次の呼び出しで打つ（W-2。呼び出しが 1 回増える）。
- **クラウド実行時**（ワークスペースに vault を足したとき）は今のまま。pending-work は走らせず、ワークスペースの vault を使う。

### 2.3 始め方と止まる条件

**始め方**:
- **モード 1**: project_template の直下で `node scripts/new-project.mjs proj-A` を打つ。コードのフォルダは `<project_template の親>/proj-A` にできる。
- **モード 2**:
  1. GitHub で project_template の「Use this template」から、プロジェクト名で新しいリポジトリを作る（Private）。
  2. GitHub か GitHubDev の直下に clone する。
  3. そのフォルダで AI に「START_HERE の手順で準備して」と頼む。自分で `node scripts/new-project.mjs --here` を打ってもよい。
     - AI に頼むのは Claude Code で行う。Codex・OpenCode で頼むときは、vault を足して起動する（Codex の `--sandbox workspace-write` は、足していないフォルダへの書き込みを止めるため。例: `codex --sandbox workspace-write --add-dir <vault の場所>`）。
  - プロジェクト名はフォルダ名を使う（team-harness-kit と同じ。GitHub のリポジトリ名とフォルダ名が違えば、フォルダ名が勝つ）。
  - `--here` と名前は一緒に渡せない（渡したら止まる）。
- **準備が済んだかの判断**: スクリプト自身が決める。準備が終わると、残すファイルの一覧に入っていないスクリプト自身も消えるので、2 回目は打てない。

**止まる条件**: どのファイルも書く前に、次をすべて確かめる。当たったら何も書かず、理由を 1 行ずつ出して、0 以外で終わる。

| # | 条件 | モード |
|---|---|---|
| 1 | 名前（モード 2 ではフォルダ名）が `^[A-Za-z0-9][A-Za-z0-9_-]*$` に合わない | 両方 |
| 2 | vault が見つからない、または 2 つ以上見つかる（§2.2） | 両方 |
| 3 | `<vault>/projects/<名前>/` がもうある | 両方 |
| 4 | コードのフォルダ（`<project_template の親>/<名前>`）がもうある | 1 |
| 5 | テンプレートの中身が欠けている。対象は `VERSION`、`tasks/`、`scripts/pointer.template.md`・`gitignore.template`・`gitattributes.template`・`verify.sh.template`・`verify.ps1.template`・`harness-files.txt`、配布物の一覧のファイル（いまの ps1 は一部を警告で続けていたが、止まるように変える） | 両方 |
| 6 | 接続先（origin）が `tklouis0110/project_template` そのもの（テンプレートを壊さないため。接続先が無いリポジトリは止めない） | 2 |
| 7 | git のリポジトリの直下でない、または追跡しているファイルにコミットしていない変更がある（`git status --porcelain --untracked-files=no` が空でない）。追跡していないファイル（ハーネスが作る `.claude/settings.local.json` など）では止めない | 2 |
| 8 | このリポジトリが vault の中にある（親のフォルダをたどり、本人確認を通るフォルダがあれば止まる） | 2 |
| 9 | git が無い、vault（`--vault` で渡した場所を含む）が git のリポジトリの直下でない、または vault で（モード 2 ではリポジトリでも）`user.name` か `user.email` が設定されていない（新しい PC で起きやすい） | 両方 |

### 2.4 流れ

| 段 | モード 1 | モード 2 |
|---|---|---|
| 1 vault | `<vault>/projects/<名前>/` に、直下の `*.md` を写す（`POINTER_CLAUDE.md`・`README.md`・`CHANGELOG.md`・`START_HERE.md` を除く）。frontmatter の `template_version` を `VERSION` の値に書き替え、`tasks/` を写し、`specs/`・`plans/`・`plans/_archive/` を作って `.gitkeep` を置く（いまと同じ） | 同じ |
| 2 コード | 隣に `<名前>/` を作り、次を置く: `src/.gitkeep`、`.gitignore`（gitignore.template から）、`.gitattributes`（gitattributes.template から）、配布物の一覧のファイル（同じ相対パス）、`scripts/verify.sh`・`scripts/verify.ps1`（雛形から）、`CLAUDE.md`・`AGENTS.md`（道しるべ。`__PROJECT_NAME__` をすべて名前に置き換え、2 つは同じ本文） | その場に同じファイルを置く（作るか書き換える）。残すファイルの一覧（左の欄のファイル）に無い、追跡しているファイルはすべて消す。追跡していないファイル（無視されているものを含む）は消さず、コミットにも入れず、終わりの表示に並べる |
| 3 実行の印 | Windows 以外では `scripts/verify.sh` に実行の権限を付ける | 同じ。さらにコミットでは `git update-index --chmod=+x` で実行の印を付ける（Mac で clone してもそのまま走る） |
| 4 git | `git init -b main`。コミットはしない（いまどおり） | コードのリポジトリをコミットする（`new-project: <名前>（template <版>）`）。入れるのは、残すファイルと消したファイルだけ（`git add -A` で全部は入れない） |
| 5 vault のコミット | `git -C <vault> add` と `commit` を `-- projects/<名前>` のパス指定だけで行う。文言は `new-project: <名前>（template <版>）` | 同じ |
| 6 次の手順の表示 | 次を表示する。push は人がする。<br>・vault のプロジェクトとコードのフォルダの場所<br>・起動のコマンド（`claude --add-dir <vault>`・`codex --sandbox workspace-write --add-dir <vault>`。見つけた vault の実際の場所で）<br>・コードのフォルダの publish（GitHub Desktop、Private）<br>・vault の push<br>・PC ごとに 1 回の作業（ターン上限の hook・背骨の写し）<br>・Codex の hook の信頼<br>・Obsidian の除外（`projects/<名前>/plans/_archive/`） | 同じ。ただし publish の行は、コードのリポジトリの push に替える |

- **ファイルの書き方**: BOM は付けず、行末は元のファイルのままにする。いまの ps1 は、Windows PowerShell 5.1 で動かすと BOM 付き・CRLF で書いていた。
- **両モードの差**: 段 2 の置き場（隣か、その場か）・段 4 のコミット・段 6 の publish の行だけ。段 1〜3 は同じ関数で作る。

### 2.5 途中で失敗したとき

- **コミットの前に失敗したとき**: この実行で作った・消した・書き換えたものだけを元に戻してから、0 以外で終わる。
  - 作ったものは消す: `<vault>/projects/<名前>/` と、モード 1 のコードのフォルダ。
  - モード 2 で追跡していたファイルは HEAD から戻す。止まる条件 7 で、変更が無いことを確かめてあるため戻せる。
  - 追跡していないファイル（無視されているものを含む）には触らない。
- **コミットで失敗したとき**: ファイルは残し、手で打つコマンド（どちらのリポジトリで、何をコミットするか）を表示して、0 以外で終わる。
- **順番**: コミットはどちらも最後にする（モード 2 は、コードのリポジトリ → vault の順）。

### 2.6 試験

Node の `node:test` で書く。pwsh を使わず、Windows と Mac の両方で回る。どの試験も一時フォルダに作った vault の形で回し、本物の vault には書かない（候補の一覧は試験から差し替える。いまの pending-work の `candidates` と同じやり方）。

| 対象 | 確かめること |
|---|---|
| new-project（モード 1・2） | vault 側の文書・版の書き込み・`tasks/`・`specs/`・`plans/` と、コード側の残すファイル・名前を書き込んだ道しるべ（`__PROJECT_NAME__` が残らない）・`.gitattributes`・`src/.gitkeep`。モード 2 は、コミットの `scripts/verify.sh` が `100755` で、ほかの追跡しているファイルが残っていないこと |
| 両モードの一致 | 同じ名前で、vault 側とコード側（`.git` を除く）の中身がバイト単位で一致する（Windows 以外では実行の権限も） |
| 止まる条件 9 つ | 1 つずつだけを崩し、vault とリポジトリが 1 バイトも変わらない。狙った理由の行が出る（PROCESS §5.3 の判別力） |
| 失敗のときの戻し方 | 途中にわざと失敗を入れると、実行前の状態に戻る（モード 2 の追跡していないファイルも残る） |
| 追跡していないファイル | モード 2 で、追跡していないファイル（`.claude/settings.local.json` を模したもの）があっても止まらず、残り、コミットに入らず、終わりの表示に出る |
| vault のコミット | vault の別の書きかけ（ステージしたものを含む）がコミットに入らない |
| vault の探し方 | 次の 6 つ:<br>・接続先の書き方 3 つ（https・ssh・ローカルのパス）を認める<br>・名前だけ `vault` のフォルダを使わない<br>・2 つあれば決めない<br>・同じフォルダを 2 回数えない<br>・`--vault` は本人確認をしない<br>・Mac の場所をホームから組み立てる |
| pending-work | vault の行が最初に 1 行出る。2 つのとき・見つからないときの行が出る。最後の行は変わらない。どの入力でも終了コードは 0 |
| 道しるべ | `../vault` が残っていない。`<vault>` の定義と「見つからない場合」がある |

- **書き換える試験**:
  - `layout.test.mjs`: pwsh で ps1 を回す試験は、Node の試験に書き換える。ASCII だけかの試験（:50）は消す。
  - refs・readme・harness・drift の試験: 名前を `new-project.mjs` に合わせる。
  - `hooks.test.mjs`: pwsh を使う試験（:95・107・157・165・182）は、pwsh が無いマシンでは飛ばす（v4.9 の verify の ratchet の試験と同じ扱い）。
- **eval-gate の試験の場**（`fixture.mjs`）:
  - 場の中に、ローカルの bare repo `<場>/remotes/tklouis0110/vault.git` を作り、場の vault の origin にする。こうしないと場の vault が本人確認に通らず、gate が全部止まる。
  - 接続先がローカルなので、試験の中で push されても本物の vault には届かない。
  - 場の pending-work の vault の行は、場の vault を指す。
  - eval-gate-fixture の試験に、場の vault の origin を確かめる 1 件を足す。

### 2.7 リリースの手順と phase の列

**phase の列**（PROCESS §6.6。書き戻しは承認の直後、phase 1 の前に controller が行う）:

| phase | 中身 | 出口指標 | 節目（当たる S） |
|---|---|---|---|
| 1 作る | new-project.mjs・gitattributes.template・pending-work・道しるべ（書き戻しの後の試験）・vault-search・eval-gate の場・hooks の試験の飛ばし・試験・文書。ps1 を消す。Mac で回す手順を docs/HANDOFF の v4.10 の項に書く | Windows で `node --test "scripts/test/*.test.mjs"` が全部緑 | 節目（終わりで、作業ブランチ v4.10 を GitHub に push してよいかを聞く。S1） |
| 2 Mac で試す | オーナーの了承を得て v4.10 を push する。Mac の Claude Code のセッションでブランチを取り、HANDOFF の手順で `node --test` を回す（pwsh が無くても緑になること）。モード 2 は、ブランチの clone から接続先を外した写しを作り、一時の vault（接続先をローカルの `…/tklouis0110/vault.git` にしたもの）に `--vault` で向けて 1 回回す。本物の vault には書かない | Mac で全部緑。モード 2 の写しで §3 の 2 の 1〜4 が成り立つ | 節目でない（赤なら直して、Windows と Mac で回し直す） |
| 3 出す | 2 本目の spec の「出す」phase と 1 つにする（版は 1 回）。次の 7 段 | 下の 7 段がすべて済む | 節目（S1: push・本番ブランチ・マシンの写し・GitHub の設定） |

**plan の範囲**: 本書の plan は phase 1 と 2 だけにする。phase 3 は、2 本目の spec が承認された後、2 本目の「出す」と合わせて 1 つの plan に書く。2 本目も同じ v4.10 のブランチに載せ、道しるべや PROCESS の書き戻しは、本書の後に重ねる（書く直前に「今の文」を検索する。PROCESS §6.7 の書き戻しの 2）。本物の gate は、道しるべが最終形になってから 1 回だけ回す。

**phase 3 の 7 段**（Mac の確かめが済むまでタグを打たない。§0 の 15）:
1. CHANGELOG・VERSION（v4.10）・HANDOFF・版のコミット・PR・merge・main の push（**push はオーナーの了承を得てから**）。タグはまだ打たない。
2. 各 PC で写し直す。main から `check-backbone --install` で pending-work を `<写し>` に入れる。vault-search を PC 全体の置き場に写す（scripts/README の手順）。写し直す前の PC では、新しい道しるべが vault の行を見つけられず、止まって聞く。
3. 道しるべが変わるので、本物の gate を 3 ハーネスで回し直し、E1〜E4 の成立を確かめる（v4.9.1 と同じ）。
4. **オーナーの了承を得てから** `gh repo edit tklouis0110/project_template --template` で Template repository にする。
5. Mac で、試しのプロジェクト `proj-trial-new-project` を Use this template で作り、本物の vault で §3 の 2 の 5 つを確かめる。確かめた後、vault から消すコミットを足す。GitHub のリポジトリを消すのは、オーナーの了承を得てから。成り立たなければ、main で直して段 3〜5 をやり直す。
6. vault の `AI/Prompts/BOOTSTRAP.md`（W-15）をコミットする。
7. タグ `v4.10` を打ち、タグと vault を push する（**オーナーの了承を得てから**）。

### 2.8 やらないこと

- vault の置き場・中身・構成を変えること（§0 の 2）
- project_kit などの別リポジトリを作ること（§0 の 9）
- モード 1 に、GitHub にリポジトリを作る段や、GitHubDev のオプションを足すこと
- PC ごとの登録ファイルや環境変数（置き方が違う PC は、一覧に足すか `--vault` を使う。§0 の 8）
- ほかの人向けの仕組み（team-harness-kit の `.env`・共有 vault など。使うのはオーナーひとり。§0 の 2）
- テンプレートから作ったリポジトリの最初のコミットを軽くすること（§0 の 10）
- push と Template repository の設定をスクリプトに入れること
- 既存のプロジェクトの vault と repo を変えること
- 過去の記録を書き換えること。対象は、CHANGELOG の過去の版、`docs/DESIGN_REVIEW_*`、HANDOFF の過去分、過去の spec と plan、`archive/`、`docs/MIGRATE_v4*.md`、`docs/TEMPLATE_LEARNINGS.md` の過去の項
- drift・eval-gate の `--vault` の使い方と、試験の場の `../vault`（場は隣に作るのでそのまま）
- 道しるべの「前もっての答え」の区画（backbone の印の間）とアダプタ

### 2.9 決めたこと（AI の判断。オーナーの確認の対象）

1. Ruling: 種類は「新機能・変更」、段階は「正規」、版は v4.10（2 本目と同じ版）— 作り方を足し、道しるべの振る舞いを変える — 誤りなら必須の要素の数え方が変わるだけ
2. Ruling: new-project.ps1 を消して .mjs 1 本にする — スクリプトを 2 本にすると片方だけ直す事故が起きる（scripts/README:31〜33）。Node は背骨のスクリプトで既に両 OS に入っている — 誤りなら Windows の打ち方が `.\scripts\new-project.ps1` から `node scripts/new-project.mjs` に変わるだけ
3. Ruling: 探し方は pending-work.mjs に置き、new-project はそれを読み込む — `<写し>` で 1 ファイルで単独に動く pending-work が起動時に使い、一覧を 1 か所にする — 誤りなら関数の置き場が変わるだけ
4. Ruling: 本人確認は `.git/config` を読んで行い、git は打たない。`.git` がファイルのフォルダは認めない — pending-work の「読むだけ・git を打たない」を守る — 誤りなら worktree に vault を置いた PC で `--vault` が要る
5. Ruling: `--vault` を付けたときは本人確認をしない — 人の指定を信じる。試験と、一覧に無い PC の一度きりの実行のため — 誤りなら打ち間違いで別の git リポジトリの `projects/` に書くが、止まる条件 3・9 で git でないフォルダと既存のプロジェクトには書かず、vault のコミットの表示で気づける
6. Ruling: pending-work が無いとき、新しい道しるべでは止まって聞く（いまは「報告に 1 行で書いて進める」）— vault の場所が分からないまま進めない。check-backbone が無いときと同じ扱い — 誤りなら写しの無い PC で 1 回聞かれるだけ
7. Ruling: テンプレートの中身の欠けは、警告で続けずに止まる（止まる条件 5）— 欠けたまま作ると両モードの結果がずれ、後で気づく — 誤りなら壊れたテンプレートで作れないだけ
8. Ruling: モード 2 の対象は、スクリプトが置かれたリポジトリ（打った場所ではない）— 別のリポジトリを書き換えない — 誤りなら打つ場所の自由が減るだけ
9. Ruling: `.gitattributes`（2 行）と `src/.gitkeep` を、両モードで配る — 既存の 2 プロジェクトが同じ行を手で足していた（§1 の 6）。モード 2 で `src/` を残すため — 誤りなら 2 つのファイルが余計なだけ
10. Ruling: モード 2 のコミットに入れるのは、残すファイルと消したファイルだけ。追跡していないファイル（無視されているものを含む）は消さない — `.gitignore` を差し替えたあとに、前は無視されていたファイルがコミットに入るのを防ぐ — 誤りなら残ったファイルを人が片付けるだけ
11. Ruling: 書くファイルは BOM なし、行末は元のまま — `.gitattributes` の LF の方針に合わせる。いまの ps1 の BOM は PowerShell 5.1 の副作用 — 誤りなら新しいプロジェクトの文書の先頭 3 バイトが違うだけ
12. Ruling: vault-search は、呼び出し元が渡した vault の場所を使う。渡されなければ隣の `../vault`（`.git/config` の接続先が `tklouis0110/vault` のときだけ）を使い、それも無ければ場所が要ると返す。場所の一覧は持たない。道しるべと PROCESS §10 の呼び出しに `<vault>` を渡す文を足す — 名前の一覧で探すと、名前だけの別フォルダに行き着く（§0 の 5）。一方、既存の 9 プロジェクトの道しるべと template の promote-review（`.claude/skills/promote-review/SKILL.md:65`）は場所を渡さずに呼んでおり、PC 全体の vault-search は全プロジェクトで共有なので、渡されないときに止めると版を当てるまで使えなくなる（builder check の問い 1）— 誤りなら、GitHubDev に置いた古い道しるべのプロジェクトで vault-search が場所を求めるだけ
13. Ruling: eval-gate の場の vault に、ローカルの bare repo を接続先として付ける — 本人確認に通し、push しても本物に届かないようにする — 誤りなら場の作りが 1 段増えるだけ
14. Ruling: ADR を 1 つ足す（`<書き戻しの日>_new-project-two-modes.md`）— 使われ方（作り方が 2 つ、テンプレートを GitHub のテンプレートに）が変わる（PROCESS §6.7）— 誤りなら ADR が 1 つ余計なだけ
15. Ruling: 既存のプロジェクトには当て札を作らない。道しるべは次に版を当てたときに替わる — どれも vault の隣にあり、今のまま動く（vault-search も決めたこと 12 で今のまま動く）— 誤りなら GitHubDev に移したくなったときに版を当てる手間が要る
16. Ruling: 止まる条件 7 は、追跡しているファイルの変更だけを見る。追跡していないファイルは止めず、消さず、コミットに入れず、終わりに表示する — Claude Code で「常に許可」を選ぶと clone に `.claude/settings.local.json` が増え、template の `.gitignore` はそれを無視していない（builder check の問い 5）。追跡しているファイルは HEAD から戻せるので、戻し方の性質（§2.5）は変わらない — 誤りなら残ったファイルを人が片付けるだけ
17. Ruling: AI に頼むモード 2 は Claude Code で行い、Codex・OpenCode では vault を足して起動するよう START_HERE に書く — Codex の `--sandbox workspace-write` は足していないフォルダへの書き込みを止める。vault の場所はスクリプトを回すまで分からないが、オーナーの 2 台は標準の場所にある — 誤りなら Codex で頼んだときに sandbox で 1 回止まるだけ
18. Ruling: `hooks.test.mjs` の pwsh を使う試験は、pwsh が無ければ飛ばす — 合格 (d) を pwsh の無い Mac で満たすため。Codex の hook（`.ps1`）は Windows で回す試験で見る（v4.9 の verify の ratchet の試験と同じ扱い）— 誤りなら Mac で hook の試験が見えないだけ
19. Ruling: 本書の plan は phase 1・2 だけにし、phase 3 は 2 本目と合わせて書く。2 本目も v4.10 のブランチに載せ、書き戻しは本書の後に重ねる。本物の gate は道しるべの最終形で 1 回 — 2 本目も道しるべ・PROCESS・アダプタを変える（KICKOFF）。gate を 2 回回さない（builder check の問い 3）— 誤りなら書き戻しの順を 1 回入れ替えるだけ
20. Ruling: W-16（vault の ADR）は書き戻しで書いてすぐコミットし、W-15（BOOTSTRAP）は phase 3 の段 6 で書く — vault の `AI/` に未コミットの変更を残すと promote-review が止まる（`SKILL.md:43`）。BOOTSTRAP を早く入れると、まだ main に無い new-project.mjs を指す（builder check の問い 4）— 誤りなら ADR がリリースより先に vault に入るだけ

### 2.10 承認で確かめること

設計の節 1〜4 の了承の後に、spec で決めたこと・詳しくしたこと:

1. pending-work が無いとき、新しい道しるべでは止まって聞く（決めたこと 6。いまは書いて進める）
2. テンプレートの中身の欠けは、いまの ps1 と違い、止まる（決めたこと 7）
3. 書くファイルは BOM なし（決めたこと 11）
4. 道しるべと PROCESS §10 の vault-search の呼び出しに、`<vault>` を渡す文を足す（決めたこと 12）
5. リリースの試しのプロジェクト `proj-trial-new-project` を本物の vault に作り、確かめた後に消すコミットを足す（§2.7 の phase 3 の 5）

v1 の承認の後に、builder check（問い 5 件）で変えたこと（v2）。オーナーに示した（2026-11-22）:

1. vault-search は、渡されなければ隣の `../vault`（接続先で本人確認）を使う（決めたこと 12。v1 は「場所が要ると返す」）
2. 本書の plan は phase 1・2。phase 3 は 2 本目と合わせる。spec のコミットを main から v4.10 のブランチへ移し、`pre-v4.10` は main `25ef31e`（決めたこと 19）
3. W-16 は書き戻しで、W-15 は phase 3 で（決めたこと 20。v1 は §4 と §2.7 で食い違っていた）
4. 止まる条件 7 は追跡しているファイルだけを見る。AI に頼むのは Claude Code で、Codex・OpenCode は vault を足して起動。pwsh が無い Mac では hooks の試験を飛ばす（決めたこと 16〜18）
5. 聞いたこと: Mac で確かめ終えるまでリリースを待つか →「待つ（推奨）」（§0 の 15）。phase 1 の終わりで作業ブランチの push を聞き、タグは phase 3 の Mac の試しの後に打つ（§2.7）

### 2.11 builder に任せること

- findVault と new-project の関数の分け方・引数・戻り値の形（pending-work が `<写し>` で 1 ファイルで動くことは守る）
- 表示の文言（vault の行の形 `pending-work: vault <場所>` と、最後の行は変えない）
- 失敗のときの戻し方の作り（§2.5 の性質は守る）
- 試験の組み方、候補の一覧の差し替え方、phase の中の task の分け方

## 3. 効果の見方

1. **試験**（§2.6）: 両モードの一致、止まる条件 9 つ（1 つずつ崩して、狙った理由で止まる）、名前だけ `vault` のフォルダ、失敗のときの戻し方。Windows と Mac の両方で `node --test` が緑になる。
2. **Mac の 5 つ**（§2.7 の phase 3 の 5。本物の vault と Use this template で）:
   1. vault に `projects/proj-trial-new-project/` ができる
   2. 文書に `template_version: v4.10` が入る
   3. 道しるべに名前が入る
   4. `bash scripts/verify.sh` が clone した直後に走る
   5. 隣に名前だけ `vault` のフォルダ（接続先が違う）を置いても、それを使わない
3. **本物の gate**: 3 ハーネスとも E1〜E4 が成立する（道しるべの変更が、起動の止まりと読み込みを壊していない）。
4. **後で見る**（新しい計測は足さない）: v4.10 の後に作る実際のプロジェクトの最初の 2 件で、使ったモード、止まった条件、手で直したことを TEMPLATE_LEARNINGS に書く。

## 4. 書き戻し

承認の後、タグ `pre-v4.10`（main `25ef31e`）を打ってから、v4.10 のブランチで W-1〜W-14 と W-16 を書き戻す（phase 1 の前）。W-15 は phase 3 の段 6 で書く（決めたこと 20）。今の文は main `25ef31e` の現物から写した。`<vault>` は §2.2 の vault の行の場所を表す（W-13 で GLOSSARY に置く）。

- **W-1 pointer「vault の場所」**（`scripts/pointer.template.md:8〜16`）
  - 今: 見出し「## vault の場所（この順で探す。見つからなければ推測せず必ずユーザーに尋ねる）」と、1〜3 の探索順（兄弟並び・既知の絶対パス・クラウド実行時）、「**見つからない場合**: 代替探索・新規作成・推測で進めない。**停止してユーザーに尋ねる。**」、起動位置の行。
  - 新:
    - 見出しは「## vault の場所」。
    - 本文は次の 2 項:
      - 背骨の確かめと同じ組で走らせる pending-work（下の「工程」）が `pending-work: vault <場所>` の行で出す場所を使う。以下、この場所を `<vault>` と書く（接続先が `tklouis0110/vault` のものだけを pending-work が認める。探す場所の一覧は pending-work の中にだけある）。
      - クラウド実行時: ワークスペースに追加された `vault` repo を `<vault>` とする（pending-work は走らせない）。
    - 続けて「**見つからない場合**（vault の行が無い・『vault が見つからない』『vault が 2 つある』と出た・pending-work が無い）: 代替探索・新規作成・推測で進めない。**停止してユーザーに尋ねる。**」。
    - 起動位置の行はそのまま。
- **W-2 pointer「読む順」**（:21・:23）
  - 今: 「最初に `git status --short`（この repo）と `git -C ../vault status --short -- projects/__PROJECT_NAME__/`（vault はこのプロジェクトの分だけ）を見て、」と「ただし `../vault/projects/__PROJECT_NAME__/plans/_RUNS.md` で、」。
  - 新: 「最初に `git status --short`（この repo）を見て、pending-work が `<vault>` を出したら、次の呼び出しで `git -C <vault> status --short -- projects/__PROJECT_NAME__/`（vault はこのプロジェクトの分だけ）を見て、」と「ただし `<vault>/projects/__PROJECT_NAME__/plans/_RUNS.md` で、」。
- **W-3 pointer「工程」の背骨の確かめ**（:33）
  - 今: 「vault を上の「vault の場所」の 3（クラウド実行時）で見つけたときは走らせず、」と「`pending-work.mjs` が無ければ報告に 1 行で書いて進める。」。
  - 新: 「クラウド実行時（上の「vault の場所」）は走らせず、」と「`pending-work.mjs` が無ければ vault の場所が分からないので、止まって聞く（上の「vault の場所」）。」。
- **W-4 pointer の残りの `../vault/`**（:38・42・63・77・78・80・81）
  - 今: `../vault/projects/__PROJECT_NAME__/` で始まるパス。
  - 新: `<vault>/projects/__PROJECT_NAME__/`。
  - あわせて :41。今「`vault-search` で全プロジェクトの LEARNINGS と `AI/Lessons` を引き、」→ 新「`vault-search` に `<vault>` を渡して全プロジェクトの LEARNINGS と `AI/Lessons` を引き、」。
- **W-5 PROCESS**
  - §8.1（:636）: 今「`../vault/projects/<name>/PATTERNS(_WEB).md`」→ 新「`<vault>/projects/<name>/PATTERNS(_WEB).md`」。
  - §9.1（:681）: 今「（`new-project.ps1` が両方に配布する）」→ 新「（`new-project.mjs` が両方に配布する）」。
  - §9.4（:734）: 今「`claude --add-dir ../vault` ／ `codex --sandbox workspace-write --add-dir ../vault`」→ 新「`claude --add-dir <vault>` ／ `codex --sandbox workspace-write --add-dir <vault>`（`<vault>` は new-project が終わりに出す場所。セッションの始めに pending-work も出す）」。
  - §9.4（:738）: 今「（pointer の兄弟相対探索 `../vault/` が解決せず、`HUMAN/`・`_archive/`・他プロジェクトが探索スコープに入る）。」→ 新「（入口の `CLAUDE.md`・`AGENTS.md` が読まれず、`HUMAN/`・`_archive/`・他プロジェクトが探索スコープに入る）。」。
  - §10（:757）: 今「`vault-search` に症状を渡し、」→ 新「`vault-search` に `<vault>` と症状を渡し、」。
- **W-6 README**
  - :17 の行: `scripts/new-project.mjs`（2 つのモード）に替える。
  - 「新規プロジェクトの作り方」の節（:21〜43）を次の形に書き直す:
    - モード 1（`node scripts/new-project.mjs proj-A`。Mac も同じで pwsh は要らない）
    - モード 2（Use this template → GitHub か GitHubDev の直下に clone → `node scripts/new-project.mjs --here`）
    - 生成されるもの（`<vault>/projects/proj-A/` と、コードのリポジトリ。`.gitattributes`・`src/.gitkeep` を足す）
    - 詳しくは scripts/README
  - :51〜52: 今「親フォルダから起動すると pointer の兄弟相対探索（`../vault/`）が解決せず、」→ 新「親フォルダから起動すると入口の `CLAUDE.md`・`AGENTS.md` が読まれず、」。
  - :59: 今「`new-project.ps1` が」→ 新「`new-project.mjs` が」。
- **W-7 START_HERE**
  - §1（:25〜50）: W-6 と同じ 2 つのモードの書き方にする。Mac の pwsh の行は消す。モード 2 の「AI に『START_HERE の手順で準備して』と頼む」を足す（AI はこの節を読んで `--here` を打つ）。頼むのは Claude Code で、Codex・OpenCode では vault を足して起動することも書く（決めたこと 17）。
  - :97: 今「`# new-project.ps1／pointer.*／verify.*.template`」→ 新「`# new-project.mjs／pointer.*／*.template`」。
- **W-8 POINTER_CLAUDE**
  - :28・30: 今「`scripts/new-project.ps1`」「`scripts\new-project.ps1 <name>`」→ 新「`scripts/new-project.mjs`」「`node scripts/new-project.mjs <name>`（Use this template なら `--here`）」。
  - 手動の手順 4（:43〜44）: `scripts/gitattributes.template` を `.gitattributes` として置くことと、`src/.gitkeep` を足す。
- **W-9 ARCHITECTURE**（:53〜58）
  - :53: 今「（new-project.ps1 が生成する形）」→ 新「（new-project.mjs が生成する形）」。
  - :56 の `.gitignore` の行の次に「`├── .gitattributes         # *.sh は LF・*.ps1 は CRLF（Windows の clone で verify.sh が壊れないため）`」を足す。
- **W-10 scripts/README**
  - 「## new-project.ps1」の節（:3〜105）を「## new-project.mjs」に書き直す。中身:
    - 前提の置き方（project_template・vault・コードの場所。GitHubDev は vault の隣でなくてよい）
    - 2 つのモードの打ち方
    - 作るもの（§2.4）
    - 止まる条件（§2.3 の表を指す一文と、よく当たる 2・9 の直し方）
    - vault の探し方（§2.2 の要約と「新しい PC は一覧に 1 行足す」）
    - 実行後にやること（起動のコマンドは `--add-dir <vault>`。:72〜74 の理由は W-5 の :738 と同じ書き方）
    - AI に頼む場合
  - PowerShell の開き方と ExecutionPolicy の節（:79〜93）は消す（Node なので要らない）。
  - :150・469・603: `new-project.ps1` → `new-project.mjs`。
  - :275 と :602: 今「vault のパスがマシン固定でプロジェクト非依存のため」「（vault パスがマシン固定・プロジェクト非依存）」→ 新「プロジェクト非依存のため」「（プロジェクト非依存）」。
  - :547: 今「WSL2 で運用する場合の vault パスは pointer と vault-search の探索順に含めてある。」→ 新「WSL2 で運用する場合の vault パスは pending-work の場所の一覧に含めてある。」。
  - :801: layout.test.mjs の説明を、Node で new-project を回す形に合わせる。
- **W-11 vault-search**（`.claude/agents/vault-search.md:25〜36`、`.codex/agents/vault-search.toml:25〜36`）
  - 今: 「## vault の場所」の 1〜3（兄弟並び・既知の絶対パス・追加されたディレクトリ）と「見つからない場合は…停止します。」。
  - 新: 「1. 呼び出し元が渡した vault の場所（`<vault>`）。2. 渡されていなければ、隣の `../vault/`。ただし `../vault/.git/config` の `[remote "origin"]` の `url` が `tklouis0110/vault` を指すときだけ（名前が `vault` なだけのフォルダは使わない）。」と「どちらも無ければ、ほかを探さず『vault の場所が要る』と返して停止します。」（決めたこと 12）。
- **W-12 名前だけの直し**（`new-project.ps1` → `new-project.mjs`）: `.codex/agents/verify.toml:2`、`.codex/hooks/README.md:12`、`scripts/gitignore.template:1`、`scripts/harness-files.txt:3`、`docs/APPLY_RELEASE.md:81`
- **W-13 GLOSSARY「体系用語」**（新規複製だけ。当て札にしない）
  - 今: 「| 未処理の行 |」で始まる行（この行の次に足す）。
  - 新: 「| `<vault>` | セッションの始めに pending-work が `pending-work: vault <場所>` で出す vault の場所（接続先が `tklouis0110/vault` のものだけ）。pointer と PROCESS はこの場所でパスを書く。project_template の scripts/README「セッションの始めの知らせ」 |」。
- **W-14 scripts/README「セッションの始めの知らせ（pending-work）」の出力の箇条**
  - 今: 「出力: 1 件ごとに `-- 未処理: <中身>（<出どころ>）`、最後に `pending-work: 未処理 <件数> 件`。」。
  - 新: 「出力: vault が 1 つに決まれば最初に `pending-work: vault <場所>`（pointer の `<vault>`。探し方は「new-project.mjs」の節）、1 件ごとに `-- 未処理: <中身>（<出どころ>）`、最後に `pending-work: 未処理 <件数> 件`。」。
- **W-15 vault `AI/Prompts/BOOTSTRAP.md`**
  - :179: 今「`../vault/AI/Prompts/BOOTSTRAP.md` を読み、」→ 新「vault の `AI/Prompts/BOOTSTRAP.md` を読み、」。
  - :182: 今「先に template の `scripts/new-project.ps1 <proj>` を実行する」→ 新「先に template の `node scripts/new-project.mjs <proj>`（Use this template で作ったなら、そのリポジトリで `--here`）を実行する」。
  - :184: 今「pointer の兄弟相対探索が壊れ、」→ 新「入口の `CLAUDE.md`・`AGENTS.md` が読まれず、」。
- **W-16 vault ADR**（新設）
  - 新: `AI/Decisions/<書き戻しの日>_new-project-two-modes.md`。中身:
    - 決定: project_template を GitHub のテンプレートにする。new-project.mjs の 2 つのモード。vault は場所の一覧と接続先の本人確認で探し、一覧は pending-work の 1 か所。道しるべは `<vault>` を使う。
    - 理由: §0 の 1〜5・9。
    - やらないこと: §2.8。
    - spec へのリンク。

**新設**（今の文なし）: `scripts/new-project.mjs`・`scripts/gitattributes.template`・その試験。
**版の記録**（書き戻しではない）: CHANGELOG の v4.10 の節（2 本目と合わせる。PC ごとの写し直しと、既存のプロジェクトは版を当てたときに道しるべが替わることを書く）、VERSION、docs/HANDOFF、docs/TEMPLATE_LEARNINGS（§3 の 4）。
