// ตัวช่วยของเทสต์หน้าเรียนกฎหมาย — หน้าข้างในของแท็บข้อสอบ/โน้ต (fxOpen) และเมนู ⋯ บนมือถือ
// แท็บข้อสอบ: เปิดแบบฝึกจากหน้ารวม (เปิดแบบอื่นค้างอยู่ = กลับก่อน)
const exm = async (page, m) => {
  const back = page.locator('[data-fxback]:visible');
  if (await back.count()) { await back.first().click(); await page.locator('#viewNotes:not([data-fx])').waitFor(); }
  await page.locator('#clExSeg [data-exm="' + m + '"]').click();
};
// ข้อสอบจำลอง: พัก/ส่ง/ยกเลิก อยู่ในเมนู ⋯
const mx = async (page, id) => { await page.locator('#clMockMore').click(); await page.locator('#' + id).click(); };
// หน้าอ่าน: ปุ่มบนแถบบน — จอมือถืออยู่ในเมนู ⋯
const tool = async (page, id) => {
  await page.locator('#lrMore, #' + id).filter({ visible: true }).first().waitFor();
  if (await page.locator('#' + id).isVisible()) return page.locator('#' + id).click();
  await page.locator('#lrMore').click();
  await page.locator('#lrMoreDlg [data-lrgo="' + id + '"]').click();
};
module.exports = { exm, mx, tool };
