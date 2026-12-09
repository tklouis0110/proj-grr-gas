---
title: design-review — v4.10（新しいプロジェクトの始め方・レビューの組み替え）
created: 2026-11-26
対象: 003a563..18648d9
target: scripts/design-docs.txt の一覧に当たるファイル。003a563..18648d9 で変わった 26 本（PROCESS.md・scripts/pointer.template.md・backbone/adapter-6.4.1-tp.1.md・backbone/prompts/role-review.md・spec-challenge.md・plan-challenge.md・backbone/roles/README.md・business/ の 3 本・gstack/SOURCE.md・.claude/skills/design-review/SKILL.md・promote-review/SKILL.md・docs/APPLY_RELEASE.md・GLOSSARY.md・scripts/design-docs.txt）と、一覧に当たる変わらないファイル（DECISIONS.md・backbone/prompts/plan-review.md・spec-builder-check.md）。backbone/roles/gstack/ の 9 本と LICENSE は中身を読まず、置き場・参照・sha256（10 本とも SOURCE.md と一致。.gitattributes:15 の -text）だけを見た。突き合わせは spec 2 本（2026-11-22-new-project-two-modes-design.md・2026-11-23-review-restructure-design.md）・scripts/README.md・scripts/review-roles.mjs・review-due.mjs・pending-work.mjs。vault（C:\Dev\GitHub\vault、HEAD 3cad5a98）の AI/Context/ROLE_BINDING.md §8 は読むだけ
method: 文脈を持たない子 1 本。design-review スキルの手順（台帳 80 行・主題 44 を現物から作り〔repo の外の scratch〕、5 つの検査・等級・修正・競合・引用の再読、最後に前回の記録 DESIGN_REVIEW_2026-11-08_v4.9-spec.md と照合）。読み取りのみ（本書だけを書いた）
---

# design-review — v4.10

場所の略: 「pointer」は scripts/pointer.template.md、「adapter」は backbone/adapter-6.4.1-tp.1.md、「spec2」は docs/superpowers/specs/2026-11-23-review-restructure-design.md、「roles/」は backbone/roles/、「prompts/」は backbone/prompts/。
範囲には v4.9（0390333 の書き戻し）と v4.9.1 も入る（003a563 は v4.8 の main）。

## 一覧

並びは 沈黙×毎セッション → 沈黙×委譲時 → 手間×毎セッション → 赤×委譲時 → 沈黙×稀 → 手間×委譲時 → 手間×稀。

| ID | 種別 | リスク | 場所 | 一言 | 前回 ID |
|---|---|---|---|---|---|
| R-01 | 矛盾（例示が規約に違反） | 沈黙 × 毎セッション | pointer:93 | vault の HEAD の確かめの例 `git log -1` はコード repo の HEAD を見る | — |
| R-02 | 矛盾（実装・記録された意図と） | 沈黙 × 委譲時 | PROCESS.md:616・624、prompts/role-review.md:29 | 所見のまとめ方と確からしさの扱いが、最後の直し（Ruling R3・G3）の前のまま。CRITICAL の確からしさ 4 以下を「記録だけ」と書く | — |
| R-03 | 矛盾（定義の漏れ） | 沈黙 × 委譲時 | PROCESS.md:490・621、pointer:56（区画 pointer:46・adapter:79） | 「最終レビューの残り」の定義が Critical・Important のままで、役の CRITICAL は §6.8 の 1 文だけ | — |
| R-04 | 矛盾（規約 A の前提を B が壊す） | 沈黙 × 委譲時 | PROCESS.md:107、adapter:65、review-roles.mjs:140 | executing-plans の plan では `**Roles:**` と認証のパスが黙って効かない（task の確認が無く、最後の確認は 50 行未満で 0） | — |
| R-05 | 矛盾（§6.7 の子の隔離） | 沈黙 × 委譲時 | PROCESS.md:556、prompts/spec-challenge.md:12 | spec の挑戦の子は、spec が指す用紙（AI の問いと推奨）を読める | — |
| R-06 | 観測不能 | 沈黙 × 委譲時 | PROCESS.md:597・601・951 | 「controller は役を足しも外しもしない」は、select の結果がどこにも残らないので破っても見えない | — |
| R-07 | 重複・冗長 | 手間 × 毎セッション | pointer:10・13・30 | vault が決まらないときの止まりが 3 か所にあり、字どおりの「vault が 2 つある」は現物の出力と合わない | — |
| R-08 | 矛盾（実装と） | 赤 × 委譲時 | PROCESS.md:594・597、review-roles.mjs:256 | 「4 つの確認点とも同じ順（select を含む）」だが、select は final と task だけ | — |
| R-09 | 値の散在・重複 | 沈黙 × 稀 | PROCESS.md:630-632・610・614・620、adapter:66、roles/README.md:9-24、roles/business/*.md:3、GLOSSARY.md:45 | 役の選び方の値（50・100・200・20）が §7 の例外に無いまま 8 か所に写り、F3 の 2 回も GLOSSARY に写る | — |
| R-10 | 観測不能（一覧の漏れ） | 沈黙 × 稀 | scripts/design-docs.txt:3-12、PROCESS.md:715・936 | review-due の一覧に scripts/README.md が無く、v4.10 の 214 行の変更（古い表を含む）が版の前のレビューから外れる | — |
| R-11 | 観測不能（名前が決まっていない） | 沈黙 × 稀 | PROCESS.md:951・653 | `Role:` の役の名前に挑戦の子が無く、§7 の「保険の役」も PROCESS で名指しされない。R3 の数が割れうる | — |
| R-12 | 重複・冗長 | 手間 × 委譲時 | PROCESS.md:612・614 | §6.8 が挑戦の子の観点（雛形の写し）と「小さな作業」の説明を持つ | — |
| R-13 | 矛盾（§1.2・§9.4 と） | 手間 × 委譲時 | PROCESS.md:54・776・603 | 「vault の内容は controller が brief に写す」と「確認点の子に spec・plan のパスを渡す」が並ぶ | — |
| R-14 | 矛盾（一覧の漏れ） | 手間 × 委譲時 | pointer:88、GLOSSARY.md:24 | 格を明示する子の列挙と役割の一覧に役の子が無い | — |
| R-15 | 矛盾（止まりの文の順） | 手間 × 委譲時 | PROCESS.md:491 | 「1 件でも当たれば止まる」が挑戦の子の文の直後に来て、挑戦の子の所見で止まると読める | — |
| R-16 | 矛盾（根拠と現行） | 手間 × 稀 | DECISIONS.md:122-123、PROCESS.md:15 | STD-K の「template が持つ規約」の一覧に確認点の型（§6.8）が無い | — |
| R-17 | 矛盾（例示が規約に違反） | 手間 × 稀 | .claude/skills/promote-review/SKILL.md:30・39・42 | 起動の例が `..\vault` のままで、`<vault>` を出す pending-work は手順 1 の最後 | — |

## 指摘

### R-01 vault の HEAD の確かめの例 `git log -1` はコード repo の HEAD を見る
- 事実: pointer:93「**作業前に vault の HEAD を確認する**（`git log -1`）」。同じ pointer の vault の git はどこも `git -C <vault> …`（pointer:18）で、起動位置はコード repo の直下（pointer:14）（再読済）
- 具体例: 守った = `git -C <vault> log -1` で vault の HEAD（例 `3cad5a98`）を見て、もう一方の PC の push を pull していないことに気づく／破った = 書いてあるとおり repo の直下で `git log -1` を打ち、コード repo の HEAD を見て「確かめた」とする。古い vault の上で spec・plan を書き、push で衝突する
- 正本: pointer:18 の書き方（`git -C <vault>`）。v4.10 で vault のパスを `<vault>` に寄せた意図（spec 2026-11-22 §2.2）
- 修正: pointer:93 の `git log -1` を `git -C <vault> log -1` に書き換え（±0 行）

### R-02 所見のまとめ方と確からしさの扱いが、最後の直し（Ruling R3・G3）の前のまま
- 事実: PROCESS.md:616「同じ `fingerprint`…の所見は 1 つにし、確からしさは最も高いものに 1 を足す（10 まで）。…4 以下は記録だけ」、prompts/role-review.md:29「controller は…4 以下は記録だけにする」。spec2:159-160 は 259551f で「出した役が違うものどうしを 1 つに…（CRITICAL は 4 以下でも少なくとも確かめる）」に直され、review-roles.mjs:188 も `c >= 5 || severity === 'CRITICAL' ? 'verify'`。PROCESS.md:624「設計の正は project_template の spec」（再読済）
- 具体例: 守った = merge の表の「扱い」の列に従い、確からしさ 4 の認証の CRITICAL を「確かめる」で読み、行を見てから直すか Ruling を書く／破った = §6.8 の文に従ってその CRITICAL を記録だけにし、直さず `Final: Ruling:` も書かずに次の plan へ進む。同じ役の 2 件を 1 つに数えて `Role:` の所見の数が表と合わない
- 正本: review-roles.mjs（記録された意図 = 259551f・8591b00 の Ruling R3・G3。§6.8:613 も「規則と値の正本は review-roles.mjs」）。spec は記録で、PROCESS と並ぶ正本にしない
- 修正: PROCESS.md:616 を参照に書き換え「**所見のまとめ方**: `review-roles.mjs merge` の表の「扱い」の列に従う（そのまま／確かめる〔該当の行を読み、確かめられなければ捨てる〕／記録だけ）。束ね方と確からしさの規則はスクリプト（表は scripts/README「確認点の役」）」（±0 行）。PROCESS.md:624 を削除（−1）。role-review.md:29 の「controller は 7 以上を…記録だけにする」を削除（±0 行。子に無関係）。あわせて scripts/README.md:460 の「まとめ方は PROCESS §6.8」を「まとめ方はスクリプト」に（一覧の外）

### R-03 「最終レビューの残り」の定義が Critical・Important のままで、役の CRITICAL は §6.8 の 1 文だけ
- 事実: PROCESS.md:490「前の plan の最終レビューの残り（最終レビューで直さずに残した Critical・Important。…`Final: Ruling:`…）が 0」、pointer:56「前の plan の最終レビューの残り（Critical・Important）がある」。役の CRITICAL を残りに入れるのは PROCESS.md:621「直さずに残した CRITICAL は、Critical・Important と同じく `Final: Ruling:` の行で」だけ。区画の pointer:46・adapter:79 も「残り（Critical・Important）が 0 なら…ローカルで merge」（再読済）
- 具体例: 守った = 最終レビューは Critical 0、data-migration の CRITICAL を直さずに残した → `Final: Ruling: CRITICAL — …` を書いて次の plan に進まず止まる／破った = 毎回読む pointer の 2 か所が「Critical・Important」だけを数えるので、役の CRITICAL を残したままローカル merge し、止まりの条件にも当たらないと読んで次の plan へ進む
- 正本: PROCESS §6.6（:490。残りの定義の置き場。§6.8:621 は同じ意図）
- 修正: PROCESS.md:490 の「直さずに残した Critical・Important」を「直さずに残した Critical・Important と確認点の役の CRITICAL（§6.8）」に（±0）。PROCESS.md:621 を削除（−1）。pointer:56 の「残り（Critical・Important）」を「残り（PROCESS §6.6）」に（±0）。区画（pointer:46・adapter:79）は v4.10 では変えない（spec2 §2.11）。次に区画を変える版で「残り（PROCESS §6.6）」にそろえる候補として CHANGELOG・HANDOFF に 1 行

### R-04 executing-plans の plan では `**Roles:**` と認証のパスが黙って効かない
- 事実: PROCESS.md:107「認証・権限・秘密、スキーマ・移行に触れる task…は役を書く。task の確認で呼ぶ（§6.8）」。adapter:65「executing-plans は task ごとのレビューを持たない」。最後の確認は review-roles.mjs:140 `if (p.total < LIMITS.none) return out;` が Roles と認証のパスを見る前に 0 を返す。executing-plans は M+H・設計（PROCESS.md:84）と PoC の全 plan（PROCESS.md:151）。根拠: spec2:298「task の役は行数の線を持たない — 保険の役で、小さな差分でも認証の穴は開く」（再読済）
- 具体例: 守った = PoC の plan で認証を直す 30 行の task に `**Roles:** security` → security の子が呼ばれる／破った = executing-plans の plan なので task の確認が無く、`select final` は 30 行で 0 を返す。Roles の security も認証のパスも見られず、知らせも出ない
- 正本: spec2:298（Ruling 6。記録された意図）。最後の確認の「50 行未満は 0」は task の確認がある SDD を前提にした線
- 修正（推奨。呼ぶ役が変わるので実装の中身としてオーナーに確かめる）: review-roles.mjs の select final で、security・data-migration の「`**Roles:**`・認証／スキーマのパス」の判定を 50 行の線の前に置く（スクリプト +3 行・試験 +1）。PROCESS.md:610 の表の行に「security・data-migration の Roles とパスは行数に依らない」を足す（±0 句）。別案（文だけ）: PROCESS.md:107 の「task の確認で呼ぶ」を「SDD は task の確認で、executing-plans は最後の確認で（差分 50 行未満では呼ばれない）」に（±0）

### R-05 spec の挑戦の子は、spec が指す用紙（AI の問いと推奨）を読める
- 事実: PROCESS.md:556「子（§5.3 の期待値・§6.6 の plan レビュー・spec の builder check・design-review）には…brief に写して渡す（用紙のファイルは読ませない）（答えの無い問いと AI の推奨は渡さない…）」。挑戦の子は列挙に無く、prompts/spec-challenge.md:12「読むのは spec と、spec が指す repo の中の文書・コード・データの置き場」。spec は PROCESS.md:555「frontmatter の `用紙:` で用紙を指し」（再読済）
- 具体例: 守った = 挑戦の子は spec 本文と現物だけを読み、前提を独立に疑う／破った = `用紙: specs/…-brief.md` を辿って `- 問い（AI …）:` と推奨を読み、同じ前提で「解くべき」と返す。独立の読みが失われても所見は形のうえで揃っているので誰も気づかない
- 正本: PROCESS.md:556（§6.7 の隔離の規約）
- 修正: PROCESS.md:556 の列挙に「・確認点の挑戦の子（§6.8）」を足す（±0）。spec-challenge.md:12 の末尾に「（spec の `用紙:` が指す用紙は読まない。PROCESS §6.7）」を足す（±0 句）。plan-challenge.md:13 にも同じ句（±0）

### R-06 「controller は役を足しも外しもしない」は、select の結果がどこにも残らないので破っても見えない
- 事実: PROCESS.md:597「controller は足しも外しもしない」、PROCESS.md:601「呼んで 0 件の役も書き、呼ばなかった役は書かない」。PROCESS.md:951 の行の形は呼んだ役ごとの `Role:` だけで、select の出力（役と理由・`review-roles: <n>`）を残す行は §11.5 に無い（再読済）
- 具体例: 守った = select が 5 役を返し、ledger の final に 5 本と reviewer の `Role:` が並ぶ／破った = 時間を理由に testing を外して 4 本だけ書く。呼ばなかった役は書かない規約なので外した跡が無く、R3 は testing の呼んだ回数を少なく数えて「所見 0 で 10 回」を遅らせる
- 正本: PROCESS.md:597（記録された意図 spec2 §0 の 24 行「AI の判断では変わらない」）
- 修正: PROCESS.md:951 の後に 1 行足す「| 選んだ役 | 同上 | `Select: <確認点> — <select の出力の役>、…（review-roles: <n>）` |」（+1）。代わりに R-12 で −2。pending-work が `Select:` と `Role:` の役を突き合わせる知らせは次の版の候補

### R-07 vault が決まらないときの止まりが 3 か所にあり、字どおりの「vault が 2 つある」は現物の出力と合わない
- 事実: pointer:10「（接続先が `tklouis0110/vault` のものだけを pending-work が認める。探す場所の一覧は pending-work の中にだけある）」、pointer:13「（vault の行が無い・「vault が見つからない」「vault が 2 つある」と出た・pending-work が無い）」、pointer:30「`pending-work.mjs` が無ければ vault の場所が分からないので、止まって聞く（上の「vault の場所」）」。pending-work.mjs:458 の出力は `vault が ${r.found.length} つある`（再読済）
- 具体例: 守った = 「`pending-work: vault` の行が無ければ止まる」の 1 文で、見つからない・3 つある・ファイルが無いのどれでも止まる／破った = 毎セッション 3 か所・約 160 字を読み、「vault が 3 つある」を字どおりの列挙に無いと読み迷う（どの場合も vault の行は出ないので、行の有無だけで足りる）
- 正本: pointer:13（止まりの置き場）。接続先の説明は GLOSSARY.md:46 にある
- 修正: pointer:13 の括弧を「（`pending-work: vault` の行が無い）」に（±0）。pointer:30 の「`pending-work.mjs` が無ければ…（上の「vault の場所」）。」を削除（±0 行）。pointer:10 の括弧を削除（±0 行）。計 約 −160 字

### R-08 「4 つの確認点とも同じ順（select を含む）」だが、select は final と task だけ
- 事実: PROCESS.md:594「確認を入れる所（確認点）は 4 つ…どれも同じ順で回す」、PROCESS.md:597「`review-roles.mjs select` が、確認点・review-package・plan から決める」。review-roles.mjs:256「確認点は final か task <N>」（使い方の誤りで終了 2）。spec と plan の点の足す子は PROCESS.md:607-608 の表で決まっている（再読済）
- 具体例: 守った = spec の点では select を回さず、builder check と spec の挑戦の子を同時に出す／破った = 「どれも同じ順」に従って `select spec` を打ち、終了 2 で止まって読み直す（spec の段には review-package も無い）
- 正本: review-roles.mjs（実装）と spec2:128（入力は `task <N>` か `final`）
- 修正: PROCESS.md:597 の「背骨の写しの `review-roles.mjs select` が」を「task と最後の確認では背骨の写しの `review-roles.mjs select` が（spec と plan は下の表の挑戦の子に決まっている）」に（±0）

### R-09 役の選び方の値が §7 の例外に無いまま 8 か所に写り、F3 の 2 回も GLOSSARY に写る
- 事実: PROCESS.md:630-632「数値の上限はすべてこの表に置く。他の規約文書は本節を参照し、値を写さない。例外は 3 つ」（review-roles の値は無い）。一方 PROCESS.md:613「選び方の規則と値の正本は `review-roles.mjs`」。50 行が PROCESS.md:610・614、adapter:66、roles/README.md:13・19・24、roles/business/*.md:3（3 本）、100・200 行が roles/README.md:15・16、ASK の 20 行が PROCESS.md:620。GLOSSARY.md:45「同じ型が 2 回で」（§7:654 の値）（再読済）
- 具体例: 守った = LIMITS.none を変える版で review-roles.mjs と scripts/README の表（スクリプトの写し）だけを直す／破った = PROCESS・adapter・roles/README・業務の役 3 本の Scope が 50 のまま残り、役の子は Scope の「差分 50 行以上」を読む。§7 の冒頭を信じた人は §7 で値を探して見つからない
- 正本: review-roles.mjs（選び方の値）と PROCESS §7（F3 の回数）。§7 の冒頭に 4 つ目の例外として書く
- 修正: PROCESS.md:631-632 の例外に「確認点の役の選び方と振り分けの目安の値（正本は `review-roles.mjs`。§6.8）」を足す（±0 行・句）。PROCESS.md:610 の「差分が 50 行以上のとき、選んだ」を「`select` が選んだ」に（±0）。adapter:66 の「50 行以上は選んだ役の子を並べ」を「選んだ役の子（PROCESS §6.8）を並べ」に（±0）。roles/README.md:9-23 の表を「役 | 出どころ」の 2 列にし、:24 を削除（−1。呼ぶ条件は scripts/README の表だけ）。業務の役 3 本の :3 の「差分 50 行以上」を削除（±0 句）。GLOSSARY.md:45 の「2 回で」を「PROCESS §7 の回数で」に（±0）

### R-10 review-due の一覧に scripts/README.md が無く、v4.10 の 214 行の変更が版の前のレビューから外れる
- 事実: scripts/design-docs.txt:3-12 に scripts/README.md が無い。PROCESS.md:715「ハーネスごとの委譲・SDD の適用可否は `scripts/README.md`「ハーネスの SDD 適用条件」が正」、PROCESS.md:936 も同じ節に依る。003a563..18648d9 で scripts/README.md は +/− 214 行。その中の scripts/README.md:403「`prompts/` | `backbone/prompts/` | PROCESS §6.6 の plan レビュー・§6.7 の spec の builder check」は、:395 だけを直した W-12 の後も役の包みと挑戦の子を挙げず、表（:398-408）に `review-roles.mjs`・`roles/` の行が無い（再読済）
- 具体例: 守った = scripts/README の規約の節を変えた版で review-due が 1 を出し、design-review の台帳に入る／破った = 正本の節（SDD 適用条件・写しの表）を変えても review-due は 0 のまま。今回の古い表も、この design-review の対象の外にある
- 正本: PROCESS.md:715・936（scripts/README を正とする規約がある）。spec2:210 の一覧は scripts/README を外す理由を書いていない
- 修正: scripts/design-docs.txt に `scripts/README.md` を 1 行足す（+1）。代わりに scripts/README.md:395 の行末の注釈（写す物の列挙。:398-408 の表と同じ中身）を削除し、表に `review-roles.mjs`・`roles/` の 2 行を足して :403 を直す（scripts/README ±0〜+1）

### R-11 `Role:` の役の名前に挑戦の子が無く、§7 の「保険の役」も PROCESS で名指しされない
- 事実: PROCESS.md:951「役は役のファイルの名前か `reviewer`・`plan-review`・`builder-check`」。挑戦の子は役のファイルでなく雛形で、出力の名は prompts/spec-challenge.md:33・plan-challenge.md:37 の `spec-challenge`・`plan-challenge`。PROCESS.md:653「保険の役と superpowers の確認役を除く」の保険の役を名指すのは roles/README.md:31 と pending-work.mjs:243 だけ（再読済）
- 具体例: 守った = `Role: spec spec-challenge — 所見 2（重大 0）・採用 2` と書き、R3 が同じ名で数える／破った = ある plan では `挑戦`、別の plan では `spec-challenge` と書き、R3 は 2 つの役に割って 10 回に届かない。§7 だけを読む人は targeted が保険の役だと分からない
- 正本: 雛形の `specialist` の名（prompts の出力）と roles/README.md:31（R3 の除く役の一覧）
- 修正: PROCESS.md:951 の「役は役のファイルの名前か」を「役は役のファイルか挑戦の子の雛形の名前（`spec-challenge`・`plan-challenge`）か」に（±0）。PROCESS.md:653 の「保険の役と superpowers の確認役を除く」を「除く役は backbone/roles/README「見直しの記録」」に（±0）

### R-12 §6.8 が挑戦の子の観点（雛形の写し）と「小さな作業」の説明を持つ
- 事実: PROCESS.md:612「挑戦の子の観点: spec は、その問題を本当に解くべきか・…`**Roles:**` があるか」は prompts/spec-challenge.md:15-27・plan-challenge.md:16-31 の観点と同じ中身。PROCESS.md:614「小さな作業: …最後の確認の役は 50 行以上…」は行動の無い説明で、表（:605-610）の言い直し（再読済）
- 具体例: 守った = §6.8 は「挑戦の子を同時に出す」と雛形のパスだけを持ち、観点を変える版は雛形の 1 か所を直す／破った = plan-challenge.md の観点を足した版で §6.8:612 が古いまま残る。plan を書くたびに読む §6.8 に約 450 字が乗る
- 正本: prompts/ の 2 本（観点の置き場）
- 修正: PROCESS.md:612 と :614 を削除（−2。約 −450 字）

### R-13 「vault の内容は controller が brief に写す」と「確認点の子に spec・plan のパスを渡す」が並ぶ
- 事実: PROCESS.md:54「（spec・plan の中身は controller が brief に写して渡す）」、PROCESS.md:776「子の作業は worktree のコード repo に閉じ、vault の内容は controller が brief に写して渡す」。一方 PROCESS.md:603「役のファイル…・review-package・spec と plan のパスを渡す」、PROCESS.md:491・608 は挑戦の子に「plan と spec のパスを渡す」（再読済）
- 具体例: 守った = 確認点の子には vault の spec・plan のパスを渡し、子は読むだけ／破った = §9.4 に従って spec・plan の中身も brief に写し、役の子の数だけ同じ数千字を渡す（パスと中身の両方）
- 正本: PROCESS §6.8:603（新しい規約で、記録された意図 spec2 §2.5 の 3）。§1.2 に例外を書く
- 修正: PROCESS.md:54 の括弧を「（spec・plan の中身は controller が brief に写して渡す。確認点の子〔§6.6〜§6.8〕には spec・plan のパスを渡す）」に（±0）。PROCESS.md:776 の「brief に写して渡す」に「（例外は §1.2）」を足す（±0）

### R-14 格を明示する子の列挙と役割の一覧に役の子が無い
- 事実: pointer:88「controller が dispatch する子（implementer・reviewer・plan レビュー・期待値の子）のモデルは dispatch のたびに格を明示する」。GLOSSARY.md:24「controller（= ARCHITECT）/ implementer / reviewer / VERIFIER | 役割。PROCESS §1」。PROCESS.md:40 は役の子を役割に足した。格を書かない子はセッションのモデル（最上位）を継ぐ（vault ROLE_BINDING.md:260）（再読済）
- 具体例: 守った = 役の子 8 人を「標準」と明示して出す（PROCESS.md:603）／破った = 毎回読む pointer の列挙に無いので格を書かずに出し、50 行以上の最後の確認のたびに最上位で 8 人が走る
- 正本: PROCESS.md:40・603
- 修正: pointer:88 の列挙に「・役の子・挑戦の子」を足す（±0）。GLOSSARY.md:24 の用語に「/ 役の子」を足す（±0）

### R-15 「1 件でも当たれば止まる」が挑戦の子の文の直後に来て、挑戦の子の所見で止まると読める
- 事実: PROCESS.md:491「…（雛形の Approve の線は spec との整合にだけ使う）。同時に plan の挑戦の子（…）を出し、所見を plan に直す。1 件でも当たれば止まる。」。止まるのは plan レビューの子の「当たる判断」で、挑戦の子の所見は §6.8:619-620 の AUTO-FIX・ASK（再読済）
- 具体例: 守った = plan レビューの子が「なし」、挑戦の子が edge-input 2 件 → plan に直して dry-run へ進む／破った = 挑戦の子の所見 1 件を「当たった」と読み、節目でない phase の plan の境目で止まってオーナーを待つ（過剰に止まる）
- 正本: PROCESS.md:491 の元の文（W-3 の前。止まるのは §11.1 の基準に当たる判断）
- 修正: PROCESS.md:491 の 2 文の順を入れ替え「…1 件でも当たれば止まる。同時に plan の挑戦の子（…）を出し、所見は §6.8 の扱いで plan に直す（止まりにしない）。」に（±0）

### R-16 STD-K の「template が持つ規約」の一覧に確認点の型（§6.8）が無い
- 事実: PROCESS.md:15「本書は superpowers に無い規約だけを持つ（どの規約かは DECISIONS STD-K の決定の 1 か所）」。DECISIONS.md:122-123「…2 段レビュー…は superpowers が持つ。template は superpowers に無い規約——判定種別 M/A/O/H、…止まる・聞く・並列の基準…——だけを持ち」に §6.8 の確認点の型が無い（ADR は vault AI/Decisions/2026-11-23_review-restructure.md にある）（再読済）
- 具体例: 守った = 「役の子は template の規約か」を STD-K の 1 か所で引ける／破った = STD-K の「2 段レビューは superpowers」を読み、§6.8 を STD-K 違反（superpowers の写し）と見て design-review で指摘するか、版上げで消す
- 正本: PROCESS.md:15（一覧の置き場は STD-K）
- 修正: DECISIONS.md:123 の一覧に「確認点の型（役の子・挑戦の子。PROCESS §6.8、vault ADR 2026-11-23_review-restructure）」を足す（±0 行・句）

### R-17 promote-review の起動の例が `..\vault` のままで、`<vault>` を出す pending-work は手順 1 の最後
- 事実: .claude/skills/promote-review/SKILL.md:30「起動: template（`project_template`）で `claude --add-dir ..\vault`」。PROCESS.md:774「`claude --add-dir <vault>`」。同じスキルの :39・40 は `git -C <vault>` を使い、`<vault>` を出す `pending-work --template`（`pending-work: vault <場所>`）は :42（再読済）
- 具体例: 守った = `node scripts/pending-work.mjs --template` の 1 行目の場所を `<vault>` として `--add-dir` と `git -C` に使う／破った = Mac の zsh で `..\vault` を打つと `..vault` になり、`<vault>` が何を指すか決まらないまま手順 1 の git を打つ
- 正本: PROCESS.md:774（`<vault>` の書き方）と GLOSSARY.md:46
- 修正: SKILL.md:30 の `claude --add-dir ..\vault` を `claude --add-dir <vault>`（`<vault>` は手順 1 の `pending-work --template` の 1 行目）に（±0）。:42 の箇条を手順 1 の先頭へ移す（±0）

## 文書別の要約提案

| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| PROCESS.md | 960 | §1 役割に役の子／§2.2 plan の 2 行（`**業務の観点:**`・`**Roles:**`）／§6.6 残りの定義に役の CRITICAL／§6.8 確認点の 6 段と表、扱い（まとめ方はスクリプトを指す 1 文）／§7 例外 4 つ・R3・F3・週次の値／§11.5 `Role:`・`Ruling F3:`（と `Select:`） | −3 行（R-02 −1・R-03 −1・R-12 −2・R-06 +1）、約 −1,000 字 |
| scripts/pointer.template.md | 99 | vault の場所（pending-work の行・無ければ止まる 1 文）／読む順／工程（背骨と pending-work・MASTER の整理）／区画（変えない）／締め | ±0 行、約 −160 字（R-07）。R-01・R-03・R-14 は字の書き換え |
| backbone/adapter-6.4.1-tp.1.md | 142 | 版と中身／対応表（役と挑戦の子は PROCESS §6.8 を指す）／区画／依る本文 20 行 | ±0（R-09 の句） |
| prompts/role-review.md | 36 | 入力のパス／約束 6 つ／出力の JSON と各欄の意味 | ±0 行、約 −60 字（R-02） |
| prompts/spec-challenge.md・plan-challenge.md | 38・42 | 役目／約束 3 つ（用紙を読まない句を足す）／観点／出力 | ±0（R-05 の句） |
| prompts/plan-review.md・spec-builder-check.md | 74・48 | 上流の写し（変えない） | 0 |
| roles/README.md | 34 | 置き場と配り方 1 段落／役と出どころの一覧（呼ぶ条件は scripts/README）／挑戦の子と包みの所在／R3 の見直しの記録 | −1 行と表の 1 列（R-09） |
| roles/business/ 3 本 | 56・51・45 | Scope（行数を除く）・出力・観点・Suppressions | ±0（R-09 の句） |
| roles/gstack/SOURCE.md | 51 | 上流・タグ・commit・sha256 の表・写さないもの・道具を前提にした行・写し直し（置き場と参照は合っている） | 0 |
| .claude/skills/design-review/SKILL.md | 133 | 手順 1〜8・出力書式（`対象:` の行）・よくある失敗 | 0 |
| .claude/skills/promote-review/SKILL.md | 141 | 前提（`<vault>`）／手順 1（pending-work --template を先頭）〜 | ±0（R-17） |
| DECISIONS.md | 158 | STD-K の一覧に確認点の型 | ±0（R-16 の句） |
| docs/APPLY_RELEASE.md | 293 | （範囲の変更は名前 1 か所。食い違いなし） | 0 |
| GLOSSARY.md | 61 | 体系用語 8 語（値を写さない・役割に役の子） | ±0（R-09・R-14） |
| scripts/design-docs.txt | 12 | 一覧に scripts/README.md | +1（R-10） |

## 優先 3 件

1. **判定（黙って役が効かない・残る）: R-02・R-03・R-04**。PROCESS §6.8 と包みが、最後の直しの前の「4 以下は記録だけ」を持ち、CRITICAL を黙って落とせる／毎回読む pointer と §6.6 の「残り」が役の CRITICAL を数えない／executing-plans（PoC の全 plan を含む）では `**Roles:**` も認証のパスも黙って効かない。R-02・R-03 は参照と句の書き換え（−2 行）、R-04 はスクリプトの 3 行（呼ぶ役が変わるのでオーナーに確かめる）
2. **速度・トークン（毎セッション）: R-01・R-07**。vault の HEAD の確かめがコード repo を見る（例を 1 語直す）／vault の止まりが 3 か所で約 160 字を毎回読む（1 文に寄せる）
3. **正本を 1 か所に（次の版で再発させない）: R-09・R-10**。§7 の「値はすべてこの表」と §6.8 の「値の正本はスクリプト」が食い違ったまま 50 が 8 か所に写る／review-due の一覧に scripts/README が無く、v4.10 で古くなった写しの表がこのレビューの外に残る

## 台帳の数

主題 44（行 80、複数行の主題 24）/ 重複 3（R-07・R-09・R-12）/ 矛盾 11（R-01〜R-05・R-08・R-13〜R-17）/ 観測不能 3（R-06・R-10・R-11）/ 値の散在 1（R-09）/ 冗長 2（R-07・R-12）。R-07・R-09・R-12 は 2 つの検査に当たる

前回（DESIGN_REVIEW_2026-11-08_v4.9-spec.md。対象は v4.9 の spec の草案）20 件のうち 再現 0 / 解消 17 / 消失→再判定 3。
- 解消 17（現物で確かめた）: R-01（pointer:31 と scripts/README.md:446 の「整理は済み」）・R-02（scripts/README.md:452 で種類 4 を入れない）・R-03（pointer:31 が MASTER の引用を指す）・R-04（週次の止まりは template の `--template`。PROCESS.md:655）・R-05（pointer:30「同じ組の別のツール呼び出しで（シェルでつながない）」）・R-06（pointer:46「節目の phase では（並列の phase は下の「そのまま」）」、名指しの指示も答え）・R-07（PROCESS.md:883 の §11.3 の 5）・R-08（pointer:31 の番号を並べる）・R-09（pointer:31 の並列では整理しない）・R-10（pending-work.mjs:60-68 が見出しのゆれを読む）・R-12（PROCESS.md:744「未追跡を含む」）・R-13（PROCESS.md:744「画面に出さず `.verify/oversize.txt` に書く」）・R-14（v4.9 spec:154 の phase の表。v4.10 の 2 本も持つ）・R-16（CHANGELOG.md:56 の札にしないものに ratchet）・R-17（CHANGELOG.md:56「そのプロジェクトを開くすべてのマシン」）・R-19（scripts/README.md:452 で種類 3 を入れない）・R-20（GLOSSARY.md:47 と PROCESS.md:648 が §9.2 を指す「行数の ratchet」）
- 消失→再判定 3: R-11（効果の測り方の受け手が 0 件）は台帳に戻し、v4.10 の spec2 §3 の 4「この版の後の 5 本の plan」を見た。受け手は template 自身の plan で 0 件にならないので再現しない（対象の文書に効果の見方の規約は無い）。R-15（v4.9 の合格 (a)）・R-18（W-13 の今の文）は v4.9 の spec の中だけの指摘で、版は出て書き戻しは済み（spec の foldback）。今回の対象の文書に当たる行が無く、再判定は「対象外」
