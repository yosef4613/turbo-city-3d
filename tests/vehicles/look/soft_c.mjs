#!/usr/bin/env node
// r9-cars-c: לוח דגמים בלי דפדפן ובלי בנייה — מצייר תוכנה קטן (z-buffer, הצללה חלקה, השתקפות שמיים), כשנייה לתמונה.
// node tests/vehicles/look/soft_c.mjs --m sport,wedge [--v f,r,s,n,b,l,t] [--sil — צלליות שחורות] [--lod 0|1|2] [--c '#AEB4BA'|own] [--root <מאגר אחר>] --out x.png [--w 640 --h 360 --cols 3] [--night] [--zoom 1.6 --at x,y,z]
// f ¾ קדמי · r ¾ אחורי · s צד · n חזית · b אחור · l ¾ קדמי מימין, נמוך · t מלמעלה. דפוס הפנסים (העדשות) מצויר במשחק בשיידר, וכאן רק המשטח שלהם
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
const argv = process.argv.slice(2), arg = (k, d) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : d), has = (k) => argv.includes('--' + k);
const ROOT = path.resolve(arg('root', path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')));
const { mkInfo } = await import(path.join(ROOT, 'src/systems/vehicles/specs.js')), { buildCar, buildWheel } = await import(path.join(ROOT, 'src/systems/vehicles/mesh_car.js'));
const M = arg('m', 'sport').split(','), VS = arg('v', 'f').split(','), LOD = +arg('lod', 0), W = +arg('w', 640), H = +arg('h', 360), SIL = has('sil'), NIGHT = has('night'), ZOOM = +arg('zoom', 1.22), AT = arg('at', '') ? arg('at', '').split(',').map(Number) : null, SS = 2;
const COLS = +arg('cols', Math.max(VS.length, Math.min(4, M.length * VS.length)));
const AZ = { f: [-36, 11], r: [148, 12], s: [90, 2], n: [0, 5], b: [180, 7], l: [42, 5], t: [-50, 48] };
const lin = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)), norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, SUN = norm([-0.45, 0.75, -0.5]);
const FONT = { a: '757', }; void FONT;
function meshOf(m) { // [pos, nor, col, metal, rough, emissive]
  const i = mkInfo(m), G = buildCar(i, LOD), T = [], paint = lin(arg('c', '#AEB4BA') === 'own' ? i.colors[0] : arg('c', '#AEB4BA'));
  const add = (g, f, mat) => { const p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index && g.index.array, N = ix ? ix.length : p.length / 3; for (let q = 0; q < N; q += 3) { const t = []; for (let k = 0; k < 3; k++) { const o = ix ? ix[q + k] : q + k, P = [p[o * 3], p[o * 3 + 1], p[o * 3 + 2]], Q = [n[o * 3], n[o * 3 + 1], n[o * 3 + 2]]; t.push(...(mat ? mat(P, Q) : [...P, ...Q])); } T.push([t, f(ix ? ix[q] : q)]); } };
  const a = G.shell.attributes; add(G.shell, (k) => { const c = a.aPaint.array, m1 = c[k * 4 + 3], ao = a.aAO.array[k]; return { c: [0, 1, 2].map((j) => c[k * 4 + j] * (m1 ? paint[j] : 1) * ao), m: m1 ? 0.35 : 0, r: 0.18, hide: a.aDoor.array[k] === 3 }; });
  const gt = G.glass.attributes.aTint.array; add(G.glass, (k) => (gt[k] === 0 ? { cover: 1 } : { c: gt[k] === 2 ? [0.012, 0.014, 0.016] : [0.03, 0.036, 0.04], m: 0, r: 0.05 }));
  const d = G.detail.attributes; if (d) add(G.detail, (k) => ({ c: [d.color.array[k * 3], d.color.array[k * 3 + 1], d.color.array[k * 3 + 2]], m: d.aMR.array[k * 2], r: d.aMR.array[k * 2 + 1] }));
  const l = G.lights.attributes; add(G.lights, (k) => { const g = l.aGrp.array[k] % 100, c = [l.color.array[k * 3], l.color.array[k * 3 + 1], l.color.array[k * 3 + 2]]; if (g === 8 || g === 9) return { c: [0.75, 0.6, 0.03], m: 0, r: 0.5 }; return { c, m: 0.1, r: 0.12, e: g === 0 ? (NIGHT ? 3 : c[0] > 0.7 ? 0.7 : 0.25) : g === 1 ? (NIGHT ? 2 : 0.35) : 0 }; });
  const wg = buildWheel(i.r, i.tw, i.ds.rim || 'alloy', LOD, i), wc = wg.attributes.color.array, wm = wg.attributes.aMR && wg.attributes.aMR.array;
  for (const w of G.wheels) { const s = w.left ? -1 : 1; add(wg, (k) => ({ c: [wc[k * 3], wc[k * 3 + 1], wc[k * 3 + 2]], m: wm ? wm[k * 2] : 0, r: wm ? wm[k * 2 + 1] : 0.7 }), (P, Q) => [P[0] * s + w.x, P[1] + w.y, P[2] * s + w.z, Q[0] * s, Q[1], Q[2] * s]); }
  return { i, T: T.filter((t) => !t[1].hide && !t[1].cover) };
}
const sky = (R) => { const y = R[1]; if (y < 0) return [0.1, 0.1, 0.105]; const k = Math.min(1, y * 1.6), s = Math.max(0, R[0] * SUN[0] + R[1] * SUN[1] + R[2] * SUN[2]), q = Math.pow(s, 260) * 14 + Math.pow(s, 12) * 0.35; return [0.8 - 0.55 * k + q, 0.86 - 0.42 * k + q, 0.92 - 0.2 * k + q]; };
function shoot({ i, T }, v) {
  const [az, el] = AZ[v].map((x) => (x * Math.PI) / 180), w = W * SS, h = H * SS, th = Math.tan((30 * Math.PI) / 360), ar = W / H;
  const span = i.len * Math.abs(Math.sin(az)) + i.w * Math.abs(Math.cos(az)), dep = (i.len / 2) * Math.abs(Math.cos(az)) + (i.w / 2) * Math.abs(Math.sin(az));
  const D = (SIL ? 30 : (Math.max(span / 2 / (th * ar), (i.h * 1.35) / 2 / th) * 1.05) / (v === 's' ? Math.min(ZOOM, 1.02) : ZOOM) + dep * 0.95), C = AT || [0, i.h * 0.45, 0], F = [Math.sin(az) * Math.cos(el), -Math.sin(el), Math.cos(az) * Math.cos(el)], E = C.map((c, k) => c - F[k] * D);
  const Rg = norm([-F[2], 0, F[0]]), U = [Rg[1] * F[2] - Rg[2] * F[1], Rg[2] * F[0] - Rg[0] * F[2], Rg[0] * F[1] - Rg[1] * F[0]].map((x) => x), sc = SIL ? (w / 5.9) : 0; // צללית: אותו קנה מידה אמיתי לכולם
  const Z = new Float32Array(w * h).fill(1e9), I = new Float32Array(w * h * 3), dark = NIGHT ? 0.05 : 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 3; if (SIL) I[o] = I[o + 1] = I[o + 2] = 1; else { const px = ((x / w) * 2 - 1) * th * ar, py = (1 - (y / h) * 2) * th, d = [0, 1, 2].map((k) => F[k] + Rg[k] * px + U[k] * py); if (d[1] < -1e-3) { const t = -E[1] / d[1], gx = E[0] + d[0] * t, gz = E[2] + d[2] * t, s = Math.max(0, 1 - Math.pow(Math.abs(gx) / (i.w * 0.62), 6) - Math.pow(Math.abs(gz) / (i.len * 0.52), 8)); const c = (0.17 * (1 - 0.8 * Math.min(1, s * 2))) * dark; I[o] = c; I[o + 1] = c; I[o + 2] = c * 1.03; if (t < 60) Z[y * w + x] = t; } else { I[o] = 0.5 * dark; I[o + 1] = 0.62 * dark; I[o + 2] = 0.72 * dark; } } }
  const P = new Float64Array(9), S3 = new Float64Array(9);
  for (const [t, a] of T) {
    let ok = true;
    for (let k = 0; k < 3; k++) { const o = k * 6, q = [t[o] - E[0], t[o + 1] - E[1], t[o + 2] - E[2]], zz = q[0] * F[0] + q[1] * F[1] + q[2] * F[2]; if (zz < 0.2) { ok = false; break; } const x = q[0] * Rg[0] + q[1] * Rg[1] + q[2] * Rg[2], y = q[0] * U[0] + q[1] * U[1] + q[2] * U[2]; if (SIL) { S3[k * 3] = w / 2 + x * sc; S3[k * 3 + 1] = h * 0.45 - y * sc; } else { S3[k * 3] = (x / zz / th / ar + 1) * w / 2; S3[k * 3 + 1] = (1 - y / zz / th) * h / 2; } S3[k * 3 + 2] = zz; }
    if (!ok) continue; void P;
    const [x0, y0, z0, x1, y1, z1, x2, y2, z2] = S3, A = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(A) < 1e-9 || (!SIL && A > 0)) continue; // חד־צדדי, כמו במשחק
    const mx0 = Math.max(0, Math.floor(Math.min(x0, x1, x2))), mx1 = Math.min(w - 1, Math.ceil(Math.max(x0, x1, x2))), my0 = Math.max(0, Math.floor(Math.min(y0, y1, y2))), my1 = Math.min(h - 1, Math.ceil(Math.max(y0, y1, y2)));
    for (let y = my0; y <= my1; y++) for (let x = mx0; x <= mx1; x++) {
      const w1 = ((x + 0.5 - x0) * (y2 - y0) - (x2 - x0) * (y + 0.5 - y0)) / A, w2 = ((x1 - x0) * (y + 0.5 - y0) - (x + 0.5 - x0) * (y1 - y0)) / A, w0 = 1 - w1 - w2; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const o = y * w + x, iz = w0 / z0 + w1 / z1 + w2 / z2, zz = 1 / iz; if (zz >= Z[o]) continue; Z[o] = zz;
      if (SIL) { I[o * 3] = I[o * 3 + 1] = I[o * 3 + 2] = 0; continue; }
      const b0 = (w0 / z0) * zz, b1 = (w1 / z1) * zz, b2 = (w2 / z2) * zz, m3 = (k) => t[k] * b0 + t[6 + k] * b1 + t[12 + k] * b2, n = norm([m3(3), m3(4), m3(5)]), p = [m3(0), m3(1), m3(2)], vd = norm([p[0] - E[0], p[1] - E[1], p[2] - E[2]]), nv = -(n[0] * vd[0] + n[1] * vd[1] + n[2] * vd[2]);
      const R = [0, 1, 2].map((k) => vd[k] + 2 * nv * n[k]), sk = sky(R), dl = Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]), hem = 0.32 + 0.3 * n[1], fr = 0.04 + 0.96 * Math.pow(1 - Math.min(1, Math.abs(nv)), 5), gl = Math.pow(1 - a.r, 2);
      for (let k = 0; k < 3; k++) { const f = a.m * a.c[k] + (1 - a.m) * fr; I[o * 3 + k] = (a.c[k] * (1 - a.m * 0.75) * (dl * 1.05 + hem) + (sk[k] * gl + 0.35 * (1 - gl) * a.m) * f) * dark + (a.e || 0) * a.c[k]; }
    }
  }
  const out = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) { let s = 0; for (let j = 0; j < SS; j++) for (let q = 0; q < SS; q++) s += Math.min(1.6, I[((y * SS + j) * w + x * SS + q) * 3 + k]); s /= SS * SS; if (!SIL) s = s / (1 + s * 0.28); out[(y * W + x) * 3 + k] = Math.min(255, Math.round(255 * Math.pow(Math.min(1, s), 1 / 2.2))); }
  return out;
}
const G5 = { a: 'eakaa', b: 'cacac', c: 'e888e', d: 'caaac', e: 'e8c8e', f: 'e8c88', g: 'e8aae', h: 'aaeaa', i: 'e444e', j: '222ae', k: 'aacaa', l: '8888e', m: 'aeeaa', n: 'ceaaa', o: 'eaaae', p: 'eae88', q: 'eaae2', r: 'eacaa', s: 'e8e2e', t: 'e4444', u: 'aaaae', v: 'aaaa4', w: 'aaeea', x: 'aa4aa', y: 'aa444', z: 'e248e', 0: 'eaaae', 1: '4c44e', 2: 'e2e8e', 3: 'e2e2e', 4: 'aae22', 5: 'e8e2e', 6: 'e8eae', 7: 'e2222', 8: 'eaeae', 9: 'eae2e' }; G5.a = 'eaeaa';
const cells = []; for (const m of M) { const c = meshOf(m); for (const v of VS) cells.push([shoot(c, v), `${m} ${VS.length > 1 ? v : ''}`]); }
const cols = Math.min(COLS, cells.length), rows = Math.ceil(cells.length / cols), TW = cols * W, TH = rows * H, img = Buffer.alloc((TW * 3 + 1) * TH, 40); for (let y = 0; y < TH; y++) img[y * (TW * 3 + 1)] = 0;
cells.forEach(([px, name], q) => { const ox = (q % cols) * W, oy = Math.floor(q / cols) * H; for (let y = 0; y < H; y++) Buffer.from(px.buffer, y * W * 3, W * 3).copy(img, (oy + y) * (TW * 3 + 1) + 1 + ox * 3); [...name].forEach((ch, n) => { const g = G5[ch]; if (g) [...g].forEach((r, y) => { const b = parseInt(r, 16); for (let x = 0; x < 3; x++) if (b & (8 >> x)) for (let j = 0; j < 9; j++) img[(oy + 6 + y * 3 + Math.floor(j / 3)) * (TW * 3 + 1) + 1 + (ox + 8 + n * 12 + x * 3 + (j % 3)) * 3] = 255, img[(oy + 6 + y * 3 + Math.floor(j / 3)) * (TW * 3 + 1) + 2 + (ox + 8 + n * 12 + x * 3 + (j % 3)) * 3] = SIL ? 0 : 255, img[(oy + 6 + y * 3 + Math.floor(j / 3)) * (TW * 3 + 1) + 3 + (ox + 8 + n * 12 + x * 3 + (j % 3)) * 3] = 0; }); }); });
const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b) => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc(b), b.length + 4); return o; }, hd = Buffer.alloc(13); hd.writeUInt32BE(TW); hd.writeUInt32BE(TH, 4); hd[8] = 8; hd[9] = 2;
const OUT = path.resolve(arg('out', '/tmp/tc3d-look/soft.png')); fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(img, { level: 4 })), chunk('IEND', Buffer.alloc(0))])); console.log(OUT);
