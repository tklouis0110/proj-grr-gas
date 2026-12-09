/**
 * 実行時スクリプト（spec §5.5）。調査の雛形に付けて使う（台帳には付けない。R-09）。
 *
 * 単純トリガー（onOpen・onEdit）とメニュー「GRR」。計算には使わない（判定・%GRR・期限は
 * すべてシートの数式）。受け持つのは次の 5 つ:
 *   1. メニューを足す（開いたとき）
 *   2. 選んだ言語を当てる: セルのメモ・入力規則の案内の文・測る順番の表の文・ロケール
 *      （開いたとき・CFG_LANG を替えたとき・メニュー「言語を当て直す」）
 *   3. 測る順番を作る（メニュー。Order に値で書く。R-15）
 *   4. 台帳へ転記（メニュー。シートが計算した値を読み、台帳の Ledger に 1 行。R-09・R-10）
 *   5. 報告の PDF（メニュー。Report を A4 横 1 ページで書き出すリンクを窓で出す）
 * 図には触れない（読まない・書き直さない。xbar P7c Task 7c）。日付の表示形式は 3 言語で同じ
 * （yyyy-mm-dd）なので替えない。
 * 定数は生成器が書き出す Constants.js（GRR_CONSTANTS）、計算は Logic.js（GrrLogic）。
 * どちらの名前も、関数の中でだけ読む（ファイルの読み込み順に依らない）。
 *
 * 台帳は別のスプレッドシートなので @OnlyCurrentDoc を付けない。権限は appsscript.json の
 * oauthScopes（spreadsheets・script.container.ui）。メニューの初回は利用者の承認が要る（R-16）。
 */

// 測る順番の乱数の種（今の時刻のミリ秒をこの数で割った余り。Order の B6 に残す）
var GRR_SEED_MODULUS = 1000000000;
// 報告の PDF の窓の大きさ（ピクセル）
var GRR_PDF_DIALOG = { width: 460, height: 90 };

function onOpen() {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  grrSafely_('メニュー', function () {
    grrAddMenu_(book);
  });
  grrSafely_('言語', function () {
    grrApplyLanguage_(book, false);
  });
}

function onEdit(event) {
  var book = (event && event.source) || SpreadsheetApp.getActiveSpreadsheet();
  var range = event && event.range ? event.range : null;
  if (!range || !grrTouchesLanguage_(range)) {
    return;
  }
  var same = false;
  grrSafely_('言語のセル', function () {
    same = grrRestoreLanguageCell_(book, event);
  });
  if (!same) {
    grrSafely_('言語', function () {
      grrApplyLanguage_(book, true);
    });
  }
}

/** メニュー「言語を当て直す」。 */
function grrReapplyLanguage() {
  grrApplyLanguage_(SpreadsheetApp.getActiveSpreadsheet(), true);
}

/**
 * 1 つが失敗しても、ほかを止めない。失敗は実行のログに残す（画面には出さない）。
 * 済んだら true、失敗したら false。
 */
function grrSafely_(label, work) {
  try {
    work();
    return true;
  } catch (error) {
    console.error('GRR: ' + label + 'で失敗しました: ' + error);
    return false;
  }
}

// --- 言語のセル ------------------------------------------------------------

function grrLanguageValue_(book) {
  var config = book.getSheetByName(GRR_CONSTANTS.sheets.config);
  return config ? config.getRange(GRR_CONSTANTS.languageCell).getValue() : '';
}

/** 選んだ言語（リストの外・空は日本語）。 */
function grrSelectedLanguage_(book) {
  return GrrLogic.languageOf(grrLanguageValue_(book), GRR_CONSTANTS.languages);
}

/** メニューと窓の文（選んだ言語）。 */
function grrText_(book, key) {
  var index = GRR_CONSTANTS.languages.indexOf(grrSelectedLanguage_(book));
  return GRR_CONSTANTS.ui[key][index];
}

function grrTouchesLanguage_(range) {
  var sheet = range.getSheet();
  var cell = sheet.getRange(GRR_CONSTANTS.languageCell);
  return (
    sheet.getName() === GRR_CONSTANTS.sheets.config &&
    range.getRow() <= cell.getRow() &&
    cell.getRow() <= range.getLastRow() &&
    range.getColumn() <= cell.getColumn() &&
    cell.getColumn() <= range.getLastColumn()
  );
}

/**
 * 言語のセルの値が 3 言語のどれでもないとき（プルダウンのセルは打った文字を拒否しないことが
 * ある）、編集の前の値・最後に当てた言語・日本語の順で戻す（xbar ADR-023。ログに警告）。
 * 戻した言語が最後に当てた言語と同じなら true（当て直さない）。当たる値なら何もせず false。
 */
function grrRestoreLanguageCell_(book, event) {
  var constants = GRR_CONSTANTS;
  var config = book.getSheetByName(constants.sheets.config);
  if (!config) {
    return false;
  }
  var cell = config.getRange(constants.languageCell);
  var value = cell.getValue();
  if (GrrLogic.languageIndex(value, constants.languages) >= 0) {
    return false;
  }
  var applied = grrReadProperty_(constants.languageKey);
  var restored = GrrLogic.restoredLanguage(event ? event.oldValue : undefined, applied, constants.languages);
  cell.setValue(restored);
  console.warn('GRR: 言語のセルの「' + value + '」は 3 言語のどれでもないので「' + restored + '」に戻しました');
  return applied === GrrLogic.languageOf(restored, constants.languages);
}

// --- 1. メニュー ------------------------------------------------------------

function grrAddMenu_(book) {
  SpreadsheetApp.getUi()
    .createMenu(grrText_(book, 'menu.title'))
    .addItem(grrText_(book, 'menu.order'), 'grrMakeOrder')
    .addItem(grrText_(book, 'menu.transfer'), 'grrTransfer')
    .addItem(grrText_(book, 'menu.pdf'), 'grrShowPdf')
    .addSeparator()
    .addItem(grrText_(book, 'menu.language'), 'grrReapplyLanguage')
    .addToUi();
}

// --- 2. 選んだ言語 -----------------------------------------------------------

function grrReadProperty_(key) {
  try {
    return PropertiesService.getDocumentProperties().getProperty(key);
  } catch (error) {
    return null;
  }
}

function grrWriteProperty_(key, value) {
  try {
    var properties = PropertiesService.getDocumentProperties();
    if (value === null) {
      properties.deleteProperty(key);
    } else {
      properties.setProperty(key, value);
    }
  } catch (error) {
    // 覚えられなくても、次に開いたときに当て直す（同じ文は書かない）。
  }
}

/**
 * 選んだ言語を当てる（xbar ADR-019 の仕組み）: セルのメモ・入力規則の案内の文・測る順番の表の文・
 * ロケール。force でなく、最後に当てた言語（ファイルのプロパティ）が同じなら何もしない。
 * 当て始めに覚えた言語を消し、先に全部を読んでから書く。どれかが失敗しても残りを続け、全部済んで、
 * 言語のセルがまだ同じ言語のときだけ覚える（そうでなければ次に開いたときに当て直す）。
 */
function grrApplyLanguage_(book, force) {
  var constants = GRR_CONSTANTS;
  var language = grrSelectedLanguage_(book);
  if (!force && grrReadProperty_(constants.languageKey) === language) {
    return;
  }
  grrWriteProperty_(constants.languageKey, null);
  var index = constants.languages.indexOf(language);
  var done = true;
  var plans = [];
  constants.notes.forEach(function (box) {
    done =
      grrSafely_('メモ（' + box.sheet + '）', function () {
        var sheet = book.getSheetByName(box.sheet);
        if (sheet) {
          var current = sheet.getRange(box.row, box.column, box.rows, box.columns).getNotes();
          plans.push({ sheet: sheet, writes: GrrLogic.noteWrites(box, current, constants.texts, index) });
        }
      }) && done;
  });
  var helpTexts = [];
  done =
    grrSafely_('入力の案内の文', function () {
      constants.validations.forEach(function (validation) {
        var sheet = book.getSheetByName(validation.sheet);
        if (!sheet) {
          return;
        }
        var range = sheet.getRange(validation.range);
        var rule = range.getDataValidation();
        var choices = constants.texts[validation.text];
        if (rule && GrrLogic.helpTextChanges(rule.getHelpText(), choices, index)) {
          helpTexts.push({ range: range, rule: rule, text: choices[index] });
        }
      });
    }) && done;
  var labels = [];
  done =
    grrSafely_('測る順番の表の文', function () {
      var sheet = book.getSheetByName(constants.sheets.order);
      if (sheet) {
        var values = constants.orderLabels.map(function (label) {
          return sheet.getRange(label[0], label[1]).getValue();
        });
        GrrLogic.labelWrites(constants.orderLabels, values, constants.ui, index).forEach(function (write) {
          labels.push({ sheet: sheet, write: write });
        });
      }
    }) && done;
  plans.forEach(function (plan) {
    done =
      grrSafely_('メモ（' + plan.sheet.getName() + '）', function () {
        plan.writes.forEach(function (write) {
          plan.sheet.getRange(write.row, write.column).setNote(write.text);
        });
      }) && done;
  });
  done =
    grrSafely_('入力の案内の文', function () {
      helpTexts.forEach(function (help) {
        help.range.setDataValidation(help.rule.copy().setHelpText(help.text).build());
      });
    }) && done;
  done =
    grrSafely_('測る順番の表の文', function () {
      labels.forEach(function (label) {
        label.sheet.getRange(label.write.row, label.write.column).setValue(label.write.text);
      });
    }) && done;
  done =
    grrSafely_('ロケール', function () {
      var locale = constants.locales[language];
      if (book.getSpreadsheetLocale() !== locale) {
        book.setSpreadsheetLocale(locale);
        // 投げずに黙って効かない場合も、失敗として残す（覚えずに次に開いたときに当て直す）。
        var now = book.getSpreadsheetLocale();
        if (now !== locale) {
          throw new Error('ロケールが替わらない（' + now + '）');
        }
      }
    }) && done;
  var still = grrSelectedLanguage_(book) === language;
  grrWriteProperty_(constants.languageKey, done && still ? language : null);
}

// --- 3. 測る順番 ------------------------------------------------------------

/** 名前付き範囲の値（名前 → 値）。無い名前は missing に入れ、値は空と読む。 */
function grrReadNames_(book, names, missing) {
  var values = {};
  names.forEach(function (name) {
    var range = book.getRangeByName(name);
    if (!range && missing) {
      missing.push(name);
    }
    values[name] = range ? range.getValue() : '';
  });
  return values;
}

function grrAlert_(title, message) {
  var ui = SpreadsheetApp.getUi();
  ui.alert(title, message, ui.ButtonSet.OK);
}

function grrConfirm_(title, message) {
  var ui = SpreadsheetApp.getUi();
  return ui.alert(title, message, ui.ButtonSet.YES_NO) === ui.Button.YES;
}

/** メニュー「測る順番を作る」（R-15）。 */
function grrMakeOrder() {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var constants = GRR_CONSTANTS;
  var order = constants.order;
  var title = grrText_(book, 'order.title');
  try {
    var sizes = Object.keys(constants.sizes);
    var missing = [];
    var values = grrReadNames_(book, sizes.concat(constants.appraiserNames), missing);
    if (missing.length) {
      grrAlert_(title, GrrLogic.format(grrText_(book, 'order.names'), { names: missing.join(', ') }));
      return;
    }
    if (!GrrLogic.sizesOk(values, constants.sizes)) {
      grrAlert_(title, grrText_(book, 'order.config'));
      return;
    }
    var sheet = book.getSheetByName(constants.sheets.order);
    if (!sheet) {
      throw new Error('シート ' + constants.sheets.order + ' が無い');
    }
    var existing = sheet.getRange(order.firstSequenceRow, order.firstColumn).getValue();
    if (existing !== '' && !grrConfirm_(title, grrText_(book, 'order.confirm'))) {
      grrAlert_(title, grrText_(book, 'order.cancelled'));
      return;
    }
    var seed = Date.now() % GRR_SEED_MODULUS;
    var made = GrrLogic.makeOrder(values.CFG_APPRAISERS, values.CFG_PARTS, values.CFG_TRIALS, seed, order);
    var names = constants.appraiserNames.map(function (name, index) {
      var value = values[name];
      return value === '' || value === null || value === undefined ? constants.appraiserLetters[index] : String(value);
    });
    var text = {};
    constants.orderLabels.forEach(function (label) {
      text[label[2]] = grrText_(book, label[2]);
    });
    var grid = GrrLogic.orderGrid(made, seed, new Date(), names, text, order, constants.orderLabels);
    var range = sheet.getRange(
      order.seedRow,
      order.firstColumn,
      order.lastRow - order.seedRow + 1,
      order.lastColumn - order.firstColumn + 1
    );
    range.clearContent();
    range.setValues(grid);
    grrAlert_(title, grrText_(book, 'order.done'));
  } catch (error) {
    console.error('GRR: 測る順番を作れませんでした: ' + error);
    grrAlert_(title, GrrLogic.format(grrText_(book, 'error'), { error: error && error.message ? error.message : error }));
  }
}

// --- 4. 台帳へ転記 -----------------------------------------------------------

/** 転記で読む名前付き範囲（台帳の列の読み先と、止める理由を決めるもの）。 */
function grrTransferNames_() {
  var names = GRR_CONSTANTS.ledger.transferNames.slice();
  var sources = GRR_CONSTANTS.ledger.sources;
  Object.keys(sources).forEach(function (key) {
    var source = sources[key];
    if (source.charAt(0) !== '@' && names.indexOf(source) < 0) {
      names.push(source);
    }
  });
  return names;
}

/** メニュー「台帳へ転記」（spec §5.5 の 1〜5・R-10・R-23）。 */
function grrTransfer() {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var constants = GRR_CONSTANTS;
  var ledger = constants.ledger;
  var title = grrText_(book, 'transfer.title');
  try {
    var missing = [];
    var values = grrReadNames_(book, grrTransferNames_(), missing);
    if (missing.length) {
      // 名前が消えると値を空と読み、数の列を黙って空で転記してしまう
      grrAlert_(title, GrrLogic.format(grrText_(book, 'transfer.names'), { names: missing.join(', ') }));
      return;
    }
    var problem = GrrLogic.transferProblem(values, constants.verdicts, ledger);
    if (problem) {
      var report = book.getSheetByName(constants.sheets.report);
      var reason = report ? report.getRange(constants.reasonCell).getDisplayValue() : '';
      grrAlert_(title, GrrLogic.format(grrText_(book, problem), { reason: reason || values.R_VERDICT }));
      return;
    }
    var target;
    try {
      target = SpreadsheetApp.openById(GrrLogic.ledgerIdFromUrl(values.CFG_LEDGER_URL));
    } catch (error) {
      console.error('GRR: 台帳を開けませんでした: ' + error);
      grrAlert_(title, grrText_(book, 'transfer.ledger_open'));
      return;
    }
    var sheet = target.getSheetByName(ledger.sheet);
    if (!sheet) {
      grrAlert_(title, grrText_(book, 'transfer.ledger_sheet'));
      return;
    }
    // 古い版の雛形と列の違う台帳に書くと、値が黙って別の列に入る
    var columns = sheet.getLastColumn();
    if (columns !== ledger.columns.length) {
      grrAlert_(title, GrrLogic.format(grrText_(book, 'transfer.ledger_columns'), { found: columns, wanted: ledger.columns.length }));
      return;
    }
    // 日付は時刻で書くので、タイムゾーンが違うと台帳で 1 日ずれる
    var zones = { study: book.getSpreadsheetTimeZone(), ledger: target.getSpreadsheetTimeZone() };
    if (zones.study !== zones.ledger) {
      grrAlert_(title, GrrLogic.format(grrText_(book, 'transfer.timezone'), zones));
      return;
    }
    var last = sheet.getLastRow();
    var ids = last >= ledger.firstRow ? sheet.getRange(ledger.firstRow, ledger.idColumn, last - ledger.firstRow + 1, 1).getValues() : [];
    var row = GrrLogic.findStudyRow(ids, book.getId(), ledger.firstRow);
    var next = GrrLogic.nextRow(ids, ledger.firstRow);
    if (row) {
      var existing = sheet.getRange(row, 1, 1, ledger.columns.length);
      if (!GrrLogic.sameStudy(existing.getValues()[0], values, ledger)) {
        var shown = existing.getDisplayValues()[0];
        grrAlert_(
          title,
          GrrLogic.format(grrText_(book, 'transfer.reused'), {
            row: row,
            gauge: shown[ledger.columns.indexOf('gauge_id')],
            date: shown[ledger.columns.indexOf('study_date')],
          })
        );
        return;
      }
      if (!grrConfirm_(title, GrrLogic.format(grrText_(book, 'transfer.confirm'), { row: row }))) {
        grrAlert_(title, grrText_(book, 'transfer.cancelled'));
        return;
      }
    } else {
      row = next;
      // 後直しは Ledger を 2,001 行にした。シートの外には書けない（本物は範囲の誤りで投げる）
      if (row > sheet.getMaxRows()) {
        grrAlert_(title, GrrLogic.format(grrText_(book, 'transfer.full'), { rows: sheet.getMaxRows() }));
        return;
      }
    }
    var line = GrrLogic.buildLedgerRow(
      values,
      ledger,
      { now: new Date(), url: book.getUrl(), id: book.getId() },
      { methods: constants.methods, bases: constants.bases }
    );
    // 計測器の番号は文字のまま（R-19）。後直しが書式を写したのは 2,001 行までなので、毎回置く。
    ledger.textFormatColumns.forEach(function (key) {
      sheet.getRange(row, ledger.columns.indexOf(key) + 1).setNumberFormat('@');
    });
    sheet.getRange(row, 1, 1, line.length).setValues([line]);
    SpreadsheetApp.flush();
    // 同時に転記した人と同じ行を取っていないか、書いた行を読み直して確かめる
    if (String(sheet.getRange(row, ledger.idColumn).getValue()) !== String(book.getId())) {
      grrAlert_(title, GrrLogic.format(grrText_(book, 'transfer.collision'), { row: row }));
      return;
    }
    var count = Math.max(next - 1, row) - ledger.firstRow + 1;
    var message = GrrLogic.format(grrText_(book, 'transfer.done'), { row: row });
    var notice = GrrLogic.ledgerNotice(count, ledger);
    if (notice) {
      message += '\n\n' + GrrLogic.format(grrText_(book, notice), { count: count });
    }
    grrAlert_(title, message);
  } catch (error) {
    console.error('GRR: 転記できませんでした: ' + error);
    grrAlert_(title, GrrLogic.format(grrText_(book, 'error'), { error: error && error.message ? error.message : error }));
  }
}

// --- 5. 報告の PDF ------------------------------------------------------------

/** メニュー「報告の PDF」。Report を A4 横 1 ページで書き出すリンクを窓で出す。 */
function grrShowPdf() {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var constants = GRR_CONSTANTS;
  var title = grrText_(book, 'pdf.title');
  try {
    var report = book.getSheetByName(constants.sheets.report);
    if (!report) {
      throw new Error('シート ' + constants.sheets.report + ' が無い');
    }
    var url = GrrLogic.fillTemplate(constants.pdf, book.getId(), report.getSheetId());
    var html = HtmlService.createHtmlOutput(GrrLogic.pdfHtml(url, grrText_(book, 'pdf.link')))
      .setWidth(GRR_PDF_DIALOG.width)
      .setHeight(GRR_PDF_DIALOG.height);
    SpreadsheetApp.getUi().showModalDialog(html, title);
  } catch (error) {
    console.error('GRR: 報告の PDF を出せませんでした: ' + error);
    grrAlert_(title, GrrLogic.format(grrText_(book, 'error'), { error: error && error.message ? error.message : error }));
  }
}
