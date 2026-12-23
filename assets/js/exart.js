/* ภาพประกอบสไลด์ผู้บริหารแนวอินโฟกราฟิก — วาดเป็น SVG ยกเว้นน้องลีลาวดีที่เป็นไฟล์ภาพ assets/img/leelawadee.png
   แก้คำขวัญ/ข้อความของแต่ละโครงการได้ที่ THEMES ด้านล่าง */
(function (w) {
  'use strict';
  var esc = U.esc;

  /* ภาพประจำธีม (viewBox 120×120) */
  var ART = {
    solar: '<circle cx="88" cy="32" r="15" fill="#fbbf24"/><g stroke="#f59e0b" stroke-width="4" stroke-linecap="round"><path d="M88 8v5M112 32h-5M105 15l-4 4M71 15l4 4M105 49l-4-4"/></g><path d="M26 48h58l14 40H12z" fill="#1d4ed8" stroke="#e2e8f0" stroke-width="4" stroke-linejoin="round"/><path d="M45 48l-5 40M65 48l5 40M19 68h72" stroke="#bfdbfe" stroke-width="2.5"/><path d="M55 90v12M38 104h34" stroke="#64748b" stroke-width="5" stroke-linecap="round"/>',
    water: '<path d="M60 12C44 38 30 54 30 73a30 30 0 0 0 60 0C90 54 76 38 60 12z" fill="#38bdf8"/><path d="M44 74a17 17 0 0 0 14 17" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/><path d="M14 106q12-9 23 0t23 0 23 0 23 0" stroke="#0284c7" stroke-width="5" fill="none" stroke-linecap="round"/>',
    paper: '<rect x="34" y="30" width="54" height="70" rx="5" fill="#bfdbfe" transform="rotate(8 60 60)"/><path d="M28 20h42l18 18v58a5 5 0 0 1-5 5H28a5 5 0 0 1-5-5V25a5 5 0 0 1 5-5z" fill="#fff" stroke="#2563eb" stroke-width="4"/><path d="M70 20v18h18" fill="#dbeafe" stroke="#2563eb" stroke-width="4" stroke-linejoin="round"/><path d="M35 50h40M35 62h40M35 74h22" stroke="#93c5fd" stroke-width="5" stroke-linecap="round"/><circle cx="84" cy="90" r="18" fill="#16a34a"/><path d="M76 90l6 6 11-12" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    office: '<rect x="22" y="26" width="76" height="52" rx="6" fill="#1e3a8a"/><rect x="28" y="32" width="64" height="40" rx="2" fill="#7dd3fc"/><path d="M10 82h100l-6 12H16z" fill="#94a3b8"/><path d="M48 64c0-16 12-22 26-22 0 16-10 24-26 22zM46 68c4-8 10-13 18-17" fill="#16a34a" stroke="#fff" stroke-width="2.5"/>',
    cartridge: '<path d="M22 40h62l14 14v40H22z" fill="#334155"/><path d="M22 40h62l14 14H22z" fill="#475569"/><rect x="32" y="62" width="40" height="22" rx="3" fill="#fff"/><path d="M36 68h9v10h-9z" fill="#06b6d4"/><path d="M47 68h9v10h-9z" fill="#ec4899"/><path d="M58 68h9v10h-9z" fill="#facc15"/><path d="M34 40V28h34v12" fill="none" stroke="#334155" stroke-width="6"/><circle cx="92" cy="34" r="17" fill="#16a34a"/><path d="M84 34a8 8 0 0 1 14-5M100 34a8 8 0 0 1-14 5" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>',
    calendar: '<rect x="18" y="26" width="84" height="74" rx="9" fill="#fff" stroke="#15803d" stroke-width="5"/><path d="M18 35a9 9 0 0 1 9-9h66a9 9 0 0 1 9 9v13H18z" fill="#16a34a"/><path d="M38 16v18M82 16v18" stroke="#14532d" stroke-width="7" stroke-linecap="round"/><g fill="#0f766e"><circle cx="38" cy="62" r="5"/><circle cx="38" cy="76" r="5"/><circle cx="51" cy="62" r="5"/><circle cx="69" cy="62" r="5"/><circle cx="82" cy="76" r="5"/><circle cx="69" cy="90" r="5"/></g><g fill="#bbf7d0"><circle cx="51" cy="76" r="5"/><circle cx="38" cy="90" r="5"/><circle cx="51" cy="90" r="5"/><circle cx="82" cy="62" r="5"/><circle cx="69" cy="76" r="5"/><circle cx="82" cy="90" r="5"/></g>',
    oil: '<path d="M34 40h52a8 8 0 0 1 8 8v48a8 8 0 0 1-8 8H34a8 8 0 0 1-8-8V48a8 8 0 0 1 8-8z" fill="#fbbf24" stroke="#b45309" stroke-width="4"/><path d="M42 40V28h16v12" fill="#b45309"/><path d="M68 40c0-14 20-14 20 2" stroke="#b45309" stroke-width="6" fill="none"/><path d="M60 54c-9 14-14 20-14 28a14 14 0 0 0 28 0c0-8-5-14-14-28z" fill="#fff" opacity=".92"/><path d="M54 84a7 7 0 0 0 6 6" stroke="#f59e0b" stroke-width="4" fill="none" stroke-linecap="round"/>',
    plane: '<path d="M10 92q16-12 32 0t32 0 32 0" stroke="#93c5fd" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M12 62l16-2 22 6 34-28c8-6 20-8 22-4s-4 13-12 18L38 86c-6 3-12 1-15-4z" fill="#fff" stroke="#ea580c" stroke-width="4" stroke-linejoin="round"/><path d="M52 62L30 38l10-3 34 12zM66 70l4 26 8-3 6-32z" fill="#fb923c" stroke="#ea580c" stroke-width="3" stroke-linejoin="round"/><circle cx="90" cy="44" r="4" fill="#0ea5e9"/>',
    share: '<path d="M22 58h76v38a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6z" fill="#fcd34d"/><path d="M16 46h88v16H16z" rx="4" fill="#f59e0b"/><path d="M52 46h16v56H52z" fill="#fff" opacity=".85"/><path d="M60 42C48 14 24 20 32 34c4 7 16 8 28 8 12 0 24-1 28-8 8-14-16-20-28 8z" fill="#ef4444"/><path d="M60 92c-14-9-18-14-18-20a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 6-4 11-18 20z" fill="#dc2626"/>',
    em: '<path d="M48 14h24v14l10 16v54a8 8 0 0 1-8 8H46a8 8 0 0 1-8-8V44l10-16z" fill="#ecfccb" stroke="#4d7c0f" stroke-width="4" stroke-linejoin="round"/><path d="M40 60h40v37a7 7 0 0 1-7 7H47a7 7 0 0 1-7-7z" fill="#a3e635"/><rect x="46" y="10" width="28" height="12" rx="4" fill="#4d7c0f"/><circle cx="52" cy="92" r="4" fill="#fff" opacity=".8"/><circle cx="68" cy="74" r="3" fill="#fff" opacity=".8"/><path d="M50 82c0-14 10-19 22-19 0 14-9 21-22 19z" fill="#15803d"/>',
    compost: '<path d="M14 92c8-22 26-28 46-28s38 6 46 28c2 7-2 12-8 12H22c-6 0-10-5-8-12z" fill="#78350f"/><g fill="#a16207"><circle cx="38" cy="86" r="4"/><circle cx="66" cy="92" r="4"/><circle cx="84" cy="82" r="3"/></g><path d="M60 66V36" stroke="#15803d" stroke-width="6" stroke-linecap="round"/><path d="M60 44C60 26 44 18 24 20c0 18 14 28 36 24z" fill="#4ade80"/><path d="M60 38c0-18 16-26 36-24 0 18-14 28-36 24z" fill="#16a34a"/>',
    globe: '<circle cx="60" cy="60" r="44" fill="#38bdf8"/><path d="M34 28c12-10 26-12 34-10 2 8-8 10-6 18s-12 6-14 14-14 4-18-4c-4-6-2-12 4-18zM70 50c10-4 22 0 32 8 0 14-8 28-20 34-8-4-4-14-10-20s-10-18-2-22zM30 74c8-2 16 4 16 12s-4 10-6 12c-8-6-14-14-16-22z" fill="#22c55e"/><path d="M34 40a34 34 0 0 1 14-12" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>'
  };

  /* slogan = ข้อความหลักในแถบล่าง · say = คำอธิบายใต้ข้อความหลัก · ben = ประโยชน์ 3 ข้อ */
  var THEMES = {
    solar: { c: '#15803d', e: '☀️', art: 'solar', say: 'ส่งเสริมการใช้พลังงานสะอาดภายในโรงพยาบาล', slogan: 'พลังงานสะอาด สู่อนาคตที่ยั่งยืน', ben: [['⚡', 'ใช้พลังงานคุ้มค่า'], ['🌍', 'ลดก๊าซเรือนกระจก'], ['🌱', 'รักษาสิ่งแวดล้อม']] },
    water: { c: '#0369a1', e: '💧', art: 'water', say: 'บริหารจัดการทรัพยากรน้ำให้เกิดประโยชน์สูงสุด', slogan: 'ใช้น้ำอย่างรู้คุณค่า หมุนเวียนอย่างยั่งยืน', ben: [['🚰', 'ลดการใช้น้ำประปา'], ['♻️', 'หมุนเวียนน้ำใช้ซ้ำ'], ['🌳', 'ดูแลพื้นที่สีเขียว']] },
    paper: { c: '#1d4ed8', e: '📄', art: 'paper', say: 'ส่งเสริมการใช้เอกสารอิเล็กทรอนิกส์ในการปฏิบัติงาน', slogan: 'ลดการใช้กระดาษ ด้วยระบบงานดิจิทัล', ben: [['📄', 'ลดการใช้กระดาษ'], ['🌳', 'อนุรักษ์ต้นไม้'], ['⚡', 'เพิ่มความรวดเร็ว']] },
    office: { c: '#0369a1', e: '💻', art: 'office', say: 'ปรับกระบวนการทำงานสู่ระบบดิจิทัลอย่างต่อเนื่อง', slogan: 'สำนักงานยุคใหม่ ใส่ใจสิ่งแวดล้อม', ben: [['💻', 'ทำงานแบบดิจิทัล'], ['📄', 'ลดเอกสารกระดาษ'], ['🌱', 'ลดการใช้ทรัพยากร']] },
    cartridge: { c: '#6d28d9', e: '🖨️', art: 'cartridge', say: 'รวบรวมตลับหมึกใช้แล้วเข้าสู่กระบวนการที่เหมาะสม', slogan: 'จัดการตลับหมึกใช้แล้วอย่างถูกวิธี', ben: [['🖨️', 'รวบรวมตลับหมึก'], ['♻️', 'นำกลับไปรีไซเคิล'], ['🗑️', 'ลดขยะอิเล็กทรอนิกส์']] },
    calendar: { c: '#1e40af', e: '📅', art: 'calendar', say: 'ขอเชิญร่วมบริจาคปฏิทินเก่าเพื่อนำไปใช้ประโยชน์', slogan: 'ปฏิทินเก่ามีค่า ส่งต่อเพื่อสังคมที่ยั่งยืน', ben: [['📅', 'รับบริจาคปฏิทิน'], ['🤲', 'จัดทำอักษรเบรลล์'], ['♻️', 'ลดปริมาณขยะ']] },
    oil: { c: '#b45309', e: '🛢️', art: 'oil', say: 'รวบรวมน้ำมันใช้แล้วเพื่อนำไปใช้ประโยชน์อย่างเหมาะสม', slogan: 'เปลี่ยนน้ำมันใช้แล้ว ให้เป็นทรัพยากรที่มีค่า', ben: [['🛢️', 'รวบรวมน้ำมันใช้แล้ว'], ['🚰', 'ลดท่อน้ำอุดตัน'], ['♻️', 'ส่งต่อไปใช้ประโยชน์']] },
    plane: { c: '#c2410c', e: '🍳', art: 'plane', say: 'สนับสนุนวัตถุดิบสำหรับผลิตเชื้อเพลิงอากาศยานยั่งยืน', slogan: 'จากน้ำมันครัวใช้แล้ว สู่พลังงานอากาศยาน', ben: [['🍳', 'รวบรวมจากครัว'], ['✈️', 'เชื้อเพลิงอากาศยาน'], ['🌍', 'ลดก๊าซเรือนกระจก']] },
    share: { c: '#be185d', e: '🎁', art: 'share', say: 'หมุนเวียนสิ่งของที่ยังใช้งานได้ระหว่างหน่วยงาน', slogan: 'แบ่งปันทรัพยากร สร้างคุณค่าร่วมกัน', ben: [['📦', 'คัดแยกของใช้ได้'], ['🤝', 'แบ่งปันหน่วยงาน'], ['💰', 'ลดค่าใช้จ่าย']] },
    em: { c: '#4d7c0f', e: '🧪', art: 'em', say: 'แปรรูปเศษอาหารเป็นน้ำยา EM เพื่อใช้ประโยชน์', slogan: 'ลดขยะเศษอาหาร สร้างคุณค่าเป็นน้ำยา EM', ben: [['🥬', 'ลดขยะเศษอาหาร'], ['🧪', 'ผลิตน้ำยา EM'], ['💧', 'ใช้ปรับสภาพน้ำ']] },
    compost: { c: '#166534', e: '🍂', art: 'compost', say: 'แปรรูปใบไม้และเศษกิ่งไม้เป็นปุ๋ยหมักเพื่อใช้ประโยชน์', slogan: 'คืนใบไม้สู่ผืนดิน บำรุงพื้นที่สีเขียว', ben: [['🍂', 'ลดขยะใบไม้'], ['🪴', 'ได้ปุ๋ยหมักใช้เอง'], ['🌳', 'บำรุงต้นไม้']] },
    globe: { c: '#0f766e', e: '🌿', art: 'globe', say: 'ดำเนินงานด้านสิ่งแวดล้อมอย่างต่อเนื่องและเป็นระบบ', slogan: 'ร่วมมือวันนี้ เพื่อสิ่งแวดล้อมที่ยั่งยืน', ben: [['♻️', 'ใช้ซ้ำและรีไซเคิล'], ['🌍', 'ลดก๊าซเรือนกระจก'], ['🌱', 'รักษาสิ่งแวดล้อม']] }
  };
  var KEYS = { frytofly: 'oil', kitchen: 'plane', paperless: 'paper', nextgen: 'office', cartridge: 'cartridge', calendar: 'calendar', share: 'share', em: 'em', compost: 'compost' };
  /* ลำดับสำคัญ: น้ำยา/น้ำมัน ต้องมาก่อน น้ำ */
  var WORDS = [[/ปฏิทิน/, 'calendar'], [/หมึก/, 'cartridge'], [/paperless|กระดาษ/i, 'paper'], [/nextgen|office/i, 'office'], [/ปุ๋ย|ใบไม้/, 'compost'], [/น้ำยา|\bEM\b|เศษอาหาร/, 'em'], [/แบ่งปัน/, 'share'], [/ท้องฟ้า|จากครัว/, 'plane'], [/ทอดไม่ทิ้ง|น้ำมัน/, 'oil'], [/solar|โซลาร์|แสงอาทิตย์|ไฟฟ้า|พลังงาน/i, 'solar'], [/น้ำ/, 'water']];
  /** เลือกธีมจากรหัสโครงการย่อย ถ้าไม่มีจึงดูคำในชื่อ แล้วจึงดูหมวด */
  function theme(key, name, cat) {
    if (KEYS[key]) return THEMES[KEYS[key]];
    var hit = function (s) { return WORDS.filter(function (x) { return x[0].test(s || ''); })[0]; }, h = hit(name) || hit(cat);
    return THEMES[h ? h[1] : 'globe'];
  }

  function windows(x, y, n, m, dx, dy, ww, hh) { var s = ''; for (var r = 0; r < m; r++) for (var c = 0; c < n; c++) s += '<rect x="' + (x + c * dx) + '" y="' + (y + r * dy) + '" width="' + ww + '" height="' + hh + '" rx="2"/>'; return s; }
  function tree(x, y, k) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><path d="M-4 0h8v-34h-8z" fill="#92400e"/><circle cx="-16" cy="-40" r="20" fill="#4ade80"/><circle cx="16" cy="-42" r="21" fill="#22c55e"/><circle cx="0" cy="-60" r="23" fill="#65d46e"/><circle cx="-6" cy="-64" r="8" fill="#bbf7d0" opacity=".6"/></g>'; }
  function panel(x) { return '<path d="M' + x + ' 34l14-26h62l-14 26z" fill="#1d4ed8" stroke="#dbeafe" stroke-width="2.5"/><path d="M' + (x + 21) + ' 34l14-26M' + (x + 41) + ' 34l14-26M' + (x + 7) + ' 21h62" stroke="#93c5fd" stroke-width="1.5"/>'; }

  /** สัญลักษณ์ที่ใช้ซ้ำทุกสไลด์ (วางครั้งเดียวต่อชุด) */
  function defs() {
    var g = function (id, a, b, x) { return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (x || 0) + '" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>'; };
    return '<svg class="ig-defs" width="0" height="0" aria-hidden="true"><defs>' + g('ig-sky', '#dcebf3', '#f8fbf9') + g('ig-h1', '#e0eee0', '#cfe4d3') + g('ig-h2', '#b9d8c2', '#8dbd9f') + g('ig-win', '#38a3e0', '#b8e6fb') + '</defs>' +
      '<symbol id="ig-cloud" viewBox="0 0 120 50"><path d="M20 48a18 18 0 0 1 2-35A26 26 0 0 1 70 10a19 19 0 0 1 30 12 13 13 0 0 1 0 26z" fill="#fff" opacity=".9"/></symbol>' +
      '<symbol id="ig-bld" viewBox="0 0 560 210"><path d="M20 80h200v120H20z" fill="#f8fafc"/><path d="M10 70h215v14H10z" fill="#e2e8f0"/><path d="M290 55h240v145H290z" fill="#fff"/><path d="M280 44h262v14H280z" fill="#e2e8f0"/><path d="M205 14h96v186h-96z" fill="#fff"/><path d="M301 14l12 10v176h-12z" fill="#cbd5e1"/><path d="M198 8h110v10H198z" fill="#e2e8f0"/><g fill="url(#ig-win)">' + windows(32, 94, 6, 3, 29, 34, 22, 21) + windows(322, 70, 7, 4, 29, 32, 23, 20) + '<path d="M224 76h58v78h-58z"/></g><path d="M224 102h58M224 128h58M253 76v78" stroke="#fff" stroke-width="3"/><path d="M246 26h14v11h11v14h-11v11h-14V51h-11V37h11z" fill="#e11d2e"/><path d="M212 162h82v10h-82z" fill="#0f766e"/><path d="M232 172h42v28h-42z" fill="#7dd3fc"/><path d="M253 172v28" stroke="#fff" stroke-width="2.5"/></symbol>' +
      '</svg>';
  }

  /** ฉากหลัง: ท้องฟ้า อาคาร เนินเขา ใบไม้ · o.solar = ติดแผงโซลาร์บนหลังคา · o.cover = ฉากใหญ่สำหรับหน้าปก */
  function bg(o) {
    o = o || {}; var big = o.cover, tf = big ? 'translate(900 250) scale(1.18)' : 'translate(985 14) scale(1.02)', use = function (id, x, y, ww, h, tr) { return '<use href="#' + id + '" x="' + x + '" y="' + y + '" width="' + ww + '" height="' + h + '"' + (tr ? ' transform="' + tr + '"' : '') + '/>'; };
    return '<svg class="ig-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="1600" height="900" fill="url(#ig-sky)"/>' +
      use('ig-cloud', 1440, big ? 190 : 4, 150, 62) +
      '<path d="M0 ' + (big ? 520 : 240) + 'Q400 ' + (big ? 400 : 150) + ' 820 ' + (big ? 490 : 215) + 'T1600 ' + (big ? 450 : 190) + 'V900H0z" fill="url(#ig-h1)" opacity=".75"/>' +
      '<g opacity="' + (big ? .9 : .55) + '" transform="' + tf + '">' + tree(4, 206, .8) + '<use href="#ig-bld" width="560" height="210"/>' + (o.solar ? '<g>' + [22, 88, 152].map(function (x) { return '<g transform="translate(' + (x - 10) + ' 38)">' + panel(0) + '</g>'; }).join('') + [316, 386, 456].map(function (x) { return '<g transform="translate(' + x + ' 11)">' + panel(0) + '</g>'; }).join('') + '</g>' : '') + tree(190, 210, .72) + tree(340, 212, .7) + tree(470, 212, .8) + tree(552, 210, 1) + '</g>' +
      '<path d="M0 790Q380 690 820 780T1600 730V900H0z" fill="url(#ig-h1)"/><path d="M0 850Q420 770 900 845T1600 800V900H0z" fill="url(#ig-h2)"/>' +
      '</svg>';
  }
  /** น้องลีลาวดี (assets/img/leelawadee.png) · cls 'big' = หน้าปก/หน้าปิด, 'top' = มุมขวาบน (สไลด์ที่ไม่มีแถบล่าง) */
  function mascot(cls) { return '<img class="ig-mas ' + (cls || '') + '" src="assets/img/leelawadee.png" width="406" height="640" alt="">'; }
  function art(t) { return '<svg viewBox="0 0 120 120" aria-hidden="true">' + ART[t.art] + '</svg>'; }

  /** แถบล่าง: น้องลีลาวดี + ข้อความหลัก + ประโยชน์ 3 ข้อ + ภาพประจำโครงการ */
  function strip(t) {
    return '<div class="ig-strip"><div class="ig-slogan">' + esc(nb(t.slogan)) + '<small>' + esc(nb(t.say)) + '</small></div><div class="ig-bens">' + t.ben.map(function (b) { return '<div><i>' + b[0] + '</i><span>' + esc(nb(b[1])) + '</span></div>'; }).join('') + '</div><div class="ig-med">' + art(t) + '</div></div>' + mascot();
  }
  /** กันตัดบรรทัดกลางคำที่พบบ่อย (รับ/คืนข้อความดิบ) */
  function nb(s) { return String(s == null ? '' : s).replace(/สิ่งแวดล้อม/g, 'สิ่ง\u2060แวดล้อม').replace(/มีค่า/g, 'มี\u2060ค่า').replace(/โครงการหลัก/g, 'โครงการ\u2060หลัก').replace(/ความคืบหน้า/g, 'ความคืบ\u2060หน้า').replace(/(\d) (MW|kWp|kW)\b/g, '$1\u00a0$2'); }
  function rib(text, cls) { return '<h3 class="ig-rib ' + (cls || '') + '">' + esc(text) + '</h3>'; }

  /** วงแหวนใหญ่ · v, plan = ร้อยละ 0–100+ (null = ไม่มีค่า) · ขีดสีเข้ม = ตำแหน่งตามแผน */
  function ring(v, plan, label, text) {
    var R = 80, C = 2 * Math.PI * R, f = Math.max(0, Math.min(100, v || 0)) / 100, a = plan == null ? null : Math.min(100, plan) * 3.6;
    return '<svg class="ig-ring" viewBox="0 0 200 200" role="img" aria-label="' + esc(label + ' ' + text) + '"><circle cx="100" cy="100" r="' + R + '" fill="#fff" stroke="color-mix(in srgb, var(--c) 18%, #fff)" stroke-width="22"/>' + (f > 0 ? '<circle cx="100" cy="100" r="' + R + '" fill="none" stroke="var(--c)" stroke-width="22" stroke-linecap="' + (f < 1 ? 'round' : 'butt') + '" stroke-dasharray="' + (f * C).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 100 100)"/>' : '') +
      (a == null ? '' : '<path d="M100 5v30" stroke="#0d1f19" stroke-width="5" stroke-linecap="round" transform="rotate(' + a.toFixed(1) + ' 100 100)"/>') +
      '<text x="100" y="72" text-anchor="middle" font-size="15" fill="#3f5a4e">' + esc(label) + '</text><text class="ig-rv" x="100" y="122" text-anchor="middle" font-size="' + (text.length > 3 ? 38 : 48) + '">' + esc(text) + '</text></svg>';
  }
  /** เน้นตัวเลขที่มีหน่วยในข้อความ (รับข้อความดิบ คืน HTML ที่ escape แล้ว) */
  function hot(s) { return esc(s).replace(/(\d[\d,]*(?:\.\d+)?\s?(?:kWh|kWp|MW|kW|%|ปี|บาท|ลิตร|แผ่น|กก\.|ตัน|จุด|ถัง|ตลับ))/g, '<b class="ig-hot">$1</b>'); }

  w.ExArt = { nb: nb, theme: theme, themes: THEMES, defs: defs, bg: bg, mascot: mascot, strip: strip, rib: rib, ring: ring, hot: hot };
})(window);
