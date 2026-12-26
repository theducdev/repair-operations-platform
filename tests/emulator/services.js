// In-memory Drive, Mail, Script, Utilities, Charts and UrlFetch services.
const { randomUUID } = require('crypto');

class Blob {
  constructor(data, type, name) { this.bytes = Buffer.isBuffer(data) ? data : Array.isArray(data) ? Buffer.from(data.map((b) => b & 255)) : Buffer.from(String(data), 'utf8'); this.type = type || 'application/octet-stream'; this.name = name || null; }
  getName() { return this.name; }
  setName(n) { this.name = n; return this; }
  getContentType() { return this.type; }
  getBytes() { return Array.from(new Int8Array(this.bytes)); }
  getDataAsString() { return this.bytes.toString('utf8'); }
  getAs(type) { return new Blob(this.bytes, type, this.name); }
}

function formatDate(date, zone, pattern) {
  const get = {};
  new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(new Date(date.getTime())).forEach((p) => { get[p.type] = p.value; });
  const n = (k) => String(Number(get[k])), map = { yyyy: get.year, yy: get.year.slice(2), MM: get.month, M: n('month'), dd: get.day, d: n('day'), HH: get.hour, H: n('hour'), mm: get.minute, m: n('minute'), ss: get.second, s: n('second') };
  return pattern.replace(/'([^']*)'|([a-zA-Z])\2*/g, (t, quoted) => {
    if (quoted !== undefined) return quoted;
    if (!map[t]) throw new Error('Emulator: date pattern "' + t + '" is not supported');
    return map[t];
  });
}

function createServices(state) {
  const { owner, timeZone, now } = state;
  const files = state.files, folders = new Map();

  class DriveFile {
    constructor(blob, folder) { this.id = randomUUID().replace(/-/g, '') + 'x'; this.blob = blob; this.folder = folder; this.sharing = null; this.trashed = false; }
    getId() { return this.id; }
    getName() { return this.blob.name; }
    getBlob() { return this.blob; }
    getMimeType() { return this.blob.type; }
    getSize() { return this.blob.bytes.length; }
    getUrl() { return `https://drive.google.com/file/d/${this.id}/view?usp=drivesdk`; }
    setSharing(access, permission) { this.sharing = { access, permission }; return this; }
    setTrashed(v) { this.trashed = v; return this; }
    moveTo(folder) { this.folder = folder; return this; }
  }
  class Folder {
    constructor(name) { this.id = 'fd_' + randomUUID().replace(/-/g, ''); this.name = name; folders.set(this.id, this); }
    getId() { return this.id; }
    getName() { return this.name; }
    getUrl() { return 'https://drive.google.com/drive/folders/' + this.id; }
    createFile(blob) { if (!(blob instanceof Blob)) throw new Error('Emulator: createFile expects a blob'); const f = new DriveFile(blob, this); files.push(f); return f; }
    setSharing(access, permission) { this.sharing = { access, permission }; return this; }
  }

  const user = (email) => ({ getEmail: () => email, toString: () => email });
  const triggers = state.triggers;
  const newTrigger = (fn) => {
    const t = { id: String(Math.floor(Math.random() * 1e18)), fn, everyDays: null, hour: null, zone: null };
    const clock = {
      everyDays(n) { t.everyDays = n; return clock; }, atHour(h) { if (h < 0 || h > 23) throw new Error('Invalid hour'); t.hour = h; return clock; },
      nearMinute(m) { t.minute = m; return clock; }, inTimezone(z) { t.zone = z; return clock; }, everyHours(n) { t.everyHours = n; return clock; },
      create() { triggers.push(t); return t; }
    };
    t.getUniqueId = () => t.id; t.getHandlerFunction = () => t.fn; t.getEventType = () => 'CLOCK';
    return { timeBased: () => clock };
  };

  // Records every chained call so tests can inspect the chart.
  const chartRecorder = (type) => {
    const calls = {};
    const p = new Proxy({}, { get(_, name) {
      if (name === 'build') return () => { const chart = { type, calls }; state.charts.push(chart); return { chart, getAs: (mime) => new Blob('chart ' + state.charts.length, mime, 'chart.png'), getBlob: () => new Blob('chart', 'image/png', 'chart.png') }; };
      if (typeof name === 'symbol') return undefined;
      return (...args) => { calls[name] = args; return p; };
    } });
    return p;
  };
  const newDataTable = () => {
    const t = { columns: [], rows: [] };
    const b = {
      addColumn(type, label) { t.columns.push({ type, label }); return b; },
      addRow(row) { if (row.length !== t.columns.length) throw new Error('Row has ' + row.length + ' cells, table has ' + t.columns.length + ' columns'); t.rows.push(row); return b; },
      build: () => t
    };
    return b;
  };

  return {
    Blob, formatDate,
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => (k in state.props ? state.props[k] : null),
      setProperty(k, v) { const s = String(v); if (Buffer.byteLength(s) > 9 * 1024) throw new Error('Argument too large: value'); state.props[k] = s; return this; },
      deleteProperty(k) { delete state.props[k]; return this; }, getProperties: () => ({ ...state.props }), getKeys: () => Object.keys(state.props)
    }) },
    LockService: { getScriptLock: () => {
      let held = false;
      return {
        waitLock() { if (state.locked) throw new Error('Lock timeout: another process was holding the lock for too long.'); state.locked = held = true; state.lockCount++; },
        tryLock() { if (state.locked) return false; state.locked = held = true; state.lockCount++; return true; },
        hasLock: () => held, releaseLock() { if (held) state.locked = held = false; }
      };
    } },
    Utilities: {
      formatDate, sleep() {}, getUuid: () => randomUUID(),
      base64Decode: (s) => Array.from(new Int8Array(Buffer.from(String(s), 'base64'))), base64Encode: (b) => Buffer.from(b).toString('base64'),
      newBlob: (d, t, n) => new Blob(d, t, n)
    },
    Session: { getActiveUser: () => user(state.activeUser), getEffectiveUser: () => user(owner), getScriptTimeZone: () => timeZone },
    ScriptApp: {
      getProjectTriggers: () => triggers.slice(), newTrigger, getOAuthToken: () => 'test-token',
      deleteTrigger(t) { const i = triggers.indexOf(t); if (i >= 0) triggers.splice(i, 1); },
      getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/TEST/exec' })
    },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK', ANYONE: 'ANYONE', PRIVATE: 'PRIVATE' }, Permission: { VIEW: 'VIEW', EDIT: 'EDIT', NONE: 'NONE' },
      createFolder: (n) => new Folder(n), createFile: (b) => { const f = new DriveFile(b, null); files.push(f); return f; },
      getFolderById(id) { if (!folders.has(id)) throw new Error('No item with the given ID could be found.'); return folders.get(id); },
      getFileById(id) {
        const f = files.find((x) => x.id === id) || state.bookFiles.get(id);
        if (!f) throw new Error('No item with the given ID could be found.');
        return f;
      }
    },
    MailApp: {
      sendEmail(a, subject, body, options) {
        const m = typeof a === 'object' ? { ...a } : { to: a, subject, body, ...options };
        if (!m.to) throw new Error('Failed to send email: no recipient');
        state.mails.push({ ...m, at: now() });
      },
      getRemainingDailyQuota: () => 100
    },
    Charts: {
      ColumnType: { STRING: 'STRING', NUMBER: 'NUMBER', DATE: 'DATE' }, Position: { TOP: 'TOP', BOTTOM: 'BOTTOM', RIGHT: 'RIGHT', NONE: 'NONE' },
      newDataTable, newColumnChart: () => chartRecorder('column'), newLineChart: () => chartRecorder('line'), newAreaChart: () => chartRecorder('area')
    },
    UrlFetchApp: {
      fetch(url, options) {
        state.fetches.push({ url, options });
        const custom = state.fetchHandler && state.fetchHandler(url, options);
        if (custom instanceof Error) throw custom;
        const blob = custom || new Blob('content of ' + url, /format=xlsx/.test(url) ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'image/jpeg', 'download');
        return { getBlob: () => blob, getResponseCode: () => blob.code || 200, getContentText: () => blob.getDataAsString() };
      }
    }
  };
}
module.exports = { createServices, Blob };
