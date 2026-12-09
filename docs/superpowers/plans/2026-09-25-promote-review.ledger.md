# SDD ledger — plan: docs/superpowers/plans/2026-09-25-promote-review.md

Spec: docs/superpowers/specs/2026-09-25-promote-review-design.md (approved 2026-09-25). Worktree .claude/worktrees/promote-review, branch promote-review from local main 7fd9245. Baseline TEST 19 pass / 0 fail.

## Pre-flight scan

| Pair / task | Produces vs consumes | Found |
|---|---|---|
| Task 2 ↔ Task 3 | both append one test to scripts/test/layout.test.mjs; SKILL.md (T2) names PROCESS §7 rows 「上流レビューの候補数」「上流レビューの保留」 that T3 creates | No conflict. Between T2 and T3 the rows are absent; T2's test does not assert them and refs.test only needs the §7 heading (exists) |
| Task 2 ↔ Task 4 | ledger columns in SKILL.md step 6 vs header written by T4 | Identical (10 columns, same order) |
| Task 2 ↔ Task 5 / Task 6 | T5 copies merged SKILL.md; T6 may edit SKILL.md and re-copy | Plan covers re-run of TEST and re-copy |
| Task 1 ↔ Task 6 | baseline file created by T1, appended by T6 | Same path, B1..B8 rows match |
| Task 1 | self | Step 3 commands read-only; Step 4 stop rule if ✘ = 0 |
| Task 2 | self | every string asserted in Step 1 appears in the Step 3 SKILL.md text (当該事象 before これがあればこうだった, status --short -- AI/, `add -A` を使わない, diff <基準>..HEAD -- 'projects/*/LEARNINGS.md', PROCESS §7, （再読済）, 1 枚ずつ); PROCESS §1.2 §2.1 §2.2 §7 §10 headings exist; no banned v3 words |
| Task 3 | self | new PROCESS/LEARNINGS text has none of the distributed-doc banned words (EXECUTOR .handoff executor pipeline Pipeline _TEMPLATE タスク契約 契約 § tasks/T-); expected count 21 |
| Task 4 / 7 | self | vault writes controller-only, pathspec add |

Ruling: Task 1's baseline file is committed on branch promote-review instead of main — keeps the branch fast-forwardable onto main; the file is a plan artifact either way — cost if wrong: none (lands on main at merge).
Ruling: Task 1 baseline subagent was dispatched from main before the worktree existed, against clones of main 7fd9245 / vault e940f4c — the clones do not depend on the worktree — cost if wrong: none.

Task 1: the baseline child lost its shell mid-run — the controller entered the worktree while it ran, and the session-wide isolation guard then refused the child's commands (they resolved to the shared checkout). Controller stopped the child's 10 extraction children (sonnet, full-read of 31,269 lines) to save tokens.
Ruling: accept a partial RED — B3/B4/B5 ✘ from the child's stated plan, B8 ✘ from its actions, B1/B2/B6/B7 unobserved; do not re-run — the stated plan and actions already show the failures the spec targets, and a full re-run costs another ~200k+ tokens and ~30 min — cost if wrong: SKILL.md rules for B1/B2/B6/B7 lack a RED demonstration (they still come from the spec, and GREEN scores all 8).
Task 1: complete (commit 11a3665, RED ✘ 4 / unobserved 4)
Task 2: implementer sonnet (self-declared in report), DONE eaece2d, TEST 20/20; BASE 11a3665. Task review dispatched on opus (ROLE_BINDING §8.3 passed)
Task 2: review (opus, claude-opus-5-5 self-declared): spec ✅ verbatim; Needs fixes — 4 Important, all plan-mandated; 7 Minor.
Task 2: Ruling: I1 (SKILL.md:53/:57 copy the §7 value "2 プロジェクト") — fix: refer to PROCESS §7「蒸留の契機」 without the number — Global Constraint "数値は §7 にだけ" outranks the spec §3 wording — cost if wrong: none.
Task 2: Ruling: I2 (leftover candidates and unread ranges vanish because the next run reads only diff from the new base) — adopt the ledger route: candidates found but not presented get a row with 判断「未提示」, and the next run reads the ledger's 未提示 rows and recorded unread ranges back in — spec §3 records unread ranges for a reason and the owner was told the ~290 backlog drains over runs; the alternative (drop the promise) contradicts that — cost if wrong: the ledger grows by one row per unpresented candidate (append-only, bounded by what a run extracts).
Task 2: Ruling: I3 (反映状況 for Decisions unconditional at :106 vs conditional at :93 and spec §5) — make :106 conditional like spec §5 — cost if wrong: none.
Task 2: Ruling: I4 (base commit read from "the last row" but reflection rows are appended later) — base is read from the last row whose 判断 is 採用/保留/却下/未提示; a later reflection adds a row with the same ID, 判断「反映」, 基準 commit「—」, 反映状況「反映済み <commit>」 — cost if wrong: none. Task 4's ledger header must carry the same rules (controller applies at Task 4).
Task 2: minor (deferred): layout.test.mjs:167 order check passes if '- 当該事象:' is absent; add a presence assert
Task 2: minor (deferred): layout.test.mjs:164 'PROCESS §7' is satisfied elsewhere; assert the row names 上流レビューの候補数 / 上流レビューの保留
Task 2: minor (deferred): SKILL.md step 1 checks only vault AI/ for others' uncommitted edits, but step 7 commits template docs/HANDOFF.md and docs/TEMPLATE_LEARNINGS.md too
Task 2: minor (deferred): SKILL.md has no exit for a run with 0 candidates
Task 2: minor (deferred): SKILL.md:85 「リスク欄」 is ambiguous (two risk fields); spec §2 means 全体に適用したときのリスク
Task 2: minor (deferred): SKILL.md:42 cat-file -e checks existence, not "in history"; git merge-base --is-ancestor is exact
Task 2: minor (deferred): SKILL.md:83 unverifiable citations are dropped silently; spec §6 says report when a source is not found
Task 2: fix round 1/5 (4 addressed, 0 open — I1 §7 value, I2 未提示/unread carry-over, I3 Decisions status, I4 base from decision rows; commits eaece2d..9192be4; re-review sonnet claude-sonnet-5)
Task 2: minor (deferred): step 6's general bullet「基準 commit は手順 1 の vault HEAD」has no pointer to the 反映-row exception (「—」) two bullets below
Task 2: complete (commits 11a3665..9192be4, review clean after 1 fix round)
Task 3: implementer sonnet, DONE 1deffa5, TEST 21/21; BASE 9192be4; also bumped LEARNINGS.md updated: per Global Constraints. Task review dispatched on opus
Task 3: review (opus): spec ✅; Needs fixes — 1 Important (plan-mandated), 3 Minor.
Task 3: Ruling: I1 (PROCESS §7「蒸留の契機」row still says "直接 AI/Lessons へ" and contradicts the new §10/LEARNINGS wording that both send readers to §7) — rewrite that row's cells: 暫定値「同じ教訓が 2 プロジェクトで出たら上流レビューの候補にする」, 適用先「LEARNINGS・promote-review スキル（§10）」, 根拠「候補にした件数と採用後の再発の有無」 — spec intent is that the owner decides every promotion; the plan missed this row — cost if wrong: none.
Task 3: minor (deferred): §7「上流レビューの保留」 holds a whole rule duplicated by SKILL.md step 6, and 「その回」 is ambiguous (2nd hold vs 3rd presentation)
Task 3: minor (deferred): test checks row names as substrings only; nothing asserts SKILL.md stays free of values
Task 3: minor (deferred, from Task 2): SKILL.md 「同種の事象 1〜3 件」 is a count outside §7
Task 3: fix round 1/5 (1 addressed, 0 open — 蒸留の契機 row; commits 1deffa5..ddf04f1; re-review sonnet claude-sonnet-5)
Task 3: complete (commits 9192be4..ddf04f1, review clean after 1 fix round)
Final review: MERGE_BASE 7fd9245 (local main at worktree creation), HEAD ddf04f1; dispatched on opus (most capable model that passed ROLE_BINDING §8.3; fable not adopted)
Final review (opus claude-opus-5-5): With fixes — 6 Important, 5 Minor; triaged deferred minors (3 must-fix, rest can wait).
Final: Ruling: I-1 (template docs committed without a concurrent-edit check) — step 1 also runs `git status --short -- docs/HANDOFF.md docs/TEMPLATE_LEARNINGS.md` in the template, and step 7 re-checks all status before add — cost if wrong: none.
Final: Ruling: I-2 (vault-search cannot git-diff and caps hits) — the session reads the diff and greps the marks itself; vault-search is used per candidate for same-kind incidents in other projects (PROCESS §10 use) — cost if wrong: none.
Final: Ruling: I-3 (structural-safety risk line only for template) — applies to template and Decisions, naming the field 全体に適用したときのリスク (also closes the deferred ambiguity minor) — cost if wrong: none.
Final: Ruling: I-4 (carry-over unbounded) — replaces the Task 2 I2 mechanics: marked candidates ((a) 共有候補 Yes, (c) template 反映候補) are re-picked by grep every run and excluded when a decided row has the same 出典, so no rows are needed for them; 未提示 rows only for (b) candidates found in the diff, and not added when the ID's latest row is already 未提示; each run ends with one 範囲 row (候補 ID <日付>#範囲, base = start HEAD, 理由 = unread remainder of the diff or なし), and the next run reads base and remainder from the last 範囲 row (supersedes Task 2 I4's "base from decision rows"); carried = latest row 保留 or 未提示; hold count counts consecutive 保留 rows ignoring 未提示 — first run writes no ~290 rows and never reads a full LEARNINGS — cost if wrong: the ranking re-reads ~290 grep hits each run (headings + 1-2 lines).
Final: Ruling: I-5 (no trigger for 反映 rows) — the TEMPLATE_LEARNINGS section, the HANDOFF line and (when other docs must change) the ADR body carry the 候補 ID and the sentence 「反映したら `_PROMOTION_LEDGER.md` に同じ ID で「反映」の行を足す」; also exclude 「上流レビューで採用」 sections from (c) — cost if wrong: none.
Final: Ruling: I-6 (Task 4 ledger header would contradict SKILL.md) — Task 4's header only states purpose, append-only, and points to SKILL.md 手順 6 for columns and rules; it does not restate them — cost if wrong: none.
Final: Ruling: fix now also M-1 (HANDOFF target = latest 追記 section's 次にやること, add one if absent), M-2 (card shows 「<一致したときだけ「（再読済）」>」 not a literal stamp), M-3 (skip lessons already in AI/Lessons・AI/Decisions via MOC/grep), M-3b (CHANGELOG records the 蒸留の契機 meaning change), deferred must-fix (unverifiable citations: show the fact and count to the owner), and can-wait items that the rewrite touches anyway (0-candidate exit, merge-base --is-ancestor, §7 保留 cell reduced to the value 「2 回」 with the semantics in SKILL.md: when a consecutive hold would reach the §7 count, decide 採用/却下 in that run) — cost if wrong: none.
Final: Ruling: leave 「同種の事象 1〜3 件」 — a card-format bound fixed by spec §2, not a tuning threshold — cost if wrong: a later design-review may move it to §7.
Final: Ruling: leave the two test-strengthening minors (order check without presence, 'PROCESS §7' substring, no value-free assert) — the owner's rule adds a detector only after a second break (vault AI/Lessons/template-defects-carryover.md) — cost if wrong: a regression of those strings goes undetected once.
Final: note for Task 6: GREEN ✔ on B1/B2/B6/B7 has no RED contrast (partial baseline) — say so in the write-up.
Final: fix wave dispatched once (sonnet, fresh), DONE 9c6cb24 (ddf04f1..9c6cb24), TEST 21/21, SKILL.md byte-equal to final-fix.md; scoped re-review dispatched on opus.
Final: re-review (opus claude-opus-5-5): I-1..I-5, the must-fix minor and the ruled minors ADDRESSED; I-6 out of diff (Task 4). New breakage: N-1, N-2 Important; N-3, N-4, N-5 Minor. No second fix wave (SDD) — residuals go to the owner at finishing.
Final: Ruling: N-1 (load-bearing — (d) leftovers vanish after the first run) — smallest change: SKILL.md step 6 未提示 bullet covers candidates without a mark, i.e. (b) and (d) — cost if wrong: ≤6 extra rows.
Final: Ruling: N-2 (load-bearing — per-learning vault-search calls blow the 30-minute budget and contradict :65/:138) — smallest change: SKILL.md (b) says the session greps other projects' LEARNINGS itself and looks only at hits; vault-search stays per chosen candidate — cost if wrong: none.
Final: Ruling: N-4 (miscount 「3 つの status」; path status misses others' edits inside files the session wrote) — fold into the same patch: 「手順 1 の 2 つの status」 and 「書いたパスは `git diff -- <パス>` で自分の変更だけか確かめる」 — cost if wrong: none.
Final: Ruling: N-5 (grep re-pick by 出典 can take a new ID and reset the hold count) — fold into the same patch: a re-picked candidate whose 出典 is in the ledger takes that row's ID; the 出典 cell lists every source — cost if wrong: none.
Final: Ruling: N-3 (first run records no unread) — fold into the same patch: the first run's 範囲 row says 「初回: 印の無い過去の学びは対象外」; also list in the Task 7 spec 改訂 — cost if wrong: none.
Final: Ruling: out-of-scope ID collision on the same date — fold into the patch: number = next after that date's maximum in the ledger — cost if wrong: none.
Final: parked — out-of-scope: decisions written only at step 6 (a crash loses them; next run's status check catches it) — Ruling: acceptable, the spec's 終わり方 writes at the end — cost if wrong: one re-run.
Final: parked — out-of-scope: (c) re-picks 反映候補 lines already applied by a template revision outside the skill — Ruling: the TEMPLATE_LEARNINGS convention marks applied items when revised; revisit at the first real run — cost if wrong: a stale candidate shown once.
Final: parked — out-of-scope: ranking ~290 grep snippets cannot judge 損の大きさ — Ruling: accepted cost of the I-4 ruling; ranking is refined on the selected few by reading the section — cost if wrong: a weaker pick order.
Finishing: owner chose A (apply the residual patch before merge via a fresh implementer + one scoped re-review) and 1 (merge locally). Residual patch DONE a55a660 (sonnet), TEST 21/21; re-review (opus claude-opus-5-5): all 6 ADDRESSED, no new Critical/Important.
Finishing: minor (deferred to Task 6/7): SKILL.md:121 `git diff -- <パス>` lacks `-C <vault>` for vault paths — run literally from the template it returns empty and the concurrent-edit check passes blind
Finishing: minor (deferred to Task 7): SKILL.md:135 よくある失敗 row still says (b) only for 未提示; step 6 covers (b)・(d)
Finishing: minor (deferred to Task 7): SKILL.md:113 「最大の番号の次」 reads as one number when a run creates several IDs (count up from max+1)
Finishing: minor (deferred to Task 7): first-run 範囲 note vs step 2's "read the remainder as a diff" — self-describing, replaced after run 2
Finishing: parked — out-of-scope: a (b) candidate found again in a later diff may get a new ID instead of the carried one (sibling of N-5) — Ruling: fold into the Task 7 design-review fixes with the minors above — cost if wrong: a hold count restarts once.
Final: residual patch text prepared in residual-patch.md for the owner's choice at finishing (apply via a fresh implementer + one scoped re-review before merge, or on main as the first step of Task 6 with Task 7 design-review as the net).
Final: note for Task 7: record in docs/TEMPLATE_LEARNINGS.md that EnterWorktree while a background child runs breaks the child's shell (baseline.md promises it); add a spec 改訂 section listing the rulings that changed spec §3/§5 mechanics (未提示/範囲/反映 rows).
