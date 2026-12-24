#!/usr/bin/env node
// בית השכן (גרסה 7): ממיר את הדגם המקורי (תיקייה מקומית, לא במאגר) לקובצי הנתונים של המשחק ב-data/home/.
// שימוש: node tools/neighbor7/build.mjs --src <תיקיית המקור: data/, tex/> --npm <תיקייה עם meshoptimizer ו-sharp> [--only ext,int,tex] [--out data/home]
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { createRequire } from 'node:module';
import { loadSource, applyStyle } from './decode.mjs';
import { initMesh, pack, pushIdx, compact, simplifyLit, splitCharts, concat } from './mesh.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SRC = path.resolve(arg('src', '')), NPM = path.resolve(arg('npm', '.')), OUT = path.resolve(arg('out', 'data/home')), only = arg('only', 'ext,int,tex').split(',');
const sharp = createRequire(path.join(NPM, 'x.js'))('sharp');
await initMesh(NPM);
const src = await loadSource(path.join(SRC, 'data'), NPM);
if (arg('style', '')) applyStyle(src, path.resolve(arg('style', '')), ['1of54291gutf2v', '1fx9tpqs274xq', '6yydhu12zbr12', 'dqw7dpxt8muf', '1jlagag18hlhd4', 'j91cnw1axevwy']); // הריקליינרים הסגורים
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
// דגימת טקסטורה (לינארי) לפי uv — רק ללוחות צבע
const raw = new Map();
for (const t of ['c18jpkao5rf6yv']) { const { data, info } = await sharp(path.join(SRC, 'tex', t + '.webp')).removeAlpha().raw().toBuffer({ resolveWithObject: true }); raw.set(t, { data, W: info.width, H: info.height }); }
const texel = (t, u, v, ref) => { const T = raw.get(t), f = (x) => x - Math.floor(x), x = Math.min(T.W - 1, Math.floor(f(u * ref.r[0]) * T.W)), y = Math.min(T.H - 1, Math.floor(f(v * ref.r[1]) * T.H)), i = (y * T.W + x) * 3; return [lin(T.data[i]), lin(T.data[i + 1]), lin(T.data[i + 2])]; };
const save = (name, text) => { fs.writeFileSync(path.join(OUT, name), text); console.log(name, text.length.toLocaleString()); };

const CACHE = path.join(SRC, 'ext.cache');
if (only.includes('ext')) {
  const { buildExt } = await import('./ext.mjs');
  // גובה הקרקע במערכת של הבית (0 = הרצפה התחתונה)
  const { heightAt } = await import('../../src/shared/terrain.js'), H = JSON.parse(fs.readFileSync(path.join(OUT, 'home.json'), 'utf8')), c = Math.cos(H.rotY), s = Math.sin(H.rotY);
  const ground = (x, z) => heightAt(H.origin[0] + x * c + z * s, H.origin[1] - x * s + z * c) - H.base;
  const rep = [], E = buildExt(src, texel, rep, ground);
  fs.writeFileSync(CACHE, v8.serialize(E.near));
  for (const r of rep.sort((a, b) => b[4] - a[4]).slice(0, +arg('rows', 30))) console.log(r.join(' | '));
  for (const [file, names] of [['n7_near.nv', ['near', 'glass']], ['n7_far.nv', ['far']]]) {
  const arrays = {}, meta = { m: {} };
  for (const name of names) {
    const M = compact(E[name]), q = file === 'n7_far.nv' ? 100 : 700; // 1.4 מ"מ; הטווח ±46.8 מ' (16 ביט) — עד סוף כביש הגישה
    console.log(name, M.idx.length / 3, 'משולשים', M.n, 'קודקודים');
    arrays[name + '.p'] = { a: M.pos.map((v) => Math.round(v * q)), k: 3 };
    arrays[name + '.n'] = { a: M.nor.map((v) => Math.round(v * 127)), k: 3, w: 1 };
    arrays[name + '.c'] = { a: M.col.map((v) => Math.round(Math.sqrt(Math.min(1, Math.max(0, v))) * 255)), k: 3, w: 1 };
    arrays[name + '.k'] = { a: M.v_k, w: 1 }; arrays[name + '.b'] = { a: M.v_b.map((v) => Math.round(v * 255)), w: 1 };
    arrays[name + '.i'] = { a: pushIdx(M), k: 1, w: 3, d: false };
    meta.m[name] = q;
  }
  save(file, pack(meta, arrays));
  }
}

if (only.includes('int')) {
  const [{ buildInt }, { createLayers }] = await Promise.all([import('./int.mjs'), import('./tex.mjs')]);
  const layers = createLayers(src, path.join(SRC, 'tex'), sharp), t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
  const R = await buildInt(src, v8.deserialize(fs.readFileSync(CACHE)), layers, log);
  log('נאפה'); fs.writeFileSync(path.join(SRC, R.draft ? 'int.draft' : 'int.cache'), v8.serialize({ R, ids: layers.ids }));
}
if ((only.includes('int') && !process.argv.includes('--nobake')) || only.includes('write')) {
  const { createLayers } = await import('./tex.mjs'), { R, ids } = v8.deserialize(fs.readFileSync(path.join(SRC, 'int.cache')));
  const layers = createLayers(src, path.join(SRC, 'tex'), sharp); layers.ids.push(...ids);
  // חדר המדרגות ראשון ברשימת המשולשים: כשהקומה השנייה נראית רק דרך הפתח, המשחק מצייר ממנה רק אותו (drawRange)
  const stairFirst = (M, f) => { const a = [], b = [], x0 = f === 'ground' ? -3.4 : -4.4; for (let i = 0; i < M.idx.length; i += 3) { let x = 0, z = 0; for (let k = 0; k < 3; k++) { x += M.pos[M.idx[i + k] * 3] / 3; z += M.pos[M.idx[i + k] * 3 + 2] / 3; } const big = M.v_c[M.idx[i]] && Math.max(...[0, 1, 2].map((k) => M.pos[M.idx[i + k] * 3])) > x0 && Math.min(...[0, 1, 2].map((k) => M.pos[M.idx[i + k] * 3 + 2])) < 2.6 && Math.max(...[0, 1, 2].map((k) => M.pos[M.idx[i + k] * 3 + 2])) > -0.75; (big || (x > x0 && z > -0.75 && z < 2.6) ? a : b).push(M.idx[i], M.idx[i + 1], M.idx[i + 2]); } console.log(f, 'חדר המדרגות', a.length / 3); return [compact({ ...M, idx: Uint32Array.from([...a, ...b]) }), a.length]; };
  // האור נשמר בשורש ריבועי: 255 = 1.6
  const enc = (v) => Math.round(Math.sqrt(Math.min(1, Math.max(0, v) / 1.6)) * 255), Q = 2000;
  for (const f of ['basement', 'ground']) {
    const { M: M0, G, lamp, day, ao, map, wall } = R.out[f], [Mr, Mc] = splitCharts({ ...M0, v_L: lamp, v_D: day, v_O: ao }), rt = (a) => a.map((v) => Math.sqrt(Math.min(1, Math.max(0, v) / 1.6))), y1 = f === 'ground' ? R.out.basement.wall.H : 0, [M, stair] = stairFirst(concat([simplifyLit(Mr, [rt(Mr.v_L), rt(Mr.v_D), Mr.v_O], +arg('err', 0.006)), Mc]), f), n = M.n, y0 = f === 'ground' ? 2.9 : 0, A = {};
    console.log(f, 'קירות במפה', Mc.idx.length / 3);
    const mesh = (k, M, L, D) => {
      const n = M.n, st = new Uint8Array(n * 4), li = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) { st[i * 4] = M.v_l[i]; st[i * 4 + 1] = Math.round(M.v_g[i] * 255); st[i * 4 + 2] = M.v_m[i] > 1.5 ? 255 : Math.round(M.v_m[i] * 200); st[i * 4 + 3] = M.v_p[i]; li[i * 4] = L ? Math.round(L[i] * 255) : 0; li[i * 4 + 1] = D ? Math.round(D[i] * 255) : 0; li[i * 4 + 2] = Math.round((L ? M.v_O[i] : M.v_a[i]) * 255); li[i * 4 + 3] = L && M.nor[i * 3 + 1] > 0.95 && Math.abs(M.pos[i * 3 + 1] - y0) < 0.013 && !M.v_p[i] ? 255 : L && M.v_c[i] ? 128 : 0; }
      const uv = new Int32Array(n * 2); { // כל רכיב uv מוזז בשלמים אל ליד 0; יחידה = 1/1024 של השכבה
        const base = new Map(); for (let i = 0; i < M.idx.length; i += 3) for (let k = 0; k < 3; k++) { const v = M.idx[i + k]; if (!base.has(v)) base.set(v, 1); } for (let i = 0; i < n; i++) if (M.v_l[i]) { uv[i * 2] = Math.round(M.uv[i * 2] * 512); uv[i * 2 + 1] = Math.round(M.uv[i * 2 + 1] * 512); } else if (L && M.v_c[i]) { uv[i * 2] = Math.round(M.v_U[i] * 32); uv[i * 2 + 1] = Math.round((M.v_V[i] + y1) * 32); } } // קיר במפת האור: המקום בתאים × 32
      let ov = 0; for (const v of uv) if (Math.abs(v) > 32767) ov++; if (ov) console.log('uv מחוץ לטווח', k, ov);
      A[k + '.p'] = { a: M.pos.map((v) => Math.round(v * Q)), k: 3 }; A[k + '.n'] = { a: M.nor.map((v) => Math.round(Math.max(-1, Math.min(1, v)) * 127)), k: 3, w: 1 };
      A[k + '.c'] = { a: M.col.map((v) => Math.round(Math.sqrt(Math.min(1, Math.max(0, v))) * 255)), k: 3, w: 1 }; A[k + '.u'] = { a: uv, k: 2 }; A[k + '.s'] = { a: st, k: 4, w: 1 }; A[k + '.l'] = { a: li, k: 4, w: 1 }; A[k + '.i'] = { a: pushIdx(M), w: 3, d: false };
    };
    mesh('m', M, M.v_L, M.v_D); mesh('g', G, null, null);
    const mp = new Uint8Array(map.lamp.length * 3); for (let i = 0; i < map.lamp.length; i++) { mp[i * 3] = enc(map.lamp[i]); mp[i * 3 + 1] = enc(map.day[i]); mp[i * 3 + 2] = Math.round(map.ao[i] * 255); }
    const wl = new Uint8Array(wall.lamp.length * 3); for (let i = 0; i < wall.lamp.length; i++) { wl[i * 3] = enc(wall.lamp[i]); wl[i * 3 + 1] = enc(wall.day[i]); wl[i * 3 + 2] = Math.round(wall.ao[i] * 255); }
    A.wall = { a: wl, k: 3, w: 1 };
    A.map = { a: mp, k: 3, w: 1 };
    console.log(f, 'משולשים', M.idx.length / 3 + G.idx.length / 3, 'קודקודים', n + G.n);
    save('n7_' + f + '.nv', pack({ q: Q, uv: 512, stair, grid: R.grid, wall: [wall.W, wall.H], parts: R.parts.map((p, i) => ({ ...p, i: i + 1 })).filter((p) => p.f === f) }, A));
  }
  const T = await layers.atlas(); console.log('שכבות', T.n, 'webp', T.webp.length); save('n7_tex.nv', pack({ n: T.n, cols: T.cols, S: T.S }, { webp: { a: T.webp, w: 1, d: false } }));
}

if (only.includes('walk')) {
  const { voxels, flood, crossings, inner, G } = await import('./walk.mjs'), { INNER } = await import('./ext.mjs');
  const { R } = v8.deserialize(fs.readFileSync(path.join(SRC, arg('cache', 'int.cache')))), E = v8.deserialize(fs.readFileSync(CACHE));
  const door = new Set(R.parts.map((p, i) => ((p.k === 'door' || p.k.startsWith('slide-')) ? i + 1 : 0)));
  door.delete(0);
  const stat = (M, v) => !door.has(M.v_p[v]);
  const B = voxels([[R.out.basement.M, stat], [R.out.ground.M, stat], [R.out.basement.G, stat], [R.out.ground.G, stat], [E]]);
  const seen = flood(B, [[-7.0, 0, 0.9]]);
  console.log('תאים', seen.size); for (const c of crossings(seen)) console.log(JSON.stringify(c));
  // חדרים: כמה תאים מגיעים בכל אחד
  for (const f of ['basement', 'ground']) for (const r of src.man.floors[f].rooms) { let n = 0; const y0 = f === 'ground' ? 2.9 : 0; for (const [c, S] of seen) { const x = G.x0 + (c % G.W + 0.5) * G.c, z = G.z0 + (((c / G.W) | 0) + 0.5) * G.c; if (x > r.b.minX && x < r.b.maxX && z > r.b.minZ && z < r.b.maxZ && S.some((l) => Math.abs(l * G.v + G.y0 - y0) < 0.35)) n++; } console.log(f, r.name, r.area, 'מ״ר, הליכה', (n * 0.0025).toFixed(2)); }
  const map = (y0, y1) => { const rows = []; for (let j = 0; j < G.H; j += 5) { let s = ''; for (let i = 0; i < G.W; i += 3) { const S = seen.get(j * G.W + i); s += S && S.some((l) => { const y = l * G.v + G.y0; return y > y0 && y < y1; }) ? (inner(G.x0 + i * G.c, y0 + 0.3, G.z0 + j * G.c) ? '#' : '+') : '.'; } rows.push(s); } return rows.join('\n'); };
  if (process.argv.includes('--map')) console.log(map(-0.3, 2.8) + '\n\n' + map(2.6, 3.4));
  // שתי שכבות גובה (הנמוך והגבוה בכל תא), ומה שחוסם את המצלמה בגובה העיניים בכל קומה
  const N = G.W * G.H, a = new Uint8Array(N), b = new Uint8Array(N), cam = [new Uint8Array(N), new Uint8Array(N)], enc = (l) => Math.max(1, Math.min(255, Math.round((l * G.v + G.y0 + 0.012 + 1.02) / 0.02)));
  for (const [c, S] of seen) { const L = S.slice().sort((x, y) => x - y); a[c] = enc(L[0]); if (L.length > 1) b[c] = enc(L[L.length - 1]); }
  const { any } = await import('./walk.mjs'), Bc = voxels([[R.out.basement.M, stat], [R.out.ground.M, stat], [E]]);
  [0, 2.9].forEach((y0, f) => { const lo = Math.round((y0 + 1.2 - G.y0) / G.v), hi = Math.round((y0 + 2.0 - G.y0) / G.v), t = new Uint8Array(N); for (let c = 0; c < N; c++) if (any(Bc, c, lo, hi)) t[c] = 1; for (let c = 0; c < N; c++) if (t[c]) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j < 6) { const q = c + j * G.W + i; if (q >= 0 && q < N) cam[f][q] = 1; } });
  if (arg('plan', '')) { // תוכנית מלמעלה עם השטח שהולכים בו, ורוחב המעברים בכל חדר
    const { plans } = await import('./plan.mjs'), P = plans(B, [[R.out.basement.M], [R.out.ground.M]], src.man); for (const r of P.rooms) console.log(r.f ? 'קרקע' : 'מרתף', r.name, 'פנוי', r.free, '· ברוחב 40:', r.slim, '· ברוחב 70:', r.wide, r.wide < 0.3 ? '  ← אין מעבר של 70' : '');
    for (const f of [0, 1]) await sharp(P.img[f], { raw: { width: P.W, height: P.H, channels: 3 } }).resize(P.W * 3, P.H * 3, { kernel: 'nearest' }).jpeg({ quality: 80 }).toFile(arg('plan', '') + (f ? '_ground.jpg' : '_basement.jpg'));
  }
  const { LOT, SOLIDS } = await import('./site.mjs');
  save('n7_walk.nv', pack({ g: { W: G.W, H: G.H, c: G.c, x0: G.x0, z0: G.z0 }, inner: INNER, lot: LOT, solids: SOLIDS }, { a: { a, w: 1 }, b: { a: b, w: 1 }, cb: { a: cam[0], w: 1 }, cg: { a: cam[1], w: 1 } }));
}
