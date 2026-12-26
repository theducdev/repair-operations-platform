const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./gas-emulator');

function start() {
  const app = loadApp({ now: '2026-12-26T09:00:00+07:00', timeZone: 'Asia/Ho_Chi_Minh' });
  app.setup();
  app.addUser('ed@test.local', 'Editor', 'ed');
  app.addUser('su@test.local', 'Superuser', 'su');
  const editor = { userEmail: 'ed@test.local', userPin: 'ed' };
  const load = (rows) => app.call('importMappedExcelData', rows, editor.userEmail, editor.userPin);
  return { app, editor, load, admin: { userEmail: 'su@test.local', userPin: 'su' } };
}

test('editing an RMA record keeps the columns the form does not show', () => {
  const { app, editor, load } = start();
  load([{ 'S/N': 'K1', OEM: 'DCN', 'SKU NO.': '007', 'Failure Station': 'BFT', 'Failure Date': '2026/12/1', 'Failure Log': 'log', Action: 'act', 'Root Cause': 'repair cause', Remark: 'repair remark', 'RMA Root Cause': 'rma', 'CRM Remark': 'crm', 'Repair Day': '4' }]);
  app.call('updateRmaData', { oem: 'DCN', sn: 'K1', priority: 'High', skuNo: '', failureStation: '', failureDate: '', failureLog: '', action: '', repairDay: '', ...editor }, 2);
  const r = app.sheet('Master Report')[1];
  assert.deepEqual([r[3], r[5], r[6], r[8], r[9], r[10], r[17], r[19], r[26]], ['007', 'BFT', '2026/12/1', 'log', 'act', 'repair cause', 'repair remark', '4', 'High']);
  assert.equal(r[51], '', 'a field shown on the form can still be cleared');
});

test('RMA import never guesses an ambiguous date and refuses rounded serial numbers', () => {
  const { app, load } = start();
  const message = load([{ 'S/N': 'D1', 'Request date': '5/6/2026' }, { 'S/N': 'D2', 'Request date': '26-12-2026' }, { 'S/N': '1.23457E+11', 'RMA No.': 'R' }, { 'S/N': 'D3', 'Request date': '2026/12/3' }]);
  assert.match(message, /✅.*: 3, updated.*: 0, skipped.*: 1.*unreadable date.*: 1$/);
  assert.deepEqual(app.sheet('Master Report').slice(1).map((r) => r[32]), ['5/6/2026', '2026/12/26', '2026/12/3']);
});

test('impossible dates are not accepted', () => {
  const { app } = start();
  assert.deepEqual(['2026-13-45', '2026/2/30', '2026/2/28', '2024-02-29'].map((d) => app.g.dateKey_(d)), ['', '', '2026-02-28', '2024-02-29']);
});

test('more than 50 recipients: refused per site, split for the merged code notice', () => {
  const { app, admin } = start();
  const people = (n, tag) => Array.from({ length: n }, (_, i) => tag + i + '@example.com');
  const save = (groups) => app.call('saveMailSettings', { groups, ...admin });
  assert.match(save([{ name: 'DCN', to: people(51, 'a'), cc: [], daily: true, code: true }]).message, /50/);
  assert.equal(save([{ name: 'DCN', to: people(40, 'a'), cc: [], daily: true, code: true }, { name: 'CBT', to: [], cc: people(30, 'b'), daily: true, code: true }]).ok, true);
  app.setNow('2026-12-26T10:00:00+07:00');
  app.call('saveDefectCode', { desc: 'Brand new', ...admin });
  app.setNow('2026-12-26T22:00:00+07:00');
  app.runAsOwner('sendErrorCodeDigest');
  const sizes = app.mails.map((m) => [m.to, m.cc].filter(Boolean).join(',').split(',').length);
  assert.deepEqual(sizes, [50, 20]);
  assert.ok(app.mails.every((m) => m.to));
});

test('a failed snapshot is recorded', () => {
  const { app } = start();
  app.g.SpreadsheetApp.openById(app.props.SPREADSHEET_ID).deleteSheet(app.g.sheet_('WIP_History'));
  assert.throws(() => app.runAsOwner('recordDailyRepairSnapshot'));
  assert.match(app.props.LAST_RUN_snapshot, /failed/);
});
