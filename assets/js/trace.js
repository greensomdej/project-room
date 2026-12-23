/* โหมดดูที่มาของตัวเลข: สร้างคำอธิบาย "ตัวเลขนี้คิดจากอะไร" ของ KPI / กราฟ แล้วแสดงเมื่อคลิก (เปิด/ปิดได้ที่ปุ่มหัวเว็บ)
   - U.Src  : ตัวสลับโหมด + ทะเบียนคำอธิบาย (สร้างแบบ lazy คำนวณตอนคลิกเท่านั้น)
   - Trace  : ตัวสร้างคำอธิบายจากข้อมูลสรุป (Core.summarize) + ค่าแปลงใน settings */
(function (w) {
  'use strict';
  var U = w.U, esc = U.esc, nf = U.n, auto = U.auto;

  /* ---------------------------- ตัวสลับโหมด + ทะเบียน ---------------------------- */
  var Src = {
    on: (function () { try { return localStorage.getItem('env.src') === '1'; } catch (e) { return false; } })(),
    reg: {}, n: 0,
    add: function (fn) { var id = 's' + (++Src.n); Src.reg[id] = fn; return id; },
    attr: function (fn) { return ' data-src="' + Src.add(fn) + '"'; },
    reset: function () { Src.reg = {}; Src.n = 0; },
    apply: function () {
      document.body.classList.toggle('src-on', Src.on);
      var b = U.$('#srcmode'); if (b) { b.setAttribute('aria-pressed', Src.on ? 'true' : 'false'); b.classList.toggle('primary', Src.on); }
      var bar = U.$('#src-bar'); if (bar) bar.hidden = !Src.on;
    },
    toggle: function () { Src.on = !Src.on; try { localStorage.setItem('env.src', Src.on ? '1' : '0'); } catch (e) { /* */ } Src.apply(); },
    open: function (id) {
      var fn = Src.reg[id]; if (!fn) return; var sp; try { sp = fn(); } catch (e) { console.error(e); return; }
      var html = '<div class="modal-h"><div><span class="eyebrow">ที่มาของตัวเลข</span><h3>' + esc(sp.title) + '</h3></div><button class="btn sm" data-close aria-label="ปิด">✕</button></div>' +
        '<div class="src-val">' + esc(sp.value) + '</div>' +
        (sp.steps && sp.steps.length ? '<ol class="src-steps">' + sp.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>' : '') +
        (sp.table || '') +
        (sp.notes || []).map(function (n) { return '<div class="alert info small" style="margin-top:.8rem">' + n + '</div>'; }).join('') +
        (sp.link ? '<p style="margin:1rem 0 0"><a class="btn sm" href="' + sp.link[0] + '" data-close>' + esc(sp.link[1]) + '</a></p>' : '');
      var m = U.modal(html, { wide: true, noFocus: true });
      m.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) U.closeModal(); });
    }
  };
  U.Src = Src;
  document.addEventListener('click', function (e) {
    if (e.target.closest('#srcmode')) { Src.toggle(); return; }
    if (e.target.closest('#src-off')) { e.preventDefault(); Src.toggle(); return; }
    if (!Src.on || e.target.closest('#modal-bg')) return;
    var t = e.target.closest('[data-src]'); if (!t) return;
    e.preventDefault(); e.stopPropagation(); Src.open(t.getAttribute('data-src'));
  }, true);
  document.addEventListener('DOMContentLoaded', Src.apply);
  if (document.readyState !== 'loading') Src.apply();

  /* ---------------------------- ตัวสร้างคำอธิบาย ---------------------------- */
  var Trace = {};
  function fx(v) { v = Number(v) || 0; return String(Math.round(v * 1e6) / 1e6); }
  function empty() { return Core.emptyTotals(); }
  Trace.month = function (y, m) { return U.MONTHS[m - 1] + ' ' + U.be(y); };
  Trace.mb = function (s, y, m) { return s.byMonth[y + '-' + m] || { total: empty(), byProject: {} }; };
  Trace.yb = function (s, y) { return s.byYear[y] || { total: empty(), byProject: {} }; };
  Trace.one = function (key, t) { var o = {}; o[key] = t; return { total: t, byProject: o }; };
  Trace.table = function (head, rows, foot) {
    var tr = function (cells, tag) { return '<tr>' + cells.map(function (c, i) { return '<' + tag + (i ? ' class="r num"' : '') + '>' + c + '</' + tag + '>'; }).join('') + '</tr>'; };
    return '<div class="tbl-wrap" style="margin-top:.8rem"><table class="tbl"><thead>' + tr(head, 'th') + '</thead><tbody>' + rows.map(function (r) { return tr(r, 'td'); }).join('') + '</tbody>' + (foot ? '<tfoot>' + tr(foot, 'td') + '</tfoot>' : '') + '</table></div>';
  };
  var COMMON = 'ใช้เฉพาะรายการที่ผู้ดูแลระบบ<b>อนุมัติแล้ว</b>เท่านั้น (รายการรออนุมัติ/ถูกปฏิเสธไม่ถูกนับ)';

  Trace.formula = function (p, s) {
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
  };
  /** การแปลงหน่วยที่ใช้ก่อนนับเป็น "ปริมาณหลัก" ของโครงการ */
  Trace.conv = function (p, s) {
    return ({
      oil: 'ปริมาณหลัก = จำนวน<b>แกลลอน</b> (ถ้ากรอกเป็นลิตร ÷ ' + s.FtfLitersPerGallon + ' · 1 แกลลอน = ' + s.FtfLitersPerGallon + ' ลิตร)',
      kitchen: 'ปริมาณหลัก = <b>ลิตร</b> (ถ้ากรอกเป็นปี๊บ × ' + s.KitchenLitersPerCan + ' ลิตร)',
      paper: 'ปริมาณหลัก = <b>แผ่น</b> (ถ้ากรอกเป็นรีม × ' + s.SharePaperSheetsPerReam + ' แผ่น)',
      cartridge: 'ปริมาณหลัก = <b>จำนวนตลับ</b> ที่กรอก (น้ำหนัก = ตลับ × ' + s.CartridgeWeightPerUnitKg + ' กก.)',
      calendar: 'ปริมาณหลัก = <b>น้ำหนัก (กก.)</b> ที่กรอก',
      share: 'ปริมาณหลัก = <b>จำนวนชิ้น/รีม</b> ที่แบ่งปันทุกรายการ รวมกัน'
    })[p.Metric] || 'ปริมาณหลัก = ผลรวมปริมาณที่กรอกในแต่ละรายการ';
  };
  /** ปริมาณฐานที่คูณค่าแปลงเป็น kgCO₂e */
  Trace.basis = function (p, t, s) {
    var f = function (k) { return Number(s[k]) || 0; };
    switch (p.Metric) {
      case 'oil': return { amt: t.liters, au: 'ลิตร', f: f('FtfCo2PerLiterKg') };
      case 'kitchen': return { amt: t.liters, au: 'ลิตร', f: f('KitchenCo2PerLiterKg') };
      case 'cartridge': return { amt: t.kg, au: 'กก.', f: f('CartridgeCo2PerKg') };
      case 'paper': case 'share': return { amt: t.sheets, au: 'แผ่น', f: f('PaperCo2PerSheetKg') };
      case 'calendar': return { amt: t.kg, au: 'กก.', f: f('CalendarCo2PerKg') };
      case 'food': return { amt: t.kg, au: 'กก.', f: f('EmCo2PerKgFood') };
      case 'leaf': return { amt: t.kg, au: 'กก.', f: f('CompostCo2PerKg') };
      default: return { amt: t.q, au: Core.primaryUnit(p), f: Number(p.Co2PerUnit) || 0 };
    }
  };
  function pn(p) { return esc(p.Emoji + ' ' + p.Label); }

  /** ก๊าซเรือนกระจกรวม แยกรายโครงการ — o:{title, bucket:{total,byProject}, projects, set, period} */
  Trace.co2Spec = function (o) {
    var rows = [], used = [], tot = o.bucket.total.co2, c = U.co2(tot);
    o.projects.forEach(function (p) {
      var t = o.bucket.byProject[p.ProjectKey]; if (!t || !(t.n || t.co2)) return; var b = Trace.basis(p, t, o.set); used.push(p);
      rows.push([pn(p), nf(t.n), auto(b.amt) + ' ' + b.au, fx(b.f), t.co2 > 0 ? auto(t.co2) : '0 <small class="muted">(ยังไม่กำหนดค่า)</small>', tot > 0 ? nf(t.co2 / tot * 100, 1) + '%' : '-']);
    });
    return {
      title: o.title, value: c.t + ' ' + c.u + (c.u === 'tCO₂e' ? ' (= ' + auto(tot) + ' kgCO₂e)' : ''),
      steps: ['ช่วงเวลา: ' + esc(o.period || '-') + ' · ' + COMMON,
        'แต่ละโครงการ: <b>ปริมาณฐาน × ค่าแปลง (kgCO₂e ต่อหน่วย)</b> แล้วนำทุกโครงการมา<b>บวกกัน</b>'].concat(used.map(function (p) { return '<span class="small"><b>' + esc(p.Label) + ':</b> ' + esc(Trace.formula(p, o.set)) + '</span>'; })),
      table: rows.length ? Trace.table(['โครงการ', 'รายการ', 'ปริมาณฐาน', '× ค่าแปลง', '= kgCO₂e', 'สัดส่วน'], rows, ['รวม', nf(o.bucket.total.n), '', '', auto(tot), '100%']) : '<p class="muted">ยังไม่มีรายการที่อนุมัติในช่วงนี้</p>',
      notes: ['ค่าแปลงตั้งต้นยกมาจากระบบเดิม ผู้ดูแลระบบปรับได้ในหน้าตั้งค่า — ควรตรวจกับแหล่งอ้างอิง (เช่น อบก./TGO) ก่อนนำไปรายงานภายนอก']
    };
  };
  /** ตัวเลขรวมแยกรายโครงการ (กระดาษ/ลิตร/ต้นไม้/บาท ฯลฯ) — o:{title, unit, bucket, projects, period, cols:[[หัวคอลัมน์, fn(t,p)]], sumAll, steps, notes} */
  Trace.sumSpec = function (o) {
    var sums = o.cols.map(function () { return 0; }), rows = [];
    o.projects.forEach(function (p) {
      var t = o.bucket.byProject[p.ProjectKey]; if (!t) return; var vs = o.cols.map(function (c) { return c[1](t, p); });
      if (!vs.some(function (v) { return v; })) return; vs.forEach(function (v, i) { sums[i] += v; });
      rows.push([pn(p), nf(t.n)].concat(vs.map(function (v) { return auto(v); })));
    });
    var v = o.sumAll ? sums.reduce(function (a, b) { return a + b; }, 0) : sums[0];
    return {
      title: o.title, value: auto(v) + ' ' + o.unit,
      steps: ['ช่วงเวลา: ' + esc(o.period || '-') + ' · ' + COMMON].concat(o.steps || []),
      table: (rows.length ? Trace.table(['โครงการ', 'รายการ'].concat(o.cols.map(function (c) { return c[0]; })), rows, ['รวม', nf(o.bucket.total.n)].concat(sums.map(function (x) { return auto(x); }))) : '<p class="muted">ยังไม่มีรายการที่อนุมัติในช่วงนี้</p>') + (o.extra || ''),
      notes: o.notes || []
    };
  };
  Trace.simple = function (o) { return { title: o.title, value: o.value, steps: o.steps, table: o.table, notes: o.notes, link: o.link }; };

  /** ปริมาณหลักของ 1 โครงการ แยกรายเดือนในช่วง — o:{p, t, s, set, months:[{y,m}], period} */
  Trace.qtySpec = function (o) {
    var u = Core.primaryUnit(o.p), rows = o.months.map(function (x) { var t = (Trace.mb(o.s, x.y, x.m).byProject[o.p.ProjectKey]) || empty(); return [Trace.month(x.y, x.m), nf(t.n), auto(t.q), auto(t.co2)]; })
      .filter(function (r) { return r[1] !== '0' || r[2] !== '0'; });
    return {
      title: o.p.Label + ' — ปริมาณรวม', value: auto(o.t.q) + ' ' + u,
      steps: ['ช่วงเวลา: ' + esc(o.period || '-') + ' · ' + COMMON, Trace.conv(o.p, o.set), 'นำปริมาณของ ' + nf(o.t.n) + ' รายการมาบวกรวมเป็นยอดด้านบน', 'ก๊าซเรือนกระจก: ' + esc(Trace.formula(o.p, o.set))],
      table: rows.length ? Trace.table(['เดือน', 'รายการ', 'ปริมาณ (' + esc(u) + ')', 'kgCO₂e'], rows, ['รวม', nf(o.t.n), auto(o.t.q), auto(o.t.co2)]) : '<p class="muted">ยังไม่มีรายการที่อนุมัติในช่วงนี้</p>',
      link: ['#/project/' + o.p.ProjectKey, 'ไปหน้าโครงการนี้']
    };
  };
  /** ที่มาของเป้าหมายเดือน y/m */
  Trace.targetNote = function (targets, key, y, m) {
    var ix = Core.targetIndex(targets, key);
    if (ix[y + '|' + m] != null) return { v: ix[y + '|' + m], src: 'เป้ารายเดือนที่ตั้งไว้' };
    if (ix[y + '|0'] != null) return { v: ix[y + '|0'] / 12, src: 'เป้ารายปี ' + auto(ix[y + '|0']) + ' ÷ 12' };
    return { v: 0, src: 'ไม่ได้ตั้งเป้า' };
  };
  /** คอลัมน์รายเดือนของหน้าโครงการ */
  Trace.projMonthSpec = function (o) {   // {p, t, y, m, targets, set}
    var u = Core.primaryUnit(o.p), tg = Trace.targetNote(o.targets, o.p.ProjectKey, o.y, o.m), b = Trace.basis(o.p, o.t, o.set);
    return {
      title: o.p.Label + ' · ' + Trace.month(o.y, o.m), value: auto(o.t.q) + ' ' + u,
      steps: [COMMON, Trace.conv(o.p, o.set), 'เดือนนี้มี ' + nf(o.t.n) + ' รายการ รวมได้ ' + auto(o.t.q) + ' ' + esc(u),
        'ก๊าซเรือนกระจก = ' + auto(b.amt) + ' ' + b.au + ' × ' + fx(b.f) + ' = <b>' + auto(o.t.co2) + ' kgCO₂e</b>',
        'เป้าหมายเดือนนี้ (เส้นประ): <b>' + auto(tg.v) + ' ' + esc(u) + '</b> — ' + tg.src + (tg.v > 0 && o.t.q > 0 ? ' · บรรลุ ' + U.pct(o.t.q / tg.v) : '')]
    };
  };
  Trace.projYearSpec = function (o) {   // {p, t, y, targets, set}
    var u = Core.primaryUnit(o.p), tg = Core.targetSum(o.targets, o.p.ProjectKey, o.months), n = o.months.length;   // months = เดือนที่นำมาเทียบของปีนั้น
    return {
      title: o.p.Label + ' · ' + o.label, value: auto(o.t.q) + ' ' + u,
      steps: [COMMON, Trace.conv(o.p, o.set), (n < 12 ? 'เฉพาะ ' + n + ' เดือนที่เลือกของปีนั้น มี ' : 'ทั้งปีมี ') + nf(o.t.n) + ' รายการ · ก๊าซเรือนกระจก ' + auto(o.t.co2) + ' kgCO₂e', 'เป้าหมาย (ผลรวม ' + n + ' เดือน): <b>' + (tg > 0 ? auto(tg) + ' ' + esc(u) : 'ไม่ได้ตั้งเป้า') + '</b>']
    };
  };
  /** วงแหวนความคืบหน้าเทียบเป้าสะสม — o:{p, g (Core.goalStats), s, months, targets, period} */
  Trace.ringSpec = function (o) {
    var g = o.g, u = Core.primaryUnit(o.p), key = o.p.ProjectKey, cur = g.ref ? g.ref.y * 100 + g.ref.m : 0;
    var rows = o.months.filter(function (x) { return x.y * 100 + x.m <= cur; }).map(function (x) {
      var tg = Trace.targetNote(o.targets, key, x.y, x.m), b = Trace.mb(o.s, x.y, x.m).byProject[key], q = b ? b.q : 0, off = tg.src === 'ไม่ได้ตั้งเป้า';
      return [Trace.month(x.y, x.m), auto(q) + (off && q ? ' <small class="muted">(ไม่นับ)</small>' : ''), off ? '-' : auto(tg.v), tg.v > 0 ? U.pct(q / tg.v) : '-', '<span class="small">' + tg.src + '</span>'];
    });
    return {
      title: o.p.Label + ' — ร้อยละเทียบเป้าหมายสะสม', value: g.pct == null ? 'ยังไม่ถึงกำหนดเป้า' : U.pct(g.pct, 1),
      steps: ['ช่วงเวลา: ' + esc(o.period || '-') + ' · ' + COMMON,
        '<b>เป้าสะสม</b> = ผลรวมเป้าของทุกเดือนตั้งแต่ต้นช่วงถึง ' + (g.ref ? Trace.month(g.ref.y, g.ref.m) : '-') + ' (นับเป้าเต็มเดือนของเดือนปัจจุบัน) = ' + auto(g.targetToDate) + ' ' + esc(u),
        '<b>ร้อยละ</b> = ผลจริงสะสม ' + auto(g.actual) + ' ÷ เป้าสะสม ' + auto(g.targetToDate) + (g.pct == null ? '' : ' × 100 = <b>' + U.pct(g.pct, 1) + '</b>'),
        'เทียบเป้าทั้งช่วง ' + auto(g.target) + ' ' + esc(u) + ' = ' + U.pct(g.pctYear, 1),
        'สถานะ: ≥ 100% ของเป้าสะสม = ตามแผน · 85–99% = ใกล้เคียง · ต่ำกว่า 85% = ล่าช้า'],
      table: rows.length ? Trace.table(['เดือน', 'ผลจริง (' + esc(u) + ')', 'เป้า (' + esc(u) + ')', 'ร้อยละ', 'ที่มาของเป้า'], rows, ['สะสม', auto(g.actual), auto(g.targetToDate), g.pct == null ? '-' : U.pct(g.pct, 1), '']) : '',
      notes: g.skipped ? ['มี ' + g.skipped + ' เดือนที่ไม่ได้ตั้งเป้า จึงไม่นำผลจริงของเดือนเหล่านั้น (' + auto(g.skippedQty) + ' ' + esc(u) + ') มาคิดร้อยละ'] : []
    };
  };
  /** ชิ้นของโดนัทสัดส่วน CO₂ — o:{p, t, total, set, period} */
  Trace.sliceSpec = function (o) {
    var b = Trace.basis(o.p, o.t, o.set);
    return {
      title: o.p.Label + ' — สัดส่วนก๊าซเรือนกระจก', value: o.total > 0 ? nf(o.t.co2 / o.total * 100, 1) + '%' : '-',
      steps: ['ช่วงเวลา: ' + esc(o.period || '-') + ' · ' + COMMON, 'โครงการนี้: ' + auto(b.amt) + ' ' + b.au + ' × ' + fx(b.f) + ' = <b>' + auto(o.t.co2) + ' kgCO₂e</b> (' + nf(o.t.n) + ' รายการ)', 'ทุกโครงการรวมกัน ' + auto(o.total) + ' kgCO₂e', 'สัดส่วน = ' + auto(o.t.co2) + ' ÷ ' + auto(o.total) + ' × 100'],
      link: ['#/project/' + o.p.ProjectKey, 'ไปหน้าโครงการนี้']
    };
  };
  w.Trace = Trace;
})(window);
