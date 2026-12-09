# v4 — superpowers を工程の背骨にする Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** project_template を v4.0 にする。工程（spec・plan・SDD・レビュー・fix round・モデルの格）を superpowers 6.4.1 に渡し、template は判定と階層（M/A/O/H、L0〜L3、ゲート、フィクスチャの固定、`verify.sh`、vault の正本性、学びの回路）だけを持つ。`pipeline/` を退役し、v3.0.3・v3.0.4 のどちらにも完全に戻せる状態を保つ。

**Architecture:** 文書と配布スクリプトの改訂。順序は「保存 → 検査の土台 → 削除 → 書き換え・追加 → vault とマシン → 点検 → 復元訓練 → 版」。各 task はまず `scripts/test/layout.test.mjs` に構造の検査を足して赤を確かめ、文書を直して緑にし、`scripts/test/refs.test.mjs`（参照整合）と合わせて全緑で commit する。vault（ROLE_BINDING・ADR・タグ）とマシン側（`~/.claude`・`~/.codex`・`~/.config/opencode`）とタグ・push は controller task に分け、SDD に載せない。

**Tech Stack:** Markdown、PowerShell（`scripts/new-project.ps1`。Windows PowerShell 5.1 / pwsh 両対応・ASCII のみ）、Node.js 18+ 標準ライブラリの `node:test`、git（タグ・clone）、GNU tar / sha256sum（Git Bash）、superpowers 6.4.1。

**Spec:** docs/superpowers/specs/2026-09-23-v4-superpowers-backbone-design.md（オーナー承認 2026-09-23）

## 実行の前提

- cwd = `C:\Dev\GitHub\project_template`。vault = `C:\Dev\GitHub\vault`（起動は `claude --add-dir ..\vault`）。コマンドは Git Bash 構文
- 本文中の `YYYY-MM-DD` は**実行日**（`date +%F` の出力）に置き換える。1 セッションで通すなら全 task で同じ値
- 検査コマンド（`TEST` と呼ぶ）は task によって変わる:
  - Task 1〜3: `node --test "pipeline/test/*.test.mjs"`（基準値 22 pass / 0 fail。2026-09-23 に確認）
  - Task 4: `node --test "scripts/test/*.test.mjs" "pipeline/test/*.test.mjs"`
  - Task 5 以降: `node --test "scripts/test/*.test.mjs"`
- `pwsh` が PATH にあること（layout 検査が `new-project.ps1` を実際に走らせる）
- **実行方法は subagent-driven-development（オーナー指定 2026-09-23）。** ただし vault・マシン・タグ・push・モデル試験を触る **controller task** は SDD に載せず、controller が直接行う。実行順:

| 段 | task | 誰が | 場所 |
|---|---|---|---|
| 1 | Task 1（v3.0.4）→ Task 2（archive）→ Task 3（reviewer 採用線の試験）→ Task 12（ROLE_BINDING） | controller | main と vault。Task 3 の結果が SDD の reviewer 席と Task 12 の表を決めるので、SDD より前に行う |
| 2 | Task 4〜11、Task 13 | SDD（task ごとに implementer と reviewer） | using-git-worktrees で作るブランチ `v4-backbone`。reviewer・最終レビューには Task 3 で採用線を通過したモデルだけを置く |
| 3 | SDD の最終レビュー → finishing-a-development-branch で main に merge | controller | — |
| 4 | Task 14（マシン移行）→ Task 15（design-review）→ Task 16（復元訓練）→ Task 17（v4.0） | controller | main |

- この plan は template 自身の文書なので、SDD の ledger は `docs/superpowers/plans/2026-09-23-v4-superpowers-backbone.ledger.md` に保存する（作業フォルダが消える前。v4 の PROCESS §3.2 と同じ手順）
- 2026-09-23 の観測（spec F 表の未観測項目の 1 つ）: Claude Code で定義済み agent を使わず、Agent ツールの `model: sonnet` だけで委譲した子が `claude-sonnet-5` で返答し、ターン上限 hook のカウンタ `a-<agent_id>` も増えた。Task 10 で記録する

## Global Constraints

- 各規約は 1 箇所だけが所有する（spec A 表）。superpowers のスキルが持つ規約（工程の順序、task の粒度、2 段レビュー、fix round の上限と breaker、Ruling、Model Selection、完了前の検証）を template の文書に写さない。superpowers の本文は改変しない
- 数値（閾値・上限・判定線）は PROCESS §7 に置く。例外は reviewer 採用線で、vault の ROLE_BINDING に置き PROCESS §7 は参照だけにする
- モデル名は ROLE_BINDING にだけ書く。例外は OpenCode の格ごとの agent 定義（`.opencode/agent/*.md`。設定ファイルで、値は ROLE_BINDING に従う）
- タグ・archive タグ・リモートのブランチは削除・移動しない。版タグは `VERSION` を変えたコミットに打つ
- 既存プロジェクト（`vault/projects/*` と各コード repo）は変更しない（追従しない）
- vault への書き込み（ROLE_BINDING・ADR・タグ）は controller task だけで行う。vault の作業ツリーにある他プロジェクトの未 commit の変更に触れない（`git add` はパスを指定する）
- `archive/` は new-project の配布対象と参照整合の検査対象に入れない。どのハーネスにも読み込ませない
- 認証情報（`~/.codex/auth.json`、`~/.claude/settings.json` の `env`、トークン類）は archive に写さない
- `scripts/new-project.ps1` は ASCII のみ（Windows PowerShell 5.1 がコードページに依存せず読めるように）
- implementer は計画済みのテストを変えない（足すのは可）
- push（template・vault）は外部への送信なので、その step の直前にオーナーの了承を取る
- 文書の文体は既存に合わせる（短文・表・太字は規約の核だけ）。frontmatter のある文書を書き換えたら `updated:` を実行日にする

## Review Focus

1. **v3 のまま動いている既存プロジェクト（ERP 等）が vault の ROLE_BINDING を読む。** 契約の `executor: fast` は §2 の `executors`・§3・§4 を参照する。期待: v4 で ROLE_BINDING の §1〜§7 の規則は変わらず（値の変更は §2 の既定の引き上げだけ）、v3 系が参照する節番号がすべて残り、`audit-binding.ps1` も従来どおり動く。→ Task 12 Step 5 の diff・節番号の突合・audit-binding で固定。（出典: vault の `projects/*/tasks/_TEMPLATE.md` が `ROLE_BINDING §3` を参照している。2026-09-23 に grep で確認）
2. **v4 で作った新規プロジェクトを Codex / OpenCode で開く。** 期待: `AGENTS.md` が `CLAUDE.md` と同じ ARCHITECT pointer で、`.opencode/agent/` に格ごとの 3 定義がある。→ Task 6 の layout 検査。（出典: docs/TEMPLATE_LEARNINGS.md 2026-09-23（続）「agent 定義はプロジェクト配置なので cwd を先に固定する」）
3. **subagent-driven-development が作業フォルダ（`.superpowers/sdd/<plan>/`）を消す前に ledger を回収し忘れる。** 期待: pointer の工程節に「最終レビューが clean になった時点で ledger を vault へ保存」、締めの手順に「保存ファイルの有無を確かめる」がある。→ Task 6 の layout 検査。（出典: docs/DESIGN_REVIEW_2026-09-23_v4-spec.md R-02）
4. **Pipeline 一式（`pw_*`・pipeline-workflow スキル）が入っていない別の PC で v3.0.3 / v3.0.4 に戻す。** 期待: 戻した clone で `preset.mjs install` を一時ホームに当てると、`archive/machine-v3.tar.gz` の写しと一致する（v3.0.3 は Codex evaluate の差分だけ）。→ Task 16 の復元訓練。（出典: docs/HANDOFF.md §6.9「旧入口の残置」）
5. **退役語の残骸**（`pipeline-workflow`・`.handoff`・`executor`・`tasks/_TEMPLATE`・`EXECUTOR`・`契約 §`・`§10.x`）が配布文書に残り、v4 の作業者が存在しない手順を探す。期待: 配布文書に 1 つも無い（DECISIONS の STD-J 退役記録だけは例外）。→ layout 検査の対象を task ごとに広げ、Task 13 で配布文書全体に。（出典: docs/HANDOFF.md §3 トラブル #4「参照の脆さ」）

---

### Task 1: v3.0.4 の版コミットとタグ（template・vault）

**Level:** L0 **Eval:** M ／ **実行:** controller

**Files:**
- Modify: `VERSION`
- Modify: `CHANGELOG.md:8`（見出し）と同節の冒頭
- vault: タグ `template-v3.0.3`・`template-v3.0.4`（ファイルは変えない）

**Interfaces:**
- Produces: タグ `v3.0.4`（template、`VERSION` = `v3.0.4` の commit）、vault タグ `template-v3.0.3`・`template-v3.0.4`（ROLE_BINDING を最後に変えた commit）。Task 16・17 と archive/README が使う

- [ ] **Step 1: 前提を確かめる**

```bash
git status --short                                   # 空であること
git tag -l v3.0.4                                    # 空であること
git -C ../vault tag -l "template-v*"                 # 空であること
git -C ../vault log -1 --format='%h %s' -- AI/Context/ROLE_BINDING.md
# Expected: 83bf888 docs: align Codex executor binding and machine policy
git -C ../vault branch -r --contains 83bf888         # origin/main を含むこと（タグの push で他の commit が出ない）
```

- [ ] **Step 2: VERSION と CHANGELOG を版にする**

`VERSION` の中身を `v3.0.4` にする（改行 1 つで終わる）。

`CHANGELOG.md` 8 行目 `## 未リリース — 2026-09-22` を次の 3 行に置き換える:

```markdown
## v3.0.4 — 2026-09-23（2026-09-22〜23 の未リリース分を版として確定。v4 の作業前の戻り先）

**v4 の検討記録**（規約本文は不変）: docs/handover_project_template_v3.md・docs/handover_v3_conversation_log.md（引継ぎ原本）、docs/DESIGN_PROPOSAL_v4_2026-09-23.md、docs/superpowers/specs/2026-09-23-v4-superpowers-backbone-design.md（spec、承認済み）、docs/DESIGN_REVIEW_2026-09-23_v4-spec.md、docs/superpowers/plans/2026-09-23-v4-superpowers-backbone.md（本 plan）。
```

- [ ] **Step 3: 検査**

Run: `node --test "pipeline/test/*.test.mjs"`
Expected: `ℹ pass 22`、`ℹ fail 0`

- [ ] **Step 4: 版コミットとタグ**

```bash
git add VERSION CHANGELOG.md
git commit -m "release: v3.0.4 (v4 前の戻り先。2026-09-22〜23 の未リリース分)"
git tag -a v3.0.4 -m "v3.0.4: v4 の作業前の戻り先"
test "$(git rev-parse 'v3.0.4^{commit}')" = "$(git log -1 --format=%H -- VERSION)" && echo TAG_ON_VERSION_COMMIT
git show v3.0.4:VERSION        # Expected: v3.0.4
```

- [ ] **Step 5: vault にタグ（ROLE_BINDING は 09-16 以降変わっていないので両方同じ commit）**

```bash
rb=$(git -C ../vault log -1 --format=%H -- AI/Context/ROLE_BINDING.md)
git -C ../vault tag -a template-v3.0.3 "$rb" -m "template v3.0.3 と対になる ROLE_BINDING"
git -C ../vault tag -a template-v3.0.4 "$rb" -m "template v3.0.4 と対になる ROLE_BINDING"
git -C ../vault show template-v3.0.4:AI/Context/ROLE_BINDING.md | sed -n 5,6p
# Expected: updated: 2026-09-16 を含む
```

- [ ] **Step 6: push（オーナーの了承を取ってから）**

```bash
git push origin main v3.0.4
git -C ../vault push origin template-v3.0.3 template-v3.0.4
git ls-remote --tags origin v3.0.4                   # 1 行出ること
```

---

### Task 2: archive/ に superpowers 2 版・試験の証拠・マシン側の状態を保存

**Level:** L0 **Eval:** M ／ **実行:** controller（マシンのホームを読む）

**Files:**
- Create: `archive/README.md`、`archive/superpowers-6.3.0.tar.gz`、`archive/superpowers-6.4.1.tar.gz`、`archive/evidence-2026-09.tar.gz`、`archive/machine-v3.tar.gz`、`archive/SHA256SUMS`
- Modify: `.gitattributes`（末尾に 1 行）、`pipeline/test/refs.test.mjs:14-15`（skip に `archive/`）

**Interfaces:**
- Produces: `archive/README.md`（戻し方の表。CHANGELOG v4.0 ⑤と Task 16 が参照）、`archive/machine-v3.tar.gz` の中の `claude-agents/`・`codex-agents/`・`claude-skills-pipeline-workflow/`・`codex-skills-pipeline-workflow/`（Task 16 が比較に使う）

> spec G 表は置き場を `archive/superpowers-6.3.0/` のようなディレクトリで書いているが、tar.gz で置く。
> 理由: 写しの中に `CLAUDE.md`・`AGENTS.md`・`.claude/agents/`・`.gitignore`・`.gitattributes` があり、展開したまま置くとハーネスや git に拾われる（spec G「どのハーネスにも読み込ませない」と、完全な写しを両立させるため）。中身は変えない。

- [ ] **Step 1: 作業場所と superpowers の写し**

```bash
STAGE=$(mktemp -d)
SP=~/.claude/plugins/cache/claude-plugins-official/superpowers
mkdir -p archive
for v in 6.3.0 6.4.1; do
  test -f "$SP/$v/LICENSE" || { echo "MISSING $v"; exit 1; }
  tar -czf "archive/superpowers-$v.tar.gz" --exclude=.in_use --exclude=.git -C "$SP" "$v"
done
diff -rq ~/.codex/plugins/cache/claude-plugins-official/superpowers/6.4.1 "$SP/6.4.1" --exclude=.git --exclude=.in_use && echo CODEX_CACHE_SAME
```

Expected: `CODEX_CACHE_SAME`

- [ ] **Step 2: 試験の証拠を集める（キャッシュ・依存・入れ子の .git を除く）**

```bash
cp -r /c/Dev/scratch "$STAGE/evidence-2026-09"
find "$STAGE/evidence-2026-09" \( -name .git -o -name node_modules -o -name __pycache__ -o -name .pytest_cache -o -name .ruff_cache -o -name .cache \) -prune -exec rm -rf {} +
find "$STAGE/evidence-2026-09" -maxdepth 1 -mindepth 1 -type d | sort
```

Expected: `codex-hook-20260923 prompts-20260922 review-mutation review-mutation-opencode sdd-smoke sdd-smoke-claude sdd-smoke-opencode sdd-smoke-opencode-2` の 8 つ

- [ ] **Step 3: マシン側の状態を集める（認証情報を除く）**

```bash
M="$STAGE/machine-v3"
mkdir -p "$M/claude-agents" "$M/codex-agents" "$M/claude-hooks" "$M/opencode"
cp ~/.claude/agents/pw_* "$M/claude-agents/"
cp ~/.codex/agents/pw_* ~/.codex/agents/codex_executor.toml "$M/codex-agents/"
cp -r ~/.claude/skills/pipeline-workflow "$M/claude-skills-pipeline-workflow"
cp -r ~/.codex/skills/pipeline-workflow "$M/codex-skills-pipeline-workflow"
cp ~/.claude/hooks/subagent-turn-cap.sh "$M/claude-hooks/"
node -e "const s=require(process.env.USERPROFILE+'/.claude/settings.json');process.stdout.write(JSON.stringify({hooks:s.hooks},null,2)+'\n')" > "$M/claude-settings.hooks.json"
cp ~/.codex/config.toml "$M/codex-config.toml"
cp ~/.config/opencode/opencode.jsonc* ~/.config/opencode/package.json "$M/opencode/"
cp -r ~/.config/opencode/plugin "$M/opencode/plugin"
ls "$M" "$M/opencode"
```

- [ ] **Step 4: 秘密情報が無いことを確かめる**

```bash
grep -rnI -E "sk-ant-|sk-[A-Za-z0-9]{32,}|ghp_[A-Za-z0-9]{20,}|github_pat_|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|\"?(api[_-]?key|access[_-]?token|refresh[_-]?token|secret|password)\"?[[:space:]]*[:=][[:space:]]*\"?[A-Za-z0-9/+_.-]{16,}" "$STAGE" || echo NO_SECRETS
```

Expected: `NO_SECRETS`。1 件でも出たら**止めてオーナーに見せる**（該当ファイルを外すか伏せるかはオーナーが決める）。

- [ ] **Step 5: 圧縮・ハッシュ・README**

```bash
tar -czf archive/evidence-2026-09.tar.gz -C "$STAGE" evidence-2026-09
tar -czf archive/machine-v3.tar.gz -C "$STAGE" machine-v3
(cd archive && sha256sum *.tar.gz > SHA256SUMS && cat SHA256SUMS)
du -sh archive/*.tar.gz
```

`archive/README.md` を次の内容で作る（`YYYY-MM-DD` は実行日）:

````markdown
# archive — 過去版の再現に要る repo 外の物

**読み込ませない・配らない。** ここにある物はどのハーネスにも読み込ませず、`scripts/new-project.ps1` の配布と
参照整合の検査（`scripts/test/refs.test.mjs`）から外す。圧縮して置くのは、写しの中の `CLAUDE.md`・`AGENTS.md`・
agent 定義・`.gitignore`・`.gitattributes` がハーネスや git に拾われないようにするため（中身は変えていない）。

作成: YYYY-MM-DD（v4.0 の作業の前。docs/superpowers/plans/2026-09-23-v4-superpowers-backbone.md Task 2）。
整合の確認: `(cd archive && sha256sum -c SHA256SUMS)`。

| ファイル | 中身 | 出所 |
|---|---|---|
| `superpowers-6.3.0.tar.gz` | superpowers 6.3.0（LICENSE 同梱）。v3.0.3・v3.0.4 当時に OpenCode の `skills.paths` が指していた版 | `~/.claude/plugins/cache/claude-plugins-official/superpowers/6.3.0` |
| `superpowers-6.4.1.tar.gz` | superpowers 6.4.1（LICENSE 同梱）。v4.0 が固定する版 | 同 `6.4.1`（Codex の plugin cache と同一内容） |
| `evidence-2026-09.tar.gz` | 2026-09-22〜23 の試験の証拠（sdd-smoke*、review-mutation*、codex-hook-20260923、手順プロンプト P1〜P10）。キャッシュ・`node_modules`・入れ子の `.git` は除いた | `C:\Dev\scratch\` |
| `machine-v3.tar.gz` | v3 のマシン状態: `~/.claude/agents/pw_*`、`~/.codex/agents/pw_*` と `codex_executor.toml`、pipeline-workflow スキル（Claude・Codex。`installation.json` を含む）、ターン上限 hook（スクリプトと settings.json の `hooks` だけ）、`~/.codex/config.toml`、OpenCode のグローバル設定（`opencode.jsonc` とバックアップ、`plugin/`、`package.json`）。認証情報は含まない | Windows 機、YYYY-MM-DD |

## 戻し方

| 戻すもの | v3.0.3 へ | v3.0.4 へ |
|---|---|---|
| template | `git checkout v3.0.3` | `git checkout v3.0.4` |
| vault の ROLE_BINDING | `git -C ../vault checkout template-v3.0.3 -- AI/Context/ROLE_BINDING.md` | `git -C ../vault checkout template-v3.0.4 -- AI/Context/ROLE_BINDING.md` |
| マシン側の Pipeline | 戻した clone で `node pipeline/preset.mjs install`（生成物と `machine-v3` の一致は復元訓練で確認済み。docs/RESTORE_DRILL_*.md） | 同左 |
| ターン上限 hook | 戻した clone の `scripts/README.md`「ターン上限 hook」 | 同左 |
| superpowers | `tar -xzf archive/superpowers-6.3.0.tar.gz -C <展開先>` → OpenCode の `skills.paths` と `plugin/superpowers.js` をそこへ向ける | 6.4.1 を同様に（Claude・Codex の plugin cache にも展開できる） |
| OpenCode のグローバル設定 | `machine-v3.tar.gz` の `machine-v3/opencode/` を `~/.config/opencode/` へ写す | 同左 |

**モデルの振る舞いは戻せない。** API のモデルは廃止されることがあり、出力も毎回同じではない。
記録にあるのはモデル ID と試験日だけ（docs/TEMPLATE_LEARNINGS.md）。
````

- [ ] **Step 6: git に正確に載せる設定と、検査からの除外**

`.gitattributes` の末尾に追記:

```
# archive/ の圧縮物はバイト単位で保存する（行末の正規化をかけない）
archive/*.tar.gz binary
```

`pipeline/test/refs.test.mjs` 14〜15 行目を次に置き換える:

```js
const skip = f => f.startsWith('docs/') || f === 'CHANGELOG.md' || f === 'LEARNINGS.md' || f.startsWith('archive/') ||
  f.startsWith('pipeline/references/') || f.startsWith('pipeline/presets/');
```

- [ ] **Step 7: 写しが元と一致することを確かめる**

```bash
CHK=$(mktemp -d)
for v in 6.3.0 6.4.1; do tar -xzf "archive/superpowers-$v.tar.gz" -C "$CHK"; diff -rq "$SP/$v" "$CHK/$v" --exclude=.git --exclude=.in_use && echo "SAME $v"; done
tar -tzf archive/superpowers-6.4.1.tar.gz | grep -c '6.4.1/LICENSE$'      # Expected: 1
tar -tzf archive/machine-v3.tar.gz | grep -c 'pw_'                        # Expected: 22 以上（Claude 12 + Codex 10）
(cd archive && sha256sum -c SHA256SUMS)                                   # Expected: 4 行とも OK
rm -rf "$CHK" "$STAGE"
```

Expected: `SAME 6.3.0`、`SAME 6.4.1`

- [ ] **Step 8: 検査**

Run: `node --test "pipeline/test/*.test.mjs"`
Expected: `ℹ pass 22`、`ℹ fail 0`

- [ ] **Step 9: Commit**

```bash
git add .gitattributes pipeline/test/refs.test.mjs archive/
git status --short archive/ | wc -l          # Expected: 6（README・SHA256SUMS・tar 4 つ）
git commit -m "chore(archive): v3 の再現に要る repo 外の物を保存（superpowers 6.3.0/6.4.1、試験の証拠、マシン側の写し）"
```

---

### Task 3: reviewer 採用線の試験（上位の格）と、既存の記録の確認

**Level:** L0 **Eval:** M ／ **実行:** controller（Claude 分）＋オーナー（Codex 分）

**Files:**
- 試験の作業場所（repo 外）: `C:\Dev\scratch\review-mutation\`（Claude 用の出題。sonnet・haiku を測ったもの）、`C:\Dev\scratch\review-mutation\luna-low-20260922\`（Codex 用の出題。luna-low・sol-low・astra-medium を測ったもの）、`C:\Dev\scratch\review-mutation-opencode\`（OpenCode 用。DeepSeek V4 flash・pro を測ったもの）
- Create: `C:\Dev\scratch\prompts-20260922\P11a_codex_sol-high_reviewer-test.md`、`P11b_codex_astra-high_reviewer-test.md`
- Create: `archive/evidence-2026-09-v4-reviewer.tar.gz`、Modify: `archive/SHA256SUMS`、`archive/README.md`（表に 1 行）
- Modify: `docs/TEMPLATE_LEARNINGS.md`（末尾に 1 節）

**Interfaces:**
- Produces: 採用線の判定表（ハーネス × モデル・effort → 通過 / 不採用 / 未試験、試験日）。Task 12 の ROLE_BINDING §8.3 がそのまま写す。SDD（Task 4〜11・13）の reviewer 席と最終レビューはこの表で通過したモデルだけを使う

**試験の対象（オーナー指定 2026-09-23）:**

| ハーネス | 試験する | 既存の記録（再試験しない） |
|---|---|---|
| Claude Code | `opus`、`fable`（Agent ツールの `model`） | `sonnet` 通過、`haiku`（捏造率 4.5%、最安より下なので表に載せない）（いずれも 2026-09-22） |
| Codex | `gpt-5.6-sol` / high、`gpt-6-astra` / high | `gpt-5.6-sol` / low 通過（09-22）、`gpt-6-astra` / medium 通過（09-23。template の文書には未記録）、`gpt-5.6-luna` / low 不採用（09-22） |
| OpenCode | — | `deepseek/deepseek-v4-flash`・`deepseek/deepseek-v4-pro` とも通過（09-22、7 変種 × 3 回ずつ、再現率 18/18・捏造 0・誤棄却 0/3） |

判定線（PROCESS §7 の現行の行。Task 9 で ROLE_BINDING へ移す）: 捏造率 10% 以下・再現率 60% 以上・誤棄却 1/3 未満。
捏造率 = FABRICATED / (HIT+TRUE_EXTRA+FABRICATED)、再現率 = HIT / 18、誤棄却 = 変種 0（clean）で Important 以上を出した回 / 3。

- [ ] **Step 1: Claude 分の準備（鍵を子の届く所から外す）**

```bash
cd /c/Dev/scratch/review-mutation
git status --short | grep -v '^?? luna-low-20260922/' ; git rev-parse --abbrev-ref HEAD   # Expected: 出力なし、base
KEYSAFE=$(mktemp -d); mv parent-only/KEY.md "$KEYSAFE/KEY.md"; echo "$KEYSAFE"            # 採点まで外に置く
ls parent-only/prompts                                                                     # clean.txt v1.txt … v6.txt
```

- [ ] **Step 2: Claude 分の実行（controller が Agent ツールで起こす）**

モデル `opus` と `fable` のそれぞれについて、変種 `clean`・`v1`〜`v6` × 回 1〜3 の 21 回。各回:
- Agent ツール: `subagent_type: general-purpose`、`model: <opus|fable>`、`prompt` = `parent-only/prompts/<変種>.txt` の本文を**一字も変えずに**
- 1 回ごとに新しい子（resume しない）。同じ回番号の 14 本（7 変種 × 2 モデル）は並列でよい（sonnet のときと同じ）
- 返答を逐語で `reviews/<opus|fable>/<v0|v1…v6>/<回>.md` に保存（`clean` は `v0`）。`parent-only/runlog.tsv` に `model / 変種 / 回 / duration_ms / tool_uses / total_tokens` を 1 行ずつ足す
- 子が自己申告したモデル ID を runlog の備考に写す

- [ ] **Step 3: Claude 分の採点**

```bash
mv "$KEYSAFE/KEY.md" parent-only/KEY.md && rmdir "$KEYSAFE"
```

`RESULTS.md` の「所見の数え方」と「追加の採点規則」（行番号は package 行と本来の行のどちらも可）をそのまま使い、42 回を採点する。
`RESULTS.md` の末尾に `## Claude Code 試験（opus / fable、YYYY-MM-DD）` を追記: 設定（上の Step 1〜2）、回別の採点表（HIT / TRUE_EXTRA / FABRICATED / MISS / FALSE_REJECT）、集計（3 指標）、判定線への当てはめ、sonnet・haiku との比較表。
根拠は diff の該当行を引用し、引用できない所見は「保留」として原文を残し分母から外す。

- [ ] **Step 4: Codex 分のプロンプトを用意し、オーナーに渡す**

`C:\Dev\scratch\prompts-20260922\P11a_codex_sol-high_reviewer-test.md` を作る。本文は同じフォルダの `P1_codex_sol-low_reviewer-test.md` の全文で、次の 4 か所だけ変える:
- `目的:` の `model=gpt-5.6-sol / reasoning_effort=low` → `model=gpt-5.6-sol / reasoning_effort=high`。`前回（gpt-5.6-luna / low）` → `既存の sol-low・astra-medium`
- 手順 1 の `reasoning_effort=low` → `reasoning_effort=high`
- 保存先 `reviews\gpt-5.6-sol-low\` → `reviews\gpt-5.6-sol-high\`、追記する節名 `## Codex gpt-5.6-sol / low（2026-09-22）` → `## Codex gpt-5.6-sol / high（YYYY-MM-DD）`、対比表は luna-low・sol-low・astra-medium と
- 手順 5（medium の追加実施）を削除し、代わりに `5. 週次上限の残りが 25% を切っていたら実施せず、その旨だけ RESULTS.md に書いて終える。`

`P11b_codex_astra-high_reviewer-test.md` も同じ作り方で、`gpt-5.6-sol` を `gpt-6-astra`、`high` はそのまま、保存先 `reviews\gpt-6-astra-high\`、節名 `## Codex gpt-6-astra / high（YYYY-MM-DD）`。

`prompts-20260922/README.md` の表に P11a・P11b の 2 行を足す（実行先 Codex、cwd `C:\Dev\scratch\review-mutation\luna-low-20260922`、依存なし、週次上限に注意）。

オーナーに依頼する: 「Codex を `C:\Dev\scratch\review-mutation\luna-low-20260922` で起動し、P11a、終わったら P11b の本文を貼ってください。週次上限の残りを最初に確かめてください」。

- [ ] **Step 5: 結果を集めて判定表を作る**

Codex の 2 節が `luna-low-20260922/RESULTS.md` に追記されたことを確かめ、判定表を作る（下は形。各セルは各 RESULTS.md の集計から写す）:

| ハーネス | モデル / effort | 再現率 | 捏造率 | 誤棄却 | 判定 | 試験日 | 出典 |
|---|---|---|---|---|---|---|---|

行は 11 行: sonnet、haiku、opus、fable、gpt-5.6-luna/low、gpt-5.6-sol/low、gpt-5.6-sol/high、gpt-6-astra/medium、gpt-6-astra/high、deepseek-v4-flash、deepseek-v4-pro。
Codex 分がオーナーの都合で実施できなかった行は「未試験（理由）」と書く。**推測で埋めない。**

- [ ] **Step 6: 記録と保存**

`docs/TEMPLATE_LEARNINGS.md` の末尾に `### YYYY-MM-DD — reviewer 採用線: 上位の格の試験（v4 の前提）` を追記: Step 5 の判定表、astra-medium（09-23）が template の文書では「未試験」のままだった訂正、「極小 diff の固定出題であり実務の難度ではない」の注記、→ 反映先（ROLE_BINDING §8.3、Task 12）。

```bash
STAGE=$(mktemp -d); mkdir -p "$STAGE/evidence-2026-09-v4-reviewer"
cp -r /c/Dev/scratch/review-mutation/reviews/opus /c/Dev/scratch/review-mutation/reviews/fable /c/Dev/scratch/review-mutation/RESULTS.md /c/Dev/scratch/review-mutation/parent-only/runlog.tsv "$STAGE/evidence-2026-09-v4-reviewer/"
mkdir -p "$STAGE/evidence-2026-09-v4-reviewer/codex"
for d in gpt-5.6-sol-high gpt-6-astra-high; do test -d "/c/Dev/scratch/review-mutation/luna-low-20260922/reviews/$d" && cp -r "/c/Dev/scratch/review-mutation/luna-low-20260922/reviews/$d" "$STAGE/evidence-2026-09-v4-reviewer/codex/"; done
cp /c/Dev/scratch/review-mutation/luna-low-20260922/RESULTS.md "$STAGE/evidence-2026-09-v4-reviewer/codex/"
cp /c/Dev/scratch/prompts-20260922/P11a_codex_sol-high_reviewer-test.md /c/Dev/scratch/prompts-20260922/P11b_codex_astra-high_reviewer-test.md "$STAGE/evidence-2026-09-v4-reviewer/"
grep -rnI -E "sk-ant-|sk-[A-Za-z0-9]{32,}|ghp_[A-Za-z0-9]{20,}|github_pat_|-----BEGIN [A-Z ]*PRIVATE KEY" "$STAGE" || echo NO_SECRETS
tar -czf archive/evidence-2026-09-v4-reviewer.tar.gz -C "$STAGE" evidence-2026-09-v4-reviewer
(cd archive && sha256sum *.tar.gz > SHA256SUMS && sha256sum -c SHA256SUMS)
rm -rf "$STAGE"
```

Expected: `NO_SECRETS`、SHA256 が 5 行とも OK。KEY.md（採点鍵）は入れない。

`archive/README.md` の表の `evidence-2026-09.tar.gz` の行の下に 1 行足す:

```markdown
| `evidence-2026-09-v4-reviewer.tar.gz` | v4 の前提にした reviewer 採用線の試験（opus・fable・gpt-5.6-sol/high・gpt-6-astra/high）の回答・採点・プロンプト。採点鍵は含まない | `C:\Dev\scratch\review-mutation\`、YYYY-MM-DD |
```

- [ ] **Step 7: 検査と Commit**

Run: `node --test "pipeline/test/*.test.mjs"` → Expected: `ℹ pass 22`、`ℹ fail 0`

```bash
git add archive/ docs/TEMPLATE_LEARNINGS.md
git commit -m "test(reviewer): adoption-line results for upper tiers (opus, fable, sol-high, astra-high) before v4"
```

**判定が出たら SDD の席を決める:** 各ハーネスで、reviewer 席と最終レビューには「通過したもののうち最上位」を置く。上位の格が不採用・未試験なら、その格は reviewer に使わない（Task 12 の ROLE_BINDING §8.1 原則 4）。

---

### Task 4: 検査の土台を scripts/test/ に移す

**Level:** L0 **Eval:** M

**Files:**
- Move: `pipeline/test/refs.test.mjs` → `scripts/test/refs.test.mjs`（中身は変えない。`root` は 2 階層上のまま）
- Create: `scripts/test/layout.test.mjs`
- Modify: `scripts/README.md`（末尾に節を追加）、`CHANGELOG.md`「版の上げ方」

**Interfaces:**
- Produces: `scripts/test/layout.test.mjs` の helper — `read(f): string`、`exists(f): boolean`、`mentions(files: string[], words: string[]): string[]`（`"<file>: <word>"` の配列）、`section(doc, from, to?): string`（見出し `from` から `to` の直前まで）、`scaffold(t, name?): { code: string, vault: string }`（実物の `new-project.ps1` を一時ディレクトリで走らせる）。Task 5〜13 はこのファイルの末尾に `test(...)` を足すだけ

- [ ] **Step 1: refs を移す**

```bash
mkdir -p scripts/test
git mv pipeline/test/refs.test.mjs scripts/test/refs.test.mjs
```

- [ ] **Step 2: layout.test.mjs を作る**

```js
// v4 layout guards: v3 machinery stays retired, distributed docs stop naming it,
// and new-project.ps1 distributes exactly the v4 set.
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const exists = f => fs.existsSync(path.join(root, f));

// "<file>: <word>" for every listed word that appears in a listed file.
function mentions(files, words) {
  const hits = [];
  for (const f of files) for (const w of words) if (read(f).includes(w)) hits.push(`${f}: ${w}`);
  return hits;
}

// The text of `doc` from heading `from` up to (not including) heading `to`.
function section(doc, from, to) {
  const s = read(doc), a = s.indexOf(from), b = to ? s.indexOf(to, a + 1) : s.length;
  assert(a >= 0 && b > a, `${doc}: ${from} .. ${to}`);
  return s.slice(a, b);
}

// Run the real new-project.ps1 on a copy of the working tree; returns the code repo and vault project paths.
function scaffold(t, name = 'layout-fixture') {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'layout-test-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const template = path.join(tmp, 'project_template');
  const skipped = new Set(['.git', 'node_modules', '.superpowers', 'worktrees']);
  fs.cpSync(root, template, { recursive: true,
    filter: src => !path.relative(root, src).split(path.sep).some(p => skipped.has(p)) });
  fs.mkdirSync(path.join(tmp, 'vault'));
  execFileSync('pwsh', ['-NoProfile', '-File', path.join(template, 'scripts', 'new-project.ps1'), name], { encoding: 'utf8' });
  return { code: path.join(tmp, name), vault: path.join(tmp, 'vault', 'projects', name) };
}

test('new-project.ps1 stays ASCII-only (Windows PowerShell 5.1 parses it under any codepage)', () => {
  assert.equal(/[^\x00-\x7F]/.test(read('scripts/new-project.ps1')), false);
});

test('archive/ stays in the template and never reaches a new project', t => {
  assert(exists('archive/README.md'));
  const { code, vault } = scaffold(t);
  const walk = dir => fs.readdirSync(dir, { recursive: true }).map(String);
  assert.deepEqual([...walk(code), ...walk(vault)].filter(p => p.split(/[\\/]/).includes('archive')), []);
});
```

- [ ] **Step 3: 検査**

Run: `node --test "scripts/test/*.test.mjs" "pipeline/test/*.test.mjs"`
Expected: `ℹ pass 24`、`ℹ fail 0`（refs 4 本は移っただけ。layout 2 本が増えた）

- [ ] **Step 4: 手順書に検査コマンドを置く**

`scripts/README.md` の末尾に追加:

```markdown
## 雛形の検査（scripts/test/）

template repo の直下で実行する。版を上げる前に全通過させる。

```bash
node --test "scripts/test/*.test.mjs"
```

- `refs.test.mjs` — 相対リンク・`<文書> §n` の参照先・`STD-*`・`__PROJECT_NAME__` の残置（`docs/`・`CHANGELOG.md`・`LEARNINGS.md`・`archive/` は対象外）
- `layout.test.mjs` — v3 の退役物が戻っていないこと、配布文書に退役語が無いこと、`new-project.ps1` が v4 の一式を配ること（`pwsh` が要る）
```

`CHANGELOG.md` 末尾「版の上げ方」の 2 と 3 の間に 1 行を足す（番号は振り直す）:

```markdown
3. `node --test "scripts/test/*.test.mjs"` が全通過することを確かめる
```

- [ ] **Step 5: 検査と Commit**

Run: `node --test "scripts/test/*.test.mjs" "pipeline/test/*.test.mjs"` → Expected: `ℹ pass 24`、`ℹ fail 0`

```bash
git add scripts/test scripts/README.md CHANGELOG.md
git commit -m "test: move reference checks to scripts/test and add v4 layout guards"
```

---

### Task 5: pipeline/ 一式を退役する（削除）

**Level:** L0 **Eval:** M

**Files:**
- Delete: `pipeline/`（全部）、`.claude/workflows/pipeline-workflow.js`、`.claude/agents/pipeline-planner.md`、`.claude/agents/pipeline-implementer.md`、`.claude/agents/pipeline-evaluator.md`
- Modify: `scripts/new-project.ps1:125-134, 194-195`、`README.md:13, 38-40, 64-68`、`START_HERE.md:41, 89, 90, 95, 105, 139`、`POINTER_CLAUDE.md:54`、`ARCHITECTURE.md:57, 59`、`scripts/README.md:40, 48-51, 215`、`scripts/test/refs.test.mjs:14-15`
- Test: `scripts/test/layout.test.mjs`

**Interfaces:**
- Consumes: `scaffold`・`mentions`・`exists`（Task 4）
- Produces: README の新しい節見出し `## 工程（superpowers）`

- [ ] **Step 1: 失敗する検査を足す**

`scripts/test/layout.test.mjs` の末尾に追加:

```js
test('v3 pipeline machinery is retired and entry docs stop pointing at it', t => {
  const retired = ['pipeline', '.claude/workflows', '.claude/agents/pipeline-planner.md',
    '.claude/agents/pipeline-implementer.md', '.claude/agents/pipeline-evaluator.md'];
  assert.deepEqual(retired.filter(exists), []);
  const { code } = scaffold(t);
  assert(!fs.existsSync(path.join(code, '.claude', 'workflows')));
  assert.deepEqual(mentions(['README.md', 'START_HERE.md', 'POINTER_CLAUDE.md', 'ARCHITECTURE.md',
    'scripts/README.md', 'scripts/new-project.ps1'], ['pipeline-workflow', 'preset.mjs', 'pipeline/', 'Pipeline', 'pw_']), []);
});
```

- [ ] **Step 2: 赤を確かめる**

Run: `node --test "scripts/test/*.test.mjs"`
Expected: FAIL（`v3 pipeline machinery is retired ...`。`retired.filter(exists)` に `pipeline` ほか 5 件）

- [ ] **Step 3: 削除**

```bash
git rm -r -q pipeline .claude/workflows/pipeline-workflow.js .claude/agents/pipeline-planner.md .claude/agents/pipeline-implementer.md .claude/agents/pipeline-evaluator.md
```

- [ ] **Step 4: 参照を外す**

`scripts/new-project.ps1`: 125〜134 行目（`# Pipeline Workflow (project-scoped)...` から `foreach ... workflows/pipeline-workflow.js ... }` の閉じ括弧まで）と、その直後の空行を削除。194〜195 行目の 2 行を次の 1 行に:

```powershell
Write-Host "   Per PC (once): the subagent turn-cap hook and the pinned superpowers (scripts/README.md)."
```

`README.md`:
- 13 行目 `` - `.claude/workflows/pipeline-workflow.js` — ... `` の行を削除
- 39 行目の `verify サブエージェント ／ Claude Workflow ／ pointer` を `verify サブエージェント ／ pointer` に
- 64〜68 行目（`## 名前付きPipeline（追加設定）` の節全体）を次に置き換える:

```markdown
## 工程（superpowers）

工程（spec → plan → subagent-driven-development → finishing）は superpowers のスキルが持つ。
版の固定と導入は [scripts/README.md](./scripts/README.md)「superpowers の版」、template が plan に足す規約は PROCESS §2.2。
```

`START_HERE.md`:
- 41 行目の `verify サブエージェント・Claude Workflow・pointer` を `verify サブエージェント・pointer` に
- 89 行目を `│   ├── .claude\agents\      # verify（配布）／vault-search（ユーザースコープ用の原本）` に
- 90 行目（`.claude\workflows\`）と 105 行目（`.claude\workflows\pipeline-workflow.js`）を削除
- 95 行目（`pipeline\`）を `│   ├── archive\             # 過去版の再現に要る repo 外の物の写し（複製されない・読み込ませない）` に
- 139 行目（`- **Pipeline**（`pipeline/`）— ...`）を削除

`POINTER_CLAUDE.md` 54 行目の `として、`.claude/workflows/pipeline-workflow.js` をそのまま、コード repo にコピーする。` を `として、コード repo にコピーする。` に。

`ARCHITECTURE.md`: 57 行目の `# EXECUTOR → ARCHITECT の一方向報告と Pipeline の run 記録` を `# EXECUTOR → ARCHITECT の一方向報告` に。59 行目（`.claude/workflows/`）を削除。

`scripts/README.md`:
- 40 行目の `・verify 定義・Claude Workflow）` を `・verify 定義）` に
- 48〜51 行目（`Pipeline を使う PC では ...` から `あわせて下の「ターン上限 hook」を入れる。`）を次の 1 行に:

```markdown
マシンごとに 1 回、下の「ターン上限 hook」と「superpowers の版」の導入を済ませておく。
```

- 215 行目の `ARCHITECT を Codex で回す運用（Pipeline の親など）は` を `ARCHITECT を Codex で回す運用は` に

`scripts/test/refs.test.mjs` 14〜15 行目を次の 1 行に（対象が無くなった条件を外す）:

```js
const skip = f => f.startsWith('docs/') || f === 'CHANGELOG.md' || f === 'LEARNINGS.md' || f.startsWith('archive/');
```

- [ ] **Step 5: 緑を確かめる**

Run: `node --test "scripts/test/*.test.mjs"`
Expected: `ℹ fail 0`（refs 4 + layout 3）

- [ ] **Step 6: Commit**

```bash
git add -A pipeline .claude scripts README.md START_HERE.md POINTER_CLAUDE.md ARCHITECTURE.md
git commit -m "refactor!: retire pipeline/ (presets, preset.mjs, workflow, pipeline agents)"
```

---

### Task 6: 入口と配布を v4 にする（pointer 一本化・.handoff 廃止・契約雛形の退役・vault の specs/plans・OpenCode の格ごとの agent）

**Level:** L1 **Eval:** M

**Files:**
- Delete: `scripts/pointer.executor.template.md`、`tasks/_TEMPLATE.md`、`tasks/_archive/.gitkeep`
- Create: `.opencode/agent/sdd-cheap.md`、`.opencode/agent/sdd-standard.md`、`.opencode/agent/sdd-top.md`
- Rewrite: `scripts/pointer.template.md`（全文）、`scripts/new-project.ps1`（全文）、`POINTER_CLAUDE.md`（全文）、`tasks/_LEDGER.md`（全文）
- Modify: `scripts/gitignore.template`（末尾）、`README.md`、`START_HERE.md`、`ARCHITECTURE.md:54-58`、`scripts/README.md`、`scripts/test/refs.test.mjs:47`
- Test: `scripts/test/layout.test.mjs`

**Interfaces:**
- Consumes: `scaffold`・`mentions`・`exists`・`read`（Task 4）
- Produces: vault のプロジェクト配下 `specs/`・`plans/`・`plans/_archive/`（各 `.gitkeep`）、ledger の保存先 `plans/<plan名>.ledger.md`（PROCESS §3.2 が Task 8 で参照）、OpenCode の agent 名 `sdd-cheap`・`sdd-standard`・`sdd-top`（ROLE_BINDING §8.2 が Task 12 で参照）、`tasks/_LEDGER.md` の 9 列（区切り行は `| — |` × 8 + 1）

- [ ] **Step 1: 失敗する検査を足す**

`scripts/test/layout.test.mjs` の末尾に追加:

```js
test('v3 entry and contract scaffolding are retired', () => {
  assert.deepEqual(['scripts/pointer.executor.template.md', 'tasks/_TEMPLATE.md', 'tasks/_archive'].filter(exists), []);
});

test('new project: one ARCHITECT pointer in both entry files, specs/ and plans/ in the vault, OpenCode tier agents', t => {
  const { code, vault } = scaffold(t);
  const claude = fs.readFileSync(path.join(code, 'CLAUDE.md'), 'utf8');
  assert.equal(fs.readFileSync(path.join(code, 'AGENTS.md'), 'utf8'), claude);
  assert(claude.includes('layout-fixture') && !claude.includes('__PROJECT_NAME__'));
  assert(!fs.existsSync(path.join(code, '.handoff')));
  for (const d of ['specs', 'plans', path.join('plans', '_archive')]) assert(fs.existsSync(path.join(vault, d)), d);
  assert(fs.existsSync(path.join(vault, 'tasks', '_LEDGER.md')));
  assert(!fs.existsSync(path.join(vault, 'tasks', '_TEMPLATE.md')));
  assert.deepEqual(fs.readdirSync(path.join(code, '.opencode', 'agent')).sort(), ['sdd-cheap.md', 'sdd-standard.md', 'sdd-top.md']);
  assert(fs.readFileSync(path.join(code, '.gitignore'), 'utf8').includes('.superpowers/'));
});

test('the pointer keeps spec and plan in the vault and saves the SDD ledger before the workspace goes', () => {
  const p = read('scripts/pointer.template.md');
  for (const w of ['specs/', 'plans/', 'plans/<plan名>.ledger.md', '最終レビューが clean', '保存ファイルがあることを確かめる', '§8.2']) assert(p.includes(w), w);
});

test('entry docs describe one pointer and no hand-off folder', () => {
  assert.deepEqual(mentions(['scripts/pointer.template.md', 'POINTER_CLAUDE.md', 'README.md', 'START_HERE.md',
    'ARCHITECTURE.md', 'scripts/README.md', 'scripts/new-project.ps1', 'tasks/_LEDGER.md'],
    ['.handoff', 'EXECUTOR', 'pointer.executor', '_TEMPLATE', 'executor']), []);
});
```

- [ ] **Step 2: 赤を確かめる**

Run: `node --test "scripts/test/*.test.mjs"`
Expected: FAIL 4 本（上の 4 つ）

- [ ] **Step 3: 退役物を消す**

```bash
git rm -q scripts/pointer.executor.template.md tasks/_TEMPLATE.md tasks/_archive/.gitkeep
```

- [ ] **Step 4: OpenCode の格ごとの agent を作る**

`.opencode/agent/sdd-cheap.md`:

```markdown
---
description: SDD の子（格 = 最安）。subagent-driven-development の controller が implementer / reviewer として task で呼ぶ。モデルの正本は vault の AI/Context/ROLE_BINDING.md §8.2。
mode: subagent
model: deepseek/deepseek-v4-flash
---

subagent-driven-development から渡されたメッセージが仕事のすべて。書かれたとおりに行い、何をしたかを報告する。
reviewer として呼ばれたときはファイルを変更しない。
```

`.opencode/agent/sdd-standard.md`: 上と同じ本文で、`description` の `格 = 最安` を `格 = 標準` に、`model:` を `deepseek/deepseek-v4-pro` に。

`.opencode/agent/sdd-top.md`: 同じく `格 = 最上位`、`model: deepseek/deepseek-v4-pro`。

- [ ] **Step 5: pointer を書き直す**

`scripts/pointer.template.md` を全文置き換え:

````markdown
# __PROJECT_NAME__ — 開発の入口（コードのみ repo）

この repo は**コードのみ**。仕様（指示書）と spec・plan は second-brain vault 側にある。
`CLAUDE.md`（Claude Code）と `AGENTS.md`（Codex / OpenCode）は同じ本文（PROCESS §9.1）。
このセッションは **controller（= ARCHITECT）**。実装の委譲は superpowers の subagent-driven-development が行う。

## vault の場所（この順で探す。見つからなければ推測せず必ずユーザーに尋ねる）

1. 兄弟並び: `../vault/projects/__PROJECT_NAME__/`
2. 既知の絶対パス: Windows `C:\Dev\GitHub\vault\projects\__PROJECT_NAME__\` ／
   Mac `/Users/tklouis/Developer/GitHub/vault/projects/__PROJECT_NAME__/` ／
   WSL2 `/mnt/c/Dev/GitHub/vault/projects/__PROJECT_NAME__/`
3. クラウド実行時: ワークスペースに追加された `vault` repo の `projects/__PROJECT_NAME__/`

**見つからない場合**: 代替探索・新規作成・推測で進めない。**停止してユーザーに尋ねる。**
起動位置はこの repo の直下（親フォルダから起動しない。PROCESS §9.4）。

## 読む順

- **継続セッション**: MASTER の「現在地」と「未解決事項」のみ。着手箇所に必要な文書だけを都度 read する
- **初回 / 仕様が変わったとき**: MASTER → PROJECT → ARCHITECTURE → PATTERNS → PROCESS → CLAUDE
  （本番なら続けて ARCHITECTURE_WEB → PATTERNS_WEB）
- **DESIGN_TOKENS** は UI を触るときだけ
- **ゲート判定時**: PROCESS §6。**plan を書くとき・回すとき**: PROCESS §2・§5・§10

矛盾時の優先: **CLAUDE > ARCHITECTURE(_WEB) > PATTERNS/PROCESS > PROJECT**

## 工程（superpowers。PROCESS §2）

- 工程は superpowers のスキルに従う: brainstorming → using-git-worktrees → writing-plans →
  subagent-driven-development（G2 通過後）または executing-plans → finishing-a-development-branch
- **spec と plan の置き場は vault**: `../vault/projects/__PROJECT_NAME__/specs/`・`plans/`（スキルの既定 `docs/superpowers/` を上書きする）
- plan には PROCESS §2.2 の追加規約を載せる（Global Constraints の 2 行、task ごとの `**Level:**`・`**Eval:**` 行、Review Focus）
- Review Focus を書く前と不具合調査の着手時に `vault-search` で全プロジェクトの LEARNINGS を引き、行に出典パスを添える（PROCESS §10）
- **subagent-driven-development の最終レビューが clean になった時点で、作業フォルダを消す前に** `.superpowers/sdd/<plan>/progress.md`（ledger）を
  丸ごと `../vault/projects/__PROJECT_NAME__/plans/<plan名>.ledger.md` に保存し、L1 以上の Ruling と保留にした所見だけ LEARNINGS に 1 行ずつ append する（PROCESS §3.2）
- 完了を名乗る前に `bash scripts/verify.sh` を 1 回走らせ、出力を示す（PROCESS §9.2）

## セッション運用

**1 セッション = 1 つのまとまった作業単位。** 次を検知したら作業を続けず、締めの手順を実行して停止する。

- 作業単位が完了した
- ユーザーが無関係な別作業を始めようとしている
- **同じ論点でのやり直しが PROCESS §7 の上限に達した**

停止時の報告: 「作業単位が完了しました。MASTER 更新 / LEARNINGS 追記 / commit `<hash>`。→ セッションを切ることを推奨します」。
探索が行き止まりなら `/rewind` を提案する。`/clear` `/compact` `/rewind` `/new` は**ユーザーが入力するコマンド**で、AI は実行できない。
親セッションのモデル・effort は開始時に決め、途中で切り替えない。
ユーザー側: コンテキスト率が PROCESS §7 の暫定値を超えたら作業単位を畳みにいく。

## 締めの手順

1. 実装差分があれば整形（Claude Code: code-simplifier ／ Codex: PROCESS §8.1 の明示依頼）→ **verify を再実行** → PROCESS §8.1 のチェックで目視
   （テスト未整備の領域とコンテキスト逼迫時は省略し、次セッション冒頭に回す）
2. SDD で plan を回したなら、`plans/<plan名>.ledger.md` の**保存ファイルがあることを確かめる**（無ければ `git log` から分かる範囲で書き起こす）。
   plan を閉じたら tasks/_LEDGER.md へ task ごとに 1 行 append する
3. MASTER「現在地」を**上書き更新**（追記しない）
4. `vault/projects/__PROJECT_NAME__/LEARNINGS.md` へ **append**（`>>` ／ `Add-Content -Encoding UTF8`。Edit で全文を読み込まない）
5. commit
6. ユーザーがセッションを切る（Claude Code `/clear`、Codex `/new`）

## 委譲（PROCESS §2 が正）

- **vault の探索は `vault-search`、検証（テスト・lint・型チェック）は `verify`** サブエージェントに委譲する
  （テスト整備前は lint・型チェックのみ）
- 本体では**実装対象の仕様そのもの**を read する（要約でなく現物）
- **設計は委譲しない。実装の委譲は G2 通過後に subagent-driven-development で**（M判定の無い task・H を含む task は載せない。PROCESS §2.1・§2.4）。
  G2 前は executing-plans で自分が実装する
- 子のモデルは委譲のたびに格を明示する。格 → モデルは vault の `AI/Context/ROLE_BINDING.md` §8.2
- サブエージェントのターン上限は hook が機械的に掛ける。設置状態と確認方法は PROCESS §2.5

## その他のルール

- **作業前に vault の HEAD を確認する**（`git log -1`）。pull は起動前に人が行う（Codex はサンドボックス内で pull できない）
- 指示書は勝手に書き換えない。迷いは MASTER「未解決事項」、確定判断は DECISIONS.md
- **指示書をこの repo に複製しない。** 正本は vault 側（DECISIONS STD-F）
- vault の `HUMAN/`・`_archive/`・他プロジェクトは触らない（読み取り専用／対象外。vault-search の LEARNINGS 横断検索は読むだけ）
````

- [ ] **Step 6: new-project.ps1 を書き直す（ASCII のみ）**

`scripts/new-project.ps1` を全文置き換え:

```powershell
<#
.SYNOPSIS
  Scaffold a new project into the vault (specs) and a sibling code repo (pointer).
.DESCRIPTION
  1) Copy project_template spec docs into ..\vault\projects\<Name>\
  2) Stamp template_version (from VERSION) into every copied doc's frontmatter.
     Copy the tasks\ scaffold (_LEDGER) and create specs\, plans\, plans\_archive\
     (superpowers specs and plans live in the vault; PROCESS 2.2).
  3) Create ..\<Name>\ code repo folder (src\, scripts\verify.*, .gitignore,
     verify subagent for Claude Code + Codex, OpenCode tier agents).
  4) Write <Name>\CLAUDE.md and <Name>\AGENTS.md from scripts\pointer.template.md
     (the same ARCHITECT pointer; PROCESS 9.1).
  5) git init if git is available
  Paths are derived from this script's location, so it can be run from anywhere.
  Layout assumed: project_template and vault sit side by side under one parent
  (e.g. C:\Dev\GitHub\).
  NOTE: This script is intentionally ASCII-only so Windows PowerShell 5.1 parses
  it regardless of the system codepage. Japanese pointer text lives in
  scripts\pointer.template.md (data), read as UTF-8 at run time.
  NOTE: Runs on both Windows PowerShell 5.1 and PowerShell Core (pwsh) on macOS.
  On macOS: brew install --cask powershell, then
    pwsh ./scripts/new-project.ps1 proj-A
  ($IsMacOS/$IsLinux are $null on 5.1, which is falsy - the Windows branch wins.)
  NOTE: vault-search.md is NOT copied here. It is machine-scoped, not
  project-scoped: install it once per machine into ~\.claude\agents\
  (see scripts\README.md).
.EXAMPLE
  .\new-project.ps1 proj-A
#>
param(
  [Parameter(Mandatory = $true, Position = 0)]
  [string]$Name
)

$ErrorActionPreference = 'Stop'

# --- Validate name (separators or illegal filename chars silently break the layout) ---
if ($Name -notmatch '^[A-Za-z0-9][A-Za-z0-9_-]*$') {
  throw "invalid project name '$Name' (use letters, digits, '-', '_' only; no spaces or path separators)"
}

# --- Resolve paths from this script's location (Join-Path per segment: works on pwsh/mac too) ---
$TemplateRoot = Split-Path -Parent $PSScriptRoot            # ...\project_template
$GitHubRoot   = Split-Path -Parent $TemplateRoot            # ...\GitHub
$VaultRoot    = Join-Path $GitHubRoot 'vault'
$VaultProj    = Join-Path (Join-Path $VaultRoot 'projects') $Name
$CodeRepo     = Join-Path $GitHubRoot $Name
$AgentsDir    = Join-Path (Join-Path $CodeRepo '.claude') 'agents'
$CodexAgentsDir = Join-Path (Join-Path $CodeRepo '.codex') 'agents'

Write-Host "== new-project: $Name =="
Write-Host "  Template : $TemplateRoot"
Write-Host "  Vault    : $VaultProj"
Write-Host "  Code repo: $CodeRepo"
Write-Host ""

# --- Pre-checks ---
if (-not (Test-Path $VaultRoot)) {
  throw "vault not found: $VaultRoot  (put project_template and vault under the same parent folder)"
}
if (Test-Path $VaultProj) { throw "already exists (abort): $VaultProj" }
if (Test-Path $CodeRepo)  { throw "already exists (abort): $CodeRepo" }

# --- 1) Copy spec docs into vault/projects/<Name> (exclude template-management files) ---
New-Item -ItemType Directory -Path $VaultProj -Force | Out-Null
$exclude = @('POINTER_CLAUDE.md', 'README.md', 'CHANGELOG.md', 'START_HERE.md')
Get-ChildItem -Path $TemplateRoot -File -Filter *.md |
  Where-Object { $exclude -notcontains $_.Name } |
  Copy-Item -Destination $VaultProj
$specCount = (Get-ChildItem -Path $VaultProj -File -Filter *.md).Count
Write-Host "[1/5] copied specs    -> $VaultProj ($specCount docs)"

# --- 2) Stamp template_version (from VERSION) into every copied doc's frontmatter ---
$verFile = Join-Path $TemplateRoot 'VERSION'
$templateVersion = if (Test-Path $verFile) { (Get-Content -Path $verFile -Raw -Encoding UTF8).Trim() } else { 'unversioned' }
foreach ($doc in Get-ChildItem -Path $VaultProj -File -Filter *.md) {
  $lines = @(Get-Content -Path $doc.FullName -Encoding UTF8)
  if ($lines.Count -ge 2 -and $lines[0].Trim() -eq '---') {
    $close = -1
    for ($i = 1; $i -lt $lines.Count; $i++) { if ($lines[$i].Trim() -eq '---') { $close = $i; break } }
    if ($close -gt 1) {
      $fm   = @($lines[1..($close - 1)] | Where-Object { $_ -notmatch '^\s*template_version\s*:' })
      $rest = @($lines[$close..($lines.Count - 1)])
      $out  = @('---') + $fm + @("template_version: $templateVersion") + $rest
      Set-Content -Path $doc.FullName -Value $out -Encoding UTF8
    }
  }
}
Write-Host "[2/5] stamped version -> template_version=$templateVersion"

# --- 2b) tasks\ scaffold (_LEDGER) and the superpowers spec/plan folders (the vault is the source of truth) ---
$tasksSrc = Join-Path $TemplateRoot 'tasks'
if (Test-Path $tasksSrc) {
  Copy-Item -Path $tasksSrc -Destination $VaultProj -Recurse
} else {
  Write-Host "  WARNING: tasks\ scaffold missing - not copied"
}
foreach ($dir in @('specs', 'plans', (Join-Path 'plans' '_archive'))) {
  $target = Join-Path $VaultProj $dir
  New-Item -ItemType Directory -Path $target -Force | Out-Null
  Set-Content -Path (Join-Path $target '.gitkeep') -Value '' -Encoding UTF8
}
Write-Host "[2/5] vault layout    -> tasks\_LEDGER.md, specs\, plans\, plans\_archive\"

# --- 3) Create code repo folder with .gitignore and project-scope subagents ---
New-Item -ItemType Directory -Path $CodeRepo | Out-Null
New-Item -ItemType Directory -Path (Join-Path $CodeRepo 'src') | Out-Null
New-Item -ItemType Directory -Path $AgentsDir -Force | Out-Null
$gitignoreTpl = Join-Path $PSScriptRoot 'gitignore.template'
if (Test-Path $gitignoreTpl) {
  Copy-Item -Path $gitignoreTpl -Destination (Join-Path $CodeRepo '.gitignore')
} else {
  Write-Host "  WARNING: scripts\gitignore.template missing - code repo has no .gitignore"
}
$verifyAgent = Join-Path (Join-Path (Join-Path $TemplateRoot '.claude') 'agents') 'verify.md'
if (Test-Path $verifyAgent) {
  Copy-Item -Path $verifyAgent -Destination $AgentsDir
} else {
  Write-Host "  WARNING: .claude\agents\verify.md missing - not copied"
}
# Codex counterpart (TOML). vault-search is machine-scoped for both tools.
$verifyToml = Join-Path (Join-Path (Join-Path $TemplateRoot '.codex') 'agents') 'verify.toml'
if (Test-Path $verifyToml) {
  New-Item -ItemType Directory -Path $CodexAgentsDir -Force | Out-Null
  Copy-Item -Path $verifyToml -Destination $CodexAgentsDir
} else {
  Write-Host "  WARNING: .codex\agents\verify.toml missing - not copied"
}

# OpenCode subagents, one per tier (SDD Model Selection). OpenCode's task tool can only
# switch models through a defined agent. Claude Code and Codex pass the model on every
# dispatch, so they get no agent definitions. Model values follow ROLE_BINDING.
$ocSrc = Join-Path (Join-Path $TemplateRoot '.opencode') 'agent'
if (Test-Path $ocSrc) {
  $ocDst = Join-Path (Join-Path $CodeRepo '.opencode') 'agent'
  New-Item -ItemType Directory -Path $ocDst -Force | Out-Null
  Copy-Item -Path (Join-Path $ocSrc '*.md') -Destination $ocDst
} else {
  Write-Host "  WARNING: .opencode\agent missing - OpenCode tier agents not copied"
}

# verify.* = the real acceptance-check body (VERIFIER / PROCESS 9.2).
# verify.sh is the default entry on every OS (Windows: Git Bash); verify.ps1 is the
# entry for a person running checks interactively in PowerShell. The plan's Run: line fixes the entry.
$CodeScripts = Join-Path $CodeRepo 'scripts'
New-Item -ItemType Directory -Path $CodeScripts -Force | Out-Null
foreach ($pair in @(@('verify.sh.template', 'verify.sh'), @('verify.ps1.template', 'verify.ps1'))) {
  $src = Join-Path $PSScriptRoot $pair[0]
  if (Test-Path $src) {
    Copy-Item -Path $src -Destination (Join-Path $CodeScripts $pair[1])
  } else {
    Write-Host "  WARNING: scripts\$($pair[0]) missing - $($pair[1]) not placed"
  }
}
Write-Host "[3/5] created code    -> $CodeRepo (src, scripts\verify.*, .gitignore, verify agent x2, .opencode\agent)"

# --- 4) Pointers: CLAUDE.md (Claude Code) and AGENTS.md (Codex/OpenCode) get the SAME
#     ARCHITECT pointer. v4 has no separately launched implementer, so no role dispatch.
$tpl = Join-Path $PSScriptRoot 'pointer.template.md'
if (-not (Test-Path $tpl)) { throw "pointer template missing: $tpl" }
$body = (Get-Content -Path $tpl -Raw -Encoding UTF8).Replace('__PROJECT_NAME__', $Name)
foreach ($entry in @('CLAUDE.md', 'AGENTS.md')) {
  Set-Content -Path (Join-Path $CodeRepo $entry) -Value $body -Encoding UTF8
}
Write-Host "[4/5] wrote pointers  -> $CodeRepo\CLAUDE.md + AGENTS.md (same ARCHITECT pointer)"

# --- 5) git init if available ---
if (Get-Command git -ErrorAction SilentlyContinue) {
  Push-Location $CodeRepo
  git init -q
  Pop-Location
  Write-Host "[5/5] git init done"
}
else {
  Write-Host "[5/5] git not found, skipped (use GitHub Desktop Add > Create instead)"
}

Write-Host ""
Write-Host "Done: $Name (template $templateVersion)"
Write-Host "  Next steps:"
Write-Host "   1. Fill the [ ... ] placeholders in $VaultProj and set status: draft."
Write-Host "   2. Publish $CodeRepo via GitHub Desktop (Private recommended)."
Write-Host "   3. cd $CodeRepo   <-- start the agent HERE, not in the parent folder."
Write-Host "   Per PC (once): the subagent turn-cap hook and the pinned superpowers (scripts/README.md)."
if ($IsMacOS -or $IsLinux) {
  Write-Host "      Claude Code : claude --add-dir ../vault"
  Write-Host "      Codex       : codex --sandbox workspace-write --add-dir ../vault"
} else {
  Write-Host "      Claude Code : claude --add-dir ..\vault"
  Write-Host "      Codex       : codex --sandbox workspace-write --add-dir ..\vault"
}
Write-Host ""
Write-Host "  Launching from the parent folder breaks the pointer's sibling-relative"
Write-Host "  lookup and pulls HUMAN/ and _archive/ into the Grep/Glob scope."
Write-Host "  Use ONE agent per session (do not run both on this project at once)."
Write-Host "  Pull the vault before starting (Codex blocks network inside the sandbox)."
Write-Host ""
Write-Host "  Obsidian: add 'projects/$Name/plans/_archive/' to Settings > Files and"
Write-Host "  links > Excluded files, so finished plans and ledgers don't pollute the graph."
```

- [ ] **Step 7: 台帳・gitignore・説明文書を合わせる**

`tasks/_LEDGER.md` を全文置き換え（`YYYY-MM-DD` は実行日）:

````markdown
---
title: LEDGER
owner: Takeru
created: 2026-08-16
updated: YYYY-MM-DD
status: template
template_version: v4.0
---

# LEDGER — task 実測台帳

**書式区分: 追記のみ（append-only）。支柱ではない。**
書き直さない・並べ替えない・消さない。LEARNINGS と同じクラスの文書。

> **追記は `>>` / `Add-Content` で行う**（Edit で全文を読み込まない）。
>
> ```powershell
> Add-Content -Path tasks/_LEDGER.md -Value "| 2026-10-01-foo#3 | G2 | L0 | L0 | M | 1 | 0 | - | accepted |" -Encoding UTF8
> ```
>
> ```bash
> printf '%s\n' "| 2026-10-01-foo#3 | G2 | L0 | L0 | M | 1 | 0 | - | accepted |" >> tasks/_LEDGER.md
> ```

規約と閾値は PROCESS §5 / §7 が正。本書は実測だけを持つ。1 行 = plan の task 1 件（`<plan名>#<task 番号>`）。
fix round と保留の数は plan の `.ledger.md`（PROCESS §3.2）から数える。

## 指標の読み方（PROCESS §7 の差し替え根拠）

| 指標 | 意味するもの | 直す場所 |
|------|--------------|---------|
| **一発通過率**（fix round 0 で accepted） | plan の記述品質 | 低い → task の `Run:` / `Expected:` か Global Constraints の不足 |
| **実績L > 宣言L の割合** | 計画の浅さ | 高い → ゲート出口条件が甘い。G1 を見直す |
| **fix round が breaker に達した task** | task の粒度か plan の穴 | 多い → task を分割、plan を直す |
| **一致率** | **仕様の曖昧さの直接指標** | テンプレ改訂の効果測定の**主指標**。版数はここに紐づける |
| **保留の数** | reviewer 所見のうち受け入れなかったもの | 多い → reviewer の格か Review Focus を見直す |

> **ROLE_BINDING を変更したら、ここに区切り行を入れる**（対応表が変われば指標の意味が変わる）。
> `| — | — | — | — | — | — | — | — | ROLE_BINDING 変更 YYYY-MM-DD: xxx |`

20件たまった時点で分布を見て、PROCESS §7 の暫定値を実測に差し替える。
G4（close-out）でテンプレート本体へフィードバックする。

> **観測の主体は人間。** AI の自己申告は補助。判定は verify の終了コードが正。

---

## 台帳

| plan#task | gate | 宣言L | 実績L | Eval | fix round | 保留 | 一致率 | 結果 |
|-----------|------|-------|-------|------|-----------|------|--------|------|

<!-- 以降、下に追記する。ここから記録開始。 -->
````

`scripts/gitignore.template` の末尾に追記:

```
# --- superpowers の作業フォルダ（subagent-driven-development の ledger・brief。PROCESS §3.2 で vault へ回収する） ---
.superpowers/
```

`POINTER_CLAUDE.md` を全文置き換え（`YYYY-MM-DD` は実行日）:

````markdown
---
title: POINTER_CLAUDE (code-repo 用の道しるべの説明)
owner: Takeru
created: 2026-07-20
updated: YYYY-MM-DD
status: template
template_version: v4.0
---

# これは何か

**型A（DECISIONS STD-F）の橋渡しファイルの説明。** これ自体は指示書ではなく、
「指示書は vault 側にある。そこへ読みに行け」と AI に教える *道しるべ* についての解説。

**本文の実体は [`scripts/pointer.template.md`](./scripts/pointer.template.md) の 1 つだけ。** 編集するときはそちらを直すこと。

| 生成物 | 雛形 | 読むツール | 中身 |
|---|---|---|---|
| `CLAUDE.md` | `scripts/pointer.template.md` | Claude Code（自動） | ARCHITECT pointer |
| `AGENTS.md` | 同上（同じ本文） | Codex / OpenCode ほか（自動） | 同上 |

**各ハーネスは自分の入口しか自動で読まない。** Claude Code は `CLAUDE.md`、Codex/OpenCode は `AGENTS.md`。
人が起動するセッションは常に controller（= ARCHITECT）で、implementer と reviewer は委譲で立つ子だけなので、
**両方に同じ本文を置き、役割の判定はしない**（PROCESS §9.1）。

**同じプロジェクトを2つのツールで同時に触らないこと**（LEARNINGS と MASTER「現在地」が衝突する）。

## 通常は `scripts/new-project.ps1` が自動生成する

新規プロジェクトは `scripts\new-project.ps1 <name>` を実行すれば、コード repo に
プロジェクト名入りの `CLAUDE.md` と `AGENTS.md`（pointer）が自動で置かれる。
**手でコピーする必要はない。**

## 手動で置く場合

1. `project_template` のルート `*.md`（`POINTER_CLAUDE.md`・`README.md`・`CHANGELOG.md`・`START_HERE.md` を除く）と
   **`tasks/` フォルダ**（`_LEDGER`）を `vault/projects/<プロジェクト名>/` に**コピー**（＝指示書の正本）。
   frontmatter の `template_version` を `VERSION` の値にする。同じ場所に `specs/`・`plans/`・`plans/_archive/` を作る。
2. **コード用の別 repo**（例 `C:\Dev\GitHub\<プロジェクト名>\`、vault の外）を作る。
   フォルダ名は vault 側と**同じ名前**にする。
3. `scripts/pointer.template.md` の `__PROJECT_NAME__` を実際のプロジェクト名に置換して、
   コード repo の直下に **`CLAUDE.md`** と **`AGENTS.md`** の両方として保存する（同じ本文）。
4. `scripts/gitignore.template` を `.gitignore` として、`.claude/agents/verify.md`・`.codex/agents/verify.toml` を各ツールの `agents/` として、
   `scripts/verify.sh.template`・`verify.ps1.template` を `scripts/verify.sh`・`verify.ps1` として、
   `.opencode/agent/*.md` を `.opencode/agent/` として、コード repo にコピーする。
5. **そのコード repo の直下**でエージェントを起動する（どちらか一方）。起動コマンドと親フォルダ起動の禁止は
   [scripts/README.md](./scripts/README.md)「実行後にやること」。

## 名前の混同に注意

同じ `CLAUDE.md` という名前のファイルが2つある。

| 置き場所 | 中身 | 役割 |
|---|---|---|
| コード repo 直下 `CLAUDE.md` | pointer | vault への道しるべ。Claude Code が起動時に自動で読む |
| コード repo 直下 `AGENTS.md` | 同じ pointer | Codex/OpenCode が起動時に自動で読む |
| `vault/projects/<プロジェクト名>/CLAUDE.md` | 実装仕様 | 実装の一次ソース。読む順の最後 |

pointer は Claude Code の system prompt 側（prefix）に載るため、**小さく安定させる**。
仕様をここにインライン化しないこと。肥大した pointer は毎セッションのコストになる。

## pointer に何を書くか / 書かないか

**書く**（小さく、変わらないもの）

- vault の場所と探索順
- 起動位置の制約
- セッション種別ごとの読む順
- 工程の入口（superpowers のスキル名、spec・plan の置き場、ledger の回収）
- セッション運用（区切りの検知と提案）
- 委譲先のサブエージェント名
- 触ってはいけない領域

**書かない**（大きい、変わる）

- 仕様の中身 → `vault/projects/<プロジェクト名>/CLAUDE.md`
- コード規約の詳細 → `PATTERNS.md`
- 設計判断の理由 → `DECISIONS.md`
- 現在の作業状態 → `MASTER.md` §4
- superpowers のスキル本文（工程の手順はスキルが持つ）
````

`README.md`:
- 9 行目を `` - `tasks/_LEDGER.md` — task の実測台帳（追記のみ）。spec・plan の正本は vault の `specs/`・`plans/`（PROCESS §2.2）。 `` に
- 12 行目（`.claude/agents/` の行）の直後に `` - `.opencode/agent/` — OpenCode の格ごとの SDD agent（配布。値は ROLE_BINDING）。 `` を足す
- 15 行目（`docs/` の行）の直後に `` - `archive/` — 過去版（v3.0.3・v3.0.4）の再現に要る repo 外の物の写し。複製されない（[archive/README.md](./archive/README.md)）。 `` を足す
- 18 行目の `` `START_HERE.md`・`docs/` は雛形の管理用 `` を `` `START_HERE.md`・`docs/`・`archive/` は雛形の管理用 `` に
- 「生成されるもの」の `..\proj-A\` の 2〜3 行（`コード repo。...送り先になる）`）を次に:

```markdown
- `..\proj-A\` — コード repo。`src\` ／ `.gitignore` ／ `scripts\verify.*` ／ verify サブエージェント ／
  OpenCode の格ごとの agent ／ pointer `CLAUDE.md` ＋ `AGENTS.md`（**両方置く**。同じ本文で、各ハーネスは自分の入口しか自動で読まない）
```

- `..\vault\projects\proj-A\` の行を `` - `..\vault\projects\proj-A\` — 指示書コピー（正本）。spec・plan を置く `specs\`・`plans\` も作る `` に
- `起動コマンド（Windows / Mac、ARCHITECT / EXECUTOR 別）は` を `起動コマンド（Windows / Mac）は` に

`START_HERE.md`:
- `..\vault\projects\proj-A\` の行末に `。spec・plan を置く `specs\`・`plans\` も作る` を足す
- `..\proj-A\` の 3 行を次に:

```markdown
- `..\proj-A\` — コード repo（`src\`・`.gitignore`・`scripts\verify.*`・verify サブエージェント・
  OpenCode の格ごとの agent・pointer `CLAUDE.md` ＋ `AGENTS.md`。**両方置く**——同じ本文で、
  各ハーネスは自分の入口しか自動で読まない）
```

- 構成図の `│   ├── tasks\               # タスク契約（_TEMPLATE / _LEDGER / _archive）` を `│   ├── tasks\               # 実測台帳 _LEDGER（spec・plan は vault の specs\・plans\）` に
- 構成図の `.codex\hooks\` の行の直後に `│   ├── .opencode\agent\     # OpenCode の格ごとの SDD agent（配布）` を足す
- `├── vault\projects\proj-A\   # ← 指示書の正本（上の *.md と tasks\ がコピーされる）` を `├── vault\projects\proj-A\   # ← 指示書の正本（上の *.md と tasks\ がコピーされ、specs\・plans\ ができる）` に
- proj-A の木の `CLAUDE.md` 行のコメントを `# ARCHITECT pointer（Claude Code 自動読み）`、`AGENTS.md` 行を `# CLAUDE.md と同じ pointer（Codex/OpenCode 自動読み）` に。`.handoff\` の行を削除し、`.codex\agents\verify.toml` の行の直後に `    ├── .opencode\agent\     # 格ごとの SDD agent（OpenCode）` を足す

`ARCHITECTURE.md` §5 の木（54〜58 行目）を次に:

```
├── CLAUDE.md              # ARCHITECT pointer（Claude Code が自動で読む）
├── AGENTS.md              # CLAUDE.md と同じ pointer（Codex / OpenCode が自動で読む）
├── .gitignore             # .superpowers/（SDD の作業フォルダ）を含む
├── .claude/agents/        # verify（Claude Code 用ラッパー）
├── .opencode/agent/       # 格ごとの SDD agent（OpenCode 用）
```

（`.handoff/` の行を消し、`.codex/agents/` 以降の行はそのまま）

`scripts/README.md`:
- 「使い方」の番号付きリスト 1〜4 を次に:

```markdown
1. `..\vault\projects\proj-A\` に指示書をコピー
   （`POINTER_CLAUDE.md`・`README.md`・`CHANGELOG.md`・`START_HERE.md` を除く）し、`specs\`・`plans\`・`plans\_archive\` を作る
2. コピーした全文書の frontmatter に `template_version`（`VERSION` の値）を刻印
3. `..\proj-A\`（コード repo。`src\`・`.gitignore`・`scripts\verify.*`・verify 定義・OpenCode の格ごとの agent）を作成
4. `..\proj-A\CLAUDE.md` と `..\proj-A\AGENTS.md`（同じ ARCHITECT pointer）を生成
```

- 起動コマンドの PowerShell ブロックから `# Windows — EXECUTOR ...` 以下の 3 行、bash ブロックから `# Mac — EXECUTOR` 以下の 3 行を削除
- `codex --sandbox workspace-write --add-dir ..\vault # Codex（下の「Codex で運用する」参照）` の行コメントはそのまま
- 「Codex で運用する」の表の `**`AGENTS.md`**（Claude Code は AGENTS.md を読まないので共存できる）` を `**`AGENTS.md`**（中身は CLAUDE.md と同じ）` に
- 「2. 起動」の `（読み取りは概ね可能。EXECUTOR 用起動はこれを利用する）` を `（読み取りは概ね可能）` に
- 末尾近くの「## pointer.template.md / pointer.executor.template.md」節（見出しから `> `pointer.codex.template.md`（v1.x）は...廃止した。` まで）を次に置き換える:

```markdown
## pointer.template.md

コード repo に置く入口ファイルの雛形。`__PROJECT_NAME__` がスクリプトで置換され、**同じ本文が `CLAUDE.md`（Claude Code）と
`AGENTS.md`（Codex / OpenCode ほか）の両方**になる。各ハーネスは自分の入口しか自動で読まないので、両方置く。
v4 では単独で起動する実装役が無いので、役割の判定は置かない（PROCESS §9.1）。

内容の解説は [../POINTER_CLAUDE.md](../POINTER_CLAUDE.md)。v3 までの実装役用 pointer は v4.0 で廃止した（戻すときは v3.0.4 タグ）。
```

`scripts/test/refs.test.mjs` 47 行目の `else if (DOCS.includes(self) || f === 'tasks/_TEMPLATE.md') doc = f;` を `else if (DOCS.includes(self)) doc = f;` に（対象ファイルが無くなった）。

- [ ] **Step 8: 緑を確かめる**

Run: `node --test "scripts/test/*.test.mjs"`
Expected: `ℹ fail 0`（layout 7 + refs 4）

- [ ] **Step 9: Commit**

```bash
git add -A scripts tasks .opencode/agent POINTER_CLAUDE.md README.md START_HERE.md ARCHITECTURE.md
git commit -m "refactor!: one ARCHITECT pointer for both entry files, specs/plans in the vault, retire task contracts and .handoff"
```

---

### Task 7: DECISIONS — STD-K を足し、STD-F・G・H を書き換え、STD-J を退役

**Level:** L1 **Eval:** M

**Files:**
- Modify: `DECISIONS.md`（frontmatter、STD-F の 62〜63 行目、STD-G・STD-H・STD-J の全体、STD-J の後に STD-K）、`START_HERE.md`（標準 ADR の行、`.claude/agents/` の説明の後）
- Test: `scripts/test/layout.test.mjs`

**Interfaces:**
- Produces: `## STD-K:` 見出し（PROCESS §8.3・§1 冒頭、CHANGELOG が参照）

- [ ] **Step 1: 失敗する検査を足す**

```js
test('DECISIONS: STD-K owns the backbone, STD-J is retired, v3 wording is gone', () => {
  const d = read('DECISIONS.md');
  assert(d.includes('## STD-K:'));
  const stdJ = section('DECISIONS.md', '## STD-J:', '## STD-K:');
  assert(stdJ.includes('Supersedes'));
  assert(section('DECISIONS.md', '## STD-H:', '## STD-I:').includes('L2・L3'));
  const live = d.replace(stdJ, '');
  assert.deepEqual(['EXECUTOR', '.handoff', 'executor', 'Pipeline', 'pipeline/', 'PROCESS §10.'].filter(w => live.includes(w)), []);
});
```

- [ ] **Step 2: 赤を確かめる** — Run: `node --test "scripts/test/*.test.mjs"` → Expected: FAIL 1 本（`DECISIONS: STD-K ...`）

- [ ] **Step 3: DECISIONS を書き換える**

frontmatter: `updated: YYYY-MM-DD`、`template_version: v4.0`。

STD-F の 62〜63 行目:

```markdown
  指示書は `vault/projects/<name>/` が正本。コード repo 直下には入口 pointer
  （`CLAUDE.md` と `AGENTS.md`。同じ本文で両方必須、PROCESS §9.1）と `scripts/verify.*` を置き、指示書は置かない。
  spec・plan の正本も vault（コード repo への写しは禁止しない）。
```

STD-G を全体置き換え:

```markdown
## STD-G: 役割を分離し、モデル名を文書に書かない

- **状況**: 設計と実装で必要な能力・コストが異なる。一方でモデルは短期間で入れ替わり、
  文書にモデル名が散ると差し替えのたびに全文書を書き換えることになる。
- **決定**: 文書には**役割名のみ**を書く。「ハーネス × 格 → モデル」の対応表と reviewer 採用線は
  `vault/AI/Context/ROLE_BINDING.md` の 1 か所（MASTER §5 はそこへのポインタ。プロジェクトごとに書くと N 箇所になるため）。
  モデルの格（最安 / 標準 / 最上位）は subagent-driven-development の controller が task ごとに選び、ハーネスは人が起動時に選ぶ（STD-K）。
  役割の要件は能力（推論の深さ / スループット / 決定性）で記述し、製品名で記述しない。
  同じ理由で、plan にツール固有の指示を書かない（PROCESS §4.2）。
  **vault への書き込みは controller（= ARCHITECT）のみ**とし、子の記録は controller が SDD の ledger ごと回収する（PROCESS §3.2）。
- **理由**: モデル・ハーネス交代を「表の1行の書き換え」に閉じ込める。
  書き込み経路が1本なら、glob のミススコープで仕様が壊れない。
- **影響**: PROCESS §1 が役割の定義、ROLE_BINDING が対応表。両者を混ぜない。
  不可逆層（L2）に触れる task は最上位の格に逃げず、M+A を必須とする（PROCESS §5.4.1）。
  v4.0 で契約雛形の frontmatter による処理系の宣言を廃止した（v3 系プロジェクトは ROLE_BINDING の §1〜§7、v4 系は §8 に従う）。
```

STD-H を全体置き換え:

```markdown
## STD-H: 不可逆層・概念の後退は修正せず再生成する

- **状況**: 実装が速く安い場合、「動かない→直す」より「仕様を直して捨てて再生成」のほうが安い場面がある。
  一方で L0・L1 の小さな食い違いまで捨てると、subagent-driven-development の fix round（同じ implementer に所見を戻す）より遅い。
- **決定**: L0・L1 は SDD の fix round と Ruling で直す。**L2・L3 の後退では実装差分を破棄し、spec・plan を直して該当 task を再生成する。**
  再生成の単位は plan の task 1 件（L3 は下流の task を含む）。再生成の上限は PROCESS §7。
- **理由**: 不可逆層と概念の欠陥は、コードの継ぎ接ぎでなく仕様の修正として蓄積させたい。
  失敗した文脈がコードに残らず、埋没費用が働かない。
- **影響/トレードオフ**: 粒度を「捨てても惜しくない」大きさに保つ制約が生じる（task の粒度は writing-plans が持つ）。
  不可逆層に既に永続影響が出た task は例外（PROCESS §4.3）。v4.0 で範囲を L1 以上から L2・L3 に縮めた。
```

STD-J を全体置き換え:

```markdown
## STD-J: （退役）Pipeline（名前付き実行プリセット）

- **Supersedes**: v4.0 で STD-K に置き換えた。`pipeline/`・プリセット・専用 agent・Workflow は削除した。
- 本文と経緯は `v3.0.3`・`v3.0.4` タグ、マシン側の写しは `archive/machine-v3.tar.gz`。
```

STD-J の直後（`---` の前）に追加:

```markdown
## STD-K: 工程の背骨は superpowers。template は判定と階層だけを持つ

- **状況**: v3 までは工程（役割分担・契約・監査・独立 Eval・差戻し）を template 自身が持ち、名前付き実行プリセット（STD-J）で自動化しようとした。
  起動の儀式、Workflow の外にある修正ループ、JSON スキーマによる判定の 3 点で、オーナーの優先順位（速度 > トークン > Eval）に逆行した。
  superpowers（brainstorming・writing-plans・subagent-driven-development）は同じ工程を持ち、3 ハーネスで 1 周閉じることを確かめた（2026-09-22〜23）。
- **決定**: 工程の順序と状態（spec・plan・ledger）、task の粒度、2 段レビュー、fix round、モデルの格の選び方は superpowers が持つ。
  template は superpowers に無い規約——判定種別 M/A/O/H、後退階層 L0〜L3、ゲート G0〜G4、フィクスチャの固定、受入の最終判定（`verify.sh`）、
  vault の正本性、学びの回路——だけを持ち、plan に写す追加規約は PROCESS §2.2 に置く。**同じ規約を両方に書かない。**
  使う版は `scripts/README.md`「superpowers の版」に固定する。
- **理由**: 同じ工程を 2 つ持つと、どちらが正かを毎回判断することになる。借りられるものは借り、判断の基準（何を委譲してよいか、いつ止めるか）だけを持つ。
- **影響/トレードオフ**: v4.0 で名前付き実行プリセット・契約雛形・コード repo の受け渡しフォルダ・実装役用 pointer を退役した。
  superpowers の改版は工程の変更になるので、版を上げるときは design-review を通す。戻り先は `v3.0.3`・`v3.0.4`（`archive/README.md`）。
  既存プロジェクトは追従しない。
```

`START_HERE.md`: `**DECISIONS.md の標準ADR（STD-A〜J）**` を `**DECISIONS.md の標準ADR（STD-A〜K。STD-J は退役）**` に。`- **`.claude/agents/`** — vault 探索と検証の委譲先...` の行の直後に次を足す:

```markdown
- **工程は superpowers**（DECISIONS STD-K）— 版と導入は `scripts/README.md`「superpowers の版」。
```

- [ ] **Step 4: 緑を確かめる** — Run: `node --test "scripts/test/*.test.mjs"` → Expected: `ℹ fail 0`

- [ ] **Step 5: Commit**

```bash
git add DECISIONS.md START_HERE.md scripts/test/layout.test.mjs
git commit -m "docs(decisions)!: STD-K superpowers backbone; narrow STD-H to L2/L3; retire STD-J"
```

---

### Task 8: PROCESS 冒頭〜§4 を書き換える（役割・委譲・plan の追加規約・後退・再生成）

**Level:** L1 **Eval:** M

**Files:**
- Modify: `PROCESS.md:1-247`（frontmatter、冒頭、§1〜§4）
- Test: `scripts/test/layout.test.mjs`

**Interfaces:**
- Consumes: `## STD-K:`（Task 7）、`plans/<plan名>.ledger.md`（Task 6）
- Produces: PROCESS `### 2.2 plan に載せる追加規約`（pointer・README・DECISIONS が参照）、`### 3.2 ledger の回収（逆流の経路）`、`### 4.4`（§7 の「再生成の上限」が参照）。見出し番号 1.1・1.2・2.1〜2.5・3.1〜3.3・4.1〜4.4 は維持する（他文書の参照を壊さない）

- [ ] **Step 1: 失敗する検査を足す**

```js
test('PROCESS head through §4 speaks superpowers roles', () => {
  const body = section('PROCESS.md', '# PROCESS', '## 5. 受入判定');
  assert.deepEqual(['EXECUTOR', '.handoff', 'executor', 'Pipeline', 'pipeline', 'タスク契約', '契約 §',
    'level_declared', '_TEMPLATE', '§10.'].filter(w => body.includes(w)), []);
  for (const w of ['controller', 'implementer', 'reviewer', '### 2.2 plan に載せる追加規約', 'plans/<plan名>.ledger.md']) assert(body.includes(w), w);
});
```

- [ ] **Step 2: 赤を確かめる** — Expected: FAIL 1 本

- [ ] **Step 3: frontmatter と冒頭（12〜23 行目）を書き換える**

frontmatter: `updated: YYYY-MM-DD`、`template_version: v4.0`。12〜23 行目を次に:

```markdown
**位置づけ**: 支柱8本のうち「どう進めるか」を担う。
PATTERNS が「コードの書き方」、本書が「作業の回し方」。混ぜない。

**工程の順序と状態は superpowers が持つ**（DECISIONS STD-K）。本書は superpowers に無い規約
——判定種別・後退階層・ゲート・フィクスチャの固定・受入の最終判定・vault の正本性・学びの回路——だけを持つ。
superpowers のスキル本文を本書に写さない。

**書式**: 静的記述。**その都度書き直す**（追記しない）。
判定記録は DECISIONS の `G-*`、実測は `tasks/_LEDGER.md`、学びは LEARNINGS。
本書に履歴を溜めない。

**読む人**: controller（= ARCHITECT）。implementer と reviewer には plan の Global Constraints と task 本文だけが渡る（§2.2）。

**各規約は 1 箇所に 1 回。** 数値の上限はすべて §7 の表に置き、他の文書は §7 を参照する。
ハーネス固有の手順は §8・§9 と `scripts/README.md` に置き、plan には書かない（§4.2）。
本書が指す `scripts/`・`.codex/hooks/`・`.claude/hooks/`・`.opencode/` は雛形 repo `project_template` にあり、vault へは複製されない。
```

- [ ] **Step 4: §1 を全体置き換え（27〜74 行目。`## 1. 役割` から `§1.2` の末尾まで）**

~~~markdown
## 1. 役割

**文書本文には役割名しか書かない。** モデル名は文書に書かず、「ハーネス × 格 → モデル」の対応表は
`vault/AI/Context/ROLE_BINDING.md` の 1 箇所に置く。

| 役割 | 責務 | 実体 |
|------|------|------|
| **controller（= ARCHITECT）** | spec・plan、推論、名寄せ設計、オントロジー、モデリング、フィクスチャ固定、ゲート判定、Ruling、後退の解決、vault への書き込み | 人が起動するセッション。最上位の推論。**単一スレッド。並列化しない** |
| **implementer** | plan の task 1 件の実装と commit | subagent-driven-development が task ごとに新しく立てる子 |
| **reviewer** | task ごとの仕様適合・品質の判定と、最後の全ブランチレビュー | 同上。reviewer 席に置けるモデルの基準は ROLE_BINDING |
| **VERIFIER** | 受入判定の実行と結果の要約 | **スクリプト**（`scripts/verify.sh`。§9.2）。モデルでない |

implementer と reviewer の手順（dispatch・fix round・Ruling・ledger）は subagent-driven-development が持つ。
モデルの格（最安 / 標準 / 最上位）は controller が task ごとに選ぶ（同スキルの Model Selection）。ハーネスは人が起動時に選ぶ。

### 1.1 役割はハーネスと独立

どのツールで動かすかと、どの役割かは別軸。人が起動するセッションは常に controller で、
implementer と reviewer は controller が委譲で立てる子だけ。単独で起動する実装役は無い（§9.1）。

### 1.2 vault への書き込みは controller のみ（不変条件）

**vault（`vault/projects/<name>/`）に書き込むのは controller だけ。**
implementer・reviewer・VERIFIER は vault を**読むだけ**（spec・plan の中身は controller が brief に写して渡す）。

| 役割 | vault | コード repo |
|------|-------|------------|
| controller | **読み書き** | 読み書き |
| implementer | 読みのみ | 読み書き（worktree のブランチに commit） |
| reviewer | 読みのみ | 読みのみ |
| VERIFIER | 読みのみ | 読みのみ |

理由: 書き込み経路が1本なら、glob のミススコープや暴走で仕様が壊れることがない。
second-brain の正本性はこの非対称性で保たれている。

子の報告と Ruling は SDD の作業フォルダ（`<コード repo>/.superpowers/sdd/<plan>/`、git 管理外）に置かれ、
controller が ledger ごと vault へ回収する（§3.2）。
~~~

- [ ] **Step 5: §2.1 と §2.2 を全体置き換え（80〜117 行目）**

~~~markdown
### 2.1 何を委譲するか

**読むことは委譲できる。**

- vault / 過去判断の探索（`vault-search`）
- テスト・lint の実行と失敗箇所の特定（`verify`）
- ログ・トレースの調査
- コードベースの棚卸し

**実装の委譲は G2 通過後に subagent-driven-development で行い、task ごとの reviewer gate を必ず通す。**
G2 前は executing-plans（controller 自身が実装し、最後に reviewer を 1 回）か、brainstorming の spike / bounded で進める。

**委譲しない**: 設計・アーキテクチャ判断、M判定を持たない task、H を含む task（§5.2）。

**仕様は要約でなく現物を本体で読む。**

> この分類は設計時に確定済み。実行時に再評価しない。

### 2.2 plan に載せる追加規約

plan の書式は writing-plans が持つ（Global Constraints・Review Focus・Interfaces・ステップ）。
本書はそこに次だけを足す。**writing-plans の本文は変えない。**
plan の置き場は `vault/projects/<name>/plans/`、spec は `specs/`（スキルの既定を上書きする。pointer に 1 行）。

| 足すもの | plan のどこに |
|---|---|
| 「implementer は計画済みのテストを変えない（足すのは可）」 | Global Constraints に 1 行（§5.3） |
| 「ARCHITECTURE §11 の要素に触れる変更は Level が L2 の task だけ。ほかの task で必要になったら BLOCKED で返す」 | Global Constraints に 1 行（§3.1） |
| PATTERNS・GLOSSARY の制約（原文のまま） | Global Constraints |
| `**Level:** L0〜L3 **Eval:** M / M+A` | 各 task の見出しの直下に 1 行 |
| 「judge が緑でも守られた証拠にならない面」と、vault-search で引いた過去の失敗（出典パス付き） | Review Focus（§10） |

Eval の意味: **M** = task の `Run:` / `Expected:` と `scripts/verify.sh`。**M+A** = 同じ brief を N 本の worktree に渡して出力を比べる（§5.4）。
H を含む task は plan に書いてよいが SDD に載せない（controller が実装する）。

**implementer と reviewer に渡るのは plan の Global Constraints と task 本文だけ。** 必要な制約の転記漏れは controller の責任。
正本は設計文書で、plan は寿命の短い派生物（完了したら `plans/_archive/`。§9.5）。矛盾したら設計文書が勝つ。

**plan の自己点検に 1 項目足す（データ越境）。** 外部 API で動く格を使う task があるなら、plan は社外に出る。

- [ ] plan に固有名詞（顧客名・仕入先名・製品型番）が含まれていないか
- [ ] 数値（単価・原価・数量）が実値でなく代表値になっているか
- [ ] フィクスチャが匿名化済みか

該当する場合は匿名化するか、**その task をローカルで動く格に切り替える。**
どちらを取るかは情報資産分類のルールに従う。この判断は本書より上流にある。
~~~

§2.3 はそのまま。§2.4 の 2 か所を置き換える: `**G2 通過後**（§6）。それ以前は EXECUTOR に実装を出さない。` → `**G2 通過後**（§6）。それ以前は subagent-driven-development に実装を出さない。`、`書かない代わりに**委譲しない**` → `書かない代わりに**委譲しない**（executing-plans で controller が実装する）`。§2.5 はそのまま。

- [ ] **Step 6: §3 の表・§3.1・§3.2 を置き換える（152〜188 行目）**

~~~markdown
| 層 | 境界 | 誰が解決するか | 実装差分 |
|----|------|---------------|---------|
| **L0** | 実装内部 | implementer が自己解決。reviewer の所見は fix round で直す | 保持 |
| **L1** | インターフェース・依存 | implementer が BLOCKED か所見で返し、controller が Ruling で決めて fix round | 保持（fix round で直す） |
| **L2** | **不可逆層**（ARCHITECTURE §11） | 停止。ARCHITECTURE §11 と DECISIONS を改訂し、spec・plan を直す | **破棄**して該当 task を再生成（永続影響がある場合は §4.3） |
| **L3** | 概念モデル・語彙 | 停止。GLOSSARY / オントロジーから再設計し、spec・plan を直す | **破棄。下流 task も全て再生成** |

### 3.1 判定は事前宣言との比較で行う

plan の各 task の `**Level:**` より**上の階層に触れる必要が生じた時点**がトリガー。
implementer は BLOCKED で返す（plan の Global Constraints に 1 行。§2.2）。
「エラーが N 回続いたら」のような主観的基準は使わない。これで implementer 側で機械的に検知できる。

> **宣言は自己申告である。** ARCHITECTURE の**不可逆層（L2境界）**由来の
> **無条件検査が赤になった時点**も、`**Level:**` の宣言に優先する後退トリガーとする
> （`vault/AI/Decisions/2026-09-05_invariant-eval-kind.md`）。
> スイートを持たないプロジェクトでは走る検査が無いだけで、規約としては同じに読める。

### 3.2 ledger の回収（逆流の経路）

implementer・reviewer しか観測できない情報（実行計画、実データの例外、ライブラリの癖、受け入れなかった所見）は
SDD の ledger（`.superpowers/sdd/<plan>/progress.md`）に Ruling と保留として残る。
**subagent-driven-development は最終レビューが clean になると作業フォルダを削除する。** その前に controller が回収する。

```
.superpowers/sdd/<plan>/progress.md
  → 丸ごと vault/projects/<name>/plans/<plan名>.ledger.md へ保存（ファイルの有無で観測できる）
  → L1 以上の Ruling と保留にした所見だけ LEARNINGS に 1 行ずつ append
  → L2 以上なら MASTER §6 に1行
```

回収が漏れると設計が現実から浮く。**これが唯一の逆流経路。** plan を閉じる前に保存ファイルがあることを確かめる（pointer の締めの手順）。
~~~

§3.3 はそのまま。

- [ ] **Step 7: §4 を全体置き換え（206〜247 行目）**

~~~markdown
## 4. 修正か再生成か

**L0・L1 は subagent-driven-development の fix round と Ruling で直す**（回数の上限と breaker は同スキルが持つ）。
**L2・L3 の後退が確定したら、該当 task の実装差分を破棄し、spec・plan を直して再生成する。修正しない。**

```
git restore .        # または worktree のブランチを破棄
```

理由は3つ。

1. 失敗した文脈がコードに残らない（アドホック修正の堆積を構造的に防ぐ）
2. 埋没費用が働かないので、**後退の心理的コストが消える**
3. 仕様の欠陥が、コードの継ぎ接ぎではなく**仕様の修正として蓄積**される

### 4.1 再生成の単位

**再生成の単位 = plan の task 1 件の差分**（L3 は下流の task を含む）。task の粒度は writing-plans が決める。
1 task の差分が「捨てるのが惜しい」サイズなら、粒度が誤っている。plan を直して分割する。

### 4.2 plan はハーネス非依存で書く

plan に**ツール固有の指示を書かない**（「〜プラグインを呼べ」「〜エディタで開け」等）。
plan は入出力と受入の約束であってプロンプトではない。プロンプト前提で書かれた仕様は、
ハーネスやモデルが変わった時点で移行不能になる。ツール固有の手順は §8 に置く。
例外は受入コマンドの実行入口（`bash scripts/verify.sh`。§9.2）で、task の `Run:` に書く。

### 4.3 例外: 不可逆層に触れた task

ARCHITECTURE §11 の要素に既に永続的な影響が出ている場合、破棄できない。
この場合に限り、**前進スクリプトと後退スクリプトのペア**を作り、新旧を並存させる移行期間を置く。
ad hoc な修正はここでも認めない。

### 4.4 やらないこと

- **L2・L3 を fix round で通るまで回す。** 再生成上限（§7）を超えたら止めて spec から見直す
- **破棄せずに「一部だけ活かす」。** 判断コストが再生成コストを上回る
~~~

- [ ] **Step 8: 緑を確かめる**

Run: `node --test "scripts/test/*.test.mjs"`
Expected: `ℹ fail 0`（refs の `§` 参照も通る。PROCESS §2.2・§3.2・§4.2・§4.4 は見出しが残っている）

- [ ] **Step 9: Commit**

```bash
git add PROCESS.md scripts/test/layout.test.mjs
git commit -m "docs(process)!: roles, delegation, plan add-ons, ledger collection, regenerate only L2/L3"
```

---

### Task 9: PROCESS §5〜§10 と、implementer・VERIFIER が見る文書を書き換える

**Level:** L1 **Eval:** M

**Files:**
- Modify: `PROCESS.md`（§5.1〜§5.4.2、§5.6 の削除、§6.4、§7、§8.1、§8.3、§9、§10）
- Modify: `PATTERNS.md:13-14, 64`、`GLOSSARY.md:24`、`LEARNINGS.md:36, 49-52`、`MASTER.md:34, 45, 114`、`ARCHITECTURE.md:110-112`、`.claude/agents/verify.md:21, 27, 31`、`.codex/agents/verify.toml:22, 24, 28`、`scripts/verify.sh.template:4, 19-20`、`scripts/verify.ps1.template:4, 18`
- Test: `scripts/test/layout.test.mjs`

**Interfaces:**
- Consumes: §2.2（Task 8）、ROLE_BINDING の reviewer 採用線（Task 12 で `### 8.3 reviewer 採用線` として置く。本 task の §7 はそこを参照する）
- Produces: PROCESS `## 10. 学びを引く（pull 型）`（pointer・LEARNINGS・vault-search が参照）、§7 の行「蒸留の契機」「撤退条件（v4）」

- [ ] **Step 1: 失敗する検査を足す**

```js
test('PROCESS carries no v3 machinery; §7 has the v4 rows; §10 pulls learnings', () => {
  const p = read('PROCESS.md');
  assert.deepEqual(['EXECUTOR', '.handoff', 'executor', 'Pipeline', 'pipeline', 'タスク契約', '契約 §',
    'level_declared', '_TEMPLATE', '§10.', '捏造率', '### 5.6'].filter(w => p.includes(w)), []);
  const s7 = section('PROCESS.md', '## 7. 暫定閾値', '## 8.');
  for (const w of ['撤退条件', '蒸留の契機', 'reviewer 採用線']) assert(s7.includes(w), w);
  for (const w of ['Pipeline の差戻し', 'agent の maxTurns', '契約の長さ']) assert(!s7.includes(w), w);
  assert(p.includes('## 10. 学びを引く（pull 型）'));
});

test('docs the implementer and VERIFIER see speak plans, not contracts', () => {
  assert.deepEqual(mentions(['PATTERNS.md', 'GLOSSARY.md', 'LEARNINGS.md', 'MASTER.md', 'ARCHITECTURE.md',
    '.claude/agents/verify.md', '.codex/agents/verify.toml', 'scripts/verify.sh.template', 'scripts/verify.ps1.template'],
    ['EXECUTOR', 'タスク契約', '契約 §', 'tasks/T-']), []);
});
```

- [ ] **Step 2: 赤を確かめる** — Expected: FAIL 2 本

- [ ] **Step 3: §5 を書き換える**

§5.1 の 3 の `含めるならそのタスクは委譲しない` → `含めるならその task は委譲しない`。§5.2 はそのまま。

§5.3 を全体置き換え:

```markdown
### 5.3 M判定の規約

- **期待値の実体はテスト側に置く。** plan の task には `Run:`（コマンド）と `Expected:` を書く
- **テストとフィクスチャ（入力と期待出力の対）は controller が plan に書く**（writing-plans はテストコードを plan に書く）。意味は設計側
- **implementer は計画済みのテストを変えない。足すのは可**（自分の実装が通る判定に書き換えさせないため。plan の Global Constraints に 1 行。§2.2）
- 実行は `scripts/verify.sh`（§9.2）。完了を名乗る前に controller が 1 回走らせる（verification-before-completion の検証コマンドにする）
- **不可逆層（L2境界）由来の無条件ステップは `verify.sh` から外さない。**
  個別 task の受入と同じ棚に置くが、**task の受理で役目を終えない**（`vault/AI/Decisions/2026-09-05_invariant-eval-kind.md`）
- **「judge が緑でも守られた証拠にならない面」を controller が plan の Review Focus に書く。** reviewer が直接確かめる面であり、
  下流の判定を緩める前提になる

M判定を書けないときは、task を plan に載せずに戻す。

| 症状 | 原因 | 対処 |
|------|------|------|
| 期待出力を書けない | 仕様が未確定 | 設計を先に閉じる |
| 期待出力が多すぎる | 粒度が大きい | plan を直して分割 |
| 「見れば分かる」以外に表現できない | H の領域 | SDD に載せない。controller が実装する |
```

§5.4 の置き換え（5 か所）:
- `1. **同一の契約**から独立に N 個実装（既定 N=3）。` → `1. **同じ brief**（plan の task 本文と Global Constraints）から独立に N 個実装（N は §7）。`
- `各 worktree で EXECUTOR を1つずつ起動する。並列オーケストレータを使う場合も` → `各 worktree で implementer を 1 本ずつ立てる（SDD の dispatch を worktree ごとに分ける）。並列オーケストレータを使う場合も`
- `比較面は契約 §6 に事前宣言` → `比較面は plan の task に事前宣言`
- 結果表の `**コードでなく契約を直す。** 不一致点が修正箇所。N個すべて破棄して再生成` → `**コードでなく plan を直す。** 不一致点が修正箇所。N個すべて破棄して再生成`
- 結果表の `粒度が大きすぎる。分割して再起票` → `粒度が大きすぎる。plan を直して分割`
- `**全タスクにかけない。**` → `**全 task にかけない。**`、`L2 に触れるタスクと、` → `L2 に触れる task と、`

§5.4.1 を全体置き換え:

```markdown
### 5.4.1 不可逆層に触れる task は M+A（必須）

**controller が自分で実装して済ませない。** 不可逆層（ARCHITECTURE §11）こそ、
仕様が閉じていなければならない場所であり、閉じていないなら**実装前に露出させる**必要がある。

- `**Level:** L2` の task は `**Eval:** M+A` にし、N 本（§7）で回す。implementer の格は SDD の Model Selection に従う（最上位に逃げない）
- 一致率が合格線（§7）に届かなければ、**plan を直して全て再生成する**
- controller は結果（一致率と不一致点）を必ず自分で確認する

最上位の格に投げると「なんとなく正しく動くもの」ができ、
**仕様が閉じていないことに気づけないまま L2 が確定する。** これが最も高くつく失敗。
```

§5.4.2 の置き換え:
- `3実装が同じ契約に従う以上、契約の穴には全員が同じように落ちる。` → `N 実装が同じ plan に従う以上、plan の穴には全員が同じように落ちる。`
- `- 契約 §4 裁量範囲に挙げた選択肢は、**受入判定でその全てが通ることを\n  ARCHITECT が事前に確認する**。挙げた以上、EXECUTOR はそれを選ぶ権利がある` → `- plan の task が許した選択肢は、**受入判定でその全てが通ることを\n  controller が事前に確認する**。許した以上、implementer はそれを選んでよい`
- `**欠落の受け皿は、契約から独立した` → `**欠落の受け皿は、plan から独立した`

§5.5 はそのまま。**§5.6（`### 5.6 起票時のチェック（データ越境）` から §5 の末尾まで）を削除**（§2.2 に移した）。

- [ ] **Step 4: §6.4 の G2・G4 を書き換える**

G2 の必達: `` `tasks/_TEMPLATE.md` を本プロジェクト用に調整済み `` → `§2.2 の追加規約を本プロジェクト用に調整済み（PATTERNS・GLOSSARY から Global Constraints に写す行が決まっている）`。
`**通過後に実装委譲が開く。通るまで EXECUTOR に実装を出さない。**` → `**通過後に実装委譲が開く。通るまで subagent-driven-development に実装を出さない。**`

G4 の必達: `` `tasks/` の accepted 分を archive `` → `` `plans/` の完了分（plan と `.ledger.md`）を `plans/_archive/` へ移す ``

- [ ] **Step 5: §7 を全体置き換え（`## 7. 暫定閾値` から `> **観測の主体は人間。**` の行まで）**

```markdown
## 7. 暫定閾値（期限つき運用）

**数値の上限はすべてこの表に置く。他の規約文書は本節を参照し、値を写さない。**
例外は 2 つ。plan の Global Constraints への転記（implementer は本書を読めない。plan は短命な派生物なので §2.2 の転記と同じ扱い）と、
reviewer 採用線（モデルを受け入れるかどうかの基準で全プロジェクト共通なので、vault の ROLE_BINDING に置く）。
superpowers が持つ上限（fix round の回数・breaker）は写さない。
実測が無い間の仮置き。**20 件で `tasks/_LEDGER.md` の分布を見て差し替え、本節を書き換える**（差し替えは v4 とは別の作業）。
実測 0 件（2026-09-22 時点）。

| 項目 | 暫定値 | 適用先 | 差し替えの根拠 |
|------|--------|--------|---------------|
| 再生成の上限 | 3回 | L2・L3 の task 1 件（§4.4） | 超えたら停止して spec から見直す |
| 同一論点の反復停止 | 2回 | controller の同一論点 | SYSTEM_SPEC §10。超えたら停止して報告 |
| サブエージェントのツール呼び出し | 個別 250 / セッション合計 1,500 / 100 ごとに通知 | hook（`.codex/hooks/README.md`） | 278 本の実測分布（中央値 14・90% 点 66・暴走 842） |
| A判定の N | 3 | L2・言語化しにくい task | 一致率の分散 |
| A判定の合格線 | 100% | 同上 | 当面は妥協しない |
| コンテキスト率 | 50% で作業単位を畳む | controller セッション | LEARNINGS 付録の観測 |
| 蒸留の契機 | 同じ教訓が 2 プロジェクトで出たら `AI/Lessons` へ | LEARNINGS（§10） | 蒸留した件数と再発の有無 |
| 撤退条件（v4） | 試行 1 件目は次のどちらかで v3.0.4 への戻しを検討する: ① **完走できない** — ERP の既存 task 1 件を v4 の plan → subagent-driven-development で回し、`verify.sh` が通って merge できる状態まで届かない ② **手戻りが ERP の実績より明らかに悪い** — fix round が breaker（SDD の上限）に達した task が 1 件でも出る（ERP の v3 実績はほぼ全件が再生成 0 回）。所要時間（plan の承認 → merge できる状態）と人の介入回数は 1 件目では記録だけにし、3 件たまったら ERP `tasks/_LEDGER.md` の「経過」（準備 → 納品）と比べて倍率を決め、本行を書き換える | ERP のピンを v4 に上げる前の試行 | 試行 3 件の実測 |
| reviewer 採用線 | vault の ROLE_BINDING §8.3 が正（値を写さない） | reviewer に使うモデル・effort の採用 | — |

> **観測の主体は人間。** AI の自己申告（「通りました」）は補助。判定は verify の終了コードが正。
```

- [ ] **Step 6: §8.1 冒頭と §8.3 を書き換える**

§8.1 の最初の 2 文（`実装フェーズが完了したら、コミット前に 1 パス整形する。順序は` と次行の太字）を次に:

```markdown
plan の実装が終わったら、finishing-a-development-branch の前に 1 パス整形する。順序は
**整形 → verify 再実行（コードが変わったため必須）→ 下のチェックで目視 → commit → finishing。**
```

§8.3 を全体置き換え:

```markdown
### 8.3 ワークフロー系スキルの線引き

**工程は superpowers のスキルに従う**（DECISIONS STD-K）。本書・pointer は superpowers に無い規約だけを持つ（冒頭）。
superpowers 以外のワークフロー系スキル（工程・レビューの手順を持つもの）を同じ plan に重ねない。
同一差分にレビュー系ツールを重ねない（§8.2 の ponytail は SDD の reviewer が見ていない差分に限る）。
使う版は `scripts/README.md`「superpowers の版」が正。
```

- [ ] **Step 7: §9 を書き換える**

§9 冒頭 2〜3 行目:

```markdown
controller は複数のツールで動く（Claude Code / Codex / OpenCode / 並列オーケストレータ等）。
**どのツールでも同じ挙動になるように、ハーネス依存を3点に閉じ込める。**
ハーネスごとの委譲・SDD の適用可否は `scripts/README.md`「ハーネスの SDD 適用条件」が正（値を本書に写さない）。OpenCode は整形（§8.1 のプラグイン）が未対応。
```

§9.1 を全体置き換え（`### 9.1` から `送り先を読む行為も...観測できない。` まで）:

```markdown
### 9.1 入口ファイル

各ハーネスは repo 直下の入口ファイルを**起動時に自動で読む**（Claude Code は `CLAUDE.md`、
Codex / OpenCode ほかは `AGENTS.md`）。注入されるのは自分の入口だけで、もう一方は読まれない。
**両方に同じ ARCHITECT pointer を置く。** 本文は `scripts/pointer.template.md` が正（`new-project.ps1` が両方に配布する）。

人が起動するセッションは常に controller で、implementer と reviewer は controller の委譲で立つ子だけ（§1.1）。
そのため入口で役割を判定しない。子には入口ファイルでなく SDD の brief（plan の task 本文と Global Constraints）が渡る。

> **片方だけに置くと、その入口しか読まないハーネスで規約が丸ごと届かない。** 沈黙する失敗であり、赤にならない。

送り先を読む行為は「最初のツール呼び出しで読む」と行動で書く。「〜に従うこと」だけでは、実際に開いたかを観測できない。
```

§9.2 の置き換え:
- コードブロック内 `# 既定入口。全 OS（Windows は Git Bash）。契約 §6 が入口を固定する` → `# 既定入口。全 OS（Windows は Git Bash）。plan の Run: が入口を固定する`
- `- 契約 §6 の受入コマンドを順に実行し、` → `- 登録した受入コマンド（M判定のテストと不可逆層由来の無条件ステップ）を順に実行し、`
- `契約が入口を固定し、サブエージェントはそれを呼ぶだけ` → `plan が入口を固定し、子はそれを呼ぶだけ`
- `これで VERIFIER が §1 の「決定的。可能ならモデルでなくコマンド」を実際に満たす。` → `これで VERIFIER が §1 の「スクリプト。モデルでない」を実際に満たす。`

§9.3 の置き換え: `複数の EXECUTOR が同じファイルを上書きし合い` → `複数の implementer が同じファイルを上書きし合い`、`または EXECUTOR を**別プロセス・別ディレクトリで明示的に起動**する` → `または implementer を**別プロセス・別ディレクトリで明示的に起動**する`、`worktree で分けてよいのは EXECUTOR のみで、ARCHITECT は常に1スレッド（§2.5）。` → `worktree で分けてよいのは implementer のみで、controller は常に1スレッド（§2.5）。`

§9.4 を全体置き換え:

```markdown
### 9.4 vault のアクセス（起動コマンド）

- controller: 読み書き。`claude --add-dir ../vault` ／ `codex --sandbox workspace-write --add-dir ../vault`
- 子（implementer・reviewer）: 読み取りのみ（§1.2）。子は controller と同じ権限で動くので、書き込みの禁止は機構で担保できない。
  子の作業は worktree のコード repo に閉じ、vault の内容は controller が brief に写して渡す
- 起動位置は**コード repo の直下**。親フォルダから起動しない
  （pointer の兄弟相対探索 `../vault/` が解決せず、`HUMAN/`・`_archive/`・他プロジェクトが探索スコープに入る）。
  コマンドは雛形 repo の `scripts/README.md`「実行後にやること」
```

§9.5 を全体置き換え:

```markdown
### 9.5 Obsidian グラフの保護

`plans/` は短命な派生物（plan と `.ledger.md`）が多数生まれるため、放置すると vault のグラフとバックリンクを汚す。

- `plans/_archive/` は Obsidian の**除外フォルダ**に指定する
- close-out（G4）で完了分をまとめて `plans/_archive/` へ移す。**プロジェクト外へは出さない**
  （実測と後退の履歴が失われるため）
```

- [ ] **Step 8: §10 を全体置き換え（`## 10. 往復を減らす実装・評価フロー` からファイル末尾まで）**

```markdown
## 10. 学びを引く（pull 型）

学びは書いた時点では効かない。**引いた時点で効く。** close-out 時にまとめて押し出す運用はやめ、次の 2 時点で引く。

| 引く時点 | 何をする | 観測点 |
|---|---|---|
| 不具合調査の着手時 | `vault-search` に症状を渡し、全プロジェクトの LEARNINGS と `AI/Lessons` から同種の失敗を引く | 調査メモに引いたパス |
| plan の Review Focus を書くとき | 同じく引いて、該当する過去の失敗を Review Focus の行にする | Review Focus の行に添えた LEARNINGS のパス |

書く側は §3.2（ledger の回収）と LEARNINGS の「使い方」。
同じ教訓が複数のプロジェクトで出たら `AI/Lessons` へ蒸留する（件数は §7）。G4 の蒸留は最後の掃き出しとして残す。
```

- [ ] **Step 9: implementer・VERIFIER が見る文書を合わせる**

`PATTERNS.md` 13〜14 行目:

```markdown
> [PROCESS.md](./PROCESS.md)。本書の制約は plan の Global Constraints に原文のまま写され、implementer に渡る（PROCESS §2.2）。
> implementer に無関係な規約を置かない。
```

`PATTERNS.md` 64 行目: `- **plan にツール固有の指示を書く（PROCESS §4.2）。**`

`GLOSSARY.md` 24 行目: `| controller（= ARCHITECT）/ implementer / reviewer / VERIFIER | 役割。PROCESS §1。対応表は ROLE_BINDING（MASTER §5 はポインタ） |`

`LEARNINGS.md` 36 行目: `- **ledger から回収した Ruling と保留**（L1 以上）← implementer・reviewer しか観測できない情報。SDD の作業フォルダは消えるのでここにしか残らない（PROCESS §3.2）`

`LEARNINGS.md`「使い方」の 2〜4 行目（`close-out（プロジェクト終了）時に、...` から `...索引を1行足す。`）を次に:

```markdown
同じ教訓が複数のプロジェクトで出たら、その時点で `AI/Lessons` へ蒸留する（件数は PROCESS §7）。
close-out（G4）では残りを掃き出す（一般型→`AI/Knowledge`、落とし穴→`AI/Lessons`、判断→`AI/Decisions`）。
蒸留したら `AI/Knowledge/00_Knowledge_MOC.md` に索引を1行足す。引く時点は PROCESS §10。
```

`MASTER.md`:
- 34 行目: `| specs/・plans/（`*.ledger.md` を含む） | spec・plan・SDD ledger | **派生物（archive）** | — |`
- 45 行目: `- **派生物**: 正本から作られ、寿命が短い（spec・plan・ledger）。完了したら archive`
- 114 行目: `> **L2 以上の後退が起きたら、ここに1行のポインタを置く**（本体は plan の `.ledger.md` と LEARNINGS）。`

`ARCHITECTURE.md` 110〜112 行目:

```markdown
> **この表に載っているものに触れる task は、再生成できない。**
> 実装は捨てられるが、データと外部契約は捨てられない。
> 該当 task は `**Level:** L2`・`**Eval:** M+A` にし、前進・後退の手当てを plan の Global Constraints に写す（PROCESS §5.4.1）。
```

`.claude/agents/verify.md`:
- 21 行目: `   plan の task の `Run:` に指定があればそれを、無ければ `bash scripts/verify.sh` を既定にする。`
- 27 行目: `     plan がこの入口を指定し、その環境で検証済みのときだけサブエージェントが使う。`
- 31 行目: `   - 入口が引数（対象の指定等）を取るプロジェクトでは、plan の `Run:` がそれも含めて指定する。`

`.codex/agents/verify.toml`:
- 22 行目: `   plan の task の `Run:` に指定があればそれを、無ければ `bash scripts/verify.sh` を既定にする。`
- 24 行目: `   - `scripts/verify.ps1` は人が対話実行するときの入口。plan がそれを指定し、`
- 28 行目: `   - 入口が引数（対象の指定等）を取るプロジェクトでは、plan の `Run:` がそれも含めて指定する。`

`scripts/verify.sh.template`:
- 4 行目: `# plan の task の Run:（既定 bash scripts/verify.sh）が呼ぶ受入判定の実体。登録した検査を上から順に実行し、`
- 19〜20 行目:

```bash
# --- 実体検査（controller が登録する。plan の Run: はこのスクリプトを 1 本呼ぶだけなので、
#     入口 `bash scripts/verify.sh` 自身をここに書かない。存在するものだけ残す） ---
```

`scripts/verify.ps1.template`（BOM と CRLF を保つ。Edit で直す）:
- 4 行目: `  サブエージェントの既定入口は verify.sh（Git Bash）。plan の Run: が入口を固定する。`
- 18 行目: `# --- 実体検査（controller が登録する。入口 verify.sh / verify.ps1 自身をここに書かない） ---`

frontmatter のある文書（PATTERNS・GLOSSARY・LEARNINGS・MASTER・ARCHITECTURE）は `updated: YYYY-MM-DD` にする。

- [ ] **Step 10: 緑を確かめる**

Run: `node --test "scripts/test/*.test.mjs"`
Expected: `ℹ fail 0`。refs が `§5.6` などの参照切れを出したら、出た箇所を §2.2 への参照に直す

- [ ] **Step 11: Commit**

```bash
git add PROCESS.md PATTERNS.md GLOSSARY.md LEARNINGS.md MASTER.md ARCHITECTURE.md .claude/agents/verify.md .codex/agents/verify.toml scripts/verify.sh.template scripts/verify.ps1.template scripts/test/layout.test.mjs
git commit -m "docs(process)!: acceptance, gates, thresholds, harness notes and pull-type learnings for v4"
```

---

### Task 10: scripts/README — superpowers の版・OpenCode の agent・適用条件表の追記・観測の記録

**Level:** L0 **Eval:** M

**Files:**
- Modify: `scripts/README.md`（「ハーネスの SDD 適用条件」表の Claude Code ②、新しい節 2 つ）
- Modify: `docs/TEMPLATE_LEARNINGS.md`（末尾に 1 節）
- Test: `scripts/test/layout.test.mjs`

**Interfaces:**
- Produces: scripts/README の見出し `## superpowers の版（工程の背骨。版の正本はここ）`・`## OpenCode の格ごとの agent（.opencode/agent/）`（README・START_HERE・DECISIONS STD-K・PROCESS §8.3 が「superpowers の版」で参照）

- [ ] **Step 1: 失敗する検査を足す**

```js
test('scripts/README pins superpowers, explains the OpenCode tier agents and records the model-argument path', () => {
  const r = read('scripts/README.md');
  for (const w of ['## superpowers の版', '6.4.1', '.opencode/agent', 'node --test "scripts/test/*.test.mjs"', '`model` 引数だけ',
    '## ベンダー更新への追従', 'claude --version', 'codex --version', 'opencode --version'])
    assert(r.includes(w), w);
});
```

- [ ] **Step 2: 赤を確かめる** — Expected: FAIL 1 本

- [ ] **Step 3: 適用条件表の Claude Code ② のセル末尾に追記**

`成立（2026-09-23。`.claude/agents/` の sdd-implementer = sonnet / sdd-reviewer = opus。cwd の project でしか読まれない）` を次に:

```markdown
成立（2026-09-23。`.claude/agents/` の sdd-implementer = sonnet / sdd-reviewer = opus。cwd の project でしか読まれない。定義済み agent を使わず Agent ツールの `model` 引数だけでも成立: general-purpose + `model: sonnet` → claude-sonnet-5 が返答、`a-<agent_id>` も増加）
```

- [ ] **Step 4: 2 節を足す（「ハーネスの SDD 適用条件」節の直後、「Codex で運用する」の前）**

```markdown
## superpowers の版（工程の背骨。版の正本はここ）

工程（spec → plan → subagent-driven-development → finishing）は superpowers が持つ（DECISIONS STD-K）。**版は 1 つに固定する。**

| 項目 | 値 |
|---|---|
| 固定する版 | **6.4.1**（2026-09-22〜23 に 3 ハーネスで 4 段ゲートを確認した版） |
| 写し | `archive/superpowers-6.4.1.tar.gz`（v3 当時に OpenCode が指していた 6.3.0 も同じ場所） |

| ハーネス | 導入 | 確かめること |
|---|---|---|
| Claude Code | `claude plugin install superpowers@claude-plugins-official` → `claude plugin list` で版を見る | 新しいセッションで using-superpowers が注入され、Skill ツールで subagent-driven-development が読める |
| Codex | `~/.codex/config.toml` に `[plugins."superpowers@claude-plugins-official"]` `enabled = true`（キャッシュは `~/.codex/plugins/cache/claude-plugins-official/superpowers/<版>/`） | 新しいセッションで subagent-driven-development の SKILL.md を読める |
| OpenCode | `~/.config/opencode/opencode.jsonc` の `skills.paths` と `~/.config/opencode/plugin/superpowers.js` の re-export を、Claude の plugin cache の `<版>` に向ける（docs/TEMPLATE_LEARNINGS.md 2026-09-22（続2）） | `opencode run` で skill ツールから subagent-driven-development が読める |

版がずれていたら `archive/` の tar を plugin cache（または OpenCode の `skills.paths` の先）に展開して揃える。
プラグインは自動で更新されうる（2026-09-22 に Claude の user スコープが更新された記録がある）。版の確認と、上がったときの手順は下の「ベンダー更新への追従」。
同じプラグインが user と project の 2 つのスコープに入っていると、起動したフォルダで版が変わる。`claude plugin list` で 1 つだけであることを確かめる。

## OpenCode の格ごとの agent（`.opencode/agent/`）

OpenCode の `task` は定義済みの agent 経由でしかモデルを変えられないので、格（最安 / 標準 / 最上位）ごとに 1 つ配る
（`sdd-cheap` / `sdd-standard` / `sdd-top`。`new-project.ps1` がコード repo へ写す）。Claude Code と Codex は委譲のたびにモデルを渡すので配らない。
モデルの値は vault の ROLE_BINDING §8.2 が正。ROLE_BINDING の OpenCode 行を変えたら、template の `.opencode/agent/*.md` と各コード repo の写しを直す。
reviewer として呼ぶときの読み取り専用は SDD のプロンプトで守る（定義では禁止していない）。

## ベンダー更新への追従（Anthropic・OpenAI・OpenCode・superpowers）

ハーネス本体・プラグイン・モデルは提供元の都合で更新される（Claude Code は `autoUpdatesChannel: latest` で自動更新、プラグインも自動で上がる）。
更新で振る舞いが変わっても赤にはならない（例: codex-cli 0.154.0 で hook の信頼の扱いが変わった。docs/TEMPLATE_LEARNINGS.md 2026-09-23）。
**版を記録し、変わったら決まった試験を回す。** 試験を通るまで、変わったものは「未観測」として扱う。

### 記録している版

| 対象 | 版 | 確認コマンド | 確認日 |
|---|---|---|---|
| Claude Code | 2.1.280 | `claude --version` | 2026-09-23 |
| Codex CLI | 0.154.0 | `codex --version` | 2026-09-23 |
| OpenCode | 1.18.32 | `opencode --version` | 2026-09-23 |
| superpowers（Claude Code） | 6.4.1（`5bf4e78`、user スコープのみ） | `claude plugin list` | 2026-09-23 |
| superpowers（Codex） | 6.4.1 | `~/.codex/plugins/cache/claude-plugins-official/superpowers/` のフォルダ名 | 2026-09-23 |
| superpowers（OpenCode） | 6.4.1 | `~/.config/opencode/opencode.jsonc` の `skills.paths` | 2026-09-23 |
| モデル | vault の ROLE_BINDING §8.2・§8.3 | 子を起こして自己申告させる（ROLE_BINDING §8.5 手順 1） | — |

### 変わったときに回すもの

| 変わったもの | 例 | 回す試験 | 通らなかったら | 記録先 |
|---|---|---|---|---|
| モデル（新モデル、別名の指す先、廃止予告） | Opus の新版、Codex の新モデル | vault の ROLE_BINDING §8.5 | その格・reviewer 席に置かない | ROLE_BINDING、docs/TEMPLATE_LEARNINGS.md |
| ハーネス本体（Claude Code・Codex CLI・OpenCode） | codex-cli の版上げ | 上の「ハーネスの SDD 適用条件」の ①〜④ を固定課題で 1 周（`archive/evidence-2026-09.tar.gz` の `sdd-smoke*` を展開して使う。起動前に cwd を固定する） | 適用条件表のそのハーネスを「不可」に戻し、SDD に使わない | 本節の版表、適用条件表の日付、docs/TEMPLATE_LEARNINGS.md |
| hook・設定の仕様（信頼登録、matcher、agent 定義の置き場） | hook が発火しなくなった | ④ の発火確認（`.codex/hooks/README.md` ①②、Claude は「ターン上限 hook」の確認） | ④ を「未観測」に戻す（上限なしで委譲が走る） | `.codex/hooks/README.md`、適用条件表 |
| superpowers | 6.4.1 → 次の版 | 旧版との差分を読み、template が持つ規約（PROCESS §2.2 ほか）と重ならないかを design-review で突合し、①③ を 1 周 | 旧版に戻す（`archive/` の tar を展開して向け直す） | 上の「superpowers の版」、`archive/` に新版の tar、CHANGELOG |

### いつ見るか

- 起動時の表示・`/status` などで版が変わったと気づいたとき
- 月に 1 回、上の確認コマンドを流して版表と比べる（差があれば上の表の試験）
- 自動更新は止めない（セキュリティ修正も止まるため）。止めずに「気づいたら試験」で追う
```

- [ ] **Step 5: 観測を記録する**

`docs/TEMPLATE_LEARNINGS.md` の末尾に追記（`>>` で足す）:

```markdown

### 2026-09-23（続2）— Claude Code: モデル引数だけの委譲（spec F の未観測項目）

- **観測**: 定義済み agent を使わず、Agent ツールで `subagent_type: general-purpose`・`model: sonnet` を指定した子が `claude-sonnet-5` と自己申告し、
  `%TEMP%\claude-subagent-cap\a-<agent_id>` が生成された（カウンタ 2）。v4 の writing-plans session で 1 回。
- **意味**: Claude Code でも Codex と同じく、controller が委譲のたびにモデルを渡せば定義済み agent は要らない（spec D「Claude Code・Codex は配らない」の前提が成立）。
  fix round（SendMessage での resume）と reviewer をこの経路で回すのは未観測。
- → 反映: scripts/README「ハーネスの SDD 適用条件」表の Claude Code ②
```

- [ ] **Step 6: 緑を確かめる** — Run: `node --test "scripts/test/*.test.mjs"` → Expected: `ℹ fail 0`

- [ ] **Step 7: Commit**

```bash
git add scripts/README.md docs/TEMPLATE_LEARNINGS.md scripts/test/layout.test.mjs
git commit -m "docs(scripts): pin superpowers 6.4.1, document OpenCode tier agents, record model-argument delegation"
```

---

### Task 11: vault-search を全プロジェクトの LEARNINGS に向け、design-review の語を直す

**Level:** L0 **Eval:** M

**Files:**
- Modify: `.claude/agents/vault-search.md:40-53`、`.codex/agents/vault-search.toml:42-55`、`.claude/skills/design-review/SKILL.md:3, 13, 33-37`
- Test: `scripts/test/layout.test.mjs`

**Interfaces:**
- Consumes: PROCESS §10（Task 9）
- Produces: 更新した原本（Task 14 がマシンスコープの写しに配る）

- [ ] **Step 1: 失敗する検査を足す**

```js
test('vault-search pulls LEARNINGS across projects; design-review speaks plans', () => {
  for (const f of ['.claude/agents/vault-search.md', '.codex/agents/vault-search.toml'])
    assert(read(f).includes('projects/*/LEARNINGS.md'), f);
  assert.deepEqual(mentions(['.claude/skills/design-review/SKILL.md'],
    ['.handoff', 'pipeline', 'EXECUTOR', '_TEMPLATE', 'task-contract', 'workflow scripts', '契約雛形']), []);
});
```

- [ ] **Step 2: 赤を確かめる** — Expected: FAIL 1 本

- [ ] **Step 3: vault-search の 2 定義**

両ファイルの「対象:」リストの `` - `projects/<プロジェクト名>/` — 各プロジェクトの指示書 `` の直後に 1 行足す:

```markdown
- `projects/*/LEARNINGS.md` — 全プロジェクトの学びログ（pull 型の探索。PROCESS §10）
```

両ファイルの `例外: `projects/<プロジェクト名>/` 配下の探索は MOC を経由せず、` で始まる 2 行を次に（`.claude` 版は `直接 Glob/Grep してよい`、`.codex` 版は `直接検索してよい` の違いをそのまま残す）:

`.claude/agents/vault-search.md`:

```markdown
例外: `projects/<プロジェクト名>/` 配下の探索と、`projects/*/LEARNINGS.md` の横断検索は MOC を経由せず
直接 Glob/Grep してよい（MOC は `AI/` の索引であり projects は索引外）。他プロジェクトは LEARNINGS.md だけを読む。
```

`.codex/agents/vault-search.toml`:

```markdown
例外: `projects/<プロジェクト名>/` 配下の探索と、`projects/*/LEARNINGS.md` の横断検索は MOC を経由せず
直接検索してよい（MOC は `AI/` の索引であり projects は索引外）。他プロジェクトは LEARNINGS.md だけを読む。
```

- [ ] **Step 4: design-review SKILL の語**

3 行目 description の `(PROCESS, pointer/CLAUDE.md, AGENTS.md, task-contract templates, SKILL.md, workflow scripts, ADR/DECISIONS, CHANGELOG)` を `(PROCESS, pointer/CLAUDE.md, AGENTS.md, plans and plan add-on rules, SKILL.md, ADR/DECISIONS, CHANGELOG)` に。

13 行目の `- 使う: PROCESS・pointer・契約雛形・スキル・Workflow・ADR を編集した後。` を `- 使う: PROCESS・pointer・plan の追加規約・スキル・ADR を編集した後。` に。

台帳の例（33〜37 行目の 5 行）を次に（v4 の文書で矛盾の形を示す例。行番号は例示）:

```
規約 | ledger の回収 | controller | 作業フォルダが消える前に vault へ保存 | plans/<plan名>.ledger.md | PROCESS.md:190
規約 | ledger の回収 | controller | 締めの手順で保存ファイルの有無を確かめる | — | scripts/pointer.template.md:52
規約 | 入口 | 全員 | CLAUDE.md と AGENTS.md は同じ pointer | — | PROCESS.md:560
例示 | 入口 | controller | "AGENTS.md は実装役用。タスクIDで判定" | — | README.md:40
根拠 | 入口ファイル | — | コード repo 直下には CLAUDE.md のみ | — | DECISIONS.md:62
```

- [ ] **Step 5: 緑を確かめる** — Run: `node --test "scripts/test/*.test.mjs"` → Expected: `ℹ fail 0`

- [ ] **Step 6: Commit**

```bash
git add .claude/agents/vault-search.md .codex/agents/vault-search.toml .claude/skills/design-review/SKILL.md scripts/test/layout.test.mjs
git commit -m "docs(agents): vault-search pulls LEARNINGS across projects; design-review wording for v4"
```

---

### Task 12: ROLE_BINDING に v4 系の節（§8）を追記し、ADR を書く（vault。v3 の部分は変えない）

**Level:** L1 **Eval:** M ／ **実行:** controller（vault への書き込み。SDD の前、Task 3 の直後に行う）

> spec B 表は ROLE_BINDING の §2 を置き換え §3・§4 を削るとしているが、**v3 系プロジェクト（ERP ほか既存の全プロジェクト）と並べて使う**ため（オーナー決定 2026-09-23）、
> v3 の規則（§1〜§7）は変えず（例外は §2 の既定の引き上げ 1 か所。オーナー決定 2026-09-23）、v4 系の規則を新しい §8 として足す。v3 の部分は最後の v3 系プロジェクトが v4 に移るか閉じたときに消す（HANDOFF の残件）。

**Files:**
- Modify: `../vault/AI/Context/ROLE_BINDING.md`（frontmatter の `updated`、冒頭に適用範囲の注記、§5 に 1 行、`## 関連` の直前に §8）
- Create: `../vault/AI/Decisions/YYYY-MM-DD_v4-sdd-model-selection.md`

**Interfaces:**
- Consumes: Task 3 の判定表、OpenCode agent 名 `sdd-cheap`・`sdd-standard`・`sdd-top`（Task 6）
- Produces: ROLE_BINDING `### 8.2 ハーネス × 格 → モデル`、`### 8.3 reviewer 採用線`（pointer・PROCESS §7・scripts/README・`.opencode/agent/*.md` が参照）。vault の commit（Task 17 のタグ `template-v4.0` の打ち先）

**並べて使えることの条件（Step 5 で機械的に確かめる）:**
1. v3 系が参照する節（`ROLE_BINDING §1`〜`§7`、`§3.1`・`§3.2`・`§3.3`・`§6.1` など）の見出し番号と中身が変わらない
2. `audit-binding.ps1` が読む最初の ```yaml ブロックの形（`default`・`executors`・`verifier`）が変わらない。値の変更は `default` の `current` と `alternates`、`updated`・`reason` だけ（既定を `claude-opus-5-5` に上げる。オーナー決定 2026-09-23）。§8 には ```yaml ブロックを置かない
3. v4 系の文書は §8 だけを参照する（pointer・PROCESS・scripts/README・`.opencode/agent/*.md` は `§8.2`・`§8.3` と書く）
4. どちらの版のプロジェクトかは、そのプロジェクトの文書の frontmatter `template_version` で決まる（new-project が刻印する）

- [ ] **Step 1: 前提**

```bash
git -C ../vault status --short -- AI/Context/ROLE_BINDING.md AI/Decisions/   # 空であること（他プロジェクトの変更は無関係）
BEFORE=$(mktemp); cp ../vault/AI/Context/ROLE_BINDING.md "$BEFORE"; echo "$BEFORE"   # 比較用の控え。表示されたパスを Step 5 の BEFORE に使う（シェルの変数は呼び出しをまたいで残らない）
```

- [ ] **Step 2: 冒頭の注記と frontmatter**

frontmatter の `updated: 2026-09-16` を `updated: YYYY-MM-DD` に。

§2 の yaml ブロックの 4 か所だけを変える（既定の引き上げ。オーナー決定 2026-09-23。§6.1 で ADR が要る変更で、Step 4 の ADR に含める）:

```yaml
updated: YYYY-MM-DD
reason: default を claude-opus-5-5 に上げた（Opus 5.5 の一般提供。ADR YYYY-MM-DD_v4-sdd-model-selection）。v4 系の委譲は §8

default:
  # 宣言が無いときは常にこれ。ARCHITECT は常にこれ。
  requirement: 最上位の推論。長文脈の整合。単一スレッド。並列化しない
  current: claude-opus-5-5
  harness: claude-code
  effort: max
  alternates:
    - claude-opus-5
    - claude-opus-4-8
```

（`executors` と `verifier` は変えない。`claude-opus-5` は直前まで既定として使っていたので `alternates` の先頭に移す）

`**モデル名を書く場所はここ1つ。** 全プロジェクト共通。` の行の直後に次を足す:

```markdown

> **v3 系と v4 系が並んでいる。** どちらかはプロジェクトの文書の frontmatter `template_version` で決まる。
> - **v3 系**（`template_version` が v3.x 以下。タスク契約 `tasks/T-*.md` と frontmatter `executor` を使う）: §1〜§7 に従う。§8 は読まない
> - **v4 系**（v4.0 以降。superpowers の subagent-driven-development で委譲する）: §8 に従う。§1〜§7 のうち §1 の 1・2・6 と §2 の `default`・`verifier` だけが共通で、`executors`・§3・§4 は使わない
> - モデルを入れ替えるときは、§2 の `executors` と §8.2 の両方を見る（v3 系が無くなるまで二重に保つ）
```

- [ ] **Step 3: §5 変更履歴に 1 行、`## 関連` の直前に §8**

§5 の表の最後の行（`| 2026-09-16 | executors | ...`）の下に:

```markdown
| YYYY-MM-DD | default | claude-opus-5 → claude-opus-5-5（claude-opus-5 は alternates へ） | Opus 5.5 の一般提供（オーナー決定） | YYYY-MM-DD_v4-sdd-model-selection |
| YYYY-MM-DD | §8（新設） | — → v4 系の原則・ハーネス × 格の表・reviewer 採用線（template PROCESS §7 から移設） | template v4.0。v3 系と並べるため §1〜§7 は不変 | YYYY-MM-DD_v4-sdd-model-selection |
```

`## 関連` の直前（`## 7. 設定ファイルとの関係` の節の後）に次を足す。§8.3 の通過表は **Task 3 Step 5 の判定表から写す**（下は形と、Task 3 の前から分かっている行）:

````markdown
---

## 8. v4 系（template v4.0 以降）

委譲の仕組みが違う。v4 系では、controller（= ARCHITECT、常に `default`）が superpowers の subagent-driven-development で
task ごとに新しい implementer と reviewer を立て、その都度モデルを明示する。契約の宣言は無い。

### 8.1 原則（v4 系。変えるときは ADR）

1. **モデルの格は controller が task ごとに選ぶ。** 基準は subagent-driven-development の Model Selection（最安 / 標準 / 最上位）。自動で切り替えない
2. **ハーネスは人が起動時に選ぶ。** 自動化しない。§8.2 に載せるのは SDD 適用可（template `scripts/README.md`「ハーネスの SDD 適用条件」）のハーネスだけ
3. **委譲のたびに格を明示する。** 省略するとセッションのモデル（最上位）を継承する。選んだ格は SDD の ledger に残る
4. **reviewer 席（task ごとのレビューと最後の全ブランチレビュー）には、§8.3 で通過したモデルだけを置く。** SDD が求める格のモデルが未試験か不採用なら、同じハーネスで通過したもののうち最上位を置く
5. 不可逆層に触れる task の扱い（M+A）は template PROCESS §5.4.1 だけが持つ

### 8.2 ハーネス × 格 → モデル

委譲のたびに、controller はこの表のセルをそのまま渡す。

| ハーネス | 最安 | 標準 | 最上位 | 渡し方 |
|---|---|---|---|---|
| claude-code | `sonnet` | `opus` | `fable` | Agent ツールの `model`（定義済み agent は不要。2026-09-23 観測） |
| codex | `gpt-5.6-sol` / low | `gpt-5.6-sol` / high | `gpt-6-astra` / high | `spawn_agent`（`agent_type=default`）の model / effort |
| opencode | `deepseek/deepseek-v4-flash` | `deepseek/deepseek-v4-pro` | `deepseek/deepseek-v4-pro` | `task` の agent 名 `sdd-cheap` / `sdd-standard` / `sdd-top`（コード repo の `.opencode/agent/`） |

> 最安は運用の下限。これより下のモデル（採用線で不採用になったもの等）を表に入れない。
> 表を変えたら §5 に 1 行。OpenCode 行なら template と各コード repo の `.opencode/agent/*.md` も直す。

### 8.3 reviewer 採用線

- **線**: 捏造率 10% 以下・再現率 60% 以上・誤棄却 1/3 未満（固定出題 7 変種 × 3 回。捏造率 = FABRICATED / (HIT+TRUE_EXTRA+FABRICATED)、
  再現率 = HIT / 植えた欠陥数、誤棄却 = 欠陥なし版で Important 以上を出した回 / 3）。極小 diff の値であり実務の難度ではない
- **記録**: template `docs/TEMPLATE_LEARNINGS.md`（証拠は template `archive/evidence-2026-09*.tar.gz`）。モデルの振る舞いは再現できないので、残すのはモデル ID と試験日

| ハーネス | モデル / effort | 解決先のモデル ID | 判定 | 試験日 |
|---|---|---|---|---|
| claude-code | `sonnet` | `claude-sonnet-5` | 通過 | 2026-09-22 |
| claude-code | `opus` | `claude-opus-5-5` | 通過 | 2026-09-23 |
| claude-code | `fable` | `claude-fable-5-1` | 不採用（誤棄却 1/3） | 2026-09-23 |
| codex | `gpt-5.6-sol` / low | `gpt-5.6-sol` | 通過 | 2026-09-22 |
| codex | `gpt-5.6-sol` / high | `gpt-5.6-sol` | （Task 3 の判定。未実施なら「未試験」） | — |
| codex | `gpt-6-astra` / medium | `gpt-6-astra` | 通過 | 2026-09-23 |
| codex | `gpt-6-astra` / high | `gpt-6-astra` | （Task 3 の判定。未実施なら「未試験」） | — |
| codex | `gpt-5.6-luna` / low | `gpt-5.6-luna` | 不採用（捏造率 21.1%） | 2026-09-22 |
| opencode | `deepseek/deepseek-v4-flash` | `deepseek/deepseek-v4-flash` | 通過 | 2026-09-22 |
| opencode | `deepseek/deepseek-v4-pro` | `deepseek/deepseek-v4-pro` | 通過 | 2026-09-22 |

### 8.4 変更の手順（v4 系）

| 変更 | ADR |
|---|---|
| §8.2 のセルの差し替え、§8.2 へのハーネスの追加（4 段ゲート成立が条件） | 不要 |
| §8.2 からのハーネスの削除 | **必要** |
| §8.3 の判定の追加（試験をしたら 1 行） | 不要 |
| モデルの更新で別名の解決先・モデル ID が変わった（例: `opus` が新しい版を指すようになった） | 不要。**その行の判定を「未試験」に戻し**、再試験まで reviewer に置かない（§8.1 原則 4 で、通過したもののうち最上位へ下がる） |
| §8.3 の線の変更、§8.1 原則の変更 | **必要** |

手順は §6.2 と同じ（§5 に 1 行、各プロジェクトの `tasks/_LEDGER.md` に区切り行）。加えて OpenCode 行なら `.opencode/agent/*.md` を直す。
`audit-binding.ps1` は §8.2 を読まない（同期は未構築）。

**再試験の手順**: 出題・採点鍵・手順は template `archive/evidence-2026-09*.tar.gz`（元は `C:\Dev\scratch\review-mutation\`）にある。同じ出題を 7 変種 × 3 回回し、同じ規則で採点して、この表に 1 行足す（旧い行は消さずに判定を「旧版」とする）。試験の前に、別名が今どの ID に解決されるかを子に自己申告させて記録する。

### 8.5 モデルが更新されたときの手順（v3 系・v4 系共通）

新しいモデルの一般提供、別名（`opus`・`sonnet` 等）の解決先の変更、ハーネスの版上げで、使えるモデルが変わったときに行う。

1. **確かめる**: 新しいモデルを子として 1 本起こし、自己申告のモデル ID を記録する（Claude Code は Agent ツールの `model`、Codex は `spawn_agent` の model、OpenCode は該当 agent）。別名の解決先が変わっていないかも同じ方法で見る
2. **分ける**: どの変更かを決める
   - **controller の既定（§2 `default.current`）を替える** → ADR が要る（§6.1）。旧い既定は `alternates` の先頭に移す
   - **§8.2 のセルを替える（格に割り当てるモデル）** → ADR 不要。v3 系が残る間は §2 の `executors` も同じ判断で見る
   - **別名の解決先が変わっただけ** → §8.3 の該当行を「未試験」に戻す（§8.4）
3. **試す**: reviewer 席・最終レビューに置くモデルは、§8.4 の再試験で採用線を確かめる。実装担当だけに使うモデルは、子が指定モデルで返答することの確認（手順 1）だけでよい。controller の既定は、試験ではなくオーナーの判断で替える
4. **書く**: §2 または §8.2・§8.3 を書き換え、`updated`・`reason` と §5 に 1 行。OpenCode 行を替えたら template と各コード repo の `.opencode/agent/*.md`。各プロジェクトの `tasks/_LEDGER.md` に区切り行（§6.3）
5. **同期を見る**: `scripts/audit-binding.ps1` を dry-run し、`default` と設定ファイルの乖離を確かめる。直すのは `-Apply`（オーナーの了承の後）
6. **残す**: 試験の結果は template `docs/TEMPLATE_LEARNINGS.md` に 1 節、証拠は template `archive/` に tar.gz で足して `SHA256SUMS` を更新する。モデルの振る舞いは再現できないので、残すのはモデル ID と試験日
````

「（Task 3 の判定）」「（Task 3 の試験日）」は **Task 3 Step 5 の表の値で置き換えてから保存する**（括弧書きを残さない）。

`## 関連` の末尾に 1 行足す: `- v4 系: §8、template DECISIONS STD-K、template-v4.0 タグ（Task 17 で打つ）`

- [ ] **Step 4: ADR を作る**

`../vault/AI/Decisions/YYYY-MM-DD_v4-sdd-model-selection.md`:

```markdown
---
title: v4 系の委譲は SDD の格で選び、ROLE_BINDING に §8 を足す（v3 系と並べる）
type: decision
status: accepted
created: YYYY-MM-DD
tags: [decision, roles, models, superpowers]
---

# YYYY-MM-DD v4 系の委譲と ROLE_BINDING §8

## 状況

template v4.0（DECISIONS STD-K）で工程を superpowers に渡した。subagent-driven-development は controller が task ごとに
格（最安 / 標準 / 最上位）を選び、委譲のたびにモデルを明示する（Model Selection）。ROLE_BINDING §1 原則 3・4 は
「委譲は契約 frontmatter の宣言でのみ起きる」で、v4 系には宣言の置き場（タスク契約）が無い。
一方、既存の全プロジェクトは v3 系のまま動き続け（template は既存プロジェクトを追従させない）、§2 の `executors`・§3・§4 を参照している。
reviewer 採用線は template PROCESS §7 にあったが、モデルを受け入れるかどうかの基準で全プロジェクト共通。

## 決定

1. §1〜§7 の規則は変えない（v3 系用）。§2 の既定だけ `claude-opus-5` → `claude-opus-5-5` に上げる（Opus 5.5 の一般提供。旧い既定は alternates へ）。v4 系の原則・「ハーネス × 格 → モデル」の表・reviewer 採用線を §8 として足す
2. 冒頭に適用範囲の注記を置く。どちらの版かはプロジェクトの `template_version` で決まる
3. reviewer 席には §8.3 で通過したモデルだけを置く。上位の格が未試験・不採用なら、同じハーネスで通過したもののうち最上位を置く
4. v3 系が無くなったら §2 の `executors`・§3・§4 を消す（そのとき別の ADR）
5. モデルの更新は §8.5 の手順で行う。別名の解決先が変わったら reviewer の判定は「未試験」に戻り、再試験までは同じハーネスで通過したもののうち最上位を置く

## 理由

- v3 系の参照（`§3`・`§3.1`・`§6.1` ほか）を壊さずに v4 系を足せるのは追記だけ。置き換えると、既存プロジェクトの契約が参照先を失う
- `audit-binding.ps1` は最初の yaml ブロックを読むので、そこを変えなければ同期も壊れない
- モデルの入れ替えは ROLE_BINDING 1 ファイルで済む（v3 系が残る間は §2 と §8.2 の 2 か所）
- 根拠の観測: template docs/TEMPLATE_LEARNINGS.md 2026-09-22〜23 と v4 前の reviewer 試験（3 ハーネスの 4 段ゲート、捏造率試験、モデル引数だけの委譲）

## 影響

- モデルを入れ替えるときは §2 と §8.2 の二重管理になる（v3 系が無くなるまで）
- 既定の引き上げは v3 系にも効く（controller は両方の系で同じ `default` を使う）。`audit-binding.ps1` の dry-run で設定ファイルとの乖離を確かめる
- `audit-binding.ps1` は §8.2 を読まない（同期は未構築。template spec F）
- 撤退条件は template PROCESS §7。v4 をやめるときは §8 を消すだけで v3 系の状態に戻る（vault タグ `template-v3.0.4` とも一致する）
```

- [ ] **Step 5: 並べて使えることを確かめる**

```bash
RB=../vault/AI/Context/ROLE_BINDING.md
# 条件 1・2: §1〜§7 と yaml ブロックが変わっていない（差分は冒頭の注記・frontmatter の updated・§5 の 1 行・§8・関連の 1 行だけ）
diff "$BEFORE" "$RB" | grep '^<' ; echo "removed-lines: $(diff "$BEFORE" "$RB" | grep -c '^<')"
# Expected: removed-lines: 4（frontmatter の updated、yaml の updated・reason、default の current: claude-opus-5 の 4 行だけ）
# 条件 1: v3 系プロジェクトが参照する ROLE_BINDING の節番号がすべて見出しとして存在する
for s in $(git -C ../vault grep -h -o -E "ROLE_BINDING[^|]{0,6}§ ?[0-9]+(\.[0-9]+)*" -- projects AI | grep -o -E "[0-9]+(\.[0-9]+)*$" | sort -u); do
  grep -q -E "^#{2,4} $s\.? " "$RB" && echo "OK §$s" || echo "MISSING §$s"
done
# Expected: MISSING が 0 行
# 条件 2: audit-binding が従来どおり default と executors を読む
pwsh -NoProfile -File ../vault/scripts/audit-binding.ps1 2>&1 | head -20
# Expected: "yaml block not found" が出ない。default = claude-opus-5-5 と fast / agentic / codex_impl が読めている。設定ファイルとの乖離が出たら -Apply はせず、オーナーに見せる
# 条件 3 は Task 6・9・10 の layout 検査（§8.2・§8.3 の参照）と Task 15 の design-review で見る
grep -c "（Task 3 の" "$RB"      # Expected: 0（括弧書きが残っていない）
```

- [ ] **Step 6: vault に commit（パスを指定。push は Task 17 でオーナーの了承の後）**

```bash
git -C ../vault add AI/Context/ROLE_BINDING.md "AI/Decisions/$(date +%F)_v4-sdd-model-selection.md"
git -C ../vault commit -m "docs(ROLE_BINDING): default -> claude-opus-5-5; add §8 for template v4.0 (harness x tier, reviewer line, model-update procedure); v3 rules unchanged"
git -C ../vault log -1 --format='%h %s'
```

---

### Task 13: CHANGELOG の v4.0 節と、配布文書全体の退役語検査

**Level:** L0 **Eval:** M

**Files:**
- Modify: `CHANGELOG.md`（`## v3.0.4` の上に新しい節）
- Test: `scripts/test/layout.test.mjs`

**Interfaces:**
- Consumes: 各 task の成果（節の中身）、`archive/README.md`（Task 2）、ADR の名前（Task 12）
- Produces: `## 未リリース（v4.0 予定）` 節の「④ マシンごとの移行手順」（Task 14 がこの手順どおりに実行する）

- [ ] **Step 1: 失敗する検査を足す**

```js
test('no distributed doc names v3 machinery (DECISIONS is checked on its own above)', () => {
  const notCopied = ['POINTER_CLAUDE.md', 'README.md', 'CHANGELOG.md', 'START_HERE.md', 'DECISIONS.md'];
  const distributed = [
    ...fs.readdirSync(root).filter(f => f.endsWith('.md') && !notCopied.includes(f)),
    ...fs.readdirSync(path.join(root, 'tasks')).filter(f => f.endsWith('.md')).map(f => `tasks/${f}`),
    ...fs.readdirSync(path.join(root, '.opencode', 'agent')).map(f => `.opencode/agent/${f}`),
    'scripts/pointer.template.md', 'scripts/gitignore.template', 'scripts/verify.sh.template', 'scripts/verify.ps1.template',
    '.claude/agents/verify.md', '.codex/agents/verify.toml',
  ];
  assert.deepEqual(mentions(distributed, ['EXECUTOR', '.handoff', 'executor', 'pipeline', 'Pipeline', '_TEMPLATE',
    'タスク契約', '契約 §', 'tasks/T-']), []);
});

test('CHANGELOG records the v4.0 break, the removals, the additions, the per-PC migration and the way back', () => {
  const c = section('CHANGELOG.md', '## 未リリース（v4.0 予定）', '## v3.0.4');
  for (const w of ['### ① 破壊的変更', '### ② 削ったもの', '### ③ 足したもの', '### ④ マシンごとの移行手順',
    '### ⑤ v3.0.3・v3.0.4 への戻し方', '既存プロジェクトは追従しない']) assert(c.includes(w), w);
});
```

- [ ] **Step 2: 赤を確かめる**

Run: `node --test "scripts/test/*.test.mjs"`
Expected: FAIL（CHANGELOG の 1 本。退役語の 1 本も赤なら、出た `<file>: <word>` を直してから Step 3 へ）

- [ ] **Step 3: CHANGELOG に節を足す**

`## v3.0.4 — 2026-09-23...` の直前に挿入（`YYYY-MM-DD` は実行日）:

```markdown
## 未リリース（v4.0 予定）— YYYY-MM-DD

**工程の背骨を superpowers に渡し、template を判定と階層だけのドメイン層にした（DECISIONS STD-K）。**
spec: docs/superpowers/specs/2026-09-23-v4-superpowers-backbone-design.md、plan: docs/superpowers/plans/2026-09-23-v4-superpowers-backbone.md。
**既存プロジェクトは追従しない。**

### ① 破壊的変更

- 工程（spec → plan → subagent-driven-development / executing-plans → finishing）、task の粒度、2 段レビュー、fix round、モデルの格の選び方は superpowers 6.4.1 が持つ（版は scripts/README「superpowers の版」）
- PROCESS §8.3 を反転: 「実装フェーズで superpowers を使わない」→「工程は superpowers に従う」
- 役割: 実装役は SDD の子（implementer・reviewer）になり、単独で起動する実装役は無くなった。ARCHITECT = controller
- 入口: `CLAUDE.md` と `AGENTS.md` は同じ ARCHITECT pointer（役割ディスパッチを廃止）
- spec・plan の正本は vault の `projects/<name>/specs/`・`plans/`
- L0・L1 は fix round で直す。再生成は L2・L3 だけ（STD-H）
- モデルの選択: 契約雛形の frontmatter による処理系の宣言を廃止。controller が格を選び、ROLE_BINDING §8.2 の「ハーネス × 格 → モデル」で引く（§1〜§7 は v3 系用にそのまま残した）（vault ADR `AI/Decisions/YYYY-MM-DD_v4-sdd-model-selection.md`）

### ② 削ったもの（spec B 表）

- `pipeline/` 一式（preset.mjs、presets と `_history`、references、pipeline-workflow スキル、preset・workflow・workflow-smoke のテスト）、`.claude/workflows/pipeline-workflow.js`、`.claude/agents/pipeline-*.md`
- `tasks/_TEMPLATE.md`（plan に吸収）、`tasks/_archive/`、`scripts/pointer.executor.template.md`、コード repo の `.handoff/`
- PROCESS の旧 §2.2（実装役の読む範囲）、§5.6（plan の自己点検へ移設）、§10.1〜10.5、§7 の「Pipeline の差戻し」「agent の maxTurns」「契約の長さ」の行と reviewer 採用線の値（ROLE_BINDING へ移設）
- DECISIONS STD-J（STD-K が Supersedes）
- new-project の配布から Workflow・契約雛形・実装役用 AGENTS.md・Pipeline の案内

### ③ 足したもの

- PROCESS §2.2「plan に載せる追加規約」（Global Constraints 2 行、task ごとの Level・Eval 行、Review Focus、データ越境の自己点検）
- PROCESS §3.2「ledger の回収」（SDD の作業フォルダが消える前に vault の `plans/<plan名>.ledger.md` へ）、§10「学びを引く（pull 型）」、§7 に「蒸留の契機」「撤退条件（v4）」
- vault-search（Claude・Codex）が全プロジェクトの `LEARNINGS.md` を探索対象に
- new-project: vault に `specs/`・`plans/`・`plans/_archive/`、コード repo に `.opencode/agent/`（格ごと 3 つ）、`.gitignore` に `.superpowers/`
- `scripts/test/`（refs を `pipeline/test/` から移設、layout を新設）: `node --test "scripts/test/*.test.mjs"`
- `archive/`（v3.0.3・v3.0.4 の再現に要る repo 外の物。archive/README.md）
- `tasks/_LEDGER.md` の列を Eval・fix round・保留に
- scripts/README「superpowers の版」「OpenCode の格ごとの agent」、適用条件表に Claude Code のモデル引数だけの委譲（2026-09-23 観測）

### ④ マシンごとの移行手順（PC ごとに 1 回）

1. template を pull して v4.0 にする（`git pull --tags`）。vault も pull する（ROLE_BINDING の改訂）
2. 旧 Pipeline の生成物（`~/.claude/agents/pw_*`、`~/.codex/agents/pw_*`、`~/.claude/skills/pipeline-workflow/`、`~/.codex/skills/pipeline-workflow/`）は**消さない**。
   v3 系プロジェクトが Pipeline を使うため。v4 の工程は名前が違う（superpowers のスキル）ので衝突しない。最後の v3 系プロジェクトが無くなったら消す（写しは `archive/machine-v3.tar.gz`）
3. superpowers を 6.4.1 に揃える（scripts/README「superpowers の版」）。OpenCode は `opencode.jsonc` の `skills.paths` と `plugin/superpowers.js` を `6.4.1` に
4. マシンスコープの写しを更新する: `~/.claude/agents/vault-search.md`、`~/.codex/agents/vault-search.toml`、design-review スキル（`~/.claude/skills/design-review/`・`~/.codex/skills/design-review/`）
5. ターン上限 hook はそのまま
6. `~/.codex/agents/codex_executor.toml` は v3 系プロジェクトが使うので残す

### ⑤ v3.0.3・v3.0.4 への戻し方

手順の表は archive/README.md。v3 系と v4 系は並べて使える（ROLE_BINDING は §1〜§7 が v3 系・§8 が v4 系、この PC の Pipeline 一式は残してある）ので、
既存プロジェクトは何もしなくてよい。template を戻すときは `git checkout v3.0.3`（または `v3.0.4`）。vault の ROLE_BINDING は §8 を消せば v3.0.4 当時と同じ内容になる
（`git -C ../vault show template-v3.0.4:AI/Context/ROLE_BINDING.md` と比べられる）。Pipeline 一式が無い PC では戻した clone で `node pipeline/preset.mjs install`、
superpowers は `archive/` の tar を展開する。復元訓練の結果は docs/RESTORE_DRILL_YYYY-MM-DD.md。**モデルの振る舞いは戻せない**（記録にあるのはモデル ID と試験日だけ）。
```

- [ ] **Step 4: 緑を確かめる** — Run: `node --test "scripts/test/*.test.mjs"` → Expected: `ℹ fail 0`

- [ ] **Step 5: Commit**

```bash
git add CHANGELOG.md scripts/test/layout.test.mjs
git commit -m "docs(changelog): v4.0 section (break, removals, additions, per-PC migration, way back)"
```

---

### Task 14: このマシンを v4 に移行する（CHANGELOG ④ の手順どおり）

**Level:** L0 **Eval:** M ／ **実行:** controller（マシンのホームを書き換える）

**Files:**
- Keep（マシン側。消さない）: `~/.claude/agents/pw_*`、`~/.codex/agents/pw_*`、`~/.claude/skills/pipeline-workflow/`、`~/.codex/skills/pipeline-workflow/`（v3 系プロジェクト用）
- Modify（マシン側）: `~/.config/opencode/opencode.jsonc`、`~/.config/opencode/plugin/superpowers.js`、`~/.claude/agents/vault-search.md`、`~/.codex/agents/vault-search.toml`、`~/.claude/skills/design-review/SKILL.md`、`~/.codex/skills/design-review/SKILL.md`

**Interfaces:**
- Consumes: CHANGELOG ④（Task 13）

- [ ] **Step 1: v3 系の Pipeline 一式が残っていることを確かめる（消さない）**

```bash
ls ~/.claude/agents | grep -c '^pw_'; ls ~/.codex/skills | grep -c pipeline-workflow   # Expected: 1 以上、1
```

- [ ] **Step 2: OpenCode の superpowers を 6.4.1 に**

```bash
test -f ~/.claude/plugins/cache/claude-plugins-official/superpowers/6.4.1/.opencode/plugins/superpowers.js && echo PLUGIN_OK
sed -i 's#superpowers/6\.3\.0/#superpowers/6.4.1/#g' ~/.config/opencode/opencode.jsonc ~/.config/opencode/plugin/superpowers.js
sed -i "s#(6\.3\.0, 2026-09-22)#(6.4.1, $(date +%F))#" ~/.config/opencode/plugin/superpowers.js
grep -n "superpowers/" ~/.config/opencode/opencode.jsonc ~/.config/opencode/plugin/superpowers.js
```

Expected: `PLUGIN_OK`、3 か所とも `6.4.1`

Claude Code 側の 2 重登録も揃える: `claude plugin list` に superpowers が 2 行ある（project スコープ = `C:\Users\<ユーザー>` 用の 6.3.0、user スコープの 6.4.1。2026-09-23 に確認）。
project スコープの 6.3.0 を外すか 6.4.1 に上げる。コマンドは `claude plugin --help` で確かめてから実行し、実行後に `claude plugin list` で superpowers が user スコープの 6.4.1 の 1 行だけになったことを確認する（6.3.0 は `archive/superpowers-6.3.0.tar.gz` に保存済み）

- [ ] **Step 3: マシンスコープの写しを更新**

```bash
cp .claude/agents/vault-search.md ~/.claude/agents/
cp .codex/agents/vault-search.toml ~/.codex/agents/
cp .claude/skills/design-review/SKILL.md ~/.claude/skills/design-review/SKILL.md
cp .claude/skills/design-review/SKILL.md ~/.codex/skills/design-review/SKILL.md
for f in ~/.claude/agents/vault-search.md ~/.codex/agents/vault-search.toml; do grep -c 'projects/\*/LEARNINGS.md' "$f"; done   # Expected: 各 2
```

- [ ] **Step 4: 観測（新しいセッションが要るものはオーナーに依頼する）**

オーナーに次を依頼し、結果を受け取る:
1. 新しい Claude Code セッションで superpowers が 6.4.1 のまま注入されること（`claude plugin list` で版）
2. `C:\Dev\scratch` で `opencode run "skill ツールで subagent-driven-development を読み、先頭の見出しだけ答えて"` が 6.4.1 の見出しを返すこと

結果は Task 17 の HANDOFF 追記に 1 行ずつ書く。

---

### Task 15: design-review で v4 の差分全体を点検し、指摘を直す

**Level:** L1 **Eval:** M ／ **実行:** controller

**Files:**
- Create: `docs/DESIGN_REVIEW_YYYY-MM-DD_v4.md`
- Modify: 指摘の出た文書

**Interfaces:**
- Consumes: `git diff v3.0.4..HEAD` の全体、vault の ROLE_BINDING と ADR（Task 12）

- [ ] **Step 1: スキルを起動する**

Skill `design-review` を呼ぶ。対象: `git diff --stat v3.0.4..HEAD` の文書と、それを参照する・参照される文書（PROCESS・pointer・DECISIONS・scripts/README・README・START_HERE・POINTER_CLAUDE・ARCHITECTURE・MASTER・PATTERNS・GLOSSARY・LEARNINGS・_LEDGER・verify 2 定義・vault-search 2 定義・ROLE_BINDING・ADR）。
突合の相手に superpowers 6.4.1 の writing-plans・subagent-driven-development の本文を含める（A 表「両方に写さない」の違反を探すため）。

- [ ] **Step 2: 記録する**

`docs/DESIGN_REVIEW_YYYY-MM-DD_v4.md` をスキルの書式（frontmatter・一覧表・指摘ごとに事実／具体例／正本／修正）で書く。`target:` は `v3.0.4..<HEAD の短縮 hash>`。

- [ ] **Step 3: 指摘を直す**

「沈黙」と「赤」の等級は全部直す。「手間 × 稀」は直すか、理由を付けて記録に残す。直したら:

Run: `node --test "scripts/test/*.test.mjs"` → Expected: `ℹ fail 0`

- [ ] **Step 4: Commit**

```bash
git add -A docs/DESIGN_REVIEW_*_v4.md PROCESS.md DECISIONS.md scripts README.md START_HERE.md POINTER_CLAUDE.md ARCHITECTURE.md MASTER.md PATTERNS.md GLOSSARY.md LEARNINGS.md tasks .claude .codex .opencode/agent CHANGELOG.md
git commit -m "docs: design-review of v4 and fixes"
```

（vault 側に指摘が出たら、vault でパスを指定して別に commit する）

---

### Task 16: 復元訓練（v3.0.3・v3.0.4 を別の clone に展開して確かめる）

**Level:** L0 **Eval:** M ／ **実行:** controller

**Files:**
- Create: `docs/RESTORE_DRILL_YYYY-MM-DD.md`

**Interfaces:**
- Consumes: タグ `v3.0.3`・`v3.0.4`、vault タグ `template-v3.0.3`・`template-v3.0.4`、`archive/*.tar.gz`（Task 1・2）

- [ ] **Step 1: 版ごとに clone してテストを流す**

```bash
D=$(mktemp -d)
for v in v3.0.3 v3.0.4; do
  git clone -q --branch "$v" "$(pwd)" "$D/$v" 2>&1 | grep -v "detached HEAD" || true
  echo "== $v: $(cat "$D/$v/VERSION")"
  (cd "$D/$v" && node --test pipeline/test/preset.test.mjs pipeline/test/workflow.test.mjs pipeline/test/refs.test.mjs 2>&1 | grep -E '^ℹ (tests|pass|fail)')
done
```

Expected: 各版で `VERSION` が版名と一致し、`ℹ fail 0`

- [ ] **Step 2: マシン側の生成物を一時ホームに作り、archive の写しと比べる**

```bash
mkdir -p "$D/archive" && tar -xzf archive/machine-v3.tar.gz -C "$D/archive"
for v in v3.0.3 v3.0.4; do
  H="$D/home-$v"; mkdir -p "$H/.claude" "$H/.codex"
  (cd "$D/$v" && node pipeline/preset.mjs install --claude-home "$H/.claude" --codex-home "$H/.codex" >/dev/null)
  echo "== $v claude agents"; for f in "$H/.claude/agents"/pw_*; do cmp -s "$f" "$D/archive/machine-v3/claude-agents/$(basename "$f")" && echo "SAME $(basename "$f")" || echo "DIFF $(basename "$f")"; done
  echo "== $v codex agents";  for f in "$H/.codex/agents"/pw_*;  do cmp -s "$f" "$D/archive/machine-v3/codex-agents/$(basename "$f")"  && echo "SAME $(basename "$f")" || echo "DIFF $(basename "$f")"; done
  echo "== $v skills"; diff -rq --exclude=installation.json --exclude='*.backup-*' "$H/.claude/skills/pipeline-workflow" "$D/archive/machine-v3/claude-skills-pipeline-workflow" && echo SKILL_SAME
done
```

Expected: v3.0.4 はすべて `SAME` と `SKILL_SAME`。v3.0.3 は Codex の evaluate agent（P7b の前は `gpt-6-astra`）とスキル本文が `DIFF` になりうる。DIFF が出たら `diff` で中身を見て、原因（版の差か、写しの欠け）を記録する。写しの欠けなら Task 2 に戻る

- [ ] **Step 3: vault と superpowers**

```bash
for t in template-v3.0.3 template-v3.0.4; do git -C ../vault show "$t:AI/Context/ROLE_BINDING.md" | grep -c "executors:"; done   # Expected: 各 1
SP=~/.claude/plugins/cache/claude-plugins-official/superpowers
for v in 6.3.0 6.4.1; do tar -xzf "archive/superpowers-$v.tar.gz" -C "$D"; diff -rq --exclude=.git --exclude=.in_use "$SP/$v" "$D/$v" && echo "SP_SAME $v"; done
(cd archive && sha256sum -c SHA256SUMS)
```

Expected: `1` が 2 つ、`SP_SAME 6.3.0`、`SP_SAME 6.4.1`、SHA256 4 行 OK

- [ ] **Step 4: 記録と後片付け**

`docs/RESTORE_DRILL_YYYY-MM-DD.md` に、Step 1〜3 の実行コマンドと出力（`ℹ` 行、SAME / DIFF の一覧、`SP_SAME`、SHA256 の結果）をそのまま貼り、最後に「戻せる／戻せない」を 1 行ずつ書く（template・vault・マシン側・superpowers・モデルの振る舞い = 戻せない）。

```bash
rm -rf "$D"
git add docs/RESTORE_DRILL_*.md
git commit -m "docs: restore drill for v3.0.3 and v3.0.4 before tagging v4.0"
```

---

### Task 17: v4.0 の版コミットとタグ（template・vault）、引継ぎ

**Level:** L0 **Eval:** M ／ **実行:** controller

**Files:**
- Modify: `VERSION`、`CHANGELOG.md`（節の見出し）、`docs/HANDOFF.md`（末尾に追記）
- vault: タグ `template-v4.0`
- マシン: Claude Code の memory（`v4-superpowers-direction`）

- [ ] **Step 1: 最終検査**

Run: `node --test "scripts/test/*.test.mjs"` → Expected: `ℹ fail 0`
Run: `git status --short` → Expected: 空

- [ ] **Step 2: 版にする**

`VERSION` を `v4.0` に。`CHANGELOG.md` の `## 未リリース（v4.0 予定）— YYYY-MM-DD` を `## v4.0 — YYYY-MM-DD` に。

Task 13 の検査の `section('CHANGELOG.md', '## 未リリース（v4.0 予定）', '## v3.0.4')` を `section('CHANGELOG.md', '## v4.0', '## v3.0.4')` に変える（見出しの改名に合わせる。検査の中身は変えない。controller が計画どおりに行う変更で、Global Constraints の「計画済みのテストを変えない」の対象外）。

Run: `node --test "scripts/test/*.test.mjs"` → Expected: `ℹ fail 0`

- [ ] **Step 3: HANDOFF に追記**

`docs/HANDOFF.md` の末尾に追記:

```markdown

# 追記 — YYYY-MM-DD（v4.0 リリース。次 session は ERP での撤退条件の試行）

1. v4.0: 工程は superpowers 6.4.1、template は判定と階層（DECISIONS STD-K）。plan: docs/superpowers/plans/2026-09-23-v4-superpowers-backbone.md
2. 戻り先: v3.0.3・v3.0.4（archive/README.md、復元訓練 docs/RESTORE_DRILL_YYYY-MM-DD.md）。vault タグ template-v3.0.3 / v3.0.4 / v4.0
3. 本書 §7 の #9（プリセットの verified 欄）と #15（旧 pipeline の警告）は対象が退役したので不要
4. マシン移行（Task 14）の観測: Claude Code の superpowers が 6.4.1 = [オーナーの結果]、OpenCode が 6.4.1 の SDD を読む = [オーナーの結果]
5. 次: ERP の既存 task 1 件を v4 の plan → SDD で回し、PROCESS §7「撤退条件（v4）」を測る。ERP のピンはその後
6. 残件: vault の AI/Prompts/BOOTSTRAP.md は v3 の起票手順のまま（v4 の範囲外）。最後の v3 系プロジェクトが無くなったら ROLE_BINDING の §2 `executors`・§3・§4 とこの PC の Pipeline 一式を消す（ADR）。Codex hook の block 実発動、reviewer 試験の第 2 世代出題（複数欠陥・実務サイズ）、Task 3 で未試験に残った行があればその試験
```

（`[オーナーの結果]` は Task 14 Step 4 で受け取った結果に置き換える。受け取れていなければ「未観測」と書く）

- [ ] **Step 4: 版コミットとタグ**

```bash
git add VERSION CHANGELOG.md docs/HANDOFF.md scripts/test/layout.test.mjs
git commit -m "release: v4.0 (superpowers as the process backbone)"
git tag -a v4.0 -m "v4.0: superpowers を工程の背骨に。戻り先 v3.0.3 / v3.0.4"
test "$(git rev-parse 'v4.0^{commit}')" = "$(git log -1 --format=%H -- VERSION)" && echo TAG_ON_VERSION_COMMIT
# 打ち先 = ROLE_BINDING を最後に変えた vault の commit（Task 12、Task 15 で直したならその commit）
git -C ../vault tag -a template-v4.0 "$(git -C ../vault log -1 --format=%H -- AI/Context/ROLE_BINDING.md)" -m "template v4.0 と対になる ROLE_BINDING"
```

- [ ] **Step 5: push（オーナーの了承を取ってから）**

```bash
git push origin main v4.0
git -C ../vault push origin main template-v4.0     # vault の main には他の作業の commit も載っている。push してよいかをオーナーに確かめる
```

- [ ] **Step 6: memory を更新する**

`C:\Users\<ユーザー>\.claude\projects\c--Dev-GitHub-project-template\memory\v4-superpowers-direction.md` に「YYYY-MM-DD v4.0 リリース済み（タグ v4.0、vault template-v4.0）。次は ERP で撤退条件の試行」を追記し、`description` をそれに合わせる。MEMORY.md の該当行の要約も直す。
