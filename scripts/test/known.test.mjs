// v4.4.1: the six known issues of v4.4 (CHANGELOG ## v4.4) are fixed in the pointer, PROCESS, DECISIONS and the v4.4 spec.
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('the pointer carries an open question over to the next session, never tidies inside an open parallel group, and closes its brackets (v4.4.1)', () => {
  const p = read('scripts/pointer.template.md');
  for (const w of ['自分の phase の plan（spec・plan の作成中はその spec）を `plan` 欄に持つ最後の Run 行の一言が `問い: ` で始まり', 'その問いが未決なので最初に聞き直す',
    '一言を `問い: ` で始めて書く', 'その場で `Asked:` を足して `_RUNS.md` だけをパスで指定して commit し',
    '並列の組を閉じる前は整形しない', '選ばずに止まって聞く。問いの止まり）'])
    assert(p.includes(w), w);
  for (const w of ['一言に問いを書く', '選ばずに止まって聞く（問いの止まり））']) assert(!p.includes(w), w);
});

test('PROCESS shows Rulings at the next stop (at the latest the milestone) and records answers on the spot (v4.4.1)', () => {
  const p = read('PROCESS.md');
  for (const w of ['形にしてから、次の止まりで見せる。遅くとも節目', '| 質問と、止まりで見せた Ruling・事後確認の結果 | 同上（答えを受けたその場で。', 'この phase の終わりまでに見せる'])
    assert(p.includes(w), w);
  for (const w of ['次の節目で見せる', '節目で見せた Ruling', '事後確認はこの phase の終わりで見せる', '節目の一覧で見せる', '**節目にまとめる**']) assert(!p.includes(w), w);
  assert(p.includes('（spec・plan の作成中は plan 欄に spec のファイル名）'));
});

test('STD-I says its 節目 is the gate; the v4.4 spec speaks the PROCESS wording (v4.4.1)', () => {
  const d = read('DECISIONS.md');
  const i = d.slice(d.indexOf('## STD-I'), d.indexOf('## STD-', d.indexOf('## STD-I') + 1));
  assert(i.includes('ここでの「節目」はゲート'));
  const s = read('docs/superpowers/specs/2026-10-13-run-length-design.md');
  for (const w of ['前の止まりからの', '締めの commit をする', 'gate をまたぐ', '節目で見せた Ruling', '事後確認はこの phase の終わりで見せる', '次の節目で見せる', '節目の一覧で見せる', '**節目にまとめる**']) assert(!s.includes(w), w);
});
