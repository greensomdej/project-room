/* หน้าผู้ดูแลระบบ: อนุมัติ/บันทึก/แก้ไขข้อมูล, โครงการ, เป้าหมาย, ตั้งค่า GHG, สมาชิก, หน่วยงาน, ผู้ดูแล, บันทึกกิจกรรม */
(function (w) {
  'use strict';
  var $ = U.$, $$ = U.$$, esc = U.esc, nf = U.n, auto = U.auto;
  var A = { user: null, ov: null, ovAt: 0, rf: { status: 'pending', project: '', group: '', q: '', page: 1 }, view: null, parts: [], q: {}, tab: {} };
  var RANK = { viewer: 1, editor: 2, owner: 3 }, ROLE_TH = { owner: 'เจ้าของระบบ', editor: 'ผู้ดูแล (แก้ไขได้)', viewer: 'ผู้ดูแล (ดูอย่างเดียว)' };
  var REC_ST = { pending: ['รออนุมัติ', 'warn'], approved: ['อนุมัติแล้ว', 'ok'], rejected: ['ไม่อนุมัติ', 'bad'] };
  var can = function (r) { return A.user && RANK[A.user.role] >= RANK[r]; };
  var chk = function (f, n) { var e = f.elements[n]; return e && e.checked ? 1 : 0; };
  var formData = function (f) { return Object.fromEntries(new FormData(f).entries()); };
  var projects = function () { return A.ov ? A.ov.projects : []; };
  var proj = function (k) { return projects().filter(function (p) { return p.ProjectKey === k; })[0]; };
  var chip = function (st, map) { var m = (map || REC_ST)[st] || [st, '']; return '<span class="chip ' + m[1] + '">' + m[0] + '</span>'; };
  var GL = Core.GROUP_LABEL;
  function fld(label, name, val, attrs, extra) { return '<div class="field"><label for="f-' + name + '">' + label + '</label><input id="f-' + name + '" name="' + name + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '>' + (extra || '') + '</div>'; }
  function sel(label, name, val, opts, attrs) { return '<div class="field"><label for="f-' + name + '">' + label + '</label><select id="f-' + name + '" name="' + name + '" ' + (attrs || '') + '>' + opts.map(function (o) { o = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div>'; }
  function table(heads, rows, empty) { return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + heads.map(function (h) { return '<th' + (h && h.charAt(0) === '>' ? ' class="r"' : '') + '>' + esc(h && h.charAt(0) === '>' ? h.slice(1) : h) + '</th>'; }).join('') + '</tr></thead><tbody>' + (rows.join('') || '<tr><td colspan="' + heads.length + '" class="center muted" style="padding:2rem">' + (empty || 'ไม่มีข้อมูล') + '</td></tr>') + '</tbody></table></div>'; }
  function ico(n) { return { exec: '🎞️', dashboard: '📊', approvals: '✅', requests: '🧴', sales: '💰', share: '📦', batches: '🧪', grid: '🧮', records: '🗂️', members: '👥', projects: '🌿', initiatives: '📌', departments: '🏥', settings: '⚙️', admins: '🔐', audit: '🧾', inquiries: '💬' }[n] || '•'; }
  function fail(e) { U.toast(e.message || 'ทำรายการไม่สำเร็จ', 'err'); }
  function call(a, p) { return API.call(a, p); }
  function modalForm(title, body, onSubmit, opt) {
    var m = U.modal('<div class="modal-h"><h3>' + title + '</h3><button class="icon-btn" type="button" data-close aria-label="ปิด">✕</button></div><form id="mf" class="form" novalidate>' + body + '<div id="mf-msg"></div><div class="toolbar" style="justify-content:flex-end"><button class="btn" type="button" data-close>ยกเลิก</button><button class="btn primary" type="submit">' + ((opt && opt.ok) || 'บันทึก') + '</button></div></form>', opt);
    m.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) U.closeModal(); });
    $('#mf', m).onsubmit = function (e) { e.preventDefault(); var b = $('button[type=submit]', m); b.disabled = true; Promise.resolve(onSubmit(e.target)).then(function () { U.closeModal(); }).catch(function (er) { $('#mf-msg').innerHTML = '<div class="alert bad" role="alert">' + esc(er.message) + '</div>'; b.disabled = false; }); };
    return m;
  }

  /* ----------------------------- เข้าสู่ระบบ ----------------------------- */
  function loginView() {
    var demo = API.demo ? '<div class="alert info small" style="margin-bottom:1rem">โหมดสาธิต — ผู้ใช้ <b>' + esc(APP_CONFIG.DEMO_ADMIN.username) + '</b> รหัสผ่าน <b>' + esc(APP_CONFIG.DEMO_ADMIN.password) + '</b></div>' : '';
    A.view.innerHTML = '<div class="login-wrap"><div class="login-card"><div style="text-align:center;margin-bottom:1rem"><div class="brand-mark" style="margin:0 auto .6rem;width:56px;height:56px">' + leaf(30) + '</div><h2 style="margin:0">เข้าสู่ระบบผู้ดูแล</h2><p class="muted small">ระบบติดตามโครงการสิ่งแวดล้อม</p></div>' + demo + '<form id="lf" class="form"><div class="field"><label for="lu">ชื่อผู้ใช้</label><input id="lu" name="username" autocomplete="username" autocapitalize="none" required></div><div class="field"><label for="lp">รหัสผ่าน</label><input id="lp" name="password" type="password" autocomplete="current-password" required></div><div id="l-msg"></div><button class="btn primary lg" type="submit">เข้าสู่ระบบ</button><a class="small center" href="#/">← กลับหน้าเว็บไซต์</a></form></div></div>';
    $('#lf').onsubmit = function (e) {
      e.preventDefault(); var b = $('button', e.target); b.disabled = true;
      call('login', formData(e.target)).then(function (r) { API.token = r.token; A.user = r.user; A.ov = null; U.toast('ยินดีต้อนรับ ' + r.user.name); location.hash = '#/admin/dashboard'; render(A.view, ['dashboard'], {}); })
        .catch(function (er) { $('#l-msg').innerHTML = '<div class="alert bad" role="alert">' + esc(er.message) + '</div>'; b.disabled = false; });
    };
  }
  function leaf(s) { return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>'; }

  /* ----------------------------- โครงหลัก ----------------------------- */
  function render(view, parts, q, appState) {
    A.view = view; A.parts = parts; A.q = q || {}; if (appState) A.app = appState;
    if (!API.token) { A.user = null; return loginView(); }
    if (!A.user) { call('me').then(function (u) { A.user = { username: u.u, name: u.name, role: u.role }; render(view, parts, q); }).catch(function () { API.token = ''; loginView(); }); view.innerHTML = '<div class="login-wrap"><div class="skeleton" style="width:300px"></div></div>'; return; }
    var page = parts[0] || 'dashboard';
    ensureOverview(false).then(function () { shell(page); }).catch(function (e) { if (e.code !== 'auth') { view.innerHTML = '<div class="container section"><div class="alert bad">' + esc(e.message) + '</div></div>'; } });
  }
  function ensureOverview(force) {
    if (!force && A.ov && Date.now() - A.ovAt < 20000) return Promise.resolve(A.ov);
    return call('adminOverview').then(function (o) { A.ov = o; A.ovAt = Date.now(); return o; });
  }
  var NAVS = [['ภาพรวม', [['dashboard', 'ภาพรวม']]], ['งานประจำ', [['approvals', 'รออนุมัติ'], ['requests', 'คำขอรับผลิตภัณฑ์ / เบิกของ'], ['sales', 'รอบจำหน่าย / ส่งมอบ'], ['share', 'คลังแบ่งปัน'], ['batches', 'รอบหมัก EM / ปุ๋ย'], ['grid', 'กรอกตารางรายเดือน'], ['records', 'ข้อมูลที่บันทึก'], ['members', 'สมาชิก (ประชาชน/บริษัท)'], ['inquiries', 'ข้อความสอบถาม']]], ['จัดการโครงการ', [['exec', 'สรุปผู้บริหาร (สไลด์ 16:9)'], ['projects', 'โครงการย่อย & เป้าหมาย'], ['initiatives', 'โครงการหลัก (ติดตาม)'], ['departments', 'หน่วยงาน & PIN']]], ['ระบบ', [['settings', 'ค่า GHG & ตั้งค่า'], ['admins', 'ผู้ดูแลระบบ'], ['audit', 'บันทึกกิจกรรม']]]];
  var TITLES = { exec: 'สรุปผู้บริหาร (สไลด์ 16:9)', dashboard: 'ภาพรวมระบบ', approvals: 'รออนุมัติ', requests: 'คำขอรับผลิตภัณฑ์ / เบิกของแบ่งปัน', sales: 'รอบจำหน่าย / ส่งมอบ', share: 'คลังแบ่งปัน', batches: 'รอบหมัก EM / ปุ๋ยหมัก', grid: 'กรอกตาราง หน่วยงาน × เดือน', records: 'ข้อมูลที่บันทึก', members: 'สมาชิก', inquiries: 'ข้อความสอบถาม', projects: 'โครงการย่อย & เป้าหมาย', initiatives: 'โครงการหลัก (ติดตามความก้าวหน้า)', departments: 'หน่วยงาน & PIN', settings: 'ค่า GHG & การตั้งค่า', admins: 'ผู้ดูแลระบบ', audit: 'บันทึกกิจกรรม' };
  /* ----------------------------- ช่วงเวลา (ใช้ตัวเลือกเดียวกับหน้าเว็บ ค่าเริ่มต้นของตารางคือทุกช่วงเวลา) ----------------------------- */
  function rg() { return App.H.listRange(); }
  function perBar() { return App.H.periodBar({ list: true, cls: 'no-print' }); }
  function inPer(date) { var r = rg(), v = Core.ymOf(date); return !r || (v >= r.from && v <= r.to); }
  /** พารามิเตอร์ช่วงเดือนที่ส่งให้เซิร์ฟเวอร์ */
  function perArg(o) { var r = rg(); return r ? Object.assign(o, { from: r.from, to: r.to }) : o; }
  function perName() { return rg() ? App.H.periodLabel() : 'ทุกช่วงเวลา'; }
  /** เตือนว่ามีงานค้างนอกช่วงที่กรอง และเตือนเมื่อเซิร์ฟเวอร์รุ่นเดิมยังกรองช่วงเดือนไม่ได้ */
  function perNote(pending, needServer) {
    if (!rg()) return '';
    return (needServer && !A.app.boot.logLimit ? '<div class="alert warn small" style="margin-top:.8rem">เซิร์ฟเวอร์ยังเป็นรุ่นเดิม จึงยังกรองตารางนี้ตามช่วงเดือนไม่ได้ — อัปเดตไฟล์ Core ใน Apps Script แล้ว Deploy เวอร์ชันใหม่</div>' : '') +
      (pending ? '<div class="small muted" style="margin-top:.6rem">⏳ รออนุมัติ/พิจารณาทั้งระบบ ' + nf(pending) + ' รายการ (ทุกช่วงเวลา) — ตารางนี้แสดงเฉพาะ ' + perName() + '</div>' : '');
  }
  function shell(page) {
    if (page !== 'records') A.qh = null;
    var pend = A.ov.pending, badge = { approvals: pend.records, requests: pend.requests, members: pend.members, inquiries: pend.inquiries };
    var side = NAVS.map(function (g) { return '<div class="grp">' + g[0] + '</div>' + g[1].filter(function (n) { return n[0] !== 'admins' || can('owner'); }).map(function (n) { return '<a href="#/admin/' + n[0] + '" class="' + (page === n[0] ? 'active' : '') + '">' + ico(n[0]) + ' ' + n[1] + (badge[n[0]] ? '<span class="cnt">' + badge[n[0]] + '</span>' : '') + '</a>'; }).join(''); }).join('');
    A.view.innerHTML = '<div class="adm"><aside class="adm-side" id="adm-side"><div class="brand"><span class="brand-mark">' + leaf(22) + '</span><span>ผู้ดูแลระบบ<small>' + esc(A.app.boot.settings.HospitalName) + '</small></span></div>' + side +
      '<div class="grp">บัญชี</div><div style="padding:.3rem .8rem;font-size:.85rem"><b style="color:#fff">' + esc(A.user.name) + '</b><br>' + ROLE_TH[A.user.role] + '</div><a href="#/" >🌐 ดูเว็บไซต์</a><a href="#" data-act="pw">🔑 เปลี่ยนรหัสผ่าน</a><a href="#" data-act="logout">🚪 ออกจากระบบ</a></aside>' +
      '<main class="adm-main"><div class="adm-top"><button class="icon-btn side-toggle" data-act="side" aria-label="เมนู">☰</button><h1>' + TITLES[page] + '</h1><div class="toolbar" id="adm-actions"></div></div>' + (API.demo ? '<div class="alert warn small" style="margin-bottom:1rem">โหมดสาธิต: ข้อมูลอยู่ในเบราว์เซอร์นี้เท่านั้น · <a href="#" id="demo-reset">ล้างและเริ่มข้อมูลตัวอย่างใหม่</a></div>' : '') + '<div id="adm-body"><div class="skeleton" style="height:260px"></div></div></main></div>';
    var fn = PAGES[page] || PAGES.dashboard; fn();
  }
  function refresh(force) { return ensureOverview(force !== false).then(function () { render(A.view, A.parts, A.q); }); }
  function body() { return $('#adm-body'); }
  function actions(html) { $('#adm-actions').innerHTML = html; }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]'); if (!a || !A.view || !$('.adm')) return;
    if (a.dataset.act === 'logout') { e.preventDefault(); call('logout').finally(function () { API.token = ''; A.user = null; A.ov = null; location.hash = '#/admin'; render(A.view, [], {}); }); }
    else if (a.dataset.act === 'side') $('#adm-side').classList.toggle('open');
    else if (a.dataset.act === 'pw') { e.preventDefault(); pwModal(); }
  });
  function pwModal() {
    modalForm('เปลี่ยนรหัสผ่าน', fld('รหัสผ่านปัจจุบัน', 'current', '', 'type="password" autocomplete="current-password"') + fld('รหัสผ่านใหม่', 'next', '', 'type="password" autocomplete="new-password"', '<div class="hint">อย่างน้อย 8 ตัว มีทั้งตัวอักษรและตัวเลข</div>'), function (f) { return call('changePassword', formData(f)).then(function () { U.toast('เปลี่ยนรหัสผ่านแล้ว'); }); });
  }

  /* ----------------------------- ภาพรวม ----------------------------- */
  var PAGES = {};
  PAGES.dashboard = function () {
    var o = A.ov, set = o.settings, H = App.H, pl = H.periodLabel(), months = H.monthsOfRange(), ps = H.prevSum({}, o.projects);
    var s = Core.summarize(o.agg, o.projects, set, H.range()), c = U.co2(s.total.co2), mn = function (i) { return Trace.month(months[i].y, months[i].m); };
    var withCo2 = o.projects.filter(function (p) { return s.byProject[p.ProjectKey].co2 > 0; });
    var chart = Charts.bars({ labels: H.mLabels(months), stacked: true, unit: 'kgCO₂e', src: function (i) { return U.Src.add(function () { return Trace.co2Spec({ title: 'ก๊าซเรือนกระจกที่ลดได้ · ' + mn(i), bucket: Trace.mb(s, months[i].y, months[i].m), projects: o.projects, set: set, period: mn(i) }); }); }, series: withCo2.map(function (p) { return { name: p.Label, color: p.Color, values: months.map(function (x) { var b = s.byMonth[x.y + '-' + x.m]; return b && b.byProject[p.ProjectKey] ? b.byProject[p.ProjectKey].co2 : 0; }) }; }), height: 240 });
    var latest = o.latestPending.map(function (x) { var p = proj(x.ProjectKey) || {}; return '<tr><td>' + esc((p.Emoji || '') + ' ' + (p.Label || x.ProjectKey)) + '</td><td>' + esc(x.SubmitterName || '-') + '<div class="small muted">' + GL[x.SubmitterType] + '</div></td><td class="r num">' + auto(x.Qty) + ' ' + esc(x.Unit) + '</td><td class="r"><button class="btn sm primary" data-q="approved" data-id="' + x.RecordID + '">อนุมัติ</button></td></tr>'; });
    var TS = { 'ข้อมูลรออนุมัติ': 'นับรายการข้อมูลโครงการที่ส่งเข้ามาและสถานะ "รออนุมัติ" ทุกโครงการ', 'ใบสมัครสมาชิกรอตรวจ': 'นับใบสมัครของประชาชน/บริษัทที่สถานะ "รอตรวจ"', 'คำขอรับผลิตภัณฑ์รอพิจารณา': 'นับคำขอรับน้ำยา EM/ปุ๋ยหมัก/เบิกของแบ่งปันที่สถานะ "รอพิจารณา"', 'ข้อความรอตอบ': 'นับข้อความจากหน้าติดต่อที่ยังไม่ถูกทำเครื่องหมายว่าตอบแล้ว', 'รายการข้อมูลทั้งหมด': 'นับทุกรายการข้อมูลโครงการในระบบ ทุกสถานะ (รออนุมัติ อนุมัติ ปฏิเสธ) ทุกปี' };
    var tile = function (l, v, ic, href, color) { return '<a class="kpi tilt"' + U.Src.attr(function () { return { title: l, value: String(v), steps: [TS[l] || '', 'กดตามปกติ (ปิดโหมดที่มาตัวเลข) เพื่อไปหน้ารายการ'], link: [href, 'ไปที่รายการ'] }; }) + ' href="' + href + '" style="--c:' + color + ';color:inherit"><div class="ico">' + ic + '</div><div class="v">' + v + '</div><div class="l">' + l + '</div></a>'; };
    var alerts = (o.alerts || []).map(function (a) { return '<div class="alert warn" style="margin-bottom:.8rem">⚠️ <b>' + esc(a.label) + '</b> — ' + esc(a.text) + ' · <a href="#/admin/sales">บันทึกรอบส่ง</a></div>'; }).join('');
    var gm = months, now = U.todayBkk(), goals = o.projects.filter(function (p) { return Core.truthy(p.Visible); }).map(function (p) { return { p: p, g: goalOf(p, s, gm, now) }; });
    var bad = goals.filter(function (x) { return x.g && x.g.status === 'behind'; }), unset = goals.filter(function (x) { return !x.g; });
    var iniBad = (A.app.boot.initiatives || []).filter(function (i) { var g = !Number(i.IsArchived) && U.Ini.plan(i); return g && g.status === 'behind'; });
    if (bad.length) alerts += '<div class="alert bad" style="margin-bottom:.8rem">📉 <b>ต่ำกว่าเป้าสะสม ' + bad.length + ' โครงการ</b> (' + pl + '): ' + bad.map(function (x) { return esc(x.p.Label) + ' (' + U.pct(x.g.pct) + ')'; }).join(', ') + '</div>';
    if (iniBad.length) alerts += '<div class="alert warn" style="margin-bottom:.8rem">📌 <b>โครงการหลักช้ากว่าแผน ณ วันนี้ ' + iniBad.length + ' โครงการ</b> · <a href="#/admin/initiatives">ดูรายการ</a></div>';
    if (unset.length) alerts += '<div class="alert info" style="margin-bottom:.8rem">🎯 <b>ยังไม่ตั้งเป้าในช่วง ' + pl + ':</b> ' + unset.map(function (x) { return esc(x.p.Label); }).join(', ') + ' · <a href="#/admin/projects?tab=all">ตั้งเป้าหมาย</a></div>';
    var gr = Core.goalSummary(goals.map(function (x) { return x.g; })), goalRows = goals.slice().sort(function (a, b) { return (a.g && a.g.pct != null ? a.g.pct : 1e9) - (b.g && b.g.pct != null ? b.g.pct : 1e9); }).map(function (x) {
      var p = x.p, g = x.g, u = esc(Core.primaryUnit(p)), nm = '<td><a href="#/project/' + p.ProjectKey + '">' + esc(p.Emoji + ' ' + p.Label) + '</a></td>'; if (!g) return '<tr>' + nm + '<td class="r num">' + auto(s.byProject[p.ProjectKey].q) + ' <small class="muted">' + u + '</small></td><td colspan="4" class="small muted">ยังไม่ได้ตั้งเป้าหมาย</td></tr>';
      var st = App.H.goalSt(g);
      return '<tr>' + nm + '<td class="r num">' + auto(g.actual) + ' <small class="muted">' + u + '</small></td><td class="r num">' + auto(g.targetToDate) + '</td><td style="min-width:140px">' + (g.pct == null ? '<span class="small muted">ยังไม่ถึงกำหนด</span>' : '<div class="bar" style="--c:' + esc(p.Color) + '"><i style="width:' + Math.min(100, g.pct * 100) + '%"></i></div><b class="small num">' + U.pct(g.pct, 1) + '</b>' + (g.skipped ? '<div class="small muted">⚠️ ' + App.H.skipNote(g) + '</div>' : '')) + '</td><td class="r num">' + auto(g.target) + ' <small class="muted">(' + U.pct(g.pctYear) + ')</small></td><td><span class="chip ' + st[1] + '">' + st[0] + '</span></td></tr>';
    });
    var goalCard = '<div class="card" style="margin-top:1.1rem"><div class="toolbar"><h3 style="margin:0">ร้อยละเทียบเป้าหมายสะสม · ' + pl + (gr.due ? ' — ถึงเป้า ' + gr.met + ' จาก ' + gr.due + ' โครงการ (' + U.pct(gr.pct) + ')' : '') + '</h3><span class="grow"></span><a class="btn sm" href="#/admin/projects?tab=all">🎯 ตั้งเป้าหมาย</a></div>' + table(['โครงการ', '>ผลจริงสะสม', '>' + ((goals.filter(function (x) { return x.g; })[0] || {}).g ? H.goalRef(goals.filter(function (x) { return x.g; })[0].g) : 'เป้าสะสม'), 'ร้อยละ', '>เป้าทั้งช่วง', 'สถานะ'], goalRows) + '</div>';
    body().innerHTML = '<div class="card" style="margin-bottom:1rem">' + H.periodBar() + '<div class="small muted" style="margin-top:.5rem">มีผลกับกราฟและตารางเป้าหมาย · จำนวนงานรอดำเนินการเป็นยอดปัจจุบันเสมอ</div></div>' + alerts + '<div class="grid g4" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">' + tile('ข้อมูลรออนุมัติ', o.pending.records, '⏳', '#/admin/approvals', '#f59e0b') + tile('ใบสมัครสมาชิกรอตรวจ', o.pending.members, '👥', '#/admin/members', '#2563eb') + tile('คำขอรับผลิตภัณฑ์รอพิจารณา', o.pending.requests, '🧴', '#/admin/requests', '#0d9488') + tile('ข้อความรอตอบ', o.pending.inquiries, '💬', '#/admin/inquiries', '#7c3aed') + tile('รายการข้อมูลทั้งหมด', nf(o.totalRecords), '🗂️', '#/admin/records?status=', '#10b981') + '</div>' + goalCard +
      '<div class="grid g-split" style="margin-top:1.1rem"><div class="card"><h3 style="margin-bottom:.2rem">ก๊าซเรือนกระจกที่ลดได้ — รวม <b>' + c.t + ' ' + c.u + '</b></h3><div class="small muted">' + pl + '</div>' + H.deltaLine(s.total.co2, ps, function (x) { return x.total.co2; }) + (ps ? '<div class="small muted">' + H.cmpNote(ps) + '</div>' : '') + chart + '</div><div class="card"><h3>รออนุมัติล่าสุด</h3>' + table(['โครงการ', 'ผู้ส่ง', '>ปริมาณ', ''], latest, 'ไม่มีรายการรออนุมัติ 🎉') + '</div></div>' +
      '<div class="card" style="margin-top:1.1rem"><h3>กิจกรรมล่าสุดในระบบ</h3>' + table(['เวลา', 'ผู้ใช้', 'การกระทำ', 'รายละเอียด'], o.audit.map(function (a) { return '<tr><td class="small">' + U.dt(a.Time) + '</td><td>' + esc(a.Actor) + '</td><td><code>' + esc(a.Action) + '</code></td><td class="small">' + esc(a.Target) + ' ' + esc(a.Detail) + '</td></tr>'; })) + '</div>';
    body().onclick = function (e) { var b = e.target.closest('[data-q]'); if (!b || !can('editor')) return; call('reviewRecords', { ids: [b.dataset.id], decision: b.dataset.q }).then(function () { U.toast('อนุมัติแล้ว'); App.refreshData().then(function () { refresh(); }); }).catch(fail); };
    if (!can('editor')) $$('[data-q]').forEach(function (b) { b.remove(); });
  };

  /* ----------------------------- ข้อมูลที่บันทึก / รออนุมัติ ----------------------------- */
  PAGES.approvals = function () { A.rf.status = 'pending'; A.rf.page = 1; recordsPage(true); };
  PAGES.records = function () { if (A.q.status != null && A.qh !== location.hash) A.rf.status = A.q.status; A.qh = location.hash; recordsPage(false); };
  function recordsPage(approvals) {
    var f = A.rf, ed = can('editor'), rk = JSON.stringify(rg()); if (f.rk !== rk) { f.rk = rk; f.page = 1; }
    actions((ed ? '<button class="btn primary" id="r-add">＋ เพิ่มข้อมูล</button>' : '') + '<button class="btn" id="r-csv">⬇️ ส่งออก CSV</button>');
    body().innerHTML = '<div class="card"><div class="toolbar" id="r-filters">' +
      (approvals ? '' : '<select class="input" id="rf-status" style="width:auto"><option value="">ทุกสถานะ</option>' + Object.keys(REC_ST).map(function (k) { return '<option value="' + k + '"' + (f.status === k ? ' selected' : '') + '>' + REC_ST[k][0] + '</option>'; }).join('') + '</select>') +
      '<select class="input" id="rf-project" style="width:auto"><option value="">ทุกโครงการ</option>' + projects().map(function (p) { return '<option value="' + p.ProjectKey + '"' + (f.project === p.ProjectKey ? ' selected' : '') + '>' + esc(p.Label) + '</option>'; }).join('') + '</select>' +
      '<select class="input" id="rf-group" style="width:auto"><option value="">ทุกกลุ่ม</option>' + Core.GROUPS.map(function (g) { return '<option value="' + g + '"' + (f.group === g ? ' selected' : '') + '>' + GL[g] + '</option>'; }).join('') + '</select>' +
      '<input class="input grow" id="rf-q" placeholder="ค้นหา ชื่อ/หน่วยงาน/รหัส/หมายเหตุ" value="' + esc(f.q) + '"></div><div style="margin-top:.6rem">' + perBar() + '</div>' + perNote(approvals ? A.ov.pending.records : 0, true) + '</div>' +
      (ed ? '<div class="toolbar no-print" id="r-bulk" style="margin:.8rem 0"><span class="small muted" id="r-sel">เลือก 0 รายการ</span><button class="btn sm primary" data-bulk="approved">✓ อนุมัติ</button><button class="btn sm" data-bulk="rejected">✕ ไม่อนุมัติ</button><button class="btn sm danger" data-bulk="delete">🗑 ลบ</button></div>' : '<div style="height:.8rem"></div>') + '<div id="r-table"><div class="skeleton"></div></div>';
    var load = function () {
      call('listRecords', perArg({ project: f.project, status: f.status, group: f.group, q: f.q, page: f.page, pageSize: 40 })).then(function (r) {
        var pages = Math.max(1, Math.ceil(r.total / 40));
        $('#r-table').innerHTML = '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + (ed ? '<th><input type="checkbox" id="r-all" aria-label="เลือกทั้งหมด"></th>' : '') + '<th>ส่งเมื่อ</th><th>โครงการ</th><th>ช่วงเวลา</th><th>ผู้ส่ง</th><th class="r">ปริมาณ</th><th class="r">มูลค่า</th><th>สถานะ</th><th></th></tr></thead><tbody>' +
          (r.rows.map(function (x) {
            var p = proj(x.ProjectKey) || { Label: x.ProjectKey, Emoji: '' };
            return '<tr>' + (ed ? '<td><input type="checkbox" class="r-chk" value="' + x.RecordID + '"></td>' : '') + '<td class="small">' + U.dt(x.CreatedAt) + '<div class="muted">' + esc(x.RecordID) + '</div></td><td>' + esc(p.Emoji + ' ' + p.Label) + (x.Kind === 'revenue' ? ' <span class="chip info">รายได้</span>' : x.Kind === 'issue' ? ' <span class="chip warn">รับแกลลอนเปล่า</span>' : x.Kind === 'offer' ? ' <span class="chip">ข้อเสนอแบ่งปัน</span>' : '') + (x.Category ? '<div class="small muted">' + esc(x.Category) + '</div>' : '') + '</td><td class="small">' + U.dateTH(x.Date) + '</td><td>' + esc(x.SubmitterName || '-') + '<div class="small muted">' + GL[x.SubmitterType] + (x.DeptName && x.DeptName !== x.SubmitterName ? ' · ' + esc(x.DeptName) : '') + '</div></td><td class="r num">' + (x.Kind === 'revenue' ? '' : auto(x.Qty) + ' ' + esc(x.Unit) + (x.Qty2 ? '<div class="small muted">' + auto(x.Qty2) + '</div>' : '')) + '</td><td class="r num">' + (x.Amount ? nf(x.Amount) : '') + '</td><td>' + chip(x.Status) + '</td><td class="r">' + (ed ? '<button class="btn sm" data-edit="' + x.RecordID + '">แก้ไข</button>' : '') + '</td></tr>';
          }).join('') || '<tr><td colspan="9" class="center muted" style="padding:2rem">ไม่พบข้อมูล</td></tr>') + '</tbody></table></div><div class="pager"><span class="small muted">ทั้งหมด ' + nf(r.total) + ' รายการ</span><button class="btn sm" data-pg="-1" ' + (f.page <= 1 ? 'disabled' : '') + '>‹</button><span>หน้า ' + f.page + '/' + pages + '</span><button class="btn sm" data-pg="1" ' + (f.page >= pages ? 'disabled' : '') + '>›</button></div>';
        A.rows = r.rows; selCount();
      }).catch(fail);
    };
    var selCount = function () { var n = $$('.r-chk:checked').length; var el = $('#r-sel'); if (el) el.textContent = 'เลือก ' + n + ' รายการ'; };
    load();
    var dq = U.debounce(function () { f.q = $('#rf-q').value; f.page = 1; load(); }, 300);
    $('#r-filters').oninput = function (e) { if (e.target.id === 'rf-q') dq(); };
    $('#r-filters').onchange = function (e) { var m = { 'rf-status': 'status', 'rf-project': 'project', 'rf-group': 'group' }[e.target.id]; if (m) { f[m] = e.target.value; f.page = 1; load(); } };
    body().onclick = function (e) {
      var t = e.target;
      if (t.id === 'r-all') { $$('.r-chk').forEach(function (c) { c.checked = t.checked; }); selCount(); return; }
      if (t.classList.contains('r-chk')) { selCount(); return; }
      var pg = t.closest('[data-pg]'); if (pg) { f.page += Number(pg.dataset.pg); load(); return; }
      var ed1 = t.closest('[data-edit]'); if (ed1) { recordModal((A.rows || []).filter(function (x) { return x.RecordID === ed1.dataset.edit; })[0]); return; }
      var bk = t.closest('[data-bulk]');
      if (bk) {
        var ids = $$('.r-chk:checked').map(function (c) { return c.value; }); if (!ids.length) return U.toast('กรุณาเลือกรายการก่อน', 'warn');
        var d = bk.dataset.bulk;
        (d === 'delete' ? U.confirm('ลบ ' + ids.length + ' รายการ? การลบไม่สามารถกู้คืนได้', 'ลบ', true) : Promise.resolve(true)).then(function (ok) {
          if (!ok) return; call(d === 'delete' ? 'deleteRecords' : 'reviewRecords', { ids: ids, decision: d }).then(function () { U.toast('ดำเนินการแล้ว ' + ids.length + ' รายการ'); App.refreshData().then(function () { return refresh(); }); }).catch(fail);
        });
      }
    };
    $('#r-add') && ($('#r-add').onclick = function () { recordModal(null); });
    $('#r-csv').onclick = function () {
      call('listRecords', perArg({ project: f.project, status: f.status, group: f.group, q: f.q, all: true, pageSize: 20000 })).then(function (r) {
        var rows = [['รหัส', 'วันที่', 'ปี', 'เดือน', 'โครงการ', 'ประเภท', 'กลุ่มผู้ส่ง', 'ผู้ส่ง', 'หน่วยงาน', 'รายการ', 'หมวด', 'ปริมาณ', 'หน่วย', 'ปริมาณ2', 'มูลค่า', 'หมายเหตุ', 'สถานะ', 'ส่งเมื่อ']];
        r.rows.forEach(function (x) { rows.push([x.RecordID, x.Date, x.Year, x.Month, (proj(x.ProjectKey) || {}).Label || x.ProjectKey, x.Kind, GL[x.SubmitterType], x.SubmitterName, x.DeptName, x.Item, x.Category, x.Qty, x.Unit, x.Qty2, x.Amount, x.Note, (REC_ST[x.Status] || [x.Status])[0], x.CreatedAt]); });
        U.csv('records_' + (rg() ? App.H.periodSlug() + '_' : '') + new Date().toISOString().slice(0, 10) + '.csv', rows);
      }).catch(fail);
    };
  }
  function recordModal(r) {
    var isNew = !r, now = U.todayBkk(); r = r || { ProjectKey: projects()[0].ProjectKey, Kind: 'collect', Year: now.getUTCFullYear(), Month: now.getUTCMonth() + 1, SubmitterType: 'dept', Status: 'approved', Qty: '', Qty2: '', Amount: '', Date: '' };
    var p = proj(r.ProjectKey);
    modalForm(isNew ? 'เพิ่มข้อมูล' : 'แก้ไขข้อมูล ' + esc(r.RecordID),
      '<div class="row2">' + sel('โครงการ', 'ProjectKey', r.ProjectKey, projects().map(function (x) { return [x.ProjectKey, x.Emoji + ' ' + x.Label]; })) + sel('ประเภทรายการ', 'Kind', r.Kind, [['collect', 'ปริมาณ/กิจกรรม (นับผลลัพธ์)'], ['issue', 'รับแกลลอนเปล่า (ทอดไม่ทิ้ง)'], ['offer', 'ข้อเสนอแบ่งปัน (รอรับเข้าคลัง)'], ['revenue', 'รายได้จากการจำหน่าย']]) + '</div>' +
      '<div class="row3">' + fld('ปี (ค.ศ.)', 'Year', r.Year, 'type="number" min="2000" max="2100" required') + sel('เดือน', 'Month', r.Month, U.MONTHS.map(function (m, i) { return [i + 1, m]; })) + fld('วันที่ (ไม่บังคับ)', 'Date', r.Date, 'type="date"') + '</div>' +
      '<div class="row3">' + sel('กลุ่มผู้ส่ง', 'SubmitterType', r.SubmitterType, Core.GROUPS.map(function (g) { return [g, GL[g]]; })) + fld('ชื่อผู้ส่ง/ผู้บริจาค', 'SubmitterName', r.SubmitterName, 'maxlength="120"') + fld('หน่วยงาน', 'DeptName', r.DeptName, 'maxlength="120"') + '</div>' +
      '<div class="row3">' + fld('ปริมาณ', 'Qty', r.Qty, 'type="number" step="any" min="0"') + '<div class="field"><label for="f-Unit">หน่วย</label><input id="f-Unit" name="Unit" list="dl-units" value="' + esc(r.Unit || (p && Core.splitList(p.Units)[0]) || '') + '"><datalist id="dl-units">' + Core.splitList(p && p.Units).map(function (u) { return '<option>' + esc(u) + '</option>'; }).join('') + '</datalist></div>' + fld('ปริมาณที่ 2 (เรื่อง/ถัง)', 'Qty2', r.Qty2, 'type="number" step="any" min="0"') + '</div>' +
      '<div class="row3">' + fld('มูลค่า (บาท)', 'Amount', r.Amount, 'type="number" step="any" min="0"') + '<div class="field"><label for="f-Category">หมวด</label><input id="f-Category" name="Category" list="dl-cats" value="' + esc(r.Category || '') + '"><datalist id="dl-cats">' + Core.splitList(p && p.Categories).map(function (u) { return '<option>' + esc(u) + '</option>'; }).join('') + '</datalist></div>' + sel('สถานะ', 'Status', r.Status, [['approved', 'อนุมัติแล้ว'], ['pending', 'รออนุมัติ'], ['rejected', 'ไม่อนุมัติ']]) + '</div>' +
      fld('ชื่อรายการ', 'Item', r.Item, 'maxlength="160"') + '<div class="field"><label for="f-Note">หมายเหตุ</label><textarea id="f-Note" name="Note" maxlength="400" rows="2">' + esc(r.Note || '') + '</textarea></div>',
      function (f) { var d = formData(f); d.RecordID = r.RecordID; if (!isNew) { d.SubmitterRef = r.SubmitterRef; } return call('saveRecord', { record: d }).then(function () { U.toast('บันทึกแล้ว'); App.refreshData().then(function () { return refresh(); }); }); }, { wide: true });
    var pf = $('#f-ProjectKey'); pf.onchange = function () { var np = proj(pf.value); $('#dl-units').innerHTML = Core.splitList(np.Units).map(function (u) { return '<option>' + esc(u) + '</option>'; }).join(''); $('#dl-cats').innerHTML = Core.splitList(np.Categories).map(function (u) { return '<option>' + esc(u) + '</option>'; }).join(''); $('#f-Unit').value = Core.splitList(np.Units)[0] || ''; };
  }

  /* ----------------------------- สมาชิก ----------------------------- */
  PAGES.members = function () {
    var ed = can('editor');
    call('listMembers').then(function (rows) {
      body().innerHTML = '<div class="card flat"><p class="small muted" style="margin-top:0">ใบสมัครจากประชาชนและบริษัท/องค์กร — เมื่ออนุมัติ ระบบจะออกรหัสสมาชิก ผู้สมัครตรวจสอบรหัสได้เองที่หน้า "สมัครเข้าร่วม" (หรือแจ้งรหัสทางโทรศัพท์/อีเมล)</p></div><br>' + table(['รหัสใบสมัคร', 'ประเภท', 'ชื่อ / องค์กร', 'ติดต่อ', 'โครงการ', 'สถานะ', ''], rows.map(function (m) {
        return '<tr><td><b>' + esc(m.MemberID) + '</b><div class="small muted">' + U.dt(m.CreatedAt) + '</div></td><td>' + GL[m.Type] + '</td><td>' + esc(m.Name) + (m.Org ? '<div class="small muted">' + esc(m.Org) + '</div>' : '') + '</td><td class="small">' + esc(m.Phone) + (m.Email ? '<br>' + esc(m.Email) : '') + '</td><td class="small">' + Core.splitList(m.Projects).map(function (k) { return esc((proj(k) || {}).Label || k); }).join(', ') + '</td><td>' + chip(m.Status) + (m.MemberCode ? '<div class="small">รหัส <b>' + esc(m.MemberCode) + '</b></div>' : '') + '</td><td class="r">' + (ed && m.Status === 'pending' ? '<button class="btn sm primary" data-m="approved" data-id="' + m.MemberID + '">อนุมัติ</button> <button class="btn sm" data-m="rejected" data-id="' + m.MemberID + '">ไม่อนุมัติ</button>' : '') + '</td></tr>';
      }));
      body().onclick = function (e) {
        var b = e.target.closest('[data-m]'); if (!b) return;
        var go = function (note) { call('reviewMember', { id: b.dataset.id, decision: b.dataset.m, note: note }).then(function (r) { U.toast(r.code ? 'อนุมัติแล้ว รหัสสมาชิก ' + r.code : 'บันทึกแล้ว'); refresh(); }).catch(fail); };
        if (b.dataset.m === 'rejected') modalForm('ไม่อนุมัติใบสมัคร', fld('เหตุผล (ผู้สมัครจะเห็น)', 'note', '', 'maxlength="300"'), function (f) { go(f.elements.note.value); return Promise.resolve(); }); else go('');
      };
    }).catch(fail);
  };

  /* ----------------------------- ข้อความ ----------------------------- */
  PAGES.inquiries = function () {
    var ed = can('editor');
    call('listInquiries').then(function (rows) {
      body().innerHTML = rows.length ? rows.map(function (q) { return '<div class="card" style="margin-bottom:.8rem"><div class="toolbar"><b>' + esc(q.Name) + '</b><span class="muted small">' + esc(q.Contact) + ' · ' + U.dt(q.CreatedAt) + '</span>' + (q.Topic ? '<span class="chip">' + esc(q.Topic) + '</span>' : '') + '<span class="grow"></span>' + chip(q.Status, { open: ['รอตอบ', 'warn'], answered: ['ตอบแล้ว', 'ok'], closed: ['ปิดเรื่อง', ''] }) + '</div><p style="margin:.6rem 0">' + esc(q.Question) + '</p>' + (q.Reply ? '<div class="alert ok small"><b>คำตอบ</b> (' + esc(q.RepliedBy) + ' · ' + U.dt(q.RepliedAt) + '): ' + esc(q.Reply) + '</div>' : '') + (ed ? '<button class="btn sm" data-q="' + q.InquiryID + '">' + (q.Reply ? 'แก้ไขคำตอบ' : 'บันทึกคำตอบ') + '</button>' : '') + '</div>'; }).join('') : '<div class="card center muted">ยังไม่มีข้อความ</div>';
      body().onclick = function (e) {
        var b = e.target.closest('[data-q]'); if (!b) return; var q = rows.filter(function (x) { return x.InquiryID === b.dataset.q; })[0];
        modalForm('ตอบข้อความของ ' + esc(q.Name), '<p class="small muted">' + esc(q.Question) + '</p><div class="field"><label for="f-reply">คำตอบ (บันทึกไว้ในระบบ — ติดต่อกลับผู้ถามทาง ' + esc(q.Contact) + ')</label><textarea id="f-reply" name="reply" rows="4" maxlength="1500">' + esc(q.Reply || '') + '</textarea></div><label class="small"><input type="checkbox" name="close" value="1"> ปิดเรื่องนี้</label>', function (f) { return call('replyInquiry', { id: q.InquiryID, reply: f.elements.reply.value, close: chk(f, 'close') }).then(function () { U.toast('บันทึกแล้ว'); refresh(); }); });
      };
    }).catch(fail);
  };

  /* ----------------------------- โครงการย่อย & เป้าหมาย ----------------------------- */
  /** สถิติเทียบเป้าของโครงการ (สูตรเดียวกับหน้าเว็บ) — s = Core.summarize ที่ครอบคลุม months */
  function goalOf(p, s, months, now) {
    return Core.goalStats(A.ov.targets, p.ProjectKey, months, months.map(function (x) { var b = s.byMonth[x.y + '-' + x.m]; return b && b.byProject[p.ProjectKey] ? b.byProject[p.ProjectKey].q : 0; }), { y: now.getUTCFullYear(), m: now.getUTCMonth() + 1 });
  }
  function yearOpts(y) { var cy = U.todayBkk().getUTCFullYear(), o = []; for (var i = cy + 1; i >= cy - 4; i--) o.push('<option value="' + i + '"' + (i === y ? ' selected' : '') + '>พ.ศ. ' + U.be(i) + '</option>'); return o.join(''); }
  function yearSum(y) { return Core.summarize(A.ov.agg, A.ov.projects, A.ov.settings, { from: y * 100 + 1, to: y * 100 + 12 }); }
  function reloadTargets(then) { return App.refreshData().then(function () { return ensureOverview(true); }).then(then); }
  /** ช่องตัวเลขที่ถูกแก้จริงเท่านั้น (เทียบกับค่าเดิม) */
  function changedInputs(root) { return $$('input[data-k]', root).filter(function (i) { return (Number(i.value) || 0) !== (Number(i.dataset.old) || 0); }); }

  /** ตั้งเป้ารายปีของทุกโครงการในตารางเดียว */
  function allTargetsTab() {
    var ed = can('editor'), cy = U.todayBkk().getUTCFullYear(), st = A.tab.ta || (A.tab.ta = { y: cy }), y = st.y, prev = yearSum(y - 1), cur = yearSum(y);
    var months = []; for (var m = 1; m <= 12; m++) months.push({ y: y, m: m });
    var isMonthly = function (k) { return A.ov.targets.some(function (t) { return t.ProjectKey === k && Number(t.Year) === y && Number(t.Month) > 0; }); };
    var rows = projects().map(function (p) {
      var k = p.ProjectKey, u = esc(Core.primaryUnit(p)), pq = prev.byProject[k].q, pt = Core.targetOfYear(A.ov.targets, k, y - 1), t = Math.round(Core.targetOfYear(A.ov.targets, k, y) * 100) / 100, g = goalOf(p, cur, months, U.todayBkk()), mo = isMonthly(k), gs = g && App.H.goalSt(g);
      return '<tr><td>' + esc(p.Emoji + ' ' + p.Label) + '<div class="small muted">หน่วย: ' + u + '</div></td><td class="r num">' + auto(pq) + '<div class="small muted">' + (pt > 0 ? 'เป้า ' + auto(pt) + ' · ' + U.pct(pq / pt) : 'ไม่ได้ตั้งเป้า') + '</div></td><td class="r"><input class="input t-num" type="number" min="0" step="any" data-k="' + k + '" data-old="' + (t || 0) + '" data-mo="' + (mo ? 1 : '') + '" value="' + (t || '') + '" aria-label="เป้าหมาย ' + esc(p.Label) + '"' + (ed ? '' : ' disabled') + '><div class="small muted">' + (mo ? 'ตั้งรายเดือนไว้' : t ? '≈ ' + nf(t / 12, 1) + '/เดือน' : 'ยังไม่ตั้งเป้า') + '</div></td><td class="r num">' + auto(cur.byProject[k].q) + '</td><td class="r num">' + (g && g.pct != null ? '<b>' + U.pct(g.pct, 1) + '</b><div><span class="chip ' + gs[1] + '">' + gs[0] + '</span></div>' + (g.skipped ? '<div class="small muted">⚠️ ' + App.H.skipNote(g) + '</div>' : '') : '<span class="muted">-</span>') + '</td></tr>';
    });
    $('#pt-body').innerHTML = '<div class="card"><div class="toolbar"><select class="input" id="ta-y" style="width:auto" aria-label="ปี">' + yearOpts(y) + '</select><span class="small muted">กรอกเป้าหมายทั้งปี ระบบแบ่งเฉลี่ย ÷ 12 เป็นเป้าสะสมรายเดือน · เว้นว่างหรือ 0 = ไม่ตั้งเป้า</span></div><form id="ta-f">' + table(['โครงการ', '>ผลปี ' + U.be(y - 1), '>เป้าหมายปี ' + U.be(y), '>ทำได้แล้ว', '>ร้อยละของเป้าสะสม'], rows) + (ed ? '<div class="toolbar" style="margin-top:1rem"><button class="btn primary" type="submit">บันทึกเป้าหมายที่แก้ไข</button></div>' : '') + '</form></div>';
    $('#ta-y').onchange = function (e) { st.y = Number(e.target.value); allTargetsTab(); };
    $('#ta-f').onsubmit = function (e) {
      e.preventDefault(); var ch = changedInputs(e.target); if (!ch.length) return U.toast('ไม่มีการเปลี่ยนแปลง');
      var mo = ch.filter(function (i) { return i.dataset.mo; }).map(function (i) { return proj(i.dataset.k).Label; });
      (mo.length ? U.confirm('โครงการ ' + mo.join(', ') + ' ตั้งเป้ารายเดือนไว้ หากบันทึก เป้ารายเดือนเดิมของปีนี้จะถูกแทนที่ด้วยเป้ารายปีที่แบ่งเท่ากันทุกเดือน', 'แทนที่และบันทึก') : Promise.resolve(true)).then(function (ok) {
        if (ok) return call('saveTargetsBulk', { year: y, items: ch.map(function (i) { return { project: i.dataset.k, annual: Number(i.value) || 0 }; }) }).then(function (r) { U.toast('บันทึกเป้าหมาย ' + r.saved + ' โครงการแล้ว'); return reloadTargets(allTargetsTab); });
      }).catch(fail);
    };
  }
  /** เป้ารายปีของแต่ละหน่วยงาน (โครงการที่รายงานรายเดือน เช่น Paperless) */
  function deptTargetsTab() {
    var list = projects().filter(function (p) { return p.Mode === 'monthly'; }), ed = can('editor'), cy = U.todayBkk().getUTCFullYear();
    if (!list.length) { $('#pt-body').innerHTML = '<div class="alert info">ยังไม่มีโครงการที่ตั้งรูปแบบเป็น "รายงานรายเดือน" — ใช้เป้ารายหน่วยงานได้เฉพาะโครงการแบบนี้</div>'; return; }
    var st = A.tab.td || (A.tab.td = { p: list[0].ProjectKey, y: cy }), p = proj(st.p) || list[0], y = st.y, u = esc(Core.primaryUnit(p)), dm = A.app.boot.deptMonthly || [];
    var qty = function (name, yy) { return dm.reduce(function (a, d) { return a + (d.ProjectKey === p.ProjectKey && d.Dept === name && Number(d.Year) === yy ? d.Qty : 0); }, 0); };
    var tv = {}; (A.ov.deptTargets || []).forEach(function (t) { if (t.ProjectKey === p.ProjectKey && Number(t.Year) === y) tv[t.DepartmentID] = Number(t.Value); });
    var depts = A.app.boot.departments || [], pt = Core.targetOfYear(A.ov.targets, p.ProjectKey, y);
    var rows = depts.map(function (d) { var t = tv[d.id] || 0; return '<tr><td>' + esc(d.name) + '</td><td class="r num">' + auto(qty(d.name, y - 1)) + '</td><td class="r"><input class="input t-num" type="number" min="0" step="any" data-k="' + esc(d.id) + '" data-old="' + t + '" value="' + (t || '') + '" aria-label="เป้าหมาย ' + esc(d.name) + '"' + (ed ? '' : ' disabled') + '></td><td class="r num">' + auto(qty(d.name, y)) + '</td></tr>'; });
    $('#pt-body').innerHTML = '<div class="card"><div class="toolbar"><select class="input" id="td-p" style="width:auto" aria-label="โครงการ">' + list.map(function (x) { return '<option value="' + x.ProjectKey + '"' + (x === p ? ' selected' : '') + '>' + esc(x.Emoji + ' ' + x.Label) + '</option>'; }).join('') + '</select><select class="input" id="td-y" style="width:auto" aria-label="ปี">' + yearOpts(y) + '</select><span class="grow"></span>' + (ed && pt > 0 && depts.length ? '<button class="btn sm" type="button" id="td-split">แบ่งเป้าโครงการเท่ากันทุกหน่วยงาน</button>' : '') + '</div>' +
      '<div class="alert info small" style="margin:1rem 0">รวมเป้าหน่วยงาน <b id="td-sum"></b> ' + u + ' · เป้าทั้งโครงการ ' + (pt > 0 ? '<b>' + auto(pt) + '</b> ' + u : 'ยังไม่ได้ตั้ง') + ' · หน้าโครงการจะจัดอันดับหน่วยงานตามร้อยละของเป้าสะสม</div><form id="td-f">' + table(['หน่วยงาน', '>ผลปี ' + U.be(y - 1) + ' (' + Core.primaryUnit(p) + ')', '>เป้าหมายปี ' + U.be(y), '>ทำได้แล้ว'], rows, 'ยังไม่มีหน่วยงานที่เปิดใช้งาน') + (ed ? '<div class="toolbar" style="margin-top:1rem"><button class="btn primary" type="submit">บันทึกเป้าหมายที่แก้ไข</button></div>' : '') + '</form></div>';
    var sumUp = function () { $('#td-sum').textContent = auto($$('#td-f input[data-k]').reduce(function (a, i) { return a + (Number(i.value) || 0); }, 0)); }; sumUp(); $('#td-f').oninput = sumUp;
    $('#td-p').onchange = function (e) { st.p = e.target.value; deptTargetsTab(); }; $('#td-y').onchange = function (e) { st.y = Number(e.target.value); deptTargetsTab(); };
    var sp = $('#td-split'); if (sp) sp.onclick = function () { var v = Math.ceil(pt / depts.length); $$('#td-f input[data-k]').forEach(function (i) { i.value = v; }); sumUp(); U.toast('กรอกให้แล้ว ตรวจสอบก่อนกดบันทึก'); };
    $('#td-f').onsubmit = function (e) {
      e.preventDefault(); var ch = changedInputs(e.target); if (!ch.length) return U.toast('ไม่มีการเปลี่ยนแปลง');
      call('saveDeptTargets', { project: p.ProjectKey, year: y, items: ch.map(function (i) { return { deptId: i.dataset.k, value: Number(i.value) || 0 }; }) }).then(function (r) { U.toast('บันทึกเป้าหมาย ' + r.saved + ' หน่วยงานแล้ว'); return reloadTargets(deptTargetsTab); }).catch(fail);
    };
  }
  PAGES.projects = function () {
    if (A.q.tab) { A.tab.projects = A.q.tab; A.q = {}; }
    var tab = A.tab.projects || 'list', ed = can('editor');
    actions(ed && tab === 'list' ? '<button class="btn primary" id="p-add">＋ เพิ่มโครงการ</button>' : '');
    body().innerHTML = '<div class="tabs"><button data-tab="list" class="' + (tab === 'list' ? 'on' : '') + '">รายการโครงการ</button>' + [['all', 'ตั้งเป้ารวมทุกโครงการ'], ['targets', 'เป้าหมายรายโครงการ'], ['depts', 'เป้าหมายรายหน่วยงาน']].map(function (x) { return '<button data-tab="' + x[0] + '" class="' + (tab === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div><div id="pt-body"></div>';
    body().onclick = function (e) { var t = e.target.closest('[data-tab]'); if (t) { A.tab.projects = t.dataset.tab; PAGES.projects(); } };
    if (tab === 'list') {
      $('#pt-body').innerHTML = table(['ลำดับ', 'โครงการ', 'ตัวชี้วัด', 'เปิดรับข้อมูลจาก', 'สถานะ', ''], projects().map(function (p) {
        var g = Core.GROUPS.filter(function (x) { return Core.truthy(p[Core.GROUP_FLAG[x]]); }).map(function (x) { return GL[x]; }).join(', ') || '-';
        return '<tr><td>' + p.SortOrder + '</td><td><span class="sw" style="background:' + esc(p.Color) + '"></span>' + esc(p.Emoji + ' ' + p.Label) + '<div class="small muted">' + esc(p.ProjectKey) + ' · ' + (p.Mode === 'monthly' ? 'รายงานรายเดือน' : 'บันทึกรายครั้ง') + '</div></td><td class="small">' + esc((Core.METRIC_INFO[p.Metric] || {}).label || p.Metric) + '<div class="muted">หน่วย: ' + esc(p.Units) + '</div></td><td class="small">' + g + '</td><td>' + (Core.truthy(p.Visible) ? chip('show', { show: ['แสดงบนเว็บ', 'ok'] }) : chip('hide', { hide: ['ซ่อน', ''] })) + (Core.truthy(p.IsOpen) ? ' ' + chip('open', { open: ['เปิดรับข้อมูล', 'info'] }) : '') + (p.AutoApprove ? '<div class="small muted">อนุมัติอัตโนมัติ: ' + esc(Core.splitList(p.AutoApprove).map(function (x) { return GL[x]; }).join(', ')) + '</div>' : '') + '</td><td class="r">' + (ed ? '<button class="btn sm" data-edit="' + p.ProjectKey + '">แก้ไข</button>' : '') + '</td></tr>';
      }));
      var addb = $('#p-add'); if (addb) addb.onclick = function () { projectModal(null); };
      $('#pt-body').onclick = function (e) { var b = e.target.closest('[data-edit]'); if (b) projectModal(proj(b.dataset.edit)); };
    } else if (tab === 'all') allTargetsTab(); else if (tab === 'depts') deptTargetsTab(); else targetsTab();
  };
  function projectModal(p) {
    var isNew = !p; p = p || { ProjectKey: '', Label: '', Emoji: '🌿', Color: '#0f766e', Tagline: '', HowTo: '', Metric: 'generic', Unit: 'หน่วย', Units: 'หน่วย', Categories: '', Mode: 'event', Co2PerUnit: 0, ForStaff: 0, ForDept: 1, ForPublic: 0, ForCompany: 0, IsOpen: 1, Visible: 1, AutoApprove: '', SortOrder: projects().length + 1, Requestable: 0, RequestUnits: '' };
    var cb = function (n, l, v) { return '<label><input type="checkbox" name="' + n + '" value="1"' + (Core.truthy(v) ? ' checked' : '') + '> ' + l + '</label>'; };
    var auto_ = Core.splitList(p.AutoApprove);
    modalForm(isNew ? 'เพิ่มโครงการ' : 'แก้ไขโครงการ ' + esc(p.Label),
      '<div class="row3">' + fld('รหัสโครงการ (อังกฤษพิมพ์เล็ก)', 'ProjectKey', p.ProjectKey, (isNew ? '' : 'readonly ') + 'maxlength="24" required') + fld('ชื่อโครงการ', 'Label', p.Label, 'maxlength="80" required') + fld('ลำดับ', 'SortOrder', p.SortOrder, 'type="number"') + '</div>' +
      '<div class="row3">' + fld('ไอคอน (อีโมจิ)', 'Emoji', p.Emoji, 'maxlength="8"') + fld('สีประจำโครงการ', 'Color', p.Color, 'type="color" style="padding:.2rem;height:44px"') + sel('รูปแบบการบันทึก', 'Mode', p.Mode, [['event', 'บันทึกรายครั้ง'], ['monthly', 'รายงานรายเดือน (1 รายการ/หน่วยงาน/เดือน)']]) + '</div>' +
      fld('คำอธิบายสั้น', 'Tagline', p.Tagline, 'maxlength="200"') + fld('วิธีเข้าร่วม', 'HowTo', p.HowTo, 'maxlength="400"') +
      '<div class="row3">' + sel('ชนิดตัวชี้วัด (กำหนดสูตร GHG)', 'Metric', p.Metric, Object.keys(Core.METRIC_INFO).map(function (k) { return [k, Core.METRIC_INFO[k].label]; })) + fld('หน่วยนับที่อนุญาต (คั่น ,)', 'Units', p.Units, 'maxlength="120"') + fld('kgCO₂e ต่อหน่วย (เฉพาะชนิด "ทั่วไป")', 'Co2PerUnit', p.Co2PerUnit, 'type="number" step="any" min="0"') + '</div>' +
      '<div class="field"><label for="f-Categories">หมวดย่อย (คั่นด้วย | หรือขึ้นบรรทัดใหม่ — ไม่บังคับ)</label><textarea id="f-Categories" name="Categories" rows="2">' + esc(String(p.Categories || '').split('|').join('\n')) + '</textarea></div>' +
      '<div class="field"><div class="lbl">เปิดรับข้อมูลจากกลุ่ม</div><div class="checks">' + cb('ForStaff', 'เจ้าหน้าที่', p.ForStaff) + cb('ForDept', 'หน่วยงาน', p.ForDept) + cb('ForPublic', 'ประชาชน', p.ForPublic) + cb('ForCompany', 'บริษัท/องค์กร', p.ForCompany) + '</div></div>' +
      '<div class="field"><div class="lbl">อนุมัติอัตโนมัติสำหรับกลุ่ม (ปกติเว้นว่าง = ต้องรอผู้ดูแลอนุมัติทุกรายการ)</div><div class="checks">' + Core.GROUPS.map(function (g) { return '<label><input type="checkbox" name="auto_' + g + '" value="1"' + (auto_.indexOf(g) >= 0 ? ' checked' : '') + '> ' + GL[g] + '</label>'; }).join('') + '</div></div>' +
      '<div class="checks">' + cb('IsOpen', 'เปิดรับบันทึกข้อมูล', p.IsOpen) + cb('Visible', 'แสดงบนเว็บไซต์', p.Visible) + cb('Requestable', 'เปิดให้ขอรับผลิตภัณฑ์ (เช่น น้ำยา EM/ปุ๋ย)', p.Requestable) + '</div>' + fld('หน่วยนับที่ขอรับได้ (คั่น ,) — ใช้เมื่อเปิดให้ขอรับ', 'RequestUnits', p.RequestUnits, 'maxlength="120"'),
      function (f) {
        var d = formData(f); ['ForStaff', 'ForDept', 'ForPublic', 'ForCompany', 'IsOpen', 'Visible', 'Requestable'].forEach(function (k) { d[k] = chk(f, k); });
        d.AutoApprove = Core.GROUPS.filter(function (g) { return chk(f, 'auto_' + g); }).join(','); d.Unit = Core.splitList(d.Units)[0] || 'หน่วย'; d.ProjectKey = d.ProjectKey || p.ProjectKey;
        return call('saveProject', { project: d }).then(function () { U.toast('บันทึกโครงการแล้ว'); App.refreshData().then(function () { return refresh(); }); });
      }, { wide: true });
  }
  function targetsTab() {
    var ed = can('editor'), cy = U.todayBkk().getUTCFullYear(), st = A.tab.tg || (A.tab.tg = { p: projects()[0].ProjectKey, y: cy, mode: '' });
    var tg = A.ov.targets.filter(function (t) { return t.ProjectKey === st.p && Number(t.Year) === Number(st.y); });
    var annRow = tg.filter(function (x) { return Number(x.Month) === 0; })[0], monthly = tg.filter(function (x) { return Number(x.Month) > 0; });
    var mode = st.mode || (monthly.length ? 'monthly' : 'annual'), p = proj(st.p), unit = Core.primaryUnit(p);
    var vals = []; for (var m = 1; m <= 12; m++) { var t = monthly.filter(function (x) { return Number(x.Month) === m; })[0]; vals.push(t ? t.Value : (annRow ? Math.round(annRow.Value / 12 * 100) / 100 : 0)); }
    var annual = annRow ? Number(annRow.Value) : vals.reduce(function (a, b) { return a + Number(b); }, 0);
    var prevS = Core.summarize(A.ov.agg, A.ov.projects, A.ov.settings, { from: (st.y - 1) * 100 + 1, to: (st.y - 1) * 100 + 12, project: st.p }).byProject[st.p], prevT = Core.targetOfYear(A.ov.targets, st.p, st.y - 1);
    var curS = Core.summarize(A.ov.agg, A.ov.projects, A.ov.settings, { from: st.y * 100 + 1, to: st.y * 100 + 12, project: st.p }).byProject[st.p];
    $('#pt-body').innerHTML = '<div class="card"><div class="toolbar"><select class="input" id="tg-p" style="width:auto">' + projects().map(function (x) { return '<option value="' + x.ProjectKey + '"' + (x.ProjectKey === st.p ? ' selected' : '') + '>' + esc(x.Emoji + ' ' + x.Label) + '</option>'; }).join('') + '</select><input class="input" id="tg-y" type="number" value="' + st.y + '" style="width:110px" aria-label="ปี ค.ศ."><span class="muted small">หน่วยเป้าหมาย: <b>' + esc(unit) + '</b> · ปี พ.ศ. ' + U.be(st.y) + '</span></div>' +
      '<div class="alert info small" style="margin-top:1rem">ปี พ.ศ. ' + U.be(st.y - 1) + ': ทำได้ <b>' + auto(prevS.q) + '</b> ' + esc(unit) + (prevT > 0 ? ' จากเป้า ' + auto(prevT) + ' (' + U.pct(prevS.q / prevT) + ')' : ' (ไม่ได้ตั้งเป้า)') + ' · ปี พ.ศ. ' + U.be(st.y) + ' ทำได้แล้ว ' + auto(curS.q) + ' ' + esc(unit) + '</div>' +
      '<div class="seg" id="tg-mode" style="grid-template-columns:1fr 1fr;margin:1rem 0"><button type="button" data-mode="annual" class="' + (mode === 'annual' ? 'on' : '') + '"><span class="e">🎯</span>ตั้งเป้ารายปี (ค่าเดียว)<small>ระบบแบ่งเฉลี่ยรายเดือน (÷ 12) ให้เอง</small></button><button type="button" data-mode="monthly" class="' + (mode === 'monthly' ? 'on' : '') + '"><span class="e">📅</span>ตั้งเป้ารายเดือน<small>กำหนดเองทีละเดือน (เช่น ช่วงที่มีกิจกรรมมาก)</small></button></div>' +
      '<form id="tf">' + (mode === 'annual'
        ? '<div class="row3"><div class="field"><label for="tg-ann">เป้าหมายทั้งปี (' + esc(unit) + ')</label><input id="tg-ann" name="annual" type="number" min="0" step="any" value="' + (annual || '') + '" ' + (ed ? '' : 'disabled') + '><div class="hint" id="tg-hint"></div></div></div>'
        : '<div class="tgrid">' + vals.map(function (v, i) { return '<div class="field"><label for="tg' + i + '">' + U.MONTHS[i] + '</label><input id="tg' + i + '" name="m' + i + '" type="number" min="0" step="any" value="' + v + '" ' + (ed ? '' : 'disabled') + '></div>'; }).join('') + '</div><div class="small muted" style="margin-top:.5rem">รวมทั้งปี <b id="tg-sum">' + nf(annual) + '</b> ' + esc(unit) + '</div>') +
      (ed ? '<div class="toolbar" style="margin-top:1rem">' + (mode === 'monthly' ? '<button class="btn" type="button" id="tg-fill">ใส่ค่าเดียวกันทุกเดือน</button>' : '') + '<button class="btn primary" type="submit">บันทึกเป้าหมาย</button></div>' : '') + '</form></div>';
    $('#tg-p').onchange = function (e) { st.p = e.target.value; st.mode = ''; targetsTab(); }; $('#tg-y').onchange = function (e) { st.y = Number(e.target.value); st.mode = ''; targetsTab(); };
    $('#tg-mode').onclick = function (e) { var b = e.target.closest('[data-mode]'); if (b) { st.mode = b.dataset.mode; targetsTab(); } };
    var hint = function () { var h = $('#tg-hint'), v = Number(($('#tg-ann') || {}).value) || 0; if (h) h.textContent = v ? '≈ ' + nf(v / 12, 1) + ' ' + unit + ' ต่อเดือน' : ''; }; hint();
    if ($('#tg-ann')) $('#tg-ann').oninput = hint;
    var sumUp = function () { var s = $$('#tf input').reduce(function (a, i) { return a + (Number(i.value) || 0); }, 0); if ($('#tg-sum')) $('#tg-sum').textContent = nf(s); }; if (mode === 'monthly') $('#tf').oninput = sumUp;
    var fill = $('#tg-fill'); if (fill) fill.onclick = function () { var v = prompt('เป้าหมายต่อเดือน (' + unit + ')', vals[0] || ''); if (v == null) return; $$('#tf input').forEach(function (i) { i.value = Number(v) || 0; }); sumUp(); };
    $('#tf').onsubmit = function (e) {
      e.preventDefault();
      var payload = mode === 'annual' ? { project: st.p, year: st.y, mode: 'annual', annual: Number($('#tg-ann').value) || 0 } : { project: st.p, year: st.y, mode: 'monthly', values: $$('#tf input').map(function (i) { return Number(i.value) || 0; }) };
      call('saveTargets', payload).then(function () { U.toast('บันทึกเป้าหมายแล้ว'); st.mode = mode; App.refreshData().then(function () { return ensureOverview(true); }).then(function () { targetsTab(); }); }).catch(fail);
    };
  }
  /* ----------------------------- กรอกตาราง หน่วยงาน × เดือน ----------------------------- */
  PAGES.grid = function () {
    var ed = can('editor'), mp = projects().filter(function (p) { return p.Mode === 'monthly'; });
    if (!mp.length) { body().innerHTML = '<div class="alert warn">ยังไม่มีโครงการที่รายงานรายเดือน — ตั้งรูปแบบ "รายงานรายเดือน" ที่ โครงการย่อย</div>'; return; }
    var st = A.tab.gr || (A.tab.gr = { p: mp[0].ProjectKey, y: U.todayBkk().getUTCFullYear(), field: 'qty' }), now = U.todayBkk(), curYm = now.getUTCFullYear() * 100 + now.getUTCMonth() + 1;
    actions('<button class="btn" id="g-csv">⬇️ CSV</button>' + (ed ? '<button class="btn primary" id="g-save" disabled>บันทึกการแก้ไข</button>' : ''));
    call('listGrid', { project: st.p, year: st.y }).then(function (d) {
      var p = proj(st.p), u = d.unit, f = st.field, label = f === 'qty' ? u : 'จำนวนเรื่อง';
      var val = function (id, m) { var c = d.cells[id + '|' + m]; return c ? (f === 'qty' ? c.qty : c.qty2) : ''; };
      var rowsHtml = d.depts.map(function (dp, ri) {
        return '<tr data-name="' + esc(dp.name.toLowerCase()) + '"><th class="hm-n" scope="row" title="' + esc(dp.name) + '">' + esc(dp.name) + '</th>' + d.targets.map(function (_, i) {
          var m = i + 1, c = d.cells[dp.id + '|' + m], v = val(dp.id, m), future = d.year * 100 + m > curYm;
          return '<td class="gc-td"><input class="gc' + (c && c.status === 'pending' ? ' pend' : '') + '" inputmode="decimal" data-d="' + esc(dp.id) + '" data-m="' + m + '" data-o="' + (v === '' || v == null ? '' : v) + '" value="' + (v === '' || v == null ? '' : v) + '"' + (future || !ed ? ' disabled' : '') + '></td>';
        }).join('') + '<td class="hm-t num gr-t">0</td></tr>';
      }).join('');
      body().innerHTML = '<div class="card"><div class="toolbar"><select class="input" id="g-p" style="width:auto">' + mp.map(function (x) { return '<option value="' + x.ProjectKey + '"' + (x.ProjectKey === st.p ? ' selected' : '') + '>' + esc(x.Emoji + ' ' + x.Label) + '</option>'; }).join('') + '</select><input class="input" id="g-y" type="number" value="' + st.y + '" style="width:110px" aria-label="ปี ค.ศ."><div class="seg" id="g-f" style="grid-template-columns:1fr 1fr;gap:.3rem;min-width:260px"><button type="button" data-f="qty" class="' + (f === 'qty' ? 'on' : '') + '" style="padding:.45rem">' + esc(u) + '</button><button type="button" data-f="qty2" class="' + (f === 'qty2' ? 'on' : '') + '" style="padding:.45rem">จำนวนเรื่อง</button></div><input class="input grow" id="g-q" placeholder="ค้นหาหน่วยงาน"></div>' +
        '<p class="small muted" style="margin:.7rem 0 0">พิมพ์ตัวเลขในช่องได้เลย · <b>วางจาก Excel ได้</b> (คลิกช่องเริ่มต้นแล้ววาง Ctrl+V) · Enter = ลงช่องถัดไป · ช่องเว้นว่าง = ไม่มีรายงาน · ช่องสีเหลือง = รออนุมัติ (การบันทึกที่นี่ถือว่าอนุมัติแล้ว) · เดือนในอนาคตกรอกไม่ได้</p></div><br>' +
        '<div class="tbl-wrap hm-wrap" style="max-height:68vh"><table class="tbl hm gr" id="gr"><thead><tr><th>หน่วยงาน (' + d.depts.length + ')</th>' + d.targets.map(function (_, i) { return '<th class="hm-c">' + U.MSHORT[i] + '</th>'; }).join('') + '<th class="hm-t">รวม</th></tr></thead><tbody>' + rowsHtml + '</tbody><tfoot><tr><td>รวม (' + esc(label) + ')</td>' + d.targets.map(function (_, i) { return '<td class="hm-c num gr-c" data-m="' + (i + 1) + '">0</td>'; }).join('') + '<td class="hm-t num" id="gr-all">0</td></tr>' +
        (f === 'qty' ? '<tr><td>เป้าหมาย</td>' + d.targets.map(function (v) { return '<td class="hm-c num muted">' + (v ? nf(v) : '·') + '</td>'; }).join('') + '<td class="hm-t num">' + nf(d.targets.reduce(function (a, b) { return a + b; }, 0)) + '</td></tr>' : '') + '</tfoot></table></div>';
      var inputs = function () { return $$('#gr input.gc'); };
      var recalc = function () {
        var colT = {}, all = 0, changed = 0;
        $$('#gr tbody tr').forEach(function (tr) { var s = 0; $$('input.gc', tr).forEach(function (i) { var v = Number(i.value) || 0; s += v; colT[i.dataset.m] = (colT[i.dataset.m] || 0) + v; var ch = String(i.value).trim() !== String(i.dataset.o); i.classList.toggle('chg', ch); if (ch) changed++; }); $('.gr-t', tr).textContent = s ? nf(s) : '·'; all += s; });
        $$('#gr .gr-c').forEach(function (c) { c.textContent = colT[c.dataset.m] ? nf(colT[c.dataset.m]) : '·'; }); $('#gr-all').textContent = nf(all);
        var b = $('#g-save'); if (b) { b.disabled = !changed; b.textContent = changed ? 'บันทึกการแก้ไข (' + changed + ' ช่อง)' : 'บันทึกการแก้ไข'; } A.gridDirty = changed;
      };
      recalc();
      var tb = $('#gr tbody');
      tb.oninput = recalc;
      tb.onkeydown = function (e) { if (e.key === 'Enter' && e.target.classList.contains('gc')) { e.preventDefault(); var tr = e.target.closest('tr'), nx = tr.nextElementSibling; while (nx && nx.style.display === 'none') nx = nx.nextElementSibling; if (nx) { var inp = $('input[data-m="' + e.target.dataset.m + '"]:not([disabled])', nx); if (inp) { inp.focus(); inp.select(); } } } };
      tb.onpaste = function (e) {
        var inp = e.target; if (!inp.classList || !inp.classList.contains('gc')) return;
        var text = (e.clipboardData || window.clipboardData).getData('text'); if (!text || (text.indexOf('\t') < 0 && text.indexOf('\n') < 0)) return; e.preventDefault();
        var trs = $$('#gr tbody tr').filter(function (tr) { return tr.style.display !== 'none'; }), r0 = trs.indexOf(inp.closest('tr')), c0 = Number(inp.dataset.m) - 1, filled = 0;
        text.replace(/\r/g, '').replace(/\n$/, '').split('\n').forEach(function (line, ri) {
          var tr = trs[r0 + ri]; if (!tr) return; var cells = $$('input.gc', tr);
          line.split('\t').forEach(function (v, ci) { var c = cells[c0 + ci]; if (!c || c.disabled) return; v = v.replace(/[,\s฿]/g, ''); if (v === '' || isNaN(Number(v)) || Number(v) < 0) { if (v === '') { c.value = ''; filled++; } return; } c.value = v; filled++; });
        });
        recalc(); U.toast('วางข้อมูล ' + filled + ' ช่อง — ตรวจสอบแล้วกด "บันทึกการแก้ไข"');
      };
      $('#g-q').oninput = U.debounce(function (e) { var q = e.target.value.trim().toLowerCase(); $$('#gr tbody tr').forEach(function (tr) { tr.style.display = !q || tr.dataset.name.indexOf(q) >= 0 ? '' : 'none'; }); }, 150);
      var guard = function () { return !A.gridDirty || confirm('มีการแก้ไขที่ยังไม่ได้บันทึก — ละทิ้งหรือไม่?'); };
      $('#g-p').onchange = function (e) { if (!guard()) { e.target.value = st.p; return; } st.p = e.target.value; PAGES.grid(); };
      $('#g-y').onchange = function (e) { if (!guard()) { e.target.value = st.y; return; } st.y = Number(e.target.value); PAGES.grid(); };
      $('#g-f').onclick = function (e) { var b = e.target.closest('[data-f]'); if (!b || b.dataset.f === f) return; if (!guard()) return; st.field = b.dataset.f; PAGES.grid(); };
      $('#g-csv').onclick = function () {
        var rows = [['หน่วยงาน'].concat(U.MSHORT, ['รวม'])];
        $$('#gr tbody tr').forEach(function (tr) { var vs = $$('input.gc', tr).map(function (i) { return i.value === '' ? '' : Number(i.value); }); rows.push([$('th', tr).textContent].concat(vs, [vs.reduce(function (a, b) { return a + (Number(b) || 0); }, 0)])); });
        U.csv(p.Label + '_' + label + '_' + st.y + '.csv', rows);
      };
      var save = $('#g-save'); if (save) save.onclick = function () {
        var cells = inputs().filter(function (i) { return String(i.value).trim() !== String(i.dataset.o); }).map(function (i) { return { deptId: i.dataset.d, month: Number(i.dataset.m), value: String(i.value).trim() }; });
        if (!cells.length) return; save.disabled = true; save.textContent = 'กำลังบันทึก…';
        call('saveGrid', { project: st.p, year: st.y, field: f, cells: cells }).then(function (r) { A.gridDirty = 0; U.toast('บันทึกแล้ว — แก้ ' + r.updated + ' · เพิ่ม ' + r.added + ' · ลบ ' + r.removed); App.refreshData(); A.ovAt = 0; PAGES.grid(); }).catch(function (er) { fail(er); recalc(); });
      };
    }).catch(fail);
  };
  /* ----------------------------- คำขอรับผลิตภัณฑ์ / เบิกของแบ่งปัน ----------------------------- */
  var RQ_ST = { pending: ['รอพิจารณา', 'warn'], approved: ['อนุมัติ — รอแจ้งวันรับ', 'info'], ready: ['พร้อมให้รับ', 'ok'], received: ['ส่งมอบแล้ว', 'ok'], rejected: ['ไม่อนุมัติ', 'bad'], cancelled: ['ยกเลิก', ''] };
  PAGES.requests = function () {
    var ed = can('editor'), st = A.tab.rq || (A.tab.rq = { project: '', status: '' }), rp = projects().filter(function (p) { return Core.truthy(p.Requestable); });
    var opt = function (v, t, cur) { return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(t) + '</option>'; };
    actions('<button class="btn" id="rq-csv">⬇️ ส่งออก CSV</button>');
    call('listRequests', perArg({ project: st.project, status: st.status })).then(function (all) {
      var rows = all.filter(function (r) { return inPer(r.CreatedAt); }), nm = function (r) { var p = proj(r.ProjectKey) || { Label: r.ProjectKey, Emoji: '' }; return p.Emoji + ' ' + p.Label; };
      body().innerHTML = '<div class="card"><div class="toolbar" id="rq-f"><select class="input" id="rq-st" aria-label="สถานะ" style="width:auto">' + opt('', 'ทุกสถานะ', st.status) + Object.keys(RQ_ST).map(function (k) { return opt(k, RQ_ST[k][0], st.status); }).join('') + '</select><select class="input" id="rq-p" aria-label="โครงการ" style="width:auto">' + opt('', 'ทุกโครงการ', st.project) + rp.map(function (p) { return opt(p.ProjectKey, p.Emoji + ' ' + p.Label, st.project); }).join('') + '</select><span class="grow"></span><span class="small muted">' + nf(rows.length) + ' คำขอ · นับตามวันที่ส่งคำขอ</span></div><div style="margin-top:.6rem">' + perBar() + '</div>' + perNote(A.ov.pending.requests) + '</div><br>' +
        table(['ส่งเมื่อ', 'โครงการ', 'ผู้ขอ', '>จำนวน', 'วัตถุประสงค์', 'สถานะ', ''], rows.map(function (r) {
          var open = ['pending', 'approved', 'ready'].indexOf(r.Status) >= 0;
          return '<tr><td class="small">' + U.dt(r.CreatedAt) + '<div class="muted">' + esc(r.RequestID) + '</div></td><td>' + esc(nm(r)) + '</td><td>' + esc(r.Name) + (r.Org && r.Org !== r.Name ? '<div class="small muted">' + esc(r.Org) + '</div>' : '') + '<div class="small muted">' + esc(GL[r.Group] || r.Group) + ' · โทร ' + esc(r.Phone) + '</div></td><td class="r num">' + auto(r.Qty) + ' ' + esc(r.Unit) + (Number(r.ConfirmedQty) ? '<div class="small muted">ส่งมอบ ' + auto(r.ConfirmedQty) + '</div>' : '') + '</td><td class="small">' + esc(r.Purpose) + (r.Place ? '<div class="muted">' + esc(r.Place) + '</div>' : '') + (r.WantedDate ? '<div class="muted">ต้องการวันที่ ' + U.dateTH(r.WantedDate) + '</div>' : '') + (r.Note ? '<div class="muted">' + esc(r.Note) + '</div>' : '') + '</td><td>' + chip(r.Status, RQ_ST) + (r.AdminNote ? '<div class="small muted">' + esc(r.AdminNote) + '</div>' : '') + '</td><td class="r">' + (ed && open ? '<button class="btn sm primary" data-rq="' + esc(r.RequestID) + '">ดำเนินการ</button>' : '') + '</td></tr>';
        }), 'ไม่มีคำขอในช่วงนี้');
      $('#rq-f').onchange = function (e) { if (e.target.id === 'rq-st') st.status = e.target.value; else if (e.target.id === 'rq-p') st.project = e.target.value; else return; PAGES.requests(); };
      $('#rq-csv').onclick = function () { U.csv('requests_' + (rg() ? App.H.periodSlug() : 'all') + '.csv', [['รหัส', 'ส่งเมื่อ', 'โครงการ', 'กลุ่ม', 'ผู้ขอ', 'หน่วยงาน/บริษัท', 'โทร', 'จำนวน', 'หน่วย', 'วัตถุประสงค์', 'สถานที่', 'วันที่ต้องการ', 'สถานะ', 'จำนวนที่ส่งมอบ', 'หมายเหตุผู้ดูแล', 'ดำเนินการเมื่อ']].concat(rows.map(function (r) { return [r.RequestID, r.CreatedAt, (proj(r.ProjectKey) || {}).Label || r.ProjectKey, GL[r.Group] || r.Group, r.Name, r.Org, r.Phone, r.Qty, r.Unit, r.Purpose, r.Place, r.WantedDate, (RQ_ST[r.Status] || [r.Status])[0], r.ConfirmedQty, r.AdminNote, r.AdminAt]; }))); };
      body().onclick = function (e) {
        var b = e.target.closest('[data-rq]'); if (!b) return; var r = rows.filter(function (x) { return x.RequestID === b.dataset.rq; })[0], p = proj(r.ProjectKey) || {}, bat = !r.ItemID && (p.Metric === 'food' || p.Metric === 'leaf');
        (bat ? call('listBatches', { project: r.ProjectKey }) : Promise.resolve({ batches: [] })).then(function (d) {
          var bs = d.batches.filter(function (x) { return x.Status === 'harvested' && x.Stock.remaining > 0; }), fit = bs.filter(function (x) { return x.Stock.remaining >= Number(r.Qty); })[0], next = { pending: 'approved', approved: 'ready', ready: 'received' }[r.Status];
          modalForm('ดำเนินการคำขอ ' + esc(r.RequestID), '<p class="small muted" style="margin:0">' + esc(nm(r)) + ' · ' + esc(r.Name) + ' · ขอ ' + auto(r.Qty) + ' ' + esc(r.Unit) + '</p>' + sel('เปลี่ยนสถานะเป็น', 'status', next, ['approved', 'ready', 'received', 'rejected', 'cancelled'].map(function (k) { return [k, RQ_ST[k][0]]; })) +
            '<div id="rq-rec"' + (next === 'received' ? '' : ' hidden') + '>' + fld('จำนวนที่ส่งมอบจริง (' + esc(r.Unit) + ')', 'confirmedQty', r.Qty, 'type="number" min="0" step="any"') + (bat ? sel('ตัดสต็อกจากรอบหมัก', 'batchId', fit ? fit.BatchID : '', [['', '— ไม่ตัดสต็อก —']].concat(bs.map(function (x) { return [x.BatchID, 'รอบที่ ' + x.BatchNo + ' (คงเหลือ ' + nf(x.Stock.remaining, 1) + ' ' + x.YieldUnit + ')']; }))) : '') + (r.ItemID ? '<div class="alert info small">เมื่อบันทึกว่าส่งมอบแล้ว ระบบจะตัดยอดของในคลังแบ่งปันให้อัตโนมัติ</div>' : '') + '</div>' + fld('หมายเหตุถึงผู้ขอ', 'note', r.AdminNote, 'maxlength="300"', '<div class="hint">ผู้ขอเห็นข้อความนี้เมื่อตรวจสถานะ เช่น วันและสถานที่รับ</div>'),
            function (f) { var x = formData(f); x.id = r.RequestID; if (x.status !== 'received') { delete x.confirmedQty; delete x.batchId; } return call('reviewRequest', x).then(function () { U.toast('บันทึกแล้ว'); App.refreshData(); refresh(); }); });
          $('#f-status').onchange = function (e) { $('#rq-rec').hidden = e.target.value !== 'received'; };
        }).catch(fail);
      };
    }).catch(fail);
  };

  /* ----------------------------- รอบจำหน่าย / ส่งมอบ ----------------------------- */
  PAGES.sales = function () {
    var ed = can('editor'), st = A.tab.sl || (A.tab.sl = { project: '' }), sp = projects().filter(function (p) { return ['cartridge', 'oil', 'kitchen'].indexOf(p.Metric) >= 0; });
    actions(ed ? '<button class="btn primary" id="s-add">＋ เพิ่มรอบจำหน่าย</button>' : '');
    call('listSales', { project: st.project }).then(function (allRows) {
      var rows = allRows.filter(function (s) { return inPer(s.SaleDate); });
      var tot = rows.reduce(function (a, s) { return { q: a.q + Number(s.Qty), u: a.u + Number(s.QtyUnsellable), m: a.m + Number(s.Amount) }; }, { q: 0, u: 0, m: 0 });
      body().innerHTML = '<div class="alert info small" style="margin-bottom:1rem">บันทึกแต่ละรอบที่จำหน่าย/ส่งมอบ — ระบบสร้างรายการ "รายได้" ในรายงานให้อัตโนมัติ · <b>ชื่อบุคคลธรรมดาและที่อยู่แสดงเฉพาะหน้านี้</b> หน้าสาธารณะแสดงเฉพาะชื่อร้าน/บริษัท</div><div class="card"><div class="toolbar"><select class="input" id="sl-p" style="width:auto"><option value="">ทุกโครงการ</option>' + sp.map(function (p) { return '<option value="' + p.ProjectKey + '"' + (st.project === p.ProjectKey ? ' selected' : '') + '>' + esc(p.Emoji + ' ' + p.Label) + '</option>'; }).join('') + '</select><span class="grow"></span><span class="small muted">' + rows.length + ' รอบ · จำหน่ายได้ ' + nf(tot.q) + ' · ไม่ได้ ' + nf(tot.u) + ' · รวม <b>' + nf(tot.m) + '</b> บาท</span></div><div style="margin-top:.6rem">' + perBar() + '</div></div><br>' +
        table(['วันที่', 'โครงการ', 'ผู้ซื้อ', '>จำหน่ายได้', '>จำหน่ายไม่ได้', '>ราคา/หน่วย', '>ยอดเงิน', ''], rows.map(function (s) {
          var p = proj(s.ProjectKey) || { Label: s.ProjectKey, Emoji: '' };
          return '<tr><td class="small">' + U.dateTH(s.SaleDate) + '</td><td>' + esc(p.Emoji + ' ' + p.Label) + '</td><td>' + (s.BuyerName ? (s.BuyerType === 'shop' ? '🏪 ' : '👤 ') + esc(s.BuyerName) + (s.Address ? '<div class="small muted">' + esc(s.Address) + '</div>' : '') + (s.Phone ? '<div class="small muted">โทร ' + esc(s.Phone) + '</div>' : '') : '<span class="muted">—</span>') + '</td><td class="r num">' + (Number(s.Qty) ? nf(s.Qty) + ' ' + esc(s.Unit) : '-') + '</td><td class="r num">' + (Number(s.QtyUnsellable) ? nf(s.QtyUnsellable) : '-') + '</td><td class="r num">' + (Number(s.UnitPrice) ? nf(s.UnitPrice, 2) : '-') + '</td><td class="r num">' + (Number(s.Amount) ? nf(s.Amount) : '-') + '</td><td class="r">' + (ed ? '<button class="btn sm" data-edit="' + s.SaleID + '">แก้ไข</button>' : '') + '</td></tr>';
        }), 'ไม่มีรอบจำหน่าย (' + perName() + ')');
      $('#sl-p').onchange = function (e) { st.project = e.target.value; PAGES.sales(); };
      var open = function (s) {
        var isNew = !s; s = s || { ProjectKey: st.project || (sp[0] || {}).ProjectKey, SaleDate: U.todayBkk().toISOString().slice(0, 10), BuyerName: '', BuyerType: 'shop', Address: '', Phone: '', Qty: '', QtyUnsellable: '', UnitPrice: '', Amount: '', Note: '' };
        var prev = {}; allRows.forEach(function (r) { if (r.BuyerName && !prev[r.BuyerName]) prev[r.BuyerName] = r; });
        var m = modalForm(isNew ? 'เพิ่มรอบจำหน่าย/ส่งมอบ' : 'แก้ไขรอบจำหน่าย',
          '<div class="row3">' + sel('โครงการ', 'ProjectKey', s.ProjectKey, sp.map(function (p) { return [p.ProjectKey, p.Emoji + ' ' + p.Label]; })) + fld('วันที่', 'SaleDate', s.SaleDate, 'type="date" required') + sel('ประเภทผู้ซื้อ', 'BuyerType', s.BuyerType, [['shop', '🏪 ร้านค้า/บริษัท (แสดงชื่อสาธารณะ)'], ['person', '👤 บุคคลธรรมดา (ซ่อนชื่อ)']]) + '</div>' +
          '<div class="row2"><div class="field"><label for="f-BuyerName">ชื่อผู้ซื้อ (ร้าน/บริษัท/บุคคล)</label><input id="f-BuyerName" name="BuyerName" list="dl-buyers" maxlength="160" value="' + esc(s.BuyerName) + '"><datalist id="dl-buyers">' + Object.keys(prev).map(function (k) { return '<option>' + esc(k) + '</option>'; }).join('') + '</datalist></div>' + fld('โทรศัพท์', 'Phone', s.Phone, 'maxlength="30"') + '</div>' +
          '<div class="field"><label for="f-Address">ที่อยู่ผู้ซื้อ (เห็นเฉพาะผู้ดูแล)</label><textarea id="f-Address" name="Address" rows="2" maxlength="300">' + esc(s.Address) + '</textarea></div>' +
          '<div class="row3">' + fld('จำนวนที่จำหน่ายได้', 'Qty', s.Qty, 'type="number" min="0" step="any"') + fld('จำนวนที่จำหน่ายไม่ได้ (ตลับหมึก)', 'QtyUnsellable', s.QtyUnsellable, 'type="number" min="0" step="any"') + fld('ราคาต่อหน่วย (บาท)', 'UnitPrice', s.UnitPrice, 'type="number" min="0" step="any"') + '</div>' +
          fld('ยอดเงินรวม (บาท) — เว้นว่างให้คำนวณจากจำนวน × ราคา', 'Amount', s.Amount, 'type="number" min="0" step="any"') + fld('หมายเหตุ', 'Note', s.Note, 'maxlength="300"') + (isNew ? '' : '<button type="button" class="btn danger sm" id="s-del">ลบรอบนี้</button>'),
          function (f) { var d = formData(f); d.SaleID = s.SaleID; d.Unit = ''; return call('saveSale', { sale: d }).then(function () { U.toast('บันทึกแล้ว'); App.refreshData(); refresh(); }); }, { wide: true });
        var nm = $('#f-BuyerName', m); nm.onchange = function () { var q = prev[nm.value]; if (q) { var f = $('#mf'); if (!f.elements.Address.value) f.elements.Address.value = q.Address || ''; if (!f.elements.Phone.value) f.elements.Phone.value = q.Phone || ''; f.elements.BuyerType.value = q.BuyerType || 'shop'; } };
        var f = $('#mf', m), auto = !f.elements.Amount.value; f.elements.Amount.oninput = function () { auto = !f.elements.Amount.value; };
        f.oninput = function (e) { if (auto && (e.target.name === 'Qty' || e.target.name === 'UnitPrice')) { var a = (Number(f.elements.Qty.value) || 0) * (Number(f.elements.UnitPrice.value) || 0); f.elements.Amount.value = a ? Math.round(a * 100) / 100 : ''; } };
        var del = $('#s-del', m); if (del) del.onclick = function () { U.confirm('ลบรอบจำหน่ายนี้? (รายได้ในรายงานจะถูกลบด้วย)', 'ลบ', true).then(function (ok) { if (ok) call('deleteSale', { id: s.SaleID }).then(function () { U.closeModal(); U.toast('ลบแล้ว'); App.refreshData(); refresh(); }).catch(fail); }); };
      };
      var add = $('#s-add'); if (add) add.onclick = function () { open(null); };
      body().onclick = function (e) { var b = e.target.closest('[data-edit]'); if (b) open(rows.filter(function (x) { return x.SaleID === b.dataset.edit; })[0]); };
    }).catch(fail);
  };

  /* ----------------------------- คลังแบ่งปัน ----------------------------- */
  var LEDGER_T = { 'in': ['รับเข้า', 'ok'], out: ['จ่ายออก', 'warn'], adjust: ['ปรับยอด', 'info'] };
  PAGES.share = function () {
    var ed = can('editor'), tab = A.tab.sh || 'stock', depts = (A.app.boot.departments || []).map(function (d) { return d.name; });
    actions(ed && tab === 'stock' ? '<button class="btn primary" id="sh-add">＋ เพิ่มรายการของ</button>' : '');
    call('listShare', perArg({})).then(function (d) {
      var pendOffers = 0;
      body().innerHTML = '<div class="tabs"><button data-tab="stock" class="' + (tab === 'stock' ? 'on' : '') + '">ของในคลัง (' + d.items.length + ')</button><button data-tab="ledger" class="' + (tab === 'ledger' ? 'on' : '') + '">ประวัติรับ-จ่าย</button></div><div id="sh-body"></div>';
      var dl = '<datalist id="dl-dept">' + depts.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</datalist>';
      if (tab === 'stock') {
        $('#sh-body').innerHTML = '<div class="alert info small" style="margin-bottom:1rem">ข้อเสนอแบ่งปันจากหน่วยงาน/เจ้าหน้าที่จะอยู่ที่ <a href="#/admin/approvals?kind=offer">รออนุมัติ</a> — อนุมัติแล้วเข้าคลังอัตโนมัติ · คำขอเบิกอยู่ที่ <a href="#/admin/requests">คำขอรับผลิตภัณฑ์</a> (ตัดสต็อกเมื่อกด "ส่งมอบแล้ว")</div><div class="toolbar" style="margin-bottom:.8rem"><input class="input grow" id="sh-q" placeholder="ค้นหารายการ"></div><div id="sh-tbl"></div>' + dl;
        var qv = '', draw = function () {
          $('#sh-tbl').innerHTML = table(['รายการ', 'หมวด', '>คงเหลือ', '>มูลค่า/หน่วย', '>มูลค่ารวม', 'ตรวจนับล่าสุด', ''], d.items.filter(function (i) { return !qv || (i.Name + i.Category).toLowerCase().indexOf(qv) >= 0; }).map(function (i) {
            return '<tr' + (Number(i.IsActive) ? '' : ' style="opacity:.5"') + '><td><b>' + esc(i.Name) + '</b>' + (Number(i.IsActive) ? '' : ' <span class="chip">ปิด</span>') + '</td><td class="small">' + esc(i.Category) + '</td><td class="r num"><b>' + auto(i.Qty) + '</b> ' + esc(i.Unit) + '</td><td class="r num">' + (Number(i.UnitValue) ? nf(i.UnitValue, 2) : '-') + '</td><td class="r num">' + (Number(i.UnitValue) ? nf(i.Qty * i.UnitValue) : '-') + '</td><td class="small">' + (i.CheckedAt ? U.dt(i.CheckedAt) : '-') + '</td><td class="r" style="white-space:nowrap">' + (ed ? '<button class="btn sm" data-mv="in" data-id="' + i.ItemID + '">＋รับเข้า</button> <button class="btn sm" data-mv="out" data-id="' + i.ItemID + '">จ่ายให้หน่วยงาน</button> <button class="btn sm" data-mv="adjust" data-id="' + i.ItemID + '">ปรับยอด</button> <button class="btn sm" data-edit="' + i.ItemID + '">แก้ไข</button>' : '') + '</td></tr>';
          }), 'ยังไม่มีรายการในคลัง');
        };
        draw(); $('#sh-q').oninput = U.debounce(function (e) { qv = e.target.value.trim().toLowerCase(); draw(); }, 200);
        var itemModal = function (i) {
          var isNew = !i; i = i || { Name: '', Category: 'อื่นๆ', Unit: '', UnitValue: '', Qty: '', Note: '', IsActive: 1 };
          modalForm(isNew ? 'เพิ่มรายการของในคลัง' : 'แก้ไขรายการ', '<div class="row2">' + fld('ชื่อรายการ', 'Name', i.Name, 'maxlength="160" required') + '<div class="field"><label for="f-Category">หมวด</label><input id="f-Category" name="Category" list="dl-shcat" value="' + esc(i.Category) + '"><datalist id="dl-shcat">' + Core.splitList((proj('share') || {}).Categories).map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</datalist></div></div><div class="row3">' + fld('หน่วยนับ', 'Unit', i.Unit, 'maxlength="20" required') + fld('มูลค่าต่อหน่วย (บาท)', 'UnitValue', i.UnitValue, 'type="number" min="0" step="any"') + (isNew ? fld('จำนวนตั้งต้น', 'Qty', i.Qty, 'type="number" min="0" step="any"') : '<label class="small" style="align-self:end"><input type="checkbox" name="IsActive" value="1"' + (Number(i.IsActive) ? ' checked' : '') + '> แสดงในคลัง</label>') + '</div>' + fld('หมายเหตุ', 'Note', i.Note, 'maxlength="200"'),
            function (f) { var x = formData(f); x.ItemID = i.ItemID; x.IsActive = isNew ? 1 : chk(f, 'IsActive'); return call('saveShareItem', { item: x }).then(function () { U.toast('บันทึกแล้ว'); App.refreshData(); PAGES.share(); }); });
        };
        var add = $('#sh-add'); if (add) add.onclick = function () { itemModal(null); };
        $('#sh-body').onclick = function (e) {
          var ed1 = e.target.closest('[data-edit]'), mv = e.target.closest('[data-mv]');
          if (ed1) itemModal(d.items.filter(function (x) { return x.ItemID === ed1.dataset.edit; })[0]);
          if (mv) {
            var it = d.items.filter(function (x) { return x.ItemID === mv.dataset.id; })[0], ty = mv.dataset.mv;
            modalForm({ 'in': 'รับเข้า: ', out: 'จ่ายให้หน่วยงาน: ', adjust: 'ปรับยอดตามการตรวจนับ: ' }[ty] + esc(it.Name) + ' (คงเหลือ ' + auto(it.Qty) + ' ' + esc(it.Unit) + ')',
              fld(ty === 'adjust' ? 'ยอดที่นับได้จริง (' + esc(it.Unit) + ')' : 'จำนวน (' + esc(it.Unit) + ')', 'qty', ty === 'adjust' ? it.Qty : '', 'type="number" min="0" step="any" required') + (ty !== 'adjust' ? '<div class="field"><label for="f-dept">' + (ty === 'out' ? 'หน่วยงานที่รับของ' : 'รับมาจาก (หน่วยงาน/บุคคล)') + '</label><input id="f-dept" name="dept" list="dl-dept" maxlength="160">' + dl + '</div>' : '') + fld('วันที่', 'date', U.todayBkk().toISOString().slice(0, 10), 'type="date"') + fld('หมายเหตุ', 'note', '', 'maxlength="200"'),
              function (f) { var x = formData(f); x.id = it.ItemID; x.type = ty; return call('shareStock', x).then(function () { U.toast('บันทึกแล้ว'); App.refreshData(); PAGES.share(); }); });
          }
        };
      } else {
        $('#sh-body').innerHTML = '<div class="card" style="margin-bottom:1rem">' + perBar() + '</div>' + table(['วันที่', 'ประเภท', 'รายการ', '>จำนวน', 'หน่วยงาน/แหล่งที่มา', 'หมายเหตุ', 'โดย'], d.ledger.filter(function (l) { return inPer(l.Date); }).map(function (l) {
          return '<tr><td class="small">' + U.dateTH(l.Date) + '</td><td>' + chip(l.Type, LEDGER_T) + '</td><td>' + esc(l.ItemName) + '</td><td class="r num">' + (l.Type === 'out' ? '−' : l.Type === 'in' ? '+' : (Number(l.Qty) > 0 ? '+' : '')) + auto(l.Qty) + ' ' + esc(l.Unit) + '</td><td>' + esc(l.DeptName || '-') + '</td><td class="small">' + esc(l.Note) + '</td><td class="small">' + esc(l.By) + '</td></tr>';
        }), 'ไม่มีประวัติ (' + perName() + ')') + (rg() ? '' : '<p class="small muted">แสดง 300 รายการล่าสุด — เลือกช่วงเวลาเพื่อดูรายการที่เก่ากว่า</p>');
      }
      body().firstChild.onclick = function (e) { var t = e.target.closest('[data-tab]'); if (t) { A.tab.sh = t.dataset.tab; PAGES.share(); } };
    }).catch(fail);
  };

  /* ----------------------------- รอบหมัก EM / ปุ๋ย ----------------------------- */
  var BT_ST = { planned: ['วางแผน', ''], fermenting: ['กำลังหมัก', 'info'], harvested: ['เก็บเกี่ยวแล้ว', 'ok'], cancelled: ['ยกเลิก', 'bad'] };
  var STG = { 1: 'ขั้นที่ 1', 2: 'ขั้นที่ 2', 3: 'ระยะบ่ม', ready: 'พร้อมเก็บ', notstarted: 'ยังไม่เริ่ม' };
  /* ----------------------------- สรุปผู้บริหาร: เลือกโครงการที่แสดงในสไลด์ ----------------------------- */
  PAGES.exec = function () {
    var ed = can('editor'), set = A.app.boot.settings, all = projects().filter(function (p) { return Number(p.Visible); }), cur = String(set.ExecProjects || '').split(',').filter(Boolean);
    var chosen = {}; (cur.length ? cur : all.map(function (p) { return p.ProjectKey; })).forEach(function (k) { chosen[k] = 1; });
    actions('<a class="btn primary" href="#/exec" target="_blank" rel="noopener">▶ เปิดหน้าสรุปผู้บริหาร</a><button class="btn" id="ex-share">🔗 ลิงก์ / QR</button>');
    body().innerHTML = '<div class="card" style="max-width:820px"><p class="muted small" style="margin-top:0">เลือกโครงการที่จะแสดงเป็นสไลด์ 16:9 ในหน้า <b>สรุปผู้บริหาร</b> (หน้านี้เปิดดูได้โดยไม่ต้องเข้าสู่ระบบ ใช้เปิดฉายในที่ประชุมหรือพิมพ์/บันทึกเป็น PDF) — ตัวเลขดึงจากข้อมูลที่อนุมัติแล้วแบบสด และเลือกช่วงเดือน ปี พ.ศ. หรือปีงบประมาณได้ในหน้าสไลด์</p>' +
      '<form id="ex-f" class="form"><div class="field"><label for="ex-t">หัวข้อหน้าปก (เว้นว่าง = ใช้ข้อความเริ่มต้น)</label><input id="ex-t" name="title" maxlength="120" value="' + esc(set.ExecTitle || '') + '" placeholder="เช่น สรุปผลงานด้านสิ่งแวดล้อม ประจำปีงบประมาณ 2569"></div>' +
      '<div class="toolbar"><b>โครงการที่แสดง</b><span class="grow"></span><button type="button" class="btn sm" data-all="1">เลือกทั้งหมด</button><button type="button" class="btn sm" data-all="0">ล้างทั้งหมด</button></div>' +
      '<div class="chips-pick" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:.5rem">' + all.map(function (p) { return '<label class="chip-pick" style="justify-content:flex-start"><input type="checkbox" name="projects" value="' + esc(p.ProjectKey) + '"' + (chosen[p.ProjectKey] ? ' checked' : '') + (ed ? '' : ' disabled') + '><span>' + esc(p.Emoji + ' ' + p.Label) + '</span></label>'; }).join('') + '</div>' +
      '<p class="small muted">ลำดับสไลด์ตามลำดับโครงการในเมนู โครงการย่อย & เป้าหมาย · สไลด์ที่เพิ่มให้อัตโนมัติ: หน้าปก ภาพรวมทุกโครงการที่เลือก ความคืบหน้าเทียบเป้าหมาย และหน้าปิด (QR ดูผลสด)</p><div id="ex-msg"></div>' + (ed ? '<button class="btn primary" type="submit">💾 บันทึก</button>' : '<div class="alert info small">สิทธิ์ดูอย่างเดียว</div>') + '</form></div>';
    var f = $('#ex-f');
    f.addEventListener('click', function (e) { var b = e.target.closest('[data-all]'); if (b) $$('input[name=projects]', f).forEach(function (c) { c.checked = b.dataset.all === '1'; }); });
    f.onsubmit = function (e) {
      e.preventDefault(); var ks = $$('input[name=projects]:checked', f).map(function (c) { return c.value; }); if (!ks.length) { $('#ex-msg').innerHTML = '<div class="alert bad">เลือกอย่างน้อย 1 โครงการ</div>'; return; }
      var all1 = ks.length === all.length;
      call('saveExecConfig', { projects: all1 ? [] : ks, title: f.elements.title.value }).then(function () { return App.refreshData(); }).then(function () { U.toast('บันทึกแล้ว'); $('#ex-msg').innerHTML = '<div class="alert ok">บันทึกแล้ว — เปิดหน้าสรุปผู้บริหารเพื่อดูผล</div>'; }).catch(function (er) { $('#ex-msg').innerHTML = '<div class="alert bad">' + esc(er.message) + '</div>'; });
    };
    $('#ex-share').onclick = function () { Share.open({ title: 'สรุปผู้บริหาร', emoji: '🎞️', file: 'exec', targets: [{ label: 'หน้าสรุปผู้บริหาร', hash: '#/exec', file: 'exec', poster: 'สแกน QR เพื่อดูสรุปผลงานด้านสิ่งแวดล้อมแบบเรียลไทม์', hint: 'ลิงก์หน้าสไลด์สรุปสำหรับผู้บริหาร (เปิดดูได้โดยไม่ต้องเข้าสู่ระบบ)' }, { label: 'ความคืบหน้าโครงการหลัก', hash: '#/exec/initiatives', file: 'exec-initiatives', poster: 'สแกน QR เพื่อดูความคืบหน้าโครงการหลักด้านสิ่งแวดล้อม', hint: 'ลิงก์รายงานความคืบหน้าโครงการหลัก (เปิดดูได้โดยไม่ต้องเข้าสู่ระบบ)' }] }); };
  };

  PAGES.batches = function () {
    var ed = can('editor'), bp = projects().filter(function (p) { return p.Metric === 'food' || p.Metric === 'leaf'; });
    if (!bp.length) { body().innerHTML = '<div class="alert warn">ยังไม่มีโครงการชนิด "เศษอาหาร/ใบไม้" — เพิ่มได้ที่ โครงการย่อย</div>'; return; }
    var key = A.tab.bt || bp[0].ProjectKey, p = proj(key) || bp[0], isEM = p.Metric === 'food', unit = isEM ? 'ลิตร' : 'กก.', cname = isEM ? 'ถัง' : 'กอง', today = U.todayBkk().toISOString().slice(0, 10);
    actions('<button class="btn" id="b-share">🔗 QR / ลิงก์บันทึกการหมัก</button>' + (ed ? '<button class="btn" id="b-pin">🔑 ' + (p.HasLogPin ? 'ออก PIN ใหม่' : 'ออก PIN บันทึกการหมัก') + '</button><button class="btn" id="b-plan">📅 วางแผนรอบล่วงหน้า</button><button class="btn primary" id="b-add">＋ เริ่มรอบใหม่</button>' : ''));
    call('listBatches', { project: p.ProjectKey }).then(function (d) {
      var lastChk = {}; d.checks.forEach(function (c) { if (!lastChk[c.BatchID] || c.CheckDate > lastChk[c.BatchID]) lastChk[c.BatchID] = c.CheckDate; });
      var rem = d.batches.reduce(function (a, b) { return a + b.Stock.remaining; }, 0), def = d.defaults[p.Metric];
      var ord = { fermenting: 0, planned: 1, harvested: 2, cancelled: 3 };
      var list = d.batches.filter(function (b) { return !rg() || App.H.batchInRange(b); }).sort(function (a, b) { return ord[a.Status] - ord[b.Status] || (a.Status === 'harvested' ? String(b.StartDate).localeCompare(String(a.StartDate)) : String(a.StartDate).localeCompare(String(b.StartDate))); });
      body().innerHTML = '<div class="tabs">' + bp.map(function (x) { return '<button data-pk="' + x.ProjectKey + '" class="' + (x.ProjectKey === p.ProjectKey ? 'on' : '') + '">' + esc(x.Emoji + ' ' + x.Label) + '</button>'; }).join('') + '</div><div class="card" style="margin-bottom:1rem">' + perBar() + '</div>' +
        '<div class="alert info small" style="margin-bottom:1rem">ขั้นที่ 1 วันที่ ' + def.Stage1Days + ' · ขั้นที่ 2 วันที่ ' + def.Stage2Days + ' · พร้อมเก็บวันที่ ' + def.ReadyDays + ' · ตรวจทุก ' + def.CheckEvery + ' วัน · ผลผลิตคาดการณ์ ' + def.YieldPercent + '% (ปรับค่าเริ่มต้นที่ <a href="#/admin/settings">ตั้งค่า</a> — รอบที่เปิดแล้วใช้ค่า ณ วันเปิดรอบ) · คงเหลือพร้อมให้ขอรับรวม <b>' + auto(rem) + ' ' + unit + '</b></div>' +
        table(['รอบ', 'สถานะ', 'เริ่ม', 'พร้อมเก็บ', '>วัตถุดิบ (กก.)', '>คาดการณ์', '>ผลิตจริง', '>คงเหลือ', ''], list.map(function (b) {
          var info = Core.batchInfo(b, today, lastChk[b.BatchID]), s = BT_ST[b.Status], when = '-';
          if (b.Status === 'fermenting') when = U.dateTH(info.readyDate) + '<div class="small ' + (info.overdue ? 'muted' : '') + '">' + (info.overdue ? 'เลยกำหนด ' + (-info.daysLeft) + ' วัน' : info.daysLeft === 0 ? 'ครบกำหนดวันนี้' : 'อีก ' + info.daysLeft + ' วัน') + '</div>';
          else if (b.Status === 'planned') when = '<span class="small muted">เริ่มในอีก ' + info.daysToStart + ' วัน</span>';
          else if (b.Status === 'harvested') when = U.dateTH(b.HarvestDate);
          var stage = b.Status === 'fermenting' ? '<div class="small">' + (info.stage === 'ready' ? '✅ ' : '') + STG[info.stage] + (info.checkDue ? ' · <span class="chip warn">ถึงกำหนดตรวจ</span>' : '') + '</div>' : '';
          return '<tr><td><b>#' + b.BatchNo + '</b>' + (b.Location ? '<div class="small muted">' + esc(b.Location) + '</div>' : '') + '</td><td>' + chip(b.Status, BT_ST) + stage + '</td><td class="small">' + U.dateTH(b.StartDate) + '</td><td class="small">' + when + '</td><td class="r num">' + (Number(b.InputKg) ? nf(b.InputKg) : '-') + (Number(b.Containers) ? '<div class="small muted">' + nf(b.Containers) + ' ' + cname + '</div>' : '') + '</td><td class="r num">' + (Number(b.ExpectedYield) ? nf(b.ExpectedYield, 1) : '-') + '</td><td class="r num">' + (b.Status === 'harvested' ? '<b>' + nf(b.ActualYield, 1) + '</b>' + (Number(b.ExpectedYield) ? '<div class="small muted">' + nf(b.ActualYield / b.ExpectedYield * 100) + '%</div>' : '') : '-') + '</td><td class="r num">' + (b.Status === 'harvested' ? nf(b.Stock.remaining, 1) : '-') + '</td><td class="r" style="white-space:nowrap">' + (b.Status === 'cancelled' ? '' : '<button class="btn sm" data-detail="' + b.BatchID + '">รายละเอียด</button> ') + (ed ? (b.Status === 'planned' ? '<button class="btn sm primary" data-edit="' + b.BatchID + '" data-start="1">เริ่มหมัก</button> ' : b.Status === 'fermenting' ? '<button class="btn sm primary" data-harvest="' + b.BatchID + '">เก็บเกี่ยว</button> ' : '') + '<button class="btn sm" data-edit="' + b.BatchID + '">แก้ไข</button>' : '') + '</td></tr>';
        }), rg() ? 'ไม่มีรอบหมักในช่วง ' + perName() : 'ยังไม่มีรอบหมัก — กด "เริ่มรอบใหม่" หรือ "วางแผนรอบล่วงหน้า"');
      var byId = {}; d.batches.forEach(function (b) { byId[b.BatchID] = b; });

      var form = function (b, startNow) {
        var isNew = !b; b = b || {}; var v = function (k, dflt) { return b[k] != null && b[k] !== '' ? b[k] : dflt; };
        var st = startNow ? 'fermenting' : v('Status', 'fermenting');
        modalForm(isNew ? 'เริ่มรอบหมักใหม่ — ' + esc(p.Label) : (startNow ? 'เริ่มหมัก รอบที่ ' : 'แก้ไข รอบที่ ') + b.BatchNo,
          '<div class="row3">' + sel('สถานะ', 'Status', st, [['planned', 'วางแผน'], ['fermenting', 'กำลังหมัก'], ['harvested', 'เก็บเกี่ยวแล้ว'], ['cancelled', 'ยกเลิก']]) + fld('วันเริ่มหมัก', 'StartDate', v('StartDate', today), 'type="date" required') + fld('สถานที่', 'Location', v('Location', ''), 'maxlength="120"') + '</div>' +
          '<div class="row3">' + fld('น้ำหนักวัตถุดิบรวม (กก.)', 'InputKg', v('InputKg', ''), 'type="number" min="0" step="any"') + fld('จำนวน' + cname + 'ที่หมัก', 'Containers', v('Containers', ''), 'type="number" min="0" step="any"') + (isEM ? fld('ขนาดถัง (ลิตร)', 'ContainerSize', v('ContainerSize', def.ContainerSize), 'type="number" min="0" step="any"') : '<div></div>') + '</div>' +
          fld('รายละเอียดวัตถุดิบ' + (isEM ? ' (เช่น เศษอาหาร 300 · ผักผลไม้ 200 · เนื้อสัตว์ 50 · กากน้ำตาล 30)' : ' (เช่น ใบแห้ง 300 · เศษหญ้าสด 200 · กิ่ง 50)'), 'Inputs', v('Inputs', ''), 'maxlength="300"') +
          '<div class="alert info small">กำหนดการของรอบนี้ (วันนับจากวันเริ่มหมัก) — ค่าเริ่มต้นมาจากการตั้งค่า</div><div class="row3">' + fld('จบขั้นที่ 1 (วันที่)', 'Stage1Days', v('Stage1Days', def.Stage1Days), 'type="number" min="1"') + fld('จบขั้นที่ 2 (วันที่)', 'Stage2Days', v('Stage2Days', def.Stage2Days), 'type="number" min="1"') + fld('พร้อมเก็บ (วันที่)', 'ReadyDays', v('ReadyDays', def.ReadyDays), 'type="number" min="1"') + '</div><div class="row2">' + fld('ตรวจทุก (วัน)', 'CheckEvery', v('CheckEvery', def.CheckEvery), 'type="number" min="1"') + fld('ผลผลิตคาดการณ์ (% ของ' + (isEM ? 'ปริมาตรถัง' : 'น้ำหนักวัตถุดิบ') + ')', 'YieldPercent', v('YieldPercent', def.YieldPercent), 'type="number" min="1" max="100"') + '</div>' + fld('หมายเหตุ', 'Note', v('Note', ''), 'maxlength="400"'),
          function (f) { var x = formData(f); x.ProjectKey = p.ProjectKey; x.BatchID = b.BatchID; return call('saveBatch', { batch: x }).then(function () { U.toast('บันทึกรอบหมักแล้ว'); App.refreshData(); PAGES.batches(); }); }, { wide: true });
      };
      var detail = function (id) {
        var b = byId[id], info = Core.batchInfo(b, today, lastChk[id]), chks = d.checks.filter(function (c) { return c.BatchID === id; }), use = d.usage.filter(function (u) { return u.BatchID === id; });
        var rd = isEM ? 'pH' : 'อุณหภูมิ (°C)';
        var m = U.modal('<div class="modal-h"><div><h3>รอบที่ ' + b.BatchNo + ' · ' + esc(p.Label) + '</h3>' + chip(b.Status, BT_ST) + (info.stage ? ' <span class="chip">' + STG[info.stage] + '</span>' : '') + '</div><button class="icon-btn" data-x aria-label="ปิด">✕</button></div>' +
          '<dl class="kv"><dt>เริ่มหมัก</dt><dd>' + U.dateTH(b.StartDate) + '</dd>' + (info.readyDate ? '<dt>พร้อมเก็บ</dt><dd>' + U.dateTH(info.readyDate) + '</dd>' : '') + (info.milestones ? '<dt>กำหนดการ</dt><dd>' + info.milestones.map(function (x) { return x.label + ' ' + U.dateTH(x.date); }).join(' · ') + '</dd>' : '') + '<dt>วัตถุดิบ</dt><dd>' + nf(b.InputKg) + ' กก. ' + esc(b.Inputs) + '</dd><dt>คาดการณ์</dt><dd>' + nf(b.ExpectedYield, 1) + ' ' + unit + '</dd>' + (b.Status === 'harvested' ? '<dt>ผลิตจริง</dt><dd><b>' + nf(b.ActualYield, 1) + ' ' + unit + '</b> ' + esc(b.HarvestNote) + '</dd><dt>สต็อก</dt><dd>คงเหลือ <b>' + nf(b.Stock.remaining, 1) + '</b> · ส่งมอบตามคำขอ ' + nf(b.Stock.delivered, 1) + ' · นำไปใช้เอง ' + nf(b.Stock.used, 1) + '</dd>' : '') + '</dl>' +
          '<h4 style="margin-top:1.2rem">บันทึกตรวจรอบ (' + chks.length + ')' + (info.nextCheck ? ' <span class="small muted">ครั้งถัดไป ' + U.dateTH(info.nextCheck) + (info.checkDue ? ' — ถึงกำหนด' : '') + '</span>' : '') + '</h4>' +
          table(['วันที่', 'อุณหภูมิ °C', 'pH', 'กลิ่น', 'ลักษณะ / ความชื้น', 'สิ่งที่ทำ / ผู้บันทึก', ''], chks.map(function (c) { return '<tr><td class="small">' + U.dateTH(c.CheckDate) + '</td><td class="num">' + (Number(c.Temp) ? nf(c.Temp, 1) : (c.ReadingType === 'temp' && Number(c.Reading) ? nf(c.Reading, 1) : '-')) + '</td><td class="num">' + (c.ReadingType === 'ph' && Number(c.Reading) ? nf(c.Reading, 1) : '-') + '</td><td>' + esc(c.Smell) + '</td><td>' + esc(c.Appearance) + (c.Moisture ? '<div class="small muted">💧 ' + esc(c.Moisture) + '</div>' : '') + '</td><td class="small">' + esc(c.Action) + (c.Note ? '<div class="muted">' + esc(c.Note) + '</div>' : '') + '<div class="muted">โดย ' + esc(c.By || '-') + (c.Source === 'public' ? ' · ผ่านลิงก์/PIN' : '') + '</div></td><td class="r">' + (ed ? '<button class="btn sm danger" data-delchk="' + c.CheckID + '">ลบ</button>' : '') + '</td></tr>'; }), 'ยังไม่มีบันทึกตรวจ') +
          (ed && b.Status === 'fermenting' ? '<form id="ck-f" class="form" style="margin-top:.8rem"><div class="row3">' + fld('วันที่ตรวจ', 'date', today, 'type="date" max="' + today + '"') + fld('อุณหภูมิ (°C)', 'temp', '', 'type="number" step="any" min="0"') + '</div><div class="row3">' + fld(isEM ? 'pH' : 'ค่าอื่น (ถ้ามี)', 'reading', '', 'type="number" step="any" min="0"') + sel('ความชื้น', 'moisture', '', [['', '— ไม่ระบุ —'], 'เหมาะสม', 'แห้งเกินไป', 'แฉะเกินไป']) + '<div class="field"><label for="f-smell">กลิ่น</label><input id="f-smell" name="smell" list="dl-smell" maxlength="80"><datalist id="dl-smell"><option>กลิ่นหอมหมัก<option>กลิ่นเปรี้ยว<option>กลิ่นเหม็นเน่า<option>ไม่มีกลิ่น</datalist></div></div><div class="row2"><div class="field"><label for="f-app">ลักษณะ</label><input id="f-app" name="appearance" maxlength="120"></div><div class="field"><label for="f-act">การปรับปรุง/สิ่งที่ทำ</label><input id="f-act" name="action" maxlength="200" placeholder="เช่น กลับกอง เติมน้ำ"></div></div><div id="ck-msg"></div><button class="btn primary sm" type="submit">＋ บันทึกการตรวจ</button></form>' : '') +
          (b.Status === 'harvested' ? '<h4 style="margin-top:1.4rem">การนำไปใช้เอง (' + use.length + ')</h4>' + table(['วันที่', '>จำนวน', 'สถานที่', 'วัตถุประสงค์', ''], use.map(function (u) { return '<tr><td class="small">' + U.dateTH(u.UsageDate) + '</td><td class="r num">' + nf(u.Qty, 1) + ' ' + esc(u.Unit) + '</td><td>' + esc(u.Place) + '</td><td>' + esc(u.Purpose) + '</td><td class="r">' + (ed ? '<button class="btn sm danger" data-deluse="' + u.UsageID + '">ลบ</button>' : '') + '</td></tr>'; }), 'ยังไม่มี') + (ed ? '<form id="us-f" class="form" style="margin-top:.8rem"><div class="row3">' + fld('วันที่', 'date', today, 'type="date"') + fld('จำนวน (' + unit + ')', 'qty', '', 'type="number" min="0" step="any"') + fld('สถานที่', 'place', '', 'maxlength="160"') + '</div>' + fld('วัตถุประสงค์', 'purpose', '', 'maxlength="200"') + '<div id="us-msg"></div><button class="btn primary sm" type="submit">＋ บันทึกการนำไปใช้</button></form>' : '') : ''), { wide: true });
        m.addEventListener('click', function (e) {
          if (e.target.closest('[data-x]')) return U.closeModal();
          var dc = e.target.closest('[data-delchk]'), du = e.target.closest('[data-deluse]');
          if (dc) call('deleteBatchCheck', { id: dc.dataset.delchk }).then(function () { U.closeModal(); PAGES.batches(); setTimeout(function () { }, 0); }).catch(fail);
          if (du) call('deleteBatchUsage', { id: du.dataset.deluse }).then(function () { U.closeModal(); App.refreshData(); PAGES.batches(); }).catch(fail);
        });
        var ck = $('#ck-f', m); if (ck) ck.onsubmit = function (e) { e.preventDefault(); var x = formData(ck); x.id = id; call('addBatchCheck', x).then(function () { U.toast('บันทึกการตรวจแล้ว'); App.refreshData(); U.closeModal(); PAGES.batches(); }).catch(function (er) { $('#ck-msg', m).innerHTML = '<div class="alert bad">' + esc(er.message) + '</div>'; }); };
        var us = $('#us-f', m); if (us) us.onsubmit = function (e) { e.preventDefault(); var x = formData(us); x.id = id; call('addBatchUsage', x).then(function () { U.toast('บันทึกแล้ว'); App.refreshData(); U.closeModal(); PAGES.batches(); }).catch(function (er) { $('#us-msg', m).innerHTML = '<div class="alert bad">' + esc(er.message) + '</div>'; }); };
      };
      body().onclick = function (e) {
        var pk = e.target.closest('[data-pk]'), dt = e.target.closest('[data-detail]'), ed1 = e.target.closest('[data-edit]'), hv = e.target.closest('[data-harvest]');
        if (pk) { A.tab.bt = pk.dataset.pk; PAGES.batches(); } else if (dt) detail(dt.dataset.detail);
        else if (ed1) form(byId[ed1.dataset.edit], !!ed1.dataset.start);
        else if (hv) { var b = byId[hv.dataset.harvest]; modalForm('เก็บเกี่ยว รอบที่ ' + b.BatchNo + ' (คาดการณ์ ' + nf(b.ExpectedYield, 1) + ' ' + unit + ')', fld('วันที่เก็บเกี่ยว', 'date', today, 'type="date"') + fld('ผลผลิตที่ได้จริง (' + unit + ')', 'actualYield', '', 'type="number" min="0" step="any" required') + fld('หมายเหตุ', 'note', '', 'maxlength="300"'), function (f) { var x = formData(f); x.id = b.BatchID; return call('harvestBatch', x).then(function () { U.toast('บันทึกการเก็บเกี่ยวแล้ว'); App.refreshData(); PAGES.batches(); }); }); }
      };
      var add = $('#b-add'); if (add) add.onclick = function () { form(null, false); };
      var shr = $('#b-share'); if (shr) shr.onclick = function () { App.H.openShare(p); };
      var pinB = $('#b-pin'); if (pinB) pinB.onclick = function () {
        var m = U.modal('<div class="modal-h"><h3>PIN บันทึกการหมัก — ' + esc(p.Label) + '</h3><button class="icon-btn" data-x aria-label="ปิด">✕</button></div><p class="small muted">PIN นี้ใช้ยืนยันตัวตนของผู้ดูแลการหมักตอนบันทึกผ่านลิงก์/QR (ไม่ต้องมีบัญชีผู้ดูแลระบบ) — ' + (p.HasLogPin ? '<b>ออกใหม่แล้ว PIN เดิมจะใช้ไม่ได้ทันที</b> · ' : '') + 'ระบบเก็บเฉพาะค่าแฮช จึงดู PIN เดิมย้อนหลังไม่ได้ แจกจ่ายเฉพาะคนที่ดูแลการหมัก</p><div id="pin-out"></div><div class="toolbar" style="justify-content:flex-end"><button class="btn" data-x>ปิด</button>' + (p.HasLogPin ? '<button class="btn danger" id="pin-clear">ปิดการบันทึกผ่านลิงก์</button>' : '') + '<button class="btn primary" id="pin-go">' + (p.HasLogPin ? 'ออก PIN ใหม่' : 'ออก PIN') + '</button></div>');
        m.addEventListener('click', function (e) {
          if (e.target.closest('[data-x]')) { U.closeModal(); return; }
          var clr = e.target.closest('#pin-clear'), go = e.target.closest('#pin-go'); if (!clr && !go) return;
          call('issueLogPin', { project: p.ProjectKey, clear: clr ? 1 : 0 }).then(function (r) {
            return ensureOverview(true).then(function () { App.refreshData(); if (clr) { U.toast('ปิดการบันทึกผ่านลิงก์แล้ว'); U.closeModal(); PAGES.batches(); return; } $('#pin-out', m).innerHTML = '<div class="alert ok" style="text-align:center;margin:1rem 0">PIN ใหม่ (แสดงครั้งเดียว — จดไว้ตอนนี้)<div style="font:700 2.4rem Prompt,sans-serif;letter-spacing:.3rem;margin:.3rem 0">' + esc(r.pin) + '</div></div>'; $('#pin-go', m).remove(); var c = $('#pin-clear', m); if (c) c.remove(); });
          }).catch(fail);
        });
      };
      var plan = $('#b-plan'); if (plan) plan.onclick = function () {
        modalForm('วางแผนรอบหมักล่วงหน้า — ' + esc(p.Label), '<p class="small muted">สร้างรอบสถานะ "วางแผน" ตามกำหนดการ แสดงต่อสาธารณะให้ทราบว่ารอบถัดไปเริ่มเมื่อไร เมื่อถึงวันค่อยกด "เริ่มหมัก" ใส่วัตถุดิบจริง</p><div class="row3">' + fld('เริ่มรอบแรก', 'startDate', today, 'type="date" required') + fld('ทุกกี่วัน', 'everyDays', '30', 'type="number" min="1"') + fld('จำนวนรอบ', 'count', '3', 'type="number" min="1" max="24"') + '</div>' + fld('หมายเหตุ', 'note', '', 'maxlength="200"'),
          function (f) { var x = formData(f); x.project = p.ProjectKey; return call('planBatches', x).then(function (r) { U.toast('สร้างแผน ' + r.ids.length + ' รอบแล้ว'); App.refreshData(); PAGES.batches(); }); });
      };
    }).catch(fail);
  };

  /* ----------------------------- โครงการหลัก ----------------------------- */
  var INI_ST = [['planned', 'วางแผน'], ['ongoing', 'กำลังดำเนินการ'], ['delayed', 'ล่าช้า'], ['done', 'เสร็จสมบูรณ์']], INI_CHIP = { ongoing: ['กำลังดำเนินการ', 'info'], delayed: ['ล่าช้า', 'bad'], done: ['เสร็จสมบูรณ์', 'ok'], planned: ['วางแผน', ''] };
  PAGES.initiatives = function () {
    var ed = can('editor'); actions('<a class="btn" href="#/exec/initiatives">📄 ออกรายงานความคืบหน้า</a>' + (ed ? '<button class="btn primary" id="i-add">＋ เพิ่มโครงการหลัก</button>' : ''));
    call('listInitiatives').then(function (d) {
      body().innerHTML = table(['โครงการ', 'หน่วยงาน', 'กำหนดเสร็จ', 'สถานะ', '>ความคืบหน้า', 'เทียบแผน', ''], d.items.map(function (i) {
      var pg = U.Ini.plan(i);
        return '<tr><td><b>' + esc(i.Name) + '</b><div class="small muted">' + esc(i.Category) + (Number(i.IsArchived) ? ' · เก็บถาวร' : '') + '</div></td><td class="small">' + esc(i.Department) + '<div class="muted">' + esc(i.Owner) + '</div></td><td class="small">' + U.dateTH(i.TargetDate) + '</td><td>' + chip(i.Status, INI_CHIP) + '</td><td class="r num"><b>' + nf(i.Progress) + '%</b><div style="width:90px;margin-left:auto;--c:#2563eb">' + U.Ini.bar(i.Progress, pg) + '</div>' + (U.Ini.isKpi(i) ? '<div class="small muted">🎯 ' + esc(U.Ini.kpiText(i)) + '</div>' : '') + '</td><td class="small" style="min-width:130px">' + (pg ? U.Ini.chip(pg) + '<div class="muted">แผน ' + U.pct(pg.plan / 100) + (pg.ratio != null ? ' · ทำได้ ' + U.pct(pg.ratio) + ' ของแผน' : '') + '</div>' : '<span class="muted">ไม่มีวันเริ่ม/กำหนดเสร็จ</span>') + '</td><td class="r">' + (ed ? '<button class="btn sm" data-log="' + i.InitiativeID + '">+ ความคืบหน้า</button> <button class="btn sm" data-edit="' + i.InitiativeID + '">แก้ไข</button>' : '') + '</td></tr>';
      }));
      var open = function (i) {
        i = i || { Name: '', Category: '', Department: '', Owner: '', StartDate: '', TargetDate: '', Status: 'planned', Progress: 0, Description: '', Stage: '', LinkedKey: '', IsArchived: 0, SortOrder: d.items.length + 1 };
        var kpi = i.ProgressMode === 'kpi', kv = function (k) { return i.KpiName ? i[k] : ''; };
        var mm = modalForm(i.InitiativeID ? 'แก้ไขโครงการหลัก' : 'เพิ่มโครงการหลัก', fld('ชื่อโครงการ', 'Name', i.Name, 'maxlength="200" required') + '<div class="row3">' + fld('หมวด', 'Category', i.Category, 'list="dl-icat" maxlength="60"') + fld('หน่วยงาน', 'Department', i.Department, 'maxlength="160"') + fld('ผู้รับผิดชอบ (ไม่แสดงสาธารณะ)', 'Owner', i.Owner, 'maxlength="120"') + '</div><datalist id="dl-icat"><option>พลังงาน<option>การจัดการน้ำ<option>การจัดการขยะ<option>การจัดการทรัพยากร</datalist>' +
          '<div class="row3">' + fld('วันเริ่ม', 'StartDate', i.StartDate, 'type="date"') + fld('กำหนดเสร็จ', 'TargetDate', i.TargetDate, 'type="date"') + fld('ขั้นตอนปัจจุบัน', 'Stage', i.Stage, 'maxlength="80"') + '</div>' +
          '<div class="row3">' + sel('สถานะ', 'Status', i.Status, INI_ST) + sel('วิธีวัดความคืบหน้า', 'ProgressMode', kpi ? 'kpi' : 'manual', [['kpi', 'ตัวชี้วัดเป็นตัวเลข (ระบบคำนวณ %)'], ['manual', 'ประเมินร้อยละของงานที่แล้วเสร็จ']]) + sel('เชื่อมกับโครงการย่อย', 'LinkedKey', i.LinkedKey, [['', '— ไม่เชื่อม —']].concat(projects().map(function (p) { return [p.ProjectKey, p.Label]; }))) + '</div>' +
          '<div id="i-man">' + fld('ความคืบหน้า (%)', 'Progress', i.Progress, 'type="number" min="0" max="100" step="any"', '<div class="hint">ประเมินจากสัดส่วนงานหรือขั้นตอนที่แล้วเสร็จจริง ไม่ใช่เวลาที่ผ่านไป</div>') + '</div>' +
          '<div id="i-kpi"><div class="row2">' + fld('ตัวชี้วัด', 'KpiName', i.KpiName, 'maxlength="120" placeholder="เช่น กำลังผลิตที่ติดตั้งแล้ว"') + fld('หน่วย', 'KpiUnit', i.KpiUnit, 'maxlength="30" placeholder="เช่น kWp"') + '</div><div class="row3">' + fld('ค่าฐาน (ก่อนเริ่ม)', 'KpiBaseline', kv('KpiBaseline'), 'type="number" step="any" placeholder="0"') + fld('ค่าเป้าหมาย', 'KpiTarget', kv('KpiTarget'), 'type="number" step="any"') + fld('ค่าที่ทำได้ปัจจุบัน', 'KpiActual', kv('KpiActual'), 'type="number" step="any"') + '</div><div class="hint">ร้อยละ = (ค่าที่ทำได้ − ค่าฐาน) ÷ (ค่าเป้าหมาย − ค่าฐาน) ใช้ได้ทั้งเป้าแบบเพิ่มขึ้นและลดลง · <b id="i-pv"></b></div></div>' +
          '<div class="field"><label for="f-Description">รายละเอียด</label><textarea id="f-Description" name="Description" rows="3" maxlength="1000">' + esc(i.Description) + '</textarea></div><div class="row2">' + fld('ลำดับ', 'SortOrder', i.SortOrder, 'type="number"') + '<label class="small" style="align-self:end"><input type="checkbox" name="IsArchived" value="1"' + (Number(i.IsArchived) ? ' checked' : '') + '> เก็บถาวร (ซ่อนจากรายการหลัก)</label></div>',
          function (f) { var x = formData(f); x.IsArchived = chk(f, 'IsArchived'); x.InitiativeID = i.InitiativeID; return call('saveInitiative', { initiative: x }).then(function () { U.toast('บันทึกแล้ว'); App.refreshData().then(function () { return refresh(); }); }); }, { wide: true });
        var mf = $('#mf', mm), sync = function () {
          var x = formData(mf), on = x.ProgressMode === 'kpi', v = x.KpiTarget === '' ? null : Core.kpiProgress(x.KpiBaseline, x.KpiTarget, x.KpiActual === '' ? x.KpiBaseline : x.KpiActual);
          $('#i-man').style.display = on ? 'none' : ''; $('#i-kpi').style.display = on ? '' : 'none'; $('#i-pv').textContent = v == null ? '' : 'ได้ ' + nf(v, 1) + '%';
        }; mf.oninput = mf.onchange = sync; sync();
      };
      var add = $('#i-add'); if (add) add.onclick = function () { open(null); };
      body().onclick = function (e) {
        var b = e.target.closest('[data-edit]'), l = e.target.closest('[data-log]');
        if (b) open(d.items.filter(function (x) { return x.InitiativeID === b.dataset.edit; })[0]);
        if (l) { var i = d.items.filter(function (x) { return x.InitiativeID === l.dataset.log; })[0], hist = d.logs.filter(function (x) { return x.InitiativeID === i.InitiativeID; }).sort(function (a, c) { return String(c.LogDate).localeCompare(String(a.LogDate)); }).slice(0, 5);
          var ik = U.Ini.isKpi(i), lm = modalForm('เพิ่มความคืบหน้า: ' + esc(i.Name), (ik ? '<div class="alert info small">🎯 ' + esc(U.Ini.kpiText(i)) + '</div>' : '') + '<div class="row3">' + fld('วันที่', 'date', U.todayBkk().toISOString().slice(0, 10), 'type="date"') + sel('สถานะ', 'status', i.Status, INI_ST) + (ik ? fld('ค่าที่ทำได้' + (i.KpiUnit ? ' (' + esc(i.KpiUnit) + ')' : ''), 'actual', i.KpiActual, 'type="number" step="any"', '<div class="hint" id="l-pv"></div>') : fld('ความคืบหน้า (%)', 'progress', i.Progress, 'type="number" min="0" max="100" step="any"')) + '</div><div class="field"><label class="req" for="f-text">ความคืบหน้า/สถานะล่าสุด</label><textarea id="f-text" name="text" rows="4" maxlength="1000"></textarea></div>' + (hist.length ? '<div class="small muted"><b>ล่าสุด:</b><br>' + hist.map(function (h) { return U.dateTH(h.LogDate) + ' — ' + esc(String(h.StatusText).slice(0, 90)); }).join('<br>') + '</div>' : ''),
            function (f) { var x = formData(f); x.id = i.InitiativeID; return call('addInitiativeLog', x).then(function (r) { U.toast(r.backdated ? 'บันทึกย้อนหลังแล้ว (มีบันทึกที่ใหม่กว่า จึงไม่เปลี่ยนค่าปัจจุบัน)' : 'บันทึกความคืบหน้าแล้ว'); App.refreshData().then(function () { return refresh(); }); }); }, { wide: true });
          if (ik) { var lf = $('#mf', lm), lp = function () { var v = lf.elements.actual.value; $('#l-pv').textContent = v === '' ? '' : '= ' + nf(Core.kpiProgress(i.KpiBaseline, i.KpiTarget, v), 1) + '%'; }; lf.oninput = lp; lp(); } }
      };
    }).catch(fail);
  };

  /* ----------------------------- หน่วยงาน ----------------------------- */
  PAGES.departments = function () {
    var ed = can('editor'); actions(ed ? '<button class="btn primary" id="d-add">＋ เพิ่มหน่วยงาน</button>' : '');
    call('listDepartments').then(function (rows) {
      var qv = '';
      body().innerHTML = '<div class="alert info small" style="margin-bottom:1rem">หน่วยงานที่ตั้ง PIN ไว้ ต้องกรอก PIN ทุกครั้งที่ส่งข้อมูล — ออก PIN ได้จากปุ่ม "ออก PIN ใหม่" (PIN แสดงครั้งเดียว) หากไม่ตั้ง PIN หน่วยงานสามารถส่งข้อมูลได้โดยเลือกชื่อหน่วยงาน (ข้อมูลยังต้องรออนุมัติ)</div><div class="toolbar" style="margin-bottom:.8rem"><input class="input grow" id="d-q" placeholder="ค้นหาหน่วยงาน"><span class="muted small">' + rows.length + ' หน่วยงาน</span></div><div id="d-tbl"></div>';
      var draw = function () {
        $('#d-tbl').innerHTML = table(['ลำดับ', 'หน่วยงาน', 'สถานะ', 'PIN', ''], rows.filter(function (d) { return !qv || d.DepartmentName.indexOf(qv) >= 0; }).map(function (d) {
          return '<tr><td>' + d.SortOrder + '</td><td>' + esc(d.DepartmentName) + '</td><td>' + (Number(d.IsActive) ? chip('a', { a: ['ใช้งาน', 'ok'] }) : chip('x', { x: ['ปิด', ''] })) + '</td><td>' + (d.HasPin ? chip('p', { p: ['ตั้งแล้ว', 'info'] }) : '<span class="muted small">ไม่มี</span>') + '</td><td class="r">' + (ed ? '<button class="btn sm" data-pin="' + d.DepartmentID + '">ออก PIN ใหม่</button> ' + (d.HasPin ? '<button class="btn sm" data-nopin="' + d.DepartmentID + '">ยกเลิก PIN</button> ' : '') + '<button class="btn sm" data-edit="' + d.DepartmentID + '">แก้ไข</button>' : '') + '</td></tr>';
        }));
      };
      draw(); $('#d-q').oninput = U.debounce(function (e) { qv = e.target.value.trim(); draw(); }, 200);
      var open = function (d) {
        d = d || { DepartmentName: '', IsActive: 1, SortOrder: rows.length + 1, Email: '' };
        modalForm(d.DepartmentID ? 'แก้ไขหน่วยงาน' : 'เพิ่มหน่วยงาน', fld('ชื่อหน่วยงาน', 'DepartmentName', d.DepartmentName, 'maxlength="160" required') + '<div class="row3">' + fld('ลำดับ', 'SortOrder', d.SortOrder, 'type="number"') + fld('อีเมลหน่วยงาน', 'Email', d.Email, 'type="email"') + '<label class="small" style="align-self:end"><input type="checkbox" name="IsActive" value="1"' + (Number(d.IsActive) ? ' checked' : '') + '> เปิดใช้งาน</label></div>', function (f) { var x = formData(f); x.IsActive = chk(f, 'IsActive'); x.DepartmentID = d.DepartmentID; return call('saveDepartment', { department: x }).then(function () { U.toast('บันทึกแล้ว'); App.refreshData().then(function () { return refresh(); }); }); });
      };
      var add = $('#d-add'); if (add) add.onclick = function () { open(null); };
      body().onclick = function (e) {
        var ed1 = e.target.closest('[data-edit]'), pn = e.target.closest('[data-pin]'), np = e.target.closest('[data-nopin]');
        if (ed1) open(rows.filter(function (x) { return x.DepartmentID === ed1.dataset.edit; })[0]);
        if (pn) U.confirm('ออก PIN ใหม่ให้หน่วยงานนี้? PIN เดิม (ถ้ามี) จะใช้ไม่ได้ทันที', 'ออก PIN').then(function (ok) { if (ok) call('issuePin', { id: pn.dataset.pin }).then(function (r) { U.modal('<div class="modal-h"><h3>PIN ใหม่ของหน่วยงาน</h3></div><p>แจ้ง PIN นี้ให้หน่วยงาน — <b>จะแสดงครั้งเดียวเท่านั้น</b></p><div class="center" style="font:700 2.6rem Prompt,sans-serif;letter-spacing:.3em;margin:1rem 0">' + esc(r.pin) + '</div><div class="toolbar" style="justify-content:flex-end"><button class="btn primary" onclick="U.closeModal()">รับทราบ</button></div>', { sticky: true }); refresh(); }).catch(fail); });
        if (np) U.confirm('ยกเลิก PIN ของหน่วยงานนี้?', 'ยกเลิก PIN', true).then(function (ok) { if (ok) call('issuePin', { id: np.dataset.nopin, clear: true }).then(function () { U.toast('ยกเลิก PIN แล้ว'); refresh(); }).catch(fail); });
      };
    }).catch(fail);
  };

  /* ----------------------------- ค่า GHG & ตั้งค่า ----------------------------- */
  PAGES.settings = function () {
    var ed = can('owner');
    call('listSettings').then(function (rows) {
      var groups = {}; rows.forEach(function (r) { (groups[r.Group] = groups[r.Group] || []).push(r); });
      body().innerHTML = (ed ? '' : '<div class="alert warn small" style="margin-bottom:1rem">เฉพาะ "เจ้าของระบบ" เท่านั้นที่แก้ไขค่าตั้งต้นได้</div>') + '<div class="alert info small" style="margin-bottom:1rem">การเปลี่ยนค่า kgCO₂e มีผลกับ <b>ทุกรายการย้อนหลัง</b> เพราะระบบคำนวณจากปริมาณ × ค่าปัจจุบัน — ระบบบันทึกการเปลี่ยนแปลงไว้ในบันทึกกิจกรรมทุกครั้ง</div><form id="sf2">' +
        Object.keys(groups).map(function (g) { return '<div class="card" style="margin-bottom:1.1rem"><h3>' + esc(g) + '</h3><div class="grid g2">' + groups[g].map(function (r) { return '<div class="field"><label for="s-' + r.Key + '">' + esc(r.Label) + (r.Unit ? ' <span class="muted small">(' + esc(r.Unit) + ')</span>' : '') + '</label><input id="s-' + r.Key + '" name="' + r.Key + '" ' + (r.Type === 'n' ? 'type="number" step="any" min="0"' : '') + ' value="' + esc(r.Value) + '" ' + (ed ? '' : 'disabled') + '>' + (r.Note ? '<div class="hint">' + esc(r.Note) + '</div>' : '') + '</div>'; }).join('') + '</div></div>'; }).join('') + (ed ? '<div class="toolbar" style="justify-content:flex-end"><button class="btn primary lg" type="submit">บันทึกการตั้งค่า</button></div>' : '') + '</form>';
      $('#sf2').onsubmit = function (e) { e.preventDefault(); var d = formData(e.target); call('saveSettings', { items: Object.keys(d).map(function (k) { return { Key: k, Value: d[k] }; }) }).then(function (r) { U.toast(r.changed ? 'บันทึก ' + r.changed + ' ค่าแล้ว' : 'ไม่มีการเปลี่ยนแปลง'); App.refreshData(); }).catch(fail); };
    }).catch(fail);
  };

  /* ----------------------------- ผู้ดูแลระบบ ----------------------------- */
  PAGES.admins = function () {
    if (!can('owner')) { body().innerHTML = '<div class="alert bad">ไม่มีสิทธิ์เข้าถึง</div>'; return; }
    actions('<button class="btn primary" id="a-add">＋ เพิ่มผู้ดูแล</button>');
    call('listAdmins').then(function (rows) {
      body().innerHTML = '<div class="alert info small" style="margin-bottom:1rem"><b>เจ้าของระบบ</b> ทำได้ทุกอย่าง · <b>ผู้ดูแล (แก้ไขได้)</b> อนุมัติ/แก้ไขข้อมูล โครงการ หน่วยงาน · <b>ดูอย่างเดียว</b> ดูรายงานและข้อมูลโดยแก้ไขไม่ได้</div>' + table(['ชื่อผู้ใช้', 'ชื่อที่แสดง', 'สิทธิ์', 'สถานะ', 'เข้าสู่ระบบล่าสุด', ''], rows.map(function (a) { return '<tr><td><b>' + esc(a.Username) + '</b></td><td>' + esc(a.DisplayName) + '</td><td>' + ROLE_TH[a.Role] + '</td><td>' + (Number(a.IsActive) ? chip('a', { a: ['ใช้งาน', 'ok'] }) : chip('x', { x: ['ปิด', 'bad'] })) + '</td><td class="small">' + U.dt(a.LastLoginAt) + '</td><td class="r"><button class="btn sm" data-edit="' + esc(a.Username) + '">แก้ไข</button></td></tr>'; }));
      var open = function (a) {
        a = a || { Username: '', DisplayName: '', Role: 'editor', IsActive: 1 };
        modalForm(a.Username ? 'แก้ไขผู้ดูแล' : 'เพิ่มผู้ดูแล', '<div class="row2">' + fld('ชื่อผู้ใช้', 'Username', a.Username, (a.Username ? 'readonly ' : '') + 'maxlength="40" required autocapitalize="none"') + fld('ชื่อที่แสดง', 'DisplayName', a.DisplayName, 'maxlength="80"') + '</div><div class="row2">' + sel('สิทธิ์', 'Role', a.Role, [['owner', ROLE_TH.owner], ['editor', ROLE_TH.editor], ['viewer', ROLE_TH.viewer]]) + fld(a.Username ? 'ตั้งรหัสผ่านใหม่ (เว้นว่างถ้าไม่เปลี่ยน)' : 'รหัสผ่านเริ่มต้น', 'Password', '', 'type="password" autocomplete="new-password"') + '</div><label class="small"><input type="checkbox" name="IsActive" value="1"' + (Number(a.IsActive) ? ' checked' : '') + '> เปิดใช้งานบัญชี</label>', function (f) { var x = formData(f); x.IsActive = chk(f, 'IsActive'); x.Username = a.Username || x.Username; return call('saveAdmin', { admin: x }).then(function () { U.toast('บันทึกแล้ว'); refresh(); }); });
      };
      $('#a-add').onclick = function () { open(null); };
      body().onclick = function (e) { var b = e.target.closest('[data-edit]'); if (b) open(rows.filter(function (x) { return x.Username === b.dataset.edit; })[0]); };
    }).catch(fail);
  };

  /* ----------------------------- บันทึกกิจกรรม ----------------------------- */
  PAGES.audit = function () {
    var page = A.tab.audit || 1;
    call('listAudit', { page: page }).then(function (r) {
      body().innerHTML = table(['เวลา', 'ผู้ใช้', 'การกระทำ', 'เป้าหมาย', 'รายละเอียด'], r.rows.map(function (a) { return '<tr><td class="small">' + U.dt(a.Time) + '</td><td>' + esc(a.Actor) + '</td><td><code>' + esc(a.Action) + '</code></td><td class="small">' + esc(a.Target) + '</td><td class="small">' + esc(a.Detail) + '</td></tr>'; })) + '<div class="pager"><span class="small muted">ทั้งหมด ' + nf(r.total) + ' รายการ</span><button class="btn sm" data-pg="-1" ' + (page <= 1 ? 'disabled' : '') + '>‹</button><span>หน้า ' + page + '/' + Math.max(1, Math.ceil(r.total / 60)) + '</span><button class="btn sm" data-pg="1" ' + (page * 60 >= r.total ? 'disabled' : '') + '>›</button></div>';
      body().onclick = function (e) { var b = e.target.closest('[data-pg]'); if (b) { A.tab.audit = page + Number(b.dataset.pg); PAGES.audit(); } };
    }).catch(fail);
  };

  w.addEventListener('env:auth-lost', function () { A.user = null; A.ov = null; });
  w.Admin = { render: render };
})(window);
