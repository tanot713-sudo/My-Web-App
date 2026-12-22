/* rpg-start.js — หน้าเริ่มของเกม Himavanta (rpg.html): เลือกเล่นต่อ/สร้างตัวใหม่ · นำเข้า/ส่งออก/กู้เซฟ · โหลดเกม (Phaser + rpg-main.js)
   เกมหนักโหลดเมื่อกด "เล่น" เท่านั้น · โหมดเต็มจอ = body.rpg-playing (ซ่อนแถบของ shell) */
(function (root) {
  "use strict";
  const S = root.RpgSave, RT = root.RpgText.T;
  const CLS = root.RpgContent.DATA.cls;
  const GAME_SCRIPTS = ["vendor/phaser/phaser.min.js", "rpg-core.js", "rpg-story.js", "rpg-art.js", "rpg-ui.js", "rpg-yant.js",
    "rpg-path.js", "rpg-scroll.js", "rpg-school.js", "rpg-palette.js", "rpg-sprites.js", "rpg-main.js"];

  root.TANOT_NO_RELOAD_BAR = true; // หน้านี้จัดการ "มีเซฟใหม่จากเครื่องอื่น" เอง
  root.OME_PAGE_LIVE_LANG = true;

  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, cls, fn) => { const b = el("button", "btn" + (cls ? " " + cls : ""), label); b.type = "button"; b.addEventListener("click", fn); return b; };
  const toast = (m, kind) => { if (root.tanotToast) root.tanotToast(m, kind); };
  const num = (n) => root.OME_I18N.number(n);

  let state = { playing: false, loading: false, creating: false, cls: "knight", name: "" };

  function fmtPlayed(ms) { const m = Math.floor(ms / 60000); return m < 60 ? RT("st.minutes", { n: num(m) }) : RT("st.hours", { h: num(Math.floor(m / 60)), m: num(m % 60) }); }

  function render() {
    if (state.playing) return;
    const host = $("rpg-start"); host.textContent = "";
    const loaded = S.load();
    const save = loaded.save;
    const head = el("div", "page-head"); const h1 = el("h1", null, "Himavanta"); h1.setAttribute("data-i18n-skip", ""); head.appendChild(h1); host.appendChild(head);
    if (loaded.recovered) { const c = el("div", "callout warn", RT("st.recovered")); c.setAttribute("role", "status"); host.appendChild(c); }
    else if (!save && loaded.error) { const c = el("div", "callout err", RT(loaded.error === "newer" ? "st.err.newer" : "st.loadBroken")); c.setAttribute("role", "status"); host.appendChild(c); }
    if (loaded.error === "newer") return; // ห้ามเล่น/สร้างทับเซฟของเกมรุ่นใหม่กว่า — โหลดหน้าใหม่ให้ได้โค้ดล่าสุด
    if (save && !state.creating) host.appendChild(continueCard(save));
    else host.appendChild(createCard(!!save));
    host.appendChild(saveTools(save));
  }

  function row(k, v, skip) {
    const a = el("div", "k", k), b = el("div", "v num", v); if (skip) b.setAttribute("data-i18n-skip", "");
    return [a, b];
  }

  function continueCard(save) {
    const s = S.summary(save);
    const card = el("section", "card");
    const h = el("div", "card-head"); const h2 = el("h2", null, s.name || CLS[s.classId]); h2.setAttribute("data-i18n-skip", ""); h.appendChild(h2); card.appendChild(h);
    const kv = el("div", "kv");
    [row(RT("st.class"), CLS[s.classId], true), row(RT("st.level"), num(s.level)), row(RT("st.gold"), num(s.gold)), row(RT("st.items"), num(s.items)),
      row(RT("st.played"), fmtPlayed(s.playMs)), row(RT("st.savedAt"), s.savedAt ? root.OME_I18N.date(s.savedAt, { dateStyle: "medium", timeStyle: "short" }) : "—")]
      .forEach(([k, v]) => { kv.appendChild(k); kv.appendChild(v); });
    card.appendChild(kv);
    const foot = el("div", "rpg-actions");
    foot.appendChild(btn(RT("st.continue"), "primary", play));
    foot.appendChild(btn(RT("st.newChar"), "", () => { state.creating = true; render(); }));
    card.appendChild(foot);
    return card;
  }

  function createCard(hasSave) {
    const card = el("section", "card");
    const h = el("div", "card-head"); h.appendChild(el("h2", null, RT("st.newChar"))); card.appendChild(h);
    const form = el("form", "rpg-form");
    const field = el("div", "field"); const lab = el("label", null, RT("st.name")); lab.htmlFor = "rpg-name";
    const inp = el("input", "input"); inp.id = "rpg-name"; inp.type = "text"; inp.maxLength = 12; inp.autocomplete = "off"; inp.value = state.name; inp.setAttribute("enterkeyhint", "go");
    inp.addEventListener("input", () => { state.name = inp.value; });
    field.appendChild(lab); field.appendChild(inp); form.appendChild(field);
    const fs = el("fieldset", "rpg-classes"); fs.appendChild(el("legend", null, RT("st.class")));
    const seg = el("div", "rpg-chips");
    S.CLASSES.forEach((id) => {
      const b = el("button", "chip", CLS[id]); b.type = "button"; b.setAttribute("data-i18n-skip", ""); b.setAttribute("aria-pressed", String(state.cls === id));
      b.addEventListener("click", () => { state.cls = id; seg.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); });
      seg.appendChild(b);
    });
    fs.appendChild(seg); form.appendChild(fs);
    const foot = el("div", "rpg-actions");
    const go = el("button", "btn primary", RT("st.create")); go.type = "submit"; foot.appendChild(go);
    if (hasSave) foot.appendChild(btn(RT("st.cancel"), "ghost", () => { state.creating = false; render(); }));
    form.appendChild(foot);
    form.addEventListener("submit", (e) => { e.preventDefault(); createChar(hasSave); });
    card.appendChild(form);
    return card;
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
    const bar = el("div", "rpg-actions rpg-tools");
    const file = el("input"); file.type = "file"; file.accept = "application/json,.json"; file.id = "rpg-file"; file.hidden = true;
    file.addEventListener("change", () => { const f = file.files && file.files[0]; file.value = ""; if (f) importFile(f); });
    bar.appendChild(file);
    bar.appendChild(btn(RT("st.import"), "ghost", () => file.click()));
    if (save) bar.appendChild(btn(RT("st.export"), "ghost", () => exportSave(save)));
    if (S.readBackup(root.localStorage).before.length) bar.appendChild(btn(RT("st.restore"), "ghost", restore));
    return bar;
  }

  async function importFile(f) {
    if (f.size > 1024 * 1024) { toast(RT("st.err.size"), "err"); return; }
    let text = ""; try { text = await f.text(); } catch (e) { toast(RT("st.err.format"), "err"); return; }
    const r = S.parseImport(text);
    if (!r.ok) { toast(RT("st.err." + r.error), "err"); return; }
    const m = r.summary;
    const msg = RT("st.importConfirm", { name: m.name || CLS[m.classId], cls: CLS[m.classId], level: num(m.level), gold: num(m.gold), items: num(m.items) });
    if (root.tanotConfirm && !(await root.tanotConfirm(msg, { okLabel: RT("st.import") }))) return;
    const w = S.applyImport(null, r.save);
    if (!w.ok) { toast(RT("st.saveFail"), "err"); return; }
    state.creating = false; render(); toast(RT("st.importOk"), "ok");
  }

  function exportSave(save) {
    const d = new Date(), p = (n) => String(n).padStart(2, "0");
    const url = URL.createObjectURL(new Blob([S.exportText(save)], { type: "application/json" }));
    const a = el("a"); a.href = url; a.download = "himavanta-save-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + ".json";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function restore() {
    const before = S.readBackup(root.localStorage).before[0]; if (!before) return;
    const n = S.normalize(before.save); if (!n.ok) { toast(RT("st.err." + n.error), "err"); return; }
    const m = S.summary(n.save);
    const msg = RT("st.restoreConfirm", { name: m.name || CLS[m.classId], level: num(m.level), gold: num(m.gold) });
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
    document.body.classList.add("rpg-playing");
    $("rpg-start").hidden = true; $("rpg-stage").hidden = false; $("rpg-loading").hidden = false;
    try {
      for (const src of GAME_SCRIPTS) await loadScript(src);
      $("rpg-loading").hidden = true;
    } catch (e) {
      console.warn(e);
      state.playing = false;
      document.body.classList.remove("rpg-playing");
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
    render();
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
