// The seeded catalogue must give the same answers as the original platform, apart from translated columns.
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./gas-emulator');
const { generate, readCatalog, HAN, GUIDE_CATEGORIES, NO_COMMAND } = require('../scripts/generate-seed-files');
const { checkTranslations } = require('../scripts/check-translation-keeps-technical-tokens');

const original = readCatalog();
const app = loadApp({});
app.setup();
// Setup copies the images to a new Drive, so file ids differ.
const anyFile = (html) => html.replace(/\/d\/[\w-]+/g, '/d/ID');
const commands = (text) => text.split(NO_COMMAND[0]).join(NO_COMMAND[1]);

test('menu preserves existing columns and exposes the renamed site and SKU column', () => {
  const menu = app.call('getDropdownData');
  assert.equal(menu.length, 174);
  menu.forEach((row, i) => row.forEach((v, c) => {
    if (c >= 13) assert.equal(v, '');
    else if (i && [0, 1, 8].includes(c) && original.menu[i][c] === 'DCN') assert.equal(v, 'FVN-DCN');
    else if (c === 12 && HAN.test(original.menu[i][c])) assert.ok(v && !HAN.test(v));
    else assert.equal(v, original.menu[i][c]);
  }));
  assert.equal(new Set(menu.flat().filter((v) => HAN.test(v))).size, 7);
});

test('test codes match the original in every untranslated column', () => {
  const rows = app.call('getErrorCodes').test;
  assert.equal(rows.length, 327);
  rows.forEach((r, i) => {
    const o = original.test[i];
    [0, 1, 2, 3, 4, 7, 9].forEach((c) => assert.equal(r[c], o[c], o[0] + ' column ' + c));
    assert.equal(r[6], commands(o[6]));
    [5, 8].forEach((c) => { assert.equal(r[c] === '', o[c] === '', o[0]); assert.ok(!HAN.test(r[c])); });
  });
});

test('defect codes match the original in every untranslated column', () => {
  const rows = app.call('getErrorCodes').defect;
  assert.equal(rows.length, 101);
  rows.forEach((r, i) => {
    const o = original.defect[i];
    [0, 1, 4].forEach((c) => assert.equal(r[c], o[c]));
    [2, 3].forEach((c) => { assert.equal(r[c] === '', o[c] === ''); assert.ok(!HAN.test(r[c])); });
  });
});

test('guide articles keep order, codes, author, time, images and untranslated lines', () => {
  const rows = app.call('getRepairGuideData');
  assert.equal(rows.length, 31);
  rows.slice(1).forEach((r, i) => {
    const o = original.guide[i + 1], from = anyFile(o[2]).split('<br>'), to = anyFile(r[2]).split('<br>');
    assert.equal(r[0], GUIDE_CATEGORIES[o[0]]);
    [3, 4, 5, 6, 7].forEach((c) => assert.equal(r[c], o[c], 'article ' + i + ' column ' + c));
    assert.equal(to.length, from.length);
    from.forEach((line, n) => { if (HAN.test(line)) assert.ok(!HAN.test(to[n])); else assert.equal(to[n], line); });
    assert.equal((r[2].match(/<img /g) || []).length, (o[2].match(/<img /g) || []).length);
  });
});

test('guide hints cover the same nine codes', () => {
  const count = (map) => Object.fromEntries(Object.entries(map).map(([k, v]) => [k, v.length]).sort());
  const hints = app.call('getGuideHintMap');
  assert.equal(Object.keys(hints).length, 9);
  assert.deepEqual(count(hints), count(original.hint));
});

test('translations keep numbers, commands and technical terms', () => {
  assert.deepEqual(checkTranslations().problems, []);
});

test('values of the original platform are converted, others stay', () => {
  const legacy = app.g.legacyValue_;
  assert.equal(legacy('機台維修 (Machine)'), 'Machine Repair');
  assert.equal(legacy('小板維修 (Board)'), 'Board Repair');
  const locations = new Set(app.call('getDropdownData').map((r) => r[12]));
  const converted = Object.keys(generate().legacy).filter((k) => /^LO/.test(k));
  assert.equal(converted.length, 35);
  converted.forEach((k) => assert.ok(locations.has(legacy(k)), k));
  ['EC066_Bent Pin', 'LO1-1_Mac', '', 'constructor'].forEach((v) => assert.equal(legacy(v), v));
});
