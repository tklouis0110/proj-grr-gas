---
title: 上流レビュー（promote-review）設計 — 各プロジェクトの学びを vault の共有層と template へ上げる判断の場
created: 2026-09-25
status: 承認済み（オーナー、2026-09-25）
scope: project_template（スキルの原本・PROCESS・CHANGELOG）、vault の AI/（Lessons・Decisions・Knowledge の索引・入口 AGENTS.md）、PC 側のスキルの写し。既存プロジェクトの文書は変えない
basis: 2026-09-25 の brainstorming（オーナーとの対話）、vault の実測（LEARNINGS 約 1,800 件・共有候補 Yes 約 290 件・AI/Lessons 2 本・AI/Knowledge は索引だけ）、削除した Codex 週次レビュー（2026-09-13〜25）の指示文と成果
next: writing-plans で実装計画
---

# 上流レビュー（promote-review）設計

> **位置づけ**: 本書はスキル `promote-review` の要求仕様。実装計画は本書を正として writing-plans で作る。
> 下ろす経路（template の改版を既存プロジェクトへ届ける・設計文書のずれ）は本書の範囲外で、別の spec にする（§10）。

## 0. 目的と決定の記録

**目的**: 各プロジェクトの学びが、vault の共有層（`AI/Lessons`・`AI/Decisions`）と template に**上がるようにする**。
上流は全プロジェクトに効くので、上げる判断が重く、判断する場が無いまま候補が溜まっている（共有候補 Yes 約 290 件に対し `AI/Lessons` は 2 本）。
本書はその**判断の場**を作る。AI は判断材料を作って提案し、上げるかどうかはオーナーが決める。

2026-09-25 の brainstorming でオーナーが決めたこと:

| # | 論点 | 決定 |
|---|---|---|
| 1 | 仕組みの形 | スキルにして、オーナーが呼ぶ（案 1）。起動プロンプト方式（写しがずれる）と Workflow の並列走査（候補 5 件には重い）は採らない |
| 2 | 避けること | 削除した Codex 週次レビューの 3 点——①記録するだけで何も決まらない ②固定の時刻が生活・作業に合わない ③別スレッドで動きが見えない |
| 3 | 上げる先 | 3 種類すべて（AI/Lessons・AI/Decisions・template）。影響が大きいほどリスクの検討を厚くする |
| 4 | 1 回の量 | 候補 5 件前後（30 分程度） |
| 5 | 判断材料 | 「これがあればこうだった」の前に**当該事象**（実際に何が起きたか）を置く |
| 6 | 設計文書のずれ | 別の spec にする（ERP の移行結果の後） |
| 7 | 進め方 | superpowers の標準どおり spec → plan → スキル |

## 1. 範囲

含む:
- スキル `promote-review` の本文（原本は template repo）と PC 側の写し（Claude・Codex）
- 判断の台帳 `AI/Lessons/_PROMOTION_LEDGER.md` の新設
- 入口と索引の書き換え: vault `AGENTS.md`「全プロジェクト共通の計画学習」節、`AI/Knowledge/00_Knowledge_MOC.md`、`AI/Lessons/implementation-plan-feedback.md` の定期実行の節（削除済みと追記）
- template の PROCESS §10 と `LEARNINGS.md` の蒸留の記述から、本スキルへの参照（1 行ずつ）

含まない:
- 定期実行・通知（決定 2）
- template の規約本文をレビューの場で直すこと（§4）
- 既存プロジェクトの文書・LEARNINGS の書き換え（出典には何も書き足さない）
- 下ろす経路・ずれ（§10）

## 2. 判断材料の 1 枚

候補 1 件につき 1 枚。次の欄をこの順で持つ。

| 欄 | 中身 |
|---|---|
| 学び | 1〜2 文。出典の LEARNINGS へのパスと見出し（どのプロジェクトで何回出たか） |
| 当該事象 | 実際に何が起きたか。どこで（プロジェクト・task・日付）、何が起きて、どれだけの損が出たか（手戻りの回数・時間、master に入った欠陥、止まった時間）。**記録にある事実だけ**。記録に無い損は「記録なし」と書く |
| これがあればこうだった | 他プロジェクトの同種の事象を 1〜3 件。「この学びがあれば、<何が>避けられた」。同種の事象が見つからなければ「他プロジェクトで同種の記録なし」と書く（作らない） |
| 上げる先 | Lessons・Decisions・template のどれかと、その理由 |
| 全体に適用したときのリスク | 一般化しすぎ（出典のプロジェクトの事情だった）、他プロジェクトの決定との衝突、手間・速度への影響、守っているつもりになる危険。上げる先が template なら、構造的な安全性（SDD の reviewer gate・fix round・verify.sh・高性能モデルの Eval）に触れないかを必ず書く |
| 上げない場合のリスク | 再発の実績から見た、また起きる見込み |
| 推奨 | 採用・保留・却下と、その理由 |

**引用の規律**: 当該事象と「これがあればこうだった」の引用は、1 枚を出す前にセッション本体が現物を読み直し、一致したものに「（再読済）」の印を付ける。一致しないものは出さない（design-review の手順 7.5 と同じ）。

## 3. 候補の拾い方

1. **読む範囲**: 台帳の最後の行の基準 commit から vault の HEAD までの `git diff <基準>..HEAD -- projects/*/LEARNINGS.md`（LEARNINGS は追記のみなので、差分が新しい学び）。
   初回は基準が無いので、共有候補 Yes の行と、繰り返しの多いものから入り、読まなかった範囲を終わりの表示と台帳に書く
2. **候補になるもの**:
   (a) 共有候補 Yes の印がある
   (b) 印が無くても、同じ学びが 2 プロジェクト以上で出ている（PROCESS §7「蒸留の契機」と同じ基準）
   (c) template の未反映の反映候補（template `docs/TEMPLATE_LEARNINGS.md` の「→ 反映候補」、`AI/Lessons/template-defects-carryover.md` の未解消行）
   (d) 初回だけ: `AI/Lessons/implementation-plan-feedback.md` の「採用候補」
   1 プロジェクトで 1 回だけ、印も無いものは候補にしない
3. **並べ方**: 繰り返しの多さ（プロジェクト数 × 回数）→ 損の大きさ（手戻り・master に入った欠陥・停止）→ 新しさ。**前回保留にしたものは最優先**（§5）。上位 5 件前後をその回に出す
4. **除くもの**: 台帳で採用・却下済みのもの（却下後に新しい再発があれば、その証拠を添えて出し直す）。プロジェクト固有のドメイン判断（各プロジェクトの DECISIONS の ADR）
5. **役割分担**: 全体を広く拾うのは vault-search（読むだけの子）。5 件の選定と 1 枚の作成は、セッション本体が出典を自分で読み直して行う（要約だけで判断材料を作らない。PROCESS §2.1「仕様は要約でなく現物を本体で読む」）

## 4. 上げる先ごとの書き込み

| 上げる先 | 影響 | 採用したときに書くもの | 効き始めるとき |
|---|---|---|---|
| AI/Lessons | 小 | `AI/Lessons/<YYYY-MM-DD>_<題>.md` を 1 本（frontmatter `type: lesson`・`sources`・`created`。本文は学び・当該事象・適用する条件としない条件・出典）。`AI/Knowledge/00_Knowledge_MOC.md` の「落とし穴の索引」に 1 行 | その場で。次の plan の Review Focus と不具合調査から引かれる（PROCESS §10。vault-search は MOC から入る） |
| AI/Decisions | 中 | `AI/Decisions/<YYYY-MM-DD>_<題>.md` を ADR として（`type: decision`・`status: accepted`・`shared_with`）。他の文書の書き換えが要るなら、その文書の変更手順（例: ROLE_BINDING §8.4）に乗せ、台帳の反映状況を「未反映」にする | ADR を書いた時点。参照側を直したものはその時点から |
| template | 大 | template の `docs/TEMPLATE_LEARNINGS.md` に「上流レビューで採用・未反映」の 1 節（学び・当該事象・直す文書と箇所の案・リスク）。`docs/HANDOFF.md` の「次にやること」に 1 行。**規約本文はこのレビューでは直さない** | 次の template の改訂（design-review を通して版を上げる）で。既存プロジェクトへは下ろす経路（§10）で |

template だけ 2 段にするのは、規約の変更が全プロジェクトの構造的な安全性に関わるため。「採用する」という判断はレビューの場で確定し、書き換えは design-review を通す別の作業にする。

## 5. 判断の台帳

`AI/Lessons/_PROMOTION_LEDGER.md`（追記のみ。`>>` で足し、Edit で全文を読み込まない）。

1 行 = 候補 1 件: `| 日付 | 基準 commit | 候補 ID | 学び（短く） | 出典 | 判断 | 上げる先 | 書き込んだパス | 理由 | 反映状況 |`

- 基準 commit は、その回の開始時の vault HEAD。次回はここから読む
- 候補 ID は `<日付>#<番号>`。保留を次回に出し直すときは同じ ID を使う
- 反映状況: Lessons は「反映済み」。Decisions は参照側の書き換えが要るとき「未反映 → 反映済み <commit>」。template は「未反映 → 反映済み <template commit>」
- 出典の LEARNINGS には何も書き足さない。どの学びが上がったかは台帳が索引になる

**何も決まらない状態を防ぐ決まり**:
- 保留は次回のレビューで最優先に出し直す。**2 回続けて保留になったものは、その回で採用か却下かを決める**
- 却下は、新しい再発が出るまで出さない

## 6. 動かし方

| 項目 | 内容 |
|---|---|
| 置き場 | 原本は template repo の `.claude/skills/promote-review/SKILL.md`。PC 側の写しは `~/.claude/skills/promote-review/` と `~/.codex/skills/promote-review/`（本文は同じ。design-review と同じ配り方） |
| 呼び方 | template で `claude --add-dir ..\vault` として起動し、「上流レビュー」または `/promote-review`。vault の `AI/` と template の `docs/` の両方に書くので template を起点にする |
| 開始の表示 | 基準 commit、vault HEAD、前回以降に増えた学びの件数とプロジェクト数、候補の数、前回の保留の数 |
| 途中の表示 | 段階が変わるたびに 1 行（拾う → 選ぶ → 1 枚目 … → 書き込む） |
| 判断 | 1 枚ずつ出し、その都度オーナーが採用・保留・却下を選ぶ（上げる先の変更も可）。まとめて出して一括で判断させない |
| 終わりの表示 | 判断の一覧、書いたファイル、commit、読まなかった範囲 |
| 使うモデル | 1 枚の作成と推奨はセッション本体（controller。既定は ROLE_BINDING §2 の default）。広く拾うのは vault-search |
| 止まる条件 | vault が最新でない（`git log -1` を示してオーナーに確かめる。pull はオーナー）／`AI/` に他人の未コミットの変更がある／出典が見つからない／台帳の基準 commit が履歴に無い。どれも推測で進めずに報告する |
| 終わり方 | 5 枚前後を判断し終えるか、オーナーが止めたら、台帳に追記して vault と template をそれぞれ自分が書いたパスだけ pathspec で commit する。push はオーナーに確認する |

## 7. 変えないもの（構造的な安全性）

本スキルは学びを上げる判断の場で、工程には入らない。SDD の reviewer gate・fix round・`verify.sh`・reviewer 席のモデル（ROLE_BINDING §8.3）・plan の追加規約（PROCESS §2.2）には触れない。
template へ上げる候補がこれらを弱める内容なら、1 枚の「全体に適用したときのリスク」に明記し、推奨は原則「却下」か「保留」にする。

## 8. 試験（writing-skills の手順）

1. **スキル無し**で同じ依頼（「LEARNINGS から上流へ上げる候補を 5 件、判断材料付きで出して」）を実データで行い、失敗を観測する。予想する失敗: 当該事象が抜ける／反実仮想の引用が現物と合わない／候補を出しすぎる・一括で判断させる／判断で終わらず記録だけになる／template の規約本文を直接書き換える
2. **スキル有り**で同じ依頼を行い、1 の失敗が消えることを確かめる
3. 初回の本番レビューは試験を兼ね、所要時間・判断の内訳・引用の再読で外した件数を台帳の末尾の注記と template の `docs/TEMPLATE_LEARNINGS.md` に記録する
4. template の検査（`node --test "scripts/test/*.test.mjs"`）に、スキルの原本がある・v3 の語（`.handoff`・`pipeline`・`EXECUTOR` 等）を含まない、を足す（layout.test.mjs の design-review と同じ形）

## 9. 作る・直すファイル

| repo | ファイル | 変更 |
|---|---|---|
| template | `.claude/skills/promote-review/SKILL.md` | 新設 |
| template | `scripts/test/layout.test.mjs` | 検査を 1 件足す |
| template | `PROCESS.md` §10 | 「上流への昇格の判断は promote-review（オーナーが呼ぶ）」1 行 |
| template | `LEARNINGS.md`（雛形）の蒸留の記述 | 同上 1 行 |
| template | `CHANGELOG.md`・`docs/HANDOFF.md` | 記録 |
| vault | `AI/Lessons/_PROMOTION_LEDGER.md` | 新設（見出しと表の頭だけ） |
| vault | `AGENTS.md`「全プロジェクト共通の計画学習」 | 週次集約の記述を promote-review に置き換える |
| vault | `AI/Knowledge/00_Knowledge_MOC.md` | 台帳の 1 行、implementation-plan-feedback の説明を「週次（2026-09-25 に停止）」に |
| vault | `AI/Lessons/implementation-plan-feedback.md` | 定期実行の節に「2026-09-25 オーナー指示で削除」を追記 |
| PC | `~/.claude/skills/promote-review/`・`~/.codex/skills/promote-review/` | 原本の写し |

## 10. 範囲外（次の spec）

**下ろす経路と設計文書のずれ。** 2026-09-25 の実測で、vault の 23 プロジェクトは PROCESS の版が無し 12・v2.0 1・v2.1 5・v2.3 2・v2.4.1 2・v4.0 1（ERP、移行中）とばらけ、
MASTER は 60〜4,398 行（template 118 行）と書式の決まり（書き直す文書）からも外れている。
「改版の差分を既存プロジェクトに当てる手順」と「ずれの定点観測」として、ERP の移行（docs/MIGRATE_v4.md）の結果が出た後に別の spec で設計する。
本スキルで template に上げた学びが既存プロジェクトに届くのは、その手順ができてから。

## 次 session（writing-plans）への注意

- スキル本文は writing-skills の形（frontmatter の `description` は「いつ使うか」だけ、本文は手順）。superpowers の本文は変えない
- 試験（§8）の 1 は実装の前に行う（writing-skills の RED）
- vault への書き込みは controller だけ（PROCESS §1.2）。子（vault-search）は読むだけ

## 改訂（2026-09-25、実装 session のルーリング）

実装中のレビューで決めた変更（根拠は docs/superpowers/plans/2026-09-25-promote-review.ledger.md の `Ruling:` 行、docs/DESIGN_REVIEW_2026-09-25_promote-review.md）。

| 節 | 変更 |
|---|---|
| §3・§5 数値 | 「1 回 5 件前後」「保留 2 回」「2 プロジェクト」は PROCESS §7 の行に置き、スキルは行名で参照する（PROCESS §7「値は 1 箇所」）。§7「蒸留の契機」は「上流レビューの候補にする」意味に書き換えた |
| §3 読む範囲と持ち越し | 印のある候補（(a) 共有候補 Yes・(c) template の反映候補）は毎回 grep で拾い直し、台帳の判断済みを出典で除く。台帳の「未提示」は印の無い候補（(b)・(d)）だけ。各回の終わりに「範囲」の行を 1 行置き、次回は最後の「範囲」の行から基準 commit と読み残しを読む。初回は差分を読まず「初回: 印の無い過去の学びは対象外」と書く |
| §3 役割分担 | 差分と印はセッションが自分で読む（vault-search は git を使えず件数も少ない）。(b) の他プロジェクトの確認も grep。vault-search は grep に当たりが無いときだけ、選んだ候補について使う |
| §3 並べ方 | (c) は 1 プロジェクト由来でも全体に効くので、繰り返しの多さを飛ばして損の大きさから並べる |
| §4 | 上げる先が Decisions でも、構造的な安全性のリスク欄を必須にする（reviewer 席の採用線は ADR で変わるため）。template・Decisions に上げたものは候補 ID と「反映したら台帳に同じ ID で『反映』の行を足す」を書く。HANDOFF は最新の追記節の「次にやること」に書く |
| §5 台帳 | 判断欄は採用・保留・却下・未提示・範囲と、後から足す反映。反映の行の基準 commit は「—」。保留の回数は同じ ID の保留の行を続けて数える（未提示は数えず、途切れとも見なさない）。候補 ID の番号はその日付の最大の次から順に。出典欄には全出典 |
| §6 | 開始時に template の `docs/HANDOFF.md`・`docs/TEMPLATE_LEARNINGS.md` の未コミットも確かめる。commit の直前に status と、書いたパスの差分（vault は `git -C <vault> diff`）をもう一度見る。候補 0 件なら範囲の行だけ足して終える。基準の確認は `merge-base --is-ancestor` |
| §8 試験 | RED は途中までの観測（controller が子の実行中に worktree に入り、子のシェルが止まった）。✘ 4・未観測 4 を受け入れ、GREEN は 8 項目すべて ✔（docs/superpowers/plans/2026-09-25-promote-review.baseline.md） |
