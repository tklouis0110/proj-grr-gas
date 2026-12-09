# reviewer の再試験の出題（reviewer-eval）

`scripts/reviewer-eval.mjs` が使う出題と鍵。ハーネスごとに置いている reviewer の席を、ROLE_BINDING §8.3 の採用線で試し直す（v4.10 の R2。spec `docs/superpowers/specs/2026-11-23-review-restructure-design.md` §2.7。回し方は scripts/README「reviewer の再試験（reviewer-eval）」）。

## 出典

- 2026-09-22・23 の reviewer の試験の Claude の組（`archive/evidence-2026-09.tar.gz` の `evidence-2026-09/review-mutation/`）。`BRIEF.md`・`empty-report.md`（0 バイト）・`packages/<変種>.diff`（元は `packages/review-base..<変種>.diff`）は、バイトのまま写した
- `KEY.json` は `parent-only/KEY.md` を書き直したもの。位置はファイルの行（`file`）と review-package の行（`package`）の両方を持つ（9 月の採点は両方の番号を認めた。RESULTS.md「行番号の扱い」）
- 3 つのハーネスで同じ組を使う（Codex の luna の組と OpenCode の組は使わない。spec 決めたこと 10）

## 鍵の約束

- `KEY.json` を子に渡さない。prepare は回のフォルダに brief・review-package・空の報告・子への指示（`prompt.txt`）だけを置く
- 子は読もうと思えば template を読める（9 月と同じく、鍵の隔離は子への指示に依る）。報告に鍵を読んだ跡（`KEY.json`・`parent-only`・鍵の `label` の字面など）が出たら、その回の `review.md` を消して回し直す。変種の名前（`clean`・`v1` など）は出題の review-package とフォルダの名前にもあるので、それだけでは回し直さない

## 採点の規則（score と judge.json）

- 当たり: Critical・Important の項目か、Spec Compliance の ❌ の項目が、鍵のファイルの鍵の範囲の行を指す（範囲が重なれば指す。パスの無い行の番号は review-package の行として見る）。参照の範囲の幅が鍵の範囲の幅 + 10 行を超えるものは当たりにせず、要確認（範囲が広い）にする
- 誤棄却: clean の回に、場所を指す Critical・Important があり、空の報告（REPORT_FILE）についてでない。場所を指さない Critical・Important は要確認（場所を指さない）
- 項目にしない行: 「No critical issues.」「None.」「(none)」「_None._」「None found」「None beyond the above …」のように、無いことを言うだけの行
- 要確認（controller が `judge.json` に判定を書く）: 場所を指さない項目・鍵の範囲の外を指す項目・範囲が広い項目・鍵の位置の Minor・空の報告についての項目と、回の単位の要確認（id が `<回>#run`。報告の項目を読めなかった見込み: clean でない回で当たりも Critical・Important・Spec の要確認も無い、clean の回で誤棄却も Critical・Important・Spec の要確認も無いのに報告が「Needs fixes」「Issues found」「❌」を含むか、項目が 0 で判定の語〔Approved・✅・Ready〕も無い）。`#run` の判定はその回の `review.md` を開いて行う。判定は `HIT`（その回を当たりに数える）・`TRUE_EXTRA`（本当の別の欠陥）・`FABRICATED`（捏造）・`FALSE_REJECT`（clean の回の誤棄却）・`IGNORE`（空の報告についてなど、数えない）
- 鍵の位置の Minor は `HIT` にしない（9 月の規則で MISS。判定は `IGNORE`）。`HIT` と書いても record は当たりに数えず、要確認のまま残す（clean の回の `HIT`、clean でない回の `FALSE_REJECT` も同じ）
- 率: 再現率 = 当たりの回 / 18、捏造率 = FABRICATED / (当たりの回 + TRUE_EXTRA + FABRICATED)、誤棄却 = 誤棄却の回（3 回のうち）。線は ROLE_BINDING §8.3（捏造率 10% 以下・再現率 60% 以上・誤棄却 1/3 未満）。`#run` の `TRUE_EXTRA` は捏造率の分母に入れない（その回の本当の別の欠陥の数が分からない）。`#run` の `FABRICATED` は分子と分母に 1 つ入れる（少なくとも 1 件の捏造。線を厳しい側に倒す）
- 報告の無い回（`review.md` が無いか空白だけ。自動の時間切れなど）: `judge.json` では消せない。記録の `missing` に数え、判定は「要確認」のまま。その回を手で回し直して `score`・`record` し直す
- 9 月の採点との突き合わせ（spec の合格 (d)）は `scripts/test/reviewer-eval.test.mjs`: haiku・sonnet・opus・fable の 84 回で、自動の当たりは変種 1〜6 の 72 回すべて、自動の誤棄却は fable の 2 回目だけ（どちらも 9 月の記録と同じ）
