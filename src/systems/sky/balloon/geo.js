// כדור פורח: מעטפת, מבער, כבלים וסל נצרים בגאומטריה אחת. כל הכדורים מצוירים בשתי קריאות: רחוקים (LOW) וקרובים (HIGH), במופעים.
// הדוגמה והצבעים לכל מופע (iC1, iC2, iK = [דוגמה, זוהר המבער, מילוי]) מצוירים בשיידר, ולכן הקווים חדים גם בגאומטריה דלה.
import * as THREE from 'three';
import { Geo, C, cl } from '../kit.js';

export const DIM = { r: 8.6, mouth: 4.4, top: 24.6, basket: [1.9, 1.5], rail: 1.12, floor: 0.12 };
/** הרדיוס בגובה יחסי v (0 — הפתח, 1 — הכתר) */
export const profile = (v) => DIM.r * (v < 0.52 ? 0.2 + 0.8 * Math.sin((v / 0.52) * Math.PI / 2) ** 0.86 : Math.sqrt(Math.max(0, 1 - ((v - 0.52) / 0.48) ** 2.15)));
export const heightAt = (v) => DIM.mouth + (DIM.top - DIM.mouth) * v;
export function balloonGeo(hi) {
  const G = new Geo(), n = hi ? 72 : 20, m = hi ? 26 : 11, gores = 24, uv = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n, v = j / m, a = u * Math.PI * 2, b = hi ? 1 + 0.018 * Math.abs(Math.cos(u * gores * Math.PI)) - 0.012 : 1, r = profile(v) * b; G.p.push(Math.sin(a) * r, heightAt(v), -Math.cos(a) * r); G.n.push(0, 1, 0); G.c.push(1, 1, 1); uv.push(u, v + 0.001); if (i < n && j < m) { const q = i * (m + 1) + j, k = q + m + 1; G.i.push(q, k, q + 1, k, k + 1, q + 1); } }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g.setIndex(G.i); g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j <= m; j++) { const a = j, b = n * (m + 1) + j, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } G.n = Array.from(N.array); g.dispose(); }
  const wick = C('#b3936a'), wick2 = C('#957650'), lea = C('#3b2415'), st = C('#b9c2c6'), dk = C('#30363b'), [bw, bd] = DIM.basket, H = 1.06, Y = DIM.floor;
  G.box(0, Y / 2, 0, bw, Y, bd, wick2);
  for (const s of [-1, 1]) { const rows = hi ? 9 : 1; for (let i = 0; i < rows; i++) { const h = H / rows, y = Y + h * (i + 0.5), c = i % 2 ? wick : wick2; G.box(0, y, s * bd / 2, bw, h * 0.96, 0.07, hi ? c : wick); G.box(s * bw / 2, y, 0, 0.07, h * 0.96, bd, hi ? c : wick); } G.rod([-bw / 2, Y + H, s * bd / 2], [bw / 2, Y + H, s * bd / 2], 0.055, lea, hi ? 8 : 4); G.rod([s * bw / 2, Y + H, -bd / 2], [s * bw / 2, Y + H, bd / 2], 0.055, lea, hi ? 8 : 4); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const a = [x * bw * 0.47, Y + H, z * bd * 0.47], b = [x * 0.42, 2.32, z * 0.36]; G.rod(a, b, 0.03, st, hi ? 7 : 3); if (hi) G.box(x * bw * 0.47, Y + H / 2, z * bd * 0.47, 0.1, H, 0.1, lea); for (let k = 0; k < (hi ? 3 : 1); k++) { const an = Math.atan2(x, -z) + (k - 1) * 0.36 * (hi ? 1 : 0), r = profile(0) * 0.98; G.rod(b, [Math.sin(an) * r, DIM.mouth + 0.05, -Math.cos(an) * r], 0.014, dk, 3); } }
  if (hi) { for (const s of [-1, 1]) { G.add(new THREE.CylinderGeometry(0.14, 0.14, 0.72, 12), { p: [s * 0.72, Y + 0.38, 0.5] }, C('#c8ced1')); G.rod([s * 0.42, 2.32, -0.36], [s * 0.42, 2.32, 0.36], 0.025, st, 6); G.rod([-0.42, 2.32, s * 0.36], [0.42, 2.32, s * 0.36], 0.025, st, 6); G.add(new THREE.TorusGeometry(0.13, 0.018, 6, 18), { p: [s * 0.2, 2.42, 0], r: [Math.PI / 2, 0, 0] }, C('#d8b04a')); G.add(new THREE.CylinderGeometry(0.15, 0.1, 0.24, 14, 1, true), { p: [s * 0.2, 2.5, 0] }, st); G.rod([s * 0.2, 2.36, 0], [s * 0.72, 1.6, 0.46], 0.014, dk, 5); } G.rod([0.2, 2.34, 0.05], [0.2, 2.06, -0.12], 0.014, C('#d8342a'), 5); G.box(0, Y + 0.72, bd / 2 + 0.05, 0.62, 0.34, 0.03, C('#F5B700')); G.add(new THREE.TorusGeometry(0.13, 0.03, 5, 16), { p: [-0.55, Y + 0.68, -bd / 2 - 0.09] }, C('#e9dcc0')); }
  const nv = G.p.length / 3; for (let i = uv.length / 2; i < nv; i++) uv.push(0, -1);
  return G.build((g, f) => g.setAttribute('aUV', f(uv, 2)));
}
/** הלהבה: שני חרוטים, מצוירים בתוספת */
export function flameGeo() { const G = new Geo(); for (const s of [-1, 1]) { G.add(new THREE.ConeGeometry(0.17, 1.7, 12, 1, true), { p: [s * 0.2, 3.4, 0] }, (x, y) => (y < 0 ? [1.6, 1.0, 0.35] : [1.2, 0.35, 0.04])); G.add(new THREE.ConeGeometry(0.09, 0.9, 10, 1, true), { p: [s * 0.2, 3.02, 0] }, [0.5, 0.8, 2]); } return G.build(); }

export function balloonMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.name = 'sky-balloon';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aUV; attribute vec3 iC1; attribute vec3 iC2; attribute vec3 iK; varying vec2 vUV2; varying vec3 vA; varying vec3 vB; varying vec3 vK;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
	vUV2 = aUV; vA = iC1; vB = iC2; vK = iK;
	if ( aUV.y >= 0.0 ) { float f = iK.z; float w = 0.5 + 0.5 * sin( aUV.x * 43.0 + aUV.y * 17.0 ); transformed.xz *= mix( 0.16 + 0.12 * w, 1.0, smoothstep( 0.0, 1.0, f ) ); if ( f < 1.0 ) transformed.z -= ( 1.0 - f ) * ( 1.0 - f ) * 1.4 * sin( aUV.y * 3.14 ); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vUV2; varying vec3 vA; varying vec3 vB; varying vec3 vK;')
      .replace('#include <color_fragment>', `#include <color_fragment>
	float tcSkin = step( 0.0, vUV2.y );
	if ( tcSkin > 0.5 ) {
		float u = vUV2.x, v = vUV2.y, k = vK.x, a;
		if ( k < 0.5 ) a = step( 0.5, fract( u * 8.0 ) );
		else if ( k < 1.5 ) a = step( 0.5, fract( v * 4.5 + 0.2 ) );
		else if ( k < 2.5 ) a = step( 0.5, fract( v * 3.6 + abs( fract( u * 8.0 ) - 0.5 ) * 0.9 ) );
		else if ( k < 3.5 ) a = step( 0.5, fract( u * 6.0 + v * 2.6 ) );
		else a = step( 0.32, abs( v - 0.52 ) ) ;
		vec3 c = mix( vA, vB, a );
		c = mix( c, vec3( 1.0, 0.97, 0.88 ), step( 0.93, v ) + step( v, 0.045 ) + ( k > 3.5 ? step( abs( abs( v - 0.52 ) - 0.32 ), 0.018 ) : 0.0 ) );
		float seam = abs( fract( u * 24.0 ) - 0.5 ) * 2.0; c *= 0.86 + 0.14 * smoothstep( 1.0, 0.9, seam );
		diffuseColor.rgb = c * ( gl_FrontFacing ? 1.0 : 1.5 );
	}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	if ( vUV2.y >= 0.0 ) totalEmissiveRadiance += diffuseColor.rgb * ( vK.y * vec3( 1.0, 0.62, 0.25 ) * exp( - vUV2.y * 2.6 ) * 1.5 + 0.05 );`);
  }; m.customProgramCacheKey = () => 'sky-balloon-1'; return m;
}
/** N מופעים בגאומטריה אחת */
export function flock(geo, mat, N, name) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); const A = {}; for (const k of ['iC1', 'iC2', 'iK']) { A[k] = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); A[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, A[k]); }
  const im = new THREE.InstancedMesh(g, mat, N); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.name = name; im.frustumCulled = false; im.castShadow = im.receiveShadow = false; im.userData.shadow = false; im.userData.tcShadowSet = true; im.count = 0; im.visible = false; let n = 0;
  return {
    im, begin() { n = 0; }, put(mx, c1, c2, k, glow, fill) { if (n >= N) return; im.setMatrixAt(n, mx); A.iC1.setXYZ(n, c1[0], c1[1], c1[2]); A.iC2.setXYZ(n, c2[0], c2[1], c2[2]); A.iK.setXYZ(n, k, glow, fill); n++; },
    end() { if (im.count !== n) im.count = n; im.visible = n > 0; if (n) { im.instanceMatrix.needsUpdate = true; for (const k in A) A[k].needsUpdate = true; } }, dispose() { g.dispose(); im.dispose(); },
  };
}
export { cl };
