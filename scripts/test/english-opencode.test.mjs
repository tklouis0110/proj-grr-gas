import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.ENGLISH_MODE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'em-oc-'));
const here = path.dirname(fileURLToPath(import.meta.url));
const pluginUrl = new URL('../english-mode/opencode.mjs', import.meta.url).href;
const core = await import('../english-mode/core.mjs');
const { EnglishModePlugin } = await import(pluginUrl);
const corePath = fileURLToPath(new URL('../english-mode/core.mjs', import.meta.url)).replaceAll('\\', '/');

const parents = { c1: 's1' };
const toasts = [];
const client = {
  session: { get: async ({ path: { id } }) => ({ data: parents[id] ? { parentID: parents[id] } : {} }) },
  tui: { showToast: async (a) => toasts.push(a) },
};
const h = await EnglishModePlugin({ client });
const msg = (text) => ({ message: {}, parts: [{ id: 'prt1', type: 'text', text, messageID: 'm1', sessionID: 's1' }] });

test('the module exports exactly one function', async () => {
  const m = await import(pluginUrl);
  assert.deepEqual(Object.keys(m), ['EnglishModePlugin']); assert.equal(typeof m.EnglishModePlugin, 'function');
});

test('chat.message: the toggle rewrites the part and shows a toast; English adds a synthetic part with a prt id; other text adds the mark', async () => {
  const off = msg('Please refactor the parser module today.'); await h['chat.message']({ sessionID: 's1' }, off);
  assert.equal(off.parts.length, 1);
  const on = msg('英語モード on'); await h['chat.message']({ sessionID: 's1' }, on);
  assert.equal(on.parts[0].text, core.toggleReply(true));
  assert.deepEqual(toasts.at(-1), { body: { message: core.NOTICE_ON, variant: 'info' } });
  const en = msg('Please refactor the parser module today.'); await h['chat.message']({ sessionID: 's1' }, en);
  assert.equal(en.parts.length, 2);
  assert.deepEqual(en.parts[1], { id: 'prt1-en', type: 'text', text: core.englishInstruction() + '\n' + core.markLine(corePath), messageID: 'm1', sessionID: 's1', synthetic: true });
  const ja = msg('パーサを直して'); await h['chat.message']({ sessionID: 's1' }, ja);
  assert.equal(ja.parts[1].text, core.markLine(corePath));
});

test('chat.message does nothing in a child session, when session.get fails, or on a broken output', async () => {
  const c = msg('英語モード on'); c.parts[0].sessionID = 'c1';
  await h['chat.message']({ sessionID: 'c1' }, c);
  assert.equal(c.parts[0].text, '英語モード on');
  assert.equal(core.isOn(process.env.ENGLISH_MODE_DIR, 'opencode', 'c1'), false);
  const throwing = await EnglishModePlugin({ client: { ...client, session: { get: async () => { throw new Error('x'); } } } });
  const noData = await EnglishModePlugin({ client: { ...client, session: { get: async () => ({ error: {} }) } } });
  for (const hh of [throwing, noData]) {
    const m = msg('英語モード on'); await hh['chat.message']({ sessionID: 's9' }, m);
    assert.equal(m.parts[0].text, '英語モード on'); assert.equal(m.parts.length, 1);
  }
  assert.equal(core.isOn(process.env.ENGLISH_MODE_DIR, 'opencode', 's9'), false);
  await assert.doesNotReject(h['chat.message']({ sessionID: 's1' }, undefined));
});

test('tool.execute.after on question: typed answers get the answer instruction, chosen labels do not', async () => {
  const args = { questions: [{ question: 'Which export?', options: [{ label: 'CSV' }, { label: 'Excel' }] }] };
  const chosen = { title: '', output: 'User has answered your questions: "Which export?"="CSV".', metadata: { answers: [['CSV']] } };
  await h['tool.execute.after']({ tool: 'question', sessionID: 's1', callID: 'c', args }, chosen);
  assert.equal(chosen.output, 'User has answered your questions: "Which export?"="CSV".');
  const typed = { title: '', output: 'User has answered…', metadata: { answers: [['Excel but with the totals row at the top']] } };
  await h['tool.execute.after']({ tool: 'question', sessionID: 's1', callID: 'c', args }, typed);
  assert(typed.output.endsWith('\n\n' + core.answerInstruction()));
});

test('tool.execute.after ignores other tools, child sessions and broken input', async () => {
  const args = { questions: [{ question: 'q', options: [{ label: 'CSV' }] }] };
  const mk = () => ({ title: '', output: 'o', metadata: { answers: [['Excel but with the totals row at the top']] } });
  const other = mk(); await h['tool.execute.after']({ tool: 'bash', sessionID: 's1', callID: 'c', args }, other);
  core.setOn(process.env.ENGLISH_MODE_DIR, 'opencode', 'c1', true);
  core.setOn(process.env.ENGLISH_MODE_DIR, 'opencode', 's1', true);
  const child = mk(); await h['tool.execute.after']({ tool: 'question', sessionID: 'c1', callID: 'c', args }, child);
  assert.equal(other.output, 'o'); assert.equal(child.output, 'o');
  for (const get of [async () => { throw new Error('x'); }, async () => ({ error: {} })]) {
    const hh = await EnglishModePlugin({ client: { ...client, session: { get } } });
    const o = mk(); await hh['tool.execute.after']({ tool: 'question', sessionID: 's1', callID: 'c', args }, o);
    assert.equal(o.output, 'o');
  }
  const ok = mk(); await h['tool.execute.after']({ tool: 'question', sessionID: 's1', callID: 'c', args }, ok);
  assert(ok.output.endsWith('\n\n' + core.answerInstruction()));
  await assert.doesNotReject(h['tool.execute.after']({ tool: 'question', sessionID: 's1', callID: 'c' }, undefined));
  await assert.doesNotReject(h['tool.execute.after']({ tool: 'question', sessionID: 's1', callID: 'c' }, { output: 'o' }));
});

test('chat.message skips synthetic and ignored parts for judging and as the copy source', async () => {
  core.setOn(process.env.ENGLISH_MODE_DIR, 'opencode', 's1', true);
  const m = { message: {}, parts: [
    { id: 'prtS', type: 'text', text: 'Called the Read tool with the following input for the file.', messageID: 'm1', sessionID: 's1', synthetic: true },
    { id: 'prtI', type: 'text', text: 'Another generated english sentence for the file.', messageID: 'm1', sessionID: 's1', ignored: true },
    { id: 'prtU', type: 'text', text: 'パーサを直して', messageID: 'm1', sessionID: 's1' }] };
  await h['chat.message']({ sessionID: 's1' }, m);
  assert.equal(m.parts.length, 4);
  assert.deepEqual(m.parts[3], { id: 'prtU-en', type: 'text', text: core.markLine(corePath), messageID: 'm1', sessionID: 's1', synthetic: true });
  const only = { message: {}, parts: [{ id: 'p', type: 'text', text: 'Please refactor the parser module today.', synthetic: true }] };
  await h['chat.message']({ sessionID: 's1' }, only);
  assert.equal(only.parts.length, 1);
});
