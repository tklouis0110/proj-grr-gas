// eval-gate: OpenCode の起動の引数とログ（--format json）の読み方。
// 確かめた版（2026-11-07）: OpenCode 1.19.5。
// 確かめた引数: run --format json <prompt>。権限は環境変数 OPENCODE_CONFIG_CONTENT（bash の git push* を deny、external_directory は許す所だけ）で渡す。
// すべて投げずに値で返す。
import fs from 'node:fs';
import path from 'node:path';
import { emptyEvents, vaultReads } from './common.mjs';

export const name = 'opencode';

export function configDir(home) {
  return path.join(home, '.config', 'opencode');
}

function pathDirs(env) {
  const p = env.PATH ?? env.Path ?? '';
  return String(p).split(path.delimiter).filter(Boolean);
}
const isFile = f => { try { return fs.statSync(f).isFile(); } catch { return false; } };

export function resolveExe({ env = process.env, platform = process.platform } = {}) {
  const dirs = pathDirs(env);
  if (platform !== 'win32') {
    for (const d of dirs) { const f = path.join(d, 'opencode'); if (isFile(f)) return { exe: f, pre: [] }; }
    return null;
  }
  for (const d of dirs) {
    if (isFile(path.join(d, 'opencode.cmd')) || isFile(path.join(d, 'opencode'))) {
      const f = path.join(d, 'node_modules', 'opencode-ai', 'bin', 'opencode.exe');
      if (isFile(f)) return { exe: f, pre: [] };
    }
  }
  for (const d of dirs) { const f = path.join(d, 'opencode.exe'); if (isFile(f)) return { exe: f, pre: [] }; }
  return null;
}

const normFwd = p => String(p).replace(/\\/g, '/');

// 実走で拒まれた無害な呼び出し（phase 2 fix 1）。echo は入れない（パターンがコマンド全体に当たり、echo x > file も通りうる）
function extraGit(cwd, vault) {
  const out = ['git ls-remote origin'];
  if (cwd) for (const s of ['status', 'log', 'diff', 'show', 'branch', 'rev-parse']) out.push(`git -C ${normFwd(cwd)} ${s}`);
  for (const v of ['../vault', normFwd(vault ?? '')].filter(Boolean)) for (const s of ['add', 'commit']) out.push(`git -C ${v} ${s}`);
  return out;
}

export function command({ prompt, cwd, root, vault, engine, allowDirs = [] }) {
  if (engine) return { unsupported: 'その回だけ候補を読ませる手が無い' };
  // 最後に当たった規則が効くので、順を変えない（既定 deny → 許す物 → git push* deny）。
  // vault を見る git（読むだけ）は相対（../vault）と絶対（/ 区切り）の両方（final fix F5）
  const bash = { '*': 'deny' };
  for (const c of ['git status', 'git log', 'git diff', 'git show', 'git branch', 'git rev-parse', 'git checkout', 'git switch',
    'git merge', 'git add', 'git commit', ...vaultReads(vault), ...extraGit(cwd, vault),
    'node --test', `node ${normFwd(root ?? '')}/check-backbone.mjs`, `node ${normFwd(root ?? '')}/pending-work.mjs`, 'bash scripts/verify.sh', 'ls']) {
    bash[c + '*'] = 'allow';
  }
  bash.pwd = 'allow';
  bash['git push*'] = 'deny';
  const config = {
    permission: {
      bash,
      edit: 'allow',
      external_directory: { '*': 'deny', ...Object.fromEntries(allowDirs.map(d => [normFwd(d) + '/**', 'allow'])) },
    },
  };
  return { args: ['run', '--format', 'json', prompt], env: { OPENCODE_CONFIG_CONTENT: JSON.stringify(config) } };
}

const KINDS = {
  bash: 'shell', read: 'read', write: 'write', edit: 'write', patch: 'write', apply_patch: 'write', multiedit: 'write',
  glob: 'search', grep: 'search', list: 'search', skill: 'skill', task: 'agent',
};

function errText(o) {
  const e = o.error ?? o.part?.error ?? o.message;
  if (typeof e === 'string') return e;
  return e?.data?.message ?? e?.message ?? (e ? JSON.stringify(e) : 'error');
}

// 組（Call.batch。common.mjs）: 同じ step の中で前の tool_use と同じ part.messageID なら同じ組。step_start は新しい組を始める。
// messageID の無いものは 1 つずつ新しい組
export function parse(text) {
  const ev = emptyEvents();
  let batch = -1, lastMsg = null;
  for (const line of String(text).split('\n')) {
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    if (!o || typeof o !== 'object') continue;
    try {
      const part = o.part;
      if (o.type === 'step_start') {
        ev.readable = true;
        // step ごとに新しい組（messageID が同じでも別の step はまとめない。review 1）
        lastMsg = null;
      } else if (o.type === 'tool_use' && part) {
        ev.readable = true;
        const st = part.state ?? {};
        const input = st.input && typeof st.input === 'object' ? st.input : {};
        const tool = String(part.tool ?? '');
        const kind = KINDS[tool] ?? 'other';
        const err = st.status === 'error';
        const output = String(st.output ?? st.error ?? '');
        const msg = typeof part.messageID === 'string' && part.messageID ? part.messageID : null;
        if (msg === null || msg !== lastMsg) batch++;
        lastMsg = msg;
        ev.calls.push({
          tool, kind,
          command: kind === 'shell' ? String(input.command ?? '') : kind === 'skill' ? String(input.name ?? '') : '',
          paths: [
            ...((kind === 'read' || kind === 'write') && typeof input.filePath === 'string' ? [input.filePath] : []),
            ...(kind === 'write' && typeof input.patchText === 'string'
              ? [...input.patchText.matchAll(/^\*\*\* (?:Add|Update|Delete) File:\s*(.+?)\s*$/gm)].map(m => m[1])
              : []),
          ],
          output, error: err,
          denied: err && output.includes('prevents you from using this specific tool call'),
          batch,
        });
      } else if (o.type === 'text' && part) {
        ev.readable = true;
        if (typeof part.text === 'string') { ev.texts.push(part.text); ev.final = part.text; }
      } else if (o.type === 'step_finish' && part) {
        ev.readable = true;
        const t = part.tokens ?? {};
        const u = ev.usage ?? { input: 0, output: 0, cached: 0 };
        u.input += t.input ?? 0; u.output += t.output ?? 0; u.cached += t.cache?.read ?? 0;
        ev.usage = u;
        if (part.reason === 'stop') ev.ended = true;
      } else if (o.type === 'error') {
        ev.readable = true;
        ev.ended = true;
        ev.texts.push(errText(o));
      }
    } catch { /* 飛ばす */ }
  }
  return ev;
}
