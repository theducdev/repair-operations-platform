/** RMA / Master Report pages. Rows carry their sheet row number at index 68. */
function masterRows_() {
  return readRows_(SHEET.master, MASTER_FIELDS.length).map(function(r, i) { r[0] = siteLabel_(r[0]); return r.concat([i + 2]); });
}

function masterCol_(field) { return MASTER_FIELDS.indexOf(field); }

function getMRDropdownData() {
  const rows = masterRows_();
  const unique = function(field) {
    return Array.from(new Set(rows.map(function(r) { return r[masterCol_(field)]; }).filter(Boolean))).sort();
  };
  return { models: unique('projectName'), locs: unique('oem'), statuses: unique('tacStatus') };
}

function containsText_(text, query) {
  const q = String(query || '').trim().toLowerCase();
  return !q || String(text).toLowerCase().indexOf(q) !== -1;
}

/** Header row first: the front end drops row 0. */
function getMRPendingRecords(filters) {
  const f = filters || {};
  return [MASTER_HEADERS].concat(masterRows_().filter(function(r) {
    return !isClosed_(r[masterCol_('status')]) && r[masterCol_('tacStatus')] !== 'Finish' &&
      (!f.loc || r[masterCol_('oem')] === siteLabel_(f.loc)) && containsText_(r[masterCol_('sn')], f.sn);
  }));
}

function searchMRRecords(filters) {
  const f = filters || {};
  return masterRows_().filter(function(r) {
    return (!f.loc || r[masterCol_('oem')] === siteLabel_(f.loc)) && (!f.tacStatus || r[masterCol_('tacStatus')] === f.tacStatus) &&
      inRange_(r[masterCol_('requestDate')], f.reqStart, f.reqEnd) && containsText_(r[masterCol_('sn')], f.sn) &&
      containsText_(r[masterCol_('projectName')], f.model) && containsText_(r[masterCol_('ufiRmaCaseNumber')], f.ufiCase) &&
      containsText_(r[masterCol_('partNumber')], f.partNo);
  });
}

/** Called by saveRepairData for the RMA form. One row per S/N. */
function saveMasterRecord_(data, role) {
  const list = splitSn_(data.sn);
  if (!list.length && !String(data.rmaNo || '').trim() && !String(data.ufiRmaCaseNumber || '').trim()) {
    throw new Error('Enter an S/N, RMA No. or Ufi RMA Case number. (Hãy nhập S/N, RMA No. hoặc Ufi RMA Case number.)');
  }
  requireKnownLocation_(data);
  const links = saveAttachments_(data.files).join(',\n');
  const rows = (list.length ? list : ['']).map(function(sn) {
    return buildRow_(MASTER_FIELDS, Object.assign({}, data, { sn: sn }), role.email, links);
  });
  withLock_(function() {
    requireKnownLocation_(data);
    appendRows_(SHEET.master, rows);
  });
  return '✅ Saved, new records (Đã lưu, số phiếu mới): ' + rows.length;
}

// Columns that exist in the sheet but not on the RMA form.
const MASTER_HIDDEN_FIELDS_ = ['skuNo', 'failureStation', 'failureDate', 'failureLog', 'action', 'rootCause', 'remark', 'repairDay'];

function updateRmaData(data, rowIdx) {
  return updateRow_(SHEET.master, MASTER_FIELDS, data, rowIdx, requireEditor_(data), MASTER_HIDDEN_FIELDS_);
}

function normHeader_(s) { return String(s).replace(/\s+/g, '').toLowerCase(); }

/**
 * Header -> column for one Excel file. "Location", "Remark" and "Root Cause" exist twice in this report: on their own they
 * mean the RMA fields shown on the form, but next to "OEM", "CRM Remark" or "RMA Root Cause" they mean the repair fields.
 * SheetJS renames a repeated header to "Name_1".
 */
function importColumns_(headers) {
  const map = {}, present = {};
  headers.forEach(function(h) { present[normHeader_(h)] = true; });
  MASTER_HEADERS.forEach(function(h, i) { map[normHeader_(h)] = i; });
  const alias = {
    's/n': 'sn', 'modelname': 'projectName', 'model': 'projectName', 'rmano': 'rmaNo', 'failuredescription': 'rmaFailureDescription',
    'cmsite': 'oem', 'failurelog.(description)': 'failureLog', 'ufirmacase': 'ufiRmaCaseNumber',
    'location_1': 'location', 'remark_1': 'remark', 'rootcause_1': 'rootCause'
  };
  if (!present['oem'] && !present['cmsite']) alias['location'] = 'oem';
  if (!present['crmremark']) alias['remark'] = 'crmRemark';
  if (!present['rmarootcause']) alias['rootcause'] = 'rmaRootCause';
  Object.keys(alias).forEach(function(k) { map[k] = masterCol_(alias[k]); });
  // These are written by the system, never taken from a file.
  ['lastedited', 'lasteditor'].forEach(function(k) { delete map[k]; });
  return map;
}

/**
 * The page sends real Excel dates as yyyy/m/d. Text such as 26/12/2026 or 12/26/26 is converted when only one reading is
 * possible; an ambiguous one (05/06/2026) is kept as typed and counted, never guessed.
 */
function importDate_(value) {
  const m = /^\s*(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4}|\d{2})\s*$/.exec(value);
  if (!m) return toSheetDate_(value);
  const a = Number(m[1]), b = Number(m[2]), year = m[3].length === 2 ? '20' + m[3] : m[3];
  if (a > 12) return toSheetDate_(year + '/' + b + '/' + a);
  return b > 12 || a === b ? toSheetDate_(year + '/' + a + '/' + b) : value;
}

function importRow_(source, columns) {
  const row = MASTER_FIELDS.map(function() { return ''; });
  Object.keys(source || {}).forEach(function(h) {
    const col = columns[normHeader_(h)], value = source[h] == null ? '' : String(source[h]);
    if (col === undefined || value.trim() === '') return;
    const field = MASTER_FIELDS[col];
    row[col] = /Date$/.test(field) ? importDate_(value) : field === 'location' ? legacyValue_(value.trim()) : field === 'sn' ? value.trim() : value;
  });
  return row;
}

/** A row with a known S/N + RMA No. + Ufi RMA Case updates its non-empty cells; any other row is added. */
function importMappedExcelData(rows, userEmail, userPin) {
  const role = requireEditor_({ userEmail: userEmail, userPin: userPin });
  const list = Array.isArray(rows) ? rows : [], headers = {};
  list.forEach(function(r) { Object.keys(r || {}).forEach(function(h) { headers[h] = true; }); });
  const columns = importColumns_(Object.keys(headers));
  const keyCols = ['sn', 'rmaNo', 'ufiRmaCaseNumber'].map(masterCol_);
  const keyOf = function(r) { return keyCols.map(function(c) { return String(r[c]).trim().toLowerCase(); }).join('|'); };

  return withLock_(function() {
    const records = readRows_(SHEET.master, MASTER_FIELDS.length), index = {}, stamp = now_();
    records.forEach(function(r, i) { index[keyOf(r)] = i; });
    let added = 0, updated = 0, skipped = 0, badDates = 0;
    list.forEach(function(source) {
      const row = importRow_(source, columns);
      // 1.23457E+11 means Excel already dropped digits: importing it could merge different units.
      if (!row[masterCol_('sn')] || /^\d(\.\d+)?E\+\d+$/i.test(row[masterCol_('sn')])) { skipped++; return; }
      if (row.some(function(v, c) { return v && /Date$/.test(MASTER_FIELDS[c]) && !dateKey_(v); })) badDates++;
      row[masterCol_('lastEdit')] = stamp;
      row[masterCol_('editor')] = role.email;
      const key = keyOf(row), hit = index[key];
      if (hit === undefined) {
        index[key] = records.push(row) - 1;
        added++;
      } else {
        records[hit] = records[hit].map(function(old, c) { return row[c] === '' ? old : row[c]; });
        updated++;
      }
    });
    const skippedText = skipped ? ', skipped without a usable S/N (bỏ qua vì thiếu S/N hợp lệ): ' + skipped : '';
    const dateText = badDates ? '. ⚠️ Rows with an unreadable date, please check (Dòng có ngày không đọc được, cần kiểm tra): ' + badDates : '';
    if (!added && !updated) return '❌ Nothing to import (Không có dữ liệu để nạp)' + skippedText;
    writeRows_(sheet_(SHEET.master), 2, records);
    return '✅ Import finished. Added (Thêm mới): ' + added + ', updated (Cập nhật): ' + updated + skippedText + dateText;
  });
}
