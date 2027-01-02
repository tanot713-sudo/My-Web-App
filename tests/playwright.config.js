// @ts-check
const { defineConfig } = require('@playwright/test');
const path = require('path');

const PORT = 8123;
const ROOT = path.resolve(__dirname, '..');

module.exports = defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.js$/,
  timeout: 60000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  // ตัวตรวจธีม (theme-audit.spec.js) เขียนผลย่อยลง theme-report/parts → รวมเป็นรายงานตอนจบ (ไม่มีผลกับ spec อื่น)
  globalSetup: './theme-report-setup.js',
  globalTeardown: './theme-report.js',
  // baseline อยู่ใน tests/__screenshots__ (commit เข้า repo) — ชื่อไฟล์ไม่ผูกกับ OS เพราะ CI/เครื่องเจ้าของใช้ Linux Chromium เหมือนกัน
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  use: {
    baseURL: `http://localhost:${PORT}`,
    serviceWorkers: 'block',
    // Chromium ตัวเต็ม (new headless) ทั้งในเครื่องและบน CI — chromium-headless-shell ที่เป็นค่าเริ่มต้นวาดตัวอักษรไทยต่างกันเล็กน้อยจน baseline ไม่ตรง
    channel: 'chromium',
    timezoneId: 'Asia/Bangkok',
    locale: 'en-US',
  },
  webServer: [
    {
      command: `python3 -m http.server ${PORT}`,
      cwd: ROOT,
      url: `http://localhost:${PORT}/index.html`,
      reuseExistingServer: !process.env.CI,
    },
    {
      // sync.spec.js: static + /api/sync ตัวจริงบน SQLite (node:sqlite)
      command: 'node --no-warnings sync-server.mjs 8124',
      cwd: __dirname,
      url: 'http://localhost:8124/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // migrate.spec.js ใช้เซิร์ฟเวอร์แยก — ถ้าใช้ฐานข้อมูลเดียวกับ sync.spec.js ที่รันขนานกัน ข้อมูลของอีกไฟล์จะโผล่มาในตารางตรวจ
      command: 'node --no-warnings sync-server.mjs 8125',
      cwd: __dirname,
      url: 'http://localhost:8125/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // ai.spec.js: /api/ai/* + /api/asr ตัวจริงบน SQLite กับ Workers AI ตัวหลอก — แยกพอร์ตเพราะทดสอบนับโควตา/แคชในฐานข้อมูลเดียวกัน
      command: 'node --no-warnings sync-server.mjs 8126',
      cwd: __dirname,
      url: 'http://localhost:8126/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // insurance.spec.js: /api/files ตัวจริงบน R2 ตัวหลอก + D1 (SQLite) — แยกพอร์ตเพราะมี /__reset ที่ล้าง R2 ทั้งก้อน
      command: 'node --no-warnings sync-server.mjs 8127',
      cwd: __dirname,
      url: 'http://localhost:8127/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // learn.spec.js: XP กลางซิงก์ 2 เครื่องผ่าน /api/sync ตัวจริง — แยกพอร์ตเพราะต้อง /__reset โดยไม่ชนกับ sync.spec.js ที่รันขนานกัน
      command: 'node --no-warnings sync-server.mjs 8128',
      cwd: __dirname,
      url: 'http://localhost:8128/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // maintenance.spec.js: ซิงก์ 2 เครื่อง + /api/files (R2 ตัวหลอก) ของบันทึกงานบำรุงรักษา — แยกพอร์ตเพราะมี /__reset
      command: 'node --no-warnings sync-server.mjs 8129',
      cwd: __dirname,
      url: 'http://localhost:8129/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // push.spec.js: /api/push/* + scheduler (functions/_lib/scheduler.js) + บริการ push ตัวหลอก /__pushsink — แยกพอร์ตเพราะมี /__reset
      command: 'node --no-warnings sync-server.mjs 8130',
      cwd: __dirname,
      url: 'http://localhost:8130/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // health.spec.js: สุขภาพ — ซิงก์ 2 เครื่อง + /api/files (ns health) + /api/push/reminders ตัวจริง — แยกพอร์ตเพราะมี /__reset
      command: 'node --no-warnings sync-server.mjs 8131',
      cwd: __dirname,
      url: 'http://localhost:8131/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // receipts.spec.js: คลังใบเสร็จ — /api/files (ns receipts) + /api/push/reminders ตัวจริง + ซิงก์ 2 เครื่อง — แยกพอร์ตเพราะมี /__reset
      command: 'node --no-warnings sync-server.mjs 8132',
      cwd: __dirname,
      url: 'http://localhost:8132/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // compare.spec.js: ใบเสนอราคา — /api/files (ns compare) + ซิงก์ 2 เครื่อง — แยกพอร์ตเพราะมี /__reset
      command: 'node --no-warnings sync-server.mjs 8133',
      cwd: __dirname,
      url: 'http://localhost:8133/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // slides.spec.js: งาน PowerPoint — /api/files (ns slides) + ซิงก์ 2 เครื่อง — แยกพอร์ตเพราะมี /__reset
      command: 'node --no-warnings sync-server.mjs 8134',
      cwd: __dirname,
      url: 'http://localhost:8134/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // cooking-plan.spec.js: ทำอาหาร stage 2 — /api/files (ns recipes) + ซิงก์ 2 เครื่อง (ติ๊กรายการซื้อของ) — แยกพอร์ตเพราะมี /__reset
      command: 'node --no-warnings sync-server.mjs 8135',
      cwd: __dirname,
      url: 'http://localhost:8135/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // car.spec.js: บันทึกรถ — /api/files (ns car) + /api/push/reminders ตัวจริง + ซิงก์ 2 เครื่อง — แยกพอร์ตเพราะมี /__reset
      command: 'node --no-warnings sync-server.mjs 8136',
      cwd: __dirname,
      url: 'http://localhost:8136/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // books.spec.js: หนังสือ — Open Library ปลอม + การ์ดเข้า review.html + ซิงก์ 2 เครื่อง — แยกพอร์ตเพราะมี /__reset
      command: 'node --no-warnings sync-server.mjs 8137',
      cwd: __dirname,
      url: 'http://localhost:8137/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // invest.spec.js: ยุบรวมหน้าลงทุน — ซิงก์ 2 เครื่อง (snapshot มูลค่าสินทรัพย์/สมุดเทรด) — แยกพอร์ตเพราะมี /__reset
      command: 'node --no-warnings sync-server.mjs 8138',
      cwd: __dirname,
      url: 'http://localhost:8138/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // image-gen.spec.js: /api/ai/image ตัวจริง + FLUX ตัวหลอก + R2 ตัวหลอก — แยกพอร์ตเพราะมี /__reset
      command: 'node --no-warnings sync-server.mjs 8139',
      cwd: __dirname,
      url: 'http://localhost:8139/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // ocr.spec.js: /api/ocr ตัวจริง (รหัส OCR_PIN + กันเดาใน D1) + Anthropic ตัวหลอก — แยกพอร์ตเพราะมี /__reset
      command: 'node --no-warnings sync-server.mjs 8140',
      cwd: __dirname,
      url: 'http://localhost:8140/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // asr.spec.js: /api/asr ตัวจริง (allowlist โมเดล, initial_prompt ตามโดเมน + จำกัดความยาว, quota → 429) กับ Workers AI ตัวหลอก — แยกพอร์ตเพราะนับโควตาในฐานข้อมูลเดียวกัน
      command: 'node --no-warnings sync-server.mjs 8141',
      cwd: __dirname,
      url: 'http://localhost:8141/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // session-layout.spec.js: /api/sync ตัวจริงหลังด่าน "Access" ตัวหลอกในสเปก (โฮสต์ *.pages.dev จำลอง) — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8142',
      cwd: __dirname,
      url: 'http://localhost:8142/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // languages-spell.spec.js: สมุดคำที่สะกดผิด (lang-practice:spell) ซิงก์ 2 เครื่อง — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8146',
      cwd: __dirname,
      url: 'http://localhost:8146/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // bg-custom.spec.js: ซิงก์ภาพพื้นหลังที่ผู้ใช้ตั้งเอง 2 เครื่อง (แถบ "โหลดใหม่" ต้องไม่เด้ง) — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8147',
      cwd: __dirname,
      url: 'http://localhost:8147/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // languages-packs.spec.js: ซิงก์ lang-practice:faces / srs ของการ์ดชุดคำที่ใช้บ่อย 2 เครื่อง — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8148',
      cwd: __dirname,
      url: 'http://localhost:8148/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // palette.spec.js: ซิงก์ 2 เครื่อง + /api/push/reminders ตัวจริง (scope custom) — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8145',
      cwd: __dirname,
      url: 'http://localhost:8145/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // languages-level.spec.js: วัดระดับ + แผนรายวัน (lang-practice:level|plan) ซิงก์ 2 เครื่อง — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8149',
      cwd: __dirname,
      url: 'http://localhost:8149/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // languages-pics.spec.js: /api/ai/image preset vocab ตัวจริง + R2/AI ปลอม + ซิงก์ tanot:lang:pics 2 เครื่อง — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8150',
      cwd: __dirname,
      url: 'http://localhost:8150/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // law-marks.spec.js: ไฮไลต์/คั่นหน้า/ตำแหน่งอ่านค้างของห้องเรียนกฎหมาย (tanot:law:marks|pos) ซิงก์ 2 เครื่อง — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8152',
      cwd: __dirname,
      url: 'http://localhost:8152/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // appointments.spec.js: นัดหมาย — /api/push/reminders ตัวจริง (scope appts) + ซิงก์ 2 เครื่อง — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8153',
      cwd: __dirname,
      url: 'http://localhost:8153/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // slides-pptx.spec.js: แยกจาก slides.spec.js (8134) เพราะ CI รันทุกไฟล์พร้อมกัน แล้ว /__reset ล้างข้อมูลของอีกไฟล์
      command: 'node --no-warnings sync-server.mjs 8154',
      cwd: __dirname,
      url: 'http://localhost:8154/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // bottom-nav.spec.js: ปุ่มของแถบเมนูล่าง (tanot:nav:tabs) ซิงก์ 2 เครื่อง — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8155',
      cwd: __dirname,
      url: 'http://localhost:8155/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // law-exam.spec.js: ข้อสอบจับเวลา + ลายมือคำตอบ ซิงก์ 2 เครื่อง — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8156',
      cwd: __dirname,
      url: 'http://localhost:8156/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // law-feedback.spec.js: ความเห็น AI ต่อข้อเขียนผ่าน /api/ai/summarize ตัวจริง + AI จำลอง + ซิงก์ 2 เครื่อง — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8157',
      cwd: __dirname,
      url: 'http://localhost:8157/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // eng-classroom.spec.js: บทเรียนวิศวกรรมใน R2 ns eng ผ่าน /api/files ตัวจริง — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8158',
      cwd: __dirname,
      url: 'http://localhost:8158/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // rpg.spec.js: เซฟเกม (tanot:rpg:save) ซิงก์ 2 เครื่อง — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8170',
      cwd: __dirname,
      url: 'http://localhost:8170/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // est-cost.spec.js: งานประเมินราคาซิงก์ 2 เครื่อง — แยกพอร์ตเพราะมี /__reset
      command: 'node --no-warnings sync-server.mjs 8171',
      cwd: __dirname,
      url: 'http://localhost:8171/index.html',
      reuseExistingServer: !process.env.CI,
    },
    {
      // business.spec.js: นำเข้าชุดเนื้อหาธุรกิจขึ้น R2 (files.js ตัวจริง) — แยกพอร์ตเพราะ /__reset
      command: 'node --no-warnings sync-server.mjs 8172',
      cwd: __dirname,
      url: 'http://localhost:8172/index.html',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
