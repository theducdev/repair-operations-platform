// Runs the whole app on this machine with in-memory Google services, for browser testing.
//   node tests/local-server.js [port] [--tickets N]
// Accounts: su@test.local / su (Superuser), ed@test.local / ed (Editor). Data is lost when the server stops.
const http = require('http');
const { loadApp } = require('./gas-emulator');
const { generateTickets, catalogFromApp } = require('../scripts/generate-load-test-tickets');

const args = process.argv.slice(2);
const at = args.indexOf('--tickets');
const tickets = at >= 0 ? Number(args[at + 1]) : 0;
const port = Number(args.find((a, i) => /^\d+$/.test(a) && (at < 0 || i !== at + 1)) || 8787);
const base = 'http://localhost:' + port;

// Browser side of google.script.run, including its rule that each chain keeps its own handlers.
const SHIM = `<script>
(function() {
  function runner(ok, fail, extra) {
    return new Proxy({}, { get: function(_, name) {
      if (name === 'withSuccessHandler') return function(f) { return runner(f, fail, extra); };
      if (name === 'withFailureHandler') return function(f) { return runner(ok, f, extra); };
      if (name === 'withUserObject') return function(o) { return runner(ok, fail, o); };
      return function() {
        fetch('/rpc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fn: name, args: Array.prototype.slice.call(arguments) }) })
          .then(function(r) { return r.json(); })
          .then(function(r) { if (r.error !== undefined) { if (fail) fail(new Error(r.error), extra); else console.error('Uncaught server error: ' + r.error); } else if (ok) ok(r.result, extra); });
      };
    } });
  }
  window.google = window.google || {};
  google.script = { run: runner(null, null) };
})();
</script>`;

const app = loadApp({ quiet: false });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
app.stubFetch((url) => (/googleusercontent|drive\.google/.test(url) ? new app.Blob(PNG, 'image/png', 'image.png') : null));
app.setup();
app.addUser('su@test.local', 'Superuser', 'su');
app.addUser('ed@test.local', 'Editor', 'ed');
if (tickets) {
  const rows = generateTickets({ count: tickets, today: app.g.todayKey_(), catalog: catalogFromApp(app) });
  app.setSheet('Repair Data', [app.sheet('Repair Data')[0]].concat(rows));
}

// Files live in memory, so links to them are pointed at this server.
const localLinks = (json) => json.replace(/https:\/\/(?:drive\.google\.com\/file\/d|lh3\.googleusercontent\.com\/d)\/([\w-]+)(?:\/view(?:\?usp=drivesdk)?)?/g,
  (link, id) => (app.files.some((f) => f.id === id) ? base + '/files/' + id : link));

const send = (res, code, type, body) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };
const json = (res, value) => send(res, 200, 'application/json; charset=utf-8', JSON.stringify(value, null, 1));

http.createServer((req, res) => {
  const url = new URL(req.url, base);
  try {
    if (url.pathname === '/') {
      const page = app.page();
      return send(res, 200, 'text/html; charset=utf-8', page.getContent().replace(/<head>/, () => '<head><title>' + page.title + '</title>' + SHIM));
    }
    if (url.pathname === '/rpc' && req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        let out;
        try {
          const { fn, args: list } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          out = { result: app.call(fn, ...list) };
        } catch (e) { out = { error: e.message }; if (!/Access denied/.test(e.message)) console.log('[rpc]', e.serverStack || e.stack); }
        send(res, 200, 'application/json; charset=utf-8', localLinks(JSON.stringify(out)));
      });
      return undefined;
    }
    if (url.pathname.startsWith('/files/')) {
      const file = app.files.find((f) => f.id === url.pathname.slice(7));
      return file ? send(res, 200, file.blob.type, file.blob.bytes) : send(res, 404, 'text/plain', 'not found');
    }
    if (url.pathname === '/debug/sheet') return json(res, app.sheet(url.searchParams.get('name')));
    if (url.pathname === '/debug/files') return json(res, app.files.map((f) => ({ id: f.id, name: f.getName(), type: f.blob.type, size: f.getSize(), sharing: f.sharing })));
    if (url.pathname === '/debug/triggers') return json(res, app.triggers.map(({ fn, hour, zone, everyDays }) => ({ fn, hour, zone, everyDays })));
    if (url.pathname === '/debug/mails') {
      const blob = (b) => ({ name: b.name, type: b.type, size: b.bytes.length });
      return json(res, app.mails.map((m) => ({ ...m, inlineImages: Object.fromEntries(Object.entries(m.inlineImages || {}).map(([k, b]) => [k, blob(b)])), attachments: (m.attachments || []).map(blob) })));
    }
    if (url.pathname === '/debug/fire') { app.fireTrigger(url.searchParams.get('fn')); return json(res, { fired: url.searchParams.get('fn') }); }
    return send(res, 404, 'text/plain', 'not found');
  } catch (e) {
    console.log('[server]', e.stack);
    return send(res, 500, 'text/plain; charset=utf-8', e.message);
  }
}).listen(port, '127.0.0.1', () => console.log(`Ready: ${base}  (tickets: ${tickets})`));
