// v4.9: pending-work — セッションの始めにたまった仕事を出す（spec docs/superpowers/specs/2026-11-08-session-start-pending-design.md §2.1〜§2.3）。
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { masterSize, limits, lastFold, gateGoes, frontStatus, readOversize, findVault, pending, render, main,
  originUrl, pointsTo, vaultCandidates, toSlash, VAULT_CANDIDATES, VAULT_REPO,
  R3_EXCLUDED, processValue, roleLines, f3Rulings, sameTypes, keptRoles, reviewCandidates, promotionPending, lastWeekly,
  templatePending, unreadableRoleLines } from '../pending-work.mjs';
import * as drift from '../drift.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SCRIPT = path.join(root, 'scripts', 'pending-work.mjs');
const TODAY = '2026-11-08';
const P = 'proj-x';

function tmp(t) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pending-work-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  return d;
}
function put(f, text) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); }
const PROCESS7 = '## 7. 暫定閾値\n\n| 項目 | 暫定値 | 適用先 | 根拠 |\n|---|---|---|---|\n| MASTER §4 の長さ | 3,000 字（空白・改行を除く） | x | y |\n| MASTER §6 の件数 | 20 件 | x | y |\n';
const master = (nowChars, openItems) =>
  `# MASTER\n\n## 4. 現在地\n\n${'あ'.repeat(nowChars)}\n\n## 6. 未解決事項\n\n${Array.from({ length: openItems }, (_, i) => `- 6-${i + 1} 問い`).join('\n')}\n`;
const doc = status => `---\ntitle: x\nstatus: ${status}\n---\n\n# x\n`;

// <base>/vault/projects/proj-x と <base>/code（cwd）を作る。null を渡したファイルは作らない
function world(t, { masterText = master(10, 2), processText = PROCESS7, decisions = '', docs = {}, archive, oversize } = {}) {
  const base = tmp(t);
  const vault = path.join(base, 'vault'), code = path.join(base, 'code');
  const dir = path.join(vault, 'projects', P);
  fs.mkdirSync(dir, { recursive: true });
  if (masterText !== null) put(path.join(dir, 'MASTER.md'), masterText);
  if (processText !== null) put(path.join(dir, 'PROCESS.md'), processText);
  put(path.join(dir, 'DECISIONS.md'), decisions);
  for (const [f, text] of Object.entries(docs)) put(path.join(dir, f), text);
  if (archive !== undefined) put(path.join(dir, 'MASTER_archive.md'), archive);
  fs.mkdirSync(code, { recursive: true });
  if (oversize !== undefined) put(path.join(code, '.verify', 'oversize.txt'), oversize);
  return { base, vault, code, dir };
}
const run = (w, today = TODAY) => pending({ vaultRoot: w.vault, project: P, cwd: w.code, today });

test('drift reads MASTER and PROCESS §7 through pending-work (one way of counting)', () => {
  assert.equal(drift.masterSize, masterSize);
  assert.equal(drift.limits, limits);
});

test('MASTER §4 over the limit is one line that ends with 整理する; at the limit there is none', t => {
  assert.deepEqual(run(world(t, { masterText: master(3000, 2) })).items, []);
  const r = run(world(t, { masterText: master(5351, 2) }));
  assert.deepEqual(r.items, ['MASTER §4 が 5,351 字（上限 3,000。PROCESS §7）— このセッションの最初に整理する']);
  assert.deepEqual(r.notes, []);
});

test('MASTER §6 over the limit: no fold heading → 整理する; the last fold with N ≥ count → done; N < count → 整理する again', t => {
  const m = master(10, 25);
  assert.deepEqual(run(world(t, { masterText: m })).items, ['MASTER §6 が 25 件（上限 20。PROCESS §7）— このセッションの最初に整理する']);
  const archive = '# archive\n\n## 整理 2026-11-01（§6 の残り 30 件）\n\n- 6-1 x\n\n## 整理 2026-11-05（§6 の残り 25 件）\n';
  assert.deepEqual(run(world(t, { masterText: m, archive })).items,
    ['MASTER §6 が 25 件（上限 20。PROCESS §7）。2026-11-05 の整理の後は増えていない — 残りは答えの要る問い（オーナー）']);
  assert.match(run(world(t, { masterText: m, archive: '## 整理 2026-11-05（§6 の残り 24 件）\n' })).items[0], /— このセッションの最初に整理する$/);
  assert.deepEqual(run(world(t, { masterText: master(10, 20) })).items, []);
  assert.deepEqual(lastFold('x\n## 整理 2026-11-01（§6 の残り 3 件）\n## 整理 2026-11-02（§6 の残り 2 件）\n'), { date: '2026-11-02', rest: 2 });
  assert.equal(lastFold('## 整理 2026-11-01\n'), null);
});

test('a PROCESS §7 without the rows, or no PROCESS, counts nothing and says so; a MASTER without §4・§6 says nothing', t => {
  const r = run(world(t, { masterText: master(5000, 30), processText: '# PROCESS\n' }));
  assert.deepEqual(r.items, []);
  assert.deepEqual(r.notes, ['PROCESS §7 に「MASTER §4 の長さ」の行が無いので数えない', 'PROCESS §7 に「MASTER §6 の件数」の行が無いので数えない']);
  assert.equal(run(world(t, { masterText: master(5000, 30), processText: null })).notes.length, 2);
  assert.deepEqual(run(world(t, { masterText: '# x MASTER\n\n## 現在地\n\nあ\n\n## 未解決事項\n\nなし\n', processText: null })), { items: [], notes: [] });
  assert.match(run(world(t, { masterText: null })).notes[0], /^MASTER\.md が無い（/);
});

test('CRLF and a BOM in the vault files read like LF', t => {
  const crlf = s => '\uFEFF' + s.replace(/\n/g, '\r\n');
  const r = run(world(t, {
    masterText: crlf(master(5351, 25)), processText: crlf(PROCESS7),
    decisions: crlf('## G-001: G0 文書ゲート — Go（2026-09-29）\n'), docs: { 'PROJECT.md': crlf(doc('template')) },
    archive: crlf('## 整理 2026-11-05（§6 の残り 25 件）\n'),
  }));
  assert.deepEqual(r.items, [
    'MASTER §4 が 5,351 字（上限 3,000。PROCESS §7）— このセッションの最初に整理する',
    'MASTER §6 が 25 件（上限 20。PROCESS §7）。2026-11-05 の整理の後は増えていない — 残りは答えの要る問い（オーナー）',
    'G0 の Go（G-001、2026-09-29）の後も PROJECT.md が status: template（40 日）',
  ]);
});

test('gateGoes reads the real heading shapes and skips the template example, Hold, Recycle and names that are not G0〜G4', () => {
  const d = [
    '## G-000: ベースライン宣言（遡及なし）— 2026-08-17',
    '## G-001: G0 文書ゲート — Go（2026-09-01）',
    '## G-002: G1 モデル凍結（ファイル台帳の範囲）— Go（2026-09-11）',
    '## G-003: G2 コア凍結 — **Go（T-010 の対象モジュールに限る）**（2026-09-21）',
    '## G-004: G2 コア凍結 通過 — 2026-08-22',
    '## G-005: G1 モデル凍結 — Hold（期限 2026-09-30）（2026-09-12）',
    '## G-006: G1 モデル凍結 — Recycle(L2)（2026-09-09）',
    '## G-007: G1 モデル凍結 — **Hold**（2026-09-07。解除条件は下の 1 行）',
    '## G-008: TH BOM 完遂 G1〜G5 — Go（2026-09-22）',
    '## G-009: G0 文書ゲート — [判定]（YYYY-MM-DD）',
    '## G-010: G3 統合—Go（2026-10-01）',
  ].join('\n');
  assert.deepEqual(gateGoes('## G-005: G1 モデル凍結 — Hold（通過条件は下の 1 行）（2026-09-12）\n## G-006: G1 モデル凍結 — 未通過（2026-09-13）\n## G-007: G2 コア凍結 通過 — 2026-08-22'), [{ id: 'G-007', gate: 2, date: '2026-08-22' }]);
  assert.deepEqual(gateGoes(d), [
    { id: 'G-001', gate: 0, date: '2026-09-01' },
    { id: 'G-002', gate: 1, date: '2026-09-11' },
    { id: 'G-003', gate: 2, date: '2026-09-21' },
    { id: 'G-004', gate: 2, date: '2026-08-22' },
    { id: 'G-010', gate: 3, date: '2026-10-01' },
  ]);
});

test('documents still status: template after a Go: G0 and up checks the core four and GLOSSARY, G1 and up adds CLAUDE.md', t => {
  const g0 = '## G-001: G0 文書ゲート — Go（2026-09-29）\n';
  assert.deepEqual(run(world(t, { decisions: g0, docs: { 'PROJECT.md': doc('template'), 'GLOSSARY.md': doc('draft'), 'CLAUDE.md': doc('template') } })).items,
    ['G0 の Go（G-001、2026-09-29）の後も PROJECT.md が status: template（40 日）']);
  const g1 = g0 + '## G-002: G1 モデル凍結 — Go（2026-10-05）\n';
  assert.deepEqual(run(world(t, { decisions: g1, docs: { 'CLAUDE.md': doc('template') } })).items,
    ['G1 の Go（G-002、2026-10-05）の後も CLAUDE.md が status: template（34 日）']);
  assert.deepEqual(run(world(t, { decisions: '## G-001: G2 コア凍結 — Go（2026-08-18）\n', docs: { 'CLAUDE.md': doc('template') } })).items,
    ['G2 の Go（G-001、2026-08-18）の後も CLAUDE.md が status: template（82 日）']);
  assert.deepEqual(run(world(t, { decisions: '## G-001: G0 文書ゲート — Hold（期限 2026-12-01）（2026-11-01）\n', docs: { 'PROJECT.md': doc('template') } })).items, []);
  assert.deepEqual(run(world(t, { decisions: '', docs: { 'PROJECT.md': doc('template') } })).items, []);
});

test('frontStatus reads status from the frontmatter only', () => {
  assert.equal(frontStatus(doc('template')), 'template');
  assert.equal(frontStatus('\uFEFF' + doc('draft').replace(/\n/g, '\r\n')), 'draft');
  assert.equal(frontStatus('# x\n\nstatus: template\n'), null);
  assert.equal(frontStatus('---\ntitle: x\n---\n\nstatus: template\n'), null);
  assert.equal(frontStatus('---\nstatus: template\n'), null, '閉じていない frontmatter は読まない');
});

test('the verify candidates file gives one line; a header-only file none; a broken header a note', t => {
  const ov = '# verify 2026-11-08 10:12 上限 3000\nover\t3881\tsrc/a.py\nover\t7759\ttools/b.ps1\ngone\t-\tsrc/old.py\n';
  assert.deepEqual(run(world(t, { oversize: ov })).items,
    ['verify の上限 3,000 行を超えたままのファイル 2 件・基準の一覧から消せる 1 件（最後の verify 2026-11-08 10:12。.verify/oversize.txt）']);
  assert.deepEqual(run(world(t, { oversize: '# verify 2026-11-08 10:12 上限 3000\ngone\t-\tsrc/old.py\n' })).items,
    ['verify の基準の一覧から消せる 1 件（最後の verify 2026-11-08 10:12。.verify/oversize.txt）']);
  assert.deepEqual(run(world(t, { oversize: '# verify 2026-11-08 10:12 上限 3000\n' })), { items: [], notes: [] });
  assert.deepEqual(run(world(t, { oversize: 'over\t1\tx\n' })).notes, ['.verify/oversize.txt の 1 行目が読めない']);
  assert.deepEqual(readOversize('# verify 2026-11-08 10:12 上限 5\r\ngone\t-\t日本語 の.txt\r\n'),
    { stamp: '2026-11-08 10:12', limit: 5, over: [], gone: ['日本語 の.txt'] });
});

const ORIGIN = 'https://github.com/tklouis0110/vault.git';
// <dir>/.git/config を置く（url が null なら origin を書かない）。git は打たない
function gitConfig(dir, url) {
  put(path.join(dir, '.git', 'config'), url === null ? '[core]\n\tbare = false\n'
    : `[core]\n\tbare = false\n[remote "origin"]\n\turl = ${url}\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n`);
}
const realp = p => fs.realpathSync.native(p);

test('findVault: --vault wins without the origin check; otherwise exactly one checked vault that has projects/<name>/', t => {
  const w = world(t);                                     // 隣の vault に .git が無い → vault と認めない
  assert.deepEqual(findVault({ cwd: w.code, project: P, candidates: [] }), { vault: null, found: [], rejected: [realp(w.vault)] });
  gitConfig(w.vault, ORIGIN);
  assert.equal(findVault({ cwd: w.code, project: P, candidates: [] }).vault, realp(w.vault));
  assert.equal(findVault({ cwd: w.code, project: 'nope', candidates: [] }).vault, null);
  const other = tmp(t);
  gitConfig(other, 'git@github.com:tklouis0110/vault.git');
  put(path.join(other, 'projects', P, 'MASTER.md'), '# m\n');
  const two = findVault({ cwd: w.code, project: P, candidates: [other] });
  assert.equal(two.vault, null);
  assert.deepEqual(two.found, [realp(w.vault), realp(other)]);
  put(path.join(other, 'projects', 'only-there', 'MASTER.md'), '# m\n');
  assert.equal(findVault({ cwd: w.code, project: 'only-there', candidates: [other] }).vault, realp(other));
  const plain = tmp(t);                                   // .git の無いフォルダでも --vault なら使う（人が指定した）
  put(path.join(plain, 'projects', P, 'MASTER.md'), '# m\n');
  assert.equal(findVault({ cwd: w.code, project: P, vault: plain, candidates: [] }).vault, path.resolve(plain));
  assert.equal(findVault({ cwd: w.code, project: 'nope', vault: plain, candidates: [] }).vault, null);
});

test('render: 未処理 lines, then notes, then a count line that does not look like an exit code', () => {
  assert.deepEqual(render({ items: ['a'], notes: ['b'] }), ['-- 未処理: a', '-- pending-work: b', 'pending-work: 未処理 1 件']);
});

test('main: no --project, an unknown argument and a missing vault each give one note and 0 件', t => {
  assert.deepEqual(main([], { cwd: tmp(t), candidates: [] }),
    ['-- pending-work: --project が無い（使い方: node pending-work.mjs --project <name> [--vault <dir>] [--cwd <dir>] ／ 使い方: node pending-work.mjs --template [--vault <dir>] [--cwd <dir>]）', 'pending-work: 未処理 0 件']);
  assert.match(main(['--project', P, '--nope'], { cwd: tmp(t), candidates: [] })[0], /^-- pending-work: 引数が読めない（/);
  assert.deepEqual(main(['--project', 'nope'], { cwd: tmp(t), candidates: [] }), ['-- pending-work: vault が見つからない（projects/nope/）', 'pending-work: 未処理 0 件']);
  const w = world(t, { masterText: master(5351, 2) });
  assert.equal(main(['--project', P, '--vault', w.vault, '--cwd', w.code], { today: TODAY, candidates: [] }).at(-1), 'pending-work: 未処理 1 件');
});

test('the script exits 0 and prints the lines, without arguments and with an unreadable MASTER too', t => {
  const w = world(t, { masterText: master(5351, 25) });
  const r = spawnSync(process.execPath, [SCRIPT, '--project', P, '--vault', w.vault, '--cwd', w.code], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const out = r.stdout.trim().split(/\r?\n/);
  assert.equal(out.at(-1), 'pending-work: 未処理 2 件');
  assert.equal(out[0], `pending-work: vault ${toSlash(path.resolve(w.vault))}`);
  assert.ok(out[1].startsWith('-- 未処理: MASTER §4 が 5,351 字'), out[1]);
  const bare = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8', cwd: tmp(t) });
  assert.equal(bare.status, 0, bare.stderr);
  assert.match(bare.stdout, /pending-work: 未処理 0 件/);
  const odd = world(t, { masterText: null });
  fs.mkdirSync(path.join(odd.dir, 'MASTER.md'));
  const r3 = spawnSync(process.execPath, [SCRIPT, '--project', P, '--vault', odd.vault, '--cwd', odd.code], { encoding: 'utf8' });
  assert.equal(r3.status, 0, r3.stderr);
  assert.match(r3.stdout, /MASTER\.md が無い/);
});

test('pending-work writes nothing', t => {
  const w = world(t, { masterText: master(5351, 25), oversize: '# verify 2026-11-08 10:12 上限 3\nover\t9\ta.txt\n' });
  const snap = () => fs.readdirSync(w.base, { recursive: true }).map(String).sort()
    .map(f => `${f} ${fs.statSync(path.join(w.base, f)).mtimeMs}`).join('\n');
  const before = snap();
  spawnSync(process.execPath, [SCRIPT, '--project', P, '--vault', w.vault, '--cwd', w.code], { encoding: 'utf8' });
  assert.equal(snap(), before);
});

test('a lone copy runs (the <写し> has no other template file)', t => {
  const copy = path.join(tmp(t), 'pending-work.mjs');
  fs.copyFileSync(SCRIPT, copy);
  const w = world(t, { masterText: master(5351, 2) });
  const r = spawnSync(process.execPath, [copy, '--project', P, '--vault', w.vault, '--cwd', w.code], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /pending-work: 未処理 1 件/);
});

// ---- v4.10: vault は場所の一覧と接続先（.git/config の origin）で探す（spec 2026-11-22-new-project-two-modes-design.md §2.2） ----

test('originUrl reads the origin url from .git/config, undoing git config escapes; no file, a .git file and no origin give null', t => {
  const d = tmp(t);
  assert.equal(originUrl(d), null);
  gitConfig(d, null);
  assert.equal(originUrl(d), null);
  put(path.join(d, '.git', 'config'), '[remote "upstream"]\n\turl = https://github.com/tklouis0110/vault.git\n[remote "origin"]\r\n\turl = git@github.com:tklouis0110/vault.git\r\n');
  assert.equal(originUrl(d), 'git@github.com:tklouis0110/vault.git');
  put(path.join(d, '.git', 'config'), '[remote "origin"]\n\turl = C:\\\\tmp\\\\remotes\\\\tklouis0110\\\\vault.git\n');   // git は Windows のパスの \ を \\ と書く
  assert.equal(originUrl(d), 'C:\\tmp\\remotes\\tklouis0110\\vault.git');
  assert.equal(pointsTo(originUrl(d), VAULT_REPO), true);
  put(path.join(d, '.git', 'config'), '[remote "origin"]\n\turl = "/tmp/with space/tklouis0110/vault.git"\n');
  assert.equal(originUrl(d), '/tmp/with space/tklouis0110/vault.git');
  const wt = tmp(t);
  put(path.join(wt, '.git'), 'gitdir: ../elsewhere/.git/worktrees/wt\n');
  assert.equal(originUrl(wt), null);
});

test('pointsTo accepts https, ssh and a local path, with or without .git, in any case; not a look-alike', () => {
  for (const u of ['https://github.com/tklouis0110/vault.git', 'https://github.com/tklouis0110/vault', 'https://github.com/TKLOUIS0110/Vault.git/',
    'git@github.com:tklouis0110/vault.git', 'ssh://git@github.com/tklouis0110/vault', 'C:\\tmp\\remotes\\tklouis0110\\vault.git', '/tmp/remotes/tklouis0110/vault.git'])
    assert.equal(pointsTo(u, VAULT_REPO), true, u);
  for (const u of [null, '', 'https://github.com/tklouis0110/vault-old.git', 'https://github.com/xtklouis0110/vault.git',
    'https://github.com/someone/vault.git', 'https://github.com/tklouis0110/project_template.git'])
    assert.equal(pointsTo(u, VAULT_REPO), false, String(u));
});

test('vaultCandidates: only folders whose origin is tklouis0110/vault; a look-alike named vault is rejected; one folder counts once', t => {
  const base = tmp(t);
  const code = path.join(base, 'code');
  fs.mkdirSync(code);
  const decoy = path.join(base, 'vault');
  gitConfig(decoy, 'https://github.com/someone/vault.git');
  const good = path.join(tmp(t), 'vault');
  gitConfig(good, ORIGIN);
  const again = process.platform === 'win32' ? good.toUpperCase() : `${good}${path.sep}`;
  const r = vaultCandidates({ cwd: code, candidates: [good, again, path.join(base, 'no-such-vault')] });
  assert.deepEqual(r.found, [realp(good)]);
  assert.deepEqual(r.rejected, [realp(decoy)]);
});

test('VAULT_CANDIDATES: Windows, the Mac path built from the home folder, WSL; no user name written in', () => {
  assert.deepEqual(VAULT_CANDIDATES, ['C:/Dev/GitHub/vault', path.join(os.homedir(), 'Developer', 'GitHub', 'vault'), '/mnt/c/Dev/GitHub/vault']);
  assert.equal(VAULT_REPO, 'tklouis0110/vault');
  assert(!fs.readFileSync(SCRIPT, 'utf8').includes('/Users/tklouis'));
});

test('main prints the vault line first; two vaults and a look-alike each give one note and no vault line', t => {
  const w = world(t, { masterText: master(5351, 2) });
  gitConfig(w.vault, ORIGIN);
  const out = main(['--project', P, '--cwd', w.code], { today: TODAY, candidates: [] });
  assert.equal(out[0], `pending-work: vault ${toSlash(realp(w.vault))}`);
  assert.equal(out.at(-1), 'pending-work: 未処理 1 件');
  const other = tmp(t);
  gitConfig(other, ORIGIN);
  put(path.join(other, 'projects', P, 'MASTER.md'), '# m\n');
  const two = main(['--project', P, '--cwd', w.code], { today: TODAY, candidates: [other] });
  assert.deepEqual(two, [`-- pending-work: vault が 2 つある（${toSlash(realp(w.vault))}・${toSlash(realp(other))}）。--vault で選ぶ`, 'pending-work: 未処理 0 件']);
  const d = world(t);
  gitConfig(d.vault, 'https://github.com/someone/vault.git');
  assert.deepEqual(main(['--project', P, '--cwd', d.code], { today: TODAY, candidates: [] }),
    [`-- pending-work: vault が見つからない（projects/${P}/）。接続先が tklouis0110/vault でないので使わなかった: ${toSlash(realp(d.vault))}`, 'pending-work: 未処理 0 件']);
});

// ---- v4.10（版 α）: F3・R3・上流レビューの数・週次の止まり（spec 2026-11-23-review-restructure-design.md §2.6・§2.7） ----

const roleLine = (point, role, types = [], findings = types.length) =>
  `Role: ${point} ${role} — 所見 ${findings}（重大 0）・採用 ${types.length}${types.length ? ` — 型 ${types.join(', ')}` : ''}`;

test('processValue reads the number just before the unit in the second column; a missing row or number is null', () => {
  const p = '| 項目 | 暫定値 | 適用先 | 根拠 |\n|---|---|---|---|\n| 上流レビューの候補数 | 1 回 5 件前後（30 分程度） | x | y |\r\n'
    + '| 役の見直しの候補 | 呼んで 10 回以上・所見 0 | x | y |\n| 同じ所見の型 | 同じプロジェクトで 2 回 | x | y |\n| 週次の集約の止まり | 1,000 日 | x | y |\n';
  assert.equal(processValue(p, '上流レビューの候補数', '件'), 5);
  assert.equal(processValue(p, '役の見直しの候補', '回'), 10);
  assert.equal(processValue(p, '同じ所見の型', '回'), 2);
  assert.equal(processValue(p, '週次の集約の止まり', '日'), 1000);
  assert.equal(processValue(p, '無い項目', '回'), null);
  assert.equal(processValue(p, '上流レビューの候補数', '日'), null);
  const own = fs.readFileSync(path.join(root, 'PROCESS.md'), 'utf8');   // template の §7（書き戻し済み）
  assert.deepEqual(['上流レビューの候補数:件', '役の見直しの候補:回', '同じ所見の型:回', '週次の集約の止まり:日']
    .map(s => processValue(own, ...s.split(':'))), [5, 10, 2, 10]);
});

test('roleLines reads Role: lines with a list mark, a full-width colon, — with or without spaces, types split by , and 、, CRLF', () => {
  const t = [
    'Role: final testing — 所見 3（重大 1）・採用 2 — 型 traceback-exposed, magic-number',
    '- Role: task 3 security — 所見 0（重大 0）・採用 0',
    '  Role: spec spec-challenge — 所見 2（重大 0）・採用 1 — 型 premise、data-shape\r',
    'Role：plan plan-review—所見 1（重大 1）・採用 1—型 task-roles',
    'Role: <確認点> <役> — 所見 <n>（重大 <n>）・採用 <n>',            // 文書に書いた形は記録でない
    'Role: nowhere testing — 所見 1（重大 0）・採用 1',                 // 知らない確認点
  ].join('\n');
  assert.deepEqual(roleLines(t), [
    { point: 'final', role: 'testing', findings: 3, critical: 1, adopted: 2, types: ['traceback-exposed', 'magic-number'] },
    { point: 'task 3', role: 'security', findings: 0, critical: 0, adopted: 0, types: [] },
    { point: 'spec', role: 'spec-challenge', findings: 2, critical: 0, adopted: 1, types: ['premise', 'data-shape'] },
    { point: 'plan', role: 'plan-review', findings: 1, critical: 1, adopted: 1, types: ['task-roles'] },
  ]);
  assert.deepEqual([...f3Rulings('Ruling F3: magic-number — verify に落とす — 機械で判定できる\n- Ruling F3：premise—落とさない—一度きり\r\n')],
    ['magic-number', 'premise']);
});

test('sameTypes: a type twice across plans or within one plan is a candidate; once is not; a Ruling F3 stops it', () => {
  const a = { name: '2026-11-01-a.ledger.md', text: [roleLine('final', 'testing', ['magic-number', 'stale-comment']), roleLine('task 1', 'reviewer', ['traceback-exposed'])].join('\n') };
  const b = { name: '2026-11-05-b.ledger.md', text: roleLine('final', 'maintainability', ['magic-number']) };
  const c = { name: '2026-11-09-c.ledger.md', text: [roleLine('task 2', 'reviewer', ['dup-type']), roleLine('task 3', 'reviewer', ['dup-type'])].join('\n') };
  assert.deepEqual(sameTypes([a, b, c], 2), [
    { type: 'dup-type', count: 2, plans: ['2026-11-09-c'] },
    { type: 'magic-number', count: 2, plans: ['2026-11-01-a', '2026-11-05-b'] },
  ]);
  assert.deepEqual(sameTypes([a, b, c], 3), []);
  const ruled = { name: '2026-11-10-d.ledger.md', text: 'Ruling F3: magic-number — verify に落とす — 機械で判定できる\n' };
  assert.deepEqual(sameTypes([a, b, c, ruled], 2).map(s => s.type), ['dup-type']);
});

test('pending: the same type in two plans of this project is one F3 line; a Ruling F3 ends it; no ledger leaves the output as it was', t => {
  const w = world(t, { processText: PROCESS7 + '| 同じ所見の型 | 同じプロジェクトで 2 回 | x | y |\n' });
  assert.deepEqual(run(w), { items: [], notes: [] });
  put(path.join(w.dir, 'plans', '2026-11-01-a.ledger.md'), `# ledger\n\n${roleLine('final', 'testing', ['magic-number'])}\n`);
  put(path.join(w.dir, 'plans', '2026-11-01-a.md'), `${roleLine('final', 'testing', ['magic-number'])}\n`);   // plan の本文は数えない
  assert.deepEqual(run(w), { items: [], notes: [] });
  put(path.join(w.dir, 'plans', '2026-11-05-b.ledger.md'), `# ledger\r\n\r\n- ${roleLine('task 2', 'reviewer', ['magic-number'])}\r\n`);
  assert.deepEqual(run(w).items, ['同じ所見の型 magic-number が 2 回（2026-11-01-a、2026-11-05-b）— verify か PATTERNS に落とす候補']);
  assert.equal(main(['--project', P, '--vault', w.vault, '--cwd', w.code], { today: TODAY, candidates: [] })[1],
    '-- 未処理: 同じ所見の型 magic-number が 2 回（2026-11-01-a、2026-11-05-b）— verify か PATTERNS に落とす候補');
  put(path.join(w.dir, 'plans', '2026-11-06-c.ledger.md'), 'Ruling F3: magic-number — PATTERNS に書く — 書くしかない\n');
  assert.deepEqual(run(w), { items: [], notes: [] });
});

test('pending: typed Role lines without the §7 row give one note and no count; untyped lines need no row', t => {
  const w = world(t);                                     // PROCESS7 に「同じ所見の型」の行が無い
  put(path.join(w.dir, 'plans', '2026-11-01-a.ledger.md'), `${roleLine('final', 'testing', [], 0)}\n`);
  assert.deepEqual(run(w), { items: [], notes: [] });
  put(path.join(w.dir, 'plans', '2026-11-02-b.ledger.md'), `${roleLine('final', 'testing', ['x'])}\n${roleLine('final', 'testing', ['x'])}\n`);
  assert.deepEqual(run(w), { items: [], notes: ['PROCESS §7 に「同じ所見の型」の行が無いので数えない'] });
});

test('reviewCandidates: 10 runs with no finding is a candidate; 9 runs or one finding is not; excluded roles never; a 続ける date restarts the count', () => {
  const runs = (role, n, findings = 0, from = 1) => Array.from({ length: n }, (_, i) =>
    ({ name: `2026-10-${String(from + i).padStart(2, '0')}-p.ledger.md`, text: roleLine('final', role, [], i === 0 ? findings : 0) }));
  const L = [...runs('performance', 10), ...runs('api-contract', 9), ...runs('maintainability', 10, 1),
    ...R3_EXCLUDED.flatMap(r => runs(r, 12))];
  assert.deepEqual(R3_EXCLUDED, ['reviewer', 'plan-review', 'builder-check', 'security', 'data-migration', 'targeted']);
  assert.deepEqual(reviewCandidates(L, { limit: 10, kept: new Map() }), [{ role: 'performance', runs: 10 }]);
  const kept = keptRoles('## 見直しの記録\n\n| 日付 | 役 | 続ける／外す | 理由 |\n|---|---|---|---|\n'
    + '| 2026-09-01 | performance | 続ける | 前 |\r\n| 2026-10-03 | performance | 続ける | まだ早い |\n| 2026-09-01 | api-contract | 外す | x |\n');
  assert.deepEqual([...kept], [['performance', '2026-10-03']]);
  assert.deepEqual(reviewCandidates(L, { limit: 10, kept }), []);                       // 10-04〜10-10 の 7 回だけ
  assert.deepEqual(reviewCandidates([...L, ...runs('performance', 3, 0, 20)], { limit: 10, kept }), [{ role: 'performance', runs: 10 }]);
  const undated = [{ name: 'p.ledger.md', text: `${roleLine('final', 'performance')}\n`.repeat(10) },
    { name: '２０２６-１０-０１-p.ledger.md', text: `${roleLine('final', 'red-team')}\n`.repeat(10) }];   // 全角の数字は日付でない
  assert.deepEqual(reviewCandidates(undated, { limit: 10, kept: new Map([['performance', '2026-10-03'], ['red-team', '2026-10-03']]) }),
    [{ role: 'performance', runs: 10 }, { role: 'red-team', runs: 10 }]);
});

const PROMO_HEAD = '# 台帳\n\n| 日付 | 基準 commit | 候補 ID | 学び（短く） | 出典 | 判断 | 上げる先 | 書き込んだパス | 理由 | 反映状況 |\n|---|---|---|---|---|---|---|---|---|---|\n';
const promoRow = (id, judge) => `| 2026-09-26 | abc1234 | ${id} | 学び \\| 区切り | p | ${judge} | — | — | — | — |\n`;

test('promotionPending counts the IDs whose latest row is 未提示; lastWeekly is the last 週次 heading', () => {
  const t = PROMO_HEAD + promoRow('A#1', '未提示') + promoRow('A#2', '未提示') + promoRow('A#範囲', '範囲')
    + promoRow('A#3', '未提示') + promoRow('A#2', '保留') + promoRow('A#3', '採用') + promoRow('A#3', '未提示');
  assert.equal(promotionPending(t), 2);                    // A#1 と A#3（最後の行が未提示）。A#2 は最後が保留
  assert.equal(promotionPending('表が無い\n'), 0);
  assert.equal(lastWeekly('### 週次 2026-11-16（vault 5be4fbd）\n本文\n### 週次 2026-11-23（vault eb1603b）\r\n'), '2026-11-23');
  assert.equal(lastWeekly('# まだ無い\n'), null);
});

// 一時の template（PROCESS.md の §7・ledger・README）と一時の vault（台帳・週次・各プロジェクトの ledger）を同じ親に作る
const T_PROCESS = '## 7. 暫定閾値\n\n| 項目 | 暫定値 | 適用先 | 根拠 |\n|---|---|---|---|\n| 上流レビューの候補数 | 1 回 5 件前後（30 分程度） | x | y |\n'
  + '| 役の見直しの候補 | 呼んで 10 回以上・所見 0 | x | y |\n| 同じ所見の型 | 同じプロジェクトで 2 回 | x | y |\n| 週次の集約の止まり | 10 日 | x | y |\n';
function templateWorld(t, { processText = T_PROCESS, weekly = '### 週次 2026-11-20（vault x）\n', promo = PROMO_HEAD, tLedgers = {}, vLedgers = {} } = {}) {
  const base = tmp(t);
  const tpl = path.join(base, 'project_template'), vault = path.join(base, 'vault');
  fs.mkdirSync(tpl, { recursive: true });
  if (processText !== null) put(path.join(tpl, 'PROCESS.md'), processText);
  for (const [n, text] of Object.entries(tLedgers)) put(path.join(tpl, 'docs', 'superpowers', 'plans', n), text);
  if (weekly !== null) put(path.join(vault, 'AI', 'Lessons', 'implementation-plan-feedback.md'), `# fb\n\n${weekly}`);
  if (promo !== null) put(path.join(vault, 'AI', 'Lessons', '_PROMOTION_LEDGER.md'), promo);
  for (const [p, text] of Object.entries(vLedgers)) put(path.join(vault, 'projects', ...p.split('/')), text);
  return { base, tpl, vault };
}
const tp = (w, today = '2026-11-23') => templatePending({ templateRoot: w.tpl, vaultRoot: w.vault, today });

test('templatePending: the weekly stall shows after more than 10 days; no heading is one line', t => {
  const w = templateWorld(t, { weekly: '### 週次 2026-11-13（vault x）\n' });
  assert.deepEqual(tp(w, '2026-11-23'), { items: [], notes: [] });
  assert.deepEqual(tp(w, '2026-11-24').items, ['週次の集約が 2026-11-13 から止まっている（11 日。PROCESS §7「週次の集約の止まり」10 日）']);
  assert.deepEqual(tp(templateWorld(t, { weekly: '# 週次はまだ\n' })).items, ['週次の集約の記録が無い（AI/Lessons/implementation-plan-feedback.md）']);
  assert.deepEqual(tp(templateWorld(t, { weekly: null })).items, ['週次の集約の記録が無い（AI/Lessons/implementation-plan-feedback.md）']);
});

test('templatePending: R3 counts every project and the template; the template F3 counts the template only', t => {
  const perf = n => `${roleLine('final', 'performance')}\n`.repeat(n);
  const w = templateWorld(t, {
    vLedgers: {
      'proj-a/plans/2026-10-01-a.ledger.md': perf(6),
      'proj-b/plans/2026-10-02-b.ledger.md': `${roleLine('task 1', 'reviewer', ['magic-number'])}\n${roleLine('task 2', 'reviewer', ['magic-number'])}\n`,
      'proj-b/plans/2026-10-02-b.md': perf(10),            // ledger でない
    },
    tLedgers: {
      '2026-11-01-t.ledger.md': `${perf(4)}${roleLine('final', 'testing', ['stale-comment'])}\n`,
      '2026-11-02-u.ledger.md': `${roleLine('task 1', 'reviewer', ['stale-comment'])}\n`,
    },
  });
  assert.deepEqual(tp(w), { notes: [], items: [
    '役の見直しの候補 performance: 呼んで 10 回・所見 0（PROCESS §7「役の見直しの候補」。続けるか外すかを決め、backbone/roles/README.md の見直しの記録に書く）',
    '同じ所見の型 stale-comment が 2 回（2026-11-01-t、2026-11-02-u）— verify か PATTERNS に落とす候補',
  ] });
  put(path.join(w.tpl, 'backbone', 'roles', 'README.md'), '| 日付 | 役 | 続ける／外す | 理由 |\n|---|---|---|---|\n| 2026-10-15 | performance | 続ける | 早い |\n');
  assert.equal(tp(w).items.length, 1);                     // 10-15 より後は template の 4 回だけ
});

test('templatePending: upstream candidates at 5 or more 未提示 IDs are one line; 4 are none; an unreadable ledger is a note', t => {
  const rows = n => Array.from({ length: n }, (_, i) => promoRow(`X#${i + 1}`, '未提示')).join('');
  assert.deepEqual(tp(templateWorld(t, { promo: PROMO_HEAD + rows(5) })).items,
    ['上流レビューの候補が 5 件（未提示。PROCESS §7「上流レビューの候補数」5 件）— promote-review を回す']);
  assert.deepEqual(tp(templateWorld(t, { promo: PROMO_HEAD + rows(4) })), { items: [], notes: [] });
  const w = templateWorld(t, { promo: null });
  assert.deepEqual(tp(w).notes, [`上流レビューの台帳が読めない（${toSlash(path.join(w.vault, 'AI', 'Lessons', '_PROMOTION_LEDGER.md'))}）`]);
});

test('templatePending: each missing §7 row is one note; no PROCESS.md is one note', t => {
  const w = templateWorld(t, { processText: '## 7.\n\n| 項目 | 暫定値 | 適用先 | 根拠 |\n|---|---|---|---|\n' });
  assert.deepEqual(tp(w), { items: [], notes: ['役の見直しの候補', '上流レビューの候補数', '週次の集約の止まり', '同じ所見の型']
    .map(n => `PROCESS §7 に「${n}」の行が無いので数えない`) });
  const n = templateWorld(t, { processText: null });
  assert.deepEqual(tp(n), { items: [], notes: [`PROCESS.md が無い（${toSlash(path.join(n.tpl, 'PROCESS.md'))}。template の直下で回す）`] });
});

test('main --template: the vault line first and the count line last; no vault and --template with --project are one note each', t => {
  const w = templateWorld(t, { weekly: '### 週次 2026-11-01（vault x）\n' });
  const stall = '-- 未処理: 週次の集約が 2026-11-01 から止まっている（22 日。PROCESS §7「週次の集約の止まり」10 日）';
  assert.deepEqual(main(['--template', '--cwd', w.tpl], { today: TODAY, candidates: [] }), ['-- pending-work: vault が見つからない（--template）。接続先が tklouis0110/vault でないので使わなかった: ' + toSlash(realp(w.vault)), 'pending-work: 未処理 0 件']);
  gitConfig(w.vault, ORIGIN);                              // 隣の ../vault が本人確認を通る
  assert.deepEqual(main(['--template', '--cwd', w.tpl], { today: '2026-11-23', candidates: [] }), [`pending-work: vault ${toSlash(realp(w.vault))}`, stall, 'pending-work: 未処理 1 件']);
  assert.deepEqual(main(['--template', '--cwd', w.tpl, '--vault', w.vault], { today: '2026-11-23', candidates: [] }),
    [`pending-work: vault ${toSlash(path.resolve(w.vault))}`, stall, 'pending-work: 未処理 1 件']);
  assert.deepEqual(main(['--template', '--cwd', tmp(t)], { today: TODAY, candidates: [] }), ['-- pending-work: vault が見つからない（--template）', 'pending-work: 未処理 0 件']);
  assert.deepEqual(main(['--template', '--project', P], { cwd: tmp(t), candidates: [] }),
    ['-- pending-work: 引数が読めない（--template と --project は一緒に渡さない。使い方: node pending-work.mjs --template [--vault <dir>] [--cwd <dir>]）', 'pending-work: 未処理 0 件']);
});

// --- v4.10 最終の直し ---

test('main --template: a --vault that is not a folder and two vaults that pass the check are one note each', t => {
  const w = templateWorld(t);
  assert.deepEqual(main(['--template', '--cwd', w.tpl, '--vault', path.join(w.base, 'nope')], { today: TODAY, candidates: [] }),
    [`-- pending-work: vault が見つからない（${toSlash(path.join(w.base, 'nope'))}）`, 'pending-work: 未処理 0 件']);
  const a = tmp(t), b = tmp(t);
  gitConfig(a, ORIGIN);
  gitConfig(b, ORIGIN);
  assert.deepEqual(main(['--template', '--cwd', tmp(t)], { today: TODAY, candidates: [a, b] }),
    [`-- pending-work: vault が 2 つある（${toSlash(realp(a))}・${toSlash(realp(b))}）。--vault で選ぶ`, 'pending-work: 未処理 0 件']);
});

test('main: the usage text names both --project and --template', t => {
  const both = '使い方: node pending-work.mjs --project <name> [--vault <dir>] [--cwd <dir>] ／ 使い方: node pending-work.mjs --template [--vault <dir>] [--cwd <dir>]';
  assert.ok(main(['--nope'], { cwd: tmp(t), candidates: [] })[0].includes(both));
  assert.ok(main(['--template', '--nope'], { cwd: tmp(t), candidates: [] })[0].includes(both));
});

test('roleLines reads task 1b, half-width brackets, - and – separators, 、 and , before 採用, and a capital point', () => {
  const t = [
    'Role: task 1b reviewer — 所見 3（重大 0）・採用 0',
    'Role: final testing — 所見 4 (重大 0)・採用 1',
    'Role: final security - 所見 2（重大 1）・採用 1 - 型 auth-gap',
    'Role: final performance – 所見 1（重大 0）・採用 0',
    'Role: final targeted -- 所見 1（重大 0）、採用 1 -- 型 money-cap',
    'Role: Final maintainability — 所見 2（重大 0）, 採用 0',
    'Role: final red-team — たくさん',
  ].join('\n');
  assert.deepEqual(roleLines(t).map(r => [r.point, r.role, r.findings, r.critical, r.adopted, r.types.join(',')]), [
    ['task 1b', 'reviewer', 3, 0, 0, ''], ['final', 'testing', 4, 0, 1, ''], ['final', 'security', 2, 1, 1, 'auth-gap'],
    ['final', 'performance', 1, 0, 0, ''], ['final', 'targeted', 1, 0, 1, 'money-cap'], ['final', 'maintainability', 2, 0, 0, ''],
  ]);
  assert.equal(unreadableRoleLines(t), 1);
  assert.equal(unreadableRoleLines('Role: final testing — 所見 1（重大 0）・採用 0\nRuling: x\n'), 0);
});

test('pending and templatePending: an unreadable Role: line is a note, and ledgers in plans/_archive are counted', t => {
  const w = world(t, { processText: PROCESS7 + '| 同じ所見の型 | 同じプロジェクトで 2 回 | x | y |\n' });
  put(path.join(w.dir, 'plans', '2026-11-01-a.ledger.md'), `${roleLine('final', 'testing', ['magic-number'])}\nRole: final security — 所見 たくさん\n`);
  put(path.join(w.dir, 'plans', '_archive', '2026-10-01-old.ledger.md'), `${roleLine('final', 'testing', ['magic-number'])}\n`);
  const r = run(w);
  assert.deepEqual(r.items, ['同じ所見の型 magic-number が 2 回（2026-10-01-old、2026-11-01-a）— verify か PATTERNS に落とす候補']);
  assert.deepEqual(r.notes, [`ledger の Role: の行のうち読めない 1 行（${toSlash(path.join(w.dir, 'plans', '2026-11-01-a.ledger.md'))}）`]);
  const perf = n => `${roleLine('final', 'performance')}\n`.repeat(n);
  const tw = templateWorld(t, { vLedgers: { 'proj-a/plans/_archive/2026-10-01-a.ledger.md': perf(6) },
    tLedgers: { '_archive/2026-09-01-t.ledger.md': perf(4), '2026-11-01-u.ledger.md': `${roleLine('task 1', 'reviewer', ['stale-comment'])}\n- Role: final x — ?\n` } });
  const tr = tp(tw);
  assert.deepEqual(tr.items, ['役の見直しの候補 performance: 呼んで 10 回・所見 0（PROCESS §7「役の見直しの候補」。続けるか外すかを決め、backbone/roles/README.md の見直しの記録に書く）']);
  assert.deepEqual(tr.notes, [`ledger の Role: の行のうち読めない 1 行（${toSlash(path.join(tw.tpl, 'docs', 'superpowers', 'plans', '2026-11-01-u.ledger.md'))}）`]);
});

test('the script with --template exits 0 and writes nothing', t => {
  const w = templateWorld(t, { weekly: '### 週次 2026-01-01（vault x）\n', tLedgers: { '2026-11-01-t.ledger.md': `${roleLine('final', 'testing', ['x'])}\n`.repeat(2) } });
  const snap = () => fs.readdirSync(w.base, { recursive: true }).map(String).sort()
    .map(f => `${f} ${fs.statSync(path.join(w.base, f)).mtimeMs}`).join('\n');
  const before = snap();
  const r = spawnSync(process.execPath, [SCRIPT, '--template', '--cwd', w.tpl, '--vault', w.vault], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim().split(/\r?\n/).at(-1), 'pending-work: 未処理 2 件');
  assert.equal(snap(), before);
});
