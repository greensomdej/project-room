/**
 * Code.js — จุดเข้าใช้งาน Google Apps Script (Web App) + ตัวเชื่อม Google Sheets
 *
 * วิธีใช้ใน Apps Script editor: สร้างไฟล์ชื่อ Code.gs, Core.gs, Migration.gs
 * แล้ววางเนื้อหาจากไฟล์ .js ที่ตรงกัน (ดูขั้นตอนใน DEPLOY.md)
 */

var TZ_ = 'Asia/Bangkok';
var READ_ACTIONS_ = { bootstrap: 1, memberStatus: 1, me: 1, adminOverview: 1, listRecords: 1, listMembers: 1, listSettings: 1, listDepartments: 1,
  listInitiatives: 1, listAdmins: 1, listAudit: 1, listInquiries: 1, listRequests: 1, requestStatus: 1, listSales: 1, listShare: 1, listBatches: 1, listGrid: 1, logout: 1 };

/* ------------------------------------------------------------------ */
/* Web App                                                              */
/* ------------------------------------------------------------------ */
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action && p.action !== 'bootstrap') return json_({ ok: false, error: 'ใช้ POST สำหรับคำสั่งนี้', code: 'method' });
  return json_(run_('bootstrap', {}, ''));
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'รูปแบบคำขอไม่ถูกต้อง', code: 'bad_request' }); }
  return json_(run_(String(req.action || ''), req.payload || {}, req.token || ''));
}

function run_(action, payload, token) {
  var write = !READ_ACTIONS_[action];
  var lock = null;
  if (write) { lock = LockService.getScriptLock(); try { lock.waitLock(25000); } catch (e) { return { ok: false, error: 'ระบบกำลังมีผู้ใช้งานจำนวนมาก กรุณาลองใหม่อีกครั้ง', code: 'busy' }; } }
  try { return Core.handle(action, payload, token, env_(), new SheetsDb_(getSpreadsheet_())); }
  finally { if (lock) lock.releaseLock(); }
}

function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }

/* ------------------------------------------------------------------ */
/* Environment (cache / session / rate-limit)                           */
/* ------------------------------------------------------------------ */
function env_() {
  var cache = CacheService.getScriptCache(), CH = 90000;
  return {
    now: function () { return new Date(); },
    uuid: function () { return Utilities.getUuid(); },
    log: function (e) { console.error(e && e.stack ? e.stack : e); },
    cacheGet: function (k) {
      var n = cache.get('c:' + k + ':n'); if (!n) return null;
      var s = ''; for (var i = 0; i < Number(n); i++) { var part = cache.get('c:' + k + ':' + i); if (part == null) return null; s += part; }
      try { return JSON.parse(s); } catch (e) { return null; }
    },
    cachePut: function (k, v, sec) {
      try {
        var s = JSON.stringify(v), n = Math.ceil(s.length / CH), o = {};
        if (n > 40) return;
        for (var i = 0; i < n; i++) o['c:' + k + ':' + i] = s.substr(i * CH, CH);
        o['c:' + k + ':n'] = String(n); cache.putAll(o, sec);
      } catch (e) { /* ไม่เป็นไร: แค่ไม่ใช้แคช */ }
    },
    cacheDel: function (k) {
      var n = Number(cache.get('c:' + k + ':n') || 0), keys = ['c:' + k + ':n'];
      for (var i = 0; i < n; i++) keys.push('c:' + k + ':' + i); cache.removeAll(keys);
    },
    sessionGet: function (t) { var v = cache.get('s:' + t); return v ? JSON.parse(v) : null; },
    sessionPut: function (t, v, sec) { cache.put('s:' + t, JSON.stringify(v), Math.min(sec, 21600)); },
    sessionDel: function (t) { cache.remove('s:' + t); },
    rate: function (key, max, sec) {
      var k = 'r:' + key, n = Number(cache.get(k) || 0);
      if (n >= max) return false; cache.put(k, String(n + 1), Math.min(sec, 21600)); return true;
    }
  };
}

/* ------------------------------------------------------------------ */
/* Google Sheets adapter                                                */
/* ------------------------------------------------------------------ */
function getSpreadsheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('ยังไม่ได้ตั้งค่า SPREADSHEET_ID — ให้รัน setupSystem() ก่อน');
  return ss;
}

function SheetsDb_(ss) { this.ss = ss; this.cache = {}; }

SheetsDb_.prototype.sheet = function (t) {
  var sh = this.ss.getSheetByName(t);
  if (!sh) sh = createSheet_(this.ss, t);
  return sh;
};

SheetsDb_.prototype.all = function (t) {
  if (this.cache[t]) return this.cache[t].slice();
  var def = Core.SCHEMA[t], sh = this.sheet(t), last = sh.getLastRow(), rows = [];
  if (last > 1) {
    var vals = sh.getRange(2, 1, last - 1, def.cols.length).getValues();
    for (var i = 0; i < vals.length; i++) {
      var o = {}, empty = true;
      for (var c = 0; c < def.cols.length; c++) { var v = vals[i][c]; if (v !== '' && v != null) empty = false; o[def.cols[c]] = cell_(def, def.cols[c], v); }
      if (!empty) rows.push(o);
    }
  }
  this.cache[t] = rows; return rows.slice();
};

/** ตั้งรูปแบบ "ข้อความ" ให้คอลัมน์ที่ไม่ใช่ตัวเลข ในแถวที่กำลังจะเขียน (กันชีตแปลง 0123 → 123 หรือแปลงวันที่เอง เมื่อแถวเกินจำนวนที่จัดรูปแบบไว้ตอนสร้างชีต) */
function textFormat_(sh, def, t, startRow, count) {
  var c = 0, n = def.cols.length;
  while (c < n) {
    var isText = !isNum_(def, def.cols[c]) && !(t === 'Settings' && def.cols[c] === 'Value');
    if (!isText) { c++; continue; }
    var e = c; while (e + 1 < n && !isNum_(def, def.cols[e + 1]) && !(t === 'Settings' && def.cols[e + 1] === 'Value')) e++;
    sh.getRange(startRow, c + 1, count, e - c + 1).setNumberFormat('@'); c = e + 1;
  }
}

SheetsDb_.prototype.append = function (t, obj) {
  var def = Core.SCHEMA[t], sh = this.sheet(t);
  textFormat_(sh, def, t, sh.getLastRow() + 1, 1);
  sh.appendRow(def.cols.map(function (c) { return out_(def, c, obj[c]); }));
  if (this.cache[t]) this.cache[t].push(normalize_(def, obj));
};

SheetsDb_.prototype.appendMany = function (t, list) {
  if (!list.length) return;
  var def = Core.SCHEMA[t], sh = this.sheet(t), start = sh.getLastRow() + 1;
  var rows = list.map(function (o) { return def.cols.map(function (c) { return out_(def, c, o[c]); }); });
  textFormat_(sh, def, t, start, rows.length);
  sh.getRange(start, 1, rows.length, def.cols.length).setValues(rows);
  if (this.cache[t]) { var self = this; list.forEach(function (o) { self.cache[t].push(normalize_(def, o)); }); }
};

SheetsDb_.prototype.update = function (t, keyCol, keyVal, patch) {
  var def = Core.SCHEMA[t], sh = this.sheet(t), last = sh.getLastRow(); if (last < 2) return false;
  var kc = def.cols.indexOf(keyCol) + 1;
  var keys = sh.getRange(2, kc, last - 1, 1).getValues(), row = -1;
  for (var i = 0; i < keys.length; i++) if (String(keys[i][0]) === String(keyVal)) { row = i + 2; break; }
  if (row < 0) return false;
  var cur = sh.getRange(row, 1, 1, def.cols.length).getValues()[0];
  def.cols.forEach(function (c, j) { if (Object.prototype.hasOwnProperty.call(patch, c)) cur[j] = out_(def, c, patch[c]); });
  sh.getRange(row, 1, 1, def.cols.length).setValues([cur]);
  if (this.cache[t]) this.cache[t].forEach(function (o) { if (String(o[keyCol]) === String(keyVal)) Object.keys(patch).forEach(function (k) { o[k] = patch[k]; }); });
  return true;
};

/** อัปเดตหลายแถวพร้อมกัน: อ่านตารางครั้งเดียว แก้ในหน่วยความจำ เขียนกลับครั้งเดียว (patches = { รหัสแถว: {คอลัมน์: ค่า} }) */
SheetsDb_.prototype.updateMany = function (t, keyCol, patches) {
  var def = Core.SCHEMA[t], sh = this.sheet(t), last = sh.getLastRow(); if (last < 2) return 0;
  var rng = sh.getRange(2, 1, last - 1, def.cols.length), vals = rng.getValues(), kc = def.cols.indexOf(keyCol), n = 0;
  for (var i = 0; i < vals.length; i++) {
    var p = patches[String(vals[i][kc])]; if (!p) continue;
    for (var j = 0; j < def.cols.length; j++) if (Object.prototype.hasOwnProperty.call(p, def.cols[j])) vals[i][j] = out_(def, def.cols[j], p[def.cols[j]]);
    n++;
  }
  if (n) rng.setValues(vals);
  if (this.cache[t]) this.cache[t].forEach(function (o) { var p = patches[String(o[keyCol])]; if (p) Object.keys(p).forEach(function (k) { o[k] = p[k]; }); });
  return n;
};
SheetsDb_.prototype.remove = function (t, keyCol, keyVal) {
  var def = Core.SCHEMA[t], sh = this.sheet(t), last = sh.getLastRow(); if (last < 2) return false;
  var kc = def.cols.indexOf(keyCol) + 1, keys = sh.getRange(2, kc, last - 1, 1).getValues();
  for (var i = 0; i < keys.length; i++) if (String(keys[i][0]) === String(keyVal)) {
    sh.deleteRow(i + 2); if (this.cache[t]) this.cache[t] = this.cache[t].filter(function (o) { return String(o[keyCol]) !== String(keyVal); }); return true;
  }
  return false;
};

SheetsDb_.prototype.replace = function (t, rows) {
  var def = Core.SCHEMA[t], sh = this.sheet(t), last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, def.cols.length).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, def.cols.length).setValues(rows.map(function (o) { return def.cols.map(function (c) { return out_(def, c, o[c]); }); }));
  this.cache[t] = rows.map(function (o) { return normalize_(def, o); });
};

function isNum_(def, c) { return def.num.indexOf(c) >= 0; }
function cell_(def, c, v) {
  if (t_(def) === 'Settings' && c === 'Value') return v instanceof Date ? Utilities.formatDate(v, TZ_, 'yyyy-MM-dd') : v;
  if (isNum_(def, c)) return v === '' || v == null ? 0 : Number(v) || 0;
  if (v instanceof Date) return Utilities.formatDate(v, TZ_, (v.getHours() + v.getMinutes() + v.getSeconds()) ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd');
  return v == null ? '' : String(v);
}
function t_(def) { return def.key === 'Key' ? 'Settings' : ''; }
function out_(def, c, v) {
  if (isNum_(def, c)) return v === '' || v == null ? 0 : Number(v) || 0;
  if (t_(def) === 'Settings' && c === 'Value') return v == null ? '' : v;
  return v == null ? '' : v;
}
function normalize_(def, o) { var r = {}; def.cols.forEach(function (c) { r[c] = cell_(def, c, o[c]); }); return r; }

function createSheet_(ss, t) {
  var def = Core.SCHEMA[t], sh = ss.getSheetByName(t) || ss.insertSheet(t);
  sh.getRange(1, 1, 1, def.cols.length).setValues([def.cols]).setFontWeight('bold').setBackground('#0f766e').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  def.cols.forEach(function (c, i) {
    if (isNum_(def, c) || (t === 'Settings' && c === 'Value')) return;
    sh.getRange(1, i + 1, sh.getMaxRows(), 1).setNumberFormat('@');   // เก็บเป็นข้อความ กันชีตแปลงวันที่/เบอร์โทร
  });
  return sh;
}

/* ------------------------------------------------------------------ */
/* ติดตั้งระบบครั้งแรก — รันฟังก์ชัน setupSystem() จาก editor 1 ครั้ง            */
/* ------------------------------------------------------------------ */
function setupSystem() {
  var props = PropertiesService.getScriptProperties();
  var ss;
  var id = props.getProperty('SPREADSHEET_ID');
  if (id) ss = SpreadsheetApp.openById(id);
  else {
    ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) ss = SpreadsheetApp.create('ฐานข้อมูล ระบบติดตามโครงการสิ่งแวดล้อม');
    props.setProperty('SPREADSHEET_ID', ss.getId());
  }
  Object.keys(Core.SCHEMA).forEach(function (t) { if (!ss.getSheetByName(t)) createSheet_(ss, t); });
  var def = ss.getSheetByName('Sheet1') || ss.getSheetByName('ชีต1'); if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);

  var db = new SheetsDb_(ss), env = env_(), now = Core.stamp(env);
  if (!db.all('Projects').length) db.appendMany('Projects', Core.DEFAULT_PROJECTS.map(function (p, i) {
    var o = {}; Object.keys(p).forEach(function (k) { o[k] = p[k]; }); o.SortOrder = i + 1; o.UpdatedAt = now; o.UpdatedBy = 'setup'; o.AutoApprove = ''; o.Co2PerUnit = 0; o.Categories = o.Categories || ''; return o;
  }));
  var have = {}; db.all('Settings').forEach(function (s) { have[s.Key] = 1; });
  db.appendMany('Settings', Core.DEFAULT_SETTINGS.filter(function (d) { return !have[d.Key]; }).map(function (d) { return { Key: d.Key, Value: d.Value, Label: d.Label, Unit: d.Unit || '', Group: d.Group, Note: d.Note || '' }; }));

  var msg;
  if (!db.all('Admins').length) {
    var pw = props.getProperty('INITIAL_ADMIN_PASSWORD'), generated = false;
    if (!pw) { pw = 'Env' + Utilities.getUuid().replace(/-/g, '').slice(0, 8) + '7'; generated = true; }
    Core.checkPassword(pw);
    var salt = Utilities.getUuid();
    db.append('Admins', { Username: 'admin', DisplayName: 'ผู้ดูแลระบบ', PwHash: Core.hashSecret(pw, salt), Salt: salt, Role: 'owner', IsActive: 1, CreatedAt: now, LastLoginAt: '' });
    props.deleteProperty('INITIAL_ADMIN_PASSWORD');
    msg = 'สร้างบัญชีผู้ดูแลแล้ว  ชื่อผู้ใช้: admin' + (generated ? '  รหัสผ่านชั่วคราว: ' + pw + '  (กรุณาเปลี่ยนทันทีหลังเข้าสู่ระบบ)' : '  (ใช้รหัสผ่านจาก Script Property INITIAL_ADMIN_PASSWORD)');
  } else msg = 'มีบัญชีผู้ดูแลอยู่แล้ว — ไม่สร้างใหม่';
  console.log('ตั้งค่าเสร็จ: ' + ss.getUrl());
  console.log(msg);
  return ss.getUrl();
}

/**
 * อัปเกรดฐานข้อมูลที่ติดตั้งไว้แล้วให้เข้ากับโค้ดเวอร์ชันใหม่ — รันหลังวางโค้ดใหม่ (ปลอดภัย รันซ้ำได้ ไม่แตะข้อมูลเดิม)
 *  • สร้างชีตใหม่ที่ยังไม่มี  • เพิ่มคอลัมน์ใหม่ต่อท้ายชีตเดิม  • เติมค่าตั้งต้นใหม่ใน Settings
 *  • เปิด "ขอรับผลิตภัณฑ์" ให้ em / compost / share ถ้ายังไม่เคยตั้งค่า
 */
function upgradeSystem() {
  var ss = getSpreadsheet_(), added = [], projectCols = false;
  Object.keys(Core.SCHEMA).forEach(function (t) {
    var def = Core.SCHEMA[t], sh = ss.getSheetByName(t);
    if (!sh) { createSheet_(ss, t); added.push('ชีตใหม่ ' + t); return; }
    var head = sh.getLastColumn() > 0 ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String) : [];
    def.cols.forEach(function (c, i) {
      if (head.indexOf(c) >= 0) return;
      if (i !== head.length) throw new Error('ชีต ' + t + ' มีลำดับคอลัมน์ไม่ตรงกับโครงสร้าง (คอลัมน์ ' + c + ') — ไม่สามารถอัปเกรดอัตโนมัติได้');
      var col = head.length + 1; if (col > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), col - sh.getMaxColumns());
      sh.getRange(1, col).setValue(c).setFontWeight('bold').setBackground('#0f766e').setFontColor('#ffffff');
      if (!isNum_(def, c)) sh.getRange(1, col, sh.getMaxRows(), 1).setNumberFormat('@');
      head.push(c); added.push(t + '.' + c); if (t === 'Projects' && c === 'Requestable') projectCols = true;
    });
  });
  var db = new SheetsDb_(ss), have = {};
  db.all('Settings').forEach(function (s) { have[s.Key] = 1; });
  var newSettings = Core.DEFAULT_SETTINGS.filter(function (d) { return !have[d.Key]; });
  db.appendMany('Settings', newSettings.map(function (d) { return { Key: d.Key, Value: d.Value, Label: d.Label, Unit: d.Unit || '', Group: d.Group, Note: d.Note || '' }; }));
  if (projectCols) {
    var def = { em: ['ลิตร'], compost: ['กก.,ถุง'], share: [''] };
    db.all('Projects').forEach(function (p) { if (def[p.ProjectKey]) db.update('Projects', 'ProjectKey', p.ProjectKey, { Requestable: 1, RequestUnits: def[p.ProjectKey][0] }); });
  }
  CacheService.getScriptCache().remove('c:boot:n');
  console.log('อัปเกรดเสร็จ — เพิ่ม: ' + (added.join(', ') || 'ไม่มี') + ' · ค่าตั้งต้นใหม่ ' + newSettings.length + ' รายการ');
  return { added: added, settings: newSettings.length };
}

/**
 * กู้รหัสผ่านผู้ดูแล (ลืมรหัส) — ทำได้เฉพาะเจ้าของสคริปต์ที่เข้า Apps Script editor ได้
 *  1) Project Settings → Script Properties → เพิ่ม  NEW_ADMIN_PASSWORD = รหัสใหม่ (≥ 8 ตัว มีตัวอักษร+ตัวเลข)
 *     (ถ้าจะกู้บัญชีอื่น เพิ่ม ADMIN_USERNAME = ชื่อผู้ใช้ ไม่ใส่ = admin)
 *  2) เลือกฟังก์ชัน resetAdminPassword → Run
 *  ระบบจะตั้งรหัสใหม่ เปิดใช้บัญชี คืนสิทธิ์เจ้าของระบบ ล้าง session เก่า และลบ Property นั้นทิ้งให้อัตโนมัติ
 */
function resetAdminPassword() {
  var props = PropertiesService.getScriptProperties();
  var pw = props.getProperty('NEW_ADMIN_PASSWORD');
  if (!pw) throw new Error('ยังไม่ได้ตั้ง Script Property: NEW_ADMIN_PASSWORD');
  Core.checkPassword(pw);
  var user = (props.getProperty('ADMIN_USERNAME') || 'admin').toLowerCase();
  var db = new SheetsDb_(getSpreadsheet_()), salt = Utilities.getUuid(), now = Core.stamp(env_());
  var exists = db.all('Admins').filter(function (a) { return String(a.Username).toLowerCase() === user; })[0];
  if (exists) db.update('Admins', 'Username', exists.Username, { PwHash: Core.hashSecret(pw, salt), Salt: salt, IsActive: 1, Role: 'owner' });
  else db.append('Admins', { Username: user, DisplayName: 'ผู้ดูแลระบบ', PwHash: Core.hashSecret(pw, salt), Salt: salt, Role: 'owner', IsActive: 1, CreatedAt: now, LastLoginAt: '' });
  db.append('Audit', { Time: now, Actor: 'เจ้าของสคริปต์', Action: 'reset-admin-password', Target: user, Detail: 'รีเซ็ตผ่าน Apps Script editor' });
  props.deleteProperty('NEW_ADMIN_PASSWORD'); props.deleteProperty('ADMIN_USERNAME');
  CacheService.getScriptCache().remove('login-lock');
  console.log('ตั้งรหัสผ่านใหม่ให้ผู้ใช้ "' + user + '" เรียบร้อย — เข้าสู่ระบบได้ทันที (ถ้าติดล็อกจากใส่ผิดหลายครั้ง รอ 10 นาที)');
}

/** ตรวจว่าอัลกอริทึม hash ตรงกับค่ามาตรฐาน (รันเพื่อทดสอบ) */
function selfTest() {
  var ok = Core.sha256('123456') === '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92';
  console.log('sha256 ' + (ok ? 'OK' : 'ผิดพลาด'));
  var r = Core.handle('bootstrap', {}, '', env_(), new SheetsDb_(getSpreadsheet_()));
  console.log('bootstrap ' + (r.ok ? 'OK (' + r.data.projects.length + ' โครงการ)' : 'ผิดพลาด: ' + r.error));
}

/** (ทางเลือก) สำรองฐานข้อมูลทุกวันไปยังโฟลเดอร์ "Backup-EnvProjects" ใน Google Drive */
function installDailyBackup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'backupDaily') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('backupDaily').timeBased().everyDays(1).atHour(2).create();
}
function backupDaily() {
  var ss = getSpreadsheet_(), it = DriveApp.getFoldersByName('Backup-EnvProjects'), f = it.hasNext() ? it.next() : DriveApp.createFolder('Backup-EnvProjects');
  DriveApp.getFileById(ss.getId()).makeCopy('backup-' + Utilities.formatDate(new Date(), TZ_, 'yyyyMMdd'), f);
  var files = f.getFiles(), list = []; while (files.hasNext()) list.push(files.next());
  list.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); }); list.slice(30).forEach(function (x) { x.setTrashed(true); });
}
