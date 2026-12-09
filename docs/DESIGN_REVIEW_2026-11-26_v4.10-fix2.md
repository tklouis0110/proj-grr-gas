---
title: design-review — v4.10 の直しの 2 本目の短いレビュー（DESIGN_REVIEW_2026-11-26_v4.10-fix.md の N-1〜N-6 の直し）
created: 2026-11-26
対象: c9ef418..05e3890
target: git diff c9ef418 05e3890 のうち PROCESS.md・backbone/prompts/role-review.md・scripts/README.md・spec docs/superpowers/specs/2026-11-23-review-restructure-design.md の 4 ファイル 7 行（ほかに前のレビュー本書そのものが入るが対象外）。同じ規則を書いたほかの場所として PROCESS §6.6・§6.7・§6.8・§7・§11.5、scripts/README「確認点の役」、backbone/roles/README.md、backbone/prompts/ の 3 本、pointer・adapter の前もっての答えの区画を見た
method: 文脈を持たない子 1 本。前の報告の N-1〜N-6 ごとに、直しの行を 05e3890 の現物で読み、grep でほかの場所と突き合わせた。差分に pointer・adapter が入っていないことを git diff --stat で確かめた（pointer:42-49 の区画の md5 も取ったが前の版の値は無く、差分に入らないことで足りる）。読み取りのみで、本書だけを書いた。試験は回していない
---

# design-review — v4.10 の直しの 2 本目の短いレビュー

行番号は 05e3890 のもの。場所の略は前の報告と同じ（「spec2」= 2026-11-23-review-restructure-design.md）。

## N-1〜N-6 の直り

### N-1 直った
- PROCESS:601 の 6「記録する」に「task の確認と最後の確認では、`Select:` の行を 1 行」が入り、PROCESS:947（§11.5 の行の形）と手順の側が合う。`Role:` の行の書き方（0 件の役も書く）は変わらず、947 の「`Role:` の行と…」の注記とも張り合わない（再読済）

### N-2 直った
- PROCESS:491 は「挑戦の子の所見で止まって聞くのは、§11.1 の S1〜S6 に当たるものだけ」。PROCESS:618 の ASK（S1〜S6 に当たるものだけ聞く）・:490（基準に当たる止まりは残す）と同じ線。字どおりに読んでも S1 に当たる直しを黙って通す読みは消えた。提案の言い方（「所見の数では止まらない」）と違うが同じ意味で、むしろ S1〜S6 が基準表の語と合う（再読済）

### N-3 直った
- PROCESS:556 の列挙が「確認点の役の子と挑戦の子〔§6.8〕」になり、prompts/role-review.md:16 の約束 2 に「spec の `用紙:` が指す用紙は読まない（PROCESS §6.7）」が入った。plan-challenge.md:13・spec-challenge.md:12 と同じ句で、3 本の雛形と §6.7 の列挙が揃う。約束 2 の後半「repo の今の中身を読む…のはよい」とは両立する（用紙は repo の中身ではなく owner の元の本文の置き場であり、禁じられるのは spec の `用紙:` の指す先だけ）。scripts/check-backbone.mjs は role-review.md を参照するが、前の版との文言一致を見る類ではなく、この追記で崩れる形ではない（試験は回していない）

### N-4 直った
- PROCESS:627 は「確認点の役の選び方の値（正本は project_template の `review-roles.mjs`）と所見の振り分けの目安（§6.8 の AUTO-FIX・ASK）」に分かれた。20 行は :618 にあり、review-roles.mjs を探しに行く読みは消えた。例外の数は 4 つのまま（Global Constraints への転記・reviewer 採用線・ファイルの行数の上限・この項）で、先頭の「例外は 4 つ」と合う。GLOSSARY:44 の AUTO-FIX・ASK も §6.8 を指す

### N-5 直った
- scripts/README:481 は「役の一覧（出どころ）と R3 の見直しの記録は `backbone/roles/README.md`（呼ぶ確認点と条件は上の表）」。roles/README.md:9-24 の 2 列の表と :24 の「呼ぶ確認点と条件は…scripts/README の表」と往復なく合う。前の提案にあった roles/README.md:24 の削除はしていないが、:24 は :3 と同じ参照で害は無く、指摘の本体（:481 が無い列を指す）は直った。spec2:182 は spec の記録として前のまま

### N-6 直った
- spec2:153 は「最後の確認の役は 50 行以上（security・data-migration の Roles とパスは行数に依らない。phase 3 の design-review R-04）で、task の役は…」。spec2:118・134 の表、scripts/README:468 と同じ線になった。「Roles とパス」の言い方は :134 の「パスか `**Roles:**`」と同じ意味

## 直しが作った新しい食い違い

なし。同じ規則を書いた PROCESS §6.6・§6.7・§6.8・§7・§11.5、scripts/README「確認点の役」、roles/README.md、prompts/ の 3 本を突き合わせて、直した 7 行と張り合う箇所は見つからなかった。pointer:42-49 と adapter:75-82 は 05e3890 の差分に入っておらず、前もっての答えの区画は変わっていない。

軽い所見が 1 つだけある（指摘にはしない）。spec2:153 の「phase 3 の design-review R-04」は版の記録の語で、spec の本文に作業の経緯の ID を持ち込む。spec は archive されるので害は無い。

## 数

- 直った 6／直っていない 0
- 新しい指摘 0（沈黙 0・赤 0・手間 0）
