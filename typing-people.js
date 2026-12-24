/* typing-people.js — ตัวละครของเล่นไวนิลของ typing.html: หัวโต ตาเงา แขนขาสั้น ปั้นจากโค้ดทั้งหมด · กฎ: docs/rules/typing.md
   คนทุกคนใช้โครงเดียวกัน ต่างที่ LOOKS · ชิ้นที่ขยับได้ = move() ที่เหลือ bake() รวมเป็นก้อนเดียวต่อวัสดุ */
export function kit(T, mergeGeometries) {
  const cache = {}; const mat = (color, o) => { const k = color + JSON.stringify(o || ''); return cache[k] || (cache[k] = new T.MeshStandardMaterial({ color, roughness: .5, ...o })); };
  const mesh = (p, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial; p.add(o); return o; };
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const boxes = {}; const rbox = (w, h, d, r) => { const id = [w, h, d, r].join(); if (boxes[id]) return boxes[id]; r = Math.min(r, w / 2.01, h / 2.01, d / 2.01); const s = new T.Shape(), a = w / 2 - r, b = d / 2 - r, c = Math.max(.001, r * .9), x = a + r - c, y = b + r - c; // มุมโค้ง + ขอบมน
    const q = Math.min(x, y, r); s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q); s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y); s.lineTo(-x + q, y); s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y);
    const g = new T.ExtrudeGeometry(s, { depth: h - 2 * c, bevelEnabled: true, bevelThickness: c, bevelSize: c, bevelSegments: 4, curveSegments: 5 }); g.translate(0, 0, -(h - 2 * c) / 2); g.rotateX(-Math.PI / 2);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { const side = Math.abs(N.getX(i)) > Math.abs(N.getZ(i)); if (Math.abs(N.getY(i)) > .7) U.setXY(i, .02, .02); else U.setXY(i, side ? P.getZ(i) / d + .5 : P.getX(i) / w + .5, P.getY(i) / h + .5); } return (boxes[id] = g); };
  const pts = (a) => a.map(([x, y]) => new T.Vector2(x, y));
  const lathe = (a) => new T.LatheGeometry(new T.SplineCurve(pts(a)).getPoints(24), 32);
  const G = { sph: new T.SphereGeometry(1, 28, 18), cyl: new T.CylinderGeometry(1, 1, 1, 32), roof: new T.CylinderGeometry(0, .9, 1, 4, 1).rotateY(Math.PI / 4), flame: new T.LatheGeometry(pts([[0, -.5], [.6, -.42], [.95, -.2], [.8, .08], [.4, .35], [0, .75]]), 14),
    body: lathe([[0, 0], [.3, .02], [.42, .14], [.42, .32], [.34, .58], [.24, .78], [.12, .86], [0, .87]]), skirt: lathe([[0, .02], [.42, .02], [.5, .06], [.44, .26], [.34, .5], [.25, .74], [.12, .86], [0, .87]]),
    cap: new T.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * .56), limb: new T.CapsuleGeometry(.105, .26, 8, 16), leg: new T.CapsuleGeometry(.125, .16, 8, 16), smile: new T.TorusGeometry(.1, .02, 8, 20, Math.PI * .8), brow: new T.CapsuleGeometry(.018, .09, 4, 8), mouth: new T.SphereGeometry(1, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2) };
  const INK = mat('#2a1712', { roughness: .12 }), SHINE = new T.MeshBasicMaterial({ color: '#fff' }), PINK = mat('#ff8d84', { roughness: .8 }), MOUTH = mat('#8e2430', { roughness: .6 }), TONGUE = mat('#ff7f86');
  const LOOKS = {
    chef: { skin: '#f6c39b', top: '#fffaf0', leg: '#4d5a8a', shoe: '#33415e', hair: '#40231c', style: 'bun', hat: 'chef', apron: '#e2483a', scarf: '#ffcb45', lash: 1 },
    driver: { skin: '#eeb083', top: '#2f6fb5', leg: '#27466f', shoe: '#33302f', hair: '#2c1b18', style: 'short', hat: 'cap', capc: '#2456a0', scarf: '#e0412f', belt: '#ffcb45' },
    master: { skin: '#d99a6c', top: '#f2e2bf', leg: '#6b5740', shoe: '#33302f', hair: '#c9c5bf', style: 'short', hat: 'cap', capc: '#c9372c', stash: '#c9c5bf', belt: '#7a5136' },
    student: { skin: '#f8cda6', top: '#ffffff', leg: '#2d4c8f', shoe: '#fff', hair: '#2c1b18', style: 'spike', bag: '#ff9b3d' },
    uncle: { skin: '#d6976a', top: '#48b39b', leg: '#8b6b4d', shoe: '#5a3e2c', hair: '#8d8781', style: 'bald', glass: 1, stash: '#8d8781', belly: 1.16 },
    aunt: { skin: '#f0b98e', top: '#c65fa0', leg: '#f0b98e', shoe: '#8d3a6c', hair: '#6a3a26', style: 'curl', skirt: 1, lash: 1, neck: '#ffe08a' },
    girl: { skin: '#ffd3ae', top: '#ffcb45', leg: '#ffd3ae', shoe: '#e2483a', hair: '#54291d', style: 'pig', skirt: 1, lash: 1, small: .84 }
  };
  const move = (o) => { o.userData.move = true; return o; };
  function bake(root) {
    const pivots = [root]; root.updateMatrixWorld(true); root.traverse((o) => { if (o !== root && o.userData.move && !o.isMesh) pivots.push(o); });
    for (const p of pivots) {
      const by = new Map(), gone = [], inv = p.matrixWorld.clone().invert();
      (function walk(n) { for (const o of n.children) { if (o.userData.move) continue; if (!o.visible) { gone.push(o); continue; } if (o.isMesh) { const k = o.material.uuid + o.castShadow + o.receiveShadow; if (!by.has(k)) by.set(k, []); by.get(k).push(o); } walk(o); } })(p);
      for (const list of by.values()) {
        if (list.length < 2) continue; const m = list[0].material;
        const parts = list.map((o) => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(inv.clone().multiply(o.matrixWorld)); if (!m.map) g.deleteAttribute('uv'); return g; });
        const one = mesh(p, mergeGeometries(parts), m); one.castShadow = list[0].castShadow; one.receiveShadow = list[0].receiveShadow; one.userData.own = true; parts.forEach((g) => g.dispose()); gone.push(...list);
      }
      gone.forEach((o) => o.removeFromParent());
    }
    return root;
  }
  const on = (h, m, yaw, pitch, r = .61) => { m.position.set(Math.sin(yaw) * Math.cos(pitch) * r * 1.06, Math.sin(pitch) * r, Math.cos(yaw) * Math.cos(pitch) * r); m.lookAt(m.position.clone().multiplyScalar(3)); return m; };
  function anim(root, eyes, body) { // หายใจ กะพริบตา กระโดด
    const ph = Math.random() * 6; root.idle = (t) => { body.scale.set(1 + Math.sin(t * 2.2 + ph) * .012, 1 - Math.sin(t * 2.2 + ph) * .016, 1 + Math.sin(t * 2.2 + ph) * .012); const b = (t + ph) % 3.7 < .13 && t ? .12 : 1; eyes.forEach((e) => { e.scale.y = b; }); };
    root.jump = (tween, E) => { if (root.jumping) return; root.jumping = true; tween(480, (k) => { body.position.y = Math.sin(k * Math.PI) * .42; body.rotation.y = 0; }, E.line, () => { root.jumping = false; body.position.y = 0; }); };
  }
  function person(id) {
    const o = LOOKS[id], root = new T.Group(), B = move(new T.Group()); root.add(B); const skin = mat(o.skin, { roughness: .55 }), hair = mat(o.hair, { roughness: .45 }), top = mat(o.top, { roughness: .65 });
    // ขา รองเท้า ตัว
    [-1, 1].forEach((s) => { mesh(B, G.leg, mat(o.leg, { roughness: .7 }), s * .17, .26, 0); const f = mesh(B, G.sph, mat(o.shoe), s * .18, .09, .06); f.scale.set(.15, .1, .21); });
    const bd = mesh(B, o.skirt ? G.skirt : G.body, top, 0, .36, 0); if (o.belly) bd.scale.set(o.belly, 1, o.belly * 1.05);
    if (!o.skirt) { const p = mesh(B, G.sph, mat(o.leg, { roughness: .7 }), 0, .48, 0); p.scale.set(.425 * (o.belly || 1), .16, .425 * (o.belly || 1)); }
    if (o.belt) { const b = mesh(B, new T.TorusGeometry(.415, .035, 10, 36), mat(o.belt), 0, .62, 0); b.rotation.x = Math.PI / 2; mesh(B, rbox(.13, .1, .06, .02), mat('#fff3c4', { metalness: .3 }), 0, .62, .44); }
    if (o.apron) { const a = mesh(B, new T.SphereGeometry(1, 24, 20, Math.PI * .2, Math.PI * .6, Math.PI * .22, Math.PI * .62), mat(o.apron, { side: T.DoubleSide, roughness: .7 }), 0, .72, .02); a.scale.set(.47, .5, .45); mesh(B, rbox(.24, .14, .04, .03), mat('#ffcb45'), 0, .66, .47); }
    if (!o.apron && !o.skirt) [.98, .82].forEach((y, i) => mesh(B, G.sph, mat('#ffe7a8'), 0, y, .31 + i * .07).scale.setScalar(.028));
    if (o.scarf) { const s = mesh(B, new T.TorusGeometry(.2, .07, 12, 28), mat(o.scarf), 0, 1.14, .02); s.rotation.x = Math.PI / 2; const k = mesh(B, G.sph, mat(o.scarf), .06, 1.06, .27); k.scale.set(.06, .11, .04); k.rotation.z = .4; }
    if (o.neck) for (let i = 0; i < 9; i++) { const a = -1.2 + i * .3; mesh(B, G.sph, mat(o.neck, { roughness: .2 }), Math.sin(a) * .24, 1.1 - Math.cos(a) * .03, Math.cos(a) * .24).scale.setScalar(.042); }
    if (o.bag) { mesh(B, rbox(.54, .58, .3, .12), mat(o.bag), 0, .82, -.42); [-1, 1].forEach((s) => { const t = mesh(B, new T.TorusGeometry(.2, .035, 8, 20, Math.PI), mat(o.bag), s * .2, .9, .16); t.rotation.set(0, Math.PI / 2, 0); t.scale.set(1, 1.05, 1); }); }
    // แขน: pivot ที่ไหล่
    const arms = [-1, 1].map((s) => { const a = move(new T.Group()); a.position.set(s * .3, 1.06, 0); a.rotation.z = s * .38; B.add(a); mesh(a, G.limb, o.skirt ? skin : top, 0, -.2, 0); mesh(a, G.sph, top, 0, -.03, 0).scale.setScalar(.135); mesh(a, G.sph, skin, 0, -.45, 0).scale.set(.115, .125, .115); return a; });
    if (o.apron) { const l = new T.Group(); l.position.set(0, -.5, 0); arms[1].add(l); const st = mesh(l, G.cyl, mat('#c9a06a'), 0, .02, .2); st.scale.set(.025, .6, .025); st.rotation.x = Math.PI / 2; const sp = mesh(l, G.sph, mat('#dfe7ea', { metalness: .5, roughness: .25 }), 0, .02, .55); sp.scale.set(.1, .03, .13); }
    // หัว
    const h = move(new T.Group()); h.position.y = 1.68; B.add(h); const sk = mesh(h, G.sph, skin); sk.scale.set(.655, .6, .61); [-1, 1].forEach((s) => { mesh(h, G.sph, skin, s * .64, -.05, 0).scale.set(.1, .14, .1); });
    const eyes = [-1, 1].map((s) => { const e = move(new T.Group()); on(h, e, s * .4, -.04, .6); h.add(e); mesh(e, G.sph, INK).scale.set(.088, .125, .035); const a = mesh(e, G.sph, SHINE, .028, .045, .03), b = mesh(e, G.sph, SHINE, -.025, -.045, .03); a.scale.set(.032, .038, .012); b.scale.set(.016, .018, .01); if (o.lash) { const l = mesh(e, G.brow, INK, s * .085, .085, 0); l.rotation.z = s * -.9; } return e; });
    const brows = [-1, 1].map((s) => { const b = new T.Group(); on(h, b, s * .42, .3, .6); h.add(b); const m = mesh(b, G.brow, hair); m.rotation.z = Math.PI / 2 + s * -.15; m.scale.set(1.25, 1.1, 1); return b; });
    [-1, 1].forEach((s) => { const c = new T.Group(); on(h, c, s * .72, -.3, .595); h.add(c); mesh(c, G.sph, PINK).scale.set(.1, .062, .018); });
    const ns = new T.Group(); on(h, ns, 0, -.16, .61); h.add(ns); mesh(ns, G.sph, skin).scale.set(.055, .045, .05);
    const sm = new T.Group(); on(h, sm, 0, -.36, .612); h.add(sm); const line = move(mesh(sm, G.smile, INK, 0, .05, 0)); line.rotation.z = Math.PI * 1.1; const op = move(new T.Group()); sm.add(op); mesh(op, G.mouth, MOUTH, 0, .05, 0).scale.set(.13, .15, .04); mesh(op, G.sph, TONGUE, 0, -.045, .018).scale.set(.07, .04, .03); op.visible = false;
    // ผม
    const cap = (s, tilt, m = hair) => { const c = mesh(h, G.cap, m, 0, .03, -.03); c.scale.set(.7 * s, .66 * s, .67 * s); c.rotation.x = tilt; return c; }; const blob = (x, y, z, a, b, c, m = hair) => { const q = mesh(h, G.sph, m, x, y, z); q.scale.set(a, b, c); return q; };
    if (o.style !== 'bald') cap(o.hat === 'cap' ? .95 : 1, -.62); if (o.style === 'bald') [-1, 1].forEach((s) => { blob(s * .56, .05, -.18, .16, .2, .26); });
    if (['bun', 'pig', 'curl'].includes(o.style)) { [[-.34, .4, .36, .27], [0, .47, .4, .26], [.34, .4, .36, .27]].forEach(([x, y, z, r]) => blob(x, y, z, r, .15, .17)); }
    if (o.style === 'bun') { blob(0, .02, -.68, .24, .24, .2); [-1, 1].forEach((s) => blob(s * .6, -.02, .14, .08, .2, .12)); }
    if (o.style === 'pig') [-1, 1].forEach((s) => { blob(s * .74, -.06, -.12, .2, .3, .2).rotation.z = s * .35; blob(s * .66, .2, -.1, .1, .1, .1, mat('#e2483a')); });
    if (o.style === 'curl') for (let i = 0; i < 15; i++) { const a = i / 15 * 6.28; blob(Math.sin(a) * .56, .32 + (i % 2) * .12, Math.cos(a) * .48 - .1, .2, .2, .2); } if (o.style === 'curl') { blob(0, .6, -.05, .4, .22, .38); [-1, 1].forEach((s) => blob(s * .62, -.02, -.16, .16, .24, .22)); }
    if (o.style === 'spike') [[-.36, .42, .34, .5], [-.1, .5, .4, .2], [.2, .48, .38, -.25], [.42, .38, .3, -.55]].forEach(([x, y, z, r]) => { const q = blob(x, y, z, .16, .2, .13); q.rotation.z = r; }); if (o.style === 'spike') { const q = blob(.06, .72, -.05, .1, .18, .1); q.rotation.z = -.4; }
    if (o.style === 'short') [-1, 1].forEach((s) => blob(s * .6, .0, .02, .07, .16, .14));
    if (o.stash) [-1, 1].forEach((s) => { const g = new T.Group(); on(h, g, s * .13, -.25, .64); h.add(g); const m = mesh(g, G.sph, mat(o.stash)); m.scale.set(.12, .05, .045); m.rotation.z = s * -.25; });
    if (o.glass) [-1, 1].forEach((s) => { const g = new T.Group(); on(h, g, s * .4, -.03, .68); h.add(g); mesh(g, new T.TorusGeometry(.155, .018, 8, 32), mat('#3a2a24')); });
    // หมวก
    if (o.hat === 'chef') { const w = mat('#fffdf6', { roughness: .8 }); mesh(h, G.cyl, w, 0, .6, -.06).scale.set(.44, .26, .44); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; blob(Math.cos(a) * .3, .86, Math.sin(a) * .3 - .06, .26, .22, .26, w); } blob(0, .98, -.06, .32, .2, .32, w); }
    if (o.hat === 'cap') { const m = mat(o.capc, { roughness: .6 }); const c = mesh(h, G.cap, m, 0, .2, -.04); c.scale.set(.68, .42, .66); c.rotation.x = -.12; const tp = blob(0, .58, -.02, .76, .2, .74, m); tp.rotation.x = .14; const bn = mesh(h, new T.TorusGeometry(.655, .055, 10, 40), mat('#ffcb45'), 0, .3, .0); bn.rotation.x = Math.PI / 2 - .1; bn.scale.y = .97; const vs = blob(0, .25, .52, .44, .045, .3, mat('#2b2523', { roughness: .2 })); vs.rotation.x = .28; blob(0, .46, .69, .09, .09, .04, mat('#fff0b8', { metalness: .4, roughness: .25 })); brows.forEach((b) => { b.visible = false; }); }
    if (o.small) { const w = new T.Group(); root.add(w); w.scale.setScalar(o.small); w.add(B); }
    anim(root, eyes, B); root.head = h; root.arm = (i, z) => { arms[i].rotation.z = z; }; root.reach = (i, x) => { arms[i].rotation.set(x, 0, .25); }; root.happy = (v) => { op.visible = v; line.visible = !v; }; if (['student', 'girl', 'aunt'].includes(id)) root.happy(true); return bake(root);
  }
  function cat() {
    const root = new T.Group(), B = move(new T.Group()); root.add(B); const f = mat('#ffb25c', { roughness: .7 }), w = mat('#fff4e2', { roughness: .7 }), s2 = mat('#e0823a', { roughness: .7 }), bl = (p, x, y, z, a, b, c, m = f) => { const q = mesh(p, G.sph, m, x, y, z); q.scale.set(a, b, c); return q; };
    bl(B, 0, .26, -.05, .25, .28, .26); bl(B, 0, .24, .1, .16, .2, .14, w); [-1, 1].forEach((s) => { bl(B, s * .12, .06, .17, .08, .06, .11, w); bl(B, s * .2, .1, -.02, .1, .1, .16); });
    const tail = move(new T.Group()); tail.position.set(.1, .14, -.26); B.add(tail); mesh(tail, new T.TubeGeometry(new T.CatmullRomCurve3([[0, 0, 0], [.2, .02, -.08], [.34, .18, -.06], [.32, .42, 0]].map((p) => new T.Vector3(...p))), 20, .055, 10), f); bl(tail, .32, .43, 0, .065, .08, .065, w);
    const h = move(new T.Group()); h.position.set(0, .68, .04); B.add(h); bl(h, 0, 0, 0, .36, .31, .32); [-1, 1].forEach((s) => { const e = mesh(h, new T.ConeGeometry(.13, .22, 20), f, s * .22, .28, 0); e.rotation.z = -s * .3; const i = mesh(h, new T.ConeGeometry(.075, .14, 16), PINK, s * .215, .27, .055); i.rotation.z = -s * .3; }); bl(h, 0, -.1, .24, .15, .1, .1, w); bl(h, 0, -.04, .335, .032, .024, .02, PINK); [-.1, 0, .1].forEach((x) => { const q = bl(h, x, .235, .2, .022, .075, .03, s2); q.rotation.x = -.7; });
    const eyes = [-1, 1].map((s) => { const e = move(new T.Group()); e.position.set(s * .15, .03, .285); e.rotation.y = s * .42; h.add(e); mesh(e, G.sph, INK).scale.set(.052, .072, .022); mesh(e, G.sph, SHINE, .015, .028, .018).scale.set(.018, .022, .008); return e; });
    [-1, 1].forEach((s) => { const m = mesh(h, new T.TorusGeometry(.035, .009, 6, 14, Math.PI), INK, s * .034, -.08, .34); m.rotation.z = Math.PI; bl(h, s * .24, -.09, .2, .05, .03, .03, PINK); }); const c = mesh(B, new T.TorusGeometry(.17, .03, 8, 24), mat('#e2483a'), 0, .44, .02); c.rotation.x = Math.PI / 2; bl(B, 0, .41, .2, .045, .045, .045, mat('#ffcb45', { metalness: .4, roughness: .25 }));
    anim(root, eyes, B); root.head = h; const idle = root.idle; root.idle = (t) => { idle(t); tail.rotation.z = Math.sin(t * 1.8) * .18; }; return bake(root);
  }
  return { mat, mesh, rbox, G, person, cat, tex, bake, move };
}
