/** Shared constants: sheet names, column order, labels, schedules. */
const SHEET = {
  menu: 'Menu',
  repair: 'Repair Data',
  master: 'Master Report',
  wip: 'WIP_History',
  test: 'ErrorCode_Test',
  defect: 'ErrorCode_Defect',
  guide: 'Repair Guide',
  permission: 'Permission',
  importTab: 'Import'
};

// Column order of "Repair Data". The front end reads rows by index, so the order must not change.
const REPAIR_FIELDS = [
  'oem', 'projectName', 'build', 'skuNo', 'sn', 'failureStation', 'failureDate', 'testFailureCode',
  'failureLog', 'action', 'rootCause', 'responsibility', 'status', 'finishedDate', 'operator', 'category',
  'location', 'remark', 'defectCode', 'repairDay', 'lastEdit', 'editor', 'attachment', 'repairType'
];
// The first header must stay "OEM": the pending page uses it to recognise the header row.
const REPAIR_HEADERS = [
  'OEM', 'Project Name', 'Build', 'SKU NO.', 'SN', 'Failure Station', 'Failure Date', 'Test Failure Code',
  'Failure Log', 'Action', 'Root Cause', 'Responsibility', 'Status', 'Finished Date', 'Operator', 'Category',
  'Location', 'Remark', 'Defect Code', 'Repair Day', 'Last Edited', 'Last Editor', 'Attachment Link', 'Repair Type'
];

// Column order of "Master Report" (RMA): the first 23 columns match Repair Data.
const MASTER_FIELDS = REPAIR_FIELDS.slice(0, 23).concat([
  'partNumber', 'kid', 'subject', 'priority', 'assignee', 'firmwareVersion', 'tacStatus', 'aeFailureDuplication',
  'customerTicketNumber', 'requestDate', 'rmaNo', 'ufiRmaCaseNumber', 'inOutWarranty', 'customerReturnTrackingNo',
  'rmaFailureDescription', 'crmRemark', 'warrantyLabel', 'actualFailureSymptom', 'receivedDate', 'provideCidReportDate',
  'incomingVisualInspection', 'cidOrNot', 'ufiAgreesToRepairCidDate', 'dueDate', 'preTestStartDate', 'repairingStartDate',
  'fullFunctionTestStartDate', 'debugAction', 'rmaRootCause', 'returnToFactoryInformation', 'reportFaDate',
  'returnToCustAddress', 'shipBackDate', 'repairedReturnTrackingNo', 'repairRework', 'tat', 'tatAdjustment',
  'tatAdjustmentReason', 'tacIssueNo', 'replacedRepairedBoard', 'materialPartNumber', 'qty', 'replacedOldSn',
  'replacedNewSn', 'materialType'
]);
const MASTER_HEADERS = REPAIR_HEADERS.slice(0, 23).concat([
  'Part Number', 'kid', 'Subject', 'Priority', 'Assignee', 'Firmware version', 'TAC Status', 'AE Failure Duplication',
  'Customer Ticket Number', 'Request date', 'RMA No.', 'Ufi RMA Case number', 'In/Out Warranty', 'Customer Return Tracking No.',
  'RMA Failure Description', 'CRM Remark', 'Warranty Label (Y/N)', 'Actual Failure symptom', 'Received Date', 'Provide CID report date',
  'Incoming Visual Inspection', 'CID or not', 'Ufi agrees to repair CID date', 'Due Date', 'Pre-Test Start Date', 'Repairing Start Date',
  'Full Function Test Start Date', 'Debug Action', 'RMA Root Cause', 'Return to Factory Information', 'Report FA Date',
  'Return to CUST Address', 'Ship back date', 'Repaired Return Tracking No', 'Repair/Rework', 'TAT', 'TAT-Adjustment',
  'TAT-Adjustment Reason', 'TAC Issue No', 'Replaced / Repaired Board', 'Material Part Number', 'QTY', 'Replaced Old SN',
  'Replaced New SN', 'Material Type'
]);

const TEST_HEADERS = ['Code', 'Category', 'Flow No.', 'Flow Name', 'Description', 'Vietnamese', 'Note', 'Trigger CMD', 'Fail Keyword', 'Created At', 'Creator'];
const DEFECT_HEADERS = ['Code', 'Description', 'Vietnamese', 'Remark', 'Created At', 'Creator'];
const GUIDE_HEADERS = ['Category', 'Title', 'Content', 'Error Code (JSON)', 'Image URL (JSON)', 'Creator', 'Created At', 'Old Remark'];
const WIP_HEADERS = ['Date', 'CM Site', 'Type', 'On going', 'Pending', 'Verifying', 'Recorded At'];
const PERMISSION_HEADERS = ['Email', 'Role (Superuser / Editor)', 'Passcode'];

const TYPE_MACHINE = 'Machine Repair';
const TYPE_BOARD = 'PCBA Repair';
const SITE_FVN_DCN = 'FVN-DCN';

function siteLabel_(site) {
  return /^(?:FVN[-_])?DCN$/i.test(String(site).trim()) ? SITE_FVN_DCN : site;
}

function repairTypeLabel_(type) {
  return type === 'Board Repair' ? TYPE_BOARD : type;
}
const GUIDE_CATEGORIES = ['Troubleshooting', 'Repair Knowledge', 'Test Commands'];
const GUIDE_FAULT = GUIDE_CATEGORIES[0];
const WARN_LINES = [10, 20, 30];
const HIGH_WIP = 30;
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const MAX_CELL_CHARS = 50000; // hard limit of one Google Sheets cell

const SCHEDULES = {
  snapshot: { fn: 'recordDailyRepairSnapshot', hour: 1 },
  daily: { fn: 'sendDailyReportEmails', hour: 8 },
  code: { fn: 'sendErrorCodeDigest', hour: 22 }
};
