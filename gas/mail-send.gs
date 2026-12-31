/** Daily repair report and new-code digest. */
const TEST_PREFIX_ = '[Test (Thử)] ';

function wipChart_(title, days, s) {
  const table = Charts.newDataTable().addColumn(Charts.ColumnType.STRING, 'Date')
    .addColumn(Charts.ColumnType.NUMBER, 'on going').addColumn(Charts.ColumnType.NUMBER, 'pending').addColumn(Charts.ColumnType.NUMBER, 'verifying');
  days.forEach(function(d, i) { table.addRow([d.slice(5), s.on[i] || 0, s.pe[i] || 0, s.ve[i] || 0]); });
  return Charts.newColumnChart().setDataTable(table.build()).setStacked().setTitle(title)
    .setColors(['#bcd6f2', '#f3c9c9', '#cfe8c3']).setDimensions(1000, 360).build().getAs('image/png');
}

function sendDailyReport_(factory, to, cc, isTest) {
  const dash = buildDashboard_([factory]), f = dash.factories[0], last = dash.days.length - 1, high = f.machineTotal > HIGH_WIP;
  const line = function(label, unit, kind) {
    const s = f[kind];
    return '<tr><td>' + label + '</td><td>' + s.on[last] + '</td><td>' + s.pe[last] + '</td><td>' + s.ve[last] + '</td><td><b>' + f[kind + 'Total'] + ' ' + unit +
      '</b></td><td>' + s.out[last] + ' ' + unit + '</td></tr>';
  };
  MailApp.sendEmail({
    to: to,
    cc: cc,
    subject: (isTest ? TEST_PREFIX_ : '') + '[' + factory + '] Daily Repair Report (Báo cáo sửa chữa hằng ngày)' + (high ? ' - High WIP Warning (Cảnh báo WIP cao)' : ''),
    htmlBody: '<p>' + escapeHtml_(factory) + ' - ' + dash.today + ' - Daily Repair Report (Báo cáo sửa chữa hằng ngày)</p>' +
      (high ? '<p style="color:#c62828;font-weight:bold;">⚠ High WIP: ' + f.machineTotal + ' machines are waiting, over the limit of ' + HIGH_WIP +
        '. Please act soon. (Có ' + f.machineTotal + ' máy đang chờ sửa, vượt ngưỡng ' + HIGH_WIP + '. Đề nghị xử lý sớm.)</p>' : '') +
      '<table border="1" cellpadding="6" style="border-collapse:collapse;"><tr><th>Type (Loại)</th><th>On going (Đang sửa)</th><th>Pending (Tạm chờ)</th>' +
      '<th>Verifying (Đang kiểm tra)</th><th>Open total (Tổng chờ sửa)</th><th>Finished today (Xong hôm nay)</th></tr>' +
      line('Machine (Máy)', 'units', 'machine') + line('Board (Bo mạch)', 'pcs', 'board') + '</table>' +
      '<p><img src="cid:machine"></p><p><img src="cid:board"></p>',
    inlineImages: {
      machine: wipChart_(factory + ' Machine Repair WIP (WIP sửa máy)', dash.days, f.machine),
      board: wipChart_(factory + ' PCBA Repair WIP (WIP sửa bo mạch)', dash.days, f.board)
    }
  });
}

/** Scheduled every morning. One failing site does not stop the others. */
function sendDailyReportEmails(event) {
  requireOwnerOrTrigger_(event);
  const errors = [];
  let sent = 0;
  getMailGroups_().filter(function(g) { return g.daily && g.to.length; }).forEach(function(g) {
    try {
      sendDailyReport_(g.name, g.to.join(','), g.cc.join(','), false);
      sent++;
    } catch (e) {
      errors.push(g.name + ': ' + e.message);
    }
  });
  prop_('LAST_RUN_daily', now_() + ' - sent (đã gửi): ' + sent + (errors.length ? ', failed (lỗi): ' + errors.join('; ').slice(0, 1000) : ''));
}

function sendDailyReportTest(data) {
  const role = requireSuperuser_(data);
  const factory = siteLabel_(data.factory);
  if (!getMailGroups_().some(function(g) { return g.name === factory && g.daily; })) {
    return { ok: false, message: 'CM site not found or its daily report is off. (Không tìm thấy nhà máy hoặc chưa bật báo cáo ngày.)' };
  }
  sendDailyReport_(factory, role.email, '', true);
  return { ok: true, message: '✅ Test report sent to (Đã gửi báo cáo thử tới): ' + role.email };
}

/**
 * Codes created since the last digest. Seeded codes have no creation time and are never reported.
 * Times only have one-second precision, so a digest covers since <= created < before and the next one starts at
 * "before": a code created in the boundary second is reported exactly once, by the next digest.
 */
function newCodes_(before) {
  const since = prop_('CODE_DIGEST_SINCE') || '';
  const fresh = function(name, width) {
    return readRows_(name, width).filter(function(r) {
      const created = r[width - 2];
      return created && created >= since && (!before || created < before);
    });
  };
  return { since: since, test: fresh(SHEET.test, TEST_HEADERS.length), defect: fresh(SHEET.defect, DEFECT_HEADERS.length) };
}

/** All codes as an Excel file, made from a temporary spreadsheet. */
function codeWorkbook_() {
  const book = SpreadsheetApp.create('Error Code ' + todayKey_());
  try {
    const first = book.getSheets()[0];
    [[SHEET.test, TEST_HEADERS], [SHEET.defect, DEFECT_HEADERS]].forEach(function(s) {
      writeRows_(book.insertSheet(s[0]), 1, [s[1]].concat(readRows_(s[0], s[1].length)));
    });
    book.deleteSheet(first);
    SpreadsheetApp.flush();
    return UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + book.getId() + '/export?format=xlsx', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }
    }).getBlob().setName('Error_Code_' + todayKey_() + '.xlsx');
  } finally {
    DriveApp.getFileById(book.getId()).setTrashed(true);
  }
}

function sendCodeDigest_(to, cc, fresh, isTest) {
  const list = function(title, rows, label) {
    const items = rows.map(function(r) { return '<li>' + escapeHtml_(label(r)) + '</li>'; }).join('');
    return '<h3>' + title + ': ' + rows.length + '</h3>' + (items ? '<ul>' + items + '</ul>' : '<p>None (Không có)</p>');
  };
  MailApp.sendEmail({
    to: to,
    cc: cc,
    subject: (isTest ? TEST_PREFIX_ : '') + 'New Error Codes (Mã lỗi mới) ' + todayKey_(),
    htmlBody: '<p>New codes since (Mã mới từ) ' + escapeHtml_(fresh.since) + '. The attached Excel file lists all codes. (File Excel đính kèm có toàn bộ mã.)</p>' +
      list('Defect Code (Mã khuyết tật)', fresh.defect, function(r) { return '【' + r[0] + '】' + r[1]; }) +
      list('Test Error Code (Mã lỗi kiểm thử)', fresh.test, function(r) { return '【' + r[0] + '】' + r[3] + '-' + r[4]; }),
    attachments: [codeWorkbook_()]
  });
}

/** Every address once across all groups; an address in any To list is left out of CC. */
function digestRecipients_(groups) {
  const used = {}, pick = function(kind) {
    const out = [];
    groups.forEach(function(g) {
      g[kind].forEach(function(e) { const k = e.toLowerCase(); if (!used[k]) { used[k] = true; out.push(e); } });
    });
    return out;
  };
  const to = pick('to');
  return { to: to, cc: pick('cc') };
}

/** Splits long lists to stay under Google's limit per message. */
function mailBatches_(people) {
  const all = people.to.map(function(e) { return ['to', e]; }).concat(people.cc.map(function(e) { return ['cc', e]; })), out = [];
  for (let i = 0; i < all.length; i += MAX_RECIPIENTS_) {
    const part = all.slice(i, i + MAX_RECIPIENTS_), list = function(kind) { return part.filter(function(p) { return p[0] === kind; }).map(function(p) { return p[1]; }); };
    // A mail needs at least one To address.
    out.push(list('to').length ? { to: list('to'), cc: list('cc') } : { to: list('cc'), cc: [] });
  }
  return out;
}

/** Scheduled every evening. The cursor moves only after the mail was sent. */
function sendErrorCodeDigest(event) {
  requireOwnerOrTrigger_(event);
  try {
    // Codes get their time inside the same lock, so every code older than "before" is already in the sheet.
    const batch = withLock_(function() { const before = now_(); return { before: before, fresh: newCodes_(before) }; });
    const note = function(text) { prop_('LAST_RUN_code', now_() + ' - ' + text); };
    if (!batch.fresh.test.length && !batch.fresh.defect.length) return note('no new code, nothing sent (không có mã mới, không gửi)');
    const people = digestRecipients_(getMailGroups_().filter(function(g) { return g.code; }));
    if (!people.to.length) return note('no recipient, nothing sent (không có người nhận, không gửi)');
    mailBatches_(people).forEach(function(b) { sendCodeDigest_(b.to.join(','), b.cc.join(','), batch.fresh, false); });
    prop_('CODE_DIGEST_SINCE', batch.before);
    note('sent (đã gửi): ' + (batch.fresh.defect.length + batch.fresh.test.length) + ' codes');
  } catch (e) {
    prop_('LAST_RUN_code', now_() + ' - failed (lỗi): ' + String(e.message).slice(0, 1000));
    throw e;
  }
}

function sendCodeDigestTest(data) {
  const role = requireSuperuser_(data);
  sendCodeDigest_(role.email, '', newCodes_(), true);
  return { ok: true, message: '✅ Test mail sent to (Đã gửi thư thử tới): ' + role.email };
}
