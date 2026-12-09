---
title: design-review — v4.6 の実装（英語モード・英語モードと用紙・v4.5 の既知の課題・当て札なしの版）
created: 2026-10-31
target: `e7dd87d..d0c8786`（v4.6 の 9 task を取り込んだ後。plan docs/superpowers/plans/2026-10-31-v4.6-integration.md の R1）
method: 文脈を持たない子 3 本を並列に（opus）。SDD の最終の全ブランチレビュー（superpowers requesting-code-review の code-reviewer）、design-review A = template の文書どうし（.claude/skills/design-review の手順）、B = この PC の今のハーネスで、入れずに動くか（本物のホームには `install.mjs diff all`・`status all` だけ。前後で設定の sha256 と plugin/ の一覧が同じことを確かめた。add・remove は一時のホームで）
---

# design-review — v4.6 の実装

## 採否（controller、2026-10-31）

最終レビューは「直してから merge」（Critical 0・Important 2・Minor 8。task review で後に回した Minor 23 件の仕分けを含む）。A は 6 件、B は 12 件（入れる前に直すべきものは無し）。主題にまとめると 19 で、1 本の fix wave（`.superpowers/sdd/…/final-fix-wave.md`、git の外）に入れた。

| 主題 | 出どころ | 扱い |
|---|---|---|
| Codex の `tool_response` が JSON の文字列で来ると、選んだだけの答えにフィードバックが出る | F I-1・B B-6・task 2 の Minor | 直す（文字列なら JSON.parse、読めなければ何も出さない） |
| 用紙の読みを行ごとに置くと、続けて書いた行が次の判定で「直し」に化ける。「本文」の語が 2 つの意味。(4) で受けた答えに読みが付かない | F I-2・F M-7・A R-03・A R-04・task 7 の Minor・spec の記録の builder 2 | 直す（直しでない行のまとまりごとに、最後の行の次に同じ字下げで読み。(1) と (4) で回す）。spec §2.3 も同じ形に直した（controller） |
| 英語の許可待ちは止まりに数えず Run 行を書かない、が PROCESS に無い | A R-01（英語の spec §2.10） | 直す（PROCESS §11.5 に 1 文、当て札 v4.6-1 に足す） |
| 配色の「足した文書が勝つ」が PATTERNS・ARCHITECTURE に無い | A R-02（C-7 の続き） | 直す（PATTERNS・ARCHITECTURE に括弧）。STD-C は直さず既知の課題に |
| 用紙の commit とデータ越境の繰り返し | A R-05 | 直す（既存のテストが字を守っていれば行わない） |
| APPLY_RELEASE の「組」 | A R-06 | 直す（「版の組」に） |
| Claude Code の答えの鍵に合う問いが無いとラベルを除かない／「Chat about this」の `response`／`(notes only)` | F M-1・B B-5・B B-7 | 直す |
| CLI の起動の判定（symlink）／status が写したファイルを見ない／使っていない名前 | F M-5・B B-11・F M-8 | 直す |
| 写した後の hook を動かすテストが無い | F M-4 | 直す（テストを足す） |
| README: 小さなスクリプトの exit 0、往復できないときの出口と statusLine の足し方、`node -v`、Codex の `/hooks` の文、更新の後の写し直し | F M-2・F M-6・B B-8・B-9・B-10・B-11 | 直す |
| CHANGELOG の英語モードと当て札なしの版の箇条の欠け | F M-3・task 9 の Minor | 直す |
| 貼るだけの文の pull 先（main に english-mode がまだ無い） | B B-12 | 直さない（merge の後に配る） |
| task review の Minor のうち最終レビューが「残してよい」とした 18 件 | ledger | 直さない |

範囲の外の気づき:
- この PC の Claude Code は 2026-10-31 13:25 に 2.1.316 に上がった。hook の出力の形は 2.1.314 と同じ（B）
- Codex の `request_user_input` の答えの形・止めたときの表示、OpenCode（Bun）が `file:///` の re-export を読むか、synthetic の part の見え方は、入れて確かめる plan（R2）で見る
- README のターン上限 hook の例（`matcher:""`・`bash ~/…`）は、この PC の実物の形と違う（B。v4.6 の範囲の外）

前回の記録（docs/DESIGN_REVIEW_2026-10-31_v4.6-spec.md）との照合は A の台帳による: spec の記録 38 件のうち再現 1（builder 2 → 上の 2 行目）・解消 29・消失 8（ハーネスの入出力の形。B と R2 の範囲）。
