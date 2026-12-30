// (r6-bikes; r8-bikes) מתקני האופניים ברחוב: בכל מתקן שני זוגות, כל אחד בצבע שלו (racks — רשומה לכל זוג). זוג במתקן הוא תפאורה (פריט ברשת התפאורה המשותפת) עד שלוקחים אותו — אז הפריט כבה
// ואופניים אמיתיים של vehicles נוצרים באותו מקום ובאותו צעד. כשהשחקן רחוק: המתקן מתמלא שוב, אלא אם האופניים שנלקחו ממנו עוד עומדים איפשהו בעולם (left.js שומר אותם שם, גם אחרי טעינה).
const REFILL = 150;                 // מ' — מעבר לטווח הציור של הריהוט (90 מ' לערך): לא רואים את ההתמלאות

export function createBikeRacks(racks, set, breakablesById) {
  let left = null;
  let taken = [];                    // { i, vid } — מתקנים ריקים
  const out = [];                    // אופניים שנלקחו ועדיין קיימים (גם אחרי שהמתקן התמלא)
  const G = 32, grid = new Map();
  racks.forEach((s, i) => { s.full = true; const k = Math.floor(s.x / G) * 4096 + Math.floor(s.z / G), l = grid.get(k); if (l) l.push(i); else grid.set(k, [i]); });
  const broken = (s) => { const b = breakablesById.get(s.id); return !!(b && b.broken); };
  const fill = (s, on) => { s.full = on; set.setOff(s.item, !on || broken(s)); };
  function near(x, z, r = 2) {
    let best = -1, bd = r * r;
    for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) {
      const l = grid.get(i * 4096 + j);
      if (l) for (const n of l) { const s = racks[n], d = (s.x - x) ** 2 + (s.z - z) ** 2; if (s.full && d < bd && !broken(s)) { bd = d; best = n; } }
    }
    return best < 0 ? null : { i: best, x: racks[best].x, z: racks[best].z, y: racks[best].y, heading: racks[best].heading, color: racks[best].color };
  }
  function take(V, i) {
    const s = racks[i];
    if (!s || !s.full || broken(s)) return null;
    const vid = V.spawn('bicycle', { x: s.x, z: s.z, y: s.y, heading: s.heading }, { driver: 'none', color: s.color });
    if (!vid) return null;
    fill(s, false); taken.push({ i, vid }); out.push(vid);
    if (left) left.add(vid, ['bike', s.x, s.z]);
    return vid;
  }
  // p — מקום השחקן; keep — הרכב האחרון שלו (לא נעלם)
  let asked = false, cur = 0;
  function step(V, p, keep) {
    if (!asked && V.ready) asked = V.ready('bicycle'); // הדגם שרוכבים עליו — מוכן מראש (Worker)
    // טעינת שמירה: האופניים של השחקן עומדים בדיוק במקום של זוג במתקן — המתקן ריק (לא שני זוגות זה בתוך זה)
    const k = keep ? V.get(keep) : null;
    if (k && k.type === 'bicycle' && k.driver === 'none') {
      const n = near(k.x, k.z, 1);
      if (n) { fill(racks[n.i], false); taken.push({ i: n.i, vid: keep }); if (!out.includes(keep)) out.push(keep); }
    }
    // המתקן נשבר — גם הזוג שבו. 60 זוגות בכל פעם (סיבוב מלא ב-4 שניות), והקרובים תמיד
    const chk = (s) => { if (s.full && broken(s)) set.setOff(s.item, true); };
    for (let n = 0; n < 60 && n < racks.length; n++) chk(racks[cur = (cur + 1) % racks.length]);
    for (let i = Math.floor((p.x - 40) / G); i <= Math.floor((p.x + 40) / G); i++) for (let j = Math.floor((p.z - 40) / G); j <= Math.floor((p.z + 40) / G); j++) { const l = grid.get(i * 4096 + j); if (l) for (const n of l) chk(racks[n]); }
    for (let n = out.length - 1; n >= 0; n--) {
      const vid = out[n], v = V.get(vid);
      if (!v) { out.splice(n, 1); continue; }
      if (v.driver !== 'none') continue;
      const d2 = (v.x - p.x) ** 2 + (v.z - p.z) ** 2;
      const t = taken.find((q) => q.vid === vid), atRack = t && (v.x - racks[t.i].x) ** 2 + (v.z - racks[t.i].z) ** 2 < 4;
      if (atRack && d2 > REFILL * REFILL) { V.despawn(vid); out.splice(n, 1); } // נשארו במתקן — חוזרים להיות תפאורה
    }
    taken = taken.filter((t) => {
      const s = racks[t.i];
      if ((s.x - p.x) ** 2 + (s.z - p.z) ** 2 < REFILL * REFILL) return true;
      const v = V.get(t.vid);
      if (v) return true; // האופניים שנלקחו מכאן עוד קיימים
      fill(s, true); return false;
    });
  }
  // המקום ב-(x, z), ל-left.js
  function spot(x, z) {
    const n = near(x, z, 0.3), i = n ? n.i : racks.findIndex((s) => Math.abs(s.x - x) < 0.3 && Math.abs(s.z - z) < 0.3);
    if (i < 0) return null;
    return { free() { taken = taken.filter((t) => t.i !== i); fill(racks[i], true); }, hold(vid) { fill(racks[i], false); taken = taken.filter((t) => t.i !== i); taken.push({ i, vid }); if (!out.includes(vid)) out.push(vid); } };
  }
  return { near, take, step, spot, setLeft(l) { left = l; }, list: () => racks.map((s, i) => ({ i, x: s.x, z: s.z, y: s.y, heading: s.heading, color: s.color, full: s.full && !broken(s) })) };
}
