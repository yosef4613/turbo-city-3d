// המסך של הים העמוק: לוח הסירה עם הסונאר, תפריט הציוד (מקשים או עכבר), מד המתח במאבק, כרטיס הדג ומד המבחן.
// ה-DOM מתעדכן רק כשהטקסט השתנה.
import './sea.css';
import { createSonar } from './sonar.js';

const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
const set = (e, t) => { if (e._t !== t) { e._t = t; e.textContent = t; } };
const html = (e, t) => { if (e._t !== t) { e._t = t; e.innerHTML = t; } };
const on = (e, v) => { if (e._on !== v) { e._on = v; e.classList.toggle('on', !!v); } };

export function createSeaUi(ctx, rnd) {
  const root = el('div', 'sea-ui', ctx.el.hud); root.id = 'sea-ui';
  // ---------- לוח הסירה ----------
  const hud = el('div', 'sea-hud sp', root), hd = el('div', 'hd', hud), nm = el('b', '', hd), tm = el('span', '', hd), ov = el('div', 'ov', hud);
  const scr = el('div', 'scr', hud), sonar = createSonar(rnd); scr.appendChild(sonar.cv);
  const dep = el('div', 'dep', scr), rng = el('div', 'rng', scr), kv = el('div', 'kv', hud);
  const K = ['קשר', 'רוח בקשר', 'גלים במ׳', 'שמיים'].map((t) => { const d = el('div', '', kv), v = el('span', '', d); el('small', '', d, t); return v; });
  // ---------- מקשים, מצב, מאבק ----------
  const keys = el('div', 'sea-keys sp', root), status = el('div', 'sea-status sp', root), fight = el('div', 'sea-fight sp', root);
  const fTop = el('div', 'top', fight), fName = el('span', '', fTop), fDist = el('b', '', fTop), bar = el('div', 'bar', fight); el('u', '', bar); const fill = el('i', '', bar);
  const fRow = el('div', 'row', fight), fTip = el('span', '', fRow), fLean = el('span', 'lean', fRow);
  // ---------- תפריט הציוד ----------
  const tk = el('div', 'sea-tackle sp tc-interactive', root), tH = el('h3', '', tk), tS = el('div', 'sub', tk), rows = [], ROWS = ['חכה', 'פיתיון', 'משקולת', 'עומק'];
  const T = { open: false, sel: 0, cb: null };
  ROWS.forEach((t, i) => { const r = el('div', 'rw', tk); el('span', '', r, t); const a = el('button', '', r, '▶'), v = el('div', '', r), b = el('button', '', r, '◀'); a.onclick = () => T.cb && T.cb.change(i, -1); b.onclick = () => T.cb && T.cb.change(i, 1); r.onmouseenter = () => select(i); rows.push({ r, v }); });
  const od = el('div', 'od', tk), tip = el('div', 'tip', tk), go = el('button', 'go', tk); go.onclick = () => T.cb && T.cb.go();
  function select(i) { T.sel = (i + 4) % 4; rows.forEach((q, k) => q.r.classList.toggle('sel', k === T.sel)); }
  // ---------- כרטיס הדג, המבחן ----------
  const card = el('div', 'sea-catch sp', root), cN = el('div', 'n', card), cV = el('div', 'v', card), cR = el('div', 'r', card);
  const ex = el('div', 'sea-exam sp', root), eT = el('div', 't', ex), eG = el('div', 'g', ex), eM = el('div', 'm', ex);
  let cardT = 0;

  return {
    root, sonar,
    // s: null | { name, left (טקסט), over (null | {price, sum} — שעות נוספות), depth, knots, sea, full (סונאר מלא) }
    hud(s) { on(hud, !!s); if (!s) return; set(nm, s.name); set(tm, s.left || ''); on(ov, s.over); if (s.over) html(ov, `<span>₪${s.over.price} לכל שעה שמתחילה</span><b>עד עכשיו ₪${s.over.sum}</b>`); html(dep, `${s.depth < 10 ? s.depth.toFixed(1) : Math.round(s.depth)}<small>מ׳</small>`); set(rng, sonar.range() + ' מ׳'); set(K[0], s.knots.toFixed(1)); set(K[1], String(Math.round(s.sea.wind))); set(K[2], s.sea.wave.toFixed(1)); set(K[3], s.sea.sky); K[2].className = s.sea.wave >= 2.2 ? 'bad' : s.sea.wave >= 1.6 ? 'warn' : ''; K[3].className = s.sea.storm ? 'bad' : ''; },
    // [['F', 'לדוג'], …] | null
    keys(L) { on(keys, !!(L && L.length)); if (L) html(keys, L.map(([k, t]) => `<span>${k.split(' ').map((q) => `<kbd>${q}</kbd>`).join('')}${t}</span>`).join('')); },
    status(t, sub, bite) { on(status, !!t); if (t) { html(status, `${t}${sub ? `<small>${sub}</small>` : ''}`); status.classList.toggle('bite', !!bite); } },
    fight(f, name, elec) {
      on(fight, !!f); if (!f) return;
      set(fName, name); set(fDist, `${Math.round(f.dist)} מ׳ חוט`);
      const w = Math.round(Math.min(1, f.T / 1.02) * 100) + '%', c = f.T > 0.84 ? '#ff4b3a' : f.T > 0.62 ? '#ffc53d' : '#3ecf7a';
      if (fill._w !== w) { fill._w = w; fill.style.width = w; } if (fill._c !== c) { fill._c = c; fill.style.background = c; }
      set(fTip, f.T > 0.84 ? 'לשחרר!' : elec ? 'F — הסליל החשמלי: מושך / עוצר' : 'להחזיק F — לגלגל'); fTip.style.color = f.T > 0.84 ? '#ff8a7c' : '';
      set(fLean, f.big && Math.abs(f.side) > 0.4 ? (f.side > 0 ? 'הדג מושך ימינה — A' : 'הדג מושך שמאלה — D') : '');
    },
    // תפריט הציוד: o = { title, sub, rows: [[שם, פירוט]…×4], odds: [{name, pct}], tip, go }
    tackle(o, cb) { const was = T.open; T.open = !!o; on(tk, T.open); T.cb = cb || null; if (!o) return; if (!was) { select(1); try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* */ } } set(tH, o.title); set(tS, o.sub); o.rows.forEach(([a, b], i) => html(rows[i].v, `${a}<small>${b || ''}</small>`)); html(od, o.odds.map((q) => `<div><b>${Math.round(q.pct)}%</b>${q.name}</div>`).join('')); set(tip, o.tip || ''); set(go, o.go); },
    get open() { return T.open; }, get sel() { return T.sel; }, select,
    catch(c) { if (!c) { cardT = 0; on(card, false); return; } set(cN, `${c.name} · ${c.sizeName}`); html(cV, `<div>${c.len} ס״מ<small>אורך</small></div><div>${c.kg}<small>משקל</small></div><div>₪${c.value}<small>${c.keep ? 'שווי' : 'מענק'}</small></div>`); set(cR, c.note); cR.className = 'r' + (c.record ? ' rec' : ''); on(card, true); cardT = c.sec || 4.5; },
    exam(e) { on(ex, !!e); if (!e) return; set(eT, e.time); html(eG, Array.from({ length: e.n }, (_, i) => `<i class="${i < e.done ? 'ok' : i === e.done ? 'now' : ''}"></i>`).join('')); set(eM, e.text); eM.className = 'm' + (e.bad ? ' bad' : ''); },
    tick(dt) { if (cardT > 0) { cardT -= dt; if (cardT <= 0) on(card, false); } },
    dispose() { root.remove(); },
  };
}
