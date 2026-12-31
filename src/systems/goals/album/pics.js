// התמונות עצמן: IndexedDB, לגמרי בנפרד מהשמירה של המשחק (localStorage) — אם אין מקום לתמונות, השמירה לא נפגעת.
// לכל תמונה שורה קטנה (meta), תמונה מוקטנת (thumb) והתמונה (full). gid — המשחק שהיא שייכת אליו (נשמר בתוך השמירה, ולכן לכל משבצת התמונות שלה).
// כשהדפדפן חוסם את IndexedDB, או בבדיקה רגילה — הכול בזיכרון עד שסוגרים את הדף.
import { prune } from './judge.js';

export const LIMIT = { perGame: 240, bytes: 90e6 };
const DB = 'tc3d-photos', STORES = ['meta', 'thumb', 'full'];
const wait = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export function createPics({ persist, warn = () => {}, limit = LIMIT }) {
  const mem = { meta: new Map(), thumb: new Map(), full: new Map() }, urls = new Map(); let db = null, rows = [], ready = null, lost = false;
  const openDb = () => new Promise((res) => {
    if (!persist || typeof indexedDB === 'undefined') { res(null); return; }
    let r; try { r = indexedDB.open(DB, 1); } catch { res(null); return; }
    r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
    r.onsuccess = () => { db = r.result; db.onversionchange = () => db.close(); res(db); }; r.onerror = r.onblocked = () => res(null);
  });
  const load = () => ready || (ready = openDb().then(async (d) => { if (d) try { rows = await wait(d.transaction('meta').objectStore('meta').getAll()); } catch (e) { warn('הגלריה: ' + (e && e.message)); db = null; } lost = persist && !db; return rows; }));
  /** כתיבה אחת: כולן או אף אחת. put: { store: value } · null — מחיקה */
  async function write(id, put) {
    if (!db) { for (const [s, v] of Object.entries(put)) if (v === null) mem[s].delete(id); else mem[s].set(id, v); return; }
    const t = db.transaction(Object.keys(put), 'readwrite'), done = new Promise((res, rej) => { t.oncomplete = res; t.onabort = t.onerror = () => rej(t.error); });
    for (const [s, v] of Object.entries(put)) if (v === null) t.objectStore(s).delete(id); else t.objectStore(s).put(v, id);
    await done;
  }
  const drop = (id) => { rows = rows.filter((r) => r.id !== id); for (const s of ['thumb', 'full']) { const k = s + id, u = urls.get(k); if (u) { URL.revokeObjectURL(u); urls.delete(k); } } };
  async function del(id) { await load(); drop(id); try { await write(id, { meta: null, thumb: null, full: null }); } catch (e) { warn('מחיקת תמונה: ' + (e && e.message)); } }
  async function room(gid, lim = limit) { const L = prune(rows, gid, lim); for (const r of L) await del(r.id); return L.length; }
  const pic = {
    load, get lost() { return lost; }, get saved() { return !!db; },
    /** התמונות של משחק אחד, החדשה ראשונה */
    list: (gid) => rows.filter((r) => r.gid === gid).sort((a, b) => b.t - a.t || (a.id < b.id ? 1 : -1)), get: (id) => rows.find((r) => r.id === id) || null, count: () => rows.length,
    async add(m, full, thumb) {
      await load(); const row = { ...m, id: m.id || 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), t: m.t || Date.now(), bytes: (full.size || 0) + (thumb.size || 0) };
      rows.push(row); await room(m.gid);
      try { await write(row.id, { meta: row, thumb, full }); } catch (e) {
        // אין מקום בדפדפן: מפנים את הישנות ומנסים שוב; לא הצליח — התמונה חיה בזיכרון עד שסוגרים
        const n = await room(m.gid, { perGame: Math.max(20, Math.floor(pic.list(m.gid).length * 0.7)), bytes: limit.bytes * 0.6 });
        try { if (!n) throw e; await write(row.id, { meta: row, thumb, full }); } catch (e2) { warn('שמירת תמונה: ' + (e2 && e2.message)); mem.thumb.set(row.id, thumb); mem.full.set(row.id, full); row.temp = true; }
      }
      return row;
    },
    async patch(id, o) { await load(); const r = pic.get(id); if (!r) return null; Object.assign(r, o); if (!r.temp) try { await write(id, { meta: { ...r } }); } catch (e) { warn('עדכון תמונה: ' + (e && e.message)); } return r; },
    del,
    async blob(id, store = 'full') { await load(); const m = mem[store].get(id); if (m) return m; if (!db) return null; try { return (await wait(db.transaction(store).objectStore(store).get(id))) || null; } catch { return null; } },
    peek: (id, store = 'thumb') => urls.get(store + id) || null,
    /** כתובת לתג img. נשמרת עד המחיקה; free() משחרר את כולן (סגירת הגלריה) */
    async url(id, store = 'thumb') { const k = store + id; if (urls.has(k)) return urls.get(k); const b = await pic.blob(id, store); if (!b) return null; if (!urls.has(k)) urls.set(k, URL.createObjectURL(b)); return urls.get(k); },
    free() { for (const u of urls.values()) URL.revokeObjectURL(u); urls.clear(); },
    room, dispose() { pic.free(); if (db) db.close(); db = null; },
  };
  return pic;
}
