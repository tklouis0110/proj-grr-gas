// アダプタ（backbone/adapter-<版>.md）と template が持つプロンプト（backbone/prompts/）が、pointer・MANIFEST・上流の tar と
// 合っているか（spec docs/superpowers/specs/2026-11-03-backbone-decoupling-design.md §2.1・§2.3）。
// - 前もっての答え: アダプタの backbone 区画は scripts/pointer.template.md の区画と同じバイト。印の行に版の名前を書かない
// - 依る本文: アダプタの「## 依る本文」の表の各行のファイルと sha256 は、MANIFEST の同じパスの行と同じ
// - プロンプト: 頭（出所の 1 行と LICENSE の全文。HTML のコメント）の終わりの印は `-->` だけの最初の行。
//   その次の空行 1 つの後が上流の本文で、バイトのまま
// tar は cwd を template の直下にして相対パスで開く（Git Bash の tar は C: で始まるパスを開けない）。
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { extractBackbone, install } from '../check-backbone.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const meta = JSON.parse(read('backbone/backbone.json'));
const ADAPTER = `backbone/adapter-${meta.version}.md`;
const POINTER = 'scripts/pointer.template.md';
const START = '<!-- backbone:start';

// MANIFEST のデータの行（# の行と空行は読まない）: パス → { src, sum }。
const manifest = new Map(read(`backbone/MANIFEST-${meta.version}.tsv`).split('\n')
  .filter(l => l && !l.startsWith('#'))
  .map(l => { const [p, src, sum] = l.split('\t'); return [p, { src, sum }]; }));

// tar の 1 ファイルを Buffer で（cwd = template の直下、相対パス）。
function fromTar(tarRel, member) {
  const r = spawnSync('tar', ['-xzOf', tarRel, member], { cwd: root, maxBuffer: 1 << 24 });
  assert.equal(r.status, 0, `tar -xzOf ${tarRel} ${member}: ${r.error || r.stderr}`);
  return r.stdout;
}

// アダプタの `## <名前>` の節の行（次の `## ` の見出しの前まで）。
function section(text, name) {
  const lines = text.split('\n');
  const s = lines.findIndex(l => l.trimEnd() === `## ${name}`);
  assert(s >= 0, `アダプタに「## ${name}」の節が無い`);
  const e = lines.findIndex((l, i) => i > s && l.startsWith('## '));
  return lines.slice(s + 1, e < 0 ? lines.length : e);
}

// プロンプトを頭と本文に分ける。頭は `-->` だけの最初の行まで、本文はその次の空行 1 つの後（バイトで切る）。
const HEAD_END = Buffer.from('\n-->\n\n');
function splitPrompt(buf) {
  const i = buf.indexOf(HEAD_END);
  assert(i >= 0, '頭の終わりの印（`-->` の行と空行 1 つ）が無い');
  return { head: buf.subarray(0, i + 4).toString('utf8'), body: buf.subarray(i + HEAD_END.length) };
}

// 依る本文に要るファイル（v4.6 の scripts/README「ベンダー更新への追従」の superpowers の行の「v4.4 が依る本文」の
// 括弧の中の全項目と、PROCESS §2.2 が依る task-brief・implementer と reviewer の雛形）。
const REQUIRED = [
  'skills/using-superpowers/SKILL.md',
  'skills/subagent-driven-development/SKILL.md',
  'skills/dispatching-parallel-agents/SKILL.md',
  'skills/finishing-a-development-branch/SKILL.md',
  'skills/writing-plans/SKILL.md',
  'skills/brainstorming/SKILL.md',
  'skills/executing-plans/SKILL.md',
  'skills/subagent-driven-development/scripts/review-package',
  'skills/subagent-driven-development/scripts/sdd-workspace',
  'skills/using-git-worktrees/SKILL.md',
  'skills/writing-plans/plan-document-reviewer-prompt.md',
  'skills/subagent-driven-development/scripts/task-brief',
  'skills/subagent-driven-development/implementer-prompt.md',
  'skills/subagent-driven-development/task-reviewer-prompt.md',
];

test('pointer and adapter pre-answers match', () => {
  const pointerText = read(POINTER), adapterText = read(ADAPTER);
  const pointerBlock = extractBackbone(pointerText), adapterBlock = extractBackbone(adapterText);
  assert.notEqual(pointerBlock, null, 'pointer.template に backbone の区画が無い');
  assert.equal(adapterBlock, pointerBlock);
  assert(!adapterBlock.includes('__PROJECT_NAME__'), '区画に __PROJECT_NAME__ がある');
  // 行末も変えずにそのまま入っている（extractBackbone は CRLF を LF にするので、生の文字列でも確かめる）
  assert(adapterText.includes(adapterBlock), 'アダプタの区画が行末ごと同じでない');
  assert(pointerText.includes(pointerBlock), 'pointer.template の区画が行末ごと同じでない');
  assert.equal(adapterText.split('\n').filter(l => l.startsWith(START)).length, 1, 'アダプタの backbone の印の始まりは 1 つ');
});

test('pre-answers markers carry no version name', () => {
  const lines = extractBackbone(read(ADAPTER)).trimEnd().split('\n');
  for (const marker of [lines[0], lines[lines.length - 1]]) {
    assert(!marker.includes('6.4.1'), marker);
    assert(!marker.includes('tp.'), marker);
    assert(!marker.includes(meta.version), marker);
  }
});

test('dependency sha256 match MANIFEST', () => {
  const lines = section(read(ADAPTER), '依る本文');
  const table = lines.filter(l => l.startsWith('|') && !/^\|\s*-/.test(l)).slice(1);   // 見出しの行と区切りの行を除く
  assert(table.length >= REQUIRED.length, `依る本文の表の行が少ない（${table.length}）`);
  const files = new Set();
  for (const row of table) {
    const m = /^\|[^|]+\|\s*`([^`]+)`\s*\|\s*`([0-9a-f]{64})`\s*\|\s*$/.exec(row);
    assert(m, `依る本文の表の行の形が違う（| 本文 | \`ファイル\` | \`sha256\` |）: ${row}`);
    const [, file, sum] = m;
    assert(manifest.has(file), `MANIFEST に無いファイル: ${file}`);
    assert.equal(sum, manifest.get(file).sum, file);
    files.add(file);
  }
  assert.deepEqual(REQUIRED.filter(f => !files.has(f)), [], '依る本文の表に足りないファイル');
});

test('prompts keep upstream text', () => {
  const cases = [
    { name: 'plan-review.md', up: '6.4.1', src: 'skills/writing-plans/plan-document-reviewer-prompt.md',
      want: manifest.get('skills/writing-plans/plan-document-reviewer-prompt.md').sum },
    { name: 'spec-builder-check.md', up: '7.0.0', src: 'skills/brainstorming/builder-check-prompt.md',
      want: sha256(fromTar('archive/superpowers-7.0.0.tar.gz', '7.0.0/skills/brainstorming/builder-check-prompt.md')) },
  ];
  for (const c of cases) {
    const buf = fs.readFileSync(path.join(root, 'backbone', 'prompts', c.name));
    const { head, body } = splitPrompt(buf);
    assert.equal(sha256(body), c.want, `${c.name} の本文が上流と違う`);
    assert(head.startsWith(`<!-- 出所: superpowers ${c.up} の \`${c.src}\`（sha256 \`${c.want}\`）。`), `${c.name} の出所の行`);
    assert(head.includes('本文は変えていない'), c.name);
    assert(head.includes('sha256'), c.name);
    assert(head.includes('Copyright (c) 2025 Jesse Vincent'), c.name);
    // LICENSE の全文（tar のものの行末を LF にしたもの）
    const license = fromTar(`archive/superpowers-${c.up}.tar.gz`, `${c.up}/LICENSE`).toString('utf8').replace(/\r\n/g, '\n');
    assert(head.includes(license.trimEnd()), `${c.name} の頭に LICENSE の全文が無い`);
    assert(!head.includes('\r') && buf[0] !== 0xef, `${c.name} の頭は LF で BOM なし`);
  }
});

test('adapter names the backbone version', () => {
  const text = read(ADAPTER);
  assert(text.includes(meta.version), meta.version);
  assert(text.includes(`superpowers@${meta.marketplace}`), `superpowers@${meta.marketplace}`);
  assert(text.includes('superpowers@superpowers-tp'));
  assert(text.includes('backbone/backbone.json'));
  for (const u of meta.upstream) assert(text.includes(u.version) && text.includes(u.sha), `採った上流 ${u.version} ${u.sha}`);
});

test('install from the real template', t => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'adapter-install-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const dest = path.join(base, 'superpowers-tp');
  install(root, dest);
  assert.equal(fs.readFileSync(path.join(dest, 'pre-answers.md'), 'utf8'), extractBackbone(read(POINTER)));
  const prompts = fs.readdirSync(path.join(dest, 'prompts')).sort();
  assert.deepEqual(prompts, ['plan-challenge.md', 'plan-review.md', 'role-review.md', 'spec-builder-check.md', 'spec-challenge.md']);
  for (const n of prompts)
    assert(fs.readFileSync(path.join(dest, 'prompts', n)).equals(fs.readFileSync(path.join(root, 'backbone', 'prompts', n))), n);
});
