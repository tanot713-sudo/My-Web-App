/* ══════════════════════════════════════════════════════════════════
   Tanot — บันทึกงานบำรุงรักษา (maintenance.html) · ส่วนแสดงผล + อ่าน/เขียน storage
   ตรรกะ (วันครบรอบ/สถานะ/นำเข้า/ส่งออก) อยู่ใน mnt-calc.js (window.MntCalc) — ห้ามมีสูตรวันครบรอบในไฟล์นี้
   ข้อมูล (docs/maintenance-design.md หัวข้อ 3):
     localStorage  tanot:mnt:sites|assets|plans (sync list) · tanot:mnt:settings (sync blob) · tanot:mnt:device (cache) · tanot:mnt:ui|draft (local)
     IndexedDB     tanot-mnt (wo, woev) · tanot-mnt-<ปี> (insp) · tanot-mnt-outbox (q — คิวรูป ไม่ซิงก์)
   สคีมา IndexedDB สร้างจาก TanotRegistry.idbSpec() ตรงๆ เพื่อให้หน้ากับ registry ตรงกันทุกตัวอักษร
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  window.TANOT_NO_RELOAD_BAR = true; // วาดรายการ/ปฏิทินใหม่เองเมื่อ TanotData.onChange — ห้ามรีเซ็ตช่องในฟอร์มที่เปิดอยู่

  var C = window.MntCalc;
  var Q = window.MntQR;
  var TD = window.TanotData;
  var REG = window.TanotRegistry;
  var K = { sites: 'tanot:mnt:sites', assets: 'tanot:mnt:assets', plans: 'tanot:mnt:plans', settings: 'tanot:mnt:settings',
    device: 'tanot:mnt:device', ui: 'tanot:mnt:ui', draft: 'tanot:mnt:draft' };

  /* ── ภาษา: พจนานุกรม th/en ของหน้า (ns 'mnt') — HTML ใช้ data-i18n="mnt.<คีย์>" · ค่า th ตรงกับข้อความเดิมทุกตัวอักษร (spec ค้นข้อความไทย)
     ข้อมูลที่เก็บลง storage/ไฟล์ส่งออก (ป้ายความถี่ใน mnt-calc, ชื่อแผนตั้งต้น) ไม่เปลี่ยนตามภาษา แปลเฉพาะตอนแสดง ── */
  var T = OME_I18N.scope('mnt', {
  th: {
    title: 'บันทึกงานบำรุงรักษา',
    offline: 'ออฟไลน์',
    addAsset: 'เพิ่มอุปกรณ์',
    scan: 'สแกน',
    printQr: 'พิมพ์ป้าย QR',
    site: 'สถานที่',
    addSite: 'เพิ่มสถานที่',
    plans: 'แผน PM',
    addPlan: 'เพิ่มแผน',
    batch: 'ตรวจทั้งสถานที่',
    compMonthly: 'Compliance รายเดือน',
    reportFault: 'แจ้งซ่อม',
    importFrom: 'นำเข้าจาก est-cost',
    inputFile: 'ไฟล์ input (.xlsx)',
    import: 'นำเข้า',
    exportXlsx: 'ส่งออก Excel',
    from: 'ตั้งแต่',
    to: 'ถึง',
    freqsInPm: 'ความถี่ที่รวมในแถว PM',
    export: 'ส่งออก',
    openInReport: 'เปิดใน นำเสนอรายงาน',
    settings: 'ค่าตั้ง',
    startMonth: 'เดือนเริ่มสัญญา',
    defInspector: 'ผู้ตรวจเริ่มต้น',
    project: 'โครงการ',
    line: 'สาย (Line)',
    labelSizeA4: 'ขนาดป้าย QR ต่อแผ่น A4',
    assets: 'อุปกรณ์',
    code: 'รหัส',
    name: 'ชื่อ',
    typeCode: 'ประเภท (code)',
    system: 'ระบบ',
    status: 'สถานะ',
    active: 'ใช้งาน',
    retired: 'ปลดใช้งาน',
    serial: 'เลขเครื่อง',
    brand: 'ยี่ห้อ',
    model: 'รุ่น',
    installed: 'วันที่ติดตั้ง',
    lat: 'ละติจูด',
    lng: 'ลองจิจูด',
    geo: 'ตำแหน่งปัจจุบัน',
    save: 'บันทึก',
    del: 'ลบ',
    cancel: 'ยกเลิก',
    abbr: 'ตัวย่อ',
    typeName: 'ชื่อประเภท',
    freq: 'ความถี่',
    hoursPer: 'ชม./รอบ/หน่วย',
    shift: 'กะ',
    day: 'กลางวัน',
    night: 'กลางคืน',
    checklist: 'รายการตรวจ',
    addItem: 'เพิ่มข้อ',
    scanQr: 'สแกน QR',
    assetCode: 'รหัสอุปกรณ์',
    open: 'เปิด',
    photoQr: 'ถ่ายรูป QR',
    close: 'ปิด',
    locked: 'ล็อก',
    prev: 'ก่อนหน้า',
    next: 'ถัดไป',
    draftBar: 'มีร่างที่กรอกค้างไว้',
    draftRestore: 'กู้ร่าง',
    draftDrop: 'ทิ้งร่าง',
    period: 'รอบ',
    inspector: 'ผู้ตรวจ',
    remarks: 'หมายเหตุ',
    woKind: 'ชนิดงาน',
    kindCm: 'ซ่อม (CM)',
    priority: 'ความเร่งด่วน',
    prioHigh: 'ด่วน',
    prioNormal: 'ปกติ',
    prioLow: 'รอได้',
    symptom: 'อาการ',
    reporter: 'ผู้แจ้ง',
    skip: 'ข้าม',
    wos: 'ใบสั่งงาน',
    assignee: 'ผู้รับผิดชอบ / ช่าง',
    planFinish: 'กำหนดเสร็จ',
    startAt: 'เริ่มงาน',
    endAt: 'เสร็จงาน',
    downtime: 'Downtime (ชม.)',
    failureMode: 'รูปแบบการเสีย',
    cause: 'สาเหตุ',
    action: 'วิธีแก้',
    labor: 'ค่าแรง (บาท)',
    otherCost: 'ค่าใช้จ่ายอื่น (บาท)',
    searchPh: 'รหัส / ชื่อ / เลขเครื่อง',
    search: 'ค้นหา',
    type: 'ประเภท',
    calendar: 'ปฏิทิน PM',
    month: 'เดือน',
    io: 'ตั้งค่า',
    labelSize: 'ขนาดป้าย',
    note: 'บันทึก',
    addSiteFirst: 'เพิ่มสถานที่ก่อน',
    allSites: 'ทุกสถานที่',
    allSystems: 'ทุกระบบ',
    allTypes: 'ทุกประเภท',
    allStatus: 'ทุกสถานะ',
    missingFile: 'ไม่อยู่ในไฟล์',
    noAssets: 'ยังไม่มีอุปกรณ์',
    assetNotFound: 'ไม่พบอุปกรณ์',
    pick: 'เลือก {code}',
    edit: 'แก้ไข',
    noSites: 'ยังไม่มีสถานที่',
    units: '{n} ตัว',
    editSite: 'แก้ไขสถานที่',
    siteNameReq: 'ใส่ชื่อสถานที่',
    nameExists: 'ชื่อนี้มีอยู่แล้ว',
    abbrReq: 'ใส่ตัวย่อ',
    abbrExists: 'ตัวย่อนี้มีอยู่แล้ว',
    siteHasAssets: 'ยังมีอุปกรณ์ในสถานที่นี้',
    cfSite: 'ลบสถานที่นี้?',
    hoursUnit: '{n} ชม.',
    itemsCount: '{n} ข้อ',
    planEdited: 'แก้เอง',
    noPlans: 'ยังไม่มีแผน PM',
    itemN: 'ข้อ {n}',
    up: 'ขึ้น',
    down: 'ลง',
    delItem: 'ลบข้อ',
    kind: 'ชนิด',
    passFail: 'ผ่าน/ไม่ผ่าน',
    measured: 'ค่าที่วัด',
    unit: 'หน่วย',
    minV: 'ต่ำสุด',
    maxV: 'สูงสุด',
    addPlanTitle: 'เพิ่มแผน PM',
    editPlanTitle: 'แก้ไขแผน PM',
    typeReq: 'ใส่ประเภท (code)',
    planExists: 'มีแผนนี้อยู่แล้ว',
    cfPlan: 'ลบแผนนี้? (ผลตรวจที่บันทึกไว้แล้วไม่ถูกลบ)',
    monthN: 'เดือนที่ {n}',
    phaseLbl: 'รอบ {f}',
    editAssetTitle: 'แก้ไขอุปกรณ์',
    geoNone: 'อุปกรณ์นี้ไม่รองรับระบุตำแหน่ง',
    geoFail: 'อ่านตำแหน่งไม่ได้',
    assetCodeReq: 'ใส่รหัสอุปกรณ์',
    codeExists: 'รหัสนี้มีอยู่แล้ว',
    siteReq: 'เลือกสถานที่',
    assetHasRecords: 'มีผลตรวจ/ใบสั่งงานแล้ว — ลบไม่ได้ ใช้ "ปลดใช้งาน" แทน',
    cfAsset: 'ลบอุปกรณ์นี้?',
    scanNoAsset: 'ไม่พบอุปกรณ์นี้ในทะเบียน',
    scanNoMatch: 'ไม่พบอุปกรณ์ที่ตรงกับ QR/รหัสนี้',
    camFail: 'เปิดกล้องไม่ได้',
    noQrInImg: 'ไม่พบ QR ในรูป',
    imgReadFail: 'อ่านรูปไม่ได้',
    qrErrLib: 'โหลด jsQR ไม่ได้',
    qrErrImg: 'เปิดภาพไม่ได้',
    qrErrCam: 'อุปกรณ์นี้เปิดกล้องไม่ได้',
    qrErrReader: 'โหลดตัวอ่าน QR ไม่ได้',
    qrErrGen: 'qrcode-generator ยังไม่ถูกโหลด',
    back: 'กลับ',
    scanAgain: 'สแกนใหม่',
    map: 'แผนที่',
    printLabel: 'พิมพ์ป้าย',
    imgConvert: 'แปลงรูปไม่ได้',
    imgOpen: 'เปิดรูปไม่ได้',
    photoAddFail: 'เพิ่มรูปไม่ได้',
    pend: 'รอส่งรูป {n}',
    stDone: 'ตรวจแล้ว',
    stLateDone: 'ตรวจช้า',
    stOverdue: 'เลยกำหนด',
    stDue: 'ถึงกำหนด',
    stUpcoming: 'ยังไม่ถึง',
    weekOf: 'สัปดาห์ {a} – {b}',
    noPlanForAsset: 'อุปกรณ์นี้ยังไม่มีแผน PM',
    belowMin: 'ต่ำกว่าเกณฑ์ ({v})',
    aboveMax: 'สูงกว่าเกณฑ์ ({v})',
    takePhoto: 'ถ่ายรูป',
    generalPhoto: 'รูปรวม',
    rmPhoto: 'ลบรูป',
    resOk: 'ผ่าน',
    resNg: 'ไม่ผ่าน',
    resNa: 'ไม่มี',
    otherDevice: 'ตรวจแล้วจากเครื่องอื่น',
    lastSaved: 'บันทึกล่าสุด {t}',
    finish: 'เสร็จสิ้น',
    saveNext: 'บันทึกแล้วถัดไป',
    notChecked: 'ยังไม่ได้ตรวจ {n} ข้อ',
    inspectorReq: 'ใส่ชื่อผู้ตรวจ',
    saved: 'บันทึกแล้ว',
    saveFail: 'บันทึกไม่สำเร็จ',
    noneDue: 'ไม่มีอุปกรณ์ที่ครบรอบ',
    failN: 'ไม่ผ่าน {n}',
    daysN: '{n} วัน',
    kpiOnTime: 'ตรงเวลา 12 เดือน',
    kpiLate: 'ทำช้า',
    kpiMissed: 'พลาด',
    kpiDue: 'รอบที่ครบกำหนด',
    noPending: 'ไม่มีงานค้าง',
    grpOverdue: 'เลยกำหนด',
    grpDue: 'ถึงกำหนด',
    grpWeek: 'ภายใน 7 วัน',
    grpMonth: 'ทั้งเดือน',
    thMonth: 'เดือน',
    thDue: 'ครบกำหนด',
    thOnTime: 'ตรงเวลา',
    thLate: 'ช้า',
    thMissed: 'พลาด',
    noCycles: 'ยังไม่มีรอบที่ครบกำหนด',
    overdueN: 'เลยกำหนด {n}',
    dueN: 'ถึงกำหนด {n}',
    woN: 'ใบงาน {n}',
    wsOpen: 'เปิด',
    wsProgress: 'กำลังดำเนินการ',
    wsParts: 'รออะไหล่',
    wsDone: 'เสร็จ',
    wsCancel: 'ยกเลิก',
    woActive: 'ที่ยังไม่ปิด',
    woAll: 'ทั้งหมด',
    allLevels: 'ทุกระดับ',
    noWos: 'ยังไม่มีใบสั่งงาน',
    noWosFilter: 'ไม่มีใบสั่งงานตามตัวกรอง',
    woFromFail: 'สร้างใบสั่งงานจากข้อที่ไม่ผ่าน',
    woAssetNotFound: 'ไม่พบรหัสอุปกรณ์นี้',
    symptomReq: 'ใส่อาการ',
    woCreated: 'สร้างใบสั่งงาน {no}',
    createFail: 'สร้างไม่สำเร็จ',
    reportedAt: 'แจ้ง {t}',
    qty: 'จำนวน',
    unitPrice: 'ราคา/หน่วย',
    partsCost: 'รวม ฿{v}',
    attachPhoto: 'แนบรูป',
    tlStatus: 'สถานะ → {s}',
    tlAssignee: 'ผู้รับผิดชอบ {a}',
    tlParts: 'อะไหล่ {n} รายการ',
    tlEdited: 'แก้ไข',
    noChange: 'ไม่มีการเปลี่ยนแปลง',
    needNet: 'ต้องต่อเน็ตเพื่ออ่าน/เขียนไฟล์ Excel',
    pvNewSites: 'สถานที่ใหม่',
    pvNewAssets: 'อุปกรณ์ใหม่',
    pvNewPlans: 'แผนใหม่',
    pvUpdated: 'แก้ไข',
    pvSkipped: 'ข้าม (แผนที่แก้เอง)',
    overwritePlan: 'ทับแผน {id}',
    notEstCost: 'ไม่ใช่ไฟล์ input ของ est-cost (ต้องมีชีต EQUIPMENT และ PM_PLAN)',
    fileReadFail: 'อ่านไฟล์ไม่ได้',
    imported: 'นำเข้าแล้ว: อุปกรณ์ใหม่ {a} · แผนใหม่ {p}',
    badRange: 'ช่วงวันที่ไม่ถูกต้อง',
    pickFreq: 'เลือกความถี่อย่างน้อยหนึ่งอย่าง',
    exported: 'ส่งออกแล้ว',
    exportFail: 'ส่งออกไม่สำเร็จ',
    f_Daily: 'รายวัน',
    f_Weekly: 'รายสัปดาห์',
    f_M1: 'รายเดือน',
    f_M3: 'ราย 3 เดือน',
    f_M6: 'ราย 6 เดือน',
    f_Annually: 'รายปี',
    w_noRoute: 'ไม่มีชีต ROUTE — พิกัดสถานที่ว่าง',
    w_noCode: 'แถวอุปกรณ์ "{x}" ไม่มี code — ข้าม',
    w_noActivity: 'ไม่มีชีต PM_ACTIVITY — รายการตรวจข้อเดียวต่อแผน',
    w_badFreq: 'PM_ACTIVITY: ความถี่ "{f}" ของ {c} ไม่รู้จัก — ข้าม',
    w_planNoEquip: 'PM_PLAN: code "{c}" ไม่มีใน EQUIPMENT',
    w_noPlanSheet: 'ไม่มีชีต PM_PLAN',
    w_equipNoPlan: 'EQUIPMENT: code "{c}" ไม่มีแผนใน PM_PLAN',
    today: 'วันนี้',
    kUse: 'เบิก',
    kBuy: 'สั่งซื้อ',
    kRepair: 'ส่งซ่อม',
    itemName: 'ชื่อของ',
    vendor: 'ร้าน',
    atUse: 'วันที่เบิก',
    atBuy: 'วันที่สั่ง',
    atRepair: 'วันที่ส่ง',
    dueOn: 'วันนัดรับ',
    gotOn: 'วันที่ได้ของ',
    got: 'ได้ของแล้ว',
    waits: 'ของที่รอ',
    waitsN: 'ของที่รอ {n}',
    noWaits: 'ไม่มีของที่รอ',
    waiting: 'รออยู่',
    needName: 'ใส่ชื่อของก่อน',
    needQty: 'จำนวนต้องมากกว่า 0',
    dateOrder: 'วันที่ต้องไม่อยู่ก่อนวันที่สั่งหรือส่ง',
    partGone: 'รายการนี้ถูกลบไปแล้ว',
    asset1: 'อุปกรณ์',
    filter: 'ตัวกรอง',
    whatDone: 'ทำอะไรไป',
    photo1: 'รูป',
    parts1: 'อะไหล่',
    pmOf: 'ตรวจ{f}',
    startPm: 'เริ่มตรวจ',
    nAssets: '{n} เครื่อง',
    left: 'เหลือ {t}',
    over: 'เกิน {t}',
    lateDays: 'เลย {n} วัน',
    until: 'ถึง {d}',
    moreN: 'อีก {n} งาน',
    history: 'ประวัติ',
    allPass: 'ผ่านทุกข้อ',
    tempJobs: 'รอแก้ถาวร',
    allClear: 'ไม่มีงานค้าง',
    more: 'เพิ่มเติม',
    reportedTime: 'เวลาที่แจ้ง',
    fixType: 'การซ่อม',
    fixPerm: 'หายแล้ว',
    fixTemp: 'ใช้ได้ชั่วคราว',
    arriveAt: 'ถึงหน้างาน',
    slaReason: 'เหตุผลที่เกิน SLA',
    rsAccess: 'เข้าพื้นที่ไม่ได้',
    rsParts: 'รออะไหล่',
    rsApprove: 'รออนุมัติ',
    rsBusy: 'ติดงานด่วนอื่น',
    stArrive: 'ถึงหน้างาน',
    stStart: 'เริ่มซ่อม',
    stClose: 'ปิดงาน',
    stParts: 'รออะไหล่',
    stResume: 'ซ่อมต่อ',
    stPerm: 'แก้ถาวรแล้ว',
    timeOrder: 'ลำดับเวลาไม่ถูกต้อง: แจ้ง → ถึงหน้างาน → เริ่ม → เสร็จ',
    futureTime: 'เวลาที่แจ้งอยู่ในอนาคต',
    respLeft: 'เข้าถึงใน {t}',
    respOver: 'เข้าถึงเกิน {t}',
    respOk: 'เข้าถึงทัน',
    fixLeft: 'ซ่อมเสร็จใน {t}',
    fixOver: 'ซ่อมเกิน {t}',
    fixOk: 'ซ่อมทัน',
    slaPaused: 'หยุดนับ SLA',
    minN: '{n} นาที',
    slaTitle: 'SLA งานซ่อม (CM)',
    slaResp: 'เข้าถึง (ชม.)',
    slaFix: 'ซ่อมเสร็จ (ชม.)',
    slaClock: 'นับเวลา',
    clock24: '24 ชั่วโมง',
    clockWork: 'เวลาทำงาน',
    workDays: 'วันทำงาน',
    d5: 'จ–ศ',
    d6: 'จ–ส',
    d7: 'ทุกวัน',
    pauseParts: 'หยุดนับระหว่างรออะไหล่'
  },
  en: {
    title: 'Maintenance log',
    offline: 'Offline',
    addAsset: 'Add equipment',
    scan: 'Scan',
    printQr: 'Print QR labels',
    site: 'Site',
    addSite: 'Add site',
    plans: 'PM plans',
    addPlan: 'Add plan',
    batch: 'Inspect whole site',
    compMonthly: 'Monthly compliance',
    reportFault: 'Report fault',
    importFrom: 'Import from est-cost',
    inputFile: 'Input file (.xlsx)',
    import: 'Import',
    exportXlsx: 'Export to Excel',
    from: 'From',
    to: 'To',
    freqsInPm: 'Frequencies included in PM rows',
    export: 'Export',
    openInReport: 'Open in Report dashboard',
    settings: 'Settings',
    startMonth: 'Contract start month',
    defInspector: 'Default inspector',
    project: 'Project',
    line: 'Line',
    labelSizeA4: 'QR label size per A4 sheet',
    assets: 'Equipment',
    code: 'Code',
    name: 'Name',
    typeCode: 'Type (code)',
    system: 'System',
    status: 'Status',
    active: 'Active',
    retired: 'Retired',
    serial: 'Serial no.',
    brand: 'Brand',
    model: 'Model',
    installed: 'Installed on',
    lat: 'Latitude',
    lng: 'Longitude',
    geo: 'Current location',
    save: 'Save',
    del: 'Delete',
    cancel: 'Cancel',
    abbr: 'Abbreviation',
    typeName: 'Type name',
    freq: 'Frequency',
    hoursPer: 'Hours / cycle / unit',
    shift: 'Shift',
    day: 'Day',
    night: 'Night',
    checklist: 'Checklist',
    addItem: 'Add item',
    scanQr: 'Scan QR',
    assetCode: 'Equipment code',
    open: 'Open',
    photoQr: 'Photograph QR',
    close: 'Close',
    locked: 'Locked',
    prev: 'Previous',
    next: 'Next',
    draftBar: 'You have an unsaved draft',
    draftRestore: 'Restore draft',
    draftDrop: 'Discard draft',
    period: 'Period',
    inspector: 'Inspector',
    remarks: 'Remarks',
    woKind: 'Work type',
    kindCm: 'Repair (CM)',
    priority: 'Urgency',
    prioHigh: 'Urgent',
    prioNormal: 'Normal',
    prioLow: 'Can wait',
    symptom: 'Symptom',
    reporter: 'Reported by',
    skip: 'Skip',
    wos: 'Work orders',
    assignee: 'Assignee / technician',
    planFinish: 'Planned finish',
    startAt: 'Work start',
    endAt: 'Work end',
    downtime: 'Downtime (h)',
    failureMode: 'Failure mode',
    cause: 'Cause',
    action: 'Corrective action',
    labor: 'Labour cost (THB)',
    otherCost: 'Other costs (THB)',
    searchPh: 'Search code / name / serial no.',
    search: 'Search',
    type: 'Type',
    calendar: 'PM calendar',
    month: 'Month',
    io: 'Settings',
    labelSize: 'Label size',
    note: 'Note',
    addSiteFirst: 'Add a site first',
    allSites: 'All sites',
    allSystems: 'All systems',
    allTypes: 'All types',
    allStatus: 'All statuses',
    missingFile: 'Not in file',
    noAssets: 'No equipment yet',
    assetNotFound: 'No equipment found',
    pick: 'Select {code}',
    edit: 'Edit',
    noSites: 'No sites yet',
    units: '{n} units',
    editSite: 'Edit site',
    siteNameReq: 'Enter a site name',
    nameExists: 'This name already exists',
    abbrReq: 'Enter an abbreviation',
    abbrExists: 'This abbreviation already exists',
    siteHasAssets: 'There is still equipment at this site',
    cfSite: 'Delete this site?',
    hoursUnit: '{n} h',
    itemsCount: '{n} items',
    planEdited: 'Edited',
    noPlans: 'No PM plans yet',
    itemN: 'Item {n}',
    up: 'Up',
    down: 'Down',
    delItem: 'Delete item',
    kind: 'Kind',
    passFail: 'Pass / fail',
    measured: 'Measured value',
    unit: 'Unit',
    minV: 'Min',
    maxV: 'Max',
    addPlanTitle: 'Add PM plan',
    editPlanTitle: 'Edit PM plan',
    typeReq: 'Enter a type (code)',
    planExists: 'This plan already exists',
    cfPlan: 'Delete this plan? (Saved inspection results are kept)',
    monthN: 'Month {n}',
    phaseLbl: '{f} cycle',
    editAssetTitle: 'Edit equipment',
    geoNone: 'Location is not supported on this device',
    geoFail: 'Could not read the location',
    assetCodeReq: 'Enter an equipment code',
    codeExists: 'This code already exists',
    siteReq: 'Select a site',
    assetHasRecords: 'It has inspection results / work orders, so it cannot be deleted. Use "Retired" instead',
    cfAsset: 'Delete this equipment?',
    scanNoAsset: 'This equipment is not in the register',
    scanNoMatch: 'No equipment matches this QR / code',
    camFail: 'Could not open the camera',
    noQrInImg: 'No QR found in the image',
    imgReadFail: 'Could not read the image',
    qrErrLib: 'Could not load the QR reader library',
    qrErrImg: 'Could not open the image',
    qrErrCam: 'This device cannot open the camera',
    qrErrReader: 'Could not load the QR reader',
    qrErrGen: 'The QR generator is not loaded yet',
    back: 'Back',
    scanAgain: 'Scan again',
    map: 'Map',
    printLabel: 'Print label',
    imgConvert: 'Could not convert the image',
    imgOpen: 'Could not open the image',
    photoAddFail: 'Could not add the photo',
    pend: 'Photos pending: {n}',
    stDone: 'Inspected',
    stLateDone: 'Inspected late',
    stOverdue: 'Overdue',
    stDue: 'Due',
    stUpcoming: 'Upcoming',
    weekOf: 'Week {a} – {b}',
    noPlanForAsset: 'This equipment has no PM plan',
    belowMin: 'Below limit ({v})',
    aboveMax: 'Above limit ({v})',
    takePhoto: 'Take photo',
    generalPhoto: 'General photo',
    rmPhoto: 'Remove photo',
    resOk: 'Pass',
    resNg: 'Fail',
    resNa: 'N/A',
    otherDevice: 'Inspected on another device',
    lastSaved: 'Last saved {t}',
    finish: 'Finish',
    saveNext: 'Save & next',
    notChecked: 'Not yet checked: {n} item(s)',
    inspectorReq: 'Enter the inspector name',
    saved: 'Saved',
    saveFail: 'Could not save',
    noneDue: 'No equipment is due',
    failN: 'Failed {n}',
    daysN: '{n} d',
    kpiOnTime: 'On time (12 months)',
    kpiLate: 'Late',
    kpiMissed: 'Missed',
    kpiDue: 'Cycles due',
    noPending: 'No pending work',
    grpOverdue: 'Overdue',
    grpDue: 'Due',
    grpWeek: 'Within 7 days',
    grpMonth: 'Whole month',
    thMonth: 'Month',
    thDue: 'Due',
    thOnTime: 'On time',
    thLate: 'Late',
    thMissed: 'Missed',
    noCycles: 'No cycles due yet',
    overdueN: 'Overdue {n}',
    dueN: 'Due {n}',
    woN: 'WO {n}',
    wsOpen: 'Open',
    wsProgress: 'In progress',
    wsParts: 'Waiting for parts',
    wsDone: 'Done',
    wsCancel: 'Cancelled',
    woActive: 'Not closed',
    woAll: 'All',
    allLevels: 'All levels',
    noWos: 'No work orders yet',
    noWosFilter: 'No work orders match the filter',
    woFromFail: 'Create work order from failed items',
    woAssetNotFound: 'Equipment code not found',
    symptomReq: 'Enter the symptom',
    woCreated: 'Work order {no} created',
    createFail: 'Could not create',
    reportedAt: 'Reported {t}',
    qty: 'Qty',
    unitPrice: 'Unit price',
    partsCost: 'Total ฿{v}',
    attachPhoto: 'Attach photo',
    tlStatus: 'Status → {s}',
    tlAssignee: 'Assignee {a}',
    tlParts: 'Parts: {n} item(s)',
    tlEdited: 'Edited',
    noChange: 'No changes',
    needNet: 'An internet connection is needed to read or write Excel files',
    pvNewSites: 'New sites',
    pvNewAssets: 'New equipment',
    pvNewPlans: 'New plans',
    pvUpdated: 'Updated',
    pvSkipped: 'Skipped (edited plans)',
    overwritePlan: 'Overwrite plan {id}',
    notEstCost: 'Not an est-cost input file (needs EQUIPMENT and PM_PLAN sheets)',
    fileReadFail: 'Could not read the file',
    imported: 'Imported: {a} new equipment · {p} new plans',
    badRange: 'Invalid date range',
    pickFreq: 'Select at least one frequency',
    exported: 'Exported',
    exportFail: 'Export failed',
    f_Daily: 'Daily',
    f_Weekly: 'Weekly',
    f_M1: 'Monthly',
    f_M3: 'Every 3 months',
    f_M6: 'Every 6 months',
    f_Annually: 'Yearly',
    w_noRoute: 'No ROUTE sheet — site coordinates left blank',
    w_noCode: 'Equipment row "{x}" has no code — skipped',
    w_noActivity: 'No PM_ACTIVITY sheet — one checklist item per plan',
    w_badFreq: 'PM_ACTIVITY: unknown frequency "{f}" for {c} — skipped',
    w_planNoEquip: 'PM_PLAN: code "{c}" is not in EQUIPMENT',
    w_noPlanSheet: 'No PM_PLAN sheet',
    w_equipNoPlan: 'EQUIPMENT: code "{c}" has no plan in PM_PLAN',
    today: 'Today',
    kUse: 'Take',
    kBuy: 'Order',
    kRepair: 'Send out',
    itemName: 'Item',
    vendor: 'Vendor',
    atUse: 'Taken on',
    atBuy: 'Ordered on',
    atRepair: 'Sent on',
    dueOn: 'Expected',
    gotOn: 'Received on',
    got: 'Received',
    waits: 'Waiting items',
    waitsN: 'Waiting items {n}',
    noWaits: 'Nothing on the way',
    waiting: 'Waiting',
    needName: 'Enter an item name',
    needQty: 'Quantity must be more than 0',
    dateOrder: 'Date cannot be before it was ordered or sent',
    partGone: 'This item was already deleted',
    asset1: 'Equipment',
    filter: 'Filters',
    whatDone: 'What was done',
    photo1: 'Photo',
    parts1: 'Parts',
    pmOf: 'Inspection · {f}',
    startPm: 'Start inspection',
    nAssets: '{n} units',
    left: '{t} left',
    over: '{t} over',
    lateDays: '{n} days late',
    until: 'By {d}',
    moreN: '{n} more',
    history: 'History',
    allPass: 'All passed',
    tempJobs: 'Awaiting permanent fix',
    allClear: 'Nothing pending',
    more: 'More',
    reportedTime: 'Reported at',
    fixType: 'Repair type',
    fixPerm: 'Fixed',
    fixTemp: 'Working for now',
    arriveAt: 'On site',
    slaReason: 'Reason SLA was missed',
    rsAccess: 'No site access',
    rsParts: 'Waiting for parts',
    rsApprove: 'Waiting for approval',
    rsBusy: 'Busy with another urgent job',
    stArrive: 'Arrived on site',
    stStart: 'Start repair',
    stClose: 'Close job',
    stParts: 'Waiting for parts',
    stResume: 'Resume repair',
    stPerm: 'Permanently fixed',
    timeOrder: 'Times are out of order: reported → on site → start → finish',
    futureTime: 'Reported time is in the future',
    respLeft: 'Respond in {t}',
    respOver: 'Response late by {t}',
    respOk: 'Responded in time',
    fixLeft: 'Fix in {t}',
    fixOver: 'Fix late by {t}',
    fixOk: 'Fixed in time',
    slaPaused: 'SLA paused',
    minN: '{n} min',
    slaTitle: 'Repair (CM) SLA',
    slaResp: 'Respond (h)',
    slaFix: 'Fix (h)',
    slaClock: 'Clock',
    clock24: '24 hours',
    clockWork: 'Working hours',
    workDays: 'Working days',
    d5: 'Mon–Fri',
    d6: 'Mon–Sat',
    d7: 'Every day',
    pauseParts: 'Pause while waiting for parts'
  }
  });

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* ข้อความแจ้งที่ค้างบนหน้า (ไม่ใช่ในกล่อง) — แปลสดตอนสลับภาษา; ค่าว่าง = เลิกตาม */
  function setMsg(id, v) { var el = $(id); if (typeof v === 'function') OME_I18N.live(el, v); else { OME_I18N.live(el, null); el.textContent = v == null ? '' : v; } }
  function icon(name) { return '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + name + '"/></svg>'; }
  function num(n, d) { return OME_I18N.number(Number(n) || 0, { maximumFractionDigits: d == null ? 0 : d }); }
  function norm(s) { return String(s == null ? '' : s).trim().toLowerCase(); }
  function today() { return C.ymd(new Date()); }
  function dateTh(s) {
    var d = C.parseYmd(String(s || '').slice(0, 10));
    return d ? OME_I18N.date(d, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  }
  function dateTime(ms) { return OME_I18N.date(new Date(ms), { dateStyle: 'medium', timeStyle: 'short' }); }
  function fl(f) { return T('f_' + f); } // ป้ายความถี่ตามภาษา (MntCalc.FREQ_LABEL เป็นไทยล้วน — known-answer test ผูกไว้) 
  function filesAvailable() { return /\.pages\.dev$/.test(location.hostname) || !!(window.TANOT_FILES && window.TANOT_FILES.enabled); }

  function toast(msg, kind) {
    var el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.innerHTML = (kind === 'err' ? icon('circle-alert') : icon('circle-check')) + '<span>' + esc(msg) + '</span>';
    $('toasts').appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3200);
  }

  /* ── storage (localStorage): อ่านสดทุกครั้งก่อนเขียน — ห้ามถืออาร์เรย์ค้างแล้วเขียนทับทีหลัง ── */
  function readList(key) {
    var v = TD && TD.read ? TD.read(key, []) : null;
    if (v == null) { try { v = JSON.parse(localStorage.getItem(key)); } catch (e) { v = null; } }
    return Array.isArray(v) ? v.filter(function (x) { return x && typeof x === 'object' && x.id; }) : [];
  }
  function writeList(key, list) { localStorage.setItem(key, JSON.stringify(list)); }
  function upsert(key, item) {
    var list = readList(key), i = list.findIndex(function (x) { return x.id === item.id; });
    item.updatedAt = Date.now();
    if (i === -1) list.push(item); else list[i] = item;
    writeList(key, list);
  }
  function removeById(key, id) { writeList(key, readList(key).filter(function (x) { return x.id !== id; })); }
  function getSites() { return readList(K.sites); }
  function getAssets() { return readList(K.assets); }
  function getPlans() { return readList(K.plans); }
  function getSettings() {
    var v = TD && TD.read ? TD.read(K.settings, null) : null;
    return Object.assign({ v: 1, startMonth: '', project: '', line: '', inspector: '', labelSize: '3x8' }, v && typeof v === 'object' ? v : {});
  }
  function saveSettings(s) { localStorage.setItem(K.settings, JSON.stringify(s)); }

  function deviceId() { // cache key — ไม่ย้าย ไม่สำรอง (กู้ backup ลงอีกเครื่องแล้วต้องได้รหัสใหม่)
    var d = null;
    try { d = localStorage.getItem(K.device); } catch (e) {}
    if (!d) {
      d = 'd' + Math.random().toString(36).slice(2, 7) + Date.now().toString(36).slice(-3);
      try { localStorage.setItem(K.device, d); } catch (e) {}
    }
    return d;
  }

  var ui = (function () {
    var v = {};
    try { v = JSON.parse(localStorage.getItem(K.ui)) || {}; } catch (e) {}
    return { tab: 'today',  site: v.site || '', system: v.system || '', type: v.type || '', status: v.status === '' ? '' : (v.status || 'active'), by: v.by || '', q: '' };
  })();
  function saveUi() {
    try { localStorage.setItem(K.ui, JSON.stringify({ site: ui.site, system: ui.system, type: ui.type, status: ui.status, by: ui.by })); } catch (e) {}
  }

  /* ── IndexedDB (สคีมามาจาก registry) ── */
  var OUTBOX = { db: 'tanot-mnt-outbox', version: 1, stores: { q: { keyPath: 'id' } } }; // ไม่อยู่ใน registry โดยตั้งใจ (Blob ชั่วคราว)
  var dbCache = {};
  function openDb(name) {
    if (dbCache[name]) return dbCache[name];
    var spec = name === OUTBOX.db ? OUTBOX : REG.idbSpec(name);
    if (!spec) return Promise.reject(new Error('no schema ' + name));
    dbCache[name] = new Promise(function (resolve, reject) {
      var req = indexedDB.open(name, spec.version);
      req.onupgradeneeded = function () {
        var db = req.result;
        Object.keys(spec.stores).forEach(function (s) {
          if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: spec.stores[s].keyPath });
        });
      };
      req.onsuccess = function () {
        var db = req.result;
        db.onversionchange = function () { db.close(); delete dbCache[name]; };
        resolve(db);
      };
      req.onerror = function () { delete dbCache[name]; reject(req.error); };
    });
    return dbCache[name];
  }
  function idbAll(name, store) {
    return openDb(name).then(function (db) {
      return new Promise(function (resolve, reject) {
        var r = db.transaction(store, 'readonly').objectStore(store).getAll();
        r.onsuccess = function () { resolve(r.result || []); };
        r.onerror = function () { reject(r.error); };
      });
    });
  }
  function idbGet(name, store, id) {
    return openDb(name).then(function (db) {
      return new Promise(function (resolve, reject) {
        var r = db.transaction(store, 'readonly').objectStore(store).get(id);
        r.onsuccess = function () { resolve(r.result || null); };
        r.onerror = function () { reject(r.error); };
      });
    });
  }
  function idbPut(name, store, rec) {
    return openDb(name).then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).put(rec);
        tx.oncomplete = function () { resolve(rec); };
        tx.onerror = function () { reject(tx.error); };
        tx.onabort = function () { reject(tx.error); };
      });
    });
  }
  function idbDelete(name, store, id) {
    return openDb(name).then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).delete(id);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  function inspDbName(year) { return 'tanot-mnt-' + year; }
  function inspYears() { // ปีที่มีสคีมาใน registry (2026 → ปีปัจจุบัน+1)
    var out = [];
    REG.idb.forEach(function (s) { var m = /^tanot-mnt-(\d{4})$/.exec(s.db); if (m) out.push(+m[1]); });
    return out.sort();
  }
  function lockedYear(year) { return year < new Date().getFullYear() - 1; } // ปีที่เก่ากว่าปีปัจจุบัน−1 = อ่านอย่างเดียว
  function loadAllInsp() {
    return Promise.all(inspYears().map(function (y) { return idbAll(inspDbName(y), 'insp').catch(function () { return []; }); }))
      .then(function (arr) { return [].concat.apply([], arr); });
  }
  function loadWos() {
    return Promise.all([idbAll('tanot-mnt', 'wo').catch(function () { return []; }), idbAll('tanot-mnt', 'woev').catch(function () { return []; })])
      .then(function (r) { return { wos: r[0], events: r[1] }; });
  }
  function assetHasRecords(id) {
    return Promise.all([loadAllInsp(), loadWos()]).then(function (r) {
      return r[0].some(function (d) { return d.rows && d.rows[id]; }) || r[1].wos.some(function (w) { return w.asset === id; });
    });
  }

  /* ── ข้อมูลอ้างอิง ── */
  function siteName(id, sites) {
    var s = (sites || getSites()).filter(function (x) { return x.id === id; })[0];
    return s ? s.name : '';
  }
  function typeNames(plans) {
    var m = {};
    (plans || getPlans()).forEach(function (p) { if (!m[p.type]) m[p.type] = p.typeName || p.type; });
    return m;
  }
  function planOf(type, freq, plans) { return (plans || getPlans()).filter(function (p) { return p.type === type && p.freq === freq; })[0] || null; }
  function assetById(id) { return getAssets().filter(function (a) { return a.id === id; })[0] || null; }
  function mapUrl(lat, lng) { return 'https://www.google.com/maps?q=' + encodeURIComponent(lat + ',' + lng); }
  function coordsOf(a, sites) {
    if (a.lat != null && a.lng != null) return { lat: a.lat, lng: a.lng };
    var s = (sites || getSites()).filter(function (x) { return x.id === a.site; })[0];
    return s && s.lat != null && s.lng != null ? { lat: s.lat, lng: s.lng } : null;
  }

  /* ══════════ หน้าจอ: วันนี้ (hash ว่าง) · #tab=wo|calendar|assets|wait|io · #asset=<id> ══════════ */
  var TITLES = { today: 'today', wo: 'wos', calendar: 'calendar', assets: 'assets', wait: 'waits', io: 'io' };
  var renderers = {}; // tab id → ฟังก์ชันวาด
  function inAsset() { return /^#asset=/.test(location.hash); }
  function showTab(id) { location.hash = id === 'today' ? '' : 'tab=' + id; }
  function renderHead() {
    var a = inAsset() && assetById(assetViewId()), home = !inAsset() && ui.tab === 'today';
    $('pageTitle').textContent = a ? a.code : T(inAsset() ? 'asset1' : TITLES[ui.tab]);
    $('navBack').hidden = home; $('navHome').hidden = !home;
    $('foot').hidden = !(a || (!inAsset() && (ui.tab === 'today' || ui.tab === 'wo')) );
  }
  $('navBack').addEventListener('click', function () { showTab(inAsset() ? ui.tab : 'today'); }); // จากอุปกรณ์ → หน้าที่มา
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (b && $('listView').parentNode.parentNode.contains(b)) showTab(b.getAttribute('data-tab')); });
  document.addEventListener('keydown', function (e) { // แถวที่กดได้ทั้งแถว
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.list-row[role="button"]')) { e.preventDefault(); e.target.click(); }
  });

  function anyDialogOpen() {
    return Array.prototype.some.call(document.querySelectorAll('dialog'), function (d) { return d.open; });
  }
  function renderCurrent() {
    registerReminders(); renderHead();
    if (/^#asset=/.test(location.hash)) { renderAssetView(); return; }
    if (renderers[ui.tab]) renderers[ui.tab]();
  }

  /* สรุปงาน PM รายวันสำหรับการแจ้งเตือน 07:00 (tanot-push.js — ทำงานเฉพาะ pages.dev) · วาดหน้าใหม่ทุกครั้ง = ข้อมูลอาจเปลี่ยน
     (บันทึกใบตรวจ/แก้แผน/ซิงก์จากอีกเครื่อง) → คำนวณชุด 14 วันใหม่ ส่งจริงเฉพาะเมื่อชุดเปลี่ยน */
  var remindTimer = 0;
  function registerReminders() {
    if (!window.TanotPush || !window.TanotPush.enabled()) return;
    clearTimeout(remindTimer);
    remindTimer = setTimeout(function () {
      loadAllInsp().then(function (docs) {
        window.TanotPush.setReminders('maintenance', C.digest({ assets: getAssets(), plans: getPlans(), settings: getSettings(), done: C.doneIndex(docs), today: today(), days: 14 }));
      }).catch(function () {});
    }, 1000);
  }

  /* ══════════ แท็บอุปกรณ์ ══════════ */
  var picked = {}; // อุปกรณ์ที่ติ๊กเลือกไว้พิมพ์ป้าย (id → true)

  function opt(v, label, sel) { return '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(label) + '</option>'; }
  function fillFilters(assets, sites, plans) {
    var systems = {}, types = {}, tn = typeNames(plans);
    assets.forEach(function (a) { if (a.system) systems[a.system] = true; if (a.type) types[a.type] = true; });
    $('fSite').innerHTML = opt('', T('allSites'), !ui.site) + sites.map(function (s) { return opt(s.id, s.name, ui.site === s.id); }).join('');
    $('fSystem').innerHTML = opt('', T('allSystems'), !ui.system) + Object.keys(systems).sort().map(function (s) { return opt(s, s, ui.system === s); }).join('');
    $('fType').innerHTML = opt('', T('allTypes'), !ui.type) + Object.keys(types).sort().map(function (t) { return opt(t, tn[t] ? t + ' · ' + tn[t] : t, ui.type === t); }).join('');
    $('fStatus').innerHTML = [['', T('allStatus')], ['active', T('active')], ['retired', T('retired')], ['missing', T('missingFile')]]
      .map(function (o) { return opt(o[0], o[1], ui.status === o[0]); }).join('');
    $('typeList').innerHTML = Object.keys(types).sort().map(function (t) { return '<option value="' + esc(t) + '">'; }).join('');
  }
  function filteredAssets(assets) {
    var q = norm(ui.q);
    return assets.filter(function (a) {
      if (ui.site && a.site !== ui.site) return false;
      if (ui.system && a.system !== ui.system) return false;
      if (ui.type && a.type !== ui.type) return false;
      if (ui.status === 'active' && a.status === 'retired') return false;
      if (ui.status === 'retired' && a.status !== 'retired') return false;
      if (ui.status === 'missing' && !a.missing) return false;
      if (q && [a.code, a.name, a.serial, a.type].join(' ').toLowerCase().indexOf(q) === -1) return false;
      return true;
    }).sort(function (a, b) { return a.code < b.code ? -1 : a.code > b.code ? 1 : 0; });
  }

  function renderAssets() {
    var assets = getAssets(), sites = getSites(), plans = getPlans();
    if (document.activeElement !== $('aSearch')) $('aSearch').value = ui.q;
    var focus = document.activeElement && document.activeElement.id;
    if (!/^f(Site|System|Type|Status)$/.test(focus || '')) fillFilters(assets, sites, plans);
    var rows = filteredAssets(assets);
    if (!assets.length) {
      $('aList').innerHTML = '<div class="empty">' + icon('wrench') + '<p class="empty-title">' + esc(T('noAssets')) + '</p></div>';
    } else if (!rows.length) {
      $('aList').innerHTML = '<div class="empty">' + icon('search') + '<p>' + esc(T('assetNotFound')) + '</p></div>';
    } else {
      var sn = {}; sites.forEach(function (s) { sn[s.id] = s.name; });
      $('aList').innerHTML = '<div class="list">' + rows.map(function (a) {
        var meta = [sn[a.site], a.system, a.serial].filter(Boolean).join(' · ');
        return '<div class="list-row" data-id="' + esc(a.id) + '">' +
          '<input class="pick" type="checkbox" aria-label="' + esc(T('pick', { code: a.code })) + '"' + (picked[a.id] ? ' checked' : '') + '>' +
          '<div class="grow"><div class="title">' + esc(a.code) + ' · ' + esc(a.name) + '</div><div class="meta">' + esc(meta) + '</div>' +
            '<div class="badges">' + (a.status === 'retired' ? '<span class="badge">' + esc(T('retired')) + '</span>' : '') +
            (a.missing ? '<span class="badge warn">' + esc(T('missingFile')) + '</span>' : '') +
            '<span class="badge" data-badge="' + esc(a.id) + '"></span></div></div>' +
          '</div>';
      }).join('') + '</div>';
    }
    $('sCount').textContent = String(sites.length);
    $('pCount').textContent = String(plans.length);
    renderSites(sites, assets);
    renderPlans(plans);
    $('aPrint').disabled = !rows.length && !Object.keys(picked).length;
    if (renderers.afterAssets) renderers.afterAssets(rows);
  }
  renderers.assets = renderAssets;

  $('aSearch').addEventListener('input', function () { ui.q = this.value; renderAssets(); });
  [['fSite', 'site'], ['fSystem', 'system'], ['fType', 'type'], ['fStatus', 'status']].forEach(function (p) {
    $(p[0]).addEventListener('change', function () { ui[p[1]] = this.value; saveUi(); renderAssets(); });
  });
  $('aList').addEventListener('click', function (e) {
    var row = e.target.closest('.list-row');
    if (!row) return;
    var id = row.getAttribute('data-id');
    if (e.target.classList.contains('pick')) { if (e.target.checked) picked[id] = true; else delete picked[id]; renderAssetsPrintState(); return; }
    location.hash = '#asset=' + encodeURIComponent(id);
  });
  function renderAssetsPrintState() { $('aPrint').disabled = !Object.keys(picked).length && !filteredAssets(getAssets()).length; }

  /* ── สถานที่ ── */
  function renderSites(sites, assets) {
    if (!sites.length) { $('sList').innerHTML = '<div class="empty">' + icon('map-pin') + '<p>' + esc(T('noSites')) + '</p></div>'; return; }
    var cnt = {}; assets.forEach(function (a) { cnt[a.site] = (cnt[a.site] || 0) + 1; });
    $('sList').innerHTML = '<div class="list">' + sites.slice().sort(function (a, b) { return a.name < b.name ? -1 : 1; }).map(function (s) {
      var meta = [s.abbr, s.lat != null && s.lng != null ? s.lat + ', ' + s.lng : ''].filter(Boolean).join(' · ');
      return '<div class="list-row" data-sid="' + esc(s.id) + '"><span class="lead">' + icon('map-pin') + '</span>' +
        '<div class="grow"><div class="title">' + esc(s.name) + '</div><div class="meta">' + esc(meta) + '</div></div>' +
        '<span class="badge">' + esc(T('units', { n: num(cnt[s.id] || 0) })) + '</span></div>';
    }).join('') + '</div>';
  }
  var siteEditing = null;
  function openSiteDialog(s) {
    siteEditing = s ? Object.assign({}, s) : { id: '', name: '', abbr: '', lat: null, lng: null, circuit: '', order: null };
    $('dlgSiteTitle').textContent = s ? T('editSite') : T('addSite');
    $('sName').value = siteEditing.name; $('sAbbr').value = siteEditing.abbr;
    $('sLat').value = siteEditing.lat != null ? siteEditing.lat : ''; $('sLng').value = siteEditing.lng != null ? siteEditing.lng : '';
    $('sDel').hidden = !s; $('sMsg').textContent = '';
    $('dlgSite').showModal();
  }
  function numOrNull(v) { var n = parseFloat(v); return isFinite(n) ? n : null; }
  $('sAdd').addEventListener('click', function () { openSiteDialog(null); });
  $('sList').addEventListener('click', function (e) {
    var row = e.target.closest('[data-sid]');
    if (row) openSiteDialog(getSites().filter(function (s) { return s.id === row.getAttribute('data-sid'); })[0]);
  });
  $('sCancel').addEventListener('click', function () { $('dlgSite').close(); });
  $('formSite').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('sName').value.trim(), abbr = $('sAbbr').value.trim().toUpperCase();
    if (!name) { $('sMsg').textContent = T('siteNameReq'); return; }
    var sites = getSites();
    if (sites.some(function (s) { return s.id !== siteEditing.id && norm(s.name) === norm(name); })) { $('sMsg').textContent = T('nameExists'); return; }
    if (!abbr) { $('sMsg').textContent = T('abbrReq'); return; }
    if (sites.some(function (s) { return s.id !== siteEditing.id && norm(s.abbr) === norm(abbr); })) { $('sMsg').textContent = T('abbrExists'); return; }
    var s = siteEditing;
    if (!s.id) { s.id = 's-' + C.fnv1a36(norm(name)); if (sites.some(function (x) { return x.id === s.id; })) s.id = C.uid('s'); }
    s.name = name; s.abbr = abbr; s.lat = numOrNull($('sLat').value); s.lng = numOrNull($('sLng').value);
    upsert(K.sites, s);
    $('dlgSite').close();
    renderCurrent();
  });
  $('sDel').addEventListener('click', function () {
    if (getAssets().some(function (a) { return a.site === siteEditing.id; })) { $('sMsg').textContent = T('siteHasAssets'); return; }
    window.tanotConfirmDelete('', { message: T('cfSite') }).then(function (ok) {
      if (!ok) return;
      removeById(K.sites, siteEditing.id);
      $('dlgSite').close();
      renderCurrent();
    });
  });

  /* ── แผน PM ── */
  function renderPlans(plans) {
    if (!plans.length) { $('pList').innerHTML = '<div class="empty">' + icon('clipboard-list') + '<p>' + esc(T('noPlans')) + '</p></div>'; return; }
    var order = C.FREQS;
    $('pList').innerHTML = '<div class="list">' + plans.slice().sort(function (a, b) {
      return a.type < b.type ? -1 : a.type > b.type ? 1 : order.indexOf(a.freq) - order.indexOf(b.freq);
    }).map(function (p) {
      var meta = [fl(p.freq), T('hoursUnit', { n: num(p.hours, 2) }), p.shift === 'N' ? T('night') : p.shift === 'D' ? T('day') : '', T('itemsCount', { n: num((p.items || []).length) })].filter(Boolean).join(' · ');
      return '<div class="list-row" data-pid="' + esc(p.id) + '"><span class="lead">' + icon('clipboard-list') + '</span>' +
        '<div class="grow"><div class="title">' + esc(p.type) + ' · ' + esc(p.typeName || '') + '</div><div class="meta">' + esc(meta) + '</div></div>' +
        (p.edited ? '<span class="badge">' + esc(T('planEdited')) + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  var planEditing = null, planIsNew = false, planMaxNo = 0;
  function itemNo(it) { return parseInt(String(it.id).slice(1), 10) || 0; }
  function renderPlanItems() {
    $('pItems').innerHTML = planEditing.items.map(function (it, i) {
      return '<div class="mnt-item" data-i="' + i + '">' +
        '<input type="text" class="input" data-f="text" value="' + esc(it.text) + '" maxlength="200" aria-label="' + esc(T('itemN', { n: i + 1 })) + '">' +
        '<div class="acts">' +
          '<button class="btn sm icon ghost" type="button" data-a="up" aria-label="' + esc(T('up')) + '"' + (i === 0 ? ' disabled' : '') + '>' + icon('chevron-up') + '</button>' +
          '<button class="btn sm icon ghost" type="button" data-a="down" aria-label="' + esc(T('down')) + '"' + (i === planEditing.items.length - 1 ? ' disabled' : '') + '>' + icon('chevron-down') + '</button>' +
          '<button class="btn sm icon ghost" type="button" data-a="rm" aria-label="' + esc(T('delItem')) + '">' + icon('trash-2') + '</button></div>' +
        '<div class="row2"><div class="segmented" role="group" aria-label="' + esc(T('kind')) + '">' +
          '<button type="button" data-a="check" aria-pressed="' + (it.kind !== 'num') + '">' + esc(T('passFail')) + '</button>' +
          '<button type="button" data-a="num" aria-pressed="' + (it.kind === 'num') + '">' + esc(T('measured')) + '</button></div>' +
          (it.kind === 'num' ? '<input type="text" class="input unit" data-f="unit" placeholder="' + esc(T('unit')) + '" value="' + esc(it.unit || '') + '" maxlength="12" aria-label="' + esc(T('unit')) + '">' +
            '<input type="number" class="input" data-f="min" placeholder="' + esc(T('minV')) + '" step="any" value="' + (it.min != null ? it.min : '') + '" aria-label="' + esc(T('minV')) + '">' +
            '<input type="number" class="input" data-f="max" placeholder="' + esc(T('maxV')) + '" step="any" value="' + (it.max != null ? it.max : '') + '" aria-label="' + esc(T('maxV')) + '">' : '') +
        '</div></div>';
    }).join('');
  }
  function openPlanDialog(p) {
    planIsNew = !p;
    planEditing = p ? JSON.parse(JSON.stringify(p)) : { id: '', type: '', typeName: '', freq: 'M1', hours: 0, shift: '', items: [], edited: true };
    planEditing.items = planEditing.items || [];
    planMaxNo = planEditing.items.reduce(function (m, it) { return Math.max(m, itemNo(it)); }, 0);
    $('dlgPlanTitle').textContent = planIsNew ? T('addPlanTitle') : T('editPlanTitle');
    $('pNewRow').hidden = !planIsNew;
    $('pFreq').innerHTML = C.FREQS.map(function (f) { return opt(f, fl(f), planEditing.freq === f); }).join('');
    $('pType').value = planEditing.type; $('pTypeName').value = planEditing.typeName;
    $('pHours').value = planEditing.hours || ''; $('pShift').value = planEditing.shift || '';
    $('pDel').hidden = planIsNew; $('pMsg').textContent = '';
    renderPlanItems();
    $('dlgPlan').showModal();
  }
  $('pAdd').addEventListener('click', function () { openPlanDialog(null); });
  $('pList').addEventListener('click', function (e) {
    var row = e.target.closest('[data-pid]');
    if (row) openPlanDialog(getPlans().filter(function (p) { return p.id === row.getAttribute('data-pid'); })[0]);
  });
  $('pItemAdd').addEventListener('click', function () {
    // id ไม่นำกลับมาใช้หลังลบ: ต่อจากเลขสูงสุดที่เคยมีตอนเปิดกล่องนี้ (ผลตรวจเก่าอ้าง id)
    var mx = Math.max(planMaxNo, planEditing.items.reduce(function (m, it) { return Math.max(m, itemNo(it)); }, 0));
    planMaxNo = mx + 1;
    planEditing.items.push({ id: 'i' + planMaxNo, text: '', kind: 'check' });
    renderPlanItems();
    var inputs = $('pItems').querySelectorAll('[data-f="text"]');
    if (inputs.length) inputs[inputs.length - 1].focus();
  });
  $('pItems').addEventListener('input', function (e) {
    var row = e.target.closest('.mnt-item'), f = e.target.getAttribute('data-f');
    if (!row || !f) return;
    var it = planEditing.items[+row.getAttribute('data-i')];
    if (f === 'text' || f === 'unit') it[f] = e.target.value;
    else it[f] = numOrNull(e.target.value);
  });
  $('pItems').addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'), row = e.target.closest('.mnt-item');
    if (!b || !row) return;
    var i = +row.getAttribute('data-i'), a = b.getAttribute('data-a'), items = planEditing.items;
    if (a === 'rm') items.splice(i, 1);
    else if (a === 'up' && i > 0) items.splice(i - 1, 0, items.splice(i, 1)[0]);
    else if (a === 'down' && i < items.length - 1) items.splice(i + 1, 0, items.splice(i, 1)[0]);
    else if (a === 'check') items[i].kind = 'check';
    else if (a === 'num') { items[i].kind = 'num'; if (items[i].min === undefined) items[i].min = null; if (items[i].max === undefined) items[i].max = null; }
    else return;
    renderPlanItems();
  });
  $('pCancel').addEventListener('click', function () { $('dlgPlan').close(); });
  $('formPlan').addEventListener('submit', function (e) {
    e.preventDefault();
    var p = planEditing;
    if (planIsNew) {
      p.type = $('pType').value.trim(); p.typeName = $('pTypeName').value.trim() || typeNames()[p.type] || p.type; p.freq = $('pFreq').value;
      if (!p.type) { $('pMsg').textContent = T('typeReq'); return; }
      p.id = p.type + '|' + p.freq;
      if (getPlans().some(function (x) { return x.id === p.id; })) { $('pMsg').textContent = T('planExists'); return; }
    }
    p.hours = Math.max(0, parseFloat($('pHours').value) || 0); p.shift = $('pShift').value;
    p.items = p.items.filter(function (it) { return String(it.text).trim(); }).map(function (it) {
      it.text = String(it.text).trim();
      if (it.kind !== 'num') { it.kind = 'check'; delete it.unit; delete it.min; delete it.max; }
      return it;
    });
    if (!p.items.length) p.items = [{ id: 'i1', text: (p.typeName || p.type) + ' ' + C.FREQ_LABEL[p.freq], kind: 'check' }];
    p.edited = true; // นำเข้าซ้ำจะไม่ทับแผนที่แก้เอง
    upsert(K.plans, p);
    $('dlgPlan').close();
    renderCurrent();
  });
  $('pDel').addEventListener('click', function () {
    window.tanotConfirmDelete('', { message: T('cfPlan') }).then(function (ok) {
      if (!ok) return;
      removeById(K.plans, planEditing.id);
      $('dlgPlan').close();
      renderCurrent();
    });
  });

  /* ── กล่องเพิ่ม/แก้ไขอุปกรณ์ ── */
  var assetEditing = null, assetIsNew = false;
  function phaseSelectsHtml(a, plans) {
    return ['M3', 'M6', 'Annually'].filter(function (f) { return planOf(a.type, f, plans); }).map(function (f) {
      var n = C.STEP[f], cur = (a.phase && a.phase[f]) || 1, o = '';
      for (var i = 1; i <= n; i++) o += opt(i, T('monthN', { n: i }), i === cur);
      return '<div class="field"><label for="ph' + f + '">' + esc(T('phaseLbl', { f: fl(f) })) + '</label><select id="ph' + f + '" data-ph="' + f + '">' + o + '</select></div>';
    }).join('');
  }
  function refreshPhaseRow() {
    var tmp = Object.assign({}, assetEditing, { type: $('eType').value.trim() });
    $('phaseRow').innerHTML = phaseSelectsHtml(tmp, getPlans());
  }
  function openAssetDialog(a) {
    assetIsNew = !a;
    var sites = getSites();
    assetEditing = a ? JSON.parse(JSON.stringify(a)) : { id: C.uid('e'), code: '', name: '', type: '', system: '', site: ui.site || (sites[0] && sites[0].id) || '',
      serial: '', brand: '', model: '', installed: '', lat: null, lng: null, phase: {}, status: 'active', srcKey: '', missing: false, note: '' };
    $('dlgAssetTitle').textContent = assetIsNew ? T('addAsset') : T('editAssetTitle');
    $('eSite').innerHTML = sites.map(function (s) { return opt(s.id, s.name, s.id === assetEditing.site); }).join('');
    ['Code', 'Name', 'Type', 'System', 'Serial', 'Brand', 'Model', 'Installed', 'Note'].forEach(function (f) { $('e' + f).value = assetEditing[f.toLowerCase()] || ''; });
    $('eStatus').value = assetEditing.status === 'retired' ? 'retired' : 'active';
    $('eLat').value = assetEditing.lat != null ? assetEditing.lat : ''; $('eLng').value = assetEditing.lng != null ? assetEditing.lng : '';
    $('eMsg').textContent = '';
    $('eDel').hidden = assetIsNew;
    refreshPhaseRow();
    $('dlgAsset').showModal();
  }
  $('eType').addEventListener('input', refreshPhaseRow);
  $('aAdd').addEventListener('click', function () {
    if (!getSites().length) { toast(T('addSiteFirst'), 'err'); $('dSites').open = true; return; }
    openAssetDialog(null);
  });
  $('eCancel').addEventListener('click', function () { $('dlgAsset').close(); });
  $('eGeo').addEventListener('click', function () {
    if (!navigator.geolocation) { $('eMsg').textContent = T('geoNone'); return; }
    navigator.geolocation.getCurrentPosition(function (p) {
      $('eLat').value = +p.coords.latitude.toFixed(6); $('eLng').value = +p.coords.longitude.toFixed(6); $('eMsg').textContent = '';
    }, function () { $('eMsg').textContent = T('geoFail'); }, { enableHighAccuracy: true, timeout: 15000 });
  });
  $('formAsset').addEventListener('submit', function (e) {
    e.preventDefault();
    var a = assetEditing, code = $('eCode').value.trim();
    if (!code) { $('eMsg').textContent = T('assetCodeReq'); return; }
    if (getAssets().some(function (x) { return x.id !== a.id && norm(x.code) === norm(code); })) { $('eMsg').textContent = T('codeExists'); return; }
    if (!$('eSite').value) { $('eMsg').textContent = T('siteReq'); return; }
    a.code = code; a.name = $('eName').value.trim() || code; a.type = $('eType').value.trim(); a.system = $('eSystem').value.trim();
    a.site = $('eSite').value; a.status = $('eStatus').value; a.serial = $('eSerial').value.trim(); a.brand = $('eBrand').value.trim();
    a.model = $('eModel').value.trim(); a.installed = $('eInstalled').value; a.note = $('eNote').value.trim();
    a.lat = numOrNull($('eLat').value); a.lng = numOrNull($('eLng').value);
    var phase = {};
    ['M3', 'M6', 'Annually'].forEach(function (f) {
      var sel = $('ph' + f);
      if (sel) phase[f] = +sel.value;
      else if (a.phase && a.phase[f] && planOf(a.type, f)) phase[f] = a.phase[f];
    });
    a.phase = phase;
    upsert(K.assets, a);
    $('dlgAsset').close();
    renderCurrent();
  });
  $('eDel').addEventListener('click', function () {
    var a = assetEditing;
    assetHasRecords(a.id).then(function (has) {
      if (has) { $('eMsg').textContent = T('assetHasRecords'); return; }
      return window.tanotConfirmDelete('', { message: T('cfAsset') }).then(function (ok) {
        if (!ok) return;
        removeById(K.assets, a.id);
        $('dlgAsset').close();
        if (location.hash) location.hash = ''; else renderCurrent();
      });
    });
  });

  /* ══════════ QR: พิมพ์ป้าย + สแกน ══════════ */
  function labelHtml(a, sites, big) {
    return '<div class="lbl"><div class="qr">' + Q.svg(Q.url(a.id), { cell: 4, margin: 1 }) + '</div><div class="tx"><div class="cd">' + esc(a.code) + '</div>' +
      '<div class="nm">' + esc(a.name) + '</div><div class="st">' + esc(siteName(a.site, sites)) + '</div></div></div>';
  }
  function printLabels(list) {
    if (!list.length) return;
    var sites = getSites(), size = getSettings().labelSize === '2x5' ? '2x5' : '3x8', per = size === '2x5' ? 10 : 24, html = '';
    for (var i = 0; i < list.length; i += per) {
      html += '<div class="pg g' + size + '">' + list.slice(i, i + per).map(function (a) { return labelHtml(a, sites); }).join('') + '</div>';
    }
    $('printArea').innerHTML = html;
    document.body.classList.add('printing');
    var off = function () { document.body.classList.remove('printing'); $('printArea').innerHTML = ''; window.removeEventListener('afterprint', off); };
    window.addEventListener('afterprint', off);
    window.print();
  }
  $('aPrint').addEventListener('click', function () {
    var assets = getAssets(), ids = Object.keys(picked);
    var list = ids.length ? assets.filter(function (a) { return picked[a.id]; }) : filteredAssets(assets);
    printLabels(list);
  });

  var QR_ERR = { 'โหลด jsQR ไม่ได้': 'qrErrLib', 'เปิดภาพไม่ได้': 'qrErrImg', 'อุปกรณ์นี้เปิดกล้องไม่ได้': 'qrErrCam', 'โหลดตัวอ่าน QR ไม่ได้': 'qrErrReader', 'qrcode-generator ยังไม่ถูกโหลด': 'qrErrGen' };
  function qrErr(err, dflt) { var m = err && err.message; return m && QR_ERR[m] ? T(QR_ERR[m]) : T(dflt); } // ข้อความ error ของ mnt-qr.js เป็นไทย / ของเบราว์เซอร์เป็นอังกฤษ — แสดงข้อความของหน้าตามภาษาแทน
  var scanning = null;
  var scanTo = null; // fn(asset) = สแกนเพื่อเลือกอุปกรณ์ในฟอร์ม · null = เปิดหน้าอุปกรณ์
  function scanDone(text) {
    var id = Q.parse(text, getAssets());
    if (id && assetById(id)) { var to = scanTo; closeScan(); if (to) to(assetById(id)); else location.hash = '#asset=' + encodeURIComponent(id); return true; }
    $('scanMsg').textContent = id ? T('scanNoAsset') : T('scanNoMatch');
    return false;
  }
  function startScan() {
    var p = Q.scan($('scanVideo'));
    scanning = p;
    p.then(function (text) {
      if (scanning !== p) return;
      scanning = null;
      if (text != null && !scanDone(text)) startScan();
    }, function (err) {
      if (scanning === p) scanning = null;
      $('scanMsg').textContent = qrErr(err, 'camFail');
    });
  }
  function openScan(to) {
    scanTo = to || null;
    $('scanMsg').textContent = ''; $('scanCode').value = '';
    $('dlgScan').showModal();
    startScan();
  }
  function closeScan() {
    if (scanning) { var p = scanning; scanning = null; p.cancel(); }
    if ($('dlgScan').open) $('dlgScan').close();
  }
  $('aScan').addEventListener('click', function () { openScan(); });
  $('scanClose').addEventListener('click', closeScan);
  $('dlgScan').addEventListener('close', function () { if (scanning) { var p = scanning; scanning = null; p.cancel(); } });
  $('scanGo').addEventListener('click', function () { var v = $('scanCode').value.trim(); if (v) scanDone(v); });
  $('scanCode').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('scanGo').click(); } });
  $('scanPhoto').addEventListener('click', function () { $('scanFile').click(); });
  $('scanFile').addEventListener('change', function () {
    var f = this.files && this.files[0];
    this.value = '';
    if (!f) return;
    $('scanMsg').textContent = '';
    Q.decodeImage(f).then(function (t) {
      if (t == null) $('scanMsg').textContent = T('noQrInImg');
      else scanDone(t);
    }, function (err) { $('scanMsg').textContent = qrErr(err, 'imgReadFail'); });
  });

  /* ══════════ มุมมองอุปกรณ์ (#asset=<id>) ══════════ */
  var viewSections = []; // ขั้นถัดไปเพิ่มส่วน (รอบที่ครบ, ผลตรวจ, ใบงาน) ที่นี่: function(a) → html | Promise<html>
  function assetViewId() {
    var m = /^#asset=(.+)$/.exec(location.hash);
    if (!m) return null;
    try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
  }
  var viewToken = 0;
  function renderAssetView() {
    var id = assetViewId(), a = id && assetById(id), el = $('assetView'), token = ++viewToken;
    $('listView').hidden = true; el.hidden = false;
    if (!a) {
      el.innerHTML = '<div class="empty">' + icon('circle-alert') + '<p class="empty-title">' + esc(T('assetNotFound')) + '</p>' +
        '<button class="btn primary" type="button" data-act="scan">' + icon('scan-line') + esc(T('scanAgain')) + '</button> <button class="btn" type="button" data-act="back">' + esc(T('back')) + '</button></div>';
      return;
    }
    var sites = getSites(), c = coordsOf(a, sites);
    var head = '<div class="mnt-state"><span class="m">' + esc([a.name, siteName(a.site, sites)].filter(Boolean).join(' · ')) + '</span>' +
      (a.status === 'retired' ? '<span class="badge">' + esc(T('retired')) + '</span>' : '') + '</div>';
    var qr = '<details class="mnt-more" id="aMore"' + ($('aMore') && $('aMore').open ? ' open' : '') + '><summary class="btn ghost">' + esc(T('more')) + '</summary><div class="mnt-qrbox"><div class="qr">' + Q.svg(Q.url(a.id), { cell: 4, margin: 1 }) + '</div>' +
      '<div class="mnt-tools"><button class="btn" type="button" data-act="print">' + icon('printer') + esc(T('printLabel')) + '</button><button class="btn" type="button" data-act="edit">' + icon('pencil') + esc(T('edit')) + '</button>' +
      (c ? '<a class="btn" href="' + mapUrl(c.lat, c.lng) + '" target="_blank" rel="noopener">' + icon('map-pin') + esc(T('map')) + '</a>' : '') + '</div></div></details>';
    el.innerHTML = head + '<div id="viewSections"></div>' + qr;
    Promise.all(viewSections.map(function (f) { return Promise.resolve(f(a)); })).then(function (parts) {
      if (token !== viewToken || assetViewId() !== a.id) return;
      var box = $('viewSections');
      if (box) box.innerHTML = parts.join('');
    });
  }
  $('assetView').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var act = b.getAttribute('data-act'), a = assetById(assetViewId());
    if (act === 'back') showTab(ui.tab);
    else if (act === 'scan') openScan();
    else if (act === 'edit' && a) openAssetDialog(a);
    else if (act === 'print' && a) printLabels([a]);
    else if (renderers.viewAction) renderers.viewAction(act, b, a);
  });

  function route() {
    var tab = (/^#tab=([a-z]+)$/.exec(location.hash) || [])[1]; // รวมลิงก์จากการแจ้งเตือน #tab=calendar
    var inView = inAsset();
    if (!inView) ui.tab = TITLES[tab] ? tab : 'today';
    Object.keys(TITLES).forEach(function (t) { $('tab-' + t).hidden = t !== ui.tab; });
    $('assetView').hidden = !inView; $('listView').hidden = inView;
    if (!inView) { $('assetView').innerHTML = ''; }
    renderCurrent();
    $('main').scrollTop = 0;
  }
  window.addEventListener('hashchange', route);

  /* ══════════ รูป: ย่อ + คิวส่ง R2 (outbox) ══════════ */
  function idbUpdate(name, store, id, fn) { // อ่าน→แก้→เขียนใน transaction เดียว (fn(rec|null) → rec ใหม่ | undefined = ไม่เขียน)
    return openDb(name).then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(store, 'readwrite'), os = tx.objectStore(store), out;
        var g = os.get(id);
        g.onsuccess = function () {
          out = fn(g.result || null);
          if (out) os.put(out);
        };
        tx.oncomplete = function () { resolve(out); };
        tx.onerror = function () { reject(tx.error); };
        tx.onabort = function () { reject(tx.error); };
      });
    });
  }
  function shrinkImage(file) { // ด้านยาว ≤ 1600px, JPEG 0.8 (แปลง HEIC/PNG ไปด้วย)
    function draw(src, w, h) {
      var k = Math.min(1, 1600 / Math.max(w, h)), cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(src, 0, 0, cv.width, cv.height);
      return new Promise(function (resolve, reject) {
        cv.toBlob(function (b) { b ? resolve(b) : reject(new Error(T('imgConvert'))); }, 'image/jpeg', 0.8);
      });
    }
    function viaImg() {
      return new Promise(function (resolve, reject) {
        var u = URL.createObjectURL(file), img = new Image();
        img.onload = function () { URL.revokeObjectURL(u); draw(img, img.naturalWidth, img.naturalHeight).then(resolve, reject); };
        img.onerror = function () { URL.revokeObjectURL(u); reject(new Error(T('imgOpen'))); };
        img.src = u;
      });
    }
    if (window.createImageBitmap) {
      return createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (bmp) {
        return draw(bmp, bmp.width, bmp.height).then(function (b) { if (bmp.close) bmp.close(); return b; });
      }).catch(function () { return viaImg(); });
    }
    return viaImg();
  }
  var thumbUrls = {}; // outbox id → blob URL
  function addToOutbox(blob, name, owner, isDraft) {
    var rec = { id: C.uid('p'), op: 'upload', blob: blob, name: name, mime: 'image/jpeg', owner: owner, tries: 0, createdAt: Date.now(), draft: !!isDraft };
    thumbUrls[rec.id] = URL.createObjectURL(blob);
    return idbPut(OUTBOX.db, 'q', rec).then(function () { return rec; });
  }
  function queueDelete(fileId) {
    return idbPut(OUTBOX.db, 'q', { id: C.uid('p'), op: 'delete', fileId: fileId, tries: 0, createdAt: Date.now(), draft: false });
  }
  function outboxCount() { return idbAll(OUTBOX.db, 'q').then(function (l) { return l.filter(function (r) { return !r.draft; }).length; }).catch(function () { return 0; }); }

  function photoListOf(doc, owner) {
    return owner.store === 'insp' ? (doc.rows && doc.rows[owner.asset] && doc.rows[owner.asset].photos) : doc.photos;
  }
  function hasPending(doc, owner, pendingId) {
    return (photoListOf(doc, owner) || []).some(function (p) { return p && p.pending === pendingId; });
  }
  function patchPhotoRef(doc, owner, pendingId, ref) { // true = พบและแก้แล้ว
    var list = photoListOf(doc, owner), found = false;
    (list || []).forEach(function (p, i) {
      if (p && p.pending === pendingId) { list[i] = Object.assign({ item: p.item }, ref); found = true; }
    });
    return found;
  }
  var flushing = false;
  function flushOutbox() {
    if (flushing || !filesAvailable() || navigator.onLine === false) return Promise.resolve();
    flushing = true;
    return idbAll(OUTBOX.db, 'q').then(function (items) {
      items.sort(function (a, b) { return a.createdAt - b.createdAt; });
      var chain = Promise.resolve(), stop = false;
      items.forEach(function (it) {
        chain = chain.then(function () {
          if (stop) return;
          if (it.draft) { // ร่างที่ไม่มีใครกลับมาเปิดเกิน 7 วัน = ทิ้ง
            if (Date.now() - it.createdAt > 7 * 86400000) return idbDelete(OUTBOX.db, 'q', it.id);
            return;
          }
          if (it.op === 'delete') {
            return fetch('/api/files?id=' + encodeURIComponent(it.fileId), { method: 'DELETE', credentials: 'same-origin' }).then(function (r) {
              if (r.ok || r.status === 404) return idbDelete(OUTBOX.db, 'q', it.id);
              return idbPut(OUTBOX.db, 'q', Object.assign(it, { tries: it.tries + 1 }));
            }).catch(function () { stop = true; });
          }
          return idbGet(it.owner.db, it.owner.store, it.owner.id).then(function (doc) {
            if (!doc || !hasPending(doc, it.owner, it.id)) return idbDelete(OUTBOX.db, 'q', it.id); // เจ้าของไม่อยู่แล้ว — ไม่ต้องส่ง
            return fetch('/api/files?ns=maintenance&ref=' + encodeURIComponent(it.owner.id) + '&name=' + encodeURIComponent(it.name), {
              method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': it.mime || 'image/jpeg' }, body: it.blob
            }).then(function (r) {
              return r.json().catch(function () { return {}; }).then(function (j) {
                if (!r.ok || !j.id) {
                  var perm = r.status >= 400 && r.status < 500 && [401, 403, 408, 429].indexOf(r.status) === -1;
                  if (perm && it.tries >= 7) return idbDelete(OUTBOX.db, 'q', it.id);
                  return idbPut(OUTBOX.db, 'q', Object.assign(it, { tries: it.tries + 1 }));
                }
                var ref = { id: j.id, name: j.name, size: j.size, mime: j.mime };
                return idbUpdate(it.owner.db, it.owner.store, it.owner.id, function (d) { return d && patchPhotoRef(d, it.owner, it.id, ref) ? d : undefined; })
                  .then(function () { return idbDelete(OUTBOX.db, 'q', it.id); }).then(function () {
                    if (thumbUrls[it.id]) { URL.revokeObjectURL(thumbUrls[it.id]); delete thumbUrls[it.id]; }
                  });
              });
            });
          }).catch(function () { stop = true; }); // ออฟไลน์/เครือข่ายล้ม — ไม่นับ tries รอรอบหน้า
        });
      });
      return chain;
    }).catch(function () {}).then(function () { flushing = false; updatePending(); });
  }
  function updatePending() {
    outboxCount().then(function (n) {
      var b = $('pendBadge');
      if (!b) return;
      b.hidden = !n; b.textContent = T('pend', { n: n });
    });
  }
  window.addEventListener('online', function () { flushOutbox(); });
  setInterval(function () { if (document.visibilityState === 'visible') flushOutbox(); }, 60000);

  /* ══════════ ร่างฟอร์มตรวจ (localStorage local: tanot:mnt:draft) ══════════ */
  function readDrafts() {
    try { var v = JSON.parse(localStorage.getItem(K.draft)); return v && v.items ? v : { v: 1, items: {} }; } catch (e) { return { v: 1, items: {} }; }
  }
  function writeDrafts(d) {
    var keys = Object.keys(d.items);
    if (keys.length > 40) keys.sort(function (a, b) { return d.items[a].savedAt - d.items[b].savedAt; }).slice(0, keys.length - 40).forEach(function (k) { delete d.items[k]; });
    try { localStorage.setItem(K.draft, JSON.stringify(d)); } catch (e) {}
  }
  function draftKey(aid, freq, period) { return aid + '|' + freq + '|' + period; }

  /* ══════════ ฟอร์มตรวจเช็ก ══════════ */
  var F = null;      // สถานะฟอร์มที่เปิดอยู่
  var batch = null;  // { assets: [id…], i, freq, period }
  var draftTimer = null;
  var photoTarget = null; // item id | '' (รูปรวม)
  var STATE_KEY = { done: 'stDone', 'late-done': 'stLateDone', overdue: 'stOverdue', due: 'stDue', upcoming: 'stUpcoming' };
  function stateLabel(st) { return T(STATE_KEY[st] || 'stUpcoming'); }
  var STATE_BADGE = { done: 'ok', 'late-done': 'warn', overdue: 'err', due: 'accent', upcoming: '' };
  function cssId(id) { return window.CSS && CSS.escape ? CSS.escape(id) : id; }

  function periodLabel(freq, period) {
    if (freq === 'Daily') return dateTh(period);
    if (freq === 'Weekly') { var w = C.window('Weekly', period); return T('weekOf', { a: dateTh(w.start), b: dateTh(w.end) }); }
    var d = C.parseYmd(period + '-01');
    return d ? OME_I18N.date(d, { month: 'long', year: 'numeric' }) : period;
  }
  /* รอบที่เลือกได้ของอุปกรณ์×แผน: รอบที่ครบกำหนดย้อนหลังจนถึงวันนี้ (ไม่มีรอบเลย = รอบปัจจุบันเพื่อให้ฟอร์มใช้ได้เสมอ) */
  function periodOptions(asset, plan, settings, done) {
    var t = today(), look = plan.freq === 'Daily' ? C.addDays(t, -30) : plan.freq === 'Weekly' ? C.addDays(t, -84) : C.addMonths(t.slice(0, 7), -24) + '-01';
    var list = C.periods(asset, plan, settings, look, t);
    if (!list.length) list = [C.periodOf(plan.freq, t)];
    return list.map(function (p) { return { period: p, state: C.status(asset, plan, p, done, t) }; });
  }
  function defaultPeriod(opts, freq) {
    var cur = C.periodOf(freq, today());
    if (freq !== 'Daily' && freq !== 'Weekly') {
      var od = opts.filter(function (o) { return o.state === 'overdue'; })[0];
      if (od) return od.period;
    }
    if (opts.some(function (o) { return o.period === cur; })) return cur;
    return opts.length ? opts[opts.length - 1].period : cur;
  }
  function planFreqsOf(asset, plans) { return C.FREQS.filter(function (f) { return planOf(asset.type, f, plans); }); }

  function openInsp(assetId, freq, period, batchCtx) {
    var asset = assetById(assetId);
    if (!asset) return Promise.resolve();
    batch = batchCtx || null;
    return loadAllInsp().then(function (docs) {
      var plans = getPlans(), freqs = planFreqsOf(asset, plans);
      if (!freqs.length) { toast(T('noPlanForAsset'), 'err'); return; }
      var f = freqs.indexOf(freq) !== -1 ? freq : freqs[0];
      F = { asset: asset, freq: f, period: '', docs: docs, plans: plans, photos: [], res: {}, note: '', by: '', start: 0, removed: [], draft: null };
      $('inspFreq').innerHTML = freqs.map(function (x) { return opt(x, fl(x), x === f); }).join('');
      return loadForm(period || null).then(function () { if (F && !$('dlgInsp').open) $('dlgInsp').showModal(); }); // เปิดกล่องหลังโหลดเสร็จ — กันพิมพ์ทับค่าที่กำลังโหลด
    });
  }
  function currentDoneIdx() { return C.doneIndex(F.docs); }

  /* โหลดข้อมูลของ (อุปกรณ์, ความถี่, รอบ) ลงฟอร์ม: ใบตรวจเดิมของเครื่องนี้ → ค่าตั้งต้น · ร่างที่ค้าง → แสดงแถบถามกู้ */
  function loadForm(periodWanted) {
    var asset = F.asset, plan = planOf(asset.type, F.freq, F.plans), settings = getSettings(), done = currentDoneIdx();
    F.plan = plan;
    var opts = periodOptions(asset, plan, settings, done);
    var per = periodWanted || defaultPeriod(opts, F.freq);
    if (!opts.some(function (o) { return o.period === per; })) opts.push({ period: per, state: C.status(asset, plan, per, done, today()) });
    opts.sort(function (a, b) { return a.period < b.period ? -1 : 1; });
    F.period = per;
    $('inspPeriod').innerHTML = opts.map(function (o) {
      return opt(o.period, periodLabel(F.freq, o.period) + (o.state === 'done' || o.state === 'late-done' ? ' ✓' : o.state === 'overdue' ? ' ⚠' : ''), o.period === per);
    }).join('');
    $('inspFreq').value = F.freq;
    F.site = asset.site; F.year = C.periodYear(per); F.locked = lockedYear(F.year);
    F.docId = C.inspId(F.site, F.freq, per, deviceId());
    $('inspMsg').textContent = '';
    var token = F.token = (F.token || 0) + 1;
    return idbGet(inspDbName(F.year), 'insp', F.docId).then(function (doc) {
      if (!F || F.token !== token) return;
      F.doc = doc;
      var row = doc && doc.rows && doc.rows[asset.id];
      F.res = row && row.res ? JSON.parse(JSON.stringify(row.res)) : {};
      F.note = row ? row.note || '' : '';
      F.photos = row && row.photos ? JSON.parse(JSON.stringify(row.photos)) : [];
      F.start = row && row.start ? row.start : Date.now();
      F.wo = row && row.wo ? row.wo : null;
      F.by = (doc && doc.by) || getSettings().inspector || ui.by || '';
      F.removed = [];
      var other = F.docs.filter(function (d) { return d.id !== F.docId && d.site === F.site && d.freq === F.freq && d.period === per && d.rows && d.rows[asset.id]; })[0];
      F.otherDone = other ? { by: other.by, at: other.rows[asset.id].at } : null;
      var dr = readDrafts().items[draftKey(asset.id, F.freq, per)];
      F.draft = dr || null;
      $('inspDraftBar').hidden = !dr || F.locked;
      renderInsp();
    });
  }

  function numWarn(it, v) {
    if (v == null || v === '' || isNaN(+v)) return '';
    if (it.min != null && +v < it.min) return T('belowMin', { v: it.min });
    if (it.max != null && +v > it.max) return T('aboveMax', { v: it.max });
    return '';
  }
  function camBtn(item, label) {
    return filesAvailable() && !F.locked
      ? '<button class="btn sm' + (label ? '' : ' icon') + '" type="button" data-cam="' + esc(item) + '"' + (label ? '' : ' aria-label="' + esc(T('takePhoto')) + '"') + '>' + icon('camera') + (label || '') + '</button>' : '';
  }
  function photosHtml(item) { // item '' = รูปรวม
    return F.photos.map(function (p, i) { return { p: p, i: i }; }).filter(function (x) { return (x.p.item || '') === item; }).map(function (x) {
      var p = x.p, src = '', cls = 'insp-ph';
      if (p.pending) { cls += ' pend'; src = thumbUrls[p.pending] || ''; }
      else if (filesAvailable() && navigator.onLine !== false) src = '/api/files?id=' + encodeURIComponent(p.id);
      return '<span class="' + cls + '" data-pi="' + x.i + '">' + (src ? '<img alt="" src="' + esc(src) + '">' : icon('image')) +
        (F.locked ? '' : '<button class="x" type="button" data-rmph="' + x.i + '" aria-label="' + esc(T('rmPhoto')) + '">×</button>') + '</span>';
    }).join('');
  }
  function itemHtml(it) {
    var r = F.res[it.id], dis = F.locked ? ' disabled' : '', body;
    if (it.kind === 'num') {
      body = '<div class="ctl"><input type="number" class="input" inputmode="decimal" step="any" data-num="' + esc(it.id) + '" value="' + (r != null && r !== '' ? esc(r) : '') + '"' + dis + ' aria-label="' + esc(it.text) + '">' +
        (it.unit ? '<span class="unit">' + esc(it.unit) + '</span>' : '') + '</div>';
    } else {
      body = '<div class="ctl"><div class="segmented" role="group" aria-label="' + esc(it.text) + '">' +
        [['ok', T('resOk'), 'yes'], ['ng', T('resNg'), 'no'], ['na', T('resNa'), '']].map(function (o) {
          return '<button type="button" data-res="' + o[0] + '" data-item="' + esc(it.id) + '" class="' + (r === o[0] ? 'on ' + o[2] : '') + '" aria-pressed="' + (r === o[0]) + '"' + dis + '>' + o[1] + '</button>';
        }).join('') + '</div></div>';
    }
    return '<div class="insp-item' + (r === 'ng' ? ' ng' : '') + '" data-iid="' + esc(it.id) + '"><div class="q">' + esc(it.text) + '</div>' + body +
      '<div class="insp-warn" data-warn="' + esc(it.id) + '">' + esc(it.kind === 'num' ? numWarn(it, r) : '') + '</div>' +
      '<div class="insp-photos" data-ph="' + esc(it.id) + '">' + photosHtml(it.id) + camBtn(it.id) + '</div></div>';
  }
  function renderInsp() {
    var a = F.asset, plan = F.plan;
    $('inspTitle').textContent = a.code + ' · ' + a.name;
    $('inspLock').hidden = !F.locked;
    $('inspBy').value = F.by; $('inspBy').disabled = F.locked;
    $('inspNote').value = F.note; $('inspNote').disabled = F.locked;
    $('inspFreq').disabled = !!batch; $('inspPeriod').disabled = !!batch;
    $('inspSave').disabled = F.locked;
    var st = C.status(a, plan, F.period, currentDoneIdx(), today());
    $('inspState').innerHTML = '<span class="badge ' + (STATE_BADGE[st] || '') + '">' + stateLabel(st) + '</span>' +
      (F.otherDone ? '<span class="badge info">' + esc(T('otherDevice')) + (F.otherDone.by ? ' (' + esc(F.otherDone.by) + ')' : '') + '</span>' : '') +
      (F.doc && F.doc.rows && F.doc.rows[a.id] ? '<span class="meta">' + esc(T('lastSaved', { t: dateTime(F.doc.rows[a.id].at) })) + '</span>' : '');
    $('inspItems').innerHTML = plan.items.map(itemHtml).join('');
    $('inspGenPhotos').innerHTML = photosHtml('') + camBtn('', T('generalPhoto'));
    $('inspNav').hidden = !batch;
    if (batch) {
      $('inspPos').textContent = (batch.i + 1) + ' / ' + batch.assets.length;
      $('inspPrev').disabled = batch.i === 0;
      $('inspNext').textContent = batch.i === batch.assets.length - 1 ? T('finish') : T('next');
    }
    $('inspSave').textContent = batch && batch.i < batch.assets.length - 1 ? T('saveNext') : T('save');
    fillPendingThumbs();
  }
  function rerenderPhotos() {
    if (!F) return;
    F.plan.items.forEach(function (it) {
      var box = document.querySelector('[data-ph="' + cssId(it.id) + '"]');
      if (box) box.innerHTML = photosHtml(it.id) + camBtn(it.id);
    });
    $('inspGenPhotos').innerHTML = photosHtml('') + camBtn('', T('generalPhoto'));
  }
  function fillPendingThumbs() { // ร่างที่กู้จากรอบก่อน: blob อยู่ใน outbox
    F.photos.forEach(function (p) {
      if (p.pending && !thumbUrls[p.pending]) {
        idbGet(OUTBOX.db, 'q', p.pending).then(function (rec) {
          if (rec && rec.blob && !thumbUrls[p.pending]) { thumbUrls[p.pending] = URL.createObjectURL(rec.blob); rerenderPhotos(); }
        }).catch(function () {});
      }
    });
  }

  /* ร่าง: เก็บทุกการเปลี่ยน (debounce 400 ms) — iOS ปิด PWA ที่อยู่เบื้องหลังบ่อย */
  function scheduleDraft() {
    if (F && F.locked) return;
    clearTimeout(draftTimer);
    draftTimer = setTimeout(saveDraft, 400);
  }
  function saveDraft() {
    clearTimeout(draftTimer); draftTimer = null;
    if (!F || F.locked || !F.plan || !$('dlgInsp').open) return;
    var d = readDrafts();
    d.items[draftKey(F.asset.id, F.freq, F.period)] = { by: F.by, res: F.res, note: F.note, photos: F.photos, start: F.start, savedAt: Date.now() };
    writeDrafts(d);
  }
  function dropDraft(aid, freq, period) {
    var d = readDrafts(), key = draftKey(aid, freq, period);
    if (d.items[key]) { delete d.items[key]; writeDrafts(d); }
  }

  $('inspFreq').addEventListener('change', function () { saveDraft(); F.freq = this.value; loadForm(null); });
  $('inspPeriod').addEventListener('change', function () { saveDraft(); loadForm(this.value); });
  $('inspBy').addEventListener('input', function () { F.by = this.value; scheduleDraft(); });
  $('inspNote').addEventListener('input', function () { F.note = this.value; scheduleDraft(); });
  $('inspItems').addEventListener('click', function (e) {
    var b = e.target.closest('[data-res]');
    if (b && !F.locked) {
      var id = b.getAttribute('data-item'), v = b.getAttribute('data-res');
      if (F.res[id] === v) delete F.res[id]; else F.res[id] = v;
      var it = document.querySelector('.insp-item[data-iid="' + cssId(id) + '"]');
      if (it) {
        it.classList.toggle('ng', F.res[id] === 'ng');
        Array.prototype.forEach.call(it.querySelectorAll('[data-res]'), function (x) {
          var k = x.getAttribute('data-res'), on = k === F.res[id];
          x.className = on ? 'on ' + (k === 'ok' ? 'yes' : k === 'ng' ? 'no' : '') : ''; x.setAttribute('aria-pressed', String(on));
        });
      }
      scheduleDraft();
      return;
    }
    handlePhotoClick(e);
  });
  $('inspItems').addEventListener('input', function (e) {
    var id = e.target.getAttribute('data-num');
    if (id == null || F.locked) return;
    var v = e.target.value === '' ? null : parseFloat(e.target.value);
    if (v == null || isNaN(v)) delete F.res[id]; else F.res[id] = v;
    var it = F.plan.items.filter(function (x) { return x.id === id; })[0], w = document.querySelector('[data-warn="' + cssId(id) + '"]');
    if (w && it) w.textContent = numWarn(it, v);
    scheduleDraft();
  });
  $('inspGenPhotos').addEventListener('click', handlePhotoClick);
  function handlePhotoClick(e) {
    var cam = e.target.closest('[data-cam]');
    if (cam) { photoTarget = cam.getAttribute('data-cam'); $('inspFile').click(); return; }
    var rm = e.target.closest('[data-rmph]');
    if (rm && !F.locked) removePhoto(+rm.getAttribute('data-rmph'));
  }
  $('inspFile').addEventListener('change', function () {
    var files = Array.prototype.slice.call(this.files || []), target = photoTarget || '';
    this.value = '';
    if (!files.length || !F || F.locked) return;
    $('inspMsg').textContent = '';
    files.reduce(function (chain, f) {
      return chain.then(function () {
        return shrinkImage(f).then(function (blob) {
          var owner = { db: inspDbName(F.year), store: 'insp', id: F.docId, asset: F.asset.id };
          return addToOutbox(blob, F.asset.code + '_' + (target || 'all') + '_' + Date.now() + '.jpg', owner, true).then(function (rec) {
            F.photos.push({ item: target || null, pending: rec.id });
          });
        }).catch(function (err) { $('inspMsg').textContent = (err && err.message) || T('photoAddFail'); });
      });
    }, Promise.resolve()).then(function () { rerenderPhotos(); saveDraft(); });
  });
  function removePhoto(i) {
    var p = F.photos[i];
    if (!p) return;
    F.photos.splice(i, 1);
    if (p.pending) idbDelete(OUTBOX.db, 'q', p.pending).catch(function () {});
    else if (p.id) F.removed.push(p.id); // ลบจาก R2 จริงตอนกดบันทึก
    rerenderPhotos();
    scheduleDraft();
  }

  $('inspDraftRestore').addEventListener('click', function () {
    var d = F.draft;
    if (!d) return;
    F.res = d.res || {}; F.note = d.note || ''; F.photos = d.photos || []; F.by = d.by || F.by; F.start = d.start || F.start;
    $('inspDraftBar').hidden = true;
    renderInsp();
  });
  $('inspDraftDrop').addEventListener('click', function () {
    var keep = {};
    F.photos.forEach(function (p) { if (p.pending) keep[p.pending] = true; });
    ((F.draft && F.draft.photos) || []).forEach(function (p) { if (p.pending && !keep[p.pending]) idbDelete(OUTBOX.db, 'q', p.pending).catch(function () {}); });
    dropDraft(F.asset.id, F.freq, F.period);
    F.draft = null;
    $('inspDraftBar').hidden = true;
  });

  $('inspCancel').addEventListener('click', function () { saveDraft(); $('dlgInsp').close(); });
  $('dlgInsp').addEventListener('cancel', function () { saveDraft(); });
  $('dlgInsp').addEventListener('close', function () { clearTimeout(draftTimer); F = null; batch = null; renderCurrent(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') saveDraft(); });
  window.addEventListener('pagehide', saveDraft);

  /* บันทึก: อ่าน→แก้→เขียนใบตรวจรอบ (สถานที่×ความถี่×รอบ×เครื่อง) ของฐานข้อมูลปีของรอบ */
  function saveInsp() {
    if (!F || F.locked) return Promise.resolve(null);
    var a = F.asset, miss = F.plan.items.filter(function (it) { return it.kind !== 'num' && !F.res[it.id]; });
    if (miss.length) { $('inspMsg').textContent = T('notChecked', { n: miss.length }); return Promise.resolve(null); }
    if (!String(F.by).trim()) { $('inspMsg').textContent = T('inspectorReq'); return Promise.resolve(null); }
    var now = Date.now(), res = {}, keepPending = {};
    F.plan.items.forEach(function (it) {
      var v = F.res[it.id];
      res[it.id] = it.kind === 'num' ? (v == null || v === '' || isNaN(+v) ? null : +v) : v;
    });
    F.photos.forEach(function (p) { if (p.pending) keepPending[p.pending] = true; });
    var snap = { site: F.site, freq: F.freq, period: F.period, docId: F.docId, year: F.year, by: String(F.by).trim(), note: F.note,
      photos: F.photos.slice(), start: F.start, wo: F.wo, removed: F.removed.slice(), asset: a, items: F.plan.items };
    return idbUpdate(inspDbName(snap.year), 'insp', snap.docId, function (doc) {
      doc = doc || { id: snap.docId, site: snap.site, freq: snap.freq, period: snap.period, dev: deviceId(), by: '', at: 0, rows: {} };
      doc.by = snap.by; doc.at = now;
      doc.rows[a.id] = { start: snap.start, at: now, res: res, note: snap.note, photos: snap.photos, wo: snap.wo };
      return doc;
    }).then(function () {
      ui.by = snap.by; saveUi();
      // รูปที่บันทึกแล้ว: ปลดจากสถานะร่าง ให้ตัวส่งเอาไปส่งได้
      return Promise.all(Object.keys(keepPending).map(function (pid) {
        return idbUpdate(OUTBOX.db, 'q', pid, function (rec) { return rec ? Object.assign(rec, { draft: false }) : undefined; });
      })).then(function () { return Promise.all(snap.removed.map(queueDelete)); });
    }).then(function () {
      dropDraft(a.id, snap.freq, snap.period);
      return loadAllInsp();
    }).then(function (docs) {
      if (F) F.docs = docs;
      flushOutbox(); updatePending();
      return { ng: snap.items.filter(function (it) { return res[it.id] === 'ng'; }), snap: snap, res: res };
    });
  }
  function afterSave(r) {
    toast(T('saved'));
    var go = function () {
      if (batch && batch.i < batch.assets.length - 1) { batch.i++; loadBatchAsset(); }
      else $('dlgInsp').close();
    };
    if (r.ng.length && renderers.offerWo) renderers.offerWo(r, go); else go();
  }
  $('formInsp').addEventListener('submit', function (e) {
    e.preventDefault();
    saveInsp().then(function (r) { if (r) afterSave(r); }).catch(function (err) { $('inspMsg').textContent = (err && err.message) || T('saveFail'); });
  });

  /* ตรวจทั้งสถานที่: ไล่ฟอร์มทีละตัวที่ครบรอบ (รอบเดียวกัน) บันทึกลงใบตรวจรอบเดียวกัน */
  function loadBatchAsset() {
    var asset = assetById(batch.assets[batch.i]);
    if (!asset || !F) return;
    F.asset = asset; F.freq = batch.freq; F.plans = getPlans();
    loadForm(batch.period);
  }
  $('inspPrev').addEventListener('click', function () { if (batch && batch.i > 0) { saveDraft(); batch.i--; loadBatchAsset(); } });
  $('inspNext').addEventListener('click', function () {
    if (!batch) return;
    saveDraft();
    if (batch.i < batch.assets.length - 1) { batch.i++; loadBatchAsset(); } else $('dlgInsp').close();
  });
  function openBatch(siteId, freq) {
    return loadAllInsp().then(function (docs) {
      var items = C.dueList({ assets: getAssets().filter(function (a) { return a.site === siteId; }), plans: getPlans(), settings: getSettings(),
        done: C.doneIndex(docs), today: today(), ahead: 0 }).filter(function (x) { return x.plan.freq === freq && x.state !== 'upcoming'; });
      if (!items.length) { toast(T('noneDue'), 'err'); return; }
      var per = items.map(function (x) { return x.period; }).sort()[0];
      var ids = items.filter(function (x) { return x.period === per; }).map(function (x) { return x.asset.id; });
      return openInsp(ids[0], freq, per, { assets: ids, i: 0, freq: freq, period: per });
    });
  }

  /* ── ส่วนในมุมมองอุปกรณ์: รอบที่ครบ/ค้าง + ผลตรวจล่าสุด ── */
  viewSections.push(function (a) {
    var plans = getPlans(), freqs = planFreqsOf(a, plans), settings = getSettings();
    if (!freqs.length) return '';
    return loadAllInsp().then(function (docs) {
      var done = C.doneIndex(docs), t = today();
      var rows = freqs.map(function (f) {
        var plan = planOf(a.type, f, plans), opts = periodOptions(a, plan, settings, done), per = defaultPeriod(opts, f);
        var st = C.status(a, plan, per, done, t);
        var late = st === 'overdue';
        return jobRow('data-act="insp" data-freq="' + f + '" data-period="' + esc(per) + '"', T('pmOf', { f: fl(f) }), esc(periodLabel(f, per)), stateLabel(st), late ? 'err' : '');
      }).join('');
      return '<section class="card" data-sec="insp"><div class="list">' + rows + '</div></section>';
    });
  });
  renderers.viewAction = function (act, b, a) {
    if (act === 'insp' && a) openInsp(a.id, b.getAttribute('data-freq'), b.getAttribute('data-period'));
  };
  window.addEventListener('load', function () { flushOutbox(); updatePending(); });

  /* ══════════ แท็บปฏิทิน PM + compliance ══════════ */
  var calMonth = today().slice(0, 7);
  var calToken = 0;

  function stateBadge(st, daysLate) {
    return '<span class="badge ' + (STATE_BADGE[st] || '') + '">' + stateLabel(st) + (st === 'overdue' && daysLate ? ' ' + T('daysN', { n: num(daysLate) }) : '') + '</span>';
  }
  function calRow(x, sn) {
    var meta = [fl(x.plan.freq), periodLabel(x.plan.freq, x.period)].filter(Boolean).join(' · ');
    return '<div class="list-row" data-aid="' + esc(x.asset.id) + '" data-freq="' + x.plan.freq + '" data-period="' + esc(x.period) + '">' +
      '<div class="grow"><div class="title">' + esc(x.asset.code) + ' · ' + esc(x.asset.name) + '</div><div class="meta">' + esc(meta) + '</div>' +
      '<div class="badges">' + stateBadge(x.state, x.daysLate) + '</div></div></div>';
  }
  var GID = { overdue: 'เลยกำหนด', due: 'ถึงกำหนด', week: 'ภายใน 7 วัน', month: 'ทั้งเดือน' }; // data-group = รหัสตายตัว (ไม่เปลี่ยนตามภาษา)
  var GTITLE = { overdue: 'grpOverdue', due: 'grpDue', week: 'grpWeek', month: 'grpMonth' };
  function calGroup(gk, items, sites, open, badgeCls) {
    var title = T(GTITLE[gk]);
    if (!items.length) return '';
    var bySite = {}, order = [];
    items.forEach(function (x) { if (!bySite[x.asset.site]) { bySite[x.asset.site] = []; order.push(x.asset.site); } bySite[x.asset.site].push(x); });
    order.sort(function (a, b) { return siteName(a, sites) < siteName(b, sites) ? -1 : 1; });
    return '<section class="card" data-group="' + esc(GID[gk]) + '"><div class="card-head"><h2>' + esc(title) + '</h2><span class="badge ' + (badgeCls || '') + '">' + num(items.length) + '</span></div>' +
      order.map(function (sid) {
        var list = bySite[sid];
        return '<details class="disclosure"' + (open && list.length <= 20 ? ' open' : '') + ' style="margin-top:8px"><summary>' + esc(siteName(sid, sites) || '—') + ' <span class="badge">' + num(list.length) + '</span></summary>' +
          '<div class="disclosure-body"><div class="list">' + list.map(calRow).join('') + '</div></div></details>';
      }).join('') + '</section>';
  }
  function monthItems(assets, plans, settings, done, month) {
    var from = month + '-01', to = C.ymd(new Date(+month.slice(0, 4), +month.slice(5, 7), 0)), t = today(), out = [], byType = {};
    plans.forEach(function (p) { (byType[p.type] = byType[p.type] || []).push(p); });
    assets.forEach(function (a) {
      if (a.status === 'retired') return;
      (byType[a.type] || []).forEach(function (plan) {
        if (plan.freq === 'Daily' || plan.freq === 'Weekly') return; // รายวัน/สัปดาห์: ดูที่กลุ่ม "ถึงกำหนด"
        C.periods(a, plan, settings, from, to).forEach(function (p) {
          var st = C.status(a, plan, p, done, t);
          out.push({ asset: a, plan: plan, period: p, window: C.window(plan.freq, p), state: st, daysLate: st === 'overdue' ? C.daysBetween(C.window(plan.freq, p).end, t) : 0 });
        });
      });
    });
    out.sort(function (x, y) { return x.asset.code < y.asset.code ? -1 : x.asset.code > y.asset.code ? 1 : C.FREQS.indexOf(x.plan.freq) - C.FREQS.indexOf(y.plan.freq); });
    return out;
  }
  function pct(n, d) { return d ? Math.round(n * 1000 / d) / 10 + '%' : '—'; }

  function renderCalendar() {
    var token = ++calToken;
    var assets = getAssets(), plans = getPlans(), settings = getSettings(), sites = getSites();
    $('cMonth').value = calMonth;
    var freqs = C.FREQS.filter(function (f) { return plans.some(function (p) { return p.freq === f; }); });
    var bs = $('cSite').value, bf = $('cFreq').value;
    $('cSite').innerHTML = sites.map(function (s) { return opt(s.id, s.name, s.id === bs); }).join('');
    $('cFreq').innerHTML = freqs.map(function (f) { return opt(f, fl(f), f === bf); }).join('');
    $('cBatch').disabled = !sites.length || !freqs.length;
    if (!assets.length || !plans.length) {
      $('cKpi').innerHTML = '';
      $('cBody').innerHTML = '<div class="empty">' + icon('calendar-clock') + '<p class="empty-title">' + esc(assets.length ? T('noPlans') : T('noAssets')) + '</p></div>';
      $('cCompBody').innerHTML = '';
      return;
    }
    loadAllInsp().then(function (docs) {
      if (token !== calToken) return;
      var done = C.doneIndex(docs), t = today();
      var due = C.dueList({ assets: assets, plans: plans, settings: settings, done: done, today: t, ahead: 7 });
      var g = { overdue: [], due: [], upcoming: [] };
      due.forEach(function (x) { g[x.state].push(x); });
      var mi = monthItems(assets, plans, settings, done, calMonth);
      var yr = C.addMonths(t.slice(0, 7), -11) + '-01';
      var comp = C.compliance({ assets: assets, plans: plans, settings: settings, done: done, from: yr, to: C.ymd(new Date(+t.slice(0, 4), +t.slice(5, 7), 0)), today: t }); // นับตามเดือนที่ช่วงรอบจบ → ถึงสิ้นเดือนนี้
      var tot = comp.reduce(function (a, c) { a.due += c.due; a.onTime += c.onTime; a.late += c.late; a.missed += c.missed; return a; }, { due: 0, onTime: 0, late: 0, missed: 0 });
      $('cKpi').innerHTML =
        '<div class="kpi"><div class="kpi-label">' + esc(T('kpiOnTime')) + '</div><div class="kpi-value" data-k="ontime">' + pct(tot.onTime, tot.due) + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + esc(T('kpiLate')) + '</div><div class="kpi-value" data-k="late">' + pct(tot.late, tot.due) + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + esc(T('kpiMissed')) + '</div><div class="kpi-value dn" data-k="missed">' + pct(tot.missed, tot.due) + '</div></div>' +
        '<div class="kpi"><div class="kpi-label">' + esc(T('kpiDue')) + '</div><div class="kpi-value" data-k="due">' + num(tot.due) + '</div></div>';
      $('cBody').innerHTML = calGroup('overdue', g.overdue, sites, true, 'err') + calGroup('due', g.due, sites, true, 'accent') +
        calGroup('week', g.upcoming, sites, false, '') + calGroup('month', mi, sites, false, '') ||
        '<div class="empty">' + icon('circle-check') + '<p class="empty-title">' + esc(T('noPending')) + '</p></div>';
      // compliance รายเดือน (รวมทุกสถานที่/ความถี่)
      var byM = {};
      comp.forEach(function (c) { var m = byM[c.month] || (byM[c.month] = { due: 0, onTime: 0, late: 0, missed: 0 }); m.due += c.due; m.onTime += c.onTime; m.late += c.late; m.missed += c.missed; });
      $('cCompBody').innerHTML = Object.keys(byM).length
        ? '<div class="table-wrap"><table class="table right"><thead><tr><th>' + esc(T('thMonth')) + '</th><th>' + esc(T('thDue')) + '</th><th>' + esc(T('thOnTime')) + '</th><th>' + esc(T('thLate')) + '</th><th>' + esc(T('thMissed')) + '</th></tr></thead><tbody>' +
          Object.keys(byM).sort().map(function (m) {
            var x = byM[m];
            return '<tr><td>' + esc(periodLabel('M1', m)) + '</td><td>' + num(x.due) + '</td><td>' + num(x.onTime) + ' (' + pct(x.onTime, x.due) + ')</td><td>' + num(x.late) + '</td><td>' + num(x.missed) + '</td></tr>';
          }).join('') + '</tbody></table></div>'
        : '<div class="empty"><p>' + esc(T('noCycles')) + '</p></div>';
    });
  }
  renderers.calendar = renderCalendar;
  $('cMonth').addEventListener('change', function () { if (this.value) { calMonth = this.value; renderCalendar(); } });
  $('cBody').addEventListener('click', function (e) {
    var row = e.target.closest('.list-row[data-aid]');
    if (row) openInsp(row.getAttribute('data-aid'), row.getAttribute('data-freq'), row.getAttribute('data-period'));
  });
  $('cBatch').addEventListener('click', function () { if ($('cSite').value && $('cFreq').value) openBatch($('cSite').value, $('cFreq').value); });

  /* ── ป้ายงานค้างในรายการอุปกรณ์ (เลยกำหนด/ถึงกำหนด + ใบสั่งงานที่เปิดอยู่) ── */
  renderers.afterAssets = function (rows) {
    if (!rows.length) return;
    var token = ++badgeToken;
    Promise.all([loadAllInsp(), renderers.openWoCounts ? renderers.openWoCounts() : Promise.resolve({})]).then(function (r) {
      if (token !== badgeToken) return;
      var due = C.dueList({ assets: rows, plans: getPlans(), settings: getSettings(), done: C.doneIndex(r[0]), today: today(), ahead: 0 }), by = {};
      due.forEach(function (x) { var b = by[x.asset.id] || (by[x.asset.id] = { overdue: 0, due: 0 }); if (x.state === 'overdue') b.overdue++; else if (x.state === 'due') b.due++; });
      rows.forEach(function (a) {
        var el = document.querySelector('[data-badge="' + cssId(a.id) + '"]');
        if (!el) return;
        var b = by[a.id] || { overdue: 0, due: 0 }, wo = r[1][a.id] || 0, parts = [];
        if (b.overdue) parts.push('<span class="badge err">' + esc(T('overdueN', { n: b.overdue })) + '</span>');
        if (b.due) parts.push('<span class="badge accent">' + esc(T('dueN', { n: b.due })) + '</span>');
        if (wo) parts.push('<span class="badge warn">' + esc(T('woN', { n: wo })) + '</span>');
        if (parts.length) el.outerHTML = '<span data-badge="' + esc(a.id) + '" style="display:contents">' + parts.join('') + '</span>';
      });
    });
  };
  var badgeToken = 0;

  /* ══════════ แท็บใบสั่งงาน ══════════
     wo = header สร้างครั้งเดียว ไม่แก้อีก · woev = event ต่อท้ายอย่างเดียว (แต่ละเครื่องเขียนแต่ของตัวเอง) · สถานะปัจจุบัน = MntCalc.foldWo */
  var WO_KEYS = { open: 'wsOpen', progress: 'wsProgress', parts: 'wsParts', done: 'wsDone', cancel: 'wsCancel' };
  function woStatus(k) { return WO_KEYS[k] ? T(WO_KEYS[k]) : k; }
  var PRIO_KEYS = { high: 'prioHigh', normal: 'prioNormal', low: 'prioLow' };
  var woFilter = { status: 'active', site: '', prio: '' };
  var woToken = 0;

  function loadFolded() {
    return loadWos().then(function (r) {
      var by = {};
      r.events.forEach(function (e) { (by[e.wo] = by[e.wo] || []).push(e); });
      return r.wos.map(function (w) { return C.foldWo(w, by[w.id] || []); });
    });
  }
  renderers.openWoCounts = function () {
    return loadFolded().then(function (list) {
      var m = {};
      list.forEach(function (f) { if (C.needsWork(f)) m[f.asset] = (m[f.asset] || 0) + 1; });
      return m;
    }).catch(function () { return {}; });
  };
  function durText(ms) { var m = Math.max(1, Math.round(Math.abs(ms) / 60000)); return m < 60 ? T('minN', { n: m }) : T('hoursUnit', { n: num(m / 60, 1) }); }
  function slaNow(f) { return C.slaState(f, getSettings().sla, Date.now()); }
  function dayText(ms) { return OME_I18N.date(new Date(ms), { day: 'numeric', month: 'short' }); }
  function jobRow(attrs, title, metaHtml, end, tone) { // แถวงานแบบเดียวทั้งหน้า: ชื่อ / ที่ไหน / เหลือเท่าไร
    return '<div class="list-row" role="button" tabindex="0" ' + attrs + '><div class="grow"><div class="title">' + esc(title) + '</div><div class="meta">' + metaHtml + '</div></div>' +
      (end ? '<div class="end tx' + (tone ? ' is-' + tone : '') + '">' + esc(end) + '</div>' : '') + '</div>';
  }
  function slaTone(x, paused) { return x.late ? 'err' : !paused && x.left < x.limit / 4 ? 'warn' : ''; }
  function woEnd(f) { // [ข้อความท้ายแถว, สี]
    if (f.status === 'done') return f.fixType === 'temp' ? [T('tempJobs'), 'warn'] : [woStatus('done'), ''];
    if (f.status === 'cancel') return [woStatus('cancel'), ''];
    var s = slaNow(f), n = s && s.next;
    if (n && !s.paused) return [T(n.late ? 'over' : 'left', { t: durText(n.left) }), slaTone(n)];
    var d = Math.floor((Date.now() - f.reportedAt) / 86400000);
    return [woStatus(f.status) + (d > 0 ? ' ' + T('daysN', { n: d }) : ''), ''];
  }
  function woMeta(f, assets) {
    var a = assets[f.asset];
    return (f.priority === 'high' && f.status !== 'done' ? '<span class="is-err">' + esc(T('prioHigh')) + '</span> · ' : '') + esc([a ? a.code : '?', siteName(f.site)].filter(Boolean).join(' · '));
  }
  function woRow(f, assets) { var e = woEnd(f); return jobRow('data-wid="' + esc(f.id) + '"', f.symptom || '—', woMeta(f, assets), e[0], e[1]); }
  function renderWo() {
    var token = ++woToken, assets = {}, sites = getSites();
    getAssets().forEach(function (a) { assets[a.id] = a; });
    $('wfStatus').innerHTML = [['active', T('woActive')], ['', T('woAll')], ['open', T('wsOpen')], ['progress', T('wsProgress')], ['parts', T('wsParts')], ['done', T('wsDone')], ['cancel', T('wsCancel')]]
      .map(function (o) { return opt(o[0], o[1], woFilter.status === o[0]); }).join('');
    $('wfSite').innerHTML = opt('', T('allSites'), !woFilter.site) + sites.map(function (s) { return opt(s.id, s.name, woFilter.site === s.id); }).join('');
    $('wfPrio').innerHTML = opt('', T('allLevels'), !woFilter.prio) + ['high', 'normal', 'low'].map(function (p) { return opt(p, T(PRIO_KEYS[p]), woFilter.prio === p); }).join('');
    loadFolded().then(function (list) {
      if (token !== woToken) return;
      var rows = list.filter(function (f) {
        if (woFilter.status === 'active' ? !C.needsWork(f) : woFilter.status && f.status !== woFilter.status) return false;
        if (woFilter.site && f.site !== woFilter.site) return false;
        if (woFilter.prio && f.priority !== woFilter.prio) return false;
        return true;
      });
      rows = woFilter.status === 'active' ? C.sortWo(rows, getSettings().sla, Date.now()) : rows.sort(function (a, b) { return b.reportedAt - a.reportedAt; });
      $('wList').innerHTML = !list.length ? '<div class="empty">' + icon('wrench') + '<p class="empty-title">' + esc(T('noWos')) + '</p></div>'
        : !rows.length ? '<div class="empty">' + icon('circle-check') + '<p>' + esc(T('noWosFilter')) + '</p></div>'
        : '<section class="card"><div class="list">' + rows.map(function (f) { return woRow(f, assets); }).join('') + '</div></section>';
    });
  }
  renderers.wo = renderWo;
  [['wfStatus', 'status'], ['wfSite', 'site'], ['wfPrio', 'prio']].forEach(function (p) {
    $(p[0]).addEventListener('change', function () { woFilter[p[1]] = this.value; renderWo(); });
  });
  $('wList').addEventListener('click', function (e) {
    var row = e.target.closest('[data-wid]');
    if (row) openWo(row.getAttribute('data-wid'));
  });

  /* ══════════ วันนี้: รายการเดียว — งานซ่อม (ใกล้หมด SLA ก่อน) → PM เลยกำหนด/ถึงกำหนด (รวมเป็นรอบต่อสถานที่) → ซ่อมชั่วคราว → PM 7 วันข้างหน้า
     งานแรกเป็นการ์ดพร้อมปุ่มขั้นถัดไป ══════════ */
  var TODAY_MAX = 8, todayToken = 0, todayAll = false, pmGroups = [];
  function groupPm(due) {
    var by = {}, out = [];
    due.forEach(function (x) {
      if (x.state === 'upcoming' && (x.plan.freq === 'Daily' || x.plan.freq === 'Weekly')) return;
      var k = [x.asset.site, x.plan.freq, x.state].join('|'); // dueList เรียงเก่าก่อน → รอบแรก = รอบที่ต้องตรวจก่อน
      if (!by[k]) out.push(by[k] = { site: x.asset.site, freq: x.plan.freq, period: x.period, state: x.state, daysLate: x.daysLate, window: x.window, assets: [], first: [] });
      if (by[k].assets.indexOf(x.asset) < 0) by[k].assets.push(x.asset);
      if (x.period === by[k].period) by[k].first.push(x.asset.id);
    });
    return out;
  }
  function pmEnd(g) {
    if (g.state === 'overdue') return [T('lateDays', { n: num(g.daysLate) }), 'err'];
    var d = g.state === 'upcoming' ? g.window.start : g.window.end;
    return [d === today() ? T('today') : g.state === 'upcoming' ? dayText(d + 'T00:00') : T('until', { d: dayText(d + 'T00:00') }), ''];
  }
  function openPmGroup(g) {
    var ids = g.first; // ใบตรวจ 1 ใบ = 1 รอบ: ตรวจรอบเก่าสุดก่อน รอบที่เหลือยังอยู่ในรายการ
    return openInsp(ids[0], g.freq, g.period, ids.length > 1 ? { assets: ids, i: 0, freq: g.freq, period: g.period } : null);
  }
  function renderToday() {
    var token = ++todayToken, assets = getAssets(), by = {};
    assets.forEach(function (a) { by[a.id] = a; });
    if (!assets.length) {
      $('tBody').innerHTML = '<div class="empty">' + icon('box') + '<p class="empty-title">' + esc(T('noAssets')) + '</p><button class="btn" type="button" data-tab="assets">' + icon('plus') + esc(T('addAsset')) + '</button></div>';
      return;
    }
    Promise.all([loadFolded(), loadAllInsp()]).then(function (r) {
      if (token !== todayToken) return;
      pmGroups = groupPm(C.dueList({ assets: assets, plans: getPlans(), settings: getSettings(), done: C.doneIndex(r[1]), today: today(), ahead: 7 }));
      var work = r[0].filter(C.needsWork), items = [];
      waits = C.waitList(r[0]);
      var addWo = function (f) { var e = woEnd(f), k = stepsOf(f)[0]; items.push({ kind: f.status === 'done' ? 'temp' : 'wo', attrs: 'data-wid="' + esc(f.id) + '"', title: f.symptom || '—', meta: woMeta(f, by), end: e, btn: 'data-quick="' + k + '"', label: T(STEP[k][0]) }); };
      var addPm = function (st) {
        pmGroups.forEach(function (g, i) {
          if (g.state !== st) return;
          items.push({ kind: st, attrs: 'data-pm="' + i + '"', title: T('pmOf', { f: fl(g.freq) }), end: pmEnd(g), btn: '', label: T('startPm'),
            meta: esc([g.assets.length > 1 ? T('nAssets', { n: num(g.assets.length) }) : g.assets[0].code, siteName(g.site)].filter(Boolean).join(' · ')) });
        });
      };
      C.sortWo(work.filter(function (f) { return f.status !== 'done'; }), getSettings().sla, Date.now()).forEach(addWo);
      waits.forEach(function (x, i) { // ของที่ถึง/เลยวันนัด · ที่เหลืออยู่ในจอ "ของที่รอ"
        if (x.p.due && x.p.due <= today()) items.push({ kind: 'wait', attrs: 'data-wait="' + i + '"', title: partTitle(x.p), meta: waitMeta(x, by), end: partEnd(x.p), btn: 'data-got', label: T('got') });
      });
      addPm('overdue'); addPm('due');
      work.filter(function (f) { return f.status === 'done'; }).forEach(addWo);
      addPm('upcoming');
      var now = items.length && items[0].kind !== 'upcoming' && items[0].kind !== 'temp' ? items.shift() : null, rest = todayAll ? items : items.slice(0, TODAY_MAX);
      $('tBody').innerHTML = (now ? '<section class="card mnt-now" data-today="' + now.kind + '" ' + now.attrs + '><div><div class="t">' + esc(now.title) + '</div><div class="m">' + now.meta +
          (now.end[0] ? ' · <span class="' + (now.end[1] ? 'is-' + now.end[1] : '') + '">' + esc(now.end[0]) + '</span>' : '') + '</div></div><button class="btn" type="button" ' + now.btn + '>' + esc(now.label) + '</button></section>' : '') +
        (rest.length ? '<section class="card"><div class="list">' + rest.map(function (x) { return jobRow('data-today="' + x.kind + '" ' + x.attrs, x.title, x.meta, x.end[0], x.end[1]); }).join('') + '</div>' +
          (items.length > rest.length ? '<button class="btn ghost" type="button" id="tMore">' + esc(T('moreN', { n: num(items.length - rest.length) })) + '</button>' : '') + '</section>' : '') +
        (!now && !rest.length ? '<div class="empty">' + icon('circle-check') + '<p class="empty-title">' + esc(T('allClear')) + '</p></div>' : '') +
        '<div class="mnt-links"><button class="btn ghost" type="button" data-tab="calendar">' + icon('calendar-clock') + esc(T('calendar')) + '</button><button class="btn ghost" type="button" data-tab="wo">' + icon('wrench') + esc(T('wos')) + '</button>' +
          (waits.length ? '<button class="btn ghost" type="button" data-tab="wait">' + icon('package') + esc(T('waitsN', { n: num(waits.length) })) + '</button>' : '') + '</div>';
    });
  }
  renderers.today = renderToday;

  /* ══════════ ของที่รอ: สั่งซื้อ/ส่งซ่อมที่ยังไม่ได้ของ จากทุกใบงาน ══════════ */
  var waits = [], KIND = { use: ['kUse', 'atUse'], buy: ['kBuy', 'atBuy'], repair: ['kRepair', 'atRepair'] };
  function kindOf(p) { return KIND[p.kind] ? p.kind : 'use'; }
  function partTitle(p) { return p.name + (p.qty > 1 ? ' ×' + num(p.qty, 2) : ''); }
  function partEnd(p) { // [ข้อความท้ายแถว, สี]
    if (!C.partWaiting(p)) return [p.unitCost ? '฿' + num(p.qty * p.unitCost, 2) : '', ''];
    if (!p.due) return [T('waiting'), ''];
    var late = Math.round((new Date(today() + 'T00:00') - new Date(p.due + 'T00:00')) / 86400000);
    return late > 0 ? [T('lateDays', { n: num(late) }), 'err'] : [late ? T('until', { d: dayText(p.due + 'T00:00') }) : T('today'), late ? '' : 'warn'];
  }
  function waitMeta(x, by) { return esc([T(KIND[kindOf(x.p)][0]), x.p.vendor || (by[x.f.asset] || {}).code].filter(Boolean).join(' · ')); }
  renderers.wait = function () {
    var by = {};
    getAssets().forEach(function (a) { by[a.id] = a; });
    loadFolded().then(function (list) {
      waits = C.waitList(list);
      $('qBody').innerHTML = waits.length ? '<section class="card"><div class="list">' + waits.map(function (x, i) { var e = partEnd(x.p); return jobRow('data-wait="' + i + '"', partTitle(x.p), waitMeta(x, by), e[0], e[1]); }).join('') + '</div></section>'
        : '<div class="empty">' + icon('package') + '<p class="empty-title">' + esc(T('noWaits')) + '</p></div>';
    });
  };
  function openWait(el, got) {
    var x = waits[+el.getAttribute('data-wait')], ref = { wo: x.f.id, id: x.p.id, i: x.i };
    if (got) savePart(ref, Object.assign({}, x.p, { gotAt: today() }), 'got').catch(function (err) { toast((err && err.message) || T('saveFail'), 'err'); });
    else openPart(ref, x.p, x.f);
  }
  $('qBody').addEventListener('click', function (e) { var w = e.target.closest('[data-wait]'); if (w) openWait(w); });
  $('tNew').addEventListener('click', function () { openWoNew(inAsset() ? assetById(assetViewId()) : null); });
  $('tBody').addEventListener('click', function (e) {
    var q = e.target.closest('[data-quick]'), w = e.target.closest('[data-wid]'), p = e.target.closest('[data-pm]');
    if (e.target.closest('#tMore')) { todayAll = true; renderToday(); } else if (w) openWo(w.getAttribute('data-wid'), q && q.getAttribute('data-quick'));
    else if (e.target.closest('[data-wait]')) openWait(e.target.closest('[data-wait]'), !!e.target.closest('[data-got]'));
    else if (p) openPmGroup(pmGroups[+p.getAttribute('data-pm')]);
  });
  setInterval(function () { // เวลา SLA เดินต่อแม้ไม่มีใครแตะหน้า
    if (document.visibilityState === 'visible' && (ui.tab === 'today' || ui.tab === 'wo') && !inAsset() && !anyDialogOpen()) renderers[ui.tab]();
  }, 60000);

  /* ── แจ้งซ่อม / สร้างจากข้อที่ไม่ผ่าน ── */
  var woNew = null; // { offer: {…}|null, done: fn }
  function fillAssetList() {
    $('woAssetList').innerHTML = getAssets().filter(function (a) { return a.status !== 'retired'; }).map(function (a) { return '<option value="' + esc(a.code) + '">' + esc(a.name) + '</option>'; }).join('');
  }
  function setPrio(p) {
    woNew.prio = p;
    $('wnPrio').innerHTML = ['high', 'normal', 'low'].map(function (k) {
      return '<button type="button" data-prio="' + k + '" aria-pressed="' + (k === p) + '">' + esc(T(PRIO_KEYS[k])) + '</button>';
    }).join('');
  }
  $('wnPrio').addEventListener('click', function (e) { var b = e.target.closest('[data-prio]'); if (b) setPrio(b.getAttribute('data-prio')); });
  function openWoNew(asset, opts) {
    opts = opts || {};
    woNew = { offer: opts.offer || null, done: opts.done || null, photos: [] };
    fillAssetList(); drawPhotos($('wnPhotos'), woNew.photos); $('wnCam').hidden = !filesAvailable(); $('wnScan').hidden = !!opts.offer;
    $('woNewTitle').textContent = opts.offer ? T('woFromFail') : T('reportFault');
    $('wnAsset').value = asset ? asset.code : ''; $('wnAsset').disabled = !!opts.offer;
    $('wnKind').value = 'cm'; setPrio('normal'); $('wnMore').open = false;
    woNew.at = msToLocal(Date.now()); $('wnAt').value = woNew.at;
    $('wnSymptom').value = opts.symptom || '';
    $('wnBy').value = getSettings().inspector || ui.by || '';
    $('wnSkip').hidden = !opts.offer; $('wnMsg').textContent = '';
    $('dlgWoNew').showModal();
  }
  renderers.offerWo = function (r, go) {
    var a = r.snap.asset;
    openWoNew(a, { symptom: r.ng.map(function (it) { return it.text; }).join('; '),
      offer: { year: r.snap.year, docId: r.snap.docId, items: r.ng.map(function (it) { return it.id; }), assetId: a.id }, done: go });
  };
  function closeWoNew(skipped) {
    var d = woNew && woNew.done;
    if (woNew) dropPhotos(woNew.photos);
    woNew = null;
    if ($('dlgWoNew').open) $('dlgWoNew').close();
    renderCurrent();
    if (d) d();
  }
  $('wnScan').addEventListener('click', function () { openScan(function (a) { $('wnAsset').value = a.code; $('wnSymptom').focus(); }); });
  $('wnCam').addEventListener('click', function () { $('wnFile').click(); });
  $('wnFile').addEventListener('change', function () {
    if (woNew) stagePhotos(this, woNew.photos, $('wnPhotos'), $('wnMsg'), 'wo_' + $('wnAsset').value.trim());
  });
  $('wnPhotos').addEventListener('click', function (e) { if (woNew) rmPhoto(e, woNew.photos, $('wnPhotos')); });
  $('wnCancel').addEventListener('click', function () { closeWoNew(); });
  $('wnSkip').addEventListener('click', function () { closeWoNew(true); });
  $('dlgWoNew').addEventListener('cancel', function (e) { e.preventDefault(); closeWoNew(); });
  $('formWoNew').addEventListener('submit', function (e) {
    e.preventDefault();
    var code = $('wnAsset').value.trim(), a = getAssets().filter(function (x) { return norm(x.code) === norm(code); })[0];
    if (!a) { $('wnMsg').textContent = T('woAssetNotFound'); return; }
    var symptom = $('wnSymptom').value.trim();
    if (!symptom) { $('wnMsg').textContent = T('symptomReq'); return; }
    var now = Date.now(), offer = woNew && woNew.offer;
    var at = $('wnAt').value && $('wnAt').value !== woNew.at ? localToMs($('wnAt').value) : now; // ไม่ได้แก้ = เวลาจริงตอนกด
    if (at > now) { $('wnMore').open = true; $('wnMsg').textContent = T('futureTime'); return; }
    var wo = { id: C.uid('w'), no: C.woNo($('wnKind').value, at), kind: $('wnKind').value, asset: a.id, site: a.site, reportedAt: at, reportedBy: $('wnBy').value.trim(),
      symptom: symptom, priority: woNew.prio, fromInsp: offer ? { year: offer.year, id: offer.docId, items: offer.items } : null, dev: deviceId(), createdAt: now };
    idbPut('tanot-mnt', 'wo', wo).then(function () {
      if (!offer) return;
      // เก็บ id ใบงานกลับในแถวของใบตรวจ
      return idbUpdate(inspDbName(offer.year), 'insp', offer.docId, function (doc) {
        if (!doc || !doc.rows[offer.assetId]) return undefined;
        doc.rows[offer.assetId].wo = wo.id;
        return doc;
      });
    }).then(function () { // รูปตอนแจ้ง = event แรกของใบงาน
      if (!woNew || !woNew.photos.length) return;
      return putEvent(wo.id, {}, '', woNew.photos).then(function () { woNew.photos = []; flushOutbox(); updatePending(); });
    }).then(function () {
      toast(T('woCreated', { no: wo.no }));
      closeWoNew();
    }).catch(function (err) { $('wnMsg').textContent = (err && err.message) || T('createFail'); });
  });

  /* ── รายละเอียด/แก้ไขใบสั่งงาน: บันทึก = 1 event ที่มีเฉพาะช่องที่เปลี่ยน ── */
  var W = null; // { wo, f, parts, photos, … } ใบที่เปิดอยู่
  /* รูปที่ยังไม่บันทึก: อยู่ใน outbox แบบร่าง (draft กันตัวส่งหยิบไปก่อน) จนได้ id ของ event ตอน putEvent */
  function dropPhotos(list) { list.forEach(function (p) { if (p.pending) idbDelete(OUTBOX.db, 'q', p.pending).catch(function () {}); }); }
  function drawPhotos(el, list) {
    el.innerHTML = list.map(function (p, i) { return evPhotoHtml(p).replace('</span>', '<button class="x" type="button" data-rmph="' + i + '" aria-label="' + esc(T('rmPhoto')) + '">×</button></span>'); }).join('');
  }
  function rmPhoto(e, list, el) {
    var rm = e.target.closest('[data-rmph]');
    if (rm) { dropPhotos(list.splice(+rm.getAttribute('data-rmph'), 1)); drawPhotos(el, list); }
  }
  function stagePhotos(input, list, el, msg, name) {
    var files = Array.prototype.slice.call(input.files || []);
    input.value = '';
    return files.reduce(function (chain, f) {
      return chain.then(function () { return shrinkImage(f); }).then(function (blob) {
        return addToOutbox(blob, name + '_' + Date.now() + '.jpg', { db: 'tanot-mnt', store: 'woev', id: '' }, true);
      }).then(function (rec) { list.push({ item: null, pending: rec.id }); }).catch(function (err) { msg.textContent = (err && err.message) || T('photoAddFail'); });
    }, Promise.resolve()).then(function () { drawPhotos(el, list); });
  }
  function putEvent(woId, set, note, photos, part) { // part = { act, kind, name, qty } บอกในไทม์ไลน์ว่าทำอะไรกับของชิ้นไหน
    var at = Date.now(), dev = deviceId(), ev = { id: woId + '|' + at.toString(36) + '|' + dev, wo: woId, at: at, dev: dev, set: set, note: note, photos: photos.slice() };
    if (part) ev.part = part;
    return Promise.all(ev.photos.filter(function (p) { return p.pending; }).map(function (p) {
      return idbUpdate(OUTBOX.db, 'q', p.pending, function (rec) { return rec ? Object.assign(rec, { owner: { db: 'tanot-mnt', store: 'woev', id: ev.id }, draft: false }) : undefined; });
    })).then(function () { return idbPut('tanot-mnt', 'woev', ev); }).then(function () { return ev; });
  }
  function msToLocal(ms) {
    if (!ms) return '';
    var d = new Date(ms), p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }
  function localToMs(s) { if (!s) return null; var t = new Date(s).getTime(); return isNaN(t) ? null : t; }
  function numField(id) { var v = $(id).value; return v === '' ? null : (isNaN(+v) ? null : +v); }
  function openWo(id, step) { // step = กดขั้นถัดไปจากหน้าวันนี้: ลงเวลาเลยโดยไม่เปิดใบ (ปิดงานเปิดฟอร์มปิด)
    return loadWos().then(function (r) {
      var wo = r.wos.filter(function (x) { return x.id === id; })[0];
      if (!wo) return;
      var f = C.foldWo(wo, r.events), a = assetById(wo.asset);
      W = { wo: wo, f: f, asset: a, photos: [], events: r.events.filter(function (e) { return e.wo === id; }) };
      $('woNo').textContent = [wo.no, T('reportedAt', { t: dateTime(wo.reportedAt) }), wo.reportedBy].filter(Boolean).join(' · ');
      $('woStatus').innerHTML = Object.keys(WO_KEYS).map(function (k) { return opt(k, woStatus(k), f.status === k); }).join('');
      $('woPrio').value = f.priority; $('woAssignee').value = f.assignee || ''; $('woSymptom').value = f.symptom || '';
      $('woPlanFinish').value = f.planFinish || ''; $('woArrive').value = msToLocal(f.arriveAt); $('woStart').value = msToLocal(f.startAt); $('woEnd').value = msToLocal(f.endAt);
      $('woDown').value = f.downtimeH != null ? f.downtimeH : '';
      $('woFailure').value = f.failureMode || ''; $('woCause').value = f.cause || ''; $('woAction').value = f.action || '';
      $('woLabor').value = f.laborCost || ''; $('woOther').value = f.otherCost || ''; $('woNote').value = ''; $('woMsg').textContent = '';
      $('woReason').value = f.slaReason || '';
      $('woReasonList').innerHTML = ['rsAccess', 'rsParts', 'rsApprove', 'rsBusy'].map(function (k) { return '<option value="' + esc(T(k)) + '">'; }).join('');
      W.fixType = f.fixType; W.closing = false; W.dirty = false;
      $('woCam').hidden = !filesAvailable();
      panel('woPartsBox', f.parts.length > 0); panel('woMore', false);
      renderParts(); drawPhotos($('woPhotos'), W.photos); renderTimeline(); renderWoHead();
      if (step === 'close' || step === 'perm') { W.direct = true; doStep(step); } else if (step) { doStep(step); return; }
      if (!$('dlgWo').open) $('dlgWo').showModal();
      $('dlgWo').querySelector('.dialog-body').scrollTop = 0;
    });
  }
  function panel(id, open) {
    $(id).hidden = !open;
    document.querySelector('[data-panel="' + id + '"]').setAttribute('aria-expanded', String(open));
  }
  $('dlgWo').querySelector('.mnt-tools').addEventListener('click', function (e) {
    var b = e.target.closest('[data-panel]');
    if (!b) return;
    var id = b.getAttribute('data-panel'), open = $(id).hidden;
    panel(id, open);
    if (open) $(id).scrollIntoView({ block: 'nearest' });
  });

  /* ── ขั้นถัดไปของงาน: กดครั้งเดียว = ลงเวลา + เปลี่ยนสถานะ + บันทึก (ใช้ทางบันทึกเดียวกับฟอร์ม เวลาแก้ได้ใน "เพิ่มเติม") ── */
  function stepsOf(f) { // ตัวแรก = ปุ่มหลัก
    if (f.status === 'open') return [f.arriveAt ? 'start' : 'arrive', 'close'];
    if (f.status === 'progress') return ['close', 'parts'];
    if (f.status === 'parts') return ['resume', 'close'];
    return f.status === 'done' && f.fixType === 'temp' ? ['perm'] : [];
  }
  var STEP = { arrive: ['stArrive'], start: ['stStart'], close: ['stClose'], parts: ['stParts'], resume: ['stResume'], perm: ['stPerm'] };
  function slaFull(k, x) { return T(k + (x.late ? 'Over' : x.done ? 'Ok' : 'Left'), { t: durText(x.left) }); } // k = 'resp' | 'fix'
  function renderWoHead() { // หัว + ช่องที่แสดงตามจังหวะของงาน + ปุ่มท้าย
    var f = W.f, s = slaNow(f), n = s && s.next, x = n || (s && (s.fix || s.respond)), wrap = W.closing || f.status === 'done', by = {};
    if (W.asset) by[f.asset] = W.asset;
    $('woTitle').textContent = W.closing ? T(f.status === 'done' ? 'stPerm' : 'stClose') : f.symptom || W.wo.no;
    $('woSub').textContent = W.closing ? f.symptom : '';
    $('woMeta').innerHTML = woMeta(f, by) + (x && !s.paused ? ' · <span class="' + (slaTone(x, s.paused) ? 'is-' + slaTone(x, s.paused) : '') + '">' + esc(slaFull(x === s.respond ? 'resp' : 'fix', x)) + '</span>' : '') + (s && s.paused ? ' · ' + esc(T('slaPaused')) : '');
    $('woFix').hidden = $('woDone').hidden = !wrap; $('woNoteBox').hidden = $('woTimeline').hidden = W.closing;
    $('woLate').hidden = !f.slaReason && !(s && ((s.respond && s.respond.late) || (s.fix && s.fix.late)));
    $('woFix').innerHTML = [['perm', 'fixPerm'], ['temp', 'fixTemp']].map(function (o) { return '<button type="button" data-fix="' + o[0] + '" aria-pressed="' + (W.fixType === o[0]) + '">' + esc(T(o[1])) + '</button>'; }).join('');
    renderWoFoot();
  }
  function renderWoFoot() { // ไม่เกิน 2 ปุ่ม: แก้ช่องอยู่ = บันทึก + ขั้นถัดไป · ไม่ได้แก้ = ขั้นรอง + ขั้นถัดไป
    var steps = W.closing ? [] : stepsOf(W.f), btn = function (k, main) { return k ? '<button class="btn' + (main ? ' primary' : '') + '" type="button" data-step="' + k + '">' + esc(T(STEP[k][0])) + '</button>' : ''; };
    $('woSteps').innerHTML = (W.dirty ? '' : btn(steps[1])) + btn(steps[0], true);
    $('woSave').hidden = steps.length > 0 && !W.dirty;
    $('woSave').className = 'btn' + (steps.length ? '' : ' primary');
    $('woSave').style.order = steps.length ? -1 : 0;
    $('woSave').textContent = W.closing ? T(W.f.status === 'done' ? 'stPerm' : 'stClose') : T('save');
  }
  function setDirty() { if (W && !W.dirty) { W.dirty = true; renderWoFoot(); } }
  $('formWo').addEventListener('input', setDirty);
  $('formWo').addEventListener('change', setDirty);
  $('woFix').addEventListener('click', function (e) { var b = e.target.closest('[data-fix]'); if (b) { W.fixType = b.getAttribute('data-fix'); setDirty(); renderWoHead(); } });
  function startClosing() { // ยังไม่บันทึกจนกดปุ่มท้ายกล่อง
    panel('woMore', false); $('dlgWo').querySelector('.dialog-body').scrollTop = 0;
    W.closing = true;
    if (W.f.status === 'done' || !W.fixType) W.fixType = 'perm';
    if (W.f.status !== 'done') {
      if (!$('woEnd').value) $('woEnd').value = msToLocal(Date.now());
      if ($('woDown').value === '') { // แนะนำ downtime = เสร็จ − แจ้ง (ชม.) แก้ได้
        var end = localToMs($('woEnd').value);
        if (end) $('woDown').value = Math.max(0, Math.round((end - W.wo.reportedAt) / 360000) / 10);
      }
    }
    renderWoHead();
  }
  function doStep(k) {
    var now = msToLocal(Date.now());
    if (k === 'close' || k === 'perm') { $('woStatus').value = 'done'; startClosing(); return; }
    if ((k === 'arrive' || k === 'start') && !$('woArrive').value) $('woArrive').value = now;
    if (k === 'start' && !$('woStart').value) $('woStart').value = now;
    if (k !== 'arrive') $('woStatus').value = k === 'parts' ? 'parts' : 'progress';
    saveWo(true);
  }
  $('woSteps').addEventListener('click', function (e) {
    var b = e.target.closest('[data-step]');
    if (b && !W.busy) doStep(b.getAttribute('data-step'));
  });
  function renderParts() {
    var f = W.f, total = C.partsCost(f.parts, false) + C.partsCost(f.parts, true);
    $('woParts').innerHTML = f.parts.length ? '<div class="list">' + f.parts.map(function (p, i) {
      var e = partEnd(p);
      return jobRow('data-i="' + i + '"', partTitle(p), esc([T(KIND[kindOf(p)][0]), p.vendor || (p.at ? dayText(p.at + 'T00:00') : '')].filter(Boolean).join(' · ')), e[0], e[1]);
    }).join('') + '</div>' : '';
    $('woMat').textContent = total && f.parts.length > 1 ? T('partsCost', { v: num(total, 2) }) : '';
  }
  $('woPartAdd').addEventListener('click', function (e) { var b = e.target.closest('[data-kind]'); if (b) openPart({ wo: W.wo.id }, { kind: b.getAttribute('data-kind'), qty: 1, at: today() }, W.f); });
  $('woParts').addEventListener('click', function (e) {
    var row = e.target.closest('[data-i]'), i = row && +row.getAttribute('data-i');
    if (row) openPart({ wo: W.wo.id, id: W.f.parts[i].id, i: i }, W.f.parts[i], W.f);
  });

  /* ── ของหนึ่งชิ้น (เบิก/สั่งซื้อ/ส่งซ่อม): บันทึกทันทีเป็น 1 event ไม่รอปุ่มบันทึกของใบงาน และไม่แตะช่องที่พิมพ์ค้างในใบ ── */
  var P = null; // { ref: { wo, id, i } (ไม่มี i = ของใหม่), p, hist }
  function openPart(ref, p, f) {
    P = { ref: ref, p: p, hist: {} };
    var k = kindOf(p), old = ref.i != null, wait = old && C.partWaiting(p), a = assetById(f.asset);
    $('ptTitle').textContent = T(KIND[k][0]); $('ptAtLabel').textContent = T(KIND[k][1]);
    $('ptMeta').textContent = [f.symptom, a && a.code].filter(Boolean).join(' · ');
    $('ptName').value = p.name || ''; $('ptQty').value = p.qty != null ? p.qty : 1; $('ptCost').value = p.unitCost || ''; $('ptVendor').value = p.vendor || '';
    $('ptAt').value = p.at || ''; $('ptDue').value = p.due || ''; $('ptGotAt').value = p.gotAt || ''; $('ptMsg').textContent = '';
    $('ptVendorBox').hidden = $('ptDueBox').hidden = k === 'use'; $('ptGotAtBox').hidden = !p.gotAt; $('ptDel').hidden = !old;
    $('ptGot').hidden = !wait; $('ptSave').className = 'btn' + (wait ? '' : ' primary');
    loadFolded().then(function (list) { // ชื่อ/ร้านที่เคยใช้ + ราคาล่าสุดของชื่อนั้น
      if (!P || P.ref !== ref) return;
      var vendors = {};
      list.sort(function (x, y) { return x.updatedAt - y.updatedAt; }).forEach(function (w) { w.parts.forEach(function (x) { P.hist[x.name] = x; if (x.vendor) vendors[x.vendor] = 1; }); });
      var opts = function (o) { return Object.keys(o).map(function (v) { return '<option value="' + esc(v) + '">'; }).join(''); };
      $('ptNames').innerHTML = opts(P.hist); $('ptVendors').innerHTML = opts(vendors);
    });
    $('dlgPart').showModal();
    if (!old) $('ptName').focus();
  }
  $('ptName').addEventListener('change', function () {
    var h = P && P.hist[this.value.trim()];
    if (h && h.unitCost && !$('ptCost').value) $('ptCost').value = h.unitCost;
    if (h && h.vendor && !$('ptVendor').value) $('ptVendor').value = h.vendor;
  });
  function readPart() { // ค่าจากฟอร์ม หรือ null (แสดงข้อความแล้ว)
    var k = kindOf(P.p), p = Object.assign({}, P.p, { name: $('ptName').value.trim(), qty: numField('ptQty') || 0, unitCost: numField('ptCost') || 0, at: $('ptAt').value });
    if (k === 'use') delete p.kind; else { p.vendor = $('ptVendor').value.trim(); p.due = $('ptDue').value; p.gotAt = $('ptGotAt').value; }
    var bad = !p.name ? 'needName' : !(p.qty > 0) ? 'needQty' : p.at && ((p.due && p.due < p.at) || (p.gotAt && p.gotAt < p.at)) ? 'dateOrder' : '';
    $('ptMsg').textContent = bad ? T(bad) : '';
    return bad ? null : p;
  }
  /* อ่านใบล่าสุดก่อนเขียนเสมอ (อีกเครื่องอาจเพิ่มของไปแล้ว) · สถานะใบตามของ: มีของที่รอ = รออะไหล่ (SLA หยุดนับตามค่าตั้ง) · ได้ครบ = ทำต่อ */
  function savePart(ref, p, act) {
    return loadWos().then(function (r) {
      var wo = r.wos.filter(function (x) { return x.id === ref.wo; })[0], f = C.foldWo(wo, r.events), parts = f.parts.slice(), i = -1, set = { parts: parts };
      if (act === 'add') parts.push(Object.assign({ id: Date.now().toString(36) + deviceId() }, p));
      else {
        parts.forEach(function (x, n) { if (ref.id ? x.id === ref.id : n === ref.i && !x.id) i = n; });
        if (i < 0) throw new Error(T('partGone'));
        if (act === 'del') parts.splice(i, 1); else parts[i] = p;
      }
      var closing = W && W.wo.id === ref.wo && W.closing;
      if (!closing && act === 'add' && C.partWaiting(p) && (f.status === 'open' || f.status === 'progress')) set.status = 'parts';
      if (!closing && f.status === 'parts' && (act === 'got' || (act === 'del' && C.partWaiting(f.parts[i]))) && !parts.some(C.partWaiting)) set.status = 'progress';
      return putEvent(ref.wo, set, '', [], { act: act, kind: kindOf(p), name: p.name, qty: p.qty });
    }).then(function (ev) {
      if (!W || W.wo.id !== ref.wo) { toast(T('saved')); if (!anyDialogOpen()) renderCurrent(); return; }
      var n = C.foldWo(W.wo, W.events.concat(ev)); // ใส่เฉพาะช่องที่ event นี้เปลี่ยน — ช่องอื่นในฟอร์มเทียบกับค่าเดิมต่อได้
      W.events.push(ev); W.f.parts = n.parts; W.f.timeline = n.timeline;
      if (ev.set.status) { W.f.status = ev.set.status; $('woStatus').value = ev.set.status; }
      renderParts(); renderTimeline(); renderWoHead();
    });
  }
  function commitPart(p, act) {
    if (!p || P.busy) return;
    P.busy = true;
    savePart(P.ref, p, act).then(function () { $('dlgPart').close(); }).catch(function (err) { P.busy = false; $('ptMsg').textContent = (err && err.message) || T('saveFail'); });
  }
  $('formPart').addEventListener('submit', function (e) { e.preventDefault(); commitPart(readPart(), P.ref.i == null ? 'add' : 'edit'); });
  $('ptGot').addEventListener('click', function () { $('ptGotAt').value = today(); var p = readPart(); if (!p) $('ptGotAt').value = ''; commitPart(p, 'got'); });
  $('ptDel').addEventListener('click', function () { tanotConfirmDelete(P.p.name).then(function (ok) { if (ok && P) commitPart(P.p, 'del'); }); });
  $('ptCancel').addEventListener('click', function () { $('dlgPart').close(); });
  $('dlgPart').addEventListener('close', function () { P = null; if (!W) renderCurrent(); });
  $('woStatus').addEventListener('change', function () {
    if (this.value === 'done' && W.f.status !== 'done') startClosing();
    else if (W.closing) { W.closing = false; W.fixType = W.f.fixType; $('woEnd').value = msToLocal(W.f.endAt); $('woDown').value = W.f.downtimeH != null ? W.f.downtimeH : ''; renderWoHead(); }
  });
  function evPhotoHtml(p) {
    var src = p.pending ? thumbUrls[p.pending] : (p.id && filesAvailable() && navigator.onLine !== false ? '/api/files?id=' + encodeURIComponent(p.id) : '');
    return '<span class="insp-ph' + (p.pending ? ' pend' : '') + '">' + (src ? '<img alt="" src="' + esc(src) + '">' : icon('image')) + '</span>';
  }
  function renderTimeline() {
    var evs = W.events.slice().sort(function (a, b) { return b.at - a.at; });
    $('woTimeline').innerHTML = evs.length ? '<div class="list">' + evs.map(function (e) {
      var set = e.set || {}, bits = [];
      if (set.status) bits.push(T('tlStatus', { s: woStatus(set.status) }));
      if (set.arriveAt) bits.push(T('arriveAt') + ' ' + dateTime(set.arriveAt));
      if (set.fixType) bits.push(T('fixType') + ': ' + T(set.fixType === 'temp' ? 'fixTemp' : 'fixPerm'));
      if (set.slaReason) bits.push(T('slaReason') + ': ' + set.slaReason);
      if (set.assignee) bits.push(T('tlAssignee', { a: set.assignee }));
      if (e.part) bits.push([T(e.part.act === 'got' ? 'got' : e.part.act === 'del' ? 'del' : KIND[kindOf(e.part)][0]), partTitle(e.part)].join(' '));
      else if (set.parts) bits.push(T('tlParts', { n: set.parts.length }));
      return '<div class="list-row"><div class="grow"><div class="title">' + esc(dateTime(e.at)) + '</div>' +
        '<div class="meta" style="white-space:normal">' + esc([bits.join(' · '), e.note].filter(Boolean).join(' — ') || T((e.photos || []).length ? 'attachPhoto' : 'tlEdited')) + '</div>' +
        ((e.photos || []).length ? '<div class="insp-photos" style="margin-top:4px">' + e.photos.map(evPhotoHtml).join('') + '</div>' : '') + '</div></div>';
    }).join('') + '</div>' : '';
  }
  $('woCam').addEventListener('click', function () { $('woFile').click(); });
  $('woPhotos').addEventListener('click', function (e) { if (W) rmPhoto(e, W.photos, $('woPhotos')); });
  $('woFile').addEventListener('change', function () {
    if (W) stagePhotos(this, W.photos, $('woPhotos'), $('woMsg'), (W.asset ? W.asset.code : 'wo') + '_' + W.wo.no).then(setDirty);
  });
  $('woClose').addEventListener('click', function () { // ระหว่างปิดงาน = กลับไปใบงาน (ถ้ามาจากหน้าวันนี้ = กลับหน้าวันนี้)
    if (W.closing && !W.direct) { dropPhotos(W.photos); openWo(W.wo.id); } else $('dlgWo').close();
  });
  $('dlgWo').addEventListener('close', function () { if (W) dropPhotos(W.photos); W = null; renderCurrent(); });
  $('formWo').addEventListener('submit', function (e) { e.preventDefault(); if (!W.busy) saveWo(false); });
  function saveWo(stay) { // stay = ปุ่มขั้นถัดไป: บันทึกแล้วเปิดใบเดิมต่อ
    var f = W.f, set = {}, nv = {
      status: $('woStatus').value, priority: $('woPrio').value, assignee: $('woAssignee').value.trim(), symptom: $('woSymptom').value.trim(),
      planFinish: $('woPlanFinish').value, arriveAt: localToMs($('woArrive').value), slaReason: $('woReason').value.trim(), fixType: W.fixType,
      startAt: localToMs($('woStart').value), endAt: localToMs($('woEnd').value), downtimeH: numField('woDown'),
      failureMode: $('woFailure').value.trim(), cause: $('woCause').value.trim(), action: $('woAction').value.trim(),
      laborCost: numField('woLabor') || 0, otherCost: numField('woOther') || 0
    };
    Object.keys(nv).forEach(function (k) {
      var cur = f[k], v = nv[k];
      if (JSON.stringify(cur == null ? '' : cur) !== JSON.stringify(v == null ? '' : v)) set[k] = v;
    });
    var times = [Math.floor(W.wo.reportedAt / 60000) * 60000, nv.arriveAt, nv.startAt, nv.endAt].filter(function (t) { return t != null; });
    if (('arriveAt' in set || 'startAt' in set || 'endAt' in set) && times.some(function (t, i) { return i && t < times[i - 1]; })) { panel('woMore', true); fail(T('timeOrder')); return; }
    var note = $('woNote').value.trim(), photos = W.photos.slice();
    if (!Object.keys(set).length && !note && !photos.length) { fail(T('noChange')); return; }
    W.busy = true;
    var id = W.wo.id;
    putEvent(id, set, note, photos).then(function () {
      W.photos = []; // ส่งต่อให้ตัวส่งแล้ว — ปิดกล่องไม่ต้องลบ
      toast(T('saved'));
      flushOutbox(); updatePending();
      if (!$('dlgWo').open) { W = null; renderCurrent(); } else if (stay) return openWo(id); else $('dlgWo').close();
    }).catch(function (err) { if (W) W.busy = false; fail((err && err.message) || T('saveFail')); });
  }
  function fail(m) { // กดจากหน้าวันนี้ = ไม่มีกล่องให้แสดงข้อความ
    if ($('dlgWo').open) $('woMsg').textContent = m; else { toast(m, 'err'); W = null; }
  }

  /* ── ส่วนในมุมมองอุปกรณ์: ใบงานที่ยังเปิด + แจ้งซ่อม ── */
  viewSections.push(function (a) {
    return loadFolded().then(function (list) {
      var by = {}, mine = list.filter(function (f) { return f.asset === a.id; }), open = C.sortWo(mine.filter(C.needsWork), getSettings().sla, Date.now());
      by[a.id] = a;
      var act = function (h) { return h.replace('data-wid', 'data-act="wo-open" data-wid'); };
      return loadAllInsp().then(function (docs) { // ประวัติ = งานที่จบแล้ว + ผลตรวจ เรียงใหม่ → เก่า
        var hist = mine.filter(function (f) { return !C.needsWork(f); }).map(function (f) {
          var at = f.endAt || f.updatedAt;
          return { at: at, h: jobRow('data-act="wo-open" data-wid="' + esc(f.id) + '"', f.symptom || '—', esc(f.action || f.cause || woStatus(f.status)), dayText(at)) };
        });
        docs.forEach(function (d) {
          var row = d.rows && d.rows[a.id];
          if (!row) return;
          var ng = Object.keys(row.res || {}).filter(function (k) { return row.res[k] === 'ng'; }).length;
          hist.push({ at: row.at, h: jobRow('data-act="insp" data-hist data-freq="' + d.freq + '" data-period="' + esc(d.period) + '"', T('pmOf', { f: fl(d.freq) }), ng ? '<span class="is-err">' + esc(T('failN', { n: ng })) + '</span>' : esc(T('allPass')), dayText(row.at)) });
        });
        hist.sort(function (x, y) { return y.at - x.at; });
        return (open.length ? '<section class="card" data-sec="wo"><div class="list">' + open.map(function (f) { return act(woRow(f, by)); }).join('') + '</div></section>' : '') +
          (hist.length ? '<section class="card" data-sec="hist"><div class="card-head"><h2>' + esc(T('history')) + '</h2></div><div class="list">' + hist.slice(0, 20).map(function (x) { return x.h; }).join('') + '</div></section>' : '');
      });
    }).catch(function () { return ''; });
  });
  var prevViewAction = renderers.viewAction;
  renderers.viewAction = function (act, b, a) {
    if (act === 'wo-open') openWo(b.getAttribute('data-wid'));
    else if (prevViewAction) prevViewAction(act, b, a);
  };

  /* ══════════ แท็บนำเข้า/ส่งออก ══════════
     นำเข้า = อ่านไฟล์ input ของ est-cost ที่ผู้ใช้เลือก (อ่านอย่างเดียว ไม่แก้ไฟล์ ไม่แตะ tool/est-cost) · ส่งออก = ชีต WorkOrders ฯลฯ (7.2)
     SheetJS โหลดแบบ lazy จาก CDN เดียวกับ report-dashboard (ใช้แคชร่วม) เฉพาะที่นี่ — ส่วนที่ต้องใช้ออฟไลน์ (QR) ไม่พึ่ง CDN */
  var XLSX_URL = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; // SheetJS (Apache-2.0)
  var xlsxPromise = null;
  function loadXlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (!xlsxPromise) {
      xlsxPromise = new Promise(function (resolve, reject) {
        var el = document.createElement('script');
        el.src = XLSX_URL;
        el.onload = function () { window.XLSX ? resolve(window.XLSX) : reject(new Error('SheetJS')); };
        el.onerror = function () { xlsxPromise = null; reject(new Error('offline')); };
        document.head.appendChild(el);
      });
    }
    return xlsxPromise;
  }
  function needNet() { return T('needNet'); }

  var io = { sheets: null, overwrite: {}, name: '' };
  function snapshotExisting() { return JSON.parse(JSON.stringify({ sites: getSites(), assets: getAssets(), plans: getPlans() })); }
  function computeImport() {
    var ex = snapshotExisting();
    ex.plans.forEach(function (p) { if (io.overwrite[p.id]) p.edited = false; });
    return C.fromEstCost(io.sheets, ex);
  }
  var WARN_RES = [[/^ไม่มีชีต ROUTE — พิกัดสถานที่ว่าง$/, 'w_noRoute', []], [/^แถวอุปกรณ์ "([\s\S]*)" ไม่มี code — ข้าม$/, 'w_noCode', ['x']],
    [/^ไม่มีชีต PM_ACTIVITY — รายการตรวจข้อเดียวต่อแผน$/, 'w_noActivity', []], [/^PM_ACTIVITY: ความถี่ "([\s\S]*)" ของ ([\s\S]*) ไม่รู้จัก — ข้าม$/, 'w_badFreq', ['f', 'c']],
    [/^PM_PLAN: code "([\s\S]*)" ไม่มีใน EQUIPMENT$/, 'w_planNoEquip', ['c']], [/^ไม่มีชีต PM_PLAN$/, 'w_noPlanSheet', []], [/^EQUIPMENT: code "([\s\S]*)" ไม่มีแผนใน PM_PLAN$/, 'w_equipNoPlan', ['c']]];
  function warnText(w) { // คำเตือนจาก MntCalc.fromEstCost เป็นไทยล้วน (known-answer test ผูกไว้) — แปลตามแบบที่หน้านี้แสดง
    for (var i = 0; i < WARN_RES.length; i++) {
      var m = WARN_RES[i][0].exec(w);
      if (m) { var v = {}; WARN_RES[i][2].forEach(function (k, j) { v[k] = m[j + 1]; }); return T(WARN_RES[i][1], v); }
    }
    return w;
  }
  function renderIoPreview() {
    var box = $('ioPreview');
    if (!io.sheets) { box.innerHTML = ''; $('ioGo').disabled = true; return; }
    var r = computeImport(), a = r.report.added, u = r.report.updated;
    var skipped = r.report.skipped.concat(Object.keys(io.overwrite).filter(function (k) { return io.overwrite[k]; }));
    skipped = skipped.filter(function (v, i) { return skipped.indexOf(v) === i; });
    var b = function (label, n, cls) { return '<span class="badge ' + (cls || '') + '">' + esc(label) + ' ' + num(n) + '</span>'; };
    box.innerHTML = '<div class="row" style="flex-wrap:wrap;gap:6px" data-pv="counts">' +
      b(T('pvNewSites'), a.sites, a.sites ? 'ok' : '') + b(T('pvNewAssets'), a.assets, a.assets ? 'ok' : '') + b(T('pvNewPlans'), a.plans, a.plans ? 'ok' : '') +
      b(T('pvUpdated'), u.sites + u.assets + u.plans, u.sites + u.assets + u.plans ? 'info' : '') + b(T('missingFile'), r.report.missing, r.report.missing ? 'warn' : '') +
      b(T('pvSkipped'), r.report.skipped.length, r.report.skipped.length ? 'warn' : '') + '</div>' +
      (skipped.length ? '<div class="stack" style="margin-top:8px">' + skipped.map(function (id) {
        return '<label class="check" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-ow="' + esc(id) + '"' + (io.overwrite[id] ? ' checked' : '') + ' style="width:auto;height:auto"> ' + esc(T('overwritePlan', { id: id })) + '</label>';
      }).join('') + '</div>' : '') +
      (r.warnings.length ? '<div class="callout warn" style="margin-top:8px"><ul style="margin:0;padding-left:18px">' + r.warnings.map(function (w) { return '<li>' + esc(warnText(w)) + '</li>'; }).join('') + '</ul></div>' : '');
    $('ioGo').disabled = false;
  }
  $('ioFile').addEventListener('change', function () {
    var f = this.files && this.files[0];
    setMsg('ioMsg', ''); io.sheets = null; io.overwrite = {}; renderIoPreview();
    if (!f) return;
    loadXlsx().then(function (X) {
      return f.arrayBuffer().then(function (buf) {
        var wb = X.read(buf, { type: 'array' }), sheets = {};
        ['EQUIPMENT', 'PM_PLAN', 'PM_ACTIVITY', 'ROUTE', 'PROJECT'].forEach(function (n) {
          if (wb.Sheets[n]) sheets[n] = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: null });
        });
        if (!sheets.EQUIPMENT || !sheets.PM_PLAN) { setMsg('ioMsg', function () { return T('notEstCost'); }); return; }
        io.sheets = sheets; io.name = f.name;
        renderIoPreview();
      });
    }).catch(function (err) { setMsg('ioMsg', err && err.message === 'offline' ? function () { return needNet(); } : function () { return T('fileReadFail'); }); });
  });
  $('ioPreview').addEventListener('change', function (e) {
    var id = e.target.getAttribute('data-ow');
    if (id == null) return;
    io.overwrite[id] = e.target.checked;
    renderIoPreview();
  });
  $('ioGo').addEventListener('click', function () {
    if (!io.sheets) return;
    var existingIds = {};
    getAssets().forEach(function (a) { existingIds[a.id] = true; });
    var r = computeImport(); // คำนวณใหม่จากข้อมูลสดตอนกด (ไม่ใช้ผลพรีวิวที่อาจเก่า)
    // เดือนที่ครบรอบ: เฉพาะอุปกรณ์ใหม่
    var ph = C.assignPhases(r.assets, r.plans);
    r.assets.forEach(function (a) { if (!existingIds[a.id] && ph[a.id]) a.phase = Object.assign({}, a.phase, ph[a.id]); });
    writeList(K.sites, r.sites); writeList(K.assets, r.assets); writeList(K.plans, r.plans);
    var st = getSettings(), changed = false;
    if (!st.startMonth) { st.startMonth = today().slice(0, 7); changed = true; }
    if (!st.project && r.settingsPatch.project) { st.project = r.settingsPatch.project; changed = true; }
    if (!st.line && r.settingsPatch.line) { st.line = r.settingsPatch.line; changed = true; }
    if (changed) saveSettings(st);
    toast(T('imported', { a: r.report.added.assets, p: r.report.added.plans }));
    io.sheets = null; io.overwrite = {}; $('ioFile').value = '';
    renderIoPreview(); renderIoSettings();
  });

  /* ── ส่งออก ── */
  var exFreqs = C.PM_FREQS_DEFAULT.slice();
  function renderExFreqs() {
    $('exFreqs').innerHTML = C.FREQS.map(function (f) {
      return '<button type="button" data-f="' + f + '" aria-pressed="' + (exFreqs.indexOf(f) !== -1) + '">' + esc(fl(f)) + '</button>';
    }).join('');
  }
  $('exFreqs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-f]');
    if (!b) return;
    var f = b.getAttribute('data-f'), i = exFreqs.indexOf(f);
    if (i === -1) exFreqs.push(f); else exFreqs.splice(i, 1);
    renderExFreqs();
  });
  function fileSafe(s) { return String(s || '').replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, ''); }
  function buildReport(from, to, pmFreqs) {
    return Promise.all([loadAllInsp(), loadWos()]).then(function (r) {
      var docs = r[0].filter(function (d) { var w = C.window(d.freq, d.period); return w.end >= from && w.start <= to; });
      return C.reportRows({ assets: getAssets(), sites: getSites(), plans: getPlans(), settings: getSettings(), inspDocs: r[0], wos: r[1].wos, woEvents: r[1].events,
        from: from, to: to, pmFreqs: pmFreqs, today: today(), inspExport: docs });
    });
  }
  $('exGo').addEventListener('click', function () {
    var from = $('exFrom').value, to = $('exTo').value;
    setMsg('exMsg', '');
    if (!from || !to || to < from) { setMsg('exMsg', function () { return T('badRange'); }); return; }
    if (!exFreqs.length) { setMsg('exMsg', function () { return T('pickFreq'); }); return; }
    Promise.all([loadXlsx(), buildReport(from, to, exFreqs.slice())]).then(function (r) {
      var X = r[0], rep = r[1], wb = X.utils.book_new();
      [['WorkOrders', rep], ['Inspections', rep.inspections], ['Assets', rep.assets], ['Compliance', rep.compliance]].forEach(function (p) {
        var ws = X.utils.aoa_to_sheet([p[1].headers].concat(p[1].rows), { cellDates: true });
        Object.keys(ws).forEach(function (k) { if (k[0] !== '!' && ws[k].t === 'd') ws[k].z = 'yyyy-mm-dd hh:mm'; });
        X.utils.book_append_sheet(wb, ws, p[0]);
      });
      var st = getSettings();
      X.writeFile(wb, 'maintenance_' + (fileSafe(st.line || st.project) || 'all') + '_' + today() + '.xlsx');
      toast(T('exported'));
    }).catch(function (err) { setMsg('exMsg', err && err.message === 'offline' ? function () { return needNet(); } : (err && err.message) || function () { return T('exportFail'); }); });
  });

  $('exOpen').addEventListener('click', function () { // ส่งข้อมูลเข้า report-dashboard ผ่านทางเดียวกับอัปโหลดไฟล์ (report-dashboard.mntsrc.js)
    var from = $('exFrom').value, to = $('exTo').value;
    setMsg('exMsg', '');
    if (!from || !to || to < from) { setMsg('exMsg', function () { return T('badRange'); }); return; }
    location.href = 'report-dashboard.html?src=maintenance&from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(to);
  });

  /* ── ค่าตั้ง (tanot:mnt:settings) ── */
  function renderIoSettings() {
    var s = getSettings();
    if (document.activeElement !== $('stStart')) $('stStart').value = s.startMonth || '';
    if (document.activeElement !== $('stInspector')) $('stInspector').value = s.inspector || '';
    if (document.activeElement !== $('stProject')) $('stProject').value = s.project || '';
    if (document.activeElement !== $('stLine')) $('stLine').value = s.line || '';
    $('stLabel').innerHTML = [['3x8', '3 × 8'], ['2x5', '2 × 5']].map(function (o) {
      return '<button type="button" data-l="' + o[0] + '" aria-pressed="' + (s.labelSize === o[0]) + '">' + o[1] + '</button>';
    }).join('');
  }
  function setSetting(k, v) { var s = getSettings(); if (s[k] === v) return; s[k] = v; saveSettings(s); } // อ่านสด→แก้ช่องเดียว→เขียน
  var slaClock = '24';
  function renderSla() {
    var s = getSettings().sla || {}, act = document.activeElement;
    slaClock = s.clock || '24';
    ['high', 'normal', 'low'].forEach(function (k) {
      ['respond', 'fix'].forEach(function (f) { var el = $('sla_' + k + '_' + f), v = s[k] && s[k][f]; if (act !== el) el.value = v || ''; });
    });
    if (act !== $('slaFrom')) $('slaFrom').value = s.from || '08:00';
    if (act !== $('slaTo')) $('slaTo').value = s.to || '17:00';
    $('slaDays').innerHTML = [5, 6, 7].map(function (d) { return opt(d, T('d' + d), (s.days || 5) === d); }).join('');
    $('slaPause').checked = !!s.pauseParts;
    $('slaClock').innerHTML = [['24', 'clock24'], ['work', 'clockWork']].map(function (o) { return '<button type="button" data-c="' + o[0] + '" aria-pressed="' + (slaClock === o[0]) + '">' + esc(T(o[1])) + '</button>'; }).join('');
    $('slaWork').hidden = slaClock !== 'work';
  }
  function saveSla() {
    var o = { clock: slaClock, from: $('slaFrom').value, to: $('slaTo').value, days: +$('slaDays').value, pauseParts: $('slaPause').checked };
    ['high', 'normal', 'low'].forEach(function (k) {
      var n = function (f) { var v = numField('sla_' + k + '_' + f); return v > 0 ? v : null; };
      o[k] = { respond: n('respond'), fix: n('fix') };
    });
    $('slaMsg').textContent = slaClock === 'work' && !(o.from && o.to && o.to > o.from) ? T('badRange') : '';
    if (!$('slaMsg').textContent) setSetting('sla', o);
  }
  $('ioSla').addEventListener('change', saveSla);
  $('slaClock').addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (b) { slaClock = b.getAttribute('data-c'); saveSla(); renderSla(); } });
  $('stStart').addEventListener('change', function () { setSetting('startMonth', this.value); });
  $('stInspector').addEventListener('change', function () { setSetting('inspector', this.value.trim()); });
  $('stProject').addEventListener('change', function () { setSetting('project', this.value.trim()); });
  $('stLine').addEventListener('change', function () { setSetting('line', this.value.trim()); });
  $('stLabel').addEventListener('click', function (e) {
    var b = e.target.closest('[data-l]');
    if (b) { setSetting('labelSize', b.getAttribute('data-l')); renderIoSettings(); }
  });
  renderers.io = function () {
    var t = today();
    if (!$('exFrom').value) $('exFrom').value = t.slice(0, 4) + '-01-01';
    if (!$('exTo').value) $('exTo').value = t;
    renderExFreqs(); renderIoSettings(); renderSla(); renderIoPreview();
  };

  /* ── เริ่มต้น ── */
  function setOffline() { $('offBadge').hidden = navigator.onLine !== false; }
  window.addEventListener('online', setOffline);
  window.addEventListener('offline', setOffline);
  setOffline();
  deviceId();

  function refresh() { if (!anyDialogOpen()) renderCurrent(); }
  if (TD && TD.onChange) TD.onChange(refresh);
  window.addEventListener('storage', function (e) { if (e.key && e.key.indexOf('tanot:mnt:') === 0) refresh(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') refresh(); });

  window.OME_PAGE_LIVE_LANG = true; // สลับภาษาสด: ข้อความสถิตแปลโดย i18n.js (data-i18n) · ที่เหลือวาดใหม่ที่นี่ (กล่องที่เปิดอยู่ไม่วาดใหม่)
  OME_LANG.onChange(function () { updatePending(); refresh(); });

  route();

  window.__mnt = { // ให้เทสต์ใช้ (ไม่ใช่ API ของหน้า)
    deviceId: deviceId, idbAll: idbAll, idbGet: idbGet, idbPut: idbPut, idbDelete: idbDelete, openDb: openDb, readList: readList, upsert: upsert,
    getSettings: getSettings, saveSettings: saveSettings, K: K, openInsp: openInsp, openBatch: openBatch, flushOutbox: flushOutbox, updatePending: updatePending, openWo: openWo
  };
})();
