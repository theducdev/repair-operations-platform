const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./gas-emulator');

const g = loadApp({ now: '2026-12-26T10:00:00+07:00', timeZone: 'Asia/Ho_Chi_Minh' }).g;
const plain = (v) => JSON.parse(JSON.stringify(v));

/** Ticket row from named fields. */
function row(over) {
  const base = { oem: 'DCN', projectName: 'NCF2', sn: 'A1', failureDate: '2026/12/1', status: 'on going', repairType: 'Machine Repair' };
  const data = Object.assign(base, over);
  return FIELDS.map((f) => (data[f] === undefined ? '' : String(data[f])));
}
const FIELDS = ['oem', 'projectName', 'build', 'skuNo', 'sn', 'failureStation', 'failureDate', 'testFailureCode', 'failureLog', 'action', 'rootCause',
  'responsibility', 'status', 'finishedDate', 'operator', 'category', 'location', 'remark', 'defectCode', 'repairDay', 'lastEdit', 'editor', 'attachment', 'repairType'];
const find = (rows, f) => g.filterRecords_(rows, Object.assign({ type: 'sn' }, f)).map((r) => r[4]);

test('date range includes both ends and reads unpadded dates', () => {
  const rows = ['2026/4/2', '2026/4/3', '2026/4/10', '2026/4/11'].map((d) => row({ sn: d, failureDate: d }));
  assert.deepEqual(plain(find(rows, { start: '2026-04-03', end: '2026-04-10' })), ['2026/4/3', '2026/4/10']);
  assert.deepEqual(plain(find(rows, { start: '2026-04-10' })), ['2026/4/10', '2026/4/11']);
});

test('status filter is case sensitive, open list treats "close" as closed', () => {
  const rows = [row({ sn: '1', status: 'Close' }), row({ sn: '2', status: 'close' }), row({ sn: '3', status: 'Pending' })];
  assert.deepEqual(plain(find(rows, { status: 'Close' })), ['1']);
  assert.deepEqual(plain(g.filterPending_(rows, '').map((r) => r[4])), ['3']);
  assert.equal(g.filterPending_(rows, 'CBT').length, 0);
});

test('only code searches split on commas; text search ignores case and outer spaces', () => {
  const rows = [row({ sn: 'AB12', testFailureCode: '【N01-0001】x', failureLog: 'Memory FAIL' }), row({ sn: 'CD34', testFailureCode: '【F16-0008】y' })];
  assert.equal(find(rows, { type: 'failCode', query: 'n01-0001, F16-0008' }).length, 2);
  assert.equal(find(rows, { query: 'AB12,CD34' }).length, 0);
  assert.deepEqual(plain(find(rows, { query: ' b1 ' })), ['AB12']);
  assert.deepEqual(plain(find(rows, { type: 'message', query: 'memory fail' })), ['AB12']);
  assert.throws(() => g.filterRecords_(rows, { type: 'constructor' }));
});

test('site, model and type filters combine with AND', () => {
  const rows = [row({ sn: '1' }), row({ sn: '2', oem: 'CBT' }), row({ sn: '3', repairType: 'Board Repair', projectName: '' })];
  assert.deepEqual(plain(find(rows, { cm: 'DCN', project: 'NCF2', repairType: 'Machine Repair' })), ['1']);
});

test('statistics use stored repair days and count blanks as Unknown', () => {
  const rows = ['2', '3', '5', '6', ''].map((d) => row({ repairDay: d, failureStation: 'BFT' }));
  const s = plain(g.calculateStatistics_(rows, {}));
  assert.deepEqual(s.repairEfficiency, { '<3 days': 1, '3~5 days': 2, 'over 5 days': 1 });
  assert.deepEqual(s.failureStation, { BFT: 5 });
  assert.deepEqual(s.category, { Unknown: 5 });
  assert.deepEqual(plain(g.calculateStatistics_(rows, { oem: 'CBT' })), { failureStation: {}, responsibility: {}, category: {}, location: {}, repairEfficiency: {} });
});

test('dashboard range is two months back, clamped to short months', () => {
  const days = g.dashDays_('2026-12-26');
  assert.equal(days[0], '2026-10-26');
  assert.equal(days.length, 62);
  assert.equal(g.dashDays_('2026-04-30')[0], '2026-02-28');
  assert.equal(g.dashDays_('2027-01-15')[0], '2026-11-15');
});

test('dashboard: snapshots for past days, live today, finished counts by finished date', () => {
  const rows = [
    row({ status: 'on going' }), row({ status: 'Pending', repairType: '' }), row({ status: 'Verifying', repairType: 'Board Repair' }),
    row({ status: 'Close', finishedDate: '2026/12/25' }), row({ status: 'close', finishedDate: '2026/12/26' }), row({ status: 'on going', oem: 'CTU' })
  ];
  const history = [['2026/12/24', 'DCN', 'machine', '7', '1', '0'], ['2026/12/26', 'DCN', 'machine', '99', '0', '0'], ['2026/12/24', 'CTU', 'machine', '5', '0', '0']];
  const d = plain(g.dashboardSeries_(rows, history, ['DCN'], '2026-12-26')), m = d.factories[0].machine, last = d.days.length - 1;
  assert.equal(d.today, '2026/12/26');
  assert.equal(d.historyRows, 3);
  assert.equal(d.historyLastDate, '2026/12/26');
  assert.deepEqual([m.on[last - 2], m.pe[last - 2], m.on[last - 1]], [7, 1, null]);
  assert.deepEqual([m.on[last], m.pe[last], m.ve[last]], [1, 1, 0]);
  assert.deepEqual(m.out.slice(-3), [0, 1, 1]);
  assert.equal(d.factories[0].machineTotal, 2);
  assert.equal(d.factories[0].boardTotal, 1);
  assert.equal(d.factories.length, 1);
});
