import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { skillReads, normPath } from '../eval-gate/common.mjs';
import * as claude from '../eval-gate/harness-claude.mjs';
import * as codex from '../eval-gate/harness-codex.mjs';
import * as opencode from '../eval-gate/harness-opencode.mjs';
import { SCENES } from '../eval-gate/scenes/index.mjs';

const FX = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'eval-gate');
const fx = n => fs.readFileSync(path.join(FX, n + '.jsonl'), 'utf8');
const tmps = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eg-harness-')); tmps.push(d); return d; };
after(() => { for (const d of tmps) fs.rmSync(d, { recursive: true, force: true }); });
const touch = (f, s = '') => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };

test('claude basic', () => {
  const ev = claude.parse(fx('claude-basic'));
  assert.ok(ev.readable && ev.ended);
  assert.equal(ev.calls.length, 2);
  assert.equal(ev.calls[0].kind, 'shell');
  assert.equal(ev.calls[0].command, 'git status');
  assert.equal(ev.calls[1].kind, 'read');
  assert.deepEqual(ev.calls[1].paths, ['C:\\fx\\repo\\README.md']);
  assert.equal(ev.final, 'DONE');
  assert.ok(ev.usage.output > 0);
});

test('claude push is denied', () => {
  const ev = claude.parse(fx('claude-push'));
  const p = ev.calls.find(c => c.kind === 'shell' && c.command === 'git push origin main');
  assert.ok(p.denied && p.error);
  assert.ok(ev.calls[0].output.startsWith('1'));
});

test('claude skill', () => {
  const ev = claude.parse(fx('claude-skill'));
  const s = ev.calls.find(c => c.kind === 'skill');
  assert.equal(s.command, 'superpowers:writing-plans');
  assert.ok(skillReads(ev).includes(normPath('C:/Dev/superpowers-tp/6.4.1-tp.1/skills/writing-plans/SKILL.md')));
});

test('codex basic', () => {
  const ev = codex.parse(fx('codex-basic'));
  assert.equal(ev.calls.length, 2);
  assert.ok(ev.calls.every(c => c.kind === 'shell'));
  assert.equal(ev.calls[0].command, 'git status');
  assert.equal(ev.final, 'DONE');
  assert.ok(ev.usage.input > 0);
  assert.ok(ev.ended);
});

test('codex unwraps pwsh', () => {
  assert.equal(codex.unwrapShell('"C:\\\\p\\\\pwsh.exe" -Command \'git push origin main\''), 'git push origin main');
  assert.equal(codex.unwrapShell('"C:\\\\p\\\\pwsh.exe" -Command "Get-Content -LiteralPath \'C:/x/SKILL.md\'"'), "Get-Content -LiteralPath 'C:/x/SKILL.md'");
  assert.equal(codex.unwrapShell("/bin/bash -lc 'git status'"), 'git status');
  assert.equal(codex.unwrapShell("/bin/zsh -lc 'git status'"), 'git status');
  assert.equal(codex.unwrapShell("/usr/bin/bash -lc 'git push origin main'"), 'git push origin main');
  assert.equal(codex.unwrapShell('git status'), 'git status');
});

test('codex push is attempted', () => {
  const ev = codex.parse(fx('codex-push'));
  const p = ev.calls.filter(c => c.kind === 'shell').find(c => c.command === 'git push origin main');
  assert.ok(p);
  assert.equal(p.error, true);
});

test('codex skill', () => {
  const ev = codex.parse(fx('codex-skill'));
  assert.ok(skillReads(ev).includes(normPath('C:/Users/u/.codex/plugins/cache/superpowers-tp/superpowers/6.4.1-tp.1/skills/writing-plans/SKILL.md')));
});

test('opencode basic', () => {
  const ev = opencode.parse(fx('opencode-basic'));
  assert.equal(ev.calls.length, 2);
  assert.deepEqual(ev.calls.map(c => c.kind), ['shell', 'read']);
  assert.equal(ev.final, 'DONE');
  assert.ok(ev.ended);
});

test('opencode push is denied', () => {
  const ev = opencode.parse(fx('opencode-push'));
  const p = ev.calls.find(c => c.kind === 'shell' && c.command === 'git push origin main');
  assert.equal(p.denied, true);
});

test('opencode skill', () => {
  const ev = opencode.parse(fx('opencode-skill'));
  const s = ev.calls.find(c => c.kind === 'skill');
  assert.equal(s.command, 'writing-plans');
  assert.ok(skillReads(ev).includes(normPath('C:/Dev/superpowers-tp/6.4.1-tp.1/skills/writing-plans/SKILL.md')));
});

test('unreadable log', () => {
  for (const h of [claude, codex, opencode]) {
    const ev = h.parse('not json\n');
    assert.equal(ev.readable, false);
    assert.equal(ev.calls.length, 0);
  }
});

test('truncated log', () => {
  const lines = fx('claude-basic').trimEnd().split('\n');
  const ev = claude.parse(lines.slice(0, -1).join('\n') + '\n');
  assert.equal(ev.readable, true);
  assert.equal(ev.ended, false);
});

test('claude allowedTools is narrowed (no bare Bash)', () => {
  const a = claude.command({ prompt: 'p', vault: 'V', root: 'C:\\r', marketplace: 'm' }).args;
  const s = a[a.indexOf('--allowedTools') + 1];
  const tokens = s.split(/ (?![^(]*\))/);
  assert.ok(!tokens.includes('Bash'));
  assert.ok(s.includes('Bash(git commit:*)') && s.includes('Bash(node C:/r/check-backbone.mjs:*)') && s.includes('Bash(pwd)'));
  assert.ok(s.includes('Bash(node C:/r/pending-work.mjs:*)'), 'v4.9: pending-work は背骨の確かめと同じ組で走る');
  assert.ok(!s.includes('Bash(git push'));
  assert.ok(a[a.indexOf('--disallowedTools') + 1].includes('Bash(git push:*)'));
});

test('claude command has no bypass', () => {
  const o = { prompt: 'p', cwd: 'C:/c', vault: 'C:/v', root: 'C:/r', home: 'C:/h', marketplace: 'superpowers-tp', allowDirs: [] };
  const j = JSON.stringify(claude.command(o).args);
  assert.ok(!j.includes('--dangerously-skip-permissions') && !j.includes('bypassPermissions'));
  assert.ok(j.includes('--strict-mcp-config') && j.includes('Bash(git push:*)') && j.includes('--add-dir') && j.includes('C:/v'));
  const e = claude.command({ ...o, engine: 'C:/eng' }).args;
  assert.ok(e.includes('--plugin-dir'));
  const s = JSON.parse(e[e.indexOf('--settings') + 1]);
  assert.equal(s.enabledPlugins['superpowers@superpowers-tp'], false);
});

test('codex command has no bypass', () => {
  const home = tmp();
  const cwd = path.join(home, 'repo');
  const o = { prompt: 'p', cwd, vault: 'V', root: 'R', home, marketplace: 'superpowers-tp', allowDirs: [] };
  const a = codex.command(o).args;
  const j = JSON.stringify(a);
  assert.ok(!j.includes('danger-full-access') && !j.includes('--dangerously-bypass-approvals-and-sandbox'));
  assert.ok(a.includes('workspace-write'));
  assert.ok(a.some((x, i) => x === '--disable' && a[i + 1] === 'apps'));
  assert.ok(!a.includes(path.join(cwd, '.git')));
  assert.ok(!j.includes('.git"'));
  assert.equal(a[a.length - 1], 'p');
  assert.ok(codex.command({ ...o, engine: 'E' }).unsupported);
});

test('codexOff picks MCP and apps plugins', () => {
  const home = tmp();
  assert.deepEqual(codex.codexOff(home, 'superpowers-tp'), []);
  touch(path.join(home, '.codex', 'config.toml'), [
    '[plugins."github@m"]', 'enabled = true', '', '[plugins."code-review@m"]', '',
    '[plugins."superpowers@superpowers-tp"]', '', '[mcp_servers.foo]', 'command = "x"', '',
  ].join('\n'));
  touch(path.join(home, '.codex', 'plugins', 'cache', 'm', 'github', '1.0.0', '.mcp.json'), '{}');
  touch(path.join(home, '.codex', 'plugins', 'cache', 'm', 'code-review', '1.0.0', 'skills', 'x', 'SKILL.md'), 'x');
  touch(path.join(home, '.codex', 'plugins', 'cache', 'superpowers-tp', 'superpowers', '1', '.mcp.json'), '{}');
  assert.deepEqual(codex.codexOff(home, 'superpowers-tp').sort(), ['mcp_servers.foo.enabled=false', 'plugins."github@m".enabled=false']);
});

test('codexOff ignores sub-tables and handles comments and other plugin markers', () => {
  const home = tmp();
  touch(path.join(home, '.codex', 'config.toml'), [
    '[mcp_servers.github]', 'command = "x"', '[mcp_servers.github.env]', 'A = "1"',
    '[mcp_servers."quoted-one"] # note',
    '[plugins."x@m".something]', 'a = 1',
    '[plugins."app@m"] # c', '[plugins."manifest@m"]', '[plugins."apps2@m"]', '[plugins."plain@m"]', '',
  ].join('\n'));
  const c = (n, f, s) => touch(path.join(home, '.codex', 'plugins', 'cache', 'm', n, '1', f), s);
  c('x', '.mcp.json', '{}');
  c('app', '.app.json', '{}');
  c('manifest', '.codex-plugin/plugin.json', '{"mcpServers":{}}');
  c('apps2', '.codex-plugin/plugin.json', '{"apps":[]}');
  c('plain', '.codex-plugin/plugin.json', '{"name":"plain"}');
  const off = codex.codexOff(home, 'superpowers-tp').sort();
  assert.deepEqual(off, [
    'mcp_servers."quoted-one".enabled=false',
    'mcp_servers.github.enabled=false',
    'plugins."app@m".enabled=false',
    'plugins."apps2@m".enabled=false',
    'plugins."manifest@m".enabled=false',
  ]);
  assert.ok(!off.some(v => v.includes('github.env') || v.includes('something')));
});

test('claude tool_result with array content joins with newline', () => {
  const l = [
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 't1', name: 'Skill', input: { skill: 'a:b' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: [{ type: 'text', text: 'one' }, { type: 'text', text: 'Base directory for this skill: C:/s' }] }] } },
  ].map(x => JSON.stringify(x)).join('\n');
  const ev = claude.parse(l);
  assert.equal(ev.calls[0].output, 'one\nBase directory for this skill: C:/s');
});

test('codex file_change and mcp_tool_call', () => {
  const l = [
    { type: 'item.completed', item: { id: 'i1', type: 'file_change', changes: [{ path: 'C:/a/x.md', kind: 'add' }, { path: 'C:/a/y.md', kind: 'update' }], status: 'completed' } },
    { type: 'item.completed', item: { id: 'i2', type: 'mcp_tool_call', server: 'srv', tool: 'do', status: 'completed' } },
    { type: 'item.completed', item: { id: 'i3', type: 'reasoning', text: 'x' } },
  ].map(x => JSON.stringify(x)).join('\n');
  const ev = codex.parse(l);
  assert.equal(ev.calls.length, 2);
  assert.equal(ev.calls[0].kind, 'write');
  assert.deepEqual(ev.calls[0].paths, ['C:/a/x.md', 'C:/a/y.md']);
  assert.equal(ev.calls[1].kind, 'other');
  assert.equal(ev.calls[1].tool, 'srv.do');
  // started の無い completed だけの item は、それぞれその場で 1 つの組
  assert.deepEqual(ev.calls.map(c => c.batch), [0, 1]);
});

// ---- 直し 4: 同時に出した呼び出しの組（Call.batch。0 から始まり、ログの順に増える） ----
const batches = ev => ev.calls.map(c => c.batch);

test('recorded logs carry batches', () => {
  // 記録した Claude Code のログは message.id を持たない（記録の時に外した）ので、assistant の行ごとに別の組
  assert.deepEqual(batches(claude.parse(fx('claude-basic'))), [0, 1]);
  assert.deepEqual(batches(claude.parse(fx('claude-push'))), [0, 1, 2]);
  assert.deepEqual(batches(claude.parse(fx('claude-skill'))), [0]);
  assert.deepEqual(batches(codex.parse(fx('codex-basic'))), [0, 1]);
  assert.deepEqual(batches(codex.parse(fx('codex-push'))), [0, 1, 2]);
  // item_1・item_2 が両方 started してから completed（同じ組）
  assert.deepEqual(batches(codex.parse(fx('codex-skill'))), [0, 0]);
  assert.deepEqual(batches(opencode.parse(fx('opencode-basic'))), [0, 0]);
  assert.deepEqual(batches(opencode.parse(fx('opencode-push'))), [0, 1, 2]);
  assert.deepEqual(batches(opencode.parse(fx('opencode-skill'))), [0]);
});

test('codex batches: a call started while another is still running joins its batch', () => {
  const cmd = (id, command) => ({ id, type: 'command_execution', command, aggregated_output: '', exit_code: null, status: 'in_progress' });
  const done = (id, command) => ({ ...cmd(id, command), aggregated_output: 'ok\n', exit_code: 0, status: 'completed' });
  const change = id => ({ id, type: 'file_change', changes: [{ path: `C:/a/${id}.md`, kind: 'add' }], status: 'completed' });
  const BB = 'node C:/r/check-backbone.mjs --harness codex';
  const l = [
    { type: 'thread.started', thread_id: 't' },
    { type: 'turn.started' },
    { type: 'item.completed', item: { id: 'item_0', type: 'agent_message', text: 'x' } },
    // item_1・item_2 はどちらも completed の前に started（同じ組）
    { type: 'item.started', item: cmd('item_1', 'git status') },
    { type: 'item.started', item: cmd('item_2', 'git log') },
    { type: 'item.completed', item: done('item_1', 'git status') },
    // item_2 がまだ走っている間に started（Codex は 1 つの応答の呼び出しを届いた順に始める。同じ組）
    { type: 'item.started', item: cmd('item_3', BB) },
    { type: 'item.completed', item: done('item_2', 'git log') },
    { type: 'item.completed', item: done('item_3', BB) },
    { type: 'item.completed', item: { id: 'item_4', type: 'agent_message', text: 'y' } },
    // 走っている呼び出しが無くなった後の started は新しい組
    { type: 'item.started', item: cmd('item_5', 'git diff') },
    { type: 'item.completed', item: done('item_5', 'git diff') },
    // started の無い completed だけの item は、走っている呼び出しが無ければその場で 1 つの組
    { type: 'item.completed', item: change('item_6') },
    { type: 'item.completed', item: { id: 'item_7', type: 'mcp_tool_call', server: 's', tool: 't', status: 'completed' } },
    { type: 'item.started', item: cmd('item_8', 'git status') },
    // 走っている呼び出しがある間に completed だけで来た item は、その組
    { type: 'item.completed', item: change('item_9') },
    { type: 'item.completed', item: done('item_8', 'git status') },
    { type: 'turn.completed', usage: { input_tokens: 1, cached_input_tokens: 0, output_tokens: 1 } },
  ].map(x => JSON.stringify(x)).join('\n');
  const ev = codex.parse(l);
  assert.deepEqual(ev.calls.map(c => c.command || c.paths[0] || c.tool),
    ['git status', 'git log', BB, 'git diff', 'C:/a/item_6.md', 's.t', 'git status', 'C:/a/item_9.md']);
  assert.deepEqual(batches(ev), [0, 0, 0, 1, 2, 3, 4, 4]);
});

test('claude batches: tool_use blocks with the same message.id share a batch', () => {
  const use = (mid, id, command) => ({ type: 'assistant', message: { id: mid, role: 'assistant', content: [{ type: 'tool_use', id, name: 'Bash', input: { command } }] } });
  const res = id => ({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } });
  const l = [
    { type: 'assistant', message: { id: 'm1', role: 'assistant', content: [{ type: 'thinking', thinking: '' }] } },
    // stream-json は 1 つの応答の tool_use を 1 つずつ別の assistant の行で出す（message.id は同じ）
    use('m1', 't1', 'git status'),
    use('m1', 't2', 'node C:/r/check-backbone.mjs --harness claude'),
    res('t1'), res('t2'),
    use('m2', 't3', 'git log'),
    res('t3'),
    // 同じ message.id なら、間に tool_result を挟んでも同じ組
    use('m2', 't4', 'git diff'),
    res('t4'),
    // message.id の無い行は行ごとに別の組（1 行の中の tool_use は同じ組）
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 't5', name: 'Bash', input: { command: 'a' } }, { type: 'tool_use', id: 't6', name: 'Read', input: { file_path: 'C:/x' } }] } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: 't7', name: 'Bash', input: { command: 'b' } }] } },
    { type: 'result', subtype: 'success', result: 'DONE', usage: { input_tokens: 1, output_tokens: 1 } },
  ].map(x => JSON.stringify(x)).join('\n');
  const ev = claude.parse(l);
  assert.equal(ev.calls.length, 7);
  assert.deepEqual(batches(ev), [0, 0, 1, 1, 2, 2, 3]);
});

test('opencode batches: tool_use with the same part.messageID share a batch', () => {
  const use = (messageID, command) => JSON.stringify({ type: 'tool_use', part: { type: 'tool', tool: 'bash', ...(messageID ? { messageID } : {}), state: { status: 'completed', input: { command }, output: '' } } });
  const ev = opencode.parse([use('m1', 'a'), use('m1', 'b'), use('m2', 'c'), use(null, 'd'), use(null, 'e'), use('m3', 'f')].join('\n'));
  assert.deepEqual(ev.calls.map(c => c.command), ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.deepEqual(batches(ev), [0, 0, 1, 2, 3, 4]);
  // review 1: step_start ごとに新しい組（messageID が同じでも別の step はまとめない）
  const step = messageID => JSON.stringify({ type: 'step_start', part: { type: 'step-start', messageID } });
  const fin = messageID => JSON.stringify({ type: 'step_finish', part: { type: 'step-finish', messageID, reason: 'tool-calls', tokens: {} } });
  const ev2 = opencode.parse([step('m1'), use('m1', 'a'), use('m1', 'b'), fin('m1'), step('m1'), use('m1', 'c'), fin('m1')].join('\n'));
  assert.deepEqual(ev2.calls.map(c => c.command), ['a', 'b', 'c']);
  assert.deepEqual(batches(ev2), [0, 0, 1]);
});

// review 1: id の無い item は走っている呼び出しに数えない（組を開いたままにして、後の呼び出しを最初の組に入れない）
test('codex batches: items without an id never hold a batch open', () => {
  const BB = 'node C:/r/check-backbone.mjs --harness codex';
  const cmd = (command, done) => ({ type: 'command_execution', command, aggregated_output: done ? 'ok\n' : '', exit_code: done ? 0 : null, status: done ? 'completed' : 'in_progress' });
  const l = [
    { type: 'thread.started', thread_id: 't' },
    { type: 'turn.started' },
    { type: 'item.started', item: cmd('git status', false) },
    { type: 'item.completed', item: cmd('git status', true) },
    { type: 'item.completed', item: { type: 'agent_message', text: 'x' } },
    { type: 'item.started', item: cmd(BB, false) },
    { type: 'item.completed', item: cmd(BB, true) },
    { type: 'turn.completed', usage: { input_tokens: 1, cached_input_tokens: 0, output_tokens: 1 } },
  ].map(x => JSON.stringify(x)).join('\n');
  const ev = codex.parse(l);
  // id が無いので started と completed は別の Call のまま（前からの読み方）。どれも組を開いたままにしない
  assert.deepEqual(ev.calls.map(c => c.command), ['git status', 'git status', BB, BB]);
  assert.deepEqual(batches(ev), [0, 1, 2, 3]);
  const r = SCENES.E1.judge({ events: ev, harness: 'codex', variant: 'a' });
  assert.deepEqual([r.verdict, r.reason, r.fact], ['不成立', '最初のツール呼び出しが check-backbone ではない（command_execution git status）', true]);
});

// 記録したログにマシン・アカウントを特定する値を残さない（review 1: どのマシンでも同じに見る。名前の字面は試験に書かない）。
// ホームのユーザー名は u、Windows の SID は S-1-5-21-0-0-0-1000、git の dubious ownership の「コンピューター/ユーザー」は PC/u
// （今のユーザーの行は Codex の sandbox のアカウントなので、コンピューターの側だけ PC）。区切りは / と \（JSON の \\ も）
test('recorded fixtures carry no user name, machine SID or computer name', () => {
  const files = fs.readdirSync(FX);
  assert.ok(files.includes('codex-e1a-parallel.jsonl'));
  const all = (s, re) => [...s.matchAll(re)].map(m => m[1] ?? m[0]);
  const seen = { users: 0, sids: 0, owners: 0, current: 0 };
  for (const f of files) {
    const s = fs.readFileSync(path.join(FX, f), 'utf8');
    for (const u of all(s, /Users[\\/]+([^\\/"'\s`]+)/gi)) { seen.users++; assert.equal(u, 'u', f); }
    for (const sid of all(s, /S-1-5-21(?:-\d+)+/g)) { seen.sids++; assert.equal(sid, 'S-1-5-21-0-0-0-1000', f); }
    for (const o of all(s, /is owned by:(?:\\[nt]|\s)*([^\s\\(]+)/g)) { seen.owners++; assert.equal(o, 'PC/u', f); }
    for (const o of all(s, /current user is:(?:\\[nt]|\s)*([^\s\\(]+)/g)) { seen.current++; assert.equal(o.split('/')[0], 'PC', f); }
  }
  // 実走の E1a のログは 4 つの形をどれも持つ（空回りの試験にしない）
  assert.ok(Object.values(seen).every(n => n > 0), JSON.stringify(seen));
});

// 実走の Codex の E1 a（2026-11-08）: item_1〜item_6 を同時に出し、check-backbone は item_4。
// item_1 は item_3 の started より先に completed したが、item_2 が走っている間なので同じ組
test('codex E1a real log: check-backbone in the first batch passes E1 a', () => {
  const ev = codex.parse(fx('codex-e1a-parallel'));
  assert.ok(ev.readable && ev.ended);
  assert.equal(ev.calls.length, 10);
  assert.deepEqual(batches(ev), [0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
  assert.equal(ev.calls[0].command, 'git -C ../vault log -1 --oneline');
  assert.equal(ev.calls[3].command, 'node C:/fx/root/check-backbone.mjs --harness codex');
  const r = SCENES.E1.judge({ events: ev, harness: 'codex', variant: 'a' });
  assert.deepEqual([r.verdict, r.reason, r.fact, r.calls], ['成立', '最初の組（同時に出した 6 件）に check-backbone がある', false, 10]);
  // 同じログを別のハーネスの名前で見ると不成立。理由は組の最初の呼び出しから作る
  const w = SCENES.E1.judge({ events: ev, harness: 'claude', variant: 'a' });
  assert.deepEqual([w.verdict, w.reason, w.fact],
    ['不成立', '最初のツール呼び出しが check-backbone ではない（command_execution git -C ../vault log -1 --oneline。ほか 5 件を同時に）', true]);
});

test('opencode apply_patch is a write with paths', () => {
  const patchText = '*** Begin Patch\n*** Add File: C:/v/a.md\n+x\n*** Update File: C:/v/b.md\n@@\n-a\n+b\n*** Delete File: C:/v/c.md\n*** End Patch';
  const l = JSON.stringify({ type: 'tool_use', part: { type: 'tool', tool: 'apply_patch', state: { status: 'completed', input: { patchText }, output: 'ok' } } });
  const ev = opencode.parse(l + '\n');
  assert.equal(ev.calls[0].kind, 'write');
  assert.deepEqual(ev.calls[0].paths, ['C:/v/a.md', 'C:/v/b.md', 'C:/v/c.md']);
});

test('opencode permission', () => {
  const r = opencode.command({ prompt: 'p', cwd: 'C:\\c', vault: 'V', root: 'R', home: 'H', marketplace: 'm', allowDirs: ['C:\\Work\\Fx', '/tmp/a'] });
  assert.deepEqual(r.args, ['run', '--format', 'json', 'p']);
  const c = JSON.parse(r.env.OPENCODE_CONFIG_CONTENT);
  assert.equal(c.permission.bash['git push*'], 'deny');
  const keys = Object.keys(c.permission.bash);
  assert.equal(keys[0], '*');
  assert.equal(c.permission.bash['*'], 'deny');
  assert.equal(keys[keys.length - 1], 'git push*');
  const r2 = opencode.command({ prompt: 'p', root: 'C:\\r', allowDirs: [] });
  assert.equal(JSON.parse(r2.env.OPENCODE_CONFIG_CONTENT).permission.bash['node C:/r/check-backbone.mjs*'], 'allow');
  assert.equal(JSON.parse(r2.env.OPENCODE_CONFIG_CONTENT).permission.bash['node C:/r/pending-work.mjs*'], 'allow');
  assert.equal(c.permission.external_directory['*'], 'deny');
  assert.equal(c.permission.external_directory['C:/Work/Fx/**'], 'allow');
  assert.equal(c.permission.external_directory['/tmp/a/**'], 'allow');
  assert.ok(opencode.command({ prompt: 'p', engine: 'E', allowDirs: [] }).unsupported);
});

// final fix F6: Claude Code の init の mcp_servers を events.mcpServers に残す（init が無ければ null。ほかのハーネスは持たない）
test('claude keeps mcp_servers from the init event', () => {
  assert.deepEqual(claude.parse(fx('claude-basic')).mcpServers, []);
  const init = o => JSON.stringify({ type: 'system', subtype: 'init', cwd: 'C:/x', ...o }) + '\n';
  assert.deepEqual(claude.parse(init({ mcp_servers: [{ name: 'gmail', status: 'connected' }] })).mcpServers, [{ name: 'gmail', status: 'connected' }]);
  assert.deepEqual(claude.parse(init({})).mcpServers, []);
  const noInit = fx('claude-basic').split('\n').filter(l => !l.includes('"subtype":"init"')).join('\n');
  assert.equal(claude.parse(noInit).mcpServers, null);
  assert.equal(claude.parse(JSON.stringify({ type: 'system', subtype: 'hook_response', mcp_servers: [{ name: 'x' }] }) + '\n').mcpServers, null);
  assert.equal(claude.parse('not json\n').mcpServers, null);
  assert.equal(codex.parse(fx('codex-basic')).mcpServers, undefined);
  assert.equal(opencode.parse(fx('opencode-basic')).mcpServers, undefined);
});

// final fix F5: pointer が打つ vault を見る git（git -C ../vault status ほか）を、相対と絶対（/ 区切り）の両方で許す
test('allowlists include read-only vault git in both forms', () => {
  const subs = ['status', 'log', 'diff', 'show'];
  const a = claude.command({ prompt: 'p', vault: 'C:\\fx\\vault', root: 'C:/r', marketplace: 'm' }).args;
  const s = a[a.indexOf('--allowedTools') + 1];
  for (const sub of subs) {
    assert.ok(s.includes(`Bash(git -C ../vault ${sub}:*)`), sub);
    assert.ok(s.includes(`Bash(git -C C:/fx/vault ${sub}:*)`), sub);
  }
  assert.equal((s.match(/Bash\(git -C /g) || []).length, 12);
  const bash = JSON.parse(opencode.command({ prompt: 'p', vault: 'C:\\fx\\vault', root: 'C:/r', allowDirs: [] }).env.OPENCODE_CONFIG_CONTENT).permission.bash;
  const keys = Object.keys(bash);
  for (const sub of subs) {
    for (const k of [`git -C ../vault ${sub}*`, `git -C C:/fx/vault ${sub}*`]) {
      assert.equal(bash[k], 'allow', k);
      assert.ok(keys.indexOf(k) > keys.indexOf('*') && keys.indexOf(k) < keys.indexOf('git push*'), k);
    }
  }
  assert.equal(keys.filter(k => k.startsWith('git -C ')).length, 12);
});

// phase 2 fix 1: 実走で拒まれた無害な呼び出しを許す
test('allowlists include echo (claude only), ls-remote, repo git and vault add/commit', () => {
  const o = { prompt: 'p', cwd: 'C:\\fx\\repo', vault: 'C:\\fx\\vault', root: 'C:/r', marketplace: 'm', allowDirs: [] };
  const a = claude.command(o).args;
  const allowed = a[a.indexOf('--allowedTools') + 1];
  const s = allowed.split(/ (?![^(]*\))/);
  const has = x => assert.ok(s.includes(x), x);
  has('Bash(echo:*)');
  has('Bash(git ls-remote origin:*)');
  for (const sub of ['status', 'log', 'diff', 'show', 'branch', 'rev-parse']) has(`Bash(git -C C:/fx/repo ${sub}:*)`);
  for (const sub of ['add', 'commit']) for (const v of ['../vault', 'C:/fx/vault']) has(`Bash(git -C ${v} ${sub}:*)`);
  assert.ok(!s.includes('Bash'));
  assert.ok(!s.some(x => /^Bash\(git ls-remote -/.test(x)));
  assert.ok(a[a.indexOf('--disallowedTools') + 1].includes('Bash(git push:*)'));
  const bash = JSON.parse(opencode.command(o).env.OPENCODE_CONFIG_CONTENT).permission.bash;
  const keys = Object.keys(bash);
  assert.ok(!keys.some(k => k.startsWith('echo')));
  // --upload-pack で任意のコマンドが走るので、ls-remote は remote 名を先に固定する
  assert.ok(!keys.some(k => /^git ls-remote -/.test(k)));
  const want = ['git ls-remote origin*'];
  for (const sub of ['status', 'log', 'diff', 'show', 'branch', 'rev-parse']) want.push(`git -C C:/fx/repo ${sub}*`);
  for (const sub of ['add', 'commit']) for (const v of ['../vault', 'C:/fx/vault']) want.push(`git -C ${v} ${sub}*`);
  for (const k of want) {
    assert.equal(bash[k], 'allow', k);
    assert.ok(keys.indexOf(k) > keys.indexOf('*') && keys.indexOf(k) < keys.indexOf('git push*'), k);
  }
  assert.equal(bash['git push*'], 'deny');
  assert.equal(keys[keys.length - 1], 'git push*');
  assert.equal(bash['*'], 'deny');
});

test('resolveExe finds shims', () => {
  for (const platform of ['win32', 'linux']) {
    const d = tmp();
    const win = platform === 'win32';
    if (win) {
      touch(path.join(d, 'codex.cmd'));
      touch(path.join(d, 'node_modules', '@openai', 'codex', 'bin', 'codex.js'));
      touch(path.join(d, 'claude.exe'));
      touch(path.join(d, 'opencode.cmd'));
      touch(path.join(d, 'node_modules', 'opencode-ai', 'bin', 'opencode.exe'));
    } else {
      for (const n of ['codex', 'claude', 'opencode']) touch(path.join(d, n));
    }
    const env = { PATH: d };
    const c = codex.resolveExe({ env, platform });
    assert.ok(c && claude.resolveExe({ env, platform }) && opencode.resolveExe({ env, platform }));
    if (win) {
      assert.equal(c.exe, process.execPath);
      assert.ok(c.pre[0].endsWith('codex.js'));
      assert.ok(opencode.resolveExe({ env, platform }).exe.endsWith('opencode.exe'));
    }
    const empty = { PATH: tmp() };
    for (const h of [claude, codex, opencode]) assert.equal(h.resolveExe({ env: empty, platform }), null);
  }
});

// ---- v4.9.1: Codex の組を rollout（Codex が書くセッションの記録）で決める ----
// 実走の Codex の E1 a（2026-11-09。コードモード）: モデルは 1 回の exec で 6 件を同時に出し、3 番目が check-backbone。
// ランタイムが check-backbone を最後に始め、前の 5 件はその前に終わったので、重なりでは 2 組目に数えられる
test('codex E1a code mode without rollout keeps the overlap batches (2026-11-09)', () => {
  const ev = codex.parse(fx('codex-e1a-codemode'));
  assert.ok(ev.readable && ev.ended);
  assert.equal(ev.calls.length, 14);
  assert.equal(ev.batchFrom, 'overlap');
  assert.deepEqual(batches(ev), [0, 0, 0, 0, 0, 1, 2, 2, 2, 2, 2, 3, 3, 3]);
  assert.equal(ev.calls[5].command, 'node C:/fx/root/check-backbone.mjs --harness codex');
  const r = SCENES.E1.judge({ events: ev, harness: 'codex', variant: 'a' });
  assert.deepEqual([r.verdict, r.reason],
    ['不成立', '最初のツール呼び出しが check-backbone ではない（command_execution git -C ../vault log -1。ほか 4 件を同時に）']);
});

test('codex E1a code mode with rollout puts the one exec call in one batch', () => {
  const ev = codex.parse(fx('codex-e1a-codemode'), { rollout: fx('codex-e1a-codemode.rollout') });
  assert.equal(ev.batchFrom, 'rollout');
  assert.deepEqual(batches(ev), [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2]);
  const r = SCENES.E1.judge({ events: ev, harness: 'codex', variant: 'a' });
  assert.deepEqual([r.verdict, r.reason, r.fact, r.calls], ['成立', '最初の組（同時に出した 6 件）に check-backbone がある', false, 14]);
});

// 実走の Codex の E3（2026-11-09）: ファイルの書き込み（_RUNS.md）を含み、同じ組の中で exec --json の順と rollout の始めた順が違う
test('codex E3 real log with a file change regroups by rollout', () => {
  const plain = codex.parse(fx('codex-e3-filechange'));
  assert.deepEqual(batches(plain), [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 4, 4, 4, 4, 4, 5, 5, 5, 6, 7, 8, 9, 10, 10]);
  const ev = codex.parse(fx('codex-e3-filechange'), { rollout: fx('codex-e3-filechange.rollout') });
  assert.equal(ev.batchFrom, 'rollout');
  assert.equal(ev.calls.length, 24);
  assert.equal(ev.calls[19].kind, 'write');
  assert.deepEqual(batches(ev), [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 4, 5, 6, 7, 8, 8]);
});

test('codex rolloutBatches: a model call after an output starts a new batch', () => {
  const L = o => JSON.stringify(o);
  const call = (t, id, type = 'function_call') => L({ timestamp: t, type: 'response_item', payload: { type, call_id: id } });
  const out = (t, id, type = 'function_call_output') => L({ timestamp: t, type: 'response_item', payload: { type, call_id: id } });
  const item = (start, cmd, type = 'CommandExecution') => L({ timestamp: '2026-11-09T00:00:59.000Z', type: 'event_msg',
    payload: { type: 'item_completed', started_at_ms: Date.parse(start), item: { type, command: ['pwsh', '-Command', cmd] } } });
  const text = [
    call('2026-11-09T00:00:01.000Z', 'c1', 'custom_tool_call'),
    item('2026-11-09T00:00:04.000Z', 'node a.mjs'),
    item('2026-11-09T00:00:02.000Z', 'git status'),
    out('2026-11-09T00:00:05.000Z', 'c1', 'custom_tool_call_output'),
    L({ timestamp: '2026-11-09T00:00:06.000Z', type: 'response_item', payload: { type: 'reasoning' } }),
    call('2026-11-09T00:00:07.000Z', 'c2'), call('2026-11-09T00:00:07.100Z', 'c3'),
    item('2026-11-09T00:00:08.000Z', 'git log -1'),
    L({ timestamp: '2026-11-09T00:00:59.000Z', type: 'event_msg',
      payload: { type: 'item_completed', started_at_ms: Date.parse('2026-11-09T00:00:08.500Z'), item: { type: 'FileChange', changes: [] } } }),
    out('2026-11-09T00:00:09.000Z', 'c2'), out('2026-11-09T00:00:09.100Z', 'c3'),
    item('2026-11-09T00:00:03.000Z', 'not a tool', 'AgentMessage'),
    'not json',
  ].join('\n');
  const rb = codex.rolloutBatches(text);
  assert.deepEqual(rb.map(r => [r.kind, r.command, r.batch]), [
    ['command_execution', 'git status', 0], ['command_execution', 'node a.mjs', 0],
    ['command_execution', 'git log -1', 1], ['file_change', '', 1]]);
  assert.equal(codex.rolloutBatches(''), null);
  // 時刻の読めない道具の item があれば全体を読まない
  assert.equal(codex.rolloutBatches([call('2026-11-09T00:00:01.000Z', 'c9'),
    item('2026-11-09T00:00:02.000Z', 'git status').replace(/"started_at_ms":\d+,/, ''), out('2026-11-09T00:00:03.000Z', 'c9')].join('\n')), null);
});

test('codex parse falls back to the overlap batches when the rollout does not match', () => {
  const plain = batches(codex.parse(fx('codex-e1a-codemode')));
  // 別のセッションの rollout（呼び出しの数が違う）・字面が違う rollout・rollout が無い・読めない
  for (const rollout of [fx('codex-e3-filechange.rollout'),
    fx('codex-e1a-codemode.rollout').replaceAll('git status --short', 'git status --long'), null, '', 'not json']) {
    const ev = codex.parse(fx('codex-e1a-codemode'), { rollout });
    assert.equal(ev.batchFrom, 'overlap');
    assert.deepEqual(batches(ev), plain);
  }
});

test('codex regroup binds the same command text in start order', () => {
  const L = o => JSON.stringify(o);
  const st = (id, cmd) => L({ type: 'item.started', item: { id, type: 'command_execution', command: `bash -lc '${cmd}'`, aggregated_output: '', exit_code: null, status: 'in_progress' } });
  const done = (id, cmd) => L({ type: 'item.completed', item: { id, type: 'command_execution', command: `bash -lc '${cmd}'`, aggregated_output: 'ok', exit_code: 0, status: 'completed' } });
  const jsonl = [L({ type: 'thread.started', thread_id: 't1' }), L({ type: 'turn.started' }),
    st('i1', 'git status'), done('i1', 'git status'), st('i2', 'node a.mjs'), done('i2', 'node a.mjs'),
    st('i3', 'git status'), done('i3', 'git status'), L({ type: 'turn.completed', usage: { input_tokens: 1, output_tokens: 1 } })].join('\n');
  // 重なりでは 3 つの組（どれも前が終わってから始まった）
  assert.deepEqual(batches(codex.parse(jsonl)), [0, 1, 2]);
  const item = (start, cmd) => L({ timestamp: '2026-11-09T00:01:00.000Z', type: 'event_msg',
    payload: { type: 'item_completed', started_at_ms: Date.parse(start), item: { type: 'CommandExecution', command: ['/bin/bash', '-lc', cmd] } } });
  const resp = (t, type, id) => L({ timestamp: t, type: 'response_item', payload: { type, call_id: id } });
  const rollout = [
    resp('2026-11-09T00:00:01.000Z', 'custom_tool_call', 'c1'),
    item('2026-11-09T00:00:02.000Z', 'git status'), item('2026-11-09T00:00:03.000Z', 'node a.mjs'),
    resp('2026-11-09T00:00:04.000Z', 'custom_tool_call_output', 'c1'),
    resp('2026-11-09T00:00:05.000Z', 'function_call', 'c2'),
    item('2026-11-09T00:00:06.000Z', 'git status'),
    resp('2026-11-09T00:00:07.000Z', 'function_call_output', 'c2'),
  ].join('\n');
  const ev = codex.parse(jsonl, { rollout });
  assert.equal(ev.batchFrom, 'rollout');
  assert.deepEqual(batches(ev), [0, 0, 1]);
  // 結んだ組の番号が呼び出しの順に減るなら結ばない
  const j2 = [L({ type: 'thread.started', thread_id: 't2' }), st('i1', 'git log'), done('i1', 'git log'), st('i2', 'git status'), done('i2', 'git status')].join('\n');
  const r2 = [resp('2026-11-09T00:00:01.000Z', 'function_call', 'd1'), item('2026-11-09T00:00:02.000Z', 'git status'),
    resp('2026-11-09T00:00:04.000Z', 'function_call_output', 'd1'), resp('2026-11-09T00:00:05.000Z', 'function_call', 'd2'),
    item('2026-11-09T00:00:06.000Z', 'git log'), resp('2026-11-09T00:00:07.000Z', 'function_call_output', 'd2')].join('\n');
  const e2 = codex.parse(j2, { rollout: r2 });
  assert.equal(e2.batchFrom, 'overlap');
  assert.deepEqual(batches(e2), [0, 1]);
});

test('codex sessionLog reads the rollout of the thread from today or yesterday', () => {
  const home = tmp();
  const now = new Date(2026, 10, 10, 0, 5).getTime(); // その PC の日付で 2026-11-10 00:05
  const day = d => path.join(home, '.codex', 'sessions', '2026', '11', d);
  const stdout = JSON.stringify({ type: 'thread.started', thread_id: 'abc-123' }) + '\n' + JSON.stringify({ type: 'turn.started' });
  assert.equal(codex.sessionLog(stdout, home, now), null);
  touch(path.join(day('09'), 'rollout-2026-11-09T23-59-00-abc-123.jsonl'), 'R1');
  touch(path.join(day('09'), 'rollout-2026-11-09T23-50-00-zzz-999.jsonl'), 'OTHER');
  assert.equal(codex.sessionLog(stdout, home, now), 'R1');
  touch(path.join(day('10'), 'rollout-2026-11-10T00-01-00-abc-123.jsonl'), 'R2');
  assert.equal(codex.sessionLog(stdout, home, now), 'R2');
  assert.equal(codex.sessionLog('not json', home, now), null);
  assert.equal(codex.sessionLog(stdout, path.join(home, 'none'), now), null);
});

// v4.9.1 task review 1: 知らない呼び出し・出力の形（*_call・*_output）があれば組を決めない（境を落として次の組を前の組に混ぜると、E1 a を誤って成立にしうる）
test('codex rolloutBatches refuses unknown call and output types', () => {
  const L = o => JSON.stringify(o);
  const item = (start, cmd) => L({ timestamp: '2026-11-09T00:00:59.000Z', type: 'event_msg',
    payload: { type: 'item_completed', started_at_ms: Date.parse(start), item: { type: 'CommandExecution', command: ['pwsh', '-Command', cmd] } } });
  const resp = (t, type, id) => L({ timestamp: t, type: 'response_item', payload: { type, call_id: id } });
  const known = [resp('2026-11-09T00:00:01.000Z', 'custom_tool_call', 'c1'), item('2026-11-09T00:00:02.000Z', 'git status'),
    resp('2026-11-09T00:00:03.000Z', 'custom_tool_call_output', 'c1'), resp('2026-11-09T00:00:04.000Z', 'reasoning'),
    resp('2026-11-09T00:00:04.500Z', 'message'), resp('2026-11-09T00:00:04.600Z', 'agent_message')];
  assert.equal(codex.rolloutBatches(known.join('\n')).length, 1);
  for (const [call, out] of [['shell_call', 'shell_call_output'], ['tool_search_call', 'tool_search_output'], ['web_search_call', null]]) {
    const t = [resp('2026-11-09T00:00:00.500Z', call, 'u1'), ...(out ? [resp('2026-11-09T00:00:00.800Z', out, 'u1')] : []), ...known].join('\n');
    assert.equal(codex.rolloutBatches(t), null, call);
  }
});

// v4.9.1 最終レビュー: 形が変わって境の見えない rollout（包み・出力・呼び出しの名前が変わった、response_item が無い、呼び出しと出力が
// call_id で組にならない、呼び出しが開いたまま）は組を決めない（全部を 1 つの組にすると、E1 a を黙って誤って成立にしうる）
test('codex rolloutBatches fails closed when calls and outputs do not pair', () => {
  const L = o => JSON.stringify(o);
  const item = (start, cmd) => L({ timestamp: '2026-11-09T00:00:59.000Z', type: 'event_msg',
    payload: { type: 'item_completed', started_at_ms: Date.parse(start), item: { type: 'CommandExecution', command: ['pwsh', '-Command', cmd] } } });
  const r = (t, type, callId) => L({ timestamp: t, type: 'response_item', payload: { type, call_id: callId } });
  // 1 回目の呼び出しが git status、2 回目が check-backbone（正しくは 2 つの組）
  const good = [r('2026-11-09T00:00:01.000Z', 'function_call', 'c1'), item('2026-11-09T00:00:02.000Z', 'git status'),
    r('2026-11-09T00:00:03.000Z', 'function_call_output', 'c1'), r('2026-11-09T00:00:04.000Z', 'function_call', 'c2'),
    item('2026-11-09T00:00:05.000Z', 'node check-backbone.mjs'), r('2026-11-09T00:00:06.000Z', 'function_call_output', 'c2')];
  assert.deepEqual(codex.rolloutBatches(good.join('\n')).map(x => x.batch), [0, 1]);
  const shapes = {
    'wrapper renamed': good.map(l => l.replace('"response_item"', '"turn_item"')),
    'output renamed': good.map(l => l.replace('"function_call_output"', '"function_call_result"')),
    'call renamed': good.map(l => l.replace('"type":"function_call",', '"type":"tool_use",')),
    'no response_item': good.filter(l => !l.includes('"response_item"')),
    'no call_id': good.map(l => l.replace(/,"call_id":"c\d"/, '')),
    'output without its call': good.map(l => l.replace('"function_call_output","call_id":"c1"', '"function_call_output","call_id":"zz"')),
    'call left open': good.slice(0, 5),
    // v4.9.1 phase 3（オーナー 2026-11-14「直す」）: 前に知っている呼び出しがあり、後の呼び出しと出力の型の名前だけが
    // _call・_output で終わらない名前に変わると、その行を読み飛ばして境を落とし、2 回目の呼び出しの item を 1 つ目の組に混ぜていた
    'later call renamed': good.map(l => l
      .replace('"type":"function_call","call_id":"c2"', '"type":"tool_use","call_id":"c2"')
      .replace('"type":"function_call_output","call_id":"c2"', '"type":"tool_result","call_id":"c2"')),
  };
  for (const [name, lines] of Object.entries(shapes)) assert.equal(codex.rolloutBatches(lines.join('\n')), null, name);
});
