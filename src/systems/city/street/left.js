// (r8-bikes) כלים שהשחקן לקח ברחוב (חונים, מהמתקן, או מהתנועה) וירד מהם: נשארים איפה שעזב, באותו צבע ובאותה לוחית, גם אחרי שמירה
// וטעינה; והמקום שממנו נלקחו נשאר ריק כל עוד הכלי קיים. עד KEEP כלים — הישן ביותר מתפנה, ורק כשהוא רחוק (ואז המקום שלו מתמלא).
// (r8-tuning) גם רכב שבבעלותך נשאר, עם החלקים מהמוסך.
// הרכב האחרון (או זה שנוהגים בו) נשמר אצל player; כאן נשמר רק מאיפה הוא נלקח. סירות — boats/moored.js. רכבי משימה — לא כאן.
const KEEP = 8, FAR = 260;

// find(kind, x, z) → { free(), hold(vid) } | null — המקום שממנו נלקח ('car' — parked.js, 'bike' — bikeracks.js)
export function createLeft(ctx, find) {
  let L = [], pend = null; // L: { vid, from: [kind, x, z] | null }
  const V = () => ctx.api('vehicles'), P = () => ctx.api('player'), E = () => ctx.api('economy');
  const mine = () => { const p = P(); return p && p.savedVehicle ? p.savedVehicle() : null; };
  function add(vid, from = null) { if (vid && !L.some((e) => e.vid === vid)) L.push({ vid, from }); }
  function apply() {
    const D = pend, v = V(), last = P().lastVehicle ? P().lastVehicle() : null;
    pend = null;
    for (const e of L) { if (e.vid !== last && v.get(e.vid)) v.despawn(e.vid); const f = e.from && find(...e.from); if (f) f.free(); }
    L = [];
    for (const q of D) {
      let vid = null;
      const s = q.v, from = Array.isArray(q.from) ? q.from : null;
      if (q.mine) vid = last;
      else if (s && typeof s.type === 'string' && Number.isFinite(s.x) && Number.isFinite(s.z)) {
        const p = P().position();
        for (const u of v.list()) if (u.driver === 'ai' && (u.x - s.x) ** 2 + (u.z - s.z) ** 2 < 25) v.despawn(u.id); // רכב תנועה שעומד בדיוק שם
        if (!v.list().some((u) => (u.x - s.x) ** 2 + (u.z - s.z) ** 2 < 1) && (p.x - s.x) ** 2 + (p.z - s.z) ** 2 > 1) {
          vid = v.spawn(s.type, { x: s.x, z: s.z, heading: Number(s.heading) || 0 }, { driver: 'none', color: s.color || undefined, livery: s.livery || undefined, plate: s.plate || undefined, custom: s.custom || undefined });
          if (vid && q.own && !E().adoptVehicle(q.own, vid)) { v.despawn(vid); vid = null; } // רכב שלך (economy): לא פעמיים
          if (vid && s.damage > 0 && v.setDamage) v.setDamage(vid, Math.min(0.85, s.damage));
        }
      }
      if (!vid) continue;
      add(vid, from);
      const f = from && find(...from); if (f) f.hold(vid);
    }
  }
  return {
    add,
    /** פעם ב-30 צעדים */
    step(pos) {
      if (pend) { apply(); return; }
      const v = V();
      for (let i = L.length - 1; i >= 0; i--) if (!v.get(L[i].vid)) L.splice(i, 1);
      if (L.length <= KEEP) return;
      const last = P().lastVehicle ? P().lastVehicle() : null;
      const i = L.findIndex((e) => { const g = v.get(e.vid); return e.vid !== last && g.driver === 'none' && (g.x - pos.x) ** 2 + (g.z - pos.z) ** 2 > FAR * FAR; });
      if (i >= 0) { v.despawn(L[i].vid); L.splice(i, 1); }
    },
    list: () => L.map((e) => ({ ...e })),
    save() {
      if (pend) return pend;
      const me = mine(), out = [];
      for (const e of L) { if (e.vid === me) { if (e.from) out.push({ mine: 1, from: e.from }); continue; } const s = V().saveState(e.vid); const own = s && E().ownedId ? E().ownedId(e.vid) : null; if (s) out.push({ v: s, from: e.from, ...(own ? { own } : null) }); }
      return out;
    },
    load(d) { pend = Array.isArray(d) ? d.slice(0, KEEP + 4) : []; },
  };
}
