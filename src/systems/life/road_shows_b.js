// הפתעות הדרך, חלק ב (r8-road): שחמט מול חמור, נחיל עפיפונים, הרכב שלך מקרטון, השקית המהלכת של העסק שלך, הפסל שלך, ותופס העננים.
// החוזה — road_shows_a.js.
import * as THREE from 'three';
import { part, G, cell, words, string, recolor, PI, clampv } from './road_kit.js';
import { F, POSE, actorLook } from './cast.js';

const sin = Math.sin, cos = Math.cos;

/** אותו אדם, גדול פי k: רואים אותו מתוך רכב נוסע */
const big = (seed, kind, k) => { const L = actorLook(seed, { kind, plain: true }); L.h *= k; return L; };

// ---------- 7. שחמט מול חמור ----------
const FUR = 0x8f8a86, BELLY = 0xe9e2d6, WOOD = 0x9a6b3a;
const score = (a, b) => cell('chess', (g, w, h) => words(g, w, h, '#24563a', [[`חמור  ${a}`, 54, '#ffffff'], [`סבא  ${b}`, 54, '#ffe27a']], '#8a5a34'));
const chess = {
  id: 'chess', scale: 1.45, name: 'סבא משחק שחמט מול חמור', help: true, site: { from: 150, to: 226, side: 4.2, along: [-2.4, 0, 2.4], junction: 24, highway: false },
  prep(w) { score(3, Math.min(3, w.mem.help ? w.mem.wins || 1 : 0)); },
  parts() {
    const Tb = part(true).add(G.box(1.5, 0.1, 1.1), WOOD, [0, 0.98, 0]); for (const x of [-0.6, 0.6]) for (const z of [-0.4, 0.4]) Tb.add(G.box(0.09, 0.95, 0.09), WOOD, [x, 0.48, z]);
    for (let i = 0; i < 36; i++) Tb.add(G.box(0.15, 0.03, 0.15), (i + Math.floor(i / 6)) % 2 ? 0x2b2f34 : 0xffffff, [(i % 6 - 2.5) * 0.15, 1.05, (Math.floor(i / 6) - 2.5) * 0.15], [0, 0, 0], [1, 1, 1], { ao: 0.05 });
    for (const [x, z, c, h] of [[-2.5, 0.5, 1, 0.3], [-2.5, -1.5, 1, 0.24], [-1.5, 1.5, 1, 0.22], [-2.5, 2.5, 1, 0.26], [2.5, 0.5, 0, 0.3], [2.5, -0.5, 0, 0.24], [1.5, -2.5, 0, 0.2], [0.5, 1.5, 1, 0.22]]) Tb.add(G.cyl(0.035, 0.065, h, 8), c ? 0x2b2f34 : 0xf4e3bf, [x * 0.15, 1.06 + h / 2, z * 0.15]).add(G.ball(0.05, 7, 5), c ? 0x2b2f34 : 0xf4e3bf, [x * 0.15, 1.08 + h, z * 0.15]);
    for (const s of [-1, 1]) Tb.add(G.box(0.72, 0.08, 0.72), s > 0 ? 0xb8322a : 0x2f7bd1, [s * 1.45, 0.52, 0]).add(G.box(0.08, 0.8, 0.72), s > 0 ? 0xb8322a : 0x2f7bd1, [s * 1.82, 0.92, 0]).add(G.box(0.6, 0.5, 0.6), WOOD, [s * 1.45, 0.26, 0]);
    // החמור יושב על הכיסא (ימין מקומי), פונה אל השולחן (‎-x)
    const Dk = part(true); Dk.add(G.ball(0.46, 12, 9), FUR, [1.42, 0.98, 0], [0, 0, 0.12], [0.95, 1.1, 0.95]).add(G.ball(0.36, 12, 9), FUR, [1.32, 1.42, 0], [0, 0, 0.1], [0.9, 1.15, 0.92]).add(G.ball(0.3, 10, 7), BELLY, [1.14, 1.16, 0], [0, 0, 0.1], [0.62, 1.35, 0.8]);
    for (const z of [-0.26, 0.26]) Dk.add(G.cyl(0.11, 0.09, 0.72, 8), FUR, [1.02, 0.8, z], [0, 0, 1.35]).add(G.cyl(0.075, 0.09, 0.5, 8), FUR, [0.7, 0.58, z]).add(G.cyl(0.09, 0.1, 0.13, 8), 0x2b2f34, [0.7, 0.3, z]);
    Dk.add(G.cyl(0.085, 0.07, 0.7, 8), FUR, [0.98, 1.34, 0.24], [0, 0, 1.15]).add(G.cyl(0.08, 0.09, 0.12, 8), 0x2b2f34, [0.63, 1.2, 0.24], [0, 0, 1.15]).add(G.cyl(0.03, 0.02, 0.6, 6), FUR, [1.86, 0.7, 0.1], [0, 0, -0.5]).add(G.ball(0.08, 6, 5), 0x3a3532, [2.0, 0.42, 0.1]);
    const Hd = part(true); Hd.add(G.cyl(0.2, 0.27, 0.62, 10), FUR, [0.0, 0.18, 0], [0, 0, 0.35]).add(G.ball(0.26, 12, 9), FUR, [-0.18, 0.56, 0], [0, 0, 0.35], [1.35, 0.95, 0.9]).add(G.ball(0.19, 10, 8), BELLY, [-0.55, 0.43, 0], [0, 0, 0.35], [1.25, 0.95, 1]); for (const z of [-1, 1]) Hd.add(G.ball(0.03, 6, 4), 0x2b2f34, [-0.76, 0.42, z * 0.08]).add(G.ball(0.055, 8, 6), 0xffffff, [-0.3, 0.66, z * 0.2]).add(G.ball(0.034, 6, 5), 0x111111, [-0.33, 0.66, z * 0.235]).add(G.ring(0.1, 0.02, 14), 0x111111, [-0.32, 0.65, z * 0.235], [0, z * -0.3, 0]).add(G.ball(0.11, 8, 6), FUR, [0.0, 1.0, z * 0.2], [z * 0.25, 0, -0.12], [0.7, 2.9, 0.75]).add(G.ball(0.07, 7, 5), 0xe9b9a6, [-0.05, 1.0, z * 0.21], [z * 0.25, 0, -0.12], [0.6, 2.7, 0.75]); // אוזניים, משקפיים
    Hd.add(G.box(0.05, 0.03, 0.34), 0x111111, [-0.4, 0.66, 0]); for (let i = 0; i < 5; i++) Hd.add(G.ball(0.09, 6, 5), 0x3a3532, [0.02 + i * 0.05, 0.86 - i * 0.16, 0]);
    const Md = part(true).add(G.cyl(0.17, 0.17, 0.04, 16), 0xffc22e, [0, 0, 0], [0, 0, PI / 2], [1, 1, 1], { em: 0.2 }).add(G.box(0.03, 0.4, 0.09), 0x2f7bd1, [0.04, 0.32, 0.1], [0.3, 0, 0]).add(G.box(0.03, 0.4, 0.09), 0x2f7bd1, [0.04, 0.32, -0.1], [-0.3, 0, 0]);
    const Bd = part(true).sign(score(3, 0), 1.9, 0.95, [0, 1.55, 0.05], [-0.1, 0, 0], { em: 0.16, night: 0.7 }).add(G.box(2.0, 1.05, 0.06), WOOD, [0, 1.55, 0], [-0.1, 0, 0]); for (const x of [-0.7, 0.7]) Bd.add(G.box(0.08, 2.1, 0.08), WOOD, [x, 1.0, -0.12], [0.1, 0, 0]);
    return [Tb, Dk, Hd, Md, Bd];
  },
  start(S) {
    const q = S.q, s = S.side, R = q.hw + 2.7, C = S.rel(s * R, 0), again = S.mem.n > 0 && S.mem.help, st = S.halt(17); let t = 0, ph = 'play', tp = 0;
    const g = S.rel(s * R - 1.42 * S.K, 0), man = S.actor({ kind: 'old', seed: 44, x: g.x, z: g.z, plain: true, look: big(44, 'old', 1.4) }); const box = S.solid(C, 1.4, 2);
    return {
      at: () => C, st: () => ph, passed: () => ph === 'play' && S.ahead(C) < -18,
      step(dt) {
        t += dt; tp += dt; if (S.once('see', S.near < 62)) { S.say(again ? 'chess.again' : 'chess'); if (!again) S.tell('עצור ותעזור לסבא · אפשר גם להמשיך'); }
        if (ph === 'play' && st(C, dt)) { ph = 'help'; tp = 0; S.say('chess.help'); }
        if (ph === 'help' && tp > 4.5) { ph = 'won'; tp = 0; S.mem.wins = Math.min(3, (S.mem.wins || 0) + 1); score(3, S.mem.wins); S.sfx('ding', C); S.say('chess.thanks'); S.pay(50, 'סבא ניצח סיבוב'); }
        man.pose = ph === 'won' ? POSE.UP : POSE.SITTALK; man.gt = 1e9; const y = S.ground(C.x, C.z); man.y = ph === 'won' ? y : y + 0.56 * S.K - man.look.hip * (man.look.h / 1.75); man.yaw = ph === 'won' ? S.look(man, S.p) : S.yaw(PI / 2); if (ph === 'play') man.headYaw = sin(t * 0.5) > 0.5 ? 0.8 : 0;
        return tp > 16 && ph === 'won';
      },
      draw() {
        const l = S.local(C), nod = ph === 'won' ? 0.35 : Math.max(0, sin(t * 2.1)) * 0.14, y = l.y; S.rig.set(0, l.x, y, l.z); S.rig.set(1, l.x, y, l.z); S.rig.set(2, l.x + 1.26, y + 1.68, l.z, 0, sin(t * 0.6) * 0.25, nod); if (again || ph === 'won' && false) S.rig.set(3, l.x + 0.92, y + 1.3, l.z); else S.rig.hide(3); S.rig.set(4, l.x, y, l.z - 1.7);
      },
      dispose() { box(); },
    };
  },
};

// ---------- 8. נחיל עפיפונים ----------
const KC = [0xe8323c, 0xffd21a, 0x2f7bd1, 0x2fa35a, 0xff7d12, 0x8a4fc4];
const NIGHT = { ao: 0.12, em: 0.14, night: 0.62 };
const kites = {
  id: 'kites', name: 'נחיל עפיפונים מעל הכביש', when: (w) => !w.rain, site: { from: 160, to: 232, side: 2.8, along: [-6, -3, 0, 3, 6], junction: 22, highway: false },
  parts() {
    // הלוויתן: גוף, בטן, עיניים, זנב נפרד. שאר העפיפונים — מעוינים, דג וכוכב
    const Wh = part(true).add(G.ball(1, 16, 10), KC[2], [0, 0, 0], [0, 0, 0], [1.15, 1, 2.3], NIGHT).add(G.ball(0.98, 16, 10), 0xffffff, [0, -0.18, -0.12], [0, 0, 0], [1.05, 0.9, 2.15], NIGHT); for (const s of [-1, 1]) Wh.add(G.ball(0.24, 10, 8), 0xffffff, [s * 0.86, 0.22, -1.35], [0, 0, 0], [0.6, 1, 1], NIGHT).add(G.ball(0.13, 8, 6), 0x111111, [s * 0.98, 0.22, -1.42]).add(G.ball(0.5, 10, 6), KC[2], [s * 1.25, -0.25, -0.2], [0, 0, s * -0.5], [1.4, 0.2, 0.7], NIGHT);
    const Tl = part(true).add(G.cone(0.62, 1.7, 10), KC[2], [0, 0, 0.6], [PI / 2, 0, 0], [1, 1, 0.8], NIGHT); for (const s of [-1, 1]) Tl.add(G.ball(0.6, 10, 6), KC[2], [s * 0.6, 0, 1.5], [0, s * 0.5, 0], [1.2, 0.16, 0.6], NIGHT);
    const dia = (a, b) => { const T = part(), k = 1.25; T.add(G.flat([[0, 0.9 * k], [-0.68 * k, 0.15 * k], [0, 0.15 * k]]), a, undefined, undefined, undefined, NIGHT).add(G.flat([[0, 0.9 * k], [0, 0.15 * k], [0.68 * k, 0.15 * k]]), b, undefined, undefined, undefined, NIGHT).add(G.flat([[-0.68 * k, 0.15 * k], [0, -1.1 * k], [0, 0.15 * k]]), b, undefined, undefined, undefined, NIGHT).add(G.flat([[0, 0.15 * k], [0, -1.1 * k], [0.68 * k, 0.15 * k]]), a, undefined, undefined, undefined, NIGHT); return T; };
    const bow = (c) => part().add(G.flat([[-0.3, 0.17], [-0.3, -0.17], [0, 0]]), c, undefined, undefined, undefined, NIGHT).add(G.flat([[0.3, -0.17], [0.3, 0.17], [0, 0]]), c, undefined, undefined, undefined, NIGHT);
    const fish = part().add(G.flat([[1.5, 0], [0.9, 0.62], [0, 0.72], [-0.8, 0.3], [-0.8, -0.3], [0, -0.72], [0.9, -0.62]]), KC[4], undefined, undefined, undefined, NIGHT).add(G.flat([[-0.7, 0], [-1.6, 0.75], [-1.6, -0.75]]), KC[1], undefined, undefined, undefined, NIGHT).add(G.cyl(0.16, 0.16, 0.06, 10), 0xffffff, [0.92, 0.18, 0], [PI / 2, 0, 0], [1, 1, 1], NIGHT).add(G.cyl(0.08, 0.08, 0.08, 8), 0x111111, [0.96, 0.18, 0], [PI / 2, 0, 0]);
    return [Wh, Tl, dia(KC[0], KC[1]), dia(KC[3], KC[1]), dia(KC[5], KC[4]), dia(KC[0], 0xffffff), fish, ...Array.from({ length: 16 }, (_, i) => bow(KC[i % 6])), ...Array.from({ length: 6 }, () => string(0xf2ead8, 0.035))];
  },
  start(S) {
    const q = S.q, s = S.side, C = S.rel(0, 0), hold = []; let t = 0;
    const spots = [[0.9, 0, 'man'], [1.6, -3.4, 'kid'], [1.0, -5.6, 'kid'], [1.6, 3.2, 'kid'], [1.0, 5.4, 'teen'], [1.7, 1.4, 'kid']]; spots.forEach(([r, f, kind], i) => { const g = S.rel(s * (q.hw + r), f), a = S.actor({ kind, seed: 300 + i * 13, x: g.x, z: g.z }); a.pose = POSE.UP; hold.push(a); });
    const K = [[-1.2, 10.4, 0.5], [3.4, 8.2, -5.5], [-4.2, 9.2, -6.5], [4.6, 11.6, 3.5], [-4.6, 7.8, 4.5], [1.2, 13.4, -2.5]].map(([x, y, z], i) => ({ x: x * -s, y, z, a: i * 1.9 }));
    return {
      at: () => C,
      step(dt) { t += dt; for (const a of hold) { const w = S.look(a, S.p); a.yaw = S.near < 45 && a.look.kind === 'kid' ? w : S.yaw(-s * PI / 2); a.pose = S.near < 45 && a.look.kind === 'kid' ? POSE.WAVE : POSE.UP; a.hop = a.look.kind === 'kid' ? Math.max(0, sin(t * 5 + a.x)) * 0.1 : 0; } if (S.once('see', S.near < 70)) S.say(S.night() ? 'kites.night' : 'kites'); return false; },
      draw() {
        K.forEach((k, i) => {
          const x = k.x + sin(t * 0.7 + k.a) * 0.9, y = k.y + sin(t * 1.1 + k.a) * 0.55, z = k.z + cos(t * 0.6 + k.a) * 0.6, w = sin(t * 1.7 + k.a), h = S.local(hold[i]), hy = h.y + hold[i].look.h * 1.12; let bx = x, by = y, bz = z;
          if (!i) { const ry = s * 0.9 + sin(t * 0.5) * 0.25; S.rig.set(0, x, y, z, 0.12 + sin(t * 1.1) * 0.1, ry, w * 0.1, 1.35); S.rig.set(1, x + sin(ry) * 2.7, y - 0.25, z + cos(ry) * 2.7, 0.1 + w * 0.32, ry, 0, 1.35); by -= 1.2; }
          else S.rig.set(1 + i, x, y, z, -0.35, w * 0.3, (i === 5 ? 0 : -s * 0.25) + w * 0.16, i === 5 ? 1.45 : 1.35);
          if (i && i < 5) for (let b = 0; b < 4; b++) { const u = b + 1; S.rig.set(7 + (i - 1) * 4 + b, x + sin(t * 2.6 - u * 0.8 + k.a) * 0.26 * u + s * u * 0.18, y - 1.3 - u * 0.62, z + 0.35 + u * 0.12, 0, sin(t * 2 + u), sin(t * 3 - u) * 0.5, 1.1); }
          S.rig.line(23 + i, [h.x, hy, h.z], [bx, by, bz]);
        }); S.rig.commit();
      },
    };
  },
};

// ---------- 9. הרכב שלך, מקרטון ----------
const carton = {
  id: 'carton', scale: 1.25, name: 'ילדים בנו את הרכב שלך מקרטון', when: (w) => !!w.car && !w.rain, site: { from: 150, to: 226, side: 2.8, along: [-7, -4, -1, 2, 5, 8], junction: 24, highway: false },
  prep(w) { if (w.car) recolor('carton', w.car); },
  parts() {
    const B = part(true), c = 'carton', K = 0xc79a5e, k = { ao: 0.3, em: 0.06 };
    for (const s of [-1, 1]) B.add(G.box(0.05, 0.6, 3.3), c, [s * 0.72, 0.86, 0], undefined, undefined, k).add(G.box(0.05, 0.5, 0.12), K, [s * 0.67, 1.35, -0.62], [0.3, 0, 0]).add(G.box(0.05, 0.5, 0.12), K, [s * 0.67, 1.35, 1.0], [-0.2, 0, 0]);
    B.add(G.box(1.48, 0.6, 0.05), c, [0, 0.86, -1.65], undefined, undefined, k).add(G.box(1.48, 0.6, 0.05), c, [0, 0.86, 1.65], undefined, undefined, k).add(G.box(1.48, 0.05, 0.9), c, [0, 1.16, -1.2], [0.06, 0, 0], undefined, k).add(G.box(1.48, 0.05, 0.6), c, [0, 1.16, 1.36], undefined, undefined, k).add(G.box(1.44, 0.05, 1.6), c, [0, 1.62, 0.2], undefined, undefined, k);
    for (const s of [-1, 1]) { for (const z of [-1.05, 1.05]) B.add(G.cyl(0.33, 0.33, 0.07, 18), 0x2b2f34, [s * 0.78, 0.56, z], [0, 0, PI / 2]).add(G.cyl(0.16, 0.16, 0.09, 12), 0xf4f6f8, [s * 0.78, 0.56, z], [0, 0, PI / 2]); B.add(G.cyl(0.17, 0.17, 0.05, 14), 0xffe27a, [s * 0.46, 0.9, -1.69], [PI / 2, 0, 0], undefined, { em: 0.4, night: 1.2 }).add(G.box(0.3, 0.16, 0.05), 0xe8323c, [s * 0.5, 0.94, 1.69], undefined, undefined, { em: 0.25, night: 1 }); }
    for (const [x, z, r] of [[0.75, -0.4, 0.4], [-0.75, 0.5, -0.3], [0.2, 1.69, 0.2]]) B.add(G.box(x > 0.7 || x < -0.7 ? 0.04 : 0.4, 0.1, x > 0.7 || x < -0.7 ? 0.5 : 0.04), 0xe9d9b0, [x, 1.0, z], [x > 0.7 || x < -0.7 ? r : 0, 0, x > 0.7 || x < -0.7 ? 0 : r]); // סרט הדבקה
    const id = cell('carton', (g, w, h) => words(g, w, h, '#f4e3bf', [['טורבו', 62, '#c0101a'], ['כמו שלך!', 44, '#14306b']], '#8a5a34'));
    B.sign(id, 1.2, 0.6, [0, 2.0, 1.02], [0, 0, 0], { em: 0.2, night: 0.6 }).add(G.box(1.26, 0.66, 0.04), K, [0, 2.0, 0.99]).sign(id, 0.96, 0.48, [0.755, 0.9, 0], [0, PI / 2, 0], { em: 0.15 }).sign(id, 0.96, 0.48, [-0.755, 0.9, 0], [0, -PI / 2, 0], { em: 0.15 });
    const steer = part(true).add(G.ring(0.2, 0.03, 14), 0x2b2f34, [0, 0, 0]).add(G.box(0.36, 0.04, 0.04), 0x2b2f34);
    return [B, steer];
  },
  start(S) {
    const s = S.side, R = S.q.hw + 1.35, C = S.rel(s * R, -6), kids = []; let t = 0, f = -6, v = 1.9;
    [['kid', -0.32, 0.75], ['kid', 0.32, 0.75], ['kid', -0.32, -0.45], ['kid', 0.32, -0.45]].forEach(([kind, r, z], i) => { const a = S.actor({ look: big(410 + i * 11, kind, 1.2), x: C.x, z: C.z }); a.o = [r * S.K, z * S.K]; kids.push(a); }); const run = S.actor({ kind: 'kid', seed: 470, x: C.x, z: C.z }); run.o = [0, -3.6]; kids.push(run);
    const put = () => { const g = S.rel(s * R, f); C.x = g.x; C.z = g.z; for (const a of kids) { const m = S.rel(s * R + a.o[0], f + a.o[1]); a.x = m.x; a.z = m.z; a.y = S.ground(m.x, m.z); a.gt = 1e9; a.yaw = S.yaw(0); a.amp = v > 0.2 ? 1 : 0; a.ph = t * 9 + a.o[0] * 4; } }; put();
    return {
      at: () => C,
      step(dt) { t += dt; if (f > 7.5) v = Math.max(0, v - dt * 2); f += v * dt; put(); kids[4].pose = POSE.UP; for (let i = 0; i < 4; i++) { kids[i].pose = POSE.CART; if (S.near < 34 && i !== 1) { kids[i].pose = POSE.WAVE; kids[i].headYaw = clampv(-s * 0.9, -1, 1); } } if (S.once('see', S.near < 55)) { S.say('carton'); S.sfx('horn', C, 0.3); } return false; },
      draw() { const l = S.local(C), k = v > 0.2 ? Math.abs(sin(t * 9)) * 0.05 : 0; S.rig.set(0, l.x, l.y + k, l.z, 0, 0, sin(t * 4.5) * 0.03, 1.12); S.rig.set(1, l.x - 0.3, l.y + 1.28 + k, l.z - 0.86, -0.6, 0, sin(t * 3) * 0.5); },
    };
  },
};

// ---------- 10. השקית המהלכת של העסק שלך ----------
const mascot = {
  id: 'mascot', scale: 1.5, name: 'השקית המהלכת של העסק שלך', when: (w) => !!w.biz, site: { from: 150, to: 226, side: 2.8, along: [-4, -1, 2, 5], junction: 24, highway: false },
  prep(w) { const b = w.biz; if (!b) return; recolor('biz', b.colors.deep); recolor('biz2', b.colors.accent); cell('mascot', (g, W, H) => { const L = b.name.split(' '), two = L.length > 1; words(g, W, H, b.colors.deep, two ? [[L.slice(0, Math.ceil(L.length / 2)).join(' '), 50, '#ffffff'], [L.slice(Math.ceil(L.length / 2)).join(' '), 50, b.colors.accent]] : [[b.name, 70, '#ffffff']]); }); },
  parts() {
    const B = part(true), o = { ao: 0.3, em: 0.05, night: 0.18 }, id = cell('mascot', (g, w, h) => words(g, w, h, '#14306b', [['טורבו', 60, '#fff']]));
    B.add(G.box(1.5, 1.75, 0.86), 'biz', [0, 1.45, 0], undefined, undefined, o).add(G.box(1.52, 0.14, 0.88), 'biz2', [0, 2.28, 0], undefined, undefined, o).add(G.box(1.52, 0.1, 0.88), 'biz2', [0, 0.62, 0], undefined, undefined, o);
    for (const z of [-1, 1]) {
      B.add(new THREE.TorusGeometry(0.34, 0.045, 6, 12, PI), 0xf2ead8, [0, 2.32, z * 0.36]); // ידיות השקית
      for (const s of [-1, 1]) B.add(G.ball(0.21, 12, 9), 0xffffff, [s * 0.32, 1.98, z * 0.42], undefined, [1, 1.15, 0.5], { ao: 0.1, em: 0.15, night: 0.4 }).add(G.ball(0.11, 9, 7), 0x111111, [s * 0.32 + 0.04, 1.96, z * 0.52], undefined, [1, 1.1, 0.5]);
      B.add(new THREE.TorusGeometry(0.24, 0.045, 6, 12, PI), 0xffffff, [0, 1.74, z * 0.44], [0, 0, PI], undefined, { em: 0.2 }).sign(id, 1.4, 0.7, [0, 1.1, z * 0.445], [0, z > 0 ? 0 : PI, 0], { em: 0.2, night: 0.8 });
    }
    for (const [x, c, h] of [[-0.45, 0xd99a4e, 0.75], [-0.1, 0x2fa35a, 0.55], [0.4, 0xe8323c, 0.45]]) B.add(G.cyl(0.1, 0.1, h, 8), c, [x, 2.32 + h / 2, 0]).add(G.ball(0.11, 8, 6), c, [x, 2.32 + h, 0]);
    const arm = () => part(true).add(G.cyl(0.075, 0.075, 0.8, 8), 0xf2ead8, [0, 0.4, 0]).add(G.ball(0.19, 10, 8), 0xffffff, [0, 0.88, 0], undefined, [1, 1.1, 0.8]);
    return [B, arm(), arm()];
  },
  start(S) {
    const s = S.side, R = S.q.hw + 1.7, C = S.rel(s * R, 0), P = S.actor({ look: big(611, 'teen', 1.5), x: C.x, z: C.z }), L = [0, 1, 2].map((i) => S.actor({ kind: i === 1 ? 'kid' : 'man', seed: 640 + i * 9, x: C.x, z: C.z })); let t = 0;
    return {
      at: () => C, passed: () => S.ahead(C) < -6,
      step(dt) {
        t += dt; const g = S.rel(s * R, Math.sin(t * 0.6) * 0.9); C.x = P.x = g.x; C.z = P.z = g.z; P.y = S.ground(g.x, g.z); P.gt = 1e9; P.amp = 0.6; P.ph = t * 6; P.yaw = S.yaw(PI); P.hop = Math.abs(sin(t * 6)) * 0.08;
        L.forEach((a, i) => { const m = S.rel(s * R + (i % 2 ? 0.4 : -0.2), 2.9 + i * 1.1 + sin(t * 0.6) * 0.9); a.x = m.x; a.z = m.z; a.y = S.ground(m.x, m.z); a.gt = 1e9; a.yaw = S.yaw(PI); a.amp = 0.5; a.ph = t * 6 + i; a.pose = i === 1 ? POSE.UP : POSE.TALK; });
        if (S.once('see', S.near < 55)) S.say('mascot', { biz: S.world.biz.name }); if (S.ahead(C) < 0 && S.near < 30 && S.once('pay')) S.pay(30, `לקוחות חדשים ב${S.world.biz.name}`, true); return false;
      },
      draw() { const l = S.local(P), w = sin(t * 6), y = l.y + P.hop / S.K; S.rig.set(0, l.x, y, l.z, 0, sin(t * 1.2) * 0.35, w * 0.07); S.rig.set(1, l.x - 0.74, y + 1.5, l.z, 0, 0, 0.6 + sin(t * 7) * 0.45); S.rig.set(2, l.x + 0.74, y + 1.5, l.z, 0, 0, -0.9 + sin(t * 5 + 1) * 0.35); },
    };
  },
};

// ---------- 11. הפסל שלך ----------
const GOLD = [0.86, 0.55, 0.1];
const statue = {
  id: 'statue', scale: 1.5, name: 'מסירים את הלוט מהפסל שלך', when: (w) => w.done('m07'), site: { from: 150, to: 226, side: 3.8, along: [-3, 0, 3], junction: 24, highway: false },
  prep(w) { const T = w.done('m30') ? 'לאלוף טורבו סיטי' : w.done('m22') ? 'לנהג של ליל הסערה' : 'לנהג שהציל אמבולנס'; cell('statue', (g, W, H) => words(g, W, H, '#5a3a1a', [['יוסף', 66, '#ffe27a'], [T, 40, '#ffffff']], '#e0b050')); },
  parts() {
    const P = part(true).add(G.box(1.9, 0.25, 1.9), 0xd9d4c8, [0, 0.12, 0]).add(G.box(1.5, 1.3, 1.5), 0xf4f1e8, [0, 0.85, 0]).add(G.box(1.7, 0.16, 1.7), 0xd9d4c8, [0, 1.55, 0]), id = cell('statue', (g, w, h) => words(g, w, h, '#5a3a1a', [['יוסף', 66, '#ffe27a']]));
    P.sign(id, 1.4, 0.7, [0, 0.9, 0.765], undefined, { em: 0.25, night: 0.9 }).sign(id, 1.4, 0.7, [0.765, 0.9, 0], [0, PI / 2, 0], { em: 0.25, night: 0.9 }).sign(id, 1.4, 0.7, [-0.765, 0.9, 0], [0, -PI / 2, 0], { em: 0.25, night: 0.9 }); for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) P.add(G.cyl(0.05, 0.07, 0.8, 8), 0xe0b050, [x, 0.4, z]).add(G.ball(0.09, 8, 6), 0xe0b050, [x, 0.84, z]);
    const W = part(true).add(G.ring(0.42, 0.07, 18), 0xe0a030, [0, 0, 0], undefined, undefined, { em: 0.15 }).add(G.box(0.8, 0.08, 0.06), 0xe0a030).add(G.box(0.08, 0.42, 0.06), 0xe0a030, [0, -0.2, 0]);
    const cloth = part(true).add(new THREE.LatheGeometry([[0.02, 2.5], [0.5, 2.32], [0.72, 1.6], [0.86, 0.8], [1.12, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 14), 0xe83a48, undefined, undefined, undefined, { ao: 0.25, em: 0.12 }); const heap = part(true).add(G.ball(0.7, 12, 7), 0xc62f3c, [0, 0.12, 0], undefined, [1.2, 0.35, 0.8], { ao: 0.6 });
    const nose = part(true).add(G.cone(0.085, 0.22, 8), 0xffc04a, [0, 0, 0], undefined, undefined, { em: 0.2 });
    return [P, W, cloth, heap, nose];
  },
  start(S) {
    const s = S.side, R = S.q.hw + 2.4, C = S.rel(s * R, 0), y0 = S.ground(C.x, C.z), L = actorLook(77, { kind: 'man', plain: true }); // הפסל: דמות אחת, כולה זהב
    L.flags = F.KIPPAH | F.JACKET; for (const k of ['iShirt', 'iPants', 'iCoat', 'iAcc', 'iSkin']) if (L.at[k]) { L.at[k][0] = GOLD[0]; L.at[k][1] = GOLD[1]; L.at[k][2] = GOLD[2]; } L.at.iAcc[3] = L.flags; L.h = 2.35 * S.K;
    const st = S.actor({ look: L, x: C.x, z: C.z, y: y0 - 60 }), g1 = S.rel(s * R + 2.3, 0.6), g2 = S.rel(s * R - 2.0, 1.9), art = S.actor({ kind: 'man', role: 'keeper', seed: 81, x: g1.x, z: g1.z }), crowd = [[-1.9, -2.6, 'kid'], [2.4, -2.0, 'teen'], [1.2, -2.9, 'old']].map(([r, f, kind], i) => { const g = S.rel(s * R + r, f); return S.actor({ kind, seed: 700 + i * 5, x: g.x, z: g.z }); }), kid = S.actor({ kind: 'kid', seed: 733, x: g2.x, z: g2.z }), box = S.solid(C, 1.2, 2.7);
    let t = 0, ph = 'cover', tp = 0, fall = 0;
    return {
      at: () => C,
      step(dt) {
        t += dt; tp += dt; const ex = ph !== 'cover'; if (ph === 'cover' && S.near < 62) { ph = 'pull'; tp = 0; S.sfx('whoosh', C); S.say('statue'); } if (ph === 'pull' && tp > 1.1) { ph = 'show'; tp = 0; S.sfx('cheer', C, 0.7); }
        if (ph === 'show' && tp > 1.6 && S.near < 45) { ph = 'nose'; tp = 0; S.sfx('pop', C); } if (ph === 'nose' && tp > 0.7 && S.once('oops')) { S.sfx('clank', C, 0.5); S.say('statue.nose'); }
        art.pose = ph === 'pull' ? POSE.PUSH : ph === 'nose' ? POSE.UP : POSE.POINT ?? POSE.WAVE; for (const a of [...crowd, kid]) { a.pose = ph === 'show' || (ph === 'nose' && a !== kid) ? POSE.UP : 0; a.yaw = ph === 'show' || !ex ? S.look(a, C) : S.look(a, S.p); a.hop = ph === 'show' ? Math.abs(sin(t * 7 + a.x)) * 0.12 : 0; } art.yaw = S.look(art, C); fall = tp; return false;
      },
      draw() {
        const l = S.local(C), Y = l.y + 1.63, up = ph === 'pull' ? tp / 1.1 : ph === 'cover' ? 0 : 1; S.rig.set(0, l.x, l.y, l.z); st.gt = 1e9; st.y = up > 0.15 ? S.y0 + Y * S.K : S.y0 - 60; st.yaw = S.yaw(PI); st.pose = POSE.CART;
        if (up > 0.15) S.rig.set(1, l.x, Y + 1.42, l.z + 0.62, -0.2, 0, sin(t * 0.8) * 0.1); else S.rig.hide(1); if (up < 1) S.rig.set(2, l.x + s * 0 + up * 1.4, Y - up * 1.3, l.z, 0, 0, -up * 1.2, 1.12, 1.05 * (1 - up * 0.5), 1.12); else S.rig.hide(2); if (up >= 1) S.rig.set(3, l.x + 1.5, l.y, l.z + 0.9); else S.rig.hide(3);
        const n = ph === 'nose' ? fall : 0, ny = Math.max(l.y + 0.1, Y + 2.09 + n * 1.2 - 4.9 * n * n); if (up > 0.3) S.rig.set(4, l.x, ny, l.z + 0.2 + Math.min(1.5, n * 1.5), PI / 2 + n * 5 * (ny > l.y + 0.11 ? 1 : 0), 0, 0, n ? 1.7 : 1.1); else S.rig.hide(4);
      },
      dispose() { box(); },
    };
  },
};

// ---------- 12. תופס העננים ----------
const clouds = {
  id: 'clouds', name: 'איש על סולם תופס עננים', site: { from: 150, to: 226, side: 3.2, along: [-3, 0, 3], junction: 24, highway: false },
  parts() {
    const T = part(true), H = 7.4; for (const s of [-1, 1]) T.add(G.box(0.12, H, 0.12), 0xffc22e, [s * 0.42, H / 2, 0], undefined, undefined, { ao: 0.3, em: 0.08 }).add(G.box(0.1, H * 0.98, 0.1), 0xd9891a, [s * 0.42, H / 2, -1.0], [-0.26, 0, 0]); for (let i = 0; i < 17; i++) T.add(G.box(0.8, 0.07, 0.14), 0xe8b020, [0, 0.35 + i * 0.42, 0]);
    T.add(G.box(1.1, 0.09, 0.8), 0xa9713a, [0, H, -0.1]); const id = cell('clouds', (g, w, h) => words(g, w, h, '#2f7bd1', [['עננים', 60, '#ffffff'], ['טריים', 54, '#ffe27a']], '#ffffff')); T.add(G.box(2.3, 1.2, 0.05), 0xffffff, [0, 2.75, 0.1]).sign(id, 2.2, 1.1, [0, 2.75, 0.14], undefined, { em: 0.25, night: 0.8 });
    const cl = (c, o) => { const C = part(); for (const [x, y, z, r] of [[0, 0, 0, 0.62], [0.6, -0.1, 0.05, 0.46], [-0.62, -0.08, 0, 0.5], [0.25, 0.32, 0, 0.46], [-0.28, 0.26, 0.05, 0.4], [1.0, -0.2, 0, 0.27], [-1.0, -0.2, 0, 0.3]]) C.add(G.ball(r, 9, 7), c, [x, y, z], undefined, undefined, o); return C; }, day = { ao: 0.3, em: 0.3, night: 0.55 };
    const net = part(true).add(G.cyl(0.035, 0.035, 1.9, 6), 0x8a5a34, [0, 0.95, 0]).add(G.ring(0.5, 0.045, 16), 0xe8323c, [0, 2.3, 0]).add(G.cone(0.47, 1.0, 10), 0xf6f3ea, [0, 2.3, -0.5], [-PI / 2, 0, 0], undefined, { ao: 0.2 });
    return [T, net, cl(0xffffff, day), cl(0xffffff, day), cl(0xffd9e6, day), cl(0xdcefff, day), string(0xe8323c, 0.05), string(0xe8323c, 0.05), string(0xe8323c, 0.05)];
  },
  start(S) {
    const s = S.side, C = S.rel(s * (S.q.hw + 1.25), 0), y0 = S.ground(C.x, C.z), man = S.actor({ kind: 'man', role: 'driver', seed: 821, x: C.x, z: C.z }), kids = [[-1.9, 0.9], [2.0, 0.6], [1.3, 1.9]].map(([r, f], i) => { const g = S.rel(s * (S.q.hw + 1.25) + r * (s > 0 ? 1 : -1) * (i ? 1 : 0.55), -f); return S.actor({ kind: i === 1 ? 'teen' : 'kid', seed: 833 + i * 7, x: g.x, z: g.z }); }), box = S.solid(C, 0.6, 3); let t = 0;
    return {
      at: () => C,
      step(dt) { t += dt; man.gt = 1e9; man.x = C.x; man.z = C.z; man.y = y0 + 7.45; man.pose = POSE.UP; man.yaw = S.yaw(PI + sin(t * 1.5) * 0.5); kids.forEach((a, i) => { a.pose = S.near < 40 && i === 0 ? POSE.WAVE : POSE.UP; a.yaw = S.look(a, S.near < 40 ? S.p : C); a.hop = Math.max(0, sin(t * 5 + i * 2)) * 0.12; }); if (S.once('see', S.near < 60)) S.say(S.rain() ? 'clouds.rain' : 'clouds'); return false; },
      draw() {
        const l = S.local(C), Y = l.y, w = sin(t * 1.5); S.rig.set(0, l.x, Y, l.z, 0, 0, sin(t * 1.1) * 0.012); S.rig.set(1, l.x - s * 0.35, Y + 8.5, l.z + 0.1, 0.1, 0, s * (0.75 + w * 0.4));
        S.rig.set(2, l.x - s * (2.9 + w * 0.6), Y + 9.6 + sin(t * 0.9) * 0.35, l.z + 0.4, 0, 0, 0, 1.9); // זה שמנסים לתפוס
        kids.forEach((a, i) => { const h = S.local(a), hy = h.y + a.look.h * 1.12, x = h.x + sin(t * 0.8 + i * 2) * 0.4 + (i ? 0.7 : -0.9), y = h.y + 3.7 + i * 0.85 + sin(t * 1.2 + i) * 0.2; S.rig.set(3 + i, x, y, h.z, 0, 0, sin(t + i) * 0.06, 0.95); S.rig.line(6 + i, [h.x, hy, h.z], [x, y - 0.4, h.z]); }); S.rig.commit();
      },
      dispose() { box(); },
    };
  },
};

export const SHOWS_B = [chess, kites, carton, mascot, statue, clouds];
