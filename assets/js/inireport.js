/* รายงานความคืบหน้าโครงการหลัก — แท็บหนึ่งในหน้าสรุปผู้บริหาร (#/exec/initiatives, ลิงก์เดิม #/initiatives/report ยังใช้ได้)
   เลือกโครงการ/ช่วงเวลา/รูปแบบ (สไลด์ 16:9 หรือเอกสาร A4) → ดูตัวอย่าง → พิมพ์/PDF หรือ CSV */
(function (w) {
  'use strict';
  var $ = U.$, $$ = U.$$, esc = U.esc, nf = U.n;
  var ST = { ongoing: 'กำลังดำเนินการ', delayed: 'ล่าช้า', done: 'เสร็จสมบูรณ์', planned: 'วางแผน' }, ORDER = ['done', 'ongoing', 'delayed', 'planned'];
  var PUBLIC_LOG_LIMIT = 8;   // เซิร์ฟเวอร์ส่งประวัติให้หน้าสาธารณะไม่เกิน 8 รายการล่าสุดต่อโครงการ (Core.js: bootstrap)
  /** ids = null หมายถึงค่าเริ่มต้น: ทุกโครงการที่ไม่ได้เก็บถาวร */
  var R = { ids: null, preset: 'all', from: '', to: '', detail: true, logs: true, fmt: 'slide' };
  var H = null, root = null;

  function items() { return H.S.boot.initiatives; }
  function archived(i) { return !!Number(i.IsArchived); }
  function isPicked(i) { return R.ids ? R.ids.indexOf(i.InitiativeID) >= 0 : !archived(i); }
  function picked() { return items().filter(isPicked); }
  function day(v) { return String(v || '').slice(0, 10); }

  function setPreset(p) {
    R.preset = p; var now = H.nowBkk(), iso = function (y, m, d) { return new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10); };
    if (p === 'all') { R.from = ''; R.to = ''; }
    else if (p === 'year') { R.from = now.y + '-01-01'; R.to = now.y + '-12-31'; }
    else if (p === 'fiscal') { var fm = Number(H.sett().FiscalStartMonth) || 10, y = now.m >= fm ? now.y : now.y - 1; R.from = iso(y, fm - 1, 1); R.to = iso(y + 1, fm - 1, 0); }
  }
  function periodText() {
    if (!R.from && !R.to) return 'ทุกช่วงเวลา';
    return (R.from ? U.dateTH(R.from) : 'เริ่มต้น') + ' – ' + (R.to ? U.dateTH(R.to) : 'ปัจจุบัน');
  }

  /** สถานะของโครงการ ณ วันสิ้นสุดช่วงรายงาน: ช่วงที่ยังไม่จบใช้ค่าปัจจุบัน ช่วงที่ผ่านไปแล้วใช้ประวัติล่าสุดที่ไม่เกินวันนั้น */
  function snapshot(i) {
    var today = H.nowBkk().iso, all = i.Logs || [], past = R.to && R.to < today, status = i.Status, progress = Number(i.Progress || 0), known = true;
    if (past) {
      var at = all.filter(function (l) { return day(l.LogDate) <= R.to; })[0];
      known = !!at; status = at ? at.Status : ''; progress = at ? Number(at.Progress || 0) : null;
    }
    var base = R.from ? all.filter(function (l) { return day(l.LogDate) < R.from; })[0] : null;
    var logs = all.filter(function (l) { var d = day(l.LogDate); return (!R.from || d >= R.from) && (!R.to || d <= R.to); });
    return {
      plan: known ? U.Ini.plan(i, progress, status, past ? R.to : today) : null,
      i: i, known: known, status: status, progress: progress, logs: logs,
      change: known && base ? progress - Number(base.Progress || 0) : null,
      overdue: known && status !== 'done' && !!day(i.TargetDate) && day(i.TargetDate) < (past ? R.to : today),
      capped: all.length >= PUBLIC_LOG_LIMIT && logs.indexOf(all[all.length - 1]) >= 0
    };
  }

  function badge(x) { return x.known ? '<span class="ir-st st-' + x.status + '">' + esc(ST[x.status] || ST.planned) + '</span>' : '<span class="muted">ไม่มีข้อมูล</span>'; }
  function pct(x) { return x.known ? nf(x.progress) + '%' : '-'; }
  function changeText(x) { return x.change == null ? '-' : (x.change > 0 ? '+' : '') + nf(x.change) + '%'; }
  function bar(x) { return U.Ini.bar(x.progress, x.plan, 'st-' + x.status); }
  function planPct(x) { return x.plan ? U.pct(x.plan.plan / 100) : '-'; }
  function ratioPct(x) { return x.plan && x.plan.ratio != null ? U.pct(x.plan.ratio) : '-'; }
  function pace(rows) { return U.Ini.summary(rows.map(function (x) { return x.plan; })); }
  var NOTE = 'ความคืบหน้า (%): โครงการที่มีตัวชี้วัด = (ค่าที่ทำได้ − ค่าฐาน) ÷ (ค่าเป้าหมาย − ค่าฐาน) · โครงการอื่นผู้ดูแลระบบประเมินจากงานที่แล้วเสร็จ · แผน = สัดส่วนเวลาที่ผ่านไปจากวันเริ่มถึงกำหนดเสร็จ · เทียบแผน = ความคืบหน้า ÷ แผน';

  function sheet() {
    if (R.from && R.to && R.from > R.to) return '<div class="card"><div class="alert bad" role="alert">วันเริ่มต้นต้องไม่อยู่หลังวันสิ้นสุด</div></div>';
    var rows = picked().map(snapshot), set = H.sett();
    if (!rows.length) return '<div class="card center"><p class="muted" style="margin:1.5rem">ยังไม่ได้เลือกโครงการ — ติ๊กเลือกอย่างน้อย 1 โครงการ</p></div>';
    var known = rows.filter(function (x) { return x.known; }), avg = known.length ? known.reduce(function (a, x) { return a + x.progress; }, 0) / known.length : null, cnt = {};
    known.forEach(function (x) { cnt[x.status] = (cnt[x.status] || 0) + 1; });
    var overdue = rows.filter(function (x) { return x.overdue; }).length;
    var tiles = [['โครงการในรายงาน', nf(rows.length)], ['ความคืบหน้าเฉลี่ย', avg == null ? '-' : nf(avg) + '%'], ['เป็นไปตามแผน', pace(rows).due ? U.pct(pace(rows).pct) : '-']].concat(ORDER.map(function (k) { return [ST[k], nf(cnt[k] || 0)]; }));
    var html = '<article class="card ir-sheet"><header class="ir-head"><div class="small">' + esc(set.HospitalName) + '</div><h2>รายงานความคืบหน้าโครงการหลักด้านสิ่งแวดล้อม</h2><div class="small muted">' + esc(set.OwnerUnit) + ' · ช่วงรายงาน: ' + periodText() + ' · ออกรายงานวันที่ ' + U.dateTH(H.nowBkk().iso) + '</div></header>' +
      '<div class="ir-tiles">' + tiles.map(function (t) { return '<div><b class="num">' + t[1] + '</b><span>' + esc(t[0]) + '</span></div>'; }).join('') + '</div>' +
      '<h3>สรุปรายโครงการ</h3><div class="tbl-wrap"><table class="tbl ir-tbl"><thead><tr><th>#</th><th>โครงการ</th><th>กำหนดเสร็จ</th><th>สถานะ</th><th class="r">คืบหน้า</th><th class="r">แผน</th><th class="r">เทียบแผน</th>' + (R.from ? '<th class="r">เปลี่ยนแปลงในช่วง</th>' : '') + '</tr></thead><tbody>' +
      rows.map(function (x, n) { return '<tr><td class="num">' + (n + 1) + '</td><td><b>' + esc(x.i.Name) + '</b><div class="small muted">' + esc([x.i.Category, x.i.Department].filter(Boolean).join(' · ')) + '</div></td><td class="small ir-nw">' + U.dateTH(x.i.TargetDate) + (x.overdue ? '<div class="ir-late">เลยกำหนด</div>' : '') + '</td><td>' + badge(x) + '</td><td class="r num ir-prog"><b>' + pct(x) + '</b>' + (x.known ? bar(x) : '') + '</td><td class="r num">' + planPct(x) + '</td><td class="r num"><b>' + ratioPct(x) + '</b><div>' + U.Ini.chip(x.plan) + '</div></td>' + (R.from ? '<td class="r num">' + changeText(x) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>' +
      (overdue ? '<p class="small ir-late" style="margin:.6rem 0 0">มี ' + overdue + ' โครงการเลยกำหนดเสร็จแล้วแต่ยังไม่เสร็จสมบูรณ์</p>' : '');
    if (R.detail || R.logs) html += '<h3 class="ir-sec">รายละเอียดรายโครงการ</h3>' + rows.map(function (x, n) {
      var i = x.i;
      return '<section class="ir-item"><div class="ir-item-h"><h4>' + (n + 1) + '. ' + esc(i.Name) + '</h4><div>' + badge(x) + (x.known ? ' <b class="num">' + pct(x) + '</b>' : '') + '</div></div>' +
        (R.detail ? '<dl class="kv"><dt>หน่วยงาน</dt><dd>' + esc(i.Department || '-') + '</dd><dt>ระยะเวลา</dt><dd>' + U.dateTH(i.StartDate) + ' – ' + U.dateTH(i.TargetDate) + '</dd>' + (x.known ? '<dt>เทียบแผน</dt><dd>' + esc(U.Ini.planText(x.plan)) + '</dd>' : '') + (U.Ini.isKpi(i) ? '<dt>ตัวชี้วัด (ปัจจุบัน)</dt><dd>' + esc(U.Ini.kpiText(i)) + '</dd>' : '') + (i.Stage ? '<dt>ขั้นตอนปัจจุบัน</dt><dd>' + esc(i.Stage) + '</dd>' : '') + (i.Description ? '<dt>รายละเอียด</dt><dd>' + esc(i.Description) + '</dd>' : '') + '</dl>' : '') +
        (R.logs ? '<div class="ir-logs"><div class="lbl">ความคืบหน้าในช่วงรายงาน</div>' + (x.logs.map(function (l) { return '<div class="ir-log"><span class="small muted ir-nw">' + U.dateTH(day(l.LogDate)) + '</span><b class="num">' + nf(l.Progress) + '%</b><span>' + esc(l.StatusText) + '</span></div>'; }).join('') || '<p class="small muted" style="margin:0">ไม่มีการบันทึกความคืบหน้าในช่วงนี้</p>') + (x.capped ? '<p class="small muted" style="margin:.3rem 0 0">แสดงเฉพาะ ' + PUBLIC_LOG_LIMIT + ' รายการล่าสุดของโครงการ</p>' : '') + '</div>' : '') + '</section>';
    }).join('');
    return html + '<p class="small muted ir-note">' + NOTE + ' · ค่าเฉลี่ยไม่ถ่วงน้ำหนัก' + (known.length < rows.length ? ' และไม่รวมโครงการที่ไม่มีข้อมูล ณ วันสิ้นสุดช่วง' : '') + (R.from ? ' · "เปลี่ยนแปลงในช่วง" เทียบกับบันทึกล่าสุดก่อนวันเริ่มต้น ("-" = ไม่มีบันทึกก่อนหน้า)' : '') + '</p></article>';
  }

  function cut(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; }
  var COLOR = { ongoing: '#2563eb', delayed: '#dc2626', done: '#059669', planned: '#7c8a84' }, TITLE = 'รายงานความคืบหน้าโครงการหลักด้านสิ่งแวดล้อม', PER_SLIDE = 8;

  /** สไลด์อินโฟกราฟิกหนึ่งโครงการ */
  function iniSlide(x, X, Art) {
    var i = x.i, t = Art.theme(i.LinkedKey, i.Name, i.Category), c = t.c, max = R.detail ? 2 : 4, logs = x.logs.slice(0, max), g = x.plan;
    var row = function (label, v, cls) { return '<div class="ig-cmp ' + cls + '"><span>' + label + '</span><div class="bar"><i style="width:' + Math.max(0, Math.min(100, v)) + '%"></i></div><b>' + nf(v) + '%</b></div>'; };
    return '<section class="slide ex-pg ig ig-ini" style="--c:' + c + '">' + Art.bg({ solar: t.art === 'solar' }) + X.head(cut(i.Name, 90), [i.Category, i.Department].filter(Boolean).join(' : '), c, t.e) +
      '<div class="ex-row ex-top"><div class="ex-card ex-big">' + Art.rib('ความคืบหน้า') + Art.ring(x.known ? x.progress : 0, g ? g.plan : null, 'ความคืบหน้า', x.known ? nf(x.progress) + '%' : '–') + '<div class="ig-st">' + badge(x) + (x.overdue ? ' <span class="ir-late">เลยกำหนด</span>' : '') + '</div>' +
      '<div class="ig-meta"><div>' + (g ? 'ตามแผนควรได้ <b>' + planPct(x) + '</b>' + (g.ratio != null ? '<br>ทำได้ <b>' + ratioPct(x) + '</b> ของแผน' : '') + '<br>' : '') + (x.change != null ? 'เปลี่ยนแปลงในช่วง <b>' + changeText(x) + '</b><br>' : '') + 'เริ่ม ' + U.dateTH(i.StartDate) + '<br>กำหนดเสร็จ ' + U.dateTH(i.TargetDate) + '</div></div></div>' +
      '<div class="ex-card ex-grow">' + (R.detail ? Art.rib('รายละเอียด') + (i.Stage ? '<p class="ir-p"><b class="ig-tag">ขั้นตอนปัจจุบัน</b> ' + esc(cut(i.Stage, 90)) + '</p>' : '') + (U.Ini.isKpi(i) ? '<p class="ir-p"><b class="ig-tag">ตัวชี้วัด (ปัจจุบัน)</b> ' + esc(U.Ini.kpiText(i)) + '</p>' : '') + '<p class="ir-p">' + (Art.hot(cut(i.Description, 260)) || '-') + '</p>' : '') +
      (R.logs ? Art.rib('ความคืบหน้าล่าสุดในช่วงรายงาน', R.detail ? 'mid' : '') + (logs.map(function (l) { return '<div class="ig-log"><span class="d">' + U.dateTH(day(l.LogDate)) + '</span><b>' + nf(l.Progress) + '%</b><span class="t">' + Art.hot(cut(l.StatusText, 210)) + '</span></div>'; }).join('') || '<p class="ir-p">ไม่มีการบันทึกความคืบหน้าในช่วงนี้</p>') + (x.logs.length > max ? '<p class="ex-note">แสดง ' + max + ' รายการล่าสุด · ดูเพิ่มในรูปแบบเอกสาร A4</p>' : '') : '') +
      (g && logs.length < 2 ? '<div class="ig-cmps">' + row('ทำได้จริง', x.progress, 'act') + row('ตามแผนเวลา', g.plan, 'pln') + '</div>' : '') + '</div></div>' + Art.strip(t) + '</section>';
  }

  /** สไลด์ 16:9 ใช้ชุดเดียวกับสรุปผู้บริหาร (exec.js) */
  function deck() {
    var X = w.Exec.parts, Art = w.ExArt, set = H.sett(), rows = picked().map(snapshot), known = rows.filter(function (x) { return x.known; }), period = periodText(), out = [X.cover(H, set, 'ช่วงรายงาน: ' + period, TITLE)];
    var mean = function (a) { return a.length ? a.reduce(function (s, x) { return s + x.progress; }, 0) / a.length : 0; }, count = function (k) { return known.filter(function (x) { return x.status === k; }).length; };
    var cats = {}; known.forEach(function (x) { var k = x.i.Category || 'ไม่ระบุหมวด'; (cats[k] = cats[k] || []).push(x); });
    var watch = known.filter(function (x) { return x.status === 'delayed' || x.overdue; });
    out.push('<section class="slide ex-pg ig">' + Art.bg() + Art.mascot('top') + X.head('ภาพรวมความคืบหน้า', period + ' · ' + rows.length + ' โครงการ' + (pace(rows).text ? ' · ' + pace(rows).text : ''), '#0f766e', '📊') + '<div class="ex-kpis">' +
      [['📁', '#0f766e', 'โครงการในรายงาน', nf(rows.length), 'โครงการ'], ['📈', '#0891b2', 'ความคืบหน้าเฉลี่ย', known.length ? nf(mean(known)) : '-', known.length ? '%' : ''], ['✅', COLOR.done, ST.done, nf(count('done')), 'โครงการ'], ['🔄', COLOR.ongoing, ST.ongoing, nf(count('ongoing')), 'โครงการ'], ['⚠️', COLOR.delayed, ST.delayed, nf(count('delayed')), 'โครงการ'], ['🗓️', COLOR.planned, ST.planned, nf(count('planned')), 'โครงการ']].map(function (t) { return X.tile(t[0], t[1], t[2], t[3], t[4]); }).join('') + '</div>' +
      '<div class="ex-row"><div class="ex-card ex-grow"><h3>ความคืบหน้าเฉลี่ยตามหมวด</h3><table class="ex-tbl"><tbody>' + Object.keys(cats).slice(0, 7).map(function (k) { var m = mean(cats[k]); return '<tr><td>' + esc(k) + ' <small>(' + cats[k].length + ')</small></td><td style="width:45%"><div class="bar" style="--c:#0f766e"><i style="width:' + m + '%"></i></div></td><td class="r num"><b>' + nf(m) + '%</b></td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="ex-card ex-grow ir-half"><h3>โครงการที่ต้องติดตาม (ล่าช้า/เลยกำหนด)</h3>' + (watch.length ? '<table class="ex-tbl"><tbody>' + watch.slice(0, 5).map(function (x) { return '<tr><td>' + esc(cut(x.i.Name, 70)) + (x.overdue ? ' <small class="ir-late">เลยกำหนด ' + U.dateTH(x.i.TargetDate) + '</small>' : '') + '</td><td class="r num"><b>' + pct(x) + '</b></td></tr>'; }).join('') + '</tbody></table>' + (watch.length > 5 ? '<p class="ex-note">และอีก ' + (watch.length - 5) + ' โครงการ</p>' : '') : '<p>ไม่มีโครงการที่ล่าช้าหรือเลยกำหนด</p>') + '</div></div></section>');
    for (var k = 0; k < rows.length; k += PER_SLIDE) {
      out.push('<section class="slide ex-pg ig">' + Art.bg() + X.head('สรุปรายโครงการ', period + (rows.length > PER_SLIDE ? ' · หน้า ' + (k / PER_SLIDE + 1) + '/' + Math.ceil(rows.length / PER_SLIDE) : ''), '#2563eb', '📋') + '<div class="ex-card"><table class="ex-tbl"><thead><tr><th>#</th><th>โครงการ</th><th>กำหนดเสร็จ</th><th>สถานะ</th><th style="width:18%">ความคืบหน้า</th><th class="r">แผน</th><th class="r">เทียบแผน</th>' + (R.from ? '<th class="r">เปลี่ยนแปลง</th>' : '') + '</tr></thead><tbody>' +
        rows.slice(k, k + PER_SLIDE).map(function (x, n) { return '<tr><td>' + (k + n + 1) + '</td><td>' + esc(cut(x.i.Name, 75)) + '</td><td class="ir-nw">' + U.dateTH(x.i.TargetDate) + (x.overdue ? ' <small class="ir-late">เลยกำหนด</small>' : '') + '</td><td>' + badge(x) + '</td><td>' + (x.known ? '<div class="bar" style="--c:' + COLOR[x.status] + '"><i style="width:' + x.progress + '%"></i></div>' : '') + '<small>' + pct(x) + '</small></td><td class="r num">' + planPct(x) + '</td><td class="r num"><b>' + ratioPct(x) + '</b></td>' + (R.from ? '<td class="r num">' + changeText(x) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>' + (rows.length - k <= 5 ? '<span class="grow"></span>' + Art.strip(Art.themes.globe) : Art.mascot('top')) + '</section>');
    }
    if (R.detail || R.logs) rows.forEach(function (x) {
      out.push(iniSlide(x, X, Art));
    });

    out.push(X.closing(H, set, NOTE + ' · ค่าเฉลี่ยไม่ถ่วงน้ำหนัก' + (known.length < rows.length ? ' ไม่รวมโครงการที่ไม่มีข้อมูล ณ วันสิ้นสุดช่วง' : '')));
    return w.Exec.deck('ini', out, set);
  }

  function view(h) {
    H = h;
    var opt = function (v, t) { return '<option value="' + v + '"' + (R.preset === v ? ' selected' : '') + '>' + t + '</option>'; };
    return w.Exec.tabs('ini') + '<div class="container"><form class="card form no-print" id="ir-form"><div><div class="toolbar" style="margin-bottom:.6rem"><b>เลือกโครงการ</b><span class="small muted" id="ir-n" aria-live="polite"></span><span class="grow"></span><button type="button" class="btn sm" data-irsel="all">เลือกทั้งหมด</button><button type="button" class="btn sm" data-irsel="ongoing">กำลังดำเนินการ</button><button type="button" class="btn sm" data-irsel="delayed">ล่าช้า</button><button type="button" class="btn sm" data-irsel="done">เสร็จสมบูรณ์</button><button type="button" class="btn sm" data-irsel="none">ล้าง</button></div>' +
      '<div class="checks ir-pick">' + (items().map(function (i) { return '<label><input type="checkbox" name="ini" value="' + esc(i.InitiativeID) + '"' + (isPicked(i) ? ' checked' : '') + '><span>' + esc(i.Name) + (archived(i) ? ' <small class="muted">(เก็บถาวร)</small>' : '') + '</span></label>'; }).join('') || '<span class="muted">ยังไม่มีโครงการหลัก</span>') + '</div></div>' +
      '<div class="row3"><div class="field"><label for="ir-preset">ช่วงเวลา</label><select id="ir-preset">' + opt('all', 'ทุกช่วงเวลา') + opt('year', 'ปีปฏิทินนี้') + opt('fiscal', 'ปีงบประมาณนี้') + opt('custom', 'กำหนดเอง') + '</select></div><div class="field"><label for="ir-from">ตั้งแต่วันที่</label><input type="date" id="ir-from" value="' + R.from + '"></div><div class="field"><label for="ir-to">ถึงวันที่</label><input type="date" id="ir-to" value="' + R.to + '"></div></div>' +
      '<div class="toolbar"><div class="checks" role="radiogroup" aria-label="รูปแบบรายงาน">' + [['slide', '🎞️ สไลด์ 16:9'], ['a4', '📄 เอกสาร A4']].map(function (f) { return '<label><input type="radio" name="ir-fmt" value="' + f[0] + '"' + (R.fmt === f[0] ? ' checked' : '') + '> ' + f[1] + '</label>'; }).join('') + '</div><div class="checks"><label><input type="checkbox" id="ir-detail"' + (R.detail ? ' checked' : '') + '> รายละเอียดโครงการ</label><label><input type="checkbox" id="ir-logs"' + (R.logs ? ' checked' : '') + '> ประวัติความคืบหน้า</label></div><span class="grow"></span><button type="button" class="btn" id="ir-csv">⬇️ ดาวน์โหลด CSV</button><button type="button" class="btn primary" id="ir-print">🖨️ พิมพ์ / บันทึก PDF</button></div></form><div id="ir-out" style="margin-top:1.1rem"></div></div>';
  }

  function draw() {
    var n = picked().length, bad = !n || (R.from && R.to && R.from > R.to);
    $('#ir-out').innerHTML = !bad && R.fmt === 'slide' ? deck() : sheet(); if ($('#deck')) w.Exec.show(root); $('#ir-n').textContent = 'เลือกแล้ว ' + n + ' จาก ' + items().length + ' โครงการ';
    $('#ir-csv').disabled = $('#ir-print').disabled = !!bad;
  }
  function fileName() { return 'รายงานความคืบหน้าโครงการหลัก_' + H.nowBkk().iso; }

  function bind(v) {
    root = v;
    var form = $('#ir-form');
    form.onsubmit = function (e) { e.preventDefault(); };
    form.onchange = function (e) {
      var t = e.target;
      if (t.name === 'ini') R.ids = $$('input[name=ini]:checked', form).map(function (x) { return x.value; });
      else if (t.id === 'ir-preset') { setPreset(t.value); $('#ir-from').value = R.from; $('#ir-to').value = R.to; }
      else if (t.id === 'ir-from' || t.id === 'ir-to') { R.from = $('#ir-from').value; R.to = $('#ir-to').value; R.preset = 'custom'; $('#ir-preset').value = 'custom'; }
      else if (t.name === 'ir-fmt') R.fmt = t.value; else if (t.id === 'ir-detail') R.detail = t.checked; else if (t.id === 'ir-logs') R.logs = t.checked;
      draw();
    };
    form.onclick = function (e) {
      var b = e.target.closest('[data-irsel]'); if (!b) return; var k = b.dataset.irsel;
      R.ids = items().filter(function (i) { return k === 'none' ? false : !archived(i) && (k === 'all' || i.Status === k); }).map(function (i) { return i.InitiativeID; });
      $$('input[name=ini]', form).forEach(function (x) { x.checked = R.ids.indexOf(x.value) >= 0; }); draw();
    };
    $('#ir-print').onclick = function () {   // ชื่อหน้าเว็บ = ชื่อไฟล์ PDF ที่เบราว์เซอร์เสนอ
      var old = document.title, back = function () { document.title = old; w.removeEventListener('afterprint', back); };
      w.addEventListener('afterprint', back); document.title = fileName(); w.print();
    };
    $('#ir-csv').onclick = function () {
      var head = ['ลำดับ', 'โครงการ', 'หมวด', 'หน่วยงาน', 'วันเริ่ม', 'กำหนดเสร็จ', 'เลยกำหนด', 'สถานะ', 'ความคืบหน้า (%)', 'เปลี่ยนแปลงในช่วง (จุด %)'];
      if (R.detail) head.push('ขั้นตอนปัจจุบัน', 'รายละเอียด'); if (R.logs) head.push('ประวัติความคืบหน้าในช่วง');
      var rows = picked().map(snapshot).map(function (x, n) {
        var i = x.i, r = [n + 1, i.Name, i.Category, i.Department, day(i.StartDate), day(i.TargetDate), x.overdue ? 'ใช่' : '', x.known ? ST[x.status] || ST.planned : 'ไม่มีข้อมูล', x.known ? x.progress : '', x.change == null ? '' : x.change];
        if (R.detail) r.push(i.Stage, i.Description);
        if (R.logs) r.push(x.logs.map(function (l) { return day(l.LogDate) + ' (' + Number(l.Progress || 0) + '%) ' + l.StatusText; }).join('\n'));
        return r;
      });
      U.csv(fileName() + '.csv', [['รายงานความคืบหน้าโครงการหลัก', 'ช่วงรายงาน: ' + periodText()], head].concat(rows));
    };
    draw(); w.Exec.bind(root);
  }

  /* ปุ่มออกรายงานจากหน้าโครงการหลัก: ส่งรายการที่เลือกไว้มาด้วย (รหัสคั่นด้วย ,) */
  document.addEventListener('click', function (e) { var a = e.target.closest('[data-irpick]'); if (a) { R.ids = a.dataset.irpick.split(',').filter(Boolean); U.closeModal(); } });

  w.IniReport = { view: view, bind: bind };
})(window);
