---
title: 復元訓練 — v3.0.3・v3.0.4（v4.0 のタグ前）
created: 2026-09-23
plan: docs/superpowers/plans/2026-09-23-v4-superpowers-backbone.md Task 16
harness: Claude Code（Opus 5.5）、Windows 機、Git Bash
---

# 復元訓練 — v3.0.3・v3.0.4（2026-09-23）

作業場所: `C:\Dev\scratch\restore-drill-20260923`（repo の外）。template は手元の repo からタグ指定で clone した。

## 1. 版ごとの clone とテスト

```
git clone --branch <v> <template repo> <drill>/<v>
node --test pipeline/test/preset.test.mjs pipeline/test/workflow.test.mjs pipeline/test/refs.test.mjs
```

| 版 | VERSION | テスト |
|---|---|---|
| v3.0.3 | v3.0.3 | tests 22 / pass 22 / fail 0 |
| v3.0.4 | v3.0.4 | tests 22 / pass 22 / fail 0 |

（`--branch` に注釈付きタグを渡すと「is not a commit」の警告が出るが、checkout は正しい版になる）

## 2. マシン側（Pipeline 一式）を一時ホームに生成して archive と比べる

```
node pipeline/preset.mjs install --claude-home <drill>/home-<v>/.claude --codex-home <drill>/home-<v>/.codex
```

比較相手は `archive/machine-v3.tar.gz`（2026-09-23 のこの PC の写し）。

| 版 | Claude の pw_* | Codex の pw_* | pipeline-workflow スキル（Claude・Codex） |
|---|---|---|---|
| v3.0.3 | audit・implement SAME、**evaluate DIFF** | 3 本とも SAME | SAME・SAME |
| v3.0.4 | 5 本とも SAME | audit・implement SAME、**evaluate は archive に無い** | SAME・SAME |

DIFF の原因（どちらも写しの欠けではない）:

- v3.0.3 の Claude evaluate: v3.0.4 で evaluator に「所見ごとに引用箇所を出力前に現物で再読し…」の 1 行が加わった。この PC は v3.0.4 の内容なので、v3.0.3 から生成すると 1 行少ない
- v3.0.4 の Codex evaluate（`pw_evaluate_ac59842298f5.toml` = gpt-5.6-sol / low）: 2026-09-23 の P7b（evaluate を sol / low に変更）は repo に入ったが、この PC では install を流し直していなかった。archive は P7b 前の PC の状態（`pw_evaluate_5b7b57541ef2.toml` ほか）を正しく写している。v3.0.4 に戻して install すれば P7b の版が生成される

## 3. vault・superpowers・整合

| 対象 | 確認 | 結果 |
|---|---|---|
| vault `template-v3.0.3` の ROLE_BINDING | `executors:` がある、既定 `claude-opus-5` | OK |
| vault `template-v3.0.4` の ROLE_BINDING | 同上 | OK |
| `archive/superpowers-6.3.0.tar.gz` | 展開して plugin cache の 6.3.0 と `diff -rq` | 一致 |
| `archive/superpowers-6.4.1.tar.gz` | 同上 6.4.1 | 一致 |
| `archive/SHA256SUMS` | `sha256sum -c` | 5 本とも OK |

## 4. 戻せる／戻せない

- template（v3.0.3・v3.0.4）: **戻せる**（タグから clone してテスト全通過）
- vault の ROLE_BINDING: **戻せる**（`git -C ../vault checkout template-v3.0.4 -- AI/Context/ROLE_BINDING.md`。v4 で §8 追記と既定の引き上げをしたので、§8 を消すだけでは戻らない）
- マシン側の Pipeline 一式: **戻せる**（戻した clone で `preset.mjs install`。この PC では v3 系のために消さずに残している）
- superpowers 6.3.0・6.4.1: **戻せる**（archive の tar を展開して plugin cache か OpenCode の `skills.paths` に向ける）
- モデルの振る舞い: **戻せない**（記録にあるのはモデル ID と試験日だけ。docs/TEMPLATE_LEARNINGS.md）
