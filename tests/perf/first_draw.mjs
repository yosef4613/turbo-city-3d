// ציור ראשון של צירוף חדש, אחרי הטעינה (r7-fast). renderer.info.programs לא רואה אותו: התוכנית כבר מקושרת, אבל הדרייבר בונה
// עוד גרסה שלה בתוך קריאת הציור הראשונה — ANGLE/D3D11 לכל חתימה של טיפוסי קודקודים ויעדי צבע, ו-SwiftShader לכל מצב צינור.
// installFirstDraw רץ בעמוד לפני המשחק (addInitScript). window.__FD.ev — הצירופים החדשים: { t, prog, sig, state, mode, n }
export function installFirstDraw({ stub }) {
  const P = WebGL2RenderingContext.prototype, FD = window.__FD = { ev: [], seen: new Map(), sync: false };
  const T = { 5120: 'i8', 5121: 'u8', 5122: 'i16', 5123: 'u16', 5124: 'i32', 5125: 'u32', 5126: 'f32', 5131: 'f16', 33640: 'u2101010', 36255: 'i2101010' };
  const vaos = new WeakMap(), pinfo = new WeakMap(), fbs = new WeakMap(); let vao = null, prog = null, fb = null; const vao0 = {};
  const cur = () => { const k = vao || vao0; let v = vaos.get(k); if (!v) vaos.set(k, v = { a: [], on: [], div: [] }); return v; };
  const st = {}; const caps = new Set();
  const hook = (k, f) => { const o = P[k]; P[k] = function (...a) { f(...a); return o.apply(this, a); }; };
  hook('bindVertexArray', (v) => { vao = v; }); hook('useProgram', (p) => { prog = p; }); hook('bindFramebuffer', (t, f) => { if (t !== 36008) fb = f; });
  hook('vertexAttribPointer', (i, s, t, n) => { cur().a[i] = `${T[t]}x${s}${n ? 'n' : ''}`; }); hook('vertexAttribIPointer', (i, s, t) => { cur().a[i] = `I${T[t]}x${s}`; });
  hook('enableVertexAttribArray', (i) => { cur().on[i] = 1; }); hook('disableVertexAttribArray', (i) => { cur().on[i] = 0; }); hook('vertexAttribDivisor', (i, d) => { cur().div[i] = d; });
  hook('enable', (c) => caps.add(c)); hook('disable', (c) => caps.delete(c));
  for (const k of ['depthMask', 'cullFace', 'frontFace', 'depthFunc', 'colorMask']) hook(k, (...a) => { st[k] = a.join(); });
  for (const k of ['blendFunc', 'blendFuncSeparate']) hook(k, (...a) => { st.blendFunc = a.join(); }); for (const k of ['blendEquation', 'blendEquationSeparate']) hook(k, (...a) => { st.blendEq = a.join(); });
  for (const k of ['framebufferTexture2D', 'framebufferRenderbuffer', 'framebufferTextureLayer', 'drawBuffers']) hook(k, () => { if (fb) fbs.delete(fb); });
  const fbOf = (gl) => { if (!fb) return 'canvas'; let s = fbs.get(fb); if (!s) { const c = gl.getFramebufferAttachmentParameter(36160, 36064, 36048); s = `${c ? 'צבע' : 'עומק בלבד'} ×${gl.getParameter(32937)}`; if (c) s += ' ' + gl.getFramebufferAttachmentParameter(36160, 36064, 33298) + 'b' + gl.getFramebufferAttachmentParameter(36160, 36064, 33297); fbs.set(fb, s); } return s; };
  // מה שמחליף גרסה ב-ANGLE/D3D11: מספר שלם לא מנורמל (הופך ל-float בתוך השיידר), ויש/אין יעד צבע
  const cls = (f) => (!f ? '-' : f[0] === 'I' ? 'I' : /n$/.test(f) || f[0] === 'f' ? 'f' : f.split('x')[0]);
  function note(gl, mode, n, multi) {
    let pi = pinfo.get(prog); if (!pi) { pi = { at: [], id: FD.np = (FD.np || 0) + 1 }; const c = gl.getProgramParameter(prog, 35721); for (let i = 0; i < c; i++) { const q = gl.getActiveAttrib(prog, i); const l = gl.getAttribLocation(prog, q.name); if (l >= 0) pi.at.push([l, q.name]); } pinfo.set(prog, pi); }
    const v = cur(), f = fbOf(gl);
    const lay = pi.at.map(([l, nm]) => `${nm}:${v.on[l] ? v.a[l] + (v.div[l] ? '/' : '') : 'const'}`).join(' ');
    const sig = pi.at.map(([l]) => (v.on[l] ? cls(v.a[l]) : 'f')).join('') + (/עומק/.test(f) ? ' D' : ' C');
    const state = `${f} · ${[...caps].filter((c) => c !== 3089).sort().join('/')} · ${Object.values(st).join('|')} · m${mode}`;
    const kd = `${pi.id}#${sig}`, kv = `${pi.id}#${lay}#${state}`;
    if (FD.seen.has(kv)) return 0;
    const newSig = !FD.seen.has(kd), newProg = !FD.seen.has(pi.id);
    FD.seen.set(kv, 1); FD.seen.set(kd, 1); FD.seen.set(pi.id, 1);
    const e = { t: performance.now(), prog, kind: newProg ? 'תוכנית' : newSig ? 'חתימה' : 'מצב', sig, lay, state, n, multi, ms: 0 }; FD.ev.push(e); return e;
  }
  const px = new Uint8Array(4);
  const wrap = (obj, k, nAt, multi) => { const o = obj[k]; obj[k] = function (...a) { const gl = FD.gl || this; if (!multi) FD.gl = this; const e = prog ? note(gl, a[0], a[nAt], multi) : 0; if (stub && !FD.sync && !(multi && stub === 'plain')) return undefined; const t = performance.now(), r = o.apply(this, a); if (e && FD.sync) { gl.finish(); e.ms = performance.now() - t; } return r; }; };
  wrap(P, 'drawArrays', 2); wrap(P, 'drawElements', 1); wrap(P, 'drawArraysInstanced', 2); wrap(P, 'drawElementsInstanced', 1); wrap(P, 'drawRangeElements', 3);
  const ge = P.getExtension; P.getExtension = function (n) { const e = ge.call(this, n); if (e && /multi_draw/i.test(n) && !e.__fd) { e.__fd = 1; for (const k of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) wrap(e, k, 0, true); } return e; };
  FD.take = (since = 0) => { const T3 = window.__TC3D, names = new Map(); try { for (const p of T3.api('render').renderer().info.programs) names.set(p.program, p.name || p.type || p.cacheKey.slice(0, 30)); } catch { /* */ } return FD.ev.filter((e) => e.t >= since).map(({ prog: p, ...e }) => ({ ...e, prog: names.get(p) || '?' })); };
}
