// נטען לדף: window.__record() מתחיל לצלם שמירה בכל פעם שמצב השלב משתנה (שלב פנימי, מה הונח, ביד, נכנס או יצא מהרכב, ההנחיה).
// ההאזנה היא על T.step עצמו, אז מי שמשחק (הפותר, או "שחקן אנושי" במקשים) לא יודע שמצלמים. מחזיר { S: [{ id, step, idx, name, raw }], stop() }
window.__record = function record(only) {
  const T = window.__TC3D, M = T.api('missions'), P = T.api('player'), J = JSON.stringify, step0 = T.step, only0 = T.stepOnly, S = [], seen = new Set();
  let last = '', busy = false;
  const grab = () => { let d = null; JSON.stringify = (v, ...a) => { const r = J(v, ...a); if (v && v.systems && v.clock) d = r; return r; }; try { T.save('sw'); } finally { JSON.stringify = J; } return d; };
  const inside = () => { try { const R = T.api('city').rooms(); return !!(R && R.inside && R.inside()); } catch { return false; } };
  const snap = () => {
    if (T.statuses().missions !== 'ok') return;
    const a = M.active(); if (!a || !a.stepId || (only && a.stepId !== only)) return;
    const rs = M.realState() || {}, props = (rs.props || []).map((q) => q.where).join(), car = !!P.vehicle(), obj = a.objective || '';
    const key = [a.stepId, a.phase, !!a.intro, !!a.scene, car, inside(), props, !!rs.hand, obj.replace(/[\d.,]+ ?(מ'|ק"מ|שנ'|%)/g, '#')].join('|');
    if (key === last) return; last = key; if (seen.has(key)) return; seen.add(key);
    S.push({ id: a.id, step: a.stepId, idx: a.index, raw: grab(), name: `${a.intro ? 'פתיח' : a.scene ? 'סצנה' : a.phase || '-'} · ${props || 'בלי חפצים'} · ${car ? 'ברכב' : 'ברגל'} · ${obj.slice(0, 40)}` });
  };
  T.step = (n = 1) => { if (busy) return step0.call(T, n); busy = true; let r; try { for (let left = n; left > 0; left -= 10) { r = step0.call(T, Math.min(10, left)); if (n >= 2) snap(); } if (n < 2) snap(); } finally { busy = false; } return r; };
  if (only0) T.stepOnly = (n = 1) => { if (busy) return only0.call(T, n); busy = true; try { return only0.call(T, n); } finally { busy = false; snap(); } }; // נהיגה במקשים (human/inpage.js)
  snap();
  return { S, stop() { T.step = step0; if (only0) T.stepOnly = only0; return S; } };
};
