/* หน้าสรุปผู้บริหาร: สไลด์สัดส่วน 16:9 สำหรับฉายในที่ประชุม / พิมพ์เป็น PDF
   โครงการที่แสดงเลือกโดยผู้ดูแลระบบ (Settings: ExecProjects) · ตัวเลขดึงจากข้อมูลที่อนุมัติแล้วแบบสด */
(function (w) {
  'use strict';
  var esc = U.esc, nf = U.n, auto = U.auto, Art = w.ExArt;
  var Exec = { i: 0 };

  function selected(H) {
    var keys = String(H.sett().ExecProjects || '').split(',').filter(Boolean), all = H.P();
    var list = keys.length ? all.filter(function (p) { return keys.indexOf(p.ProjectKey) >= 0; }) : all;
    return list.length ? list : all;
  }
  function tile(ico, color, label, value, unit, extra) {
    return '<div class="ex-kpi" style="--c:' + color + '"><div class="ex-ico">' + ico + '</div><div class="ex-v">' + esc(value) + (unit ? '<small>' + esc(unit) + '</small>' : '') + '</div><div class="ex-l">' + esc(label) + (extra || '') + '</div></div>';
  }
  function head(title, sub, color, emoji) {
    return '<header class="ex-head" style="--c:' + (color || '#0f766e') + '"><div class="ex-em">' + esc(emoji || '🌿') + '</div><div class="ig-ttl"><h2' + (title.length > 62 ? ' class="xl"' : title.length > 30 ? ' class="lg"' : '') + '>' + esc(Art.nb(title)) + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div></header>';
  }

  /** ร้อยละที่เปลี่ยนไปจากช่วงเดียวกันของปีก่อน (ข้อความสั้น) */
  function dl(H, cur, prev) { var d = H.delta(cur, prev); return d ? '<span class="ex-d ' + d.cls + '">' + d.text + '</span>' : ''; }

  /** ไฮไลต์เฉพาะประเภทโครงการ — คืน [[ไอคอน, ป้าย, ค่า, หน่วย]] */
  function highlights(H, p, t, s) {
    var S = H.S, key = p.ProjectKey, set = H.sett(), out = [], rg = H.range();
    var c = U.co2(t.co2); if (t.co2 > 0) out.push(['🌍', 'ก๊าซเรือนกระจกที่ลดได้', c.t, c.u]);
    out.push(['📝', 'จำนวนรายการที่บันทึก', nf(t.n), 'รายการ']);
    var bd = S.boot.boards && S.boot.boards[key];
    if (bd) { out.push(['👥', 'ผู้ร่วมโครงการ (สะสม)', nf(bd.totals.participants), 'คน']); out.push(['🏅', 'ระดับทอง/เงิน (สะสม)', nf(bd.counts.gold + bd.counts.silver), 'คน']); }
    if (['cartridge', 'oil', 'kitchen'].indexOf(p.Metric) >= 0) {
      var sl = (S.boot.sales || []).filter(function (x) { return x.ProjectKey === key && Number(x.Qty) > 0 && H.inRange(x.SaleDate); }), amt = sl.reduce(function (a, x) { return a + Number(x.Amount); }, 0), sold = sl.reduce(function (a, x) { return a + Number(x.Qty); }, 0);
      out.push(['🚚', 'จำหน่าย/ส่งในช่วงนี้', nf(sold), sl[0] ? sl[0].Unit : '']); out.push(['💰', 'รายได้ในช่วงนี้', nf(amt), 'บาท']);
    }
    if (p.Metric === 'share' && S.boot.share) { var tt = S.boot.share.totals; out.push(['📦', 'ของคงเหลือ (ปัจจุบัน)', nf(tt.itemsInStock), 'รายการ']); out.push(['🤝', 'มูลค่าที่แบ่งปันในช่วงนี้', nf(S.boot.share.out.reduce(function (a, o) { return a + (H.inRange(o.Date) ? o.Value || 0 : 0); }, 0)), 'บาท']); }
    if (p.Metric === 'food' || p.Metric === 'leaf') {
      var bs = (S.boot.batches || []).filter(function (b) { return b.ProjectKey === key; }), u = p.Metric === 'food' ? 'ลิตร' : 'กก.';
      out.push(['🔄', 'รอบที่กำลังหมัก (ปัจจุบัน)', nf(bs.filter(function (b) { return b.Status === 'fermenting'; }).length), 'รอบ']);
      out.push(['🏭', 'ผลผลิตในช่วงนี้', nf(H.batchYield(bs), 0), u]);
      out.push(['📦', 'คงเหลือ (ปัจจุบัน)', nf(bs.reduce(function (a, b) { return a + b.Stock.remaining; }, 0), 0), u]);
    }
    if (p.Mode === 'monthly') {
      var ds = {}; (S.boot.deptMonthly || []).forEach(function (d) { var ym = d.Year * 100 + d.Month; if (d.ProjectKey === key && ym >= rg.from && ym <= rg.to && d.Qty > 0) ds[d.Dept] = (ds[d.Dept] || 0) + d.Qty; });
      var names = Object.keys(ds).sort(function (a, b) { return ds[b] - ds[a]; });
      out.push(['🏥', 'หน่วยงานที่ร่วมโครงการ', nf(names.length), 'หน่วย']); if (names[0]) out.push(['🥇', 'สูงสุด: ' + names[0], nf(ds[names[0]]), H.unitOf(p)]);
    }
    return out.slice(0, 6);
  }

  function coverSlide(H, set, period, title) {
    return '<section class="slide ex-cover ig">' + Art.bg({ cover: true, solar: true }) + Art.mascot('big') + '<div class="ex-cover-in"><span class="ex-badge">' + esc(set.HospitalName) + '</span><h1>' + esc(Art.nb(title || set.ExecTitle || 'สรุปผลการดำเนินงานด้านสิ่งแวดล้อม')) + '</h1><p class="ex-sub">' + esc(period) + '</p><p class="ig-slogan">' + esc(Art.nb(Art.themes.globe.slogan)) + '</p><p class="ex-by">' + esc(set.OwnerUnit) + '</p><p class="ex-date">ข้อมูล ณ วันที่ ' + U.dateTH(H.nowBkk().iso) + '</p></div></section>';
  }
  function overviewSlide(H, set, list, s, months, period, ps) {
    var pt = ps && ps.total, pc = ps ? list.filter(function (p) { return p.Metric === 'cartridge'; }).reduce(function (a, p) { return a + ps.byProject[p.ProjectKey].q; }, 0) : 0;
    var tot = s.total, c = U.co2(tot.co2), trees = tot.co2 / (set.Co2AbsorbedPerTreeKgYear || 20), cart = list.filter(function (p) { return p.Metric === 'cartridge'; }).reduce(function (a, p) { return a + s.byProject[p.ProjectKey].q; }, 0);
    var tiles = [['🌍', '#10b981', 'ก๊าซเรือนกระจกที่ลดได้', c.t, c.u, tot.co2, pt && pt.co2], ['🌳', '#65a30d', 'เทียบเท่าต้นไม้ดูดซับ', nf(trees, 0), 'ต้น/ปี', trees, pt && pt.co2 / (set.Co2AbsorbedPerTreeKgYear || 20)], ['📄', '#2563eb', 'กระดาษที่ลดได้', nf(tot.sheets), 'แผ่น', tot.sheets, pt && pt.sheets], ['🛢️', '#d97706', 'น้ำมันใช้แล้วที่ส่งต่อ', nf(tot.liters), 'ลิตร', tot.liters, pt && pt.liters], ['🖨️', '#7c3aed', 'ตลับหมึกที่รวบรวม', nf(cart), 'ตลับ', cart, pc], ['💰', '#0891b2', 'มูลค่าที่เกิดขึ้น/ประหยัดได้', nf(tot.baht + tot.saved), 'บาท', tot.baht + tot.saved, pt && pt.baht + pt.saved]]
      .filter(function (x) { return x[5] > 0; }).slice(0, 6);
    var withCo2 = list.filter(function (p) { return s.byProject[p.ProjectKey].co2 > 0; });
    var chart = Charts.bars({ labels: H.mLabels(months), stacked: true, unit: 'kgCO₂e', height: 250, label: 'ก๊าซเรือนกระจกรายเดือน', series: withCo2.map(function (p) { return { name: p.Label, color: p.Color, values: months.map(function (x) { var b = s.byMonth[x.y + '-' + x.m]; return b && b.byProject[p.ProjectKey] ? b.byProject[p.ProjectKey].co2 : 0; }) }; }) });
    var donut = Charts.donut(withCo2.map(function (p) { return { label: p.Label, value: s.byProject[p.ProjectKey].co2, color: p.Color }; }), { big: c.t, small: c.u });
    var gr = Core.goalSummary(list.map(function (p) { return H.goalStats(p, months, s); }));
    return '<section class="slide ex-pg ig">' + Art.bg() + Art.mascot('top') + head('ภาพรวมผลการดำเนินงาน', period + ' · ' + list.length + ' โครงการ' + (gr.due ? ' · ถึงเป้าหมายสะสม ' + gr.met + ' จาก ' + gr.due + ' โครงการ (' + U.pct(gr.pct) + ')' : ''), '#0f766e', '📊') + '<div class="ex-kpis">' + tiles.map(function (x) { return tile(x[0], x[1], x[2], x[3], x[4], ps ? dl(H, x[5], x[6]) : ''); }).join('') + '</div>' + (ps ? '<p class="ex-note ex-cmp">' + esc(H.cmpNote(ps)) + '</p>' : '') +
      '<div class="ex-row"><div class="ex-card ex-grow"><h3>ก๊าซเรือนกระจกที่ลดได้รายเดือน (kgCO₂e)</h3><div class="ex-chart">' + chart + '</div></div><div class="ex-card ex-side"><h3>สัดส่วนตามโครงการ</h3><div class="ex-donut">' + donut + '</div><div class="ex-legend">' + withCo2.map(function (p) { return '<span><i style="background:' + p.Color + '"></i>' + esc(p.Label) + ' ' + (tot.co2 > 0 ? nf(s.byProject[p.ProjectKey].co2 / tot.co2 * 100, 0) + '%' : '') + '</span>'; }).join('') + '</div></div></div></section>';
  }
  function projectSlide(H, set, p, s, months, period, ps) {
    var key = p.ProjectKey, t = s.byProject[key], u = H.unitOf(p), kf = H.keyFigure(p, t), tgt = months.map(function (x) { return H.targetOf(key, [x]); }), tgtSum = tgt.reduce(function (a, b) { return a + b; }, 0);
    var chart = Charts.bars({ labels: H.mLabels(months), unit: u, targetUnit: u, height: 250, label: 'ผลรายเดือน', series: [{ name: p.Label, color: p.Color, values: months.map(function (x) { var b = s.byMonth[x.y + '-' + x.m]; return b && b.byProject[key] ? b.byProject[key].q : 0; }) }], target: tgt });
    var hl = highlights(H, p, t, s), g = H.goalStats(p, months, s), th = Art.theme(key, p.Label, ''), st = g && H.goalSt(g);
    return '<section class="slide ex-pg ig ig-proj" style="--c:' + esc(p.Color) + '">' + Art.bg({ solar: th.art === 'solar' }) + head(p.Label, p.Tagline, p.Color, p.Emoji) +
      '<div class="ex-row ex-top"><div class="ex-card ex-big ig-sum">' + Art.rib('ผลงานเทียบเป้าหมาย') + '<div class="ig-two">' + (g ? Art.ring(g.pct == null ? 0 : g.pct * 100, null, 'ทำได้', g.pct == null ? '–' : U.pct(g.pct)) : '') + '<div><div class="ex-l">' + esc(period) + '</div><div class="ex-v">' + nf(t.q, t.q < 100 && t.q % 1 ? 1 : 0) + '<small>' + esc(u) + '</small></div>' + (kf.sub ? '<div class="ex-l">' + esc(kf.sub.replace(/<[^>]+>/g, '')) + '</div>' : '') + (st ? '<span class="chip ' + st[1] + '">' + st[0].replace(' 🎉', '') + '</span>' : '') + '</div></div>' +
      '<div class="ig-meta"><div>' + (g ? (g.ended ? '' : H.goalRef(g) + ' <b>' + auto(g.targetToDate) + '</b> ' + esc(u) + '<br>') + 'เป้าทั้งช่วง <b>' + auto(g.target) + '</b> ' + esc(u) + ' (ทำได้ ' + U.pct(g.pctYear) + ')' + (g.skipped ? '<br>* คิดเฉพาะเดือนที่ตั้งเป้าไว้' : '') : 'ยังไม่ได้ตั้งเป้าหมายในช่วงนี้') + (ps && dl(H, t.q, ps.byProject[key].q) ? '<br>เทียบช่วงเดียวกันปีก่อน ' + dl(H, t.q, ps.byProject[key].q) : '') + '</div></div></div>' +
      '<div class="ex-card ex-grow">' + Art.rib('ผลรายเดือน' + (tgtSum > 0 ? ' เทียบเป้าหมาย (เส้นประ)' : '') + ' · ' + u) + '<div class="ex-chart">' + chart + '</div></div></div>' +
      '<div class="ex-kpis ex-hl" style="grid-template-columns:repeat(' + hl.length + ',1fr)">' + hl.map(function (x) { return tile(x[0], p.Color, x[1], x[2], x[3]); }).join('') + '</div>' + Art.strip(th) + '</section>';
  }
  function goalsSlide(H, set, list, s, months, period) {
    var gs = list.map(function (p) { return { p: p, g: H.goalStats(p, months, s) }; }).filter(function (x) { return x.g; }); if (!gs.length) return '';
    var r = Core.goalSummary(list.map(function (p) { return H.goalStats(p, months, s); }));
    return '<section class="slide ex-pg ig">' + Art.bg() + head('ความคืบหน้าเทียบเป้าหมาย', period + (r.due ? ' · ถึงเป้าสะสม ' + r.met + ' จาก ' + r.due + ' โครงการ (' + U.pct(r.pct) + ')' : '') + ' · ใกล้เคียง ' + r.near + ' · ต่ำกว่าเป้า ' + r.behind + (r.unset ? ' · ยังไม่ตั้งเป้า ' + r.unset : ''), '#2563eb', '🎯') +
      '<div class="ex-card"><table class="ex-tbl"><thead><tr><th>โครงการ</th><th class="r">ผลจริงสะสม</th><th class="r">เป้าสะสม</th><th style="width:22%">ร้อยละของเป้าสะสม</th><th class="r">เป้าทั้งช่วง</th><th class="r">คาดสิ้นช่วง</th><th>สถานะ</th></tr></thead><tbody>' + gs.map(function (x) {
        var p = x.p, g = x.g, st = H.goalSt(g), u = H.unitOf(p);
        return '<tr><td>' + esc(p.Emoji + ' ' + p.Label) + '</td><td class="r num">' + auto(g.actual) + ' <small>' + esc(u) + '</small></td><td class="r num">' + auto(g.targetToDate) + '</td><td>' + (g.pct == null ? '<small>ยังไม่ถึงกำหนดเป้า</small>' : '<div class="bar" style="--c:' + p.Color + '"><i style="width:' + Math.min(100, g.pct * 100) + '%"></i></div><b>' + U.pct(g.pct, 1) + '</b>' + (g.skipped ? ' *' : '')) + '</td><td class="r num">' + auto(g.target) + ' <small>(' + U.pct(g.pctYear) + ')</small></td><td class="r num">' + auto(g.forecast) + ' <small>(' + U.pct(g.forecastPct) + ')</small></td><td><span class="chip ' + st[1] + '">' + st[0].replace(' 🎉', '') + '</span></td></tr>';
      }).join('') + '</tbody></table></div><p class="ex-note">ร้อยละ = ผลจริงสะสม ÷ ' + H.goalRef(gs[0].g) + ' · คาดการณ์สิ้นช่วง = ผลจริง + อัตราเฉลี่ยรายเดือนที่ผ่านมา × เดือนที่เหลือ' + (gs.some(function (x) { return x.g.skipped; }) ? ' · * คิดเฉพาะเดือนที่ตั้งเป้าไว้' : '') + '</p>' + (gs.length <= 6 ? '<span class="grow"></span>' + Art.strip(Art.themes.globe) : Art.mascot('top')) + '</section>';
  }
  function closingSlide(H, set, note) {
    var url = location.origin + location.pathname + (w.API && w.API.demo && /[?&]demo=1/.test(location.search) ? '?demo=1' : ''), qr = '';
    try { qr = QR.svg(url, { scale: 4 }); } catch (e) { /* */ }
    return '<section class="slide ex-cover ex-end ig">' + Art.bg({ cover: true, solar: true }) + Art.mascot('big') + '<div class="ex-cover-in"><h1>ขอบคุณ</h1><p class="ex-sub">ติดตามผลแบบเรียลไทม์และร่วมบันทึกข้อมูลได้ที่เว็บไซต์</p><div class="ex-qr">' + qr + '</div><p class="ex-url">' + esc(url) + '</p><p class="ex-by">' + esc(set.OwnerUnit) + (set.ContactPhone ? ' · โทร ' + esc(set.ContactPhone) : '') + (set.ContactEmail ? ' · ' + esc(set.ContactEmail) : '') + '</p><p class="ex-note">' + esc(note || 'ตัวเลขก๊าซเรือนกระจกคำนวณจากรายการที่ผู้ดูแลระบบอนุมัติแล้ว × ค่าแปลงที่กำหนดในระบบ (ค่าตั้งต้นจากระบบเดิม ควรตรวจกับ อบก./TGO ก่อนรายงานภายนอก)') + '</p></div></section>';
  }

  /** แท็บสลับรายงานในหน้าสรุปผู้บริหาร: on = 'sum' | 'ini' */
  Exec.tabs = function (on) {
    return '<nav class="ex-tabs no-print" aria-label="เลือกรายงาน">' + [['sum', '#/exec', '📊 ผลงานด้านสิ่งแวดล้อม'], ['ini', '#/exec/initiatives', '📄 ความคืบหน้าโครงการหลัก']].map(function (t) { return '<a href="' + t[1] + '"' + (t[0] === on ? ' class="on" aria-current="page"' : '') + '>' + t[2] + '</a>'; }).join('') + '</nav>';
  };
  /** ประกอบสไลด์เป็นชุด (ใส่เลขหน้า ปุ่มเลื่อน จุดนำทาง) · kind = ชนิดรายงาน ถ้าเปลี่ยนชนิดให้เริ่มที่สไลด์แรก */
  Exec.deck = function (kind, slides, set, tools) {
    if (Exec.kind !== kind) { Exec.kind = kind; Exec.i = 0; }
    Exec.n = slides.length; if (Exec.i >= slides.length) Exec.i = 0;
    slides = slides.map(function (h, i) { return h.replace('<section class="slide', '<section data-i="' + i + '" class="slide' + (i === Exec.i ? ' on' : '')).replace(/<\/section>$/, function () { return '<footer class="ex-foot"><span>' + esc(set.HospitalName) + '</span><span>' + (i + 1) + ' / ' + slides.length + '</span></footer></section>'; }); });
    return '<section class="exec"><div class="exec-bar no-print"><div class="exec-nav"><button type="button" class="btn sm" id="ex-prev" aria-label="สไลด์ก่อนหน้า">◀</button><b id="ex-count"></b><button type="button" class="btn sm" id="ex-next" aria-label="สไลด์ถัดไป">▶</button></div>' + (tools && tools.left || '') +
      '<span class="grow"></span><span class="small muted ex-hint">ใช้ ← → เลื่อนสไลด์ · F เต็มจอ</span><button type="button" class="btn sm" id="ex-full">⛶ เต็มจอ</button>' + (tools && tools.right || '') + '</div>' +
      '<div class="deck-wrap" id="deck-wrap"><div class="deck" id="deck">' + Art.defs() + slides.join('') + '</div></div><div class="exec-dots no-print" id="ex-dots">' + slides.map(function (_, i) { return '<button type="button" data-go="' + i + '" aria-label="ไปสไลด์ ' + (i + 1) + '"></button>'; }).join('') + '</div></section>';
  };
  Exec.parts = { cover: coverSlide, closing: closingSlide, head: head, tile: tile };
  Exec.show = function (root) { show(root, Exec.i); };

  Exec.view = function (H) {
    var set = H.sett(), list = selected(H), period = H.periodLabel(), months = H.monthsOfRange(), s = Core.summarize(H.S.boot.agg, list, set, H.range()), ps = H.prevSum({}, list);
    var slides = [coverSlide(H, set, period), overviewSlide(H, set, list, s, months, period, ps)].concat(list.map(function (p) { return projectSlide(H, set, p, s, months, period, ps); }), [goalsSlide(H, set, list, s, months, period), closingSlide(H, set)]).filter(Boolean);
    return Exec.tabs('sum') + Exec.deck('sum', slides, set, { left: H.periodBar({ cls: 'exec-per' }), right: '<button type="button" class="btn sm primary" id="ex-print">🖨️ พิมพ์ / บันทึก PDF</button>' });
  };

  function show(root, i) {
    Exec.i = Math.max(0, Math.min(Exec.n - 1, i));
    U.$$('.slide', root).forEach(function (el) { el.classList.toggle('on', Number(el.dataset.i) === Exec.i); });
    U.$$('#ex-dots button', root).forEach(function (b, k) { b.classList.toggle('on', k === Exec.i); });
    var c = U.$('#ex-count', root); if (c) c.textContent = (Exec.i + 1) + ' / ' + Exec.n;
  }
  Exec.bind = function (root) {
    show(root, Exec.i);
    if (Exec.root === root) return;   // root (#view) อยู่ถาวร ผูกครั้งเดียวพอ ไม่อย่างนั้นปุ่มจะทำงานซ้ำเมื่อวาดหน้าใหม่
    root.addEventListener('click', function (e) {
      if (!U.$('#deck', root)) return;
      if (e.target.closest('#ex-prev')) show(root, Exec.i - 1); else if (e.target.closest('#ex-next')) show(root, Exec.i + 1);
      else if (e.target.closest('#ex-print')) window.print();
      else if (e.target.closest('#ex-full')) toggleFull(root);
      else { var g = e.target.closest('[data-go]'); if (g) show(root, Number(g.dataset.go)); else if (e.target.closest('.slide') && document.fullscreenElement) show(root, Exec.i + 1); }
    });
    var x0 = null; root.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', function (e) { if (x0 == null || !U.$('#deck', root)) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(root, Exec.i + (dx < 0 ? 1 : -1)); x0 = null; }, { passive: true });
    Exec.root = root;
  };
  function toggleFull(root) {
    var el = U.$('#deck-wrap', root); if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().catch(function () { U.toast('เบราว์เซอร์ไม่อนุญาตให้เต็มจอ', 'err'); });
  }
  document.addEventListener('keydown', function (e) {
    if (!Exec.root || !U.$('#deck', Exec.root) || U.$('#modal-bg') || (e.key === ' ' && /^(BUTTON|A|SUMMARY)$/.test(e.target.tagName || '')) || /INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ''))) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); show(Exec.root, Exec.i + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); show(Exec.root, Exec.i - 1); }
    else if (e.key === 'Home') show(Exec.root, 0); else if (e.key === 'End') show(Exec.root, Exec.n - 1);
    else if (e.key === 'f' || e.key === 'F') toggleFull(Exec.root);
  });
  w.Exec = Exec;
})(window);
