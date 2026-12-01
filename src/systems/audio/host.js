/* ===== src/systems/audio/host.js — השדרן מרדכי: איזו שורה לומר עכשיו (סבב 2) =====
   השורות: data/radio/mordechai.json (25 קטגוריות). העדיפות: חדשות שקרו במשחק (ניצחון במירוץ, סוף פרק, מרדף, מזג אוויר — בתור, עד 4),
   ואחר כך פתיחה (בפעם הראשונה ובתחילת שעה עגולה של בוקר/ערב/לילה), ואחר כך סבב: מעברים, חדשות העיר, תנועה, ספורט, פרסומות,
   ומזג האוויר הנוכחי. בכל קטגוריה — סדר מעורבב בלי חזרות עד שנגמרות השורות. {brand} בפרסומות — שם עסק מהעיר (מותגי המחצבה). ===== */

/* מותגי העיר לפי מילת מפתח בפרסומת (quarry/brands — השמות בלבד) */
const BRAND_BY_WORD = [
  ['נעליים', 'סוליה'], ['בנק', 'בנק המפרץ'], ['ספרי', 'דף ועט'], ['מברגים', 'ארגז הכלים'], ['גלידה', 'גלידת הכפר'], ['פירות', 'שיבולת'],
  ['מאפייה', 'מאפה וקפה'], ['הטלפון', 'אנטנה'], ['הובלות', 'מחסן הובלה קלה'], ['טסים', 'אורליה'], ['המכל', 'דלק טורבו'], ['דלק', 'דלק טורבו'],
  ['צמיגים', 'המוסך העירוני'], ['רכבים', 'סוכנות הרכב'], ['רעבים', 'שוק העיר'], ['קפה', 'קפה טורבו'], ['אצטדיון', 'קניון טורבו'],
];
const BRAND_BY_KIND = { food: 'שולחן העיר', fuel: 'דלק טורבו', cars: 'המוסך העירוני', shop: 'קניון טורבו', service: 'בנק המפרץ', travel: 'אורליה', any: 'קניון טורבו' };
const ROTATION = ['song_transition', 'city_news', 'song_transition', 'traffic', 'ads', 'weather', 'city_news', 'sports', 'song_transition', 'ads'];

export function createHost(data) {
  const cats = new Map();
  for (const c of (data && data.categories) || []) cats.set(c.id, { lines: c.lines || [], order: [], i: 0 });
  const news = [];
  let rot = 0, opened = false, lastHourCat = null;
  const shuffle = (n) => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function take(id) {
    const c = cats.get(id); if (!c || !c.lines.length) return null;
    if (c.i >= c.order.length) { c.order = shuffle(c.lines.length); c.i = 0; }
    const ln = c.lines[c.order[c.i++]];
    let text = ln.text;
    if (text.includes('{brand}')) {
      const w = BRAND_BY_WORD.find(([k]) => text.includes(k));
      text = text.split('{brand}').join(w ? w[1] : BRAND_BY_KIND[ln.kind] || 'קניון טורבו');
    }
    return { key: ln.id, char: ln.char || 'mordechai', text, cat: id };
  }
  const weatherCat = (w) => (w === 'rain' ? 'weather_rain' : w === 'storm' ? 'weather_storm' : w === 'fog' ? 'weather_fog' : 'weather_sun');
  const timeCat = (tod) => (tod >= 6 && tod < 11 ? 'morning' : tod >= 17 && tod < 21 ? 'evening' : tod >= 21 || tod < 6 ? 'night' : null);
  return {
    /** אירוע במשחק → חדשות (urgent — לומר עכשיו אם אפשר) */
    news(cat, urgent) { if (!cats.has(cat)) return false; if (!news.some((n) => n.cat === cat)) news.push({ cat, urgent: !!urgent }); while (news.length > 4) news.shift(); return true; },
    hasUrgent: () => news.some((n) => n.urgent),
    /** השורה הבאה: ctx = { tod, weather } */
    next(ctx) {
      if (news.length) { const n = news.shift(); const l = take(n.cat); if (l) return l; }
      if (!opened) { opened = true; return take('show_open'); }
      const tc = timeCat(ctx.tod);
      if (tc && lastHourCat !== tc) { lastHourCat = tc; const l = take(tc); if (l) return l; }
      const k = ROTATION[rot++ % ROTATION.length];
      return take(k === 'weather' ? weatherCat(ctx.weather) : k);
    },
    categories: () => [...cats.keys()],
  };
}
