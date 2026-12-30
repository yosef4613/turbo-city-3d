// איך הרכבות נשמעות (r7-trains): הרעם ונקישות הפסים, נשיפות הקיטור, מנוע הדיזל, בלימה, דלתות וצפירה — לשתי הרכבות הקרובות בלבד,
// דרך מנוע הצליל הקיים (audio.play / move / stop; הצלילים — audio/lib/rail_sfx.js). עשר פעמים בשנייה, בלי הקצאות.
const FAR = 190, VOICE = { urban: 'train', ic: 'train', steam: 'steam', cargo: 'diesel' };

export function createRailSound(R, freight) {
  const { ctx, trains } = R, A = () => { try { return ctx.api('audio'); } catch { return null; } };
  const S = trains.map((T) => ({ T, roll: null, voice: null, name: '', x: 0, y: 0, z: 0, d: 1e9, brk: 0, horn: 0, arg: { x: 0, y: 0, z: 0, ms: 0, volume: 0, loop: true }, arg2: { x: 0, y: 0, z: 0, ms: 0, volume: 0, loop: true } }));
  const F = freight ? { roll: null, voice: null, arg: { x: 0, y: 1, z: 0, ms: 0, volume: 0, loop: true }, arg2: { x: 0, y: 2, z: 0, ms: 0, volume: 0, loop: true } } : null, pl = {};
  let acc = 0;
  const one = (id, x, y, z, volume, d) => { const a = A(); if (a && a.play) a.play(id, { x, y, z, volume, d }); };
  const keep = (q, k, name, o) => { const a = A(); if (!a || !a.move) return; if (q[k] && a.move(q[k], o)) return; q[k] = a.play(name, o); };
  const drop = (q, k) => { if (q[k]) { const a = A(); if (a) a.stop(q[k]); q[k] = null; } };
  let quiet = false;
  function update(dt) {
    if ((acc += dt) < 0.1) return; const h = acc; acc = 0;
    const a = A(), P = ctx.api('player'); if (!a || !a.move || !P.positionInto) return; P.positionInto(pl);
    for (const q of S) { // הקרון הקרוב ביותר
      q.d = 1e9; if (q.T.near > 300 * 300 && !q.T.aboard) { continue; } for (const u of q.T.units) { const d = (u.x - pl.x) ** 2 + (u.z - pl.z) ** 2; if (d < q.d) { q.d = d; q.x = u.x; q.y = u.y; q.z = u.z; } } q.d = Math.sqrt(q.d);
    }
    let any = false; for (const q of S) if (q.d < FAR) any = true;
    if (!any && quiet) return; quiet = !any; // אף רכבת לא בטווח שמיעה, והכול כבר כבוי
    let n1 = null, n2 = null; for (const q of S) if (q.d < FAR) { if (!n1 || q.d < n1.d) { n2 = n1; n1 = q; } else if (!n2 || q.d < n2.d) n2 = q; }
    for (const q of S) {
      const T = q.T; if (q !== n1 && q !== n2) { drop(q, 'roll'); drop(q, 'voice'); continue; }
      const o = q.arg, v = T.v, inside = T.aboard ? 0.5 : 1; o.x = q.x; o.y = q.y; o.z = q.z; o.ms = v; o.volume = (v > 0.2 ? 0.85 : 0.18) * inside; keep(q, 'roll', 'train', o);
      const nm = VOICE[T.kind]; if (nm !== q.name) { drop(q, 'voice'); q.name = nm; }
      if (nm !== 'train') { const u = T.units[0], p = q.arg2; p.x = u.x; p.y = u.y + 2; p.z = u.z; p.ms = v; p.volume = 0.95 * inside; keep(q, 'voice', nm, p); }
      if (q.brk > 0) q.brk -= h; if (q.horn > 0) q.horn -= h;
      if (T.braking && v < 7 && v > 3 && q.brk <= 0) { q.brk = 18; one('trainBrake', q.x, q.y, q.z, T.kind === 'cargo' ? 1 : 0.75, 3.4); }
      if (v > 5 && T.kind === 'cargo' && q.d < 120 && q.horn <= 0) { q.horn = 45; const u = T.units[0]; one('dieselHorn', u.x, u.y + 3, u.z, 0.8, 1.6); }
      if (v > 4 && T.kind === 'steam' && q.d < 130 && q.horn <= 0) { q.horn = 38; const u = T.units[0]; one('steamWhistle', u.x, u.y + 3, u.z, 0.9, 1.3); }
    }
    if (F) { // רכבת המשא של הנמל
      const p = freight.head(), d = Math.hypot(p.x - pl.x, p.z - pl.z); if (d > FAR) { drop(F, 'roll'); drop(F, 'voice'); return; }
      const v = Math.abs(freight.T.v); for (const o of [F.arg, F.arg2]) { o.x = p.x; o.y = p.y + 1; o.z = p.z; o.ms = v; } F.arg.volume = v > 0.2 ? 0.7 : 0; F.arg2.volume = 0.7; keep(F, 'roll', 'train', F.arg); keep(F, 'voice', 'diesel', F.arg2);
    }
  }
  function doors(T, open) {
    if (T.near > 90 * 90 && !T.aboard) return; let u = T.units[T.units.length >> 1]; one(open ? 'trainOpen' : 'trainClose', u.x, u.y + 1.5, u.z, 0.8);
    if (!open && T.kind === 'steam') { u = T.units[0]; one('steamWhistle', u.x, u.y + 3, u.z, 1, 1.1); }
  }
  return { update, doors, dispose() { for (const q of S) { drop(q, 'roll'); drop(q, 'voice'); } if (F) { drop(F, 'roll'); drop(F, 'voice'); } } };
}
