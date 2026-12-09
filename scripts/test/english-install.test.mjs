import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as core from '../english-mode/core.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const installPath = path.join(root, 'scripts', 'english-mode', 'install.mjs');
const orca = (name) => ({ hooks: [{ type: 'command', command: `orca-hook ${name}` }] });
const json = (o) => JSON.stringify(o, null, 2) + '\n';

const claudeOriginal = () => ({
  hooks: {
    UserPromptSubmit: [orca('claude')],
    PostToolUse: [orca('claude')],
    PreToolUse: [{ matcher: '*', hooks: [{ type: 'command', command: 'turn-limit' }] }],
  },
  statusLine: { type: 'command', command: 'status' },
  model: 'opus',
});

function newHome() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'em-install-'));
  const put = (rel, text) => { const p = path.join(home, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
  const original = claudeOriginal();
  put('.claude/settings.json', json(original));
  put('.codex/hooks.json', json({ hooks: { UserPromptSubmit: [orca('codex')] } }));
  put('.config/opencode/plugin/other.js', 'export const Other = async () => ({});\n');
  return { home, original, originalRaw: json(original) };
}

function inst(home, ...args) {
  assert.equal(typeof home, 'string');
  const tmp = path.resolve(os.tmpdir());
  assert(path.resolve(home).startsWith(tmp + path.sep), 'home must be under os.tmpdir()');
  return spawnSync(process.execPath, [installPath, ...args], { encoding: 'utf8', env: { ...process.env, ENGLISH_MODE_HOME: home } });
}
const read = (home, p) => fs.readFileSync(path.join(home, p), 'utf8');

function snapshot(home, { backups = false } = {}) {
  const files = new Map(); const dirs = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name); const rel = path.relative(home, p).replaceAll('\\', '/');
      if (e.isDirectory()) { dirs.push(rel); walk(p); }
      else if (backups || !rel.endsWith('.pre-v4.6')) files.set(rel, fs.readFileSync(p).toString('base64'));
    }
  };
  walk(home);
  return { files, dirs: dirs.sort() };
}

test('add claude: copies core and hook, adds marked entries beside the others, keeps every other field, backs up once, is idempotent', () => {
  const { home, original, originalRaw } = newHome();
  assert.equal(inst(home, 'add', 'claude').status, 0);
  const dir = path.join(home, '.claude', 'hooks', 'english-mode').replaceAll('\\', '/');
  for (const f of ['core.mjs', 'hook.mjs']) assert(fs.existsSync(path.join(dir, f)), f);
  const s = JSON.parse(read(home, '.claude/settings.json'));
  assert.deepEqual(s.hooks.UserPromptSubmit.at(-1), { hooks: [{ type: 'command', command: `node "${dir}/hook.mjs" claude`, timeout: 10 }] });
  assert.deepEqual(s.hooks.PostToolUse.at(-1), { matcher: 'AskUserQuestion', hooks: [{ type: 'command', command: `node "${dir}/hook.mjs" claude`, timeout: 10 }] });
  assert.equal(s.hooks.UserPromptSubmit[0].hooks[0].command, 'orca-hook claude');
  assert.deepEqual(s.statusLine, original.statusLine);
  assert.deepEqual(s.hooks.PreToolUse, original.hooks.PreToolUse);
  assert.equal(s.model, 'opus');
  assert.equal(read(home, '.claude/settings.json.pre-v4.6'), originalRaw);
  assert.equal(inst(home, 'add', 'claude').status, 0);
  assert.equal(JSON.parse(read(home, '.claude/settings.json')).hooks.UserPromptSubmit.length, 2, 'no duplicate');
  assert.equal(read(home, '.claude/settings.json.pre-v4.6'), originalRaw, 'backup not overwritten');
});

test('add then remove restores the original bytes for each harness and removes the copied files', () => {
  for (const h of ['claude', 'codex', 'opencode']) {
    const { home } = newHome(); const before = snapshot(home);
    assert.equal(inst(home, 'add', h).status, 0); assert.equal(inst(home, 'remove', h).status, 0);
    assert.deepEqual(snapshot(home), before, h);
  }
});

test('codex add: command with codex, timeout 10, PostToolUse matcher request_user_input, no other change', () => {
  const { home } = newHome(); const before = JSON.parse(read(home, '.codex/hooks.json'));
  assert.equal(inst(home, 'add', 'codex').status, 0);
  const dir = path.join(home, '.codex', 'hooks', 'english-mode').replaceAll('\\', '/');
  const mine = { type: 'command', command: `node "${dir}/hook.mjs" codex`, timeout: 10 };
  const s = JSON.parse(read(home, '.codex/hooks.json'));
  assert.deepEqual(s.hooks.UserPromptSubmit, [...before.hooks.UserPromptSubmit, { hooks: [mine] }]);
  assert.deepEqual(s.hooks.PostToolUse, [{ matcher: 'request_user_input', hooks: [mine] }]);
  assert.deepEqual(Object.keys(s), ['hooks']);
  assert.equal(inst(home, 'remove', 'codex').status, 0);
  assert.deepEqual(JSON.parse(read(home, '.codex/hooks.json')), before);
});

test('opencode add: core and plugin module outside plugin/, and one re-export line in plugin/ that exports one function', async () => {
  const { home } = newHome();
  assert.equal(inst(home, 'add', 'opencode').status, 0);
  const stub = read(home, '.config/opencode/plugin/english-mode.js');
  assert.match(stub, /^export \{ EnglishModePlugin \} from "file:\/\/\/.+\/\.config\/opencode\/english-mode\/opencode\.mjs";\n$/);
  for (const f of ['core.mjs', 'opencode.mjs']) assert(fs.existsSync(path.join(home, '.config/opencode/english-mode', f)), f);
  const m = await import(pathToFileURL(path.join(home, '.config/opencode/plugin/english-mode.js')).href);
  assert.deepEqual(Object.keys(m), ['EnglishModePlugin']);
  assert.equal(typeof m.EnglishModePlugin, 'function');
  assert.deepEqual(fs.readdirSync(path.join(home, '.config/opencode/plugin')).sort(), ['english-mode.js', 'other.js']);
});

test('add twice then remove restores the original bytes and folders (created.json is read and extended, never overwritten)', () => {
  const { home } = newHome(); const before = snapshot(home);
  assert.equal(inst(home, 'add', 'codex').status, 0);
  assert.equal(inst(home, 'add', 'codex').status, 0);
  assert.equal(inst(home, 'remove', 'codex').status, 0);
  assert.deepEqual(snapshot(home), before);
  assert(!read(home, '.codex/hooks.json').includes('"PostToolUse"'));
});

test('add into a home with no settings file creates it and remove deletes it and its folders again', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'em-install-'));
  fs.mkdirSync(path.join(home, '.claude'));
  const before = snapshot(home);
  assert.equal(inst(home, 'add', 'claude').status, 0);
  assert(fs.existsSync(path.join(home, '.claude/settings.json')));
  assert.equal(inst(home, 'remove', 'claude').status, 0);
  assert.deepEqual(snapshot(home), before);
});

test('a settings file that does not round-trip is not written', () => {
  const { home, original } = newHome();
  const raw = JSON.stringify(original, null, 4) + '\n';
  fs.writeFileSync(path.join(home, '.claude/settings.json'), raw);
  const r = inst(home, 'add', 'claude');
  assert.equal(r.status, 1); assert.match(r.stderr, /nothing written/);
  assert.equal(read(home, '.claude/settings.json'), raw);
  assert(!fs.existsSync(path.join(home, '.claude/hooks/english-mode')));
  assert(!fs.existsSync(path.join(home, '.claude/settings.json.pre-v4.6')));
});

test('diff writes nothing; status tells installed or not; all skips a harness whose folder is missing', () => {
  const { home } = newHome();
  const before = snapshot(home, { backups: true });
  const d = inst(home, 'diff', 'all');
  assert.equal(d.status, 0); assert.match(d.stdout, /UserPromptSubmit: 1 -> 2/);
  assert.deepEqual(snapshot(home, { backups: true }), before);
  assert.match(inst(home, 'status', 'all').stdout, /claude: not installed/);
  assert.equal(inst(home, 'add', 'all').status, 0);
  assert.match(inst(home, 'status', 'all').stdout, /claude: installed/);
  const h2 = newHome().home; fs.rmSync(path.join(h2, '.codex'), { recursive: true });
  assert.equal(inst(h2, 'add', 'all').status, 0);
  assert(!fs.existsSync(path.join(h2, '.codex')));
});

test('broken JSON: error does not echo settings content', () => {
  const { home } = newHome();
  const raw = '{"env": {"API_KEY": sk-secret-123}}';
  fs.writeFileSync(path.join(home, '.claude/settings.json'), raw);
  const r = inst(home, 'add', 'claude');
  assert.equal(r.status, 1); assert.match(r.stderr, /nothing written/); assert(!r.stderr.includes('sk-secret'));
  assert.match(r.stderr, /settings.json: /);
  assert.equal(read(home, '.claude/settings.json'), raw);
});

test('remove keeps a foreign hook that shares our entry', () => {
  const { home } = newHome();
  assert.equal(inst(home, 'add', 'claude').status, 0);
  const p = path.join(home, '.claude/settings.json'); const s = JSON.parse(fs.readFileSync(p, 'utf8'));
  const e = s.hooks.PostToolUse.at(-1); const foreign = orca('x').hooks[0];
  e.hooks = [foreign, e.hooks[0]];
  fs.writeFileSync(p, json(s));
  assert.equal(inst(home, 'remove', 'claude').status, 0);
  assert.deepEqual(JSON.parse(read(home, '.claude/settings.json')).hooks.PostToolUse.at(-1), { matcher: 'AskUserQuestion', hooks: [foreign] });
});

test('opencode: a stub that is not ours blocks add and survives remove', () => {
  const { home } = newHome();
  const stub = path.join(home, '.config/opencode/plugin/english-mode.js');
  fs.writeFileSync(stub, 'export const Mine = 1;\n');
  const r = inst(home, 'add', 'opencode');
  assert.equal(r.status, 1); assert.match(r.stderr, /nothing written/);
  assert.equal(inst(home, 'remove', 'opencode').status, 0);
  assert.equal(fs.readFileSync(stub, 'utf8'), 'export const Mine = 1;\n');
});

test('status reads a non-round-tripping file without writing', () => {
  const { home } = newHome();
  assert.equal(inst(home, 'add', 'claude').status, 0);
  const p = path.join(home, '.claude/settings.json');
  fs.writeFileSync(p, JSON.stringify(JSON.parse(fs.readFileSync(p, 'utf8')), null, 4) + '\n');
  assert.match(inst(home, 'status', 'claude').stdout, /claude: installed/);
  fs.writeFileSync(p, '{ broken');
  assert.match(inst(home, 'status', 'claude').stdout, /claude: unknown/);
});

test('status says "installed (files missing)" when the entry is there but a copied file is not (R1 fix 6)', () => {
  const { home } = newHome();
  for (const h of ['claude', 'codex', 'opencode']) assert.equal(inst(home, 'add', h).status, 0);
  assert.equal(inst(home, 'status', 'all').stdout, 'claude: installed\ncodex: installed\nopencode: installed\n');
  fs.rmSync(path.join(home, '.claude/hooks/english-mode/hook.mjs'));
  fs.rmSync(path.join(home, '.codex/hooks/english-mode/core.mjs'));
  fs.rmSync(path.join(home, '.config/opencode/english-mode/opencode.mjs'));
  assert.equal(inst(home, 'status', 'all').stdout, 'claude: installed (files missing)\ncodex: installed (files missing)\nopencode: installed (files missing)\n');
});

test('the copied hook runs where add put it: the mark names the copied core, and that core\'s brief runs (R1 fix 8)', () => {
  for (const h of ['claude', 'codex']) {
    const { home } = newHome();
    assert.equal(inst(home, 'add', h).status, 0);
    const dir = path.join(home, `.${h}`, 'hooks', 'english-mode');
    const state = fs.mkdtempSync(path.join(os.tmpdir(), 'em-state-'));
    const hook = (prompt) => {
      const r = spawnSync(process.execPath, [path.join(dir, 'hook.mjs'), h], { input: JSON.stringify({ hook_event_name: 'UserPromptSubmit', session_id: 's1', prompt }), encoding: 'utf8', env: { ...process.env, ENGLISH_MODE_DIR: state } });
      assert.equal(r.status, 0, r.stderr);
      return r.stdout;
    };
    assert.equal(JSON.parse(hook('英語モード on')).decision, 'block', h);
    const copiedCore = fs.realpathSync(path.join(dir, 'core.mjs')).replaceAll('\\', '/');
    const context = JSON.parse(hook('用紙を埋めた')).hookSpecificOutput.additionalContext;
    assert.equal(context, core.markLine(copiedCore), h);
    const m = /node "([^"]+)" brief/.exec(context);
    const form = path.join(state, 'brief.md');
    fs.writeFileSync(form, '- 例: The sales team exports the weekly report every Monday.\n');
    const b = spawnSync(process.execPath, [m[1], 'brief', form], { encoding: 'utf8' });
    assert.equal(b.status, 0, b.stderr);
    assert.match(b.stdout, /^english-lines: 1$/m, h);
  }
});

test('remove stops on a settings file that does not round-trip while our entry is in it, and goes through once the entry is taken out by hand (R1 fix 15)', () => {
  const { home } = newHome();
  assert.equal(inst(home, 'add', 'claude').status, 0);
  const p = path.join(home, '.claude/settings.json');
  const s = JSON.parse(fs.readFileSync(p, 'utf8'));
  const withOurs = JSON.stringify(s, null, 4) + '\n';
  fs.writeFileSync(p, withOurs);
  const stopped = inst(home, 'remove', 'claude');
  assert.equal(stopped.status, 1); assert.match(stopped.stderr, /nothing written/);
  assert.equal(read(home, '.claude/settings.json'), withOurs);
  assert(fs.existsSync(path.join(home, '.claude/hooks/english-mode/hook.mjs')), 'the copied files stay when remove stops');
  for (const ev of Object.keys(s.hooks)) s.hooks[ev] = s.hooks[ev].filter((e) => !JSON.stringify(e).includes('english-mode/hook.mjs'));
  const byHand = JSON.stringify(s, null, 4) + '\n';
  fs.writeFileSync(p, byHand);
  const r = inst(home, 'remove', 'claude');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(read(home, '.claude/settings.json'), byHand, 'the settings file is not written');
  assert(!fs.existsSync(path.join(home, '.claude/hooks')), 'the copied files and the folders add made are gone');
  assert.match(inst(home, 'status', 'claude').stdout, /^claude: not installed$/m);
});

test('backup is retaken right before an install, not after our entry is in', () => {
  const { home } = newHome();
  assert.equal(inst(home, 'add', 'claude').status, 0);
  assert.equal(inst(home, 'remove', 'claude').status, 0);
  const p = path.join(home, '.claude/settings.json');
  const changed = json({ ...JSON.parse(fs.readFileSync(p, 'utf8')), model: 'changed' });
  fs.writeFileSync(p, changed);
  assert.equal(inst(home, 'add', 'claude').status, 0);
  assert.equal(read(home, '.claude/settings.json.pre-v4.6'), changed);
  assert.equal(inst(home, 'add', 'claude').status, 0);
  assert.equal(read(home, '.claude/settings.json.pre-v4.6'), changed, 'not rewritten once ours is in');
});
