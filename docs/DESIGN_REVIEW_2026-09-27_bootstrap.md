# 設計レビュー — 2026-09-27 BOOTSTRAP（vault AI/Prompts/BOOTSTRAP.md の v4 対応）

対象: vault `AI/Prompts/BOOTSTRAP.md`（v2.1 → v4.0 の改訂、commit 前）。
突合相手: template の PROCESS.md（§2.2・§2.4・§5.3・§6.4・§6.5・§7・§8.3・§10）、`scripts/pointer.template.md`（工程・締め・委譲）、START_HERE.md §1、docs/MIGRATE_v4.md §0.1、DECISIONS STD-K、vault の ROLE_BINDING §8。
読者: BOOTSTRAP = 新規プロジェクトの G0〜G2 を進める controller（人が起動したとき、ゲートごと）／pointer・PROCESS = 毎セッションの controller。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 |
|---|---|---|---|---|
| R-01 | 矛盾 | 沈黙 × 新規プロジェクトごと | BOOTSTRAP.md:107 | Phase 1 で brainstorming を使うと、スキルの流れで spec を書き writing-plans に進み、G0 の前に plan まで行く |
| R-02 | 矛盾 | 沈黙 × ゲート時 | BOOTSTRAP.md:146 | 「検証手段」列を委譲予定のモジュールだけ埋める、と G2 必達の「全行埋まっている」が食い違う |
| R-03 | 矛盾 | 沈黙 × ゲート時 | BOOTSTRAP.md:50 / :151 | 「PROCESS で埋めるのは §7 と §8 だけ」と、§3 の「§2.2 の追加規約を調整する」（G2 必達）がぶつかる |
| R-04 | 値の散在 | 沈黙 × 稀 | BOOTSTRAP.md:207 | `_LEDGER` に「1行」、pointer は「task ごとに 1 行」 |
| R-05 | 値の散在 | 手間 × 稀 | BOOTSTRAP.md:210 | 閾値の見直しの件数「20件」を写している（PROCESS §7 冒頭が正） |
| R-06 | 冗長 | 手間 × 稀 | BOOTSTRAP.md 末尾「共通学習の使い方」 | §5（:203・:211）と同じ 2 点（vault-search で引く・promote-review）を繰り返す |
| R-07 | 矛盾（例示） | 手間 × 稀 | BOOTSTRAP.md:204 | §5 の流れ図が using-git-worktrees を落としている（pointer:31 は含む） |

## 指摘

### R-01 Phase 1 の brainstorming が spec と writing-plans に進む
- 事実: 「brainstorming を発散の道具として使い、成果は文書に着地させる（spec ファイルは作らない）」BOOTSTRAP.md:107。superpowers の brainstorming は architectural の道で spec を書いて writing-plans へ進むのが終端（pointer:31-32 の工程も同じ順）（再読済）
- 具体例: 守った場合 = 発散の結果が PROJECT.md・COMPARISON.md に入り、G-001 を記録して止まる / 破った場合 = スキルの手順に従って `specs/` に spec を書き、writing-plans で plan まで作り、G0 の前に実装の計画が走る
- 正本: BOOTSTRAP（ユーザーの指示はスキルより優先。止まる場所を明記する）
- 修正: :107 を「…成果は文書に着地させる（spec ファイルは作らず、writing-plans にも進まない。G0 で止まる）」に（書き換え ±0 行）

### R-02 「検証手段」列の埋め方
- 事実: 「ARCHITECTURE §4『検証手段』列を、委譲する予定のあるモジュールについて埋める」BOOTSTRAP.md:146。G2 必達は「委譲対象モジュールが M判定を持つ（ARCHITECTURE §4『検証手段』列が**全行**埋まっている。委譲対象外のモジュールは M 以外でよい）」PROCESS.md G2（再読済）
- 具体例: 守った場合 = 全行が埋まり、委譲するものは M、しないものは M+H 等で書かれて G2 を判定できる / 破った場合 = 委譲しないモジュールの行が空のまま G2 を「通過」と記録する
- 正本: PROCESS §6.4 G2（ゲートの正本）
- 修正: :146-147 を「列を全行埋める。委譲する予定のモジュールは M を持つこと（委譲しないモジュールは M 以外でよい）」に（書き換え ±0 行）。旧版から続いていた食い違い

### R-03 PROCESS で埋める節
- 事実: 「PROCESS.md は雛形のまま使う。埋めるのは §7（暫定閾値）と §8（ツール運用）だけ」BOOTSTRAP.md:50。§3 の 5「PROCESS §2.2 の追加規約をこのプロジェクト用に調整する」BOOTSTRAP.md:151 と、G2 必達「§2.2 の追加規約を本プロジェクト用に調整済み」（再読済）
- 具体例: 守った場合 = §2.2 にプロジェクト用の行（Global Constraints に写す PATTERNS・GLOSSARY の行）を足して G2 を判定する / 破った場合 = :50 に従って §2.2 を触らず、G2 必達を満たせない。または :151 に従って触り、:50 に反する
- 正本: PROCESS §6.4 G2（v4 で足した必達）
- 修正: :50 を「埋めるのは §2.2（追加規約のプロジェクト用の行。§3 で）、§7（暫定閾値）、§8（ツール運用）だけ」に（書き換え ±0 行）

### R-04 `_LEDGER` の行の単位
- 事実: 「plans/<plan名>.ledger.md へ回収し（PROCESS §3.2）、tasks/_LEDGER.md に1行」BOOTSTRAP.md:207。pointer は「plan を閉じたら tasks/_LEDGER.md へ task ごとに 1 行 append する」pointer.template.md:57（再読済）
- 具体例: 守った場合 = plan の task 3 件なら 3 行 / 破った場合 = plan 1 本を 1 行にまとめ、§7 の見直し（件数で分布を見る）の母数がずれる
- 正本: pointer（毎セッション読む側。`tasks/_LEDGER.md` 雛形も「1 行 = plan の task 1 件」）
- 修正: :207 の「tasks/_LEDGER.md に1行」を「tasks/_LEDGER.md に task ごとに 1 行」に（書き換え ±0 行）

### R-05 閾値の見直しの件数を写している
- 事実: 「`tasks/_LEDGER.md` が20件たまったら分布を見て」BOOTSTRAP.md:210。PROCESS §7「20 件で `tasks/_LEDGER.md` の分布を見て差し替え」「他の規約文書は本節を参照し、値を写さない」（再読済）
- 具体例: 守った場合 = §7 の件数が変わっても BOOTSTRAP は追従不要 / 破った場合 = §7 を変えたとき BOOTSTRAP だけ 20 のまま残る
- 正本: PROCESS §7
- 修正: :210 を「`tasks/_LEDGER.md` が PROCESS §7 冒頭の件数たまったら」に（書き換え ±0 行）

### R-06 末尾の節が §5 を繰り返す
- 事実: 末尾「共通学習の使い方」の「vault-search で…LEARNINGS と `AI/Lessons` を引き…（PROCESS §10）」「promote-review で判断する」が、§5 の :203 と :211 と同じ（再読済）
- 具体例: 守った場合 = 1 箇所だけ直せば済む / 破った場合 = 片方だけ直して食い違う
- 正本: §5（流れの中にある側）
- 修正: 末尾の節を「単一事例の仮説を確定仕様へ昇格させない。週次の自動集約は 2026-09-25 に停止した」の 2 点だけにする（削除 2 行）

### R-07 流れ図が worktree を落としている
- 事実: §5 の図の「実装」行 BOOTSTRAP.md:204-205 に using-git-worktrees が無い。pointer の工程は「brainstorming → using-git-worktrees → writing-plans → …」pointer.template.md:31（再読済）
- 具体例: 守った場合 = 実装は worktree で行う / 破った場合 = 図だけを見て main で実装する
- 正本: pointer（工程の正と :197 自身が書いている）
- 修正: :204 の実装の行に「worktree を切り（using-git-worktrees）」を足す（書き換え ±0 行）

## 見送り（観測だけ）

- §0 の v2.x・v3.x の行は「§1・§2 はそのまま使う」だが、§1 の注記（spec・plan の置き場、ROLE_BINDING §8）は v4 の話。v2・v3 のプロジェクトが今から Phase 1 に入ることはほぼ無いので、読み替えの規則は足さない
- §3 の 3「失敗経路でも非0を返すことを、壊した写しで1回確かめる」は、上流レビュー 2026-09-26#1（template・未反映）が PROCESS §5.3 に入れる予定の規約と重なる。反映したら BOOTSTRAP 側は §5.3 を指す形に縮める

## 台帳の数

主題 12 / 重複 1 / 矛盾 5（うち例示 1）/ 観測不能 0 / 値の散在 2
前回記録: BOOTSTRAP を対象にした design-review は無い

## 直したこと（同日）

R-01〜R-07 を上の「修正」のとおり直した（書き換え ±0 行 6 件、削除 2 行 1 件）。

## 追記（同日・オーナー指示）

B版の「制約」の「一度に完璧を求めず、各ステップで私に確認しながら進める」を 3 行に置き換えた（A版にも同じ趣旨を 1 行）:
決めるのはオーナーで、AI の推奨は「案」として出し「決定」まで確定として書かない／論点ごとに決める前に具体例（入出力・画面・数値・境界）で確認する／1 回の質問は 1 論点で、「もっと具体的に」と言われたら例で掘り下げる。
理由: superpowers の brainstorming は推奨と承認へ早めに収束させる作りで、具体例の確認が薄いまま決まりやすい（オーナーの観察）。
既存の「確定判断は DECISIONS.md、未解決は MASTER『未解決事項』へ」（BOOTSTRAP §1）と同じ向きで、衝突は無い。
