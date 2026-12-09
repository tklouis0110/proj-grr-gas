// review-due — 版の前の design-review が要るか（v4.10。版 α の R1。spec docs/superpowers/specs/2026-11-23-review-restructure-design.md §2.7）。
// 一時の git の repo で試す（本物の template の repo では git を打たない。design-docs.txt だけは本物を写して使う）。
// Run from the template root: node --test "scripts/test/*.test.mjs"
import './git-ceiling.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readTarget, latestReport, globToRegExp, due } from '../review-due.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCRIPT = path.join(ROOT, 'scripts', 'review-due.mjs');
const put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const git = (dir, ...a) => {
  const r = spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};
const commitAll = (dir, m) => { git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', m); return git(dir, 'rev-parse', 'HEAD'); };

// 一時の template: 設計文書・README・本物の design-docs.txt を置いて 1 つ目の commit。設定はこの repo の中だけ
function repo(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'review-due-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.name', 'review-due test');
  git(dir, 'config', 'user.email', 'review-due@example.invalid');
  git(dir, 'config', 'core.autocrlf', 'false');
  put(path.join(dir, 'scripts', 'design-docs.txt'), fs.readFileSync(path.join(ROOT, 'scripts', 'design-docs.txt')));
  put(path.join(dir, 'PROCESS.md'), '# PROCESS\n');
  put(path.join(dir, 'GLOSSARY.md'), '# GLOSSARY\n');
  put(path.join(dir, 'README.md'), '# README\n');
  put(path.join(dir, 'backbone', 'roles', 'README.md'), '# 役\n');
  const first = commitAll(dir, 'first');
  return { dir, first };
}
// 前書きに 対象 を書いた報告を置いて commit する（対象の見た commit は今の HEAD）
function reviewed(dir, first, name = 'DESIGN_REVIEW_2026-11-20_v4.10.md') {
  const head = git(dir, 'rev-parse', 'HEAD');
  put(path.join(dir, 'docs', name), `---\ntitle: design-review\n対象: ${first}..${head}\n---\n\n# 報告\n`);
  commitAll(dir, 'report');
  return head;
}

test('design-docs.txt lists the design documents of spec §2.7 R1', () => {
  const rows = fs.readFileSync(path.join(ROOT, 'scripts', 'design-docs.txt'), 'utf8').split('\n')
    .map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  assert.deepEqual(rows, ['scripts/design-docs.txt', 'PROCESS.md', 'scripts/pointer.template.md', 'backbone/adapter-*.md', 'backbone/prompts/*.md',
    'backbone/roles/**', '.claude/skills/*/SKILL.md', 'DECISIONS.md', 'docs/APPLY_RELEASE.md', 'GLOSSARY.md',
    'scripts/README.md', '.codex/hooks/README.md', 'scripts/harness-files.txt', '.claude/workflows/*.js']);   // Ruling R10: 一覧そのものも。scripts/README.md は v4.10 phase 3 の design-review R-10（オーナー 2026-11-27「足す」）。後ろの 3 つは v4.11 の design-review B-09・A-06
});

test('readTarget reads half-width and full-width colons, backquotes, bullets and tags', () => {
  assert.deepEqual(readTarget('---\n対象: abc1234..def5678\n---\n'), { from: 'abc1234', to: 'def5678' });
  // 全角のコロン（vault projects/proj-skills-drive-classifier/LEARNINGS.md:1279-1281: 半角だけの解析が全角を黙って落とした）
  assert.deepEqual(readTarget('対象：abc1234..def5678\n'), { from: 'abc1234', to: 'def5678' });
  assert.deepEqual(readTarget('- 対象: `v4.9.1..0123abc`\n'), { from: 'v4.9.1', to: '0123abc' });
  assert.deepEqual(readTarget('﻿---\r\ntitle: x\r\n対象 : a1..b2  \r\n---\r\n'), { from: 'a1', to: 'b2' });
  assert.equal(readTarget('---\ntarget: docs/x.md\n---\n'), null);
  assert.equal(readTarget('対象: PROCESS.md の全体\n'), null);
});

test('latestReport picks the newest date, then the last name', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'review-due-docs-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  assert.equal(latestReport(dir), null);
  for (const n of ['DESIGN_REVIEW_2026-09-22.md', 'DESIGN_REVIEW_2026-11-08_v4.9-spec.md', 'DESIGN_REVIEW_2026-11-08_a.md', 'HANDOFF.md', 'DESIGN_REVIEW_x.md'])
    put(path.join(dir, n), '#\n');
  assert.equal(latestReport(dir), path.join(dir, 'DESIGN_REVIEW_2026-11-08_v4.9-spec.md'));
  assert.equal(latestReport(path.join(dir, 'none')), null);
});

test('globToRegExp: ** crosses folders, * does not, dots are literal', () => {
  assert.ok(globToRegExp('backbone/roles/**').test('backbone/roles/business/x.md'));
  assert.ok(globToRegExp('.claude/skills/*/SKILL.md').test('.claude/skills/design-review/SKILL.md'));
  assert.ok(!globToRegExp('.claude/skills/*/SKILL.md').test('.claude/skills/a/b/SKILL.md'));
  assert.ok(globToRegExp('backbone/adapter-*.md').test('backbone/adapter-6.4.1-tp.1.md'));
  assert.ok(!globToRegExp('backbone/adapter-*.md').test('backbone/adapter-x/y.md'));
  assert.ok(!globToRegExp('PROCESS.md').test('docs/PROCESS.md'));
  assert.ok(!globToRegExp('PROCESS.md').test('PROCESSxmd'));
});

test('due: 0 when the report saw HEAD, 1 after a design document changes', t => {
  const { dir, first } = repo(t);
  const seen = reviewed(dir, first);
  let r = due({ root: dir });
  assert.deepEqual(r, { code: 0, lines: ['review-due: 0'] });
  put(path.join(dir, 'PROCESS.md'), '# PROCESS\n\n足した規約\n');
  commitAll(dir, 'process');
  r = due({ root: dir });
  assert.equal(r.code, 1);
  assert.deepEqual(r.lines, ['-- 変わった: PROCESS.md',
    `-- review-due: docs/DESIGN_REVIEW_2026-11-20_v4.10.md の対象 ${seen} の後に設計文書が 1 件変わった — design-review を回す`,
    'review-due: 1']);
});

test('due: a file outside the list does not count', t => {
  const { dir, first } = repo(t);
  reviewed(dir, first);
  put(path.join(dir, 'README.md'), '# README\n\n直した\n');
  put(path.join(dir, 'docs', 'PROCESS.md'), '# 名前が同じでも一覧の外\n');
  commitAll(dir, 'readme');
  assert.deepEqual(due({ root: dir }), { code: 0, lines: ['review-due: 0'] });
});

test('due: uncommitted, untracked, deleted and renamed design documents count', t => {
  const { dir, first } = repo(t);
  reviewed(dir, first);
  put(path.join(dir, 'GLOSSARY.md'), '# GLOSSARY\n\n未 commit\n');
  put(path.join(dir, 'backbone', 'roles', 'business', 'x.md'), '# 未追跡\n');
  let r = due({ root: dir });
  assert.equal(r.code, 1);
  assert.deepEqual(r.lines.filter(l => l.startsWith('-- 変わった: ')), ['-- 変わった: GLOSSARY.md', '-- 変わった: backbone/roles/business/x.md']);
  const b = repo(t);
  reviewed(b.dir, b.first);
  git(b.dir, 'mv', 'backbone/roles/README.md', 'backbone/roles/LIST.md');
  git(b.dir, 'rm', '-q', 'GLOSSARY.md');
  r = due({ root: b.dir });
  assert.deepEqual(r.lines.filter(l => l.startsWith('-- 変わった: ')), ['-- 変わった: GLOSSARY.md', '-- 変わった: backbone/roles/LIST.md', '-- 変わった: backbone/roles/README.md']);
});

test('due: no report, no 対象 line or an unknown commit gives 1 with the reason', t => {
  const { dir, first } = repo(t);
  assert.deepEqual(due({ root: dir }), { code: 1, lines: ['-- review-due: docs/DESIGN_REVIEW_*.md が無い — design-review を回す', 'review-due: 1'] });
  put(path.join(dir, 'docs', 'DESIGN_REVIEW_2026-11-20_x.md'), '---\ntarget: PROCESS.md\n---\n');
  assert.deepEqual(due({ root: dir }), { code: 1, lines: ['-- review-due: docs/DESIGN_REVIEW_2026-11-20_x.md に「対象:」の行が無い — design-review を回して前書きに書く', 'review-due: 1'] });
  put(path.join(dir, 'docs', 'DESIGN_REVIEW_2026-11-20_x.md'), `---\n対象: ${first}..0123456789abcdef0123456789abcdef01234567\n---\n`);
  assert.deepEqual(due({ root: dir }), { code: 1, lines: ['-- review-due: docs/DESIGN_REVIEW_2026-11-20_x.md の対象 0123456789abcdef0123456789abcdef01234567 がこの repo に無い', 'review-due: 1'] });
});

test('due: the newest report decides', t => {
  const { dir, first } = repo(t);
  reviewed(dir, first, 'DESIGN_REVIEW_2026-11-01_old.md');            // 古い報告は HEAD を見ている
  put(path.join(dir, 'docs', 'DESIGN_REVIEW_2026-11-21_new.md'), '# 対象の行が無い新しい報告\n');
  const r = due({ root: dir });
  assert.equal(r.code, 1);
  assert.ok(r.lines[0].includes('docs/DESIGN_REVIEW_2026-11-21_new.md に「対象:」の行が無い'), r.lines.join('\n'));
});

test('cli prints the lines and exits with the value', t => {
  const { dir, first } = repo(t);
  reviewed(dir, first);
  let r = spawnSync(process.execPath, [SCRIPT, '--root', dir], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(r.stdout.trimEnd().split('\n').at(-1), 'review-due: 0');
  put(path.join(dir, 'backbone', 'prompts', 'role-review.md'), '# 包み\n');
  r = spawnSync(process.execPath, [SCRIPT, '--root', dir], { encoding: 'utf8' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.ok(r.stdout.includes('-- 変わった: backbone/prompts/role-review.md'), r.stdout);
  assert.equal(r.stdout.trimEnd().split('\n').at(-1), 'review-due: 1');
  r = spawnSync(process.execPath, [SCRIPT, '--nope'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.ok(r.stdout.includes('-- review-due: 引数が読めない'), r.stdout);
});

test('due: moving a listed document out of the list counts as a change of the old path', t => {
  const { dir, first } = repo(t);
  reviewed(dir, first);
  fs.mkdirSync(path.join(dir, 'docs', 'archive'), { recursive: true });
  git(dir, 'mv', 'PROCESS.md', 'docs/archive/PROCESS-old.md');
  commitAll(dir, 'move');
  const r = due({ root: dir });
  assert.equal(r.code, 1);
  assert.ok(r.lines.includes('-- 変わった: PROCESS.md'), r.lines.join('\n'));
});

// --- v4.10 最終の直し ---

test('due: a seen side that is not a commit id (HEAD, a branch) gives 1 with the reason', t => {
  const { dir, first } = repo(t);
  for (const to of ['HEAD', 'main']) {
    put(path.join(dir, 'docs', 'DESIGN_REVIEW_2026-11-20_x.md'), `---\n対象: ${first}..${to}\n---\n`);
    assert.deepEqual(due({ root: dir }), { code: 1, lines: [
      `-- review-due: docs/DESIGN_REVIEW_2026-11-20_x.md の見た commit ${to} が commit の id でない（7〜40 桁の 16 進で書く）`, 'review-due: 1'] });
  }
});

test('due: among reports of the same date, the one that saw the newest commit decides', t => {
  const { dir, first } = repo(t);
  const at = (date, m) => {
    const r = spawnSync('git', ['-C', dir, 'commit', '-q', '--allow-empty', '-m', m], { encoding: 'utf8', env: { ...process.env, GIT_COMMITTER_DATE: date } });
    assert.equal(r.status, 0, r.stderr);
    return git(dir, 'rev-parse', 'HEAD');
  };
  const a = at('2026-11-30T10:00:00Z', 'a');
  put(path.join(dir, 'PROCESS.md'), '# PROCESS\n\n直した\n');
  git(dir, 'add', '-A');
  const b = at('2026-12-01T10:00:00Z', 'b');
  put(path.join(dir, 'docs', 'DESIGN_REVIEW_2026-12-01_v4.11.md'), `対象: ${first}..${a}\n`);
  put(path.join(dir, 'docs', 'DESIGN_REVIEW_2026-12-01_v4.11-fix.md'), `対象: ${a}..${b}\n`);
  put(path.join(dir, 'docs', 'DESIGN_REVIEW_2026-12-01_v4.11-z.md'), '対象の行が無い\n');
  assert.equal(latestReport(path.join(dir, 'docs'), { root: dir }), path.join(dir, 'docs', 'DESIGN_REVIEW_2026-12-01_v4.11-fix.md'));
  assert.deepEqual(due({ root: dir }), { code: 0, lines: ['review-due: 0'] });
});

test('due: a change of the list alone counts (scripts/design-docs.txt is on its own list)', t => {
  const { dir, first } = repo(t);
  reviewed(dir, first);
  const list = path.join(dir, 'scripts', 'design-docs.txt');
  fs.writeFileSync(list, fs.readFileSync(list, 'utf8').replace(/^PROCESS\.md\n/m, ''));
  put(path.join(dir, 'PROCESS.md'), '# PROCESS\n\n一覧から外して書き換えた\n');
  const r = due({ root: dir });
  assert.equal(r.code, 1);
  assert.deepEqual(r.lines.filter(l => l.startsWith('-- 変わった: ')), ['-- 変わった: scripts/design-docs.txt']);
});
