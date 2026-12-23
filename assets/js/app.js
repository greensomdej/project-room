/* หน้าเว็บสาธารณะ: ภาพรวม / โครงการ / บันทึกข้อมูล / สมัครเข้าร่วม / รายงาน / โครงการหลัก / ติดต่อ */
(function (w) {
  'use strict';
  var $ = U.$, $$ = U.$$, esc = U.esc, nf = U.n, auto = U.auto;
  var S = { boot: null, period: { type: (function () { try { return localStorage.getItem('env.ptype') === 'fiscal' ? 'fiscal' : 'calendar'; } catch (e) { return 'calendar'; } })(), year: null, a: 0, b: 11, from: 0, to: 0 }, listAll: true, gran: 'month', repProject: '', iniFilter: 'all' };
  var ST = { ongoing: ['กำลังดำเนินการ', 'info'], delayed: ['ล่าช้า', 'bad'], done: ['เสร็จสมบูรณ์', 'ok'], planned: ['วางแผน', ''] };
  var GROUPS = [['staff', '🧑‍⚕️', 'เจ้าหน้าที่', 'ใช้รหัสพนักงาน'], ['dept', '🏥', 'หน่วยงาน', 'รายงานของหน่วย'], ['public', '🙋', 'ประชาชน', 'สมัครสมาชิกก่อน'], ['company', '🏢', 'บริษัท/องค์กร', 'สมัครสมาชิกก่อน']];

  /* ------------------------------- ข้อมูล ------------------------------- */
  var P = function () { return S.boot.projects; };
  var proj = function (k) { return P().filter(function (p) { return p.ProjectKey === k; })[0]; };
  var sett = function () { return S.boot.settings; };
  var isOn = Core.truthy;
  var SA = function (fn) { return U.Src.attr(fn); };
  /** สร้างคำอธิบายแบบ lazy: SPEC(หัวข้อ, ค่า, [ขั้นตอน html], ตาราง html | ฟังก์ชัน, [หมายเหตุ]) */
  function SPEC(title, value, steps, table, notes) { return function () { return { title: title, value: value, steps: steps || [], table: typeof table === 'function' ? table() : table, notes: notes || [] }; }; }
  /** ตารางรายการแบ่งปัน (กระดาษเป็นรีม) ที่นับเป็น "แผ่น" ในช่วงที่เลือก + รายการอื่นที่ไม่นับ */
  function sharePaperTbl() {
    var sp = P().filter(function (p) { return p.Metric === 'share'; })[0]; if (!sp) return '';
    var r = range(), sheets = Number(sett().SharePaperSheetsPerReam) || 500, by = {}, other = {};
    S.boot.agg.forEach(function (a) {
      if (a.ProjectKey !== sp.ProjectKey || a.Kind === 'revenue' || a.Kind === 'issue' || a.Kind === 'offer') return;
      var ym = a.Year * 100 + a.Month; if (ym < r.from || ym > r.to) return;
      var isPaper = /กระดาษ/.test(a.Category || '') && a.Unit === 'รีม', k = (a.Category || '(ไม่ระบุหมวด)') + '|' + a.Unit, t = isPaper ? by : other, e = t[k] || (t[k] = { cat: a.Category || '(ไม่ระบุหมวด)', unit: a.Unit, qty: 0, n: 0 }); e.qty += a.Qty; e.n += a.Count;
    });
    var rows = Object.keys(by).map(function (k) { return by[k]; }), oth = Object.keys(other).map(function (k) { return other[k]; });
    var tot = rows.reduce(function (a, e) { return a + e.qty * sheets; }, 0);
    return '<h4 style="margin:1.2rem 0 .2rem">รายละเอียดกระดาษจากโครงการ "' + esc(sp.Label) + '"</h4><p class="small muted" style="margin:0">นับเฉพาะรายการที่<b>หมวดมีคำว่า "กระดาษ" และหน่วยเป็น "รีม"</b> → จำนวนรีม × ' + nf(sheets) + ' แผ่น/รีม</p>' +
      (rows.length ? Trace.table(['หมวด', 'รายการ', 'จำนวน (รีม)', '× แผ่น/รีม', '= แผ่น'], rows.map(function (e) { return [esc(e.cat), nf(e.n), nf(e.qty, e.qty % 1 ? 1 : 0), nf(sheets), nf(e.qty * sheets)]; }), ['รวม', '', nf(rows.reduce(function (a, e) { return a + e.qty; }, 0), 1), '', nf(tot)]) : '<p class="muted">ไม่มีรายการกระดาษเป็นรีมในช่วงนี้</p>') +
      (oth.length ? '<p class="small muted" style="margin:.8rem 0 .2rem">รายการแบ่งปันอื่นที่<b>ไม่นับเป็นแผ่น</b> (ไม่ใช่กระดาษหรือไม่ได้นับเป็นรีม — ไปคิดเป็นมูลค่าที่ประหยัดแทน):</p>' + Trace.table(['หมวด', 'รายการ', 'จำนวน', 'หน่วย'], oth.map(function (e) { return [esc(e.cat), nf(e.n), nf(e.qty, e.qty % 1 ? 1 : 0), esc(e.unit)]; })) : '');
  }
  var ONLY ='ใช้เฉพาะรายการที่ผู้ดูแลระบบอนุมัติ/บันทึกแล้ว';
  function nowBkk() { var d = U.todayBkk(); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, iso: d.toISOString().slice(0, 10) }; }
  /* ช่วงเวลาที่เลือก (ใช้ร่วมกันทุกหน้า): type calendar/fiscal = ปี year ตั้งแต่เดือนที่ a ถึง b ของปีนั้น (0–11) · custom = from–to (yyyymm) ข้ามปีได้ */
  var MAX_MONTHS = 60;
  function fyStart() { return Number(sett().FiscalStartMonth) || 10; }
  function curYm() { var n = nowBkk(); return n.y * 100 + n.m; }
  function yearFrom() { return Core.periodRange(S.period.type, S.period.year, fyStart()).from; }
  function range() {
    var p = S.period; if (p.type === 'custom') return { from: p.from, to: p.to };
    var f = yearFrom(); return { from: Core.ymAdd(f, p.a), to: Core.ymAdd(f, p.b) };
  }
  /** วันแรก–วันสุดท้ายของช่วง (yyyy-mm-dd) */
  function rangeDays() { var r = range(); return { from: Core.ymFirstDay(r.from), to: Core.ymLastDay(r.to) }; }
  function inRange(date) { var r = range(), v = Core.ymOf(date); return v >= r.from && v <= r.to; }
  function hasNow() { var r = range(), c = curYm(); return c >= r.from && c <= r.to; }
  function sum(opt) { return Core.summarize(S.boot.agg, P(), sett(), Object.assign({}, range(), opt || {})); }
  function years() {
    var c = nowBkk().y, lo = c, hi = S.period.type === 'calendar' ? c : c + 1;
    S.boot.agg.forEach(function (r) { if (r.Year < lo) lo = r.Year; if (r.Year > hi) hi = r.Year; });
    var out = []; for (var y = hi; y >= lo; y--) out.push(y); return out;
  }
  function monthsOfRange() { var r = range(); return Core.monthsBetween(r.from, r.to); }
  function mLabels(months) { return months.map(function (x) { return S.period.type === 'custom' && months.length > 1 ? U.ym(x.y, x.m) : U.MSHORT[x.m - 1]; }); }
  function periodLabel() {
    var p = S.period, r = range(), full = p.a === 0 && p.b === 11, t = U.rangeText(r.from, r.to);
    if (p.type === 'fiscal') return 'ปีงบประมาณ ' + U.be(p.year) + (full ? ' (' + t + ')' : ' ช่วง ' + t);
    return p.type === 'calendar' && full ? 'ปี พ.ศ. ' + U.be(p.year) : t;
  }
  /** ชื่อช่วงสำหรับตั้งชื่อไฟล์ เช่น 256901-256906 */
  function periodSlug() { var r = range(); return (r.from + 54300) + '-' + (r.to + 54300); }

  /* ---- เทียบกับช่วงเดียวกันของปีก่อน ---- */
  /** ผลรวมช่วงก่อน (ตัดที่เดือนปัจจุบันให้จำนวนเดือนเท่ากัน) · null = เทียบไม่ได้/ไม่มีข้อมูล */
  function prevSum(opt, projects) {
    var pr = Core.previousRange(range(), curYm()); if (!pr) return null;
    var s = Core.summarize(S.boot.agg, projects || P(), sett(), Object.assign({}, opt || {}, pr.prev)); if (!s.total.n) return null;
    s.label = U.rangeText(pr.prev.from, pr.prev.to); s.curLabel = U.rangeText(pr.cur.from, pr.cur.to); s.partial = pr.cur.to === curYm(); return s;
  }
  /** ร้อยละที่เปลี่ยนไป → {cls, text} · ช่วงก่อนเป็น 0 คิดร้อยละไม่ได้ */
  function delta(cur, prev) {
    cur = Number(cur) || 0; prev = Number(prev) || 0;
    if (!(prev > 0)) return cur > 0 ? { cls: '', text: 'ช่วงก่อนไม่มีข้อมูล' } : null;
    var v = Math.round((cur - prev) / prev * 1000) / 10;
    return { cls: v > 0 ? 'up' : v < 0 ? 'down' : '', text: v > 0 ? '▲ เพิ่มขึ้น ' + nf(v, 1) + '%' : v < 0 ? '▼ ลดลง ' + nf(-v, 1) + '%' : 'เท่ากับช่วงก่อน' };
  }
  /** บรรทัดเปรียบเทียบใต้ตัวเลข — ps = ผล prevSum · fn(ps) = ค่าของช่วงก่อน */
  function deltaLine(cur, ps, fn) {
    if (!ps) return ''; var pv = Number(fn(ps)) || 0, d = delta(cur, pv); if (!d) return '';
    return '<div class="delta ' + d.cls + '" title="' + esc('เทียบ ' + ps.curLabel + ' กับ ' + ps.label + ' (' + auto(pv) + ')') + '">' + d.text + '</div>';
  }
  function cmpNote(ps) { return ps ? 'เทียบผล ' + ps.curLabel + ' กับ ' + ps.label + (ps.partial ? ' (เดือนปัจจุบันยังไม่ครบเดือน)' : '') : ''; }
  /** ตารางเปรียบเทียบรายโครงการ */
  function cmpTable(list, s, ps) {
    if (!ps) return '';
    var cell = function (d) { return '<td class="r">' + (d ? '<span class="delta ' + d.cls + '">' + d.text + '</span>' : '-') + '</td>'; };
    return '<div class="card" style="margin-top:1.1rem"><h3 style="margin:0">เปรียบเทียบกับช่วงเดียวกันของปีก่อน</h3><p class="small muted" style="margin:.2rem 0 .8rem">' + cmpNote(ps) + '</p><div class="tbl-wrap"><table class="tbl"><thead><tr><th>โครงการ</th><th class="r">ช่วงนี้</th><th class="r">ช่วงก่อน</th><th class="r">เปลี่ยนแปลง</th><th class="r">kgCO₂e ช่วงนี้</th><th class="r">kgCO₂e ช่วงก่อน</th><th class="r">เปลี่ยนแปลง</th></tr></thead><tbody>' +
      list.map(function (p) { var a = s.byProject[p.ProjectKey], b = ps.byProject[p.ProjectKey], u = ' <small class="muted">' + esc(unitOf(p)) + '</small>'; return '<tr><td>' + esc(p.Emoji + ' ' + p.Label) + '</td><td class="r num">' + auto(a.q) + u + '</td><td class="r num">' + auto(b.q) + u + '</td>' + cell(delta(a.q, b.q)) + '<td class="r num">' + auto(a.co2) + '</td><td class="r num">' + auto(b.co2) + '</td>' + cell(delta(a.co2, b.co2)) + '</tr>'; }).join('') +
      '</tbody><tfoot><tr><td>รวม</td><td></td><td></td><td></td><td class="r num">' + auto(s.total.co2) + '</td><td class="r num">' + auto(ps.total.co2) + '</td>' + cell(delta(s.total.co2, ps.total.co2)) + '</tr></tfoot></table></div></div>';
  }

  /** ผลรายปีทุกปีที่มีข้อมูล: จัดกลุ่มตามชนิดปีที่เลือก และใช้เฉพาะเดือนที่เลือกของแต่ละปี → {s, ys, label(y), months(y), note} */
  function yearly(opt) {
    var p = S.period, fy = p.type === 'fiscal', part = p.type !== 'custom' && !(p.a === 0 && p.b === 11), ms = null, r = range();
    if (part) { ms = {}; monthsOfRange().forEach(function (x) { ms[x.m] = 1; }); }
    var s = Core.summarize(S.boot.agg, P(), sett(), Object.assign({ yearStart: fy ? fyStart() : 0, months: ms }, opt || {}));
    return { s: s, ys: Object.keys(s.byYear).map(Number).sort(function (a, b) { return a - b; }),
      label: function (y) { return (fy ? 'ปีงบฯ ' : 'พ.ศ. ') + U.be(y); },
      months: function (y) { var f = Core.periodRange(fy ? 'fiscal' : 'calendar', y, fyStart()); return Core.monthsBetween(f.from, f.to).filter(function (x) { return !ms || ms[x.m]; }); },
      note: (fy ? 'ปีงบประมาณ' : 'ปี พ.ศ.') + (part ? ' · เฉพาะเดือน ' + U.MSHORT[r.from % 100 - 1] + (r.from === r.to ? '' : ' – ' + U.MSHORT[r.to % 100 - 1]) + ' ของทุกปี' : '') };
  }

  /* ---- โครงการหลัก ณ สิ้นช่วงที่เลือก ---- */
  function iniSnap(i) { var d = rangeDays(); return U.Ini.snap(i, d.from, d.to); }
  function iniSnaps() { return S.boot.initiatives.filter(function (i) { return !Number(i.IsArchived); }).map(iniSnap).filter(function (x) { return x.active; }); }
  function iniAsOf() { var d = rangeDays().to; return d < nowBkk().iso ? 'สถานะ ณ ' + U.dateTH(d) : 'สถานะปัจจุบัน'; }
  function targetOf(key, months) {
    return Core.targetSum(S.boot.targets, key, months);   // เป้ารายเดือน หรือ เป้ารายปี ÷ 12
  }
  function unitOf(p) { return Core.primaryUnit(p); }
  function formula(p) {
    var s = sett();
    return ({
      oil: 'จำนวนแกลลอน × ' + s.FtfLitersPerGallon + ' ลิตร/แกลลอน × ' + s.FtfCo2PerLiterKg + ' kgCO₂e/ลิตร',
      kitchen: 'ลิตร (1 ปี๊บ = ' + s.KitchenLitersPerCan + ' ลิตร) × ' + s.KitchenCo2PerLiterKg + ' kgCO₂e/ลิตร',
      cartridge: 'จำนวนตลับ × ' + s.CartridgeWeightPerUnitKg + ' กก./ตลับ × ' + s.CartridgeCo2PerKg + ' kgCO₂e/กก.',
      paper: 'จำนวนแผ่น (1 รีม = ' + s.SharePaperSheetsPerReam + ' แผ่น) × ' + s.PaperCo2PerSheetKg + ' kgCO₂e/แผ่น',
      calendar: 'น้ำหนัก (กก.) × ' + s.CalendarCo2PerKg + ' kgCO₂e/กก.',
      share: 'เฉพาะกระดาษที่แบ่งปันเป็นรีม: แผ่น × ' + s.PaperCo2PerSheetKg + ' kgCO₂e/แผ่น (วัสดุอื่นแสดงมูลค่าที่ประหยัดได้)',
      food: s.EmCo2PerKgFood > 0 ? 'น้ำหนักเศษอาหาร (กก.) × ' + s.EmCo2PerKgFood + ' kgCO₂e/กก.' : 'แสดงปริมาณขยะที่จัดการ — ยังไม่ได้กำหนดค่า kgCO₂e',
      leaf: s.CompostCo2PerKg > 0 ? 'น้ำหนักใบไม้ (กก.) × ' + s.CompostCo2PerKg + ' kgCO₂e/กก.' : 'แสดงปริมาณขยะที่จัดการ — ยังไม่ได้กำหนดค่า kgCO₂e',
      generic: 'ปริมาณ × ' + (p.Co2PerUnit || 0) + ' kgCO₂e/หน่วย'
    })[p.Metric];
  }
  function keyFigure(p, t) {
    var u = unitOf(p), main = '<span class="num" data-to="' + t.q + '" data-d="' + (t.q < 100 && t.q % 1 ? 1 : 0) + '">0</span><small>' + esc(u) + '</small>', sub = '';
    if (p.Metric === 'oil') sub = nf(t.liters, 0) + ' ลิตร'; else if (p.Metric === 'cartridge') sub = nf(t.kg, 0) + ' กก.';
    else if (p.Metric === 'share') sub = 'มูลค่า ' + nf(t.baht, 0) + ' บาท'; else if (p.Metric === 'paper') sub = nf(t.trees, 2) + ' ต้นไม้';
    else if (p.Metric === 'calendar') sub = nf(t.trees, 2) + ' ต้นไม้';
    return { main: main, sub: sub };
  }
  function cardIcon(p) { return '<span aria-hidden="true">' + esc(p.Emoji) + '</span>'; }
  function audChips(p) { return GROUPS.filter(function (g) { return isOn(p['For' + { staff: 'Staff', dept: 'Dept', 'public': 'Public', company: 'Company' }[g[0]]]); }).map(function (g) { return '<span class="chip">' + g[1] + ' ' + g[2] + '</span>'; }).join(' '); }

  /** ช่วงสำเร็จรูปภายในปี: [ค่า a-b, ชื่อ] */
  function presets() {
    var f = yearFrom(), n = Core.ymCount(f, curYm()) - 1, sp = function (a, b) { return ' (' + U.MSHORT[Core.ymAdd(f, a) % 100 - 1] + '–' + U.MSHORT[Core.ymAdd(f, b) % 100 - 1] + ')'; };
    var out = [['0-11', 'ทั้งปี' + sp(0, 11)]]; if (n >= 0 && n < 11) out.push(['0-' + n, 'ต้นปีถึงเดือนนี้' + (n ? sp(0, n) : '')]);
    [0, 3, 6, 9].forEach(function (a, i) { out.push([a + '-' + (a + 2), 'ไตรมาส ' + (i + 1) + sp(a, a + 2)]); });
    return out.concat([['0-5', 'ครึ่งปีแรก' + sp(0, 5)], ['6-11', 'ครึ่งปีหลัง' + sp(6, 11)]]);
  }
  /** ตัวเลือกช่วงเวลา · opt.list = ใช้กับตารางผู้ดูแล (มีตัวเลือก "ทุกช่วงเวลา") · opt.cls = class เพิ่ม */
  function periodBar(opt) {
    opt = opt || {}; var p = S.period, all = opt.list && S.listAll, r = range(), f = p.type === 'custom' ? 0 : yearFrom();
    var o = function (v, t, on) { return '<option value="' + v + '"' + (on ? ' selected' : '') + '>' + t + '</option>'; };
    var s = function (id, label, html) { return '<select class="input" id="' + id + '" aria-label="' + label + '">' + html + '</select>'; };
    var h = '<div class="' + (opt.cls || 'toolbar no-print') + ' per">' + s('pt', 'ชนิดช่วงเวลา', (opt.list ? o('all', 'ทุกช่วงเวลา', all) : '') + o('calendar', 'ปี พ.ศ. (ม.ค.–ธ.ค.)', !all && p.type === 'calendar') + o('fiscal', 'ปีงบประมาณ', !all && p.type === 'fiscal') + o('custom', 'กำหนดเอง (ข้ามปีได้)', !all && p.type === 'custom'));
    if (all) return h + '</div>';
    if (p.type === 'custom') {
      var ys = years(); [r.from, r.to].forEach(function (v) { var y = Math.floor(v / 100); if (ys.indexOf(y) < 0) ys.push(y); }); ys.sort(function (a, b) { return b - a; });
      var pair = function (n, v) { return s('pm' + n, n === 1 ? 'ตั้งแต่เดือน' : 'ถึงเดือน', U.MONTHS.map(function (m, i) { return o(i + 1, m, i + 1 === v % 100); }).join('')) + s('py' + n, n === 1 ? 'ตั้งแต่ปี' : 'ถึงปี', ys.map(function (y) { return o(y, U.be(y), y === Math.floor(v / 100)); }).join('')); };
      return h + '<span class="per-t">ตั้งแต่</span>' + pair(1, r.from) + '<span class="per-t">ถึง</span>' + pair(2, r.to) + '</div>';
    }
    var cur = p.a + '-' + p.b, hit = false, ps = presets().map(function (x) { var on = !hit && x[0] === cur; if (on) hit = true; return o(x[0], x[1], on); }).join('');
    var mo = function (sel) { return Core.monthsBetween(f, Core.ymAdd(f, 11)).map(function (x, i) { return o(i, U.MONTHS[x.m - 1] + ' ' + U.be(x.y), i === sel); }).join(''); };
    return h + s('py', 'ปี', years().concat(years().indexOf(p.year) < 0 ? [p.year] : []).map(function (y) { return o(y, 'พ.ศ. ' + U.be(y), y === p.year); }).join('')) + s('pq', 'ช่วงสำเร็จรูป', (hit ? '' : o('', 'กำหนดเดือนเอง', true)) + ps) +
      '<span class="per-t">ตั้งแต่</span>' + s('pa', 'ตั้งแต่เดือน', mo(p.a)) + '<span class="per-t">ถึง</span>' + s('pb', 'ถึงเดือน', mo(p.b)) + '</div>';
  }
  /** เปลี่ยนช่วงเวลาตามตัวเลือกที่ผู้ใช้แตะ · คืน false ถ้าไม่ใช่ตัวเลือกช่วงเวลา */
  function changePeriod(id, v, isList) {
    var p = S.period, r = range(), c = nowBkk();
    if (id === 'pt') {
      if (isList) S.listAll = v === 'all';   // ตารางผู้ดูแลเริ่มที่ "ทุกช่วงเวลา" เสมอ จนกว่าจะเลือกช่วงที่ตารางเอง (งานค้างจะได้ไม่ถูกซ่อน)
      if (v === 'all' || v === p.type) return true;
      if (v === 'custom') { p.from = r.from; p.to = r.to; }
      else if (p.type === 'custom') p.year = Math.floor(r.to / 100) + (v === 'fiscal' && fyStart() > 1 && r.to % 100 >= fyStart() ? 1 : 0);
      p.type = v; if (v !== 'custom') { p.a = 0; p.b = 11; if (years().indexOf(p.year) < 0) p.year = Math.min(p.year, c.y); try { localStorage.setItem('env.ptype', v); } catch (x) { /* */ } }
    }
    else if (id === 'py') p.year = Number(v);
    else if (id === 'pq') { if (v) { p.a = Number(v.split('-')[0]); p.b = Number(v.split('-')[1]); } }
    else if (id === 'pa') { p.a = Number(v); if (p.b < p.a) p.b = p.a; }
    else if (id === 'pb') { p.b = Number(v); if (p.a > p.b) p.a = p.b; }
    else if (/^p[my][12]$/.test(id)) {
      var k = id.charAt(2) === '1' ? 'from' : 'to', o = k === 'from' ? 'to' : 'from', y = Math.floor(p[k] / 100), m = p[k] % 100;
      p[k] = id.charAt(1) === 'm' ? y * 100 + Number(v) : Number(v) * 100 + m;
      if (p.from > p.to) p[o] = p[k];
      if (Core.ymCount(p.from, p.to) > MAX_MONTHS) { p[o] = Core.ymAdd(p[k], k === 'from' ? MAX_MONTHS - 1 : 1 - MAX_MONTHS); U.toast('เลือกช่วงได้ไม่เกิน ' + MAX_MONTHS / 12 + ' ปี ระบบปรับอีกด้านให้แล้ว', 'warn'); }
    }
    else return false;
    return true;
  }

  /* ------------------------------- หน้าแรก ------------------------------- */
  function kpi(ico, color, label, valueHtml, unit, src, extra) {
    return '<div class="kpi reveal tilt"' + (src ? U.Src.attr(src) : '') + ' style="--c:' + color + '"><div class="ico" aria-hidden="true">' + ico + '</div><div class="v">' + valueHtml + (unit ? '<span class="u">' + unit + '</span>' : '') + '</div><div class="l">' + label + '</div>' + (extra || '') + '</div>';
  }
  function viewHome() {
    var ps = prevSum(), dl = function (v, fn) { return deltaLine(v, ps, fn); };
    var s = sum(), set = sett(), c = U.co2(s.total.co2), trees = s.total.co2 / (set.Co2AbsorbedPerTreeKgYear || 20), cart = s.byProject.cartridge ? s.byProject.cartridge.q : 0;
    var value = s.total.baht + s.total.saved, months = monthsOfRange(), pl = periodLabel(), SA = U.Src.attr;
    var withCo2 = P().filter(function (p) { return s.byProject[p.ProjectKey].co2 > 0; });
    var chart = Charts.bars({ labels: mLabels(months), stacked: true, unit: 'kgCO₂e', label: 'ก๊าซเรือนกระจกที่ลดได้รายเดือน',
      src: function (i) { return U.Src.add(function () { return Trace.co2Spec({ title: 'ก๊าซเรือนกระจกที่ลดได้ · ' + Trace.month(months[i].y, months[i].m), bucket: Trace.mb(s, months[i].y, months[i].m), projects: P(), set: set, period: Trace.month(months[i].y, months[i].m) }); }); },
      series: withCo2.map(function (p) { return { name: p.Label, color: p.Color, values: months.map(function (x) { var b = s.byMonth[x.y + '-' + x.m]; return b && b.byProject[p.ProjectKey] ? b.byProject[p.ProjectKey].co2 : 0; }) }; }) });
    var donut = Charts.donut(withCo2.map(function (p) { return { label: p.Label, value: s.byProject[p.ProjectKey].co2, color: p.Color, src: U.Src.add(function () { return Trace.sliceSpec({ p: p, t: s.byProject[p.ProjectKey], total: s.total.co2, set: set, period: pl }); }) }; }), { big: c.t, small: c.u });
    var leg = withCo2.map(function (p) { return '<span><i style="background:' + p.Color + '"></i>' + esc(p.Label) + '</span>'; }).join('');
    var cards = P().map(function (p) {
      var t = s.byProject[p.ProjectKey], g = goalStats(p, months, s), kf = keyFigure(p, t);
      var qs = function () { return Trace.qtySpec({ p: p, t: t, s: s, set: set, months: months, period: pl }); }, rs = ringTrace(p, g, s, months);
      return '<a class="pcard tilt reveal" href="#/project/' + p.ProjectKey + '" style="--c:' + p.Color + '"><span class="glow"></span><div class="row"><div class="em">' + cardIcon(p) + '</div>' + (g && g.pct != null ? Charts.ring(g.pct, p.Color, 56, U.Src.add(rs)) : (isOn(p.IsOpen) ? '<span class="chip ok">เปิดรับข้อมูล</span>' : '<span class="chip">แสดงผลอย่างเดียว</span>')) + '</div>' +
        '<h3>' + esc(p.Label) + '</h3><div class="tag">' + esc(p.Tagline) + '</div><div class="fig"' + SA(qs) + '>' + kf.main + '</div><div class="small muted">' + (kf.sub || '&nbsp;') + (t.co2 > 0 ? ' · ลด ' + U.co2(t.co2).t + ' ' + U.co2(t.co2).u : '') + '</div>' + goalLine(p, g) + '<div>' + audChips(p) + '</div></a>';
    }).join('');
    var aud = GROUPS.map(function (g) {
      var steps = { staff: ['ใช้รหัสพนักงานและชื่อ-สกุล', 'เลือกโครงการและกรอกปริมาณ', 'ผู้ดูแลระบบตรวจสอบและอนุมัติ'], dept: ['เลือกหน่วยงานของท่าน (ใส่ PIN หากมี)', 'รายงานรายเดือนหรือรายครั้ง', 'ผู้ดูแลระบบตรวจสอบและอนุมัติ'], 'public': ['สมัครเข้าร่วมโครงการ', 'รับรหัสสมาชิกหลังอนุมัติ', 'บันทึกการบริจาค/ร่วมกิจกรรม'], company: ['สมัครในนามบริษัท/องค์กร', 'รับรหัสสมาชิกหลังอนุมัติ', 'บันทึกการส่งมอบ/ร่วมกิจกรรม'] }[g[0]];
      var join = g[0] === 'public' || g[0] === 'company';
      return '<div class="card aud tilt reveal"><div class="ico">' + g[1] + '</div><h3>' + g[2] + '</h3><ol>' + steps.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol><a class="btn ' + (join ? '' : 'primary') + ' sm" href="#/' + (join ? 'join?g=' : 'submit?g=') + g[0] + '">' + (join ? 'สมัครเข้าร่วม' : 'บันทึกข้อมูล') + '</a></div>';
    }).join('');
    var feed = S.boot.recent.slice(0, 7).map(function (r) {
      var p = proj(r.ProjectKey); if (!p) return '';
      return '<li><div class="dot">' + esc(p.Emoji) + '</div><div style="flex:1"><b>' + esc(p.Label) + '</b><div class="small muted">' + esc(r.Who) + ' · ' + U.dateTH(r.Date) + '</div></div><b class="num">' + (r.Kind === 'revenue' ? '' : auto(r.Qty) + ' ' + esc(r.Unit)) + '</b></li>';
    }).join('') || '<li class="muted">ยังไม่มีรายการ</li>';
    var cnt = { ongoing: 0, delayed: 0, done: 0, planned: 0 }; var snaps = iniSnaps(), none = 0; snaps.forEach(function (x) { if (x.known) cnt[x.status] = (cnt[x.status] || 0) + 1; else none++; });
    var iniSrc = function (name, key) { return U.Src.add(function () { var tot = cnt.ongoing + cnt.delayed + cnt.done + cnt.planned; return { title: 'โครงการหลัก — ' + name, value: cnt[key] + ' จาก ' + tot + ' โครงการ', steps: ['นับจำนวนโครงการหลักที่ดำเนินการในช่วงที่เลือก ยังไม่ถูกเก็บถาวร และมีสถานะ "' + name + '" (' + iniAsOf() + ')', 'สถานะถูกกำหนดโดยผู้ดูแลระบบในหน้าโครงการหลัก (ไม่ได้คำนวณจากข้อมูลปริมาณ)' + (none ? ' · ไม่นับ ' + none + ' โครงการที่ไม่มีบันทึกก่อนสิ้นช่วง' : ''), 'สัดส่วน = ' + cnt[key] + ' ÷ ' + tot + (tot ? ' = ' + nf(cnt[key] / tot * 100, 1) + '%' : '')], link: ['#/initiatives', 'ดูโครงการหลักทั้งหมด'] }; }); };
    var iniDonut = Charts.donut([{ label: 'ดำเนินการ', value: cnt.ongoing, color: '#2563eb', src: iniSrc('กำลังดำเนินการ', 'ongoing') }, { label: 'ล่าช้า', value: cnt.delayed, color: '#dc2626', src: iniSrc('ล่าช้า', 'delayed') }, { label: 'เสร็จสมบูรณ์', value: cnt.done, color: '#059669', src: iniSrc('เสร็จสมบูรณ์', 'done') }, { label: 'วางแผน', value: cnt.planned, color: '#94a3b8', src: iniSrc('วางแผน', 'planned') }], { big: String(cnt.ongoing + cnt.delayed + cnt.done + cnt.planned), small: 'โครงการหลัก' });
    var hn = esc(set.HospitalName);
    return '<section class="hero"><div class="container"><div><span class="hero-badge">🌿 ' + hn + '</span><h1>ร่วมกัน<em>ลดคาร์บอน</em><br>สร้างโรงพยาบาลสีเขียว</h1><p class="lead">ติดตามผลโครงการสิ่งแวดล้อมของโรงพยาบาลแบบเรียลไทม์ — ตั้งแต่การลดกระดาษ การรีไซเคิล ไปจนถึงปริมาณก๊าซเรือนกระจกที่ลดได้ โปร่งใส ตรวจสอบได้ และทุกคนมีส่วนร่วมได้</p><div class="hero-cta"><a class="btn primary lg" href="#/submit">✍️ บันทึกข้อมูลโครงการ</a><a class="btn ghost lg" href="#/report">📊 ดูรายงานสรุป</a></div></div>' +
      '<div class="hero-stage" aria-hidden="true"><div class="float-card fc1"' + SA(function () { return Trace.co2Spec({ title: 'ก๊าซเรือนกระจกที่ลดได้ · ' + pl, bucket: s, projects: P(), set: set, period: pl }); }) + '><div class="k">ก๊าซเรือนกระจกที่ลดได้ · ' + periodLabel() + '</div><div class="v">' + c.t + ' <small style="font-size:1rem">' + c.u + '</small></div><div class="s">เทียบเท่าต้นไม้ดูดซับ ~' + nf(trees, 0) + ' ต้น/ปี</div></div><div class="float-card fc2"' + SA(function () { return Trace.sumSpec({ title: 'กระดาษที่ลดได้ · ' + pl, unit: 'แผ่น', bucket: s, projects: P(), period: pl, cols: [['แผ่น', function (t) { return t.sheets; }]], steps: ['นับจากโครงการกระดาษ และกระดาษที่แบ่งปันเป็นรีม (1 รีม = ' + set.SharePaperSheetsPerReam + ' แผ่น)'], extra: sharePaperTbl() }); }) + '><div class="k">กระดาษที่ลดได้</div><div class="v">' + nf(s.total.sheets) + '</div><div class="s">แผ่น</div></div><div class="float-card fc3"' + SA(function () { return Trace.sumSpec({ title: 'น้ำมันใช้แล้ว · ตลับหมึก · ' + pl, unit: 'ลิตร', bucket: s, projects: P().filter(function (p) { return p.Metric === 'oil' || p.Metric === 'kitchen' || p.Metric === 'cartridge'; }), period: pl, cols: [['ลิตร', function (t) { return t.liters; }], ['ตลับ', function (t, p) { return p.Metric === 'cartridge' ? t.q : 0; }]], steps: ['ลิตร = น้ำมันจากทอดไม่ทิ้ง (แกลลอน × ' + set.FtfLitersPerGallon + ') + น้ำมันครัว (ปี๊บ × ' + set.KitchenLitersPerCan + ')', 'ตลับ = จำนวนตลับหมึกที่รวบรวมได้'] }); }) + '><div class="k">น้ำมันใช้แล้ว · ตลับหมึก</div><div class="v">' + nf(s.total.liters) + ' ล. · ' + nf(cart) + ' ตลับ</div><div class="s">ส่งต่อสู่การรีไซเคิล</div></div></div></div><div class="hero-wave"></div></section>' +
      '<div class="container"><div class="card per-card no-print">' + periodBar() + (ps ? '<div class="small muted" style="margin-top:.5rem">' + cmpNote(ps) + '</div>' : '') + '</div><div class="kpis">' +
      kpi('🌍', '#10b981', 'ก๊าซเรือนกระจกที่ลดได้', '<span data-to="' + c.v + '" data-d="' + (c.u === 'tCO₂e' ? 2 : 1) + '">0</span>', c.u, function () { return Trace.co2Spec({ title: 'ก๊าซเรือนกระจกที่ลดได้ · ' + pl, bucket: s, projects: P(), set: set, period: pl }); }, dl(s.total.co2, function (x) { return x.total.co2; })) +
      kpi('🌳', '#65a30d', 'เทียบเท่าต้นไม้ดูดซับ (ต้น/ปี)', '<span data-to="' + trees + '">0</span>', 'ต้น', function () { return { title: 'เทียบเท่าต้นไม้ดูดซับ · ' + pl, value: nf(trees, 0) + ' ต้น/ปี', steps: ['ก๊าซเรือนกระจกที่ลดได้รวม <b>' + auto(s.total.co2) + ' kgCO₂e</b> (ดูรายละเอียดที่การ์ดแรก)', 'หารด้วยปริมาณที่ต้นไม้ 1 ต้นดูดซับได้ <b>' + (set.Co2AbsorbedPerTreeKgYear || 20) + ' kgCO₂/ปี</b> (ค่าตั้งต้นในระบบ)', '= ' + auto(s.total.co2) + ' ÷ ' + (set.Co2AbsorbedPerTreeKgYear || 20) + ' = <b>' + nf(trees, 0) + ' ต้น</b>'], notes: ['เป็นค่าเทียบเคียงเพื่อสื่อสาร ไม่ใช่จำนวนต้นไม้ที่ปลูกจริง'] }; }, dl(s.total.co2, function (x) { return x.total.co2; })) +
      kpi('📄', '#2563eb', 'กระดาษที่ลดได้', '<span data-to="' + s.total.sheets + '">0</span>', 'แผ่น', function () { return Trace.sumSpec({ title: 'กระดาษที่ลดได้ · ' + pl, unit: 'แผ่น', bucket: s, projects: P(), period: pl, cols: [['แผ่น', function (t) { return t.sheets; }]], steps: ['นับจากโครงการกระดาษ (Paperless / NextGen Office: จำนวนแผ่นที่ลดได้) และโครงการแบ่งปัน (กระดาษเป็น<b>รีม</b> × ' + set.SharePaperSheetsPerReam + ' แผ่น)'], extra: sharePaperTbl() }); }, dl(s.total.sheets, function (x) { return x.total.sheets; })) +
      kpi('🛢️', '#d97706', 'น้ำมันใช้แล้วที่ส่งต่อ', '<span data-to="' + s.total.liters + '">0</span>', 'ลิตร', function () { return Trace.sumSpec({ title: 'น้ำมันใช้แล้วที่ส่งต่อ · ' + pl, unit: 'ลิตร', bucket: s, projects: P(), period: pl, cols: [['ลิตร', function (t) { return t.liters; }]], steps: ['รวมน้ำมันจากโครงการ ทอดไม่ทิ้ง (แกลลอน × ' + set.FtfLitersPerGallon + ' ลิตร) และน้ำมันจากครัว (ปี๊บ × ' + set.KitchenLitersPerCan + ' ลิตร)'] }); }, dl(s.total.liters, function (x) { return x.total.liters; })) +
      kpi('🖨️', '#7c3aed', 'ตลับหมึกที่รวบรวม', '<span data-to="' + cart + '">0</span>', 'ตลับ', function () { return Trace.sumSpec({ title: 'ตลับหมึกที่รวบรวม · ' + pl, unit: 'ตลับ', bucket: s, projects: P().filter(function (p) { return p.Metric === 'cartridge'; }), period: pl, cols: [['ตลับ', function (t) { return t.q; }], ['น้ำหนัก (กก.)', function (t) { return t.kg; }]], steps: ['รวมจำนวนตลับจากโครงการรีไซเคิลตลับหมึกทุกรายการที่อนุมัติ (น้ำหนัก = ตลับ × ' + set.CartridgeWeightPerUnitKg + ' กก.)'] }); }, dl(cart, function (x) { return x.byProject.cartridge ? x.byProject.cartridge.q : 0; })) +
      kpi('💰', '#0891b2', 'มูลค่าที่เกิดขึ้น/ประหยัดได้', '<span data-to="' + value + '">0</span>', 'บาท', function () { return Trace.sumSpec({ title: 'มูลค่าที่เกิดขึ้น/ประหยัดได้ · ' + pl, unit: 'บาท', bucket: s, projects: P(), period: pl, sumAll: true, cols: [['รายรับ/มูลค่า (บาท)', function (t) { return t.baht; }], ['ประหยัดค่ากำจัด (บาท)', function (t) { return t.saved; }]], steps: ['<b>รายรับ/มูลค่า</b> = เงินจากรอบขาย และมูลค่าของที่แบ่งปัน', '<b>ประหยัดค่ากำจัด</b> = น้ำหนักตลับหมึก × ' + set.CartridgeDisposalCostPerKg + ' บาท/กก.', 'ยอดรวม = สองส่วนนี้บวกกัน'] }); }, dl(value, function (x) { return x.total.baht + x.total.saved; })) + '</div></div>' +
      '<section class="section"><div class="container"><div class="section-head"><div><span class="eyebrow">ภาพรวม</span><h2>ก๊าซเรือนกระจกที่ลดได้รายเดือน</h2><p>' + periodLabel() + ' · คำนวณจากข้อมูลที่ผู้ดูแลระบบอนุมัติแล้ว</p></div></div>' +
      '<div class="grid g-split"><div class="card reveal">' + chart + '<div class="legend" style="margin-top:.5rem">' + leg + '</div></div><div class="card reveal"><h3>สัดส่วนตามโครงการ</h3><div class="donut-wrap">' + donut + '</div><p class="small muted" style="margin-top:.8rem">ค่าตั้งต้นของ kgCO₂e อ้างอิงจากระบบเดิม ดูที่มาและสูตรได้ในหน้า <a href="#/report">รายงาน</a></p></div></div></div></section>' +
      '<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><span class="eyebrow">โครงการ</span><h2>' + P().length + ' โครงการย่อย</h2><p>เลือกโครงการเพื่อดูผลลัพธ์และวิธีเข้าร่วม</p></div></div>' + goalStrip(P(), months, s) + '<div class="grid g-auto" style="grid-template-columns:repeat(auto-fill,minmax(280px,1fr))">' + cards + '</div></div></section>' +
      '<section class="section" style="background:var(--bg2)"><div class="container"><div class="section-head"><div><span class="eyebrow">ร่วมกับเรา</span><h2>ใครร่วมโครงการได้บ้าง</h2><p>ทุกกลุ่มมีช่องทางบันทึกข้อมูลที่เหมาะสม — ข้อมูลทุกรายการผ่านการตรวจสอบก่อนแสดงผล</p></div></div><div class="grid g4">' + aud + '</div></div></section>' +
      (P().some(function (p) { return isOn(p.Requestable); }) ? '<section class="section" style="padding-bottom:0"><div class="container"><div class="card reveal" style="display:flex;gap:1.2rem;align-items:center;flex-wrap:wrap;background:linear-gradient(135deg,color-mix(in srgb,var(--brand2) 14%,var(--surface)),var(--surface))"><div style="font-size:2.6rem">🧴</div><div style="flex:1;min-width:240px"><h3 style="margin:0">ขอรับน้ำยา EM / ปุ๋ยหมัก · เบิกของแบ่งปัน</h3><p class="muted" style="margin:.2rem 0 0">ผลิตภัณฑ์จากเศษอาหารและใบไม้ และวัสดุสำนักงานในคลังแบ่งปัน ลงทะเบียนขอตามนัด ตรวจสถานะคำขอได้ทุกเมื่อ</p></div><a class="btn primary" href="#/request">ขอรับผลิตภัณฑ์</a></div></div></section>' : '') +
      '<section class="section"><div class="container grid g2"><div class="card reveal"><div class="section-head" style="margin-bottom:.5rem"><h3 style="margin:0">ความเคลื่อนไหวล่าสุด</h3></div><ul class="feed">' + feed + '</ul></div><div class="card reveal"><div class="section-head" style="margin-bottom:.5rem"><h3 style="margin:0">ความคืบหน้าโครงการหลัก</h3><a class="small" href="#/initiatives">ดูทั้งหมด →</a></div><p class="small muted" style="margin:0 0 .4rem">' + iniAsOf() + (none ? ' · ไม่มีบันทึกในช่วงนี้ ' + none + ' โครงการ' : '') + '</p>' + iniPaceLine(snaps) + '<div class="donut-wrap">' + iniDonut + '<div class="legend" style="flex-direction:column;gap:.5rem"><span><i style="background:#2563eb"></i>กำลังดำเนินการ ' + cnt.ongoing + '</span><span><i style="background:#dc2626"></i>ล่าช้า ' + cnt.delayed + '</span><span><i style="background:#059669"></i>เสร็จสมบูรณ์ ' + cnt.done + '</span><span><i style="background:#94a3b8"></i>วางแผน ' + cnt.planned + '</span></div></div></div></div></section>';
  }

  /* ------------------------------- หน้าโครงการ ------------------------------- */
  function viewProject(key) {
    var p = proj(key); if (!p) return notFound();
    var s = sum({ project: key }), t = s.byProject[key], months = monthsOfRange(), set = sett(), ps = prevSum({ project: key });
    var tgt = months.map(function (x) { return targetOf(key, [x]); }), tgtSum = tgt.reduce(function (a, b) { return a + b; }, 0);
    var pl = periodLabel(), SA = U.Src.attr, one = function (m, y) { return (Trace.mb(s, y, m).byProject[key]) || Core.emptyTotals(); };
    var chart = Charts.bars({ labels: mLabels(months), unit: unitOf(p), targetUnit: unitOf(p), label: 'ผลรายเดือน',
      src: function (i) { return U.Src.add(function () { return Trace.projMonthSpec({ p: p, t: one(months[i].m, months[i].y), y: months[i].y, m: months[i].m, targets: S.boot.targets, set: set }); }); },
      series: [{ name: p.Label, color: p.Color, values: months.map(function (x) { var b = s.byMonth[x.y + '-' + x.m]; return b && b.byProject[key] ? b.byProject[key].q : 0; }) }], target: tgt });
    var Y = yearly({ project: key }), all = Y.s, ys = Y.ys;
    var yc = ys.length > 1 ? Charts.bars({ labels: ys.map(function (y) { return String(U.be(y)); }), unit: unitOf(p), label: 'ผลรายปี', height: 220, targetUnit: unitOf(p), src: function (i) { return U.Src.add(function () { return Trace.projYearSpec({ p: p, t: all.byYear[ys[i]].byProject[key], label: Y.label(ys[i]), months: Y.months(ys[i]), targets: S.boot.targets, set: set }); }); }, target: ys.map(function (y) { var v = targetOf(key, Y.months(y)); return v > 0 ? v : null; }), series: [{ name: p.Label, color: p.Color, values: ys.map(function (y) { return all.byYear[y].byProject[key].q; }) }] }) : '';
    var rg = range(), byDept = {}; S.boot.leaders.forEach(function (l) { var v = l.Year * 100 + Number(l.Month || 0), ok = l.Month ? v >= rg.from && v <= rg.to : l.Year >= Math.floor(rg.from / 100) && l.Year <= Math.floor(rg.to / 100); if (l.ProjectKey === key && ok) byDept[l.Dept] = (byDept[l.Dept] || 0) + l.Qty; });
    var lead = Object.keys(byDept).map(function (d) { return { Dept: d, Qty: byDept[d] }; }).sort(function (a, b) { return b.Qty - a.Qty; }).slice(0, 8);
    var dist = {}; (S.boot.distributed || []).forEach(function (d) { if (d.ProjectKey !== key || (d.Ym && (d.Ym < rg.from || d.Ym > rg.to))) return; var e = dist[d.Unit] || (dist[d.Unit] = { Qty: 0, Count: 0, Unit: d.Unit }); e.Qty += d.Qty; e.Count += d.Count; });
    var recent = S.boot.recent.filter(function (r) { return r.ProjectKey === key; }).slice(0, 6);
    var g = goalStats(p, months, s), kf = keyFigure(p, t), c = U.co2(t.co2);
    var canSubmit = isOn(p.IsOpen);
    var revenue = t.baht + t.saved;
    return '<section class="proj-head" style="--c:' + p.Color + '"><div class="big-em" aria-hidden="true">' + esc(p.Emoji) + '</div><div class="container"><a href="#/" style="color:#fff;opacity:.85" class="small">← กลับภาพรวม</a><h1>' + esc(p.Emoji) + ' ' + esc(p.Label) + '</h1><p>' + esc(p.Tagline) + '</p><div class="toolbar">' + audChips(p) + '</div><div class="hero-cta">' + (canSubmit ? '<a class="btn lg" style="color:' + p.Color + '" href="#/submit?p=' + key + '">✍️ บันทึกข้อมูลโครงการนี้</a>' : '<span class="chip">โครงการนี้ยังไม่เปิดรับบันทึกข้อมูลจากภายนอก</span>') + (isOn(p.Requestable) ? '<a class="btn lg ghost" style="color:#fff;border-color:rgba(255,255,255,.55)" href="#/request?p=' + key + '">🧴 ขอรับผลิตภัณฑ์</a>' : '') + (p.Metric === 'food' || p.Metric === 'leaf' ? '<a class="btn lg ghost" style="color:#fff;border-color:rgba(255,255,255,.55)" href="#/ferment?p=' + key + '">🧪 บันทึกการหมัก</a>' : '') + '<button type="button" class="btn lg ghost no-print" style="color:#fff;border-color:rgba(255,255,255,.55)" data-share="' + key + '">🔗 แชร์ / QR</button></div></div></section>' +
      '<div class="container pull"><div class="grid g4"><div class="kpi reveal"' + SA(function () { return Trace.qtySpec({ p: p, t: t, s: s, set: set, months: months, period: pl }); }) + ' style="--c:' + p.Color + '"><div class="l">' + periodLabel() + '</div><div class="v">' + kf.main + '</div><div class="l">' + (kf.sub || 'ปริมาณรวม') + '</div>' + deltaLine(t.q, ps, function (x) { return x.byProject[key].q; }) + '</div>' +
      kpi('🌍', '#10b981', 'ก๊าซเรือนกระจกที่ลดได้', '<span data-to="' + c.v + '" data-d="' + (c.u === 'tCO₂e' ? 2 : 1) + '">0</span>', c.u, function () { return Trace.co2Spec({ title: p.Label + ' — ก๊าซเรือนกระจกที่ลดได้ · ' + pl, bucket: Trace.one(key, t), projects: [p], set: set, period: pl }); }, deltaLine(t.co2, ps, function (x) { return x.byProject[key].co2; })) +
      kpi('📝', '#2563eb', 'จำนวนรายการที่บันทึก', '<span data-to="' + t.n + '">0</span>', 'รายการ', function () { return Trace.simple({ title: p.Label + ' — จำนวนรายการ · ' + pl, value: nf(t.n) + ' รายการ', steps: ['นับจำนวนรายการ (แถวข้อมูลที่ผู้ส่งบันทึก) ของโครงการนี้ในช่วง ' + esc(pl) + ' ที่ผู้ดูแล<b>อนุมัติแล้ว</b>', 'รายการรออนุมัติ/ถูกปฏิเสธ ไม่นับ · รายการรับแกลลอนเปล่าและข้อเสนอแบ่งปันไม่นับเป็นผลลัพธ์'] }); }) +
      (g ? '<div class="kpi reveal"' + SA(ringTrace(p, g, s, months)) + ' style="--c:' + p.Color + '"><div class="l">ร้อยละเทียบ' + goalRef(g) + '</div><div class="v" style="display:flex;align-items:center;gap:.7rem">' + Charts.ring(g.pct, p.Color, 64) + '<span class="small muted" style="font-weight:400;font-size:.85rem;line-height:1.45">เป้าสะสม ' + auto(g.targetToDate) + ' ' + esc(unitOf(p)) + '<br>ทั้งช่วง ' + auto(g.target) + ' (' + U.pct(g.pctYear) + ')' + (g.skipped ? '<br>⚠️ ' + skipNote(g) : '') + '</span></div></div>' : kpi('💰', '#0891b2', 'มูลค่าที่เกิดขึ้น/ประหยัดได้', '<span data-to="' + revenue + '">0</span>', 'บาท', function () { return Trace.sumSpec({ title: p.Label + ' — มูลค่า · ' + pl, unit: 'บาท', bucket: Trace.one(key, t), projects: [p], period: pl, sumAll: true, cols: [['รายรับ/มูลค่า (บาท)', function (x) { return x.baht; }], ['ประหยัดค่ากำจัด (บาท)', function (x) { return x.saved; }]], steps: ['รายรับ/มูลค่า = เงินจากรอบขาย หรือมูลค่าของที่แบ่งปัน', 'ประหยัดค่ากำจัด = น้ำหนักตลับ × ' + set.CartridgeDisposalCostPerKg + ' บาท/กก. (เฉพาะโครงการตลับหมึก)'] }); })) + '</div></div>' +
      '<section class="section"><div class="container"><div class="section-head"><div><h2>ผลการดำเนินงานรายเดือน</h2><p>' + pl + ' · แท่ง = ผลจริง · เส้นประ = เป้าหมาย (' + esc(unitOf(p)) + ')' + (ps ? '<br>' + cmpNote(ps) : '') + '</p></div>' + periodBar() + '</div><div class="grid g-split"><div class="card reveal">' + chart + '</div><div class="card reveal"><h3>วิธีเข้าร่วม</h3><p>' + esc(p.HowTo || '—') + '</p><h3 style="margin-top:1rem">วิธีคำนวณก๊าซเรือนกระจก</h3><p class="small muted" style="margin:0">' + esc(formula(p)) + '</p>' + (revenue > 0 ? '<p class="small" style="margin-top:.8rem">💰 มูลค่ารวมในช่วงนี้ <b>' + nf(revenue) + ' บาท</b></p>' : '') + (isOn(p.Requestable) ? '<p class="small" style="margin-top:.8rem">🧴 แจกจ่ายให้ผู้ขอรับ' + (S.boot.logLimit ? 'ในช่วงนี้' : 'แล้วสะสม') + ' <b>' + (Object.keys(dist).map(function (k) { var d = dist[k]; return nf(d.Qty, 1) + ' ' + esc(d.Unit) + ' (' + d.Count + ' ราย)'; }).join(', ') || 'ยังไม่มี') + '</b> · <a href="#/request?p=' + key + '">ขอรับผลิตภัณฑ์</a></p>' : '') + '</div></div></div></section>' +
      goalSection(p) + '<section class="section" style="padding-top:0"><div class="container grid g2">' +
      (yc ? '<div class="card reveal"><h3>เปรียบเทียบรายปี</h3><p class="small muted" style="margin:0">' + Y.note + '</p>' + yc + '</div>' : '') +
      '<div class="card reveal"><h3>หน่วยงานที่ร่วมโครงการสูงสุด</h3><p class="small muted" style="margin:0 0 .6rem">' + (S.boot.logLimit ? pl : 'ยอดทั้งปีปฏิทิน (เซิร์ฟเวอร์ยังเป็นรุ่นเดิม)') + '</p>' + (lead.length ? Charts.hbars(lead.map(function (l) { return { label: l.Dept, value: l.Qty, src: U.Src.add(SPEC(l.Dept + ' — ' + p.Label, auto(l.Qty) + ' ' + unitOf(p), ['ผลรวมปริมาณที่หน่วยงานนี้รายงานในช่วง ' + pl + ' · ' + ONLY, 'แสดง 8 หน่วยงานแรกที่มีปริมาณสูงสุด เรียงจากมากไปน้อย'])) }; }), p.Color, unitOf(p)) : '<p class="muted">ไม่มีข้อมูลจากหน่วยงานในช่วงนี้</p>') + '</div>' +
      '<div class="card reveal"><h3>ความเคลื่อนไหวล่าสุด</h3><ul class="feed">' + (recent.map(function (r) { return '<li><div class="dot">' + esc(p.Emoji) + '</div><div style="flex:1"><b>' + esc(r.Who) + '</b><div class="small muted">' + U.dateTH(r.Date) + (r.Category ? ' · ' + esc(r.Category) : '') + '</div></div><b class="num">' + (r.Kind === 'revenue' ? '' : auto(r.Qty) + ' ' + esc(r.Unit)) + '</b></li>'; }).join('') || '<li class="muted">ยังไม่มีรายการ</li>') + '</ul></div></div></section>' + projectExtras(p);
  }

  /* ------------------------------- ส่งข้อมูล ------------------------------- */
  var form = { group: null };
  function viewSubmit(q) {
    form.group = q.g || form.group || 'dept'; var saved = {}; try { saved = JSON.parse(localStorage.getItem('env.me') || '{}'); } catch (e) { /* */ }
    form.saved = saved; form.preP = q.p || '';
    return '<section class="page-head"><div class="container"><span class="eyebrow" style="color:#6ee7b7">บันทึกข้อมูล</span><h1>ร่วมบันทึกผลโครงการสิ่งแวดล้อม</h1><p>ข้อมูลที่ส่งจะรอผู้ดูแลระบบตรวจสอบก่อนนำไปแสดงในรายงาน</p></div></section>' +
      '<div class="container pull" style="max-width:860px"><div class="card"><div class="lbl">1. ท่านเป็นใคร</div><div class="seg" id="seg">' + GROUPS.map(function (g) { return '<button type="button" data-g="' + g[0] + '" class="' + (g[0] === form.group ? 'on' : '') + '"><span class="e">' + g[1] + '</span>' + g[2] + '<small>' + g[3] + '</small></button>'; }).join('') + '</div>' +
      '<form id="sf" class="form" style="margin-top:1.2rem" novalidate autocomplete="off"><div id="who"></div><div id="what"></div><div class="hp" aria-hidden="true"><input name="hp" tabindex="-1" autocomplete="off"></div><div id="sf-msg"></div></form></div></div>';
  }
  function whoHtml(g) {
    var sv = form.saved || {};
    if (g === 'staff') return '<div class="lbl">2. ยืนยันตัวตน</div><div class="row3"><div class="field"><label class="req" for="staffCode">รหัสพนักงาน</label><input id="staffCode" name="staffCode" inputmode="numeric" maxlength="20" value="' + esc(sv.staffCode || '') + '"></div><div class="field"><label class="req" for="name">ชื่อ-นามสกุล</label><input id="name" name="name" maxlength="120" value="' + esc(sv.name || '') + '"></div><div class="field"><label for="dept">หน่วยงานสังกัด</label><input id="dept" name="dept" list="dl-dept" maxlength="120" value="' + esc(sv.dept || '') + '"><datalist id="dl-dept">' + S.boot.departments.map(function (d) { return '<option value="' + esc(d.name) + '">'; }).join('') + '</datalist></div></div>';
    if (g === 'dept') return '<div class="lbl">2. เลือกหน่วยงาน</div><div class="row3"><div class="field" style="grid-column:span 2"><label class="req" for="deptId">หน่วยงาน</label><select id="deptId" name="deptId"><option value="">— เลือกหน่วยงาน —</option>' + S.boot.departments.map(function (d) { return '<option value="' + esc(d.id) + '" data-pin="' + (d.pin ? 1 : 0) + '"' + (sv.deptId === d.id ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select></div><div class="field hide" id="pinbox"><label class="req" for="pin">PIN หน่วยงาน</label><input id="pin" name="pin" type="password" inputmode="numeric" maxlength="12" autocomplete="off"><div class="hint">ขอ PIN ได้จากงานสิ่งแวดล้อม</div></div></div><div class="field"><label for="name">ชื่อผู้บันทึก (ไม่บังคับ)</label><input id="name" name="name" maxlength="120" value="' + esc(sv.pname || '') + '"></div>';
    return '<div class="lbl">2. ยืนยันตัวตน</div><div class="field"><label class="req" for="memberCode">รหัสสมาชิก</label><input id="memberCode" name="memberCode" maxlength="20" placeholder="' + (g === 'company' ? 'C-XXXXXX' : 'P-XXXXXX') + '" style="text-transform:uppercase" value="' + esc(sv.memberCode || '') + '"><div class="hint">ยังไม่มีรหัส? <a href="#/join?g=' + g + '">สมัครเข้าร่วมโครงการ</a> · สมัครแล้วตรวจสอบรหัสได้ที่หน้าสมัคร</div></div>';
  }
  function whatHtml(g) {
    var avail = P().filter(function (p) { return isOn(p.IsOpen) && isOn(p['For' + { staff: 'Staff', dept: 'Dept', 'public': 'Public', company: 'Company' }[g]]); });
    if (!avail.length) return '<div class="alert warn">ยังไม่มีโครงการที่เปิดรับข้อมูลจากกลุ่มนี้</div>';
    var cur = form.pid && avail.some(function (p) { return p.ProjectKey === form.pid; }) ? form.pid : (form.preP && avail.some(function (p) { return p.ProjectKey === form.preP; }) ? form.preP : avail[0].ProjectKey);
    form.pid = cur;
    return '<div class="lbl">3. ข้อมูลที่ต้องการบันทึก</div><div class="field"><label class="req" for="project">โครงการ</label><select id="project" name="project">' + avail.map(function (p) { return '<option value="' + p.ProjectKey + '"' + (p.ProjectKey === cur ? ' selected' : '') + '>' + esc(p.Emoji + ' ' + p.Label) + '</option>'; }).join('') + '</select><div class="hint" id="howto"></div></div><div id="fields"></div>' +
      (g !== 'dept' ? '<label class="small"><input type="checkbox" name="consent" value="1"> ข้าพเจ้ายอมรับ<a href="#/privacy" target="_blank" rel="noopener">ประกาศการคุ้มครองข้อมูลส่วนบุคคล</a> และยินยอมให้เก็บข้อมูลเพื่อวัตถุประสงค์ของโครงการ</label>' : '') +
      '<div class="toolbar" style="justify-content:space-between"><label class="small muted"><input type="checkbox" id="remember" ' + (Object.keys(form.saved || {}).length ? 'checked' : '') + '> จดจำข้อมูลระบุตัวตนในเครื่องนี้</label><button class="btn primary lg" type="submit" id="sbtn">ส่งข้อมูล</button></div>';
  }
  function fieldsHtml(p) {
    var units = Core.splitList(p.Units), cats = Core.splitList(p.Categories), now = nowBkk(), monthly = p.Mode === 'monthly', m = '';
    if (monthly) {
      var opts = ''; for (var i = 0; i < 13; i++) { var y = now.y, mm = now.m - i; while (mm < 1) { mm += 12; y--; } opts += '<option value="' + y + '-' + mm + '"' + (i === 1 ? ' selected' : '') + '>' + U.MONTHS[mm - 1] + ' ' + U.be(y) + '</option>'; }
      m = '<div class="field"><label class="req" for="period">เดือนที่รายงาน</label><select id="period" name="period">' + opts + '</select></div>';
    } else m = '<div class="field"><label class="req" for="date">วันที่</label><input id="date" name="date" type="date" max="' + now.iso + '" value="' + now.iso + '"></div>';
    var qty2 = p.Metric === 'paper' && monthly ? '<div class="field"><label for="qty2">จำนวนเรื่อง/เอกสาร</label><input id="qty2" name="qty2" type="number" min="0" step="1" inputmode="numeric"></div>' : p.Metric === 'food' ? '<div class="field"><label for="qty2">จำนวนถังที่หมัก</label><input id="qty2" name="qty2" type="number" min="0" step="1" inputmode="numeric"></div>' : '';
    var kindSel = p.Metric === 'oil' ? '<div class="field"><label for="kind">ท่านต้องการบันทึก</label><select id="kind" name="kind"><option value="issue">🛢️ รับแกลลอนเปล่าไปใช้</option><option value="collect">✅ ส่งแกลลอนน้ำมันใช้แล้วคืน (ได้แต้ม)</option></select><div class="hint">1 แกลลอนที่ส่งคืน = 50 แต้ม → สะสมระดับ Green Somdej / ทองแดง / เงิน / ทอง</div></div>' : (p.Metric === 'share' ? '<div class="alert info small">แจ้งของที่ต้องการแบ่งปัน — เมื่อผู้ดูแลตรวจรับแล้วจะเข้าคลังและหน่วยงานอื่นขอเบิกได้</div>' : '');
    return kindSel + '<div class="row3">' + m + '<div class="field"><label class="req" for="qty">' + (p.Metric === 'paper' ? 'จำนวนกระดาษที่ลดได้' : p.Metric === 'oil' ? 'จำนวนแกลลอน' : 'ปริมาณ') + '</label><input id="qty" name="qty" type="number" min="0" step="any" inputmode="decimal"></div><div class="field"><label for="unit">หน่วย</label><select id="unit" name="unit">' + units.map(function (u) { return '<option>' + esc(u) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="row2">' + qty2 + (cats.length ? '<div class="field"><label for="category">หมวด</label><select id="category" name="category"><option value="">— ไม่ระบุ —</option>' + cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></div>' : '') +
      (p.Metric === 'share' ? '<div class="field"><label for="item">ชื่อรายการ</label><input id="item" name="item" maxlength="160"></div><div class="field"><label for="amount">มูลค่ารวม (บาท)</label><input id="amount" name="amount" type="number" min="0" step="any" inputmode="decimal"></div>' : '') + '</div>' +
      '<div class="field"><label for="note">หมายเหตุ</label><textarea id="note" name="note" maxlength="400" rows="2"></textarea></div><div class="impact" id="impact" aria-live="polite"></div>';
  }
  function bindSubmit() {
    var f = $('#sf'); if (!f) return;
    var g = form.group; $('#who').innerHTML = whoHtml(g); $('#what').innerHTML = whatHtml(g);
    var psel = $('#project'); if (psel) refreshFields();
    function refreshFields() { var p = proj($('#project').value); form.pid = p.ProjectKey; $('#fields').innerHTML = fieldsHtml(p); $('#howto').textContent = p.HowTo || ''; impact(); }
    function impact() {
      var p = proj(form.pid), q = Number(($('#qty') || {}).value) || 0, el = $('#impact'); if (!el || !p) return;
      var o = Core.evalRow(p, { Kind: ($('#kind') || {}).value === 'issue' ? 'issue' : 'collect', Qty: q, Unit: ($('#unit') || {}).value, Category: ($('#category') || {}).value, Amount: 0 }, sett());
      el.innerHTML = q > 0 ? '<span style="font-size:1.6rem">🌱</span><div>รายการนี้คาดว่าลดก๊าซเรือนกระจกได้ <b>' + nf(o.co2, o.co2 < 10 ? 2 : 1) + ' kgCO₂e</b>' + (o.trees > 0 ? ' · เทียบเท่าต้นไม้ ' + nf(o.trees, 2) + ' ต้น' : '') + '<div class="small muted">ประมาณการจากค่าที่ตั้งไว้ในระบบ — ผลจริงขึ้นกับการอนุมัติ</div></div>' : '<span style="font-size:1.6rem">🌱</span><div class="muted">กรอกปริมาณเพื่อดูผลที่คาดว่าจะช่วยลดก๊าซเรือนกระจก</div></div>';
    }
    f.oninput = f.onchange = function (e) {
      if (e.target.id === 'project') refreshFields(); else if (e.target.id === 'deptId') { var o = e.target.selectedOptions[0]; $('#pinbox').classList.toggle('hide', !(o && o.dataset.pin === '1')); } else impact();
    };
    var dsel = $('#deptId'); if (dsel) dsel.dispatchEvent(new Event('change', { bubbles: true }));
    $('#seg').onclick = function (e) { var b = e.target.closest('[data-g]'); if (!b) return; form.group = b.dataset.g; form.pid = ''; $$('#seg button').forEach(function (x) { x.classList.toggle('on', x === b); }); bindSubmit(); };
    f.onsubmit = function (e) {
      e.preventDefault(); var d = Object.fromEntries(new FormData(f).entries()), msg = $('#sf-msg'), btn = $('#sbtn'); msg.innerHTML = '';
      var payload = { group: g, project: form.pid, kind: d.kind, qty: d.qty, unit: d.unit, qty2: d.qty2, category: d.category, item: d.item, amount: d.amount, note: d.note, consent: !!d.consent, hp: d.hp, staffCode: d.staffCode, name: d.name, dept: d.dept, deptId: d.deptId, pin: d.pin, memberCode: d.memberCode };
      if (d.period) { var pp = d.period.split('-'); payload.year = Number(pp[0]); payload.month = Number(pp[1]); } else if (d.date) { payload.date = d.date; payload.year = Number(d.date.slice(0, 4)); payload.month = Number(d.date.slice(5, 7)); }
      btn.disabled = true; btn.textContent = 'กำลังส่ง…';
      API.call('submit', payload).then(function (r) {
        try { if ($('#remember').checked) localStorage.setItem('env.me', JSON.stringify({ staffCode: d.staffCode, name: g === 'staff' ? d.name : '', pname: g === 'dept' ? d.name : '', dept: d.dept, deptId: d.deptId, memberCode: d.memberCode })); else localStorage.removeItem('env.me'); } catch (x) { /* */ }
        $('#view .card').innerHTML = '<div class="done-box"><div class="big">' + (r.status === 'approved' ? '✅' : '📨') + '</div><h2>' + (r.status === 'approved' ? 'บันทึกข้อมูลเรียบร้อย' : 'ส่งข้อมูลเรียบร้อย') + '</h2><p class="muted">' + (r.status === 'approved' ? 'ข้อมูลถูกนำไปแสดงในรายงานแล้ว' : 'รอผู้ดูแลระบบตรวจสอบและอนุมัติ จึงจะแสดงในรายงาน') + (r.replaced ? '<br>(อัปเดตข้อมูลเดิมของเดือนนี้)' : '') + '</p><p>รหัสอ้างอิง: <b>' + esc(r.id) + '</b>' + (r.co2 > 0 ? '<br>ช่วยลดก๊าซเรือนกระจก ~' + nf(r.co2, 2) + ' kgCO₂e 🌍' : '') + '</p><div class="toolbar" style="justify-content:center"><a class="btn primary" href="#/submit" data-again="1">บันทึกรายการอื่น</a><a class="btn" href="#/">กลับหน้าแรก</a></div></div>';
        U.toast('ส่งข้อมูลสำเร็จ');
      }).catch(function (err) { msg.innerHTML = '<div class="alert bad" role="alert">' + esc(err.message) + '</div>'; msg.scrollIntoView({ block: 'center', behavior: 'smooth' }); btn.disabled = false; btn.textContent = 'ส่งข้อมูล'; });
    };
  }

  /* ------------------------------- สมัครเข้าร่วม ------------------------------- */
  function viewJoin(q) {
    var g = q.g === 'company' ? 'company' : 'public', open = P().filter(function (p) { return isOn(p.IsOpen); });
    var projs = function (gg) { return P().filter(function (p) { return isOn(p.Requestable) || (isOn(p.IsOpen) && isOn(p['For' + (gg === 'company' ? 'Company' : 'Public')])); }); };
    return '<section class="page-head"><div class="container"><span class="eyebrow" style="color:#6ee7b7">สมัครเข้าร่วม</span><h1>สมัครเข้าร่วมโครงการ</h1><p>สำหรับประชาชนและบริษัท/องค์กรภายนอก — ผู้ดูแลระบบจะตรวจสอบและออกรหัสสมาชิกให้</p></div></section>' +
      '<div class="container pull grid g2" style="align-items:start;max-width:1000px"><div class="card"><div class="seg" id="jseg" style="grid-template-columns:1fr 1fr;margin-bottom:1rem"><button type="button" data-g="public" class="' + (g === 'public' ? 'on' : '') + '"><span class="e">🙋</span>ประชาชน</button><button type="button" data-g="company" class="' + (g === 'company' ? 'on' : '') + '"><span class="e">🏢</span>บริษัท/องค์กร</button></div>' +
      '<form id="jf" class="form" novalidate data-g="' + g + '"><div class="field"><label class="req" for="j-name">ชื่อ-นามสกุล' + (g === 'company' ? ' ผู้ประสานงาน' : '') + '</label><input id="j-name" name="name" maxlength="120"></div>' + (g === 'company' ? '<div class="field"><label class="req" for="j-org">ชื่อบริษัท/องค์กร</label><input id="j-org" name="org" maxlength="160"></div>' : '') +
      '<div class="row2"><div class="field"><label class="req" for="j-phone">โทรศัพท์</label><input id="j-phone" name="phone" inputmode="tel" maxlength="20"></div><div class="field"><label for="j-email">อีเมล</label><input id="j-email" name="email" type="email" maxlength="120"></div></div>' +
      '<div class="field"><div class="lbl req">โครงการที่สนใจ</div><div class="checks">' + (projs(g).map(function (p) { return '<label><input type="checkbox" name="projects" value="' + p.ProjectKey + '"> ' + esc(p.Emoji + ' ' + p.Label) + '</label>'; }).join('') || '<span class="muted">ยังไม่มีโครงการที่เปิดรับ</span>') + '</div></div>' +
      '<div class="hp" aria-hidden="true"><input name="hp" tabindex="-1" autocomplete="off"></div><label class="small"><input type="checkbox" name="consent" value="1"> ข้าพเจ้ายอมรับ<a href="#/privacy" target="_blank" rel="noopener">ประกาศการคุ้มครองข้อมูลส่วนบุคคล</a></label><div id="j-msg"></div><button class="btn primary lg" type="submit">ส่งใบสมัคร</button></form></div>' +
      '<div class="card"><h3>ตรวจสอบสถานะใบสมัคร</h3><p class="small muted">กรอกรหัสใบสมัครที่ได้รับ และเบอร์โทรที่ใช้สมัคร เพื่อดูผลและรับรหัสสมาชิก</p><form id="jc" class="form" novalidate><div class="field"><label for="c-id">รหัสใบสมัคร</label><input id="c-id" name="id" placeholder="M-XXXXXXXX" style="text-transform:uppercase"></div><div class="field"><label for="c-phone">โทรศัพท์</label><input id="c-phone" name="phone" inputmode="tel"></div><div id="c-msg"></div><button class="btn" type="submit">ตรวจสอบ</button></form></div></div>';
  }
  function bindJoin() {
    $('#jseg').onclick = function (e) { var b = e.target.closest('[data-g]'); if (b) location.hash = '#/join?g=' + b.dataset.g; };
    $('#jf').onsubmit = function (e) {
      e.preventDefault(); var f = e.target, fd = new FormData(f), d = Object.fromEntries(fd.entries()); d.projects = fd.getAll('projects'); d.type = f.dataset.g; d.consent = !!d.consent;
      var btn = $('button[type=submit]', f); btn.disabled = true;
      API.call('register', d).then(function (r) { f.innerHTML = '<div class="done-box"><div class="big">📨</div><h2>ส่งใบสมัครเรียบร้อย</h2><p>รหัสใบสมัครของท่านคือ</p><h2 style="color:var(--brand)">' + esc(r.id) + '</h2><p class="muted">โปรดจดรหัสนี้ไว้ — ผู้ดูแลระบบจะตรวจสอบ จากนั้นท่านตรวจสถานะและรับรหัสสมาชิกได้ที่ช่อง "ตรวจสอบสถานะใบสมัคร"</p></div>'; })
        .catch(function (er) { $('#j-msg').innerHTML = '<div class="alert bad" role="alert">' + esc(er.message) + '</div>'; btn.disabled = false; });
    };
    $('#jc').onsubmit = function (e) {
      e.preventDefault(); var d = Object.fromEntries(new FormData(e.target).entries());
      API.call('memberStatus', d).then(function (r) {
        var m = { pending: ['alert info', '⏳ อยู่ระหว่างการตรวจสอบ'], approved: ['alert ok', '✅ อนุมัติแล้ว'], rejected: ['alert bad', '❌ ไม่อนุมัติ'] }[r.status];
        $('#c-msg').innerHTML = '<div class="' + m[0] + '"><b>' + m[1] + '</b> — ' + esc(r.name) + (r.code ? '<br>รหัสสมาชิกของท่าน: <b style="font-size:1.3rem;letter-spacing:.05em">' + esc(r.code) + '</b><br><a href="#/submit">ไปบันทึกข้อมูล →</a>' : '') + (r.note ? '<br>หมายเหตุ: ' + esc(r.note) : '') + '</div>';
      }).catch(function (er) { $('#c-msg').innerHTML = '<div class="alert bad" role="alert">' + esc(er.message) + '</div>'; });
    };
  }

  /* ------------------------------- รายงาน ------------------------------- */
  function repRows(s, months) {
    var rows = [];
    months.forEach(function (x) { var b = s.byMonth[x.y + '-' + x.m] || { total: Core.emptyTotals() }; rows.push({ label: U.MONTHS[x.m - 1] + ' ' + U.be(x.y), t: b.total, b: s.byMonth[x.y + '-' + x.m] || { total: Core.emptyTotals(), byProject: {} } }); });
    return rows;
  }
  function reportGoals(list, s, months) {
    var gs = list.map(function (p) { return { p: p, g: goalStats(p, months, s) }; }).filter(function (x) { return x.g; });
    if (!gs.length) return '<div class="alert info small" style="margin-top:1.1rem">ยังไม่ได้ตั้งเป้าหมายในช่วงนี้ — ตั้งได้ที่หน้า Admin → โครงการย่อย &amp; เป้าหมาย</div>';
    var unset = list.filter(function (p) { return !gs.some(function (x) { return x.p === p; }); });
    return '<div class="card" style="margin-top:1.1rem"><h3 style="margin:0">ความคืบหน้าเทียบเป้าหมายทุกโครงการ</h3><p class="small muted" style="margin:.2rem 0 .8rem">' + periodLabel() + ' · ร้อยละ = ผลจริงสะสม ÷ ' + goalRef(gs[0].g) + ' · คาดการณ์สิ้นช่วง = ผลจริง + อัตราเฉลี่ยรายเดือนที่ผ่านมา × เดือนที่เหลือ</p>' + goalSumHtml(Core.goalSummary(list.map(function (p) { return goalStats(p, months, s); }))) + '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>โครงการ</th><th class="r">ผลจริงสะสม</th><th class="r">เป้าสะสม</th><th style="min-width:160px">ร้อยละของเป้าสะสม</th><th class="r">เป้าทั้งช่วง</th><th class="r">คาดสิ้นช่วง</th><th>สถานะ</th></tr></thead><tbody>' +
      gs.map(function (x) {
        var p = x.p, g = x.g, st = goalSt(g), u = unitOf(p);
        return '<tr' + SA(ringTrace(p, g, s, months)) + '><td><a href="#/project/' + p.ProjectKey + '">' + esc(p.Emoji + ' ' + p.Label) + '</a></td><td class="r num">' + auto(g.actual) + ' <small class="muted">' + esc(u) + '</small></td><td class="r num">' + auto(g.targetToDate) + '</td><td>' + (g.pct == null ? '<span class="small muted">ยังไม่ถึงกำหนดเป้า</span>' : '<div class="bar" style="--c:' + p.Color + '"><i style="width:' + Math.min(100, g.pct * 100) + '%"></i></div><b class="small num">' + U.pct(g.pct, 1) + '</b>' + (g.skipped ? '<div class="small muted">⚠️ ' + skipNote(g) + '</div>' : '')) + '</td><td class="r num">' + auto(g.target) + ' <small class="muted">(' + U.pct(g.pctYear) + ')</small></td><td class="r num">' + auto(g.forecast) + ' <small class="muted">(' + U.pct(g.forecastPct) + ')</small></td><td><span class="chip ' + st[1] + '">' + st[0] + '</span></td></tr>';
      }).join('') + unset.map(function (p) { return '<tr><td><a href="#/project/' + p.ProjectKey + '">' + esc(p.Emoji + ' ' + p.Label) + '</a></td><td class="r num">' + auto(s.byProject[p.ProjectKey].q) + ' <small class="muted">' + esc(unitOf(p)) + '</small></td><td colspan="5" class="small muted">ยังไม่ได้ตั้งเป้าหมายในช่วงนี้</td></tr>'; }).join('') + '</tbody></table></div></div>';
  }
  function viewReport() {
    var set = sett(), pf = S.repProject, s = sum(pf ? { project: pf } : {}), months = monthsOfRange(), c = U.co2(s.total.co2);
    var list = P().filter(function (p) { return !pf || p.ProjectKey === pf; });
    var Y = yearly(pf ? { project: pf } : {}), allYrs = Y.s, ys = Y.ys, ps = prevSum(pf ? { project: pf } : {}), dl = function (v, fn) { return deltaLine(v, ps, fn); };
    var pl = periodLabel(), tr0 = s.total;
    var chart = S.gran === 'month'
      ? Charts.bars({ labels: mLabels(months), stacked: true, unit: 'kgCO₂e', label: 'kgCO₂e รายเดือน', src: function (i) { return U.Src.add(function () { return Trace.co2Spec({ title: 'ก๊าซเรือนกระจกที่ลดได้ · ' + Trace.month(months[i].y, months[i].m), bucket: Trace.mb(s, months[i].y, months[i].m), projects: list, set: set, period: Trace.month(months[i].y, months[i].m) }); }); }, series: list.filter(function (p) { return s.byProject[p.ProjectKey].co2 > 0; }).map(function (p) { return { name: p.Label, color: p.Color, values: months.map(function (x) { var b = s.byMonth[x.y + '-' + x.m]; return b && b.byProject[p.ProjectKey] ? b.byProject[p.ProjectKey].co2 : 0; }) }; }) })
      : Charts.bars({ labels: ys.map(function (y) { return String(U.be(y)); }), stacked: true, unit: 'kgCO₂e', label: 'kgCO₂e รายปี', src: function (i) { return U.Src.add(function () { return Trace.co2Spec({ title: 'ก๊าซเรือนกระจกที่ลดได้ · ' + Y.label(ys[i]), bucket: Trace.yb(allYrs, ys[i]), projects: list, set: set, period: Y.label(ys[i]) + ' (' + Y.note + ')' }); }); }, series: list.filter(function (p) { return allYrs.byProject[p.ProjectKey].co2 > 0; }).map(function (p) { return { name: p.Label, color: p.Color, values: ys.map(function (y) { var b = allYrs.byYear[y].byProject[p.ProjectKey]; return b ? b.co2 : 0; }) }; }) });
    var rows = list.map(function (p) { var t = s.byProject[p.ProjectKey]; return '<tr' + SA(function () { return Trace.co2Spec({ title: p.Label + ' — สรุปช่วง ' + pl, bucket: Trace.one(p.ProjectKey, t), projects: [p], set: set, period: pl }); }) + '><td>' + esc(p.Emoji + ' ' + p.Label) + '</td><td class="r num">' + auto(t.q) + ' ' + esc(unitOf(p)) + '</td><td class="r num">' + nf(t.n) + '</td><td class="r num">' + auto(t.co2) + '</td><td class="r num">' + (s.total.co2 > 0 ? nf(t.co2 / s.total.co2 * 100, 1) + '%' : '-') + '</td><td class="r num">' + nf(t.trees, 2) + '</td><td class="r num">' + nf(t.baht + t.saved) + '</td></tr>'; }).join('');
    var tr = s.total, per = (S.gran === 'month' ? repRows(s, months) : ys.map(function (y) { return { label: Y.label(y), t: allYrs.byYear[y].total, b: allYrs.byYear[y] }; }));
    var prow = per.map(function (r) { return '<tr' + SA(function () { return Trace.co2Spec({ title: 'ก๊าซเรือนกระจกที่ลดได้ · ' + r.label, bucket: r.b, projects: list, set: set, period: r.label }); }) + '><td>' + r.label + '</td><td class="r num">' + auto(r.t.co2) + '</td><td class="r num">' + nf(r.t.sheets) + '</td><td class="r num">' + nf(r.t.liters) + '</td><td class="r num">' + nf(r.t.kg) + '</td><td class="r num">' + nf(r.t.baht + r.t.saved) + '</td></tr>'; }).join('');
    var factors = [['กระดาษ A4', set.PaperCo2PerSheetKg, 'kgCO₂e/แผ่น'], ['น้ำมันใช้แล้ว → SAF (ทอดไม่ทิ้ง)', set.FtfCo2PerLiterKg, 'kgCO₂e/ลิตร'], ['น้ำมันทอดจากครัว → SAF', set.KitchenCo2PerLiterKg, 'kgCO₂e/ลิตร'], ['ตลับหมึกรีไซเคิล', set.CartridgeCo2PerKg, 'kgCO₂e/กก.'], ['ปฏิทิน/กระดาษรีไซเคิล', set.CalendarCo2PerKg, 'kgCO₂e/กก.'], ['เศษอาหาร (EM)', set.EmCo2PerKgFood, 'kgCO₂e/กก.'], ['ใบไม้ (ปุ๋ยหมัก)', set.CompostCo2PerKg, 'kgCO₂e/กก.'], ['ต้นไม้ 1 ต้นดูดซับ', set.Co2AbsorbedPerTreeKgYear, 'kgCO₂/ปี']];
    return '<section class="page-head"><div class="container"><span class="eyebrow" style="color:#6ee7b7">รายงาน</span><h1>สรุปผลด้านสิ่งแวดล้อมและก๊าซเรือนกระจก</h1><p>' + esc(set.HospitalName) + ' · ' + periodLabel() + (ps ? '<br>' + cmpNote(ps) : '') + '</p></div></section>' +
      '<div class="container pull"><div class="card"><div class="toolbar">' + periodBar() + '<select class="input" id="rp" style="width:auto" aria-label="โครงการ"><option value="">ทุกโครงการ</option>' + P().map(function (p) { return '<option value="' + p.ProjectKey + '"' + (pf === p.ProjectKey ? ' selected' : '') + '>' + esc(p.Label) + '</option>'; }).join('') + '</select><select class="input" id="rg" style="width:auto" aria-label="รูปแบบ"><option value="month"' + (S.gran === 'month' ? ' selected' : '') + '>รายเดือน</option><option value="year"' + (S.gran === 'year' ? ' selected' : '') + '>รายปี</option></select><span class="grow"></span><button class="btn sm" id="rcsv">⬇️ ดาวน์โหลด CSV</button><button class="btn sm" id="rprint">🖨️ พิมพ์/PDF</button></div></div>' +
      '<div class="grid g4" style="margin-top:1.1rem">' + kpi('🌍', '#10b981', 'ก๊าซเรือนกระจกที่ลดได้', '<span data-to="' + c.v + '" data-d="2">0</span>', c.u, function () { return Trace.co2Spec({ title: 'ก๊าซเรือนกระจกที่ลดได้ · ' + pl, bucket: s, projects: list, set: set, period: pl }); }, dl(tr.co2, function (x) { return x.total.co2; })) +
      kpi('🌳', '#65a30d', 'เทียบเท่าต้นไม้ (ต้น/ปี)', '<span data-to="' + (tr.co2 / (set.Co2AbsorbedPerTreeKgYear || 20)) + '">0</span>', 'ต้น', function () { var k = set.Co2AbsorbedPerTreeKgYear || 20; return { title: 'เทียบเท่าต้นไม้ · ' + pl, value: nf(tr.co2 / k, 0) + ' ต้น/ปี', steps: ['ก๊าซเรือนกระจกที่ลดได้รวม <b>' + auto(tr.co2) + ' kgCO₂e</b> (ดูการ์ดแรก)', '÷ ต้นไม้ 1 ต้นดูดซับ <b>' + k + ' kgCO₂/ปี</b>', '= <b>' + nf(tr.co2 / k, 0) + ' ต้น</b>'] }; }, dl(tr.co2, function (x) { return x.total.co2; })) +
      kpi('♻️', '#0d9488', 'ขยะ/วัสดุที่จัดการ', '<span data-to="' + tr.kg + '">0</span>', 'กก.', function () { return Trace.sumSpec({ title: 'ขยะ/วัสดุที่จัดการ · ' + pl, unit: 'กก.', bucket: s, projects: list, period: pl, cols: [['กก.', function (t) { return t.kg; }]], steps: ['รวมน้ำหนักเป็น กก. จากโครงการที่วัดเป็นน้ำหนัก: ตลับหมึก (ตลับ × ' + set.CartridgeWeightPerUnitKg + ' กก.), ปฏิทิน/กระดาษรีไซเคิล, เศษอาหาร (EM), ใบไม้ (ปุ๋ยหมัก)'] }); }, dl(tr.kg, function (x) { return x.total.kg; })) +
      kpi('💰', '#0891b2', 'มูลค่าที่เกิดขึ้น/ประหยัดได้', '<span data-to="' + (tr.baht + tr.saved) + '">0</span>', 'บาท', function () { return Trace.sumSpec({ title: 'มูลค่าที่เกิดขึ้น/ประหยัดได้ · ' + pl, unit: 'บาท', bucket: s, projects: list, period: pl, sumAll: true, cols: [['รายรับ/มูลค่า (บาท)', function (t) { return t.baht; }], ['ประหยัดค่ากำจัด (บาท)', function (t) { return t.saved; }]], steps: ['รายรับ/มูลค่า = เงินจากรอบขาย และมูลค่าของที่แบ่งปัน', 'ประหยัดค่ากำจัด = น้ำหนักตลับ × ' + set.CartridgeDisposalCostPerKg + ' บาท/กก.'] }); }, dl(tr.baht + tr.saved, function (x) { return x.total.baht + x.total.saved; })) + '</div>' +
      '<div class="card" style="margin-top:1.1rem"><h3>' + (S.gran === 'month' ? 'รายเดือน' : 'รายปี') + ' — ก๊าซเรือนกระจกที่ลดได้ (kgCO₂e)</h3>' + (S.gran === 'year' ? '<p class="small muted" style="margin:0">' + Y.note + '</p>' : '') + chart + '</div>' +
      cmpTable(list, s, ps) + reportGoals(list, s, months) + '<div class="card" style="margin-top:1.1rem"><h3>สรุปรายโครงการ</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>โครงการ</th><th class="r">ปริมาณ</th><th class="r">จำนวนรายการ</th><th class="r">kgCO₂e</th><th class="r">สัดส่วน</th><th class="r">ต้นไม้เทียบเท่า</th><th class="r">มูลค่า (บาท)</th></tr></thead><tbody>' + rows + '</tbody><tfoot><tr><td>รวม</td><td></td><td class="r num">' + nf(tr.n) + '</td><td class="r num">' + auto(tr.co2) + '</td><td class="r">100%</td><td class="r num">' + nf(tr.trees, 2) + '</td><td class="r num">' + nf(tr.baht + tr.saved) + '</td></tr></tfoot></table></div></div>' +
      '<div class="card" style="margin-top:1.1rem"><h3>' + (S.gran === 'month' ? 'ตารางรายเดือน' : 'ตารางรายปี') + '</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + (S.gran === 'month' ? 'เดือน' : 'ปี') + '</th><th class="r">kgCO₂e</th><th class="r">กระดาษ (แผ่น)</th><th class="r">น้ำมัน (ลิตร)</th><th class="r">ขยะ/วัสดุ (กก.)</th><th class="r">มูลค่า (บาท)</th></tr></thead><tbody>' + prow + '</tbody></table></div></div>' +
      '<div class="card method" style="margin-top:1.1rem"><h3>ที่มาและข้อจำกัดของตัวเลข</h3><p class="small muted">ตัวเลขทั้งหมดคำนวณจากรายการที่ผู้ดูแลระบบอนุมัติแล้ว × ค่าแปลงที่ตั้งไว้ด้านล่าง (ผู้ดูแลระบบปรับได้) ค่าตั้งต้นยกมาจากระบบเดิมของหน่วยงาน ควรตรวจสอบกับแหล่งอ้างอิง เช่น องค์การบริหารจัดการก๊าซเรือนกระจก (อบก./TGO) ก่อนนำไปรายงานภายนอก ค่า EM/ปุ๋ยหมักยังเป็น 0 จึงแสดงเป็นปริมาณขยะที่จัดการ ไม่รวมในก๊าซที่ลดได้</p><div class="tbl-wrap"><table class="tbl"><thead><tr><th>รายการ</th><th class="r">ค่า</th><th>หน่วย</th></tr></thead><tbody>' + factors.map(function (f) { return '<tr><td>' + f[0] + '</td><td class="r num">' + auto(f[1]) + '</td><td>' + f[2] + '</td></tr>'; }).join('') + '</tbody></table></div><h3 style="margin-top:1.2rem">สูตรรายโครงการ</h3><ul class="small muted">' + P().map(function (p) { return '<li><b>' + esc(p.Label) + ':</b> ' + esc(formula(p)) + '</li>'; }).join('') + '</ul></div></div>';
  }
  function bindReport() {
    $('#rp').onchange = function (e) { S.repProject = e.target.value; route(); }; $('#rg').onchange = function (e) { S.gran = e.target.value; route(); };
    $('#rprint').onclick = function () { w.print(); };
    $('#rcsv').onclick = function () {
      var pf = S.repProject, s = sum(pf ? { project: pf } : {}), months = monthsOfRange(), rows = [['ช่วงเวลา', 'โครงการ', 'ปริมาณ', 'หน่วย', 'kgCO2e', 'ต้นไม้เทียบเท่า', 'มูลค่า (บาท)', 'จำนวนรายการ']];
      months.forEach(function (x) { var b = s.byMonth[x.y + '-' + x.m]; if (!b) return; P().forEach(function (p) { var t = b.byProject[p.ProjectKey]; if (t && (!pf || pf === p.ProjectKey)) rows.push([x.y + '-' + (x.m < 10 ? '0' : '') + x.m, p.Label, +t.q.toFixed(3), unitOf(p), +t.co2.toFixed(3), +t.trees.toFixed(3), +(t.baht + t.saved).toFixed(2), t.n]); }); });
      U.csv('รายงานสิ่งแวดล้อม_' + periodSlug() + '.csv', rows);
    };
  }

  /* ------------------------------- โครงการหลัก ------------------------------- */
  function viewInitiatives() {
    var snaps = S.boot.initiatives.map(iniSnap).filter(function (x) { return x.active; }), arch = function (x) { return !!Number(x.i.IsArchived); };
    var list = snaps.filter(function (x) { return S.iniFilter === 'archived' ? arch(x) : !arch(x) && (S.iniFilter === 'all' || (x.known ? x.status : 'none') === S.iniFilter); });
    var counts = {}; snaps.forEach(function (x) { var k = arch(x) ? 'archived' : x.known ? x.status : 'none'; counts[k] = (counts[k] || 0) + 1; });
    var known = list.filter(function (x) { return x.known; }), total = known.reduce(function (a, x) { return a + x.progress; }, 0), avg = known.length ? total / known.length : 0;
    var months = monthsOfRange(), sAll = sum();
    var chips = [['all', 'ทั้งหมด'], ['ongoing', 'กำลังดำเนินการ'], ['delayed', 'ล่าช้า'], ['done', 'เสร็จสมบูรณ์'], ['planned', 'วางแผน']].concat(counts.none || S.iniFilter === 'none' ? [['none', 'ไม่มีข้อมูล ณ สิ้นช่วง']] : [], [['archived', 'เก็บถาวร']]).map(function (c) { return '<button class="btn sm ' + (S.iniFilter === c[0] ? 'primary' : '') + '" data-if="' + c[0] + '">' + c[1] + (c[0] !== 'all' && counts[c[0]] ? ' (' + counts[c[0]] + ')' : '') + '</button>'; }).join('');
    var cards = list.map(function (x) {
      var i = x.i, st = iniSt(x), last = x.logs[0], at = (i.Logs || []).filter(function (l) { return String(l.LogDate).slice(0, 10) <= x.asOf; })[0], pg = x.plan, prog = x.known ? nf(x.progress) + '%' : '–', lp = i.LinkedKey && proj(i.LinkedKey), lg = lp && goalStats(lp, months, sAll);
      return '<div class="card ini st-' + (x.status || 'planned') + ' tilt reveal"><div class="meta"><span class="chip ' + st[1] + '">' + st[0] + '</span>' + (i.Category ? '<span class="chip">' + esc(i.Category) + '</span>' : '') + '</div><h3>' + esc(i.Name) + '</h3><div class="small muted">' + esc(i.Department || '') + '</div><div' + SA(SPEC(i.Name + ' — ความคืบหน้า', prog, [x.past ? 'ช่วงที่เลือกสิ้นสุดแล้ว จึงใช้ค่าจากบันทึกล่าสุดที่ไม่เกิน ' + U.dateTH(x.asOf) + (x.known ? '' : ' — <b>ยังไม่มีบันทึกก่อนวันนั้น</b>') : U.Ini.isKpi(i) ? 'คำนวณจากตัวชี้วัด "' + esc(i.KpiName) + '": (ค่าที่ทำได้ ' + auto(i.KpiActual) + ' − ค่าฐาน ' + auto(i.KpiBaseline) + ') ÷ (ค่าเป้าหมาย ' + auto(i.KpiTarget) + ' − ค่าฐาน ' + auto(i.KpiBaseline) + ') × 100 = <b>' + nf(i.Progress) + '%</b>' : 'ร้อยละของงานที่แล้วเสร็จ <b>ผู้ดูแลระบบประเมินและบันทึกเอง</b> (โครงการนี้ไม่ได้ตั้งตัวชี้วัดเป็นตัวเลข)', pg ? '<b>แผนตามเวลา</b> = วันที่ผ่านไปตั้งแต่ ' + U.dateTH(i.StartDate) + ' ถึง ' + U.dateTH(x.asOf) + ' ÷ ระยะเวลาทั้งหมดถึง ' + U.dateTH(i.TargetDate) + ' = ' + nf(pg.plan, 1) + '%' + (pg.ratio != null ? ' → ทำได้ ' + nf(x.progress) + ' ÷ ' + nf(pg.plan, 1) + ' = <b>' + U.pct(pg.ratio) + ' ของแผน</b>' : '') : 'ไม่มีวันเริ่มหรือกำหนดเสร็จ จึงเทียบกับแผนตามเวลาไม่ได้', 'บันทึกที่ใช้' + (at ? ' เมื่อ ' + U.dateTH(at.LogDate) : '') + ' · สถานะ: ' + esc(st[0])], function () { var rs = (i.Logs || []).map(function (l) { return [U.dateTH(l.LogDate), nf(l.Progress) + '%', esc(String(l.StatusText).slice(0, 80))]; }); return rs.length ? Trace.table(['วันที่', 'ความคืบหน้า', 'ข้อความ'], rs) : '<p class="muted">ยังไม่มีประวัติ</p>'; })) + '><div class="row" style="display:flex;justify-content:space-between" ><span class="small muted">ความคืบหน้า</span><b>' + prog + '</b></div>' + U.Ini.bar(x.progress, pg) + '</div><div class="goal-line"><span>' + esc(x.known ? U.Ini.planText(pg) : 'ยังไม่มีบันทึกความคืบหน้าก่อนสิ้นช่วงนี้') + '</span>' + U.Ini.chip(pg) + '</div>' + (x.change ? '<div class="small muted">เปลี่ยนแปลงในช่วงนี้ <b>' + (x.change > 0 ? '+' : '') + nf(x.change) + ' จุด</b></div>' : '') + (x.known && x.kpiText ? '<div class="small">🎯 ' + esc(x.kpiText) + '</div>' : '') + (lg && lg.pct != null ? '<div class="small muted">ผลจริงของโครงการย่อย ' + esc(lp.Label) + ': <b>' + U.pct(lg.pct) + '</b> ของ' + goalRef(lg) + '</div>' : '') + (last ? '<p class="small" style="margin:0"><span class="muted">' + U.dateTH(last.LogDate) + ':</span> ' + esc(String(last.StatusText).slice(0, 140)) + (String(last.StatusText).length > 140 ? '…' : '') + '</p>' : '') + '<div class="toolbar"><button class="btn sm" data-ini="' + esc(i.InitiativeID) + '">รายละเอียด</button><a class="btn sm" href="#/exec/initiatives" data-irpick="' + esc(i.InitiativeID) + '">📄 ออกรายงาน</a>' + (i.LinkedKey && proj(i.LinkedKey) ? '<a class="btn sm" href="#/project/' + i.LinkedKey + '">ดูผลโครงการ →</a>' : '') + '</div></div>';
    }).join('') || '<p class="muted">ไม่มีรายการในช่วงนี้</p>';
    return '<section class="page-head"><div class="container"><span class="eyebrow" style="color:#6ee7b7">ติดตามโครงการ</span><h1>ความคืบหน้าโครงการหลักด้านสิ่งแวดล้อม</h1><p>โครงการพลังงาน น้ำ ขยะ และทรัพยากร ที่งานสิ่งแวดล้อมติดตามอย่างต่อเนื่อง<br>' + periodLabel() + ' · ' + iniAsOf() + '</p></div></section><div class="container pull"><div class="card">' + periodBar() + '<div class="toolbar" style="margin-top:.8rem">' + chips + '<span class="grow"></span><span class="small muted"' + SA(SPEC('ความคืบหน้าเฉลี่ยโครงการหลัก', nf(avg) + '%', ['เฉลี่ยจาก "ความคืบหน้า" ของ ' + known.length + ' โครงการที่กำลังแสดงอยู่ตามตัวกรองปัจจุบัน (' + iniAsOf() + ')' + (known.length < list.length ? ' ไม่รวม ' + (list.length - known.length) + ' โครงการที่ไม่มีข้อมูล' : ''), 'เฉลี่ยแบบไม่ถ่วงน้ำหนัก (ทุกโครงการนับเท่ากัน) · ผลรวม ' + nf(total) + ' ÷ ' + known.length], function () { return known.length ? Trace.table(['โครงการหลัก', 'สถานะ', 'ความคืบหน้า'], known.map(function (x) { return [esc(x.i.Name), esc(iniSt(x)[0]), nf(x.progress) + '%']; })) : ''; })) + '>ความคืบหน้าเฉลี่ย ' + nf(avg) + '%</span><span class="chip info">' + (U.Ini.summary(list.map(function (x) { return x.plan; })).text || 'ยังไม่มีโครงการที่ถึงกำหนดเริ่ม') + '</span><a class="btn sm primary" href="#/exec/initiatives" data-irpick="' + esc(list.map(function (x) { return x.i.InitiativeID; }).join(',')) + '">📄 ออกรายงานความคืบหน้า</a></div></div><div class="grid g-auto" style="margin-top:1.1rem;grid-template-columns:repeat(auto-fill,minmax(320px,1fr))">' + cards + '</div></div>';
  }
  function iniSt(x) { return x.known ? ST[x.status] || ST.planned : ['ไม่มีข้อมูล ณ สิ้นช่วง', '']; }
  function iniModal(id) {
    var i = S.boot.initiatives.filter(function (x) { return x.InitiativeID === id; })[0]; if (!i) return; var x = iniSnap(i), st = iniSt(x), rest = (i.Logs || []).filter(function (l) { return x.logs.indexOf(l) < 0; });
    var tl = function (ls) { return ls.map(function (l) { return '<div class="st-' + l.Status + '"><div class="small muted">' + U.dateTH(l.LogDate) + ' · ' + nf(l.Progress) + '%' + (l.Actual !== '' && l.Actual != null ? ' (' + auto(l.Actual) + ' ' + esc(i.KpiUnit || '') + ')' : '') + '</div>' + esc(l.StatusText) + '</div>'; }).join(''); };
    U.modal('<div class="modal-h"><div><span class="chip ' + st[1] + '">' + st[0] + '</span><h3 style="margin-top:.4rem">' + esc(i.Name) + '</h3></div><button class="icon-btn" onclick="U.closeModal()" aria-label="ปิด">✕</button></div>' +
      '<dl class="kv"><dt>หน่วยงาน</dt><dd>' + esc(i.Department || '-') + '</dd><dt>ช่วงเวลา</dt><dd>' + U.dateTH(i.StartDate) + ' – ' + U.dateTH(i.TargetDate) + '</dd><dt>ข้อมูล ณ</dt><dd>' + U.dateTH(x.asOf) + '</dd><dt>ความคืบหน้า</dt><dd><b>' + (x.known ? nf(x.progress) + '%' : 'ไม่มีข้อมูล') + '</b></dd>' + (x.known ? '<dt>เทียบแผน</dt><dd>' + esc(U.Ini.planText(x.plan)) + ' ' + U.Ini.chip(x.plan) + '</dd>' : '') + (x.known && x.kpiText ? '<dt>ตัวชี้วัด</dt><dd>' + esc(x.kpiText) + '</dd>' : '') + (i.Stage && !x.past ? '<dt>ขั้นตอน</dt><dd>' + esc(i.Stage) + '</dd>' : '') + '</dl>' + (i.Description ? '<p style="margin-top:1rem">' + esc(i.Description) + '</p>' : '') +
      '<h4 style="margin-top:1rem">ประวัติความคืบหน้า · ' + periodLabel() + '</h4><div class="tl">' + (tl(x.logs) || '<span class="muted">ไม่มีบันทึกในช่วงนี้</span>') + '</div>' + (rest.length ? '<details style="margin-top:.8rem"><summary class="small" style="cursor:pointer">บันทึกนอกช่วงที่เลือก (' + rest.length + ')</summary><div class="tl" style="margin-top:.6rem">' + tl(rest) + '</div></details>' : ''), { wide: true });
  }

  /* ------------------------------- ติดต่อ / ความเป็นส่วนตัว ------------------------------- */
  function viewContact() {
    var set = sett();
    return '<section class="page-head"><div class="container"><span class="eyebrow" style="color:#6ee7b7">ติดต่อ</span><h1>สอบถามและติดต่อ</h1><p>' + esc(set.OwnerUnit) + '</p></div></section><div class="container pull grid g2" style="max-width:1000px;align-items:start"><div class="card"><form id="qf" class="form" novalidate><div class="row2"><div class="field"><label class="req" for="q-name">ชื่อ</label><input id="q-name" name="name" maxlength="120"></div><div class="field"><label class="req" for="q-contact">อีเมล/โทรศัพท์</label><input id="q-contact" name="contact" maxlength="120"></div></div><div class="field"><label for="q-topic">เรื่อง</label><select id="q-topic" name="topic"><option value="">ทั่วไป</option>' + P().map(function (p) { return '<option>' + esc(p.Label) + '</option>'; }).join('') + '</select></div><div class="field"><label class="req" for="q-q">ข้อความ</label><textarea id="q-q" name="question" rows="5" maxlength="1500"></textarea></div><div class="hp" aria-hidden="true"><input name="hp" tabindex="-1" autocomplete="off"></div><div id="q-msg"></div><button class="btn primary" type="submit">ส่งข้อความ</button></form></div><div class="card"><h3>ช่องทางติดต่อ</h3><dl class="kv"><dt>หน่วยงาน</dt><dd>' + esc(set.HospitalName) + '</dd><dt>ผู้ดูแล</dt><dd>' + esc(set.OwnerUnit) + '</dd>' + (set.ContactPhone ? '<dt>โทรศัพท์</dt><dd>' + esc(set.ContactPhone) + '</dd>' : '') + (set.ContactEmail ? '<dt>อีเมล</dt><dd>' + esc(set.ContactEmail) + '</dd>' : '') + '</dl><p class="small muted" style="margin-top:1rem">ข้อความของท่านจะถูกส่งถึงผู้ดูแลระบบ เราจะติดต่อกลับตามช่องทางที่ระบุ</p></div></div>';
  }
  function bindContact() {
    $('#qf').onsubmit = function (e) { e.preventDefault(); var d = Object.fromEntries(new FormData(e.target).entries()); API.call('inquiry', d).then(function () { e.target.innerHTML = '<div class="done-box"><div class="big">💌</div><h2>ส่งข้อความเรียบร้อย</h2><p class="muted">ขอบคุณที่ติดต่อ เราจะตอบกลับโดยเร็วที่สุด</p></div>'; }).catch(function (er) { $('#q-msg').innerHTML = '<div class="alert bad" role="alert">' + esc(er.message) + '</div>'; }); };
  }
  function viewPrivacy() {
    return '<section class="page-head"><div class="container"><span class="eyebrow" style="color:#6ee7b7">PDPA</span><h1>ประกาศการคุ้มครองข้อมูลส่วนบุคคล</h1><p>ฉบับ ' + Core.NOTICE_VERSION + '</p></div></section><div class="container pull" style="max-width:820px"><div class="card"><div class="alert warn" style="margin-bottom:1rem">ข้อความนี้เป็นแบบร่างเริ่มต้นของระบบ ควรให้ผู้รับผิดชอบด้านกฎหมาย/DPO ของโรงพยาบาลตรวจทานก่อนใช้งานจริง</div><h3>ข้อมูลที่เก็บ</h3><p>ชื่อ-นามสกุล รหัสพนักงาน/รหัสสมาชิก หน่วยงาน เบอร์โทร อีเมล (เฉพาะที่ท่านกรอก) และข้อมูลปริมาณที่ท่านบันทึกในโครงการ</p><h3>วัตถุประสงค์</h3><p>เพื่อตรวจสอบความถูกต้องของการบันทึกข้อมูล สรุปผลด้านสิ่งแวดล้อมและก๊าซเรือนกระจก และติดต่อประสานงานเกี่ยวกับโครงการ</p><h3>การเปิดเผย</h3><p>หน้าสาธารณะแสดงเฉพาะข้อมูลสรุปรวม และชื่อหน่วยงานของข้อมูลที่ได้รับอนุมัติ ไม่แสดงชื่อ เบอร์โทร หรืออีเมลของบุคคล</p><h3>ระยะเวลาเก็บ</h3><p>เก็บไว้เท่าที่จำเป็นต่อการดำเนินโครงการและการรายงานผล</p><h3>สิทธิของเจ้าของข้อมูล</h3><p>ท่านมีสิทธิขอเข้าถึง แก้ไข หรือลบข้อมูลของท่าน โดยติดต่อผู้ดูแลระบบตามหน้า <a href="#/contact">ติดต่อ</a></p></div></div>';
  }
  function notFound() { return '<div class="container section center"><div class="big" style="font-size:4rem">🍃</div><h2>ไม่พบหน้าที่ต้องการ</h2><a class="btn primary" href="#/">กลับหน้าแรก</a></div>'; }

  /* ------------------------- ส่วนเฉพาะของแต่ละโครงการ ------------------------- */
  var TIER_ICON = { gold: '🥇', silver: '🥈', bronze: '🥉', member: '🌱', none: '' };
  function tierChip(t) { return '<span class="chip t-' + t + '">' + (TIER_ICON[t] ? TIER_ICON[t] + ' ' : '') + esc(Core.TIER_LABEL[t]) + '</span>'; }
  var TYPE_TH = { staff: '', dept: 'หน่วยงาน', 'public': 'ประชาชน', company: 'องค์กรภายนอก' };

  function ftfSection(p, b) {
    var cnt = b.counts, tiers = b.tiers.slice().reverse(), ppg = b.pointsPerGallon, set = sett();
    var cards = [['gold', cnt.gold], ['silver', cnt.silver], ['bronze', cnt.bronze], ['member', cnt.member]].map(function (c) {
      var min = (b.tiers.filter(function (t) { return t.key === c[0]; })[0] || {}).min;
      var tsp = SPEC(Core.TIER_LABEL[c[0]] + ' — จำนวนสมาชิก', c[1] + ' คน', ['แต้มของแต่ละคน = จำนวนแกลลอนที่<b>ส่งคืนแล้ว</b> × ' + ppg + ' แต้ม/แกลลอน (แกลลอนที่รับไปแต่ยังไม่ส่งไม่นับ)', 'ระดับนี้คือผู้ที่มีแต้มตั้งแต่ <b>' + nf(min) + ' แต้ม</b> (= ' + nf(min / ppg, 1) + ' แกลลอน) และยังไม่ถึงเกณฑ์ระดับที่สูงกว่า', 'เกณฑ์แต่ละระดับปรับได้ในหน้าตั้งค่าของผู้ดูแลระบบ'], function () {
        var rs = b.people.filter(function (e) { return e.tier === c[0]; }).map(function (e) { return [esc(e.name), nf(e.returned), nf(e.points)]; });
        return rs.length ? Trace.table(['ชื่อ (แสดงบางส่วน)', 'ส่งแล้ว (แกลลอน)', 'แต้ม'], rs) : '<p class="muted">ยังไม่มีสมาชิกในระดับนี้</p>';
      });
      return '<div class="kpi reveal tilt t-card t-' + c[0] + '"' + SA(tsp) + '><div class="ico">' + TIER_ICON[c[0]] + '</div><div class="v">' + c[1] + '<span class="u">คน</span></div><div class="l"><b>' + esc(Core.TIER_LABEL[c[0]]) + '</b><br>ตั้งแต่ ' + nf(min) + ' แต้ม (' + nf(min / ppg, 1) + ' แกลลอน / ' + nf(min / ppg * (set.FtfLitersPerGallon || 4)) + ' ลิตร)</div></div>';
    }).join('');
    var ladder = b.tiers.slice().sort(function (x, y) { return x.min - y.min; });
    var rows = b.people.map(function (e, i) {
      var next = ladder.filter(function (t) { return t.min > e.points; })[0], nextTxt = next ? 'อีก ' + nf((next.min - e.points) / ppg, 1) + ' แกลลอน → ' + Core.TIER_LABEL[next.key].replace('สมาชิก ', '') : (e.tier === 'gold' ? '🏆 สูงสุดแล้ว' : '');
      return '<tr data-ret="' + (e.returned > 0 ? 1 : 0) + '" data-out="' + (e.outstanding > 0 ? 1 : 0) + '"><td class="num">' + (i + 1) + '</td><td><b>' + esc(e.name) + '</b>' + (TYPE_TH[e.type] ? ' <span class="chip">' + TYPE_TH[e.type] + '</span>' : '') + '</td><td>' + (e.tier === 'none' ? '<span class="muted small">รอส่งแกลลอน</span>' : tierChip(e.tier)) + '</td><td class="r num"' + SA(SPEC(e.name + ' — แต้มสะสม', nf(e.points) + ' แต้ม', ['แต้ม = แกลลอนที่ส่งคืนแล้ว ' + nf(e.returned) + ' × ' + ppg + ' แต้ม/แกลลอน = <b>' + nf(e.points) + '</b>', 'รับแกลลอนเปล่าไป ' + nf(e.taken) + ' ใบ · ส่งแล้ว ' + nf(e.returned) + ' ใบ · ค้างส่ง = ' + nf(e.taken) + ' − ' + nf(e.returned) + ' = ' + nf(e.outstanding) + ' ใบ (ค้างส่งยังไม่ได้แต้ม)', 'ระดับ: ' + esc(Core.TIER_LABEL[e.tier] || '-') + ' (ดูเกณฑ์ที่การ์ดด้านบน)'])) + '><b>' + nf(e.points) + '</b></td><td class="r num">' + nf(e.taken) + '</td><td class="r num">' + nf(e.returned) + '</td><td class="r num">' + (e.outstanding ? '<span class="chip warn">' + nf(e.outstanding) + '</span>' : '-') + '</td><td class="small muted">' + nextTxt + '</td></tr>';
    }).join('');
    return '<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><span class="eyebrow">ระดับสมาชิก</span><h2>ผู้ร่วมโครงการและระดับของแต่ละคน</h2><p><b>แต้มและระดับสะสมตั้งแต่เริ่มโครงการ</b> ไม่เปลี่ยนตามช่วงเวลาที่เลือก<br>บริจาค 1 แกลลอน (' + (set.FtfLitersPerGallon || 4) + ' ลิตร) = <b>' + ppg + ' แต้ม</b> · เรียงจากแต้มมากไปน้อย · แสดงชื่อเพียงบางส่วนเพื่อความเป็นส่วนตัว</p></div></div>' +
      '<div class="grid g4">' + cards + '</div>' +
      '<div class="card reveal" style="margin-top:1.1rem"><div class="toolbar" style="margin-bottom:.8rem"><button class="btn sm primary" data-ftf="all">ทั้งหมด (' + b.totals.participants + ')</button><button class="btn sm" data-ftf="ret">ส่งแกลลอนแล้ว</button><button class="btn sm" data-ftf="out">รับแกลลอนเปล่าไปแล้ว ยังไม่ส่ง</button><span class="grow"></span><span class="small muted">รับแกลลอนเปล่า ' + nf(b.totals.taken) + ' ใบ · ส่งแล้ว ' + nf(b.totals.returned) + ' ใบ (' + nf(b.totals.returned * (set.FtfLitersPerGallon || 4)) + ' ลิตร)</span></div>' +
      '<div class="tbl-wrap"><table class="tbl" id="ftf-tbl"><thead><tr><th>#</th><th>ชื่อ</th><th>ระดับ</th><th class="r">แต้ม</th><th class="r">รับแกลลอนเปล่า</th><th class="r">ส่งแล้ว</th><th class="r">ค้างส่ง</th><th>เป้าหมายถัดไป</th></tr></thead><tbody>' + (rows || '<tr><td colspan="8" class="center muted" style="padding:2rem">ยังไม่มีผู้ร่วมโครงการ</td></tr>') + '</tbody></table></div></div></div></section>';
  }

  function salesSection(p) {
    var key = p.ProjectKey, allL = (S.boot.sales || []).filter(function (s) { return s.ProjectKey === key; }), list = allL.filter(function (s) { return inRange(s.SaleDate); }), pl = periodLabel();
    var collAll = Core.summarize(S.boot.agg, P(), sett(), { project: key }).byProject[key], outAll = allL.reduce(function (a, s) { return a + Number(s.Qty) + Number(s.QtyUnsellable || 0); }, 0);   // ยอดคงค้างต้องคิดตั้งแต่เริ่มระบบเสมอ
    var coll = sum({ project: key }).byProject[key], isCart = p.Metric === 'cartridge', u = allL[0] ? allL[0].Unit : (isCart ? 'ตลับ' : 'ลิตร');
    var sold = list.reduce(function (a, s) { return a + Number(s.Qty); }, 0), bad = list.reduce(function (a, s) { return a + Number(s.QtyUnsellable); }, 0), amt = list.reduce(function (a, s) { return a + Number(s.Amount); }, 0);
    var rounds = list.filter(function (s) { return Number(s.Qty) > 0; }), avg = sold > 0 ? amt / sold : 0, pending = isCart ? Math.max(0, collAll.q - outAll) : 0;
    var rtbl = function () { return list.length ? Trace.table(['วันที่', 'จำหน่ายได้ (' + esc(u) + ')', 'ไม่ได้ (' + esc(u) + ')', 'ราคา/หน่วย', 'ยอดเงิน (บาท)'], list.map(function (s) { return [U.dateTH(s.SaleDate), nf(s.Qty), nf(s.QtyUnsellable || 0), nf(s.UnitPrice, 2), nf(s.Amount)]; }), ['รวม ' + list.length + ' แถว', nf(sold), nf(bad), '', nf(amt)]) : '<p class="muted">ไม่มีรอบจำหน่ายในช่วงนี้</p>'; };
    var collNote = 'จำนวนที่หน่วยงาน/ผู้บริจาคส่งมอบเข้าโครงการนี้ในช่วง <b>' + pl + '</b>', nowNote = 'เป็น<b>ยอดปัจจุบัน</b> คิดจากทุกรายการตั้งแต่เริ่มระบบ ไม่เปลี่ยนตามช่วงเวลาที่เลือก';
    var tiles = isCart ? [
      ['📥', '#7c3aed', 'รับมาจากหน่วยงาน', coll.q, 'ตลับ', SPEC(p.Label + ' — รับมาในช่วงนี้', nf(coll.q) + ' ตลับ', [collNote, 'จาก ' + nf(coll.n) + ' รายการ ' + ONLY])],
      ['✅', '#059669', 'จำหน่ายได้', sold, 'ตลับ', SPEC(p.Label + ' — จำหน่ายได้', nf(sold) + ' ตลับ', ['ผลรวม "จำหน่ายได้" ของทุกรอบที่ผู้ดูแลบันทึก'], rtbl)],
      ['⚠️', '#dc2626', 'จำหน่ายไม่ได้', bad, 'ตลับ', SPEC(p.Label + ' — จำหน่ายไม่ได้', nf(bad) + ' ตลับ', ['ผลรวม "จำหน่ายไม่ได้" (ตลับที่ผู้ซื้อไม่รับ) ของทุกรอบ'], rtbl)],
      ['⏳', '#d97706', 'คงค้างรอจำหน่าย (ปัจจุบัน)', pending, 'ตลับ', SPEC(p.Label + ' — คงค้างรอจำหน่าย', nf(pending) + ' ตลับ', ['คงค้าง = รับมาทั้งหมด − จำหน่ายได้ − จำหน่ายไม่ได้', '= ' + nf(collAll.q) + ' − ' + nf(outAll) + ' = <b>' + nf(pending) + '</b> (ไม่ติดลบ)', nowNote])],
      ['💰', '#0891b2', 'รายได้ในช่วงนี้', amt, 'บาท', SPEC(p.Label + ' — รายได้ในช่วงนี้', nf(amt) + ' บาท', ['ผลรวม "ยอดเงิน" ของทุกรอบที่บันทึก'], rtbl)],
      ['🏷️', '#2563eb', 'ราคาเฉลี่ย', avg, 'บาท/ตลับ', SPEC(p.Label + ' — ราคาเฉลี่ย', nf(avg, 2) + ' บาท/ตลับ', ['ราคาเฉลี่ย = รายได้ในช่วงนี้ ÷ จำนวนที่จำหน่ายได้', '= ' + nf(amt) + ' ÷ ' + nf(sold) + ' = <b>' + nf(avg, 2) + '</b> (ถ่วงน้ำหนักตามปริมาณแต่ละรอบ)'], rtbl)]]
      : [
      ['🛢️', p.Color, p.Metric === 'kitchen' ? 'เก็บจากครัว' : 'รับบริจาค', coll.liters, 'ลิตร', SPEC(p.Label + ' — ปริมาณที่รับ/เก็บในช่วงนี้', nf(coll.liters) + ' ลิตร', [collNote, p.Metric === 'kitchen' ? 'ปี๊บ × ' + sett().KitchenLitersPerCan + ' ลิตร (ถ้ากรอกเป็นลิตรใช้ตามนั้น)' : 'แกลลอน × ' + sett().FtfLitersPerGallon + ' ลิตร (ถ้ากรอกเป็นลิตรใช้ตามนั้น)', 'จาก ' + nf(coll.n) + ' รายการ ' + ONLY])],
      ['🚚', '#d97706', 'ส่งแล้ว', sold, u, SPEC(p.Label + ' — ส่งแล้ว', nf(sold) + ' ' + u, ['ผลรวมปริมาณของทุกรอบที่ผู้ดูแลบันทึกการส่ง'], rtbl)],
      ['⏳', '#7c3aed', 'คงค้างรอส่ง (ปัจจุบัน)', Math.max(0, collAll.liters - outAll), 'ลิตร', SPEC(p.Label + ' — คงค้างรอส่ง', nf(Math.max(0, collAll.liters - outAll)) + ' ลิตร', ['คงค้าง = ปริมาณที่รับ/เก็บทั้งหมด − ที่ส่งแล้ว', '= ' + nf(collAll.liters) + ' − ' + nf(outAll) + ' = <b>' + nf(Math.max(0, collAll.liters - outAll)) + '</b> (ไม่ติดลบ)', nowNote])],
      ['🔁', '#2563eb', 'จำนวนรอบส่ง', rounds.length, 'รอบ', SPEC(p.Label + ' — จำนวนรอบส่ง', rounds.length + ' รอบ', ['นับรอบที่มีปริมาณมากกว่า 0 (รอบที่ไม่มีของไม่นับ)'], rtbl)],
      ['💰', '#0891b2', 'รายได้ในช่วงนี้', amt, 'บาท', SPEC(p.Label + ' — รายได้ในช่วงนี้', nf(amt) + ' บาท', ['ผลรวม "ยอดเงิน" ของทุกรอบที่บันทึก'], rtbl)],
      ['🏷️', '#059669', 'ราคาเฉลี่ย', avg, 'บาท/' + u, SPEC(p.Label + ' — ราคาเฉลี่ย', nf(avg, 2) + ' บาท/' + u, ['ราคาเฉลี่ย = รายได้ในช่วงนี้ ÷ ปริมาณที่ส่งแล้ว', '= ' + nf(amt) + ' ÷ ' + nf(sold) + ' = <b>' + nf(avg, 2) + '</b>'], rtbl)]];
    var asc = rounds.slice().reverse().slice(-24);
    var chart = asc.length > 1 ? Charts.bars({ labels: asc.map(function (s) { return U.ym(Number(s.SaleDate.slice(0, 4)), Number(s.SaleDate.slice(5, 7))); }), series: [{ name: 'ราคา/' + u, color: p.Color, values: asc.map(function (s) { return Number(s.UnitPrice); }) }], unit: 'บาท/' + u, height: 220, label: 'ราคาต่อหน่วยแต่ละรอบ', src: function (i) { var s = asc[i]; return U.Src.add(SPEC(p.Label + ' — รอบ ' + U.dateTH(s.SaleDate), nf(s.UnitPrice, 2) + ' บาท/' + u, ['จำหน่ายได้ ' + nf(s.Qty) + ' ' + esc(s.Unit) + ' · ยอดเงิน ' + nf(s.Amount) + ' บาท', 'ราคา/หน่วย = ' + nf(s.Amount) + ' ÷ ' + nf(s.Qty) + ' = <b>' + nf(s.UnitPrice, 2) + '</b> บาท (ค่าที่ผู้ดูแลบันทึกไว้ในรอบนี้)', 'แสดง ' + asc.length + ' รอบล่าสุดที่มีการจำหน่าย'])); } }) : '';
    var trs = list.map(function (s) {
      return '<tr><td>' + U.dateTH(s.SaleDate) + '</td><td>' + (Number(s.Qty) > 0 ? (s.BuyerType === 'shop' ? '🏪 ' : '👤 ') + esc(s.Buyer) : '<span class="muted">—</span>') + '</td><td class="r num">' + (Number(s.Qty) ? nf(s.Qty) + ' ' + esc(s.Unit) : '-') + '</td>' + (isCart ? '<td class="r num">' + (Number(s.QtyUnsellable) ? '<span class="chip bad">' + nf(s.QtyUnsellable) + '</span>' : '-') + '</td>' : '') + '<td class="r num">' + (Number(s.UnitPrice) ? nf(s.UnitPrice, 2) : '-') + '</td><td class="r num">' + (Number(s.Amount) ? nf(s.Amount) : '-') + '</td></tr>';
    }).join('');
    return '<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><span class="eyebrow">การจำหน่าย</span><h2>' + (isCart ? 'ตลับหมึก: รับมา จำหน่าย และราคาแต่ละรอบ' : 'รอบที่ส่ง การจำหน่าย และราคาแต่ละรอบ') + '</h2><p>' + pl + ' · ยอดคงค้างเป็นยอดปัจจุบัน<br>ชื่อบุคคลธรรมดาไม่แสดงต่อสาธารณะ แสดงเฉพาะร้านค้า/บริษัท</p></div></div><div class="grid g-auto" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr))">' +
      tiles.map(function (t) { return kpi(t[0], t[1], t[2], '<span data-to="' + t[3] + '" data-d="' + (t[4].indexOf('บาท/') === 0 ? 2 : 0) + '">0</span>', t[4], t[5]); }).join('') + '</div>' +
      '<div class="grid g-split" style="margin-top:1.1rem"><div class="card reveal"><h3>รายการแต่ละรอบ (' + list.length + ')</h3><div class="tbl-wrap" style="max-height:440px"><table class="tbl"><thead><tr><th>วันที่</th><th>ผู้ซื้อ</th><th class="r">จำหน่ายได้</th>' + (isCart ? '<th class="r">จำหน่ายไม่ได้</th>' : '') + '<th class="r">ราคา/หน่วย</th><th class="r">ยอดเงิน (บาท)</th></tr></thead><tbody>' + (trs || '<tr><td colspan="6" class="center muted" style="padding:1.5rem">ไม่มีรอบจำหน่ายในช่วงนี้</td></tr>') + '</tbody></table></div></div><div class="card reveal"><h3>ราคาต่อหน่วยตามรอบ</h3>' + (chart || '<p class="muted">ต้องมีอย่างน้อย 2 รอบจึงแสดงกราฟ</p>') + '</div></div></div></section>';
  }

  function shareSection(p) {
    var sh = S.boot.share || { items: [], out: [], totals: {} }, t = sh.totals, byDept = {}, pl = periodLabel();
    var outP = sh.out.filter(function (o) { return inRange(o.Date); }), outVal = outP.reduce(function (a, o) { return a + (o.Value || 0); }, 0);
    outP.forEach(function (o) { byDept[o.Dept] = (byDept[o.Dept] || 0) + o.Value; });
    var inStock = sh.items.filter(function (i) { return i.Qty > 0; });
    var stockTbl = function () { return inStock.length ? Trace.table(['รายการ', 'คงเหลือ', 'มูลค่า/หน่วย', 'มูลค่ารวม'], inStock.map(function (i) { return [esc(i.Name), nf(i.Qty, i.Qty % 1 ? 1 : 0) + ' ' + esc(i.Unit), nf(i.UnitValue || 0, 2), nf(i.Qty * (i.UnitValue || 0))]; }), ['รวม ' + inStock.length + ' รายการ', '', '', nf(inStock.reduce(function (a, i) { return a + i.Qty * (i.UnitValue || 0); }, 0))]) : '<p class="muted">ยังไม่มีของในคลัง</p>'; };
    var outTbl = function (rows) { return rows.length ? Trace.table(['วันที่', 'หน่วยงาน', 'รายการ', 'จำนวน', 'มูลค่า'], rows.map(function (o) { return [U.dateTH(o.Date), esc(o.Dept || '-'), esc(o.Item), nf(o.Qty, o.Qty % 1 ? 1 : 0) + ' ' + esc(o.Unit), nf(o.Value || 0)]; }), ['รวม ' + rows.length + ' ครั้ง', '', '', '', nf(rows.reduce(function (a, o) { return a + (o.Value || 0); }, 0))]) : '<p class="muted">ยังไม่มีรายการ</p>'; };
    var top = Object.keys(byDept).map(function (k) { return { label: k, value: byDept[k], src: U.Src.add(SPEC('คลังแบ่งปัน — ' + k, nf(byDept[k]) + ' บาท', ['มูลค่ารวมของที่หน่วยงานนี้เบิกไปแล้ว (จำนวน × มูลค่าต่อหน่วยของแต่ละรายการ) รวมทุกครั้งในช่วง ' + pl], function () { return outTbl(outP.filter(function (o) { return o.Dept === k; })); })) }; }).sort(function (a, b) { return b.value - a.value; }).slice(0, 8);
    var stock = sh.items.map(function (i) { return '<tr data-q="' + esc((i.Name + ' ' + i.Category).toLowerCase()) + '"><td><b>' + esc(i.Name) + '</b><div class="small muted">' + esc(i.Category) + '</div></td><td class="r num"><b>' + nf(i.Qty, i.Qty % 1 ? 1 : 0) + '</b> ' + esc(i.Unit) + '</td><td class="r num">' + (i.UnitValue ? nf(i.UnitValue, 2) : '-') + '</td><td class="r num">' + (i.UnitValue ? nf(i.Qty * i.UnitValue) : '-') + '</td></tr>'; }).join('');
    var outs = outP.slice(0, 80).map(function (o) { return '<tr><td class="small">' + U.dateTH(o.Date) + '</td><td>' + esc(o.Dept || '-') + '</td><td>' + esc(o.Item) + '</td><td class="r num">' + nf(o.Qty, o.Qty % 1 ? 1 : 0) + ' ' + esc(o.Unit) + '</td><td class="r num">' + (o.Value ? nf(o.Value) : '-') + '</td></tr>'; }).join('');
    return '<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><span class="eyebrow">คลังแบ่งปัน</span><h2>ของที่คงเหลือและหน่วยงานที่นำไปใช้</h2><p>ของคงเหลือเป็นยอดปัจจุบัน · การเบิกและมูลค่าที่แบ่งปันเป็นของช่วง ' + pl + '</p></div><div class="toolbar"><a class="btn primary" href="#/request?p=' + p.ProjectKey + '">📦 ขอเบิกของ</a><a class="btn" href="#/submit?p=' + p.ProjectKey + '">♻️ แจ้งของที่จะแบ่งปัน</a></div></div>' +
      '<div class="grid g4">' + kpi('📦', '#059669', 'รายการคงเหลือในคลัง', '<span data-to="' + (t.itemsInStock || 0) + '">0</span>', 'รายการ', SPEC('คลังแบ่งปัน — รายการคงเหลือ', nf(t.itemsInStock || 0) + ' รายการ', ['นับรายการวัสดุที่ยังมีจำนวนคงเหลือมากกว่า 0 ในคลัง', 'คงเหลือ = จำนวนที่แบ่งปันเข้าคลัง − จำนวนที่เบิกออก (เมื่อผู้ดูแลกด "รับแล้ว")'], stockTbl)) + kpi('💎', '#0891b2', 'มูลค่าของคงเหลือ', '<span data-to="' + (t.stockValue || 0) + '">0</span>', 'บาท', SPEC('คลังแบ่งปัน — มูลค่าของคงเหลือ', nf(t.stockValue || 0) + ' บาท', ['มูลค่า = Σ (จำนวนคงเหลือ × มูลค่าต่อหน่วย) ของทุกรายการ', 'รายการที่ไม่มีมูลค่าต่อหน่วยนับเป็น 0'], stockTbl)) + kpi('🤝', '#7c3aed', 'แบ่งปันในช่วงนี้', '<span data-to="' + outP.length + '">0</span>', 'ครั้ง', SPEC('คลังแบ่งปัน — จำนวนครั้งที่แบ่งปัน', nf(outP.length) + ' ครั้ง', ['นับจำนวนครั้งที่มีการเบิกของออกจากคลังในช่วง ' + pl + ' (หนึ่งรายการเบิก = 1 ครั้ง)', 'สะสมตั้งแต่เริ่มระบบ ' + nf(t.outCount || 0) + ' ครั้ง'], function () { return outTbl(outP); })) + kpi('💰', '#d97706', 'มูลค่าที่แบ่งปันในช่วงนี้', '<span data-to="' + outVal + '">0</span>', 'บาท', SPEC('คลังแบ่งปัน — มูลค่าที่แบ่งปันแล้ว', nf(outVal) + ' บาท', ['มูลค่า = Σ (จำนวนที่เบิก × มูลค่าต่อหน่วย) ของการเบิกในช่วง ' + pl, 'นับเป็นมูลค่าที่ประหยัดจากการไม่ต้องซื้อใหม่', 'สะสมตั้งแต่เริ่มระบบ ' + nf(t.outValue || 0) + ' บาท'], function () { return outTbl(outP); })) + '</div>' +
      '<div class="grid g2" style="margin-top:1.1rem;align-items:start"><div class="card reveal"><div class="toolbar"><h3 style="margin:0">ของคงเหลือในคลัง</h3><span class="grow"></span><input class="input" id="sh-q" placeholder="ค้นหารายการ" style="width:180px"></div><div class="tbl-wrap" style="margin-top:.8rem;max-height:460px"><table class="tbl" id="sh-tbl"><thead><tr><th>รายการ</th><th class="r">คงเหลือ</th><th class="r">มูลค่า/หน่วย</th><th class="r">มูลค่ารวม</th></tr></thead><tbody>' + (stock || '<tr><td colspan="4" class="center muted" style="padding:1.5rem">ยังไม่มีของในคลัง</td></tr>') + '</tbody></table></div></div>' +
      '<div class="card reveal"><h3>หน่วยงานที่นำไปใช้ (มูลค่า)</h3>' + (top.length ? Charts.hbars(top, p.Color, 'บาท') : '<p class="muted">ยังไม่มีข้อมูล</p>') + '<h3 style="margin-top:1.2rem">ประวัติการเบิกในช่วงนี้</h3><div class="tbl-wrap" style="max-height:300px"><table class="tbl"><thead><tr><th>วันที่</th><th>หน่วยงาน</th><th>รายการ</th><th class="r">จำนวน</th><th class="r">มูลค่า</th></tr></thead><tbody>' + (outs || '<tr><td colspan="5" class="center muted" style="padding:1rem">ไม่มีการเบิกในช่วงนี้</td></tr>') + '</tbody></table></div></div></div></div></section>';
  }

  var BT_STAGE = { 1: 'ขั้นที่ 1', 2: 'ขั้นที่ 2', 3: 'ระยะบ่ม', ready: 'พร้อมเก็บ', notstarted: 'ยังไม่เริ่ม' };
  function batchCard(b, p, today) {
    var info = Core.batchInfo(b, today, b.LastCheck), unit = b.YieldUnit, st = b.Stock, rd = Number(b.ReadyDays), h = '';
    var head = '<div class="toolbar"><h3 style="margin:0">รอบที่ ' + b.BatchNo + '</h3>' + ({ planned: '<span class="chip">📅 วางแผน</span>', fermenting: info.stage === 'ready' ? '<span class="chip ok">✅ พร้อมเก็บ' + (info.overdue ? ' (เลยกำหนด ' + (-info.daysLeft) + ' วัน)' : '') + '</span>' : '<span class="chip info">🔄 กำลังหมัก · ' + BT_STAGE[info.stage] + '</span>', harvested: '<span class="chip ok">📦 เก็บเกี่ยวแล้ว</span>' })[b.Status] + '</div>';
    if (b.Status === 'planned') {
      return '<div class="card reveal bt" style="--c:' + p.Color + '">' + head + '<p class="small muted" style="margin:.5rem 0 0">กำหนดเริ่มหมัก <b>' + U.dateTH(b.StartDate) + '</b> ' + (info.daysToStart >= 0 ? '(อีก ' + info.daysToStart + ' วัน)' : '(เลยกำหนดเริ่ม ' + (-info.daysToStart) + ' วัน)') + '<br>คาดว่าพร้อมเก็บ ' + U.dateTH(Core.addDays(b.StartDate, rd)) + '</p></div>';
    }
    var marks = [Number(b.Stage1Days), Number(b.Stage2Days), rd].map(function (d, i) { return '<div class="bt-m" style="left:' + (d / rd * 100) + '%"><span>' + ['วัน ' + d + '<br>ขั้น 1', 'วัน ' + d + '<br>ขั้น 2', 'วัน ' + d + '<br>พร้อมเก็บ'][i] + '</span></div>'; }).join('');
    var pct = b.Status === 'harvested' ? 100 : Math.round(info.progress * 100);
    h = '<div class="bt-bar"' + SA(SPEC('รอบที่ ' + b.BatchNo + ' — ความคืบหน้าการหมัก', pct + '%', b.Status === 'harvested' ? ['เก็บเกี่ยวแล้ว จึงแสดง 100%'] : ['ความคืบหน้า = วันที่หมักมาแล้ว ÷ จำนวนวันที่ใช้จนพร้อมเก็บ', '= ' + (info.day != null ? info.day : '-') + ' ÷ ' + rd + ' วัน', 'วันครบขั้นที่ 1 = วัน ' + Number(b.Stage1Days) + ' · ขั้นที่ 2 = วัน ' + Number(b.Stage2Days) + ' · พร้อมเก็บ = วัน ' + rd + ' (นับจากวันเริ่มหมัก ' + U.dateTH(b.StartDate) + ')'])) + '><i style="width:' + pct + '%"></i>' + marks + '</div>';
    var line = '<dl class="kv small"><dt>เริ่มหมัก</dt><dd>' + U.dateTH(b.StartDate) + (info.day != null ? ' (วันที่ ' + info.day + ')' : '') + '</dd><dt>พร้อมเก็บ</dt><dd>' + U.dateTH(info.readyDate) + (b.Status === 'fermenting' && !info.overdue && info.daysLeft > 0 ? ' · อีก <b>' + info.daysLeft + '</b> วัน' : '') + '</dd><dt>วัตถุดิบ</dt><dd>' + nf(b.InputKg) + ' กก.' + (Number(b.Containers) ? ' · ' + nf(b.Containers) + (b.YieldUnit === 'ลิตร' ? ' ถัง' : ' กอง') : '') + '</dd>' +
      '<dt>ผลผลิตคาดการณ์</dt><dd>' + nf(b.ExpectedYield, 1) + ' ' + unit + '</dd>' + (b.Status === 'harvested' ? '<dt>ผลผลิตจริง</dt><dd><b>' + nf(b.ActualYield, 1) + ' ' + unit + '</b>' + (Number(b.ExpectedYield) ? ' (' + nf(b.ActualYield / b.ExpectedYield * 100) + '% ของที่คาด)' : '') + '</dd><dt>เก็บเมื่อ</dt><dd>' + U.dateTH(b.HarvestDate) + '</dd>' : (info.nextCheck ? '<dt>ตรวจครั้งถัดไป</dt><dd>' + U.dateTH(info.nextCheck) + (info.checkDue ? ' <span class="chip warn">ถึงกำหนด</span>' : '') + '</dd>' : '')) + '</dl>';
    var stock = b.Status === 'harvested' ? '<div class="alert ' + (st.remaining > 0 ? 'ok' : 'info') + ' small"' + SA(SPEC('รอบที่ ' + b.BatchNo + ' — คงเหลือ', nf(st.remaining, 1) + ' ' + unit, ['คงเหลือ = ผลผลิตจริง − ส่งมอบให้ผู้ขอรับ − นำไปใช้เอง', '= ' + nf(b.ActualYield, 1) + ' − ' + nf(st.delivered, 1) + ' − ' + nf(st.used, 1) + ' = <b>' + nf(st.remaining, 1) + '</b> ' + esc(unit), 'ส่งมอบนับเมื่อผู้ดูแลกด "รับแล้ว" ของคำขอที่เกี่ยวข้อง'])) + ' style="margin-top:.6rem">คงเหลือพร้อมให้ขอรับ <b>' + nf(st.remaining, 1) + ' ' + unit + '</b> · ส่งมอบแล้ว ' + nf(st.delivered, 1) + ' · นำไปใช้เอง ' + nf(st.used, 1) + '</div>' : '';
    return '<div class="card reveal bt" style="--c:' + p.Color + '">' + head + h + line + stock + '</div>';
  }
  /** รอบหมักที่อยู่ในช่วงที่เลือก: รอบที่ยังไม่จบแสดงเสมอถ้าช่วงมีเดือนปัจจุบัน · นอกนั้นดูจากวันเริ่มถึงวันเก็บเกี่ยว */
  function batchInRange(b) {
    if (hasNow() && (b.Status === 'fermenting' || b.Status === 'planned')) return true;
    var r = range(), a = Core.ymOf(b.StartDate), z = b.Status === 'harvested' ? Core.ymOf(b.HarvestDate) || a : b.Status === 'fermenting' ? Math.max(a, curYm()) : a; return a <= r.to && z >= r.from;
  }
  function batchYield(all) { return all.reduce(function (a, b) { return a + (b.Status === 'harvested' && inRange(b.HarvestDate) ? Number(b.ActualYield) : 0); }, 0); }
  function batchSection(p) {
    var key = p.ProjectKey, allB = (S.boot.batches || []).filter(function (b) { return b.ProjectKey === key; }), list = allB.filter(batchInRange), pl = periodLabel(), today = nowBkk().iso, unit = p.Metric === 'food' ? 'ลิตร' : 'กก.';
    var ord = { fermenting: 0, planned: 1, harvested: 2 };
    list.sort(function (a, b) { return ord[a.Status] - ord[b.Status] || (a.Status === 'harvested' ? String(b.StartDate).localeCompare(String(a.StartDate)) : String(a.StartDate).localeCompare(String(b.StartDate))); });
    var rem = allB.reduce(function (a, b) { return a + b.Stock.remaining; }, 0), yld = batchYield(allB), kgL = allB.filter(function (b) { return b.Status !== 'planned' && inRange(b.StartDate); });
    var btbl = function (head, rows, foot) { return rows.length ? Trace.table(head, rows, foot) : '<p class="muted">ยังไม่มีรอบที่เข้าเงื่อนไข</p>'; };
    var run = allB.filter(function (b) { return b.Status === 'fermenting'; }).length, kg = kgL.reduce(function (a, b) { return a + Number(b.InputKg); }, 0);
    return '<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><span class="eyebrow">รอบการหมัก</span><h2>ไทม์ไลน์รอบหมัก</h2><p>ขั้นที่ 1 → ขั้นที่ 2 → บ่ม → พร้อมเก็บ · ติดตามวันที่คาดว่าจะพร้อมและปริมาณคงเหลือ<br>ผลผลิตและวัตถุดิบเป็นของช่วง ' + pl + ' · รอบที่กำลังหมักและยอดคงเหลือเป็นข้อมูลปัจจุบัน</p></div><div class="toolbar no-print"><a class="btn" href="#/ferment?p=' + key + '">🧪 บันทึกการหมัก</a><button type="button" class="btn" data-share="' + key + '">🔗 แชร์ / QR</button><a class="btn primary" href="#/request?p=' + key + '">🧴 ขอรับ' + esc(p.Label) + '</a></div></div>' +
      '<div class="grid g4">' + kpi('🔄', p.Color, 'รอบที่กำลังหมัก (ปัจจุบัน)', '<span data-to="' + run + '">0</span>', 'รอบ', SPEC(p.Label + ' — รอบที่กำลังหมัก', run + ' รอบ', ['นับรอบที่ผู้ดูแลเปิดแล้วและสถานะ "กำลังหมัก" (ยังไม่เก็บเกี่ยว, ไม่รวมรอบที่วางแผน)'], function () { return btbl(['รอบ', 'เริ่มหมัก', 'วัตถุดิบ (กก.)'], allB.filter(function (b) { return b.Status === 'fermenting'; }).map(function (b) { return ['รอบที่ ' + b.BatchNo, U.dateTH(b.StartDate), nf(b.InputKg)]; })); })) +
      kpi('📦', '#059669', 'คงเหลือพร้อมให้ขอรับ (ปัจจุบัน)', '<span data-to="' + rem + '" data-d="1">0</span>', unit, SPEC(p.Label + ' — คงเหลือพร้อมให้ขอรับ', nf(rem, 1) + ' ' + unit, ['แต่ละรอบที่เก็บเกี่ยวแล้ว: <b>คงเหลือ = ผลผลิตจริง − ส่งมอบให้ผู้ขอรับ − นำไปใช้เอง</b> แล้วรวมทุกรอบ'], function () { return btbl(['รอบ', 'ผลผลิตจริง', 'ส่งมอบ', 'ใช้เอง', 'คงเหลือ'], allB.filter(function (b) { return b.Status === 'harvested'; }).map(function (b) { return ['รอบที่ ' + b.BatchNo, nf(b.ActualYield, 1), nf(b.Stock.delivered, 1), nf(b.Stock.used, 1), nf(b.Stock.remaining, 1)]; }), ['รวม', '', '', '', nf(rem, 1)]); })) +
      kpi('🏭', '#2563eb', 'ผลผลิตในช่วงนี้', '<span data-to="' + yld + '" data-d="1">0</span>', unit, SPEC(p.Label + ' — ผลผลิตในช่วงนี้', nf(yld, 1) + ' ' + unit, ['ผลรวม "ผลผลิตจริง" ของรอบที่<b>เก็บเกี่ยว</b>ในช่วง ' + pl + ' (ผลผลิตคาดการณ์ไม่นับ)'], function () { return btbl(['รอบ', 'คาดการณ์', 'ผลผลิตจริง', '% ของที่คาด'], allB.filter(function (b) { return b.Status === 'harvested' && inRange(b.HarvestDate); }).map(function (b) { return ['รอบที่ ' + b.BatchNo, nf(b.ExpectedYield, 1), nf(b.ActualYield, 1), Number(b.ExpectedYield) ? nf(b.ActualYield / b.ExpectedYield * 100) + '%' : '-']; })); })) +
      kpi('♻️', '#0d9488', 'วัตถุดิบที่จัดการ', '<span data-to="' + kg + '">0</span>', 'กก.', SPEC(p.Label + ' — วัตถุดิบที่จัดการ', nf(kg) + ' กก.', ['ผลรวมน้ำหนักวัตถุดิบ (' + (p.Metric === 'food' ? 'เศษอาหาร' : 'ใบไม้') + ') ของรอบที่<b>เริ่มหมัก</b>ในช่วง ' + pl + ' (รอบที่แค่วางแผนไม่นับ)'], function () { return btbl(['รอบ', 'สถานะ', 'วัตถุดิบ (กก.)'], kgL.map(function (b) { return ['รอบที่ ' + b.BatchNo, b.Status === 'harvested' ? 'เก็บเกี่ยวแล้ว' : 'กำลังหมัก', nf(b.InputKg)]; }), ['รวม', '', nf(kg)]); })) + '</div>' +
      '<div class="grid g-auto" style="margin-top:1.1rem;grid-template-columns:repeat(auto-fill,minmax(340px,1fr))">' + (list.map(function (b) { return batchCard(b, p, today); }).join('') || '<div class="card center muted">ไม่มีรอบหมักในช่วงนี้</div>') + '</div>' + logTimeline(p, list) + '</div></section>';
  }

  /* ------------------------- เป้าหมาย: สะสม / คาดการณ์ / สถานะ ------------------------- */
  var GOAL_ST = { achieved: ['ถึงเป้าหมายแล้ว 🎉', 'ok'], ontrack: ['เป็นไปตามแผน', 'ok'], near: ['ใกล้เคียงแผน', 'info'], behind: ['ล่าช้ากว่าแผน', 'bad'], notstarted: ['ยังไม่เริ่มช่วงนี้', ''] };
  /** สถิติเทียบเป้าหมายของ 1 โครงการ ในช่วง months (12 เดือน) — s = ผล summarize ที่มี byMonth */
  function goalStats(p, months, s) {
    var key = p.ProjectKey;
    return Core.goalStats(S.boot.targets, key, months, months.map(function (x) { var b = s.byMonth[x.y + '-' + x.m]; return b && b.byProject[key] ? b.byProject[key].q : 0; }), nowBkk());
  }
  /** ป้ายสถานะ: ช่วงที่จบไปแล้วใช้คำว่า ถึง/ไม่ถึงเป้า แทน ตามแผน/ล่าช้า */
  function goalSt(g) { var m = GOAL_ST[g.status]; return g.ended && g.status === 'near' ? ['เกือบถึงเป้าหมาย', m[1]] : g.ended && g.status === 'behind' ? ['ไม่ถึงเป้าหมาย', m[1]] : m; }
  function goalRef(g) { return g.ended ? 'เป้าทั้งช่วง' : g.ref ? 'เป้าสะสมถึง ' + U.MSHORT[g.ref.m - 1] + ' ' + U.be(g.ref.y) : 'เป้าสะสม'; }
  /** เตือนเมื่อช่วงนี้มีเดือนที่ไม่ได้ตั้งเป้า (ร้อยละคิดเฉพาะเดือนที่มีเป้า) */
  function skipNote(g) { return g && g.skipped ? 'คิดเฉพาะเดือนที่ตั้งเป้า (ไม่รวม ' + g.skipped + ' เดือนที่ไม่มีเป้า)' : ''; }
  function ringTrace(p, g, s, months) { var pl = periodLabel(); return function () { return Trace.ringSpec({ p: p, g: g, s: s, months: months, targets: S.boot.targets, period: pl }); }; }
  /** บรรทัดสรุปร้อยละใต้การ์ดโครงการ */
  function goalLine(p, g) {
    if (!g) return '<div class="goal-line"><span>ยังไม่ได้ตั้งเป้าหมาย</span></div>';
    var st = goalSt(g); if (g.pct == null) return '<div class="goal-line"><span>เป้าหมายยังไม่ถึงกำหนด</span></div>';
    return '<div class="goal-line"><span>ทำได้ <b>' + U.pct(g.pct) + '</b> ของ' + goalRef(g) + ' (' + auto(g.targetToDate) + ' ' + esc(unitOf(p)) + ')</span><span class="chip ' + st[1] + '">' + st[0] + '</span>' + (g.skipped ? '<span class="small">⚠️ ' + skipNote(g) + '</span>' : '') + '</div>';
  }
  /** แถบสรุป "กี่โครงการถึงเป้า" — r = Core.goalSummary */
  function goalSumHtml(r) {
    if (!r.due) return '<div class="alert info small" style="margin-bottom:1rem">ยังไม่มีโครงการที่มีเป้าหมายถึงกำหนดในช่วงนี้</div>';
    return '<div class="goal-sum"' + SA(SPEC('โครงการที่ถึงเป้าหมายสะสม', r.met + ' จาก ' + r.due + ' โครงการ (' + U.pct(r.pct) + ')', ['นับโครงการที่ผลจริงสะสม ≥ เป้าสะสมถึงเดือนปัจจุบัน หรือถึงเป้าทั้งช่วงแล้ว', 'หารด้วยจำนวนโครงการที่ตั้งเป้าและเป้าถึงกำหนดแล้ว (' + r.due + ' โครงการ) — ไม่นับโครงการที่ยังไม่ตั้งเป้า ' + r.unset + ' โครงการ' + (r.notDue ? ' และยังไม่ถึงกำหนด ' + r.notDue + ' โครงการ' : '')])) + '>' + Charts.ring(r.pct, 'var(--brand2)', 64) + '<div class="grow"><b>ถึงเป้าหมายสะสม ' + r.met + ' จาก ' + r.due + ' โครงการ (' + U.pct(r.pct) + ')</b><div class="toolbar" style="margin-top:.35rem"><span class="chip ok">ถึงเป้า ' + r.met + '</span><span class="chip info">ใกล้เคียง ' + r.near + '</span><span class="chip bad">ต่ำกว่าเป้า ' + r.behind + '</span>' + (r.unset ? '<span class="chip">ยังไม่ตั้งเป้า ' + r.unset + '</span>' : '') + (r.notDue ? '<span class="chip">ยังไม่ถึงกำหนด ' + r.notDue + '</span>' : '') + '</div></div></div>';
  }
  function goalStrip(list, months, s) { return '<div class="card" style="margin-bottom:1.1rem">' + goalSumHtml(Core.goalSummary(list.map(function (p) { return goalStats(p, months, s); }))) + '</div>'; }
  function iniPaceLine(snaps) { var r = U.Ini.summary(snaps.map(function (x) { return x.plan; })); return r.text ? '<p class="small" style="margin:0 0 .6rem">เทียบแผนตามเวลา: <b>' + r.text + '</b></p>' : ''; }
  function goalSection(p) {
    var months = monthsOfRange(), s = sum({ project: p.ProjectKey }), g = goalStats(p, months, s); if (!g) return '';
    var u = unitOf(p), st = goalSt(g);
    var chart = Charts.lines({ labels: mLabels(months), unit: u, label: 'ผลสะสมเทียบเป้าสะสม', height: 250,
      src: function (i) { return U.Src.add(function () { var x = months[i], a = g.cumA[i], tt = g.cumT[i], f = g.cumF[i], steps = ['ช่วงเวลา: ' + esc(periodLabel()) + ' · ' + ONLY, '<b>เป้าสะสม</b> = ผลรวมเป้าของทุกเดือนตั้งแต่ต้นช่วงถึง ' + Trace.month(x.y, x.m) + ' = ' + auto(tt) + ' ' + esc(u) + ' (เป้ารายเดือน หรือเป้ารายปี ÷ 12)']; if (a != null) steps.push('<b>ผลจริงสะสม</b> = ผลรวมปริมาณจริงตั้งแต่ต้นช่วงถึงเดือนนี้ = ' + auto(a) + ' ' + esc(u) + (tt > 0 ? ' (' + U.pct(a / tt) + ' ของเป้าสะสม)' : '')); if (f != null && a == null) steps.push('<b>คาดการณ์</b> = ผลจริงสะสมล่าสุด + อัตราเฉลี่ยรายเดือนที่ผ่านมา (' + auto(g.avg) + ' ' + esc(u) + '/เดือน) × จำนวนเดือนที่เลยไป = ' + auto(f) + ' ' + esc(u)); return { title: p.Label + ' — สะสมถึง ' + Trace.month(x.y, x.m), value: a != null ? auto(a) + ' ' + u : f != null ? auto(f) + ' ' + u + ' (คาดการณ์)' : auto(tt) + ' ' + u + ' (เป้า)', steps: steps }; }); },
      series: [{ name: 'เป้าสะสม', color: '#f59e0b', values: g.cumT, dashed: true, width: 2.5 }, { name: 'ผลจริงสะสม', color: p.Color, values: g.cumA, area: true }, { name: 'คาดการณ์ (ตามอัตราเดิม)', color: p.Color, values: g.cumF, dotted: true, width: 3 }] });
    var note = g.status === 'achieved' ? 'ผลสะสมถึงเป้าหมายของช่วงนี้แล้ว' : g.remain > 0 ? 'เหลืออีก ' + g.remain + ' เดือน ต้องทำเฉลี่ยเดือนละ <b>' + nf(g.needPerMonth, g.needPerMonth < 100 ? 1 : 0) + ' ' + esc(u) + '</b> จึงจะถึงเป้า (ที่ผ่านมาเฉลี่ย ' + nf(g.avg, g.avg < 100 ? 1 : 0) + '/เดือน)' : 'สิ้นสุดช่วงเวลาแล้ว';
    if (g.skipped) note += ' · มี ' + g.skipped + ' เดือนที่ไม่ได้ตั้งเป้า จึงไม่นำผลจริงของเดือนนั้นมาคิดร้อยละ';
    return '<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><span class="eyebrow">เป้าหมาย</span><h2>ความคืบหน้าสะสมเทียบเป้าหมาย</h2><p>' + periodLabel() + ' · เป้าหมายรวม ' + nf(g.target) + ' ' + esc(u) + '</p></div><span class="chip ' + st[1] + '" style="font-size:.9rem;padding:.35rem .9rem">' + st[0] + '</span></div>' +
      '<div class="grid g-split"><div class="card reveal">' + chart + '<div class="legend" style="margin-top:.4rem"><span><i style="background:#f59e0b"></i>เป้าสะสม</span><span><i style="background:' + p.Color + '"></i>ผลจริงสะสม</span><span><i style="background:' + p.Color + ';opacity:.45"></i>คาดการณ์</span></div></div>' +
      '<div class="card reveal"><div style="display:flex;align-items:center;gap:1rem">' + Charts.ring(g.pct, p.Color, 84, U.Src.add(ringTrace(p, g, s, months))) + '<div><div class="small muted">ทำได้เทียบ' + goalRef(g) + '</div><div style="font:700 1.6rem Prompt,sans-serif">' + (g.pct == null ? 'ยังไม่ถึงกำหนด' : U.pct(g.pct, 1)) + '</div></div></div><dl class="kv" style="margin-top:1rem"><dt>ผลจริงสะสม</dt><dd><b>' + nf(g.actual, g.actual < 100 ? 1 : 0) + '</b> ' + esc(u) + '</dd><dt>' + goalRef(g) + '</dt><dd>' + auto(g.targetToDate) + ' ' + esc(u) + '</dd><dt>เป้าทั้งช่วง</dt><dd>' + auto(g.target) + ' ' + esc(u) + ' (ทำได้ ' + U.pct(g.pctYear, 1) + ')</dd><dt>คาดการณ์สิ้นช่วง</dt><dd><b>' + nf(g.forecast, g.forecast < 100 ? 1 : 0) + '</b> ' + esc(u) + ' (' + U.pct(g.forecastPct) + ' ของเป้าทั้งช่วง)</dd></dl><p class="small muted" style="margin:.8rem 0 0">' + note + '</p></div></div></div></section>';
  }

  /* ------------------------- Paperless: รายหน่วยงาน ------------------------- */
  function deptSection(p) {
    var key = p.ProjectKey, r = range(), months = monthsOfRange(), u = unitOf(p);
    var rows = (S.boot.deptMonthly || []).filter(function (d) { var ym = d.Year * 100 + d.Month; return d.ProjectKey === key && ym >= r.from && ym <= r.to; });
    var by = {}; rows.forEach(function (d) { var e = by[d.Dept] || (by[d.Dept] = { name: d.Dept, qty: 0, qty2: 0, m: {}, months: 0 }); e.qty += d.Qty; e.qty2 += d.Qty2; e.m[d.Year * 100 + d.Month] = d; if (d.Qty > 0) e.months++; });
    var dts = (S.boot.deptTargets || []).filter(function (t) { return t.ProjectKey === key && months.some(function (x) { return x.y === t.Year; }); }), hasT = dts.length > 0;
    dts.forEach(function (t) { if (!by[t.Dept]) by[t.Dept] = { name: t.Dept, qty: 0, qty2: 0, m: {}, months: 0 }; });   // หน่วยงานที่มีเป้าแต่ยังไม่รายงาน = 0%
    var list = Object.keys(by).map(function (k) { return by[k]; });
    list.forEach(function (e) { e.g = hasT ? Core.deptGoal(dts, key, e.name, months, months.map(function (x) { var d = e.m[x.y * 100 + x.m]; return d ? d.Qty : 0; }), nowBkk()) : null; e.pct = e.g ? e.g.pct : null; });
    list.sort(function (a, b) { return (b.pct == null ? -1 : b.pct) - (a.pct == null ? -1 : a.pct) || b.qty - a.qty || a.name.localeCompare(b.name); });
    var repCount = list.filter(function (e) { return e.qty > 0; }).length, dSum = Core.goalSummary(list.map(function (e) { return e.g; }));
    var total = list.reduce(function (a, e) { return a + e.qty; }, 0), total2 = list.reduce(function (a, e) { return a + e.qty2; }, 0);
    var now = nowBkk(), cur = now.y * 100 + now.m, ymList = months.map(function (x) { return x.y * 100 + x.m; });
    var refYm = ymList.indexOf(cur) >= 0 ? cur : ymList.filter(function (v) { return rows.some(function (d) { return d.Year * 100 + d.Month === v; }); }).pop() || ymList[ymList.length - 1];
    var reported = {}; rows.forEach(function (d) { if (d.Year * 100 + d.Month === refYm && d.Qty > 0) reported[d.Dept] = 1; });
    var allDepts = (S.boot.departments || []).map(function (d) { return d.name; }), missing = allDepts.filter(function (n) { return !reported[n]; }), repN = allDepts.length - missing.length;
    var refLabel = U.MONTHS[refYm % 100 - 1] + ' ' + U.be(Math.floor(refYm / 100));
    var deptSpec = function (e) {
      return SPEC(e.name + ' — ' + p.Label, nf(e.qty) + ' ' + u, ['ช่วงเวลา: ' + esc(periodLabel()) + ' · ' + ONLY, 'ผลรวมปริมาณที่หน่วยงานนี้รายงานทุกเดือนในช่วง = <b>' + nf(e.qty) + ' ' + esc(u) + '</b>' + (total ? ' (' + nf(e.qty / total * 100, 1) + '% ของทั้งหมด ' + nf(total) + ')' : ''), 'รายงานแล้ว ' + e.months + ' จาก ' + months.length + ' เดือน'].concat(e.pct != null ? ['ร้อยละ = ผลจริงสะสม ' + auto(e.g.actual) + ' ÷ ' + goalRef(e.g) + ' ' + auto(e.g.targetToDate) + ' = <b>' + U.pct(e.pct, 1) + '</b> (เป้ารายปีของหน่วยงาน ÷ 12 × จำนวนเดือนที่ถึงแล้ว)'] : []),
        function () { var rs = ymList.filter(function (ym) { return e.m[ym]; }).map(function (ym) { return [U.MONTHS[ym % 100 - 1] + ' ' + U.be(Math.floor(ym / 100)), nf(e.m[ym].Qty), nf(e.m[ym].Qty2)]; }); return rs.length ? Trace.table(['เดือน', u, 'จำนวนเรื่อง'], rs, ['รวม', nf(e.qty), nf(e.qty2)]) : ''; });
    };
    var rank = list.filter(function (e) { return !hasT || e.pct != null; }).slice(0, 15).map(function (e) { return { label: e.name, value: hasT ? Math.min(Math.round(e.pct * 1000) / 10, e.pct < 1 ? 99.9 : Infinity) : e.qty, src: U.Src.add(deptSpec(e)) }; });
    var maxCell = 0; list.forEach(function (e) { Object.keys(e.m).forEach(function (k) { if (e.m[k].Qty > maxCell) maxCell = e.m[k].Qty; }); });
    var colTot = ymList.map(function (ym) { return list.reduce(function (a, e) { return a + (e.m[ym] ? e.m[ym].Qty : 0); }, 0); });
    var cell = function (e, ym) {
      var d = e.m[ym]; if (!d || !(d.Qty > 0)) return '<td class="hm-c hm-0">·</td>';
      var a = .14 + .78 * Math.sqrt(d.Qty / (maxCell || 1));
      return '<td class="hm-c" style="background:color-mix(in srgb,' + p.Color + ' ' + Math.round(a * 100) + '%,transparent);color:' + (a > .55 ? '#fff' : 'inherit') + '"' + SA(SPEC(e.name + ' · ' + U.MONTHS[ym % 100 - 1] + ' ' + U.be(Math.floor(ym / 100)), nf(d.Qty) + ' ' + u, ['ยอดที่หน่วยงานรายงานสำหรับเดือนนี้ (รวมรายการที่อนุมัติแล้ว)' + (d.Qty2 ? ' · จำนวนเรื่อง ' + nf(d.Qty2) : ''), 'สีของช่อง = ' + esc(u) + 'ของเดือนนี้เทียบกับช่องที่มากที่สุดในตาราง (' + nf(maxCell) + ')'])) + ' data-tip="' + esc(e.name + '\n' + U.MONTHS[ym % 100 - 1] + ' ' + U.be(Math.floor(ym / 100)) + '\n' + auto(d.Qty) + ' ' + u + (d.Qty2 ? ' · ' + auto(d.Qty2) + ' เรื่อง' : '')) + '">' + nf(d.Qty) + '</td>';
    };
    var trs = list.map(function (e, i) {
      return '<tr><td class="num">' + (i + 1) + '</td><td><b>' + esc(e.name) + '</b></td><td class="r num"><b>' + nf(e.qty) + '</b></td>' + (hasT ? '<td class="r num">' + (e.g ? auto(e.g.targetToDate) : '-') + '</td><td class="r num">' + (e.pct != null ? '<b>' + U.pct(e.pct, 1) + '</b> <span class="chip ' + goalSt(e.g)[1] + '">' + goalSt(e.g)[0].replace(' 🎉', '') + '</span>' : '<span class="muted">ไม่ได้ตั้งเป้า</span>') + '</td>' : '') + '<td class="r num">' + (e.qty2 ? nf(e.qty2) : '-') + '</td><td class="r num">' + (total ? nf(e.qty / total * 100, 1) + '%' : '-') + '</td><td class="r num">' + e.months + '/' + months.length + '</td></tr>';
    }).join('');
    var heat = list.map(function (e) { return '<tr><th class="hm-n" scope="row" title="' + esc(e.name) + '">' + esc(e.name) + '</th>' + ymList.map(function (ym) { return cell(e, ym); }).join('') + '<td class="hm-t num">' + nf(e.qty) + '</td></tr>'; }).join('');
    return '<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><span class="eyebrow">รายหน่วยงาน</span><h2>จำนวน' + esc(u) + 'ที่ลดได้ของแต่ละหน่วยงาน</h2><p>' + periodLabel() + ' · ' + repCount + ' หน่วยงานที่รายงาน · รวม ' + nf(total) + ' ' + esc(u) + (total2 ? ' · ' + nf(total2) + ' เรื่อง' : '') + '</p></div><div class="toolbar no-print"><button class="btn sm" data-csv-dept="' + key + '">⬇️ CSV</button><button class="btn sm" onclick="window.print()">🖨️ พิมพ์</button></div></div>' +
      (hasT && dSum.due ? '<div class="alert info" style="margin-bottom:1rem">🎯 หน่วยงานที่ถึงเป้าสะสม <b>' + dSum.met + ' จาก ' + dSum.due + ' หน่วยงาน (' + U.pct(dSum.pct) + ')</b> · ใกล้เคียง ' + dSum.near + ' · ต่ำกว่าเป้า ' + dSum.behind + (dSum.unset ? ' · ยังไม่ตั้งเป้า ' + dSum.unset : '') + '</div>' : '') +
      '<div class="grid g-split" style="align-items:start"><div class="card reveal"><h3>อันดับหน่วยงาน (' + (hasT ? 'ร้อยละของเป้าสะสม' : esc(u)) + ')</h3><div class="tbl-wrap" style="max-height:520px"><table class="tbl"><thead><tr><th>#</th><th>หน่วยงาน</th><th class="r">' + esc(u) + '</th>' + (hasT ? '<th class="r">เป้าสะสม</th><th class="r">ร้อยละ</th>' : '') + '<th class="r">จำนวนเรื่อง</th><th class="r">สัดส่วน</th><th class="r">เดือนที่รายงาน</th></tr></thead><tbody>' + (trs || '<tr><td colspan="8" class="center muted" style="padding:1.5rem">ยังไม่มีข้อมูลรายหน่วยงานในช่วงนี้</td></tr>') + '</tbody></table></div></div>' +
      '<div class="card reveal"><h3>15 อันดับแรก' + (hasT ? ' (ร้อยละของเป้าสะสม)' : '') + '</h3>' + (rank.length ? Charts.hbars(rank, p.Color, hasT ? '%' : u) : '<p class="muted">ยังไม่มีข้อมูล</p>') + '</div></div>' +
      '<div class="card reveal" style="margin-top:1.1rem"><h3>หน่วยงาน × เดือน <span class="small muted" style="font-weight:400">(สีเข้ม = ' + esc(u) + 'มาก)</span></h3><div class="tbl-wrap hm-wrap"><table class="tbl hm"><thead><tr><th>หน่วยงาน</th>' + months.map(function (x) { return '<th class="hm-c">' + U.MSHORT[x.m - 1] + '</th>'; }).join('') + '<th class="hm-t">รวม</th></tr></thead><tbody>' + (heat || '<tr><td colspan="14" class="center muted" style="padding:1.5rem">ยังไม่มีข้อมูล</td></tr>') + '</tbody><tfoot><tr><td>รวมทุกหน่วยงาน</td>' + colTot.map(function (v, ci) { return '<td class="hm-c num"' + (v ? SA(SPEC('รวมทุกหน่วยงาน · ' + U.MONTHS[ymList[ci] % 100 - 1] + ' ' + U.be(Math.floor(ymList[ci] / 100)), nf(v) + ' ' + u, ['ผลรวมของทุกช่องในคอลัมน์เดือนนี้ (ทุกหน่วยงานที่รายงาน)'], function () { var rs = list.filter(function (e) { return e.m[ymList[ci]] && e.m[ymList[ci]].Qty > 0; }).map(function (e) { return [esc(e.name), nf(e.m[ymList[ci]].Qty)]; }); return Trace.table(['หน่วยงาน', u], rs, ['รวม ' + rs.length + ' หน่วยงาน', nf(v)]); })) : '') + '>' + (v ? nf(v) : '·') + '</td>'; }).join('') + '<td class="hm-t num">' + nf(total) + '</td></tr></tfoot></table></div></div>' +
      '<div class="card reveal" style="margin-top:1.1rem"><div class="toolbar"><h3 style="margin:0">สถานะการรายงานเดือน' + refLabel + '</h3><span class="grow"></span><span' + SA(SPEC('สถานะการรายงาน ' + refLabel, repN + ' / ' + allDepts.length + ' หน่วยงาน', ['นับหน่วยงานที่มีปริมาณรายงานมากกว่า 0 ในเดือน ' + refLabel + ' เทียบกับหน่วยงานทั้งหมดในระบบ (' + allDepts.length + ')', 'เดือนอ้างอิง = เดือนปัจจุบัน ถ้าอยู่ในช่วงที่เลือก มิฉะนั้นใช้เดือนล่าสุดที่มีข้อมูล', 'สีเขียวเมื่อรายงานแล้วอย่างน้อย 80%'], missing.length ? '<p class="small"><b>ยังไม่รายงาน (' + missing.length + '):</b> ' + missing.map(esc).join(', ') + '</p>' : '')) + ' class="chip ' + (repN >= allDepts.length * .8 ? 'ok' : 'warn') + '">รายงานแล้ว ' + repN + ' / ' + allDepts.length + ' หน่วยงาน</span></div><div class="bar" style="--c:' + p.Color + ';margin:.7rem 0"><i style="width:' + (allDepts.length ? repN / allDepts.length * 100 : 0) + '%"></i></div>' +
      '<details><summary class="small" style="cursor:pointer">ดูรายชื่อหน่วยงานที่ยังไม่รายงานเดือนนี้ (' + missing.length + ')</summary><div class="legend" style="margin-top:.6rem;gap:.4rem">' + missing.map(function (n) { return '<span class="chip">' + esc(n) + '</span>'; }).join('') + '</div></details></div></div></section>';
  }
  function deptCsv(key) {
    var p = proj(key), r = range(), months = monthsOfRange(), u = unitOf(p);
    var rows = (S.boot.deptMonthly || []).filter(function (d) { var ym = d.Year * 100 + d.Month; return d.ProjectKey === key && ym >= r.from && ym <= r.to; }), by = {};
    rows.forEach(function (d) { var e = by[d.Dept] || (by[d.Dept] = { m: {}, qty: 0, qty2: 0 }); e.m[d.Year * 100 + d.Month] = d.Qty; e.qty += d.Qty; e.qty2 += d.Qty2; });
    var out = [['หน่วยงาน'].concat(months.map(function (x) { return U.MSHORT[x.m - 1] + ' ' + U.be(x.y); }), ['รวม (' + u + ')', 'จำนวนเรื่อง'])];
    Object.keys(by).sort(function (a, b) { return by[b].qty - by[a].qty; }).forEach(function (n) { out.push([n].concat(months.map(function (x) { return by[n].m[x.y * 100 + x.m] || ''; }), [by[n].qty, by[n].qty2])); });
    U.csv(p.Label + '_รายหน่วยงาน_' + periodSlug() + '.csv', out);
  }
  function projectExtras(p) {
    var h = '', b = S.boot.boards && S.boot.boards[p.ProjectKey];
    if (b) h += ftfSection(p, b);
    if (['cartridge', 'oil', 'kitchen'].indexOf(p.Metric) >= 0) h += salesSection(p);
    if (p.Metric === 'share') h += shareSection(p);
    if (p.Metric === 'food' || p.Metric === 'leaf') h += batchSection(p);
    if (p.Mode === 'monthly') h += deptSection(p);
    return h;
  }

  /* ------------------------------- แชร์ / QR ------------------------------- */
  function shareTargets(p) {
    var key = p.ProjectKey, t = [{ label: '🌿 หน้าโครงการ', hash: '#/project/' + key, file: 'project', poster: 'สแกน QR เพื่อดูผลการดำเนินงานและวิธีเข้าร่วมโครงการ', hint: 'หน้าแสดงผลโครงการ — ตัวเลข กราฟ และวิธีเข้าร่วม' }];
    if (isOn(p.IsOpen)) t.push({ label: '✍️ บันทึกข้อมูล', hash: '#/submit?p=' + key, file: 'submit', poster: 'สแกน QR เพื่อบันทึกข้อมูลโครงการ', hint: 'เปิดฟอร์มบันทึกข้อมูลของโครงการนี้โดยตรง (เลือกโครงการไว้แล้ว)' });
    if (isOn(p.Requestable)) t.push({ label: '🧴 ขอรับผลิตภัณฑ์', hash: '#/request?p=' + key, file: 'request', poster: 'สแกน QR เพื่อขอรับผลิตภัณฑ์', hint: 'เปิดฟอร์มขอรับ/เบิกของโครงการนี้โดยตรง' });
    if (p.Metric === 'food' || p.Metric === 'leaf') {
      t.push({ label: '🧪 บันทึกการหมัก', hash: '#/ferment?p=' + key, file: 'ferment', poster: 'ผู้ดูแลการหมัก: สแกน QR เพื่อบันทึกอุณหภูมิ กลิ่น และกิจกรรมประจำวัน (ต้องใช้ PIN)', hint: p.HasLogPin ? 'สำหรับผู้ดูแลการหมัก — ต้องใส่ PIN (ผู้ดูแลระบบเป็นผู้ออก) · เลือกรอบหมักในหน้านั้น' : '⚠️ ยังไม่ได้ออก PIN — ผู้ดูแลระบบออกได้ที่ Admin → รอบหมัก EM/ปุ๋ย' });
      (S.boot.batches || []).filter(function (b) { return b.ProjectKey === key && b.Status === 'fermenting'; }).sort(function (a, b) { return a.BatchNo - b.BatchNo; }).forEach(function (b) { t.push({ label: '🧪 รอบที่ ' + b.BatchNo, hash: '#/ferment?p=' + key + '&b=' + encodeURIComponent(b.BatchID), file: 'batch' + b.BatchNo, poster: 'รอบหมักที่ ' + b.BatchNo + ' — สแกน QR เพื่อบันทึกการหมัก (ต้องใช้ PIN)', hint: 'ติดที่ถัง/กองของ<b>รอบที่ ' + b.BatchNo + '</b> — สแกนแล้วเลือกรอบนี้ไว้ให้เลย' }); });
    }
    return t;
  }
  function openShare(p) { Share.open({ title: p.Label, emoji: p.Emoji, color: p.Color, file: p.ProjectKey, targets: shareTargets(p) }); }

  /* ------------------------------- บันทึกการหมัก (ผู้ดูแลหมัก + PIN) ------------------------------- */
  var FM_SMELL = ['หอมหมัก / ปกติ', 'เปรี้ยวหวาน', 'เปรี้ยวฉุน', 'เหม็นเน่า', 'กลิ่นแอมโมเนีย', 'ไม่มีกลิ่น'];
  var FM_LOOK = ['ปกติ', 'มีเส้นใยขาว', 'สีน้ำตาลเข้ม', 'เนื้อร่วนดี', 'มีฟองมาก', 'มีราดำ/ราเขียว', 'มีแมลงวัน/หนอน'];
  var FM_WET = ['เหมาะสม', 'แห้งเกินไป', 'แฉะเกินไป'];
  var FM_ACT = { food: ['คนน้ำหมัก', 'เปิดฝาระบายก๊าซ', 'เติมกากน้ำตาล', 'เติมเศษอาหาร', 'ปิดฝา/คลุมผ้า', 'ตรวจดูเฉย ๆ'], leaf: ['กลับกอง', 'รดน้ำ', 'เติมวัตถุดิบ', 'คลุมผ้า/ผ้าใบ', 'ตรวจดูเฉย ๆ'] };
  var fm = { pk: '', bid: '' };
  function fermProjects() { return P().filter(function (p) { return p.Metric === 'food' || p.Metric === 'leaf'; }); }
  function fermBatches(pk) { return (S.boot.batches || []).filter(function (b) { return b.ProjectKey === pk && b.Status === 'fermenting'; }).sort(function (a, b) { return a.BatchNo - b.BatchNo; }); }
  function logsOf(bid) { return (S.boot.batchLogs || []).filter(function (l) { return l.BatchID === bid; }); }
  function logLine(l, isEM) {
    var bits = []; if (Number(l.Temp)) bits.push('🌡️ ' + nf(l.Temp, 1) + ' °C'); if (Number(l.Reading) && isEM) bits.push('pH ' + nf(l.Reading, 1));
    [l.Smell && '👃 ' + l.Smell, l.Appearance && '👁️ ' + l.Appearance, l.Moisture && '💧 ' + l.Moisture].forEach(function (x) { if (x) bits.push(esc(x)); });
    return '<li><div class="dot">🧪</div><div style="flex:1"><b>' + U.dateTH(l.CheckDate) + '</b>' + (l.By ? ' <span class="small muted">· ' + esc(l.By) + '</span>' : '') + '<div class="small">' + (bits.join(' · ') || '<span class="muted">ไม่มีค่าที่วัด</span>') + '</div>' + (l.Action ? '<div class="small muted">ทำ: ' + esc(l.Action) + '</div>' : '') + (l.Note ? '<div class="small muted">หมายเหตุ: ' + esc(l.Note) + '</div>' : '') + '</div></li>';
  }
  /** การ์ดสรุปบันทึกการหมักล่าสุดของโครงการ (หน้าโครงการ) */
  function logTimeline(p, list) {
    var ids = {}; list.forEach(function (b) { ids[b.BatchID] = b; });
    var logs = (S.boot.batchLogs || []).filter(function (l) { return ids[l.BatchID]; }).slice(0, 10), isEM = p.Metric === 'food';
    return '<div class="card reveal" style="margin-top:1.1rem"><div class="toolbar"><h3 style="margin:0">บันทึกการหมักล่าสุด</h3><span class="grow"></span><a class="btn sm" href="#/ferment?p=' + p.ProjectKey + '">＋ บันทึกการหมัก</a></div>' +
      '<p class="small muted" style="margin:.2rem 0 .6rem">ผู้ดูแลการหมักบันทึกผ่านลิงก์/QR (ใช้ PIN) — แสดงชื่อเพียงบางส่วน</p><ul class="feed">' + (logs.map(function (l) { var b = ids[l.BatchID]; return logLine(l, isEM).replace('<b>' + U.dateTH(l.CheckDate) + '</b>', '<b>' + U.dateTH(l.CheckDate) + '</b> <span class="chip">รอบที่ ' + b.BatchNo + '</span>'); }).join('') || '<li class="muted">ยังไม่มีบันทึก</li>') + '</ul></div>';
  }
  function viewFerment(q) {
    var ps = fermProjects();
    if (!ps.length) return '<div class="container section"><div class="alert warn">ยังไม่มีโครงการที่ใช้รอบหมัก</div></div>';
    fm.pk = (q.p && ps.some(function (p) { return p.ProjectKey === q.p; })) ? q.p : (fm.pk && ps.some(function (p) { return p.ProjectKey === fm.pk; }) ? fm.pk : ps[0].ProjectKey); fm.bid = q.b || '';
    return '<section class="page-head"><div class="container"><span class="eyebrow" style="color:#6ee7b7">ผู้ดูแลการหมัก</span><h1>🧪 บันทึกการหมัก</h1><p>บันทึกอุณหภูมิ กลิ่น/สี ความชื้น และสิ่งที่ทำ — รายวันหรือตามรอบที่กำหนด</p></div></section><div class="container pull" style="max-width:860px"><div id="fm-card"></div></div>';
  }
  function bindFerment() {
    var card = $('#fm-card'), today = nowBkk().iso, ps = fermProjects();
    function draw(keep) {
      var p = proj(fm.pk), bs = fermBatches(fm.pk), isEM = p.Metric === 'food', saved = {}; try { saved = JSON.parse(localStorage.getItem('env.logby') || '{}'); } catch (e) { /* */ }
      if (!bs.some(function (b) { return b.BatchID === fm.bid; })) fm.bid = bs[0] ? bs[0].BatchID : '';
      var pin = ''; try { pin = sessionStorage.getItem('env.logpin.' + fm.pk) || ''; } catch (e) { /* */ }
      var opt = function (arr) { return '<option value="">— ไม่ระบุ —</option>' + arr.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join(''); };
      var tabs = ps.length > 1 ? '<div class="tabs" style="margin-bottom:1rem">' + ps.map(function (x) { return '<button type="button" data-fp="' + x.ProjectKey + '" class="' + (x.ProjectKey === fm.pk ? 'on' : '') + '">' + esc(x.Emoji + ' ' + x.Label) + '</button>'; }).join('') + '</div>' : '';
      var body;
      if (!p.HasLogPin) body = '<div class="alert warn">โครงการนี้ยังไม่ได้เปิดให้บันทึกการหมักผ่านลิงก์ — ผู้ดูแลระบบต้องออก PIN ที่ Admin → รอบหมัก EM/ปุ๋ย ก่อน</div>';
      else if (!bs.length) body = '<div class="alert info">ตอนนี้ไม่มีรอบที่กำลังหมักในโครงการนี้ — ผู้ดูแลระบบเริ่มรอบใหม่ได้ที่ Admin → รอบหมัก</div>';
      else body = (API.demo ? '<div class="alert info small" style="margin-bottom:1rem">🧪 โหมดสาธิต: PIN ตัวอย่างคือ <b>' + DemoServer.LOG_PIN_DEMO + '</b></div>' : '') +
        '<form id="fm-f" class="form" novalidate autocomplete="off"><div class="row2"><div class="field"><label class="req" for="fm-b">รอบหมัก</label><select id="fm-b" name="batchId">' + bs.map(function (b) { return '<option value="' + esc(b.BatchID) + '"' + (b.BatchID === fm.bid ? ' selected' : '') + '>รอบที่ ' + b.BatchNo + ' · เริ่ม ' + U.dateTH(b.StartDate) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label class="req" for="fm-pin">PIN ผู้ดูแลการหมัก</label><input id="fm-pin" name="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="12" value="' + esc(pin) + '"></div></div><div id="fm-info"></div>' +
        '<div class="row3"><div class="field"><label for="fm-d">วันที่ตรวจ</label><input id="fm-d" name="date" type="date" max="' + today + '" value="' + today + '"></div><div class="field"><label for="fm-t">อุณหภูมิ (°C)</label><input id="fm-t" name="temp" type="number" inputmode="decimal" step="0.1" min="1" max="120" placeholder="เช่น 45"></div><div class="field"><label for="fm-w">ความชื้น</label><select id="fm-w" name="moisture">' + opt(FM_WET) + '</select></div></div>' +
        '<div class="row2"><div class="field"><label for="fm-s">กลิ่น</label><select id="fm-s" name="smell">' + opt(FM_SMELL) + '</select></div><div class="field"><label for="fm-a">สี / ลักษณะ</label><select id="fm-a" name="appearance">' + opt(FM_LOOK) + '</select></div></div>' +
        '<div class="field"><label>สิ่งที่ทำวันนี้</label><div class="chips-pick">' + FM_ACT[p.Metric].map(function (a, i) { return '<label class="chip-pick"><input type="checkbox" name="actions" value="' + esc(a) + '"><span>' + esc(a) + '</span></label>'; }).join('') + '</div></div>' +
        '<div class="row2"><div class="field"><label for="fm-n">หมายเหตุ</label><input id="fm-n" name="note" maxlength="300" placeholder="เช่น พบน้ำขังก้นถัง"></div><div class="field"><label class="req" for="fm-by">ชื่อผู้บันทึก</label><input id="fm-by" name="by" maxlength="80" value="' + esc(saved.by || '') + '" placeholder="ชื่อ-นามสกุล หรือชื่อเล่น"></div></div>' +
        '<div class="hp" aria-hidden="true"><input name="hp" tabindex="-1" autocomplete="off"></div><div id="fm-msg"></div><button class="btn primary lg" type="submit" id="fm-go">💾 บันทึกการหมัก</button></form><div id="fm-tl" style="margin-top:1.4rem"></div>';
      card.innerHTML = '<div class="card">' + tabs + body + '</div>';
      info();
    }
    function info() {
      var p = proj(fm.pk), b = fermBatches(fm.pk).filter(function (x) { return x.BatchID === fm.bid; })[0], box = $('#fm-info'), tl = $('#fm-tl'); if (!box || !b) return;
      var inf = Core.batchInfo(b, today, b.LastCheck), logs = logsOf(b.BatchID), isEM = p.Metric === 'food';
      box.innerHTML = '<div class="alert info small" style="margin-bottom:1rem">วันที่ <b>' + (inf.day != null ? inf.day : '-') + '</b> จาก ' + b.ReadyDays + ' วัน · ' + BT_STAGE[inf.stage] + (b.Location ? ' · ' + esc(b.Location) : '') + '<br>บันทึกล่าสุด: ' + (b.LastCheck ? U.dateTH(b.LastCheck) + (inf.checkDue ? ' <span class="chip warn">ถึงกำหนดตรวจแล้ว</span>' : '') : 'ยังไม่มี') + ' · ตั้งให้ตรวจทุก ' + b.CheckEvery + ' วัน (บันทึกถี่กว่านี้ได้ — เช่น รายวัน)</div>';
      var temps = logs.filter(function (l) { return Number(l.Temp); }).slice().reverse();
      tl.innerHTML = '<h3 style="margin:0 0 .5rem">บันทึกของรอบที่ ' + b.BatchNo + ' (' + logs.length + ')</h3>' + (temps.length > 1 ? '<div class="card" style="margin-bottom:.8rem">' + Charts.lines({ labels: temps.map(function (l) { return U.dateTH(l.CheckDate).replace(/ \d{4}$/, ''); }), unit: '°C', label: 'อุณหภูมิ', height: 200, series: [{ name: 'อุณหภูมิ', color: p.Color, values: temps.map(function (l) { return Number(l.Temp); }), area: true }] }) + '</div>' : '') + '<ul class="feed">' + (logs.slice(0, 15).map(function (l) { return logLine(l, isEM); }).join('') || '<li class="muted">ยังไม่มีบันทึก</li>') + '</ul>';
    }
    draw();
    card.addEventListener('click', function (e) { var t = e.target.closest('[data-fp]'); if (t) { fm.pk = t.dataset.fp; fm.bid = ''; draw(); } });
    card.addEventListener('change', function (e) { if (e.target.id === 'fm-b') { fm.bid = e.target.value; info(); } });
    card.addEventListener('submit', function (e) {
      if (e.target.id !== 'fm-f') return; e.preventDefault();
      var f = e.target, fd = new FormData(f), d = Object.fromEntries(fd.entries()), btn = $('#fm-go'), msg = $('#fm-msg'); d.actions = fd.getAll('actions'); d.project = fm.pk; msg.innerHTML = '';
      btn.disabled = true; btn.textContent = 'กำลังบันทึก…';
      API.call('submitFermentLog', d).then(function () {
        try { localStorage.setItem('env.logby', JSON.stringify({ by: d.by })); sessionStorage.setItem('env.logpin.' + fm.pk, d.pin); } catch (x) { /* */ }
        return App.refreshData();
      }).then(function () { U.toast('บันทึกการหมักแล้ว ขอบคุณครับ/ค่ะ'); fm.bid = d.batchId; draw(); }).catch(function (er) { msg.innerHTML = '<div class="alert bad" role="alert">' + esc(er.message) + '</div>'; btn.disabled = false; btn.textContent = '💾 บันทึกการหมัก'; });
    });
  }

  /* ------------------------------- ขอรับผลิตภัณฑ์ ------------------------------- */
  var REQ_ST = { pending: ['รอพิจารณา', 'warn'], approved: ['อนุมัติแล้ว — รอแจ้งวันรับ', 'info'], ready: ['พร้อมให้รับแล้ว', 'ok'], received: ['รับแล้ว', 'ok'], rejected: ['ไม่อนุมัติ', 'bad'], cancelled: ['ยกเลิกแล้ว', ''] };
  var FLAG = { staff: 'ForStaff', dept: 'ForDept', 'public': 'ForPublic', company: 'ForCompany' };
  var rq = { group: null, pid: '' };
  function requestables(g) { return P().filter(function (p) { return isOn(p.Requestable); }); }
  function viewRequest(q) {
    var all = requestables(); if (!all.length) return '<div class="container section"><div class="alert warn">ยังไม่มีโครงการที่เปิดให้ขอรับผลิตภัณฑ์</div></div>';
    rq.group = q.g || rq.group || 'staff'; rq.pre = q.p || ''; try { form.saved = JSON.parse(localStorage.getItem('env.me') || '{}'); } catch (e) { form.saved = {}; }
    return '<section class="page-head"><div class="container"><span class="eyebrow" style="color:#6ee7b7">ขอรับผลิตภัณฑ์</span><h1>ขอรับผลิตภัณฑ์ / เบิกของแบ่งปัน</h1><p>น้ำยา EM ปุ๋ยหมัก และวัสดุสำนักงานในคลังแบ่งปัน — ลงทะเบียนขอตามนัด ผู้ดูแลจะพิจารณาและแจ้งวันรับ</p></div></section>' +
      '<div class="container pull grid g-split" style="align-items:start;max-width:1100px"><div class="card" id="rq-card"><div class="lbl">1. ท่านเป็นใคร</div><div class="seg" id="seg">' + GROUPS.map(function (g) { return '<button type="button" data-g="' + g[0] + '" class="' + (g[0] === rq.group ? 'on' : '') + '"><span class="e">' + g[1] + '</span>' + g[2] + '<small>' + g[3] + '</small></button>'; }).join('') + '</div>' +
      '<form id="rf" class="form" style="margin-top:1.2rem" novalidate autocomplete="off"><div id="who"></div><div id="what"></div><div class="hp" aria-hidden="true"><input name="hp" tabindex="-1" autocomplete="off"></div><div id="rf-msg"></div></form></div>' +
      '<div class="card"><h3>ตรวจสอบสถานะคำขอ</h3><p class="small muted">กรอกรหัสคำขอและเบอร์โทรที่ใช้ขอ</p><form id="rs" class="form" novalidate><div class="field"><label for="rs-id">รหัสคำขอ</label><input id="rs-id" name="id" placeholder="RQ-XXXXXXXX" style="text-transform:uppercase"></div><div class="field"><label for="rs-ph">โทรศัพท์</label><input id="rs-ph" name="phone" inputmode="tel"></div><div id="rs-msg"></div><button class="btn" type="submit">ตรวจสอบ</button></form></div></div>';
  }
  function rqStock(p) {
    if (p.Metric !== 'food' && p.Metric !== 'leaf') return '';
    var list = (S.boot.batches || []).filter(function (b) { return b.ProjectKey === p.ProjectKey; }), rem = list.reduce(function (a, b) { return a + b.Stock.remaining; }, 0);
    var next = list.filter(function (b) { return b.Status === 'fermenting'; }).map(function (b) { return Core.batchInfo(b, nowBkk().iso, b.LastCheck).readyDate; }).sort()[0], unit = p.Metric === 'food' ? 'ลิตร' : 'กก.';
    return '<div class="alert ' + (rem > 0 ? 'ok' : 'warn') + ' small">คงเหลือพร้อมให้ขอรับตอนนี้ <b>' + nf(rem, 1) + ' ' + unit + '</b>' + (next ? ' · รอบที่กำลังหมักคาดว่าพร้อมเก็บ ' + U.dateTH(next) : '') + '</div>';
  }
  function rqWhat(g) {
    var avail = requestables(g); if (!avail.length) return '<div class="alert warn">ยังไม่มีผลิตภัณฑ์ที่เปิดรับคำขอจากกลุ่มนี้</div>';
    var cur = avail.some(function (p) { return p.ProjectKey === rq.pid; }) ? rq.pid : (avail.some(function (p) { return p.ProjectKey === rq.pre; }) ? rq.pre : avail[0].ProjectKey); rq.pid = cur;
    var p = proj(cur), units = Core.splitList(p.RequestUnits || p.Units), now = nowBkk(), sv = form.saved || {};
    return '<div class="lbl">3. รายละเอียดคำขอ</div><div class="row3"><div class="field" style="grid-column:span 2"><label class="req" for="project">ผลิตภัณฑ์</label><select id="project" name="project">' + avail.map(function (x) { return '<option value="' + x.ProjectKey + '"' + (x.ProjectKey === cur ? ' selected' : '') + '>' + esc(x.Emoji + ' ' + x.Label) + '</option>'; }).join('') + '</select></div>' +
      (p.Metric === 'share' ? '<div class="field"><label class="req" for="qty">จำนวน</label><input id="qty" name="qty" type="number" min="0" step="any" inputmode="decimal"></div></div><div class="field"><label class="req" for="itemId">รายการที่ต้องการเบิก</label><select id="itemId" name="itemId"><option value="">— เลือกรายการ —</option>' + ((S.boot.share || {}).items || []).map(function (i) { return '<option value="' + esc(i.ItemID) + '">' + esc(i.Name + ' — คงเหลือ ' + i.Qty + ' ' + i.Unit) + '</option>'; }).join('') + '</select></div>' :
        '<div class="field"><label class="req" for="qty">จำนวน</label><div style="display:flex;gap:.4rem"><input id="qty" name="qty" type="number" min="0" step="any" inputmode="decimal"><select name="unit" aria-label="หน่วย" style="width:auto" class="input">' + units.map(function (u) { return '<option>' + esc(u) + '</option>'; }).join('') + '</select></div></div></div>' + rqStock(p)) +
      '<div class="field"><label class="req" for="purpose">วัตถุประสงค์การใช้งาน</label><input id="purpose" name="purpose" maxlength="200" placeholder="เช่น ดับกลิ่นห้องน้ำ รดต้นไม้หน้าอาคาร"></div><div class="row2"><div class="field"><label for="place">สถานที่ที่จะนำไปใช้</label><input id="place" name="place" maxlength="200"></div><div class="field"><label for="wantedDate">วันที่ต้องการรับ</label><input id="wantedDate" name="wantedDate" type="date" min="' + now.iso + '"></div></div>' +
      '<div class="row2"><div class="field"><label class="req" for="phone">โทรศัพท์ติดต่อ</label><input id="phone" name="phone" inputmode="tel" maxlength="20" value="' + esc(sv.phone || '') + '"></div><div class="field"><label for="email">อีเมล</label><input id="email" name="email" type="email" maxlength="120"></div></div><div class="field"><label for="note">หมายเหตุ</label><textarea id="note" name="note" rows="2" maxlength="400"></textarea></div>' +
      (g !== 'dept' ? '<label class="small"><input type="checkbox" name="consent" value="1"> ข้าพเจ้ายอมรับ<a href="#/privacy" target="_blank" rel="noopener">ประกาศการคุ้มครองข้อมูลส่วนบุคคล</a></label>' : '') + '<button class="btn primary lg" type="submit" id="rbtn">ส่งคำขอ</button>';
  }
  function bindRequest() {
    var f = $('#rf'); if (!f) return;
    var g = rq.group; $('#who').innerHTML = whoHtml(g); $('#what').innerHTML = rqWhat(g);
    f.onchange = function (e) { if (e.target.id === 'project') { rq.pid = e.target.value; $('#what').innerHTML = rqWhat(g); } else if (e.target.id === 'deptId') { var o = e.target.selectedOptions[0]; $('#pinbox').classList.toggle('hide', !(o && o.dataset.pin === '1')); } };
    var ds = $('#deptId'); if (ds) ds.dispatchEvent(new Event('change', { bubbles: true }));
    $('#seg').onclick = function (e) { var b = e.target.closest('[data-g]'); if (b) { rq.group = b.dataset.g; rq.pid = ''; $$('#seg button').forEach(function (x) { x.classList.toggle('on', x === b); }); bindRequest(); } };
    f.onsubmit = function (e) {
      e.preventDefault(); var d = Object.fromEntries(new FormData(f).entries()), btn = $('#rbtn'); $('#rf-msg').innerHTML = '';
      d.group = g; d.consent = !!d.consent; btn.disabled = true; btn.textContent = 'กำลังส่ง…';
      API.call('requestProduct', d).then(function (r) {
        $('#rq-card').innerHTML = '<div class="done-box"><div class="big">📨</div><h2>ส่งคำขอเรียบร้อย</h2><p>รหัสคำขอของท่านคือ</p><h2 style="color:var(--brand)">' + esc(r.id) + '</h2><p class="muted">โปรดจดรหัสนี้ไว้ — ตรวจสอบสถานะและวันรับได้ที่ช่อง "ตรวจสอบสถานะคำขอ" ด้วยรหัสนี้และเบอร์โทรที่ใช้ขอ' + (r.status === 'approved' ? '<br>คำขอได้รับการอนุมัติอัตโนมัติ รอผู้ดูแลแจ้งวันรับ' : '') + '</p><a class="btn" href="#/">กลับหน้าแรก</a></div>';
      }).catch(function (er) { $('#rf-msg').innerHTML = '<div class="alert bad" role="alert">' + esc(er.message) + '</div>'; btn.disabled = false; btn.textContent = 'ส่งคำขอ'; });
    };
    $('#rs').onsubmit = function (e) {
      e.preventDefault(); var d = Object.fromEntries(new FormData(e.target).entries());
      var show = function (r) {
        var st = REQ_ST[r.status] || [r.status, ''], p = proj(r.project) || { Label: r.project, Emoji: '' };
        $('#rs-msg').innerHTML = '<div class="alert ' + (st[1] === 'bad' ? 'bad' : st[1] === 'ok' ? 'ok' : st[1] === 'warn' ? 'warn' : 'info') + '"><b>' + esc(st[0]) + '</b><br>' + esc(p.Emoji + ' ' + p.Label) + ' · ขอ ' + auto(r.qty) + ' ' + esc(r.unit) + (r.status === 'received' ? '<br>รับจริง ' + auto(r.confirmedQty) + ' ' + esc(r.unit) : '') + (r.note ? '<br>ข้อความจากผู้ดูแล: ' + esc(r.note) : '') + (r.status === 'pending' || r.status === 'approved' ? '<br><button type="button" class="btn sm danger" id="rs-cancel" style="margin-top:.5rem">ยกเลิกคำขอ</button>' : '') + '</div>';
        var c = $('#rs-cancel'); if (c) c.onclick = function () { U.confirm('ยกเลิกคำขอ ' + r.id + ' ?', 'ยกเลิกคำขอ', true).then(function (ok) { if (ok) API.call('cancelRequest', d).then(function () { U.toast('ยกเลิกคำขอแล้ว'); e.target.dispatchEvent(new Event('submit', { cancelable: true })); }).catch(function (er) { U.toast(er.message, 'err'); }); }); };
      };
      API.call('requestStatus', d).then(show).catch(function (er) { $('#rs-msg').innerHTML = '<div class="alert bad" role="alert">' + esc(er.message) + '</div>'; });
    };
  }

  /* ------------------------------- Router / Shell ------------------------------- */
  var NAV = [['#/', 'ภาพรวม'], ['#/projects', 'โครงการ'], ['#/report', 'รายงาน'], ['#/initiatives', 'โครงการหลัก'], ['#/submit', 'บันทึกข้อมูล'], ['#/join', 'สมัครเข้าร่วม'], ['#/contact', 'ติดต่อ']];
  function parse() { var h = location.hash.replace(/^#\/?/, ''), qi = h.indexOf('?'), path = qi < 0 ? h : h.slice(0, qi), q = {}; if (qi >= 0) h.slice(qi + 1).split('&').forEach(function (kv) { var p = kv.split('='); q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); }); return { parts: path.split('/').filter(Boolean), q: q }; }
  function shell() {
    var set = sett();
    $('#nav').innerHTML = NAV.map(function (n) { return '<a href="' + n[0] + '" data-nav="' + n[0] + '">' + n[1] + '</a>'; }).join('') + '<a href="#/admin" data-nav="#/admin" class="btn sm" style="margin-left:.4rem">🔐 ผู้ดูแล</a>';
    $('#brand-name').textContent = set.SiteName; $('#brand-sub').textContent = set.HospitalName;
    $('#ft-name').textContent = set.HospitalName; $('#ft-unit').textContent = set.OwnerUnit;
    document.title = set.SiteName + ' · ' + set.HospitalName;
  }
  function route() {
    U.Src.reset(); var r = parse(), v = $('#view'), first = r.parts[0] || '';
    document.body.classList.toggle('is-admin', first === 'admin');
    $$('#nav a').forEach(function (a) { var h = a.dataset.nav.replace('#/', ''); a.classList.toggle('active', h === first || (h === '' && first === '') || (h === 'projects' && first === 'project')); });
    $('#nav').classList.remove('open');
    if (!S.boot) return;
    if (first === 'admin') { w.Admin.render(v, r.parts.slice(1), r.q, S); return; }
    var html;
    try {
      if (first === '') html = viewHome(); else if (first === 'projects') html = viewProjectsPage(); else if (first === 'project') html = viewProject(r.parts[1]);
      else if (first === 'submit') html = viewSubmit(r.q); else if (first === 'join') html = viewJoin(r.q); else if (first === 'request') html = viewRequest(r.q); else if (first === 'report') html = viewReport();
      else if (first === 'initiatives') html = r.parts[1] === 'report' ? w.IniReport.view(w.App.H) : viewInitiatives(); else if (first === 'ferment') html = viewFerment(r.q); else if (first === 'exec') html = r.parts[1] === 'initiatives' ? w.IniReport.view(w.App.H) : w.Exec.view(w.App.H); else if (first === 'contact') html = viewContact(); else if (first === 'privacy') html = viewPrivacy(); else html = notFound();
    } catch (e) { console.error(e); html = '<div class="container section"><div class="alert bad">เกิดข้อผิดพลาดในการแสดงผลหน้านี้: ' + esc(e.message) + '</div></div>'; }
    v.innerHTML = html; v.classList.remove('fade'); w.scrollTo(0, 0);
    if (first === 'submit') bindSubmit(); else if (first === 'join') bindJoin(); else if (first === 'request') bindRequest(); else if (first === 'report') bindReport(); else if (first === 'ferment') bindFerment(); else if (first === 'exec' && r.parts[1] !== 'initiatives') w.Exec.bind(v, w.App.H); else if (first === 'contact') bindContact(); else if ((first === 'initiatives' && r.parts[1] === 'report') || first === 'exec') w.IniReport.bind(v);
    U.observe(v);
  }
  function viewProjectsPage() {
    var s = sum(), months = monthsOfRange(), pl = periodLabel(), set = sett();
    return '<section class="page-head"><div class="container"><span class="eyebrow" style="color:#6ee7b7">โครงการ</span><h1>โครงการสิ่งแวดล้อมทั้งหมด</h1><p>' + periodLabel() + '</p></div></section><div class="container pull"><div class="card no-print" style="margin-bottom:1.1rem">' + periodBar() + '</div>' + goalStrip(P(), months, s) + '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(280px,1fr))">' + P().map(function (p) {
      var t = s.byProject[p.ProjectKey], g = goalStats(p, months, s), kf = keyFigure(p, t);
      return '<a class="pcard tilt reveal" href="#/project/' + p.ProjectKey + '" style="--c:' + p.Color + '"><span class="glow"></span><div class="row"><div class="em">' + cardIcon(p) + '</div>' + (g && g.pct != null ? Charts.ring(g.pct, p.Color, 56, U.Src.add(ringTrace(p, g, s, months))) : '') + '</div><h3>' + esc(p.Label) + '</h3><div class="tag">' + esc(p.Tagline) + '</div><div class="fig"' + U.Src.attr(function () { return Trace.qtySpec({ p: p, t: t, s: s, set: set, months: months, period: pl }); }) + '>' + kf.main + '</div><div class="small muted">' + (kf.sub || '&nbsp;') + '</div>' + goalLine(p, g) + '<div>' + audChips(p) + '</div></a>';
    }).join('') + '</div></div>';
  }

  /* delegated events */
  document.addEventListener('change', function (e) {
    var id = e.target.id, per = e.target.closest && e.target.closest('.per'); if (!per || !changePeriod(id, e.target.value, !!$('#pt option[value=all]', per))) return;
    var y = w.scrollY, bar = per.getBoundingClientRect().top; route();   // วาดใหม่โดยให้ตัวเลือกอยู่ที่เดิมบนจอ
    var again = $('.per #' + id); if (again) { again.focus({ preventScroll: true }); w.scrollTo({ top: Math.max(0, w.scrollY + again.closest('.per').getBoundingClientRect().top - bar), behavior: 'instant' }); } else w.scrollTo({ top: y, behavior: 'instant' });
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'sh-q') { var q = e.target.value.trim().toLowerCase(); $$('#sh-tbl tbody tr').forEach(function (tr) { tr.style.display = !q || (tr.dataset.q || '').indexOf(q) >= 0 ? '' : 'none'; }); }
  });
  document.addEventListener('click', function (e) {
    var shb = e.target.closest('[data-share]'); if (shb && proj(shb.dataset.share)) { e.preventDefault(); openShare(proj(shb.dataset.share)); return; }
    var dc = e.target.closest('[data-csv-dept]'); if (dc) { deptCsv(dc.dataset.csvDept); return; }
    var ft = e.target.closest('[data-ftf]');
    if (ft) { var m = ft.dataset.ftf; $$('[data-ftf]').forEach(function (x) { x.classList.toggle('primary', x === ft); }); $$('#ftf-tbl tbody tr').forEach(function (tr) { tr.style.display = m === 'all' || (m === 'ret' && tr.dataset.ret === '1') || (m === 'out' && tr.dataset.out === '1') ? '' : 'none'; }); return; }
    var b = e.target.closest('[data-if]'); if (b) { S.iniFilter = b.dataset.if; route(); return; }
    var i = e.target.closest('[data-ini]'); if (i) { iniModal(i.dataset.ini); return; }
    var a = e.target.closest('[data-again]'); if (a) { e.preventDefault(); route(); return; }
    if (e.target.closest('#burger')) $('#nav').classList.toggle('open');
    if (e.target.closest('#theme')) { var d = document.documentElement, dark = d.dataset.theme !== 'dark'; d.dataset.theme = dark ? 'dark' : 'light'; try { localStorage.setItem('env.theme', d.dataset.theme); } catch (x) { /* */ } }
    if (e.target.closest('#demo-reset')) { DemoServer.reset(); API.token = ''; location.reload(); }
  });
  w.addEventListener('hashchange', route);
  w.addEventListener('env:auth-lost', function () { if (parse().parts[0] === 'admin') route(); });

  function load() {
    $('#view').innerHTML = '<div class="container section"><div class="skeleton" style="height:320px"></div><br><div class="grid g3"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div></div>';
    return API.call('bootstrap').then(function (b) {
      S.boot = b; var c = nowBkk().y, ys = years();
      if (!S.period.year) S.period.year = ys.indexOf(c) >= 0 && S.boot.agg.some(function (r) { return r.Year === c; }) ? c : (ys.filter(function (y) { return S.boot.agg.some(function (r) { return r.Year === y; }); })[0] || c);
      shell(); route();
    }).catch(function (err) { $('#view').innerHTML = '<div class="container section"><div class="card center"><div style="font-size:3rem">📡</div><h2>โหลดข้อมูลไม่สำเร็จ</h2><p class="muted">' + esc(err.message) + '</p><button class="btn primary" onclick="location.reload()">ลองใหม่</button></div></div>'; });
  }
  w.App = { reload: function () { return load(); }, S: S, route: route,
    /** ตัวช่วยที่หน้าสรุปผู้บริหาร (exec.js) ใช้ร่วมกัน */
    H: { S: S, P: P, proj: proj, sett: sett, sum: sum, range: range, monthsOfRange: monthsOfRange, periodLabel: periodLabel, periodBar: periodBar, periodSlug: periodSlug, rangeDays: rangeDays, inRange: inRange, mLabels: mLabels, prevSum: prevSum, delta: delta, deltaLine: deltaLine, cmpNote: cmpNote, batchInRange: batchInRange, batchYield: batchYield,
      /** ช่วงที่ใช้กรองตารางผู้ดูแล · null = ทุกช่วงเวลา */
      listRange: function () { return S.listAll ? null : range(); }, targetOf: targetOf, unitOf: unitOf, keyFigure: keyFigure, goalStats: goalStats, goalSt: goalSt, goalRef: goalRef, skipNote: skipNote, formula: formula, route: route, years: years, nowBkk: nowBkk, isOn: isOn, openShare: openShare },
    /** ดึงข้อมูลสาธารณะใหม่แบบเงียบ ๆ (ใช้หลังผู้ดูแลแก้ไขข้อมูล) โดยไม่วาดหน้าใหม่ */
    refreshData: function () { return API.call('bootstrap').then(function (b) { S.boot = b; return b; }).catch(function () { /* ไม่เป็นไร */ }); } };

  try { var th = localStorage.getItem('env.theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); document.documentElement.dataset.theme = th; } catch (e) { /* */ }
  if (window.__coreStale) return;
  if (API.demo) { var bar = $('#demo-bar'); if (bar) bar.hidden = false; }
  load();
})(window);
