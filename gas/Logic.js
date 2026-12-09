/**
 * 実行時スクリプトの計算の部分（spec §5.5）。
 *
 * SpreadsheetApp を呼ばない。言語の選び方とメモ・案内の文の書き替え、台帳の行の組み方、
 * 台帳の URL から ID を取る所、同じ調査の行を探す所、測る順番（種つきの乱数）を作る所だけを
 * 持ち、Node のテストで確かめる。xbar-r-gas 3c686de の gas/Logic.js を写して直した。
 * ほかのファイルの名前（GRR_CONSTANTS など）は読まない（定数は引数で受け取る）。
 */
var GrrLogic = (function () {
  var DAY_MS = 86400000;
  var SERIAL_OF_1970 = 25569; // 1970-01-01 の通し番号（1899-12-30 が 0）
  var ID_PATTERN = /\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/;
  var BARE_ID = /^[A-Za-z0-9_-]{20,}$/;

  function isDate(value) {
    return Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime());
  }

  function isNumber(value) {
    return typeof value === 'number' && isFinite(value);
  }

  /**
   * 日付として書ける値: Date か、日付の通し番号（正の数）。セルの表示形式が日付でないと、
   * 本物の getValue は日付の式（EDATE など）の結果を通し番号の数で返す。台帳の日付の列は
   * 日付の表示形式を持つので、通し番号はそのまま書けば日付に見える。
   */
  function isDateLike(value) {
    return isDate(value) || (isNumber(value) && value > 0);
  }

  /**
   * 言語のセルの値 → 言語（'ja' など）。大文字と小文字は区別しない（`lang` の表の MATCH と同じ）。
   * リストの外・空は先頭の言語。
   */
  function languageOf(value, languages) {
    var index = languageIndex(value, languages);
    return languages[index < 0 ? 0 : index];
  }

  /** 言語のセルの値が当たる言語の番号（大文字と小文字は区別しない）。当たらなければ -1。 */
  function languageIndex(value, languages) {
    var wanted = String(value === null || value === undefined ? '' : value).toLowerCase();
    for (var index = 0; index < languages.length; index += 1) {
      if (String(languages[index]).toLowerCase() === wanted) {
        return index;
      }
    }
    return -1;
  }

  /**
   * 言語のセルにリストの外の値が入ったときに戻す値（xbar ADR-023）: 編集の前の値がリストに
   * 当たればそれ、でなければ最後に当てた言語、それも無ければ先頭の言語。
   */
  function restoredLanguage(oldValue, applied, languages) {
    if (languageIndex(oldValue, languages) >= 0) {
      return oldValue;
    }
    var index = languages.indexOf(applied);
    return languages[index < 0 ? 0 : index];
  }

  /**
   * 調査日として書ける値: 年が years の範囲の Date か、serials の範囲の通し番号（spec の入力規則と
   * 同じ 2000〜2100 年。入力規則を貼り付けで抜けた 20261209 や 2569 年を止める）。
   */
  function isStudyDate(value, serials, years) {
    if (isDate(value)) {
      var year = value.getFullYear();
      return year >= years[0] && year <= years[1];
    }
    return isNumber(value) && value >= serials[0] && value <= serials[1];
  }

  /** 3 言語の文の組のうち、今の文が組のどれかか（空・未定義も「組み込みのもの」と読む）。 */
  function isOurs(now, choices) {
    return now === '' || now === undefined || now === null || choices.indexOf(now) >= 0;
  }

  /**
   * メモの box と読んだメモ（2 次元。getNotes の形）から、書くべきセル（[{row, column, text}]）。
   * 文がもう同じセルと、利用者が書き替えたメモ（3 言語のどれでもない）は書かない。
   */
  function noteWrites(box, current, texts, index) {
    var writes = [];
    box.cells.forEach(function (cell) {
      var choices = texts[cell[2]];
      var wanted = choices[index];
      var line = current[cell[0] - box.row];
      var now = line ? line[cell[1] - box.column] : undefined;
      if (isOurs(now, choices) && now !== wanted) {
        writes.push({ row: cell[0], column: cell[1], text: wanted });
      }
    });
    return writes;
  }

  /**
   * 入力規則の案内の文を替えるか。今の文が 3 言語のどれかで、選んだ言語の文と違うときだけ真
   * （空の文・利用者が貼り替えた規則の文には触れない。xbar R-P7-20）。
   */
  function helpTextChanges(now, choices, index) {
    return now !== choices[index] && choices.indexOf(now) >= 0;
  }

  /**
   * 測る順番の表の文のセル（labels: [[行, 列, キー]]）と、そのセルの今の値（values[i]）から、
   * 書くべきセル。空のセル（表をまだ作っていない）と利用者が書き替えた文には書かない。
   */
  function labelWrites(labels, values, ui, index) {
    var writes = [];
    labels.forEach(function (label, position) {
      var choices = ui[label[2]];
      var now = values[position];
      if (now !== '' && now !== choices[index] && choices.indexOf(now) >= 0) {
        writes.push({ row: label[0], column: label[1], text: choices[index] });
      }
    });
    return writes;
  }

  /** 文の中の {名前} を値に替える。 */
  function format(template, values) {
    return String(template).replace(/\{([a-z_]+)\}/g, function (all, name) {
      return Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : all;
    });
  }

  /** 台帳の URL（または ID）→ スプレッドシートの ID。読めなければ null。 */
  function ledgerIdFromUrl(text) {
    var value = String(text === null || text === undefined ? '' : text).trim();
    var match = ID_PATTERN.exec(value);
    if (match) {
      return match[1];
    }
    return BARE_ID.test(value) ? value : null;
  }

  /**
   * 転記の前に止める理由（gas.json の文のキー）。無ければ null。
   * values は名前付き範囲の値（名前 → 値）。判定は数式の結果を読むだけ（R-24 の NA を含む）。
   * 計測器の番号は文字でなければ止める（「001」が数 1 になったセルを黙って別の計測器にしない。R-19）。
   * 計測器の名前も必須（spec §5.2）。ledger は台帳の定数（調査日の範囲を持つ）。
   */
  function transferProblem(values, verdicts, ledger) {
    if (verdicts.indexOf(values.R_VERDICT) < 0) {
      return 'transfer.verdict';
    }
    var gauge = values.CFG_GAUGE_ID;
    if (gauge === '' || gauge === null || gauge === undefined) {
      return 'transfer.gauge_id';
    }
    if (typeof gauge !== 'string') {
      return 'transfer.gauge_text';
    }
    if (gauge.trim() !== gauge) {
      return 'transfer.gauge_space';
    }
    var name = values.CFG_GAUGE_NAME;
    if (name === null || name === undefined || String(name).trim() === '') {
      return 'transfer.gauge_name';
    }
    if (!isStudyDate(values.CFG_STUDY_DATE, ledger.studyDateSerials, ledger.studyDateYears)) {
      return 'transfer.study_date';
    }
    if (!ledgerIdFromUrl(values.CFG_LEDGER_URL)) {
      return 'transfer.ledger_url';
    }
    return null;
  }

  /**
   * 台帳の 1 行（spec §5.2 の列の順）。数の列は数でなければ空、日付の列は Date か通し番号でなければ空、
   * 文の列は文字にする（計測器の番号「001」を数にしない）。方式と分母は大文字小文字まで同じ
   * リストの値だけを書く（違えば空。判定が NA になるので転記まで来ない。R-24）。数は丸めない。
   * extra は {now: 転記の日時, url: 調査ファイルの URL, id: 調査ファイルの ID}。
   */
  function buildLedgerRow(values, ledger, extra, lists) {
    return ledger.columns.map(function (key) {
      var source = ledger.sources[key];
      var value = source.charAt(0) === '@' ? extra[source.slice(1)] : values[source];
      if (ledger.numberColumns.indexOf(key) >= 0) {
        return isNumber(value) ? value : '';
      }
      if (ledger.dateColumns.indexOf(key) >= 0) {
        return isDateLike(value) ? value : '';
      }
      if (key === 'method') {
        return lists.methods.indexOf(value) >= 0 ? value : '';
      }
      if (key === 'basis') {
        return lists.bases.indexOf(value) >= 0 ? value : '';
      }
      var text = value === null || value === undefined ? '' : String(value);
      // 「=」で始まる文字は、本物の setValues が式に読む（@ の列でも。gantt LEARNINGS L277）。
      // 先頭の「'」は本物が落とす（gantt の Book.forWrite と同じ）。どちらも前に ' を置いて
      // 文字のまま書く（' は表示されない）
      return /^[=']/.test(text) ? "'" + text : text;
    });
  }

  /**
   * 足す行: study_id の列（firstRow 行目から）の最後の空でない行の次。ほかの列だけに値がある行
   * （後直しの確かめの値など）には引きずられない。
   */
  function nextRow(columnValues, firstRow) {
    for (var index = columnValues.length - 1; index >= 0; index -= 1) {
      if (String(columnValues[index][0]) !== '') {
        return firstRow + index + 1;
      }
    }
    return firstRow;
  }

  /**
   * 台帳の行（getValues の 1 行）が、今の調査と同じ計測器・同じ調査日か。同じ調査ファイルを
   * 別の計測器や翌年の調査に使い回したときに、前の調査の行を書き直さないため。
   */
  function sameStudy(existing, values, ledger) {
    // 日付は日の通し番号で比べる（セルの形式で Date と数のどちらでも返るため）。Date はその日の
    // 0 時（ファイルのタイムゾーン。転記は両方のタイムゾーンが同じときだけ）なので、UTC からの
    // ずれ（±12 時間より小さい）を四捨五入で吸う
    function key(value) {
      if (isDate(value)) {
        return 'n' + Math.round(value.getTime() / DAY_MS + SERIAL_OF_1970);
      }
      return isNumber(value) ? 'n' + value : 's' + String(value);
    }
    var gauge = existing[ledger.columns.indexOf('gauge_id')];
    var date = existing[ledger.columns.indexOf('study_date')];
    return String(gauge) === String(values.CFG_GAUGE_ID) && key(date) === key(values.CFG_STUDY_DATE);
  }

  /**
   * 台帳の study_id の列の値（getValues の形。firstRow 行目から）から、同じ ID の行番号。
   * 無ければ 0。いくつもあれば最初の行（書き直すのは 1 行だけ）。
   */
  function findStudyRow(columnValues, id, firstRow) {
    for (var index = 0; index < columnValues.length; index += 1) {
      if (String(columnValues[index][0]) === String(id) && String(id) !== '') {
        return firstRow + index;
      }
    }
    return 0;
  }

  /** 書いた行のあとの台帳の転記の行の数から、知らせる文のキー（無ければ null。R-23）。 */
  function ledgerNotice(count, ledger) {
    if (count > ledger.maxRows) {
      return 'transfer.over';
    }
    return count >= ledger.warnRows ? 'transfer.near' : null;
  }

  /** 種つきの乱数（mulberry32）。0 以上 1 未満を返す関数。 */
  function random(seed) {
    var state = seed >>> 0;
    return function () {
      state = (state + 0x6d2b79f5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** items を並べ替えた新しい配列（Fisher-Yates。next は random の返す関数）。 */
  function shuffle(items, next) {
    var out = items.slice();
    for (var index = out.length - 1; index > 0; index -= 1) {
      var pick = Math.floor(next() * (index + 1));
      var kept = out[index];
      out[index] = out[pick];
      out[pick] = kept;
    }
    return out;
  }

  /**
   * 測る順番（spec §5.2・R-15）。部品ごとに 1 つの盲検の番号（blindMin〜blindMax の重ならない数）と、
   * 測定者 × 回 ごとの部品の順番。同じ種なら同じ結果。
   * 返す形: {blind: [部品 1 の番号, …], sequences: [{appraiser, trial, parts: [部品の番号, …]}]}
   */
  function makeOrder(appraisers, parts, trials, seed, order) {
    var next = random(seed);
    var pool = [];
    for (var number = order.blindMin; number <= order.blindMax; number += 1) {
      pool.push(number);
    }
    var blind = shuffle(pool, next).slice(0, parts);
    var numbers = [];
    for (var part = 1; part <= parts; part += 1) {
      numbers.push(part);
    }
    var sequences = [];
    for (var appraiser = 1; appraiser <= appraisers; appraiser += 1) {
      for (var trial = 1; trial <= trials; trial += 1) {
        sequences.push({ appraiser: appraiser, trial: trial, parts: shuffle(numbers, next) });
      }
    }
    return { blind: blind, sequences: sequences };
  }

  /**
   * 測る順番を Order に書く値の格子（order.seedRow〜order.lastRow × firstColumn〜lastColumn）。
   * text は文のセルの文（キー → 選んだ言語の文）、labels は文のセルの位置（[行, 列, キー]。言語の
   * 当て直しと同じ定数）、names は測定者の表示（A・B・C か名前）。
   */
  function orderGrid(made, seed, created, names, text, order, labels) {
    var width = order.lastColumn - order.firstColumn + 1;
    var grid = [];
    for (var row = order.seedRow; row <= order.lastRow; row += 1) {
      var line = [];
      for (var column = 0; column < width; column += 1) {
        line.push('');
      }
      grid.push(line);
    }
    function put(row, column, value) {
      grid[row - order.seedRow][column - order.firstColumn] = value;
    }
    labels.forEach(function (label) {
      put(label[0], label[1], text[label[2]]);
    });
    put(order.seedRow, 2, seed);
    put(order.seedRow, 4, created);
    made.sequences.forEach(function (sequence, index) {
      var row = order.firstSequenceRow + index;
      put(row, 1, names[sequence.appraiser - 1]);
      put(row, 2, sequence.trial);
      sequence.parts.forEach(function (part, position) {
        put(row, 3 + position, made.blind[part - 1]);
      });
    });
    made.blind.forEach(function (number, index) {
      put(order.firstMapRow + index, 1, number);
      put(order.firstMapRow + index, 2, index + 1);
    });
    return grid;
  }

  /** 測定者・部品・回の数が範囲の整数か（sizes: 名前 → [最小, 最大]）。 */
  function sizesOk(values, sizes) {
    return Object.keys(sizes).every(function (name) {
      var value = values[name];
      return isNumber(value) && Math.floor(value) === value && value >= sizes[name][0] && value <= sizes[name][1];
    });
  }

  /** PDF のリンクの式に、スプレッドシートの ID とシートの ID を入れる。 */
  function fillTemplate(template, id, gid) {
    return template.split('{id}').join(String(id)).split('{gid}').join(String(gid));
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /** PDF のリンクの窓の中身（新しいタブで開くリンク 1 つ）。 */
  function pdfHtml(url, label) {
    return (
      '<p style="font-family:Arial,sans-serif;font-size:14px">' +
      '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener">' + escapeHtml(label) + '</a></p>'
    );
  }

  return {
    isDate: isDate,
    isNumber: isNumber,
    isDateLike: isDateLike,
    isStudyDate: isStudyDate,
    nextRow: nextRow,
    sameStudy: sameStudy,
    languageOf: languageOf,
    languageIndex: languageIndex,
    restoredLanguage: restoredLanguage,
    noteWrites: noteWrites,
    helpTextChanges: helpTextChanges,
    labelWrites: labelWrites,
    format: format,
    ledgerIdFromUrl: ledgerIdFromUrl,
    transferProblem: transferProblem,
    buildLedgerRow: buildLedgerRow,
    findStudyRow: findStudyRow,
    ledgerNotice: ledgerNotice,
    random: random,
    shuffle: shuffle,
    makeOrder: makeOrder,
    orderGrid: orderGrid,
    sizesOk: sizesOk,
    fillTemplate: fillTemplate,
    pdfHtml: pdfHtml,
  };
})();

if (typeof module !== 'undefined') {
  module.exports = GrrLogic;
}
