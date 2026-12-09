// v4.4.1: one list of harness files, shared by new-project (v4.10: new-project.mjs) and APPLY_RELEASE §2.4.
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const listed = () => read('scripts/harness-files.txt').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));

// クラウドのスレッド対応: Claude Code の hook・vault-search・settings.json も配る（クラウドにはユーザースコープが無い。
// hook は CLAUDE_CODE_REMOTE=true のときだけ動く。scripts/test/cloud.test.mjs）
test('the harness list names the ten files a code repo gets, and nothing project-named (v4.4.1, cloud threads)', () => {
  assert.deepEqual(listed(), ['.claude/agents/verify.md', '.claude/agents/vault-search.md', '.claude/hooks/subagent-turn-cap.sh', '.claude/settings.json',
    '.codex/agents/verify.toml', '.codex/hooks.json',
    '.codex/hooks/subagent-turn-cap.ps1', '.opencode/agent/sdd-cheap.md', '.opencode/agent/sdd-standard.md', '.opencode/agent/sdd-top.md']);
  for (const p of listed()) assert(fs.statSync(path.join(root, p)).size > 0, p);
  for (const p of listed()) assert(!/^(CLAUDE|AGENTS)\.md$|^\.codex\/hooks\/README\.md$|^\.opencode\/plugin\//.test(p), p);
  for (const l of read('scripts/harness-files.txt').split(/\r?\n/)) assert(l === '' || l.startsWith('#') || /^[^\s#]\S*$/.test(l), JSON.stringify(l));
});

test('new-project.mjs reads the list, checks it before writing anything and copies no harness file by name (v4.4.1, v4.10)', () => {
  const s = read('scripts/new-project.mjs');
  assert(s.includes("'harness-files.txt'"));
  for (const w of ['verify.md', 'verify.toml', 'sdd-cheap', 'subagent-turn-cap']) assert(!s.includes(w), w);
  const check = s.indexOf('export function checks('), write = s.indexOf('function writeTree(');
  assert(check >= 0 && write > check, 'the checks come before the writer');
  assert(s.includes('Codex: SDD の前に、この repo でターン上限 hook を確かめる'));
  assert(!fs.existsSync(path.join(root, 'scripts', 'new-project.ps1')));
});
