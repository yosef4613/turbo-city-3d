// לוח השמיים: גובה, מהירות ירידה, חץ הרוח, ושורת הדרכה קצרה. DOM קטן, מתעדכן רק כשהערך משתנה.
import './sky.css';
const el = (c, t = 'div') => { const e = document.createElement(t); if (c) e.className = c; return e; };
export function createHud(host) {
  const root = el('skyhud'), box = el('sk-box'), alt = el('sk-alt', 'b'), u = el('sk-u'), rows = el('sk-rows'), wind = el('sk-wind'), arrow = el('', 'i'), wt = el('', 'span'), tip = el('sk-tip'), bar = el('sk-bar'), fill = el('', 'i'), last = {};
  u.textContent = 'מטר מעל הקרקע'; wind.append(arrow, wt); bar.append(fill); box.append(alt, u, bar, rows, wind); root.append(box, tip); host.appendChild(root);
  const set = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } }; let tipT = 0;
  return {
    veil(on) { set('veil', !!on, (v) => { root.style.visibility = v ? 'hidden' : ''; }); }, // מצלמת הטלפון ביד: המסך שלה נקי
    show(on) { set('on', !!on, (v) => root.classList.toggle('on', v)); if (!on) { tip.classList.remove('on'); tipT = 0; } },
    /** o: { alt, rows: [[שם, ערך]…], wind: {rel (רדיאנים ביחס למבט), v, text}, bar (0..1 או null), warn } */
    paint(o) {
      set('alt', Math.round(o.alt < 100 ? o.alt : Math.round(o.alt / 5) * 5), (v) => { alt.textContent = v; }); set('warn', !!o.warn, (v) => box.classList.toggle('warn', v));
      set('rows', o.rows.map((r) => r.join('\u0001')).join('\u0002'), () => { rows.replaceChildren(...o.rows.map(([a, b]) => { const r = el('sk-r'), n = el('', 'span'), v = el('', 'b'); n.textContent = a; v.textContent = b; r.append(n, v); return r; })); });
      set('bar', o.bar == null ? -1 : Math.round(o.bar * 100), (v) => { bar.style.display = v < 0 ? 'none' : ''; fill.style.transform = `scaleX(${Math.max(0, v) / 100})`; });
      set('w', o.wind ? Math.round(o.wind.rel * 15) : null, (v) => { wind.style.display = v == null ? 'none' : ''; if (v != null) arrow.style.transform = `rotate(${v / 15}rad)`; }); if (o.wind) set('wt', o.wind.text || `רוח ${Math.round(o.wind.v * 3.6)} קמ"ש`, (v) => { wt.textContent = v; });
    },
    tip(text, sec = 4) { set('tip', text, (v) => { tip.replaceChildren(); for (const [i, s] of String(v).split('*').entries()) { if (!s) continue; const e = el('', i % 2 ? 'b' : 'span'); e.textContent = s; tip.append(e); } }); tip.classList.add('on'); tipT = sec; },
    step(dt) { if (tipT > 0 && (tipT -= dt) <= 0) tip.classList.remove('on'); },
    text: () => ({ on: !!last.on, alt: alt.textContent, tip: tip.classList.contains('on') ? tip.textContent : '' }),
    dispose() { root.remove(); },
  };
}
