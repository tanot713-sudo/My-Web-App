// sport-bots.js — บอทเล่นเกมกีฬาแบบเร่งเวลาในเบราว์เซอร์ (ใช้โดย sports.spec.js) · เล่นผ่านเมธอดอินพุตเดียวกับที่ปุ่ม/การปัดเรียก
module.exports = async function play([sport, level, limit]) {
  const M = await import('/sport-3d.js'), K = await import('/sport-play.js'), log = []; await M.bodyReady(sport === 'dance' ? ['m', 'f'].map((g) => M.kitOf(sport, 'a', 0, g).wear) : [M.kitOf(sport, 'a').wear]);
  const stage = window.__st || (window.__st = new M.Stage(document.getElementById('c'))); let ended = null;
  const G = await K.createGame(stage, document.getElementById('r'), sport, { lang: 'en', level, sound() {}, end(r) { ended = r; } }), R = Math.random, call = G.call.bind(G);
  G.call = (th, en, k, d) => { log.push(en); call(th, en, k, d); };
  const bots = {
    football() { if (G.ph === 'aim' && G.pow == null) { G.aim = { x: (R() < .5 ? -1 : 1) * 2.6, y: 1 }; G.pow = 0; } else if (G.ph === 'aim' && G.val() > .6 && G.val() < .7) G.release(); if (!G.me && G.ph === 'fly' && !G.dive && G.t - G.fl.t0 > .28) G.jump(G.shot.x, G.shot.y); },
    basketball() {
      if (G.ph === 'live' && G.off === G.me) { const z = G.me.z; G.stick.x = Math.sin(G.t * 2.2) * .9; G.stick.y = z > -7 ? -.6 : .3; if (!G.sh && (G.gap() > 1.35 || G.clock < 8) && z < -6) G.press('shoot', true); else if (G.sh && G.t - G.sh.t0 > .6) G.press('shoot', false); } else if (G.ph === 'live') { const a = G.ai, c = (v) => Math.max(-1, Math.min(1, v * 2)); G.stick.x = c(a.x * .8 - G.me.x); G.stick.y = c(a.z - 1.1 - G.me.z); if (G.sh && G.t - G.sh.t0 > .5) G.press('block', true); }
      else if (G.ph === 'loose') { G.stick.x = G.ball.position.x - G.me.x; G.stick.y = G.ball.position.z - G.me.z; } else if (G.ph === 'ft' && G.off === G.me) { if (G.fp == null) G.press('shoot', true); else if (G.t - G.fp > .6) G.press('shoot', false); }
    },
    volleyball() { if (G.ph === 'serve' && G.r.server === 0 && !G.sv.goal) { if (!G.tossT) G.tap(); else if (G.t - G.tossT > .7) { G.ts = G.t; G.swipe(R() * .4 - .2, -.3); } } const f = G.f; if (G.ph === 'play' && f && f.to === 0 && !f.sw && !f.used && f.cp && G.t > f.ct - .03 && !(f.out && G.n === 0)) { G.ts = G.t; G.swipe(R() * .5 - .25, -.32); } },
    tennis() { // กดค้างเล็งห่างคู่แข่ง · สลับลูกทั้งสามแบบ
      if (G.ph === 'serve' && G.srv === G.me && !G.toss && !G.go && !G.me.goal) { if (!G.hold) G.press('T', true); else if (G.t - G.ht > .7) G.press(G.hold, false); return; }
      if (!G.coming()) { G.stick.x = Math.max(-1, Math.min(1, -G.me.x * .4)); G.stick.y = Math.max(-1, Math.min(1, 12 - G.me.z)); return; } const c = G.meet(G.sh); if (!c) return; const dx = c.x - G.me.x, dz = c.z - G.me.z, d = Math.hypot(dx, dz);
      if (!G.hold) { G.stick.x = dx / Math.max(1, d); G.stick.y = dz / Math.max(1, d); if (d < 1.2) G.press(G.hits % 7 === 5 ? 'O' : G.hits % 5 === 3 ? 'S' : 'T', true); } else if (G.held()) { G.stick.x = G.ai.x > 0 ? -.62 : .62; G.stick.y = -.1; }
    },
    rally() { if (G.duel && G.full(0) && !G.duel.arm) G.press('power', true); if (G.ph === 'serve' && G.srv === G.me && !G.me.goal) { G.ts = G.t; G.swipe(0, -.33); } const s = G.sh; if (G.ph === 'play' && s && s.by === G.ai && s.c && !s.sw && !s.out && G.t > s.c.t - .04) { G.ts = G.t; G.swipe((R() - .5) * .45, R() < .15 ? .3 : -.33); } },
    strike() { if (G.ph === 'count' && G.cn === G.me && R() < .12) G.press('x', true); if (G.ph === 'fight') { G.press('guard', !!G.tl); G.press('fw', G.gap() > 1.05); if (G.duel && G.full(0) && !G.tl && R() < .1) G.press('power', true); if (!G.tl && R() < .03) G.press(G.mv[Math.floor(R() * G.mv.length)][0], true); } },
    swimming() { const s = G.me; if (s.ph === 'set' && G.ph === 'race' && G.time > .28) G.press('go', true); else if (s.ph === 'under' && s.d > 12) G.press('up', true); else if (s.ph === 'swim' && G.bt > .9) G.press(G.side ? 'R' : 'L', true); },
    athletics() { if (G.ph === 'ready') G.press('go', true); else if (G.ph === 'run') { if (G.me.z < .32 + G.v * .02 + (R() < .1 ? -.3 : 0)) G.press('jump', true); else if (G.bt > .9) G.press(G.side ? 'R' : 'L', true); } else if (G.ph === 'hold' && G.t - G.tk > .33) G.press('jump', false); },
    cycling() { const w = G.R.filter((r) => r !== G.me && r.m.z < G.me.m.z - 1.8).sort((a, b) => b.m.z - a.m.z)[0], left = G.me.m.z + 300; G.stick.x = left < 130 ? (G.me.m.x < 2.4 ? 1 : 0) : w ? Math.max(-1, Math.min(1, (w.m.x - G.me.m.x) * 3)) : 0; G.press('go', left < 125); },
    golf() { if (G.ph !== 'aim') return; const [a, b] = G.win(); if (G.pow == null) { if (G.h.water && G.lie === 'tee') G.dir = G.base; G.press('hit', true); } else if (G.val() > (a + b) / 2 - .01 && G.val() < b) G.press('hit', false); },
    shooting() { if (G.ph !== 'aim') return; const w = G.sway(); G.a.x -= G.a.x * .1; G.a.y -= G.a.y * .1; if (!G.hd) G.press('hold', true); else if (G.held > 1.7 && Math.hypot(G.a.x + w.x, G.a.y + w.y) < .8) G.press('hold', false); },
    weightlifting() { if (G.ph === 'pick' && G.clk < 58) G.press('go', true); else if (G.ph === 'time' && Math.abs(G.val() - .62) < .03) G.press('x', true); else if (G.ph === 'hold' && G.sig) G.press('x', true); },
    gymnastics() { if (G.ph === 'pick') G.press('v' + (level > 1 ? 1 : 0), true); else if (G.ph === 'run' && G.me.z < 1.85) G.press('go', true); else if (G.ph === 'pre' && G.u() > .9) G.press('go', true); else if (G.ph === 'post') { if (G.arr.length) { if (G.t - G.nxA > .2) G.answer(G.arr[0]); } else if (!G.ld && G.u() > .97) G.press('go', true); } },
    dance() { if (G.ev && G.t > G.ev.at - .02) { G.sw = G.t; G.ans(R() < .93 ? G.ev.dir : 'x'); } },
    baseball() { if (G.up) { if (G.ph === 'fly' && !G.sw && G.inZone() && G.t > G.fl.t0 + G.fl.T - .16 + (R() - .5) * .05) G.press('swing', true); } else if (G.ph === 'set' && R() < .05) { G.am = { x: (R() - .5) * .5, y: .55 + R() * .5 }; G.press(['fast', 'curve', 'change'][Math.floor(R() * 3)], true); } },
    grapple() { const e = G.ev; if (e && G.t - e.t0 > e.win * (e.dir === 'tap' ? .78 : .4)) G.answer(R() < .9 ? e.dir : 'x'); if (sport === 'bjj' && G.pos === 'mount' && R() < .004) G.press('sub', true); }
  };
  const bot = bots[sport] || ({ boxing: 1, 'muay-thai': 1, taekwondo: 1 }[sport] ? bots.strike : { judo: 1, bjj: 1, wrestling: 1 }[sport] ? bots.grapple : bots.rally);
  for (let i = 0; i < limit * 60 && !ended; i++) { G.frame(1 / 60); if (!G.done) bot(); if (![G.stage.pos.x, G.stage.pos.y, G.stage.pos.z].every(Number.isFinite) || G.men.some((m) => !Number.isFinite(m.x + m.z + m.yaw + m.air))) throw new Error('NaN at ' + G.t); }
  stage.draw(); const out = { ended, t: Math.round(G.t), log, stat: G.stat, score: document.querySelector('.pl-score').innerText }; G.dispose(); return out;
};
