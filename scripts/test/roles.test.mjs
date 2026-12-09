// backbone/roles/ — gstack から写した 9 本と LICENSE が上流のタグのバイトのままか（SOURCE.md の表と上流の値）、
// 業務の役 3 本と README の形（spec docs/superpowers/specs/2026-11-23-review-restructure-design.md §2.5）。
// 上流の値は plan の Task 1 の表（2026-11-23 に raw から取った値）。試験はネットワークに出ない。
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const gstack = path.join(root, 'backbone', 'roles', 'gstack');
const business = path.join(root, 'backbone', 'roles', 'business');
const read = f => fs.readFileSync(f, 'utf8');
const sha256 = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

// 上流 garrytan/gstack v1.102.2.0（dd611038）の review/specialists/ と LICENSE
const UPSTREAM = {
  'api-contract.md': '263d23ac119dd601d315c191dbdbd503d47c00264c9c0ca81959559ca11d4e95',
  'data-migration.md': 'b6fd9eb229002ea598f8fe9ff53b1cd8821e3bd37a7aa7b07b5526556c71ebca',
  'maintainability.md': 'f8015d549e70297f782f0aabf6fe3a9fe31ec5ed61c311ab854e4a858282ed9b',
  'performance.md': '545c294ae53638b4c8524e8cde08246a4ce3b5c287ec7c44e27f5556a3b0e8cc',
  'red-team.md': '9ea05149f5b13d6a19ecec26285142d09d259cf80a515af828abdd1f43320427',
  'security.md': '17bfe813eb3de22835af048ec359770720f1d7f371a26460169f7e32b1bcac9f',
  'state-machines.md': '597215e4438d85d9cc71b48097c61eef7cba4f4b09dc14c92b4b94893b3d3ea2',
  'targeted.md': '7f92a0d0a8319c3c0e076fb3b1a4689c45120b2be2c14dfc7d4cb03aafa9d6a5',
  'testing.md': 'd6cc2bef7be562387d0c0a22fefe646dff9c295f1d34d8453a6cb496584150e4',
};
const LICENSE_SHA = 'e56fbb5b3d95756f3fa1cfefa24732ec79f18ece1ad08a4e79e00df57e8b198c';
// SOURCE.md の表の行（check-backbone と plugin-updates が同じ形で読む）
const ROW = /^\| ([a-z0-9-]+\.md) \| ([0-9a-f]{64}) \|$/gm;

const CATEGORIES = {
  'accounting-audit': ['unit-rounding', 'tax', 'period', 'sign-reversal', 'reconciliation', 'audit-trail', 'segregation'],
  'data-quality': ['missing-zero-empty', 'duplicate', 'code-name-drift', 'type-shape', 'count-reconciliation', 'master-change', 'encoding'],
  'field-ops': ['users-scenes', 'exception-flow', 'operator-error', 'recovery', 'field-language', 'monthly-toil'],
};

test('the 9 gstack roles and LICENSE are the upstream bytes of v1.102.2.0', () => {
  for (const [name, want] of Object.entries(UPSTREAM)) assert.equal(sha256(path.join(gstack, name)), want, name);
  assert.equal(sha256(path.join(gstack, 'LICENSE')), LICENSE_SHA, 'LICENSE');
  const license = read(path.join(gstack, 'LICENSE'));
  assert(license.includes('MIT License'));
  assert(license.includes('Garry Tan'));
});

test('SOURCE.md lists every copied role with its sha256, the tag and the commit', () => {
  const text = read(path.join(gstack, 'SOURCE.md'));
  const rows = Object.fromEntries([...text.matchAll(ROW)].map(m => [m[1], m[2]]));
  assert.deepEqual(rows, UPSTREAM);
  const onDisk = fs.readdirSync(gstack).filter(n => n.endsWith('.md') && n !== 'SOURCE.md').sort();
  assert.deepEqual(onDisk, Object.keys(rows).sort(), 'roles/gstack/ の .md と表が同じ集合');
  for (const n of onDisk) assert.equal(sha256(path.join(gstack, n)), rows[n], n);
  assert.match(text, /^- 上流: https:\/\/github\.com\/garrytan\/gstack$/m);
  assert.match(text, /^- タグ: v1\.102\.2\.0$/m);
  assert.match(text, /^- commit: dd611038ca41f81fab9fa129b670852c17954b44$/m);
  assert(text.includes(`- LICENSE の sha256: ${LICENSE_SHA}`));
  for (const w of ['gstack-state-matrix', 'gstack-review-plan', '/test-audit', 'test-value-bar.md']) assert(text.includes(w), w);
});

test('the business roles have the gstack role shape and their categories', () => {
  assert.deepEqual(fs.readdirSync(business).sort(), Object.keys(CATEGORIES).map(n => `${n}.md`).sort());
  for (const [name, cats] of Object.entries(CATEGORIES)) {
    const text = read(path.join(business, `${name}.md`));
    assert.match(text, new RegExp(`^# .+（${name}）\\n`), `${name}: 1 行目`);
    assert.match(text, /^Scope: /m, name);
    assert.match(text, /^Output: /m, name);
    assert(text.includes(`"specialist":"${name}"`), name);
    assert(text.includes('If no findings: output `NO FINDINGS` and nothing else.'), name);
    assert(text.includes('\n## Categories\n'), name);
    assert(text.includes('\n## Suppressions\n'), name);
    const schema = /"category":"([^"]+)"/.exec(text);
    assert(schema, `${name}: Schema の category`);
    assert.deepEqual(schema[1].split('|'), cats, `${name}: Schema の category の列挙`);
    for (const c of cats) assert(text.includes(`\n### ${c}（`), `${name}: ### ${c}`);
    assert(!text.includes('\r') && !text.startsWith('﻿'), `${name}: LF・BOM なし`);
  }
});

test('README lists the 12 roles, the challenge prompts, the wrapper and the review log table', () => {
  const text = read(path.join(root, 'backbone', 'roles', 'README.md'));
  const names = [...Object.keys(UPSTREAM).map(f => f.replace(/\.md$/, '')), ...Object.keys(CATEGORIES)];
  for (const n of names) assert.match(text, new RegExp(`^\\| ${n} \\| (gstack v1\\.102\\.2\\.0|template) \\|`, 'm'), n);
  for (const p of ['prompts/spec-challenge.md', 'prompts/plan-challenge.md', 'prompts/role-review.md']) assert(text.includes(p), p);
  assert(text.includes('| 日付 | 役 | 続ける／外す | 理由 |\n|---|---|---|---|\n'));
});

test('git keeps the gstack copies byte for byte (.gitattributes -text)', t => {
  const r = spawnSync('git', ['-C', root, 'check-attr', 'text', '--', 'backbone/roles/gstack/testing.md'], { encoding: 'utf8' });
  if (r.status !== 0) { t.skip('git の check-attr が使えない'); return; }
  assert.equal(r.stdout.trim(), 'backbone/roles/gstack/testing.md: text: unset');
});
