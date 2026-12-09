// v4.6: PROCESS §6.7 lets English mode read the owner's English lines on the request form (B, spec 2026-10-25 §2.3), and
// PROCESS takes the v4.5 known issues C-2, C-3, C-4, C-5, C-7, C-11 and C-13 (CHANGELOG ## v4.5 既知の課題; spec §2.4).
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); assert(i >= 0, a); const j = s.indexOf(b, i + a.length); assert(j > i, b); return s.slice(i, j); };

test('PROCESS §6.7: under the English-mode mark the form gets one reading per English owner line, readings never stop, the form is committed with no question, children get corrected readings only (v4.6 B)', () => {
  const form = between(read('PROCESS.md'), '**依頼の用紙**', '**spec・plan に足すもの**');
  for (const w of ['`- 読み（AI <日付>）:`', '`英語モード: ON（用紙の判定: <コマンド>）`', '前のメッセージの印では動かない', '許可のメッセージに付く印で行う', '印が無ければ何もしない',
    '判定の規則と数は英語モードの核が持つ', 'すでに読みが続いているまとまりには足さない', '「直し」の行（読みの下にオーナーが字下げして書いた直し）には読みを付けず', '最適なプロンプトと許可の問いは付けない',
    '問いの止まり・Run 行・`Asked:` の対象にしない', '2 通りに読める所は読みで埋めず', '問いが 0 件でも、AI の行を足したら用紙だけをパスで指定して commit する',
    '原文が正で、直しは読みに勝つ', '直しのある読みと直し（組で）', '直しの無い読みと決めたことも AI の行なので渡さない'])
    assert(form.includes(w), w);
  for (const w of ['ひらがな', '2,000', '4 語', '1,500']) assert(!form.includes(w), `the rules and numbers stay in the core: ${w}`);
  assert(!form.includes('AI が足すのは各要素の末尾の `- 問い（AI <日付>）:` の行だけ'), 'AI adds questions, rulings and readings');
});

test('PROCESS §6.7: English mode checks the form after (1) and before the (4) commit, puts one reading after each block of a line that is not a correction (answers included), and returns corrections in (3) and (4) (v4.6 R1)', () => {
  const form = between(read('PROCESS.md'), '**依頼の用紙**', '**spec・plan に足すもの**');
  for (const w of ['(4) で答えを受けて commit する前も', '種類が「直し」でない行（問いの下の答えを含む）', 'まとまりの最後の行の次に、まとまりの最初の行と同じ字下げで', '(3) と (4) のチャットには'])
    assert(form.includes(w), w);
  assert(!form.includes('「本文」の行の次に'), 'no 「本文」 for a brief kind: 本文 is the owner\'s text in this section');
  assert(!between(form, '- **英語モード**', '\n').includes('「本文」'), 'the English-mode item does not use 「本文」');
});

test('PROCESS §11.5: the English-mode wait for approval is not a stop and writes no Run line; an English answer\'s Asked: comes after the approval with both texts (v4.6 R1)', () => {
  const p = read('PROCESS.md'), at = p.indexOf('### 11.5 観測の行');
  assert(at >= 0, '§11.5');
  const s = p.slice(at);   // §11.5 is the last section
  for (const w of ['英語モード（§6.7）の許可待ちは止まりに数えず、Run 行を書かない', '英語の答えの `Asked:` は承認の後に書き、英語の原文と承認された英文の両方を残す'])
    assert(s.includes(w), w);
});

test('PROCESS §6.7: form-stage rulings sit on the form, fold-back step 3 is by subject, Kill re-searches and re-checks, elements 3 and 7 say where and who wins (v4.6 C-2 C-4 C-5 C-7)', () => {
  const s = between(read('PROCESS.md'), '### 6.7 設計の式', '\n## 7.');
  for (const w of ['その要素の末尾に `- 決めたこと（AI <日付>）:` の行で書いて次の止まりで見せる', 'spec〔無ければ plan〕を書くときに、その「決めたこと」の節へ移す',
    '書き戻し先と同じ事柄の節（名前が違っても）', '書き戻しの節の新しい文を置き場で検索し（見つからなければ止まって聞く）、今の文へ書き直し、spec の `foldback:` を `不要 <G-* か ADR>` にして、手順 4 の未コミットの確かめをしてから',
    '| 3 | 戻せないもの | 識別子・スキーマ・ファイル形式・外部との約束（不可逆層）と、エンティティの関係と結合キー（データモデル）、前進・後退の手当て | ARCHITECTURE「不可逆層（L2境界）」「データモデル」 | L2 |',
    'DESIGN_TOKENS（固定の文書は変えず、変えたい所は MASTER §2 に足した文書に書き、その文書が勝つ）'])
    assert(s.includes(w), w);
  for (const w of ['（用紙には書かない。', '同じ名前の節', '手順 2〜4 と同じに', '（前者に識別子', '変えるなら MASTER §2 に文書を足す']) assert(!s.includes(w), w);
});

test('PROCESS head, §2.2, §5.3 and §11.2: the list lives in STD-K, the element-table row says where, the form range is §6.7, form-stage records sit on the form (v4.6 C-3 C-4 C-11 C-13)', () => {
  const p = read('PROCESS.md');
  for (const w of ['本書は superpowers に無い規約だけを持つ（どの規約かは DECISIONS STD-K の決定の 1 か所）。', '| spec を書かない経路で plan に置く要素の表と書き戻しの節 | plan の冒頭（並列の計画の次。§6.7） |',
    'spec・用紙（渡す範囲は §6.7）・原本', '（用紙は §6.7 の渡す範囲を brief に写して渡す）', 'spec・plan の「決めたこと」（作成中。用紙の段階は用紙。§6.7）'])
    assert(p.includes(w), w);
  for (const w of ['——判定種別・後退階層', 'plan の冒頭（Goal の後。§6.7）', '（§6.7。オーナーの本文と答えのある問いだけ）', 'のとおり本文と答えだけを brief に写して渡す']) assert(!p.includes(w), w);
});
