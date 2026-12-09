// v4.6: the pointer, MASTER and the template ARCHITECTURE, PATTERNS and START_HERE take the v4.5 known issues
// C-1, C-7, C-8, C-9, C-12 and C-13 (CHANGELOG ## v4.5 既知の課題; spec 2026-10-25 §2.4). C-6 and C-10 stay as they are.
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert(i >= 0, a); const j = s.indexOf(b, i + a.length); assert(j > i, b); return s.slice(i, j); };

test('the pointer commits the form with a form question, and leaves other tracks\' form Run lines alone in a parallel phase (v4.6 C-1 C-13)', () => {
  const p = read('scripts/pointer.template.md');
  const stop = between(p, '**問いの止まり**', '\n\n');
  for (const w of ['そのパスだけを指定して vault を commit し〔用紙の問いは用紙も。PROCESS §6.7〕、', '`_RUNS.md` だけをパスで指定して commit し（同じく、用紙の問いは答えの入った用紙も）、'])
    assert(stop.includes(w), w);
  assert.equal(p.split('〔用紙の問いは用紙も').length - 1, 1, 'said once; the second commit says 同じく');
  assert(p.includes('用紙のパスを `plan` 欄に持つ Run 行で同じに拾う（並列の phase では、MASTER「現在地」で他のトラックの行が指す用紙の Run 行を除く）'));
});

test('MASTER marks COMPARISON as no element; the template ARCHITECTURE and PATTERNS drop the overlaps and the per-file owner check (v4.6 C-7 C-8 C-9 C-13)', () => {
  assert(read('MASTER.md').includes('| [COMPARISON.md](./COMPARISON.md) | 2パターン比較（要素: なし。判断の材料） | 書き直す | 任意 |'));
  const a = read('ARCHITECTURE.md');
  for (const w of ['[エンティティの関係・結合キー。語の意味は GLOSSARY。該当しなければ削除]', '2. コアの UI 非依存は DECISIONS STD-B（依存の向きは「モジュール構成と責務」）。',
    '依存方向: `ui` → `core`。コアは UI を import しない。', '3. UI 統合'])
    assert(a.includes(w), w);
  for (const w of ['[スキーマ・', '各ファイル後にオーナー確認', '**コアは UI 非依存にする**']) assert(!a.includes(w), w);
  const p = read('PATTERNS.md'), at = p.indexOf('## 7. やってはいけないこと');
  assert(at >= 0, 'PATTERNS §7');
  const s7 = p.slice(at);
  for (const w of ['コアに UI フレームワークを import する。', 'ドメイン固有語のハードコード。', 'SQL の文字列連結。', 'トレースバックの画面/レスポンス露出。', '配色 HEX の直書き。'])
    assert(!s7.includes(w), `§7 does not repeat §1-§6: ${w}`);
  for (const w of ['§1〜§6 に書いた禁止はここに写さない（各節が正本）。', '**コード repo に指示書（ドキュメント）を置く。**', '**検証手段の無いモジュールの実装を委譲する（PROCESS §2.3）。**', '**plan にツール固有の指示を書く（PROCESS §4.2）。**'])
    assert(s7.includes(w), w);
  for (const w of ['**コアは UI 非依存**（UIフレームワークを import しない）', '特定事業の語をコードにハードコードしない', '**トレースバックを画面/レスポンスに出さない**', 'SQL はパラメータ化クエリ必須', '生 HEX をコンポーネントに直書きしない'])
    assert(p.slice(0, at).includes(w), `§1-§6 keep: ${w}`);
});

test('PATTERNS and ARCHITECTURE say a document added in MASTER §2 wins over DESIGN_TOKENS for colours and type (v4.6 R1)', () => {
  assert(read('PATTERNS.md').includes('配色・書体は [DESIGN_TOKENS.md](./DESIGN_TOKENS.md) を正とする（MASTER §2 に足した文書があれば、その文書が勝つ。PROCESS §6.7）。'));
  assert(read('ARCHITECTURE.md').includes('配色・書体の正は [DESIGN_TOKENS.md](./DESIGN_TOKENS.md)（値はここに写さない。MASTER §2 に足した文書があれば、その文書が勝つ。PROCESS §6.7）。'));
});

test('START_HERE says GLOSSARY is a G0 must and points to §6.7 for designs after the start (v4.6 C-12)', () => {
  const s = read('START_HERE.md');
  for (const w of ['GLOSSARY の主要語は G0 の必達（PROCESS §6.4）なので、4 文書と並べて埋める', '最初と同じ 7 つの要素に分けて置き場に埋める（PROCESS §6.7）']) assert(s.includes(w), w);
  assert(!s.includes('（PROCESS / CLAUDE / DECISIONS / GLOSSARY / COMPARISON'), 'GLOSSARY is not 必要に応じて');
});
