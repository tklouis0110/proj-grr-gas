// check-backbone — 各ハーネスが読む superpowers が <写し> の MANIFEST と同じか、cwd の pointer の前もっての答えが
// <写し> の写しと同じか（spec docs/superpowers/specs/2026-11-03-backbone-decoupling-design.md §2.3）。
// フィクスチャは一時フォルダに作る: <写し>（backbone.json・3 ファイルの MANIFEST・pre-answers.md・エンジン）、
// home（3 ハーネスの設定がそれぞれのエンジンの写しを指す）、cwd（印のある CLAUDE.md）、偽の run（ハーネスの JSON）。
// 期待は fixture の作り方から決める（同じバイト → 0、1 バイト変える → 1）。本物の ~/.claude などには触れない。
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { extractBackbone, readManifest, compareTree, runCommand, check, install, checkRoles, diskLines, DISK_WARN_GB, DISK_STOP_GB } from '../check-backbone.mjs';

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'check-backbone.mjs');
const VERSION = '6.4.1-tp.1';
const MARKET = 'superpowers-tp';
const ID = `superpowers@${MARKET}`;
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const BLOCK = '<!-- backbone:start — 印の間はアダプタの前もっての答えの写し -->\n**前もっての答え**:\n\n- 一つ目の答え\n- 二つ目の答え\n<!-- backbone:end -->\n';
const ENGINE_FILES = {
  '.claude-plugin/plugin.json': `{"name":"superpowers","version":"${VERSION}"}\n`,
  '.opencode/plugins/superpowers.js': 'export const SuperpowersPlugin = async () => ({});\n',
  'skills/using-superpowers/SKILL.md': '---\nname: using-superpowers\n---\n本文\n',
};
const manifestText = () => `# version: ${VERSION}\n# 列: パス・元の版・sha256\n`
  + Object.entries(ENGINE_FILES).map(([p, s]) => `${p}\t${p.endsWith('.json') ? 'local' : '6.4.1'}\t${sha(s)}\n`).join('');

const bases = [];
after(() => { for (const b of bases) fs.rmSync(b, { recursive: true, force: true }); });
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'check-backbone-')); bases.push(d); return d; };
const write = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const writeEngine = dir => {
  for (const [p, s] of Object.entries(ENGINE_FILES)) write(path.join(dir, p), s);
  write(path.join(dir, 'package.json'), '{"type":"module"}\n');   // MANIFEST に無いファイル（数えない）
};
const has = (lines, s) => lines.some(l => l.includes(s));
const corrupt = f => fs.appendFileSync(f, 'x');

// 役の写し（v4.10）: gstack 1 本と SOURCE.md・業務 3 本。起動の確かめが OK になる最小の形（中身は試験の作り物）
const ROLE_TEXT = '# Testing Review Brief\n\nScope: 役の写しの試験\n';
const ROLE_FILES = {
  'gstack/testing.md': ROLE_TEXT,
  'gstack/SOURCE.md': `# 写し\n\n- タグ: v0.0.0.0\n\n| ファイル | sha256 |\n|---|---|\n| testing.md | ${sha(ROLE_TEXT)} |\n`,
  'business/accounting-audit.md': '# 経理・監査\n',
  'business/data-quality.md': '# データの品質\n',
  'business/field-ops.md': '# 現場\n',
};
const writeRoleTree = dir => { for (const [p, s] of Object.entries(ROLE_FILES)) write(path.join(dir, ...p.split('/')), s); };
// <写し> に役・包み・review-roles を書く（--install が写す物の形）
function writeRoles(root) {
  writeRoleTree(path.join(root, 'roles'));
  write(path.join(root, 'prompts', 'role-review.md'), '# 包み\n');
  write(path.join(root, 'review-roles.mjs'), '// review-roles の写し\n');
}

function fixture() {
  const base = tmp();
  const root = path.join(base, 'superpowers-tp');           // <写し>
  const engine = path.join(root, VERSION);                    // <写し>/<版>（OpenCode が読む）
  const home = path.join(base, 'home');
  const cwd = path.join(base, 'project');
  write(path.join(root, 'backbone.json'), JSON.stringify({ version: VERSION, marketplace: MARKET, upstream: [] }, null, 2) + '\n');
  write(path.join(root, `MANIFEST-${VERSION}.tsv`), manifestText());
  write(path.join(root, 'pre-answers.md'), BLOCK);
  writeRoles(root);
  writeEngine(engine);

  const claudeDir = path.join(home, '.claude', 'plugins', 'cache', MARKET, 'superpowers', VERSION);
  writeEngine(claudeDir);
  const installed = { version: 2, plugins: {
    [ID]: [{ scope: 'user', installPath: claudeDir, version: VERSION, installedAt: '2026-11-03T00:00:00.000Z', lastUpdated: '2026-11-03T00:00:00.000Z' }],
    'code-review@claude-plugins-official': [{ scope: 'user', installPath: path.join(home, 'elsewhere'), version: '1.0.0' }],
  } };
  write(path.join(home, '.claude', 'plugins', 'installed_plugins.json'), JSON.stringify(installed, null, 2));

  const codexDir = path.join(home, '.codex', 'plugins', 'cache', MARKET, 'superpowers', VERSION);
  writeEngine(codexDir);

  const oc = path.join(home, '.config', 'opencode');
  write(path.join(oc, 'opencode.jsonc'), JSON.stringify({ $schema: 'https://opencode.ai/config.json', skills: { paths: [path.join(engine, 'skills')] } }, null, 2));
  const pluginUrl = pathToFileURL(path.join(engine, '.opencode', 'plugins', 'superpowers.js')).href;
  write(path.join(oc, 'plugin', 'superpowers.js'), `// Global OpenCode plugin: re-exports the superpowers bootstrap hook from the engine.\nexport { SuperpowersPlugin } from "${pluginUrl}"\n`);
  write(path.join(oc, 'plugin', 'english-mode.js'), 'throw new Error("check-backbone must not read other plugins");\n');

  write(path.join(cwd, 'CLAUDE.md'), `# project\n\n## 工程\n\n${BLOCK}\n## セッション運用\n`);

  const lists = {
    claude: [
      { id: ID, version: VERSION, scope: 'user', enabled: true, installPath: claudeDir, installedAt: '', lastUpdated: '', projectEnabled: true },
      { id: 'code-review@claude-plugins-official', version: '1.0.0', scope: 'user', enabled: true },
    ],
    codex: { installed: [
      { pluginId: ID, name: 'superpowers', marketplaceName: MARKET, version: VERSION, installed: true, enabled: true, source: { source: 'local', path: engine }, installPolicy: 'AVAILABLE', authPolicy: 'ON_INSTALL' },
      { pluginId: 'gmail@openai-curated-remote', name: 'gmail', marketplaceName: 'openai-curated-remote', version: '1.0.0', installed: true, enabled: true, source: { source: 'remote' } },
    ], available: [] },
  };
  const replies = {};
  const calls = [];
  const run = (cmd, args) => {
    calls.push([cmd, ...args]);
    if (args.join(' ') !== 'plugin list --json') return { status: 2, stdout: '' };   // 読むだけのコマンドしか呼ばない
    if (replies[cmd]) return replies[cmd];
    return { status: 0, stdout: JSON.stringify(lists[cmd]) };
  };
  const opts = (extra = {}) => ({ root, home, cwd, run, ...extra });
  return { base, root, engine, home, cwd, oc, claudeDir, codexDir, installed, lists, replies, calls, run, opts };
}

test('all harnesses match', async () => {
  const f = fixture();
  const { code, lines } = await check(f.opts());
  assert.equal(code, 0, lines.join('\n'));
  assert.equal(lines.at(-1), 'check-backbone: 0');
  assert.ok(!lines.some(l => l.startsWith('NG ')), lines.join('\n'));
  assert.ok(lines.every(l => /^(OK |NG |-- |check-backbone: )/.test(l)), lines.join('\n'));
  assert.deepEqual(f.calls.map(c => c.join(' ')).sort(), ['claude plugin list --json', 'codex plugin list --json']);
});

test('claude corrupted file', async () => {
  const f = fixture();
  corrupt(path.join(f.claudeDir, 'skills', 'using-superpowers', 'SKILL.md'));
  const { code, lines } = await check(f.opts({ harness: 'claude' }));
  assert.equal(code, 1);
  assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('skills/using-superpowers/SKILL.md')), lines.join('\n'));
});

test('claude not installed but config exists', async () => {
  const f = fixture();
  delete f.installed.plugins[ID];
  write(path.join(f.home, '.claude', 'plugins', 'installed_plugins.json'), JSON.stringify(f.installed));
  const { code, lines } = await check(f.opts({ harness: 'claude' }));
  assert.equal(code, 1);
  assert.ok(has(lines, '見つからない'), lines.join('\n'));
});

test('claude installed_plugins.json missing', async () => {
  const f = fixture();
  fs.rmSync(path.join(f.home, '.claude', 'plugins', 'installed_plugins.json'));
  const { code, lines } = await check(f.opts({ harness: 'claude' }));
  assert.equal(code, 1);
  assert.ok(has(lines, '見つからない'), lines.join('\n'));
});

test('claude double registration', async () => {
  const f = fixture();
  f.installed.plugins['superpowers@claude-plugins-official'] = [{ scope: 'user', installPath: path.join(f.home, 'official'), version: '7.0.0' }];
  write(path.join(f.home, '.claude', 'plugins', 'installed_plugins.json'), JSON.stringify(f.installed));
  const { code, lines } = await check(f.opts({ harness: 'claude' }));
  assert.equal(code, 1);
  assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('2 重登録') && l.includes(ID) && l.includes('superpowers@claude-plugins-official')), lines.join('\n'));
});

test('claude disabled in plugin list', async () => {
  const f = fixture();
  f.lists.claude[0].enabled = false;
  const { code, lines } = await check(f.opts({ harness: 'claude' }));
  assert.equal(code, 1, lines.join('\n'));
});

test('codex double registration', async () => {
  const f = fixture();
  f.lists.codex.installed.push({ pluginId: 'superpowers@openai-curated-remote', name: 'superpowers', marketplaceName: 'openai-curated-remote', version: '7.0.1', installed: true, enabled: true, source: { source: 'remote' } });
  const { code, lines } = await check(f.opts({ harness: 'codex' }));
  assert.equal(code, 1);
  assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('2 重登録')), lines.join('\n'));
});

test('codex list timeout falls back to cache (one folder)', async () => {
  const f = fixture();
  f.replies.codex = { status: null, stdout: '' };
  const { code, lines } = await check(f.opts({ harness: 'codex' }));
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('-- ') && l.includes('未確認')), lines.join('\n'));
});

test('codex list fails and cache has two folders', async () => {
  const f = fixture();
  f.replies.codex = { status: 1, stdout: '' };
  writeEngine(path.join(f.home, '.codex', 'plugins', 'cache', 'claude-plugins-official', 'superpowers', '7.0.0'));
  const { code, lines } = await check(f.opts({ harness: 'codex' }));
  assert.equal(code, 1, lines.join('\n'));
  assert.ok(has(lines, '未確認'), lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('フォルダが 2 つ')), lines.join('\n'));
});

test('codex not installed is skipped', async () => {
  const f = fixture();
  fs.rmSync(path.join(f.home, '.codex'), { recursive: true });
  const { code, lines } = await check(f.opts());
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('-- ') && l.includes('codex') && l.includes('入っていない')), lines.join('\n'));
  assert.ok(!f.calls.some(c => c[0] === 'codex'));
});

test('harness flag keeps other mismatches informational', async () => {
  const f = fixture();
  corrupt(path.join(f.engine, 'skills', 'using-superpowers', 'SKILL.md'));   // OpenCode が読むエンジンだけ壊す
  const { code, lines } = await check(f.opts({ harness: 'claude' }));
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('-- （ほかのハーネス）') && l.includes('opencode')), lines.join('\n'));
});

// 厳しく見ないハーネスにはファイルだけで分かる見方を当てる（起動時に、ほかのハーネスの遅いコマンドを待たない）
test('non-strict harnesses run no commands', async () => {
  const f = fixture();   // claude・codex の設定のフォルダはある
  const { code, lines } = await check(f.opts({ harness: 'opencode' }));
  assert.equal(code, 0, lines.join('\n'));
  assert.deepEqual(f.calls, []);
  assert.ok(lines.some(l => l.startsWith('OK claude: ') && l.includes('MANIFEST と一致')), lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('-- （ほかのハーネス）codex: ') && l.includes('走らせず')), lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('OK codex: ') && l.includes('MANIFEST と一致')), lines.join('\n'));
});

test('strict harness still runs its command', async () => {
  const f = fixture();
  const { code, lines } = await check(f.opts({ harness: 'codex' }));
  assert.equal(code, 0, lines.join('\n'));
  assert.deepEqual(f.calls.map(c => c.join(' ')), ['codex plugin list --json']);
  assert.ok(lines.some(l => l.startsWith('OK ') && l.includes('有効（codex plugin list）')), lines.join('\n'));
});

test('no harness flag is strict for all', async () => {
  const f = fixture();
  corrupt(path.join(f.engine, 'skills', 'using-superpowers', 'SKILL.md'));
  const { code, lines } = await check(f.opts());
  assert.equal(code, 1);
  assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('opencode')), lines.join('\n'));
});

test('harness marks are ignored', async () => {
  const f = fixture();
  for (const d of [f.claudeDir, f.codexDir, f.engine]) {
    write(path.join(d, '.in_use', 'x'), '12345');
    write(path.join(d, '.orphaned_at'), '1762128000000');
  }
  const { code, lines } = await check(f.opts());
  assert.equal(code, 0, lines.join('\n'));
});

test('pre-answers differ by one byte', async () => {
  const f = fixture();
  write(path.join(f.cwd, 'CLAUDE.md'), `# project\n\n${BLOCK.replace('二つ目', '二つめ')}\n`);
  const { code, lines } = await check(f.opts({ harness: 'claude' }));
  assert.equal(code, 1);
  assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('前もっての答えが違う（このプロジェクトの pointer とこのマシンの写しの版をそろえる。古い側を新しくする）')), lines.join('\n'));
});

test('pre-answers CRLF', async () => {
  const f = fixture();
  write(path.join(f.cwd, 'CLAUDE.md'), `# project\n\n${BLOCK}\n## セッション運用\n`.replace(/\n/g, '\r\n'));
  const { code, lines } = await check(f.opts({ harness: 'claude' }));
  assert.equal(code, 0, lines.join('\n'));
});

test('no pointer in cwd', async () => {
  const f = fixture();
  fs.rmSync(path.join(f.cwd, 'CLAUDE.md'));
  const { code, lines } = await check(f.opts({ harness: 'claude' }));
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('-- ') && l.includes('照合しない')), lines.join('\n'));
});

test('AGENTS.md is read when CLAUDE.md is absent', async () => {
  const f = fixture();
  fs.rmSync(path.join(f.cwd, 'CLAUDE.md'));
  write(path.join(f.cwd, 'AGENTS.md'), `# project\n\n${BLOCK.replace('一つ目', '一つめ')}`);
  const { code, lines } = await check(f.opts({ harness: 'codex' }));
  assert.equal(code, 1);
  assert.ok(has(lines, '前もっての答えが違う'), lines.join('\n'));
});

// Each harness's own entry file comes first: Codex and OpenCode read AGENTS.md, Claude Code reads CLAUDE.md.
test('the harness entry file is compared first', async () => {
  const f = fixture();
  write(path.join(f.cwd, 'AGENTS.md'), `# project\n\n${BLOCK.replace('一つ目', '一つめ')}`);   // CLAUDE.md stays the same as the copy
  for (const harness of ['codex', 'opencode']) {
    const { code, lines } = await check(f.opts({ harness }));
    assert.equal(code, 1, `${harness}\n${lines.join('\n')}`);
    assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('前もっての答えが違う') && l.includes('AGENTS.md')), lines.join('\n'));
  }
  for (const harness of ['claude', undefined]) {
    const { code, lines } = await check(f.opts({ harness }));
    assert.equal(code, 0, `${harness}\n${lines.join('\n')}`);
    assert.ok(lines.some(l => l.startsWith('OK ') && l.includes('CLAUDE.md')), lines.join('\n'));
  }
});

test('missing pre-answers copy is NG', async () => {
  const f = fixture();
  fs.rmSync(path.join(f.root, 'pre-answers.md'));
  const { code, lines } = await check(f.opts({ harness: 'claude' }));
  assert.equal(code, 1);
  assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('pre-answers.md')), lines.join('\n'));
});

test('plugin-updates diff is one line', async () => {
  const f = fixture();
  write(path.join(f.root, 'plugin-updates.json'), JSON.stringify({ date: '2026-11-03', table: 'C:/Dev/GitHub/vault/AI/Context/PLUGIN_UPDATES_windows.md', diffs: 2 }));
  const { code, lines } = await check(f.opts());
  assert.equal(code, 0, lines.join('\n'));
  const hits = lines.filter(l => l.includes('プラグインの更新の差'));
  assert.equal(hits.length, 1, lines.join('\n'));
  assert.ok(hits[0].startsWith('-- ') && hits[0].includes('2 件') && hits[0].includes('2026-11-03'), hits[0]);
});

// The monthly job stopped running: a check older than 35 days is one line, and the exit code stays 0.
test('old plugin-updates date is one line', async () => {
  const f = fixture();
  const pu = path.join(f.root, 'plugin-updates.json');
  write(pu, JSON.stringify({ date: '2026-01-01', table: 'x', diffs: 0 }));
  let { code, lines } = await check(f.opts());
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(lines.includes('-- プラグインの更新の確認が 2026-01-01 から回っていない'), lines.join('\n'));
  const d = new Date(), p = n => String(n).padStart(2, '0');
  write(pu, JSON.stringify({ date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, table: 'x', diffs: 0 }));
  ({ code, lines } = await check(f.opts()));
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(!lines.some(l => l.includes('回っていない')), lines.join('\n'));
});

test('opencode reads another harness cache', async () => {
  const f = fixture();
  write(path.join(f.oc, 'opencode.jsonc'), JSON.stringify({ skills: { paths: [path.join(f.claudeDir, 'skills')] } }));
  write(path.join(f.oc, 'plugin', 'superpowers.js'), `export { SuperpowersPlugin } from "${pathToFileURL(path.join(f.claudeDir, '.opencode', 'plugins', 'superpowers.js')).href}"\n`);
  const { code, lines } = await check(f.opts({ harness: 'opencode' }));
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('-- ') && l.includes('別のハーネスのキャッシュ')), lines.join('\n'));
});

test('opencode does not import an unverified plugin', async () => {
  const f = fixture();
  const marker = path.join(f.base, 'imported.txt');
  // MANIFEST と違うプラグイン（import されると印のファイルを書く）。確かめる前に動かしてはいけない
  fs.writeFileSync(path.join(f.engine, '.opencode', 'plugins', 'superpowers.js'),
    `import fs from 'node:fs';\nfs.writeFileSync(${JSON.stringify(marker)}, 'x');\nexport const SuperpowersPlugin = async () => ({});\n`);
  const { code, lines } = await check(f.opts({ harness: 'opencode' }));
  assert.equal(code, 1, lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('.opencode/plugins/superpowers.js')), lines.join('\n'));
  assert.ok(!fs.existsSync(marker), 'the unverified plugin was imported');
  assert.ok(!lines.some(l => l.startsWith('OK ') && l.includes('import')), lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('-- ') && l.includes('import を飛ばした')), lines.join('\n'));
});

// import されると印のファイルを書くプラグインを、MANIFEST の sha256 も合わせてエンジンに置く（中身の照合だけでは止まらない）
function sideEffectPlugin(f) {
  const marker = path.join(f.base, 'imported.txt');
  const src = `import fs from 'node:fs';\nfs.writeFileSync(${JSON.stringify(marker)}, 'x');\nexport const SuperpowersPlugin = async () => ({});\n`;
  fs.writeFileSync(path.join(f.engine, '.opencode', 'plugins', 'superpowers.js'), src);
  const text = manifestText().replace(sha(ENGINE_FILES['.opencode/plugins/superpowers.js']), sha(src));
  write(path.join(f.root, `MANIFEST-${VERSION}.tsv`), text);
  return { marker, text };
}

test('opencode does not import a plugin outside the MANIFEST', async () => {
  const f = fixture();
  const { marker, text } = sideEffectPlugin(f);
  write(path.join(f.root, `MANIFEST-${VERSION}.tsv`), text.split('\n').filter(l => !l.startsWith('.opencode/plugins/superpowers.js\t')).join('\n'));
  const { code, lines } = await check(f.opts({ harness: 'opencode' }));
  assert.equal(code, 1, lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('MANIFEST に無い')), lines.join('\n'));
  assert.ok(!fs.existsSync(marker), 'a plugin outside the MANIFEST was imported');
});

test('opencode does not import when roots disagree', async () => {
  const f = fixture();
  const { marker } = sideEffectPlugin(f);
  write(path.join(f.oc, 'opencode.jsonc'), JSON.stringify({ skills: { paths: [path.join(f.claudeDir, 'skills')] } }));
  const { code, lines } = await check(f.opts({ harness: 'opencode' }));
  assert.equal(code, 1, lines.join('\n'));
  assert.ok(has(lines, '食い違う'), lines.join('\n'));
  assert.ok(!fs.existsSync(marker), 'the plugin was imported although the engine root is not settled');
});

test('opencode forward-slash paths', async () => {
  const f = fixture();
  let skills = path.join(f.engine, 'skills').replace(/\\/g, '/');
  if (process.platform === 'win32') skills = skills.toLowerCase();   // Windows では大文字小文字も違えて書く
  write(path.join(f.oc, 'opencode.jsonc'), JSON.stringify({ skills: { paths: [skills] } }));
  // プラグインは file:/// の URL（fixture の既定と同じ）。skills.paths とは書き方の違う同じ根
  const { code, lines } = await check(f.opts({ harness: 'opencode' }));
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(!has(lines, '食い違う'), lines.join('\n'));
});

test('opencode skills path missing', async () => {
  const f = fixture();
  const gone = path.join(f.base, 'nowhere', 'superpowers', 'skills');
  write(path.join(f.oc, 'opencode.jsonc'), JSON.stringify({ skills: { paths: [path.join(f.engine, 'skills'), gone] } }));
  const { code, lines } = await check(f.opts({ harness: 'opencode' }));
  assert.equal(code, 1);
  assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('向き先が無い')), lines.join('\n'));
});

// 切り替えの途中（spec §2.4 は skills.paths と plugin/superpowers.js の 2 つを向ける）: 片方だけでは 0 にしない
test('opencode plugin stub missing is NG', async () => {
  const f = fixture();
  fs.rmSync(path.join(f.oc, 'plugin', 'superpowers.js'));   // skills.paths は正しいまま
  const strict = await check(f.opts({ harness: 'opencode' }));
  assert.equal(strict.code, 1, strict.lines.join('\n'));
  assert.ok(strict.lines.some(l => l.startsWith('NG ') && l.includes('plugin/superpowers.js が無い')), strict.lines.join('\n'));
  const other = await check(f.opts({ harness: 'claude' }));
  assert.equal(other.code, 0, other.lines.join('\n'));
  assert.ok(other.lines.some(l => l.startsWith('-- （ほかのハーネス）') && l.includes('plugin/superpowers.js が無い')), other.lines.join('\n'));
});

test('opencode skills.paths without superpowers is NG', async () => {
  const f = fixture();
  const others = path.join(f.base, 'my-skills');
  write(path.join(others, 'note', 'SKILL.md'), '---\nname: note\n---\n');
  write(path.join(f.oc, 'opencode.jsonc'), JSON.stringify({ $schema: 'https://opencode.ai/config.json', skills: { paths: [others] } }));   // プラグインは正しいまま
  const { code, lines } = await check(f.opts({ harness: 'opencode' }));
  assert.equal(code, 1, lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('skills.paths に superpowers が無い')), lines.join('\n'));
});

test('opencode config folder without superpowers is not found', async () => {
  const f = fixture();
  fs.rmSync(path.join(f.oc, 'plugin', 'superpowers.js'));
  write(path.join(f.oc, 'opencode.jsonc'), '{ "skills": { "paths": [] } }\n');
  const { code, lines } = await check(f.opts({ harness: 'opencode' }));
  assert.equal(code, 1, lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('opencode') && l.includes('見つからない')), lines.join('\n'));
});

test('opencode plugin that cannot be imported is NG', async () => {
  const f = fixture();
  fs.writeFileSync(path.join(f.engine, '.opencode', 'plugins', 'superpowers.js'), 'export const = ;\n');
  // MANIFEST の sha256 も合わせ、import できないことだけで赤になるようにする
  const text = manifestText().replace(sha(ENGINE_FILES['.opencode/plugins/superpowers.js']), sha('export const = ;\n'));
  write(path.join(f.root, `MANIFEST-${VERSION}.tsv`), text);
  const { code, lines } = await check(f.opts({ harness: 'opencode' }));
  assert.equal(code, 1);
  assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('import')), lines.join('\n'));
});

test('jsonc comments', async () => {
  const f = fixture();
  const skills = JSON.stringify(path.join(f.engine, 'skills'));
  write(path.join(f.oc, 'opencode.jsonc'), [
    '// OpenCode の設定（// と /* */ のコメント、末尾のカンマ）',
    '{',
    '  "$schema": "https://opencode.ai/config.json", // 文字列の中の // は残す',
    '  /* ブロックの',
    '     コメント */',
    '  "note": "file:///C:/not/a/comment /* nor this */",',
    '  "skills": {',
    `    "paths": [${skills},],`,
    '  },',
    '}',
    '',
  ].join('\n'));
  const { code, lines } = await check(f.opts({ harness: 'opencode' }));
  assert.equal(code, 0, lines.join('\n'));
});

test('missing root runs no harness command', async () => {
  const f = fixture();
  fs.rmSync(path.join(f.root, 'backbone.json'));
  const { code, lines } = await check(f.opts());
  assert.equal(code, 1);
  assert.ok(lines.some(l => l.startsWith('NG ') && l.includes('写しが無い')), lines.join('\n'));
  assert.equal(lines.at(-1), 'check-backbone: 1');
  assert.equal(f.calls.length, 0);
});

test('missing manifest runs no harness command', async () => {
  const f = fixture();
  fs.rmSync(path.join(f.root, `MANIFEST-${VERSION}.tsv`));
  const { code, lines } = await check(f.opts());
  assert.equal(code, 1);
  assert.ok(has(lines, '写しが無い'), lines.join('\n'));
  assert.equal(f.calls.length, 0);
});

test('a throwing run does not throw', async () => {
  const f = fixture();
  const { code, lines } = await check(f.opts({ run: () => { throw new Error('boom'); } }));
  assert.equal(lines.at(-1), `check-backbone: ${code}`);
  assert.ok(has(lines, '未確認'), lines.join('\n'));
});

test('run command times out', async () => {
  const here = process.cwd();
  const dir = tmp();
  process.chdir(dir);
  try {
    const t0 = Date.now();
    const r = await runCommand(process.execPath, ['-e', 'setTimeout(()=>{}, 60000)'], 500);
    assert.equal(r.status, null);
    assert.ok(Date.now() - t0 < 5000, `took ${Date.now() - t0} ms`);
    assert.deepEqual(fs.readdirSync(dir), []);   // shell を通すと cmd.exe が > をリダイレクトにして "{}" ができる
  } finally {
    process.chdir(here);
  }
});

test('run command timeout kills the process tree', async () => {
  // 子が孫を 1 つ立て（孫は stdout のパイプを持ったまま待つ）、2 つの pid を書いてから待つ。時間切れの後、どちらも残っていない。
  // Windows の孫は detached（libuv の job object から外れ、親が死んでも残る。taskkill /T だけが止める）。
  // ほかの OS の孫は同じプロセスのグループ（グループごとの kill だけが止める。子だけの kill では残る）。
  const detached = process.platform === 'win32';
  const script = `const c=require('child_process').spawn(process.execPath,['-e','setTimeout(()=>{},60000)'],{stdio:['ignore','inherit','ignore'],detached:${detached},windowsHide:true});`
    + "process.stdout.write(process.pid+' '+c.pid+'\\n');setTimeout(()=>{},60000)";
  const r = await runCommand(process.execPath, ['-e', script], 3000);
  assert.equal(r.status, null);
  const pids = r.stdout.trim().split(' ').map(Number);
  assert.equal(pids.length, 2, r.stdout);
  // taskkill is not waited on (it can take seconds on a busy machine), so poll for up to 10 s.
  const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
  for (let i = 0; i < 100 && pids.some(alive); i++) await new Promise(res => setTimeout(res, 100));
  for (const pid of pids) assert.throws(() => process.kill(pid, 0), `pid ${pid} is still running`);
});

test('run command returns status and stdout', async () => {
  const r = await runCommand(process.execPath, ['-e', 'process.stdout.write("ok"); process.exit(3)']);
  assert.deepEqual(r, { status: 3, stdout: 'ok' });
});

test('run command by bare name keeps arguments whole', async () => {
  const here = process.cwd();
  const dir = tmp();
  process.chdir(dir);
  try {
    // Windows では shell を通る道（名前だけ）。空白と > を cmd に読ませない
    const r = await runCommand('node', ['-e', 'process.stdout.write(process.argv[1])', 'a b>c'], 30000);
    assert.deepEqual(r, { status: 0, stdout: 'a b>c' });
    assert.deepEqual(fs.readdirSync(dir), []);
  } finally {
    process.chdir(here);
  }
});

test('install writes the copy', () => {
  const tr = tmp();
  write(path.join(tr, 'scripts', 'check-backbone.mjs'), fs.readFileSync(SCRIPT));
  write(path.join(tr, 'scripts', 'pending-work.mjs'), '// pending-work の写し\n');
  write(path.join(tr, 'backbone', 'backbone.json'), JSON.stringify({ version: VERSION, marketplace: MARKET }) + '\n');
  write(path.join(tr, 'backbone', `MANIFEST-${VERSION}.tsv`), manifestText());
  write(path.join(tr, 'backbone', 'prompts', 'a.md'), '# a\n');
  write(path.join(tr, 'scripts', 'review-roles.mjs'), '// review-roles の元\n');
  writeRoleTree(path.join(tr, 'backbone', 'roles'));
  const adapter =`# アダプタ ${VERSION}\n\n## 前もっての答え\n\n${BLOCK}\n## 依る本文\n`;
  write(path.join(tr, 'backbone', `adapter-${VERSION}.md`), adapter);
  const dest = path.join(tmp(), 'superpowers-tp');
  const written = install(tr, dest);
  const roleRel = Object.keys(ROLE_FILES).map(p => path.join('roles', ...p.split('/')));
  const expected = ['check-backbone.mjs', 'pending-work.mjs', 'review-roles.mjs', path.join('prompts', 'a.md'), ...roleRel, 'pre-answers.md', 'backbone.json', `MANIFEST-${VERSION}.tsv`].map(p => path.join(dest, p));
  for (const p of Object.keys(ROLE_FILES))
    assert.ok(fs.readFileSync(path.join(dest, 'roles', ...p.split('/'))).equals(fs.readFileSync(path.join(tr, 'backbone', 'roles', ...p.split('/')))), p);
  assert.equal(fs.readFileSync(path.join(dest, 'review-roles.mjs'), 'utf8'), '// review-roles の元\n');
  assert.deepEqual([...written].sort(), [...expected].sort());
  for (const p of expected) assert.ok(fs.existsSync(p), p);
  assert.equal(fs.readFileSync(path.join(dest, 'pre-answers.md'), 'utf8'), extractBackbone(adapter));
  assert.equal(fs.readFileSync(path.join(dest, 'pre-answers.md'), 'utf8'), BLOCK);
  assert.ok(fs.readFileSync(path.join(dest, 'check-backbone.mjs')).equals(fs.readFileSync(SCRIPT)));
  assert.equal(fs.readFileSync(path.join(dest, 'pending-work.mjs'), 'utf8'), '// pending-work の写し\n');
  assert.ok(fs.readFileSync(path.join(dest, `MANIFEST-${VERSION}.tsv`)).equals(Buffer.from(manifestText())));
});

test('install refuses a template without pending-work.mjs and writes nothing (v4.9)', () => {
  const tr = tmp();
  write(path.join(tr, 'scripts', 'check-backbone.mjs'), fs.readFileSync(SCRIPT));
  write(path.join(tr, 'backbone', 'backbone.json'), JSON.stringify({ version: VERSION, marketplace: MARKET }) + '\n');
  write(path.join(tr, 'backbone', `MANIFEST-${VERSION}.tsv`), manifestText());
  write(path.join(tr, 'backbone', 'prompts', 'a.md'), '# a\n');
  write(path.join(tr, 'backbone', `adapter-${VERSION}.md`), `# アダプタ\n\n${BLOCK}\n`);
  // 役の元と review-roles.mjs は置く（無いと v4.10 の役の守りで先に投げ、pending-work.mjs の守りを見ない。最終の直し）
  writeRoleTree(path.join(tr, 'backbone', 'roles'));
  write(path.join(tr, 'scripts', 'review-roles.mjs'), '// review-roles の元\n');
  const dest = path.join(tmp(), 'superpowers-tp');
  assert.throws(() => install(tr, dest), /pending-work\.mjs/);
  assert.ok(!fs.existsSync(dest), 'nothing written');
});

test('install refuses an adapter without markers and writes nothing', () => {
  const tr = tmp();
  write(path.join(tr, 'scripts', 'check-backbone.mjs'), '// stub\n');
  write(path.join(tr, 'backbone', 'backbone.json'), JSON.stringify({ version: VERSION, marketplace: MARKET }));
  write(path.join(tr, 'backbone', `MANIFEST-${VERSION}.tsv`), manifestText());
  write(path.join(tr, 'backbone', 'prompts', 'a.md'), '# a\n');
  write(path.join(tr, 'backbone', `adapter-${VERSION}.md`), '# アダプタ（印が無い）\n');
  const dest = path.join(tmp(), 'superpowers-tp');
  assert.throws(() => install(tr, dest));
  assert.ok(!fs.existsSync(dest));
  fs.writeFileSync(path.join(tr, 'backbone', `adapter-${VERSION}.md`), BLOCK);
  fs.rmSync(path.join(tr, 'backbone', `MANIFEST-${VERSION}.tsv`));
  assert.throws(() => install(tr, dest));
  assert.ok(!fs.existsSync(dest));
});

test('extractBackbone needs both markers in order', () => {
  assert.equal(extractBackbone(`a\n${BLOCK}b\n`), BLOCK);
  assert.equal(extractBackbone(`a\r\n${BLOCK.replace(/\n/g, '\r\n')}b`), BLOCK);
  assert.equal(extractBackbone('<!-- backbone:end -->\nx\n<!-- backbone:start -->\n'), null);
  assert.equal(extractBackbone('<!-- backbone:start -->\nx\n'), null);
  assert.equal(extractBackbone('x\n<!-- backbone:end -->\n'), null);
});

test('readManifest and compareTree', () => {
  const dir = tmp();
  write(path.join(dir, 'M.tsv'), manifestText() + '\n');
  const m = readManifest(path.join(dir, 'M.tsv'));
  assert.equal(m.version, VERSION);
  assert.equal(m.rows.length, 3);
  assert.deepEqual(m.rows[0], { path: '.claude-plugin/plugin.json', src: 'local', sha256: sha(ENGINE_FILES['.claude-plugin/plugin.json']) });
  const eng = path.join(dir, 'e');
  writeEngine(eng);
  assert.deepEqual(compareTree(eng, m.rows), { missing: [], differ: [] });
  fs.rmSync(path.join(eng, '.claude-plugin', 'plugin.json'));
  corrupt(path.join(eng, 'skills', 'using-superpowers', 'SKILL.md'));
  assert.deepEqual(compareTree(eng, m.rows), { missing: ['.claude-plugin/plugin.json'], differ: ['skills/using-superpowers/SKILL.md'] });
});

test('cli missing root', () => {
  const empty = tmp();
  const r = spawnSync(process.execPath, [SCRIPT, '--root', empty, '--cwd', empty, '--home', empty], { encoding: 'utf8' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.ok(r.stdout.includes('写しが無い'), r.stdout);
  assert.equal(r.stdout.trimEnd().split('\n').at(-1).trim(), 'check-backbone: 1');
});

test('cli normal run prints the disk line just before the last check-backbone line (v4.11)', () => {
  const empty = tmp();
  const r = spawnSync(process.execPath, [SCRIPT, '--root', empty, '--cwd', empty, '--home', empty], { encoding: 'utf8' });
  const out = r.stdout.trimEnd().split('\n').map(l => l.trim());
  assert.equal(out.at(-1), 'check-backbone: 1', r.stdout);
  assert.match(out.at(-2), /ディスクの空き/, r.stdout);
});

// ---- gate の eval（v4.8）: <root>/eval-gate.json を読んで止める・知らせる ----
const gateEntry = (over = {}, scenes = {}) => ({
  at: '2026-11-07 10:00', body: '2.1.318', backbone: VERSION, template: 'v4.8', ms: 1, usage: null,
  scenes: Object.fromEntries(['E1', 'E2', 'E3', 'E4', 'E5'].map(e => [e, { verdict: '成立', reason: '', calls: 1, at: '2026-11-07', previous: '成立', changed: false, ...(scenes[e] || {}) }])),
  ...over,
});
const writeGate = (f, per = {}) => write(path.join(f.root, 'eval-gate.json'), JSON.stringify({
  version: 1, updated: '2026-11-07',
  harnesses: { claude: gateEntry(...(per.claude || [])), codex: gateEntry(...(per.codex || [])), opencode: gateEntry(...(per.opencode || [])) },
}, null, 2) + '\n');
const red = e => [{}, { [e]: { verdict: '不成立', reason: '理由X' } }];

test('gate red stops', async () => {
  const f = fixture(); writeGate(f, { claude: red('E3') });
  const { code, lines } = await check(f.opts({ harness: 'claude', env: {} }));
  assert.equal(code, 1, lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('NG gate の eval で claude の E3')), lines.join('\n'));
});

test('gate red stops after version change', async () => {
  const f = fixture(); writeGate(f, { claude: [{ backbone: '6.4.0-tp.9' }, { E3: { verdict: '不成立', reason: 'r' } }] });
  const { code, lines } = await check(f.opts({ harness: 'claude', env: {} }));
  assert.equal(code, 1);
  assert.ok(lines.some(l => l.startsWith('-- ') && l.includes('背骨の版が変わった')), lines.join('\n'));
});

test('gate red of another harness is not checked', async () => {
  const f = fixture(); writeGate(f, { codex: red('E1') });
  const { code, lines } = await check(f.opts({ harness: 'claude', env: {} }));
  assert.equal(code, 0, lines.join('\n'));
});

test('no harness flag checks all', async () => {
  const f = fixture(); writeGate(f, { codex: red('E1') });
  const { code, lines } = await check(f.opts({ env: {} }));
  assert.equal(code, 1);
  assert.ok(has(lines, 'NG gate の eval で codex の E1'), lines.join('\n'));
});

test('E5 red only informs', async () => {
  const f = fixture(); writeGate(f, { claude: red('E5') });
  const { code, lines } = await check(f.opts({ harness: 'claude', env: {} }));
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(has(lines, 'E5（前もっての答え）が不成立'));
});

test('no gate result informs', async () => {
  const f = fixture();
  const { code, lines } = await check(f.opts({ env: {} }));
  assert.equal(code, 0, lines.join('\n'));
  assert.equal(lines.filter(l => l.includes('gate の eval の結果が無い')).length, 1);
});

test('unobserved informs only when changed', async () => {
  for (const changed of [true, false]) {
    const f = fixture(); writeGate(f, { claude: [{}, { E2: { verdict: '未観測', reason: '読んでいない', changed } }] });
    const { code, lines } = await check(f.opts({ harness: 'claude', env: {} }));
    assert.equal(code, 0, lines.join('\n'));
    assert.equal(has(lines, '未観測'), changed);
  }
});

test('body change informs', async () => {
  const f = fixture(); writeGate(f);
  write(path.join(f.root, 'plugin-updates.json'), JSON.stringify({ date: new Date().toISOString(), diffs: 0, bodies: { claude: '2.1.400' } }));
  const { code, lines } = await check(f.opts({ harness: 'claude', env: {} }));
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(lines.some(l => l.startsWith('-- ') && l.includes('本体が変わった') && l.includes('2.1.318') && l.includes('2.1.400')), lines.join('\n'));
});

test('fixture marker ignores gate', async () => {
  const f = fixture(); writeGate(f, { claude: red('E3') });
  const { code, lines } = await check(f.opts({ harness: 'claude', env: { EVAL_GATE_FIXTURE: '1' } }));
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(!has(lines, 'gate の eval'));
});

test('candidate engine', async () => {
  const f = fixture(); writeGate(f, { claude: red('E3') });
  fs.rmSync(path.join(f.home, '.claude', 'plugins', 'installed_plugins.json'));   // 入っている場所は壊れた状態
  const cand = path.join(f.base, 'candidate'); writeEngine(cand);
  const env = { EVAL_GATE_FIXTURE: '1', EVAL_GATE_ENGINE: cand };
  let r = await check(f.opts({ harness: 'claude', env }));
  assert.equal(r.code, 0, r.lines.join('\n'));
  assert.ok(has(r.lines, '候補のエンジン'));
  corrupt(path.join(cand, 'skills', 'using-superpowers', 'SKILL.md'));
  r = await check(f.opts({ harness: 'claude', env }));
  assert.equal(r.code, 1);
  assert.ok(r.lines.some(l => l.startsWith('NG ') && l.includes('skills/using-superpowers/SKILL.md')), r.lines.join('\n'));
});

// final fix F11: gate の理由の制御文字は外して出す（改行・タブは空白に。行が割れたり端末の色が変わったりしない）
test('gate reasons are printed without control characters', async () => {
  const f = fixture();
  writeGate(f, { claude: [{}, {
    E3: { verdict: '不成立', reason: 'a\nb\tc\r\nd\u001b[31me\u0007f\u007fg' },
    E2: { verdict: '未観測', reason: 'x\ny\u0000z', changed: true },
  }] });
  const { code, lines } = await check(f.opts({ harness: 'claude', env: {} }));
  assert.equal(code, 1, lines.join('\n'));
  const ng = lines.find(l => l.startsWith('NG gate の eval で claude の E3'));
  assert.ok(ng && ng.includes('a b c d[31mefg'), ng);
  const un = lines.find(l => l.includes('claude の E2 が未観測'));
  assert.ok(un && un.includes('（x yz）'), un);
  for (const l of lines) assert.ok(!/[\u0000-\u001f\u007f]/.test(l), JSON.stringify(l));
});

test('broken gate file informs', async () => {
  const f = fixture(); write(path.join(f.root, 'eval-gate.json'), '{');
  const { code, lines } = await check(f.opts({ env: {} }));
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(has(lines, 'eval-gate.json を読めない'));
});


// ---- 役の写し（v4.10。spec docs/superpowers/specs/2026-11-23-review-restructure-design.md §2.5 の 4）----
const TEMPLATE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ROLES_OK = '役の写しが SOURCE.md と同じ（gstack 1 本・業務 3 本・包み・review-roles）';
const ngWith = (lines, s) => lines.some(l => l.startsWith('NG ') && l.includes(s));
// 小さな template の写し（install の元）: scripts・backbone.json・MANIFEST・prompts・アダプタ・役
function smallTemplate() {
  const tr = tmp();
  write(path.join(tr, 'scripts', 'check-backbone.mjs'), fs.readFileSync(SCRIPT));
  write(path.join(tr, 'scripts', 'pending-work.mjs'), '// pending-work の元\n');
  write(path.join(tr, 'scripts', 'review-roles.mjs'), '// review-roles の元\n');
  write(path.join(tr, 'backbone', 'backbone.json'), JSON.stringify({ version: VERSION, marketplace: MARKET }) + '\n');
  write(path.join(tr, 'backbone', `MANIFEST-${VERSION}.tsv`), manifestText());
  write(path.join(tr, 'backbone', 'prompts', 'role-review.md'), '# 包み\n');
  write(path.join(tr, 'backbone', `adapter-${VERSION}.md`), `# アダプタ\n\n${BLOCK}\n`);
  writeRoleTree(path.join(tr, 'backbone', 'roles'));
  return tr;
}

test('roles: a complete copy is OK and the exit code stays 0', async () => {
  const f = fixture();
  const { code, lines } = await check(f.opts());
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(lines.includes(`OK ${ROLES_OK}`), lines.join('\n'));
  assert.deepEqual(checkRoles(f.root), [{ k: 'ok', t: ROLES_OK }]);
  write(path.join(f.root, 'roles', 'gstack', 'LICENSE'), 'MIT License\n');   // .md でないファイルは数えない
  assert.deepEqual(checkRoles(f.root), [{ k: 'ok', t: ROLES_OK }]);
});

test('roles: no SOURCE.md stops the session', async () => {
  const f = fixture();
  const source = path.join(f.root, 'roles', 'gstack', 'SOURCE.md');
  fs.rmSync(source);
  const { code, lines } = await check(f.opts());
  assert.equal(code, 1, lines.join('\n'));
  assert.ok(ngWith(lines, `役の写しが無い（${source}。scripts/README「背骨の写し」の手順で写す）`), lines.join('\n'));
  assert.equal(lines.at(-1), 'check-backbone: 1');
});

test('roles: a SOURCE.md without table rows is NG', async () => {
  const f = fixture();
  const source = path.join(f.root, 'roles', 'gstack', 'SOURCE.md');
  write(source, '# 写し\n\n- タグ: v0.0.0.0\n');
  const { code, lines } = await check(f.opts());
  assert.equal(code, 1);
  assert.ok(ngWith(lines, `役の写しの SOURCE.md に表の行が無い（${source}）`), lines.join('\n'));
});

test('roles: a listed file missing or one byte changed is NG', async () => {
  const f = fixture();
  fs.rmSync(path.join(f.root, 'roles', 'gstack', 'testing.md'));
  let r = await check(f.opts());
  assert.equal(r.code, 1);
  assert.ok(ngWith(r.lines, '役の写しが無い: roles/gstack/testing.md（--install で写し直す）'), r.lines.join('\n'));
  const g = fixture();
  corrupt(path.join(g.root, 'roles', 'gstack', 'testing.md'));
  r = await check(g.opts());
  assert.equal(r.code, 1);
  assert.ok(ngWith(r.lines, '役の写しが SOURCE.md と違う: roles/gstack/testing.md（--install で写し直す）'), r.lines.join('\n'));
});

// -text の無い Windows の clone（core.autocrlf=true）は役のファイルを CRLF にする。中身の字は同じでも sha256 が違う
// （vault projects/proj-gantt_pm/LEARNINGS.md:1206: CRLF への変換がファイル全体の差に見えた）
test('roles: a gstack role turned to CRLF is NG by name', () => {
  const f = fixture();
  const file = path.join(f.root, 'roles', 'gstack', 'testing.md');
  fs.writeFileSync(file, ROLE_TEXT.replace(/\n/g, '\r\n'));
  assert.deepEqual(checkRoles(f.root), [{ k: 'ng', t: '役の写しが SOURCE.md と違う: roles/gstack/testing.md（--install で写し直す）' }]);
});

test('roles: an .md that SOURCE.md does not list is NG', async () => {
  const f = fixture();
  write(path.join(f.root, 'roles', 'gstack', 'simplification.md'), '# 写さない役\n');
  const { code, lines } = await check(f.opts());
  assert.equal(code, 1);
  assert.ok(ngWith(lines, '役の写しに SOURCE.md に無いファイルがある: roles/gstack/simplification.md'), lines.join('\n'));
});

test('roles: a missing business role, wrapper or review-roles.mjs is NG', async () => {
  for (const rel of ['roles/business/field-ops.md', 'prompts/role-review.md', 'review-roles.mjs']) {
    const f = fixture();
    fs.rmSync(path.join(f.root, ...rel.split('/')));
    const { code, lines } = await check(f.opts());
    assert.equal(code, 1, rel);
    assert.ok(ngWith(lines, `役の写しが無い: ${rel}（--install で写し直す）`), lines.join('\n'));
  }
});

test('roles: the check runs in the eval-gate fixture too', async () => {
  const f = fixture();
  fs.rmSync(path.join(f.root, 'review-roles.mjs'));
  const { code, lines } = await check(f.opts({ env: { EVAL_GATE_FIXTURE: '1' } }));
  assert.equal(code, 1, lines.join('\n'));
  assert.ok(ngWith(lines, '役の写しが無い: review-roles.mjs'), lines.join('\n'));
});

test('install copies review-roles.mjs and roles/ from the real template byte for byte', () => {
  const dest = path.join(tmp(), 'superpowers-tp');
  const written = install(TEMPLATE_ROOT, dest);
  const src = path.join(TEMPLATE_ROOT, 'backbone', 'roles');
  const rels = fs.readdirSync(src, { recursive: true }).map(String).filter(r => fs.statSync(path.join(src, r)).isFile());
  assert.ok(rels.length >= 14, rels.join(', '));   // gstack 9 本・SOURCE.md・LICENSE・業務 3 本・README
  for (const r of rels) {
    assert.ok(written.includes(path.join(dest, 'roles', r)), r);
    assert.ok(fs.readFileSync(path.join(dest, 'roles', r)).equals(fs.readFileSync(path.join(src, r))), r);
  }
  assert.ok(fs.readFileSync(path.join(dest, 'review-roles.mjs')).equals(fs.readFileSync(path.join(TEMPLATE_ROOT, 'scripts', 'review-roles.mjs'))));
  const n = [...fs.readFileSync(path.join(src, 'gstack', 'SOURCE.md'), 'utf8').matchAll(/^\| [a-z0-9-]+\.md \| [0-9a-f]{64} \|$/gm)].length;
  assert.deepEqual(checkRoles(dest), [{ k: 'ok', t: `役の写しが SOURCE.md と同じ（gstack ${n} 本・業務 3 本・包み・review-roles）` }]);
});

test('install replaces roles/ so a role dropped upstream does not stay in the copy', () => {
  const tr = smallTemplate();
  const dest = path.join(tmp(), 'superpowers-tp');
  write(path.join(dest, 'backbone.json'), '{}\n');   // 前の写し（Ruling S4: 写しに見えない dest の roles は消さない。最終の直しで足した）
  write(path.join(dest, 'roles', 'gstack', 'old-role.md'), '# 上流で消えた役\n');
  write(path.join(dest, 'keep.txt'), '写しのほかのファイル\n');
  install(tr, dest);
  assert.ok(!fs.existsSync(path.join(dest, 'roles', 'gstack', 'old-role.md')));
  assert.ok(fs.existsSync(path.join(dest, 'keep.txt')), 'roles/ の外は消さない');
  assert.deepEqual(checkRoles(dest), [{ k: 'ok', t: ROLES_OK }]);
});

test('install refuses a template without backbone/roles or scripts/review-roles.mjs and writes nothing', () => {
  const a = smallTemplate();
  fs.rmSync(path.join(a, 'backbone', 'roles'), { recursive: true });
  const destA = path.join(tmp(), 'superpowers-tp');
  assert.throws(() => install(a, destA), /役の元が無い/);
  assert.ok(!fs.existsSync(destA), 'nothing written');
  const b = smallTemplate();
  fs.rmSync(path.join(b, 'scripts', 'review-roles.mjs'));
  const destB = path.join(tmp(), 'superpowers-tp');
  write(path.join(destB, 'roles', 'gstack', 'old-role.md'), '# 前の写し\n');
  assert.throws(() => install(b, destB));
  assert.ok(fs.existsSync(path.join(destB, 'roles', 'gstack', 'old-role.md')), '投げたときは前の写しを消さない');
});

// ---- reviewer の再試験の知らせ（v4.10 の R2）: <root>/reviewer-eval.json を読んで -- の行で知らせる。止めない ----
const REVIEWER_PROMPT = 'skills/subagent-driven-development/task-reviewer-prompt.md';
const writeEval = (f, harnesses) => write(path.join(f.root, 'reviewer-eval.json'), JSON.stringify({ version: 1, harnesses }, null, 2) + '\n');
const evalEntry = (over = {}) => ({ seat: 'opus', effort: null, body: '2.1.318', prompt_sha: null, verdict: '通過', recall: 1, fabrication: 0, false_reject: 0, pending: 0, ...over });
const reviewerLines = lines => lines.filter(l => l.includes('reviewer 席') || l.includes('reviewer-eval.json'));

test('reviewer: no record informs once per checked harness, and never stops', async () => {
  const f = fixture();
  let { code, lines } = await check(f.opts({ harness: 'claude', env: {} }));
  assert.equal(code, 0, lines.join('\n'));
  assert.deepEqual(reviewerLines(lines), ['-- reviewer 席 claude/? の試験が古い（記録なし）— reviewer-eval を回す（project_template scripts/README「reviewer の再試験」）']);
  ({ code, lines } = await check(f.opts({ env: {} })));
  assert.equal(code, 0, lines.join('\n'));
  assert.equal(reviewerLines(lines).length, 3);
});

test('reviewer: a fresh record is silent; a body change informs', async () => {
  const f = fixture();
  writeEval(f, { claude: evalEntry() });
  write(path.join(f.root, 'plugin-updates.json'), JSON.stringify({ date: new Date().toISOString(), diffs: 0, bodies: { claude: '2.1.318' } }));
  let { lines } = await check(f.opts({ harness: 'claude', env: {} }));
  assert.deepEqual(reviewerLines(lines), []);
  write(path.join(f.root, 'plugin-updates.json'), JSON.stringify({ date: new Date().toISOString(), diffs: 0, bodies: { claude: '2.1.400' } }));
  ({ lines } = await check(f.opts({ harness: 'claude', env: {} })));
  assert.deepEqual(reviewerLines(lines), ['-- reviewer 席 claude/opus の試験が古い（本体 2.1.318 → 2.1.400）— reviewer-eval を回す（project_template scripts/README「reviewer の再試験」）']);
});

test('reviewer: a reviewer prompt change in the MANIFEST informs', async () => {
  const f = fixture();
  const text = 'reviewer prompt v2\n';
  for (const d of [f.engine, f.claudeDir, f.codexDir]) write(path.join(d, ...REVIEWER_PROMPT.split('/')), text);
  fs.appendFileSync(path.join(f.root, `MANIFEST-${VERSION}.tsv`), `${REVIEWER_PROMPT}\t6.4.1\t${sha(text)}\n`);
  writeEval(f, { claude: evalEntry({ body: null, prompt_sha: sha('reviewer prompt v1\n') }) });
  let { code, lines } = await check(f.opts({ harness: 'claude', env: {} }));
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(reviewerLines(lines).some(l => l.includes('claude/opus の試験が古い（task-reviewer-prompt.md が変わった）')), lines.join('\n'));
  writeEval(f, { claude: evalEntry({ body: null, prompt_sha: sha(text) }) });
  ({ lines } = await check(f.opts({ harness: 'claude', env: {} })));
  assert.deepEqual(reviewerLines(lines), []);
});

test('reviewer: pending and a failed line are told, with the effort of the seat', async () => {
  const f = fixture();
  writeEval(f, {
    claude: evalEntry({ seat: 'fable', verdict: '不採用', fabrication: 0.015, false_reject: 1 }),
    codex: evalEntry({ seat: 'gpt-6-astra', effort: 'high', body: null, pending: 2, verdict: '要確認' }),
    opencode: evalEntry({ seat: 'deepseek/deepseek-v4-pro', body: null }),
  });
  const { code, lines } = await check(f.opts({ env: {} }));
  assert.equal(code, 0, lines.join('\n'));
  assert.deepEqual(reviewerLines(lines), [
    '-- reviewer 席 claude/fable が採用線を割った（再現率 100%・捏造率 1.5%・誤棄却 1/3）— この席に置かない（ROLE_BINDING §8.1）',
    '-- reviewer 席 codex/gpt-6-astra（high） の再試験に要確認 2 件 — controller が判定する',
  ]);
});

test('reviewer: a harness without its config folder is not checked; a broken record and the eval-gate fixture', async () => {
  let f = fixture();
  fs.rmSync(path.join(f.home, '.config', 'opencode'), { recursive: true, force: true });
  let { lines } = await check(f.opts({ env: {} }));
  assert.ok(!lines.some(l => l.includes('reviewer 席 opencode')), lines.join('\n'));
  f = fixture();
  write(path.join(f.root, 'reviewer-eval.json'), '{');
  let r = await check(f.opts({ env: {} }));
  assert.equal(r.code, 0);
  assert.equal(reviewerLines(r.lines).length, 1);
  assert.ok(reviewerLines(r.lines)[0].startsWith('-- reviewer-eval.json を読めない'), r.lines.join('\n'));
  r = await check(f.opts({ env: { EVAL_GATE_FIXTURE: '1' } }));
  assert.deepEqual(reviewerLines(r.lines), []);
});

// ---- gstack の上流（v4.10 Task 9）: plugin-updates が pu.gstack に書いた最新のタグを、写しの SOURCE.md のタグと比べて 1 行 ----
const gsToday = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const gsWritePu = (f, gstack) => write(path.join(f.root, 'plugin-updates.json'),
  JSON.stringify({ date: gsToday(), table: 'x', diffs: 0, ...(gstack === undefined ? {} : { gstack }) }));
const gsSourceFile = f => path.join(f.root, 'roles', 'gstack', 'SOURCE.md');
// 写しの SOURCE.md のタグ（fixture が書いていれば。無ければ null）
const gsCopiedTag = f => { try { return /^- タグ: (\S+)$/m.exec(fs.readFileSync(gsSourceFile(f), 'utf8'))?.[1] ?? null; } catch { return null; } };
const gsLines = lines => lines.filter(l => l.includes('gstack の上流に'));

test('gstack newer upstream tag is one line and keeps the exit code', async () => {
  const f = fixture();
  const tag = gsCopiedTag(f) ?? 'v1.102.2.0';
  gsWritePu(f, { tag, latest: 'v9.0.0.0', changed: 2, files: ['security.md', 'testing.md'] });
  const { code, lines } = await check(f.opts({ env: {} }));
  assert.equal(code, 0, lines.join('\n'));
  const hits = gsLines(lines);
  assert.equal(hits.length, 1, lines.join('\n'));
  assert.match(hits[0], /^-- gstack の上流に v9\.0\.0\.0（写した \d+ 本のうち 2 本が変わった）— 写し直すかはオーナー$/);
});

test('gstack same tag, no gstack field or no latest says nothing', async () => {
  const f = fixture();
  const tag = gsCopiedTag(f) ?? 'v1.102.2.0';
  for (const gstack of [{ tag, latest: tag, changed: 0, files: [] }, undefined, null, { tag, latest: null, changed: null, files: [] }]) {
    gsWritePu(f, gstack);
    const { code, lines } = await check(f.opts({ env: {} }));
    assert.equal(code, 0, lines.join('\n'));
    assert.deepEqual(gsLines(lines), [], JSON.stringify(gstack));
  }
});

test('gstack line counts the copied rows and reads the copy tag first', async () => {
  const f = fixture();
  const rows = ['a', 'b', 'c'].map(n => `| ${n}.md | ${sha(n)} |`);
  // 写しの SOURCE.md を 3 行の表（CRLF）に置き換える。役の写しの確かめの結果は、この試験では見ない
  write(gsSourceFile(f), ['- タグ: v1.102.2.0', '', '| ファイル | sha256 |', '|---|---|', ...rows, ''].join('\r\n'));
  gsWritePu(f, { tag: 'v1.102.2.0', latest: 'v1.103.0.0', changed: null, files: [] });
  let { lines } = await check(f.opts({ env: {} }));
  assert.deepEqual(gsLines(lines), ['-- gstack の上流に v1.103.0.0（写した 3 本のうち ? 本が変わった）— 写し直すかはオーナー']);
  // 写し直した後（写しのタグが上流の最新）: 次の月の plugin-updates を待たずに消える
  write(gsSourceFile(f), ['- タグ: v1.103.0.0', '', '| ファイル | sha256 |', '|---|---|', ...rows, ''].join('\n'));
  ({ lines } = await check(f.opts({ env: {} })));
  assert.deepEqual(gsLines(lines), []);
});

// ---- v4.10 最終の直し ----

test('gstack line without table rows in the copy names no copied count', async () => {
  const f = fixture();
  write(gsSourceFile(f), '- タグ: v1.102.2.0\n\n表はまだ無い\n');
  gsWritePu(f, { tag: 'v1.102.2.0', latest: 'v1.103.0.0', changed: 2, files: [] });
  const { lines } = await check(f.opts({ env: {} }));
  assert.deepEqual(gsLines(lines), ['-- gstack の上流に v1.103.0.0（2 本が変わった）— 写し直すかはオーナー']);
});

test('reviewer: the stale check agrees with reviewer-eval triggers for the same input', async () => {
  const { triggers } = await import('../reviewer-eval.mjs');
  const f = fixture();
  const text = 'reviewer prompt v2\n';
  for (const d of [f.engine, f.claudeDir, f.codexDir]) write(path.join(d, ...REVIEWER_PROMPT.split('/')), text);
  fs.appendFileSync(path.join(f.root, `MANIFEST-${VERSION}.tsv`), `${REVIEWER_PROMPT}\t6.4.1\t${sha(text)}\n`);
  const cases = [
    { record: null, bodies: { claude: '2.1.318' } },                                        // 記録なし
    { record: evalEntry({ prompt_sha: sha(text) }), bodies: { claude: '2.1.400' } },          // 本体の版
    { record: evalEntry({ prompt_sha: sha('v1') }), bodies: { claude: '2.1.318' } },          // 雛形の sha256
    { record: evalEntry({ prompt_sha: sha(text) }), bodies: { claude: '2.1.318' } },          // 変化なし
    { record: evalEntry({ body: null, prompt_sha: sha(text) }), bodies: { claude: '2.1.400' } }, // 記録に版が無い（Ruling G6）
    { record: evalEntry({ body: '2.1.318', prompt_sha: null }), bodies: {} },                // 今の版が読めない
  ];
  for (const c of cases) {
    if (c.record) writeEval(f, { claude: c.record }); else fs.rmSync(path.join(f.root, 'reviewer-eval.json'), { force: true });
    write(path.join(f.root, 'plugin-updates.json'), JSON.stringify({ date: new Date().toISOString(), diffs: 0, bodies: c.bodies }));
    const why = triggers({ record: c.record, bodies: c.bodies, promptSha: sha(text), harness: 'claude' });
    const { lines } = await check(f.opts({ harness: 'claude', env: {} }));
    const stale = reviewerLines(lines).filter(l => l.includes('の試験が古い'));
    const seat = c.record ? 'claude/opus' : 'claude/?';
    assert.deepEqual(stale, why.length ? [`-- reviewer 席 ${seat} の試験が古い（${why.join('、')}）— reviewer-eval を回す（project_template scripts/README「reviewer の再試験」）`] : [],
      JSON.stringify(c));
  }
});

test('reviewer: the false-reject line uses the recorded runs; missing runs are told apart from pending', async () => {
  const f = fixture();
  writeEval(f, {
    claude: evalEntry({ seat: 'fable', verdict: '不採用', false_reject: 2, runs: 5 }),
    codex: evalEntry({ seat: 'gpt-6-astra', effort: 'high', body: null, pending: 1, missing: 2, verdict: '要確認' }),
  });
  const { code, lines } = await check(f.opts({ env: {} }));
  assert.equal(code, 0, lines.join('\n'));
  assert.deepEqual(reviewerLines(lines).filter(l => !l.includes('試験が古い')), [
    '-- reviewer 席 claude/fable が採用線を割った（再現率 100%・捏造率 0%・誤棄却 2/5）— この席に置かない（ROLE_BINDING §8.1）',
    '-- reviewer 席 codex/gpt-6-astra（high） の再試験に要確認 1 件 — controller が判定する',
    '-- reviewer 席 codex/gpt-6-astra（high） の再試験に報告の無い回 2 回 — その回を手で回し直して score・record',
  ]);
});

test('install does not remove roles/ of a folder that does not look like a copy', () => {
  const tr = smallTemplate();
  const dest = path.join(tmp(), 'project');
  write(path.join(dest, 'roles', 'mine.md'), '# プロジェクトの roles\n');
  assert.throws(() => install(tr, dest), /写しに見えない/);
  assert.ok(fs.existsSync(path.join(dest, 'roles', 'mine.md')), 'roles を消さない');
  assert.deepEqual(fs.readdirSync(dest), ['roles'], '何も書かない');
  const copy = path.join(tmp(), 'superpowers-tp');
  write(path.join(copy, 'roles', 'gstack', 'SOURCE.md'), '# 前の写し\n');
  install(tr, copy);
  assert.deepEqual(checkRoles(copy), [{ k: 'ok', t: ROLES_OK }]);
});

test('install refuses a role source without gstack/SOURCE.md or a business role and writes nothing', () => {
  for (const rel of ['gstack/SOURCE.md', 'business/field-ops.md']) {
    const tr = smallTemplate();
    fs.rmSync(path.join(tr, 'backbone', 'roles', ...rel.split('/')));
    const dest = path.join(tmp(), 'superpowers-tp');
    write(path.join(dest, 'backbone.json'), '{}\n');
    write(path.join(dest, 'roles', 'gstack', 'old-role.md'), '# 前の写し\n');
    assert.throws(() => install(tr, dest), new RegExp(`役の元が欠けている: ${rel.replace(/[./]/g, '\\$&')}`));
    assert.ok(fs.existsSync(path.join(dest, 'roles', 'gstack', 'old-role.md')), `${rel}: 前の写しを消さない`);
  }
});

// ディスクの空き（v4.11。spec 2026-12-07 §2.5）
const GiB = 1024 ** 3;
const fakeDisk = (gbByPlace, devByPlace = {}) => ({
  statfs: p => { if (!(p in gbByPlace)) throw new Error('ENOENT'); return { bavail: Math.round(gbByPlace[p] * GiB / 4096), bfree: Math.round((gbByPlace[p] + 50) * GiB / 4096), bsize: 4096 }; },
  dev: p => devByPlace[p] ?? p,
});

test('diskLines: 5 GB or more is an OK line', () => {
  assert.deepEqual(diskLines(['/w'], fakeDisk({ '/w': 8 })), ['OK ディスクの空き（/w 8.0 GB）']);
});

test('diskLines: counts bavail, not bfree', () => {
  // bfree は bavail + 50 GB。bfree で数えると OK になってしまう
  assert.match(diskLines(['/w'], fakeDisk({ '/w': 3 }))[0], /^-- ディスクの空きが 5 GB 未満/);
});

test('diskLines: under 5 GB warns, under 2 GB says not to start heavy work', () => {
  assert.equal(DISK_WARN_GB, 5);
  assert.equal(DISK_STOP_GB, 2);
  assert.deepEqual(diskLines(['/w'], fakeDisk({ '/w': 4.9 })), ['-- ディスクの空きが 5 GB 未満（/w 4.9 GB）— 空けておく（PROCESS §7）']);
  assert.deepEqual(diskLines(['/w'], fakeDisk({ '/w': 1.9 })),
    ['-- ディスクの空きが 2 GB 未満（/w 1.9 GB）— 重い作業（並列の組・全体の試験・Workflow）を始めない。空けてから（PROCESS §7）']);
  assert.match(diskLines(['/w'], fakeDisk({ '/w': 2 }))[0], /5 GB 未満/, 'exactly 2 GB is not under 2');
  assert.match(diskLines(['/w'], fakeDisk({ '/w': 5 }))[0], /^OK /, 'exactly 5 GB is not under 5');
});

test('diskLines: two places on the same device are one entry', () => {
  assert.deepEqual(diskLines(['/w', '/t'], fakeDisk({ '/w': 8, '/t': 8 }, { '/w': 1, '/t': 1 })), ['OK ディスクの空き（/w 8.0 GB）']);
});

test('diskLines: two devices are both shown and the lower one decides', () => {
  assert.deepEqual(diskLines(['/w', '/t'], fakeDisk({ '/w': 50, '/t': 1.5 }, { '/w': 1, '/t': 2 })),
    ['-- ディスクの空きが 2 GB 未満（/w 50.0 GB、/t 1.5 GB）— 重い作業（並列の組・全体の試験・Workflow）を始めない。空けてから（PROCESS §7）']);
});

test('diskLines: a place it cannot measure is a -- line, and the others still count', () => {
  assert.deepEqual(diskLines(['/gone', '/w'], fakeDisk({ '/w': 8 })),
    ['-- ディスクの空きを測れない（/gone: ENOENT）', 'OK ディスクの空き（/w 8.0 GB）']);
});

test('check: the disk line goes just before the last line and does not change the code', async () => {
  const f = fixture();
  const { code, lines } = await check(f.opts({ disk: ['/w'], diskFns: fakeDisk({ '/w': 1 }) }));
  assert.equal(code, 0, lines.join('\n'));
  assert.match(lines.at(-2), /^-- ディスクの空きが 2 GB 未満/);
  assert.equal(lines.at(-1), 'check-backbone: 0');
});

test('check: without opts.disk there is no disk line', async () => {
  const f = fixture();
  const { lines } = await check(f.opts());
  assert.ok(!lines.some(l => l.includes('ディスクの空き')), lines.join('\n'));
});

test('CLI --disk prints only the disk lines and exits 0', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cb-disk-'));
  after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const r = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'check-backbone.mjs'), '--disk', '--cwd', tmp], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const out = r.stdout.trim().split('\n');
  assert.equal(out.at(-1), 'check-backbone: 0');
  assert.ok(out.slice(0, -1).every(l => /ディスクの空き/.test(l)), r.stdout);
  assert.ok(out.length >= 2, r.stdout);
});
