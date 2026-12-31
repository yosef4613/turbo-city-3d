// החפצים של המשימות האמיתיות — הכול מצויר בקוד (בלי קובצי תמונה). ארגזים, קופסאות וצידניות — מ-jobs/delivery.js (parcelMesh,
// אותו ציור של עבודת המשלוחים); השאר — כאן, על העזרים של jobs/fx.js (mat, box, cyl, textSign).
// כל חפץ: { group, size:[w,h,d], height, reveal(k)?, open(k)?, glow(k), dispose() }. המרכז — בתחתית החפץ (y=0 על הרצפה/בידיים).
import * as THREE from 'three';
import { parcelMesh } from '../jobs/delivery.js';
import { mat, box, cyl, sphere } from '../jobs/fx.js';
import { KIT_PROPS } from './kit_props.js'; // חפצי ערכת הפעולות (דלת, מגירות, קופסת חשמל…)

const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif';
const TAU = Math.PI * 2;

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function text(g, s, x, y, size, color, weight = 800, dir = 'rtl') {
  g.save(); g.direction = dir; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.font = `${weight} ${size}px ${FONT}`;
  // טקסט ארוך מהלוח — קטן יותר, לא חתוך ("שיעורי דיג אצל נסי"). רק בלי הזזה או סיבוב, שם x הוא המקום על הלוח
  const m = g.getTransform(), W = g.canvas.width;
  if (m.a === 1 && m.b === 0 && m.e === 0 && x > 0 && x < W) { const room = 2 * Math.min(x, W - x) - W * 0.07, w = g.measureText(s).width; if (room > 0 && w > room) g.font = `${weight} ${Math.max(8, Math.floor(size * room / w))}px ${FONT}`; }
  g.fillText(s, x, y); g.restore();
}
// לוח עם טקסטורה (שני צדדים או אחד)
export function plane(w, h, tex, o = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: o.r ?? 0.75, metalness: o.m ?? 0, transparent: !!o.transparent, side: o.ds ? THREE.DoubleSide : THREE.FrontSide, emissive: o.e ? 0xffffff : 0x000000, emissiveMap: o.e ? tex : null, emissiveIntensity: o.e || 0 });
  const geo = new THREE.PlaneGeometry(w, h);
  const mesh = new THREE.Mesh(geo, m);
  mesh.userData.own = [tex, m, geo];
  return mesh;
}
// שושנת רוח (לחריטה באבן ולשרטוט)
export function drawRose(g, cx, cy, r, color, width) {
  g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = width;
  g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke();
  g.beginPath(); g.arc(cx, cy, r * 0.72, 0, TAU); g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 - Math.PI / 2, L = i % 2 ? r * 0.6 : r * 0.98;
    g.beginPath(); g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a + 0.18) * L * 0.25, cy + Math.sin(a + 0.18) * L * 0.25);
    g.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L);
    g.lineTo(cx + Math.cos(a - 0.18) * L * 0.25, cy + Math.sin(a - 0.18) * L * 0.25);
    g.closePath(); if (i === 7) g.fill(); else g.stroke();
  }
  text(g, 'צ', cx, cy - r * 1.14, r * 0.28, color, 800);
  g.restore();
}
// חותמת "נשר עם עוגן" (הסמל של "הנשר" — המכולה, השטר, הארכיון)
export function drawEagleStamp(g, cx, cy, r, color, cracked) {
  g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineCap = 'round';
  g.lineWidth = r * 0.07; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke();
  g.lineWidth = r * 0.03; g.beginPath(); g.arc(cx, cy, r * 0.86, 0, TAU); g.stroke();
  // העוגן: טבעת בראש, גוף, קשת וכפות בקצוות (בלי מוט רוחבי)
  g.lineWidth = r * 0.06; g.beginPath(); g.arc(cx, cy + r * 0.05, r * 0.085, 0, TAU); g.stroke();
  g.lineWidth = r * 0.09; g.beginPath(); g.moveTo(cx, cy + r * 0.15); g.lineTo(cx, cy + r * 0.66); g.stroke();
  g.beginPath(); g.arc(cx, cy + r * 0.24, r * 0.42, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * r * 0.54, cy + r * 0.27); g.lineTo(cx + s * r * 0.42, cy + r * 0.52); g.lineTo(cx + s * r * 0.27, cy + r * 0.31); g.closePath(); g.fill(); }
  // הנשר: שתי כנפיים עם נוצות, גוף, ראש ומקור
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(cx, cy - r * 0.36); g.quadraticCurveTo(cx + s * r * 0.3, cy - r * 0.76, cx + s * r * 0.76, cy - r * 0.5);
    for (let i = 0; i < 4; i++) { const x = 0.7 - i * 0.16; g.lineTo(cx + s * r * (x - 0.02), cy - r * (0.26 - i * 0.03)); g.lineTo(cx + s * r * (x - 0.1), cy - r * (0.38 - i * 0.035)); }
    g.lineTo(cx, cy - r * 0.14); g.closePath(); g.fill();
  }
  g.beginPath(); g.ellipse(cx, cy - r * 0.32, r * 0.11, r * 0.21, 0, 0, TAU); g.fill();
  g.beginPath(); g.arc(cx, cy - r * 0.57, r * 0.1, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(cx + r * 0.07, cy - r * 0.62); g.lineTo(cx + r * 0.24, cy - r * 0.54); g.lineTo(cx + r * 0.07, cy - r * 0.52); g.fill();
  if (cracked) { g.strokeStyle = '#f3ead2'; g.lineWidth = r * 0.03; g.beginPath(); g.moveTo(cx + r * 0.42, cy - r * 0.62); g.lineTo(cx + r * 0.5, cy - r * 0.48); g.lineTo(cx + r * 0.46, cy - r * 0.4); g.stroke(); }
  g.restore();
}

// ---------- הבנאים ----------
const B = {};

// ארגזים, קופסאות, צידניות, מעטפות — הציור של עבודת המשלוחים
B.parcel = (o) => {
  const spec = { name: o.label || 'חבילה', label: o.label || '', shape: o.shape || 'box', size: o.size || [0.45, 0.34, 0.36], fragile: o.fragile || 0 };
  const m = parcelMesh(spec, o.brand || 'tools');
  return { group: m.group, size: spec.size, height: m.height, dispose: () => m.dispose() };
};

// צרור מפתחות עם תג כחול
B.keys = () => {
  const g = new THREE.Group();
  const metal = mat('#c9ccd1', { m: 0.8, r: 0.3 }), brass = mat('#c8a24a', { m: 0.8, r: 0.35 }), tag = mat('#1f5fa8', { r: 0.5 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.004, 6, 16), metal);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.05; g.add(ring);
  const k1 = box(0.012, 0.075, 0.004, brass); k1.position.set(0.02, 0.02, 0); k1.rotation.z = 0.4; g.add(k1);
  const k2 = box(0.012, 0.065, 0.004, metal); k2.position.set(-0.015, 0.02, 0.005); k2.rotation.z = -0.3; g.add(k2);
  const t = box(0.04, 0.026, 0.006, tag); t.position.set(0, 0.012, -0.012); g.add(t);
  return { group: g, size: [0.08, 0.09, 0.03], height: 0.09, dispose: () => { ring.geometry.dispose(); } };
};

// שלט חנות גדול (m03): לוח עם מסגרת וכיתוב
B.sign = (o) => {
  const w = o.w || 1.6, h = o.h || 0.55;
  const g = new THREE.Group();
  const tex = canvasTex(512, Math.round(512 * (h / w)), (q, W, H) => {
    q.fillStyle = o.bg || '#1f4f8a'; q.fillRect(0, 0, W, H);
    q.strokeStyle = o.fg || '#ffd23f'; q.lineWidth = 10; q.strokeRect(8, 8, W - 16, H - 16);
    text(q, o.text || 'פלאפל השוק', W / 2, H * 0.44, Math.round(H * 0.36), o.fg || '#ffd23f', 900);
    if (o.sub) text(q, o.sub, W / 2, H * 0.78, Math.round(H * 0.15), '#ffffff', 700);
  });
  // שתי פנים (קדימה ואחורה): לוח דו־צדדי אחד הראה מאחור כתב ראי, וכך השלט של m03 נראה מהרחוב
  const face = plane(w, h, tex, { e: 0.15 }), rear = new THREE.Mesh(face.geometry, face.material);
  face.position.set(0, h / 2 + 0.03, 0.002); rear.position.set(0, h / 2 + 0.03, -0.002); rear.rotation.y = Math.PI;
  const lift = new THREE.Group(); g.add(lift);
  lift.add(face, rear);
  const fr = mat('#5a4632', { r: 0.8 });
  for (const [x, y, sw, sh] of [[0, 0.015, w + 0.06, 0.03], [0, h + 0.045, w + 0.06, 0.03], [-w / 2 - 0.015, h / 2 + 0.03, 0.03, h + 0.06], [w / 2 + 0.015, h / 2 + 0.03, 0.03, h + 0.06]]) {
    const b = box(sw, sh, 0.05, fr); b.position.set(x, y, 0); lift.add(b);
  }
  // post: גובה הרגליים (מ') כשהשלט עומד לבד ולא תלוי על קיר
  if (o.post) for (const s of [-1, 1]) { const p = box(0.07, o.post + h, 0.07, fr); p.position.set(s * (w / 2 - 0.12), (h - o.post) / 2, -0.03); lift.add(p); }
  // light(k) — מחוברים לחשמל (m03): הלוח מאיר, ונורות מסביב למסגרת. הנורות נבנות רק כשנדלקים
  let bulbs = null;
  const light = (k) => {
    if (!bulbs) {
      const nx = 9, ny = 3, geo = new THREE.SphereGeometry(0.036, 8, 6), m = new THREE.MeshBasicMaterial({ color: 0xffffff }), P = [];
      for (let i = 0; i <= nx; i++) for (const y of [0.0, h + 0.06]) P.push([-w / 2 - 0.02 + (i * (w + 0.04)) / nx, y]);
      for (let i = 1; i < ny; i++) for (const x of [-w / 2 - 0.02, w / 2 + 0.02]) P.push([x, (i * (h + 0.06)) / ny]);
      bulbs = new THREE.InstancedMesh(geo, m, P.length); const M4 = new THREE.Matrix4();
      P.forEach(([x, y], i) => bulbs.setMatrixAt(i, M4.makeTranslation(x, y, 0.035))); lift.add(bulbs);
      // השכפול לפני userData.own: clone מעתיק את userData כ-JSON, והמעגל (own ← bulbs) הפיל אותו — הנורות מאחור אף פעם לא נבנו
      const back = bulbs.clone(); back.position.z = -0.07; lift.add(back); bulbs.userData.own = [geo, m, bulbs, back];
    }
    face.material.emissiveIntensity = 0.15 + 0.85 * k; bulbs.material.color.setRGB(0.32 + 0.68 * k, 0.28 + 0.54 * k, 0.2 + 0.2 * k);
  };
  // open(k) — תולים: השלט עולה לגובה הקיר (2.1 מ')
  return { group: g, size: [w + 0.06, h + 0.06, 0.06], height: h + 0.06, flat: true, light, open(k) { lift.position.y = 2.1 * k; }, dispose: () => g.traverse((x) => { for (const d of x.userData.own || []) d.dispose(); }) };
};

// שק חול
B.sack = () => {
  const g = new THREE.Group();
  const s = sphere(0.5, mat('#b39b6b', { r: 0.95, m: 0 }));
  s.scale.set(0.5, 0.2, 0.32); s.position.y = 0.1; g.add(s);
  const tie = box(0.05, 0.05, 0.05, mat('#7a5f3a', { r: 0.9 })); tie.position.set(0.24, 0.12, 0); g.add(tie);
  return { group: g, size: [0.5, 0.2, 0.32], height: 0.2, dispose() {} };
};

// גנרטור על גלגלים (m21): מסגרת צהובה, מנוע, מפלט
B.generator = () => {
  const g = new THREE.Group();
  const y = mat('#f2b705', { r: 0.5, m: 0.3 }), dk = mat('#2b2f33', { r: 0.6, m: 0.4 }), st = mat('#9aa1a6', { m: 0.7, r: 0.35 });
  const body = box(0.7, 0.42, 0.48, y); body.position.y = 0.33; g.add(body);
  const eng = box(0.5, 0.2, 0.36, dk); eng.position.y = 0.63; g.add(eng);
  for (const sx of [-0.36, 0.36]) for (const sz of [-0.25, 0.25]) { const p = box(0.03, 0.62, 0.03, dk); p.position.set(sx, 0.43, sz); g.add(p); }
  const ex = cyl(0.03, 0.18, st); ex.position.set(0.22, 0.8, 0.12); g.add(ex);
  for (const sz of [-0.27, 0.27]) { const w = cyl(0.09, 0.05, dk); w.rotation.x = Math.PI / 2; w.position.set(-0.3, 0.09, sz); g.add(w); }
  const lamp = box(0.06, 0.04, 0.02, mat('#3a3', { e: 0x22ff44, ei: 0 })); lamp.position.set(0, 0.48, 0.25); g.add(lamp);
  return {
    group: g, size: [0.74, 0.86, 0.56], height: 0.86,
    // הגנרטור עובד: נורית ירוקה ורעד קטן
    open(k) { lamp.material = k > 0.5 ? mat('#3c3', { e: 0x22ff44, ei: 1.4 }) : mat('#3a3', { e: 0x22ff44, ei: 0 }); body.position.x = k > 0.5 ? Math.sin(performance.now() * 0.05) * 0.004 : 0; },
    dispose() {},
  };
};

// גלגל שיניים גדול (m28): אותו גלגל שנכנס למנגנון (city/rooms/lighthouse.js gearMain) — 20 שיניים, חישוק פליז, 4 חישורים, ופתוח ביניהם
B.gear = (o) => {
  const R = o.r || 0.55, T = 0.12, n = o.teeth || 20, spokes = o.spokes || 4, ri = R * 0.76;
  const g = new THREE.Group();
  // פליז: מתכתיות נמוכה ומעט אור עצמי — בלילה, בלי מפת סביבה, מתכת מלאה נראתה שחורה
  const br = mat('#f0bf55', { m: 0.35, r: 0.36, e: 0x7a5212, ei: 0.45 }), dk = mat('#c08c34', { m: 0.35, r: 0.45, e: 0x5a3a0c, ei: 0.45 });
  const disc = new THREE.Group(); g.add(disc);
  const sh = new THREE.Shape(), hole = new THREE.Path();
  for (let i = 0; i < n; i++) { const c = (i * TAU) / n, p = TAU / n; for (const [f, r] of [[-0.27, R - 0.05], [-0.14, R + 0.05], [0.14, R + 0.05], [0.27, R - 0.05]]) { const x = Math.cos(c + f * p) * r, y = Math.sin(c + f * p) * r; if (!i && f === -0.27) sh.moveTo(x, y); else sh.lineTo(x, y); } }
  sh.closePath(); hole.absarc(0, 0, ri, 0, TAU, true); sh.holes.push(hole);
  const eg = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 20 }); eg.translate(0, 0, -T / 2);
  const rimG = new THREE.Mesh(eg, br); rimG.userData.free = true; disc.add(rimG);
  const hub = cyl(R * 0.22, T * 1.5, dk); hub.rotation.x = Math.PI / 2; disc.add(hub);
  for (let i = 0; i < spokes; i++) { const a = ((i + 0.5) * TAU) / spokes, l = ri - R * 0.14; const sp = box(l + 0.03, R * 0.17, T * 0.6, dk); sp.position.set(Math.cos(a) * (R * 0.14 + l / 2), Math.sin(a) * (R * 0.14 + l / 2), 0); sp.rotation.z = a; disc.add(sp); }
  disc.position.y = R + 0.06;
  return { group: g, size: [2 * R + 0.12, 2 * R + 0.12, T], height: 2 * R + 0.12, disc, spin(a) { disc.rotation.z = a; }, dispose() { eg.dispose(); } };
};

// רמקול גדול
B.speaker = () => {
  const g = new THREE.Group();
  const bk = mat('#1d1f22', { r: 0.7 }), cone = mat('#3a3d42', { r: 0.4, m: 0.3 });
  const b = box(0.46, 0.7, 0.38, bk); b.position.y = 0.35; g.add(b);
  for (const [y, r] of [[0.48, 0.15], [0.2, 0.09]]) { const c = cyl(r, 0.03, cone); c.rotation.x = Math.PI / 2; c.position.set(0, y, 0.19); g.add(c); }
  const logo = box(0.2, 0.04, 0.005, mat('#ffd23f', { e: 0xffd23f, ei: 0.4 })); logo.position.set(0, 0.64, 0.192); g.add(logo);
  return { group: g, size: [0.46, 0.7, 0.38], height: 0.7, dispose() {} };
};

// מגדש טורבו (m27): "חילזון" מתכתי
B.turbo = () => {
  const g = new THREE.Group();
  const st = mat('#a9b0b6', { m: 0.9, r: 0.25 }), dk = mat('#55595e', { m: 0.8, r: 0.35 });
  const shell = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.07, 8, 18, Math.PI * 1.6), st); shell.position.y = 0.2; g.add(shell);
  const core = cyl(0.09, 0.14, dk); core.rotation.x = Math.PI / 2; core.position.y = 0.2; g.add(core);
  const pipe = cyl(0.05, 0.16, st); pipe.rotation.z = Math.PI / 2; pipe.position.set(0.18, 0.31, 0); g.add(pipe);
  return { group: g, size: [0.42, 0.4, 0.2], height: 0.4, dispose() { shell.geometry.dispose(); } };
};

// זוג גלגלים קלים
B.wheels = () => {
  const g = new THREE.Group();
  const tire = mat('#1b1c1e', { r: 0.9 }), rim = mat('#d6d9dc', { m: 0.85, r: 0.25 });
  const tg = new THREE.TorusGeometry(0.24, 0.09, 8, 20);
  for (let i = 0; i < 2; i++) {
    const t = new THREE.Mesh(tg, tire); t.rotation.x = Math.PI / 2; t.position.y = 0.09 + i * 0.19; g.add(t);
    const r = cyl(0.2, 0.12, rim); r.position.y = 0.09 + i * 0.19; g.add(r);
  }
  return { group: g, size: [0.66, 0.47, 0.66], height: 0.47, dispose() { tg.dispose(); } };
};

// שלדה קלה: מסגרת צינורות
B.chassis = () => {
  const g = new THREE.Group();
  const m = mat('#c0392b', { m: 0.6, r: 0.4 });
  for (const sx of [-0.28, 0.28]) { const r = box(0.05, 0.05, 1.5, m); r.position.set(sx, 0.05, 0); g.add(r); }
  for (const z of [-0.65, -0.2, 0.25, 0.65]) { const r = box(0.6, 0.04, 0.04, m); r.position.set(0, 0.05, z); g.add(r); }
  const hoop = box(0.6, 0.04, 0.04, m); hoop.position.set(0, 0.45, 0.05); g.add(hoop);
  for (const sx of [-0.28, 0.28]) { const p = box(0.04, 0.42, 0.04, m); p.position.set(sx, 0.25, 0.05); g.add(p); }
  return { group: g, size: [0.62, 0.5, 1.52], height: 0.5, heavy: true, dispose() {} };
};

// ג'ריקן דלק מירוצים
B.jerrycan = () => {
  const g = new THREE.Group();
  const r = mat('#c8202a', { r: 0.45, m: 0.2 });
  const b = box(0.32, 0.44, 0.17, r); b.position.y = 0.22; g.add(b);
  const h = box(0.16, 0.05, 0.05, mat('#8e161d', { r: 0.5 })); h.position.set(-0.04, 0.47, 0); g.add(h);
  const cap = cyl(0.03, 0.05, mat('#e0b300', { r: 0.4 })); cap.position.set(0.11, 0.47, 0); g.add(cap);
  return { group: g, size: [0.32, 0.5, 0.17], height: 0.5, dispose() {} };
};

// תיק מסמכים (ההוכחות של יעקב, השטר)
B.briefcase = (o) => {
  const g = new THREE.Group();
  const c = mat(o.color || '#5b3a22', { r: 0.6 }), m = mat('#c8a24a', { m: 0.8, r: 0.3 });
  const b = box(0.42, 0.3, 0.1, c); b.position.y = 0.15; g.add(b);
  const h = box(0.12, 0.03, 0.03, c); h.position.y = 0.32; g.add(h);
  for (const sx of [-0.12, 0.12]) { const l = box(0.03, 0.03, 0.105, m); l.position.set(sx, 0.27, 0); g.add(l); }
  return { group: g, size: [0.42, 0.34, 0.1], height: 0.34, dispose() {} };
};

// נייר: חצי מפה קרועה / השטר / היומן הפתוח — לוח שטוח עם טקסטורה
B.paper = (o) => {
  const w = o.w || 0.42, d = o.d || 0.3;
  const tex = canvasTex(512, Math.round(512 * (d / w)), (q, W, H) => {
    q.fillStyle = '#e9dcb8'; q.fillRect(0, 0, W, H);
    const gr = q.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.7); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(90,60,20,0.35)'); q.fillStyle = gr; q.fillRect(0, 0, W, H);
    q.strokeStyle = 'rgba(70,45,20,0.75)'; q.lineWidth = 3;
    if (o.kind === 'map_half' || o.kind === 'map') {
      // קו חוף, האי והמגדלור, וקו קריעה באלכסון
      q.beginPath(); q.moveTo(W * 0.05, H * 0.7); q.bezierCurveTo(W * 0.3, H * 0.55, W * 0.45, H * 0.85, W * 0.95, H * 0.6); q.stroke();
      q.beginPath(); q.ellipse(W * 0.7, H * 0.3, W * 0.12, H * 0.1, 0, 0, TAU); q.stroke();
      q.fillStyle = 'rgba(70,45,20,0.8)'; q.fillRect(W * 0.72, H * 0.22, 6, 18);
      drawRose(q, W * 0.18, H * 0.25, H * 0.13, 'rgba(70,45,20,0.8)', 2);
      text(q, o.text || 'המחצית השנייה — אצל האור', W * 0.5, H * 0.92, Math.round(H * 0.07), 'rgba(60,35,15,0.9)', 700);
    } else if (o.kind === 'deed') {
      text(q, 'שטר הענקה', W / 2, H * 0.12, Math.round(H * 0.09), '#3b2410', 900);
      for (let i = 0; i < 7; i++) { q.fillStyle = 'rgba(60,35,15,0.5)'; q.fillRect(W * 0.12, H * (0.24 + i * 0.075), W * (0.76 - (i % 3) * 0.06), 4); }
      drawEagleStamp(q, W * 0.78, H * 0.82, H * 0.12, 'rgba(150,30,30,0.85)', true);
    } else {
      text(q, o.title || 'יומן "הנשר"', W / 2, H * 0.12, Math.round(H * 0.08), '#3b2410', 900);
      for (let i = 0; i < 9; i++) { q.fillStyle = 'rgba(60,35,15,0.45)'; q.fillRect(W * 0.1, H * (0.24 + i * 0.07), W * 0.8, 3); }
    }
    if (o.kind === 'map_half') { q.fillStyle = '#000'; q.globalCompositeOperation = 'destination-out'; q.beginPath(); q.moveTo(o.flip ? 0 : W, 0); q.lineTo(o.flip ? 0 : W, H); q.lineTo(W * (o.flip ? 0.35 : 0.65), H); q.lineTo(W * (o.flip ? 0.55 : 0.45), 0); q.closePath(); q.fill(); q.globalCompositeOperation = 'source-over'; }
  });
  const p = plane(w, d, tex, { ds: true, transparent: o.kind === 'map_half', r: 0.9 });
  p.rotation.x = -Math.PI / 2; p.position.y = 0.006;
  const g = new THREE.Group(); g.add(p);
  return { group: g, size: [w, 0.01, d], height: 0.01, flat: true, sheet: p, dispose: () => { for (const x of p.userData.own) x.dispose(); } };
};

// תיבה עם מכסה (m20): עץ כהה, נשר על המכסה; open(k) — המכסה נפתח
B.chest = () => {
  const g = new THREE.Group();
  const wd = mat('#5a3b22', { r: 0.8 }), ir = mat('#7d7d78', { m: 0.7, r: 0.5 });
  const base = box(0.7, 0.36, 0.44, wd); base.position.y = 0.18; g.add(base);
  for (const sx of [-0.3, 0.3]) { const b = box(0.04, 0.37, 0.45, ir); b.position.set(sx, 0.185, 0); g.add(b); }
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.36, -0.22); g.add(lidPivot);
  const lid = box(0.7, 0.12, 0.44, wd); lid.position.set(0, 0.06, 0.22); lidPivot.add(lid);
  const tex = canvasTex(256, 160, (q, W, H) => { q.fillStyle = '#5a3b22'; q.fillRect(0, 0, W, H); drawEagleStamp(q, W / 2, H / 2, H * 0.4, '#d8b25a'); });
  const emb = plane(0.36, 0.22, tex); emb.rotation.x = -Math.PI / 2; emb.position.set(0, 0.121, 0.22); lidPivot.add(emb);
  const inside = B.paper({ kind: 'map_half', w: 0.42, d: 0.28 });
  inside.group.position.set(0, 0.3, 0); inside.group.visible = false; g.add(inside.group);
  return {
    group: g, size: [0.7, 0.48, 0.44], height: 0.48, heavy: true,
    open(k) { lidPivot.rotation.x = -k * 1.9; inside.group.visible = k > 0.3; },
    dispose() { inside.dispose(); for (const x of emb.userData.own) x.dispose(); },
  };
};

// פיית משאבת דלק (ביד)
B.nozzle = () => {
  const g = new THREE.Group();
  const bk = mat('#22262b', { r: 0.5 }), gr = mat('#2f9e44', { r: 0.5 });
  const h = box(0.05, 0.12, 0.05, gr); h.position.y = 0.06; g.add(h);
  const sp = cyl(0.012, 0.16, bk); sp.rotation.x = Math.PI / 2; sp.position.set(0, 0.11, -0.08); g.add(sp);
  return { group: g, size: [0.05, 0.14, 0.2], height: 0.14, dispose() {} };
};

// משאבת דלק עומדת (כשאין משאבה של התחנה ליד הרכב)
B.pump = () => {
  const g = new THREE.Group();
  const w = mat('#f1f1ee', { r: 0.5 }), r = mat('#c8312b', { r: 0.4 }), bk = mat('#22262b', { r: 0.5 });
  const b = box(0.7, 1.6, 0.45, w); b.position.y = 0.8; g.add(b);
  const top = box(0.72, 0.28, 0.47, r); top.position.y = 1.5; g.add(top);
  const scr = box(0.36, 0.2, 0.01, mat('#0f2a3a', { e: 0x2a8ac8, ei: 0.5 })); scr.position.set(0, 1.15, 0.23); g.add(scr);
  const hold = box(0.08, 0.16, 0.08, bk); hold.position.set(0.3, 0.9, 0.25); g.add(hold);
  return { group: g, size: [0.72, 1.64, 0.47], height: 1.64, dispose() {} };
};

// אבן חקוקה בבסיס מגדל השעון (m12) — reveal(k): החריטה מאירה
B.stone_rose = () => {
  const g = new THREE.Group();
  const stone = box(0.9, 0.9, 0.3, mat('#b8ad98', { r: 0.95 })); stone.position.y = 0.45; g.add(stone);
  const tex = canvasTex(256, 256, (q, W, H) => { q.clearRect(0, 0, W, H); drawRose(q, W / 2, H / 2 + 8, W * 0.32, '#4a3e2c', 6); });
  const face = plane(0.7, 0.7, tex, { transparent: true, r: 0.95 }); face.position.set(0, 0.45, 0.152); g.add(face);
  const fm = face.material; fm.emissive = new THREE.Color('#ffcf6a'); fm.emissiveMap = tex; fm.emissiveIntensity = 0; fm.opacity = 0.55;
  return { group: g, size: [0.9, 0.9, 0.3], height: 0.9, focus: { y: 0.45, z: 0.15 }, lit: [fm], reveal(k) { fm.emissiveIntensity = 1.4 * k; fm.opacity = 0.55 + 0.45 * k; }, dispose: () => { for (const x of face.userData.own) x.dispose(); } };
};

// עמוד ברזל במזח עם לוחית מספרים (m12)
B.iron_plate = () => {
  const g = new THREE.Group();
  const iron = mat('#5b4b40', { m: 0.6, r: 0.8 });
  const post = cyl(0.14, 1.1, iron); post.position.y = 0.55; g.add(post);
  const cap = cyl(0.17, 0.08, iron); cap.position.y = 1.12; g.add(cap);
  const tex = canvasTex(256, 128, (q, W, H) => {
    q.fillStyle = '#7a5a40'; q.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { q.fillStyle = `rgba(${120 + (i * 7) % 60},${60 + (i * 5) % 30},20,0.35)`; q.beginPath(); q.arc((i * 53) % W, (i * 31) % H, 4 + (i % 7), 0, TAU); q.fill(); }
    text(q, '7 · 3 · 11', W / 2, H / 2, 54, '#2a1d12', 900, 'ltr');
  });
  const plate = plane(0.24, 0.12, tex, { m: 0.4, r: 0.7 }); plate.position.set(0, 0.8, 0.142); g.add(plate);
  const pm = plate.material; pm.emissive = new THREE.Color('#ffe2a0'); pm.emissiveMap = tex; pm.emissiveIntensity = 0;
  return { group: g, size: [0.34, 1.16, 0.34], height: 1.16, focus: { y: 0.8, z: 0.14 }, lit: [pm], reveal(k) { pm.emissiveIntensity = 0.9 * k; }, dispose: () => { for (const x of plate.userData.own) x.dispose(); } };
};

function drawSketch(q, W, H) {
  q.fillStyle = '#9ea4a8'; q.fillRect(0, 0, W, H);
  q.strokeStyle = '#3c4246'; q.lineWidth = 3;
  q.beginPath(); q.arc(W * 0.3, H * 0.5, H * 0.28, 0, TAU); q.stroke();
  for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; q.beginPath(); q.moveTo(W * 0.3 + Math.cos(a) * H * 0.28, H * 0.5 + Math.sin(a) * H * 0.28); q.lineTo(W * 0.3 + Math.cos(a) * H * 0.34, H * 0.5 + Math.sin(a) * H * 0.34); q.stroke(); }
  q.strokeRect(W * 0.6, H * 0.2, W * 0.26, H * 0.6); q.beginPath(); q.moveTo(W * 0.6, H * 0.5); q.lineTo(W * 0.86, H * 0.5); q.stroke();
  drawEagleStamp(q, W * 0.86, H * 0.18, H * 0.1, '#3c4246');
}
// הלוח החרוט ביד (אחרי שלוקחים אותו מהעמוד)
B.metal_plate = () => {
  const g = new THREE.Group();
  const tex = canvasTex(256, 192, drawSketch);
  const p = plane(0.3, 0.22, tex, { m: 0.7, r: 0.35, ds: true });
  p.position.y = 0.11; g.add(p);
  return { group: g, size: [0.3, 0.22, 0.02], height: 0.22, dispose: () => { for (const x of p.userData.own) x.dispose(); } };
};
// שלושת הרמזים על שולחן העבודה (m15): העתקה של שושנת הרוח, פתק "7 · 3 · 11", והלוח החרוט — reveal: השרטוט מאיר
B.clues = () => {
  const g = new THREE.Group();
  const rose = canvasTex(256, 256, (q, W, H) => { q.fillStyle = '#efe6cf'; q.fillRect(0, 0, W, H); drawRose(q, W / 2, H / 2 + 10, W * 0.32, '#4a3e2c', 5); });
  const nums = canvasTex(256, 160, (q, W, H) => { q.fillStyle = '#fff6b0'; q.fillRect(0, 0, W, H); text(q, '7 · 3 · 11', W / 2, H / 2, 56, '#203a8a', 900, 'ltr'); });
  const sk = canvasTex(256, 192, drawSketch);
  const own = [];
  const lay = (tex, w, d, x, z, r) => { const p = plane(w, d, tex, { r: 0.8 }); p.rotation.x = -Math.PI / 2; p.rotation.z = r; p.position.set(x, 0.004, z); g.add(p); own.push(...p.userData.own); return p; };
  lay(rose, 0.26, 0.26, -0.36, 0.02, 0.1);
  lay(nums, 0.2, 0.13, 0.36, -0.04, -0.15);
  const plate = lay(sk, 0.32, 0.24, 0, 0.06, 0.03);
  const pm = plate.material; pm.emissive = new THREE.Color('#e8f0ff'); pm.emissiveMap = plate.material.map; pm.emissiveIntensity = 0;
  return { group: g, size: [1.0, 0.01, 0.4], height: 0.01, flat: true, lit: [pm], reveal(k) { pm.emissiveIntensity = 0.9 * k; }, dispose: () => { for (const x of own) x.dispose(); } };
};

// עמוד מדידה ישן עם לוח מתכת חרוט (m14) — הלוח אפשר להרים (part)
B.survey_post = () => {
  const g = new THREE.Group();
  const post = box(0.22, 0.7, 0.22, mat('#c9c4b8', { r: 0.95 })); post.position.y = 0.35; g.add(post);
  const band = box(0.23, 0.08, 0.23, mat('#d0492f', { r: 0.6 })); band.position.y = 0.6; g.add(band);
  const tex = canvasTex(256, 192, drawSketch);
  const plate = plane(0.3, 0.22, tex, { m: 0.7, r: 0.35, ds: true });
  const part = new THREE.Group(); part.add(plate);
  plate.position.y = 0.11; part.position.set(0, 0.72, 0.14); part.rotation.x = -0.5; g.add(part);
  const pm = plate.material; pm.emissive = new THREE.Color('#e8f0ff'); pm.emissiveMap = tex; pm.emissiveIntensity = 0;
  return { group: g, size: [0.3, 0.9, 0.3], height: 0.9, focus: { y: 0.78, z: 0.16 }, part, lit: [pm], reveal(k) { pm.emissiveIntensity = 0.8 * k; }, dispose: () => { for (const x of plate.userData.own) x.dispose(); } };
};

// מכולה (m16): אדומה, "מזח 7 · שורה 3 · 11", חותמת ישנה מתחת לצבע (reveal), חריץ ובו ציוד צלילה (open)
B.container = () => {
  const L = 6.06, H = 2.6, W = 2.44;
  const g = new THREE.Group();
  const red = mat('#9c2a22', { r: 0.7, m: 0.4 }), dk = mat('#5f1a15', { r: 0.7, m: 0.4 });
  const body = box(L, H, W, red); body.position.y = H / 2; g.add(body);
  for (let i = 0; i <= 12; i++) { const r = box(0.06, H - 0.1, 0.03, dk); r.position.set(-L / 2 + 0.2 + i * ((L - 0.4) / 12), H / 2, W / 2 + 0.01); g.add(r); }
  const lab = canvasTex(512, 160, (q, w, h) => { q.fillStyle = 'rgba(0,0,0,0)'; q.clearRect(0, 0, w, h); text(q, 'מזח 7 · שורה 3 · 11', w / 2, h * 0.32, 46, '#f3f1ea', 800); text(q, 'MEGA MOTORS', w / 2, h * 0.75, 40, '#f3f1ea', 900, 'ltr'); });
  const lp = plane(2.4, 0.75, lab, { transparent: true }); lp.position.set(-1.2, 1.9, W / 2 + 0.03); g.add(lp);
  const st = canvasTex(256, 256, (q, w, h) => { q.clearRect(0, 0, w, h); drawEagleStamp(q, w / 2, h / 2, w * 0.4, '#e8dfc8'); });
  const sp = plane(0.9, 0.9, st, { transparent: true }); sp.position.set(1.4, 1.2, W / 2 + 0.035); g.add(sp);
  const sm = sp.material; sm.opacity = 0.06; sm.emissive = new THREE.Color('#fff2c8'); sm.emissiveMap = st; sm.emissiveIntensity = 0;
  // החריץ בדלת (צד הקצה) וציוד בפנים
  const slit = box(0.5, 0.06, 0.02, mat('#0b0b0b', { r: 1 })); slit.position.set(L / 2 + 0.01, 1.5, 0); slit.rotation.y = Math.PI / 2; g.add(slit);
  const gear = new THREE.Group(); gear.visible = false; g.add(gear);
  const tank = cyl(0.12, 0.6, mat('#e0b300', { m: 0.5, r: 0.3 })); tank.position.set(L / 2 - 0.5, 0.4, 0.4); gear.add(tank);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 6, 14), mat('#c9b98a', { r: 0.9 })); rope.rotation.x = Math.PI / 2; rope.position.set(L / 2 - 0.6, 0.06, -0.4); gear.add(rope);
  const crane = box(0.08, 1.2, 0.08, mat('#f2b705', { m: 0.4, r: 0.4 })); crane.position.set(L / 2 - 1.2, 0.6, 0); gear.add(crane);
  return {
    group: g, size: [L, H, W], height: H, focus: { x: 1.4, y: 1.2, z: W / 2 }, focus2: { x: L / 2, y: 1.5, z: 0, side: true },
    lit: [sm], reveal(k) { sm.opacity = 0.06 + 0.9 * k; sm.emissiveIntensity = 0.6 * k; },
    open(k) { gear.visible = k > 0.2; },
    dispose: () => { for (const x of [...lp.userData.own, ...sp.userData.own]) x.dispose(); rope.geometry.dispose(); },
  };
};

// כרטיס ביקור ופתק (m13) — מונחים על המושב של הרכב האפור
B.card_note = () => {
  const g = new THREE.Group();
  const card = canvasTex(256, 150, (q, w, h) => { q.fillStyle = '#f7f7f5'; q.fillRect(0, 0, w, h); q.fillStyle = '#c8202a'; q.fillRect(0, 0, w, 34); text(q, 'מגה־מוטורס', w / 2, 17, 26, '#fff', 900); text(q, 'גדעון ברק', w / 2, 80, 30, '#222', 800); text(q, 'מנכ"ל', w / 2, 118, 22, '#555', 600); });
  const note = canvasTex(256, 256, (q, w, h) => { q.fillStyle = '#fff6b0'; q.fillRect(0, 0, w, h); text(q, 'הבוס רוצה', w / 2, 70, 30, '#203a8a', 700); text(q, 'את שלושת הרמזים.', w / 2, 120, 26, '#203a8a', 700); text(q, 'לפני הצוות.', w / 2, 170, 30, '#203a8a', 800); });
  const c = plane(0.09, 0.053, card, { e: 0 }); c.rotation.x = -Math.PI / 2; c.rotation.z = 0.3; c.position.set(-0.05, 0.004, 0); g.add(c);
  const n = plane(0.1, 0.1, note, { e: 0 }); n.rotation.x = -Math.PI / 2; n.rotation.z = -0.2; n.position.set(0.06, 0.003, 0.02); g.add(n);
  const mats = [c.material, n.material];
  for (const m of mats) { m.emissive = new THREE.Color('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = 0; }
  return { group: g, size: [0.2, 0.01, 0.12], height: 0.01, flat: true, lit: mats, reveal(k) { for (const m of mats) m.emissiveIntensity = 0.5 * k; }, dispose: () => { for (const x of [...c.userData.own, ...n.userData.own]) x.dispose(); } };
};

// שולחן עבודה (המוסך / הארכיון) — מתחתיו מניחים את הרמזים, החצאים או השטר
B.table = (o) => {
  const g = new THREE.Group();
  const top = mat(o.wood ? '#8a6440' : '#5d6670', { r: 0.7, m: o.wood ? 0 : 0.4 }), leg = mat('#3b3f44', { m: 0.6, r: 0.5 });
  const t = box(1.4, 0.06, 0.8, top); t.position.y = 0.88; g.add(t);
  for (const sx of [-0.64, 0.64]) for (const sz of [-0.34, 0.34]) { const l = box(0.05, 0.86, 0.05, leg); l.position.set(sx, 0.43, sz); g.add(l); }
  return { group: g, size: [1.4, 0.91, 0.8], height: 0.91, top: 0.91, dispose() {} };
};

// מתקן הרמה (צמיחת המוסך, שלב 2): שני עמודים וזרועות
B.lift = () => {
  const g = new THREE.Group();
  const bl = mat('#1f5fa8', { m: 0.5, r: 0.4 }), st = mat('#9aa1a6', { m: 0.8, r: 0.3 });
  for (const sx of [-1.5, 1.5]) {
    const p = box(0.3, 2.6, 0.3, bl); p.position.set(sx, 1.3, 0); g.add(p);
    for (const sz of [-0.5, 0.5]) { const a = box(0.9, 0.08, 0.1, st); a.position.set(sx * 0.72, 0.5, sz); g.add(a); }
  }
  const top = box(3.3, 0.18, 0.25, bl); top.position.y = 2.65; g.add(top);
  return { group: g, size: [3.3, 2.75, 0.4], height: 2.75, heavy: true, dispose() {} };
};

// המנגנון במגדלור (m24, m28): לוח קיר עם גלגל שיניים גדול ותא סודי מאחוריו; open(k) — התא נפתח (ריק); spin(a) — הגלגל מסתובב
B.lighthouse_mech = (o) => {
  const g = new THREE.Group();
  const wall = box(1.8, 2.2, 0.2, mat('#d9d4c7', { r: 0.95 })); wall.position.y = 1.1; g.add(wall);
  const frame = box(1.5, 1.5, 0.08, mat('#3b3f44', { m: 0.6, r: 0.5 })); frame.position.set(0, 1.25, 0.12); g.add(frame);
  const gear = B.gear({ r: 0.5, teeth: 16 });
  gear.group.position.set(0, 1.25 - 0.56, 0.2); g.add(gear.group);
  if (o.noGear) gear.group.visible = false;
  // התא הסודי (מאחורי הגלגל, בגובה העיניים): קופסה ודלתית
  const cell = box(0.34, 0.26, 0.2, mat('#2a2622', { r: 0.9 })); cell.position.set(0.55, 1.62, 0.16); g.add(cell);
  const lidP = new THREE.Group(); lidP.position.set(0.38, 1.62, 0.27); g.add(lidP);
  const lid = box(0.34, 0.26, 0.03, mat('#8a6a3a', { m: 0.6, r: 0.4 })); lid.position.set(0.17, 0, 0); lidP.add(lid);
  return {
    group: g, size: [1.8, 2.2, 0.4], height: 2.2, focus: { x: 0.45, y: 1.5, z: 0.3 }, gear,
    open(k) { lidP.rotation.y = -k * 1.8; },
    spin(a) { gear.spin(a); },
    showGear(v) { gear.group.visible = v; },
    dispose() {},
  };
};
// שני החצאים של המפה מתחברים (m25): reveal(k) — מתקרבים, ובסוף מופיע השטר
B.map_join = () => {
  const g = new THREE.Group();
  const a = B.paper({ kind: 'map_half', w: 0.42, d: 0.3 }), b = B.paper({ kind: 'map_half', w: 0.42, d: 0.3, flip: true });
  g.add(a.group); g.add(b.group);
  const deed = B.paper({ kind: 'deed', w: 0.4, d: 0.3 });
  deed.group.position.y = 0.004; deed.group.visible = false; g.add(deed.group);
  const set = (k) => { a.group.position.x = -0.32 + 0.12 * k; b.group.position.x = 0.32 - 0.12 * k; a.group.rotation.y = 0.25 * (1 - k); b.group.rotation.y = -0.2 * (1 - k); deed.group.visible = k > 0.98; if (deed.group.visible) { a.group.visible = b.group.visible = false; } };
  set(0);
  return { group: g, size: [1.0, 0.01, 0.4], height: 0.01, flat: true, reveal: set, dispose() { a.dispose(); b.dispose(); deed.dispose(); } };
};
// השוואת חותמות בארכיון (m25): השטר ליד ספר ישן פתוח, וזכוכית מגדלת עוברת ביניהם
B.stamp_compare = () => {
  const g = new THREE.Group();
  const deed = B.paper({ kind: 'deed', w: 0.36, d: 0.27 }); deed.group.position.x = -0.24; g.add(deed.group);
  const book = B.paper({ kind: 'log', title: 'ספר הארכיון', w: 0.4, d: 0.3 }); book.group.position.x = 0.24; g.add(book.group);
  const cover = box(0.44, 0.03, 0.34, mat('#5a2a1a', { r: 0.8 })); cover.position.set(0.24, -0.012, 0); g.add(cover);
  const mag = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 20), mat('#c8a24a', { m: 0.8, r: 0.3 })); ring.rotation.x = Math.PI / 2; mag.add(ring);
  const lens = cyl(0.058, 0.004, new THREE.MeshStandardMaterial({ color: '#cfe6ff', transparent: true, opacity: 0.35, roughness: 0.05 })); mag.add(lens);
  const handle = box(0.02, 0.02, 0.12, mat('#3a2a1a', { r: 0.6 })); handle.position.z = 0.12; mag.add(handle);
  mag.position.set(-0.1, 0.06, 0.07); g.add(mag);
  return { group: g, size: [0.9, 0.05, 0.4], height: 0.05, flat: true, reveal(k) { mag.position.x = -0.1 + 0.4 * Math.sin(k * Math.PI); }, dispose() { deed.dispose(); book.dispose(); ring.geometry.dispose(); lens.material.dispose(); } };
};
// מכונית המירוץ נבנית (m27): שלדה, ואז הגלגלים, המגדש והמושב מופיעים לפי ההתקדמות
B.race_build = () => {
  const g = new THREE.Group();
  const ch = B.chassis(); ch.group.position.y = 0.3; g.add(ch.group);
  const tire = mat('#1b1c1e', { r: 0.9 }), body = mat('#f2b705', { r: 0.35, m: 0.4 });
  const wheels = [];
  for (const [x, z] of [[-0.42, -0.55], [0.42, -0.55], [-0.42, 0.55], [0.42, 0.55]]) { const w = cyl(0.26, 0.18, tire); w.rotation.z = Math.PI / 2; w.position.set(x, 0.26, z); w.visible = false; g.add(w); wheels.push(w); }
  const tb = B.turbo(); tb.group.position.set(0, 0.42, 0.55); tb.group.visible = false; g.add(tb.group);
  const shell = box(0.82, 0.22, 1.5, body); shell.position.set(0, 0.5, 0); shell.visible = false; g.add(shell);
  const seat = box(0.36, 0.3, 0.3, mat('#22252b', { r: 0.8 })); seat.position.set(0, 0.62, -0.05); seat.visible = false; g.add(seat);
  return {
    group: g, size: [1.0, 0.8, 1.6], height: 0.8, heavy: true,
    open(k) { wheels.forEach((w, i) => { w.visible = k > 0.15 + i * 0.08; }); tb.group.visible = k > 0.5; seat.visible = k > 0.65; shell.visible = k > 0.85; },
    dispose() { tb.dispose(); ch.dispose(); },
  };
};

// הסרט בפתיחת המטה (שלב 5): שני עמודים וסרט אדום; open(k) — הסרט נגזר ושני החצאים נופלים
B.ribbon = () => {
  const g = new THREE.Group();
  const post = mat('#c9a227', { m: 0.8, r: 0.3 }), red = mat('#d0202a', { r: 0.5, ds: true });
  for (const x of [-1.4, 1.4]) { const p = cyl(0.05, 1.1, post); p.position.set(x, 0.55, 0); g.add(p); const b = sphere(0.08, post); b.position.set(x, 1.12, 0); g.add(b); }
  const halves = [];
  for (const sx of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(1.4 * sx, 1.0, 0); const r = box(1.4, 0.12, 0.01, red); r.position.set(-0.7 * sx, 0, 0); piv.add(r); g.add(piv); halves.push([piv, sx]); }
  const bow = box(0.2, 0.2, 0.04, red); bow.position.set(0, 1.0, 0.01); g.add(bow);
  return { group: g, size: [3, 1.2, 0.2], height: 1.2, focus: { y: 1.0, z: 0 }, open(k) { const a = Math.max(0, k - 0.6) / 0.4; for (const [piv, sx] of halves) piv.rotation.z = sx * a * 1.3; bow.visible = k < 0.6; }, dispose() {} };
};

// ---------- הכניסה ----------
// kind — שם הבנאי; opts — לפי הבנאי (label, brand, shape, size, fragile, text...)
Object.assign(B, KIT_PROPS);
// חפצים של פרק (actions/ch<N>*.js): registerProps({ wrench: (o) => ({group, size, height, dispose}) })
// שני חפצים באותו שם: השני היה דורס את הראשון בשקט, ורק אחרי שהקוד שלו נטען (הטלסקופ של h1.s11 מול זה של סיפורי הצד). הראשון נשאר, והשגיאה נראית בבדיקות
function reg(kind, fn) { if (B[kind] && B[kind] !== fn) { console.error(`[missions] חפץ בשם "${kind}" כבר רשום — צריך שם אחר`); return; } B[kind] = fn; }
export function registerProps(o) { for (const k of Object.keys(o)) reg(k, o[k]); }
export function makeProp(kind, opts = {}) {
  const fn = B[kind] || B.parcel;
  const p = fn({ ...opts, kind: opts.kind || kind });
  p.kind = kind; p.made = { kind, opts }; // לשמירה: אותו חפץ נבנה שוב (real.js leftSave)
  if (p.open) { const o0 = p.open; p.open = (k) => { p.openK = k; return o0(k); }; }
  if (p.light) { const l0 = p.light; p.light = (k) => { p.litK = k; return l0(k); }; }
  p.group.name = 'real-prop-' + kind;
  p.group.traverse((o) => { if (o.isMesh && !p.noShadow) { o.castShadow = !o.userData.thin; o.receiveShadow = true; if (o.userData.thin) o.userData.shadow = false; } });
  // חומר שהגילוי (reveal) משנה — לא משוכפל בהדגשה: קודם ההדגשה החליפה אותו בעותק, והחותמת / החריטה אף פעם לא נגלו
  if (p.lit) for (const m of p.lit) m.userData.reveal = true;
  // הדגשה: החפץ "נושם" באור חם כשאפשר לפעול עליו
  const glowMats = [];
  p.glow = (k) => {
    if (!glowMats.length) p.group.traverse((o) => { if (o.isMesh && o.material && !Array.isArray(o.material) && o.material.emissive && !o.material.userData.realGlow && !o.material.userData.reveal) { const m = o.material.clone(); m.userData.realGlow = true; m.userData.baseE = m.emissive.clone(); m.userData.baseI = m.emissiveIntensity; o.material = m; glowMats.push(m); } });
    for (const m of glowMats) { m.emissive.copy(m.userData.baseE).lerp(new THREE.Color('#ffcf4a'), Math.min(1, k)); m.emissiveIntensity = Math.max(m.userData.baseI, 0.35 * k); }
  };
  const d0 = p.dispose;
  p.dispose = () => { p.group.removeFromParent(); try { d0 && d0(); } catch { /* */ } for (const m of glowMats) m.dispose(); };
  return p;
}
export const PROP_KINDS = Object.keys(B);
// חפצים של פרק (ch<N>_props.js): registerProp('kind', (opts) => ({ group, size, height, dispose })) — ואז הם עובדים בכל סוגי השלבים
export const registerProp = reg;
