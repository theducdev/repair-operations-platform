/** Web entry point and permission checks. */
function doGet() {
  return HtmlService.createTemplateFromFile('index').evaluate().setTitle('Repair Operations Integration Platform');
}

function include(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }

function role_(name, email) {
  return {
    roleName: { superuser: 'Superuser', editor: 'Editor', viewer: 'Viewer', guest: 'Guest' }[name],
    isSuperuser: name === 'superuser',
    isEditor: name === 'superuser' || name === 'editor',
    email: email
  };
}

function getUserRole(email, pin) {
  const mail = String(email || '').trim();
  if (!mail) return role_('guest', '');
  const secret = String(pin || '').trim();
  const hit = readRows_(SHEET.permission, 3).filter(function(r) {
    return r[0].trim().toLowerCase() === mail.toLowerCase() && r[2].trim() !== '' && r[2].trim() === secret;
  })[0];
  const name = hit ? hit[1].trim().toLowerCase() : '';
  return role_(name === 'superuser' || name === 'editor' ? name : 'viewer', mail);
}

function requireEditor_(auth) {
  const role = getUserRole(auth && auth.userEmail, auth && auth.userPin);
  if (!role.isEditor) throw new Error('Access denied. Sign in as an Editor. (Không đủ quyền. Hãy đăng nhập tài khoản Editor.)');
  return role;
}

function requireSuperuser_(auth) {
  const role = getUserRole(auth && auth.userEmail, auth && auth.userPin);
  if (!role.isSuperuser) throw new Error('Access denied. Superuser only. (Không đủ quyền. Chỉ dành cho Superuser.)');
  return role;
}

/**
 * Every public function is reachable through google.script.run, also by anonymous visitors.
 * Setup and scheduled functions therefore only run for the script owner or for a real trigger.
 */
function requireOwnerOrTrigger_(event) {
  const uid = event && event.triggerUid;
  if (uid && ScriptApp.getProjectTriggers().some(function(t) { return t.getUniqueId() === String(uid); })) return;
  const active = Session.getActiveUser().getEmail();
  if (active && active === Session.getEffectiveUser().getEmail()) return;
  throw new Error('Access denied. Only the script owner can run this. (Chỉ chủ sở hữu script được chạy hàm này.)');
}
