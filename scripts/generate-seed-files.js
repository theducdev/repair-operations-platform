// Generates gas/seed-*.gs and gas/legacy-value-map.gs from the original catalogue and scripts/catalog-translations.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const HAN = /[\u3400-\u9fff]/;
const REPAIR_TYPES = { '機台維修 (Machine)': 'Machine Repair', '小板維修 (Board)': 'Board Repair' };
const GUIDE_CATEGORIES = { '異常排除說明': 'Troubleshooting', '維修知識分享': 'Repair Knowledge', '測試指令說明': 'Test Commands' };
const NO_COMMAND = ['無指令', '(no command)'];

const readLines = (name) => fs.readFileSync(path.join(__dirname, 'catalog-translations', name), 'utf8').replace(/\r/g, '').replace(/\n$/, '').split('\n');
const readCatalog = () => JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/original-catalog.json'), 'utf8'));
const decode = (html) => String(html).replace(/<br>/g, '\n').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const brackets = (text) => String(text || '').split('\n').filter(Boolean).map((s) => '[' + s.split(NO_COMMAND[0]).join(NO_COMMAND[1]) + ']').join('');

/** code -> {text, note} */
function readCodeTranslations(name) {
  const out = {};
  readLines(name).filter(Boolean).forEach((line) => {
    const [code, text, ...note] = line.split('|');
    if (out[code]) throw new Error('Duplicate translation: ' + code);
    out[code] = { text, note: note.join('|') };
  });
  return out;
}

/** Picks the translation; untranslated originals must contain no Han characters. */
function translateField(code, original, translated) {
  if (!original) {
    if (translated) throw new Error(code + ': the original is empty but a translation exists');
    return '';
  }
  if (translated) return translated;
  if (HAN.test(original)) throw new Error(code + ': missing translation for ' + original);
  return original;
}

/** Splits an article into plain text with [Img N] tokens and the list of image links. */
function parseArticle(html) {
  const urls = [];
  const text = decode(String(html).replace(/<a href="([^"]+)" target="_blank"><img[^>]*><\/a>/g, (m, url) => {
    urls.push(url);
    return '[Img ' + urls.length + ']';
  }));
  return { text, urls };
}

/** Article number -> {title, lines}; each line replaces one source line that contains Han characters. */
function readGuideTranslations() {
  const out = [];
  readLines('guide-articles.txt').forEach((line) => {
    const m = /^#(\d+)(?: (.*))?$/.exec(line);
    if (m) out[Number(m[1])] = { title: m[2] || '', lines: [] };
    else out[out.length - 1].lines.push(line);
  });
  return out;
}

function translateArticle(index, row, translation) {
  const { text, urls } = parseArticle(row[2]), queue = translation.lines.slice(), source = text.split('\n');
  const needed = source.filter((l) => HAN.test(l)).length;
  if (needed !== queue.length) throw new Error('Guide #' + index + ': ' + needed + ' source lines, ' + queue.length + ' translated lines');
  const pairs = [];
  const lines = source.map((l) => {
    if (!HAN.test(l)) return l;
    const next = queue.shift();
    pairs.push([l, next]);
    return next;
  });
  const title = decode(row[1]);
  if (HAN.test(title) !== !!translation.title) throw new Error('Guide #' + index + ': title translation missing or not needed');
  if (translation.title) pairs.push([title, translation.title]);
  return { title: translation.title || title, content: lines.join('\n'), urls, pairs };
}

function generate() {
  const catalog = readCatalog(), locations = {}, pairs = [];
  const track = (where, from, to) => { if (from !== to) pairs.push({ where, from, to }); };
  readLines('menu-locations.txt').filter(Boolean).forEach((line) => {
    const [from, to] = line.split(' => ');
    locations[from] = to;
    track('menu', from, to);
  });
  const menu = catalog.menu.map((row) => row.map((v, col) => {
    if (HAN.test(v) && col !== 9 && !locations[v]) throw new Error('Menu value without translation: ' + v);
    return locations[v] || v;
  }));
  const testVi = readCodeTranslations('test-codes.txt'), defectVi = readCodeTranslations('defect-codes.txt');
  const pick = (map, code, original, note) => {
    const t = map[code] || { text: '', note: '' };
    const out = [translateField(code, original, t.text), translateField(code + ' note', note, t.note)];
    track(code, original, out[0]);
    track(code + ' note', note, out[1]);
    return out;
  };
  const test = catalog.test.map((r) => [r[0], r[1], r[2], r[3], r[4], ...pick(testVi, r[0], r[8], r[5]), brackets(r[6]), brackets(r[9])]);
  const defect = catalog.defect.map((r) => [r[0], r[1], ...pick(defectVi, r[0], r[2], r[3])]);
  const known = new Set(catalog.test.concat(catalog.defect).map((r) => r[0]));
  Object.keys(testVi).concat(Object.keys(defectVi)).forEach((c) => { if (!known.has(c)) throw new Error('Unknown code ' + c); });

  const guideVi = readGuideTranslations(), articles = catalog.guide.slice(1);
  if (guideVi.length !== articles.length) throw new Error('Expected ' + articles.length + ' translated articles, got ' + guideVi.length);
  const guide = articles.map((r, i) => {
    const a = translateArticle(i, r, guideVi[i]);
    a.pairs.forEach(([from, to]) => track('guide #' + i, from, to));
    const codes = r[4].match(/[A-Z]\d{2}-\d{4}|EC\d{3,}/g) || [];
    return [GUIDE_CATEGORIES[r[0]], a.title, a.content, codes.length ? JSON.stringify(codes) : '', a.urls.length ? JSON.stringify(a.urls) : '', decode(r[5]), r[6], decode(r[3])];
  });
  return { menu, test, defect, guide, legacy: Object.assign({}, REPAIR_TYPES, locations), pairs };
}
module.exports = { generate, readCatalog, decode, HAN, GUIDE_CATEGORIES, NO_COMMAND };

if (require.main === module) {
  const out = generate();
  const write = (file, fn, about, rows) => fs.writeFileSync(path.join(root, 'gas', file),
    `// Generated by scripts/generate-seed-files.js. ${about}\nfunction ${fn}() {\n  return [\n${rows.map((r) => '    ' + JSON.stringify(r)).join(',\n')}\n  ];\n}\n`);
  write('seed-menu.gs', 'seedMenuRows_', 'Dropdown catalogue, first row is the header.', out.menu);
  write('seed-test-codes.gs', 'seedTestCodeRows_', 'Code, category, flow no., flow name, description, Vietnamese, note, [cmd][cmd], [keyword][keyword].', out.test);
  write('seed-defect-codes.gs', 'seedDefectCodeRows_', 'Code, description, Vietnamese, remark.', out.defect);
  write('seed-guide.gs', 'seedGuideRows_', 'Category, title, content, codes JSON, image links JSON, creator, created at, old remark.', out.guide);
  fs.writeFileSync(path.join(root, 'gas/legacy-value-map.gs'), `// Generated by scripts/generate-seed-files.js.
/** Turns values used by the original platform into the ones used here. Unknown values are returned unchanged. */
function legacyValue_(value) {
  return Object.prototype.hasOwnProperty.call(LEGACY_VALUES_, value) ? LEGACY_VALUES_[value] : value;
}
const LEGACY_VALUES_ = ${JSON.stringify(out.legacy, null, 2)};
`);
  console.log('menu', out.menu.length - 1, 'test', out.test.length, 'defect', out.defect.length, 'guide', out.guide.length, 'legacy values', Object.keys(out.legacy).length);
}
