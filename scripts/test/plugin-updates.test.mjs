// plugin-updates.mjs — the monthly check of installed plugins and harness bodies against the catalogs (spec §2.5).
// Every fixture lives in a temp dir: home (the harness files), root (backbone.json + catalogs/) and vault.
// The harness commands are a fake `run`; git runs for real only against a local bare repo and the temp vault.
// Expected values come from how a fixture is built (one changed version -> one diff), never from the script's output.
// Run from the template root: node --test "scripts/test/*.test.mjs"
import './git-ceiling.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { collect, renderTable, countDiffs, diffItems, summary, runCommand,
  GSTACK_URL, latestTag, readSource, gstackCheck } from '../plugin-updates.mjs';

const templateRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const script = path.join(templateRoot, 'scripts', 'plugin-updates.mjs');
const SHA_641 = '5bf4e78011075bcfc0dc295f0724994cd123ee71';
const SHA_700 = 'bb92a77741419a4ab5f06e711a283343f1ada0c3';
const SECRET_URL = 'https://mcp.example.invalid/sse?key=SECRET1';
const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 't',
  GIT_COMMITTER_EMAIL: 't@example.invalid', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'commit.gpgsign', GIT_CONFIG_VALUE_0: 'false' };
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args],
  { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const write = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
const writeJson = (file, value) => write(file, JSON.stringify(value, null, 2) + '\n');
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const row = (report, harness, id) => report.rows.find(r => r.harness === harness && r.id === id);

// A machine after T4: superpowers only from the backbone's local marketplace, every catalog version equal to the
// installed one, upstream superpowers at an adopted version. countDiffs(report) is 0 here; each test changes one thing.
function fixture() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-updates-'));
  const home = path.join(base, 'home'), root = path.join(base, 'root'), vault = path.join(base, 'vault');
  const plugins = path.join(home, '.claude', 'plugins');
  const cache = path.join(plugins, 'cache');
  const cat = path.join(root, 'catalogs', 'claude-claude-plugins-official');
  const engine = path.join(base, 'superpowers-tp', '6.4.1-tp.1');
  fs.mkdirSync(vault, { recursive: true });

  writeJson(path.join(root, 'backbone.json'), { version: '6.4.1-tp.1', marketplace: 'superpowers-tp',
    upstream: [{ version: '6.4.1', sha: SHA_641 }, { version: '7.0.0', sha: SHA_700 }] });

  // Claude Code
  writeJson(path.join(plugins, 'known_marketplaces.json'), {
    'claude-plugins-official': { source: { source: 'github', repo: 'example/claude-plugins-official' },
      installLocation: path.join(plugins, 'marketplaces', 'claude-plugins-official'), lastUpdated: '2026-11-01T00:00:00.000Z' },
    'superpowers-tp': { source: { source: 'directory', path: engine }, installLocation: engine, lastUpdated: '2026-11-01T00:00:00.000Z' },
  });
  const inst = (dir, version, sha) => [{ scope: 'user', installPath: dir, version, installedAt: '2026-11-01T00:00:00.000Z',
    lastUpdated: '2026-11-01T00:00:00.000Z', ...(sha ? { gitCommitSha: sha } : {}) }];
  const dirs = {
    superpowers: path.join(cache, 'superpowers-tp', 'superpowers', '6.4.1-tp.1'),
    hooky: path.join(cache, 'claude-plugins-official', 'hooky', '1.0.0'),
    mcpy: path.join(cache, 'claude-plugins-official', 'mcpy', '3.0.0'),
    plain: path.join(cache, 'claude-plugins-official', 'plain', '1.0.0'),
    shaonly: path.join(cache, 'claude-plugins-official', 'shaonly', 'aaaaaaaaaaaa'),
  };
  const installed = { version: 2, plugins: {
    'superpowers@superpowers-tp': inst(dirs.superpowers, '6.4.1-tp.1'),
    'hooky@claude-plugins-official': inst(dirs.hooky, '1.0.0', 'c'.repeat(40)),
    'mcpy@claude-plugins-official': inst(dirs.mcpy, '3.0.0'),
    'plain@claude-plugins-official': inst(dirs.plain, '1.0.0'),
    'shaonly@claude-plugins-official': inst(dirs.shaonly, 'aaaaaaaaaaaa', 'a'.repeat(40)),
  } };
  writeJson(path.join(plugins, 'installed_plugins.json'), installed);
  write(path.join(dirs.superpowers, 'hooks', 'hooks.json'), '{"hooks":{"SessionStart":[]}}\n');
  write(path.join(dirs.hooky, 'hooks', 'hooks.json'), '{"hooks":{}}\n');
  writeJson(path.join(dirs.mcpy, '.claude-plugin', 'plugin.json'), { name: 'mcpy', version: '3.0.0', description: 'mcp server' });
  writeJson(path.join(dirs.mcpy, '.mcp.json'), { mcpServers: { mcpy: { type: 'http', url: SECRET_URL } } });
  writeJson(path.join(dirs.plain, '.claude-plugin', 'plugin.json'), { name: 'plain', version: '1.0.0', description: 'plain skill' });
  write(path.join(dirs.shaonly, 'skills', 's', 'SKILL.md'), '# s\n');

  // The catalog clone of claude-plugins-official (shared by Claude Code and Codex: the same URL).
  writeJson(path.join(cat, '.claude-plugin', 'marketplace.json'), { name: 'claude-plugins-official', plugins: [
    { name: 'superpowers', source: { source: 'url', url: 'https://github.com/obra/superpowers.git', sha: SHA_700 } },
    { name: 'hooky', version: '1.0.0', source: './plugins/hooky' },
    { name: 'mcpy', source: './external_plugins/mcpy' },
    { name: 'plain', version: '1.0.0', source: './plugins/plain' },
    { name: 'shaonly', source: { source: 'url', url: 'https://example.invalid/shaonly.git', sha: 'a'.repeat(40) } },
  ] });
  write(path.join(cat, 'plugins', 'hooky', 'hooks', 'hooks.json'), '{"hooks":{}}\n');
  writeJson(path.join(cat, 'external_plugins', 'mcpy', '.claude-plugin', 'plugin.json'), { name: 'mcpy', version: '3.0.0', description: 'mcp server' });
  writeJson(path.join(cat, 'external_plugins', 'mcpy', '.mcp.json'), { mcpServers: { mcpy: { type: 'http', url: SECRET_URL } } });
  writeJson(path.join(cat, 'plugins', 'plain', '.claude-plugin', 'plugin.json'), { name: 'plain', version: '1.0.0', description: 'plain skill' });

  // The backbone engine: a local marketplace for Claude Code, skills.paths for OpenCode.
  writeJson(path.join(engine, '.claude-plugin', 'marketplace.json'), { name: 'superpowers-tp',
    plugins: [{ name: 'superpowers', version: '6.4.1-tp.1', source: './' }] });
  writeJson(path.join(engine, 'package.json'), { name: 'superpowers', version: '6.4.1-tp.1' });
  write(path.join(engine, 'skills', 'using-superpowers', 'SKILL.md'), '# using-superpowers\n');

  // Codex
  write(path.join(home, '.codex', 'config.toml'), [
    'model = "gpt"', '',
    '[marketplaces.claude-plugins-official]',
    'source_type = "git"',
    'source = "https://github.com/example/claude-plugins-official.git"', '',
    '[plugins."plain@claude-plugins-official"]', 'enabled = true', '',
  ].join('\n'));
  const codexList = { installed: [
    { pluginId: 'plain@claude-plugins-official', name: 'plain', marketplaceName: 'claude-plugins-official', version: '1.0.0',
      installed: true, enabled: true, source: { source: 'local', path: path.join(home, '.codex', '.tmp', 'marketplaces', 'claude-plugins-official', 'plugins', 'plain') } },
    { pluginId: 'gmail@openai-curated-remote', name: 'gmail', marketplaceName: 'openai-curated-remote', version: '0.1.10',
      installed: true, enabled: true, source: { source: 'remote', id: 'plugin_connector_gmail' } },
  ], available: [
    { pluginId: 'superpowers@openai-curated-remote', name: 'superpowers', marketplaceName: 'openai-curated-remote', version: '7.0.0',
      installed: false, enabled: false, source: { source: 'remote', id: 'plugins~superpowers' } },
  ] };

  // OpenCode: a JSONC file whose $schema string holds "//".
  write(path.join(home, '.config', 'opencode', 'opencode.jsonc'), [
    '{', '  "$schema": "https://opencode.ai/config.json",', '  // the backbone engine',
    `  "skills": { "paths": [ ${JSON.stringify(path.join(engine, 'skills').replace(/\\/g, '/'))} ] },`, '}', ''].join('\n'));

  const answers = {
    'claude --version': { status: 0, stdout: '2.1.317 (Claude Code)\n' },
    'codex --version': { status: 0, stdout: 'codex-cli 0.166.0\n' },
    'opencode --version': { status: 0, stdout: '1.19.5\n' },
    'codex plugin list --json --available': { status: 0, stdout: JSON.stringify(codexList) },
  };
  const calls = [];
  const run = (cmd, args) => { calls.push([cmd, ...args].join(' ')); return answers[[cmd, ...args].join(' ')] ?? { status: 1, stdout: '' }; };
  return { base, home, root, vault, cat, engine, dirs, installed, plugins, codexList, answers, calls, run,
    opts: () => ({ home, root, run, refresh: false }) };
}

test('baseline fixture has no diffs', async () => {
  const f = fixture();
  const report = await collect(f.opts());
  assert.match(report.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(report.bodies, { claude: '2.1.317', 'codex-cli': '0.166.0', opencode: '1.19.5' });
  assert.deepEqual(report.rows.map(r => `${r.harness} ${r.id}`).sort(), [
    'claude hooky@claude-plugins-official', 'claude mcpy@claude-plugins-official', 'claude plain@claude-plugins-official',
    'claude shaonly@claude-plugins-official', 'claude superpowers@superpowers-tp',
    'codex gmail@openai-curated-remote', 'codex plain@claude-plugins-official', 'opencode superpowers'].sort());
  assert.equal(report.upstream.length, 2);
  assert.ok(report.upstream.every(u => u.adopted), JSON.stringify(report.upstream));
  assert.equal(countDiffs(report), 0);
});

test('classifies plugins', async () => {
  const f = fixture();
  const report = await collect(f.opts());
  assert.equal(row(report, 'claude', 'superpowers@superpowers-tp').class, '①');   // has hooks, but the name decides
  assert.equal(row(report, 'opencode', 'superpowers').class, '①');
  assert.equal(row(report, 'claude', 'hooky@claude-plugins-official').class, '②');  // hooks/hooks.json
  assert.equal(row(report, 'claude', 'mcpy@claude-plugins-official').class, '②');   // .mcp.json
  assert.equal(row(report, 'codex', 'gmail@openai-curated-remote').class, '②');    // remote = apps
  assert.equal(row(report, 'claude', 'plain@claude-plugins-official').class, '③');
  assert.equal(row(report, 'codex', 'plain@claude-plugins-official').class, '③');
  assert.equal(row(report, 'claude', 'shaonly@claude-plugins-official').class, '③');
});

test('detects catalog version difference', async () => {
  const f = fixture();
  const mp = path.join(f.cat, '.claude-plugin', 'marketplace.json');
  const m = readJson(mp);
  m.plugins.find(p => p.name === 'hooky').version = '1.0.1';
  writeJson(mp, m);
  write(path.join(f.cat, 'plugins', 'hooky', 'hooks', 'hooks.json'), '{"hooks":{"PreToolUse":[]}}\n');
  const report = await collect(f.opts());
  const r = row(report, 'claude', 'hooky@claude-plugins-official');
  assert.equal(r.installed, '1.0.0');
  assert.equal(r.catalog, '1.0.1');
  assert.ok(r.changed.includes('hooks/hooks.json'), JSON.stringify(r.changed));
  assert.ok(!r.changed.includes('.mcp.json'));
  assert.equal(countDiffs(report), 1);
});

// The real ponytail 4.8.4 -> 5.3.3: no hooks/hooks.json; plugin.json's `hooks` grows from one file to two.
test('changed lists hook files named in plugin.json', async () => {
  const f = fixture();
  writeJson(path.join(f.dirs.plain, '.claude-plugin', 'plugin.json'), { name: 'plain', version: '1.0.0', description: 'plain skill',
    hooks: './hooks/a.json' });
  write(path.join(f.dirs.plain, 'hooks', 'a.json'), '{"hooks":{}}\n');
  const mp = path.join(f.cat, '.claude-plugin', 'marketplace.json');
  const m = readJson(mp);
  m.plugins.find(p => p.name === 'plain').version = '1.1.0';
  writeJson(mp, m);
  writeJson(path.join(f.cat, 'plugins', 'plain', '.claude-plugin', 'plugin.json'), { name: 'plain', version: '1.1.0', description: 'plain skill',
    hooks: ['./hooks/a.json', './hooks/b.json'] });
  write(path.join(f.cat, 'plugins', 'plain', 'hooks', 'a.json'), '{"hooks":{}}\n');
  write(path.join(f.cat, 'plugins', 'plain', 'hooks', 'b.json'), '{"hooks":{"Stop":[]}}\n');
  const report = await collect(f.opts());
  const r = row(report, 'claude', 'plain@claude-plugins-official');
  assert.equal(r.class, '②');
  assert.ok(r.changed.includes('hooks/b.json'), JSON.stringify(r.changed));
  assert.ok(!r.changed.includes('hooks/a.json'), JSON.stringify(r.changed));
  assert.ok(!r.changed.includes('description'), JSON.stringify(r.changed));
});

test('version from plugin.json for ./ source', async () => {
  const f = fixture();
  const entry = readJson(path.join(f.cat, '.claude-plugin', 'marketplace.json')).plugins.find(p => p.name === 'mcpy');
  assert.equal(entry.version, undefined);
  assert.equal(entry.source, './external_plugins/mcpy');
  let report = await collect(f.opts());
  assert.equal(row(report, 'claude', 'mcpy@claude-plugins-official').catalog, '3.0.0');
  assert.equal(countDiffs(report), 0);
  writeJson(path.join(f.cat, 'external_plugins', 'mcpy', '.claude-plugin', 'plugin.json'), { name: 'mcpy', version: '3.0.1', description: 'mcp server' });
  report = await collect(f.opts());
  assert.equal(row(report, 'claude', 'mcpy@claude-plugins-official').catalog, '3.0.1');
  assert.equal(countDiffs(report), 1);
});

test('remote plugin change since last month', async () => {
  const f = fixture();
  const report = await collect(f.opts());
  assert.equal(row(report, 'codex', 'gmail@openai-curated-remote').catalog, null);
  assert.equal(countDiffs(report, { installed: { 'codex gmail@openai-curated-remote': '0.1.9' } }), 1);
  assert.equal(countDiffs(report, { installed: { 'codex gmail@openai-curated-remote': '0.1.10' } }), 0);
});

// The official marketplace keeps its auto-update (spec §2.5): the harness moves the plugin and the catalog together,
// so the installed version equals the catalog's. A move since last month is still one diff.
test('auto-updated plugin since last month', async () => {
  const f = fixture();
  const report = await collect(f.opts());
  const r = row(report, 'claude', 'hooky@claude-plugins-official');
  assert.equal(r.catalog, r.installed);
  const prev = { installed: { 'claude hooky@claude-plugins-official': '0.9.0' } };
  assert.equal(countDiffs(report, prev), 1);
  assert.match(diffItems(report, prev)[0], /^claude hooky@claude-plugins-official: 前回 0\.9\.0 → 今 1\.0\.0/);
  assert.equal(countDiffs(report, { installed: { 'claude hooky@claude-plugins-official': '1.0.0' } }), 0);
  // Behind the catalog and moved since last month: still one line.
  const mp = path.join(f.cat, '.claude-plugin', 'marketplace.json');
  const m = readJson(mp);
  m.plugins.find(p => p.name === 'hooky').version = '1.0.1';
  writeJson(mp, m);
  const behind = await collect(f.opts());
  const items = diffItems(behind, prev);
  assert.equal(items.length, 1, JSON.stringify(items));
  assert.match(items[0], /入っている版 1\.0\.0、カタログの版 1\.0\.1。前回 0\.9\.0 → 今 1\.0\.0/);
});

test('sha-only catalog entry', async () => {
  const f = fixture();
  let report = await collect(f.opts());
  assert.equal(row(report, 'claude', 'shaonly@claude-plugins-official').catalog, 'aaaaaaa');
  assert.equal(countDiffs(report), 0);
  f.installed.plugins['shaonly@claude-plugins-official'][0].gitCommitSha = 'b'.repeat(40);
  writeJson(path.join(f.plugins, 'installed_plugins.json'), f.installed);
  report = await collect(f.opts());
  const r = row(report, 'claude', 'shaonly@claude-plugins-official');
  assert.equal(r.catalog, 'aaaaaaa');
  assert.deepEqual(r.changed, ['外部 source（差分は未取得）']);
  assert.equal(countDiffs(report), 1);
});

// A sha-only entry can move by its commit alone, the version string unchanged (the auto-update moves the catalog's
// sha and the installed sha together). The summary keeps the installed sha, and a move since last month is one diff.
test('sha-only entry moved by its commit since last month', async () => {
  const f = fixture();
  const lastMonth = summary(await collect(f.opts()), null, 'T');
  assert.equal(lastMonth.shas['claude shaonly@claude-plugins-official'], 'aaaaaaa');
  assert.equal(lastMonth.shas['claude hooky@claude-plugins-official'], undefined);   // a catalog version: no sha kept
  const mp = path.join(f.cat, '.claude-plugin', 'marketplace.json');
  const m = readJson(mp);
  m.plugins.find(p => p.name === 'shaonly').source.sha = 'b'.repeat(40);
  writeJson(mp, m);
  f.installed.plugins['shaonly@claude-plugins-official'][0].gitCommitSha = 'b'.repeat(40);
  writeJson(path.join(f.plugins, 'installed_plugins.json'), f.installed);
  const report = await collect(f.opts());
  const r = row(report, 'claude', 'shaonly@claude-plugins-official');
  assert.equal(r.catalog, r.installedSha);
  assert.equal(r.installed, 'aaaaaaaaaaaa');   // the version string did not move
  const items = diffItems(report, lastMonth);
  assert.equal(items.length, 1, JSON.stringify(items));
  assert.match(items[0], /^claude shaonly@claude-plugins-official: 前回 aaaaaaaaaaaa（aaaaaaa） → 今 aaaaaaaaaaaa（bbbbbbb）（カタログの版と同じ）$/);
  // A summary without `shas` (written before this field existed) adds no diff.
  assert.equal(countDiffs(report, { installed: lastMonth.installed }), 0);
  // An unreadable Claude list keeps last month's shas.
  const kept = summary({ ...report, rows: report.rows.filter(x => x.harness !== 'claude'), unreadHarnesses: ['claude'] }, lastMonth, 'T');
  assert.equal(kept.shas['claude shaonly@claude-plugins-official'], 'aaaaaaa');
});

test('upstream superpowers newer than adopted', async () => {
  const f = fixture();
  const mp = path.join(f.cat, '.claude-plugin', 'marketplace.json');
  const setUpstream = version => {
    const m = readJson(mp);
    const sp = m.plugins.find(p => p.name === 'superpowers');
    sp.version = version;
    sp.source.sha = 'd'.repeat(40);   // a sha that is neither adopted one: only the version can match
    writeJson(mp, m);
  };
  setUpstream('7.0.1');
  let report = await collect(f.opts());
  let u = report.upstream.find(x => x.catalog.includes('claude-plugins-official'));
  assert.equal(u.version, '7.0.1');
  assert.equal(u.sha, 'd'.repeat(40));
  assert.equal(u.adopted, false);
  assert.equal(countDiffs(report), 1);
  setUpstream('7.0.0');
  report = await collect(f.opts());
  u = report.upstream.find(x => x.catalog.includes('claude-plugins-official'));
  assert.equal(u.adopted, true);
  assert.equal(countDiffs(report), 0);
});

test('upstream superpowers on the remote catalog', async () => {
  const f = fixture();
  f.codexList.available[0].version = '7.0.1';
  f.answers['codex plugin list --json --available'].stdout = JSON.stringify(f.codexList);
  const report = await collect(f.opts());
  const u = report.upstream.find(x => x.catalog.includes('openai-curated-remote'));
  assert.equal(u.version, '7.0.1');
  assert.equal(u.adopted, false);
  assert.equal(countDiffs(report), 1);
});

// The official catalog's context7・github・playwright・skill-creator: no version in the entry, no source.sha and no
// version in plugin.json (installed as the marketplace commit's head). The files under the source are compared with
// the same paths in the installed folder; the row names a count and the hook/MCP/description parts, never contents.
test('versionless ./ source compares files', async () => {
  const f = fixture();
  const dir = path.join(f.plugins, 'cache', 'claude-plugins-official', 'bare', 'a7ba5b93db0c');
  const src = path.join(f.cat, 'plugins', 'bare');
  for (const base of [dir, src]) {
    writeJson(path.join(base, '.claude-plugin', 'plugin.json'), { name: 'bare', description: 'no version' });
    write(path.join(base, 'skills', 'b', 'SKILL.md'), '# b\n');
  }
  // Codex checks its catalog out under this PC's core.autocrlf=true: CRLF against the catalog's LF is the same file.
  write(path.join(dir, 'skills', 'b', 'README.md'), '# b\r\nline\r\n');
  write(path.join(src, 'skills', 'b', 'README.md'), '# b\nline\n');
  write(path.join(dir, '.orphaned_at'), '1762128000000');   // harness marks on the installed side
  write(path.join(dir, '.in_use', 'x'), '1');
  write(path.join(src, '.git', 'HEAD'), 'ref: refs/heads/main\n');   // never compared
  write(path.join(src, '.in_use', 'y'), '2');
  write(path.join(src, '.orphaned_at'), '1');
  f.installed.plugins['bare@claude-plugins-official'] = [{ scope: 'user', installPath: dir, version: 'a7ba5b93db0c',
    installedAt: '2026-11-01T00:00:00.000Z', lastUpdated: '2026-11-01T00:00:00.000Z', gitCommitSha: 'a7ba5b93db0c'.padEnd(40, '0') }];
  writeJson(path.join(f.plugins, 'installed_plugins.json'), f.installed);
  const mp = path.join(f.cat, '.claude-plugin', 'marketplace.json');
  const m = readJson(mp);
  m.plugins.push({ name: 'bare', source: './plugins/bare' });
  writeJson(mp, m);

  let report = await collect(f.opts());
  let r = row(report, 'claude', 'bare@claude-plugins-official');
  assert.equal(r.catalog, null);
  assert.equal(r.filesChanged, 0);
  assert.equal(countDiffs(report), 0);

  write(path.join(src, 'skills', 'b', 'SKILL.md'), '# b, changed upstream\n');
  report = await collect(f.opts());
  r = row(report, 'claude', 'bare@claude-plugins-official');
  assert.equal(r.filesChanged, 1);
  assert.equal(countDiffs(report), 1);
  assert.match(r.changed.join('・'), /1/);
  let table = renderTable(report);
  assert.match(table, /^- claude bare@claude-plugins-official: [^\n]*1/m);
  assert.ok(!table.includes('changed upstream'), 'file contents leaked');

  // A second changed file (the description) is still one diff for the row, and the part is named.
  writeJson(path.join(src, '.claude-plugin', 'plugin.json'), { name: 'bare', description: 'new words' });
  report = await collect(f.opts());
  r = row(report, 'claude', 'bare@claude-plugins-official');
  assert.equal(r.filesChanged, 2);
  assert.ok(r.changed.includes('description'), JSON.stringify(r.changed));
  assert.equal(countDiffs(report), 1);
  table = renderTable(report);
  assert.ok(!table.includes('new words'), 'file contents leaked');

  // Files differ and the installed version moved since last month: still one line, naming the move.
  const moved = { installed: { 'claude bare@claude-plugins-official': '0123456789ab' } };
  let items = diffItems(report, moved);
  assert.equal(items.length, 1, JSON.stringify(items));
  assert.match(items[0], /違うファイル 2（カタログの版なし。前回 0123456789ab → 今 a7ba5b93db0c）/);

  // Same files as the catalog, moved since last month (the auto-update moved both): one line.
  for (const base of [dir, src]) writeJson(path.join(base, '.claude-plugin', 'plugin.json'), { name: 'bare', description: 'new words' });
  write(path.join(dir, 'skills', 'b', 'SKILL.md'), '# b, changed upstream\n');
  report = await collect(f.opts());
  assert.equal(row(report, 'claude', 'bare@claude-plugins-official').filesChanged, 0);
  items = diffItems(report, moved);
  assert.equal(items.length, 1, JSON.stringify(items));
  assert.match(items[0], /^claude bare@claude-plugins-official: 前回 0123456789ab → 今 a7ba5b93db0c（カタログの版なし）$/);
});

// 決めたこと 10: the catalogs that carry upstream superpowers. A readable one without a superpowers entry, or a remote
// list without it, is a diff ("取れない"); a git catalog that never carries superpowers (ponytail) gives no row.
test('upstream catalog without superpowers is a diff', async () => {
  const f = fixture();
  const km = readJson(path.join(f.plugins, 'known_marketplaces.json'));
  km.ponytail = { source: { source: 'github', repo: 'example/ponytail' }, installLocation: path.join(f.plugins, 'marketplaces', 'ponytail') };
  writeJson(path.join(f.plugins, 'known_marketplaces.json'), km);
  writeJson(path.join(f.root, 'catalogs', 'claude-ponytail', '.claude-plugin', 'marketplace.json'),
    { name: 'ponytail', plugins: [{ name: 'ponytail', version: '1.0.0', source: './' }] });
  let report = await collect(f.opts());
  assert.equal(countDiffs(report), 0);
  assert.ok(!report.upstream.some(u => u.catalog.includes('ponytail')), JSON.stringify(report.upstream));

  const mp = path.join(f.cat, '.claude-plugin', 'marketplace.json');
  const m = readJson(mp);
  m.plugins = m.plugins.filter(p => p.name !== 'superpowers');
  writeJson(mp, m);
  report = await collect(f.opts());
  const u = report.upstream.find(x => x.catalog.includes('claude-plugins-official'));
  assert.deepEqual([u.version, u.sha, u.adopted], [null, null, false]);
  assert.equal(countDiffs(report), 1);
  assert.match(renderTable(report), /版が取れない/);

  const g = fixture();
  g.codexList.available = [];
  g.answers['codex plugin list --json --available'].stdout = JSON.stringify(g.codexList);
  report = await collect(g.opts());
  const ru = report.upstream.find(x => x.catalog.includes('openai-curated-remote'));
  assert.ok(ru, JSON.stringify(report.upstream));
  assert.deepEqual([ru.version, ru.sha, ru.adopted], [null, null, false]);
  assert.equal(countDiffs(report), 1);
});

// No catalog copy (refresh off, never cloned): the month cannot confirm upstream, so it is a diff, not silence.
test('missing catalog copy is a diff', async () => {
  const f = fixture();
  fs.rmSync(f.cat, { recursive: true, force: true });
  const report = await collect(f.opts());
  const u = report.upstream.find(x => x.catalog.includes('claude-plugins-official'));
  assert.deepEqual([u.version, u.sha, u.adopted], [null, null, false]);
  assert.equal(row(report, 'claude', 'plain@claude-plugins-official').catalog, null);
  assert.equal(countDiffs(report), 1);
  assert.ok(report.notes.some(n => n.includes('claude-plugins-official')), JSON.stringify(report.notes));
  assert.match(renderTable(report), /版が取れない/);
});

// An old clone is still there but git cannot refresh it: comparing with the old copy must not look like "no update".
test('refresh failure with an old clone is a diff', async () => {
  const f = fixture();
  fs.mkdirSync(path.join(f.cat, '.git'));   // an existing clone: refresh takes the fetch path, and the fake git fails
  assert.equal(countDiffs(await collect(f.opts())), 0);
  const report = await collect({ ...f.opts(), refresh: true });
  assert.ok(f.calls.some(c => c.startsWith(`git -c core.autocrlf=false -C ${f.cat} fetch`)), JSON.stringify(f.calls));
  assert.equal(countDiffs(report), 1);
  assert.ok(report.upstream.find(u => u.catalog.includes('claude-plugins-official')).stale);
  assert.ok(row(report, 'claude', 'plain@claude-plugins-official').stale);
  const table = renderTable(report);
  assert.match(table, /^- カタログを取り直せなかった: [^\n]*claude-plugins-official/m);
  assert.match(table, /古い写し/);
});

// A failed --version keeps last month's version as the baseline and is itself a diff.
test('unreadable body keeps last month\'s version', async () => {
  const f = fixture();
  writeJson(path.join(f.root, 'plugin-updates.json'), { date: '2026-10-03', table: 'x', diffs: 0,
    bodies: { claude: '2.1.300', 'codex-cli': '0.166.0', opencode: '1.19.5' }, installed: {} });
  delete f.answers['claude --version'];
  let r = cli(f);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  let summary = readJson(path.join(f.root, 'plugin-updates.json'));
  assert.equal(summary.bodies.claude, '2.1.300');
  assert.equal(summary.diffs, 1);
  const table = fs.readFileSync(summary.table, 'utf8');
  assert.match(table, /^- 本体 claude: [^\n]*読めない/m);
  assert.match(table, /\| claude \| 2\.1\.300 \| 読めない \|/);
  // Next month it reads again: the change from the kept baseline is a diff.
  f.answers['claude --version'] = { status: 0, stdout: '2.2.0 (Claude Code)\n' };
  r = cli(f);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  summary = readJson(path.join(f.root, 'plugin-updates.json'));
  assert.equal(summary.bodies.claude, '2.2.0');
  assert.equal(summary.diffs, 1);
});

// A failed codex plugin list keeps last month's Codex rows (the remote plugins' only baseline) and is a diff.
test('unreadable codex list keeps last month\'s rows', async () => {
  const f = fixture();
  const lastMonth = { 'codex gmail@openai-curated-remote': '0.1.10', 'codex plain@claude-plugins-official': '1.0.0', 'claude plain@claude-plugins-official': '1.0.0' };
  writeJson(path.join(f.root, 'plugin-updates.json'), { date: '2026-10-03', table: 'x', diffs: 0,
    bodies: { claude: '2.1.317', 'codex-cli': '0.166.0', opencode: '1.19.5' }, installed: lastMonth });
  const listing = f.answers['codex plugin list --json --available'];
  f.answers['codex plugin list --json --available'] = { status: 1, stdout: '' };
  let r = cli(f);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  let summary = readJson(path.join(f.root, 'plugin-updates.json'));
  assert.equal(summary.installed['codex gmail@openai-curated-remote'], '0.1.10');
  assert.equal(summary.installed['codex plain@claude-plugins-official'], '1.0.0');
  assert.ok(summary.diffs >= 1);
  assert.match(fs.readFileSync(summary.table, 'utf8'), /codex plugin list が読めない/);
  // Next month the list reads again and gmail moved: the kept baseline catches it.
  const list = JSON.parse(listing.stdout);
  list.installed.find(p => p.pluginId === 'gmail@openai-curated-remote').version = '0.1.11';
  f.answers['codex plugin list --json --available'] = { status: 0, stdout: JSON.stringify(list) };
  r = cli(f);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  summary = readJson(path.join(f.root, 'plugin-updates.json'));
  assert.equal(summary.diffs, 1);
  assert.equal(summary.installed['codex gmail@openai-curated-remote'], '0.1.11');
});

// A body that was there last month and whose harness is gone now: one diff, not silence.
test('body gone since last month', async () => {
  const f = fixture();
  const report = await collect(f.opts());
  assert.equal(countDiffs(report, { bodies: { 'codex-app': '0.166.0-alpha.5.1' } }), 1);
  assert.match(renderTable(report, { bodies: { 'codex-app': '0.166.0-alpha.5.1' } }), /^- 本体 codex-app: 前回 0\.166\.0-alpha\.5\.1 → 無い/m);
});

test('body version change since last month', async () => {
  const f = fixture();
  const report = await collect(f.opts());
  assert.equal(countDiffs(report, { bodies: { claude: '2.1.316' } }), 1);
  assert.equal(countDiffs(report, { bodies: { claude: '2.1.317' } }), 0);
  const table = renderTable(report, { bodies: { claude: '2.1.316' } });
  assert.match(table, /\| claude \| 2\.1\.316 \| 2\.1\.317 \|/);
});

// Every file under dir -> its mtime and sha256, to show that nothing under home was touched.
function snapshot(dir) {
  const out = {};
  const walk = d => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else out[path.relative(dir, p)] = `${fs.statSync(p).mtimeMs} ${crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')}`;
    }
  };
  walk(dir);
  return out;
}

test('refresh clones catalogs into root only', async () => {
  const f = fixture();
  // No github marketplace here (it would go to the network): Claude Code keeps only the local one.
  const km = readJson(path.join(f.plugins, 'known_marketplaces.json'));
  delete km['claude-plugins-official'];
  writeJson(path.join(f.plugins, 'known_marketplaces.json'), km);
  // A local bare repo stands in for the git marketplace of Codex.
  const bare = path.join(f.base, 'remote.git'), work = path.join(f.base, 'work');
  git(f.base, 'init', '--bare', '-b', 'main', bare);
  git(f.base, 'init', '-b', 'main', work);
  const publish = (version, message) => {
    writeJson(path.join(work, '.claude-plugin', 'marketplace.json'), { name: 'claude-plugins-official', plugins: [
      { name: 'plain', version, source: './plugins/plain' },
      { name: 'superpowers', source: { source: 'url', url: 'https://github.com/obra/superpowers.git', sha: SHA_700 } }] });
    git(work, 'add', '.claude-plugin/marketplace.json');
    git(work, 'commit', '-m', message);
    git(work, 'push', bare, 'main');
  };
  publish('1.0.0', 'one');
  write(path.join(f.home, '.codex', 'config.toml'), [
    '[marketplaces.claude-plugins-official]', 'source_type = "git"', `source = '${bare}'`, ''].join('\n'));
  const before = snapshot(f.home);
  const calls = [];
  const run = (cmd, args) => {
    calls.push([cmd, ...args].join(' '));
    return cmd === 'git' ? runCommand(cmd, args, 120000) : f.run(cmd, args);
  };

  let report = await collect({ home: f.home, root: f.root, run, refresh: true });
  const clone = path.join(f.root, 'catalogs', 'codex-claude-plugins-official');
  assert.ok(fs.existsSync(path.join(clone, '.claude-plugin', 'marketplace.json')), JSON.stringify(calls));
  assert.equal(row(report, 'codex', 'plain@claude-plugins-official').catalog, '1.0.0');

  publish('1.0.1', 'two');   // the second refresh takes the fetch + reset path
  report = await collect({ home: f.home, root: f.root, run, refresh: true });
  assert.equal(row(report, 'codex', 'plain@claude-plugins-official').catalog, '1.0.1');

  assert.deepEqual(snapshot(f.home), before);
  const gitCalls = calls.filter(c => c.startsWith('git '));
  assert.ok(gitCalls.some(c => / clone /.test(c)) && gitCalls.some(c => / fetch /.test(c)), JSON.stringify(gitCalls));
  for (const c of calls) assert.doesNotMatch(c, /marketplace (update|upgrade)|plugin (add|remove|install)|\bremove\b/, c);
});

// A local bare repo holding one marketplace.json (plain at `version`, superpowers at the adopted 7.0.0).
function bareCatalog(base, name, version) {
  const bare = path.join(base, `${name}.git`), work = path.join(base, `${name}-work`);
  git(base, 'init', '--bare', '-b', 'main', bare);
  git(base, 'init', '-b', 'main', work);
  writeJson(path.join(work, '.claude-plugin', 'marketplace.json'), { name: 'claude-plugins-official', plugins: [
    { name: 'plain', version, source: './plugins/plain' },
    { name: 'superpowers', source: { source: 'url', url: 'https://github.com/obra/superpowers.git', sha: SHA_700 } }] });
  git(work, 'add', '.claude-plugin/marketplace.json');
  git(work, 'commit', '-m', version);
  git(work, 'push', bare, 'main');
  return bare;
}
// No network: the fixture's github marketplaces go, so git runs only against local bare repos.
function offline(f) {
  const km = readJson(path.join(f.plugins, 'known_marketplaces.json'));
  delete km['claude-plugins-official'];
  writeJson(path.join(f.plugins, 'known_marketplaces.json'), km);
  write(path.join(f.home, '.codex', 'config.toml'), 'model = "gpt"\n');
  const calls = [];
  const run = (cmd, args) => { calls.push([cmd, ...args]); return cmd === 'git' ? runCommand(cmd, args, 120000) : f.run(cmd, args); };
  return { km, calls, run };
}

test('a marketplace name cannot write outside catalogs', async () => {
  const f = fixture();
  const { km, calls, run } = offline(f);
  km['../../../escape'] = { source: { source: 'git', url: bareCatalog(f.base, 'remote', '1.0.0') } };
  writeJson(path.join(f.plugins, 'known_marketplaces.json'), km);
  await collect({ home: f.home, root: f.root, run, refresh: true });
  assert.ok(!fs.existsSync(path.join(f.root, 'escape')), 'wrote outside catalogs');
  assert.ok(!fs.existsSync(path.join(f.base, 'escape')), 'wrote outside root');
  const catalogs = path.join(f.root, 'catalogs');
  const inside = p => { const rel = path.relative(catalogs, path.resolve(p)); return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel); };
  const clones = calls.filter(c => c[0] === 'git' && c.includes('clone')).map(c => c.at(-1));
  assert.equal(clones.length, 1, JSON.stringify(calls));
  for (const c of calls.filter(c => c[0] === 'git')) {
    const target = c.includes('clone') ? c.at(-1) : c[c.indexOf('-C') + 1];
    assert.ok(inside(target), `git outside catalogs: ${c.join(' ')}`);
  }
  assert.ok(fs.existsSync(path.join(clones[0], '.claude-plugin', 'marketplace.json')));
});

test('a clone whose origin is not the catalog URL is cloned again', async () => {
  const f = fixture();
  const { calls, run } = offline(f);
  const a = bareCatalog(f.base, 'a', '1.0.0'), b = bareCatalog(f.base, 'b', '2.0.0');
  const point = url => write(path.join(f.home, '.codex', 'config.toml'),
    ['[marketplaces.claude-plugins-official]', 'source_type = "git"', `source = '${url}'`, ''].join('\n'));
  point(a);
  let report = await collect({ home: f.home, root: f.root, run, refresh: true });
  assert.equal(row(report, 'codex', 'plain@claude-plugins-official').catalog, '1.0.0');
  point(b);
  report = await collect({ home: f.home, root: f.root, run, refresh: true });
  assert.equal(row(report, 'codex', 'plain@claude-plugins-official').catalog, '2.0.0', JSON.stringify(calls));
  const clone = path.join(f.root, 'catalogs', 'codex-claude-plugins-official');
  assert.equal(path.resolve(git(clone, 'remote', 'get-url', 'origin').trim()), path.resolve(b));
  assert.equal(countDiffs(report, { installed: {} }), 1);   // plain 1.0.0 installed, the catalog has 2.0.0
});

// The point is "returns long before the child's 60 s, and the child is gone": the bounds leave room for a busy
// machine (the full suite runs the test files in parallel).
test('run command times out', async () => {
  const pidFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-updates-')), 'pid');
  const t0 = Date.now();
  const r = await runCommand(process.execPath, ['-e', `require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid)); setTimeout(()=>{}, 60000)`], 3000);
  assert.equal(r.status, null);
  assert.ok(Date.now() - t0 < 15000, `${Date.now() - t0} ms`);
  const pid = Number(fs.readFileSync(pidFile, 'utf8'));
  const alive = () => { try { process.kill(pid, 0); return true; } catch { return false; } };
  for (let i = 0; i < 100 && alive(); i++) await new Promise(res => setTimeout(res, 100));
  assert.equal(alive(), false, `child ${pid} still running`);
});

test('run command quotes arguments for the shell', async () => {
  // A bare name goes through cmd.exe on Windows: ">" and spaces must reach the child as one argument.
  const r = await runCommand('node', ['-e', 'console.log(process.argv[1])', 'a>b c'], 30000);
  assert.equal(r.status, 0);
  assert.equal(r.stdout.trim(), 'a>b c');
});

function cli(f, ...extra) {
  const fake = path.join(f.base, 'fake.json');
  writeJson(fake, f.answers);
  return spawnSync(process.execPath, [script, '--home', f.home, '--vault', f.vault, '--root', f.root, '--machine', 'test', '--no-refresh', ...extra],
    { encoding: 'utf8', env: { ...gitEnv, PLUGIN_UPDATES_FAKE: fake } });
}

test('writes table and summary', async () => {
  const f = fixture();
  // mcpy moves to 3.0.1 and its MCP setting changes: one diff, and the table names .mcp.json without its URL.
  writeJson(path.join(f.cat, 'external_plugins', 'mcpy', '.claude-plugin', 'plugin.json'), { name: 'mcpy', version: '3.0.1', description: 'mcp server' });
  writeJson(path.join(f.cat, 'external_plugins', 'mcpy', '.mcp.json'), { mcpServers: { mcpy: { type: 'http', url: 'https://mcp.example.invalid/v2?key=SECRET2' } } });
  const r = cli(f);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const tablePath = path.join(f.vault, 'AI', 'Context', 'PLUGIN_UPDATES_test.md');
  const table = fs.readFileSync(tablePath, 'utf8');
  const summary = readJson(path.join(f.root, 'plugin-updates.json'));
  const m = /差の数: (\d+)/.exec(table);
  assert.ok(m, table);
  assert.equal(summary.diffs, Number(m[1]));
  assert.equal(summary.diffs, 1);
  assert.match(summary.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(path.resolve(summary.table), path.resolve(tablePath));
  assert.equal(summary.bodies.claude, '2.1.317');
  assert.equal(summary.installed['codex gmail@openai-curated-remote'], '0.1.10');
  assert.equal(summary.installed['claude mcpy@claude-plugins-official'], '3.0.0');
  assert.match(table, /\.mcp\.json/);
  assert.match(table, /claude-plugins-official/);
  for (const text of [table, JSON.stringify(summary)]) {
    assert.ok(!text.includes('mcp.example.invalid'), 'an MCP URL leaked');
    assert.ok(!text.includes('SECRET'), 'an MCP key leaked');
  }
  assert.ok(!table.includes('\r'));
});

// Last month's summary is there but broken: the baseline is gone, which is itself one diff.
test('unreadable last summary is a diff', async () => {
  const f = fixture();
  write(path.join(f.root, 'plugin-updates.json'), '{"date": "2026-10-03", "diffs": ');
  const r = cli(f);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const summary = readJson(path.join(f.root, 'plugin-updates.json'));
  assert.equal(summary.diffs, 1);
  assert.match(fs.readFileSync(summary.table, 'utf8'), /^- 前回の plugin-updates\.json が読めない/m);
  assert.match(r.stdout, /^-- 前回の plugin-updates\.json が読めない/m);
});

// The vault root is never created: a wrong --vault (or a machine without the vault) writes nothing and returns 1.
test('missing vault writes nothing', async () => {
  const f = fixture();
  fs.rmSync(f.vault, { recursive: true, force: true });
  const r = cli(f);
  assert.equal(r.status, 1, r.stderr + r.stdout);
  assert.match(r.stderr, /vault/);
  assert.ok(!fs.existsSync(f.vault), 'the vault root was created');
  assert.ok(!fs.existsSync(path.join(f.root, 'plugin-updates.json')), 'the summary was written');
  const bad = cli(f, '--no-such-option');
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /使い方: node scripts\/plugin-updates\.mjs/);
});

test('commit only the table', async () => {
  const f = fixture();
  git(f.vault, 'init', '-b', 'main');
  write(path.join(f.vault, 'README.md'), '# vault\n');
  git(f.vault, 'add', 'README.md');
  git(f.vault, 'commit', '-m', 'init');
  write(path.join(f.vault, 'other.md'), 'untracked\n');
  write(path.join(f.vault, 'staged.md'), 'staged\n');
  git(f.vault, 'add', 'staged.md');
  const r = cli(f, '--commit');
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.equal(git(f.vault, 'show', '--name-only', '--format=', 'HEAD').trim(), 'AI/Context/PLUGIN_UPDATES_test.md');
  const date = readJson(path.join(f.root, 'plugin-updates.json')).date;
  assert.equal(git(f.vault, 'log', '-1', '--format=%s').trim(), `plugin-updates: test ${date}`);
  assert.equal(git(f.vault, 'diff', '--cached', '--name-only').trim(), 'staged.md');
  assert.match(git(f.vault, 'status', '--porcelain'), /\?\? other\.md/);
});

// The classes (①②③) of every row go into the summary, so the gate's comparison reads them from plugin-updates.json.
test('summary writes classes', () => {
  const report = { date: '2026-11-07', table: 'T', bodies: {}, upstream: [], unreadHarnesses: [], rows: [
    { harness: 'claude', id: 'superpowers@superpowers-tp', class: '①', installed: '6.4.1-tp.1' },
    { harness: 'claude', id: 'hooky@claude-plugins-official', class: '②', installed: '1.0.0' },
    { harness: 'codex', id: 'plain@openai-curated', class: '③', installed: '2.0.0' },
  ] };
  const s = summary(report, null, 'T');
  assert.deepEqual(s.classes, {
    'claude superpowers@superpowers-tp': '①',
    'claude hooky@claude-plugins-official': '②',
    'codex plain@openai-curated': '③',
  });
});

// A harness that could not be read keeps last month's classes, as it keeps its installed versions.
test('summary keeps classes of an unread harness', () => {
  const previous = { date: '2026-10-07', bodies: {}, installed: {}, shas: {},
    classes: { 'codex cap@openai-curated': '②', 'claude hooky@claude-plugins-official': '②' } };
  const report = { date: '2026-11-07', table: 'T', bodies: {}, upstream: [], unreadHarnesses: ['codex'], rows: [
    { harness: 'claude', id: 'hooky@claude-plugins-official', class: '②', installed: '1.0.0' },
  ] };
  const s = summary(report, previous, 'T');
  assert.equal(s.classes['codex cap@openai-curated'], '②');
  assert.equal(s.classes['claude hooky@claude-plugins-official'], '②');
});

// ---- The gstack role copy (v4.10 Task 9. spec docs/superpowers/specs/2026-11-23-review-restructure-design.md §2.5 の 5) ----
// <root>/roles/gstack/SOURCE.md names the tag and each file's sha256. The fake git answers ls-remote, and its clone
// writes the upstream files into its last argument, so nothing reaches the network.
const GS_NAMES = ['api-contract', 'data-migration', 'maintainability', 'performance', 'red-team', 'security', 'state-machines', 'targeted', 'testing'];
const gsSha = s => crypto.createHash('sha256').update(s).digest('hex');
const gsRole = name => `# ${name}\n\nScope: x\n`;
const gsTmp = t => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-updates-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
function gstackCopy(root, tag = 'v1.102.2.0') {
  write(path.join(root, 'roles', 'gstack', 'SOURCE.md'), [
    '# gstack の役の写し', '', '- 上流: https://github.com/garrytan/gstack', `- タグ: ${tag}`, `- LICENSE の sha256: ${'e'.repeat(64)}`, '',
    '| ファイル | sha256 |', '|---|---|', ...GS_NAMES.map(n => `| ${n}.md | ${gsSha(gsRole(n))} |`), ''].join('\n'));
}
const lsRemote = tags => tags.map((t, i) => `${String(i + 1).padStart(40, 'a')}\trefs/tags/${t}`).join('\n') + '\n';
// ls-remote answers `tags` (null: the upstream cannot be read). The clone writes 8 of the 9 files: security.md
// changed and testing.md missing, so 2 of 9 differ.
function fakeGit(tags, calls) {
  return (cmd, args) => {
    calls.push([cmd, ...args]);
    if (cmd !== 'git') return { status: 1, stdout: '' };
    if (args.includes('ls-remote')) return tags ? { status: 0, stdout: lsRemote(tags) } : { status: 128, stdout: '' };
    if (args.includes('clone')) {
      const dir = args.at(-1);
      for (const n of GS_NAMES.filter(n => n !== 'testing'))
        write(path.join(dir, 'review', 'specialists', `${n}.md`), n === 'security' ? `${gsRole(n)}a new line\n` : gsRole(n));
      return { status: 0, stdout: '' };
    }
    return { status: 1, stdout: '' };
  };
}

test('latestTag compares version numbers, not strings', () => {
  const out = ['1a\trefs/tags/v1.9.0.0', '2b\trefs/tags/v1.10.0.0', '3c\trefs/tags/v1.10.0.0^{}', '4d\trefs/tags/nightly',
    '5e\trefs/heads/v9.9.9', '6f\trefs/tags/v2.0-beta'].join('\n');
  assert.equal(latestTag(out), 'v1.10.0.0');
  assert.equal(latestTag('1a\trefs/tags/v1.2\r\n2b\trefs/tags/v1.2.1\r\n'), 'v1.2.1');
  assert.equal(latestTag('4d\trefs/tags/nightly\n'), null);
  assert.equal(latestTag(''), null);
});

test('readSource reads the tag and the table rows only', t => {
  const root = gsTmp(t);
  gstackCopy(root);
  const text = fs.readFileSync(path.join(root, 'roles', 'gstack', 'SOURCE.md'), 'utf8');
  for (const s of [readSource(text), readSource(text.replace(/\n/g, '\r\n'))]) {
    assert.equal(s.tag, 'v1.102.2.0');
    assert.deepEqual(Object.keys(s.files), GS_NAMES.map(n => `${n}.md`));   // the LICENSE line is not a row
    assert.equal(s.files['testing.md'], gsSha(gsRole('testing')));
  }
  assert.deepEqual(readSource('no table here\n'), { tag: null, files: {} });
});

test('readSource reads the real backbone/roles/gstack/SOURCE.md (the Task 1 to Task 9 hand-over)', () => {
  const dir = path.join(templateRoot, 'backbone', 'roles', 'gstack');
  const s = readSource(fs.readFileSync(path.join(dir, 'SOURCE.md'), 'utf8'));
  assert.equal(s.tag, 'v1.102.2.0');
  assert.deepEqual(Object.keys(s.files), GS_NAMES.map(n => `${n}.md`));
  assert.deepEqual(Object.keys(s.files), fs.readdirSync(dir).filter(n => n.endsWith('.md') && n !== 'SOURCE.md').sort());
  for (const [f, h] of Object.entries(s.files)) assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex'), h, f);
});

test('gstackCheck: no copy, unreadable upstream, same tag, newer tag', async t => {
  const root = gsTmp(t);
  // No copy: nothing goes to the network.
  let calls = [], notes = [];
  assert.equal(await gstackCheck({ root, call: fakeGit(['v1.103.0.0'], calls), notes }), null);
  assert.deepEqual(calls, []);
  assert.ok(notes.some(n => n.startsWith('gstack の写しが無い（')), notes.join('\n'));

  gstackCopy(root);
  calls = []; notes = [];
  assert.equal(await gstackCheck({ root, call: fakeGit(null, calls), notes }), null);
  assert.ok(notes.some(n => n.startsWith('gstack の上流のタグが取れない（')), notes.join('\n'));

  calls = []; notes = [];
  assert.deepEqual(await gstackCheck({ root, call: fakeGit(['v1.101.0.0', 'v1.102.2.0'], calls), notes }),
    { tag: 'v1.102.2.0', latest: 'v1.102.2.0', changed: 0, files: [] });
  assert.ok(!calls.some(c => c.includes('clone')), JSON.stringify(calls));
  assert.deepEqual(notes, []);

  const old = path.join(root, 'catalogs', 'gstack', 'old.txt');
  write(old, 'last month\n');
  calls = []; notes = [];
  const r = await gstackCheck({ root, call: fakeGit(['v1.102.2.0', 'v1.103.0.0'], calls), notes });
  assert.deepEqual(r, { tag: 'v1.102.2.0', latest: 'v1.103.0.0', changed: 2, files: ['security.md', 'testing.md'] });
  assert.ok(!fs.existsSync(old), 'the previous copy was not removed before the clone');
  const clone = calls.find(c => c.includes('clone'));
  assert.deepEqual(clone.slice(0, 3), ['git', '-c', 'core.autocrlf=false'], JSON.stringify(clone));
  assert.equal(clone[clone.indexOf('--branch') + 1], 'v1.103.0.0');
  assert.ok(clone.includes(GSTACK_URL), JSON.stringify(clone));
  assert.equal(path.resolve(clone.at(-1)), path.resolve(root, 'catalogs', 'gstack'));
  assert.deepEqual(notes, []);
});

test('collect puts gstack in the summary, outside the diff count', async t => {
  const f = fixture();
  t.after(() => fs.rmSync(f.base, { recursive: true, force: true }));
  offline(f);   // no git catalog: with refresh, only the gstack calls go to git (the fake one)
  gstackCopy(f.root);
  const runWith = tags => { const g = fakeGit(tags, []); return (cmd, args) => (cmd === 'git' ? g(cmd, args) : f.run(cmd, args)); };
  const same = await collect({ home: f.home, root: f.root, run: runWith(['v1.102.2.0']), refresh: true });
  const newer = await collect({ home: f.home, root: f.root, run: runWith(['v1.102.2.0', 'v1.103.0.0']), refresh: true });
  assert.deepEqual(same.gstack, { tag: 'v1.102.2.0', latest: 'v1.102.2.0', changed: 0, files: [] });
  assert.deepEqual(newer.gstack, { tag: 'v1.102.2.0', latest: 'v1.103.0.0', changed: 2, files: ['security.md', 'testing.md'] });
  assert.equal(countDiffs(newer), countDiffs(same));
  assert.ok(!diffItems(newer).some(s => s.includes('gstack')), diffItems(newer).join('\n'));
  assert.deepEqual(summary(newer, null, 'T').gstack, newer.gstack);
  // --no-refresh: the upstream is not asked, and the summary keeps last month's value.
  const gitArgs = [];
  const quiet = await collect({ ...f.opts(), run: (cmd, args) => { if (cmd === 'git') gitArgs.push(args.join(' ')); return f.run(cmd, args); } });
  assert.equal(quiet.gstack, null);
  assert.ok(!gitArgs.some(a => a.includes('ls-remote') || a.includes('gstack')), gitArgs.join('\n'));
  assert.deepEqual(summary(quiet, { gstack: newer.gstack }, 'T').gstack, newer.gstack);
  assert.equal(summary(quiet, null, 'T').gstack, null);
});

test('the table shows the gstack copy and the upstream tag', () => {
  const report = { date: '2026-12-01', bodies: {}, upstream: [], rows: [], adopted: [], notes: [], unverified: [] };
  const gs = { tag: 'v1.102.2.0', latest: 'v1.103.0.0', changed: 2, files: ['security.md', 'testing.md'] };
  const table = renderTable({ ...report, gstack: gs }, null);
  assert.match(table, /^## gstack の役$/m);
  assert.match(table, /^\| v1\.102\.2\.0 \| v1\.103\.0\.0 \| 2 \|$/m);
  assert.match(table, /^変わったファイル: security\.md・testing\.md$/m);
  assert.match(table, /^- 差の数: 0$/m);
  assert.ok(!table.includes('今月は上流を見ていない'));
  // A month that did not ask the upstream shows last month's value; with none, dashes.
  const kept = renderTable({ ...report, gstack: null }, { date: '2026-11-01', gstack: gs });
  assert.match(kept, /^\| v1\.102\.2\.0 \| v1\.103\.0\.0 \| 2 \|$/m);
  assert.match(kept, /^今月は上流を見ていない（前回の値）。$/m);
  assert.match(renderTable({ ...report, gstack: null }, null), /^\| — \| — \| — \|$/m);
});
