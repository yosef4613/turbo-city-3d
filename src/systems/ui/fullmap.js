// המפה המלאה (M): כל העיר בקנבס — זום (גלגלת / + −), גרירה, לחיצה = יעד ← GPS על הכבישים, לחיצה ימנית = ביטול.
// מימין — "לאן נוסעים?" (placelist.js): כל המקומות שנכנסים אליהם; בזום קרוב — סמל דלת לכל אחד.
// במקלדת: הקלדה — חיפוש · ↑↓ Enter — ברשימה · ←→ / Shift+חצים — הזזה · Backspace — ביטול · Esc — החיפוש ואז המפה · M — סגירה.
// השמות: הרובעים (בזום רחוק), המקומות והתחנות (בזום קרוב). הציור — רק כשמשהו השתנה.
import { h, hiCanvas, clamp, rgba, nf1 } from './dom.js';
import { iconEl, drawIcon } from './icons.js';
import { drawBase, drawRoute, toScreen, toWorld } from './mapdata.js';
import { createPlaceList } from './placelist.js';
import { gpsTargetOf } from './destinations.js';

const DOOR_S = 0.9; // מהזום הזה — סמל דלת לכל מקום

// "ב" + שם עם ה' הידיעה: "בהנמל" → "בנמל" (N3)
const inPlace = (n) => 'ב' + (/^ה[\u05d0-\u05ea]/.test(n) ? n.slice(1) : n);

export function createFullMap(U) {
  const { tok } = U;
  const cv = document.createElement('canvas');
  const root = h('div', { class: 'fullmap' });
  const distEl = h('small', { text: '' });
  const infoEl = h('div', { class: 'info glass' });
  const zin = h('button', { class: 'tc-interactive', text: '+', on: { click: () => zoomBy(1.4) } });
  const zout = h('button', { class: 'tc-interactive', text: '−', on: { click: () => zoomBy(1 / 1.4) } });
  const legend = h('div', { class: 'legend glass' });
  const ui = h('div', { class: 'ui' },
    h('div', { class: 'title glass' }, iconEl('map', 30, tok['tc-gold']), h('div', {}, h('b', { text: 'מפת טורבו סיטי' }), distEl),
      h('button', { class: 'x tc-interactive', title: 'סגירה (Esc)', on: { click: () => U.closeMap && U.closeMap() } }, iconEl('close', 18, tok['tc-ink'], 'ico', 2.4))),
    legend, infoEl,
    h('div', { class: 'zoom' }, zin, zout),
    h('div', { class: 'keys glass' },
      h('span', {}, h('span', { class: 'keycap', text: 'לחיצה' }), 'יעד ו-GPS'),
      h('span', {}, h('span', { class: 'keycap', text: 'הקלדה' }), 'חיפוש'),
      h('span', {}, h('span', { class: 'keycap', text: 'גרירה' }), 'הזזה'),
      h('span', {}, h('span', { class: 'keycap', text: 'גלגלת' }), 'זום'),
      h('span', {}, h('span', { class: 'keycap', text: 'לחיצה ימנית' }), 'ביטול היעד'),
      h('span', {}, h('span', { class: 'keycap', text: 'M' }), h('span', { class: 'keycap', text: 'Esc' }), 'סגירה')),
  );
  // ===== הפאנל "לאן נוסעים?" =====
  let pick = null;      // המקום שנבחר ברשימה (מודגש במפה)
  let doors = [];       // כל המקומות שנכנסים אליהם — לסמלי הדלת
  const isDest = (r) => { const g = U.gpsTarget(); return !!(g && g.user && Math.hypot(g.x - r.x, g.z - r.z) < 0.5); };
  const list = createPlaceList(U, {
    pick: (r) => { U.setGps(gpsTargetOf(U, r), { user: true, label: r.name }); pick = r; flyTo(r.x, r.z); },
    cancel: () => { U.setGps(null, { user: true }); pick = null; V.dirty = true; },
    isDest,
    onData: (items) => { doors = items; pick = items.find(isDest) || null; V.dirty = true; },
    onFilter: (only) => { root.classList.toggle('only', only); V.dirty = true; },
    close: () => U.closeMap && U.closeMap(),
  });
  root.append(cv, h('div', { class: 'vign' }), h('div', { class: 'cross' }), ui, list.el);

  const V = { x: 2000, z: 2000, s: 0.3, w: 0, h: 0, dpr: 1, dirty: true, open: false, anim: null };
  let drag = null;
  // כמה מרוחב המסך הפאנל מכסה (ביחידות של הקנבס) — כדי שמקום שנבחר יופיע במרכז החלק הגלוי
  const covered = () => { const a = list.el.getBoundingClientRect(), b = root.getBoundingClientRect(); return b.width ? Math.max(0, b.right - a.left) * (V.w / b.width) : 0; };
  function flyTo(x, z) {
    const s = clamp(Math.max(V.s, 1.15), fitScale() * 0.85, 3.2);
    const from = { x: V.x, z: V.z, s: V.s };
    V.s = s; V.x = x + covered() / 2 / s; V.z = z; clampView();
    const to = { x: V.x, z: V.z, s: V.s };
    if (!U.test) { Object.assign(V, from); V.anim = { from, to, t0: performance.now() }; }
    root.classList.remove('kb');
    V.dirty = true;
  }
  function tween() {
    const a = V.anim;
    if (!a) return;
    const k = Math.min(1, (performance.now() - a.t0) / 320), e = k * k * (3 - 2 * k);
    V.x = a.from.x + (a.to.x - a.from.x) * e; V.z = a.from.z + (a.to.z - a.from.z) * e; V.s = a.from.s + (a.to.s - a.from.s) * e;
    if (k >= 1) V.anim = null;
    V.dirty = true;
  }

  function buildLegend() {
    const li = (sw, text) => h('div', { class: 'li' }, sw, h('span', { text }));
    const disc = (icon, tone) => {
      const col = tok['ui-tone-' + tone] || tok['tc-mut'];
      const s = h('span', { class: 'sw2', style: { background: rgba(tok['tc-bg'], 0.9), boxShadow: 'inset 0 0 0 1.5px ' + col } });
      s.append(iconEl(icon, 14, col, 'ico', 2.2));
      return s;
    };
    const line = (col) => h('span', { class: 'ln', style: { background: col } });
    legend.replaceChildren(
      h('h4', { text: 'מקרא' }),
      li(disc('home', 'green'), 'הבית שלי'),
      li(disc('wrench', 'gold'), 'המוסך של טורבו'),
      li(h('span', { class: 'sw2', style: { background: tok['tc-gold'], borderRadius: '50%' } }), 'הסניפים והנכסים שלי'),
      li(disc('fuel', 'gold'), 'תחנת דלק'),
      li(disc('cross', 'red'), 'בית חולים'),
      li(disc('badge', 'blue'), 'משטרה'),
      li(disc('anchor', 'teal'), 'מרינה ונמל'),
      li(disc('plane', 'blue'), 'שדה התעופה'),
      li(disc('fish', 'teal'), 'דיג'),
      li(disc('flag', 'red'), 'מסלול המירוצים'),
      li(disc('door', 'green'), 'נכנסים פנימה (מקרוב)'),
      h('hr'),
      li(line(U.pal.r_highway), 'כביש הטבעת'),
      li(line(U.pal.r_avenue), 'שדרה'),
      li(line(U.pal.r_street), 'רחוב'),
      li(line(U.pal.gps), 'מסלול ה-GPS'),
      li(line(U.pal.gpsMission), 'מסלול המשימה'),
    );
  }

  function resize() {
    const r = root.getBoundingClientRect();
    const w = Math.max(320, Math.round(r.width || innerWidth)), hh = Math.max(240, Math.round(r.height || innerHeight));
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    if (w !== V.w || hh !== V.h || dpr !== V.dpr) {
      V.w = w; V.h = hh; V.dpr = dpr;
      cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr);
      V.dirty = true;
    }
  }
  const fitScale = () => Math.min(V.w, V.h) / 4300;
  const clampView = () => {
    V.s = clamp(V.s, fitScale() * 0.85, 3.2);
    // המרכז — כך שהתצוגה לא בורחת הרבה מעבר לעיר
    const hx = V.w / 2 / V.s, hz = V.h / 2 / V.s, m = 250;
    V.x = hx * 2 > 4000 + 2 * m ? 2000 : clamp(V.x, hx - m, 4000 + m - hx);
    V.z = hz * 2 > 4000 + 2 * m ? 2000 : clamp(V.z, hz - m, 4000 + m - hz);
  };
  const cam = () => ({ x: V.x, z: V.z, s: V.s, rot: 0, cx: V.w / 2, cy: V.h / 2, w: V.w, h: V.h });
  const localXY = (e) => {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * (V.w / r.width), (e.clientY - r.top) * (V.h / r.height)];
  };

  function zoomBy(f, sx, sy) {
    V.anim = null;
    const c = cam();
    if (sx == null) { sx = V.w / 2; sy = V.h / 2; }
    const [wx, wz] = toWorld(c, sx, sy);
    V.s *= f;
    clampView();
    // הנקודה שמתחת לעכבר נשארת במקומה
    const c2 = cam();
    const [wx2, wz2] = toWorld(c2, sx, sy);
    V.x += wx - wx2; V.z += wz - wz2;
    clampView();
    V.dirty = true;
  }

  cv.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = localXY(e); zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2, x, y); root.classList.remove('kb'); }, { passive: false });
  cv.addEventListener('contextmenu', (e) => { e.preventDefault(); U.setGps(null, { user: true }); pick = null; list.mark(); V.dirty = true; });
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const [x, y] = localXY(e);
    V.anim = null;
    list.input.blur();
    drag = { x, y, vx: V.x, vz: V.z, moved: 0 };
    cv.setPointerCapture?.(e.pointerId);
    root.classList.remove('kb');
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const [x, y] = localXY(e);
    drag.moved = Math.max(drag.moved, Math.hypot(x - drag.x, y - drag.y));
    if (drag.moved > 4) {
      cv.classList.add('drag');
      V.x = drag.vx - (x - drag.x) / V.s;
      V.z = drag.vz - (y - drag.y) / V.s;
      clampView();
      V.dirty = true;
    }
  });
  const up = (e) => {
    if (!drag) return;
    const [x, y] = localXY(e);
    if (drag.moved <= 4) clickAt(x, y);
    drag = null;
    cv.classList.remove('drag');
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', () => { drag = null; cv.classList.remove('drag'); });

  function clickAt(sx, sy) {
    const c = cam();
    const tgt = U.gpsTarget();
    if (tgt && tgt.user) {
      const [tx, ty] = toScreen(c, tgt.x, tgt.z);
      if (Math.hypot(tx - sx, ty - sy) < 18) { U.setGps(null, { user: true }); pick = null; list.mark(); V.dirty = true; return; }
    }
    // לחיצה על סמל דלת — היעד הוא הדלת עצמה
    if (doorsShown()) {
      let best = null, bd = 13;
      for (const r of doors) { const [x, y] = toScreen(c, r.x, r.z); const d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; best = r; } }
      if (best) { U.setGps(gpsTargetOf(U, best), { user: true, label: best.name }); pick = best; list.reveal(best); V.dirty = true; return; }
    }
    const [wx, wz] = toWorld(c, sx, sy);
    if (wx < 0 || wz < 0 || wx > 4000 || wz > 4000) return;
    U.setGps({ x: wx, z: wz }, { user: true });
    pick = null; list.mark();
    V.dirty = true;
  }
  const doorsShown = () => list.only || V.s >= DOOR_S;

  // הקלדה ישר לחיפוש: המקש לא נחשב מקש משחק. M — סוגר את המפה (כמו תמיד); בתוך החיפוש הוא אות
  function typeKey(e) {
    if (!V.open || e.ctrlKey || e.metaKey || e.altKey) return false;
    if (e.code === 'Tab') { list.focus(); e.preventDefault(); return true; }
    if (e.code === 'KeyM' || !e.key || e.key.length !== 1 || !/^(Key|Digit|Semicolon|Comma|Period|Quote|Slash)/.test(e.code)) return false;
    list.focus(); // בלי preventDefault — האות נכנסת לשדה שקיבל עכשיו את המיקוד
    return true;
  }

  function key(code, e) {
    if (!V.open) return false;
    const step = 90 / V.s;
    if (!(e && e.shiftKey) && list.key(code)) { root.classList.remove('kb'); return true; }
    V.anim = null;
    const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[code];
    if (m) { V.x += m[0] * step; V.z += m[1] * step; clampView(); V.dirty = true; root.classList.add('kb'); return true; }
    if (code === 'Equal' || code === 'NumpadAdd' || code === 'PageUp') { zoomBy(1.3); return true; }
    if (code === 'Minus' || code === 'NumpadSubtract' || code === 'PageDown') { zoomBy(1 / 1.3); return true; }
    if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') { clickAt(V.w / 2, V.h / 2); root.classList.add('kb'); return true; }
    if (code === 'Backspace' || code === 'Delete') { U.setGps(null, { user: true }); pick = null; list.mark(); V.dirty = true; return true; }
    return false;
  }

  // ===== הציור =====
  function draw() {
    const g = cv.getContext('2d');
    const c = cam();
    const M = U.map;
    if (M) drawBase(g, M, c, U.pal, { dpr: V.dpr, roadScale: 0.9 });
    else { g.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); g.fillStyle = U.pal.land; g.fillRect(0, 0, V.w, V.h); }
    const route = U.gpsRoute();
    if (route) drawRoute(g, c, route.pts, route.mission ? U.pal.gpsMission : U.pal.gps, { dpr: V.dpr, width: Math.max(4, 7 * Math.sqrt(V.s)), dash: true });
    g.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    // הדלת רחוקה מהכביש (רחבה, גשר, שביל): מקצה המסלול אל הדלת — קו נקודות, ברגל
    const tgt = route && route.user ? route : null, end = tgt && tgt.pts[tgt.pts.length - 1];
    if (end && Math.hypot(end[0] - tgt.x, end[1] - tgt.z) > 25) {
      g.save();
      g.strokeStyle = U.pal.gps; g.lineWidth = 3.5; g.lineCap = 'round'; g.setLineDash([1, 8]);
      g.beginPath(); g.moveTo(...toScreen(c, end[0], end[1])); g.lineTo(...toScreen(c, tgt.x, tgt.z)); g.stroke();
      g.restore();
    }
    // גבול העיר — מסגרת עדינה
    const [ax, ay] = toScreen(c, 0, 0), [bx, by] = toScreen(c, 4000, 4000);
    g.strokeStyle = 'rgba(255,255,255,.08)';
    g.lineWidth = 1;
    g.strokeRect(ax, ay, bx - ax, by - ay);
    if (!M) return;
    // שמות הרובעים
    if (V.s < 0.9) {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const fs = clamp(14 + V.s * 22, 15, 30);
      g.font = `800 ${fs}px ${tok['tc-font']}`;
      for (const d of M.districts) {
        if (d.style === 'rural' || d.n < 4) continue;
        const [x, y] = toScreen(c, d.lx, d.lz);
        g.lineWidth = 5;
        g.strokeStyle = 'rgba(5,10,16,.75)';
        g.lineJoin = 'round';
        g.strokeText(d.name, x, y);
        g.fillStyle = 'rgba(255,240,200,.78)';
        g.fillText(d.name, x, y);
      }
    }
    // תחנות הרכבת
    if (V.s > 0.55 && !list.only) {
      g.font = `600 12px ${tok['tc-font']}`;
      for (const st of M.railStations) {
        const [x, y] = toScreen(c, st.x, st.z);
        g.fillStyle = tok['tc-ink'];
        g.strokeStyle = rgba(tok['tc-bg'], 0.9);
        g.lineWidth = 2;
        g.beginPath(); g.roundRect(x - 5, y - 5, 10, 10, 2); g.fill(); g.stroke();
        if (V.s > 0.9) { g.textAlign = 'right'; g.strokeStyle = 'rgba(5,10,16,.8)'; g.lineWidth = 3; g.strokeText(st.name, x - 9, y); g.fillStyle = tok['tc-mut']; g.fillText(st.name, x - 9, y); }
      }
    }
    // המקומות
    const r = clamp(8 + V.s * 5, 9, 14);
    const showLabels = V.s > 0.42;
    g.font = `600 ${Math.round(clamp(11 + V.s * 2, 12, 15))}px ${tok['tc-font']}`;
    g.textBaseline = 'middle';
    for (const p of list.only ? [] : M.pois) {
      const [x, y] = toScreen(c, p.x, p.z);
      if (x < -40 || y < -40 || x > V.w + 40 || y > V.h + 40) continue;
      if (p.icon) U.hud.poiDot(g, x, y, p, p.big ? r + 3 : r);
      if (showLabels && (p.icon || V.s > 0.8) && !(pick && Math.hypot(p.x - pick.x, p.z - pick.z) < 45)) {
        g.textAlign = 'right';
        const tx = x - (p.icon ? r + 6 : 0);
        g.lineJoin = 'round';
        g.lineWidth = 4;
        g.strokeStyle = 'rgba(5,10,16,.85)';
        g.strokeText(p.name, tx, y);
        g.fillStyle = p.icon ? tok['tc-ink'] : tok['tc-mut'];
        g.fillText(p.name, tx, y);
      }
    }
    drawDoors(g, c);
    // סמנים
    for (const m of U.allMarkers()) {
      const [x, y] = toScreen(c, m.x, m.z);
      U.hud.markerDot(g, x, y, m, 11);
      if (m.label && !(pick && Math.hypot(m.x - pick.x, m.z - pick.z) < 8)) {
        g.font = `700 13px ${tok['tc-font']}`;
        g.textAlign = 'center';
        g.lineWidth = 4; g.strokeStyle = 'rgba(5,10,16,.85)';
        g.strokeText(m.label, x, y - 22);
        g.fillStyle = m.color || tok['tc-gold'];
        g.fillText(m.label, x, y - 22);
      }
    }
    // השחקן
    const P = U.playerPose();
    if (P) {
      const [x, y] = toScreen(c, P.x, P.z);
      const t = performance.now() / 1000;
      g.save();
      g.translate(x, y);
      g.fillStyle = rgba(tok['tc-blue'], 0.18 + 0.08 * Math.sin(t * 3));
      g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.fill();
      g.rotate(P.heading || 0);
      g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 8;
      g.fillStyle = tok['tc-ink'];
      g.beginPath(); g.moveTo(0, -13); g.lineTo(9.5, 10); g.lineTo(0, 5.5); g.lineTo(-9.5, 10); g.closePath(); g.fill();
      g.shadowBlur = 0;
      g.strokeStyle = tok['tc-blue']; g.lineWidth = 2; g.stroke();
      g.restore();
    }
    drawMine(g, c);
    drawPick(g, c);
  }

  // הנכסים והסניפים שלך: עיגול זהב בכל זום, מעל שאר הסימנים
  function drawMine(g, c) {
    const r = V.s < 0.6 ? 6 : 10;
    for (const p of doors) {
      if (!p.mine || p.cat.includes('homes') && p.icon === 'home' && p.src === 'special') continue; // לבית יש סמל משלו
      const [x, y] = toScreen(c, p.x, p.z);
      if (x < -20 || y < -20 || x > V.w + 20 || y > V.h + 20) continue;
      g.fillStyle = tok['tc-gold']; g.strokeStyle = rgba(tok['tc-bg'], 0.95); g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
      if (r > 6) drawIcon(g, 'shop', x - 6, y - 6, 12, tok['tc-bg'], 2.4);
    }
  }

  // סמל דלת קטן לכל מקום שנכנסים אליו (בזום קרוב, או במתג "רק מקומות שנכנסים אליהם")
  function drawDoors(g, c) {
    if (!doorsShown()) return;
    const small = V.s < 0.6, r = small ? 4.5 : 8, names = list.only && V.s >= 0.42, used = [];
    // המבנים אחרונים — מעל ריבועי החנויות
    for (const p of [...doors].sort((a, b) => (a.src !== 'shop') - (b.src !== 'shop'))) {
      const [x, y] = toScreen(c, p.x, p.z);
      if (x < -20 || y < -20 || x > V.w + 20 || y > V.h + 20) continue;
      const col = tok['ui-tone-' + p.tone] || tok['tc-mut'];
      // בזום רחוק עם המתג: למבנה — עיגול עם הסמל שלו, לחנות — ריבוע קטן
      if (small && p.src !== 'shop') {
        g.fillStyle = rgba(tok['tc-bg'], 0.95); g.strokeStyle = col; g.lineWidth = 2;
        g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); g.stroke();
        drawIcon(g, p.icon, x - 6, y - 6, 12, col, 2.2);
        continue;
      }
      g.fillStyle = rgba(tok['tc-bg'], 0.94);
      g.strokeStyle = col;
      g.lineWidth = 1.5;
      g.beginPath(); g.roundRect(x - r, y - r, 2 * r, 2 * r, small ? 2 : 4); g.fill(); g.stroke();
      if (small) continue;
      drawIcon(g, 'door', x - 6, y - 6, 12, col, 2.2);
      // שם — רק למבנים (לא לכל חנות), ורק אם יש מקום
      if (names && p.src !== 'shop' && !used.some((q) => Math.abs(q[0] - x) < 110 && Math.abs(q[1] - y) < 15)) {
        used.push([x, y]);
        g.font = `600 12px ${tok['tc-font']}`;
        g.textAlign = 'right'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        g.lineWidth = 4; g.strokeStyle = 'rgba(5,10,16,.85)';
        g.strokeText(p.name, x - r - 5, y);
        g.fillStyle = tok['tc-ink'];
        g.fillText(p.name, x - r - 5, y);
      }
    }
  }

  // המקום שנבחר: טבעות, ושם בתווית
  function drawPick(g, c) {
    if (!pick) return;
    const [x, y] = toScreen(c, pick.x, pick.z);
    g.save();
    g.strokeStyle = 'rgba(5,10,16,.85)'; g.lineWidth = 7;
    g.beginPath(); g.arc(x, y, 17, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = tok['tc-gold']; g.lineWidth = 3.5;
    g.beginPath(); g.arc(x, y, 17, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 0.45; g.lineWidth = 2;
    g.beginPath(); g.arc(x, y, 27, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
    g.font = `800 15px ${tok['tc-font']}`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    const w = g.measureText(pick.name).width + 22, ly = y - 46;
    g.fillStyle = tok['tc-gold'];
    g.beginPath(); g.roundRect(x - w / 2, ly - 13, w, 26, 8); g.fill();
    g.fillStyle = tok['tc-bg'];
    g.fillText(pick.name, x, ly + 1);
    g.restore();
  }

  function updateInfo() {
    const P = U.playerPose();
    const d = P && U.district(P.x, P.z);
    distEl.textContent = d ? 'אתה ' + inPlace(d.name) : 'צוות טורבו וסוד המגדלור';
    const route = U.gpsRoute();
    const rows = [];
    if (route) {
      const km = route.len / 1000;
      rows.push(['יעד', route.label || (route.mission ? 'יעד המשימה' : 'נקודה במפה')]);
      rows.push(['מרחק בכביש', km >= 1 ? nf1.format(km) + ' ק"מ' : Math.round(route.len) + " מ'"]);
      rows.push(['זמן משוער', Math.max(1, Math.round(route.len / 1000 / 55 * 60)) + ' דק\'']);
    } else rows.push(['GPS', 'לחץ על המפה כדי לסמן יעד']);
    infoEl.replaceChildren(...rows.map(([a, b]) => h('div', { class: 'r' }, h('span', { text: a }), h('span', { text: b }))));
  }

  return {
    root,
    open() {
      V.open = true;
      root.classList.add('on');
      resize();
      const P = U.playerPose();
      if (P) { V.x = P.x; V.z = P.z; }
      V.s = Math.max(fitScale() * 1.6, 0.34);
      clampView();
      if (!legend.firstChild) buildLegend();
      V.anim = null;
      list.reset();
      list.reload();
      updateInfo();
      V.dirty = true;
    },
    close() {
      V.open = false; root.classList.remove('on'); drag = null; V.anim = null;
      const a = document.activeElement;
      if (a && a !== document.body && root.contains(a) && typeof a.blur === 'function') a.blur();
    },
    get isOpen() { return V.open; },
    key,
    typeKey,
    esc: () => list.esc(),
    focusList() { list.focus(); },
    places: () => list.items(),
    markDirty() { V.dirty = true; if (V.open) { updateInfo(); if (pick && !isDest(pick)) { pick = null; list.mark(); } } },
    frame() {
      if (!V.open) return;
      resize();
      tween();
      if (V.dirty || U.test) { V.dirty = false; draw(); }
    },
    view: () => ({ x: Math.round(V.x), z: Math.round(V.z), s: Math.round(V.s * 1000) / 1000 }),
    setView(x, z, s) { V.x = x; V.z = z; if (s) V.s = s; clampView(); V.dirty = true; },
    drawIcon,
  };
}
