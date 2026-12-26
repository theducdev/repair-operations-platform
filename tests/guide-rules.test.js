const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./gas-emulator');

const PIXEL = { name: 'a.jpg', mimeType: 'image/jpeg', data: Buffer.from('fake image').toString('base64') };
function start() {
  const app = loadApp({});
  app.setup();
  app.addUser('editor@example.com', 'Editor', 'pw-editor');
  const article = (extra) => Object.assign({ category: 'Repair Knowledge', title: 'New article', content: 'Text', errorCodes: [], images: [], userEmail: 'editor@example.com', userPin: 'pw-editor' }, extra);
  return { app, article, newest: () => app.call('getRepairGuideData').pop(), rows: () => app.call('getRepairGuideData').length };
}

test('an article is stored with author and time and shown last', () => {
  const { app, article, newest } = start();
  assert.equal(app.call('saveRepairGuide', article({ content: 'line 1\nline 2' })).ok, true);
  const row = newest();
  assert.deepEqual([row[0], row[1], row[2], row[5]], ['Repair Knowledge', 'New article', 'line 1<br>line 2', 'editor@example.com']);
  assert.match(row[6], /^\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d$/);
});

test('HTML in an article is shown as text', () => {
  const { app, article, newest } = start();
  app.call('saveRepairGuide', article({ title: '<img src=x onerror=alert(1)>', content: '<script>alert("1")</script> & <b>' }));
  const row = newest();
  assert.equal(row[1], '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(row[2], '&lt;script&gt;alert("1")&lt;/script&gt; &amp; &lt;b&gt;');
  assert.equal(app.sheet('Repair Guide').pop()[2], '<script>alert("1")</script> & <b>');
});

test('images appear at their token, unused ones at the end, unknown tokens stay', () => {
  const { app, article, newest } = start();
  app.call('saveRepairGuide', article({ content: 'A[Img 2]B[Img 9]', images: [PIXEL, PIXEL] }));
  assert.match(newest()[2], /^A<a href="[^"]+" target="_blank"><img [^>]+><\/a>B\[Img 9\]<a href="[^"]+" target="_blank"><img [^>]+><\/a>$/);
});

test('troubleshooting articles need a known code and feed the hints', () => {
  const { app, article, rows } = start();
  const fault = { category: 'Troubleshooting', title: 'Fix "it"' };
  assert.equal(app.call('saveRepairGuide', article(fault)).ok, false);
  assert.equal(app.call('saveRepairGuide', article({ ...fault, errorCodes: ['X99-9999'] })).ok, false);
  assert.equal(rows(), 31);
  assert.equal(app.call('saveRepairGuide', article({ ...fault, errorCodes: ['F01-0001', 'X99-9999'] })).ok, true);
  assert.deepEqual(app.call('getGuideHintMap')['F01-0001'], ['Fix "it"']);
});

test('incomplete or invalid articles are refused', () => {
  const { app, article, rows } = start();
  [{ category: 'Other' }, { title: ' ' }, { content: ' ' }, { images: Array(11).fill(PIXEL) }, { images: [{ ...PIXEL, mimeType: 'image/svg+xml' }] }]
    .forEach((bad) => assert.equal(app.call('saveRepairGuide', article(bad)).ok, false));
  assert.throws(() => app.call('saveRepairGuide', article({ content: 'x'.repeat(60000), images: [PIXEL] })));
  assert.equal(rows(), 31);
});

test('guests and wrong passcodes cannot add articles', () => {
  const { app, article, rows } = start();
  assert.throws(() => app.call('saveRepairGuide', article({ userEmail: '', userPin: '' })));
  assert.throws(() => app.call('saveRepairGuide', article({ userPin: 'wrong' })));
  assert.equal(rows(), 31);
});

test('only https image links are drawn', () => {
  const { app } = start();
  assert.equal(app.g.guideImageHtml_('javascript:alert(1)'), '');
});
