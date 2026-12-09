// 英語モードを PC の各ハーネスに入れる・外す。
// 使い方: node install.mjs <add|remove|diff|status> <claude|codex|opencode|all>
// 設定のファイルには自分の印（command に english-mode/hook.mjs）の付いたエントリだけを足し引きする。
// ホームは環境変数 ENGLISH_MODE_HOME（テスト用）か os.homedir()。設定のほかの欄は画面に出さない。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const home = process.env.ENGLISH_MODE_HOME || os.homedir();
const MARK = 'english-mode/hook.mjs';
const posix = (p) => p.replaceAll('\\', '/');
const serialize = (o) => JSON.stringify(o, null, 2) + '\n';
const isMineCmd = (x) => String(x?.command).includes(MARK);
const isMine = (e) => Array.isArray(e?.hooks) && e.hooks.some(isMineCmd);
const hasMine = (o) => Object.values(o.hooks || {}).some((a) => Array.isArray(a) && a.some(isMine));

const targets = {
  claude: { root: path.join(home, '.claude'), file: path.join(home, '.claude', 'settings.json'), dir: path.join(home, '.claude', 'hooks', 'english-mode'), matcher: 'AskUserQuestion', files: ['core.mjs', 'hook.mjs'] },
  codex: { root: path.join(home, '.codex'), file: path.join(home, '.codex', 'hooks.json'), dir: path.join(home, '.codex', 'hooks', 'english-mode'), matcher: 'request_user_input', files: ['core.mjs', 'hook.mjs'] },
  opencode: { root: path.join(home, '.config', 'opencode'), dir: path.join(home, '.config', 'opencode', 'english-mode'), stub: path.join(home, '.config', 'opencode', 'plugin', 'english-mode.js'), files: ['core.mjs', 'opencode.mjs'] },
};

const entry = (t, h, matcher) => ({
  ...(matcher ? { matcher } : {}),
  hooks: [{ type: 'command', command: `node "${posix(t.dir)}/hook.mjs" ${h}`, timeout: 10 }],
});
const entriesFor = (h) => ({ UserPromptSubmit: entry(targets[h], h), PostToolUse: entry(targets[h], h, targets[h].matcher) });
const stubText = () => `export { EnglishModePlugin } from "${pathToFileURL(path.join(targets.opencode.dir, 'opencode.mjs')).href}";\n`;
const stateFile = (t) => path.join(t.dir, 'created.json');
const readState = (t) => {
  try { return JSON.parse(fs.readFileSync(stateFile(t), 'utf8')); } catch { return {}; }
};
const emptyState = () => ({ dirs: [], fileCreated: false, hooksCreated: false, events: [] });

// 設定のファイルを読み、往復できることを確かめる。ファイルが無ければ { exists: false, o: {} }
function load(file) {
  if (!fs.existsSync(file)) return { exists: false, o: {} };
  const raw = fs.readFileSync(file, 'utf8');
  let o;
  try { o = JSON.parse(raw); } catch { throw new Error(`${file}: not valid JSON; nothing written`); }
  if (serialize(o) !== raw) throw new Error(`${file}: JSON.stringify(o, null, 2) + "\\n" does not reproduce the file; nothing written`);
  if (o === null || typeof o !== 'object' || Array.isArray(o) || (o.hooks !== undefined && (o.hooks === null || typeof o.hooks !== 'object' || Array.isArray(o.hooks)))) throw new Error(`${file}: unexpected shape; nothing written`);
  return { exists: true, o };
}

// o に自分のエントリを足す。st に作ったものを記録。足した数を返す
function applyAdd(o, h, st) {
  if (o.hooks === undefined) { o.hooks = {}; st.hooksCreated = true; }
  let n = 0;
  for (const [ev, e] of Object.entries(entriesFor(h))) {
    if (o.hooks[ev] === undefined) { o.hooks[ev] = []; if (!st.events.includes(ev)) st.events.push(ev); }
    if (!Array.isArray(o.hooks[ev])) throw new Error(`hooks.${ev} is not an array; nothing written`);
    if (!o.hooks[ev].some((x) => isMine(x))) { o.hooks[ev].push(e); n++; }
  }
  return n;
}
function applyRemove(o, st) {
  let n = 0;
  if (!o.hooks) return n;
  for (const ev of Object.keys(o.hooks)) {
    if (!Array.isArray(o.hooks[ev])) continue;
    const kept = [];
    for (const e of o.hooks[ev]) {
      if (!isMine(e)) { kept.push(e); continue; }
      n++;
      const rest = e.hooks.filter((x) => !isMineCmd(x));
      if (rest.length) kept.push({ ...e, hooks: rest });
    }
    o.hooks[ev] = kept;
    if (kept.length === 0 && st.events.includes(ev)) delete o.hooks[ev];
  }
  if (st.hooksCreated && Object.keys(o.hooks).length === 0) delete o.hooks;
  return n;
}
const counts = (o) => Object.fromEntries(Object.entries(o.hooks || {}).filter(([, a]) => Array.isArray(a)).map(([ev, a]) => [ev, a.length]));

// 無いフォルダを作り、作ったものを（浅い順に）st.dirs へ覚える
function ensureDir(dir, st) {
  const missing = [];
  for (let d = dir; !fs.existsSync(d); d = path.dirname(d)) missing.unshift(d);
  fs.mkdirSync(dir, { recursive: true });
  for (const d of missing) if (!st.dirs.includes(d)) st.dirs.push(d);
}
const copyFiles = (t) => { for (const f of t.files) fs.copyFileSync(path.join(here, f), path.join(t.dir, f)); };
function saveState(t, st, prev) {
  const merged = {
    dirs: [...new Set([...(prev.dirs || []), ...st.dirs])],
    fileCreated: !!(prev.fileCreated || st.fileCreated),
    hooksCreated: !!(prev.hooksCreated || st.hooksCreated),
    events: [...new Set([...(prev.events || []), ...st.events])],
  };
  fs.writeFileSync(stateFile(t), serialize(merged));
}

function hasEntry(h) {
  const t = targets[h];
  if (h === 'opencode') return fs.existsSync(t.stub) && fs.readFileSync(t.stub, 'utf8').includes('english-mode/opencode.mjs');
  if (!fs.existsSync(t.file)) return false;
  try { return hasMine(JSON.parse(fs.readFileSync(t.file, 'utf8'))); } catch { return 'unknown'; }
}
// 設定のエントリ（OpenCode は stub）と、写したファイルがそろっているか
function status(h) {
  const e = hasEntry(h);
  if (e === 'unknown') return 'unknown';
  if (!e) return 'not installed';
  const t = targets[h];
  return t.files.every((f) => fs.existsSync(path.join(t.dir, f))) ? 'installed' : 'installed (files missing)';
}

function plan(h) {
  const t = targets[h];
  if (h === 'opencode') {
    if (fs.existsSync(t.stub) && !fs.readFileSync(t.stub, 'utf8').includes('english-mode/opencode.mjs')) throw new Error(`${t.stub}: exists and is not ours; nothing written`);
    return { h };
  }
  const { exists, o } = load(t.file);
  const after = structuredClone(o);
  const st = emptyState();
  let n;
  try { n = applyAdd(after, h, st); } catch (e) { throw new Error(`${t.file}: ${e.message}`); }
  return { h, exists, o, after, n, st, hadMine: hasMine(o) };
}

function doAdd(p) {
  const t = targets[p.h];
  const st = p.st || emptyState();
  const prev = readState(t);
  ensureDir(t.dir, st);
  if (p.h === 'opencode') {
    copyFiles(t);
    ensureDir(path.dirname(t.stub), st);
    fs.writeFileSync(t.stub, stubText());
    saveState(t, st, prev);
    console.log(`opencode: installed ${t.stub}`);
    return;
  }
  if (p.exists) { if (!p.hadMine) fs.copyFileSync(t.file, `${t.file}.pre-v4.6`); }
  else { ensureDir(path.dirname(t.file), st); st.fileCreated = true; }
  copyFiles(t);
  saveState(t, st, prev);
  fs.writeFileSync(t.file, serialize(p.after));
  console.log(`${p.h}: added ${p.n} entries`);
}

function doRemove(h) {
  const t = targets[h];
  const st = { ...emptyState(), ...readState(t) };
  if (h === 'opencode') {
    if (fs.existsSync(t.stub) && fs.readFileSync(t.stub, 'utf8').includes('english-mode/opencode.mjs')) fs.rmSync(t.stub, { force: true });
  } else if (fs.existsSync(t.file)) {
    let loaded;
    try { loaded = load(t.file); } catch (e) {
      // 往復しない・読めないファイルでも、自分の印が無ければ（手で消した後）設定は読まず書かず、写したファイルだけを消す
      if (fs.readFileSync(t.file, 'utf8').includes(MARK)) throw e;
    }
    if (loaded) {
      const { o } = loaded;
      const n = applyRemove(o, st);
      if (st.fileCreated && Object.keys(o).length === 0) fs.rmSync(t.file, { force: true });
      else if (n > 0 || st.hooksCreated || st.events.length) fs.writeFileSync(t.file, serialize(o));
      console.log(`${h}: removed ${n} entries`);
    } else {
      console.log(`${h}: removed 0 entries (no entry of ours; settings file not written)`);
    }
  }
  for (const f of [...t.files, 'created.json']) fs.rmSync(path.join(t.dir, f), { force: true });
  for (const d of [...(st.dirs || [])].reverse()) { try { fs.rmdirSync(d); } catch { /* 空でなければ残す */ } }
  try { fs.rmdirSync(t.dir); } catch { /* 空でなければ残す */ }
  if (h === 'opencode') console.log('opencode: removed');
}

function doDiff(p) {
  const t = targets[p.h];
  console.log(`== ${p.h}: copy ${t.files.join(', ')} -> ${posix(t.dir)}`);
  if (p.h === 'opencode') {
    console.log(`write ${posix(t.stub)}:\n${stubText().trimEnd()}`);
    return;
  }
  console.log(`== ${p.h}: ${posix(t.file)}${p.exists ? '' : ' (will be created)'}`);
  console.log(JSON.stringify(entriesFor(p.h), null, 2));
  console.log('entries per event (before -> after):');
  for (const [ev, n] of Object.entries(counts(p.after))) console.log(`  ${ev}: ${counts(p.o)[ev] ?? 0} -> ${n}`);
}

function main(cmd, which) {
  const names = which === 'all' ? Object.keys(targets) : [which];
  if (!['add', 'remove', 'diff', 'status'].includes(cmd) || names.some((h) => !targets[h])) throw new Error('usage: node install.mjs <add|remove|diff|status> <claude|codex|opencode|all>');
  const present = (h) => which !== 'all' || fs.existsSync(targets[h].root);
  if (cmd === 'status') {
    for (const h of names) console.log(`${h}: ${status(h)}`);
    return;
  }
  const use = names.filter((h) => { const ok = present(h); if (!ok) console.log(`${h}: skipped (folder missing)`); return ok; });
  if (cmd === 'remove') { for (const h of use) doRemove(h); return; }
  const plans = use.map(plan); // 往復を確かめてから、何も書かずに全部の計画を作る
  for (const p of plans) (cmd === 'diff' ? doDiff : doAdd)(p);
}

try {
  main(process.argv[2], process.argv[3]);
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
