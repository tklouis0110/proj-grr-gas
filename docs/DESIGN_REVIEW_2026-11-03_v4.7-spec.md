---
title: design-review — v4.7 spec（背骨の切り離し・プラグインの更新方針。P1）
created: 2026-11-03
target: docs/superpowers/specs/2026-11-03-backbone-decoupling-design.md（v1、未コミット）。突き合わせ先は作業ツリー .claude/worktrees/v4.7（main b22cd1c = v4.6）の PROCESS・DECISIONS・scripts/pointer.template.md・scripts/README.md・GLOSSARY・docs/APPLY_RELEASE.md・scripts/harness-files.txt・CHANGELOG・scripts/test、正本の計画 C:\Dev\superpowers-tp\plan\backbone-decoupling-plan.md（v2.3）
method: 文脈を持たない子 1 本（opus）。.claude/skills/design-review の手順（台帳 94 行・主題 75 を現物から作り、5 つの検査・等級・修正・競合・引用の再読、最後に前回の記録 design-review-T0a2-2026-11-03.md と照合）。読み取りのみ。今の文と確かめる行は grep で数えた
---

# design-review — v4.7 spec

## 特別の確かめ（依頼の 3 点）

1. **今の文**: W-1〜W-20 の今の文 25 個（W-10・W-12・W-14〜W-16・W-19 は 2〜3 個）は、どれも置き場にそのままの字で 1 件ずつある（`grep -cF`。PROCESS 488・566・553・664、DECISIONS 117・125・128・131、pointer 43・48・33、scripts/README 308・328・348・350・337・360・366・367・624・306・48、README 67、START_HERE 136、GLOSSARY 34）
2. **確かめる行**: v4.7-1〜5 の 8 個は、どれも v4.6 のそのファイルに 0 件（`git show v4.6:<path> | grep -cF`）で、対応する新しい文（W-1・W-2・W-3・W-4・W-10・W-11・W-5・W-7／W-9）に入っている
3. **§6.7 が spec に求めるもの**: frontmatter（種類・段階・用紙。foldback は承認の前なので無い）、決定の記録の後の要素の表 7 行、本文の最後の書き戻しの節、必須の要素（変更・統合・正規 → 1〜6）の「変わらない」（3）の理由、「変わる」行の書き戻し先と今の文はそろっている。外れるのは R-14（1 節 1 要素）だけ。§6.6 が spec に求める phase と節目は無い（R-09）

## 一覧

| ID | 種別 | リスク | 場所 | 一言 | 前回 ID |
|---|---|---|---|---|---|
| R-01 | 値の散在・重複 | 手間 × 毎セッション | spec:74・91・93・122・164、scripts/README.md:345-347 | 本体の版の記録が 3 か所にあり、check-backbone が毎回「版の差」を出し続ける | 前 R-01（解消。その直しの「表示して 0」が毎回残る） |
| R-02 | 矛盾・観測 | 沈黙 × 稀（判定は毎セッション） | spec:90・159・186・206 | 「見つからない（止まる）」と「クラウド（進む）」を同じ観測で分けている | 前 R-06（解消。その直しのクラウドの語が観測できない） |
| R-03 | 矛盾（規約の消失） | 沈黙 × 稀 | spec:74・214、scripts/README.md:360 | W-15 で task-brief の条件と新版の tar が消え、アダプタにも移らない | — |
| R-04 | 矛盾（規約の消失） | 沈黙 × 稀 | spec:121・218、scripts/README.md:624-626 | W-17 で ponytail の状態確認（常時注入の検出）が消える | 前 R-10（解消。寄せた先で状態確認が落ちた） |
| R-05 | 矛盾 | 沈黙 × 稀 | spec:73・194・224、DECISIONS.md:122 | 「契約＝template が持つ工程の段」と STD-K の「工程の順序は superpowers」 | 前 R-14（再現。計画 §1 の「P1 の契約は今の PROCESS」が spec:73 と W-20 に移っていない） |
| R-06 | 矛盾 | 沈黙 × 稀 | PROCESS.md:624、spec:123・171 | Supersedes する ADR を PROCESS §8 が指したまま、当て札にも無い | — |
| R-07 | 矛盾 | 沈黙 × 稀 | spec:158・202、DECISIONS.md:110 | W-9 の `<版の日付>` は書き戻しの時点で決まらず、字のまま届きうる | — |
| R-08 | 矛盾・重複 | 手間 × 委譲時 | spec:188、PROCESS.md:488、scripts/README.md:306 | builder check に「渡す範囲は plan レビューと同じ」は当てはまらず、fork_turns は二重 | 前 R-05（再現。その直しの「渡す範囲」が §6.6 の範囲と読める） |
| R-09 | 矛盾 | 手間 × 委譲時 | PROCESS.md:483、spec:38・102・140 | §6.6 が spec に求める phase と節目が無く、止まる所が 3 か所に散る | — |
| R-10 | 矛盾 | 赤 × 稀 | spec:62・93・98、plan:251 | Mac に無いハーネスが終了コードの「見つからない 1」に落ちる。決めたこと 8 は承認済みの順を変える | — |
| R-11 | 矛盾 | 赤 × 稀 | spec:38・61・103 | 「enabled = false は効かない」のに Codex の切り替えがそれに頼り、代わりの手が無い | 前 R-02（解消。残りは効かないときの手） |
| R-12 | 観測不能 | 手間 × 稀 | spec:77・93・107・127 | `warn-only` を読む呼び手が P1 の間いない | — |
| R-13 | 重複 | 手間 × 稀 | spec:119・121・216 | 区分の所属をアダプタ（superpowers の版）と scripts/README の 2 か所に置く | 前 R-03（解消。所属をアダプタへ移した先の重なり） |
| R-14 | 矛盾 | 手間 × 稀 | spec:51・52、PROCESS.md:516 | 要素 4 と 5 が同じ 2 節を書き戻し先にし、W-18・W-19 の先がどの行にも無い | — |
| R-15 | 矛盾 | 手間 × 稀 | POINTER_CLAUDE.md:68、spec:163・204・222 | pointer の解説が「前もっての答えの正本はアダプタ」と背骨の確かめを知らない | — |

## 指摘

### R-01 本体の版の記録が 3 か所にあり、check-backbone が毎回「版の差」を出し続ける
- 事実: spec:91「記録した版と今の版の差（本体を含む）・`plugin-updates` の表の差も見る」、spec:93「版の差は 1 行ずつ表示して 0」。記録した版はアダプタの「T0a の版の記録」（spec:74）、本体は止めない（spec:122）。scripts/README の版表は本体の行（2.1.280・0.154.0・1.18.32、scripts/README.md:345-347）を残す（spec:164）（再読済）
- 具体例: 守った = Codex が上がった月、plugin-updates の表に 1 行出て、その月だけ check-backbone が 1 行知らせる／破った = Codex・OpenCode は 2 日で上がる（spec:60）ので、アダプタの記録を template の版で直すまで、どのセッションも最初の出力に同じ「版の差」を出し、本当の差がその行に埋もれる。版の値も 3 か所で違う（09-23・11-03・毎月）
- 正本: plugin-updates の表（spec:121・122。マシンごと・月 1 回・本体の行を持つ）。アダプタの記録は版を決めた時点の記録で、毎セッションの比べる元にしない
- 修正: spec:91 の「記録した版と今の版の差（本体を含む）・」と spec:93 の「・版の差」を削除（句の削除、±0）。決めたこと 11（spec:164）を「版表の superpowers の 3 行と本体の 3 行を、check-backbone と plugin-updates の表を指す 2 行にする」に書き換え（±0、W-14 で −4 行）

### R-02 「見つからない（止まる）」と「クラウド（進む）」を同じ観測で分けている
- 事実: spec:90「見つからなければ推測で進めず止まって聞く。既知の 2 つのパスのどちらでもない環境（クラウド実行）では走らせず、報告に「背骨は未確認」と書く」（W-11 の spec:206 も同じ）。決めたこと 6（spec:159）の安全は「写しの無い新しいマシンで…check-backbone が止まる」に頼る（再読済）
- 具体例: 守った = Windows で `C:\Dev\superpowers-tp` が消えていたら止まって聞く／破った = ユーザー名の違う新しい Mac では 2 つのパスのどちらにも無いので「クラウド」と読み、「背骨は未確認」と書いて、自動で上がった superpowers のまま進む。クラウドでは W-1（spec:186）の雛形の写しも無く、§6.6 の plan レビューの子を立てられない
- 正本: pointer の vault の探し方（scripts/pointer.template.md:14。クラウドは「ワークスペースに追加された vault repo」で見つけたとき）。観測できる印を持つ側
- 修正: spec:90 と W-11（spec:206）の「どちらのパスでもない環境（クラウド実行）では」を「vault を上の 3（クラウド実行時）で見つけたときは」に書き換え（±0）。W-1 の括弧の「置き場は pointer の背骨の確かめの行。」を「置き場は pointer。写しの無いクラウドでは plan の承認を待つ。」に書き換え（±0）

### R-03 W-15 で task-brief の条件と新版の tar が消え、アダプタにも移らない
- 事実: scripts/README.md:360「`task-brief` が Global Constraints を載せるようになったら、PROCESS §2.2 の「Global Constraints は別のファイルで渡す」を外す」と記録先「`archive/` に新版の tar」が、W-15 の新しい行（spec:214）に無い。アダプタの中身（spec:74）にも無い（再読済）
- 具体例: 守った = 次の版の差分で task-brief の出力が変わったのを依存の一覧の sha256 で捕まえ、PROCESS §2.2 の文を外すか決める／破った = task-brief も implementer・reviewer の雛形も依存の一覧に無いので差に出ず、PROCESS.md:116-117 の理由が上流と食い違ったまま残る。次の版の tar が archive に無く、Mac で `backbone/build` の元が無い
- 正本: アダプタの依存の一覧（spec:74）
- 修正: spec:74 の「依る本文の一覧（ファイルと sha256）」に「（scripts/README:360 の十数か所と、PROCESS §2.2 が依る task-brief・implementer と reviewer の雛形）」を足す（±0）。W-15 の新しい行の記録先を「アダプタ、`archive/` に元の tar、CHANGELOG」に（±0）

### R-04 W-17 で ponytail の状態確認（常時注入の検出）が消える
- 事実: scripts/README.md:624-626「四半期の定期確認: `claude plugin list`・settings.json・config.json・`.ponytail-active` を文書の正本と突き合わせ」を、W-17（spec:218）は「月 1 回の `plugin-updates` に寄せる」に替える。plugin-updates が表にするのは版の差・区分・hook・説明文・MCP の設定（spec:121）（再読済）
- 具体例: 守った = 月 1 回、`.ponytail-active` が無く defaultMode が off であることを両マシンで確かめて台帳に書く／破った = ponytail が常時注入に落ちても（scripts/README.md:543-544「サイレントに `full`」）版は変わらないので表に出ず、誰も見ない
- 正本: scripts/README「状態確認」（scripts/README.md:555-557 のコマンド）
- 修正: W-17 の新しい文に「（上の「状態確認」も同じ月に両マシンで回し、台帳に書く）」を足す（±0）

### R-05 「契約＝template が持つ工程の段」と STD-K の「工程の順序は superpowers」
- 事実: W-20（spec:224）「契約 | template が持つ工程の段・入出力・止まる基準…」、W-5 の表題（spec:194）「template は契約を持ち」。STD-K の決定（DECISIONS.md:122）「工程の順序と状態…は superpowers が持つ」は変えない（spec:193）（再読済）
- 具体例: 守った = 段の順を変えたくなったら STD-K の決定を読み superpowers に従う／破った = GLOSSARY の「template が持つ工程の段」を読んだ controller が、段の順を PROCESS で決めてよいと読み、スキルの段を飛ばす（§0 の 1「基本設計は superpowers のまま」に反する）
- 正本: STD-K の決定（DECISIONS.md:122）。記録された意図: 計画 §0 の 1 と計画 §1 の「P1 の契約は今の PROCESS」（plan:42）
- 修正: W-20 の契約を「template が持つ、superpowers に無い規約（STD-K の決定の一覧）。今は PROCESS」に書き換え（±0）。spec:73 の中身に「（P1 では今の PROCESS。工程の順序は STD-K のとおり superpowers）」（±0）

### R-06 Supersedes する ADR を PROCESS §8 が指したまま、当て札にも無い
- 事実: PROCESS.md:624「vault の ADR（`AI/Decisions/2026-07-29_plugin-ops.md`）」。spec はこの ADR を T5 で Supersedes で改め（spec:123）、付け替えるのは「開発プラグイン」の節だけ（spec:171）。v4.7-1〜5 に §8 は無い（再読済）
- 具体例: 守った = PROCESS §8 から辿った ADR が月 1 回・区分 3 段を返す／破った = PROCESS §8 から古い ADR の「自動更新は止めない」を読む。docs/HANDOFF.md:255 も同じ
- 正本: 改めた後の ADR。ただし PROCESS を変えると当て札が増える
- 修正: 第 1 案（削除寄り）: spec:123 に「古い ADR の頭に新しい ADR への 1 行を書き、PROCESS §8・scripts/README:490 の参照は変えない」と 1 句、spec:171 の付け替えを削除（±0）。第 2 案: W と当て札 v4.7-6 を足す（+2）

### R-07 W-9 の `<版の日付>` は書き戻しの時点で決まらず、字のまま届きうる
- 事実: W-9（spec:202）「改訂: v4.7（<版の日付>）。…spec docs/superpowers/specs/2026-11-03-backbone-decoupling-design.md」。書き戻しは実装の前（spec:158）。既存の形は「注記（v4.4.1）」（DECISIONS.md:110）（再読済）
- 具体例: 守った = 版だけを書き、日付は CHANGELOG が持つ／破った = 版のコミットで埋め忘れ、`<版の日付>` のままプロジェクトの DECISIONS に三方向マージで届く（確かめる行 `pre-v4.7` は残りの字を見ない）。プロジェクトの vault で spec のパスが template のものと読めない
- 正本: DECISIONS.md:110 の形
- 修正: W-9 を「- **改訂（v4.7）**:」で始め「（<版の日付>）」を削除、spec のパスに「project_template の」を足す（±0）

### R-08 builder check に「渡す範囲は plan レビューと同じ」は当てはまらず、fork_turns は二重
- 事実: W-2（spec:188）「格・渡す範囲・Codex の `fork_turns` は §6.6 の plan レビューの子と同じ」。§6.6 が渡すのは「§11.1 の基準表と plan の「決めたこと」」（PROCESS.md:488）、雛形は「Read [DOCUMENT_PATH]」（upstream 7.0.0 builder-check-prompt.md:12）。fork_turns は PROCESS に無く scripts/README.md:306 にあり、W-18 がそこに足す（再読済）
- 具体例: 守った = spec のパスを渡し、Codex では scripts/README のとおり `fork_turns: "none"`／破った = 「同じ範囲」に従い §11.1 の表と（まだ無い）plan の決めたことを渡して、子が spec を読まずに「nothing important left」を返す
- 正本: 渡す物は雛形（spec のパス）、fork_turns は scripts/README:306（W-18）
- 修正: W-2 の括弧を「（雛形は背骨の写しの `prompts/spec-builder-check.md`。渡すのは spec のパス。格は §6.6 の plan レビューの子と同じ）」に書き換え（±0。「渡す範囲」と「Codex の `fork_turns`」を削る）

### R-09 §6.6 が spec に求める phase と節目が無く、止まる所が 3 か所に散る
- 事実: PROCESS.md:483「phase の列と各 phase の出口指標と節目かどうか（当たる S）は spec に書き、spec の承認で決まる」。spec は要素の表で §6.7 に乗る（決めたこと 1）が phase の列が無く、止まる所は spec:102（オーナーの操作）・spec:140（push を聞く。S1）・spec:38（Codex のセッションを閉じた後）に散る（再読済）
- 具体例: 守った = plan を書く controller が、Windows の T4・Mac の T4・版のタグの前で止まると spec から読む／破った = plan で節目を決め直し、§11.3 の 2（phase の列は spec の承認で 1 回で決める）を外れる
- 正本: spec（PROCESS §6.6）
- 修正: spec:140 の進め方を phase の列（各 phase の出口指標と「節目: S1／オーナーの操作」）に書き換え（+1）。代わりに spec:142 の検証の命令を出口指標の中に入れて 1 行消す（−1）

### R-10 Mac に無いハーネスが終了コードの「見つからない 1」に落ちる。決めたこと 8 は承認済みの順を変える
- 事実: spec:98「Mac は入っているハーネスだけ」、spec:93「不一致・見つからない・2 重登録 1」。入っていないハーネスの扱いが無い。Mac の記録は無く（spec:62）、計画 §6.3 の 1 は「T0b の spec（要素 6 のマシンの行）の前に要る」（plan:251）。§6 は承認済み（plan:91）（再読済）
- 具体例: 守った = Mac に OpenCode が無ければ「入っていない」と 1 行出して 0／破った = 「見つからない」で 1 になり、Mac のどのセッションも最初に止まる。Mac の T4 で気づくが、check-backbone とテストの作り直しになる
- 正本: 計画 §6.3 の 1（オーナー承認済みの順）
- 修正: spec:93 に「本体のコマンドが無いハーネスは数えず、1 行で表示して 0」を足す（±0。R-12 の句を消す分）。決めたこと 8 は Ruling でなく問いとして承認の止まりで聞く（S3）

### R-11 「enabled = false は効かない」のに Codex の切り替えがそれに頼り、代わりの手が無い
- 事実: spec:38・61「config の `enabled = false` は効かない」。spec:103 の切り替えは「公式の superpowers は `enabled = false`」で、効くかは codex exec で見るが、効かないときの手が無い（再読済）
- 具体例: 守った = 効かなければ claude-plugins-official の superpowers も `codex plugin remove` し、戻すときは入れ直す／破った = 2 重登録のまま check-backbone が 1 を返し、Windows の T4 がそこで止まって手を考え直す
- 正本: §0 の 13（オーナー承認。remove が効く手）
- 修正: spec:103 の確かめに「効かなければ `codex plugin remove superpowers@claude-plugins-official`（戻し方は入れ直し）」を足す（±0）

### R-12 `warn-only` を読む呼び手が P1 の間いない
- 事実: spec:93「`<写し>` に `warn-only` がある間は理由を表示して 0（そのマシンの T4 が済むまで）」。pointer の行がプロジェクトに届くのは両マシンの T4 の後の版のタグから（spec:127）。template の作業セッションは pointer を持たない（再読済）
- 具体例: 守った・破ったのどちらも書けない（T4 の間に pointer から check-backbone を呼ぶプロジェクトが無い）。T4 の人が手で回すときは、かえって `warn-only` を外さないと本当の結果が見えない
- 正本: —（削除）
- 修正: spec:77 の「・`warn-only`（T4 の間だけ）」、spec:93 の最後の文、spec:107 の「`warn-only` を外して」、W-13 の「`warn-only`」を削除（約 −1 行。テストのケースも 1 つ減る）

### R-13 区分の所属をアダプタ（superpowers の版）と scripts/README の 2 か所に置く
- 事実: spec:119「所属はハーネスごとに T0a の記録の区分の列が持つ（アダプタに移す）」。アダプタは superpowers の版ごとのファイル（spec:74）。W-16（spec:216）は scripts/README の小節にも「所属」を書く。plugin-updates の表も区分を持つ（spec:121）（再読済）
- 具体例: 守った = Mac に新しいプラグインを入れたら、そのマシンの plugin-updates の表の区分の列に書く／破った = superpowers と関係の無い ponytail の区分を変えるのに superpowers のアダプタ（template の版）を直し、版を上げるたびに所属の表を写す
- 正本: plugin-updates の表（マシンごと・vault）
- 修正: spec:119 の「（アダプタに移す）」を「（plugin-updates の表の区分の列）」に、W-16 の「所属・」を削除（±0）

### R-14 要素 4 と 5 が同じ 2 節を書き戻し先にし、W-18・W-19 の先がどの行にも無い
- 事実: PROCESS.md:516「正本の節はどれか 1 つの要素に属し」。spec:51（要素 4）と spec:52（要素 5）がどちらも pointer「工程」と scripts/README「背骨の写し」を書き戻し先にする。W-18（scripts/README「ハーネスの SDD 適用条件」）・W-19（README・START_HERE）はどの行にも無い（再読済）
- 具体例: 守った = W の全部が要素の行から辿れ、節ごとに要素が 1 つ／破った = 書き戻しの済みを要素の表で確かめると W-18・W-19 が漏れる
- 正本: PROCESS §6.7 の規則 1。template の文書は 7 要素の形をしていない（v4.5 spec:300）ので、決めたこと 1 の「形の手間」はここに出る
- 修正: spec:52 の書き戻し先を「（要素 4 と同じ節。中身は §2.3）」に、spec:51 に「scripts/README「ハーネスの SDD 適用条件」、README・START_HERE の参照」を足す（±0）

### R-15 pointer の解説が「前もっての答えの正本はアダプタ」と背骨の確かめを知らない
- 事実: POINTER_CLAUDE.md:68「superpowers の止まりへの前もっての答え〔PROCESS §11.3。superpowers の版で変わる〕」。W-10（spec:204）で正本はアダプタになり、W-11 で背骨の確かめが増えるが、参照の付け替え（spec:163・222）に POINTER_CLAUDE が無い（再読済）
- 具体例: 守った = 解説が「印の間はアダプタから写す」「背骨の確かめ」を挙げる／破った = 解説を読んで pointer.template を直し、アダプタとのバイト一致の試験（spec:94）が赤になる
- 正本: W-10 の印の注記
- 修正: W-19 に POINTER_CLAUDE.md:68 を足し、「〔PROCESS §11.3。backbone の印の間で、正本はアダプタ〕、背骨の確かめ（check-backbone）」に書き換え（±0）

## 決めたこと（AI）の判定

| # | 判定 | 理由 |
|---|---|---|
| 1 | ok | 今の文の検索（§6.7 の手順 2）に要る。手間は R-14 の形の食い違い程度で、「誤りなら形の手間だけ」のとおり |
| 2 | ok | 変更・統合・正規で必須は 1〜6、3 の理由もある（PROCESS.md:535-541） |
| 3 | ok | コード repo は template の場所を知らない。ただしクラウドの扱いを R-02 で足す |
| 4 | ok | 中身はマシンの置き場で版に依らない |
| 5 | ok | 結論は §6.7 の「承認の直後」と同じ。タグの理由は spec:139 が b22cd1c を指すので順に依らない（書かなくてよい） |
| 6 | ok（R-02 が前提） | タグは両マシンの T4 の後で、APPLY_RELEASE はタグの版だけを当てる（APPLY_RELEASE.md:31）。「新しいマシンで止まる」は R-02 を直して初めて成り立つ |
| 7 | ok | 計画 T6 と同じ |
| 8 | オーナーが要る | 計画 §6.3 の 1（承認済み。plan:91・251）の順を変える（S3）。さらに R-10 のとおり、Mac の記録で check-backbone の終了コードも変わりうるので「変わるのは scripts/README だけ」は言い切れない。承認の止まりで問いとして出す |
| 9 | ok | 読む人と時点が違う（英語モードの節と同じ形） |
| 10 | 変える | POINTER_CLAUDE.md:68 も足す（R-15） |
| 11 | 変える | 本体の行も plugin-updates の表を指す 1 行に（R-01）。今のままだと本体の版が 3 か所に残る |

## 文書別の要約提案

| 文書 | 現在行数 | 残す骨子 | 削減見込み |
|---|---|---|---|
| spec（本書） | 226 | 目的と §0 の表／3 層と写し／check-backbone の見る物と終了コード／切り替えと戻し方／書き戻し W-1〜20 | 約 −2（R-12・R-01 の句、R-09 の入れ替え） |
| PROCESS.md | 914 | 書き戻し後も §6.6・§6.7・§8.3 の骨子は同じ | 0（W-2 で +1） |
| DECISIONS.md | 157 | STD-K の決定の一覧は変えず、版の置き場・戻り先・依る本文の確かめだけ | 0（W-9 で +1） |
| scripts/pointer.template.md | 98 | 読む順・工程・前もっての答え（印の間）・締め | 0（W-10・W-11 で +3） |
| scripts/README.md | 656 | 背骨の版（正本の指し先）と背骨の写し（マシンの手順）を分ける | 版表 −4（R-01）・定期確認 −2（W-17）。新しい節で増える分は W-13 を §2.3・§2.4 の指し先にとどめて抑える |
| GLOSSARY.md | 48 | 体系用語に 4 語 | 0（+4。エンジンの「合っているかは…」は意味でないので削れる） |

## 優先 3 件

1. **R-02**（判定）: 背骨の確かめの安全が「止まる」と「進む」の境で決まる。今は同じ観測で分けており、写しの無いマシンで黙って進む。決めたこと 6 もこれに頼る。直しは 2 句の書き換え
2. **R-01**（速度・トークン）: 本体が上がるたびに、全セッションの最初の出力に同じ行が並び続ける。比べる元を plugin-updates の表 1 か所にすれば、句の削除で済む
3. **R-03・R-04**（判定）: 書き換えで 2 つの確かめ（task-brief の条件・ponytail の常時注入）が黙って消える。どちらも 1 句を足すだけで残せる

## 台帳の数

主題 75（行 94、複数行の主題 15）/ 重複 1 / 矛盾 12 / 観測不能 1 / 値の散在 1（R-08 は矛盾と重複の両方）

前回（C:\Dev\superpowers-tp\plan\design-review-T0a2-2026-11-03.md。計画 v2.2 の R-01〜R-18）18 件のうち 再現 2（R-05 → 今回 R-08、R-14 → 今回 R-05）/ 解消 14（うち 5 件は直しの先に別の欠け: R-01 → 今回 R-01、R-02 → R-11、R-03 → R-13、R-06 → R-02、R-10 → R-04）/ 消失→再判定 2（R-11 試験の前提は T1 で済み〔spec:63〕、R-18 は計画の中の重なりで spec は A-0x を ID で引くだけ。どちらも解消）
