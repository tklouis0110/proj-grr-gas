# gstack の役の写し — 出どころ

このフォルダの 9 本（`*.md`。この文書を除く）は、gstack の上流のタグの `review/specialists/` のファイルを、バイトを変えずに写したもの（行末・末尾の改行もそのまま。`.gitattributes` の `backbone/roles/gstack/** -text`）。中身は直さない。template の指示は包み（`backbone/prompts/role-review.md`）に書く（spec `docs/superpowers/specs/2026-11-23-review-restructure-design.md` §2.5）。

- 上流: https://github.com/garrytan/gstack
- タグ: v1.102.2.0
- commit: dd611038ca41f81fab9fa129b670852c17954b44
- 置き場（上流）: review/specialists/
- 写した日: 2026-11-23
- 写し方: `https://raw.githubusercontent.com/garrytan/gstack/<タグ>/review/specialists/<役>.md` を `curl -fsSL` で取った（GitHub を読むだけ。手元の gstack の clone は使わない。gstack はハーネスに入れず、スキルを呼ばない）
- ライセンス: MIT（`Copyright (c) 2026 Garry Tan`）。上流の `LICENSE` をバイトのまま同じフォルダの `LICENSE` に写した
- LICENSE の sha256: e56fbb5b3d95756f3fa1cfefa24732ec79f18ece1ad08a4e79e00df57e8b198c

## ファイルと sha256

起動の check-backbone（`<写し>/roles/gstack/` と比べる）と月 1 回の plugin-updates（上流の新しいタグと比べる）がこの表を読む。行の形 `| <役>.md | <sha256 の 64 桁> |` を変えない。

| ファイル | sha256 |
|---|---|
| api-contract.md | 263d23ac119dd601d315c191dbdbd503d47c00264c9c0ca81959559ca11d4e95 |
| data-migration.md | b6fd9eb229002ea598f8fe9ff53b1cd8821e3bd37a7aa7b07b5526556c71ebca |
| maintainability.md | f8015d549e70297f782f0aabf6fe3a9fe31ec5ed61c311ab854e4a858282ed9b |
| performance.md | 545c294ae53638b4c8524e8cde08246a4ce3b5c287ec7c44e27f5556a3b0e8cc |
| red-team.md | 9ea05149f5b13d6a19ecec26285142d09d259cf80a515af828abdd1f43320427 |
| security.md | 17bfe813eb3de22835af048ec359770720f1d7f371a26460169f7e32b1bcac9f |
| state-machines.md | 597215e4438d85d9cc71b48097c61eef7cba4f4b09dc14c92b4b94893b3d3ea2 |
| targeted.md | 7f92a0d0a8319c3c0e076fb3b1a4689c45120b2be2c14dfc7d4cb03aafa9d6a5 |
| testing.md | d6cc2bef7be562387d0c0a22fefe646dff9c295f1d34d8453a6cb496584150e4 |

## 写さなかったもの

- `review/specialists/simplification.md`（PROCESS §8.2 の過剰実装レビューと重なる。gstack の固有の語を持つ）
- `review/specialists/design-checklist.md`（画面は DESIGN_TOKENS と H 判定）
- `/review` などのスキル本体（選び方・まとめ方は `scripts/review-roles.mjs` が持つ）

## 道具を前提にした行

書き換えない。包み（`backbone/prompts/role-review.md`）が「無いものとして扱い、使わない」と指示する。

| ファイル | 行 | 前提にしているもの | template での扱い |
|---|---|---|---|
| state-machines.md | 3 | `gstack-state-matrix detect` で範囲を決める | 呼ぶかは review-roles が決める（`**業務の観点:**` に「現場」） |
| state-machines.md | 6 | 表の記録（matrix record）を `gstack-state-matrix check` で確かめる | controller が所見の根拠として読むだけ |
| targeted.md | 3 | `gstack-review-plan` の TARGETED の行で範囲を決める | 呼ぶかは review-roles が決める |
| testing.md | 103 | 所見の fix の終わりに `/test-audit` を書く | 使わない（書いてあっても controller は回さない） |
| testing.md | 146 | `~/.claude/skills/gstack/docs/test-value-bar.md` を見る | 無いものとして扱う |
| testing.md | 148 | `gstack:test-value keep` の印の試験を飛ばす | 印は template では使わない（あれば役の判断のまま） |

## 写し直し

project_template の scripts/README「gstack の役の写し」の手順。月 1 回の plugin-updates が新しいタグを知らせ、差分を読んで写し直すかをオーナーが決める。写し直したら、この文書のタグ・commit・写した日・表と、`scripts/test/roles.test.mjs` の上流の値を書き直す。
