---
title: START_HERE
owner: Takeru
created: 2026-06-25
updated: 2026-09-23
status: template
template_version: v3.0
---

# START_HERE — プロジェクトテンプレートの使い方

新しいソフトウェア開発を始めるときの**出発点**。`embedding-mockup` プロジェクトで確立した、(1) ドキュメント体系、(2) ドメイン非依存方針、(3) PoC→本番の2パターン開発、(4) Meltec コーポレートデザイン基準、(5) v0 活用手順、を再利用できる形にまとめている。

## 0. 思想（このテンプレートが守ること）

- **ドキュメント・ファースト**: コードの前に「何を・なぜ・どう」を文書化する。AI（Claude Code / v0）はこの文書群を読んで実装する。
- **指示書とコードの分離（型A）**: 指示書は vault、コードは vault の外の別 repo。判断 litmus は「ビルド物が出るか」（DECISIONS STD-F）。
- **ドメイン非依存**: 特定事業の語をコードにハードコードしない。データと設定で差し替える。
- **PoC→本番**: まず最小UI（PoC）でロジック検証 → コアを凍結 → スタイリッシュな本番UI（v0）に展開。
- **コーポレート統一**: 配色・書体は [DESIGN_TOKENS.md](./DESIGN_TOKENS.md)（Meltec基準）に従う。
- **書式区分を混ぜない。** 1文書は「書き直す / 追記 / 派生物 / 固定」のいずれか1つ（定義は MASTER §2）。

## 1. 最初にやること

**スクリプト一発。** Windows も Mac も Node で同じに打つ（pwsh は要らない）。どちらかのモードで作る（できる中身は同じ）。

- **モード 1（隣に作る）**: `project_template` の直下で

  ```bash
  node scripts/new-project.mjs proj-A
  ```

  コード repo は project_template の隣（`../proj-A/`）にできる。
- **モード 2（Use this template）**: GitHub で project_template の「Use this template」から、プロジェクト名で新しいリポジトリを作る（Private）。
  GitHub か GitHubDev の直下に clone し（vault の中には置かない。vault の隣でなくてよい）、そのリポジトリの直下で

  ```bash
  node scripts/new-project.mjs --here
  ```

  プロジェクト名はフォルダ名。このリポジトリそのものがコード repo になり、テンプレートの文書は vault へ写されて、リポジトリからは消える（コミットまでスクリプトが行う）。
  **AI に頼むとき**（「START_HERE の手順で準備して」）: AI はこの節を読んで上のコマンドを打つ。頼むのは Claude Code で行う。Codex・OpenCode で頼むときは vault を足して起動する
  （Codex の `--sandbox workspace-write` は、足していないフォルダへの書き込みを止める。例: `codex --sandbox workspace-write --add-dir <vault の場所>`）。

これで次が自動生成される。

- `<vault>/projects/proj-A/` — 指示書（この文書群のコピー）＝**正本**。spec・plan を置く `specs/`・`plans/` も作る（vault のコミットまでスクリプトが行う。push は人）
- コード repo（`src/.gitkeep`・`.gitignore`・`.gitattributes`・`scripts/verify.*`・配布物の一覧 `scripts/harness-files.txt` のファイル・
  pointer `CLAUDE.md` ＋ `AGENTS.md`。**両方置く**——同じ本文で、
  各ハーネスは自分の入口しか自動で読まない）

`<vault>` はスクリプトが探して終わりに出す vault の場所。探し方と止まる条件は [scripts/README.md](./scripts/README.md)「new-project.mjs」。

実行後:

1. vault 側の `[ ... ]` プレースホルダを埋める。
2. frontmatter を `status: template` → `draft` に。`template_version` を確認。
3. まず下の「中核4文書」から埋める。残りは必要に応じて育てる。

手動で作る場合は [README.md](./README.md) を参照。

## 2. まず中核4文書から埋める

最初から全部を完璧に揃える必要はない。この4つから：

- **MASTER.md** — プロジェクトの地図（全文書への索引、現在地、未解決事項）
- **PROJECT.md** — 何を・なぜ作るか
- **ARCHITECTURE.md** — 技術的な制約
- **PATTERNS.md** — コードの書き方

これだけで AI は基本的な実装ができる。ただし GLOSSARY の主要語は G0 の必達（PROCESS §6.4）なので、4 文書と並べて埋める。残り（PROCESS / CLAUDE / DECISIONS / COMPARISON / DESIGN_TOKENS / *_WEB）は必要に応じて。**作業の回し方（委譲・後退・ゲート・受入判定）は PROCESS.md。** 途中の新機能・変更・段階移行・統合の設計も、最初と同じ 7 つの要素に分けて置き場に埋める（PROCESS §6.7）。

## 3. 生成される構成

```
C:\Dev\GitHub\
├── project_template\        # 雛形の正（この repo）
│   ├── START_HERE.md        # このファイル
│   ├── MASTER.md            # プロジェクトの地図
│   ├── PROJECT.md           # 何を・なぜ
│   ├── ARCHITECTURE.md      # 技術構成（PoC/標準）— §11 不可逆層
│   ├── PATTERNS.md          # コードの書き方
│   ├── PROCESS.md           # 作業の回し方（委譲・後退・ゲート・受入判定）
│   ├── CLAUDE.md            # 振る舞いと判定（要素 5。PROCESS §6.7）
│   ├── DECISIONS.md         # 設計判断（ADR）+ ゲート判定 G-* — 標準ADR同梱
│   ├── LEARNINGS.md         # 学びログ（append-only）
│   ├── GLOSSARY.md          # 用語集
│   ├── tasks\               # 実測台帳 _LEDGER（spec・plan は vault の specs\・plans\）
│   ├── COMPARISON.md        # 2パターン比較（PoC↔本番）
│   ├── DESIGN_TOKENS.md     # ★Meltec配色・書体基準（locked）
│   ├── ARCHITECTURE_WEB.md  # 本番(v0+API)構成
│   ├── PATTERNS_WEB.md      # 本番規約 + v0手順
│   ├── POINTER_CLAUDE.md    # pointer 雛形の説明（複製されない）
│   ├── README.md            # 雛形の使い方（複製されない）
│   ├── CHANGELOG.md         # 版履歴（複製されない）
│   ├── START_HERE.md        # 本ファイル（複製されない）
│   ├── VERSION              # 現行版の単一ソース
│   ├── .gitignore           # テンプレ repo 用（配布用は scripts\gitignore.template）
│   ├── .claude\agents\      # verify（配布）／vault-search（ユーザースコープ用の原本）
│   ├── .claude\hooks\       # subagent-turn-cap.sh（ユーザースコープ用の原本）
│   ├── .claude\skills\      # design-review（雛形の設計レビュー用。配布しない）
│   ├── .codex\agents\       # verify.toml（Codex 版・配布）／vault-search.toml（原本）
│   ├── .codex\hooks\        # Codex 用ターン上限 hook（配布。repo ごと）
│   ├── .opencode\agent\     # OpenCode の格ごとの SDD agent（配布）
│   ├── archive\             # 過去版の再現に要る repo 外の物の写し（複製されない・読み込ませない）
│   ├── docs\                # 雛形自身の引き継ぎ・レビュー記録（複製されない）
│   └── scripts\             # new-project.mjs／pointer.*／*.template
├── vault\projects\proj-A\   # ← 指示書の正本（上の *.md と tasks\ がコピーされ、specs\・plans\ ができる）
└── proj-A\                  # ← コードのみ repo
    ├── CLAUDE.md            # ARCHITECT pointer（Claude Code 自動読み）
    ├── AGENTS.md            # CLAUDE.md と同じ pointer（Codex/OpenCode 自動読み）
    ├── .gitignore           # scripts\gitignore.template のコピー
    ├── .gitattributes       # *.sh は LF・*.ps1 は CRLF（Windows の clone で verify.sh が壊れないため）
    ├── （配布物の一覧 scripts/harness-files.txt のファイル）
    ├── scripts\verify.sh / verify.ps1   # 受入判定の実体（VERIFIER）。既定入口は verify.sh
    └── src\
```

## 4. 読む順番（AI への指示用）

pointer `CLAUDE.md`（雛形: `scripts/pointer.template.md`）にセッション種別ごとの読む順と矛盾時の優先が書かれている。
ここには写さない。迷ったら MASTER の「未解決事項」に記録してオーナーに確認。

## 5. 開発の流れ（2パターン）

```
[PoC]  最小UI（例: Streamlit）でロジック検証 → コア凍結
   │   ※ コアは UI 非依存に保つ（DECISIONS STD-B）
   │   ※ テストと委譲の扱いは DECISIONS STD-E に従う
   ▼
[本番] 同じコアを API 化（例: FastAPI）＋ v0 でフロント生成（Next.js/React）
       → テスト整備 → 実装委譲を開く → DESIGN_TOKENS の配色・書体で仕上げ
```

詳細は [COMPARISON.md](./COMPARISON.md) と [PATTERNS_WEB.md](./PATTERNS_WEB.md)（v0手順）を参照。

## 6. セッションの回し方

pointer `CLAUDE.md` の「セッション運用」「締めの手順」が正。
閾値（やり直し回数・コンテキスト率）は PROCESS §7。

## 7. このテンプレートに含まれる「確定資産」

- **DESIGN_TOKENS.md**（`status: locked`）— Meltec の配色（深緑 `#1B4D3E` ／ 背景 `#FAF9F5` ほか）と書体規約。プロジェクトをまたいで再利用。
- **DECISIONS.md の標準ADR（STD-A〜K。STD-J は退役）** — 毎回引き継ぐ判断を雛形として同梱。
- **`.claude/agents/`** — vault 探索と検証の委譲先（PROCESS §2）。検証の実体は `scripts/verify.sh`（PROCESS §9.2）。
- **工程は superpowers**（DECISIONS STD-K）— 版は `scripts/README.md`「背骨の版（アダプタ）」、導入は同じ README の「背骨の写し」。
