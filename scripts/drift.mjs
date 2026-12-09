// drift — which template release each vault project is on, measured from its PROCESS.md, and which
// 当て札 (CHANGELOG) have not reached it. Reads git objects only: the template's release tags and HEAD,
// and the vault's HEAD — uncommitted edits and untracked projects never move the table.
// Writes nothing unless --out names a file. Spec: docs/superpowers/specs/2026-09-28-apply-release-design.md §4.
//   node scripts/drift.mjs --vault ../vault                                     (the table to stdout)
//   node scripts/drift.mjs --vault ../vault --out ../vault/AI/Context/TEMPLATE_DRIFT.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { masterSize, limits } from './pending-work.mjs';

// BOM off, CRLF -> LF. Every comparison and count starts here.
export const normalize = s => s.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

// A normalized text -> { fm: the leading "---" block as key/value, body: the rest }.
export function splitFrontmatter(s) {
  const m = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(s);
  if (!m) return { fm: {}, body: s };
  const fm = {};
  for (const line of m[1].split('\n')) {
    const kv = /^([A-Za-z_][\w-]*):[ \t]*(.*)$/.exec(line);
    if (kv) fm[kv[1]] = kv[2].trim();
  }
  return { fm, body: s.slice(m[0].length) };
}

// Text -> lines. A final newline does not open an empty last line.
export const lines = s => (s === '' ? [] : s.replace(/\n$/, '').split('\n'));

// Minimal number of "<" and ">" lines between two line arrays (Myers; = diff --minimal = n + m - 2·LCS).
// Plain diff and git diff use heuristics and can report more; only the minimum is the same everywhere.
export function distance(a, b) {
  const n = a.length, m = b.length, max = n + m, off = max + 1;
  const v = new Int32Array(2 * max + 3);
  for (let d = 0; d <= max; d++) {
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      v[off + k] = x;
      if (x >= n && y >= m) return d;
    }
  }
  return max;
}

// v2.4 < v2.4.1 < v2.5 < v10.0. Text after the numbers (v2.4.1+5f272fe) sorts after the bare version.
export function cmpVersion(a, b) {
  const num = s => (/^v?(\d+(?:\.\d+)*)/.exec(s)?.[1] ?? '').split('.').filter(Boolean).map(Number);
  const x = num(a), y = num(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? -1) - (y[i] ?? -1);
    if (d) return d;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

const APPLY = /^#{1,6}\s.*template (v\d+(?:\.\d+)*) を当てる/;
const REVERT = /^#{1,6}\s.*template (v\d+(?:\.\d+)*) の当て込みを戻す/;

// DECISIONS -> Map(version -> heading line) of releases applied by an ADR heading and not taken back by a
// later "の当て込みを戻す" heading (docs/APPLY_RELEASE.md §4 and 戻し方).
export function applied(decisions) {
  const live = new Map();
  for (const line of normalize(decisions).split('\n')) {
    const r = REVERT.exec(line);
    if (r) { live.delete(r[1]); continue; }
    const a = APPLY.exec(line);
    if (a) live.set(a[1], line);
  }
  return live;
}

// Rows of every "### 既存プロジェクトへの当て札" table in CHANGELOG: | ID | 内容 | 当てる先 | 確かめる行 |.
// 確かめる行 holds one "`<file>` `<fixed string>`" pair per target file, joined by ／; "\|" stands for "|".
export function parseCards(changelog) {
  const cards = [];
  let inside = false;
  for (const line of normalize(changelog).split('\n')) {
    if (/^#/.test(line)) { inside = /^###\s+既存プロジェクトへの当て札\s*$/.test(line); continue; }
    const id = inside && /^\|\s*(v\d+(?:\.\d+)*)-(\d+)\s*\|/.exec(line);
    if (!id) continue;
    const cells = line.split(/(?<!\\)\|/).slice(1, -1);
    const checks = [...(cells[3] ?? '').matchAll(/`((?:vault|code):[^`]+)`\s*`((?:\\\||[^`])+)`/g)]
      .map(m => ({ file: m[1], text: m[2].replace(/\\\|/g, '|') }));
    cards.push({ id: `${id[1]}-${id[2]}`, version: id[1], n: Number(id[2]), checks });
  }
  return cards;
}

// The one line that makes a release 当て札なし when it is all there is under its "### 既存プロジェクトへの当て札"
// (docs/APPLY_RELEASE.md, below 1 セッション 1 版). Nothing else is read as 当て札なし.
export const NO_CARD = '当て札なし（プロジェクトに届くファイルが 1 つ前の版と同じ。1 つ前の版と同じ版として扱う）';

// CHANGELOG -> Set of the releases (the "## v<…>" heading above) whose "### 既存プロジェクトへの当て札" holds NO_CARD
// and no other non-blank line.
export function noCardReleases(changelog) {
  const found = new Set();
  let release = null, under = null;
  const close = () => { if (release && under?.length === 1 && under[0] === NO_CARD) found.add(release); under = null; };
  for (const line of normalize(changelog).split('\n')) {
    if (/^#/.test(line)) {
      close();
      if (/^##\s/.test(line)) release = /^##\s+(v\d+(?:\.\d+)*)(?:\s|$)/.exec(line)?.[1] ?? null;
      if (/^###\s+既存プロジェクトへの当て札\s*$/.test(line)) under = [];
      continue;
    }
    if (under && line.trim() !== '') under.push(line);
  }
  close();
  return found;
}

// A release -> the oldest release of its group: a 当て札なし release is the same release as the tag before it
// (tags: the release tags, oldest first, no pre- tags), so a run of them keeps one representative.
// Anything that is not 当て札なし (a stamp like v2.4.1+5f272fe, '—') stands for itself.
export function representative(release, tags, noCard) {
  let v = release;
  while (noCard.has(v)) {
    const prev = tags.filter(x => cmpVersion(x, v) < 0).at(-1);
    if (prev == null) break;
    v = prev;
  }
  return v;
}

// Where a 当て札's target file lives in the template: code:CLAUDE.md and code:AGENTS.md are the pointer.
export function templatePath(file) {
  if (/^code:(CLAUDE|AGENTS)\.md$/.test(file)) return 'scripts/pointer.template.md';
  return file.startsWith('vault:') ? file.slice('vault:'.length) : null;
}

// MASTER の数え方（masterSize）と PROCESS §7 の上限の読み方（limits）は pending-work.mjs が持つ（<写し> で単独に動くため。v4.9）。
export { masterSize, limits };

// tasks/_LEDGER.md の task 行（1 列目が `T-<番号>` か `<plan名>#<番号>`）の数と、その行の `経過<分>`（PROCESS §7 撤退条件の記録）。
export function ledgerStats(ledger) {
  const rows = normalize(ledger).split('\n').filter(l => /^\|\s*(?:T-\d+|[^|\s]+#\d+)\s*\|/.test(l));
  const minutes = rows.map(l => /経過\s*(\d+(?:\.\d+)?)/.exec(l)).filter(Boolean).map(m => Number(m[1])).sort((a, b) => a - b);
  const h = minutes.length >> 1;
  const median = minutes.length === 0 ? null : minutes.length % 2 ? minutes[h] : (minutes[h - 1] + minutes[h]) / 2;
  return { rows: rows.length, timed: minutes.length, median };
}

// ---- the table (spec §4) ----

const TEMPLATE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RELEASE = /^v\d+(\.\d+)*$/;
const USAGE = '使い方: node scripts/drift.mjs --vault <vault のパス> [--out <出力ファイル>]';

// An error the person running drift can act on: one line on stderr, no stack trace.
class UserError extends Error {}

// git's stdout as UTF-8, or null when git fails (missing path, not a repository, no such object).
function git(cwd, ...args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
  } catch {
    return null;
  }
}

// The most frequent value; a tie goes to the newer version. '—' when there is none.
function mostCommon(values) {
  const count = new Map();
  for (const v of values) count.set(v, (count.get(v) ?? 0) + 1);
  return [...count].sort((p, q) => q[1] - p[1] || cmpVersion(q[0], p[0]))[0]?.[0] ?? '—';
}

// "v2.1 ×5、v2.3 ×2" in version order.
function tally(values) {
  const count = new Map();
  for (const v of values) count.set(v, (count.get(v) ?? 0) + 1);
  return [...count].sort((p, q) => cmpVersion(p[0], q[0])).map(([v, n]) => `${v} ×${n}`).join('、');
}

function row(vault, name, ctx) {
  const at = f => { const s = git(vault, 'show', `HEAD:projects/${name}/${f}`); return s == null ? null : normalize(s); };
  const r = { name, written: '—', nearest: null, tie: false, group: [], own: null, toLatest: null, applied: null, mismatch: false, missing: null, master: null, now: null, open: null, ledger: null };
  const proc = at('PROCESS.md');
  if (proc == null) {
    const docs = (git(vault, 'ls-tree', '-z', '--name-only', 'HEAD', `projects/${name}/`) ?? '').split('\0').filter(f => f.endsWith('.md'));
    const stamps = docs.map(f => splitFrontmatter(normalize(git(vault, 'show', `HEAD:${f}`) ?? '')).fm.template_version).filter(Boolean);
    r.written = `${mostCommon(stamps)}（PROCESS なし）`;
  } else {
    const { fm, body } = splitFrontmatter(proc);
    r.written = fm.template_version || '—';
    const mine = lines(body);
    const tied = [];
    for (const [tag, theirs] of ctx.base) {   // oldest first, so a tie goes to the newer tag
      const d = distance(theirs, mine);
      if (r.own == null || d < r.own) { r.own = d; tied.length = 0; }
      if (d === r.own) tied.push(tag);
    }
    // A tie inside one group (a 当て札なし release and the release before it) is no tie: the group's oldest
    // release stands for it, with the newer ones beside it. A tie across groups keeps "=" (APPLY_RELEASE §0 の 2).
    r.nearest = ctx.rep(tied.at(-1));
    r.tie = new Set(tied.map(ctx.rep)).size > 1;
    r.group = ctx.tags.filter(x => cmpVersion(x, r.nearest) > 0 && ctx.rep(x) === r.nearest);
    r.toLatest = distance(ctx.base.get(ctx.latest), mine);
  }
  const live = applied(at('DECISIONS.md') ?? '');
  r.applied = [...live.keys()].sort(cmpVersion).at(-1) ?? null;
  const stated = r.applied ?? r.nearest;       // 今の版: the applying ADR first, else the measured release
  const current = stated == null ? null : ctx.rep(stated);   // read by group, and so is the written release
  r.mismatch = proc != null && current != null && ctx.rep(r.written) !== current;
  if (current != null && cmpVersion(current, 'v4.0') >= 0) {
    const named = new Set([...live.values()].flatMap(h => h.match(/v\d+(?:\.\d+)*-\d+/g) ?? []));
    r.missing = ctx.cards
      .filter(c => cmpVersion(c.version, current) > 0 && ctx.tagged.has(c.version) && !named.has(c.id))
      .sort((p, q) => cmpVersion(p.version, q.version) || p.n - q.n).map(c => c.id);
  }
  const master = at('MASTER.md');
  r.master = master == null ? null : (master.match(/\n/g) ?? []).length;
  const size = master == null ? { now: null, open: null } : masterSize(master);
  r.now = size.now;
  r.open = size.open;
  const ledger = at('tasks/_LEDGER.md');
  r.ledger = ledger == null ? null : ledgerStats(ledger);
  return r;
}

// Everything the table needs, from the template's tags and HEAD and the vault's HEAD.
export function survey(vaultArg) {
  const vault = git(vaultArg, 'rev-parse', '--show-toplevel')?.trim();
  if (!vault) throw new UserError(`${vaultArg} は git repo ではない（vault のパスを確かめる）`);
  const vaultHead = git(vault, 'rev-parse', 'HEAD')?.trim();
  if (!vaultHead) throw new UserError(`${vault} に commit が無い`);
  const tags = (git(TEMPLATE, 'tag', '-l') ?? '').split('\n').map(t => t.trim()).filter(t => RELEASE.test(t)).sort(cmpVersion);
  const base = new Map();
  for (const tag of tags) {
    const s = git(TEMPLATE, 'show', `${tag}:PROCESS.md`);
    if (s != null) base.set(tag, lines(splitFrontmatter(normalize(s)).body));
  }
  if (base.size === 0) throw new UserError('PROCESS.md を持つ版のタグが template に無い（git fetch --tags）');
  const latest = [...base.keys()].at(-1);
  const changelog = git(TEMPLATE, 'show', 'HEAD:CHANGELOG.md') ?? '';
  const cards = parseCards(changelog);
  const noCard = noCardReleases(changelog);   // the groups come from HEAD's CHANGELOG, like the 当て札
  if (cards.length === 0) throw new UserError('template の CHANGELOG に当て札が無い（### 既存プロジェクトへの当て札）');
  const names = (git(vault, 'ls-tree', '-d', '-z', '--name-only', 'HEAD', 'projects/') ?? '').split('\0').filter(Boolean)
    .map(p => p.slice('projects/'.length)).sort();
  if (names.length === 0) throw new UserError(`${vault} の HEAD の projects/ にプロジェクトが無い`);
  const master = git(TEMPLATE, 'show', `${latest}:MASTER.md`);
  const ctx = { base, latest, cards, tagged: new Set(tags), tags, rep: v => representative(v, tags, noCard) };
  return {
    templateHead: git(TEMPLATE, 'rev-parse', 'HEAD').trim(),
    vaultHead,
    latest,
    limits: limits(git(TEMPLATE, 'show', 'HEAD:PROCESS.md') ?? ''),
    masterLines: master == null ? null : (normalize(master).match(/\n/g) ?? []).length,
    rows: names.map(name => row(vault, name, ctx)),
  };
}

// The vault document AI/Context/TEMPLATE_DRIFT.md. Only the two date lines change between runs on the same HEADs.
export function render(s, date) {
  const mark = (v, lim) => (v == null ? '—' : `${v}${lim != null && v > lim ? ' ⚠' : ''}`);
  const cells = r => [
    r.name,
    r.written,
    r.nearest == null ? '—' : `${r.nearest}${r.tie ? '=' : ''}（${r.own}${r.group.length ? `。同じ組: ${r.group.join('・')}` : ''}）`,
    r.toLatest ?? '—',
    r.applied ?? '—',
    r.mismatch ? '⚠' : '',
    r.missing == null ? '—' : r.missing.join(', ') || 'なし',
    r.master ?? '—',
    mark(r.now, s.limits.now),
    mark(r.open, s.limits.open),
  ];
  return [
    '---',
    'title: TEMPLATE_DRIFT',
    `updated: ${date}`,
    '---',
    '',
    '# TEMPLATE_DRIFT — template の版と各プロジェクトのずれ',
    '',
    '書き直す文書。template の `scripts/drift.mjs` の出力で、手で直さない（回し方は template の CHANGELOG 冒頭、列の意味は template の docs/superpowers/specs/2026-09-28-apply-release-design.md §4）。',
    '差は PROCESS.md の行の差分の `<`・`>` 行の数（BOM・CRLF をそろえ、frontmatter を除いた最小の差分）。⚠ は、書いてある版が今の版（当てた版、無ければ実測の最近版）と違うもの。',
    '当て札なしの版（template の docs/APPLY_RELEASE.md）は 1 つ前の版と同じ組。実測の最近版には組のいちばん古い版を出し、括弧に「同じ組:」で新しい版を添える（同じ組の同点には `=` を付けない）。食い違いも組で比べる。',
    `現在地（字）は MASTER §4 の字数（空白・改行を除く）、未解決（件）は §6 の項目数。⚠ は template の PROCESS §7 の上限（§4 ${s.limits.now ?? '—'} 字・§6 ${s.limits.open ?? '—'} 件）を超えたもの。`,
    '',
    `- 測った日: ${date}`,
    `- template: \`${s.templateHead.slice(0, 7)}\`（最新タグ ${s.latest}。${s.latest} の MASTER は ${s.masterLines ?? '—'} 行）`,
    `- vault: \`${s.vaultHead.slice(0, 7)}\`（HEAD だけを読む。未コミットの変更と未追跡のプロジェクトは入らない）`,
    `- 書いてある版: ${tally(s.rows.map(r => r.written))}`,
    `- 実測の最近版: ${tally(s.rows.map(r => r.nearest ?? '—'))}`,
    '',
    '| プロジェクト | 書いてある版 | 実測の最近版（独自の量） | 最新版との差 | 当てた版 | 食い違い | 届いていない項目 | MASTER 行数 | 現在地（字） | 未解決（件） |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...s.rows.map(r => `| ${cells(r).join(' | ')} |`),
    '',
    '## task の実測',
    '',
    '`tasks/_LEDGER.md` の task 行と、結果 列の `経過<分>`（template の PROCESS §7 撤退条件の記録）。task 行の無いプロジェクトは出さない。',
    '',
    '| プロジェクト | task 行 | 経過のある行 | 経過の中央値（分） |',
    '|---|---|---|---|',
    ...s.rows.filter(r => r.ledger?.rows > 0).map(r => `| ${r.name} | ${r.ledger.rows} | ${r.ledger.timed} | ${r.ledger.median ?? '—'} |`),
    '',
  ].join('\n');
}

const today = () => {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export function main(argv) {
  let opts;
  try {
    opts = parseArgs({ args: argv, options: { vault: { type: 'string' }, out: { type: 'string' } } }).values;
  } catch (e) {
    process.stderr.write(`drift: ${e.message}\n${USAGE}\n`);
    return 2;
  }
  if (!opts.vault) {
    process.stderr.write(`drift: --vault が無い\n${USAGE}\n`);
    return 2;
  }
  let s, text;
  try {
    s = survey(opts.vault);
    text = render(s, today());
  } catch (e) {
    if (!(e instanceof UserError)) throw e;
    process.stderr.write(`drift: ${e.message}\n`);
    return 1;
  }
  if (!opts.out) {
    process.stdout.write(text);
    return 0;
  }
  try {
    fs.writeFileSync(opts.out, text);
  } catch (e) {
    process.stderr.write(`drift: ${opts.out} に書けない（${e.code}）\n`);
    return 1;
  }
  process.stdout.write(`drift: ${s.rows.length} プロジェクト（template ${s.templateHead.slice(0, 7)}、vault ${s.vaultHead.slice(0, 7)}）→ ${opts.out}\n`);
  return 0;
}

// Run as a command, not when a test imports the functions.
const invoked = (() => {
  try { return fs.realpathSync.native(process.argv[1]) === fs.realpathSync.native(fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (invoked) process.exitCode = main(process.argv.slice(2));
