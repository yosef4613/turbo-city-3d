// אירועים קטנים ליד השחקן (r8-life; מהמשחק הישן: 074x3_events — אדם נפל/בורח/אש, 074x_citysvc — שירותי העיר).
// אחד בכל פעם, רווח של כמה דקות, אף פעם לא במשימה / מבוקש / בתוך מבנה, ותמיד על המדרכה או במקום חניה — הכביש פתוח.
// כל אירוע הוא תסריט (generator, scenes.js): yield על ההמתנה הבאה. מי שלא עוצר — האירוע נגמר לבד (עובר אורח עוזר) ובלי עונש.
import { F, HELD, POSE } from './cast.js';

const PLACE = 'life-event', MARK = 'life:event';
const hyp = Math.hypot;

export function createEvents({ ctx, call, cast, roads, scenes, lines, stat }) {
  let cur = null, gap = 95, last = [], seed = 11, tick = 0, placeKey = '', placeDef = null, bag = [], n = 0, choiceId = null, onChoice = null, why = '';
  const rnd = () => { seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 13), 0x297a2d39); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const P = { x: 0, y: 0, z: 0, heading: 0, speed: 0 };
  const pos = () => { const o = call('player', 'positionInto', P); if (!o) { const p = call('player', 'position'); if (p) Object.assign(P, p); } return P; };
  const foot = () => call('player', 'mode') === 'foot';
  const nis = (v) => '₪' + new Intl.NumberFormat('he-IL').format(v);

  // ---------- מתי מותר ----------
  function indoors() {
    const H = ctx.api('home'); if (H && H.inside && H.inside()) return true;
    const G = call('growth', 'interior'); if (G && G.state && G.state() !== 'out') return true;
    const C = ctx.api('city'); for (const k of ['mall', 'inside', 'rooms', 'terminal']) { const m = C && typeof C[k] === 'function' ? C[k]() : null; if (m && m.inside && m.inside()) return true; }
    return !!call('player', 'platform');
  }
  function busy() {
    if (call('missions', 'active')) return 'mission';
    if ((call('police', 'wanted') || 0) > 0) return 'police';
    if (call('player', 'cutNow') || call('player', 'crewed')) return 'scene';
    if (indoors()) return 'inside';
    return '';
  }

  // ---------- איפה: מדרכה 55–120 מ' מהשחקן, לא מול העיניים מקרוב, עם מקומות חניה פנויים אם צריך ----------
  function bayRun(sw, want) { // מקומות חניה רצופים ליד המדרכה הזאת
    const all = ctx.api('city').parkedSlots(), q = roads.edge(sw.ei); if (!q) return null;
    // רכב אמיתי עומד במקום (של השחקן, או של מישהו אחר) — המקום תפוס, גם אם הוא לא שייך לתפאורה
    const real = (call('vehicles', 'list') || []).filter((v) => Math.abs(v.speed) < 1 && (v.x - sw.x) ** 2 + (v.z - sw.z) ** 2 < 1600), taken = (s) => real.some((v) => (v.x - s.x) ** 2 + (v.z - s.z) ** 2 < 16);
    const L = all.filter((s) => s.bay === q.e.id && !s.vid && !s.held && !s.tv && !taken(s) && (s.x - sw.x) ** 2 + (s.z - sw.z) ** 2 < 900 && Math.abs((s.x - sw.x) * sw.ox + (s.z - sw.z) * sw.oz) < sw.w / 2 + 2.4)
      .map((s) => ({ s, u: (s.x - sw.x) * sw.tx + (s.z - sw.z) * sw.tz })).sort((a, b) => a.u - b.u);
    let best = null;
    for (let i = 0; i + want <= L.length; i++) { let ok = true; for (let k = 1; k < want; k++) if (L[i + k].u - L[i + k - 1].u > 7.2) ok = false; const m = (L[i].u + L[i + want - 1].u) / 2; if (ok && (!best || Math.abs(m) < Math.abs(best.m))) best = { m, run: L.slice(i, i + want).map((x) => x.s) }; }
    return best;
  }
  function site(sc, near) {
    const p = pos(), W = ctx.api('world'), C = ctx.api('city'), PD = ctx.api('peds'), cam = ctx.api('render').camera(), dir = P.speed > 4 ? P.heading : null;
    const furn = C.pedNet && C.pedNet(), taken = furn && furn.furnitureAt;
    for (let k = 0; k < 26; k++) {
      const a = dir != null ? dir + (rnd() - 0.5) * 1.5 : rnd() * Math.PI * 2, d = near ? 12 + rnd() * 26 : (dir != null ? 80 : 52) + rnd() * 62;
      const sw = PD.sidewalk(p.x + Math.sin(a) * d, p.z - Math.cos(a) * d, 26); if (!sw) continue;
      const len = sc.len || 9;
      if (sw.w < (sc.w || 2.3) || sw.s < len + 6 || sw.s > sw.len - len - 6) continue;
      let q = sw;
      let run = null;
      if (sc.bays) { const b = bayRun(sw, sc.bays); if (!b) continue; run = b.run; const m = PD.along(sw.lane, sw.s + b.m * 1); if (!m) continue; q = PD.sidewalk(m.x, m.z, 4); if (!q || q.lane !== sw.lane || q.s < 8 || q.s > q.len - 8) continue; }
      const dd = hyp(q.x - p.x, q.z - p.z); if (dd < (near ? 6 : 42) || dd > 150) continue;
      if (!near && cam) { cam.getWorldDirection(V3); const f = ((q.x - cam.position.x) * V3.x + (q.z - cam.position.z) * V3.z) / (hyp(q.x - cam.position.x, q.z - cam.position.z) * (hyp(V3.x, V3.z) || 1)); if (f > 0.55 && dd < 68) continue; }
      if (Math.abs((W.heightAt(q.x, q.z) || 0) - P.y) > 14) continue;
      if ((W.data().poi || []).some((o) => (o.x - q.x) ** 2 + (o.z - q.z) ** 2 < 400)) continue;
      if ((call('ui', 'markers') || []).some((o) => (o.x - q.x) ** 2 + (o.z - q.z) ** 2 < 900)) continue;
      if (PD.crossings(q.x, q.z, 11).length) continue;
      // השיפוע לאורך: לא במדרון תלול
      const A = PD.along(q.lane, q.s - 6), B = PD.along(q.lane, q.s + 6); if (!A || !B || Math.abs(A.y - B.y) > 0.8) continue;
      const S = { ...q, run, at: (u, v = 0) => { const t = PD.along(q.lane, q.s + u, v); return { x: t.x, z: t.z, y: t.y }; }, yawAlong: Math.atan2(q.tx, q.tz), yawOut: Math.atan2(q.ox, q.oz), yawRoad: Math.atan2(-q.ox, -q.oz) };
      S.free = (u, v, r = 0.35) => { const t = S.at(u, v); return !(taken && taken(t.x, t.z, r)) && !solid(C, t.x, t.z, r); };
      /** המקום הפנוי הקרוב ל-(u, v), לאורך המדרכה */
      S.spot = (u, v, r = 0.35) => { for (const e of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, 3, -3]) if (S.free(u + e, v, r)) return { ...S.at(u + e, v), u: u + e, v }; return { ...S.at(u, 0), u, v: 0 }; };
      if (sc.check && !sc.check(S)) continue;
      return S;
    }
    return null;
  }
  const V3 = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }, setFromMatrixColumn(m, i) { const e = m.elements, k = i * 4; return this.set(e[k], e[k + 1], e[k + 2]); }, negate() { this.x = -this.x; this.y = -this.y; this.z = -this.z; return this; }, normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; this.x /= l; this.y /= l; this.z /= l; return this; } };
  function solid(C, x, z, r) {
    for (const b of C.polysNear ? C.polysNear(x, z, r) : []) { const R = b.ring; let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if (R[i][1] > z !== R[j][1] > z && x < ((R[j][0] - R[i][0]) * (z - R[i][1])) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; if (c) return true; }
    return false;
  }

  // ---------- ההנחיה (F) ----------
  function place(d) {
    const key = d ? `${d.name}|${d.sub || ''}|${Math.round(d.x * 2)}|${Math.round(d.z * 2)}` : '';
    if (key === placeKey) return; placeKey = key; placeDef = d;
    if (!d) { call('ui', 'removePlace', PLACE); return; }
    call('ui', 'addPlace', { id: PLACE, name: d.name, sub: d.sub, x: d.x, z: d.z, r: d.r || 2.6, when: () => d.car || foot(), open: () => { d.run(); return true; } });
  }

  // ---------- הכלים של הסצנות ----------
  function kit(sc, S) {
    const K = {
      S, sc, rnd, pos, foot, cast, F, POSE, HELD, roads, call, t: 0, joined: false, center: { x: S.x, z: S.z },
      api: (id) => ctx.api(id),
      actor(o) { const a = cast.add({ seed: 1 + Math.floor(rnd() * 9000), ...o }); bag.push(() => cast.remove(a)); return a; },
      mesh(m, x, y, z, h = 0) { if (x != null) { m.position.set(x, y, z); m.rotation.y = -h; } call('render', 'add', m); const off = () => { call('render', 'remove', m); if (m.parent) m.parent.remove(m); m.geometry.dispose(); }; bag.push(off); m.userData.off = () => { const i = bag.indexOf(off); if (i >= 0) bag.splice(i, 1); off(); }; return m; },
      car(type, p, color, livery) {
        const vid = ctx.api('vehicles').spawn(type, { x: p.x, z: p.z, heading: p.h }, { driver: 'none', color, livery }); if (!vid) return null;
        call('vehicles', 'setLocked', vid, true); bag.push(() => { if (vid !== call('player', 'vehicle')) call('vehicles', 'despawn', vid); }); return vid;
      },
      ground: cast.ground,
      // המתנות
      wait: (t) => (dt) => ((t -= dt) <= 0 ? 'ok' : null),
      until: (fn, max = 60) => (dt) => (fn(dt) ? 'ok' : (max -= dt) <= 0 ? 'late' : null),
      all: (L) => (dt) => { for (let i = L.length - 1; i >= 0; i--) if (L[i](dt)) L.splice(i, 1); return L.length ? null : 'ok'; },
      walk: (a, pts, v, pose) => { cast.walk(a, pts, v); if (pose != null) a.pose = pose; let t = 0; for (let i = 0, x = a.x, z = a.z; i < pts.length; i++) { t += hyp(pts[i][0] - x, pts[i][1] - z) / a.v; x = pts[i][0]; z = pts[i][1]; } t = t * 1.6 + 3; return (dt) => { if (!a.path) return 'ok'; if ((t -= dt) <= 0) { const q = pts[pts.length - 1]; cast.stop(a); a.x = q[0]; a.z = q[1]; return 'ok'; } return null; }; },
      drive: (d, max = 60) => (dt) => (d.step(dt) ? 'ok' : (max -= dt) <= 0 ? 'late' : null),
      /** הנחיה "F — name" ליד נקודה, עד שלוחצים ('yes'), עד שהולכים ('left'), או עד max שנ' ('late') */
      ask(o) {
        let done = null, t = o.max || 100;
        const at = typeof o.at === 'function' ? o.at : () => o.at;
        return (dt) => {
          if (done) { place(null); return done; }
          if (o.quit) { const q = o.quit(dt); if (q) { place(null); return q; } }
          const p = pos(), q = at(), d = hyp(p.x - q.x, p.z - q.z);
          if (d > (o.far || 150)) { place(null); return 'left'; }
          // מי שכאן ומטפל — לא נגמר לו הזמן
          if (!(K.joined && d < 40) && (t -= dt) <= 0) { place(null); return 'late'; }
          place({ name: o.name, sub: o.sub, x: q.x, z: q.z, r: o.r, car: o.car, run: () => { done = 'yes'; if (!K.joined) { K.joined = true; ctx.emit('life:join', { id: sc.id }); } } });
          return null;
        };
      },
      /** שאלה עם תשובות: [[id, תווית]…] */
      choose(q, L) { let got = null; choiceId = 'life:' + sc.id + ':' + n + ':' + (K.qn = (K.qn || 0) + 1); onChoice = (c) => { got = c || L[0][0]; }; call('ui', 'choice', choiceId, q, L.map(([id, label]) => ({ id, label }))); return () => got; },
      say(id, vars) { let t = lines[id]; if (!t) return; let who = t.who, s = t.text; if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]); call('ui', 'subtitle', who, s, Math.max(2600, s.length * 85)); },
      toast: (t, icon = 'person', kind = 'info', ms = 5600) => call('ui', 'toast', t, { icon, kind, ms }),
      /** יוסף עושה פעולה sec שניות מול נקודה: תנוחה, ומבט לשם */
      act: (kind, sec, look, opt) => { let t = 0; const st = pos(); call('player', 'setControlEnabled', false); K.locked = true; const h = look ? Math.atan2(look.x - st.x, -(look.z - st.z)) : st.heading; if (opt && opt.stand) call('player', 'guide', { x: opt.stand.x, z: opt.stand.z, heading: h }); else if (look) call('player', 'guide', { heading: h }); if (kind === 'phone') call('player', 'phoneCall', sec); else call('player', 'setAction', kind, opt && opt.prop !== undefined ? { prop: opt.prop } : {}); return (dt) => { if ((t += dt) < sec) return null; K.free(opt && opt.keep); return 'ok'; }; },
      free(keep) { if (K.locked) { K.locked = false; call('player', 'setControlEnabled', true); } if (!keep) call('player', 'setAction', null, { prop: null }); },
      carry(prop, kind = 'carryHeavy') { K.held = prop; call('player', 'setAction', kind, { prop }); },
      drop() { if (K.held) { call('player', 'setAction', null, { prop: null }); K.held.geometry.dispose(); K.held = null; } },
      sfx: (id, o) => call('audio', 'play', id, o),
      /** סוף טוב: תודה, כסף או נקודות */
      thanks(text, money = 0) {
        const pts = sc.points || 1; stat.points += pts; stat.helped++; stat.by[sc.id] = (stat.by[sc.id] || 0) + 1; K.result = 'helped';
        if (money > 0) call('economy', 'add', money, 'life:' + sc.id);
        K.toast(`${text} · ${money > 0 ? nis(money) + '+ · ' : ''}${pts} נקודות חסד (סך הכול ${stat.points})`, 'person', 'ok', 6500);
      },
      hold(slots) { for (const s of slots) if (!call('city', 'parkedHold', s, true)) return false; bag.push(() => { for (const s of slots) call('city', 'parkedHold', s, false); }); return true; },
      /** מקום תפוס על המדרכה — הולכי הרגל עוקפים */
      block(L) { call('peds', 'setBlocks', L); if (!K.blocked) { K.blocked = true; bag.push(() => call('peds', 'setBlocks', [])); } },
      onEnd: (fn) => bag.push(fn),
      mark(label, q = S) { call('ui', 'setMarker', MARK, { x: q.x, z: q.z, kind: 'item', icon: 'person', label, color: '#5fc7a0' }); if (!K.marked) { K.marked = true; bag.push(() => call('ui', 'removeMarker', MARK)); } },
      unmark() { call('ui', 'removeMarker', MARK); },
    };
    return K;
  }

  // ---------- מחזור החיים ----------
  function start(id, near) {
    if (cur) end('replaced');
    const sc = scenes.find((s) => s.id === id); if (!sc) return false;
    const S = site(sc, near); if (!S) { why = 'site:' + id; return false; }
    const K = kit(sc, S); n++;
    let it; try { it = sc.run(K); } catch (e) { ctx.warn('אירוע ברחוב: ' + e.message); clean(); return false; }
    cur = { sc, K, it, wait: null, told: false, t: 0, quiet: 0 };
    ctx.emit('life:event', { id, x: S.x, z: S.z, state: 'start' });
    next(undefined);
    return !!cur;
  }
  function next(v) {
    try { const r = cur.it.next(v); if (r.done) end(cur.K.result || 'over'); else cur.wait = r.value; } catch (e) { ctx.warn('אירוע ברחוב ' + cur.sc.id + ': ' + (e && (ctx.test ? e.stack : e.message))); end('error'); }
  }
  function clean() { while (bag.length) { const f = bag.pop(); try { f(); } catch { /* */ } } }
  function end(result) {
    const c = cur; if (!c) return; cur = null;
    place(null); c.K.drop(); c.K.free(); clean();
    if (choiceId) { const k = choiceId; choiceId = null; onChoice = null; call('ui', 'closeChoice', k); }
    last.push(c.sc.id); if (last.length > 5) last.shift();
    gap = 190 + rnd() * 150; stat.last = result;
    ctx.emit('life:event', { id: c.sc.id, x: c.K.S.x, z: c.K.S.z, state: 'end', result });
  }
  ctx.on('ui:choice', (e) => { if (e && choiceId && e.id === choiceId) { choiceId = null; const f = onChoice; onChoice = null; if (f) f(e.choice); } });

  function choose() {
    const h = ctx.clock.tod, L = scenes.filter((s) => !last.includes(s.id) && (!s.hours || (h >= s.hours[0] && h < s.hours[1])) && (!s.when || s.when(call)));
    return L.length ? L[Math.floor(rnd() * L.length)].id : null;
  }
  return {
    start, end, site, away: indoors, solid: (x, z, r) => solid(ctx.api('city'), x, z, r),
    init: () => {},
    update(dt) {
      if (cur) {
        const p = pos(), c = cur; c.t += dt; c.K.t = c.t;
        const d = hyp(c.K.center.x - p.x, c.K.center.z - p.z), b = busy();
        // משימה התחילה, משטרה, נכנסו לבניין, או שנסעו הלאה: האירוע מתפזר בשקט (מיד כשלא רואים אותו)
        if (d > 260 || (b && (b !== 'scene' || !c.K.joined) && (d > 60 || b === 'inside' || (c.quiet += dt) > 1.5))) { end('left'); return; }
        if (!c.told && d < (P.speed > 6 ? 75 : 48) && !b) { c.told = true; if (c.sc.hail) c.K.toast(foot() ? c.sc.hail : c.sc.hail + '. אפשר לעצור, לצאת (E) ולעזור', c.sc.icon || 'person', 'info', 5200); c.K.mark(c.sc.name); }
        if (b === 'mission' || b === 'police') { place(null); return; }
        const r = c.wait ? c.wait(dt) : 'ok'; if (!cur) return;
        if (r) next(r);
        return;
      }
      if (++tick % 15) return;
      why = busy(); if (why) return;
      const h = ctx.clock.tod; if (h < 6.6 || h > 22.6) { why = 'night'; return; }
      if (call('core', 'mode') && call('core', 'mode') !== 'play') return;
      gap -= dt * 15; if (gap > 0) return;
      const id = choose(); if (!id || !start(id)) gap = 9; // אין כאן מקום טוב — מנסים שוב עוד מעט
    },
    frame() { if (cur && cur.K.frame) cur.K.frame(); },
    info: () => ({ id: cur ? cur.sc.id : null, gap: Math.round(gap), why, last: last.slice(), prompt: placeDef ? { name: placeDef.name, x: placeDef.x, z: placeDef.z, r: placeDef.r || 2.6 } : null, choice: choiceId, at: cur ? { x: cur.K.S.x, z: cur.K.S.z } : null, joined: !!(cur && cur.K.joined), t: cur ? cur.t : 0, stage: cur ? cur.K.stage || '' : '' }),
    setGap(g) { gap = g; },
    save: () => ({ gap: Math.round(gap), last: last.slice(), seed }),
    load(s) { if (cur) end('load'); gap = 95; last = []; if (s) { if (Number.isFinite(s.gap)) gap = Math.max(40, Math.min(400, s.gap)); if (Array.isArray(s.last)) last = s.last.slice(-5); if (Number.isFinite(s.seed)) seed = s.seed >>> 0; } },
    dispose() { if (cur) end('dispose'); },
  };
}
