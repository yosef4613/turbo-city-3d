// המפה המלאה (M): כל העיר בקנבס — זום (גלגלת / + −), גרירה, לחיצה = יעד ← GPS על הכבישים, לחיצה ימנית = ביטול.
// מימין — "לאן נוסעים?" (placelist.js): כל המקומות שנכנסים אליהם; בזום קרוב — סמל דלת לכל אחד.
// במקלדת: הקלדה — חיפוש · ↑↓ Enter — ברשימה · ←→ / Shift+חצים — הזזה · Backspace — ביטול · Esc — החיפוש ואז המפה · M — סגירה.
// הבסיס: העיר מלמעלה בצבע (map/tiles.js), או המפה הכהה — לפי ההגדרה "המפה". הציור — רק כשמשהו השתנה.
// שלוש רמות זום: רחוק (עד FAR_S) — רובעים, המקומות המפורסמים כדמויות ומעט סמלים; אמצע — כל המקומות עם שמות;
// קרוב (מ-NEAR_S) — גם שמות הרחובות, הדלתות ותחנות הרכבת.
import { h, hiCanvas, clamp, rgba, nf1 } from './dom.js';
import { iconEl, drawIcon } from './icons.js';
import { loadLogos, logosReady, logoEl } from './apps/brands.js';
import { drawBase, drawRoute, toScreen, toWorld } from './mapdata.js';
import { createPlaceList } from './placelist.js';
import { gpsTargetOf } from './destinations.js';

const FAR_S = 0.5, NEAR_S = 1.15, DOOR_FULL = 2.4, MINE = '#ffc928'; // DOOR_FULL — מכאן כל חנות עם סמל משלה
const DOOR_S = 0.9; // מהזום הזה — סמל דלת לכל מקום

// איפה מחפשים מקום לשם של רובע: [חצאי רוחב, גבהי שורה] מהמרכז שלו והחוצה
const SPOTS = [[0, 0], [0, 1.3], [0, -1.3], [0, 2.6], [0, -2.6], [0.8, 0], [-0.8, 0], [0.8, 1.3], [-0.8, 1.3], [0.8, -1.3], [-0.8, -1.3], [0, 3.9], [0, -3.9], [1.5, 0], [-1.5, 0], [1.5, 2.6], [-1.5, 2.6], [1.5, -2.6], [-1.5, -2.6]];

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
    onData: (items) => { doors = items.filter((r) => !r.outdoor); /* מקום פתוח (r8-north) — יש לו סמל משלו */ pick = items.find(isDest) || null; V.dirty = true; },
    onFilter: (only) => { root.classList.toggle('only', only); V.dirty = true; },
    close: () => U.closeMap && U.closeMap(), cab: () => callCab(),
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
      const s = h('span', { class: 'sw2', style: U.colorMap ? { background: '#14202e', boxShadow: '0 0 0 1.5px #ffffff' } : { background: rgba(tok['tc-bg'], 0.9), boxShadow: 'inset 0 0 0 1.5px ' + col } });
      s.append(iconEl(icon, 14, col, 'ico', 2.2));
      return s;
    };
    const line = (col) => h('span', { class: 'ln', style: { background: col } });
    legend.replaceChildren(...[
      h('button', { class: 'lg-h tc-interactive', 'aria-expanded': String(!V.legendOff), title: V.legendOff ? 'פתיחת המקרא' : 'קיפול המקרא', on: { click: () => { V.legendOff = !V.legendOff; buildLegend(); V.pan = null; V.dirty = true; } } }, h('span', { text: 'מקרא' }), h('i', { text: V.legendOff ? '▾' : '▴' })),
      ...(V.legendOff ? [] : [
      li(disc('home', 'green'), 'הבית שלי'),
      li(disc('wrench', 'gold'), 'המוסך של טורבו'),
      li(disc('fuel', 'gold'), 'תחנת דלק'),
      li(disc('cross', 'red'), 'בית חולים'),
      li(disc('badge', 'blue'), 'משטרה'),
      li(disc('anchor', 'teal'), 'מרינה ונמל'),
      li(disc('plane', 'blue'), 'שדה התעופה'),
      li(disc('fish', 'teal'), 'דיג'),
      li(disc('flag', 'red'), 'מסלול המירוצים'),
      li(disc('ferris', 'red'), 'פארק הטיילת'),
      li(disc('paw', 'orange'), 'ספארי'),
      li(disc('door', 'green'), 'נכנסים פנימה (מקרוב)'),
      li(h('span', { class: 'sw2' }, h('span', { style: { width: '12px', height: '12px', borderRadius: '50%', background: MINE, boxShadow: '0 0 0 2px #14202e' } })), 'הסניפים והנכסים שלי'),
      U.colorMap ? li(h('span', { class: 'sw2' }, h('span', { style: { width: '9px', height: '9px', borderRadius: '50%', background: tok['ui-tone-pink'], boxShadow: '0 0 0 1.5px #ffffff' } })), 'חנות (מעבר עכבר — השם)') : null,
      h('hr'),
      li(line(U.colorMap ? '#ffcf4d' : U.pal.r_highway), 'כביש הטבעת'),
      U.colorMap ? null : li(line(U.pal.r_avenue), 'שדרה'),
      U.colorMap ? null : li(line(U.pal.r_street), 'רחוב'),
      li(line(U.pal.gps), 'מסלול ה-GPS'),
      li(line(U.pal.gpsMission), 'מסלול המשימה'),
      U.colorMap ? h('div', { class: 'lg-g' }, ...(U.tiles && U.tiles.night ? [['#2c4a3c', 'דשא'], ['#1c55a0', 'ים'], ['#5d5a68', 'שדות'], ['#ffc67d', 'רחוב מואר']] : [['#9fd05c', 'דשא'], ['#2f9fc8', 'מים'], ['#ecca62', 'שדות'], ['#6b9a45', 'יער'], ['#f3e0ae', 'חול']]).map(([c, t]) => h('span', {}, h('i', { style: { background: c } }), t))) : null,
      ]),
    ].filter(Boolean));
  }

  function resize() {
    const r = root.getBoundingClientRect();
    const w = Math.max(320, Math.round(r.width || innerWidth)), hh = Math.max(240, Math.round(r.height || innerHeight));
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    if (w !== V.w || hh !== V.h || dpr !== V.dpr) {
      V.w = w; V.h = hh; V.dpr = dpr; V.pan = null;
      cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr);
      V.dirty = true;
    }
  }
  const bounds = () => (U.map && U.map.bounds) || [0, 0, 4000, 4000];
  const fitScale = () => { const b = bounds(); return Math.min(V.w / (b[2] - b[0] + 300), V.h / (b[3] - b[1] + 300)); };
  const clampView = () => {
    V.s = clamp(V.s, fitScale() * 0.85, 3.2);
    // המרכז — כך שהתצוגה לא בורחת הרבה מעבר לעיר
    const hx = V.w / 2 / V.s, hz = V.h / 2 / V.s, m = 250;
    const [x0, z0, x1, z1] = bounds();
    V.x = hx * 2 > x1 - x0 + 2 * m ? (x0 + x1) / 2 : clamp(V.x, x0 - m + hx, x1 + m - hx);
    V.z = hz * 2 > z1 - z0 + 2 * m ? (z0 + z1) / 2 : clamp(V.z, z0 - m + hz, z1 + m - hz);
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
  cv.addEventListener('pointerleave', () => { if (V.mouse) { V.mouse = null; V.dirty = true; } });
  cv.addEventListener('pointermove', (e) => {
    const [x, y] = localXY(e);
    if (y > V.h - 60 && !drag && root.classList.contains('nokeys')) showKeys(true);
    if (!drag) { const o = V.mouse && hotAt(V.mouse[0], V.mouse[1]), n = hotAt(x, y); V.mouse = [x, y]; if ((o && o.q) !== (n && n.q)) { cv.style.cursor = n ? 'pointer' : ''; V.dirty = true; } return; }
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
    // לחיצה על סמל דלת — היעד הוא הדלת עצמה; על "8 חנויות" — מתקרבים אליהן
    const o = hotAt(sx, sy);
    if (doorsShown() || o) {
      if (o && o.q.many) { const f = { x: V.x, z: V.z, s: V.s }; V.s = Math.min(3.2, V.s * 2); V.x = o.q.x + covered() / 2 / V.s; V.z = o.q.z; clampView(); const t = { x: V.x, z: V.z, s: V.s }; if (!U.test) { Object.assign(V, f); V.anim = { from: f, to: t, t0: performance.now() }; } V.mouse = null; V.dirty = true; return; }
      let best = null, bd = o ? 13 : 9;
      for (const r of o ? o.q.l : doors) { const [x, y] = toScreen(c, r.x, r.z); const d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; best = r; } }
      if (best) { U.setGps(gpsTargetOf(U, best), { user: true, label: best.name }); pick = best; list.reveal(best); V.dirty = true; return; }
    }
    const [wx, wz] = toWorld(c, sx, sy);
    const b = bounds();
    if (wx < b[0] || wz < b[1] || wx > b[2] || wz > b[3]) return;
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
    if (e && e.shiftKey && (code === 'Enter' || code === 'NumpadEnter')) { if (!e.repeat) callCab(); return true; }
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
    const td = performance.now();
    const g = cv.getContext('2d');
    const c = cam();
    V.dirtyN = (V.dirtyN || 0) + 1; V.marks = U.allMarkers();
    const M = U.map;
    if (M) { drawBase(g, M, c, U.pal, { dpr: V.dpr, roadScale: 0.9, tiles: U.tiles });
      V.miss = c.miss; }
    else { g.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); g.fillStyle = U.pal.land; g.fillRect(0, 0, V.w, V.h); }
    const route = U.gpsRoute();
    if (route) drawRoute(g, c, route.pts, route.mission ? U.pal.gpsMission : U.pal.gps, { dpr: V.dpr, width: U.colorMap ? Math.max(5.5, 9 * Math.sqrt(V.s)) : Math.max(4, 7 * Math.sqrt(V.s)), dash: true, halo: U.pal.halo });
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
    const Bw = bounds(), [ax, ay] = toScreen(c, Bw[0], Bw[1]), [bx, by] = toScreen(c, Bw[2], Bw[3]);
    g.strokeStyle = 'rgba(255,255,255,.08)';
    g.lineWidth = 1;
    if (!U.colorMap) g.strokeRect(ax, ay, bx - ax, by - ay);
    if (!M) return;
    // ===== שמות וסמלים: כל שם במקום פנוי (גם במפה הכהה) =====
    // קודם תופסים מקום הפאנלים, השחקן, היעדים, הדמויות והסמלים; אחר כך השמות, מהחשוב: רובעים, דמויות, מקומות, תחנות.
    const taken = panels(), all = !list.only, figs = U.colorMap && U.tiles, vis = (x, y) => x > -40 && y > -40 && x < V.w + 40 && y < V.h + 40;
    const P0 = U.playerPose(); if (P0) { const [x, y] = toScreen(c, P0.x, P0.z); taken.push([x - 22, y - 22, x + 22, y + 22]); }
    g.font = `800 14px ${tok['tc-font']}`;
    for (const m of V.marks) { const [x, y] = toScreen(c, m.x, m.z), w = m.label ? g.measureText(m.label).width / 2 + 4 : 0; taken.push([x - 14, y - 14, x + 14, y + 14]); if (w) taken.push([x - w, y - 32, x + w, y - 13]); }
    const F = figs && all ? drawFigures(g, c, M, taken) : [], r = clamp(8 + V.s * 5, 9, 14), shown = [];
    if (all) for (const p of M.pois.slice().sort((a, b) => !!b.big - !!a.big || a.z - b.z)) {
      if (p.fig === V.dirtyN || (figs && V.s < FAR_S && !p.big && !p.key)) continue;
      const [x, y] = toScreen(c, p.x, p.z); if (!vis(x, y)) continue;
      const R = p.icon ? (p.big ? r + 2 : r) : 0, a = [x - R, y - R, x + R, y + R];
      if (p.icon) { if (V.s < FAR_S && hits(taken, a)) continue; U.hud.poiDot(g, x, y, p, R); taken.push(a); }
      shown.push([p, x, y, R]);
    }
    hot = []; drawOwned(g, c, taken);
    const st = []; // תחנות הרכבת
    if (V.s > 0.75 && all) for (const q of M.railStations) {
      const [x, y] = toScreen(c, q.x, q.z); if (!vis(x, y)) continue;
      g.fillStyle = tok['tc-ink']; g.strokeStyle = rgba(tok['tc-bg'], 0.9); g.lineWidth = 2;
      g.beginPath(); g.roundRect(x - 5, y - 5, 10, 10, 2); g.fill(); g.stroke();
      taken.push([x - 6, y - 6, x + 6, y + 6]); st.push([q, x, y]);
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (V.s < 0.9) {
      const fs = clamp(14 + V.s * 22, 15, 30);
      for (const d of M.districts) {
        if (d.n < 4 || d.fill) continue; // fill — "כל השאר", הרובע שמכסה את כל המפה
        const [x, y] = toScreen(c, d.lx, d.lz); if (!vis(x, y)) continue;
        g.font = `800 ${fs}px ${tok['tc-font']}`;
        const w = g.measureText(d.name).width / 2 + 5, h2 = fs * 0.62;
        const q = SPOTS.find(([dx, dy]) => free(taken, [x + dx * w - w, y + dy * fs - h2, x + dx * w + w, y + dy * fs + h2]));
        if (q) label(g, d.name, x + q[0] * w, y + q[1] * fs, fs, '#fff4cf', 800);
      }
    }
    figureNames(g, F, taken);
    for (const [p, x, y, R] of shown) if (V.s > 0.42 ? p.icon || V.s > 0.8 : figs && p.big) poiName(g, x, y, p, R, taken);
    if (V.s > 0.9) for (const [q, x, y] of st) nameBeside(g, q.name, x, y, 9, 12, taken);
    drawDoors(g, c, taken);
    if (U.colorMap && !list.only) streetNames(g, c, M, taken);
    // סמנים
    for (const m of V.marks) {
      const [x, y] = toScreen(c, m.x, m.z);
      U.hud.markerDot(g, x, y, m, 11);
      if (U.colorMap && m.label && !(pick && Math.hypot(m.x - pick.x, m.z - pick.z) < 8)) { g.textAlign = 'center'; label(g, m.label, x, y - 22, 14, '#fff4cf', 800); } else if (m.label && !(pick && Math.hypot(m.x - pick.x, m.z - pick.z) < 8)) {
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
      g.fillStyle = rgba(tok['tc-blue'], (U.colorMap ? 0.42 : 0.18) + 0.08 * Math.sin(t * 3));
      g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.fill();
      if (U.colorMap) { g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.stroke(); }
      g.rotate(P.heading || 0);
      g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 8;
      g.fillStyle = tok['tc-ink'];
      if (U.colorMap) { g.beginPath(); g.moveTo(0, -16); g.lineTo(12, 12); g.lineTo(0, 7); g.lineTo(-12, 12); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#0f55c4'; g.fill(); } else {
      g.beginPath(); g.moveTo(0, -13); g.lineTo(9.5, 10); g.lineTo(0, 5.5); g.lineTo(-9.5, 10); g.closePath(); g.fill();
      g.shadowBlur = 0;
      g.strokeStyle = tok['tc-blue']; g.lineWidth = 2; g.stroke(); }
      g.restore();
    }
    drawPick(g, c); drawHover(g);
    V.drawMs = performance.now() - td;
  }

  // ===== המפה הצבעונית =====
  const hits = (taken, a) => { for (const b of taken) if (a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) return true; return false; };
  const free = (taken, a) => { if (hits(taken, a)) return false; taken.push(a); (taken.names || (taken.names = [])).push(a); return true; }; // names — רק השמות: דלת זזה מהם
  // הפאנלים שמכסים את המפה — שם לא כותבים שמות (נמדד פעם אחת בפתיחה ובשינוי גודל)
  function panels() {
    if (!V.pan) { const b = root.getBoundingClientRect(), k = b.width ? V.w / b.width : 1; V.pan = [list.el, legend, infoEl, ...ui.querySelectorAll(root.classList.contains('nokeys') ? '.title, .zoom' : '.title, .keys, .zoom'), ...document.querySelectorAll('.tcui .helpl .kb-row.f1')].map((e) => e.getBoundingClientRect()).filter((q) => q.width).map((q) => [(q.left - b.left) * k - 4, (q.top - b.top) * k - 4, (q.right - b.left) * k + 4, (q.bottom - b.top) * k + 4]); const O = 1e5; V.pan.push([-O, -O, 4, O], [V.w - 4, -O, O, O], [-O, -O, O, 4], [-O, V.h - 4, O, O]); } // וגם שפת המסך: שם לא נחתך
    return V.pan.slice();
  }
  function label(g, s, x, y, px, col = '#ffffff', w = 700) {
    g.font = `${w} ${px}px ${tok['tc-font']}`; g.lineJoin = 'round'; g.lineWidth = px * 0.36; g.strokeStyle = 'rgba(8,18,34,.94)';
    g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y);
  }
  // השם כבר כתוב ליד היעד או ליד המקום שנבחר
  const isPick = (p) => (pick && Math.hypot(p.x - pick.x, p.z - pick.z) < 45) || V.marks.some((m) => m.label && Math.hypot(p.x - m.x, p.z - m.z) < 45);
  // המקומות המפורסמים: דמות תלת־ממדית קטנה (map/minis.js) עומדת על המקום, עם השם מתחתיה. בזום שבו המבנה עצמו גדול — הדמות נעלמת
  const figOf = (p) => { const s = U.tiles.sprite(p.id); return s && s.real * V.s < 62 ? s : null; };
  function drawFigures(g, c, M, taken) {
    const k = clamp(0.32 + V.s * 0.5, 0.38, 0.86), L = [];
    for (const p of M.pois) {
      const s = figOf(p); if (!s) continue;
      const [x, y] = toScreen(c, s.at ? s.at[0] : p.x, s.at ? s.at[1] : p.z); // במקום של המבנה עצמו, לא של הכניסה אליו
      if (x < -90 || y < -60 || x > V.w + 90 || y > V.h + 120) continue;
      const hh = k * (p.big ? 1 : 0.82), f = { p, s, x, y, k: hh, a: [x - s.ax * hh, y - s.ay * hh, x + (s.w - s.ax) * hh, y + (s.h - s.ay) * hh] };
      if (V.s < FAR_S && !p.big && L.some((q) => Math.abs(q.x - x) < 46 && Math.abs(q.y - y) < 40)) continue; // צפוף — רק הגדול
      L.push(f);
    }
    L.sort((a, b) => a.y - b.y);
    for (const f of L) { g.drawImage(f.s.b, f.a[0], f.a[1], f.s.w * f.k, f.s.h * f.k); taken.push([f.a[0] + 6, f.a[1] + 6, f.a[2] - 6, f.a[3] - 4]); }
    for (const f of L) f.p.fig = V.dirtyN;
    return L;
  }
  function figureNames(g, L, taken) {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const f of L) {
      if (isPick(f.p)) continue;
      const px = Math.round(clamp(12 + V.s * 3, 13, 15)); g.font = `700 ${px}px ${tok['tc-font']}`;
      const w = g.measureText(f.p.name).width / 2 + 3, y = f.a[3] + px * 0.42;
      if (free(taken, [f.x - w, y - px * 0.6, f.x + w, y + px * 0.6])) label(g, f.p.name, f.x, y, px, '#fff4cf');
    }
  }
  // השם משמאל לסמל; תפוס — מימין, מתחת או מעל; אין מקום — בלי שם (הסמל נשאר)
  function nameBeside(g, s, x, y, o, px, taken) {
    g.font = `700 ${px}px ${tok['tc-font']}`; g.textBaseline = 'middle';
    const w = g.measureText(s).width, h2 = px * 0.62;
    if (free(taken, [x - o - w, y - h2, x - o, y + h2])) { g.textAlign = 'right'; label(g, s, x - o, y, px); return; }
    if (free(taken, [x + o, y - h2, x + o + w, y + h2])) { g.textAlign = 'left'; label(g, s, x + o, y, px); return; }
    g.textAlign = 'center';
    for (const dy of [o + h2 - 2, -(o + h2 - 2)]) if (free(taken, [x - w / 2, y + dy - h2, x + w / 2, y + dy + h2])) { label(g, s, x, y + dy, px); return; }
  }
  const poiName = (g, x, y, p, R, taken) => { if (!isPick(p)) nameBeside(g, p.name, x, y, p.icon ? R + 6 : 0, Math.round(clamp(11 + V.s * 2, 12, 15)), taken); };
  // שמות הרחובות לאורך הכביש — רק מקרוב, כל שם פעם אחת באזור
  function streetNames(g, c, M, taken) {
    if (V.s < NEAR_S) return;
    const used = [], px = clamp(9 + V.s * 2.2, 12, 15);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const e of M.edges) {
      if (!e.name || !e.pts || e.cls === 'dirt') continue;
      const p0 = e.pts[0], p1 = e.pts[e.pts.length - 1], n = e.pts.length - 1;
      g.font = `700 ${px}px ${tok['tc-font']}`;
      const w = g.measureText(e.name).width;
      if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * V.s < w * 0.9) continue; // הרחוב קצר מהשם
      // האמצע, ואם תפוס — שליש או שני שלישים; נבדקות חמש נקודות לאורך השם
      let x = 0, y = 0, t = 0, ok = false;
      for (const f of [0.5, 0.33, 0.67]) {
        const i = Math.min(n - 1, Math.floor(n * f)), a = e.pts[i], b = e.pts[i + 1]; [x, y] = toScreen(c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        if (x < 0 || y < 0 || x > V.w || y > V.h || used.some((q) => Math.hypot(q[1] - x, q[2] - y) < (q[0] === e.name ? 420 : 70))) continue;
        t = Math.atan2(b[1] - a[1], b[0] - a[0]); if (t > Math.PI / 2) t -= Math.PI; if (t < -Math.PI / 2) t += Math.PI;
        const R = [-0.46, -0.23, 0, 0.23, 0.46].map((k) => { const X = x + Math.cos(t) * w * k, Y = y + Math.sin(t) * w * k; return [X - 8, Y - 8, X + 8, Y + 8]; });
        if (R.some((q) => hits(taken, q))) continue;
        ok = true; taken.push(...R); break;
      }
      if (!ok) continue;
      used.push([e.name, x, y]);
      g.save(); g.translate(x, y); g.rotate(t); label(g, e.name, 0, 0, px, '#ffffff', 700); g.restore();
    }
  }

  // ===== הדלתות =====
  // מבנה שנכנסים אליו — עיגול קטן עם דלת. חנות — נקודה עדינה; כמה חנויות צפופות — תווית אחת ("8 חנויות", לחיצה מקרבת).
  // בזום מלא (DOOR_FULL) — כל חנות עם סמל דלת. מעבר עכבר — השמות. הקיבוץ לפי רשת בעולם, כך שהוא לא קופץ בגרירה.
  // עסקים וסניפים של השחקן (mine ברשימת המקומות — destinations.js): נקודת זהב בכל זום, ומקרוב הלוגו במסגרת זהב. לבית ולמוסכים יש סמל משלהם
  const isMine = (p) => (p.mine && p.src !== 'special') || !!p.sign; // sign — הקניון, כשיש בו סניף שלך (destinations.js)
  let groups = { key: '', list: [] };
  function doorGroups() {
    const full = V.s >= DOOR_FULL, cell = full ? 0 : 2 ** Math.ceil(Math.log2(100 / V.s)), key = cell + ':' + doors.length + ':' + doors.reduce((n, p) => n + (isMine(p) ? 1 : 0), 0) + ':' + (doors[0] ? doors[0].id : '');
    if (groups.key === key) return groups.list;
    const by = new Map(), out = [];
    for (const p of doors) {
      if (isMine(p)) { out.push({ x: p.x, z: p.z, l: [p], mine: true }); continue; } // בבעלות השחקן — תמיד לבד, לא נבלע בקבוצה
      if (p.src !== 'shop' || !cell) { out.push({ x: p.x, z: p.z, l: [p], shop: p.src === 'shop' }); continue; }
      const k = Math.floor(p.x / cell) + ':' + Math.floor(p.z / cell); let q = by.get(k); if (!q) by.set(k, (q = [])); q.push(p);
    }
    for (const l of by.values()) {
      if (l.length < 3) for (const p of l) out.push({ x: p.x, z: p.z, l: [p], shop: true });
      else out.push({ x: l.reduce((a, p) => a + p.x, 0) / l.length, z: l.reduce((a, p) => a + p.z, 0) / l.length, l, shop: true, many: true });
    }
    groups = { key, list: out };
    return out;
  }
  // הלוגו של העסק, מאותו צייר של אפליקציית הנכסים (מצויר פעם אחת, ברקע — ולכן מציירים שוב אחרי רגע)
  const logos = new Map();
  function mineLogo(p) {
    if (!logosReady()) { loadLogos(() => { V.dirty = true; }); return null; }
    let c = logos.get(p.brand);
    if (!c) { c = logoEl(p.brand, 40, 26, null, p.name, 'bz-logo', 'map'); logos.set(p.brand, c); for (const t of [120, 600]) setTimeout(() => { V.dirty = true; }, t); }
    return c;
  }
  let hot = []; // מה שמצויר עכשיו ואפשר להצביע עליו: { x, y, hw, hh, q }
  // הנכסים והסניפים שלך — לפני השמות: נקודת זהב לא מכסה שם, ולוגו (מקרוב) תופס מקום; כשאין לו מקום — נקודה
  function drawOwned(g, c, taken) {
    const near = V.s >= DOOR_S, all = doorGroups(), lots = V.s < 0.3 && all.reduce((n, q) => n + (q.mine ? 1 : 0), 0) > 120, r = lots ? 2 : V.s < 0.3 ? 3.4 : near ? 5.5 : 4.4, dots = []; // lots — רשתות שלמות: נקודות קטנות, שהעיר העתיקה לא תהיה כתם
    for (const q of all) {
      if (!q.mine) continue;
      const [x, y] = toScreen(c, q.x, q.z); if (x < -20 || y < -20 || x > V.w + 20 || y > V.h + 20) continue;
      const p = q.l[0], w = 36, hh = 23, a = [x - w / 2 - 2, y - hh / 2 - 2, x + w / 2 + 2, y + hh / 2 + 2], logo = near && p.brand && !hits(taken, a) && mineLogo(p);
      if (!logo) { dots.push([x, y]); hot.push({ x, y, hw: r + 2, hh: r + 2, q }); continue; }
      taken.push(a);
      const plate = () => { g.beginPath(); g.roundRect(x - w / 2, y - hh / 2, w, hh, 5); };
      plate(); g.strokeStyle = '#14202e'; g.lineWidth = 5; g.stroke();
      g.save(); g.clip(); g.drawImage(logo, x - w / 2, y - hh / 2, w, hh); g.restore();
      plate(); g.strokeStyle = MINE; g.lineWidth = 2.2; g.stroke();
      hot.push({ x, y, hw: w / 2, hh: hh / 2, q });
    }
    for (const [rad, col] of [[r + (lots ? 0.8 : 1.6), '#14202e'], [r, MINE]]) { g.fillStyle = col; g.beginPath(); for (const [x, y] of dots) { g.moveTo(x + rad, y); g.arc(x, y, rad, 0, Math.PI * 2); } g.fill(); }
  }
  function drawDoors(g, c, taken) {
    if (!doorsShown()) return;
    const names = list.only && V.s >= 0.42, L = [];
    for (const q of doorGroups()) { if (q.mine) continue; const [x, y] = toScreen(c, q.x, q.z); if (x > -20 && y > -20 && x < V.w + 20 && y < V.h + 20) L.push([q, x, y]); }
    L.sort((a, b) => !!b[0].shop - !!a[0].shop || !!a[0].many - !!b[0].many); // המבנים אחרונים — מעל החנויות
    g.textBaseline = 'middle';
    for (let [q, x, y] of L) {
      const p = q.l[0], col = tok['ui-tone-' + p.tone] || tok['tc-mut'];
      if (q.many) {
        const t = q.l.length + ' חנויות'; g.font = `700 11.5px ${tok['tc-font']}`;
        const w = g.measureText(t).width / 2 + 7, spot = [0, 20, -20, 38, -38].find((d) => !hits(taken, [x - w, y + d - 9, x + w, y + d + 9])), long = spot !== undefined, hw = long ? w : 10; // לא מעל שם או סמל
        if (long) y += spot; else if (hits(taken, [x - 10, y - 9, x + 10, y + 9])) continue;
        taken.push([x - hw, y - 9, x + hw, y + 9]);
        g.fillStyle = 'rgba(16,28,44,.78)'; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1;
        g.beginPath(); g.roundRect(x - hw, y - 9, 2 * hw, 18, 9); g.fill(); g.stroke();
        g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.fillText(long ? t : String(q.l.length), x, y + 0.5);
        hot.push({ x, y, hw, hh: 9, q });
      } else if (q.shop && V.s < DOOR_FULL) {
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 3.9, 0, Math.PI * 2); g.fill();
        g.fillStyle = col; g.beginPath(); g.arc(x, y, 2.7, 0, Math.PI * 2); g.fill();
        hot.push({ x, y, hw: 6, hh: 6, q });
      } else {
        const r = q.shop ? 6 : 8, spot = taken.names && [[0, 0], [0, -14], [0, 14], [0, -22], [0, 22], [-22, 0], [22, 0]].find(([a, b]) => !hits(taken.names, [x + a - r, y + b - r, x + a + r, y + b + r])); // סמל של דלת לא מכסה שם
        if (spot) { x += spot[0]; y += spot[1]; }
        g.fillStyle = 'rgba(16,28,44,.9)'; g.strokeStyle = q.shop ? 'rgba(255,255,255,.7)' : '#ffffff'; g.lineWidth = q.shop ? 1 : 1.5;
        g.beginPath(); if (q.shop) g.roundRect(x - r, y - r, 2 * r, 2 * r, 3.5); else g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
        drawIcon(g, V.s < DOOR_S && !q.shop ? p.icon : 'door', x - r * 0.72, y - r * 0.72, r * 1.44, col, 2.3);
        if (names && !q.shop) nameBeside(g, p.name, x, y, r + 5, 12, taken);
        hot.push({ x, y, hw: r + 1, hh: r + 1, q });
      }
    }
  }
  const hotAt = (x, y) => { for (let i = hot.length - 1; i >= 0; i--) { const h0 = hot[i]; if (Math.abs(x - h0.x) <= h0.hw && Math.abs(y - h0.y) <= h0.hh) return h0; } return null; };
  // מעבר עכבר: השמות של מה שמתחת לסמן
  function drawHover(g) {
    const o = V.mouse && !drag && hotAt(V.mouse[0], V.mouse[1]);
    if (!o) return;
    const N = [...new Set(o.q.l.map((p) => p.name + (isMine(p) ? ' · ' + (p.sign || 'שלך') : '')))], rows = N.slice(0, 7); if (N.length > 7) rows.push('ועוד ' + (N.length - 7));
    g.save(); g.direction = 'rtl'; g.font = `600 13px ${tok['tc-font']}`;
    const w = Math.max(...rows.map((t) => g.measureText(t).width)) + 22, hh = rows.length * 19 + 10, x = clamp(o.x - w / 2, 6, V.w - w - 6), y = o.y - o.hh - hh - 8 > 6 ? o.y - o.hh - hh - 8 : o.y + o.hh + 8;
    g.fillStyle = 'rgba(12,22,36,.95)'; g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; g.beginPath(); g.roundRect(x, y, w, hh, 8); g.fill(); g.stroke();
    g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
    rows.forEach((t, i) => g.fillText(t, x + w - 11, y + 15 + i * 19));
    g.restore();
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

  // שורת המקשים למטה מכסה חלק מהמפה: היא נעלמת אחרי 6 שניות, וחוזרת כשהעכבר מתקרב לתחתית
  let keysT = 0;
  function showKeys(on) {
    clearTimeout(keysT); keysT = 0;
    if (root.classList.contains('nokeys') === on) { root.classList.toggle('nokeys', !on); V.pan = null; V.dirty = true; }
    if (on && !U.test) keysT = setTimeout(() => showKeys(false), 6000);
  }

  function callCab() {
    const g = U.gpsTarget(); if (!g) return false; const r = pick && Math.hypot(pick.x - g.x, pick.z - g.z) < 1 ? pick : null;
    const dest = { x: g.x, z: g.z, name: r ? r.name : g.user ? g.label : null, via: g.via || undefined, nx: r ? r.nx : undefined, nz: r ? r.nz : undefined }; if (U.closeMap) U.closeMap(); U.api('taxi', 'open', { dest }); return true;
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
    V.pan = null;
    // "מונית לכאן" (r10-taxi): על היעד שסימנת, או על המטרה של המשימה. במקלדת — Shift+Enter
    const cab = route && U.ctx.api('taxi') ? h('button', { type: 'button', class: 'cab tc-interactive', on: { click: (e) => { e.currentTarget.blur(); callCab(); } } }, iconEl('taxi', 24, '#171204', 'ico', 2.2), 'מונית לכאן', h('span', { class: 'keycap', text: 'Shift+Enter' })) : null;
    infoEl.replaceChildren(...rows.map(([a, b]) => h('div', { class: 'r' }, h('span', { text: a }), h('span', { text: b }))), ...(cab ? [cab] : []));
  }

  return {
    root,
    open() {
      V.open = true; showKeys(true);
      root.classList.add('on');
      resize();
      const P = U.playerPose();
      if (P) { V.x = P.x; V.z = P.z; }
      V.s = Math.max(fitScale() * 1.6, 0.34);
      clampView();
      if (!legend.firstChild || V.styleRev !== U.mapStyleRev) { V.styleRev = U.mapStyleRev; buildLegend(); }
      V.anim = null;
      list.reset();
      list.reload();
      updateInfo();
      V.dirty = true;
    },
    close() {
      V.open = false; clearTimeout(keysT); root.classList.remove('on'); drag = null; V.anim = null;
      const a = document.activeElement;
      if (a && a !== document.body && root.contains(a) && typeof a.blur === 'function') a.blur();
    },
    /** הכנה מראש ברקע (כשעומדים): true — הכול מוכן */
    warm(deadline) { if (!legend.firstChild) { V.styleRev = U.mapStyleRev; buildLegend(); return false; } return list.warm(deadline); },
    get isOpen() { return V.open; },
    get miss() { return V.miss; },
    get owned() { return hot.filter((o) => o.q.mine).length; }, // כמה סימוני "שלך" מצוירים עכשיו
    get drawMs() { return V.drawMs || 0; }, // כמה משבצות חסרו בציור האחרון
    key,
    typeKey,
    esc: () => list.esc(),
    focusList() { list.focus(); },
    places: () => list.items(),
    /** הגיעה משבצת — רק ציור מחדש */
    redraw() { V.dirty = true; },
    restyle() { V.styleRev = -1; if (V.open) { V.styleRev = U.mapStyleRev; buildLegend(); } },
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
