/** Sheet, date and file helpers. Names ending with "_" cannot be called from the browser. */
function prop_(key, value) {
  const store = PropertiesService.getScriptProperties();
  if (value === undefined) return store.getProperty(key);
  store.setProperty(key, String(value));
  return value;
}

function book_() {
  const id = prop_('SPREADSHEET_ID');
  if (!id) throw new Error('The system is not set up. Run setupSystem() in the Apps Script editor. (Hệ thống chưa được cài đặt.)');
  return SpreadsheetApp.openById(id);
}

function sheet_(name) {
  const sheet = book_().getSheetByName(name);
  if (!sheet) throw new Error('Sheet not found (Không tìm thấy sheet): ' + name);
  return sheet;
}

/** All data rows (without the header) as display strings. */
function readRows_(name, width) {
  const sheet = sheet_(name), last = sheet.getLastRow();
  return last < 2 ? [] : sheet.getRange(2, 1, last - 1, width).getDisplayValues();
}

// A leading apostrophe makes Sheets keep the text literally, so logs starting with "=" never become formulas.
function cell_(value) {
  const text = String(value == null ? '' : value);
  if (text.length > MAX_CELL_CHARS - 1) {
    throw new Error('Text is too long: ' + text.length + ' characters, limit ' + (MAX_CELL_CHARS - 1) + '. Attach it as a file instead. (Nội dung quá dài, hãy đính kèm dạng tệp.)');
  }
  return /^[=+\-@']/.test(text) ? "'" + text : text;
}

function writeRows_(sheet, startRow, rows) {
  if (!rows.length) return;
  const values = rows.map(function(r) { return r.map(cell_); });
  const missing = startRow + rows.length - 1 - sheet.getMaxRows();
  if (missing > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missing);
  const wide = rows[0].length - sheet.getMaxColumns();
  if (wide > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), wide);
  sheet.getRange(startRow, 1, rows.length, rows[0].length).setNumberFormat('@').setValues(values);
}

/** Call inside withLock_ so two writers never pick the same row. */
function appendRows_(name, rows) {
  const sheet = sheet_(name);
  writeRows_(sheet, sheet.getLastRow() + 1, rows);
}

function withLock_(work) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const result = work();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

function tz_() { return Session.getScriptTimeZone(); }
function now_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy/MM/dd HH:mm:ss'); }
function todayKey_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'); }

/** "2026/4/3", "2026-04-03 10:00" -> "2026-04-03"; anything else -> "". */
function dateKey_(value) {
  const m = /^\s*(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/.exec(String(value || ''));
  if (!m) return '';
  const key = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  // Rejects dates that do not exist, such as 2026-13-45 or 2026-02-30.
  const time = Date.parse(key + 'T00:00:00Z');
  return !isNaN(time) && new Date(time).toISOString().slice(0, 10) === key ? key : '';
}

/** Dates are stored as yyyy/M/d. Unparseable input is kept as typed. */
function toSheetDate_(value) {
  const key = dateKey_(value);
  if (!key) return String(value || '');
  const p = key.split('-');
  return p[0] + '/' + Number(p[1]) + '/' + Number(p[2]);
}

function dayDiff_(fromKey, toKey) {
  if (!fromKey || !toKey) return '';
  return Math.max(0, Math.round((Date.parse(toKey) - Date.parse(fromKey)) / 86400000));
}

function inRange_(value, start, end) {
  const s = dateKey_(start), e = dateKey_(end);
  if (!s && !e) return true;
  const key = dateKey_(value);
  return !!key && (!s || key >= s) && (!e || key <= e);
}

function escapeHtml_(value) {
  return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function splitSn_(value) {
  return String(value || '').split(/[,，\n]/).map(function(s) { return s.trim(); }).filter(Boolean);
}

function isClosed_(status) { return String(status || '').toLowerCase().indexOf('close') !== -1; }
function kindOf_(repairType) { return /\b(?:Board|PCBA)\b/i.test(String(repairType)) ? 'board' : 'machine'; }

function folder_(name) {
  const key = 'FOLDER_' + name;
  let id = prop_(key);
  if (!id) {
    id = DriveApp.createFolder('Repair Platform - ' + name).getId();
    prop_(key, id);
  }
  return DriveApp.getFolderById(id);
}

/** Stores a blob that anyone with the link can view: users sign in with a passcode, not a Google account. */
function saveSharedFile_(folderName, blob) {
  const file = folder_(folderName).createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file;
}

/** Saves files uploaded with a ticket and returns their Drive URLs. */
function saveAttachments_(files) {
  if (!files || !files.length) return [];
  const size = files.reduce(function(sum, f) { return sum + String(f.data || '').length * 0.75; }, 0);
  if (size > MAX_UPLOAD_BYTES + 1024) throw new Error('Files must be under 20MB in total. (Tổng dung lượng file không quá 20MB.)');
  return files.map(function(f) {
    const blob = Utilities.newBlob(Utilities.base64Decode(f.data), f.mimeType || 'application/octet-stream', f.name);
    return saveSharedFile_('Attachments', blob).getUrl();
  });
}
