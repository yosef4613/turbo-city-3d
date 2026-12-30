// (r3-rail) בדיקות המסילה — משותפות ל-tools/worldgen/check.mjs ול-tests/world/rail.mjs.
// על המשולשים שהמשחק באמת בונה (tests/roads/lib.mjs): כביש, שוליים, מדרכה, אי של צומת/כיכר.
import { buildNet, hits, triY } from '../../tests/roads/lib.mjs';
import { heightAt, isWater, pointInPoly } from '../../src/shared/terrain.js';
import { RAIL, railKind, railPath } from '../../src/shared/rail.js';
import { K } from '../../src/systems/city/materials.js';

export function railChecks(w, ok, B = buildNet(w)) {
  const R = w.rail;
  const P = railPath(R);
  ok('רכבת: גרסה 2 עם פרופיל גובה לכל נקודה', R.version === 2 && Array.isArray(R.y) && R.y.length === R.loop.length, `${R.loop.length} נקודות`);
  // שיפוע
  let g = 0;
  for (let i = 0; i < P.n; i++) { const d = P.cs[i + 1] - P.cs[i]; if (d > 0.5) g = Math.max(g, Math.abs(R.y[(i + 1) % P.n] - R.y[i]) / d); }
  ok('רכבת: שיפוע ≤ 2.5%', g <= RAIL.grade + 0.0003, `${(g * 100).toFixed(2)}%`);
  // אורך על הקרקע/סוללה, וקטעים
  const len = { v: 0, e: 0, g: 0 };
  for (let s = 0; s < P.L; s += 2) { const a = P.at(s); len[railKind(a.y, heightAt(a.x, a.z))] += 2; }
  ok('רכבת: יורדת לקרקע בשטח פתוח (≥ 300 מ\' על הקרקע/סוללה)', len.g + len.e >= 300, `גשר ${Math.round(len.v)} · סוללה ${Math.round(len.e)} · קרקע ${Math.round(len.g)} מ'`);
  // מעבר חופשי מעל כבישים: תחתית הקורה ≥ 5.1 מ' מעל כל משולש כביש/מדרכה מתחת לסיפון
  let lowMin = Infinity, lowAt = null;
  for (let s = 0; s < P.L; s += 2) {
    const a = P.at(s), nx = -a.tz, nz = a.tx;
    for (const o of [-RAIL.hw, 0, RAIL.hw]) {
      const x = a.x + nx * o, z = a.z + nz * o;
      for (const t of hits(B, x, z, () => true, 0)) { const c = a.y - RAIL.girder - triY(t, x, z); if (c < lowMin) { lowMin = c; lowAt = [Math.round(x), Math.round(z)]; } }
    }
  }
  ok('רכבת: מעבר חופשי ≥ 5.0 מ\' מעל כל כביש ומדרכה', lowMin >= 5.0, `מינימום ${lowMin.toFixed(2)} מ'${lowAt ? ' ב-' + lowAt.join(',') : ''}`);
  // עמודים: אף אחד לא על משטח כביש/מדרכה/צומת (כולל רדיוס העמוד)
  const RING = [[0, 0], [1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
  // סוללת העשב בגב המדרכה (roads.js, BANK) נבנית ברשת הכבישים, אבל היא קרקע: משולש עשב משופע. עשב שטוח (אי של כיכר) עדיין נספר
  const paved = (t) => !(t.k === K.GRASS && Math.max(t.ya, t.yb, t.yc) - Math.min(t.ya, t.yb, t.yc) >= 0.05);
  const onRoad = (x, z, r) => RING.some(([a, b]) => hits(B, x + a * r, z + b * r, paved, 0).length > 0);
  const legs = [];
  for (const p of R.piers || []) { if (p.t === 'c') legs.push([p.x, p.z, 1.0, 'עמוד']); if (p.a) legs.push([p.a[0], p.a[1], 0.7, 'רגל']); if (p.b) legs.push([p.b[0], p.b[1], 0.7, 'רגל']); }
  for (const st of R.stations || []) { if (st.link) for (const q of st.link.piers || []) legs.push([q[0], q[1], 0.5, 'עמוד מעבר']); if (st.exit) legs.push([st.exit.x, st.exit.z, 2.5, 'מגדל יציאה']); if (st.exit2) legs.push([st.exit2.x, st.exit2.z, 2.5, 'מגדל יציאה']); }
  const badLegs = legs.filter(([x, z, r]) => onRoad(x, z, r));
  ok('רכבת: אף עמוד לא על כביש, מדרכה או צומת', legs.length > 50 && badLegs.length === 0, `${legs.length} עמודים/רגליים${badLegs.length ? ' · על הכביש: ' + badLegs.slice(0, 6).map((l) => l[3] + ' ' + Math.round(l[0]) + ',' + Math.round(l[1])).join(' | ') : ''}`);
  // מפתחים: גשר רציף בין עמודים (≤ 80 מ'); עמוד בכל קטע גשר ארוך
  const viaAt = (s) => { const a = P.at(s); const H = heightAt(a.x, a.z); return a.y - H >= RAIL.viaductMin || isWater(a.x, a.z) || hits(B, a.x, a.z, () => true, 0).length > 0; };
  const ps = (R.piers || []).map((p) => p.s).sort((a, b) => a - b);
  let worst = 0;
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i], b = i + 1 < ps.length ? ps[i + 1] : ps[0] + P.L;
    let allVia = true; for (let s = a + 2; s < b - 2; s += 4) if (!viaAt(s)) { allVia = false; break; }
    if (allVia) worst = Math.max(worst, b - a);
  }
  ok('רכבת: מפתח מרבי בין עמודים ≤ 80 מ\'', worst <= 80.5, `${worst.toFixed(1)} מ'`);
  // רצועה נקייה: בניינים, עצים, פנסים, שלטים
  const corr = (s) => { const a = P.at(s); const e = a.y - heightAt(a.x, a.z); return e >= RAIL.viaductMin ? RAIL.hw + 0.4 : RAIL.hw + Math.max(0, e) * 1.5 + 1.2; };
  const nearRail = (x, z) => { const n = P.nearest(x, z); return { d: n.d, need: corr(n.s) }; };
  const bb = (poly) => poly.reduce((a, q) => [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[0]), Math.max(a[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]);
  // הטלה מהירה: רק בניינים בתיבה סביב המסילה
  const rb = bb(R.loop);
  let bBad = [];
  for (const b of w.buildings) {
    const [x0, z0, x1, z1] = bb(b.poly);
    if (x1 < rb[0] - 20 || x0 > rb[2] + 20 || z1 < rb[1] - 20 || z0 > rb[3] + 20) continue;
    const c = [(x0 + x1) / 2, (z0 + z1) / 2];
    const n0 = P.nearest(c[0], c[1]);
    if (n0.d > Math.hypot(x1 - x0, z1 - z0) / 2 + 20) continue;
    const pts = b.poly.concat(b.poly.map((q, k) => { const d = b.poly[(k + 1) % b.poly.length]; return [(q[0] + d[0]) / 2, (q[1] + d[1]) / 2]; }), [c]);
    if (pts.some((q) => { const r = nearRail(q[0], q[1]); return r.d < r.need; })) bBad.push(b.id);
    // המסילה עוברת דרך הבניין?
    else if (R.loop.some((q) => pointInPoly(q[0], q[1], b.poly))) bBad.push(b.id);
  }
  ok('רכבת: אין בניין על המסילה או מתחת לסיפון', bBad.length === 0, bBad.length ? bBad.slice(0, 8).join(',') : '');
  const near = (arr, xz, extra) => arr.filter((o) => { const [x, z] = xz(o); if (x < rb[0] - 30 || x > rb[2] + 30 || z < rb[1] - 30 || z > rb[3] + 30) return false; const r = nearRail(x, z); return r.d < r.need + extra; }).length;
  const tBad = near(w.props.trees, (t) => t, 1.0), lBad = near(w.props.lamps, (t) => t, 0.5), bbBad = near(w.props.billboards, (t) => [t.x, t.z], 3);
  ok('רכבת: אין עץ, פנס או שלט על המסילה', tBad + lBad + bbBad === 0, `עצים ${tBad} · פנסים ${lBad} · שלטים ${bbBad}`);
  // תחנות
  const S = R.stations || [];
  ok('רכבת: לפחות 8 תחנות, לכל אחת יציאה', S.length >= 8 && S.every((s) => s.exit), S.map((s) => s.name).join(', '));
  const term = S.find((s) => s.link && s.link.to === 'airport_terminal'), mall = S.find((s) => s.link && s.link.to === 'mall');
  const tb = w.poi.find((p) => p.id === 'airport_terminal'), mb = w.poi.find((p) => p.id === 'mall');
  const dTo = (st, poi) => { const b = w.buildings[poi.building]; let d = Infinity; for (let k = 0; k < b.poly.length; k++) { const q = b.poly[k], r = b.poly[(k + 1) % b.poly.length]; for (let t = 0; t <= 1; t += 0.05) d = Math.min(d, Math.hypot(st.x - (q[0] + (r[0] - q[0]) * t), st.z - (q[1] + (r[1] - q[1]) * t))); } return d; };
  ok('רכבת: תחנה צמודה לטרמינל, עם מעבר מקורה', !!(term && term.link.ok && dTo(term, tb) < 120), term ? `${Math.round(dTo(term, tb))} מ' מהטרמינל, מעבר ${Math.round(Math.hypot(term.link.b[0] - term.link.a[0], term.link.b[1] - term.link.a[1]))} מ'` : 'אין');
  ok('רכבת: תחנה צמודה לקניון, עם מעבר מקורה', !!(mall && mall.link.ok && dTo(mall, mb) < 40), mall ? `${Math.round(dTo(mall, mb))} מ' מהקניון` : 'אין');
  // רציפים שטוחים
  const flat = S.every((st) => { const s0 = st.s; let lo = Infinity, hi = -Infinity; for (let d = -RAIL.platformLen / 2; d <= RAIL.platformLen / 2; d += 4) { const y = P.at(s0 + d).y; lo = Math.min(lo, y); hi = Math.max(hi, y); } return hi - lo < 0.25; });
  ok('רכבת: הרציפים בתחנות שטוחים', flat);
  // רכבת המשא: נמל ↔ שדה התעופה, על הקרקע, בלי לחצות כביש, רצועה נקייה, מסוף בכל קצה
  const F = R.freight;
  if (!F || !Array.isArray(F.pts)) { ok('רכבת משא: קיימת', false, 'אין rail.freight'); return { len, legs: legs.length }; }
  const FP = railPath(F);
  let fg = 0, onRoadF = 0, highF = 0;
  for (let i = 0; i + 1 < F.pts.length; i++) { const d = FP.cs[i + 1] - FP.cs[i]; if (d > 0.5) fg = Math.max(fg, Math.abs(F.y[i + 1] - F.y[i]) / d); }
  for (let s = 0; s <= FP.L; s += 2) {
    const a = FP.at(s);
    if (a.y - heightAt(a.x, a.z) > RAIL.viaductMin) highF++;
    for (const o of [-F.hw - 0.5, 0, F.hw + 0.5]) if (hits(B, a.x - a.tz * o, a.z + a.tx * o, () => true, 0).length) { onRoadF++; break; }
  }
  ok('רכבת משא: קו על הקרקע, שיפוע ≤ 2.5%, בלי לחצות כביש', FP.L > 500 && fg <= RAIL.grade + 0.0003 && onRoadF === 0 && highF === 0, `${Math.round(FP.L)} מ' · שיפוע ${(fg * 100).toFixed(2)}% · נקודות על כביש ${onRoadF}`);
  const nearF = (x, z, extra) => FP.nearest(x, z).d < F.hw + 1.5 + extra;
  const fT = w.props.trees.filter((t) => nearF(t[0], t[1], 1)).length, fL = w.props.lamps.filter((t) => nearF(t[0], t[1], 0.5)).length;
  const fB = w.buildings.filter((b) => b.poly.some((q) => nearF(q[0], q[1], 0)) || F.pts.some((q) => pointInPoly(q[0], q[1], b.poly))).map((b) => b.id);
  ok('רכבת משא: אין בניין, עץ או פנס על המסילה', fT + fL + fB.length === 0, `עצים ${fT} · פנסים ${fL} · בניינים ${fB.join(',') || 0}`);
  const port = w.poi.find((p) => p.id === 'port_containers'), termB = w.buildings[(w.poi.find((p) => p.id === 'airport_terminal') || {}).building];
  const tp = (F.terminals || []).find((t) => t.id === 'fr_port'), ta = (F.terminals || []).find((t) => t.id === 'fr_air');
  const dTerm = ta && termB ? Math.min(...termB.poly.map((q) => Math.hypot(q[0] - ta.x, q[1] - ta.z))) : Infinity;
  ok('רכבת משא: מסוף בנמל ומסוף בשדה התעופה', !!(tp && ta && port && Math.hypot(tp.x - port.x, tp.z - port.z) < 350 && dTerm < 260), tp && ta ? `נמל ${Math.round(Math.hypot(tp.x - port.x, tp.z - port.z))} מ' מאזור המכולות · שדה ${Math.round(dTerm)} מ' מהטרמינל` : '');
  // לא חוצה את קו הנוסעים
  let cross = 0; for (let s = 0; s <= FP.L; s += 4) { const a = FP.at(s); if (P.nearest(a.x, a.z).d < RAIL.hw + F.hw + 2) cross++; }
  ok('רכבת משא: לא חוצה את קו הנוסעים', cross === 0, `${cross}`);
  return { len, legs: legs.length };
}
