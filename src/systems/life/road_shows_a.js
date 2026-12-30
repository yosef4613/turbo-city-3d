// הפתעות הדרך, חלק א (r8-road): בית על משאית, ברווז אמבטיה על הגג, מכונת כביסה שברחה, צב שחוצה, כדור פורח ששואל שאלות, תזמורת סירים.
// החוזה (road.js): { id, name, when?(w), cells?(), parts() → תבניות, blobs, start(S) → { at(), step(dt), draw(), passed?(), dispose?() } | null }
import * as THREE from 'three';
import { part, G, cell, words, string, PI, clampv } from './road_kit.js';
import { F, POSE } from './cast.js';

const HYP = Math.hypot, sin = Math.sin, cos = Math.cos;
const smooth = (k) => { k = clampv(k, 0, 1); return k * k * (3 - 2 * k); };

// ---------- 1. בית על משאית ----------
const CREAM = 0xf4e3bf, ROOF = 0xc8452c, WOOD = 0x8a5a34, GLASS = 0xffd98a;
const house = {
  id: 'house', beam: true, name: 'בית שלם על משאית', speed: 7,
  parts() {
    const T = part(true), y = 1.02, h = 2.15, z0 = -1.5, z1 = 2.05, m = (z0 + z1) / 2, L = z1 - z0;
    T.add(G.box(2.56, 0.16, 5.3), 0x9a8f80, [0, y, 1.05]).add(G.box(2.4, h, L), CREAM, [0, y + h / 2, m]).add(G.box(2.44, 0.3, L + 0.04), 0xb98b63, [0, y + 0.22, m]);
    T.add(G.prism(3.0, 1.15, L + 0.5), ROOF, [0, y + h, m]).add(G.box(0.14, 0.16, L + 0.56), 0xe8745a, [0, y + h + 1.13, m]);
    T.add(G.box(0.5, 1.15, 0.5), 0xa65a44, [0.72, y + h + 0.95, m - 0.8]).add(G.box(0.62, 0.14, 0.62), 0x6d3a2c, [0.72, y + h + 1.56, m - 0.8]);
    for (const s of [-1, 1]) for (const z of [-0.65, 1.15]) { // חלונות בצדדים, תריסים, ואדנית פרחים
      T.add(G.box(0.06, 0.92, 0.86), 0xffffff, [s * 1.21, y + 1.35, z]).add(G.box(0.05, 0.76, 0.7), GLASS, [s * 1.235, y + 1.35, z], [0, 0, 0], [1, 1, 1], { ao: 0, em: 0.05, night: 1.1 });
      for (const k of [-1, 1]) T.add(G.box(0.06, 0.92, 0.3), 0x2f7d62, [s * 1.23, y + 1.35, z + k * 0.6]);
      T.add(G.box(0.24, 0.2, 0.9), WOOD, [s * 1.32, y + 0.8, z]); for (let i = 0; i < 5; i++) T.add(G.ball(0.12, 6, 5), i % 2 ? 0xe8323c : 0xffc22e, [s * 1.34, y + 0.98, z - 0.34 + i * 0.17]);
    }
    // החזית האחורית: דלת, חלון, מנורה, עציצים, מרפסת עם מעקה — זה מה שרואים מהרכב
    T.add(G.box(0.82, 1.6, 0.06), 0x1f6fb5, [-0.5, y + 0.88, z1 + 0.02]).add(G.ball(0.05, 6, 5), 0xffd23f, [-0.2, y + 0.86, z1 + 0.08]).add(G.box(0.8, 0.72, 0.05), 0xffffff, [0.6, y + 1.36, z1 + 0.01]).add(G.box(0.66, 0.58, 0.05), GLASS, [0.6, y + 1.36, z1 + 0.035], [0, 0, 0], [1, 1, 1], { ao: 0, em: 0.05, night: 1.1 });
    T.add(G.box(0.16, 0.24, 0.16), GLASS, [-1.02, y + 1.6, z1 + 0.1], [0, 0, 0], [1, 1, 1], { ao: 0, em: 0.1, night: 2.6 });
    for (const s of [-1, 1]) T.add(G.box(0.07, 0.72, 0.07), 0xffffff, [s * 1.2, y + 0.44, 3.6]).add(G.box(0.06, 0.06, 1.5), 0xffffff, [s * 1.2, y + 0.76, 2.85]).add(G.box(0.06, 0.06, 1.5), 0xffffff, [s * 1.2, y + 0.44, 2.85]);
    T.add(G.cyl(0.17, 0.13, 0.26, 8), 0xc0623a, [1.02, y + 0.2, 2.35]).add(G.ball(0.28, 8, 6), 0x2f8f46, [1.02, y + 0.56, 2.35]);
    T.add(G.box(0.62, 0.08, 0.56), WOOD, [0.36, y + 0.5, 2.85]).add(G.box(0.62, 0.7, 0.07), WOOD, [0.36, y + 0.84, 2.58], [0.14, 0, 0]); for (const s of [-1, 1]) T.add(G.box(0.06, 0.07, 0.95), WOOD, [0.36 + s * 0.3, y + 0.12, 2.86]).add(G.box(0.05, 0.4, 0.05), WOOD, [0.36 + s * 0.3, y + 0.3, 3.05]).add(G.box(0.05, 0.4, 0.05), WOOD, [0.36 + s * 0.3, y + 0.3, 2.66]);
    T.sign(cell('house', (g, w, h2) => words(g, w, h2, '#fff6da', [['עוברים דירה', 46, '#8a2d18'], ['בלי לארוז', 46, '#1f4f86']], '#8a5a34')), 2.3, 1.0, [0, y - 0.36, 3.76], [0, 0, 0], { em: 0.2, night: 0.5 });
    const puff = part().add(G.ball(0.3, 9, 7), 0xe9e9ea, [0, 0, 0], [0, 0, 0], [1, 1, 1], { ao: 0.2, em: 0.12 });
    return [T, puff, puff, puff, puff, puff].map((q, i) => (i > 1 ? clone(puff) : q));
  },
  start(S) {
    const c = S.car('lighttruck', { color: 0x2f6f9f, speed: this.speed }); if (!c) return null;
    const saba = S.actor({ kind: 'old', seed: 71, x: 0, z: 0, y: -50, plain: true }); saba.pose = POSE.SIT; let wave = 0, t = 0;
    return {
      at: () => c.v, car: c,
      step(dt) { t += dt; const near = S.near; c.go(dt); if (S.near < 48 && S.once('line')) S.say('house'); wave = near < 45 && t % 5 > 1.6 ? 1 : 0; saba.pose = wave ? POSE.SITTALK : POSE.SIT; return c.away; },
      draw() {
        const o = c.object(); if (!o) return; S.follow(o); const p = S.on(o, 0.36, 1.02 + 0.55, 2.82); saba.x = p.x; saba.z = p.z; saba.y = p.y - saba.look.hip * (saba.look.h / 1.75); saba.gt = 1e9; saba.yaw = -c.v.heading; saba.headYaw = sin(t * 0.7) * 0.2;
        for (let i = 0; i < 5; i++) { const k = (t * 0.32 + i / 5) % 1, r = 0.5 + k * 1.5; S.rig.set(1 + i, 0.72 + sin(i * 2 + k * 4) * 0.25, 4.9 + k * 2.4, -0.6 + k * 3.4, 0, i, 0, r * (1 - k * k)); } S.rig.commit();
      },
    };
  },
};
const clone = (T) => ({ ...T, p: T.p.slice(), n: T.n.slice(), u: T.u.slice(), e: T.e.slice(), i: T.i.slice(), own: T.own });

// ---------- 2. ברווז אמבטיה ענק על הגג ----------
const YEL = 0xffd21a, OR = 0xff7d12;
const duck = {
  id: 'duck', beam: true, name: 'ברווז אמבטיה ענק על מכונית קטנה', speed: 7,
  parts() {
    const B = part(true), Hd = part(true), U = part(true);
    B.add(G.ball(1, 18, 12), YEL, [0, 0.86, 0.1], [0.06, 0, 0], [1.12, 0.9, 1.5], { ao: 0.5 }).add(G.cone(0.62, 1.2, 12), YEL, [0, 1.35, 1.42], [0.85, 0, 0], [1, 1, 0.62], { ao: 0.5 });
    for (const s of [-1, 1]) B.add(G.ball(0.62, 12, 8), 0xf6bd0e, [s * 0.98, 0.98, 0.35], [0.25, 0, s * 0.2], [0.36, 0.72, 1.35], { ao: 0.4 });
    for (const z of [-0.45, 0.75]) B.add(G.ring(1.16, 0.05, 24), 0xd1202a, [0, 0.74, z], [0, 0, 0], [1.02, 0.95, 1], { ao: 0.1 }); // רצועות
    Hd.add(G.ball(0.78, 16, 12), YEL, [0, 0.62, 0], [0, 0, 0], [1, 1, 1], { ao: 0.45 }).add(G.ball(0.42, 12, 7), OR, [0, 0.5, -0.78], [0.1, 0, 0], [1.05, 0.42, 0.95], { ao: 0.35 });
    for (const s of [-1, 1]) Hd.add(G.ball(0.17, 8, 7), 0xffffff, [s * 0.38, 0.84, -0.58], [0, 0, 0], [1, 1.2, 0.7]).add(G.ball(0.1, 8, 6), 0x15171a, [s * 0.4, 0.84, -0.69]);
    U.add(G.cyl(0.05, 0.05, 2.1, 6), 0x5a4030, [0, 0.6, 0]); for (let i = 0; i < 8; i++) U.add(gore(1.9, i, 8), i % 2 ? 0xf6f3ea : 0xd1202a, [0, 1.65, 0], [0, 0, 0], [1, 1, 1], { ao: 0.5 });
    return [B, Hd, U, part(true).sign(cell('duck', (g, w, h) => words(g, w, h, '#14306b', [['לא נכנס', 50, '#ffffff'], ['לאמבטיה', 50, '#ffd21a']], '#ffffff')), 1.5, 0.72, [0, 0, 0], [0, 0, 0], { em: 0.2, night: 0.6 })];
  },
  start(S) {
    const c = S.car('micro', { color: 0x2c8fd6, speed: this.speed }); if (!c) return null; let t = 0, sp = 6, nod = 0, vn = 0, wob = 0;
    return {
      at: () => c.v, car: c,
      step(dt) { t += dt; c.go(dt); const v = c.v.speed || 0, a = (v - sp) / dt; sp = v; vn += (-nod * 60 - vn * 4 - clampv(a, -8, 8) * 0.9) * dt; nod = clampv(nod + vn * dt, -0.35, 0.35); wob = sin(t * 3.4) * 0.035 + sin(t * 5.3) * 0.02; if (S.near < 46 && S.once('line')) S.say(S.rain() ? 'duck.rain' : 'duck'); return c.away; },
      draw() {
        const o = c.object(); if (!o) return; S.follow(o); const y = 1.5, k = 1.32, sq = 1 + sin(t * 6.8) * 0.018;
        S.rig.set(0, 0, y - 0.08, 0.1, 0, 0, wob, k, k * sq, k); S.rig.set(1, -sin(wob) * 1.6, y - 0.08 + 1.36 * k * sq, -0.9, nod * 0.6, sin(t * 0.9) * 0.22, wob * 1.8, k); // הראש מתנדנד
        if (S.rain()) S.rig.set(2, -0.25, y + 2.75, 0.35, 0.08, t * 0.12, 0.12 + wob); else S.rig.hide(2); S.rig.set(3, 0, 1.42, 1.62, 0, 0, wob * 0.5);
      },
    };
  },
};
function gore(r, i, n) { return new THREE.SphereGeometry(r, 3, 4, (i / n) * PI * 2, (PI * 2) / n, 0, PI * 0.42).scale(1, 0.55, 1); }

// ---------- 3. מכונת כביסה שברחה ----------
const SOCK = [0xe8323c, 0x2f7bd1, 0xffc22e, 0x2fa35a, 0xf07ab0];
const washer = {
  id: 'washer', beam: true, name: 'מכונת כביסה שברחה', blobs: 1, help: true, site: { from: 150, to: 226, side: 1.4, bend: 0.2, junction: 40, minW: 10.5, highway: false },
  parts() {
    const B = part(true), D = part(true), sock = (c) => part().add(G.box(0.17, 0.34, 0.06), c, [0, 0.1, 0]).add(G.box(0.17, 0.13, 0.27), c, [0, -0.09, -0.1]).add(G.box(0.19, 0.08, 0.08), 0xffffff, [0, 0.29, 0]);
    B.add(G.box(1.06, 1.28, 0.98), 0xf6f8fa, [0, 0.98, 0], [0, 0, 0], [1, 1, 1], { ao: 0.22 }).add(G.box(1.08, 0.24, 0.05), 0xb9c4cf, [0, 1.46, 0.5]).add(G.box(0.32, 0.13, 0.04), 0x1b2733, [-0.3, 1.47, 0.53]).add(G.cyl(0.08, 0.08, 0.07, 10), 0xe8323c, [0.33, 1.47, 0.54], [PI / 2, 0, 0]).add(G.ring(0.4, 0.07, 20), 0x8fa0b0, [0, 0.88, 0.5]).add(G.cyl(0.36, 0.36, 0.03, 18), 0x5fb4e6, [0, 0.88, 0.5], [PI / 2, 0, 0], [1, 1, 1], { ao: 0.1, em: 0.15, night: 0.5 });
    B.add(G.box(1.2, 0.1, 1.16), 0xc9541c, [0, 0.29, 0]); for (const x of [-0.5, 0.5]) for (const z of [-0.42, 0.42]) B.add(G.cyl(0.17, 0.17, 0.12, 12), 0x22252a, [x, 0.17, z], [0, 0, PI / 2]);
    for (let i = 0; i < 3; i++) D.add(G.ball(0.15, 7, 5), SOCK[i], [cos(i * 2.1) * 0.17, sin(i * 2.1) * 0.17, 0], [0, 0, 0], [1.2, 1, 0.3], { ao: 0.1, em: 0.1 });
    const foam = () => part().add(G.ball(0.2, 8, 6), 0xf3fbff, [0, 0, 0], [0, 0, 0], [1, 1, 1], { ao: 0.25, em: 0.22 });
    return [B, D, string(0xd1202a, 0.045), ...SOCK.map(sock), ...Array.from({ length: 12 }, foam)];
  },
  start(S) {
    // על קו האמצע: בין שני הנתיבים, והרכבים עוברים משני הצדדים. בפעם השנייה — הוא מוליך אותה ברצועה, על שול הדרך
    const leash = S.mem.n > 0 && S.mem.help, q = S.q, W = { f: 0, r: leash ? S.side * (q.hw + 0.9) : 0, v: leash ? 1.5 : 5.2, off: 0, spin: 0 }, st = S.halt(20); let t = 0, ph = 'run', tp = 0;
    if (!leash && S.free(120) < 60) return null; let live = leash;
    const man = S.actor({ kind: 'teen', seed: 512, x: 0, z: 0 }), len = S.free(120), foam = Array.from({ length: 12 }, (_, i) => ({ k: i / 12, x: 0, z: 0, a: i * 2.4 }));
    const put = (dt) => { const g = S.rel(W.r + W.off, W.f), m = S.rel(W.r + W.off + (leash ? S.side * 0.3 : (ph === 'run' ? 1.45 : S.side * 1.0)), W.f - (leash ? -1.9 : ph === 'run' ? 2.2 : 0.2)); W.x = g.x; W.z = g.z; const d = HYP(m.x - man.x, m.z - man.z); if (!dt) { man.x = m.x; man.z = m.z; } else { const k = Math.min(1, ((ph === 'run' ? W.v : 3.4) + 1.2) * dt / (d || 1)); man.x += (m.x - man.x) * k; man.z += (m.z - man.z) * k; } man.y = S.ground(man.x, man.z); man.gt = 1e9; return d; };
    put(0);
    return {
      at: () => W, passed: () => ph !== 'wait' && S.ahead(W) < -26, st: () => ph,
      step(dt) {
        t += dt; tp += dt; const p = S.p;
        if (ph === 'run') {
          const near = S.threat(W, 1.1); W.off += clampv((near ? near.side * 1.1 : 0) - W.off, -1.6 * dt, 1.6 * dt);
          if (!leash && S.once('see', S.near < 95)) { S.say('washer'); S.tell(); }
          if (leash && S.near < 40 && S.once('see')) S.say('washer.again');
          // השחקן עצר בקרבת מקום: היא מתגלגלת עד אליו ונעצרת
          if (!leash && st(W, dt)) { ph = 'stop'; tp = 0; S.sfx('ding', W); }
          if (!live && S.near < 78) live = true; if (W.f > len - 8) W.v = Math.max(0, W.v - 3 * dt); if (live) W.f += W.v * dt; W.spin += dt * 9;
          const run = W.v > 0.3; man.pose = leash || !run ? 0 : POSE.UP; man.amp = run ? (leash ? 0.8 : 1) : 0; man.ph += dt * W.v * 2.7; man.yaw = S.yaw(0);
          if (!run && !leash) { ph = 'stop'; tp = 0; W.alone = true; }
        } else {
          if (W.alone && st(W, dt)) { W.alone = false; tp = 2; } W.v = Math.max(0, W.v - 4 * dt); W.f += W.v * dt; W.spin += dt * Math.max(0, 6 - tp * 2); const nr = W.alone && S.threat(W, 1.1); W.off += clampv((W.alone ? (nr ? nr.side * 1.1 : 0) : S.side * (q.hw + 0.8) * smooth((tp - 3) / 4)) - W.off, -1.5 * dt, 1.5 * dt); // הבחור תופס אותה ודוחף לשול; לבד — נשארת על קו האמצע, וזזה מרכבים
          const mv = W.v > 0.2 || (tp > 1.6 && tp < 6); man.pose = mv ? POSE.PUSH : tp < 9 ? POSE.WAVE : 0; man.amp = mv ? 0.7 : 0; man.ph += dt * 6; man.yaw = mv ? S.yaw(-S.side * 0.6) : S.look(man, p);
          if (tp > 1.2 && !W.alone && S.once('thanks')) { S.say('washer.thanks'); S.pay(60, 'עצרת, והכביסה ניצלה'); }
          if (tp > (W.alone ? 60 : 26)) return true;
        }
        put(dt); S.center(W); return false;
      },
      draw() {
        const l = S.local(W), sh = W.v > 0.3 ? sin(t * 31) * 0.02 : 0; S.rig.set(0, l.x + sh, l.y + Math.abs(sh), l.z, sh, 0, sh * 1.6, 1.5); S.rig.set(1, l.x + sh, l.y + 1.32, l.z + 0.8, 0, 0, -W.spin, 1.5);
        if (leash) { const m = S.local(man); S.rig.line(2, [m.x, m.y + 1.0, m.z], [l.x, l.y + 0.9, l.z - 0.5]); } else S.rig.hide(2);
        const on = W.v > 1.8 && !leash; for (let i = 0; i < 5; i++) { const k = (t * 0.55 + i / 5) % 1; if (on) S.rig.set(3 + i, l.x - 0.5 - k * 1.3 + sin(i * 2.3) * 0.5, l.y + 1.9 + sin(k * PI) * 1.6 - k * 1.5, l.z + 0.4 + k * 6.5, k * 9 + i, i, k * 5, 1.9); else S.rig.hide(3 + i); }
        foam.forEach((b, i) => { const k = (t * 0.45 + b.k) % 1; if (on || (ph === 'stop' && tp < 3)) S.rig.set(8 + i, l.x + sin(b.a + k * 3) * (0.35 + k * 0.7), l.y + 0.15 + k * (0.15 + (i % 4) * 0.22), l.z + 0.6 + k * 5, 0, 0, 0, (0.5 + (i % 3) * 0.35) * (1 - k * 0.7) * 1.5); else S.rig.hide(8 + i); });
        S.rig.commit(); S.rig.blob(0, W.x, l.y + S.y0, W.z, 1.4);
      },
    };
  },
};

// ---------- 4. צב חוצה ----------
const SHELL = 0x5b7a35, SKIN = 0x9dbb5a;
const turtle = {
  id: 'turtle', name: 'צב חוצה, ומישהו עוצר בשבילו את העולם', blobs: 1, help: true, site: { from: 150, to: 226, side: 2.6, both: true, along: [-2, 0, 2], junction: 30, highway: false, minW: 10 },
  parts() {
    const B = part(true), Hd = part(true), leg = () => part().add(G.cyl(0.13, 0.17, 0.36, 8), SKIN, [0, -0.13, 0]), Sk = part(true), Hel = part(true);
    B.add(G.dome(0.84, 14, 7), SHELL, [0, 0.3, 0], [0, 0, 0], [1, 0.82, 1.18], { ao: 0.5 }).add(G.cyl(0.88, 0.8, 0.16, 16), 0xd8c26a, [0, 0.29, 0], [0, 0, 0], [1, 1, 1.18]).add(G.cone(0.1, 0.34, 6), SKIN, [0, 0.27, 1.1], [1.7, 0, 0]);
    for (let i = 0; i < 7; i++) { const a = i ? (i / 6) * PI * 2 : 0, r = i ? 0.5 : 0, y = i ? 0.8 : 0.985; B.add(G.cyl(0.2, 0.24, 0.06, 6), i % 2 ? 0x87a748 : 0xa3bf57, [cos(a) * r, y, sin(a) * r * 1.18], [i ? sin(a) * 0.62 : 0, 0, i ? -cos(a) * 0.62 : 0]); }
    Hd.add(G.cyl(0.13, 0.17, 0.5, 8), SKIN, [0, 0.1, -0.12], [-0.8, 0, 0]).add(G.ball(0.25, 12, 9), SKIN, [0, 0.32, -0.36], [0, 0, 0], [0.95, 0.88, 1.15]); for (const s of [-1, 1]) Hd.add(G.ball(0.085, 8, 6), 0xffffff, [s * 0.14, 0.42, -0.53]).add(G.ball(0.045, 6, 5), 0x111111, [s * 0.15, 0.42, -0.6]); Hd.add(G.box(0.2, 0.02, 0.05), 0x4f6a2a, [0, 0.24, -0.63]);
    Sk.add(G.box(0.86, 0.08, 2.2), 0xe8323c, [0, 0.22, 0]).add(G.box(0.88, 0.05, 0.3), 0xffd21a, [0, 0.25, -0.5]); for (const x of [-0.34, 0.34]) for (const z of [-0.75, 0.75]) Sk.add(G.cyl(0.13, 0.13, 0.12, 12), 0xf2f2ee, [x, 0.13, z], [0, 0, PI / 2]);
    Hel.add(G.dome(0.31, 12, 6), 0xe8323c, [0, 0.36, -0.36], [0, 0, 0], [1, 1.05, 1.1]).add(G.box(0.1, 0.03, 0.66), 0xffffff, [0, 0.66, -0.36]);
    const pad = part(true).add(G.cyl(0.03, 0.03, 1.3, 6), 0xf2f2ee, [0, 0.65, 0]).add(G.cyl(0.46, 0.46, 0.05, 20), 0xd1202a, [0, 1.62, 0], [PI / 2, 0, 0], [1, 1, 1], { ao: 0.1, em: 0.15, night: 0.6 }), c = cell('turtle', (g, w, h) => words(g, w, h, '#d1202a', [['לאט!', 62, '#ffffff'], ['צב חוצה', 44, '#ffffff']]));
    pad.sign(c, 0.72, 0.36, [0, 1.62, 0.03], [0, 0, 0], { em: 0.25, night: 0.8 }).sign(c, 0.72, 0.36, [0, 1.62, -0.03], [0, PI, 0], { em: 0.25, night: 0.8 });
    return [B, Hd, Sk, Hel, pad, leg(), leg(), leg(), leg()];
  },
  start(S) {
    const q = S.q, s = S.side, pro = S.mem.n > 0 && S.mem.help, T = { r: q.hw - 1.0, y: 0, fly: 0 }, st = S.halt(18); let ph = 'walk', t = 0, tp = 0, gone = 0;
    const man = S.actor({ kind: 'old', role: 'keeper', seed: 33, x: 0, z: 0 }), put = () => { const g = S.rel(s * T.r, 0); T.x = g.x; T.z = g.z; }; put(); { const g = S.rel(s * (T.r + 0.3), -1.7); man.x = g.x; man.z = g.z; man.y = S.ground(g.x, g.z); }
    const H = S.q.h - s * PI / 2; // הכיוון שאליו הצב הולך: אל הצד השני
    const go = (r, f, v, dt) => { const g = S.rel(s * r, f * 1.3), d = HYP(g.x - man.x, g.z - man.z), k = Math.min(1, v * dt / (d || 1)); if (d > 0.08) { man.yaw = Math.atan2(g.x - man.x, g.z - man.z); man.x += (g.x - man.x) * k; man.z += (g.z - man.z) * k; man.amp = Math.min(1, v / 1.5); man.ph += dt * v * 3; man.y = S.ground(man.x, man.z); } else { man.amp = 0; man.yaw = S.look(man, S.p); } return d; };
    return {
      at: () => T, passed: () => (ph === 'walk' || ph === 'lift') && S.ahead(T) < -22, st: () => ph,
      step(dt) {
        t += dt; tp += dt; man.gt = 1e9;
        if (S.once('see', S.near < 80)) { S.say(pro ? 'turtle.again' : 'turtle'); if (!pro) S.tell(); }
        if (ph === 'walk') {
          T.r = Math.max(q.hw - 1.8, T.r - dt * 0.06); man.pose = POSE.UP; go(T.r + 0.25, -1.7, 1, dt); man.pose = 0;
          if (st(T, dt) || (pro && S.near < 62 && S.ahead(T) > 0)) { ph = 'ready'; tp = 0; if (!pro) S.say('turtle.stop'); }
          else if (S.threat(T, 1.7, 1.6)) { ph = 'lift'; tp = 0; } // רכב קרוב: מרימים אותו אל המדרכה
        } else if (ph === 'lift' && st(T, dt)) { ph = 'ready'; tp = 0; if (!pro) S.say('turtle.stop'); } else if (ph === 'lift') { T.r = Math.min(q.hw + 1.3, T.r + dt * 3.6); T.y = Math.min(0.75, T.y + dt * 2.6); go(T.r + 0.9, 0, 5, dt); man.pose = POSE.CARRY; if (tp > 2.2) T.y = Math.max(0, T.y - dt * 2); if (tp > 5 && S.ahead(T) > 24 && !S.threat(T, 3, 3)) { ph = 'walk'; T.r = q.hw - 0.6; } } else if (ph === 'ready') { T.r = Math.max(q.hw - 1.2, T.r - dt * 2); // עולה על סקייטבורד
          T.y = 0.16 * smooth(tp / 0.6) + (tp < 1 ? sin(tp * PI) * 0.3 : 0); go(T.r + 1.5, 0.2, 2.6, dt); man.pose = POSE.PUSH; if (tp > (pro ? 1.0 : 2.0) && !S.crossing(3.2)) { ph = 'zoom'; tp = 0; S.sfx('whoosh', T); }
        } else if (ph === 'zoom') {
          T.v = Math.min(6.5, 1 + tp * 5); T.r -= T.v * dt; if (T.r < -(q.hw + 1.2)) { T.r = -(q.hw + 1.2); if (!gone) { gone = 1; tp = 0; S.sfx('cheer', T); if (!pro) { S.pay(40, 'עצרת לצב'); S.say('turtle.thanks'); } } ph = 'over'; }
          man.pose = POSE.UP; man.yaw = S.look(man, T); man.amp = 0; man.hop = Math.abs(sin(t * 8)) * 0.15;
        } else { man.pose = tp < 7 ? POSE.WAVE : 0; man.hop = 0; man.yaw = S.look(man, tp < 3 ? T : S.p); if (tp > 14) return true; }
        if (ph !== 'zoom') man.hop = 0; put(); return false;
      },
      draw() {
        const l = S.local(T), ry = s * PI / 2, walk = ph === 'walk' ? 1 : 0, in_ = ph === 'lift' ? 1 : 0, Y = l.y + T.y, dir = -s, k = 1.5, w = sin(t * 5) * walk;
        const at = (fx, up, sx) => [l.x + dir * fx * k + 0, Y + up * k, l.z + dir * sx * k]; // fx — קדימה, sx — ימינה
        S.rig.set(0, l.x, Y + 0.02 + Math.abs(w) * 0.02, l.z, 0, ry, w * 0.05, k); const h = at(0.92 - in_ * 0.62, 0.36, 0); S.rig.set(1, h[0], h[1], h[2], sin(t * 2.2) * 0.08, ry + sin(t * 0.8) * 0.25 * walk, 0, k); if (pro) S.rig.set(3, h[0], h[1], h[2], sin(t * 2.2) * 0.08, ry + sin(t * 0.8) * 0.25 * walk, 0, k); else S.rig.hide(3);
        const board = ph === 'ready' || ph === 'zoom' || ph === 'over' || pro; if (board && ph !== 'lift') S.rig.set(2, l.x, l.y, l.z, 0, ry, 0, k); else S.rig.hide(2);
        [[0.62, 0.55], [0.62, -0.55], [-0.62, 0.55], [-0.62, -0.55]].forEach(([f, r], i) => { const p = at(f, 0.24, r); S.rig.set(5 + i, p[0], p[1], p[2], in_ ? 0 : sin(t * 5 + (i % 3 ? PI : 0)) * 0.6 * walk, ry, 0, k, k * (in_ ? 0.4 : 1), k); });
        const m = S.local(man), my = m.y; S.rig.set(4, m.x - s * 0.34, my + (ph === 'lift' ? 0.2 : 0.95), m.z + 0.12, 0, sin(t * 3) * 0.2, sin(t * 3) * 0.1, 1.5); S.rig.commit(); S.rig.blob(0, T.x, l.y + S.y0, T.z, 1.7);
      },
    };
  },
};

// ---------- 5. כדור פורח ששואל איפה הים ----------
const STRIPE = [0xe8323c, 0xffd21a, 0x2f7bd1, 0xffffff];
const balloon = {
  id: 'balloon', name: 'כדור פורח שואל איך מגיעים', help: true, site: { from: 165, to: 232, side: 3.2, both: true, along: [-3, 0, 3], junction: 22, highway: false },
  parts() {
    const E = part(true), n = 16, prof = [[0.42, 0], [0.9, 0.55], [1.9, 1.7], [2.75, 3.1], [3.1, 4.4], [2.85, 5.6], [2.1, 6.6], [1.05, 7.2], [0.02, 7.4]];
    for (let i = 0; i < n; i++) E.add(new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 2, (i / n) * PI * 2, (PI * 2) / n), STRIPE[i % 4], [0, 0, 0], [0, 0, 0], [1, 1, 1], { ao: 0.45, em: 0.06, night: 0.42 });
    const B = part(true).add(G.box(1.5, 0.95, 1.5), 0xa9713a, [0, -1.9, 0]).add(G.box(1.62, 0.14, 1.62), 0x6f4522, [0, -1.42, 0]); for (let i = 0; i < 4; i++) B.add(G.box(1.54, 0.05, 1.54), 0x8a5a2c, [0, -2.25 + i * 0.22, 0]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) B.add(G.cyl(0.025, 0.025, 1.62, 5), 0x3b2c20, [x * 0.55, -0.68, z * 0.55], [z * 0.2, 0, -x * 0.2]).add(G.ball(0.17, 6, 5), 0xd8c7a0, [x * 0.86, -1.95, z * 0.4], [0, 0, 0], [1, 1.5, 1]);
    B.add(G.cyl(0.16, 0.2, 0.3, 8), 0x59636c, [0, -0.42, 0]);
    const Fl = part(true).add(G.cone(0.24, 1.0, 8), 0xffa63d, [0, 0.45, 0], [0, 0, 0], [1, 1, 1], { ao: 0, em: 2.2, night: 1.6 }), box = part().add(G.box(0.5, 0.36, 0.5), 0xe8323c, [0, 0, 0]).add(G.box(0.52, 0.38, 0.1), 0xffd21a).add(G.box(0.1, 0.38, 0.52), 0xffd21a);
    const map = part(true); { const c = cell('balloon', (g, w, h) => { g.fillStyle = '#f7efd6'; g.fillRect(0, 0, w, h); g.fillStyle = '#69b5dc'; g.fillRect(0, 0, 70, h); g.strokeStyle = '#d1202a'; g.lineWidth = 9; g.beginPath(); g.moveTo(230, 20); g.quadraticCurveTo(150, 20, 160, 70); g.quadraticCurveTo(170, 116, 90, 90); g.stroke(); g.fillStyle = '#1a1a1a'; g.font = `900 64px ${'Arial'}`; g.textAlign = 'center'; g.fillText('?', 205, 105); }); map.sign(c, 0.9, 0.46, [0, 0, 0.012], [0, 0, 0], { em: 0.2 }).sign(c, 0.9, 0.46, [0, 0, -0.012], [0, PI, 0], { em: 0.2 }); }
    const ban = part(true).sign(cell('balloon2', (g, w, h) => words(g, w, h, '#ffffff', [['סליחה,', 48, '#1f4f86'], ['איפה הים?', 56, '#c0101a']], '#1f4f86')), 2.7, 1.3, [0, 0, 0.01], [0, 0, 0], { em: 0.2, night: 0.32 });
    return [E, B, Fl, map, ban, string(0xe8d8b0, 0.04), box];
  },
  start(S) {
    const q = S.q, s = S.side, again = S.mem.n > 0 && S.mem.help, C = { r: s * 1.2, f: 0, y: 9.2 }, st = S.halt(26); let t = 0, ph = 'hang', tp = 0, drop = 0;
    const man = S.actor({ kind: 'man', seed: 208, x: 0, z: 0, plain: true, flags: F.VEST }), put = () => { const g = S.rel(C.r, C.f); C.x = g.x; C.z = g.z; }; put();
    return {
      at: () => C, st: () => ph, passed: () => ph === 'hang' && S.ahead(C) < -16,
      step(dt) {
        t += dt; tp += dt; put();
        const up = ph === 'rise' ? 9.2 + tp * tp * 0.25 : ph === 'low' ? 7.0 : 9.0; C.y += clampv(up - C.y, -1.4 * dt, 2.4 * dt); C.f += dt * 0.25;
        if (S.once('see', S.near < 85)) { S.say(again ? 'balloon.again' : S.night() ? 'balloon.night' : 'balloon'); if (!again) S.tell('עצור ותגיד לו · אפשר גם להמשיך'); }
        if (ph === 'hang' && !again && st(C, dt)) { ph = 'low'; tp = 0; S.say('balloon.help'); }
        if (ph === 'low') { drop = clampv((tp - 2) / 3, 0, 1); if (tp > 5.2 && S.once('pay')) { S.say('balloon.thanks'); S.pay(70, 'הראית לו את הדרך לים'); } if (tp > 8) { ph = 'rise'; tp = 0; } }
        if (ph === 'rise') { drop = 0; C.r += s * dt * 0.8; if (tp > 14) return true; }
        return false;
      },
      draw() {
        const l = S.local(C), y = l.y + C.y + sin(t * 0.8) * 0.18, tilt = sin(t * 0.6) * 0.02, fire = sin(t * 0.9) > 0.2 || ph === 'rise';
        S.rig.set(0, l.x, y, l.z, tilt, t * 0.05, tilt, 1); S.rig.set(1, l.x, y, l.z, tilt * 1.5, 0, tilt * 1.5); if (fire) S.rig.set(2, l.x, y - 0.3, l.z, 0, 0, 0, 1, 0.8 + sin(t * 31) * 0.25, 1); else S.rig.hide(2);
        S.rig.set(3, l.x + 0.35, y - 0.95, l.z + 0.72, -0.35, sin(t) * 0.15, 0.1); if (ph === 'rise' || again) S.rig.hide(4); else S.rig.set(4, l.x, y - 3.15, l.z + 0.78, sin(t * 1.3) * 0.05, 0, 0);
        man.x = C.x + 0; man.z = C.z; man.y = S.y0 + y - 2.35; man.gt = 1e9; man.yaw = S.look(man, S.p); man.pose = ph === 'low' ? POSE.TALK : POSE.WAVE; man.headYaw = 0;
        const by = y - 2.4 - drop * (y - l.y - 2.9); if (drop > 0) { S.rig.line(5, [l.x - 0.4, y - 1.5, l.z + 0.8], [l.x - 0.4, by + 0.2, l.z + 1.2]); S.rig.set(6, l.x - 0.4, by, l.z + 1.2, 0, t, 0); } else { S.rig.hide(5); S.rig.hide(6); } S.rig.commit();
      },
    };
  },
};

// ---------- 6. תזמורת הסירים ----------
const band = {
  id: 'band', name: 'תזמורת של סירים', site: { from: 150, to: 226, side: 2.6, along: [-9, -6, -3, 0, 3, 6, 9], junction: 26, highway: false },
  parts() {
    const pot = (c, r = 0.27) => part().add(G.cyl(r, r * 0.92, r * 1.25, 12), c, [0, 0, 0]).add(G.ring(r, 0.025, 14), 0xf4f6f8, [0, r * 0.62, 0], [PI / 2, 0, 0]).add(G.box(r * 3, 0.05, 0.08), 0x2b2f34, [0, r * 0.3, 0]).add(G.cyl(r * 0.86, r * 0.86, 0.02, 12), 0x3a3f45, [0, r * 0.62, 0]);
    const lid = () => part().add(G.cyl(0.32, 0.34, 0.05, 14), 0xe8c23a, [0, 0, 0], [PI / 2, 0, 0], [1, 1, 1], { em: 0.1 }).add(G.ball(0.07, 6, 5), 0x2b2f34, [0, 0, 0.07]), spoon = () => part().add(G.cyl(0.02, 0.02, 0.5, 5), 0xa9713a, [0, 0, 0]).add(G.ball(0.08, 6, 5), 0xa9713a, [0, 0.28, 0], [0, 0, 0], [1, 1.3, 0.5]);
    const drum = part().add(G.cyl(0.52, 0.52, 0.5, 16), 0x2f7bd1, [0, 0, 0], [PI / 2, 0, 0]).add(G.cyl(0.47, 0.47, 0.52, 16), 0xf6f3ea, [0, 0, 0], [PI / 2, 0, 0], [1, 1, 1], { ao: 0.05 }).add(G.ring(0.52, 0.04, 20), 0xffd21a, [0, 0, 0.25]).add(G.ring(0.52, 0.04, 20), 0xffd21a, [0, 0, -0.25]);
    const broom = part().add(G.cyl(0.025, 0.025, 1.4, 6), 0xa9713a, [0, 0, 0]).add(G.box(0.34, 0.3, 0.1), 0xffc22e, [0, 0.8, 0]);
    const ban = part(true).sign(cell('band', (g, w, h) => words(g, w, h, '#fff6da', [['תזמורת', 50, '#1f4f86'], ['הסירים', 56, '#c0101a']], '#c0101a')), 2.7, 1.2, [0, 0, 0.02], [0, 0, 0], { em: 0.2, night: 0.6 }).sign(cell('band', (g, w, h) => words(g, w, h, '#fff6da', [['תזמורת', 50, '#1f4f86'], ['הסירים', 56, '#c0101a']], '#c0101a')), 2.7, 1.2, [0, 0, -0.02], [0, PI, 0], { em: 0.2, night: 0.6 }); for (const x of [-1.3, 1.3]) ban.add(G.cyl(0.03, 0.03, 2.6, 6), 0x8a5a34, [x, -0.6, 0]);
    const pots = [0xc9d0d6, 0xe8323c, 0xc9d0d6, 0x2fa35a, 0xd98a3a, 0xc9d0d6];
    return [ban, broom, drum, ...pots.map((c) => pot(c)), ...pots.map(() => spoon()), lid(), lid()];
  },
  start(S) {
    // צועדים על המדרכה לקראת השחקן: מנצח עם מטאטא, שני נושאי שלט, מתופף, ושישה ילדים עם סירים. בגשם הסירים על הראש
    const s = S.side, R = S.q.hw + 1.45, KID = [], add = (kind, seed, r, f, role) => { const a = S.actor({ kind, seed, x: 0, z: 0 }); a.o = [r, f]; a.role = role; KID.push(a); return a; }; let t = 0, f0 = 7, beat = 0;
    const lead = add('teen', 91, 0, -1.6, 'lead'), b1 = add('teen', 92, -0.75, 0, 'sign'), b2 = add('teen', 93, 0.75, 0, 'sign'), dr = add('teen', 95, 0, 1.5, 'drum'); for (let i = 0; i < 6; i++) add('kid', 101 + i * 7, i % 2 ? 0.5 : -0.5, 2.7 + Math.floor(i / 2) * 1.05, 'pot');
    const cy = add('kid', 180, 0, 6.0, 'lid'); const C = S.rel(s * R, 0);
    const put = () => { for (const a of KID) { const g = S.rel(s * R + a.o[0], f0 + a.o[1]); a.x = g.x; a.z = g.z; a.y = S.ground(g.x, g.z); a.gt = 1e9; a.yaw = S.yaw(PI); } }; put();
    return {
      at: () => C,
      step(dt) {
        t += dt; const go = f0 > -9; if (go) f0 -= dt * 1.05; const g = S.rel(s * R, f0 + 2.5); C.x = g.x; C.z = g.z; put(); const wet = S.rain();
        for (const a of KID) { a.amp = go ? 0.8 : 0.25; a.ph = t * 5.4; a.hop = a.role === 'pot' || a.role === 'lid' ? Math.abs(sin(t * 5.4)) * 0.05 : 0; a.pose = a.role === 'sign' ? POSE.CARRY : a.role === 'lead' ? POSE.UP : wet && a.role === 'pot' ? POSE.UP : a.role === 'lid' ? POSE.CART : POSE.ARRANGE; }
        const n = Math.floor(t * 1.72); if (n !== beat && S.near < 90) { beat = n; S.sfx(n % 4 === 3 ? 'plop' : 'clank', C, 0.35 + (n % 2) * 0.2); }
        if (S.once('see', S.near < 60)) S.say(wet ? 'band.rain' : 'band'); return false;
      },
      draw() {
        const wet = S.rain(), L = (a) => S.local(a), m = L(lead), k = sin(t * 5.4), b = L(b1), c = L(b2), d = L(dr); S.rig.set(1, m.x + 0.22, m.y + 1.95 + k * 0.12, m.z, 0.15, 0, k * 0.5); S.rig.set(0, (b.x + c.x) / 2, (b.y + c.y) / 2 + 2.75 + Math.abs(k) * 0.05, (b.z + c.z) / 2 + 0.3, 0, 0, k * 0.02, 1.35); S.rig.set(2, d.x, d.y + 1.05, d.z + 0.6, 0, 0, 0, 1.35);
        let i = 0; for (const a of KID) { if (a.role !== 'pot') continue; const p = L(a), h = a.look.h, on = sin(t * 10.8 + i) * 0.5; if (wet) { S.rig.set(3 + i, p.x, p.y + a.hop + h + 0.07, p.z, PI + 0.08, 0, 0.06 * k, 1.05); S.rig.set(9 + i, p.x + 0.3, p.y + h + 0.1 + on * 0.1, p.z + 0.05, 0, 0, -1.2 + on * 0.4); } else { S.rig.set(3 + i, p.x, p.y + a.hop + h * 0.56, p.z + 0.34, 0.25, 0, 0); S.rig.set(9 + i, p.x + 0.16, p.y + a.hop + h * 0.56 + 0.32 + on * 0.1, p.z + 0.34, 0.5, 0, 0.35 + on * 0.5); } i++; }
        const p = L(cy), g = 0.1 + Math.abs(sin(t * 5.4)) * 0.28; S.rig.set(15, p.x - g, p.y + 0.85, p.z + 0.36, 0, PI / 2, 0); S.rig.set(16, p.x + g, p.y + 0.85, p.z + 0.36, 0, -PI / 2, 0); S.rig.commit();
      },
    };
  },
};

export const SHOWS_A = [house, duck, washer, turtle, balloon, band];
