// v4.5: PROCESS §6.7 holds the design formula (seven elements, the request form, the fold-back) and the rest of PROCESS points to it.
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert(i >= 0, a); const j = s.indexOf(b, i + a.length); return s.slice(i, j < 0 ? undefined : j); };
const headings = f => [...read(f).matchAll(/^##\s+(?:\d+\.\s+)?(.+?)\s*$/gm)].map(m => m[1]);

test('PROCESS §6.7: seven elements in order, each placed by a heading name the template doc really has (v4.5)', () => {
  const s = between(read('PROCESS.md'), '### 6.7 設計の式', '\n## 7.');
  const rows = s.split('\n').filter(l => /^\| [1-7] \|/.test(l));
  assert.deepEqual(rows.map(r => r.split('|')[2].trim()),
    ['目的と使われ方', '概念と語彙', '戻せないもの', '境界と流れ', '振る舞いと判定', '非機能と運用', '作り方']);
  let named = 0;
  for (const r of rows) for (const m of r.split('|')[4].matchAll(/(ARCHITECTURE|CLAUDE)((?:「[^」]+」)+)/g))
    for (const [, name] of m[2].matchAll(/「([^」]+)」/g)) { assert(headings(`${m[1]}.md`).includes(name), `${m[1]}「${name}」`); named++; }
  assert.equal(named, 11, 'ARCHITECTURE 10 headings and CLAUDE 1');
});

test('PROCESS §6.7 carries the routes, the change types, the request form, the fold-back and the subsystems, between §6.6 and §7 (v4.5)', () => {
  const p = read('PROCESS.md');
  const s = between(p, '### 6.7 設計の式', '\n## 7.');
  for (const w of ['brainstorming が分類する', '| spec を書かない小さな変更 |', '| 要素 7 を plan で決めたとき（要素 7 だけが変わる plan を含む） |', '| 新機能 | 今ない機能・画面・モジュールを足す | 1・4・5 |', '| 変更 | 今ある振る舞い・画面・規則を変える | 1・5 |', '| 段階移行 | PoC → β → 正規のように、使われ方と守るものの段階を上げる | 1・3・6 |', '1 節 1 要素・1 事柄 1 置き場', '答えのある問い（推奨を除く）', 'commit の revert は使わない', '同じファイルに他のトラックの未コミット分があれば止まって聞く', 'ARCHITECTURE「不可逆層（L2境界）」と GLOSSARY に入るので', '| 段階移行 |', '| 統合 | サブシステムを足す・つなぐ | 2・3・4 |',
    'β と正規では、どの種類でも 6 を必須に足す', '`specs/<日付>-<テーマ>-brief.md`', '`- 問い（AI <日付>）:`', '`問い: 用紙 <n> 件`', '答えの無い問いと AI の推奨は渡さない', '外部 API で動く格の子に渡すときは §2.2「データ越境」の点検を通す',
    '`foldback:`', '「今の文（引用）→ 新しい文」', '見つからなければ止まって聞く', '書き戻しの節の新しい文を置き場で検索し（見つからなければ止まって聞く）、今の文へ書き直し', '`subsystems/<名前>/`', '統合の層が勝つ', '見出しの名前で指す'])
    assert(s.includes(w), w);
  assert(p.indexOf('### 6.6 phase') < p.indexOf('### 6.7 設計の式') && p.indexOf('### 6.7 設計の式') < p.indexOf('## 7. 暫定閾値'), '§6.6 < §6.7 < §7');
});

test('PROCESS head, §2.2, §5.3, §6.4 G4, §9.3, §9.5, §11.3 row 16 and §11.5 point to §6.7 (v4.5)', () => {
  const p = read('PROCESS.md');
  for (const w of ['本書は superpowers に無い規約だけを持つ（どの規約かは DECISIONS STD-K の決定の 1 か所）', '| spec を書かない経路で plan に置く要素の表と書き戻しの節 | plan の冒頭（並列の計画の次。§6.7） |',
    '矛盾したら設計文書が勝つ（設計文書どうしは、要素ごとの置き場〔§6.7〕と pointer の優先）', 'spec・用紙（渡す範囲は §6.7）・原本',
    '`specs/_archive/` へ移す（無ければ作る。§6.7）', '設計の書き戻し（§6.7）も書く直前に今の文を検索し', '`plans/_archive/` と `specs/_archive/` は Obsidian の',
    '用紙があれば、資格を通った問いを用紙にまとめて書く → §6.7', '用紙の問いの止まりは plan 欄に用紙のパス（§6.7）', '原本と用紙は §2.2「データ越境」の点検を通す', '`plans/_archive/`・`specs/_archive/` へ移す（§6.4 G4 の必達）', '要素の表と書き戻しの節を載せ、承認の直後に書き戻す → §6.7', '〔用紙の問いは用紙も。§6.7〕', 'サブシステムや分冊があれば、その「不可逆層（L2境界）」と語も。§6.7', '・用紙 `specs/*-brief.md`）を書き'])
    assert(p.includes(w), w);
  assert(p.includes('（spec・plan の作成中は plan 欄に spec のファイル名）'), 'known.test keeps this');
});
