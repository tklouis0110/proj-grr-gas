// plugin-updates — the monthly check (spec §2.5): which installed plugins and harness bodies moved away from
// their catalogs, and whether upstream superpowers moved beyond the versions the backbone adopted.
// Rewrites <vault>/AI/Context/PLUGIN_UPDATES_<machine>.md and writes <root>/plugin-updates.json
// ({date, table, diffs, bodies, installed, shas, classes, gstack}; check-backbone reads date, table, diffs and gstack at
// session start). v4.10: gstack = the upstream tag of the gstack role copy against <root>/roles/gstack/SOURCE.md
// (asked only with refresh; never one of the diffs. spec docs/superpowers/specs/2026-11-23-review-restructure-design.md §2.5 の 5).
//
// Why not the harness marketplace commands (決めたこと 8): `claude plugin marketplace update` and
// `codex plugin marketplace upgrade` can upgrade the installed plugins too (ponytail even skips its install-time
// audit), and the harness's own marketplace folders are not git clones (Claude Code's installLocation has no .git).
// So "refresh only the catalogs" is our own shallow clone under <root>/catalogs/<harness>-<name>/ (one per URL),
// and the remote Codex catalog is read with the read-only `codex plugin list --json --available`.
// Nothing under ~/.claude, ~/.codex or ~/.config/opencode is written; the harness commands run are read-only.
//
//   node scripts/plugin-updates.mjs [--home <dir>] [--vault <dir>] [--machine <name>] [--root <dir>] [--no-refresh] [--commit]
//   PLUGIN_UPDATES_FAKE=<json file>: `run` answers from {"<cmd> <args joined by spaces>": {"status": 0, "stdout": "..."}} (tests)
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const USAGE = '使い方: node scripts/plugin-updates.mjs [--home <フォルダ>] [--vault <vault の根>] [--machine <名前>] [--root <写し>] [--no-refresh] [--commit]';
const DEFAULTS = {
  win32: { root: 'C:\\Dev\\superpowers-tp', vault: 'C:\\Dev\\GitHub\\vault' },
  darwin: { root: '/Users/tklouis/Developer/superpowers-tp', vault: '/Users/tklouis/Developer/GitHub/vault' },
};
const EXTERNAL = '外部 source（差分は未取得）';
const HARNESS_ORDER = ['claude', 'codex', 'opencode'];
const BODY_ORDER = ['claude', 'codex-cli', 'codex-app', 'opencode'];
// 決めたこと 10: the catalogs that carry upstream superpowers. A readable one without a superpowers entry is a diff;
// another git catalog without one (ponytail) is not an upstream catalog and gives no row.
const UPSTREAM_GIT = ['claude-plugins-official'];
const UPSTREAM_REMOTE = ['openai-curated-remote'];
// This PC has core.autocrlf=true: a plain checkout would turn every text file to CRLF and differ from the harness's
// LF copy. Our clone, fetch and reset all run with autocrlf off.
const NO_CRLF = ['-c', 'core.autocrlf=false'];
// Never compared between a catalog copy and the installed folder (harness marks and git's own folder).
const NOT_COMPARED = new Set(['.git', '.in_use', '.orphaned_at']);

// A missing or broken file reads as null, never as an exception: one bad file must not stop the month's table.
const readBuf = f => { try { return fs.readFileSync(f); } catch { return null; } };
const isDir = p => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const isInside = (p, base) => { const rel = path.relative(base, p); return rel !== '' && rel.split(path.sep)[0] !== '..' && !path.isAbsolute(rel); };
const readText = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const readJson = f => { const t = readText(f); if (t == null) return null; try { return JSON.parse(t.replace(/^\uFEFF/, '')); } catch { return null; } };
const normText = t => (t == null ? null : t.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'));
const longPath = p => String(p).replace(/^\\\\\?\\/, '');           // Codex writes '\\?\C:\...' for local sources
const short = sha => (sha ? String(sha).slice(0, 7) : null);
const urlKey = u => String(u).trim().toLowerCase().replace(/\/+$/, '').replace(/\.git$/, '');
const noUserinfo = u => String(u).replace(/\/\/[^@/]+@/, '//');      // never print a token embedded in a URL
const splitId = id => { const i = String(id).lastIndexOf('@'); return i < 0 ? [String(id), ''] : [id.slice(0, i), id.slice(i + 1)]; };
const today = () => {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

// One command with stdin closed. A bare name on Windows may be a .cmd shim (claude, codex, opencode), so it goes
// through cmd.exe with every argument quoted (no DEP0190; spaces and ">" stay inside the argument). On timeout the
// whole process tree is killed (Windows: taskkill /T /F) and the result is { status: null }. Never throws.
export function runCommand(cmd, args, timeoutMs = 60000) {
  return new Promise(resolve => {
    const win = process.platform === 'win32';
    const direct = !win || (path.isAbsolute(cmd) && /\.exe$/i.test(cmd));
    const quote = a => `"${String(a).replace(/"/g, '""')}"`;
    const options = { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: !win,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } };
    let child;
    try {
      child = direct ? spawn(cmd, args, options) : spawn([cmd, ...args.map(quote)].join(' '), { ...options, shell: true });
    } catch {
      resolve({ status: null, stdout: '' });
      return;
    }
    const chunks = [];
    let done = false;
    const finish = status => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ status, stdout: Buffer.concat(chunks).toString('utf8') });
    };
    const timer = setTimeout(() => {
      // Not spawnSync: on a busy machine taskkill itself can take seconds, and nothing waits on the dead tree.
      if (win) spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }).on('error', () => {});
      else { try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); } }
      child.stdout.destroy();
      child.stderr.destroy();
      finish(null);
    }, timeoutMs);
    child.stdout.on('data', d => chunks.push(d));
    child.stderr.on('data', () => {});
    child.on('error', () => finish(null));
    child.on('close', code => finish(code));
  });
}

// JSONC -> object, or null. Each pattern matches a whole string first and keeps it, so comments and trailing commas
// go only outside strings ("$schema": "https://..." keeps its "//").
const STRING = '"(?:[^"\\\\]|\\\\.)*"';
export function parseJsonc(text) {
  const s = String(text).replace(/^\uFEFF/, '')
    .replace(new RegExp(`(${STRING})|//[^\\n]*|/\\*[\\s\\S]*?\\*/`, 'g'), (m, str) => str ?? '')
    .replace(new RegExp(`(${STRING})|,(\\s*[}\\]])`, 'g'), (m, str, close) => str ?? close);
  try { return JSON.parse(s); } catch { return null; }
}

// The [marketplaces.<name>] tables of ~/.codex/config.toml -> { name: { source_type, source } }. Only the two keys
// we need, as basic ("...") or literal ('...') strings.
export function codexMarketplaces(toml) {
  const out = {};
  let cur = null;
  for (const raw of String(toml).split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('[')) {
      const m = /^\[\s*marketplaces\.(?:"([^"]+)"|'([^']+)'|([A-Za-z0-9_-]+))\s*\]$/.exec(line);
      cur = m ? (out[m[1] ?? m[2] ?? m[3]] = {}) : null;
      continue;
    }
    const kv = cur && /^(source_type|source)\s*=\s*(.+)$/.exec(line);
    if (kv) cur[kv[1]] = tomlString(kv[2]);
  }
  return out;
}
function tomlString(v) {
  if (v.startsWith("'")) { const e = v.indexOf("'", 1); return e < 0 ? null : v.slice(1, e); }
  const m = /^"((?:[^"\\]|\\.)*)"/.exec(v);
  try { return m ? JSON.parse(`"${m[1]}"`) : null; } catch { return null; }
}

// The marketplace file of a catalog folder. A Codex copy prefers .agents/plugins/marketplace.json.
function marketplace(harness, dir) {
  const files = harness === 'codex' ? ['.agents/plugins/marketplace.json', '.claude-plugin/marketplace.json'] : ['.claude-plugin/marketplace.json'];
  for (const f of files) {
    const file = path.join(dir, ...f.split('/'));
    if (fs.existsSync(file)) return { file, json: readJson(file) };
  }
  return null;
}
const entryOf = (mp, name) => (Array.isArray(mp?.json?.plugins) ? mp.json.plugins.find(p => p?.name === name) : undefined);
const isLocalSource = entry => typeof entry?.source === 'string' && entry.source.startsWith('./');

// An entry's version: its own `version`, else (a "./" source) the copied plugin.json's version; and its source.sha.
function entryVersion(dir, entry) {
  let version = entry.version != null ? String(entry.version) : null;
  if (version == null && isLocalSource(entry)) {
    const v = readJson(path.join(dir, entry.source, '.claude-plugin', 'plugin.json'))?.version;
    if (v != null) version = String(v);
  }
  const sha = entry.source && typeof entry.source === 'object' && entry.source.sha ? String(entry.source.sha) : null;
  return { version, sha };
}

// ① superpowers ／ ② hook, MCP or apps (it enters every session) ／ ③ the rest (works only when called).
function classify(name, installDir, remote) {
  if (name === 'superpowers') return '①';
  if (remote) return '②';
  if (!installDir) return '③';
  const has = f => fs.existsSync(path.join(installDir, ...f.split('/')));
  if (has('hooks/hooks.json') || has('.mcp.json') || has('.app.json')) return '②';
  for (const m of ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json']) {
    const j = readJson(path.join(installDir, ...m.split('/')));
    if (j && (j.hooks || j.mcpServers || j.apps)) return '②';
  }
  return '③';
}

// What changed between the catalog copy and the installed folder: names only, never the contents (an .mcp.json
// holds URLs and keys). Only a "./" source has its contents inside the catalog copy. The hook and MCP files are
// hooks/hooks.json and .mcp.json plus the files that plugin.json's `hooks` / `mcpServers` name (ponytail 5.x adds
// its hooks that way).
function changedParts(dir, entry, installDir) {
  if (!isLocalSource(entry)) return [EXTERNAL];
  const src = path.join(dir, entry.source);
  const text = (base, f) => (base ? normText(readText(path.join(base, ...f.split('/')))) : null);
  const manifest = base => (base ? readJson(path.join(base, '.claude-plugin', 'plugin.json')) : null) ?? {};
  const a = manifest(src), b = manifest(installDir);
  const refs = v => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.filter(x => typeof x === 'string') : []).map(p => p.replace(/^\.\//, ''));
  const out = [];
  if ((a.description ?? null) !== (b.description ?? null)) out.push('description');
  for (const key of ['hooks', 'mcpServers']) {
    if (JSON.stringify(a[key] ?? null) !== JSON.stringify(b[key] ?? null)) out.push(`plugin.json の ${key}`);
  }
  const files = new Set(['hooks/hooks.json', ...refs(a.hooks), ...refs(b.hooks), '.mcp.json', ...refs(a.mcpServers), ...refs(b.mcpServers)]);
  for (const f of files) if (text(src, f) !== text(installDir, f)) out.push(f);
  return out;
}

// A "./" source with neither a version nor a sha: every file under the source in the catalog copy against the same
// path in the installed folder, byte for byte except that CRLF and LF are the same (Codex checks its catalog out
// under this PC's core.autocrlf=true, Claude Code writes LF; 決めたこと 4 reads line ends the same way) -> how many
// differ or are missing there. Files only in the installed folder are not counted; NOT_COMPARED names are skipped
// at any depth.
const lf = buf => Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');   // latin1 keeps every byte
function filesDiffer(src, installDir) {
  let n = 0;
  const walk = rel => {
    let entries;
    try { entries = fs.readdirSync(path.join(src, rel), { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (NOT_COMPARED.has(e.name)) continue;
      const r = path.join(rel, e.name);
      if (e.isDirectory()) walk(r);
      else if (e.isFile()) {
        const a = readBuf(path.join(src, r)), b = installDir ? readBuf(path.join(installDir, r)) : null;
        if (!a || !b || !(a.equals(b) || lf(a).equals(lf(b)))) n++;
      }
    }
  };
  walk('');
  return n;
}

// One plugin row. The catalog version is the entry's version; without one, its source.sha against the installed sha
// (then `installedSha` holds the installed side, 7 characters); without both, null, and a "./" source is compared
// file by file (`filesChanged`: the official catalog's context7・github・playwright・skill-creator have no version).
function pluginRow(harness, id, installed, installedSha, installDir, remote, cat) {
  const name = splitId(id)[0];
  const row = { harness, id, class: classify(name, installDir, remote), installed, catalog: null, changed: [] };
  const mp = cat ? marketplace(harness, cat.dir) : null;
  const entry = entryOf(mp, name);
  if (!entry) return row;
  const { version, sha } = entryVersion(cat.dir, entry);
  if (version != null) row.catalog = version;
  else if (sha) { row.catalog = short(sha); row.installedSha = short(installedSha); }
  else if (isLocalSource(entry)) row.filesChanged = filesDiffer(path.join(cat.dir, entry.source), installDir);
  if (cat.clone?.stale) row.stale = true;   // read from an old copy that this run could not refresh
  if (row.catalog != null && row.catalog !== installedKey(row)) row.changed = changedParts(cat.dir, entry, installDir);
  else if (row.filesChanged) row.changed = [`カタログと違うファイル ${row.filesChanged}`, ...changedParts(cat.dir, entry, installDir)];
  return row;
}
const installedKey = row => ('installedSha' in row ? row.installedSha : row.installed);

// Clone or update our own copy of one git catalog -> true when the copy is now fresh. `--` keeps a URL that starts
// with "-" from reading as an option. A copy whose origin is another URL (the marketplace moved) is removed and cloned
// again; only a folder under <root>/catalogs/ is ever removed.
async function refreshClone(call, { dir, url, base }) {
  const ok = r => r && r.status === 0;
  try {
    if (fs.existsSync(path.join(dir, '.git'))) {
      const origin = await call('git', ['-C', dir, 'remote', 'get-url', 'origin']);
      if (!(ok(origin) && urlKey(origin.stdout) !== urlKey(url) && isInside(dir, base))) {
        return ok(await call('git', [...NO_CRLF, '-C', dir, 'fetch', '--depth', '1', '--', 'origin']))
          && ok(await call('git', [...NO_CRLF, '-C', dir, 'reset', '--hard', 'FETCH_HEAD']));
      }
      fs.rmSync(dir, { recursive: true, force: true });
    }
    fs.mkdirSync(path.dirname(dir), { recursive: true });
    return ok(await call('git', [...NO_CRLF, 'clone', '--depth', '1', '--', url, dir]));
  } catch {
    return false;   // an unwritable root
  }
}

// The OpenCode engine root (決めたこと 9, read here rather than imported from check-backbone): the parent of the
// skills.paths entry that holds using-superpowers/SKILL.md, and its package.json.
function opencodeEngine(home) {
  const dir = path.join(home, '.config', 'opencode');
  for (const f of ['opencode.jsonc', 'opencode.json']) {
    const text = readText(path.join(dir, f));
    if (text == null) continue;
    const paths = parseJsonc(text)?.skills?.paths;
    for (const p of Array.isArray(paths) ? paths : []) {
      let abs = String(p);
      if (abs.startsWith('file://')) { try { abs = fileURLToPath(abs); } catch { continue; } }
      if (abs.startsWith('~/')) abs = path.join(home, abs.slice(2));
      abs = path.resolve(dir, abs);
      if (!fs.existsSync(path.join(abs, 'using-superpowers', 'SKILL.md'))) continue;
      const pkg = readJson(path.join(abs, '..', 'package.json'));
      return { root: path.dirname(abs), name: pkg?.name ?? 'superpowers', version: pkg?.version ?? null };
    }
  }
  return null;
}

// The Codex desktop app's CLI (Windows): %LOCALAPPDATA%\OpenAI\Codex\bin\<hash>\codex.exe, the newest one.
// %LOCALAPPDATA% is read as <home>\AppData\Local, so a test's --home never reaches the real one.
function codexApp(home) {
  const bin = path.join(home, 'AppData', 'Local', 'OpenAI', 'Codex', 'bin');
  let best = null;
  try {
    for (const d of fs.readdirSync(bin)) {
      const exe = path.join(bin, d, 'codex.exe');
      try { const t = fs.statSync(exe).mtimeMs; if (!best || t > best.t) best = { exe, t }; } catch { /* no codex.exe in this folder */ }
    }
  } catch { return null; }
  return best?.exe ?? null;
}

export const parseVersion = out => {
  const m = /\d+\.\d+(?:\.\d+)?(?:[-+][0-9A-Za-z.-]+)?/.exec(String(out));
  return m ? m[0] : (String(out).trim().split(/\r?\n/)[0] || null);
};

// ---- The gstack role copy (v4.10) ----
// backbone/roles/gstack/ holds 9 upstream files byte for byte, and <root>/roles/gstack/SOURCE.md (the copy this machine
// uses, written by check-backbone --install) names their tag and each file's sha256. The month asks the upstream for
// its tags; only when a newer one is there, that tag is taken shallowly into <root>/catalogs/gstack/ to count the
// changed files. Whether to copy again is the owner's call, so this is never one of the diffs.
export const GSTACK_URL = 'https://github.com/garrytan/gstack.git';
const tagParts = tag => tag.slice(1).split('.').map(Number);
const compareParts = (a, b) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] ?? 0) - (b[i] ?? 0); if (d) return d; }
  return 0;
};

// The newest v<n>(.<n>)* tag of `git ls-remote --tags` (numbers compared as numbers; a peeled ^{} line is the same tag).
export function latestTag(lsRemoteOut) {
  let best = null;
  for (const line of String(lsRemoteOut ?? '').split(/\r?\n/)) {
    const m = /^[0-9a-f]+\s+refs\/tags\/(v\d+(?:\.\d+)*)(?:\^\{\})?$/.exec(line.trim());
    if (m && (!best || compareParts(tagParts(m[1]), tagParts(best)) > 0)) best = m[1];
  }
  return best;
}

// SOURCE.md: the `- タグ: <tag>` line and the table rows `| <role>.md | <sha256> |`. check-backbone reads the same rows
// with its own small reader (決めたこと 4: both scripts run alone, and neither imports the other).
export function readSource(text) {
  const t = normText(text) ?? '';
  const files = {};
  for (const m of t.matchAll(/^\| ([a-z0-9-]+\.md) \| ([0-9a-f]{64}) \|$/gm)) files[m[1]] = m[2];
  return { tag: /^- タグ: (\S+)$/m.exec(t)?.[1] ?? null, files };
}

// null when there is no copy (git is not run) or the upstream tags cannot be read; each is one line of `notes`.
export async function gstackCheck({ root, call, notes = [] }) {
  const sourceFile = path.join(root, 'roles', 'gstack', 'SOURCE.md');
  const text = readText(sourceFile);
  if (text == null) { notes.push(`gstack の写しが無い（${sourceFile}）`); return null; }
  const { tag, files } = readSource(text);
  const r = await call('git', ['ls-remote', '--tags', GSTACK_URL]);
  const latest = r?.status === 0 ? latestTag(r.stdout) : null;
  if (!latest) { notes.push(`gstack の上流のタグが取れない（git ls-remote ${GSTACK_URL}）`); return null; }
  if (latest === tag) return { tag, latest, changed: 0, files: [] };
  // A fixed folder under <root>/catalogs/: the previous copy goes first, and nothing else is removed.
  const dir = path.join(path.resolve(root, 'catalogs'), 'gstack');
  try {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(dir), { recursive: true });
  } catch {
    notes.push(`gstack の写しの置き場を作れない（${dir}）`);
    return { tag, latest, changed: null, files: [] };
  }
  const c = await call('git', [...NO_CRLF, 'clone', '--depth', '1', '--branch', latest, '--', GSTACK_URL, dir]);
  if (c?.status !== 0) { notes.push(`gstack の ${latest} を取れない（git clone）`); return { tag, latest, changed: null, files: [] }; }
  const changed = Object.keys(files).filter(f => {
    const buf = readBuf(path.join(dir, 'review', 'specialists', f));
    return !buf || crypto.createHash('sha256').update(buf).digest('hex') !== files[f];
  }).sort();
  return { tag, latest, changed: changed.length, files: changed };
}

export async function collect({ home, root, run, refresh }) {
  const notes = [];
  const call = async (cmd, args) => {
    try { return (await run(cmd, args)) ?? { status: null, stdout: '' }; } catch { return { status: null, stdout: '' }; }
  };
  const backbone = readJson(path.join(root, 'backbone.json'));
  if (!backbone) notes.push('backbone.json が無い（上流の superpowers を採った版と比べられない）');
  const adopted = Array.isArray(backbone?.upstream) ? backbone.upstream : [];
  const isAdopted = (version, sha) => adopted.some(a => (version != null && a.version === version) || (sha != null && a.sha === sha));

  // Catalogs: each git marketplace gets one clone per URL; local ones are read where they are, never refreshed.
  // The folder name keeps only [A-Za-z0-9._-] of "<harness>-<name>" (a name holding "../" stays under catalogs/).
  // What could not be checked this month goes to `unverified`: each line is one diff.
  const unverified = [];
  const clones = new Map();
  const catalogs = { claude: {}, codex: {} };
  const catalogsDir = path.resolve(root, 'catalogs');
  const addGit = (harness, name, url) => {
    const key = urlKey(url);
    if (!clones.has(key)) {
      const dir = path.join(catalogsDir, `${harness}-${name}`.replace(/[^A-Za-z0-9._-]/g, '_'));
      if (!isInside(dir, catalogsDir)) {
        unverified.push(`カタログの置き場が catalogs の外になる: ${harness} ${name}（取らない）`);
        return;
      }
      clones.set(key, { dir, url, base: catalogsDir, owners: [] });
    }
    const c = clones.get(key);
    c.owners.push({ harness, name });
    catalogs[harness][name] = { dir: c.dir, clone: c };
  };
  const claudeDir = path.join(home, '.claude', 'plugins');
  for (const [name, m] of Object.entries(readJson(path.join(claudeDir, 'known_marketplaces.json')) ?? {})) {
    const s = m?.source ?? {};
    if (s.source === 'github' && s.repo) addGit('claude', name, `https://github.com/${s.repo}.git`);
    else if (s.source === 'git' && s.url) addGit('claude', name, s.url);
    else if (s.source === 'directory' && s.path) catalogs.claude[name] = { dir: s.path };
  }
  const codexDir = path.join(home, '.codex');
  for (const [name, m] of Object.entries(codexMarketplaces(readText(path.join(codexDir, 'config.toml')) ?? ''))) {
    if (m.source_type === 'git' && m.source) addGit('codex', name, m.source);
    else if (m.source_type === 'local' && m.source) catalogs.codex[name] = { dir: longPath(m.source) };
  }
  // A clone that cannot be refreshed while an old copy is still readable: its rows are marked stale and the clone is
  // one diff, so a network failure never reads as "no update this month". Without any copy, the upstream row below
  // (no version) is the diff.
  if (refresh) {
    for (const c of clones.values()) {
      if (await refreshClone(call, c)) continue;
      const label = c.owners.map(o => `${o.harness} ${o.name}`).join('・');
      if (c.owners.some(o => marketplace(o.harness, c.dir)?.json)) {
        c.stale = true;
        unverified.push(`カタログを取り直せなかった: ${label}（${noUserinfo(c.url)}。古い写しで比べた）`);
      } else notes.push(`カタログを取り直せなかった: ${label}（${noUserinfo(c.url)}。写しも無い）`);
    }
  }

  // Upstream superpowers on every git catalog (one row per marketplace file). A copy that cannot be read, or an
  // upstream catalog (UPSTREAM_GIT) that no longer lists superpowers, is a row with no version: the month cannot
  // confirm that upstream stayed at an adopted version.
  const upstream = [];
  for (const c of clones.values()) {
    const byFile = new Map();
    for (const { harness, name } of c.owners) {
      const mp = marketplace(harness, c.dir);
      const key = mp?.file ?? '';
      if (!byFile.has(key)) byFile.set(key, { mp, labels: [], names: [] });
      byFile.get(key).labels.push(`${harness} ${name}`);
      byFile.get(key).names.push(name);
    }
    for (const { mp, labels, names } of byFile.values()) {
      const catalog = labels.join('・');
      const stale = c.stale ? { stale: true } : {};
      if (!mp?.json) {
        upstream.push({ catalog, version: null, sha: null, adopted: false });
        notes.push(`カタログの写しが読めない: ${catalog}（${c.dir}）`);
        continue;
      }
      const sp = entryOf(mp, 'superpowers');
      if (!sp) {
        if (names.some(n => UPSTREAM_GIT.includes(n))) {
          upstream.push({ catalog, version: null, sha: null, adopted: false, ...stale });
          notes.push(`上流のカタログに superpowers が無い: ${catalog}`);
        }
        continue;
      }
      const { version, sha } = entryVersion(c.dir, sp);
      upstream.push({ catalog, version, sha, adopted: isAdopted(version, sha), ...stale });
    }
  }

  // A harness whose installed list cannot be read keeps last month's rows in the summary (summary()) and is one diff.
  const rows = [], unreadHarnesses = [];
  // Claude Code: installed_plugins.json (one row per ID; the user scope first).
  const installedPath = path.join(claudeDir, 'installed_plugins.json');
  const installedFile = readJson(installedPath);
  if (!installedFile && fs.existsSync(installedPath)) {
    unreadHarnesses.push('claude');
    unverified.push('Claude Code の installed_plugins.json が読めない（Claude Code の行は前回の版を残した）');
  }
  for (const [id, list] of Object.entries(installedFile?.plugins ?? {})) {
    const arr = Array.isArray(list) ? list : [list];
    const e = arr.find(x => x?.scope === 'user') ?? arr[0];
    if (!e) continue;
    rows.push(pluginRow('claude', id, String(e.version ?? '—'), e.gitCommitSha ?? null, e.installPath ?? null, false,
      catalogs.claude[splitId(id)[1]]));
  }

  // Codex: `codex plugin list --json --available` (installed[] and the not-installed catalog entries in available[]).
  if (fs.existsSync(codexDir)) {
    const r = await call('codex', ['plugin', 'list', '--json', '--available']);
    let list = null;
    if (r.status === 0) { try { list = JSON.parse(r.stdout); } catch { list = null; } }
    if (!list || !Array.isArray(list.installed)) {
      unreadHarnesses.push('codex');
      unverified.push(`codex plugin list が読めない（status ${r.status}。Codex の行は前回の版を残した。リモートのカタログの上流の superpowers も確かめていない）`);
    } else {
      for (const p of list.installed) {
        if (!p?.pluginId || p.installed === false) continue;
        const [name, mk] = splitId(p.pluginId);
        const remote = p.source?.source === 'remote';
        const cached = path.join(codexDir, 'plugins', 'cache', p.marketplaceName ?? mk, p.name ?? name, String(p.version ?? ''));
        const installDir = fs.existsSync(cached) ? cached : (p.source?.path ? longPath(p.source.path) : null);
        // A remote plugin has no catalog copy (it is not in available[] while installed): compared with last month.
        rows.push(pluginRow('codex', p.pluginId, String(p.version ?? '—'), p.source?.sha ?? null, installDir, remote,
          remote ? null : catalogs.codex[p.marketplaceName ?? mk]));
      }
      const seen = new Set(), seenRemote = new Set();
      for (const p of [...list.installed, ...(Array.isArray(list.available) ? list.available : [])]) {
        if (p?.name !== 'superpowers' || p.source?.source !== 'remote' || seen.has(p.pluginId)) continue;
        seen.add(p.pluginId);
        const mk = p.marketplaceName ?? splitId(p.pluginId)[1];
        seenRemote.add(mk);
        const version = p.version != null ? String(p.version) : null, sha = p.source?.sha ?? null;
        upstream.push({ catalog: `codex ${mk}`, version, sha, adopted: isAdopted(version, sha) });
      }
      // The remote upstream catalog without superpowers (gone from the list, or the remote did not answer) is a diff.
      for (const mk of UPSTREAM_REMOTE) {
        if (seenRemote.has(mk)) continue;
        upstream.push({ catalog: `codex ${mk}`, version: null, sha: null, adopted: false });
        notes.push(`codex plugin list の ${mk} に superpowers が無い`);
      }
    }
  } else notes.push('Codex は入っていない（~/.codex が無い）');

  // OpenCode: the engine root's package.json. There is no catalog.
  const oc = opencodeEngine(home);
  if (oc) rows.push({ harness: 'opencode', id: oc.name, class: classify(oc.name, oc.root, false), installed: String(oc.version ?? '—'), catalog: null, changed: [] });

  // Harness bodies. A failed --version while the harness is there (its config folder exists) is one diff, and the
  // summary keeps last month's version as the baseline. A harness that is not there gives no row.
  const bodies = {}, unreadBodies = [];
  const body = async (key, cmd, present) => {
    const r = await call(cmd, ['--version']);
    const v = r.status === 0 ? parseVersion(r.stdout) : null;
    if (v) bodies[key] = v;
    else if (present) {
      unreadBodies.push(key);
      unverified.push(`本体 ${key}: ${path.basename(cmd)} --version が読めない（status ${r.status}。前回の版があれば残す）`);
    }
  };
  await body('claude', 'claude', fs.existsSync(path.join(home, '.claude')));
  await body('codex-cli', 'codex', fs.existsSync(codexDir));
  if (process.platform === 'win32') { const exe = codexApp(home); if (exe) await body('codex-app', exe, true); }
  await body('opencode', 'opencode', fs.existsSync(path.join(home, '.config', 'opencode')));

  rows.sort((a, b) => HARNESS_ORDER.indexOf(a.harness) - HARNESS_ORDER.indexOf(b.harness) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // The gstack role copy: only with refresh (the step that goes to the network; --no-refresh asks nothing).
  const gstack = refresh ? await gstackCheck({ root, call, notes }) : null;
  return { date: today(), bodies, upstream, rows, adopted, notes, unverified, unreadBodies, unreadHarnesses, gstack };
}

// The diffs, one line each. Their number is what check-backbone shows.
export function diffItems(report, previous) {
  const prev = previous ?? {};
  const out = [];
  for (const u of report.upstream) {
    if (u.adopted) continue;
    out.push(u.version == null && u.sha == null ? `上流の superpowers（${u.catalog}）: 版が取れない（採った版か確かめられない）`
      : `上流の superpowers（${u.catalog}）: ${u.version ?? short(u.sha)} は採った版でない`);
  }
  for (const r of report.rows) {
    // One line per row. A move since last month is a diff even when it matches the catalog: the official marketplace
    // keeps its auto-update (spec §2.5), which moves the installed plugin and the catalog together. A sha-only row
    // can move by its commit alone, so its installed sha is compared too (a summary without `shas` compares versions).
    const key = `${r.harness} ${r.id}`;
    const before = prev.installed?.[key];
    const beforeSha = 'installedSha' in r ? prev.shas?.[key] : undefined;
    const moved = (before != null && before !== r.installed)
      || (beforeSha != null && r.installedSha != null && beforeSha !== r.installedSha);
    const move = beforeSha != null ? `前回 ${before ?? '—'}（${beforeSha}） → 今 ${shownInstalled(r)}` : `前回 ${before} → 今 ${r.installed}`;
    const since = moved ? `。${move}` : '';
    if (r.catalog != null) {
      if (r.catalog !== installedKey(r)) out.push(`${key}: 入っている版 ${shownInstalled(r)}、カタログの版 ${r.catalog}${since}`);
      else if (moved) out.push(`${key}: ${move}（カタログの版と同じ）`);
    } else if (r.filesChanged) out.push(`${key}: カタログの写しと違うファイル ${r.filesChanged}（カタログの版なし${since}）`);
    else if (moved) out.push(`${key}: ${move}（カタログの版なし）`);
  }
  for (const [k, v] of Object.entries(report.bodies)) {
    const before = prev.bodies?.[k];
    if (before != null && before !== v) out.push(`本体 ${k}: 前回 ${before} → 今 ${v}`);
  }
  for (const [k, before] of Object.entries(prev.bodies ?? {})) {
    if (report.bodies[k] == null && !(report.unreadBodies ?? []).includes(k)) out.push(`本体 ${k}: 前回 ${before} → 無い`);
  }
  out.push(...(report.unverified ?? []));
  return out;
}

// The summary for <root>/plugin-updates.json. What could not be read this month (a body's --version, a harness's
// installed list) keeps last month's value, so next month still compares against a baseline.
export function summary(report, previous, table) {
  const prev = previous ?? {};
  const bodies = { ...report.bodies };
  for (const k of report.unreadBodies ?? []) if (prev.bodies?.[k] != null) bodies[k] = prev.bodies[k];
  const installed = {}, shas = {}, classes = {};
  for (const h of report.unreadHarnesses ?? []) {
    for (const [k, v] of Object.entries(prev.installed ?? {})) if (k.startsWith(`${h} `)) installed[k] = v;
    for (const [k, v] of Object.entries(prev.shas ?? {})) if (k.startsWith(`${h} `)) shas[k] = v;
    for (const [k, v] of Object.entries(prev.classes ?? {})) if (k.startsWith(`${h} `)) classes[k] = v;
  }
  for (const r of report.rows) {
    installed[`${r.harness} ${r.id}`] = r.installed;
    if (r.installedSha != null) shas[`${r.harness} ${r.id}`] = r.installedSha;   // sha-only catalog rows (7 characters)
    classes[`${r.harness} ${r.id}`] = r.class;   // ①②③ (the gate compares ① and ② only)
  }
  // gstack keeps last month's value when this month did not read the upstream (--no-refresh, or it could not be read).
  return { date: report.date, table, diffs: countDiffs(report, previous), bodies, installed, shas, classes,
    gstack: report.gstack ?? prev.gstack ?? null };
}
export const countDiffs = (report, previous) => diffItems(report, previous).length;
const shownInstalled = r => ('installedSha' in r ? `${r.installed}（${r.installedSha ?? '—'}）` : r.installed);

export function renderTable(report, previous) {
  const prev = previous ?? {};
  const items = diffItems(report, previous);
  const cell = v => (v == null || v === '' ? '—' : String(v).replace(/\|/g, '\\|').replace(/\r?\n/g, ' '));
  const title = report.machine ? `PLUGIN_UPDATES_${report.machine}` : 'PLUGIN_UPDATES';
  const unreadBodies = report.unreadBodies ?? [];
  const bodyKeys = [...new Set([...BODY_ORDER, ...Object.keys(report.bodies), ...Object.keys(prev.bodies ?? {}), ...unreadBodies])]
    .filter(k => report.bodies[k] != null || prev.bodies?.[k] != null || unreadBodies.includes(k));
  const stale = (text, r) => (r.stale ? `${text}（古い写し）` : text);
  const gs = report.gstack ?? prev.gstack ?? null;   // a month that did not read the upstream shows last month's value
  const adopted = (report.adopted ?? []).map(a => `${a.version}（${short(a.sha) ?? '—'}）`).join('・') || '—';
  const out = [
    '---', `title: ${title}`, `updated: ${report.date}`, '---', '',
    `# ${title} — プラグインと本体の更新確認`, '',
    '書き直す文書。template の `scripts/plugin-updates.mjs` の出力で、手で直さない（月 1 回。template の docs/superpowers/specs/2026-11-03-backbone-decoupling-design.md §2.5）。',
    'カタログは自分の写し（`<写し>/catalogs/`）だけを取り直し、ハーネスの設定とキャッシュには触れない。MCP の設定は中身を書かず、変わったものの名前だけを書く。',
    '区分: ① 工程の契約に関わる（superpowers）／② 毎回のセッションに入り込む（hook・MCP・apps）／③ 呼んだときだけ効く。',
    '差の数は、採った版でない（版が取れない）上流の superpowers・カタログの版が入っている版と違うプラグイン・版の無いカタログの写しとファイルが違うプラグイン・前回から入っている版（sha だけのカタログでは commit）が変わったプラグイン（カタログの版と同じでも数える。自動更新で上がったもの）・前回から版が変わった（無くなった）本体・確かめられなかったもの（取り直せなかったカタログ・読めない本体と一覧・読めない前回の要約）の数。1 つのプラグインはいくつに当たっても 1 件。自動で上がったプラグインは、カタログと同じになるので「変わったもの」の列が空になる（前の中身の写しが無い）。中身はリリースノートと入っているフォルダで確かめる。カタログの版の「版なし」は、版も sha も無いカタログの要素をファイルで比べたもの。「古い写し」は取り直せなかったカタログの前の写しで比べた値。',
    '',
    `- 取った日: ${report.date}`,
    `- 前回: ${prev.date ?? 'なし'}`,
    `- 差の数: ${items.length}`,
    '', '## 本体', '',
    '| 本体 | 前回の版 | 今の版 |', '|---|---|---|',
    ...bodyKeys.map(k => `| ${cell(k)} | ${cell(prev.bodies?.[k])} | ${report.bodies[k] != null ? cell(report.bodies[k]) : unreadBodies.includes(k) ? '読めない' : '—'} |`),
    '', '## 上流の superpowers', '',
    `採った版: ${adopted}`, '',
    '| カタログ | version | sha | 採った版か |', '|---|---|---|---|',
    ...report.upstream.map(u => `| ${cell(u.catalog)} | ${cell(u.version)} | ${cell(short(u.sha))} | ${stale(u.adopted ? 'はい' : (u.version == null && u.sha == null ? 'いいえ（取れない）' : 'いいえ'), u)} |`),
    '', '## gstack の役', '',
    '写した版は `<写し>/roles/gstack/SOURCE.md`。上流に新しいタグがあれば、写し直すかをオーナーが決める（template の scripts/README「gstack の役の写し」）。差の数には入れない。',
    ...(report.gstack == null && gs ? ['今月は上流を見ていない（前回の値）。'] : []), '',
    '| 写した版 | 上流の最新 | 変わった本数 |', '|---|---|---|',
    gs ? `| ${cell(gs.tag)} | ${cell(gs.latest)} | ${cell(gs.changed)} |` : '| — | — | — |',
    ...(gs?.files?.length ? ['', `変わったファイル: ${gs.files.join('・')}`] : []),
    '', '## プラグイン', '',
    '| ハーネス | ID | 区分 | 入っている版 | カタログの版 | 変わったもの |', '|---|---|---|---|---|---|',
    ...report.rows.map(r => `| ${cell(r.harness)} | ${cell(r.id)} | ${r.class} | ${cell(shownInstalled(r))} | ${r.catalog != null ? cell(stale(r.catalog, r)) : 'filesChanged' in r ? stale('版なし', r) : '—'} | ${cell(r.changed.join('・'))} |`),
    '', '## 差の内訳', '',
    ...(items.length ? items.map(s => `- ${s}`) : ['- なし']),
  ];
  if (report.notes?.length) out.push('', '## メモ', '', ...report.notes.map(s => `- ${s}`));
  return out.join('\n') + '\n';
}

function fakeRun(file) {
  const answers = JSON.parse(fs.readFileSync(file, 'utf8'));
  return (cmd, args) => answers[[cmd, ...args].join(' ')] ?? { status: 1, stdout: '' };
}

export async function main(argv) {
  let opts;
  try {
    opts = parseArgs({ args: argv, options: { home: { type: 'string' }, vault: { type: 'string' }, machine: { type: 'string' },
      root: { type: 'string' }, 'no-refresh': { type: 'boolean' }, commit: { type: 'boolean' } } }).values;
  } catch (e) {
    process.stderr.write(`plugin-updates: ${e.message}\n${USAGE}\n`);
    return 2;
  }
  const def = DEFAULTS[process.platform] ?? {};
  const home = opts.home ?? os.homedir(), root = opts.root ?? def.root, vault = opts.vault ?? def.vault;
  if (!root || !vault) {
    process.stderr.write(`plugin-updates: この OS には --root と --vault の既定が無い\n${USAGE}\n`);
    return 2;
  }
  // The vault root is never created here (only AI/Context under it): a wrong --vault writes nothing.
  if (!isDir(vault)) {
    process.stderr.write(`plugin-updates: vault が無い（${vault}）。--vault で vault の根を渡す\n`);
    return 1;
  }
  const machine = opts.machine ?? (process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : os.hostname());
  const run = process.env.PLUGIN_UPDATES_FAKE ? fakeRun(process.env.PLUGIN_UPDATES_FAKE)
    : (cmd, args) => runCommand(cmd, args, cmd === 'git' ? 300000 : 60000);

  const summaryFile = path.join(root, 'plugin-updates.json');
  const previous = readJson(summaryFile);
  const report = await collect({ home, root, run, refresh: !opts['no-refresh'] });
  report.machine = machine;
  // A summary that is there but cannot be read: last month's baseline is gone, which is one diff.
  if (previous == null && fs.existsSync(summaryFile)) {
    report.unverified.push(`前回の plugin-updates.json が読めない（${summaryFile}。前回との比べは今月の値から数え直す）`);
  }
  const rel = `AI/Context/PLUGIN_UPDATES_${machine}.md`;
  const table = path.join(vault, ...rel.split('/'));
  const result = summary(report, previous, table);
  const diffs = result.diffs;
  try {
    fs.mkdirSync(path.dirname(table), { recursive: true });
    fs.writeFileSync(table, renderTable(report, previous));
    fs.mkdirSync(root, { recursive: true });
    fs.writeFileSync(summaryFile, JSON.stringify(result, null, 2) + '\n');
  } catch (e) {
    process.stderr.write(`plugin-updates: 書けない（${e.code ?? e.message}）\n`);
    return 1;
  }
  for (const n of [...report.unverified, ...report.notes]) process.stdout.write(`-- ${n}\n`);
  process.stdout.write(`OK 表: ${table}\nOK 要約: ${summaryFile}\n`);

  if (opts.commit) {
    const git = (...a) => spawnSync('git', ['-C', vault, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const st = git('status', '--porcelain', '--', rel);
    if (st.status !== 0) {
      process.stdout.write(`NG vault が git の作業ツリーでない: ${vault}\nplugin-updates: 差 ${diffs}\n`);
      return 1;
    }
    if (!st.stdout.trim()) process.stdout.write('-- 表に変わりが無いので commit しない\n');
    else {
      const add = git('add', '--', rel);
      const commit = add.status === 0 ? git('commit', '-m', `plugin-updates: ${machine} ${report.date}`, '--', rel) : add;
      if (commit.status !== 0) {
        process.stdout.write(`NG vault に commit できない: ${(commit.stderr || commit.stdout).trim()}\nplugin-updates: 差 ${diffs}\n`);
        return 1;
      }
      process.stdout.write(`OK commit: ${rel}\n`);
    }
  }
  process.stdout.write(`plugin-updates: 差 ${diffs}\n`);
  return 0;
}

// Run as a command, not when a test imports the functions.
const invoked = (() => {
  try { return fs.realpathSync.native(process.argv[1]) === fs.realpathSync.native(fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (invoked) main(process.argv.slice(2)).then(code => { process.exitCode = code; });
