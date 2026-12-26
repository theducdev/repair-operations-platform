/** Repair guide articles. Text is stored plain; [Img N] marks where image N is shown. */
const GUIDE_IMG_STYLE_ = 'max-width:100%; width:100%; height:auto; display:block; border-radius:8px; margin:15px 0; border: 1px solid #ccc; box-shadow:0 4px 8px rgba(0,0,0,0.15); cursor:zoom-in;';

function parseJsonList_(text) {
  try { const v = JSON.parse(text || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}

/** Safe HTML for element content; quotes stay readable because the result is never put into an attribute. */
function guideText_(text) { return escapeHtml_(text).replace(/&quot;/g, '"').replace(/\r?\n/g, '<br>'); }

function guideImageHtml_(url) {
  if (!/^https:\/\//.test(url)) return '';
  const m = /\/d\/([\w-]+)/.exec(url);
  const src = m ? 'https://lh3.googleusercontent.com/d/' + m[1] : url;
  return '<a href="' + escapeHtml_(url) + '" target="_blank"><img src="' + escapeHtml_(src) + '" style="' + GUIDE_IMG_STYLE_ + '"></a>';
}

/** Images that no token refers to are added at the end. */
function guideContentHtml_(text, urls) {
  const used = {};
  const html = guideText_(text).replace(/\[Img (\d+)\]/g, function(token, n) {
    if (!urls[n - 1]) return token;
    used[n - 1] = true;
    return guideImageHtml_(urls[n - 1]);
  });
  return html + urls.filter(function(u, i) { return !used[i]; }).map(guideImageHtml_).join('');
}

/** Row 0 is the header; then [category, title, content, remark, codes, creator, created, ""]. */
function getRepairGuideData() {
  return [GUIDE_HEADERS].concat(readRows_(SHEET.guide, 8).filter(function(r) { return r[0] || r[1]; }).map(function(r) {
    return [guideText_(r[0]), guideText_(r[1]), guideContentHtml_(r[2], parseJsonList_(r[4])), guideText_(r[7]),
      guideText_(parseJsonList_(r[3]).join(', ')), guideText_(r[5]), guideText_(r[6]), ''];
  }));
}

/** Test code -> titles of the troubleshooting articles that cover it. */
function getGuideHintMap() {
  const map = {};
  readRows_(SHEET.guide, 4).forEach(function(r) {
    if (r[0] !== GUIDE_FAULT) return;
    parseJsonList_(r[3]).forEach(function(code) { (map[code] = map[code] || []).push(r[1]); });
  });
  return map;
}

function saveRepairGuide(data) {
  const role = requireEditor_(data);
  const refuse = function(message) { return { ok: false, message: '⚠️ ' + message }; };
  const title = String(data.title || '').trim(), content = String(data.content || '').trim(), images = data.images || [];
  if (GUIDE_CATEGORIES.indexOf(data.category) === -1) return refuse('Select a category. (Vui lòng chọn loại.)');
  if (!title) return refuse('Enter a title. (Vui lòng nhập tiêu đề.)');
  if (!content && !images.length) return refuse('Enter content or add an image. (Vui lòng nhập nội dung hoặc thêm ảnh.)');
  if (images.length > 10) return refuse('At most 10 images per article. (Tối đa 10 ảnh mỗi bài.)');
  if (images.some(function(i) { return !/^image\/(jpeg|gif)$/.test(i.mimeType); })) return refuse('Unsupported image format. (Định dạng ảnh không hỗ trợ.)');
  let codes = [];
  if (data.category === GUIDE_FAULT) {
    const known = getErrorCodes().test.map(function(r) { return r[0]; });
    codes = (data.errorCodes || []).filter(function(c) { return known.indexOf(c) !== -1; });
    if (!codes.length) return refuse('Troubleshooting articles need at least one Test Error Code. (Bài xử lý sự cố cần ít nhất một Test Error Code.)');
  }
  cell_(content); // refuse oversized text before any image is uploaded
  const urls = images.map(function(i) {
    const file = saveSharedFile_('Guide Images', Utilities.newBlob(Utilities.base64Decode(i.data), i.mimeType, i.name));
    return 'https://drive.google.com/file/d/' + file.getId() + '/view';
  });
  withLock_(function() {
    appendRows_(SHEET.guide, [[data.category, title, content, codes.length ? JSON.stringify(codes) : '', urls.length ? JSON.stringify(urls) : '', role.email, now_(), '']]);
  });
  return { ok: true, message: '✅ Article added (Đã thêm bài): ' + title };
}
