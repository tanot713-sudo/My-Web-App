/* สร้าง codespace-rust-runs.json: คอมไพล์และรันเฉลย โค้ดตั้งต้น และโค้ดที่ผิดบ่อย ด้วย rustc จริง (รูปแบบเดียวกับคำตอบของ Rust Playground) · รัน: node tests/codespace-rust-record.js */
const R = require('../codespace-rust.js'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const s = (id) => R.level(id).solution, WRONG = [['r1', s('r1').replace('println!', 'println')], ['r3', s('r3').replace('n * 2', 'n * 2;')], ['r3', s('r3').replace('n * 2', 'm * 2')], ['r5', s('r5').replace('..=', '..')], ['r8', s('r8').replace('true,', '1,')], ['r9', s('r9').replace(/match[\s\S]*/, 'tanks[0]\n}')]];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rs-')), runs = [];
for (const [id, code] of R.LEVELS.flatMap((l) => [[l.id, l.solution], [l.id, l.starter]]).concat(WRONG)) {
  const cwd = path.join(tmp, String(runs.length)), opt = { cwd, encoding: 'utf8', timeout: 20000 }; fs.mkdirSync(path.join(cwd, 'src'), { recursive: true }); fs.writeFileSync(path.join(cwd, 'src/main.rs'), R.build(R.level(id), code));
  const a = spawnSync('rustc', ['--edition', '2021', '-o', 'm', 'src/main.rs'], opt), b = a.status ? null : spawnSync('./m', opt);
  runs.push({ id, code, out: { success: !!b && b.status === 0, stdout: b ? b.stdout : '', stderr: a.stderr + (b ? b.stderr : '') } });
}
fs.writeFileSync(path.join(__dirname, 'codespace-rust-runs.json'), JSON.stringify(runs, null, 1) + '\n'); console.log(runs.length + ' runs');
