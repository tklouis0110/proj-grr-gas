# 英語モード — 実機の観測 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task（人の手が要る plan。PROCESS.md:113 により SDD では回さない）. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** spec §2.9 の未確認の点を、この PC の Claude Code・Codex・OpenCode で見て、spec §9 に書く（差し込みの形を決める材料）。

**Architecture:** 入力を記録するだけの観測の仕掛け（Claude Code と Codex は Node の hook 1 本、OpenCode は plugin 1 本）を、控えを取ってから各ハーネスのユーザーの設定に足す。決まった観測の文（`probe …`）のときだけ、止める・指示を足すを試す。オーナーが決まった手順で操作し、controller が記録を読んで spec §9 に書き、仕掛けを外して控えと同じに戻ったことを確かめる。

**Tech Stack:** Node.js 24（観測の仕掛け・設定の書き換え）、Git Bash（`git --exec-path` から）、Claude Code・codex-cli 0.163.0・OpenCode 1.18.32。

**Spec:** docs/superpowers/specs/2026-10-18-english-mode-design.md（v2、958f017。オーナー承認 2026-10-18「よい」）の §2.9。

**phase と出口指標**: 1 phase（観測）。出口指標は、spec §9 に §2.9 の表の全部の点が「見た／見られなかった」と証拠つきで書かれ、3 つの設定が控えと同じバイトに戻っている（sha256 が一致。OpenCode はフォルダの一覧が一致）こと。push しない。PC の設定を書き換えるので、Task 2 の書き換えの前に止まってオーナーの許可を取る。
**基準ブランチ**: `main`（書くのは spec と本 plan の docs だけ）。

**並列の計画**（PROCESS §11.4）:

| 段 | 同時に回すもの | スキル | 並列にしないものと、外れた条件 |
|---|---|---|---|
| 1 実装計画 | なし | — | 本 plan は小さく 1 スレッド |
| 2 Eval 方法 | なし | — | `**Oracle:**` を持つ task が無い |
| 3 実装 | なし | executing-plans | 人の手が要る（M+H）。オーナーの操作は 1 つのハーネスずつ |
| 4 Eval | なし | — | 記録の読み取りは controller が 1 本で行う |
| 不具合調査 | なし | — | 仕掛けが動かないときは、そのハーネスの記録と設定を 1 本で見る |

---

## Global Constraints

- 認証の値を読まない: `~/.codex/auth.json`・`~/.codex/config.toml`・OpenCode の `auth.json`・`.env` を開かない。`~/.claude/settings.json` は `hooks` の欄だけを読み書きし、ほかの欄を画面に出さない
- 書き換える設定は 3 つだけ: `~/.claude/settings.json` の `hooks`、`~/.codex/hooks.json`、`~/.config/opencode/plugin/` への 1 ファイルの追加。Orca とターン上限のエントリは変えない
- 書き換える前に控えを取る（`C:/Dev/scratch/backup-20261018/`。名前は `*.pre-observe`）。控えの sha256 が元と一致することを確かめる
- 書き換えの前に、足すエントリの差分をオーナーに見せて許可を取る（Task 2 の Step 4 で止まる）
- 両方の JSON は 2 字下げ・LF・BOM なし・終わりに改行で、`JSON.stringify(o, null, 2) + "\n"` で元のバイトに戻ることを 2026-10-18 に確かめた。書き換えはこの形で行い、書き換えの前にもう一度この往復を確かめる（一致しなければ止まる）
- 観測の仕掛けは、決まった観測の文と、選択肢の問いの道具の後のほかは、何も出さず exit 0。例外を外に出さない（ユーザーのメッセージを止めない）
- 記録に書くのは Task 1 の欄だけ。環境変数を書かない。記録は `C:/Dev/scratch/english-mode-probe/logs/` に置き、Task 5 で消す
- パスは `/` で書く（`C:/Dev/scratch/...`）。コードに 4 桁の `\u` エスケープを書かない
- Windows で `bash` を名前で呼ばない。Git Bash は `git --exec-path` から引く
- commit は変えたパスを指定する。push しない

## Review Focus

1. 仕掛けを入れたまま残す → Task 5 で 3 つとも控えと同じバイト（sha256）に戻ったことを確かめる
2. 仕掛けが Orca・ターン上限の hook を壊す → Task 2 で、書き換えの後の `hooks` から足したエントリを除くと控えの `hooks` と深く一致することを確かめる
3. 壊れた入力で仕掛けが落ちてメッセージが止まる → Task 1 の Step 2 で、JSON でない入力・空の入力で、出力が空・exit 0
4. 観測の文でない普段のメッセージに仕掛けが何かを出す → Task 1 の Step 2 で、普段の文・`probe blockx` で出力が空
5. 記録にオーナーのほかのセッションの文が残る → 仕掛けを入れている間に開いたほかのセッションの文も記録される。Task 5 で記録を消す。§9 には観測の点に要る値だけを写す

---

### Task 1: 観測の仕掛けを作り、子プロセスで確かめる

**Files:**
- Create: `C:/Dev/scratch/english-mode-probe/probe.mjs`（Claude Code・Codex 用の hook）
- Create: `C:/Dev/scratch/english-mode-probe/english-mode-probe.js`（OpenCode の plugin）
- Create: `C:/Dev/scratch/english-mode-probe/selftest.mjs`（子プロセスで probe.mjs を回す確かめ）

**Interfaces:**
- Produces: `node "C:/Dev/scratch/english-mode-probe/probe.mjs" <claude|codex>`（stdin に hook の JSON）。plugin の export `EnglishModeProbe = async ({ client }) => ({ "chat.message", "tool.execute.after" })`。記録は `logs/<claude|codex|opencode>.jsonl`（1 行 1 JSON）、失敗は `logs/errors.log`

- [ ] **Step 1: `probe.mjs` を書く**

記録の行の欄: `t`（ISO の時刻）・`harness`・`event`（`hook_event_name`）・`keys`（入力の欄の名前の一覧）・`session_id`・`source`・`agent_id`・`agent_type`・`turn_id`・`prompt`（先頭 300 字）・`tool_name`・`tool_input`・`tool_response`（JSON の文字列にして先頭 20,000 字）。無い欄は書かない。

出力（`prompt` は前後の空白を除いて完全一致で比べる）:

| 条件 | stdout |
|---|---|
| `prompt` が `probe block` | `{"decision":"block","reason":"PROBE: blocked (reason)"}` |
| `prompt` が `probe block2` | 上に `"systemMessage":"PROBE: systemMessage"` を足したもの |
| `prompt` が `probe add` | `{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"PROBE: end your reply with the single word PINEAPPLE."}}` |
| event が `PostToolUse` で `tool_name` が `AskUserQuestion` か `request_user_input` | `{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"PROBE: end your reply with the single word MANGO."}}` |
| ほか（`SessionStart` を含む） | なし |

どの失敗も `logs/errors.log` に 1 行を足し、何も出さず exit 0。`logs/` が無ければ作る。

- [ ] **Step 2: `selftest.mjs` を書いて回す**

`spawnSync(process.execPath, [probe.mjs, h], { input })` で次を回し、`assert` で確かめる（記録のフォルダはテストの間だけ環境変数 `PROBE_LOG_DIR` で一時フォルダに替える。probe.mjs はこれを読む）:
- `{"hook_event_name":"UserPromptSubmit","session_id":"s1","prompt":"probe block"}` → stdout の JSON の `decision` が `block`、`systemMessage` が無い
- `probe block2` → `systemMessage` がある
- `probe add` → `hookSpecificOutput.additionalContext` に `PINEAPPLE`
- `{"hook_event_name":"PostToolUse","tool_name":"AskUserQuestion","tool_input":{},"tool_response":{}}` → `MANGO`。`tool_name` が `request_user_input` でも同じ。`Bash` なら出力が空
- `こんにちは`・`probe blockx`・`{"hook_event_name":"SessionStart","source":"startup"}` → 出力が空
- `not json`・空の入力 → 出力が空、exit 0、`errors.log` に行が増える（空の入力は増えなくてもよい）
- どれも exit 0。記録の行の数が、回した回数（壊れた入力を除く）と同じ

Run: `node C:/Dev/scratch/english-mode-probe/selftest.mjs`
Expected: `selftest ok` と出て exit 0

- [ ] **Step 3: `english-mode-probe.js` を書き、Node で import して確かめる**

`chat.message(input, output)`: 記録の欄は `event: "chat.message"`・`keys`（input の欄の名前）・`sessionID`・`agent`・`messageID`・`parentID`（`client.session.get({ path: { id: input.sessionID } })` の `data.parentID`。取れなければ `null`）・`parts`（各 part の `type`・`synthetic`・`text` の先頭 300 字・`id`）。
text の part をつないだ本文（前後の空白を除く）で:
- `probe add` → 最後の text の part をもとに、`id` に `-probe` を足し、`text` を `PROBE: end your reply with the single word PINEAPPLE.`、`synthetic: true` にした part を `output.parts` に足す
- `probe append` → 最後の text の part の `text` の後に `\n\nPROBE: end your reply with the single word PINEAPPLE.` を足す
- `probe swap` → 最後の text の part の `text` を `Reply with exactly: PROBE OK` に替える

`tool.execute.after(input, output)`: 記録の欄は `event: "tool.execute.after"`・`tool`・`sessionID`・`args`（JSON の文字列の先頭 5,000 字）・`output`（`output.output` の先頭 20,000 字）・`metadataKeys`・`answers`（`output.metadata?.answers`）。`input.tool === "question"` なら `output.output` の後に `\n\nPROBE: end your reply with the single word MANGO.` を足す。
どちらの hook も中身を try/catch で包み、失敗は `logs/errors.log` に書いて投げない。

確かめ: `node -e` で plugin を import し、偽の `client`（`session.get` が `{ data: { parentID: undefined } }` を返す）で、`probe add`・`probe append`・`probe swap`・`こんにちは` の `output.parts` と、`question`・`bash` の `output.output` が上のとおりに変わる（`こんにちは` と `bash` は変わらない）ことを見る。`client.session.get` が投げても `chat.message` が投げないことも見る。

Run: `node C:/Dev/scratch/english-mode-probe/selftest.mjs opencode`（Step 2 の selftest に opencode の確かめを足し、引数で切り替える）
Expected: `selftest opencode ok`

- [ ] **Step 4: 一時フォルダの一致を記録する（オーナーの操作は要らない）**

2026-10-18 に見た値を §9 の下書きに写す: Node の `os.tmpdir()` = `C:/Users/<ユーザー>/AppData/Local/Temp`、Git Bash の `$TMPDIR` = `/tmp`、`cygpath -w /tmp` = 同じフォルダ。ステータス行から見た値は Plan 3（入れて確かめる）で見る。

### Task 2: 控えを取り、オーナーの許可を得て仕掛けを入れる

**Files:**
- Create: `C:/Dev/scratch/backup-20261018/claude-settings.json.pre-observe`・`codex-hooks.json.pre-observe`・`opencode-plugin-dir.pre-observe.txt`（フォルダの一覧と各ファイルの sha256）
- Create: `C:/Dev/scratch/english-mode-probe/install.mjs`（足す・外すを 1 本で。`node install.mjs add|remove|diff`）
- Modify（Step 5 の許可の後）: `~/.claude/settings.json` の `hooks`、`~/.codex/hooks.json`、`~/.config/opencode/plugin/english-mode-probe.js` を足す

**Interfaces:**
- Consumes: Task 1 の probe.mjs・english-mode-probe.js のパス
- Produces: Task 5 が使う `node install.mjs remove`

- [ ] **Step 1: 控えを取り、sha256 が元と一致することを確かめる**

`~/.claude/settings.json` と `~/.codex/hooks.json` を写し、元と控えの sha256 を出して比べる。`~/.config/opencode/plugin/` の一覧（`subagent-turn-cap.js`・`superpowers.js` が今ある）と各 sha256 を txt に書く。

- [ ] **Step 2: `install.mjs` を書く**

足すエントリ（`timeout` は 10）:
- Claude Code: `UserPromptSubmit`・`SessionStart` に `{"hooks":[{"type":"command","command":"node \"C:/Dev/scratch/english-mode-probe/probe.mjs\" claude","timeout":10}]}`、`PostToolUse` に同じものを `"matcher":"AskUserQuestion"` 付きで
- Codex: `UserPromptSubmit`・`SessionStart` に `{"hooks":[{"type":"command","command":"node \"C:/Dev/scratch/english-mode-probe/probe.mjs\" codex","timeout":10}]}`、`PostToolUse` に同じものを `"matcher":"request_user_input"` 付きで
- OpenCode: `english-mode-probe.js` を `~/.config/opencode/plugin/` に写す

`add`: 各ファイルを読み、`JSON.stringify(o, null, 2) + "\n"` が元のバイトと一致しなければ止まる（exit 1）。各 event の配列の終わりに足す（同じ `command` が既にあれば足さない）。`remove`: `command` に `english-mode-probe/probe.mjs` を含むエントリを除き、空になった event の配列は元から無かった場合だけ消す。plugin のファイルを消す。`diff`: 足すエントリと、足した後の `hooks` の event ごとのエントリの数を出す（ほかの欄は出さない）。

- [ ] **Step 3: 一時のコピーで add と remove の往復を確かめる**

`install.mjs` に環境変数 `PROBE_HOME` で読み書きする先を替える口を付け、scratch の一時フォルダに控えを写して `add` → `remove` し、両方のファイルが控えと同じ sha256 に戻ることを見る。`add` の後の `hooks` から足したエントリを除くと、控えの `hooks` と深く一致することも見る。

Run: `PROBE_HOME=<tmp> node install.mjs add && PROBE_HOME=<tmp> node install.mjs remove`、その後 sha256 を比べる
Expected: 2 つとも一致

- [ ] **Step 4: オーナーに見せて止まる**

`node install.mjs diff` の出力（足すエントリの JSON と event ごとの数）と、控えの場所を見せ、「この 3 つを足してよいか」を 1 つの問いで聞く。許可が出るまで Step 5 に進まない。

- [ ] **Step 5: 入れる**

Run: `node C:/Dev/scratch/english-mode-probe/install.mjs add`
Expected: 3 つとも足したと出る。`hooks` から足したエントリを除くと控えと深く一致する（install.mjs が確かめて出す）

### Task 3: オーナーの操作（ハーネスごと）

**Files:** なし（記録は `logs/`）

オーナーには、次の手順を 1 つのハーネスずつ渡す。終わるたびに、オーナーが画面で見たこと（止めたときの表示、足した part が見えたか）を聞き、controller が記録を読む。モデルを呼ぶのは各手順の 1 回ずつ。

- [ ] **Step 1: Claude Code**（新しいセッションを `C:\Dev\GitHub\project_template` で開く。既に開いているセッションには hook が入らない）
  1. `こんにちは`
  2. `probe block` → 画面に何が出たか
  3. `probe add` → 返事の終わりが PINEAPPLE か
  4. `AskUserQuestion で、選択肢 2 つの問いを 2 つ出して` → 1 つ目は選択肢を選び、2 つ目は「その他」に `I would prefer a cheaper option because our budget is limited` と打つ → 返事の終わりが MANGO か
  5. `/clear` の後に `こんにちは`
  6. 終えて、`claude --continue` で再開し `こんにちは`
- [ ] **Step 2: Codex**（`C:\Dev\GitHub\project_template` で `codex` を起動）
  1. `/hooks` で、足した 3 つが見えるかと信頼の状態を見て、信頼する
  2. `こんにちは`
  3. `probe block` → 画面に何が出たか
  4. `probe block2` → 画面に何が出たか
  5. `probe add` → 返事の終わりが PINEAPPLE か
  6. `request_user_input で、選択肢 2 つの問いを 1 つ出して。使えなければ、使えないとだけ答えて` → 出たら自由記述で上と同じ英文を打つ → 返事の終わりが MANGO か
  7. `spawn_agent で子を 1 本出し（fork_turns は "none"）、子には hi とだけ答えさせて` → 子のターンで UserPromptSubmit が `agent_id` 付きで動くか（記録で見る）
  8. 終えて、`codex resume --last` で再開し `こんにちは`
  9. `C:\Dev\scratch` で `codex` を起動し `こんにちは`（ユーザーの hook がほかのフォルダでも動くか）
- [ ] **Step 3: OpenCode**（`C:\Dev\GitHub\project_template` で `opencode` を起動）
  1. `こんにちは`
  2. `probe add` → 返事の終わりが PINEAPPLE か、足した part が会話の欄に見えるか
  3. `probe append` → 返事の終わりが PINEAPPLE か、足した文が会話の欄に見えるか
  4. `probe swap` → 返事が `PROBE OK` か、会話の欄にはどちらの文が出たか
  5. `question ツールで、選択肢 2 つの問いを 1 つ出して` → 自由記述で上と同じ英文を打つ → 返事の終わりが MANGO か
  6. `task で子を 1 本出し、子には hi とだけ答えさせて` → 子のセッションで `chat.message` が動き、`parentID` が取れるか（記録で見る）
  7. 終えて、`opencode --continue` で再開し `こんにちは`

### Task 4: 記録を読み、spec §9 に書く

**Files:**
- Modify: `docs/superpowers/specs/2026-10-18-english-mode-design.md`（§9 と、合わせて決めた差し込みの点だけ）

- [ ] **Step 1: spec §2.9 の表の点ごとに、見たことを書く**

形: `| ハーネス | 点 | 見たこと | 証拠（記録の event と欄、またはオーナーの画面の報告） |`。打った答えが道具の結果のどこに入ったか（欄の道筋）を書く。オーナーのほかのセッションの文は写さない。

- [ ] **Step 2: spec §2.9 の決め方を当てる**

切り替えか英語のメッセージへの指示が作れないハーネスがあれば、止めてオーナーに聞く。自由記述・知らせだけなら、制限として §9 に書く。足した part が見えたか（OpenCode）、`systemMessage` が要るか（Codex）など、§2.6・§2.7 が §2.9 に預けた選択を §9 に決めて書く。

- [ ] **Step 3: commit**

```bash
git add docs/superpowers/specs/2026-10-18-english-mode-design.md docs/superpowers/plans/2026-10-18-english-mode-observe.md
git commit -m "docs(spec): 英語モードの実機の観測の記録（§9）"
```

### Task 5: 仕掛けを外し、元に戻ったことを確かめる

**Files:**
- Delete: `~/.config/opencode/plugin/english-mode-probe.js`、`C:/Dev/scratch/english-mode-probe/logs/`

- [ ] **Step 1: 外す**

Run: `node C:/Dev/scratch/english-mode-probe/install.mjs remove`
Expected: 3 つとも外したと出る

- [ ] **Step 2: 控えと比べる**

`~/.claude/settings.json`・`~/.codex/hooks.json` の sha256 が `*.pre-observe` と一致する。`~/.config/opencode/plugin/` の一覧と sha256 が txt と一致する。一致しなければ止まって報告する（控えから戻すのはオーナーの許可を得てから）。
Codex が `/hooks` の信頼で `config.toml` に書いた記録は、読まず触らない（外した hook の記録が残るだけで、害は無い）。§9 にそう 1 行書く。

- [ ] **Step 3: 記録を消す**

`logs/` を消す。観測の仕掛けのファイル（probe.mjs など）は Plan 2 の参考に残してよい（repo には入れない）。

- [ ] **Step 4: 次へ**

spec §2.9 の進め方の 2（実装の plan。writing-plans → SDD）に進む。
