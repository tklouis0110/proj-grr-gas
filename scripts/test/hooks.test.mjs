// The subagent turn-cap hooks count the session total as the sum of per-child files,
// so children running at the same time do not lose each other's counts, and they log
// anomalies (a session file they cannot write, a file that is not a number) (v4.4).
// Run from the template root: node --test "scripts/test/*.test.mjs"
import './git-ceiling.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync, execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const slash = p => p.replace(/\\/g, '/');
const shHook = slash(path.join(root, '.claude', 'hooks', 'subagent-turn-cap.sh'));
const psHook = path.join(root, '.codex', 'hooks', 'subagent-turn-cap.ps1');
// pwsh が無いマシン（pwsh を入れていない Mac）では PowerShell の hook の試験を飛ばす（v4.10。spec 2026-11-22 決めたこと 18）
const hasPwsh = spawnSync('pwsh', ['-NoProfile', '-Command', 'exit 0']).status === 0;
const psSkip = hasPwsh ? false : 'pwsh が無い';

// Git Bash, not WSL: on Windows the first `bash` on PATH may be WSL's (PROCESS §9.2).
function gitBash() {
  if (process.platform !== 'win32') return 'bash';
  const exec = execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim();
  return path.join(exec, '..', '..', '..', 'bin', 'bash.exe');
}

const payload = (session, agent) => JSON.stringify({ session_id: session, agent_id: agent, agent_type: 'general-purpose',
  tool_name: 'Bash', tool_input: { command: 'true' } });

// One child: `calls` hook runs in a row, each fed one payload. Rejects on a non-zero exit.
async function child(cmd, args, env, session, agent, calls) {
  for (let i = 0; i < calls; i++) {
    await new Promise((resolve, reject) => {
      const p = spawn(cmd, args, { env: { ...process.env, ...env }, stdio: ['pipe', 'ignore', 'pipe'] });
      let err = '';
      p.stderr.on('data', d => { err += d; });
      p.on('error', reject);
      p.on('close', code => (code === 0 ? resolve() : reject(new Error(`${agent} call ${i}: exit ${code} ${err}`))));
      p.stdin.end(payload(session, agent));
    });
  }
}

// A fresh TMPDIR with the hook's folder; removed after the test.
function tmpCap(t, prefix, sub) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const dir = path.join(tmp, sub);
  fs.mkdirSync(dir, { recursive: true });
  return { tmp, dir };
}

const sh = (tmp, session, agent, extra = {}) => execFileSync(gitBash(), [shHook], {
  env: { ...process.env, TMPDIR: slash(tmp), CLAUDE_SUBAGENT_NOTIFY_EVERY: '0', ...extra }, input: payload(session, agent), encoding: 'utf8' });

test('bash hook: concurrent children keep their own session file and the total is their sum', async t => {
  const { tmp, dir } = tmpCap(t, 'hook-sh-', 'claude-subagent-cap');
  const agents = ['ca1', 'ca2', 'ca3', 'ca4'], calls = 15;
  await Promise.all(agents.map(a => child(gitBash(), [shHook], { TMPDIR: slash(tmp), CLAUDE_SUBAGENT_NOTIFY_EVERY: '0' }, 'sess1', a, calls)));
  assert(!fs.readdirSync(dir).includes('s-sess1'), 'no shared session file');
  for (const a of agents) {
    assert.equal(fs.readFileSync(path.join(dir, `a-${a}`), 'utf8'), String(calls), `a-${a}`);
    assert.equal(fs.readFileSync(path.join(dir, `s-sess1-${a}`), 'utf8'), String(calls), `s-sess1-${a}`);
  }
  // The total the hook compares with the session cap is the sum: 60 so far, +1 per call below.
  assert.equal(sh(tmp, 'sess1', 'ca5', { CLAUDE_SESSION_SUBAGENT_CAP: '61' }), '', 'total 61 is not over a cap of 61');
  assert.match(sh(tmp, 'sess1', 'ca5', { CLAUDE_SESSION_SUBAGENT_CAP: '61' }), /現在 62 回/, 'total 62 is over a cap of 61');
  assert(!fs.existsSync(path.join(dir, 'anomaly.log')), 'a clean run logs no anomaly');
});

test('bash hook: an empty session file of another child reads as 0, without a crash or an anomaly', t => {
  const { tmp, dir } = tmpCap(t, 'hook-sh-', 'claude-subagent-cap');
  fs.writeFileSync(path.join(dir, 's-sess2-other'), '');
  assert.equal(sh(tmp, 'sess2', 'cb1'), '');
  assert.equal(fs.readFileSync(path.join(dir, 's-sess2-cb1'), 'utf8'), '1');
  assert(!fs.existsSync(path.join(dir, 'anomaly.log')));
});

test('bash hook: a non-number in another child file is an anomaly: logged every time, shown once, counted as 0', t => {
  const { tmp, dir } = tmpCap(t, 'hook-sh-', 'claude-subagent-cap');
  fs.writeFileSync(path.join(dir, 's-sess3-other'), 'abc');
  assert.match(sh(tmp, 'sess3', 'cc1', { CLAUDE_SESSION_SUBAGENT_CAP: '2' }), /anomaly \(not a number in s-sess3-other\)/);
  assert.equal(sh(tmp, 'sess3', 'cc1', { CLAUDE_SESSION_SUBAGENT_CAP: '2' }), '', 'shown once per child; total 2 (abc counts as 0) is not over a cap of 2');
  assert.equal(fs.readFileSync(path.join(dir, 'anomaly.log'), 'utf8').trim().split('\n').length, 2);
});

test('bash hook: a session file it cannot write is an anomaly, and the hook still allows the call', t => {
  const { tmp, dir } = tmpCap(t, 'hook-sh-', 'claude-subagent-cap');
  fs.mkdirSync(path.join(dir, 's-sess4-cd1'));   // its own session file is a directory
  assert.match(sh(tmp, 'sess4', 'cd1'), /anomaly \(cannot write s-sess4-cd1\)/);
  assert.match(fs.readFileSync(path.join(dir, 'anomaly.log'), 'utf8'), /sess4 cd1 cannot write s-sess4-cd1/);
});

test('PowerShell hook: concurrent children keep their own session file', { skip: psSkip }, async t => {
  const { tmp, dir } = tmpCap(t, 'hook-ps-', 'codex-subagent-cap');
  const agents = ['cx1', 'cx2', 'cx3'], calls = 6;
  await Promise.all(agents.map(a => child('pwsh', ['-NoProfile', '-File', psHook], { TEMP: tmp }, 'sessx', a, calls)));
  assert(!fs.readdirSync(dir).includes('s-sessx'), 'no shared session file');
  for (const a of agents) {
    assert.equal(fs.readFileSync(path.join(dir, `a-${a}`), 'utf8').trim(), String(calls), `a-${a}`);
    assert.equal(fs.readFileSync(path.join(dir, `s-sessx-${a}`), 'utf8').trim(), String(calls), `s-sessx-${a}`);
  }
  assert(!fs.existsSync(path.join(dir, 'anomaly.log')), 'a clean run logs no anomaly');
});

test('PowerShell hook: a non-number in another child file is an anomaly, and the hook still allows the call', { skip: psSkip }, t => {
  const { tmp, dir } = tmpCap(t, 'hook-ps-', 'codex-subagent-cap');
  fs.writeFileSync(path.join(dir, 's-sessy-other'), 'abc');
  const r = spawnSync('pwsh', ['-NoProfile', '-File', psHook], { env: { ...process.env, TEMP: tmp }, input: payload('sessy', 'cy1'), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /anomaly \(not a number in s-sessy-other\)/);
  assert.match(fs.readFileSync(path.join(dir, 'anomaly.log'), 'utf8'), /not a number in s-sessy-other/);
});

test('scripts/README gates parallel dispatch on stage 5, checks the per-child session files and lists the superpowers text v4.4 relies on', () => {
  const r = fs.readFileSync(path.join(root, 'scripts', 'README.md'), 'utf8');
  for (const w of ['⑤ 並列 dispatch', '⑤ が未観測のハーネスでは並列にせず順に回す', 'fork_turns', '並列の phase',
    'anomaly.log', '共有の `s-<session>` が無く'])
    assert(r.includes(w), w);
  // The list of superpowers text v4.4 relies on moved to the adapter (v4.7).
  const { version } = JSON.parse(fs.readFileSync(path.join(root, 'backbone', 'backbone.json'), 'utf8'));
  assert(fs.readFileSync(path.join(root, 'backbone', `adapter-${version}.md`), 'utf8').includes('v4.4 が依る本文'), 'v4.4 が依る本文 (adapter)');
});

test('bash hook: one child making parallel tool calls raises no false anomaly and leaves no temp file', async t => {
  const { tmp, dir } = tmpCap(t, 'hook-sh-', 'claude-subagent-cap');
  for (let r = 0; r < 25; r++)
    await Promise.all([1, 2, 3, 4].map(() => child(gitBash(), [shHook], { TMPDIR: slash(tmp), CLAUDE_SUBAGENT_NOTIFY_EVERY: '0' }, 'sessP', 'same1', 1)));
  assert(!fs.existsSync(path.join(dir, 'anomaly.log')), 'no false "cannot write"');
  assert(!fs.readdirSync(dir).some(f => f.startsWith('.w-')), 'no temp file left behind');
});

test('bash hook: a leading-zero number in another child file is read as decimal', t => {
  const { tmp, dir } = tmpCap(t, 'hook-sh-', 'claude-subagent-cap');
  fs.writeFileSync(path.join(dir, 's-sess5-other'), '08');
  assert.equal(sh(tmp, 'sess5', 'ce1', { CLAUDE_SESSION_SUBAGENT_CAP: '9' }), '', '08 + 1 = 9 is not over a cap of 9');
  assert.match(sh(tmp, 'sess5', 'ce1', { CLAUDE_SESSION_SUBAGENT_CAP: '9' }), /現在 10 回/);
});

test('bash hook: the anomaly warning on stdout is exactly one valid JSON object', t => {
  const { tmp, dir } = tmpCap(t, 'hook-sh-', 'claude-subagent-cap');
  fs.writeFileSync(path.join(dir, 's-sess6-other'), 'abc');
  const out = sh(tmp, 'sess6', 'cf1').trim().split('\n');
  assert.equal(out.length, 1);
  assert.match(JSON.parse(out[0]).systemMessage, /anomaly \(not a number in s-sess6-other\)/);
});

test('bash hook: a parent call (no agent_id) is untouched', t => {
  const { tmp, dir } = tmpCap(t, 'hook-sh-', 'claude-subagent-cap');
  const out = execFileSync(gitBash(), [shHook], { env: { ...process.env, TMPDIR: slash(tmp) },
    input: JSON.stringify({ session_id: 'sess7', tool_name: 'Bash', tool_input: { command: 'true' } }), encoding: 'utf8' });
  assert.equal(out, '');
  assert.deepEqual(fs.readdirSync(dir), []);
});

test('PowerShell hook: one child making parallel tool calls raises no false anomaly and leaves no temp file', { skip: psSkip }, async t => {
  const { tmp, dir } = tmpCap(t, 'hook-ps-', 'codex-subagent-cap');
  for (let r = 0; r < 4; r++)
    await Promise.all([1, 2, 3].map(() => child('pwsh', ['-NoProfile', '-File', psHook], { TEMP: tmp }, 'sessQ', 'same2', 1)));
  assert(!fs.existsSync(path.join(dir, 'anomaly.log')), 'no false "cannot write"');
  assert(!fs.readdirSync(dir).some(f => f.startsWith('.w-')), 'no temp file left behind');
});

test('PowerShell hook: a session file it cannot write (a directory) is an anomaly, and the hook still allows the call', { skip: psSkip }, t => {
  const { tmp, dir } = tmpCap(t, 'hook-ps-', 'codex-subagent-cap');
  fs.mkdirSync(path.join(dir, 's-sessz-cz1'));   // its own session file is a directory
  const r = spawnSync('pwsh', ['-NoProfile', '-File', psHook], { env: { ...process.env, TEMP: tmp }, input: payload('sessz', 'cz1'), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /anomaly \(cannot write s-sessz-cz1\)/);
  assert.deepEqual(fs.readdirSync(path.join(dir, 's-sessz-cz1')), [], 'nothing is moved into the directory');
});

test('bash hook: a session file that is a directory gets nothing moved into it', t => {
  const { tmp, dir } = tmpCap(t, 'hook-sh-', 'claude-subagent-cap');
  fs.mkdirSync(path.join(dir, 's-sess8-cg1'));
  sh(tmp, 'sess8', 'cg1');
  sh(tmp, 'sess8', 'cg1');
  assert.deepEqual(fs.readdirSync(path.join(dir, 's-sess8-cg1')), [], 'nothing is moved into the directory');
});

test('PowerShell hook: the session total is the sum of per-child files and the cap applies to it', { skip: psSkip }, t => {
  const { tmp, dir } = tmpCap(t, 'hook-ps-', 'codex-subagent-cap');
  fs.writeFileSync(path.join(dir, 's-sessT-other'), '4999');
  const run = () => spawnSync('pwsh', ['-NoProfile', '-File', psHook], { env: { ...process.env, TEMP: tmp }, input: payload('sessT', 'ct1'), encoding: 'utf8' });
  const first = run();
  assert.equal(first.status, 0, 'total 4999 + 1 = 5000 is not over the cap of 5000');
  const second = run();
  assert.equal(second.status, 2, 'total 5001 is over the cap');
  assert.match(second.stderr, /now 5001/);
});

test('bash hook: the default session cap is 5000 when CLAUDE_SESSION_SUBAGENT_CAP is not set (v4.11)', t => {
  const { tmp, dir } = tmpCap(t, 'hook-sh-', 'claude-subagent-cap');
  fs.writeFileSync(path.join(dir, 's-sessD-other'), '4999');
  const env = { ...process.env };
  delete env.CLAUDE_SESSION_SUBAGENT_CAP;
  const call = () => execFileSync(gitBash(), [shHook], {
    env: { ...env, TMPDIR: slash(tmp), CLAUDE_SUBAGENT_NOTIFY_EVERY: '0' }, input: payload('sessD', 'cd9'), encoding: 'utf8' });
  assert.equal(call(), '', 'total 4999 + 1 = 5000 is not over the default cap');
  assert.match(call(), /現在 5001 回/, 'total 5001 is over the default cap');
});

test('bash hook: CLAUDE_SESSION_SUBAGENT_CAP still overrides the default', t => {
  const { tmp, dir } = tmpCap(t, 'hook-sh-', 'claude-subagent-cap');
  fs.writeFileSync(path.join(dir, 's-sessE-other'), '1499');
  assert.equal(sh(tmp, 'sessE', 'ce9', { CLAUDE_SESSION_SUBAGENT_CAP: '1500' }), '', '1499 + 1 = 1500 is not over 1500');
  assert.match(sh(tmp, 'sessE', 'ce9', { CLAUDE_SESSION_SUBAGENT_CAP: '1500' }), /現在 1501 回/);
});

test('OpenCode plugin: the session cap is 5000 (v4.11)', () => {
  const src = fs.readFileSync(path.join(root, '.opencode', 'plugin', 'subagent-turn-cap.js'), 'utf8');
  assert.match(src, /^const SESSION_CAP = 5000$/m);
  assert.match(src, /^const CAP = 250$/m, 'the per-child cap stays 250');
});

test('PowerShell hook: the session cap is 5000, read from the text without pwsh (v4.11)', () => {
  const src = fs.readFileSync(psHook, 'utf8');
  assert.match(src, /^\$SessionCap\s*=\s*5000\s*$/m);
});
