/**
 * Migration.js — นำเข้าข้อมูลจากระบบเดิม (ไฟล์ "ระบบติดตามโครงการสิ่งแวดล้อม.xlsx" ที่อัปโหลดเป็น Google Sheets)
 *
 * ขั้นตอน
 *  1) อัปโหลดไฟล์ xlsx ขึ้น Google Drive → เปิดด้วย Google Sheets → "บันทึกเป็น Google ชีต"
 *  2) คัดลอก ID ของชีต (ส่วนระหว่าง /d/ และ /edit ใน URL)
 *  3) Apps Script → Project Settings → Script Properties → เพิ่ม LEGACY_SPREADSHEET_ID = <ID นั้น>
 *  4) รัน setupSystem() แล้วรัน migrateFromLegacy() — รันซ้ำได้ ระบบจะไม่นำเข้าข้อมูลซ้ำ
 *
 * ข้อมูลที่ "ไม่ย้าย" โดยตั้งใจ (ดูเหตุผลใน DEPLOY.md)
 *  - PortalUsers (รหัสผ่าน/ข้อมูลส่วนบุคคลของผู้ใช้ ~1,000 คน), PortalVisits, PortalAudit
 *  - PIN ของหน่วยงาน (ระบบเดิมใช้ PIN ค่าเริ่มต้นร่วมกันทุกหน่วยงาน — ให้ออก PIN ใหม่จากหน้า Admin)
 *  - ProductRequests, ProjectPhotos, ExecutiveDecks, Buyers
 */

var LEGACY_TARGET_KEY_ = { ftf: 'frytofly' };
var LEGACY_LINK_ = { 'PRJ-FTF-LINK': 'frytofly', 'PRJ-KITCHEN-LINK': 'kitchen', 'PRJ-PAPERLESS-LINK': 'paperless', 'PRJ-CARTRIDGE-LINK': 'cartridge',
  'PRJ-CALENDAR-LINK': 'calendar', 'PRJ-SHARE-LINK': 'share', 'PRJ-EM-LINK': 'em', 'PRJ-COMPOST-LINK': 'compost' };
var LEGACY_SETTING_KEY_ = { WeightPerUnitKg: 'CartridgeWeightPerUnitKg', DisposalCostPerKg: 'CartridgeDisposalCostPerKg', InquiryEmail: 'ContactEmail' };

function migrateFromLegacy() {
  var legacyId = PropertiesService.getScriptProperties().getProperty('LEGACY_SPREADSHEET_ID');
  if (!legacyId) throw new Error('ยังไม่ได้ตั้ง Script Property: LEGACY_SPREADSHEET_ID');
  var lg = SpreadsheetApp.openById(legacyId), db = new SheetsDb_(getSpreadsheet_()), now = Core.stamp(env_()), report = {};

  function rows(name) {
    var sh = lg.getSheetByName(name); if (!sh || sh.getLastRow() < 2) return [];
    var v = sh.getDataRange().getValues(), h = v[0], out = [];
    for (var i = 1; i < v.length; i++) { var o = {}, any = false; for (var c = 0; c < h.length; c++) { o[h[c]] = v[i][c]; if (v[i][c] !== '') any = true; } if (any) out.push(o); }
    return out;
  }
  function dstr(v) {
    if (v instanceof Date) return Utilities.formatDate(v, TZ_, 'yyyy-MM-dd');
    if (typeof v === 'number' && v > 20000) return Utilities.formatDate(new Date(Math.round((v - 25569) * 86400000)), TZ_, 'yyyy-MM-dd');
    return /^\d{4}-\d{2}-\d{2}/.test(String(v)) ? String(v).slice(0, 10) : '';
  }
  function tstr(v) { return v instanceof Date ? Utilities.formatDate(v, TZ_, 'yyyy-MM-dd HH:mm:ss') : (dstr(v) ? dstr(v) + ' 00:00:00' : now); }
  var n = function (v) { return Number(v) || 0; };
  function status(v) { v = String(v || ''); return v === 'ไม่อนุมัติ' ? 'rejected' : 'approved'; }

  /* 1) หน่วยงาน */
  var deptByName = {}, haveD = {};
  db.all('Departments').forEach(function (d) { haveD[d.DepartmentName] = d; deptByName[d.DepartmentName] = d.DepartmentID; });
  var newDepts = [];
  rows('DepartmentDirectory').forEach(function (d, i) {
    var nm = String(d.DepartmentName || '').trim(); if (!nm || haveD[nm]) return;
    var o = { DepartmentID: 'D-' + Utilities.getUuid().replace(/-/g, '').slice(0, 8).toUpperCase(), DepartmentName: nm, PinHash: '', PinSalt: '', IsActive: d.IsActive === '' ? 1 : n(d.IsActive), SortOrder: n(d.SortOrder) || i + 1, Email: '', UpdatedAt: now };
    haveD[nm] = o; deptByName[nm] = o.DepartmentID; newDepts.push(o);
  });
  db.appendMany('Departments', newDepts); report.departments = newDepts.length;

  /* 2) ค่าตั้งต้น GHG */
  var known = {}; Core.DEFAULT_SETTINGS.forEach(function (d) { known[d.Key] = d; });
  var cur = {}; db.all('Settings').forEach(function (s) { cur[s.Key] = 1; });
  var setCount = 0;
  rows('EnvironmentalSettings').concat(rows('CartridgeSettings')).forEach(function (r) {
    var k = LEGACY_SETTING_KEY_[r.Key] || r.Key, d = known[k]; if (!d || r.Value === '' || r.Value == null) return;
    var v = d.t === 'n' ? n(r.Value) : String(r.Value);
    if (cur[k]) db.update('Settings', 'Key', k, { Value: v }); else { db.append('Settings', { Key: k, Value: v, Label: d.Label, Unit: d.Unit || '', Group: d.Group, Note: d.Note || '' }); cur[k] = 1; }
    setCount++;
  });
  report.settings = setCount;

  /* 3) เป้าหมาย */
  var tg = db.all('Targets'), tgKeys = {}; tg.forEach(function (t) { tgKeys[t.TargetKey] = 1; });
  var newT = [];
  rows('ProjectTargets').forEach(function (t) {
    var pk = LEGACY_TARGET_KEY_[t.ProjectKey] || t.ProjectKey, key = pk + '|' + n(t.Year) + '|' + n(t.Month);
    if (tgKeys[key] || !n(t.Month)) return; tgKeys[key] = 1;
    newT.push({ TargetKey: key, ProjectKey: pk, Year: n(t.Year), Month: n(t.Month), Value: n(t.TargetValue), UpdatedBy: 'นำเข้า', UpdatedAt: now });
  });
  db.appendMany('Targets', newT); report.targets = newT.length;

  /* 4) บันทึกข้อมูลโครงการ → Records */
  // ล้างรายการรายได้/รอบหมักที่นำเข้าไว้ด้วยวิธีเก่า (จะสร้างใหม่ผ่านตารางรอบจำหน่าย/รอบหมักแทน กันนับซ้ำ)
  var legacyBatchIds = {};
  rows('EMBatches').concat(rows('CompostBatches')).forEach(function (b) { legacyBatchIds[b.BatchID] = 1; });
  db.all('Records').forEach(function (r) {
    var id = String(r.RecordID);
    if (/^L-(CS|FTFS|KITR)-/.test(id)) db.remove('Records', 'RecordID', id);
  });
  rows('EMDailyLogs').concat(rows('CompostDailyLogs')).forEach(function (l) { if (legacyBatchIds[l.BatchID]) { db.remove('Records', 'RecordID', 'L-EM-' + l.LogID); db.remove('Records', 'RecordID', 'L-CP-' + l.LogID); } });
  var haveR = {}; db.all('Records').forEach(function (r) { haveR[r.RecordID] = 1; });
  var out = [];
  function rec(id, pk, kind, date, who, o) {
    if (haveR[id]) return; haveR[id] = 1;
    var y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7)); if (!y || !m) return;
    out.push({ RecordID: id, ProjectKey: pk, Kind: kind, Date: date, Year: y, Month: m, SubmitterType: who.type, SubmitterRef: who.ref || 'legacy', SubmitterName: who.name || '', DeptName: who.dept || '',
      Item: o.item || '', Category: o.cat || '', Qty: n(o.qty), Unit: o.unit || '', Qty2: n(o.qty2), Amount: n(o.amount), Note: o.note || '', Status: o.status || 'approved', Source: 'legacy',
      ReviewedBy: 'นำเข้า', ReviewedAt: now, CreatedAt: o.created || now, UpdatedAt: now });
  }
  var dept = function (nm) { return { type: 'dept', ref: deptByName[nm] || 'legacy', name: nm, dept: nm }; };

  rows('PaperlessLog').forEach(function (r) {
    var y = n(r.Year), m = n(r.Month); if (!(n(r.SheetsReduced) > 0)) return;
    rec('L-PL-' + r.LogID, 'paperless', 'collect', y + '-' + (m < 10 ? '0' : '') + m + '-01', dept(r.DepartmentName), { qty: r.SheetsReduced, qty2: r.ItemCount, unit: 'แผ่น', created: tstr(r.CreatedAt) });
  });
  rows('CartridgeContributions').forEach(function (r) {
    if (!(n(r.Quantity) > 0)) return; var sys = /^ระบบ/.test(String(r.DepartmentName));
    rec('L-CC-' + r.ContributionID, 'cartridge', 'collect', dstr(r.ContributionDate), sys ? { type: 'dept', ref: 'legacy', name: 'ข้อมูลย้อนหลัง', dept: 'ข้อมูลย้อนหลัง' } : dept(r.DepartmentName),
      { qty: r.Quantity, unit: 'ตลับ', status: status(r.VerifyStatus), note: String(r.Status || ''), created: tstr(r.CreatedAt) });
  });
  /* รอบจำหน่าย/ส่งมอบ → ตาราง Sales + รายการรายได้ (SALE-…) */
  var haveS = {}; db.all('Sales').forEach(function (s) { haveS[s.SaleID] = 1; });
  var newSales = [];
  var isShop = function (nm) { return /ร้าน|บริษัท|บจก|หจก|จำกัด|ห้างหุ้นส่วน|toner|โทนเนอร์|shop|co\.|ltd/i.test(String(nm)); };
  function sale(idKey, pk, date, buyer, qty, unit, unsell, price, amount, note, created) {
    var id = 'L-' + idKey; if (haveS[id] || !date) return; haveS[id] = 1;
    var s = { SaleID: id, ProjectKey: pk, SaleDate: date, BuyerName: String(buyer || ''), BuyerType: isShop(buyer) ? 'shop' : 'person', Address: '', Phone: '', Qty: n(qty), Unit: unit, QtyUnsellable: n(unsell),
      UnitPrice: n(price) || (n(qty) > 0 ? Math.round(n(amount) / n(qty) * 100) / 100 : 0), Amount: n(amount), Note: note || '', CreatedBy: 'นำเข้า', CreatedAt: created || now };
    newSales.push(s);
    if (s.Amount > 0) rec('SALE-' + id, pk, 'revenue', date, { type: 'dept', ref: 'admin', name: 'ผู้ดูแลระบบ', dept: '' }, { qty: s.Qty, unit: unit, amount: s.Amount, item: 'จำหน่าย', created: created });
  }
  rows('CartridgeSales').forEach(function (r) { sale(r.SaleID, 'cartridge', dstr(r.SaleDate), r.BuyerName, r.Quantity, 'ตลับ', 0, r.UnitPrice, r.Amount, String(r.Note || '').indexOf('นำเข้า') === 0 ? '' : r.Note, tstr(r.CreatedAt)); });
  rows('CartridgeContributions').forEach(function (r) {   // ตลับที่จำหน่ายไม่ได้ → รอบ "จำหน่ายไม่ได้"
    if (String(r.Status) === 'จำหน่ายไม่ได้' && n(r.Quantity) > 0 && String(r.VerifyStatus) !== 'ไม่อนุมัติ') sale('CU-' + r.ContributionID, 'cartridge', dstr(r.ContributionDate), '', 0, 'ตลับ', r.Quantity, 0, 0, 'จำหน่ายไม่ได้ (ข้อมูลย้อนหลัง)', tstr(r.CreatedAt));
  });
  rows('FryToFlyLog').forEach(function (r) {
    var act = String(r.ActionType);   // รับแกลลอนเปล่า → issue · คืนแกลลอน (ส่งน้ำมัน) → collect
    if ((act !== 'คืนแกลลอน' && act !== 'รับแกลลอน') || String(r.VerifyStatus) === 'ไม่อนุมัติ' || !(n(r.Quantity) > 0)) return;
    rec('L-FTF-' + r.LogID, 'frytofly', act === 'รับแกลลอน' ? 'issue' : 'collect', dstr(r.Timestamp), { type: 'staff', ref: String(r.StaffCode).replace(/\.0$/, ''), name: String(r.StaffName || ''), dept: '' },
      { qty: r.Quantity, unit: 'แกลลอน', status: 'approved', created: tstr(r.Timestamp) });
  });
  rows('FryToFlyShipments').forEach(function (r) { sale('FTFS-' + r.ShipmentID, 'frytofly', dstr(r.ShipmentDate), r.BuyerName, r.Liters || r.Quantity, 'ลิตร', 0, r.UnitPrice, r.Amount, r.Note, tstr(r.CreatedAt)); });
  rows('KitchenOilShipments').forEach(function (r) {
    rec('L-KIT-' + r.ShipmentID, 'kitchen', 'collect', dstr(r.ShipmentDate), dept('ฝ่ายโภชนาการ'), { qty: r.Liters || r.Quantity, unit: 'ลิตร', created: tstr(r.CreatedAt) });
    sale('KITS-' + r.ShipmentID, 'kitchen', dstr(r.ShipmentDate), r.BuyerName, r.Liters || r.Quantity, 'ลิตร', 0, r.UnitPrice, r.Amount, r.Note, tstr(r.CreatedAt));
  });
  var donor = { 'เจ้าหน้าที่': 'staff', 'หน่วยงาน': 'dept', 'ประชาชน': 'public', 'บริษัท': 'company', 'องค์กร': 'company' };
  rows('CalendarDonations').forEach(function (r) {
    if (!(n(r.WeightKg) > 0)) return; var t = donor[String(r.DonorType)] || 'staff';
    rec('L-CAL-' + r.DonationID, 'calendar', 'collect', dstr(r.DonationDate), { type: t, ref: 'legacy', name: Core.GROUP_LABEL[t], dept: '' }, { qty: r.WeightKg, unit: 'กก.', note: String(r.RoundName || ''), created: tstr(r.CreatedAt) });
  });
  rows('ShareIssues').forEach(function (r) {
    if (!(n(r.Quantity) > 0)) return;
    rec('L-SHI-' + r.IssueID, 'share', 'collect', dstr(r.IssueDate), dept(String(r.ReceiverName || 'ข้อมูลย้อนหลัง')),
      { qty: r.Quantity, unit: String(r.Unit || 'รายการ'), amount: n(r.Quantity) * n(r.UnitValue), item: String(r.ItemName || ''), cat: String(r.Category || ''), note: String(r.IssueType || ''), created: tstr(r.CreatedAt) });
  });
  rows('EMDailyLogs').forEach(function (r) {
    if (legacyBatchIds[r.BatchID]) return;   // รอบหมักจะนำเข้าจากตารางรอบ (EMBatches) แทน
    var kg = n(r.FoodKg) + n(r.FruitVegKg) + n(r.MeatKg); if (!(kg > 0)) return;
    rec('L-EM-' + r.LogID, 'em', 'collect', dstr(r.LogDate), { type: 'staff', ref: 'legacy', name: 'ทีมงานสิ่งแวดล้อม', dept: 'งานสิ่งแวดล้อม' }, { qty: kg, qty2: r.Barrels, unit: 'กก.', status: status(r.VerifyStatus), created: tstr(r.CreatedAt) });
  });
  rows('CompostDailyLogs').forEach(function (r) {
    if (legacyBatchIds[r.BatchID]) return;
    var kg = n(r.DryKg) + n(r.FreshKg) + n(r.BranchKg); if (!(kg > 0)) return;
    rec('L-CP-' + r.LogID, 'compost', 'collect', dstr(r.LogDate), { type: 'staff', ref: 'legacy', name: 'ทีมงานสิ่งแวดล้อม', dept: 'งานสิ่งแวดล้อม' }, { qty: kg, unit: 'กก.', status: status(r.VerifyStatus), created: tstr(r.CreatedAt) });
  });
  rows('Activities').forEach(function (r) {
    if (!(n(r.Sheets) > 0)) return;
    rec('L-NG-' + r.ActivityID, 'nextgen', 'collect', dstr(r.ActDate), dept(String(r.DeptName || 'ข้อมูลย้อนหลัง')), { qty: r.Sheets, unit: 'แผ่น', cat: String(r.TypeName || ''), item: String(r.Title || ''), created: tstr(r.CreatedAt) });
  });
  /* รอบหมัก EM / ปุ๋ยหมัก (+ บันทึกตรวจ + การนำไปใช้) */
  var S = Core.settingsMap(db.all('Settings')), haveB = {}; db.all('Batches').forEach(function (b) { haveB[b.BatchID] = 1; });
  var newB = [], newChk = [], newUse = [];
  var bStatus = function (s) { s = String(s || ''); return /เก็บ|เสร็จ|harvest/i.test(s) ? 'harvested' : /ยกเลิก/.test(s) ? 'cancelled' : 'fermenting'; };
  function batch(r, pk, isEM) {
    if (haveB[r.BatchID]) return; var start = dstr(r.StartDate); if (!start) return; haveB[r.BatchID] = 1;
    var pre = isEM ? 'Em' : 'Compost', st = bStatus(r.Status);
    var kg = isEM ? n(r.FoodKg) + n(r.FruitVegKg) + n(r.MeatKg) : n(r.DryKg) + n(r.FreshKg) + n(r.BranchKg);
    var cont = isEM ? n(r.BarrelCount) : n(r.PileCount), size = isEM ? (n(r.BarrelLiters) || n(S.EmDefaultBarrelLiters)) : 0, pct = n(S[pre + 'YieldPercent']);
    var inputs = isEM ? ['เศษอาหาร ' + n(r.FoodKg), 'ผักผลไม้ ' + n(r.FruitVegKg), 'เนื้อสัตว์ ' + n(r.MeatKg), 'กากน้ำตาล ' + n(r.MolassesKg)].join(' · ') + ' กก.' : ['แห้ง ' + n(r.DryKg), 'สด ' + n(r.FreshKg), 'กิ่ง ' + n(r.BranchKg)].join(' · ') + ' กก.';
    var expected = n(isEM ? r.ExpectedLiters : r.ExpectedKg) || (isEM ? cont * size * pct / 100 : kg * pct / 100);
    var b = { BatchID: String(r.BatchID), ProjectKey: pk, BatchNo: n(r.BatchNo) || (newB.length + 1), Status: st, StartDate: start, InputKg: kg, Inputs: inputs, Containers: cont, ContainerSize: size, Location: String(r.Location || ''),
      Stage1Days: n(S[pre + 'Stage1Days']), Stage2Days: n(S[pre + 'Stage2Days']), ReadyDays: n(r.ReadyDays) > 0 && n(r.ReadyDays) < 400 ? n(r.ReadyDays) : n(S[pre + 'ReadyDays']), CheckEvery: n(S[pre + 'CheckIntervalDays']), YieldPercent: pct,
      ExpectedYield: expected, YieldUnit: isEM ? 'ลิตร' : 'กก.', ActualYield: st === 'harvested' ? n(isEM ? r.YieldLiters : r.YieldKg) : 0, HarvestDate: dstr(r.HarvestDate), HarvestNote: String(r.HarvestNote || ''),
      Note: 'นำเข้าจากระบบเดิม', CreatedBy: 'นำเข้า', CreatedAt: tstr(r.CreatedAt), UpdatedAt: now };
    newB.push(b);
    if ((st === 'fermenting' || st === 'harvested') && kg > 0) rec('BATCH-' + b.BatchID, pk, 'collect', start, { type: 'staff', ref: 'batch', name: 'ทีมงานสิ่งแวดล้อม', dept: 'งานสิ่งแวดล้อม' }, { qty: kg, qty2: cont, unit: 'กก.', item: 'รอบหมักที่ ' + b.BatchNo, created: b.CreatedAt });
  }
  rows('EMBatches').forEach(function (r) { batch(r, 'em', true); });
  rows('CompostBatches').forEach(function (r) { batch(r, 'compost', false); });
  var haveC = {}; db.all('BatchChecks').forEach(function (c) { haveC[c.CheckID] = 1; });
  [['EMChecks', true], ['CompostChecks', false]].forEach(function (x) {
    rows(x[0]).forEach(function (r) {
      var id = 'L-' + r.CheckID; if (haveC[id] || !haveB[r.BatchID] || !dstr(r.CheckDate)) return; haveC[id] = 1;
      newChk.push({ CheckID: id, BatchID: String(r.BatchID), CheckDate: dstr(r.CheckDate), Reading: x[1] ? r.PH : r.TempC, ReadingType: x[1] ? 'ph' : 'temp', Smell: String(r.Smell || ''), Appearance: String(r.Appearance || ''), Action: String(r.Action || ''), Note: String(r.Note || ''), By: String(r.RecordedBy || ''), CreatedAt: tstr(r.CreatedAt) });
    });
  });
  var haveU = {}; db.all('BatchUsage').forEach(function (c) { haveU[c.UsageID] = 1; });
  [['EMUsage', 'Liters', 'ลิตร'], ['CompostUsage', 'Kg', 'กก.']].forEach(function (x) {
    rows(x[0]).forEach(function (r) {
      var id = 'L-' + r.UsageID; if (haveU[id] || !haveB[r.BatchID] || !(n(r[x[1]]) > 0)) return; haveU[id] = 1;
      newUse.push({ UsageID: id, BatchID: String(r.BatchID), UsageDate: dstr(r.UsageDate), Qty: n(r[x[1]]), Unit: x[2], Place: String(r.Place || ''), Purpose: String(r.Purpose || ''), Note: String(r.Note || ''), By: String(r.RecordedBy || ''), CreatedAt: tstr(r.CreatedAt) });
    });
  });
  db.appendMany('Batches', newB); db.appendMany('BatchChecks', newChk); db.appendMany('BatchUsage', newUse);
  report.batches = newB.length; report.batchChecks = newChk.length; report.batchUsage = newUse.length;

  db.appendMany('Sales', newSales); report.sales = newSales.length;

  /* คลังแบ่งปัน: รายการคงเหลือ + ประวัติรับเข้า/จ่ายออก */
  var itemKey = function (nm, un) { return String(nm).trim().toLowerCase() + '|' + String(un).trim(); }, itemMap = {};
  db.all('ShareItems').forEach(function (i) { itemMap[itemKey(i.Name, i.Unit)] = i; });
  var newItems = [];
  function item(nm, cat, un, qty, val, id) {
    var k = itemKey(nm, un); if (itemMap[k]) return itemMap[k];
    var it = { ItemID: id || 'SHI-' + Utilities.getUuid().replace(/-/g, '').slice(0, 8).toUpperCase(), Name: String(nm).trim(), Category: String(cat || 'อื่นๆ'), Unit: String(un || 'รายการ'), Qty: n(qty), UnitValue: n(val), Note: '', IsActive: 1, CheckedAt: '', UpdatedAt: now };
    itemMap[k] = it; newItems.push(it); return it;
  }
  rows('ShareItems').forEach(function (r) { if (n(r.IsActive) !== 0 || r.IsActive === '') item(r.ItemName, r.Category, r.Unit, r.Quantity, r.UnitValue, String(r.ItemID)); });
  var haveL = {}; db.all('ShareLedger').forEach(function (l) { haveL[l.LogID] = 1; });
  var newLedger = [];
  rows('ShareReceipts').forEach(function (r) {
    var id = 'L-' + r.ReceiptID; if (haveL[id] || !(n(r.Quantity) > 0)) return; haveL[id] = 1; var it = item(r.ItemName, r.Category, r.Unit, 0, r.UnitValue);
    newLedger.push({ LogID: id, Date: dstr(r.ReceiptDate), ItemID: it.ItemID, ItemName: it.Name, Type: 'in', Qty: n(r.Quantity), Unit: it.Unit, UnitValue: n(r.UnitValue), DeptName: String(r.SourceName || ''), Ref: '', Note: 'ข้อมูลย้อนหลัง', By: 'นำเข้า', CreatedAt: tstr(r.CreatedAt) });
  });
  rows('ShareWithdrawals').forEach(function (r) {
    var id = 'L-' + r.WithdrawalID; if (haveL[id] || !(n(r.Quantity) > 0)) return; haveL[id] = 1; var it = item(r.ItemName, r.Category, r.Unit, 0, r.UnitPrice);
    newLedger.push({ LogID: id, Date: dstr(r.WithdrawDate), ItemID: it.ItemID, ItemName: it.Name, Type: 'out', Qty: n(r.Quantity), Unit: it.Unit, UnitValue: n(r.UnitPrice), DeptName: String(r.DepartmentName || ''), Ref: '', Note: 'ข้อมูลย้อนหลัง', By: 'นำเข้า', CreatedAt: tstr(r.CreatedAt) });
  });
  db.appendMany('ShareItems', newItems); db.appendMany('ShareLedger', newLedger); report.shareItems = newItems.length; report.shareLedger = newLedger.length;

  db.appendMany('Records', out); report.records = out.length;

  /* 5) โครงการหลัก + บันทึกความคืบหน้า */
  var statusMap = { 'กำลังดำเนินการ': 'ongoing', 'ล่าช้า': 'delayed', 'เสร็จสมบูรณ์': 'done', 'เสร็จสิ้น': 'done' };
  var haveI = {}; db.all('Initiatives').forEach(function (i) { haveI[i.InitiativeID] = 1; });
  var ins = [];
  rows('Projects').forEach(function (r, i) {
    if (haveI[r.ProjectID]) return;
    ins.push({ InitiativeID: String(r.ProjectID), Name: String(r.ProjectName || ''), Category: String(r.Category || ''), Department: String(r.Department || r.ResponsibleUnit || ''), Owner: String(r.ResponsiblePerson || ''),
      StartDate: dstr(r.StartDate), TargetDate: dstr(r.TargetDate), Status: statusMap[String(r.StatusCategory)] || 'planned', Progress: n(r.Progress), Description: String(r.Description || r.CurrentStatus || '').slice(0, 1000),
      Stage: String(r.CurrentStage || ''), LinkedKey: LEGACY_LINK_[r.ProjectID] || '', IsArchived: n(r.IsArchived), SortOrder: i + 1, CreatedAt: tstr(r.CreatedAt), UpdatedAt: tstr(r.UpdatedAt) });
  });
  db.appendMany('Initiatives', ins); report.initiatives = ins.length;
  var haveL = {}; db.all('InitiativeLogs').forEach(function (l) { haveL[l.LogID] = 1; });
  var lgs = [];
  rows('Logs').forEach(function (r) {
    if (haveL[r.LogID] || n(r.IsDeleted)) return;
    lgs.push({ LogID: String(r.LogID), InitiativeID: String(r.ProjectID), LogDate: dstr(r.LogDate), StatusText: String(r.StatusText || ''), Status: statusMap[String(r.StatusCategory)] || 'ongoing', Progress: n(r.Progress),
      RecordedBy: String(r.RecordedByName || ''), CreatedAt: tstr(r.CreatedAt), IsDeleted: 0 });
  });
  db.appendMany('InitiativeLogs', lgs); report.logs = lgs.length;

  CacheService.getScriptCache().remove('c:boot:n');
  console.log('นำเข้าเสร็จ: ' + JSON.stringify(report));
  return report;
}
