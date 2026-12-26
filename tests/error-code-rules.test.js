const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./gas-emulator');

function start() {
  const app = loadApp({}), login = app.setup(), auth = { userEmail: login.email, userPin: login.pin };
  app.addUser('editor@example.com', 'Editor', 'pw-editor');
  const last = (sheet) => app.sheet(sheet).filter((r) => r[0]).pop();
  return { app, auth, last, codes: () => app.call('getErrorCodes') };
}
const flow = (auth, extra) => Object.assign({ letter: 'F', flowMode: 'existing', flowNo: 'F01', desc: 'brand new symptom', cn: '', note: '', cmds: [], keywords: [] }, auth, extra);

test('defect codes are numbered after the highest existing one', () => {
  const { app, auth, last } = start();
  const res = app.call('saveDefectCode', { desc: ' Cracked lens ', cn: 'Nứt', remark: '=x', ...auth });
  assert.equal(res.ok, true);
  assert.equal(res.code, 'EC102');
  assert.deepEqual(last('ErrorCode_Defect').slice(0, 4), ['EC102', 'Cracked lens', 'Nứt', '=x']);
  assert.equal(last('ErrorCode_Defect')[5], auth.userEmail);
  assert.ok(app.g.getErrorCodes().defect.some((r) => r[4] === '【EC102】Cracked lens'));
  assert.equal(app.call('saveDefectCode', { desc: 'Another', ...auth }).code, 'EC103');
});

test('duplicate defect descriptions are refused regardless of case and spacing', () => {
  const { app, auth, codes } = start();
  const res = app.call('saveDefectCode', { desc: 'bent   PIN', ...auth });
  assert.deepEqual([res.ok, res.duplicate], [false, true]);
  assert.equal(codes().defect.length, 101);
  assert.equal(app.call('saveDefectCode', { desc: '  ', ...auth }).ok, false);
});

test('only a Superuser can create codes', () => {
  const { app, codes } = start();
  const editor = { userEmail: 'editor@example.com', userPin: 'pw-editor' };
  [editor, {}, { userEmail: 'editor@example.com', userPin: 'wrong' }].forEach((who) => {
    assert.throws(() => app.call('saveDefectCode', { desc: 'x1', ...who }));
    assert.throws(() => app.call('saveTestCode', flow(who)));
  });
  assert.deepEqual([codes().test.length, codes().defect.length], [327, 101]);
});

test('a test code in an existing flow takes the next number and stores lists in brackets', () => {
  const { app, auth, last, codes } = start();
  const res = app.call('saveTestCode', flow(auth, { cmds: ['snake -a', ' ls '], keywords: ['fail', 'timeout'] }));
  assert.equal(res.code, 'F01-0003');
  assert.deepEqual(last('ErrorCode_Test').slice(7, 9), ['[snake -a][ls]', '[fail][timeout]']);
  const row = codes().test.pop();
  assert.equal(row[6], 'snake -a\nls');
  assert.equal(row[9], 'fail\ntimeout');
  assert.equal(row[7], '【F01-0003】' + row[3] + '-brand new symptom');
});

test('a new flow gets the next flow number and starts at 0001; repeated flow names are refused', () => {
  const { app, auth, codes } = start();
  const top = Math.max(...codes().test.filter((r) => r[1] === 'F').map((r) => Number(r[2].slice(1))));
  const res = app.call('saveTestCode', flow(auth, { flowMode: 'new', flowNo: '', flowName: 'My flow' }));
  assert.equal(res.code, 'F' + String(top + 1).padStart(2, '0') + '-0001');
  const again = app.call('saveTestCode', flow(auth, { flowMode: 'new', flowName: ' my  FLOW ', desc: 'other' }));
  assert.deepEqual([again.ok, again.duplicate], [false, true]);
  assert.equal(app.call('saveTestCode', flow(auth, { flowMode: 'new', flowName: '' })).ok, false);
});

test('a repeated description is refused in the same flow and needs confirmation in another', () => {
  const { app, auth, codes } = start();
  const same = app.call('saveTestCode', flow(auth, { desc: 'PACKET lost' }));
  assert.deepEqual([same.ok, same.duplicate], [false, true]);
  const other = flow(auth, { flowNo: 'F03', desc: 'Packet Lost' });
  const ask = app.call('saveTestCode', other);
  assert.deepEqual([ask.ok, ask.needConfirm], [false, true]);
  assert.equal(codes().test.length, 327);
  assert.equal(app.call('saveTestCode', { ...other, force: true }).code, 'F03-0004');
});

test('invalid input is refused', () => {
  const { app, auth, codes } = start();
  [{ cmds: ['a][b'] }, { keywords: ['a][b'] }, { letter: 'Z' }, { desc: '' }, { flowNo: 'F99' }].forEach((bad) => {
    assert.equal(app.call('saveTestCode', flow(auth, bad)).ok, false);
  });
  assert.equal(codes().test.length, 327);
});

test('bracket lists survive a round trip', () => {
  const { app } = start();
  assert.equal(app.g.packBrackets_(app.g.unpackBrackets_('[a][b c]').split('\n')), '[a][b c]');
  assert.equal(app.g.unpackBrackets_('plain'), 'plain');
  assert.equal(app.g.unpackBrackets_(''), '');
});
