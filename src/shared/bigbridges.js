// הגשרים הגדולים (מכונה 58, r4-bridges) — מידות משותפות לעולם (world), לעיר (city/bigbridges), לתנועה ולבדיקות. בלי three.
//
// גשר המגדלים בפתח אגן הנמל: קו צפון־דרום ב-x = TB.x. כביש חדש ("שדרת המגדלים") מרחוב המנופים בגדה הצפונית, על הגשר,
// ועד קצה רחוב הרציף בדרום — לולאה אחת סביב הנמל. הכבישים נוספים לעולם בטעינה (extendWorld) ולא בקובצי data/world, כדי שלא
// יתנגשו עם מכונות אחרות שמעדכנות אותם; כל המערכות (city, traffic, ui, peds) קוראות את world.data() אחרי ההוספה.
export const TB = {
  x: 965,            // קו האמצע של הכביש
  zc: 2895,          // מרכז הפתח (נתיב האוניות)
  half: 22,          // חצי הפתח בין המגדלים = אורך כל כנף
  pier: 18,          // עובי המגדל (ובסיסו) לאורך הכביש
  side: 84,          // המפתח הצדדי (שרשראות) בין המגדל למגדלון שבקצהו
  z0: 2556, z1: 3022, // קצות הגשר על שתי הגדות
  hw: 5.5, sw: 2.6,  // חצי הכביש, מדרכה (street ברובע הנמל)
  clear: 6.5,        // מתחת לכנפיים סגורות (סירות)
  walkY: 45,         // תחתית גשרוני הראש מעל פני הים (גובה אוניית המכולות — 32)
  top: 66,           // ראש המגדל (בלי החוד) מעל פני הים
  maxAng: 1.32,      // זווית הפתיחה המלאה (76°)
};
// צפון (z קטן) → דרום: ציר הכנף הצפונית, ציר הדרומית
TB.hingeN = TB.zc - TB.half; TB.hingeS = TB.zc + TB.half;
TB.towerN = TB.hingeN - TB.pier / 2; TB.towerS = TB.hingeS + TB.pier / 2;
TB.stopN = TB.hingeN - TB.pier - 12; TB.stopS = TB.hingeS + TB.pier + 12; // קווי העצירה (לפני שער המגדל)

export const HARBOR_ROAD = 'שדרת המגדלים';
const JOIN = [1165.2, 2456.3]; // הנקודה ברחוב המנופים שממנה יוצאת השדרה
const NORTH = [JOIN, [1150, 2465], [1135, 2473.5], [1118, 2482.5], [1100, 2491], [1082, 2498], [1063, 2503], [1044, 2505.5], [1026, 2507], [1009, 2509.5], [993, 2514.5], [980, 2523], [971, 2534], [966.4, 2545], [965, 2556]];
const SOUTH = [[965, 3022], [966.2, 3031], [969.6, 3039.2], [975.2, 3046], [982.5, 3051], [991, 3053.6], [1000, 3054.4]];
const SOUTH_END = [[1268, 3054.4], [1279, 3052.8], [1288.5, 3048.2], [1295.4, 3040.4], [1299, 3031], [1300, 3021]];
const line = (a, b, step) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / step)), o = []; for (let i = 1; i < n; i++) o.push([+(a[0] + ((b[0] - a[0]) * i) / n).toFixed(1), +(a[1] + ((b[1] - a[1]) * i) / n).toFixed(1)]); return o; };

/** גובה הסיפון המבוקש (מעל הים) בנקודה z על הגשר — עלייה מתונה מהגדה הצפונית, ישר בין המגדלים (פחות משיפוע 3%) */
export function harborDeckReq(z) {
  const top = 9.2, a = TB.hingeN - TB.pier - 6;
  return z < a ? Math.max(2.7, top - (a - z) * 0.0235) : z > TB.hingeS + TB.pier + 6 ? -Infinity : top;
}

/** מוסיף לעולם את הכבישים והמקומות. בטוח להריץ פעמיים. מחזיר { bridgeEdge, edges } או null */
export function extendWorld(world) {
  if (!world || !world.roads || !Array.isArray(world.roads.edges) || !Array.isArray(world.roads.nodes)) return null;
  if (world.bigbridges) return world.bigbridges;
  const { nodes, edges } = world.roads;
  const crane = edges.find((e) => e.name === 'רחוב המנופים' && e.pts.some((p) => p[0] === JOIN[0] && p[1] === JOIN[1]));
  const quay = edges.find((e) => e.name === 'רחוב הרציף' && nodes[e.b] && nodes[e.b].kind === 'end' && e.pts[e.pts.length - 1][1] > 3040);
  if (!crane || !quay || nodes.some((n, i) => n.id !== i)) return null; // עולם אחר (בדיקה/גיבוי)
  const addNode = (x, z) => { const n = { id: nodes.length, x, z, kind: 'junction', signal: false }; nodes.push(n); return n.id; };
  let nid = 0; for (const e of edges) nid = Math.max(nid, e.id + 1);
  const mk = (a, b, pts, name, extra) => { const e = { id: nid++, a, b, cls: 'street', pts, lanesF: 1, lanesB: 1, name, bridge: false, ...extra }; edges.push(e); return e; };
  // צומת חדש באמצע רחוב המנופים: הקשת נחתכת לשתיים (המזהה נשאר לחלק הראשון)
  const k = crane.pts.findIndex((p) => p[0] === JOIN[0] && p[1] === JOIN[1]);
  const nJ = addNode(JOIN[0], JOIN[1]);
  const rest = crane.pts.slice(k), endB = crane.b;
  crane.pts = crane.pts.slice(0, k + 1); crane.b = nJ;
  mk(nJ, endB, rest, crane.name);
  // קצה רחוב הרציף: נקצר מעט, ומשם פנייה מערבה (מצפון למסילת המשא)
  const nQ = quay.b, last = SOUTH_END[SOUTH_END.length - 1];
  quay.pts = quay.pts.filter((p) => p[1] < last[1] - 4).concat([last]);
  nodes[nQ].x = last[0]; nodes[nQ].z = last[1]; nodes[nQ].kind = 'junction';
  const nN = addNode(TB.x, TB.z0), nS = addNode(TB.x, TB.z1);
  mk(nJ, nN, NORTH.map((p) => p.slice()), HARBOR_ROAD);
  const br = mk(nN, nS, [[TB.x, TB.z0], ...line([TB.x, TB.z0], [TB.x, TB.z1], 12), [TB.x, TB.z1]], 'גשר המגדלים', { bridge: true, bridgeType: 'bascule' });
  mk(nS, nQ, [...SOUTH.map((p) => p.slice()), ...line(SOUTH[SOUTH.length - 1], SOUTH_END[0], 12), ...SOUTH_END.map((p) => p.slice())], HARBOR_ROAD);
  // עצים ופנסים שעמדו על הכביש החדש
  const segs = []; for (const pts of [NORTH, SOUTH, [SOUTH[SOUTH.length - 1], SOUTH_END[0]], SOUTH_END]) for (let i = 0; i + 1 < pts.length; i++) segs.push([pts[i], pts[i + 1]]);
  const near = (x, z, r) => segs.some(([a, b]) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < r; });
  const P = world.props || {};
  if (Array.isArray(P.trees)) P.trees = P.trees.filter((t) => !near(t[0], t[1], 11));
  // פנסי רחוב לאורך הגישות (בפורמט של העולם: x, z, כיוון הזרוע)
  if (Array.isArray(P.lamps)) {
    P.lamps = P.lamps.filter((t) => !near(t[0], t[1], 6.2));
    const put = (pts, step, first) => { let acc = -first, side = 1; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L; acc += L; if (acc < step) continue; acc = 0; side = -side; const o = (TB.hw + 0.9) * side, x = b[0] - tz * o, z = b[1] + tx * o; P.lamps.push([+x.toFixed(1), +z.toFixed(1), +lampRot(tz * side, -tx * side).toFixed(3)]); } };
    put(NORTH, 34, -20); put([...SOUTH, ...line(SOUTH[SOUTH.length - 1], SOUTH_END[0], 12), ...SOUTH_END], 34, -10);
  }
  if (Array.isArray(world.poi)) {
    const add = (q) => { if (!world.poi.some((p) => p.id === q.id)) world.poi.push(q); };
    add({ id: 'harbor_bridge', kind: 'bridge', name: 'גשר המגדלים', x: TB.x, z: TB.stopN - 14, heading: Math.PI });
  }
  world.bigbridges = { bridgeEdge: br.id, edges: [br.id - 1, br.id, br.id + 1], joinNode: nJ };
  return world.bigbridges;
}
// כיוון זרוע הפנס: הזרוע פונה אל הכביש (dx, dz) — אותה מוסכמה כמו props.lamps במחולל
export function lampRot(dx, dz) { let a = Math.atan2(dx, -dz); if (a < 0) a += Math.PI * 2; return a; }

/** יציאה מהרציף: הגוררות מושכות את האונייה הצידה, והיא מסתובבת באמצע האגן — כמה מהסיבוב (0–1) אחרי s מטרים */
export function unberthTurn(s, end = 150) { const t = Math.max(0, Math.min(1, (s - 44) / (end - 44))); return t * t * (3 - 2 * t); }

/** נתיבי האוניות של הנמל דרך הפתח: הנכנסות מתקרבות מדרום לציר, היוצאות פונות צפונה — אונייה שמחכה לא חוסמת את השנייה */
export function harborShipPaths(cin, cout) {
  const gz = TB.zc, B = 1182; // קו העגינה
  return {
    cargoIn: cin.slice(0, 2).concat([[560, gz + 34], [760, gz + 14], [860, gz], [930, gz], [1010, gz], [1090, gz - 14], [1150, 2832], [B - 1, 2770], [B, 2700]]),
    cargoOut: [[B, 2700], [1160, 2702], [1128, 2714], [1104, 2738], [1088, 2772], [1072, 2812], [1048, 2852], [1018, gz - 12], [985, gz], [940, gz], [890, gz], [840, gz - 2], [700, gz - 34], [300, gz - 60]].concat(cout.slice(4)),
    tankerIn: [[-3000, 3010], [-600, 2990], [560, gz + 34], [760, gz + 14], [860, gz], [930, gz], [1005, gz], [1052, gz - 8], [1094, gz - 32], [1130, gz - 47], [1162, gz - 38], [B - 3, gz - 8], [B, 2935]],
    tankerOut: [[B, 2935], [1160, 2934], [1130, 2929], [1095, 2919], [1060, gz + 12], [1025, gz + 2], [990, gz], [940, gz], [890, gz], [830, gz - 4], [700, gz - 34], [300, gz - 60], [-600, 2790], [-3000, 2760]],
  };
}

// ---------- מצב הגשר הנפתח — משותף ל-city (tower/), לתנועה (traffic: עצירה בקו) ולאוניות (transit) ----------
// closed — המחסומים סגורים לתנועה; open — הכנפיים למעלה והאונייה רשאית לעבור; passing — אונייה בתוך הפתח;
// req — האונייה הקרובה שמבקשת לעבור { name, dist } (transit כותב בכל צעד), built — הגשר קיים (בלעדיו האוניות לא ממתינות).
export const HARBOR = { built: false, edge: -1, closed: false, open: false, passing: false, req: null, ang: 0 };

/** לנהגים שלא נוסעים על גרף הנתיבים (ניידות): המרחק עד קו העצירה של המחסום הסגור לכיוון הנסיעה, או Infinity כשאפשר לנסוע */
export function gateAhead(x, z, heading) {
  if (!HARBOR.closed || Math.abs(x - TB.x) > TB.hw + TB.sw + 1) return Infinity;
  const south = -Math.cos(heading) > 0; // הכיוון קדימה הוא ‎(sin h, −cos h)
  let d = south ? TB.stopN - z : z - TB.stopS;
  // כבר אחרי הקו: אם הכנפיים כבר עולות — עוצרים לפני הציר (לא נוסעים על כנף מורמת); אם עוד לא — ממשיכים ויוצאים
  if (d <= -3 && HARBOR.ang > 0.02) { d = (south ? TB.hingeN - z : z - TB.hingeS) - 3; return d > -2 ? Math.max(0, d) : Infinity; }
  return d > -3 && d < 140 ? Math.max(0, d) : Infinity;
}
