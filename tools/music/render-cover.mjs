/* ภาพปกของเรียนดนตรีใน games.html จากโมเดลของเกมเอง: node tools/music/render-cover.mjs <url ของเว็บในเครื่อง เช่น http://localhost:8000>
   ได้ assets/games/music-bg.webp (เวที) + music-fg.webp (เปียโน พื้นโปร่ง) 640×640 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(new URL('../../tests/', import.meta.url))('@playwright/test'); }
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 640, height: 640 }, reducedMotion: 'reduce' });
await page.addInitScript(() => { window.MUSIC_3D = true; localStorage.setItem('tanot:music:view', '{"place":"stage"}'); });
await page.goto(process.argv[2] + '/music.html');
await page.waitForFunction(() => window.MusicStage && window.MusicStage.place);
await page.waitForTimeout(600);
const out = await page.evaluate(() => {
  const { T, R, scene, cam, made, LOOKS } = window.MusicStage.parts, o = made.piano; scene.traverse((x) => { if (x.material && x.material.isShadowMaterial) x.visible = false; }); cam.clearViewOffset(); cam.aspect = 1; R.setPixelRatio(1); R.setSize(640, 640, false);
  const snap = () => { R.render(scene, cam); return R.domElement.toDataURL('image/webp', .88).split(',')[1]; };
  const view = (from, at, fov) => { cam.fov = fov; cam.position.set(...from); cam.up.set(0, 1, 0); cam.lookAt(...at); cam.updateProjectionMatrix(); };
  o.g.visible = false; view([10, 14, 58], [0, 13, 0], 34); const bg = snap();
  o.g.visible = true; o.seat.visible = false; for (const l of Object.values(LOOKS)) if (l.set) l.set.visible = false; scene.traverse((x) => { if (x.material && x.material.uniforms && x.material.uniforms.eye) x.visible = false; }); scene.background = null; scene.fog = null; R.setClearColor(0, 0);
  const c = o.box.getCenter(new T.Vector3()); view([c.x + 22, c.y + 13, c.z + 36], [c.x, c.y - 1.6, c.z], 30); return { 'music-bg': bg, 'music-fg': snap() };
});
for (const k in out) fs.writeFileSync(new URL(`../../assets/games/${k}.webp`, import.meta.url), Buffer.from(out[k], 'base64'));
await b.close();
