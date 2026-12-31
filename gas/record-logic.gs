/** Pure calculations on ticket rows. Nothing here touches Google services. */

/**
 * @param {Array[]} rows ticket rows in REPAIR_FIELDS order
 * @param {{query, type, start, end, cm, project, status, repairType}} f filters, all optional except type
 */
function filterRecords_(rows, f) {
  const columns = { sn: 4, project: 1, message: 8, failCode: 7, defectCode: 18 }, column = columns[f.type];
  if (typeof column !== 'number') throw new Error('Unknown search type. (Kiểu tìm kiếm không hợp lệ.)');
  const q = String(f.query || '').toLowerCase().trim();
  const isCode = f.type === 'failCode' || f.type === 'defectCode';
  // Only code searches accept several comma separated values.
  const terms = isCode ? q.split(',').map(function(s) { return s.trim(); }).filter(Boolean) : (q ? [q] : []);
  return rows.filter(function(r) {
    if (f.cm && siteLabel_(r[0]) !== siteLabel_(f.cm)) return false;
    if (f.project && r[1] !== f.project) return false;
    if (f.status && r[12] !== f.status) return false;
    if (f.repairType && repairTypeLabel_(r[23]) !== repairTypeLabel_(f.repairType)) return false;
    if (!inRange_(r[6], f.start, f.end)) return false;
    const text = String(r[column]).toLowerCase();
    return !terms.length || terms.some(function(t) { return text.indexOf(t) !== -1; });
  });
}

function filterPending_(rows, cm) {
  return rows.filter(function(r) { return !isClosed_(r[12]) && (!cm || siteLabel_(r[0]) === siteLabel_(cm)); });
}

/** Counts by station, responsibility, category, location and stored Repair Day; blanks count as Unknown. */
function calculateStatistics_(rows, filters) {
  const f = filters || {};
  const stats = {
    failureStation: {}, responsibility: {}, category: {}, location: {},
    repairEfficiency: { '<3 days': 0, '3~5 days': 0, 'over 5 days': 0 }
  };
  const add = function(group, key) { const k = key || 'Unknown'; group[k] = (group[k] || 0) + 1; };
  const hits = rows.filter(function(r) {
    return (!f.oem || siteLabel_(r[0]) === siteLabel_(f.oem)) && (!f.projectName || r[1] === f.projectName) && inRange_(r[6], f.startDate, f.endDate);
  });
  hits.forEach(function(r) {
    add(stats.failureStation, r[5]);
    add(stats.responsibility, r[11]);
    add(stats.category, r[15]);
    add(stats.location, r[16]);
    const days = parseFloat(r[19]);
    if (!isNaN(days)) add(stats.repairEfficiency, days < 3 ? '<3 days' : days <= 5 ? '3~5 days' : 'over 5 days');
  });
  if (!hits.length) stats.repairEfficiency = {};
  return stats;
}

/** Stored Repair Day: closed tickets end on the finished date, open ones today; never negative. */
function repairDay_(data, today) {
  return dayDiff_(dateKey_(data.failureDate), isClosed_(data.status) ? dateKey_(data.finishedDate) : today);
}

function wipKey_(status) {
  return { 'on going': 'on', 'pending': 'pe', 'verifying': 've' }[String(status).trim().toLowerCase()];
}

/** Current open counts: {site: {machine: {on, pe, ve}, board: {on, pe, ve}}}. */
function countWip_(rows, names) {
  const out = Object.create(null); // no inherited keys: a site may have any name
  names.forEach(function(n) { out[n] = { machine: { on: 0, pe: 0, ve: 0 }, board: { on: 0, pe: 0, ve: 0 } }; });
  rows.forEach(function(r) {
    const key = wipKey_(r[12]);
    if (key && out[r[0]]) out[r[0]][kindOf_(r[23])][key]++;
  });
  return out;
}

/** Day keys from the same day two months earlier up to today. Short months use their last day. */
function dashDays_(today) {
  const p = today.split('-').map(Number);
  const lastDay = new Date(Date.UTC(p[0], p[1] - 2, 0)).getUTCDate();
  const days = [];
  for (let t = Date.UTC(p[0], p[1] - 3, Math.min(p[2], lastDay)); t <= Date.parse(today); t += 86400000) {
    days.push(new Date(t).toISOString().slice(0, 10));
  }
  return days;
}

/**
 * Dashboard payload. Past open counts come from the snapshot rows (null when a day has none),
 * today's are counted live, finished counts always come from the tickets.
 */
function dashboardSeries_(rows, history, names, today) {
  const days = dashDays_(today), last = days.length - 1, at = {}, byName = Object.create(null);
  days.forEach(function(d, i) { at[d] = i; });
  const fill = function(value) { return days.map(function() { return value; }); };
  names.forEach(function(n) {
    byName[n] = { name: n };
    ['machine', 'board'].forEach(function(kind) { byName[n][kind] = { on: fill(null), pe: fill(null), ve: fill(null), out: fill(0) }; });
  });

  let lastDate = '';
  history.forEach(function(r) {
    const key = dateKey_(r[0]), i = at[key];
    if (key > lastDate) lastDate = key;
    const site = names.indexOf(r[1]) >= 0 ? r[1] : siteLabel_(r[1]);
    const s = i !== undefined && byName[site] && byName[site][r[2]];
    if (s) { s.on[i] = Number(r[3]); s.pe[i] = Number(r[4]); s.ve[i] = Number(r[5]); }
  });
  rows.forEach(function(r) {
    const i = isClosed_(r[12]) ? at[dateKey_(r[13])] : undefined;
    if (i !== undefined && byName[r[0]]) byName[r[0]][kindOf_(r[23])].out[i]++;
  });
  const live = countWip_(rows, names);
  names.forEach(function(n) {
    ['machine', 'board'].forEach(function(kind) {
      const c = live[n][kind], s = byName[n][kind];
      s.on[last] = c.on; s.pe[last] = c.pe; s.ve[last] = c.ve;
      byName[n][kind + 'Total'] = c.on + c.pe + c.ve;
    });
  });

  const slash = function(d) { return d.replace(/-/g, '/'); };
  return {
    today: slash(today), days: days.map(slash), warnLines: WARN_LINES, highWip: HIGH_WIP,
    historyRows: history.length, historyLastDate: slash(lastDate),
    factories: names.map(function(n) { return byName[n]; })
  };
}
