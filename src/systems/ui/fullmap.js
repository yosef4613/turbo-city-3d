// המפה המלאה (M): כל העיר בקנבס — זום (גלגלת / + −), גרירה, לחיצה = יעד ← GPS על הכבישים, לחיצה ימנית = ביטול.
// במקלדת: חצים — הזזה, Enter — יעד במרכז, Backspace — ביטול, M / Esc — סגירה.
// השמות: הרובעים (בזום רחוק), המקומות והתחנות (בזום קרוב). הציור — רק כשמשהו השתנה.
import { h, hiCanvas, clamp, rgba, nf1 } from './dom.js';
import { iconEl, drawIcon } from './icons.js';
import { drawBase, drawRoute, toScreen, toWorld } from './mapdata.js';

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
      h('span', {}, h('span', { class: 'keycap', text: 'גרירה' }), 'הזזה'),
      h('span', {}, h('span', { class: 'keycap', text: 'גלגלת' }), 'זום'),
      h('span', {}, h('span', { class: 'keycap', text: 'לחיצה ימנית' }), 'ביטול היעד'),
      h('span', {}, h('span', { class: 'keycap', text: 'M' }), h('span', { class: 'keycap', text: 'Esc' }), 'סגירה')),
  );
  root.append(cv, h('div', { class: 'vign' }), h('div', { class: 'cross' }), ui);

  const V = { x: 2000, z: 2000, s: 0.3, w: 0, h: 0, dpr: 1, dirty: true, open: false, anim: null };
  let drag = null;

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
      li(disc('fuel', 'gold'), 'תחנת דלק'),
      li(disc('cross', 'red'), 'בית חולים'),
      li(disc('badge', 'blue'), 'משטרה'),
      li(disc('anchor', 'teal'), 'מרינה ונמל'),
      li(disc('plane', 'blue'), 'שדה התעופה'),
      li(disc('fish', 'teal'), 'דיג'),
      li(disc('flag', 'red'), 'מסלול המירוצים'),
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
  cv.addEventListener('contextmenu', (e) => { e.preventDefault(); U.setGps(null, { user: true }); V.dirty = true; });
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const [x, y] = localXY(e);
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
      if (Math.hypot(tx - sx, ty - sy) < 18) { U.setGps(null, { user: true }); V.dirty = true; return; }
    }
    const [wx, wz] = toWorld(c, sx, sy);
    if (wx < 0 || wz < 0 || wx > 4000 || wz > 4000) return;
    U.setGps({ x: wx, z: wz }, { user: true });
    V.dirty = true;
  }

  function key(code) {
    if (!V.open) return false;
    const step = 90 / V.s;
    const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[code];
    if (m) { V.x += m[0] * step; V.z += m[1] * step; clampView(); V.dirty = true; root.classList.add('kb'); return true; }
    if (code === 'Equal' || code === 'NumpadAdd' || code === 'PageUp') { zoomBy(1.3); return true; }
    if (code === 'Minus' || code === 'NumpadSubtract' || code === 'PageDown') { zoomBy(1 / 1.3); return true; }
    if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') { clickAt(V.w / 2, V.h / 2); root.classList.add('kb'); return true; }
    if (code === 'Backspace' || code === 'Delete') { U.setGps(null, { user: true }); V.dirty = true; return true; }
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
    if (V.s > 0.55) {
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
    for (const p of M.pois) {
      const [x, y] = toScreen(c, p.x, p.z);
      if (x < -40 || y < -40 || x > V.w + 40 || y > V.h + 40) continue;
      if (p.icon) U.hud.poiDot(g, x, y, p, p.big ? r + 3 : r);
      if (showLabels && (p.icon || V.s > 0.8)) {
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
    // סמנים
    for (const m of U.allMarkers()) {
      const [x, y] = toScreen(c, m.x, m.z);
      U.hud.markerDot(g, x, y, m, 11);
      if (m.label) {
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
      updateInfo();
      V.dirty = true;
    },
    close() {
      V.open = false; root.classList.remove('on'); drag = null;
      const a = document.activeElement;
      if (a && a !== document.body && root.contains(a) && typeof a.blur === 'function') a.blur();
    },
    get isOpen() { return V.open; },
    key,
    markDirty() { V.dirty = true; if (V.open) updateInfo(); },
    frame() {
      if (!V.open) return;
      resize();
      if (V.dirty || U.test) { V.dirty = false; draw(); }
    },
    view: () => ({ x: Math.round(V.x), z: Math.round(V.z), s: Math.round(V.s * 1000) / 1000 }),
    setView(x, z, s) { V.x = x; V.z = z; if (s) V.s = s; clampView(); V.dirty = true; },
    drawIcon,
  };
}
