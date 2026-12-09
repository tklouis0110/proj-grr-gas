// drift.mjs — each vault project's PROCESS against the template's release tags, and the 当て札 in CHANGELOG.
// Expected values come from how a fixture is built (the same text -> 0, three added lines -> 3) or from a
// second calculation in this file, never from drift's own output (PROCESS §5.3).
// Run from the template root: node --test "scripts/test/*.test.mjs"
import './git-ceiling.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { normalize, splitFrontmatter, lines, distance, cmpVersion, applied, parseCards, templatePath, masterSize, limits, ledgerStats } from '../drift.mjs';
import * as drift from '../drift.mjs';   // v4.6 の当て札なしの関数。名前の import にすると、足す前にこのファイルごと読み込めない

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
// Release tags, oldest first.
const releases = () => git(root, 'tag', '-l').split('\n').map(s => s.trim()).filter(x => /^v\d+(\.\d+)*$/.test(x)).sort(cmpVersion);

// The same count by the textbook O(n·m) LCS table: an independent route to drift's number.
function lcsDistance(a, b) {
  const t = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      t[i][j] = a[i - 1] === b[j - 1] ? t[i - 1][j - 1] + 1 : Math.max(t[i - 1][j], t[i][j - 1]);
  return a.length + b.length - 2 * t[a.length][b.length];
}

test('normalize drops the BOM and turns CRLF into LF', () => {
  assert.equal(normalize('\uFEFF---\r\na: 1\r\n---\r\nx\r\n'), '---\na: 1\n---\nx\n');
  assert.equal(normalize('plain\n'), 'plain\n');
});

test('splitFrontmatter reads template_version and leaves the body without the block', () => {
  const { fm, body } = splitFrontmatter('---\ntitle: PROCESS\ntemplate_version: v2.4.1+5f272fe\n---\n# PROCESS\n');
  assert.equal(fm.template_version, 'v2.4.1+5f272fe');
  assert.equal(body, '# PROCESS\n');
  assert.deepEqual(splitFrontmatter('# no block\n'), { fm: {}, body: '# no block\n' });
});

test('lines: a final newline does not add an empty line', () => {
  assert.deepEqual(lines('a\nb\n'), ['a', 'b']);
  assert.deepEqual(lines('a\nb'), ['a', 'b']);
  assert.deepEqual(lines(''), []);
});

test('distance is the minimal count of "<" and ">" lines (agrees with an LCS table on 600 random pairs)', () => {
  assert.equal(distance(['a', 'b', 'c'], ['a', 'x', 'c']), 2);
  assert.equal(distance([], ['a', 'b']), 2);
  assert.equal(distance(['a', 'b'], ['b', 'a']), 2);
  assert.equal(distance(['a', 'b'], ['a', 'b']), 0);
  let seed = 12345;
  const rnd = n => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const pick = () => Array.from({ length: rnd(40) }, () => 'abcd'[rnd(4)]);
  let checked = 0;
  for (let i = 0; i < 600; i++) {
    const a = pick(), b = pick();
    assert.equal(distance(a, b), lcsDistance(a, b), `${a.join('')} / ${b.join('')}`);
    checked++;
  }
  assert.equal(checked, 600);
});

test('cmpVersion orders releases numerically', () => {
  assert.deepEqual(['v10.0', 'v2.5', 'v4.0', 'v2.4.1', 'v2.4'].sort(cmpVersion), ['v2.4', 'v2.4.1', 'v2.5', 'v4.0', 'v10.0']);
  assert(cmpVersion('v2.4.1+5f272fe', 'v2.4.1') > 0);
});

test('masterSize: §4 counts code points without whitespace; §6 counts top-level items only; a missing section is null', () => {
  const ideo = String.fromCharCode(0x3000);   // 全角空白も空白として除く
  const m = ['# MASTER', '', '## 4. 現在地', '', `あい う${ideo}え`, '- 𠮷', '', '## 5. 環境', '', '- 数えない',
    '## 6. 未解決', '', '- 6-1 問い', '  - 字下げは数えない', '18. **番号付き**', '> 引用は数えない', '```', '- コードの中は数えない', '```', '* 6-2 問い', ''].join('\n');
  // §4: あ い う え - 𠮷 の 6 コードポイント。§6: `- 6-1`・`18. `・`* 6-2` の 3 件
  assert.deepEqual(masterSize(m), { now: 6, open: 3 });
  assert.deepEqual(masterSize(m.replace(/\n/g, '\r\n')), { now: 6, open: 3 }, 'CRLF counts like LF');
  assert.deepEqual(masterSize(String.fromCharCode(0xfeff) + m), { now: 6, open: 3 }, 'a BOM is not a character of §4');
  assert.deepEqual(masterSize('# MASTER\n\n一\n'), { now: null, open: null });
});

test('limits: PROCESS §7 rows give the numbers; no row gives null', () => {
  assert.deepEqual(limits('| MASTER §4 の長さ | 3,000 字（空白・改行を除く） | x | y |\n| MASTER §6 の件数 | 20 件 | x | y |\n'), { now: 3000, open: 20 });
  assert.deepEqual(limits(''), { now: null, open: null });
});

test('ledgerStats: task rows only; 経過 from the row; median of the timed rows', () => {
  const t = ['| task | gate | 結果 |', '|------|------|------|', '| T-001 | G2 | accepted |',
    '| plan-a#1 | G2 | accepted 経過10 介入0（メモ） |', '| plan-a#2 | G3 | accepted 経過 30 介入2 |', '| plan-b#1 | G2 | accepted 経過15.5 介入1 |',
    '', '| 指標 | 意味するもの | 直す場所 |', '|---|---|---|', '| 一発通過率 | 経過99 介入9 | x |', ''].join('\n');
  // task 行は T-001・plan-a#1・plan-a#2・plan-b#1 の 4。経過は 10・15.5・30 → 中央値 15.5
  assert.deepEqual(ledgerStats(t), { rows: 4, timed: 3, median: 15.5 });
  assert.deepEqual(ledgerStats(t.replace('| plan-b#1 | G2 | accepted 経過15.5 介入1 |\n', '')), { rows: 3, timed: 2, median: 20 });
  assert.deepEqual(ledgerStats('# LEDGER\n'), { rows: 0, timed: 0, median: null });
});

test('applied: an ADR heading applies a release; a later 当て込みを戻す heading takes it back', () => {
  const apply = '## ADR-101: template v4.1 を当てる（採る v4.1-1 v4.1-2／既に在る v4.1-5／採らない v4.1-3）（2026-10-01）';
  const revert = '## ADR-102: template v4.1 の当て込みを戻す（2026-10-02）';
  assert.deepEqual([...applied(`# DECISIONS\n\n${apply}\n本文\n`).keys()], ['v4.1']);
  assert.deepEqual([...applied(`${apply}\n${revert}\n`).keys()], []);
  assert.deepEqual([...applied(`${revert}\n${apply}\n`).keys()], ['v4.1']);
  assert.deepEqual([...applied('本文に template v4.1 を当てる と書いただけ\n').keys()], [], 'only headings count');
  assert.deepEqual([...applied(`${apply}\r\n## ADR-103: template v4.2 を当てる（採る v4.2-1）（2026-10-09）\r\n`).keys()].sort(cmpVersion), ['v4.1', 'v4.2']);
});

test('当て札: v4.1 has rows 1-7, v4.2 rows 1-3, v4.3 rows 1-8, v4.4 rows 1-12, v4.4.1 rows 1-5, v4.5 rows 1-4 and v4.6 rows 1-7, each naming a check per target file', () => {
  const cards = parseCards(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'));
  const ids = v => cards.filter(c => c.version === v).map(c => c.id);
  assert.deepEqual(ids('v4.1'), ['v4.1-1', 'v4.1-2', 'v4.1-3', 'v4.1-4', 'v4.1-5', 'v4.1-6', 'v4.1-7']);
  assert.deepEqual(ids('v4.2'), ['v4.2-1', 'v4.2-2', 'v4.2-3']);
  assert.deepEqual(ids('v4.3'), ['v4.3-1', 'v4.3-2', 'v4.3-3', 'v4.3-4', 'v4.3-5', 'v4.3-6', 'v4.3-7', 'v4.3-8']);
  assert.deepEqual(ids('v4.4'), ['v4.4-1', 'v4.4-2', 'v4.4-3', 'v4.4-4', 'v4.4-5', 'v4.4-6', 'v4.4-7', 'v4.4-8', 'v4.4-9', 'v4.4-10', 'v4.4-11', 'v4.4-12']);
  assert.deepEqual(ids('v4.4.1'), ['v4.4.1-1', 'v4.4.1-2', 'v4.4.1-3', 'v4.4.1-4', 'v4.4.1-5']);
  assert.deepEqual(ids('v4.5'), ['v4.5-1', 'v4.5-2', 'v4.5-3', 'v4.5-4']);
  assert.deepEqual(ids('v4.6'), ['v4.6-1', 'v4.6-2', 'v4.6-3', 'v4.6-4', 'v4.6-5', 'v4.6-6', 'v4.6-7']);
  assert.deepEqual(cards.find(c => c.id === 'v4.6-1').checks, [{ file: 'vault:PROCESS.md', text: '- 読み（AI <日付>）:' }, { file: 'vault:PROCESS.md', text: '英語モード: ON（用紙の判定:' }, { file: 'vault:PROCESS.md', text: '許可待ちは止まりに数えず' }]);
  assert.deepEqual(cards.find(c => c.id === 'v4.6-6').checks, [{ file: 'code:CLAUDE.md', text: '〔用紙の問いは用紙も。PROCESS §6.7〕' }, { file: 'code:CLAUDE.md', text: '他のトラックの行が指す用紙の Run 行を除く' }]);
  assert.deepEqual(cards.find(c => c.id === 'v4.6-7').checks, [{ file: 'vault:MASTER.md', text: '2パターン比較（要素: なし。判断の材料）' }]);
  assert.deepEqual(cards.find(c => c.id === 'v4.5-3').checks, [{ file: 'vault:DECISIONS.md', text: '設計の式（要素の表・依頼の用紙・書き戻し。PROCESS §6.7）' }]);
  assert.deepEqual(cards.find(c => c.id === 'v4.5-4').checks, [{ file: 'vault:MASTER.md', text: '| specs/*-brief.md |' }, { file: 'vault:MASTER.md', text: '要素: なし' }]);
  assert.deepEqual(cards.find(c => c.id === 'v4.4.1-4').checks, [{ file: 'vault:DECISIONS.md', text: 'ここでの「節目」はゲート' }]);
  assert.deepEqual(cards.find(c => c.id === 'v4.4-12').checks, [{ file: 'vault:PROCESS.md', text: '推奨の出し方' }, { file: 'vault:PROCESS.md', text: '推奨の外れの型' }]);
  assert.deepEqual(cards.find(c => c.id === 'v4.4-1').checks, [{ file: 'vault:PROCESS.md', text: '停止の基準' }, { file: 'vault:PROCESS.md', text: '質問の資格' }, { file: 'vault:PROCESS.md', text: '安全・品質が先' }]);
  assert(cards.find(c => c.id === 'v4.4-3').checks.some(c => c.file === 'vault:MASTER.md'), 'v4.4-3 checks vault:MASTER.md');
  assert.deepEqual(cards.find(c => c.id === 'v4.4-10').checks.map(c => c.file), ['code:CLAUDE.md', 'code:CLAUDE.md']);
  assert.deepEqual(cards.find(c => c.id === 'v4.3-6').checks, [{ file: 'vault:LEARNINGS.md', text: '同じ罠を繰り返したら' }, { file: 'vault:LEARNINGS.md', text: 'ログは残す' }]);
  assert.equal(templatePath('vault:LEARNINGS.md'), 'LEARNINGS.md');
  assert.deepEqual(cards.find(c => c.id === 'v4.1-7').checks, [{ file: 'vault:MASTER.md', text: '| specs/ |' }]);
  assert.deepEqual(cards.find(c => c.id === 'v4.1-1').checks.map(c => c.file), ['vault:PROCESS.md', 'code:CLAUDE.md']);
  assert.equal(templatePath('code:AGENTS.md'), 'scripts/pointer.template.md');
  assert.equal(templatePath('vault:PROCESS.md'), 'PROCESS.md');
  assert.equal(templatePath('code:README.md'), null);
});

test('当て札: every check string is absent from the previous release and present in its own (the tag, or the working tree before the tag)', t => {
  const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  const cards = parseCards(changelog);
  const rowsInText = normalize(changelog).split('\n').filter(l => /^\| v\d+(\.\d+)*-\d+ \|/.test(l)).length;
  assert.equal(cards.length, rowsInText, 'every 当て札 row is parsed');
  assert(cards.length >= 46, `v4.1 has 7 rows, v4.2 3, v4.3 8, v4.4 12, v4.4.1 5, v4.5 4 and v4.6 7; parsed ${cards.length}`);
  assert.equal(new Set(cards.map(c => c.id)).size, cards.length, 'IDs are unique');
  const tags = releases();
  const at = (ref, f) => (ref ? git(root, 'show', `${ref}:${f}`) : fs.readFileSync(path.join(root, f), 'utf8'));
  const count = (text, s) => normalize(text).split('\n').filter(l => l.includes(s)).length;   // grep -cF
  const bad = [], untagged = new Set();
  let pairs = 0;
  for (const c of cards) {
    assert(c.checks.length > 0, `${c.id} names no check`);
    const prev = tags.filter(x => cmpVersion(x, c.version) < 0).at(-1);
    assert(prev, `${c.id}: no release before ${c.version}`);
    const own = tags.includes(c.version) ? c.version : null;   // no tag yet -> the working tree is the release candidate
    if (!own) untagged.add(c.version);
    for (const { file, text } of c.checks) {
      const f = templatePath(file);
      assert(f, `${c.id}: ${file} maps to no template file`);
      const before = count(at(prev, f), text), after = count(at(own, f), text);
      pairs++;
      if (before !== 0 || after < 1) bad.push(`${c.id} ${file} "${text}": ${prev}=${before} ${own ?? 'working tree'}=${after}`);
    }
  }
  t.diagnostic(`${cards.length} rows, ${pairs} checks; against the working tree (no tag yet): ${[...untagged].join(', ') || 'none'}`);
  assert(pairs >= 70, `v4.1 has 10 checks, v4.2 3, v4.3 10, v4.4 19, v4.4.1 7, v4.5 7 and v4.6 14; counted ${pairs}`);
  assert.deepEqual(bad, []);
});

// ---- the CLI on throwaway vaults ----

const DRIFT = path.join(root, 'scripts', 'drift.mjs');
const run = (...args) => spawnSync(process.execPath, [DRIFT, ...args], { encoding: 'utf8' });
const hasProcess = tag => { try { git(root, 'cat-file', '-e', `${tag}:PROCESS.md`); return true; } catch { return false; } };
// A tag's PROCESS without its frontmatter (the tags are LF without BOM).
const body = tag => git(root, 'show', `${tag}:PROCESS.md`).replace(/^---\n[\s\S]*?\n---\n/, '');
const stamped = (v, text) => `---\ntitle: PROCESS\ntemplate_version: ${v}\n---\n${text}`;
const L = s => s.replace(/\n$/, '').split('\n');
const undated = s => s.replace(/\d{4}-\d{2}-\d{2}/g, 'DATE');

// A throwaway vault: a git repo whose HEAD holds exactly these bytes (autocrlf off, or CRLF would be committed as LF).
function makeVault(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drift-vault-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  git(dir, 'init', '-q');
  git(dir, 'config', 'core.autocrlf', 'false');
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), text);
  }
  git(dir, 'add', '-A');
  git(dir, '-c', 'user.name=drift-test', '-c', 'user.email=drift-test@example.invalid', 'commit', '-q', '-m', 'fixture');
  return dir;
}

// Rows of the main table (the one headed "| プロジェクト | 書いてある版"), keyed by project name.
function table(out) {
  const ls = out.split('\n');
  const start = ls.findIndex(l => l.startsWith('| プロジェクト | 書いてある版'));
  const end = ls.findIndex((l, i) => i > start && !l.startsWith('|'));
  return Object.fromEntries(ls.slice(start + 2, end).map(l => {
    const c = l.split('|').slice(1, -1).map(s => s.trim());
    return [c[0], { written: c[1], nearest: c[2], toLatest: c[3], applied: c[4], mismatch: c[5], missing: c[6], master: c[7], now: c[8], open: c[9] }];
  }));
}

// Rows of the "## task の実測" table, as the raw lines keyed by project name.
function ledgerTable(out) {
  const ls = out.split('\n');
  const start = ls.findIndex(l => l.startsWith('| プロジェクト | task 行'));
  if (start < 0) return {};
  const end = ls.findIndex((l, i) => i > start && !l.startsWith('|'));
  return Object.fromEntries(ls.slice(start + 2, end < 0 ? ls.length : end).map(l => [l.split('|')[1].trim(), l]));
}

// 当て札 IDs of tagged releases newer than `after`, read from HEAD's CHANGELOG by a plain line match.
function notYet(after) {
  const tagged = new Set(releases());
  const ids = git(root, 'show', 'HEAD:CHANGELOG.md').split('\n').map(l => /^\| (v\d+(?:\.\d+)*)-(\d+) \|/.exec(l)).filter(Boolean)
    .filter(m => tagged.has(m[1]) && cmpVersion(m[1], after) > 0)
    .sort((p, q) => cmpVersion(p[1], q[1]) || Number(p[2]) - Number(q[2])).map(m => `${m[1]}-${m[2]}`);
  return ids.join(', ') || 'なし';
}

test('drift: one row per committed project directory, measured against every release tag', t => {
  const tags = releases().filter(hasProcess);
  const latest = tags.at(-1);
  const latestTie = tags.filter(x => body(x) === body(latest)).length > 1 ? '=' : '';
  const toLatest = tag => String(lcsDistance(L(body(latest)), L(body(tag))));
  const extra = 'drift-fixture-extra-1\ndrift-fixture-extra-2\ndrift-fixture-extra-3\n';
  const adr = '## ADR-001: template v4.1 を当てる（採る v4.1-1 v4.1-2 v4.1-3 v4.1-4／既に在る v4.1-5 v4.1-6 v4.1-7／採らない なし）（2026-10-01）\n';
  const master = '---\ntemplate_version: v1.5\n---\n# MASTER\n\n一\n二\n';
  const dir = makeVault(t, {
    'projects/README.md': '# projects\n',
    'projects/p-archive.zip': 'not a project',
    'projects/p-plain/PROCESS.md': stamped('v2.3', body('v2.3')),
    'projects/p-bom-crlf/PROCESS.md': '\uFEFF' + stamped('v2.3', body('v2.3')).replace(/\n/g, '\r\n'),
    'projects/p-stamp/PROCESS.md': stamped('v2.4.1', body('v2.3')),
    'projects/p-tie/PROCESS.md': stamped('v3.0.1', body('v3.0.1')),
    'projects/p-latest/PROCESS.md': stamped(latest, body(latest) + extra),
    'projects/p-applied/PROCESS.md': stamped('v4.1', body('v4.1')),
    'projects/p-applied/DECISIONS.md': `# DECISIONS\n\n${adr}\n本文\n`,
    'projects/p-partial/PROCESS.md': stamped('v4.1', body('v4.0')),
    'projects/p-partial/DECISIONS.md': `# DECISIONS\n\n${adr}`,
    'projects/p-reverted/PROCESS.md': stamped('v4.0', body('v4.0')),
    'projects/p-reverted/DECISIONS.md': `${adr}\n## ADR-002: template v4.1 の当て込みを戻す（2026-10-02）\n`,
    'projects/p-noprocess/MASTER.md': master,
    'projects/p-noprocess/DECISIONS.md': '---\ntemplate_version: v1.5\n---\n# DECISIONS\n',
    'projects/p-noprocess/LEARNINGS.md': '---\ntemplate_version: v1.4\n---\n# LEARNINGS\n',
  });
  const r = run('--vault', dir);
  assert.equal(r.status, 0, r.stderr);
  const rows = table(r.stdout);
  assert.deepEqual(Object.keys(rows), ['p-applied', 'p-bom-crlf', 'p-latest', 'p-noprocess', 'p-partial', 'p-plain', 'p-reverted', 'p-stamp', 'p-tie']);
  const plain = { written: 'v2.3', nearest: 'v2.3（0）', toLatest: toLatest('v2.3'), applied: '—', mismatch: '', missing: '—', master: '—', now: '—', open: '—' };
  assert.deepEqual(rows['p-plain'], plain);
  assert.deepEqual(rows['p-bom-crlf'], plain, 'BOM and CRLF measure like LF');
  assert.deepEqual(rows['p-stamp'], { ...plain, written: 'v2.4.1', mismatch: '⚠' });
  assert.deepEqual(rows['p-tie'], { written: 'v3.0.1', nearest: 'v3.0.2=（0）', toLatest: toLatest('v3.0.1'), applied: '—', mismatch: '⚠', missing: '—', master: '—', now: '—', open: '—' });
  assert.deepEqual(rows['p-latest'], { written: latest, nearest: `${latest}${latestTie}（3）`, toLatest: '3', applied: '—', mismatch: '', missing: 'なし', master: '—', now: '—', open: '—' });
  assert.deepEqual(rows['p-applied'], { written: 'v4.1', nearest: 'v4.1（0）', toLatest: toLatest('v4.1'), applied: 'v4.1', mismatch: '', missing: notYet('v4.1'), master: '—', now: '—', open: '—' });
  assert.deepEqual(rows['p-partial'], { written: 'v4.1', nearest: 'v4.0（0）', toLatest: toLatest('v4.0'), applied: 'v4.1', mismatch: '', missing: notYet('v4.1'), master: '—', now: '—', open: '—' },
    'the ADR decides the current release even when most items were not taken');
  assert.deepEqual(rows['p-reverted'], { written: 'v4.0', nearest: 'v4.0（0）', toLatest: toLatest('v4.0'), applied: '—', mismatch: '', missing: notYet('v4.0'), master: '—', now: '—', open: '—' });
  assert.deepEqual(rows['p-noprocess'], { written: 'v1.5（PROCESS なし）', nearest: '—', toLatest: '—', applied: '—', mismatch: '', missing: '—', master: String(master.split('\n').length - 1), now: '—', open: '—' });
  const head = r.stdout.slice(0, r.stdout.indexOf('\n| '));
  const masterLines = git(root, 'show', `${latest}:MASTER.md`).split('\n').length - 1;
  assert(head.includes(`- template: \`${git(root, 'rev-parse', 'HEAD').slice(0, 7)}\`（最新タグ ${latest}。${latest} の MASTER は ${masterLines} 行）`), head);
  assert(head.includes(`- vault: \`${git(dir, 'rev-parse', 'HEAD').slice(0, 7)}\``), head);
  const measured = head.split('\n').find(l => l.startsWith('- 実測の最近版:'));
  assert(measured.includes('v2.3 ×3') && measured.includes('v4.0 ×2'), measured);
});

test('drift: MASTER §4 字数 and §6 件数 against the template PROCESS §7, and the _LEDGER timings', t => {
  const lim = limits(git(root, 'show', 'HEAD:PROCESS.md'));
  assert.deepEqual(lim, { now: 3000, open: 20 }, 'PROCESS §7 at HEAD carries the v4.3 rows');
  const proc = stamped('v2.3', body('v2.3'));
  const master = (now, open) => `# MASTER\n\n## 4. 現在地\n\n${'あ'.repeat(now)}\n\n## 5. 環境\n\n- 環境\n\n## 6. 未解決\n\n` +
    Array.from({ length: open }, (_, i) => `- 6-${i + 1} 問い`).join('\n') + '\n';
  const ledger = ['| task | gate | 結果 |', '|---|---|---|', '| p#1 | G2 | accepted 経過10 介入0 |', '| p#2 | G2 | accepted 経過30 介入2 |',
    '| T-003 | G2 | accepted |', '', '| 指標 | 意味 |', '|---|---|', '| 一発通過率 | x |', ''].join('\n');
  const dir = makeVault(t, {
    'projects/p-at/PROCESS.md': proc,
    'projects/p-at/MASTER.md': master(lim.now, lim.open),
    'projects/p-over/PROCESS.md': proc,
    'projects/p-over/MASTER.md': String.fromCharCode(0xfeff) + master(lim.now + 1, lim.open + 1).replace(/\n/g, '\r\n'),
    'projects/p-over/tasks/_LEDGER.md': ledger,
  });
  const r = run('--vault', dir);
  assert.equal(r.status, 0, r.stderr);
  const rows = table(r.stdout);
  assert.equal(rows['p-at'].now, '3000');
  assert.equal(rows['p-at'].open, '20');
  assert.equal(rows['p-over'].now, '3001 ⚠');
  assert.equal(rows['p-over'].open, '21 ⚠');
  // task 行 3（p#1・p#2・T-003）、経過のある行 2、中央値 (10+30)/2 = 20。p-at は _LEDGER が無いので出ない
  assert.deepEqual(ledgerTable(r.stdout), { 'p-over': '| p-over | 3 | 2 | 20 |' });
  assert(r.stdout.includes('§4 3000 字・§6 20 件'), 'the head names the limits it used');
});

test('drift reads HEAD only: uncommitted edits and untracked projects change no byte; the output is LF without BOM', t => {
  const dir = makeVault(t, { 'projects/p-plain/PROCESS.md': stamped('v2.3', body('v2.3')) });
  const first = run('--vault', dir);
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /^\| p-plain \| v2\.3 \| v2\.3（0） \|/m, 'the table is there to compare');
  fs.appendFileSync(path.join(dir, 'projects', 'p-plain', 'PROCESS.md'), 'an uncommitted line\n');
  fs.mkdirSync(path.join(dir, 'projects', 'p-untracked'));
  fs.writeFileSync(path.join(dir, 'projects', 'p-untracked', 'PROCESS.md'), stamped('v2.3', body('v2.3')));
  const second = run('--vault', dir);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(undated(second.stdout), undated(first.stdout));
  assert(!first.stdout.includes('\r') && !first.stdout.startsWith('\uFEFF'));
  assert(!first.stdout.includes('p-untracked'));
});

test('--out writes the same text to the named file and nothing into the vault', t => {
  const dir = makeVault(t, { 'projects/p-plain/PROCESS.md': stamped('v2.3', body('v2.3')) });
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'drift-out-'));
  t.after(() => fs.rmSync(outDir, { recursive: true, force: true }));
  const out = path.join(outDir, 'TEMPLATE_DRIFT.md');
  const toFile = run('--vault', dir, '--out', out);
  assert.equal(toFile.status, 0, toFile.stderr);
  assert.match(toFile.stdout, /^drift: 1 プロジェクト/);
  assert.equal(undated(fs.readFileSync(out, 'utf8')), undated(run('--vault', dir).stdout));
  assert.equal(git(dir, 'status', '--porcelain'), '');
});

test('drift refuses to print an empty table: no --vault, not a repository, no projects', t => {
  const usage = run();
  assert.equal(usage.status, 2);
  assert.match(usage.stderr, /使い方/);
  const missing = run('--vault', path.join(os.tmpdir(), 'drift-no-such-dir-4d7c'));
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /git repo ではない/);
  const none = run('--vault', makeVault(t, { 'README.md': '# vault\n' }));
  assert.equal(none.status, 1);
  assert.match(none.stderr, /プロジェクトが無い/);
  for (const r of [usage, missing, none]) {
    assert.equal(r.stdout, '');
    assert.doesNotMatch(r.stderr, /\n\s+at /, 'no stack trace');
  }
});

// ---- the procedure and its contract with drift ----

test('APPLY_RELEASE: an active procedure whose ADR headings are the ones drift reads', () => {
  const doc = normalize(fs.readFileSync(path.join(root, 'docs', 'APPLY_RELEASE.md'), 'utf8'));
  assert.match(doc, /^---\n[\s\S]*?\nstatus: active\n[\s\S]*?\n---\n/);
  for (const w of ['1 セッション 1 版', 'frontmatter は theirs を採らない', '帰属しない行が 1 行でもあれば', 'diff --minimal',
    'git merge-file', 'git -C <vault> commit', '<src>', 'scripts/drift.mjs', '既に在る', '採らない', '## 戻し方',
    'keepfm() {', 'pick() {', '隣接の衝突'])
    assert(doc.includes(w), w);
  const fill = line => line.replaceAll('<番号>', '101').replaceAll('<版>', 'v4.1').replaceAll('<ID…>', 'v4.1-1 v4.1-2').replaceAll('<日付>', '2026-10-01');
  const heading = mark => {   // the format lines sit in code blocks inside list items, so they may be indented
    const line = doc.split('\n').map(l => l.trim()).find(l => l.startsWith('ADR-<番号>:') && l.includes(mark));
    assert(line, `APPLY_RELEASE has an ADR heading line containing ${mark}`);
    return `## ${fill(line)}`;
  };
  const apply = heading('（採る'), revert = heading('戻す');
  assert.deepEqual([...applied(`${apply}\n`).keys()], ['v4.1'], apply);
  assert.deepEqual([...applied(`${apply}\n${revert}\n`).keys()], [], revert);
});

test('CHANGELOG head points at APPLY_RELEASE and says when drift runs; scripts/README lists drift', () => {
  const c = normalize(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'));
  const head = c.slice(0, c.indexOf('\n## '));
  for (const w of ['docs/APPLY_RELEASE.md', 'node scripts/drift.mjs --vault ../vault --out ../vault/AI/Context/TEMPLATE_DRIFT.md',
    'git -C ../vault commit'])
    assert(head.includes(w), w);
  const r = fs.readFileSync(path.join(root, 'scripts', 'README.md'), 'utf8');
  for (const w of ['## drift.mjs', '`drift.test.mjs`']) assert(r.includes(w), w);
});

test('CHANGELOG ## v4.6: the parts, the per-PC work and the 当て札 for projects that took the v4.5 group (v4.6)', () => {
  const c = normalize(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'));
  const i = c.indexOf('\n## v4.6 — '), j = c.indexOf('\n## v4.5 — ');
  assert(i >= 0 && j > i, 'CHANGELOG: ## v4.6 comes before ## v4.5');
  const s = c.slice(i, j);
  for (const w of ['- **PC ごとの作業**:', 'scripts/README「英語モード（マシンごとに1回・任意）」', 'plugin/superpowers.js', '### 既存プロジェクトへの当て札',
    '確かめる行は v4.5 のそのファイルに 0 件、この版に 1 件以上ある。', '**v4.5 の組（v4.5-1〜4）を採ったプロジェクトだけが採る**', '### 既知の課題（次の版で直す）', '当て札なしの版', 'PROCESS §6.7'])
    assert(s.includes(w), w);
  assert(!drift.noCardReleases(c).has('v4.6'), 'v4.6 has 当て札, so it is not 当て札なし');
});

test('CHANGELOG ## v4.6 after R1: typed answers and the form hint, readings by block in (1) and (4), the two APPLY_RELEASE rules, §11.5 in v4.6-1, STD-C as a known issue (v4.6 R1)', () => {
  const c = normalize(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'));
  const s = c.slice(c.indexOf('\n## v4.6 — '), c.indexOf('\n## v4.5 — '));
  for (const w of ['選択肢の問いへの自由記述の答え', '「用紙（PROCESS §6.7）を作りますか」', '直しでない行（問いの下の答えを含む）', 'まとまりごと', '(4) の commit の前',
    '今の版が前の版と同じ版の組なら当てる', '飛ばした当て札なしの版を 1 行', 'PROCESS §11.5', 'DECISIONS STD-C の配色の統一は、MASTER §2 に足した文書が勝つことを言っていない'])
    assert(s.includes(w), w);
  const row = s.split('\n').find(l => l.startsWith('| v4.6-1 |'));
  assert(row.includes('§11.5'), 'v4.6-1 names §11.5 in its target');
});

test('CHANGELOG ## v4.7: rows 1-5 for projects that took the v4.6 group, the per-PC backbone copy, and the known issues the owner deferred (v4.7)', () => {
  const c = normalize(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'));
  const i = c.indexOf('\n## v4.7 — '), j = c.indexOf('\n## v4.6 — ');
  assert(i >= 0 && j > i, 'CHANGELOG: ## v4.7 comes before ## v4.6');
  const s = c.slice(i, j);
  for (const w of ['- **PC ごとの作業**:', 'scripts/README「背骨の写し」', '`node scripts/check-backbone.mjs --install <写し>`', '`minimumVersion`', '毎月 1 日 9:00',
    '### 既存プロジェクトへの当て札', '確かめる行は v4.6 のそのファイルに 0 件、この版に 1 件以上ある。', '**v4.6 の組（v4.6-1〜7）を採ったプロジェクトだけが採る**',
    '`scripts/harness-files.txt` に載せない', '### 既知の課題（次の版で直す）', '15 秒', '`/Applications/Codex.app`', 'AI/Decisions/2026-11-05_plugin-updates.md'])
    assert(s.includes(w), w);
  const cards = parseCards(c).filter(x => x.version === 'v4.7');
  assert.deepEqual(cards.map(x => x.id), ['v4.7-1', 'v4.7-2', 'v4.7-3', 'v4.7-4', 'v4.7-5']);
  assert.deepEqual(cards.find(x => x.id === 'v4.7-4').checks, [{ file: 'code:CLAUDE.md', text: '<!-- backbone:start' }, { file: 'code:CLAUDE.md', text: 'check-backbone.mjs' }]);
  assert.deepEqual(cards.find(x => x.id === 'v4.7-5').checks, [{ file: 'vault:DECISIONS.md', text: 'superpowers はアダプタの向こうに置く' }, { file: 'vault:DECISIONS.md', text: 'pre-v4.7' }]);
  assert(!drift.noCardReleases(c).has('v4.7'), 'v4.7 has 当て札, so it is not 当て札なし');
});

// ---- 当て札なしの版 (docs/APPLY_RELEASE.md, below 1 セッション 1 版; v4.6) ----

test('noCardReleases: a release is 当て札なし only when its "### 既存プロジェクトへの当て札" holds the fixed line and nothing else (v4.6)', () => {
  assert.equal(drift.NO_CARD, '当て札なし（プロジェクトに届くファイルが 1 つ前の版と同じ。1 つ前の版と同じ版として扱う）');
  const sec = (head, under) => `${head}\n\n本文\n\n### 既存プロジェクトへの当て札\n\n${under}\n\n### 既知の課題\n\n- x\n`;
  const c = ['# CHANGELOG\n',
    sec('## v9.1 — 2099-01-01', drift.NO_CARD),
    sec('## v9.2 — 2099-01-01', `${drift.NO_CARD}\n\n| ID | 内容 | 当てる先 | 確かめる行 |\n|---|---|---|---|\n| v9.2-1 | x | y | z |`),
    sec('## v9.3 — 2099-01-01', drift.NO_CARD.replace('同じ版として', '同じ組として')),
    sec('## v9.4 — 2099-01-01', `  ${drift.NO_CARD}`),
    sec('## 未リリース — 2099-01-01', drift.NO_CARD),
    `## v9.5 — 2099-01-01\n\n${drift.NO_CARD}\n`,
    sec('## v9.6', drift.NO_CARD)].join('\n');
  // v9.1・v9.6: the line alone. v9.2: a table too. v9.3: other words. v9.4: indented. 未リリース: no release. v9.5: not under the heading.
  assert.deepEqual([...drift.noCardReleases(c)].sort(cmpVersion), ['v9.1', 'v9.6']);
  assert.deepEqual([...drift.noCardReleases(c.replace(/\n/g, '\r\n'))].sort(cmpVersion), ['v9.1', 'v9.6'], 'CRLF reads like LF');
});

test('representative: a 当て札なし release is the release tag before it, a run of them keeps the oldest, anything else stands for itself (v4.6)', () => {
  const tags = ['v9.0', 'v9.1', 'v9.1.1', 'v9.2', 'v9.3'];
  const none = new Set(['v8.0', 'v9.1', 'v9.1.1', 'v9.3', 'v9.4']);   // v9.4: no tag yet. v8.0: no tag before it
  assert.deepEqual(['v9.0', 'v9.1', 'v9.1.1', 'v9.2', 'v9.3', 'v9.4', 'v8.0', 'v2.4.1+5f272fe', '—'].map(v => drift.representative(v, tags, none)),
    ['v9.0', 'v9.0', 'v9.0', 'v9.2', 'v9.2', 'v9.2', 'v8.0', 'v2.4.1+5f272fe', '—']);
});

// A throwaway template: scripts/drift.mjs copied in, one commit and tag per release (each writes its files over the
// last), then CHANGELOG committed at HEAD. drift reads the template it sits in, so these are the tags it measures.
function makeTemplate(t, releases, changelog) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drift-template-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const g = (...args) => git(dir, '-c', 'user.name=drift-test', '-c', 'user.email=drift-test@example.invalid',
    '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', '-c', 'core.hooksPath=', ...args);
  const put = (f, text) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); };
  g('init', '-q');
  g('config', 'core.autocrlf', 'false');
  put('scripts/drift.mjs', fs.readFileSync(DRIFT, 'utf8'));
  put('scripts/pending-work.mjs', fs.readFileSync(path.join(root, 'scripts', 'pending-work.mjs'), 'utf8'));   // v4.9: drift は masterSize・limits をここから読む
  for (const [tag, files] of releases) {
    for (const [f, text] of Object.entries(files)) put(f, text);
    g('add', '-A');
    g('commit', '-q', '-m', tag);
    g('tag', tag);
  }
  put('CHANGELOG.md', changelog);
  g('add', '-A');
  g('commit', '-q', '-m', 'CHANGELOG');
  return dir;
}

// A CHANGELOG section with 当て札 rows [id, file, text], with the 当て札なし line ('none'), or with no 当て札 at all (null).
const entry = (v, cards) => [`## ${v} — 2099-01-01`, '', '本文', '', ...(cards == null ? [] : ['### 既存プロジェクトへの当て札', '',
  ...(cards === 'none' ? [drift.NO_CARD] : ['| ID | 内容 | 当てる先 | 確かめる行 |', '|---|---|---|---|',
    ...cards.map(([id, file, text]) => `| ${id} | x | \`${file}\` | \`${file}\` \`${text}\` |`)]), '']), ''].join('\n');

test('drift groups a 当て札なし release with the release before it: no "=" inside a group, "=" across groups, the written and applied releases read by group (v4.6)', t => {
  const proc = text => stamped('v4.0', text);
  const abc = 'p-a\np-b\np-c\n', abcd = 'p-a\np-b\np-c\np-d\n';
  const tpl = makeTemplate(t, [
    ['v9.0', { 'PROCESS.md': proc(abc), 'MASTER.md': '# MASTER\n\nm0\n', 'ARCHITECTURE.md': 'a0\n' }],
    ['v9.1', { 'ARCHITECTURE.md': 'a1\n' }],              // 当て札なし: only a new-project-only file changes
    ['v9.2', { 'PROCESS.md': proc(abcd) }],
    ['v9.3', { 'MASTER.md': '# MASTER\n\nm3\n' }],        // 当て札あり, PROCESS as in v9.2
  ], ['# CHANGELOG', '', entry('v9.3', [['v9.3-1', 'vault:MASTER.md', 'm3']]), entry('v9.2', [['v9.2-1', 'vault:PROCESS.md', 'p-d']]),
    entry('v9.1', 'none'), entry('v9.0', null)].join('\n'));
  const vault = makeVault(t, {
    'projects/p-group/PROCESS.md': stamped('v9.1', abc),     // v9.0 = v9.1: one group
    'projects/p-cross/PROCESS.md': stamped('v9.3', abcd),    // v9.2 = v9.3: two groups
    'projects/p-outside/PROCESS.md': stamped('v9.2', abc),   // written outside the measured group
    'projects/p-applied/PROCESS.md': stamped('v9.0', abcd),
    'projects/p-applied/DECISIONS.md': '# DECISIONS\n\n## ADR-001: template v9.1 を当てる（採る なし／既に在る なし／採らない なし）（2099-01-02）\n',
  });
  const r = spawnSync(process.execPath, [path.join(tpl, 'scripts', 'drift.mjs'), '--vault', vault], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const rows = table(r.stdout);
  const plain = { applied: '—', master: '—', now: '—', open: '—' };
  assert.deepEqual(rows['p-group'], { ...plain, written: 'v9.1', nearest: 'v9.0（0。同じ組: v9.1）', toLatest: '1', mismatch: '', missing: 'v9.2-1, v9.3-1' });
  assert.deepEqual(rows['p-cross'], { ...plain, written: 'v9.3', nearest: 'v9.3=（0）', toLatest: '0', mismatch: '', missing: 'なし' });
  assert.deepEqual(rows['p-outside'], { ...plain, written: 'v9.2', nearest: 'v9.0（0。同じ組: v9.1）', toLatest: '1', mismatch: '⚠', missing: 'v9.2-1, v9.3-1' });
  assert.deepEqual(rows['p-applied'], { ...plain, written: 'v9.0', nearest: 'v9.3=（0）', toLatest: '0', applied: 'v9.1', mismatch: '', missing: 'v9.2-1, v9.3-1' });
  assert(r.stdout.includes('- 実測の最近版: v9.0 ×2、v9.3 ×2'), 'the tally counts the representative');
});

// The files a 当て札 can apply, as template paths: the line "**当て札で当てうるファイル**" of docs/APPLY_RELEASE.md.
function appliable() {
  const doc = normalize(fs.readFileSync(path.join(root, 'docs', 'APPLY_RELEASE.md'), 'utf8'));
  const i = doc.indexOf('**当て札で当てうるファイル**');
  assert(i >= 0, 'APPLY_RELEASE names the files a 当て札 can apply');
  const from = doc.indexOf(': ', i), to = doc.indexOf('。', from);
  return [...doc.slice(from, to).matchAll(/`([^`]+)`/g)].map(m => m[1]);
}

// A file's text for the 差 0 check: LF without BOM, without the frontmatter's template_version line. No file stays null.
function comparable(s) {
  if (s == null) return null;
  const x = normalize(s), m = /^---\n[\s\S]*?\n---(?:\n|$)/.exec(x);
  return m ? m[0].split('\n').filter(l => !/^template_version:/.test(l)).join('\n') + x.slice(m[0].length) : x;
}

// Reads f at a tag of dir, or from its working tree when ref is null (a release with no tag yet); null when it is not there.
const reader = dir => (ref, f) => {
  if (ref == null) { const p = path.join(dir, f); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; }
  const r = spawnSync('git', ['show', `${ref}:${f}`], { cwd: dir, encoding: 'utf8', maxBuffer: 1 << 28 });
  return r.status === 0 ? r.stdout : null;
};
const tagsOf = dir => git(dir, 'tag', '-l').split('\n').map(s => s.trim()).filter(x => /^v\d+(\.\d+)*$/.test(x)).sort(cmpVersion);

// Every 当て札なし release of the CHANGELOG against the release tag before it, over the appliable files and the paths
// either release lists in scripts/harness-files.txt. Returns the releases looked at and "<release> <path>" per change.
function noCardDiffs(changelog, tags, at) {
  const listed = ref => normalize(at(ref, 'scripts/harness-files.txt') ?? '').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  const out = { releases: [], diffs: [] };
  for (const v of [...drift.noCardReleases(changelog)].sort(cmpVersion)) {
    const prev = tags.filter(x => cmpVersion(x, v) < 0).at(-1);
    assert(prev, `${v}: no release tag before it`);
    const own = tags.includes(v) ? v : null;
    out.releases.push(v);
    for (const f of new Set([...appliable(), ...listed(prev), ...listed(own)]))
      if (comparable(at(prev, f)) !== comparable(at(own, f))) out.diffs.push(`${v} ${f}`);
  }
  return out;
}
const sameAsBefore = r => assert.deepEqual(r.diffs, [], `written 当て札なし, but a file a 当て札 can apply changed: ${r.diffs.join(', ')}`);

test('当て札なし 差 0: the check is red on a fictional template that wrote 当て札なし over a changed PROCESS, harness file or GLOSSARY (v4.6)', t => {
  const fm = v => `---\ntitle: MASTER\ntemplate_version: ${v}\n---\n`;
  const tpl = makeTemplate(t, [
    ['v9.0', { 'PROCESS.md': 'p0\n', 'MASTER.md': `${fm('v9.0')}m0\n`, 'ARCHITECTURE.md': 'a0\n', 'scripts/harness-files.txt': '# list\n\n.codex/hooks.json\n', '.codex/hooks.json': 'h0\n' }],
    ['v9.1', { 'MASTER.md': `${fm('v9.1')}m0\n`, 'ARCHITECTURE.md': 'a1\n' }],   // the stamp and a new-project-only file: 差 0
    ['v9.2', { 'PROCESS.md': 'p2\n' }],
    ['v9.3', { '.codex/hooks.json': 'h3\n' }],
  ], ['# CHANGELOG', '', ...['v9.4', 'v9.3', 'v9.2', 'v9.1'].map(v => entry(v, 'none')), entry('v9.0', [['v9.0-1', 'vault:PROCESS.md', 'p0']])].join('\n'));
  fs.writeFileSync(path.join(tpl, 'GLOSSARY.md'), 'g4\n');   // v9.4 has no tag yet: its working tree adds GLOSSARY
  const r = noCardDiffs(fs.readFileSync(path.join(tpl, 'CHANGELOG.md'), 'utf8'), tagsOf(tpl), reader(tpl));
  assert.deepEqual(r, { releases: ['v9.1', 'v9.2', 'v9.3', 'v9.4'], diffs: ['v9.2 PROCESS.md', 'v9.3 .codex/hooks.json', 'v9.4 GLOSSARY.md'] });
  assert.throws(() => sameAsBefore(r), /v9\.2 PROCESS\.md, v9\.3 \.codex\/hooks\.json, v9\.4 GLOSSARY\.md/);
});

test('当て札なし 差 0: every release this CHANGELOG writes 当て札なし leaves the appliable files as the release before it left them (v4.6)', t => {
  const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  const files = appliable();
  for (const f of files) assert(fs.existsSync(path.join(root, f)), `${f} is a template file`);
  for (const f of new Set(parseCards(changelog).flatMap(c => c.checks.map(x => templatePath(x.file)))))
    assert(files.includes(f), `${f} is a 当て札 target, so it is appliable`);
  assert(files.includes('scripts/harness-files.txt'), 'APPLY_RELEASE §2.4');
  const r = noCardDiffs(changelog, releases(), reader(root));
  t.diagnostic(`no-card releases: ${r.releases.length} (${r.releases.join(', ') || 'none'}); each against ${files.length} appliable files and the harness-files.txt paths`);
  sameAsBefore(r);
});
