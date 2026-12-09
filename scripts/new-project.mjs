#!/usr/bin/env node
// new-project — 新しいプロジェクトを vault（指示書）とコード repo（pointer）に展開する（v4.10。new-project.ps1 の後継）。
// spec: docs/superpowers/specs/2026-11-22-new-project-two-modes-design.md §2.1〜§2.5
//   node scripts/new-project.mjs <name> [--vault <dir>]   モード 1: project_template の隣に <name>/ を作る
//   node scripts/new-project.mjs --here [--vault <dir>]   モード 2: Use this template で作ったこのリポジトリをその場で準備する
// 使うのは Node の組み込みと ./pending-work.mjs（vault の探し方）だけ。止まる条件（§2.3）はすべて書く前に確かめる。
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { vaultCandidates, originUrl, pointsTo, toSlash, VAULT_CANDIDATES, VAULT_REPO } from './pending-work.mjs';

export const TEMPLATE_REPO = 'tklouis0110/project_template';
export const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
// vault に写さない直下の .md（雛形の管理用）
export const NOT_COPIED = ['POINTER_CLAUDE.md', 'README.md', 'CHANGELOG.md', 'START_HERE.md'];
// テンプレートに無ければ止まるもの（止まる条件 5。配布物の一覧のファイルも見る）
export const REQUIRED = ['VERSION', 'tasks', 'scripts/pointer.template.md', 'scripts/gitignore.template', 'scripts/gitattributes.template',
  'scripts/verify.sh.template', 'scripts/verify.ps1.template', 'scripts/harness-files.txt'];
const USAGE = '使い方: node scripts/new-project.mjs <name> [--vault <dir>] ／ node scripts/new-project.mjs --here [--vault <dir>]';

const isDir = p => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const isFile = p => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const real = p => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
const same = (a, b) => (process.platform === 'win32' ? real(a).toLowerCase() === real(b).toLowerCase() : real(a) === real(b));
const inside = (child, parent) => { const r = path.relative(real(parent), real(child)); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };

// git を 1 回打つ（-C dir）。git が無ければ ok は false、missing は true
export function git(dir, args, env = process.env) {
  const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', env });
  return { ok: r.status === 0, out: (r.stdout ?? '').trim(), raw: r.stdout ?? '', err: (r.stderr ?? '').trim(), missing: r.error?.code === 'ENOENT' };
}
// git が失敗したときに、git の言ったこと（stderr の 1 行目）を括弧で添える。止まる条件の文に使う
const gitSaid = r => (r.ok || !r.err ? '' : `（${r.err.split(/\r?\n/)[0]}）`);

// 配布物の一覧（scripts/harness-files.txt）。1 行 1 パス、# の行と空行は読まない
export const harnessList = root => fs.readFileSync(path.join(root, 'scripts', 'harness-files.txt'), 'utf8')
  .split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));

// frontmatter の template_version を ver にする（無ければ足す）。BOM は落とし、行末は元のまま。frontmatter が無い・空なら触らない
export function stamp(text, ver) {
  const t = text.replace(/^\uFEFF/, '');
  const eol = t.includes('\r\n') ? '\r\n' : '\n';
  const ls = t.split(/\r?\n/);
  if (ls[0].trim() !== '---') return t;
  const close = ls.findIndex((l, i) => i > 0 && l.trim() === '---');
  if (close <= 1) return t;
  const fm = ls.slice(1, close).filter(l => !/^\s*template_version\s*:/.test(l));
  return ['---', ...fm, `template_version: ${ver}`, ...ls.slice(close)].join(eol);
}

// vault の projects/<name>/ に置くもの（相対パス → 中身）と版。段 1
export function vaultFiles(root) {
  const version = fs.readFileSync(path.join(root, 'VERSION'), 'utf8').trim();
  const files = new Map();
  for (const f of fs.readdirSync(root).filter(f => f.endsWith('.md') && !NOT_COPIED.includes(f)).sort())
    if (isFile(path.join(root, f))) files.set(f, stamp(fs.readFileSync(path.join(root, f), 'utf8'), version));
  for (const f of fs.readdirSync(path.join(root, 'tasks'), { recursive: true }).map(String).sort())
    if (isFile(path.join(root, 'tasks', f))) files.set(toSlash(path.join('tasks', f)), fs.readFileSync(path.join(root, 'tasks', f)));
  for (const d of ['specs', 'plans', 'plans/_archive']) files.set(`${d}/.gitkeep`, '');
  return { files, version };
}

// コード repo に置くもの（相対パス → 中身）。両モードで同じ。段 2
export function codeFiles(root, name) {
  const bytes = f => fs.readFileSync(path.join(root, f));
  const pointer = fs.readFileSync(path.join(root, 'scripts', 'pointer.template.md'), 'utf8').replace(/^\uFEFF/, '').replaceAll('__PROJECT_NAME__', name);
  const files = new Map([
    ['CLAUDE.md', pointer], ['AGENTS.md', pointer],
    ['.gitignore', bytes('scripts/gitignore.template')], ['.gitattributes', bytes('scripts/gitattributes.template')],
    ['src/.gitkeep', ''],
    ['scripts/verify.sh', bytes('scripts/verify.sh.template')], ['scripts/verify.ps1', bytes('scripts/verify.ps1.template')],
  ]);
  for (const p of harnessList(root)) files.set(p, bytes(p));
  return files;
}

// vault を決める（§2.2）。--vault は本人確認をしない。why は止まる条件 2 の文
export function chooseVault({ cwd, vault, candidates = VAULT_CANDIDATES }) {
  if (vault) return { vault: path.resolve(vault), why: [] };
  const { found, rejected } = vaultCandidates({ cwd, candidates });
  if (found.length === 1) return { vault: found[0], why: [] };
  if (found.length > 1) return { vault: null, why: [`vault が ${found.length} つある（${found.map(toSlash).join('・')}）。--vault で選ぶ`] };
  const skipped = rejected.length ? `。名前は vault だが接続先が ${VAULT_REPO} でないので使わなかった: ${rejected.map(toSlash).join('・')}` : '';
  return { vault: null, why: [`vault が見つからない（接続先が ${VAULT_REPO} の vault が、隣にも場所の一覧にも無い）${skipped}。--vault で指定する`] };
}

// 止まる条件（§2.3）。当たった理由をすべて返す（空なら書いてよい）。ファイルは書かない
export function checks({ root, mode, name, codeDir, vault: given, candidates = VAULT_CANDIDATES, env = process.env }) {
  const why = [];
  const add = (n, text) => why.push(`${text}（止まる条件 ${n}）`);
  const nameOk = NAME_RE.test(name ?? '');
  if (!nameOk) add(1, `名前「${name ?? ''}」に英数字・-・_ 以外の文字が入っている（先頭は英数字）`);
  const v = chooseVault({ cwd: root, vault: given, candidates });
  for (const w of v.why) add(2, w);
  if (v.vault && nameOk && fs.existsSync(path.join(v.vault, 'projects', name))) add(3, `${toSlash(path.join(v.vault, 'projects', name))} がもうある`);
  if (mode === 1 && nameOk && fs.existsSync(codeDir)) add(4, `${toSlash(codeDir)} がもうある`);
  const missing = REQUIRED.filter(f => !fs.existsSync(path.join(root, f)));
  if (!missing.includes('scripts/harness-files.txt')) missing.push(...harnessList(root).filter(f => !fs.existsSync(path.join(root, f))));
  if (missing.length) add(5, `テンプレートの中身が欠けている: ${missing.join('、')}`);
  if (!git(root, ['--version'], env).ok) { add(9, 'git が無い（git を入れてから打ち直す）'); return { why, vault: v.vault }; }
  if (mode === 2) {
    if (pointsTo(git(root, ['config', '--get', 'remote.origin.url'], env).out, TEMPLATE_REPO)) add(6,`接続先が ${TEMPLATE_REPO} そのもの（テンプレートを壊さないため。Use this template で作ったリポジトリで打つ）`);
    const top = git(root, ['rev-parse', '--show-toplevel'], env);
    if (!top.ok || !same(top.out, root)) add(7, `${toSlash(root)} が git のリポジトリの直下でない${gitSaid(top)}`);
    else if (git(root, ['status', '--porcelain', '--untracked-files=no'], env).out) add(7, '追跡しているファイルにコミットしていない変更がある（先にコミットするか戻す）');
    let inVault = v.vault && inside(root, v.vault) ? v.vault : null;
    for (let d = path.dirname(root); !inVault; d = path.dirname(d)) {
      if (pointsTo(originUrl(d), VAULT_REPO)) inVault = d;
      if (path.dirname(d) === d) break;
    }
    if (inVault) add(8, `このリポジトリが vault（${toSlash(inVault)}）の中にある`);
  }
  if (v.vault) {
    const top = git(v.vault, ['rev-parse', '--show-toplevel'], env);
    if (!top.ok || !same(top.out, v.vault)) add(9, `vault（${toSlash(v.vault)}）が git のリポジトリの直下でない${gitSaid(top)}`);
    else for (const k of ['user.name', 'user.email'])
      if (!git(v.vault, ['config', k], env).out) add(9, `vault で git の ${k} が設定されていない（git config --global ${k} "…" を打ってから打ち直す）`);
  }
  if (mode === 2) for (const k of ['user.name', 'user.email'])
    if (!git(root, ['config', k], env).out) add(9, `このリポジトリで git の ${k} が設定されていない（git config --global ${k} "…" を打ってから打ち直す）`);
  return { why, vault: v.vault };
}

// base の下に files を書く（フォルダも作る）。文字列は UTF-8（BOM なし）、Buffer はバイトのまま
function writeTree(base, files) {
  for (const [rel, body] of files) {
    const f = path.join(base, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, body);
  }
}

// 戻しの 1 つ（p を戻す fn）を試す。失敗しても投げずに [{ path, why }] を返し、呼ぶ側は残りの戻しを続ける。
// failUndo は試験だけが使う（そのパスの戻しをわざと失敗させる）
function attempt(p, fn, failUndo) {
  try {
    if (failUndo && path.resolve(p) === failUndo) throw new Error('failpoint（試験用）');
    fn();
    return [];
  } catch (e) {
    return [{ path: toSlash(p), why: e?.code ?? e?.message ?? String(e) }];
  }
}

// モード 2 の戻し方を、書く前に用意する。追跡しているファイル全部と、既にある残すファイルのバイトを控え、
// index のバイトも控える。戻すときは index を書き戻し、控えを元のバイトと更新時刻で書き戻す（行末も元のまま。HEAD からの checkout は、
// そのときの .gitattributes と core.autocrlf で行末が変わりうるうえ、index の stat が変わると行末だけの差が M になる）。
// この実行で作ったファイルとフォルダは消す。
// 追跡していないほかのファイル（無視されているものを含む）には触らない。
// 戻しは index・ファイル 1 本・フォルダ 1 つずつ試し、戻せなかったもの（[{ path, why }]）を返す。created はこの実行で作るファイル
function undoRepo(root, files, env, failUndo) {
  const tracked = git(root, ['ls-files', '-z'], env).raw.split('\0').filter(Boolean);
  const saved = new Map([...new Set([...tracked, ...files.keys()])].filter(rel => isFile(path.join(root, rel)))
    .map(rel => [rel, { body: fs.readFileSync(path.join(root, rel)), st: fs.statSync(path.join(root, rel)) }]));
  const idxPath = path.resolve(root, git(root, ['rev-parse', '--git-path', 'index'], env).out);
  const idx = fs.readFileSync(idxPath);
  const created = [...files.keys()].filter(rel => !fs.existsSync(path.join(root, rel)));
  const dirs = new Set();
  for (const rel of created) for (let d = path.dirname(rel); d !== '.' && !fs.existsSync(path.join(root, d)); d = path.dirname(d)) dirs.add(d);
  const undo = () => {
    const left = attempt(idxPath, () => fs.writeFileSync(idxPath, idx), failUndo);
    for (const [rel, { body, st }] of saved) {
      const f = path.join(root, rel);
      left.push(...attempt(f, () => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, body); fs.utimesSync(f, st.atime, st.mtime); }, failUndo));
    }
    for (const rel of created) left.push(...attempt(path.join(root, rel), () => fs.rmSync(path.join(root, rel), { force: true }), failUndo));
    // 作ったフォルダは、空でなければ残す（中に消せなかったファイルがあれば、それは上で挙げた）
    for (const d of [...dirs].sort((a, b) => b.length - a.length)) {
      const dir = path.join(root, d);
      left.push(...attempt(dir, () => { try { fs.rmdirSync(dir); } catch (e) { if (!['ENOTEMPTY', 'EEXIST', 'ENOENT'].includes(e?.code)) throw e; } }, failUndo));
    }
    return left;
  };
  return { undo, created };
}

// 残すファイルの一覧に無い、追跡しているファイルを消す。空になったフォルダも消す（追跡していないファイルには触らない）
function removeTracked(root, keep, env) {
  const r = git(root, ['ls-files', '-z'], env);
  if (!r.ok) throw new Error(`git ls-files: ${r.err}`);
  for (const p of r.raw.split('\0').filter(Boolean).filter(p => !keep.has(p))) {
    fs.rmSync(path.join(root, p), { force: true });
    for (let d = path.dirname(path.join(root, p)); d !== root && isDir(d) && fs.readdirSync(d).length === 0; d = path.dirname(d)) fs.rmdirSync(d);
  }
}

// モード 2 のコミット: 追跡していたファイルの変更と消したもの（add -u）と、残すファイル（add）だけを入れる。失敗したら理由
function commitRepo(root, files, msg, env) {
  for (const args of [['add', '-u', '--', '.'], ['add', '--', ...files.keys()], ['update-index', '--chmod=+x', '--', 'scripts/verify.sh'], ['commit', '-q', '-m', msg]]) {
    const r = git(root, args, env);
    if (!r.ok) return `git ${args[0]} が失敗した（${r.err || r.out}）`;
  }
  return null;
}

// vault のコミット: projects/<name> だけをパスで指定する（ほかのプロジェクトの書きかけは入らない）。失敗したら理由
function commitVault(vault, name, msg, env) {
  const p = `projects/${name}`;
  for (const args of [['add', '--', p], ['commit', '-q', '-m', msg, '--', p]]) {
    const r = git(vault, args, env);
    if (!r.ok) return `git ${args[0]} が失敗した（${r.err || r.out}）`;
  }
  return null;
}

// 追跡していないファイル（無視されているものを含む）。モード 2 の終わりに並べる
function untrackedList(root, env) {
  return git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignored'], env).raw.split('\0')
    .filter(l => l.startsWith('?? ') || l.startsWith('!! ')).map(l => l.slice(3)).sort();
}

// 実行する（§2.4・§2.5）。戻り値は次のどれか:
//   { stopped: string[] }（止まる条件に当たった。何も書いていない） ／ { failed: string }（書く途中で失敗し、書いたものは戻した。
//     戻せなかったものがあれば「元に戻した」とは書かず、戻せなかったパスと理由、手で戻す手順を書く）
//   { name, mode, vault, project, code, version, untracked, manual }（manual が空でなければコミットできず、ファイルは残した）
// failpoint は試験だけが使う（'before-commit' でコミットの前にわざと失敗する。'undo:<絶対パス>' はそのうえ、戻しでそのパスを戻すところも失敗させる）
export function newProject({ root, mode, name, vault: given, candidates = VAULT_CANDIDATES, env = process.env, failpoint }) {
  root = real(root);
  if (mode === 2) name = path.basename(root);
  const codeDir = mode === 1 ? path.join(path.dirname(root), name ?? '') : root;
  const { why, vault } = checks({ root, mode, name, codeDir, vault: given, candidates, env });
  if (why.length) return { stopped: why };
  const project = path.join(vault, 'projects', name);
  const { files: vfiles, version } = vaultFiles(root);
  const cfiles = codeFiles(root, name);
  const msg = `new-project: ${name}（template ${version}）`;
  const failUndo = failpoint?.startsWith('undo:') ? path.resolve(failpoint.slice('undo:'.length)) : null;
  const undo = [];                                               // 戻し（関数）。それぞれ、戻せなかったもの（[{ path, why }]）を返す
  let created = [];                                              // モード 2 でこの実行が作るファイル（手で戻すときに消すもの）
  try {
    undo.push(() => attempt(project, () => fs.rmSync(project, { recursive: true, force: true }), failUndo));
    writeTree(project, vfiles);
    if (mode === 1) {
      undo.push(() => attempt(codeDir, () => fs.rmSync(codeDir, { recursive: true, force: true }), failUndo));
      fs.mkdirSync(codeDir);
      writeTree(codeDir, cfiles);
    } else {
      const u = undoRepo(root, cfiles, env, failUndo);
      undo.push(u.undo);
      created = u.created;
      removeTracked(root, cfiles, env);
      writeTree(root, cfiles);
    }
    if (process.platform !== 'win32') fs.chmodSync(path.join(codeDir, 'scripts', 'verify.sh'), 0o755);
    if (mode === 1) { const r = git(codeDir, ['init', '-q', '-b', 'main'], env); if (!r.ok) throw new Error(`git init: ${r.err}`); }
    if (failpoint) throw new Error(`failpoint ${failpoint}（試験用）`);
  } catch (e) {
    const left = undo.reverse().flatMap(f => f());
    if (!left.length) return { failed: `${e?.message ?? e}（この実行で書いたものは元に戻した）` };
    const byHand = mode === 1
      ? `${toSlash(codeDir)} と ${toSlash(project)} が残っていれば消す`
      : `git -C ${toSlash(root)} restore --source=HEAD --staged --worktree -- . を打ち、`
        + `${created.length ? `この実行で作ったファイル（${created.join('・')}）と ` : ''}${toSlash(project)} が残っていれば消す`;
    return { failed: `${e?.message ?? e}。戻せなかった: ${left.map(l => `${l.path}（${l.why}）`).join('・')}。手で戻す: ${byHand}` };
  }
  const manual = [];
  const vaultCmd = `git -C ${toSlash(vault)} add -- projects/${name} && git -C ${toSlash(vault)} commit -m "${msg}" -- projects/${name}`;
  const repoErr = mode === 2 ? commitRepo(root, cfiles, msg, env) : null;
  if (repoErr) {
    manual.push(`${repoErr} → 手で: cd ${toSlash(root)} && git add -u -- . && git add -- ${[...cfiles.keys()].join(' ')} && git update-index --chmod=+x -- scripts/verify.sh && git commit -m "${msg}"`);
    manual.push(`vault も手で: ${vaultCmd}`);
  } else {
    const vaultErr = commitVault(vault, name, msg, env);
    if (vaultErr) manual.push(`${vaultErr} → 手で: ${vaultCmd}`);
  }
  return { name, mode, vault, project, code: codeDir, version, untracked: mode === 2 ? untrackedList(root, env) : [], manual };
}

// 終わりの表示（次の手順）
function nextSteps(r) {
  const v = toSlash(r.vault), c = toSlash(r.code);
  return [
    `new-project: ${r.name}（template ${r.version}・モード ${r.mode}）`,
    `  vault : ${toSlash(r.project)}（projects/${r.name} だけをコミットした）`,
    `  コード: ${c}${r.mode === 1 ? '（git init 済み・未コミット）' : '（コミットした）'}`,
    ...(r.untracked.length ? ['  追跡していないファイル（触らず、コミットにも入れていない）:', ...r.untracked.map(f => `    ${f}`)] : []),
    '次の手順:',
    `  1. vault 側（${toSlash(r.project)}）の [ ... ] を埋め、status: template → draft にする`,
    r.mode === 1 ? '  2. コード repo を GitHub Desktop で publish する（Private 推奨）' : '  2. コード repo を push する',
    '  3. vault を push する',
    '  4. コード repo の直下でエージェントを起動する（親フォルダから起動しない。使うのはどちらか一方）:',
    `       cd ${c}`,
    `       claude --add-dir ${v}`,
    `       codex --sandbox workspace-write --add-dir ${v}`,
    '  PC ごとに 1 回: ターン上限 hook と背骨の写し（project_template の scripts/README）。',
    '  Codex: SDD の前に、この repo でターン上限 hook を確かめる（project_template の scripts/README「ハーネスの SDD 適用条件」の ④）。',
    `  Obsidian: projects/${r.name}/plans/_archive/ を「除外するファイル」に足す。`,
  ];
}

// CLI。戻り値 { code, lines }（0 成功・1 止まった／失敗した／コミットできなかった・2 引数の誤り）
export function main(argv, { env = process.env, candidates = VAULT_CANDIDATES } = {}) {
  let a;
  try {
    a = parseArgs({ args: argv, allowPositionals: true, options: { here: { type: 'boolean' }, vault: { type: 'string' } } });
  } catch (e) {
    return { code: 2, lines: [`new-project: 引数が読めない（${e?.message ?? e}）`, USAGE] };
  }
  const { values: o, positionals: p } = a;
  if (o.here ? p.length !== 0 : p.length !== 1)
    return { code: 2, lines: [o.here ? 'new-project: --here には名前を渡さない（フォルダ名が名前になる）' : 'new-project: 名前を 1 つ渡す', USAGE] };
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const r = newProject({ root, mode: o.here ? 2 : 1, name: p[0], vault: o.vault, candidates, env });
  if (r.stopped) return { code: 1, lines: ['new-project: 止まった（何も書いていない）', ...r.stopped.map(w => `  - ${w}`)] };
  if (r.failed) return { code: 1, lines: [`new-project: 失敗した — ${r.failed}`] };
  if (r.manual.length) return { code: 1, lines: ['new-project: コミットできなかった（ファイルは残した）。手で打つ:', ...r.manual.map(m => `  ${m}`)] };
  return { code: 0, lines: nextSteps(r) };
}

// import されたとき（試験）は走らせない。Windows ではパスの大文字・小文字をそろえて比べる
const samePath = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
const invoked = (() => {
  try { return Boolean(process.argv[1]) && samePath(fs.realpathSync(process.argv[1]), fs.realpathSync(fileURLToPath(import.meta.url))); } catch { return false; }
})();
if (invoked) {
  const { code, lines } = main(process.argv.slice(2));
  for (const l of lines) console.log(l);
  process.exitCode = code;
}
