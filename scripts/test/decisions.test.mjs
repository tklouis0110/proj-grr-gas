// v4.4: STD-K bounds the pointer overrides; promote-review and _LEDGER follow the run lines.
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('STD-K bounds the pointer overrides; promote-review reads the weekly run lines; _LEDGER counts stops outside the criteria (v4.4)', () => {
  const d = read('DECISIONS.md'), a = d.indexOf('## STD-K'), b = d.indexOf('## ADR-001', a);
  assert(a >= 0 && b > a, 'DECISIONS: ## STD-K .. ## ADR-001');
  const k = d.slice(a, b);
  for (const w of ['PROCESS §11.3・PROCESS §11.4 で判定したものだけ', 'ユーザーの指示がスキルより優先']) assert(k.includes(w), w);
  assert(read('.claude/skills/promote-review/SKILL.md').includes('節「独走と停止」の前回以降の追記'));
  assert(read('.claude/skills/promote-review/SKILL.md').includes('推奨の外れの型'));
  assert(read('.claude/skills/promote-review/SKILL.md').includes('(d) は (b) の基準と印の有無を問わない'));
  assert(read('tasks/_LEDGER.md').includes('Run の `none`'));
});
