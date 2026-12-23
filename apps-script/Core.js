/**
 * Core.js — ตรรกะหลักของ "ระบบติดตามโครงการสิ่งแวดล้อม"
 * โรงพยาบาลสมเด็จพระบรมราชเทวี ณ ศรีราชา
 *
 * ไฟล์นี้ไม่พึ่งพา API ของ Google โดยตรง จึงใช้ร่วมกันได้ทั้ง
 *   1) Google Apps Script (ฝั่งเซิร์ฟเวอร์ — วางเป็นไฟล์ Core.gs)
 *   2) เบราว์เซอร์ (ใช้คำนวณ GHG ในหน้ารายงาน และรันโหมดสาธิต)
 *
 * Adapter ที่ต้องส่งเข้ามา
 *   db  : { all(table), append(table,obj), update(table,keyCol,keyVal,patch),
 *           remove(table,keyCol,keyVal), replace(table,rows) }
 *   env : { now(), uuid(), cacheGet(k), cachePut(k,v,sec), cacheDel(k),
 *           sessionGet(t), sessionPut(t,v,sec), sessionDel(t), rate(key,max,sec), log(e) }
 */
var Core = (function () {
  'use strict';

  var VERSION = '1.2.0';
  var NOTICE_VERSION = '2026-12-v1';
  var GROUPS = ['staff', 'dept', 'public', 'company'];
  var GROUP_LABEL = { staff: 'เจ้าหน้าที่', dept: 'หน่วยงาน', 'public': 'ประชาชน', company: 'บริษัท/องค์กรภายนอก' };
  var GROUP_FLAG = { staff: 'ForStaff', dept: 'ForDept', 'public': 'ForPublic', company: 'ForCompany' };
  var ROLE_RANK = { viewer: 1, editor: 2, owner: 3 };

  /* ------------------------------------------------------------------ */
  /* โครงสร้างตาราง (ชีต)                                                 */
  /* ------------------------------------------------------------------ */
  var SCHEMA = {
    Projects: { key: 'ProjectKey',
      cols: ['ProjectKey', 'Label', 'Emoji', 'Color', 'Tagline', 'HowTo', 'Metric', 'Unit', 'Units', 'Categories', 'Mode', 'Co2PerUnit',
        'ForStaff', 'ForDept', 'ForPublic', 'ForCompany', 'IsOpen', 'Visible', 'AutoApprove', 'SortOrder', 'UpdatedAt', 'UpdatedBy', 'Requestable', 'RequestUnits', 'LogPinHash', 'LogPinSalt'],
      num: ['Co2PerUnit', 'ForStaff', 'ForDept', 'ForPublic', 'ForCompany', 'IsOpen', 'Visible', 'SortOrder', 'Requestable'] },
    Requests: { key: 'RequestID',
      cols: ['RequestID', 'ProjectKey', 'Group', 'RequesterRef', 'Name', 'Org', 'Phone', 'Email', 'Qty', 'Unit', 'Purpose', 'Place', 'WantedDate', 'Note',
        'Status', 'ConfirmedQty', 'AdminNote', 'AdminBy', 'AdminAt', 'CreatedAt', 'ItemID', 'BatchID'],
      num: ['Qty', 'ConfirmedQty'] },
    Sales: { key: 'SaleID',
      cols: ['SaleID', 'ProjectKey', 'SaleDate', 'BuyerName', 'BuyerType', 'Address', 'Phone', 'Qty', 'Unit', 'QtyUnsellable', 'UnitPrice', 'Amount', 'Note', 'CreatedBy', 'CreatedAt'],
      num: ['Qty', 'QtyUnsellable', 'UnitPrice', 'Amount'] },
    ShareItems: { key: 'ItemID', cols: ['ItemID', 'Name', 'Category', 'Unit', 'Qty', 'UnitValue', 'Note', 'IsActive', 'CheckedAt', 'UpdatedAt'], num: ['Qty', 'UnitValue', 'IsActive'] },
    ShareLedger: { key: 'LogID', cols: ['LogID', 'Date', 'ItemID', 'ItemName', 'Type', 'Qty', 'Unit', 'UnitValue', 'DeptName', 'Ref', 'Note', 'By', 'CreatedAt'], num: ['Qty', 'UnitValue'] },
    Batches: { key: 'BatchID',
      cols: ['BatchID', 'ProjectKey', 'BatchNo', 'Status', 'StartDate', 'InputKg', 'Inputs', 'Containers', 'ContainerSize', 'Location', 'Stage1Days', 'Stage2Days', 'ReadyDays', 'CheckEvery',
        'YieldPercent', 'ExpectedYield', 'YieldUnit', 'ActualYield', 'HarvestDate', 'HarvestNote', 'Note', 'CreatedBy', 'CreatedAt', 'UpdatedAt'],
      num: ['BatchNo', 'InputKg', 'Containers', 'ContainerSize', 'Stage1Days', 'Stage2Days', 'ReadyDays', 'CheckEvery', 'YieldPercent', 'ExpectedYield', 'ActualYield'] },
    BatchChecks: { key: 'CheckID', cols: ['CheckID', 'BatchID', 'CheckDate', 'Reading', 'ReadingType', 'Smell', 'Appearance', 'Action', 'Note', 'By', 'CreatedAt', 'Temp', 'Moisture', 'Source'], num: ['Reading', 'Temp'] },
    BatchUsage: { key: 'UsageID', cols: ['UsageID', 'BatchID', 'UsageDate', 'Qty', 'Unit', 'Place', 'Purpose', 'Note', 'By', 'CreatedAt'], num: ['Qty'] },
    Records: { key: 'RecordID',
      cols: ['RecordID', 'ProjectKey', 'Kind', 'Date', 'Year', 'Month', 'SubmitterType', 'SubmitterRef', 'SubmitterName', 'DeptName',
        'Item', 'Category', 'Qty', 'Unit', 'Qty2', 'Amount', 'Note', 'Status', 'Source', 'ReviewedBy', 'ReviewedAt', 'CreatedAt', 'UpdatedAt'],
      num: ['Year', 'Month', 'Qty', 'Qty2', 'Amount'] },
    Targets: { key: 'TargetKey', cols: ['TargetKey', 'ProjectKey', 'Year', 'Month', 'Value', 'UpdatedBy', 'UpdatedAt'], num: ['Year', 'Month', 'Value'] },
    DeptTargets: { key: 'TargetKey', cols: ['TargetKey', 'ProjectKey', 'DepartmentID', 'DeptName', 'Year', 'Value', 'UpdatedBy', 'UpdatedAt'], num: ['Year', 'Value'] },   // เป้ารายปีของแต่ละหน่วยงาน (÷ 12 = รายเดือน)
    Settings: { key: 'Key', cols: ['Key', 'Value', 'Label', 'Unit', 'Group', 'Note'], num: [] },
    Members: { key: 'MemberID',
      cols: ['MemberID', 'Type', 'Name', 'Org', 'Phone', 'Email', 'Projects', 'Status', 'MemberCode', 'ConsentAt', 'NoticeVersion', 'CreatedAt', 'ReviewedBy', 'ReviewedAt', 'Note'], num: [] },
    Departments: { key: 'DepartmentID',
      cols: ['DepartmentID', 'DepartmentName', 'PinHash', 'PinSalt', 'IsActive', 'SortOrder', 'Email', 'UpdatedAt'], num: ['IsActive', 'SortOrder'] },
    Admins: { key: 'Username',
      cols: ['Username', 'DisplayName', 'PwHash', 'Salt', 'Role', 'IsActive', 'CreatedAt', 'LastLoginAt'], num: ['IsActive'] },
    Initiatives: { key: 'InitiativeID',
      cols: ['InitiativeID', 'Name', 'Category', 'Department', 'Owner', 'StartDate', 'TargetDate', 'Status', 'Progress', 'Description', 'Stage',
        'LinkedKey', 'IsArchived', 'SortOrder', 'CreatedAt', 'UpdatedAt', 'ProgressMode', 'KpiName', 'KpiUnit', 'KpiBaseline', 'KpiTarget', 'KpiActual'], num: ['Progress', 'IsArchived', 'SortOrder', 'KpiBaseline', 'KpiTarget', 'KpiActual'] },
    InitiativeLogs: { key: 'LogID',
      cols: ['LogID', 'InitiativeID', 'LogDate', 'StatusText', 'Status', 'Progress', 'RecordedBy', 'CreatedAt', 'IsDeleted', 'Actual'], num: ['Progress', 'IsDeleted'] },
    Inquiries: { key: 'InquiryID',
      cols: ['InquiryID', 'CreatedAt', 'Name', 'Contact', 'Topic', 'Question', 'Status', 'Reply', 'RepliedBy', 'RepliedAt'], num: [] },
    Audit: { key: null, cols: ['Time', 'Actor', 'Action', 'Target', 'Detail'], num: [] }
  };

  /* ------------------------------------------------------------------ */
  /* ค่าตั้งต้น                                                           */
  /* ------------------------------------------------------------------ */
  var SRC = 'ค่าตั้งต้นจากระบบเดิม — ผู้ดูแลควรตรวจสอบกับแหล่งอ้างอิง (เช่น อบก./TGO) ก่อนใช้รายงานทางการ';
  var DEFAULT_SETTINGS = [
    { Key: 'SiteName', Value: 'ระบบติดตามโครงการสิ่งแวดล้อม', Label: 'ชื่อระบบ', Group: 'ทั่วไป', t: 's' },
    { Key: 'HospitalName', Value: 'โรงพยาบาลสมเด็จพระบรมราชเทวี ณ ศรีราชา', Label: 'ชื่อหน่วยงาน', Group: 'ทั่วไป', t: 's' },
    { Key: 'OwnerUnit', Value: 'งานสิ่งแวดล้อม ฝ่ายบริหารอาคารสถานที่และสิ่งแวดล้อม', Label: 'หน่วยงานผู้ดูแลระบบ', Group: 'ทั่วไป', t: 's' },
    { Key: 'ContactEmail', Value: '', Label: 'อีเมลติดต่อ', Group: 'ทั่วไป', t: 's' },
    { Key: 'ContactPhone', Value: '', Label: 'โทรศัพท์ติดต่อ', Group: 'ทั่วไป', t: 's' },
    { Key: 'FiscalStartMonth', Value: 10, Label: 'เดือนเริ่มปีงบประมาณ', Unit: 'เดือน (1-12)', Group: 'ทั่วไป', t: 'n', Note: 'ปีงบประมาณไทยเริ่ม ต.ค. = 10' },
    { Key: 'PaperCo2PerSheetKg', Value: 0.0046, Label: 'กระดาษ A4 1 แผ่น', Unit: 'kgCO₂e/แผ่น', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: SRC },
    { Key: 'PaperSheetsPerTree', Value: 8333, Label: 'กระดาษที่ผลิตจากไม้ 1 ต้น', Unit: 'แผ่น/ต้น', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: SRC },
    { Key: 'SharePaperSheetsPerReam', Value: 500, Label: 'กระดาษ 1 รีม', Unit: 'แผ่น/รีม', Group: 'ค่าก๊าซเรือนกระจก', t: 'n' },
    { Key: 'FtfLitersPerGallon', Value: 4, Label: 'แกลลอนทอดไม่ทิ้ง 1 ใบ', Unit: 'ลิตร/แกลลอน', Group: 'ค่าก๊าซเรือนกระจก', t: 'n' },
    { Key: 'FtfCo2PerLiterKg', Value: 2.5, Label: 'น้ำมันพืชใช้แล้ว → เชื้อเพลิงอากาศยานยั่งยืน (SAF)', Unit: 'kgCO₂e/ลิตร', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: SRC },
    { Key: 'KitchenLitersPerCan', Value: 18, Label: 'น้ำมันทอด 1 ปี๊บ', Unit: 'ลิตร/ปี๊บ', Group: 'ค่าก๊าซเรือนกระจก', t: 'n' },
    { Key: 'KitchenCo2PerLiterKg', Value: 2.5, Label: 'น้ำมันทอดจากครัว → SAF', Unit: 'kgCO₂e/ลิตร', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: SRC },
    { Key: 'CartridgeWeightPerUnitKg', Value: 0.936, Label: 'น้ำหนักตลับหมึกเฉลี่ย', Unit: 'กก./ตลับ', Group: 'ค่าก๊าซเรือนกระจก', t: 'n' },
    { Key: 'CartridgeCo2PerKg', Value: 2.0, Label: 'ตลับหมึกที่นำกลับไปใช้ซ้ำ/รีไซเคิล', Unit: 'kgCO₂e/กก.', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: SRC },
    { Key: 'CartridgeDisposalCostPerKg', Value: 55, Label: 'ค่ากำจัดขยะอันตรายที่ประหยัดได้', Unit: 'บาท/กก.', Group: 'ค่าก๊าซเรือนกระจก', t: 'n' },
    { Key: 'CalendarCo2PerKg', Value: 0.9, Label: 'ปฏิทิน/กระดาษที่นำกลับมาใช้', Unit: 'kgCO₂e/กก.', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: SRC },
    { Key: 'CalendarTreesPerTon', Value: 17, Label: 'ไม้ที่รักษาได้จากกระดาษ 1 ตัน', Unit: 'ต้น/ตัน', Group: 'ค่าก๊าซเรือนกระจก', t: 'n' },
    { Key: 'EmCo2PerKgFood', Value: 0, Label: 'เศษอาหารที่หมักเป็นน้ำยา EM', Unit: 'kgCO₂e/กก.', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: 'ยังไม่ได้ตั้งค่า (0) — ระบบเดิมไม่มีค่านี้ ใส่เมื่อมีแหล่งอ้างอิง' },
    { Key: 'CompostCo2PerKg', Value: 0, Label: 'ขยะใบไม้ที่หมักเป็นปุ๋ย', Unit: 'kgCO₂e/กก.', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: 'ยังไม่ได้ตั้งค่า (0) — ระบบเดิมไม่มีค่านี้ ใส่เมื่อมีแหล่งอ้างอิง' },
    { Key: 'Co2AbsorbedPerTreeKgYear', Value: 20, Label: 'ต้นไม้ 1 ต้นดูดซับ CO₂', Unit: 'kgCO₂/ต้น/ปี', Group: 'ค่าก๊าซเรือนกระจก', t: 'n', Note: SRC },
    { Key: 'KitchenOilAlertLiters', Value: 200, Label: 'เตือนเมื่อน้ำมันคงค้างรอส่งในครัวถึง', Unit: 'ลิตร (0 = ไม่เตือน)', Group: 'ครัวสู่ท้องฟ้า', t: 'n' },
    { Key: 'FtfPointsPerGallon', Value: 50, Label: 'แต้มต่อ 1 แกลลอนที่ส่งคืน', Unit: 'แต้ม', Group: 'ทอดไม่ทิ้ง: ระดับสมาชิก', t: 'n' },
    { Key: 'FtfTierMember', Value: 50, Label: 'ระดับสมาชิก Green Somdej ตั้งแต่', Unit: 'แต้ม', Group: 'ทอดไม่ทิ้ง: ระดับสมาชิก', t: 'n' },
    { Key: 'FtfTierBronze', Value: 100, Label: 'ระดับทองแดง ตั้งแต่', Unit: 'แต้ม', Group: 'ทอดไม่ทิ้ง: ระดับสมาชิก', t: 'n' },
    { Key: 'FtfTierSilver', Value: 200, Label: 'ระดับเงิน ตั้งแต่', Unit: 'แต้ม', Group: 'ทอดไม่ทิ้ง: ระดับสมาชิก', t: 'n' },
    { Key: 'FtfTierGold', Value: 400, Label: 'ระดับทอง ตั้งแต่', Unit: 'แต้ม', Group: 'ทอดไม่ทิ้ง: ระดับสมาชิก', t: 'n' },
    { Key: 'EmStage1Days', Value: 7, Label: 'EM: จบขั้นที่ 1 ที่วันที่', Unit: 'วัน', Group: 'รอบหมัก EM', t: 'n' },
    { Key: 'EmStage2Days', Value: 15, Label: 'EM: จบขั้นที่ 2 ที่วันที่', Unit: 'วัน', Group: 'รอบหมัก EM', t: 'n' },
    { Key: 'EmReadyDays', Value: 45, Label: 'EM: พร้อมเก็บที่วันที่', Unit: 'วัน', Group: 'รอบหมัก EM', t: 'n' },
    { Key: 'EmCheckIntervalDays', Value: 7, Label: 'EM: ตรวจทุก', Unit: 'วัน', Group: 'รอบหมัก EM', t: 'n' },
    { Key: 'EmDefaultBarrelLiters', Value: 200, Label: 'EM: ขนาดถังหมักเริ่มต้น', Unit: 'ลิตร/ถัง', Group: 'รอบหมัก EM', t: 'n' },
    { Key: 'EmYieldPercent', Value: 60, Label: 'EM: ผลผลิตคาดการณ์ (ของปริมาตรถัง)', Unit: '%', Group: 'รอบหมัก EM', t: 'n' },
    { Key: 'CompostStage1Days', Value: 7, Label: 'ปุ๋ยหมัก: จบขั้นที่ 1 ที่วันที่', Unit: 'วัน', Group: 'รอบหมักปุ๋ย', t: 'n' },
    { Key: 'CompostStage2Days', Value: 15, Label: 'ปุ๋ยหมัก: จบขั้นที่ 2 ที่วันที่', Unit: 'วัน', Group: 'รอบหมักปุ๋ย', t: 'n' },
    { Key: 'CompostReadyDays', Value: 45, Label: 'ปุ๋ยหมัก: พร้อมเก็บที่วันที่', Unit: 'วัน', Group: 'รอบหมักปุ๋ย', t: 'n' },
    { Key: 'CompostCheckIntervalDays', Value: 7, Label: 'ปุ๋ยหมัก: ตรวจทุก', Unit: 'วัน', Group: 'รอบหมักปุ๋ย', t: 'n' },
    { Key: 'ExecProjects', Value: '', Label: 'โครงการที่แสดงในหน้าสรุปผู้บริหาร (คั่นด้วย , ว่าง = ทุกโครงการ)', Group: 'สรุปผู้บริหาร', t: 's', Note: 'ตั้งที่เมนู สรุปผู้บริหาร' },
    { Key: 'ExecTitle', Value: '', Label: 'หัวข้อหน้าสรุปผู้บริหาร (ว่าง = ใช้ชื่อเริ่มต้น)', Group: 'สรุปผู้บริหาร', t: 's' },
    { Key: 'CompostYieldPercent', Value: 40, Label: 'ปุ๋ยหมัก: ผลผลิตคาดการณ์ (ของน้ำหนักวัตถุดิบ)', Unit: '%', Group: 'รอบหมักปุ๋ย', t: 'n' }
  ];

  var DEFAULT_PROJECTS = [
    { ProjectKey: 'frytofly', Label: 'ทอดไม่ทิ้ง', Emoji: '🛢️', Color: '#d97706', Metric: 'oil', Unit: 'แกลลอน', Units: 'แกลลอน', Mode: 'event',
      Tagline: 'นำน้ำมันพืชใช้แล้วจากบ้านมาบริจาค สะสมแต้ม ลุ้นระดับสมาชิก',
      HowTo: 'เทน้ำมันใช้แล้วใส่แกลลอน นำมาส่งจุดรับ แล้วบันทึกจำนวนแกลลอนที่บริจาค', ForStaff: 1, ForDept: 1, ForPublic: 1, ForCompany: 1, IsOpen: 1, Visible: 1 },
    { ProjectKey: 'kitchen', Label: 'จากครัวสู่ท้องฟ้า', Emoji: '🍳', Color: '#ea580c', Metric: 'kitchen', Unit: 'ลิตร', Units: 'ลิตร,ปี๊บ', Mode: 'event',
      Tagline: 'น้ำมันทอดจากครัวโรงพยาบาล ส่งต่อเป็นเชื้อเพลิงอากาศยานยั่งยืน',
      HowTo: 'ดำเนินการโดยฝ่ายโภชนาการ — บันทึกปริมาณน้ำมันทอดที่ส่งต่อในแต่ละรอบ', ForStaff: 0, ForDept: 1, ForPublic: 0, ForCompany: 0, IsOpen: 1, Visible: 1 },
    { ProjectKey: 'paperless', Label: 'Paperless', Emoji: '📄', Color: '#2563eb', Metric: 'paper', Unit: 'แผ่น', Units: 'แผ่น', Mode: 'monthly',
      Tagline: 'เปลี่ยนงานเอกสารของหน่วยงานเป็นอิเล็กทรอนิกส์ ลดการพิมพ์กระดาษ',
      HowTo: 'หน่วยงานรายงานจำนวนเรื่องและจำนวนแผ่นที่ลดได้ ทุกเดือน', ForStaff: 0, ForDept: 1, ForPublic: 0, ForCompany: 0, IsOpen: 1, Visible: 1 },
    { ProjectKey: 'nextgen', Label: 'NextGen Office', Emoji: '💻', Color: '#0284c7', Metric: 'paper', Unit: 'แผ่น', Units: 'แผ่น', Mode: 'event',
      Categories: 'ส่งงาน/เอกสารออนไลน์|ประชุมไร้กระดาษ (e-Meeting)|ใบลา/ใบขออนุมัติออนไลน์|แบบฟอร์ม/แบบสอบถามออนไลน์|รายงาน/สรุปผลแบบดิจิทัล|กิจกรรมอื่นๆ ที่ลดกระดาษ',
      Tagline: 'หน่วยงานทำงานผ่านระบบออนไลน์แทนกระดาษ บันทึกได้ทุกวัน ทุกเดือน',
      HowTo: 'บันทึกกิจกรรม เช่น ส่งงานออนไลน์ ประชุมไร้กระดาษ พร้อมจำนวนแผ่นที่ไม่ต้องพิมพ์', ForStaff: 1, ForDept: 1, ForPublic: 0, ForCompany: 0, IsOpen: 1, Visible: 1 },
    { ProjectKey: 'cartridge', Label: 'ตลับหมึกเก่าเราขอ', Emoji: '🖨️', Color: '#7c3aed', Metric: 'cartridge', Unit: 'ตลับ', Units: 'ตลับ', Mode: 'event',
      Tagline: 'รวบรวมตลับหมึกใช้แล้วของหน่วยงาน ส่งจำหน่าย ลดขยะอันตราย',
      HowTo: 'หน่วยงานรวบรวมตลับหมึก แล้วบันทึกจำนวนส่งเข้าโครงการ', ForStaff: 0, ForDept: 1, ForPublic: 1, ForCompany: 1, IsOpen: 1, Visible: 1 },
    { ProjectKey: 'calendar', Label: 'ปฏิทินเก่าเราขอ', Emoji: '📅', Color: '#0891b2', Metric: 'calendar', Unit: 'กก.', Units: 'กก.', Mode: 'event',
      Tagline: 'บริจาคปฏิทินตั้งโต๊ะเก่า เพื่อทำสื่ออักษรเบรลล์ให้ผู้พิการทางสายตา',
      HowTo: 'นำปฏิทินเก่ามาส่งที่จุดรับ แล้วบันทึกน้ำหนักที่บริจาค', ForStaff: 1, ForDept: 1, ForPublic: 1, ForCompany: 1, IsOpen: 1, Visible: 1 },
    { ProjectKey: 'share', Label: 'คัดแยก แบ่งปัน', Emoji: '♻️', Color: '#059669', Metric: 'share', Unit: 'รายการ', Units: 'รายการ,รีม,กล่อง,ชิ้น,ตลับ', Mode: 'event',
      Categories: 'กระดาษ/แบบฟอร์ม|เครื่องเขียน|หมึกพิมพ์/ตลับหมึก|ลวดเย็บ/เสียบกระดาษ|อื่นๆ',
      Tagline: 'แบ่งปันวัสดุสำนักงานที่เกินจำเป็น ให้หน่วยงานอื่นเบิกใช้แทนการซื้อใหม่',
      HowTo: 'แจ้งของที่จะแบ่งปัน (รอผู้ดูแลรับเข้าคลัง) หรือเลือกขอเบิกของจากคลังที่หน้า ขอรับผลิตภัณฑ์', ForStaff: 1, ForDept: 1, ForPublic: 0, ForCompany: 0, IsOpen: 1, Visible: 1, Requestable: 1 },
    { ProjectKey: 'em', Label: 'น้ำยา EM', Emoji: '🧪', Color: '#0d9488', Metric: 'food', Unit: 'กก.', Units: 'กก.', Mode: 'event',
      Requestable: 1, RequestUnits: 'ลิตร',
      Tagline: 'เศษอาหารกลายเป็นน้ำยา EM ใช้ดับกลิ่น รดต้นไม้',
      HowTo: 'งานสิ่งแวดล้อมเป็นผู้เปิดรอบหมักและบันทึกผล — ติดตามกำหนดการและปริมาณคงเหลือได้ที่นี่ แล้วลงทะเบียนขอรับน้ำยา EM ที่ปุ่ม ขอรับผลิตภัณฑ์', ForStaff: 1, ForDept: 1, ForPublic: 0, ForCompany: 0, IsOpen: 0, Visible: 1 },
    { ProjectKey: 'compost', Label: 'ปุ๋ยหมักใบไม้', Emoji: '🪴', Color: '#65a30d', Metric: 'leaf', Unit: 'กก.', Units: 'กก.', Mode: 'event',
      Requestable: 1, RequestUnits: 'กก.,ถุง',
      Tagline: 'ใบไม้และเศษหญ้าในโรงพยาบาลกลายเป็นปุ๋ยหมัก',
      HowTo: 'งานสิ่งแวดล้อมเป็นผู้เปิดรอบหมักและบันทึกผล — ติดตามกำหนดการและปริมาณคงเหลือได้ที่นี่ แล้วลงทะเบียนขอรับปุ๋ยหมักที่ปุ่ม ขอรับผลิตภัณฑ์', ForStaff: 1, ForDept: 1, ForPublic: 0, ForCompany: 0, IsOpen: 0, Visible: 1 }
  ];

  var METRIC_INFO = {
    oil: { label: 'น้ำมันพืชใช้แล้ว (แกลลอน → ลิตร)', unit: 'แกลลอน' },
    kitchen: { label: 'น้ำมันทอดจากครัว (ลิตร/ปี๊บ)', unit: 'ลิตร' },
    cartridge: { label: 'ตลับหมึก (ตลับ → กก.)', unit: 'ตลับ' },
    paper: { label: 'กระดาษที่ลดได้ (แผ่น/รีม)', unit: 'แผ่น' },
    calendar: { label: 'ปฏิทิน/กระดาษรีไซเคิล (กก.)', unit: 'กก.' },
    share: { label: 'การแบ่งปันวัสดุ (รายการ + มูลค่า)', unit: 'รายการ' },
    food: { label: 'เศษอาหาร (กก.)', unit: 'กก.' },
    leaf: { label: 'ใบไม้/เศษหญ้า (กก.)', unit: 'กก.' },
    generic: { label: 'ทั่วไป (กำหนดค่า kgCO₂e ต่อหน่วยเอง)', unit: 'หน่วย' }
  };

  /* ------------------------------------------------------------------ */
  /* ยูทิลิตี้                                                            */
  /* ------------------------------------------------------------------ */
  function AppError(msg, code) { this.message = msg; this.code = code || 'bad_request'; }
  function bad(msg, code) { throw new AppError(msg, code); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function truthy(v) { return v === 1 || v === '1' || v === true || v === 'true' || v === 'TRUE'; }
  function str(v, max) { v = (v == null ? '' : String(v)).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim(); return max ? v.slice(0, max) : v; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function bkk(d) { return new Date((d || new Date()).getTime() + 7 * 3600 * 1000); }
  function stamp(env) { return bkk(env.now()).toISOString().slice(0, 19).replace('T', ' '); }
  function today(env) { return bkk(env.now()).toISOString().slice(0, 10); }
  function isoDate(y, m, d) { return y + '-' + pad(m) + '-' + pad(d || 1); }
  function newId(env, prefix) { return prefix + '-' + String(env.uuid()).replace(/-/g, '').slice(0, 8).toUpperCase(); }
  function code6(env) {
    var abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', u = String(env.uuid()).replace(/-/g, ''), s = '';
    for (var i = 0; i < 6; i++) s += abc[parseInt(u.substr(i * 2, 2), 16) % abc.length];
    return s;
  }
  function pick(o, keys) { var r = {}; keys.forEach(function (k) { r[k] = o[k]; }); return r; }
  function omit(o, keys) { var r = {}; Object.keys(o).forEach(function (k) { if (keys.indexOf(k) < 0) r[k] = o[k]; }); return r; }
  function idx(rows, key) { var m = {}; rows.forEach(function (r) { m[r[key]] = r; }); return m; }
  function splitList(s) { return String(s || '').split(/[,|]/).map(function (x) { return x.trim(); }).filter(Boolean); }

  /* SHA-256 (ภาษา JS ล้วน เพื่อให้ได้ผลเหมือนกันทั้งเซิร์ฟเวอร์และเบราว์เซอร์) */
  var sha256 = (function () {
    var K = [], H0 = [];
    (function () {
      var isP = function (n) { for (var i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
      var fr = function (x) { return ((x - Math.floor(x)) * 4294967296) | 0; };
      var n = 2, c = 0;
      while (c < 64) { if (isP(n)) { if (c < 8) H0[c] = fr(Math.pow(n, 1 / 2)); K[c] = fr(Math.pow(n, 1 / 3)); c++; } n++; }
    })();
    function rr(n, x) { return (x >>> n) | (x << (32 - n)); }
    return function (str) {
      var s = unescape(encodeURIComponent(str)), l = s.length, i, j, w = [];
      var len = (((l + 8) >> 6) + 1) * 16;
      for (i = 0; i < len; i++) w[i] = 0;
      for (i = 0; i < l; i++) w[i >> 2] |= s.charCodeAt(i) << (24 - (i % 4) * 8);
      w[l >> 2] |= 0x80 << (24 - (l % 4) * 8);
      w[len - 1] = l * 8;
      var H = H0.slice(0);
      for (var o = 0; o < len; o += 16) {
        var W = w.slice(o, o + 16), a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
        for (j = 0; j < 64; j++) {
          if (j >= 16) {
            var w15 = W[j - 15], w2 = W[j - 2];
            W[j] = (W[j - 16] + (rr(7, w15) ^ rr(18, w15) ^ (w15 >>> 3)) + W[j - 7] + (rr(17, w2) ^ rr(19, w2) ^ (w2 >>> 10))) | 0;
          }
          var t1 = (h + (rr(6, e) ^ rr(11, e) ^ rr(25, e)) + ((e & f) ^ (~e & g)) + K[j] + W[j]) | 0;
          var t2 = ((rr(2, a) ^ rr(13, a) ^ rr(22, a)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
          h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
        }
        H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
        H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
      }
      var out = '';
      for (i = 0; i < 8; i++) out += ('00000000' + (H[i] >>> 0).toString(16)).slice(-8);
      return out;
    };
  })();

  function hashSecret(secret, salt) {
    var h = sha256(salt + ':' + secret);
    for (var i = 0; i < 1500; i++) h = sha256(h + salt);
    return h;
  }
  function checkPassword(pw) {
    pw = String(pw || '');
    if (pw.length < 8) bad('รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร');
    if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) bad('รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข');
    return pw;
  }

  /* ------------------------------------------------------------------ */
  /* การคำนวณตัวชี้วัด / ก๊าซเรือนกระจก                                     */
  /* ------------------------------------------------------------------ */
  function settingsMap(rows) {
    var typ = {}; DEFAULT_SETTINGS.forEach(function (d) { typ[d.Key] = d.t; });
    var S = {};
    DEFAULT_SETTINGS.forEach(function (d) { S[d.Key] = d.Value; });
    (rows || []).forEach(function (r) { S[r.Key] = typ[r.Key] === 'n' || (typ[r.Key] == null && r.Value !== '' && isFinite(Number(r.Value))) ? num(r.Value) : r.Value; });
    return S;
  }

  function primaryUnit(p) { return p.Metric === 'generic' ? (p.Unit || 'หน่วย') : (METRIC_INFO[p.Metric] || METRIC_INFO.generic).unit; }

  /** คำนวณผลของ 1 แถว (record หรือแถวสรุป) → ปริมาณ / CO2e / น้ำหนัก ฯลฯ */
  function evalRow(p, r, S) {
    var o = { q: 0, co2: 0, kg: 0, trees: 0, liters: 0, sheets: 0, items: 0, baht: 0, saved: 0, n: r.Count || 1 };
    var f = function (k) { return num(S[k]); };
    if (r.Kind === 'revenue') { o.baht = num(r.Amount); return o; }
    if (r.Kind === 'issue' || r.Kind === 'offer') { o.n = 0; return o; }   // รับแกลลอนเปล่า / ข้อเสนอแบ่งปัน: ยังไม่นับเป็นผลลัพธ์
    var q = num(r.Qty), u = r.Unit || '', cat = r.Category || '';
    switch (p.Metric) {
      case 'oil':
        o.liters = u === 'ลิตร' ? q : q * f('FtfLitersPerGallon');
        o.q = f('FtfLitersPerGallon') ? o.liters / f('FtfLitersPerGallon') : 0;
        o.co2 = o.liters * f('FtfCo2PerLiterKg'); break;
      case 'kitchen':
        o.liters = u === 'ปี๊บ' ? q * f('KitchenLitersPerCan') : q; o.q = o.liters;
        o.co2 = o.liters * f('KitchenCo2PerLiterKg'); break;
      case 'cartridge':
        o.q = q; o.kg = q * f('CartridgeWeightPerUnitKg'); o.co2 = o.kg * f('CartridgeCo2PerKg');
        o.saved = o.kg * f('CartridgeDisposalCostPerKg'); break;
      case 'paper':
        o.sheets = u === 'รีม' ? q * f('SharePaperSheetsPerReam') : q; o.q = o.sheets;
        o.co2 = o.sheets * f('PaperCo2PerSheetKg'); o.trees = f('PaperSheetsPerTree') ? o.sheets / f('PaperSheetsPerTree') : 0; break;
      case 'calendar':
        o.q = q; o.kg = q; o.co2 = q * f('CalendarCo2PerKg'); o.trees = q / 1000 * f('CalendarTreesPerTon'); break;
      case 'share':
        o.q = q; o.items = q; o.baht = num(r.Amount);
        if (/กระดาษ/.test(cat) && u === 'รีม') {
          o.sheets = q * f('SharePaperSheetsPerReam'); o.co2 = o.sheets * f('PaperCo2PerSheetKg');
          o.trees = f('PaperSheetsPerTree') ? o.sheets / f('PaperSheetsPerTree') : 0;
        } break;
      case 'food': o.q = q; o.kg = q; o.co2 = q * f('EmCo2PerKgFood'); break;
      case 'leaf': o.q = q; o.kg = q; o.co2 = q * f('CompostCo2PerKg'); break;
      default: o.q = q; o.co2 = q * num(p.Co2PerUnit);
    }
    return o;
  }

  function emptyTotals() { return { q: 0, co2: 0, kg: 0, trees: 0, liters: 0, sheets: 0, items: 0, baht: 0, saved: 0, n: 0 }; }
  function addTo(t, o) { for (var k in o) if (k in t) t[k] += o[k]; }

  /** สรุปผลจากแถวสรุป (agg) — opt: {from:yyyymm, to:yyyymm, project, months:{1:1,…} = เฉพาะเดือนเหล่านี้ของทุกปี, yearStart = เดือนเริ่มปีที่ใช้จัดกลุ่ม byYear (10 = ปีงบประมาณ)} */
  function summarize(agg, projects, S, opt) {
    opt = opt || {};
    var pm = idx(projects, 'ProjectKey');
    var res = { byProject: {}, byMonth: {}, byYear: {}, total: emptyTotals() };
    projects.forEach(function (p) { res.byProject[p.ProjectKey] = emptyTotals(); });
    agg.forEach(function (r) {
      var p = pm[r.ProjectKey]; if (!p) return;
      var ym = num(r.Year) * 100 + num(r.Month);
      if (opt.from && ym < opt.from) return;
      if (opt.to && ym > opt.to) return;
      if (opt.months && !opt.months[num(r.Month)]) return;
      if (opt.project && r.ProjectKey !== opt.project) return;
      var o = evalRow(p, r, S);
      addTo(res.byProject[r.ProjectKey], o); addTo(res.total, o);
      var mk = r.Year + '-' + r.Month;
      var bm = res.byMonth[mk] || (res.byMonth[mk] = { total: emptyTotals(), byProject: {} });
      addTo(bm.total, o);
      var bp = bm.byProject[r.ProjectKey] || (bm.byProject[r.ProjectKey] = emptyTotals()); addTo(bp, o);
      var yk = num(r.Year) + (opt.yearStart > 1 && num(r.Month) >= opt.yearStart ? 1 : 0);
      var by = res.byYear[yk] || (res.byYear[yk] = { total: emptyTotals(), byProject: {} });
      addTo(by.total, o);
      var byp = by.byProject[r.ProjectKey] || (by.byProject[r.ProjectKey] = emptyTotals()); addTo(byp, o);
    });
    return res;
  }

  /**
   * เป้าหมาย: แถวรายเดือน (Month 1–12) มาก่อน · ถ้าเดือนนั้นไม่มีแถว ใช้ "เป้ารายปี" (Month 0) ÷ 12 · ไม่มีเลย = 0
   * list = [{y, m}, ...] — คืนผลรวมเป้าหมายของเดือนเหล่านั้น
   */
  function targetIndex(targets, key) {
    var ix = {}; (targets || []).forEach(function (t) { if (t.ProjectKey === key) ix[num(t.Year) + '|' + num(t.Month)] = num(t.Value); }); return ix;
  }
  function targetMonthIx(ix, y, m) { var e = ix[y + '|' + m]; if (e != null) return e; var a = ix[y + '|0']; return a != null ? a / 12 : 0; }
  function targetSum(targets, key, list) { var ix = targetIndex(targets, key); return list.reduce(function (a, x) { return a + targetMonthIx(ix, x.y, x.m); }, 0); }
  function targetOfYear(targets, key, y) { var ix = targetIndex(targets, key), s = 0; for (var m = 1; m <= 12; m++) s += targetMonthIx(ix, y, m); return s; }

  /* ------------------------------------------------------------------ */
  /* ความคืบหน้าเทียบเป้าหมาย (ใช้สูตรเดียวกันทุกหน้า)                        */
  /* ------------------------------------------------------------------ */
  /** เกณฑ์สถานะจากสัดส่วนที่ทำได้ต่อแผน: ≥ 100% ตามแผน · ≥ 85% ใกล้เคียง · ต่ำกว่านั้น ล่าช้า */
  function paceStatus(ratio) { return ratio >= 1 - 1e-9 ? 'ontrack' : ratio >= .85 ? 'near' : 'behind'; }

  /**
   * สถิติเทียบเป้าหมายของ 1 โครงการ — months = [{y, m}] ทั้งช่วง · act = ผลจริงรายเดือน (ลำดับตรงกับ months) · now = {y, m}
   *  pct     = ผลจริงสะสม ÷ เป้าสะสมถึงเดือนปัจจุบัน (รวมเป้าเต็มของเดือนปัจจุบัน) — ค่าหลักที่แสดงทั้งระบบ · null = ยังไม่มีเป้าที่ถึงกำหนด
   *  pctYear = ผลจริงสะสม ÷ เป้าทั้งช่วง
   * เดือนที่ไม่ได้ตั้งเป้าเลย (ไม่มีทั้งเป้ารายเดือนและรายปี) ไม่นำผลจริงมาคิด เพื่อให้เทียบช่วงเดียวกัน (ดู skipped / skippedQty)
   */
  function goalStats(targets, key, months, act, now) {
    var ix = targetIndex(targets, key), cur = now.y * 100 + now.m, n = months.length, add = function (a, b) { return a + b; };
    var has = months.map(function (x) { return ix[x.y + '|' + x.m] != null || ix[x.y + '|0'] != null; });
    var tm = months.map(function (x) { return targetMonthIx(ix, x.y, x.m); }), tgt = tm.reduce(add, 0); if (!(tgt > 0)) return null;
    var av = months.map(function (_, i) { return has[i] ? num(act[i]) : 0; });
    var cnt = function (a, b) { return has.slice(a, b).filter(Boolean).length; };
    var idx_ = months.filter(function (x) { return x.y * 100 + x.m <= cur; }).length;   // จำนวนเดือนที่ถึงแล้ว (รวมเดือนปัจจุบัน)
    var actual = av.slice(0, idx_).reduce(add, 0), toDate = tm.slice(0, idx_).reduce(add, 0);
    var inMonth = idx_ > 0 && months[idx_ - 1].y * 100 + months[idx_ - 1].m === cur, complete = inMonth ? idx_ - 1 : idx_;
    var avg = cnt(0, complete) > 0 ? av.slice(0, complete).reduce(add, 0) / cnt(0, complete) : cnt(0, idx_) > 0 ? actual / cnt(0, idx_) : 0;
    var remain = cnt(idx_, n), forecast = actual + avg * remain, pct = toDate > 0 ? actual / toDate : null;
    var status = idx_ <= 0 ? 'notstarted' : actual >= tgt * (1 - 1e-9) ? 'achieved' : pct == null ? (actual > 0 ? 'ontrack' : 'notstarted') : paceStatus(pct);
    var cumA = [], cumT = [], cumF = [], a = 0, tt = 0, f = null, skipped = 0, skippedQty = 0;
    for (var i = 0; i < n; i++) {
      tt += tm[i]; cumT.push(tt);
      if (i < idx_) { if (!has[i]) { skipped++; skippedQty += num(act[i]); } a += av[i]; cumA.push(a); cumF.push(i === idx_ - 1 && idx_ < n ? a : null); f = a; }
      else { cumA.push(null); f = f == null ? 0 : f + (has[i] ? avg : 0); cumF.push(idx_ > 0 ? f : null); }
    }
    return { target: tgt, targetToDate: toDate, actual: actual, pct: pct, pctYear: actual / tgt, ref: idx_ > 0 ? months[idx_ - 1] : null, ended: idx_ >= n && !inMonth, forecast: forecast, forecastPct: forecast / tgt,
      status: status, remain: remain, needPerMonth: remain > 0 ? Math.max(0, tgt - actual) / remain : 0, avg: avg, cumA: cumA, cumT: cumT, cumF: cumF, skipped: skipped, skippedQty: skippedQty };
  }
  /** สรุปหลายโครงการแบบ "นับจำนวนที่ถึงเป้า" — gs = ผล goalStats ของแต่ละโครงการ (null = ไม่ได้ตั้งเป้า) */
  function goalSummary(gs) {
    var r = { total: gs.length, unset: 0, notDue: 0, due: 0, met: 0, near: 0, behind: 0, pct: null };
    gs.forEach(function (g) {
      if (!g) { r.unset++; return; } if (g.status === 'notstarted') { r.notDue++; return; }
      r.due++; r[g.status === 'near' ? 'near' : g.status === 'behind' ? 'behind' : 'met']++;
    });
    if (r.due) r.pct = r.met / r.due; return r;
  }
  /** เป้าหมายรายหน่วยงาน: ใช้สูตรเดียวกับโครงการ (เป้ารายปี ÷ 12) — rows = [{ProjectKey, Dept, Year, Value}] */
  function deptGoal(rows, key, dept, months, act, now) {
    return goalStats((rows || []).filter(function (t) { return t.ProjectKey === key && t.Dept === dept; }).map(function (t) { return { ProjectKey: key, Year: t.Year, Month: 0, Value: t.Value }; }), key, months, act, now);
  }
  function round1(v) { return Math.round(v * 10) / 10; }
  /** โครงการหลักแบบมีตัวชี้วัด: ร้อยละ = (ค่าที่ทำได้ − ค่าฐาน) ÷ (ค่าเป้าหมาย − ค่าฐาน) ใช้ได้ทั้งเป้าแบบเพิ่มและแบบลด · จำกัด 0–100 */
  function kpiProgress(base, target, actual) {
    var b = num(base), t = num(target); if (t === b) return null;
    return round1(Math.max(0, Math.min(100, (num(actual) - b) / (t - b) * 100)));
  }
  /** ร้อยละที่ควรทำได้ตามแผน ณ วันที่ iso (กระจายงานเท่ากันทุกวันจากวันเริ่มถึงกำหนดเสร็จ) · null = ไม่มีวันเริ่ม/กำหนดเสร็จที่ใช้ได้ */
  function plannedProgress(start, end, iso) {
    start = String(start || '').slice(0, 10); end = String(end || '').slice(0, 10); if (!validIso(start) || !validIso(end) || end <= start) return null;
    return iso <= start ? 0 : iso >= end ? 100 : round1(daysBetween(start, iso) / daysBetween(start, end) * 100);
  }
  /** เทียบความคืบหน้ากับแผนตามเวลา: plan = ร้อยละตามแผน · gap = ต่างจากแผน (จุด) · ratio = ทำได้ ÷ แผน */
  function planStats(ini, progress, status, iso) {
    var plan = plannedProgress(ini.StartDate, ini.TargetDate, iso), p = num(progress); if (plan == null) return null;
    return { plan: plan, gap: round1(p - plan), ratio: plan > 0 ? p / plan : null, status: status === 'done' || p >= 100 ? 'achieved' : plan <= 0 ? (p > 0 ? 'ontrack' : 'notstarted') : paceStatus(p / plan) };
  }

  /** ช่วงเวลา: calendar (ม.ค.–ธ.ค.) หรือ fiscal (เริ่มเดือน fm ของปีก่อนหน้า) */
  function periodRange(type, year, fiscalStart) {
    var fm = fiscalStart || 10; if (type === 'fiscal' && fm > 1) return { from: (year - 1) * 100 + fm, to: year * 100 + fm - 1 };
    return { from: year * 100 + 1, to: year * 100 + 12 };
  }
  /* เดือนแบบตัวเลข yyyymm (ค.ศ.) — ใช้กับตัวเลือกช่วงเวลาทั้งระบบ */
  function ymIndex(ym) { return Math.floor(ym / 100) * 12 + ym % 100 - 1; }
  function ymAdd(ym, n) { var t = ymIndex(ym) + n; return Math.floor(t / 12) * 100 + t % 12 + 1; }
  /** จำนวนเดือนตั้งแต่ from ถึง to (นับทั้งสองเดือน) */
  function ymCount(from, to) { return ymIndex(to) - ymIndex(from) + 1; }
  function monthsBetween(from, to) { var out = []; for (var n = ymCount(from, to), i = 0; i < n; i++) { var v = ymAdd(from, i); out.push({ y: Math.floor(v / 100), m: v % 100 }); } return out; }
  /** วันที่ → yyyymm · ไม่มีวันที่ที่ใช้ได้ = 0 */
  function ymOf(date) { var s = String(date || ''); return /^\d{4}-\d{2}/.test(s) ? num(s.slice(0, 4)) * 100 + num(s.slice(5, 7)) : 0; }
  function ymFirstDay(ym) { return isoDate(Math.floor(ym / 100), ym % 100, 1); }
  function ymLastDay(ym) { return addDays(ymFirstDay(ymAdd(ym, 1)), -1); }
  /**
   * ช่วงเดียวกันของปีก่อน: ถ้าช่วงที่เลือกยังไม่จบ ตัดที่เดือนปัจจุบัน เพื่อเทียบจำนวนเดือนเท่ากัน
   * ช่วงที่ยาวเกิน 12 เดือนถอยหลังเป็นจำนวนปีเต็มที่ไม่ทับกัน · null = ช่วงยังไม่เริ่ม
   */
  function previousRange(r, cur) {
    var to = Math.min(r.to, cur); if (to < r.from) return null;
    var k = 12 * Math.ceil(ymCount(r.from, to) / 12);
    return { cur: { from: r.from, to: to }, prev: { from: ymAdd(r.from, -k), to: ymAdd(to, -k) } };
  }

  /** รวมข้อมูลที่อนุมัติแล้วเป็นแถวสรุป เพื่อส่งให้หน้าเว็บ (ไม่มีข้อมูลส่วนบุคคล) */
  function aggregate(records) {
    var map = {}, out = [];
    records.forEach(function (r) {
      if (r.Status !== 'approved') return;
      var key = [r.ProjectKey, r.Year, r.Month, r.Kind, r.Unit, r.Category || ''].join('|');
      var a = map[key];
      if (!a) { a = map[key] = { ProjectKey: r.ProjectKey, Year: num(r.Year), Month: num(r.Month), Kind: r.Kind, Unit: r.Unit, Category: r.Category || '', Qty: 0, Qty2: 0, Amount: 0, Count: 0 }; out.push(a); }
      a.Qty += num(r.Qty); a.Qty2 += num(r.Qty2); a.Amount += num(r.Amount); a.Count += 1;
    });
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* ระดับสมาชิก "ทอดไม่ทิ้ง" / รอบหมัก / วันที่                              */
  /* ------------------------------------------------------------------ */
  var TIER_LABEL = { gold: 'ทอง', silver: 'เงิน', bronze: 'ทองแดง', member: 'สมาชิก Green Somdej', none: 'ยังไม่ถึงระดับสมาชิก' };

  /** ตัดคำนำหน้า เหลือ "ชื่อต้น + อักษรแรกของนามสกุล" เช่น เสาวนีย์ มีสุข → เสาวนีย์ ม. */
  function maskName(full) {
    var s = String(full || '').replace(/\(.*?\)/g, '').trim().replace(/\s+/g, ' ');
    var parts = s.split(' ').filter(Boolean); if (!parts.length) return 'ผู้ร่วมโครงการ';
    var stripped = parts[0].replace(/^(นางสาว|น\.ส\.|นาง|นาย|คุณ|ดร\.|นพ\.|พญ\.|ทพ\.|ทญ\.|พ\.ต\.อ\.)/, '');
    if (stripped) parts[0] = stripped; else if (parts.length > 1) parts.shift();   // คำนำหน้าที่เว้นวรรค เช่น "นาย สมชาย"
    if (parts.length === 1) return parts[0];
    return parts[0] + ' ' + Array.from(parts[parts.length - 1])[0] + '.';
  }
  function tierOf(points, S) {
    var p = num(points);
    return p >= num(S.FtfTierGold) ? 'gold' : p >= num(S.FtfTierSilver) ? 'silver' : p >= num(S.FtfTierBronze) ? 'bronze' : p >= num(S.FtfTierMember) ? 'member' : 'none';
  }
  /** กระดานผู้ร่วมโครงการทอดไม่ทิ้ง — recs = รายการที่อนุมัติแล้วของโครงการเดียว (ไม่ส่งข้อมูลส่วนบุคคลเต็มออกไป) */
  function ftfBoard(recs, S) {
    var ppg = num(S.FtfPointsPerGallon) || 50, map = {}, list = [];
    recs.forEach(function (r) {
      if (r.Kind !== 'collect' && r.Kind !== 'issue') return;
      var k = r.SubmitterType + '|' + r.SubmitterRef;
      var e = map[k];
      if (!e) {
        var nm = r.SubmitterType === 'dept' ? (r.DeptName || r.SubmitterName) : r.SubmitterType === 'company' ? ((String(r.SubmitterName).match(/\((.*)\)/) || [])[1] || maskName(r.SubmitterName)) : maskName(r.SubmitterName);
        e = map[k] = { name: nm, type: r.SubmitterType, ref: String(r.SubmitterRef), taken: 0, returned: 0, last: '' }; list.push(e);
      }
      if (r.Kind === 'issue') e.taken += num(r.Qty); else e.returned += num(r.Qty);
      if (String(r.Date) > e.last) e.last = String(r.Date);
    });
    var counts = { gold: 0, silver: 0, bronze: 0, member: 0, none: 0 }, tot = { taken: 0, returned: 0 };
    list.forEach(function (e) { e.points = e.returned * ppg; e.tier = tierOf(e.points, S); counts[e.tier]++; tot.taken += e.taken; tot.returned += e.returned; });
    list.sort(function (a, b) { return b.points - a.points || b.taken - a.taken || String(a.name).localeCompare(String(b.name)); });
    var seen = {}; list.forEach(function (e) { seen[e.name] = (seen[e.name] || 0) + 1; });
    var people = list.slice(0, 300).map(function (e) {
      return { name: seen[e.name] > 1 && e.type === 'staff' ? e.name + ' (…' + e.ref.slice(-2) + ')' : e.name, type: e.type, taken: e.taken, returned: e.returned, outstanding: Math.max(0, e.taken - e.returned), points: e.points, tier: e.tier, last: e.last };
    });
    return { pointsPerGallon: ppg, tiers: [{ key: 'gold', min: num(S.FtfTierGold) }, { key: 'silver', min: num(S.FtfTierSilver) }, { key: 'bronze', min: num(S.FtfTierBronze) }, { key: 'member', min: num(S.FtfTierMember) }],
      counts: counts, totals: { taken: tot.taken, returned: tot.returned, participants: list.length }, people: people };
  }

  function addDays(iso, n) { var d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function daysBetween(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
  function validIso(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(Date.parse(s + 'T00:00:00Z')); }

  /** สถานะ/กำหนดการของรอบหมัก ณ วันที่ todayIso (ขั้นที่ 1 → 2 → บ่ม → พร้อมเก็บ) */
  function batchInfo(b, todayIso, lastCheck) {
    var s1 = num(b.Stage1Days), s2 = num(b.Stage2Days), rd = num(b.ReadyDays), ce = num(b.CheckEvery) || 7, o = { status: b.Status };
    if (b.Status === 'planned') { o.daysToStart = daysBetween(todayIso, b.StartDate); return o; }
    if (b.Status === 'cancelled') return o;
    o.readyDate = addDays(b.StartDate, rd);
    o.milestones = [{ day: s1, date: addDays(b.StartDate, s1), label: 'จบขั้นที่ 1' }, { day: s2, date: addDays(b.StartDate, s2), label: 'จบขั้นที่ 2' }, { day: rd, date: o.readyDate, label: 'พร้อมเก็บ' }];
    if (b.Status === 'harvested') { o.stage = 'harvested'; return o; }
    var day = daysBetween(b.StartDate, todayIso); o.day = day;
    o.stage = day < 0 ? 'notstarted' : day <= s1 ? 1 : day <= s2 ? 2 : day < rd ? 3 : 'ready';
    o.daysLeft = rd - day; o.overdue = day > rd; o.progress = Math.max(0, Math.min(1, day / (rd || 1)));
    o.nextCheck = addDays(lastCheck || b.StartDate, ce); o.checkDue = o.nextCheck <= todayIso;
    return o;
  }
  function batchStock(b, reqs, usage) {
    var delivered = 0, used = 0;
    reqs.forEach(function (r) { if (r.BatchID === b.BatchID && r.Status === 'received') delivered += num(r.ConfirmedQty); });
    usage.forEach(function (u) { if (u.BatchID === b.BatchID) used += num(u.Qty); });
    return { delivered: delivered, used: used, remaining: b.Status === 'harvested' ? Math.max(0, num(b.ActualYield) - delivered - used) : 0 };
  }

  /* ------------------------------------------------------------------ */
  /* ตัวช่วยฐานข้อมูล                                                       */
  /* ------------------------------------------------------------------ */
  function audit(ctx, action, target, detail) {
    ctx.db.append('Audit', { Time: stamp(ctx.env), Actor: ctx.user ? ctx.user.u : (ctx.actor || 'ผู้ใช้ทั่วไป'), Action: action, Target: str(target, 120), Detail: str(detail, 500) });
  }
  function invalidate(ctx) { ctx.env.cacheDel('boot'); }
  /** อัปเดตหลายแถวในครั้งเดียว (เร็วกว่ามากบน Google Sheets) — ถ้า adapter ไม่รองรับจะวนอัปเดตทีละแถว */
  function updateMany(ctx, table, keyCol, patches) {
    if (typeof ctx.db.updateMany === 'function') return ctx.db.updateMany(table, keyCol, patches);
    var n = 0; Object.keys(patches).forEach(function (k) { n += ctx.db.update(table, keyCol, k, patches[k]) ? 1 : 0; }); return n;
  }
  function appendMany(ctx, table, rows) { if (typeof ctx.db.appendMany === 'function') ctx.db.appendMany(table, rows); else rows.forEach(function (r) { ctx.db.append(table, r); }); }
  function getProject(ctx, key) {
    var p = ctx.db.all('Projects').filter(function (x) { return x.ProjectKey === key; })[0];
    if (!p) bad('ไม่พบโครงการที่เลือก', 'not_found');
    return p;
  }
  function authenticate(ctx, token, minRole) {
    if (!token) bad('กรุณาเข้าสู่ระบบ', 'auth');
    var s = ctx.env.sessionGet(token);
    if (!s) bad('เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง', 'auth');
    var a = ctx.db.all('Admins').filter(function (x) { return x.Username === s.u; })[0];
    if (!a || !truthy(a.IsActive)) bad('บัญชีนี้ถูกปิดใช้งาน', 'auth');
    if ((ROLE_RANK[a.Role] || 0) < (ROLE_RANK[minRole] || 0)) bad('คุณไม่มีสิทธิ์ทำรายการนี้', 'forbidden');
    return { u: a.Username, name: a.DisplayName, role: a.Role };
  }

  /* ------------------------------------------------------------------ */
  /* ตรวจสอบข้อมูลที่ส่งเข้ามา                                               */
  /* ------------------------------------------------------------------ */
  function validPeriod(ctx, y, m) {
    y = Math.floor(num(y)); m = Math.floor(num(m));
    if (m < 1 || m > 12) bad('เดือนไม่ถูกต้อง');
    var t = bkk(ctx.env.now()), cy = t.getUTCFullYear(), cm = t.getUTCMonth() + 1;
    if (y < cy - 6 || y * 100 + m > cy * 100 + cm) bad('ช่วงเวลาที่เลือกไม่ถูกต้อง (ห้ามเป็นเดือนในอนาคต)');
    return { y: y, m: m };
  }

  function buildRecord(ctx, p, d, who, status, source) {
    var per = validPeriod(ctx, d.year, d.month);
    var qty = num(d.qty);
    if (!(qty > 0) || qty > 1000000) bad('กรุณาระบุปริมาณเป็นตัวเลขที่มากกว่า 0');
    var units = splitList(p.Units); var unit = str(d.unit, 20) || units[0] || p.Unit;
    if (units.length && units.indexOf(unit) < 0) bad('หน่วยนับไม่ถูกต้อง');
    var cats = splitList(p.Categories); var cat = str(d.category, 80);
    if (cats.length && cat && cats.indexOf(cat) < 0) bad('หมวดที่เลือกไม่ถูกต้อง');
    var date = /^\d{4}-\d{2}-\d{2}$/.test(d.date || '') ? d.date : '';
    if (date) { var dy = Number(date.slice(0, 4)), dm = Number(date.slice(5, 7)); if (dy !== per.y || dm !== per.m) date = ''; }
    var now = stamp(ctx.env);
    return {
      RecordID: newId(ctx.env, 'R'), ProjectKey: p.ProjectKey, Kind: ['collect', 'revenue', 'issue', 'offer'].indexOf(d.kind) >= 0 ? d.kind : 'collect',
      Date: date || isoDate(per.y, per.m, 1), Year: per.y, Month: per.m,
      SubmitterType: who.type, SubmitterRef: who.ref, SubmitterName: who.name, DeptName: who.dept || '',
      Item: str(d.item, 160), Category: cat, Qty: qty, Unit: unit, Qty2: Math.max(0, num(d.qty2)), Amount: Math.max(0, num(d.amount)),
      Note: str(d.note, 400), Status: status, Source: source || 'web', ReviewedBy: status === 'approved' ? 'อัตโนมัติ' : '', ReviewedAt: status === 'approved' ? now : '',
      CreatedAt: now, UpdatedAt: now
    };
  }

  /* ------------------------------------------------------------------ */
  /* ตัวจัดการคำสั่ง (HANDLERS)                                            */
  /* ------------------------------------------------------------------ */
  var H = {};

  /* ---------- สาธารณะ ---------- */
  var LOG_LIMIT = 100;   // ประวัติต่อโครงการหลักที่ส่งให้หน้าเว็บ (ใช้หาสถานะ ณ สิ้นช่วงเวลาที่เลือก)
  H.bootstrap = { fn: function (ctx) {
    var cached = ctx.env.cacheGet('boot'); if (cached) return cached;
    var db = ctx.db, projects = db.all('Projects').filter(function (p) { return truthy(p.Visible); })
      .sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); });
    var keys = {}; projects.forEach(function (p) { keys[p.ProjectKey] = 1; });
    var recs = db.all('Records').filter(function (r) { return r.Status === 'approved' && keys[r.ProjectKey]; });
    var settings = db.all('Settings').filter(function (s) { return s.Key !== 'x'; });
    var recent = recs.slice().sort(function (a, b) { return String(b.CreatedAt).localeCompare(String(a.CreatedAt)); }).slice(0, 14).map(function (r) {
      return { ProjectKey: r.ProjectKey, Date: r.Date, Who: r.SubmitterType === 'dept' ? r.DeptName : GROUP_LABEL[r.SubmitterType] || 'ผู้ร่วมโครงการ', Type: r.SubmitterType, Qty: r.Qty, Unit: r.Unit, Kind: r.Kind, Category: r.Category };
    });
    var Sset = settingsMap(settings), pmapB = idx(projects, 'ProjectKey'), deptById = idx(db.all('Departments'), 'DepartmentID');
    var deptName = function (r) { var d = deptById[r.SubmitterRef]; return d ? d.DepartmentName : (r.DeptName || r.SubmitterName); };   // ใช้ชื่อปัจจุบัน ถ้าหน่วยงานเปลี่ยนชื่อภายหลัง
    var leaderMap = {};
    recs.forEach(function (r) {
      if (r.SubmitterType !== 'dept' || r.Kind !== 'collect') return;
      var dn = deptName(r), k = r.ProjectKey + '|' + r.Year + '|' + r.Month + '|' + dn, pj = pmapB[r.ProjectKey];
      var l = leaderMap[k] || (leaderMap[k] = { ProjectKey: r.ProjectKey, Year: num(r.Year), Month: num(r.Month), Dept: dn, Qty: 0, Count: 0 });
      l.Qty += evalRow(pj, r, Sset).q; l.Count++;   // แปลงเป็นหน่วยหลักก่อนรวม (เช่น ปี๊บ → ลิตร)
    });
    var logs = db.all('InitiativeLogs').filter(function (l) { return !truthy(l.IsDeleted); });
    var initiatives = db.all('Initiatives').map(function (i) {
      var my = logs.filter(function (l) { return l.InitiativeID === i.InitiativeID; }).sort(function (a, b) { return String(b.LogDate).localeCompare(String(a.LogDate)); });
      var o = omit(i, ['Owner']); o.Logs = my.slice(0, LOG_LIMIT).map(function (l) { return pick(l, ['LogDate', 'StatusText', 'Status', 'Progress', 'Actual']); }); return o;
    }).sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); });
    var depts = db.all('Departments').filter(function (d) { return truthy(d.IsActive); })
      .sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); }).map(function (d) { return { id: d.DepartmentID, name: d.DepartmentName, pin: !!d.PinHash }; });
    var distMap = {};
    db.all('Requests').forEach(function (r) {
      if (r.Status !== 'received') return;
      var ym = ymOf(r.AdminAt || r.CreatedAt), k = r.ProjectKey + '|' + r.Unit + '|' + ym, d = distMap[k] || (distMap[k] = { ProjectKey: r.ProjectKey, Unit: r.Unit, Ym: ym, Qty: 0, Count: 0 });
      d.Qty += num(r.ConfirmedQty); d.Count++;
    });
    var distributed = Object.keys(distMap).map(function (k) { return distMap[k]; });
    var dmMap = {}, deptMonthly = [];   // หน่วยงาน × เดือน (โครงการที่รายงานรายเดือน เช่น Paperless)
    recs.forEach(function (r) {
      var pp = pmapB[r.ProjectKey]; if (!pp || pp.Mode !== 'monthly' || r.SubmitterType !== 'dept' || r.Kind !== 'collect') return;
      var k = r.ProjectKey + '|' + r.Year + '|' + r.Month + '|' + deptName(r), e = dmMap[k];
      if (!e) { e = dmMap[k] = { ProjectKey: r.ProjectKey, Year: num(r.Year), Month: num(r.Month), Dept: deptName(r), Qty: 0, Qty2: 0 }; deptMonthly.push(e); }
      e.Qty += evalRow(pp, r, Sset).q; e.Qty2 += num(r.Qty2);
    });
    var boards = {};
    projects.forEach(function (p) { if (p.Metric === 'oil') boards[p.ProjectKey] = ftfBoard(recs.filter(function (r) { return r.ProjectKey === p.ProjectKey; }), Sset); });
    var sales = db.all('Sales').filter(function (s) { return keys[s.ProjectKey]; }).sort(function (a, b) { return String(b.SaleDate).localeCompare(String(a.SaleDate)); }).slice(0, 500).map(function (s) {
      return { SaleID: s.SaleID, ProjectKey: s.ProjectKey, SaleDate: s.SaleDate, Qty: s.Qty, Unit: s.Unit, QtyUnsellable: s.QtyUnsellable, UnitPrice: s.UnitPrice, Amount: s.Amount, Buyer: s.BuyerType === 'shop' ? s.BuyerName : 'บุคคลทั่วไป', BuyerType: s.BuyerType };
    });
    var shItems = db.all('ShareItems').filter(function (i) { return truthy(i.IsActive); });
    var shLedger = db.all('ShareLedger');
    var shareOut = shLedger.filter(function (l) { return l.Type === 'out'; }).sort(function (a, b) { return String(b.Date).localeCompare(String(a.Date)) || String(b.CreatedAt).localeCompare(String(a.CreatedAt)); });
    var share = {
      items: shItems.filter(function (i) { return num(i.Qty) > 0; }).sort(function (a, b) { return String(a.Category).localeCompare(String(b.Category)) || String(a.Name).localeCompare(String(b.Name)); })
        .map(function (i) { return { ItemID: i.ItemID, Name: i.Name, Category: i.Category, Unit: i.Unit, Qty: num(i.Qty), UnitValue: num(i.UnitValue) }; }),
      out: shareOut.slice(0, 1500).map(function (l) { return { Date: l.Date, Dept: l.DeptName, Item: l.ItemName, Qty: Math.abs(num(l.Qty)), Unit: l.Unit, Value: Math.abs(num(l.Qty)) * num(l.UnitValue) }; }),
      totals: { itemsInStock: shItems.filter(function (i) { return num(i.Qty) > 0; }).length, stockValue: shItems.reduce(function (a, i) { return a + num(i.Qty) * num(i.UnitValue); }, 0), outCount: shareOut.length, outValue: shareOut.reduce(function (a, l) { return a + Math.abs(num(l.Qty)) * num(l.UnitValue); }, 0) }
    };
    var allReq = db.all('Requests'), allUse = db.all('BatchUsage'), allChk = db.all('BatchChecks');
    var batches = db.all('Batches').filter(function (b) { return b.Status !== 'cancelled' && keys[b.ProjectKey]; }).sort(function (a, b) { return String(b.StartDate).localeCompare(String(a.StartDate)); }).slice(0, 200).map(function (b) {
      var o = omit(b, ['Location', 'Note', 'CreatedBy', 'CreatedAt', 'UpdatedAt', 'HarvestNote']), st = batchStock(b, allReq, allUse);
      o.Stock = st; o.Checks = allChk.filter(function (c) { return c.BatchID === b.BatchID; }).length;
      o.LastCheck = allChk.filter(function (c) { return c.BatchID === b.BatchID; }).reduce(function (m, c) { return String(c.CheckDate) > m ? String(c.CheckDate) : m; }, '');
      return o;
    });
    var vis = {}; batches.forEach(function (b) { vis[b.BatchID] = 1; });
    var batchLogs = allChk.filter(function (c) { return vis[c.BatchID]; }).sort(function (a, b) { return String(b.CheckDate).localeCompare(String(a.CheckDate)) || String(b.CreatedAt).localeCompare(String(a.CreatedAt)); }).slice(0, 150).map(function (c) {
      return { CheckID: c.CheckID, BatchID: c.BatchID, CheckDate: c.CheckDate, Temp: num(c.Temp) || '', Reading: num(c.Reading) || '', ReadingType: c.ReadingType, Smell: c.Smell, Appearance: c.Appearance, Moisture: c.Moisture, Action: c.Action, Note: c.Note, By: maskName(c.By), Source: c.Source };
    });
    var out = {
      version: VERSION, noticeVersion: NOTICE_VERSION, serverTime: stamp(ctx.env), logLimit: LOG_LIMIT,
      projects: projects.map(function (p) { var o = omit(p, ['AutoApprove', 'UpdatedBy', 'LogPinHash', 'LogPinSalt']); o.HasLogPin = !!p.LogPinHash; return o; }),
      settings: Sset, targets: db.all('Targets').filter(function (t) { return keys[t.ProjectKey]; }).map(function (t) { return pick(t, ['ProjectKey', 'Year', 'Month', 'Value']); }),   // ไม่ส่งชื่อผู้แก้ไขออกหน้าสาธารณะ
      deptTargets: db.all('DeptTargets').filter(function (t) { return keys[t.ProjectKey] && num(t.Value) > 0; }).map(function (t) { var d = deptById[t.DepartmentID]; return { ProjectKey: t.ProjectKey, Dept: d ? d.DepartmentName : t.DeptName, Year: num(t.Year), Value: num(t.Value) }; }),
      agg: aggregate(recs), recent: recent,
      leaders: Object.keys(leaderMap).map(function (k) { return leaderMap[k]; }), initiatives: initiatives, departments: depts, distributed: distributed,
      boards: boards, sales: sales, share: share, batches: batches, deptMonthly: deptMonthly, batchLogs: batchLogs
    };
    ctx.env.cachePut('boot', out, 300);
    return out;
  } };

  H.submit = { fn: function (ctx, p) {
    if (p.hp) bad('ไม่สามารถส่งข้อมูลได้', 'spam');
    var g = p.group; if (GROUPS.indexOf(g) < 0) bad('กรุณาเลือกกลุ่มผู้ใช้');
    var proj = getProject(ctx, p.project);
    if (!truthy(proj.Visible) || !truthy(proj.IsOpen)) bad('โครงการนี้ยังไม่เปิดรับบันทึกข้อมูล');
    if (!truthy(proj[GROUP_FLAG[g]])) bad('โครงการนี้ไม่ได้เปิดรับข้อมูลจากกลุ่ม "' + GROUP_LABEL[g] + '"');
    var who = { type: g };
    if (g === 'staff') {
      var code = str(p.staffCode, 20), nm = str(p.name, 120);
      if (!/^[0-9A-Za-z\-]{4,20}$/.test(code)) bad('รหัสพนักงานไม่ถูกต้อง (ตัวเลข/ตัวอักษร 4–20 ตัว)');
      if (nm.length < 3) bad('กรุณากรอกชื่อ-นามสกุล');
      if (!p.consent) bad('กรุณายอมรับประกาศการคุ้มครองข้อมูลส่วนบุคคล');
      who.ref = code; who.name = nm; who.dept = str(p.dept, 120);
    } else if (g === 'dept') {
      var d = ctx.db.all('Departments').filter(function (x) { return x.DepartmentID === p.deptId && truthy(x.IsActive); })[0];
      if (!d) bad('กรุณาเลือกหน่วยงาน');
      if (d.PinHash) {
        if (!ctx.env.rate('pin:' + d.DepartmentID, 8, 600)) bad('ใส่ PIN ผิดหลายครั้ง กรุณารอ 10 นาที', 'rate');
        if (hashSecret(String(p.pin || ''), d.PinSalt) !== d.PinHash) bad('PIN ของหน่วยงานไม่ถูกต้อง');
      }
      who.ref = d.DepartmentID; who.name = str(p.name, 120) || d.DepartmentName; who.dept = d.DepartmentName;
    } else {
      var mc = str(p.memberCode, 20).toUpperCase();
      var m = ctx.db.all('Members').filter(function (x) { return x.MemberCode === mc && x.Status === 'approved' && x.Type === g; })[0];
      if (!mc || !m) bad('ไม่พบรหัสสมาชิกที่อนุมัติแล้ว กรุณาสมัครเข้าร่วมโครงการก่อน');
      var allowed = splitList(m.Projects); if (allowed.length && allowed.indexOf(proj.ProjectKey) < 0) bad('รหัสสมาชิกนี้ยังไม่ได้รับอนุมัติให้เข้าร่วมโครงการนี้');
      who.ref = m.MemberID; who.name = m.Org ? m.Name + ' (' + m.Org + ')' : m.Name; who.dept = '';
    }
    if (!ctx.env.rate('sub:' + who.type + ':' + who.ref, 40, 3600)) bad('ส่งข้อมูลถี่เกินไป กรุณาลองใหม่ภายหลัง', 'rate');
    var status = splitList(proj.AutoApprove).indexOf(g) >= 0 ? 'approved' : 'pending';
    var rec = buildRecord(ctx, proj, p, who, status, 'web');
    rec.Kind = proj.Metric === 'share' ? 'offer' : (p.kind === 'issue' && proj.Metric === 'oil' ? 'issue' : 'collect');   // แบ่งปัน = ข้อเสนอรอรับเข้าคลัง · ทอดไม่ทิ้ง = รับแกลลอนเปล่า/ส่งคืน
    rec.Amount = proj.Metric === 'share' ? rec.Amount : 0;
    var all = ctx.db.all('Records'), dup = null;
    if (proj.Mode === 'monthly') {
      dup = all.filter(function (r) { return r.ProjectKey === proj.ProjectKey && r.SubmitterType === who.type && r.SubmitterRef === who.ref && num(r.Year) === rec.Year && num(r.Month) === rec.Month && r.Kind === 'collect' && r.Category === rec.Category; })[0];
    } else {
      var cut = new Date(ctx.env.now().getTime() - 10 * 60000).toISOString().slice(0, 16).replace('T', ' ');
      dup = all.filter(function (r) { return r.SubmitterRef === who.ref && r.ProjectKey === proj.ProjectKey && r.Date === rec.Date && r.Kind === rec.Kind && num(r.Qty) === rec.Qty && r.Item === rec.Item && String(r.CreatedAt) >= cut; })[0];
      if (dup) bad('พบข้อมูลที่เหมือนกันเพิ่งถูกส่งไปแล้ว', 'duplicate');
    }
    if (dup) {
      ctx.db.update('Records', 'RecordID', dup.RecordID, { Qty: rec.Qty, Qty2: rec.Qty2, Unit: rec.Unit, Note: rec.Note, Item: rec.Item, Status: status, ReviewedBy: rec.ReviewedBy, ReviewedAt: rec.ReviewedAt, UpdatedAt: rec.UpdatedAt });
      rec.RecordID = dup.RecordID; rec.replaced = true;
    } else ctx.db.append('Records', rec);
    ctx.actor = GROUP_LABEL[g] + ':' + who.ref; audit(ctx, rec.replaced ? 'submit-update' : 'submit', rec.RecordID, proj.ProjectKey + ' ' + rec.Qty + ' ' + rec.Unit);
    invalidate(ctx);
    var ev = evalRow(proj, rec, settingsMap(ctx.db.all('Settings')));
    return { id: rec.RecordID, status: status, replaced: !!rec.replaced, co2: ev.co2 };
  } };

  H.register = { fn: function (ctx, p) {
    if (p.hp) bad('ไม่สามารถส่งข้อมูลได้', 'spam');
    var type = p.type === 'company' ? 'company' : 'public';
    var name = str(p.name, 120), org = str(p.org, 160), phone = str(p.phone, 20).replace(/[^0-9+]/g, ''), email = str(p.email, 120);
    if (name.length < 3) bad('กรุณากรอกชื่อ-นามสกุล' + (type === 'company' ? 'ผู้ประสานงาน' : ''));
    if (type === 'company' && org.length < 2) bad('กรุณากรอกชื่อบริษัท/องค์กร');
    if (phone.length < 9) bad('กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง');
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad('รูปแบบอีเมลไม่ถูกต้อง');
    if (!p.consent) bad('กรุณายอมรับประกาศการคุ้มครองข้อมูลส่วนบุคคล');
    if (!ctx.env.rate('reg:' + phone, 3, 3600)) bad('สมัครซ้ำถี่เกินไป กรุณาลองใหม่ภายหลัง', 'rate');
    var open = ctx.db.all('Projects').filter(function (x) { return truthy(x.Visible) && ((truthy(x.IsOpen) && truthy(x[GROUP_FLAG[type]])) || truthy(x.Requestable)); }).map(function (x) { return x.ProjectKey; });
    var sel = (Array.isArray(p.projects) ? p.projects : []).filter(function (k) { return open.indexOf(k) >= 0; });
    if (!sel.length) bad('กรุณาเลือกโครงการที่ต้องการเข้าร่วมอย่างน้อย 1 โครงการ');
    var dupe = ctx.db.all('Members').filter(function (m) { return m.Phone === phone && m.Type === type && m.Status !== 'rejected'; })[0];
    if (dupe) bad('เบอร์โทรนี้เคยสมัครแล้ว (รหัสใบสมัคร ' + dupe.MemberID + ') กรุณาตรวจสอบสถานะ', 'duplicate');
    var id = newId(ctx.env, 'M');
    ctx.db.append('Members', { MemberID: id, Type: type, Name: name, Org: org, Phone: phone, Email: email, Projects: sel.join(','), Status: 'pending', MemberCode: '',
      ConsentAt: stamp(ctx.env), NoticeVersion: NOTICE_VERSION, CreatedAt: stamp(ctx.env), ReviewedBy: '', ReviewedAt: '', Note: '' });
    ctx.actor = GROUP_LABEL[type]; audit(ctx, 'register', id, sel.join(','));
    return { id: id };
  } };

  H.memberStatus = { fn: function (ctx, p) {
    if (!ctx.env.rate('ms:' + str(p.id, 20), 10, 600)) bad('ตรวจสอบถี่เกินไป กรุณารอสักครู่', 'rate');
    var phone = str(p.phone, 20).replace(/[^0-9+]/g, '');
    var m = ctx.db.all('Members').filter(function (x) { return x.MemberID === str(p.id, 20).toUpperCase() && x.Phone === phone; })[0];
    if (!m) bad('ไม่พบใบสมัคร กรุณาตรวจสอบรหัสใบสมัครและเบอร์โทร', 'not_found');
    return { status: m.Status, code: m.Status === 'approved' ? m.MemberCode : '', name: m.Name, note: m.Note || '' };
  } };

  H.inquiry = { fn: function (ctx, p) {
    if (p.hp) bad('ไม่สามารถส่งข้อมูลได้', 'spam');
    var q = str(p.question, 1500), name = str(p.name, 120), contact = str(p.contact, 120);
    if (name.length < 2 || q.length < 5 || contact.length < 5) bad('กรุณากรอกชื่อ ช่องทางติดต่อ และข้อความให้ครบถ้วน');
    if (!ctx.env.rate('inq', 20, 3600)) bad('ส่งข้อความถี่เกินไป กรุณาลองใหม่ภายหลัง', 'rate');
    var id = newId(ctx.env, 'Q');
    ctx.db.append('Inquiries', { InquiryID: id, CreatedAt: stamp(ctx.env), Name: name, Contact: contact, Topic: str(p.topic, 120), Question: q, Status: 'open', Reply: '', RepliedBy: '', RepliedAt: '' });
    return { id: id };
  } };

  /* ---------- ขอรับผลิตภัณฑ์ (น้ำยา EM / ปุ๋ยหมัก ฯลฯ) ---------- */
  var REQ_STATUS = ['pending', 'approved', 'ready', 'received', 'rejected', 'cancelled'];

  /** ยืนยันตัวตนผู้ขอตามกลุ่ม (ตรรกะเดียวกับการส่งข้อมูล) */
  function identify(ctx, p, g, proj) {
    var who = { type: g };
    if (g === 'staff') {
      var code = str(p.staffCode, 20), nm = str(p.name, 120);
      if (!/^[0-9A-Za-z\-]{4,20}$/.test(code)) bad('รหัสพนักงานไม่ถูกต้อง (ตัวเลข/ตัวอักษร 4–20 ตัว)');
      if (nm.length < 3) bad('กรุณากรอกชื่อ-นามสกุล');
      who.ref = code; who.name = nm; who.dept = str(p.dept, 120);
    } else if (g === 'dept') {
      var d = ctx.db.all('Departments').filter(function (x) { return x.DepartmentID === p.deptId && truthy(x.IsActive); })[0];
      if (!d) bad('กรุณาเลือกหน่วยงาน');
      if (d.PinHash) {
        if (!ctx.env.rate('pin:' + d.DepartmentID, 8, 600)) bad('ใส่ PIN ผิดหลายครั้ง กรุณารอ 10 นาที', 'rate');
        if (hashSecret(String(p.pin || ''), d.PinSalt) !== d.PinHash) bad('PIN ของหน่วยงานไม่ถูกต้อง');
      }
      who.ref = d.DepartmentID; who.name = str(p.name, 120) || d.DepartmentName; who.dept = d.DepartmentName;
    } else {
      var mc = str(p.memberCode, 20).toUpperCase();
      var m = ctx.db.all('Members').filter(function (x) { return x.MemberCode === mc && x.Status === 'approved' && x.Type === g; })[0];
      if (!mc || !m) bad('ไม่พบรหัสสมาชิกที่อนุมัติแล้ว กรุณาสมัครเข้าร่วมโครงการก่อน');
      who.ref = m.MemberID; who.name = m.Name; who.org = m.Org; who.dept = '';
    }
    return who;
  }

  H.requestProduct = { fn: function (ctx, p) {
    if (p.hp) bad('ไม่สามารถส่งข้อมูลได้', 'spam');
    var g = p.group; if (GROUPS.indexOf(g) < 0) bad('กรุณาเลือกกลุ่มผู้ใช้');
    var proj = getProject(ctx, p.project);
    if (!truthy(proj.Visible) || !truthy(proj.Requestable)) bad('โครงการนี้ไม่เปิดให้ขอรับผลิตภัณฑ์');
    if (g !== 'dept' && !p.consent) bad('กรุณายอมรับประกาศการคุ้มครองข้อมูลส่วนบุคคล');
    var who = identify(ctx, p, g, proj);
    if (g === 'public' || g === 'company') {
      var mem = ctx.db.all('Members').filter(function (x) { return x.MemberID === who.ref; })[0], allowed = splitList(mem && mem.Projects);
      if (allowed.length && allowed.indexOf(proj.ProjectKey) < 0) bad('รหัสสมาชิกนี้ยังไม่ได้รับอนุมัติให้เข้าร่วมโครงการนี้');
    }
    var phone = str(p.phone, 20).replace(/[^0-9+]/g, ''); if (phone.length < 9) bad('กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง (ใช้ติดต่อและตรวจสถานะ)');
    var email = str(p.email, 120); if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad('รูปแบบอีเมลไม่ถูกต้อง');
    var qty = num(p.qty); if (!(qty > 0) || qty > 100000) bad('กรุณาระบุปริมาณที่ต้องการเป็นตัวเลขที่มากกว่า 0');
    var units = splitList(proj.RequestUnits || proj.Units), unit = str(p.unit, 20) || units[0], itemId = '';
    if (proj.Metric === 'share') {   // คลังแบ่งปัน: ต้องเลือกรายการและไม่เกินที่คงเหลือ
      if (!truthy(proj[GROUP_FLAG[g]])) bad('โครงการนี้เปิดให้เบิกเฉพาะเจ้าหน้าที่/หน่วยงาน');
      var it = ctx.db.all('ShareItems').filter(function (x) { return x.ItemID === p.itemId && truthy(x.IsActive); })[0];
      if (!it) bad('กรุณาเลือกรายการที่ต้องการเบิก');
      if (qty > num(it.Qty)) bad('"' + it.Name + '" คงเหลือเพียง ' + num(it.Qty) + ' ' + it.Unit);
      unit = it.Unit; itemId = it.ItemID;
    } else if (units.length && units.indexOf(unit) < 0) bad('หน่วยนับไม่ถูกต้อง');
    var purpose = str(p.purpose, 200); if (purpose.length < 3) bad('กรุณาระบุวัตถุประสงค์การใช้งาน');
    var wanted = /^\d{4}-\d{2}-\d{2}$/.test(p.wantedDate || '') ? p.wantedDate : '';
    if (wanted && (wanted < today(ctx.env) || wanted > isoDate(Number(today(ctx.env).slice(0, 4)) + 1, 12, 31))) bad('วันที่ต้องการรับไม่ถูกต้อง');
    if (!ctx.env.rate('req:' + g + ':' + who.ref, 10, 3600)) bad('ส่งคำขอถี่เกินไป กรุณาลองใหม่ภายหลัง', 'rate');
    var open = ctx.db.all('Requests').filter(function (r) { return r.ProjectKey === proj.ProjectKey && r.Phone === phone && (r.Status === 'pending' || r.Status === 'approved' || r.Status === 'ready'); });
    if (open.length >= 3) bad('มีคำขอที่ยังไม่เสร็จสิ้นหลายรายการแล้ว (เช่น ' + open[0].RequestID + ') กรุณารอการดำเนินการก่อน', 'duplicate');
    var id = newId(ctx.env, 'RQ'), now = stamp(ctx.env);
    var auto = splitList(proj.AutoApprove).indexOf(g) >= 0;
    ctx.db.append('Requests', { RequestID: id, ProjectKey: proj.ProjectKey, Group: g, RequesterRef: who.ref, Name: who.name, Org: who.org || who.dept || '', Phone: phone, Email: email, Qty: qty, Unit: unit,
      Purpose: purpose, Place: str(p.place, 200), WantedDate: wanted, Note: str(p.note, 400), Status: auto ? 'approved' : 'pending', ConfirmedQty: 0, AdminNote: '', AdminBy: auto ? 'อัตโนมัติ' : '', AdminAt: auto ? now : '', CreatedAt: now, ItemID: itemId, BatchID: '' });
    ctx.actor = GROUP_LABEL[g] + ':' + who.ref; audit(ctx, 'request', id, proj.ProjectKey + ' ' + qty + ' ' + unit);
    return { id: id, status: auto ? 'approved' : 'pending' };
  } };

  H.requestStatus = { fn: function (ctx, p) {
    var id = str(p.id, 20).toUpperCase();
    if (!ctx.env.rate('rs:' + id, 10, 600)) bad('ตรวจสอบถี่เกินไป กรุณารอสักครู่', 'rate');
    var phone = str(p.phone, 20).replace(/[^0-9+]/g, '');
    var r = ctx.db.all('Requests').filter(function (x) { return x.RequestID === id && x.Phone === phone; })[0];
    if (!r) bad('ไม่พบคำขอ กรุณาตรวจสอบรหัสคำขอและเบอร์โทร', 'not_found');
    return { id: r.RequestID, project: r.ProjectKey, status: r.Status, qty: r.Qty, unit: r.Unit, confirmedQty: r.ConfirmedQty, note: r.AdminNote, createdAt: r.CreatedAt, wantedDate: r.WantedDate };
  } };

  H.cancelRequest = { fn: function (ctx, p) {
    var id = str(p.id, 20).toUpperCase(), phone = str(p.phone, 20).replace(/[^0-9+]/g, '');
    var r = ctx.db.all('Requests').filter(function (x) { return x.RequestID === id && x.Phone === phone; })[0];
    if (!r) bad('ไม่พบคำขอ', 'not_found');
    if (r.Status !== 'pending' && r.Status !== 'approved') bad('คำขอนี้ไม่สามารถยกเลิกได้แล้ว');
    ctx.db.update('Requests', 'RequestID', id, { Status: 'cancelled', AdminNote: 'ผู้ขอยกเลิกเอง', AdminAt: stamp(ctx.env) });
    ctx.actor = 'ผู้ขอ'; audit(ctx, 'request-cancel', id, ''); invalidate(ctx); return { ok: 1 };
  } };

  /** ช่วงเดือนที่ผู้ดูแลเลือก (p.from / p.to = yyyymm) — ไม่ส่งมา = ทุกช่วงเวลา */
  function inPeriod(p, ym) { return !(num(p.from) && ym < num(p.from)) && !(num(p.to) && ym > num(p.to)); }
  H.listRequests = { auth: 'viewer', fn: function (ctx, p) {
    return ctx.db.all('Requests').filter(function (r) { return (!p.status || r.Status === p.status) && (!p.project || r.ProjectKey === p.project) && inPeriod(p, ymOf(r.CreatedAt)); })
      .sort(function (a, b) { return String(b.CreatedAt).localeCompare(String(a.CreatedAt)); }).slice(0, 1000);
  } };

  H.reviewRequest = { auth: 'editor', fn: function (ctx, p) {
    var r = ctx.db.all('Requests').filter(function (x) { return x.RequestID === p.id; })[0]; if (!r) bad('ไม่พบคำขอ', 'not_found');
    if (REQ_STATUS.indexOf(p.status) < 0 || p.status === 'pending') bad('สถานะไม่ถูกต้อง');
    var patch = { Status: p.status, AdminNote: str(p.note, 300), AdminBy: ctx.user.name, AdminAt: stamp(ctx.env) };
    if (p.status === 'received') {
      if (r.Status === 'received') bad('คำขอนี้ส่งมอบไปแล้ว');
      var cq = num(p.confirmedQty) || num(r.Qty); if (!(cq > 0) || cq > 100000) bad('จำนวนที่ส่งมอบไม่ถูกต้อง'); patch.ConfirmedQty = cq;
      var rp = getProject(ctx, r.ProjectKey);
      if (r.ItemID) {   // เบิกจากคลังแบ่งปัน → ตัดสต็อก + บันทึกเป็นการแบ่งปันแล้ว
        var it = ctx.db.all('ShareItems').filter(function (x) { return x.ItemID === r.ItemID; })[0]; if (!it) bad('ไม่พบรายการในคลัง', 'not_found');
        shareIssue(ctx, rp, it, cq, r.Org || r.Name, r.RequestID, p.note);
      } else if (rp.Metric === 'food' || rp.Metric === 'leaf') {   // น้ำยา EM / ปุ๋ย → ตัดสต็อกรอบที่เลือก
        if (p.batchId) {
          var bt = ctx.db.all('Batches').filter(function (x) { return x.BatchID === p.batchId && x.ProjectKey === r.ProjectKey; })[0]; if (!bt) bad('ไม่พบรอบหมักที่เลือก', 'not_found');
          var st = batchStock(bt, ctx.db.all('Requests'), ctx.db.all('BatchUsage'));
          if (cq > st.remaining + 1e-9) bad('สต็อกรอบที่ ' + bt.BatchNo + ' เหลือ ' + st.remaining + ' ' + bt.YieldUnit + ' ไม่พอสำหรับ ' + cq);
          patch.BatchID = bt.BatchID;
        }
      }
    }
    ctx.db.update('Requests', 'RequestID', p.id, patch); audit(ctx, 'request-' + p.status, p.id, r.ProjectKey); invalidate(ctx);
    return { ok: 1 };
  } };

  /* ---------- รอบจำหน่าย/ส่งมอบ (ตลับหมึก · น้ำมันใช้แล้ว) ---------- */
  var SALE_METRICS = ['cartridge', 'oil', 'kitchen'];
  function upsertRecord(ctx, rec) { if (!ctx.db.update('Records', 'RecordID', rec.RecordID, omit(rec, ['RecordID', 'CreatedAt']))) ctx.db.append('Records', rec); }
  function ymd(iso) { return { y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)) }; }
  /** รอบจำหน่ายที่มียอดเงิน → สร้าง/แก้รายการ "รายได้" ในตารางข้อมูล เพื่อให้รายงานรวมมูลค่าได้ */
  function syncSaleRecord(ctx, s) {
    var id = 'SALE-' + s.SaleID;
    if (num(s.Amount) > 0) {
      var d = ymd(s.SaleDate), now = stamp(ctx.env);
      upsertRecord(ctx, { RecordID: id, ProjectKey: s.ProjectKey, Kind: 'revenue', Date: s.SaleDate, Year: d.y, Month: d.m, SubmitterType: 'dept', SubmitterRef: 'admin', SubmitterName: 'ผู้ดูแลระบบ', DeptName: '',
        Item: 'จำหน่าย', Category: '', Qty: num(s.Qty), Unit: s.Unit, Qty2: 0, Amount: num(s.Amount), Note: '', Status: 'approved', Source: 'sale', ReviewedBy: ctx.user ? ctx.user.name : '', ReviewedAt: now, CreatedAt: now, UpdatedAt: now });
    } else ctx.db.remove('Records', 'RecordID', id);
  }
  H.listSales = { auth: 'viewer', fn: function (ctx, p) {
    return ctx.db.all('Sales').filter(function (s) { return !p.project || s.ProjectKey === p.project; }).sort(function (a, b) { return String(b.SaleDate).localeCompare(String(a.SaleDate)); });
  } };
  H.saveSale = { auth: 'editor', fn: function (ctx, p) {
    var d = p.sale || {}, proj = getProject(ctx, d.ProjectKey);
    if (SALE_METRICS.indexOf(proj.Metric) < 0) bad('โครงการนี้ไม่มีรอบจำหน่าย/ส่งมอบ');
    if (!validIso(d.SaleDate)) bad('กรุณาระบุวันที่จำหน่าย');
    var qty = num(d.Qty), un = num(d.QtyUnsellable), price = num(d.UnitPrice);
    if (qty < 0 || un < 0 || price < 0) bad('จำนวนและราคาต้องไม่ติดลบ');
    if (!(qty + un > 0)) bad('กรุณาระบุจำนวนที่จำหน่ายได้ หรือจำหน่ายไม่ได้');
    var buyer = str(d.BuyerName, 160); if (qty > 0 && buyer.length < 2) bad('กรุณาระบุชื่อผู้ซื้อ (ร้าน/บริษัท/บุคคล)');
    var amount = num(d.Amount) > 0 ? num(d.Amount) : Math.round(qty * price * 100) / 100;
    var row = { ProjectKey: proj.ProjectKey, SaleDate: d.SaleDate, BuyerName: buyer, BuyerType: d.BuyerType === 'shop' ? 'shop' : 'person', Address: str(d.Address, 300), Phone: str(d.Phone, 30),
      Qty: qty, Unit: str(d.Unit, 20) || (proj.Metric === 'cartridge' ? 'ตลับ' : 'ลิตร'), QtyUnsellable: un, UnitPrice: price > 0 ? price : (qty > 0 ? Math.round(amount / qty * 100) / 100 : 0), Amount: amount, Note: str(d.Note, 300) };
    var id = d.SaleID;
    if (id) { if (!ctx.db.update('Sales', 'SaleID', id, row)) bad('ไม่พบรอบจำหน่าย', 'not_found'); }
    else { id = newId(ctx.env, 'SALE'); row.SaleID = id; row.CreatedBy = ctx.user.name; row.CreatedAt = stamp(ctx.env); ctx.db.append('Sales', row); }
    row.SaleID = id; syncSaleRecord(ctx, row);
    audit(ctx, d.SaleID ? 'edit-sale' : 'add-sale', id, proj.ProjectKey + ' ' + qty + ' × ' + row.UnitPrice); invalidate(ctx); return { id: id };
  } };
  H.deleteSale = { auth: 'editor', fn: function (ctx, p) {
    if (!ctx.db.remove('Sales', 'SaleID', p.id)) bad('ไม่พบรอบจำหน่าย', 'not_found');
    ctx.db.remove('Records', 'RecordID', 'SALE-' + p.id); audit(ctx, 'delete-sale', p.id, ''); invalidate(ctx); return { ok: 1 };
  } };

  /* ---------- คลังแบ่งปัน ---------- */
  /** เคลื่อนไหวสต็อก 1 รายการ (in / out / adjust) พร้อมลงบัญชีรับ-จ่าย — คืนรหัสรายการบัญชี */
  function shareMove(ctx, item, type, qty, o) {
    var now = stamp(ctx.env), cur = num(item.Qty), next = type === 'in' ? cur + qty : type === 'out' ? cur - qty : qty;
    if (next < -1e-9) bad('สต็อก "' + item.Name + '" ไม่พอ (คงเหลือ ' + cur + ' ' + item.Unit + ')');
    next = Math.max(0, Math.round(next * 1e6) / 1e6);
    ctx.db.update('ShareItems', 'ItemID', item.ItemID, { Qty: next, UpdatedAt: now });
    var id = newId(ctx.env, 'SL');
    ctx.db.append('ShareLedger', { LogID: id, Date: o.date || today(ctx.env), ItemID: item.ItemID, ItemName: item.Name, Type: type, Qty: type === 'adjust' ? next - cur : qty, Unit: item.Unit, UnitValue: num(item.UnitValue),
      DeptName: o.dept || '', Ref: o.ref || '', Note: str(o.note, 200), By: o.by || '', CreatedAt: now });
    item.Qty = next; return id;
  }
  /** จ่ายของให้หน่วยงาน: ตัดสต็อก + บันทึกเป็นผลลัพธ์ "แบ่งปันแล้ว" (มูลค่า = จำนวน × มูลค่าต่อหน่วย) */
  function shareIssue(ctx, proj, item, qty, dept, ref, note, dateIso) {
    var logId = shareMove(ctx, item, 'out', qty, { dept: dept, ref: ref, note: note, by: ctx.user ? ctx.user.name : '', date: dateIso });
    var sp = proj && proj.Metric === 'share' ? proj : ctx.db.all('Projects').filter(function (x) { return x.Metric === 'share'; })[0]; if (!sp) return;
    var d = dateIso || today(ctx.env), dd = ymd(d), now = stamp(ctx.env);
    ctx.db.append('Records', { RecordID: 'SH-' + logId, ProjectKey: sp.ProjectKey, Kind: 'collect', Date: d, Year: dd.y, Month: dd.m, SubmitterType: 'dept', SubmitterRef: 'stock', SubmitterName: dept, DeptName: dept,
      Item: item.Name, Category: item.Category, Qty: qty, Unit: item.Unit, Qty2: 0, Amount: Math.round(qty * num(item.UnitValue) * 100) / 100, Note: str(note, 200), Status: 'approved', Source: 'stock',
      ReviewedBy: ctx.user ? ctx.user.name : '', ReviewedAt: now, CreatedAt: now, UpdatedAt: now });
  }
  /** ข้อเสนอแบ่งปันที่ผู้ดูแลอนุมัติ → รับเข้าคลัง (สร้างรายการใหม่ถ้ายังไม่มีชื่อ/หน่วยเดียวกัน) */
  function offerToStock(ctx, rec) {
    var nm = str(rec.Item || rec.Category, 160) || 'รายการแบ่งปัน', now = stamp(ctx.env);
    var it = ctx.db.all('ShareItems').filter(function (x) { return String(x.Name).trim().toLowerCase() === nm.toLowerCase() && x.Unit === rec.Unit; })[0];
    var uv = num(rec.Qty) > 0 ? Math.round(num(rec.Amount) / num(rec.Qty) * 100) / 100 : 0;
    if (!it) { it = { ItemID: newId(ctx.env, 'SHI'), Name: nm, Category: rec.Category || 'อื่นๆ', Unit: rec.Unit, Qty: 0, UnitValue: uv, Note: '', IsActive: 1, CheckedAt: '', UpdatedAt: now }; ctx.db.append('ShareItems', it); }
    else if (!num(it.UnitValue) && uv > 0) { ctx.db.update('ShareItems', 'ItemID', it.ItemID, { UnitValue: uv }); it.UnitValue = uv; }
    shareMove(ctx, it, 'in', num(rec.Qty), { dept: rec.DeptName || rec.SubmitterName, ref: rec.RecordID, note: 'รับเข้าจากข้อเสนอแบ่งปัน', by: ctx.user ? ctx.user.name : '', date: rec.Date });
  }
  H.listShare = { auth: 'viewer', fn: function (ctx, p) {
    return { items: ctx.db.all('ShareItems').sort(function (a, b) { return String(a.Category).localeCompare(String(b.Category)) || String(a.Name).localeCompare(String(b.Name)); }),
      ledger: ctx.db.all('ShareLedger').filter(function (l) { return inPeriod(p, ymOf(l.Date)); }).sort(function (a, b) { return String(b.Date).localeCompare(String(a.Date)) || String(b.CreatedAt).localeCompare(String(a.CreatedAt)); }).slice(0, p.from ? 2000 : 300) };
  } };
  H.saveShareItem = { auth: 'editor', fn: function (ctx, p) {
    var d = p.item || {}, name = str(d.Name, 160), unit = str(d.Unit, 20);
    if (name.length < 2 || !unit) bad('กรุณากรอกชื่อรายการและหน่วยนับ');
    var row = { Name: name, Category: str(d.Category, 60) || 'อื่นๆ', Unit: unit, UnitValue: Math.max(0, num(d.UnitValue)), Note: str(d.Note, 200), IsActive: truthy(d.IsActive) ? 1 : 0, UpdatedAt: stamp(ctx.env) };
    if (d.ItemID) { if (!ctx.db.update('ShareItems', 'ItemID', d.ItemID, row)) bad('ไม่พบรายการ', 'not_found'); audit(ctx, 'edit-share-item', d.ItemID, name); invalidate(ctx); return { id: d.ItemID }; }
    if (ctx.db.all('ShareItems').some(function (x) { return String(x.Name).trim().toLowerCase() === name.toLowerCase() && x.Unit === unit; })) bad('มีรายการนี้ในคลังแล้ว');
    row.ItemID = newId(ctx.env, 'SHI'); row.Qty = 0; row.CheckedAt = ''; ctx.db.append('ShareItems', row);
    var q0 = Math.max(0, num(d.Qty)); if (q0 > 0) shareMove(ctx, row, 'in', q0, { note: 'ยอดตั้งต้น', by: ctx.user.name });
    audit(ctx, 'add-share-item', row.ItemID, name); invalidate(ctx); return { id: row.ItemID };
  } };
  H.shareStock = { auth: 'editor', fn: function (ctx, p) {
    var it = ctx.db.all('ShareItems').filter(function (x) { return x.ItemID === p.id; })[0]; if (!it) bad('ไม่พบรายการ', 'not_found');
    var qty = num(p.qty), date = validIso(p.date) ? p.date : today(ctx.env);
    if (['in', 'out', 'adjust'].indexOf(p.type) < 0) bad('ประเภทรายการไม่ถูกต้อง');
    if (p.type === 'adjust') { if (qty < 0) bad('ยอดนับต้องไม่ติดลบ'); shareMove(ctx, it, 'adjust', qty, { note: p.note || 'ปรับยอดตามการตรวจนับ', by: ctx.user.name, date: date }); ctx.db.update('ShareItems', 'ItemID', it.ItemID, { CheckedAt: stamp(ctx.env) }); }
    else {
      if (!(qty > 0)) bad('กรุณาระบุจำนวนที่มากกว่า 0');
      if (p.type === 'in') shareMove(ctx, it, 'in', qty, { dept: str(p.dept, 160), note: p.note || 'รับเข้า', by: ctx.user.name, date: date });
      else { var dept = str(p.dept, 160); if (dept.length < 2) bad('กรุณาระบุหน่วยงานที่รับของ'); shareIssue(ctx, null, it, qty, dept, '', p.note || 'เบิกโดยผู้ดูแล', date); }
    }
    audit(ctx, 'share-' + p.type, it.Name, qty + ' ' + it.Unit); invalidate(ctx); return { qty: it.Qty };
  } };

  /* ---------- รอบหมัก EM / ปุ๋ยหมัก ---------- */
  var BATCH_STATUS = ['planned', 'fermenting', 'harvested', 'cancelled'];
  function batchProject(ctx, key) { var p = getProject(ctx, key); if (p.Metric !== 'food' && p.Metric !== 'leaf') bad('โครงการนี้ไม่ใช้รอบหมัก'); return p; }
  /** รอบที่เริ่มหมักแล้ว → ลงรายการ "ขยะที่จัดการ" (น้ำหนักวัตถุดิบ) ในตารางข้อมูล เพื่อให้รายงานรวมได้ */
  function syncBatchRecord(ctx, b) {
    var id = 'BATCH-' + b.BatchID;
    if ((b.Status === 'fermenting' || b.Status === 'harvested') && num(b.InputKg) > 0) {
      var d = ymd(b.StartDate), now = stamp(ctx.env);
      upsertRecord(ctx, { RecordID: id, ProjectKey: b.ProjectKey, Kind: 'collect', Date: b.StartDate, Year: d.y, Month: d.m, SubmitterType: 'staff', SubmitterRef: 'batch', SubmitterName: 'ทีมงานสิ่งแวดล้อม', DeptName: 'งานสิ่งแวดล้อม',
        Item: 'รอบหมักที่ ' + b.BatchNo, Category: '', Qty: num(b.InputKg), Unit: 'กก.', Qty2: num(b.Containers), Amount: 0, Note: '', Status: 'approved', Source: 'batch', ReviewedBy: ctx.user ? ctx.user.name : '', ReviewedAt: now, CreatedAt: now, UpdatedAt: now });
    } else ctx.db.remove('Records', 'RecordID', id);
  }
  function expectedYield(proj, b) { return proj.Metric === 'food' ? num(b.Containers) * num(b.ContainerSize) * num(b.YieldPercent) / 100 : num(b.InputKg) * num(b.YieldPercent) / 100; }
  function batchDefaults(ctx, proj) {
    var S = settingsMap(ctx.db.all('Settings')), pre = proj.Metric === 'food' ? 'Em' : 'Compost';
    return { Stage1Days: num(S[pre + 'Stage1Days']), Stage2Days: num(S[pre + 'Stage2Days']), ReadyDays: num(S[pre + 'ReadyDays']), CheckEvery: num(S[pre + 'CheckIntervalDays']), YieldPercent: num(S[pre + 'YieldPercent']),
      ContainerSize: proj.Metric === 'food' ? num(S.EmDefaultBarrelLiters) : 0, YieldUnit: proj.Metric === 'food' ? 'ลิตร' : 'กก.' };
  }
  function nextBatchNo(ctx, key) { return ctx.db.all('Batches').filter(function (b) { return b.ProjectKey === key; }).reduce(function (m, b) { return Math.max(m, num(b.BatchNo)); }, 0) + 1; }
  H.listBatches = { auth: 'viewer', fn: function (ctx, p) {
    var reqs = ctx.db.all('Requests'), use = ctx.db.all('BatchUsage'), chk = ctx.db.all('BatchChecks');
    var list = ctx.db.all('Batches').filter(function (b) { return !p.project || b.ProjectKey === p.project; }).sort(function (a, b) { return String(b.StartDate).localeCompare(String(a.StartDate)); });
    return { batches: list.map(function (b) { var o = Object.assign({}, b); o.Stock = batchStock(b, reqs, use); return o; }),
      checks: chk.sort(function (a, b) { return String(b.CheckDate).localeCompare(String(a.CheckDate)); }), usage: use.sort(function (a, b) { return String(b.UsageDate).localeCompare(String(a.UsageDate)); }),
      defaults: { food: batchDefaults(ctx, { Metric: 'food' }), leaf: batchDefaults(ctx, { Metric: 'leaf' }) } };
  } };
  H.saveBatch = { auth: 'editor', fn: function (ctx, p) {
    var d = p.batch || {}, proj = batchProject(ctx, d.ProjectKey), def = batchDefaults(ctx, proj);
    if (!validIso(d.StartDate)) bad('กรุณาระบุวันเริ่มหมัก');
    var status = BATCH_STATUS.indexOf(d.Status) >= 0 ? d.Status : 'fermenting', inputKg = Math.max(0, num(d.InputKg)), cont = Math.max(0, num(d.Containers));
    if (status === 'fermenting' || status === 'harvested') {
      if (!(inputKg > 0)) bad('กรุณาระบุน้ำหนักวัตถุดิบรวม (กก.)');
      if (proj.Metric === 'food' && !(cont > 0)) bad('กรุณาระบุจำนวนถังหมัก');
    }
    var ex = d.BatchID ? ctx.db.all('Batches').filter(function (b) { return b.BatchID === d.BatchID; })[0] : null; if (d.BatchID && !ex) bad('ไม่พบรอบหมัก', 'not_found');
    var row = { ProjectKey: proj.ProjectKey, Status: status, StartDate: d.StartDate, InputKg: inputKg, Inputs: str(d.Inputs, 300), Containers: cont, Location: str(d.Location, 120), Note: str(d.Note, 400), UpdatedAt: stamp(ctx.env) };
    row.ContainerSize = proj.Metric === 'food' ? (num(d.ContainerSize) || (ex && num(ex.ContainerSize)) || def.ContainerSize) : 0;
    ['Stage1Days', 'Stage2Days', 'ReadyDays', 'CheckEvery', 'YieldPercent'].forEach(function (k) { row[k] = num(d[k]) > 0 ? num(d[k]) : (ex ? num(ex[k]) : def[k]); });
    if (!(row.Stage1Days < row.Stage2Days && row.Stage2Days < row.ReadyDays)) bad('จำนวนวันต้องเรียงจากน้อยไปมาก: ขั้นที่ 1 < ขั้นที่ 2 < พร้อมเก็บ');
    row.YieldUnit = def.YieldUnit; row.ExpectedYield = Math.round(expectedYield(proj, row) * 100) / 100;
    var id = d.BatchID;
    if (ex) { ctx.db.update('Batches', 'BatchID', id, row); }
    else { id = newId(ctx.env, 'BT'); row.BatchID = id; row.BatchNo = nextBatchNo(ctx, proj.ProjectKey); row.ActualYield = 0; row.HarvestDate = ''; row.HarvestNote = ''; row.CreatedBy = ctx.user.name; row.CreatedAt = stamp(ctx.env); ctx.db.append('Batches', row); }
    var full = Object.assign({}, ex || {}, row, { BatchID: id }); syncBatchRecord(ctx, full);
    audit(ctx, ex ? 'edit-batch' : 'add-batch', id, proj.ProjectKey + ' #' + full.BatchNo + ' ' + status); invalidate(ctx); return { id: id };
  } };
  H.planBatches = { auth: 'editor', fn: function (ctx, p) {
    var proj = batchProject(ctx, p.project), def = batchDefaults(ctx, proj), every = Math.floor(num(p.everyDays)), count = Math.floor(num(p.count)) || 1;
    if (!validIso(p.startDate)) bad('กรุณาระบุวันเริ่มรอบแรก'); if (count < 1 || count > 24) bad('จำนวนรอบต้องอยู่ระหว่าง 1–24'); if (count > 1 && every < 1) bad('กรุณาระบุระยะห่างระหว่างรอบ (วัน)');
    var no = nextBatchNo(ctx, proj.ProjectKey), made = [], now = stamp(ctx.env);
    for (var i = 0; i < count; i++) {
      var b = Object.assign({ BatchID: newId(ctx.env, 'BT'), ProjectKey: proj.ProjectKey, BatchNo: no + i, Status: 'planned', StartDate: addDays(p.startDate, i * every), InputKg: 0, Inputs: '', Containers: 0, Location: '', Note: str(p.note, 200),
        ExpectedYield: 0, ActualYield: 0, HarvestDate: '', HarvestNote: '', CreatedBy: ctx.user.name, CreatedAt: now, UpdatedAt: now }, def);
      ctx.db.append('Batches', b); made.push(b.BatchID);
    }
    audit(ctx, 'plan-batches', proj.ProjectKey, count + ' รอบ เริ่ม ' + p.startDate); invalidate(ctx); return { ids: made };
  } };
  H.harvestBatch = { auth: 'editor', fn: function (ctx, p) {
    var b = ctx.db.all('Batches').filter(function (x) { return x.BatchID === p.id; })[0]; if (!b) bad('ไม่พบรอบหมัก', 'not_found');
    if (b.Status === 'planned' || b.Status === 'cancelled') bad('รอบนี้ยังไม่ได้เริ่มหมัก');
    var y = num(p.actualYield), date = validIso(p.date) ? p.date : today(ctx.env); if (!(y > 0) || y > 1e7) bad('กรุณาระบุผลผลิตที่ได้จริง');
    if (date < b.StartDate) bad('วันที่เก็บเกี่ยวต้องไม่ก่อนวันเริ่มหมัก');
    ctx.db.update('Batches', 'BatchID', b.BatchID, { Status: 'harvested', ActualYield: y, HarvestDate: date, HarvestNote: str(p.note, 300), UpdatedAt: stamp(ctx.env) });
    audit(ctx, 'harvest-batch', b.BatchID, '#' + b.BatchNo + ' ได้ ' + y + ' ' + b.YieldUnit + ' (คาด ' + b.ExpectedYield + ')'); invalidate(ctx); return { ok: 1 };
  } };
  H.addBatchCheck = { auth: 'editor', fn: function (ctx, p) {
    var b = ctx.db.all('Batches').filter(function (x) { return x.BatchID === p.id; })[0]; if (!b) bad('ไม่พบรอบหมัก', 'not_found');
    if (b.Status !== 'fermenting') bad('บันทึกตรวจได้เฉพาะรอบที่กำลังหมัก');
    var date = validIso(p.date) ? p.date : today(ctx.env); if (date < b.StartDate || date > today(ctx.env)) bad('วันที่ตรวจต้องอยู่ระหว่างวันเริ่มหมักถึงวันนี้');
    var proj = getProject(ctx, b.ProjectKey), hasR = p.reading !== '' && p.reading != null;
    if (hasR && (num(p.reading) < 0 || num(p.reading) > 100)) bad('ค่าที่วัดไม่ถูกต้อง');
    ctx.db.append('BatchChecks', { CheckID: newId(ctx.env, 'CK'), BatchID: b.BatchID, CheckDate: date, Reading: hasR ? num(p.reading) : '', ReadingType: proj.Metric === 'food' ? 'ph' : 'temp', Smell: str(p.smell, 80), Appearance: str(p.appearance, 120),
      Action: str(p.action, 200), Note: str(p.note, 300), By: ctx.user.name, CreatedAt: stamp(ctx.env), Temp: p.temp !== '' && p.temp != null && num(p.temp) > 0 ? Math.min(150, num(p.temp)) : '', Moisture: str(p.moisture, 60), Source: 'admin' });
    audit(ctx, 'batch-check', b.BatchID, date); invalidate(ctx); return { ok: 1 };
  } };
  /** ผู้ดูแลหมักบันทึกการหมักผ่านลิงก์/QR — ยืนยันด้วย PIN ของโครงการ (ผู้ดูแลระบบเป็นผู้ออก PIN) */
  H.submitFermentLog = { fn: function (ctx, p) {
    if (p.hp) bad('ไม่สามารถส่งข้อมูลได้', 'spam');
    var proj = batchProject(ctx, str(p.project, 24)); if (!truthy(proj.Visible)) bad('ไม่พบโครงการที่เลือก', 'not_found');
    if (!proj.LogPinHash) bad('โครงการนี้ยังไม่เปิดให้บันทึกการหมักผ่านลิงก์ — ให้ผู้ดูแลระบบออก PIN ก่อน');
    if (!ctx.env.rate('logpin:' + proj.ProjectKey, 25, 600)) bad('ใส่ PIN ผิดหลายครั้ง กรุณารอ 10 นาที', 'rate');
    if (hashSecret(String(p.pin || ''), proj.LogPinSalt) !== proj.LogPinHash) bad('PIN ไม่ถูกต้อง');
    var b = ctx.db.all('Batches').filter(function (x) { return x.BatchID === p.batchId && x.ProjectKey === proj.ProjectKey; })[0]; if (!b) bad('ไม่พบรอบหมักที่เลือก', 'not_found');
    if (b.Status !== 'fermenting') bad('บันทึกได้เฉพาะรอบที่กำลังหมัก');
    var by = str(p.by, 80); if (by.length < 2) bad('กรุณากรอกชื่อผู้บันทึก');
    var date = validIso(p.date) ? p.date : today(ctx.env); if (date < b.StartDate || date > today(ctx.env)) bad('วันที่ต้องอยู่ระหว่างวันเริ่มหมักถึงวันนี้');
    var hasT = p.temp !== '' && p.temp != null; if (hasT && (!(num(p.temp) > 0) || num(p.temp) > 120)) bad('อุณหภูมิต้องอยู่ระหว่าง 1–120 °C');
    var acts = (Array.isArray(p.actions) ? p.actions : splitList(p.actions)).map(function (a) { return str(a, 40); }).filter(Boolean).slice(0, 8).join(', ');
    var row = { CheckID: newId(ctx.env, 'CK'), BatchID: b.BatchID, CheckDate: date, Reading: '', ReadingType: proj.Metric === 'food' ? 'ph' : 'temp', Smell: str(p.smell, 80), Appearance: str(p.appearance, 120), Action: acts, Note: str(p.note, 300), By: by, CreatedAt: stamp(ctx.env), Temp: hasT ? num(p.temp) : '', Moisture: str(p.moisture, 60), Source: 'public' };
    if (!row.Temp && !row.Smell && !row.Appearance && !row.Moisture && !row.Action && !row.Note) bad('กรุณากรอกข้อมูลอย่างน้อย 1 ช่อง (เช่น อุณหภูมิ กลิ่น หรือสิ่งที่ทำ)');
    ctx.db.append('BatchChecks', row); ctx.actor = 'ผู้ดูแลหมัก: ' + by; audit(ctx, 'batch-log', b.BatchID, proj.ProjectKey + ' #' + b.BatchNo + ' ' + date);
    invalidate(ctx); return { ok: 1, id: row.CheckID };
  } };
  H.issueLogPin = { auth: 'editor', fn: function (ctx, p) {
    var proj = batchProject(ctx, str(p.project, 24));
    if (p.clear) { ctx.db.update('Projects', 'ProjectKey', proj.ProjectKey, { LogPinHash: '', LogPinSalt: '' }); audit(ctx, 'clear-log-pin', proj.ProjectKey, ''); invalidate(ctx); return { pin: '' }; }
    var u = String(ctx.env.uuid()).replace(/[^0-9]/g, '') + '123456', pin = u.slice(0, 6), salt = String(ctx.env.uuid());
    ctx.db.update('Projects', 'ProjectKey', proj.ProjectKey, { LogPinHash: hashSecret(pin, salt), LogPinSalt: salt });
    audit(ctx, 'issue-log-pin', proj.ProjectKey, ''); invalidate(ctx); return { pin: pin };
  } };
  /** เลือกโครงการ/หัวข้อของหน้าสรุปผู้บริหาร */
  H.saveExecConfig = { auth: 'editor', fn: function (ctx, p) {
    var keys = (Array.isArray(p.projects) ? p.projects : []).map(function (k) { return str(k, 24); }).filter(function (k) { return /^[a-z][a-z0-9_]{1,23}$/.test(k); });
    var vals = { ExecProjects: keys.join(','), ExecTitle: str(p.title, 120) }, cur = idx(ctx.db.all('Settings'), 'Key'), typ = idx(DEFAULT_SETTINGS, 'Key');
    Object.keys(vals).forEach(function (k) {
      if (cur[k]) ctx.db.update('Settings', 'Key', k, { Value: vals[k] });
      else ctx.db.append('Settings', { Key: k, Value: vals[k], Label: typ[k].Label, Unit: '', Group: typ[k].Group, Note: typ[k].Note || '' });
    });
    audit(ctx, 'save-exec', keys.length + ' โครงการ', vals.ExecProjects); invalidate(ctx); return { ok: 1 };
  } };
  H.deleteBatchCheck = { auth: 'editor', fn: function (ctx, p) { if (!ctx.db.remove('BatchChecks', 'CheckID', p.id)) bad('ไม่พบรายการ', 'not_found'); audit(ctx, 'delete-batch-check', p.id, ''); invalidate(ctx); return { ok: 1 }; } };
  H.addBatchUsage = { auth: 'editor', fn: function (ctx, p) {
    var b = ctx.db.all('Batches').filter(function (x) { return x.BatchID === p.id; })[0]; if (!b) bad('ไม่พบรอบหมัก', 'not_found');
    if (b.Status !== 'harvested') bad('บันทึกการนำไปใช้ได้เฉพาะรอบที่เก็บเกี่ยวแล้ว');
    var q = num(p.qty), st = batchStock(b, ctx.db.all('Requests'), ctx.db.all('BatchUsage'));
    if (!(q > 0)) bad('กรุณาระบุจำนวนที่นำไปใช้'); if (q > st.remaining + 1e-9) bad('สต็อกคงเหลือเพียง ' + st.remaining + ' ' + b.YieldUnit);
    ctx.db.append('BatchUsage', { UsageID: newId(ctx.env, 'US'), BatchID: b.BatchID, UsageDate: validIso(p.date) ? p.date : today(ctx.env), Qty: q, Unit: b.YieldUnit, Place: str(p.place, 160), Purpose: str(p.purpose, 200), Note: str(p.note, 300), By: ctx.user.name, CreatedAt: stamp(ctx.env) });
    audit(ctx, 'batch-usage', b.BatchID, q + ' ' + b.YieldUnit); invalidate(ctx); return { ok: 1 };
  } };
  H.deleteBatchUsage = { auth: 'editor', fn: function (ctx, p) { if (!ctx.db.remove('BatchUsage', 'UsageID', p.id)) bad('ไม่พบรายการ', 'not_found'); audit(ctx, 'delete-batch-usage', p.id, ''); invalidate(ctx); return { ok: 1 }; } };

  /* ---------- กรอกตาราง หน่วยงาน × เดือน (โครงการที่รายงานรายเดือน เช่น Paperless) ---------- */
  function monthlyProject(ctx, key) { var p = getProject(ctx, key); if (p.Mode !== 'monthly') bad('โครงการนี้ไม่ได้รายงานรายเดือน'); return p; }
  H.listGrid = { auth: 'viewer', fn: function (ctx, p) {
    var proj = monthlyProject(ctx, p.project), y = Math.floor(num(p.year)); if (y < 2000 || y > 2100) bad('ปีไม่ถูกต้อง');
    var depts = ctx.db.all('Departments').filter(function (d) { return truthy(d.IsActive); }).sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); }).map(function (d) { return { id: d.DepartmentID, name: d.DepartmentName }; });
    var known = {}; depts.forEach(function (d) { known[d.id] = 1; });
    var cells = {}, extra = {};
    ctx.db.all('Records').forEach(function (r) {
      if (r.ProjectKey !== proj.ProjectKey || num(r.Year) !== y || r.SubmitterType !== 'dept' || r.Kind !== 'collect' || r.Status === 'rejected') return;
      cells[r.SubmitterRef + '|' + num(r.Month)] = { id: r.RecordID, qty: num(r.Qty), qty2: num(r.Qty2), status: r.Status };
      if (!known[r.SubmitterRef] && !extra[r.SubmitterRef]) { extra[r.SubmitterRef] = 1; depts.push({ id: r.SubmitterRef, name: (r.DeptName || r.SubmitterName) + (r.SubmitterRef === 'legacy' ? '' : ' (ไม่อยู่ในรายชื่อ)') }); }
    });
    var ix = targetIndex(ctx.db.all('Targets'), proj.ProjectKey), tg = []; for (var m = 1; m <= 12; m++) tg.push(Math.round(targetMonthIx(ix, y, m) * 100) / 100);
    return { project: proj.ProjectKey, year: y, unit: primaryUnit(proj), depts: depts, cells: cells, targets: tg };
  } };
  H.saveGrid = { auth: 'editor', fn: function (ctx, p) {
    var proj = monthlyProject(ctx, p.project), y = Math.floor(num(p.year)), field = p.field === 'qty2' ? 'qty2' : 'qty', cells = Array.isArray(p.cells) ? p.cells : [];
    if (cells.length > 2000) bad('แก้ไขได้ครั้งละไม่เกิน 2,000 ช่อง');
    var depts = idx(ctx.db.all('Departments'), 'DepartmentID'), recs = ctx.db.all('Records'), cur = {};
    recs.forEach(function (r) { if (r.ProjectKey === proj.ProjectKey && num(r.Year) === y && r.SubmitterType === 'dept' && r.Kind === 'collect') cur[r.SubmitterRef + '|' + num(r.Month)] = r; });
    var upd = {}, add = [], del = {}, now = stamp(ctx.env), unit = splitList(proj.Units)[0] || proj.Unit, n = { updated: 0, added: 0, removed: 0 };
    cells.forEach(function (c) {
      var m = Math.floor(num(c.month)), ref = String(c.deptId || ''), blank = c.value === '' || c.value == null, v = num(c.value), ex = cur[ref + '|' + m];
      if (m < 1 || m > 12) bad('เดือนไม่ถูกต้อง'); if (!blank && (v < 0 || v > 1e7)) bad('ตัวเลขไม่ถูกต้อง');
      if (!ex && !depts[ref]) bad('ไม่พบหน่วยงานรหัส ' + ref);
      if (blank || (v === 0 && !ex)) {   // ช่องว่าง → ลบรายการ (ถ้าอีกช่องไม่มีค่า) · 0 ที่ยังไม่มีรายการ = ไม่ทำอะไร
        if (ex && !blank) { upd[ex.RecordID] = pf(field, 0, now); }
        else if (ex) { var other = field === 'qty' ? num(ex.Qty2) : num(ex.Qty); if (other === 0) del[ex.RecordID] = 1; else upd[ex.RecordID] = pf(field, 0, now); }
        return;
      }
      if (ex) { upd[ex.RecordID] = pf(field, v, now); }
      else {
        if (field === 'qty2') bad('กรอกจำนวนแผ่น/ปริมาณก่อนกรอกจำนวนเรื่อง (หน่วยงาน ' + depts[ref].DepartmentName + ' เดือน ' + m + ')');
        var who = { type: 'dept', ref: ref, name: depts[ref].DepartmentName, dept: depts[ref].DepartmentName };
        var rec = buildRecord(ctx, proj, { year: y, month: m, qty: v, unit: unit }, who, 'approved', 'admin'); rec.ReviewedBy = ctx.user.name; rec.ReviewedAt = now; add.push(rec);
      }
    });
    function pf(f, v, t) { var o = { Status: 'approved', ReviewedBy: ctx.user.name, ReviewedAt: t, UpdatedAt: t }; o[f === 'qty' ? 'Qty' : 'Qty2'] = v; return o; }
    if (add.length) appendMany(ctx, 'Records', add);
    n.updated = updateMany(ctx, 'Records', 'RecordID', upd); n.added = add.length;
    var delIds = Object.keys(del); if (delIds.length) { ctx.db.replace('Records', ctx.db.all('Records').filter(function (r) { return !del[r.RecordID]; })); n.removed = delIds.length; }
    audit(ctx, 'save-grid', proj.ProjectKey + ' ' + y, 'แก้ ' + n.updated + ' · เพิ่ม ' + n.added + ' · ลบ ' + n.removed); invalidate(ctx); return n;
  } };

  /* ---------- เข้าสู่ระบบผู้ดูแล ---------- */
  H.login = { fn: function (ctx, p) {
    var u = str(p.username, 40).toLowerCase();
    if (!ctx.env.rate('login:' + u, 6, 600)) bad('ใส่รหัสผิดหลายครั้ง กรุณารอ 10 นาที', 'rate');
    var a = ctx.db.all('Admins').filter(function (x) { return String(x.Username).toLowerCase() === u; })[0];
    if (!a || !truthy(a.IsActive) || hashSecret(String(p.password || ''), a.Salt) !== a.PwHash) { ctx.actor = u || '-'; audit(ctx, 'login-fail', u, ''); bad('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 'auth'); }
    var token = String(ctx.env.uuid()) + String(ctx.env.uuid()).replace(/-/g, '');
    ctx.env.sessionPut(token, { u: a.Username }, 6 * 3600);
    ctx.db.update('Admins', 'Username', a.Username, { LastLoginAt: stamp(ctx.env) });
    ctx.user = { u: a.Username }; audit(ctx, 'login', a.Username, '');
    return { token: token, user: { username: a.Username, name: a.DisplayName, role: a.Role } };
  } };
  H.logout = { fn: function (ctx, p, token) { if (token) ctx.env.sessionDel(token); return {}; } };
  H.me = { auth: 'viewer', fn: function (ctx) { return ctx.user; } };

  /* ---------- ผู้ดูแล: ภาพรวม ---------- */
  /** เตือนผู้ดูแล: น้ำมันที่สะสมในครัวรอส่ง (เก็บสะสม − ส่งแล้ว) ถึงเกณฑ์ */
  function stockAlerts(ctx, recs) {
    var out = [], S = settingsMap(ctx.db.all('Settings')), limit = num(S.KitchenOilAlertLiters), sales = ctx.db.all('Sales');
    ctx.db.all('Projects').filter(function (p) { return p.Metric === 'kitchen'; }).forEach(function (p) {
      var coll = 0, sold = 0;
      recs.forEach(function (r) { if (r.ProjectKey === p.ProjectKey && r.Status === 'approved' && r.Kind === 'collect') coll += evalRow(p, r, S).liters; });
      sales.forEach(function (s) { if (s.ProjectKey === p.ProjectKey) sold += s.Unit === 'ปี๊บ' ? num(s.Qty) * num(S.KitchenLitersPerCan) : num(s.Qty); });
      var pend = Math.max(0, coll - sold);
      if (limit > 0 && pend >= limit) out.push({ type: 'stock', project: p.ProjectKey, label: p.Label, pending: Math.round(pend * 10) / 10, unit: 'ลิตร', limit: limit, text: 'น้ำมันคงค้างรอส่ง ' + Math.round(pend) + ' ลิตร (เกณฑ์เตือน ' + limit + ')' });
    });
    return out;
  }
  H.adminOverview = { auth: 'viewer', fn: function (ctx) {
    var recs = ctx.db.all('Records');
    return {
      pending: {
        records: recs.filter(function (r) { return r.Status === 'pending'; }).length,
        members: ctx.db.all('Members').filter(function (m) { return m.Status === 'pending'; }).length,
        inquiries: ctx.db.all('Inquiries').filter(function (q) { return q.Status === 'open'; }).length,
        requests: ctx.db.all('Requests').filter(function (q) { return q.Status === 'pending'; }).length
      },
      totalRecords: recs.length,
      latestPending: recs.filter(function (r) { return r.Status === 'pending'; }).sort(function (a, b) { return String(b.CreatedAt).localeCompare(String(a.CreatedAt)); }).slice(0, 8),
      audit: ctx.db.all('Audit').slice(-12).reverse(),
      projects: ctx.db.all('Projects').sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); }).map(function (p) { var o = omit(p, ['LogPinHash', 'LogPinSalt']); o.HasLogPin = !!p.LogPinHash; return o; }),
      settings: settingsMap(ctx.db.all('Settings')), targets: ctx.db.all('Targets'), deptTargets: ctx.db.all('DeptTargets'),
      agg: aggregate(recs), alerts: stockAlerts(ctx, recs)
    };
  } };

  H.listRecords = { auth: 'viewer', fn: function (ctx, p) {
    var q = str(p.q, 80).toLowerCase();
    var rows = ctx.db.all('Records').filter(function (r) {
      if (p.project && r.ProjectKey !== p.project) return false;
      if (p.status && r.Status !== p.status) return false;
      if (!inPeriod(p, num(r.Year) * 100 + num(r.Month))) return false;
      if (p.year && num(r.Year) !== num(p.year)) return false;
      if (p.month && num(r.Month) !== num(p.month)) return false;
      if (p.group && r.SubmitterType !== p.group) return false;
      if (q && [r.RecordID, r.SubmitterName, r.SubmitterRef, r.DeptName, r.Item, r.Note].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return String(b.CreatedAt).localeCompare(String(a.CreatedAt)); });
    var size = Math.min(num(p.pageSize) || 50, p.all ? 20000 : 200), page = Math.max(1, num(p.page) || 1);
    return { total: rows.length, page: page, rows: p.all ? rows.slice(0, size) : rows.slice((page - 1) * size, page * size) };
  } };

  H.reviewRecords = { auth: 'editor', fn: function (ctx, p) {
    var ids = Array.isArray(p.ids) ? p.ids.slice(0, 500) : [];
    if (['approved', 'rejected', 'pending'].indexOf(p.decision) < 0 || !ids.length) bad('ข้อมูลไม่ถูกต้อง');
    var n = 0, before = idx(ctx.db.all('Records'), 'RecordID'), stocked = 0, patches = {};
    ids.forEach(function (id) {
      var rr = before[id];
      if (rr && rr.Kind === 'offer' && p.decision === 'approved' && rr.Status !== 'approved') { offerToStock(ctx, rr); stocked++; }   // ข้อเสนอแบ่งปันที่อนุมัติ → รับเข้าคลัง
      if (rr) patches[id] = { Status: p.decision, ReviewedBy: ctx.user.name, ReviewedAt: stamp(ctx.env), UpdatedAt: stamp(ctx.env) };
    });
    n = updateMany(ctx, 'Records', 'RecordID', patches);
    audit(ctx, 'review-' + p.decision, ids.length + ' รายการ', ids.slice(0, 5).join(',') + (stocked ? ' (รับเข้าคลัง ' + stocked + ')' : '')); invalidate(ctx);
    return { updated: n, stocked: stocked };
  } };

  H.saveRecord = { auth: 'editor', fn: function (ctx, p) {
    var d = p.record || {}, proj = getProject(ctx, d.ProjectKey), now = stamp(ctx.env);
    var who = { type: GROUPS.indexOf(d.SubmitterType) >= 0 ? d.SubmitterType : 'dept', ref: str(d.SubmitterRef, 40) || 'admin', name: str(d.SubmitterName, 120) || ctx.user.name, dept: str(d.DeptName, 120) };
    var rec = buildRecord(ctx, proj, { year: d.Year, month: d.Month, date: d.Date, qty: d.Qty, qty2: d.Qty2, unit: d.Unit, amount: d.Amount, item: d.Item, category: d.Category, note: d.Note, kind: d.Kind }, who,
      ['approved', 'pending', 'rejected'].indexOf(d.Status) >= 0 ? d.Status : 'approved', 'admin');
    if (d.RecordID) {
      var patch = omit(rec, ['RecordID', 'CreatedAt', 'Source']); patch.ReviewedBy = ctx.user.name; patch.ReviewedAt = now;
      if (!ctx.db.update('Records', 'RecordID', d.RecordID, patch)) bad('ไม่พบรายการที่ต้องการแก้ไข', 'not_found');
      audit(ctx, 'edit-record', d.RecordID, proj.ProjectKey + ' ' + rec.Qty); invalidate(ctx); return { id: d.RecordID };
    }
    rec.ReviewedBy = ctx.user.name; rec.ReviewedAt = now; ctx.db.append('Records', rec);
    audit(ctx, 'add-record', rec.RecordID, proj.ProjectKey + ' ' + rec.Qty); invalidate(ctx); return { id: rec.RecordID };
  } };

  H.deleteRecords = { auth: 'editor', fn: function (ctx, p) {
    var ids = Array.isArray(p.ids) ? p.ids.slice(0, 500) : [], n = 0;
    ids.forEach(function (id) { n += ctx.db.remove('Records', 'RecordID', id) ? 1 : 0; });
    audit(ctx, 'delete-records', n + ' รายการ', ids.slice(0, 5).join(',')); invalidate(ctx); return { deleted: n };
  } };

  /* ---------- ผู้ดูแล: สมาชิก ---------- */
  H.listMembers = { auth: 'viewer', fn: function (ctx) {
    return ctx.db.all('Members').sort(function (a, b) { return String(b.CreatedAt).localeCompare(String(a.CreatedAt)); });
  } };
  H.reviewMember = { auth: 'editor', fn: function (ctx, p) {
    var m = ctx.db.all('Members').filter(function (x) { return x.MemberID === p.id; })[0];
    if (!m) bad('ไม่พบใบสมัคร', 'not_found');
    if (['approved', 'rejected'].indexOf(p.decision) < 0) bad('ข้อมูลไม่ถูกต้อง');
    var patch = { Status: p.decision, ReviewedBy: ctx.user.name, ReviewedAt: stamp(ctx.env), Note: str(p.note, 300) };
    if (p.decision === 'approved') {
      var used = ctx.db.all('Members').map(function (x) { return x.MemberCode; });
      var c; do { c = (m.Type === 'company' ? 'C-' : 'P-') + code6(ctx.env); } while (used.indexOf(c) >= 0);
      patch.MemberCode = m.MemberCode || c;
      if (Array.isArray(p.projects)) patch.Projects = p.projects.join(',');
    }
    ctx.db.update('Members', 'MemberID', p.id, patch); audit(ctx, 'member-' + p.decision, p.id, m.Name); return { code: patch.MemberCode || '' };
  } };

  /* ---------- ผู้ดูแล: โครงการย่อย / เป้าหมาย / ค่าตั้งต้น ---------- */
  H.saveProject = { auth: 'editor', fn: function (ctx, p) {
    var d = p.project || {}, key = str(d.ProjectKey, 24).toLowerCase();
    if (!/^[a-z][a-z0-9_]{1,23}$/.test(key)) bad('รหัสโครงการต้องเป็นตัวอักษรอังกฤษพิมพ์เล็ก/ตัวเลข/ _ (2–24 ตัว) ขึ้นต้นด้วยตัวอักษร');
    if (!str(d.Label, 80)) bad('กรุณากรอกชื่อโครงการ');
    if (!METRIC_INFO[d.Metric]) bad('ชนิดตัวชี้วัดไม่ถูกต้อง');
    var row = {
      ProjectKey: key, Label: str(d.Label, 80), Emoji: str(d.Emoji, 8) || '🌿', Color: /^#[0-9a-fA-F]{6}$/.test(d.Color || '') ? d.Color : '#0f766e',
      Tagline: str(d.Tagline, 200), HowTo: str(d.HowTo, 400), Metric: d.Metric, Unit: str(d.Unit, 20) || primaryUnit({ Metric: d.Metric }),
      Units: splitList(d.Units || d.Unit).join(','), Categories: splitList(String(d.Categories || '').replace(/\n/g, '|')).join('|'), Mode: d.Mode === 'monthly' ? 'monthly' : 'event',
      Co2PerUnit: Math.max(0, num(d.Co2PerUnit)), ForStaff: truthy(d.ForStaff) ? 1 : 0, ForDept: truthy(d.ForDept) ? 1 : 0, ForPublic: truthy(d.ForPublic) ? 1 : 0, ForCompany: truthy(d.ForCompany) ? 1 : 0,
      IsOpen: truthy(d.IsOpen) ? 1 : 0, Visible: truthy(d.Visible) ? 1 : 0, AutoApprove: splitList(d.AutoApprove).filter(function (g) { return GROUPS.indexOf(g) >= 0; }).join(','),
      SortOrder: num(d.SortOrder) || 99, UpdatedAt: stamp(ctx.env), UpdatedBy: ctx.user.name,
      Requestable: truthy(d.Requestable) ? 1 : 0, RequestUnits: splitList(d.RequestUnits).join(',')
    };
    var exists = ctx.db.all('Projects').filter(function (x) { return x.ProjectKey === key; })[0];
    if (exists) ctx.db.update('Projects', 'ProjectKey', key, row); else ctx.db.append('Projects', row);
    audit(ctx, exists ? 'edit-project' : 'add-project', key, row.Label); invalidate(ctx); return { key: key };
  } };

  H.saveTargets = { auth: 'editor', fn: function (ctx, p) {
    var key = str(p.project, 24), y = Math.floor(num(p.year)), vals = Array.isArray(p.values) ? p.values : [];
    getProject(ctx, key); if (y < 2000 || y > 2100) bad('ปีไม่ถูกต้อง');
    var keep = ctx.db.all('Targets').filter(function (t) { return !(t.ProjectKey === key && num(t.Year) === y); });
    if (p.mode === 'annual') {   // เป้ารายปีค่าเดียว (กระจายเป็นรายเดือน = ÷ 12) — ล้างแถวรายเดือนของปีนั้น
      var av = num(p.annual); if (av < 0 || av > 1e9) bad('เป้าหมายต้องเป็นตัวเลขที่ไม่ติดลบ');
      if (av > 0) keep.push({ TargetKey: key + '|' + y + '|0', ProjectKey: key, Year: y, Month: 0, Value: av, UpdatedBy: ctx.user.name, UpdatedAt: stamp(ctx.env) });
    } else {
      for (var m = 1; m <= 12; m++) {
        var v = num(vals[m - 1]); if (v < 0) bad('เป้าหมายต้องไม่ติดลบ');
        keep.push({ TargetKey: key + '|' + y + '|' + m, ProjectKey: key, Year: y, Month: m, Value: v, UpdatedBy: ctx.user.name, UpdatedAt: stamp(ctx.env) });
      }
    }
    ctx.db.replace('Targets', keep); audit(ctx, 'save-targets', key + ' ' + y, ''); invalidate(ctx); return { ok: 1 };
  } };

  /** ตั้งเป้ารายปีหลายโครงการพร้อมกัน — items = [{project, annual}] ส่งเฉพาะโครงการที่แก้ (0 = ยกเลิกเป้า) · แทนที่เป้าเดิมทั้งปีของโครงการนั้น */
  function annualValue(v) { v = Number(v); if (!isFinite(v) || v < 0 || v > 1e9) bad('เป้าหมายต้องเป็นตัวเลขที่ไม่ติดลบ'); return v; }
  function targetYear(v) { v = Math.floor(num(v)); if (v < 2000 || v > 2100) bad('ปีไม่ถูกต้อง'); return v; }
  H.saveTargetsBulk = { auth: 'editor', fn: function (ctx, p) {
    var y = targetYear(p.year), items = Array.isArray(p.items) ? p.items.slice(0, 200) : [], set = {}; if (!items.length) bad('ไม่มีรายการที่เปลี่ยนแปลง');
    items.forEach(function (it) { set[getProject(ctx, str(it.project, 24)).ProjectKey] = annualValue(it.annual); });
    var keep = ctx.db.all('Targets').filter(function (t) { return !(set[t.ProjectKey] != null && num(t.Year) === y); });
    Object.keys(set).forEach(function (k) { if (set[k] > 0) keep.push({ TargetKey: k + '|' + y + '|0', ProjectKey: k, Year: y, Month: 0, Value: set[k], UpdatedBy: ctx.user.name, UpdatedAt: stamp(ctx.env) }); });
    ctx.db.replace('Targets', keep); audit(ctx, 'save-targets', y + ' · ' + Object.keys(set).length + ' โครงการ', Object.keys(set).map(function (k) { return k + '=' + set[k]; }).join(', ')); invalidate(ctx); return { saved: Object.keys(set).length };
  } };
  /** เป้ารายปีของแต่ละหน่วยงาน — items = [{deptId, value}] ส่งเฉพาะที่แก้ (0 = ยกเลิกเป้า) */
  H.saveDeptTargets = { auth: 'editor', fn: function (ctx, p) {
    var proj = monthlyProject(ctx, str(p.project, 24)), y = targetYear(p.year), items = Array.isArray(p.items) ? p.items.slice(0, 1000) : [], depts = idx(ctx.db.all('Departments'), 'DepartmentID'), set = {};
    if (!items.length) bad('ไม่มีรายการที่เปลี่ยนแปลง');
    items.forEach(function (it) { var id = String(it.deptId || ''); if (!depts[id]) bad('ไม่พบหน่วยงานรหัส ' + id); set[id] = annualValue(it.value); });
    var keep = ctx.db.all('DeptTargets').filter(function (t) { return !(t.ProjectKey === proj.ProjectKey && num(t.Year) === y && set[t.DepartmentID] != null); });
    Object.keys(set).forEach(function (id) { if (set[id] > 0) keep.push({ TargetKey: proj.ProjectKey + '|' + id + '|' + y, ProjectKey: proj.ProjectKey, DepartmentID: id, DeptName: depts[id].DepartmentName, Year: y, Value: set[id], UpdatedBy: ctx.user.name, UpdatedAt: stamp(ctx.env) }); });
    ctx.db.replace('DeptTargets', keep); audit(ctx, 'save-dept-targets', proj.ProjectKey + ' ' + y, Object.keys(set).length + ' หน่วยงาน'); invalidate(ctx); return { saved: Object.keys(set).length };
  } };

  H.listSettings = { auth: 'viewer', fn: function (ctx) {
    var cur = idx(ctx.db.all('Settings'), 'Key');
    return DEFAULT_SETTINGS.map(function (d) { var c = cur[d.Key]; return { Key: d.Key, Value: c ? c.Value : d.Value, Label: d.Label, Unit: d.Unit || '', Group: d.Group, Note: d.Note || '', Type: d.t }; });
  } };
  H.saveSettings = { auth: 'owner', fn: function (ctx, p) {
    var items = Array.isArray(p.items) ? p.items : [], typ = idx(DEFAULT_SETTINGS, 'Key'), cur = idx(ctx.db.all('Settings'), 'Key'), changed = [];
    items.forEach(function (it) {
      var d = typ[it.Key]; if (!d) return;
      var v = d.t === 'n' ? Number(it.Value) : str(it.Value, 200);
      if (d.t === 'n' && (!isFinite(v) || v < 0)) bad('ค่า "' + d.Label + '" ต้องเป็นตัวเลขที่ไม่ติดลบ');
      if (it.Key === 'FiscalStartMonth' && (v < 1 || v > 12)) bad('เดือนเริ่มปีงบประมาณต้องอยู่ระหว่าง 1–12');
      if (cur[it.Key]) { if (String(cur[it.Key].Value) !== String(v)) { changed.push(it.Key + ': ' + cur[it.Key].Value + '→' + v); ctx.db.update('Settings', 'Key', it.Key, { Value: v }); } }
      else if (String(d.Value) !== String(v)) { changed.push(it.Key + ': ' + d.Value + '→' + v); ctx.db.append('Settings', { Key: d.Key, Value: v, Label: d.Label, Unit: d.Unit || '', Group: d.Group, Note: d.Note || '' }); }
    });
    audit(ctx, 'save-settings', changed.length + ' ค่า', changed.join('; ')); invalidate(ctx); return { changed: changed.length };
  } };

  /* ---------- ผู้ดูแล: หน่วยงาน ---------- */
  H.listDepartments = { auth: 'viewer', fn: function (ctx) {
    return ctx.db.all('Departments').sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); }).map(function (d) { var o = omit(d, ['PinHash', 'PinSalt']); o.HasPin = !!d.PinHash; return o; });
  } };
  H.saveDepartment = { auth: 'editor', fn: function (ctx, p) {
    var d = p.department || {}, name = str(d.DepartmentName, 160); if (name.length < 2) bad('กรุณากรอกชื่อหน่วยงาน');
    var all = ctx.db.all('Departments');
    if (all.some(function (x) { return x.DepartmentName === name && x.DepartmentID !== d.DepartmentID; })) bad('มีชื่อหน่วยงานนี้อยู่แล้ว');
    var row = { DepartmentName: name, IsActive: truthy(d.IsActive) ? 1 : 0, SortOrder: num(d.SortOrder) || all.length + 1, Email: str(d.Email, 120), UpdatedAt: stamp(ctx.env) };
    if (d.DepartmentID) { ctx.db.update('Departments', 'DepartmentID', d.DepartmentID, row); audit(ctx, 'edit-dept', d.DepartmentID, name); }
    else { row.DepartmentID = newId(ctx.env, 'D'); row.PinHash = ''; row.PinSalt = ''; ctx.db.append('Departments', row); audit(ctx, 'add-dept', row.DepartmentID, name); }
    invalidate(ctx); return { id: row.DepartmentID || d.DepartmentID };
  } };
  H.issuePin = { auth: 'editor', fn: function (ctx, p) {
    var d = ctx.db.all('Departments').filter(function (x) { return x.DepartmentID === p.id; })[0]; if (!d) bad('ไม่พบหน่วยงาน', 'not_found');
    if (p.clear) { ctx.db.update('Departments', 'DepartmentID', p.id, { PinHash: '', PinSalt: '' }); audit(ctx, 'clear-pin', d.DepartmentName, ''); invalidate(ctx); return { pin: '' }; }
    var u = String(ctx.env.uuid()).replace(/[^0-9]/g, '') + '123456', pin = u.slice(0, 6), salt = String(ctx.env.uuid());
    ctx.db.update('Departments', 'DepartmentID', p.id, { PinHash: hashSecret(pin, salt), PinSalt: salt });
    audit(ctx, 'issue-pin', d.DepartmentName, ''); invalidate(ctx); return { pin: pin };
  } };

  /* ---------- ผู้ดูแล: โครงการหลัก (ติดตามความก้าวหน้า) ---------- */
  H.listInitiatives = { auth: 'viewer', fn: function (ctx) {
    return { items: ctx.db.all('Initiatives').sort(function (a, b) { return num(a.SortOrder) - num(b.SortOrder); }), logs: ctx.db.all('InitiativeLogs').filter(function (l) { return !truthy(l.IsDeleted); }) };
  } };
  /** วิธีวัดความคืบหน้า: kpi = คำนวณจากค่าฐาน/เป้าหมาย/ค่าที่ทำได้ · manual = ผู้ดูแลประเมินร้อยละของงานที่แล้วเสร็จ */
  function kpiFields(d) {
    if (d.ProgressMode !== 'kpi') return { ProgressMode: 'manual', KpiName: str(d.KpiName, 120), KpiUnit: str(d.KpiUnit, 30), KpiBaseline: num(d.KpiBaseline), KpiTarget: num(d.KpiTarget), KpiActual: num(d.KpiActual) };
    if (!str(d.KpiName, 120)) bad('กรุณากรอกชื่อตัวชี้วัด'); if (str(d.KpiTarget, 30) === '') bad('กรุณากรอกค่าเป้าหมาย');
    ['KpiBaseline', 'KpiTarget', 'KpiActual'].forEach(function (k) { if (!isFinite(Number(d[k] || 0))) bad('ค่าฐาน ค่าเป้าหมาย และค่าที่ทำได้ ต้องเป็นตัวเลข'); });
    if (num(d.KpiTarget) === num(d.KpiBaseline)) bad('ค่าเป้าหมายต้องไม่เท่ากับค่าฐาน');
    return { ProgressMode: 'kpi', KpiName: str(d.KpiName, 120), KpiUnit: str(d.KpiUnit, 30), KpiBaseline: num(d.KpiBaseline), KpiTarget: num(d.KpiTarget), KpiActual: str(d.KpiActual, 30) === '' ? num(d.KpiBaseline) : num(d.KpiActual) };
  }
  H.saveInitiative = { auth: 'editor', fn: function (ctx, p) {
    var d = p.initiative || {}, name = str(d.Name, 200); if (name.length < 3) bad('กรุณากรอกชื่อโครงการ');
    if (['planned', 'ongoing', 'delayed', 'done'].indexOf(d.Status) < 0) bad('สถานะไม่ถูกต้อง');
    var sd = str(d.StartDate, 10), ed = str(d.TargetDate, 10); if (sd && ed && ed < sd) bad('กำหนดเสร็จต้องไม่อยู่ก่อนวันเริ่ม');
    var kpi = kpiFields(d);
    var row = { Name: name, Category: str(d.Category, 60), Department: str(d.Department, 160), Owner: str(d.Owner, 120), StartDate: str(d.StartDate, 10), TargetDate: str(d.TargetDate, 10),
      Status: d.Status, Progress: kpi.ProgressMode === 'kpi' ? kpiProgress(kpi.KpiBaseline, kpi.KpiTarget, kpi.KpiActual) : Math.min(100, Math.max(0, num(d.Progress))), Description: str(d.Description, 1000), Stage: str(d.Stage, 80), LinkedKey: str(d.LinkedKey, 24),
      IsArchived: truthy(d.IsArchived) ? 1 : 0, SortOrder: num(d.SortOrder) || 99, UpdatedAt: stamp(ctx.env) };
    Object.keys(kpi).forEach(function (k) { row[k] = kpi[k]; });
    if (d.InitiativeID) { ctx.db.update('Initiatives', 'InitiativeID', d.InitiativeID, row); audit(ctx, 'edit-initiative', d.InitiativeID, name); }
    else { row.InitiativeID = newId(ctx.env, 'PRJ'); row.CreatedAt = stamp(ctx.env); ctx.db.append('Initiatives', row); audit(ctx, 'add-initiative', row.InitiativeID, name); }
    invalidate(ctx); return { id: row.InitiativeID || d.InitiativeID };
  } };
  H.addInitiativeLog = { auth: 'editor', fn: function (ctx, p) {
    var i = ctx.db.all('Initiatives').filter(function (x) { return x.InitiativeID === p.id; })[0]; if (!i) bad('ไม่พบโครงการ', 'not_found');
    var text = str(p.text, 1000); if (text.length < 3) bad('กรุณากรอกความคืบหน้า');
    if (['planned', 'ongoing', 'delayed', 'done'].indexOf(p.status) < 0) bad('สถานะไม่ถูกต้อง');
    var isKpi = i.ProgressMode === 'kpi', act = str(p.actual, 30); if (isKpi && (act === '' || !isFinite(Number(act)))) bad('กรุณากรอกค่าที่ทำได้เป็นตัวเลข');
    var prog = isKpi ? kpiProgress(i.KpiBaseline, i.KpiTarget, act) : Math.min(100, Math.max(0, num(p.progress))); if (prog == null) bad('ค่าเป้าหมายเท่ากับค่าฐาน กรุณาแก้ไขตัวชี้วัดของโครงการก่อน');
    var date = validIso(str(p.date, 10)) ? str(p.date, 10) : today(ctx.env); if (date > today(ctx.env)) bad('วันที่บันทึกต้องไม่เป็นวันในอนาคต');
    var newer = ctx.db.all('InitiativeLogs').some(function (l) { return l.InitiativeID === p.id && !truthy(l.IsDeleted) && String(l.LogDate).slice(0, 10) > date; });   // บันทึกย้อนหลัง ต้องไม่ทับค่าปัจจุบัน
    ctx.db.append('InitiativeLogs', { LogID: newId(ctx.env, 'LOG'), InitiativeID: p.id, LogDate: date, StatusText: text, Status: p.status, Progress: prog, RecordedBy: ctx.user.name, CreatedAt: stamp(ctx.env), IsDeleted: 0, Actual: isKpi ? String(num(act)) : '' });
    if (!newer) { var up = { Status: p.status, Progress: prog, UpdatedAt: stamp(ctx.env) }; if (isKpi) up.KpiActual = num(act); ctx.db.update('Initiatives', 'InitiativeID', p.id, up); }
    audit(ctx, 'initiative-log', p.id, text.slice(0, 80)); invalidate(ctx); return { ok: 1, backdated: newer };
  } };

  /* ---------- ผู้ดูแล: บัญชี / บันทึกกิจกรรม / ข้อความ ---------- */
  H.listAdmins = { auth: 'owner', fn: function (ctx) { return ctx.db.all('Admins').map(function (a) { return omit(a, ['PwHash', 'Salt']); }); } };
  H.saveAdmin = { auth: 'owner', fn: function (ctx, p) {
    var d = p.admin || {}, u = str(d.Username, 40).toLowerCase();
    if (!/^[a-z0-9._-]{3,40}$/.test(u)) bad('ชื่อผู้ใช้ต้องเป็นตัวอักษรอังกฤษพิมพ์เล็ก/ตัวเลข 3–40 ตัว');
    if (!ROLE_RANK[d.Role]) bad('สิทธิ์ไม่ถูกต้อง');
    var ex = ctx.db.all('Admins').filter(function (x) { return x.Username === u; })[0];
    if (ex && ex.Username === ctx.user.u && (d.Role !== 'owner' || !truthy(d.IsActive))) bad('ไม่สามารถลดสิทธิ์หรือปิดบัญชีของตนเองได้');
    var row = { DisplayName: str(d.DisplayName, 80) || u, Role: d.Role, IsActive: truthy(d.IsActive) ? 1 : 0 };
    if (d.Password) { checkPassword(d.Password); row.Salt = String(ctx.env.uuid()); row.PwHash = hashSecret(d.Password, row.Salt); }
    if (ex) ctx.db.update('Admins', 'Username', u, row);
    else { if (!d.Password) bad('กรุณากำหนดรหัสผ่านเริ่มต้น'); row.Username = u; row.CreatedAt = stamp(ctx.env); row.LastLoginAt = ''; ctx.db.append('Admins', row); }
    audit(ctx, ex ? 'edit-admin' : 'add-admin', u, d.Role); return { ok: 1 };
  } };
  H.changePassword = { auth: 'viewer', fn: function (ctx, p) {
    var a = ctx.db.all('Admins').filter(function (x) { return x.Username === ctx.user.u; })[0];
    if (hashSecret(String(p.current || ''), a.Salt) !== a.PwHash) bad('รหัสผ่านปัจจุบันไม่ถูกต้อง');
    checkPassword(p.next); var salt = String(ctx.env.uuid());
    ctx.db.update('Admins', 'Username', a.Username, { Salt: salt, PwHash: hashSecret(p.next, salt) }); audit(ctx, 'change-password', a.Username, ''); return { ok: 1 };
  } };
  H.listAudit = { auth: 'viewer', fn: function (ctx, p) {
    var rows = ctx.db.all('Audit').reverse(), size = 60, page = Math.max(1, num(p.page) || 1);
    return { total: rows.length, rows: rows.slice((page - 1) * size, page * size) };
  } };
  H.listInquiries = { auth: 'viewer', fn: function (ctx) { return ctx.db.all('Inquiries').sort(function (a, b) { return String(b.CreatedAt).localeCompare(String(a.CreatedAt)); }); } };
  H.replyInquiry = { auth: 'editor', fn: function (ctx, p) {
    var ok = ctx.db.update('Inquiries', 'InquiryID', p.id, { Status: p.close ? 'closed' : 'answered', Reply: str(p.reply, 1500), RepliedBy: ctx.user.name, RepliedAt: stamp(ctx.env) });
    if (!ok) bad('ไม่พบข้อความ', 'not_found'); audit(ctx, 'reply-inquiry', p.id, ''); return { ok: 1 };
  } };

  /* ------------------------------------------------------------------ */
  function handle(action, payload, token, env, db) {
    try {
      var h = H[action]; if (!h) bad('ไม่พบคำสั่ง', 'not_found');
      var ctx = { db: db, env: env, user: null, actor: '' };
      if (h.auth) ctx.user = authenticate(ctx, token, h.auth);
      return { ok: true, data: h.fn(ctx, payload || {}, token) };
    } catch (e) {
      if (e instanceof AppError) return { ok: false, error: e.message, code: e.code };
      if (env && env.log) env.log(e);
      return { ok: false, error: 'เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง', code: 'server' };
    }
  }

  return {
    VERSION: VERSION, NOTICE_VERSION: NOTICE_VERSION, SCHEMA: SCHEMA, GROUPS: GROUPS, GROUP_LABEL: GROUP_LABEL, GROUP_FLAG: GROUP_FLAG,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS, DEFAULT_PROJECTS: DEFAULT_PROJECTS, METRIC_INFO: METRIC_INFO,
    handle: handle, sha256: sha256, hashSecret: hashSecret, checkPassword: checkPassword, settingsMap: settingsMap,
    maskName: maskName, tierOf: tierOf, TIER_LABEL: TIER_LABEL, ftfBoard: ftfBoard, batchInfo: batchInfo, batchStock: batchStock, addDays: addDays, daysBetween: daysBetween,
    goalStats: goalStats, goalSummary: goalSummary, deptGoal: deptGoal, paceStatus: paceStatus, kpiProgress: kpiProgress, plannedProgress: plannedProgress, planStats: planStats,
    targetSum: targetSum, targetOfYear: targetOfYear, targetMonthIx: targetMonthIx, targetIndex: targetIndex,
    evalRow: evalRow, summarize: summarize, periodRange: periodRange, ymAdd: ymAdd, ymCount: ymCount, ymOf: ymOf, ymFirstDay: ymFirstDay, ymLastDay: ymLastDay, monthsBetween: monthsBetween, previousRange: previousRange, aggregate: aggregate, primaryUnit: primaryUnit, emptyTotals: emptyTotals,
    truthy: truthy, splitList: splitList, num: num, stamp: stamp, newId: newId
  };
})();
