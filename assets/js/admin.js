/* หน้าผู้ดูแลระบบ: อนุมัติ/บันทึก/แก้ไขข้อมูล, โครงการ, เป้าหมาย, ตั้งค่า GHG, สมาชิก, หน่วยงาน, ผู้ดูแล, บันทึกกิจกรรม */
(function (w) {
  'use strict';
  var $ = U.$, $$ = U.$$, esc = U.esc, nf = U.n, auto = U.auto;
  var A = { user: null, ov: null, ovAt: 0, rf: { status: 'pending', project: '', year: '', group: '', q: '', page: 1 }, view: null, parts: [], q: {}, tab: {} };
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
  function ico(n) { return { dashboard: '📊', approvals: '✅', requests: '🧴', records: '🗂️', members: '👥', projects: '🌿', initiatives: '📌', departments: '🏥', settings: '⚙️', admins: '🔐', audit: '🧾', inquiries: '💬' }[n] || '•'; }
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
  var NAVS = [['ภาพรวม', [['dashboard', 'ภาพรวม']]], ['งานประจำ', [['approvals', 'รออนุมัติ'], ['requests', 'คำขอรับผลิตภัณฑ์'], ['records', 'ข้อมูลที่บันทึก'], ['members', 'สมาชิก (ประชาชน/บริษัท)'], ['inquiries', 'ข้อความสอบถาม']]], ['จัดการโครงการ', [['projects', 'โครงการย่อย & เป้าหมาย'], ['initiatives', 'โครงการหลัก (ติดตาม)'], ['departments', 'หน่วยงาน & PIN']]], ['ระบบ', [['settings', 'ค่า GHG & ตั้งค่า'], ['admins', 'ผู้ดูแลระบบ'], ['audit', 'บันทึกกิจกรรม']]]];
  var TITLES = { dashboard: 'ภาพรวมระบบ', approvals: 'รออนุมัติ', requests: 'คำขอรับผลิตภัณฑ์ (EM / ปุ๋ยหมัก)', records: 'ข้อมูลที่บันทึก', members: 'สมาชิก', inquiries: 'ข้อความสอบถาม', projects: 'โครงการย่อย & เป้าหมาย', initiatives: 'โครงการหลัก (ติดตามความก้าวหน้า)', departments: 'หน่วยงาน & PIN', settings: 'ค่า GHG & การตั้งค่า', admins: 'ผู้ดูแลระบบ', audit: 'บันทึกกิจกรรม' };
  function shell(page) {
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
    var o = A.ov, set = o.settings, cy = U.todayBkk().getUTCFullYear(), r = Core.periodRange('calendar', cy);
    var s = Core.summarize(o.agg, o.projects, set, r), c = U.co2(s.total.co2), months = []; for (var m = 1; m <= 12; m++) months.push(m);
    var withCo2 = o.projects.filter(function (p) { return s.byProject[p.ProjectKey].co2 > 0; });
    var chart = Charts.bars({ labels: months.map(function (m) { return U.MSHORT[m - 1]; }), stacked: true, unit: 'kgCO₂e', series: withCo2.map(function (p) { return { name: p.Label, color: p.Color, values: months.map(function (m) { var b = s.byMonth[cy + '-' + m]; return b && b.byProject[p.ProjectKey] ? b.byProject[p.ProjectKey].co2 : 0; }) }; }), height: 240 });
    var latest = o.latestPending.map(function (x) { var p = proj(x.ProjectKey) || {}; return '<tr><td>' + esc((p.Emoji || '') + ' ' + (p.Label || x.ProjectKey)) + '</td><td>' + esc(x.SubmitterName || '-') + '<div class="small muted">' + GL[x.SubmitterType] + '</div></td><td class="r num">' + auto(x.Qty) + ' ' + esc(x.Unit) + '</td><td class="r"><button class="btn sm primary" data-q="approved" data-id="' + x.RecordID + '">อนุมัติ</button></td></tr>'; });
    var tile = function (l, v, ic, href, color) { return '<a class="kpi tilt" href="' + href + '" style="--c:' + color + ';color:inherit"><div class="ico">' + ic + '</div><div class="v">' + v + '</div><div class="l">' + l + '</div></a>'; };
    body().innerHTML = '<div class="grid g4" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">' + tile('ข้อมูลรออนุมัติ', o.pending.records, '⏳', '#/admin/approvals', '#f59e0b') + tile('ใบสมัครสมาชิกรอตรวจ', o.pending.members, '👥', '#/admin/members', '#2563eb') + tile('คำขอรับผลิตภัณฑ์รอพิจารณา', o.pending.requests, '🧴', '#/admin/requests', '#0d9488') + tile('ข้อความรอตอบ', o.pending.inquiries, '💬', '#/admin/inquiries', '#7c3aed') + tile('รายการข้อมูลทั้งหมด', nf(o.totalRecords), '🗂️', '#/admin/records?status=', '#10b981') + '</div>' +
      '<div class="grid g-split" style="margin-top:1.1rem"><div class="card"><h3>ก๊าซเรือนกระจกที่ลดได้ ปี พ.ศ. ' + U.be(cy) + ' — รวม <b>' + c.t + ' ' + c.u + '</b></h3>' + chart + '</div><div class="card"><h3>รออนุมัติล่าสุด</h3>' + table(['โครงการ', 'ผู้ส่ง', '>ปริมาณ', ''], latest, 'ไม่มีรายการรออนุมัติ 🎉') + '</div></div>' +
      '<div class="card" style="margin-top:1.1rem"><h3>กิจกรรมล่าสุดในระบบ</h3>' + table(['เวลา', 'ผู้ใช้', 'การกระทำ', 'รายละเอียด'], o.audit.map(function (a) { return '<tr><td class="small">' + U.dt(a.Time) + '</td><td>' + esc(a.Actor) + '</td><td><code>' + esc(a.Action) + '</code></td><td class="small">' + esc(a.Target) + ' ' + esc(a.Detail) + '</td></tr>'; })) + '</div>';
    body().onclick = function (e) { var b = e.target.closest('[data-q]'); if (!b || !can('editor')) return; call('reviewRecords', { ids: [b.dataset.id], decision: b.dataset.q }).then(function () { U.toast('อนุมัติแล้ว'); App.refreshData().then(function () { refresh(); }); }).catch(fail); };
    if (!can('editor')) $$('[data-q]').forEach(function (b) { b.remove(); });
  };

  /* ----------------------------- ข้อมูลที่บันทึก / รออนุมัติ ----------------------------- */
  PAGES.approvals = function () { A.rf.status = 'pending'; A.rf.page = 1; recordsPage(true); };
  PAGES.records = function () { if (A.q.status != null) A.rf.status = A.q.status; recordsPage(false); };
  function recordsPage(approvals) {
    var f = A.rf, ed = can('editor');
    actions((ed ? '<button class="btn primary" id="r-add">＋ เพิ่มข้อมูล</button>' : '') + '<button class="btn" id="r-csv">⬇️ ส่งออก CSV</button>');
    body().innerHTML = '<div class="card"><div class="toolbar" id="r-filters">' +
      (approvals ? '' : '<select class="input" id="rf-status" style="width:auto"><option value="">ทุกสถานะ</option>' + Object.keys(REC_ST).map(function (k) { return '<option value="' + k + '"' + (f.status === k ? ' selected' : '') + '>' + REC_ST[k][0] + '</option>'; }).join('') + '</select>') +
      '<select class="input" id="rf-project" style="width:auto"><option value="">ทุกโครงการ</option>' + projects().map(function (p) { return '<option value="' + p.ProjectKey + '"' + (f.project === p.ProjectKey ? ' selected' : '') + '>' + esc(p.Label) + '</option>'; }).join('') + '</select>' +
      '<select class="input" id="rf-group" style="width:auto"><option value="">ทุกกลุ่ม</option>' + Core.GROUPS.map(function (g) { return '<option value="' + g + '"' + (f.group === g ? ' selected' : '') + '>' + GL[g] + '</option>'; }).join('') + '</select>' +
      '<input class="input" id="rf-year" type="number" placeholder="ปี ค.ศ." style="width:110px" value="' + esc(f.year) + '"><input class="input grow" id="rf-q" placeholder="ค้นหา ชื่อ/หน่วยงาน/รหัส/หมายเหตุ" value="' + esc(f.q) + '"></div></div>' +
      (ed ? '<div class="toolbar no-print" id="r-bulk" style="margin:.8rem 0"><span class="small muted" id="r-sel">เลือก 0 รายการ</span><button class="btn sm primary" data-bulk="approved">✓ อนุมัติ</button><button class="btn sm" data-bulk="rejected">✕ ไม่อนุมัติ</button><button class="btn sm danger" data-bulk="delete">🗑 ลบ</button></div>' : '<div style="height:.8rem"></div>') + '<div id="r-table"><div class="skeleton"></div></div>';
    var load = function () {
      call('listRecords', { project: f.project, status: f.status, group: f.group, year: f.year, q: f.q, page: f.page, pageSize: 40 }).then(function (r) {
        var pages = Math.max(1, Math.ceil(r.total / 40));
        $('#r-table').innerHTML = '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + (ed ? '<th><input type="checkbox" id="r-all" aria-label="เลือกทั้งหมด"></th>' : '') + '<th>ส่งเมื่อ</th><th>โครงการ</th><th>ช่วงเวลา</th><th>ผู้ส่ง</th><th class="r">ปริมาณ</th><th class="r">มูลค่า</th><th>สถานะ</th><th></th></tr></thead><tbody>' +
          (r.rows.map(function (x) {
            var p = proj(x.ProjectKey) || { Label: x.ProjectKey, Emoji: '' };
            return '<tr>' + (ed ? '<td><input type="checkbox" class="r-chk" value="' + x.RecordID + '"></td>' : '') + '<td class="small">' + U.dt(x.CreatedAt) + '<div class="muted">' + esc(x.RecordID) + '</div></td><td>' + esc(p.Emoji + ' ' + p.Label) + (x.Kind === 'revenue' ? ' <span class="chip info">รายได้</span>' : '') + (x.Category ? '<div class="small muted">' + esc(x.Category) + '</div>' : '') + '</td><td class="small">' + U.dateTH(x.Date) + '</td><td>' + esc(x.SubmitterName || '-') + '<div class="small muted">' + GL[x.SubmitterType] + (x.DeptName && x.DeptName !== x.SubmitterName ? ' · ' + esc(x.DeptName) : '') + '</div></td><td class="r num">' + (x.Kind === 'revenue' ? '' : auto(x.Qty) + ' ' + esc(x.Unit) + (x.Qty2 ? '<div class="small muted">' + auto(x.Qty2) + '</div>' : '')) + '</td><td class="r num">' + (x.Amount ? nf(x.Amount) : '') + '</td><td>' + chip(x.Status) + '</td><td class="r">' + (ed ? '<button class="btn sm" data-edit="' + x.RecordID + '">แก้ไข</button>' : '') + '</td></tr>';
          }).join('') || '<tr><td colspan="9" class="center muted" style="padding:2rem">ไม่พบข้อมูล</td></tr>') + '</tbody></table></div><div class="pager"><span class="small muted">ทั้งหมด ' + nf(r.total) + ' รายการ</span><button class="btn sm" data-pg="-1" ' + (f.page <= 1 ? 'disabled' : '') + '>‹</button><span>หน้า ' + f.page + '/' + pages + '</span><button class="btn sm" data-pg="1" ' + (f.page >= pages ? 'disabled' : '') + '>›</button></div>';
        A.rows = r.rows; selCount();
      }).catch(fail);
    };
    var selCount = function () { var n = $$('.r-chk:checked').length; var el = $('#r-sel'); if (el) el.textContent = 'เลือก ' + n + ' รายการ'; };
    load();
    var dq = U.debounce(function () { f.q = $('#rf-q').value; f.page = 1; load(); }, 300);
    $('#r-filters').oninput = function (e) { if (e.target.id === 'rf-q') dq(); };
    $('#r-filters').onchange = function (e) { var m = { 'rf-status': 'status', 'rf-project': 'project', 'rf-group': 'group', 'rf-year': 'year' }[e.target.id]; if (m) { f[m] = e.target.value; f.page = 1; load(); } };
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
      call('listRecords', { project: f.project, status: f.status, group: f.group, year: f.year, q: f.q, all: true, pageSize: 20000 }).then(function (r) {
        var rows = [['รหัส', 'วันที่', 'ปี', 'เดือน', 'โครงการ', 'ประเภท', 'กลุ่มผู้ส่ง', 'ผู้ส่ง', 'หน่วยงาน', 'รายการ', 'หมวด', 'ปริมาณ', 'หน่วย', 'ปริมาณ2', 'มูลค่า', 'หมายเหตุ', 'สถานะ', 'ส่งเมื่อ']];
        r.rows.forEach(function (x) { rows.push([x.RecordID, x.Date, x.Year, x.Month, (proj(x.ProjectKey) || {}).Label || x.ProjectKey, x.Kind, GL[x.SubmitterType], x.SubmitterName, x.DeptName, x.Item, x.Category, x.Qty, x.Unit, x.Qty2, x.Amount, x.Note, (REC_ST[x.Status] || [x.Status])[0], x.CreatedAt]); });
        U.csv('records_' + new Date().toISOString().slice(0, 10) + '.csv', rows);
      }).catch(fail);
    };
  }
  function recordModal(r) {
    var isNew = !r, now = U.todayBkk(); r = r || { ProjectKey: projects()[0].ProjectKey, Kind: 'collect', Year: now.getUTCFullYear(), Month: now.getUTCMonth() + 1, SubmitterType: 'dept', Status: 'approved', Qty: '', Qty2: '', Amount: '', Date: '' };
    var p = proj(r.ProjectKey);
    modalForm(isNew ? 'เพิ่มข้อมูล' : 'แก้ไขข้อมูล ' + esc(r.RecordID),
      '<div class="row2">' + sel('โครงการ', 'ProjectKey', r.ProjectKey, projects().map(function (x) { return [x.ProjectKey, x.Emoji + ' ' + x.Label]; })) + sel('ประเภทรายการ', 'Kind', r.Kind, [['collect', 'ปริมาณ/กิจกรรม'], ['revenue', 'รายได้จากการจำหน่าย']]) + '</div>' +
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
  PAGES.projects = function () {
    var tab = A.tab.projects || 'list', ed = can('editor');
    actions(ed && tab === 'list' ? '<button class="btn primary" id="p-add">＋ เพิ่มโครงการ</button>' : '');
    body().innerHTML = '<div class="tabs"><button data-tab="list" class="' + (tab === 'list' ? 'on' : '') + '">รายการโครงการ</button><button data-tab="targets" class="' + (tab === 'targets' ? 'on' : '') + '">เป้าหมายรายเดือน</button></div><div id="pt-body"></div>';
    body().onclick = function (e) { var t = e.target.closest('[data-tab]'); if (t) { A.tab.projects = t.dataset.tab; PAGES.projects(); } };
    if (tab === 'list') {
      $('#pt-body').innerHTML = table(['ลำดับ', 'โครงการ', 'ตัวชี้วัด', 'เปิดรับข้อมูลจาก', 'สถานะ', ''], projects().map(function (p) {
        var g = Core.GROUPS.filter(function (x) { return Core.truthy(p[Core.GROUP_FLAG[x]]); }).map(function (x) { return GL[x]; }).join(', ') || '-';
        return '<tr><td>' + p.SortOrder + '</td><td><span class="sw" style="background:' + esc(p.Color) + '"></span>' + esc(p.Emoji + ' ' + p.Label) + '<div class="small muted">' + esc(p.ProjectKey) + ' · ' + (p.Mode === 'monthly' ? 'รายงานรายเดือน' : 'บันทึกรายครั้ง') + '</div></td><td class="small">' + esc((Core.METRIC_INFO[p.Metric] || {}).label || p.Metric) + '<div class="muted">หน่วย: ' + esc(p.Units) + '</div></td><td class="small">' + g + '</td><td>' + (Core.truthy(p.Visible) ? chip('show', { show: ['แสดงบนเว็บ', 'ok'] }) : chip('hide', { hide: ['ซ่อน', ''] })) + (Core.truthy(p.IsOpen) ? ' ' + chip('open', { open: ['เปิดรับข้อมูล', 'info'] }) : '') + (p.AutoApprove ? '<div class="small muted">อนุมัติอัตโนมัติ: ' + esc(Core.splitList(p.AutoApprove).map(function (x) { return GL[x]; }).join(', ')) + '</div>' : '') + '</td><td class="r">' + (ed ? '<button class="btn sm" data-edit="' + p.ProjectKey + '">แก้ไข</button>' : '') + '</td></tr>';
      }));
      var addb = $('#p-add'); if (addb) addb.onclick = function () { projectModal(null); };
      $('#pt-body').onclick = function (e) { var b = e.target.closest('[data-edit]'); if (b) projectModal(proj(b.dataset.edit)); };
    } else targetsTab();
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
    var ed = can('editor'), cy = U.todayBkk().getUTCFullYear(), st = A.tab.tg || (A.tab.tg = { p: projects()[0].ProjectKey, y: cy });
    var tg = A.ov.targets.filter(function (t) { return t.ProjectKey === st.p && Number(t.Year) === Number(st.y); }), vals = []; for (var m = 1; m <= 12; m++) { var t = tg.filter(function (x) { return Number(x.Month) === m; })[0]; vals.push(t ? t.Value : 0); }
    var p = proj(st.p), unit = Core.primaryUnit(p);
    $('#pt-body').innerHTML = '<div class="card"><div class="toolbar"><select class="input" id="tg-p" style="width:auto">' + projects().map(function (x) { return '<option value="' + x.ProjectKey + '"' + (x.ProjectKey === st.p ? ' selected' : '') + '>' + esc(x.Emoji + ' ' + x.Label) + '</option>'; }).join('') + '</select><input class="input" id="tg-y" type="number" value="' + st.y + '" style="width:110px" aria-label="ปี ค.ศ."><span class="muted small">หน่วยเป้าหมาย: <b>' + esc(unit) + '</b> (' + esc((Core.METRIC_INFO[p.Metric] || {}).label || '') + ') · ปี พ.ศ. ' + U.be(st.y) + '</span></div><form id="tf" style="margin-top:1rem"><div class="tgrid">' + vals.map(function (v, i) { return '<div class="field"><label for="tg' + i + '">' + U.MONTHS[i] + '</label><input id="tg' + i + '" name="m' + i + '" type="number" min="0" step="any" value="' + v + '" ' + (ed ? '' : 'disabled') + '></div>'; }).join('') + '</div>' + (ed ? '<div class="toolbar" style="margin-top:1rem"><button class="btn" type="button" id="tg-fill">ใส่ค่าเดียวกันทุกเดือน</button><button class="btn primary" type="submit">บันทึกเป้าหมาย</button></div>' : '') + '</form></div>';
    $('#tg-p').onchange = function (e) { st.p = e.target.value; targetsTab(); }; $('#tg-y').onchange = function (e) { st.y = Number(e.target.value); targetsTab(); };
    var fill = $('#tg-fill'); if (fill) fill.onclick = function () { var v = prompt('เป้าหมายต่อเดือน (' + unit + ')', vals[0] || ''); if (v == null) return; $$('#tf input').forEach(function (i) { i.value = Number(v) || 0; }); };
    $('#tf').onsubmit = function (e) { e.preventDefault(); var values = $$('#tf input').map(function (i) { return Number(i.value) || 0; }); call('saveTargets', { project: st.p, year: st.y, values: values }).then(function () { U.toast('บันทึกเป้าหมายแล้ว'); App.refreshData().then(function () { return ensureOverview(true); }).then(function () { targetsTab(); }); }).catch(fail); };
  }


  /* ----------------------------- คำขอรับผลิตภัณฑ์ ----------------------------- */
  var REQ_ST = { pending: ['รอพิจารณา', 'warn'], approved: ['อนุมัติแล้ว', 'info'], ready: ['พร้อมให้รับ', 'ok'], received: ['รับแล้ว', 'ok'], rejected: ['ไม่อนุมัติ', 'bad'], cancelled: ['ยกเลิก', ''] };
  PAGES.requests = function () {
    var ed = can('editor'), st = A.tab.rq || (A.tab.rq = { status: 'pending', project: '' });
    call('listRequests', { status: st.status, project: st.project }).then(function (rows) {
      body().innerHTML = '<div class="card"><div class="toolbar"><select class="input" id="rq-st" style="width:auto"><option value="">ทุกสถานะ</option>' + Object.keys(REQ_ST).map(function (k) { return '<option value="' + k + '"' + (st.status === k ? ' selected' : '') + '>' + REQ_ST[k][0] + '</option>'; }).join('') + '</select><select class="input" id="rq-p" style="width:auto"><option value="">ทุกผลิตภัณฑ์</option>' + projects().filter(function (p) { return Core.truthy(p.Requestable); }).map(function (p) { return '<option value="' + p.ProjectKey + '"' + (st.project === p.ProjectKey ? ' selected' : '') + '>' + esc(p.Label) + '</option>'; }).join('') + '</select><span class="grow"></span><button class="btn sm" id="rq-csv">⬇️ CSV</button></div></div><br>' +
        table(['รหัส / วันที่ส่ง', 'ผลิตภัณฑ์', 'ผู้ขอ', 'ติดต่อ', '>ขอ', 'วัตถุประสงค์ / สถานที่', 'สถานะ', ''], rows.map(function (r) {
          var p = proj(r.ProjectKey) || { Label: r.ProjectKey, Emoji: '' };
          return '<tr><td><b>' + esc(r.RequestID) + '</b><div class="small muted">' + U.dt(r.CreatedAt) + '</div></td><td>' + esc(p.Emoji + ' ' + p.Label) + '</td><td>' + esc(r.Name) + '<div class="small muted">' + GL[r.Group] + (r.Org ? ' · ' + esc(r.Org) : '') + '</div></td><td class="small">' + esc(r.Phone) + (r.Email ? '<br>' + esc(r.Email) : '') + '</td><td class="r num">' + auto(r.Qty) + ' ' + esc(r.Unit) + (r.WantedDate ? '<div class="small muted">รับ ' + U.dateTH(r.WantedDate) + '</div>' : '') + '</td><td class="small">' + esc(r.Purpose) + (r.Place ? '<div class="muted">' + esc(r.Place) + '</div>' : '') + (r.Note ? '<div class="muted">' + esc(r.Note) + '</div>' : '') + '</td><td>' + chip(r.Status, REQ_ST) + (r.Status === 'received' ? '<div class="small">รับ ' + auto(r.ConfirmedQty) + ' ' + esc(r.Unit) + '</div>' : '') + (r.AdminNote ? '<div class="small muted">' + esc(r.AdminNote) + '</div>' : '') + '</td><td class="r">' + (ed && ['pending', 'approved', 'ready'].indexOf(r.Status) >= 0 ? '<button class="btn sm primary" data-rv="' + r.RequestID + '">ดำเนินการ</button>' : '') + '</td></tr>';
        }), 'ไม่มีคำขอ');
      $('#rq-st').onchange = function (e) { st.status = e.target.value; PAGES.requests(); }; $('#rq-p').onchange = function (e) { st.project = e.target.value; PAGES.requests(); };
      $('#rq-csv').onclick = function () { var out = [['รหัส', 'ส่งเมื่อ', 'ผลิตภัณฑ์', 'กลุ่ม', 'ชื่อ', 'หน่วยงาน/องค์กร', 'โทร', 'อีเมล', 'ขอ', 'หน่วย', 'รับจริง', 'วัตถุประสงค์', 'สถานที่', 'วันที่ต้องการ', 'สถานะ', 'หมายเหตุผู้ดูแล']]; rows.forEach(function (r) { out.push([r.RequestID, r.CreatedAt, (proj(r.ProjectKey) || {}).Label, GL[r.Group], r.Name, r.Org, r.Phone, r.Email, r.Qty, r.Unit, r.ConfirmedQty, r.Purpose, r.Place, r.WantedDate, (REQ_ST[r.Status] || [r.Status])[0], r.AdminNote]); }); U.csv('requests_' + new Date().toISOString().slice(0, 10) + '.csv', out); };
      body().onclick = function (e) {
        var b = e.target.closest('[data-rv]'); if (!b) return; var r = rows.filter(function (x) { return x.RequestID === b.dataset.rv; })[0];
        modalForm('คำขอ ' + esc(r.RequestID) + ' — ' + esc(r.Name), '<p class="small muted">ขอ ' + auto(r.Qty) + ' ' + esc(r.Unit) + ' · ' + esc(r.Purpose) + ' · โทร ' + esc(r.Phone) + '</p>' + sel('ดำเนินการ', 'status', r.Status === 'pending' ? 'approved' : r.Status === 'approved' ? 'ready' : 'received', [['approved', 'อนุมัติ'], ['ready', 'พร้อมให้รับ (แจ้งผู้ขอแล้ว)'], ['received', 'ส่งมอบแล้ว (บันทึกยอดแจกจ่าย)'], ['rejected', 'ไม่อนุมัติ'], ['cancelled', 'ยกเลิก']]) + fld('จำนวนที่ส่งมอบจริง (' + esc(r.Unit) + ') — ใช้เมื่อเลือก "ส่งมอบแล้ว"', 'confirmedQty', r.Qty, 'type="number" min="0" step="any"') + fld('ข้อความถึงผู้ขอ (เช่น วัน-เวลา-จุดรับ / เหตุผลที่ไม่อนุมัติ)', 'note', r.AdminNote, 'maxlength="300"'),
          function (f) { var d = formData(f); d.id = r.RequestID; return call('reviewRequest', d).then(function () { U.toast('บันทึกแล้ว'); App.refreshData(); refresh(); }); });
      };
    }).catch(fail);
  };
  /* ----------------------------- โครงการหลัก ----------------------------- */
  var INI_ST = [['planned', 'วางแผน'], ['ongoing', 'กำลังดำเนินการ'], ['delayed', 'ล่าช้า'], ['done', 'เสร็จสมบูรณ์']], INI_CHIP = { ongoing: ['กำลังดำเนินการ', 'info'], delayed: ['ล่าช้า', 'bad'], done: ['เสร็จสมบูรณ์', 'ok'], planned: ['วางแผน', ''] };
  PAGES.initiatives = function () {
    var ed = can('editor'); actions(ed ? '<button class="btn primary" id="i-add">＋ เพิ่มโครงการหลัก</button>' : '');
    call('listInitiatives').then(function (d) {
      body().innerHTML = table(['โครงการ', 'หน่วยงาน', 'กำหนดเสร็จ', 'สถานะ', '>ความคืบหน้า', ''], d.items.map(function (i) {
        return '<tr><td><b>' + esc(i.Name) + '</b><div class="small muted">' + esc(i.Category) + (Number(i.IsArchived) ? ' · เก็บถาวร' : '') + '</div></td><td class="small">' + esc(i.Department) + '<div class="muted">' + esc(i.Owner) + '</div></td><td class="small">' + U.dateTH(i.TargetDate) + '</td><td>' + chip(i.Status, INI_CHIP) + '</td><td class="r num">' + nf(i.Progress) + '%<div class="bar" style="width:90px;margin-left:auto;--c:#2563eb"><i style="width:' + i.Progress + '%"></i></div></td><td class="r">' + (ed ? '<button class="btn sm" data-log="' + i.InitiativeID + '">+ ความคืบหน้า</button> <button class="btn sm" data-edit="' + i.InitiativeID + '">แก้ไข</button>' : '') + '</td></tr>';
      }));
      var open = function (i) {
        i = i || { Name: '', Category: '', Department: '', Owner: '', StartDate: '', TargetDate: '', Status: 'planned', Progress: 0, Description: '', Stage: '', LinkedKey: '', IsArchived: 0, SortOrder: d.items.length + 1 };
        modalForm(i.InitiativeID ? 'แก้ไขโครงการหลัก' : 'เพิ่มโครงการหลัก', fld('ชื่อโครงการ', 'Name', i.Name, 'maxlength="200" required') + '<div class="row3">' + fld('หมวด', 'Category', i.Category, 'list="dl-icat" maxlength="60"') + fld('หน่วยงาน', 'Department', i.Department, 'maxlength="160"') + fld('ผู้รับผิดชอบ (ไม่แสดงสาธารณะ)', 'Owner', i.Owner, 'maxlength="120"') + '</div><datalist id="dl-icat"><option>พลังงาน<option>การจัดการน้ำ<option>การจัดการขยะ<option>การจัดการทรัพยากร</datalist>' +
          '<div class="row3">' + fld('วันเริ่ม', 'StartDate', i.StartDate, 'type="date"') + fld('กำหนดเสร็จ', 'TargetDate', i.TargetDate, 'type="date"') + fld('ขั้นตอนปัจจุบัน', 'Stage', i.Stage, 'maxlength="80"') + '</div>' +
          '<div class="row3">' + sel('สถานะ', 'Status', i.Status, INI_ST) + fld('ความคืบหน้า (%)', 'Progress', i.Progress, 'type="number" min="0" max="100"') + sel('เชื่อมกับโครงการย่อย', 'LinkedKey', i.LinkedKey, [['', '— ไม่เชื่อม —']].concat(projects().map(function (p) { return [p.ProjectKey, p.Label]; }))) + '</div>' +
          '<div class="field"><label for="f-Description">รายละเอียด</label><textarea id="f-Description" name="Description" rows="3" maxlength="1000">' + esc(i.Description) + '</textarea></div><div class="row2">' + fld('ลำดับ', 'SortOrder', i.SortOrder, 'type="number"') + '<label class="small" style="align-self:end"><input type="checkbox" name="IsArchived" value="1"' + (Number(i.IsArchived) ? ' checked' : '') + '> เก็บถาวร (ซ่อนจากรายการหลัก)</label></div>',
          function (f) { var x = formData(f); x.IsArchived = chk(f, 'IsArchived'); x.InitiativeID = i.InitiativeID; return call('saveInitiative', { initiative: x }).then(function () { U.toast('บันทึกแล้ว'); App.refreshData().then(function () { return refresh(); }); }); }, { wide: true });
      };
      var add = $('#i-add'); if (add) add.onclick = function () { open(null); };
      body().onclick = function (e) {
        var b = e.target.closest('[data-edit]'), l = e.target.closest('[data-log]');
        if (b) open(d.items.filter(function (x) { return x.InitiativeID === b.dataset.edit; })[0]);
        if (l) { var i = d.items.filter(function (x) { return x.InitiativeID === l.dataset.log; })[0], hist = d.logs.filter(function (x) { return x.InitiativeID === i.InitiativeID; }).sort(function (a, c) { return String(c.LogDate).localeCompare(String(a.LogDate)); }).slice(0, 5);
          modalForm('เพิ่มความคืบหน้า: ' + esc(i.Name), '<div class="row3">' + fld('วันที่', 'date', U.todayBkk().toISOString().slice(0, 10), 'type="date"') + sel('สถานะ', 'status', i.Status, INI_ST) + fld('ความคืบหน้า (%)', 'progress', i.Progress, 'type="number" min="0" max="100"') + '</div><div class="field"><label class="req" for="f-text">ความคืบหน้า/สถานะล่าสุด</label><textarea id="f-text" name="text" rows="4" maxlength="1000"></textarea></div>' + (hist.length ? '<div class="small muted"><b>ล่าสุด:</b><br>' + hist.map(function (h) { return U.dateTH(h.LogDate) + ' — ' + esc(String(h.StatusText).slice(0, 90)); }).join('<br>') + '</div>' : ''),
            function (f) { var x = formData(f); x.id = i.InitiativeID; return call('addInitiativeLog', x).then(function () { U.toast('บันทึกความคืบหน้าแล้ว'); App.refreshData().then(function () { return refresh(); }); }); }, { wide: true }); }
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
