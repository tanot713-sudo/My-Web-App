/* ภาพปกของเกมใน games.html จากภาพ SVG ของเกมเอง: node tools/codespace/render-cover.mjs <url ของเว็บในเครื่อง เช่น http://localhost:8000>
   ได้ assets/games/codespace-bg.webp (ฉากทึบ) + codespace-fg.webp (ตัวเด่น พื้นโปร่ง) 640×640 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(new URL('../../tests/', import.meta.url))('@playwright/test'); }
const b = await pw.chromium.launch(), page = await b.newPage();
await page.goto(process.argv[2] + '/codespace.html');
const out = await page.evaluate(async () => {
  const css = [...document.querySelectorAll('style')].map((s) => s.textContent).join('\n').replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
    .replace(/var\((--[\w-]+)\)/g, (_, n) => getComputedStyle(document.body).getPropertyValue(n).trim());
  const A = window.CodeSpaceArt;
  const cut = (svg, box) => svg.replace(/viewBox="[^"]*"/, `viewBox="${box}" width="640" height="640" xmlns="http://www.w3.org/2000/svg"`).replace(/(<svg[^>]*>)/, `$1<style>${css}</style>`);
  const bot = `<svg viewBox=""><g transform="translate(320 400) scale(6)"><ellipse cy="30" rx="34" ry="6" class="f-dark" opacity=".5"/><path d="M0 -36V-50" class="s-hull" stroke-width="4"/><circle cy="-53" r="5" class="f-err"/>
    <rect x="-40" y="-12" width="12" height="24" rx="6" class="f-hull-lo"/><rect x="28" y="-12" width="12" height="24" rx="6" class="f-hull-lo"/><rect x="-32" y="8" width="64" height="22" rx="11" class="f-dark"/>
    <rect x="-30" y="-36" width="60" height="54" rx="17" class="f-hull"/><rect x="-22" y="-26" width="44" height="26" rx="11" class="f-dark"/><circle cx="-9" cy="-13" r="5" class="f-jade"/><circle cx="9" cy="-13" r="5" class="f-jade"/>
    <path d="M-9 8l-6 4l6 4M9 8l6 4l-6 4" class="s-dark" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
  const shot = async (svg) => {
    const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await i.decode();
    const c = document.createElement('canvas'); c.width = c.height = 640; c.getContext('2d').drawImage(i, 0, 0, 640, 640); return c.toDataURL('image/webp', .86).split(',')[1];
  };
  return { bg: await shot(cut(A.base(Array(7).fill(true)), '330 60 540 540')), fg: await shot(cut(bot, '0 0 640 640')) };
});
for (const k of ['bg', 'fg']) fs.writeFileSync(new URL(`../../assets/games/codespace-${k}.webp`, import.meta.url), Buffer.from(out[k], 'base64'));
await b.close();
