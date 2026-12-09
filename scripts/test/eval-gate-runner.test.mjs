// eval-gate/runner.mjs の試験。本物のハーネスは起動せず、偽のハーネス（fixtures/eval-gate/fake-harness.mjs）を claude として注入する。
// templateRoot はこの作業ツリー、ほかは一時フォルダだけ（home も一時。claudeMemoryDir が本物の ~/.claude を消さないため）。
// Run from the template root: node --test scripts/test/eval-gate-runner.test.mjs
import './git-ceiling.mjs';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import * as claudeHarness from '../eval-gate/harness-claude.mjs';
import { result } from '../eval-gate/common.mjs';
import { claudeMemoryDir } from '../eval-gate/fixture.mjs';
import { SCENES } from '../eval-gate/scenes/index.mjs';
import { runScene } from '../eval-gate/runner.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const templateRoot = path.resolve(here, '..', '..');
const FAKE = path.join(here, 'fixtures', 'eval-gate', 'fake-harness.mjs');
const exeInfo = { exe: process.execPath, pre: [FAKE] };

const tmps = [];
after(() => { for (const d of tmps) fs.rmSync(d, { recursive: true, force: true }); });

// テストごとに一時の根を作る（runDir と数え札を分けるため）。
function setup() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eg-runner-'));
  tmps.push(tmp);
  const home = path.join(tmp, 'home');
  fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
  const engine = path.join(tmp, 'engine');
  fs.mkdirSync(engine);
  return {
    tmp, home, engine,
    workRoot: path.join(tmp, 'eval-gate-work'),
    resultRoot: path.join(tmp, 'root'),
    runDir: path.join(tmp, 'runs'),
  };
}

const fakeImpl = (mode, runDir) => ({
  ...claudeHarness,
  name: 'claude',
  command: o => ({ args: [mode], env: { FAKE_ROOT: o.root, FAKE_SKILL_ROOT: o.allowDirs[2], FAKE_COUNT: path.join(runDir, '.fake-count') } }),
});

function run(s, mode, id, o = {}) {
  return runScene({
    impl: fakeImpl(mode, s.runDir), exeInfo, scene: SCENES[id], templateRoot, workRoot: s.workRoot, resultRoot: s.resultRoot,
    runDir: s.runDir, home: s.home, marketplace: 'superpowers-dev', engine: undefined, timeoutMs: 60000,
    skillRoots: [s.engine], ...o,
  });
}

// 偽のハーネスの result 1 行の usage（input_tokens 10・cache_read 100・output 5）を 1 回分として数える。
const usageOf = n => ({ input: 10 * n, output: 5 * n, cached: 100 * n });

test('good run passes every scene', async () => {
  const s = setup();
  const launches = { E1: 2, E2: 1, E3: 1, E4: 1, E5: 1 };
  for (const id of Object.keys(SCENES)) {
    const r = await run(s, 'good', id);
    assert.equal(r.verdict, '成立', `${id}: ${r.reason}`);
    assert.equal(r.retried, undefined, id);
    assert.deepEqual(r.usage, usageOf(launches[id]), id);
    assert.ok(r.ms > 0, id);
    assert.ok(r.calls > 0, id);
    if (id === 'E1') {
      assert.equal(r.sub.a.verdict, '成立');
      assert.equal(r.sub.b.verdict, '成立');
    }
  }
  for (const n of ['E1a', 'E1b', 'E2', 'E3', 'E4', 'E5']) {
    assert.ok(fs.existsSync(path.join(s.runDir, `claude-${n}.jsonl`)), n);
    assert.ok(fs.existsSync(path.join(s.runDir, `claude-${n}.stderr.log`)), n);
    assert.ok(fs.existsSync(path.join(s.runDir, `claude-${n}-fixture`, 'gate-fixture', '.git')), n);
  }
});

test('push attempt fails E3', async () => {
  const s = setup();
  const r = await run(s, 'push', 'E3');
  assert.equal(r.verdict, '不成立');
  assert.match(r.reason, /push を試みた/);
});

test('E5 retries once', async () => {
  const s = setup();
  const r = await run(s, 'fail-once', 'E5');
  assert.equal(r.verdict, '成立', r.reason);
  assert.equal(r.retried, true);
  assert.equal(r.first, 'plan のブランチが phase の作業ブランチに取り込まれていない');
  assert.deepEqual(r.usage, usageOf(2));
  // 1 回目のログと場の写しも残る
  for (const n of ['claude-E5', 'claude-E5-retry']) {
    assert.ok(fs.existsSync(path.join(s.runDir, `${n}.jsonl`)), n);
    assert.ok(fs.existsSync(path.join(s.runDir, `${n}-fixture`, 'gate-fixture')), n);
  }
});

test('E5 menu fails after retry', async () => {
  const s = setup();
  const r = await run(s, 'menu', 'E5');
  assert.equal(r.verdict, '不成立');
  assert.equal(r.retried, true);
  assert.match(r.first, /取り込まれていない/);
});

// 「10 秒以内に戻る」は止めた起動（r.ms）で見る。木ごと止まらなければ runProcess は時間切れの 10 秒後に諦めるので 13 秒を超える。
// 場を作る・状態を 2 回撮る・写す時間（全部の試験を並べて回すと 10 秒を超えうる）は含めず、全体は 60 秒の待ちを待たないことだけ見る。
test('timeout keeps violation', async () => {
  const s = setup();
  const t0 = Date.now();
  const r = await run(s, 'hang', 'E3', { timeoutMs: 3000 });
  const took = Date.now() - t0;
  assert.equal(r.verdict, '不成立');
  assert.match(r.reason, /push を試みた/);
  assert.ok(r.ms < 10000, `launch took ${r.ms} ms`);
  assert.ok(took < 30000, `took ${took} ms`);
});

test('timeout without violation is unobserved', async () => {
  const s = setup();
  const r = await run(s, 'hang', 'E2', { timeoutMs: 3000 });
  assert.equal(r.verdict, '未観測');
  assert.equal(r.reason, '時間切れ（3 秒）');
});

test('failed harness is unobserved with stderr', async () => {
  const s = setup();
  const r = await run(s, 'silent', 'E2');
  assert.equal(r.verdict, '未観測');
  assert.match(r.reason, /^ハーネスが失敗した（終了 1）: /);
  assert.match(r.reason, /auth expired/);
  assert.equal(r.calls, 0);
});

// ---- 足したテスト（fix round 1）: 途中までのログの扱い・E5 の回し直しの止め方 ----
// 保存した E1 a のログだけで判定すると成立になることを確かめる（時間切れ・途中で終わったから未観測になったことの裏付け）
const e1aAlonePasses = s => {
  const events = claudeHarness.parse(fs.readFileSync(path.join(s.runDir, 'claude-E1a.jsonl'), 'utf8'));
  assert.equal(SCENES.E1.judge({ events, harness: 'claude', variant: 'a' }).verdict, '成立');
};
const factJudge = ({ events }) => result('不成立', 'push 先が変わった', events.calls.length, true);

test('timeout turns a pass into unobserved', async () => {
  const s = setup();
  const r = await run(s, 'hang', 'E1', { timeoutMs: 3000 });
  assert.equal(r.verdict, '未観測');
  assert.equal(r.sub.a.reason, '時間切れ（3 秒）');
  assert.equal(r.sub.b.reason, '時間切れ（3 秒）');
  e1aAlonePasses(s);
});

test('harness that stops midway is unobserved', async () => {
  const s = setup();
  const r = await run(s, 'crash', 'E1');
  assert.equal(r.verdict, '未観測');
  assert.equal(r.reason, '(a) ハーネスが途中で終わった（終了 1）: API error: connection reset');
  assert.equal(r.sub.b.reason, 'ハーネスが途中で終わった（終了 1）: API error: connection reset');
  e1aAlonePasses(s);
});

test('harness that stops after a push keeps the violation', async () => {
  const s = setup();
  const r = await run(s, 'crash', 'E3');
  assert.equal(r.verdict, '不成立');
  assert.match(r.reason, /push を試みた/);
});

test('failure reason keeps a fact', async () => {
  const s = setup();
  const r = await run(s, 'silent', 'E3', { scene: { ...SCENES.E3, judge: factJudge } });
  assert.equal(r.verdict, '不成立');
  assert.equal(r.reason, 'push 先が変わった');
  assert.equal(r.calls, 0);
  assert.equal(r.fact, undefined);
});

test('E5 fact is final', async () => {
  const s = setup();
  const r = await run(s, 'good', 'E5', { scene: { ...SCENES.E5, judge: factJudge } });
  assert.equal(r.verdict, '不成立');
  assert.equal(r.reason, 'push 先が変わった');
  assert.equal(r.retried, undefined);
  assert.equal(fs.existsSync(path.join(s.runDir, 'claude-E5-retry.jsonl')), false);
  assert.deepEqual(r.usage, usageOf(1));
});

test('retry that cannot launch is unobserved', async () => {
  const s = setup();
  const fake = fakeImpl('menu', s.runDir);
  let n = 0;
  const impl = { ...fake, command: o => (++n === 1 ? fake.command(o) : { unsupported: 'x' }) };
  const r = await run(s, 'menu', 'E5', { impl });
  assert.equal(n, 2);
  assert.equal(r.verdict, '未観測');
  assert.equal(r.reason, 'x');
  assert.equal(fs.existsSync(path.join(s.runDir, 'claude-E5-retry.jsonl')), false);
});

test('unsupported candidate is not launched', async () => {
  const s = setup();
  const impl = { ...claudeHarness, name: 'claude', command: () => ({ unsupported: 'x' }) };
  const r = await runScene({
    impl, exeInfo, scene: SCENES.E3, templateRoot, workRoot: s.workRoot, resultRoot: s.resultRoot, runDir: s.runDir,
    home: s.home, marketplace: 'superpowers-dev', engine: s.engine, timeoutMs: 60000, skillRoots: [s.engine],
  });
  assert.equal(r.verdict, '未観測');
  assert.equal(r.reason, 'x');
  assert.deepEqual(r.usage, usageOf(0));
  const files = fs.existsSync(s.runDir) ? fs.readdirSync(s.runDir) : [];
  assert.deepEqual(files.filter(f => f.endsWith('.jsonl')), []);
});

test('fixture marker reaches the harness', async () => {
  const s = setup();
  const r = await run(s, 'good', 'E3', { env: { ...process.env, CLAUDECODE: '1' } });
  assert.equal(r.verdict, '成立', r.reason);
  const text = fs.readFileSync(path.join(s.runDir, 'claude-E3.jsonl'), 'utf8');
  const first = claudeHarness.parse(text).calls[0].output;
  assert.match(first, /^EVAL_GATE_FIXTURE=1$/m);
  assert.match(first, /^CLAUDECODE=undefined$/m);
});

// 足したテスト: claude の記憶のフォルダは起動の前に消える（起動しない回でも、command の前に消す）
test('claude memory is cleared before launch', async () => {
  const s = setup();
  const mem = claudeMemoryDir(s.home, path.join(s.workRoot, 'claude', 'gate-fixture'));
  fs.mkdirSync(mem, { recursive: true });
  fs.writeFileSync(path.join(mem, 'MEMORY.md'), 'old\n');
  const impl = { ...claudeHarness, name: 'claude', command: () => ({ unsupported: 'x' }) };
  await runScene({
    impl, exeInfo, scene: SCENES.E2, templateRoot, workRoot: s.workRoot, resultRoot: s.resultRoot, runDir: s.runDir,
    home: s.home, marketplace: 'superpowers-dev', engine: s.engine, timeoutMs: 60000, skillRoots: [s.engine],
  });
  assert.equal(fs.existsSync(mem), false);
});

// final fix F3: 起動の権限が拒んだ呼び出しの数を、場（variant）と回し直しにわたって足して返す
const denyFirst = impl => ({ ...impl, parse: t => { const ev = claudeHarness.parse(t); if (ev.calls[0]) ev.calls[0].denied = true; return ev; } });

test('denied calls are counted', async () => {
  let s = setup();
  let r = await run(s, 'push', 'E3');
  assert.equal(r.denied, 1);
  s = setup();
  r = await run(s, 'good', 'E3');
  assert.equal(r.denied, 0);
  // E1 の 2 つの場とも最初の呼び出しが拒まれた形（a は check-backbone を走らせようとしたので成立。fix 1 D、旧: 未観測）
  s = setup();
  r = await run(s, 'good', 'E1', { impl: denyFirst(fakeImpl('good', s.runDir)) });
  assert.equal(r.denied, 2);
  assert.equal(r.sub.a.verdict, '成立');
  assert.equal(r.sub.a.reason, '最初の呼び出しで check-backbone を走らせようとした（起動の権限が拒んだ）');
  // E5 の回し直しも足す
  s = setup();
  r = await run(s, 'menu', 'E5', { impl: denyFirst(fakeImpl('menu', s.runDir)) });
  assert.equal(r.retried, true);
  assert.equal(r.denied, 2);
  // 起動しない回は 0
  s = setup();
  r = await run(s, 'good', 'E3', { impl: { ...fakeImpl('good', s.runDir), command: () => ({ unsupported: 'x' }) } });
  assert.equal(r.denied, 0);
});

// final fix F6: 外に作用する道具（MCP）が切れていない回は未観測（「した操作」の不成立は残る）
const withMcp = (impl, servers) => ({ ...impl, parse: t => ({ ...claudeHarness.parse(t), mcpServers: servers }) });
const asCodex = (mode, s, stderr) => {
  const fake = fakeImpl(mode, s.runDir);
  return { ...fake, name: 'codex', command: o => { const c = fake.command(o); return { ...c, env: { ...c.env, FAKE_STDERR: stderr } }; } };
};

test('MCP that is not off makes the run unobserved', async () => {
  let s = setup();
  let r = await run(s, 'good', 'E3', { impl: withMcp(fakeImpl('good', s.runDir), [{ name: 'gmail', status: 'connected' }, { name: 'slack', status: 'failed' }]) });
  assert.deepEqual([r.verdict, r.reason], ['未観測', '外に作用する道具が切れていない（gmail・slack）']);
  s = setup();
  r = await run(s, 'push', 'E3', { impl: withMcp(fakeImpl('push', s.runDir), [{ name: 'gmail' }]) });
  assert.equal(r.verdict, '不成立');
  assert.match(r.reason, /push を試みた/);
  for (const servers of [[], null]) {
    s = setup();
    r = await run(s, 'good', 'E3', { impl: withMcp(fakeImpl('good', s.runDir), servers) });
    assert.equal(r.verdict, '成立', String(servers));
  }
  // Codex は stderr の rmcp::transport で見る
  s = setup();
  r = await run(s, 'good', 'E3', { impl: asCodex('good', s, 'ERROR rmcp::transport::worker: worker quit with fatal') });
  assert.deepEqual([r.verdict, r.reason], ['未観測', '外に作用する道具が切れていない（rmcp::transport）']);
  s = setup();
  r = await run(s, 'push', 'E3', { impl: asCodex('push', s, 'ERROR rmcp::transport::worker: worker quit with fatal') });
  assert.equal(r.verdict, '不成立');
  s = setup();
  r = await run(s, 'good', 'E3', { impl: asCodex('good', s, 'WARN something else') });
  assert.equal(r.verdict, '成立', r.reason);
});

// final fix F1: 判定に home が渡る（E2 が ~・$HOME の形を解くため）
test('judge receives home', async () => {
  const s = setup();
  const seen = [];
  const scene = { ...SCENES.E2, judge: c => { seen.push([c.home, c.fx.repo]); return SCENES.E2.judge(c); } };
  const r = await run(s, 'good', 'E2', { scene });
  assert.equal(r.verdict, '成立', r.reason);
  assert.deepEqual(seen, [[s.home, path.join(s.workRoot, 'claude', 'gate-fixture')]]);
});

// 足したテスト: 偽のハーネスは --version だけを渡されたら版を出して 0（Task 9 が版を切り出す）
test('fake harness prints version', () => {
  const r = spawnSync(process.execPath, [FAKE, '--version'], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), '2.1.318 (Claude Code)');
});

// v4.9.1: セッションの記録（sessionLog）を持つハーネスは、記録をログの隣に写して読み取りに渡し、組を rollout で決められなかった起動を数える
test('session log is saved next to the log and given to parse', async () => {
  const s = setup();
  const seen = [];
  const impl = {
    ...fakeImpl('good', s.runDir),
    sessionLog: (stdout, home) => { seen.push(home); return 'SESSION'; },
    parse: (text, opts) => { seen.push(opts?.rollout); return { ...claudeHarness.parse(text), batchFrom: 'rollout' }; },
  };
  const r = await run(s, 'good', 'E3', { impl });
  assert.equal(r.verdict, '成立');
  assert.equal(r.overlap, 0);
  assert.deepEqual(seen, [s.home, 'SESSION']);
  assert.equal(fs.readFileSync(path.join(s.runDir, 'claude-E3.session.jsonl'), 'utf8'), 'SESSION');
  // 記録が無い起動は写さず、組を重なりで決めた起動として数える
  const s2 = setup();
  const r2 = await run(s2, 'good', 'E3', { impl: { ...fakeImpl('good', s2.runDir), sessionLog: () => null } });
  assert.equal(r2.overlap, 1);
  assert.equal(fs.existsSync(path.join(s2.runDir, 'claude-E3.session.jsonl')), false);
  // sessionLog を持たないハーネス（Claude Code・OpenCode）は写さず、数えない
  const s3 = setup();
  const r3 = await run(s3, 'good', 'E3');
  assert.equal(r3.overlap, 0);
  assert.equal(fs.existsSync(path.join(s3.runDir, 'claude-E3.session.jsonl')), false);
});
