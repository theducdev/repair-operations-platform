/** One-time setup, run from the Apps Script editor by the owner. */
function setupSystem() {
  requireOwnerOrTrigger_();
  if (prop_('SPREADSHEET_ID')) throw new Error('Already set up (Đã cài đặt rồi): ' + book_().getUrl());
  const owner = Session.getEffectiveUser().getEmail(), pin = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  const book = SpreadsheetApp.create('Repair Operations Integration Platform - Database');
  try {
    fillNewBook_(book, owner, pin);
    prop_('MAIL_GROUPS', JSON.stringify([SITE_FVN_DCN, 'CBT'].map(function(name) {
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

/** Run in the Apps Script editor as owner. New passcodes appear only in Permission. */
function provisionNexthopAccounts() {
  requireOwnerOrTrigger_();
  const accounts = [
    ['Lctepisod2@gmail.com', 'Superuser'],
    ['fvn.nexthop.share@gmail.com', 'Editor']
  ];
  return withLock_(function() {
    const sheet = sheet_(SHEET.permission), rows = readRows_(SHEET.permission, 3);
    const isAccount = function(row, email) { return row[0].trim().toLowerCase() === email.toLowerCase(); };
    const next = rows.filter(function(row) {
      return !accounts.some(function(account) { return isAccount(row, account[0]); });
    });
    accounts.forEach(function(account) {
      const existing = rows.find(function(row) { return isAccount(row, account[0]) && row[2].trim(); });
      const pin = existing ? existing[2] : Utilities.getUuid().replace(/-/g, '');
      next.push(account.concat(pin));
    });
    while (next.length < rows.length) next.push(['', '', '']);
    writeRows_(sheet, 2, next);
    return accounts.map(function(account) { return { email: account[0], role: account[1] }; });
  });
}

/** Run from the Apps Script editor with an account that can share the runtime files. */
function grantNexthopRuntimeAccess() {
  requireOwnerOrTrigger_();
  if (Session.getEffectiveUser().getEmail().toLowerCase() !== 'ductedux@gmail.com') {
    throw new Error('Run this function from the Duc Tedux account.');
  }
  const email = 'lctepisod2@gmail.com';
  const book = book_();
  DriveApp.getFileById(book.getId()).addEditor(email);
  const folders = ['Attachments', 'Guide Images'].filter(function(name) { return prop_('FOLDER_' + name); });
  folders.forEach(function(name) { DriveApp.getFolderById(prop_('FOLDER_' + name)).addEditor(email); });
  console.log('Granted Spreadsheet and Drive editor access to ' + email + '. Folders: ' + folders.join(', '));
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
