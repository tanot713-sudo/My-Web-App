(() => {
  const { useState, useEffect, useRef, useMemo } = React;
  const B = window.TanotBiz;
  const LAB = window.TanotBizLabs;
  const BUILTIN = JSON.parse(document.getElementById("course-data").textContent).business;
  const T = OME_I18N.scope("lbe-business", {
    th: {
      title: "\u0E18\u0E38\u0E23\u0E01\u0E34\u0E08",
      docTitle: "\u0E2B\u0E49\u0E2D\u0E07\u0E40\u0E23\u0E35\u0E22\u0E19\u0E18\u0E38\u0E23\u0E01\u0E34\u0E08",
      views: "\u0E21\u0E38\u0E21\u0E21\u0E2D\u0E07",
      tabMap: "\u0E40\u0E2A\u0E49\u0E19\u0E17\u0E32\u0E07",
      today: "\u0E40\u0E23\u0E35\u0E22\u0E19\u0E27\u0E31\u0E19\u0E19\u0E35\u0E49",
      todayRev: "\u0E17\u0E1A\u0E17\u0E27\u0E19 {n} \u0E02\u0E49\u0E2D",
      todayNew: "\u0E1A\u0E17\u0E43\u0E2B\u0E21\u0E48 1 \u0E1A\u0E17",
      todayGo: "\u0E40\u0E23\u0E35\u0E22\u0E19\u0E15\u0E48\u0E2D\u0E08\u0E32\u0E01\u0E17\u0E35\u0E48\u0E04\u0E49\u0E32\u0E07",
      todayDone: "\u0E27\u0E31\u0E19\u0E19\u0E35\u0E49\u0E40\u0E23\u0E35\u0E22\u0E19\u0E41\u0E25\u0E49\u0E27 {n} \u0E1A\u0E17",
      lines: "\u0E2A\u0E32\u0E22",
      hasLab: "\u0E21\u0E35\u0E01\u0E32\u0E23\u0E17\u0E14\u0E25\u0E2D\u0E07",
      allLessons: "\u0E17\u0E38\u0E01\u0E1A\u0E17",
      lessons: "\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19",
      course: "\u0E2B\u0E31\u0E27\u0E02\u0E49\u0E2D\u0E43\u0E19\u0E2B\u0E25\u0E31\u0E01\u0E2A\u0E39\u0E15\u0E23",
      fieldQuiz: "\u0E04\u0E33\u0E16\u0E32\u0E21\u0E17\u0E49\u0E32\u0E22\u0E2A\u0E32\u0E02\u0E32",
      close: "\u0E1B\u0E34\u0E14",
      progress: "\u0E04\u0E27\u0E32\u0E21\u0E04\u0E37\u0E1A\u0E2B\u0E19\u0E49\u0E32",
      prev: "\u0E22\u0E49\u0E2D\u0E19",
      fwd: "\u0E15\u0E48\u0E2D\u0E44\u0E1B",
      check: "\u0E15\u0E23\u0E27\u0E08\u0E04\u0E33\u0E15\u0E2D\u0E1A",
      tryAgain: "\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48",
      guess: "\u0E17\u0E32\u0E22\u0E01\u0E48\u0E2D\u0E19",
      mission: "\u0E20\u0E32\u0E23\u0E01\u0E34\u0E08 {i} \u0E08\u0E32\u0E01 {n}",
      lastQ: "\u0E04\u0E33\u0E16\u0E32\u0E21\u0E17\u0E49\u0E32\u0E22\u0E1A\u0E17",
      recap: "\u0E2A\u0E23\u0E38\u0E1B",
      hint: "\u0E04\u0E33\u0E43\u0E1A\u0E49",
      skip: "\u0E02\u0E49\u0E32\u0E21",
      solved: "\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08",
      correct: "\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07",
      notYet: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48",
      lessonDone: "\u0E08\u0E1A\u0E1A\u0E17 {t}",
      nextLesson: "\u0E1A\u0E17\u0E15\u0E48\u0E2D\u0E44\u0E1B",
      learned: "\u0E40\u0E23\u0E35\u0E22\u0E19\u0E41\u0E25\u0E49\u0E27",
      nextDue: "\u0E23\u0E2D\u0E1A\u0E16\u0E31\u0E14\u0E44\u0E1B {d}",
      tabReview: "\u0E17\u0E1A\u0E17\u0E27\u0E19",
      tabExam: "\u0E2A\u0E2D\u0E1A\u0E23\u0E27\u0E21",
      tabNotes: "\u0E42\u0E19\u0E49\u0E15",
      start: "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E40\u0E23\u0E35\u0E22\u0E19",
      resume: "\u0E40\u0E23\u0E35\u0E22\u0E19\u0E15\u0E48\u0E2D",
      read: "\u0E2D\u0E48\u0E32\u0E19",
      practice: "\u0E17\u0E33\u0E04\u0E33\u0E16\u0E32\u0E21 {n} \u0E02\u0E49\u0E2D",
      doneOf: "\u0E40\u0E23\u0E35\u0E22\u0E19\u0E41\u0E25\u0E49\u0E27 {d} \u0E08\u0E32\u0E01 {n} \u0E1A\u0E17",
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
      tabMap: "Path",
      today: "Study today",
      todayRev: "{n} to review",
      todayNew: "1 new lesson",
      todayGo: "Lesson in progress",
      todayDone: "{n} lessons done today",
      lines: "Lines",
      hasLab: "Interactive",
      allLessons: "All lessons",
      lessons: "Lessons",
      course: "Course topics",
      fieldQuiz: "Subject questions",
      close: "Close",
      progress: "Progress",
      prev: "Back",
      fwd: "Next",
      check: "Check answer",
      tryAgain: "Try again",
      guess: "Make a guess",
      mission: "Mission {i} of {n}",
      lastQ: "Final question",
      recap: "Recap",
      hint: "Hint",
      skip: "Skip",
      solved: "Solved",
      correct: "Correct",
      notYet: "Not quite",
      lessonDone: "Finished {t}",
      nextLesson: "Next lesson",
      learned: "done",
      nextDue: "Next round {d}",
      tabReview: "Review",
      tabExam: "Exam",
      tabNotes: "Notes",
      start: "Start",
      resume: "Continue",
      read: "Read",
      practice: "Answer {n} questions",
      doneOf: "{d} of {n} lessons done",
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
  const DEF = { xp: 1250, written: {}, completed: {}, notes: {}, srs: {}, exams: [], mastery: {}, resume: {}, last: null };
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
  const Icon = ({ n }) => /* @__PURE__ */ React.createElement("svg", { className: "ome-icon", "aria-hidden": "true" }, /* @__PURE__ */ React.createElement("use", { href: "icons.svg#i-" + n }));
  const C = ({ children }) => /* @__PURE__ */ React.createElement("span", { "data-i18n-skip": "" }, children);
  const Lvl = ({ n }) => /* @__PURE__ */ React.createElement("span", { className: "bz-lvl", role: "img", "aria-label": T("m" + n) }, [1, 2, 3].map((i) => /* @__PURE__ */ React.createElement("i", { key: i, className: i <= n ? "on" : "" })));
  function Thumb({ id }) {
    const lab = LAB.get(id);
    return /* @__PURE__ */ React.createElement("span", { className: "bz-th" }, /* @__PURE__ */ React.createElement("span", { "aria-hidden": "true", "data-i18n-skip": "", dangerouslySetInnerHTML: { __html: lab.sim.svg(lab.full(lab.nodes[2][4])) } }), /* @__PURE__ */ React.createElement("span", { className: "sr-only" }, T("hasLab")));
  }
  const scrolls = {};
  let forward = false;
  const here = () => decodeURIComponent(location.hash.slice(1));
  function go(to) {
    scrolls[here()] = window.scrollY;
    if (to === here()) return;
    forward = true;
    location.hash = to;
  }
  function Player({ group, n, i, onClose, closeKey, tone, msg, foot, wide, children }) {
    const box = useRef(null), first = useRef(true);
    useEffect(() => {
      const root = document.getElementById("root"), off = [...document.body.children].filter((e) => e !== root && !e.inert && !/^(SCRIPT|STYLE)$/.test(e.tagName));
      off.forEach((e) => {
        e.inert = true;
      });
      document.documentElement.classList.add("bz-lock");
      return () => {
        off.forEach((e) => {
          e.inert = false;
        });
        document.documentElement.classList.remove("bz-lock");
      };
    }, []);
    useEffect(() => {
      const esc = (e) => {
        if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("dialog[open]")) onClose();
      };
      window.addEventListener("keydown", esc);
      return () => window.removeEventListener("keydown", esc);
    });
    useEffect(() => {
      box.current.scrollTop = 0;
      const h = box.current.querySelector("h1");
      if (h && !first.current) h.focus({ preventScroll: true });
      first.current = false;
    }, [i]);
    return /* @__PURE__ */ React.createElement("section", { className: "bz-pl bz-c", "data-bz": group, ref: box, "data-k": "player" }, /* @__PURE__ */ React.createElement("header", { className: "bz-ph" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("button", { className: "btn ghost icon", "data-k": closeKey || "close", "aria-label": T("close"), onClick: onClose }, /* @__PURE__ */ React.createElement(Icon, { n: "x" })), /* @__PURE__ */ React.createElement("div", { className: "bz-pg", role: "progressbar", "aria-label": T("progress"), "aria-valuemin": "1", "aria-valuemax": n, "aria-valuenow": Math.min(i + 1, n) }, n > 12 ? /* @__PURE__ */ React.createElement("b", null, /* @__PURE__ */ React.createElement("i", { style: { width: i / n * 100 + "%" } })) : Array.from({ length: n }, (_, k) => /* @__PURE__ */ React.createElement(React.Fragment, { key: k }, k > 0 && /* @__PURE__ */ React.createElement("u", { className: k <= i ? "on" : "" }), /* @__PURE__ */ React.createElement("i", { className: k < i ? "on" : k === i ? "cu" : "" })))))), /* @__PURE__ */ React.createElement("div", { className: "bz-pm" + (wide ? " wide" : "") }, children), /* @__PURE__ */ React.createElement("footer", { className: "bz-pf " + (tone || "") }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "msg", role: "status" }, msg), /* @__PURE__ */ React.createElement("div", { className: "act" }, foot))));
  }
  function Lab({ id, group, record, finish, onClose, next, saved, keep }) {
    const lab = LAB.get(id), sim = lab.sim;
    const steps = useMemo(() => LAB.flow(id), [id]);
    const q = B.labQuestion(id);
    const from = saved && steps[saved.st] ? saved.st : 0;
    const startV = (steps.slice(0, from + 1).reverse().find((s) => s.v) || steps[0]).v;
    const [st, setSt] = useState(from);
    const [x, setX] = useState(startV);
    const [view, setView] = useState(startV);
    const [pick, setPick] = useState(null);
    const [checked, setChecked] = useState(false);
    const [hint, setHint] = useState(false);
    const [won, setWon] = useState(false);
    const [node, setNode] = useState(2);
    const raf = useRef(0), tried = useRef(saved && saved.tried || false);
    const w = steps[st];
    const list = w.k === "ask" ? w.op : q.options, answer = w.k === "ask" ? 0 : q.answer;
    const order = useMemo(() => shuffled(list.map((_, i) => i)), [st]);
    const slide = (to) => {
      cancelAnimationFrame(raf.current);
      setX(to);
      const from2 = view, t0 = performance.now(), keys = ["p", "s", "q", "b", "c", "d"].filter((k) => to[k] != null && from2[k] !== to[k]);
      if (!keys.length || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setView(to);
        return;
      }
      const tick = (now) => {
        const u = Math.min(1, Math.max(0, now - t0) / 380), e = 1 - Math.pow(1 - u, 3), y = { ...to };
        if (u < 1) {
          keys.forEach((k) => {
            y[k] = from2[k] + (to[k] - from2[k]) * e;
          });
          raf.current = requestAnimationFrame(tick);
        }
        setView(y);
      };
      raf.current = requestAnimationFrame(tick);
    };
    useEffect(() => () => cancelAnimationFrame(raf.current), []);
    useEffect(() => {
      if (w.k !== "mission" || won || !w.ok(x)) return;
      const t = setTimeout(() => setWon(true), 250);
      return () => clearTimeout(t);
    }, [x, st, won]);
    const move = (d) => {
      const to = steps[st + d];
      setSt(st + d);
      setPick(null);
      setChecked(false);
      setHint(false);
      setWon(false);
      setNode(2);
      if (to.v) slide(to.v);
      if (to.k === "end") finish(tried.current === "ok");
      keep(to.k === "end" || !(st + d) ? null : { st: st + d, tried: tried.current });
    };
    const check = () => {
      const ok = pick === answer;
      setChecked(true);
      if (w.k === "ask") {
        if (ok) slide(w.after);
      } else if (!tried.current) {
        tried.current = ok ? "ok" : "no";
        record(q, ok);
        keep({ st, tried: tried.current });
      }
    };
    const set = (k, v) => {
      cancelAnimationFrame(raf.current);
      const y = { ...x, [k]: v };
      setX(y);
      setView(y);
    };
    const ask = w.k === "ask" || w.k === "quiz", right = ask && checked && pick === answer, done = right || w.k === "mission" && won;
    const nd = lab.nodes[node];
    const picture = /* @__PURE__ */ React.createElement("div", { className: "bz-dia", "data-i18n-skip": "", dangerouslySetInnerHTML: { __html: sim.svg(view) } });
    const controls = (keys) => keys && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("dl", { className: "bz-ro", "data-i18n-skip": "" }, sim.ro(x).map((r, i) => /* @__PURE__ */ React.createElement("div", { key: i, className: r[2] || "" }, /* @__PURE__ */ React.createElement("dt", null, r[0]), /* @__PURE__ */ React.createElement("dd", null, r[1])))), sim.ct.filter((c) => keys.includes(c[1])).map((c) => c[0] === "r" ? /* @__PURE__ */ React.createElement("label", { key: c[1], className: "bz-range", "data-i18n-skip": "" }, c[2], /* @__PURE__ */ React.createElement("b", null, x[c[1]].toLocaleString("en-US"), " ", c[6]), /* @__PURE__ */ React.createElement("input", { type: "range", "data-k": "r-" + c[1], min: c[3], max: c[4], step: c[5], value: x[c[1]], style: { "--f": (x[c[1]] - c[3]) / (c[4] - c[3]) * 100 + "%" }, onChange: (e) => set(c[1], +e.target.value) })) : /* @__PURE__ */ React.createElement("button", { key: c[1], className: "btn bz-opt sq", "data-k": "t-" + c[1], "aria-pressed": !!x[c[1]], "data-i18n-skip": "", onClick: () => slide({ ...x, [c[1]]: x[c[1]] ? 0 : 1 }) }, /* @__PURE__ */ React.createElement("i", { className: "dot" }), c[2])));
    const kind = { ask: T("guess"), mission: T("mission", { i: w.i, n: w.of }), quiz: T("lastQ"), end: T("recap") }[w.k];
    const fwd = /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "fwd", onClick: () => move(1) }, T("fwd"));
    const prev = st > 0 && /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "prev", onClick: () => move(-1) }, T("prev"));
    let msg = null, foot;
    if (done) {
      msg = /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("b", null, T(ask ? "correct" : "solved")), /* @__PURE__ */ React.createElement(C, null, w.why || q.why));
      foot = fwd;
    } else if (ask && checked) {
      msg = /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("b", null, T("notYet")), /* @__PURE__ */ React.createElement(C, null, w.hint || q.hint));
      foot = /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "again", onClick: () => {
        setPick(null);
        setChecked(false);
      } }, T("tryAgain"));
    } else if (ask) foot = /* @__PURE__ */ React.createElement(React.Fragment, null, prev, /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "check", disabled: pick == null, onClick: check }, T("check")));
    else if (w.k === "mission") {
      msg = hint && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("b", null, T("hint")), /* @__PURE__ */ React.createElement(C, null, w.hint));
      foot = /* @__PURE__ */ React.createElement(React.Fragment, null, prev, !hint && /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "hint", onClick: () => setHint(true) }, T("hint")), /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "skip", onClick: () => move(1) }, T("skip")));
    } else if (w.k === "end") {
      msg = /* @__PURE__ */ React.createElement("b", null, T("lessonDone", { t: "" }), /* @__PURE__ */ React.createElement(C, null, B.LABS[id].title));
      foot = /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "done", onClick: onClose }, T("allLessons")), next && /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "next-lesson", onClick: () => go(next.to) }, T("nextLesson")));
    } else foot = /* @__PURE__ */ React.createElement(React.Fragment, null, prev, fwd);
    return /* @__PURE__ */ React.createElement(Player, { group, n: steps.length, i: st, onClose, tone: done ? "ok" : ask && checked ? "no" : "", msg, foot, wide: w.k !== "quiz" }, /* @__PURE__ */ React.createElement("div", { className: "t" }, kind && /* @__PURE__ */ React.createElement("p", { className: "kd" }, kind), /* @__PURE__ */ React.createElement("h1", { tabIndex: "-1", "data-i18n-skip": "" }, w.k === "quiz" ? q.q : w.k === "end" ? nd[0] : w.h), (w.p || w.k === "end") && /* @__PURE__ */ React.createElement("p", { className: "bz-p", "data-i18n-skip": "" }, w.k === "end" ? nd[3] : w.p)), w.k !== "quiz" && picture, /* @__PURE__ */ React.createElement("div", { className: "c" }, ask && /* @__PURE__ */ React.createElement("div", { className: "bz-opts" }, order.map((o) => /* @__PURE__ */ React.createElement("button", { key: o, className: "btn bz-opt" + (checked && o === pick ? o === answer ? " ok" : " no" : ""), "data-k": "opt", "data-o": o, "aria-pressed": o === pick, "aria-disabled": right, "data-i18n-skip": "", onClick: () => {
      if (!right) {
        setPick(o);
        setChecked(false);
      }
    } }, /* @__PURE__ */ React.createElement("i", { className: "dot" }), list[o]))), controls(w.c), w.k === "end" && /* @__PURE__ */ React.createElement("div", { className: "bz-cm", "data-i18n-skip": "" }, /* @__PURE__ */ React.createElement("svg", { viewBox: "0 0 360 236", "aria-hidden": "true" }, lab.edges.map(([a, b]) => {
      const A = [lab.nodes[a][1] * 3.6, lab.nodes[a][2] * 2.36], Z = [lab.nodes[b][1] * 3.6, lab.nodes[b][2] * 2.36], m = (A[1] + Z[1]) / 2;
      return /* @__PURE__ */ React.createElement("path", { key: a + "-" + b, d: `M${A}C${A[0]},${m} ${Z[0]},${m} ${Z}` });
    })), lab.nodes.map((z, i) => /* @__PURE__ */ React.createElement("button", { key: z[0], className: "btn", "data-k": "node", style: { left: z[1] + "%", top: z[2] + "%" }, "aria-pressed": i === node, onClick: () => {
      setNode(i);
      slide(lab.full(z[4]));
    } }, z[0])))));
  }
  function Reader({ unit, start, c, group, mark, onClose, note }) {
    const parts = useMemo(() => B.parts(c), [c]);
    const [i, setI] = useState(Math.min(start, parts.length - 1));
    const p = parts[i], last = i + 1 >= parts.length, n = c.quiz.length;
    const on = () => {
      mark(unit + "@" + p.h, last && !n);
      if (!last) setI(i + 1);
      else if (n) go("q/" + unit);
      else onClose();
    };
    return /* @__PURE__ */ React.createElement(Player, { group, n: parts.length + (n ? 1 : 0), i, onClose, foot: /* @__PURE__ */ React.createElement(React.Fragment, null, i > 0 && /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "prev", onClick: () => setI(i - 1) }, T("prev")), /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": last ? "quiz" : "fwd", onClick: on }, last ? n ? T("practice", { n }) : T("back") : T("fwd"))) }, /* @__PURE__ */ React.createElement("p", { className: "kd" }, /* @__PURE__ */ React.createElement(C, null, B.unitTitle(unit))), /* @__PURE__ */ React.createElement("h1", { tabIndex: "-1" }, p.h ? /* @__PURE__ */ React.createElement(C, null, p.h) : T("summary")), /* @__PURE__ */ React.createElement("div", { className: "bz-read", "data-i18n-skip": "" }, i === 0 && c.overview && /* @__PURE__ */ React.createElement("p", null, c.overview), /* @__PURE__ */ React.createElement("div", { dangerouslySetInnerHTML: { __html: mdToHtml(p.md) } }), last && c.keyConcepts && c.keyConcepts.length > 0 && /* @__PURE__ */ React.createElement("ul", null, c.keyConcepts.map((k, j) => /* @__PURE__ */ React.createElement("li", { key: j }, k)))), note);
  }
  function Run({ items, title, group, reveal, record, onDone, onExit, saveTyped, saved, keep, after }) {
    const [round, setRound] = useState({ items, practice: false });
    const [answers, setAnswers] = useState(() => {
      const a = saved && saved.a || [];
      return a.length < items.length && a.every((v, j) => v.k === items[j].key) ? a.map((v, j) => ({ q: items[j], unit: items[j].unit, ok: v.ok, given: v.given })) : [];
    });
    const [i, setI] = useState(answers.length);
    const [typing, setTyping] = useState(false);
    const [picked, setPicked] = useState(null);
    const [text, setText] = useState("");
    const [shown, setShown] = useState(false);
    const nextBtn = useRef(null);
    const q = round.items[i], last = i + 1 >= round.items.length;
    const order = useMemo(() => shuffled([0, 1, 2, 3]), [round, i]);
    useEffect(() => {
      if (shown && !typing && nextBtn.current) nextBtn.current.focus();
    }, [shown]);
    const mark = (ok, given) => {
      if (!round.practice) record(q, ok);
      const all = answers.concat({ q, unit: q.unit, ok, given });
      setAnswers(all);
      if (!round.practice) {
        if (last) onDone(all);
        if (keep) keep(last ? null : { a: all.map((v) => ({ k: v.q.key, ok: v.ok, given: v.given })) });
      }
    };
    const advance = () => {
      setPicked(null);
      setText("");
      setShown(false);
      setI(i + 1);
    };
    const check = () => {
      setShown(true);
      mark(picked === q.answer, q.options[picked]);
    };
    const selfMark = (ok) => {
      if (saveTyped) saveTyped(q, text.trim());
      mark(ok, text.trim());
      advance();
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
      return /* @__PURE__ */ React.createElement(Player, { group, n: round.items.length, i: round.items.length, onClose: onExit, foot: /* @__PURE__ */ React.createElement(React.Fragment, null, wrong.length > 0 ? /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "retry-wrong", onClick: () => restart(wrong, true) }, T("retryWrong", { n: wrong.length })) : /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "retry", onClick: () => restart(items, false) }, T("again")), /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "exit", onClick: after || onExit }, T(after ? "nextLesson" : "back"))) }, /* @__PURE__ */ React.createElement("div", { "data-k": "result" }, /* @__PURE__ */ React.createElement("p", { className: "kd" }, title), /* @__PURE__ */ React.createElement("h1", { className: "bz-score", tabIndex: "-1" }, T("score", { s: ok, n: answers.length })), /* @__PURE__ */ React.createElement("ol", { className: "bz-res", "data-i18n-skip": "" }, answers.map((a, n) => /* @__PURE__ */ React.createElement("li", { key: n }, /* @__PURE__ */ React.createElement("h3", null, a.q.q), /* @__PURE__ */ React.createElement("p", { className: a.ok ? "ok" : "no" }, T("yours", { a: a.given })), (!a.ok || a.given !== a.q.options[a.q.answer]) && /* @__PURE__ */ React.createElement("p", null, T("correctIs", { a: a.q.options[a.q.answer] })), a.q.why && /* @__PURE__ */ React.createElement("p", { className: "bz-sub" }, a.q.why))))));
    }
    const good = picked === q.answer, fact = /* @__PURE__ */ React.createElement(C, null, /* @__PURE__ */ React.createElement("strong", null, q.options[q.answer]), q.why ? " " + q.why : "");
    let msg = null, foot;
    if (typing) {
      msg = shown && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("b", null, T("answer")), fact);
      foot = shown ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "missed", onClick: () => selfMark(false) }, T("missed")), /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "gotit", onClick: () => selfMark(true) }, T("gotIt"))) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "mode", onClick: () => setTyping(false) }, T("pickMode")), /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "show", disabled: !text.trim(), onClick: () => setShown(true) }, T("show")));
    } else {
      msg = shown && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("b", null, T(good ? "correct" : "notYet")), good ? /* @__PURE__ */ React.createElement(C, null, q.why) : fact);
      foot = /* @__PURE__ */ React.createElement(React.Fragment, null, !shown && /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "mode", onClick: () => {
        setPicked(null);
        setTyping(true);
      } }, T("typeMode")), reveal && !shown ? /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "check", disabled: picked == null, onClick: check }, T("check")) : /* @__PURE__ */ React.createElement("button", { className: "btn primary", ref: nextBtn, "data-k": "next", disabled: picked == null, onClick: () => {
        if (!reveal) mark(good, q.options[picked]);
        advance();
      } }, T(last ? "finish" : "next")));
    }
    return /* @__PURE__ */ React.createElement(Player, { group, n: round.items.length, i, onClose: onExit, closeKey: "leave", tone: shown && !typing ? good ? "ok" : "no" : "", msg, foot }, /* @__PURE__ */ React.createElement("div", { "data-k": "run" }, /* @__PURE__ */ React.createElement("p", { className: "kd" }, title, " \xB7 ", T("qOf", { i: i + 1, n: round.items.length })), /* @__PURE__ */ React.createElement("h1", { tabIndex: "-1", "data-i18n-skip": "" }, q.q)), typing ? /* @__PURE__ */ React.createElement("textarea", { className: "textarea", rows: "4", "data-k": "typed", "aria-label": T("typed"), placeholder: T("typed"), value: text, readOnly: shown, onChange: (e) => setText(e.target.value) }) : /* @__PURE__ */ React.createElement("div", { className: "bz-opts" }, order.map((o) => /* @__PURE__ */ React.createElement("button", { key: o, className: "btn bz-opt" + (shown && o === q.answer ? " ok" : shown && o === picked ? " no" : ""), "data-k": "opt", "data-o": o, "aria-pressed": picked === o, "aria-disabled": shown, "data-i18n-skip": "", onClick: () => {
      if (!shown) setPicked(o);
    } }, /* @__PURE__ */ React.createElement("i", { className: "dot" }), q.options[o]))));
  }
  function Note({ value, onChange }) {
    const [view, setView] = useState(false);
    const [open] = useState(!!value);
    return /* @__PURE__ */ React.createElement("details", { className: "disclosure", open, "data-k": "note-box" }, /* @__PURE__ */ React.createElement("summary", null, T("note")), /* @__PURE__ */ React.createElement("div", { className: "bz-stack" }, view && value ? /* @__PURE__ */ React.createElement("div", { className: "bz-read", "data-i18n-skip": "", dangerouslySetInnerHTML: { __html: mdToHtml(value) } }) : /* @__PURE__ */ React.createElement("textarea", { className: "textarea", rows: "4", "data-k": "note", "aria-label": T("note"), placeholder: T("notePh"), value, onChange: (e) => onChange(e.target.value) }), value && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("button", { className: "btn sm", "data-k": "note-view", onClick: () => setView(!view) }, T(view ? "noteEdit" : "notePreview")))));
  }
  function App() {
    const [route, setRoute] = useState(here());
    const [course, setCourse] = useState(BUILTIN);
    const [net, setNet] = useState("loading");
    const [, redraw] = useState(0);
    const [S, setS] = useState(() => Object.fromEntries(Object.keys(DEF).map((k) => [k, read(k)])));
    const [query, setQuery] = useState("");
    const [noteQ, setNoteQ] = useState("");
    const [sel, setSel] = useState(null);
    const [pickLine, setPickLine] = useState(false);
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
    const cards = useMemo(() => B.cards(course), [course]);
    const due = cards.filter((q) => S.srs[q.key] && S.srs[q.key].due <= Date.now());
    const isDone = (l) => B.isDone(l, S.mastery, lvOf);
    const lessonsOf = useMemo(() => Object.fromEntries(B.FIELDS.map((f) => [f.id, B.lessons(course, f.id)])), [course]);
    const all = Object.values(lessonsOf).flat(), doneN = all.filter(isDone).length;
    const nextIn = (fid) => lessonsOf[fid].find((l) => !isDone(l)) || null;
    const fieldDone = (fid) => lessonsOf[fid].length > 0 && !nextIn(fid);
    const [page, ...rest] = route.split("/");
    const [unit, part] = rest.join("/").split("@");
    const fieldId = unit.split("/")[0], lab = page === "l" && B.LABS[unit];
    const title = lab ? lab.title : { f: B.unitTitle(unit), u: B.unitTitle(unit), q: B.unitTitle(unit) }[page];
    useEffect(() => {
      document.title = (title ? title + " | " : "") + T("docTitle") + " | Tanot";
    });
    useEffect(() => {
      const u = lab ? "lab:" + unit : page === "u" && units.includes(unit) && unit;
      if (u) update("last", () => ({ u, at: Date.now() }));
    }, [route, units]);
    const keep = (k) => (v) => update("resume", (r) => {
      const o = { ...r };
      if (v) o[k] = { ...v, at: Date.now() };
      else delete o[k];
      return o;
    });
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
    const en = OME_I18N.lang() === "en";
    const lastField = S.last && (/^lab:/.test(S.last.u) ? (B.LABS[S.last.u.slice(4)] || {}).field : S.last.u.split("/")[0]);
    const suggest = () => {
      const at = Math.max(0, B.FIELDS.findIndex((f) => f.id === lastField));
      return (B.FIELDS.slice(at).concat(B.FIELDS.slice(0, at)).find((f) => nextIn(f.id)) || B.FIELDS[at]).id;
    };
    const today = due.slice().sort((a, b) => S.srs[a.key].due - S.srs[b.key].due).slice(0, 8);
    const nextL = nextIn(suggest());
    const todayView = () => {
      const d0 = (/* @__PURE__ */ new Date()).setHours(0, 0, 0, 0), did = all.filter((l) => S.mastery[l.id] && S.mastery[l.id].at >= d0 && isDone(l)).length;
      if (!today.length && !nextL) return null;
      return /* @__PURE__ */ React.createElement("section", { className: "bz-today", "data-k": "today-box" }, /* @__PURE__ */ React.createElement("p", null, did > 0 && /* @__PURE__ */ React.createElement("b", null, T("todayDone", { n: did })), today.length > 0 && /* @__PURE__ */ React.createElement("span", null, T("todayRev", { n: today.length })), nextL && /* @__PURE__ */ React.createElement("span", null, T(S.resume[nextL.to] ? "todayGo" : "todayNew"))), /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "today", onClick: () => go(today.length ? "today" : nextL.to) }, T(did ? "resume" : "today")));
    };
    const netBox = (net === "none" || net === "offline" || net === "bad") && /* @__PURE__ */ React.createElement("div", { className: "callout bz-net" + (net === "none" ? " info" : " warn"), role: "status", "data-k": "net" }, /* @__PURE__ */ React.createElement("p", null, T({ none: "none", offline: "offline", bad: "badRemote" }[net], { n: units.length })), net === "offline" ? /* @__PURE__ */ React.createElement("button", { className: "btn sm", "data-k": "reload", onClick: refresh }, T("retry")) : importBtn("sm"));
    const searchView = (q) => {
      const rows = B.FIELDS.map((f) => {
        const hits = f.levels.flat().filter((t) => t.title.toLowerCase().includes(q));
        return hits.length || f.title.toLowerCase().includes(q) ? { f, hits } : null;
      }).filter(Boolean);
      return rows.length ? /* @__PURE__ */ React.createElement("div", { className: "list plain" }, rows.map(({ f, hits }) => /* @__PURE__ */ React.createElement("button", { key: f.id, className: "list-row", "data-k": "field", "data-id": f.id, onClick: () => go("f/" + f.id) }, /* @__PURE__ */ React.createElement("span", { className: "grow" }, /* @__PURE__ */ React.createElement(C, null, f.title), hits.length > 0 && /* @__PURE__ */ React.createElement("small", { "data-i18n-skip": "" }, hits.map((t) => t.title).join(" \xB7 ")))))) : /* @__PURE__ */ React.createElement("div", { className: "empty" }, /* @__PURE__ */ React.createElement("p", null, T("noMatch", { q: query.trim() })));
    };
    const mapView = () => {
      const cur = B.field(sel || suggest()), q = query.trim().toLowerCase();
      const g = B.GROUPS.find((x) => x[0] === cur.group), mine = B.FIELDS.filter((f) => f.group === g[0]);
      return /* @__PURE__ */ React.createElement(React.Fragment, null, netBox, todayView(), /* @__PURE__ */ React.createElement("input", { className: "input bz-search", type: "search", "data-k": "search", "aria-label": T("search"), placeholder: T("search"), value: query, onChange: (e) => setQuery(e.target.value) }), q ? searchView(q) : /* @__PURE__ */ React.createElement("div", { className: "bz-map" }, /* @__PURE__ */ React.createElement("h2", { className: "bz-pick bz-c", "data-bz": g[0] }, /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "lines", "aria-expanded": pickLine, "aria-controls": "bz-lines", onClick: () => setPickLine(!pickLine) }, /* @__PURE__ */ React.createElement("i", { className: "dot" }), /* @__PURE__ */ React.createElement("span", null, g[en ? 2 : 1]), /* @__PURE__ */ React.createElement(Icon, { n: "chevron-down" }))), /* @__PURE__ */ React.createElement("nav", { className: "bz-lines" + (pickLine ? " open" : ""), id: "bz-lines", "aria-label": T("lines") }, B.GROUPS.map((x) => {
        const fs = B.FIELDS.filter((f) => f.group === x[0]), on = x[0] === g[0];
        return /* @__PURE__ */ React.createElement(
          "button",
          {
            key: x[0],
            className: "btn bz-c" + (on ? " primary" : ""),
            "data-bz": x[0],
            "data-k": "line",
            "aria-pressed": on,
            onClick: () => {
              setSel((fs.find((f) => nextIn(f.id)) || fs[0]).id);
              setPickLine(false);
              if (pickLine) document.querySelector(".bz-pick .btn").focus();
            }
          },
          /* @__PURE__ */ React.createElement("i", { className: "dot" }),
          x[en ? 2 : 1],
          /* @__PURE__ */ React.createElement("small", null, fs.filter((f) => fieldDone(f.id)).length, "/", fs.length)
        );
      })), /* @__PURE__ */ React.createElement("section", { className: "bz-c", "data-bz": g[0] }, /* @__PURE__ */ React.createElement("h2", { className: "bz-line" }, g[en ? 2 : 1]), /* @__PURE__ */ React.createElement("div", { className: "bz-path" }, mine.map((f) => {
        const c = course[f.id], ls = lessonsOf[f.id], open = f.id === cur.id, d = ls.filter(isDone).length, nx = nextIn(f.id) || ls[0];
        const labId = ls[0] && ls[0].kind === "lab" && ls[0].id.slice(4), sim = labId && LAB.get(labId), th = labId && !open;
        return /* @__PURE__ */ React.createElement("section", { key: f.id, className: "bz-st" + (th ? " th" : "") + (fieldDone(f.id) ? " full" : d ? " half" : "") }, /* @__PURE__ */ React.createElement("button", { className: "btn ghost", "data-k": "station", "data-id": f.id, "aria-expanded": open, onClick: () => setSel(f.id) }, /* @__PURE__ */ React.createElement(C, null, f.title), !open && d > 0 && /* @__PURE__ */ React.createElement("small", null, T("nUnits", { d, n: ls.length })), th && /* @__PURE__ */ React.createElement(Thumb, { id: labId })), open && /* @__PURE__ */ React.createElement("div", { className: "bz-pan" + (labId ? " two" : "") }, /* @__PURE__ */ React.createElement("div", { className: "tx" }, /* @__PURE__ */ React.createElement("h3", null, nx ? titleOf(nx) : /* @__PURE__ */ React.createElement(C, null, f.levels[0][0].title)), c && c.overview && /* @__PURE__ */ React.createElement("p", { "data-i18n-skip": "" }, c.overview), ls.length > 0 && /* @__PURE__ */ React.createElement("p", { className: "bz-sub" }, T("doneOf", { d, n: ls.length })), /* @__PURE__ */ React.createElement("div", { className: "bz-act" }, nx && /* @__PURE__ */ React.createElement("button", { className: "btn line", "data-k": "continue", onClick: () => go(nx.to) }, T(d ? "resume" : "start")), /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "open-field", onClick: () => go("f/" + f.id) }, T("allLessons")))), labId && /* @__PURE__ */ React.createElement("div", { className: "pv", "aria-hidden": "true", "data-i18n-skip": "", dangerouslySetInnerHTML: { __html: sim.sim.svg(sim.full(sim.nodes[2][4])) } })));
      })))));
    };
    const titleOf = (l) => l.kind === "quiz" ? T("fieldQuiz") : l.title ? /* @__PURE__ */ React.createElement(C, null, l.title) : T("summary");
    const fieldView = (f) => {
      const c = course[f.id], ls = lessonsOf[f.id].filter((l) => l.kind !== "topic"), next = nextIn(f.id), any = units.some((u) => u.startsWith(f.id + "/"));
      return /* @__PURE__ */ React.createElement("div", { className: "bz-c bz-field", "data-bz": f.group }, back("", T("title")), /* @__PURE__ */ React.createElement("h1", { "data-i18n-skip": "" }, f.title), c && c.overview && /* @__PURE__ */ React.createElement("p", { "data-i18n-skip": "" }, c.overview), next && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "field-start", onClick: () => go(next.to) }, T(lessonsOf[f.id].some(isDone) ? "resume" : "start"))), ls.length > 0 && /* @__PURE__ */ React.createElement("section", null, /* @__PURE__ */ React.createElement("h2", null, T("lessons")), /* @__PURE__ */ React.createElement("div", { className: "bz-path" }, ls.map((l) => /* @__PURE__ */ React.createElement("section", { key: l.id, className: "bz-st" + (l.kind === "lab" ? " th" : "") + (isDone(l) ? " full" : "") }, /* @__PURE__ */ React.createElement("button", { className: "btn ghost", "data-k": "lesson", "data-id": l.id, onClick: () => go(l.to) }, /* @__PURE__ */ React.createElement("span", null, titleOf(l), isDone(l) && /* @__PURE__ */ React.createElement("span", { className: "sr-only" }, " ", T("learned"))), l.kind === "quiz" ? lvOf(f.id) ? /* @__PURE__ */ React.createElement(Lvl, { n: lvOf(f.id) }) : /* @__PURE__ */ React.createElement("small", null, T("nQ", { n: l.n })) : l.kind === "lab" ? /* @__PURE__ */ React.createElement(Thumb, { id: l.id.slice(4) }) : null))))), /* @__PURE__ */ React.createElement("details", { className: "disclosure", open: any || !ls.length }, /* @__PURE__ */ React.createElement("summary", null, T("course")), f.levels.map((topics, k) => {
        const ids = topics.map((t) => f.id + "/" + t.id).filter((u) => units.includes(u));
        const pool = ids.reduce((n, u) => n + B.questions(course, u).length, 0), best = S.mastery[f.id + "#" + k];
        const pass = best && best.ok / best.n >= B.PASS;
        return /* @__PURE__ */ React.createElement("section", { key: k, className: "bz-lv" }, /* @__PURE__ */ React.createElement("h3", null, T("lv" + k)), /* @__PURE__ */ React.createElement("div", { className: "list plain" }, topics.map((t) => {
          const u = f.id + "/" + t.id;
          return ids.includes(u) ? /* @__PURE__ */ React.createElement("button", { key: u, className: "list-row", "data-k": "topic", "data-id": u, onClick: () => go("u/" + u) }, /* @__PURE__ */ React.createElement("span", { className: "grow" }, /* @__PURE__ */ React.createElement(C, null, t.title)), /* @__PURE__ */ React.createElement(Lvl, { n: lvOf(u) })) : /* @__PURE__ */ React.createElement("div", { key: u, className: "list-row", "data-i18n-skip": "" }, /* @__PURE__ */ React.createElement("span", { className: "grow" }, t.title));
        }), pool >= 8 && /* @__PURE__ */ React.createElement("button", { className: "list-row", "data-k": "leveltest", onClick: () => go(`t/${f.id}/${k}`) }, /* @__PURE__ */ React.createElement("span", { className: "grow" }, /* @__PURE__ */ React.createElement("strong", null, T("levelTest"))), /* @__PURE__ */ React.createElement("span", { className: "end" }, best ? `${best.ok}/${best.n}${pass ? " " + T("passed") : ""}` : T("nQ", { n: Math.min(10, pool) })))));
      })));
    };
    const readView = () => {
      const p = unit.split("/"), c = p[1] ? course[p[0]].lessons[p[1]] : course[p[0]], noteKey = "business:" + unit;
      const parts = B.parts(c), from = part != null ? +part || 0 : Math.max(0, parts.findIndex((x) => !S.mastery[unit + "@" + x.h]));
      return /* @__PURE__ */ React.createElement(
        Reader,
        {
          key: route,
          unit,
          start: from,
          c,
          group: B.field(p[0]).group,
          onClose: () => go("f/" + p[0]),
          mark: (id, end) => setMastery({ [id]: {}, ...end ? { [unit]: { lv: Math.max(1, lvOf(unit)) } } : {} }),
          note: /* @__PURE__ */ React.createElement(Note, { value: S.notes[noteKey] && S.notes[noteKey].text || "", onChange: (text) => update("notes", (m) => ({ ...m, [noteKey]: { text, updatedAt: Date.now() } })) })
        }
      );
    };
    const labView = () => {
      const f = lab.field, lid = "lab:" + unit;
      return /* @__PURE__ */ React.createElement(
        Lab,
        {
          key: route,
          id: unit,
          group: B.field(f).group,
          record: grade(100),
          onClose: () => go("f/" + f),
          saved: S.resume[route],
          keep: keep(route),
          finish: (ok) => setMastery({ [lid]: { lv: Math.max(lvOf(lid), ok ? 2 : 1) } }),
          next: lessonsOf[f].find((l) => l.id !== lid && !isDone(l))
        }
      );
    };
    const notesView = () => {
      const q = noteQ.trim().toLowerCase();
      const all2 = Object.keys(S.notes).filter((k) => /^business:/.test(k) && S.notes[k] && (S.notes[k].text || "").trim()).map((k) => ({ u: k.slice(9), text: S.notes[k].text, at: S.notes[k].updatedAt || 0 })).sort((a, b) => b.at - a.at);
      const list = all2.filter((n) => !q || (n.text + " " + B.unitTitle(n.u)).toLowerCase().includes(q));
      if (!all2.length) return /* @__PURE__ */ React.createElement("div", { className: "empty" }, /* @__PURE__ */ React.createElement(Icon, { n: "notebook" }), /* @__PURE__ */ React.createElement("p", null, T("noNotes")));
      return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("input", { className: "input", type: "search", "data-k": "notesQuery", style: { width: "100%", marginBottom: "var(--ome-sp-3)" }, "aria-label": T("findNotes"), placeholder: T("findNotes"), value: noteQ, onChange: (e) => setNoteQ(e.target.value) }), list.length ? /* @__PURE__ */ React.createElement("div", { className: "list plain" }, list.map((n) => /* @__PURE__ */ React.createElement("button", { key: n.u, className: "list-row", "data-k": "noteRow", onClick: () => go((units.includes(n.u) ? "u/" : "f/") + n.u) }, /* @__PURE__ */ React.createElement("span", { className: "grow" }, /* @__PURE__ */ React.createElement(C, null, B.unitTitle(n.u)), /* @__PURE__ */ React.createElement("small", { "data-i18n-skip": "" }, n.text.replace(/[#*`=]/g, "").trim().slice(0, 90))), /* @__PURE__ */ React.createElement("span", { className: "end" }, n.at ? OME_I18N.date(n.at) : "")))) : /* @__PURE__ */ React.createElement("div", { className: "empty" }, /* @__PURE__ */ React.createElement("p", null, T("noMatch", { q: noteQ.trim() }))));
    };
    const examView = () => /* @__PURE__ */ React.createElement("div", { className: "bz-stack" }, /* @__PURE__ */ React.createElement("div", { className: "bz-foot" }, /* @__PURE__ */ React.createElement("button", { className: "btn primary", "data-k": "start10", onClick: () => setExam({ t0: Date.now(), items: shuffled(bank).slice(0, 10) }) }, T("exam10")), /* @__PURE__ */ React.createElement("button", { className: "btn", "data-k": "start20", onClick: () => setExam({ t0: Date.now(), items: shuffled(bank).slice(0, 20) }) }, T("exam20"))), /* @__PURE__ */ React.createElement("section", null, /* @__PURE__ */ React.createElement("h2", { style: { paddingBottom: "var(--ome-sp-2)" } }, T("recent")), S.exams.length ? /* @__PURE__ */ React.createElement("div", { className: "list plain" }, S.exams.slice(0, 10).map((e) => /* @__PURE__ */ React.createElement("div", { className: "list-row", key: e.date }, /* @__PURE__ */ React.createElement("span", { className: "grow" }, OME_I18N.date(e.date)), /* @__PURE__ */ React.createElement("span", { className: "end" }, T("mins", { m: Math.floor(e.sec / 60), s: String(e.sec % 60).padStart(2, "0") })), /* @__PURE__ */ React.createElement("strong", null, e.score, "/", e.total)))) : /* @__PURE__ */ React.createElement("p", { className: "bz-sub" }, T("noExam"))));
    const soon = cards.reduce((m, q) => {
      const d = S.srs[q.key] && S.srs[q.key].due;
      return d && (!m || d < m) ? d : m;
    }, 0);
    const body = () => {
      const f = B.field(fieldId);
      if (page === "") return mapView();
      if (page === "notes") return notesView();
      if (page === "f" && f) return fieldView(f);
      if (lab) return labView();
      if (pending) return wait;
      if (page === "u" && units.includes(unit)) return readView();
      if (page === "q" && units.includes(unit)) return /* @__PURE__ */ React.createElement(Run, { key: visit, group: f.group, title: /* @__PURE__ */ React.createElement(C, null, B.unitTitle(unit)), items: B.questions(course, unit), reveal: true, record: grade(100), saveTyped, saved: S.resume[route], keep: keep(route), onDone: finishUnit(unit), onExit: () => go("f/" + fieldId) });
      if (page === "t" && f && f.levels[rest[1]]) {
        const ids = f.levels[rest[1]].map((t) => f.id + "/" + t.id).filter((u) => units.includes(u));
        const pool = ids.flatMap((u) => B.questions(course, u));
        if (pool.length >= 8) return /* @__PURE__ */ React.createElement(Run, { key: visit, group: f.group, title: T("levelTestOf", { l: T("lv" + rest[1]) }), items: shuffled(pool).slice(0, 10), record: grade(20), onDone: finishTest(f.id, rest[1], ids), onExit: () => go("f/" + f.id) });
      }
      if (page === "today") return /* @__PURE__ */ React.createElement(Review, { key: visit, title: T("today"), due: today, soon, record: grade(30), onExit: () => go(""), next: nextL });
      if (page === "review") return /* @__PURE__ */ React.createElement(Review, { key: visit, due, soon, record: grade(30), onExit: () => go("") });
      if (page === "exam") return exam ? /* @__PURE__ */ React.createElement(Run, { title: T("tabExam"), items: exam.items, record: grade(20), onDone: finishExam(exam.t0), onExit: () => setExam(null) }) : examView();
      return /* @__PURE__ */ React.createElement("div", { className: "empty" }, /* @__PURE__ */ React.createElement("p", null, T("notFound")), /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: () => go("") }, T("tabMap")));
    };
    const top = ["", "today", "review", "exam", "notes"].includes(route);
    return /* @__PURE__ */ React.createElement("main", { className: "page bz" }, top && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "bz-head" }, /* @__PURE__ */ React.createElement("h1", null, T("title")), route === "" && /* @__PURE__ */ React.createElement("span", { className: "bz-sub", "data-k": "total" }, T("doneOf", { d: doneN, n: all.length }))), /* @__PURE__ */ React.createElement("nav", { className: "tabs", "aria-label": T("views") }, tab("", "tabMap"), tab("review", "tabReview", due.length > 0 && /* @__PURE__ */ React.createElement("span", { className: "badge accent", style: { marginInlineStart: "var(--ome-sp-2)" } }, due.length)), tab("exam", "tabExam"), tab("notes", "tabNotes"))), body(), net === "ok" && route === "" && /* @__PURE__ */ React.createElement("div", { className: "bz-import" }, importBtn("ghost sm")), /* @__PURE__ */ React.createElement("input", { ref: file, type: "file", accept: ".json,application/json", hidden: true, "data-k": "import-file", onChange: importFile }));
  }
  function Review({ title, due, soon, record, onExit, next }) {
    const [items] = useState(() => shuffled(due));
    const [after] = useState(next);
    useEffect(() => {
      if (!items.length && after) location.replace("#" + after.to);
    }, []);
    return items.length ? /* @__PURE__ */ React.createElement(Run, { title: title || T("tabReview"), after: after && (() => go(after.to)), items, reveal: true, record, onDone: () => {
    }, onExit }) : /* @__PURE__ */ React.createElement("div", { className: "empty" }, /* @__PURE__ */ React.createElement(Icon, { n: "check" }), /* @__PURE__ */ React.createElement("p", null, T("noDue")), soon > 0 && /* @__PURE__ */ React.createElement("p", { className: "bz-sub", "data-k": "next-due" }, T("nextDue", { d: OME_I18N.date(soon) })));
  }
  ReactDOM.createRoot(document.getElementById("root")).render(/* @__PURE__ */ React.createElement(App, null));
})();
