---
title: POINTER_CLAUDE (code-repo 用の道しるべの説明)
owner: Takeru
created: 2026-07-20
updated: 2026-09-23
status: template
template_version: v4.0
---

# これは何か

**型A（DECISIONS STD-F）の橋渡しファイルの説明。** これ自体は指示書ではなく、
「指示書は vault 側にある。そこへ読みに行け」と AI に教える *道しるべ* についての解説。

**本文の実体は [`scripts/pointer.template.md`](./scripts/pointer.template.md) の 1 つだけ。** 編集するときはそちらを直すこと。

| 生成物 | 雛形 | 読むツール | 中身 |
|---|---|---|---|
| `CLAUDE.md` | `scripts/pointer.template.md` | Claude Code（自動） | ARCHITECT pointer |
| `AGENTS.md` | 同上（同じ本文） | Codex / OpenCode ほか（自動） | 同上 |

**各ハーネスは自分の入口しか自動で読まない。** Claude Code は `CLAUDE.md`、Codex/OpenCode は `AGENTS.md`。
人が起動するセッションは常に controller（= ARCHITECT）で、implementer と reviewer は委譲で立つ子だけなので、
**両方に同じ本文を置き、役割の判定はしない**（PROCESS §9.1）。

**同じプロジェクトを同時に触るのは並列の phase だけ**（約束は PROCESS §9.3。ほかで触ると LEARNINGS と MASTER「現在地」が衝突する）。

## 通常は `scripts/new-project.mjs` が自動生成する

新規プロジェクトは `node scripts/new-project.mjs <name>`（Use this template で作ったリポジトリなら、その直下で `--here`）を実行すれば、コード repo に
プロジェクト名入りの `CLAUDE.md` と `AGENTS.md`（pointer）が自動で置かれる。
**手でコピーする必要はない。**

## 手動で置く場合

1. `project_template` のルート `*.md`（`POINTER_CLAUDE.md`・`README.md`・`CHANGELOG.md`・`START_HERE.md` を除く）と
   **`tasks/` フォルダ**（`_LEDGER`）を `vault/projects/<プロジェクト名>/` に**コピー**（＝指示書の正本）。
   frontmatter の `template_version` を `VERSION` の値にする。同じ場所に `specs/`・`plans/`・`plans/_archive/` を作る。
2. **コード用の別 repo**（例 `C:\Dev\GitHub\<プロジェクト名>\`、vault の外）を作る。
   フォルダ名は vault 側と**同じ名前**にする。
3. `scripts/pointer.template.md` の `__PROJECT_NAME__` を実際のプロジェクト名に置換して、
   コード repo の直下に **`CLAUDE.md`** と **`AGENTS.md`** の両方として保存する（同じ本文）。
4. `scripts/gitignore.template` を `.gitignore` として、`scripts/gitattributes.template` を `.gitattributes` として、`scripts/verify.sh.template`・`verify.ps1.template` を `scripts/verify.sh`・`verify.ps1` として、
   配布物の一覧 `scripts/harness-files.txt` の各ファイルを同じ相対パスに、コード repo にコピーする。空の `src/.gitkeep` も置く。
5. **そのコード repo の直下**でエージェントを起動する（どちらか一方）。起動コマンドと親フォルダ起動の禁止は
   [scripts/README.md](./scripts/README.md)「実行後にやること」。

## 名前の混同に注意

同じ `CLAUDE.md` という名前のファイルが2つある。

| 置き場所 | 中身 | 役割 |
|---|---|---|
| コード repo 直下 `CLAUDE.md` | pointer | vault への道しるべ。Claude Code が起動時に自動で読む |
| コード repo 直下 `AGENTS.md` | 同じ pointer | Codex/OpenCode が起動時に自動で読む |
| `vault/projects/<プロジェクト名>/CLAUDE.md` | 実装仕様 | 振る舞いと判定（要素 5）の正本（PROCESS §6.7）。読む順の最後 |

pointer は Claude Code の system prompt 側（prefix）に載るため、**小さく安定させる**。
仕様をここにインライン化しないこと。肥大した pointer は毎セッションのコストになる。

## pointer に何を書くか / 書かないか

**書く**（小さく、変わらないもの）

- vault の場所と探索順
- 起動位置の制約
- セッション種別ごとの読む順
- 工程の入口（superpowers のスキル名、spec・plan の置き場、ledger の回収、superpowers の止まりへの前もっての答え〔PROCESS §11.3。backbone の印の間で、正本はアダプタ〕、背骨の確かめ（check-backbone））
- セッション運用（区切りの検知と提案）
- 委譲先のサブエージェント名
- 触ってはいけない領域
- プロジェクト固有の道しるべ（末尾の `local` の欄だけ。vault の固有の節を指す数行で、規約の本文は書かない。template の新しい版で置き換えるときも残す）

**書かない**（大きい、変わる）

- 仕様の中身 → `vault/projects/<プロジェクト名>/CLAUDE.md`
- コード規約の詳細 → `PATTERNS.md`
- 設計判断の理由 → `DECISIONS.md`
- 現在の作業状態 → `MASTER.md` §4
- superpowers のスキル本文（工程の手順はスキルが持つ）
