# サブエージェントのターン上限 — 実行基盤ごとの設置

暴走の実体は「同じ論点で回り続ける1本」で、**契約に「詰まったら報告せよ」と書いても止まらない**
（2026-09-11 に 906ターン・38.7M の実例。brief には
"Report BLOCKED or NEEDS_CONTEXT ... you will not be penalised for escalating" と明記されていた）。
止まるのは**外から数える機械的な上限**だけ。閾値は実測分布から取っている
（サブエージェント278本の中央値14ターン・90%点66・暴走のみ842）。

| 基盤 | 置き場 | 状態 |
|---|---|---|
| **Claude Code** | 原本 `.claude/hooks/subagent-turn-cap.sh`（このテンプレ）→ `~/.claude/hooks/` にコピーし `~/.claude/settings.json` に登録（手順は `scripts/README.md`「マシンごとに1回」） | **稼働・検証済み（Windows）**。グローバル1箇所で全プロジェクトに効く。Mac も 2026-12-08 に発火を確かめた（`docs/TEMPLATE_LEARNINGS.md`「v4.11 P0 の答え」の 4）。**クラウド（Projects のスレッド）**: グローバルが無いので、repo の `.claude/settings.json`（`scripts/harness-files.txt` で配る）が同じ原本を `$CLAUDE_PROJECT_DIR/.claude/hooks/` から呼ぶ。`CLAUDE_CODE_REMOTE=true` のときだけ動き、手元では何もしない（二重に数えない）。クラウドでの発火は未観測（各スレッドの controller が起動の報告で確かめる。pointer「クラウド実行時」の 1） |
| **Codex** | repo ごと（`scripts/harness-files.txt` に載せ、`new-project.mjs` と APPLY_RELEASE §2.4 が置く）。`.codex/hooks.json` + `subagent-turn-cap.ps1`。repo の直下から起動する（`./` の相対パス）。信頼は repo ごとに `/hooks`。起動は `pwsh`（Mac/WSL2 でも起動できるように。`brew install --cask powershell` / `apt` で導入） | **稼働**（`$Enforce = $true`。成立は版ごと・repo ごとに `scripts/README.md`「ハーネスの SDD 適用条件」④ が正。2026-09-23 に codex-cli 0.154.0 で発火と判別子 `agent_id` を確かめた〔親のシェルと子の中のシェルの両方〕。証拠 `C:\Dev\scratch\codex-hook-20260923\`。経緯は下の ①②） |
| **OpenCode** | PC 全体に 1 回（`~/.config/opencode/plugin/`。原本は template の `.opencode/plugin/subagent-turn-cap.js`。手順は `scripts/README.md`「ターン上限 hook（マシンごとに1回）」） | **observe-only**。識別子が無いため下の③が要る。2026-09-22 実測: 発火は確認（親セッションの 29 呼び出しをカウンタ 29 で一致）。`observed.json` のキーは `tool` / `sessionID` / `callID` のみ。③は未確定（下記）。**2026-09-22 23:00 追記**: 同内容を `~/.config/opencode/plugin/subagent-turn-cap.js` にも配置（グローバル）。`client.session.get({path:{id}})` の `data.parentID` で親/子を判別し `s-`/`c-`/`u-` で数える版に更新（原本はこの repo）。`C:\Dev\scratch`（プロジェクト設定なし）から `opencode run` で `s-<sessionID>` = 3（skill 3 回、DB の tool part 3 と一致）を観測。`c-` は未観測（子セッションをまだ走らせていない）。`u-` も未観測。**2026-09-22 P3 追記**: SDD 1 周（`C:\Dev\scratch\sdd-smoke-opencode-2\REPORT.md`）で `c-<sessionID>` が 0 → 9 個に増加、resume した子は同一ファイルが 10 → 21。`u-` は出なかった。ENFORCE は false のまま |

## ① Codex: フックを信頼登録する（これをしないと黙って無視される）

Codex はフックを**1本ずつ sha256 で信頼登録**する。`~/.codex/config.toml` の
`[hooks.state]."<hooks.json のパス>:pre_tool_use:<i>:<j>"` に `trusted_hash` が無い間、
**そのフックは実行されない**（2026-09-13 に実測。未登録の hooks.json は完全に素通りした）。

登録は**対話セッションで一度 codex を起動して承認**する。`codex exec` では承認画面が出せない。
スクリプトを書き換えるとハッシュが変わるので**再承認が要る**。

**2026-09-22 23:38 +07:00 実測追記**（cwd: `C:\Dev\GitHub\project_template`）:
本対話から起動時の承認画面は確認できていない。`~/.codex/config.toml` を読み取り、
`[hooks.state]` 内に本 repo の `.codex/hooks.json` に対応するキーと `trusted_hash` は
見つからなかった（子エージェント実行前・完了後に確認）。**信頼登録は未確認のまま**。
`config.toml` は変更していない。承認成功やフック実行成功は記録しない。

**2026-09-23 実測（codex-cli 0.154.0、ターミナル TUI、cwd 本 repo）**: 起動時の承認 modal は出なかったが、
`/hooks` → PreToolUse を開くと本 repo の hook が Source = Project config、Trust = **Trusted**、有効 `[x]` で表示された。
`config.toml` の `[hooks.state]` に本 repo のエントリは無いまま。つまり **この版では trust_level = "trusted" のプロジェクトの
`.codex/hooks.json` はハッシュ登録なしで信頼される**。上の「登録しないと素通り」は 2026-09-13 時点（別版）の挙動。
承認が要るかは `/hooks` の Trust 欄で確かめる。Untrusted なら同画面で `t` を押して登録する（起動時 modal は
未承認 hook が新たに見つかった時だけ出る）。

## ② Codex: 判別子を確定してから有効化する

初回実行時、`%TEMP%\codex-subagent-cap\observed-keys.txt` にペイロードの
トップレベルキーが書き出される。そこに `agent_id` 相当があるか確かめてから、
`subagent-turn-cap.ps1` の `$Enforce = $true` にする。

**先に `$Enforce = $true` にしない。** Claude 側で同じ順序を飛ばし、`transcript_path` で
判別する版を入れた結果、**サブエージェントの8回すべてを素通り**させた。フックは発火しており、
動いているように見えて判別力だけゼロだった。

**2026-09-22 23:38 +07:00 実測追記**:
`collaboration.spawn_agent` で `agent_type=default`、`fork_turns=none`、
`model=gpt-5.6-sol`、`reasoning_effort=low` の子を1本起動し、`wait_agent` で完了を待った。
子は cwd 直下の一覧を返し、末尾は `使用モデル名: gpt-5.6-sol` だった
（子は実際の内部モデルを独立検証できない旨を明記）。

完了後に `%TEMP%\codex-subagent-cap\` を確認した結果、ディレクトリ自体が存在せず、
`observed-keys.txt` も存在しなかった。**発火未観測**。引用できるペイロードの記録がないため、
トップレベルキー一覧および `agent_id` 相当のキーの有無は未観測で、**判別子は未確定**。
`.codex/hooks.json` と `subagent-turn-cap.ps1` は変更せず、`$Enforce = $false` を維持した。

**2026-09-23 実測（発火・判別子ともに確定）**。2 段で切り分けた。証拠は `C:\Dev\scratch\codex-hook-20260923\`。

- 段 1（親がシェルで `git status --short`）: 発火。`observed-keys.txt` =
  `session_id, turn_id, transcript_path, cwd, hook_event_name, model, permission_mode, tool_name, tool_input, tool_use_id`。
  `agent_id` が無いのでスクリプトは数えずに抜けた（想定どおり。親は数えない）。
- 段 2（`spawn_agent` default / gpt-5.6-sol low / `fork_turns=none`、子がシェルで `dir`、親はシェル不使用）: **子の中でも発火**。
  `observed-keys.txt` = 段 1 の 10 個 + **`agent_id`, `agent_type`**。`a-01a0ca1a-…` = 1、`s-01a0ca0f-…` = 1。
- 2026-09-22 に発火が見えなかったのは、親が `spawn_agent` / `wait_agent` しか呼ばず matcher（`Bash|…`）に当たる
  ツールを使わなかったため。matcher の `Bash` は Codex のシェルツールに当たる（`Write|Edit|Shell` が当たるかは未検証）。
- **判別子は Claude Code と同じ `agent_id`**。スクリプトの候補順の先頭で拾える。同日 `$Enforce = $true` に切替。
  切替でハッシュが変わるが、trusted プロジェクトでは再承認不要（上記①）。ハッシュ登録で運用しているマシンでは再承認が要る。
- 上限到達時の block（stderr + exit 2）が 0.154.0 で実際に止めるかは**未観測**（250 回に達する子を意図的に作っていない）。

## ③ OpenCode: セッションIDが親子で分かれるか測る

`tool.execute.before` の入力は `{tool, sessionID, callID}` だけで、サブエージェントの識別子が無い。
`%TEMP%\opencode-subagent-cap\observed.json` を見て、サブエージェントが親と別の `sessionID` を
持つか確かめる。分かれていればそれが判別子になる。分かれていなければ、この置き方では
**上限を掛けられない**（別の hook 点を探すこと）。

2026-09-22 の実測では `task` を 2 回呼んだが、どちらも `Unknown agent type`（`impl-flash` / `review-pro` が
OpenCode の agent として定義されていない）で error になり、子セッションは 1 つも生成されなかった。
同日 17:40 以降の実測（`C:\Dev\scratch
eview-mutation-opencode`、agent 定義あり）: `task` 43 回はすべて
OpenCode の DB に **親と別の sessionID を持つ子セッション**（`session.parent_id` = 親）として記録され、
子のツール呼び出しは合計 194 回。**③の答え: サブエージェントは自分の sessionID を持つ。判別子は sessionID で足りる。**
ただしこのとき plugin のカウンタは 1 つも増えなかった。plugin は本 repo の `.opencode/plugin/` にあり、
cwd が別フォルダのセッションでは読み込まれない（プロジェクト配置）。上限を掛けるには plugin を
`~/.config/opencode/plugin/` に置くか、対象プロジェクトごとに配る必要がある。親子の紐付け（セッション合計）は
hook 入力に無いので、plugin から SDK の session 取得で `parent_id` を引く。

2026-09-22 23:00: 上記を実装した（`s-`/`c-`/`u-` の接頭辞）。`c-` の実測は P3（`C:\Dev\scratch\sdd-smoke-opencode-2`）で行う。
2026-09-22 P3: `c-` 9 個・`u-` 0 個を観測（上の表の OpenCode 行）。判別子は sessionID + `parentID` で足りる。

## 発火の確認（どの基盤でも必ずやる）

サブエージェントを1本走らせたあと、カウンタが増えているかを見る。Codex は hook がシェルと書き込みの道具（`.codex/hooks.json` の matcher）の前でだけ動くので、子にシェルのコマンドを 1 回打たせてから見る。

```
Claude Code : ls "$TMPDIR/claude-subagent-cap/"      # a-<agent_id> と s-<session>-<agent_id> が増える（並列の確認は scripts/README「ターン上限 hook」）
Codex       : dir %TEMP%\codex-subagent-cap\
OpenCode    : dir %TEMP%\opencode-subagent-cap\
```

**増えていなければ判別条件が外れているか、フックが登録されていない。**
「設置した」で終わらせず、必ずここまで確認する。
