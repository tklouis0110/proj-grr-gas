---
title: MIGRATE_v4 — ERP の本移行で出た直し案の採否
created: 2026-09-27
source: C:\Dev\scratch\prompts-20260922\P14.result.md（各節「MIGRATE_v4 の直し案」S0〜S5、S4「TEMPLATE_LEARNINGS 用の文案」）
facts: vault projects/proj-erp_mono_repo/LEARNINGS.md #v4-migration-s0〜s5、MASTER §4「v4 移行」（読むだけ）
---

# MIGRATE_v4 — ERP の本移行（S0〜S5・2026-09-25〜27）で出た直し案の採否

入力の直し案 38 件と TEMPLATE_LEARNINGS 用の文案 5 件を、1 件ずつ採否を決めた。行番号は改訂前の MIGRATE_v4（`71a512f`）のもの。
「反映先」の § は改訂後の MIGRATE_v4。

## 確かめたこと（このセッションで実測）

- **S0-2 の新しいコマンド**: ERP vault の `proj-erp_mono_repo-pre-v4:…/PROCESS.md`（844 行）と template の全タグを index 同士で比べた。
  v2.3 233・v2.4 268・v2.4.1 253・v2.5 288・v3.0 455・v3.0.4 495・v4.0 667 で、ERP の S0 の記録と一致（v2.0 303・v2.1 284・v2.2 244 も出る）。
  BOM の落とし方（`sed '1s/^\xEF\xBB\xBF//'`）で PATTERNS.md の `template_version: v1.5` が取れた
- **新しい戻し方（工程の層だけ）**: ERP コード repo のローカル clone（scratchpad）の捨てるブランチで
  `git checkout pre-v4 -- CLAUDE.md AGENTS.md .gitignore .claude .codex .opencode` → タグとの差は `.opencode/agent/sdd-*.md` 3 本だけ、
  工程の層の外の差は 0、G760 の訂正（`b2a2ee1`・`56db211`、`data/` 16 本）は残った。当てる前の `git log pre-v4..HEAD -- <工程の層>` は移行の `7a76a65` だけ。
  vault は読むだけで確かめた: `git log proj-erp_mono_repo-pre-v4..HEAD -- projects/proj-erp_mono_repo/PROCESS.md` は移行の 2 本（`e940f4c`・`06c84e2`）だけ

## 採否

| ID | 元（行） | 直し案（要旨） | 採否 | 反映先・理由 |
|---|---|---|---|---|
| S0-1 | L77 | frontmatter は先頭の UTF-8 BOM を落として読む | 採る | S0 の 1 |
| S0-2 | L80-84 | 作業ツリーでなく index 同士で比べる | 採る | S0 の 2。全タグを回すループにした（S0-3 の「全タグと比べる」を同じコマンドで出す） |
| S0-3 | L78・L86 | 「主な文書」は PROCESS だけ。版の当否は全タグ中の最小か。内容の文書は測らない | 採る | S0 の 2。ERP のオーナー判断（§0.4-1 案1）を既定にした。「半分を超える」も残した（最小でも差が大きければ三方向の base として弱い） |
| S0-4 | L87 | MASTER 現在地の各節が指す次の作業と、契約の無い計画文書も列挙する | 採る | S0 の 3 |
| S0-5 | L96 | 現在地に「v4 移行」節を立て、移行のセッションはその節だけを上書きする | 採る | S0 の 5・§0.9。§0.2 の「MASTER『現在地』を更新」も同じ節に揃えた |
| S0-6 | L113 | 契約が無いものは MASTER §6 に行き先を書く | 採る | S1 の表の下。「§6」でなく template の見出し名「未解決事項」で書いた |
| S0-7 | L128-132 | 独自の節が theirs の節番号と衝突したら §0.4 で報告する | 採る | S2 の 1（「衝突する」に数える 3 つの 1 番目） |
| S0-8 | L157-158 | `.opencode/agent/pipeline-*.md` を明記する | 採る | S3 の 3。「`.codex/`・`.opencode/` の同類（例 …）」とした（`.codex/` に同類があるプロジェクトもあり得る） |
| S0-9 | L158 | 追跡済みの `.handoff/` は消さない。消すのは未追跡の残骸だけ | 採る | S3 の 3 |
| S0-10 | L88-95・L192-198 | 並行トラックがあると `checkout pre-v4 -- .` はタグの後の作業まで戻す。revert か工程の層だけ checkout に替え、S5 もその形で確かめる | 採る（工程の層だけ checkout） | 「戻し方」と S5 の 1。revert は採らない: ERP の S2・S3 の vault commit は DECISIONS（ADR-082・083）・LEARNINGS・LEDGER の追記を含み、revert すると追記の文書から行が消える（追記のみの規約に反する）。ERP の clone で実測して確かめた（上） |
| S1-1 | L113 | `parked` の行は宣言の列を契約から写し、実測の列は `-` | 採る | S1 の表。「gate・宣言L・判定・executor」とは列挙しなかった（S1 の時点の LEDGER は移行前の列で、プロジェクトごとに違う） |
| S1-2 | L118 | 「未解決事項」は移行が閉じるまで残す。判断を DECISIONS にも写すか決めておく | 採る | S1 の締め・§0.9。DECISIONS へは S2 で ADR 1 本（S2-9 と合わせた） |
| S1-3 | L100・L118 | 答えが空欄・プレースホルダなら書かずに聞く | 採る | §0.7（新設）。S3 の「＋3 点の本文が届かない」も同じ形なので、段階を問わない規則にした |
| S2-1 | L128-131 | 古い役割モデルの語の食い違いも衝突に数える。独自の節は逐語で移し書き直しは別作業。「同じ」の根拠を記録させる | 採る | S2 の 1。逐語で移すのは「既定の案」とし、§0.4 の報告は残した（オーナーが今書き直すほうを選べるように） |
| S2-2 | L131 | 節番号の逸脱はプロジェクトの ADR が決めていることがある。ADR を添え、theirs を採るなら Superseded | 採る | §0.4 の末尾（S2 に限らない） |
| S2-3 | L132 | 追加は 1 行、置き換えは 2 行と数える | 採る | S2 の 1 の検証 |
| S2-4 | L133 | STD-K は「ファイルの末尾」か「STD の並びの末尾」か明記 | 採る（ファイルの末尾） | S2 の 2。DECISIONS は追記の文書で、ERP のオーナー判断もファイルの末尾 |
| S2-5 | L135 | LEDGER が自前の列体系の切り替え規約を持つならそれに従う | 採る | S2 の 3 |
| S2-6 | L136 | `plans/` が既にあれば無いものだけ作る。`.gitkeep` を置く | 採る | S2 の 4 |
| S2-7 | L137 | `<src>` の MASTER に `specs/` の行が無い。template に足すか本書に文言を書く | 採る（template に足す） | template `MASTER.md` の文書一覧に `specs/` の行（ERP と同じ「派生物」）。`new-project.ps1` は `specs/` を作るのに一覧に無かった。新規プロジェクトにも効く（CHANGELOG） |
| S2-8 | L137・L154 | 節番号を動かしたら参照の一覧を S2 で作り、張り替えは S3 で入口と一緒に。S2〜S3 はほかのセッションを止める | 採る | S2 の 1（一覧）・S3 の 1（張り替え）・§0.8（新設。止めること） |
| S2-9 | 新規 | S0〜S2 のオーナー判断は S2 で STD-K と一緒に ADR 1 本にまとめる | 採る | S2 の 2・§0.9。S3 の判断は ERP の ADR-083 にならい ADR をもう 1 本 |
| S3-1 | L154-155 | 移し先が読まれる場面を確かめる。足りなければ pointer に印で囲んだ固有の節、Global Constraints へ写す規則を PROCESS に | 採る | S3 の 1 |
| S3-2 | L155 | pointer と逆のことを言う行は、行き先を聞く前に §0.4 で報告する | 採る | S3 の 1 |
| S3-3 | L154 | `pointer.template.md` に固有の道しるべの欄（`<!-- local:start/end -->`）と「置き換えるときも残す」の注記 | 採る | `scripts/pointer.template.md` の末尾に空の欄。新規プロジェクトにも入る（CHANGELOG）。ERP の `erp-local` の印はそのままでよい（本書は印の名前に依存しない） |
| S3-4 | L159 | verify.md は `<src>` を土台に、測って直した差だけを足す。置き換える前に diff | 採る | S3 の 4 |
| S3-5 | L161 | 書き換えの前に pre-v4 と同じ HEAD で 1 回走らせ、同じ環境変数で比べる。並行セッションに verify を走らせない | 採る | S3 の 5 |
| S3-6 | L157-158 | 外すファイルを参照している文書を grep で拾う | 採る | S3 の 3 |
| S3-7 | 新規 | S2・S3 の間に開いていたセッションは再開せず新しく始める、と締めに書く | 採る | S3 の締め |
| S4-1 | L174 | 選ぶ前に、他トラックの持ち物か・製品型番が載るか（データ越境）を確かめる | 採る | S4 の 1。データ越境は新しい規則を足さず PROCESS §2.2 の自己点検を指した |
| S4-2 | L175 | 承認前に plan の Run 行を EnterWorktree した worktree の中で 1 回ずつ走らせる | 採る | S4 の 1。移行に限らない学びなので TEMPLATE_LEARNINGS にも書き、PROCESS §2.2 への一般化は上流レビューの候補にした |
| S4-3 | L176 | LEDGER は task ごとに 1 行 | 採る | S4 の 2（LEDGER の定義・pointer の締めの手順と揃った） |
| S4-4 | 新規 | 引用内改行を持つ追跡 CSV は fresh な checkout・merge でバイトが変わる | 採らない（本書には） | 移行の手順ではなく、生成物を md5 で固定する repo 一般の罠で、ERP のデータの形に依る。TEMPLATE_LEARNINGS に記録した |
| S4-5 | 新規 | オーナーが implementer を中断したら、差分を捨てて BASE に戻し Ruling を書いて出し直す | 採らない（本書には） | 移行ではなく SDD の運用の穴（superpowers のスキルに人の中断の扱いが無い）。TEMPLATE_LEARNINGS に記録し、PROCESS への一般化は上流レビューの候補にした |
| S5-1 | L183 | clone で main の `.venv` を借りるなら依存ファイルの差 0 を先に確かめる。SKIP を黙って通す子は単体で回す | 一部採る | SKIP の半分は S3 の 5 に入れた（移行前後の verify の比較で同じことが起きる）。`.venv` の半分は採らない: clone して `pre-v4` で verify.sh を回す訓練は ERP で済み、以降の移行では行わない（S5 の 1）。事実は TEMPLATE_LEARNINGS |
| S5-2 | L184 | 捨てるブランチは worktree で切る | 採る | S5 の 1 |
| S5-3 | L186-187 | 報告に未 push の commit を足す。S5 の前に push するか聞く | 採る | S4 の締め・S5 の 3 |
| S5-4 | 戻し方の表の下 | 戻り点の後ろには S4 の業務の commit も乗る。戻す前に取り込み直すか決める | 採る（形を変えて） | 「戻し方」を工程の層だけにしたので、業務の commit は戻しても消えない（S0-10 と同じ実測）。当てるパスに移行以外の commit が乗っていたときだけ、先に決める |
| X-1 | L36 | （このセッションで追加）`## 11. 不可逆層` の判定 | 直す | §0.1 を「で始まる見出し」に。ERP の見出しは `## 11. 不可逆層（L2境界）` で、字句どおりに読むと当たらない（ERP S0） |

## TEMPLATE_LEARNINGS 用の文案（S4）

5 件とも docs/TEMPLATE_LEARNINGS.md の「2026-09-27 — ERP の v4 本移行」に書いた。うち 1（dry-run の置き場所）は MIGRATE S4 の 1 にも入れた。
2〜5 は移行に限らない学びなので本書には入れず、PROCESS へ上げるかは上流レビュー（promote-review）で決める。
