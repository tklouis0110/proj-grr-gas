---
title: v4.10 版の前の design-review の一覧に scripts/README.md を足した差分の短いレビュー（fix4）
created: 2026-11-27
対象: afc5352..16769c6
target: scripts/design-docs.txt（+1 行）・scripts/test/review-due.test.mjs（期待の 1 行）・spec 2 §2.7 R1 の一覧の文・CHANGELOG の確かめの行と既知の課題（R-10 の差分）
method: `git diff afc5352 16769c6` を読み、DESIGN_REVIEW_2026-11-26_v4.10.md の R-10 と ledger の R-10 の行（:88〜:90）、scripts/review-due.mjs の一覧の読み方、同じ一覧を書いたほかの場所を突き合わせた。読むだけ（試験は回していない）
---

## 結論

新しい指摘は 0 件。足した 1 行は R-10 の指摘どおりで、review-due の読み方に合う。同じ一覧を持つ場所に食い違いは無い。

## 観点 1 一覧に足した 1 行

- R-10 の修正案の前者（DESIGN_REVIEW_2026-11-26_v4.10.md:98「scripts/design-docs.txt に `scripts/README.md` を 1 行足す（+1）」）のとおり。差分は scripts/design-docs.txt:13 に `scripts/README.md` を 1 行足すだけで、ほかの行は動いていない。
- 読み方に合う。design-docs.txt:1 の冒頭の注記は「1 行 1 パターン」、`#` で始まる行は読まない。足した行はパターンが 1 つで、`*`・`**` を含まないので `globToRegExp`（review-due.mjs:57-60）は `^scripts/README\.md$` になり、scripts/README.md に当たる。`scripts/` の下の `scripts/test/` などの別のファイルには当たらない（`*` を使わないので範囲が広がらない）。
- 試験の期待（review-due.test.mjs:51-53）は design-docs.txt の行の並びと同じ順・同じ値で、`assert.deepEqual` が通る形。注記は Ruling R10 の既存の注記を残して足している。計画済みの試験を変えたことは ledger:88・:89 にオーナーの了承（2026-11-27「足す」）と RED→GREEN が残っている。
- 一覧に scripts/README.md を入れる根拠は R-10 の「正本」の行（PROCESS.md:715・936 が scripts/README を正とする）のとおり。逆に一覧に入れて困る点（README が頻繁に変わって毎回 1 が出る）は、この版では直した版の前の design-review の対象に入るだけで、報告を出せば 0 に戻る。差分の外の事情で今は問題にしない。

## 観点 2 同じ一覧を書いたほかの場所

- spec 2 §2.7 R1（review-restructure-design.md:210）: 一覧の文に `scripts/README.md〔phase 3 の design-review R-10。オーナー 2026-11-27〕` を足した。design-docs.txt の 11 項目と、この文の列挙（design-docs.txt 自身・PROCESS.md・pointer.template.md・adapter-*.md・prompts/*.md・roles/**・skills/*/SKILL.md・DECISIONS.md・APPLY_RELEASE.md・GLOSSARY.md・scripts/README.md）は同じ順で一致する。
- scripts/README.md:505-509「版の前の design-review（review-due）」: 一覧の中身を書かず、`scripts/design-docs.txt` を指すだけ（:507）。写しが無いので食い違いは起きない。
- PROCESS・GLOSSARY・`.claude/skills/design-review/SKILL.md`: `design-docs` を指す行が無い（grep で当たり無し）。一覧の写しは無い。
- CHANGELOG 冒頭の手順（:8）: 一覧を書かず scripts/README を指すだけ。
- CHANGELOG の確かめの行（:33 付近）: 「オーナーが『直す』『足す』と答えた 2〔R-04・R-10〕」に直り、既知の課題の R-10 の一部の文は消えた（:63 付近の「版の前の design-review の残り」は R-07・要約の提案・R-03 だけ）。ledger:47 の「R-10 一部残す」は当時の記録で、:88-:90 が後の状態を持つ（古い行を書き換えない作りと合う）。
- 679/679 の数は a561b9a の tree のもので、CHANGELOG に hash つきで書いてある。この差分は試験を 1 行変えたので、ledger:90 の Ruling（review-due・drift だけ回し直す）で足りる。この差分の外。

## 新しい指摘

0 件（沈黙 0・赤 0・手間 0）
