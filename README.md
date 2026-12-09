# project_template

ソフト開発雛形の**正**（SYSTEM_SPEC §3）。新規プロジェクトの指示書はここから複製する。

- **使い方は [START_HERE.md](./START_HERE.md) を読む。**
- 中核4文書: `MASTER` / `PROJECT` / `ARCHITECTURE` / `PATTERNS`（＋作業の回し方 `PROCESS.md`・実装仕様 `CLAUDE.md`）。
- 本番(Web)用: `ARCHITECTURE_WEB` / `PATTERNS_WEB`、配色・書体は `DESIGN_TOKENS`。
- `PROCESS.md` — 作業の回し方（委譲・後退・ゲート・受入判定・ツール運用）。支柱8本目。
- `tasks/_LEDGER.md` — task の実測台帳（追記のみ）。spec・plan の正本は vault の `specs/`・`plans/`（PROCESS §2.2）。
- `LEARNINGS.md` — 複製先で随時追記する学びログ（append-only）。
- `POINTER_CLAUDE.md` — 型A用。コード repo に置く pointer の**説明**（実装仕様の `CLAUDE.md` とは別物）。
- `.claude/agents/` — サブエージェント定義（PROCESS §2）。検証の実体は `scripts/verify.sh`（PROCESS §9.2）。
- `.opencode/agent/` — OpenCode の格ごとの SDD agent（配布。コード repo に配る物は `scripts/harness-files.txt` の一覧。値は ROLE_BINDING）。
- `.claude/hooks/subagent-turn-cap.sh` — サブエージェントのターン上限（ユーザースコープに 1 回入れる。`scripts/README.md`）。
- `docs/` — 雛形自身の引き継ぎ・設計レビュー記録（複製されない）。
- `archive/` — 過去版（v3.0.3・v3.0.4）の再現に要る repo 外の物の写し。複製されない（[archive/README.md](./archive/README.md)）。
- `scripts/new-project.mjs` — 新規プロジェクトを一発展開するスクリプト（Node。2 つのモード: 隣に作る／Use this template で作ったリポジトリをその場で準備する）。

`POINTER_CLAUDE.md`・`README.md`・`CHANGELOG.md`・`START_HERE.md`・`docs/`・`archive/` は雛形の管理用なので、複製時にコピーされない。

## 新規プロジェクトの作り方（スクリプト一発。Windows・Mac とも Node で同じ）

どちらかのモードで作る（できる中身は同じ）。

- **モード 1（隣に作る）**: この repo のクローン（Win `C:\Dev\GitHub\project_template\` ／ Mac `~/Developer/GitHub/project_template/`）の直下で
  `node scripts/new-project.mjs proj-A`。コード repo は project_template の隣にできる。
- **モード 2（Use this template）**: GitHub で project_template の「Use this template」からプロジェクト名でリポジトリを作り（Private）、
  GitHub か GitHubDev の直下に clone して、その直下で `node scripts/new-project.mjs --here`（AI に頼むときは Claude Code に「START_HERE の手順で準備して」）。
  vault の隣でなくてよい。

生成されるもの:

- `<vault>/projects/proj-A/` — 指示書コピー（正本）。spec・plan を置く `specs/`・`plans/` も作る（vault のコミットまでスクリプトが行う。push は人）
- コード repo — `src/.gitkeep` ／ `.gitignore` ／ `.gitattributes` ／ `scripts/verify.*` ／ 配布物の一覧 `scripts/harness-files.txt` のファイル ／
  pointer `CLAUDE.md` ＋ `AGENTS.md`（**両方置く**。同じ本文で、各ハーネスは自分の入口しか自動で読まない）

`<vault>` はスクリプトが探して終わりに出す vault の場所（探し方・止まる条件は [scripts/README.md](./scripts/README.md)「new-project.mjs」）。
実行後は vault 側の `[ ... ]` を埋め、`status: template → draft` にする。

## 手動で作る場合（型A）

手順は [POINTER_CLAUDE.md](./POINTER_CLAUDE.md)「手動で置く場合」が正本（スクリプトと同じ配布物を作る）。

## 起動位置（重要）

**エージェントは必ずコード repo の直下で起動する。** 親フォルダから起動すると入口の
`CLAUDE.md`・`AGENTS.md` が読まれず、`HUMAN/`・`_archive/`・他プロジェクトが Grep/Glob のスコープに入る。
**1プロジェクト＝1セッション＝どちらか一方のツール**（同時に触るのは並列の phase だけ。PROCESS §9.3）。
起動コマンド（Windows / Mac）は [scripts/README.md](./scripts/README.md)「実行後にやること」が正。

## 版管理

- **`VERSION`** が現行版の単一ソース、**`CHANGELOG.md`** が履歴、git タグが確定点。
- 複製時は `new-project.mjs` が `VERSION` の値を各文書の frontmatter
  `template_version:` に刻印する（文書内の静的な値が古くても実害なし）。
- 改善は当 repo に backport して版を上げる（手順は CHANGELOG.md 末尾）。
  既存プロジェクトは原則そのまま（遅延リトロフィット）。

## 工程（superpowers）

工程（spec → plan → subagent-driven-development → finishing）は superpowers のスキルが持つ。
版の固定は [scripts/README.md](./scripts/README.md)「背骨の版（アダプタ）」、マシンへの導入は同じ README の「背骨の写し」、template が plan に足す規約は PROCESS §2.2。
