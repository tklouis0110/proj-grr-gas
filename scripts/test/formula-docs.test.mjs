// v4.5: the template's source docs keep one place per element (PROCESS §6.7); CLAUDE holds element 5 only.
// Run from the template root: node --test "scripts/test/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('the template CLAUDE holds element 5 only: no scope, coding, order or one-liner lines that live elsewhere (v4.5)', () => {
  const c = read('CLAUDE.md');
  for (const w of ['要素 5「振る舞いと判定」の正本（PROCESS §6.7）', '## モジュール仕様', '業務ルール・計算:', '期待出力:', '画面ごとの表示と操作:', 'ARCHITECTURE「モジュール構成と責務」'])
    assert(c.includes(w), w);
  for (const w of ['一次ソース', 'ドメイン非依存の原則', '## 実装上の注意', '## 制約事項', '## 実装順序', '差分だけ書く', '- 入力:', '- 出力:', '- 責務:', '- 判定:', 'このソフトウェアが何をするか', 'トレースバック'])
    assert(!c.includes(w), w);
});

test('ARCHITECTURE, MASTER, PATTERNS and GLOSSARY keep one place per element (v4.5)', () => {
  const a = read('ARCHITECTURE.md');
  for (const w of ['本書は要素 3・4・6・7 の正本', '扱いは [PATTERNS.md](./PATTERNS.md) §5', 'コードでの守り方（秘密情報・エラーの出し方・パラメータ化クエリ）は [PATTERNS.md](./PATTERNS.md) §4・§5', '語の意味は GLOSSARY'])
    assert(a.includes(w), w);
  for (const w of ['#FAF9F5', '矛盾時は CLAUDE.md 優先', 'トレースバック非表示', '一次ソース']) assert(!a.includes(w), w);
  const m = read('MASTER.md');
  for (const w of ['| specs/*-brief.md | 依頼の用紙（PROCESS §6.7） | **派生物** | — |', '正本かオーナーの依頼から作られ', '「要素: なし」', '| specs/ |',
    '実行環境・外部依存: ARCHITECTURE「技術スタック」「非機能・運用上の制約」', '| 振る舞いと判定（要素 5。PROCESS §6.7） |'])
    assert(m.includes(w), w);
  for (const w of ['- 実行環境: [...]', '実装仕様（一次ソース）']) assert(!m.includes(w), w);
  assert(m.includes('正本の外の文書を初めて書き戻し先にするとき'), 'MASTER first-fold-back rule');
  assert(read('PATTERNS.md').includes('未設定時は明確なエラーにする'));
  const g = read('GLOSSARY.md');
  for (const w of ['語の意味だけを書く', '| 設計の式 / 要素 |', '| 依頼の用紙 |', '| 書き戻し |', '| 変更の種類 |']) assert(g.includes(w), w);
});
