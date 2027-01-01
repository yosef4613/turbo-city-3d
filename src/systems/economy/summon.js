// "הרכב שלי, אליי" (r9-mygarage): מזמינים מהטלפון, או ב-T, רכב שבבעלותך — ותוך שנייה־שתיים הוא מגיע בנסיעה ונעצר לידך, מהבהב וצופר.
// הבעלים (31.12): "אהבתי שמהטלפון בכל מקום אפשר להזמין רכב שלי אליי ובשנייה הוא לידי, ככה שזה באמת שווה לשחקן להשקיע ברכב שלו."
// הרכב בא אל השחקן, אף פעם לא להפך. חינם; רק רכב מושבת עולה גרירה ותיקון, כמו R (player/rescue.js). הנזק והדלק נשארים כמו שהיו.
//   reason(id) → למה אי אפשר עכשיו, או null · call(id) → { ok, reason, near } · favorite() / setFavorite(id) · state()
// המקום (spot): על הכביש, צמוד לשפה הימנית או במקום חניה פנוי, בכיוון הנסיעה; בלי אנשים, רכבים, קירות ומים; אם אפשר — שרואים אותו.
// הדרך (path): אחורה לאורך הנתיב, עד נקודה שהמצלמה לא רואה (מאחוריה, או מעבר לפינה). אין דרך פנויה — הרכב מופיע במקום הפנוי עצמו.
const ROAD_R = 45, FAR_R = 250, BAY = 2.1, STEP = 1.5, PATH_MAX = 46, OUT_MAX = 3;
const TAU = Math.PI * 2, fwd = (h) => [Math.sin(h), -Math.cos(h)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const dAng = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

export function createSummon({ ctx, call, isMine, modelOf, resolveType, customOf, vidOf, spawnAt, playerVid, myCars, held, payTow, fallbackId }) {
  let fav = null, last = null, run = null, seq = 0, made = 0;
  const dmg = {}; // הנזק של כל רכב שלך, גם כשהוא לא בחוץ
  const S = (t, o) => call('ui', 'toast', t, o);

  // ---------- מתי אפשר ----------
  function indoors() {
    if (call('home', 'inside')) return true;
    const g = call('growth', 'interior'), L = [g, ...['mall', 'terminal', 'inside', 'rooms', 'skytower'].map((k) => call('city', k))];
    return L.some((m) => { try { return !!(m && m.inside && m.inside()); } catch { return false; } });
  }
  function reason(id) {
    if (!id || !isMine(id)) return 'הרכב לא שלך';
    if (run) return 'הרכב כבר בדרך אליך';
    const vid = vidOf(id), mine = playerVid(), me = mine ? call('vehicles', 'get', mine) : null, sp = me ? call('vehicles', 'spec', me.type) || {} : {};
    if (vid && vid === mine) return 'אתה כבר נוהג ברכב הזה';
    if (indoors()) return 'בתוך מבנה אי אפשר. צא לרחוב, ואז הזמן את הרכב';
    if (call('taxi', 'keys')) return 'אתה נוסע במונית. יורדים, ואז מזמינים את הרכב';
    if (sp.kind === 'air' || call('player', 'mode') === 'sky' || call('player', 'aloft')) return 'באוויר אי אפשר. נחת, ואז הזמן את הרכב';
    if (sp.kind === 'boat' || call('sealife', 'diving')) return 'בים אי אפשר. עלה לחוף, ואז הזמן את הרכב';
    const fp = call('city', 'funpark'); if ((fp && fp.riding && fp.riding()) || call('player', 'platform') || call('player', 'puppetOn')) return 'לא מכאן. רד לרחוב, ואז הזמן את הרכב';
    const mis = call('missions', 'carRule', vid); if (mis) return mis;
    if (call('ui', 'isCine') || call('player', 'controlEnabled') === false) return 'עוד רגע, ואז הזמן את הרכב';
    if (vid && (held() === vid)) return 'הרכב על המתקן במוסך';
    if (vid && call('vehicles', 'isLocked', vid)) return call('vehicles', 'lockWhy', vid) || 'הרכב הזה תפוס עכשיו במשימה';
    if (vid && call('vehicles', 'towedBy', vid)) return 'הרכב על הגרר';
    if (me && Math.abs(me.kmh || 0) > 12) return 'עצור, והרכב יגיע אליך';
    return null;
  }

  // ---------- מה פנוי ----------
  const W = { cars: [], slots: [], peds: [], me: null };
  function look(P, self, away) { // הסביבה נאספת פעם אחת לכל הזמנה. away — מקום אחר בעיר, לא לידי (המונית: systems/taxi)
    const near = (o, r) => (o.x - P.x) ** 2 + (o.z - P.z) ** 2 < r * r;
    W.cars = (call('vehicles', 'list') || []).filter((v) => v.id !== self && near(v, 110)).map((v) => { const s = call('vehicles', 'spec', v.type) || {}; return { id: v.id, x: v.x, z: v.z, h: v.heading, L: (s.len || 4.5) / 2, W: (s.w || 1.9) / 2, sp: Math.abs(v.speed || 0) }; });
    W.slots = (call('city', 'parkedSlots') || []).filter((s) => near(s, 110) && (s.on || s.vid)).map((s) => ({ x: s.x, z: s.z, h: s.h, L: s.L, W: s.W, sp: 0 }));
    W.peds = (call('peds', 'near', P.x, P.z, 60) || []).map((p) => ({ x: p.x, z: p.z }));
    W.me = playerVid() || away ? null : { x: P.x, z: P.z }; W.P = P;
  }
  const ground = (x, z) => { const g = call('world', 'raycastGround', x, z); return Number.isFinite(g) ? g : call('world', 'heightAt', x, z) || 0; };
  const wet = (x, z) => !!call('world', 'isWater', x, z) && ground(x, z) < ((call('world', 'waterLevel', x, z) || 0) + 0.1);
  const hitCar = (o, x, z, h, L, w, pad) => { const [fx, fz] = fwd(h), dx = o.x - x, dz = o.z - z, a = Math.abs(dx * fx + dz * fz), b = Math.abs(-dx * fz + dz * fx), c = Math.abs(Math.cos(o.h - h)), s = Math.abs(Math.sin(o.h - h)); return a < L + c * o.L + s * o.W + pad && b < w + c * o.W + s * o.L + pad * 0.5; };
  const hitMan = (o, x, z, h, L, w, pad) => { const [fx, fz] = fwd(h), dx = o.x - x, dz = o.z - z; return Math.abs(dx * fx + dz * fz) < L + pad && Math.abs(-dx * fz + dz * fx) < w + pad; };
  const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  /** המלבן של הרכב פנוי? L, w — חצי אורך וחצי רוחב */
  function free(x, z, h, L, w, moving) {
    for (const o of W.cars) if (hitCar(o, x, z, h, L, w, moving ? 0.35 : 0.7)) return false;
    for (const o of W.slots) if (hitCar(o, x, z, h, L, w, moving ? 0.1 : 0.35)) return false;
    for (const o of W.peds) if (hitMan(o, x, z, h, L, w, moving ? 0.5 : 0.8)) return false;
    if (W.me && hitMan(W.me, x, z, h, L, w, moving ? 0.8 : 1.1)) return false;
    const [fx, fz] = fwd(h), y0 = ground(x, z);
    const near = (call('city', 'collidersNear', x, z, L + 1) || []).filter((b) => b && Number.isFinite(b.minX)), walls = (call('city', 'polysNear', x, z, L + 1) || []).map((q) => q.ring);
    for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
      const a = (i / 2) * (L + 0.1), b = j * (w + 0.1), px = x + fx * a - fz * b, pz = z + fz * a + fx * b;
      for (const q of near) if (!q.exact && !(q.y1 < y0 + 0.25) && !(q.y0 > y0 + 2.4) && px > q.minX - 0.1 && px < q.maxX + 0.1 && pz > q.minZ - 0.1 && pz < q.maxZ + 0.1) return false;
      for (const r of walls) if (inRing(r, px, pz)) return false;
      if (Math.abs(i) === 2 && j) { if (wet(px, pz)) return false; if (Math.abs(ground(px, pz) - y0) > 0.28 * Math.hypot(a, b) + 0.12) return false; }
    }
    return true;
  }
  const hits = (ax, ay, az, bx, by, bz) => { const dx = bx - ax, dy = by - ay, dz = bz - az, D = Math.hypot(dx, dy, dz) || 1; const h = call('city', 'raycast', { x: ax, y: ay, z: az }, { x: dx / D, y: dy / D, z: dz / D }, D - 0.8); return !!(h && h.point); };
  function onCamera(x, z) {
    const cam = call('render', 'camera'); if (!cam || !cam.matrixWorld) return false;
    const e = cam.matrixWorld.elements, y = ground(x, z) + 0.8, dx = x - e[12], dy = y - e[13], dz = z - e[14], D = Math.hypot(dx, dy, dz) || 1;
    return (-e[8] * dx - e[9] * dy - e[10] * dz) / D > 0.6 && !hits(e[12], e[13], e[14], x, y, z);
  }

  // ---------- המקום והדרך ----------
  const roadAt = (x, z, r) => call('world', 'nearestRoad', x, z, r);
  // נקודה על הכביש, off מ' ימינה מקו האמצע לפי כיוון הנסיעה
  function lane(x, z, h, off, r = 14) { const q = roadAt(x, z, r); if (!q) return null; const hh = Math.abs(dAng(q.heading, h)) < Math.PI / 2 ? q.heading : (q.heading + Math.PI) % TAU; if (Math.abs(dAng(hh, h)) > 0.9) return null; const [fx, fz] = fwd(hh); return { x: q.x - fz * off, z: q.z + fx * off, h: hh, w: q.width, bridge: q.bridge }; }
  function path(s, L, w) {
    const pts = [{ x: s.x, z: s.z, h: s.h }], inner = Math.min(s.off, s.w / 2 - BAY - w - 0.15); let cx = s.rx, cz = s.rz, h = s.h, D = 0;
    while (D < PATH_MAX) {
      const [fx, fz] = fwd(h), k = sm((D - 1) / 13), off = s.off + (Math.max(inner, w + 0.25) - s.off) * k;
      cx -= fx * STEP; cz -= fz * STEP; const q = lane(cx, cz, h, off, 9); if (!q || q.w !== s.w) break;
      const p = pts[pts.length - 1], hh = Math.atan2(p.x - q.x, -(p.z - q.z)), d = Math.hypot(p.x - q.x, p.z - q.z); if (d < 0.4 || d > STEP * 2.2 || Math.abs(dAng(hh, p.h)) > 0.45) break;
      if (pts.length % 2 === 0 && !free(q.x, q.z, hh, L, w, true)) break;
      const [ax, az] = fwd(q.h); cx = q.x + az * off; cz = q.z - ax * off; h = q.h; D += d; pts.push({ x: q.x, z: q.z, h: hh, d: D });
    }
    pts[0].d = 0; return pts;
  }
  function spots(P, L, w) {
    const base = roadAt(P.x, P.z, ROAD_R), out = [], eye = P.y + 1.5; if (!base) return out;
    for (const dir of [0, Math.PI]) {
      const h0 = (base.heading + dir) % TAU, [fx, fz] = fwd(h0);
      for (let k = 0; k <= 30; k += 3) for (const g of k ? [1, -1] : [1]) {
        const q = roadAt(base.x + fx * k * g, base.z + fz * k * g, 10); if (!q) continue;
        const curb = q.width / 2 - w - 0.32, lanes = q.width > 9 ? [curb, q.width / 2 - BAY - w - 0.3] : [curb];
        for (const off of lanes) {
          if (off < w + 0.1) continue; const s = lane(q.x, q.z, h0, off, 4); if (!s) continue;
          const d = Math.hypot(s.x - P.x, s.z - P.z), y = ground(s.x, s.z); if (d > 48 || Math.abs(y - P.y) > 1.6 + d * 0.12 || !free(s.x, s.z, s.h, L, w)) continue;
          out.push({ ...s, off, inner: off !== curb, rx: q.x, rz: q.z, y, d, c: d + (off === curb ? 0 : 7) + (hits(P.x, eye, P.z, s.x, y + 1.2, s.z) ? 18 : 0) + (onCamera(s.x, s.z) ? 0 : 9) });
        }
      }
    }
    return out.sort((a, b) => a.c - b.c);
  }
  // בלי כביש צמוד (רחבה, חניון, שביל): מקום ישר ופנוי ליד השחקן
  function openSpot(P, L, w) {
    const h0 = P.heading || 0;
    for (let r = 5; r <= 30; r += 3) for (let k = 0; k < 16; k++) { const a = h0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8), [fx, fz] = fwd(a), x = P.x + fx * r, z = P.z + fz * r, y = ground(x, z); if (Math.abs(y - P.y) > 0.6 + r * 0.12) continue; const h = a + Math.PI / 2; if (free(x, z, h, L, w) && !hits(P.x, P.y + 1.5, P.z, x, y + 1.2, z)) return { x, z, h, y, d: r }; }
    return null;
  }
  function plan(P, type, self, away = false) {
    const sp = call('vehicles', 'spec', type) || {}, L = (sp.len || 4.5) / 2, w = (sp.w || 1.9) / 2; look(P, self, away);
    const list = spots(P, L, w); let best = null;
    // ליעד רחוק: המקום הקרוב ביותר שיש לפניו דרך ישרה לעצור בה, וכל הדרך (עוצרים לאט)
    if (away) for (const s of list.slice(0, 10)) { const pts = path(s, L, w), c = s.d + (s.inner ? 14 : 0) + Math.max(0, 20 - (pts[pts.length - 1].d || 0)) * 0.8; if (!best || c < best.c) best = { c, s, pts, hid: true }; }
    if (away && best) return best;
    for (const s of list.slice(0, 7)) {
      const pts = path(s, L, w), D = pts[pts.length - 1].d; let i = pts.length - 1, hid = false;
      for (let n = 0; n < pts.length; n++) if (pts[n].d >= 13 && !onCamera(pts[n].x, pts[n].z)) { i = n; hid = true; break; }
      const c = s.c + (hid ? 0 : D > 12 ? 9 : 22); if (!best || c < best.c) best = { c, s, pts: pts.slice(0, i + 1), hid };
      if (hid && s === list[0]) break;
    }
    if (best) return best;
    const o = openSpot(P, L, w); if (o) return { s: o, pts: [o], hid: false };
    const r = roadAt(P.x, P.z, FAR_R); if (!r) return null; // רחוק מהכביש: על הכביש הקרוב
    for (const k of [0, 12, -12, 24, -24, 40, -40]) for (const dir of [0, Math.PI]) { const [fx, fz] = fwd(r.heading), s = lane(r.x + fx * k, r.z + fz * k, r.heading + dir, r.width / 2 - w - 0.32); if (s && free(s.x, s.z, s.h, L, w)) return { s: { ...s, d: Math.hypot(s.x - P.x, s.z - P.z) }, pts: [s], hid: false }; }
    return null;
  }

  /** המונית: מקום לעצור בהמשך הדרך של רכב נוסע (לעצור כאן). min..max — כמה מ' קדימה */
  function ahead(v, type, self, min, max) {
    const sp = call('vehicles', 'spec', type) || {}, L = (sp.len || 4.5) / 2, w = (sp.w || 1.9) / 2; look(v, self, true);
    let q = roadAt(v.x, v.z, 14), h = v.heading, x = v.x, z = v.z; if (!q) return null;
    for (let d = 3; d <= max; d += 3) {
      const [fx, fz] = fwd(h); q = roadAt(x + fx * 3, z + fz * 3, 9); if (!q) return null; const s0 = lane(q.x, q.z, h, 0, 4); if (!s0) return null; h = s0.h; x = q.x; z = q.z;
      if (d < min || q.bridge) continue; const off = q.width / 2 - w - 0.32; if (off < w + 0.1) continue;
      const s = lane(x, z, h, off, 4); if (!s || !free(s.x, s.z, s.h, L, w)) continue; const S = { ...s, off, rx: x, rz: z }, pts = path(S, L, w); if (pts[pts.length - 1].d < Math.min(d, min) * 0.75) continue; return { s: S, pts };
    }
    return null;
  }
  const clear = (p, type, self) => { const sp = call('vehicles', 'spec', type) || {}; look(p, self, true); return free(p.x, p.z, p.heading, (sp.len || 4.5) / 2, (sp.w || 1.9) / 2, true); };

  // ---------- ההזמנה ----------
  function favorite() { for (const id of [fav, last, fallbackId()]) if (id && isMine(id)) return id; return null; }
  const landVehicle = (id) => { const m = modelOf(id), s = m && call('vehicles', 'spec', resolveType(m)); return !!s && s.kind !== 'boat' && s.kind !== 'air'; };
  const signal = (vid) => { const v = call('vehicles', 'get', vid); if (!v) return; call('vehicles', 'flash', vid, 2.2); call('audio', 'play', 'horn', { x: v.x, y: (v.y || 0) + 1, z: v.z, d: 0.16, volume: 0.9, ref: 14, prio: 4 }); };
  function order(id = favorite()) {
    if (!id) return { ok: false, reason: 'עוד אין לך רכב משלך. קונים בסוכנות הרכב' };
    if (!landVehicle(id)) return { ok: false, reason: 'הסירה מחכה במעגן' };
    const why = reason(id); if (why) return { ok: false, reason: why };
    const P = call('player', 'position'), vid = vidOf(id), v = vid ? call('vehicles', 'get', vid) : null, m = modelOf(id), type = resolveType(m); if (!P) return { ok: false, reason: 'עוד רגע' };
    const dead = v && (v.damage >= 1 || !!(call('vehicles', 'telemetry', vid) || {}).inWater || !!call('world', 'isWater', v.x, v.z));
    if (v && !dead && Math.hypot(v.x - P.x, v.z - P.z) < 14 && Math.abs((v.y || 0) - P.y) < 3) { signal(vid); last = id; return { ok: true, near: true, vid }; }
    if (!roadAt(P.x, P.z, FAR_R)) return { ok: false, reason: 'אין כאן כביש. התקרב לכביש, ואז הזמן את הרכב' };
    run = { id, type, t: 0, ph: 'wait', n: ++seq, dead: !!dead }; last = id; call('vehicles', 'prep', type, customOf(id));
    ctx.emit('garage:called', { id }); return { ok: true, vid: vid || null };
  }
  function fail(why) { run = null; S(why, { kind: 'warn', icon: 'car' }); }
  // רכבים שלך שנשארו בחוץ במקומות אחרים: עד OUT_MAX, הרחוק ביותר חוזר למוסך (עם הנזק והדלק שלו)
  function tidy(P, keep) {
    const L = [...myCars.keys()].filter((q) => q !== keep && q !== playerVid() && q !== call('player', 'lastVehicle') && !call('vehicles', 'isLocked', q)).map((q) => { const v = call('vehicles', 'get', q); return v && { q, d: Math.hypot(v.x - P.x, v.z - P.z) }; }).filter((o) => o && o.d > 160).sort((a, b) => b.d - a.d);
    for (const o of L.slice(0, Math.max(0, myCars.size - OUT_MAX))) { note(o.q); call('vehicles', 'despawn', o.q); }
  }
  function note(vid) { const id = myCars.get(vid), v = id && call('vehicles', 'get', vid); if (!v) return; if (v.damage > 0.02) dmg[id] = Math.round(Math.min(0.9, v.damage) * 100) / 100; else delete dmg[id]; }
  function begin() {
    const R = run, why = (run = null, reason(R.id)); run = R; if (why) { fail(why); return; }
    const P = call('player', 'position'); let vid = vidOf(R.id); const pl = plan(P, R.type, vid); if (!pl) { fail('אין כאן מקום פנוי לרכב. נסה כמה מטרים משם'); return; }
    if (R.dead) { payTow(); call('vehicles', 'repair', vid); }
    const a = pl.pts[pl.pts.length - 1]; tidy(P, vid);
    if (vid) call('vehicles', 'teleport', vid, { x: a.x, z: a.z, heading: a.h }); else vid = spawnAt(R.id, { x: a.x, z: a.z, heading: a.h });
    if (!vid) { fail('אין מקום לרכב כרגע'); return; }
    R.vid = vid; R.pts = pl.pts; R.s = pl.s; R.D = a.d || 0; R.T = clamp(R.D / 11, 0.9, 2.3); R.ph = 'drive'; R.t = 0; R.hid = pl.hid; made++;
    if (R.D < 5) { arrive(); return; }
    call('vehicles', 'setDriver', vid, 'ai');
  }
  const at = (d) => along(run.pts, d);
  function along(L, d) { // הנקודה במרחק d מהסוף
    if (L.length < 2) return { x: L[0].x, z: L[0].z, heading: L[0].h }; let i = 1; while (i < L.length - 1 && L[i].d < d) i++; const a = L[i - 1], b = L[i], k = clamp((d - a.d) / Math.max(0.01, b.d - a.d), 0, 1);
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, heading: a.h + dAng(b.h, a.h) * k };
  }
  function arrive(pose) {
    const R = run; run = null; const v = call('vehicles', 'get', R.vid); if (!v) return; const p = pose || { x: R.s.x, z: R.s.z, heading: R.s.h };
    call('vehicles', 'setDriver', R.vid, 'none'); call('vehicles', 'teleport', R.vid, p); signal(R.vid);
    const P = call('player', 'position') || p, d = Math.round(Math.hypot(P.x - p.x, P.z - p.z));
    ctx.emit('garage:arrived', { id: R.id, vid: R.vid, x: p.x, z: p.z, dist: d });
    if (d > 24) S(`הרכב מחכה לך על הכביש, ${d} מ׳ מכאן`, { kind: 'info', icon: 'car', ms: 4500 });
  }
  function update(dt) {
    const R = run; if (!R) return; R.t += dt;
    if (R.ph === 'wait') { if (R.t < 0.12 || (R.t < 1.4 && !call('vehicles', 'prep', R.type, customOf(R.id)))) return; begin(); return; }
    if (!call('vehicles', 'get', R.vid)) { run = null; return; }
    const k = Math.min(1, R.t / R.T), d = R.D * (1 - k) ** 2, p = at(d), v = (2 * R.D * (1 - k)) / R.T;
    // מישהו נכנס לדרך: עוצרים לפניו
    if ((R.i = (R.i || 0) + 1) % 4 === 0 && d > 1.5) { const f = at(Math.max(0, d - 3.2 - v * 0.12)), sp = call('vehicles', 'spec', R.type) || {}; look(call('player', 'position'), R.vid); if (!free(f.x, f.z, f.heading, (sp.len || 4.5) / 2, (sp.w || 1.9) / 2, true)) { arrive(p); return; } }
    call('vehicles', 'ride', R.vid, { ...p, speed: v }, dt); if (k >= 1) arrive();
  }
  let acc = 0;
  return {
    reason, order, update, favorite, indoors,
    api: {
      /** למה אי אפשר להזמין עכשיו (או null) */
      callReason: (id) => { const w = reason(id || favorite()); return w; },
      callCar: (id) => order(id || undefined),
      favoriteCar: () => favorite(), starredCar: () => (fav && isMine(fav) ? fav : null),
      starCar(id) { if (id && !isMine(id)) return false; fav = id || null; ctx.emit('garage:star', { id: fav }); return true; },
      callState: () => (run ? { id: run.id, phase: run.ph, vid: run.vid || null, D: run.D || 0, T: run.T || 0, hid: !!run.hid } : null),
      /** למונית (systems/taxi): plan(P, type, self, away) · ahead(v, type, self, min, max) → { s, pts } · clear(pose, type, self) · indoors() */
      kerb: () => ({ plan, ahead, clear, indoors, along: (pts, d) => along(pts, d), roadAt }),
      /** לבדיקות: איפה הרכב היה עומד ומאיפה היה בא */
      callPlan: (type, at0) => { const p = plan(at0 || call('player', 'position'), type, null); return p && { spot: { x: p.s.x, z: p.s.z, h: p.s.h, d: p.s.d }, len: p.pts[p.pts.length - 1].d || 0, hid: !!p.hid }; },
    },
    slow() { if (++acc % 4 === 0) for (const vid of myCars.keys()) note(vid); },
    drove(id) { if (id && landVehicle(id)) last = id; },
    damageOf: (id) => dmg[id] || 0, note,
    save: () => ({ fav, last, dmg: { ...dmg } }),
    load(s) { run = null; fav = (s && typeof s.fav === 'string' && s.fav) || null; last = (s && typeof s.last === 'string' && s.last) || null; for (const k of Object.keys(dmg)) delete dmg[k]; if (s && s.dmg && typeof s.dmg === 'object') for (const [k, v] of Object.entries(s.dmg)) if (Number.isFinite(v) && v > 0) dmg[k] = Math.min(0.9, v); },
    info: () => ({ made, busy: !!run }),
  };
}
