// Proves that gas/*.html is the original page plus translation plus the listed intentional changes.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { assembleFrontend, HAN, root } = require('./assemble-frontend');
const gas = path.join(root, 'gas');
const read = (f) => fs.readFileSync(path.join(gas, f), 'utf8').replace(/\r/g, '');
const problems = [];
const check = (name, bad) => {
  console.log((bad.length ? 'FAIL ' : 'ok   ') + name + (bad.length ? ' (' + bad.length + ')' : ''));
  bad.slice(0, 40).forEach((b) => console.log('       ' + b));
  if (bad.length) problems.push(name);
};

const out = assembleFrontend();
const text = Object.keys(out.files).map((n) => out.files[n]).join('\n');

// 1. Files on disk equal the assembled result; the tooltip script is the only extra page file.
const expected = Object.keys(out.files);
check('gas/*.html equals original + translation + intentional changes', expected
  .filter((n) => !fs.existsSync(path.join(gas, n + '.html')) || read(n + '.html') !== out.files[n].replace(/\r/g, ''))
  .concat(fs.readdirSync(gas).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).filter((n) => !expected.includes(n) && !['script-tooltips', 'page-master-data'].includes(n))));

// 2. Each changed line contained text to translate, or is in the intentional list.
const intended = new Set(out.log.filter((x) => !x.inserted).map((x) => x.line));
const changed = out.lines.map((l, i) => i).filter((i) => out.lines[i] !== out.original[i]);
check('every changed line is translation or an intentional change', changed
  .filter((i) => !HAN.test(out.original[i]) && !/[：｜「」]/.test(out.original[i]) && !intended.has(i + 1)).map((i) => 'line ' + (i + 1)));
check('translation map has no unused entries', out.unused.map((e) => e.from));

// 3. No Chinese text left, except operator names in the menu and old values used when importing.
const operators = new Set(JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/original-catalog.json'), 'utf8'))
  .menu.slice(1).map((r) => r[9]).filter((v) => HAN.test(v)));
const han = [];
fs.readdirSync(gas).filter((f) => /\.(gs|html)$/.test(f) && f !== 'legacy-value-map.gs').forEach((f) => {
  read(f).split('\n').forEach((l, i) => {
    let rest = f === 'index.html' ? l.replace('維修作業整合平台', '') : l;
    if (f === 'seed-menu.gs') operators.forEach((n) => { rest = rest.split(n).join(''); });
    if (HAN.test(rest)) han.push(f + ':' + (i + 1) + ' ' + l.trim().slice(0, 100));
  });
});
check('no Chinese text in gas/ (except ' + operators.size + ' operator names and legacy-value-map.gs)', han);

// 4. Script blocks parse.
const syntax = [];
fs.readdirSync(gas).filter((f) => f.endsWith('.html')).forEach((f) => {
  (read(f).match(/<script>[\s\S]*?<\/script>/g) || []).forEach((s, i) => {
    try { new vm.Script(s.replace(/^<script>|<\/script>$/g, '')); } catch (e) { syntax.push(f + ' script ' + (i + 1) + ': ' + e.message); }
  });
});
check('every <script> block parses', syntax);

// 5. Same CSS and same element tree.
const cssOf = (lines) => lines.slice(7, 185);
const cssDiff = cssOf(out.lines).map((l, i) => i).filter((i) => cssOf(out.lines)[i] !== cssOf(out.original)[i]);
check('CSS differs only in the title font', cssDiff.filter((i) => i + 8 !== 22).map((i) => 'line ' + (i + 8)));
const noCode = (html) => html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, '');
const attr = (tag, name) => (new RegExp('\\s' + name + '="([^"]*)"').exec(tag) || ['', ''])[1];
const tree = (html) => (noCode(html).match(/<\/?[a-zA-Z][^>]*>/g) || []).map((t) => (/^<\/?\w+/.exec(t)[0] + '#' + attr(t, 'id') + '.' + attr(t, 'class')).toLowerCase());
const added = new Set(['nav-rma', 'nav-mrpending', 'nav-mrsearch', 'nav-edit-rma', 'nav-master-data']);
const resolve = (html) => html.replace(/<\?!= include\('([^']+)'\); \?>/g, (m, n) => (out.files[n] === undefined ? '' : out.files[n]));
const flat = resolve(out.files.index).replace(/[ \t]*<button id="(nav-[\w-]+)"[\s\S]*?<\/button>\n?/g, (m, id) => (added.has(id) ? '' : m));
const a = tree(out.original.join('\n')), b = tree(flat.replace(/<datalist id="[fe]MasterSkuOptions"><\/datalist>/g, '')), treeDiff = [];
for (let i = 0; i < Math.max(a.length, b.length) && treeDiff.length < 5; i++) if (a[i] !== b[i]) treeDiff.push(i + ': ' + a[i] + ' / ' + b[i]);
check('element tree (' + a.length + ' tags) equals the original except added navigation and SKU suggestions', treeDiff);

// 6. Every short label has a Vietnamese tooltip.
const box = vm.createContext({ document: { addEventListener() {}, body: null } });
vm.runInContext(read('script-tooltips.html').replace(/<\/?script>/g, ''), box);
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const labels = new Set();
const page = noCode(text);
(page.match(/<(label|button|th)\b[^>]*>[\s\S]*?<\/\1>/g) || []).forEach((m) => labels.add(decode(m.replace(/<(select|datalist)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()));
(page.match(/placeholder="[^"]*"/g) || []).forEach((m) => labels.add(decode(m.slice(13, -1))));
check('every static label, button, column and placeholder has a tooltip', [...labels].filter((l) => l && !/^[•\s]+$/.test(l) && !box.tooltipFor(l)));

// 7. Glossary terms appear in the page exactly as agreed.
const glossary = fs.readFileSync(path.join(root, 'docs/glossary-en-vi.md'), 'utf8').split(/\r?\n/).map((l) => /^\| [^|]*\| ([^|]+) \| ([^|]+) \| (nhãn|tiêu đề) \|/.exec(l)).filter(Boolean);
const glossaryBad = glossary.length ? [] : ['no terms found in docs/glossary-en-vi.md'];
glossary.forEach(([, en, vi, kind]) => {
  if (kind === 'nhãn' && box.tooltipFor(en) !== vi) glossaryBad.push(en + ': tooltip is "' + box.tooltipFor(en) + '", glossary says "' + vi + '"');
  if (kind === 'tiêu đề' && !text.includes(en + ' (' + vi + ')')) glossaryBad.push('missing title: ' + en + ' (' + vi + ')');
});
check('glossary terms (' + glossary.length + ') match the page', glossaryBad);

const same = out.lines.filter((l, i) => l === out.original[i]).length;
console.log('\n' + same + ' of ' + out.original.length + ' original lines unchanged; ' + changed.length + ' changed; intentional changes:');
out.log.forEach((x) => console.log('  line ' + x.line + (x.inserted ? ' (+' + x.inserted + ' lines after)' : '') + ': ' + x.why));
process.exitCode = problems.length ? 1 : 0;
