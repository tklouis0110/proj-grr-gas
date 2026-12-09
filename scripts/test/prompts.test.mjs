// backbone/prompts/ の template が書いた 3 本（包み・spec と plan の挑戦の子）の差し替えの字面・出力の形・約束
// （spec docs/superpowers/specs/2026-11-23-review-restructure-design.md §2.2・§2.5 の 3。PROCESS §6.8）。
// 上流から写した plan-review.md・spec-builder-check.md は adapter.test.mjs が見る。
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = n => fs.readFileSync(path.join(root, 'backbone', 'prompts', n), 'utf8');
const SCHEMA = '{"severity":"CRITICAL|INFORMATIONAL","confidence":N,"path":"file","line":N,"category":"';
const PROMPTS = {
  'role-review.md': ['[ROLE_FILE]', '[PACKAGE_FILE]', '[SPEC_FILE]', '[PLAN_FILE]', '[MERGED_FILE]'],
  'spec-challenge.md': ['[SPEC_FILE]'],
  'plan-challenge.md': ['[PLAN_FILE]', '[SPEC_FILE]'],
};

test('the three template prompts carry their placeholders, the output shape and the read-only promise', () => {
  for (const [name, holes] of Object.entries(PROMPTS)) {
    const text = read(name);
    for (const h of holes) assert(text.includes(h), `${name}: ${h}`);
    assert(text.includes('NO FINDINGS'), `${name}: NO FINDINGS`);
    assert(text.includes(SCHEMA), `${name}: Schema の行`);
    assert(text.includes('読むだけ'), `${name}: 読むだけ`);
    assert(text.includes('質問しない'), `${name}: 質問しない`);
    assert(!text.includes('AskUserQuestion'), `${name}: 問いの道具を使わせない`);
    assert(!text.includes('\r') && !text.startsWith('﻿'), `${name}: LF・BOM なし`);
  }
});

test('the wrapper tells the child not to use gstack tools', () => {
  const text = read('role-review.md');
  for (const w of ['gstack-state-matrix', 'gstack-review-plan', '/test-audit', 'test-value-bar', '~/.claude/skills/gstack'])
    assert(text.includes(w), w);
  assert(text.includes('origin'), '差分を取り直さない');
});

test('the challenge prompts name their gstack sources and keep the MIT notice', () => {
  const spec = read('spec-challenge.md'), plan = read('plan-challenge.md');
  for (const t of [spec, plan]) {
    assert(t.includes('Copyright (c) 2026 Garry Tan'));
    assert(t.includes('backbone/roles/gstack/LICENSE'));
    assert(t.includes('https://github.com/garrytan/gstack'));
  }
  for (const w of ['plan-ceo-review', '0A Premise Challenge', 'Section 4', '"specialist":"spec-challenge"', 'premise|data-shape']) assert(spec.includes(w), w);
  for (const w of ['plan-eng-review', 'Section 2', 'Section 4', 'Section 6', 'Failure modes', '"specialist":"plan-challenge"',
    'edge-input|silent-failure|test-power|business-view|task-roles', '**業務の観点:**', '**Roles:**', '**Level:**', '**Shared:**'])
    assert(plan.includes(w), w);
});

test('phase 3 (design-review R-05・N-3): the wrapper and the challenge prompts tell the child not to read the owner form', () => {
  for (const name of ['role-review.md', 'spec-challenge.md', 'plan-challenge.md'])
    assert(read(name).includes('`用紙:` が指す用紙は読まない（PROCESS §6.7）'), name);
});
