// טעינת נתונים מ-data/ בזמן ריצה. קודם נטען data/manifest.json (נוצר בבנייה ובשרת הפיתוח),
// וכל בקשה לקובץ שלא ברשימה מחזירה null בלי לפנות לרשת — אין 404 בקונסול.
// json(path) · has(path) · list(prefix) · parts(base) — קובץ שמפוצל ל-base_0.json, base_1.json … (≤ 1.3 מ"ב כל אחד).

// מיזוג חלקים (כמו mergeWorldPart של המחולל ב-src/shared/worldload.js): מערכים מתחברים, אובייקטים מתמזגים לעומק, ערך פשוט — האחרון גובר.
export function mergeParts(into, part) {
  for (const [k, v] of Object.entries(part)) {
    if (Array.isArray(v)) into[k] = Array.isArray(into[k]) ? into[k].concat(v) : v.slice();
    else if (v && typeof v === 'object') into[k] = mergeParts(into[k] && typeof into[k] === 'object' && !Array.isArray(into[k]) ? into[k] : {}, v);
    else into[k] = v;
  }
  return into;
}

// סבב 6 (r6-flow): כל קובץ נרשם — גודל וזמן הפענוח (JSON.parse בחוט הראשי — "קפיצה" אם זה קורה באמצע נסיעה).
// loads() — הרשימה (לדוח ?diag: מה נטען אחרי שהמשחק עלה); markPlaying() — מכאן והלאה טעינה מסומנת "בזמן משחק".
export function createData(base = './data/') {
  let manifest = null, version = '';
  const cache = new Map();
  const log = []; // { path, kb, parseMs, late }
  let playing = false;
  const parse = (path) => (r) => {
    if (!r.ok) return null;
    return r.text().then((t) => {
      const t0 = performance.now();
      const v = JSON.parse(t);
      log.push({ path, kb: Math.round(t.length / 1024), parseMs: Math.round((performance.now() - t0) * 10) / 10, late: playing });
      if (log.length > 200) log.shift();
      return v;
    });
  };

  async function ready() {
    if (manifest) return manifest;
    try {
      const r = await fetch(base + 'manifest.json', { cache: 'no-cache' });
      const m = r.ok ? await r.json() : {};
      manifest = new Set(m.files || []); version = m.v || '';
    } catch {
      manifest = new Set();
    }
    return manifest;
  }

  // קובץ שלא הגיע או הגיע פגום: עוד ניסיון אחד אחרי רגע, ישר מהרשת (העותק הפגום יכול לשבת במטמון של הדפדפן)
  const pull = async (path, read, fresh) => {
    for (let i = fresh ? 1 : 0; i < 2; i++) {
      try { const v = await read(await fetch(base + path, i ? { cache: 'reload' } : undefined)); if (v != null) return v; } catch { /* הניסיון הבא */ }
      if (!i) await new Promise((r) => { setTimeout(r, 500); });
    }
    return null;
  };
  async function json(path) {
    await ready();
    if (!manifest.has(path)) return null;
    if (cache.has(path)) return cache.get(path);
    const p = pull(path, parse(path)).then((v) => { if (v == null) cache.delete(path); return v; }); // נכשל: הבקשה הבאה תנסה שוב
    cache.set(path, p);
    return p;
  }

  // fresh — לא מהמטמון של הדפדפן (הפענוח של העותק הקודם נכשל)
  async function text(path, { fresh = false } = {}) {
    await ready();
    if (!manifest.has(path)) return null;
    return pull(path, (r) => (r.ok ? r.text() : null), fresh);
  }

  // מכונה 46: מה שהעלייה צריכה — הבקשות יוצאות יחד מיד בהתחלה (כל מערכת ביקשה את שלה בתורה, אחת אחרי השנייה — ברשת אמיתית
  // זה עשרות "הלוך־חזור"). json() של המערכת מקבלת את אותה הבטחה. קובץ שאיננו ברשימת הקבצים — מדלגים.
  async function prefetch(paths) {
    await ready();
    for (const p of paths) if (manifest.has(p)) json(p);
  }

  // base בלי סיומת, למשל 'world/world':
  // 1) world.json עם parts:[...] → נטען וממוזג; 2) world.json בלי parts — כמו שהוא; 3) רק world_0.json, world_1.json …
  async function parts(baseName) {
    await ready();
    const dir = baseName.includes('/') ? baseName.slice(0, baseName.lastIndexOf('/') + 1) : '';
    const head = await json(baseName + '.json');
    let names = [];
    if (head && Array.isArray(head.parts)) names = head.parts.map((n) => (n.includes('/') ? n : dir + n));
    else if (!head) for (let i = 0; manifest.has(`${baseName}_${i}.json`); i++) names.push(`${baseName}_${i}.json`);
    if (!head && !names.length) return null;
    const out = head ? mergeParts({}, head) : {};
    delete out.parts;
    for (const n of names) {
      const p = await json(n);
      // חלק בצורת המחולל: { part, of, data } — ממזגים את data. אחרת — את כל האובייקט
      if (p) mergeParts(out, p.data && typeof p.data === 'object' && 'part' in p ? p.data : p);
    }
    return out;
  }

  return {
    ready,
    json,
    prefetch,
    text,
    parts,
    version: () => version, // טביעת הנתונים של הבנייה (vite.config.js), אחרי ready()
    has: (path) => !!manifest && manifest.has(path),
    list: (prefix = '') => (manifest ? [...manifest].filter((f) => f.startsWith(prefix)) : []),
    url: (path) => base + path,
    loads: () => log.slice(),
    markPlaying() { playing = true; },
  };
}
