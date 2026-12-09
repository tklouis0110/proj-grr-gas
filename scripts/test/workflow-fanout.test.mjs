// v4.11: 子の出し方を道具で分ける（spec docs/superpowers/specs/2026-12-07-workflow-fanout-design.md §2.2・§2.5・§2.7）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const section = (text, head) => {
  const i = text.indexOf(head);
  assert.ok(i >= 0, head);
  const rest = text.slice(i + head.length);
  const j = rest.search(/\n#{2,3} /);
  return j < 0 ? rest : rest.slice(0, j);
};

test('PROCESS §6.8 names the tool for role children', () => {
  assert.ok(section(read('PROCESS.md'), '### 6.8 確認点の型').includes('Claude Code では Agent を 1 回の返事に並べて出す。Workflow にしない'));
});

test('PROCESS §7 holds the session cap 5000, the spawn depth and the disk lines', () => {
  const s = section(read('PROCESS.md'), '## 7. 暫定閾値');
  assert.ok(s.includes('| サブエージェントのツール呼び出し | 個別 250 / セッション合計 5,000 / 100 ごとに通知 |'));
  assert.ok(!s.includes('セッション合計 1,500 /'));
  assert.ok(s.includes('| サブエージェントの入れ子の深さ | 3 |'));
  assert.ok(s.includes('| ディスクの空き | 5 GB 未満で知らせる / 2 GB 未満で重い作業（並列の組・全体の試験・Workflow）を始めない |'));
});

test('PROCESS §8.3 keeps the process in superpowers even with ultracode', () => {
  assert.ok(section(read('PROCESS.md'), '### 8.3 ワークフロー系スキルの線引き').includes('ultracode が on でも工程は superpowers'));
});

test('PROCESS §9 says Workflow is a Claude Code only entrance', () => {
  assert.ok(section(read('PROCESS.md'), '## 9. ハーネス非依存の運用').includes('Workflow は Claude Code だけの入口（§11.4）'));
});

test('PROCESS §11.4 gives Agent for stages 1-4, Workflow only from owner entrances, and the disk check', () => {
  const s = section(read('PROCESS.md'), '### 11.4 並列の条件');
  assert.ok(s.includes('| 段 | 同時に回すもの | 使うスキル | Claude Code の道具 |'));
  assert.ok(s.includes('ultracode が on でも段 1〜4 は Agent'));
  assert.ok(s.includes('Workflow はオーナーの入口'));
  assert.ok(s.includes('check-backbone.mjs --disk'));
  assert.ok(!s.includes('ハーネス固有の一括実行の機能には寄せない（§9）。'), 'the old last sentence is replaced');
});

test('PROCESS §11.5 has the Workflow line', () => {
  assert.ok(section(read('PROCESS.md'), '### 11.5 観測の行').includes('`Workflow: <入口> — <起動した理由> — agent <n>`'));
});

test('role children pass the read-only rule to their own children (spec §2.4)', () => {
  const s = read('backbone/prompts/role-review.md');
  const one = s.slice(s.indexOf('1. 読むだけ。'), s.indexOf('\n2. '));
  assert.ok(one.includes('下に子を出すときは、その子にも読むだけを渡す'), one);
});

test('DECISIONS has STD-L after STD-K', () => {
  const d = read('DECISIONS.md');
  const k = d.indexOf('## STD-K:'), l = d.indexOf('## STD-L:'), adr = d.indexOf('## ADR-001');
  assert.ok(k >= 0 && l > k && adr > l, 'STD-K < STD-L < ADR-001');
  const s = section(d, '## STD-L:');
  for (const t of ['**状況**', '**決定**', '**理由**', '**影響/トレードオフ**', 'ultracode は常時 on にしない']) assert.ok(s.includes(t), t);
});

test('the code repo .gitignore ignores Office lock files (promote-review 2026-11-29#2)', () => {
  const lines = read('scripts/gitignore.template').split(/\r?\n/);
  assert.ok(lines.includes('~$*'), '~$*');
  const os = lines.findIndex(l => l.startsWith('# --- OS'));
  assert.ok(os >= 0 && lines.indexOf('~$*') > os, 'in the OS / editor section');
});
