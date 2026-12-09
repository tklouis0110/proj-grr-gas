# 設計レビュー — 2026-09-27 上流レビュー 2026-09-26#1・#5・#14 の PROCESS への反映（0878976）

対象: template 0878976（PROCESS §2.2 に「Global Constraints は task-brief と別のファイルで渡す」と dry-run の自己点検 3 項目、§5.3 に「新しく足す検査は壊した写しで狙った理由の赤を確かめる」、pointer・MIGRATE_v4・scripts/README の追従）。
突合相手: PROCESS の他の節（§2.2 の既存行・§3.2・§7）、pointer、vault の BOOTSTRAP（§3・§4）、promote-review の SKILL.md、docs/TEMPLATE_LEARNINGS.md の 2026-09-26#1・#5・#14 と 2026-09-27 の節、CHANGELOG 未リリース節、scripts/test。
読者: PROCESS §2.2・§5.3 = plan を書く controller（plan ごと）／pointer = 毎セッション／BOOTSTRAP = 新規プロジェクトの G2 を進める controller。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 |
|---|---|---|---|---|
| R-01 | 観測可能性 | 沈黙 × 稀 | CHANGELOG.md「未リリース — 2026-09-25」 | 配布する PROCESS と pointer の規約が変わったのに、CHANGELOG に記録が無い |
| R-02 | 重複 | 手間 × 稀 | vault AI/Prompts/BOOTSTRAP.md:151 | 「失敗経路でも非0を返すことを、壊した写しで1回確かめる」が、PROCESS §5.3 の新しい規約と同じことを別の言葉で持つ |
| R-03 | 矛盾（不足） | 手間 × 稀 | vault AI/Prompts/BOOTSTRAP.md:193 | 「子に渡るのは plan の Global Constraints と task 本文だけ」に、§2.2 で足した「別のファイルで渡す」が無い |

## 指摘

### R-01 CHANGELOG に記録が無い
- 事実: PROCESS §2.2 に「**Global Constraints は task-brief と別のファイルにし、dispatch のたびに implementer と reviewer の両方に渡す。**」PROCESS.md:109、§5.3 に「**新しく足す検査（テスト・ガード・照合・judge）は、壊した写しで 1 回、狙った理由で赤になることを確かめる。**」PROCESS.md:276。CHANGELOG の「未リリース — 2026-09-25」の項目にこの変更が無い（再読済）
- 具体例: 守った場合 = 次の版タグのとき、新規プロジェクトの挙動が変わる点を CHANGELOG から拾える / 破った場合 = 版を切るとき記録から漏れ、既存プロジェクトへ下ろす差分（promote-review spec §10 の「下ろす経路」）の材料からも落ちる
- 正本: CHANGELOG（版履歴の単一ソース）
- 修正: 「未リリース — 2026-09-25」に 1 項目を追加（+2 行）。代わりに消すものは無い（記録の追加）

### R-02 BOOTSTRAP が §5.3 と同じことを別の言葉で持つ
- 事実: 「全て成功で exit 0、1つでも失敗で非0。失敗経路でも非0を返すことを、壊した写しで1回確かめる」BOOTSTRAP.md:151。PROCESS §5.3 は「新しく足す検査…は、壊した写しで 1 回、狙った理由で赤になることを確かめる」PROCESS.md:276（再読済）
- 具体例: 守った場合 = §5.3 の書き方（Run:／Expected: を 1 組、ledger にコマンドと終了コード）が G2 の verify.sh にも当たる / 破った場合 = BOOTSTRAP の短い言い方だけに従い、ledger に証拠が残らない
- 正本: PROCESS §5.3（2026-09-27 のレビューで「反映したら BOOTSTRAP 側は §5.3 を指す形に縮める」と決めていた。docs/DESIGN_REVIEW_2026-09-27_bootstrap.md 見送り）
- 修正: BOOTSTRAP.md:151 を「全て成功で exit 0、1つでも失敗で非0。verify.sh も新しく足す検査なので、PROCESS §5.3 のとおり壊した写しで赤を確かめる」に（書き換え ±0 行）

### R-03 BOOTSTRAP の「子に渡るもの」に渡し方が無い
- 事実: 「子に渡るのは plan の Global Constraints と task 本文だけ（PROCESS §2.2）」BOOTSTRAP.md:193。§2.2 は同じ文の次に「Global Constraints は task-brief と別のファイルにし、dispatch のたびに…渡す」PROCESS.md:109（再読済）
- 具体例: 守った場合 = G2 の後の最初の SDD で、controller が Global Constraints を別のファイルにして渡す / 破った場合 = BOOTSTRAP だけを見た controller が task-brief だけを渡し、子に制約が届かない（pointer:34 にも書いてあるので実害は小さい）
- 正本: PROCESS §2.2
- 修正: BOOTSTRAP.md:193 の末尾に「task-brief には載らないので、別のファイルにして dispatch のたびに渡す」を足す（書き換え ±0 行）

## 見送り（観測だけ）

- PROCESS.md:110「superpowers の `task-brief` は task の節しか書き出さず、reviewer の雛形の `[GLOBAL_CONSTRAINTS]` は任意の欄で、implementer の雛形には欄が無い」は superpowers 6.4.1 の振る舞いの説明で、版が変わると古くなる。scripts/README.md:224 の superpowers の行に「task-brief が Global Constraints を載せるようになったら §2.2 の 1 行を外す」があるので、見直しの契機はある
- dry-run の置き場所（実装と同じ隔離の中で回す。TEMPLATE_LEARNINGS 2026-09-27 の反映候補 1）は、MIGRATE_v4 S4（docs/MIGRATE_v4.md:243）には入ったが PROCESS §2.2 には入っていない。候補 1 の採否は上流レビューの (c) で決める（HANDOFF 2026-09-27 追記の「次にやること」3）
- scripts/test に §2.2・§5.3 の新しい行を固定する検査は足さない（オーナーの決まり: 検出器は二度目に壊れてから）
- docs/TEMPLATE_LEARNINGS.md の 2026-09-26#1・#5・#14 の節の見出しは「上流レビューで採用・未反映」のまま。反映の状態は vault の台帳（`AI/Lessons/_PROMOTION_LEDGER.md`）の「反映」の行が正で、promote-review は「上流レビューで採用」の節を候補にしない

## 台帳の数

主題 7 / 重複 1 / 矛盾 1 / 観測不能 1 / 値の散在 0
前回記録（docs/DESIGN_REVIEW_2026-09-27_bootstrap.md）: 見送り 2 件のうち、「§3 の 3 が §5.3 と重なる」は今回 R-02 として解消、「§0 の v2.x・v3.x の読み替え」は対象外（今回の台帳に無い）

## 直したこと（同日）

R-01〜R-03 を上の「修正」のとおり直した。

## 追記（同日・別セッション）— dry-run の置き場所をオーナー判断で入れた

- 上の「見送り」の 2 点目（dry-run は実装と同じ隔離の中で回す。TEMPLATE_LEARNINGS 2026-09-27 の反映候補 1）は、オーナーが 2026-09-27 に「今回入れる」と決めた
- 事実: §2.2 の「使い捨ての worktree に当てて」は、ERP S4 で欠陥を拾えなかった置き場所（scratch の worktree・素の bash）を許していた。MIGRATE S4 は「実装と同じ隔離の中で」で、2 本が食い違っていた（沈黙 × 委譲時）
- 修正: PROCESS.md:115 の 1 項目目に「worktree は実装と同じ隔離の中に置く（Claude Code なら EnterWorktree した worktree）」を足した（±0 行）。MIGRATE S4 の 1 は §2.2 の参照にし、ERP で拒否された形の例だけを残した（−1 行）
- 見送り（観測不能）: Global Constraints を別に渡したかは、dispatch の後に ledger にも plan にも残らない（PROCESS.md:109）。機械化は superpowers の本文に手を入れることになる（STD-K）ので、reviewer の報告が Global Constraints を引いているかで見る
