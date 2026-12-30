// הספארי — שלוש המשימות של ד"ר ברק, על מנוע המשימות (missions.register): השלבים מתקדמים באירועים, וכאן כל מה שרואים.
//   זברה: עומדת על דרך הכרמים; נוסעים לאט מאחוריה והיא הולכת הביתה דרך השער. פיל: צינור מים, הבוץ נשטף מהעור, והפיל משפריץ בחזרה.
//   גור: מתחבא באחד מארבעה מקומות (לפי הקול), הולך אחרי יוסף בעקבותיו עד המיטה עם הקש. אף חיה לא נפגעת ואין כישלון.
import { HIDES, LANE, PEN, WASH, safL, safW } from '../../shared/safari.js';
import { createFx } from '../farm/fx.js';
import { VET } from './lines.js';
import * as THREE from 'three';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function createVet({ ctx, call, herds, site, P, prompt, toast, sound, S }) {
  let reg = false, cur = null, stage = -9, a = null, z = null, wash = null, cub = null, mark = '', prompting = false, tick = 0, fx = null, hose = null, trail = [];
  const near = (u, v, r) => Math.hypot(P.u - u, P.v - v) < r;
  const marker = (o) => { const k = o ? `${Math.round(o.x / 4)},${Math.round(o.z / 4)}` : ''; if (k === mark) return; mark = k; call('ui', 'setMarker', 'safari_vet', o ? { x: o.x, z: o.z, kind: 'mission', label: o.label } : null); };
  const gps = (u, v, label) => { const [x, zz] = safW(u, v); call('ui', 'setGps', { x, z: zz, kind: 'mission', label }); };
  // הצינור: רשת קטנה אחת מהברז אל היד, רק בזמן השטיפה
  function hoseMesh() { if (hose) return hose; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(15 * 2 * 3), 3)); const I = []; for (let i = 0; i < 14; i++) { const q = i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } g.setIndex(I); hose = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x2f8a4a, side: THREE.DoubleSide })); hose.frustumCulled = false; hose.visible = false; hose.castShadow = false; hose.userData.shadow = false; hose.userData.tcShadowSet = true; hose.name = 'safari-hose'; site.group.add(hose); return hose; }
  function drop() { if (wash && wash.on) call('player', 'cameraCut', null); for (const q of [z, wash, cub]) if (q && q.a) herds.release(q.a); z = wash = cub = null; if (hose) hose.visible = false; call('player', 'setAction', null); marker(null); if (prompting) { prompt(null); prompting = false; } }
  const ask = (p) => { if (p) { prompting = true; prompt(p); } else if (prompting) { prompt(null); prompting = false; } };
  const tint = (k) => { const L = [`#${new THREE.Color('#7f5230').lerp(new THREE.Color('#7b746c'), k).getHexString()}`, 4, `#${new THREE.Color('#5a3a20').lerp(new THREE.Color('#a08a6c'), k).getHexString()}`, 0.95 - 0.45 * k]; wash.a.skin = L; };

  function begin(id) {
    cur = id;
    if (id === 'side_safari_zebra') { const q = LANE[2]; z = { a: herds.spare('zebra', { u: q[0], v: q[1], r: 0, k: 1, yaw: 0.4 }), i: 3, t: 0 }; if (z.a) { z.a.goal = { x: z.a.x, z: z.a.z, eat: true }; gps(q[0], q[1] + 24, 'הזברה'); } }
    if (id === 'side_safari_elephant') { wash = { a: herds.spare('elephant', { ...WASH.el, r: 0, k: 0.85, yaw: Math.PI }), k: 0, on: false, t: 0 }; if (wash.a) { tint(0); const [x, zz] = safW(WASH.el.u, WASH.el.v); wash.a.goal = { x, z: zz, yaw: Math.PI, r: 1 }; } }
    if (id === 'side_safari_cub') { const h = HIDES[(S.tours + S.fed + Object.keys(S.photos).length) % HIDES.length]; cub = { a: herds.spare('lion', { u: h.u, v: h.v, r: 0, k: 0.42, yaw: 1 }), h, st: 'hide', t: 0, home: 0 }; if (cub.a) { cub.a.mane = 0; cub.a.wantB = cub.a.B = 1; cub.a.goal = { x: cub.a.x, z: cub.a.z, B: true }; } }
  }
  function stepZebra(dt, i) {
    const q = z.a; if (!q) return; const d = D(q, P), [u, v] = safL(q.x, q.z), behind = P.v < v - 1; z.t += dt; // הזברה הולכת אל v גדל (הביתה)
    if (tick % 60 === 0 && d < 260) call('traffic', 'clearArea', q.x, q.z, 38); if (i === 0) { q.goal.eat = true; q.goal.face = d < 40 ? Math.atan2(P.x - q.x, P.z - q.z) : null; if (d < 17) ctx.emit('safari:zebra-found', {}); marker({ x: q.x, z: q.z, label: 'הזברה' }); return; }
    marker({ x: q.x, z: q.z, label: 'הזברה' }); const go = behind && d < 30; q.goal.face = null;
    if (go) { const w = LANE[z.i], [x, zz] = safW(w[0], w[1]); q.goal.x = x; q.goal.z = zz; q.goal.eat = false; q.goal.r = 0.8; q.goal.v = d < 8 ? 4.8 : Math.max(1.5, Math.min(3.6, (P.kmh / 3.6) * 0.95 + (d < 14 ? 0.6 : 0))); if (Math.hypot(q.x - x, q.z - zz) < 1.4) { z.i++; if (z.i >= LANE.length) { z.i = LANE.length - 1; ctx.emit('safari:zebra-home', {}); } } } else { q.goal.x = q.x; q.goal.z = q.z; q.goal.eat = d > 30; if (z.t > 9 && !behind && d < 25) { z.t = 0; toast('הזברה הולכת רק כשאתה מאחוריה, מהצד הרחוק מהשער', 'info'); } if (z.t > 14 && behind) { z.t = 0; toast('היא עצרה לאכול. להתקרב עוד קצת', 'info'); } }
  }
  function stepWash(dt, i) {
    const q = wash.a; if (!q) return; const at = P.foot && near(WASH.u, WASH.v, 3.6), [wx, wz] = safW(WASH.u, WASH.v); wash.t += dt; q.goal.face = Math.atan2(P.x - q.x, P.z - q.z); marker({ x: wx, z: wz, label: 'הברז' });
    if (i === 0) { if (at) { ask({ keys: ['F'], text: 'לקחת את הצינור' }); if (ctx.input.pressed('action')) { ctx.input.consume('action'); ask(null); sound('place', { volume: 0.6 }); ctx.emit('safari:hose', {}); } } else ask(null); return; }
    const on = at && !wash.end && ctx.input.down('action'); if (at) ask({ keys: ['F'], text: on ? 'שוטפים את פיצי…' : 'להחזיק כדי לשטוף', sub: `${Math.round(wash.k * 100)}%` }); else ask(null); if (at && ctx.input.pressed('action')) ctx.input.consume('action');
    if (on !== wash.on) { wash.on = on; call('player', 'setAction', on ? 'fuel' : null, { prop: null }); if (on) { call('player', 'guide', { heading: Math.PI }); const [cx, cz] = safW(WASH.u - 5.2, WASH.v - 4.4), [lx, lz] = safW(WASH.el.u - 1.2, WASH.el.v - 4.5); call('player', 'cameraCut', { x: cx, y: P.y + 2.3, z: cz, lx, ly: P.y + 1.5, lz, fov: 58, duration: 16, then: 'back' }); } else call('player', 'cameraCut', null); } // מהצד: רואים את הבוץ יורד
    if (on) { wash.k = Math.min(1, wash.k + dt / 9); if (tick % 3 === 0) tint(wash.k); q.goal.B = wash.k > 0.3 && wash.k < 0.5; if (wash.sT === undefined || (wash.sT -= dt) < 0) { wash.sT = 0.9; sound('splash', { volume: 0.35 }); } }
    if (wash.end) { if (at && ctx.input.pressed('action')) ctx.input.consume('action'); }
    if (wash.k >= 1 && !wash.end) { wash.end = 0.001; q.goal.B = true; wash.on = false; call('player', 'setAction', null); ask(null); sound('elephant', { volume: 0.8 }); } if (wash.end) { wash.end += dt; if (wash.end > 2.6 && !wash.sent) { wash.sent = true; call('player', 'cameraCut', null); ctx.emit('safari:washed', {}); } }
  }
  function stepCub(dt, i) {
    const q = cub.a; if (!q) return; const d = D(q, P); cub.t += dt; if ((cub.sT = (cub.sT ?? 1) - dt) < 0 && d < 45) { cub.sT = d < 14 ? 2.4 : 4.5; sound('meow', { x: q.x, z: q.z, volume: Math.max(0.12, 0.7 - d / 60) }); }
    if (i === 0) { q.goal.face = d < 14 ? Math.atan2(P.x - q.x, P.z - q.z) : null; marker(d < 9 ? { x: q.x, z: q.z, label: 'הגור' } : null); if (!P.foot) { ask(null); return; } if (d < 3) { ask({ keys: ['F'], text: 'לקרוא לגור בשקט' }); if (ctx.input.pressed('action')) { ctx.input.consume('action'); ask(null); call('player', 'setAction', 'inspect', { prop: null }); cub.pet = 1.5; } } else ask({ keys: [], text: d < 10 ? 'הוא ממש כאן…' : d < 24 ? 'שומעים אותו קרוב' : d < 48 ? 'שומעים אותו רחוק' : 'לא שומעים אותו', sub: d < 48 ? '' : 'לחפש בכפר ובחניון' });
      if (cub.pet && (cub.pet -= dt) <= 0) { cub.pet = 0; call('player', 'setAction', null); trail = [[P.x, P.z]]; ctx.emit('safari:cub-found', {}); } return; }
    ask(null); const [bx, bz] = safW(PEN.u, PEN.v); marker({ x: bx, z: bz, label: 'המיטה של הגור' }); const L = trail[trail.length - 1]; if (!L || Math.hypot(P.x - L[0], P.z - L[1]) > 0.7) { if (P.foot) trail.push([P.x, P.z]); if (trail.length > 160) trail.shift(); }
    q.goal.B = false; q.goal.face = null; if (cub.home || Math.hypot(P.x - bx, P.z - bz) < 5.2) { cub.home += dt; q.goal.x = bx; q.goal.z = bz; q.goal.v = 1.3; q.goal.r = 0.3; if (Math.hypot(q.x - bx, q.z - bz) < 0.5) { q.goal.B = true; if (!cub.sent) { cub.sent = true; ctx.emit('safari:cub-home', {}); } } return; }
    if (d > 1.7 && trail.length > 2) { const t = trail[0]; q.goal.x = t[0]; q.goal.z = t[1]; q.goal.r = 0.25; q.goal.v = Math.max(1, Math.min(4.2, d * 0.9)); if (Math.hypot(q.x - t[0], q.z - t[1]) < 0.4) trail.shift(); } else { q.goal.x = q.x; q.goal.z = q.z; }
  }
  return {
    // הרישום — גם כשהשחקן רחוק: משימה שנשמרה באמצע צריכה להיות מוכרת למנוע
    register() { if (reg) return true; let st = null; try { st = ctx.status('missions'); } catch { /* */ } if (st !== 'ok') return false; reg = true; for (const q of Object.values(VET)) call('missions', 'register', q.def); return true; },
    begin, herding: () => !!(z && stage === 1), prompting: () => prompting, state: () => ({ cur, stage, z: z && z.a && herds.pub(z.a), wash: wash && wash.k, cub: cub && cub.a && { ...herds.pub(cub.a), hide: cub.h.name } }),
    step(dt) {
      tick++; if (!reg) return;
      const m = call('missions', 'active'), id = m && VET[m.id] ? m.id : null, i = id ? (m.intro ? -1 : m.index) : -9;
      if (id !== cur) { if (cur && call('missions', 'isDone', cur)) S.vet[cur] = true; if (cur) drop(); cur = null; if (id) begin(id); } stage = i; if (!id || i < 0) return;
      if (z) stepZebra(dt, i); else if (wash) stepWash(dt, i); else if (cub) stepCub(dt, i);
    },
    /** כמה רשתות נוספות המשימה מציירת עכשיו (מים, צינור) */
    extra: () => (fx && fx.mesh.visible ? 1 : 0) + (hose && hose.visible ? 1 : 0),
    frame(dt) {
      if (wash && (wash.on || (wash.end && wash.end < 2.4))) {
        if (!fx) { fx = createFx(); site.group.add(fx.mesh); } const q = wash.a, h = P.heading || 0, hx = P.x + Math.sin(h) * 0.55, hz = P.z - Math.cos(h) * 0.55, hy = P.y + 1.15;
        if (wash.on) { const n = 7; for (let i = 1; i <= n; i++) { const t = i / n, x = hx + (q.x - hx) * t, zz = hz + (q.z - hz) * t; fx.emit('water', x, hy + Math.sin(t * Math.PI) * 1.1 + t * 0.7, zz, 0.06 + t * 0.5, 0.06 + t * 0.4, 1, P.y - 1); } fx.emit('water', q.x, q.y + 1.9, q.z, 1, 1.2, 3, q.y); } else for (let i = 0; i < 4; i++) { const t = Math.random(); fx.emit('water', q.x + (P.x - q.x) * t, q.y + 2.3 + Math.sin(t * 3) * 0.9, q.z + (P.z - q.z) * t, 0.3, 0.3, 2, P.y); }
        const m = hoseMesh(), [bx, bz] = safW(WASH.u + 1.6, WASH.v + 0.6), A = m.geometry.attributes.position; m.visible = true; for (let i = 0; i < 15; i++) { const t = i / 14, x = bx + (hx - bx) * t, zz = bz + (hz - bz) * t, y = P.y + 0.08 + Math.max(0, t - 0.6) * 2.5 * 1.05; A.setXYZ(i * 2, x, y, zz - 0.03); A.setXYZ(i * 2 + 1, x, y + 0.03, zz + 0.03); } A.needsUpdate = true;
      } else if (hose) hose.visible = !!wash && stage === 1; if (fx) fx.frame(dt);
    },
  };
}
