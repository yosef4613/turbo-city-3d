// הסורק של clear_roads.mjs — רץ בתוך הדף (page.evaluate(install)). הכול בפנים: הפונקציה מועברת כטקסט.
export function install() {
  const T = window.__TC3D, C = T.api('city'), W = T.api('world');
  const N = C.pedNet(), FP = N.FP, H = N.H;
  const CURB = 0.15;
  // משטח הכביש בנקודה, בגובה קרוב ל-y (או כל גובה)
  const roadY = (x, z, yn) => FP.yAt(x, z, yn);
  // האי שבאמצע כיכר (דקלים, ערוגה) — לא נתיב
  const rounds = N.J.filter((j) => j.type === 'round');
  const inIsland = (x, z) => rounds.some((j) => Math.hypot(x - (j.n ? j.n.x : j.x), z - (j.n ? j.n.z : j.z)) < j.R * 0.55);
  // כל הנקודה וגם 0.3 מ' סביבה על כביש — לא על אבן השפה
  const inLane = (x, z, y) => {
    if (inIsland(x, z)) return null;
    const r = roadY(x, z, y == null ? null : y - 1.4);
    if (r == null) return null;
    for (const [dx, dz] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) if (roadY(x + dx, z + dz, r) == null) return null;
    return r;
  };

  // ---------- רשת קטעי הכביש עם מדרכה ----------
  const G = 16, segs = new Map(), gk = (i, j) => i * 100003 + j;
  const put = (m, c, x0, z0, x1, z1, o) => { for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) { const k = gk(i, j); let l = m.get(k); if (!l) m.set(k, (l = [])); l.push(o); } };
  N.E.forEach((q, ei) => {
    const p = q.pts;
    for (let i = 0; i + 1 < p.length; i++) {
      const a = p[i], b = p[i + 1], R = q.hw + Math.max(q.sw || 0, 1) + 2;
      put(segs, G, Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, { q, ei, ax: a[0], az: a[1], dx: b[0] - a[0], dz: b[1] - a[1], l2: (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1e-9 });
    }
  });
  const walkAt = (x, z) => {
    for (const s of segs.get(gk(Math.floor(x / G), Math.floor(z / G))) || []) {
      const q = s.q; if (!(q.sw >= 1.2)) continue;
      const t = ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2; if (t < 0 || t > 1) continue;
      const d = Math.hypot(s.ax + s.dx * t - x, s.az + s.dz * t - z);
      if (d > q.hw + 0.05 && d < q.hw + q.sw) return true;
    }
    return false;
  };
  const surfY = (x, z, yn) => { const r = C.heightOnRoad(x, z); return r != null && (yn == null || Math.abs(r - yn) < 4) ? r : H(x, z) + 0.1; };

  // ---------- דלתות ----------
  const doorG = new Map();
  const addDoor = (x, z, nx, nz, w, name, y) => put(doorG, 8, x - 3, z - 3, x + 3, z + 3, { x, z, nx, nz, w, name, y });
  // נאסף מחדש בכל סריקה: דלת הבית זזה עם הרמה
  const collectDoors = () => {
    doorG.clear();
    for (const s of C.shops()) if (s.sign) addDoor(s.sign.x, s.sign.z, s.sign.nx, s.sign.nz, 0.7, 'shop:' + s.name);
    for (const d of T.doors()) addDoor(d.x, d.z, d.nx, d.nz, Math.min(d.w, 1.6), 'door', d.y);
  };
  const doorAt = (x, z) => {
    for (const d of doorG.get(gk(Math.floor(x / 8), Math.floor(z / 8))) || []) {
      const X = x - d.x, Z = z - d.z, o = X * d.nx + Z * d.nz, s = -X * d.nz + Z * d.nx;
      if (o > 0.6 && o < 1.5 && Math.abs(s) < d.w - 0.1) return d; // עד 0.6 מ' — הקיר והמשקוף עצמם
    }
    return null;
  };

  const scene = () => { let o = T.api('render').camera(); const R = T.api('render'); if (R.scene) return R.scene(); while (o.parent) o = o.parent; return o; };
  // מה לא נסרק: קרקע ומים (משטחים), דברים שזזים, עותקים רחוקים (אותם עצמים בגאומטריה דלה), מטילי צל, ומפולת של משימה (בכוונה על הכביש)
  const SKIP = /^(tc-|render:water|world-terrain|world-water|world-areas|vehicle|player|yosef|traffic|transit|airport-fleet|fire|missions|journal|police|npc|peds|ch3-|ch4-|city-shadow|city-rockslide|city-walls-sheet|city-ground-sheet|inside-|rooms-entrance-leaves|crew|growth-shadow|growth-glass|home-door|.*-far$|.*prewarm|.*warm$)/;

  function scan(scope) {
    const root = scene(); root.updateMatrixWorld(true);
    collectDoors();
    const hits = new Map(), occ = new Set(), issues = [];
    let nTris = 0, nItems = 0, curTri = null;
    const near = scope.around;
    const okPlace = (x, z) => !near || Math.hypot(x - near[0], z - near[1]) < near[2];
    const hit = (type, what, x, z, h) => {
      const k = type + '|' + what + '|' + Math.floor(x / 1.5) + '|' + Math.floor(z / 1.5);
      let o = hits.get(k);
      if (!o) hits.set(k, (o = { type, what, x, z, n: 0, lo: h, hi: h, tri: curTri }));
      o.n++; o.lo = Math.min(o.lo, h); o.hi = Math.max(o.hi, h);
    };
    const occKey = (x, z) => (Math.floor(x / 0.2) + 10000) * 100000 + Math.floor(z / 0.2) + 10000;
    // נקודה אחת של עצם מוצק: על נתיב / על מדרכה / מול דלת
    const point = (what, x, y, z, kinds = 'lwd') => {
      if (kinds.includes('l')) {
        const r = roadY(x, z, y - 1.4);
        // צמרת של עץ מעל שפת הכביש — רגיל; רק מה שנמוך ממנה
        if (r != null) { const h = y - r; if (h > 0.4 && h < (what.startsWith('world-vegetation') ? 1.3 : 2.3) && inLane(x, z, y) != null) hit('lane', what, x, z, h); return; }
      }
      const g = surfY(x, z, y), h = y - g;
      if (kinds.includes('w') && h > 0.55 && h < 2.0 && walkAt(x, z)) occ.add(occKey(x, z)); // פני המדרכה ב-0.15 מעל surfY; מדרגה ושפה אינן עצם
      // מול דלת: ביחס לסף שלה (מרפסת כניסה גבוהה מהקרקע)
      if (kinds.includes('d')) { const d = doorAt(x, z); if (d) { const hd = d.y != null ? y - d.y : h - 0.15; if (hd > 0.4 && hd < 1.85) hit('door', what + ' ← ' + d.name, x, z, hd); } }
    };

    // ---------- 1. כל המשולשים ----------
    const coarse = new Map(); // תא 8 מ': יש בסביבה כביש, מדרכה או דלת?
    const busy = (x0, z0, x1, z1) => {
      for (let i = Math.floor(x0 / 8); i <= Math.floor(x1 / 8); i++) for (let j = Math.floor(z0 / 8); j <= Math.floor(z1 / 8); j++) {
        const k = gk(i, j); let v = coarse.get(k);
        if (v === undefined) {
          v = !!doorG.get(k);
          for (let a = 0.5; !v && a < 8; a += 1.75) for (let b = 0.5; !v && b < 8; b += 1.75) { const x = i * 8 + a, z = j * 8 + b; v = roadY(x, z, null) != null || walkAt(x, z); }
          coarse.set(k, v);
        }
        if (v) return true;
      }
      return false;
    };
    const nameOf = (o) => { const L = []; for (let p = o; p && p !== root; p = p.parent) if (p.name) L.unshift(p.name.replace(/-\d[-\d]*$/, '')); return L.slice(-2).join('/') || o.type; };
    const meshes = [];
    const visit = (o, inScope) => {
      if (o !== root && o.name && SKIP.test(o.name)) return;
      if (!o.visible && o.parent && o.parent.name === 'bridge-tower') return; // זרועות המחסום: מוסתרות עד שמתקרבים, ואז מורמות
      if (/^door-/.test(o.name) && o.parent && o.parent.name === 'civic-entrances') return; // כנפי הדלת עצמן
      const s = inScope || (scope.roots && scope.roots.some((r) => o.name === r || o.name.startsWith(r + '-')));
      if ((scope.all || s) && o.isMesh && o.geometry && o.geometry.attributes.position) {
        const m = o.material, ghost = m && !Array.isArray(m) && (m.colorWrite === false || (m.transparent && m.depthWrite === false));
        if (!ghost) meshes.push(o);
      }
      for (const c of o.children) visit(c, s);
    };
    visit(root, false);
    // שכבת הפרטים (גגוני כניסה, פנסי קיר, מעקות גשרים, מסילה) נבנית במשחק רק מקרוב — בונים אותה כאן כולה
    if (scope.all) for (const g of C.detailScan()) {
      const a = g.p, E = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
      meshes.push({ name: 'city-detail', matrixWorld: { elements: E }, geometry: { index: null, attributes: { position: { array: a, count: g.count, getX: (i) => a[i * 3], getY: (i) => a[i * 3 + 1], getZ: (i) => a[i * 3 + 2] } } } });
    }
    for (const o of meshes) {
      const P = o.geometry.attributes.position, I = o.geometry.index;
      if (!P.array.length) continue;
      const count = I ? I.count : P.count;
      const nInst = o.isInstancedMesh ? o.count : 1;
      const what = nameOf(o);
      for (let inst = 0; inst < nInst; inst++) {
        let e = o.matrixWorld.elements;
        if (o.isInstancedMesh) { const m = o.matrixWorld.clone(), a = o.matrixWorld.clone(); a.fromArray(o.instanceMatrix.array, inst * 16); m.multiply(a); e = m.elements; }
        const dk = (P.data ? P.data.array : P.array);
        const key = e[12].toFixed(2) + ',' + e[13].toFixed(2) + ',' + e[14].toFixed(2) + ',' + count;
        const used = dk.__cr || (dk.__cr = new Set()); if (used.has(scope.id + key)) continue; used.add(scope.id + key); // אריחים ששולחים את אותו חוצץ — פעם אחת
        const V = [0, 0, 0, 0, 0, 0, 0, 0, 0];
        for (let t = 0; t + 2 < count; t += 3) {
          for (let k = 0; k < 3; k++) {
            const v = I ? I.getX(t + k) : t + k, x = P.getX(v), y = P.getY(v), z = P.getZ(v);
            V[k * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; V[k * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; V[k * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          }
          const x0 = Math.min(V[0], V[3], V[6]), x1 = Math.max(V[0], V[3], V[6]), z0 = Math.min(V[2], V[5], V[8]), z1 = Math.max(V[2], V[5], V[8]);
          if (!okPlace(x0, z0) || x1 - x0 > 400 || z1 - z0 > 400) continue;
          nTris++;
          if (!busy(x0, z0, x1, z1)) continue;
          const y0 = Math.min(V[1], V[4], V[7]), y1 = Math.max(V[1], V[4], V[7]), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
          const g = H(cx, cz), br = C.heightOnRoad(cx, cz);
          if ((y1 < g + 0.3 || y0 > g + 3.2) && br == null) continue;
          // משטח אופקי נמוך (מדרגה, ריצוף) — לא עצם; משטחים אופקיים בגובה אדם נשארים
          const ux = V[3] - V[0], uy = V[4] - V[1], uz = V[5] - V[2], vx = V[6] - V[0], vy = V[7] - V[1], vz = V[8] - V[2];
          const L = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(V[6] - V[3], V[7] - V[4], V[8] - V[5]));
          const n = Math.min(80, Math.max(1, Math.ceil(L / 0.35)));
          if (scope.debug) curTri = [x0, y0, z0, x1, y1, z1].map((v) => +v.toFixed(2));
          for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) {
            const u = a / n, v = b / n;
            point(what, V[0] + ux * u + vx * v, V[1] + uy * u + vy * v, V[2] + uz * u + vz * v);
          }
        }
      }
    }

    // ---------- 2. התנגשות ----------
    const boxPts = (b, what, kinds) => {
      const nx = Math.max(1, Math.ceil((b.maxX - b.minX) / 0.35)), nz = Math.max(1, Math.ceil((b.maxZ - b.minZ) / 0.35));
      if (nx > 400 || nz > 400) return;
      const y0 = b.y0 != null ? b.y0 : H(b.minX, b.minZ), y1 = b.y1 != null ? b.y1 : y0 + (b.h || 1);
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
        const x = b.minX + ((b.maxX - b.minX) * i) / nx, z = b.minZ + ((b.maxZ - b.minZ) * j) / nz;
        for (let y = y0 + 0.2; y <= y1 + 0.01; y += 0.6) point(what, x, y, z, kinds);
      }
    };
    const statics = T.api('vehicles').staticList ? T.api('vehicles').staticList() : [];
    for (const p of statics) {
      const id = String(p.id);
      if (p.kind === 'rail' || /^\d+$/.test(id) || (!scope.all && !id.startsWith('growth:'))) continue;
      // המצולע עצמו (לא הקופסה שמקיפה אותו)
      const P = []; for (let i = 0; i < p.pts.length; i += 2) P.push([p.pts[i], p.pts[i + 1]]);
      if (p.minX === Infinity || !okPlace(p.minX, p.minZ)) continue;
      nItems++;
      const what = 'static:' + id.replace(/-\d+$/, '');
      for (let x = p.minX; x <= p.maxX; x += 0.3) for (let z = p.minZ; z <= p.maxZ; z += 0.3) if (inPoly(x, z, P)) for (let y = p.base + 0.5; y < p.base + Math.min(p.h, 2.6); y += 0.7) point(what, x, y, z, 'lwd');
    }
    if (scope.all) {
      const boxes = C.collidersNear(2000, 2000, 6000).slice();
      for (const b of boxes) {
        // מעקה: הקו שלו עצמו (לא הקופסה) — חוצה נתיב?
        if (b.seg) { const [x0, z0, x1, z1] = b.seg, n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.3)); nItems++; for (let i = 0; i <= n; i++) point('rail', x0 + ((x1 - x0) * i) / n, b.y1 - 0.3, z0 + ((z1 - z0) * i) / n, 'l'); continue; }
        if (typeof b.id === 'number' || b.rail) continue; // בניינים — לפי המצולע (למטה); שאר קופסאות המעקות — בשולי הכביש
        nItems++;
        boxPts(b, 'collider:' + String(b.id).replace(/[-:]?\d+$/, ''), 'ld');
      }
    }

    // ---------- 3. ריהוט הרחוב, עצים, מכוניות חונות ----------
    function inPoly(x, z, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; }
    if (scope.all) {
      const S = C.streetItems(), items = [];
      for (const it of S.items) {
        const what = 'prop:' + it.kind;
        if (it.kind === 'billboard' && it.poles) { for (const p of it.poles) items.push({ what, x: p[0], z: p[1], r: p[2], y: it.y, h: 3 }); continue; }
        items.push({ what, x: it.x, z: it.z, r: it.kind === 'lamp' || it.kind === 'signal' ? 0.16 : it.r, y: it.y, h: 2.2, id: it.id }); // r של פנס — תחום הפגיעה, לא עובי העמוד
      }
      for (const t of S.trees) items.push({ what: 'tree', x: t[0], z: t[1], r: 0.25, y: null, h: 2.2 });
      for (const s of C.parkedSlots()) items.push({ what: 'parked', x: s.x, z: s.z, r: s.W, y: null, h: 1.2, car: s });
      const IG = new Map();
      for (const it of items) {
        nItems++;
        const base = it.y != null ? it.y : surfY(it.x, it.z);
        const pts = [[it.x, it.z]];
        if (it.car) { const s = it.car, fx = Math.sin(s.h), fz = -Math.cos(s.h); for (const a of [-1, -0.5, 0.5, 1]) for (const b of [-0.9, 0, 0.9]) pts.push([it.x + fx * s.L * a * 0.9 - fz * s.W * b, it.z + fz * s.L * a * 0.9 + fx * s.W * b]); }
        else for (let a = 0; a < 8; a++) pts.push([it.x + Math.cos(a * 0.785) * it.r * 0.9, it.z + Math.sin(a * 0.785) * it.r * 0.9]);
        // מכונית חונה על הנתיב — tests/city/parked.mjs (יש להן רצועת חניה בתוך הכביש)
        for (const [x, z] of pts) for (const dy of [0.6, 1.2]) point(it.what, x, base + dy, z, it.car ? 'wd' : 'lwd');
        // עמוד גבוה (פנס, רמזור) שעובר דרך סיפון של גשר
        if (it.what === 'prop:lamp' || it.what === 'prop:signal') for (let dy = 2.4; dy < 8; dy += 0.8) point(it.what + ' דרך גשר', it.x, base + dy, it.z, 'l');
        // בתוך בניין
        for (const b of C.polysNear(it.x, it.z, 1)) if (b.ring && b.y0 < base + 1 && b.y1 > base + 0.5 && inPoly(it.x, it.z, b.ring)) { hit('inside', it.what + ' בבניין', it.x, it.z, 0); break; }
        // בתוך עצם אחר
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of IG.get(gk(Math.floor(it.x / 8) + i, Math.floor(it.z / 8) + j)) || []) {
          let d;
          if (o.car || it.car) {
            const c = it.car ? it : o, q = c === it ? o : it, s = c.car; if (q.car && Math.abs(Math.sin(s.h - q.car.h)) < 0.2) { const dx = q.x - c.x, dz = q.z - c.z, al = Math.abs(dx * Math.sin(s.h) - dz * Math.cos(s.h)), la = Math.abs(dx * Math.cos(s.h) + dz * Math.sin(s.h)); if (al < s.L + q.car.L - 0.3 && la < s.W + q.car.W - 0.2) hit('inside', 'parked בתוך parked', it.x, it.z, 0); continue; }
            const dx = q.x - c.x, dz = q.z - c.z, al = Math.abs(dx * Math.sin(s.h) - dz * Math.cos(s.h)), la = Math.abs(dx * Math.cos(s.h) + dz * Math.sin(s.h));
            if (al < s.L + q.r - 0.15 && la < s.W + q.r - 0.15) hit('inside', q.what + ' בתוך מכונית חונה', q.x, q.z, 0);
            continue;
          }
          d = Math.hypot(o.x - it.x, o.z - it.z);
          if (d < (o.r + it.r) * 0.55 && !(o.what === 'prop:billboard' && it.what === 'prop:billboard')) hit('inside', it.what + ' בתוך ' + o.what, it.x, it.z, 0);
        }
        put(IG, 8, it.x, it.z, it.x, it.z, it);
        // מרחף / שקוע מול הקרקע
        if (it.y != null) { const road = C.heightOnRoad(it.x, it.z), g = road != null && Math.abs(road - it.y) < 4 ? road : H(it.x, it.z); const gap = it.y - g; if (gap > 0.4) hit('float', it.what, it.x, it.z, gap); if (gap < -0.1) hit('sunk', it.what, it.x, it.z, gap); }
      }
    }

    // ---------- 4. מדרכה חסומה ----------
    if (occ.size) {
      N.E.forEach((q) => {
        if (!(q.sw >= 1.2) || q.e.cls === 'highway') return;
        const p = q.pts;
        let prev = [false, false];
        for (let i = 0; i + 1 < p.length; i++) {
          const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1], L = Math.hypot(dx, dz); if (!L) continue;
          const tx = dx / L, tz = dz / L;
          for (let s = 0; s < L; s += 0.4) for (const side of [-1, 1]) {
            let run = 0, best = 0, any = false, at = null;
            for (let o = q.hw + 0.1; o <= q.hw + q.sw - 0.05; o += 0.15) {
              const x = p[i][0] + tx * s - tz * o * side, z = p[i][1] + tz * s + tx * o * side;
              if (occ.has(occKey(x, z))) { any = true; at = at || [x, z]; run = 0; } else { run += 0.15; if (run > best) best = run; }
            }
            const k = side > 0 ? 1 : 0, b = any && best < 0.35; // "מדרכה שלמה": לא נשאר מקום לעבור
            // חסימה = המדרכה נסגרת (לא רק עמוד בצד)
            if (b && !prev[k] && roadY(at[0], at[1], null) == null) hit('walk', 'מדרכה', at[0], at[1], best);
            prev[k] = b;
          }
        }
      });
    }

    for (const o of hits.values()) issues.push({ type: o.type, what: o.what, x: +o.x.toFixed(1), z: +o.z.toFixed(1), n: o.n, info: `h=${o.lo.toFixed(2)}..${o.hi.toFixed(2)} n=${o.n}`, ...(o.tri ? { tri: o.tri } : {}) });
    // איחוד תאים שכנים של אותו עצם
    const merged = [];
    for (const i of issues.sort((a, b) => b.n - a.n)) { const m = merged.find((j) => j.type === i.type && j.what === i.what && Math.hypot(j.x - i.x, j.z - i.z) < 4); if (m) m.n += i.n; else merged.push(i); }
    return { issues: merged, tris: nTris, items: nItems };
  }
  let id = 0;
  window.__CR = { scan: (s) => scan({ ...s, id: ++id + ':' }) };
}
