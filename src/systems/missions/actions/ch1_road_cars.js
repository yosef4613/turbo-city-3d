// רכבים שפוגשים בדרך: צופר ממול, עוקף, מוביל, שיירה של מגה־מוטורס, ורכב חירום מאחור. החוזה — ch1_road_shows.js.
// מי שבא ממול נוסע עם התנועה של העיר (נתיבים, רמזורים, צמתים); מי שעוקף או מוביל נוהג בעצמו לאורך המסלול של השחקן.
import { ROLES } from '../story.js';
import { putLogo } from './ch7_kit.js';
import { makeShow, roadAt, roadCar, flashers, cars, along, clamp, wrap, D, rel, sound, inView } from './ch1_road_kit.js';
import { progressOn } from '../roadnet.js';

const typeOf = (E, role) => { const V = E.api('vehicles'), l = V.types() || [], r = ROLES[role]; return ((r && r.types) || [role]).find((t) => l.includes(t)) || 'sedan'; };
const ahead = (p, q) => (q.x - p.x) * Math.sin(p.heading) - (q.z - p.z) * Math.cos(p.heading); // כמה q לפני השחקן

// סירנה שנעה עם הרכב: לולאה של היללה (4.16 שנ' — מחזור שלם) במקום שבו הרכב יהיה באמצע שלה
function siren3d(E) {
  let H = null, t = 0;
  const S = {
    tick(dt, v) { if ((t -= dt) > 0) return; t = 4.16; try { const A = E.api('audio'), n = A.play('siren', { loop: true, volume: 1, x: v.x + Math.sin(v.heading) * v.speed * 2, z: v.z - Math.cos(v.heading) * v.speed * 2 }); if (H) A.stop(H); H = n; } catch { /* */ } },
    stop() { if (H) { try { E.api('audio').stop(H); } catch { /* */ } H = null; } },
  };
  return S;
}

// ---------- ממול: רכב אחד או שיירה, בנתיב הנגדי ----------
function oncoming(ctx, b, list) {
  const { E, R } = ctx, V = E.api('vehicles'), Tr = E.api('traffic'), from = Math.max(125, b.ahead || 150);
  if (!R.path || !Tr.spawnAi) return null;
  const poses = [];
  for (let m = from; m < from + 60 && !poses.length; m += 10) {
    const l = list.map((_, i) => { const q = ctx.ahead(m + i * 17, 0), W = q && roadAt(E, q.x, q.z); return q && W && { ...rel(q, -W.lane, 0), q }; });
    if (l.some((x) => !x) || Math.abs(wrap(l[0].h - l[l.length - 1].h)) > 0.35) continue;
    // המקום פנוי מרכבים (רכב של התנועה שעומד שם לא נעלם — מנסים קצת יותר רחוק)
    if (l.every((x) => !V.nearest(x.x, x.z, 9))) poses.push(...l);
  }
  if (!poses.length) return null;
  // המסלול שלהם: המסלול של השחקן, הפוך — ואחריו לאן שהתנועה לוקחת
  const s1 = poses[0].q.s, back = [];
  for (let s = s1 - 30; s > 0; s -= 45) { const p = along(R.path, R.lens, s); back.push([p.x, p.z]); }
  const L = [];
  for (let i = 0; i < poses.length; i++) {
    const p = poses[i], vid = Tr.spawnAi(list[i].type, { x: p.x, z: p.z, heading: p.h + Math.PI }, { color: list[i].color, livery: list[i].livery, behavior: 'cruise', route: back.length ? back : undefined });
    if (!vid) continue;
    if (V.push) for (let k = 0; k < 11; k++) V.push(vid, -Math.sin(p.h), Math.cos(p.h));
    if (list[i].siren) V.setSiren(vid, true);
    L.push(vid);
  }
  if (!L.length) return null;
  const F = L.map((vid) => (b.quiet ? null : flashers(E, vid)));
  const W3 = list[0].siren ? siren3d(E) : null;
  let t = -1, honk = 0, gone = 0, logoT = 0, pass = false, at = poses[0];
  const drop = () => { if (W3) W3.stop(); F.forEach((f) => f && f.dispose()); for (const vid of L) { try { Tr.release(vid); } catch { /* */ } const v = V.get(vid); if (v && v.driver !== 'player' && E.pos().vid !== vid) V.despawn(vid); } L.length = 0; };
  return makeShow(E, {
    at: () => at,
    passed: () => pass,
    gone: () => gone === L.length,
    step(dt) {
      const p = E.pos(); let first = null, last = null; gone = 0;
      for (const vid of L) { const v = V.get(vid); if (!v) { gone++; continue; } if (!first) first = v; last = v; }
      if (!first) return true;
      if (W3) W3.tick(dt, first);
      if (list[0].mega && (logoT -= dt) < 0) { logoT = 0.5; for (const vid of L) putLogo(E, vid, true); }
      const d = D(p, first), f = ahead(p, first), fl = ahead(p, last);
      if (pass) { at = last; return true; }
      at = f > 0 ? first : last;
      if (t < 0 && d < 78 && f > 0) { t = 0; for (const vid of L) V.setLights(vid, true); }
      if (t >= 0) {
        t += dt;
        // שלושה הבהובים, שתי צפירות קצרות
        for (let i = 0; i < F.length; i++) if (F[i]) F[i].set(t < 2.6 && (t * 3.4 + i * 0.3) % 1 < 0.55 ? 1 : 0);
        if (!W3 && honk < (list[0].mega ? 1 : 2) && t > 0.5 + honk * 0.62) { honk++; sound(E, 'horn', first, 1); }
        if (fl < -7) pass = true;
      }
      return pass;
    },
    dispose: drop,
  });
}
const TINT = { taxi: 0xf5b700, sedan: 0x3f6fae };
export const greet = (ctx, b) => { const type = typeOf(ctx.E, b.type || 'taxi'); return oncoming(ctx, b, [{ type, color: TINT[b.type || 'taxi'] }]); };
export const convoy = (ctx, b) => { const R = ROLES.mm_truck, t = { type: typeOf(ctx.E, 'mm_truck'), color: 0x12418f, livery: R.livery, mega: true }; return oncoming(ctx, { ...b, quiet: true }, [t, t, t]); };

// ---------- מאחור: עוקף משמאל ומתרחק ----------
function overtaker(ctx, b, o) {
  const { E, R } = ctx, V = E.api('vehicles'), p0 = E.pos(), me = R.path && progressOn(R.path, R.lens, p0.x, p0.z, R.i || 1, 30);
  if (!me || me.dist > 12 || p0.kmh < 22) return null;
  const s0 = me.s - (o.back || 72); if (s0 < 4 || R.lens[R.lens.length - 1] - me.s < 260) return null;
  const q = along(R.path, R.lens, s0), W = roadAt(E, q.x, q.z); if (!W || inView(E, q.x, q.z)) return null;
  const pose = rel({ x: q.x, z: q.z, h: q.heading }, W.lane, 0); if (V.nearest(pose.x, pose.z, 8)) return null;
  const c = roadCar(E, o.type, R.path, s0, W.lane, { color: o.color, speed: Math.round(Math.min(26, p0.speed + 5)) }); if (!c) return null;
  const F = o.siren ? null : flashers(E, c.vid);
  if (o.siren) V.setSiren(c.vid, true);
  let ph = 'chase', t = 0, wait = 0, honk = 0, i = me.i, ps = me.s, pv = 10;
  // הנתיב שבו עוקפים פנוי: אף אחד לא בא ממול ולא נוסע שם לאט
  const clear = (off) => { for (const v of cars(E)) { if (v.id === c.vid || v.id === E.pos().vid) continue; const dx = v.x - c.v.x, dz = v.z - c.v.z, fx = Math.sin(c.v.heading), fz = -Math.cos(c.v.heading), f = dx * fx + dz * fz, r = -dx * fz + dz * fx; if (f < -4 || Math.abs(r - (off - c.off)) > 2) continue; const same = Math.cos(v.heading - c.v.heading) > 0; if (f < (same ? 34 : 95)) return false; } return true; };
  const W3 = o.siren ? siren3d(E) : null;
  return makeShow(E, {
    // עד שהוא כמעט לידנו הוא "עוד רחוק": השורה נאמרת כשרואים אותו, לא כשהוא עוד במראה
    at() { const v = c.v; return ph === 'chase' && !o.siren ? { x: v.x - Math.sin(v.heading) * 62, z: v.z + Math.cos(v.heading) * 62 } : v; },
    passed: () => c.s - ps > 34,
    gone: () => !c.get(),
    step(dt) {
      t += dt;
      const p = E.pos(), pr = progressOn(c.pts, c.L, p.x, p.z, i, 24); i = pr.i; ps = pr.s; pv = Math.max(0, p.speed);
      const at = along(c.pts, c.L, ps), lat = (p.x - at.x) * Math.cos(at.heading) + (p.z - at.z) * Math.sin(at.heading), gap = ps - c.s, w = roadAt(E, c.v.x, c.v.z) || W;
      if (W3) { if (t < 90) W3.tick(dt, c.v); else W3.stop(); }
      if (c.end) { c.drive(dt, 0); return true; }
      if (pr.dist > 60 && ph !== 'away') ph = 'away'; // השחקן פנה למקום אחר
      const pass = clamp(lat - 3.7, -w.hw + 1.3, w.hw - 1.3);
      if (ph === 'chase') {
        const near = gap < 24;
        if (near) { wait += dt; if (F) F.set((t * 3) % 1 < 0.5 ? 1 : 0); if (clear(pass) || wait > 12) { ph = 'pass'; } }
        c.drive(dt, near ? pv + clamp(gap - 13, -4, 3) : pv + clamp(gap * 0.3, 6, 15), w.lane);
      } else if (ph === 'pass') {
        if (F) F.set(gap > 6 && (t * 3) % 1 < 0.5 ? 1 : 0);
        if (!o.siren && honk < 3 && gap < 12 - honk * 5) { honk++; c.horn(1); }
        c.drive(dt, Math.max(pv + 8.5, 14), gap > -9 ? pass : w.lane, 2.6);
        if (gap < -16) { ph = 'away'; if (F) F.set(0); }
      } else c.drive(dt, clamp(pv + 9, 20, o.vmax || 40), w.lane);
      return ph === 'away' && c.s - ps > 60;
    },
    dispose() { if (W3) W3.stop(); if (F) F.dispose(); c.dispose(); },
  });
}
export const overtake = (ctx, b) => overtaker(ctx, b, { type: typeOf(ctx.E, 'shuki_coupe'), color: ROLES.shuki_coupe.color });
const RESCUE = { fire: 'firetruck', ambulance: 'ambulance', police: 'police' };
// front: true — בא ממול (m23); אחרת מאחור, ועוקף
export function siren(ctx, b) {
  const type = typeOf(ctx.E, RESCUE[b.type] || 'ambulance'), color = b.type === 'fire' ? 0xc41e1e : undefined;
  return b.front ? oncoming(ctx, { ...b, quiet: true }, [{ type, color, siren: true }]) : overtaker(ctx, b, { type, color, siren: true, back: 88, vmax: 31 });
}

// ---------- מוביל: מחכה בצד, יוצא לפני השחקן, 300 מ' לפניו, ואז נעצר בצד ----------
export function lead(ctx, b) {
  const { E, R } = ctx, V = E.api('vehicles'), from = Math.max(120, b.ahead || 130); if (!R.path) return null;
  let q = null, W = null;
  for (let m = from; m < from + 60; m += 10) { const x = ctx.ahead(m, 0), w = x && roadAt(E, x.x, x.z); if (!x || !w || w.bridge) continue; const c = rel(x, w.hw - 1.35, 0); if (!V.nearest(c.x, c.z, 8)) { q = x; W = w; try { E.api('city').parkedClear([c], 5); } catch { /* */ } break; } }
  if (!q || R.lens[R.lens.length - 1] - q.s < 380) return null;
  const c = roadCar(E, typeOf(E, 'shuki_coupe'), R.path, q.s, W.hw - 1.35, { color: ROLES.shuki_coupe.color }); if (!c) return null;
  const F = flashers(E, c.vid, true), s0 = q.s; let ph = 'wait', t = 0, i = R.i || 1, honk = 0, still = 0;
  return makeShow(E, {
    at: () => c.v, passed: () => ph === 'park', gone: () => !c.get(),
    step(dt) {
      t += dt; F.set((t * 1.7) % 1 < 0.55 ? 1 : 0);
      const p = E.pos(), pr = progressOn(c.pts, c.L, p.x, p.z, i, 24); i = pr.i;
      const gap = c.s - pr.s, w = roadAt(E, c.v.x, c.v.z) || W, pv = Math.max(0, p.speed);
      if (ph === 'wait') { c.drive(dt, 0, w.hw - 1.35); if (gap < 34) { ph = 'go'; c.horn(1); } else if (gap < 0) ph = 'park'; return false; }
      if (ph === 'go') {
        if (!honk && t > 1.5 && gap < 40) { honk = 1; c.horn(0.9); }
        c.drive(dt, gap < 12 ? pv + 5 : clamp(pv + (17 - gap) * 0.45, gap > 45 ? 0 : 4, 33), w.lane, 1.8);
        if (c.s - s0 > 300 || c.end || gap < -8) { ph = 'park'; c.horn(1); }
        return false;
      }
      // נעצר בצד ונשאר שם, מהבהב, עד שמתרחקים
      still += dt; c.drive(dt, still < 1.6 ? 8 : 0, w.hw - 1.35, 2.4);
      return still > 3;
    },
    dispose() { F.dispose(); c.dispose(); },
  });
}
