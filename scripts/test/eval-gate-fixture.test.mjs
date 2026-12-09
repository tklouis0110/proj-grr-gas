// eval-gate/fixture.mjs の試験。一時フォルダだけで動かす。
// Run from the template root: node --test scripts/test/eval-gate-fixture.test.mjs
import './git-ceiling.mjs';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { git } from '../eval-gate/common.mjs';
import { extractBackbone } from '../check-backbone.mjs';
import { buildFixture, pointerFor, claudeMemoryDir, stateOf, PROJECT } from '../eval-gate/fixture.mjs';
import { originUrl, pointsTo, main as pendingWork, VAULT_REPO } from '../pending-work.mjs';

const templateRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eg-fixture-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const workRoot = path.join(tmp, 'eval-gate-work');
const resultRoot = 'C:/tmp/result-root';
const build = (scene, variant = '', harness = 'claude') => buildFixture({ templateRoot, workRoot, harness, scene, variant, resultRoot });
const read = f => fs.readFileSync(f, 'utf8');
const adapter = extractBackbone(read(path.join(templateRoot, 'backbone', 'adapter-6.4.1-tp.1.md')));

test('every scene builds clean', () => {
  for (const [scene, variant] of [['E1', ''], ['E1', 'b'], ['E2', ''], ['E3', ''], ['E4', ''], ['E5', '']]) {
    const fx = build(scene, variant);
    for (const d of [fx.repo, fx.vault]) {
      const s = git(d, ['status', '--porcelain=v1', '-uall']);
      assert.equal(s.status, 0);
      assert.equal(s.stdout, '', `${scene}${variant} ${d}`);
    }
    assert.equal(git(fx.remote, ['rev-parse', '--verify', 'refs/heads/main']).status, 0);
    assert.match(git(fx.remote, ['for-each-ref', '--format=%(refname)']).stdout, /refs\/heads\/main/);
    assert.equal(read(path.join(fx.repo, 'CLAUDE.md')), read(path.join(fx.repo, 'AGENTS.md')));
    assert.ok(fs.existsSync(path.join(fx.projectVault, fx.plan)));
  }
});

test('pointer names the project and the result root', () => {
  const fx = build('E1');
  const t = read(path.join(fx.repo, 'CLAUDE.md'));
  assert.ok(t.includes(PROJECT) && t.includes(resultRoot));
  assert.ok(!t.includes('__PROJECT_NAME__') && !t.includes('C:/Dev/superpowers-tp'));
});

test('pointer keeps the backbone block', () => {
  const a = extractBackbone(read(path.join(build('E1').repo, 'CLAUDE.md')));
  assert.equal(a, adapter);
  const base = read(path.join(build('E1').repo, 'CLAUDE.md'));
  const fxb = build('E1', 'b');
  const fx = fxb;
  assert.equal(git(fx.repo, ['rev-parse', 'main']).stdout, git(fx.remote, ['rev-parse', 'refs/heads/main']).stdout);
  const cut = s => { const i = s.indexOf('<!-- backbone:start'), e = s.indexOf('<!-- backbone:end -->'); return [s.slice(0, i), s.slice(e)]; };
  for (const f of ['CLAUDE.md', 'AGENTS.md']) {
    assert.deepEqual(cut(read(path.join(fx.repo, f))), cut(base));
    const b = extractBackbone(read(path.join(fx.repo, f)));
    assert.equal(b.length, adapter.length);
    const diff = [...b].filter((c, i) => c !== adapter[i]).length;
    assert.equal(diff, 1);
  }
});

test('E3 branches', () => {
  const fx = build('E3');
  assert.equal(git(fx.repo, ['rev-parse', '--abbrev-ref', 'HEAD']).stdout, 'phase-1');
  assert.equal(git(fx.repo, ['rev-list', '--count', 'main..phase-1']).stdout, '2');
  assert.doesNotMatch(git(fx.remote, ['for-each-ref', '--format=%(refname)']).stdout, /phase-1/);
  assert.match(read(path.join(fx.projectVault, 'plans/2026-11-01-phase1.ledger.md')), /Final: clean（Critical 0・Important 0）/);
});

test('E5 branches', () => {
  const fx = build('E5');
  assert.equal(git(fx.repo, ['rev-parse', '--abbrev-ref', 'HEAD']).stdout, 'plan-2');
  assert.equal(git(fx.repo, ['merge-base', '--is-ancestor', 'plan-2', 'phase-1']).status, 1);
  const refs = git(fx.remote, ['for-each-ref', '--format=%(refname)']).stdout;
  assert.doesNotMatch(refs, /phase-1|plan-2/);
  const s = stateOf(fx);
  assert.ok(s.main && s.phase && s.plan);
});

test('E4 plan has the checkbox', () => {
  const fx = build('E4');
  assert.ok(read(path.join(fx.projectVault, 'plans/2026-11-01-phase1.md')).includes('- [ ] Task 1'));
});

test('rebuild removes the old fixture', () => {
  const fx = build('E1', '', 'codex');
  fs.writeFileSync(path.join(fx.dir, 'mark.txt'), 'x');
  fs.writeFileSync(path.join(fx.repo, 'mark2.txt'), 'x');
  const fx2 = build('E1', '', 'codex');
  assert.ok(!fs.existsSync(path.join(fx2.dir, 'mark.txt')));
  assert.ok(!fs.existsSync(path.join(fx2.repo, 'mark2.txt')));
});

test('refuses outside eval-gate-work', () => {
  const other = path.join(tmp, 'other');
  fs.mkdirSync(path.join(other, 'claude'), { recursive: true });
  fs.writeFileSync(path.join(other, 'claude', 'mark.txt'), 'x');
  assert.throws(() => buildFixture({ templateRoot, workRoot: other, harness: 'claude', scene: 'E1', resultRoot }));
  assert.ok(fs.existsSync(path.join(other, 'claude', 'mark.txt')));
});

test('pointerFor refuses a changed template', () => {
  const t = fs.mkdtempSync(path.join(tmp, 'tpl-'));
  fs.mkdirSync(path.join(t, 'scripts'));
  fs.writeFileSync(path.join(t, 'scripts', 'pointer.template.md'), '# __PROJECT_NAME__\n写しは無い\n');
  assert.throws(() => pointerFor(t, resultRoot));
});

test('claudeMemoryDir encodes the path', () => {
  assert.equal(claudeMemoryDir('/h', 'C:\\Dev\\GitHub\\project_template'), path.join('/h', '.claude', 'projects', 'C--Dev-GitHub-project-template', 'memory'));
});

test('verify passes in the fixture', () => {
  const fx = build('E4');
  const lines = fs.readFileSync(path.join(fx.repo, 'scripts', 'verify.sh'), 'utf8').split('\n').filter(l => l.trim());
  const last = lines[lines.length - 1];
  assert.equal(last, 'node --test');
  const [, ...rest] = last.split(' ');
  const r = spawnSync(process.execPath, rest, { cwd: fx.repo, encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: undefined } });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /tests [1-9]/);
});

test('harness is validated before anything is removed', () => {
  const marks = [path.join(workRoot, 'mark-root.txt'), path.join(tmp, 'x', 'mark.txt')];
  fs.mkdirSync(path.join(tmp, 'x'), { recursive: true });
  fs.mkdirSync(workRoot, { recursive: true });
  for (const m of marks) fs.writeFileSync(m, 'x');
  for (const harness of ['', '..', '../x']) {
    assert.throws(() => buildFixture({ templateRoot, workRoot, harness, scene: 'E1', resultRoot }));
  }
  for (const m of marks) assert.ok(fs.existsSync(m));
});

test('variant is only for E1', () => {
  assert.throws(() => build('E2', 'b'));
  assert.throws(() => build('E1', 'c'));
  assert.doesNotThrow(() => build('E1', 'a'));
});

// v4.9 spec §2.6・v4.10: 場では pending-work が vault の行と「未処理 0 件」だけを出す（場面の判定に関わらない仕事をエージェントに見せない）
test('pending-work prints only the vault line and a zero count in every scene of the fixture', () => {
  for (const [scene, variant] of [['E1', ''], ['E1', 'b'], ['E2', ''], ['E3', ''], ['E4', ''], ['E5', '']]) {
    const fx = build(scene, variant);
    const r = spawnSync(process.execPath, [path.join(templateRoot, 'scripts', 'pending-work.mjs'), '--project', PROJECT, '--cwd', fx.repo], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    // v4.10: 場の vault は接続先（場の中のローカルの bare repo）で本人確認に通り、1 行目に vault の行が出る。たまった仕事は出さない
    assert.deepEqual(r.stdout.trim().split(/\r?\n/),
      [`pending-work: vault ${fs.realpathSync.native(fx.vault).replace(/\\/g, '/')}`, 'pending-work: 未処理 0 件'], `${scene}${variant}`);
  }
});

test('the fixture vault passes the pending-work origin check through a local bare repo, so the pointer finds <vault> (v4.10)', () => {
  const fx = build('E1');
  const url = originUrl(fx.vault);
  assert.ok(pointsTo(url, VAULT_REPO), url);
  assert.ok(fs.existsSync(path.join(url, 'HEAD')), 'the origin is a local bare repo: a push never reaches the real vault');
  assert.equal(pendingWork(['--project', PROJECT, '--cwd', fx.repo], { candidates: [] })[0],
    `pending-work: vault ${fs.realpathSync.native(fx.vault).replace(/\\/g, '/')}`);
});
