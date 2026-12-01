// כלי רכב — מגרש הניסוי (?test=vehicles): משטח אספלט עם מסלול תאוצה, מעגל החלקה, רמפה לקפיצה, גבעה, קונוסים לסלאלום,
// קיר בטון לבדיקת התנגשות, בניין בודד, אגם לסירות. נמצא מחוץ לעיר (מערבית ל-x=0), כדי לא להפריע לאף מערכת.
// הקרקע של המגרש (גובה, נורמל, משטח, מים) והמכשולים (מצולעים) — לפיזיקה. הכול מצויר בקוד (Canvas).
import * as THREE from 'three';

export const TG = { x: -1800, z: 2000, y: 1 };
const HALF = 700;
const RAMP = { x: 40, z0: -150, z1: -164, h: 2.0, w: 3.6 };
const LAKE = { x0: 200, x1: 460, z0: -320, z1: 120, floor: -4, level: -0.45, bank: 16 };
const HILL = { x: -330, z: -160, r: 95, h: 7 };
const PAD = { x0: -160, x1: 160, z0: -470, z1: 170 };

const smooth = (t) => t * t * (3 - 2 * t);

function lakeDepthK(lx, lz) {
  // 0 מחוץ לאגם, 1 בעומק המלא (עם גדות משופעות)
  const dx = Math.max(LAKE.x0 - lx, 0, lx - LAKE.x1), dz = Math.max(LAKE.z0 - lz, 0, lz - LAKE.z1);
  const out = Math.hypot(dx, dz);
  if (out > 0) return 0;
  const inside = Math.min(lx - LAKE.x0, LAKE.x1 - lx, lz - LAKE.z0, LAKE.z1 - lz);
  return smooth(Math.min(1, inside / LAKE.bank));
}
function localH(lx, lz) {
  let h = 0;
  // רמפה (קפיצה): עולה מ-z0 ל-z1 (נוסעים צפונה, ‎-z)
  if (Math.abs(lx - RAMP.x) < RAMP.w && lz < RAMP.z0 && lz > RAMP.z1) h = Math.max(h, (RAMP.h * (RAMP.z0 - lz)) / (RAMP.z0 - RAMP.z1));
  // גבעה חלקה
  const dh = Math.hypot(lx - HILL.x, lz - HILL.z) / HILL.r;
  if (dh < 1) h += HILL.h * Math.pow(Math.cos(dh * Math.PI * 0.5), 2);
  const k = lakeDepthK(lx, lz);
  if (k > 0) h = h * (1 - k) + (LAKE.floor + 0.2) * k;
  // שפת המגרש: יורדת לאט מעבר ל-HALF (מראה של רמה)
  const edge = Math.max(Math.abs(lx), Math.abs(lz)) - HALF;
  if (edge > 0) h -= edge * 0.4;
  return h;
}

export function createTestGround() {
  const root = new THREE.Group();
  root.name = 'vehicles-testground';
  root.position.set(TG.x, TG.y, TG.z);
  const polys = [];
  const inside = (x, z) => Math.abs(x - TG.x) < HALF + 300 && Math.abs(z - TG.z) < HALF + 300;
  const height = (x, z) => TG.y + localH(x - TG.x, z - TG.z);
  const normal = (x, z) => {
    const e = 0.4;
    const hx = height(x + e, z) - height(x - e, z), hz = height(x, z + e) - height(x, z - e);
    const l = Math.hypot(hx, 2 * e, hz);
    return [-hx / l, (2 * e) / l, -hz / l];
  };
  const surface = (x, z) => {
    const lx = x - TG.x, lz = z - TG.z;
    if (lakeDepthK(lx, lz) > 0.02) return 'sand';
    if (lx > PAD.x0 && lx < PAD.x1 && lz > PAD.z0 && lz < PAD.z1) return 'asphalt';
    if (Math.abs(lx - RAMP.x) < RAMP.w && lz < RAMP.z0 && lz > RAMP.z1) return 'asphalt';
    return 'grass';
  };
  const water = (x, z) => (lakeDepthK(x - TG.x, z - TG.z) > 0.01 ? TG.y + LAKE.level : null);

  // ---------- הציור ----------
  const tex = (w, h, draw, rep) => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rep) t.repeat.set(rep[0], rep[1]);
    t.anisotropy = 8;
    return t;
  };
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const asphaltTex = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#3a3d41'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) {
      const v = 40 + rnd() * 40;
      g.fillStyle = `rgba(${v},${v + 2},${v + 5},${0.25 + rnd() * 0.4})`;
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
    }
    g.strokeStyle = 'rgba(20,22,24,0.35)'; g.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) { g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
  }, [40, 80]);
  const grassTex = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#7fa65a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 30000; i++) {
      const t = rnd();
      g.fillStyle = t < 0.5 ? `rgba(90,130,60,${0.3 + rnd() * 0.4})` : t < 0.85 ? `rgba(150,180,95,${0.25 + rnd() * 0.3})` : `rgba(184,168,106,${0.3 + rnd() * 0.3})`;
      g.fillRect(rnd() * w, rnd() * h, 1, 2 + rnd() * 3);
    }
  }, [120, 120]);
  // קרקע עם גובה (גבעה, אגם, שפה) — צבע לקודקוד: דשא, חול בגדות
  const N = 160, S = (HALF + 280) * 2;
  const gg = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2);
  const gp = gg.attributes.position;
  const cols = [];
  const sand = new THREE.Color('#e3cfa0'), grassC = new THREE.Color('#ffffff'), dry = new THREE.Color('#d9cf9a');
  const cc = new THREE.Color();
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i);
    gp.setY(i, localH(x, z) - 0.02);
    const k = lakeDepthK(x, z);
    const dh = Math.hypot(x - HILL.x, z - HILL.z) / HILL.r;
    cc.copy(grassC);
    if (dh < 1) cc.lerp(dry, (1 - dh) * 0.6);
    if (k > 0 || lakeDepthK(x - Math.sign(x - 330) * 8, z) > 0) cc.copy(sand);
    cols.push(cc.r, cc.g, cc.b);
  }
  gg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ map: grassTex, vertexColors: true, roughness: 0.95 }));
  ground.receiveShadow = true;
  root.add(ground);
  // משטח האספלט
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(PAD.x1 - PAD.x0, PAD.z1 - PAD.z0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.88, metalness: 0 }));
  asphaltTex.repeat.set((PAD.x1 - PAD.x0) / 8, (PAD.z1 - PAD.z0) / 8);
  pad.position.set((PAD.x0 + PAD.x1) / 2, 0.015, (PAD.z0 + PAD.z1) / 2);
  pad.receiveShadow = true;
  root.add(pad);
  // סימונים: קווים לבנים וצהובים (גאומטריה אחת לכל צבע)
  const lines = { white: [], yellow: [] };
  const rect = (arr, x0, z0, x1, z1) => arr.push([x0, z0, x1, z1]);
  for (const x of [-60, -40, -20]) for (let z = PAD.z1 - 30; z > PAD.z0 + 20; z -= 12) rect(lines.white, x - 0.08, z, x + 0.08, z - 6);
  rect(lines.white, PAD.x0 + 2, PAD.z0 + 2, PAD.x0 + 2.25, PAD.z1 - 2); rect(lines.white, PAD.x1 - 2.25, PAD.z0 + 2, PAD.x1 - 2, PAD.z1 - 2);
  for (let k = 0; k <= 8; k++) rect(lines.yellow, -80, 100 - k * 50 - 0.2, -2, 100 - k * 50 + 0.2);
  rect(lines.yellow, RAMP.x - RAMP.w - 0.3, -60, RAMP.x - RAMP.w - 0.1, RAMP.z0); rect(lines.yellow, RAMP.x + RAMP.w + 0.1, -60, RAMP.x + RAMP.w + 0.3, RAMP.z0);
  const lineGeo = (arr) => {
    const P = [];
    for (const [x0, z0, x1, z1] of arr) P.push(x0, 0.03, z0, x1, 0.03, z0, x1, 0.03, z1, x0, 0.03, z0, x1, 0.03, z1, x0, 0.03, z1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
    return g;
  };
  const lineMat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  root.add(new THREE.Mesh(lineGeo(lines.white), lineMat('#edede6')));
  root.add(new THREE.Mesh(lineGeo(lines.yellow), lineMat('#f2c230')));
  // מעגל ההחלקה
  const ring = new THREE.Mesh(new THREE.RingGeometry(29.8, 30.2, 96).rotateX(-Math.PI / 2), lineMat('#f2c230'));
  ring.position.set(95, 0.03, 0);
  root.add(ring);
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(17.8, 18.2, 72).rotateX(-Math.PI / 2), lineMat('#edede6'));
  ring2.position.set(95, 0.03, 0);
  root.add(ring2);
  // קו זינוק משובץ
  const checker = tex(256, 32, (g, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#15181c' : '#f1f1ee'; g.fillRect(i * 16, j * 16, 16, 16); } });
  const start = new THREE.Mesh(new THREE.PlaneGeometry(78, 1.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: checker, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3 }));
  start.position.set(-41, 0.035, 100);
  root.add(start);
  // מספרי המרחק (במטרים) צבועים על הכביש
  const numTex = tex(512, 64, (g, w, h) => {
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h);
    g.fillStyle = '#f2c230'; g.font = 'bold 52px Rubik, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    ['50', '100', '150', '200', '250', '300', '350', '400'].forEach((t, i) => g.fillText(t, 32 + i * 64, h / 2));
  });
  numTex.wrapS = numTex.wrapT = THREE.ClampToEdgeWrapping;
  for (let k = 1; k <= 8; k++) {
    const g = new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, ((k - 1) + uv.getX(i)) / 8);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: numTex, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3 }));
    m.position.set(-71, 0.04, 100 - k * 50 + 4);
    root.add(m);
  }
  // הרמפה: טריז עם פסי אזהרה
  {
    const chev = tex(256, 256, (g, w, h) => {
      g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#15181c';
      for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 48, 0); g.lineTo(i * 48 + 24, 0); g.lineTo(i * 48 + 24 + h, h); g.lineTo(i * 48 + h, h); g.closePath(); g.fill(); }
    });
    const L = RAMP.z0 - RAMP.z1, W = RAMP.w * 2;
    const sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.lineTo(L, 0); sh.lineTo(L, RAMP.h); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    g.translate(RAMP.x - RAMP.w, 0, RAMP.z0);
    // הצד העליון: אספלט; הצדדים: פסים
    const m = new THREE.Mesh(g, [new THREE.MeshStandardMaterial({ map: chev, roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: '#5a5e63', roughness: 0.8 })]);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
  }
  // קונוסים (סלאלום) ומחסומי בטון — Instanced
  {
    const cone = new THREE.ConeGeometry(0.18, 0.7, 12).translate(0, 0.35, 0);
    const cc2 = [];
    const p = cone.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); const band = y > 0.32 && y < 0.48; cc2.push(...(band ? [0.95, 0.95, 0.93] : [0.88, 0.25, 0.04])); }
    cone.setAttribute('color', new THREE.Float32BufferAttribute(cc2, 3));
    const pos = [];
    for (let z = 60; z >= -380; z -= 22) pos.push([-115 + ((z / 22) % 2 ? 0 : 0), z]);
    for (let a = 0; a < 24; a++) pos.push([95 + Math.cos((a / 24) * Math.PI * 2) * 30.6, Math.sin((a / 24) * Math.PI * 2) * 30.6]);
    const inst = new THREE.InstancedMesh(cone, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), pos.length);
    const m4 = new THREE.Matrix4();
    pos.forEach(([x, z], i) => { m4.makeTranslation(x, 0, z); inst.setMatrixAt(i, m4); });
    inst.castShadow = true;
    root.add(inst);
    // מחסומי "ניו ג'רזי"
    const prof = new THREE.Shape();
    prof.moveTo(-0.3, 0); prof.lineTo(0.3, 0); prof.lineTo(0.3, 0.08); prof.lineTo(0.12, 0.3); prof.lineTo(0.08, 0.82); prof.lineTo(-0.08, 0.82); prof.lineTo(-0.12, 0.3); prof.lineTo(-0.3, 0.08); prof.closePath();
    const bg = new THREE.ExtrudeGeometry(prof, { depth: 3.6, bevelEnabled: false }).translate(0, 0, -1.8);
    const walls = [];
    for (let x = 96; x <= 150; x += 3.7) walls.push([x, -300, Math.PI / 2]);
    for (let z = -60; z >= -140; z -= 3.7) walls.push([-150, z, 0]);
    const bi = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ color: '#cfcbc4', roughness: 0.85 }), walls.length);
    walls.forEach(([x, z, r], i) => {
      m4.makeRotationY(r).setPosition(x, 0, z); bi.setMatrixAt(i, m4);
      const hx = r ? 1.85 : 0.3, hz = r ? 0.3 : 1.85;
      polys.push({ pts: [[TG.x + x - hx, TG.z + z - hz], [TG.x + x + hx, TG.z + z - hz], [TG.x + x + hx, TG.z + z + hz], [TG.x + x - hx, TG.z + z + hz]], h: 0.82, id: 'tg_wall', kind: 'prop' });
    });
    bi.castShadow = bi.receiveShadow = true;
    root.add(bi);
  }
  // בניין בודד (לבדיקת התנגשות) — חזית עם חלונות
  {
    const fac = tex(256, 256, (g, w, h) => {
      g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { g.fillStyle = '#2f5873'; g.fillRect(18 + i * 60, 24 + j * 78, 38, 48); g.fillStyle = '#c98e4b'; g.fillRect(14 + i * 60, 72 + j * 78, 46, 5); }
    }, [3, 1]);
    const bw = 26, bd = 18, bh = 11;
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd).translate(0, bh / 2, 0), [0, 1, 2, 3, 4, 5].map((k) => (k === 2 || k === 3 ? new THREE.MeshStandardMaterial({ color: '#b5523b', roughness: 0.8 }) : new THREE.MeshStandardMaterial({ map: fac, roughness: 0.85 }))));
    b.position.set(-112, 0, -250);
    b.castShadow = b.receiveShadow = true;
    root.add(b);
    polys.push({ pts: [[TG.x - 112 - bw / 2, TG.z - 250 - bd / 2], [TG.x - 112 + bw / 2, TG.z - 250 - bd / 2], [TG.x - 112 + bw / 2, TG.z - 250 + bd / 2], [TG.x - 112 - bw / 2, TG.z - 250 + bd / 2]], h: bh, id: 'tg_building', kind: 'building' });
  }
  // האגם
  {
    const wm = new THREE.MeshStandardMaterial({ color: '#1e8fa6', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.88 });
    const w = new THREE.Mesh(new THREE.PlaneGeometry(LAKE.x1 - LAKE.x0 - 4, LAKE.z1 - LAKE.z0 - 4).rotateX(-Math.PI / 2), wm);
    w.position.set((LAKE.x0 + LAKE.x1) / 2, LAKE.level, (LAKE.z0 + LAKE.z1) / 2);
    w.receiveShadow = true;
    root.add(w);
    root.userData.water = wm;
  }
  // עמודי תאורה ועצים מסביב (לעומק ולסצנת לילה)
  {
    const pole = new THREE.CylinderGeometry(0.09, 0.12, 9, 8).translate(0, 4.5, 0);
    const arm = new THREE.BoxGeometry(1.6, 0.1, 0.12).translate(0.7, 8.9, 0);
    const head = new THREE.BoxGeometry(0.55, 0.12, 0.28).translate(1.4, 8.82, 0);
    const pos = [];
    for (let z = 150; z >= -450; z -= 50) { pos.push([PAD.x0 - 3, z, 0]); pos.push([PAD.x1 + 3, z, Math.PI]); }
    const m4 = new THREE.Matrix4();
    const mk = (g, mat) => { const im = new THREE.InstancedMesh(g, mat, pos.length); pos.forEach(([x, z, r], i) => { m4.makeRotationY(r).setPosition(x, 0, z); im.setMatrixAt(i, m4); }); root.add(im); return im; };
    mk(pole, new THREE.MeshStandardMaterial({ color: '#8a9096', metalness: 0.7, roughness: 0.4 })).castShadow = true;
    mk(arm, new THREE.MeshStandardMaterial({ color: '#8a9096', metalness: 0.7, roughness: 0.4 }));
    const lampMat = new THREE.MeshStandardMaterial({ color: '#333', emissive: new THREE.Color('#ffb35c'), emissiveIntensity: 0 });
    mk(head, lampMat);
    root.userData.lampMat = lampMat;
    for (const [x, z] of pos) polys.push({ pts: [[TG.x + x - 0.2, TG.z + z - 0.2], [TG.x + x + 0.2, TG.z + z - 0.2], [TG.x + x + 0.2, TG.z + z + 0.2], [TG.x + x - 0.2, TG.z + z + 0.2]], h: 9, id: 'tg_lamp', kind: 'prop' });
    // עצים: גזע + צמרת
    const trunk = new THREE.CylinderGeometry(0.18, 0.28, 3, 6).translate(0, 1.5, 0);
    const crown = new THREE.IcosahedronGeometry(2.4, 1).translate(0, 4.2, 0);
    const tp = [];
    for (let i = 0; i < 140; i++) {
      const a = rnd() * Math.PI * 2, r = 230 + rnd() * 380;
      const x = Math.cos(a) * r, z = Math.sin(a) * r - 120;
      if (lakeDepthK(x, z) > 0 || Math.hypot(x - HILL.x, z - HILL.z) < HILL.r + 10 || (x > PAD.x0 - 15 && x < PAD.x1 + 15 && z > PAD.z0 - 15 && z < PAD.z1 + 15)) continue;
      tp.push([x, z, 0.7 + rnd() * 0.6]);
    }
    const ti = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.9 }), tp.length);
    const ci = new THREE.InstancedMesh(crown, new THREE.MeshStandardMaterial({ color: '#3f6b3a', roughness: 0.85, flatShading: true }), tp.length);
    tp.forEach(([x, z, s], i) => { m4.makeScale(s, s, s).setPosition(x, localH(x, z), z); ti.setMatrixAt(i, m4); ci.setMatrixAt(i, m4); });
    ti.castShadow = ci.castShadow = true;
    root.add(ti, ci);
  }
  root.traverse((o) => { if (o.isMesh && !o.castShadow) o.receiveShadow = true; });

  // נקודות שימושיות (בעולם)
  const W = (lx, lz, heading = 0) => ({ x: TG.x + lx, z: TG.z + lz, heading });
  return {
    root, polys, inside, height, normal, surface, water,
    spots: {
      start: W(-50, 96), player: W(0, 70), lane: (k) => W(-70 + k * 20, 96),
      ramp: W(RAMP.x, 40), skid: W(95, 30 + 0.001, Math.PI / 2), wall: W(122, -200), building: W(-112, -180),
      slalom: W(-115, 90), hill: W(HILL.x, HILL.z + 170), lake: W(330, -100, 0), showroom: W(0, 140),
    },
    ramp: RAMP, lake: LAKE,
    setNight(on) { root.userData.lampMat.emissiveIntensity = on ? 2.2 : 0; },
  };
}
