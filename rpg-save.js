/* rpg-save.js — เซฟของเกม Himavanta (docs/rpg-design.md หัวข้อ 6) · UMD ไม่แตะ DOM: ในเบราว์เซอร์คือ window.RpgSave, ใน node require() ได้
   คีย์: tanot:rpg:save (sync blob) · tanot:rpg:settings (local) · tanot:rpg:backup (local) — กฎอยู่ใน data-registry.js
   รูปแบบเซฟรุ่นปัจจุบัน: { v: 3, savedAt, char, gear, story, stats } — รุ่นเก่าแปลงใน rpg-migrate.js (ต้องโหลดก่อนไฟล์นี้)
     char  = ตัวละคร (เลเวล ทอง ตำแหน่ง ของ ฯลฯ) · gear = กระเป๋า/อุปกรณ์/หินหลอม/ยันต์/เส้นทางวิชา/สำนัก/ม้วนแผนที่
     story = { flags } เนื้อเรื่อง · stats = { playMs, kills, bosses, scrollBest }
   G1 เก็บ { savedAt, char } โดยมี gear/story ซ้อนอยู่ใน char — normalize() ยกออกมาเป็นระดับบนให้
   ห้ามทำข้อมูลผู้เล่นหาย: ฟิลด์ที่ไม่รู้จักไม่ถูกตัด (เกมอ่านเฉพาะที่รู้จัก) · ทุกการเขียนทับต้องสำรองของเดิมก่อน */
(function (root) {
  "use strict";
  const KEY_SAVE = "tanot:rpg:save", KEY_SETTINGS = "tanot:rpg:settings", KEY_BACKUP = "tanot:rpg:backup";
  const M = typeof module !== "undefined" && module.exports ? require("./rpg-migrate.js") : root.RpgMigrate;
  const VERSION = M.VERSION;
  const MAX_BYTES = 900 * 1024;          // /api/sync รับ ≤ 1 MB ต่อ doc (functions/api/sync.js MAX_DATA) — เผื่อไว้
  const WARN_BYTES = 256 * 1024;         // เกินนี้ = ควรแยกกระเป๋าเป็นอีกคีย์ (docs/rpg-design.md 6.2)
  const BACKUP_KEEP = 3, PRE_KEEP = 3;
  const CLASSES = ["knight", "mage", "archer", "rogue"];
  const BAD_KEYS = ["__proto__", "constructor", "prototype"];

  const isObj = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // ตัดคีย์อันตราย (prototype pollution) ทั้งต้นไม้ + กันลึก/ใหญ่เกิน · คืน null ถ้าเกินเพดาน
  function scrub(v, depth) {
    if (depth > 12) return null;
    if (Array.isArray(v)) { const out = []; for (const x of v) { const y = scrub(x, depth + 1); if (y === null && x !== null) return null; out.push(y); } return out; }
    if (isObj(v)) { const out = {}; for (const k of Object.keys(v)) { if (BAD_KEYS.includes(k)) continue; const y = scrub(v[k], depth + 1); if (y === null && v[k] !== null) return null; out[k] = y; } return out; }
    if (typeof v === "number") return Number.isFinite(v) ? v : 0;
    if (typeof v === "string" || typeof v === "boolean" || v === null) return v;
    return null; // function/undefined/symbol ไม่ใช่ JSON
  }

  // ยกเซฟรุ่นใดๆ ที่รู้จักให้เป็นรูปปัจจุบัน · คืน { ok, save } หรือ { ok:false, error }
  function normalize(doc) {
    if (!isObj(doc)) return { ok: false, error: "format" };
    if (doc.v != null && (typeof doc.v !== "number" || doc.v > VERSION || doc.v < 2)) return { ok: false, error: doc.v > VERSION ? "newer" : "version" };
    const v65 = M.isV65(doc);
    if (!v65 && !isObj(doc.char)) return { ok: false, error: "format" };
    let clean = scrub(doc, 0);
    if (!clean) return { ok: false, error: "format" };
    if (v65) { try { clean = M.migrate(clean); } catch (e) { return { ok: false, error: "migrate" }; } }
    let char = clean.char;
    // G1: gear/story ซ้อนอยู่ใน char → ยกขึ้นระดับบน (ถ้าระดับบนมีแล้วให้ระดับบนชนะ)
    let gear = isObj(clean.gear) ? clean.gear : (isObj(char.gear) ? char.gear : null);
    const story = isObj(clean.story) ? clean.story : (isObj(char.story) ? char.story : { flags: {} });
    if (gear && ((gear.inv != null && !Array.isArray(gear.inv)) || (gear.eq != null && !isObj(gear.eq)))) return { ok: false, error: "format" };
    delete char.gear; delete char.story;
    if (!isObj(story.flags)) story.flags = {};
    if (clean.v !== VERSION) {
      try { const m = M.migrate({ v: clean.v || 2, char, gear }); char = m.char; gear = m.gear; } catch (e) { return { ok: false, error: "migrate" }; }
    }
    const num = (n, lo, hi, d) => (typeof n === "number" && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d);
    if (char.level != null) char.level = Math.floor(num(char.level, 1, 999, 1));
    if (char.gold != null) char.gold = Math.floor(num(char.gold, 0, 1e12, 0));
    if (char.classId != null && !CLASSES.includes(char.classId)) char.classId = "knight";
    if (char.name != null) char.name = cleanName(char.name);
    const st = isObj(clean.stats) ? clean.stats : {};
    const stats = { playMs: num(st.playMs, 0, 1e13, 0), kills: Math.floor(num(st.kills, 0, 1e9, 0)), bosses: Math.floor(num(st.bosses, 0, 1e9, 0)), scrollBest: Math.floor(num(st.scrollBest, 0, 99, 0)) };
    const save = { v: VERSION, savedAt: num(clean.savedAt, 0, 1e15, Date.now()), char, gear, story, stats };
    if (JSON.stringify(save).length > MAX_BYTES) return { ok: false, error: "size" };
    return { ok: true, save };
  }

  function cleanName(t) { return String(t == null ? "" : t).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>&"'\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 12); }

  const store = (s) => s || (typeof localStorage !== "undefined" ? localStorage : null);
  function getJson(s, key) { try { const v = s.getItem(key); return v ? JSON.parse(v) : null; } catch (e) { return null; } }

  // ----- สำรอง: { v:1, loaded, before: [ {at, save} … ], pre: [ {at, save} … ] = เซฟรุ่นเก่าก่อนแปลง (ดิบ), corrupt: <ข้อความดิบของเซฟที่อ่านไม่ได้ล่าสุด> } -----
  function readBackup(s) { const b = getJson(s, KEY_BACKUP); return isObj(b) ? { loaded: isObj(b.loaded) ? b.loaded : null, before: Array.isArray(b.before) ? b.before.filter(isObj) : [], pre: Array.isArray(b.pre) ? b.pre.filter(isObj) : [], corrupt: typeof b.corrupt === "string" ? b.corrupt : null } : { loaded: null, before: [], pre: [], corrupt: null }; }
  function writeBackup(s, b) {
    const out = { v: 1, loaded: b.loaded || null, before: (b.before || []).slice(0, BACKUP_KEEP - 1) };
    if (b.pre && b.pre.length) out.pre = b.pre;
    if (b.corrupt) out.corrupt = b.corrupt;
    try { s.setItem(KEY_BACKUP, JSON.stringify(out)); return true; } catch (e) { return false; }
  }
  function backupLoaded(s, save) { const b = readBackup(s); b.loaded = { at: Date.now(), save: clone(save) }; return writeBackup(s, b); }
  function backupBefore(s, save) { const b = readBackup(s); b.before.unshift({ at: Date.now(), save: clone(save) }); return writeBackup(s, b); }

  // เซฟรุ่นเก่าต้องถูกเก็บดิบให้สำเร็จก่อนมีอะไรเขียนทับ · ชุดแรกสุดไม่ถูกไล่ออก ที่เหลือเก็บชุดล่าสุด
  const isOld = (doc) => isObj(doc) && (isObj(doc.char) || M.isV65(doc)) && (doc.v == null || doc.v < VERSION);
  function keepPre(s, doc) {
    const b = readBackup(s), text = JSON.stringify(doc);
    if (b.pre.some((e) => JSON.stringify(e.save) === text)) return true;
    b.pre.push({ at: Date.now(), save: doc });
    if (b.pre.length > PRE_KEEP) b.pre.splice(1, b.pre.length - PRE_KEEP);
    return writeBackup(s, b);
  }

  // ----- อ่านเซฟ: คืน { save|null, recovered, error } · เซฟพัง → ใช้สำเนา "loaded" ล่าสุด -----
  function load(storage) {
    const s = store(storage); if (!s) return { save: null, recovered: false, error: "nostorage" };
    let raw = null; try { raw = s.getItem(KEY_SAVE); } catch (e) { raw = null; }
    if (!raw) return { save: null, recovered: false, error: null };
    let doc = null; try { doc = JSON.parse(raw); } catch (e) { doc = null; }
    const n = doc ? normalize(doc) : { ok: false, error: "format" };
    if (isOld(doc)) keepPre(s, doc); // เก็บไม่ได้ = write() จะลองอีกครั้งและไม่ยอมทับ
    if (n.ok) { backupLoaded(s, n.save); return { save: n.save, recovered: false, error: null }; }
    // เซฟจากเกมรุ่นใหม่กว่า (ซิงก์มาหาหน้าเก่าที่ค้างแคช): ไม่ถอยไปใช้สำเนา และ write() จะไม่ยอมทับ
    // แปลงรุ่นไม่สำเร็จ: เช่นเดียวกัน (สำเนา loaded เก่ากว่าเซฟจริง)
    if (n.error === "newer" || n.error === "migrate") return { save: null, recovered: false, error: n.error };
    const bk = readBackup(s);
    if (bk.corrupt !== raw) { bk.corrupt = raw; writeBackup(s, bk); } // เก็บของดิบไว้ก่อนมีอะไรเขียนทับ
    const cand = bk.loaded && bk.loaded.save ? normalize(bk.loaded.save) : { ok: false };
    if (cand.ok) return { save: cand.save, recovered: true, error: n.error };
    return { save: null, recovered: false, error: n.error };
  }

  // ----- เขียนเซฟ (ตรวจรูปร่าง + ขนาดก่อน) · คืน { ok, bytes, big } -----
  function write(storage, save) {
    const s = store(storage); if (!s) return { ok: false, error: "nostorage" };
    const n = normalize(Object.assign({}, save, { savedAt: Date.now() }));
    if (!n.ok) return { ok: false, error: n.error };
    const old = getJson(s, KEY_SAVE);
    if (old && typeof old.v === "number" && old.v > VERSION) return { ok: false, error: "newer" };
    if (isOld(old)) {
      if (normalize(old).error === "migrate") return { ok: false, error: "migrate" };
      if (!keepPre(s, old)) return { ok: false, error: "backup" };
    }
    const text = JSON.stringify(n.save);
    try { s.setItem(KEY_SAVE, text); } catch (e) { return { ok: false, error: "quota" }; }
    return { ok: true, bytes: text.length, big: text.length > WARN_BYTES };
  }

  // ----- รันไทม์ ↔ เซฟ: เกมถือตัวละครเป็นก้อนเดียว (gear/story อยู่ใน char) -----
  function toRuntime(save) { const c = clone(save.char); if (save.gear) c.gear = clone(save.gear); c.story = clone(save.story || { flags: {} }); return c; }
  function fromRuntime(char, stats) { const c = clone(char); const gear = c.gear || null, story = c.story || { flags: {} }; delete c.gear; delete c.story; return { v: VERSION, savedAt: Date.now(), char: c, gear, story, stats: stats || {} }; }

  // ----- นำเข้า/ส่งออกไฟล์ JSON -----
  function exportText(save) { return JSON.stringify(save, null, 1); }
  // text → { ok, save, summary } | { ok:false, error } · ยังไม่เขียนอะไร
  function parseImport(text) {
    if (typeof text !== "string" || !text.trim()) return { ok: false, error: "empty" };
    if (text.length > 1024 * 1024) return { ok: false, error: "size" };
    let doc; try { doc = JSON.parse(text); } catch (e) { return { ok: false, error: "json" }; }
    const n = normalize(doc); if (!n.ok) return n;
    return { ok: true, save: n.save, summary: summary(n.save) };
  }
  function summary(save) {
    const g = save.gear || {};
    const items = (Array.isArray(g.inv) ? g.inv.length : 0) + (g.eq && isObj(g.eq) ? Object.keys(g.eq).length : 0)
      + Object.values(isObj(g.vault) ? g.vault : {}).reduce((n, c) => n + (c && Array.isArray(c.items) ? c.items.length : 0), 0); // ของในคลังทุกเมือง
    return { classId: save.char.classId || "knight", name: save.char.name || "", level: save.char.level || 1, gold: save.char.gold || 0, items, savedAt: save.savedAt || 0, playMs: (save.stats && save.stats.playMs) || 0 };
  }
  // ผู้เล่นกดยืนยันแล้ว: สำรองเซฟเดิม → เขียน → อ่านกลับตรวจ · คืน { ok, error }
  function applyImport(storage, save) {
    const s = store(storage); if (!s) return { ok: false, error: "nostorage" };
    const cur = load(s); // โหลดเดิมเพื่อสำรอง (ไม่นับว่าล้มเหลวถ้าไม่มี)
    if (cur.save && !backupBefore(s, cur.save)) return { ok: false, error: "backup" };
    const w = write(s, save); if (!w.ok) return w;
    const back = load(s);
    if (!back.save || back.recovered || back.save.char.level !== save.char.level || back.save.char.gold !== save.char.gold) return { ok: false, error: "verify" };
    return { ok: true };
  }
  // เริ่มตัวใหม่: สำรองของเดิมก่อนเสมอ แล้วเขียนตัวใหม่
  function startNew(storage, save) {
    const s = store(storage); if (!s) return { ok: false, error: "nostorage" };
    const cur = load(s);
    if (cur.save && !backupBefore(s, cur.save)) return { ok: false, error: "backup" };
    return write(s, save);
  }
  function restoreBackup(storage, which) {
    const s = store(storage); if (!s) return { ok: false };
    const bk = readBackup(s); const e = which === "loaded" ? bk.loaded : bk.before[which | 0];
    return e && e.save ? write(s, e.save) : { ok: false, error: "none" };
  }

  const api = { KEY_SAVE, KEY_SETTINGS, KEY_BACKUP, VERSION, MAX_BYTES, WARN_BYTES, BACKUP_KEEP, CLASSES, cleanName, normalize, load, write, toRuntime, fromRuntime, exportText, parseImport, summary, applyImport, startNew, readBackup, restoreBackup };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RpgSave = api;
})(typeof window !== "undefined" ? window : globalThis);
