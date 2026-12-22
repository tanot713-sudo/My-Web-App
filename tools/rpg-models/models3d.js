/* models3d.js — โมเดล low-poly (three.js รุ่นใน vendor/three) สร้างด้วยโค้ด เรนเดอร์เป็นสไปรต์ 8 ทิศ
   ใช้ที่ build เท่านั้น (tools/rpg-models/render-sprites.mjs) — หน้าเกมไม่โหลดไฟล์นี้และไม่โหลด three.js
   ชีท: 8 แถว (ทิศ) x คอลัมน์ตามท่า (idle 4 · walk 6 · atk n · die n · hit 2) เฟรมละ 128px */
(function (root) {
  const FRAME = 128, DIRS = 8;
  const ANIMS = [["idle", 4], ["walk", 6], ["atk", 8]];
  const COLS = ANIMS.reduce((a, b) => a + b[1], 0);

  const col = (hex) => new THREE.Color(hex); // three รุ่นใหม่แปลง sRGB → เชิงเส้นให้เอง
  function mat(color, o) {
    const p = Object.assign({ roughness: 0.7, metalness: 0.1, flatShading: false }, o || {});
    p.color = col(color); if (p.emissive != null) p.emissive = col(p.emissive);
    return new THREE.MeshStandardMaterial(p);
  }
  function add(parent, geo, color, x, y, z, o) {
    const m = new THREE.Mesh(geo, mat(color, o)); m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const sph = (r, ws, hs, a, b, c, d) => new THREE.SphereGeometry(r, ws || 14, hs || 10, a, b, c, d);
  const cyl = (rt, rb, h, s) => new THREE.CylinderGeometry(rt, rb, h, s || 12);
  const cone = (r, h, s) => new THREE.ConeGeometry(r, h, s || 6);
  const pivot = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  // ท่อนแขนขา: ห้อยลงจากจุดหมุน (แกน -Y)
  function limb(parent, len, rTop, rBot, color, o) {
    add(parent, cyl(rTop, rBot, len, 8), color, 0, -len / 2, 0, o);
    add(parent, sph(rTop * 1.02, 8, 6), color, 0, 0, 0, o);
  }

  // ---------- มนุษย์ (นักรบ / กุมภัณฑ์) ----------
  function humanoid(o) {
    const root = new THREE.Group(), P = {};
    const th = o.thick || 1;
    P.body = pivot(root, 0, 0, 0);
    // ขา: ต้นขา -> เข่า -> หน้าแข้ง -> รองเท้า
    ["L", "R"].forEach((sd) => {
      const x = sd === "L" ? -0.11 : 0.11;
      const hip = P["leg" + sd] = pivot(P.body, x, 0.9 * (o.legS || 1), 0); hip.scale.y = o.legS || 1;
      limb(hip, 0.42, 0.078 * th, 0.064 * th, o.thigh);
      const knee = P["knee" + sd] = pivot(hip, 0, -0.42, 0);
      limb(knee, 0.42, 0.062 * th, 0.05 * th, o.shin);
      add(knee, box(0.12, 0.09, 0.26), o.boots, 0, -0.45, 0.05);
      if (o.plate) add(knee, sph(0.07, 7, 5), o.plateTrim || o.plate, 0, 0.0, 0.05);
    });
    // เอว + ลำตัว
    P.torso = pivot(P.body, 0, 0.9 * (o.legS || 1), 0);
    P.torso.rotation.x = o.hunch || 0; P.torso.userData.h = o.hunch || 0;
    const waist = add(P.torso, cyl(0.2 * th, 0.18 * th, 0.14, 8), o.belt, 0, 0.04, 0); waist.scale.z = 0.72;
    const chest = add(P.torso, cyl(0.27 * th, 0.2 * th, 0.5, 8), o.cloth, 0, 0.36, 0); chest.scale.z = 0.7;
    if (o.belly) { const b = add(P.torso, sph(0.2, 8, 6), o.cloth, 0, 0.16, 0.05); b.scale.set(1.05, 0.9, 0.95); }
    if (o.plate) {
      const cp = add(P.torso, cyl(0.285, 0.21, 0.36, 8), o.plate, 0, 0.45, 0.012, { metalness: 0.35, roughness: 0.45 }); cp.scale.z = 0.74;
      add(P.torso, cyl(0.1, 0.13, 0.08, 8), o.plate, 0, 0.66, 0, { metalness: 0.35 });
      add(P.torso, box(0.1, 0.1, 0.02), o.trim, 0, 0.45, 0.205, { metalness: 0.5 });
    }
    // ผ้าเตี่ยว/ทาบาร์ดห้อยจากเอว
    const skirt = add(P.torso, cyl(0.2 * th, 0.3 * th, 0.34, 8), o.skirt, 0, -0.14, 0, { side: THREE.DoubleSide, roughness: 0.9 }); skirt.scale.z = 0.8;
    if (o.robe) { const rb = add(P.torso, cyl(0.2 * th, 0.36 * th, 0.92, 12), o.robe, 0, -0.38, 0, { side: THREE.DoubleSide, roughness: 0.9 }); rb.scale.z = 0.85; skirt.visible = false;
      add(P.torso, cyl(0.2 * th, 0.205 * th, 0.05, 12), o.trim || 0xe0c060, 0, -0.06, 0, { metalness: 0.4 }).scale.z = 0.8; }
    if (o.skirtShort) { skirt.scale.set(0.9, 0.55, 0.8); skirt.position.y = -0.04; }
    // หัว
    P.head = pivot(P.torso, 0, 0.7, 0.0);
    P.head.position.z = o.hunch ? 0.06 : 0;
    const hr = o.headR || 0.13;
    add(P.head, sph(hr, 10, 8), o.skin, 0, 0.1, 0);
    if (o.helm) {
      const h = add(P.head, cyl(hr + 0.035, hr + 0.04, 0.26, 10), o.helm, 0, 0.1, 0, { metalness: 0.4, roughness: 0.4 });
      add(P.head, sph(hr + 0.036, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), o.helm, 0, 0.23, 0, { metalness: 0.4, roughness: 0.4 });
      add(P.head, box(0.17, 0.025, 0.02), 0x14100c, 0, 0.14, hr + 0.04);
      add(P.head, box(0.025, 0.12, 0.02), 0x14100c, 0, 0.1, hr + 0.04);
      P.plume = pivot(P.head, 0, 0.34, -0.02);
      add(P.plume, box(0.04, 0.12, 0.3), o.plume, 0, 0.04, -0.12).rotation.x = 0.35;
    } else if (o.bear) {
      // หัวหมี: หัวกลม จมูกยื่น หูกลม ตาเหลือง เขี้ยว
      const sn = add(P.head, sph(0.1, 10, 8), o.snout || 0x8a6a48, 0, 0.04, hr + 0.04); sn.scale.set(1, 0.8, 1.2);
      add(P.head, sph(0.032, 7, 6), 0x1a1010, 0, 0.075, hr + 0.15);
      [-1, 1].forEach((sg) => {
        add(P.head, sph(0.06, 8, 6), o.skin, sg * 0.13, 0.26, -0.02);
        add(P.head, sph(0.03, 6, 5), o.eye || 0xffcc33, sg * 0.07, 0.15, hr - 0.005, { emissive: o.eye || 0xffcc33 });
        add(P.head, cone(0.014, 0.06, 4), 0xf4efe0, sg * 0.04, -0.03, hr + 0.12).rotation.x = Math.PI;
      });
    } else {
      add(P.head, sph(0.025, 6, 5), 0xf2f2e8, -0.055, 0.12, hr - 0.01);
      add(P.head, sph(0.025, 6, 5), 0xf2f2e8, 0.055, 0.12, hr - 0.01);
      add(P.head, sph(0.012, 5, 4), 0x161006, -0.055, 0.12, hr + 0.012);
      add(P.head, sph(0.012, 5, 4), 0x161006, 0.055, 0.12, hr + 0.012);
      add(P.head, cone(0.03, 0.09, 4), o.skin, 0, 0.07, hr).rotation.x = Math.PI / 2; // จมูก
      if (o.ears) {
        [-1, 1].forEach((sg) => { const e = add(P.head, cone(0.07, 0.3, 4), o.skin, sg * 0.26, 0.14, 0); e.rotation.z = -sg * 1.45; e.scale.z = 0.4; });
        add(P.head, box(0.1, 0.03, 0.02), 0xeeeecc, 0, 0.0, hr).rotation.z = 0; // ฟัน
      }
    }
    if (o.hat) { // หมวกพ่อมด
      add(P.head, cyl(0.27, 0.27, 0.025, 14), o.hat, 0, 0.2, 0, { roughness: 0.9 });
      const cn = add(P.head, cone(0.16, 0.46, 10), o.hat, 0, 0.45, -0.03, { roughness: 0.9 }); cn.rotation.x = -0.18;
      add(P.head, cyl(0.17, 0.17, 0.04, 12), o.trim || 0xe0c060, 0, 0.23, 0, { metalness: 0.4 });
    }
    if (o.beard) { const bd = add(P.head, cone(0.1, 0.28, 7), o.beard, 0, -0.1, 0.07); bd.rotation.x = Math.PI; bd.scale.z = 0.6; }
    if (o.hood) { // ฮู้ด: โดมคลุมหัว + หางผ้าด้านหลัง
      add(P.head, sph(hr + 0.04, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), o.hood, 0, 0.16, -0.01, { roughness: 0.95, side: THREE.DoubleSide });
      const tl = add(P.head, cone(0.14, 0.3, 7), o.hood, 0, 0.02, -0.12, { roughness: 0.95 }); tl.rotation.x = Math.PI * 0.62; tl.scale.z = 0.7;
    }
    if (o.mask) add(P.head, box(0.19, 0.075, 0.05), o.mask, 0, 0.03, hr - 0.015, { roughness: 0.9 });
    // แขน: ไหล่ -> ศอก -> มือ
    ["L", "R"].forEach((sd) => {
      const x = sd === "L" ? -0.34 * th : 0.34 * th;
      const sh = P["arm" + sd] = pivot(P.torso, x, 0.58, 0);
      if (o.plate) add(sh, sph(0.125, 8, 6), o.plate, 0, 0.02, 0, { metalness: 0.35, roughness: 0.45 }).scale.set(1.1, 0.8, 1.1);
      if (o.plate) add(sh, cyl(0.13, 0.12, 0.035, 8), o.trim, 0, -0.03, 0, { metalness: 0.5 });
      if (o.rocks) add(sh, new THREE.DodecahedronGeometry(o.rockR || 0.11, 0), o.rocks, 0, 0.04, 0, { flatShading: true, roughness: 0.95, metalness: 0 }).scale.set(1.1, 0.8, 1);
      limb(sh, 0.3, 0.052 * th, 0.044 * th, o.sleeve);
      const el = P["fore" + sd] = pivot(sh, 0, -0.3, 0);
      limb(el, 0.28, 0.046 * th, 0.038 * th, o.plate ? o.plate : o.skin, o.plate ? { metalness: 0.3 } : null);
      add(el, sph(0.05 * th, 7, 5), o.plate ? o.plate : o.skin, 0, -0.3, 0);
      if (o.claws) for (let i = -1; i <= 1; i++) add(el, cone(0.014, 0.1, 4), 0xeeeadc, i * 0.03, -0.37, 0.02).rotation.x = Math.PI;
    });
    if (o.spines) for (let i = 0; i < 4; i++) add(P.torso, new THREE.DodecahedronGeometry(0.085 + 0.025 * (i % 2), 0), o.spines, (i % 2 ? 0.08 : -0.08), 0.12 + i * 0.13, -0.2, { flatShading: true, roughness: 0.95, metalness: 0 });
    if (o.mane) { const mn = add(P.torso, sph(0.3, 10, 8), o.mane, 0, 0.58, -0.02, { roughness: 1 }); mn.scale.set(1.35, 0.7, 0.95); }
    // อาวุธ: ใบดาบ/กระบองยื่นต่อจากปลายแขนขวา (แกน -Y)
    P.weapon = pivot(P.foreR, 0, -0.3, 0);
    if (o.weapon === "sword") {
      add(P.weapon, cyl(0.02, 0.02, 0.14, 6), 0x3a2414, 0, -0.04, 0);
      add(P.weapon, sph(0.035, 6, 5), o.trim, 0, 0.04, 0, { metalness: 0.6 });
      add(P.weapon, box(0.24, 0.035, 0.05), o.trim, 0, -0.12, 0, { metalness: 0.6 });
      add(P.weapon, box(0.055, 0.7, 0.012), 0xe6ecf2, 0, -0.5, 0, { metalness: 0.75, roughness: 0.25 });
      add(P.weapon, box(0.012, 0.6, 0.016), 0xaeb8c4, 0, -0.5, 0, { metalness: 0.75, roughness: 0.3 });
      add(P.weapon, cone(0.0275, 0.1, 4), 0xe6ecf2, 0, -0.9, 0, { metalness: 0.75, roughness: 0.25 }).rotation.x = Math.PI;
    } else if (o.weapon === "club") {
      add(P.weapon, cyl(0.03, 0.05, 0.5, 6), 0x7a5230, 0, -0.2, 0);
      if (o.rockClub) add(P.weapon, new THREE.DodecahedronGeometry(0.12, 0), 0x6d665b, 0, -0.5, 0, { flatShading: true, roughness: 0.95, metalness: 0 }); else add(P.weapon, sph(0.1, 7, 6), 0x5e3d20, 0, -0.5, 0);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; add(P.weapon, cone(0.025, 0.07, 4), 0xbfb9a8, Math.cos(a) * 0.1, -0.5, Math.sin(a) * 0.1).rotation.z = -Math.cos(a) * 1.57; }
    }
    if (o.weapon === "staff") { // ไม้เท้า: ตั้งตรงขึ้นฟ้าเมื่อยืน (หมุนชดเชยท่อนแขน)
      const sg = pivot(P.weapon, 0, 0, 0); sg.rotation.x = 2.2; P.staffG = sg;
      add(sg, cyl(0.025, 0.03, 1.5, 7), 0x6b4a2a, 0, 0.45, 0);
      add(sg, new THREE.TorusGeometry(0.07, 0.015, 5, 10), o.trim || 0xe0c060, 0, 1.22, 0, { metalness: 0.5 });
      const cr = add(sg, new THREE.OctahedronGeometry(0.085, 0), o.stone || 0x66ccff, 0, 1.32, 0, { emissive: o.stone || 0x66ccff, emissiveIntensity: 0.7, roughness: 0.2, flatShading: true }); cr.scale.set(0.8, 1.55, 0.8);
    } else if (o.weapon === "dagger") {
      const dg = (par) => { add(par, cyl(0.02, 0.02, 0.1, 6), 0x2a1a10, 0, -0.03, 0); add(par, box(0.14, 0.03, 0.04), 0x8a8a92, 0, -0.1, 0, { metalness: 0.6 });
        add(par, box(0.045, 0.3, 0.012), 0xdfe5ec, 0, -0.27, 0, { metalness: 0.8, roughness: 0.25 }); add(par, cone(0.0225, 0.08, 4), 0xdfe5ec, 0, -0.46, 0, { metalness: 0.8 }).rotation.x = Math.PI; };
      dg(P.weapon); P.weaponL = pivot(P.foreL, 0, -0.3, 0); dg(P.weaponL);
    } else if (o.weapon === "bow") {
      const bg = pivot(P.foreL, 0, -0.3, 0); P.bowG = bg;
      const bw = pivot(bg, 0, 0, 0); bw.rotation.y = -Math.PI / 2;
      const arc = add(bw, new THREE.TorusGeometry(0.42, 0.018, 5, 16, Math.PI), 0x7a4e26, 0, 0, 0); arc.rotation.z = -Math.PI / 2; arc.scale.set(1, 1, 0.9);
      add(bw, cyl(0.004, 0.004, 0.84, 4), 0xe8e4d0, 0, 0, 0);
      P.arrowG = pivot(P.foreR, 0, -0.3, 0);
      const ar = pivot(P.arrowG, 0, 0, 0); P.arrow = ar; ar.rotation.x = Math.PI / 2; // ลูกศรชี้ไปข้างหน้าเมื่อชดเชยท่อนแขน
      add(ar, cyl(0.008, 0.008, 0.55, 5), 0xc9b98a, 0, 0.1, 0); add(ar, cone(0.022, 0.07, 4), 0xcfd6dd, 0, 0.4, 0, { metalness: 0.7 });
      add(ar, box(0.06, 0.07, 0.004), 0xd24a3a, 0, -0.12, 0); ar.visible = false;
      // กระบอกลูกธนูที่หลัง
      const qv = pivot(P.torso, 0.1, 0.45, -0.22); qv.rotation.z = 0.35;
      add(qv, cyl(0.07, 0.06, 0.42, 8), 0x5a3a1e, 0, 0.05, 0);
      for (let i = 0; i < 4; i++) add(qv, cyl(0.007, 0.007, 0.22, 4), 0xc9b98a, (i - 1.5) * 0.028, 0.34, 0); 
      for (let i = 0; i < 4; i++) add(qv, box(0.03, 0.05, 0.004), 0xd24a3a, (i - 1.5) * 0.028, 0.44, 0);
    }
    if (o.shield) {
      const s = pivot(P.foreL, -0.1, -0.16, 0.05);
      const body = add(s, sph(1, 12, 8), o.sleeve, 0, 0, 0); body.scale.set(0.035, 0.3, 0.22);
      const rim = add(s, new THREE.TorusGeometry(0.22, 0.016, 5, 14), o.trim, 0, 0, 0, { metalness: 0.5 }); rim.rotation.y = Math.PI / 2; rim.scale.set(1, 1.35, 1);
      add(s, sph(0.06, 8, 6), o.trim, -0.04, 0, 0, { metalness: 0.55 });
      add(s, box(0.012, 0.3, 0.05), o.trim, -0.035, 0, 0, { metalness: 0.5 });
    }
    if (o.cape) {
      P.cape = pivot(P.torso, 0, 0.64, -0.17);
      add(P.cape, box(0.44, 0.78, 0.025), o.cape, 0, -0.39, -0.01, { roughness: 0.95 });
    }
    root.scale.setScalar(o.scale || 1);
    root.userData.weapon = o.weapon || null; root.userData.parts = P; root.userData.kind = "humanoid"; root.userData.style = o.style || { bob: 0.05, arm: 1, twist: 0.1 };
    return root;
  }


  // ---------- เหรา: ลำตัว + หัว 8 ตา + ขา 8 ข้อ ----------
  function hera(o) {
    const root = new THREE.Group(), P = {};
    P.body = pivot(root, 0, 0, 0);
    const ab = add(P.body, sph(0.3, 14, 10), o.color, 0, 0.5, -0.34); ab.scale.set(1, 0.85, 1.25);
    add(P.body, sph(0.12, 8, 6), o.mark, 0, 0.74, -0.34).scale.set(0.8, 0.4, 1.5);
    const th = add(P.body, sph(0.2, 12, 8), o.dark, 0, 0.46, 0.1); th.scale.set(1, 0.8, 1.1);
    P.head = pivot(P.body, 0, 0.45, 0.28);
    add(P.head, sph(0.13, 10, 8), o.dark, 0, 0, 0);
    [-1, 1].forEach((sg) => {
      add(P.head, sph(0.04, 7, 6), o.eye, sg * 0.05, 0.05, 0.11, { emissive: o.eye });
      add(P.head, sph(0.022, 6, 5), o.eye, sg * 0.095, 0.03, 0.09, { emissive: o.eye });
      add(P.head, sph(0.016, 6, 5), o.eye, sg * 0.03, 0.095, 0.1, { emissive: o.eye });
      add(P.head, sph(0.016, 6, 5), o.eye, sg * 0.075, 0.09, 0.08, { emissive: o.eye });
      add(P.head, cone(0.025, 0.12, 5), 0xe8e0c8, sg * 0.055, -0.09, 0.1).rotation.x = Math.PI;
    });
    P.legs = [];
    const zs = [0.2, 0.08, -0.06, -0.2], fs = [0.9, 0.35, -0.3, -0.85], ph = [0, Math.PI, Math.PI, 0];
    [1, -1].forEach((side) => zs.forEach((z, i) => {
      const hip = pivot(P.body, side * 0.15, 0.4, z + 0.05), up = pivot(hip, 0, 0, 0), knee = pivot(up, 0, -0.42, 0);
      limb(up, 0.42, 0.04, 0.03, o.leg); limb(knee, 0.67, 0.03, 0.012, o.leg2 || o.leg);
      add(knee, sph(0.032, 6, 5), o.mark, 0, 0, 0);
      P.legs.push({ hip, up, knee, side, f: fs[i], ph: ph[i] + (side > 0 ? 0 : Math.PI) });
    }));
    root.scale.setScalar(o.scale || 1);
    root.userData.parts = P; root.userData.kind = "hera";
    return root;
  }

  // ---------- ลูกนาค ----------
  function naga(o) {
    const root = new THREE.Group(), P = {};
    add(root, cyl(0.62, 0.66, 0.05, 20), o.dark, 0, 0.01, 0, { transparent: true, opacity: 0.55, roughness: 0.2, flatShading: false });
    P.blob = pivot(root, 0, 0, 0);
    const shell = add(P.blob, sph(0.52, 18, 12), o.color, 0, 0.42, 0, { roughness: 0.18, metalness: 0.0, transparent: true, opacity: 0.82, emissive: o.glow, emissiveIntensity: 0.3, flatShading: false });
    shell.scale.set(1, 0.95, 1);
    const core = add(P.blob, sph(0.3, 12, 8), o.dark, 0, 0.3, 0, { roughness: 0.4, transparent: true, opacity: 0.75, emissive: o.glow, emissiveIntensity: 0.4, flatShading: false });
    core.scale.set(1, 0.95, 1);
    if (o.crystal) {
      [[-0.14, 0.66, 0.0, 0.1], [0.17, 0.6, -0.1, 0.08], [0.0, 0.74, 0.12, 0.07]].forEach((c) => add(P.blob, new THREE.OctahedronGeometry(c[3], 0), o.crystal, c[0], c[1], c[2], { emissive: o.crystal, emissiveIntensity: 0.65, roughness: 0.2, flatShading: true }).scale.set(0.7, 1.7, 0.7));
      [[-0.5, 0.0, 0.2, 0.13], [0.46, 0.0, 0.3, 0.1], [0.1, 0.0, -0.55, 0.12]].forEach((r) => add(root, new THREE.DodecahedronGeometry(r[3], 0), 0x6a645a, r[0], 0.07, r[2], { flatShading: true, roughness: 0.95, metalness: 0 }));
    }
    [[-0.22, 0.52, 0.12, 0.05], [0.28, 0.24, -0.15, 0.04], [0.1, 0.62, -0.2, 0.035], [-0.3, 0.2, -0.1, 0.03]].forEach((b) =>
      add(P.blob, sph(b[3], 6, 5), 0xd8ffe0, b[0], b[1], b[2], { transparent: true, opacity: 0.7, flatShading: false }));
    [-1, 1].forEach((sg) => {
      const e = add(P.blob, sph(0.115, 10, 8), 0xffffff, sg * 0.17, 0.5, 0.4, { roughness: 0.3, flatShading: false }); e.scale.set(0.9, 1.1, 0.7);
      add(P.blob, sph(0.055, 8, 6), 0x0c0f0a, sg * 0.17, 0.49, 0.47, { flatShading: false });
    });
    add(P.blob, sph(0.13, 8, 6), 0xffffff, -0.2, 0.72, 0.1, { transparent: true, opacity: 0.4, flatShading: false }).scale.set(1.2, 0.6, 1);
    root.scale.setScalar(o.scale || 1);
    root.userData.parts = P; root.userData.kind = "naga";
    return root;
  }

  const NPC_BASE = { skirtShort: true, style: { bob: 0.04, arm: 0.5, twist: 0.05 } };
  const npc = (o) => () => humanoid(Object.assign({}, NPC_BASE, o));
  const KINDS = {
    npc_villager: npc({ skin: 0xdcb48e, cloth: 0x8a6a46, skirt: 0x6a5236, sleeve: 0x8a6a46, thigh: 0x4a3a2a, shin: 0x4a3a2a, boots: 0x33261b, belt: 0x5a3e24, scale: 0.84 }),
    npc_farmer: npc({ skin: 0xd2a67e, cloth: 0x5e7a3a, skirt: 0x4a5e2e, sleeve: 0x5e7a3a, thigh: 0x6a5a3a, shin: 0x6a5a3a, boots: 0x33261b, belt: 0x6b4e30, hat: 0xd8c27a, scale: 0.86 }),
    npc_girl: npc({ skin: 0xe8c4a0, cloth: 0xc9566a, skirt: 0xc9566a, sleeve: 0xe0b894, thigh: 0xe0b894, shin: 0xe0b894, boots: 0x6b3a2a, belt: 0xf0d8a8, scale: 0.62 }),
    npc_explorer: npc({ skin: 0xc89a74, cloth: 0xa08a5a, skirt: 0x7a6a44, sleeve: 0xa08a5a, thigh: 0x5a4a32, shin: 0x5a4a32, boots: 0x3a2c20, belt: 0x4a3322, hood: 0x8a7a50, scale: 0.86 }),
    npc_smith: npc({ skin: 0xc0906c, cloth: 0x3a3430, skirt: 0x2a2622, sleeve: 0xc0906c, thigh: 0x4a4038, shin: 0x4a4038, boots: 0x221c16, belt: 0x6a4a2a, thick: 1.3, scale: 0.9 }),
    npc_cook: npc({ skin: 0xdcb48e, cloth: 0xe8e4d8, skirt: 0xe8e4d8, sleeve: 0xe8e4d8, thigh: 0x5a5448, shin: 0x5a5448, boots: 0x33261b, belt: 0xc8c0a8, hat: 0xf4f0e6, belly: true, scale: 0.86 }),
    npc_innlady: npc({ skin: 0xe0b894, cloth: 0x6a4a8a, skirt: 0x5a3e78, robe: 0x5a3e78, sleeve: 0x6a4a8a, thigh: 0x3a2a4a, shin: 0x3a2a4a, boots: 0x2a1c10, belt: 0xc9a85a, scale: 0.84 }),
    npc_trainer: npc({ skin: 0xc89a74, cloth: 0x8a3a30, skirt: 0x6a2a24, sleeve: 0x8a3a30, thigh: 0x4a4a4e, shin: 0x4a4a4e, boots: 0x2a221a, belt: 0x3a2a1a, plate: 0x7a828c, plateTrim: 0x7a828c, trim: 0xb88a3a, weapon: "sword", scale: 0.88 }),
    npc_stable: npc({ skin: 0xd2a67e, cloth: 0x7a5a3a, skirt: 0x5a432a, sleeve: 0x7a5a3a, thigh: 0x4a3a2a, shin: 0x4a3a2a, boots: 0x2a2018, belt: 0x3a2a1a, hat: 0x8a6a3a, scale: 0.86 }),
    npc_master: npc({ skin: 0xe0b894, cloth: 0x4a6a44, skirt: 0x3a5434, sleeve: 0x4a6a44, thigh: 0x3a3a2e, shin: 0x3a3a2e, boots: 0x2a2a20, belt: 0x6b4e30, hood: 0x3a5a34, trim: 0xb89a54, weapon: "bow", scale: 0.88 }),
    knight: () => humanoid({ skin: 0xd8b08c, cloth: 0x36465a, skirt: 0x36465a, sleeve: 0x36465a, thigh: 0x5d6670, shin: 0x7a838d, boots: 0x33261b,
      belt: 0x4a3322, plate: 0x8c97a2, plateTrim: 0x8c97a2, trim: 0xb88a3a, helm: 0x9aa4ae, plume: 0x7a3a2a, cape: 0x5a3a32, weapon: "sword", shield: true, rocks: 0x6f7780, rockR: 0.1, scale: 0.88 }),
    kumbhan: () => humanoid({ skin: 0x7e8c52, cloth: 0x5e4a36, skirt: 0x463826, sleeve: 0x7e8c52, thigh: 0x6f7d46, shin: 0x6f7d46, boots: 0x33261a,
      belt: 0x372818, trim: 0x8a7a5a, ears: true, headR: 0.17, thick: 0.98, legS: 0.72, belly: true, hunch: 0.3, style: { bob: 0.1, arm: 1.5, twist: 0.2 }, skirtShort: true, weapon: "club", rockClub: true, rocks: 0x6a645a, rockR: 0.09, scale: 0.8 }),
    naga: () => naga({ color: 0x6fae88, dark: 0x2f5c48, glow: 0x3a8f6e, crystal: 0x6fe3f0, scale: 1 }),
    mage: () => humanoid({ skin: 0xe0b894, cloth: 0x3d4a62, skirt: 0x34405a, robe: 0x34405a, sleeve: 0x3d4a62, thigh: 0x262d40, shin: 0x262d40, boots: 0x2a1c10,
      belt: 0xb08a48, trim: 0xc9a85a, hat: 0x34405a, beard: 0xd0d4da, weapon: "staff", stone: 0x5fd8e8, scale: 0.86, style: { bob: 0.04, arm: 0.8, twist: 0.08 } }),
    rogue: () => humanoid({ skin: 0xd8b090, cloth: 0x37332e, skirt: 0x26231f, sleeve: 0x37332e, thigh: 0x2c2926, shin: 0x2c2926, boots: 0x1c1a16,
      belt: 0x5a3e24, trim: 0x8a877e, hood: 0x45403a, mask: 0x26231f, weapon: "dagger", skirtShort: true, scale: 0.84, style: { bob: 0.07, arm: 1.2, twist: 0.14 } }),
    archer: () => humanoid({ skin: 0xe0b894, cloth: 0x5a6a44, skirt: 0x46563a, sleeve: 0x5a6a44, thigh: 0x5a4a32, shin: 0x5a4a32, boots: 0x3a2c20,
      belt: 0x6b4e30, trim: 0xb89a54, hood: 0x4a5a3a, weapon: "bow", skirtShort: true, scale: 0.85, style: { bob: 0.06, arm: 0.9, twist: 0.1 } }),
    pret: () => humanoid({ skin: 0x8a9684, cloth: 0x4a463c, skirt: 0x3a372e, sleeve: 0x5a564a, thigh: 0x4a4a3e, shin: 0x4a4a3e, boots: 0x2a261c,
      belt: 0x2a261c, hunch: 0.38, headR: 0.15, legS: 0.95, skirtShort: true, weapon: null, rocks: 0x77716a, rockR: 0.09, scale: 0.9, style: { bob: 0.03, arm: 0.3, twist: 0.12, fwd: true } }),
    kochasi: () => humanoid({ skin: 0x5e4e42, cloth: 0x5e4e42, skirt: 0x4c4036, sleeve: 0x5e4e42, thigh: 0x52453a, shin: 0x52453a, boots: 0x33291f,
      belt: 0x33291f, bear: true, snout: 0x8a7a68, mane: 0x4c4036, rocks: 0x77716a, rockR: 0.17, spines: 0x6d675f, claws: true, hunch: 0.5, headR: 0.19, thick: 1.6, legS: 0.85, belly: true, skirtShort: true, weapon: null, scale: 0.95, style: { bob: 0.08, arm: 1.4, twist: 0.2 } }),
    hera0: () => hera({ color: 0x3a3631, dark: 0x27241f, mark: 0x6fd8e8, leg: 0x4a443c, eye: 0xff3030, scale: 0.92 }),
    hera1: () => hera({ color: 0x8a5a34, dark: 0x4a2e1a, mark: 0xffb347, leg: 0x6a4428, leg2: 0x33200f, eye: 0xffe040, scale: 1.0 }),
    hera2: () => hera({ color: 0x5f98b8, dark: 0x2e5470, mark: 0xdff4ff, leg: 0x7fb8d8, leg2: 0x3f6f8a, eye: 0x9affff, scale: 1.05 }),
  };

  // ---------- ท่าทาง ----------
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = (k) => k * k * (3 - 2 * k);
  function poseBase(model, state, t) {
    const P = model.userData.parts, s = Math.sin(t * Math.PI * 2);
    model.rotation.x = 0; model.rotation.z = 0; model.position.y = 0;
    if (model.userData.kind === "hera") {
      const b = P.body; b.position.set(0, 0, 0); b.rotation.set(0, 0, 0);
      const setLeg = (L, sw, lift, bend) => { L.hip.rotation.y = -L.side * (L.f + sw); L.up.rotation.z = L.side * (Math.PI / 2 + 0.61 + lift); L.knee.rotation.z = L.side * (-1.88 - (bend == null ? lift * 0.6 : bend)); };
      const tp = t * Math.PI * 2;
      if (state === "walk") {
        P.legs.forEach((L) => { const a = tp + L.ph; setLeg(L, Math.sin(a) * 0.38, Math.max(0, Math.cos(a)) * 0.42); });
        b.position.y = Math.abs(Math.sin(tp * 2)) * 0.025; b.rotation.z = Math.sin(tp) * 0.035; b.rotation.y = Math.sin(tp) * 0.05;
      } else if (state === "die") {
        const k = ease(Math.min(1, t * 1.15));
        P.legs.forEach((L) => setLeg(L, 0, k * 1.0, k * 1.1)); model.rotation.z = k * Math.PI; model.position.y = k * 0.78;
      } else if (state === "atk") { // ลุกขึ้นสองขาหน้า แล้วพุ่งกัด
        let rise, lunge;
        if (t < 0.4) { rise = ease(t / 0.4); lunge = 0; } else if (t < 0.65) { rise = lerp(1, 0.1, ease((t - 0.4) / 0.25)); lunge = ease((t - 0.4) / 0.25); } else { rise = lerp(0.1, 0, ease((t - 0.65) / 0.35)); lunge = lerp(1, 0, ease((t - 0.65) / 0.35)); }
        b.rotation.x = -rise * 0.6 + lunge * 0.28; b.position.z = lunge * 0.22; b.position.y = rise * 0.12;
        P.legs.forEach((L) => { const fr = L.f > 0.8 ? rise : 0; setLeg(L, fr * 0.2, fr * 0.9, fr * 0.7); });
      } else { // idle
        P.legs.forEach((L) => { const a = tp + L.ph; setLeg(L, Math.sin(a) * 0.04, Math.max(0, Math.cos(a)) * 0.05); });
        b.position.y = Math.sin(tp) * 0.012; P.head.rotation.y = Math.sin(tp + 1) * 0.1;
      }
      return;
    }
    if (model.userData.kind === "naga") {
      const b = P.blob; let sy = 1, sxz = 1, y = 0, z = 0;
      if (state === "idle") { sy = 1 + s * 0.06; sxz = 1 - s * 0.03; }
      else if (state === "walk") { const h = Math.abs(Math.sin(t * Math.PI)); y = h * 0.28; sy = 1 + (h - 0.5) * 0.25; sxz = 1 - (h - 0.5) * 0.15; }
      else if (state === "die") { const k = ease(Math.min(1, t * 1.15)); sy = lerp(1, 0.18, k); sxz = lerp(1, 1.45, k); }
      else { const k = t < 0.4 ? t / 0.4 : t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4; z = k * 0.35; sy = 1 - k * 0.2; sxz = 1 + k * 0.2; }
      b.position.set(0, y, z); b.scale.set(sxz, sy, sxz); return;
    }
    const H = P.torso.userData.h || 0, st = model.userData.style || { bob: 0.05, arm: 1, twist: 0.1 }, c = Math.cos(t * Math.PI * 2);
    P.body.position.set(0, 0, 0); P.body.rotation.set(0, 0, 0); P.torso.rotation.set(H, 0, 0); P.head.rotation.set(0, 0, 0);
    ["legL", "legR", "kneeL", "kneeR", "armL", "armR", "foreL", "foreR"].forEach((k) => P[k].rotation.set(0, 0, 0));
    if (P.cape) P.cape.rotation.set(0.08, 0, 0);
    // ท่ายืนพื้นฐาน: เข่างอเล็กน้อย ไม่ยืนตรงแข็ง
    const crouch = () => { P.legL.rotation.x = -0.16; P.legR.rotation.x = -0.1; P.kneeL.rotation.x = 0.32; P.kneeR.rotation.x = 0.22; P.body.position.y = -0.045; };
    if (state === "idle") {
      crouch();
      P.body.position.y += s * 0.014; P.body.position.x = s * 0.018; P.body.rotation.z = s * 0.025;
      P.torso.rotation.set(H + s * 0.015, 0, -s * 0.03);
      P.head.rotation.set(s * 0.03, Math.sin(t * Math.PI * 2 + 1) * 0.14, s * 0.02);
      P.armR.rotation.x = -0.5 + c * 0.03; P.foreR.rotation.x = -1.7 + s * 0.05;
      P.armL.rotation.set(-0.2 + c * 0.04, 0, 0.06); P.foreL.rotation.x = -0.9 + s * 0.06;
      if (P.cape) P.cape.rotation.x = 0.06 + s * 0.03;
    } else if (state === "walk") {
      const A = 0.75, step = Math.abs(s);
      P.legL.rotation.x = s * A - 0.08; P.legR.rotation.x = -s * A - 0.08;
      P.kneeL.rotation.x = 0.12 + Math.max(0, -s) * 1.0; P.kneeR.rotation.x = 0.12 + Math.max(0, s) * 1.0;
      P.body.position.y = -0.03 - step * st.bob * 0.6 + (1 - step) * 0.0; P.body.position.y += step * st.bob;
      P.body.rotation.z = s * 0.045; P.body.rotation.y = -s * 0.06;
      P.torso.rotation.set(H + 0.07, s * st.twist, -s * 0.04);
      P.head.rotation.set(-0.05 - step * 0.03, -s * st.twist * 0.8, s * 0.03);
      P.armL.rotation.set(-0.2 - s * 0.55 * st.arm, 0, 0.07); P.foreL.rotation.x = -0.7 - Math.max(0, s) * 0.5 * st.arm;
      P.armR.rotation.x = -0.5 + s * 0.22 * st.arm; P.foreR.rotation.x = -1.7 + Math.max(0, -s) * 0.15;
      if (P.cape) P.cape.rotation.x = 0.22 + step * 0.22 + c * 0.05;
    } else if (state === "die") { // ล้มหงายหลัง
      const k = ease(Math.min(1, t * 1.15));
      model.rotation.x = -k * 1.5; model.position.y = k * 0.12;
      P.armL.rotation.x = lerp(-0.25, -2.4, k); P.armR.rotation.x = lerp(-0.5, -2.0, k); P.foreR.rotation.x = lerp(-1.7, -0.3, k); P.foreL.rotation.x = -0.5;
      P.legL.rotation.x = k * 0.2; P.legR.rotation.x = -k * 0.2;
    } else { // โจมตี: ง้าง (ถอยหลังเล็กน้อย) แล้วถ่ายน้ำหนักพุ่งไปข้างหน้าพร้อมฟัน
      crouch();
      let sh, el, tw, lean, fwd;
      if (t < 0.4) { const k = ease(t / 0.4); sh = lerp(-0.5, -2.25, k); el = lerp(-1.7, -0.8, k); tw = lerp(0, 0.5, k); lean = lerp(0, -0.14, k); fwd = lerp(0, -0.06, k); }
      else if (t < 0.65) { const k = ease((t - 0.4) / 0.25); sh = lerp(-2.25, -0.8, k); el = lerp(-0.8, -0.2, k); tw = lerp(0.5, -0.55, k); lean = lerp(-0.14, 0.34, k); fwd = lerp(-0.06, 0.2, k); }
      else { const k = ease((t - 0.65) / 0.35); sh = lerp(-0.8, -0.5, k); el = lerp(-0.2, -1.7, k); tw = lerp(-0.55, 0, k); lean = lerp(0.34, 0, k); fwd = lerp(0.2, 0, k); }
      P.armR.rotation.x = sh; P.foreR.rotation.x = el;
      P.body.position.z = fwd; P.torso.rotation.set(H + lean, tw, 0); P.head.rotation.set(-lean * 0.5, -tw * 0.5, 0);
      P.armL.rotation.set(-0.6 - tw * 0.4, 0, 0.1); P.foreL.rotation.x = -1.0;
      const fk = t >= 0.4 && t < 0.65 ? 1 : 0.4;
      P.legL.rotation.x = -0.45 * fk; P.kneeL.rotation.x = 0.6 * fk; P.legR.rotation.x = 0.35 * fk; P.kneeR.rotation.x = 0.2;
      P.body.position.y = -0.05 - (t >= 0.4 && t < 0.65 ? 0.05 : 0);
      if (P.cape) P.cape.rotation.x = 0.1 + Math.max(0, lean) * 1.2;
    }
    // ท่าเฉพาะตัว
    const st2 = model.userData.style || {};
    if (st2.fwd && state !== "die") { // เปรต: ยื่นแขนไปข้างหน้า หัวเอียง
      P.armL.rotation.set(-1.45 + c * 0.06, 0, 0.12); P.foreL.rotation.x = -0.3;
      if (state !== "atk") { P.armR.rotation.set(-1.35 - c * 0.06, 0, -0.12); P.foreR.rotation.x = -0.35; }
      P.head.rotation.z += 0.22; P.head.rotation.x += 0.12;
    }
    if (model.userData.weapon === "bow" && state !== "die") {
      if (state === "atk") {
        let aL, aR, fR, tw, ar = t < 0.5;
        if (t < 0.5) { const k = ease(t / 0.5); aL = lerp(-0.5, -1.55, k); aR = lerp(-0.5, -1.55, k); fR = lerp(-1.7, -2.4, k); tw = lerp(0, 0.35, k); }
        else if (t < 0.62) { const k = ease((t - 0.5) / 0.12); aL = -1.55; aR = -1.55; fR = lerp(-2.4, -1.6, k); tw = 0.35; }
        else { const k = ease((t - 0.62) / 0.38); aL = lerp(-1.55, -0.5, k); aR = lerp(-1.55, -0.5, k); fR = lerp(-1.6, -1.7, k); tw = lerp(0.35, 0, k); }
        P.armL.rotation.set(aL, 0, 0); P.foreL.rotation.x = lerp(-0.9, -0.03, Math.min(1, aL / -1.55)); P.armR.rotation.x = aR; P.foreR.rotation.x = fR;
        P.torso.rotation.set(H, tw, 0); P.head.rotation.set(0, -tw * 0.7, 0); P.arrow.visible = ar;
      } else { P.armL.rotation.set(-1.0, 0, 0.08); P.foreL.rotation.x = -0.35; P.arrow.visible = false; }
      P.bowG.rotation.x = -(P.armL.rotation.x + P.foreL.rotation.x);
      P.arrowG.rotation.x = -(P.armR.rotation.x + P.foreR.rotation.x);
    }
  }

  // ท่าโดนตี (hit): ยืนนิ่งแล้วเอนหลังตามเฟรม — ใช้ท่า idle เป็นฐาน
  function pose(model, state, t) {
    if (state !== "hit") return poseBase(model, state, t);
    poseBase(model, "idle", 0);
    model.rotation.x = -0.28 * Math.sin(t * Math.PI);
  }

  // ---------- เรนเดอร์ ----------
  let R = null;
  function rig() {
    if (R) return R;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setSize(FRAME, FRAME); renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfff2e0, 0x5a5448, 0.9 * Math.PI));
    const sun = new THREE.DirectionalLight(0xfff0cc, 1.15 * Math.PI); sun.position.set(-3, 5, 4);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -1.6; sc.right = sc.top = 1.6; sc.near = 0.5; sc.far = 14; sun.shadow.bias = -0.0008;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x9db8ff, 0.3 * Math.PI); fill.position.set(4, 2, -3); scene.add(fill);
    const half = 1.05, cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 50);
    const tilt = Math.PI / 6, d = 10, ty = 0.85;
    cam.position.set(0, ty + Math.sin(tilt) * d, Math.cos(tilt) * d); cam.lookAt(0, ty, 0);
    R = { renderer, scene, cam };
    return R;
  }
  function renderFrame(model, dir, state, t, target) {
    const r = rig();
    model.rotation.order = "YXZ"; model.rotation.y = (dir * Math.PI) / 4;
    pose(model, state, t);
    if (!model.parent) r.scene.add(model);
    r.scene.children.forEach((c) => { if (c.userData && c.userData.parts) c.visible = c === model; });
    r.renderer.render(r.scene, r.cam);
    if (target) { const c = target.getContext("2d"); c.clearRect(0, 0, target.width, target.height); c.drawImage(r.renderer.domElement, 0, 0, target.width, target.height); }
    return r.renderer.domElement;
  }
  function renderSheet(kind) {
    const model = KINDS[kind](), cv = document.createElement("canvas");
    cv.width = COLS * FRAME; cv.height = DIRS * FRAME;
    const ctx = cv.getContext("2d");
    for (let d = 0; d < DIRS; d++) {
      let c = 0;
      ANIMS.forEach(([st, n]) => { for (let i = 0; i < n; i++) { renderFrame(model, d, st, i / n); ctx.drawImage(rig().renderer.domElement, c * FRAME, d * FRAME); c++; } });
    }
    rig().scene.remove(model);
    return cv;
  }

  // ชีทสำหรับเกม: layout = [["idle",4],["walk",6],["atk",n],["die",n]], rowOf[d] = แถวในชีทของทิศ d ของเกม
  // ทิศของเกม: 0=ขวา 1=ขวาล่าง 2=ลง(หน้าตรง) 3=ซ้ายล่าง 4=ซ้าย 5=ซ้ายบน 6=ขึ้น 7=ขวาบน
  function renderGameSheet(kind, layout, rowOf) {
    const model = KINDS[kind](), cols = layout.reduce((a, b) => a + b[1], 0), cv = document.createElement("canvas");
    cv.width = cols * FRAME; cv.height = DIRS * FRAME;
    const ctx = cv.getContext("2d");
    for (let d = 0; d < DIRS; d++) {
      let c = 0;
      layout.forEach(([st, n]) => { for (let i = 0; i < n; i++) { renderFrame(model, 2 - d, st, st === "die" ? (n > 1 ? i / (n - 1) : 1) : st === "hit" ? (i + 1) / (n + 1) : i / n); ctx.drawImage(rig().renderer.domElement, c * FRAME, rowOf[d] * FRAME); c++; } });
    }
    rig().scene.remove(model);
    return cv;
  }

  // ชีท NPC: เฟรมเดียวต่อคน หันหน้าตรง เรียงซ้ายไปขวาตามลำดับ kinds
  function renderNpcSheet(kinds) {
    const cv = document.createElement("canvas"); cv.width = kinds.length * FRAME; cv.height = FRAME;
    const ctx = cv.getContext("2d");
    kinds.forEach((k, i) => { const model = KINDS[k](); renderFrame(model, 0, "idle", 0); ctx.drawImage(rig().renderer.domElement, i * FRAME, 0); rig().scene.remove(model); });
    return cv;
  }

  root.MODELS3D = { renderNpcSheet, renderGameSheet, FRAME, DIRS, ANIMS, COLS, KINDS, pose, rig, renderFrame, renderSheet };
})(window);
