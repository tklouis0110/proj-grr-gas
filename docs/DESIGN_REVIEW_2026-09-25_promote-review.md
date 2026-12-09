# 設計レビュー — 2026-09-25 promote-review（上流レビュー）

対象: template main 7fd9245..34502f1 で変えた規約文書（`.claude/skills/promote-review/SKILL.md`、PROCESS.md §7・§10、LEARNINGS.md「使い方」、CHANGELOG.md 未リリース節）、
vault 6199c9c で変えた文書（AGENTS.md「全プロジェクト共通の計画学習」、`AI/Knowledge/00_Knowledge_MOC.md`、`AI/Lessons/_PROMOTION_LEDGER.md` の見出し）、
それらを参照する文書（PROCESS §2.1・§3.2・§6.4 G4、`scripts/pointer.template.md`、`.claude/agents/vault-search.md`、design-review スキル）。
入力: SDD の ledger（docs/superpowers/plans/2026-09-25-promote-review.ledger.md の `Finishing:` 行）と、GREEN の気づき 6 点（docs/superpowers/plans/2026-09-25-promote-review.baseline.md 末尾）。

読者: SKILL.md = オーナーが上流レビューを呼んだセッション（人が起動したときだけ）／PROCESS §7・§10、pointer = 毎セッションの controller／LEARNINGS.md（雛形）= 各プロジェクトで追記する controller／vault AGENTS.md = vault で起動した全セッション／MOC = vault-search の入口。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 |
|---|---|---|---|---|
| R-01 | 観測可能性 | 沈黙 × 毎回 | SKILL.md:121 | vault に書いたパスの差分確認に `-C <vault>` が無く、template から打つと空で通る |
| R-02 | 矛盾 | 沈黙 × 毎回 | SKILL.md:70 | (c) は 1 プロジェクト由来なので「繰り返しの多さ」で並べると上位に来ず、出ないまま残る |
| R-03 | 冗長 | 手間 × 毎回 | SKILL.md:65 | 候補ごとの vault-search が (b) の grep と重なり、GREEN で 5 本とも 12 ターンの上限に当たった |
| R-04 | 矛盾 | 沈黙 × 稀（初回） | SKILL.md:63 / :61 | 「AI/Lessons に同じ学びがあるものは候補にしない」と (d)（AI/Lessons 内の週次レビューの採用候補）がぶつかる |
| R-05 | 矛盾 | 沈黙 × 稀 | SKILL.md:63 / :113 | 差分から拾い直した (b) が新しい ID を取り、持ち越しの ID と重複して保留の回数が数え直しになる |
| R-06 | 重複 | 手間 × 委譲時 | scripts/pointer.template.md:35 | pointer は「LEARNINGS を引く」だけで、PROCESS §10 の「LEARNINGS と `AI/Lessons`」と食い違う |
| R-07 | 矛盾 | 手間 × 稀 | SKILL.md:135 | よくある失敗の表が「(b) の残り」だけを未提示にしていて、手順 6（(b)・(d)）と食い違う |
| R-08 | 観測可能性 | 手間 × 稀 | SKILL.md:113 | 「最大の番号の次」が 1 つの番号に読め、1 回で複数の ID を振るときの数え方が決まらない |

## 指摘

### R-01 vault の差分確認に `-C <vault>` が無い
- 事実: 「書いたパスは `git diff -- <パス>` で自分の変更だけか確かめる」SKILL.md:121。起動は template（SKILL.md:30）で、台帳・MOC・Lessons は vault のパス（再読済）
- 具体例: 守った場合 = `git -C <vault> diff -- AI/Lessons/_PROMOTION_LEDGER.md` で他セッションの行が見える / 破った場合 = template で `git diff -- AI/Lessons/_PROMOTION_LEDGER.md` を打つとパスが無いので空が返り、他セッションの編集を巻き込んだまま commit する
- 正本: SKILL.md:121（ここだけが持つ）
- 修正: SKILL.md:121 を「書いたパスは vault なら `git -C <vault> diff -- <パス>`、template なら `git diff -- <パス>` で…」に（書き換え ±0 行）

### R-02 (c) が並べ方で上位に来ない
- 事実: 「並べ方: 持ち越しの保留 → 繰り返しの多さ（プロジェクト数 × 回数）→ 損の大きさ…」SKILL.md:70。(c) は template 自身の試行の記録（SKILL.md:60）で、プロジェクト数は常に 1（再読済）
- 具体例: 守った場合 = template の反映候補「承認前の dry-run」が、損の大きさで他の候補と並んで出る / 破った場合 = GREEN で (c) の 6 件はすべて「1 プロジェクトの記録なので下位」になり、印から毎回拾い直されるのに一度も出ない
- 正本: SKILL.md:70
- 修正: SKILL.md:70 の末尾に「(c) は 1 プロジェクト由来でも全体に効くので、繰り返しの多さを飛ばし、損の大きさから並べる」を足す（書き換え +0 行。数値は足さない）

### R-03 候補ごとの vault-search が (b) の grep と重なる
- 事実: 「vault-search は、選んだ候補ごとに他プロジェクトの同種の事象を引くのに使う」SKILL.md:65。(b) では「他プロジェクトの LEARNINGS をこのセッションが grep で引いて確かめる」SKILL.md:59。vault-search は `maxTurns: 12`（.claude/agents/vault-search.md:5）（再読済）
- 具体例: 守った場合 = (b) の grep で当たった他プロジェクトの行から「これがあればこうだった」を作り、当たりが無いときだけ vault-search で広く引く / 破った場合 = GREEN で 5 本とも 12 ターンで止まり、SendMessage で報告を出させる手間が 5 回かかった（baseline.md GREEN 節）
- 正本: SKILL.md:59（grep はセッションが持つ）
- 修正: SKILL.md:65 を「「これがあればこうだった」の材料は、まず (b) の grep で当たった他プロジェクトの行から取る。当たりが無いときだけ、選んだ候補について vault-search で広く引く（PROCESS §10 と同じ使い方）」に（書き換え ±0 行）

### R-04 除外規則と (d) がぶつかる
- 事実: 「vault `AI/Lessons`・`AI/Decisions` に同じ学びがあるもの（…）」を候補にしない SKILL.md:63。(d) は「vault `AI/Lessons/implementation-plan-feedback.md` の「採用候補」」SKILL.md:61（再読済）
- 具体例: 守った場合 = 週次レビューの観測は蒸留済みと見なさず、(d) を候補にできる / 破った場合 = 字義どおりに読むと (d) は全件が除外に当たる（GREEN の子は解釈で回避した）
- 正本: SKILL.md:61（(d) は初回の入力と spec §3 で決めた）
- 修正: SKILL.md:63 の除外を「vault `AI/Lessons`（週次レビューの記録 `implementation-plan-feedback.md` を除く）・`AI/Decisions` に同じ学びがあるもの」に（書き換え ±0 行）

### R-05 差分から拾い直した候補の ID
- 事実: 「印から拾い直した候補の出典が台帳にあれば、その行の候補 ID を使う」SKILL.md:63（印だけ）。「持ち越しを出すときは前回と同じ ID」SKILL.md:113（再読済）
- 具体例: 守った場合 = 保留中の (b) が次の差分にまた出ても同じ ID で出し、保留の回数が続く / 破った場合 = 新しい ID が振られ、持ち越しと 2 件に割れ、PROCESS §7「上流レビューの保留」の上限が数え直しになる
- 正本: SKILL.md:63
- 修正: SKILL.md:63 の「印から拾い直した候補の出典が…」を「拾った候補（差分・印のどちらからでも）の出典が台帳にあれば、その行の候補 ID を使う」に（書き換え ±0 行）

### R-06 pointer が `AI/Lessons` を引く対象に書いていない
- 事実: 「Review Focus を書く前と不具合調査の着手時に `vault-search` で全プロジェクトの LEARNINGS を引き」scripts/pointer.template.md:35。PROCESS §10 は「全プロジェクトの LEARNINGS と `AI/Lessons` から同種の失敗を引く」PROCESS.md:613（再読済）
- 具体例: 守った場合 = 上流レビューで `AI/Lessons` に上げた学びが次の plan の Review Focus に出る / 破った場合 = pointer だけを読んだ controller が LEARNINGS だけを引く（vault-search の定義は `AI/Lessons` も探すので、vault-search を使えば実害は小さい）
- 正本: PROCESS §10
- 修正: pointer.template.md:35 の「全プロジェクトの LEARNINGS を引き」を「全プロジェクトの LEARNINGS と `AI/Lessons` を引き」に（書き換え ±0 行）

### R-07 よくある失敗の表が (b) だけ
- 事実: 「(b) の残りは台帳に「未提示」で残す」SKILL.md:135。手順 6 は「印の無い候補（(b) と (d)）で出さなかったもの」SKILL.md:115（再読済）
- 具体例: 守った場合 = (d) の残りも未提示で残る / 破った場合 = 表だけを見た session が (d) の残りを残さない
- 正本: SKILL.md:115
- 修正: SKILL.md:135 の「(b) の残り」を「印の無い候補（(b)・(d)）の残り」に（書き換え ±0 行）

### R-08 ID の番号の数え方
- 事実: 「番号は、台帳にあるその日付の最大の番号の次」SKILL.md:113（再読済）
- 具体例: 守った場合 = 1 回で 5 件を出すと #1〜#5 になる / 破った場合 = 台帳への追記は手順 6 なので、字義どおりには全件が同じ番号になる
- 正本: SKILL.md:113
- 修正: 「最大の番号の次」を「最大の番号の次から順に」に（書き換え ±0 行）

## 見送り（観測だけ）

- 「同じ学び」として束ねる基準が無い（GREEN の気づき 3）: 束ね方は 1 枚の出典欄に全部書かれ、オーナーが判断の場で見られる。基準を文にすると規則が増えるだけなので見送る
- 台帳の出典欄が長い（気づき 4）: R-05 の照合に全出典が要る。長さは受け入れる
- `>>` で足す行の行末（気づき 5）: vault の `.gitattributes`（`* text=auto`）が commit 時に LF へそろえる。規則は要らない
- G4 の掃き出しは promote-review を通らずに `AI/Lessons` 等へ書く（LEARNINGS.md:47、PROCESS.md:618）: G4 はオーナーのゲートで、同じ学びの二重提案は SKILL.md:63 の除外（MOC と grep）で防げる
- vault の MOC の「意思決定の索引（Decisions）」が「まだありません」のまま（`AI/Decisions/` に ADR 7 本）: 今回の変更より前からある。SKILL.md:63 は grep も併用するので除外は働く。HANDOFF に観測として残す

## 文書別の要約提案

| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| SKILL.md | 138 | 1 枚の書式／1 枚ずつ判断／差分と印はセッションが読む／台帳の 5 種の行と範囲の行／commit はパス指定 | 0（今回は書き換えのみ） |

## 優先 3 件

オーナーの優先（速度 > トークン > Eval。構造的な安全性は前提）に沿って:
1. R-01 — 他セッションの編集を巻き込む沈黙の穴。1 行で閉じる
2. R-03 — 1 回あたりの時間とトークンに直接効く（GREEN 23 分のうち vault-search の待ちと回収）
3. R-02 — template の反映候補がこの経路では一度も判断されない

## 直したこと（同日、Task 7）

R-01〜R-08 をすべて上の「修正」のとおり直した（どれも行数の変わらない書き換え）。plan の Task 7 は「手間の指摘は削除・参照化で直せるものだけ」としていたが、
8 件とも書き換え ±0 行で、R-03 は 1 回あたりの時間に直接効くので、見送らずに直した。直した後の検査 `node --test "scripts/test/*.test.mjs"` は 21 pass。

## 台帳の数

主題 14 / 重複 1 / 矛盾 5 / 観測不能 2 / 値の散在 0
前回記録（docs/DESIGN_REVIEW_2026-09-23_v4.md）: 対象が v4 全体で、今回の台帳の主題（上流レビュー、`AI/Lessons` を引く経路）と重なる指摘は無い
