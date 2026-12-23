// "בנק המפרץ": אולם שיש — שלושה אשנבים עם זכוכית במסגרת זהב, דלת כספת עגולה ענקית, כספומטים, עמודים, שטיח כחול ונברשת.
import { text, rr } from '../labels.js';
import { ring, drum, ropes, wash } from './shapes_r1.js';
import { safe, folio } from './shapes_stock.js';

export default {
  id: 'bank', W: 10, D: 10, H: 3.8,
  floor: ['#cfc4b0', 9, 12], wall: '#e4dac6', wallK: 7, back: '#d8cdb8', backK: 7, wains: { h: 1.0, c: '#1c3f74', k: 7 }, ceil: '#efe9dc', trim: '#b08a3c', frame: '#8a6a2c',
  views: [{ name: '', x: 0, z: 2.5, yaw: Math.PI, pitch: -0.02 }, { name: 'b', x: -0.2, z: 5.2, yaw: Math.PI * 1.2, pitch: 0 }, { name: 'c', x: 0.4, z: 5.4, yaw: Math.PI * 0.6, pitch: -0.02 }],
  build(K, o) {
    const { S, geo, labels } = K, W = K.W, D = K.D, H = K.H, gold = '#d3a548', navy = '#153765', marble = '#efe8d9', steel = '#d3dbe1', G = S.metal;
    K.label('bank_num', 192, 64, (g, w, h) => { for (let i = 0; i < 3; i++) { g.fillStyle = '#123a78'; g.fillRect(i * 64, 0, 64, h); text(g, String(3 - i), i * 64 + 32, 35, 60, 54, '#ffe08a', 'center', 900); } });
    K.label('bank_atm', 128, 160, (g, w, h) => { g.fillStyle = '#0d2c5e'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f6fd0'; g.fillRect(0, 44, w, 116); text(g, 'כספומט', w / 2, 24, w - 14, 34, '#ffe08a', 'center', 900); ['משיכה', 'הפקדה', 'יתרה'].forEach((t, i) => { g.fillStyle = '#ffffff'; rr(g, 12, 54 + i * 34, w - 24, 27, 6); g.fill(); text(g, t, w / 2, 69 + i * 34, w - 34, 21, '#0d2c5e', 'center', 800); }); });
    // ---- כספת: דלת פלדה עגולה בתוך מסגרת (שמאל המסך) ----
    const vx = W / 2 - 1.75;
    K.back(vx, () => {
      const y = 1.42, R = 1.12, z0 = -0.34; geo.box(-1.6, 0, z0, 1.6, 2.95, 0, '#8a96a0', S.metal); geo.box(-1.66, 2.95, z0 - 0.06, 1.66, 3.1, 0, gold, G); for (const s of [-1, 1]) geo.box(s * 1.6 - 0.07, 0, z0 - 0.05, s * 1.6 + 0.07, 2.95, 0, gold, G);
      drum(K, 0, y, z0, R + 0.13, 0.06, '#2a3036', S.metal, { seg: 20 }); drum(K, 0, y, z0 - 0.04, R, 0.16, steel, S.chrome, { seg: 20, side: '#7d8891' }); drum(K, 0, y, z0 - 0.2, R * 0.78, 0.05, '#7f8b95', S.metal, { seg: 20, side: '#5d6872' }); drum(K, 0, y, z0 - 0.25, R * 0.52, 0.05, '#cdd5db', S.chrome, { seg: 20, side: '#6d7882' });
      for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2; drum(K, Math.cos(a) * R * 0.89, y + Math.sin(a) * R * 0.89, z0 - 0.18, 0.062, 0.07, gold, G, { seg: 4 }); }
      const wz = z0 - 0.44; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; geo.rod([0, y, wz + 0.04], [Math.cos(a) * 0.5, y + Math.sin(a) * 0.5, wz], 0.03, gold, G, { seg: 4 }); geo.ball(Math.cos(a) * 0.53, y + Math.sin(a) * 0.53, wz, 0.055, gold, G, { seg: 6, rings: 4 }); } ring(K, 0, y, wz, 0.38, 0.032, gold, G, { seg: 14, tube: 4 }); drum(K, 0, y, z0 - 0.3, 0.11, 0.2, gold, G, { seg: 10 });
      for (const h of [0.72, 2.1]) geo.box(1.0, h - 0.16, z0 - 0.2, 1.48, h + 0.16, z0, '#7d8891', S.metal); // צירים
      K.solid(-1.65, z0 - 0.4, 1.65, 0.05, 3); K.led(-1.5, 2.9, z0 - 0.05, 1.5, '#ffe2b0', 1); K.light(0, -0.9, 1.4, 1.35, [1, 0.9, 0.7], 1.6, 0.4);
    });
    ropes(K, [[vx - 1.35, D - 1.75], [vx, D - 1.95], [vx + 1.35, D - 1.75]], gold, '#1c4a94', S.metal);
    // ---- האשנבים ----
    const x0 = -W / 2 + 0.35, x1 = vx - 2.05, tw = x1 - x0, tc = (x0 + x1) / 2, tz = D - 2.35;
    K.at(tc, tz, 0, () => {
      K.counter(tw, { c: marble, k: S.marble, h: 1.06, top: navy, topK: S.gloss, till: 0, led: '#ffd98a', worker: 0 });
      for (let i = 0; i < 3; i++) { const w = tw / 3, x = -tw / 2 + w * (i + 0.5); geo.box(x - w * 0.36, 0.2, -0.362, x + w * 0.36, 0.86, -0.35, navy, S.gloss); geo.box(x - w * 0.36, 0.84, -0.37, x + w * 0.36, 0.88, -0.35, gold, G); geo.box(x - w * 0.36, 0.18, -0.37, x + w * 0.36, 0.22, -0.35, gold, G);
        // זכוכית עם פתח בתחתית ומספר מעל
        K.glass.box(x - w / 2 + 0.07, 1.34, -0.165, x + w / 2 - 0.07, 2.26, -0.155, '#ffffff'); geo.box(x - w / 2 + 0.07, 1.32, -0.18, x + w / 2 - 0.07, 1.36, -0.14, gold, G); geo.box(x - 0.2, 1.1, -0.38, x + 0.2, 1.125, -0.12, gold, G);
        const u = labels.uv('bank_num'), a = u[0] + (u[2] - u[0]) * i / 3 + 0.001, b = u[0] + (u[2] - u[0]) * (i + 1) / 3 - 0.001; geo.box(x - 0.24, 2.4, -0.42, x + 0.24, 2.88, -0.2, gold, G); K.panel(x, 2.43, -0.43, 0.42, 0.42, '#ffffff', S.sign, { uv: [a, u[1], b, u[3]], e: 220 });
        K.led(x - w * 0.4, 2.3, -0.2, x + w * 0.4, '#ffe2b0', 0.8); K.light(x, -0.8, 1.0, 0.75, [1, 0.85, 0.58], 0.6, 0.1);
        K.person(x, 0.72, { kind: 'worker', act: 'serve' });
      }
      for (let i = 0; i <= 3; i++) { const x = -tw / 2 + tw * i / 3; geo.box(x - 0.07, 1.08, -0.24, x + 0.07, 2.32, -0.06, gold, G); }
      geo.box(-tw / 2 - 0.1, 2.32, -0.34, tw / 2 + 0.1, 2.94, 0.05, navy, S.gloss); geo.box(-tw / 2 - 0.14, 2.94, -0.4, tw / 2 + 0.14, 3.04, 0.1, gold, G); geo.box(-tw / 2 - 0.12, 2.28, -0.37, tw / 2 + 0.12, 2.34, 0.07, gold, G);
    });
    K.back(tc, () => K.shelf(tw - 0.6, ['files', 'files', 'files', 'files', 'files'], { h: 2.3, n: 5, d: 0.36, c: '#7a5230', led: '#ffe2b0' }));
    // מחיצה בין האשנבים לכספת, ושם הבנק על הקיר
    geo.box(x1 + 0.05, 0, tz - 0.3, x1 + 0.2, 2.94, D, marble, S.marble); geo.box(x1 + 0.03, 2.94, tz - 0.34, x1 + 0.22, 3.04, D, gold, G); K.solid(x1 + 0.05, tz - 0.3, x1 + 0.2, D, 2.9);
    { const lh = Math.min(0.62, H - 3.14), q = labels.ratio(o.logo); K.at(tc, tz, 0, () => { const y = 3.09; geo.box(-lh * q / 2 - 0.08, y - 0.03, -0.3, lh * q / 2 + 0.08, y + lh + 0.03, -0.2, gold, G); K.sign(o.logo, 0, y, -0.31, lh * q, lh, 0.8); }); }
    // ---- עמודי קיר מצופים שיש עם כותרת זהב; ביניהם כספומטים (‎+x — שמאל המסך) וכיסאות המתנה (‎-x) ----
    const cols = Math.max(2, Math.min(3, Math.round((D - 4.2) / 2.3))), cz = (i) => 1.75 + i * (D - 4.4) / cols;
    for (let i = 0; i <= cols; i++) for (const s of [-1, 1]) (s < 0 ? K.right : K.left).call(K, cz(i), () => { geo.box(-0.2, 0, -0.2, 0.2, H, 0, marble, S.marble); geo.box(-0.25, 0, -0.26, 0.25, 0.22, 0, navy, S.marble); geo.box(-0.26, H - 0.42, -0.27, 0.26, H - 0.28, 0, gold, G); geo.box(-0.24, 0.22, -0.24, 0.24, 0.27, 0, gold, G); geo.ball(0, 2.2, -0.3, 0.11, '#ffe6bd', S.lamp, { seg: 6, rings: 4 }); geo.cyl(0, 2.04, -0.3, 0.05, 0.08, gold, G, { r2: 0.1, seg: 7 }); K.light(0, -0.45, 0.95, 0.65, [1, 0.8, 0.5]); K.solid(-0.22, -0.24, 0.22, 0.05, 3); }, 0.02);
    for (let i = 0; i < cols; i++) { const z = (cz(i) + cz(i + 1)) / 2;
      if (i < 2) K.right(z, () => { for (const x of [-0.46, 0.46]) { geo.box(x - 0.41, 0, -0.52, x + 0.41, 2.12, 0, navy, S.gloss, { skip: 'k' }); geo.box(x - 0.41, 2.12, -0.56, x + 0.41, 2.2, 0, gold, G); K.sign('bank_atm', x, 1.2, -0.527, 0.66, 0.82, 0.85); geo.box(x - 0.36, 1.0, -0.78, x + 0.36, 1.08, -0.52, '#c3ccd4', S.chrome); geo.box(x - 0.14, 1.08, -0.72, x + 0.14, 1.1, -0.58, '#23262b', S.gloss); geo.box(x - 0.22, 0.72, -0.54, x + 0.22, 0.8, -0.52, '#05070a'); geo.box(x - 0.3, 0.66, -0.535, x + 0.3, 0.7, -0.52, '#ffd98a', S.glow, { e: 160 }); } K.solid(-0.9, -0.78, 0.9, 0.05, 2.1); wash(K, 0, -1.0, 0.9, 0.9, 0.5, [0.7, 0.86, 1]); if (i === 0) K.person(0.46, -1.15, { yaw: Math.PI, act: 'phone' }); });
      else K.right(z, () => K.picture('pic2', 2.0, 1.4, 0.98));
      if (i < cols - 1) K.left(z, () => { const L = Math.min(1.7, (D - 4.4) / cols - 0.6), m = Math.round(L / 0.56); geo.box(-L / 2, 0.34, -0.5, L / 2, 0.4, -0.42, gold, G); for (let j = 0; j < m; j++) { const x = -L / 2 + L * (j + 0.5) / m; geo.box(x - 0.25, 0.38, -0.68, x + 0.25, 0.5, -0.16, '#1c4a94', S.fabric); geo.box(x - 0.25, 0.5, -0.24, x + 0.25, 1.0, -0.12, '#1c4a94', S.fabric); } for (const s of [-1, 1]) geo.box(s * (L / 2 - 0.1) - 0.03, 0, -0.55, s * (L / 2 - 0.1) + 0.03, 0.38, -0.2, gold, G); K.solid(-L / 2, -0.68, L / 2, 0.05, 0.6); if (i < 2) K.person(-L / 2 + L * 0.5 / m, -0.38, { kind: 'sit', act: i ? 'chat' : 'wait' }); });
      else K.left(z, () => { const L = Math.min(1.5, (D - 4.4) / cols - 0.55), h = 0.86; geo.box(-L / 2, 0.06, -0.46, L / 2, h, 0, navy, S.gloss); geo.box(-L / 2 - 0.04, h, -0.5, L / 2 + 0.04, h + 0.05, 0, marble, S.marble); geo.box(-L / 2 + 0.06, 0.16, -0.468, L / 2 - 0.06, h - 0.1, -0.46, '#1c4a94', S.gloss, { skip: 'k' }); geo.box(-L / 2, 0, -0.44, L / 2, 0.06, 0, gold, G); const y = h + 0.05; safe(K, -L / 2 + 0.25, y, -0.24); folio(K, L / 2 - 0.62, y, -0.16, '#1b1c20', 0.32, 0.25); folio(K, L / 2 - 0.24, y, -0.16, '#7a4522', 0.3, 0.23); for (let i = 0; i < 3; i++) geo.box(L / 2 - 0.5 + i * 0.012, y + i * 0.02, -0.4, L / 2 - 0.28 + i * 0.012, y + 0.018 + i * 0.02, -0.26, i % 2 ? '#f4efe0' : '#2f6fb0', S.gloss, { skip: 'b' }); K.solid(-L / 2, -0.5, L / 2, 0.05, 1.2); K.light(0, -0.8, 1.1, 0.5, [1, 0.9, 0.7]); }); // מה שנמכר בבנק: כספת קטנה, תיק מסמכים, נרתיק ופנקסי הפקדות
    }
    // ---- שטיח כחול בפס זהב אל האשנבים ----
    K.floor(-1.05, 1.5, 1.05, tz - 0.55, gold, S.carpet, 0, H, 0.011); K.floor(-0.97, 1.58, 0.97, tz - 0.63, '#1b4384', S.carpet, 0, H, 0.015);
    // עציצים בצד המעבר, דלפקון כתיבה
    if (o.city) for (const s of [-1, 1]) K.at(s * 2.6, 0.75, 0, () => K.plant({ kind: 'palm', s: 0.95, pot: gold }));
    K.at(1.95, Math.min(4.6, D * 0.42), 0, () => { geo.cyl(0, 0, 0, 0.3, 0.06, navy, S.marble, { seg: 12 }); geo.cyl(0, 0.06, 0, 0.09, 0.96, marble, S.marble, { seg: 8, caps: '' }); geo.cyl(0, 1.0, 0, 0.46, 0.06, navy, S.gloss, { seg: 14 }); geo.cyl(0, 0.98, 0, 0.48, 0.03, gold, G, { seg: 14, caps: '' }); geo.box(-0.2, 1.06, -0.16, 0.12, 1.075, 0.1, '#ffffff'); geo.cyl(0.24, 1.06, 0.05, 0.04, 0.12, gold, G, { seg: 6 }); K.solid(-0.42, -0.42, 0.42, 0.42, 1); });
    // ---- תקרת קסטות ונברשות ----
    for (const x of [-W / 2 + 1.5, 0 - 1.35, 1.35, W / 2 - 1.5]) geo.box(x - 0.07, H - 0.14, 0, x + 0.07, H, D, '#d9cdb4', S.plaster, { skip: 'tfk' });
    for (let z = 2.2; z < D; z += 2.3) { geo.box(-W / 2, H - 0.14, z - 0.07, W / 2, H, z + 0.07, '#d9cdb4', S.plaster, { skip: 'tlr' }); }
    for (let z = 4.7; z < D - 2.8; z += 4.4) { const y = H - 0.82; geo.rod([0, y + 0.1, z], [0, H, z], 0.02, gold, G); geo.torus(0, y, z, 0.62, 0.035, gold, G, { seg: 14, tube: 4 }); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, x = Math.cos(a) * 0.62, zz = z + Math.sin(a) * 0.62; geo.ball(x, y + 0.13, zz, 0.1, '#fff0d0', S.lamp, { seg: 5, rings: 4 }); if (i % 2) geo.rod([x, y, zz], [0, y + 0.42, z], 0.012, gold, G, { seg: 3 }); } K.light(0, z, 2.9, 1.1, [1, 0.83, 0.56], 1.0, 1.0); }
    for (const s of [-1, 1]) for (let z = 3.35; z < D - 1.5; z += 2.3) K.lampPanel(s * (W / 2 - 2.0), z, 0.6, 0.6, { r: 1.7, i: 0.5, frame: gold });
    K.person(0.15, tz - 1.35, { yaw: Math.PI, kind: 'queue', act: 'wait' });
  },
};
