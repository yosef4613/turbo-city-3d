// שדה התעופה החי — הבטון והסימונים: אספלט/בטון לפי layout.paved (בשכבת base — מתחת למשטחים ולסימונים של areas.js),
// קווי ההובלה הצהובים, קווי עצירה, מספרי החניות, קופסאות "אסור לחנות" ואזורי ציוד, קווי ביטחון אדומים,
// קווי השפה הכפולים של ציר ההסעה, סימוני ההמתנה לפני המסלול ומספרי המסלול. הכול בגאומטריית האריחים (בלי קריאות ציור).
import { col } from '../geo.js';
import { K } from '../materials.js';
import { PLANE_INFO, standOriginZ } from './layout.js';
import { stripe, polyStripe, dashed, flatRect, paintText } from './util.js';
import { inPark } from './airpark/ground.js';

export function buildGround(L, world, env) {
  const G = L.ground;
  const yPave = G + 0.04;   // מתחת למשטחי areas.js (0.07–0.08)
  const yCover = G + 0.112; // כיסוי סימונים ישנים שלא מתאימים לפריסה
  const yMark = G + 0.135;  // הסימונים שלנו (המרווחים גדולים: בעומק הלוגריתמי polygonOffset לא עוזר)
  const yellow = col('#F2C230'), red = col('#C8312B'), white = col('#EDEDE6', 1.02), black = col('#1c1d1f');
  const asphalt = col('#383b3f'), concrete = col('#B9B5AD');
  // הכיסויים בחומר הסימונים (חלק יותר, בלי רעש) — מעט כהים יותר כדי להיבלע במשטח
  const asphaltC = col('#383b3f', 0.86), concreteC = col('#B9B5AD', 0.9);
  const cx = (L.apron.x0 + L.apron.x1) / 2, cz = (L.apron.z0 + L.apron.z1) / 2;
  const mg = (x, z) => env.geo(x, z, 'marks');

  // ---- המשטחים ----
  for (const ring of L.paved) {
    if (inPark(ring)) continue; // חניון המטוסים והדרך ההיקפית — airpark/ground.js
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const isApron = x0 >= L.apron.x0 - 1 && x1 <= L.apron.x1 + 1 && z0 <= L.apron.z0 + 1;
    const g = env.geo((x0 + x1) / 2, (z0 + z1) / 2, 'base');
    // האנגרי התחזוקה (maint/) עומדים בתוך ריצוף החניון, עם רצפה משלהם: בלי אספלט מתחתיה (מרחוק שני משטחים קרובים נלחמים בעומק)
    const H = L.maint ? L.maint.hangars.filter((h) => h.x0 > x0 && h.x1 < x1 && h.z0 > z0 && h.z1 < z1) : []; let cut = [[x0, z0, x1, z1]];
    for (const h of H) cut = cut.flatMap(([a, b, c, d]) => (h.x0 >= c || h.x1 <= a ? [[a, b, c, d]] : [[a, b, h.x0, d], [h.x0, b, h.x1, h.z0], [h.x0, h.z1, h.x1, d], [h.x1, b, c, d]]));
    for (const [a, b, c, d] of cut) flatRect(g, a, b, c, d, yPave, isApron ? concrete : asphalt, [isApron ? K.CONCRETE : K.ASPHALT, 0, 3, 0]);
  }

  // ---- התאמה לשטחים הישנים של areas.js (שנבנו לפני הפריסה) ----
  // א. שטחי הסעה קטנים שנמצאים בתוך הרחבה (למשל באמצע השערים) ופס האספלט שבין הרחבה הישנה לפריסה — מכוסים בבטון,
  //    בשכבת ground ומעט מעליהם (כך גם הסימונים הישנים שעליהם נעלמים)
  const old = [];
  for (const a of world.areas || []) {
    if (!a.poly || a.poly.length < 3) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of a.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    if (x1 < L.field.x0 || x0 > L.field.x1 || z1 < L.field.z0 || z0 > L.field.z1) continue;
    old.push({ kind: a.kind, x0, x1, z0, z1 });
  }
  const inApron = (b) => b.x0 >= L.apron.x0 && b.x1 <= L.apron.x1 && b.z0 >= L.apron.z0 && b.z1 <= L.apron.z1;
  const yUp = G + 0.11;
  const covered = [];
  for (const b of old) {
    if (b.kind !== 'taxiway') continue;
    if (inApron(b)) { flatRect(env.geo((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 'ground'), b.x0 - 0.05, b.z0 - 0.05, b.x1 + 0.05, b.z1 + 0.05, yUp, concrete, [K.CONCRETE, 0, 3, 0]); covered.push(b); continue; }
    // החלק של שטח ההסעה הישן שנכנס לרחבה (צפונית לקצה הפריסה)
    if (b.z0 < L.apron.z1 && b.z1 > L.apron.z1) {
      const xa = Math.max(b.x0, L.apron.x0), xb = Math.min(b.x1, L.apron.x1);
      if (xb > xa) flatRect(env.geo((xa + xb) / 2, L.apron.z1, 'ground'), xa, b.z0 - 0.05, xb, L.apron.z1, yUp, concrete, [K.CONCRETE, 0, 3, 0]);
    }
  }
  // ב. הסימונים הישנים שלא מתאימים לפריסה (קו האמצע של שטחי ההסעה הישנים, הפסים הרוחביים ברחבה) — מכוסים בצבע המשטח
  const isCov = (x, z) => covered.some((b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1);
  const asphAt = (x, z) => !isCov(x, z) && old.some((b) => b.kind === 'taxiway' && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1);
  for (const b of old) {
    const wide = b.x1 - b.x0 >= b.z1 - b.z0, xc = (b.x0 + b.x1) / 2, zc = (b.z0 + b.z1) / 2;
    if (b.kind === 'taxiway' && !covered.includes(b)) {
      if (wide && Math.abs(zc - L.taxi.z) > 0.6) stripe(mg(xc, zc), b.x0 + 1.5, zc, b.x1 - 1.5, zc, 0.62, yCover, asphaltC);
      if (!wide) stripe(mg(xc, zc), xc, b.z0 + 1.5, xc, b.z1 - 1.5, 0.62, yCover, asphaltC);
    } else if (b.kind === 'apron' && wide) {
      for (let x = b.x0 + 30; x < b.x1 - 30; x += 60) {
        // הפס נחתך לקטעים לפי המשטח שמתחתיו (בטון / אספלט / מכוסה)
        let z = b.z0 + 3.5;
        while (z < b.z1 - 3.5) {
          const kind = isCov(x, z + 0.25) ? 0 : asphAt(x, z + 0.25) ? 2 : 1;
          let e = z; while (e < b.z1 - 3.5 && (isCov(x, e + 0.25) ? 0 : asphAt(x, e + 0.25) ? 2 : 1) === kind) e += 0.5;
          e = Math.min(e, b.z1 - 3.5);
          if (kind) stripe(mg(x, z), x, z, x, e, 0.55, yCover, kind === 2 ? asphaltC : concreteC);
          z = e;
        }
      }
    }
  }

  // ---- קווי ההובלה והציר (צהוב, 0.25 מ') ----
  for (const line of L.lines) {
    if (L.park && inPark(line)) continue;
    const m = line[Math.floor(line.length / 2)];
    polyStripe(mg(m[0], m[1]), line, 0.25, yMark, yellow);
  }

  // ---- קווי השפה הכפולים של ציר ההסעה והקישורים (לפי taxiEdges, מוזזים פנימה) ----
  const tz = L.taxi.z;
  for (const e of L.taxiEdges) {
    const [a, b] = e;
    if (inPark(e)) continue;
    const vert = Math.abs(a[0] - b[0]) < 0.01;
    // כיוון "פנימה" — אל ציר ההסעה/הקישור הקרוב
    let ix = 0, iz = 0;
    if (vert) { const lx = [L.taxi.x0, L.taxi.xM, L.taxi.x1].reduce((p, q) => (Math.abs(q - a[0]) < Math.abs(p - a[0]) ? q : p)); ix = Math.sign(lx - a[0]); }
    else iz = Math.sign(tz - a[1]);
    for (const off of [0.45, 0.9]) {
      const g = mg((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      stripe(g, a[0] + ix * off, a[1] + iz * off, b[0] + ix * off, b[1] + iz * off, 0.15, yMark, yellow);
    }
  }

  // ---- סימוני המתנה לפני המסלול (2 רצופים בצד ההסעה + 2 מקווקווים בצד המסלול) ----
  const rwN = L.runway.z - L.runway.w / 2;
  for (const xL of [L.taxi.x0, L.taxi.xM, L.taxi.x1]) {
    const hw = L.taxi.w / 2, zH = rwN - 13;
    const g = mg(xL, zH);
    stripe(g, xL - hw + 0.4, zH - 1.35, xL + hw - 0.4, zH - 1.35, 0.15, yMark, yellow);
    stripe(g, xL - hw + 0.4, zH - 1.05, xL + hw - 0.4, zH - 1.05, 0.15, yMark, yellow);
    dashed(g, xL - hw + 0.4, zH - 0.45, xL + hw - 0.4, zH - 0.45, 0.15, yMark, yellow, 1, 1);
    dashed(g, xL - hw + 0.4, zH - 0.15, xL + hw - 0.4, zH - 0.15, 0.15, yMark, yellow, 1, 1);
    // שלט כתוב על הקרקע: מספר המסלול (אדום עם כתב לבן) לפני קו ההמתנה
    const zb = zH - 6;
    if (xL === L.taxi.x0) {
      // הטייס נוסע דרומה: "ימינה" = מערב, "למעלה" = דרום
      for (let k = 0; k < 16; k++) stripe(g, xL - 4, zb - 2 + k * 0.25, xL + 4, zb - 2 + k * 0.25, 0.26, yMark + 0.004, red);
      paintText(g, '09', xL, zb, 2.6, -1, 0, 0, 1, yMark + 0.008, white);
    }
  }

  // ---- מספרי המסלול ----
  {
    const z = L.runway.z;
    const g0 = mg(L.runway.x0 + 50, z), g1 = mg(L.runway.x1 - 50, z);
    paintText(g0, '09', L.runway.x0 + 50, z, 9, 0, 1, 1, 0, yMark, white);
    paintText(g1, '27', L.runway.x1 - 50, z, 9, 0, -1, -1, 0, yMark, white);
  }

  // ---- החניות ----
  const W = { A: 28, C: 43, E: 67 };
  for (const s of L.stands) {
    const g = mg(s.x, s.zNose + 20);
    const half = W[s.cls] / 2;
    // קווי עצירה לכל סוג מטוס (גלגל האף), פס לבן־צהוב רחב עם שם קצר
    const seen = new Set();
    for (const t of s.types) {
      const zo = Math.round(standOriginZ(s, t) * 2) / 2;
      if (seen.has(zo)) continue; seen.add(zo);
      stripe(g, s.x - 2.2, zo, s.x + 2.2, zo, 0.45, yMark, yellow);
    }
    // מספר החנייה על הבטון, לקריאה מתא הטייס של מטוס שנכנס צפונה
    paintText(g, s.id, s.x + 5.2, L.taxi.z - 33, 3.2, 1, 0, 0, -1, yMark, yellow);
    // אזור ציוד הקרקע (לבן מקווקו) מזרחית לאף, ליד החזית
    const ex0 = s.x + 6.5, ex1 = s.x + half - 2.4, ez0 = L.terminal.zFace + 2, ez1 = L.terminal.zFace + 9;
    if (ex1 - ex0 > 3) {
      dashed(g, ex0, ez0, ex1, ez0, 0.15, yMark, white, 1, 0.7);
      dashed(g, ex0, ez1, ex1, ez1, 0.15, yMark, white, 1, 0.7);
      dashed(g, ex0, ez0, ex0, ez1, 0.15, yMark, white, 1, 0.7);
      dashed(g, ex1, ez0, ex1, ez1, 0.15, yMark, white, 1, 0.7);
    }
    // תיבת "אסור לחנות" (אדום־לבן) מתחת לשרוול — מקום גלגלי השרוול במנוחה
    if (s.bridge) {
      const r = s.bridge.rot, R = s.bridge.rest;
      const sc = R.len - 3.65;
      const bx = r.x + Math.cos(R.yaw) * sc, bz = r.z + Math.sin(R.yaw) * sc;
      hatchBox(g, bx - 3.2, bz - 2.6, bx + 3.2, bz + 2.6, yMark, red, white);
      // אזור התנועה של השרוול: קשת אדומה מקווקוות (מעטפת הסיבוב)
      const R1 = 21, a0 = -0.15, a1 = 1.55;
      const n = 22;
      for (let k = 0; k < n; k += 2) {
        const p = a0 + ((a1 - a0) * k) / n, q = a0 + ((a1 - a0) * (k + 1)) / n;
        stripe(g, r.x + Math.cos(p) * R1, r.z + Math.sin(p) * R1, r.x + Math.cos(q) * R1, r.z + Math.sin(q) * R1, 0.18, yMark, red);
      }
    }
  }
  // גבולות החניות (קו ביטחון אדום): קו אחד בין שתי חניות סמוכות, וקווים בקצוות של כל קבוצה
  for (const grp of ['G', 'R', 'K']) {
    const S = L.stands.filter((s) => s.id[0] === grp).sort((a, b) => a.x - b.x);
    const xs = [];
    S.forEach((s, i) => {
      const half = W[s.cls] / 2;
      if (i === 0) xs.push(s.x - half + 1);
      const nx = S[i + 1]; if (nx && nx.x - s.x > half + W[nx.cls] / 2 + 30) xs.push(s.x + half - 1, nx.x - W[nx.cls] / 2 + 1); // מבנה ביניהן (מסוף המטען): קו לכל צד
      else xs.push(nx ? (s.x + half + nx.x - W[nx.cls] / 2) / 2 : s.x + half - 1);
    });
    let zTail = 0;
    for (const s of S) for (const t of s.types) zTail = Math.max(zTail, s.zNose + PLANE_INFO[t].L);
    const za = L.terminal.zFace + 1.2, zb = Math.min(L.apron.z1 - 6, zTail + 4);
    for (const x of xs) stripe(mg(x, (za + zb) / 2), x, za, x, zb, 0.2, yMark, red);
  }
  // קו הביטחון לאורך הרחבה (מעטפת החניות) — אדום, מקביל לחזית
  {
    const zR = L.taxi.z - L.taxi.w / 2 - 3.5;
    stripe(mg(cx, zR), L.apron.x0 + 4, zR, L.apron.x1 - 4, zR, 0.2, yMark, red);
  }
  void black; void cz;
}

// קופסה עם פסים אלכסוניים אדומים ומסגרת
function hatchBox(g, x0, z0, x1, z1, y, red, white) {
  stripe(g, x0, z0, x1, z0, 0.2, y, red, 0.1); stripe(g, x0, z1, x1, z1, 0.2, y, red, 0.1);
  stripe(g, x0, z0, x0, z1, 0.2, y, red, 0.1); stripe(g, x1, z0, x1, z1, 0.2, y, red, 0.1);
  // פסים ב-45°, חתוכים למלבן
  const H = z1 - z0;
  for (let d = x0 - H + 0.8; d < x1; d += 0.9) {
    let ax = d, az = z0, bx = d + H, bz = z1;
    if (ax < x0) { az += x0 - ax; ax = x0; }
    if (bx > x1) { bz -= bx - x1; bx = x1; }
    if (bz - az < 0.3) continue;
    stripe(g, ax, az, bx, bz, 0.28, y - 0.002, (Math.round((d - x0) / 0.9) & 1) ? white : red);
  }
}
