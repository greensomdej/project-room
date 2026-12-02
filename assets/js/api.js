/* ชั้นเรียก API: โหมดจริง = Google Apps Script Web App, โหมดสาธิต = เซิร์ฟเวอร์จำลองในเบราว์เซอร์ (ใช้ Core.js ตัวเดียวกัน) */
(function (w) {
  'use strict';
  var cfg = w.APP_CONFIG || {};
  var API = {
    demo: !cfg.API_URL,
    get token() { try { return sessionStorage.getItem('env.token') || ''; } catch (e) { return ''; } },
    set token(v) { try { v ? sessionStorage.setItem('env.token', v) : sessionStorage.removeItem('env.token'); } catch (e) { /* ignore */ } },

    /** เรียกคำสั่ง — สำเร็จคืน data, ไม่สำเร็จ throw Error(message) */
    call: function (action, payload) {
      var token = API.token;
      var p = API.demo
        ? w.DemoServer.call(action, payload || {}, token)
        : (action === 'bootstrap'
          ? fetchJson(cfg.API_URL + '?action=bootstrap', { method: 'GET' })
          : fetchJson(cfg.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, payload: payload || {}, token: token }) }));
      return p.then(function (r) {
        if (r && r.ok) return r.data;
        var err = new Error((r && r.error) || 'เกิดข้อผิดพลาด'); err.code = r && r.code;
        if (err.code === 'auth' && action !== 'login') { API.token = ''; w.dispatchEvent(new CustomEvent('env:auth-lost')); }
        throw err;
      });
    }
  };
  function fetchJson(url, opt) {
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 45000);
    opt.signal = ctl.signal; opt.redirect = 'follow';
    return fetch(url, opt).then(function (res) { clearTimeout(t); if (!res.ok) throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ (HTTP ' + res.status + ')'); return res.json(); })
      .catch(function (e) { clearTimeout(t); throw new Error(e.name === 'AbortError' ? 'เซิร์ฟเวอร์ตอบสนองช้าเกินไป กรุณาลองใหม่' : (e.message && e.message.indexOf('HTTP') >= 0 ? e.message : 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่')); });
  }
  w.API = API;
})(window);
