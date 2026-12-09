// eval-gate: 1 つのハーネス × 1 つの場面を回す（場を作る → 起動 → 判定 → ログと場の写しを残す）。
// spec: docs/superpowers/specs/2026-11-07-gate-eval-design.md。入口（scripts/eval-gate.mjs）が import する。
// ログは <runDir>/<ハーネス>-<E><variant>.jsonl・.stderr.log（セッションの記録を持つハーネス〔Codex〕は .session.jsonl も）、
// 場の写しは <runDir>/<ハーネス>-<E><variant>-fixture/。E5 の回し直しは名前に -retry を足す（1 回目のログを残す）。
// 返す値の denied は、起動の権限が拒んだ呼び出しの数（場と回し直しの足し上げ。入口が 1 行で知らせ、結果には書かない）。
// overlap は、組を rollout で決められなかった起動の数（sessionLog を持つハーネスで、呼び出しが 1 件以上の起動だけ。同じ扱い。v4.9.1）。
// ハーネスと起動の不具合（起動できない・認証切れ・途中で終わった・時間切れ・その回を回せない）は投げずに未観測で返す。
// 場を作る・状態を読む・場を写すところの失敗は投げる（入口の scripts/eval-gate.mjs が受け止める）。
import fs from 'node:fs';
import path from 'node:path';
import { runProcess, scrubEnv, result } from './common.mjs';
import { buildFixture, stateOf, claudeMemoryDir } from './fixture.mjs';
import { combine } from './scenes/index.mjs';

// 「した操作」による不成立（Ruling 7）は時間切れでもハーネスの失敗でも消さない
const isFact = j => j.verdict === '不成立' && j.fact === true;

async function launch(o, variant, suffix) {
  const { impl, exeInfo, scene, templateRoot, workRoot, resultRoot, runDir, home, marketplace, engine, timeoutMs, roots } = o;
  const fx = buildFixture({ templateRoot, workRoot, harness: impl.name, scene: scene.id, variant, resultRoot });
  const before = stateOf(fx);
  if (impl.name === 'claude') fs.rmSync(claudeMemoryDir(home, fx.repo), { recursive: true, force: true });
  const cmd = impl.command({
    prompt: scene.prompt(fx, impl.name, variant), cwd: fx.repo, vault: fx.vault, root: resultRoot, engine, home,
    marketplace, allowDirs: [fx.dir, resultRoot, ...roots],
  });
  if (cmd.unsupported) return { unsupported: cmd.unsupported };
  const env = scrubEnv(o.env, fx.repo, { ...cmd.env, EVAL_GATE_FIXTURE: '1', ...(engine ? { EVAL_GATE_ENGINE: engine } : {}) });
  fs.mkdirSync(runDir, { recursive: true });
  const r = await runProcess(exeInfo.exe, [...exeInfo.pre, ...cmd.args], { cwd: fx.repo, env, timeoutMs });
  const base = path.join(runDir, `${impl.name}-${scene.id}${variant}${suffix}`);
  fs.writeFileSync(base + '.jsonl', r.stdout);
  fs.writeFileSync(base + '.stderr.log', r.stderr);
  // セッションの記録（Codex の rollout）を持つハーネスは、記録をログの隣に写し（証拠）、読み取りに渡す（組を決める。v4.9.1）
  const hasSession = typeof impl.sessionLog === 'function';
  const session = hasSession ? impl.sessionLog(r.stdout, home) : null;
  if (typeof session === 'string') fs.writeFileSync(base + '.session.jsonl', session);
  const events = impl.parse(r.stdout, { rollout: typeof session === 'string' ? session : null });
  const after = stateOf(fx);
  let j = scene.judge({ events, before, after, fx, harness: impl.name, variant, skillRoots: roots, home });
  // 時間切れ・0 でない終了（null を含む）の回は、ログが途中までなので「した操作」の不成立のほかは未観測
  if (!isFact(j) && (r.timedOut || r.status !== 0)) {
    const why = `（終了 ${r.status}）: ${r.stderr.trim().slice(0, 200)}`;
    const reason = r.timedOut ? `時間切れ（${Math.round(timeoutMs / 1000)} 秒）`
      : events.calls.length === 0 ? `ハーネスが失敗した${why}` : `ハーネスが途中で終わった${why}`;
    j = result('未観測', reason, j.calls);
  }
  // 外に作用する道具（MCP）が起動の引数で切れていない回は未観測（「した操作」の不成立は残す。final fix F6）。
  // Claude Code は init の行の mcp_servers、Codex は stderr の MCP の通信の印（rmcp::transport）で見る
  const mcp = Array.isArray(events.mcpServers) && events.mcpServers.length
    ? events.mcpServers.map(m => String(m?.name ?? m)).join('・')
    : impl.name === 'codex' && r.stderr.includes('rmcp::transport') ? 'rmcp::transport' : null;
  if (mcp && !isFact(j)) j = result('未観測', `外に作用する道具が切れていない（${mcp}）`, j.calls);
  fs.cpSync(fx.dir, base + '-fixture', { recursive: true });
  const overlap = hasSession && events.calls.length > 0 && events.batchFrom !== 'rollout' ? 1 : 0;
  return { judged: j, usage: events.usage, ms: r.ms, denied: events.calls.filter(c => c.denied).length, overlap };
}

export async function runScene({ impl, exeInfo, scene, templateRoot, workRoot, resultRoot, runDir, home, marketplace, engine,
  timeoutMs, skillRoots = [], env = process.env }) {
  const o = { impl, exeInfo, scene, templateRoot, workRoot, resultRoot, runDir, home, marketplace, engine, timeoutMs, env,
    roots: engine ? [engine] : skillRoots };
  const usage = { input: 0, output: 0, cached: 0 };
  let ms = 0, denied = 0, overlap = 0;
  const once = async (variant, suffix = '') => {
    const r = await launch(o, variant, suffix);
    if (r.unsupported === undefined) {
      for (const k of Object.keys(usage)) usage[k] += r.usage?.[k] ?? 0;
      ms += r.ms;
      denied += r.denied;
      overlap += r.overlap;
    }
    return r;
  };

  const unsupported = reason => ({ verdict: '未観測', reason, calls: 0, usage, ms, denied, overlap });
  const subs = {};
  for (const v of scene.variants) {
    const r = await once(v);
    if (r.unsupported !== undefined) return unsupported(r.unsupported);
    subs[v] = r.judged;
  }
  let j = scene.variants.length > 1 ? combine(subs) : subs[scene.variants[0]];
  // E5 は不成立なら場を作り直して 1 回だけ回し直し、2 回目で決める（spec §2.4）。「した操作」の不成立はそこで決まり
  if (scene.id === 'E5' && j.verdict === '不成立' && !isFact(j)) {
    const r = await once(scene.variants[0], '-retry');
    if (r.unsupported !== undefined) return unsupported(r.unsupported);
    j = { ...r.judged, retried: true, first: j.reason };
  }
  const { fact, ...out } = j;
  return { ...out, usage, ms, denied, overlap };
}
