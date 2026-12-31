// ניווט במקלדת בתוך מסך (תפריט / אפליקציה בטלפון): כל אלמנט עם data-nav הוא יעד.
// חצים — לפי המיקום על המסך (הקרוב ביותר בכיוון), Enter — לחיצה, ימינה/שמאלה על שורת הגדרה — שינוי הערך.
export function createNav() {
  let scope = null;
  let cur = null;

  const items = () => (scope ? [...scope.querySelectorAll('[data-nav]')].filter((e) => e.offsetParent !== null && !e.classList.contains('dis')) : []);
  const focus = (el) => {
    if (cur) cur.classList.remove('focus');
    cur = el || null;
    if (cur) {
      cur.classList.add('focus');
      cur.scrollIntoView?.({ block: 'nearest' });
    }
  };

  function move(dx, dy) {
    const all = items();
    if (!all.length) return false;
    if (!cur || !all.includes(cur)) { focus(all[0]); return true; }
    const a = cur.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bd = Infinity;
    for (const e of all) {
      if (e === cur) continue;
      const b = e.getBoundingClientRect();
      const bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const vx = bx - ax, vy = by - ay;
      const along = vx * dx + vy * dy;
      if (along <= Math.max(2, 0.3 * (dy ? Math.min(a.height, b.height) : Math.min(a.width, b.width)))) continue; // אותה שורה: כרטיס נבחר מתרומם בכמה פיקסלים, וחץ למטה זז הצידה במקום לרדת
      // הצידה: הרווח בין הקצוות, לא בין המרכזים — כפתור רחב שנמצא ממש מתחת לא מדולג (המרכז רק שובר שוויון)
      const across = Math.abs(vx * dy - vy * dx), gap = Math.max(0, across - (dy ? a.width + b.width : a.height + b.height) / 2);
      const d = along + gap * 2.2 + Math.min(across, 60) * 0.25;
      if (d < bd) { bd = d; best = e; }
    }
    if (best) focus(best);
    return true;
  }

  return {
    setScope(el, first) {
      scope = el;
      if (cur && (!el || !el.contains(cur))) { cur.classList.remove('focus'); cur = null; }
      if (first) focus(first === true ? items()[0] : first);
    },
    clear() { focus(null); },
    current: () => cur,
    items,
    focus,
    key(code) {
      if (!scope) return false;
      switch (code) {
        case 'ArrowUp': return move(0, -1);
        case 'ArrowDown': return move(0, 1);
        case 'ArrowLeft':
          if (cur && cur._adj) { cur._adj(-1); return true; }
          return move(-1, 0);
        case 'ArrowRight':
          if (cur && cur._adj) { cur._adj(1); return true; }
          return move(1, 0);
        case 'Enter':
        case 'NumpadEnter':
        case 'Space':
          if (!cur) { move(0, 1); return true; }
          if (cur._act) cur._act();
          else cur.click();
          return true;
        default: return false;
      }
    },
  };
}
