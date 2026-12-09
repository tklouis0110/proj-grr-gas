---
title: design-review — MIGRATE_v4 の改訂（ERP の本移行の直し案）
created: 2026-09-27
target: 未 commit の差分（docs/MIGRATE_v4.md 全面改訂、scripts/pointer.template.md の固有の欄、MASTER.md の specs/ 行、CHANGELOG、docs/TEMPLATE_LEARNINGS.md 追記、docs/MIGRATE_v4_FEEDBACK_2026-09-27.md 新規）
---

# design-review — MIGRATE_v4 の改訂（2026-09-27）

対象と読者: MIGRATE_v4 = 移行を実行する controller（手順として上から）／pointer = 各プロジェクトの controller（毎セッション）／
POINTER_CLAUDE.md = pointer を編集する人／PROCESS §2.2・§8.1・§9.1 = plan を書く controller（MIGRATE が参照する）／MASTER 雛形 = 新規プロジェクト。
台帳はこのセッションの中で主題ごとに組んだ（ファイルには残していない）。行はすべて現物から作った。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 | 前回 ID |
|---|---|---|---|---|---|
| R-01 | 矛盾 | 沈黙 × 委譲時 | docs/MIGRATE_v4.md:210 | 移した規則を Global Constraints で子に届ける前提が、task-brief の仕様で破れる | — |
| R-02 | 矛盾 | 沈黙 × 稀 | docs/MIGRATE_v4.md:227 | S3 は vault にも書くのに、締めはコード repo の commit だけ | — |
| R-03 | 矛盾 | 手間 × 毎セッション | scripts/pointer.template.md:80 | pointer の固有の欄が、POINTER_CLAUDE の「書く」と PROCESS §8.1 の「書き足さない」に無い | — |
| R-04 | 矛盾 | 手間 × 稀 | docs/MIGRATE_v4.md:89 | 「この節だけを上書き」と S1・S2 の MASTER の編集がぶつかる | — |
| R-05 | 観測不能 | 手間 × 稀 | docs/MIGRATE_v4.md:257 | S5 の `<工程の層>` が未定義で、vault の期待値が外れる | — |
| R-06 | 矛盾 | 手間 × 稀 | docs/MIGRATE_v4.md:239 | 「§2.2 に従い送り先を示す」— §2.2 に「示す」は無い | — |
| R-07 | 矛盾 | 手間 × 稀 | docs/MIGRATE_v4.md:98 | S0 の適用済み判定が vault のタグ名（`<name>-pre-v4`）と違う | — |
| R-08 | 矛盾 | 手間 × 稀 | CHANGELOG.md:14 | 「38 件を入れた」— 2 件は採っていない | — |

## 指摘

### R-01 移した規則を Global Constraints で子に届ける前提が破れる
- 事実: 「子に要る規則は『plan の Global Constraints へ写す』とプロジェクトの PROCESS に書く」docs/MIGRATE_v4.md:210（改訂前の文）。一方「superpowers の `scripts/task-brief` は task 本文だけを書き出し、plan の Global Constraints は落ちる」docs/TEMPLATE_LEARNINGS.md:237。PROCESS.md:108 は今も「implementer と reviewer に渡るのは plan の Global Constraints と task 本文だけ」（再読済）
- 具体例: 守った = controller が Global Constraints を別ファイルにして dispatch ごとに渡し、ERP の §13.8 の規則が reviewer に届く／破った = plan に写しただけで task-brief だけを渡し、移した規則が子に届かない（赤にならない）
- 正本: 上流レビュー 2026-09-26#5（オーナー採用済み・未反映）。記録された変更意図が PROCESS §2.2 側を指す
- 修正: docs/MIGRATE_v4.md:210-211 書き換え＋1 行（「controller が dispatch のたびに別に渡す」と出典）。**済み**。PROCESS §2.2 への反映（#5）は本改訂の範囲外で、オーナー判断に残す

### R-02 S3 の vault の書き込みが commit されない
- 事実: S3 の操作 1 は vault に書く（移した規則・参照の張り替え）、§0.9 は S3 で ADR を足す。締めは「コード repo を commit する」だけだった docs/MIGRATE_v4.md:227（再読済）
- 具体例: 守った = ERP S3 はコード `7a76a65` と vault `06c84e2` の 2 本／破った = vault の §13 と ADR が未 commit のまま `/clear` され、次の段階の適用済み判定（コード側だけを見る）は S3 済みと判定する
- 正本: S3 の操作（書く箇所）に締めを合わせる
- 修正: docs/MIGRATE_v4.md:227-228 書き換え（+1 行）。**済み**

### R-03 pointer の固有の欄が文書の規則に載っていない
- 事実: pointer.template.md:80 に `<!-- local:start … -->`。POINTER_CLAUDE.md:64-72 の「書く」に該当項目が無く、PROCESS.md:499 は「コード repo の `CLAUDE.md` に規約を書き足さない（pointer 専用・STD-F）」（再読済）
- 具体例: 守った = 欄には「再開せよ <トラック> は vault の NEXT_SESSION.md」のような vault を指す数行だけ／破った = 欄に規則の本文を書き、pointer が肥大する（POINTER_CLAUDE.md:59-60 の「小さく安定させる」に反する）
- 正本: PROCESS §8.1（規約を書き足さない）。欄は道しるべだけ
- 修正: POINTER_CLAUDE.md:73 に 1 行追加（「書く」に固有の道しるべ・規約の本文は書かない・置き換えるときも残す）。**済み**。代わりに消すもの: なし（欄の注記が POINTER_CLAUDE の 1 行と同じことを言うが、pointer を置き換える人が読むのは pointer 側なので残す）

### R-04 「この節だけを上書き」と MASTER のほかの編集
- 事実: 「移行のセッションはこの節だけを上書きする（… 例外は S3 の参照の張り替え）」docs/MIGRATE_v4.md:89（改訂前）。S1 は「未解決事項」に書き、S2 の 5 は文書一覧・ROLE_BINDING の参照・`template_version` を直す（再読済）
- 具体例: 守った = 「現在地」の中はトラックの節に触れず、文書一覧は S2 の 5 のとおり直す／破った = 例外が S3 だけと読み、S2 の 5 を飛ばす
- 正本: 各段階の操作（名指し）
- 修正: docs/MIGRATE_v4.md:89 書き換え（「『現在地』の中では」＋「ほかは操作が名指しした所だけ」）。**済み**

### R-05 S5 の `<工程の層>` が未定義
- 事実: S5 は `git diff --stat <tag> -- <工程の層>` に出るのが `specs/`・`plans/`… だけと書いていたが、vault の戻し方は `PROCESS.md` だけに当てる（`specs/`・`plans/` は当てたパスに入らない）docs/MIGRATE_v4.md:257-258（改訂前・再読済）
- 具体例: 守った = コードは当てたパスの差が `.opencode/agent/sdd-*.md` 3 本だけ（ERP の clone で実測）／破った = vault で `specs/` が差に出ないのを「戻っていない」と読む
- 正本: 「戻し方」の表のコマンド（当てるパス）
- 修正: docs/MIGRATE_v4.md:258-260 書き換え（「当てたパス」と定義、期待値をコードの例に）。**済み**

### R-06 データ越境の「送り先を示す」
- 事実: 「PROCESS §2.2 のデータ越境の自己点検に従い、子の送り先をオーナーに示すこと」docs/MIGRATE_v4.md:239（改訂前）。PROCESS.md:111-119 は匿名化かローカルの格への切り替えで、「示す」は無い（再読済）
- 具体例: 守った = plan を書く前に自己点検をかけ、ERP の「claude-code の子で回す」をオーナーに確かめる／破った = §2.2 に無い手順を §2.2 のものと読み、匿名化を飛ばす
- 正本: PROCESS §2.2
- 修正: docs/MIGRATE_v4.md:241 書き換え（点検を plan の前にかけ、格をオーナーに確かめる）。**済み**

### R-07 S0 の適用済み判定のタグ名
- 事実: 「両方に、このプロジェクトの `pre-v4` タグがある」docs/MIGRATE_v4.md:98（改訂前）と、S0 の 4 の vault のタグ `<name>-pre-v4`（再読済）
- 具体例: 守った = `proj-erp_mono_repo-pre-v4` を見る／破った = vault で `pre-v4` を探して無いと判定し、S0 をやり直す（タグの作成で失敗する）
- 正本: S0 の 4 のコマンド
- 修正: docs/MIGRATE_v4.md:98 書き換え。**済み**

### R-08 CHANGELOG の件数
- 事実: 「直し案 38 件を 1 件ずつ採否を決めて入れた」CHANGELOG.md:14（改訂前）。採否の表では S4-4・S4-5 が「採らない」（再読済）
- 具体例: 守った = 「36 件を入れた」／破った = 読み手が不採用の 2 件も本書にあると探す
- 正本: docs/MIGRATE_v4_FEEDBACK_2026-09-27.md の表
- 修正: CHANGELOG.md:14 書き換え。**済み**

## 文書別の要約提案

| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| docs/MIGRATE_v4.md | 288 | §0 の規則 9 つ／各段階の適用済み判定・操作・締め／戻し方（工程の層だけ） | 0（改訂前 203 行から 85 行増。増分は直し案の本文で、重複は無い。§0.9 の表が各段階の「どこに書くか」を束ねている） |
| scripts/pointer.template.md | 81 | 変更は空の欄 2 行だけ | 0 |

## 優先 3 件

1. R-01（沈黙 × 委譲時）: MIGRATE 側は直した。根は PROCESS §2.2 の 108 行目で、上流レビュー #5 の反映待ち
2. R-02（沈黙 × 稀）: 直した
3. R-03（毎セッション読まれる pointer の規則の整合）: 直した

## 台帳の数

主題 約 30（数え直していない） / 重複 0 / 矛盾 7 / 観測不能 1 / 値の散在 0
前回の記録: MIGRATE_v4 を対象にした記録は無い。pointer の前回指摘 R-06（DESIGN_REVIEW_2026-09-25_promote-review、`AI/Lessons` を引く）は解消のまま（pointer.template.md:35）

## 判定

8 件とも本改訂の中で直した。残るのは R-01 の根（PROCESS §2.2 の 1 行、#5）で、MIGRATE は自前で出典を持つので active を止めない。
直し案の検証は、S0 の差分コマンド（ERP の pre-v4 の数と一致）と戻し方（ERP コードの clone）で実測した。vault の戻し方は読むだけの確認で、2 件目の移行の S5 が最初の実走になる。
→ `status: active` にしてよい。
