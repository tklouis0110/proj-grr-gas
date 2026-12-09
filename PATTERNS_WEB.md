---
title: PATTERNS_WEB
owner: Takeru
created: 2026-06-25
updated: 2026-06-25
status: template
template_version: v1.1
---

# PATTERNS_WEB — 本番（React/API）のコード規約 + v0手順

フロント（Next.js/React）+ バックエンド（API）+ 共有コアの書き方。配色・書体は [DESIGN_TOKENS.md](./DESIGN_TOKENS.md)。

## 1. 全体方針

- コアは凍結契約（[ARCHITECTURE_WEB.md](./ARCHITECTURE_WEB.md) §8）。コアに UI/フレームワークを import しない。
- 埋め込み・DB等のロジックは**すべてバックエンド**。フロントは表示とAPI呼び出しに徹する。
- v0 生成コードは「叩き台」。規約とデザイントークンに合わせて整える。

## 2. v0 の使い方（手順）

1. 方向性: 「開発者ツール / データダッシュボード」系。参照: Linear / Vercel dashboard / shadcn dashboard。
2. **画面ごと**に依頼。プロンプトに必ず含める:
   - 配色（[DESIGN_TOKENS.md](./DESIGN_TOKENS.md) §6 のプロンプト断片をそのまま貼る）
   - Noto Sans JP、使用コンポーネント（Card/Table/Accordion/Progress/Button/Badge）、実データ構造
3. 取り込み:
   - 推奨: `npx shadcn@latest add "https://v0.dev/chat/b/xxxx"`（`frontend/` ルートで実行）
   - 代替: TSX を `frontend/components/` に手動コピー
4. 整える（必須3点）: 重複 `components/ui/*` を排除し既存を使い回す／HEX直書きをトークンに置換／ダミーデータを `lib/api.ts` 経由の実データに差し替え。
5. 検収: 未知依存・CDN直貼りが無いか、配色（深緑/オフホワイト）・書体・レイアウトが規約通りか。

## 3. フロントエンド（Next.js / TS）

- API 呼び出しは `lib/api.ts` に集約（コンポーネントから直接 fetch しない）。
- 型は `lib/types.ts`、API スキーマと一致させる。
- ローディング/エラー/空 の3状態を必ず描く。

## 4. スタイリング（Tailwind + shadcn/ui）

- 配色は theme トークンで一元管理（[DESIGN_TOKENS.md](./DESIGN_TOKENS.md) §4 を `tailwind.config.ts` に登録）。生 HEX 直書き禁止。
- ダークモードは既定にしない。フォント Noto Sans JP（＋英字 Inter）。
- アイブロウ見出しは英字大文字＋`tracking-wider`・muted、その下に日本語見出しを深緑で。

## 5. バックエンド（API）

- リクエスト/レスポンスはスキーマで定義（dict を素で返さない）。
- 重い初期化（モデル等）は起動時1回。エラーは HTTP ステータス+message、トレースバック非露出。
- DB アクセスはコア経由のみ。ルータに生 SQL を書かない。CORS はフロントのオリジンのみ許可。

## 6. アンチパターン

- フロントから直接 DB/外部依存を触る（必ず API 経由）。
- コアに UI/フレームワークを import。
- v0 生成コードを無検証で使う。配色 HEX 直書き。トレースバック露出。
