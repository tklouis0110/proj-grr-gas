---
title: LEARNINGS
owner: Takeru
created: 2026-06-25
updated: 2026-10-13
status: template
template_version: v1.1
---

# LEARNINGS — このプロジェクトの学びログ

このプロジェクトを進めながら**随時 append-only（追記のみ）**で書き足す。消さない・並べ替えない。
複製時にこのファイルも一緒にコピーされ、`vault/projects/proj-X/LEARNINGS.md` になる。

> **追記は `>>` / `Add-Content` で行うこと（Edit で全文を読み込まない）。**
> （理由: SYSTEM_SPEC §9.6）
>
> ```powershell
> # Windows (PowerShell)
> Add-Content -Path LEARNINGS.md -Value "..." -Encoding UTF8
> ```
>
> ```bash
> # Mac / WSL2
> printf '%s\n' "..." >> LEARNINGS.md
> ```

## 書く価値があるもの / ないもの

**書く**（git に残らない情報）

- 試して**捨てた**案と、捨てた理由 ← 最重要。コミットされないので git には存在しない
- 失敗の原因
- 環境で判明した事実（実行時間・ライブラリの癖など、調べ直しにコストがかかるもの）
- 判断の「なぜ」
- **ledger から回収した Ruling と保留**（L1 以上）← implementer・reviewer しか観測できない情報。SDD の作業フォルダは消えるのでここにしか残らない（PROCESS §3.2）

**書かない**（git が持っている情報）

- 何を変えたか（`git log` で足りる）
- 「〇〇を実装した、△△を修正した」という叙述

## 使い方

上の「書く」に当たる事実があったときだけ、1件ずつ日付付きで足す。無ければ書かない（締めのたびに書くものではない）。
**同じ罠を繰り返したら（回数は PROCESS §7「同じ罠の再発」）、追記ではなく hook・テスト・verify に落とす**。落とせないときだけ追記し、落とせない理由を 1 行書く。
同じ教訓が複数のプロジェクトで出たら、上流へ上げる候補になる。上げるかはオーナーが呼ぶ `promote-review` で判断する（件数は PROCESS §7）。
close-out（G4）では残りを掃き出す（一般型→`AI/Knowledge`、落とし穴→`AI/Lessons`、判断→`AI/Decisions`）。
蒸留したら `AI/Knowledge/00_Knowledge_MOC.md` に索引を1行足す。引く時点は PROCESS §10。

**close-out は compaction が走る前に行う**（理由: SYSTEM_SPEC §9.6）。

---

## 付録: コンテキスト劣化の観測（暫定運用・期限つき）

MASTER §4「却下した案」に**記載済みの案を AI が再提案したら、劣化の観測点**。
1行だけ記録する。

```
YYYY-MM-DD  却下済みの案<X>を再提案  ctx <N>%  clearから<M>ターン
```

5〜10件たまった時点で分布を見て、PROCESS §7 の暫定値（コンテキスト率 50%）を
実測値に差し替え、付録の節（見出しから引用まで）を削除する。ログは残す。

> **観測の主体は人間。** AI の自己申告は補助にとどめる（理由: SYSTEM_SPEC §10）。

---

## ログ

### YYYY-MM-DD — [見出し]

- **状況**: [何をしていて、何が起きたか]
- **学び / 対応**: [分かったこと・やったこと]
- **共有候補?**: [Yes/No] → 蒸留先: [Knowledge / Lessons / Decisions / なし]

<!-- 以降、新しい項目を下に足す。ここから記録開始。 -->
