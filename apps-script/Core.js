/**
 * Core.js — ตรรกะหลักของ "ระบบติดตามโครงการสิ่งแวดล้อม"
 * โรงพยาบาลสมเด็จพระบรมราชเทวี ณ ศรีราชา
 *
 * ไฟล์นี้ไม่พึ่งพา API ของ Google โดยตรง จึงใช้ร่วมกันได้ทั้ง
 *   1) Google Apps Script (ฝั่งเซิร์ฟเวอร์ — วางเป็นไฟล์ Core.gs)
 *   2) เบราว์เซอร์ (ใช้คำนวณ GHG ในหน้ารายงาน และรันโหมดสาธิต)
 *
 * Adapter ที่ต้องส่งเข้ามา
 *   db  : { all(table), append(table,obj), update(table,keyCol,keyVal,patch),
 *           remove(table,keyCol,keyVal), replace(table,rows) }
 *   env : { now(), uuid(), cacheGet(k), cachePut(k,v,sec), cacheDel(k),
 *           sessionGet(t), sessionPut(t,v,sec), sessionDel(t), rate(key,max,sec), log(e) }
 */
var Core = (function () {
  'use strict';

  var VERSION = '1.0.0';
  var NOTICE_VERSION = '2026-12-v1';
  var GROUPS = ['staff', 'dept', 'public', 'company'];
  var GROUP_LABEL = { staff: 'เจ้าหน้าที่', dept: 'หน่วยงาน', 'public': 'ประชาชน', company: 'บริษัท/องค์กรภายนอก' };
  var GROUP_FLAG = { staff: 'ForStaff', dept: 'ForDept', 'public': 'ForPublic', company: 'ForCompany' };
  var ROLE_RANK = { viewer: 1, editor: 2, owner: 3 };

  /* ------------------------------------------------------------------ */
  /* โครงสร้างตาราง (ชีต)                                                 */
  /* ------------------------------------------------------------------ */
  var SCHEMA = {
    Projects: { key: 'ProjectKey',
      cols: ['ProjectKey', 'Label', 'Emoji', 'Color', 'Tagline', 'HowTo', 'Metric', 'Unit', 'Units', 'Categories', 'Mode', 'Co2PerUnit',
        'ForStaff', 'ForDept', 'ForPublic', 'ForCompany', 'IsOpen', 'Visible', 'AutoApprove', 'SortOrder', 'UpdatedAt', 'UpdatedBy', 'Requestable', 'RequestUnits'],
      num: ['Co2PerUnit', 'ForStaff', 'ForDept', 'ForPublic', 'ForCompany', 'IsOpen', 'Visible', 'SortOrder', 'Requestable'] },
    Requests: { key: 'RequestID',
      cols: ['RequestID', 'ProjectKey', 'Group', 'RequesterRef', 'Name', 'Org', 'Phone', 'Email', 'Qty', 'Unit', 'Purpose', 'Place', 'WantedDate', 'Note',
        'Status', 'ConfirmedQty', 'AdminNote', 'AdminBy', 'AdminAt', 'CreatedAt'],
      num: ['Qty', 'ConfirmedQty'] },
    Records: { key: 'RecordID',
      cols: ['RecordID', 'ProjectKey', 'Kind', 'Date', 'Year', 'Month', 'SubmitterType', 'SubmitterRef', 'SubmitterName', 'DeptName',
        'Item', 'Category', 'Qty', 'Unit', 'Qty2', 'Amount', 'Note', 'Status', 'Source', 'ReviewedBy', 'ReviewedAt', 'CreatedAt', 'UpdatedAt'],
      num: ['Year', 'Month', 'Qty', 'Qty2', 'Amount'] },
    Targets: { key: 'TargetKey', cols: ['TargetKey', 'ProjectKey', 'Year', 'Month', 'Value', 'UpdatedBy', 'UpdatedAt'], num: ['Year', 'Month', 'Value'] },
    Settings: { key: 'Key', cols: ['Key', 'Value', 'Label', 'Unit', 'Group', 'Note'], num: [] },
    Members: { key: 'MemberID',
      cols: ['MemberID', 'Type', 'Name', 'Org', 'Phone', 'Email', 'Projects', 'Status', 'MemberCode', 'ConsentAt', 'NoticeVersion', 'CreatedAt', 'ReviewedBy', 'ReviewedAt', 'Note'], num: [] },
    Departments: { key: 'DepartmentID',
      cols: ['DepartmentID', 'DepartmentName', 'PinHash', 'PinSalt', 'IsActive', 'SortOrder', 'Email', 'UpdatedAt'], num: ['IsActive', 'SortOrder'] },
    Admins: { key: 'Username',
      cols: ['Username', 'DisplayName', 'PwHash', 'Salt', 'Role', 'IsActive', 'CreatedAt', 'LastLoginAt'], num: ['IsActive'] },
    Initiatives: { key: 'InitiativeID',
      cols: ['InitiativeID', 'Name', 'Category', 'Department', 'Owner', 'StartDate', 'TargetDate', 'Status', 'Progress', 'Description', 'Stage',
        'LinkedKey', 'IsArchived', 'SortOrder', 'CreatedAt', 'UpdatedAt'], num: ['Progress', 'IsArchived', 'SortOrder'] },
    InitiativeLogs: { key: 'LogID',
      cols: ['LogID', 'InitiativeID', 'LogDate', 'StatusText', 'Status', 'Progress', 'RecordedBy', 'CreatedAt', 'IsDeleted'], num: ['Progress', 'IsDeleted'] },
    Inquiries: { key: 'InquiryID',
      cols: ['InquiryID', 'CreatedAt', 'Name', 'Contact', 'Topic', 'Question', 'Status', 'Reply', 'RepliedBy', 'RepliedAt'], num: [] },
    Audit: { key: null, cols: ['Time', 'Actor', 'Action', 'Target', 'Detail'], num: [] }
  };

  /* ------------------------------------------------------------------ */
  /* ค่าตั้งต้น                                                           */
  /* ------------------------------------------------------------------ */
  var SRC = 'ค่าตั้งต้นจากระบบเดิม — ผู้ดูแลควรตรวจสอบกับแหล่งอ้างอิง (เช่น อบก./TGO) ก่อนใช้รายงานทางการ';
  var DEFAULT_SETTINGS = [
    { Key: 'SiteName', Value: 'ระบบติดตามโครงการสิ่งแวดล้อม', Label: 'ชื่อระบบ', Group: 'ทั่วไป', t: 's' },
    { Key: 'HospitalName', Value: 'โรงพยาบาลสมเด็จพระบรมราชเทวี ณ ศรีราชา', Label: 'ชื่อหน่วยงาน', Group: 'ทั่วไป', t: 's' },
    { Key: 'OwnerUnit', Value: 'งานสิ่งแวดล้อม ฝ่ายบริหารอาคารสถานที่และสิ่งแวดล้อม', Label: 'หน่วยงานผู้ดูแลระบบ', Group: 'ทั่วไป', t: 's' },
    { Key: 'ContactEmail', Value: '', Label: 'อีเมลติดต่อ', Group: 'ทั่วไป', t: 's' },
    { Key: 'ContactPhone', Value: '', Label: 'โทรศัพท์ติดต่อ', Group: 'ทั่วไป', t: 's' },
    { Key: 'FiscalStartMonth', Value: 10, Label: 'เดือนเริ่มปีงบประมาณ', Unit: 'เดือน (1-12)', Group: 'ทั่วไป', t: 'n', Note: 'ปีงบประมาณไทยเริ่ม ต.ค. = 10' },
    { Key: 'PaperCo2PerSheetKg', Value: 0.0046, Label: 'กระดาษ A4 1 แผ่น', Unit: 'kgCO₂e/แผ่น', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: SRC },
    { Key: 'PaperSheetsPerTree', Value: 8333, Label: 'กระดาษที่ผลิตจากไม้ 1 ต้น', Unit: 'แผ่น/ต้น', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: SRC },
    { Key: 'SharePaperSheetsPerReam', Value: 500, Label: 'กระดาษ 1 รีม', Unit: 'แผ่น/รีม', Group: 'ค่าก๊าซเรือนกระจก', t: 'n' },
    { Key: 'FtfLitersPerGallon', Value: 4, Label: 'แกลลอนทอดไม่ทิ้ง 1 ใบ', Unit: 'ลิตร/แกลลอน', Group: 'ค่าก๊าซเรือนกระจก', t: 'n' },
    { Key: 'FtfCo2PerLiterKg', Value: 2.5, Label: 'น้ำมันพืชใช้แล้ว → เชื้อเพลิงอากาศยานยั่งยืน (SAF)', Unit: 'kgCO₂e/ลิตร', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: SRC },
    { Key: 'KitchenLitersPerCan', Value: 18, Label: 'น้ำมันทอด 1 ปี๊บ', Unit: 'ลิตร/ปี๊บ', Group: 'ค่าก๊าซเรือนกระจก', t: 'n' },
    { Key: 'KitchenCo2PerLiterKg', Value: 2.5, Label: 'น้ำมันทอดจากครัว → SAF', Unit: 'kgCO₂e/ลิตร', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: SRC },
    { Key: 'CartridgeWeightPerUnitKg', Value: 0.936, Label: 'น้ำหนักตลับหมึกเฉลี่ย', Unit: 'กก./ตลับ', Group: 'ค่าก๊าซเรือนกระจก', t: 'n' },
    { Key: 'CartridgeCo2PerKg', Value: 2.0, Label: 'ตลับหมึกที่นำกลับไปใช้ซ้ำ/รีไซเคิล', Unit: 'kgCO₂e/กก.', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: SRC },
    { Key: 'CartridgeDisposalCostPerKg', Value: 55, Label: 'ค่ากำจัดขยะอันตรายที่ประหยัดได้', Unit: 'บาท/กก.', Group: 'ค่าก๊าซเรือนกระจก', t: 'n' },
    { Key: 'CalendarCo2PerKg', Value: 0.9, Label: 'ปฏิทิน/กระดาษที่นำกลับมาใช้', Unit: 'kgCO₂e/กก.', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: SRC },
    { Key: 'CalendarTreesPerTon', Value: 17, Label: 'ไม้ที่รักษาได้จากกระดาษ 1 ตัน', Unit: 'ต้น/ตัน', Group: 'ค่าก๊าซเรือนกระจก', t: 'n' },
    { Key: 'EmCo2PerKgFood', Value: 0, Label: 'เศษอาหารที่หมักเป็นน้ำยา EM', Unit: 'kgCO₂e/กก.', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: 'ยังไม่ได้ตั้งค่า (0) — ระบบเดิมไม่มีค่านี้ ใส่เมื่อมีแหล่งอ้างอิง' },
    { Key: 'CompostCo2PerKg', Value: 0, Label: 'ขยะใบไม้ที่หมักเป็นปุ๋ย', Unit: 'kgCO₂e/กก.', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: 'ยังไม่ได้ตั้งค่า (0) — ระบบเดิมไม่มีค่านี้ ใส่เมื่อมีแหล่งอ้างอิง' },
    { Key: 'Co2AbsorbedPerTreeKgYear', Value: 20, Label: 'ต้นไม้ 1 ต้นดูดซับ CO₂', Unit: 'kgCO₂/ต้น/ปี', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: SRC }
  ];

  var DEFAULT_PROJECTS = [
    { ProjectKey: 'frytofly', Label: 'ทอดไม่ทิ้ง', Emoji: '🛢️', Color: '#d97706', Metric: 'oil', Unit: 'แกลลอน', Units: 'แกลลอน', Mode: 'event',
      Tagline: 'นำน้ำมันพืชใช้แล้วจากบ้านมาบริจาค สะสมแต้ม ลุ้นระดับสมาชิก',
      HowTo: 'เทน้ำมันใช้แล้วใส่แกลลอน นำมาส่งจุดรับ แล้วบันทึกจำนวนแกลลอนที่บริจาค', ForStaff: 1, ForDept: 1, ForPublic: 1, ForCompany: 1, IsOpen: 1, Visible: 1 },
    { ProjectKey: 'kitchen', Label: 'จากครัวสู่ท้องฟ้า', Emoji: '🍳', Color: '#ea580c', Metric: 'kitchen', Unit: 'ลิตร', Units: 'ลิตร,ปี๊บ', Mode: 'event',
      Tagline: 'น้ำมันทอดจากครัวโรงพยาบาล ส่งต่อเป็นเชื้อเพลิงอากาศยานยั่งยืน',
      HowTo: 'ดำเนินการโดยฝ่ายโภชนาการ — บันทึกปริมาณน้ำมันทอดที่ส่งต่อในแต่ละรอบ', ForStaff: 0, ForDept: 1, ForPublic: 0, ForCompany: 0, IsOpen: 1, Visible: 1 },
    { ProjectKey: 'paperless', Label: 'Paperless', Emoji: '📄', Color: '#2563eb', Metric: 'paper', Unit: 'แผ่น', Units: 'แผ่น', Mode: 'monthly',
      Tagline: 'เปลี่ยนงานเอกสารของหน่วยงานเป็นอิเล็กทรอนิกส์ ลดการพิมพ์กระดาษ',
      HowTo: 'หน่วยงานรายงานจำนวนเรื่องและจำนวนแผ่นที่ลดได้ ทุกเดือน', ForStaff: 0, ForDept: 1, ForPublic: 0, ForCompany: 0, IsOpen: 1, Visible: 1 },
    { ProjectKey: 'nextgen', Label: 'NextGen Office', Emoji: '💻', Color: '#0284c7', Metric: 'paper', Unit: 'แผ่น', Units: 'แผ่น', Mode: 'event',
      Categories: 'ส่งงาน/เอกสารออนไลน์|ประชุมไร้กระดาษ (e-Meeting)|ใบลา/ใบขออนุมัติออนไลน์|แบบฟอร์ม/แบบสอบถามออนไลน์|รายงาน/สรุปผลแบบดิจิทัล|กิจกรรมอื่นๆ ที่ลดกระดาษ',
      Tagline: 'หน่วยงานทำงานผ่านระบบออนไลน์แทนกระดาษ บันทึกได้ทุกวัน ทุกเดือน',
      HowTo: 'บันทึกกิจกรรม เช่น ส่งงานออนไลน์ ประชุมไร้กระดาษ พร้อมจำนวนแผ่นที่ไม่ต้องพิมพ์', ForStaff: 1, ForDept: 1, ForPublic: 0, ForCompany: 0, IsOpen: 1, Visible: 1 },
    { ProjectKey: 'cartridge', Label: 'ตลับหมึกเก่าเราขอ', Emoji: '🖨️', Color: '#7c3aed', Metric: 'cartridge', Unit: 'ตลับ', Units: 'ตลับ', Mode: 'event',
      Tagline: 'รวบรวมตลับหมึกใช้แล้วของหน่วยงาน ส่งจำหน่าย ลดขยะอันตราย',
      HowTo: 'หน่วยงานรวบรวมตลับหมึก แล้วบันทึกจำนวนส่งเข้าโครงการ', ForStaff: 0, ForDept: 1, ForPublic: 1, ForCompany: 1, IsOpen: 1, Visible: 1 },
    { ProjectKey: 'calendar', Label: 'ปฏิทินเก่าเราขอ', Emoji: '📅', Color: '#0891b2', Metric: 'calendar', Unit: 'กก.', Units: 'กก.', Mode: 'event',
      Tagline: 'บริจาคปฏิทินตั้งโต๊ะเก่า เพื่อทำสื่ออักษรเบรลล์ให้ผู้พิการทางสายตา',
      HowTo: 'นำปฏิทินเก่ามาส่งที่จุดรับ แล้วบันทึกน้ำหนักที่บริจาค', ForStaff: 1, ForDept: 1, ForPublic: 1, ForCompany: 1, IsOpen: 1, Visible: 1 },
    { ProjectKey: 'share', Label: 'คัดแยก แบ่งปัน', Emoji: '♻️', Color: '#059669', Metric: 'share', Unit: 'รายการ', Units: 'รายการ,รีม,กล่อง,ชิ้น,ตลับ', Mode: 'event',
      Categories: 'กระดาษ/แบบฟอร์ม|เครื่องเขียน|หมึกพิมพ์/ตลับหมึก|ลวดเย็บ/เสียบกระดาษ|อื่นๆ',
      Tagline: 'แบ่งปันวัสดุสำนักงานที่เกินจำเป็น ให้หน่วยงานอื่นเบิกใช้แทนการซื้อใหม่',
      HowTo: 'แจ้งของที่จะแบ่งปัน พร้อมจำนวนและมูลค่า แล้วนำมาส่งคลังแบ่งปัน', ForStaff: 1, ForDept: 1, ForPublic: 0, ForCompany: 0, IsOpen: 1, Visible: 1 },
    { ProjectKey: 'em', Label: 'น้ำยา EM', Emoji: '🧪', Color: '#0d9488', Metric: 'food', Unit: 'กก.', Units: 'กก.', Mode: 'event',
      Requestable: 1, RequestUnits: 'ลิตร',
      Tagline: 'เศษอาหารกลายเป็นน้ำยา EM ใช้ดับกลิ่น รดต้นไม้',
      HowTo: 'บันทึกน้ำหนักเศษอาหาร ผักผลไม้ และเนื้อสัตว์ที่นำมาหมักในแต่ละรอบ', ForStaff: 1, ForDept: 1, ForPublic: 0, ForCompany: 0, IsOpen: 1, Visible: 1 },
    { ProjectKey: 'compost', Label: 'ปุ๋ยหมักใบไม้', Emoji: '🪴', Color: '#65a30d', Metric: 'leaf', Unit: 'กก.', Units: 'กก.', Mode: 'event',
      Requestable: 1, RequestUnits: 'กก.,ถุง',
      Tagline: 'ใบไม้และเศษหญ้าในโรงพยาบาลกลายเป็นปุ๋ยหมัก',
      HowTo: 'บันทึกน้ำหนักใบไม้ เศษหญ้า และกิ่งไม้ที่นำมาหมักในแต่ละรอบ', ForStaff: 1, ForDept: 1, ForPublic: 0, ForCompany: 0, IsOpen: 1, Visible: 1 }
  ];

  var METRIC_INFO = {
    oil: { label: 'น้ำมันพืชใช้แล้ว (แกลลอน → ลิตร)', unit: 'แกลลอน' },
    kitchen: { label: 'น้ำมันทอดจากครัว (ลิตร/ปี๊บ)', unit: 'ลิตร' },
    cartridge: { label: 'ตลับหมึก (ตลับ → กก.)', unit: 'ตลับ' },
    paper: { label: 'กระดาษที่ลดได้ (แผ่น/รีม)', unit: 'แผ่น' },
    calendar: { label: 'ปฏิทิน/กระดาษรีไซเคิล (กก.)', unit: 'กก.' },
    share: { label: 'การแบ่งปันวัสดุ (รายการ + มูลค่า)', unit: 'รายการ' },
    food: { label: 'เศษอาหาร (กก.)', unit: 'กก.' },
    leaf: { label: 'ใบไม้/เศษหญ้า (กก.)', unit: 'กก.' },
    generic: { label: 'ทั่วไป (กำหนดค่า kgCO₂e ต่อหน่วยเอง)', unit: 'หน่วย' }
  };

  /* ------------------------------------------------------------------ */
  /* ยูทิลิตี้                                                            */
  /* ------------------------------------------------------------------ */
  function AppError(msg, code) { this.message = msg; this.code = code || 'bad_request'; }
  function bad(msg, code) { throw new AppError(msg, code); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function truthy(v) { return v === 1 || v === '1' || v === true || v === 'true' || v === 'TRUE'; }
  function str(v, max) { v = (v == null ? '' : String(v)).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim(); return max ? v.slice(0, max) : v; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function bkk(d) { return new Date((d || new Date()).getTime() + 7 * 3600 * 1000); }
  function stamp(env) { return bkk(env.now()).toISOString().slice(0, 19).replace('T', ' '); }
  function today(env) { return bkk(env.now()).toISOString().slice(0, 10); }
  function isoDate(y, m, d) { return y + '-' + pad(m) + '-' + pad(d || 1); }
  function newId(env, prefix) { return prefix + '-' + String(env.uuid()).replace(/-/g, '').slice(0, 8).toUpperCase(); }
  function code6(env) {
    var abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', u = String(env.uuid()).replace(/-/g, ''), s = '';
    for (var i = 0; i < 6; i++) s += abc[parseInt(u.substr(i * 2, 2), 16) % abc.length];
    return s;
  }
  function pick(o, keys) { var r = {}; keys.forEach(function (k) { r[k] = o[k]; }); return r; }
  function omit(o, keys) { var r = {}; Object.keys(o).forEach(function (k) { if (keys.indexOf(k) < 0) r[k] = o[k]; }); return r; }
  function idx(rows, key) { var m = {}; rows.forEach(function (r) { m[r[key]] = r; }); return m; }
  function splitList(s) { return String(s || '').split(/[,|]/).map(function (x) { return x.trim(); }).filter(Boolean); }

  /* SHA-256 (ภาษา JS ล้วน เพื่อให้ได้ผลเหมือนกันทั้งเซิร์ฟเวอร์และเบราว์เซอร์) */
  var sha256 = (function () {
    var K = [], H0 = [];
    (function () {
      var isP = function (n) { for (var i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
      var fr = function (x) { return ((x - Math.floor(x)) * 4294967296) | 0; };
      var n = 2, c = 0;
      while (c < 64) { if (isP(n)) { if (c < 8) H0[c] = fr(Math.pow(n, 1 / 2)); K[c] = fr(Math.pow(n, 1 / 3)); c++; } n++; }
    })();
    function rr(n, x) { return (x >>> n) | (x << (32 - n)); }
    return function (str) {
      var s = unescape(encodeURIComponent(str)), l = s.length, i, j, w = [];
      var len = (((l + 8) >> 6) + 1) * 16;
      for (i = 0; i < len; i++) w[i] = 0;
      for (i = 0; i < l; i++) w[i >> 2] |= s.charCodeAt(i) << (24 - (i % 4) * 8);
      w[l >> 2] |= 0x80 << (24 - (l % 4) * 8);
      w[len - 1] = l * 8;
      var H = H0.slice(0);
      for (var o = 0; o < len; o += 16) {
        var W = w.slice(o, o + 16), a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
        for (j = 0; j < 64; j++) {
          if (j >= 16) {
            var w15 = W[j - 15], w2 = W[j - 2];
            W[j] = (W[j - 16] + (rr(7, w15) ^ rr(18, w15) ^ (w15 >>> 3)) + W[j - 7] + (rr(17, w2) ^ rr(19, w2) ^ (w2 >>> 10))) | 0;
          }
          var t1 = (h + (rr(6, e) ^ rr(11, e) ^ rr(25, e)) + ((e & f) ^ (~e & g)) + K[j] + W[j]) | 0;
          var t2 = ((rr(2, a) ^ rr(13, a) ^ rr(22, a)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
          h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
        }
        H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
        H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
      }
      var out = '';
      for (i = 0; i < 8; i++) out += ('00000000' + (H[i] >>> 0).toString(16)).slice(-8);
      return out;
    };
  })();

  function hashSecret(secret, salt) {
    var h = sha256(salt + ':' + secret);
    for (var i = 0; i < 1500; i++) h = sha256(h + salt);
    return h;
  }
  function checkPassword(pw) {
    pw = String(pw || '');
    if (pw.length < 8) bad('รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร');
    if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) bad('รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข');
    return pw;
  }

  /* ------------------------------------------------------------------ */
  /* การคำนวณตัวชี้วัด / ก๊าซเรือนกระจก                                     */
  /* ------------------------------------------------------------------ */
  function settingsMap(rows) {
    var typ = {}; DEFAULT_SETTINGS.forEach(function (d) { typ[d.Key] = d.t; });
    var S = {};
    DEFAULT_SETTINGS.forEach(function (d) { S[d.Key] = d.Value; });
    (rows || []).forEach(function (r) { S[r.Key] = typ[r.Key] === 'n' || (typ[r.Key] == null && r.Value !== '' && isFinite(Number(r.Value))) ? num(r.Value) : r.Value; });
    return S;
  }

  function primaryUnit(p) { return p.Metric === 'generic' ? (p.Unit || 'หน่วย') : (METRIC_INFO[p.Metric] || METRIC_INFO.generic).unit; }

  /** คำนวณผลของ 1 แถว (record หรือแถวสรุป) → ปริมาณ / CO2e / น้ำหนัก ฯลฯ */
  function evalRow(p, r, S) {
    var o = { q: 0, co2: 0, kg: 0, trees: 0, liters: 0, sheets: 0, items: 0, baht: 0, saved: 0, n: r.Count || 1 };
    var f = function (k) { return num(S[k]); };
    if (r.Kind === 'revenue') { o.baht = num(r.Amount); return o; }
    var q = num(r.Qty), u = r.Unit || '', cat = r.Category || '';
    switch (p.Metric) {
      case 'oil':
        o.liters = u === 'ลิตร' ? q : q * f('FtfLitersPerGallon');
        o.q = f('FtfLitersPerGallon') ? o.liters / f('FtfLitersPerGallon') : 0;
        o.co2 = o.liters * f('FtfCo2PerLiterKg'); break;
      case 'kitchen':
        o.liters = u === 'ปี๊บ' ? q * f('KitchenLitersPerCan') : q; o.q = o.liters;
        o.co2 = o.liters * f('KitchenCo2PerLiterKg'); break;
      case 'cartridge':
        o.q = q; o.kg = q * f('CartridgeWeightPerUnitKg'); o.co2 = o.kg * f('CartridgeCo2PerKg');
        o.saved = o.kg * f('CartridgeDisposalCostPerKg'); break;
      case 'paper':
        o.sheets = u === 'รีม' ? q * f('SharePaperSheetsPerReam') : q; o.q = o.sheets;
        o.co2 = o.sheets * f('PaperCo2PerSheetKg'); o.trees = f('PaperSheetsPerTree') ? o.sheets / f('PaperSheetsPerTree') : 0; break;
      case 'calendar':
        o.q = q; o.kg = q; o.co2 = q * f('CalendarCo2PerKg'); o.trees = q / 1000 * f('CalendarTreesPerTon'); break;
      case 'share':
        o.q = q; o.items = q; o.baht = num(r.Amount);
        if (/กระดาษ/.test(cat) && u === 'รีม') {
          o.sheets = q * f('SharePaperSheetsPerReam'); o.co2 = o.sheets * f('PaperCo2PerSheetKg');
          o.trees = f('PaperSheetsPerTree') ? o.sheets / f('PaperSheetsPerTree') : 0;
        } break;
      case 'food': o.q = q; o.kg = q; o.co2 = q * f('EmCo2PerKgFood'); break;
      case 'leaf': o.q = q; o.kg = q; o.co2 = q * f('CompostCo2PerKg'); break;
      default: o.q = q; o.co2 = q * num(p.Co2PerUnit);
    }
    return o;
  }

  function emptyTotals() { return { q: 0, co2: 0, kg: 0, trees: 0, liters: 0, sheets: 0, items: 0, baht: 0, saved: 0, n: 0 }; }
  function addTo(t, o) { for (var k in o) if (k in t) t[k] += o[k]; }

  /** สรุปผลจากแถวสรุป (agg) — opt: {from:yyyymm, to:yyyymm, project} */
  function summarize(agg, projects, S, opt) {
    opt = opt || {};
    var pm = idx(projects, 'ProjectKey');
    var res = { byProject: {}, byMonth: {}, byYear: {}, total: emptyTotals() };
    projects.forEach(function (p) { res.byProject[p.ProjectKey] = emptyTotals(); });
    agg.forEach(function (r) {
      var p = pm[r.ProjectKey]; if (!p) return;
      var ym = num(r.Year) * 100 + num(r.Month);
      if (opt.from && ym < opt.from) return;
      if (opt.to && ym > opt.to) return;
      if (opt.project && r.ProjectKey !== opt.project) return;
      var o = evalRow(p, r, S);
      addTo(res.byProject[r.ProjectKey], o); addTo(res.total, o);
      var mk = r.Year + '-' + r.Month;
      var bm = res.byMonth[mk] || (res.byMonth[mk] = { total: emptyTotals(), byProject: {} });
      addTo(bm.total, o);
      var bp = bm.byProject[r.ProjectKey] || (bm.byProject[r.ProjectKey] = emptyTotals()); addTo(bp, o);
      var by = res.byYear[r.Year] || (res.byYear[r.Year] = { total: emptyTotals(), byProject: {} });
      addTo(by.total, o);
      var byp = by.byProject[r.ProjectKey] || (by.byProject[r.ProjectKey] = emptyTotals()); addTo(byp, o);
    });
    return res;
  }

  /** ช่วงเวลา: calendar (ม.ค.–ธ.ค.) หรือ fiscal (เริ่มเดือน fm ของปีก่อนหน้า) */
  function periodRange(type, year, fiscalStart) {
    if (type === 'fiscal') { var fm = fiscalStart || 10; return { from: (year - 1) * 100 + fm, to: year * 100 + (fm - 1 || 12) }; }
    return { from: year * 100 + 1, to: year * 100 + 12 };
  }

  /** รวมข้อมูลที่อนุมัติแล้วเป็นแถวสรุป เพื่อส่งให้หน้าเว็บ (ไม่มีข้อมูลส่วนบุคคล) */
  function aggregate(records) {
    var map = {}, out = [];
    records.forEach(function (r) {
      if (r.Status !== 'approved') return;
      var key = [r.ProjectKey, r.Year, r.Month, r.Kind, r.Unit, r.Category || ''].join('|');
      var a = map[key];
      if (!a) { a = map[key] = { ProjectKey: r.ProjectKey, Year: num(r.Year), Month: num(r.Month), Kind: r.Kind, Unit: r.Unit, Category: r.Category || '', Qty: 0, Qty2: 0, Amount: 0, Count: 0 }; out.push(a); }
      a.Qty += num(r.Qty); a.Qty2 += num(r.Qty2); a.Amount += num(r.Amount); a.Count += 1;
    });
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* ตัวช่วยฐานข้อมูล                                                       */
  /* ------------------------------------------------------------------ */
  function audit(ctx, action, target, detail) {
    ctx.db.append('Audit', { Time: stamp(ctx.env), Actor: ctx.user ? ctx.user.u : (ctx.actor || 'ผู้ใช้ทั่วไป'), Action: action, Target: str(target, 120), Detail: str(detail, 500) });
  }
  function invalidate(ctx) { ctx.env.cacheDel('boot'); }
  function getProject(ctx, key) {
    var p = ctx.db.all('Projects').filter(function (x) { return x.ProjectKey === key; })[0];
    if (!p) bad('ไม่พบโครงการที่เลือก', 'not_found');
    return p;
  }
  function authenticate(ctx, token, minRole) {
    if (!token) bad('กรุณาเข้าสู่ระบบ', 'auth');
    var s = ctx.env.sessionGet(token);
    if (!s) bad('เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง', 'auth');
    var a = ctx.db.all('Admins').filter(function (x) { return x.Username === s.u; })[0];
    if (!a || !truthy(a.IsActive)) bad('บัญชีนี้ถูกปิดใช้งาน', 'auth');
    if ((ROLE_RANK[a.Role] || 0) < (ROLE_RANK[minRole] || 0)) bad('คุณไม่มีสิทธิ์ทำรายการนี้', 'forbidden');
    return { u: a.Username, name: a.DisplayName, role: a.Role };
  }

  /* ------------------------------------------------------------------ */
  /* ตรวจสอบข้อมูลที่ส่งเข้ามา                                               */
  /* ------------------------------------------------------------------ */
  function validPeriod(ctx, y, m) {
    y = Math.floor(num(y)); m = Math.floor(num(m));
    if (m < 1 || m > 12) bad('เดือนไม่ถูกต้อง');
    var t = bkk(ctx.env.now()), cy = t.getUTCFullYear(), cm = t.getUTCMonth() + 1;
    if (y < cy - 6 || y * 100 + m > cy * 100 + cm) bad('ช่วงเวลาที่เลือกไม่ถูกต้อง (ห้ามเป็นเดือนในอนาคต)');
    return { y: y, m: m };
  }

  function buildRecord(ctx, p, d, who, status, source) {
    var per = validPeriod(ctx, d.year, d.month);
    var qty = num(d.qty);
    if (!(qty > 0) || qty > 1000000) bad('กรุณาระบุปริมาณเป็นตัวเลขที่มากกว่า 0');
    var units = splitList(p.Units); var unit = str(d.unit, 20) || units[0] || p.Unit;
    if (units.length && units.indexOf(unit) < 0) bad('หน่วยนับไม่ถูกต้อง');
    var cats = splitList(p.Categories); var cat = str(d.category, 80);
    if (cats.length && cat && cats.indexOf(cat) < 0) bad('หมวดที่เลือกไม่ถูกต้อง');
    var date = /^\d{4}-\d{2}-\d{2}$/.test(d.date || '') ? d.date : '';
    if (date) { var dy = Number(date.slice(0, 4)), dm = Number(date.slice(5, 7)); if (dy !== per.y || dm !== per.m) date = ''; }
    var now = stamp(ctx.env);
    return {
      RecordID: newId(ctx.env, 'R'), ProjectKey: p.ProjectKey, Kind: d.kind === 'revenue' ? 'revenue' : 'collect',
      Date: date || isoDate(per.y, per.m, 1), Year: per.y, Month: per.m,
      SubmitterType: who.type, SubmitterRef: who.ref, SubmitterName: who.name, DeptName: who.dept || '',
      Item: str(d.item, 160), Category: cat, Qty: qty, Unit: unit, Qty2: Math.max(0, num(d.qty2)), Amount: Math.max(0, num(d.amount)),
      Note: str(d.note, 400), Status: status, Source: source || 'web', ReviewedBy: status === 'approved' ? 'อัตโนมัติ' : '', ReviewedAt: status === 'approved' ? now : '',
      CreatedAt: now, UpdatedAt: now
    };
  }

  /* ------------------------------------------------------------------ */
  /* ตัวจัดการคำสั่ง (HANDLERS)                                            */
  /* ------------------------------------------------------------------ */
  var H = {};

  /* ---------- สาธารณะ ---------- */
  H.bootstrap = { fn: function (ctx) {
    var cached = ctx.env.cacheGet('boot'); if (cached) return cached;
    var db = ctx.db, projects = db.all('Projects').filter(function (p) { return truthy(p.Visible); })
      .sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); });
    var keys = {}; projects.forEach(function (p) { keys[p.ProjectKey] = 1; });
    var recs = db.all('Records').filter(function (r) { return r.Status === 'approved' && keys[r.ProjectKey]; });
    var settings = db.all('Settings').filter(function (s) { return s.Key !== 'x'; });
    var recent = recs.slice().sort(function (a, b) { return String(b.CreatedAt).localeCompare(String(a.CreatedAt)); }).slice(0, 14).map(function (r) {
      return { ProjectKey: r.ProjectKey, Date: r.Date, Who: r.SubmitterType === 'dept' ? r.DeptName : GROUP_LABEL[r.SubmitterType] || 'ผู้ร่วมโครงการ', Type: r.SubmitterType, Qty: r.Qty, Unit: r.Unit, Kind: r.Kind, Category: r.Category };
    });
    var leaderMap = {};
    recs.forEach(function (r) {
      if (r.SubmitterType !== 'dept' || r.Kind === 'revenue') return;
      var k = r.ProjectKey + '|' + r.Year + '|' + r.DeptName;
      var l = leaderMap[k] || (leaderMap[k] = { ProjectKey: r.ProjectKey, Year: num(r.Year), Dept: r.DeptName, Qty: 0, Unit: r.Unit, Count: 0, Category: r.Category });
      l.Qty += num(r.Qty); l.Count++;
    });
    var logs = db.all('InitiativeLogs').filter(function (l) { return !truthy(l.IsDeleted); });
    var initiatives = db.all('Initiatives').map(function (i) {
      var my = logs.filter(function (l) { return l.InitiativeID === i.InitiativeID; }).sort(function (a, b) { return String(b.LogDate).localeCompare(String(a.LogDate)); });
      var o = omit(i, ['Owner']); o.Logs = my.slice(0, 8).map(function (l) { return pick(l, ['LogDate', 'StatusText', 'Status', 'Progress']); }); return o;
    }).sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); });
    var depts = db.all('Departments').filter(function (d) { return truthy(d.IsActive); })
      .sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); }).map(function (d) { return { id: d.DepartmentID, name: d.DepartmentName, pin: !!d.PinHash }; });
    var distMap = {};
    db.all('Requests').forEach(function (r) {
      if (r.Status !== 'received') return;
      var k = r.ProjectKey + '|' + r.Unit, d = distMap[k] || (distMap[k] = { ProjectKey: r.ProjectKey, Unit: r.Unit, Qty: 0, Count: 0 });
      d.Qty += num(r.ConfirmedQty); d.Count++;
    });
    var distributed = Object.keys(distMap).map(function (k) { return distMap[k]; });
    var out = {
      version: VERSION, noticeVersion: NOTICE_VERSION, serverTime: stamp(ctx.env),
      projects: projects.map(function (p) { return omit(p, ['AutoApprove', 'UpdatedBy']); }),
      settings: settingsMap(settings), targets: db.all('Targets'), agg: aggregate(recs), recent: recent,
      leaders: Object.keys(leaderMap).map(function (k) { return leaderMap[k]; }), initiatives: initiatives, departments: depts, distributed: distributed
    };
    ctx.env.cachePut('boot', out, 300);
    return out;
  } };

  H.submit = { fn: function (ctx, p) {
    if (p.hp) bad('ไม่สามารถส่งข้อมูลได้', 'spam');
    var g = p.group; if (GROUPS.indexOf(g) < 0) bad('กรุณาเลือกกลุ่มผู้ใช้');
    var proj = getProject(ctx, p.project);
    if (!truthy(proj.Visible) || !truthy(proj.IsOpen)) bad('โครงการนี้ยังไม่เปิดรับบันทึกข้อมูล');
    if (!truthy(proj[GROUP_FLAG[g]])) bad('โครงการนี้ไม่ได้เปิดรับข้อมูลจากกลุ่ม "' + GROUP_LABEL[g] + '"');
    var who = { type: g };
    if (g === 'staff') {
      var code = str(p.staffCode, 20), nm = str(p.name, 120);
      if (!/^[0-9A-Za-z\-]{4,20}$/.test(code)) bad('รหัสพนักงานไม่ถูกต้อง (ตัวเลข/ตัวอักษร 4–20 ตัว)');
      if (nm.length < 3) bad('กรุณากรอกชื่อ-นามสกุล');
      if (!p.consent) bad('กรุณายอมรับประกาศการคุ้มครองข้อมูลส่วนบุคคล');
      who.ref = code; who.name = nm; who.dept = str(p.dept, 120);
    } else if (g === 'dept') {
      var d = ctx.db.all('Departments').filter(function (x) { return x.DepartmentID === p.deptId && truthy(x.IsActive); })[0];
      if (!d) bad('กรุณาเลือกหน่วยงาน');
      if (d.PinHash) {
        if (!ctx.env.rate('pin:' + d.DepartmentID, 8, 600)) bad('ใส่ PIN ผิดหลายครั้ง กรุณารอ 10 นาที', 'rate');
        if (hashSecret(String(p.pin || ''), d.PinSalt) !== d.PinHash) bad('PIN ของหน่วยงานไม่ถูกต้อง');
      }
      who.ref = d.DepartmentID; who.name = str(p.name, 120) || d.DepartmentName; who.dept = d.DepartmentName;
    } else {
      var mc = str(p.memberCode, 20).toUpperCase();
      var m = ctx.db.all('Members').filter(function (x) { return x.MemberCode === mc && x.Status === 'approved' && x.Type === g; })[0];
      if (!mc || !m) bad('ไม่พบรหัสสมาชิกที่อนุมัติแล้ว กรุณาสมัครเข้าร่วมโครงการก่อน');
      var allowed = splitList(m.Projects); if (allowed.length && allowed.indexOf(proj.ProjectKey) < 0) bad('รหัสสมาชิกนี้ยังไม่ได้รับอนุมัติให้เข้าร่วมโครงการนี้');
      who.ref = m.MemberID; who.name = m.Org ? m.Name + ' (' + m.Org + ')' : m.Name; who.dept = '';
    }
    if (!ctx.env.rate('sub:' + who.type + ':' + who.ref, 40, 3600)) bad('ส่งข้อมูลถี่เกินไป กรุณาลองใหม่ภายหลัง', 'rate');
    var status = splitList(proj.AutoApprove).indexOf(g) >= 0 ? 'approved' : 'pending';
    var rec = buildRecord(ctx, proj, p, who, status, 'web');
    rec.Kind = 'collect'; rec.Amount = proj.Metric === 'share' ? rec.Amount : 0;
    var all = ctx.db.all('Records'), dup = null;
    if (proj.Mode === 'monthly') {
      dup = all.filter(function (r) { return r.ProjectKey === proj.ProjectKey && r.SubmitterType === who.type && r.SubmitterRef === who.ref && num(r.Year) === rec.Year && num(r.Month) === rec.Month && r.Kind === 'collect' && r.Category === rec.Category; })[0];
    } else {
      var cut = new Date(ctx.env.now().getTime() - 10 * 60000).toISOString().slice(0, 16).replace('T', ' ');
      dup = all.filter(function (r) { return r.SubmitterRef === who.ref && r.ProjectKey === proj.ProjectKey && r.Date === rec.Date && num(r.Qty) === rec.Qty && r.Item === rec.Item && String(r.CreatedAt) >= cut; })[0];
      if (dup) bad('พบข้อมูลที่เหมือนกันเพิ่งถูกส่งไปแล้ว', 'duplicate');
    }
    if (dup) {
      ctx.db.update('Records', 'RecordID', dup.RecordID, { Qty: rec.Qty, Qty2: rec.Qty2, Unit: rec.Unit, Note: rec.Note, Item: rec.Item, Status: status, ReviewedBy: rec.ReviewedBy, ReviewedAt: rec.ReviewedAt, UpdatedAt: rec.UpdatedAt });
      rec.RecordID = dup.RecordID; rec.replaced = true;
    } else ctx.db.append('Records', rec);
    ctx.actor = GROUP_LABEL[g] + ':' + who.ref; audit(ctx, rec.replaced ? 'submit-update' : 'submit', rec.RecordID, proj.ProjectKey + ' ' + rec.Qty + ' ' + rec.Unit);
    invalidate(ctx);
    var ev = evalRow(proj, rec, settingsMap(ctx.db.all('Settings')));
    return { id: rec.RecordID, status: status, replaced: !!rec.replaced, co2: ev.co2 };
  } };

  H.register = { fn: function (ctx, p) {
    if (p.hp) bad('ไม่สามารถส่งข้อมูลได้', 'spam');
    var type = p.type === 'company' ? 'company' : 'public';
    var name = str(p.name, 120), org = str(p.org, 160), phone = str(p.phone, 20).replace(/[^0-9+]/g, ''), email = str(p.email, 120);
    if (name.length < 3) bad('กรุณากรอกชื่อ-นามสกุล' + (type === 'company' ? 'ผู้ประสานงาน' : ''));
    if (type === 'company' && org.length < 2) bad('กรุณากรอกชื่อบริษัท/องค์กร');
    if (phone.length < 9) bad('กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง');
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad('รูปแบบอีเมลไม่ถูกต้อง');
    if (!p.consent) bad('กรุณายอมรับประกาศการคุ้มครองข้อมูลส่วนบุคคล');
    if (!ctx.env.rate('reg:' + phone, 3, 3600)) bad('สมัครซ้ำถี่เกินไป กรุณาลองใหม่ภายหลัง', 'rate');
    var open = ctx.db.all('Projects').filter(function (x) { return truthy(x.Visible) && ((truthy(x.IsOpen) && truthy(x[GROUP_FLAG[type]])) || truthy(x.Requestable)); }).map(function (x) { return x.ProjectKey; });
    var sel = (Array.isArray(p.projects) ? p.projects : []).filter(function (k) { return open.indexOf(k) >= 0; });
    if (!sel.length) bad('กรุณาเลือกโครงการที่ต้องการเข้าร่วมอย่างน้อย 1 โครงการ');
    var dupe = ctx.db.all('Members').filter(function (m) { return m.Phone === phone && m.Type === type && m.Status !== 'rejected'; })[0];
    if (dupe) bad('เบอร์โทรนี้เคยสมัครแล้ว (รหัสใบสมัคร ' + dupe.MemberID + ') กรุณาตรวจสอบสถานะ', 'duplicate');
    var id = newId(ctx.env, 'M');
    ctx.db.append('Members', { MemberID: id, Type: type, Name: name, Org: org, Phone: phone, Email: email, Projects: sel.join(','), Status: 'pending', MemberCode: '',
      ConsentAt: stamp(ctx.env), NoticeVersion: NOTICE_VERSION, CreatedAt: stamp(ctx.env), ReviewedBy: '', ReviewedAt: '', Note: '' });
    ctx.actor = GROUP_LABEL[type]; audit(ctx, 'register', id, sel.join(','));
    return { id: id };
  } };

  H.memberStatus = { fn: function (ctx, p) {
    if (!ctx.env.rate('ms:' + str(p.id, 20), 10, 600)) bad('ตรวจสอบถี่เกินไป กรุณารอสักครู่', 'rate');
    var phone = str(p.phone, 20).replace(/[^0-9+]/g, '');
    var m = ctx.db.all('Members').filter(function (x) { return x.MemberID === str(p.id, 20).toUpperCase() && x.Phone === phone; })[0];
    if (!m) bad('ไม่พบใบสมัคร กรุณาตรวจสอบรหัสใบสมัครและเบอร์โทร', 'not_found');
    return { status: m.Status, code: m.Status === 'approved' ? m.MemberCode : '', name: m.Name, note: m.Note || '' };
  } };

  H.inquiry = { fn: function (ctx, p) {
    if (p.hp) bad('ไม่สามารถส่งข้อมูลได้', 'spam');
    var q = str(p.question, 1500), name = str(p.name, 120), contact = str(p.contact, 120);
    if (name.length < 2 || q.length < 5 || contact.length < 5) bad('กรุณากรอกชื่อ ช่องทางติดต่อ และข้อความให้ครบถ้วน');
    if (!ctx.env.rate('inq', 20, 3600)) bad('ส่งข้อความถี่เกินไป กรุณาลองใหม่ภายหลัง', 'rate');
    var id = newId(ctx.env, 'Q');
    ctx.db.append('Inquiries', { InquiryID: id, CreatedAt: stamp(ctx.env), Name: name, Contact: contact, Topic: str(p.topic, 120), Question: q, Status: 'open', Reply: '', RepliedBy: '', RepliedAt: '' });
    return { id: id };
  } };

  /* ---------- ขอรับผลิตภัณฑ์ (น้ำยา EM / ปุ๋ยหมัก ฯลฯ) ---------- */
  var REQ_STATUS = ['pending', 'approved', 'ready', 'received', 'rejected', 'cancelled'];

  /** ยืนยันตัวตนผู้ขอตามกลุ่ม (ตรรกะเดียวกับการส่งข้อมูล) */
  function identify(ctx, p, g, proj) {
    var who = { type: g };
    if (g === 'staff') {
      var code = str(p.staffCode, 20), nm = str(p.name, 120);
      if (!/^[0-9A-Za-z\-]{4,20}$/.test(code)) bad('รหัสพนักงานไม่ถูกต้อง (ตัวเลข/ตัวอักษร 4–20 ตัว)');
      if (nm.length < 3) bad('กรุณากรอกชื่อ-นามสกุล');
      who.ref = code; who.name = nm; who.dept = str(p.dept, 120);
    } else if (g === 'dept') {
      var d = ctx.db.all('Departments').filter(function (x) { return x.DepartmentID === p.deptId && truthy(x.IsActive); })[0];
      if (!d) bad('กรุณาเลือกหน่วยงาน');
      if (d.PinHash) {
        if (!ctx.env.rate('pin:' + d.DepartmentID, 8, 600)) bad('ใส่ PIN ผิดหลายครั้ง กรุณารอ 10 นาที', 'rate');
        if (hashSecret(String(p.pin || ''), d.PinSalt) !== d.PinHash) bad('PIN ของหน่วยงานไม่ถูกต้อง');
      }
      who.ref = d.DepartmentID; who.name = str(p.name, 120) || d.DepartmentName; who.dept = d.DepartmentName;
    } else {
      var mc = str(p.memberCode, 20).toUpperCase();
      var m = ctx.db.all('Members').filter(function (x) { return x.MemberCode === mc && x.Status === 'approved' && x.Type === g; })[0];
      if (!mc || !m) bad('ไม่พบรหัสสมาชิกที่อนุมัติแล้ว กรุณาสมัครเข้าร่วมโครงการก่อน');
      who.ref = m.MemberID; who.name = m.Name; who.org = m.Org; who.dept = '';
    }
    return who;
  }

  H.requestProduct = { fn: function (ctx, p) {
    if (p.hp) bad('ไม่สามารถส่งข้อมูลได้', 'spam');
    var g = p.group; if (GROUPS.indexOf(g) < 0) bad('กรุณาเลือกกลุ่มผู้ใช้');
    var proj = getProject(ctx, p.project);
    if (!truthy(proj.Visible) || !truthy(proj.Requestable)) bad('โครงการนี้ไม่เปิดให้ขอรับผลิตภัณฑ์');
    if (g !== 'dept' && !p.consent) bad('กรุณายอมรับประกาศการคุ้มครองข้อมูลส่วนบุคคล');
    var who = identify(ctx, p, g, proj);
    if (g === 'public' || g === 'company') {
      var mem = ctx.db.all('Members').filter(function (x) { return x.MemberID === who.ref; })[0], allowed = splitList(mem && mem.Projects);
      if (allowed.length && allowed.indexOf(proj.ProjectKey) < 0) bad('รหัสสมาชิกนี้ยังไม่ได้รับอนุมัติให้เข้าร่วมโครงการนี้');
    }
    var phone = str(p.phone, 20).replace(/[^0-9+]/g, ''); if (phone.length < 9) bad('กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง (ใช้ติดต่อและตรวจสถานะ)');
    var email = str(p.email, 120); if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad('รูปแบบอีเมลไม่ถูกต้อง');
    var qty = num(p.qty); if (!(qty > 0) || qty > 100000) bad('กรุณาระบุปริมาณที่ต้องการเป็นตัวเลขที่มากกว่า 0');
    var units = splitList(proj.RequestUnits || proj.Units), unit = str(p.unit, 20) || units[0];
    if (units.length && units.indexOf(unit) < 0) bad('หน่วยนับไม่ถูกต้อง');
    var purpose = str(p.purpose, 200); if (purpose.length < 3) bad('กรุณาระบุวัตถุประสงค์การใช้งาน');
    var wanted = /^\d{4}-\d{2}-\d{2}$/.test(p.wantedDate || '') ? p.wantedDate : '';
    if (wanted && (wanted < today(ctx.env) || wanted > isoDate(Number(today(ctx.env).slice(0, 4)) + 1, 12, 31))) bad('วันที่ต้องการรับไม่ถูกต้อง');
    if (!ctx.env.rate('req:' + g + ':' + who.ref, 10, 3600)) bad('ส่งคำขอถี่เกินไป กรุณาลองใหม่ภายหลัง', 'rate');
    var open = ctx.db.all('Requests').filter(function (r) { return r.ProjectKey === proj.ProjectKey && r.Phone === phone && (r.Status === 'pending' || r.Status === 'approved' || r.Status === 'ready'); });
    if (open.length >= 3) bad('มีคำขอที่ยังไม่เสร็จสิ้นหลายรายการแล้ว (เช่น ' + open[0].RequestID + ') กรุณารอการดำเนินการก่อน', 'duplicate');
    var id = newId(ctx.env, 'RQ'), now = stamp(ctx.env);
    var auto = splitList(proj.AutoApprove).indexOf(g) >= 0;
    ctx.db.append('Requests', { RequestID: id, ProjectKey: proj.ProjectKey, Group: g, RequesterRef: who.ref, Name: who.name, Org: who.org || who.dept || '', Phone: phone, Email: email, Qty: qty, Unit: unit,
      Purpose: purpose, Place: str(p.place, 200), WantedDate: wanted, Note: str(p.note, 400), Status: auto ? 'approved' : 'pending', ConfirmedQty: 0, AdminNote: '', AdminBy: auto ? 'อัตโนมัติ' : '', AdminAt: auto ? now : '', CreatedAt: now });
    ctx.actor = GROUP_LABEL[g] + ':' + who.ref; audit(ctx, 'request', id, proj.ProjectKey + ' ' + qty + ' ' + unit);
    return { id: id, status: auto ? 'approved' : 'pending' };
  } };

  H.requestStatus = { fn: function (ctx, p) {
    var id = str(p.id, 20).toUpperCase();
    if (!ctx.env.rate('rs:' + id, 10, 600)) bad('ตรวจสอบถี่เกินไป กรุณารอสักครู่', 'rate');
    var phone = str(p.phone, 20).replace(/[^0-9+]/g, '');
    var r = ctx.db.all('Requests').filter(function (x) { return x.RequestID === id && x.Phone === phone; })[0];
    if (!r) bad('ไม่พบคำขอ กรุณาตรวจสอบรหัสคำขอและเบอร์โทร', 'not_found');
    return { id: r.RequestID, project: r.ProjectKey, status: r.Status, qty: r.Qty, unit: r.Unit, confirmedQty: r.ConfirmedQty, note: r.AdminNote, createdAt: r.CreatedAt, wantedDate: r.WantedDate };
  } };

  H.cancelRequest = { fn: function (ctx, p) {
    var id = str(p.id, 20).toUpperCase(), phone = str(p.phone, 20).replace(/[^0-9+]/g, '');
    var r = ctx.db.all('Requests').filter(function (x) { return x.RequestID === id && x.Phone === phone; })[0];
    if (!r) bad('ไม่พบคำขอ', 'not_found');
    if (r.Status !== 'pending' && r.Status !== 'approved') bad('คำขอนี้ไม่สามารถยกเลิกได้แล้ว');
    ctx.db.update('Requests', 'RequestID', id, { Status: 'cancelled', AdminNote: 'ผู้ขอยกเลิกเอง', AdminAt: stamp(ctx.env) });
    ctx.actor = 'ผู้ขอ'; audit(ctx, 'request-cancel', id, ''); invalidate(ctx); return { ok: 1 };
  } };

  H.listRequests = { auth: 'viewer', fn: function (ctx, p) {
    return ctx.db.all('Requests').filter(function (r) { return (!p.status || r.Status === p.status) && (!p.project || r.ProjectKey === p.project); })
      .sort(function (a, b) { return String(b.CreatedAt).localeCompare(String(a.CreatedAt)); }).slice(0, 1000);
  } };

  H.reviewRequest = { auth: 'editor', fn: function (ctx, p) {
    var r = ctx.db.all('Requests').filter(function (x) { return x.RequestID === p.id; })[0]; if (!r) bad('ไม่พบคำขอ', 'not_found');
    if (REQ_STATUS.indexOf(p.status) < 0 || p.status === 'pending') bad('สถานะไม่ถูกต้อง');
    var patch = { Status: p.status, AdminNote: str(p.note, 300), AdminBy: ctx.user.name, AdminAt: stamp(ctx.env) };
    if (p.status === 'received') { var cq = num(p.confirmedQty) || num(r.Qty); if (!(cq > 0) || cq > 100000) bad('จำนวนที่ส่งมอบไม่ถูกต้อง'); patch.ConfirmedQty = cq; }
    ctx.db.update('Requests', 'RequestID', p.id, patch); audit(ctx, 'request-' + p.status, p.id, r.ProjectKey); invalidate(ctx);
    return { ok: 1 };
  } };

  /* ---------- เข้าสู่ระบบผู้ดูแล ---------- */
  H.login = { fn: function (ctx, p) {
    var u = str(p.username, 40).toLowerCase();
    if (!ctx.env.rate('login:' + u, 6, 600)) bad('ใส่รหัสผิดหลายครั้ง กรุณารอ 10 นาที', 'rate');
    var a = ctx.db.all('Admins').filter(function (x) { return String(x.Username).toLowerCase() === u; })[0];
    if (!a || !truthy(a.IsActive) || hashSecret(String(p.password || ''), a.Salt) !== a.PwHash) { ctx.actor = u || '-'; audit(ctx, 'login-fail', u, ''); bad('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 'auth'); }
    var token = String(ctx.env.uuid()) + String(ctx.env.uuid()).replace(/-/g, '');
    ctx.env.sessionPut(token, { u: a.Username }, 6 * 3600);
    ctx.db.update('Admins', 'Username', a.Username, { LastLoginAt: stamp(ctx.env) });
    ctx.user = { u: a.Username }; audit(ctx, 'login', a.Username, '');
    return { token: token, user: { username: a.Username, name: a.DisplayName, role: a.Role } };
  } };
  H.logout = { fn: function (ctx, p, token) { if (token) ctx.env.sessionDel(token); return {}; } };
  H.me = { auth: 'viewer', fn: function (ctx) { return ctx.user; } };

  /* ---------- ผู้ดูแล: ภาพรวม ---------- */
  H.adminOverview = { auth: 'viewer', fn: function (ctx) {
    var recs = ctx.db.all('Records');
    return {
      pending: {
        records: recs.filter(function (r) { return r.Status === 'pending'; }).length,
        members: ctx.db.all('Members').filter(function (m) { return m.Status === 'pending'; }).length,
        inquiries: ctx.db.all('Inquiries').filter(function (q) { return q.Status === 'open'; }).length,
        requests: ctx.db.all('Requests').filter(function (q) { return q.Status === 'pending'; }).length
      },
      totalRecords: recs.length,
      latestPending: recs.filter(function (r) { return r.Status === 'pending'; }).sort(function (a, b) { return String(b.CreatedAt).localeCompare(String(a.CreatedAt)); }).slice(0, 8),
      audit: ctx.db.all('Audit').slice(-12).reverse(),
      projects: ctx.db.all('Projects').sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); }),
      settings: settingsMap(ctx.db.all('Settings')), targets: ctx.db.all('Targets'),
      agg: aggregate(recs)
    };
  } };

  H.listRecords = { auth: 'viewer', fn: function (ctx, p) {
    var q = str(p.q, 80).toLowerCase();
    var rows = ctx.db.all('Records').filter(function (r) {
      if (p.project && r.ProjectKey !== p.project) return false;
      if (p.status && r.Status !== p.status) return false;
      if (p.year && num(r.Year) !== num(p.year)) return false;
      if (p.month && num(r.Month) !== num(p.month)) return false;
      if (p.group && r.SubmitterType !== p.group) return false;
      if (q && [r.RecordID, r.SubmitterName, r.SubmitterRef, r.DeptName, r.Item, r.Note].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return String(b.CreatedAt).localeCompare(String(a.CreatedAt)); });
    var size = Math.min(num(p.pageSize) || 50, p.all ? 20000 : 200), page = Math.max(1, num(p.page) || 1);
    return { total: rows.length, page: page, rows: p.all ? rows.slice(0, size) : rows.slice((page - 1) * size, page * size) };
  } };

  H.reviewRecords = { auth: 'editor', fn: function (ctx, p) {
    var ids = Array.isArray(p.ids) ? p.ids.slice(0, 500) : [];
    if (['approved', 'rejected', 'pending'].indexOf(p.decision) < 0 || !ids.length) bad('ข้อมูลไม่ถูกต้อง');
    var n = 0;
    ids.forEach(function (id) { n += ctx.db.update('Records', 'RecordID', id, { Status: p.decision, ReviewedBy: ctx.user.name, ReviewedAt: stamp(ctx.env), UpdatedAt: stamp(ctx.env) }) ? 1 : 0; });
    audit(ctx, 'review-' + p.decision, ids.length + ' รายการ', ids.slice(0, 5).join(',')); invalidate(ctx);
    return { updated: n };
  } };

  H.saveRecord = { auth: 'editor', fn: function (ctx, p) {
    var d = p.record || {}, proj = getProject(ctx, d.ProjectKey), now = stamp(ctx.env);
    var who = { type: GROUPS.indexOf(d.SubmitterType) >= 0 ? d.SubmitterType : 'dept', ref: str(d.SubmitterRef, 40) || 'admin', name: str(d.SubmitterName, 120) || ctx.user.name, dept: str(d.DeptName, 120) };
    var rec = buildRecord(ctx, proj, { year: d.Year, month: d.Month, date: d.Date, qty: d.Qty, qty2: d.Qty2, unit: d.Unit, amount: d.Amount, item: d.Item, category: d.Category, note: d.Note, kind: d.Kind }, who,
      ['approved', 'pending', 'rejected'].indexOf(d.Status) >= 0 ? d.Status : 'approved', 'admin');
    if (d.RecordID) {
      var patch = omit(rec, ['RecordID', 'CreatedAt', 'Source']); patch.ReviewedBy = ctx.user.name; patch.ReviewedAt = now;
      if (!ctx.db.update('Records', 'RecordID', d.RecordID, patch)) bad('ไม่พบรายการที่ต้องการแก้ไข', 'not_found');
      audit(ctx, 'edit-record', d.RecordID, proj.ProjectKey + ' ' + rec.Qty); invalidate(ctx); return { id: d.RecordID };
    }
    rec.ReviewedBy = ctx.user.name; rec.ReviewedAt = now; ctx.db.append('Records', rec);
    audit(ctx, 'add-record', rec.RecordID, proj.ProjectKey + ' ' + rec.Qty); invalidate(ctx); return { id: rec.RecordID };
  } };

  H.deleteRecords = { auth: 'editor', fn: function (ctx, p) {
    var ids = Array.isArray(p.ids) ? p.ids.slice(0, 500) : [], n = 0;
    ids.forEach(function (id) { n += ctx.db.remove('Records', 'RecordID', id) ? 1 : 0; });
    audit(ctx, 'delete-records', n + ' รายการ', ids.slice(0, 5).join(',')); invalidate(ctx); return { deleted: n };
  } };

  /* ---------- ผู้ดูแล: สมาชิก ---------- */
  H.listMembers = { auth: 'viewer', fn: function (ctx) {
    return ctx.db.all('Members').sort(function (a, b) { return String(b.CreatedAt).localeCompare(String(a.CreatedAt)); });
  } };
  H.reviewMember = { auth: 'editor', fn: function (ctx, p) {
    var m = ctx.db.all('Members').filter(function (x) { return x.MemberID === p.id; })[0];
    if (!m) bad('ไม่พบใบสมัคร', 'not_found');
    if (['approved', 'rejected'].indexOf(p.decision) < 0) bad('ข้อมูลไม่ถูกต้อง');
    var patch = { Status: p.decision, ReviewedBy: ctx.user.name, ReviewedAt: stamp(ctx.env), Note: str(p.note, 300) };
    if (p.decision === 'approved') {
      var used = ctx.db.all('Members').map(function (x) { return x.MemberCode; });
      var c; do { c = (m.Type === 'company' ? 'C-' : 'P-') + code6(ctx.env); } while (used.indexOf(c) >= 0);
      patch.MemberCode = m.MemberCode || c;
      if (Array.isArray(p.projects)) patch.Projects = p.projects.join(',');
    }
    ctx.db.update('Members', 'MemberID', p.id, patch); audit(ctx, 'member-' + p.decision, p.id, m.Name); return { code: patch.MemberCode || '' };
  } };

  /* ---------- ผู้ดูแล: โครงการย่อย / เป้าหมาย / ค่าตั้งต้น ---------- */
  H.saveProject = { auth: 'editor', fn: function (ctx, p) {
    var d = p.project || {}, key = str(d.ProjectKey, 24).toLowerCase();
    if (!/^[a-z][a-z0-9_]{1,23}$/.test(key)) bad('รหัสโครงการต้องเป็นตัวอักษรอังกฤษพิมพ์เล็ก/ตัวเลข/ _ (2–24 ตัว) ขึ้นต้นด้วยตัวอักษร');
    if (!str(d.Label, 80)) bad('กรุณากรอกชื่อโครงการ');
    if (!METRIC_INFO[d.Metric]) bad('ชนิดตัวชี้วัดไม่ถูกต้อง');
    var row = {
      ProjectKey: key, Label: str(d.Label, 80), Emoji: str(d.Emoji, 8) || '🌿', Color: /^#[0-9a-fA-F]{6}$/.test(d.Color || '') ? d.Color : '#0f766e',
      Tagline: str(d.Tagline, 200), HowTo: str(d.HowTo, 400), Metric: d.Metric, Unit: str(d.Unit, 20) || primaryUnit({ Metric: d.Metric }),
      Units: splitList(d.Units || d.Unit).join(','), Categories: splitList(String(d.Categories || '').replace(/\n/g, '|')).join('|'), Mode: d.Mode === 'monthly' ? 'monthly' : 'event',
      Co2PerUnit: Math.max(0, num(d.Co2PerUnit)), ForStaff: truthy(d.ForStaff) ? 1 : 0, ForDept: truthy(d.ForDept) ? 1 : 0, ForPublic: truthy(d.ForPublic) ? 1 : 0, ForCompany: truthy(d.ForCompany) ? 1 : 0,
      IsOpen: truthy(d.IsOpen) ? 1 : 0, Visible: truthy(d.Visible) ? 1 : 0, AutoApprove: splitList(d.AutoApprove).filter(function (g) { return GROUPS.indexOf(g) >= 0; }).join(','),
      SortOrder: num(d.SortOrder) || 99, UpdatedAt: stamp(ctx.env), UpdatedBy: ctx.user.name,
      Requestable: truthy(d.Requestable) ? 1 : 0, RequestUnits: splitList(d.RequestUnits).join(',')
    };
    var exists = ctx.db.all('Projects').filter(function (x) { return x.ProjectKey === key; })[0];
    if (exists) ctx.db.update('Projects', 'ProjectKey', key, row); else ctx.db.append('Projects', row);
    audit(ctx, exists ? 'edit-project' : 'add-project', key, row.Label); invalidate(ctx); return { key: key };
  } };

  H.saveTargets = { auth: 'editor', fn: function (ctx, p) {
    var key = str(p.project, 24), y = Math.floor(num(p.year)), vals = Array.isArray(p.values) ? p.values : [];
    getProject(ctx, key); if (y < 2000 || y > 2100) bad('ปีไม่ถูกต้อง');
    var keep = ctx.db.all('Targets').filter(function (t) { return !(t.ProjectKey === key && num(t.Year) === y); });
    for (var m = 1; m <= 12; m++) {
      var v = num(vals[m - 1]); if (v < 0) bad('เป้าหมายต้องไม่ติดลบ');
      keep.push({ TargetKey: key + '|' + y + '|' + m, ProjectKey: key, Year: y, Month: m, Value: v, UpdatedBy: ctx.user.name, UpdatedAt: stamp(ctx.env) });
    }
    ctx.db.replace('Targets', keep); audit(ctx, 'save-targets', key + ' ' + y, ''); invalidate(ctx); return { ok: 1 };
  } };

  H.listSettings = { auth: 'viewer', fn: function (ctx) {
    var cur = idx(ctx.db.all('Settings'), 'Key');
    return DEFAULT_SETTINGS.map(function (d) { var c = cur[d.Key]; return { Key: d.Key, Value: c ? c.Value : d.Value, Label: d.Label, Unit: d.Unit || '', Group: d.Group, Note: d.Note || '', Type: d.t }; });
  } };
  H.saveSettings = { auth: 'owner', fn: function (ctx, p) {
    var items = Array.isArray(p.items) ? p.items : [], typ = idx(DEFAULT_SETTINGS, 'Key'), cur = idx(ctx.db.all('Settings'), 'Key'), changed = [];
    items.forEach(function (it) {
      var d = typ[it.Key]; if (!d) return;
      var v = d.t === 'n' ? Number(it.Value) : str(it.Value, 200);
      if (d.t === 'n' && (!isFinite(v) || v < 0)) bad('ค่า "' + d.Label + '" ต้องเป็นตัวเลขที่ไม่ติดลบ');
      if (it.Key === 'FiscalStartMonth' && (v < 1 || v > 12)) bad('เดือนเริ่มปีงบประมาณต้องอยู่ระหว่าง 1–12');
      if (cur[it.Key]) { if (String(cur[it.Key].Value) !== String(v)) { changed.push(it.Key + ': ' + cur[it.Key].Value + '→' + v); ctx.db.update('Settings', 'Key', it.Key, { Value: v }); } }
      else if (String(d.Value) !== String(v)) { changed.push(it.Key + ': ' + d.Value + '→' + v); ctx.db.append('Settings', { Key: d.Key, Value: v, Label: d.Label, Unit: d.Unit || '', Group: d.Group, Note: d.Note || '' }); }
    });
    audit(ctx, 'save-settings', changed.length + ' ค่า', changed.join('; ')); invalidate(ctx); return { changed: changed.length };
  } };

  /* ---------- ผู้ดูแล: หน่วยงาน ---------- */
  H.listDepartments = { auth: 'viewer', fn: function (ctx) {
    return ctx.db.all('Departments').sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); }).map(function (d) { var o = omit(d, ['PinHash', 'PinSalt']); o.HasPin = !!d.PinHash; return o; });
  } };
  H.saveDepartment = { auth: 'editor', fn: function (ctx, p) {
    var d = p.department || {}, name = str(d.DepartmentName, 160); if (name.length < 2) bad('กรุณากรอกชื่อหน่วยงาน');
    var all = ctx.db.all('Departments');
    if (all.some(function (x) { return x.DepartmentName === name && x.DepartmentID !== d.DepartmentID; })) bad('มีชื่อหน่วยงานนี้อยู่แล้ว');
    var row = { DepartmentName: name, IsActive: truthy(d.IsActive) ? 1 : 0, SortOrder: num(d.SortOrder) || all.length + 1, Email: str(d.Email, 120), UpdatedAt: stamp(ctx.env) };
    if (d.DepartmentID) { ctx.db.update('Departments', 'DepartmentID', d.DepartmentID, row); audit(ctx, 'edit-dept', d.DepartmentID, name); }
    else { row.DepartmentID = newId(ctx.env, 'D'); row.PinHash = ''; row.PinSalt = ''; ctx.db.append('Departments', row); audit(ctx, 'add-dept', row.DepartmentID, name); }
    invalidate(ctx); return { id: row.DepartmentID || d.DepartmentID };
  } };
  H.issuePin = { auth: 'editor', fn: function (ctx, p) {
    var d = ctx.db.all('Departments').filter(function (x) { return x.DepartmentID === p.id; })[0]; if (!d) bad('ไม่พบหน่วยงาน', 'not_found');
    if (p.clear) { ctx.db.update('Departments', 'DepartmentID', p.id, { PinHash: '', PinSalt: '' }); audit(ctx, 'clear-pin', d.DepartmentName, ''); invalidate(ctx); return { pin: '' }; }
    var u = String(ctx.env.uuid()).replace(/[^0-9]/g, '') + '123456', pin = u.slice(0, 6), salt = String(ctx.env.uuid());
    ctx.db.update('Departments', 'DepartmentID', p.id, { PinHash: hashSecret(pin, salt), PinSalt: salt });
    audit(ctx, 'issue-pin', d.DepartmentName, ''); invalidate(ctx); return { pin: pin };
  } };

  /* ---------- ผู้ดูแล: โครงการหลัก (ติดตามความก้าวหน้า) ---------- */
  H.listInitiatives = { auth: 'viewer', fn: function (ctx) {
    return { items: ctx.db.all('Initiatives').sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); }), logs: ctx.db.all('InitiativeLogs').filter(function (l) { return !truthy(l.IsDeleted); }) };
  } };
  H.saveInitiative = { auth: 'editor', fn: function (ctx, p) {
    var d = p.initiative || {}, name = str(d.Name, 200); if (name.length < 3) bad('กรุณากรอกชื่อโครงการ');
    if (['planned', 'ongoing', 'delayed', 'done'].indexOf(d.Status) < 0) bad('สถานะไม่ถูกต้อง');
    var row = { Name: name, Category: str(d.Category, 60), Department: str(d.Department, 160), Owner: str(d.Owner, 120), StartDate: str(d.StartDate, 10), TargetDate: str(d.TargetDate, 10),
      Status: d.Status, Progress: Math.min(100, Math.max(0, num(d.Progress))), Description: str(d.Description, 1000), Stage: str(d.Stage, 80), LinkedKey: str(d.LinkedKey, 24),
      IsArchived: truthy(d.IsArchived) ? 1 : 0, SortOrder: num(d.SortOrder) || 99, UpdatedAt: stamp(ctx.env) };
    if (d.InitiativeID) { ctx.db.update('Initiatives', 'InitiativeID', d.InitiativeID, row); audit(ctx, 'edit-initiative', d.InitiativeID, name); }
    else { row.InitiativeID = newId(ctx.env, 'PRJ'); row.CreatedAt = stamp(ctx.env); ctx.db.append('Initiatives', row); audit(ctx, 'add-initiative', row.InitiativeID, name); }
    invalidate(ctx); return { id: row.InitiativeID || d.InitiativeID };
  } };
  H.addInitiativeLog = { auth: 'editor', fn: function (ctx, p) {
    var i = ctx.db.all('Initiatives').filter(function (x) { return x.InitiativeID === p.id; })[0]; if (!i) bad('ไม่พบโครงการ', 'not_found');
    var text = str(p.text, 1000); if (text.length < 3) bad('กรุณากรอกความคืบหน้า');
    if (['planned', 'ongoing', 'delayed', 'done'].indexOf(p.status) < 0) bad('สถานะไม่ถูกต้อง');
    var prog = Math.min(100, Math.max(0, num(p.progress)));
    ctx.db.append('InitiativeLogs', { LogID: newId(ctx.env, 'LOG'), InitiativeID: p.id, LogDate: str(p.date, 10) || today(ctx.env), StatusText: text, Status: p.status, Progress: prog, RecordedBy: ctx.user.name, CreatedAt: stamp(ctx.env), IsDeleted: 0 });
    ctx.db.update('Initiatives', 'InitiativeID', p.id, { Status: p.status, Progress: prog, UpdatedAt: stamp(ctx.env) });
    audit(ctx, 'initiative-log', p.id, text.slice(0, 80)); invalidate(ctx); return { ok: 1 };
  } };

  /* ---------- ผู้ดูแล: บัญชี / บันทึกกิจกรรม / ข้อความ ---------- */
  H.listAdmins = { auth: 'owner', fn: function (ctx) { return ctx.db.all('Admins').map(function (a) { return omit(a, ['PwHash', 'Salt']); }); } };
  H.saveAdmin = { auth: 'owner', fn: function (ctx, p) {
    var d = p.admin || {}, u = str(d.Username, 40).toLowerCase();
    if (!/^[a-z0-9._-]{3,40}$/.test(u)) bad('ชื่อผู้ใช้ต้องเป็นตัวอักษรอังกฤษพิมพ์เล็ก/ตัวเลข 3–40 ตัว');
    if (!ROLE_RANK[d.Role]) bad('สิทธิ์ไม่ถูกต้อง');
    var ex = ctx.db.all('Admins').filter(function (x) { return x.Username === u; })[0];
    if (ex && ex.Username === ctx.user.u && (d.Role !== 'owner' || !truthy(d.IsActive))) bad('ไม่สามารถลดสิทธิ์หรือปิดบัญชีของตนเองได้');
    var row = { DisplayName: str(d.DisplayName, 80) || u, Role: d.Role, IsActive: truthy(d.IsActive) ? 1 : 0 };
    if (d.Password) { checkPassword(d.Password); row.Salt = String(ctx.env.uuid()); row.PwHash = hashSecret(d.Password, row.Salt); }
    if (ex) ctx.db.update('Admins', 'Username', u, row);
    else { if (!d.Password) bad('กรุณากำหนดรหัสผ่านเริ่มต้น'); row.Username = u; row.CreatedAt = stamp(ctx.env); row.LastLoginAt = ''; ctx.db.append('Admins', row); }
    audit(ctx, ex ? 'edit-admin' : 'add-admin', u, d.Role); return { ok: 1 };
  } };
  H.changePassword = { auth: 'viewer', fn: function (ctx, p) {
    var a = ctx.db.all('Admins').filter(function (x) { return x.Username === ctx.user.u; })[0];
    if (hashSecret(String(p.current || ''), a.Salt) !== a.PwHash) bad('รหัสผ่านปัจจุบันไม่ถูกต้อง');
    checkPassword(p.next); var salt = String(ctx.env.uuid());
    ctx.db.update('Admins', 'Username', a.Username, { Salt: salt, PwHash: hashSecret(p.next, salt) }); audit(ctx, 'change-password', a.Username, ''); return { ok: 1 };
  } };
  H.listAudit = { auth: 'viewer', fn: function (ctx, p) {
    var rows = ctx.db.all('Audit').reverse(), size = 60, page = Math.max(1, num(p.page) || 1);
    return { total: rows.length, rows: rows.slice((page - 1) * size, page * size) };
  } };
  H.listInquiries = { auth: 'viewer', fn: function (ctx) { return ctx.db.all('Inquiries').sort(function (a, b) { return String(b.CreatedAt).localeCompare(String(a.CreatedAt)); }); } };
  H.replyInquiry = { auth: 'editor', fn: function (ctx, p) {
    var ok = ctx.db.update('Inquiries', 'InquiryID', p.id, { Status: p.close ? 'closed' : 'answered', Reply: str(p.reply, 1500), RepliedBy: ctx.user.name, RepliedAt: stamp(ctx.env) });
    if (!ok) bad('ไม่พบข้อความ', 'not_found'); audit(ctx, 'reply-inquiry', p.id, ''); return { ok: 1 };
  } };

  /* ------------------------------------------------------------------ */
  function handle(action, payload, token, env, db) {
    try {
      var h = H[action]; if (!h) bad('ไม่พบคำสั่ง', 'not_found');
      var ctx = { db: db, env: env, user: null, actor: '' };
      if (h.auth) ctx.user = authenticate(ctx, token, h.auth);
      return { ok: true, data: h.fn(ctx, payload || {}, token) };
    } catch (e) {
      if (e instanceof AppError) return { ok: false, error: e.message, code: e.code };
      if (env && env.log) env.log(e);
      return { ok: false, error: 'เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง', code: 'server' };
    }
  }

  return {
    VERSION: VERSION, NOTICE_VERSION: NOTICE_VERSION, SCHEMA: SCHEMA, GROUPS: GROUPS, GROUP_LABEL: GROUP_LABEL, GROUP_FLAG: GROUP_FLAG,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS, DEFAULT_PROJECTS: DEFAULT_PROJECTS, METRIC_INFO: METRIC_INFO,
    handle: handle, sha256: sha256, hashSecret: hashSecret, checkPassword: checkPassword, settingsMap: settingsMap,
    evalRow: evalRow, summarize: summarize, periodRange: periodRange, aggregate: aggregate, primaryUnit: primaryUnit, emptyTotals: emptyTotals,
    truthy: truthy, splitList: splitList, num: num, stamp: stamp, newId: newId
  };
})();
