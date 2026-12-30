// people — אנשים מהעיר שקשורים לשלב (מוכר, לקוח, מרדכי ליד הניידת): עומדים במקום, מסתכלים, מנופפים כשמתקרבים, ומדברים.
//   "people": [{ "id": "spice", "look": "merchant", "char": "client", "near": "pickup"|"dropoff"|<מקום>, "side": 1, "along": 1.6, "wave": true }]
// char — מי משמיע את השורות שלו (כשהוא מדבר, הידיים זזות). גברים, בחורים וילדים בלבד. look: שם של דמות סיפור, או מהרשימה כאן.
import { addFx, removeFx } from '../jobs/fx.js';
import { look as baseLook, sidewalk, mulberry } from '../jobs/taxi.js';
import { npcOf, D, headingOf } from './ch1_kit.js';

const LIVE = new Map(); // id → { char, x, z, wave, near, talk }
let fx = null;
export const LOOKS = {
  merchant: { height: 1.72, age: 55, build: { width: 1.14, belly: 0.65 }, skin: '#b98058', hair: { style: 'short', color: '#4a4038' }, beard: { style: 'short', color: '#77695c' }, outfit: { top: 'vest', shirt: '#e8dcc0', main: '#8a3f24', trousers: '#4a4038', trim: '#d9a441' }, accessories: ['kippah'], anim: { posture: 0.15, energy: 0.8, gesture: 'lively' } },
  shopkeeper: { height: 1.76, age: 38, build: { width: 1.02, belly: 0.25 }, skin: '#c99673', hair: { style: 'short', color: '#241c16' }, beard: { style: 'short', color: '#241c16' }, outfit: { top: 'vest', shirt: '#f4f1e8', main: '#2f6b4a', trousers: '#2b2e35', trim: '#f2c14e' }, accessories: ['kippah', 'watch'], anim: { posture: 0, energy: 0.9, gesture: 'eager' } },
  medic: { height: 1.8, age: 30, build: { width: 1.0 }, skin: '#cf9f80', hair: { style: 'short', color: '#2e241d' }, outfit: { top: 'vest', shirt: '#ffffff', main: '#d9531e', trousers: '#2a2f3a', trim: '#f2f2f2' }, accessories: ['kippah', 'radio'], anim: { posture: 0, energy: 0.8, gesture: 'firm' } },
};
export function lookOf(E, name, id) {
  const N = npcOf(E);
  if (LOOKS[name]) return LOOKS[name];
  const own = N && N.lookOf && N.lookOf(name);
  return own || baseLook(name || 'father', mulberry(((id || 'p').length * 7919 + (id || 'p').charCodeAt(0)) >>> 0));
}

// נקודה על המדרכה ליד מקום. along — מטרים לאורך הרחוב, side — הצד של הכביש
export function curbNear(E, spec, side = 1, along = 0) {
  const q = E.place(spec, 'road');
  const net = E.env().net;
  const r = q && net.count ? net.nearest(q.x, q.z, { maxDist: 70, filter: (e) => !e.bridge && e.cls !== 'highway' }) || q : q;
  if (!r) return null;
  const h = r.heading || 0;
  const r2 = along ? { ...r, x: r.x + Math.sin(h) * along, z: r.z - Math.cos(h) * along } : r;
  const s = sidewalk(E, r2, side);
  return s ? { x: s.x, z: s.z, heading: s.heading, road: r2 } : null;
}

const missionId = (E) => { try { return (E.api('missions').active() || {}).id || ''; } catch { return ''; } };
export function addPerson(E, p, at) {
  const N = npcOf(E);
  if (!N || !at) return false;
  if (!N.get(p.id)) { if (!N.spawn(p.id, { x: at.x, z: at.z, heading: at.heading || 0, look: lookOf(E, p.look, p.id) })) return false; }
  LIVE.set(p.id, { char: p.char || null, x: at.x, z: at.z, wave: !!p.wave, near: false, talk: false, E, mission: missionId(E), look: lookOf(E, p.look, p.id), h: at.heading || 0, gone: false });
  if (!fx) {
    let t = 0;
    fx = addFx({
      frame(dt) {
        if ((t += dt) < 0.15) return;
        t = 0;
        for (const [id, o] of [...LIVE]) {
          const M = npcOf(o.E), g = M && M.get(id), pos = o.E.pos();
          if (g) o.gone = false;
          else if (o.gone && missionId(o.E) === o.mission) { if (D(pos, o) < 200) M.spawn(id, { x: o.x, z: o.z, heading: o.h, look: o.look }); continue; } // חזרו באותה משימה — הוא שם (זאב ליד הגרר ב-m04)
          else { LIVE.delete(id); continue; }
          const d = D(pos, g);
          if (d > 220) { o.x = g.x; o.z = g.z; o.h = g.heading || 0; o.gone = !!o.mission; o.near = o.talk = false; M.despawn(id); if (!o.gone) LIVE.delete(id); continue; }
          if (g.rider) continue;
          if (d < 45) M.lookAt(id, pos.x, null, pos.z);
          const near = o.wave && d < 45 && d > 6;
          if (near !== o.near) { o.near = near; if (M.wave) M.wave(id, near); }
          const cur = o.E.speaking ? o.E.speaking() : null, on = !!(o.char && cur && cur.char === o.char && d < 40);
          if (on !== o.talk) { o.talk = on; M.talk(id, on); }
        }
        if (!LIVE.size) { removeFx(fx); fx = null; }
      },
    });
  }
  return true;
}
export function quiet(id) { const o = LIVE.get(id); if (o) o.wave = false; }
export function dropPerson(E, id) { LIVE.delete(id); const N = npcOf(E); if (N && N.get(id)) N.despawn(id); }

const place = (M, s, E, p) => (p.near === 'pickup' ? s.pickup : p.near === 'dropoff' ? s.dropoff : p.near || p.at || s.poi || s.at);
export const HOOKS = {
  '*': {
    enter(M, s, st, E) { if (s.people) st.ppl = { t: 1, up: new Set() }; },
    tick(M, s, st, E, dt) {
      const P = st.ppl;
      if (!P || (P.t += dt) < 0.5) return null;
      P.t = 0;
      for (const p of s.people) {
        if (P.up.has(p.id)) continue;
        const at = p.x != null ? { x: p.x, z: p.z, heading: p.h || 0 } : curbNear(E, place(M, s, E, p), p.side || 1, p.along || 0);
        if (!at) { P.up.add(p.id); continue; }
        const me = E.pos();
        if (D(me, at) > 170) continue;
        P.up.add(p.id);
        addPerson(E, p, { ...at, heading: at.heading != null ? at.heading : headingOf(me.x - at.x, me.z - at.z) });
      }
      return null;
    },
  },
};
