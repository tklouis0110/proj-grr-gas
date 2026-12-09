// v4.6: scripts/README carries the English-mode section (install, verify, remove, limits, paste-in text).
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert(i >= 0, a); const j = s.indexOf(b, i + a.length); return s.slice(i, j < 0 ? undefined : j); };
function gitBash() {   // the Git Bash that Claude Code runs the status line with (not WSL's bash)
  const exec = execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim();
  return process.platform === 'win32' ? path.join(exec, '..', '..', '..', 'bin', 'bash.exe') : 'bash';
}

test('scripts/README has the English-mode section between the turn-cap hook and vault-search, with every step the spec asks for (v4.6)', () => {
  const r = read('scripts/README.md');
  const s = between(r, '## 英語モード（マシンごとに1回・任意）', '\n## ');
  assert(r.indexOf('## ターン上限 hook（マシンごとに1回）') < r.indexOf('## 英語モード（マシンごとに1回・任意）'));
  assert(r.indexOf('## 英語モード（マシンごとに1回・任意）') < r.indexOf('## vault-search サブエージェント（マシンごとに1回）'));
  for (const w of ['英語モード on', '英語モード off', 'install.mjs diff all', 'install.mjs add', 'install.mjs remove', 'install.mjs status', '/hooks',
    'ENGLISH_MODE_DIR', 'cygpath', 'statusline-command.sh', '貼るだけの文', 'config.toml は開かない', '差分を見せて許可を取る', 'Mac は未観測',
    '/loop', 'scheduled task', 'OpenCode 2.x', 'Orca', 'PC 全体',
    '選択肢を選んだ答えにはフィードバックが無い', '別のセッションでは', 'Claude Code', 'Codex', 'OpenCode'])
    assert(s.includes(w), w);
  assert(!s.includes('§'), 'no section numbers: refs.test reads a bare § against the doc named earlier on the line');
  for (const w of ['input=$(cat)', '/clear', 'codex resume', 'core.mjs が正']) assert(s.includes(w), w);
  assert(r.includes('Codex の hook はマシンではなく repo ごと'), 'the turn-cap hook sentence stays');
  assert(between(r, '### 変わったときに回すもの', '\n### ').includes('英語モード'));
});

test('scripts/README English mode: node -v first, the ways out when a settings file does not round-trip, statusLine at 2 spaces and LF, /hooks when the command changes, add again after a pull, files missing in status (v4.6 R1)', () => {
  const s = between(read('scripts/README.md'), '## 英語モード（マシンごとに1回・任意）', '\n## ');
  for (const w of ['`node -v`', 'does not reproduce the file; nothing written', '2 字下げ・LF', 'ConvertTo-Json', 'command に `english-mode/hook.mjs` を含むエントリを手で消してから',
    'command が変わったとき', '未信頼が無いか', 'install.mjs add <harness>', 'エントリは増えない', 'installed (files missing)'])
    assert(s.includes(w), w);
  assert(!s.includes('ファイルを差し替えた後のたびに'), 'Codex trusts by the command, not on every file swap');
});

test('scripts/README English mode: the small status-line script prints EN when on and exits 0 both when on and when off (v4.6 R1)', () => {
  const s = between(read('scripts/README.md'), '## 英語モード（マシンごとに1回・任意）', '\n## ');
  const script = /```bash\n(#!\/usr\/bin\/env bash\n[\s\S]*?)```/.exec(s)[1];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'english-readme-'));
  const file = path.join(dir, 'statusline-en.sh');
  fs.writeFileSync(file, script);
  const state = path.join(dir, 'state');
  fs.mkdirSync(state);
  const run = () => spawnSync(gitBash(), [file.replaceAll('\\', '/')], { input: '{"session_id":"s1","cwd":"x"}', encoding: 'utf8', env: { ...process.env, ENGLISH_MODE_DIR: state.replaceAll('\\', '/') } });
  const off = run();
  assert.equal(off.status, 0, `off: ${off.stderr}`); assert.equal(off.stdout, '');
  fs.writeFileSync(path.join(state, 'claude-s1'), '');
  const on = run();
  assert.equal(on.status, 0, `on: ${on.stderr}`); assert.equal(on.stdout, 'EN');
});
