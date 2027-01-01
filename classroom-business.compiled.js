(() => {
  const { useState, useEffect, useRef, useMemo } = React;
  const B = window.TanotBiz;
  const BUILTIN = JSON.parse(document.getElementById("course-data").textContent).business;
  const T = OME_I18N.scope("lbe-business", {
    th: {
      title: "\u0E18\u0E38\u0E23\u0E01\u0E34\u0E08",
      docTitle: "\u0E2B\u0E49\u0E2D\u0E07\u0E40\u0E23\u0E35\u0E22\u0E19\u0E18\u0E38\u0E23\u0E01\u0E34\u0E08",
      views: "\u0E21\u0E38\u0E21\u0E21\u0E2D\u0E07",
      tabMap: "\u0E2A\u0E32\u0E02\u0E32",
      tabReview: "\u0E17\u0E1A\u0E17\u0E27\u0E19",
      tabExam: "\u0E2A\u0E2D\u0E1A\u0E23\u0E27\u0E21",
      tabNotes: "\u0E42\u0E19\u0E49\u0E15",
      start: "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E40\u0E23\u0E35\u0E22\u0E19",
      resume: "\u0E40\u0E23\u0E35\u0E22\u0E19\u0E15\u0E48\u0E2D",
      read: "\u0E2D\u0E48\u0E32\u0E19",
      practice: "\u0E17\u0E33\u0E04\u0E33\u0E16\u0E32\u0E21 {n} \u0E02\u0E49\u0E2D",
      doneOf: "\u0E40\u0E23\u0E35\u0E22\u0E19\u0E41\u0E25\u0E49\u0E27 {d} \u0E08\u0E32\u0E01 {n}",
      search: "\u0E04\u0E49\u0E19\u0E2A\u0E32\u0E02\u0E32\u0E2B\u0E23\u0E37\u0E2D\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19",
      noMatch: '\u0E44\u0E21\u0E48\u0E1E\u0E1A "{q}"',
      nQ: "{n} \u0E02\u0E49\u0E2D",
      nTopics: "{n} \u0E2B\u0E31\u0E27\u0E02\u0E49\u0E2D",
      nUnits: "{d}/{n} \u0E1A\u0E17",
      lv0: "\u0E1E\u0E37\u0E49\u0E19\u0E10\u0E32\u0E19",
      lv1: "\u0E01\u0E25\u0E32\u0E07",
      lv2: "\u0E2A\u0E39\u0E07",
      m0: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E40\u0E23\u0E34\u0E48\u0E21",
      m1: "\u0E01\u0E33\u0E25\u0E31\u0E07\u0E1D\u0E36\u0E01",
      m2: "\u0E04\u0E25\u0E48\u0E2D\u0E07",
      m3: "\u0E41\u0E21\u0E48\u0E19",
      summary: "\u0E1A\u0E17\u0E2A\u0E23\u0E38\u0E1B\u0E17\u0E31\u0E49\u0E07\u0E2A\u0E32\u0E02\u0E32",
      levelTest: "\u0E17\u0E14\u0E2A\u0E2D\u0E1A\u0E17\u0E49\u0E32\u0E22\u0E23\u0E30\u0E14\u0E31\u0E1A",
      levelTestOf: "\u0E17\u0E14\u0E2A\u0E2D\u0E1A\u0E17\u0E49\u0E32\u0E22\u0E23\u0E30\u0E14\u0E31\u0E1A{l}",
      passed: "\u0E1C\u0E48\u0E32\u0E19",
      keys: "\u0E43\u0E08\u0E04\u0E27\u0E32\u0E21\u0E2B\u0E25\u0E31\u0E01",
      note: "\u0E42\u0E19\u0E49\u0E15",
      notePh: "\u0E08\u0E14\u0E2A\u0E34\u0E48\u0E07\u0E17\u0E35\u0E48\u0E2D\u0E22\u0E32\u0E01\u0E08\u0E33",
      notePreview: "\u0E14\u0E39\u0E15\u0E31\u0E27\u0E2D\u0E22\u0E48\u0E32\u0E07",
      noteEdit: "\u0E41\u0E01\u0E49\u0E44\u0E02",
      toc: "\u0E43\u0E19\u0E1A\u0E17\u0E19\u0E35\u0E49",
      qOf: "\u0E02\u0E49\u0E2D {i} \u0E08\u0E32\u0E01 {n}",
      typeMode: "\u0E1E\u0E34\u0E21\u0E1E\u0E4C\u0E15\u0E2D\u0E1A\u0E40\u0E2D\u0E07",
      pickMode: "\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E15\u0E2D\u0E1A",
      typed: "\u0E04\u0E33\u0E15\u0E2D\u0E1A\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13",
      show: "\u0E14\u0E39\u0E40\u0E09\u0E25\u0E22",
      answer: "\u0E40\u0E09\u0E25\u0E22",
      gotIt: "\u0E15\u0E2D\u0E1A\u0E16\u0E39\u0E01",
      missed: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01",
      right: "\u0E16\u0E39\u0E01",
      wrong: "\u0E1C\u0E34\u0E14",
      next: "\u0E02\u0E49\u0E2D\u0E15\u0E48\u0E2D\u0E44\u0E1B",
      finish: "\u0E14\u0E39\u0E1C\u0E25",
      score: "{s} \u0E08\u0E32\u0E01 {n}",
      retryWrong: "\u0E17\u0E33\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E02\u0E49\u0E2D\u0E17\u0E35\u0E48\u0E1C\u0E34\u0E14 ({n})",
      again: "\u0E17\u0E33\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07",
      back: "\u0E01\u0E25\u0E31\u0E1A",
      yours: "\u0E15\u0E2D\u0E1A: {a}",
      correctIs: "\u0E40\u0E09\u0E25\u0E22: {a}",
      noDue: "\u0E44\u0E21\u0E48\u0E21\u0E35\u0E02\u0E49\u0E2D\u0E04\u0E23\u0E1A\u0E01\u0E33\u0E2B\u0E19\u0E14\u0E17\u0E1A\u0E17\u0E27\u0E19",
      exam10: "\u0E2A\u0E2D\u0E1A 10 \u0E02\u0E49\u0E2D",
      exam20: "\u0E2A\u0E2D\u0E1A 20 \u0E02\u0E49\u0E2D",
      recent: "\u0E1C\u0E25\u0E2A\u0E2D\u0E1A\u0E25\u0E48\u0E32\u0E2A\u0E38\u0E14",
      noExam: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E40\u0E04\u0E22\u0E2A\u0E2D\u0E1A",
      mins: "{m}:{s} \u0E19\u0E32\u0E17\u0E35",
      findNotes: "\u0E04\u0E49\u0E19\u0E43\u0E19\u0E42\u0E19\u0E49\u0E15",
      noNotes: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E21\u0E35\u0E42\u0E19\u0E49\u0E15",
      loading: "\u0E01\u0E33\u0E25\u0E31\u0E07\u0E42\u0E2B\u0E25\u0E14\u0E40\u0E19\u0E37\u0E49\u0E2D\u0E2B\u0E32",
      notFound: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19\u0E19\u0E35\u0E49",
      import: "\u0E19\u0E33\u0E40\u0E02\u0E49\u0E32\u0E40\u0E19\u0E37\u0E49\u0E2D\u0E2B\u0E32",
      importQ: "\u0E2D\u0E31\u0E1B\u0E42\u0E2B\u0E25\u0E14\u0E40\u0E19\u0E37\u0E49\u0E2D\u0E2B\u0E32 {f} \u0E2A\u0E32\u0E02\u0E32 {q} \u0E02\u0E49\u0E2D \u0E02\u0E36\u0E49\u0E19 Cloudflare?",
      importOk: "\u0E19\u0E33\u0E40\u0E02\u0E49\u0E32\u0E41\u0E25\u0E49\u0E27 {f} \u0E2A\u0E32\u0E02\u0E32",
      none: "\u0E1A\u0E19 Cloudflare \u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E21\u0E35\u0E0A\u0E38\u0E14\u0E40\u0E19\u0E37\u0E49\u0E2D\u0E2B\u0E32 \u0E41\u0E2A\u0E14\u0E07\u0E40\u0E09\u0E1E\u0E32\u0E30 {n} \u0E2A\u0E32\u0E02\u0E32\u0E40\u0E14\u0E34\u0E21",
      offline: "\u0E15\u0E34\u0E14\u0E15\u0E48\u0E2D Cloudflare \u0E44\u0E21\u0E48\u0E44\u0E14\u0E49 \u0E41\u0E2A\u0E14\u0E07\u0E40\u0E19\u0E37\u0E49\u0E2D\u0E2B\u0E32\u0E17\u0E35\u0E48\u0E21\u0E35\u0E43\u0E19\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07",
      badRemote: "\u0E0A\u0E38\u0E14\u0E40\u0E19\u0E37\u0E49\u0E2D\u0E2B\u0E32\u0E1A\u0E19 Cloudflare \u0E40\u0E2A\u0E35\u0E22 \u0E19\u0E33\u0E40\u0E02\u0E49\u0E32\u0E44\u0E1F\u0E25\u0E4C\u0E43\u0E2B\u0E21\u0E48",
      retry: "\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48",
      errBad: "\u0E44\u0E1F\u0E25\u0E4C\u0E19\u0E35\u0E49\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48\u0E0A\u0E38\u0E14\u0E40\u0E19\u0E37\u0E49\u0E2D\u0E2B\u0E32\u0E18\u0E38\u0E23\u0E01\u0E34\u0E08\u0E17\u0E35\u0E48\u0E16\u0E39\u0E01\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A {w}",
      errOrder: "\u0E04\u0E33\u0E16\u0E32\u0E21\u0E40\u0E14\u0E34\u0E21\u0E2B\u0E32\u0E22\u0E2B\u0E23\u0E37\u0E2D\u0E2A\u0E25\u0E31\u0E1A\u0E25\u0E33\u0E14\u0E31\u0E1A\u0E17\u0E35\u0E48 {w} \u0E08\u0E36\u0E07\u0E44\u0E21\u0E48\u0E19\u0E33\u0E40\u0E02\u0E49\u0E32 \u0E40\u0E1E\u0E23\u0E32\u0E30\u0E01\u0E32\u0E23\u0E4C\u0E14\u0E17\u0E1A\u0E17\u0E27\u0E19\u0E08\u0E30\u0E0A\u0E35\u0E49\u0E1C\u0E34\u0E14\u0E02\u0E49\u0E2D",
      errNet: "\u0E2D\u0E31\u0E1B\u0E42\u0E2B\u0E25\u0E14\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08 \u0E40\u0E19\u0E37\u0E49\u0E2D\u0E2B\u0E32\u0E40\u0E14\u0E34\u0E21\u0E22\u0E31\u0E07\u0E2D\u0E22\u0E39\u0E48 \u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48\u0E40\u0E21\u0E37\u0E48\u0E2D\u0E15\u0E48\u0E2D\u0E40\u0E19\u0E47\u0E15\u0E44\u0E14\u0E49",
      saveFail: "\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49 \u0E1E\u0E37\u0E49\u0E19\u0E17\u0E35\u0E48\u0E43\u0E19\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E40\u0E15\u0E47\u0E21"
    },
    en: {
      title: "Business",
      docTitle: "Business classroom",
      views: "Views",
      tabMap: "Subjects",
      tabReview: "Review",
      tabExam: "Exam",
      tabNotes: "Notes",
      start: "Start",
      resume: "Continue",
      read: "Read",
      practice: "Answer {n} questions",
      doneOf: "{d} of {n} studied",
      search: "Search subjects or lessons",
      noMatch: 'Nothing matches "{q}"',
      nQ: "{n} questions",
      nTopics: "{n} topics",
      nUnits: "{d}/{n} lessons",
      lv0: "Basic",
      lv1: "Intermediate",
      lv2: "Advanced",
      m0: "Not started",
      m1: "Practising",
      m2: "Fluent",
      m3: "Mastered",
      summary: "Subject summary",
      levelTest: "Level test",
      levelTestOf: "{l} level test",
      passed: "passed",
      keys: "Key points",
      note: "Notes",
      notePh: "Write what you want to remember",
      notePreview: "Preview",
      noteEdit: "Edit",
      toc: "In this lesson",
      qOf: "Question {i} of {n}",
      typeMode: "Type my answer",
      pickMode: "Choose an answer",
      typed: "Your answer",
      show: "Show answer",
      answer: "Answer",
      gotIt: "Got it",
      missed: "Not yet",
      right: "Correct",
      wrong: "Wrong",
      next: "Next question",
      finish: "See results",
      score: "{s} of {n}",
      retryWrong: "Redo wrong answers ({n})",
      again: "Try again",
      back: "Back",
      yours: "You: {a}",
      correctIs: "Answer: {a}",
      noDue: "Nothing is due for review",
      exam10: "10-question exam",
      exam20: "20-question exam",
      recent: "Recent results",
      noExam: "No exams yet",
      mins: "{m}:{s} min",
      findNotes: "Search notes",
      noNotes: "No notes yet",
      loading: "Loading lessons",
      notFound: "Lesson not found",
      import: "Import lessons",
      importQ: "Upload {f} subjects and {q} questions to Cloudflare?",
      importOk: "Imported {f} subjects",
      none: "No lesson pack on Cloudflare yet. Showing the original {n} subjects",
      offline: "Cloudflare is unreachable. Showing lessons saved on this device",
      badRemote: "The lesson pack on Cloudflare is damaged. Import the file again",
      retry: "Try again",
      errBad: "This file is not a valid business lesson pack {w}",
      errOrder: "Existing questions are missing or reordered at {w}. Nothing was imported because review cards would point to the wrong question",
      errNet: "Upload failed. Your current lessons are unchanged. Try again when online",
      saveFail: "Could not save. Storage on this device is full"
    }
  });
  window.OME_PAGE_LIVE_LANG = true;
  const DEF = { xp: 1250, written: {}, completed: {}, notes: {}, srs: {}, exams: [], mastery: {}, last: null };
  function read(k) {
    try {
      const v = JSON.parse(localStorage.getItem("lbe:business:" + k));
      return v == null ? DEF[k] : v;
    } catch {
      return DEF[k];
    }
  }
  function write(k, v) {
    try {
      localStorage.setItem("lbe:business:" + k, JSON.stringify(v));
      return true;
    } catch {
      window.tanotToast && tanotToast(T("saveFail"), "err");
      return false;
    }
  }
  const shuffled = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function mdToHtml(src, prefix) {
    const inline = (t) => t.replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>").replace(/==([^=]+)==/g, "<mark>$1</mark>");
    let html = "", list = "", n = 0;
    const end = () => {
      if (list) html += `</${list}>`;
      list = "";
    };
    const li = (tag, t) => {
      if (list !== tag) {
        end();
        html += `<${tag}>`;
        list = tag;
      }
      html += "<li>" + inline(t) + "</li>";
    };
    escapeHtml(src || "").split("\n").forEach((raw) => {
      const l = raw.trimEnd();
      const h = /^(#{1,3})\s+(.*)/.exec(l);
      if (h) {
        end();
        const d = h[1].length === 3 ? 3 : 2;
        html += `<h${d}${d === 2 && prefix ? ` id="${prefix}${n++}"` : ""}>${inline(h[2])}</h${d}>`;
      } else if (/^[-*]\s/.test(l)) li("ul", l.slice(2));
      else if (/^\d+\.\s/.test(l)) li("ol", l.replace(/^\d+\.\s/, ""));
      else if (l === "") end();
      else {
        end();
        html += "<p>" + inline(l) + "</p>";
      }
    });
    end();
    return html;
  }
  const headings = (src) => String(src || "").split("\n").filter((l) => /^#{1,2}\s/.test(l)).map((l) => l.replace(/^#+\s+/, "").replace(/[*`=]/g, ""));
  const Icon = ({ n }) => /* @__PURE__ */ React.createElement("svg", { className: "ome-icon", "aria-hidden": "true" }, /* @__PURE__ */ React.createElement("use", { href: "icons.svg#i-" + n }));
  const C = ({ children }) => /* @__PURE__ */ React.createElement("span", { "data-i18n-skip": "" }, children);
  const Lvl = ({ n }) => /* @__PURE__ */ React.createElement("span", { className: "bz-lvl", role: "img", "aria-label": T("m" + n) }, [1, 2, 3].map((i) => /* @__PURE__ */ React.createElement("i", { key: i, className: i <= n ? "on" : "" })));
  const scrolls = {};
  let forward = false;
  const here = () => decodeURIComponent(location.hash.slice(1));
  function go(to) {
    scrolls[here()] = window.scrollY;
    if (to === here()) return;
    forward = true;
    location.hash = to;
  }
  function Run({ items, title, reveal, record, onDone, onExit, saveTyped }) {
    const [round, setRound] = useState({ items, practice: false });
    const [i, setI] = useState(0);
    const [answers, setAnswers] = useState([]);
    const [typing, setTyping] = useState(false);
    const [picked, setPicked] = useState(null);
    const [text, setText] = useState("");
    const [shown, setShown] = useState(false);
    const head = useRef(null), nextBtn = useRef(null), moved = useRef(false);
    const q = round.items[i], last = i + 1 >= round.items.length;
    const order = useMemo(() => shuffled([0, 1, 2, 3]), [round, i]);
    useEffect(() => {
      if (moved.current && head.current) {
        window.scrollTo(0, 0);
        head.current.focus({ preventScroll: true });
      }
      moved.current = true;
    }, [i, round]);
    useEffect(() => {
      if (shown && !typing && nextBtn.current) nextBtn.current.focus();
    }, [shown]);
    const mark = (ok, given) => {
      if (!round.practice) record(q, ok);
      const all = answers.concat({ q, unit: q.unit, ok, given });
      setAnswers(all);
      return all;
    };
    const advance = (all) => {
      if (last && !round.practice) onDone(all);
      setPicked(null);
      setText("");
      setShown(false);
      setI(i + 1);
    };
    const pick = (o) => {
      if (shown) return;
      setPicked(o);
      if (reveal) {
        setShown(true);
        mark(o === q.answer, q.options[o]);
      }
    };
    const selfMark = (ok) => {
      if (saveTyped) saveTyped(q, text.trim());
      advance(mark(ok, text.trim()));
    };
    const restart = (list, practice) => {
      setRound({ items: list, practice });
      setAnswers([]);
      setPicked(null);
      setText("");
      setShown(false);
      setI(0);
    };
    if (!q) {
      const ok = answers.filter((a) => a.ok).length, wrong = answers.filter((a) => !a.ok).map((a) => a.q);
      return /* @__PURE__ */ React.createElement("section", { className: "bz-run", "data-k": "result" }, /* @__PURE__ */ React.createElement("h1", { ref: head, tabIndex: "-1" }, title), /* @__PURE__ */ React.createElement("p", { className: "bz-score", role: "status" }, T("score", { s: ok, n: answers.length })), /* @__PURE__ */ React.createElement("div", { className: "bz-foot" }, /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "exit", onClick: onExit }, T("back")), wrong.length > 0 ? /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "retry-wrong", onClick: () => restart(wrong, true) }, T("retryWrong", { n: wrong.length })) : /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "retry", onClick: () => restart(items, false) }, T("again"))), /* @__PURE__ */ React.createElement("ol", { className: "bz-res", "data-i18n-skip": "" }, answers.map((a, n) => /* @__PURE__ */ React.createElement("li", { key: n }, /* @__PURE__ */ React.createElement("h3", null, a.q.q), /* @__PURE__ */ React.createElement("p", { className: a.ok ? "ok" : "no" }, T("yours", { a: a.given })), (!a.ok || a.given !== a.q.options[a.q.answer]) && /* @__PURE__ */ React.createElement("p", null, T("correctIs", { a: a.q.options[a.q.answer] })), a.q.why && /* @__PURE__ */ React.createElement("p", { className: "bz-sub" }, a.q.why)))));
    }
    return /* @__PURE__ */ React.createElement("section", { className: "bz-run", "data-k": "run" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("button", { className: "bz-back btn ghost sm", "data-k": "leave", onClick: onExit }, /* @__PURE__ */ React.createElement(Icon, { n: "chevron-left" }), T("back")), /* @__PURE__ */ React.createElement("p", { className: "bz-sub" }, title, " \xB7 ", T("qOf", { i: i + 1, n: round.items.length })), /* @__PURE__ */ React.createElement("div", { className: "meter sm", style: { marginTop: "var(--ome-sp-2)" } }, /* @__PURE__ */ React.createElement("i", { style: { width: i / round.items.length * 100 + "%" } }))), /* @__PURE__ */ React.createElement("h1", { ref: head, tabIndex: "-1", style: { fontSize: "var(--ome-fs-xl)" }, "data-i18n-skip": "" }, q.q), typing ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("textarea", { className: "textarea", rows: "4", "data-k": "typed", "aria-label": T("typed"), placeholder: T("typed"), value: text, readOnly: shown, onChange: (e) => setText(e.target.value) }), shown && /* @__PURE__ */ React.createElement("div", { className: "callout", role: "status" }, /* @__PURE__ */ React.createElement("p", { className: "bz-sub" }, T("answer")), /* @__PURE__ */ React.createElement("p", { "data-i18n-skip": "" }, /* @__PURE__ */ React.createElement("strong", null, q.options[q.answer])), q.why && /* @__PURE__ */ React.createElement("p", { "data-i18n-skip": "" }, q.why)), /* @__PURE__ */ React.createElement("div", { className: "bz-foot" }, shown ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "missed", onClick: () => selfMark(false) }, T("missed")), /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "gotit", onClick: () => selfMark(true) }, T("gotIt"))) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "show", disabled: !text.trim(), onClick: () => setShown(true) }, T("show")), /* @__PURE__ */ React.createElement("button", { className: "btn ghost", "data-k": "mode", onClick: () => setTyping(false) }, T("pickMode"))))) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "bz-opts" }, order.map((o, n) => {
      const ok = shown && o === q.answer, no = shown && o === picked && o !== q.answer;
      return /* @__PURE__ */ React.createElement("button", { key: o, className: "btn bz-opt" + (ok ? " ok" : no ? " no" : ""), "data-k": "opt", "data-o": o, "aria-pressed": picked === o, "aria-disabled": shown, onClick: () => pick(o) }, /* @__PURE__ */ React.createElement("span", { className: "abc", "data-i18n-skip": "" }, "\u0E01\u0E02\u0E04\u0E07"[n]), /* @__PURE__ */ React.createElement(C, null, q.options[o]), (ok || no) && /* @__PURE__ */ React.createElement("span", { className: "st" }, T(ok ? "right" : "wrong")));
    })), shown && q.why && /* @__PURE__ */ React.createElement("p", { className: "callout", role: "status", "data-k": "why", "data-i18n-skip": "" }, q.why), /* @__PURE__ */ React.createElement("div", { className: "bz-foot" }, (shown || !reveal) && /* @__PURE__ */ React.createElement("button", { className: "btn primary", ref: nextBtn, "data-k": "next", disabled: picked == null, onClick: () => advance(reveal ? answers : mark(picked === q.answer, q.options[picked])) }, T(last ? "finish" : "next")), !shown && /* @__PURE__ */ React.createElement("button", { className: "btn ghost", "data-k": "mode", onClick: () => {
      setPicked(null);
      setTyping(true);
    } }, T("typeMode")))));
  }
  function Note({ value, onChange }) {
    const [view, setView] = useState(false);
    return /* @__PURE__ */ React.createElement("section", { className: "bz-stack", style: { gap: "var(--ome-sp-2)" } }, /* @__PURE__ */ React.createElement("div", { className: "bz-head", style: { marginBottom: 0 } }, /* @__PURE__ */ React.createElement("h2", { id: "bz-note" }, T("note")), value && /* @__PURE__ */ React.createElement("button", { className: "btn ghost sm", "data-k": "note-view", onClick: () => setView(!view) }, T(view ? "noteEdit" : "notePreview"))), view && value ? /* @__PURE__ */ React.createElement("div", { className: "bz-read", "data-i18n-skip": "", dangerouslySetInnerHTML: { __html: mdToHtml(value) } }) : /* @__PURE__ */ React.createElement("textarea", { className: "textarea", rows: "4", "data-k": "note", "aria-labelledby": "bz-note", placeholder: T("notePh"), value, onChange: (e) => onChange(e.target.value) }));
  }
  function App() {
    const [route, setRoute] = useState(here());
    const [course, setCourse] = useState(BUILTIN);
    const [net, setNet] = useState("loading");
    const [, redraw] = useState(0);
    const [S, setS] = useState(() => Object.fromEntries(Object.keys(DEF).map((k) => [k, read(k)])));
    const [query, setQuery] = useState("");
    const [noteQ, setNoteQ] = useState("");
    const [exam, setExam] = useState(null);
    const [busy, setBusy] = useState(false);
    const [visit, setVisit] = useState(0);
    const file = useRef(null), ready = useRef(false);
    useEffect(() => OME_LANG.onChange(() => redraw((n) => n + 1)), []);
    useEffect(() => {
      const onHash = () => {
        setRoute(here());
        setExam(null);
        setVisit((v) => v + 1);
      };
      window.addEventListener("hashchange", onHash);
      return () => window.removeEventListener("hashchange", onHash);
    }, []);
    useEffect(() => {
      window.scrollTo(0, forward ? 0 : scrolls[route] || 0);
      forward = false;
    }, [route]);
    const refresh = () => {
      setNet("loading");
      return B.load(BUILTIN).then((r) => {
        ready.current = true;
        setCourse(r.course);
        setNet(r.state);
      });
    };
    useEffect(() => {
      B.cached(BUILTIN).then((c) => {
        if (c && !ready.current) {
          ready.current = true;
          setCourse(c);
        }
      });
      refresh();
    }, []);
    const update = (k, fn) => {
      const v = fn(read(k));
      if (write(k, v)) setS((s) => ({ ...s, [k]: v }));
    };
    const gain = (n) => {
      if (window.LearnCore) LearnCore.award("biz", n);
      update("xp", (x) => x + n);
    };
    const lvOf = (u) => S.mastery[u] && S.mastery[u].lv || (S.completed["business:" + u] ? 1 : 0);
    const units = useMemo(() => B.units(course), [course]);
    const bank = useMemo(() => B.bank(course), [course]);
    const due = bank.filter((q) => S.srs[q.key] && S.srs[q.key].due <= Date.now());
    const doneN = units.filter((u) => lvOf(u) > 0).length;
    const [page, ...rest] = route.split("/");
    const unit = rest.join("/");
    const fieldId = rest[0];
    const title = { f: B.unitTitle(unit), u: B.unitTitle(unit), q: B.unitTitle(unit) }[page];
    useEffect(() => {
      document.title = (title ? title + " | " : "") + T("docTitle") + " | Tanot";
    });
    useEffect(() => {
      if (page === "u" && units.includes(unit)) update("last", () => ({ u: unit, at: Date.now() }));
    }, [route, units]);
    const grade = (xp) => (q, ok) => {
      update("srs", (s) => ({ ...s, [q.key]: LearnCore.lbeNext(s[q.key], ok, Date.now()) }));
      if (ok) gain(xp);
    };
    const saveTyped = (q, text) => update("written", (w) => ({ ...w, [q.key.replace(/^business:/, "")]: text }));
    const setMastery = (patch) => update("mastery", (m) => {
      const out = { ...m };
      Object.keys(patch).forEach((u) => {
        out[u] = { ...out[u], ...patch[u], at: Date.now() };
      });
      return out;
    });
    const finishUnit = (u) => (answers) => {
      setMastery({ [u]: { lv: B.afterUnit(lvOf(u), answers.filter((a) => a.ok).length, answers.length) } });
      if (!u.includes("/")) update("completed", (c) => ({ ...c, ["business:" + u]: true }));
    };
    const finishTest = (f, k, ids) => (answers) => {
      const up = B.afterTest(lvOf, ids, answers), patch = {};
      Object.keys(up).forEach((u) => {
        patch[u] = { lv: up[u] };
      });
      const ok = answers.filter((a) => a.ok).length, n = answers.length, key = f + "#" + k, old = read("mastery")[key];
      patch[key] = old && old.ok / old.n > ok / n ? {} : { ok, n };
      setMastery(patch);
    };
    const finishExam = (t0) => (answers) => update("exams", (list) => [{
      date: (/* @__PURE__ */ new Date()).toISOString(),
      score: answers.filter((a) => a.ok).length,
      total: answers.length,
      sec: Math.round((Date.now() - t0) / 1e3)
    }, ...list].slice(0, 50));
    const importFile = async (e) => {
      const f = e.target.files[0];
      e.target.value = "";
      if (!f) return;
      setBusy(true);
      try {
        const p = await B.prepare(await f.text(), BUILTIN);
        if (await tanotConfirm(T("importQ", { f: p.fields, q: p.questions }))) {
          await B.upload(p.course);
          ready.current = true;
          setCourse(p.course);
          setNet("ok");
          if (window.TanotData && TanotData.update) TanotData.update("tanot:home:cache", (c) => {
            if (!c) return void 0;
            delete c.biz;
            return c;
          });
          tanotToast(T("importOk", { f: p.fields }), "ok");
        }
      } catch (err) {
        await tanotAlert(T({ bad: "errBad", order: "errOrder" }[err.code] || "errNet", { w: err.where || "" }));
      }
      setBusy(false);
    };
    const importBtn = (cls) => /* @__PURE__ */ React.createElement("button", { className: "btn " + cls, "data-k": "import", disabled: busy, onClick: () => file.current.click() }, /* @__PURE__ */ React.createElement(Icon, { n: "upload" }), T("import"));
    const tab = (id, key, extra) => /* @__PURE__ */ React.createElement("button", { className: "tab" + (route === id ? " on" : ""), "data-k": "tab-" + (id || "map"), "aria-current": route === id ? "page" : void 0, onClick: () => go(id) }, T(key), extra);
    const back = (to, label) => /* @__PURE__ */ React.createElement("button", { className: "bz-back btn ghost sm", "data-k": "back", onClick: () => go(to) }, /* @__PURE__ */ React.createElement(Icon, { n: "chevron-left" }), label);
    const wait = /* @__PURE__ */ React.createElement("div", { className: "empty", role: "status" }, /* @__PURE__ */ React.createElement("span", { className: "spinner", "aria-hidden": "true" }), /* @__PURE__ */ React.createElement("p", null, T("loading")));
    const pending = net === "loading" && !ready.current;
    const mapView = () => {
      const saved = S.last && units.includes(S.last.u) ? S.last.u : null;
      const at = saved ? units.indexOf(saved) : 0;
      const next = saved && lvOf(saved) < 2 ? saved : units.slice(at).concat(units.slice(0, at)).find((u) => !lvOf(u)) || units[0];
      const q = query.trim().toLowerCase();
      const rowOf = (f) => {
        const c = course[f.id], mine = units.filter((u) => u.split("/")[0] === f.id), d = mine.filter((u) => lvOf(u)).length, all = f.levels.flat();
        const hits = q ? all.filter((t) => t.title.toLowerCase().includes(q)) : [];
        if (q && !hits.length && !f.title.toLowerCase().includes(q)) return null;
        return /* @__PURE__ */ React.createElement("button", { key: f.id, className: "list-row", "data-k": "field", "data-id": f.id, onClick: () => go("f/" + f.id) }, /* @__PURE__ */ React.createElement("span", { className: "grow" }, /* @__PURE__ */ React.createElement(C, null, f.title), hits.length > 0 && /* @__PURE__ */ React.createElement("small", { "data-i18n-skip": "" }, hits.map((t) => t.title).join(" \xB7 "))), !c ? /* @__PURE__ */ React.createElement("span", { className: "end" }, T("nTopics", { n: all.length })) : mine.length > 1 ? /* @__PURE__ */ React.createElement("span", { className: "end" }, T("nUnits", { d, n: mine.length })) : d ? /* @__PURE__ */ React.createElement(Lvl, { n: lvOf(f.id) }) : /* @__PURE__ */ React.createElement("span", { className: "end" }, T("nQ", { n: c.quiz.length })));
      };
      const groups = B.GROUPS.map((g) => ({ g, rows: B.FIELDS.filter((f) => f.group === g[0]).map(rowOf).filter(Boolean) })).filter((x) => x.rows.length);
      return /* @__PURE__ */ React.createElement(React.Fragment, null, (net === "none" || net === "offline" || net === "bad") && /* @__PURE__ */ React.createElement("div", { className: "callout bz-next" + (net === "none" ? " info" : " warn"), role: "status", "data-k": "net" }, /* @__PURE__ */ React.createElement("p", null, T({ none: "none", offline: "offline", bad: "badRemote" }[net], { n: units.length })), net === "offline" ? /* @__PURE__ */ React.createElement("button", { className: "btn sm", "data-k": "reload", onClick: refresh }, T("retry")) : importBtn("sm")), /* @__PURE__ */ React.createElement("section", { className: "card bz-next" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h2", { "data-i18n-skip": "" }, B.unitTitle(next)), /* @__PURE__ */ React.createElement("p", { className: "bz-sub" }, T("doneOf", { d: doneN, n: units.length })), /* @__PURE__ */ React.createElement("div", { className: "meter sm" }, /* @__PURE__ */ React.createElement("i", { style: { width: doneN / units.length * 100 + "%" } }))), /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "continue", onClick: () => go("u/" + next) }, T(doneN || saved ? "resume" : "start"))), /* @__PURE__ */ React.createElement("input", { className: "input", type: "search", "data-k": "search", style: { width: "100%" }, "aria-label": T("search"), placeholder: T("search"), value: query, onChange: (e) => setQuery(e.target.value) }), groups.length ? /* @__PURE__ */ React.createElement("div", { className: "bz-groups" }, groups.map((x) => /* @__PURE__ */ React.createElement("section", { className: "bz-group", key: x.g[0] }, /* @__PURE__ */ React.createElement("h2", null, x.g[OME_I18N.lang() === "en" ? 2 : 1]), /* @__PURE__ */ React.createElement("div", { className: "list plain" }, x.rows)))) : /* @__PURE__ */ React.createElement("div", { className: "empty" }, /* @__PURE__ */ React.createElement("p", null, T("noMatch", { q: query.trim() }))));
    };
    const fieldView = (f) => {
      const c = course[f.id];
      const mine = units.filter((u) => u.split("/")[0] === f.id);
      const next = mine.find((u) => lvOf(u) < 2) || mine[0];
      return /* @__PURE__ */ React.createElement(React.Fragment, null, back("", T("title")), /* @__PURE__ */ React.createElement("div", { className: "bz-head" }, /* @__PURE__ */ React.createElement("h1", { "data-i18n-skip": "" }, f.title)), /* @__PURE__ */ React.createElement("div", { className: "bz-two" }, c && /* @__PURE__ */ React.createElement("aside", { className: "bz-stack" }, /* @__PURE__ */ React.createElement("section", { className: "card bz-stack", style: { gap: "var(--ome-sp-3)" } }, /* @__PURE__ */ React.createElement("h2", null, next === f.id ? T("summary") : /* @__PURE__ */ React.createElement(C, null, B.unitTitle(next))), next === f.id && /* @__PURE__ */ React.createElement("p", { "data-i18n-skip": "" }, c.overview), /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "field-start", onClick: () => go("u/" + next) }, T(lvOf(next) ? "resume" : "start")), next === f.id && c.quiz.length > 0 && /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "field-quiz", onClick: () => go("q/" + f.id) }, T("practice", { n: c.quiz.length }))), next !== f.id && /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "summary", onClick: () => go("u/" + f.id) }, T("summary"), /* @__PURE__ */ React.createElement(Lvl, { n: lvOf(f.id) }))), /* @__PURE__ */ React.createElement("div", null, f.levels.map((topics, k) => {
        const ids = topics.map((t) => f.id + "/" + t.id).filter((u) => units.includes(u));
        const pool = ids.reduce((n, u) => n + B.questions(course, u).length, 0), best = S.mastery[f.id + "#" + k];
        const pass = best && best.ok / best.n >= B.PASS;
        return /* @__PURE__ */ React.createElement("section", { key: k, className: "bz-lv" + (pass ? " full" : "") }, /* @__PURE__ */ React.createElement("h2", null, T("lv" + k)), /* @__PURE__ */ React.createElement("div", { className: "list plain" }, topics.map((t) => {
          const u = f.id + "/" + t.id;
          return ids.includes(u) ? /* @__PURE__ */ React.createElement("button", { key: u, className: "list-row", "data-k": "lesson", "data-id": u, onClick: () => go("u/" + u) }, /* @__PURE__ */ React.createElement("span", { className: "grow" }, /* @__PURE__ */ React.createElement(C, null, t.title)), /* @__PURE__ */ React.createElement(Lvl, { n: lvOf(u) })) : /* @__PURE__ */ React.createElement("div", { key: u, className: "list-row", "data-i18n-skip": "" }, /* @__PURE__ */ React.createElement("span", { className: "grow" }, t.title));
        }), pool >= 8 && /* @__PURE__ */ React.createElement("button", { className: "list-row", "data-k": "leveltest", onClick: () => go(`t/${f.id}/${k}`) }, /* @__PURE__ */ React.createElement("span", { className: "grow" }, /* @__PURE__ */ React.createElement("strong", null, T("levelTest"))), /* @__PURE__ */ React.createElement("span", { className: "end" }, best ? `${best.ok}/${best.n}${pass ? " " + T("passed") : ""}` : T("nQ", { n: Math.min(10, pool) })))));
      }))));
    };
    const readView = () => {
      const p = unit.split("/"), c = p[1] ? course[p[0]].lessons[p[1]] : course[p[0]], toc = headings(c.lesson);
      const noteKey = "business:" + unit, n = c.quiz.length;
      const quizBtn = (k) => n > 0 && /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": k, onClick: () => go("q/" + unit) }, T("practice", { n }));
      return /* @__PURE__ */ React.createElement(React.Fragment, null, back("f/" + p[0], /* @__PURE__ */ React.createElement(C, null, B.unitTitle(p[0]))), /* @__PURE__ */ React.createElement("div", { className: "bz-head" }, /* @__PURE__ */ React.createElement("h1", null, p[1] ? /* @__PURE__ */ React.createElement(C, null, B.unitTitle(unit)) : T("summary"))), /* @__PURE__ */ React.createElement("div", { className: "bz-two" }, /* @__PURE__ */ React.createElement("article", { className: "bz-stack", style: { gap: "var(--ome-sp-5)" } }, /* @__PURE__ */ React.createElement("div", { className: "bz-read", "data-i18n-skip": "" }, c.overview && /* @__PURE__ */ React.createElement("p", null, c.overview), /* @__PURE__ */ React.createElement("div", { dangerouslySetInnerHTML: { __html: mdToHtml(c.lesson, "bz-h") } })), c.keyConcepts && c.keyConcepts.length > 0 && /* @__PURE__ */ React.createElement("section", null, /* @__PURE__ */ React.createElement("h2", null, T("keys")), /* @__PURE__ */ React.createElement("div", { className: "bz-read", "data-i18n-skip": "" }, /* @__PURE__ */ React.createElement("ul", null, c.keyConcepts.map((k, i) => /* @__PURE__ */ React.createElement("li", { key: i }, k))))), /* @__PURE__ */ React.createElement("div", null, quizBtn("quiz")), /* @__PURE__ */ React.createElement(Note, { key: unit, value: S.notes[noteKey] && S.notes[noteKey].text || "", onChange: (text) => update("notes", (m) => ({ ...m, [noteKey]: { text, updatedAt: Date.now() } })) })), toc.length > 0 && /* @__PURE__ */ React.createElement("aside", { className: "bz-toc", "aria-label": T("toc") }, /* @__PURE__ */ React.createElement("h3", { style: { paddingBottom: "var(--ome-sp-2)" } }, T("toc")), /* @__PURE__ */ React.createElement("div", { className: "list plain" }, toc.map((h, i) => /* @__PURE__ */ React.createElement("button", { key: i, className: "list-row", "data-i18n-skip": "", onClick: () => document.getElementById("bz-h" + i).scrollIntoView() }, h))))));
    };
    const notesView = () => {
      const q = noteQ.trim().toLowerCase();
      const all = Object.keys(S.notes).filter((k) => /^business:/.test(k) && S.notes[k] && (S.notes[k].text || "").trim()).map((k) => ({ u: k.slice(9), text: S.notes[k].text, at: S.notes[k].updatedAt || 0 })).sort((a, b) => b.at - a.at);
      const list = all.filter((n) => !q || (n.text + " " + B.unitTitle(n.u)).toLowerCase().includes(q));
      if (!all.length) return /* @__PURE__ */ React.createElement("div", { className: "empty" }, /* @__PURE__ */ React.createElement(Icon, { n: "notebook" }), /* @__PURE__ */ React.createElement("p", null, T("noNotes")));
      return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("input", { className: "input", type: "search", "data-k": "notesQuery", style: { width: "100%", marginBottom: "var(--ome-sp-3)" }, "aria-label": T("findNotes"), placeholder: T("findNotes"), value: noteQ, onChange: (e) => setNoteQ(e.target.value) }), list.length ? /* @__PURE__ */ React.createElement("div", { className: "list plain" }, list.map((n) => /* @__PURE__ */ React.createElement("button", { key: n.u, className: "list-row", "data-k": "noteRow", onClick: () => go((units.includes(n.u) ? "u/" : "f/") + n.u) }, /* @__PURE__ */ React.createElement("span", { className: "grow" }, /* @__PURE__ */ React.createElement(C, null, B.unitTitle(n.u)), /* @__PURE__ */ React.createElement("small", { "data-i18n-skip": "" }, n.text.replace(/[#*`=]/g, "").trim().slice(0, 90))), /* @__PURE__ */ React.createElement("span", { className: "end" }, n.at ? OME_I18N.date(n.at) : "")))) : /* @__PURE__ */ React.createElement("div", { className: "empty" }, /* @__PURE__ */ React.createElement("p", null, T("noMatch", { q: noteQ.trim() }))));
    };
    const examView = () => /* @__PURE__ */ React.createElement("div", { className: "bz-stack" }, /* @__PURE__ */ React.createElement("div", { className: "bz-foot" }, /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "start10", onClick: () => setExam({ t0: Date.now(), items: shuffled(bank).slice(0, 10) }) }, T("exam10")), /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "start20", onClick: () => setExam({ t0: Date.now(), items: shuffled(bank).slice(0, 20) }) }, T("exam20"))), /* @__PURE__ */ React.createElement("section", null, /* @__PURE__ */ React.createElement("h2", { style: { paddingBottom: "var(--ome-sp-2)" } }, T("recent")), S.exams.length ? /* @__PURE__ */ React.createElement("div", { className: "list plain" }, S.exams.slice(0, 10).map((e) => /* @__PURE__ */ React.createElement("div", { className: "list-row", key: e.date }, /* @__PURE__ */ React.createElement("span", { className: "grow" }, OME_I18N.date(e.date)), /* @__PURE__ */ React.createElement("span", { className: "end" }, T("mins", { m: Math.floor(e.sec / 60), s: String(e.sec % 60).padStart(2, "0") })), /* @__PURE__ */ React.createElement("strong", null, e.score, "/", e.total)))) : /* @__PURE__ */ React.createElement("p", { className: "bz-sub" }, T("noExam"))));
    const body = () => {
      const f = B.field(fieldId);
      if (page === "") return mapView();
      if (page === "notes") return notesView();
      if (page === "f" && f) return fieldView(f);
      if (pending) return wait;
      if (page === "u" && units.includes(unit)) return readView();
      if (page === "q" && units.includes(unit)) return /* @__PURE__ */ React.createElement(Run, { key: visit, title: /* @__PURE__ */ React.createElement(C, null, B.unitTitle(unit)), items: B.questions(course, unit), reveal: true, record: grade(100), saveTyped, onDone: finishUnit(unit), onExit: () => go("f/" + fieldId) });
      if (page === "t" && f && f.levels[rest[1]]) {
        const ids = f.levels[rest[1]].map((t) => f.id + "/" + t.id).filter((u) => units.includes(u));
        const pool = ids.flatMap((u) => B.questions(course, u));
        if (pool.length >= 8) return /* @__PURE__ */ React.createElement(Run, { key: visit, title: T("levelTestOf", { l: T("lv" + rest[1]) }), items: shuffled(pool).slice(0, 10), record: grade(20), onDone: finishTest(f.id, rest[1], ids), onExit: () => go("f/" + f.id) });
      }
      if (page === "review") return /* @__PURE__ */ React.createElement(Review, { key: visit, due, record: grade(30), onExit: () => go("") });
      if (page === "exam") return exam ? /* @__PURE__ */ React.createElement(Run, { title: T("tabExam"), items: exam.items, record: grade(20), onDone: finishExam(exam.t0), onExit: () => setExam(null) }) : examView();
      return /* @__PURE__ */ React.createElement("div", { className: "empty" }, /* @__PURE__ */ React.createElement("p", null, T("notFound")), /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: () => go("") }, T("tabMap")));
    };
    const top = ["", "review", "exam", "notes"].includes(route);
    return /* @__PURE__ */ React.createElement("main", { className: "page bz" }, top && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "bz-head" }, /* @__PURE__ */ React.createElement("h1", null, T("title")), net === "ok" && route === "" && importBtn("ghost sm")), /* @__PURE__ */ React.createElement("nav", { className: "tabs", "aria-label": T("views") }, tab("", "tabMap"), tab("review", "tabReview", due.length > 0 && /* @__PURE__ */ React.createElement("span", { className: "badge accent", style: { marginInlineStart: "var(--ome-sp-2)" } }, due.length)), tab("exam", "tabExam"), tab("notes", "tabNotes"))), body(), /* @__PURE__ */ React.createElement("input", { ref: file, type: "file", accept: ".json,application/json", hidden: true, "data-k": "import-file", onChange: importFile }));
  }
  function Review({ due, record, onExit }) {
    const [items] = useState(() => shuffled(due));
    return items.length ? /* @__PURE__ */ React.createElement(Run, { title: T("tabReview"), items, reveal: true, record, onDone: () => {
    }, onExit }) : /* @__PURE__ */ React.createElement("div", { className: "empty" }, /* @__PURE__ */ React.createElement(Icon, { n: "check" }), /* @__PURE__ */ React.createElement("p", null, T("noDue")));
  }
  ReactDOM.createRoot(document.getElementById("root")).render(/* @__PURE__ */ React.createElement(App, null));
})();
