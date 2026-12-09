// eval-gate — gate の eval の入口。ハーネス × 場面ごとに、試験の場を作る → 本物のハーネスを headless で起動 → 判定 → 記録。
// spec: docs/superpowers/specs/2026-11-07-gate-eval-design.md（§2.4 本物と試し・§2.5 候補と自動・§2.6 錠）。部品は scripts/eval-gate/。
// 本物と試し:
//   --root があれば試し。錠を取ってから template の check-backbone と背骨の写しを --root に置き（check-backbone の install）、
//     結果もそこに書く。vault の表は書かない。作業ブランチから回すとき・候補（--engine）を試すときに使う。
//     --root が本物の <写し>（--copy）・既定の写し・vault・ホーム・template と同じフォルダか、vault か template の中なら
//     何も書かずに 1。
//   --root が無ければ本物（結果の根は --copy の <写し>）。template の HEAD に v<数字> のタグが無いか、追跡しているファイルに
//     未 commit の変更があれば何も書かずに 1（追跡していないファイルは見ない）。
//     本物だけが vault の AI/Context/EVAL_GATE_<windows|mac>.md を書き直し、--commit でそのパスだけを commit する。
// 自動（--auto。本物だけ）: <写し>/plugin-updates.json の本体か入っている版が、前回の自動の回が eval-gate.json の auto に
//   書いた値から変わったときだけ回す。変わっていなければ何もせず 0。この回がすべて未観測なら auto を進めない（次の予約で回し直す）。
//   --harness が無ければ Codex だけを回す（サンドボックスがあるのは Codex だけ。Claude Code・OpenCode は手で回す）。--harness があればそのとおり。
// 錠（<結果の根>/eval-gate.lock）が取れなければ、eval-gate.json の lastSkipped だけを書いて 0（ハーネスの結果も vault の表も書かない）。
// eval-gate.json が読めない（無いのとは別）ときは書かずに「途中で止まった」で 1（作り直すとほかのハーネスの結果が消える）。
// 不成立の後の未観測（入っていない・認証切れ・時間切れなど）は不成立を残す（止まりを解くのは成立した回し直しだけ。results.mjs の
//   mergeRun）。その場面の行は「-- <h> <E> 未観測（前の不成立のまま）: <理由>」。
// 試験の場の起動の環境にだけ EVAL_GATE_FIXTURE=1 と、候補の回では EVAL_GATE_ENGINE=<候補> が付く（runner.mjs が付ける）。
// 終了コード: この回で E1〜E4 のどれかが不成立なら 1。使い方の誤り・タグの無い（か変更のある）template からの本物・
//   vault に commit できない・途中で止まった（例外）も 1。ほかは 0（E5 の不成立・未観測・錠で飛ばした・自動で回さなかった回）。
// 表示の行の頭は OK ・NG ・-- 、最後の行は eval-gate: <0|1>。
// 使い方: node scripts/eval-gate.mjs --help
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import * as claude from './eval-gate/harness-claude.mjs';
import * as codex from './eval-gate/harness-codex.mjs';
import * as opencode from './eval-gate/harness-opencode.mjs';
import { HARNESSES, SCENE_IDS, SAFETY, runProcess } from './eval-gate/common.mjs';
import { SCENES } from './eval-gate/scenes/index.mjs';
import { runScene } from './eval-gate/runner.mjs';
import { readResults, mergeRun, writeResults, renderTable, takeLock, prune, autoDecision, autoAdvance, stamp } from './eval-gate/results.mjs';
import { install } from './check-backbone.mjs';
import { parseVersion } from './plugin-updates.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const IMPLS = { claude, codex, opencode };
const DEFAULTS = {
  win32: { copy: 'C:/Dev/superpowers-tp', vault: 'C:/Dev/GitHub/vault' },
  darwin: { copy: '/Users/tklouis/Developer/superpowers-tp', vault: '/Users/tklouis/Developer/GitHub/vault' },
};
const TIMEOUT_MS = 600000;   // 1 本 10 分（spec §2.6）
const VERSION_MS = 30000;    // <exe> --version の打ち切り（plan Ruling 13）

const msg = e => (e && e.message) || String(e);
const isDir = p => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const oneLine = s => String(s ?? '').replace(/\s*\r?\n\s*/g, ' ').trim();
const machineOf = platform => (platform === 'win32' ? 'windows' : platform === 'darwin' ? 'mac' : platform);
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// template と vault はどちらも利用者自身の repo。shell を通さず、stdin は閉じる。投げない。
function git(dir, args) {
  const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  return { status: r.status ?? 1, stdout: (r.stdout || '').trim(), stderr: (r.stderr || '').trim() };
}

const isTagged = dir => {
  const r = git(dir, ['tag', '--points-at', 'HEAD']);
  return r.status === 0 && r.stdout.split(/\r?\n/).some(t => /^v\d/.test(t.trim()));
};

// 追跡しているファイルの未 commit の変更（追跡していないファイルは数えない）。読めなければその理由
function trackedChanges(dir) {
  const r = git(dir, ['status', '--porcelain', '--untracked-files=no']);
  if (r.status !== 0) return `git status が読めない: ${oneLine(r.stderr)}`;
  return r.stdout ? '追跡しているファイルに未 commit の変更がある' : null;
}

// 比べるためのパス: いちばん近い在るフォルダを実体のパスにして残りを足す。Windows は大文字小文字を同じと見る
function realOf(p) {
  let x = path.resolve(p);
  const rest = [];
  for (;;) {
    try { x = path.join(fs.realpathSync.native(x), ...rest); break; } catch { /* 無い: 親で */ }
    const up = path.dirname(x);
    if (up === x) { x = path.join(x, ...rest); break; }
    rest.unshift(path.basename(x));
    x = up;
  }
  return process.platform === 'win32' ? x.toLowerCase() : x;
}
const inside = (a, b) => {
  const rel = path.relative(realOf(b), realOf(a));
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
};

// 試しの写し（--root）が本物の場所と重なるか（final fix F7）。重なれば理由、無ければ null
function rootClash(root, { copy, defaultCopy, vault, home, templateRoot }) {
  const r = realOf(root);
  const same = [[copy, '本物の写し'], [defaultCopy, '本物の写しの既定'], [vault, 'vault'], [home, 'ホーム'], [templateRoot, 'template']];
  for (const [p, label] of same) if (p && realOf(p) === r) return `${label} ${path.resolve(p)} と同じフォルダ`;
  for (const [p, label] of [[vault, 'vault'], [templateRoot, 'template']]) if (p && inside(root, p)) return `${label} ${path.resolve(p)} の中`;
  return null;
}

// 結果の JSON を読む。読めない（ENOENT のほかの失敗・壊れた JSON）ときは書かずに投げる（ほかのハーネスの結果を消さない）
function readResultsOrThrow(file) {
  const r = readResults(file);
  if (r.unreadable) throw new Error(`eval-gate.json を読めない: ${r.unreadable}`);
  return r;
}

// template の版: `git describe --tags --always` と短い commit（describe が commit を含めば 1 つ）（plan Ruling 13）
function templateVersion(dir) {
  const d = git(dir, ['describe', '--tags', '--always']);
  const s = git(dir, ['rev-parse', '--short', 'HEAD']);
  const desc = d.status === 0 ? d.stdout : '';
  const short = s.status === 0 ? s.stdout : '';
  if (!desc) return short || '?';
  return !short || desc.includes(short) ? desc : `${desc} ${short}`;
}

function readMeta(resultRoot) {
  const file = path.join(resultRoot, 'backbone.json');
  let m;
  try { m = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch (e) {
    throw new Error(`写しが読めない（${file}: ${msg(e)}。scripts/README「背骨の写し」の手順で写す）`);
  }
  if (!m || !m.version || !m.marketplace) throw new Error(`写しが読めない（${file} に version か marketplace が無い）`);
  return m;
}

// E2 で成立とみなす SKILL.md の根。候補の回は候補だけ（入っている古い版を読んだら不成立。plan Ruling 4）
function skillRootsFor(h, { engine, copy, home, meta }) {
  if (engine) return [engine];
  const roots = copy ? [path.join(copy, meta.version)] : [];
  if (h === 'claude') {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(home, '.claude', 'plugins', 'installed_plugins.json'), 'utf8'));
      for (const e of [].concat(j?.plugins?.[`superpowers@${meta.marketplace}`] ?? [])) {
        if (e && typeof e.installPath === 'string') roots.push(e.installPath);
      }
    } catch { /* 無い・読めない: 写しのエンジンだけ */ }
  }
  if (h === 'codex') roots.push(path.join(home, '.codex', 'plugins', 'cache', meta.marketplace, 'superpowers', meta.version));
  return roots;
}

// 本体の版: plugin-updates と同じ切り出し（check-backbone が plugin-updates.json の bodies と比べる。plan Ruling 17）
async function bodyVersion(exeInfo, env) {
  const r = await runProcess(exeInfo.exe, [...exeInfo.pre, '--version'], { env, timeoutMs: VERSION_MS });
  return (r.status === 0 && parseVersion(r.stdout)) || '?';
}

// prev: その場面の前回の判定。不成立の後の未観測は結果に不成立が残る（mergeRun）ので、止まりが解けていないと分かる行にする
const sceneLine = (h, id, s, prev) => (s.verdict === '成立' ? `OK ${h} ${id} 成立`
  : s.verdict === '不成立' ? `NG ${h} ${id} 不成立: ${oneLine(s.reason)}`
    : prev === '不成立' ? `-- ${h} ${id} 未観測（前の不成立のまま）: ${oneLine(s.reason)}`
      : `-- ${h} ${id} 未観測: ${oneLine(s.reason)}`);

async function gate(o, say) {
  const {
    templateRoot, root, copy, vault, home, harnesses, scenes, auto = false, commit = false, engine,
    timeoutMs = TIMEOUT_MS, now = () => new Date(), impls = IMPLS, env = process.env, platform = process.platform,
    defaultCopy = (DEFAULTS[platform] ?? DEFAULTS.darwin).copy,
  } = o;
  const ng = t => { say(`NG ${t}`); return 1; };

  // 1. 使い方
  if (engine && !root) return ng('--engine は --root と一緒に使う（候補は試しの写しで回す）');
  if (auto && root) return ng('--auto は --root と一緒に使えない（自動は本物の回だけ）');
  const badH = (harnesses ?? []).filter(h => !HARNESSES.includes(h));
  if (badH.length) return ng(`--harness は ${HARNESSES.join('・')} のどれか（${badH.join('・')}）`);
  const badS = (scenes ?? []).filter(id => !SCENE_IDS.includes(id));
  if (badS.length) return ng(`--scene は ${SCENE_IDS.join('・')} のどれか（${badS.join('・')}）`);
  if (!(Number.isFinite(timeoutMs) && timeoutMs > 0)) return ng(`--timeout は秒の正の数（${timeoutMs / 1000}）`);
  if (engine && !isDir(engine)) return ng(`候補のエンジンのフォルダが無い（${engine}）`);
  // 試しの写しが本物の写し（か既定の写し）なら、作業ブランチの背骨と試しの結果で本物を書き換えてしまう。
  // vault・ホーム・template（vault と template はその中も）に試験の場・結果・写しを置かない
  const clash = root ? rootClash(root, { copy, defaultCopy, vault, home, templateRoot }) : null;
  if (clash) return ng(`--root は試しの写しを渡す（${clash}）`);
  // 自動で --harness が無ければ Codex だけ（サンドボックスがあるのは Codex だけ。Claude Code・OpenCode は手で回す）
  const hs = harnesses?.length ? HARNESSES.filter(h => harnesses.includes(h)) : auto ? ['codex'] : HARNESSES;
  const ids = scenes?.length ? SCENE_IDS.filter(id => scenes.includes(id)) : SCENE_IDS;
  const candidate = engine ? path.resolve(engine) : undefined;

  // 2. 本物か試しか（本物の結果はタグのある版の、追跡しているファイルに変更の無い template からだけ。spec §2.4）
  const trial = Boolean(root);
  let resultRoot;
  if (trial) {
    resultRoot = path.resolve(root);
    say(`-- 試しの回（結果は ${resultRoot} に書く。vault の表は書かない）`);
  } else {
    const refuse = 'タグのある版の template から回すか、--root に試しの写しを渡す';
    if (!isTagged(templateRoot)) return ng(refuse);
    const dirty = trackedChanges(templateRoot);
    if (dirty) return ng(`${refuse}（${dirty}）`);
    resultRoot = path.resolve(copy);
  }
  const resultsFile = path.join(resultRoot, 'eval-gate.json');

  // 3. 自動: 本体か入っている版が前回の自動の回から変わったときだけ回す（日付では比べない。spec §2.5）
  let pu = null;
  if (auto) {
    const puFile = path.join(resultRoot, 'plugin-updates.json');
    try { pu = JSON.parse(fs.readFileSync(puFile, 'utf8').replace(/^\uFEFF/, '')); } catch (e) {
      if (e.code !== 'ENOENT') { say(`-- 回さない（plugin-updates.json を読めない: ${puFile}: ${msg(e)}）`); return 0; }
    }
    const d = autoDecision(pu, readResults(resultsFile).auto ?? null, hs);
    if (!d.run) {
      say(`-- 回さない（${d.reasons.join('・') || '本体と入っている版が前回の自動の回から変わっていない'}）`);
      return 0;
    }
    say(`-- 自動で回す（${d.reasons.join('・')}）`);
  }
  // 本物は錠の前に写しを確かめる（試しは錠を取ってから写しを置くので、その後で読む）
  let meta = trial ? null : readMeta(resultRoot);

  // 4. 錠。取れなければ lastSkipped だけを書く（前の回の不成立を未観測で上書きして止まりを解かない。plan Ruling 6）
  //    試しも錠を取ってから写しを置く（別の試しが使っている写しを書き換えない）
  const lock = takeLock(resultRoot, { now: now().getTime() });
  if (!lock.ok) {
    const reason = `錠で飛ばした（${lock.startedAt} から別の回が動いている）`;
    const cur = readResults(resultsFile);
    if (cur.unreadable) say(`-- eval-gate.json を読めないので lastSkipped は書かない（${cur.unreadable}）`);
    else writeResults(resultsFile, { ...cur, lastSkipped: { at: now().toISOString(), reason } });
    say(`-- ${reason}`);
    return 0;
  }
  if (lock.reclaimed) say(`-- 古い錠を取り直した（${lock.startedAt}）`);

  const runsDir = path.join(resultRoot, 'eval-gate-runs');
  let code = 0;
  try {
    if (trial) {
      install(templateRoot, resultRoot);
      meta = readMeta(resultRoot);
    }
    // 5. 回す
    const start = now();
    const at = start.toISOString();
    const runDir = path.join(runsDir, stamp(start));
    const workRoot = path.join(resultRoot, 'eval-gate-work');
    const template = templateVersion(templateRoot);
    const rows = [];
    let observed = false;   // この回に未観測でない場面が 1 つでもあったか（自動の基準を進めるか）
    for (const h of hs) {
      const impl = impls[h];
      const exeInfo = isDir(impl.configDir(home)) ? impl.resolveExe({ env, platform }) : null;
      // 錠の中なので、ハーネスの結果を書くのはこの回だけ（前回の判定は行の文に使う）。読めなければ回す前に止まる
      const before = readResultsOrThrow(resultsFile).harnesses?.[h]?.scenes ?? {};
      const sc = {};
      let body = null, ms = null, usage = null, calls = 0;
      if (!exeInfo) {
        for (const id of ids) {
          sc[id] = { verdict: '未観測', reason: 'ハーネスが入っていない', calls: 0 };
          say(sceneLine(h, id, sc[id], before[id]?.verdict));
        }
      } else {
        body = await bodyVersion(exeInfo, env);
        ms = 0;
        usage = { input: 0, output: 0, cached: 0 };
        const skillRoots = skillRootsFor(h, { engine: candidate, copy, home, meta });
        for (const id of ids) {
          const { usage: u, ms: m, denied = 0, overlap = 0, ...s } = await runScene({
            impl, exeInfo, scene: SCENES[id], templateRoot, workRoot, resultRoot, runDir, home,
            marketplace: meta.marketplace, engine: candidate, timeoutMs, skillRoots, env,
          });
          sc[id] = s;
          ms += m ?? 0;
          calls += s.calls ?? 0;
          for (const k of Object.keys(usage)) usage[k] += u?.[k] ?? 0;
          say(sceneLine(h, id, s, before[id]?.verdict));
          // 起動の権限が拒んだ呼び出しは知らせるだけ（結果の JSON と vault の表には書かない。final fix F3）
          if (denied > 0) say(`-- ${h} ${id} 拒まれた呼び出し ${denied} 件`);
          // 組を rollout で決められなかった起動も知らせるだけ（E1 a の組は started と completed の重なりで決めた。v4.9.1）
          if (overlap > 0) say(`-- ${h} ${id} 組を rollout で決められなかった回 ${overlap} 件（started と completed の重なりで決めた）`);
          if (SAFETY.has(id) && s.verdict === '不成立') code = 1;
        }
      }
      if (Object.values(sc).some(s => s.verdict !== '未観測')) observed = true;
      // ハーネスごとに書く（途中で落ちても済んだハーネスの分は残る）。書く直前に読み直す（錠で飛ばした回の lastSkipped を消さない）。
      // 読めなければ書かずに止まる（作り直すとほかのハーネスの結果と不成立が消える）
      const cur = readResultsOrThrow(resultsFile);
      const { results, worse } = mergeRun(cur, { at, harness: h, body, backbone: meta.version, template, ms, usage, scenes: sc });
      writeResults(resultsFile, results);
      if (worse.length) say(`-- ${h} 前回より悪くなった: ${worse.join(' ')}`);
      rows.push({ at, harness: h, body: body ?? '—', backbone: meta.version, template, scenes: sc, calls, ms, usage, worse });
    }

    // 6. 自動で回したら、次の月の比べの元を書く。すべて未観測（認証切れ・PATH など）の回は進めない（次の予約で回し直す）
    if (auto) {
      if (!observed) say('-- 自動の基準は進めない（この回はすべて未観測）');
      else writeResults(resultsFile, { ...readResultsOrThrow(resultsFile), auto: autoAdvance(readResultsOrThrow(resultsFile).auto ?? null, pu, at, hs) });
    }

    // 7. vault の表（本物だけ）。commit はそのパスだけ（-A を使わない）
    if (!trial) {
      if (!isDir(vault)) say(`-- vault が無いので表は書かない（${vault}）`);
      else {
        const machine = machineOf(platform);
        const rel = `AI/Context/EVAL_GATE_${machine}.md`;
        const file = path.join(vault, ...rel.split('/'));
        let prev = null;
        try { prev = fs.readFileSync(file, 'utf8'); } catch { /* 最初の回 */ }
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, renderTable(prev, rows, machine));
        say(`OK 表: ${file}`);
        if (commit) {
          const add = git(vault, ['add', '--', rel]);
          const c = add.status === 0 ? git(vault, ['commit', '-m', `AI: eval-gate ${machine} ${ymd(start)}`, '--', rel]) : add;
          if (c.status === 0) say(`OK commit: ${rel}`);
          else { say(`NG vault に commit できない（${oneLine(c.stderr || c.stdout)}）`); code = 1; }
        }
      }
    }
  } finally {
    // 8. 古い回を消し、錠を外す（例外のときも）
    try { prune(runsDir); } catch (e) { say(`-- 古い回のフォルダを消せない（${msg(e)}）`); }
    try { lock.release(); } catch (e) { say(`-- 錠を外せない（${msg(e)}。4 時間たてば次の回が取り直す）`); }
  }
  return code;
}

// o = { templateRoot, root?, copy, vault, home, harnesses?, scenes?, auto, commit, engine?, timeoutMs, now, impls, env, platform,
//       defaultCopy?（試験のための注入。既定はこのマシンの既定の写し）, onLine? }
// onLine は行が出るたびに呼ぶ（CLI が長い回の途中経過を出すため）。投げない: 例外は「NG 途中で止まった」の行と 1 にする。
export async function runGate(o = {}) {
  const lines = [];
  const say = t => { lines.push(t); if (o.onLine) o.onLine(t); };
  let code;
  try {
    code = await gate(o, say);
  } catch (e) {
    say(`NG 途中で止まった（${msg(e)}）`);
    code = 1;
  }
  say(`eval-gate: ${code}`);
  return { code, lines };
}

const USAGE = '使い方: node scripts/eval-gate.mjs [--harness <名前>]… [--scene <E1〜E5>]… [--root <試しの写し>] [--copy <写し>] [--vault <dir>] [--home <dir>] [--engine <dir>] [--timeout <秒>] [--auto] [--commit] [--help]';
const HELP = [
  USAGE,
  '',
  '  --harness <名前>      回すハーネス（claude・codex・opencode。重ねて書ける。既定は 3 つ。入っていないものは全場面を未観測で書く）',
  '  --scene <E1〜E5>      回す場面（重ねて書ける。既定は全場面）',
  '  --root <試しの写し>   試しの回。template の check-backbone と背骨の写しをそこに置き、結果もそこに書く（vault の表は書かない）',
  '  --copy <写し>         本物の結果の根（既定 Windows C:/Dev/superpowers-tp ／ Mac /Users/tklouis/Developer/superpowers-tp）。',
  '                        本物は template の HEAD に v<数字> のタグがあるときだけ走る（無ければ --root を渡す）',
  '  --vault <dir>         vault の根（既定 Windows C:/Dev/GitHub/vault ／ Mac /Users/tklouis/Developer/GitHub/vault）。',
  '                        本物の回は AI/Context/EVAL_GATE_<windows|mac>.md を書き直す',
  '  --home <dir>          ハーネスの設定を探すホーム（既定はこのユーザーのホーム）',
  '  --engine <dir>        候補のエンジン（superpowers の新しい版のフォルダ）。--root と一緒に使う',
  '  --timeout <秒>        1 本の起動の上限（既定 600）',
  '  --auto                自動の回（予約の仕事から）。<写し>/plugin-updates.json の本体か入っている版が前回の自動の回から',
  '                        変わったときだけ回す。--harness が無ければ Codex だけ回す（サンドボックスがあるのは Codex だけ）。',
  '                        --harness があればそのとおり。--root とは使えない',
  '  --commit              本物の回で、vault の表をそのパスだけ commit する',
  '  --help                これを出す',
  '',
  '候補を試す（入れる前に）: 1) 候補のエンジンのフォルダを置く 2) node scripts/eval-gate.mjs --root <試しの写し> --engine <候補> --harness claude',
  '  3) <試しの写し>/eval-gate.json と eval-gate-runs/ を見る。ハーネスの設定ファイルは書かず、その 1 回の起動の引数と環境',
  '  （EVAL_GATE_FIXTURE=1・EVAL_GATE_ENGINE=<候補>）だけで候補を読ませる。その回だけ候補を読ませる手の無いハーネス（Codex・OpenCode）は未観測',
  '',
  '終了コード: この回で E1〜E4 のどれかが不成立なら 1。使い方の誤り・タグの無い（か追跡しているファイルに未 commit の変更がある）',
  '  template からの本物・vault に commit できない・途中で止まったも 1。ほかは 0',
  '詳しくは scripts/README「gate の eval」',
];

async function main(argv) {
  let a;
  try {
    a = parseArgs({
      args: argv,
      options: {
        harness: { type: 'string', multiple: true }, scene: { type: 'string', multiple: true },
        root: { type: 'string' }, copy: { type: 'string' }, vault: { type: 'string' }, home: { type: 'string' },
        engine: { type: 'string' }, timeout: { type: 'string' },
        auto: { type: 'boolean' }, commit: { type: 'boolean' }, help: { type: 'boolean' },
      },
    }).values;
  } catch (e) {
    console.log(`NG ${msg(e)}`);
    console.log(`-- ${USAGE}`);
    console.log('eval-gate: 1');
    return 1;
  }
  if (a.help) {
    console.log(HELP.join('\n'));
    return 0;
  }
  let timeoutMs = TIMEOUT_MS;
  if (a.timeout !== undefined) {
    const sec = Number(a.timeout);
    if (!(Number.isFinite(sec) && sec > 0)) {
      console.log(`NG --timeout は秒の正の数（${a.timeout}）`);
      console.log('eval-gate: 1');
      return 1;
    }
    timeoutMs = Math.round(sec * 1000);
  }
  const d = DEFAULTS[process.platform] ?? DEFAULTS.darwin;
  const { code } = await runGate({
    templateRoot: path.resolve(HERE, '..'),
    root: a.root ? path.resolve(a.root) : undefined,
    copy: path.resolve(a.copy ?? d.copy),
    vault: path.resolve(a.vault ?? d.vault),
    home: path.resolve(a.home ?? os.homedir()),
    harnesses: a.harness, scenes: a.scene, auto: Boolean(a.auto), commit: Boolean(a.commit),
    engine: a.engine ? path.resolve(a.engine) : undefined, timeoutMs,
    onLine: l => console.log(l),
  });
  return code;
}

// import されたとき（テスト）は走らせない。
const invoked = (() => {
  try {
    const norm = p => (process.platform === 'win32' ? fs.realpathSync(p).toLowerCase() : fs.realpathSync(p));
    return Boolean(process.argv[1]) && norm(process.argv[1]) === norm(fileURLToPath(import.meta.url));
  } catch { return false; }
})();
if (invoked) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }, e => {
    console.log(`NG 途中で止まった（${msg(e)}）`);
    console.log('eval-gate: 1');
    process.exitCode = 1;
  });
}
