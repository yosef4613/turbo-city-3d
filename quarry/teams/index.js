/* 16 הקבוצות של טורבו סיטי (8 בליגת הכדורגל, 8 בליגת הכדורסל של האי) — השם, התלבושת והסמל המאושר של המעצב (sports.html, D‑707 / D‑709).
   part: 'large' — הסמל המלא (720×720, נטען לפי דרישה); 'micro' — הסמל הקטן (קוד קנבס על רשת 16, מתאים עד ~32 פיקסלים, בלי טעינה);
         'auto' — micro עד 32 פיקסלים, large מעל; 'flag' — דגל: צבע החולצה, פס אלכסוני בצבע השני (18%) והסמל במרכז.
   שימוש:
     import * as teams from './quarry/teams/index.js';
     await teams.load();                                   // כל הסמלים הגדולים (או load(['TRB','SNT']))
     teams.draw(ctx, 'TRB', 'large', x, y, 512, 512);
     teams.meta('TRB') → { id, name, full, shirt, shorts, num, c2, gk?, alt, sym, about, league: 'football'|'basketball' } */
import { TEAMS } from './meta.js';
import { MICRO } from './micro.js';
import { texture } from '../brands/rects.js';

const CREST = new Map();
const LOADING = new Map();

export function list(league) { return Object.keys(TEAMS).filter(id => !league || TEAMS[id].league === league); }
export function meta(id) { return TEAMS[id] || null; }

export async function load(ids) {
  ids = ids ? [].concat(ids) : Object.keys(TEAMS);
  await Promise.all(ids.map(id => {
    const t = TEAMS[id]; if (!t) throw new Error('teams: אין קבוצה ' + id);
    if (!LOADING.has(id)) LOADING.set(id, import(`./data/${t.file}`).then(m => { CREST.set(id, m.default); }));
    return LOADING.get(id);
  }));
}
export function isLoaded(id) { return CREST.has(id); }

function crest(ctx, id, x, y, w, h, opts) {
  const t = TEAMS[id], size = Math.min(w, h), ox = x + (w - size) / 2, oy = y + (h - size) / 2;
  const micro = opts.part === 'micro' || (opts.part === 'auto' && size <= 32) || (opts.part === 'auto' && !CREST.has(id));
  ctx.save();
  if (micro) MICRO[id](ctx, ox, oy, size, opts);
  else {
    const p = CREST.get(id); if (!p) { ctx.restore(); return false; }
    const pad = size * 0.025;
    if (opts.night) { ctx.shadowColor = t.c2 + '88'; ctx.shadowBlur = Math.max(2, size * 0.025); }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(texture(p), ox + pad, oy + pad, size - pad * 2, size - pad * 2);
  }
  ctx.restore();
  return true;
}

/** ציור: part = 'large' | 'micro' | 'auto' | 'flag'. מחזיר false כשהסמל הגדול עוד לא נטען. */
export function draw(ctx, id, part = 'auto', x = 0, y = 0, w = 64, h = w, opts = {}) {
  const t = TEAMS[id]; if (!t) return false;
  if (part === 'flag') {
    ctx.save(); ctx.fillStyle = t.shirt; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = t.c2; ctx.globalAlpha = 0.18; ctx.beginPath();
    ctx.moveTo(x + w * 0.68, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w * 0.32, y + h); ctx.lineTo(x, y + h); ctx.fill(); ctx.globalAlpha = 1;
    const s = Math.min(w * 0.82, h * 0.9);
    const ok = crest(ctx, id, x + (w - s) / 2, y + (h - s) / 2, s, s, Object.assign({}, opts, { part: 'auto' }));
    ctx.restore(); return ok;
  }
  return crest(ctx, id, x, y, w, h, Object.assign({}, opts, { part }));
}
