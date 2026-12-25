// เลือกหน้าที่ PR กระทบ ให้ visual.spec.js / theme-audit.spec.js ตรวจเฉพาะหน้านั้น (ชุดเต็มรันกลางคืนบน main)
//   node affected-pages.js visual|theme [--base <ref>]     (--base = ลองในเครื่อง เทียบ <ref>...HEAD)
// ผลลง $GITHUB_OUTPUT: run=true|false · pages=<ชื่อหน้าคั่นด้วยเว้นวรรค> (ว่าง = ชุดเต็ม) → ส่งต่อเป็น env AFFECTED_PAGES (selectPages ใน helpers.js)
// หลัก: ไม่แน่ใจ = ชุดเต็ม — ไฟล์กลาง, ไฟล์ของเทสต์/workflow, ไฟล์ที่ไม่มีหน้าไหนอ้างถึง, ไฟล์ที่ถูกลบ, อ่านดิฟฟ์ไม่ได้
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { ROOT, VISUAL_PAGES, themePages } = require('./helpers');

// แก้แล้วภาพ/ผลตรวจธีมเปลี่ยนไม่ได้แน่นอน
const NO_EFFECT = [
  [/\.md$/, 'เอกสาร'],
  [/^(docs|internal-notes)\//, 'เอกสาร'],
  [/^sw\.js$/, 'เทสต์ปิด service worker (serviceWorkers: block)'],
  [/^tests\/(?!visual\.|theme-audit\.)[\w-]+\.spec\.js$/, 'spec อื่น ไม่ถูกโหลดในสองชุดนี้'],
];
// ไฟล์กลาง: ชุดเต็มเสมอ แม้กราฟจะหาเจอไม่ครบ
const CENTRAL = /^(theme\.css|theme-boot\.js|shell\.js|i18n\.js|palette[\w-]*\.js|tanot-data\.js|data-registry\.js|ai-chat-widget\.js|icons\.svg|assets\/.*|tests\/.*|\.github\/.*)$/;
// .html ในโค้ดเกือบทั้งหมดเป็นลิงก์ (ไม่ใช่การโหลด) — นอกจาก <iframe src> ในหน้าแล้ว มีเฉพาะที่นี่ที่โหลดหน้าอื่นจริง
// (affected-pages.spec.js เปิดทุกหน้าแล้วเทียบ request จริง — ตัวใหม่ที่ไม่อยู่ในนี้จะล้มที่นั่น)
const LOADS_HTML = {
  'index.js': ['languages.html', 'classroom-business.html', 'classroom-engineering.html'], // fetch อ่านยอดรวมบท
  'review.js': ['classroom-business.html', 'classroom-engineering.html'], // fetch อ่านคำถาม
  'craft-app.js': ['craft-frame.html'], // iframe
};

// ไม่โหลดไฟล์ใดต่อ แต่มีสตริงหน้าตาเหมือนเส้นทาง ("vendor/", "index.js") — ไม่อ่านข้างใน ไม่งั้นหน้าที่ใช้จะดูเหมือนโหลดทั้ง repo
const LEAF = new Set(['vendor/typescript/typescript.min.js']);

const isFile = (root, f) => { try { return fs.statSync(path.join(root, f)).isFile(); } catch (e) { return false; } };
const isDir = (root, f) => { try { return fs.statSync(path.join(root, f)).isDirectory(); } catch (e) { return false; } };

/** ไฟล์/โฟลเดอร์ใน repo ที่ไฟล์นี้อ้างถึงเป็นสตริง ('x.js', "a/b.json?v=1", url(x), 'law-packs/' + id) — ไม่แยกว่าโหลดทันทีหรือทีหลัง */
function refsOf(root, file) {
  const src = fs.readFileSync(path.join(root, file), 'utf8');
  const out = new Set(LOADS_HTML[file]);
  const add = (raw) => {
    const s = raw.replace(/^\.?\//, '');
    for (const cand of new Set([path.posix.join(path.posix.dirname(file), raw.replace(/^\//, '')), path.posix.normalize(s || '.')])) {
      if (/^\.\/?$|^\.\./.test(cand)) continue;
      if (cand.endsWith('/')) { if (isDir(root, cand)) out.add(cand); }
      else if (isFile(root, cand)) {
        const frame = file.endsWith('.html') && new RegExp('<(iframe|embed)[^>]*' + path.posix.basename(cand).replace(/\./g, '\\.')).test(src);
        if (!cand.endsWith('.html') || frame) out.add(cand);
      }
    }
  };
  for (const m of src.matchAll(/(?:["'`]|url\(\s*)([\w@.\/-]+\.\w+)(?=["'`?#)\s])/g)) add(m[1]);
  for (const m of src.matchAll(/["'`]([\w@.\/-]+\/)(?=["'`$])/g)) add(m[1]);
  return out;
}

/** หน้า → Set ของทุกไฟล์ที่หน้านั้นโหลดได้ (โฟลเดอร์ลงท้ายด้วย /) */
function buildGraph(root) {
  const memo = new Map();
  const refs = (f) => { if (!memo.has(f)) memo.set(f, refsOf(root, f)); return memo.get(f); };
  const graph = new Map();
  for (const page of fs.readdirSync(root).filter((f) => f.endsWith('.html'))) {
    const seen = new Set([page]);
    const todo = [page];
    while (todo.length) {
      const f = todo.pop();
      const textOnly = f !== page && f.endsWith('.html') && f !== 'craft-frame.html'; // ถูก fetch มาอ่านข้อความ สคริปต์ในนั้นไม่ทำงาน
      if (f === 'sw.js' || LEAF.has(f) || textOnly || !/\.(html|m?js|css|json)$/.test(f)) continue;
      for (const r of refs(f)) if (!seen.has(r)) { seen.add(r); todo.push(r); }
    }
    graph.set(page, seen);
  }
  return graph;
}
const loads = (deps, file) => deps.has(file) || [...deps].some((d) => d.endsWith('/') && file.startsWith(d));

/** @returns {{mode:'full'|'pages', pages:string[], log:string[]}} mode pages + ว่าง = ไม่มีหน้าไหนกระทบ */
function affected(files, root = ROOT) {
  const full = (why) => ({ mode: 'full', pages: [], log: ['ชุดเต็ม — ' + why] });
  if (!files || !files.length) return full('อ่านดิฟฟ์ไม่ได้หรือดิฟฟ์ว่าง');
  const graph = buildGraph(root);
  const pages = new Set();
  const log = [];
  for (const file of files) {
    const q = JSON.stringify(file);
    const skip = NO_EFFECT.find(([re]) => re.test(file));
    if (skip) { log.push(`${q}: ไม่กระทบ (${skip[1]})`); continue; }
    if (CENTRAL.test(file)) return full(`${q} เป็นไฟล์กลาง/ไฟล์ของเทสต์`);
    if (!isFile(root, file)) return full(`${q} ถูกลบหรือเปลี่ยนชื่อ`);
    const target = file.replace(/\.jsx$/, '.compiled.js'); // หน้าโหลดตัวที่คอมไพล์แล้ว
    const hit = [...graph].filter(([, deps]) => loads(deps, target)).map(([p]) => p);
    if (!hit.length) return full(`${q} หาหน้าที่ใช้ไม่เจอ`);
    if (file.startsWith('vendor/') && hit.length > 1) return full(`${q} เป็นไลบรารีที่ใช้ร่วม ${hit.length} หน้า`);
    hit.forEach((p) => pages.add(p));
    log.push(`${q}: ${hit.length > 8 ? hit.length + ' หน้า' : hit.join(' ')}`);
  }
  return { mode: 'pages', pages: [...pages].sort(), log };
}

/** ไฟล์ที่เปลี่ยน — null เมื่อคำนวณไม่ได้ · PR: checkout ได้ merge commit → HEAD^1 คือปลาย main ที่ถูก merge เข้ามา ดิฟฟ์จึงเป็นของ PR ล้วน */
function changedFiles({ base, root = ROOT } = {}) {
  const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 });
  try {
    if (!base) git('rev-parse', '--verify', 'HEAD^2'); // ไม่ใช่ merge commit = HEAD^1 ไม่ใช่ main
    return git('diff', '--name-only', '--no-renames', '-z', ...(base ? [`${base}...HEAD`] : ['HEAD^1', 'HEAD'])).split('\0').filter(Boolean);
  } catch (e) { return null; }
}

/** ตัดสินของชุดเดียว: run=false เฉพาะเมื่อรู้แน่ว่าไม่มีหน้าของชุดนั้นกระทบ */
function plan(result, suitePages) {
  if (result.mode === 'full') return { run: true, pages: [] };
  const names = [...new Set(suitePages.map((p) => p.split('?')[0]))];
  const pages = names.filter((p) => result.pages.includes(p));
  return { run: pages.length > 0, pages };
}

module.exports = { affected, buildGraph, changedFiles, loads, plan };

if (require.main === module) {
  const [suite, flag, base] = process.argv.slice(2);
  const list = { visual: () => VISUAL_PAGES, theme: themePages }[suite];
  if (!list || (flag && (flag !== '--base' || !base))) { console.error('ใช้: node affected-pages.js visual|theme [--base <ref>]'); process.exit(2); }
  const isPr = process.env.GITHUB_EVENT_NAME === 'pull_request';
  let result;
  try {
    result = base || isPr ? affected(changedFiles({ base })) : { mode: 'full', pages: [], log: ['ชุดเต็ม — ไม่ใช่ PR'] };
  } catch (e) { result = { mode: 'full', pages: [], log: ['ชุดเต็ม — เลือกหน้าไม่สำเร็จ: ' + JSON.stringify(e.message)] }; }
  const all = new Set(list().map((p) => p.split('?')[0]));
  const { run, pages } = plan(result, [...all]);
  result.log.forEach((l) => console.log(l));
  if (!run) console.log(`→ ${suite}: ไม่รัน — ไม่มีหน้าในชุดนี้ที่ไฟล์ใน PR กระทบ (หน้าที่กระทบทั้งเว็บ: ${result.pages.join(' ') || 'ไม่มี'})`);
  else console.log(`→ ${suite}: ${pages.length ? `${pages.length}/${all.size} หน้า — ${pages.join(' ')}` : `ครบ ${all.size} หน้า`}`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `run=${run}\npages=${pages.join(' ')}\n`);
}
