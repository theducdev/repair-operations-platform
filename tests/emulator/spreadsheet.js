// In-memory SpreadsheetApp. Strict where the real service is strict.
const { randomUUID } = require('crypto');
const isDate = (v) => Object.prototype.toString.call(v) === '[object Date]';

// Formatting calls that only change the look: accept and return the same object.
function addNoOps(proto, names) { names.forEach((n) => { proto[n] = function() { return this; }; }); }

function createCell(raw, format) {
  if (raw === null || raw === undefined || raw === '') return { value: '', display: '' };
  if (isDate(raw)) {
    const p = (n) => String(n).padStart(2, '0');
    return { value: raw, display: `${raw.getFullYear()}/${p(raw.getMonth() + 1)}/${p(raw.getDate())}` };
  }
  if (typeof raw === 'number' || typeof raw === 'boolean') {
    return format === '@' ? { value: String(raw), display: String(raw) } : { value: raw, display: typeof raw === 'boolean' ? String(raw).toUpperCase() : String(raw) };
  }
  if (typeof raw !== 'string') throw new Error('Cannot store a value of type ' + typeof raw + ' in a cell');
  if (raw.length > 50000) throw new Error('Your input contains more than the maximum of 50000 characters in a single cell.');
  if (raw[0] === "'") return { value: raw.slice(1), display: raw.slice(1) };
  if (raw[0] === '=') return { value: '#ERROR!', display: '#ERROR!', formula: raw };
  if (format !== '@') {
    if (/^[+-]/.test(raw) && raw.length > 1 && !/^[+-]?\d+(\.\d+)?$/.test(raw)) return { value: '#ERROR!', display: '#ERROR!', formula: raw };
    if (/^[+-]?\d+(\.\d+)?$/.test(raw)) return { value: Number(raw), display: String(Number(raw)) };
    const d = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(raw);
    if (d) return { value: new Date(+d[1], d[2] - 1, +d[3]), display: raw };
  }
  return { value: raw, display: raw };
}

class Range {
  constructor(sheet, row, col, rows, cols) { Object.assign(this, { sheet, row, col, rows, cols }); }
  _map(pick) {
    const out = [];
    for (let r = 0; r < this.rows; r++) {
      const src = this.sheet.cells[this.row - 1 + r] || [], line = [];
      for (let c = 0; c < this.cols; c++) { const cell = src[this.col - 1 + c]; line.push(cell ? pick(cell) : ''); }
      out.push(line);
    }
    return out;
  }
  getValues() { return this._map((c) => c.value); }
  getDisplayValues() { return this._map((c) => c.display); }
  getFormulas() { return this._map((c) => c.formula || ''); }
  getValue() { return this.getValues()[0][0]; }
  getDisplayValue() { return this.getDisplayValues()[0][0]; }
  setValues(values) {
    if (!Array.isArray(values) || !Array.isArray(values[0])) throw new Error('The parameters do not match the method signature for Range.setValues.');
    if (values.length !== this.rows) throw new Error(`The number of rows in the data does not match the number of rows in the range. The data has ${values.length} but the range has ${this.rows}.`);
    values.forEach((line) => {
      if (line.length !== this.cols) throw new Error(`The number of columns in the data does not match the number of columns in the range. The data has ${line.length} but the range has ${this.cols}.`);
    });
    const next = values.map((line, r) => line.map((v, c) => createCell(v, this.sheet.formatAt(this.row + r, this.col + c))));
    next.forEach((line, r) => {
      const target = this.sheet.cells[this.row - 1 + r] || (this.sheet.cells[this.row - 1 + r] = []);
      line.forEach((cell, c) => { target[this.col - 1 + c] = cell; });
    });
    return this;
  }
  setValue(v) { return this.setValues(Array.from({ length: this.rows }, () => Array(this.cols).fill(v))); }
  setNumberFormat(format) {
    this.sheet.formats.push({ r1: this.row, r2: this.row + this.rows - 1, c1: this.col, c2: this.col + this.cols - 1, format });
    this.sheet.compactFormats();
    return this;
  }
  clearContent() {
    for (let r = 0; r < this.rows; r++) {
      const line = this.sheet.cells[this.row - 1 + r];
      if (line) for (let c = 0; c < this.cols; c++) delete line[this.col - 1 + c];
    }
    return this;
  }
  clear() { return this.clearContent(); }
  getRow() { return this.row; }
  getColumn() { return this.col; }
  getNumRows() { return this.rows; }
  getNumColumns() { return this.cols; }
  getSheet() { return this.sheet; }
}
addNoOps(Range.prototype, ['setFontWeight', 'setFontColor', 'setFontSize', 'setFontFamily', 'setBackground', 'setWrap', 'setWrapStrategy', 'setHorizontalAlignment', 'setVerticalAlignment', 'setBorder', 'setNote', 'setDataValidation', 'protect', 'setDescription']);

class Sheet {
  constructor(book, name) { Object.assign(this, { book, name, cells: [], formats: [], maxRows: 1000, maxCols: 26 }); }
  formatAt(row, col) {
    for (let i = this.formats.length - 1; i >= 0; i--) {
      const f = this.formats[i];
      if (row >= f.r1 && row <= f.r2 && col >= f.c1 && col <= f.c2) return f.format;
    }
    return 'General';
  }
  // Keeps lookups fast: drops entries fully covered by the newest one and joins stacked blocks.
  compactFormats() {
    const n = this.formats.pop();
    this.formats = this.formats.filter((f) => !(f.r1 >= n.r1 && f.r2 <= n.r2 && f.c1 >= n.c1 && f.c2 <= n.c2));
    const last = this.formats[this.formats.length - 1];
    if (last && last.format === n.format && last.c1 === n.c1 && last.c2 === n.c2 && n.r1 >= last.r1 && n.r1 <= last.r2 + 1) last.r2 = Math.max(last.r2, n.r2);
    else this.formats.push(n);
  }
  getName() { return this.name; }
  setName(n) { this.name = n; return this; }
  getParent() { return this.book; }
  getSheetId() { return this.book.sheets.indexOf(this); }
  getMaxRows() { return this.maxRows; }
  getMaxColumns() { return this.maxCols; }
  getLastRow() {
    for (let r = this.cells.length; r > 0; r--) if ((this.cells[r - 1] || []).some((c) => c && c.display !== '')) return r;
    return 0;
  }
  getLastColumn() {
    let max = 0;
    this.cells.forEach((line) => { (line || []).forEach((c, i) => { if (c && c.display !== '' && i + 1 > max) max = i + 1; }); });
    return max;
  }
  getRange(row, col, rows = 1, cols = 1) {
    if (typeof row === 'string') throw new Error('Emulator: A1 notation is not supported');
    [row, col, rows, cols].forEach((n) => { if (!Number.isInteger(n)) throw new Error('The parameters do not match the method signature for Sheet.getRange.'); });
    if (row < 1) throw new Error('The starting row of the range is too small.');
    if (col < 1) throw new Error('The starting column of the range is too small.');
    if (rows < 1) throw new Error('The number of rows in the range must be at least 1.');
    if (cols < 1) throw new Error('The number of columns in the range must be at least 1.');
    if (row + rows - 1 > this.maxRows || col + cols - 1 > this.maxCols) throw new Error('The coordinates of the range are outside the dimensions of the sheet.');
    return new Range(this, row, col, rows, cols);
  }
  getDataRange() { return this.getRange(1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); }
  _insertRows(at, n) {
    if (this.cells.length > at) this.cells.splice(at, 0, ...Array.from({ length: n }, () => []));
    this.maxRows += n;
    return this;
  }
  insertRowsAfter(row, n) { if (row > this.maxRows || n < 1) throw new Error('Those rows are out of bounds.'); return this._insertRows(row, n); }
  insertRowsBefore(row, n) { return this._insertRows(row - 1, n); }
  insertColumnsAfter(col, n) {
    if (col > this.maxCols || n < 1) throw new Error('Those columns are out of bounds.');
    this.cells.forEach((line) => { if (line && line.length > col) line.splice(col, 0, ...Array(n).fill(undefined)); });
    this.maxCols += n;
    return this;
  }
  appendRow(values) {
    const row = this.getLastRow() + 1;
    if (row > this.maxRows) this.maxRows = row;
    if (values.length > this.maxCols) this.maxCols = values.length;
    this.getRange(row, 1, 1, values.length).setValues([values]);
    return this;
  }
  deleteRow(row) { return this.deleteRows(row, 1); }
  deleteRows(row, n) {
    if (row < 1 || row + n - 1 > this.maxRows) throw new Error('Those rows are out of bounds.');
    this.cells.splice(row - 1, n);
    this.maxRows -= n;
    return this;
  }
  clearContents() { this.cells = []; return this; }
  clear() { this.cells = []; this.formats = []; return this; }
}
addNoOps(Sheet.prototype, ['setFrozenRows', 'setFrozenColumns', 'setColumnWidth', 'setColumnWidths', 'setRowHeight', 'autoResizeColumn', 'autoResizeColumns', 'hideSheet', 'showSheet', 'setTabColor', 'activate', 'protect']);

class Spreadsheet {
  constructor(name) { this.id = 'ss_' + randomUUID().replace(/-/g, ''); this.name = name; this.sheets = [new Sheet(this, 'Sheet1')]; }
  getId() { return this.id; }
  getName() { return this.name; }
  getUrl() { return 'https://docs.google.com/spreadsheets/d/' + this.id + '/edit'; }
  getSheets() { return this.sheets.slice(); }
  getSheetByName(name) { return this.sheets.find((s) => s.name === name) || null; }
  insertSheet(name) {
    const n = name || 'Sheet' + (this.sheets.length + 1);
    if (this.getSheetByName(n)) throw new Error(`A sheet with the name "${n}" already exists. Please enter another name.`);
    const sheet = new Sheet(this, n);
    this.sheets.push(sheet);
    return sheet;
  }
  deleteSheet(sheet) {
    if (this.sheets.length === 1) throw new Error("You can't remove all the sheets in a document.");
    this.sheets.splice(this.sheets.indexOf(sheet), 1);
  }
  setSpreadsheetTimeZone() { return this; }
  setSpreadsheetLocale() { return this; }
}

function createSpreadsheetApp(onCreate) {
  const books = new Map();
  return {
    books,
    service: {
      create(name) { const b = new Spreadsheet(name); books.set(b.id, b); onCreate(b); return b; },
      openById(id) {
        if (!books.has(id)) throw new Error('Unexpected error while getting the method or property openById on object SpreadsheetApp.');
        return books.get(id);
      },
      getActiveSpreadsheet() { return null; },
      flush() {}
    }
  };
}
module.exports = { createSpreadsheetApp };
