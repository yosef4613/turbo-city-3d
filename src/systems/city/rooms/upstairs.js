// הקומות שמעל הלובי (r9-inside): מה יש בכל בניין, באיזו קומה, ולאן פונה החלון. נטען עם העיר, ולכן קצר ובלי three.
// הקומה עצמה — up_office.js / up_flat.js — נטענת רק כשהמעלית עולה אליה (index.js · ride), והיא "מקום קל": אחת בזיכרון בכל רגע.
const rnd = (n, k = 0) => { let t = Math.imul((n * 7919 + k * 104729) ^ 0x5bd1e995, 0x27d4eb2d); t = Math.imul(t ^ (t >>> 15), 0x85ebca6b); return ((t ^ (t >>> 13)) >>> 0) / 4294967296; };
export const roll = rnd;
// סוג → שמות. השם נבחר לפי הבניין
export const OFFICE = {
  arch: ['קו ואבן אדריכלים', 'שקד אדריכלים', 'משרד אדריכלים קומה טובה', 'זווית ישרה אדריכלים'],
  news: ['עיתון הבוקר של טורבו סיטי', 'עיתון הד הרחוב', 'עיתון הכותרת', 'השבועון שישי בעיר'],
  startup: ['קוביקו רובוטים', 'סטארט־אפ נמלים', 'סטארט־אפ עוד רגע', 'מפרש תוכנה'],
  ship: ['ים ומטען — חברת ספנות', 'עוגן ובניו ספנות', 'קו הגל ספנות', 'שבע רוחות ספנות'],
  accounts: ['ניר ובניו רואי חשבון', 'שקל ועוד שקל', 'הסכום הנכון רואי חשבון', 'אלף ואחת חשבונאות'],
  studio: ['אולפן צליל נקי', 'אולפני הדממה', 'אולפן הקלטות תו אחרון', 'אולפן ארבע שכונות'],
};
export const FLAT = {
  clocks: ['השען', 'אספן השעונים'], family: ['המשפחה הגדולה', 'שמונה ילדים ומרפסת'], plants: ['הג׳ונגל', 'הגנן והתוכי'], cook: ['המטבח הפתוח', 'הסיר הגדול'], paint: ['השיפוצניק', 'הצבע והסולם'],
};
export const NAMES = ['לוי', 'כהן', 'מזרחי', 'פרידמן', 'אוחיון', 'ביטון', 'שפירא', 'אזולאי', 'רוזן', 'דהן', 'קליין', 'חדד', 'וייס', 'גבאי', 'הלל'];
const OK = Object.keys(OFFICE), FK = Object.keys(FLAT);

/** הקומות של בניין: [{id, slot, kind, floor, name, note, y (גובה העין מעל הכניסה)}] */
export function floorsOf(bid, h, type) {
  if (type === 'office' || type === 'bank') { // בנק — סניף בקומת הקרקע של מגדל; מעליו משרדים
    const n = Math.max(2, 1 + Math.floor((h - 5.4) / 3.6)), top = Math.max(2, n - Math.floor(rnd(bid, 1) * Math.min(3, n / 3))), k = Math.floor(rnd(bid, 2) * OK.length), L = [];
    const put = (slot, floor, kind) => L.push({ id: `up_${bid}_${slot}`, slot, floor, kind, type: 'office', name: OFFICE[kind][Math.floor(rnd(bid, 3 + slot) * 4)], y: Math.min(h - 1.4, 4.4 + (floor - 2) * 3.6 + 1.7) });
    put(0, top, OK[k]); if (n >= 8) put(1, Math.max(2, Math.round(top * (0.45 + rnd(bid, 5) * 0.2))), OK[(k + 1 + Math.floor(rnd(bid, 6) * 4)) % OK.length]);
    return L;
  }
  const n = Math.max(1, Math.floor((h - 0.6) / 3.04)), floor = n < 3 ? n - 1 : n - 1 - Math.floor(rnd(bid, 1) * Math.min(3, n / 2)), kind = FK[Math.floor(rnd(bid, 2) * FK.length)];
  if (floor < 1) return [];
  return [{ id: `up_${bid}_0`, slot: 0, floor, kind, type: 'flat', family: NAMES[Math.floor(rnd(bid, 4) * NAMES.length)], name: 'משפחת ' + NAMES[Math.floor(rnd(bid, 4) * NAMES.length)], note: FLAT[kind][Math.floor(rnd(bid, 5) * 2)], y: Math.min(h - 1.2, floor * 3.04 + 1.6) }];
}

/** הצלע עם הנוף הכי פתוח בגובה y (עולם): כמה מטרים עד הבניין הראשון שמסתיר. ok(i) — רק צלעות שמתאימות. מחזיר {i, x, z, nx, nz, ux, uz, L, clear} */
export function openSide(world, H, ring, y, ok = null) {
  let area = 0; const n = ring.length; for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const S = area > 0 ? 1 : -1, E = [];
  for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, e = { i, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, nx: (dz / L) * S, nz: (-dx / L) * S, ux: dx / L, uz: dz / L, L, clear: 700 }; if (L > 7 && (!ok || ok(e))) E.push(e); }
  if (!E.length) return null; const cx = E[0].x, cz = E[0].z;
  for (const b of world.buildings || []) {
    const p = b.poly; if (!p) continue; const q = p[0]; if (Math.abs(q[0] - cx) > 740 || Math.abs(q[1] - cz) > 740) continue; let mx = 0, mz = 0, r = 0; for (const c of p) { mx += c[0] / p.length; mz += c[1] / p.length; } for (const c of p) r = Math.max(r, Math.hypot(c[0] - mx, c[1] - mz));
    let top = null; for (const e of E) { const dx = mx - e.x, dz = mz - e.z, f = dx * e.nx + dz * e.nz; if (f < 4 || f > e.clear || Math.abs(dx * e.ux + dz * e.uz) > r * 0.8 + f * 0.3) continue; if (top == null) top = H(mx, mz) + (b.h || 0); if (top > y) e.clear = Math.max(5, f - r * 0.7); }
  }
  return E.sort((a, b) => b.clear - a.clear)[0];
}

/** מקום של קומה, לערכת החדרים. base — הלובי (lobby.place.js) */
export function upPlace(base, f, { world, H }) {
  const b = (world.buildings || []).find((q) => q.id === base.bid), y = base.y + f.y, e = b && openSide(world, H, b.poly, y), d = { ...base.doors[0], id: 'main', hidden: true, wd: null, to: { room: 'main', at: f.type === 'flat' ? [3.4, -3.3] : [3.2, -3.4], yaw: -0.2 } };
  return {
    id: f.id, file: f.type === 'flat' ? 'up_flat' : 'up_office', memId: 'upstairs', light: true, aloft: true, secret: true, base, floor: f, world, bid: base.bid, look: Math.floor(rnd(base.bid, 9 + f.slot) * 4),
    name: f.name, x: base.x, z: base.z, y: base.y, row: ['קומה ' + f.floor], icon: f.type === 'flat' ? '🏠' : '🏢', doors: [d],
    views: e ? [{ storey: 0, side: 'n', x: e.x + e.nx * 2.3, z: e.z + e.nz * 2.3, y, yaw: Math.atan2(e.nx, -e.nz), pitch: f.floor > 9 ? -0.16 : -0.06 }] : null,
  };
}
/** הלובי: איפה עומדים כשיוצאים מהמעלית */
export const LOBBY_AT = { office: { room: 'lobby', at: [-2.2, -9.5], yaw: Math.PI }, stairs: { room: 'lobby', at: [-1.7, -6.8], yaw: Math.PI }, bank: { room: 'lobby', at: [-6.0, -7.2], yaw: Math.PI / 2 } };

/** תפריט המעלית — אותו תפריט בלובי, בקומה ובגג. go(id, to) */
export function liftStops(base, here) {
  const S = [{ id: base.id, label: 'הלובי', art: 'כניסה', to: LOBBY_AT[base.type] }];
  for (const f of base.floors()) S.push({ id: f.id, label: `קומה ${f.floor} — ${f.name}`, art: String(f.floor), note: f.note || { arch: 'דגם מגדל על השולחן', news: 'מערכת, ומכונת דפוס', startup: 'רובוט וקפה', ship: 'מפת הים ורדאר', accounts: 'קבלות, וכספת', studio: 'תא הקלטה ופדים' }[f.kind] });
  if (base.roof()) S.push({ id: 'roof_' + base.bid, label: 'הגג', art: 'גג', note: 'פתוח, עם כל העיר מסביב' });
  return S.filter((q) => q.id !== here);
}
/** ציור לתפריט: כפתור של מעלית עם מספר הקומה */
export const button = (t, c = '#c79a45') => ({ draw(cv) { const g = cv.getContext('2d'), w = cv.width, h = cv.height, q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#dfe4e8'); q.addColorStop(1, '#a9b2b9'); g.fillStyle = q; g.fillRect(0, 0, w, h); const x = w / 2, y = h / 2, r = h * 0.36; g.fillStyle = '#5a636b'; g.beginPath(); g.arc(x, y, r * 1.12, 0, 7); g.fill(); g.fillStyle = '#fbf6ea'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = c; g.lineWidth = r * 0.12; g.beginPath(); g.arc(x, y, r * 0.88, 0, 7); g.stroke(); g.fillStyle = '#22303c'; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${t.length > 3 ? r * 0.55 : t.length > 2 ? r * 0.8 : r * 1.05}px "Rubik","Assistant",Arial,sans-serif`; g.fillText(t, x, y + r * 0.05); } });
export const liftItems = (stops, go) => stops.map((q) => ({ label: q.label, item: { name: q.label, note: q.note || '', verb: 'לנסוע', art: button(q.art) }, run: () => { go(q.id, q.to); } }));
/** F ליד מעלית: תפריט הקומות. false — אין לאן לעלות */
export function liftMenu(R, base, here) { const L = liftStops(base, here); if (!L.length) return false; R.sfx('ding'); R.menu('המעלית', liftItems(L, (id, to) => R.api('city').rooms().ride(id, to))); return true; }
/** חבילה לשכן: פעם ביום בכל בניין. st — הזיכרון של הלובי */
export const parcelOf = (R, bid) => { const M = R.api('city').rooms().mem('lobby') || {}, day = (R.ctx.clock && R.ctx.clock.day) || 1; if (M.pDay !== day) { M.pDay = day; M.pDone = []; M.parcel = null; } return M; };
