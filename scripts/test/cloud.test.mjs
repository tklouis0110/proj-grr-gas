// Projects のスレッド（クラウドの Claude Code）でも同じコード repo が回るための配布物と pointer の節。
// repo の hook は CLAUDE_CODE_REMOTE=true のときだけ数え、手元では何もしない（global の hook と二重に数えない）。
// Run from the template root: node --test "scripts/test/*.test.mjs"
import './git-ceiling.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const hookCommand = () => JSON.parse(read('.claude/settings.json')).hooks.PreToolUse[0].hooks[0].command;
const payload = '{"session_id":"s-cloud","agent_id":"a-cloud","agent_type":"x","tool_input":{}}';

function run(t, remote) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cloud-hook-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const env = { ...process.env, CLAUDE_PROJECT_DIR: root, TMPDIR: tmp };
  if (remote === undefined) delete env.CLAUDE_CODE_REMOTE; else env.CLAUDE_CODE_REMOTE = remote;
  const r = spawnSync('bash', ['-c', hookCommand()], { input: payload, env, encoding: 'utf8' });
  const dir = path.join(tmp, 'claude-subagent-cap');
  return { r, files: fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [] };
}

test('the repo hook counts a subagent call only when CLAUDE_CODE_REMOTE is true', t => {
  const on = run(t, 'true');
  assert.equal(on.r.status, 0, on.r.stderr);
  assert(on.files.includes('a-a-cloud') && on.files.includes('s-s-cloud-a-cloud'), on.files.join(','));
  for (const v of [undefined, '', 'false', '1']) {
    const off = run(t, v);
    assert.equal(off.r.status, 0, off.r.stderr);
    assert.equal(off.r.stdout, '', `no output when CLAUDE_CODE_REMOTE=${v}`);
    assert.deepEqual(off.files, [], `nothing counted when CLAUDE_CODE_REMOTE=${v}`);
  }
});

test('the repo hook, vault-search and settings.json are distributed to code repos', () => {
  const listed = read('scripts/harness-files.txt').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  for (const p of ['.claude/settings.json', '.claude/hooks/subagent-turn-cap.sh', '.claude/agents/vault-search.md']) assert(listed.includes(p), p);
  assert.match(hookCommand(), /\$CLAUDE_PROJECT_DIR\/\.claude\/hooks\/subagent-turn-cap\.sh/);
});

test('settings.json loads superpowers from the superpowers-tp repo at the adapter version branch', () => {
  const s = JSON.parse(read('.claude/settings.json'));
  const version = read('backbone/MANIFEST-6.4.1-tp.1.tsv').match(/^# version: *(\S+)/)[1];
  const src = s.extraKnownMarketplaces['superpowers-tp'].source;
  assert.deepEqual(src, { source: 'github', repo: 'tklouis0110/superpowers-tp', ref: version });
  assert.equal(s.enabledPlugins['superpowers@superpowers-tp'], true);
});

test('the pointer has the cloud section outside the backbone block, with the detection rule and the 7 rules', () => {
  const p = read('scripts/pointer.template.md');
  const start = p.indexOf('<!-- backbone:start'), end = p.indexOf('<!-- backbone:end -->');
  const sec = p.indexOf('## クラウド実行時（Projects のスレッド）');
  assert(sec > end && end > start && start > 0, 'cloud section after the backbone block');
  const body = p.slice(sec, p.indexOf('\n## ', sec + 1));
  for (const w of ['`CLAUDE_CODE_REMOTE`', '背骨は未確認', '1 スレッド = 1 phase = 1 ブランチ = 1 PR', 'ledger の回収', 'vault の書き手', 'pull --rebase', 'データ越境', '手元の Claude Code で回す'])
    assert(body.includes(w), w);
  assert(p.includes('`echo "$CLAUDE_CODE_REMOTE"`'), 'the detection rule is in the vault section');
  assert(p.includes('クラウド実行時は、commit の後に vault とこの repo の作業ブランチを push する'), 'closing step 5 pushes in the cloud');
});
