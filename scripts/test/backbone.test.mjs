// The engine (superpowers 6.4.1-tp.1 = 6.4.1 + 7 files from 7.0.0 + local rewrites) is assembled from the
// tars in archive/ and backbone/local/, then checked file by file against backbone/MANIFEST-<version>.tsv (v4.7).
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync, execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const VERSION = '6.4.1-tp.1';
const MANIFEST = `backbone/MANIFEST-${VERSION}.tsv`;

// Git Bash, not WSL: on Windows the first `bash` on PATH may be WSL's (PROCESS §9.2).
function gitBash() {
  if (process.platform !== 'win32') return 'bash';
  const exec = execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim();
  return path.join(exec, '..', '..', '..', 'bin', 'bash.exe');
}

// Git Bash's tar cannot open a path that starts with `C:`; hand it `/c/...` (relative paths work too).
const bashPath = p => p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, d) => `/${d.toLowerCase()}`);

const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

// Every file under dir, as a path relative to dir with forward slashes.
function walk(dir, rel = '') {
  return fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap(e => {
    const r = rel ? `${rel}/${e.name}` : e.name;
    return e.isDirectory() ? walk(dir, r) : [r];
  });
}

// MANIFEST rows: lines starting with # and blank lines are not data.
function manifestRows() {
  return read(MANIFEST).split('\n').filter(l => l && !l.startsWith('#')).map(l => {
    const [file, from, sum] = l.split('\t');
    return { file, from, sum };
  });
}

const cleanup = [];
after(() => { for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true }); });
function tmpdir(prefix) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  cleanup.push(d);
  return d;
}

// bash backbone/build <manifest> <archive> <local> <out parent>, cwd = template root. Never rejects.
// A build forks a hash per file, which is slow on Windows, so the two builds below run side by side.
function build(localDir, outParent) {
  return new Promise(resolve => {
    const p = spawn(gitBash(), ['backbone/build', MANIFEST, 'archive', bashPath(localDir), bashPath(outParent)], { cwd: root });
    let stdout = '', stderr = '';
    p.stdout.on('data', d => { stdout += d; });
    p.stderr.on('data', d => { stderr += d; });
    p.on('error', e => resolve({ status: -1, stdout, stderr: String(e) }));
    p.on('close', status => resolve({ status, stdout, stderr }));
  });
}

// The intact build, shared by the tests that only read it.
const assembledParent = tmpdir('backbone-build-');
const assembledRun = build(path.join(root, 'backbone', 'local'), assembledParent);

// A copy of backbone/local with one byte changed.
const corruptParent = tmpdir('backbone-corrupt-');
const corruptRun = (async () => {
  try {
    const localCopy = path.join(tmpdir('backbone-local-'), 'local');
    fs.cpSync(path.join(root, 'backbone', 'local'), localCopy, { recursive: true });
    const victim = path.join(localCopy, VERSION, '.claude-plugin', 'plugin.json');
    const bytes = fs.readFileSync(victim);
    bytes[bytes.length - 1] ^= 0xff; // change exactly one byte
    fs.writeFileSync(victim, bytes);
    return await build(localCopy, corruptParent);
  } catch (e) {
    return { status: -1, stdout: '', stderr: String(e) };
  }
})();

test(`build assembles ${VERSION} from archive and local`, async () => {
  const r = await assembledRun, dir = path.join(assembledParent, VERSION);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const rows = manifestRows();
  assert.equal(rows.length, 231, 'data rows in the MANIFEST');
  const files = walk(dir);
  assert.equal(files.length, rows.length, 'files in the assembled engine');
  const bad = rows.filter(row => !fs.existsSync(path.join(dir, row.file)) || sha256(path.join(dir, row.file)) !== row.sum);
  assert.deepEqual(bad.map(b => b.file), []);
});

test('build stops on a corrupted local file', async () => {
  const r = await corruptRun;
  assert.notEqual(r.status, 0, 'a corrupted local file must stop the build');
  assert.match(r.stderr, /sha256/);
  assert(!fs.existsSync(path.join(corruptParent, VERSION)), 'no engine is left behind');
});

test('marketplace names and versions', async () => {
  const r = await assembledRun, dir = path.join(assembledParent, VERSION);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const json = rel => JSON.parse(fs.readFileSync(path.join(dir, rel), 'utf8'));
  assert.equal(json('.claude-plugin/marketplace.json').name, 'superpowers-tp');
  assert.equal(json('.agents/plugins/marketplace.json').name, 'superpowers-tp');
  // Codex reads a `url` source as a git clone; the engine copy is not a git repository, so it must be a local path.
  assert.deepEqual(json('.agents/plugins/marketplace.json').plugins[0].source, { source: 'local', path: './' });
  assert.equal(json('.claude-plugin/plugin.json').version, VERSION);
  assert.equal(json('.codex-plugin/plugin.json').version, VERSION);
  assert.equal(json('package.json').version, VERSION);
  assert.equal(json('.codex-plugin/plugin.json').name, 'superpowers');
});

test('local keeps bytes', () => {
  const rel = `backbone/local/${VERSION}/.hermes-plugin/plugin.yaml`;
  assert(!fs.readFileSync(path.join(root, rel)).includes('\r'), 'plugin.yaml keeps upstream LF');
  const attr = execFileSync('git', ['-C', root, 'check-attr', 'text', '--', rel], { encoding: 'utf8' });
  assert.match(attr, /text: unset\s*$/, attr);
});

// Upstream superpowers is LF. A tar made from a checkout that converts line endings gives the scripts a CRLF
// shebang, and macOS cannot start them (`env: bash\r`).
test('engine keeps upstream LF line endings', async () => {
  const r = await assembledRun, dir = path.join(assembledParent, VERSION);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const crlf = walk(dir).filter(f => {
    const bytes = fs.readFileSync(path.join(dir, f));
    return !bytes.includes(0) && bytes.includes('\r'); // a file with a NUL byte is binary (the PNG header has \r\n)
  });
  assert.deepEqual(crlf, []);
});

// The template's .gitignore drops every package.json (junk guard); the engine's package.json must still be committed,
// or a fresh clone cannot build. --no-index judges the rules whether or not the file is tracked yet.
// macOS の bash 3.2 は UTF-8 のロケールで `$path（` の全角の文字のバイトまで変数の名前として読み、set -u で止まる。
// そのとき EXIT の trap の $? は直前のコマンドの 0 になりうるので、最後まで来たときだけ旗を立てて 0 で終える。
test('build and make-manifest never put a full-width character right after a bare $variable, and exit 0 only when they reach the end (macOS bash 3.2)', () => {
  const bareVarThenWide = /\$[A-Za-z_][A-Za-z0-9_]*[^\x00-\x7f]/;
  for (const f of ['backbone/build', 'backbone/make-manifest']) {
    const lines = read(f).split('\n');
    const bad = lines.map((l, i) => `${i + 1}: ${l}`).filter((l, i) => !/^\s*#/.test(lines[i]) && bareVarThenWide.test(lines[i]));
    assert.deepEqual(bad, [], `${f}: wrap the variable as \${name} before a full-width character`);
    assert.match(read(f), /^ok=0$/m, `${f}: the flag starts at 0`);
    assert.match(read(f), /^trap '.*\[ "\$ok" != 1 \].*' EXIT$/m, `${f}: the EXIT trap turns 0 into 1 unless the flag is set`);
    assert.match(read(f), /^ok=1\n$/m, `${f}: the flag is set on the last line`);
    assert(read(f).endsWith('ok=1\n'), `${f}: ok=1 is the last line`);
  }
  // the scan itself catches the shape that broke on the Mac
  assert(bareVarThenWide.test('echo "build: sha256 が合わない: $path（MANIFEST"'));
  assert(!bareVarThenWide.test('echo "build: sha256 が合わない: ${path}（MANIFEST"'));
});

test('make-manifest stops when the base version folder is missing', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-base-'));
  try {
    fs.writeFileSync(path.join(d, 'adopt.tsv'), '');
    const r = spawnSync(gitBash(), [bashPath(path.join(root, 'backbone', 'make-manifest')), 'x-tp.1', '9.9.9', 'adopt.tsv', 'up', 'local'], { cwd: d, encoding: 'utf8' });
    assert.notEqual(r.status, 0, r.stdout);
    assert.match(r.stderr, /up\/9\.9\.9 が無い/);
    assert.equal(r.stdout, '', 'no partial MANIFEST');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('no file under backbone/ is ignored by .gitignore', () => {
  const files = walk(path.join(root, 'backbone')).map(f => `backbone/${f}`);
  assert(files.includes(`backbone/local/${VERSION}/package.json`), 'the engine package.json is there');
  const r = spawnSync('git', ['-C', root, 'check-ignore', '--no-index', '--', ...files], { encoding: 'utf8' });
  assert.equal(r.status, 1, `ignored by .gitignore:
${r.stdout}`); // 1 = none of the paths is ignored
});

test('manifest counts by source', () => {
  const rows = manifestRows();
  const count = from => rows.filter(row => row.from === from).length;
  assert.equal(count('6.4.1'), 212);
  assert.equal(count('7.0.0'), 7);
  assert.equal(count('local'), 12);
  const json = JSON.parse(read('backbone/backbone.json'));
  assert.equal(read(MANIFEST).split('\n')[0], `# version: ${json.version}`);
  assert.equal(json.version, VERSION);
  assert.equal(json.marketplace, 'superpowers-tp');
  assert.deepEqual(json.upstream, [
    { version: '6.4.1', sha: '5bf4e78011075bcfc0dc295f0724994cd123ee71' },
    { version: '7.0.0', sha: 'bb92a77741419a4ab5f06e711a283343f1ada0c3' },
  ]);
  const used = [...new Set(rows.map(row => row.from).filter(f => f !== 'local'))].sort();
  assert.deepEqual(json.upstream.map(u => u.version).sort(), used);
});

test('archive sums', () => {
  const lines = read('archive/SHA256SUMS').split('\n').filter(Boolean);
  const sums = new Map();
  for (const line of lines) {
    const m = /^([0-9a-f]{64}) \*(.+)$/.exec(line);
    assert(m, `SHA256SUMS line has the "<sha256> *<name>" form: ${line}`);
    assert.equal(sha256(path.join(root, 'archive', m[2])), m[1], m[2]);
    sums.set(m[2], m[1]);
  }
  assert.equal(sums.get('superpowers-7.0.0.tar.gz'), '865cb55ebc73a8a92618aed0bec4726827e7248ba1847adc3bbcc6c1e71a8847');
});

test('machine-wide tools are not distributed', () => {
  const lines = read('scripts/harness-files.txt').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  assert.deepEqual(lines.filter(l => l.startsWith('backbone/')), []);
  assert(!lines.includes('scripts/check-backbone.mjs'));
  assert(!lines.includes('scripts/plugin-updates.mjs'));
});
