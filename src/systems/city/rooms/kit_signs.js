// ערכת החדרים — השלטים והתמונות: אטלס קנבס אחד לכל המבנה (קריאת ציור אחת לקומה), והמסכים החיים (קנבס קטן לכל מסך, מצויר רק כשרואים אותו).
import * as THREE from 'three';

export const FONT = '"Rubik","Assistant","Heebo","Arial Hebrew","Arial","Liberation Sans","DejaVu Sans",sans-serif';
export function textDraw(o) {
  return (g, w, h) => {
    if (o.bg !== null) { g.fillStyle = o.bg || '#1f3f6b'; g.fillRect(0, 0, w, h); }
    if (o.frame) { g.strokeStyle = o.frame; g.lineWidth = Math.max(2, h * 0.04); g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
    g.direction = 'rtl'; g.textBaseline = 'middle'; g.textAlign = o.align || 'center';
    const L = String(o.text).split('\n'), X = o.align === 'right' ? w - h * 0.12 : w / 2, k0 = L.length > 1 ? 1.45 : 1, tot = k0 + (L.length - 1);
    let y = 0;
    L.forEach((l, i) => {
      const lh = (h * 0.9 * (i ? 1 : k0)) / tot; let fs = lh * (o.k || 0.72); g.font = `${i ? 600 : 800} ${fs}px ${FONT}`;
      const tw = g.measureText(l).width; if (tw > w * 0.92) { fs *= (w * 0.92) / tw; g.font = `${i ? 600 : 800} ${fs}px ${FONT}`; }
      g.fillStyle = i ? o.fg2 || o.fg || '#ffffff' : o.fg || '#ffffff'; g.fillText(l, X, h * 0.05 + y + lh * 0.52); y += lh;
    });
  };
}
export function createSigns(U) {
  const list = []; let tex = null, mat = null; const cells = new Map();
  const S = {
    list,
    /** {text | draw, x, z, y (תחתית), w, h, yaw, storey, room, px, key (אותו ציור — תא אחד), glow 0..1, bg, fg, flat (על הרצפה)} */
    add(o) { list.push(o); },
    async build(maxSize = 2048, pause = async () => {}) {
      if (!list.length) return [];
      let X = 0, Y = 0, rowH = 0; const order = list.map((o) => { const px = o.px || Math.min(512, Math.max(96, Math.round(o.w * 190))); return { o, w: px, h: Math.max(16, Math.round((px * o.h) / o.w)) }; });
      const uniq = new Map(); for (const q of order) { const k = q.o.key || (q.o.text != null ? 't' + q.o.text + q.o.bg + q.o.fg + q.w + 'x' + q.h : 'u' + uniq.size); q.k = k; if (!uniq.has(k)) uniq.set(k, q); }
      const U1 = [...uniq.values()].sort((a, b) => b.h - a.h); let scale = 1;
      const place = () => { X = Y = rowH = 0; for (const q of U1) { const w = Math.ceil(q.w * scale), h = Math.ceil(q.h * scale); if (X + w > maxSize) { X = 0; Y += rowH + 3; rowH = 0; } if (Y + h > maxSize) return false; cells.set(q.k, { x: X, y: Y, w, h }); X += w + 3; rowH = Math.max(rowH, h); } return true; };
      while (!place() && scale > 0.2) scale *= 0.88;
      let H = 64; while (H < Y + rowH) H *= 2;
      const cv = document.createElement('canvas'); cv.width = maxSize; cv.height = H; const g = cv.getContext('2d');
      for (const q of U1) { const c = cells.get(q.k); g.save(); g.translate(c.x, c.y); g.beginPath(); g.rect(0, 0, c.w, c.h); g.clip(); try { (q.o.draw || textDraw(q.o))(g, c.w, c.h); } catch (e) { console.warn('[rooms] שלט', e); } g.restore(); await pause(); }
      tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      mat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: false, alphaTest: 0.4 }); mat.fog = false; mat.name = 'rooms-signs';
      expMat(mat, U);
      const by = new Map(); for (const q of order) { if (!by.has(q.o.storey)) by.set(q.o.storey, []); by.get(q.o.storey).push(q); }
      const out = [];
      for (const [si, qs] of by) {
        const P = [], T = [], C = [], I = [];
        for (const q of qs) {
          const o = q.o, c = cells.get(q.k), n = P.length / 3, rx = Math.cos(o.yaw), rz = Math.sin(o.yaw), hw = o.w / 2, u0 = c.x / maxSize, u1 = (c.x + c.w) / maxSize, v0 = 1 - (c.y + c.h) / H, v1 = 1 - c.y / H;
          // פונה אל yaw: מי שמסתכל עליו רואה את ‎+right שלו בשמאל
          const fx = Math.sin(o.yaw) * 0.006, fz = -Math.cos(o.yaw) * 0.006;
          if (o.flat) { for (const [a, b] of [[-hw, o.h / 2], [hw, o.h / 2], [hw, -o.h / 2], [-hw, -o.h / 2]]) P.push(o.x + a * rx - b * rz, (o.y || 0) + 0.016, o.z + a * rz + b * rx); }
          else for (const [a, y] of [[hw, 0], [-hw, 0], [-hw, o.h], [hw, o.h]]) P.push(o.x + rx * a + fx, o.y + y, o.z + rz * a + fz);
          T.push(u0, v0, u1, v0, u1, v1, u0, v1); const b = o.glow ? 1.5 : 0.92; for (let i = 0; i < 4; i++) C.push(b, b, b); I.push(n, n + 1, n + 2, n, n + 2, n + 3);
        }
        const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); ge.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); ge.setIndex(I); ge.computeBoundingSphere();
        const me = new THREE.Mesh(ge, mat); me.name = 'rooms-signs-' + si; me.renderOrder = 1; out.push([si, me]);
      }
      return out;
    },
    dispose() { if (tex) tex.dispose(); if (mat) mat.dispose(); },
  };
  return S;
}
export function expMat(mat, U) {
  mat.onBeforeCompile = (sh) => { sh.uniforms.uExp = U.uExp; sh.fragmentShader = 'uniform float uExp;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= uExp;'); };
  mat.customProgramCacheKey = () => 'rooms-exp';
}
// המסכים החיים של קומה: רק עד 14 מ' ובחדר שרואים, ולכל היותר ציור אחד לפריים.
// כל המסכים של הקומה הם רשת אחת וגיליון אחד בכרטיס (קריאת ציור אחת), וכל ציור מעלה רק את התא שלו
export function createScreens(defs, U, R0, getRenderer) {
  let R = R0;
  const list = defs.map((d) => {
    const cv = document.createElement('canvas'); cv.width = d.px; cv.height = Math.max(16, Math.round((d.px * d.h) / d.w));
    return { d, cv, g: cv.getContext('2d'), src: new THREE.Texture(cv), x: 0, y: 0, next: 0, drawn: false, on: false };
  });
  if (!list.length) return { list, me: null, setR() {}, update() {}, redraw() {}, dispose() {} };
  // מדפים: מהגבוה לנמוך
  const W = list.reduce((n, q) => n + q.cv.width * q.cv.height, 0) > 1.6e6 || list.some((q) => q.cv.width > 1024) ? 2048 : 1024;
  let x = 0, y = 0, sh = 0;
  for (const q of [...list].sort((a, b) => b.cv.height - a.cv.height)) { if (x + q.cv.width > W) { x = 0; y += sh + 2; sh = 0; } q.x = x; q.y = y; x += q.cv.width + 2; sh = Math.max(sh, q.cv.height); }
  const H = y + sh;
  const tex = new THREE.FramebufferTexture(W, H); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.flipY = true;
  const mat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, alphaTest: 0.5 }); mat.fog = false; expMat(mat, U);
  const P = [], T = [], C = [], m = new THREE.Matrix4(), e = new THREE.Euler(), v = new THREE.Vector3();
  for (const q of list) {
    const d = q.d;
    if (d.flat) { m.makeRotationFromEuler(e.set(-Math.PI / 2, -d.yaw, 0, 'YXZ')); m.setPosition(d.x, d.y, d.z); } /* (63) מסך שוכב על שולחן: yaw = לאן מסתכל הקורא */
    else { m.makeRotationY(Math.PI - d.yaw); m.setPosition(d.x + Math.sin(d.yaw) * 0.006, d.y + d.h / 2, d.z - Math.cos(d.yaw) * 0.006); }
    const u0 = (q.x + 0.5) / W, u1 = (q.x + q.cv.width - 0.5) / W, v1 = 1 - (q.y + 0.5) / H, v0 = 1 - (q.y + q.cv.height - 0.5) / H, b = d.round ? 0.95 : 1.35;
    for (const [a, c, s, t] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) { v.set((a * d.w) / 2, (c * d.h) / 2, 0).applyMatrix4(m); P.push(v.x, v.y, v.z); T.push(s, t); C.push(b, b, b); }
  }
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); ge.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); ge.setIndex(new THREE.BufferAttribute(new Uint16Array(list.length * 6), 1)); ge.computeBoundingSphere();
  const me = new THREE.Mesh(ge, mat); me.name = 'rooms-screen'; me.visible = false; me.userData.screens = list;
  let key = '';
  const show = (vis) => {
    let k = ''; for (const q of list) { q.on = vis.has(q.d.room) || (!!q.d.room2 && vis.has(q.d.room2)); k += q.on && q.drawn ? 1 : 0; }
    if (k === key) return; key = k;
    const I = ge.index.array, box = new THREE.Box3(); let n = 0;
    list.forEach((q, i) => { if (k[i] !== '1') return; const o = i * 4; for (const j of [0, 1, 2, 0, 2, 3]) I[n++] = o + j; for (let j = 0; j < 4; j++) box.expandByPoint(v.fromBufferAttribute(ge.attributes.position, o + j)); });
    ge.index.needsUpdate = true; ge.setDrawRange(0, n); me.visible = n > 0; if (n) box.getBoundingSphere(ge.boundingSphere);
  };
  const pos = new THREE.Vector2();
  const paint = (q, t) => {
    const r = getRenderer && getRenderer(); if (!r) return;
    try {
      q.g.save(); q.d.draw(q.g, q.cv.width, q.cv.height, t, R); q.g.restore();
      if (!q.d.round) { q.g.save(); q.g.setTransform(1, 0, 0, 1, 0, 0); q.g.globalAlpha = 1; q.g.globalCompositeOperation = 'destination-over'; q.g.fillStyle = '#000'; q.g.fillRect(0, 0, q.cv.width, q.cv.height); q.g.restore(); }
      const gl = r.getContext(); r.state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
      r.copyTextureToTexture(q.src, tex, null, pos.set(q.x, H - q.y - q.cv.height)); q.drawn = true;
    } catch (e) { if (!q.err) { q.err = true; console.warn('[rooms] מסך', e); } }
  };
  let turn = 0;
  return {
    list, me, setR(r) { R = r; },
    update(t, x, z, vis) {
      show(vis);
      for (let k = 0; k < list.length; k++) { const q = list[(turn + k) % list.length]; if (!q.on || t < q.next) continue; if (q.drawn && Math.hypot(q.d.x - x, q.d.z - z) > 14) continue; q.next = t + 1 / q.d.fps; paint(q, t); turn = (turn + k + 1) % list.length; break; }
    },
    redraw(id) { for (const q of list) if (q.d.id === id) q.next = 0; },
    dispose() { tex.dispose(); mat.dispose(); ge.dispose(); },
  };
}

/** מפת העיר החיה למסכים: K.tv(place, {w, fps, draw: cityMap({ marks: (R) => [{x, z, color, r, label, blink}], title })}). הכבישים והמים מצוירים פעם אחת */
export function cityMap(o = {}) {
  let bg = null, key = '';
  return (g, w, h, t, R) => {
    const W = R && R.world; if (!W) return; const B = o.box || [0, 0, 4000, 4000], k = Math.min(w / (B[2] - B[0]), h / (B[3] - B[1])), ox = (w - (B[2] - B[0]) * k) / 2 - B[0] * k, oy = (h - (B[3] - B[1]) * k) / 2 - B[1] * k, X = (x) => ox + x * k, Y = (z) => oy + z * k;
    if (!bg || key !== w + 'x' + h) {
      key = w + 'x' + h; bg = document.createElement('canvas'); bg.width = w; bg.height = h; const c = bg.getContext('2d'); c.fillStyle = o.bg || '#0b1c2a'; c.fillRect(0, 0, w, h);
      const poly = (P, f) => { if (!P || !P.length) return; c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])))); c.closePath(); c.fillStyle = f; c.fill(); };
      { const w = W.water || {}, ring = (q) => q && (q.poly || q.ring || q.pts || (Array.isArray(q) && Array.isArray(q[0]) ? q : null)), sea = o.water || '#123a55'; poly(ring(w.sea), sea); poly(ring(w.river), sea); for (const l of w.lakes || []) poly(ring(l), sea); poly(ring(w.island), o.bg || '#0b1c2a'); } for (const q of W.areas || []) if (q.kind === 'park') poly(q.poly, o.park || '#143528');
      for (const e of (W.roads && W.roads.edges) || []) { if (e.north) continue; const big = (e.w || e.width || 0) > 13 || /highway|main|avenue/.test(e.kind || e.cls || ''); c.strokeStyle = big ? o.road2 || '#5f9ec4' : o.road || '#2f6484'; c.lineWidth = big ? Math.max(1.6, w / 420) : Math.max(0.8, w / 900); c.beginPath(); (e.pts || []).forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])))); c.stroke(); }
    }
    g.drawImage(bg, 0, 0); g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const m of (o.marks ? o.marks(R, t) : []) || []) { if (m.blink && (t * 2) % 1 < 0.45) continue; const r = (m.r || 5) * (w / 512); g.fillStyle = m.color || '#ffd27a'; g.beginPath(); g.arc(X(m.x), Y(m.z), r, 0, 6.3); g.fill(); if (m.label) { g.font = `700 ${Math.round(13 * (w / 512))}px ${FONT}`; g.fillStyle = '#eaf4fb'; g.fillText(m.label, X(m.x), Y(m.z) - r - 9 * (w / 512)); } }
    if (o.title) { g.fillStyle = 'rgba(5,14,22,.75)'; g.fillRect(0, 0, w, h * 0.075); g.font = `800 ${h * 0.05}px ${FONT}`; g.fillStyle = '#ffe2a6'; g.fillText(typeof o.title === 'function' ? o.title(R) : o.title, w / 2, h * 0.04); }
  };
}
