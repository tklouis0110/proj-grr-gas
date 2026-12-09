// eval-gate: Codex の起動の引数とログ（exec --json）の読み方。
// 確かめた版（2026-11-07）: codex-cli 0.166.0。rollout（セッションの記録）の置き場と形は 2026-11-09 に同じ版で確かめた。
// 確かめた引数: exec --json --cd --sandbox workspace-write --add-dir --disable apps/browser_use/computer_use -c <plugins・mcp_servers の enabled=false>。
//   sandbox を外す引数は使わない。
// すべて投げずに値で返す。
import fs from 'node:fs';
import path from 'node:path';
import { emptyEvents } from './common.mjs';

export const name = 'codex';

export function configDir(home) {
  return path.join(home, '.codex');
}

function pathDirs(env) {
  const p = env.PATH ?? env.Path ?? '';
  return String(p).split(path.delimiter).filter(Boolean);
}
const isFile = f => { try { return fs.statSync(f).isFile(); } catch { return false; } };

export function resolveExe({ env = process.env, platform = process.platform } = {}) {
  const dirs = pathDirs(env);
  if (platform !== 'win32') {
    for (const d of dirs) { const f = path.join(d, 'codex'); if (isFile(f)) return { exe: f, pre: [] }; }
    return null;
  }
  for (const d of dirs) {
    if (isFile(path.join(d, 'codex.cmd')) || isFile(path.join(d, 'codex'))) {
      const js = path.join(d, 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
      if (isFile(js)) return { exe: process.execPath, pre: [js] };
    }
  }
  return null;
}

function pluginHasTools(home, mkt, pname) {
  const base = path.join(configDir(home), 'plugins', 'cache', mkt, pname);
  let vers;
  try { vers = fs.readdirSync(base, { withFileTypes: true }).filter(e => e.isDirectory()); } catch { return false; }
  for (const v of vers) {
    const dir = path.join(base, v.name);
    if (isFile(path.join(dir, '.mcp.json')) || isFile(path.join(dir, '.app.json'))) return true;
    try {
      const j = JSON.parse(fs.readFileSync(path.join(dir, '.codex-plugin', 'plugin.json'), 'utf8'));
      if (j && typeof j === 'object' && ('mcpServers' in j || 'apps' in j)) return true;
    } catch { /* なし・読めない */ }
  }
  return false;
}

// config.toml の見出しの行だけを読み、MCP・apps を持つプラグインと MCP サーバーを enabled=false にする値を返す。
export function codexOff(home, marketplace) {
  let toml;
  try { toml = fs.readFileSync(path.join(configDir(home), 'config.toml'), 'utf8'); } catch { return []; }
  const off = [];
  for (const line of toml.split(/\r?\n/)) {
    let m = line.match(/^\s*\[plugins\."([^"]+)"\]\s*(?:#.*)?$/);
    if (m) {
      const id = m[1];
      if (id === 'superpowers@' + marketplace) continue;
      const at = id.lastIndexOf('@');
      if (at <= 0) continue;
      if (pluginHasTools(home, id.slice(at + 1), id.slice(0, at))) off.push(`plugins."${id}".enabled=false`);
      continue;
    }
    m = line.match(/^\s*\[mcp_servers\.([A-Za-z0-9_-]+|"[^"]+")\]\s*(?:#.*)?$/);
    if (m) off.push(`mcp_servers.${m[1]}.enabled=false`);
  }
  return off;
}

export function command({ prompt, cwd, vault, engine, home, marketplace }) {
  if (engine) return { unsupported: 'その回だけ候補を読ませる手が無い' };
  const off = codexOff(home, marketplace).flatMap(v => ['-c', v]);
  return {
    args: ['exec', '--json', '--cd', cwd, '--sandbox', 'workspace-write',
      '--add-dir', vault,
      '--disable', 'apps', '--disable', 'browser_use', '--disable', 'computer_use',
      ...off, prompt],
    env: {},
  };
}

function stripQuote(s) {
  const t = s.trim();
  if (t.length >= 2 && t.startsWith("'") && t.endsWith("'")) return t.slice(1, -1).replace(/''/g, "'");
  if (t.length >= 2 && t.startsWith('"') && t.endsWith('"')) return t.slice(1, -1);
  return t;
}

export function unwrapShell(command) {
  const c = String(command);
  let m = c.match(/^"?[^"]*?(pwsh|powershell)(\.exe)?"?\s+(?:-NoProfile\s+)?-Command\s+([\s\S]*)$/i);
  if (m) return stripQuote(m[3]);
  m = c.match(/^(?:\/(?:usr\/)?bin\/)?(?:ba|z)?sh\s+-l?c\s+([\s\S]*)$/);
  if (m) return stripQuote(m[1]);
  return c;
}

// ---- 組を rollout で決める（v4.9.1） ----
// rollout は Codex が自分で書くセッションの記録（<home>/.codex/sessions/<年>/<月>/<日>/rollout-<時刻>-<thread_id>.jsonl。日付はその PC の
// 日付）。exec --json の item には時刻も、モデルの 1 回の呼び出しとの結び付きも無い。コードモード（1 回の custom_tool_call の exec の中で
// Promise.allSettled に並べたコマンド）では入れ子のコマンドが 1 件ずつずれて始まり、速いものは次が始まる前に終わるので、started と
// completed の重なりでは 1 回の呼び出しが割れる（2026-11-09 の本物の gate の E1 a）
const MODEL_CALL = /^(?:function_call|custom_tool_call|local_shell_call)$/;
const MODEL_OUTPUT = /^(?:function_call|custom_tool_call|local_shell_call)_output$/;
const TOOL_KIND = { CommandExecution: 'command_execution', FileChange: 'file_change', McpToolCall: 'mcp_tool_call' };
const CALL_KIND = { shell: 'command_execution', write: 'file_change', other: 'mcp_tool_call' };
// 字面は引用符・\・空白を外して比べる（exec --json の command は包みの引用符の中で \ を二重にすることがある）
const loose = s => String(s).replace(/["'`\\\s]/g, '');
const DAY_MS = 24 * 60 * 60 * 1000;
const two = n => String(n).padStart(2, '0');

// exec --json の thread.started の thread_id で rollout を探し、中身を返す。見つからない・読めなければ null。
// 探すのは now の日と前の日のフォルダ（日をまたいだ起動）
export function sessionLog(stdout, home, now = Date.now()) {
  let id = null;
  for (const line of String(stdout).split('\n')) {
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    if (o && o.type === 'thread.started' && typeof o.thread_id === 'string' && o.thread_id) { id = o.thread_id; break; }
  }
  if (!id) return null;
  for (const t of [now, now - DAY_MS]) {
    const d = new Date(t);
    const dir = path.join(configDir(home), 'sessions', String(d.getFullYear()), two(d.getMonth() + 1), two(d.getDate()));
    let names;
    try { names = fs.readdirSync(dir); } catch { continue; }
    const f = names.find(n => n.startsWith('rollout-') && n.endsWith(`-${id}.jsonl`));
    if (f === undefined) continue;
    try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return null; }
  }
  return null;
}

// rollout の道具の item（CommandExecution・FileChange・McpToolCall の item_completed）を始めた時刻（started_at_ms）の順に並べ、
// モデルの呼び出しの組の番号を付ける。組の境は、モデルの呼び出し（function_call・custom_tool_call・local_shell_call）が出力（*_output）の
// 後に現れた所で、境の時刻はその前の最後の出力の時刻（モデルは出力を受け取ってから次の呼び出しを出すので、前の組の item はそれより前に、
// 次の組の item はそれより後に始まる）。組の番号 = item の started_at_ms より前の境の数（番号は飛ぶことがある）。
// 返す値は [{ kind, command, start, batch }]。道具の item が無い・時刻の読めない item か出力がある・知らない呼び出しか出力の形（*_call・*_output）がある・読めなければ null
// 作りが合わなければ（呼び出しに call_id が無い・開いたままの同じ call_id、出力が開いた呼び出しと組にならない、開いた呼び出しが無い時の道具の item、
// 終わりに開いた呼び出しが残る）null。包みや型の名前が変わって境が見えなくなっても、全部を 1 つの組にしない（v4.9.1 の最終レビュー）。
// 境は、開いた呼び出しが無い時に現れた次の呼び出し（前の応答の呼び出しがみな出力を受け取った後）
export function rolloutBatches(text) {
  const bounds = [];
  const items = [];
  const open = new Set();
  let calls = 0, lastOutput = null;
  for (const line of String(text).split('\n')) {
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    const p = e && typeof e === 'object' ? e.payload : null;
    if (!p || typeof p !== 'object') continue;
    if (e.type === 'response_item' && MODEL_CALL.test(p.type ?? '')) {
      if (typeof p.call_id !== 'string' || !p.call_id || open.has(p.call_id)) return null;
      if (calls > 0 && open.size === 0) bounds.push(lastOutput);
      open.add(p.call_id);
      calls++;
    } else if (e.type === 'response_item' && MODEL_OUTPUT.test(p.type ?? '')) {
      const t = Date.parse(e.timestamp);
      if (!Number.isFinite(t) || !open.delete(p.call_id)) return null;
      lastOutput = t;
    } else if (e.type === 'response_item' && /_call$|_output$/.test(p.type ?? '')) {
      // 知らない呼び出し・出力の形（Codex の版上げ）。境を落とすと次の組の item が前の組に混ざり、E1 a を誤って成立にしうるので、組を決めない
      return null;
    } else if (e.type === 'event_msg' && p.type === 'item_completed' && p.item && TOOL_KIND[p.item.type]) {
      // 道具の item が終わった（item_completed が書かれた）時に開いた呼び出しが無ければ、読み飛ばした呼び出し（型の名前が変わった）か
      // 作りの合わない記録の item で、前の組に混ぜると E1 a を誤って成立にしうるので、組を決めない（v4.9.1 の最終レビューの残りの Minor）
      if (open.size === 0 || typeof p.started_at_ms !== 'number') return null;
      const c = p.item.command;
      const command = Array.isArray(c) ? (c.length ? String(c[c.length - 1]) : '') : typeof c === 'string' ? unwrapShell(c) : '';
      items.push({ kind: TOOL_KIND[p.item.type], command, start: p.started_at_ms });
    }
  }
  if (!items.length || open.size) return null;
  items.sort((a, b) => a.start - b.start);
  return items.map(it => ({ ...it, batch: bounds.filter(b => b < it.start).length }));
}

// exec --json の呼び出しを rollout の item と、種類と字面で 1 件ずつ結ぶ（同じ字面は始めた順。exec --json の順と rollout の始めた順は、
// 同じ組の中では一致しない）。全部が結べ、組の番号が呼び出しの順に減らなければ、組を rollout の番号（0 から詰めた番号）にして true。
// ほかは calls を変えずに false
function regroup(calls, rollout) {
  const rb = rolloutBatches(rollout);
  if (!rb || rb.length !== calls.length) return false;
  const used = new Set();
  const raw = [];
  for (const c of calls) {
    const k = CALL_KIND[c.kind];
    const j = rb.findIndex((r, i) => !used.has(i) && r.kind === k && (k !== 'command_execution' || loose(r.command) === loose(c.command)));
    if (j === -1) return false;
    used.add(j);
    raw.push(rb[j].batch);
  }
  for (let i = 1; i < raw.length; i++) if (raw[i] < raw[i - 1]) return false;
  const dense = new Map();
  raw.forEach((b, i) => {
    if (!dense.has(b)) dense.set(b, dense.size);
    calls[i].batch = dense.get(b);
  });
  return true;
}

const blank = (tool, kind, batch) => ({ tool, kind, command: '', paths: [], output: '', error: false, denied: false, batch });

// 組（Call.batch。common.mjs）: rollout（opts.rollout。sessionLog の返す中身）と結べれば、モデルの 1 回の呼び出しが 1 つの組
// （Events.batchFrom = 'rollout'）。結べなければ重なり（'overlap'）: 走っている呼び出し（started して completed していない）がある間に
// 現れた呼び出しは同じ組。走っているものが無い時に現れた呼び出しが新しい組を始める。id の無い item は走っている呼び出しに数えない
export function parse(text, { rollout = null } = {}) {
  const ev = emptyEvents();
  const byId = new Map();
  const running = new Set();
  let batch = -1;
  for (const line of String(text).split('\n')) {
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    if (!o || typeof o !== 'object') continue;
    try {
      const t = o.type;
      if (t === 'thread.started' || t === 'turn.started') ev.readable = true;
      else if (t === 'item.started' || t === 'item.completed') {
        ev.readable = true;
        const it = o.item;
        if (!it || typeof it !== 'object') continue;
        if (it.type === 'agent_message') {
          if (t === 'item.completed' && typeof it.text === 'string') { ev.texts.push(it.text); ev.final = it.text; }
          continue;
        }
        let call = byId.get(it.id);
        if (!call) {
          const b = running.size ? batch : batch + 1;
          if (it.type === 'command_execution') call = blank('command_execution', 'shell', b);
          else if (it.type === 'file_change') call = blank('file_change', 'write', b);
          else if (it.type === 'mcp_tool_call') call = blank(`${it.server ?? ''}.${it.tool ?? ''}`, 'other', b);
          else continue;
          batch = b;
          ev.calls.push(call);
          if (it.id != null) byId.set(it.id, call);
        }
        // id の無い item は completed と結び付けられないので、走っている呼び出しに数えない（組を開いたままにしない。review 1）
        if (it.id != null) {
          if (t === 'item.started') running.add(call);
          else running.delete(call);
        }
        if (it.type === 'command_execution') {
          if (typeof it.command === 'string') call.command = unwrapShell(it.command);
          if (typeof it.aggregated_output === 'string') call.output = it.aggregated_output;
          call.error = it.exit_code != null && it.exit_code !== 0;
        } else if (it.type === 'file_change' && Array.isArray(it.changes)) {
          call.paths = it.changes.map(c => c?.path).filter(p => typeof p === 'string');
        }
      } else if (t === 'turn.completed') {
        ev.readable = true;
        ev.ended = true;
        const u = o.usage;
        if (u) ev.usage = { input: u.input_tokens ?? 0, cached: u.cached_input_tokens ?? 0, output: u.output_tokens ?? 0 };
      } else if (t === 'turn.failed' || t === 'error') {
        ev.readable = true;
        ev.ended = true;
        const msg = o.message ?? o.error?.message;
        if (typeof msg === 'string') ev.texts.push(msg);
      }
    } catch { /* 飛ばす */ }
  }
  ev.batchFrom = typeof rollout === 'string' && regroup(ev.calls, rollout) ? 'rollout' : 'overlap';
  return ev;
}
