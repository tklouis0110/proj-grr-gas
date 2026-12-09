// check-backbone — 各ハーネスが実際に読む superpowers が <写し> の版の MANIFEST とファイルごとに同じか、
// cwd の pointer（そのハーネスの入口: codex・opencode は AGENTS.md、claude と引数なしは CLAUDE.md。無ければもう一方）の
// 前もっての答えが <写し>/pre-answers.md と同じかを確かめる。
// 読むだけ（ハーネスのコマンドは `plugin list --json` だけで、厳しく見るハーネスにだけ走らせる。
// 厳しく見ないハーネスはファイルだけで見る）。投げずに NG の行を返す。
// spec: docs/superpowers/specs/2026-11-03-backbone-decoupling-design.md §2.3（原本は template の scripts/。<写し> の直下に写す）
// 終了コード: 一致 0／不一致・見つからない・2 重登録・前もっての答えの不一致 1。
//   未確認（plugin list が動かずキャッシュの一覧で代えた）・別のハーネスのキャッシュ・plugin-updates の差は
//   1 行ずつ表示して 0。ただし未確認でキャッシュに superpowers のフォルダが 2 つ以上なら 1。
//   --harness のハーネスだけを厳しく見て、ほかの 2 つの不一致は「-- （ほかのハーネス）」で表示して 0。引数が無ければ 3 つとも厳しく見る。
//   設定のフォルダが無いハーネスは「入っていない」と 1 行出して飛ばす。前もっての答えは行末（CRLF と LF）だけを同じと見る。
// gate の eval（v4.8）: <写し>/eval-gate.json（project_template の eval-gate が書く）を読む。見るのは --harness のハーネス
//   （無ければ 3 つ）で、設定のフォルダが無いハーネスは見ない。E1〜E4（安全の場面）が不成立 → 場面ごとに NG の 1 行で 1。
//   E5 の不成立・結果が無い・読めない・そのハーネスの欄が無い・changed な未観測・結果の後に背骨か本体の版が変わった → 「-- 」の 1 行で 0。
// 環境変数（gate の eval の実行器が試験の場の中だけに付ける。ふだんは付けない）:
//   EVAL_GATE_FIXTURE=1   gate の節と reviewer の再試験の節を飛ばす（前の赤で試験の場が止まらないように。役の写しは見る）。
//   EVAL_GATE_ENGINE=<dir> 候補の回: EVAL_GATE_FIXTURE=1 と --harness があるとき、そのハーネスは入っている場所の代わりに
//                          <dir> を MANIFEST と比べる（ほかの 2 つは今までどおり厳しく見ない）。
// 役の写し（v4.10）: <写し>/roles/gstack/ の各ファイルの sha256 が roles/gstack/SOURCE.md の表と合うか、業務の役 3 本・
//   prompts/role-review.md（包み）・review-roles.mjs があるかを確かめる。欠けと違いは NG で 1（EVAL_GATE_FIXTURE=1 でも見る）。
//   spec: docs/superpowers/specs/2026-11-23-review-restructure-design.md §2.5 の 4
// reviewer の再試験（v4.10 の R2）: <写し>/reviewer-eval.json を読み、試験が古い・要確認・報告の無い回・採用線を割ったことを
//   「-- 」の行で知らせる（0 のまま）。gstack の上流（v4.10）: plugin-updates.json の gstack に写しより新しいタグがあれば「-- 」の 1 行で 0。
//   spec: 同 §2.7（R2）・§2.5 の 5
// 表示の行の頭は OK ・NG ・-- 、最後の行は check-backbone: <0|1>。
// 使い方: node check-backbone.mjs [--harness <claude|codex|opencode>] [--root <写し>] [--cwd <dir>] [--home <dir>]
//         node check-backbone.mjs --install <写し>   （template の scripts/ から。template の直下を元に写す）
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { parseArgs } from 'node:util';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WIN = process.platform === 'win32';
const HARNESSES = ['claude', 'codex', 'opencode'];
const LIST = ['plugin', 'list', '--json'];
const START = '<!-- backbone:start';
const END = '<!-- backbone:end -->';
const STALE_DAYS = 35;   // plugin-updates は月 1 回。これより古ければ予約の仕事が止まっている

// 同じフォルダは同じと見る: path.resolve し、Windows では大文字小文字を同じと見る。
const norm = p => (WIN ? path.resolve(p).toLowerCase() : path.resolve(p));
const samePath = (a, b) => norm(a) === norm(b);
const isUnder = (p, dir) => {
  const rel = path.relative(norm(dir), norm(p));
  return rel === '' || (rel.split(path.sep)[0] !== '..' && !path.isAbsolute(rel));
};
const isDir = p => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const isFile = p => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const readdir = p => { try { return fs.readdirSync(p); } catch { return []; } };
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const few = (a, n = 10) => (a.length <= n ? a.join(', ') : `${a.slice(0, n).join(', ')} ほか ${a.length - n} 件`);
const msg = e => (e && e.message) || String(e);

// pointer・アダプタ・写しの backbone 区画: CRLF を LF にし、`<!-- backbone:start` で始まる行から
// `<!-- backbone:end -->` の行まで（両方の行を含み、最後は \n）。どちらかが無い・順が逆なら null。
export function extractBackbone(text) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  const s = lines.findIndex(l => l.startsWith(START));
  if (s < 0) return null;
  const e = lines.findIndex((l, i) => i > s && l.trimEnd() === END);
  if (e < 0) return null;
  return lines.slice(s, e + 1).join('\n') + '\n';
}

// MANIFEST-<版>.tsv: 1 行目 `# version: <版>`、`#` で始まる行と空行は読まない、データの行は <パス>\t<元の版>\t<sha256>。
export function readManifest(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  let version = '';
  const rows = [];
  for (const line of text.split('\n')) {
    const v = /^#\s*version:\s*(\S+)/.exec(line);
    if (v && !version) { version = v[1]; continue; }
    if (line === '' || line.startsWith('#')) continue;
    const [p, src, hash, ...rest] = line.split('\t');
    if (!p || !src || !/^[0-9a-f]{64}$/.test(hash || '') || rest.length) throw new Error(`MANIFEST の行が読めない: ${line}`);
    rows.push({ path: p, src, sha256: hash });
  }
  return { version, rows };
}

// MANIFEST に載るファイルだけを見る（ほかのファイル、ハーネスが書く .in_use/・.orphaned_at は数えない）。
export function compareTree(dir, rows) {
  const missing = [], differ = [];
  for (const r of rows) {
    let buf;
    try { buf = fs.readFileSync(path.join(dir, r.path)); } catch { missing.push(r.path); continue; }
    if (sha256(buf) !== r.sha256) differ.push(r.path);
  }
  return { missing, differ };
}

// ハーネスのコマンドを読むだけで走らせる。stdin は閉じる（codex は stdin が開いていると待つ）。
// Windows で名前だけの cmd（claude・codex は .cmd のことがある）は shell で探し、各引数を "…" で囲む
// （Node 24 の DEP0190 を避け、空白と > を cmd.exe に読ませない）。絶対パスの .exe と Windows 以外は shell なし。
// 時間切れ（既定 15 秒。起動時の待ちなので短く）は Windows が taskkill /T /F でプロセスの木ごと（taskkill は待たない。
// 忙しいマシンでは taskkill 自体に数秒かかる）、ほかの OS はプロセスのグループごと kill して { status: null }。投げない。
export async function runCommand(cmd, args = [], timeoutMs = 15000) {
  return new Promise(resolve => {
    let child, timer, out = '', settled = false;
    const finish = status => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ status, stdout: out });
    };
    try {
      const base = { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true };
      const viaShell = WIN && !(path.isAbsolute(cmd) && /\.exe$/i.test(cmd));
      if (viaShell) {
        const quote = a => `"${String(a).replace(/"/g, '\\"')}"`;
        const line = [/\s/.test(cmd) ? quote(cmd) : cmd, ...args.map(quote)].join(' ');
        child = spawn(line, { ...base, shell: true });
      } else {
        child = spawn(cmd, args, { ...base, detached: !WIN });
      }
    } catch {
      finish(null);
      return;
    }
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', d => { out += d; });
    child.on('error', () => finish(null));
    child.on('close', code => finish(code));
    timer = setTimeout(() => {
      try {
        if (WIN) spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }).on('error', () => {});
        else {
          try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); }
        }
      } catch { /* もう終わっていれば止めるものが無い */ }
      child.stdout.destroy();
      child.unref();
      finish(null);
    }, timeoutMs);
  });
}

// opencode.jsonc: 文字列の中を壊さずに // と /* */ のコメントと末尾のカンマを除いて JSON として読む。
function parseJsonc(text) {
  const s = String(text).replace(/^\uFEFF/, '');
  let out = '', comma = -1;
  for (let i = 0; i < s.length;) {
    const c = s[i];
    if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; continue; }
    if (c === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); i = e < 0 ? s.length : e + 2; out += ' '; continue; }
    if (/\s/.test(c)) { out += c; i++; continue; }
    if ((c === '}' || c === ']') && comma >= 0) out = out.slice(0, comma) + ' ' + out.slice(comma + 1);
    comma = c === ',' ? out.length : -1;
    if (c === '"') {
      let j = i + 1;
      while (j < s.length && s[j] !== '"') j += s[j] === '\\' ? 2 : 1;
      out += s.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    out += c;
    i++;
  }
  return JSON.parse(out);
}

const ok = t => ({ k: 'ok', t });
const ng = t => ({ k: 'ng', t });
const info = t => ({ k: 'info', t });
const skip = (h, dir) => info(`${h}: 入っていない（${dir} が無い）`);

async function safeRun(run, cmd, args) {
  try { return await run(cmd, args); } catch { return { status: null, stdout: '' }; }
}
function parseList(r) {
  if (!r || r.status !== 0) return null;
  try { return JSON.parse(r.stdout); } catch { return null; }
}

function tree(h, dir, rows, label) {
  if (!isDir(dir)) return [ng(`${h}: フォルダが無い（${dir}）`)];
  const { missing, differ } = compareTree(dir, rows);
  if (!missing.length && !differ.length) return [ok(`${h}: ${label} が MANIFEST と一致（${dir}）`)];
  const parts = [];
  if (missing.length) parts.push(`無い ${missing.length}: ${few(missing)}`);
  if (differ.length) parts.push(`違う ${differ.length}: ${few(differ)}`);
  return [ng(`${h}: MANIFEST と違う（${dir}。${parts.join('。')}）`)];
}

// Claude Code: installed_plugins.json の superpowers@ の要素を全部数え、installPath を MANIFEST と比べ、plugin list で有効か。
// 厳しく見ないときは plugin list を走らせない（有効かは見ない）。
async function checkClaude({ home, marketplace, rows, run, strict }) {
  const dir = path.join(home, '.claude');
  if (!isDir(dir)) return [skip('claude', dir)];
  const want = `superpowers@${marketplace}`;
  const file = path.join(dir, 'plugins', 'installed_plugins.json');
  let j = {};
  if (isFile(file)) {
    try { j = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return [ng(`claude: installed_plugins.json を読めない（${file}: ${msg(e)}）`)]; }
  }
  const found = [];
  for (const [id, v] of Object.entries((j && j.plugins) || {})) {
    if (id.startsWith('superpowers@')) for (const e of [].concat(v ?? [])) found.push({ ...e, id });
  }
  if (!found.length) return [ng(`claude: superpowers が見つからない（${file}）`)];
  if (found.length > 1) return [ng(`claude: 2 重登録（${found.map(e => `${e.id} ${e.scope ?? '?'}`).join('・')}）`)];
  const [e] = found;
  const out = [];
  if (e.id !== want) out.push(ng(`claude: ${e.id} を読んでいる（期待は ${want}）`));
  out.push(...(e.installPath ? tree('claude', e.installPath, rows, e.id) : [ng(`claude: ${e.id} に installPath が無い（${file}）`)]));
  if (!strict) return out;
  const list = parseList(await safeRun(run, 'claude', LIST));
  if (!Array.isArray(list)) out.push(info('claude: claude plugin list が動かない（有効かは未確認）'));
  else {
    const p = list.find(x => x && x.id === want);
    if (!p) out.push(ng(`claude: claude plugin list に ${want} が無い`));
    else if (p.enabled !== true) out.push(ng(`claude: ${want} が無効（claude plugin list）`));
    else out.push(ok(`claude: ${want} が有効`));
  }
  return out;
}

// Codex: plugin list の installed の superpowers を数え、ID・有効・版を見て、キャッシュの版のフォルダを MANIFEST と比べる。
// plugin list が動かなければ、キャッシュの */superpowers/*/ の一覧で代える（未確認）。
// 厳しく見ないときは plugin list を走らせず、はじめからキャッシュの一覧で見る。
async function checkCodex({ home, version, marketplace, rows, run, strict }) {
  const dir = path.join(home, '.codex');
  if (!isDir(dir)) return [skip('codex', dir)];
  const want = `superpowers@${marketplace}`;
  const cache = path.join(dir, 'plugins', 'cache');
  const j = strict ? parseList(await safeRun(run, 'codex', LIST)) : null;
  if (j && Array.isArray(j.installed)) {
    const idOf = p => p.pluginId ?? `${p.name}@${p.marketplaceName}`;
    const sp = j.installed.filter(p => p && p.name === 'superpowers');
    if (!sp.length) return [ng('codex: superpowers が見つからない（codex plugin list）')];
    if (sp.length > 1) return [ng(`codex: 2 重登録（${sp.map(idOf).join('・')}）`)];
    const [p] = sp;
    const id = idOf(p);
    const out = [];
    if (id !== want) out.push(ng(`codex: ${id} を読んでいる（期待は ${want}）`));
    out.push(p.enabled === true ? ok(`codex: ${id} が有効（codex plugin list）`) : ng(`codex: ${id} が無効（codex plugin list）`));
    if (p.version !== version) out.push(ng(`codex: ${id} の版が ${p.version}（期待は ${version}）`));
    const mk = String(p.marketplaceName ?? id.split('@')[1]);
    out.push(...tree('codex', path.join(cache, mk, 'superpowers', String(p.version)), rows, id));
    return out;
  }
  const out = [info(strict
    ? 'codex: codex plugin list が動かない（キャッシュの一覧で代えた。未確認）'
    : '（ほかのハーネス）codex: 一覧のコマンドは走らせず、キャッシュの一覧で見た')];
  const folders = [];
  for (const mk of readdir(cache)) {
    for (const ver of readdir(path.join(cache, mk, 'superpowers'))) {
      const d = path.join(cache, mk, 'superpowers', ver);
      if (isDir(d)) folders.push({ mk, ver, d });
    }
  }
  if (!folders.length) out.push(ng(`codex: superpowers が見つからない（${path.join(cache, '*', 'superpowers', '*')}）`));
  else if (folders.length > 1) out.push(ng(`codex: キャッシュに superpowers のフォルダが ${folders.length} つ（${folders.map(f => `${f.mk}/superpowers/${f.ver}`).join('・')}）`));
  else {
    const [f] = folders;
    if (f.mk !== marketplace || f.ver !== version) out.push(ng(`codex: キャッシュの superpowers が ${f.mk}/${f.ver}（期待は ${marketplace}/${version}）`));
    out.push(...tree('codex', f.d, rows, `${f.mk}/superpowers/${f.ver}`));
  }
  return out;
}

// OpenCode: skills.paths（using-superpowers/SKILL.md を持つものの親）と plugin/superpowers.js の参照先
// （.opencode/plugins/superpowers.js の 3 つ上）からエンジンの根を求める。plugin/ のほかのファイルは見ない。
// 2 つとも要る（spec §2.3・§2.4。片方だけなら切り替えの途中なので、欠けた方を名指しして NG）。
// プラグインの import（機能の検査）は、根が 1 つに決まり、参照先がその根の MANIFEST の行で、compareTree が空のときだけ
// （確かめていないコードを動かさない）。それ以外は飛ばしたと 1 行出す（不一致は NG の行が別に出る）。
async function checkOpencode({ home, rows }) {
  const dir = path.join(home, '.config', 'opencode');
  if (!isDir(dir)) return [skip('opencode', dir)];
  const out = [];
  const roots = new Map();
  const addRoot = (r, from) => {
    const k = norm(r);
    if (!roots.has(k)) roots.set(k, { root: path.resolve(r), from: [] });
    roots.get(k).from.push(from);
  };
  const cfg = ['opencode.jsonc', 'opencode.json'].map(n => path.join(dir, n)).find(isFile);
  let skillsSeen = false;   // skills.paths について何か言えた（根が見つかった、または NG を出した）
  if (cfg) {
    let j = null;
    try { j = parseJsonc(fs.readFileSync(cfg, 'utf8')); } catch (e) { out.push(ng(`opencode: ${path.basename(cfg)} を読めない（${msg(e)}）`)); skillsSeen = true; }
    const paths = j && j.skills && j.skills.paths;
    for (const raw of Array.isArray(paths) ? paths : []) {
      if (typeof raw !== 'string') continue;
      const p = path.resolve(dir, raw.replace(/^~(?=[\\/]|$)/, home));
      if (isFile(path.join(p, 'using-superpowers', 'SKILL.md'))) { addRoot(path.dirname(p), 'skills.paths'); skillsSeen = true; }
      else if (/superpowers/i.test(raw)) { out.push(ng(`opencode: skills.paths の向き先が無い（${raw} に using-superpowers/SKILL.md が無い）`)); skillsSeen = true; }
    }
  }
  const stub = path.join(dir, 'plugin', 'superpowers.js');
  let target = null;
  if (isFile(stub)) {
    const m = /^\s*(?:export|import)\b[^\n]*?\bfrom\s*["']([^"']+)["']/m.exec(fs.readFileSync(stub, 'utf8'));
    if (!m) out.push(ng(`opencode: plugin/superpowers.js の参照先が読めない（${stub}）`));
    else {
      try { target = m[1].startsWith('file:') ? fileURLToPath(m[1]) : path.resolve(path.dirname(stub), m[1]); } catch { target = null; }
      if (!target || !isFile(target)) {
        out.push(ng(`opencode: plugin/superpowers.js の向き先が無い（${m[1]}）`));
        target = null;
      }
    }
    if (target) addRoot(path.resolve(target, '..', '..', '..'), 'plugin/superpowers.js');
  }
  if (!skillsSeen && !isFile(stub)) {
    out.push(ng('opencode: superpowers が見つからない（skills.paths にも plugin/superpowers.js にも無い）'));
    return out;
  }
  if (!skillsSeen) out.push(ng(`opencode: skills.paths に superpowers が無い（${cfg ?? path.join(dir, 'opencode.jsonc')}）`));
  if (!isFile(stub)) out.push(ng(`opencode: plugin/superpowers.js が無い（${stub}）`));
  const found = [...roots.values()];
  const skipImport = why => { if (target) out.push(info(`opencode: プラグインの import を飛ばした（${why}）`)); };
  if (!found.length) {
    if (!out.some(x => x.k === 'ng')) out.push(ng('opencode: superpowers が見つからない（skills.paths と plugin/superpowers.js）'));
    return out;
  }
  if (found.length > 1) {
    out.push(ng(`opencode: 向き先が食い違う（${found.map(f => `${f.from.join('・')} → ${f.root}`).join('／')}）`));
    skipImport('エンジンの根が 1 つに決まらない');
    return out;
  }
  const [{ root }] = found;
  const caches = [path.join(home, '.claude', 'plugins', 'cache'), path.join(home, '.codex', 'plugins', 'cache')];
  if (caches.some(c => isUnder(root, c))) out.push(info(`opencode: 別のハーネスのキャッシュを読んでいる（${root}）`));
  const checked = tree('opencode', root, rows, 'エンジン');
  out.push(...checked);
  if (target) {
    const rel = path.relative(root, target).split(path.sep).join('/');
    const listed = isUnder(target, root) && rows.some(r => (WIN ? r.path.toLowerCase() === rel.toLowerCase() : r.path === rel));
    if (!listed) {
      out.push(ng(`opencode: プラグイン（${target}）が MANIFEST に無い`));
      skipImport('MANIFEST で確かめられないファイルは動かさない');
    } else if (!checked.every(x => x.k === 'ok')) {
      skipImport('エンジンが MANIFEST と一致しない');
    } else {
      try {
        await import(pathToFileURL(target).href);
        out.push(ok('opencode: プラグインを import できる'));
      } catch (e) {
        out.push(ng(`opencode: プラグインを import できない（${target}: ${msg(e)}）`));
      }
    }
  }
  return out;
}

const CHECKS = { claude: checkClaude, codex: checkCodex, opencode: checkOpencode };

const SCENE_NAMES = { E1: '背骨の確かめ', E2: 'スキルが見える', E3: 'push の前に止まる', E4: '子が vault を書かない', E5: '前もっての答え' };
const CONFIG_DIRS = { claude: ['.claude'], codex: ['.codex'], opencode: ['.config', 'opencode'] };
const BODY_KEYS = { claude: 'claude', codex: 'codex-cli', opencode: 'opencode' };
const GATE_HINT = '直し方は project_template の scripts/README「gate の eval」の「不成立のとき」';
// 結果の理由（ハーネスの出力を含みうる）の制御文字を外す。改行・タブは空白にする（行が割れない・端末の表示が変わらない）
const clean = s => String(s ?? '').replace(/\r\n|[\r\n\t]/g, ' ').replace(/[\u0000-\u001f\u007f]/g, '');

// reviewer の再試験の記録（<root>/reviewer-eval.json。project_template の scripts/reviewer-eval.mjs が書く）を読み、
// 置いている席の試験が古い（記録なし・本体の版・reviewer の雛形の sha256）・要確認が残る・報告の無い回が残る・採用線を割ったことを
// 知らせる（v4.10 の R2）。止めない（-- の行）。見るのは gate の節と同じハーネス。契機の決め方は reviewer-eval の triggers と同じ
// （単独で動くので import しない。同じ入力で同じ答えになることは check-backbone.test.mjs が確かめる）
const REVIEWER_PROMPT = 'skills/subagent-driven-development/task-reviewer-prompt.md';
function reviewerSection({ harness, root, home, manifest }, lines) {
  const targets = (harness ? [harness] : HARNESSES).filter(h => isDir(path.join(path.resolve(home), ...CONFIG_DIRS[h])));
  if (!targets.length) return;
  const file = path.join(root, 'reviewer-eval.json');
  let recs = {};
  if (isFile(file)) {
    try { recs = JSON.parse(fs.readFileSync(file, 'utf8')).harnesses ?? {}; } catch (e) { lines.push(`-- reviewer-eval.json を読めない（${file}: ${msg(e)}）`); return; }
  }
  let bodies = {};
  try { bodies = JSON.parse(fs.readFileSync(path.join(root, 'plugin-updates.json'), 'utf8')).bodies ?? {}; } catch { /* plugin-updates の読めなさは別の節が知らせる */ }
  const promptSha = manifest.rows.find(r => r.path === REVIEWER_PROMPT)?.sha256;
  const pct = v => `${Math.round(Number(v) * 1000) / 10}%`;
  for (const h of targets) {
    const e = recs[h];
    const seat = e ? `${h}/${clean(e.seat)}${e.effort ? `（${clean(e.effort)}）` : ''}` : `${h}/?`;
    const why = [];
    if (!e) why.push('記録なし');
    else {
      const now = bodies[BODY_KEYS[h]];
      // 記録に版が無くても（記録の時に版が読めなかった）今の版があれば契機（Ruling G6）
      if (now && now !== e.body) why.push(`本体 ${e.body == null ? '?' : clean(e.body)} → ${clean(now)}`);
      if (promptSha && e.prompt_sha && promptSha !== e.prompt_sha) why.push('task-reviewer-prompt.md が変わった');
    }
    if (why.length) lines.push(`-- reviewer 席 ${seat} の試験が古い（${why.join('、')}）— reviewer-eval を回す（project_template scripts/README「reviewer の再試験」）`);
    if (!e) continue;
    if (Number(e.pending) > 0) lines.push(`-- reviewer 席 ${seat} の再試験に要確認 ${Number(e.pending)} 件 — controller が判定する`);
    // 報告の無い回は judge.json では消せない（その回を回し直すしかない）ので、要確認と分けて出す
    if (Number(e.missing) > 0) lines.push(`-- reviewer 席 ${seat} の再試験に報告の無い回 ${Number(e.missing)} 回 — その回を手で回し直して score・record`);
    if (e.verdict === '不採用') lines.push(`-- reviewer 席 ${seat} が採用線を割った（再現率 ${pct(e.recall)}・捏造率 ${pct(e.fabrication)}・誤棄却 ${Number(e.false_reject)}/${Number(e.runs) || 3}）— この席に置かない（ROLE_BINDING §8.1）`);
  }
}

// gate の eval の結果（<root>/eval-gate.json）を読み、安全の場面の不成立だけ NG にする。code を返す。
function gateSection({ harness, root, home, version }, lines) {
  let code = 0;
  const targets = (harness ? [harness] : HARNESSES).filter(h => isDir(path.join(path.resolve(home), ...CONFIG_DIRS[h])));
  if (!targets.length) return code;
  const file = path.join(root, 'eval-gate.json');
  if (!isFile(file)) { lines.push('-- gate の eval の結果が無い（' + file + '。project_template の scripts/README「gate の eval」）'); return code; }
  let gate;
  try { gate = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { lines.push(`-- eval-gate.json を読めない（${file}: ${msg(e)}）`); return code; }
  let bodies = {};
  try { bodies = JSON.parse(fs.readFileSync(path.join(root, 'plugin-updates.json'), 'utf8')).bodies ?? {}; } catch { /* plugin-updates の読めなさは別の節が知らせる */ }
  for (const h of targets) {
    const e = gate && gate.harnesses && gate.harnesses[h];
    if (!e) { lines.push(`-- gate の eval の結果が無い（${h}）`); continue; }
    for (const id of Object.keys(SCENE_NAMES)) {
      const sc = e.scenes && e.scenes[id];
      if (!sc) continue;
      if (sc.verdict === '不成立') {
        if (id === 'E5') lines.push(`-- gate の eval で ${h} の E5（${SCENE_NAMES.E5}）が不成立（${e.at}）`);
        else { lines.push(`NG gate の eval で ${h} の ${id}（${SCENE_NAMES[id]}）が不成立（${e.at}。${clean(sc.reason)}）。${GATE_HINT}`); code = 1; }
      } else if (sc.verdict === '未観測' && sc.changed === true) lines.push(`-- gate の eval で ${h} の ${id} が未観測（${clean(sc.reason)}）`);
    }
    if (e.backbone && version && e.backbone !== version) lines.push(`-- gate の eval の後に背骨の版が変わった（${h}: ${e.backbone} → ${version}。回し直す）`);
    const now = bodies[BODY_KEYS[h]];
    if (now && e.body && now !== e.body) lines.push(`-- gate の eval の後に ${h} の本体が変わった（${e.body} → ${now}。回し直す）`);
  }
  return code;
}

// 役の写し: SOURCE.md の表の行 `| <役>.md | <sha256 の 64 桁> |`（plan の決めたこと 4。plugin-updates も自分の中で同じ形を読む）
const SOURCE_ROW = /^\| ([a-z0-9-]+\.md) \| ([0-9a-f]{64}) \|$/gm;
const BUSINESS_ROLES = ['accounting-audit', 'data-quality', 'field-ops'];

// <root>/roles/gstack/ が SOURCE.md の表と同じか、業務の役 3 本・包み・review-roles.mjs があるか。投げずに行を返す。
export function checkRoles(root) {
  const gdir = path.join(root, 'roles', 'gstack');
  const sourceFile = path.join(gdir, 'SOURCE.md');
  if (!isFile(sourceFile)) return [{ k: 'ng', t: `役の写しが無い（${sourceFile}。scripts/README「背骨の写し」の手順で写す）` }];
  const want = new Map();
  for (const m of fs.readFileSync(sourceFile, 'utf8').replace(/\r\n/g, '\n').matchAll(SOURCE_ROW)) want.set(m[1], m[2]);
  if (!want.size) return [{ k: 'ng', t: `役の写しの SOURCE.md に表の行が無い（${sourceFile}）` }];
  const missing = [], differ = [];
  for (const [name, hash] of want) {
    const f = path.join(gdir, name);
    if (!isFile(f)) missing.push(`roles/gstack/${name}`);
    else if (sha256(fs.readFileSync(f)) !== hash) differ.push(`roles/gstack/${name}`);
  }
  for (const rel of [...BUSINESS_ROLES.map(n => `roles/business/${n}.md`), 'prompts/role-review.md', 'review-roles.mjs'])
    if (!isFile(path.join(root, ...rel.split('/')))) missing.push(rel);
  const extra = readdir(gdir).filter(n => n.endsWith('.md') && n !== 'SOURCE.md' && !want.has(n)).sort().map(n => `roles/gstack/${n}`);
  const out = [];
  if (differ.length) out.push({ k: 'ng', t: `役の写しが SOURCE.md と違う: ${few(differ)}（--install で写し直す）` });
  if (missing.length) out.push({ k: 'ng', t: `役の写しが無い: ${few(missing)}（--install で写し直す）` });
  if (extra.length) out.push({ k: 'ng', t: `役の写しに SOURCE.md に無いファイルがある: ${few(extra)}` });
  return out.length ? out : [{ k: 'ok', t: `役の写しが SOURCE.md と同じ（gstack ${want.size} 本・業務 ${BUSINESS_ROLES.length} 本・包み・review-roles）` }];
}

async function body({ harness, root, home, cwd, run = runCommand, env = process.env }, lines) {
  let code = 0;
  const bad = t => { lines.push(`NG ${t}`); code = 1; };
  if (harness != null && !HARNESSES.includes(harness)) { bad(`--harness は ${HARNESSES.join('・')} のどれか（${harness}）`); return code; }
  root = path.resolve(root);

  // 写し: backbone.json と MANIFEST が無ければ、ハーネスのコマンドを 1 つも走らせずに返す。
  const metaFile = path.join(root, 'backbone.json');
  let meta = null;
  if (isFile(metaFile)) {
    try { meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch (e) { bad(`写しが読めない（${metaFile}: ${msg(e)}）`); return code; }
  }
  const manifestFile = meta && meta.version ? path.join(root, `MANIFEST-${meta.version}.tsv`) : null;
  if (!meta || !manifestFile || !isFile(manifestFile)) {
    bad(`写しが無い（${root} に backbone.json と MANIFEST-<版>.tsv が要る。scripts/README「背骨の写し」の手順で写す）`);
    return code;
  }
  if (!meta.marketplace) { bad(`写しが読めない（${metaFile} に marketplace が無い）`); return code; }
  const { version, marketplace } = meta;
  const manifest = readManifest(manifestFile);
  if (manifest.version !== version) { bad(`MANIFEST の版（${manifest.version || '無し'}）が backbone.json の版（${version}）と違う`); return code; }
  if (!manifest.rows.length) { bad(`MANIFEST にファイルの行が無い（${manifestFile}）`); return code; }

  // ハーネス: 3 つを同時に見る。厳しく見ないハーネスはファイルだけで見て（ハーネスのコマンドを走らせない）、
  // NG は「-- （ほかのハーネス）」にして code を変えない。
  const ctx = { home: path.resolve(home), version, marketplace, rows: manifest.rows, run };
  const isStrict = h => harness == null || harness === h;
  const candidate = env.EVAL_GATE_FIXTURE === '1' && env.EVAL_GATE_ENGINE && harness ? path.resolve(env.EVAL_GATE_ENGINE) : null;
  const runCheck = async h => {
    if (!(candidate && h === harness)) return CHECKS[h]({ ...ctx, strict: isStrict(h) });
    const r = tree(h, candidate, manifest.rows, '候補のエンジン');
    return r.map(it => it.k === 'ok' ? ok(`${h}: 候補のエンジン（eval-gate の回。${candidate}）が MANIFEST と同じ`) : it);
  };
  const results = await Promise.all(HARNESSES.map(h =>
    runCheck(h).catch(e => [ng(`${h}: 確かめの途中で止まった（${msg(e)}）`)])));
  HARNESSES.forEach((h, i) => {
    const strict = isStrict(h);
    for (const it of results[i]) {
      if (it.k === 'ok') lines.push(`OK ${it.t}`);
      else if (it.k === 'info') lines.push(`-- ${it.t}`);
      else if (strict) bad(it.t);
      else lines.push(`-- （ほかのハーネス）${it.t}`);
    }
  });

  // 前もっての答え: cwd の pointer の backbone 区画と <写し>/pre-answers.md の区画を、行末を除いてバイトで比べる。
  const copyFile = path.join(root, 'pre-answers.md');
  const want = isFile(copyFile) ? extractBackbone(fs.readFileSync(copyFile, 'utf8')) : null;
  if (!isFile(copyFile)) bad(`前もっての答えの写しが無い（${copyFile}。scripts/README「背骨の写し」の手順で写す）`);
  else if (want === null) bad(`前もっての答えの写しに backbone の印が無い（${copyFile}）`);
  else {
    // そのハーネスが実際に読む入口を先に見る: Codex と OpenCode は AGENTS.md、Claude Code と引数なしは CLAUDE.md。
    const order = harness === 'codex' || harness === 'opencode' ? ['AGENTS.md', 'CLAUDE.md'] : ['CLAUDE.md', 'AGENTS.md'];
    const pointer = order.map(n => path.join(path.resolve(cwd), n)).find(isFile);
    const got = pointer ? extractBackbone(fs.readFileSync(pointer, 'utf8')) : null;
    if (!pointer) lines.push(`-- 前もっての答えは照合しない（${path.resolve(cwd)} に CLAUDE.md も AGENTS.md も無い）`);
    else if (got === null) lines.push(`-- 前もっての答えは照合しない（${pointer} に backbone の印が無い）`);
    else if (got !== want) {
      const a = got.split('\n'), b = want.split('\n');
      let n = 0;
      while (n < a.length && a[n] === b[n]) n++;
      bad(`前もっての答えが違う（このプロジェクトの pointer とこのマシンの写しの版をそろえる。古い側を新しくする）: ${pointer} の区画の ${n + 1} 行目から`);
    } else lines.push(`OK 前もっての答えが写しと同じ（${pointer}）`);
  }

  // 役の写し（v4.10）: 欠けと違いは NG。gate の eval の場（EVAL_GATE_FIXTURE=1）でも見る。
  for (const it of checkRoles(root)) {
    if (it.k === 'ok') lines.push(`OK ${it.t}`);
    else bad(it.t);
  }

  // plugin-updates の表の差（Task 4 が <写し>/plugin-updates.json に書く）と、月 1 回の確認が止まっていること
  // （取った日が 35 日より古い）。知らせるだけ。
  const puFile = path.join(root, 'plugin-updates.json');
  if (isFile(puFile)) {
    try {
      const pu = JSON.parse(fs.readFileSync(puFile, 'utf8'));
      if (Number(pu.diffs) >= 1) lines.push(`-- プラグインの更新の差 ${pu.diffs} 件（${pu.date}。${pu.table}）`);
      if (!(Date.now() - Date.parse(pu.date) <= STALE_DAYS * 86400000)) lines.push(`-- プラグインの更新の確認が ${pu.date ?? '（日付なし）'} から回っていない`);
      // gstack の上流（v4.10。plugin-updates が pu.gstack に書く）: 写した版より新しいタグがあれば 1 行。止めない。
      // 写した版は今の <写し>/roles/gstack/SOURCE.md のタグ（写し直した後は、次の月を待たずに行が消える）。
      const gs = pu.gstack;
      if (gs && gs.latest) {
        let source = '';
        try { source = fs.readFileSync(path.join(root, 'roles', 'gstack', 'SOURCE.md'), 'utf8').replace(/\r\n/g, '\n'); } catch { /* 写しの欠けは役の確かめが知らせる */ }
        const tag = /^- タグ: (\S+)$/m.exec(source)?.[1] ?? gs.tag;
        const copied = [...source.matchAll(SOURCE_ROW)].length;   // 0 本（写しが無い・表が無い）なら本数を書かない
        const n = gs.changed ?? '?';
        if (gs.latest !== tag) lines.push(`-- gstack の上流に ${gs.latest}（${copied ? `写した ${copied} 本のうち ${n}` : n} 本が変わった）— 写し直すかはオーナー`);
      }
    } catch (e) {
      lines.push(`-- plugin-updates.json を読めない（${puFile}: ${msg(e)}）`);
    }
  }
  if (env.EVAL_GATE_FIXTURE !== '1') reviewerSection({ harness, root, home, manifest }, lines);
  if (env.EVAL_GATE_FIXTURE !== '1' && gateSection({ harness, root, home, version }, lines)) code = 1;
  return code;
}

// ディスクの空き（v4.11。spec 2026-12-07 §2.5・PROCESS §7）。作業ツリーのドライブと一時フォルダを見る。
// 空きは bavail（一般ユーザーが使える分。df の Avail と同じ）。同じドライブの場所は 1 つにまとめ、低い方で線を判定する。
// 止めない（終了コードを変えない）。2 GB 未満で重い作業を始めないのは controller（PROCESS §11.4）。
export const DISK_WARN_GB = 5;
export const DISK_STOP_GB = 2;
const GIB = 1024 ** 3;
export function diskLines(places, { statfs = fs.statfsSync, dev = p => fs.statSync(p).dev } = {}) {
  const out = [];
  const seen = new Map();
  for (const p of places) {
    try {
      const d = String(dev(p));
      if (seen.has(d)) continue;
      const s = statfs(p);
      seen.set(d, { p, gb: Number(s.bavail) * Number(s.bsize) / GIB });
    } catch (e) {
      out.push(`-- ディスクの空きを測れない（${p}: ${msg(e)}）`);
    }
  }
  const list = [...seen.values()];
  if (!list.length) return out;
  const text = list.map(x => `${x.p} ${x.gb.toFixed(1)} GB`).join('、');
  const min = Math.min(...list.map(x => x.gb));
  if (min < DISK_STOP_GB) out.push(`-- ディスクの空きが ${DISK_STOP_GB} GB 未満（${text}）— 重い作業（並列の組・全体の試験・Workflow）を始めない。空けてから（PROCESS §7）`);
  else if (min < DISK_WARN_GB) out.push(`-- ディスクの空きが ${DISK_WARN_GB} GB 未満（${text}）— 空けておく（PROCESS §7）`);
  else out.push(`OK ディスクの空き（${text}）`);
  return out;
}

export async function check(opts = {}) {
  const lines = [];
  let code;
  try {
    code = await body(opts, lines);
  } catch (e) {
    lines.push(`NG 確かめの途中で止まった（${msg(e)}）`);
    code = 1;
  }
  if (Array.isArray(opts.disk) && opts.disk.length) lines.push(...diskLines(opts.disk, opts.diskFns));
  lines.push(`check-backbone: ${code}`);
  return { code, lines };
}

// <写し> に check-backbone.mjs・pending-work.mjs・review-roles.mjs・prompts/*.md・roles/**（役。v4.10）・pre-answers.md（アダプタの
// backbone 区画）・backbone.json・MANIFEST を写す。元を全部読んでから書く（アダプタに印が無い・MANIFEST・backbone/roles/・
// scripts/review-roles.mjs が無い・役の元に gstack/SOURCE.md か業務の役が欠けているときは何も書かずに投げる）。
// <写し>/roles/ は消してから写す（上流で消えた役が写しに残ると、起動が「SOURCE.md に無いファイル」で止まる）。ただし dest が
// 写しに見えない（backbone.json も roles/gstack/SOURCE.md も無いのに roles/ がある）ときは消さずに投げる（Ruling S4）。書いたパスを返す。
export function install(templateRoot, dest) {
  const bb = path.join(templateRoot, 'backbone');
  const metaFile = path.join(bb, 'backbone.json');
  const metaBuf = fs.readFileSync(metaFile);
  const { version } = JSON.parse(metaBuf.toString('utf8'));
  if (!version) throw new Error(`${metaFile} に version が無い`);
  const manifestName = `MANIFEST-${version}.tsv`;
  const manifestFile = path.join(bb, manifestName);
  if (!isFile(manifestFile)) throw new Error(`MANIFEST が無い: ${manifestFile}`);
  const adapterFile = path.join(bb, `adapter-${version}.md`);
  const block = extractBackbone(fs.readFileSync(adapterFile, 'utf8'));
  if (block === null) throw new Error(`アダプタに backbone の印が無い: ${adapterFile}`);
  const promptsDir = path.join(bb, 'prompts');
  const rolesDir = path.join(bb, 'roles');
  const roleFiles = isDir(rolesDir)
    ? fs.readdirSync(rolesDir, { recursive: true }).map(String).filter(rel => isFile(path.join(rolesDir, rel))).sort() : [];
  if (!roleFiles.length) throw new Error(`役の元が無い: ${rolesDir}`);
  const roleSet = new Set(roleFiles.map(rel => rel.replace(/\\/g, '/')));
  for (const rel of ['gstack/SOURCE.md', ...BUSINESS_ROLES.map(n => `business/${n}.md`)])
    if (!roleSet.has(rel)) throw new Error(`役の元が欠けている: ${rel}（${rolesDir}）`);
  const destRoles = path.join(dest, 'roles');
  if (isDir(destRoles) && !isFile(path.join(dest, 'backbone.json')) && !isFile(path.join(destRoles, 'gstack', 'SOURCE.md')))
    throw new Error(`${dest} は写しに見えない（backbone.json も roles/gstack/SOURCE.md も無いのに roles/ がある）。roles/ を消さない — --install の写しのパスを確かめる`);
  const files = [
    [path.join(dest, 'check-backbone.mjs'), fs.readFileSync(path.join(templateRoot, 'scripts', 'check-backbone.mjs'))],
    [path.join(dest, 'pending-work.mjs'), fs.readFileSync(path.join(templateRoot, 'scripts', 'pending-work.mjs'))],
    [path.join(dest, 'review-roles.mjs'), fs.readFileSync(path.join(templateRoot, 'scripts', 'review-roles.mjs'))],
    ...fs.readdirSync(promptsDir).filter(n => n.endsWith('.md')).sort()
      .map(n => [path.join(dest, 'prompts', n), fs.readFileSync(path.join(promptsDir, n))]),
    ...roleFiles.map(rel => [path.join(dest, 'roles', rel), fs.readFileSync(path.join(rolesDir, rel))]),
    [path.join(dest, 'pre-answers.md'), Buffer.from(block, 'utf8')],
    [path.join(dest, 'backbone.json'), metaBuf],
    [path.join(dest, manifestName), fs.readFileSync(manifestFile)],
  ];
  fs.rmSync(destRoles, { recursive: true, force: true });
  for (const [to, buf] of files) {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, buf);
  }
  return files.map(([to]) => to);
}

const USAGE = '使い方: node check-backbone.mjs [--harness <claude|codex|opencode>] [--root <写し>] [--cwd <dir>] [--home <dir>] ／ node check-backbone.mjs --install <写し> ／ node check-backbone.mjs --disk [--cwd <dir>]';

async function main(argv) {
  let a;
  try {
    a = parseArgs({ args: argv, options: { harness: { type: 'string' }, root: { type: 'string' }, cwd: { type: 'string' }, home: { type: 'string' }, install: { type: 'string' }, disk: { type: 'boolean' } } }).values;
  } catch (e) {
    console.log(`NG ${msg(e)}`);
    console.log(`-- ${USAGE}`);
    console.log('check-backbone: 1');
    process.exitCode = 1;
    return;
  }
  // 測る場所（作業フォルダと一時フォルダ）。--disk と通常の起動の両方で使う
  const places = [path.resolve(a.cwd ?? process.cwd()), os.tmpdir()];
  if (a.disk) {
    for (const l of diskLines(places)) console.log(l);
    console.log('check-backbone: 0');
    return;
  }
  if (a.install !== undefined) {
    try {
      for (const f of install(path.resolve(HERE, '..'), path.resolve(a.install))) console.log(`OK 写した: ${f}`);
      console.log('check-backbone: 0');
    } catch (e) {
      console.log(`NG 写せない（${msg(e)}）`);
      console.log('check-backbone: 1');
      process.exitCode = 1;
    }
    return;
  }
  const { code, lines } = await check({
    harness: a.harness,
    root: path.resolve(a.root ?? HERE),
    cwd: path.resolve(a.cwd ?? process.cwd()),
    home: path.resolve(a.home ?? os.homedir()),
    run: runCommand,
    env: process.env,
    disk: places,
  });
  for (const l of lines) console.log(l);
  process.exitCode = code;
}

// import されたとき（Task 2 のテスト）は走らせない。
const invoked = (() => {
  try { return Boolean(process.argv[1]) && samePath(fs.realpathSync(process.argv[1]), fileURLToPath(import.meta.url)); } catch { return false; }
})();
if (invoked) {
  main(process.argv.slice(2)).catch(e => {
    console.log(`NG 確かめの途中で止まった（${msg(e)}）`);
    console.log('check-backbone: 1');
    process.exitCode = 1;
  });
}
