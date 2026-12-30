// בית השכן (גרסה 7) — קורא את קובצי המקור של הדגם מתיקייה מקומית (data/*.bin, data/tex/*.webp) אל מערכים רגילים.
// המקור לא נשמר במאגר ואין כאן כתובת: מורידים אותו לתיקייה זמנית ומעבירים את הנתיב. דורש meshoptimizer (רק לכלי, לא למשחק).
// מבנה הקובץ: gzip ‏→ 4 בתים אורך (LE) + JSON של גאומטריות + נתונים. כל מאפיין — meshopt vertex buffer; אינדקסים — meshopt index buffer.
// מקום = int16/32767 · s + o · נורמל = int8/127 · צבע = uint16/65535 · 2 (ליניארי) · uv = float32.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

export async function loadSource(dir, npmDir) {
  const req = createRequire(path.join(npmDir, 'x.js'));
  const { MeshoptDecoder: D } = await import(req.resolve('meshoptimizer'));
  await D.ready;
  const gz = (f) => { const b = fs.readFileSync(path.join(dir, f)); return b[0] === 0x1f && b[1] === 0x8b ? zlib.gunzipSync(b) : b; };
  const man = JSON.parse(gz('manifest.bin').toString('utf8'));
  const geos = new Map();
  for (const f of Object.keys(man.files)) {
    const b = gz(f + '.bin'), h = b.readUInt32LE(0), list = JSON.parse(b.subarray(4, 4 + h).toString('utf8')), x = 4 + h;
    const at = ([o, n]) => new Uint8Array(b.buffer, b.byteOffset + x + o, n);
    for (const j of list) {
      if (geos.has(j.id)) continue;
      const V = (w, sz) => { const o = new Uint8Array(j.n * sz); D.decodeVertexBuffer(o, j.n, sz, at(w)); return o.buffer; };
      const big = j.n > 65535, ib = new Uint8Array(j.ni * (big ? 4 : 2)); D.decodeIndexBuffer(ib, j.ni, big ? 4 : 2, at(j.i));
      const P = new Int16Array(V(j.p, 8)), N = new Int8Array(V(j.r, 4)), C = j.c ? new Uint16Array(V(j.c, 8)) : null, U = j.u ? new Float32Array(V(j.u, 8)) : null;
      const g = { id: j.id, file: f, n: j.n, tags: j.tg, names: j.nm, meta: j, pos: new Float32Array(j.n * 3), nor: new Float32Array(j.n * 3), col: new Float32Array(j.n * 3), uv: U || new Float32Array(j.n * 2), hasUv: !!U, idx: big ? new Uint32Array(ib.buffer) : Uint32Array.from(new Uint16Array(ib.buffer)) };
      for (let i = 0; i < j.n; i++) for (let k = 0; k < 3; k++) {
        g.pos[i * 3 + k] = Math.max(-1, P[i * 4 + k] / 32767) * j.s + j.o[k];
        g.nor[i * 3 + k] = Math.max(-1, N[i * 4 + k] / 127);
        g.col[i * 3 + k] = ((C ? C[i * 4 + k] : j.k[k]) / 65535) * 2;
      }
      geos.set(j.id, g);
    }
  }
  return { man, geos };
}

// סגנון ספות אחר (הבעלים: "שהריקליינרים יהיו סגורים"): file — הקבוצות של אותו חומר כפי שהדגם בונה אותן בסגנון recliner (הסגור). מחליפות את הקבוצות של אותה קומה ואותו חומר
export function applyStyle({ man, geos }, file, mats) {
  const L = JSON.parse(fs.readFileSync(file, 'utf8')).o, F = (s) => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
  let n = 0;
  for (const q of L) {
    if (!mats.includes(q.b.m)) continue; const b = man.floors[q.f].batches.find((x) => x.m === q.b.m && x.l === q.b.l && x.v === q.b.v); if (!b) throw new Error('אין קבוצה ' + q.f + ' ' + q.b.m);
    const ib = Buffer.from(q.idx, 'base64'), id = 'style-' + q.f + '-' + q.b.m, old = geos.get(b.g); if (old.n === q.n && q.f === 'ground') continue;
    geos.set(id, { ...old, id, n: q.n, names: q.names, tags: q.tags, pos: F(q.pos), nor: F(q.nor), col: F(q.col).map((v) => v * 2), uv: F(q.uv), idx: new Uint32Array(ib.buffer.slice(ib.byteOffset, ib.byteOffset + ib.byteLength)) });
    console.log('סגנון', q.f, q.b.m, old.n, '→', q.n); b.g = id; n++;
  }
  return n;
}
