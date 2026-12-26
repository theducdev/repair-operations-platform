// Assembles gas/*.html from the original page, the translation map and a short list of intentional changes.
const fs = require('fs');
const path = require('path');
const { PATCHES, INSERTS } = require('./frontend-intentional-changes');
const root = path.join(__dirname, '..');
const HAN = /[\u3400-\u9fff]/;

// Line ranges of the original page that become separate include files (1-based, inclusive).
const PARTS = [
  ['style', 8, 185], ['script-core', 229, 417], ['page-dashboard', 421, 640], ['page-notify', 642, 835],
  ['page-guide', 837, 1187], ['page-repair-form', 1189, 1528], ['page-master-report', 1530, 1943],
  ['page-records', 1945, 2238], ['page-error-code', 2240, 2681], ['page-advanced', 2683, 2719], ['script-startup', 2723, 2797]
];

function readMap() {
  return fs.readFileSync(path.join(__dirname, 'frontend-translation-map.txt'), 'utf8').split(/\r?\n/)
    .filter((l) => l && !l.startsWith('# ')).map((l) => {
      const m = /^(?:@(\d+) )?(.*?) => (.*)$/.exec(l);
      if (!m) throw new Error('Bad map line: ' + l);
      return { line: m[1] ? Number(m[1]) : 0, from: m[2], to: m[3], used: 0 };
    }).sort((a, b) => b.from.length - a.from.length || b.line - a.line);
}

/** Returns {files: {name: text}, lines, log: [{line, why}], unused}. */
function assembleFrontend() {
  const original = fs.readFileSync(path.join(root, 'reference/original-frontend.html'), 'utf8').replace(/\r/g, '').split('\n');
  const map = readMap(), log = [], lines = original.slice();
  PATCHES.forEach((p) => {
    const hits = p.lines ? p.lines.map((n) => n - 1) : original.map((l, i) => (l.includes(p.find) ? i : -1)).filter((i) => i >= 0);
    if (!p.lines && hits.length !== (p.count || 1)) throw new Error('Patch "' + p.find + '" matched ' + hits.length + ' lines');
    hits.forEach((i) => {
      const next = p.fn(lines[i]);
      if (next === lines[i]) throw new Error('Patch had no effect on line ' + (i + 1));
      lines[i] = next;
      log.push({ line: i + 1, why: p.why });
    });
  });
  lines.forEach((text, i) => {
    if (!HAN.test(text) && !/[：｜「」]/.test(text)) return;
    map.forEach((e) => {
      if ((e.line && e.line !== i + 1) || !text.includes(e.from)) return;
      text = text.split(e.from).join(e.to);
      e.used++;
    });
    lines[i] = text;
  });
  const extra = {};
  INSERTS.forEach((x) => { extra[x.after] = x.text; log.push({ line: x.after, why: x.why, inserted: x.text.length }); });
  const take = (a, b) => {
    const out = [];
    for (let n = a; n <= b; n++) { out.push(lines[n - 1]); if (extra[n]) out.push(...extra[n]); }
    return out;
  };
  const files = {}, index = [];
  let cursor = 1;
  PARTS.forEach(([name, a, b]) => {
    index.push(...take(cursor, a - 1), `<?!= include('${name}'); ?>`);
    files[name] = take(a, b).join('\n') + '\n';
    cursor = b + 1;
  });
  index.push(...take(cursor, lines.length));
  files.index = index.join('\n');
  return { files, lines, original, log, unused: map.filter((e) => !e.used) };
}
module.exports = { assembleFrontend, HAN, root };

if (require.main === module) {
  const out = assembleFrontend();
  Object.keys(out.files).forEach((n) => fs.writeFileSync(path.join(root, 'gas', n + '.html'), out.files[n]));
  console.log('written', Object.keys(out.files).length, 'files; intentional changes:', out.log.length);
  if (out.unused.length) console.log('unused map entries:', out.unused.map((e) => (e.line ? '@' + e.line + ' ' : '') + e.from));
  out.lines.forEach((l, i) => { if (HAN.test(l) || /[：｜「」、。，]/.test(l)) console.log('LEFT', i + 1, l.trim().slice(0, 170)); });
}
