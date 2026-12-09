#!/usr/bin/env node
// review-roles — PROCESS §6.8 の確認点で呼ぶ役を決め（select）、役の出力をまとめる（merge）（v4.10）。
// 選び方の規則と値の正本はこのファイル（scripts/README「確認点の役（review-roles）」の表はその写し）。
// 読むだけ: 渡されたファイルを読み、merge --out で渡されたファイルだけを書く。git もネットワークも使わない。
// <写し> に 1 ファイルで写して単独に動く（Node の組み込みだけ）。
// spec: project_template docs/superpowers/specs/2026-11-23-review-restructure-design.md §2.3・§2.4
//   node review-roles.mjs select final --package <file> --plan <file> [--merged <file>]
//   node review-roles.mjs select task <N>（1b のような字の付いた番号も） --package <file> --plan <file>
//   node review-roles.mjs merge [--out <file>] <役の出力のファイル>…
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const GSTACK_ROLES = ['api-contract', 'data-migration', 'maintainability', 'performance', 'red-team',
  'security', 'state-machines', 'targeted', 'testing'];
export const BUSINESS = { '経理・監査': 'accounting-audit', 'データの品質': 'data-quality', '現場': 'field-ops' };
export const LIMITS = { none: 50, security: 100, redTeam: 200 };
// パスの既定のパターン（大文字と小文字を区別しない）。拾えない触れ方は plan の **Roles:** で足す
export const PATTERNS = {
  auth: /auth|login|session|token|secret|credential|password|permission|\.env|(^|\/)hooks?(\/|\.json$)|settings[^/]*\.json$|sandbox|(^|\/)\.(claude|codex|opencode)\/(agents?|plugins?)\//i,
  schema: /migrat|schema|alembic|\.sql$/i,   // 文書と画像には当てない（select の code の中だけ。Ruling D3）
  api: /(^|\/)api\/|routes|openapi/i,
  test: /test|verify|(^|\/)\.github\//i,
  doc: /\.(md|txt|png|jpe?g|gif|svg|webp|ico|bmp)$/i,
};

const clean = s => String(s).replace(/^﻿/, '').replace(/\r\n/g, '\n');

// git の引用されたパス（"a/\346\227\245.md"。core.quotepath）をほどく。引用されていなければそのまま
function unquote(p) {
  if (!(p.startsWith('"') && p.endsWith('"'))) return p;
  const bytes = [];
  const s = p.slice(1, -1);
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '\\') { bytes.push(...Buffer.from(s[i], 'utf8')); continue; }
    const d = s[++i];
    if (/[0-7]/.test(d)) { bytes.push(parseInt(s.slice(i, i + 3), 8)); i += 2; continue; }
    bytes.push(({ n: 10, t: 9, r: 13 })[d] ?? d.charCodeAt(0));
  }
  return Buffer.from(bytes).toString('utf8');
}
const strip = (p, prefix) => { const u = unquote(p.trim()); return u.startsWith(prefix) ? u.slice(prefix.length) : u; };

// review-package の ## Diff を読む。ファイルごとに +・- で始まる行（+++・--- の見出しを除く）を数える（決めたこと 1）。
// パスは +++ b/<p>、消したファイルは --- a/<p>、中身の変わらない名前の変更は rename to <p>、ほかは diff --git の b/ の側。
export function parsePackage(text) {
  const lines = clean(text).split('\n');
  const start = lines.findIndex(l => l.startsWith('## Diff'));
  const files = [];
  let cur = null, inHunk = false;
  for (const l of lines.slice(start < 0 ? 0 : start + 1)) {
    if (l.startsWith('diff --git ')) {
      const m = / b\/(.*)$|"b\/(.*)"$/.exec(l);
      cur = { path: m ? strip(m[1] !== undefined ? m[1] : `"b/${m[2]}"`, 'b/') : l.slice(11), lines: 0 };
      files.push(cur);
      inHunk = false;
      continue;
    }
    if (!cur) continue;
    if (!inHunk) {
      if (l.startsWith('+++ ') && !l.startsWith('+++ /dev/null')) cur.path = strip(l.slice(4), 'b/');
      else if (l.startsWith('--- ') && !l.startsWith('--- /dev/null') && cur.deleted) cur.path = strip(l.slice(4), 'a/');
      else if (l.startsWith('rename to ')) cur.path = unquote(l.slice(10).trim());
      else if (l.startsWith('deleted file mode')) cur.deleted = true;
      else if (l.startsWith('+++ /dev/null')) cur.deleted = true;
      if (l.startsWith('@@')) inHunk = true;
      continue;
    }
    if (l.startsWith('@@')) continue;
    if (l.startsWith('+') || l.startsWith('-')) cur.lines++;
  }
  const out = files.map(f => ({ path: f.path, lines: f.lines }));
  return { files: out, total: out.reduce((n, f) => n + f.lines, 0) };
}

// plan の **業務の観点:** と、### Task <N>: の節ごとの **Roles:**。コロンは半角・全角のどちらも読む。
// business は役の名前（BUSINESS の値）。行が無ければ null。BUSINESS に無い語は unknown に返して、呼ぶ役には入れない。
// task の番号は字の付いたもの（1b）も読み、roles の鍵は番号の字のまま。**Roles:** の語はバッククォートと括弧の中を外して
// 小文字で比べ、役の名前（GSTACK_ROLES・BUSINESS の値）でない語は roleUnknown[<task>] に返す（select の CLI が知らせる）
export function parsePlan(text) {
  const t = clean(text);
  const lineValue = (body, label) => {
    const m = new RegExp(`^\\s*(?:[-*]\\s+)?\\*\\*${label}(?:[:：]\\*\\*|\\*\\*[:：])\\s*(.*)$`, 'm').exec(body);
    return m ? m[1].trim() : null;
  };
  let business = null;
  const unknown = [];
  const bv = lineValue(t.split(/^### Task /m)[0], '業務の観点');
  if (bv !== null) {
    business = [];
    for (const part of bv.split(/[、,，]/).map(s => s.trim()).filter(Boolean)) {
      if (part.startsWith('なし')) continue;
      const key = Object.keys(BUSINESS).find(k => part.startsWith(k));
      if (key) { if (!business.includes(BUSINESS[key])) business.push(BUSINESS[key]); } else unknown.push(part);
    }
  }
  const roles = {}, roleUnknown = {};
  const known = new Set([...GSTACK_ROLES, ...Object.values(BUSINESS)]);
  const sections = t.split(/^(?=### Task \d+[a-z]?\s*[:：])/m);
  for (const sec of sections) {
    const m = /^### Task (\d+[a-z]?)\s*[:：]/.exec(sec);
    if (!m) continue;
    const v = lineValue(sec, 'Roles');
    const words = v === null ? [] : v.replace(/[（(][^）)]*[）)]?/g, ' ').replace(/`/g, '').split(/[、,，・\s]+/)
      .map(s => s.trim().toLowerCase()).filter(s => s && !s.startsWith('なし'));
    roles[m[1]] = words;
    const bad = words.filter(w => !known.has(w));
    if (bad.length) roleUnknown[m[1]] = bad;
  }
  return { business, unknown, roles, roleUnknown };
}

const isCode = p => !PATTERNS.doc.test(p);
const firstHit = (files, re) => {
  const hit = files.filter(f => re.test(f.path));
  return hit.length ? `${hit[0].path}${hit.length > 1 ? ` ほか ${hit.length - 1} 件` : ''}` : null;
};

// 呼ぶ役と理由（spec §2.3 の表の行の順）。merged は merge --out の JSON（red-team の判定にだけ使う）。
// 返す配列の unknown（列挙しない欄）に、読めない語を [{ word, where }] で載せる（task はその task の **Roles:** だけ）
export function select({ point, task, pkg, plan, merged }) {
  const p = parsePackage(pkg ?? '');
  const pl = parsePlan(plan ?? '');
  const out = [];
  const unknown = point === 'task'
    ? (pl.roleUnknown[task] ?? []).map(word => ({ word, where: `task ${task} の **Roles:**` }))
    : [...pl.unknown.map(word => ({ word, where: '**業務の観点:**' })),
      ...Object.entries(pl.roleUnknown).flatMap(([n, ws]) => ws.map(word => ({ word, where: `task ${n} の **Roles:**` })))];
  Object.defineProperty(out, 'unknown', { value: unknown, enumerable: false });
  const add = (role, reasons) => { const r = reasons.filter(Boolean); if (r.length) out.push({ role, reason: r.join('、') }); };
  const code = p.files.filter(f => isCode(f.path));
  const authHit = firstHit(p.files, PATTERNS.auth), schemaHit = firstHit(code, PATTERNS.schema);
  if (point === 'task') {
    const own = pl.roles[task] ?? [];
    add('security', [own.includes('security') && `task ${task} の **Roles:** に security`, authHit && `認証・権限・秘密のパス（${authHit}）`]);
    add('data-migration', [own.includes('data-migration') && `task ${task} の **Roles:** に data-migration`, schemaHit && `スキーマ・移行のパス（${schemaHit}）`]);
    return out;
  }
  const anyRole = r => Object.values(pl.roles).some(list => list.includes(r));
  if (p.total < LIMITS.none) {
    // 50 行未満でも、task の役（security・data-migration の **Roles:** とパス）は行数に依らず呼ぶ。executing-plans の plan には
    // task の確認が無いので、ここで呼ばないと黙って効かない（v4.10 phase 3 の design-review R-04。オーナー 2026-11-26「直す」）
    add('security', [authHit && `認証・権限・秘密のパス（${authHit}）`, anyRole('security') && 'task の **Roles:** に security']);
    add('data-migration', [schemaHit && `スキーマ・移行のパス（${schemaHit}）`, anyRole('data-migration') && 'task の **Roles:** に data-migration']);
    return out;
  }
  const codeLines = code.reduce((n, f) => n + f.lines, 0);
  const business = pl.business ?? [];
  add('testing', [`差分 ${LIMITS.none} 行以上（${p.total} 行）`]);
  add('maintainability', [`差分 ${LIMITS.none} 行以上（${p.total} 行）`]);
  add('security', [authHit && `認証・権限・秘密のパス（${authHit}）`, anyRole('security') && 'task の **Roles:** に security',
    codeLines > LIMITS.security && `コードの差分 ${LIMITS.security} 行超え（${codeLines} 行）`]);
  add('performance', [code.length > 0 && `コードのファイル（${code.length} 件）`]);
  add('data-migration', [schemaHit && `スキーマ・移行のパス（${schemaHit}）`, anyRole('data-migration') && 'task の **Roles:** に data-migration']);
  const apiHit = firstHit(p.files, PATTERNS.api);
  add('api-contract', [apiHit && `API のパス（${apiHit}）`]);
  const testHit = firstHit(p.files, PATTERNS.test);
  add('targeted', [out.some(r => r.role === 'security') && 'security を呼ぶ', business.includes('accounting-audit') && '**業務の観点:** に 経理・監査',
    testHit && `試験・verify・CI のファイル（${testHit}）`]);
  for (const [word, role] of Object.entries(BUSINESS)) add(role, [business.includes(role) && `**業務の観点:** に ${word}`]);
  add('state-machines', [business.includes('field-ops') && '**業務の観点:** に 現場']);
  const others = (merged?.findings ?? []).filter(f => String(f.severity).toUpperCase() === 'CRITICAL'
    && (f.roles ?? [f.specialist]).some(r => r !== 'red-team'));
  add('red-team', [p.total > LIMITS.redTeam && `差分 ${LIMITS.redTeam} 行超え（${p.total} 行）`,
    others.length > 0 && `ほかの役の CRITICAL ${others.length} 件`]);
  return out;
}

// 役の出力を 1 行ずつ JSON として読む（spec §2.4）。コードの柵と空行は数えない。
// severity は CRITICAL・INFORMATIONAL だけ（ほかは捨てた行）。confidence が数でなければ 5（確かめる）。
// specialist は英小文字・数字・- の語だけ（ほかは fallbackRole）。state-machines の表の記録（matrix の行）は matrix に分ける
export function parseFindings(text, fallbackRole) {
  const findings = [], matrix = [], droppedLines = [];
  let dropped = 0, none = false;
  for (const raw of clean(text ?? '').split('\n')) {
    const l = raw.trim();
    if (!l || l.startsWith('```')) continue;
    if (l === 'NO FINDINGS') { none = true; continue; }
    let o = null;
    try { o = JSON.parse(l); } catch { o = null; }
    const obj = o && typeof o === 'object' && !Array.isArray(o);
    if (obj && o.severity === undefined && o.matrix && typeof o.matrix === 'object') { matrix.push(o); continue; }
    if (!obj || typeof o.severity !== 'string' || typeof o.summary !== 'string'
      || !['CRITICAL', 'INFORMATIONAL'].includes(o.severity.toUpperCase())) { dropped++; droppedLines.push(l.slice(0, 200)); continue; }
    const c = typeof o.confidence === 'number' || (typeof o.confidence === 'string' && o.confidence.trim() !== '') ? Number(o.confidence) : NaN;
    const sp = typeof o.specialist === 'string' && /^[a-z0-9-]+$/.test(o.specialist) ? o.specialist : fallbackRole;
    findings.push({ ...o, severity: o.severity.toUpperCase(), confidence: Number.isFinite(c) ? c : 5, specialist: sp });
  }
  const out = { findings, dropped, none: none && findings.length === 0 && dropped === 0, ...(matrix.length ? { matrix } : {}) };
  Object.defineProperty(out, 'droppedLines', { value: droppedLines, enumerable: false });   // 捨てた行の字（merge が役と一緒に出す）
  return out;
}

// CRITICAL は確からしさが 4 以下でも記録だけにしない（少なくとも確かめる。Ruling G3）
export const bucket = (c, severity) => (c >= 7 ? 'use' : c >= 5 || severity === 'CRITICAL' ? 'verify' : 'record');
// fingerprint があればそれで、無ければ line があるときだけ path:line:category で束ねる。どちらも無い所見は束ねない
let seq = 0;
const keyOf = f => f.fingerprint || (f.line != null ? `${f.path}:${f.line}:${f.category}` : `#${seq++}`);

// 役の違う所見どうしだけを同じ鍵で 1 つにする（同じ役の 2 件目以降は別の行に残す。Ruling R3）。代表は CRITICAL があれば
// CRITICAL のうち確からしさの最も高いもの、無ければ確からしさの最も高いもの。束の確からしさは代表の値に、
// 出した役が 2 つ以上なら 1 を足す（10 で止まる）。出力の無い役（NO FINDINGS も所見も matrix も無い）は empty に並べる
export function merge(outputs) {
  const counts = Object.create(null), groups = new Map(), seen = new Map();
  const matrix = [], empty = [], droppedLines = [];
  let dropped = 0;
  for (const { role, text } of outputs) {
    counts[role] ??= { findings: 0, critical: 0 };
    const r = parseFindings(text, role);
    dropped += r.dropped;
    // 捨てた行は字も残す（JSON として読めない CRITICAL が数だけになって黙って消えないように。v4.10 phase 3 の red-team）
    droppedLines.push(...r.droppedLines.map(t => ({ role, text: t })));
    if (r.matrix) matrix.push(...r.matrix);
    if (!r.none && !r.findings.length && !r.matrix) empty.push(role);
    for (const f of r.findings) {
      const c = (counts[f.specialist] ??= { findings: 0, critical: 0 });
      c.findings++;
      if (f.severity === 'CRITICAL') c.critical++;
      const k = keyOf(f), own = `${k}\n${f.specialist}`;
      const n = (seen.get(own) ?? 0) + 1;
      seen.set(own, n);
      const gk = n === 1 ? k : `${own}#${n}`;
      if (!groups.has(gk)) groups.set(gk, []);
      groups.get(gk).push(f);
    }
  }
  const findings = [...groups.values()].map(list => {
    const top = (xs) => xs.reduce((a, b) => (b.confidence > a.confidence ? b : a));
    const crit = list.filter(f => f.severity === 'CRITICAL');
    const best = crit.length ? top(crit) : top(list);
    const roles = [...new Set(list.map(f => f.specialist))];
    return { ...best, confidence: Math.min(10, best.confidence + (roles.length >= 2 ? 1 : 0)), roles };
  });
  findings.sort((a, b) => (b.severity === 'CRITICAL') - (a.severity === 'CRITICAL') || b.confidence - a.confidence);
  return { findings, counts: Object.fromEntries(Object.entries(counts)), dropped, droppedLines, matrix, empty };
}

const USAGE = '使い方: node review-roles.mjs select final --package <file> --plan <file> [--merged <file>] ／ node review-roles.mjs select task <N> --package <file> --plan <file> ／ node review-roles.mjs merge [--out <file>] <役の出力のファイル>…';
// 読めない語があれば知らせの行を足して 1（呼ぶ役の一覧はそのまま出す）
const selected = roles => ({ code: roles.unknown.length ? 1 : 0, lines: [...roles.map(r => `${r.role} — ${r.reason}`),
  ...roles.unknown.map(u => `-- review-roles: 読めない語 ${u.word}（${u.where}）`), `review-roles: ${roles.length}`] });
const SHOWN = { use: 'そのまま', verify: '確かめる', record: '記録だけ' };
const cell = v => String(v ?? '—').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

export function main(argv, { cwd = process.cwd() } = {}) {
  const usage = why => ({ code: 2, lines: [`-- review-roles: ${why}`, USAGE] });
  let a;
  try {
    a = parseArgs({ args: argv, allowPositionals: true, options: { package: { type: 'string' }, plan: { type: 'string' }, merged: { type: 'string' }, out: { type: 'string' } } });
  } catch (e) { return usage(`引数が読めない（${e?.message ?? e}）`); }
  const [cmd, ...pos] = a.positionals;
  const o = a.values;
  const read = f => fs.readFileSync(path.resolve(cwd, f), 'utf8');
  try {
    if (cmd === 'select') {
      const [point, n] = pos;
      if (!o.package || !o.plan) return usage('--package と --plan が要る');
      if (point === 'final' && pos.length === 1) {
        const merged = o.merged ? JSON.parse(read(o.merged)) : undefined;
        return selected(select({ point, pkg: read(o.package), plan: read(o.plan), merged }));
      }
      if (point === 'task' && pos.length === 2 && /^\d+[a-z]?$/.test(n) && !o.merged) {
        return selected(select({ point, task: n, pkg: read(o.package), plan: read(o.plan) }));
      }
      return usage('確認点は final か task <N>');
    }
    if (cmd === 'merge') {
      if (!pos.length || o.package || o.plan || o.merged) return usage('merge には役の出力のファイルを渡す');
      const r = merge(pos.map(f => ({ role: path.basename(f).replace(/\.[^.]*$/, ''), text: read(f) })));
      if (o.out) fs.writeFileSync(path.resolve(cwd, o.out), JSON.stringify(r, null, 2) + '\n');
      const crit = r.findings.filter(f => f.severity === 'CRITICAL').length;
      return { code: 0, lines: [
        '| 重さ | 確からしさ | 扱い | 場所 | 役 | 要約 |', '|---|---|---|---|---|---|',
        ...r.findings.map(f => `| ${cell(f.severity)} | ${f.confidence} | ${SHOWN[bucket(f.confidence, f.severity)]} | ${cell(f.path ? (f.line != null ? `${f.path}:${f.line}` : f.path) : null)} | ${cell(f.roles.join('・'))} | ${cell(f.summary)} |`),
        ...Object.entries(r.counts).map(([role, c]) => (r.empty.includes(role) ? `${cell(role)}: 出力なし（NO FINDINGS も無い）`
          : `${cell(role)}: 所見 ${c.findings}（重大 ${c.critical}）`)),
        ...(r.matrix.length ? [`state-machines: matrix ${r.matrix.length} 件`] : []),
        ...r.droppedLines.map(d => `-- 捨てた行（確かめる）: ${d.role}: ${d.text}`),
        `review-roles: 所見 ${r.findings.length}（重大 ${crit}）・捨てた行 ${r.dropped}${r.empty.length ? `・出力なし ${r.empty.length}` : ''}`] };
    }
    return usage('select か merge を渡す');
  } catch (e) {
    return { code: 1, lines: [`-- review-roles: 読めない（${e?.message ?? e}）`, 'review-roles: 読めない'] };
  }
}

// import されたとき（試験）は走らせない。Windows ではパスの大文字・小文字をそろえて比べる。
const samePath = (x, y) => (process.platform === 'win32' ? x.toLowerCase() === y.toLowerCase() : x === y);
const invoked = (() => {
  try { return Boolean(process.argv[1]) && samePath(fs.realpathSync(process.argv[1]), fs.realpathSync(fileURLToPath(import.meta.url))); } catch { return false; }
})();
if (invoked) {
  const { code, lines } = main(process.argv.slice(2));
  for (const l of lines) console.log(l);
  process.exitCode = code;
}
