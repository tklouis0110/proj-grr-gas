import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as core from '../english-mode/core.mjs';

const corePath = fileURLToPath(new URL('../english-mode/core.mjs', import.meta.url));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'english-core-'));

const BRIEF_MD = ['---', 'テーマ: weekly report export for the sales team', '---', '## 1 目的と使われ方', '- 書くこと: なぜ・誰が・どの業務の流れで',
  '- 例: The sales team exports the weekly report every Monday.', '- こうではない: 日本語で書いた行です', '- 迷っている・未定: Whether we keep the old CSV format or not',
  '- 問い（AI 2026-10-31）: Which report do you mean by the first one?', '  - The first one, but only for the monthly report', '- 読み（AI 2026-10-31）: Use the first option only for the monthly report.',
  '  - No, use it for every report we send out', '  - and keep the totals row at the top of it', '- こうではない: The export must not include draft rows at all',
  '- 例: /api/export returns the weekly report rows', '  - and the archived rows stay out of it', '- 決めたこと（AI 2026-10-31）: Keep the export on Mondays only', ''].join('\n');

test('parseToggle: the six forms, spaces, commas, repeated end punctuation, case and NFKC switch; a toggle inside a sentence does not', () => {
  for (const t of ['英語モードon', '英語モード on', 'English mode ON', '英語モード　オン。', 'englishmodeon', '英語モード、オン', '英語モードオン！！', 'Ｅｎｇｌｉｓｈ ｍｏｄｅ ｏｎ'])
    assert.equal(core.parseToggle(t), 'on', t);
  for (const t of ['英語モードoff', '英語モード オフ', 'ENGLISH MODE OFF.', 'english mode off!'])
    assert.equal(core.parseToggle(t), 'off', t);
  for (const t of ['英語モード on にして', 'please turn 英語モード on', '', '英語モード', 42, undefined])
    assert.equal(core.parseToggle(t), null, String(t));
});

test('isEnglish: four or more English words after removing pasted blocks, fences, inline code, paths and URLs, with no hiragana and at most 2,000 chars', () => {
  for (const t of ['Please refactor the parser module today.', 'Please check the スケジュール for 東京 and update the plan。', "OK, let's go now.", 'Let’s go now please', '  Please   run   the   tests'])
    assert.equal(core.isEnglish(t), true, t);
  for (const t of ['日本語の文です。please check this out today', 'yes please do', "OK, let's go.", '/review the whole branch now', '  /c/Dev is full, please clean it',
    '<pasted_content id="a">This is a long English paste here</pasted_content>', '```\nconst english = "many words are here";\n```',
    '```\nthis is english text without a closing fence', '`run all the tests now`', 'scripts/test/のテストを直して then run all tests again',
    'https://example.com/aを見て read this page please', 'Ｐｌｅａｓｅ ｒｕｎ ｔｈｅ ｔｅｓｔｓ', 'word '.repeat(401), '', null])
    assert.equal(core.isEnglish(t), false, String(t).slice(0, 40));
});

test('typedAnswer: removes whole option labels, longest first, so a label with a comma is not split', () => {
  assert.equal(core.typedAnswer('Yes, keep the current layout', ['Yes, keep the current layout', 'No']), '');
  assert.equal(core.typedAnswer('Option A, Option B', ['Option A', 'Option B']), '');
  assert.equal(core.typedAnswer('Option A, please also rename the folder', ['Option A', 'Option B']), 'please also rename the folder');
  assert.equal(core.typedAnswer('Option AB', ['Option A', 'Option AB']), '');
});

test('decide: owner-only, toggles write the per-harness per-session state, English gets the instruction, other text gets the mark', () => {
  const dir = tmp(); const base = { harness: 'claude', sessionId: 's1', dir, corePath: '/x/core.mjs' };
  assert.deepEqual(core.decide({ ...base, text: 'Please refactor the parser module today.' }), { kind: 'none' });
  assert.deepEqual(core.decide({ ...base, text: '英語モード on' }), { kind: 'toggle', on: true, notice: core.NOTICE_ON });
  assert.equal(fs.existsSync(path.join(dir, 'claude-s1')), true);
  assert.deepEqual(core.decide({ ...base, text: 'Please refactor the parser module today.' }), { kind: 'english', context: core.englishInstruction() + '\n' + core.markLine('/x/core.mjs') });
  assert.deepEqual(core.decide({ ...base, text: 'パーサを直して' }), { kind: 'mark', context: core.markLine('/x/core.mjs') });
  assert.deepEqual(core.decide({ ...base, text: '/clear' }), { kind: 'none' });
  for (const m of core.NON_OWNER_MARKERS) assert.deepEqual(core.decide({ ...base, text: `${m} x>Please refactor the parser module today.` }), { kind: 'none' }, m);
  assert.deepEqual(core.decide({ ...base, subagent: true, text: 'Please refactor the parser module today.' }), { kind: 'none' });
  assert.deepEqual(core.decide({ ...base, sessionId: 's2', text: 'Please refactor the parser module today.' }), { kind: 'none' });
  assert.deepEqual(core.decide({ ...base, harness: 'codex', text: 'Please refactor the parser module today.' }), { kind: 'none' });
  assert.deepEqual(core.decide({ ...base, text: '英語モード off' }), { kind: 'toggle', on: false, notice: core.NOTICE_OFF });
  assert.equal(fs.existsSync(path.join(dir, 'claude-s1')), false);
  assert.deepEqual(core.decide({ ...base, text: '英語モード off' }), { kind: 'toggle', on: false, notice: core.NOTICE_OFF }, 'off when already off');
  const fresh = path.join(tmp(), 'not-yet', 'english-mode');
  assert.equal(core.decide({ ...base, dir: fresh, text: '英語モード on' }).kind, 'toggle');
  assert.equal(fs.existsSync(path.join(fresh, 'claude-s1')), true, 'on creates the state folder');
  assert.deepEqual(core.decide({ ...base, text: undefined }), { kind: 'none' });
});

test('decideAnswer: only when on, owner-only, English typed text gets the answer instruction', () => {
  const dir = tmp(); core.setOn(dir, 'codex', 's1', true);
  const base = { harness: 'codex', sessionId: 's1', dir };
  assert.deepEqual(core.decideAnswer({ ...base, typed: 'please also rename the folder' }), { kind: 'english', context: core.answerInstruction() });
  assert.deepEqual(core.decideAnswer({ ...base, typed: '' }), { kind: 'none' });
  assert.deepEqual(core.decideAnswer({ ...base, typed: 'フォルダも直して' }), { kind: 'none' });
  assert.deepEqual(core.decideAnswer({ ...base, subagent: true, typed: 'please also rename the folder' }), { kind: 'none' });
  assert.deepEqual(core.decideAnswer({ ...base, sessionId: 's9', typed: 'please also rename the folder' }), { kind: 'none' });
});

test('the instruction texts carry the spec items and stay within 1,500 chars', () => {
  const e = core.englishInstruction(), a = core.answerInstruction();
  for (const w of ['オーナーが学習のために英語で書いたメッセージ', 'このターンでは作業をしない', '道具を使わず', '直した英文', '文法の間違いと理由', '語彙の言い換え', '論文調',
    '最適なプロンプト', '推測で埋めずに日本語で聞く', 'この指示で進めてよいですか？', 'もう一度許可を求めない', '成果物の言語はいつもどおり', 'Asked:', '用紙（PROCESS §6.7）を作りますか'])
    assert(e.includes(w), w);
  for (const w of ['これは問いへの答えである', '答えとして最適な英文', 'その答えで進めてよいですか？', '許可が出るまでその答えで進めない', '直した英文', '論文調']) assert(a.includes(w), w);
  const longMark = core.markLine('C:/Users/someone-with-a-long-name/.config/opencode/english-mode/core.mjs');
  assert((e + '\n' + longMark).length <= 1500 && a.length <= 1500, `${e.length} ${a.length}`);
  assert.equal(core.markLine('/x/core.mjs'), '英語モード: ON（用紙の判定: node "/x/core.mjs" brief <用紙のパス>）');
  assert.equal(core.toggleReply(true), '「英語モード: ON」とだけ答える。道具を使わない。');
  assert.equal(core.toggleReply(false), '「英語モード: OFF」とだけ答える。道具を使わない。');
  assert.equal(core.stateDir({ ENGLISH_MODE_DIR: '/d' }), '/d');
  assert.equal(core.stateDir({}), path.join(os.tmpdir(), 'english-mode'));
  assert.equal(core.stateDir({ ENGLISH_MODE_DIR: '' }), path.join(os.tmpdir(), 'english-mode'));
});

test('briefLines: owner-written values only; readings, questions, rulings, 書くこと and frontmatter are skipped; a line under a reading is a correction', () => {
  assert.deepEqual(core.briefLines(BRIEF_MD), [
    { line: 6, kind: '本文', text: '- 例: The sales team exports the weekly report every Monday.' },
    { line: 8, kind: '本文', text: '- 迷っている・未定: Whether we keep the old CSV format or not' },
    { line: 10, kind: '本文', text: '  - The first one, but only for the monthly report' },
    { line: 12, kind: '直し', text: '  - No, use it for every report we send out' },
    { line: 13, kind: '直し', text: '  - and keep the totals row at the top of it' },
    { line: 14, kind: '本文', text: '- こうではない: The export must not include draft rows at all' },
    { line: 15, kind: '本文', text: '- 例: /api/export returns the weekly report rows' },
    { line: 16, kind: '本文', text: '  - and the archived rows stay out of it' }]);
});

test('CLI brief prints one line per English line and the count; a missing file exits 2', () => {
  const file = path.join(tmp(), 'brief.md');
  fs.writeFileSync(file, BRIEF_MD);
  const r = spawnSync(process.execPath, [corePath, 'brief', file], { encoding: 'utf8' });
  const missing = spawnSync(process.execPath, [corePath, 'brief', path.join(tmp(), 'nope.md')], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.equal(r.stdout.split('\n').at(-2), 'english-lines: 8');
  assert.equal(r.stdout.split('\n')[3], '12\t直し\t  - No, use it for every report we send out');
  assert.equal(missing.status, 2); assert.notEqual(missing.stderr, '');
});

test('CLI brief runs when core.mjs is reached through a linked folder (R1 fix 5)', () => {
  const base = tmp();
  const link = path.join(base, 'linked');
  fs.symlinkSync(path.dirname(corePath), link, process.platform === 'win32' ? 'junction' : 'dir');
  try {
    const file = path.join(base, 'brief.md');
    fs.writeFileSync(file, BRIEF_MD);
    const r = spawnSync(process.execPath, [path.join(link, 'core.mjs'), 'brief', file], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.split('\n').at(-2), 'english-lines: 8');
  } finally {
    fs.unlinkSync(link);   // the link only; the folder it points at stays
  }
});

test('briefLines: a "- 例:" line and the lines indented under it are one block; a reading after the block at the same indent 0 makes only the lines under the reading corrections (R1 fix 9)', () => {
  const md = ['- 例: The sales team exports the weekly report every Monday.', '  - and the archived rows stay out of the export', '- 読み（AI 2026-10-31）: Export the weekly report every Monday without the archived rows.',
    '  - No, keep the archived rows on a separate sheet', ''].join('\n');
  assert.deepEqual(core.briefLines(md).map((r) => [r.line, r.kind]), [[1, '本文'], [2, '本文'], [4, '直し']]);
});

test('fix1: answerInstruction carries the Asked and no-reask items and the vocabulary hint; both texts say "など" and the form hint', () => {
  const a = core.answerInstruction(), e = core.englishInstruction();
  for (const w of ['Asked:', 'もう一度許可を求めない', 'ok・yes・はい・進めて など', '（より正確な語・専門の場で使う語）']) assert(a.includes(w), w);
  for (const w of ['埋めるのはオーナー', 'ok・yes・はい・進めて など']) assert(e.includes(w), w);
});

test('fix1: isEnglish handles a very long run without spaces in linear time', () => {
  const t0 = Date.now();
  assert.equal(core.isEnglish('a'.repeat(200000)), false);
  assert(Date.now() - t0 < 1000);
});

test('fix1: a blank line between a reading and its correction does not close the correction', () => {
  const md = ['- 読み（AI 2026-10-31）: Use it for the monthly report only.', '', '  - No, use it for every report we send out', '   ', '  - and keep the totals row at the top', ''].join('\n');
  assert.deepEqual(core.briefLines(md).map((r) => [r.line, r.kind]), [[3, '直し'], [5, '直し']]);
});

test('fix1: decide and decideAnswer ignore a missing, empty or path-like session id', () => {
  const dir = tmp();
  for (const sessionId of [undefined, '', 42, 'a/b', 'a\\b', '..', 'x..y']) {
    assert.deepEqual(core.decide({ harness: 'claude', sessionId, dir, corePath: '/x', text: '英語モード on' }), { kind: 'none' }, String(sessionId));
    assert.deepEqual(core.decideAnswer({ harness: 'claude', sessionId, dir, typed: 'please also rename the folder' }), { kind: 'none' }, String(sessionId));
  }
  assert.deepEqual(fs.readdirSync(dir), []);
});

test('briefLines: field values without Markdown bullets are checked like bulleted fields (V6 observed form)', () => {
  const md = [
    '書くこと: Explain why the project is needed.',
    '例: Please list files in the current folder.',
    '  Use a read-only command and do not recurse.',
    'こうではない: Do not modify any existing files.',
    '迷っている・未定：Whether hidden files should be included.',
    '- こうではない: Do not modify any existing files.',
  ].join('\n');
  assert.deepEqual(core.briefLines(md), [
    { line: 2, kind: '本文', text: '例: Please list files in the current folder.' },
    { line: 3, kind: '本文', text: '  Use a read-only command and do not recurse.' },
    { line: 4, kind: '本文', text: 'こうではない: Do not modify any existing files.' },
    { line: 5, kind: '本文', text: '迷っている・未定：Whether hidden files should be included.' },
    { line: 6, kind: '本文', text: '- こうではない: Do not modify any existing files.' },
  ]);
});

test('briefLines: field-shaped corrections below a reading remain corrections, until a sibling field (V6 review I-1)', () => {
  const md = [
    '- 読み（AI 2026-11-02）: Include all files in the report.',
    '  例: No, include only the final approved files.',
    '  - こうではない: Do not include any draft files.',
    'こうではない: Do not modify any existing files.',
    '  Keep every existing source file unchanged.',
  ].join('\n');
  assert.deepEqual(core.briefLines(md).map(({ line, kind }) => [line, kind]), [
    [2, '直し'], [3, '直し'], [4, '本文'], [5, '本文'],
  ]);
});
