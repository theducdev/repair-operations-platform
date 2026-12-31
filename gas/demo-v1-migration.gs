/** Prepare the supported DemoV1 data update without touching ticket history. */
function prepareDemoV1Catalog_(menu, codes) {
  const source = demoV1Catalog_();
  const nextMenu = menu.map(function(row) { return row.slice(); });
  const groups = [
    { column: 0, values: [source.site] },
    { column: 2, parentColumn: 1, values: source.models },
    { column: 3, values: source.builds },
    { column: 4, values: source.stations },
    { column: 9, parentColumn: 8, values: source.operators }
  ];
  const requiredRows = 1 + Math.max.apply(null, groups.map(function(group) { return group.values.length; }));
  while (nextMenu.length < requiredRows) nextMenu.push(Array(nextMenu[0].length).fill(''));
  groups.forEach(function(group) {
    nextMenu.slice(1).forEach(function(row, index) {
      row[group.column] = group.values[index] || '';
      if (group.parentColumn != null) row[group.parentColumn] = row[group.column] ? source.site : '';
    });
  });

  const wanted = new Map(source.test.map(function(row) { return [row[0], row]; }));
  if (wanted.size !== source.test.length) throw new Error('DemoV1 contains duplicate Test Failure Codes.');
  const updated = new Set();
  const nextCodes = codes.map(function(row, index) {
    const next = row.slice();
    if (!index) {
      next[11] = 'Lifecycle';
      next[12] = 'Source Flow Name';
      next[13] = 'Chinese Description';
    } else if (wanted.has(row[0])) {
      if (updated.has(row[0])) throw new Error('Test Failure Code is duplicated in the system: ' + row[0]);
      const input = wanted.get(row[0]);
      // Preserve translated flow names, Vietnamese descriptions and the existing lifecycle.
      next[4] = input[2];
      next[6] = input[4];
      next[7] = input[5];
      next[8] = input[6];
      next[12] = input[1];
      next[13] = input[3];
      updated.add(row[0]);
    }
    return next;
  });
  const missing = Array.from(wanted.keys()).filter(function(code) { return !updated.has(code); });
  if (missing.length) throw new Error('Review missing Test Failure Codes before importing: ' + missing.join(', '));
  return {
    menu: nextMenu, codes: nextCodes,
    summary: {
      site: source.site, models: source.models.length, builds: source.builds.length,
      stations: source.stations.length, operators: source.operators.length, testCodes: updated.size
    }
  };
}

function demoV1MigrationInput_() {
  const sheet = sheet_(SHEET.test);
  return {
    menu: masterMenuRows_(),
    codes: sheet.getRange(1, 1, sheet.getLastRow(), 14).getDisplayValues()
  };
}

function previewDemoV1Catalog() {
  requireOwnerOrTrigger_();
  const input = demoV1MigrationInput_();
  const summary = prepareDemoV1Catalog_(input.menu, input.codes).summary;
  console.log(JSON.stringify(summary));
  return summary;
}

/** Run once from the Apps Script editor. Category and Location are handled after approval. */
function applyDemoV1Catalog() {
  requireOwnerOrTrigger_();
  return withLock_(function() {
    if (prop_('DEMO_V1_CATALOG_APPLIED')) throw new Error('DemoV1 was already applied.');
    const input = demoV1MigrationInput_();
    const next = prepareDemoV1Catalog_(input.menu, input.codes);
    const backup = DriveApp.getFileById(book_().getId()).makeCopy(book_().getName() + ' - before DemoV1');
    console.log('Backup spreadsheet: ' + backup.getUrl());
    const menuSheet = sheet_(SHEET.menu);
    const codesSheet = sheet_(SHEET.test);
    try {
      writeRows_(menuSheet, 1, next.menu);
      writeRows_(codesSheet, 1, next.codes);
      SpreadsheetApp.flush();
      prop_('DEMO_V1_CATALOG_APPLIED', backup.getId());
    } catch (error) {
      writeRows_(menuSheet, 1, input.menu);
      if (next.menu.length > input.menu.length) {
        menuSheet.getRange(input.menu.length + 1, 1, next.menu.length - input.menu.length, input.menu[0].length).clearContent();
      }
      writeRows_(codesSheet, 1, input.codes);
      throw error;
    }
    console.log(JSON.stringify(next.summary));
    return next.summary;
  });
}

function prepareCategoryLocationReview_(rows, payload) {
  const current = masterMenuLists_(rows);
  const baseline = payload.baseline || {};
  const replacement = payload.replacement || {};
  const sameSet = function(left, right) {
    return Array.isArray(right) && left.length === right.length &&
      JSON.stringify(left.slice().sort()) === JSON.stringify(right.slice().sort());
  };
  const pairKeys = function(pairs) {
    return Array.isArray(pairs) && pairs.map(function(pair) { return JSON.stringify(pair); });
  };
  if (!sameSet(current.category.map(function(item) { return item.value; }), baseline.categories) ||
      !sameSet(pairKeys(current.location.map(function(item) { return [item.parent, item.value]; })), pairKeys(baseline.pairs))) {
    throw new Error('Menu no longer matches the workbook baseline. Compare changes before importing.');
  }
  const categories = replacement.categories;
  const pairs = replacement.pairs;
  const validText = function(value) { return typeof value === 'string' && value !== '' && value === value.trim(); };
  if (!Array.isArray(categories) || !categories.length || !categories.every(validText) ||
      new Set(categories.map(normKey_)).size !== categories.length || !Array.isArray(pairs) ||
      !pairs.every(function(pair) {
        return Array.isArray(pair) && pair.length === 2 && categories.includes(pair[0]) && validText(pair[1]);
      }) || new Set(pairKeys(pairs.map(function(pair) { return pair.map(normKey_); }))).size !== pairs.length) {
    throw new Error('The replacement contains an invalid or duplicate Category or Location.');
  }
  const next = rows.map(function(row) { return row.slice(); });
  const count = Math.max(categories.length, pairs.length, rows.length - 1);
  for (let i = 0; i < count; i++) {
    const row = next[i + 1] || (next[i + 1] = Array(next[0].length).fill(''));
    row[10] = categories[i] || '';
    [row[11], row[12]] = pairs[i] || ['', ''];
  }
  return next;
}

/** Apply the payload produced from the customer-approved workbook as the script owner. */
function applyCategoryLocationReview_(payload) {
  requireOwnerOrTrigger_();
  return withLock_(function() {
    const current = masterMenuRows_();
    const next = prepareCategoryLocationReview_(current, payload);
    const book = book_();
    const backup = DriveApp.getFileById(book.getId()).makeCopy(book.getName() + ' - before Category Location update');
    console.log('Backup spreadsheet: ' + backup.getUrl());
    writeRows_(sheet_(SHEET.menu), 1, next);
    return {
      categories: payload.replacement.categories.length,
      pairs: payload.replacement.pairs.length
    };
  });
}
