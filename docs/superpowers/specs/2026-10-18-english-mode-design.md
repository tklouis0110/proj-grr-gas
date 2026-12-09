---
title: 英語モード — オーナーの英語の学習のための、セッションごとに切り替える仕掛け（Claude Code・Codex・OpenCode）と、当て札なしの版の規則（v4.5）
created: 2026-10-18
status: v2（2026-10-18。v1 の builder check の後、オーナーの追加の決定〔版の規則・自由記述・Codex と OpenCode を同時に〕を入れ、2 回目の builder check の 2 つの問い〔観測の時期・別の PC〕を現物から決めた。オーナーの承認の前）
scope: project_template（scripts/english-mode/ を新設、scripts/drift.mjs、docs/APPLY_RELEASE.md、scripts/README.md、CHANGELOG・VERSION、scripts/test/）と、この PC の設定（~/.claude/、~/.codex/hooks.json と ~/.codex/hooks/、~/.config/opencode/plugin/）。PROCESS・入口（pointer）・プロジェクトに届くファイル・各プロジェクトの repo は変えない
basis: 2026-10-18 のオーナーとの対話（Claude Code、brainstorming）、Claude Code・Codex・OpenCode の文書とソースの調べ（§1）、この PC の設定の読み取り（§1.1）
next: オーナーの承認 → 観測の plan（executing-plans）→ 実装の plan（writing-plans → SDD）→ 入れて確かめる plan（executing-plans）→ 復元訓練 → v4.5 の版コミット（§2.9）
---

# 英語モード（Claude Code・Codex・OpenCode）と、当て札なしの版の規則（v4.5）

> **位置づけ**: 本書は v4.5 の設計。実装計画は本書を正として writing-plans で作る。
> **版の番号の繰り下げ（2026-10-24、オーナーの決定）**: 設計の式（spec `2026-10-24-design-formula-design.md`）を先に v4.5 として入れ、本書は v4.6 に繰り下げる（オーナー「設計の式を先に入れてよい。先に入れた方を v4.5 にし、英語モードは後ろに繰り下げる。」）。本文の「v4.5」は繰り下げ前の番号のまま。
> 版の番号と、版を前提にした例（§1.5・§3 の v4.4.1／v4.5／v4.6 の例。本書の前の版が当て札のある v4.5 になるので組み立て直す）、戻り点のタグ `pre-v4.5`（b02f24b、未 push）は、本書の承認か実装の plan を書くときに直す。
> **superpowers のスキル本文は変えない**（DECISIONS STD-K）。止まる・聞く・並列は PROCESS §11 に従う。英語モードの確認は PROCESS §11 の止まりではない（§2.10）。
> v4.5 は 2 つの部分から成る: 英語モード（§2）と、当て札なしの版の規則（§3）。

## 0. 目的と決定の記録

**目的**: オーナーが英語でメッセージを書いたときに、ビジネスの専門的な会話と学術論文の書き方に向けて、文法・語彙・表現のフィードバックを返す（オーナーの学習）。
同時に、英語の指示の読み違いで作業を誤らないように、指示として最適な英文に書き直して許可を得てから作業する。
**それ以外は通常の作業のまま**にする。モードはオーナーが切り替え、オフのときは何も変わらない。Claude Code・Codex・OpenCode のどれで開いても同じに使えるようにする。

**版の規則の目的**: プロジェクトに当てる物の無い変更でも、版を上げられるようにする。今の規則（§1.5）では、版を上げるたびに各プロジェクトに記録だけのセッションが要り、版を上げにくい。

2026-10-18 のオーナーの発言と回答（原文。→ の後が読み）:

| # | 論点 | オーナーの発言・回答 |
|---|---|---|
| 1 | 依頼 | 「このプロジェクトに私の音声入力を英語で行って、それに対する更正とフィードバックをもらいながら、フロンプトの指示を適用してほしいこのについてこの設計についてどう思いますか、実相の邪魔になりますかであれば実装しません」 → 「校正」「プロンプト」「実装」と読んだ |
| 2 | 範囲 | 「重要なのは音声入力だけを認識して、その場合のみです、要するに私は英語で、私が英語で書いた場合に対して、校成と文章作成のフィードバックをするという機能、要するに私の学習のための機能があり、それ以外は通常の実装として、ハーネスを組みたい。」 → 音声入力か手入力かは見分けられないので、きっかけは「英語で書かれているか」（§2.1） |
| 3 | 直してほしい所 | 「文法の間違いと、もっと自然な言い方」 |
| 4 | 重点 | 「私が特に重要だと思っているのはビジネスにおける専門的な会話とアカデミックな論文のような表現方法について語<unk>や文法表現方法が足りないと感じています。」 → 「語<unk>」は語彙と読んだ |
| 5 | 両方とモード | 「両方見るので問題ありませんしかしそうですねあくまでモード入力のようにしてもらえませんか常にこれが入っているとどうにも邪魔になりそうな気がしますがどう思いますか邪魔にならないのであればあなたの実装方法で問題ありません。」 → ビジネスの言い方と論文の言い方の両方を出す。セッションごとのモードにする（§2.2） |
| 6 | 許可を得てから | 「そしてプロンプトの方で間違いがあるとまずいので更正し提案をし私は学習しますが実際にプロンプトとして最適な文章を考えそれを送る前に私に許可を求めるというのはどうでしょうか」 → 英語のメッセージには、フィードバックと最適なプロンプトを出して許可を待つ（§2.3） |
| 7 | 承認と版 | 「よい、現在のv4.4.1は確実に保存して、戻れるように。v5に挙げてよいかと」 → 選択肢「v4.5 (仮の推奨)」。戻り点は §4 |
| 8 | 版の鎖 | 「これだとすると版を変えられないということになりますよね」「なので質問をしています。これだと版の番号を上げられませんよね？」 |
| 9 | 版の規則と自由記述 | 「今回が同かの話ではなく、これから先も版を上げると影響があるから版を上げないなら版の意味がありませんよね / 自由記述にも仕掛けが欲しい」 → 版の規則を直す（§3）。選択肢の問いへの自由記述の答えにも同じ仕掛けを付ける（§2.4） |
| 10 | 別の PC | 「なるほど別のPCで開く場合は？」「使っています。プロンプトで対応できますか。また別のOpen Codeなどを使用した場合は？」 → 別の PC には貼る文で入れる（§2.8）。Codex・OpenCode で作れるかを調べた（§1.3・§1.4） |
| 11 | 同時に作る | 「いえ同時で作りましょう」 → controller の仮の推奨（v4.5 は Claude Code だけ、Codex・OpenCode は次の版）を覆し、3 つとも v4.5 で作る |

対話で controller が決め、オーナーが「よい」で承認した点（v1。違えばオーナーが覆す）:
説明は日本語・例とプロンプトは英語／入れる場所は PC 全体（各ハーネスのユーザーの設定）／許可を待つのは渡す指示で守る（道具の使用を hook で止めない）／Orca の hook と並べて置く／設定を書き換える前に控えを取る／判定は例の入力で確かめてから入れる／オンの間はステータス行に `EN` と出す（Claude Code。Codex・OpenCode は §2.6・§2.7）。
v2 で controller が決めた点は §8 の一覧にある（オーナーが読んで確かめる）。

## 1. 現物

### 1.1 この PC（2026-10-18 に読んだ）

- `~/.claude/settings.json` の hook: PreToolUse にターン上限 hook（`"$HOME/.claude/hooks/subagent-turn-cap.sh"`）と Orca の hook。PreToolUse・UserPromptSubmit・PostToolUse・SessionStart など 13 の event に Orca の hook（matcher はどれも全体）（`C:/Users/<ユーザー>/.orca/agent-hooks/orca-agent-hook.exe claude`）
- ステータス行: `bash C:/Users/<ユーザー>/.claude/statusline-command.sh`（jq で cwd・model・context の残りを読み、2 つの空白で並べて出す。template の外の、この PC だけのファイル）
- `~/.codex/hooks.json`: Orca が SessionStart・UserPromptSubmit・PreToolUse・PermissionRequest・PostToolUse・SubagentStart・SubagentStop・Stop・Interrupt を登録（形 `{"hooks":{"<Event>":[{"hooks":[{"type":"command","command":"C:/Users/<ユーザー>/.orca/agent-hooks/codex-hook.cmd","timeout":10}]}]}}`）。ターン上限は無い
- `~/.config/opencode/plugin/`: ターン上限の plugin（template と同じバイト、observe-only）と superpowers の re-export。`~/.config/opencode/tui.json` に Orca の TUI plugin
- 版: codex-cli 0.163.0（scripts/README の版表は 0.154.0、v4.4.1 の spec の記録は 0.162.1）、OpenCode 1.18.32
- template の hook の原本は `.claude/hooks/subagent-turn-cap.sh` ほか。scripts/README「ターン上限 hook（マシンごとに1回）」が、ユーザースコープへの写し方と登録を書いている。テストは `scripts/test/hooks.test.mjs`（hook を子プロセスで回す）

### 1.2 Claude Code（https://code.claude.com/docs/en/hooks 、https://code.claude.com/docs/en/statusline 。claude-code-guide の要約。§2.9 と plan の dry-run で現物を確かめる）

1. UserPromptSubmit の入力（stdin の JSON）: `session_id`・`transcript_path`・`cwd`・`permission_mode`・`hook_event_name`・`prompt`。`prompt` は貼り付けを展開した全文で、`<pasted_content id="…">` の行で囲まれることがある
2. 止める: `{"decision":"block","reason":"…"}`（exit 0）。reason はユーザーに見え、Claude の文脈には入らない。`hookSpecificOutput.suppressOriginalPrompt: true` で、止めた知らせから元の文を外せる
3. 文脈を足す: `{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"…"}}`（exit 0）。ユーザーの画面には出ない。上限 10,000 字。PostToolUse も `additionalContext` を受ける
4. 複数の hook は並んで走る。順は決まっていない。複数の block の合わせ方は書かれていない
5. **UserPromptSubmit は、人が打ったプロンプトのほか、ほかのセッションからのメッセージ、バックグラウンドの子の報告、`/loop` の回、scheduled task、Claude が自分で始めるターンでも動く**。AskUserQuestion の答えでは動かない（だから §2.4 は PostToolUse）
6. status line の入力に `session_id` がある
7. Windows では hook の `command` は Git Bash（無ければ PowerShell）で走る
8. 未確認（§2.9 で見る）: PostToolUse が AskUserQuestion で動くかと、その `tool_response` の形／再開（`--resume`・`--continue`）と `/clear` で `session_id` が変わるか

### 1.3 Codex 0.163.0（2026-10-18 の調べ。出典: https://learn.chatgpt.com/docs/hooks 〔developers.openai.com/codex/hooks の移転先〕、設定リファレンス、github.com/openai/codex の main〔0.163.0 のタグではない〕、0.163.0 の codex.exe の文字列）

1. UserPromptSubmit がある（バイナリの文字列で確認）。入力: `session_id`・`transcript_path`・`cwd`・`hook_event_name`・`model`・`turn_id`・`prompt`・`permission_mode`。子のエージェントのときは `agent_id`・`agent_type` が付く（ソース）
2. 文脈を足す: `{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"…"}}`、またはただの文字列を stdout に（文書）。1 回の出力は既定で約 2,500 トークンまで
3. 止める: `{"decision":"block","reason":"…"}`（reason が空だと hook の失敗）か、exit 2 と stderr（文書・ソース）。止めたときユーザーにどう見えるかは未確認。`systemMessage` は警告の行として出る（文書）
4. `session_id` は全 event の入力にある。`codex resume` で同じかは未確認。SessionStart の `source` で startup・resume・clear・compact・fork を区別できる（ソース）
5. 選択肢の問いの道具 `request_user_input`（1〜3 問、選択肢が必須、自由記述の答えを受ける、親のスレッドだけ）。Default モードで使えるかは設定 `default_mode_request_user_input` による見込み。PostToolUse（matcher `request_user_input`）が動く見込みはソースの読みだけで、文書に無い。答えが `tool_response` に入るかは未確認。PostToolUse は `additionalContext` を受ける（文書）
6. 置き場: `~/.codex/hooks.json`・`~/.codex/config.toml` の `[hooks]`・repo の `.codex/` が合わさって動く（文書）。ユーザー全体に 1 回で全 repo に効く。管理外の hook は `/hooks` で信頼するまで動かず、信頼は hook のハッシュに結び付く（文書）。書き換えると信頼し直しが要る見込み
7. TUI の表示: `tui.status_line` は組み込みの項目だけ（外部のコマンドを出す項目は文書にもバイナリにも無い）。常に出し続ける `EN` は作れない見込み
8. Windows: hook は `COMSPEC`（cmd.exe）の `/C` で走り、cwd はセッションの cwd、`timeout` は秒（既定 600）。絶対パスで書く

### 1.4 OpenCode 1.18.32（2026-10-18 の調べ。出典: タグ v1.18.32 のソース〔anomalyco/opencode〕、この PC の `@opencode-ai/plugin` 1.18.18 の型、opencode.ai/docs、この repo の実測記録）

1. `chat.message(input: {sessionID, agent?, model?, messageID?}, output: {message, parts})`: ユーザーのメッセージを保存する前に呼ばれる。本文は `output.parts` の text の part。書き換えるとその内容がモデルに届く（ソース）。カスタムコマンドでも動く。自動の圧縮の後の続きでは動かない（ソースの読み）
2. 文脈を足す: `output.parts` に text の part を足す（`synthetic: true` が型にある）か、`experimental.chat.system.transform`（入力の `sessionID` は省略がある）。足した part が TUI に見えるかは未確認
3. メッセージをモデルに届けずに止める確かな方法は無い（hook の throw は挙動が未確認）。通知は `client.tui.showToast`（TUI のときだけ見える）
4. 子（task）のセッションは別の `sessionID` と `parentID` を持つ（この repo の実測。`client.session.get` の `data.parentID`）。`--continue` で同じ ID かは未確認
5. 選択肢の問いの道具 `question`（自由記述の答えを受ける。TUI で有効）。結果の文字列 `User has answered your questions: "<問い>"="<答え>". …` と `metadata.answers`。`tool.execute.after(input: {tool, sessionID, callID, args}, output: {title, output, metadata})` で書き換えられる見込み（ソースの読み。`question` で動くかは未確認）
6. 置き場: `~/.config/opencode/{plugin,plugins}/*.{ts,js}`（下のフォルダは読まない glob）が全プロジェクトで読まれ、プロジェクトの `.opencode/plugin/` とも合わせて読まれる（ソース・実測）。`node:fs`・`node:os`・`node:path` を import できる（実測）
7. 常に出し続ける表示は TUI plugin（`tui.json` に登録、`session_prompt_right` などの口）。API が移り変わっている途中で未確認
8. Windows: `os.tmpdir()` は `%TEMP%`（実測）

### 1.5 版の鎖の今の決まり（現物）

- APPLY_RELEASE:22「**1 セッション 1 版。** 2 版以上遅れていれば古い版から順に、版ごとに新しいセッションで当て」
- APPLY_RELEASE §0 の 2（:36-39）: 今の版は「当てた版」（DECISIONS の ADR）、無ければ drift の「実測の最近版」。**実測の最近版に `=` が付いていたら止める**。**今の版が `<前の版>` でなければ当てない**
- drift.mjs:179-181: PROCESS の本文を各タグと比べ、同点は新しいタグにして `tie` を立てる。:187 `r.mismatch = … r.written !== current`（frontmatter の `template_version` と今の版の食い違い）
- new-project.ps1:80-96: VERSION の版を、写す文書の frontmatter の `template_version` に刻む
- このままだと、プロジェクトに当てる物の無い v4.5 を出すと: drift で v4.4.1 と v4.5 が同点（`=`）で止まる／後で v4.6 を当てるとき v4.4.1 のプロジェクトは v4.5 を当てる記録だけのセッションが要る／v4.5 の template で作ったプロジェクトは書いた版 v4.5 と実測が食い違いうる

## 2. 設計 — 英語モード

### 2.1 共通の核（切り替えの書き方・判定・指示の文面は 1 か所）

3 つのハーネスの仕掛けは、同じ 1 つの核のモジュールを使う。核が持つもの: 切り替えの読み取り（§2.2）、英語の判定（下）、渡す指示の文面（§2.3・§2.4）。ハーネスごとの部分（入力の読み方・出力の形・表示）は薄い差し込み（§2.5〜§2.7）にする。判定と文面を 2 か所に書かない。

**英語の判定**（オンのときだけ。決まった規則で、モデルに判断させない）。次を上から順に当て、最初に当たったもので決める:

1. 状態のファイルが無い → 何もしない（オフ）
2. オーナーのメッセージでない → 何もしない: 本文に `<agent-message` か `<task-notification` を含む（子の報告・ほかのセッションからのメッセージ）／Codex で入力に `agent_id` がある／OpenCode で子のセッション（`parentID` がある）
3. `/` で始まる（スラッシュコマンド）→ 何もしない
4. 次を取り除いた残りを見る: `<pasted_content …>` から `</pasted_content …>` まで、``` で囲んだ塊、`` ` `` で囲んだ部分、URL、`/` か `\` を含む語（パス）
5. 残りに**ひらがな**が 1 字でもある → 何もしない（日本語の文）。カタカナ・漢字・全角の句読点は数えない（英文の中の固有名詞や、音声入力が付ける全角の句読点で外さないため）
6. 残りが 2,000 字を超える → 何もしない（区切りの無い貼り付けとみなす）
7. 残りの英単語（ラテン文字の語）が 4 語未満 → 何もしない（`ok`・`yes` などの短い返事）
8. ここまで来たら英語のメッセージ → §2.3 の指示を渡す

### 2.2 切り替えと状態

- メッセージの全体が切り替えの文のときだけ切り替える。読み方: 空白（半角・全角）と、終わりの句読点（`.`・`。`・`!`・`！`）を除き、大文字小文字を区別せずに、`英語モードon`・`英語モードoff`・`英語モードオン`・`英語モードオフ`・`englishmodeon`・`englishmodeoff` のどれかと一致する。文の中に出てきても切り替えない（「英語モード on にして」は切り替えず、§2.1 の判定に回る）
- on: 状態のファイル `<dir>/<harness>-<session id>` を作る。off: 消す（無ければ何もしない）。`<dir>` は `os.tmpdir()` の下の `english-mode`（テストのために環境変数 `ENGLISH_MODE_DIR` で替えられる）。`<harness>` は `claude`・`codex`・`opencode`
- 知らせの文: on は `英語モード: ON（このセッションだけ。英語のメッセージには、フィードバックと最適なプロンプトを出して許可を待つ）`、off は `英語モード: OFF`。出し方はハーネスごと（§2.5〜§2.7）
- 新しいセッションはいつもオフ。状態はセッションの ID ごとで、ほかのセッションに効かない。再開で ID が同じならオンのまま、新しい ID ならオフ（どちらでもよい。§2.9 で確かめて scripts/README に書く）
- 古い状態のファイルは消さなくてよい（中身は空、大きさは 0）。掃除は builder の判断

### 2.3 英語のメッセージへの返事（渡す指示）

隠した文脈として次の内容を渡す（文面は builder が整えてよいが、項目は変えない。1,500 字以内。Codex の上限〔§1.3 の 2〕に収める）:

- これはオーナーが学習のために英語で書いたメッセージである
- **このターンでは作業をしない**: 道具を使わず、ファイルを読まない・書かない
- 返事は次の順で、全体を短く:
  1. **フィードバック**: ① 直した英文（ビジネスの専門的な会話の言い方。意味は変えない） ② 文法の間違いと理由（日本語で一言） ③ 語彙の言い換え（より正確な語・専門の場で使う語） ④ 論文調ならこう（同じ内容を学術論文の書き方にした 1 文）。説明は日本語、例は英語
  2. **最適なプロンプト**: 指示として誤解の無い英文。2 通りに読める所は、推測で埋めずに日本語で聞く
  3. 最後に「この指示で進めてよいですか？」と聞く
- 次のオーナーのメッセージが、直前に出した最適なプロンプトへの承認（`ok`・`yes`・「はい」・「進めて」など）なら、最適なプロンプトのとおりに作業する。承認が 4 語以上の英文でこの指示がまた来たときは、短いフィードバックだけを付けて作業に進む（もう一度許可を求めない）
- 直しが来たら、それに同じことをする
- 文書・commit・ledger などの成果物の言語はいつもどおり（日本語）。PROCESS §11.5 の `Asked:` にオーナーの原文を残すときは、英語の原文と、承認された最適なプロンプトの両方を書く

### 2.4 選択肢の問いへの自由記述の答え

- 対象: エージェントが選択肢の問いの道具（Claude Code の AskUserQuestion、Codex の `request_user_input`、OpenCode の `question`）で聞き、オーナーが**自分で打った**答え。選択肢のラベルどおりの答えは対象外。Claude Code の答えに付けたメモ（notes）も、打った文として対象にする
- 道具が終わった後の hook で、打った答えだけをつないで §2.1 の 1〜7 を当て、英語なら指示を渡す
- 渡す指示: §2.3 と同じ項目で、「これは問いへの答えである。答えのフィードバックと、答えとして最適な英文を出し、その答えで進めてよいかを聞く。許可が出るまでその答えで進めない」
- 道具の結果の形（どこに打った答えが入るか）は §2.9 で見てから決める

### 2.5 Claude Code

- UserPromptSubmit: 切り替えは `decision: "block"`・`suppressOriginalPrompt: true`、reason に知らせの文。英語は `additionalContext`
- PostToolUse（matcher `AskUserQuestion`）: §2.4。`additionalContext`
- ステータス行: オンの間 `EN` を出す。`session_id` を読み、状態のファイルがあれば最後に `EN` の段を足す。この PC の `~/.claude/statusline-command.sh` に数行を足す（控えは §4）。template にはステータス行の原本が無いので、scripts/README には足す数行を載せる
- hook（Node の `os.tmpdir()`）とステータス行（Git Bash）が**同じフォルダ**を見ることを、この PC で確かめる（Windows では `%TEMP%`。Git Bash の `$TMPDIR`・`/tmp` が同じ所を指すとは決めつけない。違えば合わせる。合わせ方は builder の判断）

### 2.6 Codex

- UserPromptSubmit: 切り替えは `decision: "block"`、reason に知らせの文（Claude Code だけの欄は付けない。Codex は出力の形を厳しく読む〔「invalid user prompt submit JSON output」の文字列〕）。止めたときに知らせが見えなければ `systemMessage` も付ける（§2.9 で決める）。英語は `additionalContext`
- PostToolUse（matcher `request_user_input`）: §2.4。Default モードでこの道具が使えないときは、問いはふつうの文で来て、答えはふつうのメッセージとして UserPromptSubmit を通る（追加の作業は要らない）。**Codex の設定（`config.toml`）は変えない**
- 表示: 常に出し続ける `EN` は作らない（§1.3 の 7）。切り替えたときの知らせだけ。オンかどうかは、英語のメッセージにフィードバックが返ることで分かる
- 置き場: `~/.codex/hooks.json` の UserPromptSubmit と PostToolUse に、Orca のエントリを変えずに別のエントリとして足す（書き換える前に控え）。`command` は絶対パスの `node "…"`、`timeout` は 10。入れた後と、ファイルを差し替えた後に、オーナーが `/hooks` で信頼する

### 2.7 OpenCode

- `~/.config/opencode/plugin/` に置く plugin（サーバの側）1 つ。核のモジュールは plugin として読まれない所（下のフォルダなど。§1.4 の 6）に置く
- `chat.message`: 切り替えの文なら状態を作る・消し、`client.tui.showToast` で知らせを出す。**メッセージはモデルに届く**（止める確かな方法が無い。§1.4 の 3）ので、part の本文を短い指示（「`英語モード: ON` とだけ答える。道具を使わない」）に差し替える。モデルが 1 回だけ短く答える。英語なら part を 1 つ足して指示を渡す（足した part が TUI に見えて邪魔なら `experimental.chat.system.transform` に替える。§2.9 で決める）
- `tool.execute.after`（`input.tool === "question"`）: §2.4。結果の文字列に指示を足す
- 表示: 常に出し続ける `EN` は作らない（TUI plugin は API が移り変わっている途中。§1.4 の 7）。切り替えたときの通知だけ
- プロジェクトの `.opencode/plugin/` には置かない（両方から読まれ、二重に動く）

### 2.8 置き場・入れ方・別の PC

- 原本: template の `scripts/english-mode/`（核のモジュール、3 つの差し込み、OpenCode の plugin）。Node.js、依存なし（`node:fs`・`node:os`・`node:path` だけ）。どのハーネスも自動では読まない所に置き、template の repo でセッションを開いても二重に動かない
- コード repo には置かない（`scripts/harness-files.txt` に載せない）。new-project も写さない。各プロジェクトには何も足さない
- 写し先: Claude Code は `~/.claude/hooks/` の下、Codex は `~/.codex/hooks/` の下、OpenCode は `~/.config/opencode/plugin/`（核は plugin として読まれない所）。どのハーネスを入れるかは PC ごとに選べる（使わないハーネスには入れない）
- scripts/README に節「英語モード（マシンごとに1回・任意）」を足す（ターン上限 hook の節の後）。ハーネスごとの写し方・登録・ステータス行の数行・信頼（Codex）・確かめ方（§5.2）と、次の**貼るだけの文**を載せる:
  - 別の PC の各ハーネスに貼ると、その PC のエージェントが入れる文。中身: template を pull する／その節の手順で入れる／設定のファイルは hook の欄（Claude Code はステータス行の欄 `statusLine` も）だけを読んで足し、ほかの欄は読まない・画面に出さない／認証のファイルと Codex の `config.toml` は開かない／書き換える前に控えを取り、差分を見せて許可を取る／入れた後に発火を確かめて報告する／Codex は最後にオーナーが `/hooks` で信頼する
- 別の PC の Claude Code のステータス行: `statusLine` があれば、それが指すスクリプトに `EN` の数行を足す。無ければ、`EN` だけを出す小さなスクリプトを作って `statusLine` に登録する
- OS: 別の PC は Mac と読んだ（scripts/README:10 に Mac のパス）。仕掛けは Node で書き、OS に依らない形にする（パスは `os.homedir()`・`os.tmpdir()` から作る）。scripts/README には Windows と Mac の手順を並べ、Mac は「未観測。入れた後に発火を確かめる」と書く（ターン上限 hook の節の「Mac は未検証」と同じ扱い）。§2.9 の観測はこの PC（Windows）だけで行う
- この PC には、実装の後に controller が入れる（オーナーに差分を見せて許可を取ってから）

### 2.9 作る前に見ること（実機の観測）

調べ（§1.2〜§1.4）で未確認の点は、差し込みの形を決める前にこの PC で見る。見るための仕掛けは、入力の JSON を一時ファイルに書くだけで、何も止めず何も足さない（環境変数と認証の値は書かない。終わったら消す）。オーナーが各ハーネスで数分ずつ操作する（ふつうのメッセージ・切り替えの文・選択肢の問いへの自由記述の答え・再開）。見る点:

| ハーネス | 見る点 |
|---|---|
| Claude Code | PostToolUse が AskUserQuestion で動くか、`tool_response` のどこに打った答えとメモが入るか／再開と `/clear` で `session_id` が変わるか／hook とステータス行の一時フォルダが同じか |
| Codex | ユーザーの `hooks.json` に足した hook が、信頼の後にどの repo でも動くか／止めたときに reason が見えるか／`codex resume` で `session_id` が同じか／`request_user_input` が Default モードで使えるか、PostToolUse が動くか、答えの形／ユーザー以外のターンで UserPromptSubmit が動くか |
| OpenCode | 足した part が TUI に見えるか／part を差し替えた切り替えで、モデルが短く 1 回答えるか／`question` で `tool.execute.after` が動き、書き換えが効くか／`--continue` で `sessionID` が同じか |

見た結果は本書の付録（§9）に書き、差し込みはそれに合わせる。決め方（controller の判断）:
- あるハーネスで、切り替えか英語のメッセージへの指示が作れなければ、止めてオーナーに聞く
- 自由記述の答え・知らせの出し方だけが作れなければ、そのハーネスの制限として scripts/README に書き、v4.5 はそれで出す
- この 2 つの範囲で差し込みを合わせるときは、本書の承認を取り直さない（§9 に書く）。範囲の外なら止めて聞く

**進め方（plan の分け方）**: 観測は人の手が要るので SDD の plan に入れない（PROCESS.md:113「M+H … SDD で回す plan には入れず、別の plan にして executing-plans で回す」）。次の順にする:
1. 観測の plan（executing-plans。controller が観測の仕掛けを入れ、オーナーが操作し、§9 に書き、仕掛けを外す）。仕掛けを入れる前に、設定のファイルの控えを取り、差分をオーナーに見せて許可を取る
2. 実装の plan（SDD）: §3 の版の規則と、英語モードの核・差し込み・テスト・scripts/README。§9 の結果を見てから書き、いつもどおりオーナーの承認と dry-run を経る
3. 入れて確かめる plan（executing-plans。この PC の 3 つのハーネスに入れ、§5.2 をオーナーと回す）。その後に復元訓練と版のコミット

### 2.10 PROCESS との関係

- 英語モードの「許可を待つ」は、オーナーのメッセージを受けたときの確認で、PROCESS §11 の止まり（S1〜S6・gate）でも `Run` 行の止まりでもない。`plans/_RUNS.md` に行を書かない
- SDD の実行中にオーナーが英語で答えたとき（問いの止まりへの答えなど）も §2.3・§2.4 のとおりにする。答えが承認されるまで、その答えで進めない
- PROCESS・pointer（入口）・DECISIONS は変えない

## 3. 設計 — 当て札なしの版の規則

### 3.1 定義（1 か所）

- **当て札なしの版**: CHANGELOG のその版の節の `### 既存プロジェクトへの当て札` の下が、決まった 1 行 `当て札なし（プロジェクトに届くファイルが 1 つ前の版と同じ。1 つ前の版と同じ版として扱う）` だけの版。判定はこの 1 行だけで行い、ほかの書き方から推し量らない
- この 1 行を書いてよいのは、**プロジェクトに届くファイル**が 1 つ前の版と同じときだけ。プロジェクトに届くファイル = `new-project.ps1` が vault とコード repo に写すファイル（frontmatter の `template_version` の行は除いて比べる）・`scripts/pointer.template.md`・`scripts/harness-files.txt` とそこに載るファイル。テストで守る（§3.5）
- 1 つ前の版 = 版のタグを版の順に並べて 1 つ前（`pre-` のタグは除く）
- **同じ版の組**: 当て札なしの版は、1 つ前の版と同じ組に入る（続けば同じ組が伸びる）。組の代表は組の中でいちばん古い版。v4.5 の組は {v4.4.1, v4.5}、代表は v4.4.1
- 版の番号の桁（x か y か）では決めない。v4.4.1 は y の版だが当て札がある

### 3.2 drift

- 組は template の HEAD の CHANGELOG から作る（drift は今も HEAD の当て札を読む）
- 同じ組の中の同点は同点としない（`=` を付けない）。実測の最近版には組の代表を出し、組の新しい版を添える（書き方は builder。`=` の字は使わない）
- 組の違う版どうしの同点は今のまま `=`（APPLY_RELEASE §0 の 2 で止まる）
- 食い違いは、書いた版と今の版をそれぞれ組の代表に直してから比べる（v4.5 で作ったプロジェクトは v4.4.1 と同じ組なので ⚠ にならない）。当てた版（ADR）も組で読む

### 3.3 APPLY_RELEASE

- :22 の「1 セッション 1 版」に足す: 当て札なしの版は当てない（そのためのセッションを持たない）。古い版から順に当てるとき、当て札なしの版は飛ばす
- §0 の 2「今の版が `<前の版>` でなければ当てない」を組で比べる: 今の版が `<前の版>` と同じ組なら当てる（例: v4.4.1 のプロジェクトに v4.6 を当てるとき、`<前の版>` は v4.5、v4.4.1 と同じ組なので当てる）
- 三方向マージの base は `<前の版>` のまま（組の中はプロジェクトに届くファイルが同じなので、どれを使っても同じ）
- 当てた ADR に、飛ばした当て札なしの版を 1 行書く（例「v4.5 は当て札なしのため飛ばした」）
- APPLY_RELEASE と drift は template の側で読まれ、プロジェクトに写らない（v4.5 自体が当て札なしでいられる）。写っていないことを builder が確かめる

### 3.4 CHANGELOG の v4.5

- `## v4.5 — <日付>` の節に、英語モード（§2）と版の規則（§3）を書く
- `### 既存プロジェクトへの当て札` の下は §3.1 の決まった 1 行だけ
- `### PC ごとの作業` に英語モード（任意。scripts/README の節を指す）

### 3.5 守るテスト

- CHANGELOG の当て札なしの版ごとに、1 つ前の版とのプロジェクトに届くファイルの差が 0（`template_version` の行を除く）。差があれば赤（当てる物があるのに当て札なしと書いた）
- drift: 同じ組の同点に `=` が付かない／組の違う同点には `=` が付く／書いた版 v4.5・実測 v4.4.1 の組で ⚠ にならない／組の外の食い違いは今のまま ⚠
- APPLY_RELEASE の語（:22 の飛ばす規則、§0 の 2 の組で比べる規則、ADR の 1 行）を apply.test で守る
- 今の drift.test（:104 の版ごとの当て札の行、:126 の確かめる行の決まり）は当て札なしの版を数えない

## 4. 版と戻り点

- 版は v4.5（オーナーの選択）。当て札なしの版（§3.1）として出す
- 戻り点: タグ `pre-v4.5` = b02f24b（v4.4.1 と、その後の docs の commit 4 本。2026-10-18 に付けた。push は未。push はオーナーに聞く）。PC の設定の控え `C:\Dev\scratch\backup-20261018\`（`claude-settings.json.pre-v4.5`・`statusline-command.sh.pre-v4.5`。sha256 は元と一致を確かめた）。入れる前に `~/.codex/hooks.json` の控え（`codex-hooks.json.pre-v4.5`）を足し、`~/.config/opencode/plugin/` のファイルの一覧を残す
- 版タグの前に復元訓練（別の clone で `pre-v4.5` に戻して全検査）

## 5. 確かめ方

### 5.1 テスト（scripts/test/english-mode.test.mjs ほか。仕掛けを子プロセスで回すか、OpenCode の plugin を Node で import して偽の `client` で呼ぶ。`ENGLISH_MODE_DIR` に一時フォルダを渡す）

- 核の切り替え: §2.2 の 6 つの書き方と、空白・全角の空白・終わりの句読点・大文字で切り替わる。文の中の「英語モード on」・「英語モード on にして」では切り替えない
- 核の判定: オフのときは英語の長いメッセージでも何もしない。オンのとき、4 語以上の英文 → 指示（§2.3 の項目の語を含む）。ひらがなを 1 字でも含む文、3 語以下の英文、`/` で始まる文、`<agent-message` か `<task-notification` を含む文、`<pasted_content>` の中だけが英語の文、``` の中だけが英語の文、2,000 字を超える英文 → 何もしない。カタカナ・漢字の固有名詞と全角の句読点を含む英文 → 指示
- 指示の文面が 1,500 字以内
- セッションごと: A でオンにしても B の英文には何もしない。ハーネスが違えば同じ ID でも別
- 壊れた入力（JSON でない・本文が無い）→ 何も出さず exit 0（ユーザーのメッセージを止めない）。OpenCode の plugin は例外を投げない
- Claude Code: block・`suppressOriginalPrompt`・`additionalContext` の形。AskUserQuestion の打った答えとメモだけが対象（§2.9 で見た形の例で）
- Codex: Claude Code だけの欄が出ない。`agent_id` があれば何もしない。`request_user_input` の打った答えだけが対象（§2.9 で見た形の例で）
- OpenCode: 切り替えで part が差し替わり toast が呼ばれる。英文で part が足される。子のセッションでは何もしない。`question` の打った答えだけが対象
- scripts/README の節の語（節の見出し・3 つのハーネス・`英語モード on`・貼るだけの文・Codex の `/hooks`）を readme.test で守る
- 版の規則は §3.5

### 5.2 この PC での確かめ（オーナーと controller。ハーネスごと）

1. 新しいセッションで `英語モード on` → 知らせが出る（Claude Code はステータス行に `EN`）
2. 英語で 1 文の指示 → フィードバックと最適なプロンプトが出て、作業をせずに許可を聞く
3. `ok` → 最適なプロンプトのとおりに作業する
4. 日本語の指示 → いつもどおり（フィードバックが無い）
5. 選択肢の問いに英語で自由記述の答え → 答えのフィードバックが出て、許可を聞く。選択肢を選んだ答えにはフィードバックが無い
6. `英語モード off` → 知らせが出る（Claude Code は `EN` が消える）
7. 別のセッションでは、1〜6 の間ずっとオフのまま

## 6. 非目標・反目標

- 非目標: 音声入力と手入力を見分けること（見分けられない）／子のエージェントへのフィードバック／道具の使用を hook で止めて許可を強制すること（対話で決めた）／セッションをまたいでモードを持ち越すこと／Codex・OpenCode で常に出し続ける `EN`／Codex の `config.toml` の変更／各プロジェクトの repo・PROCESS・入口・プロジェクトに届くファイルの変更
- 反目標（動いても失敗とみなす）: 直した英文がオーナーの言っていない意味になり、それで作業が進む／成果物が英語に混ざる／日本語の普段の作業にフィードバックが出る／子の報告やほかのセッションのメッセージで許可待ちになり、SDD が止まる／ほかの hook（Orca・ターン上限）の登録を壊す／当て札のある版を当て札なしとして飛ばす

## 7. 危険

1. 許可を待つのはモデルが指示に従うことに頼る（§2.3）。最初の数回で、許可の前に道具を使わないかを見る。使ったら、道具の使用を止める作り方に替えるかをオーナーに聞く
2. 区切りの無い英語の貼り付け（2,000 字以下）はフィードバックの対象になる。オーナーには見えるので、そのときは無視してよい
3. `/loop`・scheduled task・Claude が自分で始めるターンを英語のプロンプトで回すとき、モードがオンだと許可待ちになる。それらを使うセッションではモードをオフにする（scripts/README に書く）
4. Codex は、差し替えた後に信頼し直さないと hook が黙って飛ばされる（赤にならない）。切り替えの知らせが出ないことで気づく。scripts/README の入れ方の最後に `/hooks` を書き、貼るだけの文にも入れる
5. OpenCode の切り替えはモデルに届き、1 回分の短い返事がかかる
6. Codex・OpenCode の版が上がると、hook と plugin の形が変わりうる。scripts/README の「ベンダー更新への追従」に英語モードを 1 行足し、版を上げたら §5.2 を回す
7. 版の規則: 当て札のある版を当て札なしと書くと、各プロジェクトがその版を飛ばして当てる物が抜ける（沈黙）。§3.5 の差 0 のテストで赤にする

## 8. builder に任せる所と、controller の判断の一覧

builder に任せる所:
- 核と差し込みのファイルの分け方、正規表現の書き方（§2.1・§2.2 の規則を満たせばよい）
- 指示の文面（§2.3・§2.4 の項目は変えない）
- §2.9 の観測の仕掛けの作り方と、見た結果に合わせた差し込み
- テストのファイルの組み方、scripts/README の節と貼るだけの文の文面
- ステータス行の数行と、一時フォルダの合わせ方
- drift の表の書き方（§3.2 の決まりを満たせばよい）、プロジェクトに届くファイルの一覧の作り方（`new-project.ps1` から読むなど）

controller の判断（v2。オーナーが読んで違えば覆す）:
1. 版の規則は、版の番号の桁ではなく当て札の有無で決め、当て札なしの版は 1 つ前の版と同じ組として扱う（§3）
2. 日本語の判定は、ひらがなが 1 字でもあるか。カタカナ・漢字・全角の句読点は数えない（§2.1 の 5）
3. 切り替えの文に幅を持たせる（空白・終わりの句読点・オン/オフ・English mode on/off。§2.2）
4. 再開でセッションの ID が同じならオンのまま、新しければオフ。どちらでもよい（§2.2）
5. 自由記述は、打った答えとメモだけを対象にし、選んだ答えは対象にしない（§2.4）
6. Codex・OpenCode では常に出し続ける `EN` を作らず、切り替えたときの知らせだけにする（§2.6・§2.7）
7. OpenCode の切り替えはモデルに届き、1 回だけ短く答える（§2.7）
8. Codex の `config.toml` は変えない（§2.6）
9. 作る前に実機で見る。切り替えか英語のメッセージがあるハーネスで作れなければ止めて聞き、自由記述と知らせだけなら制限として出す（§2.9）
10. 原本は `scripts/english-mode/` の 1 か所。状態のフォルダと環境変数はハーネスに共通の名前（§2.2・§2.8）
11. 観測・実装・入れて確かめるを 3 つの plan に分ける。観測の結果が §2.9 の決め方の範囲なら、本書の承認を取り直さない（§2.9）
12. 別の PC は Mac と読み、Windows と Mac の手順を並べる。Mac は未観測と書く（§2.8）
13. 貼るだけの文は、Claude Code のステータス行の欄も読んでよい。ステータス行が無い PC には `EN` だけのものを作る（§2.8）

## 9. 付録 — 実機の観測の記録（§2.9。観測の plan が書く）

観測: 2026-10-18（仕掛けを入れた日。Claude Code はオーナーの操作、Codex は `codex exec` を 6 回）と 2026-10-25（controller が 1 件）。2026-10-25 にオーナーの判断（「記録を書いてから外す」）で観測を閉じ、記録から書いた。
記録は `C:/Dev/scratch/english-mode-probe/logs/`（10-18〜10-25。Claude Code 576 行・60 セッション、Codex 16 行、OpenCode 0 行）。ほかのセッションの文は写していない。

| ハーネス | 点 | 見たこと | 証拠 |
|---|---|---|---|
| Claude Code | ユーザーの settings.json に足した hook が動くか | 動く。UserPromptSubmit の入力の欄は session_id・transcript_path・cwd・scratchpad_dir・prompt_id・permission_mode・prompt・session_title | claude.jsonl（UserPromptSubmit 449・SessionStart 96・PostToolUse 31） |
| Claude Code | PostToolUse が AskUserQuestion で動くか、打った答えとメモが `tool_response` のどこに入るか | 動く。答えは `tool_response.answers["<問いの文>"]` の文字列。「その他」に打った自由記述もそのまま同じ欄に入る（試験で 2 つ目の問いに英文を打った）。メモは `annotations`（試験では空）。複数選択はカンマでつないだ 1 つの文字列 | claude.jsonl 10-18 10:42:42Z の PostToolUse（試験のセッション）、2026-10-25 の controller のセッションの複数選択 |
| Claude Code | PostToolUse の additionalContext がモデルに届くか | 届く。AskUserQuestion の後に足した文（MANGO）を、controller が次の返事の前に読めた | 2026-10-25 の controller のセッション |
| Claude Code | UserPromptSubmit の additionalContext（`probe add`）と、止めたとき（`probe block`）の表示 | 未確認。試験の入力は記録にあるが、試験のセッションの transcript は消えており、オーナーの画面の報告も記録に残っていない | claude.jsonl 10-18 10:40:17Z・10:40:44Z |
| Claude Code | 再開と `/clear` で session_id が変わるか | `/clear` は新しい ID（SessionStart の source=clear）。`--continue`・再開は同じ ID（source=resume）。compact も同じ ID（source=compact） | 10-18 10:43:16Z の clear で 2bb0fda2 → 333c09dd、10:43:53Z の resume で 333c09dd のまま |
| Claude Code | hook とステータス行の一時フォルダが同じか | 未観測（仕掛けはステータス行を見ていない） | — |
| Codex | ユーザーの hooks.json に足した hook が、信頼の後に動くか | 動く（`codex exec` の 6 回すべてで SessionStart・UserPromptSubmit）。UserPromptSubmit の入力の欄は session_id・turn_id・transcript_path・cwd・model・permission_mode・prompt | codex.jsonl 10-18 11:05〜11:08Z |
| Codex | UserPromptSubmit の additionalContext がモデルに届くか | 届く（`probe add` の返事の終わりが PINEAPPLE） | codex-exec/run3.jsonl |
| Codex | 止めたときに reason が見えるか | 止めるとモデルは答えない（`probe block`・`probe block2` の出力にメッセージが無い）。reason・systemMessage が対話の画面に出るかは exec では見えず、未確認 | codex-exec/run1・run2 |
| Codex | `codex resume` で session_id が同じか | 同じ（source=resume で 01a14eb1 のまま） | codex.jsonl 10-18 11:08:03Z |
| Codex | `request_user_input` が使えるか、PostToolUse で答えが見えるか | 未観測（PostToolUse の記録が 0 件。対話の画面での試験は行われていない） | codex.jsonl |
| Codex | `spawn_agent` の子のターンで UserPromptSubmit が動くか | 動かない（子は hi と答えたが、`agent_id` の付いた記録が無い） | codex-exec/run4.jsonl・codex.jsonl |
| Codex | ほかのフォルダでも動くか | 未確認（記録に cwd を残していない。10-25 の新しいセッションでも動いたが、フォルダは分からない） | codex.jsonl |
| OpenCode | すべての点 | 未観測。plugin は 10-18 16:20 に入ったが、10-25 まで記録が 1 行も無い（OpenCode を使っていないか、plugin が読まれていない） | `logs/opencode.jsonl` も `errors.log` も無い |

§2.9 の決め方の当て方（controller、2026-10-25）:
- Claude Code: 切り替え（UserPromptSubmit で英語を見分けて文を足す）と、AskUserQuestion の自由記述への指示（PostToolUse で答えを読み、足した文を届ける）は作れる。止めたときの表示と UserPromptSubmit の足した文は、実装の後の「入れて確かめる plan」で見る
- Codex: 切り替えと英語のメッセージへの指示は作れる（足した文が届く）。`request_user_input` の自由記述と止めたときの表示は未観測なので、「入れて確かめる plan」で見て、作れなければ制限として scripts/README に書く（§2.9 の 2 つ目の決め方）。子のターンには英語モードが効かない（観測どおり。子はオーナーの文を受けないので、それでよい）
- OpenCode: 未観測で、§2.9 の 1 つ目の決め方（切り替えと指示が作れるか）をまだ当てられない。英語モードと v4.5 の既知の課題を 1 つの版にまとめる統合の spec（オーナーの指示 2026-10-25）で扱う
- Codex が `/hooks` の信頼で `config.toml` に書いた記録は、読まず触らない（外した hook の記録が残るだけで、害は無い）

仕掛けを外した（2026-10-25、観測の plan の Task 5）: `install.mjs remove` で Claude Code 3・Codex 3・OpenCode の plugin を外した。`~/.claude/settings.json`・`~/.codex/hooks.json` の sha256 は控え（`C:/Dev/scratch/backup-20261018/*.pre-observe`）と一致し、`~/.config/opencode/plugin/` の一覧と sha256 も控えの txt と一致した。
記録（`logs/`）は入力の原文と道具の結果を含むので消す対象だが、ファイルを完全に消すのはオーナーが行う（AI は行わない）。観測の仕掛けのファイル（probe.mjs・install.mjs など）は実装の参考に残す（repo には入れない）。


### v4.6 の観測（2026-10-31〜）

V0〜V3 は 2026-10-31〜11-01、OpenCode の TUI は 11-02 のオーナーの報告、Codex・Claude Code の headless は 11-02 の新規セッションで観測した。V0 の版は Claude Code 2.1.316・codex-cli 0.163.0・OpenCode CLI 1.18.32・node v24.15.0。今回の Codex headless の現物は **0.166.0**（V0 から更新済み）で、0.163.0 を再試験した記録とはしない。OpenCode のオーナーの TUI は **1.19.5**（V0 の CLI 1.18.32 とは別の実行ファイル）。R3 時点の CLI も **1.19.5** に更新されていた。
証拠の JSONL・試験用紙の写しは C:/Users/<ユーザー>/AppData/Local/Temp/v46-headless-20261102/。手順とオーナーの原文の報告は docs/superpowers/plans/2026-10-31-v4.6-integration.ledger.md（R5 で保存）に残す。自分のセッションの英語モードは切り替えていない。

| ハーネス | 点 | 確かめた方法（TUI・headless） | 見たこと | 証拠 |
|---|---|---|---|---|
| Codex 0.166.0 | 1・6 切り替え | headless | on で codex-01a19bcf-b012-7820-a016-0e331a584da7 ができ、off で消えた。モデルの返答なし。JSON event は thread.started・turn.started・turn.completed だけで、reason・systemMessage はどちらも出ない。画面の二重表示を確認できないので Ruling 5 の出力は変えない | codex-1-on.jsonl・codex-6-off.jsonl、各手順直後の状態の有無（ledger） |
| Codex 0.166.0 | 2 英文 | headless | 4 項目のフィードバック・最適なプロンプト・「この指示で進めてよいですか？」。道具 event 0 | codex-2-english.jsonl |
| Codex 0.166.0 | 3 承認 | headless | ok の後、読み取りの一覧コマンドを 1 回実行 | codex-3-ok.jsonl（command_execution 1） |
| Codex 0.166.0 | 4・7 日本語・別セッション | headless | 日本語にはフィードバックなし。別の新規セッション 01a19bd1-62a0-71f2-9178-c333d4c6981e は状態なしで、指定の英文だけを返した。その時点で元のセッションはオン | codex-4-japanese.jsonl・codex-7-separate.jsonl、summary.json |
| Codex | 5・画面 | headless | request_user_input の自由記述・選んだだけの答え、画面の知らせは未観測（headless では見られない） | この試験では対話の UI を開いていない |
| Claude Code 2.1.316 | 1・6 切り替え | headless | on で claude-1bd97bbf-f919-4699-8b7f-0dc9cde3ea4e ができ、off で消えた。hook_response の reason と result の UserPromptSubmit operation blocked by hook に知らせが出た。モデルの返答なし | claude-1-on.jsonl・claude-6-off.jsonl、summary.json |
| Claude Code 2.1.316 | 2 英文 | headless | 4 項目のフィードバック・最適なプロンプト・許可の問い。道具 event 0 | claude-2-english.jsonl（tool_use 0） |
| Claude Code 2.1.316 | 3 承認 | headless | ok の後、Bash の ls -1A を 1 回実行（読み取りのみ） | claude-3-ok.jsonl |
| Claude Code 2.1.316 | 4・7 日本語・別セッション | headless | 日本語にはフィードバックなし。別の新規セッション c669e6d6-6822-4ae7-86fc-baa0c22e66a8 は状態なしで、指定の英文だけを返した。その時点で元のセッションはオン | claude-4-japanese.jsonl・claude-7-separate.jsonl、summary.json |
| Claude Code 2.1.316 | B 英語モードと用紙 | headless | on では、例と字下げした続きの 2 行を核が返し、まとまりの後に読み 1 行・チャットに 4 項目の直しが付いた。off では核を呼ばず、読み・英語の直しなし。on の brief は CLI の道具の許可で一度保留になり、未完了の部分だけを継続した。説明は英語で返った（仕様の日本語には未達）。箇条書き記号のない「こうではない:」の読み落としを発見し、V6 で回帰テストを先に足して欄の認識を直し、scoped レビュー I-1 で読みの下の欄形の行が「直し」のままになる分類も守った | claude-B-on.jsonl・claude-B-continue.jsonl・claude-B-off.jsonl、brief-on-after-completed.md・brief-off-after.md、brief-regression-red.tap |
| Claude Code | 5・画面・Chat about this・メモだけ | headless | AskUserQuestion の自由記述・選んだだけの答え、画面の知らせ、EN の見え方、Chat about this・メモだけの答えは未観測（headless では見られない）。EN のスクリプトは V3 で off → Dev M、on → Dev M EN を確認済み | V3 の ledger。対話の UI は今回開いていない |
| OpenCode TUI 1.19.5 | 1・6 切り替え | TUI（オーナーの報告） | 元の発言は toggleReply に置き換わり、モデルは ON／OFF を 1 回だけ短く返した。状態 opencode-ses_e64bda7e7ffeKrsLj8iLji0o38 は on ででき off で消えた。toast あり | ledger R2 V5 OpenCode 1・2〜4・6・残り（11-02） |
| OpenCode TUI 1.19.5 | 2〜4 英文・承認・日本語 | TUI（オーナーの報告） | 英文はフィードバック・最適なプロンプト・許可の問いで止まり、ok で Read .。日本語にはフィードバックなし。足した part は画面に見えない | ledger のオーナーの貼り付け（14:56〜14:58） |
| OpenCode TUI 1.19.5 | 5・7・再開 | TUI（オーナーの報告） | 自由記述にはフィードバック、選んだだけの答えにはなし。別セッションはオフ、--continue は同じセッションでオンのまま。残りは「全てOKです」との報告（画面の文は保存していない） | ledger R2 V5 OpenCode 残り |

| 3 ハーネス | R3 再インストール後 | headless | 別 clone の pre-v4.6 は 79/79・fail 0。remove 後は Claude Code・Codex の設定が控えと deepEqual、add 後は 3 つとも installed。新しい on の状態は Codex 01a19cf8-d849-7bd2-a746-d2c35547c965、Claude Code 634430ce-4f4e-4ea3-8d74-fcd63d7b52a9、OpenCode opencode-ses_e62f4228dffePkVjzwCum1jx5v。Codex の信頼は維持。OpenCode CLI 1.19.5 は Windows の空白入り引数の引用符が本文に残り、空白なしの既定表記「英語モードon」で正しく動いた | r3-pre-tests.out・r3-removed-deepEqual.summary.json・r3-codex-on.out・r3-claude-on.out・r3-opencode-on-no-space.out |
| Claude Code 2.1.316 | V6 の未処理の用紙の欄 | headless（R3） | 写し直した核で非箇条書きの「こうではない:」も抽出され、未処理のまとまりに読みが付いて総数 1 → 2。すでに読みのある例と字下げのまとまりには重ねて付かない。off 側は読み 0 のまま | r3-claude-B-finish.out・brief-on-after-r3.md |

同じ英文の打ち直しと、英語で道具を頼むと ok を 1 往復挟む点は、オーナーの Ruling A（2026-11-02）で v4.6 では直さない。案は、直前と同じ英文なら長い指示の代わりに短い 1 行だけを渡すこと。未観測は失敗に数えない。OpenCode 2.x・V2 の plugin の形は対象外。
