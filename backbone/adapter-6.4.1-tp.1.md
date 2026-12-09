# アダプタ 6.4.1-tp.1（superpowers の背骨）

template の契約（PROCESS）と superpowers の版 `6.4.1-tp.1` をつなぐ。持つのは、契約の段と superpowers のスキル・スクリプトの対応表、前もっての答え（pointer の backbone 区画の正本）、依る本文の一覧（ファイルと sha256）、版を決めた時点の記録と試験の要点、既知の課題。
superpowers の本文は変えない（DECISIONS STD-K）。各マシンのハーネスは上流のファイルだけで組み立てた写し（エンジン `<写し>/6.4.1-tp.1/`）を読み、合っているかは起動時の check-backbone が確かめる（置き方は scripts/README「背骨の写し」）。
どのアダプタが今の版かは `backbone/backbone.json` の `version` が決める。版を上げるときは新しいアダプタ（`backbone/adapter-<版の名前>.md`）を足し、`backbone/backbone.json` を書き換える。
設計は `docs/superpowers/specs/2026-11-03-backbone-decoupling-design.md`（3 層は §2.1、エンジンは §2.2）。

## 版と中身

| 項目 | 値 |
|---|---|
| 版の名前 | `6.4.1-tp.1`（`backbone/backbone.json` の `version`） |
| プラグインの ID | `superpowers@superpowers-tp`（マーケットプレイス `superpowers-tp`。`backbone/backbone.json` の `marketplace`） |
| 土台 | 上流の 6.4.1（commit `5bf4e78011075bcfc0dc295f0724994cd123ee71`。`archive/superpowers-6.4.1.tar.gz`） |
| 直しを採った版 | 上流の 7.0.0（commit `bb92a77741419a4ab5f06e711a283343f1ada0c3`。`archive/superpowers-7.0.0.tar.gz`）から 7 ファイル（下の表） |
| tar の sha256 | `archive/SHA256SUMS` |
| MANIFEST | `backbone/MANIFEST-6.4.1-tp.1.tsv`（組み立てた後の全ファイルのパス・元の版・sha256。231 行: 6.4.1 が 212・7.0.0 が 7・local が 12） |
| local | `backbone/local/6.4.1-tp.1/`（12 ファイル。下の表。バイトのまま保つ: `.gitattributes` の `backbone/local/** -text`） |
| 組み立て | `backbone/build`（MANIFEST・`archive/` の tar・local から `<写し>/6.4.1-tp.1/` を作り、全ファイルの sha256 を MANIFEST と照合する）。MANIFEST は `backbone/make-manifest` が土台・`backbone/adopt-6.4.1-tp.1.tsv`（採る 7 ファイル）・local から作る |
| 版の正本 | `backbone/backbone.json`（今の版の名前・マーケットプレイス・採った上流の版と commit） |

7.0.0 から採った 7 ファイル（どれも不具合・セキュリティの直し。上流のファイルをそのまま置き換える）:

| ファイル | 直し |
|---|---|
| `hooks/session-start` | PATH が壊れていても起動時の注入が落ちない |
| `hooks/run-hook.cmd` | Windows: 利用者ごとの Git を探す・WSL の bash を飛ばす・cwd の `bash.cmd`／`where.bat` を実行しない・終了コードを返す（試験の 1 件の赤は下の「既知の課題」の 1） |
| `skills/subagent-driven-development/scripts/sdd-workspace` | repo の `.superpowers/sdd/.gitignore` を上書きしない・Windows で印が絶対パスになる |
| `skills/executing-plans/scripts/task-done` | 出力なしで通るテストも ledger に記録する |
| `skills/requesting-code-review/SKILL.md` | 例の base-SHA のコマンドがスキルの引数で壊れない |
| `skills/systematic-debugging/SKILL.md` | 例が秘密の値を出力しない |
| `skills/brainstorming/scripts/server.cjs` | 画面表示で `$'` などをそのまま出す |

local の 12 ファイル（マニフェストの `version` 11 個を `6.4.1` から `6.4.1-tp.1` に、マーケットプレイスの名前 2 個を `superpowers-dev` から `superpowers-tp` に書き換えた。ハーネスの一覧で区別するためで、スキルの本文ではない。加えて Codex の `.agents/plugins/marketplace.json` の取り元を `url` から `local` にした。Codex は `url` を git clone するが、写しは git のリポジトリではないため。ほかのバイトは上流のまま）:

| ファイル | 書き換え |
|---|---|
| `.claude-plugin/marketplace.json` | マーケットプレイスの名前と、plugins の `version` |
| `.agents/plugins/marketplace.json` | マーケットプレイスの名前と、plugins の `source`（`{"source":"url","url":"./"}` → `{"source":"local","path":"./"}`。2026-11-03 の Windows の T4 で `codex plugin add` が git clone で止まったため） |
| `.claude-plugin/plugin.json` | `version` |
| `.codex-plugin/plugin.json` | `version` |
| `.cursor-plugin/plugin.json` | `version` |
| `.devin-plugin/plugin.json` | `version` |
| `.hermes-plugin/plugin.yaml` | `version` |
| `.kimi-plugin/plugin.json` | `version` |
| `.muse-plugin/marketplace.json` | plugins の `version`（名前は上流の `superpowers-dev` のまま） |
| `.muse-plugin/plugin.json` | `version` |
| `gemini-extension.json` | `version` |
| `package.json` | `version` |

入れないもの（採るなら tp.2 として別に出す）: 7.0.0・7.0.1 の brainstorming の作り直し（v4.10 でレビューして見送り。spec `2026-11-23-review-restructure-design.md` §2.8。tp.2 の検討点:「頼まれたことが全部はっきりしていればそのまま作る」）、6.4.2 の writing-plans、7.0.1 の圧縮対策。

## 対応表（契約の段 → superpowers）

段の順は superpowers のまま（DECISIONS STD-K）。`skills/`・`hooks/`・`.opencode/` で始まるパスはエンジンの直下から、ほかのスクリプトと雛形のパスはそのスキルのフォルダ（エンジンの `skills/<スキル>/`）から。template のプロンプト（`prompts/`）は各マシンの `<写し>/prompts/`（正本は `backbone/prompts/`）、役（`roles/`）は `<写し>/roles/`（正本は `backbone/roles/`。PROCESS §6.8）。

| 契約の段 | PROCESS の置き場 | superpowers のスキル・スクリプト／template のプロンプト | 前もっての答え・止まり |
|---|---|---|---|
| （各段の前）セッションの起動 | PROCESS §11.3 | using-superpowers（起動時の注入: Claude Code は `hooks/hooks.json` から `hooks/run-hook.cmd` と `hooks/session-start`〔この 2 つは 7.0.0 のファイル〕、OpenCode は `.opencode/plugins/superpowers.js`。Codex のプラグインは注入の hook を持たない） | 前もっての答えは using-superpowers の「ユーザーの指示がスキルより優先」に依る。背骨の確かめ（check-backbone）は pointer「工程」の最初の箇条で、backbone 区画の外 |
| spec | PROCESS §6.7 | brainstorming（`skills/brainstorming/SKILL.md`） | spec の承認は残す（PROCESS §11.3 の 2）。質問は資格のある問いだけ聞く（同じ表の 16） |
| spec の builder check | PROCESS §6.7 の自己点検（承認の前） | template の `prompts/spec-builder-check.md`（元は 7.0.0 の `skills/brainstorming/builder-check-prompt.md`。6.4.1 には無い） | 文脈を持たない子。格と Codex の `fork_turns: "none"` は plan レビューの子と同じ。同時に spec の挑戦の子（`prompts/spec-challenge.md`） |
| plan | PROCESS §2.2 | writing-plans（`skills/writing-plans/SKILL.md`） | Execution Handoff の実行方法は聞かず PROCESS §2.1 で決める |
| plan レビュー | PROCESS §6.6 | template の `prompts/plan-review.md`（元は 6.4.1 の `skills/writing-plans/plan-document-reviewer-prompt.md`。6.4.2 で上流から消え、7.0.0 にも無い） | 節目でない phase では plan の承認を待たず、この子で代える（brainstorming の HARD-GATE の plan レビューも同じ）。節目の phase では待つ。同時に plan の挑戦の子（`prompts/plan-challenge.md`） |
| 実行 | PROCESS §2.1・§11.4 | subagent-driven-development（`scripts/sdd-workspace`・`scripts/task-brief`・`implementer-prompt.md`）か executing-plans（`scripts/task-start`・`scripts/task-done`。workspace と ledger は SDD と同じ）。隔離は using-git-worktrees、並列は dispatching-parallel-agents | worktree の同意と main・master で始める同意は pointer の local 枠に従い聞かない。実装の並列は PROCESS §11.4 の条件を満たす task だけ（SDD の「implementer を並列に出さない」に代える） |
| task のレビュー | PROCESS §2.2 | subagent-driven-development の `task-reviewer-prompt.md`（`scripts/review-package` が書いたファイルのパスを渡す。直しの回は `re-review-prompt.md`） | Global Constraints は task-brief と別のファイルで渡す。executing-plans は task ごとのレビューを持たない（その `**Roles:**` とパスの security・data-migration の役は、最後の確認で行数に依らず呼ぶ）。`**Roles:**` とパスで security・data-migration の役の子（PROCESS §6.8） |
| 最終レビュー | PROCESS §6.6 | requesting-code-review の `code-reviewer.md`（SDD・executing-plans が `scripts/review-package` で枝全体の差分を渡す。`skills/requesting-code-review/SKILL.md` は 7.0.0 のファイル） | 直さずに残した Critical・Important と確認点の役の CRITICAL は ledger の `Final: Ruling:` の行。残れば次の plan に進まず止まる。`review-roles.mjs select` が選んだ役の子を並べ、所見は同じ 1 回の直しに入れる（PROCESS §6.8） |
| 締め | PROCESS §6.6・§11.3 | finishing-a-development-branch（`skills/finishing-a-development-branch/SKILL.md`） | 節目でない phase で最終レビューの残りが 0 なら、メニューを出さずにローカル merge（並列の phase は「そのまま」）。push・PR・本番ブランチへの反映は節目で聞く。節目の phase ではメニューを出して止まり、本番ブランチへの merge はローカルでも名指しの答えか指示の後 |

## 前もっての答え

pointer の backbone 区画の正本。下の印の行（`<!-- backbone:start` で始まる行）から `<!-- backbone:end -->` の行までは、`scripts/pointer.template.md` の区画と同じバイト（`scripts/test/adapter.test.mjs` が確かめる）。
直すときはここを直し、区画を丸ごと pointer.template へ写す（プロジェクトの CLAUDE.md・AGENTS.md へは template の版の当て札で届ける）。
`node scripts/check-backbone.mjs --install <写し>` がこの区画を `<写し>/pre-answers.md` に写し、起動時の check-backbone が cwd の pointer の区画と比べる（行末の CRLF と LF の違いだけは同じと見る）。印の行に版の名前を書かないので、前もっての答えが変わらなければ、マシンだけを新しい版に上げてもプロジェクトは止まらない。

<!-- backbone:start — この印の間の正本は project_template のアダプタの前もっての答えの節。手で直さず、アダプタから丸ごと写す（check-backbone がマシンの写しと行末を除いてバイト単位で比べる） -->
**superpowers の止まりへの前もっての答え**（PROCESS §11.3 で「前もって答える」としたものと、§11.4 の並列だけ。ユーザーの指示としてスキルより優先する）:

- **writing-plans の Execution Handoff**: 実行方法は聞かず PROCESS §2.1 で決める。節目でない phase では plan のレビューを待たず、PROCESS §6.6 の plan レビューの子で代える（**brainstorming の HARD-GATE** の plan レビューも同じ）。節目の phase では待つ
- **finishing-a-development-branch**: 節目でない phase で、最終レビューの残り（Critical・Important）が 0 なら、メニューを出さずに「ローカルで merge する」を選ぶ（番号で選ばない。メニューにローカル merge が無い〔detached HEAD など〕ときは選ばずに止まって聞く。問いの止まり）。基準ブランチは plan の冒頭に書いた phase の作業ブランチ（本番ブランチではない）。ローカルだけのブランチでは `git pull` を飛ばす。push・PR・本番ブランチへの反映は節目で聞く。節目の phase では（並列の phase は下の「そのまま」）、最終レビューの残りが 0 でもメニューを出して止まる。本番ブランチ（plan の冒頭に書いた phase の作業ブランチでないもの。main・master など）への merge は、ローカルでも、push・PR と同じく、その操作を名指しして聞いた問いへの答えか、オーナーがその操作を名指しした指示を受けてから行う。問いを出す前の「残りを進めて」「続けて」は、この答えにならない。並列の phase（PROCESS §6.6）では、最終レビューの残りが 0 なら、メニューを出さずに「そのまま」を選び、phase の作業ブランチの取り込みも節目で聞く
- **using-git-worktrees** の worktree の同意（Step 0）と、subagent-driven-development・executing-plans の Setup の **main・master で始める同意**: 下の local 枠が指す vault の節（worktree を切るか、main・master で回すか）に従い、聞かない。local 枠が何も指していなければ worktree を切る。基準のテストが赤のときは、スキルどおり聞く
- **並列**: 調べもの・plan レビュー・独立の期待値の子・reviewer・design-review など、状態を共有しない独立した課題は **dispatching-parallel-agents** で同時に出す。実装は、PROCESS §11.4 の条件を満たす task に限り、subagent-driven-development の「implementer を並列に出さない」に代えて同時に dispatch する。実装の並列（作業ツリーを分けるもの。A判定の N 本も）は雛形 repo（project_template）の scripts/README の段 ⑤ が成立したハーネスだけ（未観測なら順に回す。この PC の hook の写しの版は、同じ README「ターン上限 hook」の確認で確かめる。1 回目の観測と hook の写しの版は PROCESS §11.4）。読むだけの並列は ⑤ を待たない（PROCESS §11.4）
<!-- backbone:end -->

## 依る本文

v4.4 が依る本文（前もっての答えと PROCESS の規約が、superpowers のこの振る舞いを前提にしている所。v4.6 までは scripts/README「ベンダー更新への追従」の superpowers の行が挙げていた）と、PROCESS §2.2 が依る task-brief・implementer と reviewer の雛形。
sha256 は MANIFEST の同じパスの行の値（組み立てた後のファイル。`scripts/test/adapter.test.mjs` が照合する）。版を上げるときは、新しい版のこれらのファイルの sha256 をこの表と比べ、違うものは差分を読んで、前もっての答え（PROCESS §11.3）と PROCESS §2.2 を直すかを決める（DECISIONS STD-K）。

| 本文 | ファイル | sha256 |
|---|---|---|
| using-superpowers の「ユーザーの指示が優先」 | `skills/using-superpowers/SKILL.md` | `82c5c8866ad7f5dd4440ce66bd7806ba48a2f13771beae5cf112e53f08fe36ba` |
| SDD の「implementer を並列に出さない」と最終レビューの残りの届け先 | `skills/subagent-driven-development/SKILL.md` | `8dde5589ee083fb4999106d116f01c8fdaf3116a8a9813fdedeb80329de49046` |
| dispatching-parallel-agents の「独立した課題」の条件と検証の手順 | `skills/dispatching-parallel-agents/SKILL.md` | `1968923066f3b707eb01d1992cdf4c42284c3855f70253b9cd5000ff45fca13c` |
| finishing の 3 択・基準ブランチの確認・`git pull` | `skills/finishing-a-development-branch/SKILL.md` | `8db5a922b242dd4e1bf824cb91c13b3e8d8e8a86d6ceaf7f0774eb9cce909d65` |
| writing-plans の Execution Handoff | `skills/writing-plans/SKILL.md` | `0bc3d36590f7b2c323ed3ec18ff77e9f8ed57af42f5680a02b11a2d20de265cf` |
| brainstorming の HARD-GATE | `skills/brainstorming/SKILL.md` | `a32d2255354775aa124855aa7100cf276bea096fff4ebb3a0edf57be216e6c72` |
| SDD の Setup の main・master の同意 | `skills/subagent-driven-development/SKILL.md` | `8dde5589ee083fb4999106d116f01c8fdaf3116a8a9813fdedeb80329de49046` |
| executing-plans の Setup の main・master の同意 | `skills/executing-plans/SKILL.md` | `f38e8f2ddcf079f65493adc713c1fed78421dfaf5f4dbf6b3a6b2b1d95466e71` |
| review-package の引数 | `skills/subagent-driven-development/scripts/review-package` | `f9275175b2276b1d5fdb1bae0bedaadd2a950659b7c6f311ea37ff85e1861b1f` |
| sdd-workspace の場所（7.0.0 のファイル） | `skills/subagent-driven-development/scripts/sdd-workspace` | `4fd9770e7a49b6bde488c0e92bac1b3bd01fcbdaf8f06b6c4efbe3a1abd99f86` |
| using-git-worktrees の Step 0 | `skills/using-git-worktrees/SKILL.md` | `8cfb86f121269e8f7f12361e6795c4f6738828340e28964c9229d365666c9edd` |
| writing-plans の plan-document-reviewer の雛形（template は `backbone/prompts/plan-review.md` に写した） | `skills/writing-plans/plan-document-reviewer-prompt.md` | `aa728b96aad603c8be28875a4305637f6c984aa81ffcadcb13e743202fa2a0c7` |
| SDD の ledger の行の形と「止まるのは 4 つだけ」 | `skills/subagent-driven-development/SKILL.md` | `8dde5589ee083fb4999106d116f01c8fdaf3116a8a9813fdedeb80329de49046` |
| executing-plans の ledger の行の形と「止まるのは 4 つだけ」 | `skills/executing-plans/SKILL.md` | `f38e8f2ddcf079f65493adc713c1fed78421dfaf5f4dbf6b3a6b2b1d95466e71` |
| task-brief が task の節だけを書き出す（PROCESS §2.2） | `skills/subagent-driven-development/scripts/task-brief` | `cc563538e09abf719b34ddf4b2fa7a65cf3b301729039dbfa923cb060f729146` |
| implementer の雛形に Global Constraints の欄が無い（PROCESS §2.2） | `skills/subagent-driven-development/implementer-prompt.md` | `81dd9d5a3fb0b09b96b5829f03b9796842f3199ef7591d1ba1c2db2a515f64d0` |
| reviewer の雛形の `[GLOBAL_CONSTRAINTS]` は任意の欄（PROCESS §2.2） | `skills/subagent-driven-development/task-reviewer-prompt.md` | `bfed55c8f19d0ff6ed57b0fe09127c92890e9311c6c73917129598826bf9ebe8` |
| SDD の最後の確認の直しの子 1 回と再レビュー 1 回（役の所見を同じ 1 回に入れる。PROCESS §6.8） | `skills/subagent-driven-development/SKILL.md` | `8dde5589ee083fb4999106d116f01c8fdaf3116a8a9813fdedeb80329de49046` |
| 最終レビューの雛形の出力（Critical・Important・Minor と Declined to judge。役の所見と並べる） | `skills/requesting-code-review/code-reviewer.md` | `82e370be6b3447523816286195571e4216ba56ba1ad6ad0e87862294c4c78dcb` |
| 再レビューの雛形（役の所見の直しも同じ再レビューで見る） | `skills/subagent-driven-development/re-review-prompt.md` | `0828a5e9cbb12ba49f14621dd8c3953c48c0fc383e75bb5494f055ed0d6d824f` |

## 版の記録と試験の要点

版を決めた時点の記録で、毎セッションの比べる元ではない（今の版は起動時の check-backbone と、マシンごとの `plugin-updates` の表が持つ）。
元の記録は Windows の PC の `<写し>` にある `T0a-versions-windows-2026-11-01.md`（§6 が 2026-11-03 の取り直し）と `records/T1-tests-2026-11-03/`。

### 版の記録（T0a。Windows の PC、2026-11-01 に記録し 2026-11-03 に取り直した）

| 項目 | 値 |
|---|---|
| superpowers の上流 | 最新は v7.0.1（2026-10-21）。公式カタログ（claude-plugins-official）の superpowers は 7.0.0（`bb92a777`）のまま。7.0.1 は P1 に入れず、定期の確認とレビューでオーナーに判断を仰ぐ |
| 7.0.1 と採った 7 ファイル | 7 ファイルはどれも 7.0.1 で変わっていない（7.0.1 が出ても tp.1 の選び方は崩れない） |
| Claude Code | 2.1.316（`autoUpdatesChannel` は latest）。`superpowers@claude-plugins-official` 7.0.0（user スコープ）。キャッシュは 7.0.0 だけ |
| Codex CLI | 0.166.0。`superpowers@claude-plugins-official` 7.0.0 と `superpowers@openai-curated-remote` 7.0.1 がどちらも有効（2 重登録。config.toml の `enabled = false` は効かない〔spec・計画 §0 の 13〕） |
| OpenCode | 1.19.5。`skills.paths` と `plugin/superpowers.js` が Claude Code のキャッシュの 7.0.0 を指す（別のハーネスのキャッシュに依る） |
| 英語モード（v4.6） | 3 つのハーネスに入っている |
| スキルの大きさ | 6.4.1 の subagent-driven-development（32,577 バイト）・writing-skills（26,623）・executing-plans（20,405）は 20,000 を超え、圧縮の後に後半が切れうる。7.0.0 と同じで、tp.1 で悪くはならない（7.0.1 の直しは tp.2 の最初の候補） |
| Mac（2026-11-05） | Claude Code 2.1.318・`superpowers@claude-plugins-official` 7.0.0（user）／Codex CLI 0.154.0 → 0.166.0 に上げた・有効な superpowers なし（Codex のデスクトップアプリは無く ChatGPT.app）／OpenCode 1.18.30・superpowers なし／英語モードは未導入 → 3 つに入れた／ターン上限 hook は無い。元の記録は Mac の `<写し>` の `T0a-versions-mac-2026-11-05.md` |

### 試験（T1。Windows の PC、2026-11-03、Git Bash。ハーネスとモデルを起動するものは除く）

- 元: 6.4.1・7.0.0 の tar は上流のタグ（v6.4.1 `5bf4e78`・v7.0.0 `bb92a77`）から行末を変えずに `git archive` で作った（`git -c core.autocrlf=false -c core.eol=lf archive --format=tar --prefix=<版>/ v<版> | gzip -n -9`。sha256 は `archive/SHA256SUMS`。2026-11-05 に Mac で作り直した。`.gz` のバイトは gzip の実装で変わる〔Windows の gzip 1.14 で作ると SHA256SUMS と違う〕が、展開した tar は同じ〔`gzip -dc <tar.gz> | sha256sum`: 6.4.1 `89c3bff8…`・7.0.0 `176c7d6c…`〕。作り直すときは中身を比べ、同じなら commit された `.gz` を残す。前の tar は Windows の行末の変換で 28 ファイル〔SDD と executing-plans のスクリプト 5 本を含む〕が CRLF になっており、macOS では `env: bash\r` で起動しなかった）
- 組み立て: build は全ファイルの sha256 が MANIFEST と合って通る。1 バイト壊した local では sha256 の不一致で止まり、出力がすでにあると上書きせずに止まる（template では `scripts/test/backbone.test.mjs` が、組み立てが通ることと 1 バイト壊した local で止まることを確かめる）
- 7.0.0 から採ったファイル（7.0.0 の試験）: session-start 13/13・sdd-workspace 26/26・executing-plans のスクリプト 13/13・brainstorm-server の js 122 件通過（skip 2 件は symlink）と sh（start-server 4・stop-server 7・windows-lifecycle 13）全通過・run-hook.cmd 11/12（下の「既知の課題」の 1）
- 6.4.1 の試験: antigravity・devin・kimi・pi・hermes・diagnosing-superpowers・shell-lint・systematic-debugging・worktree-path-policy・codex の marketplace-manifest が通過。赤は環境だけ（codex の package: Windows の Python が MSYS のパスを開けない・zip が無い・.git が要る／codex-plugin-sync: rsync が無い／opencode: symlink が作れない／version-bump: yq が無い／writing-skills: dot が無い）。環境の赤は Mac の T4 で回し直す
- `version` を `6.4.1-tp.1` に書き換えたことで赤になった試験は無い。T1 の組み立てはマーケットプレイスの名前を書き換える前のもの（下の「既知の課題」の 2）
- Mac（2026-11-05、bash 3.2）: 作り直した tar で build が通る（231 ファイル、CRLF のテキスト 0）。上流の試験は session-start・sdd-workspace・executing-plans・worktree-path-policy・antigravity・devin・kimi・pi・hermes・diagnosing-superpowers・shell-lint・systematic-debugging・codex-plugin-sync・opencode（integration なし）・brainstorm-server の js と sh が通過。赤は環境（version-bump: yq が無い／writing-skills: dot が無い／codex の package: zip の時刻がローカルのタイムゾーン）と既知の課題 2

## 既知の課題

1. **run-hook.cmd の Windows の試験は 12 件中 1 件が赤**（7.0.0 の `tests/hooks/test-run-hook-cmd-windows.sh` の `bash on PATH is found under café-bin`）。`where.exe` の出力を `for /f` で受けるので、OEM のコードページ（この PC は 874）で `é` が化け、`café-bin` のような名前のフォルダの bash を見つけられない（chcp 1252・65001 では通る）。踏むのは、Git が `C:\Program Files\Git` にも `%LOCALAPPDATA%\Programs\Git` にも無く、PATH の上の bash のフォルダ名にそのコードページの外の文字があるときだけ。この PC は `C:\Program Files\Git` を先に見つけるので、この道を通らない。同じ試験を 6.4.1 の run-hook.cmd に当てると 3 件が赤（終了コードが伝わらない・利用者ごとの Git が見つからない・WindowsApps のスタブを実行する）で、どれも 7.0.0 を採った理由の直し。そのため「赤なら採らない」の例外として 7.0.0 を採った（spec の §0 の 15）。上流への報告は P1 の外
2. **上流の試験 `tests/codex/test-marketplace-manifest.sh` は赤になる**。マーケットプレイスの名前を `superpowers-tp` に書き換えた（local の `.claude-plugin/marketplace.json` と `.agents/plugins/marketplace.json`）ので、`superpowers-dev` を期待するこの試験は、版の固定のための書き換えで赤になる。取り元を `local` にしたので、`plugin source` の比較も赤になる。T1 で通ったのは名前を書き換える前の組み立て。Mac の T4 で回し直すときも赤が正しい（通れば名前の書き換えが効いていない）
