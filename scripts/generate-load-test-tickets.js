// Deterministic fake repair tickets for local testing and load tests. No real data.
//   node scripts/generate-load-test-tickets.js --count 11000 --today 2026-12-26 [--format rows|original] > tickets.tsv
// rows: the 24 columns of "Repair Data". original: the 23-column export of the original search page (header included).
const path = require('path');

const ORIGINAL_HEADERS = ['SN', 'OEM', 'Project Name', 'Build', 'SKU NO.', 'Failure Station', 'Failure Date', 'Test Failure Code', 'Failure Log', 'Action', 'Root Cause', 'Responsibility', 'Status', 'Finished Date', 'Operator', 'Category', 'Location', 'Remark', 'Defect Code', 'Repair Day', 'Attachment Link', '\u7dad\u4fee\u985e\u578b (Repair Type)', 'Last Editor'];
const ORIGINAL_TYPE = { 'Machine Repair': '\u6a5f\u53f0\u7dad\u4fee (Machine)', 'Board Repair': '\u5c0f\u677f\u7dad\u4fee (Board)' };

/** Small seeded generator (mulberry32), so the same input always gives the same tickets. */
function createRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const unique = (rows, col) => Array.from(new Set(rows.map((r) => r[col]).filter(Boolean)));
const pairs = (rows, key, value) => rows.reduce((m, r) => { if (r[key] && r[value]) (m[r[key]] = m[r[key]] || []).push(r[value]); return m; }, {});

/** catalog: {menu rows incl. header, test labels, defect labels}. today: yyyy-mm-dd. Returns 24-column rows, oldest first. */
function generateTickets({ count, today, catalog, seed = 7, openCount = 49 }) {
  const random = createRandom(seed), pick = (list) => (list && list.length ? list[Math.floor(random() * list.length)] : '');
  const menu = catalog.menu.slice(1), models = pairs(menu, 1, 2), operators = pairs(menu, 8, 9), places = pairs(menu, 11, 12);
  const stations = unique(menu, 4), builds = unique(menu, 3), duties = unique(menu, 6), categories = unique(menu, 10);
  const end = Date.parse(today), day = 86400000, show = (t) => { const d = new Date(t); return `${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };
  const rows = [];
  for (let i = 0; i < count; i++) {
    const open = i >= count - Math.min(openCount, count);
    const oem = random() < 0.6 ? 'DCN' : 'CBT', board = random() < (open ? 0.2 : 0.035);
    const age = open ? Math.floor(random() * 40) : Math.floor((1 - i / count) * 720 + random() * 3);
    const failed = end - age * day, span = open ? age : Math.min(age, Math.floor(random() * random() * 12));
    const status = open ? pick(['on going', 'on going', 'on going', 'Pending', 'Verifying']) : 'Close';
    const category = open ? '' : pick(categories), code = pick(catalog.test);
    const lines = 2 + Math.floor(random() * 12);
    const log = Array.from({ length: lines }, (_, n) => `[${String(n).padStart(4)}.${100000 + Math.floor(random() * 899999)}] port ${Math.floor(random() * 64)}: ${pick(['link down', 'timeout', 'value 0x' + Math.floor(random() * 65535).toString(16), 'fail', '<err> & retry'])}`).join('\n');
    rows.push([
      oem, board ? '' : pick(models[oem]), board ? '' : pick(builds), 'UFI' + String(Math.floor(random() * 90) + 10).padStart(4, '0') + '.' + pick(['01', '02', '05']),
      (i % 50 === 0 ? '000' : 'TEST') + String(100000 + i), pick(stations), show(failed), code, log,
      open ? pick(['WAIT DEBUG', 'Swap the board and retest', 'Waiting for parts']) : 'Purpose 1: reproduce the symptom\nAction: replaced the part and retested',
      open ? '' : pick(['Component defect', 'No fault found', '<C806 short>\nreplaced']), open || board ? '' : pick(duties), status, open ? '' : show(failed + span * day),
      open && random() < 0.4 ? '' : pick(operators[oem]), category, open || board ? '' : pick(places[category]), random() < 0.1 ? 'Old SN 00012345' : '', open ? '' : pick(catalog.defect),
      String(span), show(failed + span * day) + ' 10:30:00', 'load-test@test.local', '', board ? 'Board Repair' : 'Machine Repair'
    ]);
  }
  return rows;
}

/** 24-column row -> row of the original 23-column export, with the original repair type text. */
function toOriginalExport(rows) {
  return [ORIGINAL_HEADERS].concat(rows.map((r) => [r[4], r[0], r[1], r[2], r[3], r[5], r[6], r[7], r[8], r[9], r[10], r[11], r[12], r[13], r[14], r[15], r[16], r[17], r[18], r[19], r[22], ORIGINAL_TYPE[r[23]] || r[23], r[21]]));
}

/** Catalogue taken from a set-up emulator app. */
function catalogFromApp(app) {
  const codes = app.call('getErrorCodes');
  return { menu: app.call('getDropdownData'), test: codes.test.map((r) => r[7]), defect: codes.defect.map((r) => r[4]) };
}

module.exports = { generateTickets, toOriginalExport, catalogFromApp, ORIGINAL_HEADERS };

if (require.main === module) {
  const arg = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : fallback; };
  const { loadApp } = require(path.join(__dirname, '..', 'tests', 'gas-emulator'));
  const app = loadApp();
  app.setup();
  const rows = generateTickets({ count: Number(arg('count', 100)), today: arg('today', app.g.todayKey_()), catalog: catalogFromApp(app) });
  const out = arg('format', 'rows') === 'original' ? toOriginalExport(rows) : rows;
  // Quoted TSV, so multi-line logs survive a paste into Google Sheets.
  process.stdout.write(out.map((r) => r.map((v) => (/[\t\n"]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v)).join('\t')).join('\n') + '\n');
}
