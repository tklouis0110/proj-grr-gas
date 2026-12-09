# archive — 過去版の再現に要る repo 外の物

**読み込ませない・配らない。** ここにある物はどのハーネスにも読み込ませず、`scripts/new-project.ps1` の配布と
参照整合の検査（`scripts/test/refs.test.mjs`）から外す。圧縮して置くのは、写しの中の `CLAUDE.md`・`AGENTS.md`・
agent 定義・`.gitignore`・`.gitattributes` がハーネスや git に拾われないようにするため（中身は変えていない）。

作成: 2026-09-23（v4.0 の作業の前。docs/superpowers/plans/2026-09-23-v4-superpowers-backbone.md Task 2）。
整合の確認: `(cd archive && sha256sum -c SHA256SUMS)`。

| ファイル | 中身 | 出所 |
|---|---|---|
| `superpowers-6.3.0.tar.gz` | superpowers 6.3.0（LICENSE 同梱）。v3.0.3・v3.0.4 当時に OpenCode の `skills.paths` が指していた版 | `~/.claude/plugins/cache/claude-plugins-official/superpowers/6.3.0` |
| `superpowers-6.4.1.tar.gz` | superpowers 6.4.1（LICENSE 同梱）。v4.0 が固定した版。v4.7 の背骨 6.4.1-tp.1 の土台 | 上流のタグ v6.4.1（`5bf4e780`）から行末を変えずに `git archive`（2026-11-05 に作り直した。手順は `backbone/adapter-6.4.1-tp.1.md` の「元」） |
| `superpowers-7.0.0.tar.gz` | superpowers 7.0.0（LICENSE 同梱）。v4.7 の背骨 6.4.1-tp.1 が 7 ファイルを採る版。戻し方でローカルのマーケットプレイスにする | 上流のタグ v7.0.0（`bb92a777`）から行末を変えずに `git archive`（同上） |
| `evidence-2026-09.tar.gz` | 2026-09-22〜23 の試験の証拠（sdd-smoke*、review-mutation*、codex-hook-20260923、手順プロンプト P1〜P10）。キャッシュ・`node_modules`・入れ子の `.git` は除いた | `C:\Dev\scratch\` |
| `evidence-2026-09-v4-reviewer.tar.gz` | v4 の前提にした reviewer 採用線の試験（Claude: opus・fable、Codex: gpt-5.6-sol / high・gpt-6-astra / high）の回答・採点・プロンプト・実行ログ。採点鍵は含まない | `C:\Dev\scratch\review-mutation\`・`C:\Dev\scratch\prompts-20260922\`、2026-09-23 |
| `machine-v3.tar.gz` | v3 のマシン状態: `~/.claude/agents/pw_*`、`~/.codex/agents/pw_*` と `codex_executor.toml`、pipeline-workflow スキル（Claude・Codex。`installation.json` を含む）、ターン上限 hook（スクリプトと settings.json の `hooks` だけ）、`~/.codex/config.toml`、OpenCode のグローバル設定（`opencode.jsonc` とバックアップ、`plugin/`、`package.json`）。認証情報は含まない | Windows 機、2026-09-23 |

秘密情報の検査（2026-09-23）: 鍵の形をした文字列の検出は 3 件で、いずれも Codex のログの暗号化済み `message` 欄（Fernet の暗号文 `gAAAAA…`）の途中に偶然現れた `sk-` の並びだった（鍵ではない）。

## 戻し方

| 戻すもの | v3.0.3 へ | v3.0.4 へ |
|---|---|---|
| template | `git checkout v3.0.3` | `git checkout v3.0.4` |
| vault の ROLE_BINDING | `git -C ../vault checkout template-v3.0.3 -- AI/Context/ROLE_BINDING.md` | `git -C ../vault checkout template-v3.0.4 -- AI/Context/ROLE_BINDING.md` |
| マシン側の Pipeline | 戻した clone で `node pipeline/preset.mjs install`（生成物と `machine-v3` の一致は復元訓練で確認する。docs/RESTORE_DRILL_*.md） | 同左 |
| ターン上限 hook | 戻した clone の `scripts/README.md`「ターン上限 hook」 | 同左 |
| superpowers | `tar -xzf archive/superpowers-6.3.0.tar.gz -C <展開先>` → OpenCode の `skills.paths` と `plugin/superpowers.js` をそこへ向ける | 6.4.1 を同様に（Claude・Codex の plugin cache にも展開できる） |
| OpenCode のグローバル設定 | `machine-v3.tar.gz` の `machine-v3/opencode/` を `~/.config/opencode/` へ写す | 同左 |

**モデルの振る舞いは戻せない。** API のモデルは廃止されることがあり、出力も毎回同じではない。
記録にあるのはモデル ID と試験日だけ（docs/TEMPLATE_LEARNINGS.md）。
