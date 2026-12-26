// Compares this project's calculations with the original server on the original's own data.
//
// Usage: node scripts/parity-check-in-page.js <output.js>
// Then run <output.js> on the open original page with chrome-devtools evaluate_script
// (sourcePath = output.js, args = [uid of any element inside the app's inner frame]).
// Only read functions of the original are called. Tickets stay in the page; only counts are returned.
const fs = require('fs');
const path = require('path');
const gas = path.join(__dirname, '..', 'gas');

async function compareInPage(element) {
  /*SERVER_CODE*/
  const server = element.ownerDocument.defaultView.google.script.run;
  const call = (name, ...args) => new Promise((done, fail) => server.withSuccessHandler(done).withFailureHandler(fail)[name](...args));
  const toNew = { '機台維修 (Machine)': TYPE_MACHINE, '小板維修 (Board)': TYPE_BOARD };
  const toOld = {};
  Object.keys(toNew).forEach((k) => { toOld[toNew[k]] = k; });
  const convert = (rows) => rows.map((r) => { const c = r.slice(); c[23] = toNew[c[23]] === undefined ? c[23] : toNew[c[23]]; return c; });
  const sorted = (o) => JSON.stringify(Object.keys(o || {}).filter((k) => o[k]).sort().map((k) => [k, o[k]]));
  const ids = (rows) => rows.map((r) => r[24]).join(',');
  const search = (f) => call('searchRecords', f.query || '', f.type || 'sn', f.start || '', f.end || '', f.cm || '', f.project || '', f.status || '', toOld[f.repairType] || '');
  const result = { tickets: 0, passed: 0, failed: 0, failures: [], groups: {} };
  const record = (group, name, ok, detail) => {
    const g = result.groups[group] = result.groups[group] || { passed: 0, failed: 0 };
    if (ok) { g.passed++; result.passed++; } else { g.failed++; result.failed++; result.failures.push(group + ' / ' + name + ' / ' + detail); }
  };

  const raw = await search({}), all = convert(raw);
  result.tickets = all.length;
  const today = await call('getWipDashboardData').then((d) => dateKey_(d.today));
  const before = (days) => new Date(Date.parse(today) - days * 86400000).toISOString().slice(0, 10);
  const ranges = [[before(30), today], [before(120), before(60)], [before(7), '']];
  const pick = (col, n) => { const v = all.filter((r) => r[col]); return v.length ? String(v[Math.floor(v.length * n)][col]) : 'none'; };
  const code = (text) => (/[A-Z]+\d+(?:-\d+)?/.exec(text) || ['none'])[0];
  const word = (text) => (text.match(/[A-Za-z]{4,12}/) || ['fail'])[0];

  // Search: each type with three keywords, three date ranges, and every filter.
  const cases = [];
  [0.2, 0.5, 0.95].forEach((n) => {
    cases.push({ type: 'sn', query: pick(4, n).slice(1, 9).toLowerCase() }, { type: 'project', query: pick(1, n).slice(0, 3) },
      { type: 'message', query: ' ' + word(pick(8, n)).toUpperCase() + ' ' });
  });
  const tests = [0.2, 0.5, 0.95].map((n) => code(pick(7, n))), defects = [0.2, 0.5, 0.95].map((n) => code(pick(18, n)));
  cases.push({ type: 'failCode', query: tests[0] }, { type: 'failCode', query: tests[0] + ',' + tests[1] }, { type: 'failCode', query: tests[2].toLowerCase() + ', ' });
  cases.push({ type: 'defectCode', query: defects[0] }, { type: 'defectCode', query: defects[0] + ' , ' + defects[1] }, { type: 'defectCode', query: defects[2].toLowerCase() });
  cases.push({ type: 'sn', query: pick(4, 0.2) + ',' + pick(4, 0.5) });
  ranges.forEach(([start, end]) => cases.push({ start, end }));
  ['DCN', 'CBT', 'CTU'].forEach((cm) => cases.push({ cm }));
  cases.push({ project: pick(1, 0.5) }, { cm: 'DCN', project: pick(1, 0.9) });
  ['Close', 'close', 'on going', 'Pending', 'Verifying'].forEach((status) => cases.push({ status }));
  [TYPE_MACHINE, TYPE_BOARD].forEach((repairType) => cases.push({ repairType }));
  cases.push({ cm: 'DCN', status: 'Close', repairType: TYPE_MACHINE, start: ranges[0][0], end: today, type: 'message', query: 'fail' });
  for (const c of cases) {
    const theirs = await search(c), ours = filterRecords_(all, Object.assign({ type: 'sn' }, c));
    record('search', JSON.stringify(Object.keys(c)) + ' ' + (c.type || ''), ids(theirs) === ids(ours), 'original ' + theirs.length + ', clone ' + ours.length);
  }

  // Open tickets: same rows in the same order.
  const pending = (await call('getPendingRecordsByCM', '')).slice(1), open = filterPending_(all, '');
  record('open tickets', 'all sites', ids(pending) === ids(open), 'original ' + pending.length + ', clone ' + open.length);

  // Statistics: five groups.
  const statCases = [{}, { oem: 'DCN' }, { oem: 'CBT' }].concat(ranges.map(([startDate, endDate]) => ({ startDate, endDate })), [{ projectName: pick(1, 0.5) }]);
  for (const c of statCases) {
    const f = Object.assign({ oem: '', projectName: '', startDate: '', endDate: '' }, c);
    const theirs = await call('getAdvancedStatistics', f), ours = calculateStatistics_(all, f);
    ['failureStation', 'responsibility', 'category', 'location', 'repairEfficiency'].forEach((g) => {
      record('statistics', g + ' ' + JSON.stringify(Object.keys(c)), sorted(theirs[g]) === sorted(ours[g]), 'groups differ');
    });
  }

  // Dashboard: days, finished series and today's open counts.
  const dash = await call('getWipDashboardData'), names = dash.factories.map((f) => f.name);
  const fresh = convert(await search({})), mine = dashboardSeries_(fresh, [], names, dateKey_(dash.today)), last = dash.days.length - 1;
  record('dashboard', 'days', dash.days.join() === mine.days.join(), dash.days.length + ' / ' + mine.days.length);
  dash.factories.forEach((f, i) => ['machine', 'board'].forEach((kind) => {
    const a = f[kind], b = mine.factories[i][kind];
    record('dashboard', f.name + ' ' + kind + ' finished', a.out.join() === b.out.join(), 'series differ');
    record('dashboard', f.name + ' ' + kind + ' open today', [a.on[last], a.pe[last], a.ve[last], f[kind + 'Total']].join() === [b.on[last], b.pe[last], b.ve[last], mine.factories[i][kind + 'Total']].join(), 'counts differ');
  }));
  return result;
}

function pageFunctionSource() {
  const code = ['config.gs', 'sheet-utils.gs', 'record-logic.gs'].map((f) => fs.readFileSync(path.join(gas, f), 'utf8')).join('\n');
  return compareInPage.toString().replace('/*SERVER_CODE*/', () => code);
}
module.exports = { compareInPage, pageFunctionSource };

if (require.main === module) {
  if (!process.argv[2]) throw new Error('Usage: node scripts/parity-check-in-page.js <output.js>');
  fs.writeFileSync(process.argv[2], pageFunctionSource());
  console.log('written ' + process.argv[2]);
}
