// review-roles — 確認点で呼ぶ役の選び方とまとめ方（spec docs/superpowers/specs/2026-11-23-review-restructure-design.md §2.3・§2.4・§2.9 の 1・2）。
// review-package と plan は試験の中で組み立てる（形は SDD の scripts/review-package と同じ: ## Commits・## Files changed・## Diff）。
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { GSTACK_ROLES, BUSINESS, LIMITS, parsePackage, parsePlan, select, parseFindings, merge, bucket, main } from '../review-roles.mjs';

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'review-roles.mjs');
// files: [{ path, add, del }]。stat の行はわざと縮めた形（長いパスの .../）にして、パスを diff から読むことを確かめる
function pkg(files) {
  const diff = files.flatMap(f => [`diff --git a/${f.path} b/${f.path}`, 'index 1111111..2222222 100644', `--- a/${f.path}`, `+++ b/${f.path}`,
    `@@ -1,${f.del ?? 0} +1,${f.add ?? 0} @@`, ...Array.from({ length: f.del ?? 0 }, (_, i) => `-old ${i}`),
    ...Array.from({ length: f.add ?? 0 }, (_, i) => `+new ${i}`)]);
  return ['# Review package: aaaaaaa..bbbbbbb', '', '## Commits', 'bbbbbbb 試験', '', '## Files changed',
    ...files.map(f => ` .../${path.basename(f.path)} | ${(f.add ?? 0) + (f.del ?? 0)} +-`), '', '## Diff', ...diff, ''].join('\n');
}
function plan({ business, roles = {} } = {}) {
  const head = ['# 試験の plan', '', '**Goal:** 試す', ''];
  if (business !== undefined) head.push(`**業務の観点:** ${business}`, '');
  const tasks = Object.entries(roles).flatMap(([n, r]) => [`### Task ${n}: 試す`, '', '**Level:** L0 **Eval:** M', '**Shared:** なし',
    '**Oracle:** なし', ...(r === null ? [] : [`**Roles:** ${r}`]), '']);
  return [...head, '---', '', ...tasks].join('\n');
}
const NONE = plan({ business: 'なし', roles: { 1: 'なし' } });
const names = r => r.map(x => x.role);
const final = (files, p = NONE, merged) => select({ point: 'final', pkg: pkg(files), plan: p, merged });

test('the role names and limits are the ones spec §2.3 fixes', () => {
  assert.deepEqual(GSTACK_ROLES, ['api-contract', 'data-migration', 'maintainability', 'performance', 'red-team', 'security',
    'state-machines', 'targeted', 'testing']);
  assert.deepEqual(BUSINESS, { '経理・監査': 'accounting-audit', 'データの品質': 'data-quality', '現場': 'field-ops' });
  assert.deepEqual(LIMITS, { none: 50, security: 100, redTeam: 200 });
});

test('parsePackage counts + and - lines per file from the diff, not from the abbreviated stat', () => {
  const r = parsePackage(pkg([{ path: 'scripts/very/long/folder/name/that/git/abbreviates/a.mjs', add: 7, del: 3 }, { path: 'docs/b.md', add: 2 }]));
  assert.deepEqual(r.files, [{ path: 'scripts/very/long/folder/name/that/git/abbreviates/a.mjs', lines: 10 }, { path: 'docs/b.md', lines: 2 }]);
  assert.equal(r.total, 12);
});

test('parsePackage reads renames, deleted files, quoted paths, an empty diff, CRLF and a BOM', () => {
  const text = ['## Diff',
    'diff --git a/old/name.mjs b/new/name.mjs', 'similarity index 100%', 'rename from old/name.mjs', 'rename to new/name.mjs',
    'diff --git a/src/x.mjs b/src/y.mjs', 'similarity index 80%', 'rename from src/x.mjs', 'rename to src/y.mjs', 'index 1..2 100644',
    '--- a/src/x.mjs', '+++ b/src/y.mjs', '@@ -1,2 +1,2 @@', ' same', '-a', '+b',
    'diff --git a/gone.sql b/gone.sql', 'deleted file mode 100644', 'index 3..0', '--- a/gone.sql', '+++ /dev/null', '@@ -1,2 +0,0 @@', '-x', '-y',
    'diff --git "a/\\346\\227\\245\\346\\234\\254.md" "b/\\346\\227\\245\\346\\234\\254.md"', 'new file mode 100644', 'index 0..4',
    '--- /dev/null', '+++ "b/\\346\\227\\245\\346\\234\\254.md"', '@@ -0,0 +1 @@', '+--- 見出しに見える行', ''].join('\n');
  const want = { files: [{ path: 'new/name.mjs', lines: 0 }, { path: 'src/y.mjs', lines: 2 }, { path: 'gone.sql', lines: 2 }, { path: '日本.md', lines: 1 }], total: 5 };
  assert.deepEqual(parsePackage(text), want);
  assert.deepEqual(parsePackage('﻿' + text.replace(/\n/g, '\r\n')), want);
  assert.deepEqual(parsePackage('# Review package\n\n## Diff\n'), { files: [], total: 0 });
});

test('parsePlan reads 業務の観点 and the Roles of each task', () => {
  const p = parsePlan(plan({ business: '経理・監査、現場、販売', roles: { 1: 'security、data-migration', 2: 'なし', 3: null } }));
  assert.deepEqual(p.business, ['accounting-audit', 'field-ops']);
  assert.deepEqual(p.unknown, ['販売']);
  assert.deepEqual(p.roles, { 1: ['security', 'data-migration'], 2: [], 3: [] });
  assert.deepEqual(parsePlan('# p\n\n**業務の観点：** データの品質（取り込み）\n').business, ['data-quality']);
  assert.deepEqual(parsePlan(plan({ business: 'なし' })).business, []);
  assert.equal(parsePlan(plan({})).business, null);
});

test('final: under 50 lines calls no role; 50 lines call testing and maintainability', () => {
  assert.deepEqual(final([{ path: 'docs/a.md', add: 49 }]), []);
  const r = final([{ path: 'docs/a.md', add: 50 }]);
  assert.deepEqual(names(r), ['testing', 'maintainability']);
  assert.equal(r[0].reason, '差分 50 行以上（50 行）');
});

test('final: an auth path calls security and targeted, whatever its case', () => {
  const r = final([{ path: 'src/Auth/Login.mjs', add: 60 }]);
  assert.deepEqual(names(r), ['testing', 'maintainability', 'security', 'performance', 'targeted']);
  assert.match(r[2].reason, /認証・権限・秘密のパス（src\/Auth\/Login\.mjs）/);
  assert.equal(r[4].reason, 'security を呼ぶ');
});

test('final: more than 100 code lines call security; 100 lines or 101 document lines do not', () => {
  assert.ok(names(final([{ path: 'src/a.mjs', add: 101 }])).includes('security'));
  assert.ok(!names(final([{ path: 'src/a.mjs', add: 100 }])).includes('security'));
  assert.deepEqual(names(final([{ path: 'docs/a.md', add: 101 }])), ['testing', 'maintainability']);
});

test('final: schema, API and test paths call data-migration, api-contract and targeted', () => {
  assert.ok(names(final([{ path: 'db/migrations/001.sql', add: 60 }])).includes('data-migration'));
  assert.ok(names(final([{ path: 'src/api/users.mjs', add: 60 }])).includes('api-contract'));
  for (const p of ['scripts/test/x.test.mjs', '.github/workflows/ci.yml', 'scripts/verify.sh']) {
    const r = final([{ path: p, add: 60 }]);
    assert.match(r.find(x => x.role === 'targeted').reason, new RegExp(`試験・verify・CI のファイル（${p.replace(/\./g, '\\.')}）`), p);
  }
});

test('final: the Roles of any task add security and data-migration', () => {
  const r = final([{ path: 'docs/a.md', add: 60 }], plan({ business: 'なし', roles: { 2: 'security', 3: 'data-migration' } }));
  assert.deepEqual(names(r), ['testing', 'maintainability', 'security', 'data-migration', 'targeted']);
});

test('final: red-team over 200 lines, or after a CRITICAL from another role', () => {
  assert.ok(names(final([{ path: 'docs/a.md', add: 201 }])).includes('red-team'));
  assert.ok(!names(final([{ path: 'docs/a.md', add: 200 }])).includes('red-team'));
  const crit = roles => ({ findings: [{ severity: 'CRITICAL', confidence: 8, summary: 's', roles }] });
  assert.equal(final([{ path: 'docs/a.md', add: 60 }], NONE, crit(['testing'])).at(-1).reason, 'ほかの役の CRITICAL 1 件');
  assert.ok(!names(final([{ path: 'docs/a.md', add: 60 }], NONE, crit(['red-team']))).includes('red-team'));
  assert.ok(!names(final([{ path: 'docs/a.md', add: 49 }], NONE, crit(['testing']))).includes('red-team'));
});

test('final: business roles come only from 業務の観点; 現場 adds state-machines, 経理・監査 adds targeted', () => {
  const doc = [{ path: 'docs/a.md', add: 60 }];
  assert.deepEqual(names(final(doc, plan({ business: '経理・監査、データの品質' }))),
    ['testing', 'maintainability', 'targeted', 'accounting-audit', 'data-quality']);
  assert.deepEqual(names(final(doc, plan({ business: '現場' }))), ['testing', 'maintainability', 'field-ops', 'state-machines']);
  for (const b of ['なし', undefined, '販売']) assert.deepEqual(names(final(doc, plan({ business: b }))), ['testing', 'maintainability'], String(b));
});

test('final: every role in the order of the table', () => {
  const files = [{ path: 'src/auth/session.mjs', add: 50 }, { path: 'db/schema.sql', add: 50 }, { path: 'src/api/x.mjs', add: 50 },
    { path: 'scripts/test/x.test.mjs', add: 51 }];
  assert.deepEqual(names(final(files, plan({ business: '経理・監査、データの品質、現場', roles: { 1: 'security・data-migration' } }))),
    ['testing', 'maintainability', 'security', 'performance', 'data-migration', 'api-contract', 'targeted',
      'accounting-audit', 'data-quality', 'field-ops', 'state-machines', 'red-team']);
});

test('task: only security and data-migration, from the task Roles or the paths, without a line threshold', () => {
  const p = plan({ business: '経理・監査', roles: { 1: 'なし', 2: 'data-migration', 3: 'なし' } });
  const task = (n, files) => select({ point: 'task', task: n, pkg: pkg(files), plan: p });
  assert.deepEqual(task(1, [{ path: 'src/auth.mjs', add: 10 }]), [{ role: 'security', reason: '認証・権限・秘密のパス（src/auth.mjs）' }]);
  assert.deepEqual(task(2, [{ path: 'docs/a.md', add: 3 }]), [{ role: 'data-migration', reason: 'task 2 の **Roles:** に data-migration' }]);
  assert.deepEqual(task(3, [{ path: 'src/a.mjs', add: 300 }, { path: 'scripts/test/a.test.mjs', add: 30 }]), []);
  assert.deepEqual(task(9, [{ path: 'src/a.mjs', add: 3 }]), []);   // plan に無い task
});

test('parseFindings reads JSON lines and NO FINDINGS, skips fences and blank lines, drops the rest', () => {
  const f = '{"severity":"critical","confidence":8,"path":"a.mjs","line":3,"category":"x","summary":"s"}';
  const r = parseFindings(`﻿\`\`\`json\r\n${f}\r\n\r\n前置きの文\r\n{"severity":"INFORMATIONAL"}\r\n[1]\r\n\`\`\`\r\n`, 'testing');
  assert.equal(r.findings.length, 1);
  assert.equal(r.findings[0].severity, 'CRITICAL');
  assert.equal(r.findings[0].specialist, 'testing');
  assert.equal(r.dropped, 3);
  assert.equal(r.none, false);
  assert.deepEqual(parseFindings('NO FINDINGS\n', 'security'), { findings: [], dropped: 0, none: true });
  assert.deepEqual(parseFindings('', 'security'), { findings: [], dropped: 0, none: false });
});

test('merge folds one fingerprint, adds one when two roles agree and stops at 10', () => {
  const line = (sp, c, extra = {}) => JSON.stringify({ severity: 'INFORMATIONAL', confidence: c, path: 'a.mjs', line: 3, category: 'x', summary: `by ${sp}`, fingerprint: 'fp1', specialist: sp, ...extra });
  const r = merge([{ role: 'testing', text: line('testing', 6) }, { role: 'security', text: line('security', 7, { severity: 'CRITICAL' }) }]);
  assert.equal(r.findings.length, 1);
  assert.deepEqual({ c: r.findings[0].confidence, s: r.findings[0].severity, roles: r.findings[0].roles }, { c: 8, s: 'CRITICAL', roles: ['testing', 'security'] });
  assert.equal(merge([{ role: 'a', text: line('a', 10) }, { role: 'b', text: line('b', 10) }]).findings[0].confidence, 10);
  assert.equal(merge([{ role: 'a', text: `${line('a', 6)}\n${line('a', 5)}` }]).findings[0].confidence, 6);   // 同じ役の重なりは +1 しない
});

test('merge keys by path:line:category without a fingerprint, puts CRITICAL first and counts every called role', () => {
  const f = (sev, c, line, sp) => JSON.stringify({ severity: sev, confidence: c, path: 'b.mjs', line, category: 'y', summary: 's', specialist: sp });
  const r = merge([{ role: 'testing', text: `${f('INFORMATIONAL', 9, 1, 'testing')}\n${f('CRITICAL', 5, 2, 'testing')}` },
    { role: 'performance', text: f('INFORMATIONAL', 4, 1, 'performance') }, { role: 'api-contract', text: 'NO FINDINGS' }, { role: 'red-team', text: 'これは JSON でない' }]);
  assert.deepEqual(r.findings.map(x => [x.severity, x.confidence, x.line]), [['CRITICAL', 5, 2], ['INFORMATIONAL', 10, 1]]);
  assert.deepEqual(r.counts, { testing: { findings: 2, critical: 1 }, performance: { findings: 1, critical: 0 },
    'api-contract': { findings: 0, critical: 0 }, 'red-team': { findings: 0, critical: 0 } });
  assert.equal(r.dropped, 1);
});

test('bucket splits the confidence at 7 and 5', () => {
  assert.deepEqual([10, 7, 6, 5, 4, 1].map(bucket), ['use', 'use', 'verify', 'verify', 'record', 'record']);
});

test('the CLI selects, merges, writes --out, and exits 2 on bad arguments and 1 on unreadable files', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'review-roles-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const put = (n, s) => { fs.writeFileSync(path.join(dir, n), s); return n; };
  put('pkg.diff', pkg([{ path: 'src/auth.mjs', add: 60 }]));
  put('plan.md', plan({ business: 'なし', roles: { 1: 'なし' } }));
  put('testing.txt', '{"severity":"CRITICAL","confidence":8,"path":"src/auth.mjs","line":1,"category":"c","summary":"穴 | 1"}\n');
  put('security.txt', 'NO FINDINGS\n');
  const run = args => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: dir, encoding: 'utf8' });
  let r = run(['select', 'final', '--package', 'pkg.diff', '--plan', 'plan.md']);
  assert.equal(r.status, 0);
  assert.deepEqual(r.stdout.trim().split(/\r?\n/).at(-1), 'review-roles: 5');
  r = run(['select', 'task', '1', '--package', 'pkg.diff', '--plan', 'plan.md']);
  assert.deepEqual(r.stdout.trim().split(/\r?\n/), ['security — 認証・権限・秘密のパス（src/auth.mjs）', 'review-roles: 1']);
  r = run(['merge', '--out', 'merged.json', 'testing.txt', 'security.txt']);
  assert.equal(r.status, 0);
  const out = r.stdout.trim().split(/\r?\n/);
  assert.ok(out.includes('| CRITICAL | 8 | そのまま | src/auth.mjs:1 | testing | 穴 \\| 1 |'), r.stdout);
  assert.ok(out.includes('security: 所見 0（重大 0）'));
  assert.equal(out.at(-1), 'review-roles: 所見 1（重大 1）・捨てた行 0');
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'merged.json'), 'utf8')).counts.testing.critical, 1);
  r = run(['select', 'final', '--package', 'pkg.diff', '--plan', 'plan.md', '--merged', 'merged.json']);
  assert.match(r.stdout, /red-team — ほかの役の CRITICAL 1 件/);
  for (const bad of [[], ['select', 'final'], ['select', 'middle', '--package', 'pkg.diff', '--plan', 'plan.md'], ['merge'], ['select', 'task', 'x', '--package', 'pkg.diff', '--plan', 'plan.md']]) {
    const b = run(bad);
    assert.equal(b.status, 2, bad.join(' '));
    assert.match(b.stdout, /使い方: node review-roles\.mjs/);
  }
  assert.equal(run(['select', 'final', '--package', 'nope.diff', '--plan', 'plan.md']).status, 1);
  assert.deepEqual(main(['merge', 'nope.txt'], { cwd: dir }).code, 1);
});

test('merge never folds findings that have neither a fingerprint nor a line', () => {
  const f = s => JSON.stringify({ severity: 'INFORMATIONAL', confidence: 6, path: 'a.mjs', category: 'x', summary: s, specialist: 'testing' });
  const r = merge([{ role: 'testing', text: `${f('one')}\n${f('two')}` }]);
  assert.equal(r.findings.length, 2);
  assert.deepEqual(r.counts, { testing: { findings: 2, critical: 0 } });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'review-roles-'));
  try {
    fs.writeFileSync(path.join(dir, 'testing.txt'), `${f('one')}\n${f('two')}\n`);
    const out = main(['merge', 'testing.txt'], { cwd: dir });
    assert.equal(out.lines.at(-1), 'review-roles: 所見 2（重大 0）・捨てた行 0');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('merge shows the CRITICAL member as the representative of a mixed-severity group', () => {
  const l = (sev, c, s, sp) => JSON.stringify({ severity: sev, confidence: c, path: 'a.mjs', line: 1, category: 'x', summary: s, fix: `fix ${s}`, fingerprint: 'fp', specialist: sp });
  const r = merge([{ role: 'testing', text: l('INFORMATIONAL', 9, 'info', 'testing') }, { role: 'security', text: l('CRITICAL', 6, 'crit', 'security') }]);
  assert.equal(r.findings.length, 1);
  assert.deepEqual({ s: r.findings[0].severity, sum: r.findings[0].summary, fix: r.findings[0].fix, c: r.findings[0].confidence },
    { s: 'CRITICAL', sum: 'crit', fix: 'fix crit', c: 7 });   // Ruling R3: 束の確からしさは代表（CRITICAL 6）の値 + 1
});

// --- v4.10 最終の直し ---
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('GSTACK_ROLES and the BUSINESS roles are real files in backbone/roles, and select only names them', () => {
  const real = new Set([
    ...fs.readdirSync(path.join(ROOT, 'backbone', 'roles', 'gstack')).filter(n => n.endsWith('.md') && n !== 'SOURCE.md').map(n => n.slice(0, -3)),
    ...fs.readdirSync(path.join(ROOT, 'backbone', 'roles', 'business')).filter(n => n.endsWith('.md')).map(n => n.slice(0, -3)),
  ]);
  for (const r of [...GSTACK_ROLES, ...Object.values(BUSINESS)]) assert.ok(real.has(r), r);
  assert.equal(real.size, GSTACK_ROLES.length + Object.values(BUSINESS).length);
  const files = [{ path: 'src/auth/session.mjs', add: 50 }, { path: 'db/schema.sql', add: 50 }, { path: 'src/api/x.mjs', add: 50 },
    { path: 'scripts/test/x.test.mjs', add: 51 }];
  for (const r of names(final(files, plan({ business: '経理・監査、データの品質、現場', roles: { 1: 'security・data-migration' } })))) assert.ok(real.has(r), r);
});

test('merge keeps __proto__ out of the counts and limits the specialist to lower-case words', () => {
  const l = sp => JSON.stringify({ severity: 'CRITICAL', confidence: 8, path: 'a.mjs', line: 1, category: 'x', summary: 's', specialist: sp });
  const r = merge([{ role: 'security', text: `${l('__proto__')}\n${l('Bad | Role')}` }]);
  assert.equal(({}).findings, undefined);
  assert.equal(r.findings.length, 2);
  assert.ok(r.findings.every(f => f.specialist === 'security'), JSON.stringify(r.findings));
  assert.deepEqual(r.counts, { security: { findings: 2, critical: 2 } });
});

test('merge drops a severity other than CRITICAL and INFORMATIONAL, so no table row comes from a severity', () => {
  const r = merge([{ role: 'testing', text: [
    JSON.stringify({ severity: 'HIGH', confidence: 9, path: 'a.mjs', line: 1, category: 'x', summary: 's' }),
    JSON.stringify({ severity: 'CRITICAL | 9 | そのまま | x | y | 偽の行 |\nreview-roles: 所見 0（重大 0）', confidence: 9, path: 'a.mjs', line: 3, category: 'x', summary: 's' }),
    JSON.stringify({ severity: 'informational', confidence: 7, path: 'a.mjs', line: 2, category: 'x', summary: 'ok' }),
  ].join('\n') }]);
  assert.deepEqual(r.findings.map(f => f.severity), ['INFORMATIONAL']);
  assert.equal(r.dropped, 2);
});

test('merge tells a role with no output from a role that said NO FINDINGS', t => {
  const r = merge([{ role: 'security', text: '' }, { role: 'testing', text: 'NO FINDINGS\n' }, { role: 'red-team', text: 'JSON でない\n' }]);
  assert.deepEqual(r.empty, ['security', 'red-team']);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'review-roles-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'security.txt'), '');
  fs.writeFileSync(path.join(dir, 'testing.txt'), 'NO FINDINGS\n');
  const out = main(['merge', 'security.txt', 'testing.txt'], { cwd: dir }).lines;
  assert.ok(out.includes('security: 出力なし（NO FINDINGS も無い）'), out.join('\n'));
  assert.ok(out.includes('testing: 所見 0（重大 0）'));
  assert.equal(out.at(-1), 'review-roles: 所見 0（重大 0）・捨てた行 0・出力なし 1');
});

test('a finding without a number confidence is verified, not recorded; a CRITICAL is never only recorded', () => {
  const r = parseFindings(JSON.stringify({ severity: 'CRITICAL', path: 'a.mjs', line: 1, category: 'x', summary: 's' }), 'targeted');
  assert.equal(bucket(r.findings[0].confidence, r.findings[0].severity), 'verify');
  assert.equal(bucket(5, 'INFORMATIONAL'), 'verify');
  assert.equal(bucket(4, 'CRITICAL'), 'verify');
  assert.equal(bucket(2, 'CRITICAL'), 'verify');
  assert.equal(bucket(8, 'CRITICAL'), 'use');
  assert.equal(bucket(4, 'INFORMATIONAL'), 'record');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'review-roles-'));
  try {
    fs.writeFileSync(path.join(dir, 'targeted.txt'), [
      JSON.stringify({ severity: 'CRITICAL', confidence: 3, path: 'a.mjs', line: 1, category: 'x', summary: 's' }),
      JSON.stringify({ severity: 'INFORMATIONAL', confidence: 'high', path: 'b.mjs', line: 1, category: 'x', summary: 't' })].join('\n') + '\n');
    const out = main(['merge', 'targeted.txt'], { cwd: dir }).lines;
    assert.ok(out.includes('| CRITICAL | 3 | 確かめる | a.mjs:1 | targeted | s |'), out.join('\n'));
    assert.ok(out.includes('| INFORMATIONAL | 5 | 確かめる | b.mjs:1 | targeted | t |'), out.join('\n'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the auth paths include hooks, settings and sandbox; the schema paths skip documents and images', () => {
  for (const p of ['.claude/hooks/guard.mjs', 'hooks/pre.sh', '.codex/hooks.json', '.claude/settings.local.json', 'scripts/eval-gate/sandbox.mjs']) {
    assert.deepEqual(names(select({ point: 'task', task: 1, pkg: pkg([{ path: p, add: 3 }]), plan: NONE })), ['security'], p);
  }
  for (const p of ['backbone/roles/gstack/data-migration.md', 'docs/schema.txt', 'docs/schema.png']) {
    assert.deepEqual(select({ point: 'task', task: 1, pkg: pkg([{ path: p, add: 3 }]), plan: NONE }), [], p);
  }
  assert.deepEqual(names(select({ point: 'task', task: 1, pkg: pkg([{ path: 'db/001.sql', add: 3 }]), plan: NONE })), ['data-migration']);
});

test('task 1b: parsePlan keeps its own section and the CLI selects it', t => {
  const p = ['# p', '', '### Task 1: a', '', '**Roles:** なし', '', '### Task 1b: b', '', '**Roles:** security', ''].join('\n');
  assert.deepEqual(parsePlan(p).roles, { 1: [], '1b': ['security'] });
  assert.deepEqual(names(select({ point: 'task', task: '1b', pkg: pkg([{ path: 'docs/a.md', add: 3 }]), plan: p })), ['security']);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'review-roles-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'pkg.diff'), pkg([{ path: 'docs/a.md', add: 3 }]));
  fs.writeFileSync(path.join(dir, 'plan.md'), p);
  const r = main(['select', 'task', '1b', '--package', 'pkg.diff', '--plan', 'plan.md'], { cwd: dir });
  assert.deepEqual(r, { code: 0, lines: ['security — task 1b の **Roles:** に security', 'review-roles: 1'] });
});

test('Roles words lose backquotes, brackets and case; unknown words are named and exit 1', t => {
  const p = ['# p', '', '**業務の観点:** 経理と監査', '', '### Task 1: a', '', '**Roles:** `Security`（hook の許可）、Data-Migration、secruity', ''].join('\n');
  const pl = parsePlan(p);
  assert.deepEqual(pl.roles, { 1: ['security', 'data-migration', 'secruity'] });
  assert.deepEqual(names(select({ point: 'task', task: 1, pkg: pkg([{ path: 'docs/a.md', add: 3 }]), plan: p })), ['security', 'data-migration']);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'review-roles-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'pkg.diff'), pkg([{ path: 'docs/a.md', add: 60 }]));
  fs.writeFileSync(path.join(dir, 'plan.md'), p);
  let r = main(['select', 'final', '--package', 'pkg.diff', '--plan', 'plan.md'], { cwd: dir });
  assert.equal(r.code, 1);
  assert.ok(r.lines.includes('-- review-roles: 読めない語 経理と監査（**業務の観点:**）'), r.lines.join('\n'));
  assert.ok(r.lines.includes('-- review-roles: 読めない語 secruity（task 1 の **Roles:**）'), r.lines.join('\n'));
  assert.match(r.lines.at(-1), /^review-roles: \d+$/);
  r = main(['select', 'task', '1', '--package', 'pkg.diff', '--plan', 'plan.md'], { cwd: dir });
  assert.equal(r.code, 1);
  assert.deepEqual(r.lines, ['security — task 1 の **Roles:** に security', 'data-migration — task 1 の **Roles:** に data-migration',
    '-- review-roles: 読めない語 secruity（task 1 の **Roles:**）', 'review-roles: 2']);
});

test('merge folds only findings from different roles and takes the representative confidence', () => {
  const l = (sev, c, s, sp) => JSON.stringify({ severity: sev, confidence: c, path: 'a.mjs', line: 1, category: 'x', summary: s, specialist: sp });
  let r = merge([{ role: 'testing', text: `${l('CRITICAL', 8, 'one', 'testing')}\n${l('INFORMATIONAL', 9, 'two', 'testing')}` }]);
  assert.deepEqual(r.findings.map(f => [f.severity, f.confidence, f.summary]), [['CRITICAL', 8, 'one'], ['INFORMATIONAL', 9, 'two']]);
  r = merge([{ role: 'testing', text: `${l('CRITICAL', 6, 'one', 'testing')}\n${l('INFORMATIONAL', 9, 'two', 'testing')}` },
    { role: 'security', text: l('INFORMATIONAL', 5, 'three', 'security') }]);
  assert.deepEqual(r.findings.map(f => [f.severity, f.confidence, f.summary, f.roles]),
    [['CRITICAL', 7, 'one', ['testing', 'security']], ['INFORMATIONAL', 9, 'two', ['testing']]]);
});

test('merge keeps the state-machines matrix records apart from the findings and the dropped lines', t => {
  const m = JSON.stringify({ specialist: 'state-machines', matrix: { machine: 'm (a.mjs)', kinds: ['k'], actions: ['accept'], cells: [] } });
  const f = JSON.stringify({ severity: 'CRITICAL', confidence: 8, path: 'a.mjs', line: 1, category: 'state-matrix', summary: 's', specialist: 'state-machines' });
  const r = merge([{ role: 'state-machines', text: `${m}\n${f}\n` }]);
  assert.equal(r.dropped, 0);
  assert.equal(r.findings.length, 1);
  assert.deepEqual(r.matrix.map(x => x.matrix.machine), ['m (a.mjs)']);
  assert.deepEqual(r.empty, []);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'review-roles-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'state-machines.txt'), `${m}\n${f}\n`);
  const out = main(['merge', '--out', 'merged.json', 'state-machines.txt'], { cwd: dir }).lines;
  assert.ok(out.includes('state-machines: matrix 1 件'), out.join('\n'));
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'merged.json'), 'utf8')).matrix.length, 1);
});

test('phase 3 (design-review R-04): under 50 lines, the task Roles and the auth and schema paths still call security and data-migration (no task check in executing-plans)', () => {
  // 認証のパスに触れた 30 行 → security だけ（targeted・testing などの行数の役は呼ばない）
  const auth = final([{ path: 'src/auth/login.mjs', add: 30 }]);
  assert.deepEqual(names(auth), ['security']);
  assert.match(auth[0].reason, /認証・権限・秘密のパス（src\/auth\/login\.mjs）/);
  // スキーマのパスに触れた 30 行 → data-migration だけ
  assert.deepEqual(names(final([{ path: 'db/migrations/001.sql', add: 30 }])), ['data-migration']);
  // task の Roles に書いた 2 つ（パスには触れない 10 行）→ 両方
  const roles = final([{ path: 'docs/a.md', add: 10 }], plan({ business: 'なし', roles: { 1: 'security', 2: 'data-migration' } }));
  assert.deepEqual(names(roles), ['security', 'data-migration']);
  assert.equal(roles[0].reason, 'task の **Roles:** に security');
  // どれにも当たらない 49 行は今までどおり 0
  assert.deepEqual(final([{ path: 'src/a.mjs', add: 49 }]), []);
});

test('phase 3 (red-team): a finding line that is not JSON is not lost silently — merge keeps its role and text, and the CLI lists it to check', t => {
  // fix に正規表現を書いて JSON で許されないエスケープ（\.）になった CRITICAL（2026-11-26 の最後の確認で起きた形）
  const bad = '{"severity":"CRITICAL","confidence":8,"path":"src/auth.mjs","line":1,"category":"c","summary":"穴","fix":"(^|\\/)\\.codex\\/"}';
  const good = '{"severity":"INFORMATIONAL","confidence":7,"path":"a.md","line":2,"category":"c","summary":"小さい"}';
  const r = merge([{ role: 'security', text: `${good}\n${bad}\n` }]);
  assert.equal(r.dropped, 1);
  assert.equal(r.droppedLines.length, 1);
  assert.equal(r.droppedLines[0].role, 'security');
  assert.ok(r.droppedLines[0].text.startsWith('{"severity":"CRITICAL"'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'review-roles-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'security.txt'), `${good}\n${bad}\n`);
  const out = spawnSync(process.execPath, [SCRIPT, 'merge', 'security.txt'], { cwd: dir, encoding: 'utf8' }).stdout;
  assert.match(out, /^-- 捨てた行（確かめる）: security: \{"severity":"CRITICAL"/m);
  assert.match(out, /捨てた行 1/);
});

test('phase 3 (red-team): the auth paths include the agent and plugin definitions that set what a child may run', () => {
  for (const p of ['.claude/agents/vault-search.md', '.codex/agents/vault-search.toml', '.opencode/agent/sdd-top.md', '.opencode/plugin/subagent-turn-cap.js', '.opencode/plugins/x.js']) {
    assert.deepEqual(names(select({ point: 'task', task: 1, pkg: pkg([{ path: p, add: 3 }]), plan: NONE })), ['security'], p);
    assert.deepEqual(names(final([{ path: p, add: 10 }])), ['security'], p);
  }
  // 似た名前の別のフォルダは当てない
  assert.deepEqual(select({ point: 'task', task: 1, pkg: pkg([{ path: 'docs/agents-guide.md', add: 3 }]), plan: NONE }), []);
});

test('phase 3 (testing): under 50 lines, business roles, an API path and another role\'s CRITICAL add nothing but security', () => {
  const crit = { findings: [{ severity: 'CRITICAL', confidence: 8, summary: 's', roles: ['security'] }] };
  const r = final([{ path: 'src/auth/login.mjs', add: 30 }, { path: 'src/api/x.mjs', add: 5 }], plan({ business: '経理・監査、現場', roles: { 1: 'security' } }), crit);
  assert.deepEqual(names(r), ['security']);
});
