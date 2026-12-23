#!/usr/bin/env node
// ביקורת הנהיגה כמו שחקן, במקלדת אמיתית: מעקה גשר, קיר, רכב חונה, פניות ב-50 וב-100, רוורס, מים, סירה, היפוך, חילוץ,
// כניסה ויציאה ליד קיר, מצלמה. שימוש: node tests/qa/world/nav_play.mjs [שם,שם…]   (צילומים: TC3D_SHOTS)
import { drive } from './nav_lib.mjs';

const want = (process.argv[2] || '').split(',').filter(Boolean);
const TAG = process.env.NAV_TAG || '';
const g = await drive({ view: [640, 360] });
const f = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : String(x));
const smp = () => g.ev(() => window.__NAV.sample());
const seq = () => g.ev(() => (window.__TC3D.events(1)[0] || { seq: 0 }).seq);
const evs = (s, re) => g.ev(([s, re]) => window.__TC3D.events(300).filter((e) => e.seq > s && new RegExp(re).test(e.type)).map((e) => ({ t: e.type, ...e.payload })), [s, re]);
const shot = (n) => g.shot(TAG + n);
// מאיצים עד מהירות (מקש W אמיתי), בלי לעבור max צעדים
const upTo = async (k, max = 900) => (await g.until(['up'], max, { kmh: k })) / 60; // מאיצים עד מהירות
const fwd = (p, d, side = 0) => ({ x: p.x + Math.sin(p.heading) * d + Math.cos(p.heading) * side, z: p.z - Math.cos(p.heading) * d + Math.sin(p.heading) * side, heading: p.heading });

const S = {
  // שפשוף מעקה בגשר: 60 קמ"ש, הגה קל ימינה — הרכב אמור להמשיך לאורך המעקה
  async rail() {
    for (const [type, p, k] of [['sedan', { x: 900, z: 2042.5, heading: -Math.PI / 2 }, 60], ['sedan', { x: 2033, z: 2075, heading: 0.1 }, 60], ['motorbike', { x: 2033, z: 2075, heading: 0.1 }, 60], ['sport', { x: 900, z: 2042.5, heading: -Math.PI / 2 }, 130], ['bus', { x: 900, z: 2042.5, heading: -Math.PI / 2 }, 50]]) {
      await g.sit(type, p, { clear: 200 });
      await upTo(k, 1200);
      const a = await smp(), s0 = await seq();
      await g.until(['up', 'right'], type === 'bus' ? 20 : 7);
      const r = await g.run([[['up'], 200]]);
      const min = Math.min(...r.map((q) => q.kmh)), out = r.filter((q) => q.y < q.g - 0.6).length;
      if (type !== 'bus') await shot('rail_' + type + k);
      const b = await smp(), e = await evs(s0, 'collision');
      console.log(`מעקה ${type}: ${f(a.kmh, 0)} קמ"ש → מזערי ${f(min, 0)}, סוף ${f(b.kmh, 0)}; מכות ${e.length} (עד ${f(Math.max(0, ...e.map((q) => q.impulse)))}), y ${f(a.y)}→${f(b.y)}, נזק ${f(b.dmg, 2)}, זז ${f(Math.hypot(a.x - b.x, a.z - b.z), 0)} מ', נפל ${out}`);
    }
  },
  // שפשוף עדין: לאורך גשר האי, 6° אל המעקה, בלי הגה — צריך להחליק לאורכו
  async graze() {
    for (const [type, k] of [['sedan', 60], ['motorbike', 60], ['sport', 120], ['truck', 45]]) {
      await g.sit(type, { x: 868, z: 2036, heading: -Math.PI / 2 + 0.1 }, { clear: 330 });
      await upTo(k, 700); const a = await smp(), s0 = await seq();
      const r = await g.run([[['up'], 210]]), e = (await evs(s0, 'collision')).filter((q) => q.vid === r.vid || q.other === 'rail');
      const v = r.map((q) => q.kmh); await shot('graze_' + type);
      console.log(`שפשוף ${type}: ${f(a.kmh, 0)} קמ"ש → מזערי ${f(Math.min(...v), 0)}, סוף ${f(v[v.length - 1], 0)}, מכות מעקה ${e.length} (עד ${f(Math.max(0, ...e.map((q) => q.impulse)))}), z ${f(a.z)}→${f(r[r.length - 1].z)}, נזק ${f(r[r.length - 1].dmg, 2)}`);
    }
  },
  // נגיחה ישרה בקיר בניין ב-50, ואחר כך רוורס ויציאה
  async wall() {
    for (const type of ['sedan', 'motorbike', 'truck']) {
      const p = await g.ev(() => window.__NAV.wallSpot(26));
      if (!p) { console.log('אין קיר'); return; }
      await g.sit(type, p, { clear: 60 });
      const a = await smp(), s0 = await seq();
      await g.hold('KeyW', 200);
      const b = await smp(); await shot('wall_' + type);
      const e = await evs(s0, 'collision');
      await g.hold('KeyS', 150); const c = await smp();
      console.log(`קיר ${type}: מכה ${f(e[0] && e[0].impulse)}, הסתובב ${f(((b.h - a.h) * 57.3 + 540) % 360 - 180, 0)}°, נזק ${f(b.dmg, 2)}; רוורס: זז ${f(Math.hypot(c.x - b.x, c.z - b.z))} מ', ${f(c.kmh, 0)} קמ"ש; מצלמה בתוך בניין: ${await g.ev(() => window.__NAV.camIn())}`);
    }
  },
  // פגיעה ברכב חונה ב-50 קמ"ש
  async parked() {
    const base = { x: 1660, z: 3346.5, heading: Math.PI / 2 };
    for (const [me, other, side] of [['sedan', 'sedan', 0], ['sedan', 'truck', 0.5], ['sedan', 'motorbike', 0], ['truck', 'sedan', 0.6], ['motorbike', 'sedan', 0], ['motorbike', 'truck', 0.4]]) {
      await g.sit(me, base, { clear: 150 });
      const q = fwd(base, 45, side);
      const o = await g.ev(([t, q]) => window.__NAV.other(t, q), [other, { ...q, heading: base.heading + (side ? 0 : 1.2) }]);
      await g.step(40);
      const s0 = await seq();
      await upTo(50, 400); await g.until([], 200, { ev: 'vehicle:collision' });
      const e = await evs(s0, 'collision'), after = (await smp()).kmh;
      await shot(`parked_${me}_${other}`);
      const { maxO, spin } = await g.ev((id) => { const T = window.__TC3D, V = T.api('vehicles'); let maxO = 0, spin = 0, ph = V.get(id).heading; for (let i = 0; i < 160; i++) { T.stepOnly(1); const v = V.get(id); maxO = Math.max(maxO, Math.abs(v.speed) * 3.6); spin += Math.abs(Math.atan2(Math.sin(v.heading - ph), Math.cos(v.heading - ph))); ph = v.heading; } return { maxO, spin }; }, o);
      const v0 = (e.find((q) => q.vid !== o) || {}).impulse;
      const v = await g.ev((id) => window.__TC3D.api('vehicles').get(id), o), m = await smp();
      console.log(`${me} פוגע ב-${other} ב-50, מכה ${f(v0)}: אני אחרי ${f(after, 0)} → ${f(m.kmh, 0)}; האחר זז ${f(Math.hypot(v.x - q.x, v.z - q.z))} מ', עד ${f(maxO, 0)} קמ"ש, סיבוב ${f(spin * 57.3, 0)}°, נזק אני ${f(m.dmg, 2)} הוא ${f(v.damage, 2)}, upY ${f(m.upY, 2)}`);
    }
  },
  // פניות בצומת ב-50 וב-100, בלימה, רוורס, דריפט — עם צילום המצלמה
  async turns() {
    for (const type of ['sedan', 'sport', 'jeep', 'motorbike', 'atv', 'truck', 'bus']) {
      const p = { x: 1660, z: 3345, heading: Math.PI / 2 };
      await g.sit(type, p, { clear: 260 });
      const t50 = await upTo(50, 1500);
      const a = await smp();
      const tr = await g.run([[['up', 'right'], 45], [['up'], 30], [['up', 'left'], 45], [['up'], 40]]);
      if (type === 'sedan' || type === 'motorbike') await shot('turn_' + type);
      let osc = 0, pd = 0, maxD = 0, maxRoll = 0; for (let i = 1; i < tr.length; i++) { const d = Math.atan2(Math.sin(tr[i].h - tr[i - 1].h), Math.cos(tr[i].h - tr[i - 1].h)); if (d * pd < 0 && Math.abs(d - pd) > 0.004) osc++; pd = d; maxD = Math.max(maxD, Math.abs(tr[i].drift)); maxRoll = Math.max(maxRoll, Math.abs(tr[i].roll)); }
      const turned = (tr[44].h - a.h) * 57.3;
      await g.sit(type, p, { clear: 260 });
      await upTo(50, 1500); const b0 = await smp();
      const n = await g.until(['down'], 400, { below: 1 }), b1 = await smp(); await g.until(['down'], 100); const b2 = await smp();
      if (type === 'sedan') await shot('reverse');
      console.log(`${type}: 0→50 ${f(t50)} שנ'; ימינה 0.75 שנ' ב-50: ${f(turned, 0)}°, החלקה ${maxD}°, גלגול ${f(maxRoll)}°, תנודות ${osc}; בלימה 50→0 ${f(Math.hypot(b1.x - b0.x, b1.z - b0.z))} מ' ב-${f(n / 60)} שנ'; רוורס אחרי 1.7 שנ' ${f(b2.kmh, 0)} קמ"ש`);
    }
  },
  // יציאה ליד קיר: הדלת השמאלית צמודה לבניין; ואז כניסה חזרה
  async door() {
    for (const [type, gap] of [['sedan', 0.35], ['sedan', 1.0], ['truck', 0.3], ['motorbike', 0.3]]) {
      const p = await g.ev(([t, gap]) => window.__NAV.sideWall(t, gap), [type, gap]);
      if (!p) { console.log('אין קיר צד'); continue; }
      await g.sit(type, p, { clear: 40 }); await g.step(30);
      await g.tap('KeyE'); await g.step(90);
      const a = (await g.pos()).player, inb = await g.ev(() => window.__NAV.inBox(window.__TC3D.api('player').position()));
      await shot(`door_${type}_${gap}`);
      await g.hold('KeyS', 60); const b = (await g.pos()).player;
      await g.hold('KeyW', 30);
      await g.tap('KeyE'); let n = 0; while (n < 720) { await g.step(10); n += 10; const s = await g.ev(() => window.__TC3D.state().player.state); if (s === 'drive') break; }
      const st = await g.ev(() => window.__TC3D.state().player.state);
      console.log(`יציאה ${type} מרווח ${gap}: מצב ${a.mode}, בתוך בניין ${inb}, מרחק מהרכב ${f(Math.hypot(a.x - p.x, a.z - p.z))} מ'; הליכה זזה ${f(Math.hypot(a.x - b.x, a.z - b.z))} מ'; כניסה חזרה: ${st} אחרי ${f(n / 60)} שנ'`);
    }
  },
  // לים: נכנסים מהחוף, החילוץ לבד
  async water() {
    for (const type of ['sedan', 'motorbike', 'bus']) {
      const p = await g.ev(() => window.__NAV.beach());
      if (!p) { console.log('אין חוף'); return; }
      await g.sit(type, p, { clear: 30 });
      const s0 = await seq();
      const wet = await g.until(['up'], 900, { ev: 'vehicle:in-water' }); await g.until(['up'], 50); await shot('water_' + type);
      const minY = (await smp()).y, done = wet + 50 + await g.until(['up'], 900, { ev: 'player:unstuck' }); await g.step(60);
      const s = await smp();
      console.log(`מים ${type}: נכנס אחרי ${f(wet / 60)} שנ', עומק y ${f(minY)}, חילוץ אחרי ${f((done - wet) / 60)} שנ' ${JSON.stringify(await evs(s0, 'player:(unstuck|rescued|recovered)'))}; עכשיו y-קרקע ${f(s.y - s.g, 2)}`);
    }
  },
  async boat() {
    const p = await g.ev(() => window.__NAV.sea());
    for (const type of ['motorboat', 'fishboat', 'yacht']) {
      await g.sit(type, p, { clear: 40 });
      await g.step(120); const r = await g.run([[[], 180]]); const ys = r.map((q) => q.y), rolls = r.map((q) => q.roll);
      await g.hold('KeyW', 480); const a = await smp();
      await shot('boat_' + type);
      const tr = await g.run([[['up', 'right'], 180]]);
      let tot = 0; for (let i = 1; i < tr.length; i++) tot += Math.atan2(Math.sin(tr[i].h - tr[i - 1].h), Math.cos(tr[i].h - tr[i - 1].h));
      const b = await smp(); await g.hold('KeyS', 240); const c = await smp(); await g.hold('KeyS', 240); const d = await smp();
      // אל החוף
      const q = await g.ev(() => window.__NAV.beach(-1)); await g.sit(type, q, { clear: 40 });
      const s0 = await seq(); await g.hold('KeyW', 600); const e = await smp(); await shot('boat_shore_' + type);
      await g.hold('KeyS', 400); const h = await smp(); await g.tap('KeyE'); await g.step(60);
      console.log(`סירה ${type}: עמידה y ${f(Math.min(...ys), 2)}..${f(Math.max(...ys), 2)} גלגול ${f(Math.min(...rolls))}..${f(Math.max(...rolls))}; 8 שנ' ${f(a.kmh, 0)} קמ"ש; פנייה 3 שנ' ${f(tot * 57.3, 0)}°, גלגול ${f(b.roll)}; S 4 שנ' ${f(c.kmh, 0)}, 8 שנ' ${f(d.kmh, 0)}; חוף: ${f(e.kmh, 0)} קמ"ש, גובה הקרקע ${f(e.t, 1)}, y ${f(e.y, 1)}, רוורס ${f(Math.hypot(h.x - e.x, h.z - e.z), 0)} מ', יציאה: ${(await g.pos()).player.mode}; חילוץ ${JSON.stringify(await evs(s0, 'unstuck|rescued|exit-blocked'))}`);
    }
  },
  // היפוך, ו-R ארוך
  async flip() {
    const base = { x: 1700, z: 3345, heading: Math.PI / 2 };
    for (const [type, roll] of [['sedan', 180], ['sedan', 90], ['bus', 90], ['motorbike', 90]]) {
      await g.sit(type, base, { clear: 60 });
      await g.ev(([r]) => window.__TC3D.api('vehicles')._testPose(window.__NAV.vid, { roll: r }), [roll]);
      let t = 0; while (t < 600) { await g.step(10); t += 10; if ((await smp()).upY > 0.9) break; }
      await g.step(60); const s = await smp();
      console.log(`היפוך ${type} ${roll}°: ישר אחרי ${f(t / 60)} שנ', y-קרקע ${f(s.y - s.g, 2)}`);
    }
    const w = await g.ev(() => window.__NAV.wallSpot(4));
    await g.sit('sedan', w, { clear: 40 }); const s0 = await seq(); const a = await smp();
    await g.hold('KeyW', 60); await g.hold('KeyR', 100); await g.step(40); const b = await smp();
    console.log(`R ארוך: ${JSON.stringify(await evs(s0, 'player:(unstuck|recovered)'))} זז ${f(Math.hypot(a.x - b.x, a.z - b.z))} מ'`);
    await g.hold('KeyW', 60); console.log(`  ואז W: ${f((await smp()).kmh, 0)} קמ"ש`);
  },
  // מצלמה: נסיעה לאורך קיר, רוורס אל קיר, סיבוב במקום — כמה פריימים המצלמה בתוך בניין
  async cam() {
    for (const mode of ['chase', 'far', 'near']) {
      const p = await g.ev(() => window.__NAV.sideWall('sedan', 1.2));
      await g.sit('sedan', p, { clear: 60 }); await g.step(30);
      for (let i = 0; i < 4 && (await g.ev(() => window.__TC3D.api('player').cameraMode())) !== mode; i++) await g.tap('KeyC', 40);
      const r = await g.ev(() => { const N = window.__NAV; let inn = 0, n = 0, jump = 0, last = null, close = 0; const T = window.__TC3D; for (const [a, k] of [[['up'], 80], [['down'], 160], [['down', 'left'], 80], [['up', 'left'], 100], [['down', 'right'], 100]]) { T.input.clear(); for (const x of a) T.input.hold(x); N.sky(false); for (let i = 0; i < k; i++) { T.stepOnly(1); n++; if (N.camIn()) inn++; const s = N.sample(); const rel = [s.cam[0] - s.x, s.cam[1] - s.y, s.cam[2] - s.z]; if (Math.hypot(rel[0], rel[2]) < 2.5) close++; if (last) jump = Math.max(jump, Math.hypot(rel[0] - last[0], rel[1] - last[1], rel[2] - last[2])); last = rel; } } T.input.clear(); return { n, inn, jump, close }; });
      console.log(`מצלמה ${mode}: בתוך בניין ${r.inn}/${r.n} פריימים, צמודה מ-2.5 מ' ${r.close}, קפיצה מרבית ${f(r.jump, 2)} מ' בפריים`); await shot('cam_' + mode);
    }
  },
  // ברגל אל קירות של בניינים מסובבים: כמה עמוק יוסף נכנס לקיר (הקרן מול הקירות המדויקים)
  async footwall() {
    const L = await g.ev(() => window.__NAV.walls(10));
    let bad = 0, max = 0, n = 0;
    await g.sit('sedan', { x: 1660, z: 3346, heading: 1.57 }, { clear: 20 }); // אם התרחיש הקודם נגמר בסירה — אין יציאה ביבשה
    for (const w of L) {
      const s0 = await seq();
      await g.ev((w) => { const P = window.__TC3D.api('player'); if (P.mode() === 'drive') { P.exit(); window.__TC3D.stepOnly(80); } P.teleport(w.px, w.pz, w.h); window.__TC3D.stepOnly(3); }, w);
      await g.hold('KeyW', 150);
      const p = (await g.pos()).player, d = (p.x - w.x) * w.nx + (p.z - w.z) * w.nz; // מרחק חתום מהקיר
      n++; max = Math.max(max, -d); if (d < 0.1) { bad++; console.log('  ', JSON.stringify(w), JSON.stringify({ x: p.x, z: p.z, mode: p.mode, state: p.state }), f(d, 2), JSON.stringify((await evs(s0, 'player:|enter|debug')).slice(0, 4))); if (bad < 3) await shot('footwall' + bad); }
    }
    console.log(`הליכה אל קיר: ${bad}/${n} נכנסים לקיר, עד ${f(max, 2)} מ'`);
  },
  // רציף הדיג: נוסעים מהיבשה עד הקצה
  async pier() {
    for (const [type, p] of [['sedan', { x: 931, z: 1050, heading: -Math.PI / 2 }], ['jeep', { x: 924, z: 1232, heading: -Math.PI / 2 }]]) {
      await g.sit(type, p, { clear: 60 }); let min = 9, low = null; const s0 = await seq();
      const r = await g.run([[['up'], 100], [['down'], 200]]);
      for (const q of r) if (q.x < 936 && q.x > 842 && q.y - q.g < min) { min = q.y - q.g; low = q; }
      const e = r[r.length - 1]; await shot('pier_' + type);
      console.log(`רציף ${type}: הכי נמוך מול הדק ${f(min, 2)} ${low ? `ב-(${low.x | 0},${low.z | 0}) y ${f(low.y)}` : ''}, y לאורך: ${r.filter((_, i) => i % 24 === 0).map((q) => (q.x | 0) + ':' + f(q.y)).join(' ')}; סוף מים ${e.wet} ${JSON.stringify((await evs(s0, 'collision|unstuck')).map((q) => q.other || q.reason).slice(0, 4))}`);
    }
  },
  // נסיעה דרך עץ
  async tree() {
    const t = await g.ev(() => window.__NAV.tree());
    for (const type of ['sedan', 'motorbike']) {
      await g.sit(type, { x: t.x - 25, z: t.z, heading: Math.PI / 2 }, { clear: 40 }); const s0 = await seq();
      await g.hold('KeyW', 170); const a = await smp(); await shot('tree_' + type); await g.hold('KeyS', 90); const b = await smp();
      console.log(`עץ ${type}: עצר במרחק ${f(t.x - a.x)} מ' (שלילי = עבר דרכו), ${f(a.kmh, 0)} קמ"ש, ${JSON.stringify((await evs(s0, 'collision')).map((e) => e.other + e.impulse).slice(0, 3))}, רוורס ${f(a.x - b.x)} מ'`);
    }
  },
  // עמודי תאורה: אוטובוס ומכונית
  async lamp() {
    const l = await g.ev(() => window.__NAV.lamp());
    for (const [k, type] of ['sedan', 'bus', 'motorbike'].entries()) {
      if (!l[k]) continue;
      const p = l[k]; await g.sit(type, { x: p.x - 28, z: p.z, heading: Math.PI / 2 }, { clear: 60 });
      const s0 = await seq(); await g.until(['up'], 400, { ev: 'city:prop-broken' });
      const q = await smp(), e = await evs(s0, 'prop-broken'), d = e.length ? Math.hypot(e[0].x - q.x, e[0].z - q.z) : NaN, v = q.kmh; await shot('lamp_' + type);
      await g.step(6); console.log(`עמוד (${p.x | 0},${p.z | 0}) ${type}: נשבר במרחק ${f(d)} מ' מהמרכז, ב-${f(v, 0)} קמ"ש, אחרי ${f((await smp()).kmh, 0)}`);
    }
  },
};
await g.ev(() => {
  const N = window.__NAV, T = window.__TC3D, A = (id) => T.api(id);
  const boxes = (x, z, r) => (A('city').collidersNear(x, z, r) || []).filter((b) => !b.rail && typeof b.id === 'number').map((b) => ({ ...b }));
  N.inBox = (p, m = 0.05) => boxes(p.x, p.z, 1).some((b) => p.x > b.minX + m && p.x < b.maxX - m && p.z > b.minZ + m && p.z < b.maxZ - m);
  // קרני העיר (BVH של הבניינים): קיר מאונך במרחק d מהנקודה בכיוון heading
  // (הנורמל של ה-BVH פונה פנימה או החוצה לפי כיוון הטבעת — מיישרים אותו אל השואל)
  const ray = (x, z, h, far) => { const r = A('city').raycast({ x, y: A('world').raycastGround(x, z) + 1, z }, { x: Math.sin(h), y: 0, z: -Math.cos(h) }, far); if (r && r.normal.x * Math.sin(h) - r.normal.z * Math.cos(h) > 0) { r.normal.x *= -1; r.normal.z *= -1; } return r; };
  const flat = (x, z) => { const g0 = A('world').raycastGround(x, z); return [[8, 0], [-8, 0], [0, 8], [0, -8]].every(([a, b]) => Math.abs(A('world').raycastGround(x + a, z + b) - g0) < 0.8); };
  N.camIn = () => { const c = A('render').camera().position; return boxes(c.x, c.z, 0.5).some((b) => c.x > b.minX + 0.3 && c.x < b.maxX - 0.3 && c.z > b.minZ + 0.3 && c.z < b.maxZ - 0.3 && c.y < b.y1 && c.y > b.y0 && (() => { const r = A('city').raycast({ x: c.x, y: c.y, z: c.z }, { x: 0, y: 1, z: 0 }, 200); return !!r; })()); };
  N.scan = (fn) => { for (let x = 1500; x < 2600; x += 17) for (let z = 1200; z < 2000; z += 17) { const r = A('city').nearestRoad(x, z, 12); if (!r || r.bridge || !flat(x, z)) continue; const q = fn(x, z); if (q) return q; } return null; };
  N.walls = (n) => { const out = []; for (let i = 0; i < 4000 && out.length < n; i++) { const x = 1450 + ((i * 137.5) % 1100), z = 1200 + ((i * 71.3) % 900), h = (i * 2.4) % 6.28; const r0 = A('city').nearestRoad(x, z, 14); if (!r0 || r0.bridge || N.inBox({ x, z }, -1)) continue; const r = ray(x, z, h, 25); if (!r || r.distance < 5 || Math.abs(r.normal.y) > 0.1) continue; let nx = r.normal.x, nz = r.normal.z; if (nx * Math.sin(h) - nz * Math.cos(h) > 0) { nx = -nx; nz = -nz; } if (Math.min(Math.abs(nx), Math.abs(nz)) < 0.15) continue; const px = r.point.x + nx * 3, pz = r.point.z + nz * 3, hh = Math.atan2(-nx, nz); const q = ray(px, pz, hh, 6); if (!q || Math.abs(q.distance - 3) > 0.1) continue; out.push({ x: r.point.x, z: r.point.z, nx, nz, px, pz, h: hh }); } return out; };
  N.tree = () => { for (const t of (A('world').data().props || {}).trees || []) { const [x, z] = t; if (!flat(x - 12, z) || !flat(x - 25, z) || !flat(x, z) || A('world').query(x, z, 0.3).trees < 1 || A('world').isWater(x - 20, z)) continue; if ((A('world').data().props.trees || []).some((q) => q !== t && Math.abs(q[1] - z) < 3 && q[0] > x - 32 && q[0] < x + 12)) continue; if (boxes(x - 14, z, 16).length) continue; return { x, z }; } return null; };
  N.wallSpot = (d) => N._w && N._wd === d ? N._w : (N._wd = d, N._w = N.scan((x, z) => { for (let k = 0; k < 8; k++) { const h = (k * Math.PI) / 4, r = ray(x, z, h, 40); if (!r || r.distance < d + 4) continue; const n = r.normal, hh = Math.atan2(-n.x, n.z); if (Math.abs(n.y) > 0.1) continue; const px = r.point.x + n.x * (d + 2.5), pz = r.point.z + n.z * (d + 2.5); const l = ray(px + Math.cos(hh) * 3, pz + Math.sin(hh) * 3, hh, 40), m = ray(px - Math.cos(hh) * 3, pz - Math.sin(hh) * 3, hh, 40); if (l && m && Math.abs(l.distance - m.distance) < 0.05 && Math.abs(l.distance - d - 2.5) < 0.3 && flat(px, pz) && !N.inBox({ x: px, z: pz }, -3)) return { x: px, z: pz, heading: hh }; } return null; }));
  // רכב שהצד השמאלי שלו צמוד לקיר במרווח gap
  N.sideWall = (type, gap) => { const s = A('vehicles').spec(type), w = N.wallSpot(26); if (!w) return null; const r = ray(w.x, w.z, w.heading, 60); const n = r.normal, d = s.w / 2 + gap; return { x: r.point.x + n.x * d, z: r.point.z + n.z * d, heading: Math.atan2(-n.x, n.z) + Math.PI / 2 }; };
  // חוף: נקודה ביבשה 25 מ' מהים, פונים אל הים (dir=-1: בים 70 מ' מהחוף, פונים אל היבשה)
  N.beach = (dir = 1) => { const W = A('world'); for (let z = 1500; z < 3900; z += 23) for (const s of [1, -1]) for (let x = s > 0 ? 60 : 3940; x > 40 && x < 3960; x += s * 6) { if (W.isWater(x, z) && W.heightAt(x - s * 40, z) < -1.5 && !W.isWater(x + s * 25, z) && W.heightAt(x + s * 25, z) < 4 && !N.inBox({ x: x + s * 25, z }) && !boxes(x + s * 12, z, 14).length) { const h = -s * Math.PI / 2; return dir > 0 ? { x: x + s * 25, z, heading: h } : { x: x - s * 70, z, heading: h + Math.PI }; } } return null; };
  N.sea = () => { const W = A('world'); const b = N.beach(-1); if (!b) return null; const dx = Math.sin(b.heading); let x = b.x; for (let i = 0; i < 12; i++) { const nx = x - dx * 20; if (nx > 30 && nx < 3970 && W.heightAt(nx, b.z) < -2) x = nx; } return { x, z: b.z, heading: 0 }; };
  N.lamp = () => { const E = A('city'); const L = []; const all = (E.props && E.props()) || null; void all; for (const l of (A('world').data().props || {}).lamps || []) { const [x, z] = l; if (x < 1500 || x > 2700 || z < 1200 || z > 3300 || !flat(x, z)) continue; const r = ray(x - 34, z, Math.PI / 2, 60); if (r || N.inBox({ x: x - 28, z }, -2)) continue; L.push({ x, z }); if (L.length > 3) break; } return L; };
});
for (const [n, fn] of Object.entries(S)) { if (want.length && !want.includes(n)) continue; const t0 = Date.now(); try { console.log('— ' + n); await fn(); } catch (e) { console.log('נכשל', n, e.message.slice(0, 300)); } console.log(`  (${((Date.now() - t0) / 1000).toFixed(0)} שנ')`); }
if (g.errors.length) console.log('שגיאות:', g.errors.slice(0, 4).join(' | '));
await g.end();
