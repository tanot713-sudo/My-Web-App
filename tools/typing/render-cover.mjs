/* ภาพปกของเมืองแป้นพิมพ์ใน games.html จากฉาก 3D ของเกมเอง: node tools/typing/render-cover.mjs <url ของเว็บในเครื่อง เช่น http://localhost:8000>
   ได้ assets/games/typing-bg.webp (เมืองไฟติดครบ ไม่มีคน) + typing-fg.webp (คนขับรถไฟ แม่ครัว แมว พื้นโปร่ง) 640×640 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(new URL('../../tests/', import.meta.url))('@playwright/test'); }
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 640, height: 640 }, reducedMotion: 'reduce' });
await page.addInitScript(() => { window.TYPING_3D = true; });
await page.goto(process.argv[2] + '/typing.html');
await page.waitForFunction(() => window.TypingStage);
const out = await page.evaluate(async () => {
  const st = window.TypingStage, { R, S, T, cam, sc, render } = st.parts;
  [13, 13, 11, 10].forEach((n, r) => { for (let c = 0; c < n; c++) st.plot(r, c, '', 1 + (r * 5 + c * 7) % 3); }); st.aim(null); st.decor(['trees', 'flags', 'wheel', 'balloon']); st.go('town', []);
  await new Promise((r) => setTimeout(r, 800));
  const town = sc.town, [dr, chef, kit] = town.chars, snap = () => { render(); return R.domElement.toDataURL('image/webp', .88).split(',')[1]; }, view = (from, at, fov) => { cam.clearViewOffset(); cam.aspect = 1; cam.fov = fov; cam.position.set(...from); cam.lookAt(...at); cam.updateProjectionMatrix(); };
  R.setPixelRatio(1); R.setSize(640, 640, false);
  town.chars.forEach((p) => { p.visible = false; }); view([-5.5, 9.5, 13], [0, -.2, -1.6], 38); const bg = snap();
  S.background = null; R.setClearColor(0, 0); town.children.forEach((o) => { o.visible = town.chars.includes(o); });
  [[dr, -1.15, .3], [chef, 1.15, -.3], [kit, 0, 0]].forEach(([p, x, y]) => { p.position.set(x, 0, p === kit ? 1.3 : 0); p.rotation.y = y; p.scale.setScalar(p === kit ? 1.15 : 1.1); p.head.rotation.x = -.05; if (p.happy) p.happy(true); });
  view([0, 2, 11], [0, 1.45, 0], 21); return { 'typing-bg': bg, 'typing-fg': snap() };
});
for (const k in out) fs.writeFileSync(new URL(`../../assets/games/${k}.webp`, import.meta.url), Buffer.from(out[k], 'base64'));
await b.close();
