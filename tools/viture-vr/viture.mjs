// โปรโตคอล USB HID ของแว่น VITURE — รูปแบบข้อมูลอ้างอิงจาก viture-webxr-extension (MIT, Brian Vogel / Filip Pejakovic)
export const VENDOR_ID = 0x35ca;

// คำสั่งเปิดเซนเซอร์: FF FE | CRC-16/CCITT-FALSE ของทุกไบต์ถัดไป | ความยาว | ว่าง 8 | คำสั่ง 0x15 | ลำดับ | 1 = เปิด | 03
export const IMU_ON = Uint8Array.of(0xff, 0xfe, 0x97, 0x57, 0x0e, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x15, 0, 1, 0, 1, 3);

// แพ็กเก็ตเซนเซอร์ (FF FC) → [หันซ้าย, เงย, เอียงซ้าย] เป็นองศา บวกตามแกน Y, X, Z ของ WebXR · แพ็กเก็ตอื่น = null
export function headAngles(report) {
  if (report.byteLength < 30 || report.getUint16(0) !== 0xfffc) return null;
  const [roll, pitch, yaw] = [18, 22, 26].map((at) => report.getFloat32(at));
  const angles = [yaw, -pitch, -roll];
  return angles.every((a) => Math.abs(a) <= 180) ? angles : null; // NaN ไม่ผ่านเงื่อนไขนี้ด้วย
}
