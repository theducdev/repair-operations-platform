/** One-time setup, run from the Apps Script editor by the owner. */
function setupSystem() {
  requireOwnerOrTrigger_();
  if (prop_('SPREADSHEET_ID')) throw new Error('Already set up (Đã cài đặt rồi): ' + book_().getUrl());
  const owner = Session.getEffectiveUser().getEmail(), pin = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  const book = SpreadsheetApp.create('Repair Operations Integration Platform - Database');
  try {
    fillNewBook_(book, owner, pin);
    prop_('MAIL_GROUPS', JSON.stringify(['DCN', 'CBT'].map(function(name) {
      return { name: name, to: [], cc: [], daily: true, code: true };
    })));
    prop_('CODE_DIGEST_SINCE', now_());
    enableSnapshotTrigger_();
    // Written last: until this point a failed run leaves nothing behind and can simply be repeated.
    prop_('SPREADSHEET_ID', book.getId());
  } catch (error) {
    DriveApp.getFileById(book.getId()).setTrashed(true);
    throw error;
  }
  console.log('Database: ' + book.getUrl());
  console.log('Superuser sign-in: ' + owner + ' / ' + pin + ' - change the passcode in the Permission sheet. (Hãy đổi mật khẩu trong sheet Permission.)');
}

function fillNewBook_(book, owner, pin) {
  const menu = seedMenuRows_(), noDates = function(r) { return r.concat(['', '']); };
  const tabs = [
    [SHEET.repair, REPAIR_HEADERS, []],
    [SHEET.master, MASTER_HEADERS, []],
    [SHEET.menu, menu[0], menu.slice(1)],
    // Seeded codes have no creation time, so the new-code mail never reports them.
    [SHEET.test, TEST_HEADERS, seedTestCodeRows_().map(noDates)],
    [SHEET.defect, DEFECT_HEADERS, seedDefectCodeRows_().map(noDates)],
    [SHEET.guide, GUIDE_HEADERS, copyGuideImages_(seedGuideRows_())],
    [SHEET.wip, WIP_HEADERS, []],
    [SHEET.permission, PERMISSION_HEADERS, [[owner, 'Superuser', pin]]]
  ];
  const first = book.getSheets()[0];
  tabs.forEach(function(t) {
    const sheet = book.insertSheet(t[0]);
    writeRows_(sheet, 1, [t[1]].concat(t[2]));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, t[1].length).setFontWeight('bold').setBackground('#2c3e50').setFontColor('#ffffff');
  });
  // Whole columns as plain text: values typed by an administrator keep leading zeros too.
  const permission = book.getSheetByName(SHEET.permission);
  permission.getRange(1, 1, permission.getMaxRows(), PERMISSION_HEADERS.length).setNumberFormat('@');
  book.deleteSheet(first);
}

/** Copies one article image into the owner's Drive. An image that cannot be copied keeps its old link. */
function copyGuideImage_(url) {
  const id = (/\/d\/([\w-]+)/.exec(url) || [])[1];
  try {
    const response = UrlFetchApp.fetch('https://lh3.googleusercontent.com/d/' + id + '=s0', { muteHttpExceptions: true });
    const blob = response.getBlob(), type = /^image\/(\w+)/.exec(blob.getContentType() || '');
    if (response.getResponseCode() !== 200 || !type) throw new Error('HTTP ' + response.getResponseCode());
    // Without a file extension Drive sometimes never produces the public preview.
    const file = saveSharedFile_('Guide Images', blob.setName(id + '.' + type[1].replace('jpeg', 'jpg')));
    return 'https://drive.google.com/file/d/' + file.getId() + '/view';
  } catch (error) {
    console.warn('Image not copied, old link kept (Không chép được ảnh, giữ link cũ): ' + url + ' - ' + error.message);
    return url;
  }
}

function copyGuideImages_(rows) {
  return rows.map(function(source) {
    const row = source.slice();
    if (row[4]) row[4] = JSON.stringify(JSON.parse(row[4]).map(copyGuideImage_));
    return row;
  });
}

function enableSnapshotTrigger_() {
  const s = SCHEDULES.snapshot;
  ScriptApp.getProjectTriggers().forEach(function(t) { if (t.getHandlerFunction() === s.fn) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger(s.fn).timeBased().everyDays(1).atHour(s.hour).inTimezone(tz_()).create();
}
