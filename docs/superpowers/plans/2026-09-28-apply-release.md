# 下ろす経路と設計文書のずれ（APPLY_RELEASE・drift）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** template の改版を既存プロジェクトへ版ごとに当てる手順（docs/APPLY_RELEASE.md）と、どのプロジェクトに何が届いていないかを測る観測（scripts/drift.mjs → vault `AI/Context/TEMPLATE_DRIFT.md`）を作り、CHANGELOG の当て札（v4.1 の 7 項目を遡って、v4.2 は上流レビュー 3 回目の 3 項目）と一緒に v4.2 として刻む。

**Architecture:** drift.mjs は 1 ファイルの ES module。純粋な関数（正規化・frontmatter・最小差分・版の比較・当て札と ADR の読み取り）を export し、末尾の CLI がそれを使って template のタグと vault の HEAD（git オブジェクトだけ）から表を作る。試験は `scripts/test/drift.test.mjs` 1 本で、一時 git repo に合成した vault を CLI に食わせる。APPLY_RELEASE.md は controller が上から実行する手順書で、drift と ADR の見出しの形を共有する（契約は試験で固定する）。

**Tech Stack:** Node.js 24（標準ライブラリだけ: `node:test`・`node:child_process`・`node:util`）、git、Markdown。コマンドは Git Bash 構文。

**Spec:** docs/superpowers/specs/2026-09-28-apply-release-design.md（オーナー承認 2026-09-28）

## 実行の前提

- cwd = `C:\Dev\GitHub\project_template`。vault = `C:\Dev\GitHub\vault`（template から見て `../vault`）
- 検査コマンド `TEST` = `node --test "scripts/test/*.test.mjs"`（基準値 **21 pass / 0 fail**。2026-09-28 に main `728049a` で確認）
- plan は承認後に main へ commit してから worktree を作る（worktree の中で plan から Global Constraints を写すため）
- 本文中の `<実行日>` は実行日（`date +%F` の出力）に置き換える
- **着手前（controller）**: template と vault の両方で `git status --short` と `git log -3 --oneline` を見る。同じ作業ツリーで別セッションが動くことがある。
  template の作業ツリーが汚れていたら、誰の変更かをオーナーに確かめるまで始めない。vault は他プロジェクトの未コミットの変更があってよい（触らない）が、`AI/Context/` に変更があれば止める。
  2026-09-28 の時点: template は main が origin より 1 commit 先（`728049a`）でクリーン。vault は main が origin より 2 commit 先（HEAD `b20a6f5`）で、`projects/proj-fs_mono_repo/`・`proj-skills-drive-classifier/` に変更中のファイル、`proj-notion-pm-tool/`・`sfa-mono-repo/` が未追跡
- **実行方法は subagent-driven-development。** vault・タグ・push を触る task と design-review は controller が直接行う。実行順:

| 段 | task | 誰が | 場所 |
|---|---|---|---|
| 1 | Task 1 → 2 → 3 → 4 | SDD（task ごとに implementer と reviewer） | worktree `.claude/worktrees/apply-release`、ブランチ `apply-release`。**local の main の先端から** `git worktree add .claude/worktrees/apply-release -b apply-release main` で切り、EnterWorktree の `path` で入る（EnterWorktree の `name` は origin/main から切るので、未 push の plan の commit が入らない） |
| 2 | 最終レビュー → ledger を保存 → ExitWorktree（keep）→ finishing-a-development-branch で main に fast-forward merge → worktree を消す | controller | main（段 3〜5 も worktree の外。隔離の中では `git -C ../vault` と変数を渡す git が拒否される） |
| 3 | Task 5（design-review） | controller | main |
| 4 | Task 6（v4.2 の版コミットとタグ） | controller | main |
| 5 | Task 7（drift の初回 → vault、HANDOFF、push の確認） | controller | main と vault |

- **Global Constraints は task-brief と別のファイルにする**（PROCESS §2.2）。worktree に入った直後に次で写し、implementer・reviewer への dispatch のたびに task-brief と一緒に渡す
  （この repo の `.gitignore` には `.superpowers/` が無いので、作業フォルダは未追跡のファイルとして `git status` に出る。commit はパス指定なので巻き込まない）:

  ```bash
  mkdir -p .superpowers/sdd/2026-09-28-apply-release
  node -e 'const fs=require("fs");const s=fs.readFileSync("docs/superpowers/plans/2026-09-28-apply-release.md","utf8");const a=s.indexOf("\n## Global Constraints\n"),b=s.indexOf("\n## Review Focus\n");if(a<0||b<a)process.exit(3);fs.writeFileSync(".superpowers/sdd/2026-09-28-apply-release/global-constraints.md",s.slice(a+1,b+1))'
  wc -l .superpowers/sdd/2026-09-28-apply-release/global-constraints.md
  ```

  Expected: exit 0、行数が 1 行出る（空でない）
- 子のモデル（vault `AI/Context/ROLE_BINDING.md` §8.2 の claude-code 行・§8.3）: implementer は `sonnet`（plan がコードを全部載せているので最安）。task reviewer と最終レビューは `opus`（`fable` は §8.3 で不採用）。fix round で implementer を上げるときは `opus`。子には自分のモデル ID を自己申告させて ledger に残す
- SDD の ledger は作業フォルダが消える前に `docs/superpowers/plans/2026-09-28-apply-release.ledger.md` へ保存する（PROCESS §3.2 と同じ手順）。dry-run の記録は同じ ledger の pre-flight に写す
- 新しく足す検査（Task 1〜4 の試験）は PROCESS §5.3 に従い、各 task の「壊した写し」の step で 1 回赤を確かめる。controller はそのコマンドと終了コードを ledger に残す
- push（template の main とタグ、vault の main とタグ）は外部への送信なので、Task 7 の最後にオーナーの了承を取ってから行う

## 設計判断（plan で決めたこと。spec の読み方）

| 論点 | 決めたこと | 理由 |
|---|---|---|
| 差の数え方（spec §4「行の差分の `<`・`>` 行の数」） | **最小の差分**（= `diff --minimal` の `<`・`>` 行の数 = n + m − 2·LCS）。drift は Myers の方法で計算する | 既定の GNU diff は発見的で、最小にならないことがある。2026-09-28 の実測で vault の 11 プロジェクト × 14 タグの 154 組のうち 120 組が `diff` と `diff --minimal` で違った（例: proj-A と v4.1 は 574 と 568）。git diff とも違う。最小だけが道具に依らず、Windows・Mac・WSL で同じ数になる。**実測の最近版とその値（spec §4・§8 の例）は 11 件とも両者で同じ**だった。APPLY_RELEASE の L0・L1 も `diff --minimal` で数える |
| vault のどこを読むか | **HEAD の git オブジェクトだけ**（`git show HEAD:…`・`git ls-tree HEAD`）。作業ツリーは読まない | spec §4 の決定性「同じ入力（2 つの HEAD）なら同じ出力」と表の頭の「HEAD の hash」。他セッションの未コミットの変更で表が動かない。帰結: 未追跡のプロジェクト（今は proj-notion-pm-tool・sfa-mono-repo）は commit されるまで表に出ない（spec §8 の 24 件は作業ツリーで数えた値で、HEAD では 23 件） |
| 出力の書き方 | 既定は stdout。`--out <ファイル>` を渡したときだけそのファイルを書く（UTF-8・LF・BOM なし）。CHANGELOG 冒頭の手順は `--out ../vault/AI/Context/TEMPLATE_DRIFT.md` を付ける | spec の「drift.mjs は vault を読むだけ。書き込み（出力と commit）は controller」と「出力ファイルを上書き」を両立させる。試験と implementer は実 vault に書けない。PowerShell の `>` は文字コードを変える（vault `AI/Lessons/2026-09-26_windows-cp874-shell-encoding.md` L23）ので、リダイレクトに頼らない |
| 届いていない項目の数え方 | 今の版より新しく、**タグのある**版の当て札の ID のうち、**戻されていない**「当てる」ADR の見出しに出ないもの | 決定 7（当てるのはタグを打った版だけ）。未リリースの版の当て札（v4.2 のタグ前）は数えない。戻した ADR の見出しの ID まで除くと、戻した版の項目が「届いた」ことになる |
| 版の変数 | APPLY_RELEASE の `<版>` はタグ名（例 `v4.1`）。ADR の見出しは `template <版> を当てる` と書く（spec の `template v<版>` と同じ文字列になる） | git のコマンドと見出しで同じ変数を使う |
| 確かめる行の書式 | 当て札の表の 4 列目に `` `<当てる先のファイル>` `<固定文字列>` `` の組を `／` で並べる。表の中の `\|` は `|` と読む | spec §2 の「当てる先のファイルごとに 1 つ」を機械で読める形にする。v4.1-7 の `| specs/ |` が表の区切りと衝突する |
| v4.2 の当て札 | 3 行: v4.2-1（2026-09-28#3）、v4.2-2（2026-09-28#1）、v4.2-3（2026-09-26#16。pointer の 2 hunk を 1 項目） | spec「次 session への注意」で §6 の「当てる項目なし」を書き換える。6b26c3b が当てる先の文書で変えたのは PROCESS と pointer だけ（`git diff v4.1 HEAD --stat` で確認） |
| 同点と食い違い | 同点のタグがあるとき、今の版は新しい方（spec §4）。書いてある版が古い方なら ⚠ が付く（spec の文言どおり）。表の `=` で同点と分かる | 今の vault に同点は 0 件。タグ同士では v3.0.1 と v3.0.2 の PROCESS が同じ |
| exit code | 0 = 表を出した、1 = 表を出せない（vault が git repo でない・projects/ が空・PROCESS を持つタグが無い・当て札が無い・--out に書けない）、2 = 使い方の誤り | PROCESS §5.3「照合を飛ばす分岐は緑にしない」: 対象 0 件で空の表を exit 0 にしない |

## Global Constraints

- implementer は計画済みのテストを変えない（足すのは可）
- task の `**Level:**` より上の層（L2 = ARCHITECTURE §11、L3 = GLOSSARY の語・概念）に触れる必要が出たら BLOCKED で返す。PATTERNS・GLOSSARY はプロジェクトに配る雛形の中身で、この repo のスクリプトの規約ではない（写す制約は無い）
- 変えてよいファイルは各 task の **Files** に出るものだけ。`PROCESS.md`・`scripts/pointer.template.md`・`MASTER.md`・`DECISIONS.md` などの規約本文と配布物は変えない（spec §1「規約本文は変えない」）。CHANGELOG は plan が示す挿入と置き換えだけにし、既存の文を書き換えない
- drift.mjs は Node の標準ライブラリだけで書く（`package.json` を作らない・`npm install` しない。この repo の `.gitignore` が `package.json` を拒む）。git は `execFileSync('git', [...])` で呼び、シェルを通さない
- **drift.mjs は vault に書かない。** vault の git オブジェクト（HEAD）だけを読み、作業ツリーと index に触れない。ファイルを書くのは `--out` で渡された 1 本だけ
- **試験は実 vault（`C:\Dev\GitHub\vault`）を読まない・書かない。** 一時ディレクトリに作る git repo だけを使い、作った直後に `core.autocrlf false` を設定する（この PC は global で `core.autocrlf=true`。true のままだと CRLF の試験ファイルが LF で commit され、CRLF を何も試さない。ERP の v4 移行 S0 で、作業ツリーの CRLF で PROCESS の差が全行 1,507 行に化けた: vault `projects/proj-erp_mono_repo/LEARNINGS.md` L14690）
- **期待値は drift.mjs の出力を写さない**（PROCESS §5.3）: 作り方から決まる値（同じ中身なら 0、3 行足したら 3）か、試験の中の別の計算（LCS の表・行の正規表現）で作る
- **照合を飛ばす分岐を緑にしない**: 対象が 0 件（プロジェクト・PROCESS を持つタグ・当て札）なら drift は exit 1 で理由を出す。試験は照合した件数も assert する
- 出力は UTF-8・BOM なし・LF。drift の想定したエラーは `drift: <日本語の 1 行>` を stderr に出し、スタックトレースを出さない
- 文言の固定（drift と手順書が共有する）: 当て札の節の見出しは `### 既存プロジェクトへの当て札`、ADR の見出しは `template <版> を当てる（採る …）` と `template <版> の当て込みを戻す`
- **ファイルは Write・Edit ツールで書く。** Git Bash の heredoc や `echo` で書き出さない（バックスラッシュが潰れる。drift.mjs の正規表現が壊れる: vault `AI/Lessons/2026-09-26_windows-cp874-shell-encoding.md` L24）。改行は LF（この repo の `.gitattributes` が `* text=auto eol=lf`）
- template の Markdown の中で vault のファイルを相対リンク（`[..](..)`）にしない。バッククォートのパスで書く（`scripts/test/refs.test.mjs`）
- commit のメッセージは plan の文面の後に、空行と `Co-Authored-By: <自分のモデル名> <noreply@anthropic.com>` の 1 行を足す（モデル名は自己申告）
- commit はパスを指定する（`git add <パス>`。この repo と vault で `git add -A`・`git add .` を使わない）。同じ作業ツリーで別セッションが動くことがある（パス指定でも、別セッションの `add -A` に吸い込まれた前例: vault `projects/proj-erp_mono_repo/LEARNINGS.md` L10543）
- 文書の文体は既存に合わせる（短文・表・太字は規約の核だけ）。frontmatter のある文書を書き換えたら `updated:` を実行日にする
- **judge が緑でも守られた証拠にならない面**（reviewer が直接確かめる）: ① APPLY_RELEASE.md が spec §3 の順序と規則（0 可否 → 1 採否 → 2 当てる → 3 確かめる → 4 記録、戻し方）を落としていないこと。試験は語の有無と ADR の見出しの形しか見ない ② CHANGELOG の差分が追加だけであること（`git diff` に `-` の行が出ない。Task 4 の冒頭の 1 行だけは置き換え） ③ drift の表の列の意味が spec §4 の表と一致すること ④ drift が vault の作業ツリーを読んでいないこと（`readFileSync` を vault のパスに使っていない）

## Review Focus

1. **CRLF と BOM が混ざる vault**（この PC は `core.autocrlf=true`。ERP の文書 4 本は先頭に BOM があり、`^---` の frontmatter の読み取りが「版なし」を返した: vault `projects/proj-erp_mono_repo/LEARNINGS.md` L14689、template `docs/TEMPLATE_LEARNINGS.md` L247）。期待: BOM 付き・CRLF の blob でも、LF の同じ中身と同じ版・同じ差になる。→ Task 1 の `normalize` の試験、Task 3 の `p-bom-crlf`（`core.autocrlf false` の repo に CRLF のまま commit する）
2. **他セッションの未コミットの変更・未追跡のプロジェクトがある vault**（2026-09-28 の vault がそう）。期待: 表は HEAD だけで決まり、作業ツリーを変えても 1 バイトも変わらない。→ Task 3 の「HEAD だけを読む」試験
3. **差の数え方が道具で違う**（`diff` と `diff --minimal` で 154 組中 120 組が違った。2026-09-28 の実測）。期待: drift の差は最小の差分で、別の計算（LCS の表）と一致する。→ Task 1 の無作為の 600 組の照合
4. **対象が 0 件で空の表が緑になる**（印字だけで緑になった `build_98 --test`: template `docs/TEMPLATE_LEARNINGS.md` L270、錨が一度も当たらず 12 本が何も検査せず緑になりえた: vault `projects/proj-gantt_pm/LEARNINGS.md` L1595）。期待: projects/ が空・vault が repo でない・引数が無いときは exit 1・2 で理由を出し、表を出さない。当て札の試験は照合した件数を数える。→ Task 3 のエラーの試験、Task 2 の判別力の試験（`pairs` と行数の突き合わせ）
5. **手順書の ADR の見出しと drift の読み取りがずれる**（手順書の文言を直して drift を直し忘れる）。期待: APPLY_RELEASE.md に書いた見出しの形に値を入れると、drift がそのまま「当てた版」「戻した版」と読む。→ Task 4 の契約の試験

---

### Task 1: 版のずれを測る純粋な関数

**Level:** L0 **Eval:** M

**Files:**
- Create: `scripts/drift.mjs`
- Create: `scripts/test/drift.test.mjs`

**Interfaces:**
- Consumes: なし
- Produces（`scripts/drift.mjs` の export。Task 2〜4 が使う）:
  - `normalize(s: string): string` — 先頭の BOM を落とし、CRLF を LF にする
  - `splitFrontmatter(s: string): { fm: Record<string,string>, body: string }` — 正規化済みの文字列の先頭の `---` ブロック
  - `lines(s: string): string[]` — 末尾の改行で空の行を作らない
  - `distance(a: string[], b: string[]): number` — 最小の `<`・`>` 行の数
  - `cmpVersion(a: string, b: string): number` — `v2.4 < v2.4.1 < v2.5 < v10.0`
  - `applied(decisions: string): Map<string, string>` — 戻されていない「当てる」ADR の版 → 見出しの行
- Produces（`scripts/test/drift.test.mjs` の冒頭。Task 2〜4 が使う）: `root`（template の直下）、`git(cwd, ...args): string`、`releases(): string[]`（版のタグ、古い順）、`lcsDistance(a, b): number`

- [ ] **Step 1: 失敗する試験を書く**

`scripts/test/drift.test.mjs` を次の内容で作る:

```js
// drift.mjs — each vault project's PROCESS against the template's release tags, and the 当て札 in CHANGELOG.
// Expected values come from how a fixture is built (the same text -> 0, three added lines -> 3) or from a
// second calculation in this file, never from drift's own output (PROCESS §5.3).
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { normalize, splitFrontmatter, lines, distance, cmpVersion, applied } from '../drift.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
// Release tags, oldest first.
const releases = () => git(root, 'tag', '-l').split('\n').map(s => s.trim()).filter(x => /^v\d+(\.\d+)*$/.test(x)).sort(cmpVersion);

// The same count by the textbook O(n·m) LCS table: an independent route to drift's number.
function lcsDistance(a, b) {
  const t = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      t[i][j] = a[i - 1] === b[j - 1] ? t[i - 1][j - 1] + 1 : Math.max(t[i - 1][j], t[i][j - 1]);
  return a.length + b.length - 2 * t[a.length][b.length];
}

test('normalize drops the BOM and turns CRLF into LF', () => {
  assert.equal(normalize('\uFEFF---\r\na: 1\r\n---\r\nx\r\n'), '---\na: 1\n---\nx\n');
  assert.equal(normalize('plain\n'), 'plain\n');
});

test('splitFrontmatter reads template_version and leaves the body without the block', () => {
  const { fm, body } = splitFrontmatter('---\ntitle: PROCESS\ntemplate_version: v2.4.1+5f272fe\n---\n# PROCESS\n');
  assert.equal(fm.template_version, 'v2.4.1+5f272fe');
  assert.equal(body, '# PROCESS\n');
  assert.deepEqual(splitFrontmatter('# no block\n'), { fm: {}, body: '# no block\n' });
});

test('lines: a final newline does not add an empty line', () => {
  assert.deepEqual(lines('a\nb\n'), ['a', 'b']);
  assert.deepEqual(lines('a\nb'), ['a', 'b']);
  assert.deepEqual(lines(''), []);
});

test('distance is the minimal count of "<" and ">" lines (agrees with an LCS table on 600 random pairs)', () => {
  assert.equal(distance(['a', 'b', 'c'], ['a', 'x', 'c']), 2);
  assert.equal(distance([], ['a', 'b']), 2);
  assert.equal(distance(['a', 'b'], ['b', 'a']), 2);
  assert.equal(distance(['a', 'b'], ['a', 'b']), 0);
  let seed = 12345;
  const rnd = n => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const pick = () => Array.from({ length: rnd(40) }, () => 'abcd'[rnd(4)]);
  let checked = 0;
  for (let i = 0; i < 600; i++) {
    const a = pick(), b = pick();
    assert.equal(distance(a, b), lcsDistance(a, b), `${a.join('')} / ${b.join('')}`);
    checked++;
  }
  assert.equal(checked, 600);
});

test('cmpVersion orders releases numerically', () => {
  assert.deepEqual(['v10.0', 'v2.5', 'v4.0', 'v2.4.1', 'v2.4'].sort(cmpVersion), ['v2.4', 'v2.4.1', 'v2.5', 'v4.0', 'v10.0']);
  assert(cmpVersion('v2.4.1+5f272fe', 'v2.4.1') > 0);
});

test('applied: an ADR heading applies a release; a later 当て込みを戻す heading takes it back', () => {
  const apply = '## ADR-101: template v4.1 を当てる（採る v4.1-1 v4.1-2／既に在る v4.1-5／採らない v4.1-3）（2026-10-01）';
  const revert = '## ADR-102: template v4.1 の当て込みを戻す（2026-10-02）';
  assert.deepEqual([...applied(`# DECISIONS\n\n${apply}\n本文\n`).keys()], ['v4.1']);
  assert.deepEqual([...applied(`${apply}\n${revert}\n`).keys()], []);
  assert.deepEqual([...applied(`${revert}\n${apply}\n`).keys()], ['v4.1']);
  assert.deepEqual([...applied('本文に template v4.1 を当てる と書いただけ\n').keys()], [], 'only headings count');
  assert.deepEqual([...applied(`${apply}\r\n## ADR-103: template v4.2 を当てる（採る v4.2-1）（2026-10-09）\r\n`).keys()].sort(cmpVersion), ['v4.1', 'v4.2']);
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test scripts/test/drift.test.mjs`
Expected: FAIL（`Cannot find module` … `scripts/drift.mjs`。drift.mjs がまだ無い）

- [ ] **Step 3: 関数を書く**

`scripts/drift.mjs` を次の内容で作る（import のうち `fs`・`path`・`fileURLToPath`・`execFileSync`・`parseArgs` は Task 3 の CLI が使う。試験の冒頭の `os`・`spawnSync`・`releases`・`lcsDistance` の一部も Task 2・3 が使う）:

```js
// drift — which template release each vault project is on, measured from its PROCESS.md, and which
// 当て札 (CHANGELOG) have not reached it. Reads git objects only: the template's release tags and HEAD,
// and the vault's HEAD — uncommitted edits and untracked projects never move the table.
// Writes nothing unless --out names a file. Spec: docs/superpowers/specs/2026-09-28-apply-release-design.md §4.
//   node scripts/drift.mjs --vault ../vault                                     (the table to stdout)
//   node scripts/drift.mjs --vault ../vault --out ../vault/AI/Context/TEMPLATE_DRIFT.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';

// BOM off, CRLF -> LF. Every comparison and count starts here.
export const normalize = s => s.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

// A normalized text -> { fm: the leading "---" block as key/value, body: the rest }.
export function splitFrontmatter(s) {
  const m = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(s);
  if (!m) return { fm: {}, body: s };
  const fm = {};
  for (const line of m[1].split('\n')) {
    const kv = /^([A-Za-z_][\w-]*):[ \t]*(.*)$/.exec(line);
    if (kv) fm[kv[1]] = kv[2].trim();
  }
  return { fm, body: s.slice(m[0].length) };
}

// Text -> lines. A final newline does not open an empty last line.
export const lines = s => (s === '' ? [] : s.replace(/\n$/, '').split('\n'));

// Minimal number of "<" and ">" lines between two line arrays (Myers; = diff --minimal = n + m - 2·LCS).
// Plain diff and git diff use heuristics and can report more; only the minimum is the same everywhere.
export function distance(a, b) {
  const n = a.length, m = b.length, max = n + m, off = max + 1;
  const v = new Int32Array(2 * max + 3);
  for (let d = 0; d <= max; d++) {
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      v[off + k] = x;
      if (x >= n && y >= m) return d;
    }
  }
  return max;
}

// v2.4 < v2.4.1 < v2.5 < v10.0. Text after the numbers (v2.4.1+5f272fe) sorts after the bare version.
export function cmpVersion(a, b) {
  const num = s => (/^v?(\d+(?:\.\d+)*)/.exec(s)?.[1] ?? '').split('.').filter(Boolean).map(Number);
  const x = num(a), y = num(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? -1) - (y[i] ?? -1);
    if (d) return d;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

const APPLY = /^#{1,6}\s.*template (v\d+(?:\.\d+)*) を当てる/;
const REVERT = /^#{1,6}\s.*template (v\d+(?:\.\d+)*) の当て込みを戻す/;

// DECISIONS -> Map(version -> heading line) of releases applied by an ADR heading and not taken back by a
// later "の当て込みを戻す" heading (docs/APPLY_RELEASE.md §4 and 戻し方).
export function applied(decisions) {
  const live = new Map();
  for (const line of normalize(decisions).split('\n')) {
    const r = REVERT.exec(line);
    if (r) { live.delete(r[1]); continue; }
    const a = APPLY.exec(line);
    if (a) live.set(a[1], line);
  }
  return live;
}
```

- [ ] **Step 4: 通ることを確かめる**

Run: `node --test scripts/test/drift.test.mjs`
Expected: PASS（`tests 6`・`pass 6`・`fail 0`）

Run: `node --test "scripts/test/*.test.mjs"`
Expected: `pass 27`・`fail 0`（基準の 21 ＋ 6）

- [ ] **Step 5: Commit**

```bash
git add scripts/drift.mjs scripts/test/drift.test.mjs
git commit -m "feat(drift): pure functions - normalize, frontmatter, minimal line distance, version order, applied ADRs"
```

- [ ] **Step 6: 壊した写しで赤を確かめる（PROCESS §5.3）**

BOM を落とす正規表現を当たらない形（先頭に `x`）に替え、BOM の試験だけが赤になることを確かめて、元に戻す（壊す場所の文字列にエスケープを含めない。ツールの入力で `\u` のエスケープが文字に化けると一致しなくなる）。

Run: `node -e 'const fs=require("fs");const [f,a,b]=process.argv.slice(1);const s=fs.readFileSync(f,"utf8");if(!s.includes(a))process.exit(3);fs.writeFileSync(f,s.replace(a,b))' scripts/drift.mjs 'export const normalize = s => s.replace(/^' 'export const normalize = s => s.replace(/^x'`
Expected: exit 0（3 なら壊す場所が見つからない。止めて報告）

Run: `node --test scripts/test/drift.test.mjs`
Expected: FAIL。`fail 1` で、落ちたのは `normalize drops the BOM and turns CRLF into LF` だけ

Run: `git checkout -- scripts/drift.mjs && git diff --quiet && echo restored`
Expected: `restored`（追跡中のファイルが commit と同じに戻った）。3 つのコマンドと終了コードを報告に書く（controller が ledger に写す）

---

### Task 2: CHANGELOG の当て札と、その判別力の試験

**Level:** L0 **Eval:** M

**Files:**
- Modify: `CHANGELOG.md`（`## v4.1 — 2026-09-27` の節の末尾と、`## 未リリース — 2026-09-28` の節の末尾に表を 1 つずつ挿入する）
- Modify: `scripts/drift.mjs`（末尾に関数を 2 つ足す）
- Modify: `scripts/test/drift.test.mjs`（import の行を 1 行置き換え、末尾に試験を 2 つ足す）

**Interfaces:**
- Consumes: Task 1 の `normalize`・`cmpVersion`、試験の `root`・`git`・`releases`
- Produces（`scripts/drift.mjs` の export。Task 3・4 が使う）:
  - `parseCards(changelog: string): Array<{ id: string, version: string, n: number, checks: Array<{ file: string, text: string }> }>` — すべての `### 既存プロジェクトへの当て札` の表の行
  - `templatePath(file: string): string | null` — `vault:X` → `X`、`code:CLAUDE.md`・`code:AGENTS.md` → `scripts/pointer.template.md`、ほかは null
- Produces（CHANGELOG）: 当て札 `v4.1-1`〜`v4.1-7`・`v4.2-1`〜`v4.2-3`（Task 3 の「届いていない項目」、Task 6 の版の節）

- [ ] **Step 1: 失敗する試験を書く**

`scripts/test/drift.test.mjs` の drift.mjs の import の行を次の 1 行に置き換える:

```js
import { normalize, splitFrontmatter, lines, distance, cmpVersion, applied, parseCards, templatePath } from '../drift.mjs';
```

同じファイルの末尾に足す:

```js
test('当て札: v4.1 has rows 1-7 and v4.2 rows 1-3, each naming a check per target file', () => {
  const cards = parseCards(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'));
  const ids = v => cards.filter(c => c.version === v).map(c => c.id);
  assert.deepEqual(ids('v4.1'), ['v4.1-1', 'v4.1-2', 'v4.1-3', 'v4.1-4', 'v4.1-5', 'v4.1-6', 'v4.1-7']);
  assert.deepEqual(ids('v4.2'), ['v4.2-1', 'v4.2-2', 'v4.2-3']);
  assert.deepEqual(cards.find(c => c.id === 'v4.1-7').checks, [{ file: 'vault:MASTER.md', text: '| specs/ |' }]);
  assert.deepEqual(cards.find(c => c.id === 'v4.1-1').checks.map(c => c.file), ['vault:PROCESS.md', 'code:CLAUDE.md']);
  assert.equal(templatePath('code:AGENTS.md'), 'scripts/pointer.template.md');
  assert.equal(templatePath('vault:PROCESS.md'), 'PROCESS.md');
  assert.equal(templatePath('code:README.md'), null);
});

test('当て札: every check string is absent from the previous release and present in its own (the tag, or the working tree before the tag)', t => {
  const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  const cards = parseCards(changelog);
  const rowsInText = normalize(changelog).split('\n').filter(l => /^\| v\d+(\.\d+)*-\d+ \|/.test(l)).length;
  assert.equal(cards.length, rowsInText, 'every 当て札 row is parsed');
  assert(cards.length >= 10, `v4.1 has 7 rows and v4.2 has 3; parsed ${cards.length}`);
  assert.equal(new Set(cards.map(c => c.id)).size, cards.length, 'IDs are unique');
  const tags = releases();
  const at = (ref, f) => (ref ? git(root, 'show', `${ref}:${f}`) : fs.readFileSync(path.join(root, f), 'utf8'));
  const count = (text, s) => normalize(text).split('\n').filter(l => l.includes(s)).length;   // grep -cF
  const bad = [], untagged = new Set();
  let pairs = 0;
  for (const c of cards) {
    assert(c.checks.length > 0, `${c.id} names no check`);
    const prev = tags.filter(x => cmpVersion(x, c.version) < 0).at(-1);
    assert(prev, `${c.id}: no release before ${c.version}`);
    const own = tags.includes(c.version) ? c.version : null;   // no tag yet -> the working tree is the release candidate
    if (!own) untagged.add(c.version);
    for (const { file, text } of c.checks) {
      const f = templatePath(file);
      assert(f, `${c.id}: ${file} maps to no template file`);
      const before = count(at(prev, f), text), after = count(at(own, f), text);
      pairs++;
      if (before !== 0 || after < 1) bad.push(`${c.id} ${file} "${text}": ${prev}=${before} ${own ?? 'working tree'}=${after}`);
    }
  }
  t.diagnostic(`${cards.length} rows, ${pairs} checks; against the working tree (no tag yet): ${[...untagged].join(', ') || 'none'}`);
  assert(pairs >= 13, `v4.1 has 10 checks and v4.2 has 3; counted ${pairs}`);
  assert.deepEqual(bad, []);
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test scripts/test/drift.test.mjs`
Expected: FAIL（`SyntaxError: The requested module '../drift.mjs' does not provide an export named 'parseCards'`）

- [ ] **Step 3: 関数を足す**

`scripts/drift.mjs` の末尾に足す:

```js
// Rows of every "### 既存プロジェクトへの当て札" table in CHANGELOG: | ID | 内容 | 当てる先 | 確かめる行 |.
// 確かめる行 holds one "`<file>` `<fixed string>`" pair per target file, joined by ／; "\|" stands for "|".
export function parseCards(changelog) {
  const cards = [];
  let inside = false;
  for (const line of normalize(changelog).split('\n')) {
    if (/^#/.test(line)) { inside = /^###\s+既存プロジェクトへの当て札\s*$/.test(line); continue; }
    const id = inside && /^\|\s*(v\d+(?:\.\d+)*)-(\d+)\s*\|/.exec(line);
    if (!id) continue;
    const cells = line.split(/(?<!\\)\|/).slice(1, -1);
    const checks = [...(cells[3] ?? '').matchAll(/`((?:vault|code):[^`]+)`\s*`((?:\\\||[^`])+)`/g)]
      .map(m => ({ file: m[1], text: m[2].replace(/\\\|/g, '|') }));
    cards.push({ id: `${id[1]}-${id[2]}`, version: id[1], n: Number(id[2]), checks });
  }
  return cards;
}

// Where a 当て札's target file lives in the template: code:CLAUDE.md and code:AGENTS.md are the pointer.
export function templatePath(file) {
  if (/^code:(CLAUDE|AGENTS)\.md$/.test(file)) return 'scripts/pointer.template.md';
  return file.startsWith('vault:') ? file.slice('vault:'.length) : null;
}
```

Run: `node --test scripts/test/drift.test.mjs`
Expected: FAIL。落ちるのは 2 つの当て札の試験だけ（表がまだ無い: `ids('v4.1')` が `[]`、`parsed 0`）。Task 1 の 6 つは pass

- [ ] **Step 4: v4.1 の当て札を CHANGELOG に入れる**

`CHANGELOG.md` の `## v4.0 — 2026-09-23` の行の直前（v4.1 の節の最後の箇条の後、空行 1 つを挟んで）に次の block を入れる。block の後にも空行 1 つを置く。v4.1 の節の既存の文は変えない:

```markdown
### 既存プロジェクトへの当て札

当てる手順は docs/APPLY_RELEASE.md。確かめる行は当てる先のファイルごとの固定文字列で、v4.0 のそのファイルに 0 件、v4.1 に 1 件以上ある（2026-09-28 に両方のタグで実測）。

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.1-1 | Global Constraints を task-brief と別のファイルにし、dispatch のたびに implementer と reviewer の両方に渡す（上流レビュー 2026-09-26#5） | `vault:PROCESS.md` §2.2／`code:CLAUDE.md` 工程 | `vault:PROCESS.md` `Global Constraints は task-brief と別のファイル`／`code:CLAUDE.md` `Global Constraints を task-brief と別に渡す` |
| v4.1-2 | 承認前の plan の dry-run を、実装と同じ隔離の中で回す（上流レビュー 2026-09-26#14、オーナー判断 2026-09-27） | `vault:PROCESS.md` §2.2／`code:CLAUDE.md` 工程 | `vault:PROCESS.md` `plan の自己点検に 1 項目足す（dry-run）`／`code:CLAUDE.md` `dry-run` |
| v4.1-3 | 新しく足す検査は、壊した写しで 1 回、狙った理由で赤になることを確かめる（上流レビュー 2026-09-26#1） | `vault:PROCESS.md` §5.3 | `vault:PROCESS.md` `壊した写しで 1 回` |
| v4.1-4 | 上流レビュー: §7「蒸留の契機」の意味の変更と件数の 2 行、§10 の参照、pointer の Review Focus と不具合調査に `AI/Lessons` | `vault:PROCESS.md` §7・§10／`code:CLAUDE.md` 工程 | `vault:PROCESS.md` `上流レビューの候補にする`／`code:CLAUDE.md` `AI/Lessons` |
| v4.1-5 | §7 撤退条件（v4）の確定（ERP の試行 3 件が出どころ） | `vault:PROCESS.md` §7 | `vault:PROCESS.md` `2 plan 続いたら` |
| v4.1-6 | pointer 末尾のプロジェクト固有の欄（`local:start`〜`local:end`） | `code:CLAUDE.md` 末尾 | `code:CLAUDE.md` `local:start` |
| v4.1-7 | MASTER の文書一覧に `specs/` の行 | `vault:MASTER.md` 文書一覧 | `vault:MASTER.md` `\| specs/ \|` |
```

- [ ] **Step 5: v4.2 の当て札を CHANGELOG に入れる**

`CHANGELOG.md` の `## v4.1 — 2026-09-27` の行の直前（`## 未リリース — 2026-09-28` の節の箇条の後、空行 1 つを挟んで）に次の block を入れる。block の後にも空行 1 つを置く:

```markdown
### 既存プロジェクトへの当て札

確かめる行は v4.1 のそのファイルに 0 件、この版に 1 件以上ある。

| ID | 内容 | 当てる先 | 確かめる行 |
|---|---|---|---|
| v4.2-1 | 期待値は、検査する道具の出力を写さず、仕様・原本の定義から別の計算で作る（上流レビュー 2026-09-28#3） | `vault:PROCESS.md` §5.3 | `vault:PROCESS.md` `検査する道具の出力を写さず` |
| v4.2-2 | 受入の緑が示すのは通った経路だけ。照合を飛ばす分岐は緑にせず、報告は通った経路と通らなかった経路を分ける（上流レビュー 2026-09-28#1） | `vault:PROCESS.md` §5.3 | `vault:PROCESS.md` `受入の緑が示すのは、通った経路だけ` |
| v4.2-3 | 継続セッションは最初に `git status`（コード repo と、vault はこのプロジェクトの分だけ）と MASTER「現在地」の食い違いを見る。締めの 3 に「実 DB・外部に書いたらその場で現在地を書き直す」（上流レビュー 2026-09-26#16。入口の 2 か所） | `code:CLAUDE.md` 読む順・締めの手順 | `code:CLAUDE.md` `締めを飛ばしたセッションの痕跡` |
```

- [ ] **Step 6: 通ることを確かめる**

Run: `node --test scripts/test/drift.test.mjs`
Expected: PASS（`pass 8`・`fail 0`）。判別力の試験の diagnostic に `10 rows, 13 checks; against the working tree (no tag yet): v4.2` が出る

Run: `node --test "scripts/test/*.test.mjs"`
Expected: `pass 29`・`fail 0`

Run: `git diff --stat -- CHANGELOG.md`
Expected: `1 file changed, 24 insertions(+)`（削除 0。既存の文を変えていない。v4.1 の表の block 14 行と v4.2 の 10 行）

- [ ] **Step 7: Commit**

```bash
git add CHANGELOG.md scripts/drift.mjs scripts/test/drift.test.mjs
git commit -m "docs(changelog): 当て札 for v4.1 (7, retroactive) and the unreleased v4.2 (3); drift reads them and a test proves each check string discriminates"
```

- [ ] **Step 8: 壊した写しで赤を確かめる（PROCESS §5.3）**

v4.1-5 の確かめる行を、v4.0 にも在る文字列（`撤退条件`）に替え、判別力の試験が v4.1-5 を名指しして赤になることを確かめて、元に戻す。

Run: `node -e 'const fs=require("fs");const [f,a,b]=process.argv.slice(1);const s=fs.readFileSync(f,"utf8");if(!s.includes(a))process.exit(3);fs.writeFileSync(f,s.replace(a,b))' CHANGELOG.md '`vault:PROCESS.md` `2 plan 続いたら`' '`vault:PROCESS.md` `撤退条件`'`
Expected: exit 0

Run: `node --test scripts/test/drift.test.mjs`
Expected: FAIL。`fail 1` で、落ちたのは判別力の試験だけ。出力に `v4.1-5 vault:PROCESS.md "撤退条件": v4.0=` があり、`=` の後が 1 以上

Run: `git checkout -- CHANGELOG.md && git diff --quiet && echo restored`
Expected: `restored`。3 つのコマンドと終了コードを報告に書く

---

### Task 3: 表を作る CLI

**Level:** L0 **Eval:** M

**Files:**
- Modify: `scripts/drift.mjs`（末尾に CLI を足す）
- Modify: `scripts/test/drift.test.mjs`（末尾に試験を 4 つ足す）

**Interfaces:**
- Consumes: Task 1 の全関数、Task 2 の `parseCards`、CHANGELOG の当て札（template の HEAD から読む）
- Produces:
  - コマンド `node scripts/drift.mjs --vault <vault> [--out <file>]`。exit 0 = 表を出した、1 = 表を出せない、2 = 使い方の誤り
  - 表の列（この順）: `プロジェクト | 書いてある版 | 実測の最近版（独自の量） | 最新版との差 | 当てた版 | 食い違い | 届いていない項目 | MASTER 行数`。
    実測の最近版は `v2.3（0）`、同点は `v3.0.2=（0）`、PROCESS が無ければ `—`。食い違いは `⚠` か空。届いていない項目は `v4.1-1, v4.1-2` の形、無ければ `なし`、今の版が v4 系でなければ `—`
  - 表の頭の行: `- 測った日:`、`` - template: `<7 桁>`（最新タグ <tag>。<tag> の MASTER は <n> 行） ``、`` - vault: `<7 桁>`（HEAD だけを読む。…） ``、`- 書いてある版:`、`- 実測の最近版:`（`<値> ×<件数>` を `、` で並べる）
  - export `survey(vault)`・`render(survey, date)`・`main(argv)`（試験は CLI を子プロセスで走らせる）

- [ ] **Step 1: 失敗する試験を書く**

`scripts/test/drift.test.mjs` の末尾に足す:

```js
// ---- the CLI on throwaway vaults ----

const DRIFT = path.join(root, 'scripts', 'drift.mjs');
const run = (...args) => spawnSync(process.execPath, [DRIFT, ...args], { encoding: 'utf8' });
const hasProcess = tag => { try { git(root, 'cat-file', '-e', `${tag}:PROCESS.md`); return true; } catch { return false; } };
// A tag's PROCESS without its frontmatter (the tags are LF without BOM).
const body = tag => git(root, 'show', `${tag}:PROCESS.md`).replace(/^---\n[\s\S]*?\n---\n/, '');
const stamped = (v, text) => `---\ntitle: PROCESS\ntemplate_version: ${v}\n---\n${text}`;
const L = s => s.replace(/\n$/, '').split('\n');
const undated = s => s.replace(/\d{4}-\d{2}-\d{2}/g, 'DATE');

// A throwaway vault: a git repo whose HEAD holds exactly these bytes (autocrlf off, or CRLF would be committed as LF).
function makeVault(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drift-vault-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  git(dir, 'init', '-q');
  git(dir, 'config', 'core.autocrlf', 'false');
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), text);
  }
  git(dir, 'add', '-A');
  git(dir, '-c', 'user.name=drift-test', '-c', 'user.email=drift-test@example.invalid', 'commit', '-q', '-m', 'fixture');
  return dir;
}

// Table rows keyed by project name.
function table(out) {
  return Object.fromEntries(out.split('\n').filter(l => l.startsWith('| ') && !l.startsWith('| プロジェクト')).map(l => {
    const c = l.split('|').slice(1, -1).map(s => s.trim());
    return [c[0], { written: c[1], nearest: c[2], toLatest: c[3], applied: c[4], mismatch: c[5], missing: c[6], master: c[7] }];
  }));
}

// 当て札 IDs of tagged releases newer than `after`, read from HEAD's CHANGELOG by a plain line match.
function notYet(after) {
  const tagged = new Set(releases());
  const ids = git(root, 'show', 'HEAD:CHANGELOG.md').split('\n').map(l => /^\| (v\d+(?:\.\d+)*)-(\d+) \|/.exec(l)).filter(Boolean)
    .filter(m => tagged.has(m[1]) && cmpVersion(m[1], after) > 0)
    .sort((p, q) => cmpVersion(p[1], q[1]) || Number(p[2]) - Number(q[2])).map(m => `${m[1]}-${m[2]}`);
  return ids.join(', ') || 'なし';
}

test('drift: one row per committed project directory, measured against every release tag', t => {
  const tags = releases().filter(hasProcess);
  const latest = tags.at(-1);
  const latestTie = tags.filter(x => body(x) === body(latest)).length > 1 ? '=' : '';
  const toLatest = tag => String(lcsDistance(L(body(latest)), L(body(tag))));
  const extra = 'drift-fixture-extra-1\ndrift-fixture-extra-2\ndrift-fixture-extra-3\n';
  const adr = '## ADR-001: template v4.1 を当てる（採る v4.1-1 v4.1-2 v4.1-3 v4.1-4／既に在る v4.1-5 v4.1-6 v4.1-7／採らない なし）（2026-10-01）\n';
  const master = '---\ntemplate_version: v1.5\n---\n# MASTER\n\n一\n二\n';
  const dir = makeVault(t, {
    'projects/README.md': '# projects\n',
    'projects/p-archive.zip': 'not a project',
    'projects/p-plain/PROCESS.md': stamped('v2.3', body('v2.3')),
    'projects/p-bom-crlf/PROCESS.md': '\uFEFF' + stamped('v2.3', body('v2.3')).replace(/\n/g, '\r\n'),
    'projects/p-stamp/PROCESS.md': stamped('v2.4.1', body('v2.3')),
    'projects/p-tie/PROCESS.md': stamped('v3.0.1', body('v3.0.1')),
    'projects/p-latest/PROCESS.md': stamped(latest, body(latest) + extra),
    'projects/p-applied/PROCESS.md': stamped('v4.1', body('v4.1')),
    'projects/p-applied/DECISIONS.md': `# DECISIONS\n\n${adr}\n本文\n`,
    'projects/p-partial/PROCESS.md': stamped('v4.1', body('v4.0')),
    'projects/p-partial/DECISIONS.md': `# DECISIONS\n\n${adr}`,
    'projects/p-reverted/PROCESS.md': stamped('v4.0', body('v4.0')),
    'projects/p-reverted/DECISIONS.md': `${adr}\n## ADR-002: template v4.1 の当て込みを戻す（2026-10-02）\n`,
    'projects/p-noprocess/MASTER.md': master,
    'projects/p-noprocess/DECISIONS.md': '---\ntemplate_version: v1.5\n---\n# DECISIONS\n',
    'projects/p-noprocess/LEARNINGS.md': '---\ntemplate_version: v1.4\n---\n# LEARNINGS\n',
  });
  const r = run('--vault', dir);
  assert.equal(r.status, 0, r.stderr);
  const rows = table(r.stdout);
  assert.deepEqual(Object.keys(rows), ['p-applied', 'p-bom-crlf', 'p-latest', 'p-noprocess', 'p-partial', 'p-plain', 'p-reverted', 'p-stamp', 'p-tie']);
  const plain = { written: 'v2.3', nearest: 'v2.3（0）', toLatest: toLatest('v2.3'), applied: '—', mismatch: '', missing: '—', master: '—' };
  assert.deepEqual(rows['p-plain'], plain);
  assert.deepEqual(rows['p-bom-crlf'], plain, 'BOM and CRLF measure like LF');
  assert.deepEqual(rows['p-stamp'], { ...plain, written: 'v2.4.1', mismatch: '⚠' });
  assert.deepEqual(rows['p-tie'], { written: 'v3.0.1', nearest: 'v3.0.2=（0）', toLatest: toLatest('v3.0.1'), applied: '—', mismatch: '⚠', missing: '—', master: '—' });
  assert.deepEqual(rows['p-latest'], { written: latest, nearest: `${latest}${latestTie}（3）`, toLatest: '3', applied: '—', mismatch: '', missing: 'なし', master: '—' });
  assert.deepEqual(rows['p-applied'], { written: 'v4.1', nearest: 'v4.1（0）', toLatest: toLatest('v4.1'), applied: 'v4.1', mismatch: '', missing: notYet('v4.1'), master: '—' });
  assert.deepEqual(rows['p-partial'], { written: 'v4.1', nearest: 'v4.0（0）', toLatest: toLatest('v4.0'), applied: 'v4.1', mismatch: '', missing: notYet('v4.1'), master: '—' },
    'the ADR decides the current release even when most items were not taken');
  assert.deepEqual(rows['p-reverted'], { written: 'v4.0', nearest: 'v4.0（0）', toLatest: toLatest('v4.0'), applied: '—', mismatch: '', missing: notYet('v4.0'), master: '—' });
  assert.deepEqual(rows['p-noprocess'], { written: 'v1.5（PROCESS なし）', nearest: '—', toLatest: '—', applied: '—', mismatch: '', missing: '—', master: String(master.split('\n').length - 1) });
  const head = r.stdout.slice(0, r.stdout.indexOf('\n| '));
  const masterLines = git(root, 'show', `${latest}:MASTER.md`).split('\n').length - 1;
  assert(head.includes(`- template: \`${git(root, 'rev-parse', 'HEAD').slice(0, 7)}\`（最新タグ ${latest}。${latest} の MASTER は ${masterLines} 行）`), head);
  assert(head.includes(`- vault: \`${git(dir, 'rev-parse', 'HEAD').slice(0, 7)}\``), head);
  const measured = head.split('\n').find(l => l.startsWith('- 実測の最近版:'));
  assert(measured.includes('v2.3 ×3') && measured.includes('v4.0 ×2'), measured);
});

test('drift reads HEAD only: uncommitted edits and untracked projects change no byte; the output is LF without BOM', t => {
  const dir = makeVault(t, { 'projects/p-plain/PROCESS.md': stamped('v2.3', body('v2.3')) });
  const first = run('--vault', dir);
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /^\| p-plain \| v2\.3 \| v2\.3（0） \|/m, 'the table is there to compare');
  fs.appendFileSync(path.join(dir, 'projects', 'p-plain', 'PROCESS.md'), 'an uncommitted line\n');
  fs.mkdirSync(path.join(dir, 'projects', 'p-untracked'));
  fs.writeFileSync(path.join(dir, 'projects', 'p-untracked', 'PROCESS.md'), stamped('v2.3', body('v2.3')));
  const second = run('--vault', dir);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(undated(second.stdout), undated(first.stdout));
  assert(!first.stdout.includes('\r') && !first.stdout.startsWith('\uFEFF'));
  assert(!first.stdout.includes('p-untracked'));
});

test('--out writes the same text to the named file and nothing into the vault', t => {
  const dir = makeVault(t, { 'projects/p-plain/PROCESS.md': stamped('v2.3', body('v2.3')) });
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'drift-out-'));
  t.after(() => fs.rmSync(outDir, { recursive: true, force: true }));
  const out = path.join(outDir, 'TEMPLATE_DRIFT.md');
  const toFile = run('--vault', dir, '--out', out);
  assert.equal(toFile.status, 0, toFile.stderr);
  assert.match(toFile.stdout, /^drift: 1 プロジェクト/);
  assert.equal(undated(fs.readFileSync(out, 'utf8')), undated(run('--vault', dir).stdout));
  assert.equal(git(dir, 'status', '--porcelain'), '');
});

test('drift refuses to print an empty table: no --vault, not a repository, no projects', t => {
  const usage = run();
  assert.equal(usage.status, 2);
  assert.match(usage.stderr, /使い方/);
  const missing = run('--vault', path.join(os.tmpdir(), 'drift-no-such-dir-4d7c'));
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /git repo ではない/);
  const none = run('--vault', makeVault(t, { 'README.md': '# vault\n' }));
  assert.equal(none.status, 1);
  assert.match(none.stderr, /プロジェクトが無い/);
  for (const r of [usage, missing, none]) {
    assert.equal(r.stdout, '');
    assert.doesNotMatch(r.stderr, /\n\s+at /, 'no stack trace');
  }
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test scripts/test/drift.test.mjs`
Expected: FAIL。落ちるのは新しい 4 つだけ（CLI がまだ無いので、drift.mjs を走らせても何も出さずに exit 0 で終わる。表が無い・`drift: 1 プロジェクト` が無い・exit 2 にならない）。既存の 8 つは pass

- [ ] **Step 3: CLI を足す**

`scripts/drift.mjs` の末尾に足す:

```js
// ---- the table (spec §4) ----

const TEMPLATE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RELEASE = /^v\d+(\.\d+)*$/;
const USAGE = '使い方: node scripts/drift.mjs --vault <vault のパス> [--out <出力ファイル>]';

// An error the person running drift can act on: one line on stderr, no stack trace.
class UserError extends Error {}

// git's stdout as UTF-8, or null when git fails (missing path, not a repository, no such object).
function git(cwd, ...args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
  } catch {
    return null;
  }
}

// The most frequent value; a tie goes to the newer version. '—' when there is none.
function mostCommon(values) {
  const count = new Map();
  for (const v of values) count.set(v, (count.get(v) ?? 0) + 1);
  return [...count].sort((p, q) => q[1] - p[1] || cmpVersion(q[0], p[0]))[0]?.[0] ?? '—';
}

// "v2.1 ×5、v2.3 ×2" in version order.
function tally(values) {
  const count = new Map();
  for (const v of values) count.set(v, (count.get(v) ?? 0) + 1);
  return [...count].sort((p, q) => cmpVersion(p[0], q[0])).map(([v, n]) => `${v} ×${n}`).join('、');
}

function row(vault, name, ctx) {
  const at = f => { const s = git(vault, 'show', `HEAD:projects/${name}/${f}`); return s == null ? null : normalize(s); };
  const r = { name, written: '—', nearest: null, tie: false, own: null, toLatest: null, applied: null, mismatch: false, missing: null, master: null };
  const proc = at('PROCESS.md');
  if (proc == null) {
    const docs = (git(vault, 'ls-tree', '-z', '--name-only', 'HEAD', `projects/${name}/`) ?? '').split('\0').filter(f => f.endsWith('.md'));
    const stamps = docs.map(f => splitFrontmatter(normalize(git(vault, 'show', `HEAD:${f}`) ?? '')).fm.template_version).filter(Boolean);
    r.written = `${mostCommon(stamps)}（PROCESS なし）`;
  } else {
    const { fm, body } = splitFrontmatter(proc);
    r.written = fm.template_version || '—';
    const mine = lines(body);
    for (const [tag, theirs] of ctx.base) {   // oldest first, so a tie goes to the newer tag
      const d = distance(theirs, mine);
      if (r.nearest == null || d <= r.own) { r.tie = r.nearest != null && d === r.own; r.nearest = tag; r.own = d; }
    }
    r.toLatest = distance(ctx.base.get(ctx.latest), mine);
  }
  const live = applied(at('DECISIONS.md') ?? '');
  r.applied = [...live.keys()].sort(cmpVersion).at(-1) ?? null;
  const current = r.applied ?? r.nearest;      // 今の版: the applying ADR first, else the measured release
  r.mismatch = proc != null && current != null && r.written !== current;
  if (current != null && cmpVersion(current, 'v4.0') >= 0) {
    const named = new Set([...live.values()].flatMap(h => h.match(/v\d+(?:\.\d+)*-\d+/g) ?? []));
    r.missing = ctx.cards
      .filter(c => cmpVersion(c.version, current) > 0 && ctx.tagged.has(c.version) && !named.has(c.id))
      .sort((p, q) => cmpVersion(p.version, q.version) || p.n - q.n).map(c => c.id);
  }
  const master = at('MASTER.md');
  r.master = master == null ? null : (master.match(/\n/g) ?? []).length;
  return r;
}

// Everything the table needs, from the template's tags and HEAD and the vault's HEAD.
export function survey(vaultArg) {
  const vault = git(vaultArg, 'rev-parse', '--show-toplevel')?.trim();
  if (!vault) throw new UserError(`${vaultArg} は git repo ではない（vault のパスを確かめる）`);
  const vaultHead = git(vault, 'rev-parse', 'HEAD')?.trim();
  if (!vaultHead) throw new UserError(`${vault} に commit が無い`);
  const tags = (git(TEMPLATE, 'tag', '-l') ?? '').split('\n').map(t => t.trim()).filter(t => RELEASE.test(t)).sort(cmpVersion);
  const base = new Map();
  for (const tag of tags) {
    const s = git(TEMPLATE, 'show', `${tag}:PROCESS.md`);
    if (s != null) base.set(tag, lines(splitFrontmatter(normalize(s)).body));
  }
  if (base.size === 0) throw new UserError('PROCESS.md を持つ版のタグが template に無い（git fetch --tags）');
  const latest = [...base.keys()].at(-1);
  const cards = parseCards(git(TEMPLATE, 'show', 'HEAD:CHANGELOG.md') ?? '');
  if (cards.length === 0) throw new UserError('template の CHANGELOG に当て札が無い（### 既存プロジェクトへの当て札）');
  const names = (git(vault, 'ls-tree', '-d', '-z', '--name-only', 'HEAD', 'projects/') ?? '').split('\0').filter(Boolean)
    .map(p => p.slice('projects/'.length)).sort();
  if (names.length === 0) throw new UserError(`${vault} の HEAD の projects/ にプロジェクトが無い`);
  const master = git(TEMPLATE, 'show', `${latest}:MASTER.md`);
  const ctx = { base, latest, cards, tagged: new Set(tags) };
  return {
    templateHead: git(TEMPLATE, 'rev-parse', 'HEAD').trim(),
    vaultHead,
    latest,
    masterLines: master == null ? null : (normalize(master).match(/\n/g) ?? []).length,
    rows: names.map(name => row(vault, name, ctx)),
  };
}

// The vault document AI/Context/TEMPLATE_DRIFT.md. Only the two date lines change between runs on the same HEADs.
export function render(s, date) {
  const cells = r => [
    r.name,
    r.written,
    r.nearest == null ? '—' : `${r.nearest}${r.tie ? '=' : ''}（${r.own}）`,
    r.toLatest ?? '—',
    r.applied ?? '—',
    r.mismatch ? '⚠' : '',
    r.missing == null ? '—' : r.missing.join(', ') || 'なし',
    r.master ?? '—',
  ];
  return [
    '---',
    'title: TEMPLATE_DRIFT',
    `updated: ${date}`,
    '---',
    '',
    '# TEMPLATE_DRIFT — template の版と各プロジェクトのずれ',
    '',
    '書き直す文書。template の `scripts/drift.mjs` の出力で、手で直さない（回し方は template の CHANGELOG 冒頭、列の意味は template の docs/superpowers/specs/2026-09-28-apply-release-design.md §4）。',
    '差は PROCESS.md の行の差分の `<`・`>` 行の数（BOM・CRLF をそろえ、frontmatter を除いた最小の差分）。⚠ は、書いてある版が今の版（当てた版、無ければ実測の最近版）と違うもの。',
    '',
    `- 測った日: ${date}`,
    `- template: \`${s.templateHead.slice(0, 7)}\`（最新タグ ${s.latest}。${s.latest} の MASTER は ${s.masterLines ?? '—'} 行）`,
    `- vault: \`${s.vaultHead.slice(0, 7)}\`（HEAD だけを読む。未コミットの変更と未追跡のプロジェクトは入らない）`,
    `- 書いてある版: ${tally(s.rows.map(r => r.written))}`,
    `- 実測の最近版: ${tally(s.rows.map(r => r.nearest ?? '—'))}`,
    '',
    '| プロジェクト | 書いてある版 | 実測の最近版（独自の量） | 最新版との差 | 当てた版 | 食い違い | 届いていない項目 | MASTER 行数 |',
    '|---|---|---|---|---|---|---|---|',
    ...s.rows.map(r => `| ${cells(r).join(' | ')} |`),
    '',
  ].join('\n');
}

const today = () => {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export function main(argv) {
  let opts;
  try {
    opts = parseArgs({ args: argv, options: { vault: { type: 'string' }, out: { type: 'string' } } }).values;
  } catch (e) {
    process.stderr.write(`drift: ${e.message}\n${USAGE}\n`);
    return 2;
  }
  if (!opts.vault) {
    process.stderr.write(`drift: --vault が無い\n${USAGE}\n`);
    return 2;
  }
  let s, text;
  try {
    s = survey(opts.vault);
    text = render(s, today());
  } catch (e) {
    if (!(e instanceof UserError)) throw e;
    process.stderr.write(`drift: ${e.message}\n`);
    return 1;
  }
  if (!opts.out) {
    process.stdout.write(text);
    return 0;
  }
  try {
    fs.writeFileSync(opts.out, text);
  } catch (e) {
    process.stderr.write(`drift: ${opts.out} に書けない（${e.code}）\n`);
    return 1;
  }
  process.stdout.write(`drift: ${s.rows.length} プロジェクト（template ${s.templateHead.slice(0, 7)}、vault ${s.vaultHead.slice(0, 7)}）→ ${opts.out}\n`);
  return 0;
}

// Run as a command, not when a test imports the functions.
const invoked = (() => {
  try { return fs.realpathSync.native(process.argv[1]) === fs.realpathSync.native(fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (invoked) process.exitCode = main(process.argv.slice(2));
```

- [ ] **Step 4: 通ることを確かめる**

Run: `node --test scripts/test/drift.test.mjs`
Expected: PASS（`pass 12`・`fail 0`）

Run: `node --test "scripts/test/*.test.mjs"`
Expected: `pass 33`・`fail 0`

- [ ] **Step 5: Commit**

```bash
git add scripts/drift.mjs scripts/test/drift.test.mjs
git commit -m "feat(drift): the table - release measured from PROCESS at vault HEAD, applied release from ADRs, 当て札 not yet reached; exits 1 rather than print an empty table"
```

- [ ] **Step 6: 壊した写しで赤を確かめる（PROCESS §5.3）**

プロジェクトが 0 件のときに止める分岐を外し、空の表を拒む試験が赤になることを確かめて、元に戻す。

Run: `node -e 'const fs=require("fs");const [f,a,b]=process.argv.slice(1);const s=fs.readFileSync(f,"utf8");if(!s.includes(a))process.exit(3);fs.writeFileSync(f,s.replace(a,b))' scripts/drift.mjs 'if (names.length === 0) throw' 'if (false) throw'`
Expected: exit 0

Run: `node --test scripts/test/drift.test.mjs`
Expected: FAIL。`fail 1` で、落ちたのは `drift refuses to print an empty table: no --vault, not a repository, no projects` だけ（`none.status` が 0）

Run: `git checkout -- scripts/drift.mjs && git diff --quiet && echo restored`
Expected: `restored`。3 つのコマンドと終了コードを報告に書く

---

### Task 4: 手順書 APPLY_RELEASE と、drift との契約

**Level:** L0 **Eval:** M

**Files:**
- Create: `docs/APPLY_RELEASE.md`
- Modify: `CHANGELOG.md`（冒頭の 1 行を置き換え、タグの規約の段落の後に 1 段落を挿入）
- Modify: `scripts/README.md`（`## pointer.template.md` の節の前に 1 節、`## 雛形の検査（scripts/test/）` の一覧に 1 行）
- Modify: `scripts/test/drift.test.mjs`（末尾に試験を 2 つ足す）

**Interfaces:**
- Consumes: Task 1 の `applied`・`normalize`、Task 3 の CLI（手順書が呼ぶ）
- Produces: `docs/APPLY_RELEASE.md`（`status: draft`）。ADR の見出しの形 `ADR-<番号>: template <版> を当てる（採る <ID…>／既に在る <ID…>／採らない <ID…>）（<日付>）` と `ADR-<番号>: template <版> の当て込みを戻す（<日付>）`（それぞれコードの block の中の 1 行。字下げはあってよい）

- [ ] **Step 1: 失敗する試験を書く**

`scripts/test/drift.test.mjs` の末尾に足す:

```js
// ---- the procedure and its contract with drift ----

test('APPLY_RELEASE: a draft procedure whose ADR headings are the ones drift reads', () => {
  const doc = normalize(fs.readFileSync(path.join(root, 'docs', 'APPLY_RELEASE.md'), 'utf8'));
  assert.match(doc, /^---\n[\s\S]*?\nstatus: draft\n[\s\S]*?\n---\n/);
  for (const w of ['1 セッション 1 版', 'frontmatter は theirs を採らない', '帰属しない行が 1 行でもあれば', 'diff --minimal',
    'git merge-file', 'git -C <vault> commit', '<src>', 'scripts/drift.mjs', '既に在る', '採らない', '## 戻し方'])
    assert(doc.includes(w), w);
  const fill = line => line.replaceAll('<番号>', '101').replaceAll('<版>', 'v4.1').replaceAll('<ID…>', 'v4.1-1 v4.1-2').replaceAll('<日付>', '2026-10-01');
  const heading = mark => {   // the format lines sit in code blocks inside list items, so they may be indented
    const line = doc.split('\n').map(l => l.trim()).find(l => l.startsWith('ADR-<番号>:') && l.includes(mark));
    assert(line, `APPLY_RELEASE has an ADR heading line containing ${mark}`);
    return `## ${fill(line)}`;
  };
  const apply = heading('（採る'), revert = heading('戻す');
  assert.deepEqual([...applied(`${apply}\n`).keys()], ['v4.1'], apply);
  assert.deepEqual([...applied(`${apply}\n${revert}\n`).keys()], [], revert);
});

test('CHANGELOG head points at APPLY_RELEASE and says when drift runs; scripts/README lists drift', () => {
  const c = normalize(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'));
  const head = c.slice(0, c.indexOf('\n## '));
  for (const w of ['docs/APPLY_RELEASE.md', 'node scripts/drift.mjs --vault ../vault --out ../vault/AI/Context/TEMPLATE_DRIFT.md',
    'git -C ../vault commit'])
    assert(head.includes(w), w);
  const r = fs.readFileSync(path.join(root, 'scripts', 'README.md'), 'utf8');
  for (const w of ['## drift.mjs', '`drift.test.mjs`']) assert(r.includes(w), w);
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `node --test scripts/test/drift.test.mjs`
Expected: FAIL。落ちるのは新しい 2 つだけ（`ENOENT` … `docs/APPLY_RELEASE.md`、CHANGELOG の冒頭に `docs/APPLY_RELEASE.md` が無い）

- [ ] **Step 3: 手順書を書く**

`docs/APPLY_RELEASE.md` を次の内容で作る。frontmatter の `<実行日>` だけを実行日に置き換える（本文の `<…>` は手順書の変数なので残す）:

````markdown
---
title: APPLY_RELEASE — template の改版を既存プロジェクトへ当てる
owner: Takeru
created: <実行日>
updated: <実行日>
status: draft
executed_by: controller（= ARCHITECT）
scope: 1 プロジェクト × 1 版（vault の projects/<name>/ とそのコード repo）
---

# APPLY_RELEASE — template の改版を既存プロジェクトへ当てる

設計: docs/superpowers/specs/2026-09-28-apply-release-design.md §3。最初の本番（ERP の v4.0→v4.1）の後に直し案の採否を決め、`active` にする。

**あなたは controller（= ARCHITECT）である。本書を上から実行する。**
起動用のプロンプトは「`C:\Dev\GitHub\project_template\docs\APPLY_RELEASE.md` に従い、このプロジェクトに v4.1 を当てよ」のように版を 1 つ書き、
プロジェクト固有の事情（進行中の作業・使うハーネス）を数行添えるだけにする。手順をプロンプトに写さない（MIGRATE_v4 と同じ）。

**当てるのは任意（DECISIONS STD-K「既存プロジェクトは追従しない」は変わらない）。** オーナーがプロジェクトごとに決める。
対象は v4 系のプロジェクト。v2 以前のプロジェクトが v4 に来る道は docs/MIGRATE_v4.md で、本書はそれを置き換えない。

**1 セッション 1 版。** 2 版以上遅れていれば古い版から順に、版ごとに新しいセッションで当て、ADR と commit を分ける。

**版として保管したものだけを当てる。** 当てる中身は版のタグから `git show <タグ>:<パス>` で取る。未リリースの commit は当てない。
当て札（何を当て、何で確かめるか）は template の `main` の CHANGELOG の `### 既存プロジェクトへの当て札` から読む（当て札は版のタグより後に書き足されることがある）。
読んだ `main` の commit を `<src>` として ADR に残す。

本文の変数: `<template>` = template repo（`C:\Dev\GitHub\project_template`）、`<vault>` = vault、`<name>` = プロジェクト名、`<code>` = コード repo、
`<版>` = 当てる版のタグ（例 `v4.1`）、`<前の版>` = その 1 つ前の版のタグ（例 `v4.0`）、`<scratch>` = 作業用の一時フォルダ。コマンドは Git Bash 構文。

---

## 0. 可否と前提

1. **今の版を決める。** template の直下で `node scripts/drift.mjs --vault <vault>` を走らせ（`--out` を付けない。画面に出すだけで vault に書かない）、このプロジェクトの行を読む。
   今の版は「当てた版」、それが `—` なら「実測の最近版」（末尾の `=` と括弧の数は除く）。**今の版が `<前の版>` でなければ当てない**（古ければ先に古い版を当てる。新しければ当てる物が無い）
2. その行の「食い違い」が ⚠ なら（frontmatter の版と今の版が違う）、止めて報告する（形式は MIGRATE_v4 §0.4）。
   当てた ADR を実測より優先するのは、採らない項目が多いと、当てた後も実測の最近版が前の版のまま残りうるため
3. vault とコード repo の `git status --short`・`git log -3 --oneline` を見る。このプロジェクトのパスに未コミットの変更があれば、誰のものかをオーナーに確かめるまで進まない。
   **当てる間は、このプロジェクトのほかのセッションを止める**（入口と PROCESS が途中で変わる）。当てる前に開いていたセッションは、終わった後に再開せず新しく始める
4. template の `main` とタグが最新であることを確かめる（`git -C <template> status -sb`、`git -C <template> tag -l <版>`）。古ければオーナーに pull を頼む（pull は人が行う）
5. `<src>` を控える: `git -C <template> rev-parse --short main`
6. コード repo で `bash scripts/verify.sh` を 1 回走らせ、PASS の行と終了コードを控える（3 の 3 で比べる）

## 1. 採否

1. `<src>` の CHANGELOG の `<版>` の節の当て札の表を読む（`git -C <template> show <src>:CHANGELOG.md`）
2. 各行について、次の 2 つを添えてオーナーに出す（表 1 枚にまとめてよい）
   - その行の差分: `git -C <template> diff <前の版> <版> -- <template のパス>` の該当 hunk。template のパスは、`vault:X` なら `X`、`code:CLAUDE.md`・`code:AGENTS.md` なら `scripts/pointer.template.md`
   - 現物での確かめる行の件数: `grep -cF -- '<確かめる行>' <現物>`。現物は、`vault:X` なら `<vault>/projects/<name>/X`、`code:X` なら `<code>/X`。当てる先のファイルごとに数える
3. 状態は 3 つ。決めるのはオーナー
   - **採る**
   - **既に在る** — 現物に確かめる行が既に 1 件以上ある（そのプロジェクトが出どころの項目など）。触らない
   - **採らない** — 理由を書いてもらう
4. 答えが空欄・プレースホルダ・本文の無い参照なら、書かずに聞き直す（MIGRATE_v4 §0.7）

## 2. 当てる

対象は当て札の「当てる先」に出るファイルだけ。作業用の関数を先に用意する（BOM と CRLF をそろえる。git-bash の `sed` は CR を落とすので使わない）:

```bash
# BOM と CR を落とす（frontmatter は残す）
lf() { node -e 'const s=require("fs").readFileSync(0,"utf8");process.stdout.write(s.replace(/^\uFEFF/,"").replace(/\r\n/g,"\n"))'; }
# さらに frontmatter を落とす（独自の量を数えるとき。drift と同じ数え方）
body() { lf | node -e 'const s=require("fs").readFileSync(0,"utf8");process.stdout.write(s.replace(/^---\n[\s\S]*?\n---(?:\n|$)/,""))'; }
# pointer の __PROJECT_NAME__ をプロジェクト名にする（new-project.ps1 と同じく、すべての出現を文字どおりに置き換える）
named() { lf | node -e 'const s=require("fs").readFileSync(0,"utf8");process.stdout.write(s.replaceAll("__PROJECT_NAME__",process.argv[1]))' "$1"; }
# $1 の中身を $2 に書き戻す。$2 が CRLF なら CRLF に、BOM があれば BOM を付ける
put() { node -e 'const fs=require("fs");const [src,dst]=process.argv.slice(1);const o=fs.readFileSync(dst,"utf8");let s=fs.readFileSync(src,"utf8");if(o.includes("\r\n"))s=s.replace(/\n/g,"\r\n");if(o.startsWith("\uFEFF"))s="\uFEFF"+s;fs.writeFileSync(dst,s)' "$1" "$2"; }
```

### 2.1 規約の文書（`vault:PROCESS.md`、`code:CLAUDE.md`・`code:AGENTS.md`）は三方向マージ

base = `<前の版>` の template のファイル、theirs = `<版>` の template のファイル、ours = 現物。

```bash
git -C <template> show <前の版>:PROCESS.md | lf > <scratch>/base.md
git -C <template> show <版>:PROCESS.md | lf > <scratch>/theirs.md
lf < <vault>/projects/<name>/PROCESS.md > <scratch>/ours.md
git merge-file -p <scratch>/ours.md <scratch>/base.md <scratch>/theirs.md > <scratch>/merged.md; echo "衝突 $?"
git -C <template> show <前の版>:scripts/pointer.template.md | named <name> > <scratch>/p-base.md
git -C <template> show <版>:scripts/pointer.template.md | named <name> > <scratch>/p-theirs.md
lf < <code>/CLAUDE.md > <scratch>/p-ours.md
git merge-file -p <scratch>/p-ours.md <scratch>/p-base.md <scratch>/p-theirs.md > <scratch>/p-merged.md; echo "衝突 $?"
```

- 衝突（`<<<<<<<`〜`>>>>>>>`）を解いてから書き戻す:
  - **frontmatter は theirs を採らない**（template 自身の `status: template` などが入る）。ours のままにし、4 で PROCESS の `template_version`・`updated` だけを上げる
  - **位置の衝突**（独自の節がマージの位置の後ろにある、固有の欄の印の名前が違う）→ theirs の文を同じ意味の位置に置き、**ours 側の独自の節は残す**。
    衝突の片側を丸ごと採らない（ERP の試験で、§10 の末尾の衝突を theirs で解くと独自の §11〜13 が消えた）。解き方を 1 件ずつ ADR に 1 行
  - **意味の衝突**（プロジェクトが同じ行を書き換えていた）→ 止めて報告する（MIGRATE_v4 §0.4）
- **採らない行**は、merged.md のその hunk を ours の文に戻す。**既に在る行**は触らない（マージが同じ文を二重に入れたら、ours の 1 つに戻す）
- 書き戻す: `put <scratch>/merged.md <vault>/projects/<name>/PROCESS.md`、`put <scratch>/p-merged.md <code>/CLAUDE.md`
- `AGENTS.md` は `CLAUDE.md` と同じ本文にする: `cp <code>/CLAUDE.md <code>/AGENTS.md` の後、`cmp <code>/CLAUDE.md <code>/AGENTS.md` が何も出さないこと

### 2.2 書き直す文書（`vault:MASTER.md`）はマージしない

当て札の内容を、プロジェクトの表や節の形に合わせて手で入れる（MASTER はプロジェクトが書き直しているので、マージすると衝突になる）。

### 2.3 frontmatter の版

上げるのは PROCESS の `template_version`・`updated` だけ（4 の 2）。**他の文書（手で直した MASTER を含む）の `template_version` は触らない**
（文書ごとに違ってよい。状態は PROCESS の版だけ。MIGRATE_v4 S0 と同じ）。

## 3. 確かめる

1. **確かめる行の件数**: 採る・既に在る行は 1 件以上、採らない行は 0 件。当てる先のファイルごとに、1 の 2 と同じ `grep -cF` で数える
2. **独自の量**: 三方向マージした文書ごとに（PROCESS と入口）、frontmatter を除いて、当てる前の差の行（L0 行）と当てた後の差の行（L1 行）を出す。
   差は最小の差分で数える（`diff --minimal`。drift と同じ数え方）

   ```bash
   # PROCESS。入口は ours を <code> の HEAD と作業ツリーの CLAUDE.md に、base・theirs を named <name> を通した pointer に替えて同じことをする
   git -C <vault> show HEAD:projects/<name>/PROCESS.md | body > <scratch>/ours0.md
   git -C <template> show <前の版>:PROCESS.md | body > <scratch>/base0.md
   body < <vault>/projects/<name>/PROCESS.md > <scratch>/ours1.md
   git -C <template> show <版>:PROCESS.md | body > <scratch>/theirs1.md
   diff --minimal <scratch>/ours0.md <scratch>/base0.md | grep '^[<>]' | LC_ALL=C sort > <scratch>/L0.txt
   diff --minimal <scratch>/ours1.md <scratch>/theirs1.md | grep '^[<>]' | LC_ALL=C sort > <scratch>/L1.txt
   wc -l < <scratch>/L0.txt; wc -l < <scratch>/L1.txt
   LC_ALL=C comm -3 <scratch>/L0.txt <scratch>/L1.txt
   ```

   `<` は現物の行、`>` は template の行。`comm -3` の左の列は消えた行、右の列（タブ 1 つ下げ）は増えた行。
   **出た行のすべてを「採らない項目」「既に在る項目」「位置の衝突の解き方」のどれかに 1 行ずつ帰属させる。帰属しない行が 1 行でもあれば先に進まない**（2 に戻って直す）。
   既に在る項目は、プロジェクトの文言が theirs と同じなら差が減り（ERP の PROCESS の v4.1-5: 315→313）、違えば theirs の行の分だけ増える（ERP の入口の v4.1-6: 7→8）ので、
   L0・L1 の数の式では判定しない。独自の節を衝突の片側ごと捨てると、帰属しない行が大量に出る（ERP の試験で 315→24）
3. コード repo で `bash scripts/verify.sh` を、0 の 6 と同じ条件でもう 1 回走らせ、PASS の行と終了コードが同じことを確かめる（入口だけの変更なので変わらないはず）

## 4. 記録

1. DECISIONS に ADR を 1 本足す。ADR 番号は書く直前に `git -C <vault> pull` の後で取る（DECISIONS は複数のトラックが採番することがある）。見出しは次の形に固定する（drift がこの形で「当てた版」を読む）:

   ```
   ADR-<番号>: template <版> を当てる（採る <ID…>／既に在る <ID…>／採らない <ID…>）（<日付>）
   ```

   `<ID…>` は当て札の ID を空白区切りで並べる（無ければ `なし`）。見出しの深さは DECISIONS のほかの ADR に合わせる。
   本文に `<src>`、各行の状態と採らない理由、衝突の解き方（1 件 1 行）、L0・L1 を書く
2. PROCESS の frontmatter の `template_version` を `<版>` に、`updated` を当日に上げる
3. commit する。vault はこのプロジェクトの、実際に変えたファイルだけをパスで指定する（ほかのセッションの変更を巻き込まない）:

   ```bash
   git -C <vault> commit -m "<name>: template <版> を当てる（ADR-<番号>）" -- projects/<name>/PROCESS.md projects/<name>/DECISIONS.md projects/<name>/MASTER.md
   git -C <code> add CLAUDE.md AGENTS.md
   git -C <code> commit -m "entry: template <版> を当てる（vault ADR-<番号>）"
   ```

   **push はオーナーに聞いてから。**
4. もう 1 回 `node scripts/drift.mjs --vault <vault>`（画面だけ）を走らせ、このプロジェクトの行の「当てた版」が `<版>`、「食い違い」が空になったことを確かめる

## 戻し方

当てた commit が触った工程の層のパス（当てる先のファイル。DECISIONS は除く）だけを、当てる前の commit から checkout する。
タグや commit へ丸ごと戻さない（並行トラックの commit も消える。MIGRATE_v4 の戻し方と同じ考え方）。`<vc>`・`<cc>` は vault とコード repo の当てた commit。

```bash
git -C <vault> log --oneline <vc>..HEAD -- projects/<name>/PROCESS.md projects/<name>/MASTER.md
git -C <code> log --oneline <cc>..HEAD -- CLAUDE.md AGENTS.md
git -C <vault> checkout <vc>^ -- projects/<name>/PROCESS.md projects/<name>/MASTER.md
git -C <code> checkout <cc>^ -- CLAUDE.md AGENTS.md
```

- 先に上の 2 行の `log` を見る。当てた後にほかの commit が同じパスを変えていたら、戻した後に当て直すかを先に決める
- ADR は消さず（追記の文書から行を消さない）、次の見出しの ADR を 1 本足す。drift はこの見出しがあると、その版を「当てた版」から外す:

  ```
  ADR-<番号>: template <版> の当て込みを戻す（<日付>）
  ```

- PROCESS の `template_version` は checkout で `<前の版>` に戻る。戻っていなければ手で戻す
- commit はパスを指定する（4 の 3 と同じ）

## 中断・再開

commit の前に止まったら、`git -C <vault> restore -- projects/<name>/PROCESS.md projects/<name>/MASTER.md` と `git -C <code> restore -- CLAUDE.md AGENTS.md` で戻し、0 からやり直す。
commit の後なら、4 の 4（drift の行）で当たったかを確かめ、当たっていればやり直さない。
````

- [ ] **Step 4: CHANGELOG の冒頭に 2 か所足す**

`CHANGELOG.md` の次の 1 行:

```markdown
**既存プロジェクトは追従しない**（backport = 今後の新規複製に適用）。
```

を次の 1 行に置き換える:

```markdown
**既存プロジェクトは追従しない**（backport = 今後の新規複製に適用）。当てるなら docs/APPLY_RELEASE.md（任意。1 セッション 1 版。版ごとの当て札は各版の節の `### 既存プロジェクトへの当て札`）。
```

同じファイルの `> **タグは `VERSION` を変更したコミット（版コミット）に打つ。**` で始まる段落の直後（空行 1 つを挟んで、`## 未リリース` の見出しより前）に次の段落を入れる。後ろにも空行 1 つ:

```markdown
> **版コミットとタグの後に drift を 1 回回す**（ほかはオーナーが呼んだとき。定期実行はしない）。template の直下で `node scripts/drift.mjs --vault ../vault --out ../vault/AI/Context/TEMPLATE_DRIFT.md` を走らせ、vault ではそのパスだけを commit する（`git -C ../vault add -- AI/Context/TEMPLATE_DRIFT.md` の後 `git -C ../vault commit -m "AI: TEMPLATE_DRIFT <版>" -- AI/Context/TEMPLATE_DRIFT.md`）。出力は vault の書き直す文書で、手で直さない
```

- [ ] **Step 5: scripts/README に drift を足す**

`scripts/README.md` の `## pointer.template.md` の見出しの直前に次の節を入れる（後ろに空行 1 つ）:

```markdown
## drift.mjs

vault の各プロジェクトの PROCESS を template の全タグと比べ、書いてある版・実測の最近版・当てた版・届いていない当て札を表にする（template のタグと vault の HEAD だけを読む）。回し方は CHANGELOG の冒頭、既存プロジェクトへ版を当てる手順は docs/APPLY_RELEASE.md。
```

同じファイルの `## 雛形の検査（scripts/test/）` の一覧の最後（`- \`layout.test.mjs\` — …` の行）の次に 1 行足す:

```markdown
- `drift.test.mjs` — `drift.mjs` の測り方（一時 git repo に合成した vault で）、CHANGELOG の当て札の確かめる行が前の版で 0 件・その版で 1 件以上であること、APPLY_RELEASE の ADR の見出しを drift が読めること
```

- [ ] **Step 6: 通ることを確かめる**

Run: `node --test scripts/test/drift.test.mjs`
Expected: PASS（`pass 14`・`fail 0`）

Run: `node --test "scripts/test/*.test.mjs"`
Expected: `pass 35`・`fail 0`（refs の検査も通る: 足した文書に相対リンクと無い節の参照が無い）

Run: `git diff --stat -- CHANGELOG.md scripts/README.md`
Expected: `CHANGELOG.md` は `3 insertions(+), 1 deletion(-)`、`scripts/README.md` は `5 insertions(+)`

- [ ] **Step 7: Commit**

```bash
git add docs/APPLY_RELEASE.md CHANGELOG.md scripts/README.md scripts/test/drift.test.mjs
git commit -m "docs: APPLY_RELEASE (draft) - apply one template release per session; CHANGELOG head and scripts/README point at it and at drift; a test ties its ADR headings to drift"
```

- [ ] **Step 8: 壊した写しで赤を確かめる（PROCESS §5.3）**

手順書の「当てる」ADR の見出しの動詞を替え、契約の試験が drift の読み取りで赤になることを確かめて、元に戻す。

Run: `node -e 'const fs=require("fs");const [f,a,b]=process.argv.slice(1);const s=fs.readFileSync(f,"utf8");if(!s.includes(a))process.exit(3);fs.writeFileSync(f,s.replace(a,b))' docs/APPLY_RELEASE.md 'template <版> を当てる（採る' 'template <版> を適用する（採る'`
Expected: exit 0

Run: `node --test scripts/test/drift.test.mjs`
Expected: FAIL。`fail 1` で、落ちたのは `APPLY_RELEASE: a draft procedure whose ADR headings are the ones drift reads` だけ（`applied` が `[]` を返し、`['v4.1']` と合わない）

Run: `git checkout -- docs/APPLY_RELEASE.md && git diff --quiet && echo restored`
Expected: `restored`。3 つのコマンドと終了コードを報告に書く

---

### Task 5: design-review（controller）

**Level:** L0 **Eval:** M ／ **実行:** controller（SDD に載せない）

**Files:**
- Create: `docs/DESIGN_REVIEW_<実行日>_apply-release.md`
- Modify: design-review の指摘で直すファイル（`docs/APPLY_RELEASE.md`・`CHANGELOG.md`・`scripts/README.md` の、Task 2・4 で足した部分だけ）

**Interfaces:**
- Consumes: main に merge した Task 1〜4
- Produces: 指摘を反映した手順書（Task 6 が版として刻む）

- [ ] **Step 1: design-review を回す**

design-review スキルを、対象 `docs/APPLY_RELEASE.md`（新規）、`CHANGELOG.md` の冒頭 2 か所と当て札 2 表、`scripts/README.md` の drift の節で起動する。照合の相手は spec（docs/superpowers/specs/2026-09-28-apply-release-design.md）、`docs/MIGRATE_v4.md`、PROCESS §2.2・§5.3。
結果を `docs/DESIGN_REVIEW_<実行日>_apply-release.md` に、これまでの DESIGN_REVIEW と同じ形（R-01… と、各件の修正・不採用と理由）で書く

- [ ] **Step 2: 指摘を反映する**

spec と食い違わない直しだけをここで入れる。**spec の決定（spec §0 の表）を変える指摘は直さずに止め、オーナーに出す。** 試験を足したら PROCESS §5.3 の壊した写しを 1 回回す

Run: `node --test "scripts/test/*.test.mjs"`
Expected: `fail 0`（pass は 35 以上）

- [ ] **Step 3: Commit**

```bash
git add docs/DESIGN_REVIEW_<実行日>_apply-release.md docs/APPLY_RELEASE.md CHANGELOG.md scripts/README.md
git commit -m "docs: design-review of APPLY_RELEASE and the 当て札 (R-01..R-NN reflected)"
```

（変えなかったファイルは `git add` から外す）

---

### Task 6: v4.2 の版コミットとタグ（controller）

**Level:** L0 **Eval:** M ／ **実行:** controller

**Files:**
- Modify: `VERSION`
- Modify: `CHANGELOG.md`（`## 未リリース — 2026-09-28` の見出しを版の見出しにし、その直後に版の要旨と箇条を入れる）

**Interfaces:**
- Consumes: Task 1〜5 の main
- Produces: タグ `v4.2`（Task 7 の drift の「最新タグ」、APPLY_RELEASE の `<版>`）

- [ ] **Step 1: 版の番号と CHANGELOG の版の節**

`VERSION` の中身を `v4.1` から `v4.2` にする（末尾の改行 1 つはそのまま）。

`CHANGELOG.md` の `## 未リリース — 2026-09-28` の行と、その次の空行の 2 行を、次の block に置き換える。block の最後の箇条の次の行に、既存の箇条「上流レビュー（2026-09-28）で template に採用した 3 件を反映した…」が空行なしで続く（箇条を 1 つのリストにする）。その後の当て札の表は残す:

```markdown
## v4.2 — <実行日>

**template の改版を既存プロジェクトへ当てる手順（docs/APPLY_RELEASE.md・draft）と、どのプロジェクトに何が届いていないかの定点観測（scripts/drift.mjs → vault `AI/Context/TEMPLATE_DRIFT.md`）を足した。**
戻り先は v4.1。**既存プロジェクトは追従しない**（当てるなら docs/APPLY_RELEASE.md）。
spec: docs/superpowers/specs/2026-09-28-apply-release-design.md、plan: docs/superpowers/plans/2026-09-28-apply-release.md。

- docs/APPLY_RELEASE.md（下書き）: v4 系のプロジェクトに版を 1 つずつ当てる手順。当てる中身はタグから、当て札は main の CHANGELOG から読む。規約の文書（PROCESS・入口）は三方向マージ、MASTER は手で入れる、frontmatter は theirs を採らない。当てる前後の差の行を突き合わせ、帰属しない行が 1 行でもあれば進まない。記録は DECISIONS の ADR 1 本と PROCESS の `template_version`。最初の本番（ERP の v4.0→v4.1）の後に active にする
- 各版の節に `### 既存プロジェクトへの当て札`（ID・内容・当てる先・確かめる行）を置く。v4.1 の 7 項目を遡って書いた。確かめる行が前の版で 0 件・その版で 1 件以上であることを、scripts/test/drift.test.mjs が全行について確かめる
- scripts/drift.mjs: vault の各プロジェクトの PROCESS を全タグと比べ（BOM・CRLF をそろえ frontmatter を除いた最小の差分）、書いてある版・実測の最近版・最新版との差・当てた版・食い違い・届いていない項目・MASTER 行数を表にする。template のタグと vault の HEAD だけを読む。版コミットとタグの後に 1 回回す（冒頭）
```

- [ ] **Step 2: 検査**

Run: `node --test "scripts/test/*.test.mjs"`
Expected: `fail 0`。判別力の試験の diagnostic は、まだタグが無いので `against the working tree (no tag yet): v4.2`

Run: `git diff --stat`
Expected: `CHANGELOG.md` と `VERSION` の 2 つだけ

- [ ] **Step 3: 版コミットとタグ**

```bash
git add VERSION CHANGELOG.md
git commit -m "release: v4.2 (APPLY_RELEASE draft, drift, 当て札 for v4.1 and v4.2)"
git tag -a v4.2 -m "v4.2: APPLY_RELEASE（draft）と drift、当て札（v4.1 は遡って 7、v4.2 は上流レビュー 3 回目の 3）。戻り先 v4.1"
```

Run: `node --test "scripts/test/*.test.mjs"`
Expected: `fail 0`。判別力の試験の diagnostic が `against the working tree (no tag yet): none` に変わる（v4.2 のタグで数えた）

---

### Task 7: drift の初回を vault に出し、別の計算で確かめる（controller）

**Level:** L0 **Eval:** M ／ **実行:** controller

**Files:**
- Create: vault `AI/Context/TEMPLATE_DRIFT.md`（drift の出力）
- Modify: `docs/HANDOFF.md`（末尾に追記）

**Interfaces:**
- Consumes: タグ `v4.2`、drift の CLI
- Produces: vault の観測表と vault タグ `template-v4.2`、HANDOFF の次にやること

- [ ] **Step 1: vault の状態を確かめる**

Run: `git -C ../vault status --short -- AI/Context/ && git -C ../vault log -1 --format=%h`
Expected: 1 行目以降に `AI/Context/` の変更が出ない（出たら止めてオーナーに確かめる）。最後の行が vault の HEAD（Step 3 の照合で使う）

- [ ] **Step 2: drift を走らせる**

Run: `node scripts/drift.mjs --vault ../vault --out ../vault/AI/Context/TEMPLATE_DRIFT.md`
Expected: exit 0、`drift: <N> プロジェクト（template <v4.2 の commit>、vault <Step 1 の HEAD>）→ ../vault/AI/Context/TEMPLATE_DRIFT.md`。N は `git -C ../vault ls-tree -d --name-only HEAD projects/ | wc -l` と同じ（2026-09-28 の HEAD `b20a6f5` では 23）

- [ ] **Step 3: 別の計算で確かめる（PROCESS §5.3: 道具の出力を写さない）**

GNU diff の `--minimal` と `awk` で、3 つのプロジェクトの実測の最近版と最新版との差を drift と独立に数える:

```bash
S=$(mktemp -d); V=../vault
norm() { sed '1s/^\xEF\xBB\xBF//' | tr -d '\r' | awk 'NR==1 && $0=="---"{f=1; next} f==1 && $0=="---"{f=2; next} f==1{next} {print}'; }
for p in proj-erp_mono_repo proj-gantt_pm proj-xbar-r-excel; do
  git -C $V show HEAD:projects/$p/PROCESS.md | norm > $S/p
  best=; bd=999999
  for t in $(git tag -l 'v*' | grep -E '^v[0-9]+(\.[0-9]+)*$' | sort -V); do
    git cat-file -e $t:PROCESS.md 2>/dev/null || continue
    git show $t:PROCESS.md | norm > $S/t
    d=$(diff --minimal $S/t $S/p | grep -c '^[<>]')
    if [ $d -le $bd ]; then [ $d -eq $bd ] && best=$t= || best=$t; bd=$d; fi
  done
  git show v4.2:PROCESS.md | norm > $S/t
  echo "$p $best($bd) latest=$(diff --minimal $S/t $S/p | grep -c '^[<>]')"
done
rm -rf $S
```

Expected: 3 行。各行の値が TEMPLATE_DRIFT.md の同じプロジェクトの「実測の最近版（独自の量）」と「最新版との差」に一致する（`=` の付き方も。このスクリプトの括弧は半角）。
2026-09-28 の vault `b20a6f5` なら `proj-erp_mono_repo v4.0(315) latest=334`・`proj-gantt_pm v2.5(22) latest=594`・`proj-xbar-r-excel v2.1(68) latest=562`（実測の最近版は spec §4 の例と同じ。dry-run で drift と一致を確認済み）。一致しなければ commit せずに止める。
このスクリプトは `git -C $V` を使うので、worktree の隔離の中では拒否される。段 5 は worktree を出た main で回す

Run: `grep -F '| proj-erp_mono_repo |' ../vault/AI/Context/TEMPLATE_DRIFT.md`
Expected: 書いてある版 `v4.0`、当てた版 `—`、届いていない項目 `v4.1-1, v4.1-2, v4.1-3, v4.1-4, v4.1-5, v4.1-6, v4.1-7, v4.2-1, v4.2-2, v4.2-3`（ERP が 2026-09-28 より後に何かを当てていなければ）

Run: `grep -F '| ⚠ |' ../vault/AI/Context/TEMPLATE_DRIFT.md | cut -d'|' -f2`
Expected: 3 行、` proj-A `・` proj-gantt_pm `・` proj-xbar-r-excel `（spec §4 の例と同じ。HEAD が進んで変わっていたら、どの行が増減したかを報告に書く）

Run: `node -e 'const s=require("fs").readFileSync(process.argv[1],"utf8");console.log(s.charCodeAt(0)===0xFEFF,s.includes(String.fromCharCode(13)))' ../vault/AI/Context/TEMPLATE_DRIFT.md`
Expected: `false false`（BOM なし・CR なし。Git Bash の `grep -c $'\r'` は CR を数え損ねるので使わない: vault `projects/proj-gantt_pm/LEARNINGS.md` L1221）

- [ ] **Step 4: vault に commit し、タグを打つ**

```bash
git -C ../vault add -- AI/Context/TEMPLATE_DRIFT.md
git -C ../vault commit -m "AI: TEMPLATE_DRIFT v4.2 - first drift table (template v4.2)" -- AI/Context/TEMPLATE_DRIFT.md
git -C ../vault tag -a template-v4.2 -m "template v4.2 と対になる vault（TEMPLATE_DRIFT の初回）"
git -C ../vault show --stat --format='%h %s' HEAD
```

Expected: 最後のコマンドの出力が `AI/Context/TEMPLATE_DRIFT.md` の 1 ファイルだけ（他セッションの変更を巻き込んでいない）

- [ ] **Step 5: HANDOFF に追記して commit**

`docs/HANDOFF.md` の末尾に次を足す（`<…>` は Step 3 の結果で埋める）:

```markdown

# 追記 — <実行日>（v4.2 リリース。次 session はここから）

1. v4.2 = APPLY_RELEASE（draft）・drift・当て札（v4.1 は遡って 7 項目、v4.2 は上流レビュー 3 回目の 3 項目）。戻り先は v4.1。vault タグ template-v4.2（TEMPLATE_DRIFT の初回と対）
2. 次: ERP に v4.1 を当てる（APPLY_RELEASE の最初の本番）。ERP のコード repo で新しいセッションを開き、「`C:\Dev\GitHub\project_template\docs\APPLY_RELEASE.md` に従い、このプロジェクトに v4.1 を当てよ」。
   受入は spec §5（7 行が件数で判定できる・帰属しない行が 0・verify.sh が同じ）。直し案は FEEDBACK の文書で 1 件ずつ採否を決め、APPLY_RELEASE を active にする。v4.2 はその後の別セッションで
3. 観測表: vault `AI/Context/TEMPLATE_DRIFT.md`（<実行日>、vault `<Step 1 の HEAD>`）。⚠ <件数> 件（<プロジェクト名>）。版を出すたびに CHANGELOG 冒頭の手順で回す
4. drift は vault の HEAD だけを読む。未追跡のプロジェクト（<実行日> の時点で <名前>）は commit されるまで表に出ない
```

```bash
git add docs/HANDOFF.md
git commit -m "docs(handoff): v4.2 released; next is applying v4.1 to ERP with APPLY_RELEASE"
```

- [ ] **Step 6: push をオーナーに確かめる**

Run: `git status -sb | head -1 && git -C ../vault status -sb | head -1`
Expected: どちらも `ahead` の数が出る。オーナーに「template: main（ahead N）とタグ v4.2、vault: main（ahead M）とタグ template-v4.2 を push してよいか」を聞く。了承が出たら:

```bash
git push origin main && git push origin v4.2
git -C ../vault push origin main && git -C ../vault push origin template-v4.2
```

了承が無ければ push しない。未 push のまま終えたこと（ahead の数とタグ 2 つ）を報告に書く

---

## Self-Review（controller）

- **spec の網羅**: §2 当て札の形と v4.1 の 7 行 → Task 2（v4.2 の 3 行は「次 session への注意」）。§3 手順（0〜4・戻し方）→ Task 4 の APPLY_RELEASE.md。§4 観測（測り方・列・表の頭・決定性）→ Task 1・3、初回の出力 → Task 7。§5 試験 → Task 1〜4（合成プロジェクトの 6 条件は Task 3 の `p-plain`・`p-bom-crlf`・`p-stamp`・`p-applied`・`p-partial`・`p-reverted`、判別力は Task 2、壊した写しは各 task の最後の step、陽性対照は各 task の「通ることを確かめる」）。§6 のファイル: CHANGELOG（Task 2・4・6）、APPLY_RELEASE（Task 4）、drift.mjs と試験（Task 1〜4）、scripts/README（Task 4）、VERSION（Task 6）、HANDOFF と vault の TEMPLATE_DRIFT（Task 7）。§5 の APPLY_RELEASE の受入（ERP）は範囲外（spec §9）で、HANDOFF の次にやることに置いた
- **spec §5 との違い（1 件）**: 「ADR の見出しに `template v4.1 を当てる` → 届いていない項目は空」は、v4.2 の当て札ができた今、v4.2 のタグを打つ前は `なし`、打った後は `v4.2-1, v4.2-2, v4.2-3` になる。試験は期待値をタグと CHANGELOG から別に計算する（`notYet`）ので、どちらの状態でも通る
- **置き換え忘れ**: TBD・TODO なし。`<実行日>` は実行の前提で定義した置き換え。APPLY_RELEASE.md の本文の `<…>` は手順書の変数で、置き換えない（Task 4 Step 3 に明記）。Task 5 の `R-NN` と Task 7 の HANDOFF の `<…>` は、その task の結果で埋める
- **名前の一貫**: `normalize`・`splitFrontmatter`・`lines`・`distance`・`cmpVersion`・`applied`（Task 1）、`parseCards`・`templatePath`（Task 2）、`survey`・`render`・`main`（Task 3）は Interfaces・コード・試験で一致。見出し `### 既存プロジェクトへの当て札`、ADR の `を当てる（採る`・`の当て込みを戻す` は drift・試験・APPLY_RELEASE・Global Constraints で一致
- **試験が通らない経路（PROCESS §5.3 の報告）**: drift の exit 1 のうち「PROCESS を持つタグが無い」「当て札が無い」「--out に書けない」「vault に commit が無い」は試験で踏まない（template の本物のタグと CHANGELOG を使うため）。コードの読みで確かめる面として reviewer に渡る
- **データ越境**（PROCESS §2.2）: implementer・reviewer に渡る Task 1〜4 と Global Constraints に、顧客名・仕入先名・製品型番・単価は無い。プロジェクト名は vault の内部名で、試験の fixture は合成名（`p-plain` など）。vault の実データを読むのは Task 7（controller）だけ

- **plan の dry-run（2026-09-28・使い捨ての worktree `.claude/worktrees/dryrun-apply-release`・local main `728049a` から detach・EnterWorktree の `path` で入った）**:
  plan のファイルからスクリプト（fence の block と `Run:` の行を番号で抜き、書く・足す・挿す・置き換える）で block 29 個と Run 行を抜いて当て、各 Run を走らせた（手で写さない）。
  Task 1〜4・6 は worktree の中、Task 7 の Step 2 は出力先を scratch に替えて worktree の中、Step 3 は worktree を出た main で回した。一時タグ `v4.2` は確かめた後に消した。vault には書いていない。実測:
  - 前提: TEST `pass 21`、Global Constraints の写しは空でない（18 行。直した後は 19 行）
  - Task 1: Step 2 `ERR_MODULE_NOT_FOUND`／Step 4 `pass 6`・全体 `pass 27`／Step 5 `2 files changed, 149 insertions(+)`／Step 6 exit 0 → `fail 1`（normalize の試験だけ）→ `restored`
  - Task 2: Step 2 `does not provide an export named 'parseCards'`／Step 3 `fail 2`（当て札の 2 つ、`parsed 0`）／Step 6 `pass 8`・`10 rows, 13 checks; … (no tag yet): v4.2`・全体 `pass 29`・CHANGELOG `24 insertions(+)`／Step 7 `3 files changed, 91 insertions(+), 1 deletion(-)`／Step 8 → `fail 1`（`v4.1-5 vault:PROCESS.md "撤退条件": v4.0=2 v4.1=2`）→ `restored`
  - Task 3: Step 2 `fail 4`（新しい 4 つ）／Step 4 `pass 12`（約 10 秒）・全体 `pass 33`／Step 5 `2 files changed, 312 insertions(+)`／Step 6 → `fail 1`（空の表を拒む試験だけ）→ `restored`
  - Task 4: Step 2 `fail 2`／Step 6 `pass 14`・全体 `pass 35`・CHANGELOG `3 insertions(+), 1 deletion(-)`・README `5 insertions(+)`／Step 7 `4 files changed, 213 insertions(+), 1 deletion(-)`／Step 8 → `fail 1`（契約の試験だけ）→ `restored`
  - Task 6: Step 2 `pass 35`・`(no tag yet): v4.2`・`CHANGELOG.md | 9`・`VERSION | 2`／Step 3 タグの後も `pass 35`・`(no tag yet): none`（`p-applied` の届いていない項目が `v4.2-1, v4.2-2, v4.2-3` に変わっても、期待値を別に計算しているので通る）
  - Task 7: Step 2 `drift: 23 プロジェクト（template 5076756、vault b20a6f5）`／Step 3 の独立計算 `v4.0(315) latest=334`・`v2.5(22) latest=594`・`v2.1(68) latest=562` が drift の表と一致／ERP の行の届いていない項目は `v4.1-1`〜`v4.2-3` の 10 個／⚠ は proj-A・proj-gantt_pm・proj-xbar-r-excel／BOM・CR は `false false`。
    タグの前（最新タグ v4.1）の表も、spec §8 の実測の最近版 11 件とすべて一致した
  - APPLY_RELEASE の作業用関数（`lf`・`body`・`named`・`put`）を、ERP の PROCESS の写しで scratch の中だけで試した: 三方向マージの衝突 3（spec §8 と同じ）、L0 = 315（spec §3 の 3 の例と同じ）、`named` は 9 か所を置き換え、`put` は BOM と CRLF を戻した
- **dry-run で見つけて直した欠陥（2 件）と、固めたもの（1 件）**: ① Task 2 Step 6 の CHANGELOG の差を `22 insertions` と書いていた（正しくは 24）
  ② Task 7 Step 3 の BOM の確かめの Run 行に、エスケープでなく BOM の文字そのものが入っていた（plan を直すツールの入力で `\u` のエスケープが文字に化けた）→ エスケープを使わない `charCodeAt(0)===0xFEFF` に替えた
  ③ 同じ理由で、Task 1 Step 6 の壊す場所をエスケープを含まない文字列に替えた（implementer のツールでも化けうる）
- **隔離の検査が拒否した形**（dry-run の補助コマンドで出た。plan の Run 行は該当しない）: シェルの変数で node のスクリプトのパスを渡す形、`$'…'` と git を含む複合コマンド。Task 7 Step 3 の `git -C $V` は隔離の中では拒否されるので、段 3〜5 は worktree の外で回す（実行の前提の表）
- **dry-run の前の自己点検で直したもの（8 件）**: 判別力の試験の件数（14→13）、「HEAD だけを読む」試験が CLI の無い段階でも緑になる穴（表の行を assert する）、手順書の ADR の見出しがリストの中で字下げされる件（試験は trim して探す）、
  ⚠ の数え方（表の頭の説明文にも ⚠ がある → `| ⚠ |`）、`grep -c $'\r'` の罠、heredoc の出典の行番号、`.superpowers/` が .gitignore に無く「元に戻った」の確かめが崩れる件（`git diff --quiet`）、EnterWorktree の `name` が origin/main から切る件（`git worktree add` の後に `path` で入る）
- dry-run の worktree は `git worktree remove --force` で消した（`git worktree list` は main だけ、タグ `v4.2` は無い）。この記録は実行時に ledger の pre-flight へ写す
