/** WIP dashboard data and the nightly snapshot. */

/** Sites shown on the Dashboard: mail groups with "Daily report & charts" ticked. */
function dashboardSites_() {
  return getMailGroups_().filter(function(g) { return g.daily && g.name !== 'CBT'; }).map(function(g) { return g.name; });
}

function buildDashboard_(names) {
  return dashboardSeries_(repairRows_(), readRows_(SHEET.wip, 6), names, todayKey_());
}

function getWipDashboardData() { return buildDashboard_(dashboardSites_()); }

/** Runs nightly. Running again on the same day replaces that day's rows. */
function recordDailyRepairSnapshot(event) {
  requireOwnerOrTrigger_(event);
  try {
    withLock_(function() {
      const today = todayKey_(), sheet = sheet_(SHEET.wip), stamp = now_();
      const groups = JSON.parse(prop_('MAIL_GROUPS') || '[]').filter(function(group) { return group.daily; });
      const names = Array.from(new Set(groups.map(function(group) { return siteLabel_(group.name); })));
      const old = readRows_(SHEET.wip, WIP_HEADERS.length), live = countWip_(repairRows_(), names);
      const rows = old.filter(function(r) { return dateKey_(r[0]) !== today; });
      names.forEach(function(n) {
        // Old deployments still use the stored mail group names to look up snapshots.
        const storedName = groups.find(function(group) { return siteLabel_(group.name) === n; }).name;
        ['machine', 'board'].forEach(function(kind) {
          const c = live[n][kind];
          rows.push([toSheetDate_(today), storedName, kind, c.on, c.pe, c.ve, stamp]);
        });
      });
      writeRows_(sheet, 2, rows);
      if (old.length > rows.length) sheet.getRange(2 + rows.length, 1, old.length - rows.length, WIP_HEADERS.length).clearContent();
    });
    prop_('LAST_RUN_snapshot', now_() + ' OK');
  } catch (e) {
    prop_('LAST_RUN_snapshot', now_() + ' - failed (lỗi): ' + String(e.message).slice(0, 1000));
    throw e;
  }
}
