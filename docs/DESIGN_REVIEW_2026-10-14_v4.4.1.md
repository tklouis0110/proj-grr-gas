---
title: design-review — v4.4.1 実装（ハーネスの配布物と既知の課題）
created: 2026-10-15
target: branch v4.4.1、pre-v4.4.1..7a0ca1b（scripts/harness-files.txt・new-project.ps1・APPLY_RELEASE §2.4・scripts/README・.codex/hooks/README・PROCESS・pointer・DECISIONS・MIGRATE_v4・README・START_HERE・ARCHITECTURE・CHANGELOG・テスト）
reviewer: claude-opus-5-5 × 3（文脈を持たない子を dispatching-parallel-agents で同時に。SDD の最終レビュー・design-review A〔template の文書どうし〕・B〔4 つのコード repo に当てて実行できるか〕）
related: docs/DESIGN_REVIEW_2026-10-14_v4.4.1-spec.md（spec の design-review。A が手順 8 で照合）、docs/superpowers/plans/2026-10-14-v4.4.1-harness-distribution.md
---

# design-review — v4.4.1 実装

3 本は R1 で同時に走らせた（どれも読むだけ）。所見は同じ数か所に集まったので、束ねて 1 回の fix wave（W1〜W35、1e5fa34）にした（SDD の最終レビューの手順）。fix wave の再レビューで残った 1 行の直しは X1〜X8（39ac106）で閉じた（下の「fix wave の再レビューと残りの直し」）。
指示書は本書の付録 1〜4 に写し（3・4 は Task 2・Task 5 の fix round の指示書）（SDD の作業フォルダは片付けた）、ledger（docs/superpowers/plans/2026-10-14-v4.4.1-harness-distribution.ledger.md）に Ruling と結果を残した。

## 採否（controller、2026-10-15）

最終レビュー: Ready to merge = With fixes（Critical 0、Important 2、Minor 7、deferred minor の triage で「merge の前に直す」1 = I-1）。A 11 件・B 7 件。
採る: 最終 I-1・I-2・M-1・M-2・M-4・M-5・M-7、A の IA-01〜11、B の IB-01〜03・IB-04 の (1)(2)・IB-05〜07（重なりを束ねて W1〜W35）。
次の版へ: 最終 M-3（分ける block を §1 に移す。構成の変更で、読む順が変わる）・M-6（repo ごとの ④ の記録の置き場。当面は MASTER §6 の 6-2 と ADR）・IB-04 の (3)（hook の README の `dir %TEMP%` の書き方）。最終レビューの triage で「待てる」とした deferred minor も次の版へ（HANDOFF の 2026-10-15 の追記）。
既存の assert を 2 か所変えた（apply.test の commit の後の確かめの句、known.test の pointer の文）。守る文そのものを W5・W18 で変えたためで、守る中身は新しい assert が持つ。

| 束 | 所見 | 直し（fix wave） |
|---|---|---|
| ④ の Codex のセル（判定語で始め、0.162.1 の ①〜④、確かめ方） | 最終 I-1・IA-02・IA-10・IB-01・IB-04 (1)(2) | W10・W11・W25・W26・W28・W34 |
| §2.4 の 6 の条件（ps1 だけの差し替え） | 最終 I-2・IA-03 | W6・W24 |
| 「止める」の語と止めた後の進め方 | 最終 M-1・IB-05 | W3・W32 |
| 分ける block と commit の後の確かめが黙って通る | IB-02 | W2・W4・W5・W32 |
| §4 の 3 から確かめを指す | 最終 M-2 | W7 |
| 戻し方の 1 で足したパスを見分ける | 最終 M-4・IB-07 | W8・W32 |
| verify を並行させる条件の grep | IB-03 | W1・W32 |
| 一覧の行の形 | IB-06 | W35 |
| 「④ 未」を新規複製の MASTER にも | IA-01 | W14・W29・W34 |
| 「節目」の言い方の残り（PROCESS・v4.4 spec） | 最終 M-7・IA-04・IA-05 | W15・W16・W23・W31・W33 |
| spec・plan の作成中の問い | IA-06 | W17・W18・W27・W30・W33 |
| 一覧を指す（README・scripts/README） | IA-07 | W12・W20・W34 |
| MIGRATE_v4 の変数 | 最終 M-5・IA-08 | W19 |
| 版の状態の置き場 | IA-09 | W13 |
| 一覧の中身の写し | IA-11 | W9・W21・W22 |

## 最終レビュー（SDD、opus）の要約

Ready to merge = With fixes。Critical 0。
実走: §2.4 の分ける block を ERP 相当（verify.md は「残す」）と gantt 相当（hook 2 本は「置き換える」）で、手順 3・4 を `core.autocrlf=true` の repo で、new-project.ps1 を Windows PowerShell 5.1 で（正常と、一覧のファイルを 1 本消した template）— すべて期待どおり。
- Important 1: 適用条件表の Codex 列が「成立」「**可**」で書き始め、0.162.1 で未観測が末尾（Task 3 の Ruling の件。→ W10・W11）
- Important 2: APPLY_RELEASE §2.4 の 6 が hooks.json を書いたときだけ ④ の確認を求め、ps1 だけの差し替えでハッシュの信頼が黙って外れても抜ける（→ W6）
- Minor 1〜7: 「止める」の語（→ W3）・§4 の 3 から確かめを指す（→ W7）・分ける block の置き場（次の版）・戻し方の `--name-only`（→ W8）・MIGRATE_v4 の変数（→ W19）・repo ごとの ④ の記録（次の版）・PROCESS の「節目」（→ W15・W16）
- 判定しなかったもの: 0.162.1 の信頼のハッシュが ps1 の改行（LF と CRLF）を含むか（オーナーが ④ を確かめるときに見る。HANDOFF に書いた）、Codex app の作業ツリーからの起動で相対パスの hook が効くか（spec の Ruling 6）

## fix wave の再レビュー（opus）と残りの直し

再レビュー（7a0ca1b..1e5fa34）: 16 件のうち 14 件 ADDRESSED。
- NOT ADDRESSED 2: IA-07 の START_HERE:39-41、IA-11 の APPLY_RELEASE:152（どちらも controller の brief が落とした箇所。実装者は brief のとおり）
- fix で入ったもの: Important 1（MIGRATE_v4:220 の条件が hooks.json だけで、§2.4 の 6 より狭い。手で置いた v3 の repo を移すと置き換えになり、確かめが抜ける）、Minor 3（CHANGELOG v4.4.1-3 の当てる先に §11.2 が無い／v4.4.1-1 の内容に Run 行の書式の追記が無い／v4.4.1 spec §2.3 の 2・4 が APPLY_RELEASE と食い違う）
- 範囲外 2: hook の README の「発火の確認」にシェルのコマンドの段が無い／scripts/README の Codex の ①〜③ の「成立」に版の注記が無い
- CHANGELOG の当て札の確かめる行（4 列目）と件数は 7a0ca1b と 1e5fa34 で一致

controller の裁定: 残りの 6 件と範囲外の 1 件目を X1〜X8 で直した（どれも 1 行の文の置き換えとテストの追加。確かめは grep と全検査）。範囲外の 2 件目は次の版へ（判定は SDD 適用のセルで「不可」に決まり、①〜③ の観測の版が記録に無いので注記の文を今は書けない）。

## design-review A（実装）— 観点 A: template の文書どうしの整合

対象: `C:\Dev\GitHub\project_template\.claude\worktrees\v4.4.1`（`pre-v4.4.1..HEAD`、22 ファイル）。読み取りだけで進めました。`node --test "scripts/test/*.test.mjs"` は 72/72 が緑です。台帳は scratchpad に作り、終わってから消しました。作業ツリーはきれいなままです。

テストが緑でも、下の IA-04・05・07 は残っています。readme.test・known.test は新しい語が入ったかと、名前を挙げた古い語が無いかだけを見ます。そのため、テストが挙げていない古い言い方や列挙は検査に掛かりません。

### 一覧
| ID | 種別 | リスク | 場所 | 一言 | 前回 ID |
|---|---|---|---|---|---|
| IA-01 | 矛盾（規約の前提を別の経路が壊す） | 沈黙×委譲時 | APPLY_RELEASE:186 ／ new-project.ps1:173・scripts/README:48-53・POINTER_CLAUDE:43-46・MIGRATE_v4:220 | 「Codex の ④ の確認: 未」を継続セッションに残すのが APPLY_RELEASE の経路だけ。新規・手動・MIGRATE で作った repo には何も残らない | B-04（一部再現）・A-01 |
| IA-02 | 矛盾 | 沈黙×委譲時 | scripts/README:181・CHANGELOG:22 ／ scripts/README:218・:237 | 版が 0.162.1 に変わったので、規則では ①〜④ をすべて試し直す。適用表と CHANGELOG は ④ だけを止めている | B-03（一部再現） |
| IA-03 | 矛盾（根拠と規約） | 沈黙×稀 | APPLY_RELEASE:185 ／ CHANGELOG:46・:19 | §2.4 の 6 は hooks.json を足した・置き換えたときだけ走る。ps1 だけを置き換えた repo では `/hooks` の確かめが走らない | 新規 |
| IA-04 | 矛盾 | 手間×委譲時 | PROCESS:689・:730 ／ :703・:486 | §11.1 の「不要」の行と §11.2 の 3 の見出しが「節目」のまま。同じ表の「事後」の行は直してある | A-12 の隣の行（A-12 自体は解消） |
| IA-05 | 矛盾 | 手間×稀 | specs/2026-10-13-run-length-design.md:182-183 ／ PROCESS:688 | v4.4 の spec §2.0 の表が「次の節目で見せる」のまま。古い文の直しは §2.2〜§2.4 の 6 か所だけだった | 新規（A-11 の範囲の外） |
| IA-06 | 観測不能 | 手間×稀 | pointer:23 ／ PROCESS:806-807 | spec・plan を書いている間の問いは、Run 行の plan 欄に書く名前が無い。継続セッションの拾い方に掛からない | 新規（B-05 の直しの外の穴） |
| IA-07 | 矛盾（例示が規約に違反） | 手間×稀 | README:39-40・scripts/README:333 ／ harness-files.txt:3 | README の「生成されるもの」が一覧を指さず、Codex の hook も抜けている | A-02（一部再現） |
| IA-08 | 矛盾 | 手間×稀 | MIGRATE_v4:217-220 ／ APPLY_RELEASE:161-162 | S3 の 4 に規則が 2 つ並ぶ。足した 1 文が指す §2.4 の分け方は `<前の版>` を使うが、MIGRATE ではそれが決まらない | A-02 の採否（MIGRATE は 1 文だけ）の結果 |
| IA-09 | 重複・値の散在 | 手間×稀 | .codex/hooks/README:12 ／ scripts/README:179・:237 | Codex の版の状態（0.154.0 で成立・0.162.1 で未観測）を 2 か所に書いている。版を上げたときの記録先の表は hooks README を含まない | 新規 |
| IA-10 | 観測不能 | 手間×稀 | APPLY_RELEASE:185・scripts/README:179 ／ .codex/hooks.json:5 | ④ の確かめで、子に何をさせるかが無い。matcher に当たるツールを使わない子ではカウンタが増えない | 新規 |
| IA-11 | 重複 | 手間×稀 | scripts/README:40・START_HERE:103・ARCHITECTURE:57・APPLY_RELEASE:152 ／ harness-files.txt:3 | 一覧の中身（3 分類）を括弧書きで 4 か所に写している | A-02 |

### 指摘

#### IA-01 「Codex の ④ の確認: 未」を残すのが APPLY_RELEASE の経路だけ
- 事実: APPLY_RELEASE.md:186「確かめるまで、その repo では Codex で SDD を使わない。MASTER「未解決事項」（継続セッションが読む）・ADR・停止の報告に「Codex の ④ の確認: 未」と書き」。これに対し new-project.ps1:173 は `Write-Host "   Codex: before SDD, check the turn-cap hook in THIS repo (...)"` の表示 1 行だけ。scripts/README.md:48-53（実行後にやること）・POINTER_CLAUDE.md:43-46・MIGRATE_v4.md:220 は ④ の確かめも記録も持たず、PROCESS.md:83 の委譲の 4 条件にもハーネスの適用可否は無い（再読済）
- 具体例: 守った場合 — ERP に v4.4.1 を当てると MASTER §6 に「未」が残り、次の Codex セッションはそれを読んで SDD を出さない。破った場合 — new-project で作った repo では、G2 を通るまでの数週間で表示 1 行は忘れられる。Codex セッションは §2.1 の 4 条件だけで SDD を回し、0.162.1 で hook が発火しなければ上限なしで子が走る（906 ターン・38.7M の型）
- 正本: APPLY_RELEASE §2.4 の 6 の形（MASTER §6 に「未」を書く）。spec §2.3 の 6 が「継続セッションが読む」置き場として決めたため
- 修正: MASTER.md:121 の後に「- 6-2 Codex の ④ の確認: 未（Codex で SDD を出す前に、オーナーがこの repo の直下で project_template の scripts/README『ハーネスの SDD 適用条件』④ を確かめて閉じる。Codex を使わないなら閉じる）」を追加（+1）。代わりに new-project.ps1:173 を削除（−1。harness.test:26 も外す）。MIGRATE_v4:220 は IA-08 で書き換える。計 −1

#### IA-02 0.162.1 では規則上 ①〜④ をすべて試すのに、適用表と CHANGELOG は ④ だけを止めている
- 事実: scripts/README.md:218「試験を通るまで、変わったものは「未観測」として扱う」。:237 はハーネス本体の版上げで「①〜④ を固定課題で 1 周」とする。一方 :181 は「0.162.1 では ④ を確かめるまで不可」、CHANGELOG.md:22 は「Codex の ④ を codex-cli 0.162.1 で確かめる（…「ベンダー更新への追従」）」。Codex 列の ①〜③（:176-178）は版の注記なしで「成立」（再読済）
- 具体例: 守った場合 — オーナーが固定課題で ①〜④ を 1 周し、版表を 0.162.1 にしてから可にする。破った場合 — ERP で ④ だけを確かめ（a- が増えた）、表の条件が外れたとして Codex SDD を回す。0.162.1 で ②（spawn_agent のモデル引数）が変わっていても赤にならない
- 正本: scripts/README:218・:237。spec §5 は「scripts/README:204 の規則どおり」をこの判断の根拠に挙げ、§6 は ①〜④ の固定課題を範囲外の宿題として残しているので、記録された意図は ①〜④
- 修正: scripts/README:181「0.162.1 では ④ を確かめるまで不可」→「0.162.1 では本書『ベンダー更新への追従』の ①〜④ を通るまで不可」（書き換え ±0）。CHANGELOG:22「Codex の ④ を」→「Codex の ①〜④ を固定課題で」（±0）

#### IA-03 §2.4 の 6 は hooks.json のときだけ走る。ps1 だけの置き換えでは /hooks を見ない
- 事実: APPLY_RELEASE.md:185「`.codex/hooks.json` を足した・置き換えた repo では」。一方 CHANGELOG.md:46（v4.4 は ps1 だけを変えた）は「ハッシュで登録するマシンでは差し替えで黙って外れる」と書き、CHANGELOG.md:19 は「v4.4 の…Codex の行…は、v4.4.1 では APPLY_RELEASE §2.4 が行う」とする。git では hooks.json が v4.0〜v4.4 で同じ blob（80e0acb）、ps1 は v4.4 で ef6419b→1603a1e に変わった。spec 2026-10-14:56「config.toml には…trusted_hash が今はある」（再読済）
- 具体例: 守った場合 — v4.4.1 の gantt は hooks.json（86d91ac）も置き換えるので 6 が走る。破った場合 — v4.4.1 の new-project で作った repo に、ps1 だけを変える次の版を当てる。hooks.json は「同じ」に分かれて 6 が走らない。ハッシュを登録しているこの PC では信頼が黙って外れ、上限が掛からない
- 正本: CHANGELOG:46 と .codex/hooks/README:68「ハッシュ登録で運用しているマシンでは再承認が要る」。CHANGELOG:19 が v4.4 の Codex の行を §2.4 に引き継ぐと記録しているため
- 修正: APPLY_RELEASE:185 →「`.codex/hooks.json` か `.codex/hooks/subagent-turn-cap.ps1` を足した・置き換えた repo では」（±0）。spec 2026-10-14:106 も同じに（±0）

#### IA-04 PROCESS §11 に「節目の一覧で見せる」が残る
- 事実: PROCESS.md:689（不要の行）「`Ruling:` を残して節目の一覧で見せる」。同じ件を :703（Q2）は「次の止まりでまとめて見せる」、:730 は見出し「**節目にまとめる**」・本文「次の止まりで一覧にして出す」、:486 は「それより前に別の理由で止まったら…その止まりで出す」と書く（再読済）
- 具体例: 守った場合 — 問いの止まりで、それまでの Q2 の Ruling を一覧に添える（pointer:58）。破った場合 — §11.1 の表を読んだ controller が Q2 の Ruling を節目まで持ち、問いの止まりで出さない
- 正本: PROCESS:486 と :703。既知の課題 3（CHANGELOG:80）が「それより前の止まりで出す」にそろえると記録しているため
- 修正: PROCESS:689「節目の一覧で見せる」→「次の止まり（遅くとも節目）の一覧で見せる」（±0）。:730「節目にまとめる」→「次の止まりにまとめる」（±0）。当て札 v4.4.1-3（CHANGELOG:32）の内容に同じ 2 か所を足す（行内 ±0）。known.test:25 の「無いこと」を確かめる語に「節目の一覧で見せる」を足す（±0）

#### IA-05 v4.4 の spec §2.0 の表が古い言い方のまま
- 事実: specs/2026-10-13-run-length-design.md:182「**事後**（形にしてから、次の節目で見せる）…節目でまとめて見せる」、:183「節目の一覧で見せる」。PROCESS.md:688 は「次の止まりで見せる。遅くとも節目」。直した範囲は spec 2026-10-14:136 の「§2.2〜§2.4 の 6 か所」で、理由は CHANGELOG.md:82「正は PROCESS §6.6・§11.5」（再読済）
- 具体例: 守った場合 — spec のどこを引いても PROCESS と同じ言い方になる。破った場合 — 次の版の spec を書く子が §2.0 を引き、v4.4.1 で直した言い方に戻す
- 正本: PROCESS §11.1:688（CHANGELOG:82 の理由がそのまま当てはまる）
- 修正: spec:182・:183・:206 を IA-04 と同じ言い方に書き換え（±0）。known.test:33 の語に「次の節目で見せる」を足す（±0）

#### IA-06 spec・plan を書いている間の問いが、次のセッションに拾われない
- 事実: pointer.template.md:23「自分の phase の plan を `plan` 欄に持つ最後の Run 行の一言が `問い: ` で始まり」。PROCESS.md:806 の Run 行は `plan <plan 名>` が必須で、:807 の Asked の置き場は「spec・plan の作成中の質問も」（再読済）
- 具体例: 守った場合 — plan を実行している間の問いは、plan 欄に plan 名があるので次のセッションが拾う。破った場合 — spec を書いている途中の S3 の問いでセッションが切れると、plan 欄に書く名前も「自分の phase」も無いので拾われない
- 正本: PROCESS:807（作成中の問いも _RUNS.md に置く）。拾う側をこの書式に合わせる
- 修正: PROCESS:806 の書式の後ろに「（spec・plan の作成中は plan 欄に spec のファイル名）」（行内 ±0）。pointer:23「自分の phase の plan を」→「自分の phase の plan（作成中はその spec）を」（±0）

#### IA-07 一覧を指していない配布物の列挙が残る
- 事実: README.md:39-40「`scripts\verify.*` ／ verify サブエージェント ／ OpenCode の格ごとの agent ／ pointer」（Codex の hook が無く、一覧を指していない）。harness-files.txt:3「ほかの文書はこの一覧を指し、写さない」。scripts/README.md:333 は「`.codex/agents/verify.toml`（スクリプトが配置）」と、置くものを new-project だけにしている（再読済）
- 具体例: 守った場合 — START_HERE:103 と ARCHITECTURE:57 は一覧を指している。破った場合 — README を読んだ人が「Codex の hook は new-project では入らない」と読み、手で写す
- 正本: harness-files.txt:3 と spec §2.4
- 修正: README:39-40 の「verify サブエージェント ／ OpenCode の格ごとの agent」→「配布物の一覧 `scripts/harness-files.txt` のファイル」（±0）。scripts/README:333「（スクリプトが配置）」→「（配布物の一覧 `scripts/harness-files.txt`）」（±0）

#### IA-08 MIGRATE_v4 S3 の 4 の 2 つの規則と、§2.4 の `<前の版>`
- 事実: MIGRATE_v4.md:217-220 には「`<src>` の版を土台にし…差だけを足す」と「v4.4.1 以降は…APPLY_RELEASE §2.4 の分け方（足す・置き換える・残す・止める）に従う」が並ぶ。APPLY_RELEASE.md:161-162 の残す・止めるは `<前の版>`・`<版>`（タグ）で決まるが、MIGRATE は `<src>`（main の commit。:24-25）しか持たない（再読済）
- 具体例: 守った場合 — APPLY_RELEASE で v4.4.1 を当てる（`<前の版>` = v4.4）。破った場合 — v3 のプロジェクトを移す controller は `<前の版>` が無いので「残す／止める」を決められず、§0.4 で止まる。あるいは :217 の「差を足す」と :220 の「残す」のどちらかを推測で選ぶ。§2.4 の 6（④）も指していない
- 正本: MIGRATE の `<src>` の取り方。前回の採否「MIGRATE_v4 は…1 文を足すだけ」が記録された意図なので、§2.4 からは 6 だけを借りる
- 修正: :219 を削除（−1。一覧が OpenCode の agent を含む）。:220 →「v4.4.1 以降は、配布物の一覧 `scripts/harness-files.txt` の各パスを `<src>` から写す（verify の 2 つは上のとおり差を足す）。`.codex/hooks.json` を足したら APPLY_RELEASE §2.4 の 6」（±0）

#### IA-09 Codex の版の状態を 2 か所に書いている
- 事実: .codex/hooks/README.md:12「**稼働**（…codex-cli 0.154.0 で…）。**codex-cli 0.162.1 では未観測**」。scripts/README.md:179 も同じ版の状態を書く。:237 のハーネス本体の記録先は「本節の版表、適用条件表の日付、docs/TEMPLATE_LEARNINGS.md」で、hooks README を含まない。PROCESS.md:160 は設置状態の正を hooks README に、:579 は適用可否の正を scripts/README に置く（再読済）
- 具体例: 守った場合 — 0.162.1 を確かめて版表と ④ を直せば、hooks README は ④ を指すだけなので古くならない。破った場合 — 記録先の表どおりに直すと、hooks README の「0.162.1 では未観測」が残る
- 正本: scripts/README ④（PROCESS:579 が適用可否の正をここに置き、記録先の表もここ）
- 修正: .codex/hooks/README:12 の状態の欄 →「**稼働**（`$Enforce = $true`。成立は repo ごと・版ごとに `scripts/README.md`「ハーネスの SDD 適用条件」④。証拠と経緯は下の ①②）」（±0。readme.test:22 が見る「**稼働**（`$Enforce = $true`。」は残る）

#### IA-10 ④ の確かめで、子に何をさせるかが書かれていない
- 事実: APPLY_RELEASE.md:185「子を 1 本出して `%TEMP%\codex-subagent-cap\a-<agent_id>` が増えるかを確かめる」。.codex/hooks.json:5 は `"matcher": "Bash|Write|Edit|Shell"`。.codex/hooks/README.md:65 は 2026-09-22 に発火しなかった理由を「matcher（`Bash|…`）に当たるツールを使わなかったため」としている（再読済）
- 具体例: 守った場合 — 子に `git status` を 1 回打たせると a- が増える。破った場合 — 子に要約だけを頼むと、シェルを使わずに答えて a- が増えない。正しく動いていても「未」が続く
- 正本: .codex/hooks/README ②（実測）
- 修正: APPLY_RELEASE:185 と scripts/README:179 の「子を 1 本出して」→「子を 1 本出してシェルのコマンドを 1 回打たせ」（±0）

#### IA-11 一覧の中身（3 分類）を 4 か所に写している
- 事実: scripts/README.md:40〔verify 定義・Codex のターン上限 hook・OpenCode の格ごとの agent〕。同じ 3 分類が START_HERE.md:103、ARCHITECTURE.md:57、APPLY_RELEASE.md:152 にもある。harness-files.txt:3 は「写さない」（再読済）
- 具体例: 守った場合 — 一覧に 1 行足すと new-project と §2.4 がそのまま追従する。破った場合 — 別の分類を足しても、4 か所の括弧書きは 3 分類のまま残る（A-02 と同じ形）
- 正本: harness-files.txt:3
- 修正: scripts/README:40・START_HERE:103・ARCHITECTURE:57 の括弧書きを削除（各 ±0 行で字数が減る）。CHANGELOG:16 は記録なので残す

### 文書別の要約提案
| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| PROCESS.md | 820 | §6.6 の節目／§11.1 の基準と確認の時点／§11.2 の資格と見せ時／§11.5 の行の書式 | 0（IA-04 は書き換えだけ） |
| scripts/pointer.template.md | 97 | 読む順と未決の問いの拾い方／問いの止まり／締め 1〜6 | 0 |
| DECISIONS.md | 157 | STD-I の注記 1 行 | 0 |
| docs/APPLY_RELEASE.md | 285 | §2.4: 一覧を版から読む → 分ける block → 書く → add し commit から確かめる → ADR → ④ と MASTER の「未」 | −1（:153 の 2 文目は CHANGELOG:26 と同じ趣旨） |
| scripts/README.md | 534 | ④ と SDD 適用（repo ごと・版ごと）／ターン上限 hook（マシンごと＝Claude Code・OpenCode、repo ごと＝Codex は一覧）／ベンダー更新の試験 | 0 |
| .codex/hooks/README.md | 103 | 基盤ごとの置き場／① 信頼（/hooks）／② 判別子／発火の確認 | −15（:24-28 と :47-56 の 2026-09-22 の未観測の追記は、:30-35 と :58-69 で置き換わった。履歴は git と TEMPLATE_LEARNINGS に残る） |
| START_HERE.md／POINTER_CLAUDE.md／ARCHITECTURE.md／README.md | 136／80／109／67 | どれも一覧を指す 1 行 | 0（字数だけ減る） |
| docs/MIGRATE_v4.md | 286 | S3 の 4: verify の差を足す＋一覧を `<src>` から写す＋§2.4 の 6 | −1 |
| CHANGELOG.md（未リリースの節） | 728（節は 26） | 箇条 7 と当て札 5 | 0 |
| scripts/harness-files.txt | 11 | 7 パスと頭書き | 0 |
| scripts/new-project.ps1 | 188 | Pre-checks で一覧を確かめ、一覧から写す | −1（IA-01） |
| specs/2026-10-13-run-length-design.md | 432 | 設計の記録（正は PROCESS） | 0 |

### 優先 3 件
オーナーの方針（安全・品質が先、時間は理由にしない）に沿うと、どれも「Codex の子が上限なしで走る」沈黙の失敗を塞ぐもので、トークンの暴走にも直結します。3 件とも 1〜2 行の書き換えか、置き場の移動で済みます。
1. **IA-01**: 新規・手動・MIGRATE で作った repo にも「④ 未」を MASTER §6 で残す（MASTER の雛形に 1 行、new-project の表示を外す）
2. **IA-02**: 0.162.1 の判定を規則（①〜④ の固定課題）にそろえる（scripts/README:181 と CHANGELOG:22）
3. **IA-03**: §2.4 の 6 の条件に ps1 を足す（APPLY_RELEASE:185）

### 台帳の数
主題 19 / 重複 2 / 矛盾 7 / 観測不能 2 / 値の散在 1
前回 25 件（A 13・B 12）のうち、再現 3 / 解消 21 / 消失→再判定 1
- 再現（いずれも一部）: A-02（README:39-40 が残る → IA-07・IA-11）、B-03（④ だけを未観測にした → IA-02）、B-04（「未」は APPLY_RELEASE の経路だけ → IA-01）
- 解消: A-01, A-03〜A-13, B-01, B-02, B-05〜B-09, B-11, B-12。A-12 と B-05 は直ったが、隣に新しい穴がある（IA-04・IA-06）
- 消失→再判定: B-10（gantt の一覧外の OpenCode plugin による二重計数）。spec §6 で範囲外と記録済みで、§2.4 は一覧外のファイルに触らないため、template の文書どうしの矛盾ではないと判定し、指摘にしていません

## design-review B（実装）— 観点 B: 現実に当てたときに実行できるか

読み取りだけで行いました。一時ファイルは scratchpad の `ib441-*` の中だけに作り、終わってから消しています。4 つのコード repo、vault、作業ツリーに変更が無いことも確かめました。

**結論**
- 分類は 4 repo の 28 マスすべてが spec §1.1 の期待どおりでした。
- new-project.ps1 は pwsh と 5.1 の両方で期待どおりに動きました。
- §2.4 の残りの手順は、一時 repo で通しても動きました。
- ただし、黙って通る穴が 2 つと、Codex の ④ の手順の不足が見つかりました。

### 一覧
| ID | 種別 | リスク | 場所 | 一言 | 前回 ID |
|---|---|---|---|---|---|
| IB-01 | 矛盾・値の散在 | 沈黙×委譲時 | scripts/README.md:181 ↔ :218・:237、CHANGELOG.md:22 | Codex 0.162.1 で SDD を使う条件が「repo ごとの ④ だけ」と「①〜④ の 1 周」の 2 通りに読める | B-03（再現） |
| IB-02 | 観測不能 | 沈黙×稀 | docs/APPLY_RELEASE.md:183・:166 | commit 後の確かめと分ける block は、`lf` が無いと黙って通る | 新規 |
| IB-03 | 矛盾 | 沈黙×稀 | docs/APPLY_RELEASE.md:49-50 ↔ :67 | verify を並行させる条件の grep が、§2.4 で増えた当てる先を見ない | A-07 の残り |
| IB-04 | 観測不能・重複 | 手間×稀 | docs/APPLY_RELEASE.md:185、scripts/README.md:179、.codex/hooks/README.md:94-98 | ④ の確かめ方が 0.162.1 の現物に足りない（フォルダの信頼・hook の review・子にシェルを使わせる） | A-01・B-03（再現） |
| IB-05 | 矛盾 | 手間×稀 | docs/APPLY_RELEASE.md:162 ↔ :184・:227 | 「止める」の後が「作業ツリーを戻す」と「ADR に止めたパスを書く」の 2 通り | B-06（一部再現） |
| IB-06 | 矛盾 | 手間×稀 | scripts/new-project.ps1:65-67 ↔ docs/APPLY_RELEASE.md:167 | 一覧の読み方が 2 つの読み手で違う（Trim する／しない） | 新規 |
| IB-07 | 観測不能 | 赤×稀 | docs/APPLY_RELEASE.md:254・:265 | 戻し方 1 の `--name-only` では、足したパスと置き換えたパスの区別が出ない | 新規 |

### 指摘

#### IB-01 Codex 0.162.1 で SDD を使う条件が 2 通りに読める
- **事実**: 次の 3 か所が食い違う（再読済）。
  - scripts/README.md:181「**可**（④ が成立した repo だけ。…0.162.1 では ④ を確かめるまで不可）」
  - :218「試験を通るまで、変わったものは「未観測」として扱う」と、:237「codex-cli の版上げ → ①〜④ を固定課題で 1 周」
  - CHANGELOG.md:22「Codex の ④ を codex-cli 0.162.1 で確かめる」。版表 :225 は `0.154.0` のままで、PC の `codex --version` は 0.162.1
- **具体例**:
  - 守った場合: 0.162.1 で固定課題の ①〜④ を 1 周して版表を上げ、そのあと repo ごとに ④ を確かめる。
  - 破った場合: gantt で §2.4 の 6 だけを済ませ、:181 を読んで「可」とする。①〜③ は 0.162.1 で一度も観測されないまま SDD が回る（:217 のとおり、版上げは赤にならない）。
- **正本**: :237。spec §6 は ①〜④ の固定課題を範囲外に置いただけで、「④ だけで足りる」とは決めていない。
- **修正**: 書き換えのみで行数は増減なし。
  - :181 を「0.162.1 では『ベンダー更新への追従』の ①〜④ の 1 周と repo ごとの ④ が済むまで不可」にする。
  - CHANGELOG.md:22 の「④ を」を「①〜④ を」にする。

#### IB-02 `lf` が無いと確かめが黙って通る
- **事実**（再読済）:
  - :183 の「`show "HEAD:<path>" | lf` が … `| lf` と同じか」は block ではないので、:88「各 block の先頭で `source`」の対象外になる。
  - :166 は `source` に失敗しても止まらない。
- **具体例**（実走）:
  - 守った場合: `source` してから比べると、壊した hooks.json を FAIL として検出する。
  - 破った場合: 新しいシェルで `source` を忘れると、`lf: command not found` が出たうえで、`cmp -s` が空と空を比べて **PASS** になる。分ける block も fns.sh が無いと **0 行・exit 0** で終わる。
- **正本**: —
- **修正**: 増減はいずれも 0 行。
  - :183 を関数の要らない比較 `[ "$(git -C <code> rev-parse "HEAD:<path>")" = "$(git -C <template> rev-parse "<版>:<path>")" ]` にする。3 で git の出力をそのまま書くので blob は一致する。実走では 5 パスとも一致し、壊した hooks.json は不一致になった。
  - :166 を `source <scratch>/fns.sh || exit 1` にし、:157 の括弧に「一覧のパス数と同じ行数が出ること」を足す。

#### IB-03 verify を並行させる条件が §2.4 の当てる先を見ない
- **事実**（再読済）:
  - :49-50「1・2 と並行してよい。…`grep -nE 'CLAUDE|AGENTS|PROCESS'` が何も出さないこと（当てる先を読む検査があれば並行しない）」
  - :67「当て札の当てる先 と §2.4 の一覧のパス」
- **具体例**:
  - 守った場合: 今の 4 repo の verify（ERP の sh、gantt と drive の py、sfa の CHECKS）は配布物を読まないことを grep で確かめた。sfa:11 はコメントで触れるだけ。
  - 破った場合: `.codex/` の JSON を lint する verify を持つ repo では、verify0 がバックグラウンドで走る間に §2.4 が書き込み、当てる前の基準が汚れる。その結果、§3.3 の比較で差が出ない。
- **正本**: :67
- **修正**: :49 を「1 と §2.1〜§2.3 と並行してよい（§2.4 は verify0 が終わってから）」にする（行数 ±0）。

#### IB-04 ④ の確かめ方が 0.162.1 の現物に足りない
- **事実**（再読済）:
  - :185「直下で Codex を起動し、`/hooks` で…Trusted か、子を 1 本出して `%TEMP%\codex-subagent-cap\a-<agent_id>` が増えるか」
  - .codex/hooks/README.md:94「サブエージェントを1本走らせたあと」
  - 同 :65-66。2026-09-22 は matcher に当たるツールを使わなかったので発火しなかった。
- **現物**（読み取り）:
  - codex-cli 0.162.1。config.toml の trust の一覧に ERP・gantt・drive はあるが、**sfa-mono-repo は無い**（あるのは `…\sfa` だけで、そのフォルダは今は無い）。
  - `[hooks.state]` に 4 repo の項目は無い（template の分だけ）。
  - 0.162.1 の実行ファイルには、信頼していないプロジェクトでは project-local の config・hooks を読まない旨の文があり、「New hook - review required」「hooks need review before they can run」もある。`/hooks` コマンドがあることも確かめた。
  - `%TEMP%\codex-subagent-cap\` は今は無い。
- **具体例**:
  - 守った場合: ERP の直下で起動し、review を求める表示に従って `/hooks` で信頼し、子に `dir` を 1 回走らせて `a-` を確認する。
  - 破った場合: 次の 3 つ。
    - (1) sfa でフォルダの信頼を断ると hook が `/hooks` に出ず、手順に次の手が無い。
    - (2) 子に文章だけ返させると発火せず、④ を「不成立」と誤って読む。
    - (3) PowerShell で `dir %TEMP%\…` と打つと展開されない（これは v4.4.1 より前からの文）。
- **正本**: scripts/README.md:179（PROCESS §9 が判定の正をここに置く）
- **修正**:
  - :179 の Codex の欄に「フォルダを信頼し、review が要る hook を `/hooks` で信頼し、子にシェルのコマンドを 1 回走らせる」を足す（行数 +0）。
  - APPLY_RELEASE:185 の言い直しを「scripts/README の ④ のとおり」の参照にする（約 −1 行）。

#### IB-05 「止める」の後が 2 通りに読める
- **事実**（再読済）:
  - :162「§2.1 の『意味の衝突』と同じく止めて報告し、中断・再開の手順で作業ツリーを戻す」
  - :184・:227「止めたパス」を ADR に書く
  - :118 の §2.1 の意味の衝突は「止めて報告する」だけで、戻すとは書いていない。
- **具体例**:
  - 守った場合: v4.4.1 では「止める」は起きない（7 パスとも v4.4 と同じ。diff 0 行）。
  - 破った場合: 将来 template が verify.md を変えると、ERP は「止める」になる。戻してやり直すと同じ入力でまた止まり、オーナーの答えを入れる場所が無い。戻した後は書く ADR も無い。
- **正本**: §2.1 と同じ扱い（答えを受けて続ける）。:162 の「同じく」と :184・:227 の 3 か所がこの形を前提にしている。
- **修正**: :162 の「作業ツリーを戻す」を「オーナーの答えで残す／置き換えるとして続け、ADR に 1 行」にする（行数 ±0）。戻す形を残すなら、:184・:227 から「・止めた」を削り、分ける block を §1 の前に移す（:154）。

#### IB-06 一覧の読み方の違い
- **事実**（再読済）: ps1:66 は `$_.Trim()` で整えるが、APPLY_RELEASE:167 は Trim せずに `for p in $(…grep -v '^#'…)` で語に分ける。
- **具体例**（実走）:
  - 守った場合: 今の一覧なら両方とも 7 パスを読む。
  - 破った場合: 字下げしたコメント行「  # memo」があると、ps1 は無視するが、bash は「足す #」「足す memo」を出す。
- **正本**: harness-files.txt:2
- **修正**: harness.test に「各行は空・行頭の `#`・空白を含まないパスのどれか」の検査を 1 行足す（+1。文書は 0 行）。

#### IB-07 戻し方 1 の `--name-only`
- **事実**（再読済）: :254 の `show --name-only` では、:265「足したパスは checkout から外す」の対象が見分けられない。
- **具体例**（実走）:
  - 守った場合: 足したパスを外して checkout し、残りを `git rm` すると、tree が当てる前と一致する。
  - 破った場合: 7 パスを全部 checkout に渡すと、pathspec のエラーで exit 1 になり、何も戻らない。
- **正本**: —
- **修正**: :254 を `--name-status` にし、A は git rm、M は checkout と読む（行数 ±0）。

### 文書別の要約提案
| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| docs/APPLY_RELEASE.md | 285 | §0〜§4、§2.4 の分ける block、commit・戻し方・中断 | −2（:185 を ④ への参照に。:240 の「§2.4 で足したパスも同じく…add」は :182・:237 と同じ規則の 3 回目） |
| scripts/README.md | 534 | 適用条件表（判定の正）、版表、ベンダー更新 | ±0（:179・:181 の書き換え） |
| .codex/hooks/README.md | 103 | 置き場と状態、①〜③ の経緯、発火の確認 | ±0 |
| CHANGELOG.md（v4.4.1 節） | 728 | 箇条と当て札 | ±0（:22 の書き換え） |
| docs/MIGRATE_v4.md | 286 | :220 の 4 分類の列挙は §2.4 への参照だけで足りる | 句の削除 |
| scripts/new-project.ps1 | 188 | Pre-checks と一覧からの写し | 0 |

### 優先 3 件
1. **IB-01**: 安全が先。Codex で SDD を使ってよいかの判定が割れている。
2. **IB-02**: commit 後の確かめが空どうしの比較で PASS する。1 行の書き換えで直る。
3. **IB-04**: オーナーの次の作業（④）が、sfa と「子 1 本」の部分でそのままでは完了しない。

### 台帳の数
- 主題 30 / 重複 3 / 矛盾 4 / 観測不能 3 / 値の散在 1
- 前回 25 件（A 13・B 12）のうち、再現 3 / 解消 15 / 消失→再判定 7
  - 再現: A-01・B-03・B-06
  - 再判定で解消: A-03・A-04・A-11・A-12・B-05・B-12
  - 再判定で指摘にしないもの: B-10。spec §6 で範囲外と決めている。なお gantt の一覧外の `.codex/hooks/README.md` は、当てた後も初版の説明（observe-only）のまま残る。

---

### 付表 1: §2.4 の分ける block を 4 repo の今のファイルに当てた結果
fns.sh は手順書の node コマンドで抜き出しました。§2.4 の block は、字下げを外してプレースホルダを置き換えたものです。Git Bash（`C:/Program Files/Git/bin/bash.exe`）で回し、4 repo とも exit 0 でした。

| パス | ERP | gantt | sfa | drive |
|---|---|---|---|---|
| .claude/agents/verify.md | 残す ✓ | 同じ ✓ | 同じ ✓ | 同じ ✓ |
| .codex/agents/verify.toml | 同じ ✓ | 同じ ✓ | 同じ ✓ | 同じ ✓ |
| .codex/hooks.json | 足す ✓ | 置き換える ✓ | 足す ✓ | 足す ✓ |
| .codex/hooks/subagent-turn-cap.ps1 | 足す ✓ | 置き換える ✓ | 足す ✓ | 足す ✓ |
| .opencode/agent/sdd-cheap.md | 同じ ✓ | 足す ✓ | 同じ ✓ | 足す ✓ |
| .opencode/agent/sdd-standard.md | 同じ ✓ | 足す ✓ | 同じ ✓ | 足す ✓ |
| .opencode/agent/sdd-top.md | 同じ ✓ | 足す ✓ | 同じ ✓ | 足す ✓ |

28 マスとも spec §1.1 の期待と一致したので、手順の誤りも spec の読みの誤りもありません。裏付けは次のとおりです。
- gantt の 2 つは template 86d91ac の blob と一致し、hooks.json は `powershell` 起動でした。
- 7 パスとも v4.4 と HEAD の差分は 0 行です。ERP の verify.md が「残す」になり、v4.4.1 では「止める」が出ないのはこのためです。
- 4 repo とも verify は配布物を読みません。

### 付表 2: new-project.ps1 を写しで回した結果
- **写し方**: 作業ツリーを tar で写し（.git・node_modules・.superpowers・worktrees を除く）、隣に空の `vault/` を作った。写しの ps1 だけを回し、本物の ps1 は回していない。
- **正常系**: `pwsh … new-project.ps1 ib-pwsh` と `powershell.exe … ib-ps51` はどちらも exit 0 で、[3/5] に「7 harness files」と出た。7 ファイルは template の作業ツリーとバイトが同じだった。
  - ps1 だけは git の blob と違う。template の `.gitattributes:6 *.ps1 text eol=crlf` で作業ツリーが CRLF なため。一方 APPLY_RELEASE §2.4 は blob の LF で書く。どちらも `lf` を通すと同じ。
- **異常系**:
  - `.codex/hooks.json` を消した写しでは、両版とも「harness files missing in template (abort): .codex/hooks.json」で exit 1。vault は空のまま、コード repo も作られなかった。
  - `harness-files.txt` を消した写しでも、両版とも同じく止まった。

### 付表 3: §2.4 の 3・4、§4 の 3、戻し方、中断・再開（一時 repo で試走）
gantt 型の一時 repo（autocrlf=true、hook は 86d91ac、.opencode/agent は無い）で、手順書のコマンドをそのまま回しました。

| 場面 | 回したこと | 結果 |
|---|---|---|
| 3 の書き込み | 置き換える 2・足す 3 を書く | 期待どおり |
| 4 と §4 の 3 | 足す分を `git add` し、`commit -- CLAUDE.md AGENTS.md <5 パス>` | exit 0。status は空、commit の中身は template と一致、分け直すと全部「同じ」 |
| 戻し方 | 足した分を外して checkout、`git rm`、パス指定で commit | tree が当てる前と同じに戻った |
| 戻し方の誤用 | 足したパスを checkout に含める | 赤（exit 1）で何も戻らない（IB-07） |
| 中断（add 前） | `restore`、`rm`、`restore --staged --worktree` | status は空。分け直しも初回と同じ結果 |
| 中断（add 後） | `git rm -f` | status は空。括弧の注記を飛ばして `rm` だけにすると `AD` が残る |
| 再開（vault だけ commit 済み） | add を忘れて commit | pathspec のエラーで exit 1（赤で止まる。黙っては通らない） |
| 確かめの誤用 | `source` を忘れて :183 の比較を回す | 壊した hooks.json でも PASS（IB-02） |

## 付録 1: fix wave の指示書（final-fix-wave.md、W1〜W35）

作業ツリー: `C:\Dev\GitHub\project_template\.claude\worktrees\v4.4.1`（ブランチ `v4.4.1`）。
各項目は BEFORE（ちょうど 1 回あることを node で確かめてから置き換える）→ AFTER。**文はこのとおり**。UTF-8・BOM なし・LF。4 桁の `\u` を書かない。
**バックスラッシュを含む文**（W1・W6・W10・W13）は、書いた後に grep でバックスラッシュが残っているかを必ず確かめる（ツールの層で落ちることがある）。

### docs/APPLY_RELEASE.md

**W1**（B IB-03。verify を並行させる条件の grep が §2.4 の当てる先を見ない）
BEFORE: `` `grep -nE 'CLAUDE|AGENTS|PROCESS' scripts/verify.sh` ``
AFTER:  `` `grep -nE 'CLAUDE|AGENTS|PROCESS|\.codex|\.opencode|\.claude/agents' scripts/verify.sh` ``

**W2**（B IB-02。分ける block が黙って 0 行で終わる）
BEFORE:
```
2. 各パスを、コード repo の今のファイルを `lf` に通して分ける（下の block。書かずに分けて表示するだけ）:
```
AFTER:
```
2. 各パスを、コード repo の今のファイルを `lf` に通して分ける（下の block。書かずに分けて表示するだけ。一覧のパスの数と同じ行数が出なければ止める）:
```

**W3**（最終 M-1・B IB-05。「止める」の語と、止めた後の進め方）
BEFORE:
```
（または `<版>` で初めて載せた）。§2.1 の「意味の衝突」と同じく止めて報告し、中断・再開の手順で作業ツリーを戻す
```
AFTER:
```
（または `<前の版>` の template にそのパスが無かった）。§2.1 の「意味の衝突」と同じく止めて報告し、オーナーの答え（template の版で置き換える／プロジェクトの版を残す）で続け、ADR に 1 行書く
```

**W4**（B IB-02。`fns.sh` が無いと黙って通る）
BEFORE（§2.4 の block の 2 行。字下げ 3。字下げ 3 の `source` の行は §3 の 2 の block にもあるので、次の行まで含めて 1 回に絞る）:
```
   source <scratch>/fns.sh
   for p in $(git -C <template> show "<版>:scripts/harness-files.txt"
```
AFTER:
```
   source <scratch>/fns.sh || exit 1
   for p in $(git -C <template> show "<版>:scripts/harness-files.txt"
```
（§3 の 2 の block の `source` の行は変えない）

**W5**（B IB-02。commit の後の確かめが `lf` に依り、`source` を忘れると空どうしで通る）
BEFORE:
```
で、`git -C <code> show "HEAD:<path>" | lf` が `git -C <template> show "<版>:<path>" | lf` と同じかを確かめる（作業ツリーでなく commit を読む）
```
AFTER:
```
で、`git -C <code> rev-parse "HEAD:<path>"` が `git -C <template> rev-parse "<版>:<path>"` と同じ（3 で git の出力をそのまま書いたので blob が一致する。関数を使わないので `source` を忘れても黙って通らない）かを確かめる（作業ツリーでなく commit を読む）
```

**W6**（最終 I-2・A IA-03・B IB-04・A IA-10。ps1 だけの差し替えで確かめが抜ける。確かめ方は scripts/README の ④ を正に）
BEFORE:
```
6. **Codex の ④ はオーナーが確かめる**: `.codex/hooks.json` を足した・置き換えた repo では、オーナーが scripts/README「ハーネスの SDD 適用条件」の ④ のとおり、その repo の直下で Codex を起動し、`/hooks` で PreToolUse の hook が Trusted か、子を 1 本出して `%TEMP%\codex-subagent-cap\a-<agent_id>` が増えるかを確かめる。
```
AFTER:
```
6. **Codex の ④ はオーナーが確かめる**: `.codex/hooks.json` か `.codex/hooks/subagent-turn-cap.ps1` を足した・置き換えた repo では（ps1 を書き換えると、ハッシュで信頼を登録するマシンでは信頼が黙って外れる）、オーナーが scripts/README「ハーネスの SDD 適用条件」の ④ のとおりに確かめる（その repo の直下で Codex を起動し、フォルダを信頼し、`/hooks` で PreToolUse の hook が Trusted か、子を 1 本出してシェルのコマンドを 1 回打たせ、`%TEMP%\codex-subagent-cap\a-<agent_id>` が増えるか）。
```

**W7**（最終 M-2。commit の後の確かめを §4 の 3 から指す）
ANCHOR（この行の直後に足す。§4 の 3 の block の中）:
```
   # §2.4 で足したパスは、先に git -C <code> add -- <path>
```
ADD:
```
   # commit の後、§2.4 の 4 の確かめ（status と rev-parse）を行う
```

**W8**（最終 M-4・B IB-07。戻し方の 1 で足したパスを見分ける）
BEFORE:
```
   git -C <code> show --name-only --format= <cc>
```
AFTER:
```
   git -C <code> show --name-status --format= <cc>   # A（足した）は 2 で checkout から外して git rm、M は checkout
```

### scripts/README.md

**W9**（A IA-11。一覧の中身を写さない）
BEFORE: `配布物の一覧 `scripts/harness-files.txt` のファイル〔verify 定義・Codex のターン上限 hook・OpenCode の格ごとの agent〕）を作成`
AFTER:  `配布物の一覧 `scripts/harness-files.txt` のファイル）を作成`

**W10**（最終 I-1・A IA-02・B IB-01・IB-04・A IA-10。④ の Codex のセルを判定語で始め、0.162.1 の条件と確かめ方を足す）
適用条件表の `| ④ ターン上限 hook |` の行の Codex のセル（4 列目）全体:
BEFORE:
```
repo ごと。`.codex/hooks.json` があり、その repo の直下で起動し、`/hooks` で Trusted で、子を 1 本出して `a-<agent_id>` が増えた repo だけ成立（2026-09-23 に codex-cli 0.154.0 で成立。子の payload に `agent_id`、`$Enforce = $true`。上限到達時の block は未観測。同 README ①②）。**codex-cli 0.162.1 では未観測**（本書「ベンダー更新への追従」）
```
AFTER:
```
**未観測**（codex-cli 0.162.1 では未観測。本書「ベンダー更新への追従」の ①〜④ の固定課題を回すまで）。成立は repo ごと: `.codex/hooks.json` があり、その repo の直下で起動し、フォルダを信頼し、review を求められた hook を `/hooks` で信頼して Trusted になり、子を 1 本出してシェルのコマンドを 1 回打たせ、`a-<agent_id>` が増えた repo だけ（2026-09-23 に codex-cli 0.154.0 で成立。子の payload に `agent_id`、`$Enforce = $true`。上限到達時の block は未観測。同 README ①②）
```

**W11**（同上。SDD 適用の Codex のセル全体）
BEFORE:
```
**可**（④ が成立した repo だけ。block の実発動は未観測。0.162.1 では ④ を確かめるまで不可）
```
AFTER:
```
**不可**（codex-cli 0.162.1 では、本書「ベンダー更新への追従」の ①〜④ の 1 周と repo ごとの ④ が済むまで。済んだ後は ④ が成立した repo だけ可。block の実発動は未観測）
```

**W12**（A IA-07。Codex の verify の置き手）
BEFORE: `（スクリプトが配置）`
AFTER:  `（配布物の一覧 `scripts/harness-files.txt`。new-project.ps1 と APPLY_RELEASE §2.4 が配置）`

### .codex/hooks/README.md

**W13**（A IA-09。版の状態は scripts/README の ④ だけに置く）
表の `| **Codex** |` の行の 3 列目（状態）全体:
BEFORE:
```
**稼働**（`$Enforce = $true`。2026-09-23 に codex-cli 0.154.0 で発火と判別子 `agent_id` を確かめた。親のシェルと子の中のシェルの両方で発火。証拠 `C:\Dev\scratch\codex-hook-20260923\`）。**codex-cli 0.162.1 では未観測**（`scripts/README.md`「ハーネスの SDD 適用条件」④。経緯は下の ①②）
```
AFTER:
```
**稼働**（`$Enforce = $true`。成立は版ごと・repo ごとに `scripts/README.md`「ハーネスの SDD 適用条件」④ が正。2026-09-23 に codex-cli 0.154.0 で発火と判別子 `agent_id` を確かめた〔親のシェルと子の中のシェルの両方〕。証拠 `C:\Dev\scratch\codex-hook-20260923\`。経緯は下の ①②）
```

### MASTER.md（新規複製の雛形）

**W14**（A IA-01。「④ 未」を new-project・手で置く・MIGRATE で作った repo にも残す）
ANCHOR（この行の直後に足す）:
```
- 6-1 [仕様で曖昧な点]
```
ADD:
```
- 6-2 Codex の ④ の確認: 未（Codex で SDD を出す前に、オーナーがこの repo の直下で project_template の scripts/README「ハーネスの SDD 適用条件」の ④ を確かめて閉じる。Codex を使わないなら、そう書いて閉じる）
```

### PROCESS.md

**W15**（A IA-04・最終 M-7。§11.1 の「不要」の行）
BEFORE: `` `Ruling:` を残して節目の一覧で見せる |``
AFTER:  `` `Ruling:` を残して次の止まり（遅くとも節目）の一覧で見せる |``

**W16**（同上。§11.2 の 3 の見出し）
BEFORE: `3. **節目にまとめる**: 事後確認と、基準に当たらない Ruling は、`
AFTER:  `3. **次の止まりにまとめる**: 事後確認と、基準に当たらない Ruling は、`

**W17**（A IA-06。spec・plan の作成中の問いの Run 行）
BEFORE: `` `Run <n>: start <ISO 時刻> stop <ISO 時刻> plan <plan 名>[, <plan 名>…] reason <分類> — <一言>` |``
AFTER:  `` `Run <n>: start <ISO 時刻> stop <ISO 時刻> plan <plan 名>[, <plan 名>…] reason <分類> — <一言>`（spec・plan の作成中は plan 欄に spec のファイル名） |``

### scripts/pointer.template.md

**W18**（A IA-06）
BEFORE: `自分の phase の plan を `plan` 欄に持つ最後の Run 行`
AFTER:  `自分の phase の plan（spec・plan の作成中はその spec）を `plan` 欄に持つ最後の Run 行`

### docs/MIGRATE_v4.md

**W19**（最終 M-5・A IA-08。MIGRATE に無い変数に依らない）
BEFORE:
```
   v4.4.1 以降は、配布物の一覧 `scripts/harness-files.txt`（Codex のターン上限 hook を含む）を当て、APPLY_RELEASE §2.4 の分け方（足す・置き換える・残す・止める）に従う
```
AFTER:
```
   v4.4.1 以降は、配布物の一覧 `scripts/harness-files.txt`（Codex のターン上限 hook を含む）の各パスを `<src>` から写す（verify の 2 つは上のとおり差を足す）。`.codex/hooks.json` を足したら APPLY_RELEASE §2.4 の 6（Codex の ④ をオーナーが確かめるまで Codex で SDD を使わない）
```

### README.md

**W20**（A IA-07）
BEFORE:
```
- `..\proj-A\` — コード repo。`src\` ／ `.gitignore` ／ `scripts\verify.*` ／ verify サブエージェント ／
  OpenCode の格ごとの agent ／ pointer `CLAUDE.md` ＋ `AGENTS.md`
```
AFTER:
```
- `..\proj-A\` — コード repo。`src\` ／ `.gitignore` ／ `scripts\verify.*` ／ 配布物の一覧 `scripts/harness-files.txt` のファイル ／
  pointer `CLAUDE.md` ＋ `AGENTS.md`
```

### START_HERE.md・ARCHITECTURE.md

**W21**（A IA-11）
BEFORE: `（配布物の一覧 scripts/harness-files.txt のファイル: verify 定義・Codex のターン上限 hook・OpenCode の格ごとの agent）`
AFTER:  `（配布物の一覧 scripts/harness-files.txt のファイル）`

**W22**（A IA-11。ARCHITECTURE）
BEFORE: `# 配布物の一覧 scripts/harness-files.txt のファイル（verify・Codex のターン上限 hook・OpenCode の格ごとの agent）`
AFTER:  `# 配布物の一覧 scripts/harness-files.txt のファイル`

### docs/superpowers/specs/2026-10-13-run-length-design.md（v4.4 の spec）

**W23**（A IA-05。§2.0 の表と 3 の見出し。228 行目の L2 の「節目でまとめて見せる」は変えない）
| BEFORE | AFTER |
|---|---|
| `\| **事後**（形にしてから、次の節目で見せる） \|` | `\| **事後**（形にしてから、次の止まりで見せる。遅くとも節目） \|` |
| `「事後確認 S4」と書き、節目でまとめて見せる。覆ったら fix round で直す` | `「事後確認 S4」と書き、次の止まり（遅くとも節目）でまとめて見せる。覆ったら fix round で直す` |
| `` `Ruling:` を残して節目の一覧で見せる（下の「質問の資格」） `` | `` `Ruling:` を残して次の止まり（遅くとも節目）の一覧で見せる（下の「質問の資格」） `` |
| `3. **節目にまとめる**: 事後確認と、基準に当たらない Ruling は、次の止まりで一覧にして出す（superpowers` | `3. **次の止まりにまとめる**: 事後確認と、基準に当たらない Ruling は、次の止まりで一覧にして出す（superpowers` |
（表の `\|` は Markdown の表の中の `|` のこと。実際の BEFORE・AFTER は `|` 1 文字）

### docs/superpowers/specs/2026-10-14-harness-distribution-design.md（v4.4.1 の spec）

**W24**（A IA-03。設計の記録も合わせる）
BEFORE: `` `.codex/hooks.json` を足した・置き換えた repo では ``
AFTER:  `` `.codex/hooks.json` か `.codex/hooks/subagent-turn-cap.ps1` を足した・置き換えた repo では ``

### CHANGELOG.md（`## 未リリース — 2026-10-14` の節だけ）

**W25**: BEFORE `（その repo の直下で起動し、`/hooks` で Trusted、子を 1 本出してカウンタが増える）` → AFTER `（版ごとに ①〜④ の固定課題、repo ごとにその repo の直下で起動し、フォルダと hook を信頼し、子にシェルのコマンドを打たせてカウンタが増える。hooks.json か ps1 を足した・置き換えたときに確かめる）`
**W26**: BEFORE `**codex-cli 0.162.1 では未観測**。OpenCode の plugin` → AFTER `**codex-cli 0.162.1 では ①〜④ が未観測で、SDD は不可**。OpenCode の plugin`
**W27**: BEFORE `継続セッションは自分の plan の最後の Run 行で未決の問いを拾う` → AFTER `継続セッションは自分の plan（作成中は spec）の最後の Run 行で未決の問いを拾う`
**W28**: BEFORE `Codex の ④ を codex-cli 0.162.1 で確かめる` → AFTER `Codex の ①〜④ を codex-cli 0.162.1 の固定課題で確かめる`
**W29**: ANCHOR（この箇条の行の直後に新しい箇条を足す）: `- scripts/new-project.ps1: 一覧を読んで写す` で始まる行。ADD:
```
- MASTER（新規複製の雛形）: §6 に「6-2 Codex の ④ の確認: 未」（Codex を使わないなら閉じる）。既存のプロジェクトには APPLY_RELEASE §2.4 の 6 が同じ項目を書く
```
**W30**: BEFORE `継続セッションの読む順に、自分の plan の最後の Run 行の `問い: ` を足す` → AFTER `継続セッションの読む順に、自分の plan（作成中は spec）の最後の Run 行の `問い: ` を足す`
**W31**: BEFORE `、§11.5 の行名「止まりで見せた」、§6.6「この phase の終わりまでに見せる」 |` → AFTER `、§11.1 の不要の行「次の止まり（遅くとも節目）の一覧で見せる」、§11.2 の 3 の見出し「次の止まりにまとめる」、§11.5 の行名「止まりで見せた」、§6.6「この phase の終わりまでに見せる」 |`

### テスト（裁定で既存の assert を 2 か所変える。ほかは足すだけ）

**W32** `scripts/test/apply.test.mjs`:
- 1 本目の for の語の `'show "HEAD:<path>" | lf'` を `'rev-parse "HEAD:<path>"'` にする（W5 で文を変えたため。controller の裁定）
- 同じ for の後に足す: `for (const w of ['subagent-turn-cap.ps1` を足した・置き換えた', 'source <scratch>/fns.sh || exit 1', '--name-status', 'の template にそのパスが無かった', 'オーナーの答え（template の版で置き換える／プロジェクトの版を残す）で続け', '.opencode|', 'シェルのコマンドを 1 回打たせ']) assert(a.includes(w), w);`
  （1 つ目の語は 『`.codex/hooks/subagent-turn-cap.ps1` を足した・置き換えた』の後ろ半分。JS の文字列の中にバッククォートが入るので、シングルクォートの文字列にする）
- 2 本目（実走）は変えない（W4 の後も 7 行が同じことを確かめる）

**W33** `scripts/test/known.test.mjs`:
- 1 本目の `'自分の phase の plan を `plan` 欄に持つ最後の Run 行の一言が `問い: ` で始まり'` を `'自分の phase の plan（spec・plan の作成中はその spec）を `plan` 欄に持つ最後の Run 行の一言が `問い: ` で始まり'` にする（W18 で文を変えたため。controller の裁定）
- 2 本目（PROCESS）の「無いこと」の語の配列に `'節目の一覧で見せる'`・`'**節目にまとめる**'` を足し、「あること」に `'（spec・plan の作成中は plan 欄に spec のファイル名）'` を足す
- 3 本目（spec）の「無いこと」の語の配列に `'次の節目で見せる'`・`'節目の一覧で見せる'`・`'**節目にまとめる**'` を足す

**W34** `scripts/test/readme.test.mjs`:
- 1 本目に足す: `for (const w of ['**未観測**（codex-cli 0.162.1 では未観測。', '①〜④ の固定課題', '**不可**（codex-cli 0.162.1 では', 'シェルのコマンドを 1 回打たせ', 'APPLY_RELEASE §2.4 が配置']) assert(r.includes(w), w);` と `assert(!r.includes('**可**（④ が成立した repo だけ'));`
- 2 本目に足す: `assert(read('MASTER.md').includes('Codex の ④ の確認: 未'));` と `assert(!read('README.md').includes('verify サブエージェント ／'));`

**W35** `scripts/test/harness.test.mjs`: 1 本目の最後に足す（B IB-06。一覧の行の形を固定して、bash と PowerShell の読み方の違いが出ないように）:
`for (const l of read('scripts/harness-files.txt').split(/\r?\n/)) assert(l === '' || l.startsWith('#') || /^[^\s#]\S*$/.test(l), JSON.stringify(l));`

### 確かめて commit

1. 全検査 `node --test --test-reporter=tap "scripts/test/*.test.mjs"` が `# fail 0`、診断行 `35 rows, 49 checks; against the working tree (no tag yet): v4.4.1`（当て札の確かめる行は変えていない）
2. `git -C <作業ツリー> diff --check` が空。差分のファイルが本書の見出しのファイルだけ
3. バックスラッシュの確かめ（W1・W6・W10・W13 と W35）を grep で
4. パスを指定して commit: `v4.4.1: 最終レビューと design-review の直し（1 回の fix wave）`。本文の末尾に `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
5. 報告ファイル `final-fix-report.md`（同じフォルダ）に、項目ごとの適用（適用／ずらした／飛ばした と理由）、変えた既存の assert、テストの出力を書く

## 付録 2: 残りの直しの指示書（residual-fix.md、X1〜X8）

作業ツリー: `C:\Dev\GitHub\project_template\.claude\worktrees\v4.4.1`（ブランチ `v4.4.1`、HEAD 1e5fa34）。
各項目は BEFORE（ちょうど 1 回あることを node で確かめてから置き換える）→ AFTER。**文はこのとおり**。UTF-8・BOM なし・LF。4 桁の `\u` を書かない。
X2 は 2 行にまたがる（改行 1 つと、2 行目の頭の空白 2 つを含む）。X2 の BEFORE・AFTER にはバックスラッシュ（`scripts\verify.*`）があるので、書いた後に `grep -F` で残っているかを確かめる。

### docs/MIGRATE_v4.md

**X1**（再レビュー New Breakage 1・Important。W19 の条件が §2.4 の 6 より狭い）
BEFORE: `。`.codex/hooks.json` を足したら APPLY_RELEASE §2.4 の 6（`
AFTER:  `。`.codex/hooks.json` か `.codex/hooks/subagent-turn-cap.ps1` を足した・置き換えたら APPLY_RELEASE §2.4 の 6（`

### START_HERE.md

**X2**（IA-07 の残り。一覧を指さず、Codex の hook が抜ける）
BEFORE:
```
`scripts\verify.*`・verify サブエージェント・
  OpenCode の格ごとの agent・pointer `CLAUDE.md` ＋ `AGENTS.md`。
```
AFTER:
```
`scripts\verify.*`・配布物の一覧 `scripts/harness-files.txt` のファイル・
  pointer `CLAUDE.md` ＋ `AGENTS.md`。
```

### docs/APPLY_RELEASE.md

**X3**（IA-11 の残り。一覧の中身を写さない）
BEFORE: `ハーネスのファイル（Codex のターン上限 hook、verify と OpenCode の格ごとの agent の定義）を、一覧 `scripts/harness-files.txt` から当てる`
AFTER:  `ハーネスのファイルを、一覧 `scripts/harness-files.txt` から当てる`

### CHANGELOG.md（`## 未リリース — 2026-10-14` の節だけ。4 列目〔確かめる行〕は変えない）

**X4**（再レビュー New Breakage 2。v4.4.1-3 の当てる先に §11.2）
BEFORE: `| `vault:PROCESS.md` §6.6・§11.1・§11.5 |`
AFTER:  `| `vault:PROCESS.md` §6.6・§11.1・§11.2・§11.5 |`

**X5**（再レビュー New Breakage 3。v4.4.1-1 の内容に PROCESS §11.5 の Run 行の書式の追記）
BEFORE: `／§11.5 の `Asked:` の置き場「答えを受けたその場で」 |`
AFTER:  `／§11.5 の `Asked:` の置き場「答えを受けたその場で」と、Run 行の書式の「spec・plan の作成中は plan 欄に spec のファイル名」 |`

### docs/superpowers/specs/2026-10-14-harness-distribution-design.md（v4.4.1 の spec §2.3）

**X6**（再レビュー New Breakage 4。同じ節の 2・3・4 を APPLY_RELEASE §2.4 に合わせる）
(a) BEFORE: `template が `<前の版>` から `<版>` でそのパスを変えた → **止めて報告する**（§2.1 の「意味の衝突」と同じ。適用を中断し、中断・再開の手順で作業ツリーを戻す）`
    AFTER:  `template が `<前の版>` から `<版>` でそのパスを変えた（または `<前の版>` の template にそのパスが無かった） → **止めて報告する**（§2.1 の「意味の衝突」と同じ。オーナーの答え〔template の版で置き換える／プロジェクトの版を残す〕で続け、ADR に 1 行）`
(b) BEFORE: `の出力をそのまま node で書く（`put` は使わない。`
    AFTER:  `の出力をそのまま書く（`put` は使わない。`
(c) BEFORE: `commit の後、足した・置き換えたパスで、コード repo のファイルと `git -C <template> show "<版>:<path>"` が `lf` を通して同じかを node で確かめる`
    AFTER:  `commit の後、足した・置き換えたパスごとに、`git -C <code> status --porcelain -- <path>` が空で、`git -C <code> rev-parse "HEAD:<path>"` が `git -C <template> rev-parse "<版>:<path>"` と同じかを確かめる（commit を読む。手順の正は APPLY_RELEASE §2.4）`

### .codex/hooks/README.md

**X7**（再レビューの範囲外の所見 1。scripts/README の ④ が指す「発火の確認」にシェルのコマンドの段が無い。matcher は `Bash|Write|Edit|Shell`）
BEFORE: `サブエージェントを1本走らせたあと、カウンタが増えているかを見る。`
AFTER:  `サブエージェントを1本走らせたあと、カウンタが増えているかを見る。Codex は hook がシェルと書き込みの道具（`.codex/hooks.json` の matcher）の前でだけ動くので、子にシェルのコマンドを 1 回打たせてから見る。`

### テスト（足すだけ。既存の assert は変えない）

**X8**
- `scripts/test/readme.test.mjs` の 2 本目（`START_HERE, POINTER_CLAUDE, ARCHITECTURE, MIGRATE_v4 and README point at the one list (v4.4.1)`）の `assert(!read('START_HERE.md').includes('observe-only'));` の直後に足す:
  ```
  assert(!read('START_HERE.md').includes('verify サブエージェント・'));
  assert(read('docs/MIGRATE_v4.md').includes('`.codex/hooks/subagent-turn-cap.ps1` を足した・置き換えたら APPLY_RELEASE §2.4 の 6'));
  ```
- 同じファイルの 1 本目の `const h = read('.codex/hooks/README.md');` の次の for の語の配列の最後に `'子にシェルのコマンドを 1 回打たせてから見る'` を足す
- `scripts/test/apply.test.mjs` の 1 本目の `assert(!a.includes('上の block をもう一度回して確かめる'), ...);` の直後に足す:
  ```
  assert(!a.includes('（Codex のターン上限 hook、verify と OpenCode の格ごとの agent の定義）'), 'the list is not copied into APPLY_RELEASE');
  ```
  （JS の文字列の中にバッククォートがあるものはシングルクォートの文字列にする）

### 確かめて commit

1. 全検査 `node --test --test-reporter=tap "scripts/test/*.test.mjs"` が `# fail 0`、診断行 `35 rows, 49 checks; against the working tree (no tag yet): v4.4.1`
2. `git diff --check` が空。差分のファイルが本書の見出しのファイルだけ（8 本）
3. X2 のバックスラッシュを `grep -F` で
4. パスを指定して commit: `v4.4.1: fix wave の再レビューの残り（X1〜X8）`。本文の末尾に `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。push・タグ・amend はしない
5. 報告ファイル `residual-fix-report.md`（同じフォルダ）に、項目ごとの適用、テストの出力の末尾を書く

## 付録 3: Task 2 の fix round 1 の指示書（task-2-fix1.md、F1〜F8）

作業ツリー: `C:\Dev\GitHub\project_template\.claude\worktrees\v4.4.1-t2`（ブランチ `v4.4.1-t2`）。各 BEFORE がちょうど 1 回あることを node で確かめてから置き換える。UTF-8・BOM なし・LF。

### docs/APPLY_RELEASE.md

**F1**（Important 1。commit の後の確かめが作業ツリーしか読まず、配布物が commit から漏れても気づけない）
BEFORE:
```
   commit の後、足した・置き換えたパスで、コード repo のファイルと `git -C <template> show "<版>:<path>"` が `lf` を通して同じかを、上の block をもう一度回して確かめる（すべて「同じ」か「残す」）
```
AFTER:
```
   commit の後、足した・置き換えたパスごとに、`git -C <code> status --porcelain -- <path>` が空（commit から漏れていない）で、`git -C <code> show "HEAD:<path>" | lf` が `git -C <template> show "<版>:<path>" | lf` と同じかを確かめる（作業ツリーでなく commit を読む）
```

**F2**（Important 1。コード repo の commit の行に §2.4 のパスが無い）
BEFORE:
```
   git -C <code> commit -m "entry: template <版> を当てる（vault ADR-<番号>）" -- CLAUDE.md AGENTS.md
   # §2.4 で足した・置き換えたパスも同じ commit に足す（足したパスは先に git -C <code> add -- <path>）
```
AFTER:
```
   git -C <code> commit -m "entry: template <版> を当てる（vault ADR-<番号>）" -- CLAUDE.md AGENTS.md <§2.4 で足した・置き換えたパス>
   # §2.4 で足したパスは、先に git -C <code> add -- <path>
```

**F3**（Important 1。中断・再開の status が §2.4 のパスを見ない）
BEFORE:
```
`git -C <code> status --short -- CLAUDE.md AGENTS.md` を見て、
```
AFTER:
```
`git -C <code> status --short -- CLAUDE.md AGENTS.md <§2.4 で足した・置き換えたパス>` を見て、
```

**F4**（Minor 1。add の後に止まったときは rm だけでは index に残る）
BEFORE:
```
§2.4 で足したパスは未追跡なので `rm <code>/<path>` で消し、置き換えたパスは `git -C <code> restore -- <path>` で戻す。
```
AFTER:
```
§2.4 で足したパスは `rm <code>/<path>` で消し（4 の `git add` の後に止まったときは `git -C <code> rm -f -- <path>`）、置き換えたパスは `git -C <code> restore --staged --worktree -- <path>` で戻す。
```

**F5**（Minor 2。戻し方の checkout に足したパスを混ぜると pathspec のエラーで全体が失敗する）
BEFORE:
```
   # §2.4 で足したパス（当てる前に無かったもの）は checkout できないので git -C <code> rm -- <path>
```
AFTER:
```
   # §2.4 で足したパス（当てる前に無かったもの）は上の checkout のパスから外し、git -C <code> rm -- <path> で消す
```

**F6**（Minor 3。merge の片側にしかない版を拾わないことがある）
BEFORE:
```
     for c in $(git -C <template> log --format=%H <版> -- "$p"); do
```
AFTER:
```
     for c in $(git -C <template> log --full-history --format=%H <版> -- "$p"); do
```

### scripts/test/apply.test.mjs

**F7**（Minor 6。PC の git 設定〔commit.gpgsign・core.hooksPath〕で一時 repo の commit が落ちうる。足すだけ）
BEFORE:
```
  const git = (...args) => execFileSync('git', ['-C', tpl, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8' });
```
AFTER:
```
  const git = (...args) => execFileSync('git', ['-C', tpl, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', ...args], { encoding: 'utf8' });
```

**F8**（F1・F3・F4 を守る assert を、1 本目のテストの最後に足す。足すだけ）
ANCHOR（この行の直後）:
```
  assert.equal(a.split('追記の文書（DECISIONS・LEARNINGS・MASTER_archive・tasks/_LEDGER）').length - 1, 3, 'layout.test keeps this at 3');
```
ADD:
```
  for (const w of ['status --porcelain -- <path>', 'show "HEAD:<path>" | lf', '-- CLAUDE.md AGENTS.md <§2.4 で足した・置き換えたパス>', 'git -C <code> rm -f -- <path>', '上の checkout のパスから外し', 'log --full-history --format=%H <版>'])
    assert(a.includes(w), w);
  assert(!a.includes('上の block をもう一度回して確かめる'), 'the post-commit check reads the commit, not the working tree');
```

### 確かめて commit

1. `node --test --test-reporter=tap scripts/test/apply.test.mjs` が緑（2 本目の実走は F6 の後も 7 行が同じ）
2. 全検査 `node --test --test-reporter=tap "scripts/test/*.test.mjs"` が `# fail 0`
3. `git -C <作業ツリー> commit -m "v4.4.1: APPLY_RELEASE §2.4 の確かめを commit から読む・commit と再開に §2.4 のパス（Task 2 の review）" -- docs/APPLY_RELEASE.md scripts/test/apply.test.mjs`
4. 報告ファイル（task-2-report.md）に fix report を追記: 変えたこと、回したテスト、コマンド、出力

## 付録 4: Task 5 の fix round 1 の指示書（task-5-fix1.md、G1〜G3）

作業ツリー: `C:\Dev\GitHub\project_template\.claude\worktrees\v4.4.1`（ブランチ `v4.4.1`）。CHANGELOG.md の `## 未リリース — 2026-10-14` の節だけを変える（`## v4.4` 以降は触らない）。各 BEFORE がちょうど 1 回あることを node で確かめてから置き換える。UTF-8・BOM なし・LF。

**G1**（Important 1。「new-project.ps1 だけ」は v4.4 の現物と違う。POINTER_CLAUDE・ARCHITECTURE・MIGRATE_v4 も hook を載せていなかった）
BEFORE:
```
に別々にあり、`new-project.ps1` だけ Codex のターン上限 hook が抜けていた（新しいプロジェクトを Codex で回すと上限なしで子が走る）。
```
AFTER:
```
に別々にあって食い違い、Codex のターン上限 hook は new-project.ps1・POINTER_CLAUDE・ARCHITECTURE・MIGRATE_v4 に無かった（new-project.ps1 は写さないので、新しいプロジェクトを Codex で回すと上限なしで子が走る）。
```

**G2**（Minor 1。3 か所の言い換えをひとまとめにしていて、実際の書き換えと合わない）
BEFORE:
```
PROCESS §11.1・§11.5・§6.6 の「節目で見せる」を「次の止まりで見せる（遅くとも節目）」に
```
AFTER:
```
PROCESS §11.1 の事後の行を「次の止まりで見せる（遅くとも節目）」に、§11.5 の行名を「止まりで見せた」に、§6.6 を「この phase の終わりまでに見せる」に
```

**G3**（Minor 2。原文の括弧の種類と違う）
BEFORE:
```
扱い「次の止まり〔遅くとも節目〕でまとめて見せる」
```
AFTER:
```
扱い「次の止まり（遅くとも節目）でまとめて見せる」
```

### 確かめて commit

1. 全検査 `node --test --test-reporter=tap "scripts/test/*.test.mjs"` が `# fail 0`、診断行 `35 rows, 49 checks; against the working tree (no tag yet): v4.4.1`
2. `git -C <作業ツリー> diff --stat` が CHANGELOG.md だけ
3. `git -C <作業ツリー> commit -m "v4.4.1: CHANGELOG の背景と要約を現物に合わせる（Task 5 の review）" -- CHANGELOG.md`
4. 報告ファイル（task-5-report.md）に fix report を追記（変えたこと、回したテスト、コマンド、出力）
