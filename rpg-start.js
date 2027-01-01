/* rpg-start.js — หน้าเริ่มของเกม Himavanta (rpg.html): เลือกเล่นต่อ/สร้างตัวใหม่ · นำเข้า/ส่งออก/กู้เซฟ · โหลดเกม (Phaser + rpg-main.js)
   เกมหนักโหลดเมื่อกด "เล่น" เท่านั้น · โหมดเต็มจอ = body.rpg-playing (ซ่อนแถบของ shell) */
(function (root) {
  "use strict";
  const S = root.RpgSave, RT = root.RpgText.T;
  const CLS = (id) => (root.RpgContent.DATA.cls[id] || {})[root.RpgContent.lang()] || ""; // ชื่ออาชีพตามภาษาตอนวาด
  const GAME_SCRIPTS = ["vendor/phaser/phaser.min.js", "rpg-core.js", "rpg-skills.js", "rpg-story.js", "rpg-quests.js", "rpg-art.js", "rpg-window.js", "rpg-novel.js", "rpg-titles.js", "rpg-ui.js", "rpg-vault.js", "rpg-yant.js",
    "rpg-path.js", "rpg-scroll.js", "rpg-school.js", "rpg-palette.js", "rpg-sprites.js", "rpg-fx.js", "rpg-sfx.js", "rpg-land.js", "rpg-ground.js", "rpg-town.js", "rpg-hud.js", "rpg-panel.js", "rpg-map.js", "rpg-main.js"];

  root.TANOT_NO_RELOAD_BAR = true; // หน้านี้จัดการ "มีเซฟใหม่จากเครื่องอื่น" เอง
  root.OME_PAGE_LIVE_LANG = true;

  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, cls, fn) => { const b = el("button", "btn" + (cls ? " " + cls : ""), label); b.type = "button"; b.addEventListener("click", fn); return b; };
  const toast = (m, kind) => { if (root.tanotToast) root.tanotToast(m, kind); };
  const num = (n) => root.OME_I18N.number(n);

  let state = { playing: false, loading: false, creating: false, tools: false, cls: "knight", name: "" };

  function fmtPlayed(ms) { const m = Math.floor(ms / 60000); return m < 60 ? RT("st.minutes", { n: num(m) }) : RT("st.hours", { h: num(Math.floor(m / 60)), m: num(m % 60) }); }

  function render() {
    if (state.playing) return;
    const host = $("rpg-start"); host.textContent = "";
    const loaded = S.load();
    const save = loaded.save;
    host.appendChild(topBar());
    const h1 = el("h1", "rt-logo"), logo = el("img", "g-logo"); logo.src = "assets/rpg/title/logo.svg"; logo.alt = "Himavanta"; logo.width = 760; logo.height = 140; h1.appendChild(logo); host.appendChild(h1);
    if (loaded.recovered) { const c = el("div", "callout warn", RT("st.recovered")); c.setAttribute("role", "status"); host.appendChild(c); }
    else if (!save && loaded.error) { const c = el("div", "callout err", RT(["newer", "migrate"].includes(loaded.error) ? "st.err." + loaded.error : "st.loadBroken")); c.setAttribute("role", "status"); host.appendChild(c); }
    if (loaded.error === "newer") return; // ห้ามเล่น/สร้างทับเซฟของเกมรุ่นใหม่กว่า — โหลดหน้าใหม่ให้ได้โค้ดล่าสุด
    if (loaded.error === "migrate") { host.appendChild(btn(RT("st.export"), "primary", () => download(root.localStorage.getItem(S.KEY_SAVE)))); return; } // แปลงรุ่นไม่ได้: ไม่มีทางเขียนทับ ให้เก็บไฟล์เดิมไว้ก่อน
    const body = el("div", "rt-body"); host.appendChild(body);
    body.appendChild(save && !state.creating ? home(save) : createView(!!save));
  }
  // วาดใหม่แล้วคืนโฟกัสให้ปุ่มที่เกี่ยวข้อง (คีย์บอร์ดไม่หลุดไปต้นหน้า)
  function redraw(focusSel) { render(); const f = focusSel && $("rpg-start").querySelector(focusSel); if (f) f.focus({ preventScroll: true }); }

  function topBar() {
    const bar = el("div", "rt-top");
    const back = el("a", "btn", RT("st.games")); back.href = "games.html"; bar.appendChild(back);
    const en = root.OME_LANG.get() === "en";
    const lang = btn(en ? "ไทย" : "English", "", () => { root.OME_LANG.set(en ? "th" : "en"); $("rpg-lang").focus({ preventScroll: true }); }); lang.id = "rpg-lang"; lang.lang = en ? "th" : "en"; lang.setAttribute("data-i18n-skip", ""); bar.appendChild(lang);
    return bar;
  }
  function sprite(cls) { const s = el("span", "hero-sprite"); s.style.backgroundImage = "url(assets/rpg/sprites/title/" + cls + ".webp)"; return s; }
  function savesButton() {
    const b = btn(RT("st.saves"), "", () => { state.tools = !state.tools; redraw("#rpg-saves"); });
    b.id = "rpg-saves"; b.setAttribute("aria-expanded", String(state.tools)); return b;
  }

  function home(save) {
    const box = el("div", "rt-home"), menu = el("div", "rt-menu"), me = el("div", "rt-me");
    menu.appendChild(btn(RT("st.continue"), "primary lg", play));
    menu.appendChild(btn(RT("st.newChar"), "", () => { state.creating = true; state.tools = false; redraw('.rt-pick[aria-pressed="true"]'); }));
    menu.appendChild(savesButton());
    if (state.tools) menu.appendChild(saveTools(save));
    [...menu.children].forEach((n, i) => n.style.setProperty("--i", i));
    me.appendChild(sprite(S.summary(save).classId)); me.appendChild(el("span", "rt-ring"));
    box.appendChild(menu); box.appendChild(me); box.appendChild(saveCard(save));
    return box;
  }

  function row(k, v, skip) {
    const a = el("div", "k", k), b = el("div", "v num", v); if (skip) b.setAttribute("data-i18n-skip", "");
    return [a, b];
  }

  function saveCard(save) {
    const s = S.summary(save);
    const card = el("section", "card");
    const h = el("div", "card-head"); const h2 = el("h2", null, s.name || CLS(s.classId)); h2.setAttribute("data-i18n-skip", ""); h.appendChild(h2); card.appendChild(h);
    const c = save.char, worn = Array.isArray(c.titles) && c.titles.includes(c.title) && root.RpgContent.DATA.title[c.title];
    if (worn) { const t = el("span", "rt-worn", root.RpgContent.label(worn.name)); t.setAttribute("data-i18n-skip", ""); h.appendChild(t); }
    const kv = el("div", "kv");
    [row(RT("st.class"), CLS(s.classId), true), row(RT("st.level"), num(s.level)), row(RT("st.gold"), num(s.gold)), row(RT("st.items"), num(s.items)),
      row(RT("st.played"), fmtPlayed(s.playMs)), row(RT("st.savedAt"), s.savedAt ? root.OME_I18N.date(s.savedAt, { dateStyle: "medium", timeStyle: "short" }) : "—")]
      .forEach(([k, v]) => { kv.appendChild(k); kv.appendChild(v); });
    card.appendChild(kv);
    return card;
  }

  function createView(hasSave) {
    const box = el("div", "rt-new");
    box.appendChild(el("h2", null, RT("st.newChar")));
    const fs = el("div", "rt-roster"); fs.setAttribute("role", "group"); fs.setAttribute("aria-label", RT("st.class"));
    const pick = (b, id) => {
      state.cls = id;
      fs.querySelectorAll(".rt-pick").forEach((x) => { const on = x === b; x.setAttribute("aria-pressed", String(on)); x.firstChild.classList.toggle("hit", on); });
    };
    S.CLASSES.forEach((id, i) => {
      const b = el("button", "tile rt-pick"); b.type = "button"; b.style.setProperty("--i", i); b.setAttribute("aria-pressed", String(state.cls === id));
      const name = el("b", null, CLS(id)); name.setAttribute("data-i18n-skip", "");
      b.appendChild(sprite(id)); b.appendChild(el("span", "rt-ring")); b.appendChild(name);
      b.addEventListener("click", () => pick(b, id));
      fs.appendChild(b);
    });
    fs.addEventListener("keydown", (e) => { // ลูกศรซ้าย/ขวาเลือกอาชีพ
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!step) return;
      const all = [...fs.querySelectorAll(".rt-pick")], at = all.indexOf(document.activeElement); if (at < 0) return;
      e.preventDefault(); const to = all[(at + step + all.length) % all.length]; to.focus(); to.click();
    });
    box.appendChild(fs);
    const form = el("form", "card rpg-form"); form.style.setProperty("--i", 4);
    const field = el("div", "field"); const lab = el("label", null, RT("st.name")); lab.htmlFor = "rpg-name";
    const inp = el("input", "input"); inp.id = "rpg-name"; inp.type = "text"; inp.maxLength = 12; inp.autocomplete = "off"; inp.value = state.name; inp.setAttribute("enterkeyhint", "go");
    inp.addEventListener("input", () => { state.name = inp.value; });
    field.appendChild(lab); field.appendChild(inp); form.appendChild(field);
    const go = el("button", "btn primary", RT("st.create")); go.type = "submit"; form.appendChild(go);
    form.appendChild(hasSave ? btn(RT("st.cancel"), "", () => { state.creating = false; redraw(".rt-menu .btn"); }) : savesButton());
    form.addEventListener("submit", (e) => { e.preventDefault(); createChar(hasSave); });
    box.appendChild(form);
    if (!hasSave && state.tools) box.appendChild(saveTools(null));
    return box;
  }

  async function createChar(hasSave) {
    if (hasSave && root.tanotConfirm && !(await root.tanotConfirm(RT("st.newConfirm"), { danger: true, okLabel: RT("st.newChar") }))) return;
    const char = { classId: state.cls, name: S.cleanName(state.name) };
    const r = S.startNew(null, S.fromRuntime(char, {}));
    if (!r.ok) { toast(RT("st.saveFail"), "err"); return; }
    state.creating = false; state.name = "";
    play();
  }

  function saveTools(save) {
    const bar = el("div", "rpg-tools");
    const file = el("input"); file.type = "file"; file.accept = "application/json,.json"; file.id = "rpg-file"; file.hidden = true;
    file.addEventListener("change", () => { const f = file.files && file.files[0]; file.value = ""; if (f) importFile(f); });
    bar.appendChild(file);
    bar.appendChild(btn(RT("st.import"), "", () => file.click()));
    if (save) bar.appendChild(btn(RT("st.export"), "", () => exportSave(save)));
    const bk = S.readBackup(root.localStorage);
    if (bk.before.length) bar.appendChild(btn(RT("st.restore"), "", () => restore(bk.before[0])));
    bk.pre.slice().reverse().forEach((e) => bar.appendChild(btn(RT("st.restorePre", { date: root.OME_I18N.date(e.at) }), "", () => restore(e))));
    return bar;
  }

  async function importFile(f) {
    if (f.size > 1024 * 1024) { toast(RT("st.err.size"), "err"); return; }
    let text = ""; try { text = await f.text(); } catch (e) { toast(RT("st.err.format"), "err"); return; }
    const r = S.parseImport(text);
    if (!r.ok) { toast(RT("st.err." + r.error), "err"); return; }
    const m = r.summary;
    const msg = RT("st.importConfirm", { name: m.name || CLS(m.classId), cls: CLS(m.classId), level: num(m.level), gold: num(m.gold), items: num(m.items) });
    if (root.tanotConfirm && !(await root.tanotConfirm(msg, { okLabel: RT("st.import") }))) return;
    const w = S.applyImport(null, r.save);
    if (!w.ok) { toast(RT("st.saveFail"), "err"); return; }
    state.creating = false; render(); toast(RT("st.importOk"), "ok");
  }

  const exportSave = (save) => download(S.exportText(save));
  function download(text) {
    const d = new Date(), p = (n) => String(n).padStart(2, "0");
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = el("a"); a.href = url; a.download = "himavanta-save-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + ".json";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function restore(before) {
    const n = S.normalize(before.save); if (!n.ok) { toast(RT("st.err." + n.error), "err"); return; }
    const m = S.summary(n.save);
    const msg = RT("st.restoreConfirm", { name: m.name || CLS(m.classId), level: num(m.level), gold: num(m.gold) });
    if (root.tanotConfirm && !(await root.tanotConfirm(msg, { okLabel: RT("st.restore") }))) return;
    const w = S.applyImport(null, n.save); // สำรองตัวปัจจุบันก่อนทับเหมือนนำเข้า
    if (!w.ok) { toast(RT("st.saveFail"), "err"); return; }
    render(); toast(RT("st.importOk"), "ok");
  }

  /* ── เข้าเกม ── */
  const loadScript = (src) => new Promise((ok, fail) => {
    const s = document.createElement("script"); s.src = src; s.async = false;
    s.onload = ok; s.onerror = () => { s.remove(); fail(new Error("load " + src)); };
    document.body.appendChild(s);
  });
  async function play() {
    if (state.playing) return;
    state.playing = true;
    document.body.classList.add("rpg-playing", "rpg-booting");
    $("rpg-start").hidden = true; $("rpg-stage").hidden = false; $("rpg-loading").hidden = false;
    try {
      for (const src of GAME_SCRIPTS) await loadScript(src);
      // สคริปต์ครบแล้ว Phaser ยังโหลดภาพอีกหลาย MB: รอเฟรมแรกของเกมก่อนเอาตัวโหลดออกและโชว์ HUD
      const booted = setInterval(() => {
        if (!root.__updStarted) return;
        clearInterval(booted); $("rpg-loading").hidden = true; document.body.classList.remove("rpg-booting");
      }, 100);
    } catch (e) {
      console.warn(e);
      state.playing = false;
      document.body.classList.remove("rpg-playing", "rpg-booting");
      $("rpg-start").hidden = false; $("rpg-stage").hidden = true; $("rpg-loading").hidden = true;
      toast(RT("st.loadError"), "err");
      render();
    }
  }
  function exit() {
    try { if (root.RpgGame) root.RpgGame.flush(); } finally { root.location.reload(); }
  }
  root.RpgStart = { render, play, exit };

  function init() {
    $("rpg-exit").addEventListener("click", exit);
    root.GameScene(document.body, $("rpg-scene"), [$("rpg-scene")]);
    $("rpg-start").classList.add("rt-in"); render();
    setTimeout(() => $("rpg-start").classList.remove("rt-in"), 1600);
    root.OME_LANG.onChange(() => {
      $("rpg-exit").textContent = RT("st.exit");
      // ข้อความในเกม (canvas + หน้าต่าง) ตั้งค่าตอนโหลด จึงบันทึกแล้วเปิดหน้าเกมใหม่เป็นภาษาใหม่
      if (state.playing) exit(); else render();
    });
    $("rpg-exit").textContent = RT("st.exit");
    if (root.TanotData) root.TanotData.onChange((keys) => {
      if (keys.indexOf(S.KEY_SAVE) === -1) return;
      if (state.playing) { if (root.RpgGame) root.RpgGame.remoteSave(); }
      else render();
    });
  }
  init();
})(window);
