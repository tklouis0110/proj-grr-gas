# design-review — v3.0.2（2026-09-22）

対象 HEAD: `a6542fb`。変更起点は `v3.0.1..HEAD`（8ファイル、72行追加・10行削除）。入口、契約、PROCESS、Pipeline、配布手順、関連ADRへ範囲を広げた。作業開始時の追跡ファイルに変更はなかった。

**確認済み指摘は9件。優先は、停止上限の受渡し、必須確認面の省略拒否、監査再利用の同一性確認。** 規約・実装の修正は行っていない。

読者は、入口＝全セッションの役割判定、PROCESS／MASTER／DECISIONS＝ARCHITECTの起動・起票・回収時、契約／EXECUTOR入口＝委譲時、Pipelineスキル／README＝Pipelineを起動する親、配布README＝環境を構築する人、として突合した。Workflow・生成器は規約の受渡しを確認するために読んだ。一般的なコードレビュー、外部vaultの規約、実機のhook・モデル提供状況は今回の検証対象に含めない。

使用スキル: [design-review](C:/Users/<ユーザー>/.codex/skills/design-review/SKILL.md)。repo内の同名スキルとSHA256が一致。

## 一覧

| ID | 種別 | リスク | 場所 | 一言 | 前回 ID |
|---|---|---|---|---|---|
| R-01 | 矛盾 | 沈黙×委譲時 | pointer.executor:32,53／PROCESS:479,486 | 停止上限の参照先をEXECUTORが読めない | 5-01の修正に伴う別問題 |
| R-02 | 矛盾 | 沈黙×委譲時 | PROCESS:660／workflow:44,152 | 必須確認面の省略が「なし」に変わる | 4-01の元の問題は解消、別の欠落 |
| R-03 | 矛盾 | 沈黙×委譲時 | PROCESS:652／workflow:105,115 | 入力・judge・環境が変わっても旧監査を再利用できる | 新規 |
| R-04 | 矛盾 | 赤×毎セッション（コミット時） | PROCESS:516,518 | チェックが全部正常でもコミット禁止になる | 新規 |
| R-05 | 矛盾 | 赤×委譲時（検査の初回設定） | verify.sh.template:19／契約:75 | 契約から検査を転記するとverify自身を呼ぶ | 4-12の元の問題は解消、別の矛盾 |
| R-06 | 矛盾 | 赤×委譲時（結果欄の更新後） | 契約:121／pipeline/README:104 | hashから結果欄を除く規約と全ファイルSHA256が衝突 | 新規 |
| R-07 | 矛盾・手順欠落 | 赤×稀（手動構築時） | POINTER_CLAUDE:40／new-project:91 | 手動配布だけtasks/が欠ける | 新規 |
| R-08 | 重複・冗長 | 手間×稀（構築・改訂時） | scripts/README:58,207／README:47 | 起動と手動構築の手順が重複している | 4-15の一部、2-15・3-13 |
| R-09 | 冗長・読者不一致 | 手間×稀（新規複製時） | LEARNINGS:62／new-project:66 | テンプレ自身の実ログが新規案件へコピーされる | 4-16の一部 |

「沈黙」は機械的に停止せず規約を外れ得ることを指す。R-01は、転記漏れを正しく検出すれば停止報告になるが、停止回数を推測すると反復を続ける。R-02・R-03はモックで制御フローを確認したもので、実モデルが必ず誤受理するという意味ではない。

## 指摘

### R-01 停止上限を参照化した結果、EXECUTORに値が届かない

- 事実: [pointer.executor:32](C:/Dev/GitHub/project_template/scripts/pointer.executor.template.md:32)は「PROCESS … は読まない」、[同:53](C:/Dev/GitHub/project_template/scripts/pointer.executor.template.md:53)は「失敗が PROCESS §7 の上限に達した」で停止するよう要求する。値は[PROCESS:486](C:/Dev/GitHub/project_template/PROCESS.md:486)の2回で、契約の提出条件欄に停止上限の明示欄はない。（再読済）
- 具体例: 守る場合＝親が契約§3に停止上限と出典を固定し、EXECUTORはその値で停止する。破る場合＝雛形の既存欄だけを埋めて渡し、EXECUTORが読めない§7を推測するか、転記漏れとして毎回差し戻す。
- 正本: PROCESS §2.2の読込境界と§7の値を維持する。v3.0.2の意図は二重管理の除去であり、実行側から必要な値を隠すことではない。短命な契約への転記は既に§2.2が認めている。
- 修正: [pointer.executor:53](C:/Dev/GitHub/project_template/scripts/pointer.executor.template.md:53)を「契約§3に固定された反復停止条件」に書き換え、[契約:52](C:/Dev/GitHub/project_template/tasks/_TEMPLATE.md:52)の既存欄に停止上限・出典を含める。[PROCESS:479](C:/Dev/GitHub/project_template/PROCESS.md:479)の「値を写さない」は管理文書の独立した写しを禁じるものとし、契約への派生転記を明確にする。既存3行の置換、**±0行**。上限に「達した」と「超えた」の境界も同時に統一する。

### R-02 requiredFacesの省略を「必須面なし」と扱ってしまう

- 事実: [PROCESS:660](C:/Dev/GitHub/project_template/PROCESS.md:660)は必須面を契約§6から機械的に渡すと定めるが、[Workflow:44](C:/Dev/GitHub/project_template/.claude/workflows/pipeline-workflow.js:44)は省略を許可し、[同:152](C:/Dev/GitHub/project_template/.claude/workflows/pipeline-workflow.js:152)は `t.requiredFaces || []` をEvalに渡す。（再読済）
- 具体例: 守る場合＝面がある契約はそのID配列を渡し、面がない契約も根拠を確認したうえで明示的に `[]` を渡す。破る場合＝親の転記漏れでプロパティを省略し、空配列を渡されたEvalが必須未確認ゼロとして完了する。
- 正本: CHANGELOG v3.0.1の「requiredFacesを必須」にする変更意図とPROCESS §10.3。実装側の省略許容を正本にしない。
- 修正: [Workflow:44](C:/Dev/GitHub/project_template/.claude/workflows/pipeline-workflow.js:44)で省略を拒否し、[同:152](C:/Dev/GitHub/project_template/.claude/workflows/pipeline-workflow.js:152)の暗黙の空配列を削除する。[README:123](C:/Dev/GitHub/project_template/pipeline/README.md:123)に「必須・なしも明示」を既存行の置換で記す。**±0行**。受渡し漏れを判別できる検査を既存の入力不備テストへ加える場合は**約+3行**、代わりに同README:128の引渡し説明の重複を統合する。
- 検証: `requiredFaces`を省いた入力でもモックは audit→implement→evaluate と進み、`stopped: ""`、Evalに渡った必須面は `[]` だった。明示配列の内容が契約と一致するかの確認は、これとは別に親の責務として残る。

### R-03 監査の再利用キーが契約hashだけになっている

- 事実: [PROCESS:652](C:/Dev/GitHub/project_template/PROCESS.md:652)の証拠再利用条件には対象hash・入力・環境・検査版の同一性がある。一方、[Workflow:105](C:/Dev/GitHub/project_template/.claude/workflows/pipeline-workflow.js:105)は結果に契約hashだけを保存し、[同:115](C:/Dev/GitHub/project_template/.claude/workflows/pipeline-workflow.js:115)はその一致と監査合格だけで再利用する。（再読済）
- 具体例: 守る場合＝契約と監査対象の入力・judge・環境が全て同じと確認できるときに再利用する。破る場合＝契約hashを据え置いたまま入力hash・judge hash・環境を差し替え、旧監査を渡すと再監査を省略できる。
- 正本: PROCESS §10.2の同一性条件。CHANGELOGの再監査削減の意図を保ちつつ、証拠が古くなる条件を除外する。入力変更が契約改訂を要する場合も、その違反を監査のスキップで見落とさない。
- 修正: [Workflow:105](C:/Dev/GitHub/project_template/.claude/workflows/pipeline-workflow.js:105)の保存情報と[同:115](C:/Dev/GitHub/project_template/.claude/workflows/pipeline-workflow.js:115)の比較条件を、監査対象全体の署名に置き換える。既存の入力・judge hashに環境の識別情報を加え、情報のない旧結果は再利用しない。**概算0〜+4行**。増える場合は[SKILL:40](C:/Dev/GitHub/project_template/pipeline/skills/pipeline-workflow/SKILL.md:40)、[README:125](C:/Dev/GitHub/project_template/pipeline/README.md:125)、[Workflow:109](C:/Dev/GitHub/project_template/.claude/workflows/pipeline-workflow.js:109)の重複説明を1正本への参照に統合する。
- 検証: 初回結果を `priorAudit` に渡し、入力・judge hashと環境文字列を変更したモックでは `auditReused: true`。呼ばれたのはimplementとevaluateだけだった。後段が不一致を検出する可能性はあり、この実験は最終成果物の正しさを判定していない。

### R-04 コミット前チェックの禁止条件が逆向き

- 事実: [PROCESS:516](C:/Dev/GitHub/project_template/PROCESS.md:516)は「1つでも該当したらコミットしない」とし、[同:518](C:/Dev/GitHub/project_template/PROCESS.md:518)の先頭項目は「既存テストが全て通る」。残りも正常であることを確認する項目になっている。（再読済）
- 具体例: 守るべき動作＝全項目が満たされたらコミットへ進む。現行文を字義どおり守る動作＝テストが全て通ったことを理由にコミットを止める。
- 正本: 同節冒頭の「整形→verify→目視→コミット」という順序と正常条件のチェックリスト。禁止条件の導入文が誤っている。
- 修正: [PROCESS:516](C:/Dev/GitHub/project_template/PROCESS.md:516)を「1つでも満たさなければコミットしない」に書き換える。**±0行**。

### R-05 verify雛形の転記元が自己呼出を指す

- 事実: [契約:75](C:/Dev/GitHub/project_template/tasks/_TEMPLATE.md:75)の受入コマンドは `bash scripts/verify.sh` 一本だが、[verify.sh.template:19](C:/Dev/GitHub/project_template/scripts/verify.sh.template:19)と[verify.ps1.template:18](C:/Dev/GitHub/project_template/scripts/verify.ps1.template:18)は「契約 §6 から転記して埋める」と指示する。（再読済）
- 具体例: 守る場合＝ARCHITECTがverifyのCHECKSにpytest等の実体を登録し、契約はverifyを呼ぶ。破る場合＝契約§6を字義どおりCHECKSに転記し、verify.shが自分自身を呼び続ける。
- 正本: PROCESS §5.3の「契約の受入入口はverify一本」と§9.2の「判定の実体はスクリプト」。雛形コメント側の転記方向を直す。
- 修正: [verify.sh.template:4](C:/Dev/GitHub/project_template/scripts/verify.sh.template:4), [同:19](C:/Dev/GitHub/project_template/scripts/verify.sh.template:19)と[verify.ps1.template:6](C:/Dev/GitHub/project_template/scripts/verify.ps1.template:6), [同:18](C:/Dev/GitHub/project_template/scripts/verify.ps1.template:18)を「契約が呼ぶ実体検査をARCHITECTが登録する」に書き換える。契約入口をCHECKSへ再登録しないことを同じ行に含め、**±0行**。
- 検証: 手順と雛形の静的突合で確認。再帰するスクリプトは実行していない。

### R-06 契約hashの対象範囲が二通りある

- 事実: [契約:121](C:/Dev/GitHub/project_template/tasks/_TEMPLATE.md:121)は「結果…契約 hash の対象外」、[PROCESS:677](C:/Dev/GitHub/project_template/PROCESS.md:677)も同じ規約だが、[pipeline/README:104](C:/Dev/GitHub/project_template/pipeline/README.md:104)は `contractHash` に「契約ファイルのSHA256」を指定する。（再読済）
- 具体例: 守る場合＝結果欄にdigest・差戻し履歴を追記しても、仕様部分が同じなら契約hashが変わらない。破る場合＝全ファイルをhashし、結果欄だけの更新で監査再利用が外れたり、保存済みhashとの照合が失敗したりする。
- 正本: v3.0の変更意図とPROCESS §10.5の「結果欄は契約hashの対象外」。契約内容が不変の差戻しで監査を再利用する意図にも合う。
- 修正: [README:97](C:/Dev/GitHub/project_template/pipeline/README.md:97), [同:104](C:/Dev/GitHub/project_template/pipeline/README.md:104)と[Workflow:83](C:/Dev/GitHub/project_template/.claude/workflows/pipeline-workflow.js:83)を、共通の契約hash算出入口へ参照化する。§9だけを除外し、その後に続く起票前チェックをどう扱うかも一意に定める。文書は既存行置換で**±0行**、算出helperは**概算+10〜20行**。増加の代わりにR-08の重複手順22行を削る。単にREADMEへ「§9を除く」と書き足すだけでは、各担当の独自実装が残る。
- 検証: 雛形の「Pipeline使用時」欄だけをメモリ上で変更すると、全ファイルSHA256は変わり、§9より前の内容は不変だった。現状に契約hashの共通算出機能があることは確認できなかった。

### R-07 手動構築ではタスク雛形が配布されない

- 事実: [POINTER_CLAUDE:40](C:/Dev/GitHub/project_template/POINTER_CLAUDE.md:40)からの手順はルートmdとコードrepo側の配布物だけを列挙する。自動生成は[new-project:91](C:/Dev/GitHub/project_template/scripts/new-project.ps1:91)から `tasks/` もvaultへコピーする。（再読済）
- 具体例: 守る場合＝手動構築でも `_TEMPLATE.md`・`_LEDGER.md`・`_archive/` が揃う。破る場合＝手順どおりルートmdだけをコピーして初回起票に進み、必読の `tasks/_TEMPLATE.md` が見つからない。
- 正本: 自動生成スクリプトの配布物と、PROCESSの契約起票フロー。手動構築は同じ成果物を作る代替手順である。
- 修正: [POINTER_CLAUDE:42](C:/Dev/GitHub/project_template/POINTER_CLAUDE.md:42)に `tasks/` もコピーする一文を同じ手順内で追加する。**+1行**。代わりにR-08でREADME側の重複した手動手順を削る。

### R-08 起動・手動構築の手順を参照化し切れていない

- 事実: [scripts/README:55](C:/Dev/GitHub/project_template/scripts/README.md:55)が起動コマンドの正本を宣言する一方、[同:207](C:/Dev/GitHub/project_template/scripts/README.md:207)に同じ2 OSの起動例が再掲される。手動構築も[README:47](C:/Dev/GitHub/project_template/README.md:47)と[POINTER_CLAUDE:40](C:/Dev/GitHub/project_template/POINTER_CLAUDE.md:40)の2本ある。（再読済）
- 具体例: 守る場合＝起動コマンド・手動配布手順を各1箇所直せば全導線が最新になる。破る場合＝片方だけを改訂し、同じ読者が入口によって異なる手順を受け取る。
- 正本: 起動はscripts/README「実行後にやること」、手動構築は既にREADMEが残りの配布を参照しているPOINTER_CLAUDE「手動で置く場合」。
- 修正: [scripts/README:207](C:/Dev/GitHub/project_template/scripts/README.md:207)からの16行を、正本へのリンクとプロファイルについての1行の計2行へ置換し**−14行**。[README:47](C:/Dev/GitHub/project_template/README.md:47)からの9行をリンク1行へ置換し**−8行**。合計**−22行**。R-07の欠落を直した正本へ誘導する。

### R-09 雛形に残った実ログが他プロジェクトの履歴になる

- 事実: [LEARNINGS:62](C:/Dev/GitHub/project_template/LEARNINGS.md:62)には2026-08-17のv2.1移行失敗の実ログがある。[new-project:66](C:/Dev/GitHub/project_template/scripts/new-project.ps1:66)の除外対象にLEARNINGSはなく、新しい案件へ本文ごとコピーされる。（再読済）
- 具体例: 守る場合＝新規案件のLEARNINGSは記入例から始まり、案件自身の観測を追記する。破る場合＝開始前のテンプレ移行失敗が案件の実績として混入し、出典を調べ直す必要が生じる。
- 正本: LEARNINGSの「このプロジェクトの学び」とREADMEの「テンプレ自身の記録は複製しないdocsへ」という用途分離。
- 修正: [LEARNINGS:62](C:/Dev/GitHub/project_template/LEARNINGS.md:62)からの実ログ6行をテンプレ管理記録へ移す。雛形**−6行**、管理記録**+6行**、総量**±0行**。履歴を捨てず、複製先の読者に不要な記録だけを配布対象から外す。

## 文書別の要約提案

行数はGit同梱の `wc -l` で取得した。骨子は各文書3〜5項目。削減は今回の具体的提案による見積りで、意味のある役割別の再掲や履歴は一律に削らない。表の減少を重ねて合算しない。

| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---:|---|---:|
| PROCESS.md | 681 | 役割・権限／契約と後退／受入とゲート／閾値／ハーネス運用 | 0、既存行の修正 |
| scripts/pointer.template.md | 79 | 役割判定／vaultと読む順／起動・締め | 0 |
| scripts/pointer.executor.template.md | 60 | 役割・読込境界／実装と報告／契約内の停止条件 | 0 |
| tasks/_TEMPLATE.md | 140 | 入出力・不変条件／受入と必須面／報告・結果 | 0、欄の置換 |
| pipeline/README.md | 136 | インストール／設定コマンド／Workflow入出力 | R-02・R-03で重複説明を数行統合 |
| pipeline/skills/pipeline-workflow/SKILL.md | 70 | 承認／ハーネス別起動／差戻しと回収 | R-03で参照化 |
| POINTER_CLAUDE.md | 87 | 2入口の意味／手動配布／pointerに置く情報 | −1（tasks追記） |
| scripts/README.md | 455 | 初期化／起動／PC別導入／保守手順 | 14 |
| README.md | 76 | 用途と入口／構築へのリンク／版管理 | 8 |
| START_HERE.md | 139 | 設計の記入順／生成物／開発・セッション導線 | 0 |
| MASTER.md | 118 | 文書索引／現在地／役割束縛へのリンク／未解決 | 0 |
| DECISIONS.md | 154 | 標準判断／個別ADR／ゲート記録 | 0、根拠を保存 |
| CLAUDE.md | 61 | モジュール入出力／実装注意／スコープ | 0 |
| tasks/_LEDGER.md | 53 | 指標定義／記録書式／実測行 | 0 |
| LEARNINGS.md | 82 | 学びの対象／追記書式／案件ログ | 配布対象から6 |
| scripts/verify.sh.template | 54 | 実体検査登録／実行／失敗出力と終了コード | 0、転記方向修正 |
| scripts/verify.ps1.template | 48 | 対話用入口／実体検査登録／終了コード | 0、転記方向修正 |
| .claude/agents/verify.md | 56 | 契約の入口／実行／結果だけ返す | 0、役割別配布は必要 |
| .codex/agents/verify.toml | 54 | 同上／sandbox／結果書式 | 0 |
| .claude/agents/pipeline-planner.md | 16 | 原本再導出／判別力確認／証拠返却 | 0 |
| .claude/agents/pipeline-implementer.md | 17 | 許可範囲／提出前検査／停止と返却 | 0 |
| .claude/agents/pipeline-evaluator.md | 18 | 独立照合／受入再実行／判定根拠 | 0 |
| .claude/skills/design-review/SKILL.md | 131 | 現物台帳／5検査／優先順位／再読・過去照合 | 0 |
| .codex/hooks/README.md | 52 | 基盤別状態／信頼・識別／発火確認 | 0 |
| CHANGELOG.md | 454 | 変更意図／版履歴／移行条件 | 0、履歴は削らない |
| pipeline/references/claude-workflow-port.md | 40 | 移植元／当時の判断／検証限界 | 0、履歴は削らない |

Workflow 178行、new-project 210行、preset.mjs 293行も受渡しを確認したが、要約目的で実装を圧縮する提案はしない。

## 優先 3 件

1. **R-01：停止上限を契約へ確実に届ける。** 直近の修正による問題で、反復超過と不要な後退報告の両方に効く。
2. **R-02：必須面の省略を入口で拒否する。** Evalを軽くする前提条件を守る。必須面を勝手に増やす必要はない。
3. **R-03：再利用する監査の対象を固定する。** 再監査を省く速度改善を保ち、証拠が古いときだけ監査へ戻す。

R-04は1行修正、R-08は計22行の削除で実施できるため、上の修正と同時に扱いやすい。

## 台帳の数

**主題37／台帳109行／重複1件／矛盾7件／観測不能0件／値の散在0件。** 別途、読者不一致の冗長1件（R-09）。各主題に「守る例・破る例」を置き、5検査を行った。ここでの数は確定指摘の数であり、単なる出現回数ではない。

同一論点の2回、再生成の3回、runの差戻し0〜2回、Codex上限1回は軸が違うため、数値矛盾に数えていない。hookのツール呼出回数とagentのmaxTurnsも単位が違う。閾値を参照できないR-01は矛盾に計上し、観測不能との二重計上はしていない。

作業台帳: [ledger.md](C:/Users/<ユーザー>/AppData/Local/Temp/design-review-a6542fb/ledger.md)。repo外の一時ファイルであり、コミット対象にしない。37主題には、指摘を採らなかった読込順・アーカイブ時期等の再判定理由も含む。

## 前回記録との照合

独立した台帳・初回判定・引用再読を終えてから過去記録を読んだ。比較単位は、直近の包括レビュー「第4回」の17件と、その後の「第5回」の4件、計21件。第1〜3回の重複した履歴はこの集計へ重ねていない。

**前回21件のうち、再現2／解消17／消失→再判定2。** 再現2件はいずれも前回指摘の一部。元の指摘の解消と、同じ主題で今回見つかった別の欠陥は区別する。

| 前回ID | 判定 | 現物での確認・今回の対応 |
|---|---|---|
| 4-01 | 解消 | 必須面はrequiredFaces、監査面は参考として分離された。省略許容は別問題R-02 |
| 4-02 | 解消 | PROCESS:658に証拠・提出物・候補hashの停止条件あり |
| 4-03 | 解消 | PROCESS §9.4に契約のコードrepoコピー運用はなく、入口はvaultを参照 |
| 4-04 | 解消 | 全体220行の上限に対し空雛形140行 |
| 4-05 | 解消 | pointer:58、契約:119で確定時のhandoff削除へ統一 |
| 4-06 | 解消 | Workflow:39がfast/agentic以外を拒否、既存テストも通過 |
| 4-07 | 解消（規約） | SKILL:48にL2は3 worktree/runと明記。実機の実施保証までは未検証 |
| 4-08 | 解消 | README:109でartifactsをreturned配下の必須物と定義 |
| 4-09 | 消失→再判定 | PROCESS:644は起票・回収・再委譲時の読込入口であり、要約にも実行時の役割がある。前回の一律7行削減は今回採用しない |
| 4-10 | 解消（文書内） | 書式区分はMASTER:42へ。PROCESS:23が雛形repoの実体を明示。外部vaultの配置までは調べていない |
| 4-11 | 解消 | PROCESS:487–488に同一issue上限とmaxTurns正本の参照あり |
| 4-12 | 解消 | ps1は人の入口、契約指定時のみ使用へ統一。転記元の循環は別問題R-05 |
| 4-13 | 解消 | 既存の参照整合テスト4件が通過 |
| 4-14 | 解消 | PROCESS:473はDECISIONSのG-001書式を参照するのみ |
| 4-15 | 再現（一部） | 手動手順2本が残る。R-08へ。生成物一覧など用途が異なる再掲は一律削除しない |
| 4-16 | 再現（一部） | LEARNINGS:62の実ログが残りコピーされる。消失候補から現物台帳へ戻しR-09。静的template_versionの古さは生成時刻印と区別 |
| 4-17 | 消失→再判定 | README:30が互換用途を明示。既知Workflowだけの変換は意図された機能で、利用廃止の根拠なく削除を推奨しない |
| 5-01 | 解消（元指摘） | pointerの2回・50%の写しはなくなった。その修正で値が届かなくなった別問題がR-01 |
| 5-02 | 解消 | README:130にINCOMPLETEの完了条件が列挙される |
| 5-03 | 解消 | README:131とSKILL:58に全監査先行・1件失敗で全停止が明記される |
| 5-04 | 解消 | SKILL:58にタスク内直列／タスク間条件付き並列が明記される |

## 検証記録

- `node --test pipeline/test/preset.test.mjs pipeline/test/workflow.test.mjs pipeline/test/refs.test.mjs`：**21/21 PASS**。
- 補助モック：必須面省略の空配列化、入力・judge・環境変更後の監査再利用を確認。agentは起動せず固定応答で検査した。
- hashの補助確認：結果欄だけの変更で全ファイルSHA256が変わることを確認。
- [再現用スクリプト](C:/Users/<ユーザー>/AppData/Local/Temp/design-review-a6542fb/probe.mjs)／[出力](C:/Users/<ユーザー>/AppData/Local/Temp/design-review-a6542fb/probe-output.json)。一時ファイルのため永続保存は保証しない。
- サブエージェントは使っていない。今回のレビューにexecutor宣言付きタスク契約はない。
- このレビューで追加したrepo内の成果物は本書のみ。指摘対象の規約・実装は未変更。
