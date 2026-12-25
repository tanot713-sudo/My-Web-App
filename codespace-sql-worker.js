/* codespace-sql-worker.js — รัน SQL ของผู้เรียนด้วย SQLite จริง (sql.js ใน vendor/sqljs) · รับ {level, code}
   ส่ง {type:'ready'} เมื่อเริ่มรันโค้ด (หน้าเว็บเริ่มจับเวลา) แล้ว {main, alt, want, error} · ฐานข้อมูลสร้างใหม่ทุกครั้ง คำสั่งลบ/แก้จึงไม่มีผลค้าง */
'use strict';
importScripts('codespace-sql.js', 'vendor/sqljs/sql-wasm-browser.js');
var engine = null, MAX = 200;
function book(SQL, b) {
  var db = new SQL.Database();
  Object.keys(CodeSpaceSql.COLS).forEach(function (t) {
    var c = CodeSpaceSql.COLS[t]; db.run('CREATE TABLE ' + t + ' (' + c.map(function (n, i) { return n + (typeof (b[t][0] || ['', 0])[i] === 'number' ? ' INTEGER' : ' TEXT'); }).join(', ') + ')');
    b[t].forEach(function (r) { db.run('INSERT INTO ' + t + ' VALUES (' + r.map(function () { return '?'; }).join(',') + ')', r); });
  });
  return db;
}
function ask(SQL, b, code, after) { // ผลของคำสั่งสุดท้ายที่ขอดูข้อมูล รวมกรณีไม่มีแถว · after = ด่านที่แก้สมุด ให้ดูตารางนั้นหลังรัน
  var db = book(SQL, b), out = { cols: [], rows: [] };
  function go(sql) { for (var st of db.iterateStatements(sql)) { var cols = st.getColumnNames(), rows = []; while (st.step()) if (rows.length < MAX) rows.push(st.get()); if (cols.length) out = { cols: cols, rows: rows }; } }
  try { go(code); if (after) go(after === 'visits' ? "SELECT name AS 'column', type, pk AS 'key' FROM pragma_table_info('visits')" : 'SELECT * FROM ' + after); } finally { db.close(); }
  return out;
}
self.onmessage = function (e) {
  var m = e.data, lv = CodeSpaceSql.level(m.level);
  engine = engine || initSqlJs({ locateFile: function (f) { return 'vendor/sqljs/' + f; } });
  engine.then(function (SQL) {
    self.postMessage({ type: 'ready' }); var B = CodeSpaceSql.BOOKS, out = { want: B.map(function (b) { return ask(SQL, b, lv.solution, lv.after); }), before: B.map(function (b) { return lv.after ? ask(SQL, b, '', lv.after) : null; }) };
    try { out.main = ask(SQL, B[0], m.code, lv.after); out.alt = ask(SQL, B[1], m.code, lv.after); } catch (x) { out.error = String(x && x.message || x); }
    self.postMessage(out);
  }, function () { engine = null; self.postMessage({ error: 'load' }); });
};
