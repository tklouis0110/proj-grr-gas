// git-ceiling.mjs — 試験の git が一時フォルダより上の repo を見つけない（v4.10 Task 1b）
// Run from the template root: node --test "scripts/test/*.test.mjs"
import './git-ceiling.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// LC_ALL=C: git の文を訳さない（LANG=ja_JP の Mac などでも「not a git repository」の照合が効く。v4.10 最終の直し）
const toplevel = dir => spawnSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } });

test('importing git-ceiling sets the ceiling to the real temp folder', () => {
  assert.equal(process.env.GIT_CEILING_DIRECTORIES, fs.realpathSync.native(os.tmpdir()));
});

test('a folder under the temp folder is not inside any outer repo, but a repo made there is found', t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'git-ceiling-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  const sub = path.join(d, 'a', 'b');
  fs.mkdirSync(sub, { recursive: true });
  const outside = toplevel(sub);
  assert.notEqual(outside.status, 0, `git found a repo above the temp folder: ${outside.stdout}`);
  assert.match(outside.stderr, /not a git repository/);
  assert.equal(spawnSync('git', ['-C', d, 'init', '-q']).status, 0);
  const inside = toplevel(sub);
  assert.equal(inside.status, 0, inside.stderr);
  assert.equal(fs.realpathSync.native(inside.stdout.trim()), fs.realpathSync.native(d));
});
