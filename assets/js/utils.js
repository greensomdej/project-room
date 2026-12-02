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
    compact: function (x) { x = Number(x) || 0; var a = Math.abs(x); if (a >= 1e6) return (x / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'; if (a >= 1e4) return (x / 1e3).toFixed(0) + 'k'; if (a >= 1e3) return (x / 1e3).toFixed(1).replace(/\.0$/, '') + 'k'; return a >= 10 ? String(Math.round(x)) : String(Math.round(x * 10) / 10); },
    co2: function (kg) { kg = Number(kg) || 0; return Math.abs(kg) >= 1000 ? { v: kg / 1000, u: 'tCO₂e', t: U.n(kg / 1000, 2) } : { v: kg, u: 'kgCO₂e', t: U.n(kg, kg >= 100 ? 0 : 1) }; },
    be: function (y) { return Number(y) + 543; },
    ym: function (y, m) { return MSHORT[m - 1] + ' ' + String(U.be(y)).slice(2); },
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
      var body = rows.map(function (r) { return r.map(function (c) { c = c == null ? '' : String(c); if (/^[=+\-@]/.test(c)) c = "'" + c; return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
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
      var W = 720, Hh = o.height || 280, pl = 46, pr = 12, pt = 16, pb = 30, n = o.labels.length, fmt = o.fmt || U.compact;
      var tot = o.labels.map(function (_, i) { return o.stacked ? o.series.reduce(function (a, s) { return a + (s.values[i] || 0); }, 0) : Math.max.apply(null, o.series.map(function (s) { return s.values[i] || 0; }).concat([0])); });
      var mx = niceMax(Math.max.apply(null, tot.concat(o.target || [], [0]))), iw = W - pl - pr, ih = Hh - pt - pb, band = iw / n, ns = o.stacked ? 1 : o.series.length, bw = Math.min(46, band * .68 / ns);
      var y = function (v) { return pt + ih - (v / mx) * ih; }, s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="' + U.esc(o.label || 'กราฟ') + '">';
      for (var g = 0; g <= 4; g++) { var gv = mx * g / 4, gy = y(gv); s += '<line class="grid-l" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + gy + '" y2="' + gy + '"/><text x="' + (pl - 8) + '" y="' + (gy + 4) + '" text-anchor="end">' + fmt(gv) + '</text>'; }
      o.labels.forEach(function (lb, i) {
        var cx = pl + band * i + band / 2, base = pt + ih, acc = 0;
        s += '<g class="col" data-tip="' + U.esc(tipFor(o, i, fmt)) + '"><rect x="' + (cx - band / 2) + '" y="' + pt + '" width="' + band + '" height="' + ih + '" fill="transparent"/>';
        o.series.forEach(function (se, si) {
          var v = se.values[i] || 0; if (!v) return; var h = Math.max(1.5, v / mx * ih), x = o.stacked ? cx - bw / 2 : cx - (ns * bw) / 2 + si * bw, yy = o.stacked ? base - acc - h : base - h; acc += h;
          s += '<rect class="bar-r" x="' + x + '" y="' + yy + '" width="' + bw + '" height="' + h + '" rx="' + Math.min(5, bw / 3) + '" fill="' + se.color + '"/>';
        });
        s += '<text x="' + cx + '" y="' + (Hh - 10) + '" text-anchor="middle">' + U.esc(lb) + '</text></g>';
      });
      if (o.target && o.target.some(function (v) { return v > 0; })) {
        var pts = o.target.map(function (v, i) { return (pl + band * i + band / 2) + ',' + y(v); });
        s += '<polyline class="tline" points="' + pts.join(' ') + '"/>' + o.target.map(function (v, i) { return '<circle class="tdot" cx="' + (pl + band * i + band / 2) + '" cy="' + y(v) + '" r="3.5"/>'; }).join('');
      }
      return s + '</svg>';
    },
    donut: function (items, center) {
      var tot = items.reduce(function (a, i) { return a + i.value; }, 0), R = 62, C = 2 * Math.PI * R, off = 0, s = '<svg viewBox="0 0 170 170" role="img" aria-label="สัดส่วน"><circle cx="85" cy="85" r="' + R + '" fill="none" stroke="var(--bg2)" stroke-width="22"/>';
      if (tot > 0) items.forEach(function (it) { if (!it.value) return; var len = it.value / tot * C; s += '<circle class="col" data-tip="' + U.esc(it.label + ': ' + U.n(it.value / tot * 100, 1) + '%') + '" cx="85" cy="85" r="' + R + '" fill="none" stroke="' + it.color + '" stroke-width="22" stroke-dasharray="' + len + ' ' + (C - len) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 85 85)"/>'; off += len; });
      if (center) s += '<text x="85" y="82" text-anchor="middle" style="font:700 22px Prompt,sans-serif;fill:var(--ink)">' + U.esc(center.big) + '</text><text x="85" y="102" text-anchor="middle" style="font-size:11px">' + U.esc(center.small || '') + '</text>';
      return s + '</svg>';
    },
    ring: function (pct, color, size) {
      size = size || 64; var r = size / 2 - 7, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct)), h = size / 2;
      return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true"><circle cx="' + h + '" cy="' + h + '" r="' + r + '" fill="none" stroke="var(--bg2)" stroke-width="7"/><circle cx="' + h + '" cy="' + h + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + (c * p) + ' ' + c + '" transform="rotate(-90 ' + h + ' ' + h + ')"/><text x="' + h + '" y="' + (h + 4) + '" text-anchor="middle" style="font:700 ' + (size / 5) + 'px Prompt,sans-serif;fill:var(--ink)">' + Math.round(pct * 100) + '%</text></svg>';
    },
    hbars: function (items, color, unit) {
      var mx = Math.max.apply(null, items.map(function (i) { return i.value; }).concat([1]));
      return '<div class="hb">' + items.map(function (i) { return '<div class="r"><span title="' + U.esc(i.label) + '">' + U.esc(i.label) + '</span><div class="bar" style="--c:' + (i.color || color) + '"><i style="width:' + (i.value / mx * 100) + '%"></i></div><b class="num">' + U.auto(i.value) + (unit ? ' <small class="muted">' + U.esc(unit) + '</small>' : '') + '</b></div>'; }).join('') + '</div>';
    }
  };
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
