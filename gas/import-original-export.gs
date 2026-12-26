/** Loads tickets from an Excel file exported on the Search page of the original system. */
const IMPORT_COLUMNS_ = {
  'SN': 'sn', 'OEM': 'oem', 'Project Name': 'projectName', 'Build': 'build', 'SKU NO.': 'skuNo', 'Failure Station': 'failureStation',
  'Failure Date': 'failureDate', 'Test Failure Code': 'testFailureCode', 'Failure Log': 'failureLog', 'Action': 'action', 'Root Cause': 'rootCause',
  'Responsibility': 'responsibility', 'Status': 'status', 'Finished Date': 'finishedDate', 'Operator': 'operator', 'Category': 'category',
  'Location': 'location', 'Remark': 'remark', 'Defect Code': 'defectCode', 'Repair Day': 'repairDay', 'Attachment Link': 'attachment',
  'Repair Type': 'repairType', 'Last Editor': 'editor'
};
const IMPORT_CHUNK_ROWS_ = 2000;

/** Header text without its translation; the original writes the repair type header the other way round. */
function importHeaderKey_(header) {
  const text = String(header).trim();
  return /Repair Type/.test(text) ? 'Repair Type' : text.replace(/\s*\(.*$/, '');
}

/** Sheet values incl. header -> rows in REPAIR_FIELDS order. Throws before anything is written. */
function convertExport_(values) {
  const fields = (values[0] || []).map(function(h) { return IMPORT_COLUMNS_[importHeaderKey_(h)]; });
  const missing = Object.keys(IMPORT_COLUMNS_).filter(function(h) { return fields.indexOf(IMPORT_COLUMNS_[h]) === -1; });
  if (missing.length) throw new Error('Missing columns (Thiếu cột): ' + missing.join(', '));
  const target = fields.map(function(f) { return REPAIR_FIELDS.indexOf(f); });
  const badDates = [], rows = [];
  values.slice(1).forEach(function(v, i) {
    const row = REPAIR_FIELDS.map(function() { return ''; });
    target.forEach(function(c, k) {
      if (c === -1) return;
      const field = REPAIR_FIELDS[c];
      row[c] = field === 'location' || field === 'repairType' ? legacyValue_(v[k]) : /Date$/.test(field) ? toSheetDate_(v[k]) : v[k];
    });
    if (!row[0] && !row[4]) return;
    if (!dateKey_(row[6]) || (row[13] && !dateKey_(row[13]))) badDates.push(i + 2);
    row.forEach(cell_); // reports text over the cell limit now, not halfway through writing
    rows.push(row);
  });
  if (badDates.length) {
    throw new Error('Dates must look like 2026/4/3. Rows (Ngày phải có dạng 2026/4/3. Các dòng): ' + badDates.slice(0, 20).join(', '));
  }
  return rows;
}

/**
 * Put the exported file, header included, in a sheet named "Import" (all cells as plain text), then run this once.
 * Running it again adds the same tickets again.
 */
function importRepairExport() {
  requireOwnerOrTrigger_();
  const source = sheet_(SHEET.importTab);
  if (source.getLastRow() < 2) throw new Error('The Import sheet has no data. (Sheet Import chưa có dữ liệu.)');
  const rows = convertExport_(source.getRange(1, 1, source.getLastRow(), source.getLastColumn()).getDisplayValues());
  withLock_(function() {
    for (let i = 0; i < rows.length; i += IMPORT_CHUNK_ROWS_) appendRows_(SHEET.repair, rows.slice(i, i + IMPORT_CHUNK_ROWS_));
  });
  console.log('Imported ' + rows.length + ' tickets. (Đã nạp ' + rows.length + ' phiếu.)');
  return rows.length;
}
