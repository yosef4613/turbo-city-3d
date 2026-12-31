// r9-planes: שתי עבודות אוויר עם מסוק מיוחד — כיבוי שרפה (שואבים מהים ומטילים על שרפה אמיתית של traffic/fire.js) וחילוץ מהים (כננת).
// חלק מ-jobs.js: SPECIAL[kind](E) → { start() → true | 'סיבה', step(dt, s, mine), clear() }. mine — השחקן בכלי של העבודה.
// E: { J, call, work, phase, done, flyTo, tell, prompt, toast, pressed } (jobs.js)
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), FILL = 5, POUR = 4.5, LIFT = 11;
const FIRES = [[1700, 1500], [1300, 1650], [1560, 1980], [2200, 1500], [1900, 2500], [2600, 2400]], RAFTS = [[640, 2420], [560, 1560], [700, 3080], [480, 2900]];
export const water = { pct: 0 };

let props = null;
function gear(E) { const m = E.work.fx(); if (!m) return null; if (!props) { props = { hose: m.m.cable(0.11, '#1d2124'), rope: m.m.cable(0.035), man: m.m.man('#e0b020', '#c8312b'), raft: m.m.raft() }; const S = E.call('render', 'scene'); for (const k of Object.keys(props)) S.add(props[k]); } return props; }
const hide = () => { if (props) for (const k of Object.keys(props)) props[k].visible = false; };
function line(m, x0, y0, z0, x1, y1, z1) { const dx = x1 - x0, dy = y0 - y1, dz = z1 - z0; m.position.set(x0, y0, z0); m.scale.set(1, Math.max(0.05, Math.hypot(dx, dy, dz)), 1); m.rotation.set(Math.atan2(-dz, dy), 0, Math.atan2(dx, Math.hypot(dy, dz))); }

function fireJob(E) {
  const { J, call, work } = E, F = () => call('traffic', 'fire'); let sub = '', tank = 0, pour = 0, dip = null, at = null, t = 0, wet = false;
  const hot = () => { const f = F(); return f ? f.spots9().filter((q) => q.heat > 0.02) : []; };
  function aim() { const S = hot(); if (!S.length) return null; const x = S.reduce((a, s) => a + s.x, 0) / S.length, z = S.reduce((a, s) => a + s.z, 0) / S.length; return { x, z, y: Math.max(work.roof(x, z), ...S.map((s) => s.y)) + 6 }; }
  function fill() { sub = 'fill'; dip = work.dip((at.x + J.pos.x) / 2, (at.z + J.pos.z) / 2) || work.dip(at.x, at.z); E.phase('fill', 'לשאוב מים: לרחף נמוך מעל הסימון שבמים', { x: dip.x, z: dip.z, y: 2 }, 'מים'); }
  function carry() { sub = 'drop'; at = aim() || at; E.phase('drop9', 'אל השרפה: להגיע מעליה וללחוץ F', at, 'השרפה'); }
  return {
    start() {
      const f = F(); if (!f || !f.air || !work.fx()) return 'המסוק עוד לא מוכן. לנסות שוב בעוד רגע';
      if (!f.state()) { let ok = false; for (let i = 0; i < FIRES.length && !ok; i++) { const q = FIRES[(E.n + i) % FIRES.length]; ok = f.start(q[0], q[1], 0, 260); } if (!ok) return 'הכול שקט עכשיו, אין קריאות כיבוי'; }
      f.air.lead = true; f.air.hits = 0; const s = f.state(); at = { x: s.x, z: s.z, y: 20 }; return true;
    },
    begin() { at = aim() || at; E.tell('board'); fill(); },
    step(dt, s, mine) {
      t += dt; const f = F(), g = gear(E); if (!f) return; const S = hot();
      if (!S.length && t > 20) { if (f.air.hits > 0) { E.tell('thanks'); E.done(); } else E.fail('הכבאים כיבו לפני שהגעת'); return; }
      if (!mine) { E.prompt(null); if (g) g.hose.visible = false; return; }
      if (sub === 'fill') {
        const over = call('world', 'isWater', s.x, s.z), low = s.agl < 9, slow = s.kmh < 30, ok = over && low && slow && !s.ground;
        if (ok) { tank = Math.min(1, tank + dt / FILL); f.air.spray(s.x, s.y - s.agl, s.z, dt); } if (g) { g.hose.visible = ok; if (ok) { g.hose.position.set(s.x, s.y + 0.4, s.z); g.hose.rotation.set(0, 0, 0); g.hose.scale.set(1, s.agl + 0.9, 1); } }
        E.prompt(ok ? { text: `שואב מים · ${Math.round(tank * 100)}%`, sub: 'להישאר במקום' } : D(s, dip) < 90 || over ? { text: !over ? 'להמשיך עד המים' : !low ? 'לרדת נמוך יותר · רווח' : 'להאט', sub: 'שואבים בריחוף, עד 9 מטר מעל המים' } : null);
        if (tank >= 1) { call('audio', 'play', 'ding', { volume: 0.6 }); if (g) g.hose.visible = false; E.prompt(null); if (!wet) E.tell('fill'); carry(); } return;
      }
      const a = aim(); if (a) at = a; const d = D(s, at);
      if (pour > 0) { pour -= dt; tank = Math.max(0, tank - dt / POUR); f.air.drop(s.x, s.y - 0.4, s.z, Math.sin(s.heading) * s.kmh / 3.6, -Math.cos(s.heading) * s.kmh / 3.6, s.y - s.agl, dt); E.prompt({ text: `מטיל מים · ${Math.round(tank * 100)}%`, sub: 'להישאר מעל האש' }); if (pour <= 0) { wet = true; fill(); } return; }
      if (d < 26 && s.agl > 4) { E.prompt({ keys: ['F'], text: 'לפתוח את המכל', sub: d < 10 ? 'בדיוק מעל האש' : 'אפשר להתקרב עוד' }); if (E.pressed()) { pour = POUR; call('audio', 'play', 'splash', { volume: 0.8 }); } } else E.prompt(d < 140 ? { text: `עוד ${Math.round(d)} מטר`, sub: 'מעל האש, לאט' } : null);
    },
    clear() { const f = F(); if (f && f.air) f.air.lead = false; hide(); },
    info: () => ({ sub, tank, pour, at, dip }),
  };
}

function rescueJob(E) {
  const { J, call, work } = E; let P = null, k = 0, t = 0, up = false;
  return {
    start() {
      if (!work.fx()) return 'המסוק עוד לא מוכן. לנסות שוב בעוד רגע';
      for (let i = 0; i < RAFTS.length && !P; i++) { const q = RAFTS[(E.n + i) % RAFTS.length]; P = work.dip(q[0], q[1]); if (P && D(P, { x: q[0], z: q[1] }) > 500) P = null; } return P ? true : 'הים סוער מדי עכשיו';
    },
    begin() { E.tell('board'); J.left = J.job.limit || null; E.phase('reach', 'אל סירת הגומי בים, ולרחף מעליה', { x: P.x, z: P.z, y: 3 }, 'הניצול'); },
    step(dt, s, mine) {
      t += dt; const g = gear(E); if (!g) return; const y = P.y + Math.sin(t * 1.1) * 0.12; g.raft.visible = !up || t < 400; g.raft.position.set(P.x, y, P.z); g.raft.rotation.set(Math.sin(t * 0.8) * 0.05, 0.6, Math.sin(t * 1.3) * 0.05);
      if (up) return; let my = y + 1.0;
      if (J.ph === 'reach' && mine) {
        const d = D(s, P), hi = s.y - P.y, ok = d < 7 && hi > 5 && hi < 24 && s.kmh < 16; k = Math.max(0, Math.min(1, k + (ok ? dt / LIFT : -dt / 4)));
        if (d < 60) E.prompt(ok ? { text: `הכננת עובדת · ${Math.round(k * 100)}%`, sub: 'לשמור על המסוק במקום' } : { text: hi <= 5 ? 'לעלות מעט · Shift' : hi >= 24 ? 'לרדת · רווח' : d >= 7 ? `עוד ${Math.max(1, Math.round(d))} מטר` : 'להאט', sub: 'מרחפים מעל הסירה, 5 עד 24 מטר מעל המים' }); else E.prompt(null);
        const c = Math.cos(s.heading), n = Math.sin(s.heading), hx = s.x + 1.75 * c, hz = s.z + 1.75 * n, hy = s.y + 2.6, down = Math.min(1, k * 2.4), lift = Math.max(0, (k - 0.42) / 0.58), end = lift > 0 ? my + (hy - 0.8 - my) * lift : hy - (hy - my) * down;
        g.rope.visible = k > 0; if (k > 0) { const ex = lift > 0 ? P.x + (hx - P.x) * Math.min(1, lift * 1.6) : hx + (P.x - hx) * down, ez = lift > 0 ? P.z + (hz - P.z) * Math.min(1, lift * 1.6) : hz + (P.z - hz) * down; line(g.rope, hx, hy, hz, ex, end, ez); if (lift > 0) { g.man.visible = true; g.man.position.set(ex, end, ez); g.man.rotation.y = -s.heading + Math.sin(t) * 0.5; } }
        if (!(lift > 0)) seat(g, y);
        if (k >= 1) { up = true; g.man.visible = g.rope.visible = false; E.prompt(null); E.tell('see1'); call('audio', 'play', 'ding', { volume: 0.6 }); E.flyTo(); }
      } else { g.rope.visible = false; E.prompt(null); seat(g, y); }
      function seat(q, yy) { q.man.visible = true; q.man.position.set(P.x, yy + 1.0, P.z); q.man.rotation.y = Math.sin(t * 0.3); }
    },
    clear: hide, info: () => ({ P, k, up }),
  };
}
export const SPECIAL = { fire: fireJob, rescue: rescueJob };
