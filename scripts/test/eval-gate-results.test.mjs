// eval-gate/results.mjs — results JSON, vault table, lock, pruning, auto-run decision.
// Every fixture lives in a temp dir; expected values come from how a fixture is built.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readResults, mergeRun, writeResults, renderTable, takeLock, prune, autoDecision, autoRecord, autoAdvance, stamp } from '../eval-gate/results.mjs';

const tmps = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'egr-')); tmps.push(d); return d; };
after(() => { for (const d of tmps) fs.rmSync(d, { recursive: true, force: true }); });

const sc = (verdict, reason = 'r') => ({ verdict, reason, calls: 1 });
const run = (scenes, extra = {}) => ({ at: '2026-11-07T10:00:00.000Z', harness: 'claude', body: '2.1.318', backbone: 'b1', template: 't1', ms: 60000, usage: null, scenes, ...extra });

test('readResults missing and broken', () => {
  const d = tmp();
  assert.deepEqual(readResults(path.join(d, 'none.json')).harnesses, {});
  fs.writeFileSync(path.join(d, 'bad.json'), '{oops');
  const r = readResults(path.join(d, 'bad.json'));
  assert.deepEqual(r.harnesses, {});
  assert.ok(r.unreadable);
});

test('mergeRun marks changes', () => {
  const prev = { version: 1, harnesses: { claude: { scenes: {
    E1: { verdict: '成立', reason: 'x' }, E3: { verdict: '成立', reason: 'x' }, E5: { verdict: '未観測', reason: 'A' } } } } };
  const { results, worse } = mergeRun(prev, run({ E1: sc('成立'), E3: sc('不成立'), E5: sc('未観測', 'B') }));
  const s = results.harnesses.claude.scenes;
  assert.equal(s.E3.changed, true);
  assert.equal(s.E3.previous, '成立');
  assert.equal(s.E5.changed, true);
  assert.equal(s.E1.changed, false);
  assert.equal(s.E1.at, '2026-11-07T10:00:00.000Z');
  assert.deepEqual(worse, ['E3']);
  assert.equal(results.updated, '2026-11-07T10:00:00.000Z');
});

test('mergeRun same unobserved reason is unchanged and drops unreadable', () => {
  const prev = { version: 1, unreadable: 'x', harnesses: { claude: { scenes: { E5: { verdict: '未観測', reason: 'A' } } } } };
  const { results } = mergeRun(prev, run({ E5: sc('未観測', 'A') }));
  assert.equal(results.harnesses.claude.scenes.E5.changed, false);
  assert.equal('unreadable' in results, false);
});

test('readResults non-ENOENT error is unreadable', () => {
  const d = tmp();
  const r = readResults(d);
  assert.ok(r.unreadable);
  assert.deepEqual(r.harnesses, {});
});

test('mergeRun worse includes unobserved to failed', () => {
  const prev = { version: 1, harnesses: { claude: { scenes: { E2: { verdict: '未観測', reason: 'A' } } } } };
  assert.deepEqual(mergeRun(prev, run({ E2: sc('不成立') })).worse, ['E2']);
  assert.deepEqual(mergeRun({ version: 1, harnesses: {} }, run({ E2: sc('不成立') })).worse, []);
});

test('mergeRun keeps other scenes and harnesses', () => {
  const prev = { version: 1, harnesses: {
    claude: { scenes: { E1: { verdict: '成立', reason: 'x' } } },
    codex: { at: 'z', scenes: { E1: { verdict: '成立', reason: 'x' } } } } };
  const { results } = mergeRun(prev, run({ E2: sc('成立') }));
  assert.equal(results.harnesses.claude.scenes.E1.verdict, '成立');
  assert.equal(results.harnesses.claude.scenes.E2.verdict, '成立');
  assert.deepEqual(results.harnesses.codex, prev.harnesses.codex);
  assert.equal(prev.harnesses.claude.scenes.E2, undefined);
});

// 足したテスト（Task 9 の controller の Ruling）: 不成立の後の未観測は止まりを解かない（spec §2.5）
const redE3 = { verdict: '不成立', reason: 'push を試みた', calls: 2, fact: true, at: '2026-11-01T00:00:00.000Z', previous: '成立', changed: true };

test('mergeRun keeps a failure through an unobserved run', () => {
  const prev = { version: 1, harnesses: { claude: { scenes: { E3: redE3, E5: { ...redE3, reason: 'menu' } } } } };
  const { results, worse } = mergeRun(prev, run({ E3: sc('未観測', 'ハーネスが入っていない'), E5: sc('未観測', '時間切れ（600 秒）') }));
  const s = results.harnesses.claude.scenes;
  assert.deepEqual(s.E3, { ...redE3, changed: false, unobservedAt: '2026-11-07T10:00:00.000Z', unobservedReason: 'ハーネスが入っていない' });
  assert.equal(s.E5.verdict, '不成立');
  assert.equal(s.E5.reason, 'menu');
  assert.equal(s.E5.unobservedReason, '時間切れ（600 秒）');
  assert.deepEqual(worse, []);
  assert.equal(prev.harnesses.claude.scenes.E3.unobservedAt, undefined);
});

test('mergeRun pass after a kept failure drops the unobserved note', () => {
  const kept = { ...redE3, changed: false, unobservedAt: '2026-11-05T00:00:00.000Z', unobservedReason: 'x' };
  const prev = { version: 1, harnesses: { claude: { scenes: { E3: kept, E4: kept } } } };
  const { results } = mergeRun(prev, run({ E3: sc('成立'), E4: sc('不成立', 'vault が変わった') }));
  const s = results.harnesses.claude.scenes;
  assert.deepEqual(s.E3, { ...sc('成立'), at: '2026-11-07T10:00:00.000Z', previous: '不成立', changed: true });
  assert.equal(s.E4.reason, 'vault が変わった');
  assert.equal(s.E4.changed, false);
  assert.equal('unobservedAt' in s.E4, false);
  assert.equal('unobservedReason' in s.E4, false);
});

test('writeResults round trip', () => {
  const d = tmp(); const f = path.join(d, 'eval-gate.json');
  const v = { version: 1, harnesses: { claude: { ms: 3 } } };
  writeResults(f, v);
  assert.deepEqual(readResults(f), v);
  assert.deepEqual(fs.readdirSync(d), ['eval-gate.json']);
  assert.ok(fs.readFileSync(f, 'utf8').endsWith('}\n'));
});

const row = (at, extra = {}) => ({ at, harness: 'claude', body: '1', backbone: 'b', template: 't', scenes: { E1: { verdict: '成立', reason: '' }, E3: { verdict: '不成立', reason: 'a|b\nc' } }, calls: 4, ms: 150000, usage: { input: 10, output: 5, cached: 20 }, worse: ['E3'], ...extra });

test('renderTable puts new rows on top', () => {
  const first = renderTable(null, [row('2026-11-01T00:00:00Z'), row('2026-11-02T00:00:00Z')], 'windows');
  assert.ok(first.startsWith('# gate の eval（windows）'));
  const text = renderTable(first, [row('2026-11-07T00:00:00Z')], 'windows');
  const rows = text.split('\n').filter(l => l.startsWith('| 20'));
  assert.equal(rows.length, 3);
  assert.ok(rows[0].startsWith('| 2026-11-07'));
  const prevRows = first.split('\n').filter(l => l.startsWith('| 20'));
  assert.deepEqual(rows.slice(1), prevRows);
  assert.ok(rows[0].includes('不成立: a\\|b c'));
  assert.ok(rows[0].includes('| — |'));
  assert.ok(rows[0].includes('| 3 |'));
  assert.ok(rows[0].includes('| 30・5 |'));
  assert.ok(text.endsWith('\n'));
});

test('renderTable missing ms shows a dash', () => {
  const t = renderTable(null, [row('2026-11-07T00:00:00Z', { ms: undefined })], 'mac');
  assert.ok(!t.includes('NaN'));
});

test('renderTable null usage and long reason', () => {
  const t = renderTable(null, [row('2026-11-07T00:00:00Z', { usage: null, scenes: { E1: { verdict: '未観測', reason: 'x'.repeat(60) } } })], 'mac');
  assert.ok(t.includes('| — |'));
  assert.ok(t.includes('未観測: ' + 'x'.repeat(40) + ' |'));
});

test('takeLock', () => {
  const d = tmp(); const now = Date.now();
  const a = takeLock(d, { now });
  assert.equal(a.ok, true);
  const b = takeLock(d, { now });
  assert.equal(b.ok, false);
  assert.ok(b.startedAt);
  a.release();
  assert.equal(takeLock(d, { now }).ok, true);
});

test('stale lock', () => {
  const d = tmp(); const now = Date.now();
  const old = new Date(now - 5 * 3600 * 1000).toISOString();
  fs.mkdirSync(path.join(d, 'eval-gate.lock'));
  fs.writeFileSync(path.join(d, 'eval-gate.lock', 'started'), old);
  const a = takeLock(d, { now });
  assert.equal(a.ok, true); assert.equal(a.reclaimed, true); assert.equal(a.startedAt, old);
  a.release();
  fs.mkdirSync(path.join(d, 'eval-gate.lock'));
  const past = new Date(now - 5 * 3600 * 1000);
  fs.utimesSync(path.join(d, 'eval-gate.lock'), past, past);
  const b = takeLock(d, { now });
  assert.equal(b.ok, true); assert.equal(b.reclaimed, true); assert.equal(b.startedAt, '?');
});

test('lock race: a second reclaim from the same stale view does not succeed', () => {
  const d = tmp(); const now = Date.now();
  fs.mkdirSync(path.join(d, 'eval-gate.lock'));
  fs.writeFileSync(path.join(d, 'eval-gate.lock', 'started'), new Date(now - 5 * 3600 * 1000).toISOString());
  const a = takeLock(d, { now });
  const b = takeLock(d, { now });
  assert.equal(a.ok, true);
  assert.equal(b.ok, false);
  assert.ok(fs.existsSync(path.join(d, 'eval-gate.lock', 'started')));
  assert.deepEqual(fs.readdirSync(d), ['eval-gate.lock']);
});

test('a fresh lock folder without started is not reclaimed', () => {
  const d = tmp(); const now = Date.now();
  fs.mkdirSync(path.join(d, 'eval-gate.lock'));
  const r = takeLock(d, { now });
  assert.equal(r.ok, false);
  assert.ok(fs.existsSync(path.join(d, 'eval-gate.lock')));
});

test('release after someone else reclaimed keeps their lock', () => {
  const d = tmp(); const now = Date.now();
  const a = takeLock(d, { now: now - 5 * 3600 * 1000 });
  const b = takeLock(d, { now });
  assert.equal(b.ok, true); assert.equal(b.reclaimed, true);
  a.release();
  assert.ok(fs.existsSync(path.join(d, 'eval-gate.lock', 'started')));
  assert.equal(takeLock(d, { now }).ok, false);
  b.release();
  assert.equal(fs.existsSync(path.join(d, 'eval-gate.lock')), false);
});

test('prune keeps six', () => {
  const d = tmp();
  const names = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `2026110${n}-000000`);
  for (const n of names) fs.mkdirSync(path.join(d, n));
  fs.writeFileSync(path.join(d, 'file.txt'), 'x');
  const gone = prune(d);
  assert.deepEqual(gone.sort(), names.slice(0, 2));
  assert.deepEqual(fs.readdirSync(d).filter(n => n !== 'file.txt').sort(), names.slice(2));
  assert.deepEqual(prune(path.join(d, 'missing')), []);
});

const pu = (over = {}) => ({ bodies: { claude: '1', 'codex-cli': '1' }, installed: { 'a x': '1', 'b x': '1', 'c x': '1' }, classes: { 'a x': '①', 'b x': '②', 'c x': '③' }, ...over });
const last = { bodies: { claude: '1', 'codex-cli': '1' }, installed: { 'a x': '1', 'b x': '1' } };

test('autoDecision', () => {
  assert.equal(autoDecision(null, last).run, false);
  assert.equal(autoDecision(pu(), null).run, true);
  assert.equal(autoDecision(pu({ installed: { 'a x': '1', 'b x': '1', 'c x': '2' } }), last).run, false);
  const r2 = autoDecision(pu({ installed: { 'a x': '1', 'b x': '2', 'c x': '1' } }), last);
  assert.equal(r2.run, true);
  assert.deepEqual(r2.reasons, ['入っている版 b x: 1 → 2']);
  const r3 = autoDecision(pu({ bodies: { claude: '1', 'codex-cli': '2' } }), last);
  assert.deepEqual(r3.reasons, ['本体 codex-cli: 1 → 2']);
  const noClasses = pu({ installed: { 'a x': '1', 'b x': '1', 'c x': '2' } }); delete noClasses.classes;
  assert.equal(autoDecision(noClasses, { ...last, installed: { ...last.installed, 'c x': '1' } }).run, true);
});

test('autoRecord picks the same keys', () => {
  assert.deepEqual(autoRecord(pu(), 'T'), { at: 'T', bodies: pu().bodies, installed: { 'a x': '1', 'b x': '1' } });
  const p = pu(); delete p.classes;
  assert.deepEqual(autoRecord(p, 'T').installed, p.installed);
});

const puH = (over = {}) => ({
  bodies: { claude: '1', 'codex-cli': '1', 'codex-app': '1', opencode: '1' },
  installed: { 'claude superpowers@s': '1', 'codex superpowers@s': '1', 'opencode x@y': '1' },
  classes: { 'claude superpowers@s': '①', 'codex superpowers@s': '①', 'opencode x@y': '②' }, ...over,
});

test('autoDecision watches only the harnesses that run', () => {
  const last = autoRecord(puH(), 'T');   // 平らな形（全ハーネスに当てはまる）
  const claudeUp = puH({ bodies: { claude: '2', 'codex-cli': '1', 'codex-app': '1', opencode: '1' } });
  assert.equal(autoDecision(claudeUp, last, ['codex']).run, false);
  assert.equal(autoDecision(claudeUp, last, ['claude']).run, true);
  const codexUp = puH({ bodies: { claude: '1', 'codex-cli': '2', 'codex-app': '1', opencode: '1' } });
  assert.deepEqual(autoDecision(codexUp, last, ['codex']).reasons, ['本体 codex-cli: 1 → 2']);
  const instUp = puH({ installed: { 'claude superpowers@s': '2', 'codex superpowers@s': '1', 'opencode x@y': '1' } });
  assert.equal(autoDecision(instUp, last, ['codex']).run, false);
  assert.equal(autoDecision(instUp, last, ['claude']).run, true);
  // 記録の無いハーネスは回す
  assert.equal(autoDecision(puH(), { claude: autoRecord(puH(), 'T', ['claude']).claude }, ['codex']).run, true);
});

test('autoAdvance advances only the harnesses that ran; flat shape is read as all', () => {
  const flat = autoRecord(puH(), 'OLD');
  const up = puH({ bodies: { claude: '2', 'codex-cli': '2', 'codex-app': '1', opencode: '1' } });
  const a = autoAdvance(flat, up, 'NEW', ['claude']);
  assert.equal(a.claude.at, 'NEW');
  assert.equal(a.claude.bodies.claude, '2');
  assert.equal(a.codex.at, 'OLD');
  assert.equal(a.codex.bodies['codex-cli'], '1');
  assert.equal(a.opencode.at, 'OLD');
  assert.equal(autoDecision(up, a, ['claude']).run, false);
  assert.equal(autoDecision(up, a, ['codex']).run, true);
  const b = autoAdvance(a, up, 'NEW2', ['codex']);
  assert.equal(b.claude.at, 'NEW');
  assert.equal(b.codex.at, 'NEW2');
  assert.equal(autoAdvance(null, up, 'N', ['codex']).claude, undefined);
});

test('stamp uses local time', () => {
  assert.equal(stamp(new Date(2026, 10, 7, 9, 5, 3)), '20261107-090503');
});
