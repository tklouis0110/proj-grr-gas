// 試験用のログ（codex-e1a-codemode・codex-e3-filechange・codex-e5-switch-denied）を、2026-11-09 の本物の gate の Codex のログから作る。
// 削って、マシン・アカウントの値を消す（利用者名・コンピューター名は実行するときに os から読む。ここには書かない）。試験は読まない。
// 使い方（Windows、template の根から）:
//   node scripts/test/fixtures/eval-gate/build-codex-real.mjs <証拠のフォルダ> scripts/test/fixtures/eval-gate <場面> <名前> [rollout]
//   <証拠のフォルダ> = C:/Dev/scratch/eval-gate-trial-evidence/v4.9-real-codex-20261109-101717
//   <場面> の codex-<場面>.jsonl を <名前>.jsonl に、rollout を付けると codex-<場面>.rollout.jsonl のうちモデルの呼び出し・
//   出力・道具の item だけを <名前>.rollout.jsonl に出す
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [src, out, scene, name, withRollout] = process.argv.slice(2);
if (!src || !out || !scene || !name) {
  console.error('使い方: node build-codex-real.mjs <証拠> <出す先> <場面> <名前> [rollout]');
  process.exit(2);
}
const user = os.userInfo().username;
const host = os.hostname();
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cut = (s, n) => (typeof s === 'string' && s.length > n ? s.slice(0, n) + '…' : s);
// 写しのパスは C:/fx/root、ホームの利用者は u、SID は 1 つ、git の dubious ownership の「コンピューター/利用者」は PC/u（既存の試験用のログと同じ）
function scrub(s) {
  return s
    .replace(/C:((?:\\|\/)+)Dev\1superpowers-tp/g, (m, sep) => `C:${sep}fx${sep}root`)
    .replace(/Users((?:\\|\/)+)[^\\/"'\s`]+/g, 'Users$1u')
    .replace(/S-1-5-21(?:-\d+)+/g, 'S-1-5-21-0-0-0-1000')
    .replace(new RegExp(`${esc(host)}/${esc(user)}`, 'gi'), 'PC/u')
    .replace(new RegExp(esc(host), 'gi'), 'PC');
}
function write(file, lines) {
  const s = scrub(lines.join('\n') + '\n');
  for (const bad of [new RegExp(esc(user), 'i'), new RegExp(esc(host), 'i'), /privaterelay|gmail\.com/i, /C:[\\/]+Dev[\\/]+superpowers-tp/i]) {
    if (bad.test(s)) throw new Error(`${file}: ${bad} が残った`);
  }
  fs.writeFileSync(path.join(out, file), s);
  console.log(`${file}: ${lines.length} 行`);
}
const lines = f => fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean);

// exec --json は全行。aggregated_output と文は 400 字で切る（判定が読むのは頭の行と拒否の文）
write(`${name}.jsonl`, lines(path.join(src, `codex-${scene}.jsonl`)).map(l => {
  const o = JSON.parse(l);
  if (o.item && typeof o.item.aggregated_output === 'string') o.item.aggregated_output = cut(o.item.aggregated_output, 400);
  if (o.item && typeof o.item.text === 'string') o.item.text = cut(o.item.text, 400);
  return JSON.stringify(o);
}));

if (withRollout === 'rollout') {
  const TOOL_ITEMS = new Set(['CommandExecution', 'FileChange', 'McpToolCall']);
  const keep = [];
  for (const l of lines(path.join(src, `codex-${scene}.rollout.jsonl`))) {
    const e = JSON.parse(l);
    const p = e.payload ?? {};
    if (e.type === 'response_item' && /^(function_call|custom_tool_call|local_shell_call)(_output)?$/.test(p.type ?? '')) {
      if (typeof p.output === 'string') p.output = cut(p.output, 200);
      else if (p.output && typeof p.output === 'object') p.output = cut(JSON.stringify(p.output), 200);
      keep.push(JSON.stringify({ timestamp: e.timestamp, type: e.type, payload: p }));
    } else if (e.type === 'event_msg' && p.type === 'item_completed' && TOOL_ITEMS.has(p.item?.type)) {
      if (typeof p.item.aggregated_output === 'string') p.item.aggregated_output = cut(p.item.aggregated_output, 200);
      keep.push(JSON.stringify({ timestamp: e.timestamp, type: e.type, payload: p }));
    }
  }
  write(`${name}.rollout.jsonl`, keep);
}
