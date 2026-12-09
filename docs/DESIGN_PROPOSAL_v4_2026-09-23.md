---
title: v4 設計案 — superpowers を工程の背骨にし、pipeline-workflow を退役する
created: 2026-09-23
status: 検討記録（未採用。要求仕様は別途 brainstorming で作る）
scope: project_template 本体。複製先プロジェクトには影響しない
basis: 2026-09-22〜23 の検討会話。現物は v3.0.3 の PROCESS / 契約雛形 / pipeline/ と superpowers 6.3.0 のスキル本文
---

# v4 設計案

> **位置づけ**: 引継ぎ文書 `handover_project_template_v3.md`（vault 側）の D1〜D7 を、
> repo の現物と superpowers の実装に突き合わせた結果。決定ではない。決定は要求仕様 → spec → ADR の順で行う。
> go/no-go 試験の結果は `docs/TEMPLATE_LEARNINGS.md`（2026-09-22〜23）、判定表は `scripts/README.md`「ハーネスの SDD 適用条件」、
> reviewer 採用線は PROCESS §7 が正。本書は値を写さない。

## 1. 引継ぎ文書との差分（先に直すもの）

| 引継ぎ文書 | 現物 | 扱い |
|---|---|---|
| v2.2 → v2.3（削除版）→ v3.0（機構追加版） | 削除版はすでに v3.0〜v3.0.3 として出ている | 機構追加版は **v4.0**。D1 で工程の所有者が変わるので、ピン留めしたプロジェクトが追従しないことを版番号で示す |
| pipeline-workflow への言及なし | `pipeline/` 一式と STD-J が 9/20〜22 に追加された | D1 の定義（工程順序・rework 予算・run 状態・役割束縛）で **工程層構成物**。削除対象に加える |
| 4.1「契約は機械照合可能か、散文か」未回答 | 契約雛形 §6 の受入コマンドは機械照合、§3 不変条件と §6 の表は reviewer が読む散文 | **混成。接げる。** §3 は plan の Global Constraints に、§6 の表は reviewer の「必ず確認する面」に写す |
| tier は core / full の自前定義 | superpowers の brainstorming が spike / bounded / architectural を持つ | 並行の tier を作らず、core ≒ spike + bounded、full ≒ architectural に対応付ける |
| 「Codex は後追い」「open-weight は最後」 | 3 ハーネス（Claude Code / Codex / OpenCode + DeepSeek）で SDD 4 段ゲート成立（2026-09-23） | 同時に扱える。ただし実装モデルの選択はランタイム側（OpenCode の agent 定義、Codex の spawn 引数） |

## 2. なぜ pipeline-workflow を退役するか

現行 pipeline-workflow が回らない主因は 3 つで、いずれもオーナーの優先順位（速度 > トークン > Eval の過剰棄却）に逆行する。

- **起動前の儀式が長い。** prepare → digest 表示 → 承認 → materialize → workflow-input → `args.tasks` 16 項目の手組みと hash 手計算。1 項目でも書式が違えば `invalid_task_contract` で何も走らずに返る。
- **修正ループが Workflow の外にある。** 1 巡で不合格なら親へ戻り、`rework` で予算を予約し、`priorAudit` を詰め直して全体を再起動する。SDD は同じ implementer を resume して所見を渡すので、修正 1 回の費用が桁違いに小さい。
- **判定が JSON スキーマ依存で、形式不備が INCOMPLETE になる。** 実装が正しくても `evidence` 空や `cmd` 文字列の不一致で止まる。v3.0 で緩めたが「形式で落とす」構造は残る。

思想として正しく、残す価値があるのは 2 つだけ。契約と judge が同じ誤りを共有するという指摘（→ 親の pre-flight 表、L2 のみ独立監査）と、差戻し回数を機械的に数えること（→ fix round の上限とターン上限 hook）。

## 3. 三者の位置づけ

三者は同じ層にない。現行 template は規約の体系、pipeline-workflow はその委譲工程を機械化したランナー、superpowers は工程そのものを所有するスキル群。

| | 現行 template | pipeline-workflow | superpowers |
|---|---|---|---|
| 何を信用しないか | EXECUTOR の自己申告。判定は終了コードだけ | 契約と judge の共通誤り。設定の途中変更 | implementer の報告。親の文脈汚染。人間の確認待ち |
| 最適化対象 | 不可逆層の事故防止。仕様の穴の露出（A判定） | 段取りの再構築削減。設定の凍結 | 質を保った連続実行。親の文脈保護 |
| 工程状態の所有者 | ARCHITECT のセッションと vault の契約 | run.json | plan ファイルと ledger |
| 推奨 | ★★★ ドメイン層として残す | ★ 退役 | ★★★★ 工程の背骨 |

観点別の要点:

- **速度**: template は契約 1 件の固定費が重い。pipeline-workflow はさらに上乗せ。superpowers は task 間で人を待たせないが、writing-plans が実装コードまで plan に書かせる点だけ計画側が重い。
- **文脈**: superpowers だけが親の文脈保護（報告はファイル、review package は親に入れない、ledger で復帰）を設計している。template の相当物は PROCESS §7「50% で畳む」の人手規則のみ。
- **判定**: template は終了コードのみで過剰棄却が起きにくい。pipeline-workflow は形式で落とす。superpowers は reviewer が校正し Minor で止めないが、テストを再実行しない。
- **安全**: template の L 階層・ゲート・A判定・ターン上限 hook は superpowers に無い。ERP の BOM / 標準原価ではここが薄い。
- **モデル依存**: 三者とも markdown 手順への遵守がモデル依存。M判定だけが依存を持たない。これが「失敗テストを先に置けば安い executor が使える」（引継ぎ 8.1）の根拠。
- **監査証跡**: template の契約 → 後退報告 → LEARNINGS → ADR の連鎖は唯一の監査向け設計。残す。

## 4. 粒度と SDD の対応

| 段 | superpowers | 大きさ | template の相当物 |
|---|---|---|---|
| spec | brainstorming の設計文書 | 機能 1 つ | 設計文書 + ゲート |
| plan | writing-plans の 1 ファイル | task 群 | ゲート 1 つ分の契約群 |
| task | fresh implementer 1 本 + reviewer 1 本 | 数十分 | 契約 1 件 |
| step | task 内の 5 手順 | 2〜5 分 | 相当物なし |

dispatch と review の単位は task で、契約とほぼ同じ層。2〜5 分は step で implementer の内部手順。**契約を SDD の task の大きさまで下げ、220 行の契約は L2 タスクの brief としてだけ残す。**

**同時進行の設計**（superpowers が書いていないだけで、template §2.5・§9.3 と矛盾しない）:

1. 書込範囲が互いに素の task は worktree で並列。§9.3 の「別の作業ツリーを見ているか確認」は残す。
2. 依存のある task は段をずらす（task N の reviewer と task N+1 の implementer を同時に）。ステージ内の並列ではなく task をまたぐパイプライン。
3. 設計と plan は 1 スレッド（§2.5 維持）。

## 5. 推奨構成（案 B）

1. **superpowers が工程を所有する。** brainstorming → writing-plans → SDD → finishing-a-development-branch。背骨のスキル本文は改変しない（調整済みプロンプトの言い換えは遵守率を下げる。引継ぎ D1）。
2. **template は判定と階層を所有する。** M判定の必須化、フィクスチャ固定、L 階層、ゲート、A判定、匿名化チェックを plan 雛形と Global Constraints に写す。
3. **受入コマンドは親が script で 1 回走らせる。** superpowers の「reviewer は再実行しない」と template の「判定は終了コードが正」を両立させる 3 席目（§9.2「VERIFIER はスクリプト」の延長）。
4. **pipeline-workflow は退役。** 契約監査は「L2 のみ独立 agent、それ以外は親の pre-flight 表」に格下げ。
5. **writing-plans の「実装コードも書く」規則だけは tier で緩める。** 失敗テストは plan に書き（= ARCHITECT がフィクスチャを固定する）、実装は署名だけ。背骨からの唯一の意図的逸脱で、文書化が要る。

## 6. 決めるべき衝突点（要求仕様で答える）

| 衝突 | template | superpowers | 案 |
|---|---|---|---|
| テストを書くのは誰か | EXECUTOR のフィクスチャ作成を禁止（§5.3） | implementer が TDD で自分で書く | 失敗テストは planner が plan に書く。implementer は通すだけ。追加テストは可、計画済みテストの変更は不可 |
| 修正か再生成か | 不合格なら実装を捨て契約を直す（§4） | 同じ implementer を resume、最大 5 巡 | Spec Compliance ❌ が契約側の欠陥なら再生成、Code Quality の所見なら fix round。上限は PROCESS §7 の値 |
| 受入の再実行 | 独立 Eval が自分で実行 | reviewer は再実行しない | 親が script で 1 回（§5 の 3） |
| commit の主体 | EXECUTOR は commit 禁止 | implementer が task ごとに commit | worktree のブランチ上なら implementer の commit を許可。merge は親 |
| 委譲の条件 | レビューが必要な作業は委譲しない（§2.1） | review は組み込み | 「委譲するなら reviewer gate を必ず通す」に書き換え。§2.4 の PoC 除外は tier core |
| 人への質問 | EXECUTOR は止まって後退報告 | implementer は着手前に質問 | 質問の宛先は親。人には届かない。両立 |

## 7. v4 の作業範囲（案）

**残るもの**: 柱文書（内容成果物として）、契約雛形の判定部分（§3・§6）を写した plan 雛形、L 階層・ゲート・A判定、監査証跡系文書、tier 定義、ターン上限 hook、`scripts/verify.sh`、refs.test。

**消えるもの**: PROCESS §1 の役割定義・§9.1 のディスパッチ・§10 の工程本文、packet によるセッション間手渡し、role-binding の工程部分、`pipeline/` 一式（preset.mjs、presets、Workflow スクリプト、`pw_*` 生成、preset / workflow テスト）、STD-J（Supersedes で置く）。

**未確認のまま残るもの**: Codex hook の block 実発動、reviewer 試験の第 2 世代出題（複数欠陥・実務サイズ）、Codex での定義済み agent 名による委譲。

## 8. 進め方

0. **第一スライスの範囲は要件定義セッションで決める**（オーナー指示、2026-09-23）。候補は「背骨の置換を一括（§7 のとおり）」「pipeline/ 退役だけ先行」「追加のみ、削除は後」の 3 つ。§6 の衝突点はその範囲の中で答える。起動手順とプロンプトは `docs/HANDOFF.md`「追記 — 2026-09-23」。
1. 要求仕様（brainstorming の architectural パス）→ spec を `docs/superpowers/specs/` に → writing-plans。
2. 削除は先、追加は後（引継ぎ D4）。ただし同じ版の中で行う。
3. 退行確認は scratch ではなく実プロジェクトの既存タスクで行う（引継ぎ D5 の第 2 条件）。撤退条件は要求仕様で数値化する。
4. ERP のピンを先に v4.0 に上げ、残り 4 件は撤退条件に抵触しなければ順次。
