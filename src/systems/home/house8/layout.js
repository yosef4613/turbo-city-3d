// בית השחקן — הפריסה של כל רמה במגרש (פונקציות טהורות, בלי three): הבניינים, החלונות והדלתות (משותף לחוץ ולפנים),
// המוסך (החניות — שורה צפונית עד 6, ואחריה שורה דרומית מול השביל), הבריכה, המנחת, הגינה, הגדר והשער, השביל והתאורה.
// הצירים: מרחב מקומי של המגרש — x מזרחה, z דרומה (בלי סיבוב: rotY = 0), y למעלה. הבית פונה דרומה (החזית והדלת בצד z הגדול).
// במשחק הקודם (C3LV): הבית במערב המגרש, החניות בשורה מול השביל, הבריכה והמנחת במזרח — כאן אותו סדר, מותאם למגרש בראש הגבעה.
import { level, buildingType, FLOOR_H, GARAGE } from './levels.js';

export const STALL_W = 2.8, STALL_D = 5.6; // כמו C3LV.stalls: 28×56 פיקס' = 2.8×5.6 מ'
export const WALL_T = 0.3;                  // עובי הקיר החיצוני
export const DOOR_W = 1.0;                  // רוחב הדלת (HIN.DW)

const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// cfg: data/home/house8.json (lot, drive, garage, house, pad)
export function computeLayout(cfg, n) {
  const L = level(n);
  const G = cfg.garage, Hc = cfg.house;
  const fh = FLOOR_H[L.n - 1];
  const sites = L.sites.map((s) => {
    const T = buildingType(s.type);
    const x0 = Hc.x0 + s.dx, z0 = Hc.z0 + s.dz;
    const W = T.W, D = T.D;
    const nf = s.floors.length;
    const dl = T.dl ? 1 : 0;
    const doorX = dl ? W * 0.09 + 0.5 : W - W * 0.09 - 0.5; // HIN: 9% מהצד של הדלת (031:c3Door)
    const site = { b: s.b, type: s.type, T, x0, z0, x1: x0 + W, z1: z0 + D, W, D, nf, fh, floors: s.floors, st: s.st, pal: s.pal, doorX, main: s.b === 'H' };
    site.openings = openings(site, L.n);
    // מרפסת בקומה העליונה (חדר balcony שבולט דרומה)
    site.balconies = [];
    s.floors.forEach((rooms, f) => { for (const r of rooms) if (r[0] === 'balcony') site.balconies.push({ f, x0: x0 + r[1], x1: x0 + r[3], z0: z0 + r[2], z1: z0 + r[4] }); });
    // הדלת בעולם המקומי
    site.door = { x: x0 + doorX, z: z0 + D };
    return site;
  });
  const main = sites.find((s) => s.main);
  const cx0 = Math.min(...sites.map((s) => s.x0)), cx1 = Math.max(...sites.map((s) => s.x1));

  // ---- המוסך: שורה צפונית (פונה דרומה, אל השביל) עד 6 חניות, ואחריה שורה דרומית (פונה צפונה) ----
  const cap = GARAGE[L.n - 1];
  const nN = Math.min(6, cap), nS = Math.max(0, cap - 6);
  const stalls = [];
  for (let i = 0; i < nN; i++) stalls.push({ row: 'N', i, x: G.x1 - 0.2 - STALL_W * (i + 0.5), z: G.zN0 + STALL_D / 2 + 0.1, heading: 0 });
  for (let i = 0; i < nS; i++) stalls.push({ row: 'S', i, x: G.x1 - 0.2 - STALL_W * (i + 0.5), z: G.zS1 - STALL_D / 2 - 0.1, heading: Math.PI });
  const kind = L.n <= 2 ? 'carport' : 'garage';
  const garage = {
    kind, cap, nN, nS,
    north: nN ? { x0: G.x1 - 0.4 - STALL_W * nN, x1: G.x1, z0: G.zN0, z1: G.zN1, n: nN, kind } : null,
    south: nS ? { x0: G.x1 - 0.4 - STALL_W * nS, x1: G.x1, z0: G.zS0, z1: G.zS1, n: nS, kind: L.n >= 7 ? 'garage' : 'carport' } : null,
  };

  // ---- השביל: מהרחוב (cfg.drive.x0) לאורך המעבר בין שורות המוסך, עד הבית ----
  const D = cfg.drive;
  const driveEnd = cx0 - 1.2;
  const drive = { x0: D.x0, x1: driveEnd, z0: D.z0, z1: D.z1, edge: (z) => D.x0 + (D.skew || 0) * (z - D.z0) }; // edge — הקצה לפי קו שפת הכביש (אלכסוני)
  // מגרש הסיבוב מול הבית (רחבה) — בין המוסך לבית
  const court = { x0: G.x1 + 0.2, x1: driveEnd, z0: D.z0 - 0.4, z1: D.z1 + 2.2 };

  // ---- הבריכה, המזרקה, המנחת ----
  let aqua = null;
  if (L.aqua) {
    const P = L.aqua;
    if (L.n === 5) aqua = { x0: main.x1 + 3, z0: -5.2, w: P.w, d: P.d };
    else if (L.n === 6) aqua = { x0: cx1 - 10.5, z0: 3.6, w: P.w, d: P.d };
    else if (L.n === 7) aqua = { x0: cx1 - 8, z0: 4.6, w: P.w, d: P.d };
    else aqua = { x0: Math.min(main.x0 + (main.W - P.w) / 2, main.x0 + main.doorX - 4 - P.w), /* לא מתחת למדרגות הכניסה הרחבות */ z0: main.z1 + 2.6, w: P.w, d: P.d };
    aqua.x1 = aqua.x0 + aqua.w; aqua.z1 = aqua.z0 + aqua.d;
  }
  const pad = L.pad ? { x: cfg.pad.x, z: cfg.pad.z, r: cfg.pad.r } : null;
  const fountain = L.fountain ? (L.n === 7 ? { x: main.x0 + main.doorX + 6, z: main.z1 + 4.6, r: 1.7 } /* ליד המדרגות, לא מולן: על הסף היא חסמה את הכניסה בהליכה */ : { x: pad.x - 6.5, z: 5.2, r: 1.6 }) : null;
  const flags = [];
  for (let i = 0; i < (L.flags || 0); i++) flags.push({ x: L.n === 8 ? main.x0 + main.W / 2 : main.x1 + 1.2 + i * 1.6, z: L.n === 8 ? main.z1 + 1.4 : main.z1 + 1.2 });

  // ---- המדרגות מול כל דלת (מהסף עד הקרקע) — הבסיס של כל בניין מחושב בבנייה לפי השטח ----
  // ---- הגדר והשער ----
  const lot = cfg.lot;
  const fenceType = L.garden.fence;
  const gate = { x: lot.x0 - 0.3, z0: D.z0 - 0.4, z1: D.z1 + 0.4, type: fenceType, grand: L.n >= 7 };

  // ---- שטחים תפוסים (לעצים, לערוגות) ----
  const occ = [];
  const pushR = (x0, z0, x1, z1, m = 0) => occ.push([x0 - m, z0 - m, x1 + m, z1 + m]);
  for (const s of sites) pushR(s.x0, s.z0, s.x1, s.z1 + 2.4, 1.2);
  if (garage.north) pushR(garage.north.x0, garage.north.z0, garage.north.x1, garage.north.z1, 0.6);
  if (garage.south) pushR(garage.south.x0, garage.south.z0, garage.south.x1, garage.south.z1, 0.6);
  pushR(drive.x0, drive.z0, drive.x1 + 2, drive.z1, 1.2);
  pushR(court.x0, court.z0, court.x1, court.z1, 0.8);
  if (aqua) pushR(aqua.x0, aqua.z0, aqua.x1, aqua.z1, 2.2);
  if (pad) pushR(pad.x - pad.r, pad.z - pad.r, pad.x + pad.r, pad.z + pad.r, 1.5);
  if (fountain) pushR(fountain.x - fountain.r, fountain.z - fountain.r, fountain.x + fountain.r, fountain.z + fountain.r, 1);
  // השביל להולכי רגל: מקצה השביל לדלת הראשית
  const walk = [[driveEnd - 0.2, (D.z0 + D.z1) / 2], [driveEnd - 0.2, main.z1 + 1.8], [main.door.x, main.z1 + 1.8]];
  const free = (x, z, m = 0) => !occ.some((r) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m) && !nearWalk(walk, x, z, 1.4 + m);

  // ---- עצים, ערוגות, ספסלים — דטרמיניסטי לפי הרמה ----
  const trees = [], plots = [], benches = [], extras = [];
  const types = ['olive', 'cypress', 'citrus', 'pine', 'palm'];
  let seed = L.n * 97;
  const want = L.garden.trees;
  for (let k = 0; k < 400 && trees.length < want + 6; k++) {
    seed++;
    const x = lot.x0 + 1.5 + hash(seed) * (lot.x1 - lot.x0 - 3), z = lot.z0 + 1 + hash(seed + 0.5) * (lot.z1 - lot.z0 - 2);
    if (!inLot(cfg, x, z, 1.2) || !free(x, z, 1.4)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 4.2)) continue;
    const t = types[Math.floor(hash(seed + 3.3) * (L.n >= 5 ? 5 : 4))];
    trees.push({ x, z, s: 0.85 + hash(seed + 1.7) * 0.45, type: t });
    occ.push([x - 1.2, z - 1.2, x + 1.2, z + 1.2]);
  }
  for (let k = 0; k < 300 && plots.length < L.garden.plots; k++) {
    seed++;
    const x = lot.x0 + 2 + hash(seed) * (lot.x1 - lot.x0 - 4), z = lot.z0 + 1 + hash(seed + 0.5) * (lot.z1 - lot.z0 - 2);
    const w = 2.4 + hash(seed + 2) * 1.6, d = 0.9;
    if (!inLot(cfg, x, z, 1.5) || !free(x, z, 1.6)) continue;
    plots.push({ x, z, w, d, ry: hash(seed + 4) > 0.5 ? 0 : Math.PI / 2 });
    occ.push([x - w / 2 - 0.5, z - w / 2 - 0.5, x + w / 2 + 0.5, z + w / 2 + 0.5]);
  }
  for (let k = 0; k < 200 && benches.length < L.garden.bench; k++) {
    seed++;
    const x = lot.x0 + 2 + hash(seed) * (lot.x1 - lot.x0 - 4), z = lot.z0 + 1.5 + hash(seed + 0.5) * (lot.z1 - lot.z0 - 3);
    if (!inLot(cfg, x, z, 1.5) || !free(x, z, 1.2)) continue;
    benches.push({ x, z, ry: z > 0 ? Math.PI : 0 });
    occ.push([x - 1.2, z - 0.8, x + 1.2, z + 0.8]);
  }
  const place = (w, d, tag, m = 1) => {
    for (let k = 0; k < 300; k++) {
      seed++;
      const x = lot.x0 + 2 + hash(seed) * (lot.x1 - lot.x0 - 4), z = lot.z0 + 1.5 + hash(seed + 0.5) * (lot.z1 - lot.z0 - 3);
      if (!inLot(cfg, x, z, Math.max(w, d) / 2 + 0.6) || !free(x, z, Math.max(w, d) / 2 + m)) continue;
      extras.push({ tag, x, z, w, d });
      occ.push([x - w / 2 - m, z - d / 2 - m, x + w / 2 + m, z + d / 2 + m]);
      return;
    }
  };
  if (L.garden.veg) place(3.2, 2.2, 'veg');
  if (L.garden.shed) place(2.4, 2, 'shed');
  if (L.garden.pergola) place(4, 3.2, 'pergola');
  if (L.n <= 3) place(2.4, 1.6, 'swing');
  const loungers = [];
  if (aqua) for (let i = 0; i < (L.garden.loungers || 0); i++) loungers.push({ x: aqua.x0 + 1 + i * 1.4, z: aqua.z0 - 1.5, ry: 0 });

  // ---- פנסים לאורך השביל ----
  const lamps = [];
  for (let x = D.x0 + 4; x < driveEnd - 2; x += 9) lamps.push({ x, z: D.z1 + 0.5 });

  // שני עצי פרי קרובים לדלת: הדר (חורף ואביב) ותאנה (קיץ וסתיו) — תמיד יש מה לקטוף (home/life/yard.js)
  { const kept = trees.slice(0, want), near = kept.slice().sort((a, b) => Math.hypot(a.x - main.door.x, a.z - main.z1 - 2) - Math.hypot(b.x - main.door.x, b.z - main.z1 - 2)); for (const t of kept) if (t.type === 'citrus') t.type = 'olive'; if (near[0]) near[0].type = 'citrus'; if (near[1]) near[1].type = 'fig'; }

  return { n: L.n, L, fh, sites, main, cx0, cx1, stalls, garage, drive, court, aqua, pad, fountain, flags, gate, walk, trees: trees.slice(0, want), plots, benches, extras, loungers, lamps, occ };
}

function nearWalk(pl, x, z, r) {
  for (let i = 1; i < pl.length; i++) {
    const [ax, az] = pl[i - 1], [bx, bz] = pl[i];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
    let t = ((x - ax) * dx + (z - az) * dz) / L2; t = Math.max(0, Math.min(1, t));
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r) return true;
  }
  return false;
}

// בתוך המגרש (עם שוליים m)
export function inLot(cfg, x, z, m = 0) {
  const l = cfg.lot;
  if (x < l.x0 + m || x > l.x1 - m || z < l.z0 + m || z > l.z1 - m) return false;
  for (const c of cfg.lot.cut || []) if (x > c[0] - m && x < c[2] + m && z > c[1] - m && z < c[3] + m) return false;
  return true;
}

// ---------- החלונות והדלתות של בניין (משותף לחוץ ולפנים) ----------
// כל פתח: { side: 'N'|'S'|'E'|'W', f: קומה, a, b: לאורך הצד (מטרים מתחילת הצד: N/S מ-x0, E/W מ-z0), lo, hi: מהרצפה, kind: 'win'|'door'|'french'|'garden' }
export function openings(site, n) {
  const { W, D, T, floors, doorX } = site;
  const out = [];
  const modern = !!T.modern, grand = !!T.grand || !!T.palace, studio = !!T.studio;
  const H = site.fh;
  const winH = modern ? [0.15, H - 0.45] : grand ? [0.75, Math.min(H - 0.5, 2.7)] : [0.9, 2.2];
  const tol = 0.05;
  floors.forEach((rooms, f) => {
    // אילו חדרים צמודים למרפסת (לדלת יציאה)
    const bal = rooms.find((r) => r[0] === 'balcony');
    for (const r of rooms) {
      const [t, x0, y0, x1, y1] = r;
      if (t === 'balcony' || t === 'terrace') continue;
      const sides = [];
      if (y0 <= tol) sides.push(['N', x0, x1]);
      if (Math.abs(y1 - D) <= tol) sides.push(['S', x0, x1]);
      if (x0 <= tol) sides.push(['W', y0, y1]);
      if (Math.abs(x1 - W) <= tol) sides.push(['E', y0, y1]);
      for (const [side, a0, a1] of sides) {
        const len = a1 - a0;
        if (len < 1.2) continue;
        let ww = modern ? 1.7 : grand ? 1.25 : 1.1;
        let count = Math.max(1, Math.floor((len - 0.5) / (modern ? 2.6 : 2.3)));
        let lo = winH[0], hi = winH[1];
        if (t === 'wet' || t === 'storage') { count = 1; ww = 0.7; lo = Math.max(lo, 1.45); hi = Math.min(hi, 2.15); }
        else if (t === 'hall' || t === 'entry' || t === 'closet') count = Math.min(count, 1);
        if (studio) { count = Math.max(1, Math.floor(len / 1.6)); ww = len / count - 0.12; lo = 0.05; hi = H - 0.25; }
        for (let i = 0; i < count; i++) {
          const c = a0 + (i + 0.5) * (len / count);
          let kind = 'win', l = lo, h = hi, w = ww;
          // הדלת הראשית: קומת הקרקע, הצד הדרומי
          if (f === 0 && side === 'S' && Math.abs(c - doorX) < w / 2 + DOOR_W / 2 + 0.35) continue;
          // דלת יציאה למרפסת
          if (bal && side === 'S' && f > 0 && c > bal[1] + 0.5 && c < bal[3] - 0.5 && i === 0) { kind = 'french'; l = 0; h = Math.min(H - 0.45, 2.3); w = Math.max(ww, 1.2); }
          // רמה 4: דלת זכוכית לגינה (מהסלון, בצד המזרחי)
          if (n === 4 && f === 0 && t === 'living' && side === 'E' && i === 0) { kind = 'garden'; l = 0; h = 2.3; w = 2.2; }
          // רמה 5: יציאה לבריכה
          if (n >= 5 && f === 0 && (t === 'living' || t === 'dining') && side === 'S' && i === 0 && !studio) { kind = 'garden'; l = 0; h = Math.min(H - 0.45, 2.5); w = Math.max(w, 2.2); }
          const a = Math.max(a0 + 0.35, c - w / 2), b = Math.min(a1 - 0.35, c + w / 2);
          if (b - a < 0.45) continue;
          out.push({ side, f, a, b, lo: l, hi: h, kind, room: t });
        }
      }
    }
  });
  // הדלת הראשית
  out.push({ side: 'S', f: 0, a: doorX - DOOR_W / 2 - 0.05, b: doorX + DOOR_W / 2 + 0.05, lo: 0, hi: 2.25, kind: 'door', room: 'entry' });
  return out;
}

// הדלת הראשית של הבית ברמה (לכניסה מבחוץ), בלי הבסיס (y) — הבנייה מוסיפה
export function mainDoor(layout) {
  const m = layout.main;
  return { x: m.door.x, z: m.door.z };
}
