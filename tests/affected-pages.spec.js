// @ts-check
// ตัวเลือกหน้าของ PR (affected-pages.js): กรณีหลัก + เปิดทุกหน้าจริงแล้วเทียบว่าไฟล์ที่เบราว์เซอร์ขออยู่ในกราฟครบ
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { NO_NAV, ROOT, VISUAL_PAGES, prepare, selectPages, themePages } = require('./helpers');
const { affected, buildGraph, changedFiles, loads, plan } = require('./affected-pages');

test.describe('เลือกหน้า', () => {
  const pagesOf = (...f) => { const r = affected(f); expect(r.mode, r.log.join('\n')).toBe('pages'); return r.pages; };
  const isFull = (...f) => expect(affected(f).mode, f.join(' ')).toBe('full');

  test('หน้าเดียว: .html / .js ของหน้า / .jsx → หน้านั้น', () => {
    expect(pagesOf('tax.html')).toEqual(['tax.html']);
    expect(pagesOf('typing.js')).toEqual(['typing.html']);
    expect(pagesOf('languages.jsx')).toEqual(['languages.html']);
    expect(pagesOf('typing.js', 'sw.js', 'ROADMAP.md', 'tests/typing.spec.js')).toEqual(['typing.html']);
  });

  test('ไฟล์ที่หลายหน้าใช้ → ทุกหน้าที่โหลด', () => {
    expect(pagesOf('insurance-calc.js')).toEqual(['index.html', 'insurance.html', 'tax.html']);
    const invest = pagesOf('invest-core.js');
    expect(invest).toEqual(expect.arrayContaining(['invest.html', 'invest-stock.html', 'invest-gold.html']));
    expect(invest).not.toContain('tax.html');
  });

  test('ไฟล์ที่โหลดทีหลัง: worker, โมดูลที่โหลดเมื่อใช้, fetch ข้อมูล, อ่านหน้าอื่น', () => {
    expect(pagesOf('code-runner-worker.js')).toEqual(['coding.html']);
    expect(pagesOf('vendor/typescript/typescript.min.js')).toEqual(['codespace.html']); expect(pagesOf('vendor/typescript/lib.d.ts')).toEqual(['codespace.html']);
    expect(pagesOf('report-dashboard.finance.js')).toEqual(['report-dashboard.html']);
    expect(pagesOf('tax-rules/2569.json')).toContain('tax.html');
    expect(pagesOf('classroom-business.html')).toEqual(['classroom-business.html', 'index.html', 'review.html']);
    // shell.js โหลด tanot-push.js ทีหลังในทุกหน้าที่มีเมนู
    expect(plan(affected(['tanot-push.js']), themePages()).pages.length).toBe(new Set(themePages().map((p) => p.split('?')[0])).size);
  });

  test('ไม่แน่ใจ = ชุดเต็ม', () => {
    for (const f of ['theme.css', 'theme-boot.js', 'shell.js', 'i18n.js', 'palette.js', 'palette-calc.js', 'tanot-data.js', 'data-registry.js', 'ai-chat-widget.js', 'icons.svg', 'assets/backgrounds/law-dark.webp', 'vendor/lucide/lucide.min.js']) isFull(f);
    for (const f of ['tests/visual.spec.js', 'tests/theme-audit.spec.js', 'tests/helpers.js', 'tests/home-fixtures.js', 'tests/theme-baseline.json', 'tests/__screenshots__/visual.spec.js/tax-390-dark.png', 'tests/playwright.config.js', 'tests/package-lock.json', 'tests/affected-pages.js', '.github/workflows/deploy-pages.yml']) isFull(f);
    isFull('unknown-file.js');              // ไม่มีในต้นไม้ (ลบ/เปลี่ยนชื่อ)
    isFull('robots.txt');                   // มีจริงแต่ไม่มีหน้าไหนใช้
    isFull('functions/api/sync.js');
    isFull('tax.html', 'wrangler.toml');    // รู้จักหนึ่ง ไม่รู้จักหนึ่ง
  });

  test('.md ล้วน → ไม่รัน · หน้าที่ไม่อยู่ในชุด visual → visual ไม่รัน แต่ theme รัน', () => {
    const md = affected(['ROADMAP.md', 'docs/rules/tests.md']);
    expect(md).toMatchObject({ mode: 'pages', pages: [] });
    expect(plan(md, VISUAL_PAGES).run).toBe(false);
    const stock = affected(['invest-stock.js']);
    expect(plan(stock, VISUAL_PAGES)).toEqual({ run: false, pages: [] });
    expect(plan(stock, themePages())).toEqual({ run: true, pages: ['invest-stock.html'] });
    expect(plan(affected(null), VISUAL_PAGES)).toEqual({ run: true, pages: [] });
  });

  test('ดิฟฟ์: อ่านไม่ได้/ว่าง = ชุดเต็ม · merge commit = เฉพาะของ PR', () => {
    expect(changedFiles({ base: 'no-such-ref' })).toBeNull();
    expect(affected(null).mode).toBe('full');
    expect(affected([]).mode).toBe('full');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'affected-'));
    try {
      const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd: dir, stdio: 'pipe' });
      const commit = (f) => { fs.writeFileSync(path.join(dir, f), f); git('add', '.'); git('commit', '-qm', f); };
      expect(changedFiles({ root: dir })).toBeNull(); // ไม่ใช่ repo
      git('init', '-qb', 'main'); commit('a.js');
      git('checkout', '-qb', 'pr'); commit('หน้า.js'); commit('b.js');
      expect(changedFiles({ root: dir })).toBeNull(); // HEAD ไม่ใช่ merge commit
      git('checkout', '-q', 'main'); commit('other.js');
      git('merge', '-q', '--no-ff', '-m', 'm', 'pr');
      expect(changedFiles({ root: dir }).sort()).toEqual(['b.js', 'หน้า.js']);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });

  test('คำสั่งที่ workflow เรียก: ค่า run/pages ใน GITHUB_OUTPUT', () => {
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'affected-')), 'out');
    const run = (event) => {
      fs.writeFileSync(out, '');
      execFileSync(process.execPath, ['affected-pages.js', 'visual'], { cwd: __dirname, env: { ...process.env, GITHUB_EVENT_NAME: event, GITHUB_OUTPUT: out, GIT_DIR: '/nonexistent' } });
      return fs.readFileSync(out, 'utf8');
    };
    expect(run('schedule')).toBe('run=true\npages=\n');
    expect(run('pull_request')).toBe('run=true\npages=\n'); // git พัง = ชุดเต็ม
    fs.rmSync(path.dirname(out), { recursive: true, force: true });
  });

  test('selectPages: ว่าง = ครบ · ชื่อแปลก = error', () => {
    const old = process.env.AFFECTED_PAGES;
    try {
      process.env.AFFECTED_PAGES = '';
      expect(selectPages(VISUAL_PAGES)).toBe(VISUAL_PAGES);
      process.env.AFFECTED_PAGES = 'area.html tax.html';
      expect(selectPages(VISUAL_PAGES)).toEqual(['tax.html', 'area.html?a=work', 'area.html?a=edu']);
      process.env.AFFECTED_PAGES = 'tax.html nope.html';
      expect(() => selectPages(VISUAL_PAGES)).toThrow(/nope\.html/);
    } finally { if (old == null) delete process.env.AFFECTED_PAGES; else process.env.AFFECTED_PAGES = old; }
  });
});

/* กราฟต้องครอบของจริง — ไฟล์ที่เบราว์เซอร์ขอแต่กราฟไม่รู้ = แก้ไฟล์นั้นแล้วหน้านี้ไม่ถูกตรวจใน PR */
const graph = buildGraph(ROOT);
const { seedFull, NOW } = require('./home-fixtures');
for (const p of new Set([...themePages(), ...VISUAL_PAGES])) {
  test(`กราฟครบ: ${p}`, async ({ page }) => {
    const asked = new Set();
    page.context().on('request', (r) => {
      const u = new URL(r.url());
      if (u.hostname === 'localhost') asked.add(decodeURIComponent(u.pathname.slice(1)));
    });
    await prepare(page);
    if (p === 'index.html') { await page.addInitScript(seedFull); await page.clock.setFixedTime(NOW); } // มีข้อมูล = ดึงยอดรวมบทจากหน้าอื่น
    await page.goto('/' + p, { waitUntil: 'load' });
    await page.waitForSelector('nav.ome-nav', { state: NO_NAV[p] ? 'attached' : 'visible' });
    await page.waitForTimeout(500);
    const name = p.split('?')[0], deps = graph.get(name);
    const missed = [...asked].filter((f) => f && fs.existsSync(path.join(ROOT, f)) && !loads(deps, f))
      .filter((f) => { const r = affected([f]); return r.mode === 'pages' && !r.pages.includes(name); }); // ไม่มีหน้าไหนรู้จักไฟล์ (เช่น wasm ใน vendor/craft) = ชุดเต็มอยู่แล้ว
    expect(missed).toEqual([]);
  });
}
