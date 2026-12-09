// 実行時スクリプト（gas/）のエミュレータ（spec §5.6。xbar-r-gas 3c686de の tools/gas_emulator.js を
// 写して直した）。
//
// 単純トリガーとメニューは API の書き込みと clasp からは発火しない（xbar ADR-016・R-16）。そこで、
// 実際の gas/Constants.js・Logic.js・Code.js を、状態の JSON を持つ偽の SpreadsheetApp の上で動かし、
// 受けた書き込みと、書いた後の状態を JSON で出す。Node のテスト（gas/tests/code.test.js）と、
// 言語の受入（tests/test_gas_language.py）が同じ偽物を使う。
//
//   node tools/gas_emulator.js <state.json> <出来事> <out.json> [--value <言語のセルの値>]
//        [--old <編集の前の値>] [--answers YES,NO,…]
//   出来事: open ／ edit-language ／ menu:<関数の名前>（grrMakeOrder・grrTransfer・grrShowPdf・grrReapplyLanguage）
//
// 確かめるのは「スクリプトがどのセルに何を書くか・どの窓を出すか」まで。Apps Script の呼び出しが
// 画面で同じ結果になるか（setNote・copy().setHelpText()・setSpreadsheetLocale・承認の窓・メニュー）は、
// 完成の報告のチェックリスト（H）。
//
// 状態の形（JSON）:
//   {spreadsheetId, url, timeZone, locale, now: ISO の日時, properties: {キー: 値},
//    names: {名前: "シート!A1"}, sheets: {シート名: シート},
//    ledgers: {ID: {denied?: true, sheets: {シート名: シート}}}}
//   シート: {sheetId, maxRows（既定 1000）, cells: {"行,列": 値}, display: {"行,列": 表示の文},
//           notes: {"行,列": 文}, validations: {"A1 の範囲": {helpText}}, formats: {"行,列": 表示形式}}
//   台帳（ledgers の値）は timeZone も持てる（無ければ調査ファイルと同じ）。
//
// 本物の癖を写すもの: 表示形式が @ でないセルに数字だけの文字（「001」）を書くと数になる（P2b の
// TEXT_PROBE で Google が G1001 の「001」を 1 にした）。先頭の ' は文字の印として落とし、残りを文字の
// まま持つ。シートの行数（maxRows）の外の範囲は投げる。
//   日付の値は {"$date": "ISO の日時"} と書く（読むと Date、書いた Date も同じ形で出す）。
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const GAS = path.join(__dirname, '..', 'gas');
const FILES = ['Constants.js', 'Logic.js', 'Code.js'];

function columnOf(letters) {
  return letters.split('').reduce((sum, c) => sum * 26 + c.charCodeAt(0) - 64, 0);
}

function parseA1(a1) {
  const match = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(a1);
  if (!match) {
    throw new Error(`番地を読めない: ${a1}`);
  }
  const column = columnOf(match[1]);
  const row = Number(match[2]);
  return {
    row,
    column,
    lastRow: match[4] ? Number(match[4]) : row,
    lastColumn: match[3] ? columnOf(match[3]) : column,
  };
}

function isDate(value) {
  return Object.prototype.toString.call(value) === '[object Date]';
}

function revive(value) {
  return value && typeof value === 'object' && '$date' in value ? new Date(value.$date) : value;
}

function dump(value) {
  return isDate(value) ? { $date: value.toISOString() } : value;
}

function dumpMap(map) {
  return Object.fromEntries([...map].map(([key, value]) => [key, dump(value)]));
}

function rule(helpText) {
  return {
    getHelpText: () => helpText,
    copy() {
      const draft = { helpText };
      const builder = {
        setHelpText(text) {
          draft.helpText = text;
          return builder;
        },
        build: () => ({ emulatedHelpText: draft.helpText }),
      };
      return builder;
    },
  };
}

/** 偽のスプレッドシート（book）。writes に書き込みを、label でどのファイルかを残す。 */
function fakeBook(data, label, writes, extra) {
  const sheets = new Map();
  const states = {};
  for (const [name, sheetData] of Object.entries(data.sheets || {})) {
    const cells = new Map(Object.entries(sheetData.cells || {}).map(([k, v]) => [k, revive(v)]));
    const display = new Map(Object.entries(sheetData.display || {}));
    const notes = new Map(Object.entries(sheetData.notes || {}));
    const formats = new Map(Object.entries(sheetData.formats || {}));
    const validations = Object.assign({}, sheetData.validations || {});
    states[name] = { sheetData, cells, display, notes, formats, validations };
    const valueAt = (key) => (cells.has(key) ? cells.get(key) : '');
    // getDisplayValues の表示: display に無ければ、日付は yyyy-mm-dd、ほかは値の文字
    const displayAt = (key) => {
      if (display.has(key)) {
        return display.get(key);
      }
      const value = valueAt(key);
      return isDate(value) ? value.toISOString().slice(0, 10) : String(value);
    };
    const maxRows = sheetData.maxRows || 1000;
    // 値のある最後の行（part 0）・列（part 1）。無ければ 0
    const lastFilled = (part) => {
      let last = 0;
      for (const [key, value] of cells) {
        if (value !== '' && value !== null && value !== undefined) {
          last = Math.max(last, Number(key.split(',')[part]));
        }
      }
      return last;
    };
    // 本物（USER_ENTERED と同じ読み）: @ でないセルの数字だけの文字は数になる
    const stored = (key, value) => {
      if (typeof value === 'string' && value.charAt(0) === "'") {
        return value.slice(1);
      }
      return typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value) && formats.get(key) !== '@' ? Number(value) : value;
    };
    const sheet = {
      getName: () => name,
      getSheetId: () => sheetData.sheetId,
      getCharts() {
        throw new Error(`図を読んだ（スクリプトは図に触れないはず。エミュレータ）: ${name}`);
      },
      getMaxRows: () => maxRows,
      getLastColumn: () => lastFilled(1),
      getLastRow: () => lastFilled(0),
      getRange(row, column, rows, columns) {
        let area;
        let a1 = null;
        if (typeof row === 'string') {
          a1 = row;
          area = parseA1(a1);
        } else {
          area = { row, column, lastRow: row + (rows || 1) - 1, lastColumn: column + (columns || 1) - 1 };
        }
        const where = a1 || `R${area.row}C${area.column}:R${area.lastRow}C${area.lastColumn}`;
        if (area.lastRow > maxRows) {
          throw new Error(`範囲がシートの外（エミュレータ。行 ${maxRows} まで）: ${name}!${where}`);
        }
        const keys = () => {
          const out = [];
          for (let r = area.row; r <= area.lastRow; r += 1) {
            for (let c = area.column; c <= area.lastColumn; c += 1) {
              out.push(`${r},${c}`);
            }
          }
          return out;
        };
        const grid = (read) => {
          const out = [];
          for (let r = area.row; r <= area.lastRow; r += 1) {
            const line = [];
            for (let c = area.column; c <= area.lastColumn; c += 1) {
              line.push(read(`${r},${c}`));
            }
            out.push(line);
          }
          return out;
        };
        const single = () => {
          if (area.row !== area.lastRow || area.column !== area.lastColumn) {
            throw new Error(`1 セルだけの呼び出しを範囲にした（エミュレータ）: ${name}!${where}`);
          }
          return `${area.row},${area.column}`;
        };
        return {
          getSheet: () => sheet,
          getRow: () => area.row,
          getColumn: () => area.column,
          getLastRow: () => area.lastRow,
          getLastColumn: () => area.lastColumn,
          getValue: () => valueAt(`${area.row},${area.column}`),
          getValues: () => grid(valueAt),
          getDisplayValues: () => grid(displayAt),
          getDisplayValue() {
            const key = `${area.row},${area.column}`;
            return display.has(key) ? display.get(key) : String(valueAt(key));
          },
          setValue(value) {
            const key = single();
            cells.set(key, stored(key, value));
            writes.values.push({ book: label, sheet: name, row: area.row, column: area.column, value: dump(value) });
          },
          setValues(values) {
            if (values.length !== area.lastRow - area.row + 1 || values.some((line) => line.length !== area.lastColumn - area.column + 1)) {
              throw new Error(`setValues の大きさが範囲と違う（エミュレータ）: ${name}!${where}`);
            }
            values.forEach((line, r) =>
              line.forEach((value, c) => {
                const key = `${area.row + r},${area.column + c}`;
                cells.set(key, stored(key, value));
              })
            );
            writes.grids.push({ book: label, sheet: name, row: area.row, column: area.column, values: values.map((line) => line.map(dump)) });
            if (extra && extra.afterGrid) {
              // 試験だけ: 書いた直後に別の実行が同じ行に書いたことを写す（同時の転記）
              extra.afterGrid({ sheet: name, row: area.row, cells });
            }
          },
          clearContent() {
            keys().forEach((key) => cells.delete(key));
            writes.cleared.push({ book: label, sheet: name, range: where });
          },
          getNotes: () => grid((key) => notes.get(key) || ''),
          setNote(text) {
            const key = single();
            notes.set(key, text);
            writes.notes.push({ sheet: name, row: area.row, column: area.column, text });
          },
          setNumberFormat(pattern) {
            const key = single();
            formats.set(key, pattern);
            writes.formats.push({ book: label, sheet: name, row: area.row, column: area.column, pattern });
          },
          getFormula: () => '',
          getDataValidation: () => {
            if (a1 === null || !(a1 in validations)) {
              return null;
            }
            return rule(validations[a1].helpText);
          },
          setDataValidation(built) {
            validations[a1] = { helpText: built.emulatedHelpText };
            writes.helpTexts.push({ sheet: name, range: a1, text: built.emulatedHelpText });
          },
        };
      },
    };
    sheets.set(name, sheet);
  }
  let locale = data.locale;
  const book = {
    getId: () => data.spreadsheetId,
    getUrl: () => data.url,
    getSpreadsheetTimeZone: () => data.timeZone,
    getSpreadsheetLocale: () => locale,
    setSpreadsheetLocale(value) {
      // 本物と同じく、替えた後に読むと替えた値（スクリプトは替わったかを読み直して確かめる）。
      // extra.stuckLocale なら黙って替わらない（失敗の枝を試す）。
      if (!(extra && extra.stuckLocale)) {
        locale = value;
      }
      writes.locale = value;
    },
    getSheetByName: (name) => sheets.get(name) || null,
    getRangeByName(name) {
      const target = (data.names || {})[name];
      if (!target) {
        return null;
      }
      const [sheetName, a1] = target.split('!');
      return sheets.get(sheetName).getRange(a1.replace(/\$/g, ''));
    },
  };
  const snapshot = () => {
    const out = Object.assign({}, data, { locale, sheets: {} });
    for (const [name, s] of Object.entries(states)) {
      out.sheets[name] = Object.assign({}, s.sheetData, {
        cells: dumpMap(s.cells),
        display: Object.fromEntries(s.display),
        notes: Object.fromEntries(s.notes),
        formats: Object.fromEntries(s.formats),
        validations: s.validations,
      });
    }
    return out;
  };
  return { book, snapshot };
}

/**
 * 状態の上でスクリプトを動かす。event は 'open'・'edit-language'・'menu:<関数の名前>'。
 * options: {value: 言語のセルに先に入れる値, oldValue: 編集の前の値, answers: ['YES', …]（確かめの窓の答え）,
 *           stuckLocale: ロケールが黙って替わらない, noProperties: プロパティが使えない,
 *           afterLedgerGrid: 台帳に setValues した直後に呼ぶ関数（試験だけ。同時の転記を写す）}
 * 返す: {writes, state}（state は書いた後の状態。同じ形なので次の出来事に渡せる）
 */
function emulate(state, event, options = {}) {
  const writes = {
    notes: [],
    helpTexts: [],
    locale: null,
    values: [],
    grids: [],
    cleared: [],
    formats: [],
    alerts: [],
    menus: [],
    dialogs: [],
    opened: [],
    flushes: 0,
  };
  const study = fakeBook(state, 'study', writes, options);
  const ledgers = {};
  for (const [id, data] of Object.entries(state.ledgers || {})) {
    ledgers[id] = fakeBook(Object.assign({ spreadsheetId: id, timeZone: state.timeZone }, data), id, writes, {
      afterGrid: options.afterLedgerGrid,
    });
  }
  const answers = (options.answers || []).slice();
  const properties = new Map(Object.entries(state.properties || {}));
  const errors = [];
  const warnings = [];
  const ui = {
    Button: { YES: 'YES', NO: 'NO', OK: 'OK' },
    ButtonSet: { OK: 'OK', YES_NO: 'YES_NO' },
    alert(title, message, buttons) {
      const asked = buttons === 'YES_NO';
      const answer = asked ? answers.shift() : 'OK';
      if (asked && answer === undefined) {
        throw new Error(`確かめの窓に答えが無い（エミュレータ）: ${message}`);
      }
      writes.alerts.push({ title, message, buttons, answer });
      return answer;
    },
    createMenu(name) {
      const menu = { name, items: [] };
      const builder = {
        addItem(caption, functionName) {
          menu.items.push([caption, functionName]);
          return builder;
        },
        addSeparator() {
          menu.items.push(['-', null]);
          return builder;
        },
        addToUi() {
          writes.menus.push(menu);
        },
      };
      return builder;
    },
    showModalDialog(output, title) {
      writes.dialogs.push({ title, html: output.getContent(), width: output.width, height: output.height });
    },
  };
  const context = vm.createContext({
    console: {
      error: (...args) => errors.push(args.join(' ')),
      warn: (...args) => warnings.push(args.join(' ')),
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => study.book,
      getUi: () => ui,
      flush: () => {
        writes.flushes += 1;
      },
      openById(id) {
        writes.opened.push(id);
        const found = ledgers[id];
        if (!found || state.ledgers[id].denied) {
          throw new Error(`Exception: 開けない（エミュレータ）: ${id}`);
        }
        return found.book;
      },
    },
    HtmlService: {
      createHtmlOutput(html) {
        const output = {
          width: null,
          height: null,
          getContent: () => html,
          setWidth(value) {
            output.width = value;
            return output;
          },
          setHeight(value) {
            output.height = value;
            return output;
          },
        };
        return output;
      },
    },
    PropertiesService: {
      getDocumentProperties() {
        if (options.noProperties) {
          throw new Error('プロパティが使えない（エミュレータ）');
        }
        return {
          getProperty: (key) => (properties.has(key) ? properties.get(key) : null),
          setProperty: (key, value) => properties.set(key, String(value)),
          deleteProperty: (key) => properties.delete(key),
        };
      },
    },
  });
  // 今の時刻を state.now に固定する（new Date() と Date.now()。種と転記の日時を試せるように）。
  const now = state.now ? Date.parse(state.now) : Date.parse('2026-12-09T10:00:00+07:00');
  vm.runInContext(
    `(function (fixed) {
      var Real = Date;
      function Fake() {
        if (arguments.length === 0) { return new Real(fixed); }
        return new (Function.prototype.bind.apply(Real, [null].concat([].slice.call(arguments))))();
      }
      Fake.now = function () { return fixed; };
      Fake.UTC = Real.UTC;
      Fake.parse = Real.parse;
      Fake.prototype = Real.prototype;
      Date = Fake;
    })(${now});`,
    context
  );
  for (const file of FILES) {
    vm.runInContext(fs.readFileSync(path.join(GAS, file), 'utf8'), context, { filename: file });
  }
  const constants = vm.runInContext('GRR_CONSTANTS', context);
  const config = study.book.getSheetByName(constants.sheets.config);
  if (event === 'open') {
    context.onOpen();
  } else if (event === 'edit-language') {
    const cell = config.getRange(constants.languageCell);
    if (options.value !== undefined) {
      cell.setValue(options.value);
      writes.values.pop(); // 利用者の編集は書き込みに数えない
    }
    context.onEdit({ source: study.book, range: cell, oldValue: options.oldValue });
  } else if (event.startsWith('edit:')) {
    // 言語のセル以外の編集（'edit:Config!B5' など）。値は変えずに onEdit だけを呼ぶ
    const [sheetName, a1] = event.slice(5).split('!');
    const sheet = study.book.getSheetByName(sheetName);
    context.onEdit({ source: study.book, range: sheet.getRange(a1) });
  } else if (event.startsWith('menu:')) {
    const name = event.slice(5);
    if (typeof context[name] !== 'function') {
      throw new Error(`メニューの関数が無い: ${name}`);
    }
    context[name]();
  } else {
    throw new Error(`知らない出来事: ${event}`);
  }
  if (answers.length) {
    errors.push(`使われなかった答え（エミュレータ）: ${answers.join(',')}`);
  }
  writes.errors = errors;
  writes.warnings = warnings;
  const after = study.snapshot();
  after.properties = Object.fromEntries(properties);
  if (state.ledgers) {
    after.ledgers = {};
    for (const [id, found] of Object.entries(ledgers)) {
      const snap = found.snapshot();
      delete snap.spreadsheetId;
      after.ledgers[id] = snap;
    }
  }
  return { writes, state: after };
}

function parseArgs(rest) {
  const options = {};
  for (let index = 0; index < rest.length; index += 2) {
    const flag = rest[index];
    const value = rest[index + 1];
    if (flag === '--value') {
      options.value = value;
    } else if (flag === '--old') {
      options.oldValue = value;
    } else if (flag === '--answers') {
      options.answers = value.split(',').filter(Boolean);
    } else {
      throw new Error(`知らない引数: ${flag}`);
    }
  }
  return options;
}

if (require.main === module) {
  const [statePath, event, outPath, ...rest] = process.argv.slice(2);
  if (!statePath || !event || !outPath) {
    console.error('使い方: node tools/gas_emulator.js <state.json> <出来事> <out.json> [--value 値] [--old 値] [--answers YES,NO]');
    process.exit(2);
  }
  const result = emulate(JSON.parse(fs.readFileSync(statePath, 'utf8')), event, parseArgs(rest));
  fs.writeFileSync(outPath, JSON.stringify(result, null, 2) + '\n');
  const w = result.writes;
  console.log(
    `書き込み: メモ ${w.notes.length}・案内の文 ${w.helpTexts.length}・ロケール ${w.locale || 'なし'}・値 ${w.values.length}・格子 ${w.grids.length}` +
      `・窓 ${w.alerts.length + w.dialogs.length}・ログ ${w.errors.length}` +
      (w.warnings.length ? `・警告 ${w.warnings.length}` : '')
  );
  for (const line of w.warnings) {
    console.log(`警告: ${line}`);
  }
  if (w.errors.length) {
    for (const line of w.errors) {
      console.error(line);
    }
    process.exit(1);
  }
}

module.exports = { emulate };
