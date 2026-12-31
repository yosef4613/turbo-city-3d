// הפתעות הדרך (r8-road): בנסיעה ארוכה קורה משהו מצחיק או יפה, גם בלי משימה. שתים־עשרה הפתעות: road_shows_a.js, road_shows_b.js.
// מתי: אחרי קילומטר של נסיעה, לכל היותר אחת ב-4 דקות, ואף פעם לא אותה אחת פעמיים בשעה. לא בזמן שיחה, מרדף, מירוץ, שריפה בסביבה, שלב עם שעון, או שלב
// שכבר קורה בו משהו בדרך (data/story/road.json). הכול נבנה במסך הטעינה ומחכה מוסתר; בנסיעה רק מזיזים. עד 6 קריאות ציור, ומוסתר מעבר ל-160 מ'.
// בלי כפתור: עוצרים ליד — עזרת; ממשיכים — המשכת. מי שעזרו לו זוכר, אחרי יומיים במשחק.
import { spot, roadCar, roadAt, threats, runLengths, along, groundY, inView } from '../missions/actions/ch1_road_kit.js';
import { rig, headlit } from './road_kit.js';
import { createCast } from './cast.js';
import { SHOWS_A } from './road_shows_a.js';
import { SHOWS_B } from './road_shows_b.js';

export const SHOWS = [...SHOWS_A, ...SHOWS_B];
const HIDE = 160, KM = 1000, GAP = 240, HOUR = 3600, DAYS = 2;
const hyp = Math.hypot, PI = Math.PI;

export function createRoadside({ ctx, call, lines, info }) {
  const V = () => ctx.api('vehicles'), rigs = new Map(), memo = {}, last = {}, P = { x: 0, z: 0, heading: 0, speed: 0, kmh: 0, vid: null }, raw = {};
  let cur = null, played = 0, driven = 0, still = 0, lastAt = -GAP, tick = 0, tries = 0, cast = null, why = '', env = null, adj = null, busySteps = new Set(), count = 0, built = 0, prepT = 0, seed = 5, zone = 0;
  const rnd = () => { seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 13), 0x297a2d39); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const E = { api: (id) => ctx.api(id), env: () => env, pos: () => P, time: () => ctx.clock.t, tod: () => ctx.clock.tod, isWater: (x, z) => env.isWater(x, z) };
  const night = () => { const h = ctx.clock.tod; return h >= 18.7 || h < 5.8; }, rain = () => { const w = call('render', 'weather'); return w === 'rain' || w === 'storm'; };
  const mem = (id) => memo[id] || (memo[id] = { n: 0, help: 0, day: 0 });

  function read() {
    const o = call('player', 'positionInto', raw) || call('player', 'position'); if (!o) return false;
    P.x = o.x; P.z = o.z; P.heading = o.heading || 0; P.vid = call('player', 'vehicle') || null; const v = P.vid && V().get(P.vid); P.speed = v ? v.speed : 0; P.kmh = Math.abs(P.speed) * 3.6; P.type = v ? v.type : ''; if (v) P.heading = v.heading; return true;
  }
  const world = () => { P.color = P.vid ? (call('vehicles', 'saveState', P.vid) || {}).color || null : null; const own = (call('economy', 'businesses', 'biz') || []).filter((a) => a.owned && a.group === 'biz'); return { night: night(), rain: rain(), car: P.vid && P.color ? P.color : null, biz: own.length ? pickBiz(own) : null, done: (id) => !!call('missions', 'isDone', id) }; };
  let bizDefs = null; const pickBiz = (own) => { const a = own[Math.floor(ctx.clock.day) % own.length]; return (bizDefs && bizDefs.find((b) => b.id === a.id)) || null; };

  async function init() {
    env = call('missions', 'roadEnv'); if (!env || !env.net || !env.net.count) return false;
    adj = new Map(); env.net.edges.forEach((e, i) => { for (const n of [e.a, e.b]) { const l = adj.get(n); if (l) l.push(i); else adj.set(n, [i]); } });
    try { bizDefs = (await import('../economy/assets.js')).ASSETS; } catch { bizDefs = null; }
    try { const d = await ctx.data.json('story/road.json'); busySteps = new Set(Object.keys(d.steps || {})); } catch { /* */ }
    const t0 = performance.now(); for (const s of SHOWS) { const r = rig(ctx, s.id, s.parts(), s.blobs || 0, !!s.beam); rigs.set(s.id, r); } built = performance.now() - t0;
    cast = createCast(ctx, 'life-road'); return true;
  }
  /** טקסטים וצבעים שתלויים בשחקן — מצוירים בעצירה או בטעינה, לא בנסיעה */
  const keys = new Map();
  function prep() { const w = world(); for (const s of SHOWS) { if (!s.prep) continue; const m = mem(s.id), k = s.id === 'carton' ? String(w.car) : s.id === 'mascot' ? (w.biz ? w.biz.id : '') : s.id === 'chess' ? String(m.help ? m.wins || 1 : 0) : `${w.done('m30')}${w.done('m22')}`; if (keys.get(s.id) === k) continue; keys.set(s.id, k); s.prep({ ...w, mem: m }); } }

  // ---------- הדרך שלפני השחקן: המסלול שבמפה, ואם אין — ישר, ובצומת אל הרחוב הכי ישר ----------
  function route(len = 560) {
    const g = call('ui', 'gps'); if (g && g.pts && g.pts.length > 1) { const L = runLengths(g.pts); let bi = 1, bs = 0, bd = 1e9; for (let i = 1; i < g.pts.length; i++) { const [ax, az] = g.pts[i - 1], [bx, bz] = g.pts[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((P.x - ax) * dx + (P.z - az) * dz) / l2)), d = hyp(ax + dx * t - P.x, az + dz * t - P.z); if (d < bd) { bd = d; bi = i; bs = L[i - 1] + Math.sqrt(l2) * t; } } if (bd < 14 && L[L.length - 1] - bs > 330 && Math.cos(along(g.pts, L, bs + 5).heading - P.heading) > 0.7) { const a = along(g.pts, L, bs), out = [[a.x, a.z]]; for (let i = bi; i < g.pts.length && L[i] < bs + len; i++) out.push([g.pts[i][0], g.pts[i][1]]); return out; } }
    const N = env.net, q = N.nearest(P.x, P.z, { maxDist: 14 }); if (!q || q.bridge) return null;
    let e = N.edges[q.edge], d = Math.cos(q.heading - P.heading) >= 0 ? 1 : -1; if (Math.abs(Math.cos(q.heading - P.heading)) < 0.7) return null;
    const out = [[q.x, q.z]]; let L = 0, ei = q.edge; const seen = new Set([ei]), add = (p) => { const l = out[out.length - 1], k = hyp(p[0] - l[0], p[1] - l[1]); if (k > 0.5) { L += k; out.push([p[0], p[1]]); } };
    for (let i = d > 0 ? q.seg : q.seg - 1; i >= 0 && i < e.pts.length; i += d) add(e.pts[i]);
    while (L < len) {
      const node = d > 0 ? e.b : e.a, n = out.length; if (n < 2) return null; const hx = out[n - 1][0] - out[n - 2][0], hz = out[n - 1][1] - out[n - 2][1], hl = hyp(hx, hz) || 1; let best = null, bs = 0.6;
      for (const j of adj.get(node) || []) { if (seen.has(j)) continue; const f = N.edges[j], k = f.a === node ? 1 : -1, p = f.pts, a = k > 0 ? p[0] : p[p.length - 1], b = k > 0 ? p[1] : p[p.length - 2], c = ((b[0] - a[0]) * hx + (b[1] - a[1]) * hz) / (hl * (hyp(b[0] - a[0], b[1] - a[1]) || 1)) + (f.cls === e.cls ? 0.08 : 0); if (c > bs) { bs = c; best = [j, k]; } }
      if (!best) break; ei = best[0]; d = best[1]; e = N.edges[ei]; seen.add(ei); if (d > 0) for (let i = 1; i < e.pts.length; i++) add(e.pts[i]); else for (let i = e.pts.length - 2; i >= 0; i--) add(e.pts[i]);
    }
    return L > 240 ? out : null;
  }

  // ---------- מתי מותר ----------
  function busy() {
    if (!P.vid) return 'foot'; if (call('vehicles', 'spec', P.type)?.group === 'boat') return 'boat';
    const y = raw.y, g = ctx.api('world').heightAt(P.x, P.z); if (Number.isFinite(y) && Number.isFinite(g) && y - g > 5) return 'air';
    if ((call('police', 'wanted') || 0) > 0) return 'police'; if (call('player', 'cutNow') || call('player', 'crewed') || call('player', 'platform')) return 'scene';
    const m = call('core', 'mode'); if (m && m !== 'play') return 'mode'; if (call('ui', 'isOpen')) return 'ui'; if (call('audio', 'speaking')) return 'talk';
    const a = call('missions', 'active'); if (a) { if (a.timeLeft != null || a.type === 'race' || a.scene || a.locked || a.intro || a.need || !a.target || /mini|flee|race|chase/.test(a.phase || '')) return 'mission'; if (busySteps.has(a.stepId)) return 'story'; if (hyp(a.target.x - P.x, a.target.z - P.z) < 450) return 'arriving'; }
    const l = info(); if (l && l.id) return 'life';
    const F = call('traffic', 'fire'), f = F && F.state(); if (f && f.phase !== 'cold' && hyp(f.x - P.x, f.z - P.z) < 700) return 'fire'; // שריפה בסביבה (traffic/fire.js) — לא שני דברים באותו מקום
    return '';
  }
  const hot = () => { const a = call('missions', 'active'); return (call('police', 'wanted') || 0) > 0 || (a && (a.timeLeft != null || a.type === 'race')); }; // באמצע הפתעה: מרדף או שעון — מסיימים בלי מילים

  // ---------- הכלים של ההפתעות ----------
  function kit(sh, path, q) {
    const r = rigs.get(sh.id), once = new Set(), bag = []; let L = path && runLengths(path); const K = sh.scale || 1, O = { x: 0, z: 0, h: 0 }; if (q) { O.x = q.x; O.z = q.z; O.h = q.h; }
    const S = {
      E, q, rig: r, side: q ? q.side : 1, mem: mem(sh.id), p: P, near: 999, y0: q ? groundY(E, q.x, q.z) : 0, world: world(), night, rain, hushed: false,
      once(k, ok = true) { if (!ok || once.has(k)) return false; once.add(k); return true; },
      rel: (x, f) => ({ x: O.x + Math.cos(O.h) * x + Math.sin(O.h) * f, z: O.z + Math.sin(O.h) * x - Math.cos(O.h) * f }),
      local(a) { const dx = a.x - O.x, dz = a.z - O.z; return { x: (dx * Math.cos(O.h) + dz * Math.sin(O.h)) / K, y: (groundY(E, a.x, a.z) - S.y0) / K, z: (dx * -Math.sin(O.h) + dz * Math.cos(O.h)) / K }; }, // ביחידות של המודל (K — הגדלה)
      ground: (x, z) => groundY(E, x, z), yaw: (a) => PI - (O.h + a), look: (a, b) => Math.atan2(b.x - a.x, b.z - a.z),
      ahead: (a) => (a.x - P.x) * Math.sin(P.heading) - (a.z - P.z) * Math.cos(P.heading), center() {},
      K, actor(o) { const a = cast.add(o); bag.push(() => cast.remove(a)); return a; },
      say(id, vars) { const t = lines[id]; if (!t || S.hushed) return; let s = t.text; if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]); call('ui', 'subtitle', t.who, s, Math.max(2800, s.length * 85)); },
      tell: (t = 'עצור לידו כדי לעזור · אפשר גם להמשיך') => { if (!S.hushed) call('ui', 'toast', t, { icon: 'person', kind: 'info', ms: 5000 }); },
      pay(n, t, plain) { call('economy', 'add', n, 'road:' + sh.id); if (!plain) { S.mem.help++; S.mem.day = ctx.clock.day; keys.delete('chess'); } call('ui', 'toast', `${t} · ₪${n}+`, { icon: 'person', kind: 'ok', ms: 5200 }); ctx.emit('life:road', { id: sh.id, state: plain ? 'paid' : 'helped' }); },
      sfx: (id, at, volume = 0.8) => call('audio', 'play', id, { x: at.x, z: at.z, y: 1, volume }),
      /** השחקן עצר ליד: פחות מ-5 קמ"ש, חצי שנייה */
      halt: (R) => { let t = 0; return (at, dt) => { t = P.vid && hyp(at.x - P.x, at.z - P.z) < R && Math.abs(P.speed) < 1.4 ? t + dt : 0; return t > 0.5; }; },
      /** רכב שעומד לעבור כאן: side — לאיזה צד (ימינה מהכביש) לזוז */
      threat(a, w, sec = 1.4) { for (const v of threats(E, a, 45)) { if (Math.abs(v.speed) < 0.6) continue; const k = Math.sign(v.speed), dx = a.x - v.x, dz = a.z - v.z, f = (dx * Math.sin(v.heading) - dz * Math.cos(v.heading)) * k, l = dx * Math.cos(v.heading) + dz * Math.sin(v.heading); if (f > -v.hl - 1 && f < v.hl + 2 + Math.abs(v.speed) * sec && Math.abs(l) < v.hw + w) { const away = l >= 0 ? 1 : -1; return { side: away * (Math.cos(v.heading - O.h) >= 0 ? 1 : -1) }; } } return null; },
      /** מישהו בא על הכביש, מכל כיוון, בעוד פחות מ-sec שנ' */
      crossing: (sec) => threats(E, q, 60).some((v) => { const sp = Math.abs(v.speed); if (sp < 1) return false; const dx = q.x - v.x, dz = q.z - v.z, f = (dx * Math.sin(v.heading) - dz * Math.cos(v.heading)) * Math.sign(v.speed), l = Math.abs(dx * Math.cos(v.heading) + dz * Math.sin(v.heading)); return f > -4 && f < 4 + sp * sec && l < q.hw + 1; }),
      /** כמה מטרים קדימה הכביש ישר ובלי צומת, מהמקום */
      free(max) { let m = 0; for (let k = 6; k <= max; k += 6) { const a = along(path, L, q.s + k), off = (a.x - O.x) * Math.cos(O.h) + (a.z - O.z) * Math.sin(O.h); if (Math.abs(off) > 0.8 || q.s + k > L[L.length - 1] - 10 || !roadAt(E, a.x, a.z) || crossingAt(a.x, a.z)) break; m = k; } return m; },
      solid(a, R, h) { const C = ctx.api('city'), b = C.addSolid && C.addSolid({ minX: a.x - R, maxX: a.x + R, minZ: a.z - R, maxZ: a.z + R, y0: groundY(E, a.x, a.z), y1: groundY(E, a.x, a.z) + h }); return () => { if (b) C.removeSolid(b); }; },
      /** רכב שנוסע לפני השחקן בקצב נוח עד שראו אותו, ואז נוסע לדרכו */
      car(type, o) {
        // המסלול לאתר ההפתעה (560 מ') קצר מדי לרכב שמלווה את השחקן ואז מתרחק ממנו: הרכב הגיע לסופו ונעמד באמצע הנתיב (r8-north)
        { const far = route(1700); if (far) { const fl = runLengths(far); if (fl[fl.length - 1] > L[L.length - 1]) { path = far; L = fl; } } }
        let s0 = 0, W = null, c = null; for (let m = 150; m < 226 && !W; m += 8) { const a = along(path, L, m), w = roadAt(E, a.x, a.z), b = along(path, L, m - 60); if (!w || w.bridge || m > L[L.length - 1] - 210 || Math.cos(a.heading - b.heading) < 0.94) continue; const x = a.x + Math.cos(a.heading) * w.lane, z = a.z + Math.sin(a.heading) * w.lane; if (!V().nearest(x, z, 10)) { W = w; s0 = m; } }
        if (!W) return null; c = roadCar(E, type, path, s0, W.lane, o); if (!c) return null; bag.push(() => { const v = V().get(c.vid); if (v && P.vid !== c.vid) c.dispose(); });
        let seen = 0, wrap = 0; const M = { v: c.v, away: false, object: () => V().object3d(c.vid),
          go(dt) {
            const v = c.get(); if (!v) { M.away = true; return; } M.v = v; const near = hyp(v.x - P.x, v.z - P.z), al = S.ahead(v), w = roadAt(E, v.x, v.z) || W; if (near < 55 && al > 0) seen += dt;
            if ((wrap -= dt) < 0) { wrap = 0.6; const ob = M.object(); if (ob) for (const k of ob.children) if (k.name === 'brands-wrap') k.visible = false; }
            if (seen > 15 || c.end || (al < 0 && near > 30)) M.leave = true; const stopHere = c.total - c.s < 60, target = M.leave ? 23 : near > 60 ? 4.5 : near > 32 ? o.speed : Math.max(o.speed, Math.min(12, Math.abs(P.speed) - 1)); c.drive(dt, target, stopHere ? Math.max(w.lane, w.hw - 0.9) : w.lane); if (M.leave && near > 150) M.away = true;
          } }; return M;
      },
      follow(o) { r.root.position.copy(o.position); r.root.quaternion.copy(o.quaternion); },
      on: (o, x, y, z) => { const e = o.matrix.compose(o.position, o.quaternion, o.scale).elements; return { x: e[0] * x + e[4] * y + e[8] * z + e[12], y: e[1] * x + e[5] * y + e[9] * z + e[13], z: e[2] * x + e[6] * y + e[10] * z + e[14] }; },
      bag,
    };
    return S;
  }
  const crossingAt = (x, z) => { for (const n of (adjPts || (adjPts = env.net.nodes.filter((n) => (adj.get(n.id) || []).length > 2)))) if (Math.abs(n.x - x) < 16 && Math.abs(n.z - z) < 16) return true; return false; };
  let adjPts = null;

  // ---------- מחזור החיים ----------
  function start(id, force) {
    if (cur) end('replaced'); const sh = SHOWS.find((s) => s.id === id); if (!sh) return false; if (!force && sh.when && !sh.when(world())) return false;
    const path = route(); if (!path) { why = 'path'; return false; } const L = runLengths(path); let q = null;
    if (sh.site) { const R = { path, lens: L }, ahead = (m, off = 0) => { if (m > L[L.length - 1] - 12) return null; const a = along(path, L, Math.max(0, m)), h = a.heading; return { x: a.x + Math.cos(h) * off, z: a.z + Math.sin(h) * off, h, s: Math.max(0, m) }; }; q = spot({ E, R, ahead }, sh.site); if (!q) { why = 'site:' + id; return false; }
      if (sh.site.side > 2) { const pn = call('city', 'pedNet'), furn = pn && pn.furnitureAt, ok = (k) => { const c = ahead(q.s, k * (q.hw + 1.5)), w = c && call('peds', 'sidewalk', c.x, c.z, 4); return !!w && hyp(w.x - c.x, w.z - c.z) < 2.6 && ![-6, -3, 0].some((f) => { const b = ahead(q.s + f, k * (q.hw + 1.5)); return b && furn && furn(b.x, b.z, 0.7); }); }, l = q.sides.filter(ok); if (!l.length || (sh.site.both && l.length < 2)) { why = 'walk:' + id; return false; } q.side = l[0]; } } // באמת מדרכה, ולא נתיב שירות או שדה
    const S = kit(sh, path, q), r = rigs.get(id); let D = null; try { D = sh.start.call(sh, S); } catch (e) { ctx.warn(`הפתעה בדרך ${id}: ${(e && e.stack) || e}`); }
    if (!D) { for (const f of S.bag) f(); why = 'place:' + id; return false; }
    r.root.scale.setScalar(sh.scale || 1); if (q) r.place(q.x, S.y0, q.z, q.h); cur = { sh, S, D, r, t: 0, seen: 0, min: 1e9, out: 0 }; count++; ctx.emit('life:road', { id, state: 'start' }); return true;
  }
  function end(res) {
    const c = cur; if (!c) return; cur = null; c.r.show(false); if (c.D.dispose) c.D.dispose(); for (const f of c.S.bag) { try { f(); } catch { /* */ } }
    if (c.seen > 0.8) { last[c.sh.id] = played; lastAt = played; const m = mem(c.sh.id); m.n++; driven = 0; } else lastAt = Math.max(lastAt, played - GAP + 45); // לא ראו אותה (פנו לפני) — ננסה אחרת בעוד קצת
    ctx.emit('life:road', { id: c.sh.id, state: 'end', result: res, seen: c.seen });
  }
  function live(dt) {
    const c = cur, S = c.S; c.t += dt; S.hushed = hot(); const a = c.D.at(); S.near = hyp(a.x - P.x, a.z - P.z); let over = false; try { over = c.D.step(dt); } catch (e) { ctx.warn(`הפתעה בדרך ${c.sh.id}: ${(e && e.stack) || e}`); end('error'); return; }
    const vis = S.near < HIDE; if (S.near < 80 && inView(E, a.x, a.z)) c.seen += dt; c.min = Math.min(c.min, S.near); c.r.show(vis);
    if ((zone -= dt) < 0 && c.S.q && S.near < 120) { zone = 0.5; call('peds', 'keepClear', a.x, a.z, 7, 0.9); }
    const shown = S.near < 90 && inView(E, a.x, a.z), gone = (c.D.passed && c.D.passed() && S.near > 45) || S.near > 250 || (c.min < 90 && S.near > 125) || c.t > 150; if (over ? !shown || S.near > 60 || c.t > 170 : gone && !shown) end(over ? 'over' : 'passed');
  }
  function choose() {
    const w = world(), L = SHOWS.filter((s) => { if (last[s.id] != null && played - last[s.id] < HOUR) return false; if (s.when && !s.when(w)) return false; const m = memo[s.id]; return !(s.help && m && m.help && ctx.clock.day - m.day < DAYS); });
    if (!L.length) return null; const W = L.map((s) => (last[s.id] == null ? 3 : 1) * (s.help && memo[s.id] && memo[s.id].help ? 2 : 1) * ((s.id === 'kites' || s.id === 'house' || s.id === 'balloon') && w.night ? 2 : 1) * ((s.id === 'duck' || s.id === 'band') && w.rain ? 3 : 1)); let k = rnd() * W.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) if ((k -= W[i]) <= 0) return L[i].id; return L[L.length - 1].id;
  }
  return {
    init,
    update(dt) {
      if (!cast || !read()) return; played += dt;
      if (P.vid && Math.abs(P.speed) > 3) { driven += Math.abs(P.speed) * dt; still = 0; } else if ((still += dt) > (P.vid ? 90 : 25)) driven = 0; // עמידה ארוכה או ירידה מהרכב — נסיעה חדשה
      if ((prepT -= dt) < 0 && Math.abs(P.speed) < 0.5 && !cur) { prepT = 1.5; prep(); }
      if (cur) { cast.setCar(null); live(dt); cast.step(dt); return; } if (cast.list.length) cast.clear(); cast.step(dt);
      if (++tick % 30) return; if (driven < KM) { why = 'short'; return; } if (played - lastAt < GAP) { why = 'gap'; return; } why = busy(); if (why) return; if (Math.abs(P.speed) < 6) { why = 'slow'; return; }
      if (tries > 0) { tries--; return; } const id = choose(); if (!id) { why = 'none'; return; } if (!start(id)) tries = 3; // אין כאן מקום טוב — עוד שתי שניות
    },
    frame() { if (cur && cur.r.root.visible) { if (cur.sh.beam) headlit(night() ? 0.1 : rain() ? 0.5 : 1); try { cur.D.draw(); } catch (e) { ctx.warn(`הפתעה בדרך ${cur.sh.id}: ${(e && e.stack) || e}`); end('error'); } } },
    active: () => !!cur, storyShow() { lastAt = played; if (cur) end('story'); },
    api: {
      roadStart: (id) => { read(); return start(id, true); }, roadEnd: () => { end('test'); return true; }, roadPrep: () => { read(); prep(); return true; }, roadList: () => SHOWS.map((s) => ({ id: s.id, name: s.name, help: !!s.help, draws: rigs.get(s.id)?.draws, verts: rigs.get(s.id)?.verts })),
      roadRoute: () => { read(); return route(1200); },
      roadMem: (id, o) => { Object.assign(mem(id), o || {}); keys.delete(id); return { ...mem(id) }; }, roadReset: () => { for (const k in last) delete last[k]; lastAt = -GAP; return true; },
      road: () => ({ busy: busy(), id: cur ? cur.sh.id : null, at: cur ? { x: cur.D.at().x, z: cur.D.at().z } : null, q: cur && cur.S.q ? { x: cur.S.q.x, z: cur.S.q.z, h: cur.S.q.h, hw: cur.S.q.hw, side: cur.S.side } : null, near: cur ? cur.S.near : null, seen: cur ? cur.seen : 0, shown: !!(cur && cur.r.root.visible), st: cur && cur.D.st ? cur.D.st() : '', driven: Math.round(driven), played: Math.round(played), since: Math.round(played - lastAt), why, count, people: cast ? cast.list.length : 0, builtMs: Math.round(built) }),
    },
    save: () => ({ played: Math.round(played), last: Object.fromEntries(Object.entries(last).map(([k, v]) => [k, Math.round(v)])), lastAt: Math.round(lastAt), mem: Object.fromEntries(Object.entries(memo).filter(([, m]) => m.n || m.help)), seed }),
    load(s) {
      if (cur) end('load'); driven = 0; for (const k in last) delete last[k]; for (const k in memo) delete memo[k]; played = 0; lastAt = -GAP; keys.clear(); prepT = 0;
      if (s && typeof s === 'object') { played = Math.max(0, Number(s.played) || 0); lastAt = Number.isFinite(s.lastAt) ? Math.min(played, s.lastAt) : -GAP; for (const [k, v] of Object.entries(s.last || {})) if (SHOWS.some((x) => x.id === k) && Number.isFinite(v)) last[k] = Math.min(played, v); for (const [k, v] of Object.entries(s.mem || {})) if (SHOWS.some((x) => x.id === k) && v) memo[k] = { n: Number(v.n) || 0, help: Number(v.help) || 0, day: Number(v.day) || 0, ...(v.wins ? { wins: Number(v.wins) || 0 } : null) }; if (Number.isFinite(s.seed)) seed = s.seed >>> 0; }
    },
    dispose() { if (cur) end('dispose'); for (const r of rigs.values()) r.dispose(); if (cast) cast.dispose(); },
    stats: () => ({ n: count }),
  };
}
