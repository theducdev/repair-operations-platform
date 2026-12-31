const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./gas-emulator');

const fresh = () => loadApp({ now: '2026-12-26T10:00:00+07:00', timeZone: 'Asia/Ho_Chi_Minh' });
const HEADERS = ['SN', 'OEM', 'Project Name', 'Build', 'SKU NO.', 'Failure Station', 'Failure Date', 'Test Failure Code', 'Failure Log', 'Action', 'Root Cause',
  'Responsibility', 'Status', 'Finished Date', 'Operator', 'Category', 'Location', 'Remark', 'Defect Code', 'Repair Day', 'Attachment Link', '維修類型 (Repair Type)', 'Last Editor'];
const line = (over) => {
  const d = Object.assign({ 'SN': '000123', 'OEM': 'DCN', 'Project Name': 'NCF2', 'Failure Date': '2026/4/3', 'Failure Log': 'log', 'Status': 'on going',
    'Location': 'LO1-7_Crystal Oscillator(晶振元件)', 'Defect Code': 'EC066_Bent Pin', '維修類型 (Repair Type)': '機台維修 (Machine)' }, over);
  return HEADERS.map((h) => d[h] || '');
};

test('setup creates and seeds the eight sheets once', () => {
  const app = fresh(), login = app.setup();
  const count = (name) => app.sheet(name).length - 1;
  assert.deepEqual(['Repair Data', 'Master Report', 'Menu', 'ErrorCode_Test', 'ErrorCode_Defect', 'Repair Guide', 'WIP_History', 'Permission'].map(count), [0, 0, 173, 327, 101, 30, 0, 1]);
  assert.equal(app.call('getUserRole', login.email, login.pin).isSuperuser, true);
  assert.equal(app.triggers.length, 1);
  assert.deepEqual(app.call('getWipDashboardData').factories.map((f) => f.name), ['FVN-DCN']);
  assert.throws(() => app.runAsOwner('setupSystem'), /Already set up/);
});

test('owner-only functions refuse anonymous callers', () => {
  const app = fresh();
  assert.throws(() => app.call('setupSystem'), /Access denied/);
  app.setup();
  for (const fn of ['setupSystem', 'importRepairExport', 'recordDailyRepairSnapshot']) {
    assert.throws(() => app.call(fn), /Access denied/);
    assert.throws(() => app.call(fn, { triggerUid: '1' }), /Access denied/);
  }
});

test('snapshot writes two rows per site and does not double on a second run', () => {
  const app = fresh();
  app.setup();
  app.runAsOwner('recordDailyRepairSnapshot');
  app.setNow('2026-12-27T01:05:00+07:00');
  app.runAsOwner('recordDailyRepairSnapshot');
  app.runAsOwner('recordDailyRepairSnapshot');
  const rows = app.sheet('WIP_History').slice(1).filter((r) => r[0]);
  assert.deepEqual(rows.map((r) => r.slice(0, 3)), [
    ['2026/12/26', 'FVN-DCN', 'machine'], ['2026/12/26', 'FVN-DCN', 'board'], ['2026/12/26', 'CBT', 'machine'], ['2026/12/26', 'CBT', 'board'],
    ['2026/12/27', 'FVN-DCN', 'machine'], ['2026/12/27', 'FVN-DCN', 'board'], ['2026/12/27', 'CBT', 'machine'], ['2026/12/27', 'CBT', 'board']]);
});

test('import maps legacy values and keeps text as it is', () => {
  const app = fresh();
  app.setup();
  app.setSheet('Import', [HEADERS, line({ 'Failure Log': '=== log\nline 2' }), line({ 'SN': 'B', 'Location': 'My place', '維修類型 (Repair Type)': '小板維修 (Board)' })]);
  assert.equal(app.runAsOwner('importRepairExport'), 2);
  const [a, b] = app.sheet('Repair Data').slice(1);
  assert.deepEqual([a[0], a[4], a[6], a[8], a[18], a[23]], ['DCN', '000123', '2026/4/3', '=== log\nline 2', 'EC066_Bent Pin', 'Machine Repair']);
  assert.ok(app.sheet('Menu').some((r) => r[12] === a[16]), 'location exists in the menu: ' + a[16]);
  assert.deepEqual([b[16], b[23]], ['My place', 'Board Repair']);
  assert.equal(app.call('getPendingRecordsByCM', '').length, 3);
});

test('a bad file imports nothing', () => {
  const app = fresh();
  app.setup();
  const cut = (r) => r.filter((v, i) => HEADERS[i] !== 'Remark' && HEADERS[i] !== 'Status');
  app.setSheet('Import', [cut(HEADERS), cut(line())]);
  assert.throws(() => app.runAsOwner('importRepairExport'), /Status, Remark/);
  app.setSheet('Import', [HEADERS, line(), line({ 'Failure Date': '4/3/2026' })]);
  assert.throws(() => app.runAsOwner('importRepairExport'), /: 3$/);
  assert.equal(app.sheet('Repair Data').length, 1);
});

test('11,000 rows import in one run', () => {
  const app = fresh();
  app.setup();
  app.setSheet('Import', [HEADERS].concat(Array.from({ length: 11000 }, (_, i) => line({ 'SN': 'S' + i }))));
  assert.equal(app.runAsOwner('importRepairExport'), 11000);
  const rows = app.sheet('Repair Data');
  assert.equal(rows.length, 11001);
  assert.equal(rows[11000][4], 'S10999');
});
