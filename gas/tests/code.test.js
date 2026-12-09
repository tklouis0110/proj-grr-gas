// 実行時スクリプトのトリガーとメニューの層（gas/Code.js）のテスト。偽の SpreadsheetApp は
// tools/gas_emulator.js（言語の受入と同じ偽物）。確かめられるのは「どのセルに何を書き、どの窓を
// 出したか」まで。本物の承認の窓・メニュー・台帳への転記は H（R-16）。期待値は spec §5.2・§5.5 から
// 手で書いた（名前の番地は spec §5.2 と P1 の Config・Report の並び）。
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { emulate } = require('../../tools/gas_emulator.js');
const C = require('../Constants.js');

const LEDGER_ID = '1LedgerLedgerLedgerLedger0123456789';
const STUDY_ID = '1StudyStudyStudyStudyStudy0123456789';
const CONFIG_ROWS = {
  CFG_LANG: 4, CFG_GAUGE_ID: 5, CFG_GAUGE_NAME: 6, CFG_CHAR: 7, CFG_UNIT: 8, CFG_LSL: 9, CFG_USL: 10,
  CFG_RESOLUTION: 11, CFG_APPRAISERS: 12, CFG_PARTS: 13, CFG_TRIALS: 14, CFG_NAME_A: 15, CFG_NAME_B: 16,
  CFG_NAME_C: 17, CFG_STUDY_DATE: 18, CFG_PERFORMED_BY: 19, CFG_METHOD: 20, CFG_BASIS: 21, CFG_LEDGER_URL: 28,
};
const REPORT_NAMES = [
  'R_VERDICT', 'R_REASON', 'R_MISSING', 'R_METRIC', 'R_GRR_PCT', 'R_GRR_TOL_PCT', 'R_NDC', 'R_EV_PCT',
  'R_AV_PCT', 'R_PV_PCT', 'R_GRR_PCT_AR', 'R_GRR_PCT_ANOVA', 'R_R_OUT', 'R_DUE_DATE',
];
const date = (iso) => ({ $date: iso });

function baseState() {
  const names = {};
  const config = {};
  for (const [name, row] of Object.entries(CONFIG_ROWS)) {
    names[name] = `Config!$B$${row}`;
  }
  REPORT_NAMES.forEach((name, index) => {
    names[name] = `Report!$Z$${5 + index}`;
  });
  const put = (name, value) => {
    config[`${CONFIG_ROWS[name]},2`] = value;
  };
  put('CFG_LANG', 'ja');
  put('CFG_GAUGE_ID', '001');
  put('CFG_GAUGE_NAME', 'ノギス');
  put('CFG_CHAR', '外径');
  put('CFG_UNIT', 'mm');
  put('CFG_LSL', 9);
  put('CFG_USL', 13);
  put('CFG_APPRAISERS', 3);
  put('CFG_PARTS', 10);
  put('CFG_TRIALS', 3);
  put('CFG_NAME_A', '山田');
  put('CFG_STUDY_DATE', date('2026-12-01T00:00:00+07:00'));
  put('CFG_PERFORMED_BY', '品質');
  put('CFG_METHOD', 'ANOVA');
  put('CFG_BASIS', 'TV');
  put('CFG_LEDGER_URL', `https://docs.google.com/spreadsheets/d/${LEDGER_ID}/edit`);
  const report = {};
  const reportValues = {
    R_VERDICT: 'PASS', R_REASON: '', R_GRR_PCT: 8.25, R_GRR_TOL_PCT: 4.5, R_NDC: 16, R_EV_PCT: 6.1,
    R_AV_PCT: 5.5, R_PV_PCT: 99.6, R_GRR_PCT_AR: 8.9, R_GRR_PCT_ANOVA: 8.25, R_R_OUT: 1,
    R_DUE_DATE: date('2027-12-01T00:00:00+07:00'),
  };
  REPORT_NAMES.forEach((name, index) => {
    if (name in reportValues) {
      report[`${5 + index},26`] = reportValues[name];
    }
  });
  return {
    spreadsheetId: STUDY_ID,
    url: `https://docs.google.com/spreadsheets/d/${STUDY_ID}/edit`,
    timeZone: 'Asia/Bangkok',
    locale: 'ja_JP',
    now: '2026-12-09T10:00:00+07:00',
    properties: {},
    names,
    sheets: {
      Config: { sheetId: 0, cells: config },
      Order: { sheetId: 5, cells: {} },
      Report: { sheetId: 7, cells: report, display: { '10,4': '' } },
    },
    // 台帳の Ledger は後直しの後の 2,001 行（R-27）
    ledgers: { [LEDGER_ID]: { sheets: { Ledger: { sheetId: 0, maxRows: 2001, cells: { '1,1': '転記した日時', '1,27': 'study_id' } } } } },
  };
}

function ledgerRow(state, row) {
  const cells = state.ledgers[LEDGER_ID].sheets.Ledger.cells;
  return Array.from({ length: 27 }, (_, index) => {
    const value = cells[`${row},${index + 1}`];
    return value === undefined ? '' : value;
  });
}

// --- 開いたとき・メニュー -----------------------------------------------------

test('開いたとき: 選んだ言語でメニュー「GRR」を足す（4 項目と区切り。関数の名前は Code.js にある）', () => {
  const { writes } = emulate(baseState(), 'open');
  assert.equal(writes.menus.length, 1);
  assert.deepEqual(writes.menus[0], {
    name: 'GRR',
    items: [
      ['測る順番を作る', 'grrMakeOrder'],
      ['台帳へ転記', 'grrTransfer'],
      ['報告の PDF', 'grrShowPdf'],
      ['-', null],
      ['言語を当て直す', 'grrReapplyLanguage'],
    ],
  });
  const code = fs.readFileSync(path.join(__dirname, '..', 'Code.js'), 'utf8');
  for (const [, name] of writes.menus[0].items.filter(([, n]) => n)) {
    assert.match(code, new RegExp(`^function ${name}\\(\\)`, 'm'));
  }
  const english = baseState();
  english.sheets.Config.cells['4,2'] = 'en';
  assert.equal(emulate(english, 'open').writes.menus[0].items[1][0], 'Transfer to ledger');
});

test('開いたとき: 当てた言語が同じなら言語を当てない。違えば当てて覚える', () => {
  const state = baseState();
  state.properties[C.languageKey] = 'ja';
  assert.equal(emulate(state, 'open').writes.locale, null);
  state.sheets.Config.cells['4,2'] = 'th';
  const { writes, state: after } = emulate(state, 'open');
  assert.equal(writes.locale, 'th_TH');
  assert.equal(after.properties[C.languageKey], 'th');
  assert.equal(after.locale, 'th_TH');
});

// --- 言語 --------------------------------------------------------------------

function languageState() {
  const state = baseState();
  // 組み込みのメモ 2 つ（日本語）と利用者のメモ 1 つ、案内の文の規則 1 つ（日本語）
  const box = C.notes.find((b) => b.sheet === 'Config');
  const [first, second] = box.cells;
  state.sheets.Config.notes = {
    [`${first[0]},${first[1]}`]: C.texts[first[2]][0],
    [`${second[0]},${second[1]}`]: '利用者の文',
  };
  const validation = C.validations.find((v) => v.sheet === 'Config');
  state.sheets.Config.validations = { [validation.range]: { helpText: C.texts[validation.text][0] } };
  return { state, first, second, validation };
}

test('言語のセルを替えたとき: メモ・案内の文・ロケールをその言語にし、利用者のメモには触れない', () => {
  const { state, first, second, validation } = languageState();
  const { writes, state: after } = emulate(state, 'edit-language', { value: 'en', oldValue: 'ja' });
  assert.deepEqual(writes.errors, []);
  assert.equal(after.sheets.Config.notes[`${first[0]},${first[1]}`], C.texts[first[2]][1]);
  assert.equal(after.sheets.Config.notes[`${second[0]},${second[1]}`], '利用者の文');
  assert.equal(after.sheets.Config.validations[validation.range].helpText, C.texts[validation.text][1]);
  assert.equal(after.locale, 'en_US');
  assert.equal(after.properties[C.languageKey], 'en');
  // メモの box の空の組み込みのセルも書く（box.cells の全部 - 利用者の 1 つ）
  const configCells = C.notes.find((b) => b.sheet === 'Config').cells.length;
  assert.equal(writes.notes.filter((n) => n.sheet === 'Config').length, configCells - 1);
});

test('言語のセルの隣・別のシートの同じ番地の編集では当てない。言語のセルを含む範囲なら当てる', () => {
  const state = baseState();
  state.properties[C.languageKey] = 'ja';
  state.sheets.Config.cells['4,2'] = 'th';
  for (const event of ['edit:Config!B5', 'edit:Config!A4', 'edit:Order!B4']) {
    assert.equal(emulate(state, event).writes.locale, null, event);
  }
  assert.equal(emulate(state, 'edit:Config!A3:C5').writes.locale, 'th_TH');
});

test('言語のセルがリストの外: 編集の前の値に戻し、それが当てた言語と同じなら当て直さない', () => {
  const state = baseState();
  state.properties[C.languageKey] = 'en';
  state.sheets.Config.cells['4,2'] = 'en';
  const { writes, state: after } = emulate(state, 'edit-language', { value: 'French', oldValue: 'en' });
  assert.equal(after.sheets.Config.cells['4,2'], 'en');
  assert.equal(writes.locale, null);
  assert.equal(writes.warnings.length, 1);
});

test('言語のセルがリストの外で、前の値も外: 最後に当てた言語、それも無ければ日本語に戻して当てる', () => {
  const state = baseState();
  const { state: after } = emulate(state, 'edit-language', { value: 'xx', oldValue: 'yy' });
  assert.equal(after.sheets.Config.cells['4,2'], 'ja');
  assert.equal(after.properties[C.languageKey], 'ja');
});

test('大文字の言語（EN）はリストに当たるので書き直さずに当てる', () => {
  const { writes, state: after } = emulate(baseState(), 'edit-language', { value: 'EN', oldValue: 'ja' });
  assert.equal(after.sheets.Config.cells['4,2'], 'EN');
  assert.equal(writes.locale, 'en_US');
});

test('ロケールが黙って替わらないときは失敗としてログに残し、当てた言語を覚えない', () => {
  const state = baseState();
  state.sheets.Config.cells['4,2'] = 'th';
  // stuckLocale は emulate の options。CLI には無い
  const { writes, state: after } = emulate(state, 'menu:grrReapplyLanguage', { stuckLocale: true });
  assert.equal(writes.errors.length, 1);
  assert.match(writes.errors[0], /ロケール/);
  assert.equal(after.properties[C.languageKey], undefined);
});

test('プロパティが使えなくても、言語は当てる（覚えられないだけ）', () => {
  const state = baseState();
  state.sheets.Config.cells['4,2'] = 'en';
  const { writes } = emulate(state, 'open', { noProperties: true });
  assert.equal(writes.locale, 'en_US');
  assert.deepEqual(writes.errors, []);
});

test('メニュー「言語を当て直す」: 覚えた言語が同じでも当て直す', () => {
  const { state } = languageState();
  state.properties[C.languageKey] = 'ja';
  state.sheets.Config.notes = {};
  const { writes } = emulate(state, 'menu:grrReapplyLanguage');
  assert.ok(writes.notes.length > 0);
});

test('図には触れない（言語を替えても getCharts を呼ばない）', () => {
  const code = fs.readFileSync(path.join(__dirname, '..', 'Code.js'), 'utf8');
  assert.doesNotMatch(code, /getCharts|updateChart|insertChart/);
  const { writes } = emulate(baseState(), 'edit-language', { value: 'th', oldValue: 'ja' });
  assert.deepEqual(writes.errors, []);
});

// --- 測る順番 ----------------------------------------------------------------

test('測る順番: Order の A6:L29 を消してから値で書く（種は今の時刻、測定者は名前か A・B・C）', () => {
  const { writes, state: after } = emulate(baseState(), 'menu:grrMakeOrder');
  assert.deepEqual(writes.errors, []);
  assert.deepEqual(writes.cleared, [{ book: 'study', sheet: 'Order', range: 'R6C1:R29C12' }]);
  assert.equal(writes.grids.length, 1);
  const cells = after.sheets.Order.cells;
  const seed = Date.parse('2026-12-09T10:00:00+07:00') % 1000000000;
  assert.equal(cells['6,2'], seed);
  assert.deepEqual(cells['6,4'], date('2026-12-09T03:00:00.000Z'));
  assert.equal(cells['8,1'], '測定者');
  assert.deepEqual([cells['9,1'], cells['9,2'], cells['12,1'], cells['15,1'], cells['17,2']], ['山田', 1, 'B', 'C', 3]);
  // 9 行（3 × 3）× 10 部品。盲検の番号の対応表は 10 行
  const blind = new Set();
  for (let row = 20; row <= 29; row += 1) {
    blind.add(cells[`${row},1`]);
    assert.equal(cells[`${row},2`], row - 19);
  }
  assert.equal(blind.size, 10);
  for (let row = 9; row <= 17; row += 1) {
    const line = Array.from({ length: 10 }, (_, i) => cells[`${row},${3 + i}`]);
    assert.deepEqual(new Set(line), blind);
  }
  assert.equal(writes.alerts.at(-1).message, '測る順番を Order に書きました。');
});

test('測る順番: 小さい形（2 × 5 × 2）では使わない行と列が空', () => {
  const state = baseState();
  state.sheets.Config.cells['12,2'] = 2;
  state.sheets.Config.cells['13,2'] = 5;
  state.sheets.Config.cells['14,2'] = 2;
  const { state: after } = emulate(state, 'menu:grrMakeOrder');
  const cells = after.sheets.Order.cells;
  assert.equal(cells['12,1'], 'B');
  assert.equal(cells['13,1'], '');
  assert.notEqual(cells['9,7'], '');
  assert.equal(cells['9,8'], '');
  assert.equal(cells['25,1'], '');
});

test('測る順番: もう書いてあれば確かめ、いいえなら書かない。はいなら作り直す', () => {
  const state = baseState();
  state.sheets.Order.cells['9,1'] = '山田';
  const no = emulate(state, 'menu:grrMakeOrder', { answers: ['NO'] });
  assert.equal(no.writes.grids.length, 0);
  assert.equal(no.writes.alerts.at(-1).message, '作り直しをやめました。');
  const yes = emulate(state, 'menu:grrMakeOrder', { answers: ['YES'] });
  assert.equal(yes.writes.grids.length, 1);
});

test('測る順番: 数が範囲の外なら書かずに理由を出す', () => {
  const state = baseState();
  state.sheets.Config.cells['13,2'] = 12;
  const { writes } = emulate(state, 'menu:grrMakeOrder');
  assert.equal(writes.grids.length, 0);
  assert.match(writes.alerts[0].message, /部品の数（5〜10）/);
});

test('測る順番の表の文は、言語を替えると書き直す', () => {
  const { state } = emulate(baseState(), 'menu:grrMakeOrder');
  const { state: after } = emulate(state, 'edit-language', { value: 'en', oldValue: 'ja' });
  assert.equal(after.sheets.Order.cells['8,1'], 'Appraiser');
  assert.equal(after.sheets.Order.cells['19,3'], C.ui['order.caution'][1]);
  assert.equal(after.sheets.Order.cells['9,1'], '山田');
});

// --- 台帳へ転記 ----------------------------------------------------------------

test('転記: 台帳の末尾に spec §5.2 の 27 列の行を書く（番号は @ を置いてから文字で・数は丸めない）', () => {
  const { writes, state: after } = emulate(baseState(), 'menu:grrTransfer');
  assert.deepEqual(writes.errors, []);
  assert.deepEqual(writes.opened, [LEDGER_ID]);
  // 文字の形式の列（台帳の生成器が @ にした 10 列）に @ を置いてから書く
  assert.deepEqual(
    writes.formats.map((f) => [f.row, f.column, f.pattern]),
    C.ledger.textFormatColumns.map((key) => [2, C.ledger.columns.indexOf(key) + 1, '@'])
  );
  assert.equal(writes.formats.length, 10);
  assert.deepEqual(ledgerRow(after, 2), [
    date('2026-12-09T03:00:00.000Z'),
    date('2026-11-30T17:00:00.000Z'),
    '001', 'ノギス', '外径', 'mm', 9, 13, 3, 10, 3, 'ANOVA', 'TV',
    6.1, 5.5, 8.25, 99.6, 16, 4.5, 8.9, 8.25, 'PASS', 1, '品質',
    date('2027-11-30T17:00:00.000Z'),
    `https://docs.google.com/spreadsheets/d/${STUDY_ID}/edit`,
    STUDY_ID,
  ]);
  assert.equal(writes.flushes, 1);
  assert.deepEqual(writes.alerts, [{ title: '台帳へ転記', message: '台帳の 2 行目に書きました。', buttons: 'OK', answer: 'OK' }]);
});

test('転記: 同じ調査（study_id）が台帳にあれば確かめ、はいならその行を書き直し、いいえなら変えない（R-10）', () => {
  const first = emulate(baseState(), 'menu:grrTransfer').state;
  const other = first.ledgers[LEDGER_ID].sheets.Ledger.cells;
  other['3,3'] = '002';
  other['3,27'] = 'OTHER';
  first.sheets.Report.cells['12,26'] = 12.5; // R_EV_PCT（Report!Z12）
  const no = emulate(first, 'menu:grrTransfer', { answers: ['NO'] });
  assert.match(no.writes.alerts[0].message, /台帳の 2 行目にもう転記してあります/);
  assert.equal(no.writes.grids.length, 0);
  assert.equal(no.writes.alerts[1].message, '転記をやめました。台帳は変えていません。');
  const yes = emulate(first, 'menu:grrTransfer', { answers: ['YES'] });
  assert.equal(yes.writes.grids.length, 1);
  assert.equal(yes.writes.grids[0].row, 2);
  assert.equal(ledgerRow(yes.state, 2)[13], 12.5);
  assert.equal(ledgerRow(yes.state, 3)[2], '002');
  assert.equal(yes.writes.alerts.at(-1).message, '台帳の 2 行目に書きました。');
});

test('転記: 判定が NA なら台帳を開かず、Report の理由の文を出す', () => {
  const state = baseState();
  state.sheets.Report.cells['5,26'] = 'NA';
  state.sheets.Report.display['10,4'] = '入力が不足しています: 4 セル。';
  const { writes } = emulate(state, 'menu:grrTransfer');
  assert.deepEqual(writes.opened, []);
  assert.equal(writes.alerts[0].message, '判定が出ていないので転記しません: 入力が不足しています: 4 セル。');
});

for (const [what, change, message] of [
  ['計測器の番号が空', (s) => { s.sheets.Config.cells['5,2'] = ''; }, /計測器の番号が空/],
  ['計測器の名前が空', (s) => { s.sheets.Config.cells['6,2'] = ''; }, /計測器の名前が空/],
  ['調査日が 2000〜2100 年の外（仏暦 2569 年）', (s) => { s.sheets.Config.cells['18,2'] = date('2569-12-01T00:00:00+07:00'); }, /調査日が日付でない/],
  ['計測器の番号が数（「001」を貼って 1 になった）', (s) => { s.sheets.Config.cells['5,2'] = 1; }, /文字ではありません/],
  ['転記で読む名前付き範囲が無い', (s) => { delete s.names.R_GRR_PCT; delete s.names.R_NDC; }, /名前付き範囲がないので転記しません: R_GRR_PCT, R_NDC/],
  ['台帳とタイムゾーンが違う', (s) => { s.ledgers[LEDGER_ID].timeZone = 'Asia/Tokyo'; }, /（Asia\/Bangkok）と台帳（Asia\/Tokyo）のタイムゾーンが違います/],
  ['番号の後ろに空白', (s) => { s.sheets.Config.cells['5,2'] = '001 '; }, /空白があります/],
  ['調査日が空', (s) => { delete s.sheets.Config.cells['18,2']; }, /調査日が日付でない/],
  ['台帳の URL が空', (s) => { s.sheets.Config.cells['28,2'] = ''; }, /台帳の URL が空/],
]) {
  test(`転記: ${what}なら台帳を開かずに理由を出す`, () => {
    const state = baseState();
    change(state);
    const { writes } = emulate(state, 'menu:grrTransfer');
    assert.equal(writes.grids.length, 0);
    assert.equal(writes.formats.length, 0);
    assert.match(writes.alerts[0].message, message);
    if (!/タイムゾーン/.test(what)) {
      assert.deepEqual(writes.opened, []);
    }
  });
}

test('転記: 台帳の Ledger の行が全部埋まっていたら（2,001 行）書かずに知らせる', () => {
  const state = baseState();
  state.ledgers[LEDGER_ID].sheets.Ledger.cells['2001,27'] = 'X';
  const { writes } = emulate(state, 'menu:grrTransfer');
  assert.equal(writes.grids.length, 0);
  assert.deepEqual(writes.errors, []);
  assert.match(writes.alerts[0].message, /行が足りません（2001 行）/);
});

test('転記: 期限が通し番号で読めたときも（表示形式が General の Report!Z18）そのまま書く', () => {
  const state = baseState();
  state.sheets.Report.cells['18,26'] = 46357; // R_DUE_DATE
  const { state: after } = emulate(state, 'menu:grrTransfer');
  assert.equal(ledgerRow(after, 2)[24], 46357);
});

test('偽物の癖: @ でないセルに数字だけの文字を書くと数になる（番号は @ を先に置くので文字のまま）', () => {
  const state = baseState();
  state.ledgers[LEDGER_ID].sheets.Ledger.formats = { '2,3': 'General' };
  const { state: after } = emulate(state, 'menu:grrTransfer');
  assert.equal(ledgerRow(after, 2)[2], '001');
  assert.equal(after.ledgers[LEDGER_ID].sheets.Ledger.formats['2,3'], '@');
});

test('転記: 台帳を開けない・Ledger のシートが無いなら書かずに理由を出す', () => {
  const denied = baseState();
  denied.ledgers[LEDGER_ID].denied = true;
  const a = emulate(denied, 'menu:grrTransfer');
  assert.match(a.writes.alerts[0].message, /台帳を開けません/);
  assert.equal(a.writes.errors.length, 1);
  const noSheet = baseState();
  noSheet.ledgers[LEDGER_ID].sheets = { Latest: { sheetId: 1, cells: {} } };
  const b = emulate(noSheet, 'menu:grrTransfer');
  assert.match(b.writes.alerts[0].message, /Ledger のシートがありません/);
  assert.equal(b.writes.grids.length, 0);
});

test('転記: 台帳の行が 950 行に届いたら知らせ、1,000 行を超えたら Latest に出ないと知らせる（R-23）', () => {
  const near = baseState();
  near.ledgers[LEDGER_ID].sheets.Ledger.cells['950,27'] = 'X'; // 行 2〜950 = 949 行
  const a = emulate(near, 'menu:grrTransfer');
  assert.equal(a.writes.grids[0].row, 951);
  assert.match(a.writes.alerts[0].message, /台帳の 951 行目に書きました。\n\n台帳の転記は 950 行です/);
  const over = baseState();
  over.ledgers[LEDGER_ID].sheets.Ledger.cells['1001,27'] = 'X';
  const b = emulate(over, 'menu:grrTransfer');
  assert.equal(b.writes.grids[0].row, 1002);
  assert.deepEqual(b.writes.formats[0], { book: LEDGER_ID, sheet: 'Ledger', row: 1002, column: 3, pattern: '@' });
  assert.equal(ledgerRow(b.state, 1002)[2], '001');
  assert.match(b.writes.alerts[0].message, /1,001 行|1001 行/);
  assert.match(b.writes.alerts[0].message, /Latest に出ません/);
});

test('転記: 台帳の行 1001 に study_id の無い値（後直しの確かめの「001」）があっても、足すのは study_id の次の行', () => {
  const state = baseState();
  const cells = state.ledgers[LEDGER_ID].sheets.Ledger.cells;
  cells['1001,3'] = '001';
  cells['1001,7'] = 1;
  const { writes } = emulate(state, 'menu:grrTransfer');
  assert.equal(writes.grids[0].row, 2);
  assert.equal(writes.alerts[0].message, '台帳の 2 行目に書きました。');
});

test('転記: 同じファイルを別の計測器に使い回したら、前の調査の行を書き直さずに止める（はいを押せない）', () => {
  const first = emulate(baseState(), 'menu:grrTransfer').state;
  first.sheets.Config.cells['5,2'] = '002';
  const { writes, state: after } = emulate(first, 'menu:grrTransfer');
  assert.equal(writes.grids.length, 0);
  assert.match(writes.alerts[0].message, /台帳の 2 行目は、このファイルから転記した別の調査（計測器 001・調査日 2026-11-30）/);
  assert.equal(ledgerRow(after, 2)[2], '001');
  const nextYear = emulate(baseState(), 'menu:grrTransfer').state;
  nextYear.sheets.Config.cells['18,2'] = date('2027-12-01T00:00:00+07:00');
  assert.match(emulate(nextYear, 'menu:grrTransfer').writes.alerts[0].message, /別の調査/);
});

test('転記: 台帳の Ledger の列の数が 27 でなければ書かない（古い版の雛形と新しい台帳）', () => {
  const state = baseState();
  state.ledgers[LEDGER_ID].sheets.Ledger.cells['1,28'] = '足した列';
  const { writes } = emulate(state, 'menu:grrTransfer');
  assert.equal(writes.grids.length, 0);
  assert.match(writes.alerts[0].message, /列の数が 28 で、このファイルが書く 27 列と違います/);
});

test('転記: 書いた行を読み直して別の調査の ID なら（同時の転記）知らせる', () => {
  const { writes } = emulate(baseState(), 'menu:grrTransfer', {
    afterLedgerGrid: ({ row, cells }) => cells.set(`${row},27`, 'SOMEONE_ELSE'),
  });
  assert.match(writes.alerts[0].message, /台帳の 2 行目に書いた後で読み直すと、別の調査の行でした/);
});

test('転記: 「=」で始まる計測器の名前は台帳で文字のまま（式にしない）', () => {
  const state = baseState();
  state.sheets.Config.cells['6,2'] = '=HYPERLINK("x")';
  const { state: after } = emulate(state, 'menu:grrTransfer');
  assert.equal(ledgerRow(after, 2)[3], '=HYPERLINK("x")');
});

test('転記: 判定が数式の誤りで理由の文も空なら、判定の値を窓に出す', () => {
  const state = baseState();
  state.sheets.Report.cells['5,26'] = '#REF!';
  const { writes } = emulate(state, 'menu:grrTransfer');
  assert.deepEqual(writes.opened, []);
  assert.equal(writes.alerts[0].message, '判定が出ていないので転記しません: #REF!');
});

test('測る順番: 名前付き範囲が無ければ名前を出して止める・Order が無ければ誤りの窓', () => {
  const noName = baseState();
  delete noName.names.CFG_PARTS;
  const a = emulate(noName, 'menu:grrMakeOrder');
  assert.equal(a.writes.grids.length, 0);
  assert.match(a.writes.alerts[0].message, /名前付き範囲がないので、測る順番を作りません: CFG_PARTS/);
  const noSheet = baseState();
  delete noSheet.sheets.Order;
  const b = emulate(noSheet, 'menu:grrMakeOrder');
  assert.match(b.writes.alerts[0].message, /うまくいきませんでした: シート Order が無い/);
  assert.equal(b.writes.errors.length, 1);
});

test('報告の PDF: Report が無ければ誤りの窓（生の誤りを出さない）', () => {
  const state = baseState();
  delete state.sheets.Report;
  const { writes } = emulate(state, 'menu:grrShowPdf');
  assert.equal(writes.dialogs.length, 0);
  assert.match(writes.alerts[0].message, /うまくいきませんでした: シート Report が無い/);
});

test('転記: 英語で選んでいれば窓の文も英語', () => {
  const state = baseState();
  state.sheets.Config.cells['4,2'] = 'en';
  const { writes } = emulate(state, 'menu:grrTransfer');
  assert.deepEqual(writes.alerts[0], { title: 'Transfer to ledger', message: 'Written to row 2 of the ledger.', buttons: 'OK', answer: 'OK' });
});

// --- 報告の PDF ---------------------------------------------------------------

test('報告の PDF: このファイルの ID と Report のシートの ID でリンクの窓を出す', () => {
  const { writes } = emulate(baseState(), 'menu:grrShowPdf');
  assert.equal(writes.dialogs.length, 1);
  assert.equal(writes.dialogs[0].title, '報告の PDF');
  assert.match(writes.dialogs[0].html, new RegExp(`/d/${STUDY_ID}/export\\?format=pdf&amp;gid=7&amp;range=A1%3AL68`));
  assert.match(writes.dialogs[0].html, /Report を A4 横 1 ページの PDF で開く/);
});

// --- 置き方 ------------------------------------------------------------------

test('ファイルの読み込み順に依らない（先頭で、ほかのファイルの名前を読まない）', () => {
  for (const file of ['Logic.js', 'Code.js']) {
    const text = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    const topLevel = text.split('\n').filter((line) => /^(var|const|let) /.test(line));
    for (const line of topLevel) {
      assert.doesNotMatch(line, /GRR_CONSTANTS|GrrLogic\./, `${file}: ${line}`);
    }
  }
});
