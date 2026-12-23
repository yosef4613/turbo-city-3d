#!/usr/bin/env node
// בית השכן (גרסה 7): ממיר את הדגם המקורי (תיקייה מקומית, לא במאגר) לקובצי הנתונים של המשחק ב-data/home/.
// שימוש: node tools/haneviim/build.mjs --src <תיקיית המקור: data/, tex/> --npm <תיקייה עם meshoptimizer ו-sharp> [--only ext,int,tex] [--out data/home]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadSource } from './decode.mjs';
import { initMesh, pack, pushIdx, compact } from './mesh.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SRC = path.resolve(arg('src', '')), NPM = path.resolve(arg('npm', '.')), OUT = path.resolve(arg('out', 'data/home')), only = arg('only', 'ext,int,tex').split(',');
const sharp = createRequire(path.join(NPM, 'x.js'))('sharp');
await initMesh(NPM);
const src = await loadSource(path.join(SRC, 'data'), NPM);
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
// דגימת טקסטורה (לינארי) לפי uv — רק ללוחות צבע
const raw = new Map();
for (const t of ['c18jpkao5rf6yv']) { const { data, info } = await sharp(path.join(SRC, 'tex', t + '.webp')).removeAlpha().raw().toBuffer({ resolveWithObject: true }); raw.set(t, { data, W: info.width, H: info.height }); }
const texel = (t, u, v, ref) => { const T = raw.get(t), f = (x) => x - Math.floor(x), x = Math.min(T.W - 1, Math.floor(f(u * ref.r[0]) * T.W)), y = Math.min(T.H - 1, Math.floor(f(v * ref.r[1]) * T.H)), i = (y * T.W + x) * 3; return [lin(T.data[i]), lin(T.data[i + 1]), lin(T.data[i + 2])]; };
const save = (name, text) => { fs.writeFileSync(path.join(OUT, name), text); console.log(name, text.length.toLocaleString()); };

if (only.includes('ext')) {
  const { buildExt } = await import('./ext.mjs');
  // גובה הקרקע במערכת של הבית (0 = הרצפה התחתונה)
  const { heightAt } = await import('../../src/shared/terrain.js'), H = JSON.parse(fs.readFileSync(path.join(OUT, 'home.json'), 'utf8')), c = Math.cos(H.rotY), s = Math.sin(H.rotY);
  const ground = (x, z) => heightAt(H.origin[0] + x * c + z * s, H.origin[1] - x * s + z * c) - H.base;
  const rep = [], E = buildExt(src, texel, rep, ground);
  for (const r of rep.sort((a, b) => b[4] - a[4]).slice(0, +arg('rows', 30))) console.log(r.join(' | '));
  for (const [file, names] of [['n7_near.nv', ['near', 'glass']], ['n7_far.nv', ['far']]]) {
  const arrays = {}, meta = { m: {} };
  for (const name of names) {
    const M = compact(E[name]), q = file === 'n7_far.nv' ? 100 : 2000; // חצי מילימטר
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
