const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./gas-emulator');

const COL = { oem: 0, model: 1, category: 15, sn: 4, code: 7, log: 8, root: 10, resp: 11, status: 12, finished: 13, location: 16, defect: 18, day: 19, edited: 20, editor: 21, files: 22, type: 23 };
let app, testCode, defectCode;

function start() {
  app = loadApp({ now: '2026-12-26T10:00:00+07:00', timeZone: 'Asia/Ho_Chi_Minh' });
  app.setup();
  app.addUser('ed@x.com', 'Editor', 'pw1');
  const codes = app.call('getErrorCodes');
  testCode = codes.test[0][7];
  defectCode = codes.defect[0][4];
}
const form = (over) => Object.assign({
  oem: 'DCN', projectName: 'NCF2', build: 'GA', skuNo: 'UFI1', sn: '000123', failureStation: 'BFT', failureDate: '2026-12-20',
  testFailureCode: testCode, failureLog: 'log', action: 'act', rootCause: '', responsibility: '', status: 'on going', finishedDate: '',
  operator: '', category: '', location: '', remark: '', defectCode: '', repairDay: '', repairType: 'Machine Repair', userEmail: 'ed@x.com', userPin: 'pw1'
}, over);
const closed = (over) => form(Object.assign({ status: 'Close', finishedDate: '2026-12-23', operator: 'A', category: 'CA1_Main_Board', location: 'LO1-1_Mac', responsibility: 'NTF', rootCause: 'r', defectCode }, over));
const rows = () => app.sheet('Repair Data').slice(1);
const save = (over) => app.call('saveRepairData', form(over), 'new');
const update = (data, row) => app.call('updateRepairData', data, row, 'Repair Data');
const file = (name) => ({ name, mimeType: 'text/plain', data: Buffer.from(name).toString('base64') });

test.beforeEach(start);

test('writes are refused without a valid editor passcode', () => {
  for (const auth of [{ userEmail: '', userPin: '' }, { userPin: 'bad' }, { userEmail: 'no@x.com' }]) {
    assert.throws(() => save(auth), /Access denied/);
    assert.throws(() => update(form(auth), 2), /Access denied/);
  }
  assert.equal(rows().length, 0);
});

test('a machine ticket is stored with server-side day, time and editor', () => {
  save();
  const r = rows()[0];
  assert.equal(r.length, 24);
  assert.equal(r[COL.sn], '000123');
  assert.equal(r[6], '2026/12/20');
  assert.equal(r[COL.day], '6');
  assert.equal(r[COL.edited], '2026/12/26 10:00:00');
  assert.equal(r[COL.editor], 'ed@x.com');
  assert.equal(r[COL.type], 'Machine Repair');
});

test('required fields, more of them when closing', () => {
  for (const f of ['oem', 'projectName', 'build', 'skuNo', 'sn', 'failureStation', 'failureDate', 'testFailureCode', 'failureLog', 'action', 'status']) {
    assert.throws(() => save({ [f]: ' ' }), new RegExp(f));
  }
  for (const f of ['operator', 'category', 'finishedDate', 'defectCode', 'rootCause', 'location', 'responsibility']) {
    assert.throws(() => app.call('saveRepairData', closed({ [f]: '' }), 'new'), new RegExp(f));
  }
  assert.throws(() => save({ sn: ' , ' }), /SN/);
  assert.equal(rows().length, 0);
});

test('several serial numbers become several tickets; duplicates are allowed', () => {
  save({ sn: 'A1, B2' });
  save({ sn: 'A1' });
  assert.deepEqual(rows().map((r) => r[COL.sn]), ['A1', 'B2', 'A1']);
  assert.equal(app.call('getPendingRecordsByCM', '').length, 4);
});

test('board tickets drop model, build, location and responsibility', () => {
  app.call('saveRepairData', closed({ repairType: 'Board Repair' }), 'new');
  save({ repairType: 'Board Repair', projectName: '', build: '' });
  for (const r of rows()) assert.deepEqual([r[COL.model], r[2], r[COL.location], r[COL.resp], r[COL.type]], ['', '', '', '', 'PCBA Repair']);
});

test('codes must be in the list for new tickets only', () => {
  assert.throws(() => save({ testFailureCode: 'made up' }), /Test Failure Code/);
  assert.throws(() => save({ defectCode: 'made up' }), /Defect code/);
  save();
  update(closed({ defectCode: 'EC066_Bent Pin', testFailureCode: 'old label' }), 2);
  assert.equal(rows()[0][COL.defect], 'EC066_Bent Pin');
});

test('repair day for closed tickets, never negative; finished date is not policed or cleared', () => {
  app.call('saveRepairData', closed(), 'new');
  app.call('saveRepairData', closed({ finishedDate: '2026-12-01' }), 'new');
  assert.deepEqual(rows().map((r) => r[COL.day]), ['3', '0']);
  update(closed({ status: 'on going' }), 2);
  assert.equal(rows()[0][COL.finished], '2026/12/23');
  assert.equal(app.call('getPendingRecordsByCM', '').length, 2);
});

test('text is stored verbatim, including tags, formulas and long logs', () => {
  const texts = ['<C806短路>\nline 2', '=SUM(1,2)', '+5', '-1', '@x', "'quoted", '& "q" tiếng Việt', 'x\n'.repeat(10000)];
  texts.forEach((t) => save({ rootCause: t, failureLog: t }));
  assert.deepEqual(rows().map((r) => r[COL.root]), texts);
  const found = app.call('searchRecords', '', 'sn', '', '', '', '', '', '');
  assert.deepEqual(found.map((r) => r[COL.log]), texts);
  assert.throws(() => save({ failureLog: 'x'.repeat(50001) }), /too long/);
  assert.equal(rows().length, texts.length);
});

test('editing changes one row only and adds new files after old ones', () => {
  save({ sn: 'A' }); save({ sn: 'B', files: [file('1.txt'), file('2.txt')] }); save({ sn: 'C' });
  const before = rows(), links = before[1][COL.files].split(',\n');
  assert.equal(links.length, 2);
  update(form({ sn: 'B2', files: [file('3.txt')], existingAttachment: 'https://evil.example/x' }), 3);
  const after = rows();
  assert.deepEqual([after[0], after[2]], [before[0], before[2]]);
  assert.equal(after[1][COL.sn], 'B2');
  assert.deepEqual(after[1][COL.files].split(',\n').slice(0, 2), links);
  assert.equal(after[1][COL.files].split(',\n').length, 3);
  assert.doesNotMatch(after[1][COL.files], /evil/);
});

test('bad row numbers and other sheets are refused', () => {
  save();
  for (const bad of [0, 1, 3, 2.5, 'x', '', null, -1]) assert.throws(() => update(form(), bad), /not found/);
  const users = app.sheet('Permission');
  for (const name of ['Permission', 'Master Report', '', undefined]) assert.throws(() => app.call('updateRepairData', form(), 2, name), /cannot be edited/);
  assert.deepEqual(app.sheet('Permission'), users);
});

test('files over 20MB are refused', () => {
  const big = { name: 'a.txt', mimeType: 'text/plain', data: 'A'.repeat(Math.ceil(21 * 1024 * 1024 / 0.75)) };
  assert.throws(() => save({ files: [big] }), /20MB/);
  assert.equal(rows().length, 0);
});

test('search rows carry row number and sheet name', () => {
  save({ sn: 'A' }); save({ sn: 'B' });
  const r = app.call('searchRecords', 'b', 'sn', '', '', '', '', '', '')[0];
  assert.equal(r.length, 26);
  assert.deepEqual(r.slice(24), [3, 'Repair Data']);
});
