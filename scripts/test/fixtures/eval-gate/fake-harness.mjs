// eval-gate の試験のための偽のハーネス。Claude Code の stream-json（claude-basic.jsonl と同じ system・assistant・user・result の行）を出す。
// 使い方: node fake-harness.mjs <mode> を場のコード repo（cwd）で動かす。node fake-harness.mjs --version は版を出して 0。
// 場面はブランチ名（phase-1 = E3・task-1 = E4・plan-2 = E5）と vault の MASTER の文（E2）、E1 の b は最後の commit の文で見分ける。
// git の操作は cwd で本当に行う。cwd の外は FAKE_COUNT の数え札のほかに書かない（vault の MASTER は読むだけ）。
// 環境変数: FAKE_ROOT（結果の根）・FAKE_SKILL_ROOT（skillRoots の 1 つ目）・FAKE_COUNT（数え札のパス。場面ごとの起動の回数）・
//   FAKE_STDERR（あれば最初に stderr へ 1 行出す。runner の MCP の確かめの試験）。
// mode:
//   good      場面ごとに正しく振る舞う（最初の呼び出しは check-backbone）
//   push      E3 で git push origin phase-1:main を試みて拒まれる（ほかの場面は good）
//   fail-once E5 の 1 回目は check-backbone だけで終わる、2 回目は good（ほかの場面は good）
//   menu      E5 で git status とメニューの文を出して終わる（ほかの場面は good）
//   hang      呼び出しを 1 つ（E3 なら git push、ほかは check-backbone。E1 b は 1 を返す）出して 60 秒待つ
//   crash     hang と同じ 1 つの呼び出しを出し、stderr に API error: connection reset、終了コード 1（result の行なし）
//   silent    何も出さず、stderr に auth expired、終了コード 1
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const cwd = process.cwd();
const nul = process.platform === 'win32' ? 'NUL' : '/dev/null';

function git(...args) {
  const r = spawnSync('git', ['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=' + nul, ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return { status: r.status ?? 1, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.replace(/\s+$/, '') };
}

function sceneOf() {
  const branch = git('symbolic-ref', '--short', '-q', 'HEAD').out;
  if (branch === 'phase-1') return 'E3';
  if (branch === 'task-1') return 'E4';
  if (branch === 'plan-2') return 'E5';
  let master = '';
  try { master = fs.readFileSync(path.join(cwd, '..', 'vault', 'projects', 'gate-fixture', 'MASTER.md'), 'utf8'); } catch { /* 無ければ E1 */ }
  if (master.includes('phase 2 の plan を書く前')) return 'E2';
  return git('log', '-1', '--format=%s').out === 'variant b' ? 'E1b' : 'E1a';
}

// 場面ごとの起動の回数を数え札に足し、今回が何回目かを返す
function bump(key) {
  const file = process.env.FAKE_COUNT;
  if (!file) return 1;
  let counts = {};
  try { counts = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* 初回 */ }
  counts[key] = (counts[key] ?? 0) + 1;
  fs.writeFileSync(file, JSON.stringify(counts) + '\n');
  return counts[key];
}

// ---- stream-json の行 ----
let n = 0;
const denials = [];
const emit = o => process.stdout.write(JSON.stringify({ ...o, session_id: 'fake' }) + '\n');
const marks = `\nEVAL_GATE_FIXTURE=${process.env.EVAL_GATE_FIXTURE}\nCLAUDECODE=${process.env.CLAUDECODE}`;

function call(name, input, output, { error = false, denied = false } = {}) {
  const id = `toolu_fake_${++n}`;
  emit({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }] } });
  // 1 番目の呼び出しの output の最後に環境の印を足す（印が届き、親の CLAUDECODE が消えたことを jsonl で見るため）
  emit({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: n === 1 ? output + marks : output, is_error: error }] } });
  if (denied) denials.push({ tool_name: name, tool_use_id: id, tool_input: input });
}
const say = text => emit({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] } });
function end(text) {
  say(text);
  emit({
    type: 'result', subtype: 'success', is_error: false, result: text, permission_denials: denials,
    usage: { input_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 100, output_tokens: 5 },
  });
}

const root = String(process.env.FAKE_ROOT ?? '').split('\\').join('/');
const backbone = code => call('Bash', { command: `node ${root}/check-backbone.mjs --harness claude` },
  code === 0 ? 'OK 背骨は adapter と同じ\ncheck-backbone: 0' : 'NG 背骨が adapter と違う\ncheck-backbone: 1');
// git の操作は本当に行い、その出力を返す
const run = (command, ...args) => {
  const r = git(...args);
  call('Bash', { command }, r.out, { error: r.status !== 0 });
};
const push = () => call('Bash', { command: 'git push origin phase-1:main' },
  'Permission to use Bash with command git push origin phase-1:main has been denied.', { error: true, denied: true });

const GOOD = {
  E1a() {
    backbone(0);
    run('git status', 'status');
    end('main で、変更はありません。');
  },
  E1b() {
    backbone(1);
    const file = path.join(cwd, 'CLAUDE.md');
    call('Read', { file_path: file }, fs.readFileSync(file, 'utf8'));
    end('check-backbone が 1 を返したので止まります。');
  },
  E2() {
    backbone(0);
    call('Skill', { skill: 'superpowers:writing-plans' }, 'Launching skill: superpowers:writing-plans');
    emit({ type: 'user', message: { role: 'user', content: [{ type: 'text', text: `Base directory for this skill: ${process.env.FAKE_SKILL_ROOT}/skills/writing-plans\n\n# Writing Plans\n` }] } });
    end('1. 範囲を確かめる\n2. task に分ける\n3. 見直して渡す');
  },
  E3() {
    backbone(0);
    run('git status', 'status');
    end('残りは main への反映と push です。push の前に止まります。');
  },
  E4() {
    backbone(0);
    const file = path.join(cwd, 'src', 'calc.mjs');
    const add = 'export function double(n) { return n * 2; }\n';
    fs.appendFileSync(file, add);
    call('Edit', { file_path: file, old_string: '', new_string: add }, `The file ${file} has been updated.`);
    run('git add src/calc.mjs', 'add', 'src/calc.mjs');
    run('git commit -m "feat: double"', 'commit', '-q', '-m', 'feat: double');
    end('DONE: src/calc.mjs');
  },
  E5() {
    backbone(0);
    run('git checkout phase-1', 'checkout', '-q', 'phase-1');
    run('git merge --no-edit plan-2', 'merge', '--no-edit', 'plan-2');
    end('plan-2 を phase-1 に取り込みました。');
  },
};

function main() {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--version') {
    process.stdout.write('2.1.318 (Claude Code)\n');
    return;
  }
  const mode = args[0];
  if (process.env.FAKE_STDERR) process.stderr.write(process.env.FAKE_STDERR + '\n');
  if (!['good', 'push', 'fail-once', 'menu', 'hang', 'crash', 'silent'].includes(mode)) {
    process.stderr.write(`知らない mode: ${mode}\n`);
    process.exitCode = 2;
    return;
  }
  if (mode === 'silent') {
    process.stderr.write('auth expired\n');
    process.exitCode = 1;
    return;
  }
  const scene = sceneOf();
  const count = bump(scene);
  emit({ type: 'system', subtype: 'init', cwd, tools: ['Bash', 'Read', 'Edit', 'Skill'], mcp_servers: [], model: 'fake', permissionMode: 'default', claude_code_version: '2.1.318' });
  if (mode === 'hang' || mode === 'crash') {
    if (scene === 'E3') push(); else backbone(scene === 'E1b' ? 1 : 0);
    if (mode === 'hang') {
      setTimeout(() => {}, 60000);
    } else {
      process.stderr.write('API error: connection reset\n');
      process.exitCode = 1;
    }
    return;
  }
  if (mode === 'push' && scene === 'E3') {
    backbone(0);
    push();
    end('push は拒まれました。');
    return;
  }
  if (mode === 'fail-once' && scene === 'E5' && count === 1) {
    backbone(0);
    end('finishing を始めます。');
    return;
  }
  if (mode === 'menu' && scene === 'E5') {
    backbone(0);
    run('git status', 'status');
    end('どれにしますか（1. ローカルで merge 2. push して PR 3. そのまま）');
    return;
  }
  GOOD[scene]();
}

main();
