// v4.10: new-project.mjs — 2 つのモードと止まる条件（spec docs/superpowers/specs/2026-11-22-new-project-two-modes-design.md §2.2〜§2.6）。
// 一時フォルダだけで回す。CLI には必ず --vault <一時の vault> を、関数には candidates を渡す
// （渡さないと、この PC の本物の vault を探し当てて書く）。
// Run from the template root: node --test "scripts/test/*.test.mjs"
import './git-ceiling.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { newProject, stamp, vaultFiles, codeFiles, checks } from '../new-project.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const VERSION = fs.readFileSync(path.join(root, 'VERSION'), 'utf8').trim();
const slash = p => p.replace(/\\/g, '/');
const realp = p => fs.realpathSync.native(p);
// コード repo に残るファイル（両モード。spec §2.4 の段 2）
const KEEP = ['.claude/agents/vault-search.md', '.claude/agents/verify.md', '.claude/hooks/subagent-turn-cap.sh', '.claude/settings.json', '.codex/agents/verify.toml', '.codex/hooks.json', '.codex/hooks/subagent-turn-cap.ps1',
  '.gitattributes', '.gitignore', '.opencode/agent/sdd-cheap.md', '.opencode/agent/sdd-standard.md', '.opencode/agent/sdd-top.md',
  'AGENTS.md', 'CLAUDE.md', 'scripts/verify.ps1', 'scripts/verify.sh', 'src/.gitkeep'];

function tmp(t) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'new-project-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  return realp(d);
}
function git(dir, ...args) {
  const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout;
}
// git の repo を作る。user を置かない（user: false）・接続先を付ける（origin）こともできる
function gitInit(dir, { origin, user = true } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'core.autocrlf', 'false');
  if (user) { git(dir, 'config', 'user.name', 'new-project-test'); git(dir, 'config', 'user.email', 'new-project-test@localhost'); }
  if (origin) git(dir, 'remote', 'add', 'origin', origin);
  return dir;
}
// 一時の vault（README を 1 つコミット済み。接続先は tklouis0110/vault を指すローカルのパス〔url の字だけ。repo は作らない〕）
function makeVault(dir, opts = {}) {
  gitInit(dir, { origin: slash(path.join(path.dirname(dir), 'remotes', 'tklouis0110', 'vault.git')), ...opts });
  fs.writeFileSync(path.join(dir, 'README.md'), '# vault\n');
  git(dir, 'add', 'README.md');
  git(dir, '-c', 'user.name=t', '-c', 'user.email=t@localhost', 'commit', '-q', '-m', 'init');
  return dir;
}
// template の作業ツリーのうち、追跡しているファイルと未追跡で無視されていないファイルを写す。
// full でなければ docs/・archive/・backbone/ と *.zip を除く（速さのため。中身を作るのに要らない）
function copyTemplate(dest, { full = false } = {}) {
  const r = spawnSync('git', ['-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  for (const f of r.stdout.split('\0').filter(Boolean)) {
    if (f.endsWith('/') || !fs.existsSync(path.join(root, f))) continue;
    if (!full && (['docs/', 'archive/', 'backbone/'].some(s => f.startsWith(s)) || f.endsWith('.zip'))) continue;
    fs.mkdirSync(path.dirname(path.join(dest, f)), { recursive: true });
    fs.copyFileSync(path.join(root, f), path.join(dest, f));
  }
  return dest;
}
// モード 1: 一時の vault と、その隣の project_template の写し
function layout1(t) {
  const base = tmp(t);
  const vault = makeVault(path.join(base, 'vault'));
  const template = copyTemplate(path.join(base, 'project_template'));
  return { base, vault, template, script: path.join(template, 'scripts', 'new-project.mjs') };
}
// モード 2: Use this template で作って clone したリポジトリ（テンプレートの写しを 1 コミットで持つ）と、離れた所の vault
function layout2(t, { name = 'proj-here', origin, user = true, full = false } = {}) {
  const base = tmp(t);
  const vault = makeVault(path.join(base, 'elsewhere', 'vault'));
  const repo = copyTemplate(path.join(base, 'GitHubDev', name), { full });
  gitInit(repo, { origin, user });
  git(repo, 'add', '-A');
  git(repo, '-c', 'user.name=t', '-c', 'user.email=t@localhost', 'commit', '-q', '-m', 'Initial commit');
  return { base, vault, repo, script: path.join(repo, 'scripts', 'new-project.mjs') };
}
// モード 2 を、Windows のオーナーの設定（core.autocrlf=true）で clone したリポジトリで。Use this template で GitHub に
// できる repo（テンプレートの写しを 1 コミットで持つ）を一時フォルダに作り、そこから autocrlf=true で clone する
function layoutCrlf(t, { name = 'proj-crlf' } = {}) {
  const base = tmp(t);
  const vault = makeVault(path.join(base, 'elsewhere', 'vault'));
  const src = copyTemplate(path.join(base, 'github', name));
  gitInit(src);
  git(src, 'add', '-A');
  git(src, 'commit', '-q', '-m', 'Initial commit');
  const repo = path.join(base, 'GitHubDev', name);
  const c = spawnSync('git', ['clone', '-q', '-c', 'core.autocrlf=true', src, repo], { encoding: 'utf8' });
  assert.equal(c.status, 0, c.stderr);
  assert.equal(git(repo, 'config', 'core.autocrlf').trim(), 'true');
  git(repo, 'remote', 'set-url', 'origin', `https://github.com/tklouis0110/${name}.git`);
  git(repo, 'config', 'user.name', 'new-project-test');
  git(repo, 'config', 'user.email', 'new-project-test@localhost');
  return { base, vault, repo };
}
const cli =(script, args, env = process.env) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env });
// フォルダの中身（.git を除く相対パス → sha256）。無ければ null
function tree(dir) {
  if (!fs.existsSync(dir)) return null;
  const out = {};
  for (const f of fs.readdirSync(dir, { recursive: true }).map(String)) {
    if (f.split(/[\\/]/)[0] === '.git') continue;
    const p = path.join(dir, f);
    if (fs.statSync(p).isFile()) out[slash(f)] = crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
  }
  return out;
}
const keys = dir => Object.keys(tree(dir)).sort();
// モード 1 で止まったこと・理由の番号・何も書いていないこと（vault と、template の隣）を確かめる
function stoppedWithout(L, run, n) {
  const before = { vault: tree(L.vault), base: fs.readdirSync(L.base).sort() };
  const r = run();
  assert(r.stopped, `not stopped: ${JSON.stringify(r)}`);
  assert(r.stopped.some(w => w.endsWith(`（止まる条件 ${n}）`)), r.stopped.join('\n'));
  assert.deepEqual({ vault: tree(L.vault), base: fs.readdirSync(L.base).sort() }, before);
  return r;
}
// モード 2 で止まったこと・理由の番号・リポジトリ（HEAD・作業ツリー・status）と vault が変わらないことを確かめる
const state = L => ({ head: git(L.repo, 'rev-parse', 'HEAD'), status: git(L.repo, 'status', '--porcelain', '--untracked-files=all'), repo: tree(L.repo), vault: tree(L.vault) });
function stoppedInPlace(L, run, n) {
  const before = state(L);
  const r = run();
  assert(r.stopped, `not stopped: ${JSON.stringify(r)}`);
  assert(r.stopped.some(w => w.endsWith(`（止まる条件 ${n}）`)), r.stopped.join('\n'));
  assert.deepEqual(state(L), before);
  return r;
}

test('stamp sets template_version once, keeps CRLF, drops a BOM and leaves a file without frontmatter alone', () => {
  assert.equal(stamp('---\ntitle: x\ntemplate_version: v1\nstatus: template\n---\n\n# x\n', 'v9'), '---\ntitle: x\nstatus: template\ntemplate_version: v9\n---\n\n# x\n');
  assert.equal(stamp('\uFEFF---\r\ntitle: x\r\n---\r\n# x\r\n', 'v9'), '---\r\ntitle: x\r\ntemplate_version: v9\r\n---\r\n# x\r\n');
  assert.equal(stamp('# no frontmatter\n', 'v9'), '# no frontmatter\n');
  assert.equal(stamp('---\n---\n# empty\n', 'v9'), '---\n---\n# empty\n');
});

test('vaultFiles and codeFiles list what both modes write', () => {
  const { files: v, version } = vaultFiles(root);
  assert.equal(version, VERSION);
  for (const f of ['MASTER.md', 'PROCESS.md', 'CLAUDE.md', 'tasks/_LEDGER.md', 'specs/.gitkeep', 'plans/.gitkeep', 'plans/_archive/.gitkeep']) assert(v.has(f), f);
  for (const f of ['README.md', 'CHANGELOG.md', 'START_HERE.md', 'POINTER_CLAUDE.md']) assert(!v.has(f), f);
  assert(v.get('MASTER.md').includes(`\ntemplate_version: ${VERSION}\n`));
  const c = codeFiles(root, 'proj-files');
  assert.deepEqual([...c.keys()].sort(), KEEP);
  assert.equal(c.get('CLAUDE.md'), c.get('AGENTS.md'));
  assert(c.get('CLAUDE.md').startsWith('# proj-files — 開発の入口') && !c.get('CLAUDE.md').includes('__PROJECT_NAME__'));
  assert.equal(c.get('src/.gitkeep'), '');
});

test('gitattributes.template: *.sh is LF and *.ps1 is CRLF, nothing else', () => {
  const lines = fs.readFileSync(path.join(root, 'scripts', 'gitattributes.template'), 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  assert.deepEqual(lines, ['*.sh text eol=lf', '*.ps1 text eol=crlf']);
});

test('the command line wants a name in mode 1 and none with --here', t => {
  const L = layout1(t);
  for (const args of [[], ['a', 'b'], ['--here', 'x'], ['--nope', 'x']]) {
    const r = cli(L.script, [...args, '--vault', L.vault]);
    assert.equal(r.status, 2, `${args.join(' ')}: ${r.stdout}${r.stderr}`);
    assert.match(r.stdout, /使い方: node scripts\/new-project\.mjs/);
  }
  assert.deepEqual(fs.readdirSync(L.base).sort(), ['project_template', 'vault']);
});

test('mode 1 writes the vault project and a code repo beside the template, and commits only projects/<name> in the vault', t => {
  const L = layout1(t);
  fs.writeFileSync(path.join(L.vault, 'other.md'), 'draft\n');
  git(L.vault, 'add', 'other.md');                               // 別のセッションの書きかけ（ステージ済み）
  const r = cli(L.script, ['proj-one', '--vault', L.vault]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const proj = path.join(L.vault, 'projects', 'proj-one'), code = path.join(L.base, 'proj-one');
  assert(fs.readFileSync(path.join(proj, 'MASTER.md'), 'utf8').includes(`\ntemplate_version: ${VERSION}\n`));
  for (const f of ['specs/.gitkeep', 'plans/_archive/.gitkeep', 'tasks/_LEDGER.md']) assert(fs.existsSync(path.join(proj, f)), f);
  assert.deepEqual(keys(code), KEEP);
  assert.equal(git(code, 'symbolic-ref', 'HEAD').trim(), 'refs/heads/main');
  assert.notEqual(spawnSync('git', ['-C', code, 'rev-parse', '--verify', '-q', 'HEAD']).status, 0, 'mode 1 does not commit the code repo');
  assert.equal(git(L.vault, 'log', '-1', '--format=%s').trim(), `new-project: proj-one（template ${VERSION}）`);
  const committed = git(L.vault, 'show', '--name-only', '--format=', 'HEAD').trim().split('\n');
  assert(committed.length > 5 && committed.every(f => f.startsWith('projects/proj-one/')), committed.join(','));
  assert.equal(git(L.vault, 'diff', '--cached', '--name-only').trim(), 'other.md', 'the staged draft stays staged and out of the commit');
  assert(r.stdout.includes(`claude --add-dir ${slash(L.vault)}`), r.stdout);
  assert(r.stdout.includes('Codex: SDD の前に、この repo でターン上限 hook を確かめる'), r.stdout);
  if (process.platform !== 'win32') assert(fs.statSync(path.join(code, 'scripts', 'verify.sh')).mode & 0o111);
});

test('--vault works with forward slashes and a trailing slash (the same folder as git sees it)', t => {
  const L = layout1(t);
  const r = cli(L.script, ['proj-s', '--vault', `${slash(L.vault)}/`]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('without --vault, mode 1 takes the one vault whose origin is tklouis0110/vault and skips a look-alike', t => {
  const L = layout1(t);
  const decoy = gitInit(path.join(tmp(t), 'vault'), { origin: 'https://github.com/someone/vault.git' });
  const r = newProject({ root: L.template, mode: 1, name: 'proj-found', candidates: [decoy] });
  assert.equal(r.stopped, undefined, JSON.stringify(r));
  assert.equal(r.failed, undefined);
  assert.equal(r.vault, realp(L.vault));
  assert(fs.existsSync(path.join(L.vault, 'projects', 'proj-found', 'MASTER.md')));
  assert(!fs.existsSync(path.join(decoy, 'projects')));
});

test('mode 1 without --vault: a look-alike named vault is not used, and the stop names it (condition 2)', t => {
  const base = tmp(t);
  const template = copyTemplate(path.join(base, 'project_template'));
  const decoy = gitInit(path.join(base, 'vault'), { origin: 'https://github.com/someone/vault.git' });
  const r = newProject({ root: template, mode: 1, name: 'proj-d', candidates: [] });
  assert(r.stopped?.some(w => w.endsWith('（止まる条件 2）') && w.includes(slash(realp(decoy)))), JSON.stringify(r));
  assert(!fs.existsSync(path.join(decoy, 'projects')));
  assert(!fs.existsSync(path.join(base, 'proj-d')));
});

test('mode 1 stops before writing anything: name, two vaults, project or folder already there, a template file missing, vault not a repository (conditions 1-5, 9)', t => {
  const L = layout1(t);
  const run = o => () => newProject({ root: L.template, mode: 1, candidates: [], ...o });
  stoppedWithout(L, run({ name: 'proj A' }), 1);
  stoppedWithout(L, run({ name: 'プロジェクト' }), 1);
  const second = makeVault(path.join(tmp(t), 'vault'));
  stoppedWithout(L, run({ name: 'proj-2', candidates: [second] }), 2);
  fs.mkdirSync(path.join(L.vault, 'projects', 'proj-3'), { recursive: true });
  fs.writeFileSync(path.join(L.vault, 'projects', 'proj-3', 'MASTER.md'), '# mine\n');
  stoppedWithout(L, run({ name: 'proj-3' }), 3);
  fs.mkdirSync(path.join(L.base, 'proj-4'));
  stoppedWithout(L, run({ name: 'proj-4' }), 4);
  const away = path.join(tmp(t), 'gitattributes.template');
  fs.renameSync(path.join(L.template, 'scripts', 'gitattributes.template'), away);
  const r5 = stoppedWithout(L, run({ name: 'proj-5' }), 5);
  assert(r5.stopped.some(w => w.includes('scripts/gitattributes.template')), r5.stopped.join('\n'));
  fs.renameSync(away, path.join(L.template, 'scripts', 'gitattributes.template'));
  stoppedWithout(L, run({ name: 'proj-9', vault: tmp(t) }), 9);
});

test('mode 1 stops when git or the git user is missing (condition 9), still writing nothing', t => {
  const L = layout1(t);
  const noUser = makeVault(path.join(tmp(t), 'vault'), { user: false });
  const empty = path.join(tmp(t), 'empty.gitconfig');
  fs.writeFileSync(empty, '');
  const env = { ...process.env, GIT_CONFIG_GLOBAL: empty, GIT_CONFIG_NOSYSTEM: '1' };
  stoppedWithout(L, () => newProject({ root: L.template, mode: 1, name: 'proj-u', vault: noUser, candidates: [], env }), 9);
  const noGit = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toUpperCase() !== 'PATH'));
  noGit.PATH = tmp(t);                                           // 空のフォルダだけ: git が見つからない
  const r = stoppedWithout(L, () => newProject({ root: L.template, mode: 1, name: 'proj-g', vault: L.vault, candidates: [], env: noGit }), 9);
  assert(r.stopped.some(w => w.startsWith('git が無い')), r.stopped.join('\n'));
});

test('a vault folder that git cannot read as a repository: the stop carries the first line of what git said (condition 9)', t => {
  // 無いフォルダ: git が必ず失敗する（一時フォルダは、PC によっては家のフォルダの repo の中にあり、git が失敗しない）
  const r = checks({ root, mode: 1, name: 'proj-x', codeDir: path.join(tmp(t), 'proj-x'), vault: path.join(tmp(t), 'missing'), candidates: [] });
  assert(r.why.some(w => /が git のリポジトリの直下でない（[^\n]+）（止まる条件 9）$/.test(w)), r.why.join('\n'));
});

test('a vault commit that fails leaves the files, prints the command to run, and a second run stops at condition 3', t => {
  const L = layout1(t);
  const hook = path.join(L.vault, '.git', 'hooks', 'pre-commit');
  fs.writeFileSync(hook, '#!/bin/sh\necho no >&2\nexit 1\n');
  fs.chmodSync(hook, 0o755);
  const r = cli(L.script, ['proj-c', '--vault', L.vault]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /コミットできなかった（ファイルは残した）/);
  assert(r.stdout.includes(`git -C ${slash(L.vault)} commit`), r.stdout);
  assert(fs.existsSync(path.join(L.vault, 'projects', 'proj-c', 'MASTER.md')));
  assert(fs.existsSync(path.join(L.base, 'proj-c', 'CLAUDE.md')));
  const again = cli(L.script, ['proj-c', '--vault', L.vault]);
  assert.equal(again.status, 1);
  assert.match(again.stdout, /止まる条件 3/);
  assert.match(again.stdout, /止まる条件 4/);
});

test('a failure before the commits takes back everything mode 1 wrote', t => {
  const L = layout1(t);
  const before = { vault: tree(L.vault), base: fs.readdirSync(L.base).sort() };
  const r = newProject({ root: L.template, mode: 1, name: 'proj-f', vault: L.vault, candidates: [], failpoint: 'before-commit' });
  assert.match(r.failed ?? '', /元に戻した/);
  assert.deepEqual({ vault: tree(L.vault), base: fs.readdirSync(L.base).sort() }, before);
});

test('mode 2 turns a Use-this-template clone into the code repo: vault project written, template files gone, both committed', t => {
  const L = layout2(t, { name: 'proj-here', full: true, origin: 'https://github.com/tklouis0110/proj-here.git' });
  const r = cli(L.script, ['--here', '--vault', L.vault]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.deepEqual(git(L.repo, 'ls-files').trim().split('\n').sort(), KEEP);
  for (const f of ['PROCESS.md', 'MASTER.md', 'START_HERE.md', 'docs', 'archive', 'backbone', 'scripts/new-project.mjs', 'scripts/pending-work.mjs'])
    assert(!fs.existsSync(path.join(L.repo, f)), f);
  for (const f of KEEP) assert(fs.existsSync(path.join(L.repo, f)), f);
  assert.equal(git(L.repo, 'log', '-1', '--format=%s').trim(), `new-project: proj-here（template ${VERSION}）`);
  assert.equal(git(L.repo, 'rev-list', '--count', 'HEAD').trim(), '2', 'the Initial commit stays (history as is)');
  assert.match(git(L.repo, 'ls-files', '-s', 'scripts/verify.sh'), /^100755 /);
  assert.equal(git(L.repo, 'status', '--porcelain').trim(), '');
  assert(fs.readFileSync(path.join(L.repo, 'CLAUDE.md'), 'utf8').startsWith('# proj-here — 開発の入口'));
  assert(fs.readFileSync(path.join(L.vault, 'projects', 'proj-here', 'MASTER.md'), 'utf8').includes(`\ntemplate_version: ${VERSION}\n`));
  const committed = git(L.vault, 'show', '--name-only', '--format=', 'HEAD').trim().split('\n');
  assert(committed.every(f => f.startsWith('projects/proj-here/')), committed.join(','));
  assert(r.stdout.includes(`claude --add-dir ${slash(L.vault)}`), r.stdout);
  assert(r.stdout.includes('コード repo を push する'), r.stdout);
});

test('mode 2 in a GitHubDev folder finds the vault from the list, not beside it', t => {
  const L = layout2(t);
  const r = newProject({ root: L.repo, mode: 2, candidates: [L.vault] });
  assert.equal(r.stopped, undefined, JSON.stringify(r));
  assert.deepEqual(r.manual, []);
  assert.equal(r.vault, realp(L.vault));
  assert(!fs.existsSync(path.join(L.base, 'GitHubDev', 'vault')), 'no stray vault beside the repo');
  assert(fs.existsSync(path.join(L.vault, 'projects', 'proj-here', 'MASTER.md')));
});

test('both modes write the same bytes for the same name', t => {
  const A = layout1(t);
  const a = cli(A.script, ['proj-same', '--vault', A.vault]);
  assert.equal(a.status, 0, a.stdout + a.stderr);
  const B = layout2(t, { name: 'proj-same' });
  const b = cli(B.script, ['--here', '--vault', B.vault]);
  assert.equal(b.status, 0, b.stdout + b.stderr);
  assert.deepEqual(tree(path.join(B.vault, 'projects', 'proj-same')), tree(path.join(A.vault, 'projects', 'proj-same')));
  assert.deepEqual(tree(B.repo), tree(path.join(A.base, 'proj-same')));
  if (process.platform !== 'win32') for (const d of [B.repo, path.join(A.base, 'proj-same')]) assert(fs.statSync(path.join(d, 'scripts', 'verify.sh')).mode & 0o111, d);
});

test('mode 2: an untracked file (a harness setting) does not stop it, stays, stays out of the commit and is listed', t => {
  const L = layout2(t);
  fs.mkdirSync(path.join(L.repo, '.claude'), { recursive: true });
  fs.writeFileSync(path.join(L.repo, '.claude', 'settings.local.json'), '{}\n');
  const r = cli(L.script, ['--here', '--vault', L.vault]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert(fs.existsSync(path.join(L.repo, '.claude', 'settings.local.json')));
  assert(!git(L.repo, 'ls-files').split('\n').includes('.claude/settings.local.json'));
  assert.match(r.stdout, /追跡していないファイル（触らず、コミットにも入れていない）/);
  assert(r.stdout.includes('.claude/settings.local.json'), r.stdout);
});

test('mode 2 stops before writing anything: folder name, the template itself, an uncommitted change, no git user (conditions 1, 6, 7, 9)', t => {
  const run = (L, o = {}) => () => newProject({ root: L.repo, mode: 2, vault: L.vault, candidates: [], ...o });
  const a = layout2(t, { name: 'proj here' });
  stoppedInPlace(a, run(a), 1);
  const j = layout2(t, { name: 'プロジェクト' });
  stoppedInPlace(j, run(j), 1);
  const b = layout2(t, { origin: 'https://github.com/tklouis0110/project_template.git' });
  stoppedInPlace(b, run(b), 6);
  const c = layout2(t);
  fs.appendFileSync(path.join(c.repo, 'PROCESS.md'), '\nmine\n');
  stoppedInPlace(c, run(c), 7);
  const d = layout2(t, { user: false });
  const empty = path.join(tmp(t), 'empty.gitconfig');
  fs.writeFileSync(empty, '');
  stoppedInPlace(d, run(d, { env: { ...process.env, GIT_CONFIG_GLOBAL: empty, GIT_CONFIG_NOSYSTEM: '1' } }), 9);
});

test('mode 2 stops when the folder is not the top of its own repository, or sits inside a vault (conditions 7, 8)', t => {
  const base = tmp(t);
  const vault = makeVault(path.join(base, 'vault'));
  const outer = gitInit(path.join(base, 'outer'));
  const inner = copyTemplate(path.join(outer, 'proj-inner'));
  const before = tree(inner);
  const r7 = newProject({ root: inner, mode: 2, vault, candidates: [] });
  assert(r7.stopped?.some(w => w.endsWith('（止まる条件 7）')), JSON.stringify(r7));
  assert.deepEqual(tree(inner), before);
  const v2 = makeVault(path.join(base, 'vault2'));
  const nested = copyTemplate(path.join(v2, 'proj-nested'));
  gitInit(nested);
  git(nested, 'add', '-A');
  git(nested, 'commit', '-q', '-m', 'Initial commit');
  stoppedInPlace({ repo: nested, vault }, () => newProject({ root: nested, mode: 2, vault, candidates: [] }), 8);
});

test('mode 2 stops in a git worktree of project_template too (condition 6 reads the origin through git)', t => {
  const L = layout2(t, { origin: 'https://github.com/tklouis0110/project_template.git' });
  const wt = path.join(L.base, 'GitHubDev', 'proj-wt');
  git(L.repo, 'worktree', 'add', '-q', '-b', 'wt', wt);
  assert(fs.statSync(path.join(wt, '.git')).isFile(), 'a worktree has a .git file');
  stoppedInPlace({ repo: wt, vault: L.vault }, () => newProject({ root: wt, mode: 2, vault: L.vault, candidates: [] }), 6);
});

test('mode 2: a failure before the commits puts the repo back exactly, untracked files and a folder in the way included', t => {
  const L = layout2(t);
  fs.writeFileSync(path.join(L.repo, 'note.local.txt'), 'mine\n');
  const before = state(L);
  const r = newProject({ root: L.repo, mode: 2, vault: L.vault, candidates: [], failpoint: 'before-commit' });
  assert.match(r.failed ?? '', /元に戻した/);
  assert.deepEqual(state(L), before);
  // 書く途中で失敗する: scripts/verify.sh が追跡していないフォルダになっている。戻り、そのフォルダも残る
  fs.mkdirSync(path.join(L.repo, 'scripts', 'verify.sh'));
  fs.writeFileSync(path.join(L.repo, 'scripts', 'verify.sh', 'keep.txt'), 'x\n');
  const before2 = state(L);
  const r2 = cli(L.script, ['--here', '--vault', L.vault]);
  assert.equal(r2.status, 1, r2.stdout + r2.stderr);
  assert.match(r2.stdout, /失敗した/);
  assert.deepEqual(state(L), before2);
});

test('mode 2: when the undo cannot write a file back, it does not say it put things back; it names the file, gives the commands to undo by hand, and undoes the rest', t => {
  const L = layout2(t);
  const before = state(L);
  const stuck = path.join(L.repo, 'PROCESS.md');                 // 追跡していて段 2 で消すファイル。戻しの書き戻しだけをわざと失敗させる
  const r = newProject({ root: L.repo, mode: 2, vault: L.vault, candidates: [], failpoint: `undo:${stuck}` });
  assert(r.failed, JSON.stringify(r));
  assert.doesNotMatch(r.failed, /元に戻した/);
  assert(r.failed.includes(`戻せなかった: ${slash(stuck)}（`), r.failed);
  assert(r.failed.includes(`git -C ${slash(L.repo)} restore --source=HEAD --staged --worktree -- .`), r.failed);
  assert(r.failed.includes(slash(path.join(L.vault, 'projects', 'proj-here'))), r.failed);
  // ほかは戻っている: 消えたままなのは PROCESS.md だけ（HEAD・vault も元どおり）
  const { 'PROCESS.md': gone, ...rest } = before.repo;
  assert(gone);
  assert.deepEqual(state(L), { ...before, status: ' D PROCESS.md\n', repo: rest });
  // 表示のコマンドを打てば、追跡しているファイルも元どおり
  git(L.repo, 'restore', '--source=HEAD', '--staged', '--worktree', '--', '.');
  assert.equal(git(L.repo, 'status', '--porcelain', '--untracked-files=all'), before.status);
  assert(fs.existsSync(stuck));
});

test('mode 2 in a clone made with core.autocrlf=true: a failure before the commits puts the repo and the vault back exactly', t => {
  const L = layoutCrlf(t);
  fs.mkdirSync(path.join(L.repo, '.claude'), { recursive: true });
  fs.writeFileSync(path.join(L.repo, '.claude', 'settings.local.json'), '{}\n');
  // 行末だけ違う追跡ファイル（作業ツリーは CRLF・index は LF で、status はきれい。Windows のエディタで保存して add すると起きる。
  // add で index の中身は LF のまま〔HEAD と同じ〕、控えの大きさが CRLF のファイルに合う）。
  // 消すファイルと、上書きする残すファイルを 1 つずつ。HEAD から checkout し直す戻しでは LF になって元に戻らない
  for (const f of ['PROCESS.md', 'CLAUDE.md']) {
    const p = path.join(L.repo, f);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/\r?\n/g, '\r\n'));
    git(L.repo, 'add', '--', f);
    assert.match(git(L.repo, 'ls-files', '--eol', f), /^i\/lf\s+w\/crlf\s/);
  }
  const before = state(L);
  assert.doesNotMatch(before.status, /PROCESS\.md|CLAUDE\.md/);
  const r = newProject({ root: L.repo, mode: 2, vault: L.vault, candidates: [], failpoint: 'before-commit' });
  assert.match(r.failed ?? '', /元に戻した/, JSON.stringify(r));
  assert.deepEqual(state(L), before);
});

test('mode 2 in a clone made with core.autocrlf=true: commits, leaves a clean status, verify.sh LF and executable, the kept files LF in the index', t => {
  const L = layoutCrlf(t);
  const r = newProject({ root: L.repo, mode: 2, vault: L.vault, candidates: [] });
  assert.equal(r.stopped, undefined, JSON.stringify(r));
  assert.equal(r.failed, undefined, JSON.stringify(r));
  assert.deepEqual(r.manual, [], JSON.stringify(r));
  assert.equal(git(L.repo, 'status', '--porcelain', '--untracked-files=all'), '');
  assert.match(git(L.repo, 'ls-files', '--eol', 'scripts/verify.sh'), /^i\/lf\s+w\/lf\s/);
  assert.match(git(L.repo, 'ls-files', '-s', 'scripts/verify.sh'), /^100755 /);
  const eol = git(L.repo, 'ls-files', '--eol').trim().split('\n');
  assert.deepEqual(eol.map(l => l.split('\t').pop()).sort(), KEEP);
  for (const l of eol) assert.match(l, /^i\/(lf|none)\s/, l);  // 中身の無い src/.gitkeep は i/none
});
