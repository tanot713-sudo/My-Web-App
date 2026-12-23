/* ภาพปกของเกมใน games.html จากฉาก 3D ของเกมเอง: node tools/codespace/render-cover.mjs <url ของเว็บในเครื่อง เช่น http://localhost:8000>
   ได้ assets/games/codespace-bg.webp (ฐานติดไฟครบ ไม่มีหุ่น) + codespace-fg.webp (Bolt พื้นโปร่ง) 640×640
   และ bolt-happy/bolt-sad.webp 288×288 ใช้ในหน้าบทเรียน coding.html */
import fs from 'node:fs';
import { createRequire } from 'node:module';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(new URL('../../tests/', import.meta.url))('@playwright/test'); }
const b = await pw.chromium.launch(), page = await b.newPage({ viewport: { width: 640, height: 640 }, reducedMotion: 'reduce' });
await page.addInitScript(() => { window.CODESPACE_3D = true; });
await page.goto(process.argv[2] + '/codespace.html');
await page.waitForFunction(() => window.CodeSpaceStage && window.CodeSpaceStage.kind === '3d');
const out = await page.evaluate(async () => {
  const stage = window.CodeSpaceStage, host = document.createElement('div'); host.style.cssText = 'position:fixed;inset:0;z-index:99'; document.body.append(host);
  stage.mount(host, () => stage.base(Array(7).fill(true)));
  await new Promise((r) => setTimeout(r, 500));
  const { R, S, T, cam, bolt, render } = stage.parts, snap = () => { render(); return R.domElement.toDataURL('image/webp', .88).split(',')[1]; };
  R.setPixelRatio(1); R.setSize(640, 640, false);
  bolt.g.visible = false; cam.zoom = 1.5; cam.updateProjectionMatrix(); const bg = snap();
  bolt.g.visible = true; S.background = null; S.children.forEach((o) => { if (o !== bolt.g && !o.isLight) o.visible = false; });
  bolt.g.position.set(0, 0, 0); bolt.g.scale.setScalar(1); cam.zoom = 1; cam.fov = 30; cam.position.set(.35, 1.1, 3.1); cam.lookAt(0, .55, 0); cam.updateProjectionMatrix();
  const o = { 'codespace-bg': bg, 'codespace-fg': snap() }; cam.zoom = 1.12; cam.updateProjectionMatrix(); R.setSize(288, 288, false);
  for (const m of ['happy', 'sad', 'angry']) { stage.parts.face(m); bolt.arms.forEach((a) => { a.position.y = m === 'happy' ? .54 : .27; }); bolt.head.rotation.z = m === 'sad' ? -.2 : 0; o['bolt-' + m] = snap(); }
  return o;
});
for (const k in out) fs.writeFileSync(new URL(`../../assets/games/${k}.webp`, import.meta.url), Buffer.from(out[k], 'base64'));
await b.close();
