// אורחים בבית (r8-homelife): חבר מהסיפור דופק בדלת, F פותח לו, הוא נכנס בהליכה, מתיישב בסלון, ויושבים לדבר. גם שיחת טלפון הביתה.
// הדמויות — npc (אותן פנים ואותם בגדים כמו בסיפור), במזהה נפרד (home-guest-…), ולכן לא נוגעות בדמות שבעיר. אף פעם לא באמצע משימה.
// כשיוצאים מהבית, או כשמתחילה משימה — האורחים הולכים. מה שסופר נשמר (told) ולא חוזר.
import { STORIES, SMALL, THANKS, FROM, PAIRS, NAMES, CALLS, CALLER } from './visits.js';
import { findPath, follow } from './nav.js';
import * as D from './dishes.js';

const PRE = 'home-guest-', EVERY = 10; // שעות משחק בין ביקור לביקור
const lineSec = (t) => Math.max(1.9, 1.1 + t.length * 0.062);

/** A: { ctx, call, api, say, tip, sfx, nowH, clock, pantry, world(x,y,z), shot(...), unshot(), F() } */
export function createGuests(A) {
  const { call, sfx } = A, N = () => A.api('npc');
  let told = [], last = -1e9, I = null, W = null, room = null, G = [], ph = '', t = 0, inT = 0, ring = null, doorK = 0, tray = null, chkT = 0, act = false;
  const done = (id) => !!call('missions', 'isDone', id);
  const facts = () => { const lv = call('home', 'levels') || {}, f = call('farm', 'info'); return { done, int: lv.int || 1, ext: lv.ext || 1, biz: (call('economy', 'businesses') || []).filter((b) => b.owned).length, farm: !!(f && f.n && f.n.harvested > 0), fish: !!call('fishing', 'hasTrophy'), cooked: A.pantry.cooked() }; };
  const fits = (s, c) => (typeof s.need === 'function' ? s.need(c) : s.need.every(done));
  const storyFor = (who, c = facts()) => { const L = STORIES.filter((s) => s.who === who && !told.includes(s.id) && fits(s, c)); return L[L.length - 1] || null; };
  const known = () => Object.keys(FROM).filter((w) => done(FROM[w]) && !(N() && N().get(w)) && call('npc', 'lookOf', w));
  const homeReady = () => done('h1') || done('m06');

  // המקומות בסלון: שניים בספה, אחד בכל כורסה. [x, z, כיוון המבט]
  function seats() {
    const out = [];
    for (const s of room.spots) {
      if (s.f || !/^(sofa3?|arm)$/.test(s.k) || !/living|lounge|entry|hall/.test(s.room)) continue;
      const fx = Math.sin(s.ry), fz = Math.cos(s.ry), rx = Math.cos(s.ry), rz = -Math.sin(s.ry), yaw = Math.atan2(fx, -fz);
      for (const u of s.k === 'arm' ? [0] : [-s.w * 0.25, s.w * 0.25]) { const x = s.x + rx * u + fx * 0.06, z = s.z + rz * u + fz * 0.06; const st = [0.8, 0.95, 0.65, 1.15].map((d) => [s.x + rx * u + fx * d, s.z + rz * u + fz * d]).find((p) => W.free(0, p[0], p[1])) || [[fx * 0.8, fz * 0.8]].map((q) => W.nearestFree(0, s.x + rx * u + q[0], s.z + rz * u + q[1])).find((p) => p && Math.hypot(p[0] - x, p[1] - z) < 1.75); /* השולחן הקטן לפני הספה: נכנסים מהצד */ if (st) out.push({ x, z, yaw, st, liv: s.room === 'living' ? 0 : 1 }); }
    }
    return out.sort((a, b) => a.liv - b.liv);
  }
  const taken = (s) => G.some((g) => g.seat && Math.hypot(g.seat.x - s.x, g.seat.z - s.z) < 0.4);

  // ---------- לבוא וללכת ----------
  function invite(who) { if (!I || G.length || ph || act) return false; const L = (Array.isArray(who) ? who : [who]).filter((w) => call('npc', 'lookOf', w)).slice(0, 2); if (!L.length || !seats().length) return false; ph = 'knock'; t = 0; G = L.map((id) => ({ who: id, id: PRE + id, seat: null, o: null, go: null, state: 'out' })); last = A.nowH(); return true; }
  function openUp() {
    ph = 'come'; t = 0; sfx('doorOpen', 0.5); const free = seats();
    G.forEach((g, i) => {
      g.seat = free[i] || null; if (!g.seat) return;
      const e = I.entry, x = e.x + (i ? 0.35 : 0), z = e.z + 1.7 + i * 0.75; g.o = { x, z, yaw: 0, speed: 0 }; g.wait = i * 0.9; g.state = 'walk';
      const a = [e.x, e.z - 0.35], p = findPath(W.free, 0, a[0], a[1], g.seat.st[0], g.seat.st[1]); if (!p) { g.seat = null; return; }
      g.go = follow([[x, z], ...p], g.seat.yaw, 1.25);
      const w = A.world(x, e.y, z); call('npc', 'spawn', g.id, { x: w[0], y: w[1], z: w[2], heading: 0, look: call('npc', 'lookOf', g.who) }); call('npc', 'follow', g.id, () => pose(g));
    });
    G = G.filter((g) => g.seat || (call('npc', 'despawn', g.id), false));
    if (!G.length) { ph = ''; A.say('אין מקום לשבת בסלון. אולי בפעם אחרת', 'home', 2600); return; }
    const g0 = G[0]; line(g0.who, G.length > 1 ? 'שלום! באנו שניים, יש מקום?' : 'שלום! לא מפריע?', 1.9);
  }
  /** פותחים את הדלת: יוסף זז הצידה ופונה אליהם, והמצלמה רואה אותם נכנסים */
  function greet() {
    openUp(); const e = I.entry, st = W.st, q = [[-1.05, -0.55], [1.05, -0.55], [-0.85, -1.1], [0.85, -1.1], [-0.7, -0.3], [0.7, -0.3]].map(([a, b]) => [e.x + a, e.z + b]).find((p) => W.free(0, p[0], p[1])) || [st.x, st.z];
    const go = follow([[st.x, st.z], q], Math.atan2(e.x - q[0], -(e.z + 0.9 - q[1])), 1.5), sx = q[0] < e.x ? 1 : -1, y = I.floors[0].y0 + 1.3; let k = 0;
    A.shot(e.x, y, e.z, 900, [[0.5 * sx, 0.35, -2.7], [0.2 * sx, 0.35, -2.7], [0.6 * sx, 0.4, -2.1], [0, 0.4, -2.0], [0.3 * sx, 0.5, -1.6]], [e.x, y - 0.12, e.z + 0.4], 58);
    return { kind: 'greet', step(dt) { k += dt; go(dt, st); return k > 2.6 || ph !== 'come'; }, frame() {}, end() { A.unshot(); }, stop() { A.unshot(); } };
  }
  const PP = { x: 0, y: 0, z: 0, heading: 0, state: 'stand', speed: 0 };
  function pose(g) { const w = A.world(g.o.x, I ? I.floors[0].y0 : 0, g.o.z); return Object.assign({}, PP, { x: w[0], y: w[1], z: w[2], heading: g.o.yaw, state: g.state === 'sit' ? 'sit' : g.o.speed > 0.1 ? 'walk' : 'stand', speed: g.o.speed }); }
  function gone() { for (const g of G) { call('npc', 'follow', g.id, null); call('npc', 'despawn', g.id); } G = []; ph = ''; doorK = 0; if (tray) { tray.dispose(); tray = null; } }
  function leaveAll() { if (ph !== 'sit') return; ph = 'leave'; t = 0; for (const g of G) { g.state = 'walk'; g.o.x = g.seat.st[0]; g.o.z = g.seat.st[1]; const e = I.entry, p = findPath(W.free, 0, g.o.x, g.o.z, e.x, e.z - 0.35) || [[g.o.x, g.o.z], [e.x, e.z - 0.35]]; g.wait = G.indexOf(g) * 0.8; g.go = follow([...p, [e.x, e.z + 1.8]], null, 1.25); } line(G[0].who, 'תודה על הכול. נתראה!', 1.8); }

  // ---------- לדבר ----------
  function line(who, text, sec = lineSec(text)) {
    call('ui', 'subtitle', who, text, sec * 1000 + 250);
    for (const g of G) { call('npc', 'talk', g.id, g.who === who, g.who === who ? text : undefined, sec); }
    if (who === 'yosef') call('player', 'speak', text, sec); else call('player', 'speak', '');
    return sec;
  }
  /** שיחה: יוסף מתיישב מול האורח (או עומד, אם אין מקום), והשורות רצות. F — לשורה הבאה */
  function talk(g) {
    const s = storyFor(g.who), L = s ? s.L : SMALL[g.who] || SMALL.zeev, st = W.st;
    const mine = seats().filter((q) => !taken(q) && Math.hypot(q.x - g.seat.x, q.z - g.seat.z) < 4.5).sort((a, b) => Math.hypot(a.x - g.seat.x, a.z - g.seat.z) - Math.hypot(b.x - g.seat.x, b.z - g.seat.z))[0] || null;
    const go = mine ? follow(findPath(W.free, 0, st.x, st.z, mine.st[0], mine.st[1]) || [[st.x, st.z], mine.st], mine.yaw, 1.4) : null;
    let p = go ? 'go' : 'say', i = -1, left = 0, k = 0;
    if (!go) st.yaw = Math.atan2(g.seat.x - st.x, -(g.seat.z - st.z));
    const cam = () => { const ax = mine ? mine.x : st.x, az = mine ? mine.z : st.z, sep = Math.hypot(ax - g.seat.x, az - g.seat.z), far = Math.max(1, Math.min(1.5, sep / 1.9)), mx = (ax + g.seat.x * 1.6) / 2.6, mz = (az + g.seat.z * 1.6) / 2.6, fx = Math.sin(g.seat.yaw), fz = -Math.cos(g.seat.yaw), y = I.floors[0].y0 + 0.95, R = [[2.1, 0], [1.9, 0.6], [1.9, -0.6], [1.6, 1.1], [1.6, -1.1], [1.4, 0], [1.1, 0.9], [1.1, -0.9]]; A.shot(mx, y, mz, 900, (far > 1.05 ? R.map(([d, o]) => [d * far, o * far]) : []).concat(R).map(([d, o]) => [fx * d - fz * o, 0.55, fz * d + fx * o]), [mx, y + 0.02, mz], 56); };
    return {
      kind: 'talk', id: g.who,
      step(dt, input) {
        const fast = input.pressed('action'), stop = input.pressed('use');
        if (p === 'go') { if (go(dt, st) || (k += dt) > 7) { p = 'sit'; k = 0; cam(); } return false; }
        st.speed = 0; if (p === 'sit') { k += dt; if (k > 0.5) p = 'say'; return false; }
        if (i < 0) { cam(); A.tip({ keys: [A.F()], text: 'להמשיך', small: true }); }
        left -= dt;
        if (left <= 0 || (fast && left < 99)) { i++; if (i < L.length && !stop) { left = line(L[i][0], L[i][1]) + 0.35; return false; } }
        if (i < L.length && !stop) return false;
        call('ui', 'subtitle', null, ''); line(null, '', 0.1); A.unshot(); A.tip(null);
        if (s && i >= L.length) { told.push(s.id); A.pantry.cheer(1); A.ctx.emit('home:story', { id: s.id, who: g.who }); }
        g.told = true; t = 0; return true;
      },
      frame(dt, w) { if (mine && p !== 'go') { w.seated = true; w.x = mine.x; w.z = mine.z; w.yaw = mine.yaw; w.seatH = 0.46; w.speed = 0; } const h = A.world(g.seat.x, I.floors[0].y0 + 1.18, g.seat.z); call('player', 'lookAt', h[0], h[1], h[2]); },
      stop() { call('player', 'lookAt', null); call('ui', 'subtitle', null, ''); A.unshot(); },
      end() { call('player', 'lookAt', null); },
    };
  }
  /** מגישים את המנה שבידיים. h — { what, good } */
  function serve(g, h) {
    const c = room.spots.find((q) => q.k === 'coffee' && !q.f); if (tray) { tray.dispose(); tray = null; }
    tray = D.dish(h.what); const at = c ? [c.x, c.y + c.h + 0.004, c.z] : [g.seat.x + Math.sin(g.seat.yaw) * 0.42, I.floors[0].y0 + 0.5, g.seat.z - Math.cos(g.seat.yaw) * 0.42]; if (!c) tray.group.scale.setScalar(0.8); tray.group.position.set(...at); room.floors[0].add(tray.group); tray.k = 1;
    line(g.who, THANKS[g.who] || 'תודה!'); A.pantry.cheer(2); g.fed = true; t = 0; A.ctx.emit('home:serve', { who: g.who, what: h.what });
  }

  // ---------- שיחת טלפון ----------
  function ringNow(id) { const c = CALLS.find((q) => (id ? q.id === id : !told.includes(q.id) && fits(q, facts()))); if (!c || ring || ph) return false; ring = { c, t: 0, beep: 0 }; last = A.nowH(); return true; }
  function answer() {
    const c = ring.c; ring = null; call('player', 'setAction', 'phone'); let i = -1, left = 0.5;
    return {
      kind: 'phone', id: c.who,
      step(dt, input) {
        W.st.speed = 0; left -= dt; const stop = input.pressed('use'); if (i < 0) A.tip({ keys: [A.F()], text: 'להמשיך', small: true });
        if ((left <= 0 || (input.pressed('action') && i >= 0)) && !stop) { i++; if (i < c.L.length) { const [w, x] = c.L[i], s = lineSec(x); call('ui', 'subtitle', w, x, s * 1000 + 250); call('player', 'speak', w === 'yosef' ? x : '', s); left = s + 0.3; } }
        if (i < c.L.length && !stop) return false;
        call('ui', 'subtitle', null, ''); call('player', 'speak', ''); call('player', 'setAction', null); A.tip(null); told.push(c.id); if (c.gift) { A.pantry.add(c.gift, 2); A.say('חלה טרייה מחכה במזווה', 'home', 2600); } return true;
      },
      frame() {}, stop() { call('player', 'setAction', null); call('ui', 'subtitle', null, ''); },
    };
  }

  return {
    enter(i, w, r) { I = i; W = w; room = r; inT = 0; ring = null; },
    leave() { gone(); ring = null; I = W = room = null; },
    /** בכל צעד בפנים. busy — יוסף באמצע פעולה */
    step(dt, busy) {
      if ((chkT -= dt) <= 0) { chkT = 0.5; act = !!call('missions', 'active'); }
      if (act) { if (G.length || ph) gone(); ring = null; return; }
      t += dt; if (!busy) inT += dt;
      if (ring) { ring.t += dt; if ((ring.beep -= dt) <= 0) { ring.beep = 2.2; sfx('phoneRing', 0.4); } if (ring.t > 16) ring = null; }
      if (!ph && !ring && !busy && inT > 7) {
        inT = -25; const tod = A.clock().tod;
        if (homeReady() && tod >= 8 && tod < 22 && room.stage() !== 'lit' && A.nowH() - last >= EVERY) {
          const c = facts(), K = known().filter((w) => storyFor(w, c)), n = told.length;
          if (n % 3 === 2 && ringNow()) return;
          if (K.length) { const a = K[(n * 7) % K.length], q = PAIRS.find((p) => p.includes(a) && p.every((x) => known().includes(x))); invite(q && n % 2 ? [a, q.find((x) => x !== a)] : a); } else ringNow();
        }
      }
      if (ph === 'knock') { if (t % 3.2 < dt) { sfx('step', 0.9); setTimeout(() => sfx('step', 0.9), 190); setTimeout(() => sfx('step', 0.9), 380); } if (t > 45) { A.say(`${NAMES[G[0].who]} דפק והלך. אפשר להזמין אותו מלוח הבית`, 'home', 3000); G = []; ph = ''; } }
      doorK += ((ph === 'come' && t < 3.4) || (ph === 'leave' && G.some((g) => g.o.z > I.entry.z - 1.6)) ? 1 - doorK : -doorK) * Math.min(1, dt * 5);
      if (ph === 'come' || ph === 'leave') {
        let all = true;
        for (const g of [...G]) { if (g.wait > 0) { g.wait -= dt; all = false; continue; } if (g.state === 'sit') continue; if (g.go(dt, g.o)) { if (ph === 'leave') { call('npc', 'follow', g.id, null); call('npc', 'despawn', g.id); G.splice(G.indexOf(g), 1); continue; } g.state = 'sit'; g.o = { x: g.seat.x, z: g.seat.z, yaw: g.seat.yaw, speed: 0 }; } else all = false; }
        if (ph === 'leave' && !G.length) gone(); else if (ph === 'come' && all) { ph = 'sit'; t = 0; }
      }
      if (ph === 'sit') { if (tray && t < 14 && !busy) { tray.k = Math.max(0, 1 - t / 13); tray.left(tray.k); } if (!busy && t > (G.some((g) => !g.told) ? 90 : 30)) leaveAll(); }
      if (G.length && G[0].o && (chkT > 0.45)) { const s = W.st, w = A.world(s.x, s.h + 1.5, s.z); for (const g of G) call('npc', 'lookAt', g.id, w[0], w[1], w[2]); }
    },
    door: () => doorK,
    /** מה אפשר לעשות עכשיו: { act, label, d } | null. held — מנה בידיים */
    near(held) {
      const s = W.st; if (s.f) return ring ? { act: 'phone', label: `לענות — ${CALLER[ring.c.who]}`, d: 0.7 } : null;
      if (ph === 'knock') { const d = Math.hypot(s.x - I.entry.x, s.z - I.entry.z); if (d < 2) return { act: 'open', label: `לפתוח — ${G.map((g) => NAMES[g.who]).join(' ו')}`, d: d * 0.2 }; }
      if (ph === 'sit') { let b = null, bd = 1.9; for (const g of G) { const d = Math.hypot(s.x - g.seat.st[0], s.z - g.seat.st[1]); if (d < bd) { bd = d; b = g; } } if (b) return held ? { act: 'serve', g: b, label: `להגיש ל${NAMES[b.who]}`, d: bd * 0.3 } : b.told ? null : { act: 'talk', g: b, label: `לשבת עם ${NAMES[b.who]}`, d: bd * 0.3 }; }
      return ring ? { act: 'phone', label: `לענות — ${CALLER[ring.c.who]}`, d: 0.7 } : null;
    },
    /** הודעה קבועה: דופקים בדלת / הטלפון מצלצל */
    call: () => (ph === 'knock' ? `דופקים בדלת! ${G.map((g) => NAMES[g.who]).join(' ו')} בחוץ` : ring ? `הטלפון מצלצל — ${CALLER[ring.c.who]}` : ''),
    openUp, greet, talk, serve, answer, invite, ringNow, leaveAll,
    friends: () => (homeReady() || done('m02') ? known() : []), name: (w) => NAMES[w], hasStory: (w) => !!storyFor(w),
    usedSeat: (x, z) => G.some((g) => g.seat && Math.hypot(g.seat.x - x, g.seat.z - z) < 0.75),
    save: () => ({ told: told.slice(), last: last > -1e8 ? last : null }),
    load(s) { told = Array.isArray(s && s.told) ? s.told.filter((x) => typeof x === 'string').slice(0, 200) : []; last = s && Number.isFinite(s.last) ? s.last : -1e9; },
    info: () => ({ ph, who: G.map((g) => g.who), states: G.map((g) => g.state), ring: ring ? ring.c.id : null, told: told.length, seats: I ? seats().length : 0 }),
  };
}
