const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./gas-emulator');

const AUTH = { userEmail: 'editor@example.com', userPin: 'edit-pass' };
function start() {
  const app = loadApp({ now: '2026-12-26T09:00:00+07:00', timeZone: 'Asia/Ho_Chi_Minh' });
  app.setup();
  app.addUser(AUTH.userEmail, 'Editor', AUTH.userPin);
  const save = (data) => app.call('saveRepairData', { ...AUTH, ...data }, 'rma');
  const load = (rows) => app.call('importMappedExcelData', rows, AUTH.userEmail, AUTH.userPin);
  return { app, save, load, rows: () => app.sheet('Master Report').slice(1) };
}
const all = (app, f) => app.call('searchMRRecords', f || {});

test('two S/N make two rows, every form field lands in the column the page reads', () => {
  const { app, save } = start();
  assert.match(save({
    sn: 'A1, 0002', oem: 'DCN', projectName: 'NCF2', partNumber: 'PN-1', kid: 'K1', tacStatus: 'In process', requestDate: '2026-12-03', rmaNo: 'R9', ufiRmaCaseNumber: 'U7',
    rmaFailureDescription: 'line1\nline2', crmRemark: '<C806 note>', debugAction: '=SUM(1)', rmaRootCause: 'cause', tacIssueNo: 'T1', materialType: 'CID', testFailureCode: 'free text'
  }), /✅.*2/);
  const [a, b] = all(app);
  assert.equal(a.length, 69);
  assert.deepEqual([a[4], b[4], a[68], b[68]], ['A1', '0002', 2, 3]);
  const expected = { 0: 'FVN-DCN', 1: 'NCF2', 7: 'free text', 21: AUTH.userEmail, 23: 'PN-1', 24: 'K1', 29: 'In process', 32: '2026/12/3', 33: 'R9', 34: 'U7', 37: 'line1\nline2', 38: '<C806 note>', 50: '=SUM(1)', 51: 'cause', 61: 'T1', 67: 'CID' };
  Object.keys(expected).forEach((i) => assert.equal(a[i], expected[i], 'column ' + i));
});

test('an empty form is refused', () => {
  const { save, rows } = start();
  assert.throws(() => save({ oem: 'DCN' }), /S\/N/);
  assert.equal(rows().length, 0);
});

test('visitors cannot save, update or import', () => {
  const { app, rows } = start();
  assert.throws(() => app.call('saveRepairData', { sn: 'X' }, 'rma'), /Editor/);
  assert.throws(() => app.call('updateRmaData', { sn: 'X' }, 2), /Editor/);
  assert.throws(() => app.call('importMappedExcelData', [{ 'S/N': 'X' }], AUTH.userEmail, 'wrong'), /Editor/);
  assert.equal(rows().length, 0);
});

test('open list drops finished and closed records and filters by location and S/N', () => {
  const { app, save } = start();
  save({ sn: 'OPEN1', oem: 'DCN', tacStatus: 'In process' });
  save({ sn: 'OPEN2', oem: 'CBT' });
  save({ sn: 'DONE', oem: 'DCN', tacStatus: 'Finish' });
  save({ sn: 'SHUT', oem: 'DCN', status: 'Close' });
  const sns = (f) => app.call('getMRPendingRecords', f).slice(1).map((r) => r[4]);
  assert.equal(app.call('getMRPendingRecords')[0][0], 'OEM');
  assert.deepEqual(sns({}), ['OPEN1', 'OPEN2']);
  assert.deepEqual(sns({ loc: 'CBT', sn: '' }), ['OPEN2']);
  assert.deepEqual(sns({ loc: '', sn: 'open1' }), ['OPEN1']);
  assert.deepEqual(app.call('getMRDropdownData').locs, ['CBT', 'FVN-DCN']);
});

test('search combines every filter and includes both end dates', () => {
  const { app, save } = start();
  save({ sn: 'S1', oem: 'DCN', projectName: 'NCF2', partNumber: 'P-1', ufiRmaCaseNumber: 'CASE-1', tacStatus: 'In process', requestDate: '2026-12-01' });
  save({ sn: 'S2', oem: 'DCN', projectName: 'TH3', partNumber: 'P-2', ufiRmaCaseNumber: 'CASE-2', tacStatus: 'Finish', requestDate: '2026-12-26' });
  const sns = (f) => all(app, f).map((r) => r[4]);
  assert.deepEqual(sns({ reqStart: '2026-12-01', reqEnd: '2026-12-26' }), ['S1', 'S2']);
  assert.deepEqual(sns({ reqStart: '2026-12-02' }), ['S2']);
  assert.deepEqual(sns({ tacStatus: 'Finish' }), ['S2']);
  assert.deepEqual(sns({ model: 'ncf' }), ['S1']);
  assert.deepEqual(sns({ partNo: 'p-2' }), ['S2']);
  assert.deepEqual(sns({ ufiCase: 'case-1', loc: 'DCN', sn: 's1' }), ['S1']);
  assert.deepEqual(sns({ ufiCase: 'case-1', tacStatus: 'Finish' }), []);
});

test('update changes only its own row', () => {
  const { app, save, rows } = start();
  ['A', 'B', 'C'].forEach((sn) => save({ sn, oem: 'DCN' }));
  const before = rows();
  app.call('updateRmaData', { ...AUTH, sn: 'B', oem: 'CBT', tacStatus: 'Finish' }, 3);
  const after = rows();
  assert.deepEqual([after[0], after[2]], [before[0], before[2]]);
  assert.deepEqual([after[1][0], after[1][29]], ['CBT', 'Finish']);
  [0, 1, 99, 'x'].forEach((n) => assert.throws(() => app.call('updateRmaData', { ...AUTH, sn: 'B' }, n)));
});

test('importing the same file twice updates instead of duplicating', () => {
  const { load, rows } = start();
  const file = [
    { 'S/N': '000123', 'RMA No.': 'R1', Location: 'DCN', 'Model  Name': 'NCF2', 'Request date': '26/12/2026', Remark: 'crm', 'Root Cause': 'why', Unknown: 'x' },
    { 'S/N': '', Location: 'DCN' }
  ];
  assert.match(load(file), /✅.*\): 1, updated \(Cập nhật\): 0, skipped.*: 1$/);
  file[0]['Model  Name'] = '';
  file[0].Remark = 'changed';
  assert.match(load(file), /✅.*\): 0, updated \(Cập nhật\): 1/);
  assert.equal(rows().length, 1);
  const r = rows()[0];
  assert.deepEqual([r[0], r[1], r[4], r[32], r[38], r[51]], ['DCN', 'NCF2', '000123', '2026/12/26', 'changed', 'why']);
  assert.match(load([{ Location: 'DCN' }]), /❌/);
});

test('repeated headers go to the repair fields and old location names are converted', () => {
  const { load, rows } = start();
  load([{ 'S/N': 'X1', Location: 'CBT', Location_1: 'LO1-13_PMIC(電源管理IC)', Remark: 'crm', Remark_1: 'repair', 'Root Cause': 'rma', 'Root Cause_1': 'repair cause' }]);
  load([{ SN: 'X2', OEM: 'DCN', Location: 'LO1-1_Mac', 'CRM Remark': 'crm', Remark: 'repair', 'RMA Root Cause': 'rma', 'Root Cause': 'repair cause' }]);
  const pick = (r) => [r[0], r[16], r[38], r[17], r[51], r[10]];
  assert.deepEqual(rows().map(pick), [
    ['CBT', 'LO1-13_PMIC (IC quản lý nguồn)', 'crm', 'repair', 'rma', 'repair cause'],
    ['DCN', 'LO1-1_Mac', 'crm', 'repair', 'rma', 'repair cause']
  ]);
});

test('RMA records stay out of the repair ticket pages', () => {
  const { app, save } = start();
  save({ sn: 'RMA1', oem: 'DCN' });
  assert.equal(app.call('getPendingRecordsByCM', '').length, 1);
  assert.equal(app.call('searchRecords', '', 'sn', '', '', '', '', '', '').length, 0);
});
