// v4.5: the pointer, STD-K and the entry docs point to PROCESS §6.7 (design formula) without renumbering the closing steps.
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('the pointer starts priority from §6.7, lets §6.7 fold-backs through and opens §6.7 for specs, skips the owner\'s form in git status and picks up its questions (v4.5)', () => {
  const p = read('scripts/pointer.template.md');
  for (const w of ['矛盾時の優先: 要素ごとの正本は PROCESS §6.7 の表。まだ 1 か所に寄せていない重なりでは **CLAUDE > ARCHITECTURE(_WEB) > PATTERNS/PROCESS > PROJECT**（書き戻しで触れたら §6.7 の表の置き場へ寄せる）', '**spec・用紙を書くとき**: PROCESS §6.7', 'spec（小さな変更はチャットの設計）には PROCESS §6.7 の要素の表と書き戻しの節を載せ、承認の直後（writing-plans・実装の前）に controller が書き戻す',
    '設計の書き戻し〔PROCESS §6.7 の時点のもの〕は除く', 'オーナーが記入中の用紙〔`specs/*-brief.md`。PROCESS §6.7〕の未コミットも除く',
    '用紙（PROCESS §6.7）の問いは、用紙のパスを `plan` 欄に持つ Run 行で同じに拾う', 'L1 の Ruling で要素 3〜6（PROCESS §6.7）の中身が変わったものと、plan で決めた要素 7 は、正本へ書き直す',
    '締めを飛ばしたセッションの痕跡', '自分の phase の plan（spec・plan の作成中はその spec）を `plan` 欄に持つ最後の Run 行'])
    assert(p.includes(w), w);
  const closing = p.slice(p.indexOf('## 締めの手順'), p.indexOf('## 委譲'));
  // v4.6 (C-13): the slice must end at ## 委譲. Without it indexOf gives -1 and the slice runs on to the end of the file.
  const bounded = s => { const a = s.indexOf('## 締めの手順'), b = s.indexOf('## 委譲', a); assert(a >= 0 && b > a, 'the closing steps end at ## 委譲'); return s.slice(a, b); };
  assert.equal(bounded(p), closing);
  assert.throws(() => bounded(p.replace('## 委譲', '## 移譲')), /end at ## 委譲/, 'a pointer without ## 委譲 is red');
  assert(/^6\. （区切りで止まるときだけ）/m.test(closing) && !/^7\. /m.test(closing), 'the closing steps stay 1-6');
});

test('STD-K lists the design formula; the entry docs call the vault CLAUDE the element-5 source (v4.5)', () => {
  const d = read('DECISIONS.md'), k = d.slice(d.indexOf('## STD-K'), d.indexOf('## ADR-001'));
  for (const w of ['phase（PROCESS §6.6）、設計の式（要素の表・依頼の用紙・書き戻し。PROCESS §6.7）、止まる', 'spec・plan の要素の表と書き戻しの節は PROCESS §6.7 に置く'])
    assert(k.includes(w), w);
  assert(read('POINTER_CLAUDE.md').includes('| 実装仕様 | 振る舞いと判定（要素 5）の正本（PROCESS §6.7）。読む順の最後 |'));
  assert(read('START_HERE.md').includes('# 振る舞いと判定（要素 5。PROCESS §6.7）'));
  for (const f of ['POINTER_CLAUDE.md', 'START_HERE.md']) assert(!read(f).includes('一次ソース'), f);
});
