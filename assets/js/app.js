/* หน้าเว็บสาธารณะ: ภาพรวม / โครงการ / บันทึกข้อมูล / สมัครเข้าร่วม / รายงาน / โครงการหลัก / ติดต่อ */
(function (w) {
  'use strict';
  var $ = U.$, $$ = U.$$, esc = U.esc, nf = U.n, auto = U.auto;
  var S = { boot: null, period: { type: (function () { try { return localStorage.getItem('env.ptype') === 'fiscal' ? 'fiscal' : 'calendar'; } catch (e) { return 'calendar'; } })(), year: null }, gran: 'month', repProject: '', iniFilter: 'all' };
  var ST = { ongoing: ['กำลังดำเนินการ', 'info'], delayed: ['ล่าช้า', 'bad'], done: ['เสร็จสมบูรณ์', 'ok'], planned: ['วางแผน', ''] };
  var GROUPS = [['staff', '🧑‍⚕️', 'เจ้าหน้าที่', 'ใช้รหัสพนักงาน'], ['dept', '🏥', 'หน่วยงาน', 'รายงานของหน่วย'], ['public', '🙋', 'ประชาชน', 'สมัครสมาชิกก่อน'], ['company', '🏢', 'บริษัท/องค์กร', 'สมัครสมาชิกก่อน']];

  /* ------------------------------- ข้อมูล ------------------------------- */
  var P = function () { return S.boot.projects; };
  var proj = function (k) { return P().filter(function (p) { return p.ProjectKey === k; })[0]; };
  var sett = function () { return S.boot.settings; };
  var isOn = Core.truthy;
  function nowBkk() { var d = U.todayBkk(); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, iso: d.toISOString().slice(0, 10) }; }
  function range() { return Core.periodRange(S.period.type, S.period.year, Number(sett().FiscalStartMonth) || 10); }
  function sum(opt) { return Core.summarize(S.boot.agg, P(), sett(), Object.assign({}, range(), opt || {})); }
  function years() {
    var ys = {}, c = nowBkk().y; S.boot.agg.forEach(function (r) { ys[r.Year] = 1; }); ys[c] = 1;
    if (S.period.type === 'fiscal') ys[c + 1] = 1;
    return Object.keys(ys).map(Number).sort(function (a, b) { return b - a; });
  }
  function monthsOfRange() {
    var r = range(), out = [], y = Math.floor(r.from / 100), m = r.from % 100;
    for (var i = 0; i < 12; i++) { out.push({ y: y, m: m }); m++; if (m > 12) { m = 1; y++; } } return out;
  }
  function periodLabel() {
    var y = S.period.year, fm = Number(sett().FiscalStartMonth) || 10;
    return S.period.type === 'fiscal' ? 'ปีงบประมาณ ' + U.be(y) + ' (' + U.MSHORT[fm - 1] + ' ' + U.be(y - 1) + ' – ' + U.MSHORT[(fm + 10) % 12] + ' ' + U.be(y) + ')' : 'ปี พ.ศ. ' + U.be(y);
  }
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

  function periodBar() {
    var ys = years();
    return '<div class="toolbar no-print"><select class="input" id="pt" aria-label="ประเภทปี" style="width:auto"><option value="calendar"' + (S.period.type === 'calendar' ? ' selected' : '') + '>ปีปฏิทิน</option><option value="fiscal"' + (S.period.type === 'fiscal' ? ' selected' : '') + '>ปีงบประมาณ</option></select>' +
      '<select class="input" id="py" aria-label="ปี" style="width:auto">' + ys.map(function (y) { return '<option value="' + y + '"' + (y === S.period.year ? ' selected' : '') + '>พ.ศ. ' + U.be(y) + '</option>'; }).join('') + '</select></div>';
  }

  /* ------------------------------- หน้าแรก ------------------------------- */
  function kpi(ico, color, label, valueHtml, unit) {
    return '<div class="kpi reveal tilt" style="--c:' + color + '"><div class="ico" aria-hidden="true">' + ico + '</div><div class="v">' + valueHtml + (unit ? '<span class="u">' + unit + '</span>' : '') + '</div><div class="l">' + label + '</div></div>';
  }
  function viewHome() {
    var s = sum(), set = sett(), c = U.co2(s.total.co2), trees = s.total.co2 / (set.Co2AbsorbedPerTreeKgYear || 20), cart = s.byProject.cartridge ? s.byProject.cartridge.q : 0;
    var value = s.total.baht + s.total.saved, months = monthsOfRange();
    var col = {}; P().forEach(function (p) { col[p.ProjectKey] = p.Color; });
    var withCo2 = P().filter(function (p) { return s.byProject[p.ProjectKey].co2 > 0; });
    var chart = Charts.bars({ labels: months.map(function (x) { return U.MSHORT[x.m - 1]; }), stacked: true, unit: 'kgCO₂e', label: 'ก๊าซเรือนกระจกที่ลดได้รายเดือน',
      series: withCo2.map(function (p) { return { name: p.Label, color: p.Color, values: months.map(function (x) { var b = s.byMonth[x.y + '-' + x.m]; return b && b.byProject[p.ProjectKey] ? b.byProject[p.ProjectKey].co2 : 0; }) }; }) });
    var donut = Charts.donut(withCo2.map(function (p) { return { label: p.Label, value: s.byProject[p.ProjectKey].co2, color: p.Color }; }), { big: c.t, small: c.u });
    var leg = withCo2.map(function (p) { return '<span><i style="background:' + p.Color + '"></i>' + esc(p.Label) + '</span>'; }).join('');
    var cards = P().map(function (p) {
      var t = s.byProject[p.ProjectKey], tgt = targetOf(p.ProjectKey, months), pct = tgt > 0 ? Math.min(1, t.q / tgt) : null, kf = keyFigure(p, t);
      return '<a class="pcard tilt reveal" href="#/project/' + p.ProjectKey + '" style="--c:' + p.Color + '"><span class="glow"></span><div class="row"><div class="em">' + cardIcon(p) + '</div>' + (pct != null ? Charts.ring(pct, p.Color, 56) : (isOn(p.IsOpen) ? '<span class="chip ok">เปิดรับข้อมูล</span>' : '<span class="chip">แสดงผลอย่างเดียว</span>')) + '</div>' +
        '<h3>' + esc(p.Label) + '</h3><div class="tag">' + esc(p.Tagline) + '</div><div class="fig">' + kf.main + '</div><div class="small muted">' + (kf.sub || '&nbsp;') + (t.co2 > 0 ? ' · ลด ' + U.co2(t.co2).t + ' ' + U.co2(t.co2).u : '') + '</div><div>' + audChips(p) + '</div></a>';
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
    var cnt = { ongoing: 0, delayed: 0, done: 0, planned: 0 }; S.boot.initiatives.filter(function (i) { return !Number(i.IsArchived); }).forEach(function (i) { cnt[i.Status] = (cnt[i.Status] || 0) + 1; });
    var iniDonut = Charts.donut([{ label: 'ดำเนินการ', value: cnt.ongoing, color: '#2563eb' }, { label: 'ล่าช้า', value: cnt.delayed, color: '#dc2626' }, { label: 'เสร็จสมบูรณ์', value: cnt.done, color: '#059669' }, { label: 'วางแผน', value: cnt.planned, color: '#94a3b8' }], { big: String(cnt.ongoing + cnt.delayed + cnt.done + cnt.planned), small: 'โครงการหลัก' });
    var hn = esc(set.HospitalName);
    return '<section class="hero"><div class="container"><div><span class="hero-badge">🌿 ' + hn + '</span><h1>ร่วมกัน<em>ลดคาร์บอน</em><br>สร้างโรงพยาบาลสีเขียว</h1><p class="lead">ติดตามผลโครงการสิ่งแวดล้อมของโรงพยาบาลแบบเรียลไทม์ — ตั้งแต่การลดกระดาษ การรีไซเคิล ไปจนถึงปริมาณก๊าซเรือนกระจกที่ลดได้ โปร่งใส ตรวจสอบได้ และทุกคนมีส่วนร่วมได้</p><div class="hero-cta"><a class="btn primary lg" href="#/submit">✍️ บันทึกข้อมูลโครงการ</a><a class="btn ghost lg" href="#/report">📊 ดูรายงานสรุป</a></div></div>' +
      '<div class="hero-stage" aria-hidden="true"><div class="float-card fc1"><div class="k">ก๊าซเรือนกระจกที่ลดได้ · ' + periodLabel() + '</div><div class="v">' + c.t + ' <small style="font-size:1rem">' + c.u + '</small></div><div class="s">เทียบเท่าต้นไม้ดูดซับ ~' + nf(trees, 0) + ' ต้น/ปี</div></div><div class="float-card fc2"><div class="k">กระดาษที่ลดได้</div><div class="v">' + nf(s.total.sheets) + '</div><div class="s">แผ่น</div></div><div class="float-card fc3"><div class="k">น้ำมันใช้แล้ว · ตลับหมึก</div><div class="v">' + nf(s.total.liters) + ' ล. · ' + nf(cart) + ' ตลับ</div><div class="s">ส่งต่อสู่การรีไซเคิล</div></div></div></div><div class="hero-wave"></div></section>' +
      '<div class="container"><div class="kpis">' +
      kpi('🌍', '#10b981', 'ก๊าซเรือนกระจกที่ลดได้', '<span data-to="' + c.v + '" data-d="' + (c.u === 'tCO₂e' ? 2 : 1) + '">0</span>', c.u) +
      kpi('🌳', '#65a30d', 'เทียบเท่าต้นไม้ดูดซับ (ต้น/ปี)', '<span data-to="' + trees + '">0</span>', 'ต้น') +
      kpi('📄', '#2563eb', 'กระดาษที่ลดได้', '<span data-to="' + s.total.sheets + '">0</span>', 'แผ่น') +
      kpi('🛢️', '#d97706', 'น้ำมันใช้แล้วที่ส่งต่อ', '<span data-to="' + s.total.liters + '">0</span>', 'ลิตร') +
      kpi('🖨️', '#7c3aed', 'ตลับหมึกที่รวบรวม', '<span data-to="' + cart + '">0</span>', 'ตลับ') +
      kpi('💰', '#0891b2', 'มูลค่าที่เกิดขึ้น/ประหยัดได้', '<span data-to="' + value + '">0</span>', 'บาท') + '</div></div>' +
      '<section class="section"><div class="container"><div class="section-head"><div><span class="eyebrow">ภาพรวม</span><h2>ก๊าซเรือนกระจกที่ลดได้รายเดือน</h2><p>' + periodLabel() + ' · คำนวณจากข้อมูลที่ผู้ดูแลระบบอนุมัติแล้ว</p></div>' + periodBar() + '</div>' +
      '<div class="grid g-split"><div class="card reveal">' + chart + '<div class="legend" style="margin-top:.5rem">' + leg + '</div></div><div class="card reveal"><h3>สัดส่วนตามโครงการ</h3><div class="donut-wrap">' + donut + '</div><p class="small muted" style="margin-top:.8rem">ค่าตั้งต้นของ kgCO₂e อ้างอิงจากระบบเดิม ดูที่มาและสูตรได้ในหน้า <a href="#/report">รายงาน</a></p></div></div></div></section>' +
      '<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><span class="eyebrow">โครงการ</span><h2>' + P().length + ' โครงการย่อย</h2><p>เลือกโครงการเพื่อดูผลลัพธ์และวิธีเข้าร่วม</p></div></div><div class="grid g-auto" style="grid-template-columns:repeat(auto-fill,minmax(280px,1fr))">' + cards + '</div></div></section>' +
      '<section class="section" style="background:var(--bg2)"><div class="container"><div class="section-head"><div><span class="eyebrow">ร่วมกับเรา</span><h2>ใครร่วมโครงการได้บ้าง</h2><p>ทุกกลุ่มมีช่องทางบันทึกข้อมูลที่เหมาะสม — ข้อมูลทุกรายการผ่านการตรวจสอบก่อนแสดงผล</p></div></div><div class="grid g4">' + aud + '</div></div></section>' +
      (P().some(function (p) { return isOn(p.Requestable); }) ? '<section class="section" style="padding-bottom:0"><div class="container"><div class="card reveal" style="display:flex;gap:1.2rem;align-items:center;flex-wrap:wrap;background:linear-gradient(135deg,color-mix(in srgb,var(--brand2) 14%,var(--surface)),var(--surface))"><div style="font-size:2.6rem">🧴</div><div style="flex:1;min-width:240px"><h3 style="margin:0">ขอรับน้ำยา EM / ปุ๋ยหมัก · เบิกของแบ่งปัน</h3><p class="muted" style="margin:.2rem 0 0">ผลิตภัณฑ์จากเศษอาหารและใบไม้ และวัสดุสำนักงานในคลังแบ่งปัน ลงทะเบียนขอตามนัด ตรวจสถานะคำขอได้ทุกเมื่อ</p></div><a class="btn primary" href="#/request">ขอรับผลิตภัณฑ์</a></div></div></section>' : '') +
      '<section class="section"><div class="container grid g2"><div class="card reveal"><div class="section-head" style="margin-bottom:.5rem"><h3 style="margin:0">ความเคลื่อนไหวล่าสุด</h3></div><ul class="feed">' + feed + '</ul></div><div class="card reveal"><div class="section-head" style="margin-bottom:.5rem"><h3 style="margin:0">ความคืบหน้าโครงการหลัก</h3><a class="small" href="#/initiatives">ดูทั้งหมด →</a></div><div class="donut-wrap">' + iniDonut + '<div class="legend" style="flex-direction:column;gap:.5rem"><span><i style="background:#2563eb"></i>กำลังดำเนินการ ' + cnt.ongoing + '</span><span><i style="background:#dc2626"></i>ล่าช้า ' + cnt.delayed + '</span><span><i style="background:#059669"></i>เสร็จสมบูรณ์ ' + cnt.done + '</span><span><i style="background:#94a3b8"></i>วางแผน ' + cnt.planned + '</span></div></div></div></div></section>';
  }

  /* ------------------------------- หน้าโครงการ ------------------------------- */
  function viewProject(key) {
    var p = proj(key); if (!p) return notFound();
    var s = sum({ project: key }), t = s.byProject[key], months = monthsOfRange(), set = sett();
    var tgt = months.map(function (x) { return targetOf(key, [x]); }), tgtSum = tgt.reduce(function (a, b) { return a + b; }, 0);
    var chart = Charts.bars({ labels: months.map(function (x) { return U.MSHORT[x.m - 1]; }), unit: unitOf(p), targetUnit: unitOf(p), label: 'ผลรายเดือน',
      series: [{ name: p.Label, color: p.Color, values: months.map(function (x) { var b = s.byMonth[x.y + '-' + x.m]; return b && b.byProject[key] ? b.byProject[key].q : 0; }) }], target: tgt });
    var all = Core.summarize(S.boot.agg, P(), set, { project: key }), ys = Object.keys(all.byYear).map(Number).sort();
    var yc = ys.length > 1 ? Charts.bars({ labels: ys.map(function (y) { return String(U.be(y)); }), unit: unitOf(p), label: 'ผลรายปี', height: 220, targetUnit: unitOf(p), target: ys.map(function (y) { var v = Core.targetOfYear(S.boot.targets, key, y); return v > 0 ? v : null; }), series: [{ name: p.Label, color: p.Color, values: ys.map(function (y) { return all.byYear[y].byProject[key].q; }) }] }) : '';
    var lead = S.boot.leaders.filter(function (l) { return l.ProjectKey === key && l.Year === S.period.year; }).sort(function (a, b) { return b.Qty - a.Qty; }).slice(0, 8);
    var recent = S.boot.recent.filter(function (r) { return r.ProjectKey === key; }).slice(0, 6);
    var pct = tgtSum > 0 ? t.q / tgtSum : null, kf = keyFigure(p, t), c = U.co2(t.co2);
    var canSubmit = isOn(p.IsOpen);
    var revenue = t.baht + t.saved;
    return '<section class="proj-head" style="--c:' + p.Color + '"><div class="big-em" aria-hidden="true">' + esc(p.Emoji) + '</div><div class="container"><a href="#/" style="color:#fff;opacity:.85" class="small">← กลับภาพรวม</a><h1>' + esc(p.Emoji) + ' ' + esc(p.Label) + '</h1><p>' + esc(p.Tagline) + '</p><div class="toolbar">' + audChips(p) + '</div><div class="hero-cta">' + (canSubmit ? '<a class="btn lg" style="color:' + p.Color + '" href="#/submit?p=' + key + '">✍️ บันทึกข้อมูลโครงการนี้</a>' : '<span class="chip">โครงการนี้ยังไม่เปิดรับบันทึกข้อมูลจากภายนอก</span>') + (isOn(p.Requestable) ? '<a class="btn lg ghost" style="color:#fff;border-color:rgba(255,255,255,.55)" href="#/request?p=' + key + '">🧴 ขอรับผลิตภัณฑ์</a>' : '') + '</div></div></section>' +
      '<div class="container pull"><div class="grid g4"><div class="kpi reveal" style="--c:' + p.Color + '"><div class="l">' + periodLabel() + '</div><div class="v">' + kf.main + '</div><div class="l">' + (kf.sub || 'ปริมาณรวม') + '</div></div>' +
      kpi('🌍', '#10b981', 'ก๊าซเรือนกระจกที่ลดได้', '<span data-to="' + c.v + '" data-d="' + (c.u === 'tCO₂e' ? 2 : 1) + '">0</span>', c.u) +
      kpi('📝', '#2563eb', 'จำนวนรายการที่บันทึก', '<span data-to="' + t.n + '">0</span>', 'รายการ') +
      (pct != null ? '<div class="kpi reveal" style="--c:' + p.Color + '"><div class="l">ความคืบหน้าเทียบเป้าหมาย</div><div class="v" style="display:flex;align-items:center;gap:.7rem">' + Charts.ring(Math.min(1, pct), p.Color, 64) + '<span class="small muted" style="font-weight:400">เป้า ' + nf(tgtSum) + ' ' + esc(unitOf(p)) + '</span></div></div>' : kpi('💰', '#0891b2', 'มูลค่าที่เกิดขึ้น/ประหยัดได้', '<span data-to="' + revenue + '">0</span>', 'บาท')) + '</div></div>' +
      '<section class="section"><div class="container"><div class="section-head"><div><h2>ผลการดำเนินงานรายเดือน</h2><p>แท่ง = ผลจริง · เส้นประ = เป้าหมาย (' + esc(unitOf(p)) + ')</p></div>' + periodBar() + '</div><div class="grid g-split"><div class="card reveal">' + chart + '</div><div class="card reveal"><h3>วิธีเข้าร่วม</h3><p>' + esc(p.HowTo || '—') + '</p><h3 style="margin-top:1rem">วิธีคำนวณก๊าซเรือนกระจก</h3><p class="small muted" style="margin:0">' + esc(formula(p)) + '</p>' + (revenue > 0 ? '<p class="small" style="margin-top:.8rem">💰 มูลค่ารวมในช่วงนี้ <b>' + nf(revenue) + ' บาท</b></p>' : '') + (isOn(p.Requestable) ? '<p class="small" style="margin-top:.8rem">🧴 แจกจ่ายให้ผู้ขอรับแล้วสะสม <b>' + ((S.boot.distributed || []).filter(function (d) { return d.ProjectKey === key; }).map(function (d) { return nf(d.Qty, 1) + ' ' + esc(d.Unit) + ' (' + d.Count + ' ราย)'; }).join(', ') || 'ยังไม่มี') + '</b> · <a href="#/request?p=' + key + '">ขอรับผลิตภัณฑ์</a></p>' : '') + '</div></div></div></section>' +
      goalSection(p) + '<section class="section" style="padding-top:0"><div class="container grid g2">' +
      (yc ? '<div class="card reveal"><h3>เปรียบเทียบรายปี</h3>' + yc + '</div>' : '') +
      '<div class="card reveal"><h3>หน่วยงานที่ร่วมโครงการสูงสุด · พ.ศ. ' + U.be(S.period.year) + '</h3>' + (lead.length ? Charts.hbars(lead.map(function (l) { return { label: l.Dept, value: l.Qty }; }), p.Color, unitOf(p)) : '<p class="muted">ยังไม่มีข้อมูลจากหน่วยงาน</p>') + '</div>' +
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
    months.forEach(function (x) { var b = s.byMonth[x.y + '-' + x.m] || { total: Core.emptyTotals() }; rows.push({ label: U.MONTHS[x.m - 1] + ' ' + U.be(x.y), t: b.total }); });
    return rows;
  }
  function reportGoals(list, s, months) {
    var gs = list.map(function (p) { return { p: p, g: goalStats(p, months, s) }; }).filter(function (x) { return x.g; });
    if (!gs.length) return '<div class="alert info small" style="margin-top:1.1rem">ยังไม่ได้ตั้งเป้าหมายในช่วงนี้ — ตั้งได้ที่หน้า Admin → โครงการย่อย &amp; เป้าหมาย</div>';
    var n = { achieved: 0, ontrack: 0, near: 0, behind: 0, notstarted: 0 }; gs.forEach(function (x) { n[x.g.status]++; });
    return '<div class="card" style="margin-top:1.1rem"><div class="toolbar"><h3 style="margin:0">ความคืบหน้าเป้าหมายทุกโครงการ</h3><span class="grow"></span><span class="chip ok">ถึง/ตามแผน ' + (n.achieved + n.ontrack) + '</span><span class="chip info">ใกล้เคียง ' + n.near + '</span><span class="chip bad">ล่าช้า ' + n.behind + '</span></div><p class="small muted" style="margin:.2rem 0 .8rem">' + periodLabel() + ' · คาดการณ์สิ้นช่วง = ผลจริง + อัตราเฉลี่ยรายเดือนที่ผ่านมา × เดือนที่เหลือ</p><div class="tbl-wrap"><table class="tbl"><thead><tr><th>โครงการ</th><th class="r">ผลจริงสะสม</th><th class="r">เป้าหมาย</th><th style="min-width:160px">บรรลุเป้า</th><th class="r">คาดสิ้นช่วง</th><th>สถานะ</th></tr></thead><tbody>' +
      gs.map(function (x) {
        var p = x.p, g = x.g, st = GOAL_ST[g.status], u = unitOf(p);
        return '<tr><td><a href="#/project/' + p.ProjectKey + '">' + esc(p.Emoji + ' ' + p.Label) + '</a></td><td class="r num">' + auto(g.actual) + ' <small class="muted">' + esc(u) + '</small></td><td class="r num">' + auto(g.target) + '</td><td><div class="bar" style="--c:' + p.Color + '"><i style="width:' + Math.min(100, g.pct * 100) + '%"></i></div><div class="small num">' + nf(g.pct * 100, 1) + '%</div></td><td class="r num">' + auto(g.forecast) + ' <small class="muted">(' + nf(g.forecastPct * 100) + '%)</small></td><td><span class="chip ' + st[1] + '">' + st[0] + '</span></td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }  function viewReport() {
    var set = sett(), pf = S.repProject, s = sum(pf ? { project: pf } : {}), months = monthsOfRange(), c = U.co2(s.total.co2);
    var list = P().filter(function (p) { return !pf || p.ProjectKey === pf; });
    var allYrs = Core.summarize(S.boot.agg, P(), set, pf ? { project: pf } : {}), ys = Object.keys(allYrs.byYear).map(Number).sort();
    var chart = S.gran === 'month'
      ? Charts.bars({ labels: months.map(function (x) { return U.MSHORT[x.m - 1]; }), stacked: true, unit: 'kgCO₂e', label: 'kgCO₂e รายเดือน', series: list.filter(function (p) { return s.byProject[p.ProjectKey].co2 > 0; }).map(function (p) { return { name: p.Label, color: p.Color, values: months.map(function (x) { var b = s.byMonth[x.y + '-' + x.m]; return b && b.byProject[p.ProjectKey] ? b.byProject[p.ProjectKey].co2 : 0; }) }; }) })
      : Charts.bars({ labels: ys.map(function (y) { return String(U.be(y)); }), stacked: true, unit: 'kgCO₂e', label: 'kgCO₂e รายปี', series: list.filter(function (p) { return allYrs.byProject[p.ProjectKey].co2 > 0; }).map(function (p) { return { name: p.Label, color: p.Color, values: ys.map(function (y) { var b = allYrs.byYear[y].byProject[p.ProjectKey]; return b ? b.co2 : 0; }) }; }) });
    var rows = list.map(function (p) { var t = s.byProject[p.ProjectKey]; return '<tr><td>' + esc(p.Emoji + ' ' + p.Label) + '</td><td class="r num">' + auto(t.q) + ' ' + esc(unitOf(p)) + '</td><td class="r num">' + nf(t.n) + '</td><td class="r num">' + auto(t.co2) + '</td><td class="r num">' + (s.total.co2 > 0 ? nf(t.co2 / s.total.co2 * 100, 1) + '%' : '-') + '</td><td class="r num">' + nf(t.trees, 2) + '</td><td class="r num">' + nf(t.baht + t.saved) + '</td></tr>'; }).join('');
    var tr = s.total, per = (S.gran === 'month' ? repRows(s, months) : ys.map(function (y) { return { label: 'พ.ศ. ' + U.be(y), t: allYrs.byYear[y].total }; }));
    var prow = per.map(function (r) { return '<tr><td>' + r.label + '</td><td class="r num">' + auto(r.t.co2) + '</td><td class="r num">' + nf(r.t.sheets) + '</td><td class="r num">' + nf(r.t.liters) + '</td><td class="r num">' + nf(r.t.kg) + '</td><td class="r num">' + nf(r.t.baht + r.t.saved) + '</td></tr>'; }).join('');
    var factors = [['กระดาษ A4', set.PaperCo2PerSheetKg, 'kgCO₂e/แผ่น'], ['น้ำมันใช้แล้ว → SAF (ทอดไม่ทิ้ง)', set.FtfCo2PerLiterKg, 'kgCO₂e/ลิตร'], ['น้ำมันทอดจากครัว → SAF', set.KitchenCo2PerLiterKg, 'kgCO₂e/ลิตร'], ['ตลับหมึกรีไซเคิล', set.CartridgeCo2PerKg, 'kgCO₂e/กก.'], ['ปฏิทิน/กระดาษรีไซเคิล', set.CalendarCo2PerKg, 'kgCO₂e/กก.'], ['เศษอาหาร (EM)', set.EmCo2PerKgFood, 'kgCO₂e/กก.'], ['ใบไม้ (ปุ๋ยหมัก)', set.CompostCo2PerKg, 'kgCO₂e/กก.'], ['ต้นไม้ 1 ต้นดูดซับ', set.Co2AbsorbedPerTreeKgYear, 'kgCO₂/ปี']];
    return '<section class="page-head"><div class="container"><span class="eyebrow" style="color:#6ee7b7">รายงาน</span><h1>สรุปผลด้านสิ่งแวดล้อมและก๊าซเรือนกระจก</h1><p>' + esc(set.HospitalName) + ' · ' + periodLabel() + '</p></div></section>' +
      '<div class="container pull"><div class="card"><div class="toolbar">' + periodBar() + '<select class="input" id="rp" style="width:auto" aria-label="โครงการ"><option value="">ทุกโครงการ</option>' + P().map(function (p) { return '<option value="' + p.ProjectKey + '"' + (pf === p.ProjectKey ? ' selected' : '') + '>' + esc(p.Label) + '</option>'; }).join('') + '</select><select class="input" id="rg" style="width:auto" aria-label="รูปแบบ"><option value="month"' + (S.gran === 'month' ? ' selected' : '') + '>รายเดือน</option><option value="year"' + (S.gran === 'year' ? ' selected' : '') + '>รายปี</option></select><span class="grow"></span><button class="btn sm" id="rcsv">⬇️ ดาวน์โหลด CSV</button><button class="btn sm" id="rprint">🖨️ พิมพ์/PDF</button></div></div>' +
      '<div class="grid g4" style="margin-top:1.1rem">' + kpi('🌍', '#10b981', 'ก๊าซเรือนกระจกที่ลดได้', '<span data-to="' + c.v + '" data-d="2">0</span>', c.u) + kpi('🌳', '#65a30d', 'เทียบเท่าต้นไม้ (ต้น/ปี)', '<span data-to="' + (tr.co2 / (set.Co2AbsorbedPerTreeKgYear || 20)) + '">0</span>', 'ต้น') + kpi('♻️', '#0d9488', 'ขยะ/วัสดุที่จัดการ', '<span data-to="' + tr.kg + '">0</span>', 'กก.') + kpi('💰', '#0891b2', 'มูลค่าที่เกิดขึ้น/ประหยัดได้', '<span data-to="' + (tr.baht + tr.saved) + '">0</span>', 'บาท') + '</div>' +
      '<div class="card" style="margin-top:1.1rem"><h3>' + (S.gran === 'month' ? 'รายเดือน' : 'รายปี') + ' — ก๊าซเรือนกระจกที่ลดได้ (kgCO₂e)</h3>' + chart + '</div>' +
      reportGoals(list, s, months) + '<div class="card" style="margin-top:1.1rem"><h3>สรุปรายโครงการ</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>โครงการ</th><th class="r">ปริมาณ</th><th class="r">จำนวนรายการ</th><th class="r">kgCO₂e</th><th class="r">สัดส่วน</th><th class="r">ต้นไม้เทียบเท่า</th><th class="r">มูลค่า (บาท)</th></tr></thead><tbody>' + rows + '</tbody><tfoot><tr><td>รวม</td><td></td><td class="r num">' + nf(tr.n) + '</td><td class="r num">' + auto(tr.co2) + '</td><td class="r">100%</td><td class="r num">' + nf(tr.trees, 2) + '</td><td class="r num">' + nf(tr.baht + tr.saved) + '</td></tr></tfoot></table></div></div>' +
      '<div class="card" style="margin-top:1.1rem"><h3>' + (S.gran === 'month' ? 'ตารางรายเดือน' : 'ตารางรายปี') + '</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + (S.gran === 'month' ? 'เดือน' : 'ปี') + '</th><th class="r">kgCO₂e</th><th class="r">กระดาษ (แผ่น)</th><th class="r">น้ำมัน (ลิตร)</th><th class="r">ขยะ/วัสดุ (กก.)</th><th class="r">มูลค่า (บาท)</th></tr></thead><tbody>' + prow + '</tbody></table></div></div>' +
      '<div class="card method" style="margin-top:1.1rem"><h3>ที่มาและข้อจำกัดของตัวเลข</h3><p class="small muted">ตัวเลขทั้งหมดคำนวณจากรายการที่ผู้ดูแลระบบอนุมัติแล้ว × ค่าแปลงที่ตั้งไว้ด้านล่าง (ผู้ดูแลระบบปรับได้) ค่าตั้งต้นยกมาจากระบบเดิมของหน่วยงาน ควรตรวจสอบกับแหล่งอ้างอิง เช่น องค์การบริหารจัดการก๊าซเรือนกระจก (อบก./TGO) ก่อนนำไปรายงานภายนอก ค่า EM/ปุ๋ยหมักยังเป็น 0 จึงแสดงเป็นปริมาณขยะที่จัดการ ไม่รวมในก๊าซที่ลดได้</p><div class="tbl-wrap"><table class="tbl"><thead><tr><th>รายการ</th><th class="r">ค่า</th><th>หน่วย</th></tr></thead><tbody>' + factors.map(function (f) { return '<tr><td>' + f[0] + '</td><td class="r num">' + auto(f[1]) + '</td><td>' + f[2] + '</td></tr>'; }).join('') + '</tbody></table></div><h3 style="margin-top:1.2rem">สูตรรายโครงการ</h3><ul class="small muted">' + P().map(function (p) { return '<li><b>' + esc(p.Label) + ':</b> ' + esc(formula(p)) + '</li>'; }).join('') + '</ul></div></div>';
  }
  function bindReport() {
    $('#rp').onchange = function (e) { S.repProject = e.target.value; route(); }; $('#rg').onchange = function (e) { S.gran = e.target.value; route(); };
    $('#rprint').onclick = function () { w.print(); };
    $('#rcsv').onclick = function () {
      var pf = S.repProject, s = sum(pf ? { project: pf } : {}), months = monthsOfRange(), rows = [['ช่วงเวลา', 'โครงการ', 'ปริมาณ', 'หน่วย', 'kgCO2e', 'ต้นไม้เทียบเท่า', 'มูลค่า (บาท)', 'จำนวนรายการ']];
      months.forEach(function (x) { var b = s.byMonth[x.y + '-' + x.m]; if (!b) return; P().forEach(function (p) { var t = b.byProject[p.ProjectKey]; if (t && (!pf || pf === p.ProjectKey)) rows.push([x.y + '-' + (x.m < 10 ? '0' : '') + x.m, p.Label, +t.q.toFixed(3), unitOf(p), +t.co2.toFixed(3), +t.trees.toFixed(3), +(t.baht + t.saved).toFixed(2), t.n]); }); });
      U.csv('รายงานสิ่งแวดล้อม_' + S.period.type + '_' + U.be(S.period.year) + '.csv', rows);
    };
  }

  /* ------------------------------- โครงการหลัก ------------------------------- */
  function viewInitiatives() {
    var all = S.boot.initiatives.filter(function (i) { return !Number(i.IsArchived) || S.iniFilter === 'archived'; });
    var list = all.filter(function (i) { return S.iniFilter === 'all' || S.iniFilter === 'archived' ? true : i.Status === S.iniFilter; });
    var counts = {}; S.boot.initiatives.forEach(function (i) { var k = Number(i.IsArchived) ? 'archived' : i.Status; counts[k] = (counts[k] || 0) + 1; });
    var avg = list.length ? list.reduce(function (a, i) { return a + Number(i.Progress || 0); }, 0) / list.length : 0;
    var chips = [['all', 'ทั้งหมด'], ['ongoing', 'กำลังดำเนินการ'], ['delayed', 'ล่าช้า'], ['done', 'เสร็จสมบูรณ์'], ['planned', 'วางแผน'], ['archived', 'เก็บถาวร']].map(function (c) { return '<button class="btn sm ' + (S.iniFilter === c[0] ? 'primary' : '') + '" data-if="' + c[0] + '">' + c[1] + (c[0] !== 'all' && counts[c[0]] ? ' (' + counts[c[0]] + ')' : '') + '</button>'; }).join('');
    var cards = list.map(function (i) {
      var st = ST[i.Status] || ST.planned, last = i.Logs && i.Logs[0];
      return '<div class="card ini st-' + i.Status + ' tilt reveal"><div class="meta"><span class="chip ' + st[1] + '">' + st[0] + '</span>' + (i.Category ? '<span class="chip">' + esc(i.Category) + '</span>' : '') + '</div><h3>' + esc(i.Name) + '</h3><div class="small muted">' + esc(i.Department || '') + '</div><div><div class="row" style="display:flex;justify-content:space-between" ><span class="small muted">ความคืบหน้า</span><b>' + nf(i.Progress) + '%</b></div><div class="bar"><i style="width:' + Number(i.Progress || 0) + '%"></i></div></div>' + (last ? '<p class="small" style="margin:0"><span class="muted">' + U.dateTH(last.LogDate) + ':</span> ' + esc(String(last.StatusText).slice(0, 140)) + (String(last.StatusText).length > 140 ? '…' : '') + '</p>' : '') + '<div class="toolbar"><button class="btn sm" data-ini="' + esc(i.InitiativeID) + '">รายละเอียด</button>' + (i.LinkedKey && proj(i.LinkedKey) ? '<a class="btn sm" href="#/project/' + i.LinkedKey + '">ดูผลโครงการ →</a>' : '') + '</div></div>';
    }).join('') || '<p class="muted">ไม่มีรายการ</p>';
    return '<section class="page-head"><div class="container"><span class="eyebrow" style="color:#6ee7b7">ติดตามโครงการ</span><h1>ความคืบหน้าโครงการหลักด้านสิ่งแวดล้อม</h1><p>โครงการพลังงาน น้ำ ขยะ และทรัพยากร ที่งานสิ่งแวดล้อมติดตามอย่างต่อเนื่อง</p></div></section><div class="container pull"><div class="card"><div class="toolbar">' + chips + '<span class="grow"></span><span class="small muted">ความคืบหน้าเฉลี่ย ' + nf(avg) + '%</span></div></div><div class="grid g-auto" style="margin-top:1.1rem;grid-template-columns:repeat(auto-fill,minmax(320px,1fr))">' + cards + '</div></div>';
  }
  function iniModal(id) {
    var i = S.boot.initiatives.filter(function (x) { return x.InitiativeID === id; })[0]; if (!i) return; var st = ST[i.Status] || ST.planned;
    U.modal('<div class="modal-h"><div><span class="chip ' + st[1] + '">' + st[0] + '</span><h3 style="margin-top:.4rem">' + esc(i.Name) + '</h3></div><button class="icon-btn" onclick="U.closeModal()" aria-label="ปิด">✕</button></div>' +
      '<dl class="kv"><dt>หน่วยงาน</dt><dd>' + esc(i.Department || '-') + '</dd><dt>ช่วงเวลา</dt><dd>' + U.dateTH(i.StartDate) + ' – ' + U.dateTH(i.TargetDate) + '</dd><dt>ความคืบหน้า</dt><dd>' + nf(i.Progress) + '%</dd>' + (i.Stage ? '<dt>ขั้นตอน</dt><dd>' + esc(i.Stage) + '</dd>' : '') + '</dl>' + (i.Description ? '<p style="margin-top:1rem">' + esc(i.Description) + '</p>' : '') +
      '<h4 style="margin-top:1rem">ประวัติความคืบหน้า</h4><div class="tl st-' + i.Status + '">' + ((i.Logs || []).map(function (l) { return '<div class="st-' + l.Status + '"><div class="small muted">' + U.dateTH(l.LogDate) + ' · ' + nf(l.Progress) + '%</div>' + esc(l.StatusText) + '</div>'; }).join('') || '<span class="muted">ยังไม่มีประวัติ</span>') + '</div>', { wide: true });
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
      return '<div class="kpi reveal tilt t-card t-' + c[0] + '"><div class="ico">' + TIER_ICON[c[0]] + '</div><div class="v">' + c[1] + '<span class="u">คน</span></div><div class="l"><b>' + esc(Core.TIER_LABEL[c[0]]) + '</b><br>ตั้งแต่ ' + nf(min) + ' แต้ม (' + nf(min / ppg, 1) + ' แกลลอน / ' + nf(min / ppg * (set.FtfLitersPerGallon || 4)) + ' ลิตร)</div></div>';
    }).join('');
    var ladder = b.tiers.slice().sort(function (x, y) { return x.min - y.min; });
    var rows = b.people.map(function (e, i) {
      var next = ladder.filter(function (t) { return t.min > e.points; })[0], nextTxt = next ? 'อีก ' + nf((next.min - e.points) / ppg, 1) + ' แกลลอน → ' + Core.TIER_LABEL[next.key].replace('สมาชิก ', '') : (e.tier === 'gold' ? '🏆 สูงสุดแล้ว' : '');
      return '<tr data-ret="' + (e.returned > 0 ? 1 : 0) + '" data-out="' + (e.outstanding > 0 ? 1 : 0) + '"><td class="num">' + (i + 1) + '</td><td><b>' + esc(e.name) + '</b>' + (TYPE_TH[e.type] ? ' <span class="chip">' + TYPE_TH[e.type] + '</span>' : '') + '</td><td>' + (e.tier === 'none' ? '<span class="muted small">รอส่งแกลลอน</span>' : tierChip(e.tier)) + '</td><td class="r num"><b>' + nf(e.points) + '</b></td><td class="r num">' + nf(e.taken) + '</td><td class="r num">' + nf(e.returned) + '</td><td class="r num">' + (e.outstanding ? '<span class="chip warn">' + nf(e.outstanding) + '</span>' : '-') + '</td><td class="small muted">' + nextTxt + '</td></tr>';
    }).join('');
    return '<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><span class="eyebrow">ระดับสมาชิก</span><h2>ผู้ร่วมโครงการและระดับของแต่ละคน</h2><p>บริจาค 1 แกลลอน (' + (set.FtfLitersPerGallon || 4) + ' ลิตร) = <b>' + ppg + ' แต้ม</b> · เรียงจากแต้มมากไปน้อย · แสดงชื่อเพียงบางส่วนเพื่อความเป็นส่วนตัว</p></div></div>' +
      '<div class="grid g4">' + cards + '</div>' +
      '<div class="card reveal" style="margin-top:1.1rem"><div class="toolbar" style="margin-bottom:.8rem"><button class="btn sm primary" data-ftf="all">ทั้งหมด (' + b.totals.participants + ')</button><button class="btn sm" data-ftf="ret">ส่งแกลลอนแล้ว</button><button class="btn sm" data-ftf="out">รับแกลลอนเปล่าไปแล้ว ยังไม่ส่ง</button><span class="grow"></span><span class="small muted">รับแกลลอนเปล่า ' + nf(b.totals.taken) + ' ใบ · ส่งแล้ว ' + nf(b.totals.returned) + ' ใบ (' + nf(b.totals.returned * (set.FtfLitersPerGallon || 4)) + ' ลิตร)</span></div>' +
      '<div class="tbl-wrap"><table class="tbl" id="ftf-tbl"><thead><tr><th>#</th><th>ชื่อ</th><th>ระดับ</th><th class="r">แต้ม</th><th class="r">รับแกลลอนเปล่า</th><th class="r">ส่งแล้ว</th><th class="r">ค้างส่ง</th><th>เป้าหมายถัดไป</th></tr></thead><tbody>' + (rows || '<tr><td colspan="8" class="center muted" style="padding:2rem">ยังไม่มีผู้ร่วมโครงการ</td></tr>') + '</tbody></table></div></div></div></section>';
  }

  function salesSection(p) {
    var key = p.ProjectKey, list = (S.boot.sales || []).filter(function (s) { return s.ProjectKey === key; });
    var coll = Core.summarize(S.boot.agg, P(), sett(), { project: key }).byProject[key], isCart = p.Metric === 'cartridge', u = list[0] ? list[0].Unit : (isCart ? 'ตลับ' : 'ลิตร');
    var sold = list.reduce(function (a, s) { return a + Number(s.Qty); }, 0), bad = list.reduce(function (a, s) { return a + Number(s.QtyUnsellable); }, 0), amt = list.reduce(function (a, s) { return a + Number(s.Amount); }, 0);
    var rounds = list.filter(function (s) { return Number(s.Qty) > 0; }), avg = sold > 0 ? amt / sold : 0, pending = isCart ? Math.max(0, coll.q - sold - bad) : 0;
    var tiles = isCart ? [['📥', '#7c3aed', 'รับมาจากหน่วยงานทั้งหมด', coll.q, 'ตลับ'], ['✅', '#059669', 'จำหน่ายได้', sold, 'ตลับ'], ['⚠️', '#dc2626', 'จำหน่ายไม่ได้', bad, 'ตลับ'], ['⏳', '#d97706', 'คงค้างรอจำหน่าย', pending, 'ตลับ'], ['💰', '#0891b2', 'รายได้สะสม', amt, 'บาท'], ['🏷️', '#2563eb', 'ราคาเฉลี่ย', avg, 'บาท/ตลับ']]
      : [['🛢️', p.Color, p.Metric === 'kitchen' ? 'เก็บสะสมในครัวทั้งหมด' : 'รับบริจาคทั้งหมด', coll.liters, 'ลิตร'], ['🚚', '#d97706', 'ส่งแล้ว', sold, u], ['⏳', '#7c3aed', 'คงค้างรอส่ง', Math.max(0, coll.liters - sold), 'ลิตร'], ['🔁', '#2563eb', 'จำนวนรอบส่ง', rounds.length, 'รอบ'], ['💰', '#0891b2', 'รายได้สะสม', amt, 'บาท'], ['🏷️', '#059669', 'ราคาเฉลี่ย', avg, 'บาท/' + u]];
    var asc = rounds.slice().reverse().slice(-24);
    var chart = asc.length > 1 ? Charts.bars({ labels: asc.map(function (s) { return U.ym(Number(s.SaleDate.slice(0, 4)), Number(s.SaleDate.slice(5, 7))); }), series: [{ name: 'ราคา/' + u, color: p.Color, values: asc.map(function (s) { return Number(s.UnitPrice); }) }], unit: 'บาท/' + u, height: 220, label: 'ราคาต่อหน่วยแต่ละรอบ' }) : '';
    var trs = list.map(function (s) {
      return '<tr><td>' + U.dateTH(s.SaleDate) + '</td><td>' + (Number(s.Qty) > 0 ? (s.BuyerType === 'shop' ? '🏪 ' : '👤 ') + esc(s.Buyer) : '<span class="muted">—</span>') + '</td><td class="r num">' + (Number(s.Qty) ? nf(s.Qty) + ' ' + esc(s.Unit) : '-') + '</td>' + (isCart ? '<td class="r num">' + (Number(s.QtyUnsellable) ? '<span class="chip bad">' + nf(s.QtyUnsellable) + '</span>' : '-') + '</td>' : '') + '<td class="r num">' + (Number(s.UnitPrice) ? nf(s.UnitPrice, 2) : '-') + '</td><td class="r num">' + (Number(s.Amount) ? nf(s.Amount) : '-') + '</td></tr>';
    }).join('');
    return '<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><span class="eyebrow">การจำหน่าย</span><h2>' + (isCart ? 'ตลับหมึก: รับมา จำหน่าย และราคาแต่ละรอบ' : 'รอบที่ส่ง การจำหน่าย และราคาแต่ละรอบ') + '</h2><p>ชื่อบุคคลธรรมดาไม่แสดงต่อสาธารณะ แสดงเฉพาะร้านค้า/บริษัท</p></div></div><div class="grid g-auto" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr))">' +
      tiles.map(function (t) { return kpi(t[0], t[1], t[2], '<span data-to="' + t[3] + '" data-d="' + (t[4].indexOf('บาท/') === 0 ? 2 : 0) + '">0</span>', t[4]); }).join('') + '</div>' +
      '<div class="grid g-split" style="margin-top:1.1rem"><div class="card reveal"><h3>รายการแต่ละรอบ (' + list.length + ')</h3><div class="tbl-wrap" style="max-height:440px"><table class="tbl"><thead><tr><th>วันที่</th><th>ผู้ซื้อ</th><th class="r">จำหน่ายได้</th>' + (isCart ? '<th class="r">จำหน่ายไม่ได้</th>' : '') + '<th class="r">ราคา/หน่วย</th><th class="r">ยอดเงิน (บาท)</th></tr></thead><tbody>' + (trs || '<tr><td colspan="6" class="center muted" style="padding:1.5rem">ยังไม่มีรอบจำหน่าย</td></tr>') + '</tbody></table></div></div><div class="card reveal"><h3>ราคาต่อหน่วยตามรอบ</h3>' + (chart || '<p class="muted">ต้องมีอย่างน้อย 2 รอบจึงแสดงกราฟ</p>') + '</div></div></div></section>';
  }

  function shareSection(p) {
    var sh = S.boot.share || { items: [], out: [], totals: {} }, t = sh.totals, byDept = {};
    sh.out.forEach(function (o) { byDept[o.Dept] = (byDept[o.Dept] || 0) + o.Value; });
    var top = Object.keys(byDept).map(function (k) { return { label: k, value: byDept[k] }; }).sort(function (a, b) { return b.value - a.value; }).slice(0, 8);
    var stock = sh.items.map(function (i) { return '<tr data-q="' + esc((i.Name + ' ' + i.Category).toLowerCase()) + '"><td><b>' + esc(i.Name) + '</b><div class="small muted">' + esc(i.Category) + '</div></td><td class="r num"><b>' + nf(i.Qty, i.Qty % 1 ? 1 : 0) + '</b> ' + esc(i.Unit) + '</td><td class="r num">' + (i.UnitValue ? nf(i.UnitValue, 2) : '-') + '</td><td class="r num">' + (i.UnitValue ? nf(i.Qty * i.UnitValue) : '-') + '</td></tr>'; }).join('');
    var outs = sh.out.map(function (o) { return '<tr><td class="small">' + U.dateTH(o.Date) + '</td><td>' + esc(o.Dept || '-') + '</td><td>' + esc(o.Item) + '</td><td class="r num">' + nf(o.Qty, o.Qty % 1 ? 1 : 0) + ' ' + esc(o.Unit) + '</td><td class="r num">' + (o.Value ? nf(o.Value) : '-') + '</td></tr>'; }).join('');
    return '<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><span class="eyebrow">คลังแบ่งปัน</span><h2>ของที่คงเหลือและหน่วยงานที่นำไปใช้</h2><p>หน่วยงานเลือกเบิกของที่ต้องการได้ แทนการซื้อใหม่</p></div><div class="toolbar"><a class="btn primary" href="#/request?p=' + p.ProjectKey + '">📦 ขอเบิกของ</a><a class="btn" href="#/submit?p=' + p.ProjectKey + '">♻️ แจ้งของที่จะแบ่งปัน</a></div></div>' +
      '<div class="grid g4">' + kpi('📦', '#059669', 'รายการคงเหลือในคลัง', '<span data-to="' + (t.itemsInStock || 0) + '">0</span>', 'รายการ') + kpi('💎', '#0891b2', 'มูลค่าของคงเหลือ', '<span data-to="' + (t.stockValue || 0) + '">0</span>', 'บาท') + kpi('🤝', '#7c3aed', 'แบ่งปันแล้ว', '<span data-to="' + (t.outCount || 0) + '">0</span>', 'ครั้ง') + kpi('💰', '#d97706', 'มูลค่าที่แบ่งปันแล้ว', '<span data-to="' + (t.outValue || 0) + '">0</span>', 'บาท') + '</div>' +
      '<div class="grid g2" style="margin-top:1.1rem;align-items:start"><div class="card reveal"><div class="toolbar"><h3 style="margin:0">ของคงเหลือในคลัง</h3><span class="grow"></span><input class="input" id="sh-q" placeholder="ค้นหารายการ" style="width:180px"></div><div class="tbl-wrap" style="margin-top:.8rem;max-height:460px"><table class="tbl" id="sh-tbl"><thead><tr><th>รายการ</th><th class="r">คงเหลือ</th><th class="r">มูลค่า/หน่วย</th><th class="r">มูลค่ารวม</th></tr></thead><tbody>' + (stock || '<tr><td colspan="4" class="center muted" style="padding:1.5rem">ยังไม่มีของในคลัง</td></tr>') + '</tbody></table></div></div>' +
      '<div class="card reveal"><h3>หน่วยงานที่นำไปใช้ (มูลค่า)</h3>' + (top.length ? Charts.hbars(top, p.Color, 'บาท') : '<p class="muted">ยังไม่มีข้อมูล</p>') + '<h3 style="margin-top:1.2rem">ประวัติการเบิกล่าสุด</h3><div class="tbl-wrap" style="max-height:300px"><table class="tbl"><thead><tr><th>วันที่</th><th>หน่วยงาน</th><th>รายการ</th><th class="r">จำนวน</th><th class="r">มูลค่า</th></tr></thead><tbody>' + (outs || '<tr><td colspan="5" class="center muted" style="padding:1rem">ยังไม่มีรายการ</td></tr>') + '</tbody></table></div></div></div></div></section>';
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
    h = '<div class="bt-bar"><i style="width:' + pct + '%"></i>' + marks + '</div>';
    var line = '<dl class="kv small"><dt>เริ่มหมัก</dt><dd>' + U.dateTH(b.StartDate) + (info.day != null ? ' (วันที่ ' + info.day + ')' : '') + '</dd><dt>พร้อมเก็บ</dt><dd>' + U.dateTH(info.readyDate) + (b.Status === 'fermenting' && !info.overdue && info.daysLeft > 0 ? ' · อีก <b>' + info.daysLeft + '</b> วัน' : '') + '</dd><dt>วัตถุดิบ</dt><dd>' + nf(b.InputKg) + ' กก.' + (Number(b.Containers) ? ' · ' + nf(b.Containers) + (b.YieldUnit === 'ลิตร' ? ' ถัง' : ' กอง') : '') + '</dd>' +
      '<dt>ผลผลิตคาดการณ์</dt><dd>' + nf(b.ExpectedYield, 1) + ' ' + unit + '</dd>' + (b.Status === 'harvested' ? '<dt>ผลผลิตจริง</dt><dd><b>' + nf(b.ActualYield, 1) + ' ' + unit + '</b>' + (Number(b.ExpectedYield) ? ' (' + nf(b.ActualYield / b.ExpectedYield * 100) + '% ของที่คาด)' : '') + '</dd><dt>เก็บเมื่อ</dt><dd>' + U.dateTH(b.HarvestDate) + '</dd>' : (info.nextCheck ? '<dt>ตรวจครั้งถัดไป</dt><dd>' + U.dateTH(info.nextCheck) + (info.checkDue ? ' <span class="chip warn">ถึงกำหนด</span>' : '') + '</dd>' : '')) + '</dl>';
    var stock = b.Status === 'harvested' ? '<div class="alert ' + (st.remaining > 0 ? 'ok' : 'info') + ' small" style="margin-top:.6rem">คงเหลือพร้อมให้ขอรับ <b>' + nf(st.remaining, 1) + ' ' + unit + '</b> · ส่งมอบแล้ว ' + nf(st.delivered, 1) + ' · นำไปใช้เอง ' + nf(st.used, 1) + '</div>' : '';
    return '<div class="card reveal bt" style="--c:' + p.Color + '">' + head + h + line + stock + '</div>';
  }
  function batchSection(p) {
    var key = p.ProjectKey, list = (S.boot.batches || []).filter(function (b) { return b.ProjectKey === key; }), today = nowBkk().iso, unit = p.Metric === 'food' ? 'ลิตร' : 'กก.';
    var ord = { fermenting: 0, planned: 1, harvested: 2 };
    list.sort(function (a, b) { return ord[a.Status] - ord[b.Status] || (a.Status === 'harvested' ? String(b.StartDate).localeCompare(String(a.StartDate)) : String(a.StartDate).localeCompare(String(b.StartDate))); });
    var rem = list.reduce(function (a, b) { return a + b.Stock.remaining; }, 0), yld = list.reduce(function (a, b) { return a + (b.Status === 'harvested' ? Number(b.ActualYield) : 0); }, 0), del = list.reduce(function (a, b) { return a + b.Stock.delivered + b.Stock.used; }, 0);
    var run = list.filter(function (b) { return b.Status === 'fermenting'; }).length, kg = list.reduce(function (a, b) { return a + (b.Status === 'planned' ? 0 : Number(b.InputKg)); }, 0);
    return '<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><span class="eyebrow">รอบการหมัก</span><h2>ไทม์ไลน์รอบหมัก</h2><p>ขั้นที่ 1 → ขั้นที่ 2 → บ่ม → พร้อมเก็บ · ติดตามวันที่คาดว่าจะพร้อมและปริมาณคงเหลือ</p></div><a class="btn primary" href="#/request?p=' + key + '">🧴 ขอรับ' + esc(p.Label) + '</a></div>' +
      '<div class="grid g4">' + kpi('🔄', p.Color, 'รอบที่กำลังหมัก', '<span data-to="' + run + '">0</span>', 'รอบ') + kpi('📦', '#059669', 'คงเหลือพร้อมให้ขอรับ', '<span data-to="' + rem + '" data-d="1">0</span>', unit) + kpi('🏭', '#2563eb', 'ผลผลิตสะสม', '<span data-to="' + yld + '" data-d="1">0</span>', unit) + kpi('♻️', '#0d9488', 'วัตถุดิบที่จัดการ', '<span data-to="' + kg + '">0</span>', 'กก.') + '</div>' +
      '<div class="grid g-auto" style="margin-top:1.1rem;grid-template-columns:repeat(auto-fill,minmax(340px,1fr))">' + (list.map(function (b) { return batchCard(b, p, today); }).join('') || '<div class="card center muted">ยังไม่มีรอบหมัก</div>') + '</div></div></section>';
  }

  /* ------------------------- เป้าหมาย: สะสม / คาดการณ์ / สถานะ ------------------------- */
  var GOAL_ST = { achieved: ['ถึงเป้าหมายแล้ว 🎉', 'ok'], ontrack: ['เป็นไปตามแผน', 'ok'], near: ['ใกล้เคียงแผน', 'info'], behind: ['ล่าช้ากว่าแผน', 'bad'], notstarted: ['ยังไม่เริ่มช่วงนี้', ''] };
  /** สถิติเทียบเป้าหมายของ 1 โครงการ ในช่วง months (12 เดือน) — s = ผล summarize ที่มี byMonth */
  function goalStats(p, months, s) {
    var key = p.ProjectKey, tgt = Core.targetSum(S.boot.targets, key, months); if (!(tgt > 0)) return null;
    var now = nowBkk(), cur = now.y * 100 + now.m, n = months.length;
    var act = months.map(function (x) { var b = s.byMonth[x.y + '-' + x.m]; return b && b.byProject[key] ? b.byProject[key].q : 0; });
    var tm = months.map(function (x) { return Core.targetSum(S.boot.targets, key, [x]); });
    var idx = months.filter(function (x) { return x.y * 100 + x.m <= cur; }).length;           // จำนวนเดือนที่ถึงแล้ว (รวมเดือนปัจจุบัน)
    var sum_ = function (a, k) { return a.slice(0, k).reduce(function (q, v) { return q + v; }, 0); };
    var actual = sum_(act, n), actToDate = sum_(act, idx), tgtToDate = sum_(tm, idx);
    var inMonth = idx > 0 && idx < n && months[idx - 1].y * 100 + months[idx - 1].m === cur, complete = inMonth ? idx - 1 : idx;
    var avg = complete > 0 ? sum_(act, complete) / complete : (idx > 0 ? actToDate / idx : 0);
    var remain = n - idx, forecast = idx >= n ? actual : actual + avg * remain;
    var ratio = tgtToDate > 0 ? actToDate / tgtToDate : (actual > 0 ? 1 : 0);
    var status = idx <= 0 ? 'notstarted' : actual >= tgt ? 'achieved' : ratio >= 1 ? 'ontrack' : ratio >= .85 ? 'near' : 'behind';
    var cumA = [], cumT = [], cumF = [], a = 0, tt = 0, f = null;
    for (var i = 0; i < n; i++) {
      tt += tm[i]; cumT.push(tt);
      if (i < idx) { a += act[i]; cumA.push(a); cumF.push(i === idx - 1 && idx < n ? a : null); f = a; } else { cumA.push(null); f = f == null ? 0 : f + avg; cumF.push(idx > 0 && idx < n ? f : null); }
    }
    return { target: tgt, actual: actual, pct: actual / tgt, forecast: forecast, forecastPct: forecast / tgt, status: status, remain: remain, needPerMonth: remain > 0 ? Math.max(0, tgt - actual) / remain : 0, avg: avg, cumA: cumA, cumT: cumT, cumF: cumF };
  }
  function goalSection(p) {
    var months = monthsOfRange(), s = sum({ project: p.ProjectKey }), g = goalStats(p, months, s); if (!g) return '';
    var u = unitOf(p), st = GOAL_ST[g.status];
    var chart = Charts.lines({ labels: months.map(function (x) { return U.MSHORT[x.m - 1]; }), unit: u, label: 'ผลสะสมเทียบเป้าสะสม', height: 250,
      series: [{ name: 'เป้าสะสม', color: '#f59e0b', values: g.cumT, dashed: true, width: 2.5 }, { name: 'ผลจริงสะสม', color: p.Color, values: g.cumA, area: true }, { name: 'คาดการณ์ (ตามอัตราเดิม)', color: p.Color, values: g.cumF, dotted: true, width: 3 }] });
    var note = g.status === 'achieved' ? 'ผลสะสมถึงเป้าหมายของ' + (S.period.type === 'fiscal' ? 'ปีงบประมาณ' : 'ปี') + 'นี้แล้ว' : g.remain > 0 ? 'เหลืออีก ' + g.remain + ' เดือน ต้องทำเฉลี่ยเดือนละ <b>' + nf(g.needPerMonth, g.needPerMonth < 100 ? 1 : 0) + ' ' + esc(u) + '</b> จึงจะถึงเป้า (ที่ผ่านมาเฉลี่ย ' + nf(g.avg, g.avg < 100 ? 1 : 0) + '/เดือน)' : 'สิ้นสุดช่วงเวลาแล้ว';
    return '<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><span class="eyebrow">เป้าหมาย</span><h2>ความคืบหน้าสะสมเทียบเป้าหมาย</h2><p>' + periodLabel() + ' · เป้าหมายรวม ' + nf(g.target) + ' ' + esc(u) + '</p></div><span class="chip ' + st[1] + '" style="font-size:.9rem;padding:.35rem .9rem">' + st[0] + '</span></div>' +
      '<div class="grid g-split"><div class="card reveal">' + chart + '<div class="legend" style="margin-top:.4rem"><span><i style="background:#f59e0b"></i>เป้าสะสม</span><span><i style="background:' + p.Color + '"></i>ผลจริงสะสม</span><span><i style="background:' + p.Color + ';opacity:.45"></i>คาดการณ์</span></div></div>' +
      '<div class="card reveal"><div style="display:flex;align-items:center;gap:1rem">' + Charts.ring(Math.min(1, g.pct), p.Color, 84) + '<div><div class="small muted">บรรลุเป้าหมาย</div><div style="font:700 1.6rem Prompt,sans-serif">' + nf(g.pct * 100, 1) + '%</div></div></div><dl class="kv" style="margin-top:1rem"><dt>ผลจริงสะสม</dt><dd><b>' + nf(g.actual, g.actual < 100 ? 1 : 0) + '</b> ' + esc(u) + '</dd><dt>เป้าหมาย</dt><dd>' + nf(g.target) + ' ' + esc(u) + '</dd><dt>คาดการณ์สิ้นช่วง</dt><dd><b>' + nf(g.forecast, g.forecast < 100 ? 1 : 0) + '</b> ' + esc(u) + ' (' + nf(g.forecastPct * 100) + '% ของเป้า)</dd></dl><p class="small muted" style="margin:.8rem 0 0">' + note + '</p></div></div></div></section>';
  }

  /* ------------------------- Paperless: รายหน่วยงาน ------------------------- */
  function deptSection(p) {
    var key = p.ProjectKey, r = range(), months = monthsOfRange(), u = unitOf(p);
    var rows = (S.boot.deptMonthly || []).filter(function (d) { var ym = d.Year * 100 + d.Month; return d.ProjectKey === key && ym >= r.from && ym <= r.to; });
    var by = {}; rows.forEach(function (d) { var e = by[d.Dept] || (by[d.Dept] = { name: d.Dept, qty: 0, qty2: 0, m: {}, months: 0 }); e.qty += d.Qty; e.qty2 += d.Qty2; e.m[d.Year * 100 + d.Month] = d; if (d.Qty > 0) e.months++; });
    var list = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.qty - a.qty || a.name.localeCompare(b.name); });
    var total = list.reduce(function (a, e) { return a + e.qty; }, 0), total2 = list.reduce(function (a, e) { return a + e.qty2; }, 0);
    var now = nowBkk(), cur = now.y * 100 + now.m, ymList = months.map(function (x) { return x.y * 100 + x.m; });
    var refYm = ymList.indexOf(cur) >= 0 ? cur : ymList.filter(function (v) { return rows.some(function (d) { return d.Year * 100 + d.Month === v; }); }).pop() || ymList[ymList.length - 1];
    var reported = {}; rows.forEach(function (d) { if (d.Year * 100 + d.Month === refYm && d.Qty > 0) reported[d.Dept] = 1; });
    var allDepts = (S.boot.departments || []).map(function (d) { return d.name; }), missing = allDepts.filter(function (n) { return !reported[n]; }), repN = allDepts.length - missing.length;
    var refLabel = U.MONTHS[refYm % 100 - 1] + ' ' + U.be(Math.floor(refYm / 100));
    var rank = list.slice(0, 15).map(function (e) { return { label: e.name, value: e.qty }; });
    var maxCell = 0; list.forEach(function (e) { Object.keys(e.m).forEach(function (k) { if (e.m[k].Qty > maxCell) maxCell = e.m[k].Qty; }); });
    var colTot = ymList.map(function (ym) { return list.reduce(function (a, e) { return a + (e.m[ym] ? e.m[ym].Qty : 0); }, 0); });
    var cell = function (e, ym) {
      var d = e.m[ym]; if (!d || !(d.Qty > 0)) return '<td class="hm-c hm-0">·</td>';
      var a = .14 + .78 * Math.sqrt(d.Qty / (maxCell || 1));
      return '<td class="hm-c" style="background:color-mix(in srgb,' + p.Color + ' ' + Math.round(a * 100) + '%,transparent);color:' + (a > .55 ? '#fff' : 'inherit') + '" data-tip="' + esc(e.name + '\n' + U.MONTHS[ym % 100 - 1] + ' ' + U.be(Math.floor(ym / 100)) + '\n' + auto(d.Qty) + ' ' + u + (d.Qty2 ? ' · ' + auto(d.Qty2) + ' เรื่อง' : '')) + '">' + nf(d.Qty) + '</td>';
    };
    var trs = list.map(function (e, i) {
      return '<tr><td class="num">' + (i + 1) + '</td><td><b>' + esc(e.name) + '</b></td><td class="r num"><b>' + nf(e.qty) + '</b></td><td class="r num">' + (e.qty2 ? nf(e.qty2) : '-') + '</td><td class="r num">' + (total ? nf(e.qty / total * 100, 1) + '%' : '-') + '</td><td class="r num">' + e.months + '/12</td></tr>';
    }).join('');
    var heat = list.map(function (e) { return '<tr><th class="hm-n" scope="row" title="' + esc(e.name) + '">' + esc(e.name) + '</th>' + ymList.map(function (ym) { return cell(e, ym); }).join('') + '<td class="hm-t num">' + nf(e.qty) + '</td></tr>'; }).join('');
    return '<section class="section" style="padding-top:0"><div class="container"><div class="section-head"><div><span class="eyebrow">รายหน่วยงาน</span><h2>จำนวน' + esc(u) + 'ที่ลดได้ของแต่ละหน่วยงาน</h2><p>' + periodLabel() + ' · ' + list.length + ' หน่วยงานที่รายงาน · รวม ' + nf(total) + ' ' + esc(u) + (total2 ? ' · ' + nf(total2) + ' เรื่อง' : '') + '</p></div><div class="toolbar no-print"><button class="btn sm" data-csv-dept="' + key + '">⬇️ CSV</button><button class="btn sm" onclick="window.print()">🖨️ พิมพ์</button></div></div>' +
      '<div class="grid g-split" style="align-items:start"><div class="card reveal"><h3>อันดับหน่วยงาน (' + esc(u) + ')</h3><div class="tbl-wrap" style="max-height:520px"><table class="tbl"><thead><tr><th>#</th><th>หน่วยงาน</th><th class="r">' + esc(u) + '</th><th class="r">จำนวนเรื่อง</th><th class="r">สัดส่วน</th><th class="r">เดือนที่รายงาน</th></tr></thead><tbody>' + (trs || '<tr><td colspan="6" class="center muted" style="padding:1.5rem">ยังไม่มีข้อมูลรายหน่วยงานในช่วงนี้</td></tr>') + '</tbody></table></div></div>' +
      '<div class="card reveal"><h3>15 อันดับแรก</h3>' + (rank.length ? Charts.hbars(rank, p.Color, u) : '<p class="muted">ยังไม่มีข้อมูล</p>') + '</div></div>' +
      '<div class="card reveal" style="margin-top:1.1rem"><h3>หน่วยงาน × เดือน <span class="small muted" style="font-weight:400">(สีเข้ม = ' + esc(u) + 'มาก)</span></h3><div class="tbl-wrap hm-wrap"><table class="tbl hm"><thead><tr><th>หน่วยงาน</th>' + months.map(function (x) { return '<th class="hm-c">' + U.MSHORT[x.m - 1] + '</th>'; }).join('') + '<th class="hm-t">รวม</th></tr></thead><tbody>' + (heat || '<tr><td colspan="14" class="center muted" style="padding:1.5rem">ยังไม่มีข้อมูล</td></tr>') + '</tbody><tfoot><tr><td>รวมทุกหน่วยงาน</td>' + colTot.map(function (v) { return '<td class="hm-c num">' + (v ? nf(v) : '·') + '</td>'; }).join('') + '<td class="hm-t num">' + nf(total) + '</td></tr></tfoot></table></div></div>' +
      '<div class="card reveal" style="margin-top:1.1rem"><div class="toolbar"><h3 style="margin:0">สถานะการรายงานเดือน' + refLabel + '</h3><span class="grow"></span><span class="chip ' + (repN >= allDepts.length * .8 ? 'ok' : 'warn') + '">รายงานแล้ว ' + repN + ' / ' + allDepts.length + ' หน่วยงาน</span></div><div class="bar" style="--c:' + p.Color + ';margin:.7rem 0"><i style="width:' + (allDepts.length ? repN / allDepts.length * 100 : 0) + '%"></i></div>' +
      '<details><summary class="small" style="cursor:pointer">ดูรายชื่อหน่วยงานที่ยังไม่รายงานเดือนนี้ (' + missing.length + ')</summary><div class="legend" style="margin-top:.6rem;gap:.4rem">' + missing.map(function (n) { return '<span class="chip">' + esc(n) + '</span>'; }).join('') + '</div></details></div></div></section>';
  }
  function deptCsv(key) {
    var p = proj(key), r = range(), months = monthsOfRange(), u = unitOf(p);
    var rows = (S.boot.deptMonthly || []).filter(function (d) { var ym = d.Year * 100 + d.Month; return d.ProjectKey === key && ym >= r.from && ym <= r.to; }), by = {};
    rows.forEach(function (d) { var e = by[d.Dept] || (by[d.Dept] = { m: {}, qty: 0, qty2: 0 }); e.m[d.Year * 100 + d.Month] = d.Qty; e.qty += d.Qty; e.qty2 += d.Qty2; });
    var out = [['หน่วยงาน'].concat(months.map(function (x) { return U.MSHORT[x.m - 1] + ' ' + U.be(x.y); }), ['รวม (' + u + ')', 'จำนวนเรื่อง'])];
    Object.keys(by).sort(function (a, b) { return by[b].qty - by[a].qty; }).forEach(function (n) { out.push([n].concat(months.map(function (x) { return by[n].m[x.y * 100 + x.m] || ''; }), [by[n].qty, by[n].qty2])); });
    U.csv(p.Label + '_รายหน่วยงาน_' + S.period.type + '_' + U.be(S.period.year) + '.csv', out);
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
    var r = parse(), v = $('#view'), first = r.parts[0] || '';
    document.body.classList.toggle('is-admin', first === 'admin');
    $$('#nav a').forEach(function (a) { var h = a.dataset.nav.replace('#/', ''); a.classList.toggle('active', h === first || (h === '' && first === '') || (h === 'projects' && first === 'project')); });
    $('#nav').classList.remove('open');
    if (!S.boot) return;
    if (first === 'admin') { w.Admin.render(v, r.parts.slice(1), r.q, S); return; }
    var html;
    try {
      if (first === '') html = viewHome(); else if (first === 'projects') html = viewProjectsPage(); else if (first === 'project') html = viewProject(r.parts[1]);
      else if (first === 'submit') html = viewSubmit(r.q); else if (first === 'join') html = viewJoin(r.q); else if (first === 'request') html = viewRequest(r.q); else if (first === 'report') html = viewReport();
      else if (first === 'initiatives') html = viewInitiatives(); else if (first === 'contact') html = viewContact(); else if (first === 'privacy') html = viewPrivacy(); else html = notFound();
    } catch (e) { console.error(e); html = '<div class="container section"><div class="alert bad">เกิดข้อผิดพลาดในการแสดงผลหน้านี้: ' + esc(e.message) + '</div></div>'; }
    v.innerHTML = html; v.classList.remove('fade'); w.scrollTo(0, 0);
    if (first === 'submit') bindSubmit(); else if (first === 'join') bindJoin(); else if (first === 'request') bindRequest(); else if (first === 'report') bindReport(); else if (first === 'contact') bindContact();
    U.observe(v);
  }
  function viewProjectsPage() {
    var s = sum(), months = monthsOfRange();
    return '<section class="page-head"><div class="container"><span class="eyebrow" style="color:#6ee7b7">โครงการ</span><h1>โครงการสิ่งแวดล้อมทั้งหมด</h1><p>' + periodLabel() + '</p></div></section><div class="container pull"><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(280px,1fr))">' + P().map(function (p) {
      var t = s.byProject[p.ProjectKey], tgt = targetOf(p.ProjectKey, months), kf = keyFigure(p, t);
      return '<a class="pcard tilt reveal" href="#/project/' + p.ProjectKey + '" style="--c:' + p.Color + '"><span class="glow"></span><div class="row"><div class="em">' + cardIcon(p) + '</div>' + (tgt > 0 ? Charts.ring(Math.min(1, t.q / tgt), p.Color, 56) : '') + '</div><h3>' + esc(p.Label) + '</h3><div class="tag">' + esc(p.Tagline) + '</div><div class="fig">' + kf.main + '</div><div class="small muted">' + (kf.sub || '&nbsp;') + '</div><div>' + audChips(p) + '</div></a>';
    }).join('') + '</div></div>';
  }

  /* delegated events */
  document.addEventListener('change', function (e) {
    if (e.target.id === 'pt') { S.period.type = e.target.value; try { localStorage.setItem('env.ptype', S.period.type); } catch (x) { /* */ } clampYear(); route(); }
    else if (e.target.id === 'py') { S.period.year = Number(e.target.value); route(); }
  });
  function clampYear() { var ys = years(); if (ys.indexOf(S.period.year) < 0) S.period.year = ys[0]; }
  document.addEventListener('input', function (e) {
    if (e.target.id === 'sh-q') { var q = e.target.value.trim().toLowerCase(); $$('#sh-tbl tbody tr').forEach(function (tr) { tr.style.display = !q || (tr.dataset.q || '').indexOf(q) >= 0 ? '' : 'none'; }); }
  });
  document.addEventListener('click', function (e) {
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
    /** ดึงข้อมูลสาธารณะใหม่แบบเงียบ ๆ (ใช้หลังผู้ดูแลแก้ไขข้อมูล) โดยไม่วาดหน้าใหม่ */
    refreshData: function () { return API.call('bootstrap').then(function (b) { S.boot = b; return b; }).catch(function () { /* ไม่เป็นไร */ }); } };

  try { var th = localStorage.getItem('env.theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); document.documentElement.dataset.theme = th; } catch (e) { /* */ }
  if (API.demo) { var bar = $('#demo-bar'); if (bar) bar.hidden = false; }
  load();
})(window);
