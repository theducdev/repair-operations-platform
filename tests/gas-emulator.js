// Runs gas/*.gs in Node with in-memory Google services.
//   const app = loadApp({ now: '2026-12-26T10:00:00+07:00' });
//   const { email, pin } = app.setup();
//   app.call('searchRecords', '', 'sn', ...)   // as an anonymous browser client
//   app.stubFetch((url) => new Error('offline')) // make UrlFetchApp fail (or return a Blob)
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createSpreadsheetApp } = require('./emulator/spreadsheet');
const { createServices, Blob } = require('./emulator/services');

const GAS = path.join(__dirname, '..', 'gas');
const OWNER = 'owner@test.local';

function loadApp({ now, timeZone, quiet = true } = {}) {
  const manifest = JSON.parse(fs.readFileSync(path.join(GAS, 'appsscript.json'), 'utf8'));
  let offset = now ? Date.parse(now) - Date.now() : 0, frozen = now ? Date.parse(now) : null;
  const clock = () => (frozen === null ? Date.now() + offset : frozen);
  const state = {
    owner: OWNER, activeUser: '', timeZone: timeZone || manifest.timeZone, props: {}, triggers: [], mails: [], files: [], charts: [], fetches: [], logs: [],
    bookFiles: new Map(), fetchHandler: null, locked: false, lockCount: 0, now: () => new Date(clock())
  };
  const services = createServices(state);
  const sheets = createSpreadsheetApp((b) => state.bookFiles.set(b.id, { id: b.id, trashed: false, getId: () => b.id, getName: () => b.name, setTrashed(v) { this.trashed = v; return this; }, setSharing() { return this; } }));
  const log = (...a) => { state.logs.push(a.map(String).join(' ')); if (!quiet) console.log('[gas]', ...a); };

  const context = vm.createContext({});
  const HtmlService = {
    createHtmlOutputFromFile: (n) => ({ getContent: () => fs.readFileSync(path.join(GAS, n + '.html'), 'utf8') }),
    createTemplateFromFile: (n) => ({ evaluate() {
      const html = fs.readFileSync(path.join(GAS, n + '.html'), 'utf8').replace(/<\?!?=\s*([\s\S]*?);?\s*\?>/g, (m, code) => vm.runInContext(code, context));
      const out = { title: '', getContent: () => html, setTitle(t) { out.title = t; return out; }, addMetaTag: () => out, setXFrameOptionsMode: () => out, setFaviconUrl: () => out };
      return out;
    } }),
    XFrameOptionsMode: { ALLOWALL: 'ALLOWALL', DEFAULT: 'DEFAULT' }
  };
  Object.assign(context, { ...services, SpreadsheetApp: sheets.service, HtmlService, Logger: { log }, console: { log, info: log, warn: log, error: log }, __clock: clock });
  ['Blob', 'formatDate'].forEach((k) => delete context[k]);
  vm.runInContext(`(function() { const Real = Date, clock = __clock;
    Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(clock()); } static now() { return clock(); } };
  })(); delete globalThis.__clock;`, context);
  fs.readdirSync(GAS).filter((f) => f.endsWith('.gs')).sort().forEach((f) => new vm.Script(fs.readFileSync(path.join(GAS, f), 'utf8'), { filename: 'gas/' + f }).runInContext(context));

  // Reads functions and top-level consts alike.
  const lookup = (name) => (/^[\w$]+$/.test(name) ? vm.runInContext(`typeof ${name} === 'undefined' ? undefined : ${name}`, context) : undefined);
  const g = new Proxy({}, { get: (_, name) => (typeof name === 'string' ? lookup(name) : undefined), has: (_, name) => lookup(name) !== undefined });
  const inside = (value) => (value === undefined ? undefined : vm.runInContext('(' + JSON.stringify(value).replace(/\u2028|\u2029/g, (c) => (c === '\u2028' ? '\\u2028' : '\\u2029')) + ')', context));
  const as = (user, fn, args) => {
    const before = state.activeUser;
    state.activeUser = user;
    try { return fn(...args); } finally { state.activeUser = before; state.locked = false; }
  };
  const book = () => sheets.books.get(state.props.SPREADSHEET_ID);
  const sheetOf = (name) => { const s = book() && book().getSheetByName(name); if (!s) throw new Error('No sheet ' + name); return s; };

  const app = {
    g, state, mails: state.mails, files: state.files, props: state.props, triggers: state.triggers, charts: state.charts, logs: state.logs, books: sheets.books, Blob,
    call(name, ...args) {
      const fn = !/_$/.test(name) && lookup(name);
      if (typeof fn !== 'function') throw new Error('google.script.run.' + name + ' is not a function');
      let result;
      try { result = as('', fn, args.map(inside)); } catch (e) { throw Object.assign(new Error(e.message), { serverStack: e.stack }); }
      return result === undefined ? null : JSON.parse(JSON.stringify(result));
    },
    runAsOwner(name, ...args) {
      const fn = lookup(name);
      if (typeof fn !== 'function') throw new Error(name + ' is not a function');
      return as(OWNER, fn, args);
    },
    setup() {
      app.runAsOwner('setupSystem');
      const row = app.sheet(g.SHEET.permission)[1];
      return { email: row[0], pin: row[2] };
    },
    sheet(name) { const r = sheetOf(name).getDataRange().getDisplayValues(); return r; },
    setSheet(name, rows) {
      if (!book().getSheetByName(name)) book().insertSheet(name);
      const s = sheetOf(name), width = Math.max(...rows.map((r) => r.length));
      s.clearContents();
      s.maxRows = Math.max(s.maxRows, rows.length); s.maxCols = Math.max(s.maxCols, width);
      const text = (v) => { const t = String(v === undefined || v === null ? '' : v); return /^['=]/.test(t) ? "'" + t : t; };
      s.getRange(1, 1, rows.length, width).setNumberFormat('@').setValues(rows.map((r) => Array.from({ length: width }, (_, i) => text(r[i]))));
    },
    addUser(email, role, pin) { app.setSheet(g.SHEET.permission, app.sheet(g.SHEET.permission).concat([[email, role, pin]])); },
    setNow(iso) { frozen = Date.parse(iso); offset = 0; },
    stubFetch(handler) { state.fetchHandler = handler; },
    fireTrigger(fnName) {
      const t = state.triggers.find((x) => x.fn === fnName);
      if (!t) throw new Error('No trigger for ' + fnName);
      return as('', lookup(fnName), [inside({ triggerUid: t.id, authMode: 'FULL' })]);
    },
    page() { return as('', lookup('doGet'), [inside({ parameter: {} })]); }
  };
  return app;
}
module.exports = { loadApp, OWNER };
