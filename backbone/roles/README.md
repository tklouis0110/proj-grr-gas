# 確認点の役（backbone/roles/）

PROCESS §6.8 の確認点で、観点ごとに立てる読むだけの子（役の子）の中身。呼ぶ役は `scripts/review-roles.mjs select` が決める（規則と値の正本はスクリプト。表は scripts/README「確認点の役（review-roles）」）。子には包み `prompts/role-review.md` に役のファイルのパスを入れて渡す。各マシンでは check-backbone の `--install` が `<写し>/roles/` に写し、起動の check-backbone が sha256 を確かめる。

spec: `docs/superpowers/specs/2026-11-23-review-restructure-design.md` §2.3・§2.5

## 役の一覧

| 役 | 出どころ |
|---|---|
| api-contract | gstack v1.102.2.0 |
| data-migration | gstack v1.102.2.0 |
| maintainability | gstack v1.102.2.0 |
| performance | gstack v1.102.2.0 |
| red-team | gstack v1.102.2.0 |
| security | gstack v1.102.2.0 |
| state-machines | gstack v1.102.2.0 |
| targeted | gstack v1.102.2.0 |
| testing | gstack v1.102.2.0 |
| accounting-audit | template |
| data-quality | template |
| field-ops | template |

- 呼ぶ確認点と条件は project_template の scripts/README「確認点の役（review-roles）」の表（規則と値の正本は `scripts/review-roles.mjs`）
- gstack の 9 本は上流のバイトのまま（`gstack/SOURCE.md`。中身を直さない）。業務の 3 本は template が書いた（gstack がソフトウェア開発を前提にしていることの代わり。オーナー 2026-11-23）
- 挑戦の子（役ではなく、spec と plan の確認点で superpowers の確認役と同時に出す子）: `prompts/spec-challenge.md`（spec の承認の前。builder check と同時）、`prompts/plan-challenge.md`（plan レビュー。plan レビューの子と同時）
- 包み: `prompts/role-review.md`（役のファイル・review-package・spec・plan のパスを入れる。読むだけ・質問しない・gstack の道具を使わない・出力は JSON の行か `NO FINDINGS`）

## 見直しの記録（R3）

template の `node scripts/pending-work.mjs --template` が、呼んだ回数が PROCESS §7「役の見直しの候補」の回数以上で、所見の合計が 0 の役を候補に出す（superpowers の確認役 reviewer・plan-review・builder-check と、保険の役 security・data-migration・targeted は候補にしない）。続けるか外すかはオーナーが決め、下の表に 1 行足す（追記だけ。行の形 `| <YYYY-MM-DD> | <役> | 続ける | <理由> |` を pending-work が読む）。「続ける」と書いた役は、その日より後の plan（ledger のファイル名の日付）から数え直す。外した役はファイルを消し、review-roles の規則から外して版に入れる。

| 日付 | 役 | 続ける／外す | 理由 |
|---|---|---|---|
