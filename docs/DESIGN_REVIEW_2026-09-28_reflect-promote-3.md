# 設計レビュー — 2026-09-28 上流レビュー 3 回目の template 採用 3 件の反映

対象: template の未 commit の改訂。PROCESS §5.3 に 2 行（2026-09-28#3「期待値は、検査する道具の出力を写さず、仕様・原本の定義から別の計算で作る」、2026-09-28#1「受入の緑が示すのは、通った経路だけ」）、
`scripts/pointer.template.md` の継続セッションの行に `git status`（2026-09-26#16）と、締めの 3 に実 DB・外部の記録。
突合相手: PROCESS §2.2（dry-run の自己点検の SKIP 行）・§3.2・§9.2、pointer の他の節、vault の BOOTSTRAP §3・§4 と vault AGENTS.md、docs/MIGRATE_v4.md、docs/TEMPLATE_LEARNINGS.md の同じ ID の節、CHANGELOG、scripts/test/layout.test.mjs、MASTER の書式区分。
読者: pointer = 毎セッションの controller／PROCESS §5.3 = plan を書く controller。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 |
|---|---|---|---|---|
| R-01 | 観測可能性 | 手間 × 毎セッション | scripts/pointer.template.md:21 | vault 全体の `git status` は、他プロジェクトの未コミットの変更まで出す。自分のプロジェクトの食い違いが埋もれ、他人の作業を自分の痕跡と読み違える |
| R-02 | 矛盾 | 沈黙 × 稀 | scripts/pointer.template.md:59 | 「現在地に足しておく」が、同じ行の「上書き更新（追記しない）」と MASTER の書式区分（§4 は上書き）に反する |
| R-03 | 観測可能性 | 沈黙 × 稀 | CHANGELOG.md | v4.1 の後の配布物（PROCESS・pointer）の変更に記録が無い |

## 指摘

### R-01 vault の `git status` の範囲
- 事実: 「最初に `git status`（この repo と vault）を見て、MASTER の『現在地』と食い違わないか確かめる」scripts/pointer.template.md:21。vault は全プロジェクトで 1 つの repo で、他のセッションの未コミットの変更がよく残っている（2026-09-25 の上流レビューで fs の未コミットの変更を観測）（再読済）
- 具体例: 守った場合 = `git -C ../vault status --short -- projects/<name>/` で自分のプロジェクトの差分だけを見る / 破った場合 = 他プロジェクトの差分が並び、自分の締めの漏れが埋もれるか、他人の作業を自分の痕跡と読んで触る
- 正本: pointer（毎セッション読む側）
- 修正: :21 を「最初に `git status --short`（この repo）と `git -C ../vault status --short -- projects/__PROJECT_NAME__/`（vault はこのプロジェクトの分だけ）を見て…」に（書き換え ±0 行）

### R-02 「現在地に足しておく」と書式区分
- 事実: 締めの 3「MASTER『現在地』を**上書き更新**（追記しない）。実 DB や外部に書いた作業は git に出ないので、書いたその場で現在地に足しておく」scripts/pointer.template.md:59。MASTER の書式区分は「書き直す（§4 は上書き）」MASTER.md:24（再読済）
- 具体例: 守った場合 = 実 DB に流した直後に現在地を書き直し、締めでまた書き直す / 破った場合 = 「足す」に従って現在地に追記を重ね、上書きの文書が履歴の文書になる（MASTER が肥大する既存のずれを進める）
- 正本: MASTER の書式区分
- 修正: :59 の「書いたその場で現在地に足しておく」を「書いたその場で現在地を書き直しておく（締めを待たない）」に（書き換え ±0 行）

### R-03 CHANGELOG の記録
- 事実: PROCESS §5.3 と pointer の変更に対応する項目が CHANGELOG に無い（最新の節は「## v4.1 — 2026-09-27」CHANGELOG.md:8）（再読済）
- 具体例: 守った場合 = 次の版と、既存プロジェクトへ差分を下ろすとき（APPLY_RELEASE の spec）の材料になる / 破った場合 = 版を切るときに漏れる
- 正本: CHANGELOG
- 修正: v4.1 の上に「## 未リリース — 2026-09-28」を作り、1 項目（+3 行）

## 見送り（観測だけ）

- pointer の「その他のルール」に「作業前に vault の HEAD を確認する（`git log -1`）」（scripts/pointer.template.md:76）があり、:21 の `git status` と同じく起動直後の確認。役割が違う（HEAD は pull の要否、status は締めの漏れ）ので統合しない
- §5.3 の「期待値は…別の計算で作る」と「テストとフィクスチャは controller が plan に書く」は、書く人は同じ controller のまま、計算を独立させる規約で、衝突しない。vault BOOTSTRAP §2 の「フィクスチャを実データ由来で固定」とも同じ向き
- §5.3 の「通った経路」の行は §2.2 の SKIP の行を名指しして境界を書いている（重複ではなく補完）。MIGRATE_v4 S3（docs/MIGRATE_v4.md:222「SKIP を黙って通しうる子を単体でも回す」）とも同じ向き
- scripts/test に新しい行を固定する検査は足さない（検出器は二度目に壊れてから）

## 台帳の数

主題 6 / 重複 0 / 矛盾 1 / 観測不能 2 / 値の散在 0
前回記録（docs/DESIGN_REVIEW_2026-09-27_reflect-promote.md）: 今回の主題と重なる指摘は無い

## 直したこと（同日）

R-01〜R-03 を上の「修正」のとおり直した。
