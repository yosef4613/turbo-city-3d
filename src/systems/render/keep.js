// זיכרון (r5-cpu): מערך קודקודים או טקסטורה שכבר עלו לכרטיס המסך לא נחוצים יותר בזיכרון של המשחק — three קורא אותם שוב רק
// אם מישהו משנה אותם, או אם ההקשר של הכרטיס אבד. כאן: אחרי ההעלאה המערך עובר (בלי העתקה) ל-Worker ששומר אותו מכווץ,
// ובמקומו נשאר מערך ריק מאותו סוג. ההקשר אבד — restore() מחזיר הכול לפני הפריים הבא (render/index.js).
//   keep.geometry(g)  — כל המאפיינים והאינדקס של גאומטריה סטטית. אחרי זה אסור לקרוא את attribute.array שלה
//                        (count, הגבולות והכדור החוסם — נשארים; מי שצריך אותם מחשב לפני)
//                        attribute.tcLive = true — מי שממשיך לקרוא את המערך בזמן המשחק (city/far_sheet.js): נשאר כאן
//   keep.texture(t)   — DataTexture / DataArrayTexture שהתוכן שלה לא משתנה
// בלי Worker או בלי CompressionStream — לא עושה כלום.
const can = typeof Worker !== 'undefined' && typeof CompressionStream !== 'undefined';

export function createKeep({ off = false } = {}) {
  const held = new Map(); // מזהה → { put(arr) , Type }
  const marked = new WeakSet();
  const takes = new Map(); // בקשות החזרה של stash
  let W = null, seq = 0, batch = null, bytes = 0, back = null;
  const on = can && !off;

  function worker() {
    if (W) return W;
    W = new Worker(new URL('./keep_worker.js', import.meta.url), { type: 'module' });
    W.onmessage = (e) => {
      const d = e.data;
      if (d.took) { const f = takes.get(d.took); takes.delete(d.took); if (f) f(); return; }
      if (d.done) { const b = back; back = null; if (b) b.resolve(true); return; }
      const h = held.get(d.id); held.delete(d.id);
      if (h && d.buf) h.put(new h.Type(d.buf)); else if (back) back.bad = true;
    };
    W.onerror = () => { if (back) { back.bad = true; const b = back; back = null; b.resolve(false); } };
    return W;
  }
  function send(arr, put) {
    const Type = arr.constructor, id = ++seq;
    held.set(id, { put, Type }); bytes += arr.byteLength;
    if (!batch) { batch = []; queueMicrotask(flush); } // three מסיים את ההעלאה (הסוג, הגודל) ואז המערך עובר
    batch.push([id, arr.buffer]);
    return id;
  }
  function flush() { const b = batch; batch = null; try { worker().postMessage({ put: b }, b.map((x) => x[1])); } catch { /* */ } }
  const whole = (a) => a && ArrayBuffer.isView(a) && a.byteLength > 4096 && a.byteOffset === 0 && a.byteLength === a.buffer.byteLength;

  function attribute(a) {
    if (!a || a.tcLive || marked.has(a) || a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute || !whole(a.array)) return;
    marked.add(a);
    a.onUpload(() => {
      if (a.tcLive || !whole(a.array)) return;
      const arr = a.array;
      a.array = new arr.constructor(0);
      send(arr, (x) => { a.array = x; });
    });
  }
  return {
    on,
    // גאומטריה רחוקה שעוד לא עלתה לכרטיס: המערכים עוברים כבר עכשיו למחסן (מכווצים), ולא תופסים לא זיכרון ולא כרטיס.
    // מחזיר back() → Promise: הכול כאן שוב, מוכן להעלאה, וכרגיל יוצא אחריה. עד אז אסור לצייר אותה. null — אין מחסן
    stash(g) {
      if (!on) return null; const ids = [];
      for (const a of [...Object.values(g.attributes), g.index]) if (a && !marked.has(a) && whole(a.array)) { const arr = a.array; a.array = new arr.constructor(0); ids.push(send(arr, (x) => { a.array = x; })); }
      return () => new Promise((ok) => { const L = ids.filter((i) => held.has(i)); if (batch) flush(); if (!L.length) { ok(this.geometry(g)); return; } const key = ++seq; takes.set(key, () => ok(this.geometry(g))); worker().postMessage({ take: L, key }); });
    },
    geometry(g) { if (on) { for (const k in g.attributes) attribute(g.attributes[k]); attribute(g.index); } return g; },
    texture(t) {
      if (!on || !t || marked.has(t)) return t;
      marked.add(t);
      const prev = t.onUpdate;
      t.onUpdate = (x) => {
        if (prev) prev(x);
        const im = t.source.data; if (!im || !whole(im.data)) return;
        const arr = im.data; im.data = new arr.constructor(0);
        send(arr, (y) => { im.data = y; });
      };
      return t;
    },
    // ההקשר אבד: הכול חוזר. true — הכול כאן; false — משהו חסר (render טוען את הדף מחדש מהשמירה)
    restore() {
      if (!held.size) return Promise.resolve(true);
      return new Promise((resolve) => {
        const to = setTimeout(() => { if (back) { back = null; resolve(false); } }, 15000);
        back = { bad: false, resolve: (v) => { clearTimeout(to); bytes = 0; resolve(v && !this_bad()); } };
        const b = back, this_bad = () => b.bad;
        if (batch) flush();
        worker().postMessage({ get: [...held.keys()] });
      });
    },
    get pending() { return held.size; },
    stats: () => ({ on, arrays: held.size, mb: Math.round(bytes / 104857.6) / 10 }),
    dispose() { if (W) { W.terminate(); W = null; } held.clear(); },
  };
}
