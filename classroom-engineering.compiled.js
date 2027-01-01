(() => {
  const { useState, useEffect, useMemo, useRef } = React;
  const TE = window.TanotEng;
  const LC = window.LearnCore;
  const T = OME_I18N.scope("lbe-engineering", {
    th: {
      title: "\u0E2B\u0E49\u0E2D\u0E07\u0E40\u0E23\u0E35\u0E22\u0E19\u0E27\u0E34\u0E28\u0E27\u0E01\u0E23\u0E23\u0E21",
      navAria: "\u0E2B\u0E49\u0E2D\u0E07\u0E40\u0E23\u0E35\u0E22\u0E19",
      tabLearn: "\u0E40\u0E23\u0E35\u0E22\u0E19",
      tabReview: "\u0E17\u0E1A\u0E17\u0E27\u0E19",
      tabExam: "\u0E2A\u0E2D\u0E1A",
      tabNotes: "\u0E42\u0E19\u0E49\u0E15",
      loading: "\u0E01\u0E33\u0E25\u0E31\u0E07\u0E40\u0E1B\u0E34\u0E14\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19",
      none: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E21\u0E35\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19\u0E43\u0E19 Cloudflare",
      off: "\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19\u0E40\u0E1B\u0E34\u0E14\u0E44\u0E14\u0E49\u0E17\u0E35\u0E48 my-web-app-5w2.pages.dev",
      offline: "\u0E40\u0E1B\u0E34\u0E14\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49 \u0E15\u0E23\u0E27\u0E08\u0E2D\u0E34\u0E19\u0E40\u0E17\u0E2D\u0E23\u0E4C\u0E40\u0E19\u0E47\u0E15\u0E41\u0E25\u0E49\u0E27\u0E25\u0E2D\u0E07\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07",
      bad: "\u0E44\u0E1F\u0E25\u0E4C\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19\u0E43\u0E19 Cloudflare \u0E40\u0E2A\u0E35\u0E22 \u0E2D\u0E31\u0E1B\u0E42\u0E2B\u0E25\u0E14\u0E43\u0E2B\u0E21\u0E48\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E41\u0E01\u0E49",
      unsupported: "\u0E40\u0E1A\u0E23\u0E32\u0E27\u0E4C\u0E40\u0E0B\u0E2D\u0E23\u0E4C\u0E23\u0E38\u0E48\u0E19\u0E19\u0E35\u0E49\u0E40\u0E1B\u0E34\u0E14\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49 \u0E2D\u0E31\u0E1B\u0E40\u0E14\u0E15\u0E41\u0E25\u0E49\u0E27\u0E25\u0E2D\u0E07\u0E43\u0E2B\u0E21\u0E48",
      retry: "\u0E25\u0E2D\u0E07\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07",
      upload: "\u0E2D\u0E31\u0E1B\u0E42\u0E2B\u0E25\u0E14\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19",
      update: "\u0E2D\u0E31\u0E1B\u0E40\u0E14\u0E15\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19",
      uploading: "\u0E01\u0E33\u0E25\u0E31\u0E07\u0E2D\u0E31\u0E1B\u0E42\u0E2B\u0E25\u0E14 {i}/{n}",
      uploaded: "\u0E2D\u0E31\u0E1B\u0E42\u0E2B\u0E25\u0E14\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19\u0E41\u0E25\u0E49\u0E27",
      badFile: "\u0E44\u0E1F\u0E25\u0E4C\u0E19\u0E35\u0E49\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48\u0E0A\u0E38\u0E14\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19 (eng-content.json)",
      upFail: "\u0E2D\u0E31\u0E1B\u0E42\u0E2B\u0E25\u0E14\u0E44\u0E21\u0E48\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08 \u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19\u0E40\u0E14\u0E34\u0E21\u0E22\u0E31\u0E07\u0E43\u0E0A\u0E49\u0E44\u0E14\u0E49 \u0E25\u0E2D\u0E07\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07",
      resume: "\u0E40\u0E23\u0E35\u0E22\u0E19\u0E15\u0E48\u0E2D",
      start: "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E40\u0E23\u0E35\u0E22\u0E19",
      doneOf: "\u0E40\u0E23\u0E35\u0E22\u0E19\u0E04\u0E23\u0E1A {d} \u0E08\u0E32\u0E01 {n} \u0E1A\u0E17",
      search: "\u0E04\u0E49\u0E19\u0E2B\u0E32\u0E2A\u0E32\u0E02\u0E32\u0E2B\u0E23\u0E37\u0E2D\u0E27\u0E34\u0E0A\u0E32",
      noHit: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E27\u0E34\u0E0A\u0E32\u0E19\u0E35\u0E49",
      allBranches: "\u0E17\u0E38\u0E01\u0E2A\u0E32\u0E02\u0E32",
      overview: "\u0E20\u0E32\u0E1E\u0E23\u0E27\u0E21\u0E2A\u0E32\u0E02\u0E32",
      year: "\u0E1B\u0E35 {n}",
      step: "\u0E02\u0E31\u0E49\u0E19 {n}",
      yearAria: "\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E1B\u0E35",
      stepAria: "\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E02\u0E31\u0E49\u0E19",
      k_lab: "\u0E41\u0E25\u0E47\u0E1A",
      k_project: "\u0E42\u0E04\u0E23\u0E07\u0E07\u0E32\u0E19",
      k_elective: "\u0E27\u0E34\u0E0A\u0E32\u0E40\u0E25\u0E37\u0E2D\u0E01",
      k_none: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E21\u0E35\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19",
      partIn: "\u0E2D\u0E48\u0E32\u0E19\u0E1A\u0E32\u0E07\u0E2A\u0E48\u0E27\u0E19\u0E43\u0E19\u0E27\u0E34\u0E0A\u0E32 {t}",
      done: "\u0E40\u0E23\u0E35\u0E22\u0E19\u0E04\u0E23\u0E1A\u0E41\u0E25\u0E49\u0E27",
      ref: "\u0E2B\u0E25\u0E31\u0E01\u0E2A\u0E39\u0E15\u0E23\u0E2D\u0E49\u0E32\u0E07\u0E2D\u0E34\u0E07",
      refYear: "\u0E1B\u0E35 {y} \xB7 {c} \u0E2B\u0E19\u0E48\u0E27\u0E22\u0E01\u0E34\u0E15",
      licence: "\u0E2A\u0E16\u0E32\u0E19\u0E30\u0E27\u0E34\u0E0A\u0E32\u0E0A\u0E35\u0E1E",
      council: "\u0E2D\u0E07\u0E04\u0E4C\u0E04\u0E27\u0E32\u0E21\u0E23\u0E39\u0E49\u0E15\u0E32\u0E21\u0E2A\u0E20\u0E32\u0E27\u0E34\u0E28\u0E27\u0E01\u0E23",
      before: "\u0E40\u0E23\u0E35\u0E22\u0E19\u0E01\u0E48\u0E2D\u0E19",
      afterNo: "\u0E15\u0E48\u0E2D\u0E08\u0E32\u0E01\u0E40\u0E25\u0E02",
      stamp: "\u0E40\u0E23\u0E35\u0E22\u0E19\u0E04\u0E23\u0E1A",
      combo: "\u0E15\u0E34\u0E14\u0E01\u0E31\u0E19 {n} \u0E02\u0E49\u0E2D",
      play: "\u0E40\u0E25\u0E48\u0E19{t}",
      pause: "\u0E2B\u0E22\u0E38\u0E14{t}",
      lesson: "\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19",
      lab: "\u0E25\u0E07\u0E21\u0E37\u0E2D\u0E17\u0E33",
      key: "\u0E1B\u0E23\u0E30\u0E40\u0E14\u0E47\u0E19\u0E2A\u0E33\u0E04\u0E31\u0E0D",
      sources: "\u0E41\u0E2B\u0E25\u0E48\u0E07\u0E2D\u0E49\u0E32\u0E07\u0E2D\u0E34\u0E07",
      myNote: "\u0E42\u0E19\u0E49\u0E15\u0E02\u0E2D\u0E07\u0E09\u0E31\u0E19",
      preview: "\u0E14\u0E39\u0E15\u0E31\u0E27\u0E2D\u0E22\u0E48\u0E32\u0E07",
      edit: "\u0E41\u0E01\u0E49\u0E44\u0E02",
      now: "\u0E01\u0E33\u0E25\u0E31\u0E07\u0E40\u0E23\u0E35\u0E22\u0E19",
      branch: "\u0E2A\u0E32\u0E02\u0E32",
      sheet: "\u0E41\u0E1C\u0E48\u0E19\u0E17\u0E35\u0E48",
      learned: "\u0E40\u0E23\u0E35\u0E22\u0E19\u0E41\u0E25\u0E49\u0E27",
      v2d: "\u0E41\u0E1A\u0E1A\u0E40\u0E02\u0E35\u0E22\u0E19",
      v3d: "3 \u0E21\u0E34\u0E15\u0E34",
      apart: "\u0E41\u0E22\u0E01\u0E0A\u0E34\u0E49\u0E19",
      fail3: "\u0E40\u0E1B\u0E34\u0E14\u0E20\u0E32\u0E1E 3 \u0E21\u0E34\u0E15\u0E34\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49",
      view: "\u0E21\u0E38\u0E21\u0E21\u0E2D\u0E07",
      goal: "\u0E42\u0E08\u0E17\u0E22\u0E4C",
      make: "\u0E17\u0E33\u0E43\u0E2B\u0E49{t}\u0E44\u0E14\u0E49 {x}",
      nowAt: "\u0E15\u0E2D\u0E19\u0E19\u0E35\u0E49 {x}",
      hit: "\u0E44\u0E14\u0E49\u0E41\u0E25\u0E49\u0E27",
      newGoal: "\u0E42\u0E08\u0E17\u0E22\u0E4C\u0E43\u0E2B\u0E21\u0E48",
      guess: "\u0E17\u0E32\u0E22\u0E01\u0E48\u0E2D\u0E19\u0E25\u0E2D\u0E07",
      ask: "{i}\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E08\u0E32\u0E01 {a} \u0E40\u0E1B\u0E47\u0E19 {b} \u0E41\u0E25\u0E49\u0E27{o}\u0E08\u0E30\u0E40\u0E1B\u0E47\u0E19\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E44\u0E23",
      up: "\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E02\u0E36\u0E49\u0E19",
      down: "\u0E25\u0E14\u0E25\u0E07",
      same: "\u0E40\u0E17\u0E48\u0E32\u0E40\u0E14\u0E34\u0E21",
      yes: "\u0E17\u0E32\u0E22\u0E16\u0E39\u0E01",
      no: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48",
      avg: "\u0E40\u0E09\u0E25\u0E35\u0E48\u0E22 {n} \u0E04\u0E23\u0E31\u0E49\u0E07",
      byCalc: "\u0E15\u0E32\u0E21\u0E2A\u0E39\u0E15\u0E23",
      measure: "\u0E27\u0E31\u0E14\u0E04\u0E48\u0E32",
      fault: "\u0E2B\u0E32\u0E02\u0E2D\u0E07\u0E40\u0E2A\u0E35\u0E22",
      pickFault: "\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E2D\u0E32\u0E01\u0E32\u0E23",
      check: "\u0E08\u0E38\u0E14\u0E17\u0E35\u0E48\u0E15\u0E23\u0E27\u0E08",
      normal: "\u0E04\u0E48\u0E32\u0E1B\u0E01\u0E15\u0E34",
      found: "\u0E17\u0E35\u0E48\u0E27\u0E31\u0E14\u0E44\u0E14\u0E49",
      cause: "\u0E2A\u0E32\u0E40\u0E2B\u0E15\u0E38\u0E04\u0E37\u0E2D\u0E2D\u0E30\u0E44\u0E23",
      isWrong: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48 \u0E2A\u0E32\u0E40\u0E2B\u0E15\u0E38\u0E04\u0E37\u0E2D{x}",
      used: "\u0E15\u0E23\u0E27\u0E08\u0E44\u0E1B {n} \u0E08\u0E38\u0E14",
      newFault: "\u0E40\u0E04\u0E2A\u0E43\u0E2B\u0E21\u0E48",
      fill: "\u0E01\u0E23\u0E2D\u0E01\u0E1C\u0E25",
      hide: "\u0E0B\u0E48\u0E2D\u0E19\u0E15\u0E32\u0E23\u0E32\u0E07",
      addRow: "\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E41\u0E16\u0E27",
      homeQ: "\u0E1C\u0E25\u0E17\u0E35\u0E48\u0E01\u0E23\u0E2D\u0E01\u0E02\u0E2D\u0E07\u0E01\u0E32\u0E23\u0E17\u0E14\u0E25\u0E2D\u0E07\u0E19\u0E35\u0E49",
      record: "\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01\u0E1C\u0E25",
      log: "\u0E1C\u0E25\u0E17\u0E35\u0E48\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01",
      clear: "\u0E25\u0E49\u0E32\u0E07\u0E15\u0E32\u0E23\u0E32\u0E07",
      clearQ: "\u0E1C\u0E25\u0E17\u0E35\u0E48\u0E1A\u0E31\u0E19\u0E17\u0E36\u0E01\u0E02\u0E2D\u0E07\u0E41\u0E1A\u0E1A\u0E08\u0E33\u0E25\u0E2D\u0E07\u0E19\u0E35\u0E49",
      rightMark: "\u0E04\u0E33\u0E15\u0E2D\u0E1A\u0E17\u0E35\u0E48\u0E16\u0E39\u0E01",
      wrongMark: "\u0E17\u0E35\u0E48\u0E40\u0E25\u0E37\u0E2D\u0E01",
      practice: "\u0E04\u0E33\u0E16\u0E32\u0E21\u0E17\u0E27\u0E19 {n} \u0E02\u0E49\u0E2D",
      mode: "\u0E07\u0E32\u0E19",
      mCalc: "\u0E04\u0E33\u0E19\u0E27\u0E13",
      mGoal: "\u0E1B\u0E23\u0E31\u0E1A\u0E04\u0E48\u0E32",
      mAsk: "\u0E17\u0E32\u0E22\u0E1C\u0E25",
      find: "\u0E2B\u0E32{o}",
      checkAns: "\u0E15\u0E23\u0E27\u0E08\u0E04\u0E33\u0E15\u0E2D\u0E1A",
      formula: "\u0E14\u0E39\u0E2A\u0E39\u0E15\u0E23",
      solve: "\u0E14\u0E39\u0E27\u0E34\u0E18\u0E35\u0E04\u0E34\u0E14",
      realX: "\u0E04\u0E33\u0E15\u0E2D\u0E1A {x}",
      need: "\u0E43\u0E2A\u0E48\u0E15\u0E31\u0E27\u0E40\u0E25\u0E02",
      hi: "\u0E21\u0E32\u0E01\u0E44\u0E1B {n}%",
      lo: "\u0E19\u0E49\u0E2D\u0E22\u0E44\u0E1B {n}%",
      sign: "\u0E15\u0E31\u0E27\u0E40\u0E25\u0E02\u0E15\u0E23\u0E07 \u0E41\u0E15\u0E48\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E2B\u0E21\u0E32\u0E22\u0E01\u0E25\u0E31\u0E1A\u0E01\u0E31\u0E19",
      unit: "\u0E15\u0E48\u0E32\u0E07\u0E01\u0E31\u0E19 {n} \u0E40\u0E17\u0E48\u0E32 \u0E15\u0E23\u0E27\u0E08\u0E01\u0E32\u0E23\u0E41\u0E1B\u0E25\u0E07\u0E2B\u0E19\u0E48\u0E27\u0E22",
      far: "\u0E22\u0E31\u0E07\u0E2B\u0E48\u0E32\u0E07\u0E08\u0E32\u0E01\u0E04\u0E33\u0E15\u0E2D\u0E1A\u0E21\u0E32\u0E01",
      allDone: "\u0E40\u0E23\u0E35\u0E22\u0E19\u0E04\u0E23\u0E1A\u0E41\u0E25\u0E49\u0E27",
      calcN: "\u0E04\u0E33\u0E19\u0E27\u0E13 {n} \u0E02\u0E49\u0E2D",
      pickN: "\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E15\u0E2D\u0E1A {n} \u0E02\u0E49\u0E2D",
      noCalc: "\u0E02\u0E2D\u0E1A\u0E40\u0E02\u0E15\u0E19\u0E35\u0E49\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E21\u0E35\u0E42\u0E08\u0E17\u0E22\u0E4C\u0E04\u0E33\u0E19\u0E27\u0E13",
      nextL: "\u0E16\u0E31\u0E14\u0E44\u0E1B {t}",
      sims: "\u0E41\u0E1A\u0E1A\u0E08\u0E33\u0E25\u0E2D\u0E07",
      pickSim: "\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E41\u0E1A\u0E1A\u0E08\u0E33\u0E25\u0E2D\u0E07",
      simReset: "\u0E04\u0E37\u0E19\u0E04\u0E48\u0E32\u0E40\u0E23\u0E34\u0E48\u0E21",
      simMore: "\u0E2A\u0E39\u0E15\u0E23\u0E41\u0E25\u0E30\u0E02\u0E2D\u0E1A\u0E40\u0E02\u0E15",
      realLab: "\u0E01\u0E32\u0E23\u0E17\u0E14\u0E25\u0E2D\u0E07\u0E08\u0E23\u0E34\u0E07",
      otherSim: "\u0E41\u0E1A\u0E1A\u0E08\u0E33\u0E25\u0E2D\u0E07\u0E08\u0E32\u0E01\u0E40\u0E27\u0E47\u0E1A\u0E2D\u0E37\u0E48\u0E19",
      w_home: "\u0E17\u0E33\u0E40\u0E2D\u0E07\u0E44\u0E14\u0E49",
      w_lab: "\u0E2B\u0E49\u0E2D\u0E07\u0E1B\u0E0F\u0E34\u0E1A\u0E31\u0E15\u0E34\u0E01\u0E32\u0E23 \u0E21\u0E35\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25",
      w_site: "\u0E2B\u0E19\u0E49\u0E32\u0E07\u0E32\u0E19\u0E08\u0E23\u0E34\u0E07 \u0E15\u0E49\u0E2D\u0E07\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A\u0E2D\u0E19\u0E38\u0E0D\u0E32\u0E15",
      gear: "\u0E2D\u0E38\u0E1B\u0E01\u0E23\u0E13\u0E4C",
      safety: "\u0E04\u0E27\u0E32\u0E21\u0E1B\u0E25\u0E2D\u0E14\u0E20\u0E31\u0E22",
      qOf: "\u0E02\u0E49\u0E2D {i} \u0E08\u0E32\u0E01 {n}",
      right: "\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07",
      wrong: "\u0E04\u0E33\u0E15\u0E2D\u0E1A\u0E04\u0E37\u0E2D {a}",
      next: "\u0E02\u0E49\u0E2D\u0E16\u0E31\u0E14\u0E44\u0E1B",
      result: "\u0E14\u0E39\u0E1C\u0E25",
      allRight: "\u0E15\u0E2D\u0E1A\u0E16\u0E39\u0E01\u0E17\u0E38\u0E01\u0E02\u0E49\u0E2D",
      missed: "\u0E02\u0E49\u0E2D\u0E17\u0E35\u0E48\u0E1E\u0E25\u0E32\u0E14\u0E08\u0E30\u0E01\u0E25\u0E31\u0E1A\u0E21\u0E32\u0E43\u0E19\u0E17\u0E1A\u0E17\u0E27\u0E19\u0E1E\u0E23\u0E38\u0E48\u0E07\u0E19\u0E35\u0E49",
      back: "\u0E01\u0E25\u0E31\u0E1A\u0E44\u0E1B\u0E1A\u0E17\u0E40\u0E23\u0E35\u0E22\u0E19",
      again: "\u0E17\u0E33\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07",
      noDue: "\u0E27\u0E31\u0E19\u0E19\u0E35\u0E49\u0E44\u0E21\u0E48\u0E21\u0E35\u0E02\u0E49\u0E2D\u0E43\u0E2B\u0E49\u0E17\u0E1A\u0E17\u0E27\u0E19",
      goLearn: "\u0E44\u0E1B\u0E40\u0E23\u0E35\u0E22\u0E19",
      left: "\u0E40\u0E2B\u0E25\u0E37\u0E2D {n} \u0E02\u0E49\u0E2D",
      reveal: "\u0E14\u0E39\u0E04\u0E33\u0E15\u0E2D\u0E1A",
      notYet: "\u0E08\u0E33\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49",
      recalled: "\u0E08\u0E33\u0E44\u0E14\u0E49",
      reviewed: "\u0E17\u0E1A\u0E17\u0E27\u0E19\u0E04\u0E23\u0E1A {n} \u0E02\u0E49\u0E2D\u0E41\u0E25\u0E49\u0E27",
      scope: "\u0E02\u0E49\u0E2D\u0E2A\u0E2D\u0E1A\u0E08\u0E32\u0E01",
      scopeDone: "\u0E1A\u0E17\u0E17\u0E35\u0E48\u0E40\u0E23\u0E35\u0E22\u0E19\u0E04\u0E23\u0E1A\u0E41\u0E25\u0E49\u0E27",
      quit: "\u0E40\u0E25\u0E34\u0E01\u0E2A\u0E2D\u0E1A",
      recent: "\u0E1C\u0E25\u0E2A\u0E2D\u0E1A\u0E25\u0E48\u0E32\u0E2A\u0E38\u0E14",
      examAgain: "\u0E2A\u0E2D\u0E1A\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07",
      mins: "{m} \u0E19\u0E32\u0E17\u0E35",
      noNotes: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E21\u0E35\u0E42\u0E19\u0E49\u0E15",
      searchNotes: "\u0E04\u0E49\u0E19\u0E2B\u0E32\u0E43\u0E19\u0E42\u0E19\u0E49\u0E15",
      noMatch: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E42\u0E19\u0E49\u0E15\u0E17\u0E35\u0E48\u0E15\u0E23\u0E07\u0E01\u0E31\u0E1A\u0E04\u0E33\u0E04\u0E49\u0E19"
    },
    en: {
      title: "Engineering classroom",
      navAria: "Classroom",
      tabLearn: "Learn",
      tabReview: "Review",
      tabExam: "Exam",
      tabNotes: "Notes",
      loading: "Opening lessons",
      none: "No lessons in Cloudflare yet",
      off: "Lessons open at my-web-app-5w2.pages.dev",
      offline: "Could not open the lessons. Check the connection and try again",
      bad: "The lesson files in Cloudflare are damaged. Upload them again to fix this",
      unsupported: "This browser version cannot open the lessons. Update it and try again",
      retry: "Try again",
      upload: "Upload lessons",
      update: "Update lessons",
      uploading: "Uploading {i}/{n}",
      uploaded: "Lessons uploaded",
      badFile: "This file is not a lesson set (eng-content.json)",
      upFail: "Upload failed. The earlier lessons still work. Try again",
      resume: "Continue",
      start: "Start",
      doneOf: "{d} of {n} lessons done",
      search: "Search branches or subjects",
      noHit: "No subject found",
      allBranches: "All branches",
      overview: "Branch overview",
      year: "Year {n}",
      step: "Step {n}",
      yearAria: "Choose year",
      stepAria: "Choose step",
      k_lab: "Lab",
      k_project: "Project",
      k_elective: "Elective",
      k_none: "No lesson yet",
      partIn: "Partly covered in {t}",
      done: "Done",
      ref: "Reference curriculum",
      refYear: "Year {y} \xB7 {c} credits",
      licence: "Professional status",
      council: "Council of Engineers knowledge areas",
      before: "Learn first",
      afterNo: "After no.",
      stamp: "Complete",
      combo: "{n} in a row",
      play: "Play{t}",
      pause: "Pause{t}",
      lesson: "Lesson",
      lab: "Work",
      key: "Key points",
      sources: "Sources",
      myNote: "My note",
      preview: "Preview",
      edit: "Edit",
      now: "Studying",
      branch: "Branch",
      sheet: "Sheet",
      learned: "Done",
      v2d: "Drawing",
      v3d: "3D",
      apart: "Take apart",
      fail3: "Could not open the 3D view",
      view: "View",
      goal: "Challenge",
      make: "Make{t}equal {x}",
      nowAt: "Now {x}",
      hit: "Reached",
      newGoal: "New challenge",
      guess: "Predict first",
      ask: "If {i}changes from {a} to {b}, what happens to{o}?",
      up: "Increases",
      down: "Decreases",
      same: "No change",
      yes: "Correct",
      no: "Not quite",
      avg: "Mean of {n}",
      byCalc: "By formula",
      measure: "Measure",
      fault: "Find the fault",
      pickFault: "Choose a symptom",
      check: "Check",
      normal: "Normal",
      found: "Reading",
      cause: "What is the cause?",
      isWrong: "Not quite. The cause is {x}",
      used: "{n} checks used",
      newFault: "New case",
      fill: "Enter results",
      hide: "Hide table",
      addRow: "Add row",
      homeQ: "the results you entered for this experiment",
      record: "Record result",
      log: "Recorded results",
      clear: "Clear table",
      clearQ: "the recorded results of this simulation",
      rightMark: "Correct answer",
      wrongMark: "Your choice",
      practice: "{n} recall questions",
      mode: "Task",
      mCalc: "Calculate",
      mGoal: "Tune",
      mAsk: "Predict",
      find: "Find: {o}",
      checkAns: "Check answer",
      formula: "Show formulas",
      solve: "Show working",
      realX: "Answer {x}",
      need: "Enter a number",
      hi: "{n}% too high",
      lo: "{n}% too low",
      sign: "Right size, opposite sign",
      unit: "Off by a factor of {n}. Check the unit conversion",
      far: "Still far from the answer",
      allDone: "Lesson complete",
      calcN: "{n} calculations",
      pickN: "{n} multiple choice",
      noCalc: "No calculation problems in this scope yet",
      nextL: "Next {t}",
      sims: "Simulation",
      pickSim: "Choose a simulation",
      simReset: "Reset",
      simMore: "Formulas and limits",
      realLab: "Real experiments",
      otherSim: "Simulations on other sites",
      w_home: "Do it yourself",
      w_lab: "Supervised laboratory",
      w_site: "Real site, permission needed",
      gear: "Equipment",
      safety: "Safety",
      qOf: "Question {i} of {n}",
      right: "Correct",
      wrong: "The answer is {a}",
      next: "Next question",
      result: "See result",
      allRight: "All correct",
      missed: "Missed questions come back in Review tomorrow",
      back: "Back to the lesson",
      again: "Do it again",
      noDue: "Nothing due today",
      goLearn: "Go to lessons",
      left: "{n} left",
      reveal: "Show answer",
      notYet: "Not yet",
      recalled: "Got it",
      reviewed: "Reviewed all {n} questions",
      scope: "Questions from",
      scopeDone: "Lessons I have finished",
      quit: "Quit exam",
      recent: "Latest exams",
      examAgain: "Take another",
      mins: "{m} min",
      noNotes: "No notes yet",
      searchNotes: "Search notes",
      noMatch: "No notes match"
    }
  });
  window.OME_PAGE_LIVE_LANG = true;
  window.TANOT_NO_RELOAD_BAR = true;
  const K = "lbe:engineering:";
  const isMap = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const readMap = (n) => {
    const v = TanotData.read(K + n, {});
    return isMap(v) ? v : {};
  };
  const subs = /* @__PURE__ */ new Set();
  const notify = () => subs.forEach((f) => f());
  function update(n, fn) {
    try {
      TanotData.update(K + n, fn);
    } catch (e) {
      tanotToast(String(e.message || e), "err");
    }
    notify();
  }
  function useData() {
    const [, tick] = useState(0);
    useEffect(() => {
      const f = () => tick((x) => x + 1);
      subs.add(f);
      const off = TanotData.onChange((keys) => {
        if (!keys.length || keys.some((k) => k && k.indexOf(K) === 0)) f();
      });
      return () => {
        subs.delete(f);
        off();
      };
    }, []);
    const exams = TanotData.read(K + "exams", []);
    return { completed: readMap("completed"), srs: readMap("srs"), notes: readMap("notes"), last: readMap("last"), exams: Array.isArray(exams) ? exams : [] };
  }
  function addXp(n) {
    LC.award("eng", n);
    update("xp", (v) => (Number(v) || 1250) + n);
  }
  const answerCard = (key, ok) => update("srs", (m) => {
    m = isMap(m) ? m : {};
    return { ...m, [key]: LC.lbeNext(m[key], ok) };
  });
  const dueKeys = (srs, idx) => Object.keys(srs).filter((k) => {
    const m = /^([^:]+):([^:]+):(\d+)$/.exec(k), t = m && idx.topics[m[2]];
    return t && t.c === m[1] && +m[3] < t.q && srs[k] && srs[k].due <= Date.now();
  }).sort((a, b) => srs[a].due - srs[b].due);
  function shuffled(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const parseRoute = () => {
    const p = new URLSearchParams(location.hash.slice(1));
    return { b: p.get("b") || "", t: p.get("t") || "", v: p.get("v") || "" };
  };
  const href = (b, t, v) => "#" + new URLSearchParams(Object.entries({ b, t, v }).filter((x) => x[1])).toString();
  const go = (b, t, v) => {
    location.hash = href(b, t, v);
  };
  function useRoute() {
    const [r, set] = useState(parseRoute);
    useEffect(() => {
      const f = () => {
        set(parseRoute());
        window.scrollTo(0, 0);
      };
      window.addEventListener("hashchange", f);
      return () => window.removeEventListener("hashchange", f);
    }, []);
    return r;
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }
  function mdToHtml(src) {
    const inline = (t) => t.replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>").replace(/==([^=]+)==/g, "<mark>$1</mark>");
    let html = "", inUl = false, inOl = false;
    const closeLists = () => {
      if (inUl) {
        html += "</ul>";
        inUl = false;
      }
      if (inOl) {
        html += "</ol>";
        inOl = false;
      }
    };
    escapeHtml(src || "").split("\n").forEach((raw) => {
      const l = raw.trimEnd();
      if (/^###\s/.test(l)) {
        closeLists();
        html += "<h4>" + inline(l.slice(4)) + "</h4>";
      } else if (/^##\s/.test(l)) {
        closeLists();
        html += "<h3>" + inline(l.slice(3)) + "</h3>";
      } else if (/^#\s/.test(l)) {
        closeLists();
        html += "<h2>" + inline(l.slice(2)) + "</h2>";
      } else if (/^[-*]\s/.test(l)) {
        if (!inUl) {
          closeLists();
          html += "<ul>";
          inUl = true;
        }
        html += "<li>" + inline(l.slice(2)) + "</li>";
      } else if (/^\d+\.\s/.test(l)) {
        if (!inOl) {
          closeLists();
          html += "<ol>";
          inOl = true;
        }
        html += "<li>" + inline(l.replace(/^\d+\.\s/, "")) + "</li>";
      } else if (l === "") closeLists();
      else {
        closeLists();
        html += "<p>" + inline(l) + "</p>";
      }
    });
    closeLists();
    return html;
  }
  const Icon = ({ name, label }) => /* @__PURE__ */ React.createElement("svg", { className: "ome-icon", "aria-hidden": label ? void 0 : "true", role: label ? "img" : void 0, "aria-label": label }, /* @__PURE__ */ React.createElement("use", { href: `icons.svg#i-${name}` }));
  const C = ({ children }) => /* @__PURE__ */ React.createElement("span", { "data-i18n-skip": true }, children);
  const Ticks = ({ res, i, n }) => /* @__PURE__ */ React.createElement("div", { className: "eng-ticks", "aria-hidden": "true" }, Array.from({ length: n }, (_, k) => /* @__PURE__ */ React.createElement("i", { key: k, className: res[k] === true ? "ok" : res[k] === false ? "no" : k === i ? "at" : void 0 })));
  const streakOf = (res) => {
    let n = 0;
    while (n < res.length && res[res.length - 1 - n]) n++;
    return n;
  };
  const Stamp = ({ fresh }) => /* @__PURE__ */ React.createElement("span", { className: "eng-stamp" + (fresh ? " fresh" : ""), "data-k": "stamp" }, T("stamp"));
  const Back = ({ to, children }) => /* @__PURE__ */ React.createElement("div", { className: "eng-back" }, /* @__PURE__ */ React.createElement("a", { className: "btn ghost eng-act", "data-k": "back", href: to }, /* @__PURE__ */ React.createElement(Icon, { name: "arrow-left" }), children));
  const isDone = (d, idx, id) => !!d.completed[TE.keyOf(idx, id)];
  const branchStat = (d, idx, b) => {
    const L = TE.listOf(idx, b);
    return { list: L, done: L.filter((id) => isDone(d, idx, id)).length, next: L.find((id) => !isDone(d, idx, id)) || L[0] };
  };
  const codeOf = (idx, b) => {
    const g = idx.groups.findIndex((x) => x.ids.includes(b));
    return g < 0 ? "" : String.fromCharCode(65 + g) + "-" + String(idx.groups[g].ids.indexOf(b) + 1).padStart(2, "0");
  };
  const planNos = (b) => {
    const o = {};
    [...new Set(b.items.map((i) => i.y))].sort((x, y) => x - y).flatMap((n) => b.items.filter((i) => i.y === n)).forEach((i, n) => {
      o[i.id] = n + 1;
      if (i.lesson && !o[i.lesson]) o[i.lesson] = n + 1;
    });
    return o;
  };
  const sheetOf = (idx, b, t) => codeOf(idx, b) + (planNos(TE.branch(idx, b))[t] ? "/" + planNos(TE.branch(idx, b))[t] : "");
  const Cell = ({ k, label, cls, children }) => /* @__PURE__ */ React.createElement("div", { className: cls, "data-k": k }, /* @__PURE__ */ React.createElement("small", null, label), children);
  function Uploader({ primary, onDone }) {
    const [st, setSt] = useState(null);
    const input = useRef(null);
    const pick = async (e) => {
      const f = e.target.files[0];
      e.target.value = "";
      if (!f) return;
      let data = null;
      try {
        data = JSON.parse(await f.text());
      } catch (x) {
      }
      if (!data || TE.checkBundle(data)) {
        setSt({ err: "badFile" });
        return;
      }
      setSt({ i: 0, n: Object.keys(data.packs).length + 1 });
      try {
        const idx = await TE.upload(data, (i, n) => setSt({ i, n }));
        setSt(null);
        tanotToast(T("uploaded"), "ok");
        onDone(idx);
      } catch (x) {
        setSt({ err: x.code === "unsupported" ? "unsupported" : "upFail" });
      }
    };
    const busy = st && !st.err;
    return /* @__PURE__ */ React.createElement("div", { className: "eng-stack", style: { justifyItems: primary ? "center" : "start" } }, /* @__PURE__ */ React.createElement("button", { "data-k": "upload", className: primary ? "btn primary eng-act" : "btn ghost eng-act", style: primary ? void 0 : { marginLeft: -14 }, disabled: busy, onClick: () => input.current.click() }, /* @__PURE__ */ React.createElement(Icon, { name: "upload" }), busy ? T("uploading", { i: st.i, n: st.n }) : T(primary ? "upload" : "update")), /* @__PURE__ */ React.createElement("input", { ref: input, type: "file", accept: ".json,application/json", hidden: true, onChange: pick, "aria-label": T("upload") }), st && st.err && /* @__PURE__ */ React.createElement("p", { className: "eng-fb no", role: "alert" }, T(st.err)));
  }
  function useLoad(fn, deps) {
    const [s, set] = useState({ st: "load" });
    const [n, again] = useState(0);
    useEffect(() => {
      let live = true;
      set({ st: "load" });
      fn().then((v) => live && set({ st: "ok", v }), (e) => live && set({ st: "err", code: ["off", "none", "bad", "unsupported"].includes(e.code) ? e.code : "offline" }));
      return () => {
        live = false;
      };
    }, [...deps, n]);
    return [s, () => again((x) => x + 1), (v) => set({ st: "ok", v })];
  }
  function Gate({ s, retry, onUpload, children }) {
    if (s.st === "ok") return children(s.v);
    if (s.st === "load") return /* @__PURE__ */ React.createElement("div", { className: "empty", role: "status" }, /* @__PURE__ */ React.createElement("span", { className: "spinner", "aria-hidden": "true" }), /* @__PURE__ */ React.createElement("p", null, T("loading")));
    const canUp = onUpload && (s.code === "none" || s.code === "bad");
    return /* @__PURE__ */ React.createElement("div", { className: "empty", role: "alert" }, /* @__PURE__ */ React.createElement(Icon, { name: s.code === "none" ? "book-open" : "cloud" }), /* @__PURE__ */ React.createElement("p", null, T(s.code)), canUp ? /* @__PURE__ */ React.createElement(Uploader, { primary: true, onDone: onUpload }) : s.code !== "off" && /* @__PURE__ */ React.createElement("button", { className: "btn eng-act", "data-k": "reload", onClick: retry }, T("retry")));
  }
  function Home({ idx, d, setIdx }) {
    const [q, setQ] = useState("");
    const last = idx.topics[d.last.t] && TE.branch(idx, d.last.b) ? d.last : null;
    const f = q.trim().toLowerCase();
    const hits = useMemo(() => {
      if (!f) return null;
      const out = idx.branches.filter((b) => b.th.toLowerCase().includes(f)).map((b) => ({ b: b.id, t: "", th: b.th, sub: "" }));
      Object.values(idx.topics).forEach((t) => {
        if (t.c !== "engineering" && t.t.toLowerCase().includes(f)) out.push({ b: t.k, t: t.id, th: t.t, sub: (TE.branch(idx, t.k) || {}).th });
      });
      return out.slice(0, 60);
    }, [f, idx]);
    const st = last && branchStat(d, idx, last.b);
    return /* @__PURE__ */ React.createElement("div", { className: "eng-stack wide" }, last && /* @__PURE__ */ React.createElement("section", { className: "eng-tb eng-go" }, /* @__PURE__ */ React.createElement(Cell, { label: T("now"), cls: "wide" }, /* @__PURE__ */ React.createElement("h2", { className: "big", "data-i18n-skip": true }, idx.topics[last.t].t)), /* @__PURE__ */ React.createElement(Cell, { label: T("branch"), cls: "wide" }, /* @__PURE__ */ React.createElement("a", { "data-k": "lastBranch", href: href(last.b), "data-i18n-skip": true }, TE.branch(idx, last.b).th)), /* @__PURE__ */ React.createElement(Cell, { label: T("sheet") }, /* @__PURE__ */ React.createElement("b", { className: "eng-num" }, sheetOf(idx, last.b, last.t))), /* @__PURE__ */ React.createElement(Cell, { label: T("learned") }, /* @__PURE__ */ React.createElement("b", { className: "eng-num" }, st.done, "/", st.list.length)), /* @__PURE__ */ React.createElement("a", { className: "btn primary eng-act", "data-k": "resume", href: href(last.b, last.t) }, T("resume"))), /* @__PURE__ */ React.createElement("input", { className: "input eng-find", type: "search", enterKeyHint: "search", "data-k": "search", value: q, onChange: (e) => setQ(e.target.value), placeholder: T("search"), "aria-label": T("search") }), hits ? hits.length ? /* @__PURE__ */ React.createElement("div", { className: "card eng-list" }, hits.map((h) => /* @__PURE__ */ React.createElement("a", { key: h.b + h.t, "data-k": "hit", className: "list-row", style: { textDecoration: "none", color: "inherit" }, href: href(h.b, h.t) }, /* @__PURE__ */ React.createElement("span", { className: "grow", "data-i18n-skip": true }, h.th, h.sub && /* @__PURE__ */ React.createElement("span", { className: "eng-mut", style: { display: "block" } }, h.sub))))) : /* @__PURE__ */ React.createElement("p", { className: "eng-mut", role: "status" }, T("noHit")) : /* @__PURE__ */ React.createElement("div", { className: "eng-groups" }, idx.groups.map((g) => /* @__PURE__ */ React.createElement("section", { key: g.th }, /* @__PURE__ */ React.createElement("h2", { "data-i18n-skip": true }, g.th), /* @__PURE__ */ React.createElement("div", { className: "card eng-list" }, g.ids.map((id) => {
      const s = branchStat(d, idx, id), own = s.list.some((t) => idx.topics[t].k === id && isDone(d, idx, t));
      return /* @__PURE__ */ React.createElement("a", { key: id, "data-k": "branch", "data-bid": id, className: "list-row" + (last && last.b === id ? " now" : ""), style: { textDecoration: "none", color: "inherit" }, href: href(id) }, /* @__PURE__ */ React.createElement("span", { className: "eng-code", "aria-hidden": "true" }, codeOf(idx, id)), /* @__PURE__ */ React.createElement("span", { className: "grow", "data-i18n-skip": true }, TE.branch(idx, id).th), own && /* @__PURE__ */ React.createElement("span", { className: "end eng-num" }, s.done, "/", s.list.length));
    }))))), !hits && /* @__PURE__ */ React.createElement(Uploader, { onDone: setIdx }));
  }
  function PlanItem({ i, no, nos, idx, d, b, hot, setHot }) {
    const cls = "eng-it" + (hot.has(i.id) ? " pre" : ""), pre = i.p.map((p) => nos[p]).filter(Boolean).join(" ");
    const num = /* @__PURE__ */ React.createElement("span", { className: "no", "aria-hidden": "true" }, no), need = /* @__PURE__ */ React.createElement("span", { className: "need" }, pre && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("span", { className: "eng-sr" }, T("before"), " "), pre));
    if (!i.lesson) {
      const r = i.related && idx.topics[i.related];
      return /* @__PURE__ */ React.createElement("div", { className: cls }, num, /* @__PURE__ */ React.createElement("span", null, /* @__PURE__ */ React.createElement("span", { className: "th", "data-i18n-skip": true }, i.th), /* @__PURE__ */ React.createElement("small", null, r ? /* @__PURE__ */ React.createElement("a", { href: href(r.k, r.id) }, T("partIn", { t: "" }), /* @__PURE__ */ React.createElement(C, null, r.t)) : T(["lab", "project", "elective"].includes(i.kind) ? "k_" + i.kind : "k_none"))), need, /* @__PURE__ */ React.createElement("span", null));
    }
    return /* @__PURE__ */ React.createElement("a", { "data-k": "topic", "data-tid": i.lesson, className: cls, href: href(b.id, i.lesson), onMouseEnter: () => setHot(i.id), onMouseLeave: () => setHot(""), onFocus: () => setHot(i.id), onBlur: () => setHot("") }, num, /* @__PURE__ */ React.createElement("span", { className: "th", "data-i18n-skip": true }, i.th), need, /* @__PURE__ */ React.createElement("span", null, isDone(d, idx, i.lesson) && /* @__PURE__ */ React.createElement(Icon, { name: "check", label: T("done") })));
  }
  function Branch({ idx, d, b }) {
    const s = branchStat(d, idx, b.id);
    const ys = useMemo(() => [...new Set(b.items.map((i) => i.y))].sort(), [b]);
    const nextItem = b.items.find((i) => i.lesson === s.next);
    const [y, setY] = useState(nextItem ? nextItem.y : ys[0]);
    const [hotId, setHot] = useState("");
    const hot = useMemo(() => {
      const by = Object.fromEntries(b.items.map((i) => [i.id, i])), out = /* @__PURE__ */ new Set(), walk = (id) => (by[id] ? by[id].p : []).forEach((p) => {
        if (!out.has(p)) {
          out.add(p);
          walk(p);
        }
      });
      if (hotId) walk(hotId);
      return out;
    }, [hotId, b]);
    const label = (n) => T(b.unit, { n });
    const nos = useMemo(() => planNos(b), [b]);
    return /* @__PURE__ */ React.createElement("div", { className: "eng-stack wide" }, /* @__PURE__ */ React.createElement(Back, { to: "#" }, T("allBranches")), /* @__PURE__ */ React.createElement("section", { className: "eng-tb eng-bt" }, /* @__PURE__ */ React.createElement(Cell, { label: T("branch"), cls: "wide" }, /* @__PURE__ */ React.createElement("h1", { "data-i18n-skip": true }, b.th)), /* @__PURE__ */ React.createElement(Cell, { label: T("sheet") }, /* @__PURE__ */ React.createElement("b", { className: "eng-num" }, codeOf(idx, b.id))), /* @__PURE__ */ React.createElement(Cell, { label: T("learned") }, /* @__PURE__ */ React.createElement("b", { className: "eng-num" }, s.done, "/", s.list.length)), idx.topics[b.id] && s.next !== b.id && /* @__PURE__ */ React.createElement("a", { className: "btn eng-act", "data-k": "overview", href: href(b.id, b.id) }, T("overview")), /* @__PURE__ */ React.createElement("a", { className: "btn primary eng-act", "data-k": "next", href: href(b.id, s.next) }, T(s.done ? "resume" : "start"))), b.unit && /* @__PURE__ */ React.createElement("div", { className: "segmented eng-years", role: "group", "aria-label": T(b.unit + "Aria") }, ys.map((n) => /* @__PURE__ */ React.createElement("button", { key: n, "data-k": "year", "aria-pressed": n === y, onClick: () => setY(n) }, label(n)))), /* @__PURE__ */ React.createElement("div", { className: "eng-board" + (b.unit ? "" : " flat") }, ys.map((n) => {
      const L = b.items.filter((i) => i.y === n), les = L.filter((i) => i.lesson), got = les.filter((i) => isDone(d, idx, i.lesson)).length;
      return /* @__PURE__ */ React.createElement("section", { key: n, className: n === y ? "on" : void 0, "aria-label": b.unit ? label(n) : void 0 }, b.unit && /* @__PURE__ */ React.createElement("div", { className: "eng-yhead" }, /* @__PURE__ */ React.createElement("h2", null, label(n)), /* @__PURE__ */ React.createElement("span", { "aria-hidden": "true" }, L.some((i) => i.p.some((p) => nos[p])) && T("afterNo")), /* @__PURE__ */ React.createElement("span", { className: "eng-num" }, les.length > 0 && `${got}/${les.length}`), /* @__PURE__ */ React.createElement("i", { className: "eng-bar", "aria-hidden": "true", style: { width: `${les.length ? got / les.length * 100 : 0}%` } })), /* @__PURE__ */ React.createElement("div", { className: "eng-plan" }, /* @__PURE__ */ React.createElement("ul", null, L.map((i) => /* @__PURE__ */ React.createElement("li", { key: i.id }, /* @__PURE__ */ React.createElement(PlanItem, { i, no: nos[i.id], nos, idx, d, b, hot, setHot }))))));
    })), b.ref && /* @__PURE__ */ React.createElement("details", { className: "disclosure eng-ref" }, /* @__PURE__ */ React.createElement("summary", null, T("ref")), /* @__PURE__ */ React.createElement("div", { className: "disclosure-body" }, /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement("a", { href: b.ref.url, target: "_blank", rel: "noopener", "data-i18n-skip": true }, b.ref.program), /* @__PURE__ */ React.createElement("br", null), T("refYear", { y: b.ref.year, c: b.ref.credits }), /* @__PURE__ */ React.createElement("br", null), /* @__PURE__ */ React.createElement(C, null, b.ref.status)), /* @__PURE__ */ React.createElement("dl", null, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, T("licence")), /* @__PURE__ */ React.createElement("dd", { "data-i18n-skip": true }, b.status)), b.groups.length > 0 && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, T("council")), b.groups.map((g) => /* @__PURE__ */ React.createElement("dd", { key: g.th, "data-i18n-skip": true }, g.th, ": ", g.items.join(" \xB7 "))))))));
  }
  let simsP = null;
  const script = (src) => new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = ok;
    s.onerror = () => no(new Error("offline"));
    document.head.appendChild(s);
  });
  const loadSims = () => simsP = simsP || Promise.all([window.ENG_FIGS || script("eng-figs.js"), window.ENG_SIMS || script("eng-sims.js")]).then(() => window.ENG_WORK || script("eng-work.js")).then(() => window.ENG_SIMS, (e) => {
    simsP = null;
    throw e;
  });
  function LessonFig({ ids }) {
    const [s] = useLoad(loadSims, []);
    const E = s.st === "ok" ? s.v : null, id = E && ids.find((x) => E.byId[x]), box = useRef(null), lang = OME_I18N.lang();
    useEffect(() => {
      if (id) return E.mount(box.current, id, { play: T("play"), pause: T("pause"), reset: T("simReset") }, { fig: window.ENG_FIGS, compact: true });
    }, [id, lang]);
    if (s.st === "load") return /* @__PURE__ */ React.createElement("section", { className: "card eng-figbox" }, /* @__PURE__ */ React.createElement("div", { className: "empty", role: "status" }, /* @__PURE__ */ React.createElement("span", { className: "spinner", "aria-hidden": "true" })));
    if (!id) return null;
    return /* @__PURE__ */ React.createElement("section", { className: "card eng-figbox", "data-k": "fig" }, /* @__PURE__ */ React.createElement("h2", { "data-i18n-skip": true }, E.byId[id].title), /* @__PURE__ */ React.createElement("div", { ref: box, "data-i18n-skip": true }));
  }
  const calcText = () => ({ find: T("find"), check: T("checkAns"), formula: T("formula"), solve: T("solve"), again: T("newGoal"), right: T("right"), real: T("realX"), need: T("need"), hi: T("hi"), lo: T("lo"), sign: T("sign"), unit: T("unit"), far: T("far") });
  const WORK_XP = { c: 100, g: 50, f: 50 };
  const workNeed = (E, B, t) => ({ c: t.sims.some((id) => window.ENG_WORK.can(E.byId[id])) ? 3 : 0, g: t.sims.some((id) => E.byId[id]) ? 2 : 0, f: B.forTopic(t.id, t.sims).length ? 1 : 0 });
  function workDone(key, t, kind) {
    addXp(WORK_XP[kind]);
    update("work", (m) => {
      const o = isMap(m) ? m : {}, w = isMap(o[key]) ? o[key] : {};
      return { ...o, [key]: { ...w, [kind]: (w[kind] || 0) + 1 } };
    });
    loadBench().then((B) => {
      const need = workNeed(window.ENG_SIMS, B, t), w = readMap("work")[key] || {};
      if (readMap("completed")[key] || Object.keys(need).some((k) => (w[k] || 0) < need[k])) return;
      update("completed", (m) => ({ ...isMap(m) ? m : {}, [key]: true }));
      tanotToast(T("allDone"), "ok");
    }, () => {
    });
  }
  function WorkBar({ wkey, t }) {
    const [s] = useLoad(loadBench, []), w = readMap("work")[wkey] || {};
    if (s.st !== "ok") return null;
    const need = workNeed(window.ENG_SIMS, s.v, t), name = { c: T("mCalc"), g: T("mGoal"), f: T("fault") };
    return /* @__PURE__ */ React.createElement("div", { className: "eng-work", "data-k": "work" }, Object.keys(need).filter((k) => need[k]).map((k) => {
      const n = Math.min(w[k] || 0, need[k]);
      return /* @__PURE__ */ React.createElement("div", { key: k, "data-w": k }, /* @__PURE__ */ React.createElement("small", null, name[k]), /* @__PURE__ */ React.createElement("b", { className: "eng-num" }, n, "/", need[k]), /* @__PURE__ */ React.createElement(Ticks, { res: Array(n).fill(true), n: need[k] }));
    }));
  }
  function Sims({ ids, onDone }) {
    const [s, retry] = useLoad(loadSims, []);
    return /* @__PURE__ */ React.createElement(Gate, { s, retry }, (E) => /* @__PURE__ */ React.createElement(SimBox, { E, ids: ids.filter((id) => E.byId[id]), onDone }));
  }
  function SimBox({ E, ids, onDone }) {
    const [id, setId] = useState(ids[0]);
    const box = useRef(null), lang = OME_I18N.lang();
    useEffect(() => {
      if (!id) return;
      return E.mount(
        box.current,
        id,
        { ...calcText(), mode: T("mode"), m_calc: T("mCalc"), m_goal: T("mGoal"), m_ask: T("mAsk"), play: T("play"), pause: T("pause"), v2: T("v2d"), v3: T("v3d"), apart: T("apart"), fail3: T("fail3"), view: T("view"), reset: T("simReset"), more: T("simMore"), goal: T("goal"), make: T("make"), now: T("nowAt"), hit: T("hit"), again: T("newGoal"), guess: T("guess"), ask: T("ask"), up: T("up"), down: T("down"), same: T("same"), yes: T("yes"), no: T("no"), avg: T("avg"), calc: T("byCalc"), measure: T("measure"), record: T("record"), log: T("log"), clear: T("clear") },
        { fig: window.ENG_FIGS, work: window.ENG_WORK, done: onDone, rows: () => readMap("lab")[id], save: (rows) => update("lab", (m) => {
          const o = { ...isMap(m) ? m : {} };
          if (rows.length) o[id] = rows;
          else delete o[id];
          return o;
        }), confirm: () => tanotConfirmDelete(T("clearQ")) }
      );
    }, [id, lang]);
    if (!id) return null;
    return /* @__PURE__ */ React.createElement("section", { className: "eng-stack" }, ids.length > 1 ? /* @__PURE__ */ React.createElement("select", { className: "select eng-pick", "data-k": "simsel", "data-i18n-skip": true, value: id, onChange: (e) => setId(e.target.value), "aria-label": T("pickSim") }, ids.map((x) => /* @__PURE__ */ React.createElement("option", { key: x, value: x }, E.byId[x].title))) : /* @__PURE__ */ React.createElement("h2", { "data-i18n-skip": true }, E.byId[id].title), /* @__PURE__ */ React.createElement("div", { className: "card eng-simbox", ref: box, "data-i18n-skip": true }));
  }
  let benchP = null;
  const loadBench = () => benchP = benchP || loadSims().then(() => window.ENG_BENCH || script("eng-bench.js")).then(() => window.ENG_BENCH, (e) => {
    benchP = null;
    throw e;
  });
  function Faults({ B, list, onDone }) {
    const [i, setI] = useState(0);
    const box = useRef(null), lang = OME_I18N.lang(), c = list[i];
    useEffect(() => {
      B.mountFault(box.current, c, { check: T("check"), normal: T("normal"), found: T("found"), measure: T("measure"), cause: T("cause"), right: T("right"), wrong: T("isWrong"), used: T("used"), again: T("newFault") }, void 0, onDone);
    }, [c.id, lang]);
    return /* @__PURE__ */ React.createElement("section", { className: "eng-stack", "data-k": "faults" }, /* @__PURE__ */ React.createElement("h2", null, T("fault")), list.length > 1 && /* @__PURE__ */ React.createElement("select", { className: "select eng-pick", "data-k": "faultsel", "data-i18n-skip": true, value: i, onChange: (e) => setI(+e.target.value), "aria-label": T("pickFault") }, list.map((x, n) => /* @__PURE__ */ React.createElement("option", { key: x.id, value: n }, x.t))), /* @__PURE__ */ React.createElement("div", { className: "card eng-simbox", ref: box, "data-i18n-skip": true }));
  }
  function HomeLab({ B, title }) {
    const id = B.HOME[title].id, has = () => !!readMap("homelab")[id];
    const [open, setOpen] = useState(has);
    const box = useRef(null), lang = OME_I18N.lang();
    useEffect(() => {
      if (!open) return;
      const draw = () => B.mountHome(box.current, title, { addRow: T("addRow"), clear: T("clear") }, {
        get: () => readMap("homelab")[id],
        save: (v) => update("homelab", (m) => {
          const o = { ...isMap(m) ? m : {} };
          if (v) o[id] = v;
          else delete o[id];
          return o;
        }),
        confirm: () => tanotConfirmDelete(T("homeQ"))
      });
      draw();
      return TanotData.onChange((keys) => {
        if (keys.includes(K + "homelab") && box.current && !box.current.contains(document.activeElement)) draw();
      });
    }, [open, id, lang]);
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("button", { className: "btn eng-act", "data-k": "homefill", "aria-expanded": open, onClick: () => setOpen(!open) }, T(open ? "hide" : "fill")), open && /* @__PURE__ */ React.createElement("div", { ref: box, "data-i18n-skip": true }));
  }
  function Bench({ t, onDone }) {
    const [s, retry] = useLoad(loadBench, []);
    const B = s.st === "ok" ? s.v : null, list = B ? B.forTopic(t.id, t.sims) : [];
    return /* @__PURE__ */ React.createElement(React.Fragment, null, s.st === "err" && !t.sims.length && /* @__PURE__ */ React.createElement(Gate, { s, retry }), list.length > 0 && /* @__PURE__ */ React.createElement(Faults, { B, list, onDone }), t.labs.length > 0 && /* @__PURE__ */ React.createElement("section", { className: "eng-stack" }, /* @__PURE__ */ React.createElement("h2", null, T("realLab")), /* @__PURE__ */ React.createElement("div", { className: "eng-labs" }, t.labs.map((l, i) => /* @__PURE__ */ React.createElement("article", { key: i, className: "card eng-exp" }, /* @__PURE__ */ React.createElement("h3", { "data-i18n-skip": true }, l.title), ["home", "lab", "site"].includes(l.where) && /* @__PURE__ */ React.createElement("p", { className: "eng-mut" }, T("w_" + l.where)), /* @__PURE__ */ React.createElement("p", { "data-i18n-skip": true }, l.todo), /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement("b", null, T("gear")), " ", /* @__PURE__ */ React.createElement(C, null, l.gear)), /* @__PURE__ */ React.createElement("p", null, /* @__PURE__ */ React.createElement("b", null, T("safety")), " ", /* @__PURE__ */ React.createElement(C, null, l.safety)), B && Object.hasOwn(B.HOME, l.title) && /* @__PURE__ */ React.createElement(HomeLab, { B, title: l.title }))))));
  }
  function Note({ noteKey, d }) {
    const [prev, setPrev] = useState(false);
    const text = d.notes[noteKey] && d.notes[noteKey].text || "";
    const save = (v) => update("notes", (m) => ({ ...isMap(m) ? m : {}, [noteKey]: { text: v, updatedAt: Date.now() } }));
    return /* @__PURE__ */ React.createElement("section", { className: "card" }, /* @__PURE__ */ React.createElement("div", { className: "card-head" }, /* @__PURE__ */ React.createElement("h2", null, /* @__PURE__ */ React.createElement("label", { htmlFor: "engNote" }, T("myNote"))), text.trim() && /* @__PURE__ */ React.createElement("button", { className: "btn ghost sm", "data-k": "note-preview", onClick: () => setPrev(!prev) }, T(prev ? "edit" : "preview"))), prev && text.trim() ? /* @__PURE__ */ React.createElement("div", { className: "eng-md", "data-i18n-skip": true, dangerouslySetInnerHTML: { __html: mdToHtml(text) } }) : /* @__PURE__ */ React.createElement("textarea", { id: "engNote", className: "textarea", style: { width: "100%" }, rows: 5, value: text, onChange: (e) => save(e.target.value) }));
  }
  function Topic({ idx, d, b, t, v }) {
    const L = TE.listOf(idx, b.id), nx = L[L.indexOf(t.id) + 1];
    const hasLab = t.sims.length || t.labs.length || t.links.length, lab = v === "lab" && hasLab;
    const wkey = TE.keyOf(idx, t.id), onDone = (k) => workDone(wkey, t, k);
    const pre = t.prereqs.filter((p) => idx.topics[p]), n = t.quiz.filter(Boolean).length;
    useEffect(() => {
      update("last", () => ({ b: b.id, t: t.id, at: Date.now() }));
    }, [b.id, t.id]);
    const home = (id) => L.includes(id) ? b.id : idx.topics[id].k;
    const acts = /* @__PURE__ */ React.createElement("div", { className: "eng-acts" }, t.sims.length > 0 && !lab && /* @__PURE__ */ React.createElement("a", { className: "btn primary eng-act", "data-k": "do", href: href(b.id, t.id, "lab") }, T("lab")), n > 0 && /* @__PURE__ */ React.createElement("a", { className: "btn eng-act " + (t.sims.length ? "ghost" : "primary"), style: t.sims.length ? { order: 1 } : void 0, "data-k": "tab-quiz", href: href(b.id, t.id, "quiz") }, T("practice", { n })), nx && /* @__PURE__ */ React.createElement("a", { className: "btn eng-act", "data-k": "nextTopic", href: href(b.id, nx) }, T("nextL", { t: "" }), /* @__PURE__ */ React.createElement(C, null, idx.topics[nx].t)));
    const note = /* @__PURE__ */ React.createElement(Note, { key: t.id, noteKey: TE.keyOf(idx, t.id), d });
    return /* @__PURE__ */ React.createElement("div", { className: "eng-stack" }, /* @__PURE__ */ React.createElement(Back, { to: href(b.id) }, /* @__PURE__ */ React.createElement(C, null, b.th)), /* @__PURE__ */ React.createElement("header", { className: "eng-tb eng-tt" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h1", { "data-i18n-skip": true }, t.title), isDone(d, idx, t.id) && /* @__PURE__ */ React.createElement(Stamp, null)), /* @__PURE__ */ React.createElement(Cell, { label: T("sheet") }, /* @__PURE__ */ React.createElement("b", { className: "eng-num" }, sheetOf(idx, b.id, t.id))), pre.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "eng-pre" }, /* @__PURE__ */ React.createElement("small", null, T("before")), pre.map((p) => /* @__PURE__ */ React.createElement("button", { key: p, className: "chip", "data-k": "prereq", onClick: () => go(home(p), p), "data-i18n-skip": true }, idx.topics[p].t)))), hasLab ? /* @__PURE__ */ React.createElement("div", { className: "tabs", role: "tablist", style: { marginBottom: 0 } }, /* @__PURE__ */ React.createElement("button", { role: "tab", className: "tab", "data-k": "tab-lesson", "aria-selected": !lab, onClick: () => go(b.id, t.id) }, T("lesson")), /* @__PURE__ */ React.createElement("button", { role: "tab", className: "tab", "data-k": "tab-lab", "aria-selected": !!lab, onClick: () => go(b.id, t.id, "lab") }, T("lab"))) : null, lab ? /* @__PURE__ */ React.createElement("div", { className: "eng-stack wide" }, t.sims.length > 0 && /* @__PURE__ */ React.createElement(WorkBar, { wkey, t }), t.sims.length > 0 && /* @__PURE__ */ React.createElement(Sims, { key: t.id, ids: t.sims, onDone }), /* @__PURE__ */ React.createElement(Bench, { key: "b" + t.id, t, onDone: () => onDone("f") }), t.links.length > 0 && /* @__PURE__ */ React.createElement("section", { className: "eng-stack" }, /* @__PURE__ */ React.createElement("h2", null, T("otherSim")), /* @__PURE__ */ React.createElement("ul", { className: "eng-dots" }, t.links.map((l) => /* @__PURE__ */ React.createElement("li", { key: l.url }, /* @__PURE__ */ React.createElement("a", { href: l.url, target: "_blank", rel: "noopener", "data-i18n-skip": true }, l.title))))), note, acts) : /* @__PURE__ */ React.createElement("div", { className: "eng-les" }, /* @__PURE__ */ React.createElement("div", { className: "eng-md eng-lead", "data-i18n-skip": true }, /* @__PURE__ */ React.createElement("p", { className: "lead" }, t.overview)), t.sims.length > 0 && /* @__PURE__ */ React.createElement(LessonFig, { key: t.id, ids: t.sims }), /* @__PURE__ */ React.createElement("article", { className: "eng-stack wide" }, /* @__PURE__ */ React.createElement("div", { className: "eng-md", "data-i18n-skip": true, dangerouslySetInnerHTML: { __html: mdToHtml(t.lesson) } }), acts), /* @__PURE__ */ React.createElement("aside", { className: "eng-stack wide" }, t.keyConcepts.length > 0 && /* @__PURE__ */ React.createElement("section", { className: "card" }, /* @__PURE__ */ React.createElement("h2", { style: { marginBottom: 12 } }, T("key")), /* @__PURE__ */ React.createElement("ol", { className: "eng-key", "data-i18n-skip": true }, t.keyConcepts.map((k, i) => /* @__PURE__ */ React.createElement("li", { key: i }, k)))), note, t.sources.length > 0 && /* @__PURE__ */ React.createElement("section", { className: "card" }, /* @__PURE__ */ React.createElement("h2", { style: { marginBottom: 12 } }, T("sources")), /* @__PURE__ */ React.createElement("ul", { className: "eng-dots", "data-i18n-skip": true }, t.sources.map((s, i) => /* @__PURE__ */ React.createElement("li", { key: i }, /* @__PURE__ */ React.createElement("a", { href: s.url, target: "_blank", rel: "noopener" }, s.title), (s.license || s.note) && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("br", null), /* @__PURE__ */ React.createElement("small", null, [s.license, s.note].filter(Boolean).join(" \xB7 "))))))))));
  }
  function Choice({ q, i, n, last, res, onAnswer, onNext, meta }) {
    const [a, setA] = useState(null);
    const nextRef = useRef(null);
    useEffect(() => {
      if (a != null && nextRef.current) nextRef.current.focus({ preventScroll: true });
    }, [a]);
    const pick = (j) => {
      setA(j);
      onAnswer(j === q.answer);
    };
    useEffect(() => {
      if (a != null) return;
      const f = (e) => {
        const j = +e.key - 1;
        if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest("input, textarea, select, dialog") && q.options[j] != null) pick(j);
      };
      window.addEventListener("keydown", f);
      return () => window.removeEventListener("keydown", f);
    });
    const combo = streakOf(res);
    return /* @__PURE__ */ React.createElement("div", { className: "eng-stack" }, /* @__PURE__ */ React.createElement("p", { className: "eng-mut" }, T("qOf", { i: i + 1, n }), meta && /* @__PURE__ */ React.createElement(React.Fragment, null, " \xB7 ", /* @__PURE__ */ React.createElement(C, null, meta))), /* @__PURE__ */ React.createElement(Ticks, { res, i, n }), /* @__PURE__ */ React.createElement("h2", { className: "eng-q", "data-i18n-skip": true }, q.q), /* @__PURE__ */ React.createElement("div", { className: "eng-ans", "data-i18n-skip": true }, q.options.map((o, j) => /* @__PURE__ */ React.createElement("button", { key: j, "data-k": "opt", "data-right": j === q.answer ? "1" : void 0, disabled: a != null, className: "btn eng-opt" + (a == null ? "" : j === q.answer ? " ok" : j === a ? " no" : ""), onClick: () => pick(j) }, /* @__PURE__ */ React.createElement("span", null, o), a != null && j === q.answer ? /* @__PURE__ */ React.createElement(Icon, { name: "check", label: T("rightMark") }) : j === a ? /* @__PURE__ */ React.createElement(Icon, { name: "x", label: T("wrongMark") }) : null))), /* @__PURE__ */ React.createElement("p", { role: "status", className: "eng-fb " + (a === q.answer ? "ok" : "no") }, a == null ? "" : a === q.answer ? /* @__PURE__ */ React.createElement(React.Fragment, null, T("right"), combo > 1 && /* @__PURE__ */ React.createElement("b", { className: "eng-combo" }, T("combo", { n: combo }))) : /* @__PURE__ */ React.createElement(React.Fragment, null, T("wrong", { a: "" }), /* @__PURE__ */ React.createElement(C, null, q.options[q.answer]))), a != null && /* @__PURE__ */ React.createElement("button", { ref: nextRef, className: "btn primary eng-act", "data-k": "qnext", onClick: onNext }, T(last ? "result" : "next")));
  }
  function Quiz({ idx, b, t }) {
    const qs = useMemo(() => t.quiz.map((q, i2) => ({ q, i: i2 })).filter((x) => x.q), [t]);
    const [i, setI] = useState(0), [res, setRes] = useState([]), score = res.filter(Boolean).length, [round, setRound] = useState(0);
    const key = TE.keyOf(idx, t.id);
    const answer = (ok) => {
      answerCard(key + ":" + qs[i].i, ok);
      setRes((r) => [...r, ok]);
      if (ok) addXp(100);
    };
    const next = () => {
      if (i + 1 >= qs.length && !t.sims.length) update("completed", (m) => ({ ...isMap(m) ? m : {}, [key]: true }));
      setI(i + 1);
      window.scrollTo(0, 0);
    };
    const L = TE.listOf(idx, b.id), nx = L[L.indexOf(t.id) + 1];
    return /* @__PURE__ */ React.createElement("div", { className: "eng-stack eng-narrow" }, /* @__PURE__ */ React.createElement(Back, { to: href(b.id, t.id) }, /* @__PURE__ */ React.createElement(C, null, t.title)), i < qs.length ? /* @__PURE__ */ React.createElement(Choice, { key: round + ":" + i, q: qs[i].q, i, n: qs.length, last: i + 1 >= qs.length, res, onAnswer: answer, onNext: next }) : /* @__PURE__ */ React.createElement("section", { className: "card eng-stack" }, /* @__PURE__ */ React.createElement("div", { className: "eng-end" }, /* @__PURE__ */ React.createElement("p", { className: "eng-score" }, score, "/", qs.length), !t.sims.length && /* @__PURE__ */ React.createElement(Stamp, { fresh: true })), /* @__PURE__ */ React.createElement(Ticks, { res, n: qs.length }), /* @__PURE__ */ React.createElement("h2", null, T(score === qs.length ? "allRight" : "missed")), /* @__PURE__ */ React.createElement("div", { className: "eng-acts" }, nx && /* @__PURE__ */ React.createElement("a", { className: "btn primary eng-act", "data-k": "nextTopic", href: href(b.id, nx) }, T("nextL", { t: "" }), /* @__PURE__ */ React.createElement(C, null, idx.topics[nx].t)), /* @__PURE__ */ React.createElement("button", { className: nx ? "btn eng-act" : "btn primary eng-act", "data-k": "retry", onClick: () => {
      setI(0);
      setRes([]);
      setRound(round + 1);
    } }, T("again")), /* @__PURE__ */ React.createElement("a", { className: "btn eng-act", href: href(b.id, t.id) }, T("back")))));
  }
  const SWIPE = 90;
  function SwipeCard({ onMark, onSide, children }) {
    const [x, setX] = useState(0), from = useRef(null);
    const end = (e) => {
      if (from.current == null) return;
      const dx = e.type === "pointercancel" ? 0 : e.clientX - from.current;
      from.current = null;
      setX(0);
      onSide(0);
      if (Math.abs(dx) >= SWIPE) onMark(dx > 0);
    };
    return /* @__PURE__ */ React.createElement(
      "div",
      {
        className: "card eng-swipe" + (x >= SWIPE ? " yes" : x <= -SWIPE ? " not" : ""),
        "data-k": "answer",
        "data-i18n-skip": true,
        style: x ? { transform: `translateX(${x}px) rotate(${x / 40}deg)`, transition: "none" } : void 0,
        onPointerDown: (e) => {
          if (e.pointerType === "mouse" && e.button) return;
          from.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        },
        onPointerMove: (e) => {
          if (from.current == null) return;
          const dx = e.clientX - from.current;
          setX(dx);
          onSide(Math.abs(dx) >= SWIPE ? Math.sign(dx) : 0);
        },
        onPointerUp: end,
        onPointerCancel: end
      },
      children
    );
  }
  function Review({ idx }) {
    const [keys] = useState(() => dueKeys(readMap("srs"), idx));
    const [s, retry] = useLoad(() => TE.questions(keys).then((m) => {
      if (keys.length && !Object.keys(m).length) throw Object.assign(new Error(), { code: "offline" });
      return keys.filter((k) => m[k]).map((k) => ({ k, ...m[k] }));
    }), []);
    const [i, setI] = useState(0), [open, setOpen] = useState(false), [side, setSide] = useState(0);
    const mark = (ok) => {
      answerCard(s.v[i].k, ok);
      if (ok) addXp(30);
      setOpen(false);
      setI(i + 1);
    };
    return /* @__PURE__ */ React.createElement(Gate, { s, retry }, (deck) => {
      if (i >= deck.length) return /* @__PURE__ */ React.createElement("div", { className: "empty" }, /* @__PURE__ */ React.createElement(Icon, { name: "circle-check" }), /* @__PURE__ */ React.createElement("p", { className: "empty-title" }, deck.length ? T("reviewed", { n: deck.length }) : T("noDue")), /* @__PURE__ */ React.createElement("a", { className: "btn eng-act", href: "#" }, T("goLearn")));
      const c = deck[i];
      return /* @__PURE__ */ React.createElement("div", { className: "eng-stack eng-narrow" }, /* @__PURE__ */ React.createElement("p", { className: "eng-mut" }, T("left", { n: deck.length - i }), " \xB7 ", /* @__PURE__ */ React.createElement(C, null, c.topic)), /* @__PURE__ */ React.createElement("h2", { className: "eng-q", "data-i18n-skip": true }, c.q), open ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(SwipeCard, { key: c.k, onMark: mark, onSide: setSide }, c.a), /* @__PURE__ */ React.createElement("div", { className: "eng-acts eng-two" }, /* @__PURE__ */ React.createElement("button", { className: "btn eng-act" + (side < 0 ? " on" : ""), "data-k": "notyet", onClick: () => mark(false) }, T("notYet")), /* @__PURE__ */ React.createElement("button", { className: "btn primary eng-act" + (side > 0 ? " lit" : ""), "data-k": "recalled", onClick: () => mark(true) }, T("recalled")))) : /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("button", { className: "btn primary eng-act", "data-k": "reveal", onClick: () => setOpen(true) }, T("reveal"))));
    });
  }
  function CalcQ({ sim, i, n, last, res, onAnswer, onNext }) {
    const [a, setA] = useState(null), box = useRef(null), nextRef = useRef(null), lang = OME_I18N.lang();
    useEffect(() => {
      window.ENG_WORK.mount(box.current, sim, calcText(), { one: true, onEnd: (ok) => {
        setA(ok);
        onAnswer(ok);
      } });
    }, [sim, lang]);
    useEffect(() => {
      if (a != null && nextRef.current) nextRef.current.focus({ preventScroll: true });
    }, [a]);
    return /* @__PURE__ */ React.createElement("div", { className: "eng-stack" }, /* @__PURE__ */ React.createElement("p", { className: "eng-mut" }, T("qOf", { i: i + 1, n })), /* @__PURE__ */ React.createElement(Ticks, { res, i, n }), /* @__PURE__ */ React.createElement("h2", { "data-i18n-skip": true }, sim.title), /* @__PURE__ */ React.createElement("div", { ref: box, "data-k": "calcq", "data-i18n-skip": true }), a != null && /* @__PURE__ */ React.createElement("button", { ref: nextRef, className: "btn primary eng-act", "data-k": "qnext", onClick: onNext }, T(last ? "result" : "next")));
  }
  function Exam({ idx, d }) {
    const doneIds = Object.keys(idx.topics).filter((id) => isDone(d, idx, id));
    const [scope, setScope] = useState(() => TE.branch(idx, d.last.b) ? d.last.b : idx.branches[1] ? idx.branches[1].id : idx.branches[0].id);
    const [run, setRun] = useState(null);
    const start = async (n) => {
      const ids = scope === "*" ? doneIds : TE.listOf(idx, scope);
      const keys = shuffled(ids.flatMap((id) => Array.from({ length: idx.topics[id].q }, (_, i) => TE.keyOf(idx, id) + ":" + i))).slice(0, n);
      setRun("load");
      try {
        const m = await TE.questions(keys), qs = keys.filter((k) => m[k]).map((k) => ({ k, ...m[k] }));
        setRun(qs.length ? { qs, i: 0, score: 0, res: [], at: Date.now() } : "err");
      } catch (e) {
        setRun("err");
      }
    };
    const startCalc = async (n) => {
      setRun("load");
      try {
        const E = await loadSims(), pool = shuffled([...new Set((scope === "*" ? doneIds : TE.listOf(idx, scope)).flatMap((id) => E.forTopic(id)))].filter(window.ENG_WORK.can));
        setRun(pool.length ? { calc: true, qs: Array.from({ length: n }, (_, i) => pool[i % pool.length]), i: 0, score: 0, res: [], at: Date.now() } : "none");
      } catch (e) {
        setRun("err");
      }
    };
    const answer = (ok) => {
      if (!run.calc) answerCard(run.qs[run.i].k, ok);
      if (ok) addXp(20);
      setRun((r) => ({ ...r, score: r.score + (ok ? 1 : 0), res: [...r.res, ok] }));
    };
    const next = () => {
      if (run.i + 1 >= run.qs.length) update("exams", (a) => [{ date: (/* @__PURE__ */ new Date()).toISOString(), score: run.score, total: run.qs.length, sec: Math.round((Date.now() - run.at) / 1e3) }, ...Array.isArray(a) ? a : []].slice(0, 50));
      setRun({ ...run, i: run.i + 1 });
      window.scrollTo(0, 0);
    };
    if (run && run.qs) {
      const end = run.i >= run.qs.length;
      return /* @__PURE__ */ React.createElement("div", { className: "eng-stack eng-narrow" }, end ? /* @__PURE__ */ React.createElement("section", { className: "card eng-stack" }, /* @__PURE__ */ React.createElement("p", { className: "eng-score" }, run.score, "/", run.qs.length), /* @__PURE__ */ React.createElement(Ticks, { res: run.res, n: run.qs.length }), (run.score === run.qs.length || !run.calc) && /* @__PURE__ */ React.createElement("h2", null, T(run.score === run.qs.length ? "allRight" : "missed")), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("button", { className: "btn primary eng-act", "data-k": "examAgain", onClick: () => setRun(null) }, T("examAgain")))) : /* @__PURE__ */ React.createElement(React.Fragment, null, run.calc ? /* @__PURE__ */ React.createElement(CalcQ, { key: run.i, sim: run.qs[run.i], i: run.i, n: run.qs.length, last: run.i + 1 >= run.qs.length, res: run.res, onAnswer: answer, onNext: next }) : /* @__PURE__ */ React.createElement(Choice, { key: run.i, q: run.qs[run.i], i: run.i, n: run.qs.length, last: run.i + 1 >= run.qs.length, res: run.res, onAnswer: answer, onNext: next, meta: run.qs[run.i].topic }), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("button", { className: "btn ghost eng-act", style: { marginLeft: -14 }, "data-k": "quit", onClick: () => setRun(null) }, T("quit")))));
    }
    return /* @__PURE__ */ React.createElement("div", { className: "eng-stack wide eng-narrow" }, /* @__PURE__ */ React.createElement("section", { className: "card eng-stack" }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", { htmlFor: "engScope" }, T("scope")), /* @__PURE__ */ React.createElement("select", { id: "engScope", className: "select", value: scope, onChange: (e) => setScope(e.target.value) }, doneIds.length > 0 && /* @__PURE__ */ React.createElement("option", { value: "*" }, T("scopeDone")), idx.groups.map((g) => /* @__PURE__ */ React.createElement("optgroup", { key: g.th, label: g.th }, g.ids.map((id) => /* @__PURE__ */ React.createElement("option", { key: id, value: id }, TE.branch(idx, id).th)))))), /* @__PURE__ */ React.createElement("div", { className: "eng-acts" }, /* @__PURE__ */ React.createElement("button", { className: "btn primary eng-act", "data-k": "startCalc", disabled: run === "load", onClick: () => startCalc(5) }, T("calcN", { n: 5 })), /* @__PURE__ */ React.createElement("button", { className: "btn eng-act", "data-k": "start10", disabled: run === "load", onClick: () => start(10) }, T("pickN", { n: 10 })), /* @__PURE__ */ React.createElement("button", { className: "btn eng-act", "data-k": "start20", disabled: run === "load", onClick: () => start(20) }, T("pickN", { n: 20 }))), (run === "err" || run === "none") && /* @__PURE__ */ React.createElement("p", { className: "eng-fb no", role: "alert" }, T(run === "err" ? "offline" : "noCalc"))), d.exams.length > 0 && /* @__PURE__ */ React.createElement("section", null, /* @__PURE__ */ React.createElement("h2", { style: { marginBottom: 8 } }, T("recent")), /* @__PURE__ */ React.createElement("div", { className: "card eng-list" }, d.exams.slice(0, 5).map((e) => /* @__PURE__ */ React.createElement("div", { key: e.date, className: "list-row" }, /* @__PURE__ */ React.createElement("span", { className: "grow" }, OME_I18N.date(e.date, { dateStyle: "medium" })), /* @__PURE__ */ React.createElement("span", { className: "end eng-num" }, T("mins", { m: Math.max(1, Math.round((e.sec || 0) / 60)) })), /* @__PURE__ */ React.createElement("b", { className: "eng-num" }, e.score, "/", e.total))))));
  }
  function Notes({ idx, d }) {
    const [q, setQ] = useState("");
    const all = Object.keys(d.notes).filter((k) => d.notes[k] && String(d.notes[k].text || "").trim()).map((k) => {
      const t = idx && idx.topics[k.slice(k.indexOf(":") + 1)];
      return { k, t, title: t ? t.t : k.slice(k.indexOf(":") + 1), text: String(d.notes[k].text), at: d.notes[k].updatedAt || 0 };
    }).sort((a, b) => b.at - a.at);
    const f = q.trim().toLowerCase(), L = f ? all.filter((n) => (n.title + " " + n.text).toLowerCase().includes(f)) : all;
    if (!all.length) return /* @__PURE__ */ React.createElement("div", { className: "empty" }, /* @__PURE__ */ React.createElement(Icon, { name: "notebook-pen" }), /* @__PURE__ */ React.createElement("p", null, T("noNotes")), /* @__PURE__ */ React.createElement("a", { className: "btn eng-act", href: "#" }, T("goLearn")));
    return /* @__PURE__ */ React.createElement("div", { className: "eng-stack eng-narrow" }, /* @__PURE__ */ React.createElement("input", { className: "input", type: "search", "data-k": "notesQuery", value: q, onChange: (e) => setQ(e.target.value), placeholder: T("searchNotes"), "aria-label": T("searchNotes") }), L.length ? L.map((n) => /* @__PURE__ */ React.createElement("article", { key: n.k, className: "card", "data-k": "noteRow" }, /* @__PURE__ */ React.createElement("h2", { "data-i18n-skip": true, style: { marginBottom: 8 } }, n.t ? /* @__PURE__ */ React.createElement("a", { href: href(n.t.k, n.t.id) }, n.title) : n.title), /* @__PURE__ */ React.createElement("div", { className: "eng-md", style: { fontSize: "var(--ome-fs-base)" }, "data-i18n-skip": true, dangerouslySetInnerHTML: { __html: mdToHtml(n.text) } }))) : /* @__PURE__ */ React.createElement("p", { className: "eng-mut", role: "status" }, T("noMatch")));
  }
  function App() {
    const r = useRoute(), d = useData();
    const [, setLang] = useState(OME_I18N.lang());
    useEffect(() => OME_LANG.onChange((l) => setLang(l)), []);
    const [s, retry, setIdx] = useLoad(() => TE.index(), []);
    const idx = s.st === "ok" ? s.v : null;
    const b = idx && r.b ? TE.branch(idx, r.b) : null;
    const tid = b && idx.topics[r.t] ? r.t : "", packId = tid && idx.topics[tid].k;
    const [p, pRetry] = useLoad(() => packId ? TE.pack(packId) : Promise.resolve(null), [packId, idx]);
    const name = tid ? idx.topics[tid].t : b ? b.th : T("title");
    useEffect(() => {
      document.title = name + " | Tanot";
    });
    const due = idx ? dueKeys(d.srs, idx).length : 0;
    if (b && tid) return /* @__PURE__ */ React.createElement(Gate, { s: p.st === "ok" && !p.v ? { st: "load" } : p, retry: pRetry }, (pk) => {
      const t = pk.topics[tid];
      if (!t) return /* @__PURE__ */ React.createElement(Gate, { s: { st: p.st === "ok" && pk.id !== packId ? "load" : "err", code: "bad" }, retry: pRetry });
      return r.v === "quiz" ? /* @__PURE__ */ React.createElement(Quiz, { key: tid, idx, b, t }) : /* @__PURE__ */ React.createElement(Topic, { key: tid, idx, d, b, t, v: r.v });
    });
    if (b) return /* @__PURE__ */ React.createElement(Branch, { key: b.id, idx, d, b });
    const view = ["review", "exam", "notes"].includes(r.v) ? r.v : "";
    const tab = (v, label, n) => /* @__PURE__ */ React.createElement("a", { key: v, "data-k": "tab-" + (v || "learn"), className: "tab" + (view === v ? " on" : ""), style: { display: "inline-flex", alignItems: "center", gap: 8, textDecoration: "none", color: view === v ? "var(--ome-text-1)" : "var(--ome-text-2)" }, "aria-current": view === v ? "page" : void 0, href: v ? href("", "", v) : "#" }, T(label), n > 0 && /* @__PURE__ */ React.createElement("span", { className: "badge accent" }, n));
    return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "page-head" }, /* @__PURE__ */ React.createElement("h1", null, T("title"))), /* @__PURE__ */ React.createElement("nav", { className: "tabs", "aria-label": T("navAria") }, tab("", "tabLearn"), tab("review", "tabReview", due), tab("exam", "tabExam"), tab("notes", "tabNotes")), view === "notes" ? /* @__PURE__ */ React.createElement(Notes, { idx, d }) : /* @__PURE__ */ React.createElement(Gate, { s, retry, onUpload: setIdx }, (ix) => view === "review" ? /* @__PURE__ */ React.createElement(Review, { key: view, idx: ix }) : view === "exam" ? /* @__PURE__ */ React.createElement(Exam, { idx: ix, d }) : /* @__PURE__ */ React.createElement(Home, { idx: ix, d, setIdx })));
  }
  ReactDOM.createRoot(document.getElementById("root")).render(/* @__PURE__ */ React.createElement(App, null));
})();
