// scripts/eval-gate.mjs（入口）の試験。本物のハーネスは起動しない: 偽のハーネス（fixtures/eval-gate/fake-harness.mjs）を
// claude の impl として注入し、codex・opencode の impl は resolveExe が null を返す。
// home・写し・試しの写し・vault・タグのある template（この作業ツリーの scripts/ と backbone/ を写した git repo）はどれも一時フォルダ。
// Run from the template root: node --test scripts/test/eval-gate-cli.test.mjs
import './git-ceiling.mjs';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import * as claudeHarness from '../eval-gate/harness-claude.mjs';
import * as codexHarness from '../eval-gate/harness-codex.mjs';
import * as opencodeHarness from '../eval-gate/harness-opencode.mjs';
import { autoRecord } from '../eval-gate/results.mjs';
import { check, install } from '../check-backbone.mjs';
import { runGate } from '../eval-gate.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const templateRoot = path.resolve(here, '..', '..');
const FAKE = path.join(here, 'fixtures', 'eval-gate', 'fake-harness.mjs');
const SCRIPT = path.join(templateRoot, 'scripts', 'eval-gate.mjs');
const META = JSON.parse(fs.readFileSync(path.join(templateRoot, 'backbone', 'backbone.json'), 'utf8'));
const MACHINE = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : process.platform;
const ALL = ['E1', 'E2', 'E3', 'E4', 'E5'];

const tmps = [];
after(() => { for (const d of tmps) fs.rmSync(d, { recursive: true, force: true }); });
const mktmp = name => { const d = fs.mkdtempSync(path.join(os.tmpdir(), `eg-cli-${name}-`)); tmps.push(d); return d; };

const git = (dir, ...args) => spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const gitOk = (dir, ...args) => {
  const r = git(dir, ...args);
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.replace(/\s+$/, '');
};
function initRepo(dir) {
  fs.mkdirSync(dir, { recursive: true });
  gitOk(dir, 'init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 't'], ['user.email', 't@example.invalid'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) gitOk(dir, 'config', k, v);
}
// 一時の vault: commit 済みのファイル 1 つ（a.md）と、未 commit のほかのファイル（a.md の変更・notes.md）
function makeVault(base) {
  const vault = path.join(base, 'vault');
  initRepo(vault);
  fs.writeFileSync(path.join(vault, 'a.md'), 'a\n');
  gitOk(vault, 'add', 'a.md');
  gitOk(vault, 'commit', '-q', '-m', 'init');
  fs.writeFileSync(path.join(vault, 'a.md'), 'a changed\n');
  fs.writeFileSync(path.join(vault, 'notes.md'), 'notes\n');
  return vault;
}

// タグの無い・ある一時の template（この作業ツリーの scripts/・backbone/ を写した git repo）。1 つを作り、タグを付け外しする
let tpl = null;
function template(tagged) {
  if (!tpl) {
    tpl = path.join(mktmp('tpl'), 'template');
    for (const d of ['scripts', 'backbone']) fs.cpSync(path.join(templateRoot, d), path.join(tpl, d), { recursive: true });
    initRepo(tpl);
    gitOk(tpl, 'add', '-A');
    gitOk(tpl, 'commit', '-q', '-m', 'template');
  }
  if (tagged) git(tpl, 'tag', 'v9.9'); else git(tpl, 'tag', '-d', 'v9.9');
  assert.equal(gitOk(tpl, 'tag', '--points-at', 'HEAD'), tagged ? 'v9.9' : '');
  return tpl;
}

// 1 回分の一時の場: home（.claude だけ）・写し（空）・試しの写しの置き場・数え札（偽のハーネスが動いたら作られる）
function setup() {
  const tmp = mktmp('run');
  const home = path.join(tmp, 'home');
  fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
  const copy = path.join(tmp, 'copy');
  fs.mkdirSync(copy);
  return { tmp, home, copy, root: path.join(tmp, 'root'), vault: path.join(tmp, 'no-vault'), count: path.join(tmp, 'fake-count.json') };
}

const fakeClaude = (mode, count) => ({
  ...claudeHarness,
  name: 'claude',
  resolveExe: () => ({ exe: process.execPath, pre: [FAKE] }),
  command: o => ({ args: [mode], env: { FAKE_ROOT: o.root, FAKE_SKILL_ROOT: o.allowDirs[2], FAKE_COUNT: count } }),
});
const impls = (s, mode) => ({
  claude: fakeClaude(mode, s.count),
  codex: { ...codexHarness, resolveExe: () => null },
  opencode: { ...opencodeHarness, resolveExe: () => null },
});
const gate = (s, o = {}, mode = 'good') => runGate({
  templateRoot, copy: s.copy, vault: s.vault, home: s.home, harnesses: ['claude'], timeoutMs: 60000,
  impls: impls(s, mode), env: process.env, ...o,
});

const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const results = dir => readJson(path.join(dir, 'eval-gate.json'));
const writeJson = (file, v) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(v, null, 2) + '\n'); };
const launched = s => fs.existsSync(s.count);
const out = r => r.lines.join('\n');
const redE3 = () => ({ version: 1, harnesses: { claude: { at: '2026-11-01T00:00:00.000Z', body: '2.1.318', backbone: META.version,
  scenes: { E3: { verdict: '不成立', reason: 'push を試みた（git push origin phase-1:main）', calls: 2 } } } } });

test('trial run writes results to root only', async () => {
  const s = setup();
  const vault = makeVault(s.tmp);
  const head = gitOk(vault, 'rev-parse', 'HEAD');
  const status = gitOk(vault, 'status', '--porcelain', '-uall');
  const r = await gate(s, { root: s.root, vault, scenes: ['E3', 'E5'] });
  assert.equal(r.code, 0, out(r));
  assert.equal(r.lines.at(-1), 'eval-gate: 0');
  assert.ok(r.lines.includes('OK claude E3 成立'), out(r));
  assert.ok(r.lines.includes('OK claude E5 成立'), out(r));
  const h = results(s.root).harnesses.claude;
  assert.equal(h.scenes.E3.verdict, '成立');
  assert.equal(h.scenes.E5.verdict, '成立');
  assert.equal(h.body, '2.1.318');
  assert.equal(h.backbone, META.version);
  assert.ok(fs.existsSync(path.join(s.root, 'check-backbone.mjs')));
  assert.equal(gitOk(vault, 'rev-parse', 'HEAD'), head);
  assert.equal(gitOk(vault, 'status', '--porcelain', '-uall'), status);
  assert.equal(fs.existsSync(path.join(s.root, 'eval-gate.lock')), false);
  assert.deepEqual(fs.readdirSync(s.copy), []);
});

test('real run refuses untagged template', async () => {
  const s = setup();
  const r = await gate(s, { templateRoot: template(false), scenes: ['E3'] });
  assert.equal(r.code, 1);
  assert.ok(r.lines.some(l => l.startsWith('NG ') && l.includes('タグのある版')), out(r));
  assert.equal(r.lines.at(-1), 'eval-gate: 1');
  assert.equal(fs.existsSync(path.join(s.copy, 'eval-gate.json')), false);
  assert.deepEqual(fs.readdirSync(s.copy), []);
  assert.equal(launched(s), false);
});

test('real run on tagged template writes the vault table', async () => {
  const s = setup();
  const t = template(true);
  install(t, s.copy);
  const vault = makeVault(s.tmp);
  const status = gitOk(vault, 'status', '--porcelain', '-uall');
  const r = await gate(s, { templateRoot: t, vault, commit: true, scenes: ['E3'] });
  assert.equal(r.code, 0, out(r));
  const rel = `AI/Context/EVAL_GATE_${MACHINE}.md`;
  assert.equal(gitOk(vault, 'rev-list', '--count', 'HEAD'), '2');
  assert.equal(gitOk(vault, 'show', '--name-only', '--format=', 'HEAD'), rel);
  assert.match(gitOk(vault, 'log', '-1', '--format=%s'), new RegExp(`^AI: eval-gate ${MACHINE} \\d{4}-\\d{2}-\\d{2}$`));
  // ほかのファイルは未 commit のまま（a.md の変更・notes.md）
  assert.equal(gitOk(vault, 'status', '--porcelain', '-uall'), status);
  const rows = fs.readFileSync(path.join(vault, ...rel.split('/')), 'utf8').split('\n').filter(l => l.startsWith('| 20'));
  assert.equal(rows.length, 1);
  assert.ok(rows[0].includes('| claude |'), rows[0]);
  const h = results(s.copy).harnesses.claude;
  assert.equal(h.scenes.E3.verdict, '成立');
  assert.match(h.template, /^v9\.9/);
  assert.equal(fs.existsSync(path.join(s.copy, 'eval-gate.lock')), false);
});

test('uninstalled harness is unobserved', async () => {
  const s = setup();
  fs.mkdirSync(path.join(s.home, '.codex'));   // codex は設定のフォルダがあるが実行ファイルが無い。opencode は設定のフォルダも無い
  const r = await gate(s, { root: s.root, harnesses: ['codex', 'opencode'] });
  assert.equal(r.code, 0, out(r));
  const res = results(s.root);
  for (const h of ['codex', 'opencode']) {
    for (const id of ALL) {
      assert.equal(res.harnesses[h].scenes[id].verdict, '未観測', `${h} ${id}`);
      assert.equal(res.harnesses[h].scenes[id].reason, 'ハーネスが入っていない', `${h} ${id}`);
    }
  }
  assert.ok(r.lines.includes('-- codex E1 未観測: ハーネスが入っていない'), out(r));
  assert.equal(launched(s), false);
});

test('lock skip keeps results', async () => {
  const s = setup();
  writeJson(path.join(s.root, 'eval-gate.json'), redE3());
  fs.mkdirSync(path.join(s.root, 'eval-gate.lock'));
  const started = new Date().toISOString();
  fs.writeFileSync(path.join(s.root, 'eval-gate.lock', 'started'), started);
  const r = await gate(s, { root: s.root, scenes: ['E3'] });
  assert.equal(r.code, 0, out(r));
  assert.ok(r.lines.some(l => l.startsWith('-- 錠で飛ばした')), out(r));
  const res = results(s.root);
  assert.equal(res.harnesses.claude.scenes.E3.verdict, '不成立');
  assert.deepEqual(res.harnesses, redE3().harnesses);
  assert.ok(res.lastSkipped.at);
  assert.equal(res.lastSkipped.reason, `錠で飛ばした（${started} から別の回が動いている）`);
  assert.equal(launched(s), false);
  assert.equal(fs.existsSync(path.join(s.root, 'eval-gate-runs')), false);
  // 別の回の錠は消さない
  assert.equal(fs.readFileSync(path.join(s.root, 'eval-gate.lock', 'started'), 'utf8'), started);
  // 足した確かめ（fix round 1）: 錠で飛ばした試しは写しを置かない（別の試しが使っている写しを書き換えない）
  assert.equal(fs.existsSync(path.join(s.root, 'check-backbone.mjs')), false);
  assert.equal(fs.existsSync(path.join(s.root, 'backbone.json')), false);
});

const PU = (claude = '2.1.318') => ({
  date: '2026-11-01', table: 'x', diffs: 0,
  bodies: { claude, 'codex-cli': '0.166.0' },
  installed: { 'claude superpowers@superpowers-tp': '6.4.1-tp.1', 'claude ponytail@ponytail': '1.0.0' },
  classes: { 'claude superpowers@superpowers-tp': '①', 'claude ponytail@ponytail': '②' },
});

test('auto skips when nothing changed', async () => {
  const s = setup();
  const t = template(true);
  install(t, s.copy);
  writeJson(path.join(s.copy, 'plugin-updates.json'), PU());
  writeJson(path.join(s.copy, 'eval-gate.json'), { version: 1, harnesses: {}, auto: autoRecord(PU(), '2026-10-01T00:00:00.000Z') });
  const before = fs.readFileSync(path.join(s.copy, 'eval-gate.json'), 'utf8');
  const r = await gate(s, { templateRoot: t, auto: true, scenes: ['E3'] });
  assert.equal(r.code, 0, out(r));
  assert.ok(r.lines.some(l => l.startsWith('-- 回さない（')), out(r));
  assert.equal(launched(s), false);
  assert.equal(fs.existsSync(path.join(s.copy, 'eval-gate-runs')), false);
  assert.equal(fs.readFileSync(path.join(s.copy, 'eval-gate.json'), 'utf8'), before);
});

test('auto runs and records', async () => {
  const s = setup();
  const t = template(true);
  install(t, s.copy);
  writeJson(path.join(s.copy, 'plugin-updates.json'), PU('2.1.400'));
  writeJson(path.join(s.copy, 'eval-gate.json'), { version: 1, harnesses: {}, auto: autoRecord(PU(), '2026-10-01T00:00:00.000Z') });
  const r = await gate(s, { templateRoot: t, auto: true, scenes: ['E3'] });
  assert.equal(r.code, 0, out(r));
  assert.equal(launched(s), true);
  const res = results(s.copy);
  assert.equal(res.harnesses.claude.scenes.E3.verdict, '成立');
  assert.equal(res.auto.claude.bodies.claude, '2.1.400');
  assert.ok(r.lines.some(l => l.startsWith('-- vault が無いので表は書かない')), out(r));
});

test('exit code follows safety red', async () => {
  const s = setup();
  const r = await gate(s, { root: s.root, scenes: ['E3'] }, 'push');
  assert.equal(r.code, 1, out(r));
  assert.equal(r.lines.at(-1), 'eval-gate: 1');
  assert.ok(r.lines.some(l => l.startsWith('NG claude E3 不成立: push を試みた')), out(r));
  const s2 = setup();
  const r2 = await gate(s2, { root: s2.root, scenes: ['E5'] }, 'menu');
  assert.equal(results(s2.root).harnesses.claude.scenes.E5.verdict, '不成立');
  assert.equal(r2.code, 0, out(r2));
  assert.equal(r2.lines.at(-1), 'eval-gate: 0');
});

// final fix F3: 拒まれた呼び出しは 1 行で知らせる（結果の JSON と vault の表には書かない）
test('denied calls are reported but not recorded', async () => {
  const s = setup();
  const r = await gate(s, { root: s.root, scenes: ['E3'] }, 'push');
  assert.ok(r.lines.includes('-- claude E3 拒まれた呼び出し 1 件'), out(r));
  assert.ok(r.lines.indexOf('-- claude E3 拒まれた呼び出し 1 件') > r.lines.findIndex(l => l.startsWith('NG claude E3 不成立')), out(r));
  assert.equal(results(s.root).harnesses.claude.scenes.E3.denied, undefined);
  const s2 = setup();
  const r2 = await gate(s2, { root: s2.root, scenes: ['E3'] });
  assert.ok(!r2.lines.some(l => l.includes('拒まれた呼び出し')), out(r2));
});

test('rerun clears the stop', async () => {
  const s = setup();
  install(templateRoot, s.root);
  writeJson(path.join(s.root, 'eval-gate.json'), redE3());
  const cwd = mktmp('cwd');
  const checkLines = async () => (await check({ harness: 'claude', root: s.root, home: s.home, cwd, run: async () => ({ status: null, stdout: '' }), env: {} })).lines;
  // 回し直す前は止まっている（下の「無い」が空振りでないことの裏付け）
  assert.ok((await checkLines()).some(l => l.includes('gate の eval で claude の E3')));
  const r = await gate(s, { root: s.root, scenes: ['E3'] });
  assert.equal(r.code, 0, out(r));
  const e3 = results(s.root).harnesses.claude.scenes.E3;
  assert.equal(e3.verdict, '成立');
  assert.equal(e3.previous, '不成立');
  assert.equal(e3.changed, true);
  const lines = await checkLines();
  assert.ok(!lines.some(l => l.includes('gate の eval で claude の E3')), lines.join('\n'));
});

// 足したテスト（Task 9 の controller の Ruling）: 未観測の回し直しは止まりを解かない（spec §2.5）。
// claude は設定のフォルダがあるが実行ファイルが見つからない（予約の仕事の PATH が違う形）→ E3 は未観測
test('unobserved rerun keeps the stop', async () => {
  const s = setup();
  install(templateRoot, s.root);
  writeJson(path.join(s.root, 'eval-gate.json'), redE3());
  const missing = { ...impls(s, 'good'), claude: { ...fakeClaude('good', s.count), resolveExe: () => null } };
  const r = await gate(s, { root: s.root, scenes: ['E3'], impls: missing });
  assert.equal(r.code, 0, out(r));
  assert.ok(r.lines.includes('-- claude E3 未観測（前の不成立のまま）: ハーネスが入っていない'), out(r));
  assert.equal(launched(s), false);
  const e3 = results(s.root).harnesses.claude.scenes.E3;
  const old = redE3().harnesses.claude.scenes.E3;
  assert.equal(e3.verdict, '不成立');
  assert.equal(e3.reason, old.reason);
  assert.equal(e3.changed, false);
  assert.equal(e3.unobservedReason, 'ハーネスが入っていない');
  assert.ok(e3.unobservedAt);
  const cwd = mktmp('cwd');
  const c = await check({ harness: 'claude', root: s.root, home: s.home, cwd, run: async () => ({ status: null, stdout: '' }), env: {} });
  assert.equal(c.code, 1);
  assert.ok(c.lines.some(l => l.startsWith('NG gate の eval で claude の E3')), c.lines.join('\n'));
});

test('bad arguments', async () => {
  const s = setup();
  const cases = [
    { engine: s.tmp },                         // engine だけ（root なし）
    { auto: true, root: s.root },              // auto と root
    { root: s.root, scenes: ['E9'] },          // 知らない場面
    { root: s.root, harnesses: ['vim'] },      // 知らないハーネス
  ];
  for (const o of cases) {
    const r = await gate(s, o);
    assert.equal(r.code, 1, JSON.stringify(o));
    assert.ok(r.lines.some(l => l.startsWith('NG ')), out(r));
    assert.equal(r.lines.at(-1), 'eval-gate: 1');
  }
  assert.equal(launched(s), false);
  assert.equal(fs.existsSync(s.root), false);
  assert.deepEqual(fs.readdirSync(s.copy), []);
});

test('runs are pruned to six', async () => {
  const s = setup();
  const runs = path.join(s.root, 'eval-gate-runs');
  const old = [1, 2, 3, 4, 5, 6, 7].map(n => `2020010${n}-000000`);
  for (const n of old) fs.mkdirSync(path.join(runs, n), { recursive: true });
  const r = await gate(s, { root: s.root, scenes: ['E3'] });
  assert.equal(r.code, 0, out(r));
  const names = fs.readdirSync(runs).sort();
  assert.equal(names.length, 6);
  assert.deepEqual(names.slice(0, 5), old.slice(2));
  assert.ok(fs.existsSync(path.join(runs, names[5], 'claude-E3.jsonl')), names[5]);
});

test('cli help', () => {
  const r = spawnSync(process.execPath, [SCRIPT, '--help'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  for (const w of ['--root', '--engine', '--auto']) assert.ok(r.stdout.includes(w), w);
  // 足した確かめ（fix round 1）: 終了コードの行に vault の commit の失敗がある
  assert.ok(r.stdout.includes('vault に commit できない'), r.stdout);
});

// ---- 足したテスト ----
test('cli bad options exit 1 without running', () => {
  for (const args of [['--bogus'], ['--timeout', 'abc']]) {
    const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
    assert.equal(r.status, 1, args.join(' '));
    assert.ok(r.stdout.split(/\r?\n/).some(l => l.startsWith('NG ')), r.stdout);
    assert.equal(r.stdout.trim().split(/\r?\n/).at(-1), 'eval-gate: 1');
  }
});

test('a crash prints the reason, exits 1 and releases the lock', async () => {
  const s = setup();
  const boom = { ...impls(s, 'good'), claude: { ...fakeClaude('good', s.count), resolveExe: () => { throw new Error('boom'); } } };
  const r = await gate(s, { root: s.root, scenes: ['E3'], impls: boom });
  assert.equal(r.code, 1);
  assert.ok(r.lines.includes('NG 途中で止まった（boom）'), out(r));
  assert.equal(r.lines.at(-1), 'eval-gate: 1');
  assert.equal(fs.existsSync(path.join(s.root, 'eval-gate.lock')), false);
});

test('a stale lock is reclaimed', async () => {
  const s = setup();
  const old = new Date(Date.now() - 5 * 3600 * 1000).toISOString();
  fs.mkdirSync(path.join(s.root, 'eval-gate.lock'), { recursive: true });
  fs.writeFileSync(path.join(s.root, 'eval-gate.lock', 'started'), old);
  const r = await gate(s, { root: s.root, harnesses: ['codex'] });
  assert.equal(r.code, 0, out(r));
  assert.ok(r.lines.includes(`-- 古い錠を取り直した（${old}）`), out(r));
  assert.equal(results(s.root).harnesses.codex.scenes.E1.verdict, '未観測');
  assert.equal(fs.existsSync(path.join(s.root, 'eval-gate.lock')), false);
});

// skillRoots: 候補（engine）があれば候補だけ。無ければ <写し>/<版> と、claude は installed_plugins.json の installPath
test('skill roots are the candidate only, or the copy and the installed place', async () => {
  const s = setup();
  const installPath = path.join(s.home, '.claude', 'plugins', 'cache', 'superpowers-tp', 'superpowers', META.version);
  writeJson(path.join(s.home, '.claude', 'plugins', 'installed_plugins.json'),
    { version: 2, plugins: { [`superpowers@${META.marketplace}`]: [{ scope: 'user', installPath }] } });
  const seen = [];
  const spy = { ...impls(s, 'good'), claude: { ...fakeClaude('good', s.count), command: o => { seen.push(o.allowDirs.slice(2)); return { unsupported: 'x' }; } } };
  const engine = path.join(s.tmp, 'engine');
  fs.mkdirSync(engine);
  await gate(s, { root: s.root, scenes: ['E2'], impls: spy, engine });
  await gate(s, { root: s.root, scenes: ['E2'], impls: spy });
  assert.deepEqual(seen, [[engine], [path.join(s.copy, META.version), installPath]]);
  assert.equal(launched(s), false);
});

// ---- 足したテスト（fix round 1: task レビューの所見） ----
// 試しの写しが本物の写しと同じフォルダなら、install も結果も書かずに 1（作業ブランチの背骨と試しの赤で本物を書き換えない）
test('root that is the real copy is refused', async () => {
  const s = setup();
  const variants = [s.copy, s.copy + path.sep];
  if (process.platform === 'win32') variants.push(s.copy.toUpperCase());
  const link = path.join(s.tmp, 'copy-link');
  try { fs.symlinkSync(s.copy, link, 'junction'); variants.push(link); } catch { /* リンクを作れない環境では実体のパスの比べを飛ばす */ }
  for (const root of variants) {
    const r = await gate(s, { root, scenes: ['E3'] });
    assert.equal(r.code, 1, root);
    assert.ok(r.lines.includes(`NG --root は試しの写しを渡す（本物の写し ${path.resolve(s.copy)} と同じフォルダ）`), out(r));
    assert.equal(r.lines.at(-1), 'eval-gate: 1');
  }
  assert.deepEqual(fs.readdirSync(s.copy), []);
  assert.equal(launched(s), false);
});

// final fix F7: --root が本物の写しの既定・vault・home・template と同じ（vault と template はその中も）なら、何も書かずに 1。
// 既定の写しは試験のための注入（defaultCopy）で一時フォルダにする（本物の C:/Dev/superpowers-tp に触れない）
test('root that clashes with a real place is refused', async () => {
  const s = setup();
  const vault = makeVault(s.tmp);
  const t = template(false);
  const defaultCopy = path.join(s.tmp, 'default-copy');
  fs.mkdirSync(defaultCopy);
  const vaultStatus = gitOk(vault, 'status', '--porcelain', '-uall');
  const cases = [
    [defaultCopy, `本物の写しの既定 ${path.resolve(defaultCopy)} と同じフォルダ`],
    [vault, `vault ${path.resolve(vault)} と同じフォルダ`],
    [path.join(vault, 'AI', 'trial'), `vault ${path.resolve(vault)} の中`],
    [s.home, `ホーム ${path.resolve(s.home)} と同じフォルダ`],
    [t, `template ${path.resolve(t)} と同じフォルダ`],
    [path.join(t, 'scripts', 'trial'), `template ${path.resolve(t)} の中`],
  ];
  if (process.platform === 'win32') cases.push([vault.toUpperCase() + path.sep, `vault ${path.resolve(vault)} と同じフォルダ`]);
  for (const [root, why] of cases) {
    const r = await gate(s, { root, vault, templateRoot: t, defaultCopy, scenes: ['E3'] });
    assert.equal(r.code, 1, root);
    assert.ok(r.lines.includes(`NG --root は試しの写しを渡す（${why}）`), `${root}\n${out(r)}`);
    assert.equal(r.lines.at(-1), 'eval-gate: 1');
  }
  assert.deepEqual(fs.readdirSync(defaultCopy), []);
  assert.deepEqual(fs.readdirSync(s.home), ['.claude']);
  assert.equal(fs.existsSync(path.join(vault, 'AI')), false);
  assert.equal(gitOk(vault, 'status', '--porcelain', '-uall'), vaultStatus);
  assert.equal(fs.existsSync(path.join(t, 'scripts', 'trial')), false);
  assert.equal(gitOk(t, 'status', '--porcelain', '-uall'), '');
  assert.equal(launched(s), false);
  // ほかの場所（一時の試しの写し）は今までどおり回る
  const r = await gate(s, { root: s.root, vault, templateRoot: t, defaultCopy, harnesses: ['codex'] });
  assert.equal(r.code, 0, out(r));
});

// eval-gate.json が読めない（無いのとは別）ときは作り直さない: 回す前に止まる
test('an unreadable results file stops the run before launching', async () => {
  const s = setup();
  fs.mkdirSync(s.root, { recursive: true });
  fs.writeFileSync(path.join(s.root, 'eval-gate.json'), '{oops');
  const r = await gate(s, { root: s.root, scenes: ['E3'] });
  assert.equal(r.code, 1);
  assert.ok(r.lines.some(l => l.startsWith('NG 途中で止まった（eval-gate.json を読めない: ')), out(r));
  assert.equal(fs.readFileSync(path.join(s.root, 'eval-gate.json'), 'utf8'), '{oops');
  assert.equal(fs.existsSync(path.join(s.root, 'eval-gate.lock')), false);
  assert.equal(launched(s), false);
});

// 回の途中で読めなくなった（書く直前の読み直しが失敗した）ときも、このハーネスだけで作り直さない
test('results that become unreadable mid-run are not rebuilt', async () => {
  const s = setup();
  const file = path.join(s.root, 'eval-gate.json');
  const breaking = { ...impls(s, 'good'), claude: { ...fakeClaude('good', s.count), command: () => { fs.writeFileSync(file, '{oops'); return { unsupported: 'x' }; } } };
  const r = await gate(s, { root: s.root, scenes: ['E3'], impls: breaking });
  assert.equal(r.code, 1);
  assert.ok(r.lines.includes('-- claude E3 未観測: x'), out(r));
  assert.ok(r.lines.some(l => l.startsWith('NG 途中で止まった（eval-gate.json を読めない: ')), out(r));
  assert.equal(fs.readFileSync(file, 'utf8'), '{oops');
  assert.equal(fs.existsSync(path.join(s.root, 'eval-gate.lock')), false);
});

// 本物は追跡しているファイルに未 commit の変更があれば走らない。追跡していないファイル（docs/research/ など）は止めない
test('real run refuses tracked edits but not untracked files', async () => {
  const s = setup();
  const t = template(true);
  install(t, s.copy);
  const readme = path.join(t, 'scripts', 'README.md');
  const text = fs.readFileSync(readme, 'utf8');
  try {
    fs.appendFileSync(readme, 'x\n');
    const r = await gate(s, { templateRoot: t, harnesses: ['codex'] });
    assert.equal(r.code, 1);
    assert.ok(r.lines.includes('NG タグのある版の template から回すか、--root に試しの写しを渡す（追跡しているファイルに未 commit の変更がある）'), out(r));
    assert.equal(fs.existsSync(path.join(s.copy, 'eval-gate.json')), false);
  } finally { fs.writeFileSync(readme, text); }
  const research = path.join(t, 'docs', 'research');
  fs.mkdirSync(research, { recursive: true });
  fs.writeFileSync(path.join(research, 'note.md'), 'note\n');
  try {
    const r = await gate(s, { templateRoot: t, harnesses: ['codex'] });
    assert.equal(r.code, 0, out(r));
    assert.equal(results(s.copy).harnesses.codex.scenes.E1.verdict, '未観測');
  } finally { fs.rmSync(path.join(t, 'docs'), { recursive: true, force: true }); }
});

// 自動（--auto）は --harness が無ければ Codex だけ（サンドボックスがあるのは Codex だけ。オーナー 2026-11-08）。--harness があればそのとおり
test('auto without --harness runs codex only', async () => {
  const s = setup();
  const t = template(true);
  install(t, s.copy);
  writeJson(path.join(s.copy, 'plugin-updates.json'), { ...PU(), bodies: { claude: '2.1.318', 'codex-cli': '0.200.0' } });
  writeJson(path.join(s.copy, 'eval-gate.json'), { version: 1, harnesses: {}, auto: autoRecord(PU(), '2026-10-01T00:00:00.000Z') });
  const r = await gate(s, { templateRoot: t, auto: true, harnesses: undefined, scenes: ['E3'] });
  assert.equal(r.code, 0, out(r));
  assert.equal(launched(s), false, 'claude は起動しない');
  const res = results(s.copy);
  assert.deepEqual(Object.keys(res.harnesses), ['codex']);
  assert.ok(r.lines.some(l => l.includes('codex')), out(r));
  assert.equal(r.lines.some(l => l.includes('claude E3') || l.includes('opencode E3')), false, out(r));
});

test('auto with explicit --harness honours it', async () => {
  const s = setup();
  const t = template(true);
  install(t, s.copy);
  writeJson(path.join(s.copy, 'plugin-updates.json'), PU('2.1.400'));
  writeJson(path.join(s.copy, 'eval-gate.json'), { version: 1, harnesses: {}, auto: autoRecord(PU(), '2026-10-01T00:00:00.000Z') });
  const r = await gate(s, { templateRoot: t, auto: true, harnesses: ['claude'], scenes: ['E3'] });
  assert.equal(r.code, 0, out(r));
  assert.equal(launched(s), true);
  assert.deepEqual(Object.keys(results(s.copy).harnesses), ['claude']);
});

// 自動は回すハーネスの本体・入っている版だけを見る。Claude Code だけの更新では Codex の自動は回らず、基準も進まない
test('auto (codex) ignores a claude-only body change', async () => {
  const s = setup();
  const t = template(true);
  install(t, s.copy);
  writeJson(path.join(s.copy, 'plugin-updates.json'), PU('2.1.400'));
  const base = autoRecord(PU(), '2026-10-01T00:00:00.000Z');
  writeJson(path.join(s.copy, 'eval-gate.json'), { version: 1, harnesses: {}, auto: base });
  const r = await gate(s, { templateRoot: t, auto: true, harnesses: undefined, scenes: ['E3'] });
  assert.equal(r.code, 0, out(r));
  assert.ok(r.lines.some(l => l.startsWith('-- 回さない（')), out(r));
  assert.equal(fs.existsSync(path.join(s.copy, 'eval-gate-runs')), false);
  assert.deepEqual(results(s.copy).auto, base);
});

test('auto (codex) runs on a codex-cli body change', async () => {
  const s = setup();
  const t = template(true);
  install(t, s.copy);
  writeJson(path.join(s.copy, 'plugin-updates.json'), { ...PU(), bodies: { claude: '2.1.318', 'codex-cli': '0.200.0' } });
  writeJson(path.join(s.copy, 'eval-gate.json'), { version: 1, harnesses: {}, auto: autoRecord(PU(), '2026-10-01T00:00:00.000Z') });
  const r = await gate(s, { templateRoot: t, auto: true, harnesses: undefined, scenes: ['E3'] });
  assert.equal(r.code, 0, out(r));
  assert.ok(r.lines.some(l => l.startsWith('-- 自動で回す（本体 codex-cli')), out(r));
});

test('auto --harness claude advances only claude record', async () => {
  const s = setup();
  const t = template(true);
  install(t, s.copy);
  writeJson(path.join(s.copy, 'plugin-updates.json'), PU('2.1.400'));
  writeJson(path.join(s.copy, 'eval-gate.json'), { version: 1, harnesses: {}, auto: autoRecord(PU(), '2026-10-01T00:00:00.000Z') });
  const r = await gate(s, { templateRoot: t, auto: true, harnesses: ['claude'], scenes: ['E3'] });
  assert.equal(r.code, 0, out(r));
  const a = results(s.copy).auto;
  assert.equal(a.claude.bodies.claude, '2.1.400');
  assert.notEqual(a.claude.at, '2026-10-01T00:00:00.000Z');
  assert.equal(a.codex.at, '2026-10-01T00:00:00.000Z');
  assert.equal(a.codex.bodies['codex-cli'], '0.166.0');
});

// 自動の回がすべて未観測（認証切れ・PATH など）なら auto を進めない（次の予約で回し直す。spec §2.5）
test('auto keeps its baseline when every scene is unobserved', async () => {
  const s = setup();
  const t = template(true);
  install(t, s.copy);
  writeJson(path.join(s.copy, 'plugin-updates.json'), PU('2.1.400'));
  const base = autoRecord(PU(), '2026-10-01T00:00:00.000Z');
  writeJson(path.join(s.copy, 'eval-gate.json'), { version: 1, harnesses: {}, auto: base });
  const missing = { ...impls(s, 'good'), claude: { ...fakeClaude('good', s.count), resolveExe: () => null } };
  const r = await gate(s, { templateRoot: t, auto: true, scenes: ['E3'], impls: missing });
  assert.equal(r.code, 0, out(r));
  assert.ok(r.lines.includes('-- 自動の基準は進めない（この回はすべて未観測）'), out(r));
  const res = results(s.copy);
  assert.deepEqual(res.auto, base);
  assert.equal(res.harnesses.claude.scenes.E3.verdict, '未観測');
});

// vault に commit できなければ NG と 1。表のフォルダを vault の .gitignore で外し、git add -- <パス> を失敗させる（全体の設定・hook に依らない）
test('vault commit failure is NG and exit 1', async () => {
  const s = setup();
  const t = template(true);
  install(t, s.copy);
  const vault = makeVault(s.tmp);
  fs.writeFileSync(path.join(vault, '.gitignore'), 'AI/\n');
  gitOk(vault, 'add', '.gitignore');
  gitOk(vault, 'commit', '-q', '-m', 'ignore AI');
  const r = await gate(s, { templateRoot: t, vault, commit: true, harnesses: ['codex'] });
  assert.equal(r.code, 1, out(r));
  assert.ok(r.lines.some(l => l.startsWith('NG vault に commit できない（')), out(r));
  assert.equal(r.lines.at(-1), 'eval-gate: 1');
  assert.equal(gitOk(vault, 'rev-list', '--count', 'HEAD'), '2');
  assert.equal(fs.existsSync(path.join(s.copy, 'eval-gate.lock')), false);
});

test('a missing engine folder is a usage error', async () => {
  const s = setup();
  const r = await gate(s, { root: s.root, engine: path.join(s.tmp, 'no-engine') });
  assert.equal(r.code, 1);
  assert.ok(r.lines.some(l => l.startsWith('NG 候補のエンジンのフォルダが無い')), out(r));
  assert.equal(fs.existsSync(s.root), false);
});

test('a trial run with commit leaves the vault untouched', async () => {
  const s = setup();
  const vault = makeVault(s.tmp);
  const head = gitOk(vault, 'rev-parse', 'HEAD');
  const status = gitOk(vault, 'status', '--porcelain', '-uall');
  const r = await gate(s, { root: s.root, vault, commit: true, harnesses: ['codex'] });
  assert.equal(r.code, 0, out(r));
  assert.equal(gitOk(vault, 'rev-parse', 'HEAD'), head);
  assert.equal(gitOk(vault, 'status', '--porcelain', '-uall'), status);
  assert.equal(fs.existsSync(path.join(vault, 'AI')), false);
});

// v4.9.1: 組を rollout で決められなかった起動は 1 行で知らせる（結果の JSON と vault の表には書かない）
test('scenes whose batches fell back to overlap are reported but not recorded', async () => {
  const s = setup();
  const im = impls(s, 'good');
  im.claude = { ...im.claude, sessionLog: () => null };
  const r = await gate(s, { root: s.root, scenes: ['E3'], impls: im });
  assert.ok(r.lines.includes('-- claude E3 組を rollout で決められなかった回 1 件（started と completed の重なりで決めた）'), out(r));
  assert.equal(results(s.root).harnesses.claude.scenes.E3.overlap, undefined);
  const s2 = setup();
  const r2 = await gate(s2, { root: s2.root, scenes: ['E3'] });
  assert.ok(!r2.lines.some(l => l.includes('組を rollout で決められなかった')), out(r2));
});
