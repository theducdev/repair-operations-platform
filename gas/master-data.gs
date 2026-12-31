/** Menu columns remain compatible with existing repairs and the Category cascade. */
const MASTER_MENU_ = {
  site: { label: 'CM Site', col: 0 },
  model: { label: 'Model Name', col: 2, parent: 1, parentKind: 'site' },
  build: { label: 'Build', col: 3 },
  station: { label: 'Failure Station', col: 4 },
  sku: { label: 'SKU NO.', col: 13, parent: 14, parentKind: 'model', optionalParent: true },
  status: { label: 'Status', col: 7 },
  operator: { label: 'Operator', col: 9, parent: 8, parentKind: 'site' },
  category: { label: 'Category', col: 10 },
  location: { label: 'Location', col: 12, parent: 11, parentKind: 'category' },
  responsibility: { label: 'Responsibility', col: 6 }
};

function masterMenuRows_() {
  const sheet = sheet_(SHEET.menu);
  const width = Math.min(sheet.getMaxColumns(), 15);
  return sheet.getRange(1, 1, Math.max(1, sheet.getLastRow()), width).getDisplayValues()
    .map(function(row) {
      while (row.length < 15) row.push('');
      return row;
    });
}

function masterMenuValue_(kind, value) {
  const text = String(value == null ? '' : value).trim();
  return kind === 'site' ? siteLabel_(text) : text;
}

function masterMenuLists_(rows) {
  const lists = {};
  Object.keys(MASTER_MENU_).forEach(function(kind) {
    const spec = MASTER_MENU_[kind], seen = new Set();
    lists[kind] = rows.slice(1).map(function(row) {
      return {
        value: masterMenuValue_(kind, row[spec.col]),
        parent: spec.parentKind ? masterMenuValue_(spec.parentKind, row[spec.parent]) : ''
      };
    }).filter(function(item) {
      if (!item.value) return false;
      const key = JSON.stringify([item.parent, item.value]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });
  return lists;
}

function getMasterData(auth) {
  requireSuperuser_(auth);
  return { lists: masterMenuLists_(masterMenuRows_()), codes: getErrorCodes() };
}

/** Edit or retire dropdown entries. Existing ticket values are stored separately. */
function saveMasterMenuItem(data) {
  requireSuperuser_(data);
  const kind = data.kind;
  const spec = Object.prototype.hasOwnProperty.call(MASTER_MENU_, kind) && MASTER_MENU_[kind];
  if (!spec || !['add', 'edit', 'remove'].includes(data.action)) throw new Error('Invalid master data action.');
  const before = masterMenuValue_(kind, data.before);
  const beforeParent = spec.parentKind ? masterMenuValue_(spec.parentKind, data.beforeParent) : '';
  const value = data.action === 'remove' ? '' : masterMenuValue_(kind, data.value);
  const parent = spec.parentKind && value ? masterMenuValue_(spec.parentKind, data.parent) : '';
  if (data.action !== 'remove' && !value) throw new Error('Enter a value.');
  return withLock_(function() {
    const rows = masterMenuRows_(), records = rows.slice(1);
    const lists = masterMenuLists_(rows);
    if (spec.parentKind && value && !(spec.optionalParent && !parent) &&
        !lists[spec.parentKind].some(function(item) { return item.value === parent; })) {
      throw new Error('Choose an existing ' + MASTER_MENU_[spec.parentKind].label + '.');
    }
    const matches = records.filter(function(row) {
      return before && masterMenuValue_(kind, row[spec.col]) === before &&
        (!spec.parentKind || masterMenuValue_(spec.parentKind, row[spec.parent]) === beforeParent);
    });
    if (data.action !== 'add' && !matches.length) throw new Error('Item has changed. Reload and try again.');
    if (value && records.some(function(row) {
      return !matches.includes(row) && normKey_(masterMenuValue_(kind, row[spec.col])) === normKey_(value) &&
        (!spec.parentKind || masterMenuValue_(spec.parentKind, row[spec.parent]) === parent);
    })) throw new Error('This entry already exists.');
    const children = Object.values(MASTER_MENU_).filter(function(child) { return child.parentKind === kind; });
    if (data.action !== 'add') {
      children.forEach(function(child) {
        // A Model may be shared by multiple sites. Move its SKUs only after its last site entry changes.
        if (records.some(function(row) { return !matches.includes(row) && masterMenuValue_(kind, row[spec.col]) === before; })) return;
        const linked = records.filter(function(row) { return masterMenuValue_(kind, row[child.parent]) === before; });
        if (!value && linked.some(function(row) { return row[child.col]; })) {
          throw new Error('Remove or move the entries under this item first.');
        }
        linked.forEach(function(row) { row[child.parent] = value; });
      });
    }
    const assign = function(row, nextValue, nextParent) {
      row[spec.col] = nextValue;
      if (spec.parentKind) row[spec.parent] = nextParent;
    };
    if (data.action !== 'add') matches.forEach(function(row, index) {
      assign(row, index ? '' : value, index ? '' : parent);
    });
    else {
      let row = records.find(function(item) { return !item[spec.col] && (!spec.parentKind || !item[spec.parent]); });
      if (!row) { row = Array(15).fill(''); rows.push(row); }
      assign(row, value, parent);
    }
    rows[0][13] = 'SKU NO.';
    rows[0][14] = 'SKU Model';
    writeRows_(sheet_(SHEET.menu), 1, rows);
    return { lists: masterMenuLists_(rows) };
  });
}

function requireKnownLocation_(data, stored) {
  if (!data.location) return;
  if (stored && stored[15] === data.category && stored[16] === data.location) return;
  const lists = masterMenuLists_(masterMenuRows_());
  if (!lists.category.some(function(item) { return item.value === data.category; }) ||
      !lists.location.some(function(item) { return item.parent === data.category && item.value === data.location; })) {
    throw new Error('Choose a Location that belongs to the selected Category.');
  }
}
