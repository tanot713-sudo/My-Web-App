// ห้องเรียนธุรกิจ — แผนที่สาขา → หน้าสาขา (เส้นทางสามระดับ) → อ่าน → คำถาม · เนื้อหาและลำดับอยู่ที่ biz-content.js (TanotBiz)
// หน้าจออยู่ใน hash: '' แผนที่ · f/<สาขา> · u/<หน่วย> อ่าน · q/<หน่วย> คำถามท้ายบท · t/<สาขา>/<0-2> ทดสอบท้ายระดับ · review · exam · notes
// หน่วย (unit) = '<สาขา>' (บทสรุปทั้งสาขา) หรือ '<สาขา>/<บท>'
const { useState, useEffect, useRef, useMemo } = React;
const B = window.TanotBiz;
const BUILTIN = JSON.parse(document.getElementById('course-data').textContent).business;

const T = OME_I18N.scope('lbe-business', {
    th: {
        title: 'ธุรกิจ', docTitle: 'ห้องเรียนธุรกิจ', views: 'มุมมอง',
        tabMap: 'สาขา', tabReview: 'ทบทวน', tabExam: 'สอบรวม', tabNotes: 'โน้ต',
        start: 'เริ่มเรียน', resume: 'เรียนต่อ', read: 'อ่าน', practice: 'ทำคำถาม {n} ข้อ',
        doneOf: 'เรียนแล้ว {d} จาก {n}', search: 'ค้นสาขาหรือบทเรียน', noMatch: 'ไม่พบ "{q}"',
        nQ: '{n} ข้อ', nTopics: '{n} หัวข้อ', nUnits: '{d}/{n} บท',
        lv0: 'พื้นฐาน', lv1: 'กลาง', lv2: 'สูง',
        m0: 'ยังไม่เริ่ม', m1: 'กำลังฝึก', m2: 'คล่อง', m3: 'แม่น',
        summary: 'บทสรุปทั้งสาขา', levelTest: 'ทดสอบท้ายระดับ', levelTestOf: 'ทดสอบท้ายระดับ{l}', passed: 'ผ่าน',
        keys: 'ใจความหลัก', note: 'โน้ต', notePh: 'จดสิ่งที่อยากจำ', notePreview: 'ดูตัวอย่าง', noteEdit: 'แก้ไข', toc: 'ในบทนี้',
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
        tabMap: 'Subjects', tabReview: 'Review', tabExam: 'Exam', tabNotes: 'Notes',
        start: 'Start', resume: 'Continue', read: 'Read', practice: 'Answer {n} questions',
        doneOf: '{d} of {n} studied', search: 'Search subjects or lessons', noMatch: 'Nothing matches "{q}"',
        nQ: '{n} questions', nTopics: '{n} topics', nUnits: '{d}/{n} lessons',
        lv0: 'Basic', lv1: 'Intermediate', lv2: 'Advanced',
        m0: 'Not started', m1: 'Practising', m2: 'Fluent', m3: 'Mastered',
        summary: 'Subject summary', levelTest: 'Level test', levelTestOf: '{l} level test', passed: 'passed',
        keys: 'Key points', note: 'Notes', notePh: 'Write what you want to remember', notePreview: 'Preview', noteEdit: 'Edit', toc: 'In this lesson',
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
const DEF = { xp: 1250, written: {}, completed: {}, notes: {}, srs: {}, exams: [], mastery: {}, last: null };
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
    escapeHtml(src || '').split('\n').forEach(raw => {
        const l = raw.trimEnd();
        const h = /^(#{1,3})\s+(.*)/.exec(l);
        if (h) { end(); const d = h[1].length === 3 ? 3 : 2; html += `<h${d}${d === 2 && prefix ? ` id="${prefix}${n++}"` : ''}>${inline(h[2])}</h${d}>`; }
        else if (/^[-*]\s/.test(l)) li('ul', l.slice(2));
        else if (/^\d+\.\s/.test(l)) li('ol', l.replace(/^\d+\.\s/, ''));
        else if (l === '') end();
        else { end(); html += '<p>' + inline(l) + '</p>'; }
    });
    end();
    return html;
}
const headings = (src) => String(src || '').split('\n').filter(l => /^#{1,2}\s/.test(l)).map(l => l.replace(/^#+\s+/, '').replace(/[*`=]/g, ''));

const Icon = ({ n }) => <svg className="ome-icon" aria-hidden="true"><use href={'icons.svg#i-' + n} /></svg>;
// เนื้อหาบทเรียน/โน้ต ไม่แปลตามภาษาของ UI
const C = ({ children }) => <span data-i18n-skip="">{children}</span>;
const Lvl = ({ n }) => <span className="bz-lvl" role="img" aria-label={T('m' + n)}>{[1, 2, 3].map(i => <i key={i} className={i <= n ? 'on' : ''} />)}</span>;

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

/* ── คำถาม: reveal = เฉลยทันที (ท้ายบท/ทบทวน) ไม่งั้นเฉลยตอนจบ (ทดสอบท้ายระดับ/สอบรวม) ──
   record(ข้อ, ถูกไหม) ต่อข้อ · onDone(answers) ครั้งเดียวตอนจบ · รอบ "ทำเฉพาะข้อที่ผิด" ไม่บันทึกอะไร */
function Run({ items, title, reveal, record, onDone, onExit, saveTyped }) {
    const [round, setRound] = useState({ items, practice: false });
    const [i, setI] = useState(0);
    const [answers, setAnswers] = useState([]);
    const [typing, setTyping] = useState(false);
    const [picked, setPicked] = useState(null); // ตัวเลือกที่แตะ (ลำดับเดิมในข้อมูล)
    const [text, setText] = useState('');
    const [shown, setShown] = useState(false);
    const head = useRef(null), nextBtn = useRef(null), moved = useRef(false);
    const q = round.items[i], last = i + 1 >= round.items.length;
    const order = useMemo(() => shuffled([0, 1, 2, 3]), [round, i]); // เฉลยเดิมอยู่ตัวแรกบ่อย จึงสลับทุกครั้ง
    useEffect(() => { if (moved.current && head.current) { window.scrollTo(0, 0); head.current.focus({ preventScroll: true }); } moved.current = true; }, [i, round]);
    useEffect(() => { if (shown && !typing && nextBtn.current) nextBtn.current.focus(); }, [shown]);

    const mark = (ok, given) => {
        if (!round.practice) record(q, ok);
        const all = answers.concat({ q, unit: q.unit, ok, given });
        setAnswers(all);
        return all;
    };
    const advance = (all) => {
        if (last && !round.practice) onDone(all);
        setPicked(null); setText(''); setShown(false); setI(i + 1);
    };
    const pick = (o) => {
        if (shown) return;
        setPicked(o);
        if (reveal) { setShown(true); mark(o === q.answer, q.options[o]); }
    };
    const selfMark = (ok) => { if (saveTyped) saveTyped(q, text.trim()); advance(mark(ok, text.trim())); };
    const restart = (list, practice) => { setRound({ items: list, practice }); setAnswers([]); setPicked(null); setText(''); setShown(false); setI(0); };

    if (!q) {
        const ok = answers.filter(a => a.ok).length, wrong = answers.filter(a => !a.ok).map(a => a.q);
        return (
            <section className="bz-run" data-k="result">
                <h1 ref={head} tabIndex="-1">{title}</h1>
                <p className="bz-score" role="status">{T('score', { s: ok, n: answers.length })}</p>
                <div className="bz-foot">
                    <button className="btn primary" data-k="exit" onClick={onExit}>{T('back')}</button>
                    {wrong.length > 0
                        ? <button className="btn" data-k="retry-wrong" onClick={() => restart(wrong, true)}>{T('retryWrong', { n: wrong.length })}</button>
                        : <button className="btn" data-k="retry" onClick={() => restart(items, false)}>{T('again')}</button>}
                </div>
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
            </section>
        );
    }
    return (
        <section className="bz-run" data-k="run">
            <div>
                <button className="bz-back btn ghost sm" data-k="leave" onClick={onExit}><Icon n="chevron-left" />{T('back')}</button>
                <p className="bz-sub">{title} · {T('qOf', { i: i + 1, n: round.items.length })}</p>
                <div className="meter sm" style={{ marginTop: 'var(--ome-sp-2)' }}><i style={{ width: (i / round.items.length * 100) + '%' }} /></div>
            </div>
            <h1 ref={head} tabIndex="-1" style={{ fontSize: 'var(--ome-fs-xl)' }} data-i18n-skip="">{q.q}</h1>
            {typing ? (
                <>
                    <textarea className="textarea" rows="4" data-k="typed" aria-label={T('typed')} placeholder={T('typed')} value={text} readOnly={shown} onChange={e => setText(e.target.value)} />
                    {shown && <div className="callout" role="status"><p className="bz-sub">{T('answer')}</p><p data-i18n-skip=""><strong>{q.options[q.answer]}</strong></p>{q.why && <p data-i18n-skip="">{q.why}</p>}</div>}
                    <div className="bz-foot">
                        {shown
                            ? <><button className="btn" data-k="missed" onClick={() => selfMark(false)}>{T('missed')}</button><button className="btn primary" data-k="gotit" onClick={() => selfMark(true)}>{T('gotIt')}</button></>
                            : <><button className="btn primary" data-k="show" disabled={!text.trim()} onClick={() => setShown(true)}>{T('show')}</button><button className="btn ghost" data-k="mode" onClick={() => setTyping(false)}>{T('pickMode')}</button></>}
                    </div>
                </>
            ) : (
                <>
                    <div className="bz-opts">
                        {order.map((o, n) => {
                            const ok = shown && o === q.answer, no = shown && o === picked && o !== q.answer;
                            return (
                                <button key={o} className={'btn bz-opt' + (ok ? ' ok' : no ? ' no' : '')} data-k="opt" data-o={o} aria-pressed={picked === o} aria-disabled={shown} onClick={() => pick(o)}>
                                    <span className="abc" data-i18n-skip="">{'กขคง'[n]}</span><C>{q.options[o]}</C>
                                    {(ok || no) && <span className="st">{T(ok ? 'right' : 'wrong')}</span>}
                                </button>
                            );
                        })}
                    </div>
                    {shown && q.why && <p className="callout" role="status" data-k="why" data-i18n-skip="">{q.why}</p>}
                    <div className="bz-foot">
                        {(shown || !reveal) && <button className="btn primary" ref={nextBtn} data-k="next" disabled={picked == null} onClick={() => advance(reveal ? answers : mark(picked === q.answer, q.options[picked]))}>{T(last ? 'finish' : 'next')}</button>}
                        {!shown && <button className="btn ghost" data-k="mode" onClick={() => { setPicked(null); setTyping(true); }}>{T('typeMode')}</button>}
                    </div>
                </>
            )}
        </section>
    );
}

function Note({ value, onChange }) {
    const [view, setView] = useState(false);
    return (
        <section className="bz-stack" style={{ gap: 'var(--ome-sp-2)' }}>
            <div className="bz-head" style={{ marginBottom: 0 }}>
                <h2 id="bz-note">{T('note')}</h2>
                {value && <button className="btn ghost sm" data-k="note-view" onClick={() => setView(!view)}>{T(view ? 'noteEdit' : 'notePreview')}</button>}
            </div>
            {view && value
                ? <div className="bz-read" data-i18n-skip="" dangerouslySetInnerHTML={{ __html: mdToHtml(value) }} />
                : <textarea className="textarea" rows="4" data-k="note" aria-labelledby="bz-note" placeholder={T('notePh')} value={value} onChange={e => onChange(e.target.value)} />}
        </section>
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
    const due = bank.filter(q => S.srs[q.key] && S.srs[q.key].due <= Date.now());
    const doneN = units.filter(u => lvOf(u) > 0).length;

    const [page, ...rest] = route.split('/');
    const unit = rest.join('/');
    const fieldId = rest[0];
    const title = { f: B.unitTitle(unit), u: B.unitTitle(unit), q: B.unitTitle(unit) }[page];
    useEffect(() => { document.title = (title ? title + ' | ' : '') + T('docTitle') + ' | Tanot'; });
    useEffect(() => { if (page === 'u' && units.includes(unit)) update('last', () => ({ u: unit, at: Date.now() })); }, [route, units]);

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

    /* ── แผนที่สาขา ── */
    const mapView = () => {
        const saved = S.last && units.includes(S.last.u) ? S.last.u : null;
        const at = saved ? units.indexOf(saved) : 0;
        const next = saved && lvOf(saved) < 2 ? saved : units.slice(at).concat(units.slice(0, at)).find(u => !lvOf(u)) || units[0];
        const q = query.trim().toLowerCase();
        const rowOf = (f) => {
            const c = course[f.id], mine = units.filter(u => u.split('/')[0] === f.id), d = mine.filter(u => lvOf(u)).length, all = f.levels.flat();
            const hits = q ? all.filter(t => t.title.toLowerCase().includes(q)) : [];
            if (q && !hits.length && !f.title.toLowerCase().includes(q)) return null;
            return (
                <button key={f.id} className="list-row" data-k="field" data-id={f.id} onClick={() => go('f/' + f.id)}>
                    <span className="grow"><C>{f.title}</C>{hits.length > 0 && <small data-i18n-skip="">{hits.map(t => t.title).join(' · ')}</small>}</span>
                    {!c ? <span className="end">{T('nTopics', { n: all.length })}</span>
                        : mine.length > 1 ? <span className="end">{T('nUnits', { d, n: mine.length })}</span>
                            : d ? <Lvl n={lvOf(f.id)} /> : <span className="end">{T('nQ', { n: c.quiz.length })}</span>}
                </button>
            );
        };
        const groups = B.GROUPS.map(g => ({ g, rows: B.FIELDS.filter(f => f.group === g[0]).map(rowOf).filter(Boolean) })).filter(x => x.rows.length);
        return (
            <>
                {(net === 'none' || net === 'offline' || net === 'bad') && (
                    <div className={'callout bz-next' + (net === 'none' ? ' info' : ' warn')} role="status" data-k="net">
                        <p>{T({ none: 'none', offline: 'offline', bad: 'badRemote' }[net], { n: units.length })}</p>
                        {net === 'offline' ? <button className="btn sm" data-k="reload" onClick={refresh}>{T('retry')}</button> : importBtn('sm')}
                    </div>
                )}
                <section className="card bz-next">
                    <div>
                        <h2 data-i18n-skip="">{B.unitTitle(next)}</h2>
                        <p className="bz-sub">{T('doneOf', { d: doneN, n: units.length })}</p>
                        <div className="meter sm"><i style={{ width: (doneN / units.length * 100) + '%' }} /></div>
                    </div>
                    <button className="btn primary" data-k="continue" onClick={() => go('u/' + next)}>{T(doneN || saved ? 'resume' : 'start')}</button>
                </section>
                <input className="input" type="search" data-k="search" style={{ width: '100%' }} aria-label={T('search')} placeholder={T('search')} value={query} onChange={e => setQuery(e.target.value)} />
                {groups.length ? <div className="bz-groups">{groups.map(x => (
                    <section className="bz-group" key={x.g[0]}><h2>{x.g[OME_I18N.lang() === 'en' ? 2 : 1]}</h2><div className="list plain">{x.rows}</div></section>
                ))}</div> : <div className="empty"><p>{T('noMatch', { q: query.trim() })}</p></div>}
            </>
        );
    };

    /* ── หน้าสาขา ── */
    const fieldView = (f) => {
        const c = course[f.id];
        const mine = units.filter(u => u.split('/')[0] === f.id);
        const next = mine.find(u => lvOf(u) < 2) || mine[0];
        return (
            <>
                {back('', T('title'))}
                <div className="bz-head"><h1 data-i18n-skip="">{f.title}</h1></div>
                <div className="bz-two">
                    {c && <aside className="bz-stack">
                        <section className="card bz-stack" style={{ gap: 'var(--ome-sp-3)' }}>
                            <h2>{next === f.id ? T('summary') : <C>{B.unitTitle(next)}</C>}</h2>
                            {next === f.id && <p data-i18n-skip="">{c.overview}</p>}
                            <button className="btn primary" data-k="field-start" onClick={() => go('u/' + next)}>{T(lvOf(next) ? 'resume' : 'start')}</button>
                            {next === f.id && c.quiz.length > 0 && <button className="btn" data-k="field-quiz" onClick={() => go('q/' + f.id)}>{T('practice', { n: c.quiz.length })}</button>}
                        </section>
                         {next !== f.id && <button className="btn" data-k="summary" onClick={() => go('u/' + f.id)}>{T('summary')}<Lvl n={lvOf(f.id)} /></button>}
                    </aside>}
                    <div>{f.levels.map((topics, k) => {
                        const ids = topics.map(t => f.id + '/' + t.id).filter(u => units.includes(u));
                        const pool = ids.reduce((n, u) => n + B.questions(course, u).length, 0), best = S.mastery[f.id + '#' + k];
                        const pass = best && best.ok / best.n >= B.PASS;
                        return (
                            <section key={k} className={'bz-lv' + (pass ? ' full' : '')}>
                                <h2>{T('lv' + k)}</h2>
                                <div className="list plain">
                                {topics.map(t => {
                                    const u = f.id + '/' + t.id;
                                    // ยังไม่มีเนื้อหา = บรรทัดหัวข้อเฉยๆ ไม่ใช่ปุ่ม
                                    return ids.includes(u)
                                        ? <button key={u} className="list-row" data-k="lesson" data-id={u} onClick={() => go('u/' + u)}><span className="grow"><C>{t.title}</C></span><Lvl n={lvOf(u)} /></button>
                                        : <div key={u} className="list-row" data-i18n-skip=""><span className="grow">{t.title}</span></div>;
                                })}
                                {pool >= 8 && <button className="list-row" data-k="leveltest" onClick={() => go(`t/${f.id}/${k}`)}><span className="grow"><strong>{T('levelTest')}</strong></span><span className="end">{best ? `${best.ok}/${best.n}${pass ? ' ' + T('passed') : ''}` : T('nQ', { n: Math.min(10, pool) })}</span></button>}
                                </div>
                            </section>
                        );
                    })}</div>
                </div>
            </>
        );
    };

    /* ── อ่าน ── */
    const readView = () => {
        const p = unit.split('/'), c = p[1] ? course[p[0]].lessons[p[1]] : course[p[0]], toc = headings(c.lesson);
        const noteKey = 'business:' + unit, n = c.quiz.length;
        const quizBtn = (k) => n > 0 && <button className="btn primary" data-k={k} onClick={() => go('q/' + unit)}>{T('practice', { n })}</button>;
        return (
            <>
                {back('f/' + p[0], <C>{B.unitTitle(p[0])}</C>)}
                <div className="bz-head"><h1>{p[1] ? <C>{B.unitTitle(unit)}</C> : T('summary')}</h1></div>
                <div className="bz-two">
                    <article className="bz-stack" style={{ gap: 'var(--ome-sp-5)' }}>
                        <div className="bz-read" data-i18n-skip="">
                            {c.overview && <p>{c.overview}</p>}
                            <div dangerouslySetInnerHTML={{ __html: mdToHtml(c.lesson, 'bz-h') }} />
                        </div>
                        {c.keyConcepts && c.keyConcepts.length > 0 && <section><h2>{T('keys')}</h2><div className="bz-read" data-i18n-skip=""><ul>{c.keyConcepts.map((k, i) => <li key={i}>{k}</li>)}</ul></div></section>}
                        <div>{quizBtn('quiz')}</div>
                        <Note key={unit} value={(S.notes[noteKey] && S.notes[noteKey].text) || ''} onChange={text => update('notes', m => ({ ...m, [noteKey]: { text, updatedAt: Date.now() } }))} />
                    </article>
                    {toc.length > 0 && <aside className="bz-toc" aria-label={T('toc')}>
                        <h3 style={{ paddingBottom: 'var(--ome-sp-2)' }}>{T('toc')}</h3>
                        <div className="list plain">{toc.map((h, i) => <button key={i} className="list-row" data-i18n-skip="" onClick={() => document.getElementById('bz-h' + i).scrollIntoView()}>{h}</button>)}</div>
                    </aside>}
                </div>
            </>
        );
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

    const body = () => {
        const f = B.field(fieldId);
        if (page === '') return mapView();
        if (page === 'notes') return notesView();
        if (page === 'f' && f) return fieldView(f);
        if (pending) return wait; // ชุดจาก Cloudflare ยังไม่มา — ไม่เริ่มคำถามด้วยชุดเก่า
        if (page === 'u' && units.includes(unit)) return readView();
        if (page === 'q' && units.includes(unit)) return <Run key={visit} title={<C>{B.unitTitle(unit)}</C>} items={B.questions(course, unit)} reveal record={grade(100)} saveTyped={saveTyped} onDone={finishUnit(unit)} onExit={() => go('f/' + fieldId)} />;
        if (page === 't' && f && f.levels[rest[1]]) {
            const ids = f.levels[rest[1]].map(t => f.id + '/' + t.id).filter(u => units.includes(u));
            const pool = ids.flatMap(u => B.questions(course, u));
            if (pool.length >= 8) return <Run key={visit} title={T('levelTestOf', { l: T('lv' + rest[1]) })} items={shuffled(pool).slice(0, 10)} record={grade(20)} onDone={finishTest(f.id, rest[1], ids)} onExit={() => go('f/' + f.id)} />;
        }
        if (page === 'review') return <Review key={visit} due={due} record={grade(30)} onExit={() => go('')} />;
        if (page === 'exam') return exam ? <Run title={T('tabExam')} items={exam.items} record={grade(20)} onDone={finishExam(exam.t0)} onExit={() => setExam(null)} /> : examView();
        return <div className="empty"><p>{T('notFound')}</p><button className="btn" onClick={() => go('')}>{T('tabMap')}</button></div>;
    };
    const top = ['', 'review', 'exam', 'notes'].includes(route);
    return (
        <main className="page bz">
            {top && <>
                <div className="bz-head"><h1>{T('title')}</h1>{net === 'ok' && route === '' && importBtn('ghost sm')}</div>
                <nav className="tabs" aria-label={T('views')}>
                    {tab('', 'tabMap')}
                    {tab('review', 'tabReview', due.length > 0 && <span className="badge accent" style={{ marginInlineStart: 'var(--ome-sp-2)' }}>{due.length}</span>)}
                    {tab('exam', 'tabExam')}
                    {tab('notes', 'tabNotes')}
                </nav>
            </>}
            {body()}
            <input ref={file} type="file" accept=".json,application/json" hidden data-k="import-file" onChange={importFile} />
        </main>
    );
}
// จำกองตอนเปิด — ตอบแล้วข้อหายจาก due แต่กองของรอบนี้ต้องคงเดิม
function Review({ due, record, onExit }) {
    const [items] = useState(() => shuffled(due));
    return items.length
        ? <Run title={T('tabReview')} items={items} reveal record={record} onDone={() => {}} onExit={onExit} />
        : <div className="empty"><Icon n="check" /><p>{T('noDue')}</p></div>;
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
