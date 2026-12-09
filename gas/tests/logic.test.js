// 実行時スクリプトの計算の部分（gas/Logic.js）のテスト。期待値は spec §5.2・§5.5 から手で書いた。
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const L = require('../Logic.js');
const C = require('../Constants.js');

const LANGS = ['ja', 'en', 'th'];

test('言語: 大文字小文字を区別せず当てる。リストの外・空は日本語', () => {
  assert.equal(L.languageOf('en', LANGS), 'en');
  assert.equal(L.languageOf('TH', LANGS), 'th');
  assert.equal(L.languageOf('fr', LANGS), 'ja');
  assert.equal(L.languageOf('', LANGS), 'ja');
  assert.equal(L.languageOf(null, LANGS), 'ja');
  assert.equal(L.languageIndex('En', LANGS), 1);
  assert.equal(L.languageIndex('x', LANGS), -1);
});

test('言語のセルを戻す値: 編集の前の値 → 最後に当てた言語 → 日本語', () => {
  assert.equal(L.restoredLanguage('th', 'en', LANGS), 'th');
  assert.equal(L.restoredLanguage('xx', 'en', LANGS), 'en');
  assert.equal(L.restoredLanguage(undefined, null, LANGS), 'ja');
});

test('メモ: 違う文の組み込みのメモだけを書く。利用者が書き替えたメモと同じ文は書かない', () => {
  const texts = [
    ['メモ1', 'note1', 'โน้ต1'],
    ['メモ2', 'note2', 'โน้ต2'],
    ['メモ3', 'note3', 'โน้ต3'],
  ];
  const box = { row: 4, column: 2, rows: 3, columns: 1, cells: [[4, 2, 0], [5, 2, 1], [6, 2, 2]] };
  const current = [['メモ1'], ['利用者の文'], ['']];
  assert.deepEqual(L.noteWrites(box, current, texts, 1), [
    { row: 4, column: 2, text: 'note1' },
    { row: 6, column: 2, text: 'note3' },
  ]);
  assert.deepEqual(L.noteWrites(box, [['note1'], ['note2'], ['note3']], texts, 1), []);
});

test('案内の文: 3 言語のどれかで、違うときだけ替える（空・利用者の文は触れない）', () => {
  const choices = ['案内', 'help', 'ช่วย'];
  assert.equal(L.helpTextChanges('案内', choices, 1), true);
  assert.equal(L.helpTextChanges('help', choices, 1), false);
  assert.equal(L.helpTextChanges('', choices, 1), false);
  assert.equal(L.helpTextChanges('自分の文', choices, 1), false);
});

test('測る順番の表の文: 空のセル（表が無い）と利用者の文には書かない', () => {
  const ui = { a: ['測定者', 'Appraiser', 'ผู้วัด'], b: ['回', 'Trial', 'ครั้งที่'] };
  const labels = [[8, 1, 'a'], [8, 2, 'b']];
  assert.deepEqual(L.labelWrites(labels, ['測定者', '回'], ui, 2), [
    { row: 8, column: 1, text: 'ผู้วัด' },
    { row: 8, column: 2, text: 'ครั้งที่' },
  ]);
  assert.deepEqual(L.labelWrites(labels, ['', '自分'], ui, 2), []);
});

test('文の {名前} を値に替える（知らない名前は残す）', () => {
  assert.equal(L.format('台帳の {row} 行目 {x}', { row: 12 }), '台帳の 12 行目 {x}');
});

test('台帳の URL から ID を取る（URL・ID そのまま・前後の空白）。読めなければ null', () => {
  const id = '1HlQ1giidZrPmPluFfqLcvjSzlBC2BimvFSHY1Z-EvM0';
  assert.equal(L.ledgerIdFromUrl(`https://docs.google.com/spreadsheets/d/${id}/edit#gid=0`), id);
  assert.equal(L.ledgerIdFromUrl(`  https://docs.google.com/spreadsheets/d/${id}  `), id);
  assert.equal(L.ledgerIdFromUrl(id), id);
  assert.equal(L.ledgerIdFromUrl('https://example.com/x'), null);
  assert.equal(L.ledgerIdFromUrl(''), null);
  assert.equal(L.ledgerIdFromUrl(null), null);
  assert.equal(L.ledgerIdFromUrl('short'), null);
});

function ready() {
  return {
    R_VERDICT: 'PASS',
    CFG_GAUGE_ID: '001',
    CFG_GAUGE_NAME: 'ノギス',
    CFG_STUDY_DATE: new Date('2026-12-01T00:00:00+07:00'),
    CFG_LEDGER_URL: 'https://docs.google.com/spreadsheets/d/1HlQ1giidZrPmPluFfqLcvjSzlBC2BimvFSHY1Z-EvM0/edit',
  };
}

test('転記の前に止める理由（spec §5.5 の 1）: 判定・番号・番号が文字・空白・調査日・台帳の URL の順', () => {
  const verdicts = ['PASS', 'COND', 'FAIL'];
  assert.equal(L.transferProblem(ready(), verdicts, C.ledger), null);
  assert.equal(L.transferProblem(Object.assign(ready(), { R_VERDICT: 'COND' }), verdicts, C.ledger), null);
  assert.equal(L.transferProblem(Object.assign(ready(), { R_VERDICT: 'NA' }), verdicts, C.ledger), 'transfer.verdict');
  assert.equal(L.transferProblem(Object.assign(ready(), { R_VERDICT: '#REF!' }), verdicts, C.ledger), 'transfer.verdict');
  assert.equal(L.transferProblem(Object.assign(ready(), { CFG_GAUGE_ID: '' }), verdicts, C.ledger), 'transfer.gauge_id');
  assert.equal(L.transferProblem(Object.assign(ready(), { CFG_GAUGE_ID: ' 001' }), verdicts, C.ledger), 'transfer.gauge_space');
  assert.equal(L.transferProblem(Object.assign(ready(), { CFG_GAUGE_ID: '001　' }), verdicts, C.ledger), 'transfer.gauge_space');
  assert.equal(L.transferProblem(Object.assign(ready(), { CFG_GAUGE_ID: 7 }), verdicts, C.ledger), 'transfer.gauge_text');
  assert.equal(L.transferProblem(Object.assign(ready(), { CFG_GAUGE_ID: 1 }), verdicts, C.ledger), 'transfer.gauge_text');
  assert.equal(L.transferProblem(Object.assign(ready(), { CFG_STUDY_DATE: '' }), verdicts, C.ledger), 'transfer.study_date');
  assert.equal(L.transferProblem(Object.assign(ready(), { CFG_STUDY_DATE: '2026-12-01' }), verdicts, C.ledger), 'transfer.study_date');
  assert.equal(L.transferProblem(Object.assign(ready(), { CFG_STUDY_DATE: 0 }), verdicts, C.ledger), 'transfer.study_date');
  assert.equal(L.transferProblem(Object.assign(ready(), { CFG_STUDY_DATE: 46357 }), verdicts, C.ledger), null);
  // 計測器の名前も必須（spec §5.2）。調査日は 2000〜2100 年だけ（通し番号 36526〜73415）
  assert.equal(L.transferProblem(Object.assign(ready(), { CFG_GAUGE_NAME: '' }), verdicts, C.ledger), 'transfer.gauge_name');
  assert.equal(L.transferProblem(Object.assign(ready(), { CFG_GAUGE_NAME: '  ' }), verdicts, C.ledger), 'transfer.gauge_name');
  for (const bad of [1, 2026, 20261209, 36525, 73416, new Date('1999-12-31T00:00:00+07:00'), new Date('2569-12-01T00:00:00+07:00')]) {
    assert.equal(L.transferProblem(Object.assign(ready(), { CFG_STUDY_DATE: bad }), verdicts, C.ledger), 'transfer.study_date', String(bad));
  }
  for (const good of [36526, 73415, new Date('2000-01-01T00:00:00+07:00'), new Date('2100-12-31T00:00:00+07:00')]) {
    assert.equal(L.transferProblem(Object.assign(ready(), { CFG_STUDY_DATE: good }), verdicts, C.ledger), null, String(good));
  }
  assert.equal(L.transferProblem(Object.assign(ready(), { CFG_LEDGER_URL: '' }), verdicts, C.ledger), 'transfer.ledger_url');
  assert.equal(L.transferProblem(Object.assign(ready(), { CFG_LEDGER_URL: 'x' }), verdicts, C.ledger), 'transfer.ledger_url');
});

test('台帳の行: spec §5.2 の 27 列の順。数は丸めず、無ければ空。番号は文字。方式と分母はリストの値だけ', () => {
  const now = new Date('2026-12-09T10:00:00+07:00');
  const study = new Date('2026-12-01T00:00:00+07:00');
  const due = new Date('2027-12-01T00:00:00+07:00');
  const values = {
    CFG_STUDY_DATE: study,
    CFG_GAUGE_ID: '001',
    CFG_GAUGE_NAME: 'ノギス',
    CFG_CHAR: '外径',
    CFG_UNIT: 'mm',
    CFG_LSL: 9,
    CFG_USL: '',
    CFG_APPRAISERS: 3,
    CFG_PARTS: 10,
    CFG_TRIALS: 3,
    CFG_METHOD: 'ANOVA',
    CFG_BASIS: 'TV',
    R_EV_PCT: 12.345678901234,
    R_AV_PCT: 0,
    R_GRR_PCT: 15.5,
    R_PV_PCT: 98.7,
    R_NDC: 8,
    R_GRR_TOL_PCT: '',
    R_GRR_PCT_AR: 16.1,
    R_GRR_PCT_ANOVA: 15.5,
    R_VERDICT: 'COND',
    R_R_OUT: 0,
    CFG_PERFORMED_BY: '品質',
    R_DUE_DATE: due,
  };
  const row = L.buildLedgerRow(values, C.ledger, { now, url: 'https://x/y', id: 'ID123' }, { methods: C.methods, bases: C.bases });
  assert.deepEqual(row, [
    now, study, '001', 'ノギス', '外径', 'mm', 9, '', 3, 10, 3, 'ANOVA', 'TV',
    12.345678901234, 0, 15.5, 98.7, 8, '', 16.1, 15.5, 'COND', 0, '品質', due, 'https://x/y', 'ID123',
  ]);
  assert.equal(row.length, 27);
  const odd = L.buildLedgerRow(
    Object.assign({}, values, { CFG_METHOD: 'anova', CFG_GAUGE_ID: 1, R_NDC: '—', R_DUE_DATE: 46357, CFG_STUDY_DATE: '', CFG_PERFORMED_BY: null }),
    C.ledger,
    { now, url: 'u', id: 'i' },
    { methods: C.methods, bases: C.bases }
  );
  assert.equal(odd[11], '');
  assert.equal(odd[2], '1');
  assert.equal(odd[17], '');
  assert.equal(odd[24], 46357); // 期限が通し番号で読めたときは、そのまま書く（台帳の列が日付の形式）
  assert.equal(odd[1], '');
  assert.equal(odd[23], '');
});

test('「=」と「\'」で始まる文字の列は先頭に \' を置く（式にしない・\' を落とさない）。ほかの記号は触れない', () => {
  const values = { CFG_GAUGE_ID: '=IMPORTRANGE(1)', CFG_GAUGE_NAME: '+5', CFG_CHAR: '-外径', CFG_UNIT: "'mm", CFG_PERFORMED_BY: '品質' };
  const row = L.buildLedgerRow(values, C.ledger, { now: new Date(), url: 'u', id: 'i' }, { methods: C.methods, bases: C.bases });
  assert.deepEqual(row.slice(2, 6), ["'=IMPORTRANGE(1)", '+5', '-外径', "''mm"]);
  assert.equal(row[23], '品質');
});

test('足す行: study_id の列の最後の空でない行の次（ほかの列だけの行には引きずられない）', () => {
  assert.equal(L.nextRow([], 2), 2);
  assert.equal(L.nextRow([['A'], ['B'], [''], ['']], 2), 4);
  assert.equal(L.nextRow([[''], ['']], 2), 2);
  assert.equal(L.nextRow([['A'], [''], ['C']], 2), 5);
});

test('同じ計測器・同じ調査日の行か（使い回したファイルの前の調査を書き直さない）', () => {
  const at = (key) => C.ledger.columns.indexOf(key);
  const day = new Date('2026-12-01T00:00:00+07:00');
  const row = Array(27).fill('');
  row[at('gauge_id')] = '001';
  row[at('study_date')] = new Date(day.getTime());
  assert.equal(L.sameStudy(row, { CFG_GAUGE_ID: '001', CFG_STUDY_DATE: day }, C.ledger), true);
  assert.equal(L.sameStudy(row, { CFG_GAUGE_ID: '002', CFG_STUDY_DATE: day }, C.ledger), false);
  assert.equal(L.sameStudy(row, { CFG_GAUGE_ID: '001', CFG_STUDY_DATE: new Date('2027-12-01T00:00:00+07:00') }, C.ledger), false);
  row[at('study_date')] = 46357;
  assert.equal(L.sameStudy(row, { CFG_GAUGE_ID: '001', CFG_STUDY_DATE: 46357 }, C.ledger), true);
  // 数を書いて Date で読み戻した組（Config の日付の形式が外れた・台帳は日付の形式）。46357 = 2026-12-01
  row[at('study_date')] = new Date('2026-12-01T00:00:00+07:00');
  assert.equal(L.sameStudy(row, { CFG_GAUGE_ID: '001', CFG_STUDY_DATE: 46357 }, C.ledger), true);
  assert.equal(L.sameStudy(row, { CFG_GAUGE_ID: '001', CFG_STUDY_DATE: 46358 }, C.ledger), false);
  row[at('study_date')] = new Date('2026-12-01T00:00:00-05:00');
  assert.equal(L.sameStudy(row, { CFG_GAUGE_ID: '001', CFG_STUDY_DATE: 46357 }, C.ledger), true);
});

test('同じ調査の行を探す: study_id の列で最初に当たる行。空の ID は当てない', () => {
  const column = [['A'], [''], ['B'], ['B']];
  assert.equal(L.findStudyRow(column, 'B', 2), 4);
  assert.equal(L.findStudyRow(column, 'Z', 2), 0);
  assert.equal(L.findStudyRow(column, '', 2), 0);
  assert.equal(L.findStudyRow([], 'A', 2), 0);
});

test('台帳の行の数の知らせ（R-23）: 950 行から近い、1,000 行を超えたら Latest に出ない', () => {
  assert.equal(L.ledgerNotice(949, C.ledger), null);
  assert.equal(L.ledgerNotice(950, C.ledger), 'transfer.near');
  assert.equal(L.ledgerNotice(1000, C.ledger), 'transfer.near');
  assert.equal(L.ledgerNotice(1001, C.ledger), 'transfer.over');
});

test('乱数: 同じ種なら同じ並び、違う種なら違う並び（0 以上 1 未満）', () => {
  const a = L.random(42);
  const b = L.random(42);
  const first = [a(), a(), a()];
  assert.deepEqual([b(), b(), b()], first);
  assert.ok(first.every((x) => x >= 0 && x < 1));
  const c = L.random(43);
  assert.notDeepEqual([c(), c(), c()], first);
});

test('並べ替え: 元の配列を変えず、同じ要素の並べ替えを返す', () => {
  const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const out = L.shuffle(items, L.random(7));
  assert.deepEqual(items, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(out.slice().sort((x, y) => x - y), items);
  assert.notDeepEqual(out, items);
});

test('測る順番: 部品ごとに重ならない 3 桁の盲検の番号、測定者 × 回 ごとに部品の並べ替え', () => {
  for (const [a, n, r] of [[3, 10, 3], [2, 5, 2], [3, 7, 2]]) {
    const made = L.makeOrder(a, n, r, 12345, C.order);
    assert.equal(made.blind.length, n);
    assert.equal(new Set(made.blind).size, n);
    assert.ok(made.blind.every((x) => Number.isInteger(x) && x >= 100 && x <= 999));
    assert.equal(made.sequences.length, a * r);
    made.sequences.forEach((s, index) => {
      assert.equal(s.appraiser, Math.floor(index / r) + 1);
      assert.equal(s.trial, (index % r) + 1);
      assert.deepEqual(s.parts.slice().sort((x, y) => x - y), Array.from({ length: n }, (_, i) => i + 1));
    });
  }
  assert.deepEqual(L.makeOrder(3, 10, 3, 9, C.order), L.makeOrder(3, 10, 3, 9, C.order));
  assert.notDeepEqual(L.makeOrder(3, 10, 3, 9, C.order), L.makeOrder(3, 10, 3, 10, C.order));
});

test('測る順番の格子: 種・見出し・測定者 × 回 の行（盲検の番号を測る順に）・対応表', () => {
  const made = { blind: [501, 777, 123, 456, 900], sequences: [
    { appraiser: 1, trial: 1, parts: [3, 1, 5, 2, 4] },
    { appraiser: 2, trial: 1, parts: [5, 4, 3, 2, 1] },
  ] };
  const text = {
    'order.seed': 'S', 'order.created': 'T', 'order.appraiser': 'A', 'order.trial': 'R',
    'order.sequence': 'Q', 'order.blind': 'B', 'order.part': 'P', 'order.caution': 'X',
  };
  const created = new Date('2026-12-09T10:00:00+07:00');
  const grid = L.orderGrid(made, 99, created, ['山田', 'B', 'C'], text, C.order, C.orderLabels);
  assert.equal(grid.length, 24); // 行 6〜29
  assert.ok(grid.every((line) => line.length === 12)); // A〜L
  const at = (row, column) => grid[row - 6][column - 1];
  assert.deepEqual([at(6, 1), at(6, 2), at(6, 3), at(6, 4)], ['S', 99, 'T', created]);
  assert.deepEqual([at(8, 1), at(8, 2), at(8, 3)], ['A', 'R', 'Q']);
  assert.deepEqual(grid[9 - 6].slice(0, 8), ['山田', 1, 123, 501, 900, 777, 456, '']);
  assert.deepEqual(grid[10 - 6].slice(0, 7), ['B', 1, 900, 456, 123, 777, 501]);
  assert.equal(at(11, 1), '');
  assert.deepEqual([at(19, 1), at(19, 2), at(19, 3)], ['B', 'P', 'X']);
  assert.deepEqual([at(20, 1), at(20, 2), at(24, 1), at(24, 2), at(25, 1)], [501, 1, 900, 5, '']);
});

test('測定者・部品・回の数: 範囲の整数だけ', () => {
  const sizes = C.sizes;
  const ok = { CFG_APPRAISERS: 3, CFG_PARTS: 10, CFG_TRIALS: 2 };
  assert.equal(L.sizesOk(ok, sizes), true);
  assert.equal(L.sizesOk(Object.assign({}, ok, { CFG_PARTS: 11 }), sizes), false);
  assert.equal(L.sizesOk(Object.assign({}, ok, { CFG_TRIALS: 2.5 }), sizes), false);
  assert.equal(L.sizesOk(Object.assign({}, ok, { CFG_APPRAISERS: '3' }), sizes), false);
  assert.equal(L.sizesOk(Object.assign({}, ok, { CFG_APPRAISERS: 1 }), sizes), false);
});

test('PDF: ID とシートの ID を入れ、窓の中身はリンク 1 つ（& は &amp;）', () => {
  const url = L.fillTemplate(C.pdf, 'SHEET', 777);
  assert.ok(url.startsWith('https://docs.google.com/spreadsheets/d/SHEET/export?format=pdf&gid=777&'));
  assert.ok(url.includes('range=A1%3AL68') && url.includes('portrait=false') && url.includes('scale=4'));
  assert.ok(!url.includes('{'));
  const html = L.pdfHtml('https://a/?x=1&y=2', 'PDF <開く>');
  assert.ok(html.includes('href="https://a/?x=1&amp;y=2"'));
  assert.ok(html.includes('target="_blank"'));
  assert.ok(html.includes('PDF &lt;開く&gt;'));
});
