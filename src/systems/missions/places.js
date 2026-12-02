// פענוח "מקום" לפי data/story/SCHEMA.md → נקודה אמיתית בעיר {x, z, heading, poi?, label?}.
// 1) מזהה POI → המקום מ-world. 2) נקודה משוערת (approx) → מוצמדת לכביש הקרוב (או למים / למדרכה), באזור של near.
// הקואורדינטות המשוערות בסיפור נכתבו לפני שהעיר נוצרה, ולכן הן לפעמים רחוקות מה-POI שלידו הן "אמורות" להיות:
// כשהמרחק מ-near גדול מ-FAR — שומרים רק את הכיוון מ-near, במרחק NEAR_OFF. כך הנקודה תמיד ליד המקום שהסיפור מתאר.
// קוד טהור — משמש את המנוע ואת מחולל הפעילויות.
const FAR = 650; // נקודה רחוקה מזה מה-near שלה — כנראה טעות במפה: נמשכת אליו
const NEAR_OFF = 170;

export function placeKey(p) {
  return p && typeof p === 'object' ? `${p.x},${p.z}` : String(p);
}

// env: { poi(id) → {x,z,heading}|null, net (roadnet), isWater(x,z), overrides: {key: {x,z,heading}} }
// mode: 'road' (ברירת מחדל — על כביש), 'water' (לסירה), 'foot' (מדרכה, לפריטים ברגל), 'raw' (כמו שהיא)
export function resolvePlace(place, env, mode = 'road') {
  if (place == null) return null;
  if (typeof place === 'string') {
    const p = env.poi(place);
    if (!p) return null;
    if (mode === 'water') {
      const ov = env.overrides && env.overrides[place + '|water'];
      if (ov) return { x: ov.x, z: ov.z, heading: 0, poi: place, label: p.name || place };
      return toWater({ x: p.x, z: p.z }, p, env, place);
    }
    return { x: p.x, z: p.z, heading: p.heading || 0, poi: place, label: p.name || place };
  }
  if (typeof place !== 'object' || !Number.isFinite(place.x) || !Number.isFinite(place.z)) {
    if (place && place.poi) return resolvePlace(place.poi, env, mode);
    return null;
  }
  const label = place.label || null;
  const ov = env.overrides && (env.overrides[placeKey(place) + '|' + mode] || env.overrides[placeKey(place)]);
  if (ov) return { x: ov.x, z: ov.z, heading: ov.heading || 0, label, near: place.near || null, radius: place.radius };
  if (!place.approx || mode === 'raw') return { x: place.x, z: place.z, heading: place.heading || 0, label, radius: place.radius };
  const anchor = place.near ? env.poi(place.near) : null;
  let x = place.x, z = place.z;
  if (anchor) {
    const d = Math.hypot(x - anchor.x, z - anchor.z);
    if (d > FAR) {
      x = anchor.x + ((x - anchor.x) / d) * NEAR_OFF;
      z = anchor.z + ((z - anchor.z) / d) * NEAR_OFF;
    }
  }
  let out;
  if (mode === 'water') out = toWater({ x, z }, anchor, env);
  else out = toRoad({ x, z }, anchor, env, mode === 'foot');
  if (!out) return { x, z, heading: 0, label, radius: place.radius };
  out.label = label;
  out.near = place.near || null;
  if (place.radius) out.radius = place.radius;
  return out;
}

export function toRoad(p, anchor, env, sidewalk = false) {
  if (!env.net || !env.net.count) return { x: p.x, z: p.z, heading: 0 };
  // בלי גשרים ובלי כביש מהיר — מקום שאפשר לעצור בו
  const calm = (e) => !e.bridge && e.cls !== 'highway';
  let q = env.net.nearest(p.x, p.z, { maxDist: 450, filter: calm }) || env.net.nearest(p.x, p.z, { maxDist: 900 });
  if (q && anchor && Math.hypot(q.x - anchor.x, q.z - anchor.z) > 700) q = env.net.nearest(anchor.x, anchor.z, { maxDist: 450, filter: calm }) || q;
  if (!q) return { x: p.x, z: p.z, heading: 0 };
  let x = q.x, z = q.z;
  if (sidewalk) {
    const cls = env.net.classes[q.cls] || {};
    const off = (cls.width || 10) / 2 + 2.5;
    // הצד של המדרכה: הצד שקרוב יותר לנקודה המקורית, ושאינו מים
    const nx = Math.cos(q.heading), nz = Math.sin(q.heading); // ימין לכיוון הנסיעה
    const side = (p.x - q.x) * nx + (p.z - q.z) * nz >= 0 ? 1 : -1;
    for (const s of [side, -side]) {
      const sx = q.x + nx * off * s, sz = q.z + nz * off * s;
      if (!env.isWater || !env.isWater(sx, sz)) { x = sx; z = sz; break; }
    }
  }
  return { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, heading: Math.round(q.heading * 1000) / 1000, edge: q.edge, cls: q.cls };
}

// נקודה במים פתוחים (לסירה): מחפשים בספירלה סביב p, עם מרווח מהחוף
export function toWater(p, anchor, env, poiId) {
  const wet = (x, z) => env.isWater(x, z) && env.isWater(x + 14, z) && env.isWater(x - 14, z) && env.isWater(x, z + 14) && env.isWater(x, z - 14);
  if (!env.isWater) return { x: p.x, z: p.z, heading: 0 };
  if (wet(p.x, p.z)) return { x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, heading: 0, poi: poiId };
  for (let r = 10; r <= 700; r += 10) {
    const n = Math.max(8, Math.round(r / 6));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      if (wet(x, z)) return { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, heading: 0, poi: poiId };
    }
  }
  return { x: p.x, z: p.z, heading: 0, poi: poiId };
}

// אותיות השימוש ב/ל/כ "בולעות" את ה' הידיעה: ב+הטרמינל → בטרמינל, ל+המרינה → למרינה (מ — לא: מהטרמינל)
export const heb = (p, name) => (name && /^[בלכ]$/.test(p) && name.startsWith('ה') ? p + name.slice(1) : p + (name || ''));
