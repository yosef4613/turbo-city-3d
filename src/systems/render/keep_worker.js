// מחסן המערכים (keep.js): מקבל מערכים שכבר עלו לכרטיס המסך, מכווץ אותם לאט (אחד בכל פעם) ומחזיר רק אם ההקשר של הכרטיס אבד.
const M = new Map(); // מזהה → { buf, z } — z: מכווץ
const Q = [];
let busy = false;
async function zip(buf) { return new Response(new Blob([buf]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer(); }
async function unzip(buf) { return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); }
async function pump() {
  if (busy) return; busy = true;
  while (Q.length) {
    await new Promise((r) => setTimeout(r, 100)); // לאט: במעבד של 2 ליבות המשחק קודם
    const id = Q.shift(), e = M.get(id);
    if (!e || e.z || e.buf.byteLength < 65536) continue;
    try { const z = await zip(e.buf); if (M.get(id) === e && z.byteLength < e.buf.byteLength * 0.9) { e.buf = z; e.z = true; } } catch { /* נשאר כמו שהוא */ }
  }
  busy = false;
}
self.onmessage = async (ev) => {
  const d = ev.data;
  if (d.put) { for (const [id, buf] of d.put) { M.set(id, { buf, z: false }); Q.push(id); } pump(); }
  if (d.take) { for (const id of d.take) { const e = M.get(id); M.delete(id); let buf = null; if (e) { try { buf = e.z ? await unzip(e.buf) : e.buf; } catch { buf = null; } } self.postMessage({ id, buf }, buf ? [buf] : []); } self.postMessage({ took: d.key }); }
  if (d.drop) for (const id of d.drop) M.delete(id);
  if (d.get) {
    Q.length = 0;
    for (const id of d.get) { const e = M.get(id); let buf = null; if (e) { try { buf = e.z ? await unzip(e.buf) : e.buf; } catch { buf = null; } M.delete(id); } self.postMessage({ id, buf }, buf ? [buf] : []); }
    self.postMessage({ done: true });
  }
};
