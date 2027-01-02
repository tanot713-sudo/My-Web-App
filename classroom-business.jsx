// ห้องเรียนธุรกิจ — แผนที่สาย → สาขา → บทสั้นๆ (ทดลอง / อ่าน / คำถาม) ในจอเรียนเต็มหน้า · เนื้อหาและลำดับบท: biz-content.js · การทดลอง: biz-labs.js
// หน้าจออยู่ใน hash: '' แผนที่ · f/<สาขา> · l/<บททดลอง> · u/<หน่วย>[@<ลำดับตอน>] อ่าน · q/<หน่วย> คำถามท้ายบท · t/<สาขา>/<0-2> ทดสอบท้ายระดับ · today ทบทวนที่ถึงรอบแล้วต่อบทใหม่ · review · exam · notes
// หน่วย (unit) = '<สาขา>' (บทสรุปทั้งสาขา) หรือ '<สาขา>/<บท>'
const { useState, useEffect, useRef, useMemo } = React;
const B = window.TanotBiz, LAB = window.TanotBizLabs;
const BUILTIN = JSON.parse(document.getElementById('course-data').textContent).business;

const T = OME_I18N.scope('lbe-business', {
    th: {
        title: 'ธุรกิจ', docTitle: 'ห้องเรียนธุรกิจ', views: 'มุมมอง',
        tabMap: 'เส้นทาง', today: 'เรียนวันนี้', todayRev: 'ทบทวน {n} ข้อ', todayGo: 'เรียนต่อจากที่ค้าง', todayDone: 'วันนี้เรียนแล้ว {n} บท', lines: 'สาย', hasLab: 'มีการทดลอง', allLessons: 'ทุกบท', lessons: 'บทเรียน', course: 'หัวข้อในหลักสูตร', fieldQuiz: 'คำถามท้ายสาขา', close: 'ปิด', progress: 'ความคืบหน้า', prev: 'ย้อน', fwd: 'ต่อไป', check: 'ตรวจคำตอบ', tryAgain: 'ลองใหม่', guess: 'ทายก่อน', mission: 'ภารกิจ {i} จาก {n}', lastQ: 'คำถามท้ายบท', recap: 'สรุป', hint: 'คำใบ้', skip: 'ข้าม', solved: 'สำเร็จ', correct: 'ถูกต้อง', notYet: 'ยังไม่ใช่', lessonDone: 'จบบท {t}', nextLesson: 'บทต่อไป', learned: 'เรียนแล้ว', nextDue: 'รอบถัดไป {d}',
        tabReview: 'ทบทวน', tabExam: 'สอบรวม', tabNotes: 'โน้ต',
        start: 'เริ่มเรียน', resume: 'เรียนต่อ', read: 'อ่าน', practice: 'ทำคำถาม {n} ข้อ',
        doneOf: 'เรียนแล้ว {d} จาก {n} บท', search: 'ค้นสาขาหรือบทเรียน', noMatch: 'ไม่พบ "{q}"',
        nQ: '{n} ข้อ', nTopics: '{n} หัวข้อ', nUnits: '{d}/{n} บท',
        lv0: 'พื้นฐาน', lv1: 'กลาง', lv2: 'สูง',
        m0: 'ยังไม่เริ่ม', m1: 'กำลังฝึก', m2: 'คล่อง', m3: 'แม่น',
        summary: 'บทสรุปทั้งสาขา', levelTest: 'ทดสอบท้ายระดับ', levelTestOf: 'ทดสอบท้ายระดับ{l}', passed: 'ผ่าน',
        keys: 'ใจความหลัก', note: 'โน้ต', notePh: 'จดสิ่งที่อยากจำ', notePreview: 'ดูตัวอย่าง', noteEdit: 'แก้ไข',
        qOf: 'ข้อ {i} จาก {n}', typeMode: 'พิมพ์ตอบเอง', pickMode: 'เลือกตอบ', typed: 'คำตอบของคุณ', show: 'ดูเฉลย', answer: 'เฉลย',
        gotIt: 'ตอบถูก', missed: 'ยังไม่ถูก', right: 'ถูก', wrong: 'ผิด', next: 'ข้อต่อไป', finish: 'ดูผล',
        score: '{s} จาก {n}', retryWrong: 'ทำเฉพาะข้อที่ผิด ({n})', again: 'ทำอีกครั้ง', back: 'กลับ', yours: 'ตอบ: {a}', correctIs: 'เฉลย: {a}',
        noDue: 'ไม่มีข้อครบกำหนดทบทวน', exam10: 'สอบ 10 ข้อ', exam20: 'สอบ 20 ข้อ', recent: 'ผลสอบล่าสุด', noExam: 'ยังไม่เคยสอบ', mins: '{m}:{s} นาที',
        findNotes: 'ค้นในโน้ต', noNotes: 'ยังไม่มีโน้ต',
        loading: 'กำลังโหลดเนื้อหา', notFound: 'ไม่พบบทเรียนนี้',
        import: 'นำเข้าเนื้อหา', importQ: 'อัปโหลดเนื้อหา {f} สาขา {q} ข้อ ขึ้น Cloudflare?', importOk: 'นำเข้าแล้ว {f} สาขา',
        none: 'บน Cloudflare ยังไม่มีชุดเนื้อหา แสดงเฉพาะ {n} สาขาเดิม', offline: 'ติดต่อ Cloudflare ไม่ได้ แสดงเนื้อหาที่มีในเครื่อง', badRemote: 'ชุดเนื้อหาบน Cloudflare เสีย นำเข้าไฟล์ใหม่', retry: 'ลองใหม่',
        errBad: 'ไฟล์นี้ไม่ใช่ชุดเนื้อหาธุรกิจที่ถูกรูปแบบ {w}', errOrder: 'คำถามเดิมหายหรือสลับลำดับที่ {w} จึงไม่นำเข้า เพราะการ์ดทบทวนจะชี้ผิดข้อ', errNet: 'อัปโหลดไม่สำเร็จ เนื้อหาเดิมยังอยู่ ลองใหม่เมื่อต่อเน็ตได้',
        saveFail: 'บันทึกไม่ได้ พื้นที่ในเครื่องเต็ม'
    },
    en: {
        title: 'Business', docTitle: 'Business classroom', views: 'Views',
        tabMap: 'Path', today: 'Study today', todayRev: '{n} to review', todayGo: 'Lesson in progress', todayDone: '{n} lessons done today', lines: 'Lines', hasLab: 'Interactive', allLessons: 'All lessons', lessons: 'Lessons', course: 'Course topics', fieldQuiz: 'Subject questions', close: 'Close', progress: 'Progress', prev: 'Back', fwd: 'Next', check: 'Check answer', tryAgain: 'Try again', guess: 'Make a guess', mission: 'Mission {i} of {n}', lastQ: 'Final question', recap: 'Recap', hint: 'Hint', skip: 'Skip', solved: 'Solved', correct: 'Correct', notYet: 'Not quite', lessonDone: 'Finished {t}', nextLesson: 'Next lesson', learned: 'done', nextDue: 'Next round {d}',
        tabReview: 'Review', tabExam: 'Exam', tabNotes: 'Notes',
        start: 'Start', resume: 'Continue', read: 'Read', practice: 'Answer {n} questions',
        doneOf: '{d} of {n} lessons done', search: 'Search subjects or lessons', noMatch: 'Nothing matches "{q}"',
        nQ: '{n} questions', nTopics: '{n} topics', nUnits: '{d}/{n} lessons',
        lv0: 'Basic', lv1: 'Intermediate', lv2: 'Advanced',
        m0: 'Not started', m1: 'Practising', m2: 'Fluent', m3: 'Mastered',
        summary: 'Subject summary', levelTest: 'Level test', levelTestOf: '{l} level test', passed: 'passed',
        keys: 'Key points', note: 'Notes', notePh: 'Write what you want to remember', notePreview: 'Preview', noteEdit: 'Edit',
        qOf: 'Question {i} of {n}', typeMode: 'Type my answer', pickMode: 'Choose an answer', typed: 'Your answer', show: 'Show answer', answer: 'Answer',
        gotIt: 'Got it', missed: 'Not yet', right: 'Correct', wrong: 'Wrong', next: 'Next question', finish: 'See results',
        score: '{s} of {n}', retryWrong: 'Redo wrong answers ({n})', again: 'Try again', back: 'Back', yours: 'You: {a}', correctIs: 'Answer: {a}',
        noDue: 'Nothing is due for review', exam10: '10-question exam', exam20: '20-question exam', recent: 'Recent results', noExam: 'No exams yet', mins: '{m}:{s} min',
        findNotes: 'Search notes', noNotes: 'No notes yet',
        loading: 'Loading lessons', notFound: 'Lesson not found',
        import: 'Import lessons', importQ: 'Upload {f} subjects and {q} questions to Cloudflare?', importOk: 'Imported {f} subjects',
        none: 'No lesson pack on Cloudflare yet. Showing the original {n} subjects', offline: 'Cloudflare is unreachable. Showing lessons saved on this device', badRemote: 'The lesson pack on Cloudflare is damaged. Import the file again', retry: 'Try again',
        errBad: 'This file is not a valid business lesson pack {w}', errOrder: 'Existing questions are missing or reordered at {w}. Nothing was imported because review cards would point to the wrong question', errNet: 'Upload failed. Your current lessons are unchanged. Try again when online',
        saveFail: 'Could not save. Storage on this device is full'
    }
});
window.OME_PAGE_LIVE_LANG = true;

/* ── ข้อมูลผู้เรียน: lbe:business:* (คีย์เดิมทุกตัว) + mastery, last ใหม่ · อ่านสดก่อนเขียนทุกครั้ง แท็บอื่น/ซิงก์จึงไม่ถูกทับ ── */
const DEF = { xp: 1250, written: {}, completed: {}, notes: {}, srs: {}, exams: [], mastery: {}, resume: {}, last: null };
function read(k) {
    try { const v = JSON.parse(localStorage.getItem('lbe:business:' + k)); return v == null ? DEF[k] : v; } catch { return DEF[k]; }
}
function write(k, v) {
    try { localStorage.setItem('lbe:business:' + k, JSON.stringify(v)); return true; } catch { window.tanotToast && tanotToast(T('saveFail'), 'err'); return false; }
}
const shuffled = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
};

// ── Markdown-lite (escape ก่อนเสมอ) — h2 มี id ให้สารบัญกระโดด ──
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function mdToHtml(src, prefix) {
    const inline = t => t
        .replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/==([^=]+)==/g, '<mark>$1</mark>');
    let html = '', list = '', n = 0;
    const end = () => { if (list) html += `</${list}>`; list = ''; };
    const li = (tag, t) => { if (list !== tag) { end(); html += `<${tag}>`; list = tag; } html += '<li>' + inline(t) + '</li>'; };
    let rows = []; // ตาราง | ก | ข | แถวแรก = หัว · ช่องตัวเลขชิดขวา (ยกเว้นช่องแรก) · แถว **หนา** = ยอดรวม
    const table = () => {
        if (!rows.length) return;
        const num = c => /^[\d,.()%−-]+$/.test(c.replace(/\*/g, '')), body = rows.slice(1);
        const right = rows[0].map((_, j) => j > 0 && body.some(r => num(r[j] || '')) && body.every(r => !r[j] || num(r[j])));
        const tr = (r, tag) => '<tr>' + rows[0].map((_, j) => `<${tag}${right[j] ? ' class="n"' : ''}>${inline(r[j] || '')}</${tag}>`).join('') + '</tr>';
        html += '<div class="tb" tabindex="0"><table><thead>' + tr(rows[0], 'th') + '</thead><tbody>' + body.map(r => tr(r, 'td')).join('') + '</tbody></table></div>';
        rows = [];
    };
    escapeHtml(src || '').split('\n').forEach(raw => {
        const l = raw.trimEnd();
        if (/^\|.*\|$/.test(l)) { end(); if (!/^[|\s:-]+$/.test(l)) rows.push(l.slice(1, -1).split('|').map(c => c.trim())); return; }
        table();
        const h = /^(#{1,3})\s+(.*)/.exec(l);
        if (h) { end(); const d = h[1].length === 3 ? 3 : 2; html += `<h${d}${d === 2 && prefix ? ` id="${prefix}${n++}"` : ''}>${inline(h[2])}</h${d}>`; }
        else if (/^[-*]\s/.test(l)) li('ul', l.slice(2));
        else if (/^\d+\.\s/.test(l)) li('ol', l.replace(/^\d+\.\s/, ''));
        else if (l === '') end();
        else { end(); html += '<p>' + inline(l) + '</p>'; }
    });
    end(); table();
    return html;
}
const headings = (src) => String(src || '').split('\n').filter(l => /^#{1,2}\s/.test(l)).map(l => l.replace(/^#+\s+/, '').replace(/[*`=]/g, ''));

const Icon = ({ n }) => <svg className="ome-icon" aria-hidden="true"><use href={'icons.svg#i-' + n} /></svg>;
// เนื้อหาบทเรียน/โน้ต ไม่แปลตามภาษาของ UI
const C = ({ children }) => <span data-i18n-skip="">{children}</span>;
const Lvl = ({ n }) => <span className="bz-lvl" role="img" aria-label={T('m' + n)}>{[1, 2, 3].map(i => <i key={i} className={i <= n ? 'on' : ''} />)}</span>;

// รูปย่อของบททดลอง (ตัวหนังสือในรูปซ่อนด้วย CSS)
function Thumb({ id }) {
    const lab = LAB.get(id);
    return <span className="bz-th"><span aria-hidden="true" data-i18n-skip="" dangerouslySetInnerHTML={{ __html: lab.sim.svg(lab.full(lab.nodes[2][4])) }} /><span className="sr-only">{T('hasLab')}</span></span>;
}

// ภาพประจำสาย: ร้านก้านไม้ในมุมของวิชานั้น · p กระดาษ s พื้นสีอ่อน c สีสาย w สีรอง n เส้นเปล่า (สีอยู่ใน biz-theme.css)
const bars = (x, y, list, w = 9, g = 5) => list.map((h, i) => `<rect class="${i === list.length - 1 ? 'c' : 's'}" x="${x + i * (w + g)}" y="${y - h}" width="${w}" height="${h}"/>`).join('');
const awning = (x, y, w, n) => { const k = w / n; let o = ''; for (let i = 0; i < n; i++) o += `<path class="${i % 2 ? 'p' : 'c'}" d="M${x + i * k} ${y}h${k}v14a${k / 2} 7 0 0 1 ${-k} 0z"/>`; return o; };
const shop = (x, w, h, n) => `<rect class="p" x="${x}" y="${138 - h}" width="${w}" height="${h}"/><rect class="s" x="${x + 7}" y="${138 - h + 28}" width="${w * .42}" height="${h * .36}"/><path class="p" d="M${x + w * .62} 138v${-h * .56}h${w * .24}v${h * .56}"/>${awning(x - 4, 138 - h, w + 8, n)}`;
const person = (x, y, c, k = 1) => `<path class="${c}" d="M${x - 17 * k} ${y}v${-9 * k}a${17 * k} ${15 * k} 0 0 1 ${34 * k} 0v${9 * k}z"/><circle class="p" cx="${x}" cy="${y - 33 * k}" r="${9.5 * k}"/>`;
const box = (x, y, w, h, c = 'p') => `<rect class="${c}" x="${x}" y="${y - h}" width="${w}" height="${h}"/><path class="n" d="M${x + w / 2 - 5} ${y - h}v9h10v-9"/>`;
const GROUND = '<path class="n" d="M8 138H212"/>';
const SCENE = {
    base: GROUND + '<rect class="p" x="44" y="42" width="132" height="96"/><rect class="p" x="76" y="16" width="68" height="20" rx="3"/><path class="n" d="M92 36v6M128 36v6M88 26h44"/><rect class="s" x="56" y="74" width="62" height="40"/><path class="n" d="M52 114h70"/><path class="p" d="M130 138V76h32v62"/><circle class="c" cx="136.500" cy="108" r="1.500"/><path class="p" d="M74 98h22v8a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8z"/><path class="n" d="M96 101h3a4 4 0 0 1 0 8h-4M81 92q-3-4 0-8M89 92q-3-4 0-8"/>' + awning(36, 42, 148, 8) + '<path class="p" d="M14 138l6-30h14l6 30"/><path class="n" d="M21 116h12M20 123h14"/><path class="w" d="M190 138l-3-14h18l-3 14z"/><path class="n" d="M196 124v-20M196 114q-11-1-11-12 11 1 11 12M196 108q1-11 12-12 0 11-12 12"/>',
    acct: GROUND + '<path class="p" d="M26 126V44q34-10 62 4 28-14 62-4v82q-34-9-62 4-28-13-62-4z"/><path class="n" d="M88 48v82M38 62q20-4 38 2M38 76q20-4 38 2M38 90q20-4 38 2M38 104q20-4 38 2M100 64q18-6 38-2M100 78q18-6 38-2M100 92q18-6 38-2"/><path class="s" d="M100 106q18-6 38-2v9q-20-4-38 2z"/><rect class="p" x="160" y="66" width="44" height="72" rx="4"/><rect class="s" x="167" y="74" width="30" height="13"/>' + [0, 1, 2].map(r => [0, 1, 2].map(q => `<rect class="${r === 2 && q === 2 ? 'c' : 'n'}" x="${167 + q * 11}" y="${95 + r * 12}" width="8" height="7" rx="1"/>`).join('')).join('') + '<path class="w" d="M70 34l58-20 3 8-58 20-9 1z"/>',
    fin: GROUND + [[24, 3], [64, 5], [104, 7], [144, 10]].map(([x, n], j) => Array.from({ length: n }, (_, i) => `<rect class="${j === 3 && i === n - 1 ? 'c' : i % 2 ? 's' : 'p'}" x="${x}" y="${130 - i * 8}" width="34" height="8" rx="3"/>`).join('')).join('') + '<path class="n" d="M41 98L81 76 121 58 161 32"/><circle class="p" cx="41" cy="98" r="4"/><circle class="p" cx="81" cy="76" r="4"/><circle class="p" cx="121" cy="58" r="4"/><circle class="w" cx="161" cy="32" r="5"/><path class="n" d="M198 138v-36M198 116q-11-1-11-12 11 1 11 12M198 108q1-11 12-12 0 11-12 12"/>',
    mkt: '<path class="n" d="M8 126H212"/><path class="p" d="M46 62l64-30v74L46 78z"/><path class="c" d="M110 28h8v82h-8z"/><rect class="s" x="28" y="60" width="18" height="20" rx="4"/><path class="p" d="M54 82l6 30h14l-6-24"/><path class="n" d="M130 52q10 17 0 34M142 42q17 27 0 54"/><path class="w" d="M164 92l20-18h22v46h-22l-20-18z"/><circle class="p" cx="176" cy="97" r="4"/><path class="n" d="M188 90h11M188 98h11M188 106h7"/>',
    people: GROUND + '<rect class="c" x="92" y="14" width="36" height="20" rx="3"/><path class="n" d="M110 34v12M46 58V46h128v12M110 46v12"/>' + person(46, 112, 's') + person(110, 112, 'c', 1.1) + person(174, 112, 's') + '<path class="p" d="M18 112h184v8H18zM30 120v18M190 120v18"/><path class="w" d="M140 112v-9h12v9z"/>',
    ops: GROUND + '<rect class="p" x="14" y="100" width="192" height="14" rx="7"/>' + [24, 58, 92, 126, 160, 194].map(x => `<circle class="s" cx="${x}" cy="107" r="4"/>`).join('') + '<path class="n" d="M36 114v24M184 114v24"/>' + box(22, 100, 34, 28) + box(72, 100, 34, 28, 's') + '<path class="p" d="M118 100V40h52v60"/><path class="c" d="M112 32h64v12h-64z"/><path class="s" d="M126 100V66h36v34z"/><path class="n" d="M134 66v34M144 66v34M154 66v34"/>' + box(178, 100, 24, 22, 'w') + '<path class="n" d="M60 56h32M84 49l8 7-8 7"/>',
    data: GROUND + '<rect class="p" x="38" y="22" width="134" height="88" rx="5"/><path class="n" d="M38 38h134M46 30h2M54 30h2"/><path class="p" d="M92 110h26l4 20H88zM76 130h58v8H76z"/>' + bars(52, 98, [14, 22, 18, 32]) + '<path class="n" d="M50 98h54M116 92l14-14 12 7 18-24"/><circle class="w" cx="160" cy="61" r="4"/><rect class="p" x="182" y="86" width="26" height="52" rx="4"/><path class="s" d="M187 94h16v24h-16z"/><path class="n" d="M192 130h6"/>',
    grow: GROUND + shop(18, 40, 46, 4) + shop(76, 48, 66, 4) + shop(144, 56, 88, 4) + '<path class="n" d="M38 76Q66 34 96 56M100 50Q134 8 166 32"/><path class="n" d="M89 56l8 1-1-8M158 31l9 2-2-9"/><path class="w" d="M172 46V18l20 7-20 7"/>',
    law: GROUND + '<path class="p" d="M52 14h70l20 20v104H52z"/><path class="s" d="M122 14v20h20z"/><path class="n" d="M66 50h60M66 62h60M66 74h60M66 86h38M66 122h32"/><path class="n" d="M68 117q6-12 9-3t8-3 9 2"/><path class="w" d="M118 116l-5 20 11-5 11 5-5-20z"/><circle class="c" cx="124" cy="108" r="12"/><circle class="p" cx="124" cy="108" r="6"/><path class="p" d="M160 138V64h40v74M160 78h40"/><path class="n" d="M168 138V90M180 138V90M192 138V90"/><path class="c" d="M154 64l26-16 26 16z"/>',
    sector: GROUND + '<path class="p" d="M12 138V82l22-14v14l22-14v14l22-14v70z"/><path class="c" d="M18 72V40h10v25"/><path class="n" d="M24 32q6-4 4-10"/><path class="s" d="M22 98h10v12H22zM42 98h10v12H42zM60 138v-30h10v30z"/><path class="p" d="M88 138V24h50v114z"/><path class="c" d="M84 18h58v8H84z"/>' + [0, 1, 2, 3].map(r => [0, 1, 2].map(q => `<rect class="${(r + q) % 3 ? 's' : 'p'}" x="${96 + q * 13}" y="${36 + r * 19}" width="8" height="11"/>`).join('')).join('') + '<path class="p" d="M107 138v-22h12v22"/><path class="p" d="M150 138V98l27-18 27 18v40z"/><path class="w" d="M168 138v-26h18v26z"/>'
};
const Scene = ({ g }) => <svg className="bz-sc" viewBox="0 0 220 150" aria-hidden="true" dangerouslySetInnerHTML={{ __html: SCENE[g] }} />;
const GICON = { base: 'store', acct: 'calculator', fin: 'coins', mkt: 'megaphone', people: 'users', ops: 'package', data: 'chart-column', grow: 'trending-up', law: 'scale', sector: 'building-2' };

/* ── ไปหน้าอื่น: เดินหน้า = ขึ้นบนสุด · กดย้อนกลับ = ตำแหน่งเดิม ── */
const scrolls = {};
let forward = false;
const here = () => decodeURIComponent(location.hash.slice(1));
function go(to) {
    scrolls[here()] = window.scrollY;
    if (to === here()) return;
    forward = true;
    location.hash = to;
}

/* ── จอเรียนเต็มหน้า: แถบความคืบหน้า + เนื้อหา + แถบล่าง · ทับเมนูของเว็บ จึงปิดส่วนอื่นด้วย inert ── */
function Player({ group, n, i, onClose, closeKey, tone, msg, foot, wide, children }) {
    const box = useRef(null), first = useRef(true);
    useEffect(() => {
        const root = document.getElementById('root'), off = [...document.body.children].filter(e => e !== root && !e.inert && !/^(SCRIPT|STYLE)$/.test(e.tagName));
        off.forEach(e => { e.inert = true; });
        document.documentElement.classList.add('bz-lock');
        return () => { off.forEach(e => { e.inert = false; }); document.documentElement.classList.remove('bz-lock'); };
    }, []);
    useEffect(() => {
        const esc = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) onClose(); };
        window.addEventListener('keydown', esc);
        return () => window.removeEventListener('keydown', esc);
    });
    // ขึ้นจอใหม่ = บนสุด และโปรแกรมอ่านจอเริ่มที่หัวข้อ
    useEffect(() => {
        box.current.scrollTop = 0;
        const h = box.current.querySelector('h1');
        if (h && !first.current) h.focus({ preventScroll: true });
        first.current = false;
    }, [i]);
    return (
        <section className="bz-pl bz-c" data-bz={group} ref={box} data-k="player">
            <header className="bz-ph"><div>
                <button className="btn ghost icon" data-k={closeKey || 'close'} aria-label={T('close')} onClick={onClose}><Icon n="x" /></button>
                <div className="bz-pg" role="progressbar" aria-label={T('progress')} aria-valuemin="1" aria-valuemax={n} aria-valuenow={Math.min(i + 1, n)}>
                    {n > 12 ? <b><i style={{ width: (i / n * 100) + '%' }} /></b>
                        : Array.from({ length: n }, (_, k) => <React.Fragment key={k}>{k > 0 && <u className={k <= i ? 'on' : ''} />}<i className={k < i ? 'on' : k === i ? 'cu' : ''} /></React.Fragment>)}
                </div>
            </div></header>
            <div className={'bz-pm' + (wide ? ' wide' : '')}>{children}</div>
            <footer className={'bz-pf ' + (tone || '')}><div>
                <div className="msg" role="status">{msg}</div>
                <div className="act">{foot}</div>
            </div></footer>
        </section>
    );
}

/* ── บททดลอง: ดูไดอะแกรม → ทายก่อนเห็นผล → ลองปรับค่า → ภารกิจ → คำถาม → แผนผังสรุป ── */
function Lab({ id, group, record, finish, onClose, next, saved, keep }) {
    const lab = LAB.get(id), sim = lab.sim;
    const steps = useMemo(() => LAB.flow(id), [id]);
    const q = B.labQuestion(id);
    const from = saved && steps[saved.st] ? saved.st : 0; // กลับมาต่อจอที่ค้าง
    const startV = (steps.slice(0, from + 1).reverse().find(s => s.v) || steps[0]).v;
    const [st, setSt] = useState(from);
    const [x, setX] = useState(startV);       // ค่าจริงที่ผู้เรียนตั้ง
    const [view, setView] = useState(startV); // ค่าที่วาด (ค่อยๆ ไล่ตาม x)
    const [pick, setPick] = useState(null);
    const [checked, setChecked] = useState(false);
    const [hint, setHint] = useState(false);
    const [won, setWon] = useState(false);
    const [node, setNode] = useState(2);
    const raf = useRef(0), tried = useRef((saved && saved.tried) || false);
    const w = steps[st];
    const list = w.k === 'ask' ? w.op : q.options, answer = w.k === 'ask' ? 0 : q.answer;
    const order = useMemo(() => shuffled(list.map((_, i) => i)), [st]);

    const slide = (to) => {
        cancelAnimationFrame(raf.current);
        setX(to);
        const from = view, t0 = performance.now(), keys = ['p', 's', 'q', 'b', 'c', 'd'].filter(k => to[k] != null && from[k] !== to[k]);
        if (!keys.length || matchMedia('(prefers-reduced-motion: reduce)').matches) { setView(to); return; }
        const tick = (now) => {
            const u = Math.min(1, Math.max(0, now - t0) / 380), e = 1 - Math.pow(1 - u, 3), y = { ...to };
            if (u < 1) { keys.forEach(k => { y[k] = from[k] + (to[k] - from[k]) * e; }); raf.current = requestAnimationFrame(tick); }
            setView(y);
        };
        raf.current = requestAnimationFrame(tick);
    };
    useEffect(() => () => cancelAnimationFrame(raf.current), []);
    // ภารกิจสำเร็จเมื่อหยุดที่ค่าถูก ไม่ใช่แค่ลากผ่าน
    useEffect(() => {
        if (w.k !== 'mission' || won || !w.ok(x)) return;
        const t = setTimeout(() => setWon(true), 250);
        return () => clearTimeout(t);
    }, [x, st, won]);
    const move = (d) => {
        const to = steps[st + d];
        setSt(st + d); setPick(null); setChecked(false); setHint(false); setWon(false); setNode(2);
        if (to.v) slide(to.v);
        if (to.k === 'end') finish(tried.current === 'ok');
        keep(to.k === 'end' || !(st + d) ? null : { st: st + d, tried: tried.current });
    };
    const check = () => {
        const ok = pick === answer;
        setChecked(true);
        if (w.k === 'ask') { if (ok) slide(w.after); } else if (!tried.current) { tried.current = ok ? 'ok' : 'no'; record(q, ok); keep({ st, tried: tried.current }); } // นับเฉพาะครั้งแรก
    };
    const set = (k, v) => { cancelAnimationFrame(raf.current); const y = { ...x, [k]: v }; setX(y); setView(y); };

    const ask = w.k === 'ask' || w.k === 'quiz', right = ask && checked && pick === answer, done = right || (w.k === 'mission' && won);
    const nd = lab.nodes[node];
    const picture = <div className="bz-dia" data-i18n-skip="" dangerouslySetInnerHTML={{ __html: sim.svg(view) }} />;
    const controls = (keys) => keys && (
        <>
            <dl className="bz-ro" data-i18n-skip="">{sim.ro(x).map((r, i) => <div key={i} className={r[2] || ''}><dt>{r[0]}</dt><dd>{r[1]}</dd></div>)}</dl>
            {sim.ct.filter(c => keys.includes(c[1])).map(c => c[0] === 'r'
                ? <label key={c[1]} className="bz-range" data-i18n-skip="">{c[2]}<b>{x[c[1]].toLocaleString('en-US')} {c[6]}</b>
                    <input type="range" data-k={'r-' + c[1]} min={c[3]} max={c[4]} step={c[5]} value={x[c[1]]} style={{ '--f': (x[c[1]] - c[3]) / (c[4] - c[3]) * 100 + '%' }} onChange={e => set(c[1], +e.target.value)} /></label>
                : <button key={c[1]} className="btn bz-opt sq" data-k={'t-' + c[1]} aria-pressed={!!x[c[1]]} data-i18n-skip="" onClick={() => slide({ ...x, [c[1]]: x[c[1]] ? 0 : 1 })}><i className="dot" />{c[2]}</button>)}
        </>
    );
    const kind = { ask: T('guess'), mission: T('mission', { i: w.i, n: w.of }), quiz: T('lastQ'), end: T('recap') }[w.k];
    const fwd = <button className="btn primary" data-k="fwd" onClick={() => move(1)}>{T('fwd')}</button>;
    const prev = st > 0 && <button className="btn" data-k="prev" onClick={() => move(-1)}>{T('prev')}</button>;
    let msg = null, foot;
    if (done) {
        msg = <><b>{T(ask ? 'correct' : 'solved')}</b><C>{w.why || q.why}</C></>; foot = fwd;
    } else if (ask && checked) {
        msg = <><b>{T('notYet')}</b><C>{w.hint || q.hint}</C></>;
        foot = <button className="btn primary" data-k="again" onClick={() => { setPick(null); setChecked(false); }}>{T('tryAgain')}</button>;
    } else if (ask) foot = <>{prev}<button className="btn primary" data-k="check" disabled={pick == null} onClick={check}>{T('check')}</button></>;
    else if (w.k === 'mission') {
        msg = hint && <><b>{T('hint')}</b><C>{w.hint}</C></>;
        foot = <>{prev}{!hint && <button className="btn" data-k="hint" onClick={() => setHint(true)}>{T('hint')}</button>}<button className="btn" data-k="skip" onClick={() => move(1)}>{T('skip')}</button></>;
    } else if (w.k === 'end') {
        msg = <b>{T('lessonDone', { t: '' })}<C>{B.LABS[id].title}</C></b>;
        foot = <><button className="btn" data-k="done" onClick={onClose}>{T('allLessons')}</button>{next && <button className="btn primary" data-k="next-lesson" onClick={() => go(next.to)}>{T('nextLesson')}</button>}</>;
    } else foot = <>{prev}{fwd}</>;

    return (
        <Player group={group} n={steps.length} i={st} onClose={onClose} tone={done ? 'ok' : ask && checked ? 'no' : ''} msg={msg} foot={foot} wide={w.k !== 'quiz'}>
            <div className="t">
                {kind && <p className="kd">{kind}</p>}
                <h1 tabIndex="-1" data-i18n-skip="">{w.k === 'quiz' ? q.q : w.k === 'end' ? nd[0] : w.h}</h1>
                {(w.p || w.k === 'end') && <p className="bz-p" data-i18n-skip="">{w.k === 'end' ? nd[3] : w.p}</p>}
            </div>
            {w.k !== 'quiz' && picture}
            <div className="c">
                {ask && <div className="bz-opts">{order.map(o => (
                    <button key={o} className={'btn bz-opt' + (checked && o === pick ? (o === answer ? ' ok' : ' no') : '')} data-k="opt" data-o={o} aria-pressed={o === pick} aria-disabled={right} data-i18n-skip="" onClick={() => { if (!right) { setPick(o); setChecked(false); } }}><i className="dot" />{list[o]}</button>
                ))}</div>}
                {controls(w.c)}
                {w.k === 'end' && <div className="bz-cm" data-i18n-skip="">
                    <svg viewBox="0 0 360 236" aria-hidden="true">{lab.edges.map(([a, b]) => {
                        const A = [lab.nodes[a][1] * 3.6, lab.nodes[a][2] * 2.36], Z = [lab.nodes[b][1] * 3.6, lab.nodes[b][2] * 2.36], m = (A[1] + Z[1]) / 2;
                        return <path key={a + '-' + b} d={`M${A}C${A[0]},${m} ${Z[0]},${m} ${Z}`} />;
                    })}</svg>
                    {lab.nodes.map((z, i) => <button key={z[0]} className="btn" data-k="node" style={{ left: z[1] + '%', top: z[2] + '%' }} aria-pressed={i === node} onClick={() => { setNode(i); slide(lab.full(z[4])); }}>{z[0]}</button>)}
                </div>}
            </div>
        </Player>
    );
}

/* ── อ่านทีละหัวข้อ: กดต่อไป = เรียนหัวข้อนั้นแล้ว ── */
function Reader({ unit, start, c, group, mark, onClose, note }) {
    const parts = useMemo(() => B.parts(c), [c]);
    const [i, setI] = useState(Math.min(start, parts.length - 1));
    const p = parts[i], last = i + 1 >= parts.length, n = c.quiz.length;
    const on = () => { mark(unit + '@' + p.h, last && !n); if (!last) setI(i + 1); else if (n) go('q/' + unit); else onClose(); };
    return (
        <Player group={group} n={parts.length + (n ? 1 : 0)} i={i} onClose={onClose} foot={<>
            {i > 0 && <button className="btn" data-k="prev" onClick={() => setI(i - 1)}>{T('prev')}</button>}
            <button className="btn primary" data-k={last ? 'quiz' : 'fwd'} onClick={on}>{last ? (n ? T('practice', { n }) : T('back')) : T('fwd')}</button>
        </>}>
            <p className="kd"><C>{B.unitTitle(unit)}</C></p>
            <h1 tabIndex="-1">{p.h ? <C>{p.h}</C> : T('summary')}</h1>
            <div className="bz-read" data-i18n-skip="">
                {i === 0 && c.overview && <p>{c.overview}</p>}
                <div dangerouslySetInnerHTML={{ __html: mdToHtml(p.md) }} />
                {last && c.keyConcepts && c.keyConcepts.length > 0 && <ul>{c.keyConcepts.map((k, j) => <li key={j}>{k}</li>)}</ul>}
            </div>
            {note}
        </Player>
    );
}

/* ── คำถาม: reveal = เฉลยทันที (ท้ายบท/ทบทวน) ไม่งั้นเฉลยตอนจบ (ทดสอบท้ายระดับ/สอบรวม) ──
   record(ข้อ, ถูกไหม) ต่อข้อ · onDone(answers) ครั้งเดียวเมื่อตอบข้อสุดท้าย · saved/keep = ทำค้างแล้วกลับมาต่อ (คำถามท้ายบท) · after = ปุ่มหลักหลังจบ · รอบ "ทำเฉพาะข้อที่ผิด" ไม่บันทึกอะไร */
function Run({ items, title, group, reveal, record, onDone, onExit, saveTyped, saved, keep, after }) {
    const [round, setRound] = useState({ items, practice: false });
    // ต่อได้เฉพาะเมื่อข้อที่ตอบไว้ยังตรงกับชุดคำถามตอนนี้
    const [answers, setAnswers] = useState(() => {
        const a = (saved && saved.a) || [];
        return a.length < items.length && a.every((v, j) => v.k === items[j].key) ? a.map((v, j) => ({ q: items[j], unit: items[j].unit, ok: v.ok, given: v.given })) : [];
    });
    const [i, setI] = useState(answers.length);
    const [typing, setTyping] = useState(false);
    const [picked, setPicked] = useState(null); // ตัวเลือกที่แตะ (ลำดับเดิมในข้อมูล)
    const [text, setText] = useState('');
    const [shown, setShown] = useState(false);
    const nextBtn = useRef(null);
    const q = round.items[i], last = i + 1 >= round.items.length;
    const order = useMemo(() => shuffled([0, 1, 2, 3]), [round, i]); // เฉลยเดิมอยู่ตัวแรกบ่อย จึงสลับทุกครั้ง
    useEffect(() => { if (shown && !typing && nextBtn.current) nextBtn.current.focus(); }, [shown]);

    const mark = (ok, given) => {
        if (!round.practice) record(q, ok);
        const all = answers.concat({ q, unit: q.unit, ok, given });
        setAnswers(all);
        if (!round.practice) {
            if (last) onDone(all);
            if (keep) keep(last ? null : { a: all.map(v => ({ k: v.q.key, ok: v.ok, given: v.given })) });
        }
    };
    const advance = () => {
        setPicked(null); setText(''); setShown(false); setI(i + 1);
    };
    const check = () => { setShown(true); mark(picked === q.answer, q.options[picked]); };
    const selfMark = (ok) => { if (saveTyped) saveTyped(q, text.trim()); mark(ok, text.trim()); advance(); };
    const restart = (list, practice) => { setRound({ items: list, practice }); setAnswers([]); setPicked(null); setText(''); setShown(false); setI(0); };

    if (!q) {
        const ok = answers.filter(a => a.ok).length, wrong = answers.filter(a => !a.ok).map(a => a.q);
        return (
            <Player group={group} n={round.items.length} i={round.items.length} onClose={onExit} foot={<>
                {wrong.length > 0
                    ? <button className="btn" data-k="retry-wrong" onClick={() => restart(wrong, true)}>{T('retryWrong', { n: wrong.length })}</button>
                    : <button className="btn" data-k="retry" onClick={() => restart(items, false)}>{T('again')}</button>}
                <button className="btn primary" data-k="exit" onClick={after || onExit}>{T(after ? 'nextLesson' : 'back')}</button>
            </>}>
                <div className="bz-bill" data-k="result">
                    <p className="kd">{title}</p>
                    <h1 className="bz-score" tabIndex="-1">{T('score', { s: ok, n: answers.length })}</h1>
                    <ol className="bz-res" data-i18n-skip="">
                        {answers.map((a, n) => (
                            <li key={n}>
                                <h3>{a.q.q}</h3>
                                <p className={a.ok ? 'ok' : 'no'}>{T('yours', { a: a.given })}</p>
                                {(!a.ok || a.given !== a.q.options[a.q.answer]) && <p>{T('correctIs', { a: a.q.options[a.q.answer] })}</p>}
                                {a.q.why && <p className="bz-sub">{a.q.why}</p>}
                            </li>
                        ))}
                    </ol>
                </div>
            </Player>
        );
    }
    const good = picked === q.answer, fact = <C><strong>{q.options[q.answer]}</strong>{q.why ? ' ' + q.why : ''}</C>;
    let msg = null, foot;
    if (typing) {
        msg = shown && <><b>{T('answer')}</b>{fact}</>;
        foot = shown
            ? <><button className="btn" data-k="missed" onClick={() => selfMark(false)}>{T('missed')}</button><button className="btn primary" data-k="gotit" onClick={() => selfMark(true)}>{T('gotIt')}</button></>
            : <><button className="btn" data-k="mode" onClick={() => setTyping(false)}>{T('pickMode')}</button><button className="btn primary" data-k="show" disabled={!text.trim()} onClick={() => setShown(true)}>{T('show')}</button></>;
    } else {
        msg = shown && <><b>{T(good ? 'correct' : 'notYet')}</b>{good ? <C>{q.why}</C> : fact}</>;
        foot = <>
            {!shown && <button className="btn" data-k="mode" onClick={() => { setPicked(null); setTyping(true); }}>{T('typeMode')}</button>}
            {reveal && !shown
                ? <button className="btn primary" data-k="check" disabled={picked == null} onClick={check}>{T('check')}</button>
                : <button className="btn primary" ref={nextBtn} data-k="next" disabled={picked == null} onClick={() => { if (!reveal) mark(good, q.options[picked]); advance(); }}>{T(last ? 'finish' : 'next')}</button>}
        </>;
    }
    return (
        <Player group={group} n={round.items.length} i={i} onClose={onExit} closeKey="leave" tone={shown && !typing ? (good ? 'ok' : 'no') : ''} msg={msg} foot={foot}>
            <div data-k="run">
                <p className="kd">{title} · {T('qOf', { i: i + 1, n: round.items.length })}</p>
                <h1 tabIndex="-1" data-i18n-skip="">{q.q}</h1>
            </div>
            {typing
                ? <textarea className="textarea" rows="4" data-k="typed" aria-label={T('typed')} placeholder={T('typed')} value={text} readOnly={shown} onChange={e => setText(e.target.value)} />
                : <div className="bz-opts">{order.map(o => (
                    <button key={o} className={'btn bz-opt' + (shown && o === q.answer ? ' ok' : shown && o === picked ? ' no' : '')} data-k="opt" data-o={o} aria-pressed={picked === o} aria-disabled={shown} data-i18n-skip="" onClick={() => { if (!shown) setPicked(o); }}>
                        <i className="dot" />{q.options[o]}
                    </button>
                ))}</div>}
        </Player>
    );
}

function Note({ value, onChange }) {
    const [view, setView] = useState(false);
    const [open] = useState(!!value);
    return (
        <details className="disclosure" open={open} data-k="note-box">
            <summary>{T('note')}</summary>
            <div className="bz-stack">
                {view && value
                    ? <div className="bz-read" data-i18n-skip="" dangerouslySetInnerHTML={{ __html: mdToHtml(value) }} />
                    : <textarea className="textarea" rows="4" data-k="note" aria-label={T('note')} placeholder={T('notePh')} value={value} onChange={e => onChange(e.target.value)} />}
                {value && <div><button className="btn sm" data-k="note-view" onClick={() => setView(!view)}>{T(view ? 'noteEdit' : 'notePreview')}</button></div>}
            </div>
        </details>
    );
}

function App() {
    const [route, setRoute] = useState(here());
    const [course, setCourse] = useState(BUILTIN);
    const [net, setNet] = useState('loading'); // loading | off | none | ok | offline | bad
    const [, redraw] = useState(0);
    const [S, setS] = useState(() => Object.fromEntries(Object.keys(DEF).map(k => [k, read(k)])));
    const [query, setQuery] = useState('');
    const [noteQ, setNoteQ] = useState('');
    const [sel, setSel] = useState(null); // สายที่เลือกในแผนที่
    const [pickLine, setPickLine] = useState(false); // มือถือ: กางรายชื่อสาย
    const [exam, setExam] = useState(null);
    const [busy, setBusy] = useState(false);
    const [visit, setVisit] = useState(0); // เปิดหน้าคำถามใหม่ทุกครั้ง = รอบใหม่
    const file = useRef(null), ready = useRef(false);

    useEffect(() => OME_LANG.onChange(() => redraw(n => n + 1)), []);
    useEffect(() => {
        const onHash = () => { setRoute(here()); setExam(null); setVisit(v => v + 1); };
        window.addEventListener('hashchange', onHash);
        return () => window.removeEventListener('hashchange', onHash);
    }, []);
    useEffect(() => { window.scrollTo(0, forward ? 0 : scrolls[route] || 0); forward = false; }, [route]);
    const refresh = () => {
        setNet('loading');
        return B.load(BUILTIN).then(r => { ready.current = true; setCourse(r.course); setNet(r.state); });
    };
    useEffect(() => {
        B.cached(BUILTIN).then(c => { if (c && !ready.current) { ready.current = true; setCourse(c); } });
        refresh();
    }, []);

    const update = (k, fn) => { const v = fn(read(k)); if (write(k, v)) setS(s => ({ ...s, [k]: v })); };
    // XP กลางก่อนเขียนคีย์เดิม (learn-core ถ่ายยอดเดิมก่อนรวม XP ก้อนนี้)
    const gain = (n) => { if (window.LearnCore) LearnCore.award('biz', n); update('xp', x => x + n); };
    const lvOf = (u) => (S.mastery[u] && S.mastery[u].lv) || (S.completed['business:' + u] ? 1 : 0);

    const units = useMemo(() => B.units(course), [course]);
    const bank = useMemo(() => B.bank(course), [course]);
    const cards = useMemo(() => B.cards(course), [course]);
    const due = cards.filter(q => S.srs[q.key] && S.srs[q.key].due <= Date.now());
    const isDone = (l) => B.isDone(l, S.mastery, lvOf);
    const lessonsOf = useMemo(() => Object.fromEntries(B.FIELDS.map(f => [f.id, B.lessons(course, f.id)])), [course]);
    const all = Object.values(lessonsOf).flat(), doneN = all.filter(isDone).length;
    const nextIn = (fid) => lessonsOf[fid].find(l => !isDone(l)) || null;
    const fieldDone = (fid) => lessonsOf[fid].length > 0 && !nextIn(fid);

    const [page, ...rest] = route.split('/');
    const [unit, part] = rest.join('/').split('@');
    const fieldId = unit.split('/')[0], lab = page === 'l' && B.LABS[unit];
    const title = lab ? lab.title : { f: B.unitTitle(unit), u: B.unitTitle(unit), q: B.unitTitle(unit) }[page];
    useEffect(() => { document.title = (title ? title + ' | ' : '') + T('docTitle') + ' | Tanot'; });
    useEffect(() => {
        const u = lab ? 'lab:' + unit : page === 'u' && units.includes(unit) && unit;
        if (u) update('last', () => ({ u, at: Date.now() }));
    }, [route, units]);

    const keep = (k) => (v) => update('resume', r => { const o = { ...r }; if (v) o[k] = { ...v, at: Date.now() }; else delete o[k]; return o; });
    const grade = (xp) => (q, ok) => {
        update('srs', s => ({ ...s, [q.key]: LearnCore.lbeNext(s[q.key], ok, Date.now()) }));
        if (ok) gain(xp);
    };
    const saveTyped = (q, text) => update('written', w => ({ ...w, [q.key.replace(/^business:/, '')]: text }));
    const setMastery = (patch) => update('mastery', m => {
        const out = { ...m };
        Object.keys(patch).forEach(u => { out[u] = { ...out[u], ...patch[u], at: Date.now() }; });
        return out;
    });
    const finishUnit = (u) => (answers) => {
        setMastery({ [u]: { lv: B.afterUnit(lvOf(u), answers.filter(a => a.ok).length, answers.length) } });
        if (!u.includes('/')) update('completed', c => ({ ...c, ['business:' + u]: true }));
    };
    const finishTest = (f, k, ids) => (answers) => {
        const up = B.afterTest(lvOf, ids, answers), patch = {};
        Object.keys(up).forEach(u => { patch[u] = { lv: up[u] }; });
        const ok = answers.filter(a => a.ok).length, n = answers.length, key = f + '#' + k, old = read('mastery')[key];
        patch[key] = old && old.ok / old.n > ok / n ? {} : { ok, n };
        setMastery(patch);
    };
    const finishExam = (t0) => (answers) => update('exams', list => [{
        date: new Date().toISOString(), score: answers.filter(a => a.ok).length, total: answers.length, sec: Math.round((Date.now() - t0) / 1000)
    }, ...list].slice(0, 50));

    const importFile = async (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (!f) return;
        setBusy(true);
        try {
            const p = await B.prepare(await f.text(), BUILTIN);
            if (await tanotConfirm(T('importQ', { f: p.fields, q: p.questions }))) {
                await B.upload(p.course);
                ready.current = true; setCourse(p.course); setNet('ok');
                // หน้าแรกจำยอดรวมไว้ 14 วัน — ล้างเฉพาะของธุรกิจให้นับใหม่
                if (window.TanotData && TanotData.update) TanotData.update('tanot:home:cache', c => { if (!c) return undefined; delete c.biz; return c; });
                tanotToast(T('importOk', { f: p.fields }), 'ok');
            }
        } catch (err) {
            await tanotAlert(T({ bad: 'errBad', order: 'errOrder' }[err.code] || 'errNet', { w: err.where || '' }));
        }
        setBusy(false);
    };
    const importBtn = (cls) => <button className={'btn ' + cls} data-k="import" disabled={busy} onClick={() => file.current.click()}><Icon n="upload" />{T('import')}</button>;

    const tab = (id, key, extra) => (
        <button className={'tab' + (route === id ? ' on' : '')} data-k={'tab-' + (id || 'map')} aria-current={route === id ? 'page' : undefined} onClick={() => go(id)}>{T(key)}{extra}</button>
    );
    const back = (to, label) => <button className="bz-back btn ghost sm" data-k="back" onClick={() => go(to)}><Icon n="chevron-left" />{label}</button>;
    const wait = <div className="empty" role="status"><span className="spinner" aria-hidden="true" /><p>{T('loading')}</p></div>;
    const pending = net === 'loading' && !ready.current;

    /* ── แผนที่: สาย (กลุ่มวิชา) → สถานี (สาขา) → หน้าสาขา ── */
    const en = OME_I18N.lang() === 'en';
    const lastField = S.last && (/^lab:/.test(S.last.u) ? (B.LABS[S.last.u.slice(4)] || {}).field : S.last.u.split('/')[0]);
    const suggest = () => {
        const at = Math.max(0, B.FIELDS.findIndex(f => f.id === lastField));
        return (B.FIELDS.slice(at).concat(B.FIELDS.slice(0, at)).find(f => nextIn(f.id)) || B.FIELDS[at]).id;
    };
    // เรียนวันนี้ = ข้อที่ค้างนานสุดไม่เกิน 8 ข้อ แล้วต่อบทถัดไป 1 บท
    const today = due.slice().sort((a, b) => S.srs[a.key].due - S.srs[b.key].due).slice(0, 8);
    const nextL = nextIn(suggest());
    const todayView = () => {
        const d0 = new Date().setHours(0, 0, 0, 0), did = all.filter(l => S.mastery[l.id] && S.mastery[l.id].at >= d0 && isDone(l)).length;
        if (!today.length && !nextL) return null;
        const hf = B.field(suggest()), hl = nextL && nextL.kind === 'lab' && LAB.get(nextL.id.slice(4)), cont = nextL && S.resume[nextL.to];
        return (
            <section className="bz-today bz-c" data-bz={hf.group} data-k="today-box">
                <div className="in">
                    <div className="g" aria-hidden="true" data-i18n-skip="">{hl
                        ? <span dangerouslySetInnerHTML={{ __html: hl.sim.svg(hl.full(hl.nodes[2][4])) }} /> : <Scene g={hf.group} />}</div>
                    <div className="tx">
                        <p className="bz-sub"><C>{hf.title}</C></p>
                        <h2>{nextL ? titleOf(nextL) : T('tabReview')}</h2>
                        {(did > 0 || today.length > 0 || cont) && <p className="st">{did > 0 && <span>{T('todayDone', { n: did })}</span>}
                            {today.length > 0 && <span>{T('todayRev', { n: today.length })}</span>}
                            {cont && <span>{T('todayGo')}</span>}</p>}
                        <button className="btn primary" data-k="today" onClick={() => go(today.length ? 'today' : nextL.to)}>{T(did ? 'resume' : 'today')}</button>
                    </div>
                </div>
            </section>
        );
    };
    const netBox = (net === 'none' || net === 'offline' || net === 'bad') && (
        <div className={'callout bz-net' + (net === 'none' ? ' info' : ' warn')} role="status" data-k="net">
            <p>{T({ none: 'none', offline: 'offline', bad: 'badRemote' }[net], { n: units.length })}</p>
            {net === 'offline' ? <button className="btn sm" data-k="reload" onClick={refresh}>{T('retry')}</button> : importBtn('sm')}
        </div>
    );
    const searchView = (q) => {
        const rows = B.FIELDS.map(f => {
            const hits = f.levels.flat().filter(t => t.title.toLowerCase().includes(q));
            return hits.length || f.title.toLowerCase().includes(q) ? { f, hits } : null;
        }).filter(Boolean);
        return rows.length ? <div className="list plain">{rows.map(({ f, hits }) => (
            <button key={f.id} className="list-row" data-k="field" data-id={f.id} onClick={() => go('f/' + f.id)}>
                <span className="grow"><C>{f.title}</C>{hits.length > 0 && <small data-i18n-skip="">{hits.map(t => t.title).join(' · ')}</small>}</span>
            </button>
        ))}</div> : <div className="empty"><p>{T('noMatch', { q: query.trim() })}</p></div>;
    };
    const mapView = () => {
        const q = query.trim().toLowerCase();
        const g = B.GROUPS.find(x => x[0] === (sel || B.field(suggest()).group)), mine = B.FIELDS.filter(f => f.group === g[0]);
        return (
            <>
                {netBox}
                {todayView()}
                <div className="bz-map">
                    <h2 className="bz-pick bz-c" data-bz={g[0]}><button className="btn" data-k="lines" aria-expanded={pickLine} aria-controls="bz-lines" onClick={() => setPickLine(!pickLine)}>
                        <Icon n={GICON[g[0]]} /><span>{g[en ? 2 : 1]}</span><Icon n="chevron-down" /></button></h2>
                    <div className={'bz-lines' + (pickLine ? ' open' : '')} id="bz-lines">
                    <input className="input bz-search" type="search" data-k="search" aria-label={T('search')} placeholder={T('search')} value={query} onChange={e => setQuery(e.target.value)} />
                    <nav aria-label={T('lines')} className={q ? 'q' : ''}>{B.GROUPS.map(x => {
                        const fs = B.FIELDS.filter(f => f.group === x[0]), on = x[0] === g[0];
                        return <button key={x[0]} className={'btn bz-c' + (on ? ' primary' : '')} data-bz={x[0]} data-k="line" aria-pressed={on}
                            onClick={() => {
                                setSel(x[0]); setQuery(''); setPickLine(false);
                                if (pickLine) document.querySelector('.bz-pick .btn').focus();
                            }}>
                            <Icon n={GICON[x[0]]} />{x[en ? 2 : 1]}<small>{fs.filter(f => fieldDone(f.id)).length}/{fs.length}</small></button>;
                    })}</nav></div>
                    {q ? <section>{searchView(q)}</section> : <section className="bz-c" data-bz={g[0]}>
                        <h2 className="bz-line">{g[en ? 2 : 1]}</h2>
                        <div className="bz-path">{mine.map(f => {
                            const ls = lessonsOf[f.id], d = ls.filter(isDone).length, labId = ls[0] && ls[0].kind === 'lab' && ls[0].id.slice(4);
                            return (
                                <section key={f.id} className={'bz-st' + (labId ? ' th' : '') + (fieldDone(f.id) ? ' full' : d ? ' half' : '')}>
                                    <button className="btn ghost" data-k="station" data-id={f.id} onClick={() => go('f/' + f.id)}><C>{f.title}</C>
                                        {d > 0 && <small>{T('nUnits', { d, n: ls.length })}</small>}{labId && <Thumb id={labId} />}</button>
                                </section>
                            );
                        })}</div>
                    </section>}
                </div>
            </>
        );
    };
    const titleOf = (l) => l.kind === 'quiz' ? T('fieldQuiz') : l.title ? <C>{l.title}</C> : T('summary');

    /* ── หน้าสาขา: บทตามลำดับ + หัวข้อทั้งหลักสูตร ── */
    const fieldView = (f) => {
        const c = course[f.id], ls = lessonsOf[f.id].filter(l => l.kind !== 'topic'), next = nextIn(f.id), any = units.some(u => u.startsWith(f.id + '/'));
        return (
            <div className="bz-c bz-field" data-bz={f.group}>
                {back('', T('title'))}
                <div className="bz-fh"><Scene g={f.group} /><h1 data-i18n-skip="">{f.title}</h1>
                {c && c.overview && <p data-i18n-skip="">{c.overview}</p>}
                {next && <div><button className="btn primary" data-k="field-start" onClick={() => go(next.to)}>{T(lessonsOf[f.id].some(isDone) ? 'resume' : 'start')}</button></div>}</div>
                {ls.length > 0 && <section>
                    <h2>{T('lessons')}</h2>
                    <div className="bz-path">{ls.map(l => (
                        <section key={l.id} className={'bz-st' + (l.kind === 'lab' ? ' th' : '') + (isDone(l) ? ' full' : '')}>
                            <button className="btn ghost" data-k="lesson" data-id={l.id} onClick={() => go(l.to)}><span>{titleOf(l)}{isDone(l) && <span className="sr-only"> {T('learned')}</span>}</span>
                                {l.kind === 'quiz' ? (lvOf(f.id) ? <Lvl n={lvOf(f.id)} /> : <small>{T('nQ', { n: l.n })}</small>) : l.kind === 'lab' ? <Thumb id={l.id.slice(4)} /> : null}</button>
                        </section>
                    ))}</div>
                </section>}
                <details className="disclosure" open={any || !ls.length}>
                    <summary>{T('course')}</summary>
                    {f.levels.map((topics, k) => {
                        const ids = topics.map(t => f.id + '/' + t.id).filter(u => units.includes(u));
                        const pool = ids.reduce((n, u) => n + B.questions(course, u).length, 0), best = S.mastery[f.id + '#' + k];
                        const pass = best && best.ok / best.n >= B.PASS;
                        return (
                            <section key={k} className="bz-lv">
                                <h3>{T('lv' + k)}</h3>
                                <div className="list plain">
                                    {topics.map(t => {
                                        const u = f.id + '/' + t.id;
                                        // ยังไม่มีเนื้อหา = บรรทัดหัวข้อเฉยๆ ไม่ใช่ปุ่ม
                                        return ids.includes(u)
                                            ? <button key={u} className="list-row" data-k="topic" data-id={u} onClick={() => go('u/' + u)}><span className="grow"><C>{t.title}</C></span><Lvl n={lvOf(u)} /></button>
                                            : <div key={u} className="list-row" data-i18n-skip=""><span className="grow">{t.title}</span></div>;
                                    })}
                                    {pool >= 8 && <button className="list-row" data-k="leveltest" onClick={() => go(`t/${f.id}/${k}`)}><span className="grow"><strong>{T('levelTest')}</strong></span><span className="end">{best ? `${best.ok}/${best.n}${pass ? ' ' + T('passed') : ''}` : T('nQ', { n: Math.min(10, pool) })}</span></button>}
                                </div>
                            </section>
                        );
                    })}
                </details>
            </div>
        );
    };

    const readView = () => {
        const p = unit.split('/'), c = p[1] ? course[p[0]].lessons[p[1]] : course[p[0]], noteKey = 'business:' + unit;
        const parts = B.parts(c), from = part != null ? +part || 0 : Math.max(0, parts.findIndex(x => !S.mastery[unit + '@' + x.h]));
        return <Reader key={route} unit={unit} start={from} c={c} group={B.field(p[0]).group} onClose={() => go('f/' + p[0])}
            mark={(id, end) => setMastery({ [id]: {}, ...(end ? { [unit]: { lv: Math.max(1, lvOf(unit)) } } : {}) })}
            note={<Note value={(S.notes[noteKey] && S.notes[noteKey].text) || ''} onChange={text => update('notes', m => ({ ...m, [noteKey]: { text, updatedAt: Date.now() } }))} />} />;
    };
    const labView = () => {
        const f = lab.field, lid = 'lab:' + unit;
        return <Lab key={route} id={unit} group={B.field(f).group} record={grade(100)} onClose={() => go('f/' + f)} saved={S.resume[route]} keep={keep(route)}
            finish={ok => setMastery({ [lid]: { lv: Math.max(lvOf(lid), ok ? 2 : 1) } })} next={lessonsOf[f].find(l => l.id !== lid && !isDone(l))} />;
    };

    const notesView = () => {
        const q = noteQ.trim().toLowerCase();
        const all = Object.keys(S.notes).filter(k => /^business:/.test(k) && S.notes[k] && (S.notes[k].text || '').trim())
            .map(k => ({ u: k.slice(9), text: S.notes[k].text, at: S.notes[k].updatedAt || 0 })).sort((a, b) => b.at - a.at);
        const list = all.filter(n => !q || (n.text + ' ' + B.unitTitle(n.u)).toLowerCase().includes(q));
        if (!all.length) return <div className="empty"><Icon n="notebook" /><p>{T('noNotes')}</p></div>;
        return (
            <>
                <input className="input" type="search" data-k="notesQuery" style={{ width: '100%', marginBottom: 'var(--ome-sp-3)' }} aria-label={T('findNotes')} placeholder={T('findNotes')} value={noteQ} onChange={e => setNoteQ(e.target.value)} />
                {list.length ? <div className="list plain">{list.map(n => (
                    <button key={n.u} className="list-row" data-k="noteRow" onClick={() => go((units.includes(n.u) ? 'u/' : 'f/') + n.u)}>
                        <span className="grow"><C>{B.unitTitle(n.u)}</C><small data-i18n-skip="">{n.text.replace(/[#*`=]/g, '').trim().slice(0, 90)}</small></span>
                        <span className="end">{n.at ? OME_I18N.date(n.at) : ''}</span>
                    </button>
                ))}</div> : <div className="empty"><p>{T('noMatch', { q: noteQ.trim() })}</p></div>}
            </>
        );
    };

    const examView = () => (
        <div className="bz-stack">
            <div className="bz-foot">
                <button className="btn primary" data-k="start10" onClick={() => setExam({ t0: Date.now(), items: shuffled(bank).slice(0, 10) })}>{T('exam10')}</button>
                <button className="btn" data-k="start20" onClick={() => setExam({ t0: Date.now(), items: shuffled(bank).slice(0, 20) })}>{T('exam20')}</button>
            </div>
            <section>
                <h2 style={{ paddingBottom: 'var(--ome-sp-2)' }}>{T('recent')}</h2>
                {S.exams.length ? <div className="list plain">{S.exams.slice(0, 10).map(e => (
                    <div className="list-row" key={e.date}><span className="grow">{OME_I18N.date(e.date)}</span><span className="end">{T('mins', { m: Math.floor(e.sec / 60), s: String(e.sec % 60).padStart(2, '0') })}</span><strong>{e.score}/{e.total}</strong></div>
                ))}</div> : <p className="bz-sub">{T('noExam')}</p>}
            </section>
        </div>
    );

    const soon = cards.reduce((m, q) => { const d = S.srs[q.key] && S.srs[q.key].due; return d && (!m || d < m) ? d : m; }, 0);
    const body = () => {
        const f = B.field(fieldId);
        if (page === '') return mapView();
        if (page === 'notes') return notesView();
        if (page === 'f' && f) return fieldView(f);
        if (lab) return labView();
        if (pending) return wait; // ชุดจาก Cloudflare ยังไม่มา — ไม่เริ่มคำถามด้วยชุดเก่า
        if (page === 'u' && units.includes(unit)) return readView();
        if (page === 'q' && units.includes(unit)) return <Run key={visit} group={f.group} title={<C>{B.unitTitle(unit)}</C>} items={B.questions(course, unit)} reveal record={grade(100)} saveTyped={saveTyped} saved={S.resume[route]} keep={keep(route)} onDone={finishUnit(unit)} onExit={() => go('f/' + fieldId)} />;
        if (page === 't' && f && f.levels[rest[1]]) {
            const ids = f.levels[rest[1]].map(t => f.id + '/' + t.id).filter(u => units.includes(u));
            const pool = ids.flatMap(u => B.questions(course, u));
            if (pool.length >= 8) return <Run key={visit} group={f.group} title={T('levelTestOf', { l: T('lv' + rest[1]) })} items={shuffled(pool).slice(0, 10)} record={grade(20)} onDone={finishTest(f.id, rest[1], ids)} onExit={() => go('f/' + f.id)} />;
        }
        if (page === 'today') return <Review key={visit} title={T('today')} due={today} soon={soon} record={grade(30)} onExit={() => go('')} next={nextL} />;
        if (page === 'review') return <Review key={visit} due={due} soon={soon} record={grade(30)} onExit={() => go('')} />;
        if (page === 'exam') return exam ? <Run title={T('tabExam')} items={exam.items} record={grade(20)} onDone={finishExam(exam.t0)} onExit={() => setExam(null)} /> : examView();
        return <div className="empty"><p>{T('notFound')}</p><button className="btn" onClick={() => go('')}>{T('tabMap')}</button></div>;
    };
    const top = ['', 'today', 'review', 'exam', 'notes'].includes(route);
    return (
        <main className="page bz">
            {top && <>
                <div className="bz-head"><h1>{T('title')}</h1>{route === '' && <span className="bz-sub" data-k="total">{T('doneOf', { d: doneN, n: all.length })}</span>}</div>
                <nav className="tabs" aria-label={T('views')}>
                    {tab('', 'tabMap')}
                    {tab('review', 'tabReview', due.length > 0 && <span className="badge accent" style={{ marginInlineStart: 'var(--ome-sp-2)' }}>{due.length}</span>)}
                    {tab('exam', 'tabExam')}
                    {tab('notes', 'tabNotes')}
                </nav>
            </>}
            {body()}
            {net === 'ok' && route === '' && <div className="bz-import">{importBtn('ghost sm')}</div>}
            <input ref={file} type="file" accept=".json,application/json" hidden data-k="import-file" onChange={importFile} />
        </main>
    );
}
// จำกองตอนเปิด — ตอบแล้วข้อหายจาก due แต่กองของรอบนี้ต้องคงเดิม
function Review({ title, due, soon, record, onExit, next }) {
    const [items] = useState(() => shuffled(due));
    const [after] = useState(next); // ตอบแล้วบทถัดไปอาจเปลี่ยน — ยึดบทที่เห็นตอนกด
    useEffect(() => { if (!items.length && after) location.replace('#' + after.to); }, []); // เปิดลิงก์เดิมตอนไม่มีข้อค้าง
    return items.length
        ? <Run title={title || T('tabReview')} after={after && (() => go(after.to))} items={items} reveal record={record} onDone={() => {}} onExit={onExit} />
        : <div className="empty"><Icon n="check" /><p>{T('noDue')}</p>{soon > 0 && <p className="bz-sub" data-k="next-due">{T('nextDue', { d: OME_I18N.date(soon) })}</p>}</div>;
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
