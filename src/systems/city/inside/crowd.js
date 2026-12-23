// פנים — האנשים: הדמויות של הטרמינל (terminal/people.js — מאגר אחד שנשמר בין כניסות; גברים, בחורים וילדים בלבד), ומעליהן "מה הוא עושה":
// מוכר שפונה ללקוח ומסביר, קונה שבוחן מדף, מתייעץ, מחכה בתור ומסתכל בשעון, אוכל, מנופף. וגם כתמי צל מתחת לרגליים (קריאת ציור אחת).
import * as THREE from 'three';
import { peopleSteps } from '../airport/terminal/people.js';

/** בצעדים (core/interior_loader.js): attach() בכניסה, detach() ביציאה, dispose() כשהמקום משתחרר מהזיכרון */
export function* crowdSteps(S, group, spots, opts) {
  const P = yield* peopleSteps(S, group, spots, opts);
  // כתמי הצל: ריבועים על הרצפה (מופעים), לכל האנשים ולשחקן
  const N = 48;
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 q; void main(){ q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 q; void main(){ float d = length(q) * 2.0; float a = 1.0 - smoothstep(0.15, 1.0, d); gl_FragColor = vec4(0.03, 0.02, 0.02, a * 0.58); }',
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const blobs = new THREE.InstancedMesh(geo, mat, N); blobs.frustumCulled = false; blobs.renderOrder = 1; blobs.name = 'inside-blobs'; blobs.layers.set(opts.layer || 0); blobs.count = 0;
  group.add(blobs);
  const flat = () => { for (const p of P.people) if (p.b && p.b.setShade) p.b.setShade(0); }; // הצל כאן — blobs, ולא הנקודות של הדמות
  const m = new THREE.Matrix4(); let px = 0, pz = 0, py = 0, t = 0;
  const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  function act(p, dt) {
    const s = p.spot; if (!s || p.walk || p.route) return;
    if (p.actSpot !== s) { p.actSpot = s; p.anim.talk(false); p.anim.wave(false); p.anim.point(false); p.anim.gesture(null); p.anim.setLook(0, 0); p.actT = 0.5 + (p.i % 5) * 0.7; p.actK = p.i; p.anim.setSeat(s.act === 'eat' ? 'chair' : 'car'); }
    const dx = px - p.x, dz = pz - p.z, d = Math.hypot(dx, dz);
    const look = wrap(Math.atan2(dx, -dz) - p.yaw);
    if (s.act === 'serve' && d < 4.2 && Math.abs(look) < 1.5) { // המוכר פונה לשחקן ומדבר
      p.anim.setLook(-look, d < 2 ? 0 : 0.02); p.anim.talk(d < 3.4); p.anim.point(false); if (!p.greeted && d < 3.6) { p.greeted = true; p.anim.gesture('thanks', 1.4); } p.actT = 1; return;
    }
    if (d > 7) p.greeted = false;
    p.actT -= dt; if (p.actT > 0) return;
    p.actK = (p.actK * 5 + 3) % 97; const k = p.actK % 4; p.actT = 2.2 + (p.actK % 5) * 0.9;
    switch (s.act) {
      case 'serve': p.anim.talk(k === 0); p.anim.setLook(k === 1 ? 0.6 : k === 2 ? -0.5 : 0, k === 3 ? -0.4 : -0.12); break;
      case 'browse': p.anim.point(k === 0, p.i % 2 ? 'L' : 'R'); p.anim.setLook(k === 1 ? 0.5 : k === 2 ? -0.5 : 0, k === 3 ? 0.18 : -0.28); if (k === 3) p.anim.gesture('watch', 2); break;
      case 'stock': p.anim.point(k !== 1, k % 2 ? 'L' : 'R'); p.anim.setLook(0, k === 2 ? 0.3 : -0.2); break;
      case 'chat': p.anim.talk(k !== 2); p.anim.setLook((p.i % 2 ? 0.55 : -0.55), 0); break;
      case 'eat': p.anim.talk(k === 0); p.anim.setLook(k === 0 ? 0.4 : 0, k === 1 ? -0.35 : -0.1); break;
      case 'wave': p.anim.wave(k < 2); break;
      case 'wait': p.anim.gesture(k === 0 ? 'watch' : null, 2.2); p.anim.setLook(k === 1 ? 0.6 : 0, 0); break;
      default: p.anim.setLook(k === 1 ? 0.4 : 0, 0);
    }
  }
  return {
    ...P,
    people: P.people,
    update(dt, x, z, fx, fz, lv = 0, y = 0) { px = x; pz = z; py = y; t += dt; P.update(dt, x, z, fx, fz, lv); for (const p of P.people) if (p.spot && p.d < 25) act(p, dt); },
    frame(seated = false) {
      P.frame(); flat();
      let n = 0; const put = (x, y, z, s) => { if (n < N) { m.makeScale(s, 1, s); m.setPosition(x, y + 0.022, z); blobs.setMatrixAt(n++, m); } };
      if (!seated) put(px, py, pz, 1.05);
      for (const p of P.people) if (p.holder.visible) put(p.x, p.y, p.z, p.state === 'sit' ? 1.15 : p.role === 'kid' ? 0.8 : 1.0);
      blobs.count = n; blobs.instanceMatrix.needsUpdate = true;
    },
    detach() { for (const p of P.people) { p.anim.talk(false); p.anim.wave(false); p.anim.point(false); p.anim.setLook(0, 0); p.actSpot = null; p.anim.setSeat('chair'); } P.detach(); },
    dispose() { this.detach(); group.remove(blobs); geo.dispose(); mat.dispose(); blobs.dispose(); },
  };
}
