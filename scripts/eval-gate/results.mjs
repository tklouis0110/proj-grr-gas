// eval-gate/results.mjs — persisted state of the gate eval: results JSON, vault table, lock folder,
// pruning of old run folders, and the decision whether the monthly automatic run should run.
// Scene IDs are plain strings; this module imports no other eval-gate module.
// A 不成立 scene stays 不成立 when a later run is 未観測 (only a passing rerun lifts check-backbone's stop, spec §2.5);
// that run is noted in unobservedAt / unobservedReason.
import fs from 'node:fs';
import path from 'node:path';

const EMPTY = () => ({ version: 1, harnesses: {} });

export function readResults(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) {
    return e.code === 'ENOENT' ? EMPTY() : { ...EMPTY(), unreadable: String(e.message ?? e) };
  }
  try {
    const v = JSON.parse(text.replace(/^﻿/, ''));
    if (!v || typeof v !== 'object' || Array.isArray(v)) return { ...EMPTY(), unreadable: 'not an object' };
    if (!v.harnesses || typeof v.harnesses !== 'object') v.harnesses = {};
    return v;
  } catch (e) { return { ...EMPTY(), unreadable: String(e.message ?? e) }; }
}

export function mergeRun(prev, run) {
  const results = JSON.parse(JSON.stringify(prev ?? EMPTY()));
  results.version = 1;
  delete results.unreadable;
  results.harnesses ??= {};
  const old = results.harnesses[run.harness] ?? {};
  const scenes = { ...(old.scenes ?? {}) };
  const worse = [];
  for (const [id, s] of Object.entries(run.scenes ?? {})) {
    const p = scenes[id] ?? null;
    const pv = p?.verdict ?? null;
    if ((pv === '成立' && s.verdict !== '成立') || (pv === '未観測' && s.verdict === '不成立')) worse.push(id);
    // 不成立の後の未観測は不成立を残す（止まりを解くのは成立した回し直しだけ。spec §2.5）。見えなかった回は 2 つの欄に書く
    if (pv === '不成立' && s.verdict === '未観測') {
      scenes[id] = { ...p, changed: false, unobservedAt: run.at, unobservedReason: s.reason };
      continue;
    }
    const changed = pv !== s.verdict || (s.verdict === '未観測' && p.reason !== s.reason);
    scenes[id] = { ...s, at: run.at, previous: pv, changed };
  }
  results.harnesses[run.harness] = {
    ...old, at: run.at, body: run.body, backbone: run.backbone, template: run.template,
    ms: run.ms, usage: run.usage ?? null, scenes,
  };
  results.updated = run.at;
  return { results, worse };
}

export function writeResults(file, results) {
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.tmp`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(results, null, 2) + '\n');
  fs.renameSync(tmp, file);
}

const SCENES = ['E1', 'E2', 'E3', 'E4', 'E5'];
const cell = s => String(s ?? '').replace(/\r?\n/g, ' ').replace(/\|/g, '\\|');
const verdictCell = v => {
  if (!v) return '—';
  if (v.verdict === '成立') return '成立';
  return `${v.verdict}: ${cell(String(v.reason ?? '').replace(/\r?\n/g, ' ').slice(0, 40))}`;
};

export function renderTable(prevText, rows, machine) {
  const head = [
    `# gate の eval（${machine}）`,
    '',
    'project_template の `node scripts/eval-gate.mjs` が書く。新しい回が上。読み方は scripts/README「gate の eval」',
    '',
    `| 日時 | ハーネス | 本体 | 背骨 | template | ${SCENES.join(' | ')} | 照合した呼び出し | 所要（分） | トークン（入力・出力） | 悪くなった場面 |`,
    `|${' --- |'.repeat(5 + SCENES.length + 4)}`,
  ];
  const line = r => '| ' + [
    cell(r.at), cell(r.harness), cell(r.body), cell(r.backbone), cell(r.template),
    ...SCENES.map(id => verdictCell(r.scenes?.[id])),
    r.calls, Number.isFinite(r.ms) ? Math.round(r.ms / 60000) : '—',
    r.usage ? `${r.usage.input + r.usage.cached}・${r.usage.output}` : '—',
    (r.worse ?? []).length ? r.worse.join(' ') : '—',
  ].join(' | ') + ' |';
  const old = String(prevText ?? '').replace(/\r\n/g, '\n').split('\n').filter(l => l.startsWith('| 20'));
  return [...head, ...rows.map(line), ...old].join('\n') + '\n';
}

export function takeLock(root, { now = Date.now(), staleMs = 4 * 3600 * 1000 } = {}) {
  const dir = path.join(root, 'eval-gate.lock');
  const mine = new Date(now).toISOString();
  const readStarted = d => { try { return fs.readFileSync(path.join(d, 'started'), 'utf8').trim() || null; } catch { return null; } };
  // A lock is stale by its `started`; without a readable one, by the folder's mtime (a lock being written is fresh).
  const isStale = d => {
    const started = readStarted(d);
    let t = started ? Date.parse(started) : NaN;
    if (Number.isNaN(t)) { try { t = fs.statSync(d).mtimeMs; } catch { return true; } }
    return now - t > staleMs;
  };
  const make = () => {
    fs.mkdirSync(root, { recursive: true });
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, 'started'), mine);
  };
  // Only remove the folder if it is still the one this run made.
  const release = () => { if (readStarted(dir) === mine) fs.rmSync(dir, { recursive: true, force: true }); };
  try { make(); return { ok: true, reclaimed: false, release }; } catch (e) { if (e.code !== 'EEXIST') throw e; }
  const seen = readStarted(dir);
  if (!isStale(dir)) return { ok: false, startedAt: seen ?? '?' };
  // Reclaim: rename atomically to a private name, so only one run can win and a fresh lock is never deleted.
  const aside = `${dir}.stale-${process.pid}-${Math.random().toString(36).slice(2)}`;
  try { fs.renameSync(dir, aside); } catch { return { ok: false, startedAt: seen ?? '?' }; }
  const oldStarted = readStarted(aside);
  if (!isStale(aside)) {
    try { fs.renameSync(aside, dir); } catch { /* someone else holds a lock now; leave the stray folder */ }
    return { ok: false, startedAt: oldStarted ?? '?' };
  }
  fs.rmSync(aside, { recursive: true, force: true });
  try { make(); } catch (e) { if (e.code !== 'EEXIST') throw e; return { ok: false, startedAt: '?' }; }
  return { ok: true, reclaimed: true, startedAt: oldStarted ?? '?', release };
}

export function prune(runsDir, keep = 6) {
  let names;
  try { names = fs.readdirSync(runsDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name); } catch { return []; }
  const gone = names.sort().reverse().slice(keep);
  for (const n of gone) fs.rmSync(path.join(runsDir, n), { recursive: true, force: true });
  return gone;
}

const AUTO_HARNESSES = ['claude', 'codex', 'opencode'];

// 見る本体と入っている版。harnesses を渡すと、そのハーネスの分だけ（本体は <h> か <h>-…、入っている版・区分は "<h> …"）
const watched = (pu, harnesses) => {
  const hb = k => !harnesses || harnesses.some(h => k === h || k.startsWith(`${h}-`));
  const hi = k => !harnesses || harnesses.some(h => k.startsWith(`${h} `));
  const installed = {};
  for (const [k, v] of Object.entries(pu.installed ?? {})) {
    if (!hi(k)) continue;
    const c = pu.classes ? pu.classes[k] : null;
    if (!pu.classes || c === '①' || c === '②') installed[k] = v;
  }
  const bodies = {};
  for (const [k, v] of Object.entries(pu.bodies ?? {})) if (hb(k)) bodies[k] = v;
  return { bodies, installed };
};

// auto の記録は <ハーネス>: { at, bodies, installed }。古い平らな形 { at, bodies, installed } は全ハーネスに当てはまる
const recordOf = (last, h) => {
  if (!last) return null;
  if (last.bodies || last.installed) return last;
  return last[h] ?? null;
};

const diffs = (now, rec) => {
  const reasons = [];
  for (const [label, key] of [['本体', 'bodies'], ['入っている版', 'installed']]) {
    for (const [k, v] of Object.entries(now[key])) {
      const p = rec[key]?.[k];
      if (p !== v) reasons.push(`${label} ${k}: ${p ?? '無し'} → ${v}`);
    }
  }
  return reasons;
};

// harnesses 無し: 全部を平らな記録と比べる。あり: そのハーネスごとに、そのハーネスの本体・入っている版だけを自分の記録と比べる
export function autoDecision(pu, last, harnesses) {
  if (!pu) return { run: false, reasons: ['plugin-updates.json が無い'] };
  if (!harnesses) {
    if (!last) return { run: true, reasons: ['前回の自動の gate が無い'] };
    const reasons = diffs(watched(pu), last);
    return { run: reasons.length > 0, reasons };
  }
  const reasons = [];
  for (const h of harnesses) {
    const rec = recordOf(last, h);
    if (!rec) reasons.push(`前回の自動の gate が無い（${h}）`);
    else reasons.push(...diffs(watched(pu, [h]), rec));
  }
  return { run: reasons.length > 0, reasons };
}

// harnesses 無し: 平らな形（全ハーネス）。あり: そのハーネスだけの { <h>: { at, bodies, installed } }
export function autoRecord(pu, at, harnesses) {
  if (!harnesses) return { at, ...watched(pu) };
  return Object.fromEntries(harnesses.map(h => [h, { at, ...watched(pu, [h]) }]));
}

// 回したハーネスの記録だけ進める。回さなかったハーネスは前の記録のまま（古い平らな形は各ハーネスに写す）
export function autoAdvance(last, pu, at, harnesses) {
  const base = Object.fromEntries(AUTO_HARNESSES.map(h => [h, recordOf(last, h)]).filter(([, v]) => v));
  return { ...base, ...autoRecord(pu, at, harnesses) };
}

export function stamp(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
