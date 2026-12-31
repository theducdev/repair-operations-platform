/** One-time handover of the three existing schedules. */
const NEXTHOP_CUSTOMER_ = 'lctepisod2@gmail.com';
const NEXTHOP_PREVIOUS_OWNER_ = 'ductedux@gmail.com';
const NEXTHOP_SCHEDULE_HANDOVER_ = 'NEXTHOP_NEW_SCHEDULES_AT';

function requireNexthopHandoverAccount_(email) {
  if (Session.getEffectiveUser().getEmail().toLowerCase() !== email) {
    throw new Error('Run this function from the designated Google account.');
  }
}

function installNexthopSchedules() {
  requireOwnerOrTrigger_();
  requireNexthopHandoverAccount_(NEXTHOP_CUSTOMER_);
  return withLock_(function() {
    const existing = ScriptApp.getProjectTriggers();
    const created = [];
    try {
      Object.values(SCHEDULES).forEach(function(schedule) {
        const matching = existing.filter(function(trigger) { return trigger.getHandlerFunction() === schedule.fn; });
        if (matching.length > 1) throw new Error('Multiple triggers already run ' + schedule.fn + '.');
        if (!matching.length) {
          created.push(ScriptApp.newTrigger(schedule.fn).timeBased().everyDays(1).atHour(schedule.hour).inTimezone(tz_()).create());
        }
      });
      prop_(NEXTHOP_SCHEDULE_HANDOVER_, now_());
    } catch (error) {
      created.forEach(function(trigger) { ScriptApp.deleteTrigger(trigger); });
      throw error;
    }
    const names = Object.values(SCHEDULES).map(function(schedule) { return schedule.fn; });
    console.log('Customer schedules active: ' + names.join(', '));
    return names;
  });
}

function retirePreviousNexthopSchedules() {
  requireOwnerOrTrigger_();
  requireNexthopHandoverAccount_(NEXTHOP_PREVIOUS_OWNER_);
  return withLock_(function() {
    if (!prop_(NEXTHOP_SCHEDULE_HANDOVER_)) throw new Error('Install the customer schedules before retiring the old schedules.');
    const names = Object.values(SCHEDULES).map(function(schedule) { return schedule.fn; });
    const old = ScriptApp.getProjectTriggers().filter(function(trigger) { return names.includes(trigger.getHandlerFunction()); });
    old.forEach(function(trigger) { ScriptApp.deleteTrigger(trigger); });
    console.log('Previous-account schedules removed: ' + old.length);
    return old.length;
  });
}

/** Request ownership for the shared project resources. Acceptance happens in Drive. */
function requestNexthopOwnership() {
  requireOwnerOrTrigger_();
  requireNexthopHandoverAccount_(NEXTHOP_PREVIOUS_OWNER_);
  const assets = [
    ['Apps Script', ScriptApp.getScriptId()],
    ['Database', book_().getId()],
    ['Attachments folder', prop_('FOLDER_Attachments')],
    ['Guide Images folder', prop_('FOLDER_Guide Images')]
  ].filter(function(asset) { return asset[1]; });
  const statuses = requestNexthopAssetOwnership_(assets);
  statuses.forEach(function(status) { console.log(status); });
  return statuses;
}

/** A folder ownership change leaves its existing files under their original owner. */
function requestNexthopAttachmentOwnership() {
  requireOwnerOrTrigger_();
  requireNexthopHandoverAccount_(NEXTHOP_PREVIOUS_OWNER_);
  const result = {};
  ['Attachments', 'Guide Images'].forEach(function(name) {
    const id = prop_('FOLDER_' + name);
    if (!id) return;
    const files = DriveApp.getFolderById(id).getFiles();
    const assets = [];
    while (files.hasNext()) {
      const file = files.next();
      assets.push([name + ' ' + (assets.length + 1), file.getId()]);
    }
    const statuses = requestNexthopAssetOwnership_(assets);
    const waiting = statuses.filter(function(status) { return status.includes('awaiting customer acceptance'); }).length;
    const accepted = statuses.filter(function(status) { return status.endsWith('already owned by customer'); }).length;
    result[name] = { total: statuses.length, waiting: waiting, owned: accepted };
    statuses.filter(function(status) {
      return !status.includes('awaiting customer acceptance') && !status.endsWith('already owned by customer');
    }).forEach(function(status) { console.log(status); });
  });
  console.log(JSON.stringify(result));
  return result;
}

function requestNexthopAssetOwnership_(assets) {
  const headers = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  return assets.map(function(asset) {
    const url = 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(asset[1]) + '/permissions';
    const result = UrlFetchApp.fetch(url + '?fields=permissions(id,emailAddress,role,pendingOwner)', {
      headers: headers, muteHttpExceptions: true
    });
    if (result.getResponseCode() !== 200) return asset[0] + ': could not read permissions (HTTP ' + result.getResponseCode() + ')';
    const entries = JSON.parse(result.getContentText()).permissions || [];
    const customer = entries.find(function(permission) {
      return String(permission.emailAddress || '').toLowerCase() === NEXTHOP_CUSTOMER_;
    });
    if (!customer) return asset[0] + ': customer has no direct permission';
    if (customer.role === 'owner') return asset[0] + ': already owned by customer';
    if (customer.pendingOwner) return asset[0] + ': already awaiting customer acceptance';
    if (customer.role !== 'writer' || !entries.some(function(permission) {
      return permission.role === 'owner' && String(permission.emailAddress || '').toLowerCase() === NEXTHOP_PREVIOUS_OWNER_;
    })) return asset[0] + ': review current owner and editor permissions';
    const updated = UrlFetchApp.fetch(url + '/' + encodeURIComponent(customer.id) + '?fields=role,pendingOwner', {
      method: 'patch', headers: headers, contentType: 'application/json',
      payload: JSON.stringify({ role: 'writer', pendingOwner: true }),
      muteHttpExceptions: true
    });
    const code = updated.getResponseCode();
    return asset[0] + (code === 200 && JSON.parse(updated.getContentText()).pendingOwner ?
      ': awaiting customer acceptance' : ': ownership request not verified (HTTP ' + code + ')');
  });
}

/** Run only after the customer consents to taking ownership of the 13 handover items. */
function acceptNexthopOwnership() {
  requireOwnerOrTrigger_();
  requireNexthopHandoverAccount_(NEXTHOP_CUSTOMER_);
  const folders = [prop_('FOLDER_Attachments'), prop_('FOLDER_Guide Images')].filter(Boolean);
  const childIds = [];
  folders.forEach(function(id) {
    const files = DriveApp.getFolderById(id).getFiles();
    while (files.hasNext()) childIds.push(files.next().getId());
  });
  const ids = Array.from(new Set(childIds.concat(folders, [book_().getId(), ScriptApp.getScriptId()])));
  if (ids.length !== 13) throw new Error('The handover inventory changed. Verify the approved items first.');
  const headers = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  const permissions = ids.map(function(id) {
    const url = 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '/permissions';
    const result = UrlFetchApp.fetch(url + '?fields=permissions(id,emailAddress,role,pendingOwner)', {
      headers: headers
    });
    const entry = (JSON.parse(result.getContentText()).permissions || []).find(function(permission) {
      return String(permission.emailAddress || '').toLowerCase() === NEXTHOP_CUSTOMER_;
    });
    if (!entry || (entry.role !== 'owner' && !entry.pendingOwner)) {
      throw new Error('An item is missing a pending transfer for the customer. No transfers were attempted.');
    }
    return { url: url, entry: entry };
  });
  let owned = 0;
  permissions.forEach(function(item) {
    if (item.entry.role === 'owner') { owned++; return; }
    const update = UrlFetchApp.fetch(item.url + '/' + encodeURIComponent(item.entry.id) + '?transferOwnership=true&fields=role', {
      method: 'patch', headers: headers, contentType: 'application/json',
      payload: JSON.stringify({ role: 'owner' }), muteHttpExceptions: true
    });
    if (update.getResponseCode() === 200 && JSON.parse(update.getContentText()).role === 'owner') owned++;
    else console.log('An ownership transfer could not be verified (HTTP ' + update.getResponseCode() + ').');
  });
  console.log('Customer ownership verified: ' + owned + ' of ' + ids.length);
  return owned;
}
