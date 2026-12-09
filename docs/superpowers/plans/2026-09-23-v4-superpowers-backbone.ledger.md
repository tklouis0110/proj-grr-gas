# SDD ledger — plan: docs/superpowers/plans/2026-09-23-v4-superpowers-backbone.md

Spec: docs/superpowers/specs/2026-09-23-v4-superpowers-backbone-design.md (read).
Scope of this SDD run: Task 4〜11 and Task 13 (branch v4-backbone, worktree .claude/worktrees/v4-backbone, base 8702f17).
Controller tasks done before SDD: Task 1 (48aa843, tags pushed), Task 2 (1a03d7f, pushed), Task 3 Claude part (opus pass, fable reject; Codex part running via codex exec).
Baseline: node --test "pipeline/test/*.test.mjs" → 22 pass / 0 fail.

## Pre-flight scan

| Pair / task | Produces → consumes | Finding |
|---|---|---|
| T4 → T5〜T13 | layout.test.mjs helpers read/exists/mentions/section/scaffold; later tasks append tests | consistent (names match in all later snippets) |
| T4 → T5 | refs.test.mjs skip line (T2 added archive/ + pipeline/ prefixes) → T5 replaces lines 14-15 | text in T5 matches T2's edit |
| T5 → T6 | new-project.ps1 (T5 small edits, T6 full rewrite); README/START_HERE/POINTER_CLAUDE/ARCHITECTURE/scripts README both edit | T6 anchors are post-T5 text (e.g. START_HERE `..\proj-A\` block, ARCHITECTURE tree lines after T5 removed .claude/workflows). consistent; line numbers shift → locate by quoted text |
| T6 → T8/T9/T13 | plans/<plan名>.ledger.md, specs/, plans/_archive, .opencode/agent names | referenced verbatim in T8 §3.2 and T13 CHANGELOG. consistent |
| T7 → T8/T10 | `## STD-K:` | T8 (PROCESS head) and T10 (scripts/README) cite STD-K after T7. order ok |
| T8 → T9 | PROCESS §2.2 / §3.2 / §4.4 headings kept; T8 test covers `# PROCESS`..`## 5. 受入判定`, T9 covers whole file | T8 cites "(§10)" while old §10 still exists → refs ok; T9 replaces §10 |
| T9 → T12 (controller, vault) | PROCESS §7 cites ROLE_BINDING §8.3 | text reference only; vault edit follows after SDD |
| T5/T6/T10 | scripts/README edited by three tasks | T5 retired-word test and T6 entry-doc test keep applying after T10; T10 text contains none of those words. consistent |
| T13 | global retired-word test over distributed docs | depends on T6 (_LEDGER, .opencode), T9 (PATTERNS/GLOSSARY/LEARNINGS/MASTER/ARCHITECTURE/verify*). DECISIONS excluded (T7 test covers it) |
| each task self-consistency | tests vs specified text | T4〜T13: every asserted string appears in the task's own replacement text (checked: T6 pointer strings incl. §8.2, T8 '### 2.2 plan に載せる追加規約', T9 '## 10. 学びを引く（pull 型）' and §7 rows, T10 section titles and command strings, T11 'projects/*/LEARNINGS.md', T13 CHANGELOG headings). No assertion-free tests, no mandated duplication |
| T9 | scripts/verify.ps1.template has BOM + CRLF | implementer must preserve encoding (Edit tool) |

Ruling: plan line numbers are approximate once earlier tasks have edited a file; implementers locate edits by the quoted old text, not by line number — the plan quotes the text for every edit — cost if wrong: an edit lands in the wrong place, caught by the task tests/review.
Ruling: Task 12 (vault ROLE_BINDING) runs after SDD instead of before — no SDD task reads ROLE_BINDING content, and Task 12 needs the Codex results still running — cost if wrong: none for the template branch.
Ruling: model choice — implementers claude-code `sonnet` (plan text carries the complete content; transcription + tests), task reviewers `sonnet` (passed the reviewer line 2026-09-22), fix rounds 4-5 and the final whole-branch review `opus` (claude-opus-5-5, passed 2026-09-23). fable not used as reviewer (rejected 2026-09-23) — cost if wrong: more fix rounds on large PROCESS tasks.

## Progress
Task 4: Ruling: scripts/new-project.ps1 BOM stripped (file outside the brief's list) — the file must be ASCII-only (Global Constraint) and the planned test asserts it; BOM-only one-line change — cost if wrong: none (ASCII content reads the same under PS 5.1 with or without BOM).
Task 4: minor (deferred): mentions/section helpers unused until later tasks (expected).
Task 4: complete (commits 8702f17..cfbd6af, review clean)
Task 5: complete (commits cfbd6af..52033f0, review clean; controller re-ran scripts/test → 7/0)
Task 6: complete (commits 52033f0..ca65c75, review clean)
Task 7: Ruling: STD-G closing sentence reworded to 'ROLE_BINDING §1〜7、v4 系は ROLE_BINDING §8' (plan text 'ROLE_BINDING の §1〜§7' trips refs.test's name-adjacency rule) — same meaning — cost if wrong: none (wording only).
Task 7: complete (commits ca65c75..cb82b31, review clean)
Task 8: complete (commits cb82b31..16043e8, review clean)
Task 9: Ruling: scripts/verify.ps1.template is LF on disk (plan said CRLF; .gitattributes eol=crlf covers *.ps1 only) — kept as found — cost if wrong: none.
Task 9: minor (deferred): PROCESS.md §8 intro still says "契約には書かない（§4.2）" — should read "plan には書かない（§4.2）" (outside the task's listed edits; plan omission).
Task 9: complete (commits 16043e8..fb79eda, review clean)
Task 10: Ruling: kept model names in the scripts/README applicability table's observation cells (reviewer Important, plan-mandated) — the "model names only in ROLE_BINDING" rule governs bindings (which model plays a role); dated test observations must name what was tested (same as docs/TEMPLATE_LEARNINGS) — cost if wrong: stale-looking names after a model update; mitigated by the dates and the vendor-update section.
Task 10: complete (commits fb79eda..a953eee, 1 ruling)
Task 3 (controller, recorded here): Ruling: sol/high FALSE_REJECT re-graded 2/3 → 0/3 — both v0 'Important' items are the empty implementer report (process), which the Claude-side grading (sonnet 2026-09-22, opus/fable 2026-09-23) excludes; one rule for all sets → sol/high passes (recall 16/18, fabrication 0/16) — cost if wrong: a reviewer that over-rejects on missing evidence sits in the Codex 標準 seat.
Task 11: complete (commits a953eee..0f194b0, review clean)
Task 13: Ruling: CHANGELOG v4.0 section gets two extra bullets not in the plan text — ① default bumped to claude-opus-5-5 (owner decision 2026-09-23, ADR in vault), ③ scripts/README「ベンダー更新への追従」 (added to Task 10 after the plan's CHANGELOG text was written) — cost if wrong: CHANGELOG slightly longer than planned.
Task 13: minor (deferred): CHANGELOG ⑤ keeps `docs/RESTORE_DRILL_YYYY-MM-DD.md` literally — resolve when Task 16 writes the drill file (controller).
Task 13: complete (commits 0f194b0..b353dfd, review clean)
Final review (opus, 8702f17..b353dfd): Ready to merge with fixes — Important: #1 CHANGELOG ⑤ vault restore wrong after default bump; #2 §8/ADR refs need Task 12 before merge; #3 spec B not amended for owner decisions; #4 PROCESS §4 discard command ineffective for committed tasks. Minor #5–#12.
Final: Ruling: fix wave covers #1 #3 #4 #5 #6 #7 #8 #9 #10 #11 and the refs.test dead "契約 §6" skip (#12a); #12b (design-review example line numbers) and #12c (.codex/hooks/README historical wording) parked — illustrative/historical text — cost if wrong: a later design-review re-flags them.
Final: Ruling: #2 handled by the controller — Task 12 (vault §8 + ADR) runs before finishing merges the branch — cost if wrong: none if the order holds.
Final: fix wave a1df4d2 — scoped re-review: 11/11 ADDRESSED, no new breakage; controller re-ran tests 19/19 via reviewer.

## PAUSED 2026-09-23 ~19:50 (owner going home)
- Branch v4-backbone HEAD a1df4d2: SDD tasks 4〜11, 13 complete; final review + fix wave done (re-review 11/11 addressed). NOT merged. Worktree: .claude/worktrees/v4-backbone (session entered via EnterWorktree path).
- Codex P11b (astra/high) resumed in background: `codex exec resume 01a0cdcb-129f-7133-8093-0230a619265e`, log C:/Dev/scratch/prompts-20260922/P11b.resume.log. If it died (PC sleep), resume again the same way. KEY.md is encrypted (astra-high-key.enc; key in P11b.exec.log) until the run finishes.
- Codex P11a (sol/high) done: parent verdict "reject" (FR 2/3) but re-graded to pass under the common rule (empty-report Important = process) — Ruling above.
- Next, in order: (1) Task 3 remainder on this branch: TEMPLATE_LEARNINGS entry (opus pass, fable reject, sol-high pass(re-graded), astra-high result), archive/evidence-2026-09-v4-reviewer.tar.gz + SHA256SUMS + archive/README row; (2) Task 12 vault ROLE_BINDING §8 + default claude-opus-5-5 + ADR 2026-09-23_v4-sdd-model-selection (fill §8.3 from results); (3) copy this ledger to docs/superpowers/plans/2026-09-23-v4-superpowers-backbone.ledger.md, then finishing-a-development-branch (merge to main — ask owner); (4) Tasks 14-17 (machine migration incl. superpowers project-scope 6.3.0 cleanup, design-review, restore drill + fix CHANGELOG RESTORE_DRILL date, v4.0 tag/push — ask owner before push).

## RESUMED 2026-09-23 ~18:55
- Codex P11b resumed and finished (21/21): astra/high pass (recall 18/18, fabrication 0, FR 0/3). Stop/resume recorded in its RESULTS.md.
- Task 3 remainder committed on branch: 7a929cf (TEMPLATE_LEARNINGS results table + archive/evidence-2026-09-v4-reviewer.tar.gz + SHA256SUMS + README row). Secret scan: 2 hits, both 'sk-' inside Codex encrypted blobs (same false-positive class the owner accepted).
- Task 12 committed in vault: bce8bca (ROLE_BINDING §8 appended, default claude-opus-5-5, ADR 2026-09-23_v4-sdd-model-selection). Checks: removed-lines 4 (expected), v3 section refs §1 §2 §3 §3.1 §3.3 §4 §6.1 all OK, audit-binding reads default claude-opus-5-5; its 17 pre-existing action items untouched (no -Apply). Not pushed.
- Next: finishing-a-development-branch (merge v4-backbone → main, owner confirmation), then Tasks 14-17.
