/** Mailing lists per CM site and the three daily schedules. */
const MAIL_PROPERTY_LIMIT_ = 9 * 1024; // Apps Script limit for one script property
const MAX_RECIPIENTS_ = 50; // Google limit for one message, To and CC together

function getMailGroups_() {
  const groups = JSON.parse(prop_('MAIL_GROUPS') || '[]');
  return groups.map(function(group) { return Object.assign({}, group, { name: siteLabel_(group.name) }); });
}

function mailStatus_() {
  const active = ScriptApp.getProjectTriggers().map(function(t) { return t.getHandlerFunction(); });
  const base = function(kind) {
    return { enabled: active.indexOf(SCHEDULES[kind].fn) !== -1, hour: SCHEDULES[kind].hour, lastRun: prop_('LAST_RUN_' + kind) || '' };
  };
  const days = readRows_(SHEET.wip, 1).map(function(r) { return dateKey_(r[0]); });
  const lastDate = days.reduce(function(max, d) { return d > max ? d : max; }, '');
  const fresh = newCodes_();
  return {
    snapshot: Object.assign(base('snapshot'), { historyRows: days.length, lastDate: lastDate.replace(/-/g, '/') }),
    daily: Object.assign(base('daily'), { highWip: HIGH_WIP }),
    code: Object.assign(base('code'), { since: fresh.since, pendingDefect: fresh.defect.length, pendingTest: fresh.test.length })
  };
}

function mailSettingsResult_(message) {
  const known = Array.from(new Set(getDropdownData().slice(1).map(function(r) { return r[0]; }).filter(Boolean)));
  return { ok: true, message: message || '', groups: getMailGroups_(), knownFactories: known, status: mailStatus_() };
}

/** Returns {groups} ready to store, or {error}. An address is kept once per list, and not in CC when it is already in To. */
function cleanMailGroups_(input) {
  if (!Array.isArray(input)) return { error: 'Invalid mailing lists. (Danh sách mail không hợp lệ.)' };
  const seen = {}, groups = [], emailOk = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;
  for (let i = 0; i < input.length; i++) {
    const g = input[i] || {}, name = siteLabel_(String(g.name || '').replace(/\s+/g, ' ').trim()), key = name.toLowerCase();
    if (!name) return { error: '⚠️ The CM site name is empty. (Tên nhà máy không được trống.)' };
    if (seen[key]) return { error: '⚠️ Duplicate CM site name (Tên nhà máy bị trùng): ' + name };
    if (!Array.isArray(g.to) || !Array.isArray(g.cc)) return { error: '⚠️ Invalid recipient list (Danh sách người nhận không hợp lệ): ' + name };
    seen[key] = true;
    const used = {}, lists = [g.to, g.cc].map(function(list) {
      return list.map(function(e) { return String(e).trim(); }).filter(function(e) {
        const k = e.toLowerCase();
        if (!e || used[k]) return false;
        return (used[k] = true);
      });
    });
    const bad = lists[0].concat(lists[1]).filter(function(e) { return !emailOk.test(e); })[0];
    if (bad) return { error: '⚠️ Invalid email (Email sai định dạng) - ' + name + ': ' + bad };
    if (lists[0].length + lists[1].length > MAX_RECIPIENTS_) {
      return { error: '⚠️ Google allows ' + MAX_RECIPIENTS_ + ' recipients per mail. Use a group address (Google chỉ cho ' + MAX_RECIPIENTS_ + ' người nhận mỗi thư, hãy dùng địa chỉ mail nhóm): ' + name };
    }
    groups.push({ name: name, to: lists[0], cc: lists[1], daily: g.daily === true, code: g.code === true });
  }
  return { groups: groups };
}

function getMailSettings(auth) {
  requireSuperuser_(auth);
  return mailSettingsResult_();
}

function saveMailSettings(data) {
  requireSuperuser_(data);
  const result = cleanMailGroups_(data.groups);
  if (result.error) return { ok: false, message: result.error };
  const json = JSON.stringify(result.groups);
  if (encodeURIComponent(json).replace(/%[0-9A-F]{2}/g, 'x').length > MAIL_PROPERTY_LIMIT_) {
    return { ok: false, message: '⚠️ The lists are too long to store (limit 9KB). Use group addresses instead. (Danh sách quá dài, giới hạn 9KB. Hãy dùng địa chỉ mail nhóm.)' };
  }
  prop_('MAIL_GROUPS', json);
  return mailSettingsResult_('✅ Lists saved. (Đã lưu danh sách.)');
}

/** Removes every trigger of the schedule first, so enabling twice never creates two. */
function setScheduleEnabled(data) {
  requireSuperuser_(data);
  const schedule = Object.prototype.hasOwnProperty.call(SCHEDULES, data.kind) ? SCHEDULES[data.kind] : null;
  if (!schedule) return { ok: false, message: 'Unknown schedule. (Lịch chạy không hợp lệ.)' };
  withLock_(function() {
    ScriptApp.getProjectTriggers().forEach(function(t) { if (t.getHandlerFunction() === schedule.fn) ScriptApp.deleteTrigger(t); });
    if (data.enabled === true) ScriptApp.newTrigger(schedule.fn).timeBased().everyDays(1).atHour(schedule.hour).inTimezone(tz_()).create();
  });
  return {
    ok: true,
    message: data.enabled === true ? '✅ Schedule enabled. (Đã bật lịch chạy.)' : '✅ Schedule disabled. (Đã tắt lịch chạy.)',
    status: mailStatus_()
  };
}
