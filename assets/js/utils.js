/* ยูทิลิตี้ทั่วไป + กราฟ SVG (ไม่พึ่งไลบรารีภายนอก เพื่อให้โหลดเร็วและทำงานออฟไลน์ได้) */
(function (w) {
  'use strict';
  var MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  var MSHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

  var U = {
    MONTHS: MONTHS, MSHORT: MSHORT,
    esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
    n: function (x, d) { x = Number(x) || 0; d = d == null ? 0 : d; return x.toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d }); },
    /** ตัวเลขอัตโนมัติ: ทศนิยมตามขนาดค่า */
    auto: function (x) { x = Number(x) || 0; var a = Math.abs(x); return U.n(x, a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : a === 0 ? 0 : 3); },
    /** ร้อยละจากสัดส่วน (1 = 100%) — ยังไม่ถึงเป้าจะไม่ปัดขึ้นเป็น 100% */
    pct: function (r, d) { d = d == null ? 0 : d; var v = (Number(r) || 0) * 100, k = Math.pow(10, d), x = Math.round(v * k) / k; if (v < 100 - 1e-7 && x >= 100) x = 100 - 1 / k; return U.n(x, d) + '%'; },
    compact: function (x) { x = Number(x) || 0; var a = Math.abs(x); if (a >= 1e6) return (x / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'; if (a >= 1e4) return (x / 1e3).toFixed(0) + 'k'; if (a >= 1e3) return (x / 1e3).toFixed(1).replace(/\.0$/, '') + 'k'; return a >= 10 ? String(Math.round(x)) : String(Math.round(x * 10) / 10); },
    co2: function (kg) { kg = Number(kg) || 0; return Math.abs(kg) >= 1000 ? { v: kg / 1000, u: 'tCO₂e', t: U.n(kg / 1000, 2) } : { v: kg, u: 'kgCO₂e', t: U.n(kg, kg >= 100 ? 0 : 1) }; },
    be: function (y) { return Number(y) + 543; },
    ym: function (y, m) { return MSHORT[m - 1] + ' ' + String(U.be(y)).slice(2); },
    /** ช่วงเดือน yyyymm (ค.ศ.) → ข้อความ พ.ศ. เช่น "ม.ค. – มิ.ย. 2569" · เดือนเดียว = ชื่อเต็ม */
    rangeText: function (from, to) { var y1 = Math.floor(from / 100), y2 = Math.floor(to / 100); return from === to ? MONTHS[from % 100 - 1] + ' ' + U.be(y1) : MSHORT[from % 100 - 1] + (y1 === y2 ? '' : ' ' + U.be(y1)) + ' – ' + MSHORT[to % 100 - 1] + ' ' + U.be(y2); },
    dateTH: function (iso) { if (!iso) return '-'; var p = String(iso).slice(0, 10).split('-'); return p.length < 3 ? iso : Number(p[2]) + ' ' + MSHORT[Number(p[1]) - 1] + ' ' + U.be(p[0]); },
    dt: function (s) { if (!s) return '-'; return U.dateTH(s) + (String(s).length > 10 ? ' ' + String(s).slice(11, 16) : ''); },
    $: function (sel, root) { return (root || document).querySelector(sel); },
    $$: function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); },
    debounce: function (fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms || 250); }; },
    sleep: function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); },
    todayBkk: function () { return new Date(Date.now() + 7 * 3600e3); },

    toast: function (msg, type) {
      var box = U.$('#toasts'); if (!box) return;
      var el = document.createElement('div'); el.className = 'toast ' + (type || ''); el.setAttribute('role', type === 'err' ? 'alert' : 'status'); el.textContent = msg; box.appendChild(el);
      setTimeout(function () { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(function () { el.remove(); }, 320); }, type === 'err' ? 6000 : 3800);
    },
    modal: function (html, opt) {
      opt = opt || {}; U.closeModal();
      var bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal-bg';
      bg.innerHTML = '<div class="modal ' + (opt.wide ? 'wide' : '') + '" role="dialog" aria-modal="true">' + html + '</div>';
      bg.addEventListener('mousedown', function (e) { if (e.target === bg && !opt.sticky) U.closeModal(); });
      document.body.appendChild(bg); document.body.style.overflow = 'hidden';
      var f = U.$('input:not([type=hidden]),select,textarea,button.primary', bg); if (f && !opt.noFocus) setTimeout(function () { f.focus(); }, 30);
      return bg.firstChild;
    },
    closeModal: function () { var m = U.$('#modal-bg'); if (m) m.remove(); document.body.style.overflow = ''; },
    confirm: function (msg, okText, danger) {
      return new Promise(function (res) {
        var m = U.modal('<div class="modal-h"><h3>ยืนยันการทำรายการ</h3></div><p>' + U.esc(msg) + '</p><div class="toolbar" style="justify-content:flex-end"><button class="btn" data-r="0">ยกเลิก</button><button class="btn ' + (danger ? 'danger' : 'primary') + '" data-r="1">' + U.esc(okText || 'ตกลง') + '</button></div>', { sticky: true });
        m.addEventListener('click', function (e) { var b = e.target.closest('[data-r]'); if (b) { U.closeModal(); res(b.dataset.r === '1'); } });
      });
    },
    csv: function (name, rows) {
      var body = rows.map(function (r) { return r.map(function (c) { var isNum = typeof c === 'number'; c = c == null ? '' : String(c); if (!isNum && /^[=+\-@]/.test(c)) c = "'" + c; return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + body], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    },
    countUp: function (el) {
      var to = Number(el.dataset.to) || 0, d = Number(el.dataset.d || 0), dur = 1100, t0 = performance.now();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = U.n(to, d); return; }
      (function f(t) { var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = U.n(to * e, d); if (p < 1) requestAnimationFrame(f); })(t0);
    }
  };

  /* ------------------------------ กราฟ SVG ------------------------------ */
  function niceMax(v) { if (v <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
  var Charts = {
    /** แท่ง/แท่งซ้อน + เส้นเป้าหมาย.  opt: {labels, series:[{name,color,values}], stacked, target:[], height, fmt, unit} */
    bars: function (o) {
      var W = 720, Hh = o.height || 280, pl = 46, pr = 12, pt = 16, pb = 30, n = o.labels.length, fmt = o.fmt || U.compact, skip = Math.ceil(n / 14);   // ช่วงยาว: เว้นชื่อเดือนบางช่องไม่ให้ทับกัน
      var tot = o.labels.map(function (_, i) { return o.stacked ? o.series.reduce(function (a, s) { return a + (s.values[i] || 0); }, 0) : Math.max.apply(null, o.series.map(function (s) { return s.values[i] || 0; }).concat([0])); });
      var mx = niceMax(Math.max.apply(null, tot.concat(o.target || [], [0]))), iw = W - pl - pr, ih = Hh - pt - pb, band = iw / n, ns = o.stacked ? 1 : o.series.length, bw = Math.min(46, band * .68 / ns);
      var y = function (v) { return pt + ih - (v / mx) * ih; }, s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="' + U.esc(o.label || 'กราฟ') + '">';
      for (var g = 0; g <= 4; g++) { var gv = mx * g / 4, gy = y(gv); s += '<line class="grid-l" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + gy + '" y2="' + gy + '"/><text x="' + (pl - 8) + '" y="' + (gy + 4) + '" text-anchor="end">' + fmt(gv) + '</text>'; }
      o.labels.forEach(function (lb, i) {
        var cx = pl + band * i + band / 2, base = pt + ih, acc = 0;
        s += '<g class="col" data-tip="' + U.esc(tipFor(o, i, fmt)) + '"' + (o.src ? ' data-src="' + o.src(i) + '"' : '') + '><rect x="' + (cx - band / 2) + '" y="' + pt + '" width="' + band + '" height="' + ih + '" fill="transparent"/>';
        o.series.forEach(function (se, si) {
          var v = se.values[i] || 0; if (!v) return; var h = Math.max(1.5, v / mx * ih), x = o.stacked ? cx - bw / 2 : cx - (ns * bw) / 2 + si * bw, yy = o.stacked ? base - acc - h : base - h; acc += h;
          s += '<rect class="bar-r" x="' + x + '" y="' + yy + '" width="' + bw + '" height="' + h + '" rx="' + Math.min(5, bw / 3) + '" fill="' + se.color + '"/>';
        });
        s += (i % skip ? '' : '<text x="' + cx + '" y="' + (Hh - 10) + '" text-anchor="middle">' + U.esc(lb) + '</text>') + '</g>';
      });
      if (o.target && o.target.some(function (v) { return v > 0; })) {   // เส้นเป้าหมาย (ค่า null = ไม่มีเป้าในช่วงนั้น ตัดเส้น)
        var seg = [], segs = [];
        o.target.forEach(function (v, i) { if (v == null) { if (seg.length) segs.push(seg); seg = []; } else seg.push([pl + band * i + band / 2, y(v)]); }); if (seg.length) segs.push(seg);
        segs.forEach(function (sg) { if (sg.length > 1) s += '<polyline class="tline" points="' + sg.map(function (q) { return q.join(','); }).join(' ') + '"/>'; sg.forEach(function (q) { s += '<circle class="tdot" cx="' + q[0] + '" cy="' + q[1] + '" r="3.5"/>'; }); });
      }
      return s + '</svg>';
    },
    /** กราฟเส้น (เช่น สะสมเทียบเป้า) — series: {name,color,values[null=ไม่มี],dashed,dotted,width} */
    lines: function (o) {
      var W = 720, Hh = o.height || 260, pl = 50, pr = 16, pt = 16, pb = 30, n = o.labels.length, fmt = o.fmt || U.compact;
      var all = []; o.series.forEach(function (se) { se.values.forEach(function (v) { if (v != null) all.push(v); }); });
      var mx = niceMax(Math.max.apply(null, all.concat([0]))), iw = W - pl - pr, ih = Hh - pt - pb;
      var x = function (i) { return pl + (n > 1 ? iw * i / (n - 1) : iw / 2); }, y = function (v) { return pt + ih - (v / mx) * ih; };
      var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="' + U.esc(o.label || 'กราฟเส้น') + '">';
      for (var g = 0; g <= 4; g++) { var gv = mx * g / 4, gy = y(gv); s += '<line class="grid-l" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + gy + '" y2="' + gy + '"/><text x="' + (pl - 8) + '" y="' + (gy + 4) + '" text-anchor="end">' + fmt(gv) + '</text>'; }
      o.labels.forEach(function (lb, i) { if (i % Math.ceil(n / 14)) return; s += '<text x="' + x(i) + '" y="' + (Hh - 10) + '" text-anchor="middle">' + U.esc(lb) + '</text>'; });
      o.series.forEach(function (se) {
        var seg = [], segs = []; se.values.forEach(function (v, i) { if (v == null) { if (seg.length) segs.push(seg); seg = []; } else seg.push([x(i), y(v)]); }); if (seg.length) segs.push(seg);
        if (se.area && segs[0]) { var sg0 = segs[0]; s += '<polygon points="' + sg0.map(function (q) { return q.join(','); }).join(' ') + ' ' + sg0[sg0.length - 1][0] + ',' + y(0) + ' ' + sg0[0][0] + ',' + y(0) + '" fill="' + se.color + '" opacity=".12"/>'; }
        segs.forEach(function (sg) { s += '<polyline fill="none" stroke="' + se.color + '" stroke-width="' + (se.width || 3) + '" stroke-linecap="round" stroke-linejoin="round"' + (se.dashed ? ' stroke-dasharray="7 5"' : se.dotted ? ' stroke-dasharray="2 6"' : '') + ' points="' + sg.map(function (q) { return q.join(','); }).join(' ') + '"/>'; });
      });
      o.labels.forEach(function (lb, i) {
        var tip = [lb].concat(o.series.filter(function (se) { return se.values[i] != null; }).map(function (se) { return se.name + ': ' + U.auto(se.values[i]) + (o.unit ? ' ' + o.unit : ''); })).join('\n');
        s += '<g class="col" data-tip="' + U.esc(tip) + '"' + (o.src ? ' data-src="' + o.src(i) + '"' : '') + '><rect x="' + (x(i) - iw / n / 2) + '" y="' + pt + '" width="' + (iw / n) + '" height="' + ih + '" fill="transparent"/>' + o.series.map(function (se) { return se.values[i] != null && !se.dotted ? '<circle cx="' + x(i) + '" cy="' + y(se.values[i]) + '" r="3.5" fill="' + se.color + '"/>' : ''; }).join('') + '</g>';
      });
      return s + '</svg>';
    },
    donut: function (items, center) {
      var tot = items.reduce(function (a, i) { return a + i.value; }, 0), R = 62, C = 2 * Math.PI * R, off = 0, s = '<svg viewBox="0 0 170 170" role="img" aria-label="สัดส่วน"><circle cx="85" cy="85" r="' + R + '" fill="none" stroke="var(--bg2)" stroke-width="22"/>';
      if (tot > 0) items.forEach(function (it) { if (!it.value) return; var len = it.value / tot * C; s += '<circle class="col" data-tip="' + U.esc(it.label + ': ' + U.n(it.value / tot * 100, 1) + '%') + '"' + (it.src ? ' data-src="' + it.src + '"' : '') + ' cx="85" cy="85" r="' + R + '" fill="none" stroke="' + it.color + '" stroke-width="22" stroke-dasharray="' + len + ' ' + (C - len) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 85 85)"/>'; off += len; });
      if (center) s += '<text x="85" y="82" text-anchor="middle" style="font:700 22px Prompt,sans-serif;fill:var(--ink)">' + U.esc(center.big) + '</text><text x="85" y="102" text-anchor="middle" style="font-size:11px">' + U.esc(center.small || '') + '</text>';
      return s + '</svg>';
    },
    ring: function (pct, color, size, src) {
      size = size || 64; var r = size / 2 - 7, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct)), h = size / 2;
      return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true"' + (src ? ' data-src="' + src + '"' : '') + '><circle cx="' + h + '" cy="' + h + '" r="' + r + '" fill="none" stroke="var(--bg2)" stroke-width="7"/><circle cx="' + h + '" cy="' + h + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + (c * p) + ' ' + c + '" transform="rotate(-90 ' + h + ' ' + h + ')"/><text x="' + h + '" y="' + (h + 4) + '" text-anchor="middle" style="font:700 ' + (size / 5) + 'px Prompt,sans-serif;fill:var(--ink)">' + (pct == null ? '–' : U.pct(pct)) + '</text></svg>';
    },
    hbars: function (items, color, unit) {
      var mx = Math.max.apply(null, items.map(function (i) { return i.value; }).concat([1]));
      return '<div class="hb">' + items.map(function (i) { return '<div class="r"' + (i.src ? ' data-src="' + i.src + '"' : '') + '><span title="' + U.esc(i.label) + '">' + U.esc(i.label) + '</span><div class="bar" style="--c:' + (i.color || color) + '"><i style="width:' + (i.value / mx * 100) + '%"></i></div><b class="num">' + U.auto(i.value) + (unit ? ' <small class="muted">' + U.esc(unit) + '</small>' : '') + '</b></div>'; }).join('') + '</div>';
    }
  };
  /* ------------------------------ โครงการหลัก: เทียบเป้า/แผน (ใช้ร่วมกันทุกหน้า) ------------------------------ */
  var Ini = {
    ST: { achieved: ['แล้วเสร็จ', 'ok'], ontrack: ['เป็นไปตามแผน', 'ok'], near: ['ใกล้เคียงแผน', 'info'], behind: ['ช้ากว่าแผน', 'bad'], notstarted: ['ยังไม่ถึงกำหนดเริ่ม', ''] },
    today: function () { return U.todayBkk().toISOString().slice(0, 10); },
    /**
     * สถานะของโครงการหลัก ณ วันสิ้นสุดช่วง (from/to = yyyy-mm-dd หรือว่าง): ช่วงที่ยังไม่จบใช้ค่าปัจจุบัน · ช่วงที่ผ่านไปแล้วใช้บันทึกล่าสุดที่ไม่เกินวันนั้น
     * known = false คือไม่มีบันทึกก่อนวันสิ้นสุดช่วง · active = โครงการอยู่ระหว่างดำเนินการหรือมีความเคลื่อนไหวในช่วงนี้
     */
    snap: function (i, from, to) {
      var day = function (v) { return String(v || '').slice(0, 10); }, today = Ini.today(), all = i.Logs || [], past = !!to && to < today, asOf = past ? to : today, status = i.Status, progress = Number(i.Progress || 0), known = true, at = null;
      if (past) { at = all.filter(function (l) { return day(l.LogDate) <= to; })[0]; known = !!at; status = at ? at.Status : ''; progress = at ? Number(at.Progress || 0) : null; }
      var base = from ? all.filter(function (l) { return day(l.LogDate) < from; })[0] : null;
      var logs = all.filter(function (l) { var d = day(l.LogDate); return (!from || d >= from) && (!to || d <= to); }), start = day(i.StartDate), lim = (w.App && w.App.S.boot && w.App.S.boot.logLimit) || 8;
      var kpiAt = !past || !at || at.Actual === '' || at.Actual == null ? null : Object.assign({}, i, { KpiActual: at.Actual });
      return {
        i: i, known: known, status: status, progress: progress, logs: logs, past: past, asOf: asOf, plan: known ? Ini.plan(i, progress, status, asOf) : null,
        change: known && base ? progress - Number(base.Progress || 0) : null, overdue: known && status !== 'done' && !!day(i.TargetDate) && day(i.TargetDate) < asOf,
        active: logs.length > 0 || (!(start && to && start > to) && !(base && base.Status === 'done')), capped: all.length >= lim && logs.indexOf(all[all.length - 1]) >= 0, limit: lim,
        kpiText: past ? (kpiAt ? Ini.kpiText(kpiAt) : '') : Ini.kpiText(i)
      };
    },
    /** เทียบแผนตามเวลา ณ วันที่ iso (ไม่ระบุ = วันนี้) · null = ไม่มีวันเริ่ม/กำหนดเสร็จ */
    plan: function (i, progress, status, iso) { return Core.planStats(i, progress == null ? i.Progress : progress, status || i.Status, iso || Ini.today()); },
    isKpi: function (i) { return i.ProgressMode === 'kpi'; },
    kpiText: function (i) { return Ini.isKpi(i) ? i.KpiName + ': ' + U.auto(i.KpiActual) + ' / ' + U.auto(i.KpiTarget) + (i.KpiUnit ? ' ' + i.KpiUnit : '') + (Number(i.KpiBaseline) ? ' (ค่าฐาน ' + U.auto(i.KpiBaseline) + ')' : '') : ''; },
    planText: function (g) { return !g ? 'ไม่ได้กำหนดวันเริ่ม/กำหนดเสร็จ จึงเทียบแผนไม่ได้' : g.plan <= 0 ? 'ยังไม่ถึงกำหนดเริ่ม' : 'ตามแผนควรได้ ' + U.pct(g.plan / 100) + ' · ทำได้ ' + U.pct(g.ratio) + ' ของแผน'; },
    chip: function (g) { return g ? '<span class="chip ' + Ini.ST[g.status][1] + '">' + Ini.ST[g.status][0] + '</span>' : ''; },
    bar: function (progress, g, cls) { return '<div class="bar ' + (cls || '') + '"' + (g ? ' title="' + U.esc(Ini.planText(g)) + '"' : '') + '><i style="width:' + Math.max(0, Math.min(100, Number(progress) || 0)) + '%"></i>' + (g && g.plan > 0 && g.plan < 100 ? '<em class="plan" style="left:' + g.plan + '%"></em>' : '') + '</div>'; },
    /** นับโครงการที่เป็นไปตามแผน/เสร็จแล้ว จากโครงการที่ถึงกำหนดเริ่ม — gs = ผล Ini.plan */
    summary: function (gs) { var due = gs.filter(function (g) { return g && g.status !== 'notstarted'; }), met = due.filter(function (g) { return g.status === 'achieved' || g.status === 'ontrack'; }); return { due: due.length, met: met.length, pct: due.length ? met.length / due.length : null, text: due.length ? 'ตามแผน ' + met.length + ' จาก ' + due.length + ' โครงการ (' + U.pct(met.length / due.length) + ')' : '' }; }
  };
  U.Ini = Ini;
  function tipFor(o, i, fmt) {
    var lines = [o.labels[i]]; o.series.forEach(function (s) { if (s.values[i]) lines.push(s.name + ': ' + U.auto(s.values[i]) + (o.unit ? ' ' + o.unit : '')); });
    if (o.target && o.target[i]) lines.push('เป้าหมาย: ' + U.auto(o.target[i]) + (o.targetUnit ? ' ' + o.targetUnit : '')); return lines.join('\n');
  }

  /* tooltip + tilt + reveal (event delegation) */
  document.addEventListener('mouseover', function (e) { var t = e.target.closest && e.target.closest('[data-tip]'); var tip = U.$('#tip'); if (!tip) return; if (t) { tip.textContent = t.dataset.tip; tip.classList.add('show'); } else tip.classList.remove('show'); });
  document.addEventListener('mousemove', function (e) {
    var tip = U.$('#tip'); if (tip && tip.classList.contains('show')) { tip.style.left = Math.min(e.clientX + 14, innerWidth - 270) + 'px'; tip.style.top = (e.clientY + 16) + 'px'; }
    var c = e.target.closest && e.target.closest('.tilt'); U.$$('.tilt.hot').forEach(function (x) { if (x !== c) { x.classList.remove('hot'); x.style.setProperty('--rx', '0deg'); x.style.setProperty('--ry', '0deg'); } });
    if (c && !matchMedia('(hover: none)').matches) { var r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5; c.classList.add('hot'); c.style.setProperty('--ry', (px * 9).toFixed(2) + 'deg'); c.style.setProperty('--rx', (-py * 9).toFixed(2) + 'deg'); }
  });
  document.addEventListener('mouseleave', function () { var tip = U.$('#tip'); if (tip) tip.classList.remove('show'); });
  U.observe = function (root) {
    var els = U.$$('.reveal:not(.in)', root);
    if (!('IntersectionObserver' in w)) { els.forEach(function (e) { e.classList.add('in'); }); U.$$('[data-to]', root).forEach(U.countUp); return; }
    var io = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); U.$$('[data-to]', x.target).forEach(U.countUp); if (x.target.hasAttribute('data-to')) U.countUp(x.target); io.unobserve(x.target); } }); }, { threshold: .12 });
    els.forEach(function (e) { io.observe(e); });
  };

  w.U = U; w.Charts = Charts;
})(window);
