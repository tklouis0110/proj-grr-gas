---
title: v4.11 版の前の design-review（観点 A: 子の出し方と v4.11 の追加／観点 B: main から取り込んだクラウド対応 PR #7）と直し
created: 2026-12-08
対象: 16769c6..0935504
target: 観点 A — PROCESS.md §6.8・§7・§8.3・§9・§11.4・§11.5、DECISIONS.md STD-L、backbone/prompts/*.md、.claude/skills/promote-review/SKILL.md、.claude/workflows/promote-review-scan.js、scripts/README.md、hook 3 本、scripts/check-backbone.mjs。観点 B — scripts/pointer.template.md（vault の場所・「クラウド実行時（Projects のスレッド）」の節・締めの 5・委譲）、scripts/harness-files.txt、.claude/settings.json、scripts/README.md のクラウドの 2 段、.codex/hooks/README.md、GLOSSARY.md、docs/APPLY_RELEASE.md §2.4、scripts/design-docs.txt。spec は docs/superpowers/specs/2026-12-07-workflow-fanout-design.md
method: 文脈を持たない子 2 本（観点 A・観点 B。重ねない）が .claude/skills/design-review/SKILL.md の手順で読むだけのレビューを書き、別の子 1 本が 2 つをまとめて直した。台帳は repo の外（dr-A-ledger.md 54 行・dr-B-ledger.md）。直しは controller の裁定どおり（沈黙・赤は直す、手間は 1 件 20 行以内なら直す、spec の決めたことに触れるものと B-03 はオーナーに聞く）。repo の外（~/.claude、各マシンの背骨の写し）は読むだけで書いていない。直した後に `node --test "scripts/test/*.test.mjs"` を回した
---

行番号は 0935504 のもの（直す前）。処置の「直した」は本書と同じ作業ツリーの差分（commit は controller）。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 | 前回 ID | 処置 |
|---|---|---|---|---|---|---|
| B-03 | 観測不能（前提が壊れる） | 赤 × 毎セッション（未観測） | .claude/settings.json:2-12、scripts/README.md:127、scripts/check-backbone.mjs:205 | settings.json のマーケットプレイスと enabledPlugins は手元でも読まれる。2 重の登録なら check-backbone が毎セッション赤 | — | オーナーに聞く（次の起動で観測） |
| A-01 | 矛盾（spec の意図と雛形） | 沈黙 × 委譲時 | backbone/prompts/plan-challenge.md:12、spec-challenge.md:11、role-review.md:15 | 「下の子にも読むだけを渡す」が役の子の包みにだけ入り、挑戦の子の雛形に無い | — | 直した |
| A-02 | 値の散在（PC の写しと repo） | 沈黙 × 委譲時 | PROCESS.md:637・938、~/.claude/hooks/subagent-turn-cap.sh:18、Mac の写しの check-backbone.mjs | 写し直すまで、手元のセッション合計は 1,500 のまま、`--disk` は写しに無く NG | — | 直した（repo の文書。PC の作業は CHANGELOG） |
| B-01 | 観測不能 | 沈黙 × 委譲時 | pointer:72、scripts/README.md:125、.codex/hooks/README.md:11 | クラウドで hook が発火するかの確かめに担い手も記録先も無い | — | 直した |
| B-02 | 矛盾 | 沈黙 × 委譲時 | pointer:76、PROCESS.md:491・571・603 | クラウドで project_template の雛形を使ってよいとする pointer と、承認を待つ・飛ばすとする PROCESS | — | 直した |
| B-04 | 重複 | 手間 × 毎セッション | pointer:102、harness-files.txt:5-6、scripts/README.md:125、.codex/hooks/README.md:11 | クラウドの hook の説明が 4 か所。毎セッション読む pointer にも入っている | — | 直した |
| B-05 | 重複・冗長 | 手間 × 毎セッション | pointer:30・72、pointer:74・91 | クラウドの起動の報告と push が節の中と外の 2 か所ずつ | R-07 | 一部直した（:74）。:30・:91 は残した（試験が固定） |
| B-10 | 矛盾（実装と） | 赤 × 稀 | pointer:75 | vault の作業ツリーが汚れたままだと、Run 番号の前の `pull --rebase` が赤になる | — | 直した |
| A-06 | 観測不能（一覧の漏れ） | 沈黙 × 稀 | scripts/design-docs.txt、.claude/workflows/promote-review-scan.js:63-84 | 子への規約を持つ保存した workflow が review-due の一覧に無い | R-10（同型） | 直した |
| B-06 | 矛盾（根拠と） | 沈黙 × 稀 | pointer:77、PROCESS.md:129-136 | クラウドのデータ越境の直し方が「手元の Claude Code で回す」。PROCESS は「ローカルで動く格」で、決め方は上流 | — | 直した |
| B-07 | 観測不能 | 沈黙 × 稀 | pointer:75・77・78、PROCESS.md:957・654 | クラウドの止まり 3 つに S も reason も無い。`none` で書かれ撤退条件 ③ に入る | — | 直した |
| B-08 | 矛盾 | 沈黙 × 稀 | scripts/README.md:125、harness-files.txt:8 | 「vault-search は手元では同じ中身と重なるだけ」。実際はプロジェクトの版が勝つ | — | 直した |
| B-09 | 観測不能（一覧の漏れ） | 沈黙 × 稀 | scripts/design-docs.txt:3-13、PROCESS.md:163 | hook の設置の正本と配布の一覧が review-due の対象に無い | R-10（同型） | 直した |
| A-03 | 矛盾（クラウドの節と） | 手間 × 委譲時 | PROCESS.md:938、pointer:72・78 | 「重い作業の前に `--disk`」がクラウド（写しが無い）を除いていない | — | 直した |
| A-04 | 観測不能 | 手間 × 委譲時 | PROCESS.md:938・639・949 | 確認点ごとの `--disk` の測り直しを、守ったか破ったか残す行が無い | — | 直した |
| A-05 | 重複 | 手間 × 委譲時 | PROCESS.md:598・916-921・937・702、DECISIONS.md:137 | 「段 1〜4 は Agent／ultracode でも Agent」が 5 か所 | — | オーナーに聞く（spec §2.2） |
| A-07 | 矛盾 | 手間 × 稀 | SKILL.md:65、PROCESS.md:938 | 2 GB 未満のとき SKILL は fallback で読み続け、「オーナーに知らせる」が無い | — | 直した |
| A-08 | 矛盾・重複 | 手間 × 稀 | SKILL.md:52・54・74、promote-review-scan.js:82 | 「このセッションが自分で拾う」「(b) はこのセッションが grep」が Workflow の子の仕事と重なる | — | 直した |
| A-09 | 観測不能 | 手間 × 稀 | SKILL.md:132、PROCESS.md:955、promote-review-scan.js:106 | `agent <n>` を書けと言うが、戻り値にも手順にも数え方が無い | — | 直した |
| A-10 | 観測不能 | 手間 × 稀 | DECISIONS.md:139、PROCESS.md:937・638 | STD-L の見直しの条件と入れ子の見直しの数え先が無い | — | オーナーに聞く（spec §2.2・§2.4・§2.6） |
| A-11 | 矛盾（語の二義） | 手間 × 稀 | PROCESS.md:712-716、:937 | §9 の「Workflow は…入口」が 9.1「入口ファイル」・§11.4「オーナーの入口」と別の意味 | — | オーナーに聞く（spec §2.2 の文言） |
| A-12 | 冗長 | 手間 × 稀 | SKILL.md:67・30 | Claude Code でしか起動しないスキルに「Workflow が無いハーネス（Codex・OpenCode）」 | — | オーナーに聞く（spec 合格 (c)） |
| A-13 | 矛盾（事実の更新漏れ） | 手間 × 稀 | .codex/hooks/README.md:11、docs/TEMPLATE_LEARNINGS.md:366 | Claude Code の hook が「Mac は未検証」のまま。P0 の 4 で Mac で数えた | — | 直した |
| B-11 | 手間 | 手間 × 稀 | harness-files.txt:10、docs/APPLY_RELEASE.md:169 | 自前の settings.json を持つ repo は版ごとに「止める」の二択になる | — | 直した |
| B-12 | 矛盾 | 手間 × 稀 | scripts/README.md:127、scripts/test/cloud.test.mjs:46 | 同じ段に「ブランチで固定。タグは作らない」と「`ref` はタグ」 | — | 直した |
| B-13 | 矛盾（引用） | 手間 × 稀 | pointer:73、PROCESS.md:910 | 並列の phase の取り込みに §11.4 の検査 6（並列の task の取り込み）を引いている | — | 直した |
| B-14 | 矛盾（定義） | 手間 × 稀 | GLOSSARY.md:46、pointer:11 | `<vault>` の定義にクラウドの場所が無い | — | 直した |

## 指摘

### B-03 settings.json のマーケットプレイスは手元でも読まれ、重なりは未観測
- 事実: .claude/settings.json:2-12 の `extraKnownMarketplaces.superpowers-tp`（github・`ref` 6.4.1-tp.1）と `enabledPlugins` は、:21 の hook と違って `CLAUDE_CODE_REMOTE` で分けられていない。scripts/README.md:127「手元での重なりは未観測」。check-backbone.mjs:205 は superpowers@ が 2 つ以上で `claude: 2 重登録` の NG（再読済）
- 具体例: 守った = v4.11 を配る前に、settings.json のある repo を手元で開いて `claude plugin list` が 1 つ・`check-backbone --harness claude` が 0／破った = 手元の Claude Code が GitHub の superpowers-tp を project スコープで足し、以後そのマシンの起動時の check-backbone が赤になり S5 で止まる
- 正本: scripts/README.md:127 の「確かめる」。確かめる時点を版の出口に置く
- 修正: 版の確かめ（または CHANGELOG の既知の課題）に「手元で settings.json のある repo を開き、plugin list が 1 つ・check-backbone が 0」を 1 行（+1）
- 処置: **オーナーに聞く（次の起動で観測）**。settings.json は変えていない。今の文書は「未観測」と正直に書いており、偽の断定は無いので既知の課題の注記は足していない

### A-01 「下の子にも読むだけを渡す」が役の子の包みにだけ入り、挑戦の子の雛形に無い
- 事実: role-review.md:15「下に子を出すときは、その子にも読むだけを渡す（この約束 1 をそのまま写す。入れ子の深さは PROCESS §7）」。plan-challenge.md:12・spec-challenge.md:11 は「1. 読むだけ。…質問しない（答えを待たず、所見にする）」で止まる。spec §2.4（:142）は「役の子・挑戦の子は「読むだけ」を下の子に引き継ぐ」（再読済）
- 具体例: 守った = plan の挑戦の子が孫を 2 本出し、孫も読むだけで所見だけを返す／破った = 挑戦の子が孫に「直して確かめて」と頼み、孫が plan を書き換える。controller の差分にだけ出て赤にならない
- 正本: spec §2.4 の意図（役の子・挑戦の子の両方）
- 修正: plan-challenge.md:12・spec-challenge.md:11 の約束 1 の末尾に role-review.md:15 と同じ 1 文（書き換え、各 ±0 行）
- 処置: **直した**（2 ファイル、各 ±0 行）。plan-review.md・spec-builder-check.md は読むだけの約束をそもそも持たない superpowers の雛形で、spec §2.4 の対象外なので触れていない

### A-02 写し直すまで、手元のセッション合計は 1,500 のまま、`--disk` は写しに無く NG
- 事実: PROCESS.md:637 はセッション合計 5,000。repo の原本 .claude/hooks/subagent-turn-cap.sh:18 は `:-5000`、この Mac の ~/.claude/hooks/subagent-turn-cap.sh:18 は `:-1500`。Mac の写しの check-backbone.mjs に `disk` は 0 件（parseArgs は strict で `--disk` は NG で 1）（再読済）
- 具体例: 守った = 版を入れた PC で `--install` と hook の写し直しを済ませ、手元もクラウドも 5,000 で数える／破った = PROCESS だけ v4.11 のプロジェクトで、確認点の子が 1,500 で止まる。`--disk` は NG を返し、空き不足と写しの古さを区別できない
- 正本: PROCESS §7 の 5,000（spec §2.5）。PC の写しは配布の遅れ
- 修正: 設計文書の値は変えない。PC ごとの作業（hook の写し直し・`--install`）は CHANGELOG の「PC ごとの作業」に書き、`--disk` の NG の意味を 1 句足す
- 処置: **直した（repo の文書だけ）**。scripts/README.md「ターン上限 hook」に「数える値は写したときの版のもの。写し直すまで手元は前の値で数える（v4.11 で 1,500 → 5,000）」、ディスクの段に「v4.10 までの写しには `--disk` が無く NG で 1（写しが古い印。`--install` で写し直す）」（各 ±0 行）。~/.claude と各マシンの写しには触れていない。CHANGELOG の「PC ごとの作業」は controller が書く

### B-01 クラウドで hook が発火するかの確かめに担い手も記録先も無い
- 事実: scripts/README.md:125・.codex/hooks/README.md:11 は「クラウドでの発火は未観測」。pointer:72 のクラウドの起動の報告は superpowers のスキルが読めるかだけで、hook に触れない。試験（cloud.test.mjs:23）は `bash -c` で命令を回すだけ（再読済）
- 具体例: 守った = 最初のスレッドで子を出した後に `a-<agent_id>` を見て報告に 1 行／破った = スレッドが settings.json の hook を読まないのに、上限の無い子が走る。赤にならず PROCESS §2.5 の前提が黙って外れる
- 正本: README の手順は残し、確かめる時点を controller の起動の報告に置く（スレッドの一時フォルダを見られるのは controller だけ）
- 修正: pointer:72 に確かめを 1 文足す（±0 行）。B-04 で pointer:102 の括弧を消す
- 処置: **直した**。pointer の節の 1 に「子を初めて出した後に `ls "${TMPDIR:-/tmp}/claude-subagent-cap/"` で `a-<agent_id>` を見て、次の報告に発火の有無を 1 行。無ければ子を出すのをやめて止まって報告（reason `env`）」。scripts/README.md:125・.codex/hooks/README.md:11 には担い手（pointer「クラウド実行時」の 1）を書いた。「未観測」は観測するまで残す

### B-02 クラウドで project_template の雛形を使ってよいとする pointer と、承認を待つ・飛ばすとする PROCESS
- 事実: pointer:76「Project に project_template が追加されていれば、その `backbone/prompts/` を雛形として使ってよい」。PROCESS.md:491「写しの無いクラウドでは plan の承認を待つ」、:571「飛ばし」、:603「役と挑戦の子を飛ばし」（再読済）
- 具体例: 守った = クラウドで plan を書き、承認を待つ／破った = 版の合わない project_template の `plan-review.md` で子を出し、オーナーの承認の代わりにして進む
- 正本: PROCESS §6.6〜§6.8（クラウドでは check-backbone を走らせないので雛形の版を確かめる手段が無い）
- 修正: pointer:76 の最後の文を消し、残りを「確認点の子の雛形が無いときの扱いは PROCESS §6.6〜§6.8」に縮める
- 処置: **直した**（±0 行、約 60 字減）

### B-04 クラウドの hook の説明が 4 か所にある
- 事実: PROCESS.md:163 は設置状態の正本を `.codex/hooks/README.md` とする。同じ内容が .codex/hooks/README.md:11、scripts/README.md:125、harness-files.txt:5-6、pointer:102 の括弧にある（再読済）
- 具体例: 守った = 発火を観測した日に .codex/hooks/README.md:11 だけを直す／破った = 他の 3 か所が古いまま残る。pointer の括弧は毎セッション読まれる
- 正本: .codex/hooks/README.md:11
- 修正: pointer:102 の括弧を消す。harness-files.txt:5-6 を 1 行に（−1）。scripts/README.md:125 の仕組みの説明を参照に
- 処置: **直した**（pointer 約 70 字減、harness-files −1 行、scripts/README ±0 行）

### B-05 クラウドの起動の報告と push が 2 か所ずつにある
- 事実: pointer:30 の「クラウド実行時は走らせず…」2 句と :72。pointer:74「締めの 5 で vault を push する」と :91「vault とこの repo の作業ブランチを push する」（再読済）
- 具体例: 守った = クラウドの扱いを 1 か所で直す／破った = :74 だけを読み、作業ブランチを push せずにスレッドを終える
- 正本: pointer の「クラウド実行時」の節
- 修正: :30 の 2 句と :91 を消し、:74 を両方の push に
- 処置: **一部直した**。:74 を「vault とこの repo の作業ブランチを push する」にして :91 と揃えた（食い違いは消えた）。:30 の「未処理は未確認」と :91 の文は pointer.test.mjs・cloud.test.mjs が固定する文（PR #7 とそれ以前の版の決めごと）なので残した（重なりは 2 か所のまま。消すならオーナーが試験ごと決める）

### B-10 Run 番号の前の pull --rebase は、作業ツリーが汚れていると赤になる
- 事実: pointer:75 の 2 か所の `git -C <vault> pull --rebase`。git は追跡中のファイルに未コミットの変更があると `pull --rebase` を拒む。pointer:88 は MASTER「現在地」を締めを待たずに書かせる（再読済）
- 具体例: 守った = 未コミットの変更が無い状態で pull する／破った = MASTER を書き直した直後の問いの止まりで、Run 行の前の pull が拒まれる
- 正本: pointer:75
- 修正: 2 か所を `pull --rebase --autostash` に（±0）
- 処置: **直した**（cloud.test.mjs の「pull --rebase」はそのまま含まれる）

### A-06 子への規約を持つ保存した workflow が review-due の一覧に無い
- 事実: scripts/design-docs.txt に `.claude/workflows/` が無い。promote-review-scan.js:64・:76 は子の約束（読むだけ）、:71 は拾う基準を持つ（再読済）
- 具体例: 守った = pick の子の拾う基準を変えた commit で review-due が 1 になる／破った = :71 を広げても 0 のまま版が出る
- 正本: 子への約束は backbone/prompts と同じ扱い
- 修正: design-docs.txt に `.claude/workflows/*.js` を 1 行（+1。review-due.test の期待も +1）
- 処置: **直した**（+1 行。review-due.test.mjs の期待の一覧に足した）

### B-06 クラウドのデータ越境の直し方が PROCESS §2.2 と違う
- 事実: pointer:77「plan に載った時点で止まり、「手元の Claude Code で回す」と報告する」。PROCESS.md:135-136「その task をローカルで動く格に切り替える。どちらを取るかは情報資産分類のルールに従う」（再読済）
- 具体例: 守った = 匿名化するかローカルで動く格に替える／破った = 手元の Claude Code（外部 API で動く格）が同じ原本を読み、越境が解けたと読む
- 正本: PROCESS §2.2
- 修正: pointer:77 を「止まって聞く（S2）。決め方は §2.2」に書き換え（±0）
- 処置: **直した**。「止まって聞く（S2）。「手元の Claude Code で回す」だけでは越境は解けない（手元も外部 API で動く格）。匿名化するかローカルで動く格にするかは §2.2 の分類に従う」（cloud.test.mjs が固定する「手元の Claude Code で回す」は文の中に残した）

### B-07 クラウドの止まり 3 つに S も reason も無い
- 事実: pointer:75「書く前に止まって聞く」、:77「plan に載った時点で止まり」、:78「止まって報告する」に S も reason も無い。PROCESS.md:957 は `none` を運用の漏れ、:654 の撤退条件 ③ が数える（再読済）
- 具体例: 守った = :78 の止まりを `reason env` で書く／破った = `reason none` にし、撤退条件を汚す
- 正本: PROCESS §11.1・§11.5
- 修正: :75 に（S5）、:77 に（S2）、:78 に（reason `env`）（±0）
- 処置: **直した**

### B-08 vault-search は手元でもプロジェクトの版が勝つ
- 事実: scripts/README.md:125「手元では同じ中身のユーザースコープと重なるだけ」。Claude Code は同じ名前の子の定義でプロジェクトの `.claude/agents/` を優先する（再読済）
- 具体例: 守った = vault-search を変える版で、手元に効くのは §2.4 を当てた後だと分かっている／破った = PC の写しを直して直ったと思い、repo の古い版が読まれ続ける
- 正本: harness-files.txt と APPLY_RELEASE §2.4
- 修正: 括弧を「手元でもこの repo の版が優先される。中身を変える版は APPLY_RELEASE §2.4 で入る」に（±0）
- 処置: **直した**

### B-09 版の前の review-due の対象に hook の設置の正本と配布の一覧が無い
- 事実: scripts/design-docs.txt:3-13 に `.codex/hooks/README.md` と `scripts/harness-files.txt` が無い。PROCESS.md:163 は前者を正本とする（再読済）
- 具体例: 守った = hook の置き方だけを変えた版で review-due が 1／破った = 0 のまま design-review を通らずに版になる
- 正本: PROCESS.md:163（R-10 と同じ理由）
- 修正: 2 行を足す（+2）
- 処置: **直した**（+2 行。review-due.test.mjs の期待に足した）

### A-03 「重い作業の前に `--disk`」がクラウドを除いていない
- 事実: PROCESS.md:938「重い作業…の前に `node <写し>/check-backbone.mjs --disk` で空きを測り」。pointer:72「背骨の確かめと pending-work は走らせない（写しが無い）」、:78「背骨の保守（check-backbone…）は手元で回す」（再読済）
- 具体例: 守った = クラウドは測らずに役を出し、「空きは未確認」と書く／破った = クラウドの controller が `<写し>` を探して確認点ごとに止まる
- 正本: pointer のクラウドの節（PROCESS:603 と同じ型）
- 修正: :938 の末尾に「写しの無いクラウドでは測らず、『空きは未確認』と書く」（±0）
- 処置: **直した**

### A-04 確認点ごとの `--disk` の測り直しを、守ったか破ったか残す行が無い
- 事実: PROCESS.md:938 の「重い作業」は並列の組を含む。§7 の見直し（:639）は「止めた件数と事故の件数」。§11.5 の `Parallel:`（:949）にもほかの行にも空きの値が無い（再読済）
- 具体例: 守った = 最後の確認の前に `--disk` を回して OK を見る／破った = 測らずに役 9 つを出す。どちらも ledger に差が出ない
- 正本: §7 の見直しの指標が数えられる形
- 修正: `Parallel:`・`Select:` の書式に「空き <GB>」を 1 項（±0）
- 処置: **直した**。§11.5 の `Parallel:`・`Select:` の書式の尻に ` — 空き <GB>`、§11.4 の :938 に「測った空きは `Parallel:`・`Select:` の行に書く」。spec・plan の確認点（`Select:` の無い所）は数え先が無いまま（代案の :938 の削除は spec §2.5 に触れるので取らない）

### A-05 「段 1〜4 は Agent／ultracode でも Agent」が 5 か所
- 事実: PROCESS.md:598「Workflow にしない」、:916-921 の表の道具の列、:937「ultracode が on でも段 1〜4 は Agent」、:702、DECISIONS.md:137（再読済）
- 具体例: 守った = 道具の線を変えるとき表と STD-L だけ直す／破った = 表だけ直して :598・:937 が古いまま残る
- 正本: §11.4 の表の列と STD-L
- 修正: :937 と :598 を表への参照に（約 40 字減）
- 処置: **オーナーに聞く**。spec §2.2 が 4 つの文をそれぞれ置くと決め、workflow-fanout.test.mjs も :598・:937 の文を固定する

### A-07 2 GB 未満のとき SKILL は fallback で読み続け、「オーナーに知らせる」が無い
- 事実: SKILL.md:65「`2 GB 未満` の行が出たら Workflow を呼ばず、4. の差分の fallback で読む（PROCESS §7）」。PROCESS.md:938「始めずにオーナーに知らせる」（再読済）
- 具体例: 守った = 「Workflow を止めた。差分を本体で読む」とオーナーに 1 行出す／破った = 黙って本体が大きな差分を読み、文脈が尽きる
- 正本: PROCESS §11.4
- 修正: SKILL.md:65 に「オーナーに知らせ」と参照先 §11.4（±0）
- 処置: **直した**。workflow-scan.test.mjs が固定する文はそのまま残し、後ろに「（空きの不足をオーナーに 1 行で知らせる。PROCESS §11.4）」を足した

### A-08 「このセッションが自分で拾う」「(b) はこのセッションが grep」が Workflow の子の仕事と重なる
- 事実: SKILL.md:52「このセッションが自分で拾う」、:54「差分を、Workflow の子に読ませる」。:74「他プロジェクトの LEARNINGS をこのセッションが grep で引いて確かめる」、promote-review-scan.js:82 は確かめの子が `others` を入れる（再読済）
- 具体例: 守った = Workflow の候補は `others` で (b) を判定し、本体は grep しない／破った = 本体が候補ごとに同じ grep をやり直し、Workflow で節約した文脈が戻る
- 正本: SKILL.md:54・:80（本体は差分を読まない）
- 修正: :52・:74 の書き換え（±0）
- 処置: **直した**。:52 は「差分は 2. の Workflow の子、印と持ち越しはこのセッション」、:74 は「Workflow の候補は `others` で数える。fallback で読んだ学びだけ、このセッションが grep」、:80 の材料の取り先に `others` を足した

### A-09 `agent <n>` を書けと言うが、戻り値にも手順にも数え方が無い
- 事実: SKILL.md:132「`<n>` はその回に Workflow が使った子の数」。promote-review-scan.js:106 は `return { candidates, failed, ranges: ranges.length }`（再読済）
- 具体例: 守った = 戻り値の数から `agent 40` と書く／破った = 範囲の数 17 を `agent 17` と書き、回ごとに数が揺れる
- 正本: 実装（数を持つのは workflow だけ）
- 修正: 戻り値に `agents`、SKILL の `<n>` を「戻り値の `agents`」に（±0）
- 処置: **直した**。戻り値に `agents: ranges.length + candidates.length`（pick は範囲ごと、check は候補ごと。戻らなかった子も数える）。SKILL は試験が固定する文の後ろに「数は戻り値の `agents`」。workflow-scan.test.mjs に `agents` を確かめる 1 行を足した

### A-10 STD-L の見直しの条件と入れ子の見直しの数え先が無い
- 事実: DECISIONS.md:139「その問いが plan 10 本で 3 回以上出たら」。問いは S1〜S6 に当たらず `Asked:` に書けず、`Workflow:`（:955）は呼んだときだけ。PROCESS.md:638「入れ子で止まった・深すぎた件数」も書く行が無い（再読済）
- 具体例: 守った = 問いのたびに 1 行残り、grep で数えられる／破った = 断られた問いが何も残らず、見直しの条件が永久に満たされない
- 正本: STD-L の条件を数えられる形にする
- 修正: `Workflow:` の行に「断られた — agent 0」を足す、:638 を下げるか削る
- 処置: **オーナーに聞く**。`Workflow:` の行の意味（呼んだら 1 行）と合格 (a) の数え先は spec §2.2、見直しの条件は §2.6、入れ子の深さの行は §2.4 が決めた。断られた問いを同じ行に入れると合格 (a) の数え方が変わる

### A-11 §9 の「Workflow は…入口」が 9.1「入口ファイル」・§11.4「オーナーの入口」と別の意味
- 事実: PROCESS.md:713「Workflow は Claude Code だけの入口（§11.4）」、:716「### 9.1 入口ファイル」。:937 の「入口」はオーナーが起動したスキル・保存した workflow・発言（再読済）
- 具体例: 守った = 「入口の手順」を promote-review の手順 2 と読む／破った = 9.1 と並べて読み、CLAUDE.md・AGENTS.md の話と取る
- 正本: §11.4:937 の意味
- 修正: :713 を「Workflow は Claude Code だけの道具（§11.4）。Workflow を呼ぶ手順は…」に（±0）
- 処置: **オーナーに聞く**。spec §2.2 が置いた文言で、workflow-fanout.test.mjs も「Workflow は Claude Code だけの入口（§11.4）」を固定する

### A-12 Claude Code でしか起動しないスキルに「Workflow が無いハーネス（Codex・OpenCode）」
- 事実: SKILL.md:30「起動: template で `claude --add-dir <vault>`」、:67「Workflow が無いハーネス（Codex・OpenCode）や、Workflow が使えないときは」（再読済）
- 具体例: 守った = fallback を「承認を断られた・空きの線」のときと読む／破った = Codex で promote-review を回せると読む
- 正本: SKILL.md:30（spec 合格 (c)「移植はしない」）
- 修正: :67 を「Workflow が使えないとき（承認を断られた・2. の空きの線）は」に
- 処置: **オーナーに聞く**。spec 合格 (c) が SKILL に「Workflow が無ければ同じ手順を子で順に回す」と書かせた文で、workflow-scan.test.mjs がこの文を固定する

### A-13 Claude Code の hook が「Mac は未検証」のまま
- 事実: .codex/hooks/README.md:11「Mac は未検証」。docs/TEMPLATE_LEARNINGS.md:366「4 ターン上限の hook が Workflow の子を数えるか | 成立」（2026-12-08、Mac）（再読済）
- 具体例: 守った = Mac の確かめを済みとして日付と証拠を書く／破った = 次のセッションが確かめをやり直すか、止まりの原因を取り違える
- 正本: TEMPLATE_LEARNINGS の P0 の答え
- 修正: .codex/hooks/README.md:11 を日付と出典に（±0）
- 処置: **直した**。同じ「Mac は未検証」が scripts/README.md の Mac の写しの命令のコメントにもあったので、そこも「2026-12-08 に発火を確かめた。マシンごとに発火確認を必ず行う」に

### B-11 自前の settings.json を持つ repo は、版ごとに「止める」の二択になる
- 事実: harness-files.txt:10 が `.claude/settings.json` を配る。APPLY_RELEASE.md:169 の「止める」は「template の版で置き換える／プロジェクトの版を残す」の二択（再読済）
- 具体例: 守った = 自前の許可の一覧を残したまま hook とマーケットプレイスのキーだけ足す／破った = 置き換えると自前の許可が消え、残すとクラウドの hook と superpowers が入らない
- 正本: APPLY_RELEASE §2.4
- 修正: :169 に settings.json だけの 3 つ目の答えを 1 文（+0〜1）
- 処置: **直した**（同じ行に 1 文、±0 行）

### B-12 同じ段に「ブランチで固定」と「`ref` はタグ」
- 事実: scripts/README.md:127「ブランチで版を固定する。同じ名前のタグは作らない」と同じ段の「`ref` はタグ」。cloud.test.mjs:46 の試験名「at the adapter version tag」（再読済）
- 具体例: 守った = 版の名前のブランチを作り `ref` にする／破った = 同じ名前のタグを作り ref を曖昧にする
- 正本: ブランチ（512071b の意図）
- 修正: 「`ref` は版の名前のブランチ」に。試験名の tag を branch に（±0）
- 処置: **直した**（試験名だけ変えた。中身の期待は変えていない）

### B-13 並列の phase の取り込みに §11.4 の検査 6 を引いている
- 事実: pointer:73「取り込んだ後の `verify.sh`（PROCESS §11.4 の検査 6）は main の CI か統合のスレッドが回す」。PROCESS.md:910 の検査 6 は並列の task の取り込み（再読済）
- 具体例: 守った = phase の取り込み後の verify を CI で回す／破った = phase の中の検査 6 まで CI に任せてよいと読む
- 正本: PROCESS §11.4
- 修正: 括弧を消す（±0）
- 処置: **直した**

### B-14 `<vault>` の定義にクラウドの場所が無い
- 事実: GLOSSARY.md:46 の `<vault>` は pending-work が出す場所だけ。pointer:11 はクラウドの場所を決める（再読済）
- 具体例: 守った = クラウドの `<vault>` を `/home/user/vault` とする／破った = pending-work の無いクラウドには `<vault>` が無いと読む
- 正本: pointer:11
- 修正: 定義に「クラウド実行時は pointer「vault の場所」」を足す（±0）
- 処置: **直した**

## 文書別の要約提案

| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| scripts/pointer.template.md | 112 | クラウドの判定と `<vault>` は :11 の 1 行／クラウドのことは節だけに置く／節の各止まりに S か reason／確認点の子と越境の扱いは PROCESS を指す | 約 130 字減（直した分）。:30・:91 の重なりは試験ごと決めれば −1 行と約 60 字 |
| PROCESS.md（観点 A の節） | 963 | §11.4 の表の道具の列が正本／Workflow はオーナーの入口からの読むだけの展開だけ・呼んだら `Workflow:`／§7 の 3 行／重い作業の前の `--disk`（クラウドは除く、値は `Parallel:`・`Select:`） | 0 行（A-05 を採れば約 40 字減） |
| .claude/skills/promote-review/SKILL.md | 156 | 手順 2 の書き出し→`--disk`→Workflow→戻り値（`others`・`agents`）→fallback／手順 6 の `Workflow:` の頭 | 0 行 |
| scripts/harness-files.txt | 16 | 1 行 1 パスの一覧／載せないものの注記／クラウド用は .codex/hooks/README.md を指す 1 行 | −1 行（直した） |
| scripts/README.md（hook・クラウド・ディスクの段） | 856 | 写した版の値で数える／クラウドの仕組みは .codex/hooks/README.md／superpowers-tp の版はブランチ | 0 行 |
| .codex/hooks/README.md | 103 | 基盤ごとの置き場と状態の表（クラウドの行の正本） | 0 行 |
| DECISIONS.md STD-L | 165 | 状況・決定・理由・見直しの条件 | 0 行 |
| .claude/workflows/promote-review-scan.js | 106 | 範囲で切る・pick→check・失敗の範囲・使った子の数 | +1 行（`agents` の注記） |

## 優先 3 件

オーナーの困りごと（判定が黙って崩れる・起動が止まる）に沿って並べた。

1. **B-03**（赤 × 毎セッション、未観測）: 次に手元で settings.json のある repo を開いたとき、`claude plugin list` が 1 つ・check-backbone が 0 かを見る。重なれば、そのマシンの全プロジェクトで起動が止まる。オーナーに聞く
2. **A-02・B-01**（沈黙 × 委譲時）: 上限は写した版の値で効く。手元は PC ごとの写し直し（CHANGELOG）、クラウドは最初のスレッドの controller が発火を確かめる。どちらも直した（文書）。写し直しは各マシンで行う
3. **A-05・A-10・A-11・A-12**（手間）: spec の決めたことに触れる 4 件。道具の線の重複（A-05）、見直しの数え先（A-10）、「入口」の二義（A-11）、SKILL のハーネス名（A-12）をまとめてオーナーに聞く

## 台帳の数

観点 A: 主題 21 / 重複 2 / 矛盾 6 / 観測不能 4 / 値の散在 1（冗長 1。A-08 は矛盾と重複の両方に数えた）
観点 B: 主題 24 / 重複 2 / 矛盾 7 / 観測不能 4 / 値の散在 0（ターン上限は PROCESS §7 と原本 3 つで一致）
前回（DESIGN_REVIEW_2026-11-26_v4.10.md の R-01〜R-17、-fix の N-1〜N-6。-fix2〜-fix4 は新規 0）23 件のうち、2 つの観点を合わせて 再現 1 / 解消 22 / 消失→再判定 0
- 再現 1: R-07（vault が決まらないときの止まりが pointer の 3 か所）。観点 A は B に渡し、観点 B が現物で再現を確かめた。クラウドで同じ形の重なり（B-05）が増えた。B-05 は :74 だけ直し、:30・:91 は残した
- 解消 22: v4.10 の fix〜fix4 の記録のとおり。R-10（review-due の一覧）は解消したが、同じ型の漏れが `.claude/workflows/`（A-06）と `.codex/hooks/README.md`・`scripts/harness-files.txt`（B-09）で出た。どちらも直した
- 観点 B だけで見ると R-02〜R-06 などは台帳に行が無い（消失）が、観点 A の台帳で解消を確かめたので、合わせた数では消失 0 とした
