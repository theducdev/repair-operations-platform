/** Test Failure Code and Defect Code dictionaries. */
function unpackBrackets_(text) {
  const t = String(text || '').trim();
  return t.charAt(0) === '[' && t.slice(-1) === ']' ? t.slice(1, -1).split('][').join('\n') : t;
}
function packBrackets_(list) {
  return (list || []).map(function(s) { return String(s).trim(); }).filter(Boolean).map(function(s) { return '[' + s + ']'; }).join('');
}
function normKey_(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function padNo_(n, len) { return String(n).padStart(len, '0'); }
function testLabel_(code, flowName, desc) { return '【' + code + '】' + flowName + '-' + desc; }
function defectLabel_(code, desc) { return '【' + code + '】' + desc; }

/** test: [code, letter, flowNo, flowName, desc, note, cmds, label, vi, keywords]; defect: [code, desc, vi, remark, label]. */
function getErrorCodes() { return errorCodeRows_(false); }

function errorCodeRows_(includeRetired) {
  return {
    test: readRows_(SHEET.test, TEST_HEADERS.length + 1).filter(function(r) { return r[0] && (includeRetired || r[TEST_HEADERS.length] !== 'retired'); }).map(function(r) {
      return [r[0], r[1], r[2], r[3], r[4], r[6], unpackBrackets_(r[7]), testLabel_(r[0], r[3], r[4]), r[5], unpackBrackets_(r[8])];
    }),
    defect: readRows_(SHEET.defect, DEFECT_HEADERS.length + 1).filter(function(r) { return r[0] && (includeRetired || r[DEFECT_HEADERS.length] !== 'retired'); }).map(function(r) {
      return [r[0], r[1], r[2], r[3], defectLabel_(r[0], r[1])];
    })
  };
}

/** The code is the stable identifier copied into old tickets and repair guides. */
function editErrorCode(data) {
  requireSuperuser_(data);
  const defect = data.kind === 'defect';
  if (!defect && !['test', 'cmd', 'kw'].includes(data.kind)) throw new Error('Unknown code type.');
  return withLock_(function() {
    const name = defect ? SHEET.defect : SHEET.test;
    const width = defect ? DEFECT_HEADERS.length : TEST_HEADERS.length;
    const rows = readRows_(name, width + 1);
    const index = rows.findIndex(function(row) { return row[0] === data.code; });
    if (index < 0 || rows[index][width] === 'retired') throw new Error('Code no longer exists. Reload and try again.');
    const row = rows[index].slice();
    if (data.action === 'remove') {
      if (!['test', 'defect'].includes(data.kind)) throw new Error('Retire the code from Master Data.');
      // Keep the code in column A reserved permanently, including for existing links.
      row[width] = 'retired';
    } else if (data.kind === 'cmd' || data.kind === 'kw') {
      const col = data.kind === 'cmd' ? 7 : 8;
      const tokens = unpackBrackets_(row[col]).split('\n');
      const value = String(data.value || '').trim();
      const token = tokens.indexOf(data.before);
      if (token === -1) throw new Error('Entry changed. Reload and try again.');
      if (!value || /\r|\n|\]\[/.test(value)) throw new Error('Enter a single value without bracket separators.');
      if (tokens.some(function(v, i) { return i !== token && v === value; })) throw new Error('This code already contains that entry.');
      // A command or keyword row is scoped to its displayed Test Failure Code.
      tokens[token] = value;
      row[col] = packBrackets_(tokens);
    } else {
      const values = data.values || {};
      const desc = String(values.desc || '').trim();
      if (!desc) throw new Error('Enter a description.');
      const descCol = defect ? 1 : 4;
      if (rows.some(function(other, i) {
        return i !== index && other[width] !== 'retired' && (defect || other[2] === row[2]) && normKey_(other[descCol]) === normKey_(desc);
      })) throw new Error('This description already exists.');
      row[descCol] = desc;
      row[defect ? 2 : 5] = String(values.vi || '').trim();
      row[defect ? 3 : 6] = String(values.note || '').trim();
      if (!defect) {
        [7, 8].forEach(function(col, i) {
          const items = String(values[i ? 'keywords' : 'cmds'] || '').split(/\r?\n/).map(function(s) { return s.trim(); }).filter(Boolean);
          if (items.some(function(s) { return s.includes(']['); })) throw new Error('Use one entry per line without bracket separators.');
          row[col] = packBrackets_(Array.from(new Set(items)));
        });
      }
    }
    writeRows_(sheet_(name), index + 2, [row]);
    return getErrorCodes();
  });
}

function refuse_(message, extra) { return Object.assign({ ok: false, message: message }, extra || {}); }

function saveDefectCode(data) {
  const role = requireSuperuser_(data), desc = String(data.desc || '').trim();
  if (!desc) return refuse_('⚠️ Enter a description. (Vui lòng nhập mô tả.)');
  return withLock_(function() {
    const rows = getErrorCodes().defect;
    const dup = rows.filter(function(r) { return normKey_(r[1]) === normKey_(desc); })[0];
    if (dup) return refuse_('⚠️ Duplicate description. Existing (Mô tả bị trùng. Đã có): ' + dup[4], { duplicate: true });
    const max = errorCodeRows_(true).defect.reduce(function(m, r) { const x = /^EC(\d+)$/i.exec(r[0].trim()); return x ? Math.max(m, Number(x[1])) : m; }, 0);
    const code = 'EC' + padNo_(max + 1, 3);
    appendRows_(SHEET.defect, [[code, desc, String(data.cn || '').trim(), String(data.remark || '').trim(), now_(), role.email]]);
    return { ok: true, code: code, message: '✅ Created (Đã tạo): ' + defectLabel_(code, desc) };
  });
}

/** Resolves an existing flow or numbers a new one: {flowNo, flowName} or {error}. */
function resolveFlow_(rows, data, letter) {
  if (data.flowMode !== 'new') {
    const flow = rows.filter(function(r) { return r[1] === letter && r[2] === String(data.flowNo || ''); })[0];
    return flow ? { flowNo: flow[2], flowName: flow[3] } : { error: refuse_('⚠️ Flow not found (Không tìm thấy quy trình): ' + data.flowNo) };
  }
  const flowName = String(data.flowName || '').trim();
  if (!flowName) return { error: refuse_('⚠️ Enter the new flow name. (Vui lòng nhập tên quy trình mới.)') };
  const same = rows.filter(function(r) { return r[1] === letter && normKey_(r[3]) === normKey_(flowName); })[0];
  if (same) return { error: refuse_('⚠️ This flow name already exists (Tên quy trình đã có): ' + same[2] + ' ' + same[3], { duplicate: true }) };
  const top = rows.reduce(function(m, r) { return r[1] === letter ? Math.max(m, Number(r[2].slice(1)) || 0) : m; }, 0);
  if (top >= 99) return { error: refuse_('⚠️ No flow numbers left in category (Đã hết số quy trình của loại) ' + letter) };
  return { flowNo: letter + padNo_(top + 1, 2), flowName: flowName };
}

function saveTestCode(data) {
  const role = requireSuperuser_(data), desc = String(data.desc || '').trim(), letter = String(data.letter || '');
  if (!/^[NPRCUDBF]$/.test(letter)) return refuse_('⚠️ Invalid flow category. (Loại quy trình không hợp lệ.)');
  if (!desc) return refuse_('⚠️ Enter a description. (Vui lòng nhập mô tả.)');
  if ((data.cmds || []).concat(data.keywords || []).some(function(s) { return String(s).indexOf('][') !== -1; })) {
    return refuse_('⚠️ CMD and keywords must not contain ][ (CMD và từ khoá không được chứa ][ ).');
  }
  return withLock_(function() {
    const rows = getErrorCodes().test, allCodes = errorCodeRows_(true).test;
    const flow = resolveFlow_(allCodes, data, letter);
    if (flow.error) return flow.error;
    const dups = rows.filter(function(r) { return normKey_(r[4]) === normKey_(desc); });
    const own = dups.filter(function(r) { return r[2] === flow.flowNo; })[0];
    if (own) return refuse_('⚠️ This flow already has the same description (Quy trình này đã có mô tả trùng):\n' + own[7], { duplicate: true });
    if (dups.length && !data.force) {
      return refuse_('Other flows have the same description (Quy trình khác có mô tả trùng):\n' +
        dups.slice(0, 5).map(function(r) { return r[7]; }).join('\n') + '\n\nCreate anyway? (Vẫn tạo?)', { needConfirm: true });
    }
    const last = allCodes.reduce(function(m, r) { return r[2] === flow.flowNo ? Math.max(m, Number(r[0].split('-')[1]) || 0) : m; }, 0);
    const code = flow.flowNo + '-' + padNo_(last + 1, 4);
    appendRows_(SHEET.test, [[code, letter, flow.flowNo, flow.flowName, desc, String(data.cn || '').trim(), String(data.note || '').trim(),
      packBrackets_(data.cmds), packBrackets_(data.keywords), now_(), role.email]]);
    return { ok: true, code: code, message: '✅ Created (Đã tạo): ' + testLabel_(code, flow.flowName, desc) };
  });
}
