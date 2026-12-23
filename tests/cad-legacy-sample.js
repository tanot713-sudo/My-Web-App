// แบบตัวอย่าง (แต่งขึ้น) ที่มีเอนทิตี้ครบทุกชนิดของ cad.js — ใช้ใน cad-legacy.spec.js และ cad-pro.spec.js
const P = (x, y) => ({ x, y });
const D = { textHeight: 12, arrowSize: 10 };
const SAVED = {
  layers: {
    0: { name: 'เลเยอร์ 0', color: null, visible: true, locked: false },
    1: { name: 'ผนัง', color: '#2554c7', visible: true, locked: false },
    2: { name: 'ซ่อนไว้', color: '#cc0000', visible: false, locked: false },
  },
  layerOrder: ['0', '1', '2'], activeLayer: '1', layerSeq: 2, constraints: [],
  entities: [
    { type: 'line', layer: '1', p1: P(0, 0), p2: P(300, 0) },
    { type: 'polyline', layer: '0', points: [P(0, 20), P(50, 60), P(90, 20)], closed: false },
    { type: 'rect', layer: '1', p1: P(120, 20), p2: P(220, 80) },
    { type: 'circle', layer: '0', center: P(300, 60), radius: 30 },
    { type: 'arc', layer: '0', center: P(400, 40), radius: 40, startAngle: 0, endAngle: 2.4 },
    { type: 'spline', layer: '0', points: [P(0, 120), P(60, 180), P(120, 110), P(180, 170)], closed: false },
    { type: 'spline', layer: '0', points: [P(220, 120), P(280, 180), P(320, 120)], closed: true },
    { type: 'text', layer: '0', p: P(0, 220), text: 'ห้องน้ำ ผู้ใหญ่', height: 14 },
    { type: 'hatch', layer: '0', points: [P(360, 120), P(460, 120), P(460, 200), P(360, 200)], spacing: 8, angle: Math.PI / 4 },
    { type: 'block', layer: '0', blockId: 'door1', p: P(520, 0), scale: 0.1, rotation: 0.3, mirrored: false },
    { type: 'block', layer: '0', blockId: 'door1', p: P(760, 0), scale: 0.1, rotation: 0.3, mirrored: true },
    { type: 'dim', layer: '0', p1: P(0, 0), p2: P(300, 0), offset: -30, ...D },
    { type: 'raddim', layer: '0', center: P(300, 60), radius: 30, angle: 0.8, ...D },
    { type: 'diadim', layer: '0', center: P(560, 160), radius: 40, angle: 0.5, ...D },
    { type: 'angdim', layer: '0', center: P(660, 120), radius: 60, startAngle: 0.1, endAngle: 1.2, ...D },
    { type: 'ordinate', layer: '0', p: P(120, 80), leaderEnd: P(140, 100), axis: 'x', textHeight: 12 },
    { type: 'centermark', layer: '0', center: P(300, 60), size: 8 },
    { type: 'leader', layer: '0', p1: P(0, 260), p2: P(60, 300), text: 'ลูกศร', height: 12 },
    { type: 'textleader', layer: '0', p1: P(140, 260), p2: P(180, 300), text: 'บรรทัด 1\nบรรทัด 2', height: 12 },
    { type: 'surfacefinish', layer: '0', p: P(320, 280), text: 'Ra 3.2', height: 14 },
    { type: 'balloon', layer: '0', p1: P(420, 260), p2: P(470, 300), text: '1', height: 14 },
    { type: 'multileader', layer: '0', p1a: P(540, 260), p1b: P(580, 250), p2: P(620, 300), text: 'หลายจุด', height: 12 },
    { type: 'line', layer: '2', p1: P(0, -100), p2: P(100, -100) },
  ],
};
module.exports = { SAVED };
