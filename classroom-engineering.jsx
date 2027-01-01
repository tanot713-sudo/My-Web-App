        // ห้องเรียนวิศวกรรม — เนื้อหาทั้งหมดมาจาก R2 ผ่าน eng-content.js (ไม่มีบทเรียนในไฟล์นี้) · กฎ: docs/rules/engineering.md
        const { useState, useEffect, useMemo, useRef } = React;
        const TE = window.TanotEng, LC = window.LearnCore;

        // ── ภาษา UI (ไทย/อังกฤษ) — ชื่อวิชา/บทเรียน/ข้อสอบ/โน้ตเป็นเนื้อหา ไม่แปล (data-i18n-skip) ──
        const T = OME_I18N.scope('lbe-engineering', {
            th: {
                title: 'ห้องเรียนวิศวกรรม', navAria: 'ห้องเรียน', tabLearn: 'เรียน', tabReview: 'ทบทวน', tabExam: 'สอบ', tabNotes: 'โน้ต',
                loading: 'กำลังเปิดบทเรียน', none: 'ยังไม่มีบทเรียนใน Cloudflare', off: 'บทเรียนเปิดได้ที่ my-web-app-5w2.pages.dev', offline: 'เปิดบทเรียนไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง',
                bad: 'ไฟล์บทเรียนใน Cloudflare เสีย อัปโหลดใหม่เพื่อแก้', unsupported: 'เบราว์เซอร์รุ่นนี้เปิดบทเรียนไม่ได้ อัปเดตแล้วลองใหม่', retry: 'ลองอีกครั้ง',
                upload: 'อัปโหลดบทเรียน', update: 'อัปเดตบทเรียน', uploading: 'กำลังอัปโหลด {i}/{n}', uploaded: 'อัปโหลดบทเรียนแล้ว', badFile: 'ไฟล์นี้ไม่ใช่ชุดบทเรียน (eng-content.json)', upFail: 'อัปโหลดไม่สำเร็จ บทเรียนเดิมยังใช้ได้ ลองอีกครั้ง',
                resume: 'เรียนต่อ', start: 'เริ่มเรียน', doneOf: 'เรียนครบ {d} จาก {n} บท', search: 'ค้นหาสาขาหรือวิชา', noHit: 'ไม่พบวิชานี้',
                allBranches: 'ทุกสาขา', overview: 'ภาพรวมสาขา', year: 'ปี {n}', step: 'ขั้น {n}', yearAria: 'เลือกปี', stepAria: 'เลือกขั้น',
                k_lab: 'แล็บ', k_project: 'โครงงาน', k_elective: 'วิชาเลือก', k_none: 'ยังไม่มีบทเรียน', partIn: 'อ่านบางส่วนในวิชา {t}', done: 'เรียนครบแล้ว',
                ref: 'หลักสูตรอ้างอิง', refYear: 'ปี {y} · {c} หน่วยกิต', licence: 'สถานะวิชาชีพ', council: 'องค์ความรู้ตามสภาวิศวกร',
                before: 'เรียนก่อน', afterNo: 'ต่อจากเลข', stamp: 'เรียนครบ', combo: 'ติดกัน {n} ข้อ', play: 'เล่น{t}', pause: 'หยุด{t}', lesson: 'บทเรียน', lab: 'ลงมือทำ', key: 'ประเด็นสำคัญ', sources: 'แหล่งอ้างอิง', myNote: 'โน้ตของฉัน', preview: 'ดูตัวอย่าง', edit: 'แก้ไข',
                now: 'กำลังเรียน', branch: 'สาขา', sheet: 'แผ่นที่', learned: 'เรียนแล้ว', v2d: 'แบบเขียน', v3d: '3 มิติ', apart: 'แยกชิ้น', fail3: 'เปิดภาพ 3 มิติไม่ได้', view: 'มุมมอง', goal: 'โจทย์', make: 'ทำให้{t}ได้ {x}', nowAt: 'ตอนนี้ {x}', hit: 'ได้แล้ว', newGoal: 'โจทย์ใหม่', guess: 'ทายก่อนลอง', ask: '{i}เปลี่ยนจาก {a} เป็น {b} แล้ว{o}จะเป็นอย่างไร', up: 'เพิ่มขึ้น', down: 'ลดลง', same: 'เท่าเดิม', yes: 'ทายถูก', no: 'ยังไม่ใช่', avg: 'เฉลี่ย {n} ครั้ง', byCalc: 'ตามสูตร', measure: 'วัดค่า', fault: 'หาของเสีย', pickFault: 'เลือกอาการ', check: 'จุดที่ตรวจ', normal: 'ค่าปกติ', found: 'ที่วัดได้', cause: 'สาเหตุคืออะไร', isWrong: 'ยังไม่ใช่ สาเหตุคือ{x}', used: 'ตรวจไป {n} จุด', newFault: 'เคสใหม่', fill: 'กรอกผล', hide: 'ซ่อนตาราง', addRow: 'เพิ่มแถว', homeQ: 'ผลที่กรอกของการทดลองนี้', record: 'บันทึกผล', log: 'ผลที่บันทึก', clear: 'ล้างตาราง', clearQ: 'ผลที่บันทึกของแบบจำลองนี้', rightMark: 'คำตอบที่ถูก', wrongMark: 'ที่เลือก',
                practice: 'คำถามทวน {n} ข้อ', mode: 'งาน', mCalc: 'คำนวณ', mGoal: 'ปรับค่า', mAsk: 'ทายผล', find: 'หา{o}', checkAns: 'ตรวจคำตอบ', formula: 'ดูสูตร', solve: 'ดูวิธีคิด', realX: 'คำตอบ {x}', need: 'ใส่ตัวเลข', hi: 'มากไป {n}%', lo: 'น้อยไป {n}%', sign: 'ตัวเลขตรง แต่เครื่องหมายกลับกัน', unit: 'ต่างกัน {n} เท่า ตรวจการแปลงหน่วย', far: 'ยังห่างจากคำตอบมาก', allDone: 'เรียนครบแล้ว', calcN: 'คำนวณ {n} ข้อ', pickN: 'เลือกตอบ {n} ข้อ', noCalc: 'ขอบเขตนี้ยังไม่มีโจทย์คำนวณ', nextL: 'ถัดไป {t}', sims: 'แบบจำลอง', pickSim: 'เลือกแบบจำลอง', simReset: 'คืนค่าเริ่ม', simMore: 'สูตรและขอบเขต', realLab: 'การทดลองจริง', otherSim: 'แบบจำลองจากเว็บอื่น',
                w_home: 'ทำเองได้', w_lab: 'ห้องปฏิบัติการ มีผู้ดูแล', w_site: 'หน้างานจริง ต้องได้รับอนุญาต', gear: 'อุปกรณ์', safety: 'ความปลอดภัย',
                qOf: 'ข้อ {i} จาก {n}', right: 'ถูกต้อง', wrong: 'คำตอบคือ {a}', next: 'ข้อถัดไป', result: 'ดูผล', allRight: 'ตอบถูกทุกข้อ', missed: 'ข้อที่พลาดจะกลับมาในทบทวนพรุ่งนี้', back: 'กลับไปบทเรียน', again: 'ทำอีกครั้ง',
                noDue: 'วันนี้ไม่มีข้อให้ทบทวน', goLearn: 'ไปเรียน', left: 'เหลือ {n} ข้อ', reveal: 'ดูคำตอบ', notYet: 'จำไม่ได้', recalled: 'จำได้', reviewed: 'ทบทวนครบ {n} ข้อแล้ว',
                scope: 'ข้อสอบจาก', scopeDone: 'บทที่เรียนครบแล้ว', quit: 'เลิกสอบ', recent: 'ผลสอบล่าสุด', examAgain: 'สอบอีกครั้ง', mins: '{m} นาที',
                noNotes: 'ยังไม่มีโน้ต', searchNotes: 'ค้นหาในโน้ต', noMatch: 'ไม่พบโน้ตที่ตรงกับคำค้น'
            },
            en: {
                title: 'Engineering classroom', navAria: 'Classroom', tabLearn: 'Learn', tabReview: 'Review', tabExam: 'Exam', tabNotes: 'Notes',
                loading: 'Opening lessons', none: 'No lessons in Cloudflare yet', off: 'Lessons open at my-web-app-5w2.pages.dev', offline: 'Could not open the lessons. Check the connection and try again',
                bad: 'The lesson files in Cloudflare are damaged. Upload them again to fix this', unsupported: 'This browser version cannot open the lessons. Update it and try again', retry: 'Try again',
                upload: 'Upload lessons', update: 'Update lessons', uploading: 'Uploading {i}/{n}', uploaded: 'Lessons uploaded', badFile: 'This file is not a lesson set (eng-content.json)', upFail: 'Upload failed. The earlier lessons still work. Try again',
                resume: 'Continue', start: 'Start', doneOf: '{d} of {n} lessons done', search: 'Search branches or subjects', noHit: 'No subject found',
                allBranches: 'All branches', overview: 'Branch overview', year: 'Year {n}', step: 'Step {n}', yearAria: 'Choose year', stepAria: 'Choose step',
                k_lab: 'Lab', k_project: 'Project', k_elective: 'Elective', k_none: 'No lesson yet', partIn: 'Partly covered in {t}', done: 'Done',
                ref: 'Reference curriculum', refYear: 'Year {y} · {c} credits', licence: 'Professional status', council: 'Council of Engineers knowledge areas',
                before: 'Learn first', afterNo: 'After no.', stamp: 'Complete', combo: '{n} in a row', play: 'Play{t}', pause: 'Pause{t}', lesson: 'Lesson', lab: 'Work', key: 'Key points', sources: 'Sources', myNote: 'My note', preview: 'Preview', edit: 'Edit',
                now: 'Studying', branch: 'Branch', sheet: 'Sheet', learned: 'Done', v2d: 'Drawing', v3d: '3D', apart: 'Take apart', fail3: 'Could not open the 3D view', view: 'View', goal: 'Challenge', make: 'Make{t}equal {x}', nowAt: 'Now {x}', hit: 'Reached', newGoal: 'New challenge', guess: 'Predict first', ask: 'If {i}changes from {a} to {b}, what happens to{o}?', up: 'Increases', down: 'Decreases', same: 'No change', yes: 'Correct', no: 'Not quite', avg: 'Mean of {n}', byCalc: 'By formula', measure: 'Measure', fault: 'Find the fault', pickFault: 'Choose a symptom', check: 'Check', normal: 'Normal', found: 'Reading', cause: 'What is the cause?', isWrong: 'Not quite. The cause is {x}', used: '{n} checks used', newFault: 'New case', fill: 'Enter results', hide: 'Hide table', addRow: 'Add row', homeQ: 'the results you entered for this experiment', record: 'Record result', log: 'Recorded results', clear: 'Clear table', clearQ: 'the recorded results of this simulation', rightMark: 'Correct answer', wrongMark: 'Your choice',
                practice: '{n} recall questions', mode: 'Task', mCalc: 'Calculate', mGoal: 'Tune', mAsk: 'Predict', find: 'Find: {o}', checkAns: 'Check answer', formula: 'Show formulas', solve: 'Show working', realX: 'Answer {x}', need: 'Enter a number', hi: '{n}% too high', lo: '{n}% too low', sign: 'Right size, opposite sign', unit: 'Off by a factor of {n}. Check the unit conversion', far: 'Still far from the answer', allDone: 'Lesson complete', calcN: '{n} calculations', pickN: '{n} multiple choice', noCalc: 'No calculation problems in this scope yet', nextL: 'Next {t}', sims: 'Simulation', pickSim: 'Choose a simulation', simReset: 'Reset', simMore: 'Formulas and limits', realLab: 'Real experiments', otherSim: 'Simulations on other sites',
                w_home: 'Do it yourself', w_lab: 'Supervised laboratory', w_site: 'Real site, permission needed', gear: 'Equipment', safety: 'Safety',
                qOf: 'Question {i} of {n}', right: 'Correct', wrong: 'The answer is {a}', next: 'Next question', result: 'See result', allRight: 'All correct', missed: 'Missed questions come back in Review tomorrow', back: 'Back to the lesson', again: 'Do it again',
                noDue: 'Nothing due today', goLearn: 'Go to lessons', left: '{n} left', reveal: 'Show answer', notYet: 'Not yet', recalled: 'Got it', reviewed: 'Reviewed all {n} questions',
                scope: 'Questions from', scopeDone: 'Lessons I have finished', quit: 'Quit exam', recent: 'Latest exams', examAgain: 'Take another', mins: '{m} min',
                noNotes: 'No notes yet', searchNotes: 'Search notes', noMatch: 'No notes match'
            },
        });
        window.OME_PAGE_LIVE_LANG = true;
        window.TANOT_NO_RELOAD_BAR = true; // วาดใหม่เองเมื่อข้อมูลมาจากเครื่องอื่น

        // ── ข้อมูลผู้ใช้: คีย์ lbe:engineering:* เดิมทุกตัว — อ่านสด แก้ แล้วเขียนทันที (ไม่ถือค่าเก่า) ──
        //   completed {'<หมวด>:<หัวข้อ>': true} · srs {'<หมวด>:<หัวข้อ>:<ข้อ>': {interval, due}} · notes {…: {text, updatedAt}} · exams [{date, score, total, sec}] · xp · last {b, t, at} · lab {แบบจำลอง: [ค่าที่ปรับ + m ค่าที่วัด]} · work {'<หมวด>:<หัวข้อ>': {c, g, f}} · homelab {การทดลอง: {p: ค่าคงที่, r: [แถว]}}
        const K = 'lbe:engineering:';
        const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v);
        const readMap = n => { const v = TanotData.read(K + n, {}); return isMap(v) ? v : {}; };
        const subs = new Set();
        const notify = () => subs.forEach(f => f());
        function update(n, fn) { try { TanotData.update(K + n, fn); } catch (e) { tanotToast(String(e.message || e), 'err'); } notify(); }
        function useData() {
            const [, tick] = useState(0);
            useEffect(() => {
                const f = () => tick(x => x + 1);
                subs.add(f);
                const off = TanotData.onChange(keys => { if (!keys.length || keys.some(k => k && k.indexOf(K) === 0)) f(); });
                return () => { subs.delete(f); off(); };
            }, []);
            const exams = TanotData.read(K + 'exams', []);
            return { completed: readMap('completed'), srs: readMap('srs'), notes: readMap('notes'), last: readMap('last'), exams: Array.isArray(exams) ? exams : [] };
        }
        function addXp(n) {
            LC.award('eng', n); // ก่อนเขียนคีย์เดิมเสมอ (learn-core ถ่ายยอดเดิมไว้)
            update('xp', v => (Number(v) || 1250) + n); // 1250 = ค่าเริ่มต้นเดิมของหน้านี้ (LBE_SEED ใน learn-core.js)
        }
        const answerCard = (key, ok) => update('srs', m => { m = isMap(m) ? m : {}; return { ...m, [key]: LC.lbeNext(m[key], ok) }; });
        const dueKeys = (srs, idx) => Object.keys(srs).filter(k => {
            const m = /^([^:]+):([^:]+):(\d+)$/.exec(k), t = m && idx.topics[m[2]];
            return t && t.c === m[1] && +m[3] < t.q && srs[k] && srs[k].due <= Date.now();
        }).sort((a, b) => srs[a].due - srs[b].due);

        function shuffled(arr) {
            const a = arr.slice();
            for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
            return a;
        }

        // ── เส้นทางในหน้าอยู่ใน hash: #b=<สาขา>&t=<หัวข้อ>&v=lab|quiz · #v=review|exam|notes — ปุ่มย้อนกลับของเบราว์เซอร์ใช้ได้ ──
        const parseRoute = () => { const p = new URLSearchParams(location.hash.slice(1)); return { b: p.get('b') || '', t: p.get('t') || '', v: p.get('v') || '' }; };
        const href = (b, t, v) => '#' + new URLSearchParams(Object.entries({ b, t, v }).filter(x => x[1])).toString();
        const go = (b, t, v) => { location.hash = href(b, t, v); };
        function useRoute() {
            const [r, set] = useState(parseRoute);
            useEffect(() => {
                const f = () => { set(parseRoute()); window.scrollTo(0, 0); };
                window.addEventListener('hashchange', f);
                return () => window.removeEventListener('hashchange', f);
            }, []);
            return r;
        }

        // ── Markdown-lite ของบทเรียน/โน้ต (escape ก่อนเสมอ กัน XSS) ──
        function escapeHtml(s) {
            return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        }
        function mdToHtml(src) {
            const inline = t => t
                .replace(/`([^`]+)`/g, '<code>$1</code>')
                .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
                .replace(/\*([^*]+)\*/g, '<em>$1</em>')
                .replace(/==([^=]+)==/g, '<mark>$1</mark>');
            let html = '', inUl = false, inOl = false;
            const closeLists = () => {
                if (inUl) { html += '</ul>'; inUl = false; }
                if (inOl) { html += '</ol>'; inOl = false; }
            };
            escapeHtml(src || '').split('\n').forEach(raw => {
                const l = raw.trimEnd();
                if (/^###\s/.test(l)) { closeLists(); html += '<h4>' + inline(l.slice(4)) + '</h4>'; }
                else if (/^##\s/.test(l)) { closeLists(); html += '<h3>' + inline(l.slice(3)) + '</h3>'; }
                else if (/^#\s/.test(l)) { closeLists(); html += '<h2>' + inline(l.slice(2)) + '</h2>'; }
                else if (/^[-*]\s/.test(l)) {
                    if (!inUl) { closeLists(); html += '<ul>'; inUl = true; }
                    html += '<li>' + inline(l.slice(2)) + '</li>';
                }
                else if (/^\d+\.\s/.test(l)) {
                    if (!inOl) { closeLists(); html += '<ol>'; inOl = true; }
                    html += '<li>' + inline(l.replace(/^\d+\.\s/, '')) + '</li>';
                }
                else if (l === '') closeLists();
                else { closeLists(); html += '<p>' + inline(l) + '</p>'; }
            });
            closeLists();
            return html;
        }

        // ── ชิ้นส่วนร่วม ──
        const Icon = ({ name, label }) => <svg className="ome-icon" aria-hidden={label ? undefined : 'true'} role={label ? 'img' : undefined} aria-label={label}><use href={`icons.svg#i-${name}`} /></svg>;
        const C = ({ children }) => <span data-i18n-skip>{children}</span>;
        // แถบรายข้อ: ถูก/ผิด/ข้อปัจจุบัน
        const Ticks = ({ res, i, n }) => <div className="eng-ticks" aria-hidden="true">{Array.from({ length: n }, (_, k) => <i key={k} className={res[k] === true ? 'ok' : res[k] === false ? 'no' : k === i ? 'at' : undefined}></i>)}</div>;
        const streakOf = res => { let n = 0; while (n < res.length && res[res.length - 1 - n]) n++; return n; };
        const Stamp = ({ fresh }) => <span className={'eng-stamp' + (fresh ? ' fresh' : '')} data-k="stamp">{T('stamp')}</span>;
        const Back = ({ to, children }) => <div className="eng-back"><a className="btn ghost eng-act" data-k="back" href={to}><Icon name="arrow-left" />{children}</a></div>;
        const isDone = (d, idx, id) => !!d.completed[TE.keyOf(idx, id)];
        const branchStat = (d, idx, b) => { const L = TE.listOf(idx, b); return { list: L, done: L.filter(id => isDone(d, idx, id)).length, next: L.find(id => !isDone(d, idx, id)) || L[0] }; };

        // รหัสแผ่นแบบเขียน: กลุ่มเป็นตัวอักษร สาขาเป็นเลขในกลุ่ม (A-01) ตามลำดับในไฟล์หลักสูตร
        const codeOf = (idx, b) => { const g = idx.groups.findIndex(x => x.ids.includes(b)); return g < 0 ? '' : String.fromCharCode(65 + g) + '-' + String(idx.groups[g].ids.indexOf(b) + 1).padStart(2, '0'); };
        // เลขแผ่น = เลขแถวเดียวกับตารางรายวิชาของสาขา (เรียงปีแล้วตามลำดับในไฟล์)
        const planNos = b => { const o = {}; [...new Set(b.items.map(i => i.y))].sort((x, y) => x - y).flatMap(n => b.items.filter(i => i.y === n)).forEach((i, n) => { o[i.id] = n + 1; if (i.lesson && !o[i.lesson]) o[i.lesson] = n + 1; }); return o; };
        const sheetOf = (idx, b, t) => codeOf(idx, b) + (planNos(TE.branch(idx, b))[t] ? '/' + planNos(TE.branch(idx, b))[t] : '');
        const Cell = ({ k, label, cls, children }) => <div className={cls} data-k={k}><small>{label}</small>{children}</div>;

        function Uploader({ primary, onDone }) {
            const [st, setSt] = useState(null); // {i, n} ระหว่างอัปโหลด · {err}
            const input = useRef(null);
            const pick = async e => {
                const f = e.target.files[0]; e.target.value = '';
                if (!f) return;
                let data = null;
                try { data = JSON.parse(await f.text()); } catch (x) { /* ไม่ใช่ JSON */ }
                if (!data || TE.checkBundle(data)) { setSt({ err: 'badFile' }); return; }
                setSt({ i: 0, n: Object.keys(data.packs).length + 1 });
                try { const idx = await TE.upload(data, (i, n) => setSt({ i, n })); setSt(null); tanotToast(T('uploaded'), 'ok'); onDone(idx); }
                catch (x) { setSt({ err: x.code === 'unsupported' ? 'unsupported' : 'upFail' }); }
            };
            const busy = st && !st.err;
            return (
                <div className="eng-stack" style={{ justifyItems: primary ? 'center' : 'start' }}>
                    <button data-k="upload" className={primary ? 'btn primary eng-act' : 'btn ghost eng-act'} style={primary ? undefined : { marginLeft: -14 }} disabled={busy} onClick={() => input.current.click()}>
                        <Icon name="upload" />{busy ? T('uploading', { i: st.i, n: st.n }) : T(primary ? 'upload' : 'update')}
                    </button>
                    <input ref={input} type="file" accept=".json,application/json" hidden onChange={pick} aria-label={T('upload')} />
                    {st && st.err && <p className="eng-fb no" role="alert">{T(st.err)}</p>}
                </div>
            );
        }

        // ── โหลด: ดัชนีครั้งเดียว · ชุดของสาขาเมื่อเปิดบท ──
        function useLoad(fn, deps) {
            const [s, set] = useState({ st: 'load' });
            const [n, again] = useState(0);
            useEffect(() => {
                let live = true;
                set({ st: 'load' });
                fn().then(v => live && set({ st: 'ok', v }), e => live && set({ st: 'err', code: ['off', 'none', 'bad', 'unsupported'].includes(e.code) ? e.code : 'offline' }));
                return () => { live = false; };
            }, [...deps, n]);
            return [s, () => again(x => x + 1), v => set({ st: 'ok', v })];
        }
        function Gate({ s, retry, onUpload, children }) {
            if (s.st === 'ok') return children(s.v);
            if (s.st === 'load') return <div className="empty" role="status"><span className="spinner" aria-hidden="true"></span><p>{T('loading')}</p></div>;
            const canUp = onUpload && (s.code === 'none' || s.code === 'bad');
            return (
                <div className="empty" role="alert">
                    <Icon name={s.code === 'none' ? 'book-open' : 'cloud'} />
                    <p>{T(s.code)}</p>
                    {canUp ? <Uploader primary onDone={onUpload} /> : s.code !== 'off' && <button className="btn eng-act" data-k="reload" onClick={retry}>{T('retry')}</button>}
                </div>
            );
        }

        // ── หน้าแรก: เรียนต่อ + สาขาตามกลุ่ม ──
        function Home({ idx, d, setIdx }) {
            const [q, setQ] = useState('');
            const last = idx.topics[d.last.t] && TE.branch(idx, d.last.b) ? d.last : null;
            const f = q.trim().toLowerCase();
            const hits = useMemo(() => {
                if (!f) return null;
                const out = idx.branches.filter(b => b.th.toLowerCase().includes(f)).map(b => ({ b: b.id, t: '', th: b.th, sub: '' }));
                Object.values(idx.topics).forEach(t => { if (t.c !== 'engineering' && t.t.toLowerCase().includes(f)) out.push({ b: t.k, t: t.id, th: t.t, sub: (TE.branch(idx, t.k) || {}).th }); });
                return out.slice(0, 60);
            }, [f, idx]);
            const st = last && branchStat(d, idx, last.b);
            return (
                <div className="eng-stack wide">
                    {last && (
                        <section className="eng-tb eng-go">
                            <Cell label={T('now')} cls="wide"><h2 className="big" data-i18n-skip>{idx.topics[last.t].t}</h2></Cell>
                            <Cell label={T('branch')} cls="wide"><a data-k="lastBranch" href={href(last.b)} data-i18n-skip>{TE.branch(idx, last.b).th}</a></Cell>
                            <Cell label={T('sheet')}><b className="eng-num">{sheetOf(idx, last.b, last.t)}</b></Cell>
                            <Cell label={T('learned')}><b className="eng-num">{st.done}/{st.list.length}</b></Cell>
                            <a className="btn primary eng-act" data-k="resume" href={href(last.b, last.t)}>{T('resume')}</a>
                        </section>
                    )}
                    <input className="input eng-find" type="search" enterKeyHint="search" data-k="search" value={q} onChange={e => setQ(e.target.value)} placeholder={T('search')} aria-label={T('search')} />
                    {hits ? (
                        hits.length ? <div className="card eng-list">{hits.map(h => (
                            <a key={h.b + h.t} data-k="hit" className="list-row" style={{ textDecoration: 'none', color: 'inherit' }} href={href(h.b, h.t)}>
                                <span className="grow" data-i18n-skip>{h.th}{h.sub && <span className="eng-mut" style={{ display: 'block' }}>{h.sub}</span>}</span>
                            </a>
                        ))}</div> : <p className="eng-mut" role="status">{T('noHit')}</p>
                    ) : (
                        <div className="eng-groups">
                            {idx.groups.map(g => (
                                <section key={g.th}>
                                    <h2 data-i18n-skip>{g.th}</h2>
                                    <div className="card eng-list">
                                        {g.ids.map(id => {
                                            const s = branchStat(d, idx, id), own = s.list.some(t => idx.topics[t].k === id && isDone(d, idx, t));
                                            return (
                                                <a key={id} data-k="branch" data-bid={id} className={'list-row' + (last && last.b === id ? ' now' : '')} style={{ textDecoration: 'none', color: 'inherit' }} href={href(id)}>
                                                    <span className="eng-code" aria-hidden="true">{codeOf(idx, id)}</span>
                                                    <span className="grow" data-i18n-skip>{TE.branch(idx, id).th}</span>
                                                    {own && <span className="end eng-num">{s.done}/{s.list.length}</span>}
                                                </a>
                                            );
                                        })}
                                    </div>
                                </section>
                            ))}
                        </div>
                    )}
                    {!hits && <Uploader onDone={setIdx} />}
                </div>
            );
        }

        // ── สาขา: ผังหลักสูตรตามปี เรียงวิชาตามไฟล์หลักสูตร ──
        function PlanItem({ i, no, nos, idx, d, b, hot, setHot }) {
            const cls = 'eng-it' + (hot.has(i.id) ? ' pre' : ''), pre = i.p.map(p => nos[p]).filter(Boolean).join(' ');
            const num = <span className="no" aria-hidden="true">{no}</span>, need = <span className="need">{pre && <><span className="eng-sr">{T('before')} </span>{pre}</>}</span>;
            if (!i.lesson) {
                const r = i.related && idx.topics[i.related];
                return <div className={cls}>{num}<span><span className="th" data-i18n-skip>{i.th}</span><small>{r ? <a href={href(r.k, r.id)}>{T('partIn', { t: '' })}<C>{r.t}</C></a> : T(['lab', 'project', 'elective'].includes(i.kind) ? 'k_' + i.kind : 'k_none')}</small></span>{need}<span></span></div>;
            }
            return (
                <a data-k="topic" data-tid={i.lesson} className={cls} href={href(b.id, i.lesson)} onMouseEnter={() => setHot(i.id)} onMouseLeave={() => setHot('')} onFocus={() => setHot(i.id)} onBlur={() => setHot('')}>
                    {num}<span className="th" data-i18n-skip>{i.th}</span>{need}<span>{isDone(d, idx, i.lesson) && <Icon name="check" label={T('done')} />}</span>
                </a>
            );
        }
        function Branch({ idx, d, b }) {
            const s = branchStat(d, idx, b.id);
            const ys = useMemo(() => [...new Set(b.items.map(i => i.y))].sort(), [b]);
            const nextItem = b.items.find(i => i.lesson === s.next);
            const [y, setY] = useState(nextItem ? nextItem.y : ys[0]);
            const [hotId, setHot] = useState('');
            // สายวิชาที่ต้องเรียนก่อน ย้อนจนสุด
            const hot = useMemo(() => {
                const by = Object.fromEntries(b.items.map(i => [i.id, i])), out = new Set(), walk = id => (by[id] ? by[id].p : []).forEach(p => { if (!out.has(p)) { out.add(p); walk(p); } });
                if (hotId) walk(hotId);
                return out;
            }, [hotId, b]);
            const label = n => T(b.unit, { n });
            const nos = useMemo(() => planNos(b), [b]);
            return (
                <div className="eng-stack wide">
                    <Back to="#">{T('allBranches')}</Back>
                    <section className="eng-tb eng-bt">
                        <Cell label={T('branch')} cls="wide"><h1 data-i18n-skip>{b.th}</h1></Cell>
                        <Cell label={T('sheet')}><b className="eng-num">{codeOf(idx, b.id)}</b></Cell>
                        <Cell label={T('learned')}><b className="eng-num">{s.done}/{s.list.length}</b></Cell>
                        {idx.topics[b.id] && s.next !== b.id && <a className="btn eng-act" data-k="overview" href={href(b.id, b.id)}>{T('overview')}</a>}
                        <a className="btn primary eng-act" data-k="next" href={href(b.id, s.next)}>{T(s.done ? 'resume' : 'start')}</a>
                    </section>
                    {b.unit && (
                        <div className="segmented eng-years" role="group" aria-label={T(b.unit + 'Aria')}>
                            {ys.map(n => <button key={n} data-k="year" aria-pressed={n === y} onClick={() => setY(n)}>{label(n)}</button>)}
                        </div>
                    )}
                    <div className={'eng-board' + (b.unit ? '' : ' flat')}>
                        {ys.map(n => {
                            const L = b.items.filter(i => i.y === n), les = L.filter(i => i.lesson), got = les.filter(i => isDone(d, idx, i.lesson)).length;
                            return (
                                <section key={n} className={n === y ? 'on' : undefined} aria-label={b.unit ? label(n) : undefined}>
                                    {b.unit && <div className="eng-yhead"><h2>{label(n)}</h2><span aria-hidden="true">{L.some(i => i.p.some(p => nos[p])) && T('afterNo')}</span><span className="eng-num">{les.length > 0 && `${got}/${les.length}`}</span><i className="eng-bar" aria-hidden="true" style={{ width: `${les.length ? got / les.length * 100 : 0}%` }}></i></div>}
                                    <div className="eng-plan"><ul>{L.map(i => <li key={i.id}><PlanItem i={i} no={nos[i.id]} nos={nos} idx={idx} d={d} b={b} hot={hot} setHot={setHot} /></li>)}</ul></div>
                                </section>
                            );
                        })}
                    </div>
                    {b.ref && (
                        <details className="disclosure eng-ref">
                            <summary>{T('ref')}</summary>
                            <div className="disclosure-body">
                                <p><a href={b.ref.url} target="_blank" rel="noopener" data-i18n-skip>{b.ref.program}</a><br />{T('refYear', { y: b.ref.year, c: b.ref.credits })}<br /><C>{b.ref.status}</C></p>
                                <dl>
                                    <div><dt>{T('licence')}</dt><dd data-i18n-skip>{b.status}</dd></div>
                                    {b.groups.length > 0 && <div><dt>{T('council')}</dt>{b.groups.map(g => <dd key={g.th} data-i18n-skip>{g.th}: {g.items.join(' · ')}</dd>)}</div>}
                                </dl>
                            </div>
                        </details>
                    )}
                </div>
            );
        }

        // ── บทเรียน ──
        let simsP = null;
        const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('offline')); document.head.appendChild(s); });
        const loadSims = () => simsP = simsP || Promise.all([window.ENG_FIGS || script('eng-figs.js'), window.ENG_SIMS || script('eng-sims.js')]).then(() => window.ENG_WORK || script('eng-work.js')).then(() => window.ENG_SIMS, e => { simsP = null; throw e; });
        // ไดอะแกรมของบท: ปรับค่าแล้วภาพเปลี่ยน · เปิดไม่ได้ = ไม่แสดง บทเรียนยังอ่านได้
        function LessonFig({ ids }) {
            const [s] = useLoad(loadSims, []);
            const E = s.st === 'ok' ? s.v : null, id = E && ids.find(x => E.byId[x]), box = useRef(null), lang = OME_I18N.lang();
            useEffect(() => { if (id) return E.mount(box.current, id, { play: T('play'), pause: T('pause'), reset: T('simReset') }, { fig: window.ENG_FIGS, compact: true }); }, [id, lang]);
            if (s.st === 'load') return <section className="card eng-figbox"><div className="empty" role="status"><span className="spinner" aria-hidden="true"></span></div></section>;
            if (!id) return null;
            return (
                <section className="card eng-figbox" data-k="fig">
                    <h2 data-i18n-skip>{E.byId[id].title}</h2>
                    <div ref={box} data-i18n-skip></div>
                </section>
            );
        }
        const calcText = () => ({ find: T('find'), check: T('checkAns'), formula: T('formula'), solve: T('solve'), again: T('newGoal'), right: T('right'), real: T('realX'), need: T('need'), hi: T('hi'), lo: T('lo'), sign: T('sign'), unit: T('unit'), far: T('far') });

        // ── งานที่ต้องลงมือทำของบท: คำนวณถูก 3 · ปรับค่าได้ 2 · หาของเสียถูก 1 (เฉพาะที่บทนั้นมี) ครบ = เรียนครบ ──
        const WORK_XP = { c: 100, g: 50, f: 50 };
        const workNeed = (E, B, t) => ({ c: t.sims.some(id => window.ENG_WORK.can(E.byId[id])) ? 3 : 0, g: t.sims.some(id => E.byId[id]) ? 2 : 0, f: B.forTopic(t.id, t.sims).length ? 1 : 0 });
        function workDone(key, t, kind) {
            addXp(WORK_XP[kind]);
            update('work', m => { const o = isMap(m) ? m : {}, w = isMap(o[key]) ? o[key] : {}; return { ...o, [key]: { ...w, [kind]: (w[kind] || 0) + 1 } }; });
            loadBench().then(B => {
                const need = workNeed(window.ENG_SIMS, B, t), w = readMap('work')[key] || {};
                if (readMap('completed')[key] || Object.keys(need).some(k => (w[k] || 0) < need[k])) return;
                update('completed', m => ({ ...(isMap(m) ? m : {}), [key]: true })); tanotToast(T('allDone'), 'ok');
            }, () => {}); // โหลดเคสหาของเสียไม่ได้ = ตัดสินตอนทำงานชิ้นถัดไป
        }
        function WorkBar({ wkey, t }) {
            const [s] = useLoad(loadBench, []), w = readMap('work')[wkey] || {};
            if (s.st !== 'ok') return null;
            const need = workNeed(window.ENG_SIMS, s.v, t), name = { c: T('mCalc'), g: T('mGoal'), f: T('fault') };
            return <div className="eng-work" data-k="work">{Object.keys(need).filter(k => need[k]).map(k => { const n = Math.min(w[k] || 0, need[k]); return <div key={k} data-w={k}><small>{name[k]}</small><b className="eng-num">{n}/{need[k]}</b><Ticks res={Array(n).fill(true)} n={need[k]} /></div>; })}</div>;
        }
        function Sims({ ids, onDone }) {
            const [s, retry] = useLoad(loadSims, []);
            return <Gate s={s} retry={retry}>{E => <SimBox E={E} ids={ids.filter(id => E.byId[id])} onDone={onDone} />}</Gate>;
        }
        function SimBox({ E, ids, onDone }) {
            const [id, setId] = useState(ids[0]);
            const box = useRef(null), lang = OME_I18N.lang();
            useEffect(() => {
                if (!id) return;
                return E.mount(box.current, id, { ...calcText(), mode: T('mode'), m_calc: T('mCalc'), m_goal: T('mGoal'), m_ask: T('mAsk'), play: T('play'), pause: T('pause'), v2: T('v2d'), v3: T('v3d'), apart: T('apart'), fail3: T('fail3'), view: T('view'), reset: T('simReset'), more: T('simMore'), goal: T('goal'), make: T('make'), now: T('nowAt'), hit: T('hit'), again: T('newGoal'), guess: T('guess'), ask: T('ask'), up: T('up'), down: T('down'), same: T('same'), yes: T('yes'), no: T('no'), avg: T('avg'), calc: T('byCalc'), measure: T('measure'), record: T('record'), log: T('log'), clear: T('clear') },
                    { fig: window.ENG_FIGS, work: window.ENG_WORK, done: onDone, rows: () => readMap('lab')[id], save: rows => update('lab', m => { const o = { ...(isMap(m) ? m : {}) }; if (rows.length) o[id] = rows; else delete o[id]; return o; }), confirm: () => tanotConfirmDelete(T('clearQ')) });
            }, [id, lang]);
            if (!id) return null;
            return (
                <section className="eng-stack">
                    {ids.length > 1 ? <select className="select eng-pick" data-k="simsel" data-i18n-skip value={id} onChange={e => setId(e.target.value)} aria-label={T('pickSim')}>{ids.map(x => <option key={x} value={x}>{E.byId[x].title}</option>)}</select> : <h2 data-i18n-skip>{E.byId[id].title}</h2>}
                    <div className="card eng-simbox" ref={box} data-i18n-skip></div>
                </section>
            );
        }
        // เคสหาของเสียและตารางกรอกผลที่บ้าน (eng-bench.js) — ใช้ chart ของ eng-sims.js จึงโหลดหลังกัน
        let benchP = null;
        const loadBench = () => benchP = benchP || loadSims().then(() => window.ENG_BENCH || script('eng-bench.js')).then(() => window.ENG_BENCH, e => { benchP = null; throw e; });
        function Faults({ B, list, onDone }) {
            const [i, setI] = useState(0);
            const box = useRef(null), lang = OME_I18N.lang(), c = list[i];
            useEffect(() => { B.mountFault(box.current, c, { check: T('check'), normal: T('normal'), found: T('found'), measure: T('measure'), cause: T('cause'), right: T('right'), wrong: T('isWrong'), used: T('used'), again: T('newFault') }, undefined, onDone); }, [c.id, lang]);
            return (
                <section className="eng-stack" data-k="faults">
                    <h2>{T('fault')}</h2>
                    {list.length > 1 && <select className="select eng-pick" data-k="faultsel" data-i18n-skip value={i} onChange={e => setI(+e.target.value)} aria-label={T('pickFault')}>{list.map((x, n) => <option key={x.id} value={n}>{x.t}</option>)}</select>}
                    <div className="card eng-simbox" ref={box} data-i18n-skip></div>
                </section>
            );
        }
        function HomeLab({ B, title }) {
            const id = B.HOME[title].id, has = () => !!readMap('homelab')[id];
            const [open, setOpen] = useState(has);
            const box = useRef(null), lang = OME_I18N.lang();
            useEffect(() => {
                if (!open) return;
                const draw = () => B.mountHome(box.current, title, { addRow: T('addRow'), clear: T('clear') }, {
                    get: () => readMap('homelab')[id],
                    save: v => update('homelab', m => { const o = { ...(isMap(m) ? m : {}) }; if (v) o[id] = v; else delete o[id]; return o; }),
                    confirm: () => tanotConfirmDelete(T('homeQ')),
                });
                draw();
                // ข้อมูลจากเครื่องอื่นเข้ามา: วาดใหม่เมื่อไม่ได้กำลังพิมพ์อยู่
                return TanotData.onChange(keys => { if (keys.includes(K + 'homelab') && box.current && !box.current.contains(document.activeElement)) draw(); });
            }, [open, id, lang]);
            return <>
                <button className="btn eng-act" data-k="homefill" aria-expanded={open} onClick={() => setOpen(!open)}>{T(open ? 'hide' : 'fill')}</button>
                {open && <div ref={box} data-i18n-skip></div>}
            </>;
        }
        function Bench({ t, onDone }) {
            const [s, retry] = useLoad(loadBench, []);
            const B = s.st === 'ok' ? s.v : null, list = B ? B.forTopic(t.id, t.sims) : [];
            return <>
                {s.st === 'err' && !t.sims.length && <Gate s={s} retry={retry} />}
                {list.length > 0 && <Faults B={B} list={list} onDone={onDone} />}
                {t.labs.length > 0 && <section className="eng-stack"><h2>{T('realLab')}</h2><div className="eng-labs">{t.labs.map((l, i) => (
                    <article key={i} className="card eng-exp">
                        <h3 data-i18n-skip>{l.title}</h3>
                        {['home', 'lab', 'site'].includes(l.where) && <p className="eng-mut">{T('w_' + l.where)}</p>}
                        <p data-i18n-skip>{l.todo}</p>
                        <p><b>{T('gear')}</b> <C>{l.gear}</C></p>
                        <p><b>{T('safety')}</b> <C>{l.safety}</C></p>
                        {B && Object.hasOwn(B.HOME, l.title) && <HomeLab B={B} title={l.title} />}
                    </article>
                ))}</div></section>}
            </>;
        }
        function Note({ noteKey, d }) {
            const [prev, setPrev] = useState(false);
            const text = (d.notes[noteKey] && d.notes[noteKey].text) || '';
            const save = v => update('notes', m => ({ ...(isMap(m) ? m : {}), [noteKey]: { text: v, updatedAt: Date.now() } }));
            return (
                <section className="card">
                    <div className="card-head"><h2><label htmlFor="engNote">{T('myNote')}</label></h2>{text.trim() && <button className="btn ghost sm" data-k="note-preview" onClick={() => setPrev(!prev)}>{T(prev ? 'edit' : 'preview')}</button>}</div>
                    {prev && text.trim() ? <div className="eng-md" data-i18n-skip dangerouslySetInnerHTML={{ __html: mdToHtml(text) }} /> : <textarea id="engNote" className="textarea" style={{ width: '100%' }} rows={5} value={text} onChange={e => save(e.target.value)} />}
                </section>
            );
        }
        function Topic({ idx, d, b, t, v }) {
            const L = TE.listOf(idx, b.id), nx = L[L.indexOf(t.id) + 1];
            const hasLab = t.sims.length || t.labs.length || t.links.length, lab = v === 'lab' && hasLab;
            const wkey = TE.keyOf(idx, t.id), onDone = k => workDone(wkey, t, k);
            const pre = t.prereqs.filter(p => idx.topics[p]), n = t.quiz.filter(Boolean).length;
            useEffect(() => { update('last', () => ({ b: b.id, t: t.id, at: Date.now() })); }, [b.id, t.id]);
            const home = id => (L.includes(id) ? b.id : idx.topics[id].k);
            const acts = <div className="eng-acts">
                {t.sims.length > 0 && !lab && <a className="btn primary eng-act" data-k="do" href={href(b.id, t.id, 'lab')}>{T('lab')}</a>}
                {n > 0 && <a className={'btn eng-act ' + (t.sims.length ? 'ghost' : 'primary')} style={t.sims.length ? { order: 1 } : undefined} data-k="tab-quiz" href={href(b.id, t.id, 'quiz')}>{T('practice', { n })}</a>}
                {nx && <a className="btn eng-act" data-k="nextTopic" href={href(b.id, nx)}>{T('nextL', { t: '' })}<C>{idx.topics[nx].t}</C></a>}
            </div>;
            const note = <Note key={t.id} noteKey={TE.keyOf(idx, t.id)} d={d} />;
            return (
                <div className="eng-stack">
                    <Back to={href(b.id)}><C>{b.th}</C></Back>
                    <header className="eng-tb eng-tt">
                        <div><h1 data-i18n-skip>{t.title}</h1>{isDone(d, idx, t.id) && <Stamp />}</div>
                        <Cell label={T('sheet')}><b className="eng-num">{sheetOf(idx, b.id, t.id)}</b></Cell>
                        {pre.length > 0 && <div className="eng-pre"><small>{T('before')}</small>{pre.map(p => <button key={p} className="chip" data-k="prereq" onClick={() => go(home(p), p)} data-i18n-skip>{idx.topics[p].t}</button>)}</div>}
                    </header>
                    {hasLab ? <div className="tabs" role="tablist" style={{ marginBottom: 0 }}>
                        <button role="tab" className="tab" data-k="tab-lesson" aria-selected={!lab} onClick={() => go(b.id, t.id)}>{T('lesson')}</button>
                        <button role="tab" className="tab" data-k="tab-lab" aria-selected={!!lab} onClick={() => go(b.id, t.id, 'lab')}>{T('lab')}</button>
                    </div> : null}
                    {lab ? (
                        <div className="eng-stack wide">
                            {t.sims.length > 0 && <WorkBar wkey={wkey} t={t} />}
                            {t.sims.length > 0 && <Sims key={t.id} ids={t.sims} onDone={onDone} />}
                            <Bench key={'b' + t.id} t={t} onDone={() => onDone('f')} />
                            {t.links.length > 0 && <section className="eng-stack"><h2>{T('otherSim')}</h2><ul className="eng-dots">{t.links.map(l => <li key={l.url}><a href={l.url} target="_blank" rel="noopener" data-i18n-skip>{l.title}</a></li>)}</ul></section>}
                            {note}
                            {acts}
                        </div>
                    ) : (
                        <div className="eng-les">
                            <div className="eng-md eng-lead" data-i18n-skip><p className="lead">{t.overview}</p></div>
                            {t.sims.length > 0 && <LessonFig key={t.id} ids={t.sims} />}
                            <article className="eng-stack wide">
                                <div className="eng-md" data-i18n-skip dangerouslySetInnerHTML={{ __html: mdToHtml(t.lesson) }} />
                                {acts}
                            </article>
                            <aside className="eng-stack wide">
                                {t.keyConcepts.length > 0 && <section className="card"><h2 style={{ marginBottom: 12 }}>{T('key')}</h2><ol className="eng-key" data-i18n-skip>{t.keyConcepts.map((k, i) => <li key={i}>{k}</li>)}</ol></section>}
                                {note}
                                {t.sources.length > 0 && <section className="card"><h2 style={{ marginBottom: 12 }}>{T('sources')}</h2><ul className="eng-dots" data-i18n-skip>{t.sources.map((s, i) => <li key={i}><a href={s.url} target="_blank" rel="noopener">{s.title}</a>{(s.license || s.note) && <><br /><small>{[s.license, s.note].filter(Boolean).join(' · ')}</small></>}</li>)}</ul></section>}
                            </aside>
                        </div>
                    )}
                </div>
            );
        }

        // ── ข้อสอบเลือกตอบ (ฝึกของบท + สอบ) ──
        function Choice({ q, i, n, last, res, onAnswer, onNext, meta }) {
            const [a, setA] = useState(null);
            const nextRef = useRef(null);
            useEffect(() => { if (a != null && nextRef.current) nextRef.current.focus({ preventScroll: true }); }, [a]);
            const pick = j => { setA(j); onAnswer(j === q.answer); };
            // แป้น 1–4 เลือกคำตอบ
            useEffect(() => {
                if (a != null) return;
                const f = e => { const j = +e.key - 1; if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input, textarea, select, dialog') && q.options[j] != null) pick(j); };
                window.addEventListener('keydown', f);
                return () => window.removeEventListener('keydown', f);
            });
            const combo = streakOf(res);
            return (
                <div className="eng-stack">
                    <p className="eng-mut">{T('qOf', { i: i + 1, n })}{meta && <> · <C>{meta}</C></>}</p>
                    <Ticks res={res} i={i} n={n} />
                    <h2 className="eng-q" data-i18n-skip>{q.q}</h2>
                    <div className="eng-ans" data-i18n-skip>
                        {q.options.map((o, j) => <button key={j} data-k="opt" data-right={j === q.answer ? '1' : undefined} disabled={a != null} className={'btn eng-opt' + (a == null ? '' : j === q.answer ? ' ok' : j === a ? ' no' : '')} onClick={() => pick(j)}><span>{o}</span>{a != null && j === q.answer ? <Icon name="check" label={T('rightMark')} /> : j === a ? <Icon name="x" label={T('wrongMark')} /> : null}</button>)}
                    </div>
                    <p role="status" className={'eng-fb ' + (a === q.answer ? 'ok' : 'no')}>{a == null ? '' : a === q.answer ? <>{T('right')}{combo > 1 && <b className="eng-combo">{T('combo', { n: combo })}</b>}</> : <>{T('wrong', { a: '' })}<C>{q.options[q.answer]}</C></>}</p>
                    {a != null && <button ref={nextRef} className="btn primary eng-act" data-k="qnext" onClick={onNext}>{T(last ? 'result' : 'next')}</button>}
                </div>
            );
        }
        function Quiz({ idx, b, t }) {
            const qs = useMemo(() => t.quiz.map((q, i) => ({ q, i })).filter(x => x.q), [t]);
            const [i, setI] = useState(0), [res, setRes] = useState([]), score = res.filter(Boolean).length, [round, setRound] = useState(0);
            const key = TE.keyOf(idx, t.id);
            const answer = ok => { answerCard(key + ':' + qs[i].i, ok); setRes(r => [...r, ok]); if (ok) addXp(100); };
            const next = () => { if (i + 1 >= qs.length && !t.sims.length) update('completed', m => ({ ...(isMap(m) ? m : {}), [key]: true })); setI(i + 1); window.scrollTo(0, 0); };
            const L = TE.listOf(idx, b.id), nx = L[L.indexOf(t.id) + 1];
            return (
                <div className="eng-stack eng-narrow">
                    <Back to={href(b.id, t.id)}><C>{t.title}</C></Back>
                    {i < qs.length ? <Choice key={round + ':' + i} q={qs[i].q} i={i} n={qs.length} last={i + 1 >= qs.length} res={res} onAnswer={answer} onNext={next} /> : (
                        <section className="card eng-stack">
                            <div className="eng-end"><p className="eng-score">{score}/{qs.length}</p>{!t.sims.length && <Stamp fresh />}</div>
                            <Ticks res={res} n={qs.length} />
                            <h2>{T(score === qs.length ? 'allRight' : 'missed')}</h2>
                            <div className="eng-acts">
                                {nx && <a className="btn primary eng-act" data-k="nextTopic" href={href(b.id, nx)}>{T('nextL', { t: '' })}<C>{idx.topics[nx].t}</C></a>}
                                <button className={nx ? 'btn eng-act' : 'btn primary eng-act'} data-k="retry" onClick={() => { setI(0); setRes([]); setRound(round + 1); }}>{T('again')}</button>
                                <a className="btn eng-act" href={href(b.id, t.id)}>{T('back')}</a>
                            </div>
                        </section>
                    )}
                </div>
            );
        }

        // การ์ดคำตอบ: ปัดขวา = จำได้ ปัดซ้าย = จำไม่ได้ (ปุ่มด้านล่างทำงานเดียวกัน)
        const SWIPE = 90;
        function SwipeCard({ onMark, onSide, children }) {
            const [x, setX] = useState(0), from = useRef(null);
            const end = e => { if (from.current == null) return; const dx = e.type === 'pointercancel' ? 0 : e.clientX - from.current; from.current = null; setX(0); onSide(0); if (Math.abs(dx) >= SWIPE) onMark(dx > 0); };
            return <div className={'card eng-swipe' + (x >= SWIPE ? ' yes' : x <= -SWIPE ? ' not' : '')} data-k="answer" data-i18n-skip style={x ? { transform: `translateX(${x}px) rotate(${x / 40}deg)`, transition: 'none' } : undefined}
                onPointerDown={e => { if (e.pointerType === 'mouse' && e.button) return; from.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
                onPointerMove={e => { if (from.current == null) return; const dx = e.clientX - from.current; setX(dx); onSide(Math.abs(dx) >= SWIPE ? Math.sign(dx) : 0); }} onPointerUp={end} onPointerCancel={end}>{children}</div>;
        }

        // ── ทบทวน: กองที่ครบกำหนดตอนเปิดหน้า ──
        function Review({ idx }) {
            const [keys] = useState(() => dueKeys(readMap('srs'), idx));
            const [s, retry] = useLoad(() => TE.questions(keys).then(m => { if (keys.length && !Object.keys(m).length) throw Object.assign(new Error(), { code: 'offline' }); return keys.filter(k => m[k]).map(k => ({ k, ...m[k] })); }), []);
            const [i, setI] = useState(0), [open, setOpen] = useState(false), [side, setSide] = useState(0);
            const mark = ok => { answerCard(s.v[i].k, ok); if (ok) addXp(30); setOpen(false); setI(i + 1); };
            return <Gate s={s} retry={retry}>{deck => {
                if (i >= deck.length) return <div className="empty"><Icon name="circle-check" /><p className="empty-title">{deck.length ? T('reviewed', { n: deck.length }) : T('noDue')}</p><a className="btn eng-act" href="#">{T('goLearn')}</a></div>;
                const c = deck[i];
                return (
                    <div className="eng-stack eng-narrow">
                        <p className="eng-mut">{T('left', { n: deck.length - i })} · <C>{c.topic}</C></p>
                        <h2 className="eng-q" data-i18n-skip>{c.q}</h2>
                        {open ? <><SwipeCard key={c.k} onMark={mark} onSide={setSide}>{c.a}</SwipeCard><div className="eng-acts eng-two"><button className={'btn eng-act' + (side < 0 ? ' on' : '')} data-k="notyet" onClick={() => mark(false)}>{T('notYet')}</button><button className={'btn primary eng-act' + (side > 0 ? ' lit' : '')} data-k="recalled" onClick={() => mark(true)}>{T('recalled')}</button></div></>
                            : <div><button className="btn primary eng-act" data-k="reveal" onClick={() => setOpen(true)}>{T('reveal')}</button></div>}
                    </div>
                );
            }}</Gate>;
        }

        // โจทย์คำนวณหนึ่งข้อในห้องสอบ: ตอบได้ครั้งเดียว แล้วเห็นวิธีคิด
        function CalcQ({ sim, i, n, last, res, onAnswer, onNext }) {
            const [a, setA] = useState(null), box = useRef(null), nextRef = useRef(null), lang = OME_I18N.lang();
            useEffect(() => { window.ENG_WORK.mount(box.current, sim, calcText(), { one: true, onEnd: ok => { setA(ok); onAnswer(ok); } }); }, [sim, lang]);
            useEffect(() => { if (a != null && nextRef.current) nextRef.current.focus({ preventScroll: true }); }, [a]);
            return (
                <div className="eng-stack">
                    <p className="eng-mut">{T('qOf', { i: i + 1, n })}</p>
                    <Ticks res={res} i={i} n={n} />
                    <h2 data-i18n-skip>{sim.title}</h2>
                    <div ref={box} data-k="calcq" data-i18n-skip></div>
                    {a != null && <button ref={nextRef} className="btn primary eng-act" data-k="qnext" onClick={onNext}>{T(last ? 'result' : 'next')}</button>}
                </div>
            );
        }

        // ── สอบ: สุ่มจากสาขาที่เลือก หรือจากบทที่เรียนครบแล้ว ──
        function Exam({ idx, d }) {
            const doneIds = Object.keys(idx.topics).filter(id => isDone(d, idx, id));
            const [scope, setScope] = useState(() => (TE.branch(idx, d.last.b) ? d.last.b : idx.branches[1] ? idx.branches[1].id : idx.branches[0].id));
            const [run, setRun] = useState(null); // {qs, i, score, res, at} | 'load' | 'err'
            const start = async n => {
                const ids = scope === '*' ? doneIds : TE.listOf(idx, scope);
                const keys = shuffled(ids.flatMap(id => Array.from({ length: idx.topics[id].q }, (_, i) => TE.keyOf(idx, id) + ':' + i))).slice(0, n);
                setRun('load');
                try {
                    const m = await TE.questions(keys), qs = keys.filter(k => m[k]).map(k => ({ k, ...m[k] }));
                    setRun(qs.length ? { qs, i: 0, score: 0, res: [], at: Date.now() } : 'err');
                } catch (e) { setRun('err'); }
            };
            const startCalc = async n => {
                setRun('load');
                try {
                    const E = await loadSims(), pool = shuffled([...new Set((scope === '*' ? doneIds : TE.listOf(idx, scope)).flatMap(id => E.forTopic(id)))].filter(window.ENG_WORK.can));
                    setRun(pool.length ? { calc: true, qs: Array.from({ length: n }, (_, i) => pool[i % pool.length]), i: 0, score: 0, res: [], at: Date.now() } : 'none');
                } catch (e) { setRun('err'); }
            };
            const answer = ok => { if (!run.calc) answerCard(run.qs[run.i].k, ok); if (ok) addXp(20); setRun(r => ({ ...r, score: r.score + (ok ? 1 : 0), res: [...r.res, ok] })); };
            const next = () => {
                if (run.i + 1 >= run.qs.length) update('exams', a => [{ date: new Date().toISOString(), score: run.score, total: run.qs.length, sec: Math.round((Date.now() - run.at) / 1000) }, ...(Array.isArray(a) ? a : [])].slice(0, 50));
                setRun({ ...run, i: run.i + 1 }); window.scrollTo(0, 0);
            };
            if (run && run.qs) {
                const end = run.i >= run.qs.length;
                return (
                    <div className="eng-stack eng-narrow">
                        {end ? <section className="card eng-stack"><p className="eng-score">{run.score}/{run.qs.length}</p><Ticks res={run.res} n={run.qs.length} />{(run.score === run.qs.length || !run.calc) && <h2>{T(run.score === run.qs.length ? 'allRight' : 'missed')}</h2>}<div><button className="btn primary eng-act" data-k="examAgain" onClick={() => setRun(null)}>{T('examAgain')}</button></div></section>
                            : <>{run.calc ? <CalcQ key={run.i} sim={run.qs[run.i]} i={run.i} n={run.qs.length} last={run.i + 1 >= run.qs.length} res={run.res} onAnswer={answer} onNext={next} /> : <Choice key={run.i} q={run.qs[run.i]} i={run.i} n={run.qs.length} last={run.i + 1 >= run.qs.length} res={run.res} onAnswer={answer} onNext={next} meta={run.qs[run.i].topic} />}<div><button className="btn ghost eng-act" style={{ marginLeft: -14 }} data-k="quit" onClick={() => setRun(null)}>{T('quit')}</button></div></>}
                    </div>
                );
            }
            return (
                <div className="eng-stack wide eng-narrow">
                    <section className="card eng-stack">
                        <div className="field"><label htmlFor="engScope">{T('scope')}</label>
                            <select id="engScope" className="select" value={scope} onChange={e => setScope(e.target.value)}>
                                {doneIds.length > 0 && <option value="*">{T('scopeDone')}</option>}
                                {idx.groups.map(g => <optgroup key={g.th} label={g.th}>{g.ids.map(id => <option key={id} value={id}>{TE.branch(idx, id).th}</option>)}</optgroup>)}
                            </select></div>
                        <div className="eng-acts">
                            <button className="btn primary eng-act" data-k="startCalc" disabled={run === 'load'} onClick={() => startCalc(5)}>{T('calcN', { n: 5 })}</button>
                            <button className="btn eng-act" data-k="start10" disabled={run === 'load'} onClick={() => start(10)}>{T('pickN', { n: 10 })}</button>
                            <button className="btn eng-act" data-k="start20" disabled={run === 'load'} onClick={() => start(20)}>{T('pickN', { n: 20 })}</button>
                        </div>
                        {(run === 'err' || run === 'none') && <p className="eng-fb no" role="alert">{T(run === 'err' ? 'offline' : 'noCalc')}</p>}
                    </section>
                    {d.exams.length > 0 && <section><h2 style={{ marginBottom: 8 }}>{T('recent')}</h2><div className="card eng-list">{d.exams.slice(0, 5).map(e => (
                        <div key={e.date} className="list-row"><span className="grow">{OME_I18N.date(e.date, { dateStyle: 'medium' })}</span><span className="end eng-num">{T('mins', { m: Math.max(1, Math.round((e.sec || 0) / 60)) })}</span><b className="eng-num">{e.score}/{e.total}</b></div>
                    ))}</div></section>}
                </div>
            );
        }

        // ── โน้ต: เปิดได้แม้โหลดบทเรียนไม่ได้ ──
        function Notes({ idx, d }) {
            const [q, setQ] = useState('');
            const all = Object.keys(d.notes).filter(k => d.notes[k] && String(d.notes[k].text || '').trim()).map(k => {
                const t = idx && idx.topics[k.slice(k.indexOf(':') + 1)];
                return { k, t, title: t ? t.t : k.slice(k.indexOf(':') + 1), text: String(d.notes[k].text), at: d.notes[k].updatedAt || 0 };
            }).sort((a, b) => b.at - a.at);
            const f = q.trim().toLowerCase(), L = f ? all.filter(n => (n.title + ' ' + n.text).toLowerCase().includes(f)) : all;
            if (!all.length) return <div className="empty"><Icon name="notebook-pen" /><p>{T('noNotes')}</p><a className="btn eng-act" href="#">{T('goLearn')}</a></div>;
            return (
                <div className="eng-stack eng-narrow">
                    <input className="input" type="search" data-k="notesQuery" value={q} onChange={e => setQ(e.target.value)} placeholder={T('searchNotes')} aria-label={T('searchNotes')} />
                    {L.length ? L.map(n => (
                        <article key={n.k} className="card" data-k="noteRow">
                            <h2 data-i18n-skip style={{ marginBottom: 8 }}>{n.t ? <a href={href(n.t.k, n.t.id)}>{n.title}</a> : n.title}</h2>
                            <div className="eng-md" style={{ fontSize: 'var(--ome-fs-base)' }} data-i18n-skip dangerouslySetInnerHTML={{ __html: mdToHtml(n.text) }} />
                        </article>
                    )) : <p className="eng-mut" role="status">{T('noMatch')}</p>}
                </div>
            );
        }

        function App() {
            const r = useRoute(), d = useData();
            const [, setLang] = useState(OME_I18N.lang());
            useEffect(() => OME_LANG.onChange(l => setLang(l)), []);
            const [s, retry, setIdx] = useLoad(() => TE.index(), []);
            const idx = s.st === 'ok' ? s.v : null;
            const b = idx && r.b ? TE.branch(idx, r.b) : null;
            const tid = b && idx.topics[r.t] ? r.t : '', packId = tid && idx.topics[tid].k;
            const [p, pRetry] = useLoad(() => (packId ? TE.pack(packId) : Promise.resolve(null)), [packId, idx]);
            const name = tid ? idx.topics[tid].t : b ? b.th : T('title');
            useEffect(() => { document.title = name + ' | Tanot'; });
            const due = idx ? dueKeys(d.srs, idx).length : 0;

            if (b && tid) return <Gate s={p.st === 'ok' && !p.v ? { st: 'load' } : p} retry={pRetry}>{pk => {
                const t = pk.topics[tid];
                if (!t) return <Gate s={{ st: p.st === 'ok' && pk.id !== packId ? 'load' : 'err', code: 'bad' }} retry={pRetry} />;
                return r.v === 'quiz' ? <Quiz key={tid} idx={idx} b={b} t={t} /> : <Topic key={tid} idx={idx} d={d} b={b} t={t} v={r.v} />;
            }}</Gate>;
            if (b) return <Branch key={b.id} idx={idx} d={d} b={b} />;

            const view = ['review', 'exam', 'notes'].includes(r.v) ? r.v : '';
            const tab = (v, label, n) => <a key={v} data-k={'tab-' + (v || 'learn')} className={'tab' + (view === v ? ' on' : '')} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, textDecoration: 'none', color: view === v ? 'var(--ome-text-1)' : 'var(--ome-text-2)' }} aria-current={view === v ? 'page' : undefined} href={v ? href('', '', v) : '#'}>{T(label)}{n > 0 && <span className="badge accent">{n}</span>}</a>;
            return (
                <>
                    <div className="page-head"><h1>{T('title')}</h1></div>
                    <nav className="tabs" aria-label={T('navAria')}>{tab('', 'tabLearn')}{tab('review', 'tabReview', due)}{tab('exam', 'tabExam')}{tab('notes', 'tabNotes')}</nav>
                    {view === 'notes' ? <Notes idx={idx} d={d} /> : (
                        <Gate s={s} retry={retry} onUpload={setIdx}>{ix => view === 'review' ? <Review key={view} idx={ix} /> : view === 'exam' ? <Exam idx={ix} d={d} /> : <Home idx={ix} d={d} setIdx={setIdx} />}</Gate>
                    )}
                </>
            );
        }

        ReactDOM.createRoot(document.getElementById('root')).render(<App />);
