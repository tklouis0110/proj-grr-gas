// v4.4.1: the docs that listed the harness files point at the one list, the Codex hook is per repo
// (checked in the repo it runs from) and the OpenCode plugin is per machine.
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('scripts/README: row 4 is per repo, run from the repo root, unobserved on codex-cli 0.162.1; the OpenCode plugin is per machine (v4.4.1)', () => {
  const r = read('scripts/README.md');
  for (const w of ['その repo の直下で起動し', 'codex-cli 0.162.1 では未観測', '④ が成立した repo だけ', '## ターン上限 hook（マシンごとに1回）',
    '.config\\opencode\\plugin', 'Codex の hook はマシンではなく repo ごと', 'scripts/harness-files.txt', '.opencode/agent'])
    assert(r.includes(w), w);
  for (const w of ['**未観測**（codex-cli 0.162.1 では未観測。', '①〜④ の固定課題', '**不可**（codex-cli 0.162.1 では', 'シェルのコマンドを 1 回打たせ', 'APPLY_RELEASE §2.4 が配置']) assert(r.includes(w), w);
  assert(!r.includes('**可**（④ が成立した repo だけ'));
  assert(!r.includes('## ターン上限 hook（マシンごとに1回・Claude Code）'));
  assert(!r.includes('`new-project.ps1` がコード repo へ写す）'));
  assert(r.includes('mkdir -p ~/.config/opencode/plugin'), 'Mac / WSL2 step for the OpenCode plugin');
  const h = read('.codex/hooks/README.md');
  for (const w of ['repo ごと（`scripts/harness-files.txt` に載せ', 'repo の直下から起動する', 'PC 全体に 1 回（`~/.config/opencode/plugin/`', '**稼働**（`$Enforce = $true`。', '子にシェルのコマンドを 1 回打たせてから見る'])
    assert(h.includes(w), w);
  assert(!h.includes('**observe-only**。下の①②を済ませるまで何もブロックしない。'));
});

test('START_HERE, POINTER_CLAUDE, ARCHITECTURE, MIGRATE_v4 and README point at the one list (v4.4.1)', () => {
  for (const f of ['START_HERE.md', 'POINTER_CLAUDE.md', 'ARCHITECTURE.md', 'docs/MIGRATE_v4.md', 'README.md'])
    assert(read(f).includes('scripts/harness-files.txt'), f);
  assert(read('MASTER.md').includes('Codex の ④ の確認: 未'));
  assert(!read('README.md').includes('verify サブエージェント ／'));
  assert(!read('START_HERE.md').includes('observe-only'));
  assert(!read('START_HERE.md').includes('verify サブエージェント・'));
  assert(read('docs/MIGRATE_v4.md').includes('`.codex/hooks/subagent-turn-cap.ps1` を足した・置き換えたら APPLY_RELEASE §2.4 の 6'));
  assert(!read('POINTER_CLAUDE.md').includes('`.claude/agents/verify.md`・`.codex/agents/verify.toml` を各ツールの `agents/` として'));
});
