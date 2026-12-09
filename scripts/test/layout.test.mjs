// v4 layout guards: v3 machinery stays retired, distributed docs stop naming it,
// and new-project.mjs (v4.10; new-project.ps1 is retired) distributes exactly the v4 set.
// Run from the template root: node --test "scripts/test/*.test.mjs"
import './git-ceiling.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { masterSize, limits } from '../drift.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const exists = f => fs.existsSync(path.join(root, f));

// "<file>: <word>" for every listed word that appears in a listed file.
function mentions(files, words) {
  const hits = [];
  for (const f of files) for (const w of words) if (read(f).includes(w)) hits.push(`${f}: ${w}`);
  return hits;
}

// The text of `doc` from heading `from` up to (not including) heading `to`.
function section(doc, from, to) {
  const s = read(doc), a = s.indexOf(from), b = to ? s.indexOf(to, a + 1) : s.length;
  assert(a >= 0 && b > a, `${doc}: ${from} .. ${to}`);
  return s.slice(a, b);
}

// A copy of the working tree and an empty vault beside it, in a temp folder (removed after the test).
function copyTemplate(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'layout-test-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const template = path.join(tmp, 'project_template');
  const skipped = new Set(['.git', 'node_modules', '.superpowers', 'worktrees']);
  fs.cpSync(root, template, { recursive: true,
    filter: src => !path.relative(root, src).split(path.sep).some(p => skipped.has(p)) });
  // new-project.mjs commits the vault, so the vault beside is a git repository with a user
  const vault = path.join(tmp, 'vault');
  fs.mkdirSync(vault);
  for (const args of [['init', '-q', '-b', 'main'], ['config', 'user.name', 'layout-test'], ['config', 'user.email', 'layout-test@localhost']])
    execFileSync('git', ['-C', vault, ...args]);
  return { tmp, template };
}

// Run the copy's new-project.mjs with --vault (never the real one, and never without --vault: it would find the real
// vault on this PC and write there); returns the code repo and vault project paths.
function scaffold(t, name = 'layout-fixture') {
  const { tmp, template } = copyTemplate(t);
  execFileSync(process.execPath, [path.join(template, 'scripts', 'new-project.mjs'), name, '--vault', path.join(tmp, 'vault')], { encoding: 'utf8' });
  return { code: path.join(tmp, name), vault: path.join(tmp, 'vault', 'projects', name) };
}

test('new-project.ps1 is retired: one Node script makes new projects on Windows and Mac (v4.10)', () => {
  assert(!exists('scripts/new-project.ps1'));
  assert(exists('scripts/new-project.mjs'));
});

test('archive/ stays in the template and never reaches a new project', t => {
  assert(exists('archive/README.md'));
  const { code, vault } = scaffold(t);
  const walk = dir => fs.readdirSync(dir, { recursive: true }).map(String);
  assert.deepEqual([...walk(code), ...walk(vault)].filter(p => p.split(/[\\/]/).includes('archive')), []);
});

test('v3 pipeline machinery is retired and entry docs stop pointing at it', t => {
  const retired = ['pipeline', '.claude/workflows/pipeline-workflow.js', '.claude/agents/pipeline-planner.md',
    '.claude/agents/pipeline-implementer.md', '.claude/agents/pipeline-evaluator.md'];
  assert.deepEqual(retired.filter(exists), []);
  const { code } = scaffold(t);
  assert(!fs.existsSync(path.join(code, '.claude', 'workflows')));
  assert.deepEqual(mentions(['README.md', 'START_HERE.md', 'POINTER_CLAUDE.md', 'ARCHITECTURE.md',
    'scripts/README.md', 'scripts/new-project.mjs'], ['pipeline-workflow', 'preset.mjs', 'pipeline/', 'Pipeline', 'pw_']), []);
});

test('v3 entry and contract scaffolding are retired', () => {
  assert.deepEqual(['scripts/pointer.executor.template.md', 'tasks/_TEMPLATE.md', 'tasks/_archive'].filter(exists), []);
});

test('new project: one ARCHITECT pointer in both entry files, specs/ and plans/ in the vault, OpenCode tier agents', t => {
  const { code, vault } = scaffold(t);
  const claude = fs.readFileSync(path.join(code, 'CLAUDE.md'), 'utf8');
  assert.equal(fs.readFileSync(path.join(code, 'AGENTS.md'), 'utf8'), claude);
  assert(claude.includes('layout-fixture') && !claude.includes('__PROJECT_NAME__'));
  assert(!fs.existsSync(path.join(code, '.handoff')));
  for (const d of ['specs', 'plans', path.join('plans', '_archive')]) assert(fs.existsSync(path.join(vault, d)), d);
  assert(fs.existsSync(path.join(vault, 'tasks', '_LEDGER.md')));
  assert(!fs.existsSync(path.join(vault, 'tasks', '_TEMPLATE.md')));
  assert.deepEqual(fs.readdirSync(path.join(code, '.opencode', 'agent')).sort(), ['sdd-cheap.md', 'sdd-standard.md', 'sdd-top.md']);
  assert(fs.readFileSync(path.join(code, '.gitignore'), 'utf8').includes('.superpowers/'));
  const listed = read('scripts/harness-files.txt').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  assert(listed.includes('.codex/hooks.json') && listed.includes('.codex/hooks/subagent-turn-cap.ps1'), 'the Codex turn-cap hook is distributed');
  for (const p of listed) assert(fs.readFileSync(path.join(code, p)).equals(fs.readFileSync(path.join(root, p))), `${p} is copied byte for byte`);
});

test('new-project.mjs stops before writing anything when a listed harness file is missing (v4.4.1, v4.10)', t => {
  const { tmp, template } = copyTemplate(t);
  fs.rmSync(path.join(template, '.codex', 'hooks', 'subagent-turn-cap.ps1'));
  const r = spawnSync(process.execPath, [path.join(template, 'scripts', 'new-project.mjs'), 'broken-fixture', '--vault', path.join(tmp, 'vault')], { encoding: 'utf8' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /テンプレートの中身が欠けている: .*\.codex\/hooks\/subagent-turn-cap\.ps1.*（止まる条件 5）/);
  assert(!fs.existsSync(path.join(tmp, 'vault', 'projects', 'broken-fixture')), 'no vault project folder');
  assert(!fs.existsSync(path.join(tmp, 'broken-fixture')), 'no code repo folder');
});

test('the pointer keeps spec and plan in the vault and saves the SDD ledger before the workspace goes', () => {
  const p = read('scripts/pointer.template.md');
  for (const w of ['specs/', 'plans/', 'plans/<plan名>.ledger.md', '最終レビューが clean', '保存ファイルがあることを確かめる', '§8.2']) assert(p.includes(w), w);
});

test('entry docs describe one pointer and no hand-off folder', () => {
  assert.deepEqual(mentions(['scripts/pointer.template.md', 'POINTER_CLAUDE.md', 'README.md', 'START_HERE.md',
    'ARCHITECTURE.md', 'scripts/README.md', 'scripts/new-project.mjs', 'tasks/_LEDGER.md'],
    ['.handoff', 'EXECUTOR', 'pointer.executor', '_TEMPLATE', 'executor']), []);
});

test('DECISIONS: STD-K owns the backbone, STD-J is retired, v3 wording is gone', () => {
  const d = read('DECISIONS.md');
  assert(d.includes('## STD-K:'));
  const stdJ = section('DECISIONS.md', '## STD-J:', '## STD-K:');
  assert(stdJ.includes('Supersedes'));
  assert(section('DECISIONS.md', '## STD-H:', '## STD-I:').includes('L2・L3'));
  const live = d.replace(stdJ, '');
  assert.deepEqual(['EXECUTOR', '.handoff', 'executor', 'Pipeline', 'pipeline/', 'PROCESS §10.'].filter(w => live.includes(w)), []);
});

test('PROCESS head through §4 speaks superpowers roles', () => {
  const body = section('PROCESS.md', '# PROCESS', '## 5. 受入判定');
  assert.deepEqual(['EXECUTOR', '.handoff', 'executor', 'Pipeline', 'pipeline', 'タスク契約', '契約 §',
    'level_declared', '_TEMPLATE', '§10.'].filter(w => body.includes(w)), []);
  for (const w of ['controller', 'implementer', 'reviewer', '### 2.2 plan に載せる追加規約', 'plans/<plan名>.ledger.md']) assert(body.includes(w), w);
});

test('PROCESS carries no v3 machinery; §7 has the v4 rows; §10 pulls learnings', () => {
  const p = read('PROCESS.md');
  assert.deepEqual(['EXECUTOR', '.handoff', 'executor', 'Pipeline', 'pipeline', 'タスク契約', '契約 §',
    'level_declared', '_TEMPLATE', '§10.', '捏造率', '### 5.6'].filter(w => p.includes(w)), []);
  const s7 = section('PROCESS.md', '## 7. 暫定閾値', '## 8.');
  for (const w of ['撤退条件', '蒸留の契機', 'reviewer 採用線', 'MASTER §4 の長さ', 'MASTER §6 の件数', '同じ罠の再発']) assert(s7.includes(w), w);
  for (const w of ['Pipeline の差戻し', 'agent の maxTurns', '契約の長さ']) assert(!s7.includes(w), w);
  assert(p.includes('## 10. 学びを引く（pull 型）'));
});

test('docs the implementer and VERIFIER see speak plans, not contracts', () => {
  assert.deepEqual(mentions(['PATTERNS.md', 'GLOSSARY.md', 'LEARNINGS.md', 'MASTER.md', 'ARCHITECTURE.md',
    '.claude/agents/verify.md', '.codex/agents/verify.toml', 'scripts/verify.sh.template', 'scripts/verify.ps1.template'],
    ['EXECUTOR', 'タスク契約', '契約 §', 'tasks/T-']), []);
});

test('scripts/README pins superpowers, explains the OpenCode tier agents and records the model-argument path', () => {
  const r = read('scripts/README.md');
  for (const w of ['## 背骨の版（アダプタ）', '## 背骨の写し（マシンごとに1回）', '6.4.1-tp.1', '.opencode/agent', 'node --test "scripts/test/*.test.mjs"', '`model` 引数だけ',
    '## ベンダー更新への追従', 'claude --version', 'codex --version', 'opencode --version'])
    assert(r.includes(w), w);
});

test('vault-search pulls LEARNINGS across projects; design-review speaks plans', () => {
  for (const f of ['.claude/agents/vault-search.md', '.codex/agents/vault-search.toml'])
    assert(read(f).includes('projects/*/LEARNINGS.md'), f);
  assert.deepEqual(mentions(['.claude/skills/design-review/SKILL.md'],
    ['.handoff', 'pipeline', 'EXECUTOR', '_TEMPLATE', 'task-contract', 'workflow scripts', '契約雛形']), []);
});

test('no distributed doc names v3 machinery (DECISIONS is checked on its own above)', () => {
  const notCopied = ['POINTER_CLAUDE.md', 'README.md', 'CHANGELOG.md', 'START_HERE.md', 'DECISIONS.md'];
  const distributed = [
    ...fs.readdirSync(root).filter(f => f.endsWith('.md') && !notCopied.includes(f)),
    ...fs.readdirSync(path.join(root, 'tasks')).filter(f => f.endsWith('.md')).map(f => `tasks/${f}`),
    ...fs.readdirSync(path.join(root, '.opencode', 'agent')).map(f => `.opencode/agent/${f}`),
    'scripts/pointer.template.md', 'scripts/gitignore.template', 'scripts/verify.sh.template', 'scripts/verify.ps1.template',
    '.claude/agents/verify.md', '.codex/agents/verify.toml',
  ];
  assert.deepEqual(mentions(distributed, ['EXECUTOR', '.handoff', 'executor', 'pipeline', 'Pipeline', '_TEMPLATE',
    'タスク契約', '契約 §', 'tasks/T-']), []);
});

test('CHANGELOG records the v4.0 break, the removals, the additions, the per-PC migration and the way back', () => {
  const c = section('CHANGELOG.md', '## v4.0', '## v3.0.4');
  for (const w of ['### ① 破壊的変更', '### ② 削ったもの', '### ③ 足したもの', '### ④ マシンごとの移行手順',
    '### ⑤ v3.0.3・v3.0.4 への戻し方', '既存プロジェクトは追従しない']) assert(c.includes(w), w);
});

test('promote-review skill: owner-invoked, decides one card at a time, incident before counterfactual, no rule edits in-session', () => {
  const f = '.claude/skills/promote-review/SKILL.md';
  assert(exists(f), f);
  const s = read(f);
  assert.match(s, /^---\nname: promote-review\ndescription: Use when /);
  for (const w of ['当該事象', 'これがあればこうだった', '全体に適用したときのリスク', '上げない場合のリスク', '推奨',
    '（再読済）', '他プロジェクトで同種の記録なし', '_PROMOTION_LEDGER.md', 'PROCESS §7', '規約本文はこのレビューでは直さない',
    'status --short -- AI/', '`add -A` を使わない', '1 枚ずつ', "diff <基準>..HEAD -- 'projects/*/LEARNINGS.md'"])
    assert(s.includes(w), w);
  assert(s.indexOf('- 当該事象:') < s.indexOf('- これがあればこうだった:'), 'incident comes before counterfactual');
  assert.deepEqual(mentions([f], ['.handoff', 'pipeline', 'EXECUTOR', '_TEMPLATE', 'task-contract', '契約雛形']), []);
});

test('PROCESS §7 owns the promote-review numbers; §10 and the LEARNINGS template point to the skill', () => {
  const s7 = section('PROCESS.md', '## 7. 暫定閾値', '## 8.');
  for (const w of ['上流レビューの候補数', '上流レビューの保留']) assert(s7.includes(w), w);
  assert(section('PROCESS.md', '## 10. 学びを引く').includes('promote-review'), 'PROCESS §10');
  assert(read('LEARNINGS.md').includes('promote-review'), 'LEARNINGS.md');
  assert(read('CHANGELOG.md').includes('~/.codex/skills/promote-review/'), 'CHANGELOG per-PC copy');
});

test('MASTER keeps §6 last and §4 short, and the template obeys its own PROCESS §7 limits (v4.3)', () => {
  const m = read('MASTER.md');
  const h2 = m.split('\n').filter(l => l.startsWith('## '));
  assert(h2.at(-1).startsWith('## 6.'), `the last section is ${h2.at(-1)}`);
  for (const w of ['振り直さない', 'MASTER_archive.md', '日付付きの小見出し', '今の plan に関係するものだけ', '次の作業に要るものだけ', 'PROCESS §7「MASTER §4 の長さ」', 'を通じた最大の次'])
    assert(m.includes(w), w);
  for (const w of ['用語（最小）', 'close-out で DECISIONS.md へ蒸留', '会話で決めた変更', 'L2 以上の後退']) assert(!m.includes(w), w);
  const size = masterSize(m), lim = limits(read('PROCESS.md'));
  assert(size.now <= lim.now, `MASTER §4 ${size.now} > ${lim.now}`);
  assert(size.open <= lim.open, `MASTER §6 ${size.open} > ${lim.open}`);
  const l = read('LEARNINGS.md');
  for (const w of ['同じ罠を繰り返したら', '無ければ書かない', 'promote-review']) assert(l.includes(w), w);
  assert(l.indexOf('## 付録') >= 0 && l.indexOf('## 付録') < l.indexOf('## ログ'), 'LEARNINGS: the appendix comes before the log');
});

test('the pointer writes LEARNINGS only when there is something git does not keep, and hand-off files die once read (v4.3)', () => {
  const p = read('scripts/pointer.template.md');
  for (const w of ['git に残らない事実があるときだけ', 'LEARNINGS 追記（有/無）', '読み終えた時点で削除', 'MASTER §4 冒頭の引用に従う']) assert(p.includes(w), w);
  const a = read('docs/APPLY_RELEASE.md');
  for (const w of ['vault:LEARNINGS.md', 'MASTER_archive.md', 'git -C <vault> add -- projects/<name>/MASTER_archive.md', '追記の文書は checkout で戻さない', 'rm <vault>/projects/<name>/MASTER_archive.md', 'projects/<name>/DECISIONS.md projects/<name>/LEARNINGS.md',
    'kept() {', '規約の行を書き換える前に', 'GLOSSARY を直していたら', 'ここでは見ない']) assert(a.includes(w), w);
});

test('PROCESS §11 owns the stop criteria, the question gate, the judged stops, the parallel conditions and the run lines; §6.6 owns the phase (v4.4)', () => {
  const s = section('PROCESS.md', '## 11. 止まる基準と並列', null);
  for (const h of ['### 11.1 停止の基準と確認の時点', '### 11.2 質問の資格', '### 11.3 今の止まりの判定', '### 11.4 並列の条件', '### 11.5 観測の行'])
    assert(s.includes(h), h);
  for (const w of ['| S1 |', '| S6 |', '**事前**', '**事後**', '**不要**', '**Q1**', '**Q2**', '`Ruling:', 'Interfaces を決める所',
    '`git merge --no-ff`', '`git revert -m 1`', '段 ⑤', 'plans/_RUNS.md', '`Run <n>:', '`Asked:', '`Unasked:', '`Chain:',
    '`Delegated:', '`Parallel:', '`Oracle:', '`none`', 'dispatching-parallel-agents', '| 使うスキル |',
    '**推奨の出し方**', '**事実に依る推奨**', '**意図で決まる問い**', '**推奨の外れの記録**', '| E 範囲 |', 'spec とオーナーの答えの原文から書く', '独立の期待値の子（§5.3）に作り直させる', '型 <A〜E>',
    '§11.3 で残すとした止まりを除く', '表示 <確かめた／当て推量／仮／なし>', '（数えるのは集約の型）', '（v4.3 なら聞いていた問いだけ）', '節「独走と停止」に書き'])
    assert(s.includes(w), w);
  const rows = section('PROCESS.md', '### 11.3 今の止まりの判定', '### 11.4').split('\n').filter(l => /^\| \d+ \|/.test(l));
  assert.equal(rows.length, 17, 'the judged stops table has rows 1-17');
  const head = section('PROCESS.md', '## 11. 止まる基準と並列', '### 11.1');
  for (const w of ['時間', '採用率']) assert(head.includes(w), w);
  assert(s.includes('読むだけの並列（段 1・2・4 と不具合調査）は ⑤ を待たない'), 'harness gate scope');
  const p = section('PROCESS.md', '### 6.6 phase（ゲートと plan の間）', '## 7.');
  for (const w of ['節目の phase', '節目でない phase は止まらない', '最終レビューの残り', 'plan レビューの子', '`Chain:`', '回数は §7', '§11.1 の事前の基準に当たる止まりは phase を問わず残す'])
    assert(p.includes(w), w);
  assert(read('PROCESS.md').includes('止まる・聞く・並列の基準は §11 に置く'));
});

test('PROCESS wires §6.6 and §11 into §1, §2, §5, §7 and §9.3 (v4.4)', () => {
  const p = read('PROCESS.md');
  for (const w of ['記録済みの条件による再判定', 'phase ごとに 1 つ', '対象モジュールが G2 Go', '`**Shared:**`', '`**Oracle:**`', '「決めたこと」の節',
    '実行の前に dry-run', 'G2 の対象モジュールの再判定', 'Interfaces を決める所（設計）は分割して並列化しない', '独立の期待値',
    '`**Shared:**` が `なし` なら', '並列の phase の約束', '基準に当たる質問は数えない', '並列の計画', '**事前に計画する**', 'task は並列にできる形に切る',
    '別の task 同士は', '同じ task の N 本には §11.4 の条件 1〜4 を掛けない', '対象モジュールに限る Go を含む', '節目の phase の plan は承認の前に', 'plan <plan 名>[, <plan 名>…] reason', '段 ⑤ が未観測、作業ツリーを作れない', '新しい G-* のエントリ', '**独立の期待値**: task の', 'phase と出口指標、基準ブランチ',
    '**節目**（本書と pointer で単独で書くとき）', '進む条件「出口指標が緑」の例外', '--untracked-files=no', 'SDD・executing-plans の pre-flight', '格は最終レビューと同じ'])
    assert(p.includes(w), w);
  for (const w of ['承認に出す前に dry-run', '**単一スレッド。並列化しない**', 'controller は常に1スレッド', '50% で作業単位を畳む',
    'N 本を順に dispatch', '同じサブエージェントを短時間に何度も呼ばない', 'plan 承認後の人の介入が 1 plan で 3 回以上',
    '実装の委譲は G2 通過後に', 'G2 前は executing-plans', '設計を分割して並列化しない', '2つのツールで同時に触らない', '2 つの作業は、次をすべて満たせば'])
    assert(!p.includes(w), w);
  const s7 = section('PROCESS.md', '## 7. 暫定閾値', '## 8.');
  for (const w of ['phase の出口指標の赤', '50% でセッションを畳む', '撤退条件', '推奨の外れの型']) assert(s7.includes(w), w);
});

test('PROCESS §6.6 and §11 carry the R3 wave-2 wording; APPLY_RELEASE lists the ledger as append-only (v4.4)', () => {
  const p = read('PROCESS.md');
  for (const w of ['ゲート（§6）は phase の終わりに置く', '出したものは節目の一覧から除く', 'まだ見せていない Ruling と事後確認の一覧', '§8.3 の reviewer 採用線'])
    assert(p.includes(w), w);
  const a = read('docs/APPLY_RELEASE.md');
  assert.equal(a.split('追記の文書（DECISIONS・LEARNINGS・MASTER_archive・tasks/_LEDGER）').length - 1, 3);
});
