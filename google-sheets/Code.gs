const COLS = {
  Items: ['id','name','price','cost','img'],
  Sales: ['id','date','items','total','cost','pay','who','paid','paidOn'],
  Expenses: ['id','date','what','amount'],
  Settings: ['id','shop','upi']
};

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Thela Khata')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function sheet_(name) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, sh.getMaxRows(), COLS[name].length).setNumberFormat('@');
    sh.appendRow(COLS[name]);
  }
  return sh;
}

function load() {
  const out = {};
  Object.keys(COLS).forEach(name => {
    const rows = sheet_(name).getDataRange().getDisplayValues().slice(1);
    out[name] = rows.map(r => Object.fromEntries(COLS[name].map((k, i) => [k, r[i]])));
  });
  return out;
}

function upsert(name, obj) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_(name);
    const ids = sh.getDataRange().getDisplayValues().map(r => r[0]);
    const at = ids.indexOf(String(obj.id));
    const row = at < 0 ? sh.getLastRow() + 1 : at + 1;
    const values = COLS[name].map(k => obj[k] === undefined ? '' : String(obj[k]));
    sh.getRange(row, 1, 1, values.length).setNumberFormat('@').setValues([values]);
  } finally {
    lock.releaseLock();
  }
}

function remove(name, id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_(name);
    const at = sh.getDataRange().getDisplayValues().findIndex((r, i) => i > 0 && r[0] === String(id));
    if (at > 0) sh.deleteRow(at + 1);
  } finally {
    lock.releaseLock();
  }
}
