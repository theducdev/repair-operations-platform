/** Repair tickets: create, update, search, open list, statistics. */
function getDropdownData() {
  return masterMenuRows_().map(function(row, index) {
    if (index) [0, 1, 8].forEach(function(col) { row[col] = siteLabel_(row[col]); });
    return row;
  });
}

/** Ticket rows with [row number, sheet name] appended at indexes 24 and 25. */
function repairRows_() {
  return readRows_(SHEET.repair, REPAIR_FIELDS.length)
    .map(function(r, i) { r[0] = siteLabel_(r[0]); r[23] = repairTypeLabel_(r[23]); return r.concat([i + 2, SHEET.repair]); })
    .filter(function(r) { return r[4] !== '' || r[0] !== ''; });
}

/** Form data -> row in the given column order. User text is kept exactly as typed. */
function buildRow_(fields, data, editor, attachment) {
  return fields.map(function(field) {
    if (field === 'lastEdit') return now_();
    if (field === 'editor') return editor;
    if (field === 'attachment') return attachment;
    if (field === 'oem') return siteLabel_(String(data[field] || ''));
    if (/Date$/.test(field)) return toSheetDate_(data[field]);
    return data[field] === undefined || data[field] === null ? '' : String(data[field]);
  });
}

/** Same required fields as the form. Returns a copy with the server-side values filled in. */
function prepareRepair_(input) {
  const data = Object.assign({}, input), board = kindOf_(data.repairType) === 'board';
  let required = ['oem', 'skuNo', 'sn', 'failureStation', 'failureDate', 'testFailureCode', 'failureLog', 'action', 'status'];
  if (!board) required.push('projectName', 'build');
  if (isClosed_(data.status)) {
    required = required.concat(['operator', 'category', 'finishedDate', 'defectCode', 'rootCause']);
    if (!board) required.push('location', 'responsibility');
  }
  const missing = required.filter(function(f) { return !String(data[f] || '').trim(); });
  if (missing.length) throw new Error('Required fields are missing (Thiếu trường bắt buộc): ' + missing.join(', '));
  data.oem = siteLabel_(data.oem);
  if (!dateKey_(data.failureDate)) throw new Error('Failure date is not valid. (Ngày lỗi không hợp lệ.)');
  if (board) ['projectName', 'build', 'location', 'responsibility'].forEach(function(f) { data[f] = ''; });
  data.repairType = board ? TYPE_BOARD : TYPE_MACHINE;
  data.repairDay = repairDay_(data, todayKey_());
  return data;
}

/** New tickets only: old tickets may carry codes that are no longer in the lists. */
function requireKnownCodes_(data) {
  const codes = getErrorCodes(), test = String(data.testFailureCode).trim(), defect = String(data.defectCode || '').trim();
  if (!codes.test.some(function(r) { return r[7].trim() === test; })) {
    throw new Error('Test Failure Code is not in the list. (Test Failure Code không có trong danh mục.)');
  }
  if (defect && !codes.defect.some(function(r) { return r[4].trim() === defect; })) {
    throw new Error('Defect code is not in the list. (Defect code không có trong danh mục.)');
  }
}

/** Creates one row per serial number. type "rma" writes to the Master Report sheet. */
function saveRepairData(input, type) {
  const role = requireEditor_(input);
  if (type === 'rma') return saveMasterRecord_(input, role);
  const data = prepareRepair_(input), list = splitSn_(data.sn);
  requireKnownCodes_(data);
  if (!list.length) throw new Error('SN is required. (Vui lòng nhập SN.)');
  requireKnownLocation_(data);
  const urls = saveAttachments_(data.files).join(',\n');
  const rows = list.map(function(sn) {
    return buildRow_(REPAIR_FIELDS, Object.assign({}, data, { sn: sn }), role.email, urls);
  });
  withLock_(function() {
    requireKnownLocation_(data);
    appendRows_(SHEET.repair, rows);
  });
  return '✅ Saved ' + rows.length + ' record(s). (Đã lưu ' + rows.length + ' phiếu.)';
}

/**
 * Overwrites one row. New files are added after the links already stored in the sheet.
 * keepFields: columns the form does not show; their stored value stays when the form sends nothing.
 */
function updateRow_(sheetName, fields, data, rowIdx, role, keepFields) {
  const row = Number(rowIdx), sheet = sheet_(sheetName);
  if (!(row >= 2 && row % 1 === 0 && row <= sheet.getLastRow())) {
    throw new Error('Record not found. Reload and try again. (Không tìm thấy phiếu. Hãy tải lại rồi thử lại.)');
  }
  const uploaded = saveAttachments_(data.files);
  return withLock_(function() {
    const stored = sheet.getRange(row, 1, 1, fields.length).getDisplayValues()[0], merged = Object.assign({}, data);
    (keepFields || []).forEach(function(f) { if (!String(merged[f] || '').trim()) merged[f] = stored[fields.indexOf(f)]; });
    requireKnownLocation_(merged, stored);
    const links = [stored[fields.indexOf('attachment')].trim()].concat(uploaded).filter(Boolean).join(',\n');
    writeRows_(sheet, row, [buildRow_(fields, merged, role.email, links)]);
    return '✅ Updated. (Đã cập nhật.)';
  });
}

function updateRepairData(input, rowIdx, sheetName) {
  const role = requireEditor_(input);
  if (sheetName !== SHEET.repair) throw new Error('This sheet cannot be edited here. (Không được sửa sheet này.)');
  return updateRow_(SHEET.repair, REPAIR_FIELDS, prepareRepair_(input), rowIdx, role);
}

/** First element is the header row, as the page expects. */
function getPendingRecordsByCM(cm) {
  return [REPAIR_HEADERS].concat(filterPending_(repairRows_(), cm));
}

function searchRecords(query, type, start, end, cm, project, status, repairType) {
  return filterRecords_(repairRows_(), {
    query: query, type: type, start: start, end: end, cm: cm, project: project, status: status, repairType: repairType
  });
}

function getAdvancedStatistics(filters) { return calculateStatistics_(repairRows_(), filters); }
