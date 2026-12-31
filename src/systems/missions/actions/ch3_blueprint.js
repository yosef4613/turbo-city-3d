// משימה 15 "שבתאי מפענח" — שרטוט שרואים (docs/v2/ch34_script.md + ביקורת 69). סוג שלב: blueprint.
// שולחן לפני המוסך: יוסף מניח שלושה רמזים (F לכל אחד) → שבתאי פורס נייר שרטוט, והקווים נמשכים לפי הדיבור →
// יוני מצביע על הנשר → מפת הנמל: מזח, שורה ומכולה לפי הפתק (A/D, F) → קו מהשעון אל עמוד הברזל, ומשם לנמל.
import { stage, npcPath, createCam, prompt, createSeq, linesOf, lockPlayer, keyDown, sfx, D, smooth, clamp, headingOf, REAL } from './ch34_kit.js';
import { addFx, removeFx } from '../jobs/fx.js';
import { readTime } from '../comms.js';
import { boxSet, quadSet, paintCanvas, text, drawCity, isTest, FONT, companionAway, companionBack, newHelp, tickHelp } from './ch3_archive.js';

const TB = { x: 1414, z: 2183.3, top: 0.92 }; // השולחן (המוסך מדרום, z גדול)
const STAND = { x: 1413.45, z: 2184.3 }; // יוסף מאחורי השולחן, פנים אל המצלמה (צפונה)
const FRONTAGE = { x: 1414, z: 2182.2 }; // לכאן ניגשים מהרחוב
const SHAB_AT = { x: 1414.8, z: 2184.3 };
const SHAB = 'shabtai', YONI = 'yoni';
const NOTE = '\u202D7 · 3 · 11\u202C';

// ---------- האטלס: שושנת הרוח, הפתק, הלוח החרוט ----------
const CELL = { rose: [0, 0, 512, 512], note: [512, 0, 1024, 340], plate: [512, 340, 1024, 680], lamp: [8, 520, 56, 568] };
function atlasDraw(g) {
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024);
  // העתק השושנה: פחם על נייר
  g.fillStyle = '#e9ddc0'; g.fillRect(0, 0, 512, 512);
  g.translate(256, 256);
  g.strokeStyle = '#3a342c'; g.lineWidth = 8;
  for (const r of [218, 190, 60]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, L = i % 4 === 0 ? 186 : i % 2 === 0 ? 135 : 95;
    g.fillStyle = i % 2 ? '#8a8272' : '#3a342c';
    g.beginPath(); g.moveTo(Math.sin(a) * L, -Math.cos(a) * L); g.lineTo(Math.sin(a + 0.35) * 40, -Math.cos(a + 0.35) * 40); g.lineTo(Math.sin(a - 0.35) * 40, -Math.cos(a - 0.35) * 40); g.fill();
  }
  // החץ: צפון־מערב
  g.strokeStyle = '#b3261e'; g.fillStyle = '#b3261e'; g.lineWidth = 16; g.beginPath(); g.moveTo(0, 0); g.lineTo(-120, -120); g.stroke();
  g.beginPath(); g.moveTo(-160, -160); g.lineTo(-88, -138); g.lineTo(-138, -88); g.fill();
  text(g, 'צ', 0, -232, 40, '#2a241c');
  g.setTransform(1, 0, 0, 1, 0, 0);
  // פתק המספרים
  g.fillStyle = '#f7dc6a'; g.fillRect(512, 0, 512, 340);
  text(g, 'מהעמוד במרינה', 768, 70, 52, '#4a3a08');
  text(g, NOTE, 768, 200, 130, '#1d1a10', { weight: 800 });
  // הלוח החרוט מהגבעה
  g.fillStyle = '#9a7a3c'; g.fillRect(512, 340, 512, 340);
  g.strokeStyle = '#3a2a0c'; g.lineWidth = 10; g.strokeRect(530, 358, 476, 304);
  g.lineWidth = 7;
  for (const [x, y, r] of [[640, 470, 66], [742, 520, 44]]) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r + 16), y + Math.sin(a) * (r + 16)); g.stroke(); }
  }
  g.beginPath(); g.ellipse(890, 490, 40, 95, 0, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(960, 380); g.lineTo(960, 570); g.stroke(); g.fillStyle = '#3a2a0c'; g.fillRect(938, 560, 44, 60);
  g.fillStyle = '#fff0b0'; g.fillRect(0, 512, 64, 64);
}

// ---------- נייר השרטוט: כל חלק נמשך לפי ההתקדמות p (0..1), ומודגש כשמדברים עליו ----------
const stroke = (g, pts, p) => { // קו שנמשך: רק p מהאורך
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let left = L * clamp(p);
  if (left <= 0) return;
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length && left > 0; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]), k = Math.min(1, left / (d || 1));
    g.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k);
    left -= d;
  }
  g.stroke();
};
const circle = (cx, cy, r, n = 48) => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cy + Math.sin((i / n) * Math.PI * 2) * r]);
const gear = (cx, cy, r, teeth) => {
  const pts = [];
  for (let i = 0; i <= teeth * 4; i++) { const a = (i / (teeth * 4)) * Math.PI * 2, rr = i % 4 < 2 ? r : r * 0.84; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  return pts;
};
const PART = {
  tower: { paths: () => [[[380, 660], [430, 170], [594, 170], [644, 660], [380, 660]], [[420, 170], [420, 120], [604, 120], [604, 170]], circle(512, 92, 28), [[405, 400], [619, 400]]] },
  gears: { name: 'גלגלי שיניים', paths: () => [gear(170, 190, 108, 14), circle(170, 190, 26), gear(292, 268, 64, 9), circle(292, 268, 16), [[336, 312], [420, 400]]], label: [190, 355] },
  lens: { name: 'עדשה', paths: () => [circle(850, 190, 112), circle(850, 190, 80), circle(850, 190, 46), [[850, 60], [850, 320]], [[738, 190], [606, 150]]], label: [850, 350] },
  weight: { name: 'משקולת', paths: () => [[[240, 420], [240, 560]], [[200, 560], [280, 560], [296, 640], [184, 640], [200, 560]], circle(240, 408, 22), [[240, 386], [240, 340], [300, 320]]], label: [240, 682] },
  stamp: { name: '', paths: () => [circle(850, 560, 108), circle(850, 560, 92), [[780, 535], [815, 505], [850, 540], [885, 505], [920, 535]], [[850, 540], [850, 630]], [[825, 565], [875, 565]], [[795, 595], [818, 628], [850, 636], [882, 628], [905, 595]]], label: [850, 694] },
};
const FULL = { tower: 1, gears: 1, lens: 1, weight: 1, stamp: 1 };
function drawBlueprint(g, W, H, prog, hi) {
  g.fillStyle = '#1d5190'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 2;
  for (let x = 0; x <= W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y <= H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const [id, part] of Object.entries(PART)) {
    const p = prog[id] || 0;
    if (p <= 0) continue;
    const on = hi === id;
    g.strokeStyle = on ? '#ffe14d' : '#eaf4ff';
    g.lineWidth = on ? 11 : 6;
    const paths = part.paths();
    paths.forEach((path, i) => stroke(g, path, p * paths.length - i));
    if (part.label && p > 0.6) {
      const [x, y] = part.label;
      if (id === 'stamp') text(g, on ? 'נשר עם עוגן' : 'חותמת', x, y, on ? 40 : 32, on ? '#ffe14d' : '#eaf4ff', { weight: 800 });
      else text(g, part.name, x, y, on ? 48 : 34, on ? '#ffe14d' : '#eaf4ff', { weight: 800 });
    }
  }
  if ((prog.tower || 0) > 0.9) text(g, 'מנגנון מגדלור', 512, 696, 40, '#eaf4ff', { weight: 800 });
}

// ---------- מפת הנמל: מזח → שורה → מכולה ----------
const PICK = [
  { q: 'איזה מזח?', hud: 'בחר מזח', n: 9, want: 7 },
  { q: 'איזו שורה?', hud: 'בחר שורה', n: 6, want: 3 },
  { q: 'איזו מכולה?', hud: 'בחר מכולה', n: 14, want: 11 },
];
function drawPort(g, W, H, m) {
  g.fillStyle = '#d9c38c'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff6de'; g.fillRect(16, 12, W - 32, 112);
  text(g, m.msg || (m.k < 3 ? `מפת הנמל הישן — ${PICK[m.k].q}` : 'נמצא!'), W * 0.63, 68, 48, m.msg ? '#b3241a' : '#1d1408', { weight: 800, max: W * 0.68 });
  // הפתק מונח על המפה
  g.fillStyle = '#f7dc6a'; g.fillRect(36, 26, 240, 86);
  text(g, NOTE, 156, 72, 56, '#1d1a10', { weight: 800 });
  g.fillStyle = m.k === 0 ? '#7fb1c4' : '#c9b892'; g.fillRect(16, 140, W - 32, H - 156);
  const tag = (label, x, y, sel, done) => {
    g.fillStyle = sel ? '#d0352a' : done ? '#1f7a43' : '#fff8e4'; g.beginPath(); g.roundRect(x - 34, y - 30, 68, 60, 10); g.fill();
    g.strokeStyle = '#4a3216'; g.lineWidth = 3; g.stroke();
    text(g, String(label), x, y + 2, 40, sel || done ? '#fff' : '#2a1c08', { weight: 800 });
  };
  const colors = ['#b5553a', '#3f6f8f', '#5c7a4a', '#c98f32', '#7a6a9a'];
  const boxAt = (x, y, w, h, i, sel) => {
    g.fillStyle = colors[i % colors.length]; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3;
    for (let k = x + 12; k < x + w - 4; k += 14) { g.beginPath(); g.moveTo(k, y + 5); g.lineTo(k, y + h - 5); g.stroke(); }
    if (sel) { g.strokeStyle = '#d0352a'; g.lineWidth = 10; g.strokeRect(x - 7, y - 7, w + 14, h + 14); }
  };
  const flash = m.k < 3 && m.h && m.h.help && m.h.blink ? PICK[m.k].want : 0;
  const glow = (x, y, w, h) => { g.fillStyle = 'rgba(255,205,40,.9)'; g.fillRect(x, y, w, h); };
  if (m.k === 0) {
    g.fillStyle = '#a89a7c'; g.fillRect(16, H - 150, W - 32, 134);
    text(g, 'הרציף', W / 2, H - 50, 40, '#3a2c16', { weight: 800 });
    for (let i = 1; i <= 9; i++) {
      const x = W - 70 - (i - 1) * 110, sel = i === m.sel;
      if (i === flash) glow(x - 50, 172, 100, H - 300);
      g.fillStyle = sel ? '#f2d488' : '#c2b290'; g.fillRect(x - 32, 190, 64, H - 340);
      for (let k = 0; k < 6; k++) { g.fillStyle = colors[(i + k) % colors.length]; g.fillRect(x - 20, 212 + k * 58, 40, 44); }
      if (sel) { g.strokeStyle = '#d0352a'; g.lineWidth = 8; g.strokeRect(x - 38, 184, 76, H - 328); }
      tag(i, x, H - 116, sel, false);
    }
  } else if (m.k === 1) {
    text(g, 'מזח 7', W / 2, 172, 40, '#3a2c16', { weight: 800 });
    for (let r = 1; r <= 6; r++) {
      const y = 204 + (r - 1) * 84, sel = r === m.sel;
      if (sel) { g.fillStyle = '#f2d488'; g.fillRect(40, y - 6, W - 80, 74); }
      if (r === flash) glow(28, y - 10, W - 56, 82);
      tag(r, W - 92, y + 31, sel, false);
      for (let k = 0; k < 8; k++) boxAt(70 + k * 100, y + 6, 84, 50, r + k, false);
    }
  } else {
    text(g, 'מזח 7 · שורה 3', W / 2, 178, 40, '#3a2c16', { weight: 800 });
    for (let i = 1; i <= 14; i++) {
      const col = (i - 1) % 7, line = Math.floor((i - 1) / 7), x = W - 162 - col * 138, y = 236 + line * 220;
      const sel = m.k < 3 && i === m.sel, done = m.k >= 3 && i === 11;
      if (i === flash) glow(x - 18, y - 18, 152, 146);
      boxAt(x, y, 116, 110, i, sel);
      if (done) { g.strokeStyle = '#1f7a43'; g.lineWidth = 14; g.strokeRect(x - 10, y - 10, 136, 130); }
      tag(i, x + 58, y + 150, sel, done);
    }
  }
}
// הקו מהשעון אל עמוד הברזל, ומשם לנמל (p: 0..1 הקו הראשון, 1..2 השני)
function drawRoute(g, E, W, H, p) {
  g.fillStyle = '#d9c38c'; g.fillRect(0, 0, W, H);
  const P = drawCity(g, E, { x0: 100, z0: 850, x1: 2700, z1: 3050 }, { x: 16, y: 16, w: W - 32, h: H - 32 });
  g.strokeStyle = '#6b4a22'; g.lineWidth = 6; g.strokeRect(16, 16, W - 32, H - 32);
  const clock = P(1480, 1760), post = P(962, 1200), port = P(1400, 2802);
  const mark = (q, name, color, dy) => {
    g.fillStyle = color; g.beginPath(); g.arc(q[0], q[1], 16, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke();
    g.font = `800 36px ${FONT}`;
    const w = g.measureText(name).width + 24, x = q[0], y = q[1] + dy;
    g.fillStyle = 'rgba(255,248,228,.95)'; g.beginPath(); g.roundRect(x - w / 2, y - 25, w, 50, 8); g.fill();
    text(g, name, x, y + 2, 36, '#2a1c08', { weight: 800 });
  };
  g.lineCap = 'round'; g.lineWidth = 13; g.setLineDash([26, 18]);
  g.strokeStyle = '#c4271c'; stroke(g, [clock, post], p);
  g.strokeStyle = '#1d3f8f'; stroke(g, [post, [post[0] + (port[0] - post[0]) * 0.25, post[1] + 250], port], p - 1);
  g.setLineDash([]);
  mark(clock, 'השעון', '#c4271c', 46);
  if (p >= 1) mark(post, 'עמוד הברזל', '#c4271c', -46);
  if (p >= 2) { mark(port, 'הנמל הישן', '#1d3f8f', -48); g.fillStyle = '#f7dc6a'; g.fillRect(port[0] + 110, port[1] - 36, 230, 72); text(g, NOTE, port[0] + 225, port[1] + 2, 50, '#1d1a10', { weight: 800 }); }
}

// ---------- התפאורה ----------
let SET = null;
const ITEMS = [
  { id: 'rose', label: 'העתק שושנת הרוח', hw: 0.21, hh: 0.21, x: 0.65, z: 0.05 },
  { id: 'note', label: 'פתק המספרים', hw: 0.17, hh: 0.115, x: -0.64, z: -0.24 },
  { id: 'plate', label: 'הלוח החרוט', hw: 0.2, hh: 0.135, x: -0.66, z: 0.14 },
];
function dropSet() {
  const s = SET;
  if (!s) return;
  SET = null;
  removeFx(s.fx);
  s.stage.dispose();
  if (s.sheet) s.sheet.tex.dispose();
  const N = REAL.npcOf(s.E);
  if (N) for (const [id, mine] of Object.entries(s.mine)) { if (!N.get(id)) continue; N.follow(id, null); N.point(id, false); N.talk(id, false); if (mine) N.despawn(id); }
}
function buildSet(E) {
  if (SET) return SET;
  const st = stage(E, 'blueprint');
  const gy = REAL.groundY(E, TB.x, TB.z), top = gy + TB.top;
  const atlas = paintCanvas(1024, 1024, atlasDraw);
  const sheet = paintCanvas(1024, 724, null);
  const fixed = boxSet(80), quads = quadSet(4, atlas), paper = quadSet(1, sheet);
  fixed.add(TB.x, top - 0.035, TB.z, 2.1, 0.07, 1.2, '#8a5a32');
  for (const dx of [-0.96, 0.96]) for (const dz of [-0.52, 0.52]) fixed.add(TB.x + dx, gy + 0.43, TB.z + dz, 0.1, 0.86, 0.1, '#3c4046');
  fixed.add(TB.x, gy + 0.3, TB.z, 1.9, 0.05, 0.95, '#6b4527');
  fixed.add(TB.x - 0.4, gy + 0.43, TB.z + 0.1, 0.55, 0.22, 0.32, '#b23b2e'); // ארגז כלים על המדף
  fixed.add(TB.x - 0.4, gy + 0.56, TB.z + 0.1, 0.3, 0.05, 0.05, '#2a2a2a');
  // מנורת שולחן
  fixed.add(TB.x + 0.92, top + 0.025, TB.z + 0.45, 0.2, 0.05, 0.2, '#2c2f33');
  fixed.add(TB.x + 0.92, top + 0.3, TB.z + 0.45, 0.035, 0.55, 0.035, '#c9a24a');
  fixed.add(TB.x + 0.76, top + 0.57, TB.z + 0.4, 0.36, 0.035, 0.035, '#c9a24a');
  fixed.add(TB.x + 0.58, top + 0.55, TB.z + 0.36, 0.24, 0.12, 0.22, '#d98a1f');
  // הקומקום של יוני הוזז לארגז שליד השולחן
  fixed.add(TB.x + 1.55, gy + 0.2, TB.z - 0.4, 0.45, 0.4, 0.45, '#b58a55');
  fixed.add(TB.x + 1.55, gy + 0.52, TB.z - 0.4, 0.22, 0.24, 0.22, '#c9ced4');
  fixed.add(TB.x + 1.55, gy + 0.66, TB.z - 0.4, 0.14, 0.04, 0.14, '#30343a');
  fixed.add(TB.x + 1.69, gy + 0.56, TB.z - 0.4, 0.14, 0.05, 0.05, '#c9ced4');
  // גלילי נייר בקצה
  fixed.add(TB.x + 0.95, top + 0.05, TB.z - 0.2, 0.09, 0.09, 0.6, '#e8e2cf');
  // סככת עבודה: שני עמודים, קורות, גג פח בפסים
  const WALL = 2185.32;
  for (const x of [TB.x - 2.35, TB.x + 2.35]) {
    fixed.add(x, gy + 1.33, TB.z - 0.75, 0.1, 2.66, 0.1, '#3c4046');
    st.solid({ minX: x - 0.07, maxX: x + 0.07, minZ: TB.z - 0.82, maxZ: TB.z - 0.68, minY: gy, maxY: gy + 2.6 });
    fixed.add(x, gy + 2.66, (TB.z - 0.75 + WALL) / 2, 0.1, 0.1, WALL - TB.z + 0.75, '#3c4046');
  }
  for (let i = 0; i < 12; i++) fixed.add(TB.x - 2.2 + i * 0.4, gy + 2.74, (TB.z - 0.9 + WALL) / 2, 0.4, 0.05, WALL - TB.z + 0.9, i % 2 ? '#2f7fa8' : '#3d93bd');
  fixed.add(TB.x, gy + 2.66, TB.z - 0.88, 4.82, 0.14, 0.06, '#e8a62b');
  // לוח כלים מחורר, וכלים תלויים
  const B = WALL - 0.02;
  fixed.add(TB.x, gy + 1.72, B, 3.1, 1.25, 0.05, '#caa871');
  fixed.add(TB.x, gy + 2.36, B - 0.02, 3.2, 0.07, 0.07, '#6b4527');
  fixed.add(TB.x, gy + 1.08, B - 0.02, 3.2, 0.07, 0.07, '#6b4527');
  const T = (dx, y, w, h, color) => fixed.add(TB.x + dx, gy + y, B - 0.05, w, h, 0.04, color);
  T(-1.3, 1.95, 0.07, 0.5, '#8a5a32'); T(-1.3, 2.2, 0.28, 0.11, '#4b5057'); // פטיש
  T(-0.95, 1.9, 0.07, 0.55, '#aeb4ba'); T(-0.95, 2.19, 0.17, 0.14, '#aeb4ba'); // מפתח
  T(-0.7, 1.82, 0.06, 0.4, '#aeb4ba'); T(-0.7, 2.04, 0.13, 0.11, '#aeb4ba');
  T(1.05, 2.02, 0.55, 0.2, '#b9c0c6'); T(1.4, 2.02, 0.17, 0.26, '#b23b2e'); // מסור
  for (const [i, c] of ['#b23b2e', '#e8a62b', '#2f7fa8'].entries()) { T(0.6 + i * 0.14, 1.45, 0.07, 0.2, c); T(0.6 + i * 0.14, 1.66, 0.025, 0.24, '#aeb4ba'); } // מברגים
  T(-1.2, 1.35, 0.5, 0.06, '#e8a62b'); T(-1.45, 1.43, 0.06, 0.2, '#e8a62b'); // זוויתן
  fixed.commit();
  fixed.mesh.material.emissive.set('#2b2014'); // אור חם של מנורת העבודה (בלי אור חי)
  st.root.add(fixed.mesh, quads.mesh, paper.mesh);
  st.solid({ minX: TB.x - 1.05, maxX: TB.x + 1.05, minZ: TB.z - 0.6, maxZ: TB.z + 0.6, minY: gy, maxY: top });
  quads.set(3, [TB.x + 0.58, top + 0.488, TB.z + 0.36], [-0.1, 0, 0], [0, 0, 0.09], CELL.lamp);
  quads.commit();
  const s = SET = { E, stage: st, gy, top, fixed, quads, paper, sheet, mine: {}, spawned: false, key: '', fx: null, away: 0 };
  s.fx = addFx({ frame: (dt) => { s.away += dt; if (s.away < 1) return; s.away = 0; let a = null; try { a = E.api('missions').active(); } catch { /* */ } if (!a || a.id !== 'm15') dropSet(); } });
  return s;
}
function ensureCrew(E) {
  const N = REAL.npcOf(E);
  if (!N || !SET) return N;
  for (const [id, pose] of [[SHAB, { ...SHAB_AT, heading: headingOf(-0.25, -1) }], [YONI, { x: TB.x - 3.4, z: TB.z - 0.2, heading: headingOf(1, -0.3) }]]) {
    if (SET.mine[id] === undefined) SET.mine[id] = !N.get(id);
    if (!N.get(id) || !SET.spawned) { N.spawn(id, pose); npcPath(E, id, [], { face: pose.heading }); }
  }
  SET.spawned = true;
  return N;
}
function placeItem(i, k, from) { // k: 0..1 — החפץ עובר מהיד לשולחן
  const it = ITEMS[i], tx = TB.x + it.x, tz = TB.z + it.z, ty = SET.top + 0.022 + i * 0.002, e = smooth(k);
  const c = from ? [from.x + (tx - from.x) * e, from.y + (ty - from.y) * e + Math.sin(e * Math.PI) * 0.18, from.z + (tz - from.z) * e] : [tx, ty, tz];
  SET.quads.set(i, c, [-it.hw, 0, 0], [0, 0, it.hh], CELL[it.id]);
  SET.quads.commit();
}
// נייר השרטוט / המפה על השולחן: w 0..1 — נפרש
function unroll(w) {
  if (!SET) return;
  const hw = 0.47 * w, hh = 0.33;
  if (w <= 0.01) SET.paper.hide(0);
  else SET.paper.set(0, [TB.x + 0.47 - hw, SET.top + 0.014, TB.z], [-hw, 0, 0], [0, 0, hh], [0, 0, 1024, 724]);
  SET.paper.commit();
}
const paint = (draw) => SET && SET.sheet && SET.sheet.redraw(draw);
function blueprintTo(prog, hi) { // מצייר מחדש רק כשמשהו השתנה (בקפיצות של 5%)
  if (!SET) return;
  const key = hi + '|' + Object.entries(prog).map(([k, v]) => k + Math.round(clamp(v) * 20)).join(',');
  if (key === SET.key) return;
  SET.key = key;
  paint((g, W, H) => drawBlueprint(g, W, H, prog, hi));
}

// ---------- שלב ----------
const player = (E) => E.api('player');
const hideYosef = (E, v) => { const P = player(E); if (P.setHidden) P.setHidden(v); };
const pose = (E, k) => { const P = player(E); if (P.setAction) P.setAction(k, { prop: null }); };
const act = (M, s, E, action, kind) => REAL.act(M, s, E, action, { kind });
const lock = (st, E) => { lockPlayer(E, true); st.locked = true; };
const unlock = (st, E) => { if (st.locked) { lockPlayer(E, false); st.locked = false; } };
const overShot = (k = 1) => ({ x: TB.x, y: SET.top + 1.02 * k, z: TB.z - 0.42 * k, lx: TB.x, ly: SET.top, lz: TB.z + 0.01, fov: 50 });
const tableShot = () => ({ x: TB.x + 0.3, y: SET.gy + 2.15, z: TB.z - 3.4, lx: TB.x, ly: SET.gy + 1.1, lz: TB.z + 0.4, fov: 46 });
const talkers = (E, id) => { const N = REAL.npcOf(E); if (N) for (const q of [SHAB, YONI]) N.talk(q, q === id); };

// הרחבה שלפני השולחן פנויה: רכב שעומד בין המצלמה לשולחן (גם הרכב של יוסף) חונה בצד הכביש. בלי זה רואים את החידה דרך לוח הכלים
const inYard = (v) => Math.abs(v.x - TB.x) < 8.5 && v.z > TB.z - 9.5 && v.z < TB.z + 3.5;
function clearYard(E) {
  const V = E.api('vehicles'), net = E.env().net, q = net.nearest(TB.x, TB.z, { maxDist: 60 });
  try { E.api('traffic').clearArea(TB.x, TB.z - 3, 11); } catch { /* */ }
  if (!q || !V.list) return;
  let k = 0;
  for (const v of V.list().filter((o) => o.driver !== 'ai' && inYard(o))) {
    // בכביש שליד המוסך, 15 מ' ויותר מהשולחן, בצד הימני
    for (; k < 8; k++) {
      const e = E.place({ x: q.x + (k % 2 ? -1 : 1) * (15 + 7 * (k >> 1)), z: q.z, approx: true }, 'road');
      if (!e || D(e, TB) < 13) continue;
      const h = e.heading || 0, at = { x: e.x + Math.cos(h) * 2.6, z: e.z + Math.sin(h) * 2.6, heading: h };
      if (V.list().some((o) => o.id !== v.id && D(o, at) < 5)) continue;
      V.teleport(v.id, at); V.setControls(v.id, { brake: 1, handbrake: 1 }); k++; break;
    }
  }
}

function putItem(M, s, st, E) {
  if (!st.n) clearYard(E); // ברגע שהמצלמה עוברת לשולחן
  lock(st, E);
  player(E).teleport(STAND.x, STAND.z, 0);
  pose(E, 'give'); st.posed = true;
  st.put = { i: st.n, t: 0, from: { x: STAND.x + 0.15, y: SET.gy + 1.08, z: STAND.z - 0.5 } };
  act(M, s, E, 'place', ITEMS[st.n].id);
  st.cam = st.cam || createCam(E);
  st.cam.hud(true); // F על כל רמז: ההוראה חייבת להיות על המסך
  st.cam.go(st.n ? null : tableShot(), tableShot(), 0.6);
  const N = REAL.npcOf(E);
  if (N) N.lookAt(SHAB, TB.x + ITEMS[st.n].x, SET.top, TB.z + ITEMS[st.n].z);
  sfx(E, 'click', 0.4);
  M.dirty = true;
}
// הפיענוח
function decodeSeq(M, s, st, E) {
  const l03 = linesOf(s, 'm15.03')[0], tx = (l03 && l03.text) || '';
  const dur = readTime(tx) * 0.95;
  const at = (w, d) => { const i = tx.indexOf(w); return i < 0 ? d : (i / tx.length) * dur; };
  const tm = { gears: at('גלגלי', 2), lens: at('עדשה', 3.2), weight: at('משקולת', 4.2), stamp: at('וכאן', 5.4) };
  const N = () => REAL.npcOf(E);
  lock(st, E);
  st.cam = st.cam || createCam(E);
  st.cam.hud(false);
  st.seq = createSeq(E, M, [
    {
      name: 'clues', min: 3, lines: linesOf(s, 'm15.02'),
      start: () => { talkers(E, SHAB); if (N()) { N().lookAt(SHAB, STAND.x, SET.gy + 1.6, STAND.z); N().point(SHAB, true); } },
      cam: (cam) => cam.go(tableShot(), { x: TB.x - 0.2, y: SET.gy + 1.95, z: TB.z - 2.6, lx: TB.x + 0.35, ly: SET.gy + 1.2, lz: TB.z + 0.5, fov: 46 }, 4),
      end: () => { if (N()) N().point(SHAB, false); },
    },
    {
      name: 'draw', min: dur + 0.6, lines: l03 ? [l03] : [],
      start: () => { hideYosef(E, true); talkers(E, SHAB); st.hi = null; blueprintTo({}, null); if (N()) N().lookAt(SHAB, TB.x, SET.top, TB.z); sfx(E, 'click', 0.5); },
      cam: (cam) => cam.go(overShot(0.92), overShot(0.84), dur),
      tick: (dt, t) => {
        unroll(smooth(t / 0.7));
        const prog = { tower: (t - 0.5) / 1.6 };
        let hi = null;
        for (const id of ['gears', 'lens', 'weight', 'stamp']) { prog[id] = (t - tm[id] + 0.35) / 1.0; if (t >= tm[id]) hi = id; }
        if (hi !== st.hi) { st.hi = hi; if (hi) sfx(E, 'click', 0.45); }
        blueprintTo(prog, hi);
      },
      end: () => { unroll(1); blueprintTo(FULL, 'stamp'); },
    },
    {
      name: 'eagle', min: 3.2, lines: linesOf(s, 'm15.04'),
      start: () => {
        hideYosef(E, false); talkers(E, YONI); st.pointed = false;
        st.yoni = npcPath(E, YONI, [{ x: TB.x - 2.0, z: TB.z + 0.2 }, { x: TB.x - 1.42, z: TB.z + 0.35 }], { speed: 2.3, face: headingOf(1, -0.45) });
      },
      cam: (cam) => cam.go({ x: TB.x + 0.2, y: SET.gy + 2.15, z: TB.z - 3.3, lx: TB.x - 0.5, ly: SET.gy + 1.15, lz: TB.z + 0.3, fov: 46 }, { x: TB.x - 0.1, y: SET.gy + 2.0, z: TB.z - 2.8, lx: TB.x - 0.45, ly: SET.gy + 1.15, lz: TB.z + 0.3, fov: 44 }, 3.5),
      tick: (dt, t) => { if (t > 1.3 && !st.pointed && N()) { st.pointed = true; N().lookAt(YONI, TB.x - 0.3, SET.top, TB.z - 0.2); N().point(YONI, true); } },
    },
    {
      name: 'smart', min: 2.5, lines: linesOf(s, 'm15.05'),
      start: () => { talkers(E, SHAB); if (N()) { N().point(YONI, false); N().lookAt(SHAB, TB.x - 1.4, SET.gy + 1.55, TB.z + 0.35); N().lookAt(YONI, SHAB_AT.x, SET.gy + 1.65, SHAB_AT.z); N().gesture(SHAB, 'thanks', 2.4); } },
      cam: (cam) => cam.go(null, { x: TB.x - 0.1, y: SET.gy + 1.85, z: TB.z - 3.0, lx: TB.x, ly: SET.gy + 1.35, lz: TB.z + 0.6, fov: 46 }, 1.2),
      end: () => talkers(E, null),
    },
  ], { cam: st.cam, keepCam: true });
  st.phase = 'seq';
  act(M, s, E, 'inspect', 'blueprint');
  M.dirty = true;
}
function mapStart(M, s, st, E, k = 0) {
  st.phase = 'mini_map';
  st.m = { k, sel: 1, shake: 0, held: {}, done: 0, h: newHelp() };
  lock(st, E);
  hideYosef(E, true);
  unroll(1);
  paint((g, W, H) => drawPort(g, W, H, st.m));
  st.cam = st.cam || createCam(E);
  st.cam.hud(true); // A/D ו-F: ההוראה והתשובה "לא" על המסך, לא מוסתרות מאחורי הפסים השחורים
  st.cam.go(null, overShot(0.82), 1.0);
  M.dirty = true;
}
function mapPick(M, s, st, E) {
  const m = st.m;
  if (m.k >= 3) return false;
  if (E.lockMark) E.lockMark();
  if (m.sel !== PICK[m.k].want) {
    m.shake = 0.5; sfx(E, 'click', 0.9);
    m.h.miss++;
    m.msg = `לא. בפתק: ${NOTE} — מזח, שורה, מכולה`; m.msgT = 3.4; paint((g, W, H) => drawPort(g, W, H, m)); // על המפה: הודעות מוסתרות בסצנה
    return true;
  }
  m.k++; m.msg = null; m.msgT = 0; m.sel = 1; m.h = newHelp(); sfx(E, 'click', 0.6);
  act(M, s, E, 'mark', 'map');
  paint((g, W, H) => drawPort(g, W, H, m));
  M.dirty = true;
  return true;
}
function tickMap(M, s, st, E, dt) {
  const m = st.m;
  st.cam.tick(dt); prompt(m.k < 3);
  if (m.msgT > 0 && (m.msgT -= dt) <= 0) { m.msg = null; paint((g, W, H) => drawPort(g, W, H, m)); }
  for (const [k, d] of [['left', 1], ['right', -1]]) {
    const on = keyDown(E, k);
    if (on && !m.held[k] && m.k < 3) { const n = PICK[m.k].n; m.sel = ((m.sel - 1 + d + n) % n) + 1; paint((g, W, H) => drawPort(g, W, H, m)); sfx(E, 'click', 0.25); }
    m.held[k] = on;
  }
  if (m.k < 3) {
    const h = tickHelp(m.h, dt);
    if (h === 'pick') { m.sel = PICK[m.k].want; mapPick(M, s, st, E); }
    else if (h) paint((g, W, H) => drawPort(g, W, H, m));
  }
  if (m.shake > 0) { m.shake = Math.max(0, m.shake - dt); SET.paper.mesh.position.x = Math.sin(m.shake * 55) * 0.03 * m.shake; }
  if (m.k >= 3) { m.done += dt; if (m.done > 1.6) lineSeq(M, s, st, E); }
}
// הקו על מפת העיר, תוך כדי שבתאי מסביר
function lineSeq(M, s, st, E) {
  let last = -1;
  const draw = (p) => { const q = Math.round(clamp(p, 0, 2) * 30) / 30; if (q !== last) { last = q; paint((g, W, H) => drawRoute(g, E, W, H, q)); } };
  lock(st, E);
  hideYosef(E, true);
  unroll(1);
  SET.paper.mesh.position.x = 0;
  st.cam = st.cam || createCam(E);
  st.cam.hud(false);
  st.seq = createSeq(E, M, [{
    name: 'line', min: 7.5, lines: linesOf(s, 'm15.06'),
    start: () => { talkers(E, SHAB); draw(0); },
    cam: (cam) => cam.go(null, overShot(0.76), 1.5),
    tick: (dt, t) => draw(t < 4 ? (t - 1) / 2.2 : 1 + (t - 4) / 2.4),
    end: () => { draw(2); talkers(E, null); },
  }, {
    name: 'close', min: 2,
    start: () => { hideYosef(E, false); const N = REAL.npcOf(E); if (N) { N.gesture(YONI, 'watch', 1.5); N.lookAt(YONI, STAND.x, SET.gy + 1.6, STAND.z); N.lookAt(SHAB, STAND.x, SET.gy + 1.6, STAND.z); } },
    cam: (cam) => cam.go(null, tableShot(), 1.8),
  }], { cam: st.cam, keepCam: true });
  st.phase = 'line';
  M.dirty = true;
}
const near = (E) => !E.pos().vid && D(E.pos(), TB) <= 2.3;
function cleanup(st, E) {
  if (st.seq) { st.seq.stop(); st.seq = null; }
  if (st.cam) st.cam.end();
  st.put = null;
  hideYosef(E, false);
  unlock(st, E);
  if (st.posed) { pose(E, null); st.posed = false; }
}

export const HANDLERS = {
  blueprint: {
    enter(M, s, st, E) {
      Object.assign(st, { n: 0, phase: 'put', req: { foot: true } });
      st.comp = companionAway(E);
      buildSet(E);
      ensureCrew(E);
      // נכנסו עם הרכב עד השולחן: הוא חונה בצד, במסך מושחר
      const p = E.pos(), U = E.api('ui');
      if (inYard(p) && p.vid) { U.fade(true, 200); clearYard(E); U.fade(false, 600); }
    },
    // שמירה באמצע השלב: כמה הונחו, באיזה שלב פנימי, וכמה סומנו במפה
    save(st) { return { n: st.put ? st.n + 1 : st.n, phase: st.phase, k: st.m ? st.m.k : 0, comp: st.comp }; },
    restore(M, s, st, E, data) {
      if (!data || !SET) return;
      st.comp = st.comp || !!data.comp;
      st.n = clamp(data.n | 0, 0, 3);
      if (st.n) clearYard(E);
      for (let i = 0; i < st.n; i++) placeItem(i, 1);
      if (st.n < 3) return;
      st.req = null;
      if (data.phase === 'mini_map' && data.k < 3) mapStart(M, s, st, E, data.k | 0);
      else if (data.phase === 'line' || (data.phase === 'mini_map' && data.k >= 3)) lineSeq(M, s, st, E);
      else decodeSeq(M, s, st, E);
    },
    tick(M, s, st, E, dt) {
      if (!SET) { cleanup(st, E); Object.assign(st, { n: 0, phase: 'put' }); buildSet(E); }
      const N = ensureCrew(E);
      if (st.phase === 'put') {
        prompt(!st.put && st.locked); // "F — הנח: …" חייב להיראות גם כשהמצלמה על השולחן
        if (!st.put) {
          // בין רמז לרמז יוסף ליד השולחן והמצלמה מולו. 12 שניות בלי F — מניח לבד
          if (st.n > 0 && !st.locked && near(E)) { lock(st, E); st.cam = st.cam || createCam(E); st.cam.hud(true); st.cam.go(tableShot(), tableShot(), 0.1); }
          if (st.n > 0 && st.locked) { st.cam.tick(dt); if ((st.wait = (st.wait || 0) + dt) > 12) putItem(M, s, st, E); }
          return null;
        }
        st.cam.tick(dt);
        st.put.t += dt;
        placeItem(st.put.i, st.put.t / 0.8, st.put.from);
        if (st.put.t > 1.1) {
          st.put = null; st.n++;
          pose(E, null); st.posed = false;
          sfx(E, 'click', 0.6);
          if (st.n >= 3) decodeSeq(M, s, st, E);
          else { st.wait = 0; if (N) N.gesture(SHAB, 'thanks', 1.2); } // המצלמה נשארת על השולחן: מאחוריו מצלמת המשחק נכנסת ללוח הכלים
          M.dirty = true;
        }
      } else if (st.phase === 'seq') {
        if (st.seq.tick(dt)) { st.seq = null; mapStart(M, s, st, E); }
      } else if (st.phase === 'mini_map') tickMap(M, s, st, E, dt);
      else if (st.phase === 'line' && st.seq.tick(dt)) { st.seq = null; return 'done'; }
      return null;
    },
    wantsInteract(M, s, st, E) {
      if (st.phase === 'mini_map') return st.m.k < 3;
      return st.phase === 'put' && !st.put && near(E);
    },
    interact(M, s, st, E) {
      if (!HANDLERS.blueprint.wantsInteract(M, s, st, E)) return false;
      if (st.phase === 'mini_map') return mapPick(M, s, st, E);
      putItem(M, s, st, E);
      return true;
    },
    manual(M, s, st, E, name) {
      if (name !== 'solve' || !isTest() || st.phase !== 'mini_map' || st.m.k >= 3) return false;
      st.m.sel = PICK[st.m.k].want;
      return mapPick(M, s, st, E);
    },
    target(M, s, st, E) {
      return st.phase === 'put' && !st.put && !near(E) ? { x: FRONTAGE.x, z: FRONTAGE.z, radius: 1.2, label: 'שולחן השרטוט' } : null;
    },
    objective(M, s, st, E) {
      if (st.phase === 'put') {
        if (st.put) return `מניחים: ${ITEMS[st.put.i].label}`;
        return near(E) ? `F — הנח: ${ITEMS[st.n].label}` : 'גש אל שולחן השרטוט של שבתאי';
      }
      if (st.phase === 'mini_map') return st.m.k < 3 ? `A/D — ${PICK[st.m.k].hud} · F — סמן` : 'מזח 7, שורה 3, מכולה 11';
      return st.phase === 'line' ? 'עקוב אחרי הקו על המפה' : 'שבתאי מפענח';
    },
    exit(M, s, st, E) {
      cleanup(st, E);
      dropSet();
      companionBack(E, st.comp);
    },
  },
};
