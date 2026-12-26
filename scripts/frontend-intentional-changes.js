// Every front-end change that is not plain translation. Nothing else may differ from the original page.

const swap = (from, to) => (line) => {
  if (line.split(from).length !== 2) throw new Error('expected exactly one "' + from + '" in: ' + line.trim().slice(0, 120));
  return line.replace(from, () => to);
};

// Wraps record values with escHtml() so text such as "<C806" is shown, not parsed as HTML.
const escapeCells = (line) => line
  .replace(/\((r\[\d+\])\s*\|\|\s*''\)(?!\.match)/g, 'escHtml($1)')
  .replace(/<td>'\+(r\[\d+\])\+'<\/td>/g, "<td>'+escHtml($1)+'</td>")
  .replace(/(font-weight:bold;">)'\+(r\[\d+\])\+'/g, "$1'+escHtml($2)+'")
  .replace(/\((r\[(?:6|13)\])\?\1\.split\(' '\)\[0\]:''\)/g, "escHtml(($1||'').split(' ')[0])")
  .replace(/<td>' \+ fDate \+ '<\/td>/g, "<td>' + escHtml(fDate) + '</td>")
  .replace(/href="'\+u\+'"/g, `href="'+escHtml(u)+'"`);

const HEADERS_VI = {
  'SN': 'Số sê-ri', 'OEM': 'Nhà máy', 'Project Name': 'Tên model', 'Build': 'Bản build', 'SKU NO.': 'Mã SKU', 'Station': 'Trạm',
  'Failure Station': 'Trạm lỗi', 'Fail Date': 'Ngày lỗi', 'Failure Date': 'Ngày lỗi', 'Fail Code': 'Mã lỗi', 'Test Failure Code': 'Mã lỗi kiểm thử',
  'Failure Log': 'Log lỗi', 'Action': 'Cách xử lý', 'Root Cause': 'Nguyên nhân gốc', 'Responsibility': 'Trách nhiệm', 'Status': 'Trạng thái',
  'Finished Date': 'Ngày xong', 'Operator': 'Người phụ trách', 'Category': 'Nhóm linh kiện', 'Location': 'Vị trí lỗi', 'Remark': 'Ghi chú',
  'Defect Code': 'Mã khuyết tật', 'Repair Day': 'Số ngày sửa', 'Attachment Link': 'Link tệp đính kèm', '維修類型 (Repair Type)': 'Loại sửa chữa',
  'Last Editor': 'Người sửa cuối'
};
const excelHeaders = (line) => line.replace(/\[\[(.*)\]\];/, (m, list) => '[[' + list.replace(/'([^']+)'/g, (q, name) => {
  if (!HEADERS_VI[name]) throw new Error('No Vietnamese header for ' + name);
  return "'" + (name.includes('Repair Type') ? 'Repair Type' : name) + ' (' + HEADERS_VI[name] + ")'";
}) + ']];');

const PATCHES = [
  { find: "if (hay.indexOf(q) === -1) continue;", why: 'Guide search missed titles containing &, < or >, so some hints opened nothing', fn: swap('hay.indexOf(q) === -1', "hay.indexOf(q) === -1 && hay.indexOf(q.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')) === -1") },
  { find: "XLSX.read(data, {type: 'array'})", why: 'Number formats are needed to recognise Excel dates', fn: swap("{type: 'array'}", "{type: 'array', cellNF: true}") },
  { lines: [22], why: 'Title font lacks Vietnamese accents', fn: (l) => l.replace(/font-family: [^;]+;/, 'font-family: "Segoe UI", "Microsoft JhengHei", sans-serif;') },
  { lines: [209], why: 'Subtitle shows the Vietnamese name', fn: swap('(Repair Operations Integration Platform)', '(Nền tảng tích hợp nghiệp vụ sửa chữa)') },
  { find: 'btnSubmitBtnPrev', why: 'Paging buttons referenced ids that do not exist', fn: (l) => l.replace('btnSubmitBtnPrev', 'btnPendingPrev').replace('btnSubmitBtnNext', 'btnPendingNext') },
  { find: "document.querySelector(pageId + ' button.btn')", why: 'On the RMA page this locked the import button instead of the submit button', fn: swap("' button.btn'", "' .button-area button.btn'") },
  { find: "var ws_data = [['SN'", count: 2, why: 'Bilingual Excel headers', fn: excelHeaders },
  { find: "🏭 ' + oem + '", count: 2, why: 'Escape text drawn into cards', fn: swap("' + oem + '", "' + escHtml(oem) + '") },
  { find: "🛠️ ' + type + '", why: 'Escape text drawn into cards', fn: swap("' + type + '", "' + escHtml(type) + '") },
  { find: "<span>' + s + '</span>", why: 'Escape text drawn into cards', fn: swap("' + s + '", "' + escHtml(s) + '") },
  { find: 'linkSpan.innerHTML = urls.map', count: 2, why: 'Escape links', fn: escapeCells },
  { find: "htmlStr += '<tr><td>' + editBtnHtml", count: 2, why: 'Escape text drawn into tables', fn: escapeCells },
  { find: ".innerHTML = '<td>' + editBtnHtml", count: 2, why: 'Escape text drawn into tables', fn: escapeCells },
  { find: 'var failCodeHtml = ', why: 'Escape text drawn into tables', fn: escapeCells },
  { find: "var r = searchData[i], tr = ", why: 'Escape text drawn into tables', fn: escapeCells }
];

const INSERTS = [
  { after: 1476, why: 'A stored value that left the Menu (old operator, location) was blanked when the ticket was edited', text: [
    `    function keepStoredOptions(pairs) {`,
    `      pairs.forEach(function(p) { var el = document.getElementById(p[0]), v = String(p[1] || ''); if (!el || !v || el.value === v) return; if (el.tagName === 'SELECT') { var o = document.createElement('option'); o.value = o.text = v; el.appendChild(o); } el.value = v; });`,
    `    }`
  ] },
  { after: 1498, why: 'Same as above, repair ticket form', text: [
    `      keepStoredOptions([['e_build', row[2]], ['e_failureStation', row[5]], ['e_responsibility', row[11]], ['e_status', row[12]], ['e_operator', row[14]], ['e_category', row[15]], ['e_location', row[16]]]);`
  ] },
  { after: 1871, why: 'Same as above, RMA form', text: [
    `      keepStoredOptions([['er_build', row[2]], ['er_responsibility', row[11]], ['er_status', row[12]], ['er_operator', row[14]], ['er_category', row[15]], ['er_location', row[16]], ['er_tacStatus', row[29]], ['er_inOutWarranty', row[35]], ['er_repairRework', row[57]], ['er_materialType', row[67]]]);`
  ] },
  { after: 1815, why: 'Excel dates in any display format become yyyy/m/d, and long numeric S/Ns keep all digits', text: [
    `            Object.keys(worksheet).forEach(function(k) { var c = worksheet[k]; if (!c || c.t !== 'n') return; if (c.z && XLSX.SSF.is_date(c.z)) c.w = XLSX.SSF.format('yyyy/m/d', c.v); else if (/E\\+/i.test(c.w || '')) c.w = String(c.v); });`
  ] },
  { after: 224, why: 'The original has no menu buttons for the RMA pages', text: [
    `    <button id="nav-rma" onclick="switchPage('page-rma', this)">📥 RMA Entry</button>`,
    `    <button id="nav-mrpending" onclick="switchPage('page-mrpending', this); loadMRPending();" style="display:none;">⏳ MR Open</button>`,
    `    <button id="nav-mrsearch" onclick="switchPage('page-mrsearch', this)" style="display:none;">🔎 MR Search</button>`,
    `    <button id="nav-edit-rma" onclick="switchPage('page-edit-rma', this)" style="display:none;">✏️ Edit MR</button>`
  ] },
  { after: 348, why: 'RMA buttons are shown to editors only', text: [
    `      ['nav-rma', 'nav-mrpending', 'nav-mrsearch'].forEach(function(id) { $id(id).style.display = ed ? 'inline-block' : 'none'; });`,
    `      if (!ed) { $id('nav-edit-rma').style.display = 'none'; var rp = document.querySelector('.page.active'); if (rp && ['page-rma', 'page-mrpending', 'page-mrsearch', 'page-edit-rma'].indexOf(rp.id) !== -1) switchPage('page-dashboard', $id('nav-dashboard')); }`
  ] },
  { after: 2722, why: 'Vietnamese tooltips', text: [`<?!= include('script-tooltips'); ?>`] }
];

module.exports = { PATCHES, INSERTS };
