const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./gas-emulator');

function fixture() {
  const app = loadApp({});
  const owner = app.setup();
  const admin = { userEmail: owner.email, userPin: owner.pin };
  const editor = { userEmail: 'editor@example.test', userPin: 'edit' };
  app.addUser(editor.userEmail, 'Editor', editor.userPin);
  return { app, admin, editor };
}

test('Apps Script doGet renders Master Data and SKU lookup in the top-level template', () => {
  const { app } = fixture();
  const html = app.page().getContent();
  assert.match(html, /id="page-master-data"/);
  assert.match(html, /function refreshSkuSuggestions\(/);
  assert.doesNotMatch(html, /<\?!= include\(/);
});

test('Master Data operations require Admin and maintain the category cascade', () => {
  const { app, admin, editor } = fixture();
  for (const method of ['getMasterData', 'saveMasterMenuItem', 'editErrorCode']) {
    assert.throws(() => app.call(method, editor), /Superuser/);
    assert.throws(() => app.call(method, {}), /Superuser/);
  }
  const save = (data) => app.call('saveMasterMenuItem', { ...data, ...admin });
  const add = (kind, value, parent) => save({ kind, value, parent, action: 'add' });
  add('category', 'Demo Category');
  add('location', 'U1', 'Demo Category');
  assert.throws(() => add('location', 'U1', 'Missing'), /existing Category/);
  assert.throws(() => add('location', 'U1', 'Demo Category'), /already exists/);
  assert.throws(() => save({ kind: 'category', action: 'remove', before: 'Demo Category' }), /entries under/);
  save({ kind: 'category', action: 'edit', before: 'Demo Category', value: 'Renamed Category' });
  assert.ok(app.call('getDropdownData').some((r) => r[11] === 'Renamed Category' && r[12] === 'U1'));
  const ticket = { sn: 'DEMO', category: 'Renamed Category', location: 'U1', ...editor };
  assert.throws(() => app.call('saveRepairData', { ...ticket, category: 'CA1_Main_Board' }, 'rma'), /belongs/);
  app.call('saveRepairData', ticket, 'rma');
  save({ kind: 'location', action: 'remove', before: 'U1', beforeParent: 'Renamed Category' });
  app.call('updateRmaData', { ...ticket, kid: 'Edited after retirement' }, 2);
  assert.equal(app.call('searchMRRecords', {})[0][16], 'U1');
  add('sku', '000123');
  assert.ok(app.call('getDropdownData').some((r) => r[13] === '000123'));
});

test('Modify edits all four Error Code views and reserves retired identifiers', () => {
  const { app, admin } = fixture();
  const edit = (data) => app.call('editErrorCode', { ...data, ...admin });
  const { test: codes, defect } = app.call('getErrorCodes');
  const example = codes.find((r) => r[6] && r[9]);
  const code = example[0], cmd = example[6].split('\n')[0], keyword = example[9].split('\n')[0];
  edit({ kind: 'cmd', code, before: cmd, value: 'DEMO CMD' });
  edit({ kind: 'kw', code, before: keyword, value: 'DEMO KEYWORD' });
  edit({ kind: 'test', code, values: { desc: 'Updated test', vi: 'Demo', cmds: 'DEMO CMD', keywords: 'DEMO KEYWORD' } });
  const updated = app.call('getMasterData', admin).codes.test.find((r) => r[0] === code);
  assert.deepEqual([updated[4], updated[6], updated[9]], ['Updated test', 'DEMO CMD', 'DEMO KEYWORD']);
  const last = defect.at(-1)[0];
  edit({ kind: 'defect', code: last, values: { desc: 'Updated defect' } });
  assert.equal(app.call('getErrorCodes').defect.at(-1)[1], 'Updated defect');
  edit({ kind: 'defect', code: last, action: 'remove' });
  assert.ok(!app.call('getErrorCodes').defect.some((r) => r[0] === last));
  assert.ok(Number(app.call('saveDefectCode', { ...admin, desc: 'New defect after retirement' }).code.slice(2)) >
    Number(last.slice(2)));
});

test('DemoV1 prepares all available catalogues and leaves the customer location data and translations intact', () => {
  const { app } = fixture();
  const prepared = app.runAsOwner('previewDemoV1Catalog');
  assert.equal(prepared.site, 'FVN-DCN');
  assert.deepEqual([prepared.models, prepared.builds, prepared.stations, prepared.operators, prepared.testCodes], [17, 16, 7, 6, 327]);
  const catalog = app.g.prepareDemoV1Catalog_(app.call('getDropdownData'), app.sheet('ErrorCode_Test'));
  assert.equal(catalog.menu[1][10], 'CA1_Main_Board');
  assert.equal(catalog.menu[1][12], 'LO1-1_Mac');
  assert.equal(catalog.codes[1][5], app.sheet('ErrorCode_Test')[1][5]);
  assert.equal(catalog.codes[0][13], 'Chinese Description');
});

test('Admin can add, modify and retire each Menu-backed catalogue', () => {
  const { app, admin } = fixture();
  const save = (kind, action, values) => app.call('saveMasterMenuItem', { ...admin, kind, action, ...values });
  const parents = { model: 'FVN-DCN', operator: 'FVN-DCN', location: 'CA1_Main_Board', sku: 'NCF2' };
  for (const kind of ['site', 'model', 'build', 'sku', 'station', 'status', 'operator', 'category', 'location', 'responsibility']) {
    const value = 'Demo ' + kind, parent = parents[kind] || '', revised = value + ' revised';
    const contains = (result, text) => result.lists[kind].some((item) => item.value === text && item.parent === parent);
    assert.ok(contains(save(kind, 'add', { value, parent }), value));
    assert.ok(contains(save(kind, 'edit', { before: value, beforeParent: parent, value: revised, parent }), revised));
    assert.ok(!contains(save(kind, 'remove', { before: revised, beforeParent: parent }), revised));
  }
});

test('Owner provisions the specified Admin and User without duplicating permission rows on rerun', () => {
  const { app } = fixture();
  app.runAsOwner('provisionNexthopAccounts');
  const before = app.sheet('Permission');
  app.runAsOwner('provisionNexthopAccounts');
  assert.deepEqual(app.sheet('Permission'), before);
  const admin = before.find((r) => r[0] === 'Lctepisod2@gmail.com');
  const editor = before.find((r) => r[0] === 'fvn.nexthop.share@gmail.com');
  assert.equal(app.call('getUserRole', admin[0], admin[2]).isSuperuser, true);
  assert.equal(app.call('getUserRole', editor[0], editor[2]).isEditor, true);
  assert.equal(app.call('getUserRole', editor[0], editor[2]).isSuperuser, false);
});

test('Category Location workbook preparation rejects baseline drift and preserves other Menu columns', () => {
  const { app, admin } = fixture();
  const lists = app.call('getMasterData', admin).lists;
  const menu = app.call('getDropdownData');
  const payload = {
    baseline: {
      categories: lists.category.map((item) => item.value),
      pairs: lists.location.map((item) => [item.parent, item.value])
    },
    replacement: {
      categories: ['NH1_Switch_Board', 'NH2_CPU_Board'],
      pairs: [['NH1_Switch_Board', 'U1'], ['NH2_CPU_Board', 'U1']]
    }
  };
  const prepare = (data) => app.g.prepareCategoryLocationReview_(menu, data);
  const next = prepare(payload);
  assert.deepEqual(Array.from(next[1].slice(10, 13)), ['NH1_Switch_Board', 'NH1_Switch_Board', 'U1']);
  assert.deepEqual(Array.from(next[2].slice(10, 13)), ['NH2_CPU_Board', 'NH2_CPU_Board', 'U1']);
  assert.ok(next.slice(3).every((row) => row.slice(10, 13).every((value) => value === '')));
  next.forEach((row, i) => assert.deepEqual(row.slice(0, 10), menu[i].slice(0, 10)));
  assert.throws(() => prepare({ ...payload, baseline: { ...payload.baseline, pairs: payload.baseline.pairs.slice(1) } }), /baseline/);
  assert.throws(() => prepare({
    ...payload, replacement: { ...payload.replacement, pairs: [['NH9_Unknown', 'U1']] }
  }), /invalid/);
  assert.throws(() => app.call('applyCategoryLocationReview_', payload), /not a function/);
});

test('Legacy deployments can read daily snapshots written during the handover', () => {
  const { app } = fixture();
  app.props.MAIL_GROUPS = JSON.stringify([{ name: 'DCN', daily: true }]);
  app.runAsOwner('recordDailyRepairSnapshot');
  const siteColumn = app.sheet('WIP_History').slice(1).map((row) => row[1]);
  assert.deepEqual(siteColumn, ['DCN', 'DCN']);
  assert.equal(app.call('getWipDashboardData').factories[0].name, 'FVN-DCN');
});
