// בודקי הבימוי, בתוך הדף: window.__stage.look(line) — רואים את הדובר, אף אחד לא מסתיר, אין דמות בתוך דמות או רכב, הכתובית לא על הפנים;
// window.__stage.junk() — טלפון וכרטיסים של שיחה קודמת שעוד על המסך. משמש את staged.mjs ואת staged_hook.mjs.
export const lookPage = () => {
  const T = window.__TC3D, M = T.api('missions'), N = () => T.api('npc'), P = T.api('player'), V = T.api('vehicles'), cam = () => T.api('render').camera();
  const who = () => { const p = P.position(), out = [{ id: 'yosef', x: p.x, y: p.y || 0, z: p.z, car: P.vehicle() }]; for (const id of N().list()) { const g = N().get(id); if (g) out.push({ id, x: g.x, y: g.y, z: g.z, car: g.ride, sit: g.state === 'sit' }); } return out; };
  const proj = (x, y, z) => { const c = cam(), m = c.matrixWorld.elements; if ((x - c.position.x) * -m[8] + (y - c.position.y) * -m[9] + (z - c.position.z) * -m[10] <= 0) return null; const v = c.position.clone().set(x, y, z).project(c); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; };
  // הראש האמיתי: עצם הראש של הדמות המצוירת (גובה, ישיבה ופנייה), ואם אין — הערכה לפי הגובה
  const boneOf = (a) => { const g = T.api('render').scene().getObjectByName(a.id === 'yosef' ? 'yosef-root' : 'npc-' + a.id); let b = null; if (g) g.traverse((o) => { if (!b && o.isBone && o.name === 'head') b = o; }); if (!b || a.car) return null; b.updateWorldMatrix(true, false); const e = b.matrixWorld.elements; return Math.hypot(e[12] - a.x, e[14] - a.z) < 1.2 ? { y: e[13] + 0.09, fx: -e[8], fz: -e[10] } : null; };
  function look(l) {
    const c = cam(); c.updateMatrixWorld(); const C = c.position, all = who(), me = all.find((a) => a.id === l.char), out = { id: l.id, char: l.char, kind: l.kind, step: (M.active() || {}).stepId, cam: [C.x, C.y, C.z].map((v) => +v.toFixed(2)), fov: Math.round(c.fov), cine: (document.querySelector('.tcui') || { dataset: {} }).dataset.hud || '', bad: [] };
    for (const a of all) if (Math.hypot(a.x - C.x, a.z - C.z) < 25) a.b = boneOf(a);
    // עוברי אורח שנכנסים לתמונה קרוב למצלמה
    try { for (const q of T.api('peds').near(C.x, C.z, 6) || []) if (Number.isFinite(q.x)) all.push({ id: 'עובר אורח', x: q.x, z: q.z, y: q.y || (me ? me.y : C.y - 1.6), ped: true }); } catch { /* */ }
    const head = (a) => (a.b ? a.b.y : a.y + (a.sit ? 1.15 : 1.6)), sub = document.querySelector('.tcui .sub.on, .subs .on'), sr = sub && sub.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    out.sub = sr ? [sr.left / W, sr.top / H, sr.right / W, sr.bottom / H].map((v) => +v.toFixed(2)) : null;
    out.near = all.filter((a) => !a.ped && Math.hypot(a.x - C.x, a.z - C.z) < 25).map((a) => { const q = proj(a.x, head(a), a.z); return [a.id, +Math.hypot(a.x - C.x, head(a) - C.y, a.z - C.z).toFixed(1), q ? [+q.x.toFixed(2), +q.y.toFixed(2)] : null]; });
    out.lift = me ? +((T.api('city').standLift && T.api('city').standLift(me.x, me.z)) || 0).toFixed(2) : 0;
    const inside = (q, m = 0) => q && q.x > m && q.x < 1 - m && q.y > m && q.y < 1 - m;
    const top = out.cine ? 0.1 : 0, face = (a) => a.b && (() => { const x = C.x - a.x, z = C.z - a.z, L = Math.hypot(x, z) * Math.hypot(a.b.fx, a.b.fz) || 1; return Math.round((Math.acos(Math.max(-1, Math.min(1, (x * a.b.fx + z * a.b.fz) / L))) * 180) / Math.PI); })();
    if (/^(rivi|client)$/.test(l.char) || (window.__remote && window.__remote.includes(l.id)) || l.kind === 'radio' || l.kind === 'call' || l.kind === 'msg') out.voice = true; // קול בלבד: אין את מי לראות
    else if (!me && l.char === 'mordechai') out.voice = true; // משדר: אם הוא לא על הבמה, הקול מהרדיו
    else if (!me) out.bad.push('אין דמות כזאת בעולם');
    else {
      const hy = head(me), q = proj(me.x, hy, me.z), dx = me.x - C.x, dy = hy - C.y, dz = me.z - C.z, L = Math.hypot(dx, dy, dz) || 1; out.dist = +L.toFixed(1);
      if (!inside(q, 0.02)) out.bad.push('הדובר מחוץ לתמונה'); else {
        const h = T.api('city').raycast(C, { x: dx / L, y: dy / L, z: dz / L }, L); if (h && h.distance < L - 0.45) out.bad.push('קיר בין המצלמה לדובר');
        if (sr && q.x * W > sr.left && q.x * W < sr.right && q.y * H > sr.top - 6 && q.y * H < sr.bottom) out.bad.push('הכתובית על הפנים');
        { const u = proj(me.x, hy + 0.17, me.z); if (L < 8 && u && u.y < top + 0.005) out.bad.push('הראש נחתך למעלה'); } out.face = face(me); if (out.face > 100) out.bad.push(`רואים את הגב של הדובר (${out.face}°)`);
        if (L > 14) out.bad.push('הדובר רחוק');
        for (const a of all) if (a !== me) { const ax = a.x - C.x, az = a.z - C.z, F = Math.hypot(dx, dz) || 1, k = (ax * dx + az * dz) / F, off = Math.abs(ax * dz - az * dx) / F; if (k > 0.25 && k < F - 0.35 && off < 0.24 && C.y + (dy * k) / F < head(a) + 0.18) out.bad.push(a.id + ' מסתיר את הדובר'); }
      }
    }
    for (const a of all) { const d = Math.hypot(a.x - C.x, a.z - C.z), q = proj(a.x, head(a), a.z); if (d < 0.6 && inside(q)) out.bad.push(a.id + ' צמוד לעדשה'); }
    const seen = all.filter((a) => !a.car && !a.ped && inside(proj(a.x, head(a), a.z)) && Math.hypot(a.x - C.x, a.z - C.z) < 20);
    seen.forEach((a, i) => { for (const b of seen.slice(i + 1)) if (Math.abs(a.y - b.y) < 1.2 && Math.hypot(a.x - b.x, a.z - b.z) < 0.42) out.bad.push(`${a.id} בתוך ${b.id}`);
      for (const v of V.list()) { const s = V.spec(v.type) || {}, dx = a.x - v.x, dz = a.z - v.z, cs = Math.cos(v.heading), sn = Math.sin(v.heading); if (Math.abs(dx * cs + dz * sn) < (s.w || 1.9) / 2 - 0.05 && Math.abs(-dx * sn + dz * cs) < (s.len || 4.6) / 2 - 0.05 && Math.abs(a.y - (v.y || a.y)) < 1.5) out.bad.push(`${a.id} בתוך הרכב ${v.type}`); } });
    return out;
  }
  // --clean: מה עוד רואים מהטלפון ומכרטיסי השיחה רגע אחרי שהמסך עבר למצב סצנה (0.35 שנ' אמיתיות — סוף ההחלקה)
  const junk = () => { const u = document.querySelector('.tcui'), out = []; const op = (e) => { let o = 1; for (let q = e; q && q !== document.body; q = q.parentElement) { const c = getComputedStyle(q); if (c.display === 'none' || c.visibility === 'hidden') return 0; o *= +c.opacity; } return o; };
    for (const [n, s] of [['הטלפון', '.phone-wrap .phone'], ['כרטיס הדיבורית', '.handsfree'], ['כרטיס ההוראות', '.helpl'], ['הודעה', '.notif']]) for (const e of u.querySelectorAll(s)) { const b = e.getBoundingClientRect(); if (b.width > 20 && b.height > 10 && b.top < innerHeight - 6 && b.bottom > 6 && b.left < innerWidth - 6 && b.right > 6 && op(e) > 0.15) { out.push(n); break; } } return out; };
  window.__stage = { look, junk };
};
