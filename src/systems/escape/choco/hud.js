// "המתכון האבוד" — מה שעל המסך: שמונה ריבועי המתכון, מה עושים עכשיו, H לרמז, והכפתורים של הזרוע ושל העוגיות. בסוף: כרטיס הפרס.
import './hud.css';
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k != null) e.append(k); return e; }, kbd = (t) => el('kbd', '', t);
const KEYS = { table: [['left', '◀', 'שמאלה'], ['action', 'F', 'להניח כאן'], ['right', '▶', 'ימינה']], belts: [['1', '1', 'אדום', '#e5392c'], ['2', '2', 'צהוב', '#f2b705'], ['3', '3', 'כחול', '#2a7fd0'], ['4', '4', 'ירוק', '#2fa35a']], claw: [['left', '◀', 'שמאלה'], ['action', 'F', 'להוריד את הזרוע'], ['right', '▶', 'ימינה']], hop: [['left', '◀', 'שמאל'], ['up', '▲', 'אמצע'], ['right', '▶', 'ימין']] };
const clock = (s) => Math.floor(s / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');

export function createHud(call, on) {
  const cells = Array.from({ length: 8 }, () => el('i')), goal = el('b', 'cx-goal'), cubes = el('span', 'cx-cubes'), hintB = el('button', 'cx-hint tc-interactive', kbd('H'), 'רמז'), box = el('div', 'cx-hud', el('div', 'cx-top', el('span', 'cx-name', 'המתכון'), el('span', 'cx-cells', ...cells), cubes), el('div', 'cx-row', goal, hintB)), pad = el('div', 'cx-pad'), wrap = el('div', 'cx');
  hintB.type = 'button'; hintB.addEventListener('click', () => { on.hint(); hintB.blur(); }); wrap.append(box, pad); const off = call('ui', 'layer', wrap) || (() => {}), root = wrap.parentNode; if (root) root.classList.add('cx-on'); let last = '', card = null, sel = 0;
  return {
    set({ n, goal: g, found, all, keys }) {
      const k = [n, g, found, keys].join('|'); if (k === last) return; last = k; if (goal.textContent !== g) hintB.lastChild.textContent = 'רמז'; cells.forEach((c, i) => c.classList.toggle('on', i < n)); goal.textContent = g; cubes.textContent = `קוביות מחייכות ${found}/${all}`; hintB.hidden = !g || keys === 'end'; pad.replaceChildren(); wrap.classList.toggle('mode', !!KEYS[keys]); wrap.classList.toggle('film', keys === 'end'); if (root) { root.classList.toggle('cx-mode', !!keys); root.classList.toggle('cx-end', keys === 'end'); }
      if (KEYS[keys]) { for (const [id, sign, text, color] of KEYS[keys]) { const b = el('button', 'cx-key tc-interactive', kbd(sign), text); if (color) b.style.borderBottom = '9px solid ' + color; b.type = 'button'; b.dataset.k = id; b.addEventListener('pointerdown', (e) => { e.preventDefault(); on.action(id); }); pad.append(b); } const x = el('button', 'cx-key out tc-interactive', kbd('E'), 'לצאת'); x.type = 'button'; x.addEventListener('click', () => on.action('out')); pad.append(x); }
    },
    flash(n) { const c = cells[n - 1]; if (c) { c.classList.add('new'); setTimeout(() => c.classList.remove('new'), 1600); } }, cube() { cubes.classList.add('new'); setTimeout(() => cubes.classList.remove('new'), 1200); }, hint(n) { hintB.lastChild.textContent = n < 3 ? 'עוד רמז' : 'שוב הרמז'; },
    prize({ stars, n, all, sum, t, first, out, stay }) {
      const btn = (text, cls, f) => { const b = el('button', 'cx-btn tc-interactive ' + cls, text); b.type = 'button'; b.addEventListener('click', f); return b; }, B = [btn('לצאת החוצה', 'main', out), btn('להישאר קצת', '', stay)]; card = { B, f: [out, stay] }; sel = 0; B[0].classList.add('focus');
      card.el = el('div', 'cx-prize', el('div', 'cx-card', el('h2', '', 'הדוד התעורר!'), el('div', 'cx-stars', ...[1, 2, 3].map((k) => el('i', k <= stars ? 'on' : '', '★'))), el('p', '', `המתכון של סבא שלם, אחרי ${clock(t)} דקות.`), el('ul', '', el('li', '', `₪${sum.toLocaleString('he-IL')} מקופת המפעל`), el('li', '', n < all ? `מצאת ${n} מתוך ${all} קוביות מחייכות. ${n < 3 ? 'משלוש — שני כוכבים, מכולן — שלושה' : 'מכולן — שלושה כוכבים'}` : `מצאת את כל ${all} הקוביות המחייכות!`), first ? el('li', '', 'גביע "המתכון האבוד" כבר עומד על המדף בבית') : null, first ? el('li', '', 'קוביית הזהב של סבא כבר עומדת בחנות המפעל') : null), el('div', 'cx-btns', ...B))); wrap.append(card.el); wrap.classList.add('ended');
    },
    /** מקשים של כרטיס הפרס. true — טופל */
    key(code, e) { if (!card) return false; if (e && e.repeat) return true; const n = card.B.length; if (/^(Arrow(Left|Right|Up|Down)|Key[WASD])$/.test(code)) { card.B[sel].classList.remove('focus'); sel = (sel + 1) % n; card.B[sel].classList.add('focus'); return true; } if (/^(KeyF|Enter|Space|NumpadEnter)$/.test(code)) { card.f[sel](); return true; } if (code === 'KeyE' || code === 'Escape') { card.f[1](); return true; } return true; },
    close() { if (card) { card.el.remove(); card = null; wrap.classList.remove('ended'); } }, dispose() { if (root) root.classList.remove('cx-on', 'cx-mode', 'cx-end'); off(); wrap.remove(); },
  };
}
