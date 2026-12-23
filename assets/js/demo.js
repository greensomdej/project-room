/* เซิร์ฟเวอร์จำลอง (โหมดสาธิต) — เก็บข้อมูลใน localStorage ของเบราว์เซอร์ ใช้ Core.js ตัวเดียวกับของจริง */
(function (w) {
  'use strict';
  var VER = 'v10', PFX = 'envdemo.' + VER + '.';

  function LocalDb() { this.mem = {}; }
  LocalDb.prototype.load = function (t) {
    if (this.mem[t]) return this.mem[t];
    var s = null; try { s = localStorage.getItem(PFX + t); } catch (e) { /* ignore */ }
    return (this.mem[t] = s ? JSON.parse(s) : []);
  };
  LocalDb.prototype.save = function (t) { try { localStorage.setItem(PFX + t, JSON.stringify(this.mem[t])); } catch (e) { /* เต็ม */ } };
  LocalDb.prototype.all = function (t) { return this.load(t).map(function (r) { return Object.assign({}, r); }); };
  LocalDb.prototype.append = function (t, o) { this.load(t).push(Object.assign({}, o)); this.save(t); };
  LocalDb.prototype.update = function (t, k, v, patch) { var hit = false; this.load(t).forEach(function (r) { if (String(r[k]) === String(v)) { Object.assign(r, patch); hit = true; } }); if (hit) this.save(t); return hit; };
  LocalDb.prototype.appendMany = function (t, list) { var a = this.load(t); list.forEach(function (o) { a.push(Object.assign({}, o)); }); this.save(t); };
  LocalDb.prototype.updateMany = function (t, k, patches) { var n = 0; this.load(t).forEach(function (r) { var p = patches[String(r[k])]; if (p) { Object.assign(r, p); n++; } }); if (n) this.save(t); return n; };
  LocalDb.prototype.remove = function (t, k, v) { var a = this.load(t), n = a.length; this.mem[t] = a.filter(function (r) { return String(r[k]) !== String(v); }); this.save(t); return this.mem[t].length < n; };
  LocalDb.prototype.replace = function (t, rows) { this.mem[t] = rows.map(function (r) { return Object.assign({}, r); }); this.save(t); };

  var db = new LocalDb(), memCache = {}, rates = {};
  var env = {
    now: function () { return new Date(); },
    uuid: function () { return (w.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }); },
    cacheGet: function () { return null; }, cachePut: function () { }, cacheDel: function () { },
    sessionGet: function (t) { try { var s = JSON.parse(localStorage.getItem(PFX + 'sess') || '{}')[t]; return s && s.exp > Date.now() ? s.v : null; } catch (e) { return null; } },
    sessionPut: function (t, v, sec) { var all = {}; try { all = JSON.parse(localStorage.getItem(PFX + 'sess') || '{}'); } catch (e) { /* */ } all[t] = { v: v, exp: Date.now() + sec * 1000 }; localStorage.setItem(PFX + 'sess', JSON.stringify(all)); },
    sessionDel: function (t) { try { var all = JSON.parse(localStorage.getItem(PFX + 'sess') || '{}'); delete all[t]; localStorage.setItem(PFX + 'sess', JSON.stringify(all)); } catch (e) { /* */ } },
    rate: function (k, max, sec) { var now = Date.now(), r = rates[k]; if (!r || r.exp < now) r = rates[k] = { n: 0, exp: now + sec * 1000 }; if (r.n >= max) return false; r.n++; return true; },
    log: function (e) { console.error(e); }
  };

  /* ---------------------------- ข้อมูลตัวอย่าง ---------------------------- */
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function seed() {
    var R = rng(20260), rnd = function (a, b) { return a + R() * (b - a); }, ri = function (a, b) { return Math.round(rnd(a, b)); }, pick = function (a) { return a[Math.floor(R() * a.length)]; };
    var t = Core.stamp(env), now = new Date(Date.now() + 7 * 3600e3), CY = now.getUTCFullYear(), CM = now.getUTCMonth() + 1;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; }, n = 0;
    var P = Core.DEFAULT_PROJECTS.map(function (p, i) { var o = Object.assign({ Co2PerUnit: 0, Categories: '', AutoApprove: '', SortOrder: i + 1, UpdatedAt: t, UpdatedBy: 'ระบบ' }, p); return o; });
    P.forEach(function (p) { if (p.Metric === 'food' || p.Metric === 'leaf') { p.LogPinSalt = 'demo-log-salt'; p.LogPinHash = Core.hashSecret('135790', 'demo-log-salt'); } });   // PIN บันทึกการหมักตัวอย่าง: 135790
    db.replace('Projects', P);
    db.replace('Settings', Core.DEFAULT_SETTINGS.map(function (d) { return { Key: d.Key, Value: d.Value, Label: d.Label, Unit: d.Unit || '', Group: d.Group, Note: d.Note || '' }; }));
    var DN = ['ฝ่ายบริหารงานทั่วไป', 'ฝ่ายโภชนาการ', 'ฝ่ายการเงินและบัญชี', 'ฝ่ายทรัพยากรบุคคล', 'ฝ่ายเทคโนโลยีสารสนเทศ', 'ฝ่ายการพยาบาล', 'ฝ่ายผู้ป่วยนอก', 'ฝ่ายยาและเวชภัณฑ์', 'ฝ่ายรังสีวิทยา', 'ฝ่ายเวชศาสตร์ชันสูตร',
      'หน่วยอุบัติเหตุและฉุกเฉิน ER', 'ฝ่ายเวชสารสนเทศ (สถิติ)', 'ฝ่ายบริหารงานพัสดุและจัดซื้อ', 'หน่วยซ่อมบำรุง ฝ่ายอาคารฯ', 'ฝ่ายพัฒนาคุณภาพและบริหารความเสี่ยง', 'ฝ่ายทันตกรรม', 'หอผู้ป่วยสามัญอายุรกรรมชาย 2 (22C)', 'ฝ่ายสื่อสารองค์กรและเวชนิทัศน์', 'ฝ่ายเวชกรรมฟื้นฟู', 'ศูนย์ประกันสังคม'];
    var depts = DN.map(function (d, i) { return { DepartmentID: 'D-DEMO' + pad(i + 1), DepartmentName: d, PinHash: '', PinSalt: '', IsActive: 1, SortOrder: i + 1, Email: '', UpdatedAt: t }; });
    var pinSalt = 'demo-salt'; depts[0].PinSalt = pinSalt; depts[0].PinHash = Core.hashSecret('246810', pinSalt);   // หน่วยงานแรกตั้ง PIN ตัวอย่าง: 246810
    db.replace('Departments', depts);

    var recs = [];
    function add(pk, kind, y, m, d, type, ref, name, dept, o) {
      recs.push({ RecordID: 'R-S' + (++n).toString(36).toUpperCase().padStart(5, '0'), ProjectKey: pk, Kind: kind, Date: y + '-' + pad(m) + '-' + pad(d), Year: y, Month: m, SubmitterType: type, SubmitterRef: ref, SubmitterName: name, DeptName: dept || '',
        Item: o.item || '', Category: o.cat || '', Qty: o.qty, Unit: o.unit, Qty2: o.qty2 || 0, Amount: o.amount || 0, Note: o.note || '', Status: o.status || 'approved', Source: 'demo', ReviewedBy: 'งานสิ่งแวดล้อม', ReviewedAt: y + '-' + pad(m) + '-' + pad(d) + ' 10:00:00', CreatedAt: y + '-' + pad(m) + '-' + pad(d) + ' 09:' + pad(ri(0, 59)) + ':00', UpdatedAt: t });
    }
    var sales = [], sn = 0;
    function sale(pk, y, m, d, buyer, qty, unit, unsell, price) {
      var id = 'S' + (++sn); var amt = Math.round(qty * price * 100) / 100, shop = /ร้าน|บริษัท|โทนเนอร์/.test(buyer);
      sales.push({ SaleID: 'SALE-' + id, ProjectKey: pk, SaleDate: y + '-' + pad(m) + '-' + pad(d), BuyerName: buyer, BuyerType: shop ? 'shop' : 'person', Address: shop ? '99 หมู่ 1 ต.ทุ่งสุขลา อ.ศรีราชา จ.ชลบุรี (ตัวอย่าง)' : '', Phone: '', Qty: qty, Unit: unit, QtyUnsellable: unsell, UnitPrice: price, Amount: amt, Note: '', CreatedBy: 'ระบบ', CreatedAt: t });
      if (amt > 0) { add(pk, 'revenue', y, m, d, 'dept', 'admin', 'ผู้ดูแลระบบ', '', { qty: qty, unit: unit, amount: amt, item: 'จำหน่าย' }); recs[recs.length - 1].RecordID = 'SALE-' + id; recs[recs.length - 1].Source = 'sale'; }
    }
    var cats = Core.splitList(P.filter(function (p) { return p.ProjectKey === 'nextgen'; })[0].Categories), shareCats = Core.splitList(P.filter(function (p) { return p.ProjectKey === 'share'; })[0].Categories);
    for (var y = CY - 2; y <= CY; y++) {
      var last = y === CY ? CM : 12;
      for (var m = 1; m <= last; m++) {
        var grow = 1 + (y - (CY - 2)) * .35 + m / 40;
        depts.slice(0, 14).forEach(function (d, di) { if (y === CY - 2 && di > 6) return; if (R() < .12) return; add('paperless', 'collect', y, m, 1, 'dept', d.DepartmentID, d.DepartmentName, d.DepartmentName, { qty: Math.round(rnd(25, 150) * grow * (1 - di / 30)), qty2: ri(8, 40), unit: 'แผ่น' }); });
        for (var k = 0; k < ri(2, 5); k++) { var dd = pick(depts); add('nextgen', 'collect', y, m, ri(1, 27), 'dept', dd.DepartmentID, dd.DepartmentName, dd.DepartmentName, { qty: Math.round(rnd(12, 110) * grow), unit: 'แผ่น', cat: pick(cats) }); }
        for (k = 0; k < ri(1, 3); k++) { var dc = pick(depts); add('cartridge', 'collect', y, m, ri(1, 27), 'dept', dc.DepartmentID, dc.DepartmentName, dc.DepartmentName, { qty: ri(6, 55), unit: 'ตลับ' }); }
        if (m % 3 === 0) sale('cartridge', y, m, 28, pick(['ร้าน BB.Toner', 'TJ โทนเนอร์', 'นางสาวพิริญาพร บัวลา', 'นายจันทร์เพ็ญ ทะเที่ยง']), ri(80, 160), 'ตลับ', ri(0, 6), ri(18, 34));
        if (y >= CY - 1) { add('kitchen', 'collect', y, m, ri(3, 25), 'dept', depts[1].DepartmentID, depts[1].DepartmentName, depts[1].DepartmentName, { qty: ri(2, 9), unit: 'ปี๊บ' }); sale('kitchen', y, m, 26, 'บริษัท บีเอสจีเอฟ จำกัด', ri(100, 180), 'ลิตร', 0, 24.62); }
        if (y === CY && m >= 6 && m % 2 === 0) sale('frytofly', y, m, 27, 'บริษัท บีเอสจีเอฟ จำกัด', ri(80, 150), 'ลิตร', 0, 24.62);
        if (m <= 3 || m >= 11) add('calendar', 'collect', y, m, ri(3, 25), pick(['staff', 'dept', 'public']), 'legacy', 'ผู้บริจาค', '', { qty: Math.round(rnd(3, 28) * 10) / 10, unit: 'กก.' });
      }
    }
    /* ---- ทอดไม่ทิ้ง: ผู้ร่วมโครงการ (รับแกลลอนเปล่า / ส่งคืน) ---- */
    [['5011111', 'เสาวนีย์ มีสุข', 14, 12], ['5022222', 'นางสาวพิริญาพร บัวลา', 9, 8], ['5033333', 'เยาวรัตน์ ไชยวาน', 6, 4], ['5044444', 'ธีราลักษณ์ ฐิติวรารักษ์', 5, 3], ['5055555', 'นายสมศักดิ์ ใจดี', 4, 3], ['5066666', 'เพียงใจ หะวะนิช', 3, 2], ['5077777', 'คุณวิภา แสงทอง', 2, 2], ['5088888', 'ภูวนัย แก้วกันไถ', 2, 1], ['5099999', 'สกาวรัตน์ กรบงกชมาศ', 1, 1], ['5100000', 'กัลยา ทองดี', 3, 0]].forEach(function (x) {
      var mo = Math.min(CM, 6 + ri(0, 4));
      add('frytofly', 'issue', CY, mo, ri(1, 20), 'staff', x[0], x[1], '', { qty: x[2], unit: 'แกลลอน' });
      if (x[3] > 0) { var a = Math.ceil(x[3] / 2); add('frytofly', 'collect', CY, Math.min(CM, mo + 1), ri(1, 20), 'staff', x[0], x[1], '', { qty: a, unit: 'แกลลอน' }); if (x[3] - a > 0) add('frytofly', 'collect', CY, Math.min(CM, mo + 2), ri(1, 20), 'staff', x[0], x[1], '', { qty: x[3] - a, unit: 'แกลลอน' }); }
    });
    /* ---- คลังแบ่งปัน ---- */
    var shItems = [], shLedger = [], ln = 0, todayIso = now.toISOString().slice(0, 10);
    [['หมึก HP 80A', 'หมึกพิมพ์/ตลับหมึก', 'กล่อง', 1, 5170, []], ['ลวดเย็บกระดาษ M8-5M', 'ลวดเย็บ/เสียบกระดาษ', 'กล่อง', 5, 112, [[2, 6]]], ['เทปใสแกน 3 นิ้ว', 'อื่นๆ', 'ม้วน', 10, 36.5, [[1, 6], [4, 2]]], ['ปากกาเคมี 2 หัว สีดำ', 'เครื่องเขียน', 'ด้าม', 6, 45, [[7, 4]]], ['ถังขยะมีฝาปิด 10 ลิตร', 'อื่นๆ', 'ถัง', 4, 320, [[14, 2], [3, 3]]], ['กระดาษ A4 70 แกรม', 'กระดาษ/แบบฟอร์ม', 'รีม', 18, 112, [[5, 10], [10, 5], [16, 4]]], ['หมึกเติม HP GT-52 สีแดง', 'หมึกพิมพ์/ตลับหมึก', 'ขวด', 3, 145, [[8, 2]]]].forEach(function (x, ii) {
      var outs = x[5], total = x[3] + outs.reduce(function (a, o) { return a + o[1]; }, 0), id = 'SHI-DEMO' + (ii + 1);
      shItems.push({ ItemID: id, Name: x[0], Category: x[1], Unit: x[2], Qty: x[3], UnitValue: x[4], Note: '', IsActive: 1, CheckedAt: t, UpdatedAt: t });
      shLedger.push({ LogID: 'SL-S' + (++ln), Date: Core.addDays(todayIso, -60), ItemID: id, ItemName: x[0], Type: 'in', Qty: total, Unit: x[2], UnitValue: x[4], DeptName: pick(depts).DepartmentName, Ref: '', Note: 'รับเข้าจากข้อเสนอแบ่งปัน', By: 'งานสิ่งแวดล้อม', CreatedAt: t });
      outs.forEach(function (o, oi) {
        var dp = depts[(ii * 3 + oi * 5 + 2) % depts.length].DepartmentName, dd = Core.addDays(todayIso, -o[0] * 3), lid = 'SL-S' + (++ln);
        shLedger.push({ LogID: lid, Date: dd, ItemID: id, ItemName: x[0], Type: 'out', Qty: o[1], Unit: x[2], UnitValue: x[4], DeptName: dp, Ref: '', Note: 'เบิกโดยผู้ดูแล', By: 'งานสิ่งแวดล้อม', CreatedAt: t });
        add('share', 'collect', Number(dd.slice(0, 4)), Number(dd.slice(5, 7)), Number(dd.slice(8, 10)), 'dept', 'stock', dp, dp, { qty: o[1], unit: x[2], amount: o[1] * x[4], cat: x[1], item: x[0] }); recs[recs.length - 1].RecordID = 'SH-' + lid; recs[recs.length - 1].Source = 'stock';
      });
    });
    db.replace('ShareItems', shItems); db.replace('ShareLedger', shLedger);
    /* ---- รอบหมัก EM / ปุ๋ย ---- */
    var batches = [], checks = [], usage = [], cn = 0;
    function batch(id, pk, no, status, startOff, kg, cont, size, actual, harvOff, inputs) {
      var isEM = pk === 'em', start = Core.addDays(todayIso, startOff), pct = isEM ? 60 : 40;
      var b = { BatchID: id, ProjectKey: pk, BatchNo: no, Status: status, StartDate: start, InputKg: kg, Inputs: inputs || '', Containers: cont, ContainerSize: size, Location: isEM ? 'ลานหลังโรงครัว' : 'หลังลานจอดรถข้างเรือนปทุมยากร', Stage1Days: 7, Stage2Days: 15, ReadyDays: 45, CheckEvery: 7, YieldPercent: pct,
        ExpectedYield: status === 'planned' ? 0 : (isEM ? cont * size * pct / 100 : kg * pct / 100), YieldUnit: isEM ? 'ลิตร' : 'กก.', ActualYield: actual || 0, HarvestDate: harvOff != null ? Core.addDays(todayIso, harvOff) : '', HarvestNote: actual ? 'เก็บเกี่ยวตามกำหนด' : '', Note: '', CreatedBy: 'งานสิ่งแวดล้อม', CreatedAt: t, UpdatedAt: t };
      batches.push(b);
      if (status === 'fermenting' || status === 'harvested') { var dd = start; add(pk, 'collect', Number(dd.slice(0, 4)), Number(dd.slice(5, 7)), Number(dd.slice(8, 10)), 'staff', 'batch', 'ทีมงานสิ่งแวดล้อม', 'งานสิ่งแวดล้อม', { qty: kg, qty2: cont, unit: 'กก.', item: 'รอบหมักที่ ' + no }); recs[recs.length - 1].RecordID = 'BATCH-' + id; recs[recs.length - 1].Source = 'batch'; }
      if (status === 'fermenting' || status === 'harvested') for (var k = 1; k <= 6; k++) { var cd = Core.addDays(start, k * 7); if (cd > todayIso || (status === 'harvested' && cd > b.HarvestDate)) break; checks.push({ CheckID: 'CK-S' + (++cn), BatchID: id, CheckDate: cd, Reading: isEM ? Math.round((4.2 - k * 0.12) * 10) / 10 : 48 + ri(0, 14) - k * 2, ReadingType: isEM ? 'ph' : 'temp', Smell: k < 3 ? 'กลิ่นหอมหมัก' : 'กลิ่นเปรี้ยวอ่อน', Appearance: k < 3 ? 'มีเส้นใยขาว' : 'สีเข้ม เนื้อร่วน', Action: k === 2 ? (isEM ? 'เติมน้ำ' : 'กลับกอง') : '', Note: '', By: 'งานสิ่งแวดล้อม', CreatedAt: t, Temp: isEM ? '' : 46 + ri(0, 14) - k * 2, Moisture: isEM ? '' : (k < 4 ? 'เหมาะสม' : 'ค่อนข้างแห้ง'), Source: 'admin' }); }
    }
    batch('BT-DEMO-E1', 'em', 1, 'harvested', -110, 600, 30, 200, 3300, -62, 'ผักผลไม้ 600 กก. · กากน้ำตาล 60 กก.');
    batch('BT-DEMO-E2', 'em', 2, 'fermenting', -32, 480, 20, 200, 0, null, 'เศษอาหาร 300 · ผักผลไม้ 150 · เนื้อสัตว์ 30 กก.');
    batch('BT-DEMO-E3', 'em', 3, 'planned', 18, 0, 0, 200, 0, null);
    batch('BT-DEMO-E4', 'em', 4, 'planned', 48, 0, 0, 200, 0, null);
    batch('BT-DEMO-C1', 'compost', 1, 'harvested', -130, 2500, 4, 0, 1180, -82, 'ใบแห้ง 1500 · หญ้าสด 800 · กิ่ง 200 กก.');
    batch('BT-DEMO-C2', 'compost', 2, 'fermenting', -52, 1800, 3, 0, 0, null, 'ใบแห้ง 1100 · หญ้าสด 600 · กิ่ง 100 กก.');
    batch('BT-DEMO-C3', 'compost', 3, 'planned', 9, 0, 0, 0, 0, null);
    usage.push({ UsageID: 'US-S1', BatchID: 'BT-DEMO-E1', UsageDate: Core.addDays(todayIso, -40), Qty: 150, Unit: 'ลิตร', Place: 'สวนหย่อมหน้าอาคาร', Purpose: 'รดต้นไม้/ดับกลิ่นท่อระบายน้ำ', Note: '', By: 'งานสิ่งแวดล้อม', CreatedAt: t }, { UsageID: 'US-S2', BatchID: 'BT-DEMO-C1', UsageDate: Core.addDays(todayIso, -50), Qty: 300, Unit: 'กก.', Place: 'แปลงปลูกต้นไม้ในโรงพยาบาล', Purpose: 'ปรับปรุงดิน', Note: '', By: 'งานสิ่งแวดล้อม', CreatedAt: t });
    db.replace('Batches', batches); db.replace('BatchChecks', checks); db.replace('BatchUsage', usage); db.replace('Sales', sales);
    var pn = [['paperless', 'dept', 'D-DEMO05', 'ฝ่ายเทคโนโลยีสารสนเทศ', 'ฝ่ายเทคโนโลยีสารสนเทศ', 540, 'แผ่น', 58], ['frytofly', 'staff', '5611203', 'เจ้าหน้าที่ (ตัวอย่าง)', '', 3, 'แกลลอน', 0], ['calendar', 'public', 'M-DEMO1', 'ประชาชน (ตัวอย่าง)', '', 6.5, 'กก.', 0], ['cartridge', 'dept', 'D-DEMO07', 'ฝ่ายผู้ป่วยนอก', 'ฝ่ายผู้ป่วยนอก', 24, 'ตลับ', 0], ['nextgen', 'staff', '5498811', 'เจ้าหน้าที่ (ตัวอย่าง)', 'ฝ่ายการเงินและบัญชี', 260, 'แผ่น', 0]];
    pn.forEach(function (x, i) { add(x[0], 'collect', CY, CM, Math.min(2 + i, 28), x[1], x[2], x[3], x[4], { qty: x[5], unit: x[6], qty2: x[7], status: 'pending', cat: x[0] === 'nextgen' ? cats[1] : '' }); });
    db.replace('Records', recs);

    var tg = [];
    [['paperless', 1200], ['nextgen', 300], ['cartridge', 120], ['frytofly', 12], ['kitchen', 150], ['calendar', 12], ['share', 12], ['em', 500], ['compost', 400]].forEach(function (x) { for (var mm = 1; mm <= 12; mm++) tg.push({ TargetKey: x[0] + '|' + CY + '|' + mm, ProjectKey: x[0], Year: CY, Month: mm, Value: x[1], UpdatedBy: 'ระบบ', UpdatedAt: t }); });
    tg = tg.filter(function (x) { return x.ProjectKey !== 'frytofly' && x.ProjectKey !== 'kitchen'; });   // ตัวอย่างเป้ารายปี (Month 0 = ค่าเดียว ÷ 12)
    [['frytofly', CY, 144], ['kitchen', CY, 1800], ['paperless', CY - 1, 9000], ['cartridge', CY - 1, 1200], ['nextgen', CY - 1, 2400]].forEach(function (x) { tg.push({ TargetKey: x[0] + '|' + x[1] + '|0', ProjectKey: x[0], Year: x[1], Month: 0, Value: x[2], UpdatedBy: 'ระบบ', UpdatedAt: t }); });
    db.replace('Targets', tg);
    db.replace('DeptTargets', depts.slice(0, 12).map(function (d, i) { return { TargetKey: 'paperless|' + d.DepartmentID + '|' + CY, ProjectKey: 'paperless', DepartmentID: d.DepartmentID, DeptName: d.DepartmentName, Year: CY, Value: i % 3 === 0 ? 1800 : 1200, UpdatedBy: 'ระบบ', UpdatedAt: t }; }));   // เว้น 2 หน่วยงานที่รายงานแต่ยังไม่มีเป้า

    var salt = 'demo-admin-salt';
    db.replace('Admins', [{ Username: w.APP_CONFIG.DEMO_ADMIN.username, DisplayName: 'ผู้ดูแลระบบ (สาธิต)', PwHash: Core.hashSecret(w.APP_CONFIG.DEMO_ADMIN.password, salt), Salt: salt, Role: 'owner', IsActive: 1, CreatedAt: t, LastLoginAt: '' }]);
    db.replace('Members', [
      { MemberID: 'M-DEMO0001', Type: 'public', Name: 'สมชาย ใจดี', Org: '', Phone: '0812345678', Email: '', Projects: 'frytofly,calendar', Status: 'approved', MemberCode: 'P-DEMO01', ConsentAt: t, NoticeVersion: Core.NOTICE_VERSION, CreatedAt: t, ReviewedBy: 'งานสิ่งแวดล้อม', ReviewedAt: t, Note: '' },
      { MemberID: 'M-DEMO0002', Type: 'company', Name: 'คุณวิชัย ประสานงาน', Org: 'บริษัท กรีนไซเคิล จำกัด', Phone: '0898765432', Email: 'contact@example.com', Projects: 'cartridge,calendar', Status: 'approved', MemberCode: 'C-DEMO01', ConsentAt: t, NoticeVersion: Core.NOTICE_VERSION, CreatedAt: t, ReviewedBy: 'งานสิ่งแวดล้อม', ReviewedAt: t, Note: '' },
      { MemberID: 'M-DEMO0003', Type: 'public', Name: 'วนิดา รักษ์โลก', Org: '', Phone: '0861112233', Email: '', Projects: 'frytofly', Status: 'pending', MemberCode: '', ConsentAt: t, NoticeVersion: Core.NOTICE_VERSION, CreatedAt: t, ReviewedBy: '', ReviewedAt: '', Note: '' }]);

    var D = function (y, m, d) { return y + '-' + pad(m) + '-' + pad(d); };
    var ini = [
      ['โครงการ Solar Rooftop ขนาด 1.5 MW', 'พลังงาน', 'ฝ่ายบริหารอาคารสถานที่และสิ่งแวดล้อม', 'delayed', 0, 'อยู่ระหว่างจัดทำใบความเห็นขอเสนอโครงการติดตั้ง Solar System และนำเสนอผู้บริหาร', '', 2025, ['กำลังผลิตที่ติดตั้งแล้ว (ตัวอย่าง)', 'kWp', 0, 1500, 0]],
      ['นำน้ำเสียที่ผ่านการบำบัดแล้วตามมาตรฐานมาใช้ประโยชน์', 'การจัดการน้ำ', 'ฝ่ายบริหารอาคารสถานที่และสิ่งแวดล้อม', 'ongoing', 50, 'ติดตั้งระบบก๊อกน้ำรอบเขตเพื่อรดน้ำต้นไม้ กลุ่มที่ 1 แล้วเสร็จ ดำเนินการกลุ่มที่ 2 ต่อ', '', 2025, ['จุดก๊อกน้ำที่ติดตั้งแล้ว (ตัวอย่าง)', 'จุด', 0, 20, 10]],
      ['นำน้ำมาใช้ประโยชน์ภายในอาคารศรีสวรินทิรานุสรณ์ ๑๕๐ ปี', 'การจัดการน้ำ', 'ศูนย์บริหารงานกายภาพอาคารพิเศษ', 'delayed', 10, 'อยู่ระหว่างจัดทำ TOR และเสนออนุมัติ', '', 2025],
      ['ปุ๋ยหมักชีวภาพจากใบไม้และหญ้า - บ่อที่ 1', 'การจัดการขยะ', 'ฝ่ายบริหารอาคารสถานที่และสิ่งแวดล้อม', 'done', 100, 'นำปุ๋ยไปใช้กับต้นไม้ภายในโรงพยาบาลแล้ว', '', 2025],
      ['โครงการ "ทอดไม่ทิ้ง"', 'การจัดการขยะ', 'ฝ่ายบริหารงานทั่วไป', 'ongoing', 30, 'นัดผู้รับซื้อเข้าเก็บน้ำมันใช้แล้วเป็นรอบ ๆ เพื่อส่งแปรรูปเป็น SAF', 'frytofly', 2026],
      ['โครงการ Paperless (ลดการใช้กระดาษ)', 'การจัดการทรัพยากร', 'ฝ่ายบริหารงานทั่วไป', 'ongoing', 85, 'หน่วยงานร่วมบันทึกข้อมูลการลดกระดาษทุกเดือน', 'paperless', 2026],
      ['โครงการตลับหมึกเก่าเราขอ', 'การจัดการขยะ', 'คณะอนุกรรมการด้านการจัดการพลังงานฯ', 'ongoing', 100, 'รวบรวมตลับหมึกจากทุกหน่วยงานและจำหน่ายต่อเนื่อง', 'cartridge', 2026],
      ['โครงการคัดแยก แบ่งปัน', 'การจัดการทรัพยากร', 'ฝ่ายบริหารงานทั่วไป', 'ongoing', 91, 'แบ่งปันวัสดุสำนักงานระหว่างหน่วยงาน ลดการจัดซื้อใหม่', 'share', 2026],
      ['โครงการ "จากครัวสู่ท้องฟ้า"', 'การจัดการขยะ', 'ฝ่ายโภชนาการ', 'ongoing', 30, 'ส่งน้ำมันทอดจากครัวเป็นรอบ ๆ ให้ผู้รับซื้อ', 'kitchen', 2026],
      ['โครงการปฏิทินเก่าเราขอ', 'การจัดการขยะ', 'ฝ่ายบริหารงานทั่วไป', 'ongoing', 5, 'รับบริจาคปฏิทินเพื่อจัดทำสื่ออักษรเบรลล์', 'calendar', 2026],
      ['โครงการน้ำยา EM จากเศษอาหาร', 'การจัดการขยะ', 'ฝ่ายบริหารงานทั่วไป', 'ongoing', 91, 'หมักเศษอาหารเป็นน้ำยา EM ตามรอบการหมัก', 'em', 2026],
      ['โครงการปุ๋ยหมักจากขยะใบไม้', 'การจัดการขยะ', 'ฝ่ายบริหารงานทั่วไป', 'ongoing', 91, 'หมักใบไม้และเศษหญ้าเป็นปุ๋ยตามรอบ 7/15/45 วัน', 'compost', 2026]
    ];
    var ids = []; db.replace('Initiatives', ini.map(function (x, i) { var id = 'PRJ-DEMO' + pad(i + 1); ids.push(id); return { InitiativeID: id, Name: x[0], Category: x[1], Department: x[2], Owner: '', StartDate: D(x[7], 1, 1), TargetDate: D(CY + 1, 12, 31), Status: x[3], Progress: x[4], Description: x[5], Stage: x[3] === 'done' ? 'เสร็จสมบูรณ์' : 'ดำเนินการ', LinkedKey: x[6], IsArchived: 0, SortOrder: i + 1, CreatedAt: t, UpdatedAt: t, ProgressMode: x[8] ? 'kpi' : 'manual', KpiName: x[8] ? x[8][0] : '', KpiUnit: x[8] ? x[8][1] : '', KpiBaseline: x[8] ? x[8][2] : 0, KpiTarget: x[8] ? x[8][3] : 0, KpiActual: x[8] ? x[8][4] : 0 }; }));
    db.replace('InitiativeLogs', ini.map(function (x, i) { return { LogID: 'LOG-DEMO' + pad(i + 1), InitiativeID: ids[i], LogDate: D(CY, Math.max(1, CM - 1), 15), StatusText: x[5], Status: x[3], Progress: x[4], RecordedBy: 'งานสิ่งแวดล้อม', CreatedAt: t, IsDeleted: 0, Actual: x[8] ? String(x[8][4]) : '' }; }).concat(ini.map(function (x, i) { return x[7] >= CY ? null : { LogID: 'LOG-DEMO-A' + pad(i + 1), InitiativeID: ids[i], LogDate: D(CY - 1, 6, 15), StatusText: 'เริ่มดำเนินการตามแผน (ข้อมูลตัวอย่าง)', Status: 'ongoing', Progress: Math.round(x[4] * .4), RecordedBy: 'งานสิ่งแวดล้อม', CreatedAt: t, IsDeleted: 0, Actual: x[8] ? String(x[8][4] * .4) : '' }; }).filter(Boolean)));
    db.replace('Requests', [{ RequestID: 'RQ-DEMO0001', ProjectKey: 'em', Group: 'staff', RequesterRef: '5511223', Name: 'เจ้าหน้าที่ (ตัวอย่าง)', Org: '', Phone: '0811111111', Email: '', Qty: 5, Unit: 'ลิตร', Purpose: 'ดับกลิ่นห้องน้ำ', Place: 'อาคารสำนักงาน', WantedDate: '', Note: '', Status: 'pending', ConfirmedQty: 0, AdminNote: '', AdminBy: '', AdminAt: '', CreatedAt: t }, { RequestID: 'RQ-DEMO0002', ProjectKey: 'compost', Group: 'dept', RequesterRef: 'D-DEMO14', Name: 'หน่วยซ่อมบำรุง ฝ่ายอาคารฯ', Org: 'หน่วยซ่อมบำรุง ฝ่ายอาคารฯ', Phone: '0822222222', Email: '', Qty: 20, Unit: 'กก.', Purpose: 'ใส่ต้นไม้หน้าอาคาร', Place: '', WantedDate: '', Note: '', Status: 'received', ConfirmedQty: 20, BatchID: 'BT-DEMO-C1', AdminNote: 'รับแล้ว', AdminBy: 'งานสิ่งแวดล้อม', AdminAt: t, CreatedAt: t }]);
    db.append('Requests', { RequestID: 'RQ-DEMO0003', ProjectKey: 'share', Group: 'dept', RequesterRef: 'D-DEMO07', Name: 'ฝ่ายผู้ป่วยนอก', Org: 'ฝ่ายผู้ป่วยนอก', Phone: '0833334444', Email: '', Qty: 2, Unit: 'รีม', Purpose: 'ใช้พิมพ์แบบฟอร์มผู้ป่วย', Place: 'ห้องตรวจ OPD', WantedDate: '', Note: '', Status: 'pending', ConfirmedQty: 0, AdminNote: '', AdminBy: '', AdminAt: '', CreatedAt: t, ItemID: 'SHI-DEMO6', BatchID: '' });
    db.replace('Inquiries', [{ InquiryID: 'Q-DEMO0001', CreatedAt: t, Name: 'คุณตัวอย่าง', Contact: 'demo@example.com', Topic: 'ทอดไม่ทิ้ง', Question: 'ต้องนำน้ำมันไปส่งที่จุดไหน และรับแกลลอนได้ที่ใด', Status: 'open', Reply: '', RepliedBy: '', RepliedAt: '' }]);
    db.replace('Audit', [{ Time: t, Actor: 'ระบบ', Action: 'seed', Target: 'demo', Detail: 'สร้างข้อมูลตัวอย่าง' }]);
    localStorage.setItem(PFX + 'seeded', '1');
  }

  w.DemoServer = {
    PIN_DEMO: '246810', LOG_PIN_DEMO: '135790',
    reset: function () { Object.keys(localStorage).filter(function (k) { return k.indexOf('envdemo.') === 0; }).forEach(function (k) { localStorage.removeItem(k); }); db.mem = {}; },
    call: function (action, payload, token) {
      try { if (!localStorage.getItem(PFX + 'seeded')) seed(); } catch (e) { return Promise.resolve({ ok: false, error: 'เบราว์เซอร์ไม่อนุญาตให้เก็บข้อมูลสาธิต' }); }
      var r = Core.handle(action, payload, token, env, db);
      return new Promise(function (res) { setTimeout(function () { res(r); }, 120); });
    }
  };
})(window);
