---
title: ARCHITECTURE
owner: Takeru
created: 2026-06-25
updated: 2026-09-23
status: template
template_version: v3.0
---

# ARCHITECTURE — 技術的な制約

本書は要素 3・4・6・7 の正本（置き場は PROCESS §6.7 の表）。要素 5（振る舞いと判定）は [CLAUDE.md](./CLAUDE.md)。優先は pointer。
（2パターン採用時、本書は標準/PoC構成。本番は [ARCHITECTURE_WEB.md](./ARCHITECTURE_WEB.md)）

## 1. 技術スタック

| 層 | 採用 | 補足 |
|----|------|------|
| 言語 | [...] | |
| UI | [...] | |
| 主要ライブラリ/サービス | [...] | |
| 設定 | `.env`（dotenv 等） | 扱いは [PATTERNS.md](./PATTERNS.md) §5 |

## 2. アーキテクチャ上の重要判断

1. [なぜこの構成か（要点）。詳細は DECISIONS.md の ADR へ]
2. コアの UI 非依存は DECISIONS STD-B（依存の向きは「モジュール構成と責務」）。
3. **指示書とコードを分離する**（指示書は vault、コードは別 repo。DECISIONS STD-F）。

## 3. データフロー

```
[入力 → 処理 → 出力 の流れを図示]
```

## 4. モジュール構成と責務

| モジュール | 責務 | 主なインターフェース | 検証手段 |
|------------|------|----------------------|----------|
| `[core_x]` | [...] | [...]（UI非依存） | [M / M+A / M+H] |
| `[ui]` | [...] | [...] | [M+H] |

依存方向: `ui` → `core`。コアは UI を import しない。

「検証手段」列には **PROCESS §5.2 の判定種別（M / M+A / M+H）** を書く。
`M` が入っている行だけが実装委譲の対象（PROCESS §2.3）。

## 5. ディレクトリ構成

**指示書はコード repo に置かない。** 正本は `vault/projects/[プロジェクト名]/`。

```
[project]/                 # vault の外・コードのみ repo（new-project.mjs が生成する形）
├── CLAUDE.md              # ARCHITECT pointer（Claude Code が自動で読む）
├── AGENTS.md              # CLAUDE.md と同じ pointer（Codex / OpenCode が自動で読む）
├── .gitignore             # .superpowers/（SDD の作業フォルダ）を含む
├── .gitattributes         # *.sh は LF・*.ps1 は CRLF（Windows の clone で verify.sh が壊れないため）
├── .claude/ .codex/ .opencode/  # 配布物の一覧 scripts/harness-files.txt のファイル
├── scripts/verify.sh      # 受入判定の実体（PROCESS §9.2）。verify.ps1 は人の対話実行用
├── core/ または src/      # UI非依存ロジック
├── [ui or app]
├── tests/                 # コア凍結後に整備
├── requirements.txt / package.json
├── .env / .env.example
└── data/ または assets/
```

## 6. データモデル

[エンティティの関係・結合キー。語の意味は GLOSSARY。該当しなければ削除]

## 7. デザイン制約

配色・書体の正は [DESIGN_TOKENS.md](./DESIGN_TOKENS.md)（値はここに写さない。MASTER §2 に足した文書があれば、その文書が勝つ。PROCESS §6.7）。

## 8. 非機能・運用上の制約

- コードでの守り方（秘密情報・エラーの出し方・パラメータ化クエリ）は [PATTERNS.md](./PATTERNS.md) §4・§5
- [このプロジェクトの性能・権限・監視・バックアップ・既存データの取込・リリース・実行環境の決定。その他: SSL / キャッシュ / 自動生成ディレクトリ 等]

## 9. 依存パッケージ

```
[主要依存]
```

## 10. 実装順序（推奨）

1. 依存インストール
2. コアを1つずつ実装・単体確認
3. UI 統合

## 11. 不可逆層（L2境界）

**定義**: 実装を捨てて作り直しても**消えないもの**。DB スキーマに限らない。
外部に出た瞬間、後退が「削除」でなく「移行」になる全て。

| 要素 | 種別 | 不可逆になった時点 | 変更時の手当て |
|------|------|-------------------|---------------|
| [例: `item_master.item_id`] | 識別子 | [初回投入日] | 前進/後退スクリプトのペア + 並存期間 |
| [例: 出力CSVの列順] | ファイル形式 | [初回配布日] | バージョン列を追加し旧形式を並存 |
| [例: `/api/v1/quote`] | 外部API | [公開日] | v2 を並置。v1 は廃止予告後に停止 |

**G1 でこの表を `fixed` にする。** 以降、行の追加には ADR を要する。

> **この表に載っているものに触れる task は、再生成できない。**
> 実装は捨てられるが、データと外部契約は捨てられない。
> 該当 task は `**Level:** L2`・`**Eval:** M+A` にし、前進・後退の手当て（PROCESS §4.3）を該当 task の本文に書く（PROCESS §5.4.1）。
