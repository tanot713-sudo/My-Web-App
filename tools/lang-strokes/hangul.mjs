// อ่านเส้นกลางของจาโม 40 ตัวจาก hangul-writer (MIT) แล้วพิมพ์เป็น JSON ในพิกัดเดิม (1024, แกน y ชี้ขึ้น)
import { pathToFileURL } from 'url';
const { default: HangulWriter } = await import(pathToFileURL(process.argv[2]));
const out = {};
for (const c of 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㄲㄸㅃㅆㅉㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣㅐㅒㅔㅖㅘㅙㅚㅝㅞㅟㅢ') {
    out[c] = (await HangulWriter.loadCharacterData(c)).medians;
}
// ㅈ ㅊ ㅉ: แบบที่หน้านี้สอน (Adam Stone) ลากหัวกับขาซ้ายเป็นขีดเดียว
const flag = (top, bottom) => {
    const y = (t) => bottom + (top - bottom) * t;
    return [[[220, top], [800, top], [640, y(.62)], [430, y(.3)], [180, bottom]], [[560, y(.49)], [690, y(.27)], [850, bottom]]];
};
out['ㅈ'] = flag(720, 80);
out['ㅊ'] = [out['ㅊ'][0], ...flag(670, 60)];
const narrow = (from) => out['ㅈ'].map((s) => s.map(([x, y]) => [from + (x - 180) / 670 * 322, y]));
out['ㅉ'] = [...narrow(140), ...narrow(562)];
process.stdout.write(JSON.stringify(out));
