// תנועה — תסריט קצר: שריפה בבניין ליד השחקן ← כבאית בדרך (צופרת, עוברת באדום) ← כיבוי ← עשן שמתפוגג.
// פעם בכמה דקות משחק (דטרמיניסטי), רק כשהשחקן ברכב ובעיר. האירוע: scene:event {kind:'fire', x, z, state:'start'|'fighting'|'out'}.
// הלהבות והעשן — חלקיקים מקנבס (Sprite), בלי תמונות.
import * as THREE from 'three';

function flameTexture(kind) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  if (kind === 'fire') { gr.addColorStop(0, 'rgba(255,244,200,1)'); gr.addColorStop(0.35, 'rgba(255,170,60,0.9)'); gr.addColorStop(0.7, 'rgba(220,70,20,0.45)'); gr.addColorStop(1, 'rgba(120,20,0,0)'); }
  else { gr.addColorStop(0, 'rgba(70,70,72,0.75)'); gr.addColorStop(0.6, 'rgba(60,60,64,0.35)'); gr.addColorStop(1, 'rgba(50,50,55,0)'); }
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createFire({ ctx, root, rng, api, now }) {
  const group = new THREE.Group();
  group.name = 'fire';
  group.visible = false;
  root.add(group);
  const flames = [], smoke = [];
  const ft = flameTexture('fire'), st = flameTexture('smoke');
  if (ft && st) {
    for (let i = 0; i < 14; i++) {
      const m = new THREE.SpriteMaterial({ map: ft, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
      const s = new THREE.Sprite(m);
      group.add(s); flames.push({ s, ph: i * 0.37, ox: 0, oz: 0 });
    }
    for (let i = 0; i < 18; i++) {
      const m = new THREE.SpriteMaterial({ map: st, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0.6 });
      const s = new THREE.Sprite(m);
      group.add(s); smoke.push({ s, ph: i / 18 });
    }
  }
  // האור — מחוץ לקבוצה (שמוסתרת כשאין שריפה) ותמיד "גלוי" בעוצמה 0: מספר האורות בסצנה קבוע, אחרת
  // כל החומרים המוארים בעיר עוברים קומפילציה מחדש כשהשריפה מתחילה ונגמרת (קפיצה + תוכניות כפולות)
  const light = new THREE.PointLight(0xff8a3a, 0, 60, 1.6);
  light.name = 'fire-light';
  root.add(light);
  let ev = null; // {x, z, y, h, state, t, vid, w}
  let next = 360 + rng.next() * 240;

  function pickBuilding(focus) {
    const W = ctx.api('world').data();
    const bs = W && W.buildings;
    if (!bs || !bs.length) return null;
    for (let k = 0; k < 40; k++) {
      const b = bs[Math.floor(rng.next() * bs.length)];
      if (!b.poly || b.poi) continue;
      let cx = 0, cz = 0;
      for (const p of b.poly) { cx += p[0]; cz += p[1]; }
      cx /= b.poly.length; cz /= b.poly.length;
      const d = Math.hypot(cx - focus.x, cz - focus.z);
      if (d < 160 || d > 340) continue;
      let w = 0;
      for (const p of b.poly) w = Math.max(w, Math.hypot(p[0] - cx, p[1] - cz));
      return { x: cx, z: cz, h: b.h || 10, w: Math.min(14, w) };
    }
    return null;
  }
  function emit(state) {
    ctx.emit('scene:event', { kind: 'fire', x: Math.round(ev.x * 10) / 10, z: Math.round(ev.z * 10) / 10, state });
  }

  return {
    update(dt, focus, enabled) {
      if (!ev) {
        if (!enabled || !focus.ok || focus.mode !== 'drive') return;
        next -= dt;
        if (next > 0) return;
        next = 420 + rng.next() * 360;
        const b = pickBuilding(focus);
        if (!b) return;
        ev = { ...b, state: 'start', t: 0, vid: null, y: ctx.api('world').heightAt(b.x, b.z) || 0 };
        emit('start');
        // הכבאית: מופיעה מאחורי השחקן ונוסעת אל הבניין
        const dx = b.x - focus.x, dz = b.z - focus.z, L = Math.hypot(dx, dz) || 1;
        const sx = b.x - (dx / L) * 380, sz = b.z - (dz / L) * 380;
        ev.vid = api.spawnFireTruck(sx, sz, b);
        return;
      }
      ev.t += dt;
      if (ev.state === 'start') {
        const g = ev.vid && ctx.api('vehicles').get(ev.vid);
        const near = g && (g.x - ev.x) ** 2 + (g.z - ev.z) ** 2 < (ev.w + 30) ** 2;
        if (near || ev.t > 90) { ev.state = 'fighting'; ev.t = 0; emit('fighting'); }
      } else if (ev.state === 'fighting') {
        if (ev.t > 28) { ev.state = 'out'; ev.t = 0; emit('out'); if (ev.vid) api.endFireTruck(ev.vid); }
      } else if (ev.state === 'out' && ev.t > 30) ev = null;
    },
    frame() {
      if (!ev || !flames.length) { group.visible = false; light.intensity = 0; return; }
      group.visible = true;
      const t = now();
      const k = ev.state === 'start' ? 1 : ev.state === 'fighting' ? Math.max(0, 1 - ev.t / 28) : 0;
      const top = ev.y + ev.h;
      for (let i = 0; i < flames.length; i++) {
        const f = flames[i];
        const a = (i / flames.length) * Math.PI * 2;
        const r = ev.w * 0.45 * ((i % 3) / 3 + 0.3);
        const fl = 0.75 + 0.25 * Math.sin(t * 9 + f.ph * 7) + 0.15 * Math.sin(t * 23 + i);
        f.s.position.set(ev.x + Math.cos(a) * r, top + 1.5 + fl * 2.5 * k, ev.z + Math.sin(a) * r);
        const sc = (3 + (i % 4)) * fl * k;
        f.s.scale.set(sc, sc * 1.5, 1);
        f.s.visible = k > 0.02;
      }
      for (let i = 0; i < smoke.length; i++) {
        const p = smoke[i];
        const u = (t * 0.06 + p.ph) % 1;
        const sm = ev.state === 'out' ? Math.max(0, 1 - ev.t / 30) : 1;
        p.s.position.set(ev.x + Math.sin(i * 2.1 + t * 0.2) * 3 + u * 14, top + 3 + u * 45, ev.z + Math.cos(i * 1.3) * 3 + u * 6);
        const sc = 6 + u * 22;
        p.s.scale.set(sc, sc, 1);
        p.s.material.opacity = (1 - u) * 0.55 * sm;
      }
      light.position.set(ev.x, top + 3, ev.z);
      light.intensity = k * (40 + 15 * Math.sin(t * 13));
    },
    state: () => (ev ? { state: ev.state, x: Math.round(ev.x), z: Math.round(ev.z) } : null),
    dispose() {
      root.remove(group); root.remove(light);
      for (const f of flames) f.s.material.dispose();
      for (const p of smoke) p.s.material.dispose();
      if (ft) ft.dispose(); if (st) st.dispose();
    },
  };
}
