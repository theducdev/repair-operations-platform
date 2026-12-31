const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./gas-emulator');

const NOW = '2026-12-26T09:00:00+07:00', TZ = 'Asia/Ho_Chi_Minh';
const HAN = /[\u3400-\u9fff]/;

function start() {
  const app = loadApp({ now: NOW, timeZone: TZ }), owner = app.setup();
  app.addUser('editor@example.com', 'Editor', 'edit-pass');
  const su = { userEmail: owner.email, userPin: owner.pin };
  const save = (groups) => app.call('saveMailSettings', { groups, ...su });
  return { app, su, save, editor: { userEmail: 'editor@example.com', userPin: 'edit-pass' } };
}
const group = (name, extra) => ({ name, to: [], cc: [], daily: true, code: true, ...extra });
const wip = (app, count, oem = 'DCN', type = 'Machine Repair') => app.setSheet('Repair Data', app.sheet('Repair Data').slice(0, 1).concat(
  Array.from({ length: count }, (_, i) => { const r = Array(24).fill(''); r[0] = oem; r[4] = 'SN' + i; r[6] = '2026/12/20'; r[12] = 'on going'; r[23] = type; return r; })));
const at = (iso) => new Date(iso);
const trigger = (app, kind, su) => {
  app.call('setScheduleEnabled', { kind, enabled: true, ...su });
  return app.g.ScriptApp.getProjectTriggers()[0].getUniqueId();
};

test('invalid lists are rejected and nothing is stored', () => {
  const { app, su, save } = start(), before = JSON.stringify(app.call('getMailSettings', su).groups);
  const bad = [[group(' ')], [group('DCN'), group('dcn')], [group('DCN', { to: ['not-an-email'] })], [group('DCN', { cc: ['a@b.co,c@d.co'] })], [group('DCN', { to: 'a@b.co' })], 'x'];
  bad.forEach((g) => { const r = save(g); assert.equal(r.ok, false); assert.ok(r.message && !HAN.test(r.message)); });
  assert.equal(JSON.stringify(app.call('getMailSettings', su).groups), before);
});

test('lists are stored trimmed, without repeats, and read back', () => {
  const { app, su, save } = start();
  const r = save([group('CTU', { to: [' a@x.co ', 'A@x.co', ''], cc: ['a@x.co', 'b@x.co'], daily: false })]);
  assert.equal(r.ok, true);
  assert.deepEqual(app.call('getMailSettings', su).groups, [{ name: 'CTU', to: ['a@x.co'], cc: ['b@x.co'], daily: false, code: true }]);
  assert.deepEqual(r.knownFactories, ['FVN-DCN', 'CBT', 'CTU']);
});

test('lists over the 9KB property limit give a clear error', () => {
  const r = start().save(Array.from({ length: 12 }, (_, n) => group('SITE' + n, { to: Array.from({ length: 45 }, (_, i) => 'person' + i + '@example.com') })));
  assert.equal(r.ok, false);
  assert.match(r.message, /9KB/);
});

test('every mail function refuses editors and visitors', () => {
  const { app, editor } = start();
  ['getMailSettings', 'saveMailSettings', 'setScheduleEnabled', 'sendDailyReportTest', 'sendCodeDigestTest'].forEach((fn) => {
    [editor, {}, undefined].forEach((auth) => assert.throws(() => app.call(fn, auth), /Superuser/));
  });
  ['sendDailyReportEmails', 'sendErrorCodeDigest'].forEach((fn) => {
    [undefined, {}, { triggerUid: 'guess' }].forEach((e) => assert.throws(() => app.call(fn, e), /owner/));
  });
  assert.equal(app.mails.length, 0);
});

test('a schedule has one trigger when enabled twice and none when disabled', () => {
  const { app, su } = start();
  const count = () => app.g.ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'sendDailyReportEmails').length;
  const set = (enabled) => app.call('setScheduleEnabled', { kind: 'daily', enabled, ...su });
  set(true);
  assert.equal(set(true).status.daily.enabled, true);
  assert.equal(count(), 1);
  assert.equal(set(false).status.daily.enabled, false);
  assert.equal(count(), 0);
  assert.equal(app.call('setScheduleEnabled', { kind: 'constructor', enabled: true, ...su }).ok, false);
});

test('High WIP warning appears above 30 machines only', () => {
  const { app, su } = start();
  const send = () => { app.call('sendDailyReportTest', { factory: 'DCN', ...su }); return app.mails[app.mails.length - 1]; };
  wip(app, 30);
  const normal = send();
  wip(app, 31);
  const high = send();
  assert.doesNotMatch(normal.subject + normal.htmlBody, /High WIP/);
  assert.match(high.subject, /\[FVN-DCN\] Daily Repair Report \(Báo cáo sửa chữa hằng ngày\) - High WIP/);
  assert.match(high.htmlBody, /High WIP: 31/);
  assert.equal(high.to, su.userEmail);
  assert.deepEqual(Object.keys(high.inlineImages).sort(), ['board', 'machine']);
  assert.ok(!HAN.test(high.subject + high.htmlBody));
  wip(app, 40, 'DCN', 'Board Repair');
  assert.doesNotMatch(send().subject, /High WIP/);
});

test('the scheduled report goes only to sites that are on and have a recipient', () => {
  const { app, su, save } = start();
  save([group('DCN', { to: ['a@x.co'] }), group('CBT'), group('CTU', { to: ['c@x.co'], daily: false })]);
  app.g.sendDailyReportEmails({ triggerUid: trigger(app, 'daily', su) });
  assert.deepEqual(app.mails.map((m) => m.to), ['a@x.co']);
  assert.match(app.call('getMailSettings', su).status.daily.lastRun, /sent .*: 1$/);
});

test('one failing site is recorded and does not stop the others', () => {
  const { app, su, save } = start(), real = app.g.MailApp.sendEmail;
  save([group('DCN', { to: ['a@x.co'] }), group('CBT', { to: ['b@x.co'] })]);
  app.g.MailApp.sendEmail = (m) => { if (m.to === 'a@x.co') throw new Error('quota'); return real.call(app.g.MailApp, m); };
  app.g.sendDailyReportEmails({ triggerUid: trigger(app, 'daily', su) });
  assert.deepEqual(app.mails.map((m) => m.to), ['b@x.co']);
  assert.match(app.call('getMailSettings', su).status.daily.lastRun, /failed .*DCN: quota/);
});

test('digest: each person once, each code once, also at the boundary second', () => {
  const { app, su, save } = start();
  save([group('DCN', { to: ['a@x.co'], cc: ['b@x.co'] }), group('CBT', { to: ['A@x.co', 'c@x.co'], cc: ['c@x.co', 'B@x.co'] })]);
  const uid = trigger(app, 'code', su), run = () => app.g.sendErrorCodeDigest({ triggerUid: uid });
  const add = (desc) => assert.equal(app.call('saveDefectCode', { desc, ...su }).ok, true);
  app.setNow(at('2026-12-26T10:00:00+07:00')); add('First new defect');
  app.setNow(at('2026-12-26T22:00:00+07:00')); add('Boundary defect'); run();
  assert.equal(app.mails.length, 1);
  assert.equal(app.mails[0].to, 'a@x.co,c@x.co');
  assert.equal(app.mails[0].cc, 'b@x.co');
  assert.match(app.mails[0].htmlBody, /First new defect/);
  assert.doesNotMatch(app.mails[0].htmlBody, /Boundary defect/);
  assert.equal(app.mails[0].attachments.length, 1);
  app.setNow(at('2026-12-27T22:00:00+07:00')); run();
  assert.equal(app.mails.length, 2);
  assert.match(app.mails[1].htmlBody, /Boundary defect/);
  assert.doesNotMatch(app.mails[1].htmlBody, /First new defect/);
  app.setNow(at('2026-12-28T22:00:00+07:00')); run();
  assert.equal(app.mails.length, 2);
  assert.match(app.call('getMailSettings', su).status.code.lastRun, /no new code/);
});

test('a failed digest is recorded and sent again next time', () => {
  const { app, su, save } = start(), real = app.g.MailApp.sendEmail;
  save([group('DCN', { to: ['a@x.co'] })]);
  const uid = trigger(app, 'code', su);
  app.call('saveDefectCode', { desc: 'Retry defect', ...su });
  app.setNow(at('2026-12-26T22:00:00+07:00'));
  app.g.MailApp.sendEmail = () => { throw new Error('quota'); };
  assert.throws(() => app.g.sendErrorCodeDigest({ triggerUid: uid }), /quota/);
  const status = app.call('getMailSettings', su).status.code;
  assert.match(status.lastRun, /failed .*quota/);
  assert.equal(status.pendingDefect, 1);
  app.g.MailApp.sendEmail = real;
  app.g.sendErrorCodeDigest({ triggerUid: uid });
  assert.match(app.mails[0].htmlBody, /Retry defect/);
});
