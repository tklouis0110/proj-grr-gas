// v4.9: verify の雛形の任意の節「行数の ratchet」（spec docs/superpowers/specs/2026-11-08-session-start-pending-design.md §2.4、PROCESS §9.2）。
// 一時の git repo に雛形を写し、上限と見る範囲だけを置き換えて回す。PowerShell は Windows の pwsh があるときだけ。
import './git-ceiling.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
function gitBash() {
  const exec = execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim();
  return process.platform === 'win32' ? path.join(exec, '..', '..', '..', 'bin', 'bash.exe') : 'bash';
}
const hasPwsh = process.platform === 'win32' && spawnSync('pwsh', ['-NoProfile', '-Command', 'exit 0']).status === 0;
const lines = (n, last = '\n') => Array.from({ length: n }, (_, i) => `l${i}`).join('\n') + last;

function swap(text, from, to) {
  const t = text.replace(/\r\n/g, '\n');
  assert.ok(t.includes(from), `雛形に ${JSON.stringify(from)} が無い`);
  return t.replace(from, to);
}

// kind: 'sh' | 'ps'。上限 max、見る範囲は src だけ、CHECKS は成功するだけの 1 つ
function repo(t, kind, max) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ratchet-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', ...a], { cwd: dir });
  g('init', '-q');
  g('config', 'core.autocrlf', 'false');
  if (kind === 'sh') {
    let s = fs.readFileSync(path.join(root, 'scripts', 'verify.sh.template'), 'utf8');
    s = swap(s, 'MAX_LINES=0', `MAX_LINES=${max}`);
    s = swap(s, 'RATCHET_PATHS=( "." )', 'RATCHET_PATHS=( "src" )');
    s = swap(s, 'CHECKS=(\n  # "pytest tests/ -q"\n)', 'CHECKS=(\n  "true"\n)');
    fs.mkdirSync(path.join(dir, 'scripts'));
    fs.writeFileSync(path.join(dir, 'scripts', 'verify.sh'), s);
  } else {
    let s = fs.readFileSync(path.join(root, 'scripts', 'verify.ps1.template'), 'utf8');
    s = swap(s, '$MaxLines = 0', `$MaxLines = ${max}`);
    s = swap(s, "$RatchetPaths = @('.')", "$RatchetPaths = @('src')");
    s = swap(s, "$Checks = @(\n  # 'pytest tests/ -q'\n)", "$Checks = @(\n  'exit 0'\n)");
    fs.mkdirSync(path.join(dir, 'scripts'));
    fs.writeFileSync(path.join(dir, 'scripts', 'verify.ps1'), s.startsWith('\uFEFF') ? s : '\uFEFF' + s);
  }
  fs.mkdirSync(path.join(dir, 'src'));
  const put = (f, text) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); };
  const commit = () => { g('add', '-A'); g('commit', '-q', '-m', 'x', '--allow-empty'); };
  // pwsh の Write-Host はパイプへコンソールのコードページで書く（日本語の Windows は 932 など）。試験では UTF-8 にしてから回す
  const verify = () => {
    const r = kind === 'sh'
      ? spawnSync(gitBash(), ['scripts/verify.sh'], { cwd: dir, encoding: 'utf8' })
      : spawnSync('pwsh', ['-NoProfile', '-Command', '[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false; & ./scripts/verify.ps1; exit $LASTEXITCODE'], { cwd: dir, encoding: 'utf8' });
    return { code: r.status, out: (r.stdout ?? '') + (r.stderr ?? '') };
  };
  const oversize = () => {
    const f = path.join(dir, '.verify', 'oversize.txt');
    return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
  };
  return { dir, put, commit, verify, oversize };
}

for (const kind of ['sh', 'ps']) {
  const skip = kind === 'ps' && !hasPwsh ? 'Windows の pwsh が無い' : false;

  test(`${kind}: MAX_LINES 0 does nothing and removes an old candidates file`, { skip }, t => {
    const r = repo(t, kind, 0);
    r.put('src/big.txt', lines(50)); r.put('.verify/oversize.txt', '# verify 2026-01-01 00:00 上限 3\n'); r.commit();
    const v = r.verify();
    assert.equal(v.code, 0, v.out);
    assert.equal(r.oversize(), null);
  });

  test(`${kind}: a new file over the limit fails, tracked or not yet added; an ignored one and one at the limit pass`, { skip }, t => {
    const r = repo(t, kind, 5);
    r.put('.gitignore', 'src/ignored.txt\n.verify/\n');
    r.put('src/ok.txt', lines(5)); r.put('src/ignored.txt', lines(9)); r.commit();
    assert.equal(r.verify().code, 0);
    r.put('src/new.txt', lines(6));                       // まだ add していない
    let v = r.verify();
    assert.equal(v.code, 1, v.out);
    assert.match(v.out, /FAIL: 行数の ratchet — 新しく 5 行を超えたファイル:/);
    assert.match(v.out, /src\/new\.txt（6 行）/);
    assert.ok(!v.out.includes('ignored'), v.out);
    r.commit();
    v = r.verify();
    assert.equal(v.code, 1, v.out);
    assert.match(r.oversize(), /^# verify \d{4}-\d{2}-\d{2} \d{2}:\d{2} 上限 5\n/);
  });

  test(`${kind}: files in the baseline pass silently and go to the candidates file; fixed or deleted ones are listed as gone`, { skip }, t => {
    const r = repo(t, kind, 5);
    // 日本語と空白を含むパス。`:` は Windows のファイル名に使えないので、Windows 以外でだけ混ぜる（`<パス>:<数>` を最後の `:` で分ける）
    const jp = process.platform === 'win32' ? 'src/日本語 の名前.txt' : 'src/日本語 の:名前.txt';
    r.put('.gitignore', '.verify/\n');
    r.put('src/big.txt', lines(6)); r.put(jp, lines(7, ''));   // 末尾の改行が無い 7 行目も数える
    r.put('src/small.txt', lines(3));
    r.put('scripts/verify-oversize.txt', `# 残すもの\r\nsrc/big.txt\r\n${jp}\r\n\r\nsrc/small.txt\r\nsrc/deleted.txt\r\n`);
    r.commit();
    const v = r.verify();
    assert.equal(v.code, 0, v.out);
    assert.ok(!v.out.includes('行数'), `画面には出さない: ${v.out}`);
    const o = r.oversize().split('\n');
    assert.match(o[0], /^# verify .+ 上限 5$/);
    assert.deepEqual(o.slice(1).filter(Boolean).sort(),
      ['gone\t-\tsrc/deleted.txt', 'gone\t-\tsrc/small.txt', 'over\t6\tsrc/big.txt', `over\t7\t${jp}`].sort());
  });

  test(`${kind}: a binary file is not counted`, { skip }, t => {
    const r = repo(t, kind, 5);
    r.put('.gitignore', '.verify/\n');
    fs.writeFileSync(path.join(r.dir, 'src', 'blob.bin'), Buffer.concat([Buffer.from('a\n'.repeat(20)), Buffer.from([0, 1, 2, 0])]));
    r.commit();
    const v = r.verify();
    assert.equal(v.code, 0, v.out);
  });
}

test('the code repo .gitignore ignores the verify candidates', () => {
  assert.ok(fs.readFileSync(path.join(root, 'scripts', 'gitignore.template'), 'utf8').split(/\r?\n/).includes('.verify/'));
});

// ---- fix round 1 ----
function plainDir(t, name = 'ratchet-plain-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), name));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function install(dir, kind, max) {
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  if (kind === 'sh') {
    let s = fs.readFileSync(path.join(root, 'scripts', 'verify.sh.template'), 'utf8');
    s = swap(s, 'MAX_LINES=0', `MAX_LINES=${max}`);
    s = swap(s, 'RATCHET_PATHS=( "." )', 'RATCHET_PATHS=( "src" )');
    s = swap(s, 'CHECKS=(\n  # "pytest tests/ -q"\n)', 'CHECKS=(\n  "true"\n)');
    fs.writeFileSync(path.join(dir, 'scripts', 'verify.sh'), s);
  } else {
    let s = fs.readFileSync(path.join(root, 'scripts', 'verify.ps1.template'), 'utf8');
    s = swap(s, '$MaxLines = 0', `$MaxLines = ${max}`);
    s = swap(s, "$RatchetPaths = @('.')", "$RatchetPaths = @('src')");
    s = swap(s, "$Checks = @(\n  # 'pytest tests/ -q'\n)", "$Checks = @(\n  'exit 0'\n)");
    fs.writeFileSync(path.join(dir, 'scripts', 'verify.ps1'), s.startsWith('﻿') ? s : '﻿' + s);
  }
}
// UTF-8 の前置きなしで回す（利用者が普通に回す形）
function run(dir, kind) {
  const r = kind === 'sh'
    ? spawnSync(gitBash(), ['scripts/verify.sh'], { cwd: dir, encoding: 'utf8' })
    : spawnSync('pwsh', ['-NoProfile', '-Command', '& ./scripts/verify.ps1; exit $LASTEXITCODE'], { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout ?? '') + (r.stderr ?? '') };
}

for (const kind of ['sh', 'ps']) {
  const skip = kind === 'ps' && !hasPwsh ? 'Windows の pwsh が無い' : false;

  test(`${kind}: MAX_LINES 0 outside a git work tree passes silently`, { skip }, t => {
    const dir = plainDir(t);
    install(dir, kind, 0);
    const v = run(dir, kind);
    assert.equal(v.code, 0, v.out);
    assert.ok(!v.out.includes('FAIL'), v.out);
    assert.ok(!fs.existsSync(path.join(dir, '.verify')));
  });
}

test('ps: a repo path with non-ASCII characters works without a UTF-8 console', { skip: !hasPwsh && 'Windows の pwsh が無い' }, t => {
  const parent = plainDir(t, 'ratchet-jp-');
  const dir = path.join(parent, '日本語repo');
  fs.mkdirSync(dir);
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', ...a], { cwd: dir });
  g('init', '-q'); g('config', 'core.autocrlf', 'false');
  install(dir, 'ps', 5);
  fs.writeFileSync(path.join(dir, '.gitignore'), '.verify/\n');
  fs.mkdirSync(path.join(dir, 'src'));
  fs.writeFileSync(path.join(dir, 'src', 'big.txt'), lines(6));
  fs.writeFileSync(path.join(dir, 'scripts', 'verify-oversize.txt'), 'src/big.txt\n');
  g('add', '-A'); g('commit', '-q', '-m', 'x');
  const v = run(dir, 'ps');
  assert.equal(v.code, 0, v.out);
  assert.match(fs.readFileSync(path.join(dir, '.verify', 'oversize.txt'), 'utf8'), /\nover\t6\tsrc\/big\.txt\n/);
  assert.equal(fs.readdirSync(parent).length, 1, '親に余計なフォルダを作らない');
});

// v4.9: verify.sh が書いた .verify/oversize.txt を pending-work の readOversize がそのまま読む（形の往復）
test('pending-work reads what verify.sh writes', async t => {
  const { readOversize } = await import('../pending-work.mjs');
  const r = repo(t, 'sh', 5);
  r.put('.gitignore', '.verify/\n');
  r.put('src/big.txt', lines(6));
  r.put('scripts/verify-oversize.txt', 'src/big.txt\nsrc/gone.txt\n');
  r.commit();
  assert.equal(r.verify().code, 0);
  const o = readOversize(r.oversize());
  assert.equal(o.limit, 5);
  assert.deepEqual(o.over, [{ lines: 6, path: 'src/big.txt' }]);
  assert.deepEqual(o.gone, ['src/gone.txt']);
});

// ---- final fix: git の色設定と BOM つきの基準の一覧 ----
for (const kind of ['sh', 'ps']) {
  const skip = kind === 'ps' && !hasPwsh ? 'Windows の pwsh が無い' : false;
  const colored = r => {
    execFileSync('git', ['config', 'color.ui', 'always'], { cwd: r.dir });
    execFileSync('git', ['config', 'color.grep', 'always'], { cwd: r.dir });
  };

  test(`${kind}: color always does not hide a new file over the limit`, { skip }, t => {
    const r = repo(t, kind, 5);
    colored(r);
    r.put('.gitignore', '.verify/\n');
    r.put('src/new.txt', lines(7)); r.commit();
    const v = r.verify();
    assert.equal(v.code, 1, v.out);
    assert.match(v.out, /src\/new\.txt（7 行）/);
  });

  test(`${kind}: color always keeps a baseline file as over, not gone`, { skip }, t => {
    const r = repo(t, kind, 5);
    colored(r);
    r.put('.gitignore', '.verify/\n');
    r.put('src/big.txt', lines(7));
    r.put('scripts/verify-oversize.txt', 'src/big.txt\n'); r.commit();
    const v = r.verify();
    assert.equal(v.code, 0, v.out);
    const o = r.oversize();
    assert.match(o, /\nover\t7\tsrc\/big\.txt\n/);
    assert.ok(!o.includes('gone'), o);
  });

  test(`${kind}: a baseline file that starts with a BOM is read the same`, { skip }, t => {
    const r = repo(t, kind, 5);
    r.put('.gitignore', '.verify/\n');
    r.put('src/big.txt', lines(7));
    r.put('scripts/verify-oversize.txt', '﻿# 残すもの\nsrc/big.txt\n'); r.commit();
    const v = r.verify();
    assert.equal(v.code, 0, v.out);
    const o = r.oversize();
    assert.match(o, /\nover\t7\tsrc\/big\.txt\n/);
    assert.ok(!o.includes('gone'), o);
  });
}
