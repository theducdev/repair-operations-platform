# Backend code review

Scope: `gas/*.gs` (without seeds, legacy map, `zz-acceptance-temp.gs`), `gas/script-tooltips.html`, plus the frontend code that builds the payloads.
Method: read all code; `node --test tests/*.test.js` = 66 pass, 0 fail; extra probes in the local emulator; SheetJS 0.18.5 (version used by the page) run in Node. Nothing run on the live deployment.
"Reproduced" = observed in emulator/SheetJS. "By reading" = not executed.

## High

### H1. Editing an RMA ticket erases 7 columns (reproduced)
- Where: `gas/master-report.gs:54-56`, `gas/repair.gs:79`; payload `gas/page-repair-form.html` `submitForm`, rma branch.
- Form always sends `failureStation, failureDate, failureLog, action, repairDay` as `''` and never sends `rootCause, remark`. `updateRow_` rewrites the whole row from the payload.
- Scenario: Excel import fills Failure Log, Action, Root Cause, Remark. Editor opens ticket, changes Priority, saves. All 7 cells become empty, message says Updated.
- Fix: in the RMA update, read the stored row inside the lock and keep stored values for these 7 fields when the payload has them blank or missing. They have no input on the form, so nobody can be clearing them on purpose.

### H2. RMA import keeps most date formats as raw text; ticket then disappears from search and the date is erased on edit
- Where: `gas/master-report.gs:84-89`.
- Only `yyyy/m/d` and `m/d/yy` are parsed. SheetJS returns text in the cell's own format: a `dd/mm/yyyy` cell arrives as `26/12/2026`.
- Reproduced: `26/12/2026`, `12/26/2026`, `5-Mar-26` stored as typed; MR Search with a date range (page default 30 days) returns none of them.
- By reading: `parseSafeDateString` turns it into `26-12-2026`, invalid for `<input type=date>`, field is blank, saving erases the date.
- Fix: the page should convert real date cells to `yyyy/m/d` before upload (e.g. `dateNF: 'yyyy/m/d'` with `cellDates: true`; test it). Server: reject or count unparseable dates, as `convertExport_` does. Do not guess day/month order for text dates.

### H3. RMA import merges different tickets when S/N is a number of 12+ digits (SheetJS part reproduced)
- Where: `gas/page-master-report.html:303` (`raw: false`), `gas/master-report.gs:97,108-126`.
- `123456789012` and `123456789999` in General-format cells both arrive as `1.23457E+11`. With the same RMA No. and case, the second row overwrites the first and is counted as "updated". The real S/N is lost either way.
- Only matters if such S/Ns exist and are stored as numbers.
- Fix: page reads the raw value for numeric S/N cells; server refuses S/N matching `/^\d(\.\d+)?E\+\d+$/i`.

### H4. Two editors on the same ticket: the later save silently undoes the earlier one (reproduced)
- Where: `gas/repair.gs:70-82`. The lock orders the writes but nothing checks that the form was loaded from the current row.
- Scenario: A and B open row 2. A saves a new Action. B saves a Remark. A's Action returns to the old text; both see Updated.
- Same gap: a row deleted or sorted in the sheet meanwhile makes the save hit another ticket. `docs/admin-guide.md:5` warns about this, code does not detect it.
- Fix: send the loaded S/N and `lastEdit` with the update; compare with the stored row inside the lock; refuse with "changed, reload". Needs a small frontend and contract change. `lastEdit` has one-second precision and is blank on imported tickets, so compare S/N too.

## Medium

### M1. Mail with more than 50 recipients always fails
- Where: `gas/mail-send.gs:44,135`; nothing checks it in `gas/mail-settings.gs:27`.
- Google limit: 50 recipients per message. The digest puts every group's To and CC in one mail. 60 distinct addresses save fine, then the digest fails every night; the cursor correctly stays, so codes pile up unsent. `docs/admin-guide.md` lists only the daily limit.
- Fix: refuse on save when one group, or the union of `code` groups, exceeds 50; or send in batches (then move the cursor only after all batches, accepting repeats on partial failure).

### M2. Editing a ticket whose value is no longer in the Menu blanks that field (by reading)
- Where: `gas/page-repair-form.html:67-70`, `loadToEdit`; same for `er_` selects. The server accepts the blank.
- Setting `select.value` to a missing option gives `''`. Scenario: operator removed from Menu, someone edits an open ticket of theirs, Operator is erased. Closed ticket: save is blocked until another operator is chosen. Conflicts with EDIT-02 and IMP-02 (unknown values are kept).
- Fix: when loading, add the stored value as an option if missing.

## Low

- L1 `gas/repair.gs:46,49` (reproduced): admin types a code in the sheet with a trailing space in the description; label keeps it, input is trimmed, so no ticket can be created with that code. Fix: trim both sides. Seed data has no such label.
- L2 `gas/sheet-utils.gs:69-72` (reproduced): `2026-13-45` is accepted, Repair Day stored as `NaN`. Direct call or import only, the date picker prevents it. Fix: validate the calendar date in `dateKey_`.
- L3 `gas/dashboard.gs:15-31` (by reading): a failed snapshot writes nothing, so Last run still shows the previous OK; `docs/admin-guide.md` says it includes errors. Fix: catch, record, rethrow like the digest.
- L4 `gas/repair.gs:78` (reproduced): attachment cell text that is not a URL is dropped on any edit. Fix: append to the stored text instead of rebuilding it.
- L5 `gas/mail-settings.gs:63` (by reading): two Superusers saving lists, last one wins without notice.
- L6 `gas/record-logic.gs:36` (reproduced): a station named `constructor` gives a text count. Unrealistic; `Object.create(null)` fixes it.
- L7 `gas/repair.gs:61,75`, `gas/master-report.gs:46` (by reading): files are uploaded before the lock and the cell length check; a failed save leaves public orphan files in Drive.

## Clean

- Authorization: every write checks the role on the server; owner/trigger functions reject anonymous calls; helpers end in `_`. `include` can only return HTML files already sent to the browser. No function returns passcodes.
- Appends and code numbering: row and number are chosen inside the lock.
- Row numbers: blank rows are filtered after numbering, so the index stays right.
- HTML injection: guide, hints, mail and attachment links are escaped; only http(s) links are rendered.
- Digest cursor: no missed or repeated code at the second boundary; moves only after sending.
- Time zone and two-month day range, including short months.
- 9KB property check, 50,000-character check, 11,000-row import (emulator only, says nothing about live run time).
- `script-tooltips.html`: no injection, no defect found.

## Not verified

- Formula protection writes `'` + text into cells formatted `@`. The emulator assumes Sheets strips the apostrophe; only DATA-02 on the live sheet proves it.
- Real run times and lock waits at 11,000 rows. `importMappedExcelData` rewrites the whole Master Report inside the lock.

## Before release

`gas/zz-acceptance-temp.gs` is a public function guarded only by a secret in source. It can read any sheet, including `Permission`. Delete it and redeploy; deleting the local file alone does not change the live version.

## Unresolved questions

1. Re-importing a file without RMA No./case columns adds a second row for a known S/N (reproduced). Follows the key rule in phase 3; is that wanted?
2. Do 12+ digit numeric S/Ns occur in the RMA files?
3. H4: refuse the stale save, or keep last-save-wins as the original may do?
