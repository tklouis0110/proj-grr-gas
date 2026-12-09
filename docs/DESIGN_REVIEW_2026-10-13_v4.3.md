---
title: design-review — v4.3（MASTER の肥大を止める）
created: 2026-10-13
target: branch v4.3、a807a5d..61547be（MASTER・LEARNINGS・scripts/pointer.template.md・PROCESS §7・docs/APPLY_RELEASE.md・CHANGELOG「未リリース — 2026-10-13」・scripts/README の drift の段落・scripts/drift.mjs）。参照で広げた文書: PROCESS §3.2・§10、POINTER_CLAUDE、START_HERE、README、GLOSSARY、DECISIONS、tasks/_LEDGER、.claude/agents/vault-search
reviewer: claude-opus-5-5（Claude Code、スキル design-review）
related: docs/superpowers/plans/2026-10-13-v4.3-master-slim.md（§0・Global Constraints を変更意図とした）、docs/DESIGN_REVIEW_2026-10-04_apply-release-feedback.md（前回）
---

# design-review — v4.3（MASTER の肥大を止める）

読者: 毎セッションの controller（pointer・MASTER §4/§6）、締めの controller（pointer・LEARNINGS・PROCESS §3.2）、版を当てる controller（APPLY_RELEASE・CHANGELOG の当て札・drift）。
行番号は 61547be のもの。「既知」は最終のコードレビューで出ていた 8 件（台帳で確かめて再掲）。オーナーの困りごとの順: 速度 > トークン > 判定の過剰棄却。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 | 前回 ID |
|---|---|---|---|---|---|
| R-01 | 矛盾 | 沈黙 × 毎セッション | MASTER.md:59・61-63、scripts/pointer.template.md:61 | §4 の規約が「全文を書き換える」節の中にある | — |
| R-02 | 観測不能 | 沈黙 × 毎セッション | PROCESS.md:487-488、CHANGELOG.md:8、scripts/pointer.template.md:61 | §4・§6 の上限は締めで測れず、⚠ を読んで動く人がいない | — |
| R-03 | 矛盾 | 沈黙 × 毎セッション | MASTER.md:81・83、scripts/pointer.template.md:43 | 「作業単位」がセッションと plan の 2 つの意味。却下した案を移す行が決まらない | — |
| R-04 | 矛盾 | 沈黙 × 毎セッション | LEARNINGS.md:15・61・65-77 | 付録がログの後ろにあり、`>>` の追記が付録の下に入る | — |
| R-05 | 矛盾 | 沈黙 × 毎セッション | scripts/pointer.template.md:62 | 既知 1: 締めの 4 の列挙が PROCESS §3.2・LEARNINGS「書く」より狭い | — |
| R-06 | 矛盾 | 沈黙 × 委譲時 | scripts/pointer.template.md:59-60 | 既知 8: 締めの 2 に「却下した案を archive へ」が無い | — |
| R-07 | 観測不能 | 沈黙 × 稀 | docs/APPLY_RELEASE.md:127・136-158 | 当てるとき、MASTER から外した行が残ったかを確かめる手順が無い | — |
| R-08 | 矛盾 | 沈黙 × 稀 | docs/APPLY_RELEASE.md:191・211・224-226 | 戻し方と中断が、追記の文書（LEARNINGS・MASTER_archive）の後からの追記を消す | — |
| R-09 | 矛盾 | 沈黙 × 稀 | CHANGELOG.md:31・34・35、docs/APPLY_RELEASE.md:57-61 | v4.3-2・5・6 は v4.3-7 の行を参照するのに、行ごとに採否できる | — |
| R-10 | 矛盾 | 沈黙 × 稀 | docs/APPLY_RELEASE.md:127・180・224、CHANGELOG.md:30 | 既知 4: §7 を外すとき GLOSSARY へ用語を移す手順が無い | — |
| R-11 | 矛盾 | 沈黙 × 稀 | MASTER.md:117・119 | 既知 2: archive へ移した後の §6 の次の番号の決め方が無い | — |
| R-12 | 矛盾 | 沈黙 × 稀 | MASTER.md:117・123、PROCESS.md:189 | 既知 7: §6 末尾の L2 の引用が新しい §6 の規則と合わない | — |
| R-13 | 値の散在 | 沈黙 × 稀 | LEARNINGS.md:46 | 既知 3: LEARNINGS「使い方」が §7 の値「2 回」を写す | — |
| R-14 | 重複 | 沈黙 × 稀 | DECISIONS.md:139-143 | DECISIONS「今後の判断待ち（未決）」が MASTER §6 と同じ役の 2 つ目の置き場 | — |
| R-15 | 値の散在 | 沈黙 × 稀 | scripts/drift.mjs:231、PROCESS.md:441・487 | drift は template の上限で ⚠ を付けるが、プロジェクトの §7 は自分の値だと読める | — |
| R-16 | 重複 | 手間 × 委譲時 | MASTER.md:33・81、scripts/pointer.template.md:62 | 却下した案を §4・LEARNINGS・archive の 3 か所に書く | — |
| R-17 | 矛盾 | 手間 × 稀 | docs/APPLY_RELEASE.md:126 | 既知 5: 巨大な LEARNINGS の規約の節を全文を読まずに直す方法が無い | — |
| R-18 | 矛盾 | 手間 × 稀 | scripts/drift.mjs:261-262、docs/APPLY_RELEASE.md:40 | 既知 6: drift の ⚠ が「食い違い」と「上限超え」の 2 つの意味になる | — |
| R-19 | 値の散在 | 手間 × 稀 | PROCESS.md:477、scripts/drift.mjs:133、tasks/_LEDGER.md:43 | drift の「task の実測」が PROCESS §7 の読み方と結ばれていない | — |
| R-20 | 重複 | 手間 × 稀 | MASTER.md:54 | 継続セッションの読む範囲を MASTER が再説する | — |

## 指摘

### R-01 §4 の規約が「全文を書き換える」節の中にある

- 事実: MASTER.md:59「セッション終了時にこの節の全文を書き換える。」、MASTER.md:61「長さの上限は PROCESS §7「MASTER §4 の長さ」。超えたら、…」（同じ節の引用。80-81・89-90 の説明行も同じ節の中）（再読済）
- 具体例: 守 = 締めで引用 5 行と各小見出しの説明行を残し、その下だけを書き換える / 破 = 締めで §4 を 1 から書き直して引用が落ち、次から上限・日付見出しの禁止・トラック表が読まれない。v4.3-2〜4 の確かめる行が 0 件になっても、件数は当てるときしか数えないので誰も気づかない（plan:648 は ERP の §4 を作らせるとき「冒頭の引用 5 行」を明示する必要があった）
- 正本: MASTER §4 の引用（plan:648 が引用を残す意図を示す）。pointer:61 の再説は参照にする
- 修正: MASTER.md:59 を「セッション終了時に、この引用と各小見出しの説明の行を残して書き換える」に書き換え（±0）。scripts/pointer.template.md:61 の「（追記しない。長さの上限は PROCESS §7、日付付きの小見出しを足さない）」を「（MASTER §4 冒頭の引用に従う。引用は消さない）」に書き換え（±0、約 15 字減。layout.test.mjs:196 の語を差し替え）

### R-02 §4・§6 の上限は締めで測れず、⚠ を読んで動く人がいない

- 事実: PROCESS.md:487「`scripts/drift.mjs` が超えたものに ⚠ を付ける（FAIL にしない） | ⚠ の件数と、§4 だけでは再開できなかった回数」、CHANGELOG.md:8「版コミットとタグの後に drift を 1 回回す（ほかはオーナーが呼んだとき。…）」（再読済）
- 具体例: 守 = 版の後の TEMPLATE_DRIFT で ERP の現在地に ⚠ → オーナーが ERP の次のセッションに §4 の整理を頼み、古い行が archive へ移る / 破 = 締めの controller は字数を測る手段が無く（pointer:61 は上限を指すだけ）、TEMPLATE_DRIFT も読まない（pointer:23）。§4 は 3,000 字を超えたまま版を重ね、⚠ は誰も動かさない。§6 の「超えたらオーナーと棚卸しする」は 488 行の根拠の列にあって主体も時点も無い。「§4 だけでは再開できなかった回数」は記録先が無く、§7 の差し替えもできない
- 正本: PROCESS §7。読み手はオーナー（Global Constraints「超えても FAIL にしない。drift.mjs の表に ⚠ を付けるだけ」、PROCESS.md:496「観測の主体は人間」）
- 修正: PROCESS.md:487・488 の適用先を「drift の ⚠ はオーナーが見て、そのプロジェクトの次のセッションに §4 の整理（MASTER §4）/ §6 の棚卸しを頼む」に書き換え、488 の根拠の列から「超えたらオーナーと棚卸しする。」を、487 の根拠の列から「§4 だけでは再開できなかった回数」を消す（±0）。pointer:61 の上限の再説は R-01 の修正で消える

### R-03 「作業単位」がセッションと plan の 2 つの意味になり、却下した案を移す行が決まらない

- 事実: scripts/pointer.template.md:43「**1 セッション = 1 つのまとまった作業単位。**」、MASTER.md:81「**今の作業単位に関係するものだけを置く。** 作業単位（plan）を閉じたら、…」（再読済）
- 具体例: 守 = plan A の 3 セッション目でも A の却下した案は §4 に残り、A を閉じたときに A の行だけを移す / 破 = 締めで「作業単位が完了しました」（pointer:49）と報告したセッションが「作業単位を閉じた」と読み、却下した案を全部移す → 同じ plan の次のセッションは archive を読まない（MASTER:33）ので同じ案を再提案する。並行トラック（MASTER:63）では表に plan の列が無く（MASTER:83）、どの行を移すかを決められない
- 正本: plan（MASTER:81 の括弧と CHANGELOG.md:32「plan を閉じたら」が意図。「作業単位 = セッション」は pointer・START_HERE.md:130・PROCESS.md:486 が使い続ける）
- 修正: MASTER.md:81 の「作業単位」を「plan」にする（「**今の plan に関係するものだけを置く。** plan を閉じたら、その plan の行を…」）。MASTER.md:83-84 の表に先頭の列「plan」を足す（±0）。CHANGELOG.md:32 の確かめる行と layout.test.mjs:184 の語を差し替え

### R-04 LEARNINGS の付録がログの後ろにあり、`>>` の追記が付録の下に入る

- 事実: LEARNINGS.md:61「<!-- 以降、新しい項目を下に足す。ここから記録開始。 -->」の後に LEARNINGS.md:65「## 付録: コンテキスト劣化の観測（暫定運用・期限つき）」がファイル末尾まで続く。追記は LEARNINGS.md:15「`>>` / `Add-Content` で行うこと」（再読済）
- 具体例: 守 = 新しい `### 日付 — 見出し` が「## ログ」の下に並ぶ / 破 = `>>` で足した項目がすべて「## 付録」の下（h3 なので付録の子）に入り、LEARNINGS.md:75「この付録ごと削除する」を実行すると、その後ろのログも消える。v4.3 が MASTER で直した (c)（plan:21。§6 の後ろの §7 の下に項目が入った）と同じ形
- 正本: ログの節（LEARNINGS.md:61）
- 修正: LEARNINGS.md:63-77（付録）を「## ログ」（53 行目）の前へ移す（±0）。LEARNINGS.md:75 の「この付録ごと削除する」を「付録の節（見出しから引用まで）を削除する。ログは残す」に書き換え（±0）。既存プロジェクトは付録の後ろにログがあるので、75 行目の書き換えを当て札にする（APPLY_RELEASE.md:126 の直す範囲に「付録」を足す）

### R-05 締めの 4 の列挙が PROCESS §3.2・LEARNINGS「書く」より狭い（既知 1）

- 事実: scripts/pointer.template.md:62「（捨てた案・失敗の原因・環境の事実・ledger の L1 以上の Ruling。無ければ書かない。…」、PROCESS.md:188「…L1 以上のもの、pre-flight の Ruling、`parked` の行を LEARNINGS に 1 行ずつ append」（再読済）
- 具体例: 守 = 判断の「なぜ」だけがあったセッションで LEARNINGS に 1 件 / 破 = 列挙に無いので「無ければ書かない」と読み、判断のなぜ・pre-flight の Ruling・parked（LEARNINGS.md:35-36）を落とす。条件付きにしたので列挙が規則として読まれる
- 正本: LEARNINGS「書く価値があるもの」と PROCESS §3.2
- 修正: scripts/pointer.template.md:62 の括弧の列挙を「（何を書くかは LEARNINGS「書く価値があるもの」と PROCESS §3.2）」に参照化（±0、約 20 字減）

### R-06 締めの 2 に「却下した案を archive へ」が無い（既知 8）

- 事実: MASTER.md:81「作業単位（plan）を閉じたら、行を要約せずに `MASTER_archive.md` へ移す」、scripts/pointer.template.md:60「plan を閉じたら tasks/_LEDGER.md へ task ごとに 1 行 append する」（再読済）
- 具体例: 守 = plan を閉じたセッションの commit に、却下した案のその plan の行の移動が入る / 破 = 締めの 2 だけを実行し、閉じた plan の却下した案が §4 に残り続ける
- 正本: R-16 を採るなら移す規則ごと不要。採らないなら MASTER §4
- 修正: R-16 を採る（±0）。採らないなら scripts/pointer.template.md:60 の末尾に「、却下した案のその plan の行を MASTER_archive へ移す」（±0）

### R-07 当てるとき、MASTER から外した行が残ったかを確かめる手順が無い

- 事実: docs/APPLY_RELEASE.md:127「外す行を要約せず行ごと `MASTER_archive.md`（無ければ作る）へ移す。」、plan:30「外した行がすべて新しい MASTER か `MASTER_archive.md` に残ることを機械で確かめてから commit する」（再読済）
- 具体例: 守 = gantt に v4.3-1 を当て、§7 の下の 86 項目を archive へ移した後、HEAD の MASTER の行がすべて新しい MASTER と archive にあることを数えて欠け 0 / 破 = 手で移すときに数行を要約・取りこぼしても、§3（APPLY_RELEASE.md:136-158 は確かめる行の件数・独自の量・verify だけ）は通る。数える道具は plan の slim.mjs（`$SCRATCH` の一度きり）だけで、次に当てる gantt・sfa には残らない
- 正本: plan の Global Constraints（記録された意図）
- 修正: APPLY_RELEASE の作業用の関数に `kept`（HEAD の MASTER の行の多重集合が、作業ツリーの MASTER と MASTER_archive の行に含まれるかを数える）を 1 行、§3 に「4. MASTER から行を外したら `kept` の欠けが 0」を 1 行足す（+2）。代わりに CHANGELOG.md:26 の 2 文目（APPLY_RELEASE §2.2 の再説）を消す（±0、1 文減）

### R-08 戻し方と中断が、追記の文書（LEARNINGS・MASTER_archive）の後からの追記を消す

- 事実: docs/APPLY_RELEASE.md:191「当てた commit が触った工程の層のパス（当てる先のファイル。DECISIONS は除く）だけを、当てる前の commit から checkout する。」、docs/APPLY_RELEASE.md:213「ADR は消さず（追記の文書から行を消さない）」（再読済）
- 具体例: 守 = v4.3 を戻しても、当てた後に足した LEARNINGS の項目と、archive へ移した §6 の項目は残る / 破 = `checkout <vc>^ -- …/LEARNINGS.md` で当てた後のログが作業ツリーから消え、211 行目の `git rm` で当てた後に archive へ移した項目も消える（1 の `log` で commit は見えるが、「当て直すか」を決めても戻らない）。中断（224-226）も、0 の 4（42 行目）でオーナーが未コミットの変更を残して進めた場合に、その LEARNINGS の追記を restore で消す（226 行目「未コミットの変更が無いことを確かめている」は 0 の 4 より強い）
- 正本: 「追記の文書から行を消さない」（APPLY_RELEASE.md:213、LEARNINGS.md:12）
- 修正: APPLY_RELEASE.md:191・199・207 の「DECISIONS を除く」を「追記の文書（DECISIONS・LEARNINGS・MASTER_archive）を除く」に書き換え、211 行目を「LEARNINGS の規約の節は手で戻し、archive へ移した行は MASTER へ手で戻す（archive は消さない）」に書き換え（±0）。226 行目の括弧を「（0 の 4 でオーナーが残してよいとした未コミットの変更があれば、restore の前に退避する）」に書き換え（±0）

### R-09 v4.3-2・5・6 は v4.3-7 の行を参照するのに、行ごとに採否できる

- 事実: CHANGELOG.md:31「v4.3-2 | §4 の長さの上限（PROCESS §7）、…」、docs/APPLY_RELEASE.md:57「状態は 3 つ。決めるのはオーナー」（行ごとに採る / 既に在る / 採らない）（再読済）
- 具体例: 守 = v4.3-2・5・6 を採るなら v4.3-7 も採る / 破 = v4.3-7 だけを採らないと、MASTER §4（MASTER:61）・入口の締めの 3・LEARNINGS:46 が、そのプロジェクトの PROCESS に無い「MASTER §4 の長さ」「同じ罠の再発」を指したまま残る（refs.test は template しか見ない）
- 正本: CHANGELOG の当て札（依存する変更を 1 行にまとめた前例: v4.1-4、CHANGELOG.md:96）
- 修正: CHANGELOG.md:31・34・35 の内容の列に「（v4.3-7 と一緒に採る）」を足す（±0）

### R-10 §7 を外すとき GLOSSARY へ用語を移す手順が無い（既知 4）

- 事実: CHANGELOG.md:16「MASTER: §7「用語」を除き §6 を最後の節にした（用語は GLOSSARY が持つ）。」、docs/APPLY_RELEASE.md:127 は外す行を archive へ移すことだけを書く（再読済）
- 具体例: 守 = ERP・fs で §7 の用語のうち GLOSSARY に無いものを GLOSSARY に足した（plan:657・720）/ 破 = gantt に v4.3-1 を当て、§7 の用語が起動時に読まれない archive にだけ残る
- 正本: CHANGELOG.md:16 の意図（用語は GLOSSARY）
- 修正: APPLY_RELEASE.md:127 の後に「§7「用語」の行のうち GLOSSARY に無いものは GLOSSARY に足す」（+1）。180 行目の追加のパス、224 行目の restore、CHANGELOG.md:30 の当てる先に GLOSSARY を足す（±0）

### R-11 archive へ移した後の §6 の次の番号の決め方が無い（既知 2）

- 事実: MASTER.md:117「番号は `6-<連番>` で振り、**振り直さない**（…）。新しい項目は本節の末尾に足す。」、MASTER.md:119「…項目は同じ番号のまま原文ごと `MASTER_archive.md` へ移す（要約しない）。」（再読済）
- 具体例: 守 = 6-12 を archive へ移した後の新しい項目は 6-13 / 破 = §6 に見える最大が 6-11 なので新しい項目を 6-12 にし、コード・plan の「6-12」が 2 つの項目を指す
- 正本: MASTER §6
- 修正: MASTER.md:117 に「次の番号は MASTER と MASTER_archive を通じた最大の次」を足す（±0、1 文）

### R-12 §6 末尾の L2 の引用が新しい §6 の規則と合わない（既知 7）

- 事実: MASTER.md:117「新しい項目は本節の末尾に足す。」、MASTER.md:123「> **L2 以上の後退が起きたら、ここに1行のポインタを置く**（…）。」（再読済）
- 具体例: 守 = 6-2 が 6-1 の直後に入る / 破 = 末尾に足した 6-2 が L2 の引用の下に入る（(c) の小さい版）。L2 のポインタは「オーナー確認が要る問い」（MASTER:115）でも番号付きでもない
- 正本: PROCESS §3.2（PROCESS.md:189「L2 以上なら MASTER §6 に1行」が規則の本体）
- 修正: MASTER.md:122-123（空行と引用）を消す（−2）。PROCESS.md:189 を「L2 以上なら MASTER §6 に番号付きの問いを 1 つ（戻り先はオーナーが決める）」に書き換え（±0）

### R-13 LEARNINGS「使い方」が §7 の値「2 回」を写す（既知 3）

- 事実: LEARNINGS.md:46「**同じ罠を 2 回踏んだら、追記ではなく hook・テスト・verify に落とす**（PROCESS §7「同じ罠の再発」）。」、PROCESS.md:472「他の規約文書は本節を参照し、値を写さない。」（再読済）
- 具体例: 守 = §7 を 3 回に差し替えても LEARNINGS は直さずに済む / 破 = §7 だけを差し替え、LEARNINGS の「2 回」が残る
- 正本: PROCESS §7
- 修正: LEARNINGS.md:46 を「**同じ罠を繰り返したら（回数は PROCESS §7「同じ罠の再発」）、追記ではなく hook・テスト・verify に落とす**」に書き換え（±0）。CHANGELOG.md:35 の確かめる行、layout.test.mjs:191、drift.test.mjs:110 の語を差し替え

### R-14 DECISIONS「今後の判断待ち（未決）」が MASTER §6 と同じ役の 2 つ目の置き場

- 事実: DECISIONS.md:141「## 今後の判断待ち（未決）」、MASTER.md:115「仕様上の曖昧さで、**オーナー確認が要るもの**だけを置く。」（再読済）
- 具体例: 守 = オーナーへの問いは MASTER §6 にだけあり、継続セッションが起動時に読む / 破 = 判断待ちを DECISIONS の未決に書き、継続セッションは DECISIONS を読まない（pointer:23）ので問いがオーナーに届かない。v4.3 で §6 の解決先を DECISIONS にしたので（MASTER:116・119）、DECISIONS を開く回が増える
- 正本: MASTER §6（pointer:79・START_HERE:113・MASTER:55 の 3 か所が指す）
- 修正: DECISIONS.md:139-143（区切り・見出し・項目）を消す（−5）

### R-15 drift は template の上限で ⚠ を付けるが、プロジェクトの §7 は自分の値だと読める

- 事実: scripts/drift.mjs:231「limits: limits(git(TEMPLATE, 'show', 'HEAD:PROCESS.md') ?? ''),」、PROCESS.md:441「§7 の暫定閾値が設定済み」（G2 の必達。プロジェクトが §7 の値を持つ）（再読済）
- 具体例: 守 = drift の ⚠ が template の値で付くと、プロジェクトの §7 にも書いてある / 破 = ERP が自分の §7 を 5,000 字に書き換え、drift は 3,000 字で ⚠ を出し続ける。プロジェクトの PROCESS.md:487 は「drift が超えたものに ⚠」としか言わない
- 正本: 実装（plan Task 1 が template の HEAD を意図。TEMPLATE_DRIFT の注記 drift.mjs:262 も「template の」と書く）
- 修正: PROCESS.md:487 の適用先の「`scripts/drift.mjs` が超えたものに ⚠」を「`scripts/drift.mjs` が template の値で ⚠」に書き換え（±0。R-02 と同じセル）

### R-16 却下した案を §4・LEARNINGS・archive の 3 か所に書く

- 事実: MASTER.md:81「作業単位（plan）を閉じたら、行を要約せずに `MASTER_archive.md` へ移す（消さない。vault-search で引ける）。」、scripts/pointer.template.md:62 締めの 4「（捨てた案・失敗の原因・…」（LEARNINGS.md:32「試して**捨てた**案と、捨てた理由 ← 最重要」）（再読済）
- 具体例: 守 = 却下した案は §4（plan の間）と LEARNINGS（締めの 4）に 1 回ずつ書く / 破 = plan を閉じるたびに同じ行を archive にも書く。archive は他プロジェクトから引けない（vault-search は他プロジェクトの LEARNINGS だけを読む。.claude/agents/vault-search.md:54）
- 正本: LEARNINGS（v4.3 の意図は両方にある〔plan:24 と pointer:62〕→ 手順 7 (3): 毎セッション読む pointer が LEARNINGS を指す）
- 修正: MASTER.md:81 の「行を要約せずに `MASTER_archive.md` へ移す（消さない。vault-search で引ける）」を「その plan の行を消す（締めの 4 で LEARNINGS にある）」に、MASTER.md:33 の「閉じた §6・却下した案・§4 の古い部分」から「却下した案・」を消す（±0）。R-06 が不要になる

### R-17 巨大な LEARNINGS の規約の節を全文を読まずに直す方法が無い（既知 5）

- 事実: docs/APPLY_RELEASE.md:126「LEARNINGS はログの部分に触らず、冒頭の規約の節（「書く価値があるもの」「使い方」）だけを直す。」、LEARNINGS.md:15「（Edit で全文を読み込まない）」（再読済）
- 具体例: 守 = `grep -n '^## ログ'` で境を取り、その前だけを切り出して直し、後ろを付け直す / 破 = ERP の 1.3 MB を Edit で開いてトークンを使う、または開くのを避けて当て札を見送る
- 正本: LEARNINGS.md:15（全文を読み込まない）
- 修正: APPLY_RELEASE.md:126 の後に「`grep -n '^## ログ'` の行より前を `head -n` で切り出して直し、`tail -n +<その行>` を付けて `put` で書き戻す」（+1）。R-04 で付録をログの前へ移せば、同じ切り出しで付録も直せる

### R-18 drift の ⚠ が「食い違い」と「上限超え」の 2 つの意味になる（既知 6）

- 事実: scripts/drift.mjs:261「⚠ は、書いてある版が今の版（…）と違うもの。」と :262「⚠ は template の PROCESS §7 の上限（…）を超えたもの。」、docs/APPLY_RELEASE.md:40「その行の「食い違い」が ⚠ なら（…）、止めて報告する」（再読済）
- 具体例: 守 = 現在地の列だけ ⚠ の ERP に版を当て続ける / 破 = 行に ⚠ があるので止めて報告し、当てる作業が止まる
- 正本: 食い違いの ⚠（v4.2 から APPLY_RELEASE §0.3 が読む）
- 修正: drift.mjs:239 の上限超えの印を `⚠` から `超` に、:262 と PROCESS.md:487-488 の文をそれに合わせる（±0）

### R-19 drift の「task の実測」が PROCESS §7 の読み方と結ばれていない

- 事実: PROCESS.md:477「実測 0 件（2026-09-22 時点）。」、scripts/drift.mjs:133「touches: touches.reduce((a, b) => a + b, 0)」（プロジェクトの介入の合計）（再読済）
- 具体例: 守 = drift の task 行が 20 に届いたら §7 を差し替える。撤退条件 ③（PROCESS.md:493「介入が 1 plan で 3 回以上」）を plan ごとに見る / 破 = ERP の試行 3 件があるのに 477 行目は 0 件のまま。介入の合計 6 は「2 plan × 3 回」か「6 plan × 1 回」か分からない。tasks/_LEDGER.md:43 は「20件」を写す（同 27 行目「規約と閾値は PROCESS §5 / §7 が正」に反する）
- 正本: PROCESS §7 冒頭（PROCESS.md:476）
- 修正: PROCESS.md:477 を「件数は drift の「task の実測」」に書き換え（±0）。tasks/_LEDGER.md:43 を消す（−1）。drift.mjs:280 の「介入の合計」の列を消す（−1 列、drift.test の期待値も）

### R-20 継続セッションの読む範囲を MASTER が再説する

- 事実: MASTER.md:54「継続セッションは §4「現在地」と §6「未解決事項」のみ読む。」、MASTER.md:53「読む順・矛盾時の優先はコード repo の pointer `CLAUDE.md`（…）が正。」（pointer.template.md:23 が同じ規則）（再読済）
- 具体例: 守 = 読む範囲を変えるとき pointer だけを直す / 破 = pointer だけを直し、MASTER:54 が古いまま残る（MASTER は当てるとき手で入れるので食い違いやすい）。MASTER:14「§4 と §6 だけ」と :60「ここ（§4）だけ」も言い方が違う
- 正本: pointer（MASTER:53 が自ら正とする）
- 修正: MASTER.md:54 を消す（−1）

## 文書別の要約提案

| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| MASTER.md | 123 | 地図（§2 文書一覧と書式区分）／§4 は残す引用の規則＋ゲート・トラック表・却下した案（plan 列）・環境の事実／§6 は番号付きの問いだけで最後の節 | −3（R-12 −2・R-20 −1） |
| LEARNINGS.md | 77 | 追記の方法／書く・書かない／使い方（条件・機械化は §7 参照・promote-review）／付録（ログの前）／ログ | 0（並べ替え） |
| scripts/pointer.template.md | 84 | vault の場所／読む順／工程／セッション運用／締めの手順 1〜6（MASTER・LEARNINGS の中身は参照） | 0 行（約 35 字減: R-01・R-05） |
| PROCESS.md | 635 | §3.2 回収／§7 の表（新 3 行は適用先に読み手と動き）／§10 引く時点 | −1（R-19） |
| docs/APPLY_RELEASE.md | 228 | 可否 → 採否 → マージと手で入れる（LEARNINGS の切り出し・GLOSSARY）→ 件数・独自の量・行の保存・verify → ADR・commit → 戻し方（追記の文書は除く） | +4（R-07 +2・R-10 +1・R-17 +1） |
| CHANGELOG.md（未リリースの節） | 653 | 何を・なぜ・直さないもの・当て札 8 行（依存は内容の列に） | 0（1 文減: R-07） |
| DECISIONS.md | 160 | STD-A〜K／ADR／G-* | −5（R-14） |
| tasks/_LEDGER.md | 55 | 追記の書式／指標の読み方／台帳 | −1（R-19） |

## 優先 3 件

1. **R-02**（速度・トークン）: v4.3 の狙い（§4 の肥大を止める）が閉じていない。§4 は毎セッション読むので、超えたまま誰も動かなければトークンと再開の時間が元に戻る。直すのは PROCESS §7 の 2 つのセルだけ（±0）
2. **R-01**（トークン）: 同じ狙いを、締めの「全文を書き換える」が黙って崩す。MASTER:59 と pointer:61 の書き換え（±0。毎セッション読む pointer の字数も減る）
3. **R-03**（速度）: 却下した案をセッションごとに外すと同じ案の再提案で時間を失い、外さなければ §4 が膨らむ。MASTER:81・83 の書き換え（±0）

（速度・トークンの外では、gantt・sfa に当てる前に R-07・R-08）

## 台帳の数

主題 59（台帳の行 105）/ 重複 4 / 矛盾 12 / 観測不能 3 / 値の散在 3
前回 4 件のうち 再現 0 / 解消 4 / 消失→再判定 0（前回 R-01〜R-04 は APPLY_RELEASE.md:83-84・117-119・154・172 の現物で修正が残っていることを確かめた）

## 採否（controller、2026-10-13）

F-n は最終の修正の番号（この節と同じ commit、F-1〜F-25）。検査の語と件数は F-23・F-24、CHANGELOG の本文と当て札は F-19〜F-21。

- R-01: 採る（F-1・F-8）
- R-02: 採る（F-10）
- R-03: 採る（F-2。却下した案の表に plan の列）
- R-04: 採る（F-7。既存プロジェクトには当て札 v4.3-6 で「ログは残す」を当てる。APPLY_RELEASE §2.2 の直す範囲に付録を足した）
- R-05: 採る（F-9）
- R-06: R-16 で不要
- R-07: 採る（F-16）。CHANGELOG の 2 文目の削除は採らない（CHANGELOG は履歴）
- R-08: 採る（F-18）
- R-09: 採る（F-19。v4.3-2・5・6 の内容に「v4.3-7 と一緒に採る」）
- R-10: 採る（F-17・F-19）
- R-11: 採る（F-4）
- R-12: 採る（F-4・F-12）
- R-13: 採る（F-6）
- R-14: 採る（新規プロジェクトだけ。当て札にしない）（F-13）
- R-15: 採る（F-10。適用先に「template の値で」）
- R-16: 採る。ただし消す前に LEARNINGS に無ければ書く（F-2・F-3）
- R-17: 採る（F-17。`grep -n` で場所を出し、その行だけを置き換えて `put` で書き戻す）
- R-18: 印は変えず、APPLY_RELEASE §0.3 で読み分ける（F-15）
- R-19: 採る（F-11・F-14・F-22）
- R-20: 採る（F-5。当て札にしない）
