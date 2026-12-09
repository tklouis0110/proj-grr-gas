---
title: ARCHITECTURE_WEB
owner: Takeru
created: 2026-06-25
updated: 2026-06-25
status: template
template_version: v1.1
---

# ARCHITECTURE_WEB — 本番（パターンB）の技術構成

スタイリッシュな本番版。**フロント（Next.js / v0生成）+ バックエンド（API）** に分離し、コアは [ARCHITECTURE.md](./ARCHITECTURE.md) のコアを再利用する。比較は [COMPARISON.md](./COMPARISON.md)。

## 1. 技術スタック

| 層 | 採用 | 補足 |
|----|------|------|
| フロント | Next.js（App Router）+ React + TypeScript | v0.dev で初期UI生成 |
| スタイリング | Tailwind CSS + shadcn/ui | [DESIGN_TOKENS.md](./DESIGN_TOKENS.md) 準拠 |
| バックエンド | [例: FastAPI（Python）] | REST/JSON、`uvicorn` |
| コア | [core 群] | UI 非依存・PoCと共有 |

## 2. システム構成図

```
[Next.js フロント] ⇄ HTTP/JSON ⇄ [API バックエンド] → import → [コア(UI非依存)] → [外部依存]
```

## 3. ディレクトリ構成（モノレポ）

```
[app]/
├── core/        # UI非依存コア（PoCと共有）
├── backend/     # API（ルータ/スキーマ）
├── frontend/    # Next.js（v0生成UIを統合）
│   ├── app/ components/ lib/api.ts
│   └── tailwind.config.ts
├── data/ または assets/
└── .env / .env.example
```

## 4. API エンドポイント設計

| メソッド | パス | 役割 |
|---------|------|------|
| GET | `/api/health` | 稼働/接続確認 |
| [...] | [...] | [...] |

進捗の逐次表示が要る処理は SSE（`text/event-stream`）等を検討。

## 5. 画面構成

[主要画面を列挙。PoC の操作を踏襲]

## 6. デザイン要件

配色・書体の正は [DESIGN_TOKENS.md](./DESIGN_TOKENS.md)。背景 #FAF9F5 / 深緑 #1B4D3E / アクセント #29BA74、Noto Sans JP、アイブロウ見出し（英字大文字＋字間広め）。ダークモードは既定にしない。

## 7. 横断的な考慮（Web特有）

- CORS、環境変数（フロントは公開可変数のみ）、モデル/重い初期化は起動時1回、エラーはHTTPステータス+message。

## 8. コアの共有契約（重要）

`core/` は UI フレームワークを import しない。返り値は素のデータ型。設定は引数/環境変数で注入。
