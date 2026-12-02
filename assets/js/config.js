/**
 * ตั้งค่าการเชื่อมต่อ
 *  - API_URL: ใส่ URL ของ Google Apps Script Web App (ลงท้าย /exec) หลัง deploy
 *             ถ้าเว้นว่างไว้ ระบบจะทำงานใน "โหมดสาธิต" (ข้อมูลตัวอย่างในเบราว์เซอร์ ไม่ส่งออกไปไหน)
 */
window.APP_CONFIG = {
  // ต่อท้าย URL ด้วย ?demo=1 (เช่น https://.../?demo=1#/report) เพื่อเปิดโหมดสาธิตโดยไม่แตะข้อมูลจริง
  API_URL: /[?&]demo=1\b/.test(location.search) ? '' : 'https://script.google.com/macros/s/AKfycbzxHq7ni5CGwsCXC0NynX0ehujH1TMWA8zra1Qd1MPlhF-nZzI1vaEqRz3M-7Hy9k0t/exec',
  DEMO_ADMIN: { username: 'admin', password: 'Demo1234' } // ใช้เฉพาะโหมดสาธิต
};
