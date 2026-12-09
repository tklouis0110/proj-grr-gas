---
title: v4.11 最後の確認の直しを見た短い再レビュー
created: 2026-12-08
対象: 132c920..58ac402
target: CHANGELOG.md・docs/HANDOFF.md・scripts/README.md・.claude/skills/promote-review/SKILL.md（PROCESS.md は当て札の対応の突き合わせ先）
method: git diff 132c920 58ac402 を読み、`git diff 2f4401b HEAD -- PROCESS.md` の 7 hunk を当て札の行と突き合わせ、README・SKILL の同じ規則を述べる他の場所（.claude/agents/vault-search.md・scripts/pointer.template.md・docs/APPLY_RELEASE.md §2.4 6・GLOSSARY・scripts/harness-files.txt）を grep で照合。読み取りのみ
---

## 結論

承認（直しは足りている）。新しい指摘は 1 件（H-01・軽い。当て札の取りこぼし 1 か所）。ほかの直しは正しく、新しい壊れは見つからなかった。

## 検証

- Important 1: `git tag -l` に `v4.10` は無い（ブランチ v4.10 = 2f4401b、merge は baac622）。CHANGELOG 既知の課題と HANDOFF 3 が「baac622 に v4.10、その後に merge の commit に v4.11」の順を言っている。正しい。
- Important 2: PROCESS の 7 hunk のうち、§6.8 3・§7（ターン上限・入れ子の深さ・ディスク）・§9 の Workflow の無いハーネス・§11.4 の表と本文・§11.5（Parallel の `空き`・Workflow の行）は v4.11-1/2 の行に入った。取りこぼしは 1 か所（H-01）。
- Minor: P1 の件数（Important 2・Minor 6 のうち 9 件を直し）、park 項目の 2 語、GLOSSARY `<vault>` の「新規複製だけ」、Codex hook の信頼の確かめ直し（APPLY_RELEASE §2.4 の 6 の ④ と一致）、A-04・B-05 の「一部」は、いずれも CHANGELOG に書かれ、参照先も実在する。
- scripts/README の vault-search の節は、harness-files.txt と vault-search.md の配布の実態と、「ターン上限 hook」のクラウドの段（README 125 行）に合っている。ほかに「コピーしない」と述べる場所は無い。
- promote-review SKILL 52 行の「下の「差分」の項」は 54 行の「**差分**」に当たり、旧「下の 2.」の曖昧さが消えた。ほかの「手順 2 の Workflow」の言い方（32・80・153 行）とも矛盾しない。

## 指摘

### H-01（軽い）§8.3 の 1 文が当て札のどの行にも載っていない

PROCESS §8.3（702 行）に v4.11 で足した「ultracode が on でも工程は superpowers。…workflow のスクリプトに移さない（§11.4・DECISIONS STD-L）」が、v4.11-1 の「当てる先」「内容」のどちらにも出ない（行は §6.8・§7・§9・§11.4・§11.5 まで）。この文を持たない既存プロジェクトの PROCESS 写しは、当て札を全部当てても §8.3 の差が残る。直し: v4.11-1 に「§8.3 に ultracode が on でも工程は superpowers の 1 文」を足し、当てる先に §8.3 を加える（確かめる行は今のままで足りる）。
