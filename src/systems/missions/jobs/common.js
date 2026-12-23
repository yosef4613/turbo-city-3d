// עזרים משותפים לעבודות: ביטול באמצע (G פעמיים), והשכר הצפוי לכרטיס ההוראות.
// ביטול: כשיש משימה פעילה, המנוע מעביר את G אל travel של השלב (engine.pressG). בעבודה — לחיצה ראשונה שואלת, ושנייה
// בתוך 5 שנ' מבטלת. בלי זה אי אפשר היה לצאת מעבודה (משלוח שאיחר, רכב תקוע) — והסיפור חיכה עד הסוף שלה.
const ASK = 5;
export function cancelJob(M, s, st, E) {
  if (!M || !M.def || M.def.kind === 'story' || M.def.kind === 'growth' || M.def.kind === 'custom') return false;
  if (M.cancelAt == null || M.t - M.cancelAt > ASK) {
    M.cancelAt = M.t;
    E.notify(`לבטל את העבודה "${M.def.title}"? G שוב — ביטול, בלי שכר`, { kind: 'warn', urgent: true, ms: ASK * 1000 });
    return true;
  }
  // בלי נקודת ביקורת: עבודה חדשה מתחילה מההתחלה, ולא מהשלב שבו ביטלו
  M.ckpt = null; M.startPose = null;
  E.api('missions').abort();
  return true;
}
// מוסיף ביטול לכל שלב של עבודה (ולא נוגע בשלבי סיפור שעוברים באותו קוד)
export const withCancel = (h) => ({ ...h, travel: (M, s, st, E) => (h.travel && h.travel(M, s, st, E)) || cancelJob(M, s, st, E) });

// השכר שבאמת ישולם (economy.jobQuote, בלי בונוס) — כדי שכרטיס ההוראות לא יציג סכום אחר
export function expectedPay(E, job, info, fallback) {
  try { const q = E.api('economy').jobQuote(job, info); if (q && Number.isFinite(q.pay) && q.pay > 0) return Math.round(q.pay / 10) * 10; } catch { /* */ }
  return Math.round((fallback || 0) / 10) * 10;
}

// נקודה על הכביש ליד מקום (POI). E.place מחזיר לפעמים נקודה באמצע רחבה (השוק — 30 מ' מהכביש, הכיכר — 44)
// clear — לא בצומת ולא בפינה (30 מ' לפחות משני קצות הקטע), כדי שיהיה מקום לחבר גרר ולצאת ישר
const toEnd = (net, q) => { const e = net.edge(q.edge).pts, b = e[e.length - 1]; return Math.min(Math.hypot(q.x - e[0][0], q.z - e[0][1]), Math.hypot(q.x - b[0], q.z - b[1])); };
export function roadSpot(E, poi, { clear = false } = {}) {
  const p = E.api('world').poi(poi), net = E.env().net, ok = (e) => !e.bridge && (e.cls !== 'highway' || /^ring_road/.test(poi)); // הטבעת היא כביש מהיר, והקריאה באמת עליה
  if (!p) return null;
  const q = net && net.count ? net.nearest(p.x, p.z, { maxDist: 100, filter: ok }) : null;
  if (!q || E.isWater(q.x, q.z)) return null;
  if (clear && toEnd(net, q) < 30) {
    // קרוב לצומת: נקודה עד 90 מ' משם, רחוקה משני קצות הקטע, על הכביש הרחב ביותר (הטבעת ולא הרחוב שחוצה אותה)
    let best = null, bs = -1e9;
    for (const r of [45, 65, 90]) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, c = net.nearest(q.x + Math.cos(a) * r, q.z + Math.sin(a) * r, { maxDist: 10, filter: ok });
      if (!c || E.isWater(c.x, c.z) || toEnd(net, c) < 30) continue;
      const sc = ((net.classes[c.cls] || {}).width || 8) * 8 - r;
      if (sc > bs) { bs = sc; best = c; }
    }
    if (best) return { x: best.x, z: best.z, heading: best.heading, name: p.name };
  }
  return { x: q.x, z: q.z, heading: q.heading, name: p.name };
}
