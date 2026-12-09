---
title: v4.10 最後の確認の直しの短いレビュー（fix3）
created: 2026-11-26
対象: 05e3890..afc5352
target: PROCESS.md・backbone/prompts/role-review.md・backbone/roles/business/（3 本）・.claude/skills/promote-review/SKILL.md の差分（設計文書 6 ファイル）
method: 差分を読み、ledger の Final: の行（76〜82）と review-roles.mjs・scripts/README・roles/README・spec 2 §2.3・PROCESS §6.8・§2.2 を突き合わせた。読むだけ（試験は回していない）
---

## 結論

新しい指摘は 0 件。5 つの直しはどれも Final: の行の理由のとおりで、ほかの場所と食い違わない。前もっての答えの区画（scripts/pointer.template.md・backbone/adapter-6.4.1-tp.1.md）は差分に入っておらず、変わっていない（`git diff --stat` に出ない）。

## 直しごと

1. PROCESS §6.8 の最後の確認の行（PROCESS.md:610）「差分の行数の線は `select`、正本は review-roles.mjs」 — 理由のとおり（ledger:80 の M-1「業務の役の行数の線の参照」）。
   - 内容は規則と合う。業務の役は 50 行未満で呼ばない（scripts/README:468 の「（どれも）50 行未満は security・data-migration のほかは呼ばない」、review-roles.mjs:141-146 は 50 行未満で security・data-migration だけ返す）。spec 2 §2.3 の表も同じ。ledger:81 の Ruling と CHANGELOG の既知の課題とも合う。
   - PROCESS.md:109（§2.2 の `**業務の観点:**` の行）は「最後の確認で業務の役を呼ぶ」とだけ書き行数の線に触れないが、§6.8 の行への参照があり、この差分より前からの文。食い違いにはしない。
2. 業務の役 3 本の Scope（accounting-audit.md:3・data-quality.md:3・field-ops.md:3）— 理由のとおり（ledger:80 の M-1）。
   - 3 本とも同じ句「差分の行数の線は review-roles.mjs」を同じ位置に足しただけで、Output・Schema は動いていない。roles/README の「業務の 3 本は template が書いた」とも合う。gstack の 9 本（バイト固定）には触れていない。
3. role-review.md の出力の節（role-review.md:34）のバックスラッシュの規則 — 理由のとおり（ledger:76）。
   - parseFindings が JSON として読めない行を捨て、merge が `-- 捨てた行（確かめる）:` で字を出す（review-roles.mjs:185・279）ことと一貫している。「字だけが controller に渡る」の書き方も実装どおり。書く先（`summary` と `fix`）は正しい。`path` にも Windows のパスは入りうるが、先頭の `scripts/x.mjs` の形が決まりで、実害は小さい（指摘にしない）。
4. promote-review 手順 2 の止まりの足し（SKILL.md:44）— 理由のとおりではないが矛盾もしない。
   - ledger:80 は「security の promote-review の止まり」と呼ぶだけ。中身は、手順 1 が `<vault>` を `pending-work --template` の 1 行目に依るのに、その 1 行目が `pending-work: vault <場所>` でないとき（vault が無い・2 つ）の止まりが手順 2 に無かった穴を埋めるもの。
   - 実装と合う: 1 行目は決まったときだけ出る（pending-work.mjs:435・439、159 の「2 つ以上なら決めない」）。SKILL.md:30 の「`<vault>` は手順 1 の… 1 行目が出す場所」とも合う。
   - 手順 1 の 2 番目以降のコマンドが `<vault>` を使うので、実行の順は 1 行目を見てから、になる。文は読める順（手順 2 で止める）で、読む側が迷う程度ではない。
5. 試験・実装・ledger の直し（対象外の確認だけ）— `droppedLines` は spec の試験の形のとおり非列挙の属性（review-roles.mjs:191）。PROCESS・README・roles/README に「捨てた行」の規則の写しは無く、二重管理は生じていない（grep で README・PROCESS に該当なし）。

## 新しい食い違いの有無

- PROCESS §6.8・§2.2、scripts/README「確認点の役」、roles/README、spec 2 §2.3: 行数の規則（50 行未満・100・200・security/data-migration は行数に依らない）の値に変更なし、食い違いなし。
- promote-review 手順 1・2: 上記 4 のとおり整合。
- 前もっての答えの区画: 差分に無い。

## 新しい指摘

0 件（沈黙 0・赤 0・手間 0）
