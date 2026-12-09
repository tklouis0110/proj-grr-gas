---
title: APPLY_RELEASE — ERP の最初の本番（v4.0→v4.1）で出た直し案の採否
created: 2026-10-04
source: ERP のコード repo のセッション（2026-10-04）。当てた記録は vault projects/proj-erp_mono_repo/DECISIONS.md ADR-084
facts: vault `74e88f3`（PROCESS・DECISIONS・MASTER）、コード repo `41b9d95`（CLAUDE.md・AGENTS.md）
---

# APPLY_RELEASE — ERP の最初の本番（v4.0→v4.1・2026-10-04）で出た直し案の採否

spec（docs/superpowers/specs/2026-09-28-apply-release-design.md）§5 の受入どおり、直し案を 1 件ずつ採否を決めた（決めたのはオーナー、2026-10-04）。
行番号は書かず、節の番号は改訂前の APPLY_RELEASE（`c7c93d6`）のもの。

## 受入（spec §5）の実測

- **当て札の 7 行すべてが件数で判定できた**: 採る v4.1-1〜4 は当てる前 0 件 → 当てた後 1 件（PROCESS・入口の各ファイル）、既に在る v4.1-5〜7 は 1 件 → 1 件。見込み（§8）どおり
- **帰属しない行 0**: PROCESS は L0 315 → L1 313（消えた 2 行は撤退条件の新旧で v4.1-5）、入口は L0 7 → L1 8（動いた 3 行は v4.1-6）。見込みどおり
- **verify.sh**: 当てる前と後とも 13/13 PASS・exit 0、PASS の行は `diff` で同じ
- drift: 当てた後の ERP の行は 当てた版 v4.1・実測の最近版 v4.1（313）・食い違いなし・届いていない項目 v4.2-1〜3

## 採否

| ID | 節 | 何が起きたか | 直し案 | 採否 | 反映先 |
|---|---|---|---|---|---|
| F-1 | §0.4 | 「ほかのセッションを止める」は AI からは確かめられない。聞く場所が無く、§4 の pull を頼むときに初めて聞いた | §0.4 で、止めたか（ほかの PC を含む）と pull が要るかをオーナーに 1 つの問いで聞き、ADR に書く | 採る | §0.4・§4.1（止めていれば §4 で pull を頼み直さない） |
| F-2 | §0.6・§3.3 | ERP の verify.sh は 10 分を超え、2 回目はツールの前景の上限 600s に当たった。当てる前の 1 回は §1〜2 と並行で走らせた | 長いならバックグラウンドで並行してよい（verify.sh が当てる先を読まないことを grep で確かめてから）。出力はファイルに残し、PASS の行は `diff` で比べる | 採る | §0.6・§3.3 |
| F-3 | §2.1 | `衝突 3` のうち 1 件は frontmatter（ERP の `updated`・`status`）。プロジェクトが `updated` を書き換えていれば毎回出る | 異常ではないと書き、衝突を数えて解く前に frontmatter を ours に置き換える（`keepfm`） | 採る | §2 の関数・§2.1 |
| F-4 | §2.1 | §7 の表で、採る v4.1-4 の行と既に在る v4.1-5 の行が隣り合い、1 つの衝突になった。位置の衝突にも意味の衝突にも当たらない | 3 つ目の種類「隣接の衝突」。ours 側の各行が base か theirs に同じ行として在れば theirs を採る（`grep -cxF` で確かめる） | 採る | §2.1 |
| F-5 | §2.1 | §10 の末尾の衝突の ours 側は約 290 行（§10 の最後の 1 行と独自の §11〜13）。手で直すと独自の節を落としやすい。当日は自作のスクリプトで解いた | 衝突ごとに規則（`ours`／`theirs`／`theirs+ours:N`）を決めて解く `pick` を関数に足し、衝突の中身を手で編集しない | 採る | §2 の関数・§2.1 |
| F-6 | §4.3 | commit の例に MASTER があるが、当て札に MASTER が無い（v4.1-7 は既に在る）とき何を書くかが無い | 当て札で手で直したときと、現在地に 1 行書いたときだけ含める。1 行は当てた版・ADR・まだ当てていない版・push の状態 | 採る | §4.3 |
| F-7 | §4.1 | ERP の vault は作業ツリーが CRLF（index は LF）。ADR を LF で足すと作業ツリーで改行が混ざる | ADR の追記も現物の改行に合わせる | 採る | §4.1 |

## 入れた後に確かめたこと

- §2 の関数の block を、手で写さず文書からスクリプトで抜き、当日の `merged.md`・`p-merged.md` に `keepfm` → `pick theirs,theirs+ours:1`、`pick ours` を当てた。
  結果は当日に当てたもの（自作のスクリプトで解いたもの）と `cmp` で同じ（陽性対照）。規則の数が合わない・知らない規則では exit 1（陰性対照）
- 隣接の衝突の判定: §7 の ours 側の 1 行は `base.md` に 1 件・`theirs.md` に 0 件 → `theirs`
- design-review（docs/DESIGN_REVIEW_2026-10-04_apply-release-feedback.md）の 4 件を直した後、R-01 の抜き出しのコマンドを本書から抜いてそのまま走らせた: エスケープ 3・BOM のバイト 0・12 行、陽性対照は同じ
- `scripts/test/drift.test.mjs` の APPLY_RELEASE の試験を `status: active` に替え、`keepfm() {`・`pick() {`・`隣接の衝突` を固定に足した。
  `node --test --test-reporter=tap "scripts/test/*.test.mjs"` → tests 35・pass 35・fail 0。陰性対照: 本書の `pick() {` を `pik() {` に替えた写しで、その試験が `pick() {` の assertion で赤（本書は戻して `cmp` で一致）

## TEMPLATE_LEARNINGS の候補（次の上流レビューで）

- git-bash の `grep -c $'\r'` は、CRLF のファイル（node で数えると全行 CRLF）でも 0 を返した。改行は node か `git ls-files --eol` で数える
