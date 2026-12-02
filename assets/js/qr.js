/* QR code (สร้างในเบราว์เซอร์ ไม่พึ่งเว็บภายนอก — ลิงก์ไม่รั่วไปยังบริการอื่น) + หน้าต่างแชร์/พิมพ์โปสเตอร์
   QR: โหมดไบต์ (UTF-8), แก้ไขข้อผิดพลาดระดับ M, เวอร์ชัน 1–15 (ลิงก์ได้ไม่เกิน ~410 ตัวอักษร) */
(function (w) {
  'use strict';
  var ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24];
  var NUM_BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10];

  function rawModules(v) { var r = (16 * v + 128) * v + 64; if (v >= 2) { var n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; }
  function dataCodewords(v) { return Math.floor(rawModules(v) / 8) - ECC_PER_BLOCK[v] * NUM_BLOCKS[v]; }
  function mul(x, y) { var z = 0; for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; }
  function divisor(deg) { var r = []; for (var i = 0; i < deg - 1; i++) r.push(0); r.push(1); var root = 1; for (i = 0; i < deg; i++) { for (var j = 0; j < r.length; j++) { r[j] = mul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; }
  function remainder(data, div) { var r = div.map(function () { return 0; }); data.forEach(function (b) { var f = b ^ r.shift(); r.push(0); div.forEach(function (c, i) { r[i] ^= mul(c, f); }); }); return r; }
  function bit(x, i) { return ((x >>> i) & 1) !== 0; }

  function encode(text) {
    var bytes = Array.prototype.slice.call(new TextEncoder().encode(String(text))), v;
    for (v = 1; v <= 15; v++) { if (4 + (v <= 9 ? 8 : 16) + bytes.length * 8 <= dataCodewords(v) * 8) break; }
    if (v > 15) throw new Error('ลิงก์ยาวเกินไปสำหรับ QR');
    var bits = []; function put(val, n) { for (var i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    put(4, 4); put(bytes.length, v <= 9 ? 8 : 16); bytes.forEach(function (b) { put(b, 8); });
    var cap = dataCodewords(v) * 8; put(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0);
    for (var pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) put(pad, 8);
    var data = []; for (var i = 0; i < bits.length; i += 8) { var b = 0; for (var k = 0; k < 8; k++) b = (b << 1) | bits[i + k]; data.push(b); }
    // แบ่งบล็อก + Reed-Solomon + สลับ
    var nb = NUM_BLOCKS[v], el = ECC_PER_BLOCK[v], raw = Math.floor(rawModules(v) / 8), nShort = nb - raw % nb, shortLen = Math.floor(raw / nb), div = divisor(el), blocks = [], p = 0;
    for (i = 0; i < nb; i++) { var dat = data.slice(p, p + shortLen - el + (i < nShort ? 0 : 1)); p += dat.length; var ecc = remainder(dat, div); if (i < nShort) dat.push(0); blocks.push(dat.concat(ecc)); }
    var all = []; for (i = 0; i < blocks[0].length; i++) blocks.forEach(function (bl, j) { if (i !== shortLen - el || j >= nShort) all.push(bl[i]); });
    return build(v, all);
  }

  function build(ver, codewords) {
    var size = ver * 4 + 17, mod = [], fn = [], i, j;
    for (i = 0; i < size; i++) { mod.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    function setFn(x, y, d) { mod[y][x] = d; fn[y][x] = true; }
    for (i = 0; i < size; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0); }
    function finder(x, y) { for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var d = Math.max(Math.abs(dx), Math.abs(dy)), xx = x + dx, yy = y + dy; if (xx >= 0 && xx < size && yy >= 0 && yy < size) setFn(xx, yy, d !== 2 && d !== 4); } }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    var pos = []; if (ver > 1) { var na = Math.floor(ver / 7) + 2, step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2; pos = [6]; for (var q = size - 7; pos.length < na; q -= step) pos.splice(1, 0, q); }
    pos.forEach(function (a, ai) { pos.forEach(function (b, bi) { if ((ai === 0 && bi === 0) || (ai === 0 && bi === pos.length - 1) || (ai === pos.length - 1 && bi === 0)) return; for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) setFn(a + dx, b + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }); });
    function format(mask) {
      var d = (0 << 3) | mask, rem = d; for (var k = 0; k < 10; k++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      var bits = ((d << 10) | rem) ^ 0x5412;
      for (k = 0; k <= 5; k++) setFn(8, k, bit(bits, k)); setFn(8, 7, bit(bits, 6)); setFn(8, 8, bit(bits, 7)); setFn(7, 8, bit(bits, 8));
      for (k = 9; k < 15; k++) setFn(14 - k, 8, bit(bits, k));
      for (k = 0; k < 8; k++) setFn(size - 1 - k, 8, bit(bits, k));
      for (k = 8; k < 15; k++) setFn(8, size - 15 + k, bit(bits, k));
      setFn(8, size - 8, true);
    }
    format(0);
    if (ver >= 7) { var rem = ver; for (i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25); var vb = (ver << 12) | rem; for (i = 0; i < 18; i++) { var c = bit(vb, i), a = size - 11 + i % 3, b = Math.floor(i / 3); setFn(a, b, c); setFn(b, a, c); } }
    var n = 0; for (var right = size - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (var vert = 0; vert < size; vert++) for (j = 0; j < 2; j++) { var x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert; if (!fn[y][x] && n < codewords.length * 8) { mod[y][x] = bit(codewords[n >>> 3], 7 - (n & 7)); n++; } } }
    function apply(mask) { for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) { var inv; switch (mask) { case 0: inv = (x + y) % 2 === 0; break; case 1: inv = y % 2 === 0; break; case 2: inv = x % 3 === 0; break; case 3: inv = (x + y) % 3 === 0; break; case 4: inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break; case 5: inv = x * y % 2 + x * y % 3 === 0; break; case 6: inv = (x * y % 2 + x * y % 3) % 2 === 0; break; default: inv = ((x + y) % 2 + x * y % 3) % 2 === 0; } if (!fn[y][x] && inv) mod[y][x] = !mod[y][x]; } }
    function penalty() {
      var s = 0, dark = 0, x, y, line, run, k;
      var PAT = '10111010000', PATR = '00001011101';
      function lineScore(str) { var sc = 0, r = 1; for (var t = 1; t <= str.length; t++) { if (t < str.length && str[t] === str[t - 1]) r++; else { if (r >= 5) sc += 3 + (r - 5); r = 1; } } var idx = -1; while ((idx = str.indexOf(PAT, idx + 1)) >= 0) sc += 40; idx = -1; while ((idx = str.indexOf(PATR, idx + 1)) >= 0) sc += 40; return sc; }
      for (y = 0; y < size; y++) { line = ''; for (x = 0; x < size; x++) { line += mod[y][x] ? '1' : '0'; if (mod[y][x]) dark++; } s += lineScore(line); }
      for (x = 0; x < size; x++) { line = ''; for (y = 0; y < size; y++) line += mod[y][x] ? '1' : '0'; s += lineScore(line); }
      for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) { var c = mod[y][x]; if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) s += 3; }
      k = Math.ceil(Math.abs(dark * 20 - size * size * 10) / (size * size)) - 1; return s + k * 10;
    }
    var best = 0, bestP = Infinity;
    for (var m = 0; m < 8; m++) { apply(m); format(m); var pn = penalty(); if (pn < bestP) { bestP = pn; best = m; } apply(m); }
    apply(best); format(best);
    return mod;
  }

  var QR = {
    matrix: encode,
    /** SVG ของ QR — scale = พิกเซลต่อโมดูล, margin = โมดูลขอบขาว (ต้อง ≥ 4 เพื่อให้สแกนติดง่าย) */
    svg: function (text, o) {
      o = o || {}; var m = encode(text), n = m.length, mg = o.margin == null ? 4 : o.margin, sc = o.scale || 6, d = '';
      for (var y = 0; y < n; y++) { var x = 0; while (x < n) { if (m[y][x]) { var s = x; while (x < n && m[y][x]) x++; d += 'M' + (s + mg) + ',' + (y + mg) + 'h' + (x - s) + 'v1h-' + (x - s) + 'z'; } else x++; } }
      var t = n + mg * 2;
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + t + ' ' + t + '" width="' + (t * sc) + '" height="' + (t * sc) + '" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="' + t + '" height="' + t + '" fill="' + (o.bg || '#fff') + '"/><path d="' + d + '" fill="' + (o.fg || '#000') + '"/></svg>';
    },
    /** ไฟล์ PNG (data URL) */
    png: function (text, px) {
      var m = encode(text), n = m.length, mg = 4, t = n + mg * 2, sc = Math.max(2, Math.round((px || 1024) / t)), c = document.createElement('canvas'); c.width = c.height = t * sc;
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (m[y][x]) g.fillRect((x + mg) * sc, (y + mg) * sc, sc, sc);
      return c.toDataURL('image/png');
    }
  };

  /* ---------------------------- หน้าต่างแชร์ ---------------------------- */
  var U = w.U, esc = U.esc;
  function baseUrl() { var u = location.origin + location.pathname; if (w.API && w.API.demo && /[?&]demo=1/.test(location.search)) u += '?demo=1'; return u; }
  var Share = {
    url: function (hash) { return baseUrl() + hash; },
    /** opt: {title, emoji, color, targets:[{label, hash, hint}], poster:{lead}} */
    open: function (opt) {
      var cur = 0;
      function body() {
        var t = opt.targets[cur], url = Share.url(t.hash), svg;
        try { svg = QR.svg(url, { scale: 5 }); } catch (e) { svg = '<p class="muted">สร้าง QR ไม่ได้: ' + esc(e.message) + '</p>'; }
        U.$('#share-body').innerHTML = '<div class="share-grid"><div class="share-qr">' + svg + '</div><div class="share-side">' +
          (t.hint ? '<p class="small muted" style="margin:0 0 .6rem">' + t.hint + '</p>' : '') +
          '<label class="small muted" for="share-url">ลิงก์</label><div class="share-url"><input id="share-url" class="input" readonly value="' + esc(url) + '"><button class="btn sm primary" data-sh="copy">คัดลอก</button></div>' +
          '<div class="share-acts">' + (navigator.share ? '<button class="btn sm" data-sh="native">📤 แชร์ผ่านแอป</button>' : '') + '<button class="btn sm" data-sh="png">⬇️ ดาวน์โหลด QR (PNG)</button><button class="btn sm" data-sh="print">🖨️ พิมพ์โปสเตอร์ A4</button></div>' +
          '<p class="small muted" style="margin:.8rem 0 0">QR สร้างในเบราว์เซอร์นี้ ไม่ส่งลิงก์ไปบริการภายนอก · ลิงก์จะใช้ได้ตราบที่เว็บยังอยู่ที่ที่อยู่เดิม</p></div></div>';
      }
      var m = U.modal('<div class="modal-h"><div><span class="eyebrow">แชร์ / QR code</span><h3>' + esc((opt.emoji || '') + ' ' + opt.title) + '</h3></div><button class="btn sm" data-sh="close" aria-label="ปิด">✕</button></div>' +
        (opt.targets.length > 1 ? '<div class="tabs" id="share-tabs">' + opt.targets.map(function (t, i) { return '<button data-sh-tab="' + i + '" class="' + (i === 0 ? 'on' : '') + '">' + esc(t.label) + '</button>'; }).join('') + '</div>' : '') + '<div id="share-body"></div>', { wide: true, noFocus: true });
      body();
      m.addEventListener('click', function (e) {
        var tb = e.target.closest('[data-sh-tab]'), a = e.target.closest('[data-sh]'), t = opt.targets[cur], url = Share.url(t.hash);
        if (tb) { cur = Number(tb.dataset.shTab); U.$$('#share-tabs button', m).forEach(function (b, i) { b.classList.toggle('on', i === cur); }); body(); return; }
        if (!a) return; var k = a.dataset.sh;
        if (k === 'close') U.closeModal();
        else if (k === 'copy') { var inp = U.$('#share-url', m); (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { U.toast('คัดลอกลิงก์แล้ว'); }, function () { inp.select(); try { document.execCommand('copy'); U.toast('คัดลอกลิงก์แล้ว'); } catch (x) { U.toast('กด Ctrl+C เพื่อคัดลอก', 'err'); } }); }
        else if (k === 'native') navigator.share({ title: opt.title + ' — ' + t.label, url: url }).catch(function () { });
        else if (k === 'png') { var l = document.createElement('a'); l.href = QR.png(url, 1024); l.download = 'qr-' + (opt.file || 'link') + '-' + (t.file || cur) + '.png'; document.body.appendChild(l); l.click(); l.remove(); }
        else if (k === 'print') Share.poster(opt, t, url);
      });
    },
    poster: function (opt, t, url) {
      var old = U.$('#poster'); if (old) old.remove();
      var el = document.createElement('div'); el.id = 'poster'; el.style.setProperty('--c', opt.color || '#0f766e');
      el.innerHTML = '<div class="po-head">' + esc(opt.emoji || '🌿') + '</div><h1>' + esc(opt.title) + '</h1><h2>' + esc(t.label) + '</h2><div class="po-qr">' + QR.svg(url, { scale: 9 }) + '</div><p class="po-lead">' + esc(t.poster || 'สแกน QR code เพื่อเข้าร่วม') + '</p><p class="po-url">' + esc(url) + '</p><p class="po-foot">' + esc((w.App && App.S.boot ? App.S.boot.settings.HospitalName : '')) + '</p>';
      document.body.appendChild(el); document.body.classList.add('print-poster');
      var done = function () { document.body.classList.remove('print-poster'); el.remove(); w.removeEventListener('afterprint', done); };
      w.addEventListener('afterprint', done); setTimeout(function () { w.print(); }, 60);
    }
  };
  w.QR = QR; w.Share = Share;
})(window);
