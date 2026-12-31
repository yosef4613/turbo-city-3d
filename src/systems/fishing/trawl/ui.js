// דיג ברשת — המסך: הוראה אחת בכל רגע עם המקש שלה, מד אחד עם אזור ירוק, מכ"ם של הדגים והסלעים, וכרטיס השלל. ה-DOM משתנה רק כשהערך משתנה.
import './trawl.css';
const el = (t, c, p) => { const e = document.createElement(t); if (c) e.className = c; if (p) p.appendChild(e); return e; };
const num = (n) => new Intl.NumberFormat('he-IL').format(Math.round(n));

export function createUi(ctx) {
  const root = el('div', 'trw', ctx.el.hud); root.id = 'trawl-ui';
  const map = el('div', 'trw-map p', root), cv = el('canvas', '', map), kv = el('div', 'kv', map), K = ['קשר', 'עומק במ׳', 'ק״ג במחסן'].map((t) => { const d = el('div', '', kv), b = el('b', '', d); el('small', '', d).textContent = t; return b; }); cv.width = 424; cv.height = 300;
  const box = el('div', 'trw-box p', root), t = el('div', 't', box), kb = el('kbd', '', t), tx = el('span', '', t), sub = el('div', 's', box), bar = el('div', 'trw-bar', box), zone = el('u', '', bar), pin = el('i', '', bar), bar2 = el('div', 'trw-bar trw-bar2 fill', box), pin2 = el('i', '', bar2), lbl = el('div', 'trw-lbl', box), la = el('span', '', lbl), lb = el('span', '', lbl), sort = el('div', 'trw-sort', box), sA = el('div', '', sort), sB = el('div', '', sort);
  sA.innerHTML = '<kbd>←</kbd>לארגז עם הקרח'; sB.innerHTML = 'בחזרה לים<kbd>→</kbd>';
  const tag = el('div', 'trw-tag p', root), tagB = el('b', '', tag), tagS = el('small', '', tag); tag.style.display = 'none';
  const card = el('div', 'trw-card p', root), last = {}, put = (k, v, f) => { if (last[k] === v) return; last[k] = v; f(v); }, vis = (e, v) => { e.style.display = v ? '' : 'none'; }; let cardT = 0;
  const g = cv.getContext('2d');
  return {
    root,
    show(v) { put('on', !!v, (q) => root.classList.toggle('on', q)); },
    map(v) { put('map', !!v, (q) => { vis(map, q); document.body.classList.toggle('trawl-map', q); }); }, // המכ"ם במקום המפה הקטנה
    say(k, text, s = '', o = {}) { put('box', !!text, (v) => vis(box, v)); put('k', k || '', (v) => { kb.textContent = v; vis(kb, v); }); put('t', text || '', (v) => { tx.textContent = v; }); put('s', s, (v) => { sub.textContent = v; vis(sub, v); }); put('r', !!o.red, (v) => box.classList.toggle('red', v)); put('d', !!o.down, (v) => kb.classList.toggle('down', v)); },
    /** מד עם אזור ירוק [a, b] ומחוון v; fill — עוד פס דק של מילוי. הכול 0–1 */
    gauge(v, a = 0, b = 0, fill = null, l = '', r = '') { put('g', v != null, (q) => vis(bar, q)); put('f', fill != null, (q) => vis(bar2, q)); put('lb', !!(l || r), (q) => vis(lbl, q)); if (v != null) { put('gz', a.toFixed(3) + b.toFixed(3), () => { zone.style.left = a * 100 + '%'; zone.style.width = (b - a) * 100 + '%'; }); put('gv', Math.round(Math.min(1, Math.max(0, v)) * 250) / 250, (q) => { pin.style.left = q * 100 + '%'; }); } if (fill != null) put('fv', Math.round(Math.min(1, Math.max(0, fill)) * 200) / 200, (q) => { pin2.style.width = q * 100 + '%'; }); put('la', l, (q) => { la.textContent = q; }); put('lb2', r, (q) => { lb.textContent = q; }); },
    sort(v, hit = 0) { put('so', !!v, (q) => vis(sort, q)); put('sh', hit, (q) => { sA.className = q === -1 ? 'hit' : q === -2 ? 'miss' : ''; sB.className = q === 1 ? 'hit' : q === 2 ? 'miss' : ''; }); },
    /** שם הדג לידו, על השולחן. x, y — אחוזים מהמסך */
    tag(name, sub, x, y) { put('tg', name || '', (q) => { vis(tag, q); tagB.textContent = q; }); if (!name) return; put('ts', sub || '', (q) => { tagS.textContent = q; vis(tagS, q); }); tag.style.left = x.toFixed(1) + '%'; tag.style.top = y.toFixed(1) + '%'; },
    nums(kn, d, kg) { put('n0', kn.toFixed(1), (v) => { K[0].textContent = v; }); put('n1', String(Math.round(d)), (v) => { K[1].textContent = v; }); put('n2', num(kg), (v) => { K[2].textContent = v; }); },
    // o: { x, z, h, schools: [{x, z, r, k}], rocks: [{x, z}], net: [[x, z]…], home: {x, z}, range, t }
    radar(o) {
      const W = 424, H = 300, cx = W / 2, cy = 214, R = o.range, k = 196 / R, s = Math.sin(o.h), c = Math.cos(o.h), at = (x, z) => { const dx = x - o.x, dz = z - o.z; return [cx + (dx * c + dz * s) * k, cy + (-dx * s + dz * c) * k]; };
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0d4f86'); bg.addColorStop(1, '#062b52'); g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(150,215,255,.25)'; g.lineWidth = 2; for (const q of [0.33, 0.66, 1]) { g.beginPath(); g.arc(cx, cy, 196 * q, 0, 7); g.stroke(); }
      const sw = (o.t * 1.4) % 6.283; g.fillStyle = 'rgba(120,230,255,.10)'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 280, sw, sw + 0.6); g.fill();
      if (o.net && o.net.length > 1) { g.strokeStyle = '#ffb35c'; g.lineWidth = 3; g.beginPath(); o.net.forEach(([x, z], i) => { const [X, Y] = at(x, z); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); }
      for (const q of o.schools) { let [X, Y] = at(q.x, q.z); const d = Math.hypot(X - cx, Y - cy), far = d > 190; if (far) { X = cx + ((X - cx) / d) * 186; Y = cy + ((Y - cy) / d) * 186; } if (far) { const a = Math.atan2(Y - cy, X - cx); g.fillStyle = '#ffb52e'; g.save(); g.translate(X, Math.min(H - 14, Math.max(14, Y))); g.rotate(a); g.beginPath(); g.moveTo(14, 0); g.lineTo(-8, 10); g.lineTo(-8, -10); g.fill(); g.restore(); } else for (let i = 0; i < 26; i++) { const a = i * 2.4 + o.t * 0.4, r = Math.sqrt(i / 26) * q.r * k * (0.92 + 0.1 * Math.sin(o.t * 2 + i)); g.fillStyle = i % 3 ? '#ffb52e' : '#ff7a2e'; g.fillRect(X + Math.cos(a) * r - 4, Y + Math.sin(a) * r - 2, 9, 4); } }
      for (const q of o.rocks) { const [X, Y] = at(q.x, q.z); if (X < -10 || X > W + 10 || Y < -10 || Y > H + 10) continue; g.fillStyle = '#ff5b4a'; g.beginPath(); g.moveTo(X, Y - 13); g.lineTo(X + 13, Y + 10); g.lineTo(X - 13, Y + 10); g.fill(); g.fillStyle = '#fff'; g.fillRect(X - 2, Y - 5, 4, 8); g.fillRect(X - 2, Y + 5, 4, 3); }
      if (o.home) { let [X, Y] = at(o.home.x, o.home.z); const d = Math.hypot(X - cx, Y - cy); if (d > 186) { X = cx + ((X - cx) / d) * 186; Y = cy + ((Y - cy) / d) * 186; } g.fillStyle = '#7dffae'; g.beginPath(); g.arc(X, Math.min(H - 14, Y), 10, 0, 7); g.fill(); g.fillStyle = '#053'; g.fillRect(X - 5, Math.min(H - 14, Y) - 1, 10, 6); }
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx, cy - 17); g.lineTo(cx + 8, cy + 11); g.lineTo(cx - 8, cy + 11); g.fill();
    },
    card(o, sec = 9) { if (!o) { card.classList.remove('on'); cardT = 0; return; } card.innerHTML = ''; el('h4', '', card).textContent = o.title; const dl = el('dl', '', card); for (const [a, b] of o.rows) { el('dt', '', dl).textContent = a; el('dd', '', dl).textContent = b; } if (o.sum) { const q = el('div', 'sum', card); el('span', '', q).textContent = o.sum[0]; el('span', '', q).textContent = o.sum[1]; } if (o.note) el('div', 'n', card).textContent = o.note; root.classList.add('on'); last.on = true; card.classList.remove('on'); void card.offsetWidth; card.classList.add('on'); cardT = sec; },
    tick(dt) { if (cardT > 0 && (cardT -= dt) <= 0) card.classList.remove('on'); }, cardOn: () => cardT > 0,
    text: () => ({ key: last.k, text: last.t, sub: last.s, card: cardT > 0 ? card.textContent : null }), num, dispose() { document.body.classList.remove('trawl-map'); root.remove(); },
  };
}
