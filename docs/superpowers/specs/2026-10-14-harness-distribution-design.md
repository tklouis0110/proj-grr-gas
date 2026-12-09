---
title: ハーネスの配布物を 1 本の一覧にし、v4.4 に続けて既存の repo に入れる（v4.4.1）
created: 2026-10-14
status: v2（2026-10-14。v1 を design-review〔A 13 件・B 12 件、文脈を持たない子 2 本〕にかけ、全件を採って書き直した。同日オーナーが承認）
scope: project_template（scripts/harness-files.txt を新設、scripts/new-project.ps1、docs/APPLY_RELEASE.md、scripts/README.md、.codex/hooks/README.md、START_HERE.md・POINTER_CLAUDE.md・ARCHITECTURE.md・docs/MIGRATE_v4.md の配布物の記述、v4.4 の既知の課題 6 件〔scripts/pointer.template.md・PROCESS.md・DECISIONS.md・docs/superpowers/specs/2026-10-13-run-length-design.md〕、CHANGELOG、scripts/test/）。既存プロジェクトの repo は本書では変えない（当てるのは APPLY_RELEASE、各プロジェクトのセッション）
basis: 2026-10-14 のオーナーとの対話（Claude Code、v4.4 のリリースの後）、4 つのコード repo と PC の設定の読み取り（§1）、CHANGELOG v4.4 の「既知の課題」、design-review（docs/DESIGN_REVIEW_2026-10-14_v4.4.1-spec.md）
next: オーナーの承認 → writing-plans → subagent-driven-development → v4.4.1 の版コミット
---

# ハーネスの配布物を 1 本の一覧にし、v4.4 に続けて既存の repo に入れる（v4.4.1）

> **位置づけ**: 本書は v4.4.1 の設計。規約本文は本書では変えない。実装計画は本書を正として writing-plans で作る。
> **superpowers のスキル本文は変えない**（DECISIONS STD-K）。止まる・聞く・並列は PROCESS §11（v4.4）に従う。

## 0. 目的と決定の記録

**目的**: Codex と OpenCode でも、Claude Code と同じ規約で SDD を回せるようにする。入口（`AGENTS.md`）・ターン上限・格ごとの agent が、新しく作るプロジェクトにも、v4.4 を当てる既存のプロジェクトにも揃うようにする。
あわせて、v4.4 の CHANGELOG に「v4.4.1 で直す」と書いた既知の課題 6 件を直す。

2026-10-14 のオーナーの発言と回答（原文。→ の後が読み）:

| # | 論点 | オーナーの発言・回答 |
|---|---|---|
| 1 | 依頼 | 「では次にCodexやOpencode用にもプロジェクトを準備しなくてはいけません。つまりAgenet.mdを同じように作成する必要があります」 → 調べると、v4 の 4 つの repo の `AGENTS.md` は既に `CLAUDE.md` と同じバイトで、足りないのは Codex のターン上限 hook と OpenCode の agent だった（§1） |
| 2 | 進め方 | 選択肢「v4.4 を当てるときに一緒に (仮の推奨)」（今ここでは `~/.codex/AGENTS.md` を v4 の規則に直すだけ。各 repo の配布物は各プロジェクトのセッションで v4.4 を当てるときに入れ、その手順を APPLY_RELEASE に足す） → 読み: APPLY_RELEASE は 1 セッション 1 版なので、v4.4 を当てたセッションの次のセッションで v4.4.1 を続けて当て、配布物はそこで入る（§2.3） |
| 3 | 版の範囲 | 選択肢「配布物＋既知の課題 6 件 (仮の推奨)」（§7 のセッション合計の値は実例が 1 件なので入れず、数え続ける） |
| 4 | 置き場所 | 選択肢「C. 観測した形に合わせる (Recommended)」（Codex の hook は repo ごと、OpenCode の plugin は PC 全体に 1 回、agent の定義は repo ごと） |
| 5 | 入れ方と確かめ方 | 選択肢「1. 一覧を 1 本にして共有 (Recommended)」（一覧を new-project.ps1 と APPLY_RELEASE が読む。当てるときは版タグから写して確かめ、ADR に記録。drift は変えない） |
| 6 | 設計 | 「この設計で spec を書いてよい」（v1 の承認。v2 は design-review の反映）。v2 は選択肢「承認する」 |

**既に済ませたこと（template の外）**: PC 全体の `~/.codex/AGENTS.md` に v3 の規則「委譲はタスク契約に `executor` 宣言がある場合だけ」が残っていた（v4 で `executor` は廃止。このままだと Codex はどの v4 プロジェクトでも委譲しない読みになる）。
2026-10-14 に、委譲はそのプロジェクトの PROCESS で決める（v4 以降は §2.1、v3 までは従来の `executor`）・格は controller が決める（ROLE_BINDING §8.2・§8.3）・`fork_turns: "none"` の 3 行に直した。前の版は `C:\Dev\scratch\backup-20261014\codex-AGENTS.md.pre-v4`。

## 1. 実測（2026-10-14、読み取りのみ）

### 1.1 v4 で回している 4 つのコード repo（fs は一時停止中なので除く）

各ファイルを、BOM と CR を除いて template の全 commit（`git log -- <path>`）と照らした（design-review B の付表）。

| repo（今の版） | `AGENTS.md` | Codex のターン上限 hook | `verify.md`・`verify.toml` | OpenCode の agent | 一覧の外 |
|---|---|---|---|---|---|
| ERP（v4.3） | `CLAUDE.md` と同じバイト | 無い | `verify.toml` は template と同じ。**`verify.md` は ERP が注記を足した版**（7a76a65。template のどの版とも違う） | `sdd-*.md` 3 本（template と同じ） | — |
| gantt（v4.2） | 同じバイト | **2026-09-13 の初版**（86d91ac。`$Enforce = $false` の observe-only、`powershell` で起動。v4.x のどのタグにも無い）。**今は上限が掛かっていない** | template と同じ | 無い | `.opencode/plugin/subagent-turn-cap.js`（86d91ac。全セッションを `s-` で数える）・`.codex/hooks/README.md`（初版の説明） |
| sfa（v4.3） | 同じバイト | 無い | template と同じ | `sdd-*.md` 3 本（同じ） | — |
| drive（v4.0） | 同じバイト | 無い | template と同じ | 無い | — |

4 つとも `core.autocrlf` は true、`.gitattributes` に ps1・json・md の規則は無い（sfa だけ `* text=auto`）。`AGENTS.md` の中身は v4.3 の pointer で、v4.4 を当てると `CLAUDE.md` と一緒に書き換わる（APPLY_RELEASE §2.1）。
作業ツリーは gantt に 31 本・sfa に 13 本・drive に Codex app の 1 本（`~/.codex/worktrees/…`）がある。

### 1.2 雛形の今の配り方

- `scripts/new-project.ps1` がコード repo に写すのは `.claude/agents/verify.md`・`.codex/agents/verify.toml`・`.opencode/agent/*.md`（個別に書いたコピー）。**`.codex/hooks.json` と `.codex/hooks/subagent-turn-cap.ps1` は写さない**
- `.codex/hooks/README.md` の表は、Codex の置き場を「本ディレクトリ（`.codex/hooks.json` + `subagent-turn-cap.ps1`）」、OpenCode を「`.opencode/plugin/subagent-turn-cap.js`」としている。`.codex/hooks.json` は `./.codex/hooks/subagent-turn-cap.ps1` を相対パスで指す。**repo の直下以外から Codex を起動すると、pwsh は exit 64 で終わり（止める合図の exit 2 ではない）、上限は効かない**（design-review B が実測）
- **配布物の一覧が 7 か所に別々にある**: `new-project.ps1` のコピー、`.codex/hooks/README.md` の表、CHANGELOG v4.4 の「PC ごとの作業」、START_HERE のコード repo の木（:101-105）、POINTER_CLAUDE の手で置く手順（:43-45）、ARCHITECTURE §5 の木（:53-59）、MIGRATE_v4 S3 の 4（:217-219）。**どれも `.codex/hooks.json` を含まない**（START_HERE:93 は `.codex\hooks\` を「observe-only」と書くが、template の ps1 は `$Enforce = $true`）
- Codex の段 ④ は、repo の `.codex/hooks.json` で、repo の直下から起動して観測した（2026-09-23、codex-cli 0.154.0）。**今の PC の Codex は 0.162.1**。scripts/README:204「試験を通るまで、変わったものは『未観測』として扱う」によれば、Codex の ④ は今は未観測（scripts/README の版表 :211 は 0.154.0 のまま）。
  `~/.codex/config.toml` には template の `.codex/hooks.json` の `trusted_hash` が今はある（README ① の 2026-09-23 の記録「エントリは無いまま」と違う）。sfa-mono-repo は trust の一覧に無い

### 1.3 PC 全体（マシンごとに 1 回）の状態

- Claude Code: `~/.claude/hooks/subagent-turn-cap.sh` は v4.4 の版（G5-3 で差し替え）
- Codex: `~/.codex/hooks.json` は Orca の hook だけ（ターン上限は無い）。`~/.codex/AGENTS.md` は §0 のとおり直した。pwsh 7.6.6 がある
- OpenCode: `~/.config/opencode/plugin/subagent-turn-cap.js` が template の版と同じバイトで入っている（observe-only）

## 2. 変更

### 2.1 配布物の一覧 `scripts/harness-files.txt`（新設。Interfaces。T1 が作り、T2〜T4 はパス名の文字だけを使う）

- 1 行 1 パス。パスは template の直下からの相対で、コード repo の直下からの相対と同じ。`#` で始まる行と空行は読まない
- 載せるのは「コード repo に template の版を写して置くハーネスのファイル」:

  ```
  .claude/agents/verify.md
  .codex/agents/verify.toml
  .codex/hooks.json
  .codex/hooks/subagent-turn-cap.ps1
  .opencode/agent/sdd-cheap.md
  .opencode/agent/sdd-standard.md
  .opencode/agent/sdd-top.md
  ```

- verify の定義は、プロジェクトが測って直した差を持ってよい（MIGRATE_v4 S3 の 4）。その扱いは §2.3 の 2
- 載せないもの: PC 全体に 1 回置くもの（Claude Code の hook、OpenCode の plugin、vault-search の agent。scripts/README「ターン上限 hook（マシンごとに 1 回）」ほか）、template の説明（`.codex/hooks/README.md`）、pointer（`CLAUDE.md`・`AGENTS.md`。プロジェクト名を置き換えるので APPLY_RELEASE §2.1 の三方向マージ）
- 一覧を変えたら、`new-project.ps1` と APPLY_RELEASE はそのまま追従する（どちらも一覧を読む）。ほかの文書は一覧を指し、写さない（§2.4）

### 2.2 `scripts/new-project.ps1`

- 個別のコピー（verify の 2 つと OpenCode の agent）をやめ、`scripts/harness-files.txt` を読んで、各パスをコード repo の同じ相対パスへ写す（フォルダが無ければ作る。Copy-Item でバイトのまま）
- **Pre-checks（何も書く前）で一覧の全パスが template にあるかを確かめ、欠けがあれば止める**（今は写す所で WARNING を出して続ける。一覧は契約なので、欠けは template の壊れ。後で止めると vault とコード repo が作りかけで残り、やり直しが「already exists」で拒まれる）
- 表示は ASCII（Windows PowerShell 5.1。layout.test の既存の検査）。最後に「Codex で使う前に scripts/README の『ハーネスの SDD 適用条件』④ をこの repo で確かめる」を 1 行出す

### 2.3 APPLY_RELEASE §2.4「ハーネスの配布物」（新設）

**当てる順**: v4.4 を当てたプロジェクトは、次のセッションで続けて v4.4.1 を当てる（1 セッション 1 版。APPLY_RELEASE 冒頭）。配布物は v4.4.1 のセッションの §2.4 で入る。v4.4 の組を採らなかったプロジェクトは v4.4.1 の当て札を採らない（§2.6）。

v4.4.1 以降の版を当てるとき、§2.1〜§2.3 の後に行う:

1. 当てる版 `<版>` の一覧を `git -C <template> show "<版>:scripts/harness-files.txt"` で読む
2. 各パスについて、コード repo の今のファイルを、§2 冒頭の関数 `lf`（BOM と CR を落とす）を通して分ける:
   - 無い → **足す**
   - template の履歴のどれかの `<path>`（`git -C <template> log --format=%H -- <path>` の各 commit の `git show "<commit>:<path>"` を `lf` に通したもの）と同じ → template の古い版の写し。**置き換える**（`<版>` と同じなら書かない）
   - どの版とも違い、template の `<前の版>` と `<版>` でそのパスが同じ → プロジェクトの差（MIGRATE_v4 S3 の 4 の verify の差など）。**残す**。ADR に「プロジェクトの版を残す」と 1 行
   - どの版とも違い、template が `<前の版>` から `<版>` でそのパスを変えた（または `<前の版>` の template にそのパスが無かった） → **止めて報告する**（§2.1 の「意味の衝突」と同じ。オーナーの答え〔template の版で置き換える／プロジェクトの版を残す〕で続け、ADR に 1 行）
3. 足す・置き換えるは、`git -C <template> show "<版>:<path>"` の出力をそのまま書く（`put` は使わない。書き先が無いファイルでも書けるように。`sed` を通さない）。改行は git の出力のまま（`.ps1` は pwsh で動くので LF でよい）
4. 足したパスは commit の前に `git -C <code> add -- <path>` をする（未追跡のパスは commit のパスに書いても入らない。§4 の 3 の MASTER_archive と同じ）。commit の後、足した・置き換えたパスごとに、`git -C <code> status --porcelain -- <path>` が空で、`git -C <code> rev-parse "HEAD:<path>"` が `git -C <template> rev-parse "<版>:<path>"` と同じかを確かめる（commit を読む。手順の正は APPLY_RELEASE §2.4）
5. ADR（§4）に、足した・置き換えた・残した・止めたパスを 1 行ずつ書く
6. **Codex の確かめはオーナーの作業**: `.codex/hooks.json` か `.codex/hooks/subagent-turn-cap.ps1` を足した・置き換えた repo では、オーナーが scripts/README「ハーネスの SDD 適用条件」④ のとおり、**その repo の直下で** Codex を起動し、`/hooks` で PreToolUse の hook が Trusted か、子を 1 本出してカウンタ（`%TEMP%\codex-subagent-cap\a-<agent_id>`）が増えるかを確かめる。
   確かめるまで、その repo では Codex で SDD を使わない。**MASTER「未解決事項」**（継続セッションが読む）と ADR と停止の報告に「Codex の ④ の確認: 未」と書き、確かめたらオーナーの答えで閉じる

あわせて APPLY_RELEASE の次の文を直す:
- §2 冒頭「対象は当て札の『当てる先』に出るファイルだけ」に「と §2.4 の一覧のパス」を足す
- §3 の 3「入口だけの変更なので変わらないはず」に、§2.4 の配布物の変更（verify.sh は読まない）を足す
- 中断・再開: 足したパスは `rm`（新しく作った MASTER_archive と同じ）、置き換えたパスは `restore`。戻し方: `git -C <code> checkout <当てる前の commit> -- <置き換えたパス>`、足したパスは `git rm`

### 2.4 scripts/README と、配布物を書いているほかの文書

- scripts/README「ハーネスの SDD 適用条件」の Codex の ④: 「repo ごと。`.codex/hooks.json` があり、その repo の直下で起動し、`/hooks` で Trusted で、発火の確認でカウンタが増えた repo だけ成立。codex-cli 0.162.1 では未観測（:204）」に直す。PROCESS §9 が SDD の適用可否の正をこの表に置いているので、§2.3 の 6 はここを指す
- scripts/README「ターン上限 hook（マシンごとに 1 回・Claude Code）」の見出しから「・Claude Code」を外し、同じ節に OpenCode の plugin を `~/.config/opencode/plugin/` へ写す手順を足す（Claude Code の hook と同じ形。`.codex/hooks/README.md` が指す節）
- scripts/README の new-project の節の「生成されるもの」と「OpenCode の格ごとの agent」の「`new-project.ps1` がコード repo へ写す」は、一覧（`scripts/harness-files.txt`）を指す 1 行にする
- `.codex/hooks/README.md` の表: Codex の置き場は「repo ごと（一覧に載せ、`new-project.ps1` と APPLY_RELEASE §2.4 が置く。repo の直下から起動する。信頼は repo ごとに `/hooks`）」、OpenCode は「PC 全体に 1 回（`~/.config/opencode/plugin/`。原本は template の `.opencode/plugin/subagent-turn-cap.js`）」
- START_HERE のコード repo の木（:101-105）・POINTER_CLAUDE の手で置く手順（:43-45）・ARCHITECTURE §5 の木（:53-59）は、一覧を指す 1 行にする。START_HERE:93 の「observe-only」を消す。MIGRATE_v4 S3 の 4（:217-219）に「v4.4.1 以降は一覧（`scripts/harness-files.txt`。Codex の hook を含む）」を足す
- 一覧への言及は文字だけにし、相対リンクにしない（refs.test が T1 の取り込みまで赤にするのを避ける）

### 2.5 v4.4 の既知の課題 6 件（CHANGELOG `## v4.4` の「既知の課題」）

1. **問いの止まりの引き継ぎ**:
   - pointer の「問いの止まり」の「一言に問いを書く」を「一言を `問い: ` で始めて書く。答えが来たら、その場で `Asked:` を足し、`_RUNS.md` だけをパスで指定して commit する」にする
   - pointer の継続セッションの読む順（「MASTER の『現在地』と『未解決事項』のみ」）に、「`plans/_RUNS.md` で、自分の phase の plan を `plan` 欄に持つ最後の Run 行の一言が `問い: ` で始まり、その後に同じ問いの `Asked:` が無ければ、その問いが未決。最初に聞き直す（`_RUNS.md` が無ければ何もしない）」を足す
   - PROCESS §11.5 の `Asked:` の行の置き場の欄を「同上（答えを受けたその場で。spec・plan の作成中の質問も）」にする
   - reason の分類で判定しない（PROCESS §11.5 は `gate` などを `S1`〜`S6` より先に書くので、問いでも reason が `gate` になる）。並列の phase は同じ `_RUNS.md` を共有するので、自分の plan の行で読む
2. **並列の組の途中の区切りの止まり**: pointer の締めの 1 に「並列の組を閉じる前は整形しない（組を閉じてから。PROCESS §11.4 の検査 7）」を足す
3. **言い方のずれ**: PROCESS の次の 3 か所を、§6.6 の「それより前の止まりで出す」にそろえる:
   - §11.1 の表の事後の行「形にしてから、次の節目で見せる」→「形にしてから、次の止まりで見せる（遅くとも節目）」
   - §11.5 の行名「質問と、節目で見せた Ruling・事後確認の結果」→「質問と、止まりで見せた Ruling・事後確認の結果」
   - §6.6 の「事後確認はこの phase の終わりで見せる」→「この phase の終わりまでに見せる」
4. **STD-I の「節目」**: DECISIONS STD-I に「（ここでの節目はゲート。v4.4 以降、単独の「節目」は PROCESS §6.6 の節目の phase の終わり）」を足す
5. **spec の古い文**: `docs/superpowers/specs/2026-10-13-run-length-design.md` §2.2〜§2.4 の 6 か所（:249 の「gate をまたぐ」と「事後確認はこの phase の終わりで見せる」、:252 と :269 の「前の止まりからの」、:279 の「締めの commit」、:281 の「節目で見せた」）を、PROCESS §6.6・§11.5 の文に合わせる
6. **括弧の重なり**: pointer の finishing の行「選ばずに止まって聞く（問いの止まり））」を「選ばずに止まって聞く。問いの止まり）」に

### 2.6 CHANGELOG `## 未リリース` と当て札

- 箇条: 配布物の一覧（2.1〜2.4）と既知の課題の直し（2.5）。v4.4 の「PC ごとの作業」の Codex の行（各 repo の写しを差し替え）は、v4.4.1 では APPLY_RELEASE §2.4 が行う、と v4.4.1 の節で言い直す（リリース済みの v4.4 の節は書き換えない）
- 当て札（確かめる行は v4.4 のそのファイルに 0 件、v4.4.1 に 1 件以上。design-review A が、2.5 の候補がどれも v4.4 に 0 件と確かめた）: 2.5 の 1・2・6 は `code:CLAUDE.md`、1 の §11.5 と 3 は `vault:PROCESS.md`、4 は `vault:DECISIONS.md` STD-I。
  **v4.4 の組（v4.4-1〜9・12）を採ったプロジェクトだけが採る**（v4.4 を当てたセッションの次のセッションで）
- 配布物は当て札にしない（APPLY_RELEASE §2.4 で一覧から写す。当て札の確かめる行の決まり〔前の版に 0 件〕は、版の間で変わらない配布物には合わない）

## 3. 受入（M）

- `node --test "scripts/test/*.test.mjs"` が緑（template の直下）
- 一覧と new-project（T1）:
  - 新しいテスト `scripts/test/harness.test.mjs`: 一覧の各パスが template にあり、空でない。一覧に `CLAUDE.md`・`AGENTS.md`・`.codex/hooks/README.md`・`.opencode/plugin/` が無い。`new-project.ps1` が `scripts/harness-files.txt` を読み、一覧のパスを個別に書いたコピーが残っていない
  - 一時フォルダでの実走は、既存の `layout.test.mjs` の `scaffold`（写しの ps1 を回すので一時フォルダの外に書かない）に寄せる: 作られたコード repo に一覧のファイルがすべてあり、template とバイトが同じ
  - 一覧のファイルが欠けた template の写しでは、`new-project.ps1` が止まり、vault とコード repo のフォルダが作られない（壊した写しで赤を確かめる。PROCESS §5.3）
- APPLY_RELEASE（T2、`scripts/test/apply.test.mjs`）: §2.4 が `scripts/harness-files.txt`・`show "<版>:<path>"`・`lf`・足す／置き換える／残す／止める・`git -C <code> add`・`/hooks`・MASTER「未解決事項」を含み、§2 冒頭・§3 の 3・中断・再開・戻し方が §2.4 のパスを指す
- README ほか（T3、`scripts/test/readme.test.mjs`）: ④ の行が repo ごと・直下で起動・0.162.1 で未観測、OpenCode の plugin が PC 全体、START_HERE・POINTER_CLAUDE・ARCHITECTURE が一覧を指し、START_HERE に「observe-only」が無い
- 既知の課題（T4、`scripts/test/known.test.mjs` と `scripts/test/pointer.test.mjs`）: 2.5 の各文が入り、古い文（「節目で見せた」「次の節目で見せる」「選ばずに止まって聞く（問いの止まり））」「一言に問いを書く」など）が無い
- drift.test（T5）: v4.4.1 の当て札の確かめる行が v4.4 に 0 件・作業ツリー（タグの後は v4.4.1）に 1 件以上。件数の線（テスト名・行数・確かめる行の数・ID の並び）を上げる
- 数値は PROCESS §7 にだけ置く（本書で新しい値は足さない）

## 4. phase と並列の計画（PROCESS §6.6・§11.4）

- **phase は 1 本**（v4.4.1）。**節目の phase**: 版のリリースと push（S1）。出口指標: 全検査が緑・最終レビューの残りが 0
- **task の切り方**（並列にできる形に。テストは task ごとに別のファイル）:

  | task | Files | Consumes | 並列 |
  |---|---|---|---|
  | T1 一覧と new-project | `scripts/harness-files.txt`・`scripts/new-project.ps1`・`scripts/test/harness.test.mjs`・`scripts/test/layout.test.mjs` | なし（一覧の形は本書 2.1 で凍結） | T2〜T4 と同時 |
  | T2 APPLY_RELEASE | `docs/APPLY_RELEASE.md`・`scripts/test/apply.test.mjs` | 2.1 の一覧のパス名（文字だけ） | T1・T3・T4 と同時 |
  | T3 README ほか | `scripts/README.md`・`.codex/hooks/README.md`・`START_HERE.md`・`POINTER_CLAUDE.md`・`ARCHITECTURE.md`・`docs/MIGRATE_v4.md`・`scripts/test/readme.test.mjs` | 同上 | T1・T2・T4 と同時 |
  | T4 既知の課題 | `scripts/pointer.template.md`・`PROCESS.md`・`DECISIONS.md`・`docs/superpowers/specs/2026-10-13-run-length-design.md`・`scripts/test/known.test.mjs`・`scripts/test/pointer.test.mjs` | なし | T1〜T3 と同時 |
  | T5 CHANGELOG と当て札 | `CHANGELOG.md`・`scripts/test/drift.test.mjs` | T4 の確かめる行 | T1〜T4 の後 |

  条件 1〜4（PROCESS §11.4）: Files が重ならない・互いの Produces を Consumes しない（T2・T3 は一覧のパス名の文字だけを使い、それは本書で凍結。相対リンクにしない）・Shared なし（テストは別ファイル。実走は一時フォルダ）・どれも L1。
  既存のテストのうち、T2 は `layout.test` の「追記の文書（…）を 3 回」と `drift.test` の APPLY_RELEASE の語を消さない（Files の外のテストを赤にしない）。Claude Code は段 ⑤ が成立しているので T1〜T4 を同時に回す
- 段 1（plan）: plan レビューの子と dry-run。段 4（Eval）: task reviewer は並列に、最終レビューと design-review も同時に（dispatching-parallel-agents）
- **独立の期待値**: なし（業務の値を持つ task が無い。`**Oracle:** なし`）

## 5. リスク

- Codex を repo の直下以外（サブフォルダ・`~/.codex/worktrees/` の作業ツリー）から起動すると、hook のパスが解けず上限が効かない（赤にならない）→ 起動は repo の直下（POINTER_CLAUDE の 5「そのコード repo の直下でエージェントを起動する」）。④ の確かめを起動するフォルダで行い（§2.3 の 6）、scripts/README の ④ に条件として書く（§2.4）。hooks.json の起動の仕方は変えない（決めたこと 6）
- Codex は 0.162.1 で ④ が未観測（§1.2）。確かめるまで、どの repo でも Codex で SDD を使わない（scripts/README:204 の規則どおり）。gantt は今の hook が observe-only で、v4.4.1 を当てて確かめるまで上限が掛からない
- gantt の repo にある一覧の外の OpenCode の plugin（86d91ac）は、PC 全体の plugin と同じフォルダに書くので、両方が読まれると親の `s-<id>` を 2 回ずつ増やす（コードで決まる。両方が読まれるかは未観測）。observe-only で止めないので害は小さい。確かめは、同じ ID に `s-` と `c-` の両方があるか。本書では触らない（§6）

## 6. 範囲外

- 各プロジェクトに v4.4 と v4.4.1 を当てる作業（それぞれのセッションで APPLY_RELEASE）
- Codex 0.162.1 での ①〜④ の固定課題（scripts/README「ベンダー更新への追従」。オーナーが Codex の対話画面で回す）
- PROCESS §7 のセッション合計の値（実例 1 件。週次の集約で数え続ける）
- drift の変更（ハーネスの配布物を表に出すこと）
- project_template 自身の `AGENTS.md`
- gantt の一覧の外の写し（`.opencode/plugin/subagent-turn-cap.js`・`.codex/hooks/README.md`）を消すか（§5）
- Codex・OpenCode の段 ⑤ の観測

## 決めたこと（Ruling。spec の承認で見せる）

1. `Ruling: 問いの止まりの引き継ぎは、Run 行の一言を「問い: 」で始め、継続セッションが自分の plan の最後の Run 行を読む形にする。MASTER §6 には書かない — 問いの止まりは締めの 1〜4 を行わない（v4.4）ので MASTER を書かずに済む。reason の分類では判定しない（gate などが先に来る）— cost if wrong: MASTER §6 に書く形へ移す数行`
2. `Ruling: new-project.ps1 は Pre-checks で一覧の欠けを確かめて止める（今は写す所で WARNING）— 一覧は契約で、書いた後に止めると作りかけが残る — cost if wrong: WARNING に戻す数行`
3. `Ruling: 配布物が同じかは APPLY_RELEASE §2 の lf（BOM と CR を落とす）を通して比べる — repo ごとの改行の設定と、PowerShell 5.1 が付ける BOM に左右されない。drift の normalize と同じ — cost if wrong: 比べ方を変える数行`
4. `Ruling: .codex/hooks/README.md と vault-search の agent は一覧に載せない — 前者は template の説明、後者は PC 全体に 1 回 — cost if wrong: 一覧に 1 行`
5. `Ruling: テストは task ごとに新しいファイルに分け、一時フォルダの実走は既存の layout.test の scaffold に寄せる — v4.4 で共有のテストファイルが並列を潰した。実走を 2 重にしない — cost if wrong: テストのファイルが 1 本増える`
6. `Ruling: Codex の hooks.json の起動の仕方（./ の相対パス）は変えず、起動を repo の直下に限ることを ④ の条件にする — 起動の仕方を変えると hook への入力の渡り方を試し直す必要があり、0.162.1 で未観測の上にさらに未観測を重ねる。直下からの起動は既に POINTER_CLAUDE の規則 — cost if wrong: サブフォルダから起動したセッションで上限が効かない（④ の確かめで見つかる）`
7. `Ruling: プロジェクトが差を足した配布物（ERP の verify.md）は、template がその版で変えていなければ残す。変えていれば止めて報告する — MIGRATE_v4 S3 の 4 が verify の差を認めている。APPLY_RELEASE §2.1 の三方向の考え方と同じ — cost if wrong: プロジェクトの差が古い template の上に残る（template が変えた版で止まって分かる）`
