import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as core from '../english-mode/core.mjs';

const hookPath = fileURLToPath(new URL('../english-mode/hook.mjs', import.meta.url));
const corePath = fileURLToPath(new URL('../english-mode/core.mjs', import.meta.url)).replaceAll('\\', '/');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'english-hook-'));

function run(harness, input) {
  const r = spawnSync(process.execPath, [hookPath, harness], {
    input: typeof input === 'string' ? input : JSON.stringify(input),
    encoding: 'utf8',
    env: { ...process.env, ENGLISH_MODE_DIR: dir },
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
}
const ups = (prompt, extra) => ({ hook_event_name: 'UserPromptSubmit', session_id: 's1', prompt, ...extra });

test('Claude Code: the toggle blocks with the notice and suppresses the prompt; English gets the instruction; other text gets the mark; off says nothing', () => {
  assert.equal(run('claude', ups('Please refactor the parser module today.')), '');
  assert.deepEqual(JSON.parse(run('claude', ups('英語モード on'))),
    { decision: 'block', reason: core.NOTICE_ON, hookSpecificOutput: { hookEventName: 'UserPromptSubmit', suppressOriginalPrompt: true } });
  assert.deepEqual(JSON.parse(run('claude', ups('Please refactor the parser module today.'))),
    { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: core.englishInstruction() + '\n' + core.markLine(corePath) } });
  assert.deepEqual(JSON.parse(run('claude', ups('パーサを直して'))),
    { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: core.markLine(corePath) } });
  assert.equal(run('claude', ups('<task-notification>Please refactor the parser module today.')), '');
  assert.deepEqual(JSON.parse(run('claude', ups('英語モード off'))).reason, core.NOTICE_OFF);
});

test('Codex: no Claude-only fields, reason and systemMessage on the toggle, nothing for a subagent turn', () => {
  const on = JSON.parse(run('codex', ups('英語モード on')));
  assert.deepEqual(on, { decision: 'block', reason: core.NOTICE_ON, systemMessage: core.NOTICE_ON });
  assert.deepEqual(JSON.parse(run('codex', ups('Please refactor the parser module today.'))),
    { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: core.englishInstruction() + '\n' + core.markLine(corePath) } });
  assert.equal(run('codex', ups('Please refactor the parser module today.', { agent_id: 'a1', agent_type: 'worker' })), '');
});

test('Claude Code AskUserQuestion: only typed text and notes count; preview does not', () => {
  run('claude', ups('英語モード on'));
  const q = { questions: [{ question: 'Which layout?', options: [{ label: 'Keep the current layout' }, { label: 'Switch to tabs' }] }] };
  const post = (answers, annotations) => ({ hook_event_name: 'PostToolUse', session_id: 's1', tool_name: 'AskUserQuestion', tool_input: q, tool_response: { answers, ...(annotations ? { annotations } : {}) } });
  assert.equal(run('claude', post({ 'Which layout?': 'Keep the current layout' })), '');
  assert.deepEqual(JSON.parse(run('claude', post({ 'Which layout?': 'Switch to tabs, and also move the filter panel left' }))),
    { hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: core.answerInstruction() } });
  assert.notEqual(run('claude', post({ 'Which layout?': 'Switch to tabs' }, { 'Which layout?': { notes: 'please keep the old shortcut keys too' } })), '');
  assert.equal(run('claude', post({ 'Which layout?': 'Switch to tabs' }, { 'Which layout?': { preview: 'This preview text has many English words' } })), '');
  assert.equal(run('claude', { ...post({ 'Which layout?': 'Switch to tabs, and also move the filter panel left' }), tool_name: 'Bash' }), '');
});

test('Codex request_user_input: strings anywhere in tool_response, user_note: stripped, labels removed; never a bare reason', () => {
  run('codex', ups('英語モード on'));
  const q = { questions: [{ id: 'q1', header: 'Export', question: 'Which export format should the weekly report use?', options: [{ label: 'CSV' }, { label: 'Excel' }] }] };
  const post = tool_response => ({ hook_event_name: 'PostToolUse', session_id: 's1', tool_name: 'request_user_input', tool_input: q, tool_response });
  assert.equal(run('codex', post({ answers: { 'Which export?': { answers: ['CSV'] } } })), '');
  assert.equal(run('codex', post({ questions: [{ id: 'q1', header: 'Export', question: 'Which export format should the weekly report use?' }], answers: [{ id: 'q1', answers: ['CSV'] }] })), '', 'echoed question text is not typed text');
  for (const r of [{ answers: { 'Which export?': { answers: ['CSV', 'user_note: please keep the old column order too'] } } },
    { answers: [{ id: 'q1', answers: ['Excel but with the totals row at the top'] }] }]) {
    const out = JSON.parse(run('codex', post(r)));
    assert.deepEqual(out, { hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: core.answerInstruction() } });
  }
});

test('Codex request_user_input: a tool_response or tool_input given as a JSON string is read as JSON; a string that is not JSON prints nothing (R1 fix 1)', () => {
  run('codex', ups('英語モード on'));
  const q = { questions: [{ id: 'export_format', header: 'Export', question: 'Which export format should the weekly report use?', options: [{ label: 'CSV' }, { label: 'Keep the current column order' }] }] };
  const post = (tool_response, tool_input = q) => ({ hook_event_name: 'PostToolUse', session_id: 's1', tool_name: 'request_user_input', tool_input, tool_response });
  assert.equal(run('codex', post('{"answers":{"export_format":{"answers":["CSV"]}}}')), '', 'a chosen label in a JSON string');
  assert.equal(run('codex', post(JSON.stringify({ answers: { export_format: { answers: ['Keep the current column order'] } } }), JSON.stringify(q))), '', 'a long chosen label, the questions also a JSON string');
  assert.deepEqual(JSON.parse(run('codex', post(JSON.stringify({ answers: { export_format: { answers: ['CSV', 'user_note: please keep the totals row at the top'] } } })))),
    { hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: core.answerInstruction() } });
  assert.equal(run('codex', post('please keep the totals row at the top')), '', 'not JSON: nothing');
});

test('Claude Code AskUserQuestion: an answer key that matches no question still strips the labels of every question (R1 fix 2)', () => {
  run('claude', ups('英語モード on'));
  const q = { questions: [{ question: 'Which layout?', options: [{ label: 'Keep the current layout' }, { label: 'Switch to tabs' }] }] };
  const post = { hook_event_name: 'PostToolUse', session_id: 's1', tool_name: 'AskUserQuestion', tool_input: q, tool_response: { answers: { 'Which layout? ': 'Keep the current layout' } } };
  assert.equal(run('claude', post), '');
});

test('Claude Code AskUserQuestion: the "Chat about this" text in tool_response.response counts as typed (R1 fix 3)', () => {
  run('claude', ups('英語モード on'));
  const q = { questions: [{ question: 'Which layout?', options: [{ label: 'Keep the current layout' }, { label: 'Switch to tabs' }] }] };
  const post = { hook_event_name: 'PostToolUse', session_id: 's1', tool_name: 'AskUserQuestion', tool_input: q, tool_response: { answers: {}, response: 'I would like to talk about the filter panel first' } };
  assert.deepEqual(JSON.parse(run('claude', post)), { hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: core.answerInstruction() } });
});

test('Claude Code AskUserQuestion: the "(notes only)" answer value is not typed text; the notes still are (R1 fix 4)', () => {
  run('claude', ups('英語モード on'));
  const q = { questions: [{ question: 'Which cache?', options: [{ label: 'Memcached' }, { label: 'None' }] }] };
  const post = notes => ({ hook_event_name: 'PostToolUse', session_id: 's1', tool_name: 'AskUserQuestion', tool_input: q, tool_response: { answers: { 'Which cache?': '(notes only)' }, annotations: { 'Which cache?': { notes } } } });
  assert.equal(run('claude', post('use Redis')), '');
  assert.notEqual(run('claude', post('please use Redis for the sessions')), '');
});

test('broken or empty input exits 0 and prints nothing', () => {
  for (const h of ['claude', 'codex']) for (const raw of ['', 'not json', '{"hook_event_name":"UserPromptSubmit"}', '[]'])
    assert.equal(run(h, raw), '', `${h} ${raw}`);
});
