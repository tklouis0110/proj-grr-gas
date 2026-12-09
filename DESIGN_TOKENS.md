---
title: DESIGN_TOKENS
owner: Takeru
created: 2026-06-25
updated: 2026-06-25
status: locked
template_version: v1.1
---

# DESIGN_TOKENS — Meltec コーポレートデザイン基準

`Chart_design_standards.pptx`（Meltec Corporation のITインフラ戦略デッキ）から抽出した配色・タイポグラフィを、アプリ（特に v0 / パターンB）の正式なデザイントークンとして定義する。

**コンセプト**: 落ち着いた温かいオフホワイト背景に、コーポレートカラーの**深緑**を主役にしたクリーンで信頼感のある配色。アクセントに鮮やかな緑とアンバーを少量使う。

## 1. カラーパレット（デッキ実測値）

| トークン | HEX | 用途 |
|----------|-----|------|
| `--bg` | `#FAF9F5` | ページ背景（落ち着いた温かいオフホワイト＝スライド背景色） |
| `--bg-title` | `#F6FDFB` | 表紙・ヒーロー帯のごく淡い背景 |
| `--surface` | `#FFFFFF` | カード・パネル面 |
| `--surface-tint` | `#ECF6F0` | 淡い緑のサブ面（セクション帯・hover） |
| `--surface-soft` | `#E8F1EC` | さらに淡い緑面 |
| `--primary` | `#1B4D3E` | **コーポレート深緑**（主要見出し・ヘッダー・主ボタン） |
| `--primary-hover` | `#143A2E` | 深緑の濃い側（hover/押下） |
| `--ink` | `#1B2620` | 本文の最も濃い色（ほぼ黒い緑） |
| `--text` | `#37463F` | 本文テキスト（ダークグリーングレー） |
| `--text-muted` | `#5E6E66` | 補助テキスト・ラベル |
| `--text-subtle` | `#9AA8A0` | キャプション・無効状態 |
| `--accent` | `#29BA74` | 鮮やかな緑（CTA強調・ポジティブ・進捗） |
| `--accent-light` | `#5FCB97` | 明るい緑（バッジ・ハイライト） |
| `--accent-soft` | `#E4F5EC` | 緑アクセントの背面（選択行・タグ背景） |
| `--amber` | `#E2A33B` | アンバー（注意・第2アクセント・図の差し色） |
| `--border` | `#DCEAE3` | 罫線・カード境界 |

補助の中間緑（図表の系列色に使える）: `#2E8B6A` / `#1B7A52` / `#5C937C` / `#7FB5A0`。

### 図表（チャート）の系列色（推奨順）
1. `#1B4D3E`（深緑） 2. `#29BA74`（緑） 3. `#5FCB97`（明緑） 4. `#2E8B6A` 5. `#7FB5A0` 6. `#E2A33B`（アンバー＝差し色）

## 2. タイポグラフィ

| 役割 | 指定 |
|------|------|
| 日本語 | **Noto Sans JP**（`next/font/google`）。本文・見出し共通 |
| 欧文 | **Inter**（または system-ui）。英字ラベル・数値に使用 |
| コード/ベクトル | monospace（`SFMono-Regular, Consolas, Menlo`） |

### デッキ由来のタイポグラフィ・パターン（重要な「らしさ」）
- **アイブロウ（小見出しラベル）**: 欧文を**大文字＋字間広め**（letter-spacing 約 `0.15em`）、11–12px、色 `--text-muted`。例: `OBJECTIVE` / `MASTER SCHEDULE`。その下に日本語見出しを置く。
- **セクション見出し（日本語）**: `--primary`（深緑）、semibold、20–28px。
- **連番マーカー**: `01 / 02 / 03` を大きめ・細字・`--primary` か `--accent` で。
- **本文**: `--text`、行間ゆったり（line-height 1.7 目安）。
- 強調は色（深緑/緑）で行い、過剰な太字を避ける。

## 3. CSS 変数（フロント `globals.css` に貼る）

```css
:root {
  --bg: #FAF9F5;
  --bg-title: #F6FDFB;
  --surface: #FFFFFF;
  --surface-tint: #ECF6F0;
  --surface-soft: #E8F1EC;
  --primary: #1B4D3E;
  --primary-hover: #143A2E;
  --ink: #1B2620;
  --text: #37463F;
  --text-muted: #5E6E66;
  --text-subtle: #9AA8A0;
  --accent: #29BA74;
  --accent-light: #5FCB97;
  --accent-soft: #E4F5EC;
  --amber: #E2A33B;
  --border: #DCEAE3;
}
```

## 4. Tailwind 設定（`tailwind.config.ts` 抜粋）

```ts
theme: {
  extend: {
    colors: {
      bg:        "#FAF9F5",
      surface:   "#FFFFFF",
      tint:      "#ECF6F0",
      primary:   { DEFAULT: "#1B4D3E", hover: "#143A2E" },
      accent:    { DEFAULT: "#29BA74", light: "#5FCB97", soft: "#E4F5EC" },
      amber:     "#E2A33B",
      ink:       "#1B2620",
      text:      { DEFAULT: "#37463F", muted: "#5E6E66", subtle: "#9AA8A0" },
      border:    "#DCEAE3",
    },
    fontFamily: {
      sans: ["var(--font-noto-sans-jp)", "Inter", "system-ui", "sans-serif"],
      mono: ["SFMono-Regular", "Consolas", "Menlo", "monospace"],
    },
  },
}
```

## 5. コンポーネントへの適用指針

- ページ背景は `--bg`、コンテンツは白い `--surface` カードに載せる（軽い境界 `--border`、影は控えめ）。
- ヘッダー／サイドバーは `--primary`（深緑）ベース、文字は白。アクティブ項目に `--accent`。
- 主ボタン: 背景 `--primary` / 文字白 / hover `--primary-hover`。副ボタン: 枠線 `--primary`、背景透明。
- 検索結果カード: 白面、見出し `--primary`、距離スコアは `--accent` のバッジ、選択行は `--accent-soft`。
- 進捗バー・成功表示は `--accent`、注意は `--amber`、エラーは標準の赤（彩度は抑えめに）。
- ダークモードは既定にしない（コーポレート基準は明るい落ち着いた背景）。

## 6. v0 への指示（コピペ用プロンプト断片）

> ダークモードではなく、**落ち着いた温かいオフホワイト（#FAF9F5）背景**のクリーンなデザイン。コーポレートカラーは**深緑 #1B4D3E**（見出し・ヘッダー・主ボタン）。アクセントに緑 #29BA74、補助に淡緑面 #ECF6F0、差し色にアンバー #E2A33B。本文 #37463F、補助テキスト #5E6E66。
> 日本語は Noto Sans JP、英字は Inter。**セクションのアイブロウ見出しは英字大文字＋字間広め（letter-spacing 0.15em, 11–12px, 色 #5E6E66）**、その下に日本語見出しを深緑で。余白を広く、影は控えめ、角丸は中程度。shadcn/ui コンポーネント（Card / Table / Accordion / Progress / Button / Badge）を使用。

各画面（4ステップ）ごとに、上記トークンを必ず含めて v0 に依頼する（[PATTERNS_WEB.md](./PATTERNS_WEB.md) §2）。

## 7. 出典

- `Chart_design_standards.pptx`（Meltec Corporation, 2026年6月）。背景 `#FAF9F5`／主要色 `#1B4D3E` 他は本デッキの実測値。
