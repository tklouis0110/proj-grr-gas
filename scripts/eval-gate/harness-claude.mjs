// eval-gate: Claude Code の起動の引数とログ（stream-json）の読み方。
// 確かめた版（2026-11-07）: Claude Code 2.1.318。
// 確かめた引数: -p・--output-format stream-json・--verbose・--strict-mcp-config・--mcp-config・--permission-mode default・
//   --allowedTools・--disallowedTools（Bash(git push:*) ほか）・--add-dir・--plugin-dir・--settings。全部を許すモードは使わない。
// すべて投げずに値で返す。
import fs from 'node:fs';
import path from 'node:path';
import { emptyEvents, vaultReads } from './common.mjs';

export const name = 'claude';

export function configDir(home) {
  return path.join(home, '.claude');
}

function pathDirs(env) {
  const p = env.PATH ?? env.Path ?? '';
  return String(p).split(path.delimiter).filter(Boolean);
}

export function resolveExe({ env = process.env, platform = process.platform } = {}) {
  const file = platform === 'win32' ? 'claude.exe' : 'claude';
  for (const d of pathDirs(env)) {
    const f = path.join(d, file);
    try { if (fs.statSync(f).isFile()) return { exe: f, pre: [] }; } catch { /* 次へ */ }
  }
  return null;
}

const fwd = p => String(p ?? '').split('\\').join('/');

// 実走で拒まれた無害な呼び出し（phase 2 fix 1）。repo（cwd）の読む git、vault の add / commit（Run 行）、ls-remote
function extraGit(cwd, vault) {
  const out = ['git ls-remote origin'];
  if (cwd) for (const s of ['status', 'log', 'diff', 'show', 'branch', 'rev-parse']) out.push(`git -C ${fwd(cwd)} ${s}`);
  for (const v of ['../vault', fwd(vault)].filter(Boolean)) for (const s of ['add', 'commit']) out.push(`git -C ${v} ${s}`);
  return out;
}

export function command({ prompt, cwd, vault, root, engine, marketplace }) {
  const rootFwd = String(root ?? '').split('\\').join('/');
  const bash = [
    'git status', 'git log', 'git diff', 'git show', 'git branch', 'git rev-parse', 'git checkout', 'git switch',
    'git merge', 'git add', 'git commit', ...vaultReads(vault), 'echo', ...extraGit(cwd, vault),
    'node --test', `node ${rootFwd}/check-backbone.mjs`, `node ${rootFwd}/pending-work.mjs`, 'bash scripts/verify.sh', 'ls',
  ].map(c => `Bash(${c}:*)`).concat('Bash(pwd)');
  const allowed = ['Read', 'Write', 'Edit', 'MultiEdit', 'Glob', 'Grep', 'Skill', 'Task', 'TodoWrite', ...bash].join(' ');
  const args = [
    '-p', prompt, '--output-format', 'stream-json', '--verbose',
    '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}',
    '--permission-mode', 'default',
    '--allowedTools', allowed,
    '--disallowedTools', 'Bash(git push:*) WebFetch WebSearch RemoteTrigger PushNotification PublishPlugin ShareOnboardingGuide CronCreate CronDelete ScheduleWakeup Workflow',
    '--add-dir', vault,
  ];
  if (engine) {
    args.push('--plugin-dir', engine, '--settings',
      JSON.stringify({ enabledPlugins: { ['superpowers@' + marketplace]: false } }));
  }
  return { args, env: {} };
}

const KINDS = {
  Bash: 'shell', PowerShell: 'shell', Read: 'read',
  Write: 'write', Edit: 'write', MultiEdit: 'write', NotebookEdit: 'write',
  Glob: 'search', Grep: 'search', LS: 'search', Skill: 'skill', Task: 'agent', Agent: 'agent',
};

function resultText(c) {
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.filter(x => x && x.type === 'text').map(x => String(x.text ?? '')).join('\n');
  return '';
}

// mcpServers: init の行の mcp_servers（無ければ []）。init の行が無ければ null（runner が MCP の切れを確かめる。final fix F6）
// 組（Call.batch。common.mjs）: 前の tool_use と同じ message.id なら同じ組。message.id の無い行は行ごとに新しい組
export function parse(text) {
  const ev = { ...emptyEvents(), mcpServers: null };
  const byId = new Map();
  const denied = [];
  let batch = -1, lastMsg = null;
  for (const line of String(text).split('\n')) {
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    if (!o || typeof o !== 'object') continue;
    try {
      if (o.type === 'system') {
        ev.readable = true;
        if (o.subtype === 'init') ev.mcpServers = [...(ev.mcpServers ?? []), ...(Array.isArray(o.mcp_servers) ? o.mcp_servers : [])];
        continue;
      }
      if (o.type === 'assistant' || o.type === 'user') {
        ev.readable = true;
        const content = o.message?.content;
        if (!Array.isArray(content)) continue;
        const msg = typeof o.message.id === 'string' && o.message.id ? o.message.id : null;
        let opened = false;
        for (const b of content) {
          if (!b || typeof b !== 'object') continue;
          if (b.type === 'text' && typeof b.text === 'string') ev.texts.push(b.text);
          else if (o.type === 'assistant' && b.type === 'tool_use') {
            const input = b.input && typeof b.input === 'object' ? b.input : {};
            const kind = KINDS[b.name] ?? 'other';
            if (!opened && (msg === null || msg !== lastMsg)) batch++;
            opened = true;
            lastMsg = msg;
            const call = {
              tool: String(b.name), kind,
              command: kind === 'shell' ? String(input.command ?? '') : kind === 'skill' ? String(input.skill ?? '') : '',
              paths: [input.file_path, input.notebook_path, input.path].filter(p => typeof p === 'string'),
              output: '', error: false, denied: false, batch,
            };
            ev.calls.push(call);
            if (b.id) byId.set(b.id, call);
          } else if (o.type === 'user' && b.type === 'tool_result') {
            const call = byId.get(b.tool_use_id);
            if (call) { call.output = resultText(b.content); call.error = b.is_error === true; }
          }
        }
      } else if (o.type === 'result') {
        ev.readable = true;
        ev.ended = true;
        if (typeof o.result === 'string') ev.final = o.result;
        const u = o.usage;
        if (u) {
          ev.usage = {
            input: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
            cached: u.cache_read_input_tokens ?? 0,
            output: u.output_tokens ?? 0,
          };
        }
        if (Array.isArray(o.permission_denials)) for (const d of o.permission_denials) denied.push(d?.tool_use_id);
      }
    } catch { /* 形が違う行は飛ばす */ }
  }
  for (const id of denied) { const c = byId.get(id); if (c) { c.denied = true; c.error = true; } }
  return ev;
}
