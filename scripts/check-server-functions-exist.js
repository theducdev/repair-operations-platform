// Checks that every server function the page calls exists, and that every other public function is guarded.
const fs = require('fs');
const path = require('path');
const gas = path.join(__dirname, '..', 'gas');
const load = (ext) => fs.readdirSync(gas).filter((f) => f.endsWith(ext)).map((f) => fs.readFileSync(path.join(gas, f), 'utf8')).join('\n');
const client = load('.html'), server = load('.gs');

/** Index after the bracket that closes the one at i; strings are skipped. */
function closeOf(s, i) {
  let depth = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'" || c === '`') { for (i++; s[i] !== c; i++) if (s[i] === '\\') i++; }
    else if (c === '/' && /[(,=]\s*$/.test(s.slice(Math.max(0, i - 3), i))) { for (i++; s[i] !== '/'; i++) if (s[i] === '\\') i++; }
    else if (c === '(') depth++;
    else if (c === ')' && --depth === 0) return i + 1;
  }
  throw new Error('Unbalanced brackets');
}

const called = new Set(), dynamic = [];
for (let at = client.indexOf('google.script.run'); at !== -1; at = client.indexOf('google.script.run', at + 1)) {
  let i = at + 'google.script.run'.length;
  for (;;) {
    const m = /^\s*(?:\.(\w+)\s*(?=\()|\[(\w+)\])/.exec(client.slice(i, i + 200));
    if (!m) throw new Error('Cannot read the call at offset ' + at);
    if (m[2]) { dynamic.push(m[2]); break; }
    if (!/^with(Success|Failure)Handler$|^withUserObject$/.test(m[1])) { called.add(m[1]); break; }
    i = closeOf(client, i + m[0].length);
  }
}
for (const m of client.matchAll(/mailCall\('(\w+)'/g)) called.add(m[1]);

const defined = new Map();
for (const m of server.matchAll(/^function (\w+)\s*\([^)]*\)\s*\{(.*)\}\s*$|^function (\w+)\s*\([^)]*\)\s*\{([\s\S]*?)^\}/gm)) defined.set(m[1] || m[3], m[1] ? m[2] : m[4]);
const isPublic = (n) => !n.endsWith('_');
const missing = [...called].filter((n) => !defined.has(n) || !isPublic(n));
const others = [...defined.keys()].filter((n) => isPublic(n) && !called.has(n));
const PAGE_ENTRY = ['doGet', 'include'];
const open = others.filter((n) => !PAGE_ENTRY.includes(n) && !/require(OwnerOrTrigger|Superuser|Editor)_\(/.test(defined.get(n)));

console.log('called by the page: ' + called.size + ' (plus dynamic: ' + (dynamic.join(', ') || 'none') + ')\n  ' + [...called].sort().join(', '));
console.log('missing on the server: ' + (missing.join(', ') || 'none'));
console.log('public but not called by the page: ' + (others.join(', ') || 'none'));
console.log('public, not called and NOT guarded: ' + (open.join(', ') || 'none'));
process.exitCode = missing.length || open.length || called.size !== 24 ? 1 : 0;
