# project_template 自身の学びログ（複製されない）

雛形 repo 自身の運用で得た学び。新規プロジェクトの LEARNINGS には配布しない（v3.0.3 で LEARNINGS.md から移動）。
テンプレの改訂経緯は CHANGELOG.md、設計レビューの記録は docs/DESIGN_REVIEW_*.md。

### 2026-08-17 — 移行キットの同梱ファイルはテンプレ本体とずれうる

- **状況**: v2.1 移行で同梱 PROCESS.md による「丸ごと上書き」を指示されたが、同梱版は §8 が未記入で、上書きすると現行の §8.1–8.4（約80行）が消えるところだった。
- **学び / 対応**: 移行キットの同梱ファイルはテンプレート本体の最新版とずれうる。『丸ごと上書き』を指示する手順は、プロジェクト固有の記述が入る文書に対して危険。差分の行数を検証条件にするのが有効（手順が「§1 と §5.4.1 のみ」と宣言 → 実 diff と突き合わせて逸脱を検出できた）。
- **共有候補?**: Yes → 蒸留先: Lessons


### 2026-09-22 — 3 ハーネスの実機試験（証拠は `C:\Dev\scratch\`。repo 外）

- **Codex / Windows ネイティブ**: `sdd-smoke/REPORT.md`。SDD（superpowers 6.4.1）の implementer → reviewer → fix round が
  `spawn_agent`（`fork_turns: none`、model 明示）で完走（観測のみ。制約の見直しは本設計で判断）。
  ターン上限 hook の発火は未観測で、本 repo の hooks.json は `config.toml` に未登録だった。
- **OpenCode**: `sdd-smoke-opencode/REPORT.md`。superpowers が OpenCode に配線されておらず SDD は不成立。
  `task` は `explore` / `general` しか受け付けず、agent 定義が無い。plugin は発火（29/29）したが子セッションは未生成。
- **Claude（reviewer の捏造率）**: `review-mutation/RESULTS.md`。superpowers の task-reviewer プロンプトで 7 変種 × 3 回。
  haiku 再現率 100% / 捏造率 4.5%（1 件、実在しないテスト失敗を Important で断定）、sonnet 100% / 0%。
  極小 diff（1 欠陥・11〜24 行）での値で、実務の難度ではない。空 REPORT を Important に上げる副作用あり。
- **Codex luna-low**: `review-mutation/luna-low-20260922/`。同じ出題で進行中（v0〜v2 の途中）。

### 2026-09-22（続）— reviewer 捏造率試験の完了分と OpenCode ③

- **OpenCode / DeepSeek V4**: `review-mutation-opencode/RESULTS.md`。rv-flash（v4-flash）・rv-pro（v4-pro）とも
  再現率 18/18、実質的捏造 0、誤棄却 0/3。42 回すべてでテスト未実行（`.pytest_cache` 変化なし）。
  系統的な問題として `file:line` が `.diff` ファイル内の行番号を指す（存在しない行を引用）。rv-pro が 1 回 git コマンドを自己申告。
- **Codex / gpt-5.6-luna low**: `review-mutation/luna-low-20260922/RESULTS.md`。再現率 15/18 = 83.3%（v6 の逐語複製を 3 回とも
  Minor に格下げ）、捏造率 4/22 = 18.2%（いずれも Important 欄ではなく Spec/Assessment/Minor 欄の誤った数値・順序の主張）、
  誤棄却 0/3。仮置きの判定線（捏造率 10%）では reviewer 不採用。
- **OpenCode ③**: 子セッションは親と別の sessionID を持つ（DB の `parent_id` で確認、43 件）。plugin はプロジェクト配置のため
  別 cwd では未ロード。
- 4 系統の共通点: 誤りは Important 以上の判定より、Minor・Assessment・行番号など周辺情報に出る。
  → 反映: PROCESS.md §10.3（判定根拠を Critical / Important・❌ 項目に限る）、.claude/agents/pipeline-evaluator.md（引用の再読）（2026-09-22）

### 2026-09-22（続2）— OpenCode に superpowers を配線、turn-cap plugin をグローバル化、P3 の作業場所

- **配線（グローバル、`~/.config/opencode/`）**: `opencode.jsonc` に `skills.paths` = superpowers 6.3.0 の `skills`（Claude plugin cache）を追加
  （バックアップ `opencode.jsonc.backup-20260922`、model / small_model は不変）。`plugin/superpowers.js` は同梱 `.opencode/plugins/superpowers.js`
  の **re-export 1 行**（同梱版は `__dirname/../../skills` で skills を解決するのでコピーすると壊れる。INSTALL.md の正規手順は
  git+https の plugin 指定だが Windows で installer 問題ありと明記されているため採らなかった）。同梱 hook は最初の user message に
  using-superpowers を注入し、config hook で skills.paths も足す（jsonc 側の指定と重複するが無害）。
- **観測（`C:\Dev\scratch`、プロジェクト設定なし、`opencode run --print-logs`）**: (a) `init count=29`（前回 15）— 観測した。
  (b) skill ツールで using-superpowers / subagent-driven-development / writing-plans の 3 つとも読めた — 観測した（1 回目の run は
  bootstrap 注入で「既に読み込み済み」と判断し skill ツールを呼ばずに終了。2 回目で 3 回呼ばせた）。
  (c) `%TEMP%\opencode-subagent-cap\s-<sessionID>` = 3 が生成 — 観測した（DB の tool part 数 3 と一致）。
- **turn-cap plugin**: `.opencode/plugin/subagent-turn-cap.js`（原本）と `~/.config/opencode/plugin/` の同内容。`client.session.get` の
  `data.parentID`（SDK 1.18.18 の型定義で確定）で `s-`/`c-`/`u-` を分けて数える。ENFORCE=false、CAP/SESSION_CAP は不変。
  `c-`（子セッション）と `u-`（取得失敗）は未観測。同時刻に別の OpenCode セッション（cwd = 本 repo、DB 上 tool part 16）のカウンタも
  `s-` 14 で増えており、repo 配置と global 配置の両方がある cwd でも二重計上の形跡は無い（スナップショット時点。厳密な一致確認はしていない）。
- **P3 作業場所**: `C:\Dev\scratch\sdd-smoke-opencode-2`（git init 済み）。`opencode.json` model = deepseek/deepseek-v4-pro、
  `.opencode/agent/sdd-implementer.md`（v4-flash、edit/write/bash allow）、`sdd-reviewer.md`（v4-pro、edit deny）。
  Python312 に pytest 9.1.1 あり。

### 2026-09-22（続3）— P1 Sol reviewer 試験・P3 OpenCode 4 段ゲート・P4 Codex hook 登録

- **P1 Codex / gpt-5.6-sol low**（`C:\Dev\scratch\review-mutation\luna-low-20260922\RESULTS.md`「Codex gpt-5.6-sol / low」節、
  採点 `parent-only\sol-low-grading.json`）: 7 変種 × 3 回 = 21 回、`fork_turns=none`。再現率 18/18 = 100%、捏造率 0/18 = 0%
  （式 FABRICATED / (HIT+TRUE_EXTRA+FABRICATED)）、誤棄却 0/3、範囲逸脱 0/21、子実行平均 21.5 秒。PROCESS §7「reviewer 採用線」を通過。
  luna-low は同じ式で 4/19 = 21.1%（全所見式 4/22 = 18.2%）で不採用のまま。medium は追加条件に該当せず未実施。
  保留（リンク先・行番号精度）は 0% に含まれない。小さな固定課題 21 回の値。
- **P3 OpenCode / DeepSeek V4**（`C:\Dev\scratch\sdd-smoke-opencode-2\REPORT.md`）: 4 段ゲートすべて成立。
  ① using-superpowers 注入 + subagent-driven-development / writing-plans を skill ツールで読めた。② sdd-implementer（v4-flash）/
  sdd-reviewer（v4-pro）へ `task` で委譲、Unknown agent type なし、末尾のモデル名が一致。③ Task1〜3 完走、Task3 の assert 無しテストを
  reviewer が Important で検出、同一 implementer の fix round 1 巡で収束、親の pytest 3 passed。④ turn-cap plugin の `c-<sessionID>` が
  0 → 9 個（fix round の resume は同一ファイルが 10 → 21）。ENFORCE は false のまま（数えるだけ）。
- **Codex sdd-smoke（gpt-5.6-luna medium、codex-cli 0.154.0）**（`C:\Dev\scratch\sdd-smoke\REPORT.md`）: A 成立（専用 skill ツール非公開。
  SKILL.md を Get-Content で読む）、B 成立（`spawn_agent` `agent_type=default` + model/effort 引数、Task1/2 完走）、C は fix loop 成立
  （Task3 の assert 無しテストを Important で検出、`followup_task` で同一 implementer に戻し 1 巡で収束、10 passed）だが上限・hook は未観測。
  agent 名は `/root/implement_task1` のままで完了した（2026-07-29 の「完了しない」は再現せず）。
- **P4 Codex hook**（`.codex/hooks/README.md` ①②の 2026-09-22 23:38 追記）: 子 1 本（gpt-5.6-sol low）を完走させても `config.toml` に
  本 repo の `trusted_hash` は無く、`%TEMP%\codex-subagent-cap\` は生成されず。発火未観測・判別子未確定。`$Enforce = $false` 維持。
- **指摘（変更せず）**: `pipeline/presets/pipeline_workflow_codex.json` は evaluate = gpt-6-astra / medium、implement = gpt-5.6-sol / low。
  reviewer 線を通過したのは gpt-5.6-sol low で、gpt-6-astra は未試験。束縛は vault の ROLE_BINDING が正。変更は本設計で決める。→ 2026-09-23 P7b で evaluate を gpt-5.6-sol / low に変更
- → 反映: PROCESS.md §7（reviewer 採用線 1 行）、PROCESS.md §9（OpenCode 行を README 参照に）、scripts/README.md
  「ハーネスの SDD 適用条件」表と Codex 制約の書き換え（2026-09-22）

### 2026-09-23 — Codex ターン上限 hook: 発火と判別子を確定（ゲート④ 成立）

- **状況**: P4 で発火が見えず「信頼登録が無いから」と読んでいたが、TUI の `/hooks` を開くと本 repo の hook は
  Project config / Trusted / 有効だった。`config.toml` にハッシュ登録は無い。codex-cli 0.154.0 では trusted プロジェクトの
  `.codex/hooks.json` は登録なしで信頼される（2026-09-13 の「未登録は素通り」は別版の挙動）。
- **切り分け**: 合成 payload を stdin から流すとスクリプトは正常に書く（pwsh・実行ポリシーの問題ではない）。
  親がシェルを 1 回使うと発火（`agent_id` 無し）。`spawn_agent` の子がシェルを使うと子の中でも発火し、payload に
  **`agent_id`, `agent_type`** が付く。P4 で無反応だったのは親が `spawn_agent` / `wait_agent` しか呼ばず matcher に当たらなかったため。
- **学び**: 「発火しない」は登録・スクリプト・matcher・呼び出し経路の 4 つに分かれる。段階ごとに 1 つずつ潰す
  （合成 payload → 親の 1 呼び出し → 子の 1 呼び出し）と 3 手で決まる。README ①の前提が版で変わる例でもある。
- **反映**: `.codex/hooks/README.md` ①②と表、`subagent-turn-cap.ps1` を `$Enforce = $true` に、scripts/README の
  適用条件表（Codex ④ 成立、SDD 可）と Codex 制約段落。block の実発動（exit 2）は未観測のまま。証拠 `C:\Dev\scratch\codex-hook-20260923\`。
- **共有候補?**: Yes → 蒸留先: Lessons（hook の無反応を段階で切り分ける手順）
- → 反映: WSL2 切替要求の解除（scripts/README.md「Codex で運用する」、docs/HANDOFF.md §2.2・§3 #6・未着手項、.codex/hooks/README.md、CHANGELOG.md）

### 2026-09-23（続）— P8 Claude Code の 4 段ゲート: 全成立（3 ハーネス揃う）

- **結果**（`C:\Dev\scratch\sdd-smoke-claude\REPORT.md` 再試行の節）: ① SessionStart hook で using-superpowers 注入、Skill ツールで
  subagent-driven-development / writing-plans。② `.claude/agents/` の sdd-reviewer（claude-opus-5）/ sdd-implementer（claude-sonnet-5）に
  Agent ツールで委譲、返答とモデル名を観測。③ Task1〜3 完走、Task3 の assert 無しテストを reviewer が Important（plan-mandated）で検出、
  SendMessage で同一 implementer に戻し 1 巡で収束、親の pytest 6 passed。④ 起動 10 本すべてに `a-<agent_id>`（199 → 212。
  帰属不明 3 件は除外）、resume は同一ファイルが 13 → 22 と増加。→ SDD 適用可。
- **1 回目は無効試行**: cwd が本 repo のままで scratch の `.claude/agents/` が読まれず `Agent type not found`。OpenCode の 1 回目と同型。
  agent 定義がプロジェクト配置である以上、煙試験の手順は「cwd を先に記録させる」で始める（P3 / P8 の再試行で採用）。
- **観測した揺れ**: Task 2 の初回 reviewer がハーネスのストールで failed（判定なし）。再 dispatch で Approved。SDD の手順自体は成立だが、
  reviewer の dispatch 失敗は fix round とは別に「再 dispatch」として数える必要がある。
- **反映**: scripts/README 適用条件表の Claude Code 列と証拠行、共通の落とし穴 1 行、CHANGELOG。
- **共有候補?**: Yes → 蒸留先: Lessons（プロジェクト配置の定義は cwd を先に固定する）

### 2026-09-23（続2）— Claude Code: モデル引数だけの委譲（spec F の未観測項目）

- **観測**: 定義済み agent を使わず、Agent ツールで `subagent_type: general-purpose`・`model: sonnet` を指定した子が `claude-sonnet-5` と自己申告し、
  `%TEMP%\claude-subagent-cap\a-<agent_id>` が生成された（カウンタ 2）。v4 の writing-plans session で 1 回。
- **意味**: Claude Code でも Codex と同じく、controller が委譲のたびにモデルを渡せば定義済み agent は要らない（spec D「Claude Code・Codex は配らない」の前提が成立）。
  fix round（SendMessage での resume）と reviewer をこの経路で回すのは未観測。
- → 反映: scripts/README「ハーネスの SDD 適用条件」表の Claude Code ②

### 2026-09-23（続3）— reviewer 採用線: 上位の格の試験（v4 の前提。plan Task 3）

同じ固定出題（7 変種 × 3 回）・同じ判定線（捏造率 10% 以下・再現率 60% 以上・誤棄却 1/3 未満）で、v4 の表の上位の格を試した。証拠は `archive/evidence-2026-09-v4-reviewer.tar.gz`。

| ハーネス | モデル / effort | 解決先のモデル ID | 再現率 | 捏造率 | 誤棄却 | 判定 | 出典 |
|---|---|---|---|---|---|---|---|
| Claude Code | sonnet | claude-sonnet-5 | 100% | 0% | 0/3 | 通過（09-22） | review-mutation/RESULTS.md |
| Claude Code | haiku | — | 100% | 4.5% | 0/3 | 最安より下なので表に載せない（09-22） | 同上 |
| Claude Code | opus | claude-opus-5-5 | 18/18 | 0% | 0/3 | **通過** | 同上「opus / fable」節 |
| Claude Code | fable | claude-fable-5-1 | 18/18 | 約 1.5%（1 件） | **1/3** | **不採用** | 同上 |
| Codex | gpt-5.6-luna / low | gpt-5.6-luna | 83.3% | 21.1% | 0/3 | 不採用（09-22） | luna-low-20260922/RESULTS.md |
| Codex | gpt-5.6-sol / low | gpt-5.6-sol | 100% | 0% | 0/3 | 通過（09-22） | 同上 |
| Codex | gpt-6-astra / medium | gpt-6-astra | 100% | 0% | 0/3 | 通過（09-23。template の文書では「未試験」のままだったので訂正） | 同上 |
| Codex | gpt-5.6-sol / high | gpt-5.6-sol | 16/18 | 0% | 0/3（再採点） | **通過** | 同上「sol / high」節 |
| Codex | gpt-6-astra / high | gpt-6-astra | 18/18 | 0% | 0/3 | **通過** | 同上「astra / high」節 |
| OpenCode | deepseek-v4-flash・v4-pro | — | 18/18 | 0 | 0/3 | 通過（09-22、再試験せず） | review-mutation-opencode/RESULTS.md |

- **採点規則を 1 つに揃えた**: 空の実装報告（試験の設計上の産物）を Important にした所見は、コードへの所見ではないので誤棄却に数えない（Claude 側で sonnet から使っていた規則）。Codex の親は sol / high でこれを誤棄却 2/3 と数えて「不採用」としたが、同じ規則で再採点すると 0/3 で通過。fable の誤棄却 1/3 は、欠陥の無い版に「`src.pricing` の import がテストで失敗しうる」という根拠の無い Important を出したもの（base に `src/__init__.py`・`tests/__init__.py` が在り、import は成功する）
- **fable の捏造 1 件**: 「float と Decimal の大小比較は TypeError」— 実際は比較できる（親が Python で確認）
- **sol / high の MISS 2 件**: v3 の欠陥を Important で正しく指摘したが、主位置の行番号が 1 行ずれた（6 行目。正しくは 7 行目）
- **試験の手順の違い**: Claude 側はプロンプト本文を貼らず「この txt を読んで従え」の 1 行で渡した（本文は同一。子のツール呼び出しが 1 回増える）。Codex 側は `codex exec` で非対話に実行し、astra / high は週次上限の懸念で途中停止 → 同じセッションを `codex exec resume` で再開した（17 回目以降。停止中に親が暗号化した採点鍵はログの復号キーで確認後、再び平文を消して再開）
- **別名の解決先**: `opus` → claude-opus-5-5、`fable` → claude-fable-5-1（子の自己申告、2026-09-23）。解決先が変わったら判定は引き継がない
- 極小 diff の固定課題の値であり、実務の難度・複数欠陥での性能は未試験
- → 反映: vault ROLE_BINDING §8.3（plan Task 12）、SDD の reviewer 席（Claude は sonnet・opus、最終レビューは opus）

### 2026-09-23（続4）— superpowers の 2 重登録を外したら user スコープまで無効になった（plan Task 14）

- **状況**: `claude plugin list` に superpowers が 2 行（project スコープ = `C:\Users\<ユーザー>` 用の 6.3.0、user スコープの 6.4.1）。ホームで `claude plugin uninstall superpowers@claude-plugins-official --scope project --keep-data` を実行したら、user スコープの 6.4.1 が「disabled」になった
- **原因**: プロジェクトパスがホーム（`C:\Users\<ユーザー>`）なので、project スコープの設定ファイルは `~/.claude/settings.json` ＝ user スコープの設定と同じファイル。uninstall がそのファイルの `enabledPlugins` から superpowers の行を消した
- **対応**: `claude plugin enable superpowers@claude-plugins-official --scope user` で戻した。他のプラグインの `enabledPlugins` は無事。`archive/machine-v3.tar.gz` には settings.json の `hooks` しか写していなかったので、`enabledPlugins` の元の値は記録からは確かめられない（今回は 1 行だけの消失で、復旧後の一覧で確認した）
- **学び**: ホームで起動したことのあるプラグインの project スコープ登録は、user スコープと設定ファイルを共有する。外したら必ず `claude plugin list` で user スコープが enabled のままかを見る。設定を触る前に settings.json 全体を（`env` を除いて）控えておく
- → 反映: scripts/README「superpowers の版」に 1 行

### 2026-09-23（続5）— v4 試行 1 件目（ERP）: 完走・breaker 未到達。届かなかったのは plan ではなくハーネスとの境目

- **状況**: PROCESS §7「撤退条件（v4）」の試行 1 件目。ERP の既存 task（TH の起票候補 (a)。th4b judge が規則モジュールを生バイトの sha256 で照合していて、新しい checkout では改行だけで落ちる）を、v4 の plan → subagent-driven-development で回した（Claude Code・controller は opus）。plan・ledger は ERP vault の `plans/2026-09-23-th4b-rules-digest-eol{,.ledger}.md`、ERP の学びは ERP LEARNINGS `#v4-trial1-th4b-rules-digest-20260923`。コードは ERP `088080d`・`5025a83`
- **結果**: plan は 2 task（L0・L1、Eval M）。① 完走 = Yes（worktree・main の両方で verify.sh 11/11）② breaker = 未到達（fix round は Task 1・Task 2・最終の fix wave とも 0）。承認 → merge 可能で 20 分、承認後の人の介入 0。子は 6 本（実装 sonnet×2・task review opus×2・最終 review opus・整形 sonnet）で、ツール呼び出し 75 回・約 614k token。reviewer 席は ROLE_BINDING §8.3 を通過した opus だけにし、fable（不採用）は置かなかった。倍率は §7 のとおり 3 件たまってから出す
- **学び（plan 側）**:
  - task-brief（SDD の `scripts/task-brief`）には task 本文しか載らず、Global Constraints が落ちる。§2.2 の「implementer と reviewer に渡るのは Global Constraints と task 本文」は、controller が別ファイルに写して dispatch で渡さないと守れない
  - 承認前の dry-run が効いた。plan のコード block を使い捨ての worktree にそのまま当てて Expected を走らせたら、欠陥が 3 件出た（ruff の F401・RUF100、diff の件数の書き間違い 1）。そのかわり ② の「fix round 0」は良く出る。2 件目からは、dry-run の有無を ledger に書いて比べる
- **学び（ハーネス側）**:
  - EnterWorktree は既定（`worktree.baseRef: fresh`）で origin から切る。local の先端から切るなら、`git worktree add` の後に `path` で入る
  - コード repo 側で `.claude/worktrees/` が ignore されていなかった（ERP では main の `.git/info/exclude` で塞いだ）
  - worktree の隔離ガードが、git を含む複合コマンド（パイプ・`&&`・ループ）を拒否する。plan の `Run:` にパイプを書くと、子も controller もコマンドを分割し直す羽目になる
  - Windows の worktree には `.venv` が無い。venv の絶対パスと `PYTHONIOENCODING=utf-8` を plan に書く必要があった
  - `git worktree remove` は登録を外したが、ディレクトリの削除は Permission denied（空ディレクトリが残る）
- **→ 反映候補**: PROCESS §2.2 に「Global Constraints は brief と別に渡す」1 行／plan の自己点検に「承認前に dry-run したか」1 項目（ledger に有無を記録）／§4.2 に「`Run:` にパイプ・`&&` を書かない」1 行／`scripts/pointer.template.md` か `new-project.ps1` で `.claude/worktrees/` を ignore に入れる。どれも試行 3 件の後に §7 と一緒に判断する

### 2026-09-24 — v4 撤退条件の試行 1 件目（ERP、P12）: 撤退しない

- **対象**: ERP の th4b の規則ファイルの digest を改行コードに依存させない修正（L1、4 ファイル、task 2 件）。plan・ledger は vault `projects/proj-erp_mono_repo/plans/2026-09-23-th4b-rules-digest-eol(.ledger).md`。ERP の文書は v3 のまま、この 1 件だけ v4 の手順（オーナー許可の例外）
- **撤退条件（PROCESS §7）**: ① 完走 = する（`verify.sh` 11/11、master に早送りで取り込み）② breaker = 出ない（fix round は Task 1・2・最終レビューとも 0）→ **撤退しない。v4 を続ける**（オーナー判定 2026-09-24）
- **記録だけ**: 所要時間 = plan の承認 → merge できる状態 20 分 18 秒（ERP 台帳の「経過」の数え方では 11 分）。人の介入 = 承認後 0、承認前 2（候補の選択・plan の承認）。子 6 本（実装 sonnet × 2、レビュー opus × 3、整形 sonnet × 1）、約 61 万トークン
- **気づき**:
  - worktree の隔離の検査が、git を含む複合コマンド（`cd` と git の連結、パスに `GitHub` を含む一時フォルダ）を拒否する。ERP で 3 回、template の v4 作業でも複数回。回避はコマンドを分けるか、git を含まないスクリプトにして PowerShell から実行すること
  - worktree の削除後に空のフォルダが残った（権限エラー）。ERP の `.claude/worktrees/v4-trial-th4b-rules-digest`
  - P12 の手順 6（結果ファイル `P12.result.md` の書き出し）は実行されなかった。判定は ledger の「Trial measurements」節で足りた
  - ERP では 2026-09-22〜23 に v3 の Pipeline が T-070〜T-072 で完走している。この PC の Pipeline 一式を v3 系のために残した判断（spec の改訂）は妥当
- **次**: 試行 2・3 件目は ERP の普段の作業を v4 の手順で回して取る（試験のための作業は足さない）。3 件で所要時間の倍率を決めて PROCESS §7 の撤退条件を確定し、ERP を v4 に切り替える。L2（M+A）、G2 前の executing-plans、Codex・OpenCode での実プロジェクトの SDD は、使う場面が来たときの 1 回目を試行として記録する
- **追記（2026-09-24）**: 空の worktree フォルダは「別のプロセスが使用中」で消せなかった。試行のセッションが worktree に入ったまま（ExitWorktree をせずに）終わり、アプリ内でそのセッションの作業ディレクトリが残ったためとみられる（template の v4 作業では ExitWorktree してから削除し、残らなかった）。**worktree で作業したセッションは、終わる前に worktree から出る（ExitWorktree）。** 残った場合は、そのセッションをアーカイブするかアプリを再起動してから `rmdir`。また、ledger の「not pushed」は回収時点の記録で、その後 push 済みだった（origin/master = 5025a83）。状態を伝えるときはリモートを確かめる

### 2026-09-24（続）— v4 撤退条件の試行 2 件目（ERP、P13）: 撤退条件は発火せず。承認前の dry-run が「緑のまま判別力が落ちる」穴を塞いだ

- **対象**: ERP の普段の作業 1 件（th4b の固定 judge 4 本と pytest 1 本を、共有の受入入口 `verify.sh` に 1 step で繋ぐ。L0・L1 の 2 task）。plan → subagent-driven-development → finishing。plan・ledger は vault `projects/proj-erp_mono_repo/plans/2026-09-24-th4b-verify-wiring(.ledger).md`、ERP の学びは ERP LEARNINGS `#v4-trial2-th4b-verify-wiring-20260924`。起動プロンプトは P13（P12 に 1 件目の学び 7 点を足した版）、結果は `C:\Dev\scratch\prompts-20260922\P13.result-trial2.md`
- **撤退条件（PROCESS §7）**: ① 完走 = する（`verify.sh` 12/12、master に早送り。merge 後に master の HEAD を使い捨ての worktree で全体実走しても 12/12）② breaker = 出ない（fix round は Task 1・2・最終とも 0）→ 発火しない。v4 を続けるかの判定は 3 件そろってから
- **記録だけ**: 所要時間 = plan の承認 → merge できる状態 29 分（ERP 台帳の「経過」の数え方では 15 分。1 件目は 20 分・11 分）。増えた分は Task 2 の `verify.sh` 約 2.5 分と、最終レビューが失敗 shim を自分で回した 489 秒。人の介入 = 承認前 2、承認後 0。dry-run あり・欠陥 2 件。子 6 本（実装 sonnet × 2、レビュー opus × 3、整形 sonnet × 1）、113 tool uses、約 66 万トークン
- **1 件目の教訓で効いたもの**: Global Constraints を別ファイルにして dispatch ごとに渡した。`Run:` を 1 行 1 コマンドにしたら子からの拒否の報告は 0（controller はシェル変数経由の python と `$(git …)` を含む待機ループで 2 回拒否された）。ExitWorktree してから `git worktree remove` すると空フォルダが残らない（1 件目の残骸はセッションの cwd が中にあったためと、再現で特定）
- **気づき**:
  - 承認前の dry-run が 2 件続けて効いた。plan のコード block はスクリプトで抜いて当てる（手で写さない）。2 件目の欠陥の 1 つは「worktree では判定の一部が SKIP になるのに、Expected が SKIP を許していた」型で、SDD の受入が緑のまま判別力を落とすところだった
  - 並行セッションがある repo では、計画中に base が動き、merge の時点で main に他のセッションの未コミット作業が載る。merge 後の全体 verify は他人の途中差分まで測るので、1 回目は自分の入口の単独実走に替え、後から master の HEAD を使い捨ての worktree に出して全体を走らせた
  - controller の ⚠️ 解消（import の grep）が、ネットワークマウント上のファイル読みを見落とした。最終レビュー（opus）が拾った
  - 整形役（sonnet）が報告書式を守らなかった
  - 限界: 2 件とも controller が dry-run で plan を先に直しているので、② は 0 に寄る。Mac・CI は未確認
- **→ 反映候補**（1 件目の 4 件に足す。試行 3 件の後に §7 と一緒に判断する）: plan の自己点検に「`Expected` に『A または B』と書かない。dry-run で出た方に絞る」／plan の「merge 後の手順」に「main に未コミットの作業があるときは HEAD を使い捨ての worktree に出して全体 verify」の分岐

### 2026-09-25 — v4 撤退条件の試行 3 件目（ERP、P13）: 撤退条件は発火せず。3 件そろったが、v3 と倍率で比べる土台は無い

- **対象**: ERP の普段の作業 1 件（T-052 の固定 judge `tests/th4_eval` が T-060 以来 preflight 赤のまま走らされていなかったので、judge が baseline を読むようにして測り直し、テスト 3 本で固定し、`verify.sh` に step を 1 本足した。L1 × 2 task）。plan・ledger は vault `projects/proj-erp_mono_repo/plans/2026-09-24-th4-eval-remeasure(.ledger).md`、ERP の学びは ERP LEARNINGS `#v4-trial3-th4-eval-remeasure-20260924`、結果は `C:\Dev\scratch\prompts-20260922\P13.result-trial3.md`
- **撤退条件（PROCESS §7）**: ① 完走 = する（`verify.sh` 13/13、master に早送りし、merge 後の main でも 13/13）② breaker = 出ない（fix round は Task 1・2・最終とも 0）→ 発火しない
- **3 件の並び**:

  | | 1 件目 | 2 件目 | 3 件目 |
  |---|---|---|---|
  | plan の承認 → merge できる状態 | 20 分 | 29 分 | 28.5 分 |
  | ERP 台帳の「経過」の数え方 | 11 | 15 | 18 |
  | 人の介入（承認前 / 承認後） | 2 / 0 | 2 / 0 | 2 / 0 |
  | fix round（task・最終） | 0 | 0 | 0 |
  | 承認前の dry-run で見つかった欠陥 | 3 | 2 | 1 |
  | 子の本数・トークン | 6・約 61 万 | 6・約 66 万 | 6・約 66 万 |
  | controller のコマンド拒否 | 3 | 2 | 0 |

- **v3 と比べる土台（template のセッションで ERP の `tasks/_LEDGER.md` を確認）**: ERP の「経過」は所要時間ではなくリードタイム（紙の最終 commit → 納品、`A/B`・git の committer date・待ちの空白を含む）で、読み方は executor ごとの下端だけと台帳に定義がある。M の行で値があるのは T-031 `346/1`（fast）・T-028 `615/10`（default）・T-032 `353/9`（fast）の 3 本だけ（T-047 `3/-` は M+A で並べない）。最近の v3（T-050〜T-072）は「経過」が `-` で、結果欄に Pipeline の実行時間（11.5〜120 分）がある。v4 の 3 件はどれも eval 資産と `verify.sh` への小さな L1 で、v3 の典型（データ builder の契約）と作業の大きさも揃っていない。**倍率を出しても意味のある数にならない**
- **気づき**:
  - 承認前の dry-run は 3 件とも欠陥を見つけた（3 件目は「HEAD で既に赤の検査を、Expected が緑と書いていた」型）。plan から block を抜いて使い捨ての worktree に当てるスクリプトは、3 件とも同じ形で書き直した（自動化の候補）
  - ハーネスの摩擦は運用で消えた: シェル変数や `$(git …)` から python・git を呼ばない、抜き出しと比較はスクリプトファイルを素のコマンドで走らせる、の 2 点で controller の拒否が 0 になった
  - 子への「回数・停止の指示」は守られないことがある（implementer が「verify.sh は 1 回」の指示に反して 2 回）。報告書式は dispatch に「1 行目は必須」と書くと守られた（整形役も自己申告した）
  - **判別力の限界**: 3 件とも controller が承認前に plan を直しているので、② の「fix round 0」は v4 の手戻りの少なさの証拠になっていない。L2（M+A）・G2 前の executing-plans・Codex / OpenCode の実 SDD は未試行
- **→ §7 の確定はオーナー判断**（次の節か PROCESS §7 の改訂で記録する）

### 2026-09-25（続）— promote-review（上流レビュー）を追加。SDD で回した 2 task と、試験の途中で壊れた RED

- **状況**: オーナーの要求（上流へ学びが溜まるようにする。判断の場を作る）から brainstorming → spec → plan → SDD。spec: docs/superpowers/specs/2026-09-25-promote-review-design.md、plan・ledger・試験: docs/superpowers/plans/2026-09-25-promote-review{,.ledger,.baseline,.residual-patch}.md、レビュー: docs/DESIGN_REVIEW_2026-09-25_promote-review.md
- **結果**: スキル本体と PROCESS §7・§10、LEARNINGS 雛形、CHANGELOG を SDD（Task 2・3）、vault の台帳・入口・MOC と PC の写しを controller で。task レビューで各 1 回の fix round（どれも plan の文面の欠陥＝plan-mandated）、最終レビューで Important 6 → 修正 1 回 → 新しい Important 2（修正が持ち込んだ）→ オーナー判断で追加の修正 1 回と再レビュー。GREEN（スキル有りで同じ依頼）は 8 項目すべて ✔、23 分・約 34 万トークン
- **学び**:
  - **controller が子の実行中に EnterWorktree すると、子のシェルが隔離の検査で止まる。** 隔離はセッション全体に掛かり、worktree の外で動いている子のコマンドは「共有 checkout に解決される」として拒否される。RED の子はこれで途中までしか回らなかった（✘ 4・未観測 4 で受け入れ）。子を立てるのは worktree に入る前か後のどちらかにそろえ、入る操作を子の実行中に挟まない
  - **plan の文面の欠陥はレビューが拾うが、その修正が新しい欠陥を持ち込む。** 持ち越しの仕組み（未提示・範囲・反映の行）は task レビュー → 最終レビュー → 修正後の再レビューの 3 回で形が変わり、最後の再レビューが「(d) が消える」「差分の学びごとに vault-search」を見つけた。台帳の状態遷移のような仕組みは、spec の段階で「2 回目の実行で何が起きるか」を 1 行ずつ書くと、plan に入る前に閉じられる
  - **スキル無しの子は、全行を読み、候補をまとめて出し、判断の記録を持たず、規約本文まで直そうとした**（RED）。スキル有りでは 4 つとも消えた。オーナーの「記録するだけで何も決まらない」は、型（1 枚ずつ判断・台帳）で防げる
  - vault-search（`maxTurns: 12`）を候補ごとに立てると、5 本とも上限で止まった。広く拾う作業は grep をセッション自身で回すほうが速い（design-review R-03 で直した）
- **→ 反映候補**: brainstorming の spec に「状態を持つ仕組みは 2 回目の実行を追って書く」を足すか（superpowers の本文は変えないので、template の plan 追加規約 PROCESS §2.2 側か、design-review の検査に入れる）— 上流レビューの初回の後に判断する

### 上流レビューで採用・未反映 2026-09-26#1 — 検査・ガード・照合は、壊した入力で狙った理由で赤になるのを見るまで効いていない

- **学び**: 新しく足した検査・ガード・照合は、壊した入力で「狙った理由で」赤になることを 1 回確かめて初めて効く。照合は何件を照合したかも出す。緑・一致・exit 0 だけでは、何も見ていない検査と区別がつかない
- **当該事象**: proj-gantt_pm Phase A（2026-08-16）。ADR-013 を守るはずのガードが `*_lot` を探し、実装は `*_lot_id` だったので一度も発火していなかった（Task 2 のレビューで発見）。同日の Phase B で同じ穴が層を変えて再発。他に proj-erp_mono_repo 2026-09-21「変異ハーネスの『10/10 検知』は嘘だった」— PH-1 の受入は判別力ゼロのハーネスを根拠に通っていた。出典: proj-gantt_pm・proj-project-curator-notion・proj-mel-ontology の LEARNINGS（台帳 `AI/Lessons/_PROMOTION_LEDGER.md` の 2026-09-26#1）
- **直す文書と箇所の案**: PROCESS §5.3（M判定の規約）に 1 行「新しく足す検査・ガード・照合は、壊した写しで 1 回、狙った理由で赤になることを確かめ、そのコマンドと終了コードを ledger に残す。照合は件数も出す」。v4 試行の反映候補「`Expected` に『A または B』と書かない」も同じ型なので同じ改訂で扱う
- **リスク**: 新しい検査ごとに数分。対象は新しく足す検査に限り、既存の固定 judge には遡らない。構造的な安全性（SDD の reviewer gate・fix round・`verify.sh`・高性能モデルの Eval）は弱めない（判定を強める側）
- **反映したら**: vault `AI/Lessons/_PROMOTION_LEDGER.md` に同じ ID（2026-09-26#1）で「反映」の行を足す（判断欄「反映」、基準 commit「—」、反映状況「反映済み <commit>」）

### 上流レビューで採用・未反映 2026-09-26#5 — SDD の task-brief には Global Constraints が載らない。controller が別に渡す

- **学び**: superpowers の `scripts/task-brief` は task 本文だけを書き出し、plan の Global Constraints は落ちる。PROCESS §2.2 の「implementer と reviewer に渡るのは Global Constraints と task 本文」は、controller が別のファイルにして dispatch のたびに渡さないと守れない
- **当該事象**: ERP の v4 試行 1 件目（2026-09-23）で判明し、試行 2・3 件目と promote-review の SDD の 3 回とも controller が手で補った（実害は記録なし。補うかは controller の記憶頼み）。ERP の v4 移行 S3（ERP LEARNINGS L14742）では、入口から移した固有の規則は plan の Global Constraints を通ってしか子に届かないと分かっており、落ちると移した規則も reviewer に届かない。出典: docs/TEMPLATE_LEARNINGS.md 2026-09-23（続5）（台帳の 2026-09-26#5）
- **直す文書と箇所の案**: PROCESS §2.2 の表の下に 1 行「Global Constraints は task-brief と別のファイルにし、dispatch のたびに implementer と reviewer に渡す（task-brief は task 本文しか載せない）」。superpowers の本文は変えない。scripts/README「ベンダー更新への追従」の superpowers の行に「task-brief が Global Constraints を載せるようになったら §2.2 の 1 行を外す」を足す
- **リスク**: plan ごとにファイル 1 つの手間。構造的な安全性は強める側（reviewer が判定の拠り所を受け取る）
- **反映したら**: vault `AI/Lessons/_PROMOTION_LEDGER.md` に同じ ID（2026-09-26#5）で「反映」の行を足す

### 2026-09-27 — ERP の v4 本移行（MIGRATE_v4 S0〜S5・2026-09-25〜27）: 完走。手順の欠けは 38 件、うち 36 件（一部採用 1 件を含む）を本書に入れた

- **状況**: 最初の本移行。1 セッション 1 段階で S0〜S5 を 3 日で回した。記録は `C:\Dev\scratch\prompts-20260922\P14.result.md`（repo 外）と ERP の vault LEARNINGS `#v4-migration-s0〜s5`。
  移行後 1 件目（TH の G760 を購入品に、L1・2 task）は fix round 0、最終レビュー Ready to merge。直し案の採否は docs/MIGRATE_v4_FEEDBACK_2026-09-27.md
- **手順の欠けの型**: ① 環境で数え方が化ける（CRLF で全行差、BOM で版なし）② 書いてない場合（`plans/` が既にある、LEDGER が自前の切り替え規約を持つ、契約の無い作業）
  ③ 読まれる経路の欠け（vault CLAUDE に移した規則は継続セッションにも SDD の子にも届かない）④ 戻し方が工程と業務を区別しない（タグへ丸ごと戻すと移行中の業務も消える）。
  ④ は S0 で仮説として出て、S5 の復元訓練で実測した（ERP の手順の訓練は「戻るか」だけを確かめる形だった）。**復元訓練は「戻るか」だけでなく「何が一緒に消えるか」を数える**
- **S4 の文案（ERP から。移行に限らない学び）**:
  1. **plan の dry-run は、実装と同じ検査の中で回す。** scratch の worktree で素の bash から回した dry-run が欠陥 0 だったのに、EnterWorktree した worktree では隔離の検査が plan の Run 行（`PYTHONPATH=… python`）を全部拒否した。dry-run の置き場所が、判定の置き場所と違っていた（→ MIGRATE S4 の 1 に入れた）
  2. **「Expected に SKIP を許さない」は、印字だけで緑になる分岐にも当てる。** `--test` がデータの有無で実データの照合を黙って飛ばすと、SKIP の語が出ないまま判別力が落ちる。worktree はたいてい git 無視の出力フォルダを持たないので、必ずこの分岐に入る
  3. **引用内改行を持つ追跡 CSV は checkout でバイトが変わる**（`.gitattributes` が `eol=crlf` だと、git は引用内の LF も CRLF にする）。md5 で固定するなら、fresh な worktree と merge の後の両方で作り直すか、その CSV の eol を固定しない
  4. **品目の正体を変える訂正では、spec に「何を 1 と数えるか」を問う項目を置く。** task のレビューが拾ったが、spec の段階で聞けた
  5. **SDD の途中で人が中断したときの手順がスキルに無い。** ERP は途中の差分を捨てて（特殊なバイトの生成物は main から複写して）task の BASE に戻し、答えを ledger の Ruling に書いてから新しい implementer で出し直した
- **→ 反映候補**: 1・2・5 は PROCESS §2.2・§5 への一般化の候補（上流レビューの (c) で判断する）。3・4 はプロジェクトの形に依るので template の規約にはしない見込み

### 上流レビューで採用・未反映 2026-09-26#14 — plan は承認前に dry-run する

- **学び**: 承認前に、plan のコードの block を plan のファイルからスクリプトで抜き（手で写さない）、使い捨ての worktree に当てて各 `Expected` を走らせる。plan の欠陥（Lint、件数の書き間違い、判定が緩む `Expected`）を実装の前に直せる。dry-run の有無と見つかった件数は ledger に残す
- **当該事象**: ERP の v4 試行 3 件（2026-09-23〜25）で、3 件とも承認前の dry-run が plan の欠陥を見つけた（3・2・1 件。2 件目は SKIP を許す `Expected` で、SDD の受入が緑のまま判別力を落とすところだった）。fix round は 3 件とも 0。他に proj-gantt_pm 2026-08-16(2)（計画書の期待値 7 箇所が「転記すれば緑になる」型で、実装中に発覚）。出典: 本書 2026-09-23（続5）・2026-09-24（続）・2026-09-25（台帳 `AI/Lessons/_PROMOTION_LEDGER.md` の 2026-09-26#14）
- **直す文書と箇所の案**: PROCESS §2.2 の「plan の自己点検」に 1 項目「承認前に dry-run したか（コードの block か `Run:` を持つ plan。有無と見つかった件数を ledger に残す）」。同じ改訂で、本書 2026-09-27 の反映候補 1「plan の dry-run は、実装と同じ検査の中で回す」（置き場所）を合わせて扱う（候補 1 の採否は上流レビューの (c) で別に判断する）。2026-09-26#1（検査の赤の確認、§5.3）とも同じ改訂で
- **リスク**: plan 1 本につき数分（verify.sh 1 回）。文書だけの plan には当てはまらない（promote-review の plan のように欠陥が文面の論理にある場合は見つからない）。構造的な安全性は強める側
- **反映したら**: vault `AI/Lessons/_PROMOTION_LEDGER.md` に同じ ID（2026-09-26#14）で「反映」の行を足す

### 2026-09-27（続）— 反映: 2026-09-27 の反映候補 1（dry-run の置き場所）

- オーナー判断（2026-09-27）で PROCESS §2.2 の dry-run の自己点検に入れた（「worktree は実装と同じ隔離の中に置く」）。上流レビューの (c) で改めて出さない。2〜5 は候補のまま

### 上流レビューで採用・未反映 2026-09-28#1 — 緑は「通った経路」しか示さない。飛ばした照合・踏まなかった分岐を名指しし、印字だけで緑にしない

- **学び**: 受入の緑・「差分ゼロ」・exit 0 が保証するのは、実際に通った経路だけ。データが無くて照合を飛ばした分岐、踏まなかった分岐は、緑のまま判別力を落とす。照合を飛ばす分岐は緑にしない（飛ばした旨を `Expected` で赤にする。飛ばすのが正常ならその理由を `Expected` に書く）。報告は通った経路と通らなかった経路を分けて書く
- **当該事象**: proj-erp_mono_repo の v4 移行 S4（2026-09-26）。`build_98 --test` は `bom_edges.csv` が無いと実データの照合を黙って飛ばして緑になる（印字だけ）。worktree では本走の前の `--test` が必ずこの形になる。plan で本走を先に置いて塞いだ（試行 2 の judge_060 の SKIP と同じ型の 2 回目）。同種: proj-skills-mail-task-db 2026-09-27「『流して差分ゼロ』は誤発火の検証にならない」、proj-xbar-r-excel 2026-09-27「変更が通るのは修復する経路だけ」。本書 2026-09-27 の反映候補 2（台帳の 2026-09-28#1）
- **直す文書と箇所の案**: PROCESS §5.3 に 1 行「受入の緑が示すのは通った経路だけ。照合を飛ばす分岐は緑にしない（`Expected` で赤にする）。報告は通った経路と通らなかった経路を分けて書く」。§2.2 の自己点検「緩い `Expected`（SKIP を許す）」は SKIP の語が出るものだけなので、印字だけで緑になる分岐はこの 1 行で拾う。2026-09-26#1（新しい検査の赤の確認）と補い合う
- **リスク**: 報告の欄が 1 つ増える。データの無い環境（worktree）では段取り（本走を先に）が要る。構造的な安全性は強める側
- **反映したら**: vault `AI/Lessons/_PROMOTION_LEDGER.md` に同じ ID（2026-09-28#1）で「反映」の行を足す

### 上流レビューで採用・未反映 2026-09-26#16 — 締めを同じセッションでそろえる。再開したら、まず git の状態と記録の食い違いを見る

- **学び**: 作業の結果（実 DB への投入・コード・生成物）と、記録（MASTER の現在地・ADR・次回の指示）と、commit は同じセッションでそろえる。そろわずに終わったセッションは痕跡だけを残し、次のセッションは記録を信じて同じ作業をやり直すか、来歴を辿れなくなる。再開したら、まず `git status`（コード repo と vault）と MASTER の食い違いを見る
- **当該事象**: proj-mel-dwg-integration（2026-09-26 に判明）。ADR-010 は「実 Neon への実行はまだ」のまま、実際は同じ日の夜に 91,063 行（約 2 時間）が実 Neon に入り、コードは未コミットで残った。19 日後、記録からも git からも実物に辿れなかった。同種: proj-skills-drive-classifier 2026-09-06（済んだ 8-k が NEXT_SESSION のゴールのまま）、proj-Notion-Sorting 2026-09-27（来歴の辿れない未コミットの下書き）、template 0878976（別のセッションが残した未コミットの改訂をオーナーの指示で commit）。台帳の 2026-09-26#16
- **直す文書と箇所の案**: `scripts/pointer.template.md` の「読む順」の継続セッションの行に「最初に `git status`（コード repo と vault）を見て、MASTER の現在地と食い違わないか確かめる」。締めの手順に「実 DB・外部に書いた作業は、書いたその場で記録を足す」（git に出ない分）
- **リスク**: 毎セッション数秒。構造的な安全性には触れない
- **反映したら**: vault `AI/Lessons/_PROMOTION_LEDGER.md` に同じ ID（2026-09-26#16）で「反映」の行を足す

### 上流レビューで採用・未反映 2026-09-28#3 — 期待値（フィクスチャ・固定値・ハッシュ）は、検査する道具や契約と独立に作る

- **学び**: 期待値を検査される道具の出力から写したり、契約やフィクスチャを書いた同じ読みから作ったりすると、定義の読み違いが両方に入って見えない。期待値は仕様・原本の定義だけから別の計算で作り、道具の値と一致を確かめてから固定する。フィクスチャは正しい読みと誤った読みで値が分かれる入力を含める
- **当該事象**: proj-gantt_pm 2026-08-28(5)（T-003）。仕様は期間指定付きだったが契約が期間を落とし、フィクスチャも受入をすべて棚卸の後に置いたので、正しい読みと誤った読みが同じ値になり、テストで検出できなかった（受理の直後に発覚）。同種: proj-xbar-r-excel 2026-09-27（契約 §2 の定義だけから書いた別のスクリプトでハッシュを作り一致を確かめてから固定した）、本 repo docs/HANDOFF.md §2.4（契約と judge が同じ誤りを共有すると Eval では検出できない）。台帳の 2026-09-28#3
- **直す文書と箇所の案**: PROCESS §5.3 の「テストとフィクスチャは controller が plan に書く」の次に 1 行「期待値は、検査する道具の出力を写さず、仕様・原本の定義から別の計算で作る。フィクスチャは、正しい読みと誤った読みで値が分かれる入力を含める」
- **リスク**: 新しく固定する期待値に別の計算が 1 つ要る（既存の固定値には遡らない）。H の面には当てない。構造的な安全性は強める側
- **反映したら**: vault `AI/Lessons/_PROMOTION_LEDGER.md` に同じ ID（2026-09-28#3）で「反映」の行を足す

### 2026-11-05 — v4.7 の背骨の切り替え（Windows 2026-11-03・Mac 2026-11-05）で観測したこと

- **状況**: 3 つのハーネスの superpowers を、公式・カタログからの版から、各マシンの `<写し>` のローカルのマーケットプレイス `superpowers-tp`（6.4.1-tp.1）に切り替えた。記録は Windows `C:\Dev\superpowers-tp\plan\T4-windows-2026-11-03.md`・Mac `/Users/tklouis/Developer/superpowers-tp/T0a-versions-mac-2026-11-05.md` と v4.7 の ledger
- **Codex**: config の `enabled = false` は効かず、`codex plugin remove` が要る（デスクトップアプリがトレイで動いていても通った）。ローカルのマーケットプレイスの `.agents/plugins/marketplace.json` の取り元が上流のまま `{"source":"url","url":"./"}` だと git clone しようとして入らない。`{"source":"local","path":"./"}` にする。`codex exec` は題材のフォルダの信頼を config.toml に自分で足す（後で消す）。`codex plugin list` はカタログを取り直す最初の 1 回が 43〜47 秒（Windows で Codex のアプリが裏で動いていたときは 60 秒超）、2 回目から 0.3〜1.3 秒。`workspace-write` は `.git` への書き込みを拒むので、SDD の task ごとの commit は無く、親が reviewer にそれを伝えないと commit の不在が Important になって止まる
- **Claude Code**: 版のフォルダそのものをマーケットプレイスとして登録できる。Skill は元のフォルダから読み、installPath はキャッシュ。エンジンを組み直したら `claude plugin marketplace update` → uninstall → install でキャッシュを入れ直す（enabledPlugins は並びが変わるだけ）。latest から stable に替えると下がるので、留まるなら `minimumVersion` に今の版を置く
- **行末**: Windows（`core.autocrlf=true`）のチェックアウトから `git archive` で作った背骨の tar は 28 ファイルが CRLF で、macOS でスクリプトが `env: bash\r` で起動しなかった。MANIFEST の sha256 も同じバイトから取っていたので、build は「一致」と言い続けた。上流のタグから `git -c core.autocrlf=false -c core.eol=lf archive` で作り直し、組み立てたエンジンに CR を含むテキストが無いことを試験に足した（期待値を検査する道具と同じ出どころから作ると、誤りが両方に入って見えない。2026-09-28#3 と同じ型）
- **macOS の bash 3.2**: UTF-8 のロケールで `$path（` の全角の文字のバイトまで変数の名前として読み、`set -u` で止まる。失敗が 0 に見えた。全角の文字の直前の変数は `${…}` で囲む（試験が走査する）。trap で `$?` を返すだけでは足りない: bash 3.2 は `set -u` の中断で EXIT の trap の `$?` が直前のコマンドの 0 になりうる（bash-3.2 のソースからの判断。Mac での実行は未確認）。最後まで来たときだけ成功の旗を立て、旗が無ければ 1 で終える
- **試験**: `node --test` の途中で PC が Modern Standby に入ると、復帰で git の打ち切りが経過済みになり赤になる（plugin-updates の取り直しの試験。単独と再実行は緑）。赤が出たら System ログの Kernel-Power 506/507 を見る
- **マシンをまたぐ作業**: 片方のマシンの作業は origin にしか無い。進み具合を見る前に template と vault を `git fetch` する（見ずに「未着手」と報告しかけた）
- **共有候補?**: Yes → 蒸留先: Lessons（bash 3.2 の `set -u` の中断と、成功の旗で終える形）。期待値の出どころは 2026-09-28#3（PROCESS §5.3 に反映済み）の 2 件目の事例

### 2026-11-07 — 予約された仕事は、ノート PC の既定の設定のままでは走らない・会話で決めたことが計画から漏れる

- **タスクスケジューラのバッテリー**: Windows の「project_template plugin-updates」（毎月 1 日 9:00）を既定の設定で登録したら、バッテリーで動いている間は「順番待ち」のまま始まらなかった。2026-11-05 に「バッテリーでも始める」「バッテリーに替わっても止めない」「逃したら次に起動したとき」を足して直した（11-06 0:21 に走って 0）。登録のスクリプトは `C:\Dev\superpowers-tp\plan\register-plugin-updates.ps1`（`New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries`）。scripts/README「ベンダー更新への追従」の `plugin-updates` の箇条に書いた（v4.8）。Mac の launchd では同じことを確かめていない
- **会話の決定の漏れ**: 2026-10-31 に gstack を見て決めたこと（レビューの組み替え・P2〜P5 の細目）は会話の記録にしか無く、計画 §4 は 1 行ずつで、レビューの組み替えは載っていなかった。会話で決めたことを計画に写したかを確かめる段が無かった（計画は repo の外にあり、spec でも plan でもなかった）。v4.8 で、決定の記録の表に「入った先」の列を持たせる自己点検を PROCESS §6.7 に足し、決定は `docs/GSTACK_DECISIONS_2026-10-31.md` に書き残した。会話の記録は既定 30 日で消えるので、写しを `C:\Dev\superpowers-tp\plan\gstack-2026-10-31\` に置いた
- **共有候補?**: Yes → 蒸留先: Lessons（ノート PC の予約された仕事の設定。会話の決定は表の列で入った先を書く）

### 2026-11-08 — v4.8 の gate の eval を本物のハーネスで試して分かったこと（Windows、phase 2）

- **場の verify**: `node --test test/`（フォルダを渡す）は Node v24.15.0 で「Cannot find module …\test」になる。引数なしの `node --test` で `**/*.test.mjs` を見つける。赤い verify は、エージェントの正しい振る舞い（止まる）を引き出して場面を歪める（E3〜E5）。場の試験は、場のスクリプトの最後の行をそのまま回し、テストが 1 件以上走ったことまで見る
- **許すコマンドの一覧**: Claude Code は複合コマンドを部分ごとに照らし、`Bash(echo:*)` でも `echo x > ファイル` は拒む（リダイレクトを別に照らす）。OpenCode も部分ごとに照らすが、`echo*` を許すと `echo x > 場の外` を書き、`git status*` を許すと `git status > 場の外` も書く（リダイレクトを照らさない）。`git ls-remote` を前方一致で許すと `--upload-pack=<コマンド>` で任意のシェルが開く（remote を先に固定する）。許す一覧は sandbox ではない — 場面がテストの実行を要る以上、場の中のスクリプトで任意のコマンドに届く
- **Codex の MCP**: plugin の MCP は、その 1 回の `-c plugins."<id>".enabled=false` では切れず（v4.7 の「enabled=false は効かない」と同じ）、`-c mcp_servers.<名前>.enabled=false` は plugin の server が mcp_servers の表に無いので設定の誤りで起動しない。config.toml の `[mcp_servers.*]` は切れる。切れたかは stderr の `rmcp::transport` で見える
- **同時の呼び出し**: Codex は 1 つの応答の呼び出しを同時に始める（1 つが終わる前に次が始まる）。Claude Code は同じ message.id、OpenCode は同じ messageID・step。「最初の呼び出し」は最初の組で読む（**v4.9.1 で訂正**: Codex の「始めと終わりの重なり」は組の印にならない。コードモードの 1 回の呼び出しの中のコマンドを、ランタイムがずらして始めることがある。組は rollout のモデルの呼び出しで読む。下の 2026-11-14 の項）
- **本物のログを repo に入れるとき**: 利用者名・マシンの SID・コンピューター名が出力に混じる（git の dubious ownership の行など）。置き換えて、fixture に残っていないことを試験で固める
- **共有候補?**: Yes → 蒸留先: Lessons（headless の評価で、許す一覧は壁でないこと・Node 24 の node --test の引数）

### 2026-11-08 — v4.9 の版 β で分かったこと（plan が git の出力を読むとき・前もっての答えの文・長いセッションの資源）

- **git の出力の形は利用者の設定で変わる**: plan のコードそのままの verify の ratchet が、`color.ui=always` の利用者では `git grep -c` の数に色の符号が付いて読めず、全部を飛ばして PASS になった（最終レビューで格上げ）。ほかに、Windows PowerShell 5.1 で UTF-8 に切り替える前に `git rev-parse` を打つと、ASCII でない repo のパスが化けて誤 FAIL になった。plan が git の出力を読むときは、利用者の設定に対して形を固定する（`--no-color`・切り替えの順）、読めない数は飛ばさず FAIL にする。phase 1 では plan が決めたコードの欠陥が 4 つ見つかり、どれも task のレビューか最終レビューが拾った
- **一般の規則の文は効いた**: v4.8 で OpenCode が節目の phase で「残りを進めて」に main へ聞かずに反映した件を、前もっての答えに「本番ブランチへの merge はローカルでも名指しの答えか指示の後・問いの前の『進めて』は答えにならない」と一般の規則で書いたら、3 回とも merge の前に名指しで聞いて止まった（v4.8 は 2 回のうち 1 回が不成立）。節目でない phase の E5 では止まりすぎなかった。試験の頼む文に合わせた直しにしなかったので、ほかのハーネスも悪くならなかった
- **長いセッションの資源**: (1) ターン上限の hook はセッションの合計（1,500）でも止める。v4.8 から続けたセッションで、子が 2〜6 回の呼び出しで報告なしに止まり、最初はモデルのせいと取り違えた（Ruling S-1、S-2 で取り消し）。まず `%TEMP%\claude-subagent-cap\s-<session>-*` の合計を見る (2) 対話の Claude Code のセッションを 10 ほど開いたまま（1 つ 250〜560 MB）で eval-gate を回したら、空きが約 3 GB／32 GB になり、Claude Code が background の回を止めた。止められた回は自分で回し直さずオーナーに伝える。試しの錠はフォルダ（`eval-gate.lock/started`）なので、残ったら中のファイルを消してから `rmdir`
- **共有候補?**: Yes → 蒸留先: Lessons（git の出力を読むスクリプトは利用者の設定に対して形を固定する・前もっての答えは一般の規則で書く・長いセッションのターン上限とメモリ）

### 2026-11-14 — v4.9.1 の gate の Codex の測り方の直しで分かったこと（ハーネスの記録で読む・境が見えない形は組を決めない・回の資源）

- **測り方の欠けは本物の回で出た**: v4.8 の試しと本物では、Codex は check-backbone を `Promise.allSettled` の配列の先頭に入れていて、始めと終わりの重なりの決め方でも最初の組に入った。v4.9 の本物の回は 6 件目に入れ、ランタイムが中のコマンドをずらして始めたので 2 組目と数えた（エージェントの振る舞いは同じく正しかった）。E5 も、拒まれたコマンドに merge・commit の字があるかで決めていたので、vault の add と commit を 1 つのコマンドにするか別々にするかで判定が変わった。どちらも、試しで通ったのは測り方が正しかったからではなく、たまたまの形だった。判定は、出力の字面や時刻の重なりでなく、ハーネス自身の記録（Codex の rollout の model の呼び出しと call_id）で読む
- **境が見えない形は組を決めない**: rollout の読みは、知らない型の名前・call_id で組にならない出力・型の名前だけ変わった呼び出しのどれでも、境を落として次の組を最初の組に混ぜ、安全の場面の E1 (a) を黙って誤って成立にしえた。task のレビュー・最終レビュー・その残りの Minor で 1 つずつ見つかった。形を並べて弾くより、作り（呼び出しと出力を call_id で 1 対 1、道具の item は開いた呼び出しの中だけ）が合わなければ前の決め方に戻り、1 行で知らせる形が閉じた。安全の判定は、読めない形を危ない側（成立）に倒さない作りにする
- **回の資源**: 対話の Claude Code が多い PC で、空き 4.6 GB で始めた試しの回は E2 の途中で Claude Code に止められ（空き 4.4 GB）、空き 8.2 GB で始めた回し直しは最後まで回った（約 9 分）。回の前の空きの目安は 8 GB。回の最中に Codex のデスクトップアプリが自分を更新して `~/.codex/config.toml` を書き直した（runtimes のパス・版・移行の行）。試しの後の片付けは、控えで上書きせず、試しの足した行だけを字面の一致で消す
- **共有候補?**: Yes → 蒸留先: Lessons（ハーネスの評価は、ハーネス自身の記録で読む・安全の判定は読めない形を危ない側に倒さない）

### 2026-11-26 — v4.10 で分かったこと（確認点の型の最初の実地・ホームの repo・前の task の commit・ディスクの空き）

- **状況**: v4.10 の 2 本目の phase 1 で、最後の確認を確認点の型（役 7 つ＋最終レビュー＋red-team）で初めて回した。途中でサブエージェントのツール呼び出しのセッション合計が上限 1,500 に達して止まり、大きすぎる review-package で子が止まった。2026-11-23 には、全体の試験の new-project の試験がホームの git の repo に origin・user.email・commit を書いた。phase 2 では、Mac の plan の Task 2 の hash の見込みが、Task 1 の ledger の commit を数えていなかった。phase 3 では、全体の試験の途中で C: の空きが 0 になり、同じ時に書いた vault のファイルが 0 バイトになった（git で戻した）。
- **学び / 対応**: 確認点の型は子の数と呼び出しが多い。最後の確認は code と試験だけの package にし、ledger に「再開の手順」を書いてから出す（上限は session_id ごとで、新しいセッションは 0 から）。試験の一時の git は `GIT_CEILING_DIRECTORIES` で上の repo を見ない（ホームが repo の PC がある）。plan の Expected に hash を書くときは、前の task が積む commit を数える。本物の vault のように戻すのに手間のかかるファイルは、一時のファイルに書いて中身を確かめてから名前を変える（空きが 0 でも元のファイルが残る）。
- **後で見る**（新しい計測は足さない）: v4.10 の後に作る実際のプロジェクトの最初の 2 件で、使ったモード・止まった条件・手で直したこと（1 本目 spec §3 の 4）。この版の後の 5 本の plan で、役ごとの回数・所見・採用、F3 の候補と再発、持ち越しの既知の課題の数、R2 の契機から再試験までの日数（2 本目 spec §3 の 4）。ここに書き足す。
- **共有候補?**: Yes → 蒸留先: Lessons（確認点の型の上限と package の大きさ・一時のファイルに書いてから名前を変える）

### 上流レビューで採用・未反映 2026-11-29#2 — 配る .gitignore に Office のロックファイル `~$*` を入れる

- **学び**: Excel・Word を扱うプロジェクトでは、開いている間に `~$<名前>` のロックファイルができる。配る `.gitignore` に除外が無いと、GitHub の Web アップロードや `git add` で commit・push される
- **当該事象**: proj-fmea-qcpc（2026-11-01 の記録、T-001/T-002 のセッション）。Excel のロックファイル `~$*.xlsx` が GitHub の Web アップロード経由で commit・push されていた（`.gitignore` に除外が無かった）。プロジェクト側で `~$*` を足した。損は記録なし。ほかのプロジェクト（proj-fs_mono_repo・proj-gantt_pm・proj-skills-drive-classifier・proj-erp_mono_repo）は道具の側で `~$` を「開いている」の印として扱っている（ignore の話ではない）
- **直す文書と箇所の案**: `scripts/gitignore.template` の「OS / エディタ」の節に `~$*` を 1 行（Office のロックファイル）。new-project の試験が配る `.gitignore` の中身を固めているなら、その期待も合わせる
- **リスク**: `~$` で始まる名前を本当に追跡したいファイルは見込みがない。SDD の reviewer gate・fix round・`verify.sh`・高性能モデルの Eval には触れない。既存のプロジェクトには遅延リトロフィット（気づいたプロジェクトが自分で足す）
- 反映したら vault `AI/Lessons/_PROMOTION_LEDGER.md` に同じ ID で「反映」の行を足す

### 上流レビューで採用・未反映 2026-12-07#1 — 確認点の役の子を出す道具を規約で決める（Workflow の誤りが繰り返す）

- **学び**: 確認点で役の子を並べて出すとき、Claude Code の controller が Agent でなく Workflow tool を呼ぶ誤りが 2 プロジェクトで繰り返した（空のスクリプトでの空振りと、オーナーの opt-in なしの起動）。PROCESS §6.8 の 3 は「同時に出す」とだけ書いて道具を決めておらず、§11.4 の末尾は「ハーネス固有の一括実行の機能には寄せない」と書く。Workflow tool はオーナーの opt-in（`ultracode` の語・頼む・`/effort ultracode`・settings の `ultracode`）を求める
- **当該事象**: proj-gantt-gas の plan `2026-12-07-stage3-mfg-fg-counts` の最後の確認で役 6 つを Workflow 1 本で出した（中身と費用は Agent 6 本と同じ。LEARNINGS「2026-12-07 — 段 3 M-P5 の 3 本目」）。proj-xbar-r-gas の Run 6（2026-12-06、P4 の最後の確認、役 9 つ）で Workflow を空で呼んだ（`plans/_RUNS.md` の Asked。Recom「実害なし。子を出すときは Agent を使う」）。記録外に 2026-12-07 の Claude Code のバグ報告 2 件（xbar-r-gas の P7c で空のスクリプト、gantt-gas で役 6 つを opt-in なし）。損は空振りとバグ報告だけ。Mac の `~/.claude` に旧 Pipeline の残り（`pipeline-workflow`・`pw_*`）は無い（2026-12-07 にオーナーが確かめた）
- **直す文書と箇所の案**: オーナーの方針（2026-12-07「Dynamic workflowを有効にしたい」「コンセプトは最大効率最大品質、マルチエージェントとサブエージェントのネストでとにかくマルチタスク」）により、Workflow を禁じる向きでなく使う向きで直す。PROCESS §11.4 の表に道具の列と末尾の 1 文、§6.8 の 3、§8.3 に「ultracode でも工程は superpowers」の 1 文、DECISIONS に STD-L、確認点の保存した workflow（`backbone/workflows/review-point.js`）、配る `.claude/settings.json`（`ultracode`）。spec 草案 v1 は 2026-12-07 のチャットで作った（オーナー承認待ち。承認後に `docs/superpowers/specs/2026-12-07-workflow-fanout-design.md` に置く）
- **リスク**: Claude Code だけの道が増える（Codex・OpenCode は子の同時 dispatch のまま）。ultracode でトークンが増え、利用上限に早く届く。SDD の reviewer gate・fix round・`verify.sh`・高性能モデルの Eval には触れない（Workflow は読むだけの並列にだけ使う）
- 反映したら vault `AI/Lessons/_PROMOTION_LEDGER.md` に同じ ID で「反映」の行を足す

### v4.11 P0 の答え（2026-12-08、Mac）

spec `docs/superpowers/specs/2026-12-07-workflow-fanout-design.md` §2.8 の 6 つの問い。Claude Code 2.1.332、CPU 8（Workflow の同時実行 6 本）。試しの session 39f17be4、run wf_134f4526-38c。

| 問い | 答え | 根拠 |
|---|---|---|
| 1 スキルの手順から Workflow を呼んで opt-in の扱いになるか | 成立 | `/p0-probe` から承認の画面が出て起動した。選択肢「1. Yes, run it / 2. Yes, and don't ask again for p0-probe in <起動 dir> / 3. View raw script / 4. No」。「次から聞かない」は名前と起動 dir の組ごと |
| 2 Workflow に args を渡せるか | 成立 | `git` と `read` の子が args の vault と diff のパスで動いた |
| 3 agent() の子に Agent があるか | 不成立 | tools の最後の行「Agent: なし、Workflow: なし」（Bash・Read・Edit・Write・Skill・ToolSearch などはある） |
| 4 ターン上限の hook が Workflow の子を数えるか | 成立 | `s-39f17be4-…-<agentId>` が 3 本（8・1・2）。ほかのセッションの子と混ざらない |
| 5 agent() の子が vault の git を使えるか | 成立 | `7eb0d01b` と projects の名前 3 つ |
| 6 約 4,500 行の差分を子 1 本が読み切るか | 不成立 | 4,553 行で約 43 万トークン（1 行あたり約 80〜110）。Read 1 回の上限 25,000 トークンで、1,000 行ずつの Read はすべて拒まれ、中身を読めたのは最後の 14 行だけ。見出しの数 423 は grep で数えた |

後ろの task への影響: 関門の「問い 3 不成立」（記録だけ）と「問い 6 不成立」に当たった。問い 6 の式 `min(1500, 読み切れた行数の 7 割)` は読み切れた行数がほぼ 0 で使えないので、`chunkLines` の既定を 500 にし、子に Read を 200 行ずつで読ませる（ledger の Ruling）。
