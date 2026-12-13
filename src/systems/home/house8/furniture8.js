// בית השחקן — הריהוט של הפנים: כל פריט של המחולל (plan8.js, סוגי HIN.K) נבנה בקוד. רהיטים שיש להם בונה בערכה של
// home/furniture.js (מיטה, ספה, כורסה, כיסא, שולחן, שולחן עבודה, ארון, ספרייה, מקרר, כיריים, כיור, אסלה, אמבטיה, מקלחת,
// עציץ, שטיח, תמונה) — דרכה, בצבעי הפלטה של הרמה; השאר (אח, פסנתר, ביליארד, פינג־פונג, הליכון, ויטרינה, גביעים, פסל,
// נברשת, דגמים, במה מסתובבת…) — כאן. המערכת המקומית: המקור במרכז הפריט על הרצפה, החזית ל-+Z (כמו furniture.js).
import { K } from '../geom.js';
import { addFurniture } from '../furniture.js';

const hex = (s) => (typeof s === 'string' ? parseInt(s.slice(1), 16) : s);
const mul = (c, k) => { const r = ((c >> 16) & 255) * k, g = ((c >> 8) & 255) * k, b = (c & 255) * k; return (Math.min(255, r) << 16) | (Math.min(255, g) << 8) | Math.min(255, b); };

// it: פריט מהמחולל (x0..x1, y0..y1 במרחב הבניין, face), P: הפלטה, y: גובה הרצפה. toL(x, y) → [x, z] מקומי
export function placeItem(B, it, P, y, toL, t) {
  const face = it.face || 'S';
  const ry = face === 'S' ? 0 : face === 'N' ? Math.PI : face === 'E' ? Math.PI / 2 : -Math.PI / 2;
  const ew = it.x1 - it.x0, eh = it.y1 - it.y0;
  const w = face === 'E' || face === 'W' ? eh : ew, d = face === 'E' || face === 'W' ? ew : eh;
  const [cx, cz] = toL((it.x0 + it.x1) / 2, (it.y0 + it.y1) / 2);
  const wood = hex(P.wood), fab = hex(P.fab), acc = hex(P.acc), metal = hex(P.metal), rugC = hex(P.rug);
  const h = it.h || 1;
  B.at(cx, y, cz, ry);
  const F = (kind, opt = {}, ww = w, dd = d, hh = h) => addFurniture(B, kind, ww, dd, hh, opt);
  switch (it.k) {
    case 'cot1': case 'cot2': case 'cot3': F('bed', { color: 0xf4f1eb, accent: fab, wood, frame: wood, head: t >= 6 ? fab : wood }, w, d, 1.05); break;
    case 'night': F('cabinet', { color: wood, top: wood, handle: metal }, w, d, h); B.cyl(0.1, 0.04, 0.1, h + 0.02, 0, metal, K.metal, 8); B.cyl(0.12, 0.2, 0.1, h + 0.25, 0, 0xfff1d0, K.lamp, 10, false, 0.09); break;
    case 'wardrobe': F('wardrobe', { color: t >= 6 ? mul(wood, 1.15) : wood, handle: metal }); break;
    case 'mirror': B.box(w, h, 0.04, 0, h / 2 + 0.1, -d / 2 + 0.02, wood, K.wood); B.box(w - 0.1, h - 0.1, 0.01, 0, h / 2 + 0.1, -d / 2 + 0.045, 0xc9d6dc, K.glass); break;
    case 'shoes': case 'shoewall': {
      B.box(w, h, d, 0, h / 2, 0, wood, K.wood, 0, { bottom: true, nz: true });
      const rows = Math.max(2, Math.floor(h / 0.3)), cols = Math.max(2, Math.floor(w / 0.32));
      const cs = [0xb33a2e, 0x2b2f36, 0xe9e2d4, acc, 0x6a4a2e, 0x2f6f9a];
      for (let r = 0; r < rows; r++) { B.box(w - 0.04, 0.02, d - 0.02, 0, 0.12 + r * (h / rows), 0.01, mul(wood, 0.85), K.wood); for (let c = 0; c < cols; c++) B.box(0.22, 0.09, 0.26, -w / 2 + 0.2 + c * ((w - 0.4) / Math.max(1, cols - 1)), 0.17 + r * (h / rows), 0.02, cs[(r * 3 + c) % cs.length], K.lacquer); }
      break;
    }
    case 'ottoman': B.box(w, h - 0.05, d, 0, (h - 0.05) / 2 + 0.05, 0, fab, K.fabric, 0, { bottom: true }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(0.05, 0.05, 0.05, sx * (w / 2 - 0.06), 0.025, sz * (d / 2 - 0.06), wood, K.wood); break;
    case 'fridge': F('fridge', { color: t >= 5 ? 0xc5cbd0 : 0xf1efe9, handle: metal }); break;
    case 'pantry': F('wardrobe', { color: mul(wood, 1.1), handle: metal }, w, d, h); break;
    case 'stove': F('cabinet', { color: wood, top: t >= 6 ? 0xece4d6 : 0x3b3f42, hob: 0, handle: metal }, w, d, h); break;
    case 'sink': F('cabinet', { color: wood, top: t >= 6 ? 0xece4d6 : 0x3b3f42, sink: 0, handle: metal }, w, d, h); break;
    case 'counter': F('cabinet', { color: wood, top: t >= 6 ? 0xece4d6 : 0x3b3f42, handle: metal }, w, d, h);
      if (t >= 2) { B.box(w, 0.7, 0.34, 0, 1.75, -d / 2 + 0.17, mul(wood, 1.1), K.wood); B.box(w - 0.02, 0.02, 0.3, 0, 1.39, -d / 2 + 0.17, 0xfff1d0, K.lamp); }
      break;
    case 'island': F('cabinet', { color: acc, top: t >= 6 ? 0xece4d6 : 0x55595c, handle: metal }, w, d, h); B.box(w + 0.2, 0.04, d + 0.3, 0, h + 0.02, 0.1, t >= 6 ? 0xece4d6 : 0x55595c, t >= 6 ? K.marble : K.lacquer); break;
    case 'snack': F('cabinet', { color: wood, top: 0x3b3f42, handle: metal }, w, d, h); B.box(w + 0.1, 0.05, d + 0.25, 0, h + 0.03, 0.08, t >= 7 ? 0x6a3a22 : 0x3b3f42, K.lacquer); break;
    case 'table2': case 'table4': case 'table6': case 'table8': case 'table10': F('table', { color: wood, top: t >= 8 ? 0xf2ede4 : wood, wood }, w, d, 0.75);
      if (t >= 3) { B.cyl(0.08, 0.2, 0, 0.85, 0, acc, K.lacquer, 8, true, 0.05); B.cyl(0.12, 0.08, 0, 0.98, 0, 0x7aa548, K.leaf, 8, true, 0.04); }
      break;
    case 'chair': if (it.stool) { B.cyl(0.18, 0.05, 0, 0.75, 0, fab, K.fabric, 10); B.cyl(0.03, 0.72, 0, 0.37, 0, metal, K.metal, 6); B.cyl(0.18, 0.02, 0, 0.01, 0, metal, K.metal, 10); } else F('chair', { color: wood, accent: fab, cushion: fab }, w, d, h); break;
    case 'dchair': F('officechair', { color: t >= 5 ? 0x2b2f36 : fab, metal }); break;
    case 'sofa': case 'sofa3': F('sofa', { color: fab, base: wood, cushions: mul(fab, 1.15) }, w, d, h); break;
    case 'arm': F('armchair', { color: t >= 6 ? acc : fab, base: wood }, w, d, h); break;
    case 'coffee': F('table', { color: wood, top: t >= 6 ? 0xece4d6 : wood, wood }, w, d, h); B.box(0.25, 0.04, 0.18, 0.2, h + 0.02, 0, acc, K.lacquer); break;
    case 'cabinet': F('cabinet', { color: wood, top: mul(wood, 0.9), handle: metal }, w, d, h);
      B.cyl(0.09, 0.3, -w / 3, h + 0.15, 0, acc, K.lacquer, 10, true, 0.06);
      for (let i = 0; i < 5; i++) B.box(0.05, 0.24, 0.17, w / 6 + i * 0.06, h + 0.12, 0, [acc, 0x2f6f6a, 0xd9a441, 0x8a4f3d, 0x41545e][i], K.fabric);
      B.box(0.9, 0.6, 0.03, 0, h + 0.75, -d / 2 + 0.03, wood, K.wood); B.box(0.8, 0.5, 0.01, 0, h + 0.75, -d / 2 + 0.05, 0x7aa0b8, K.lacquer); // תמונת נוף
      break;
    case 'vanity': F('desk', { color: wood }, w, d, h); B.box(0.7, 0.8, 0.03, 0, h + 0.5, -d / 2 + 0.03, metal, K.metal); B.box(0.62, 0.72, 0.01, 0, h + 0.5, -d / 2 + 0.05, 0xc9d6dc, K.glass); break;
    case 'fire': {
      // אח: מסגרת אבן, תא אש זוהר, מדף
      const st = t >= 6 ? 0xf2ede4 : 0xcbbca2;
      B.box(w, h, d, 0, h / 2, 0, st, t >= 6 ? K.marble : K.stone, 0, { bottom: true, nz: true });
      B.box(w * 0.55, h * 0.5, 0.05, 0, h * 0.32, d / 2 + 0.001, 0x1a1512, K.plain);
      B.box(w * 0.45, 0.12, 0.06, 0, h * 0.14, d / 2 + 0.01, 0xff9a3a, K.lamp);
      B.box(w + 0.15, 0.08, d + 0.08, 0, h + 0.04, 0.02, mul(st, 0.95), K.stone);
      break;
    }
    case 'desk': F('desk', { color: wood, top: wood }, w, d, 0.76);
      B.box(0.55, 0.36, 0.03, 0, 1.0, -d / 2 + 0.15, 0x22262a, K.lacquer); B.box(0.5, 0.31, 0.01, 0, 1.0, -d / 2 + 0.17, 0x2e5f8a, K.glass); B.box(0.06, 0.2, 0.06, 0, 0.84, -d / 2 + 0.13, 0x22262a, K.metal);
      break;
    case 'books': F('bookcase', { color: wood, seed: Math.round(it.x0 * 7 + it.y0 * 3) }, w, d, h); break;
    case 'trophy': case 'vitrine': case 'shelf': {
      B.box(w, h, d, 0, h / 2, 0, wood, K.wood, 0, { bottom: true, nz: true });
      const glass = it.k !== 'shelf';
      const n = Math.max(2, Math.floor(h / 0.42));
      for (let r = 1; r < n; r++) {
        const yy = (h * r) / n;
        B.box(w - 0.06, 0.025, d - 0.04, 0, yy, 0.02, glass ? 0xdfe8ea : mul(wood, 1.1), glass ? K.glass : K.wood);
        const m = Math.max(2, Math.floor(w / 0.32));
        for (let c = 0; c < m; c++) {
          const px = -w / 2 + 0.2 + (c * (w - 0.4)) / Math.max(1, m - 1);
          if (it.k === 'trophy') { B.cyl(0.07, 0.12, px, yy + 0.075, 0, 0xd4af37, K.metal, 8, true, 0.04); B.cyl(0.03, 0.08, px, yy + 0.18, 0, 0xd4af37, K.metal, 6); B.cyl(0.08, 0.06, px, yy + 0.25, 0, 0xd4af37, K.metal, 8, true, 0.1); }
          else if (it.k === 'vitrine') { B.box(0.2, 0.06, 0.1, px, yy + 0.05, 0, [0xb33a2e, 0x2f6f9a, 0xf2c640, 0x2b2f36][c % 4], K.lacquer); B.box(0.12, 0.04, 0.09, px, yy + 0.1, 0, 0x3f5560, K.glass); }
          else B.box(0.16, 0.14 + (c % 3) * 0.04, 0.14, px, yy + 0.09, 0, [acc, 0xe9e2d4, 0x6a4a2e, 0x2f6f6a][c % 4], K.lacquer);
        }
      }
      if (glass) B.box(w - 0.02, h - 0.1, 0.01, 0, h / 2, d / 2 - 0.005, 0xdfe8ea, K.glass);
      break;
    }
    case 'tools': B.box(w, h, d, 0, h / 2, 0, 0x8e939a, K.metal, 0, { bottom: true, nz: true }); for (let i = 0; i < 4; i++) B.box(w - 0.06, 0.02, d - 0.04, 0, 0.4 + i * 0.42, 0.01, 0x6d7278, K.metal); for (let i = 0; i < 6; i++) B.box(0.08, 0.22, 0.06, -w / 2 + 0.15 + i * 0.18, 1.35, 0.1, [0xc0502f, 0xe0b040, 0x2f6f9a][i % 3], K.lacquer); break;
    case 'rods': for (let i = 0; i < 4; i++) B.rod([-w / 2 + 0.15 + i * 0.2, 0.05, 0], [-w / 2 + 0.1 + i * 0.2, h, -0.08], 0.012, 0x3a3f44, K.metal, 4); B.box(w, 0.08, d, 0, 0.04, 0, wood, K.wood); break;
    case 'pingpong': B.box(w, 0.04, d, 0, 0.76, 0, 0x2a6e4a, K.lacquer); B.box(w + 0.02, 0.15, 0.02, 0, 0.84, 0, 0xf2f0ea, K.fabric); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(0.05, 0.74, 0.05, sx * (w / 2 - 0.1), 0.37, sz * (d / 2 - 0.2), 0x2b2f36, K.metal); break;
    case 'cue': B.box(w, 0.2, d, 0, 0.72, 0, wood, K.wood); B.box(w - 0.16, 0.02, d - 0.16, 0, 0.83, 0, 0x2a6e4a, K.fabric); for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) B.box(0.14, 0.62, 0.14, sx * (w / 2 - 0.12), 0.31, sz * (d / 2 - 0.15), wood, K.wood); B.cyl(0.03, 0.05, 0, 0.86, d / 4, 0xf4f1eb, K.lacquer, 8); B.cyl(0.03, 0.05, 0.1, 0.86, -d / 4, 0xb33a2e, K.lacquer, 8); break;
    case 'foosball': B.box(w, 0.25, d, 0, 0.8, 0, wood, K.wood); B.box(w - 0.08, 0.01, d - 0.08, 0, 0.7, 0, 0x2a6e4a, K.fabric); for (let i = 0; i < 4; i++) B.rod([-w / 2 - 0.15, 0.85, -d / 2 + 0.2 + i * (d - 0.4) / 3], [w / 2 + 0.15, 0.85, -d / 2 + 0.2 + i * (d - 0.4) / 3], 0.012, 0xc5cbd0, K.metal, 4); for (const sz of [-1, 1]) B.box(w - 0.1, 0.68, 0.08, 0, 0.34, sz * (d / 2 - 0.1), wood, K.wood); break;
    case 'chess': F('table', { color: wood, top: wood, wood }, w, d, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) B.box(0.05, 0.004, 0.05, -0.175 + i * 0.05, h + 0.004, -0.175 + j * 0.05, 0x2b2f36, K.lacquer); B.box(0.42, 0.004, 0.42, 0, h + 0.002, 0, 0xf2ede4, K.lacquer); for (let i = 0; i < 6; i++) B.cyl(0.015, 0.05, -0.17 + i * 0.07, h + 0.03, -0.17, i % 2 ? 0x2b2f36 : 0xf2ede4, K.lacquer, 6); break;
    case 'tread': B.box(w, 0.18, d, 0, 0.09, 0, 0x2b2f36, K.metal, 0, { bottom: true }); B.box(w - 0.12, 0.01, d - 0.4, 0, 0.185, 0.1, 0x111315, K.fabric); for (const sx of [-1, 1]) B.box(0.05, 1.1, 0.05, sx * (w / 2 - 0.05), 0.7, -d / 2 + 0.15, 0x6d7278, K.metal); B.box(w, 0.25, 0.15, 0, 1.25, -d / 2 + 0.15, 0x2b2f36, K.metal); break;
    case 'bench': B.box(w, 0.08, d, 0, 0.45, 0, 0x2b2f36, K.fabric); for (const sz of [-1, 1]) B.box(0.05, 0.42, 0.05, 0, 0.21, sz * (d / 2 - 0.15), 0x6d7278, K.metal); break;
    case 'weights': B.box(w, 0.06, d, 0, 0.6, 0, 0x6d7278, K.metal); B.box(w, 0.06, d, 0, 1.0, 0, 0x6d7278, K.metal); for (const sx of [-1, 1]) B.box(0.05, h, 0.05, sx * (w / 2 - 0.03), h / 2, 0, 0x6d7278, K.metal); for (let i = 0; i < 5; i++) for (const yy of [0.66, 1.06]) B.cyl(0.06, 0.25, -w / 2 + 0.15 + i * 0.22, yy + 0.06, 0, 0x2b2f36, K.metal, 8); break;
    case 'minis': B.box(w, 0.06, d, 0, h, 0, wood, K.wood); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(0.06, h, 0.06, sx * (w / 2 - 0.08), h / 2, sz * (d / 2 - 0.08), wood, K.wood);
      for (let i = 0; i < 6; i++) { const px = -w / 2 + 0.3 + (i % 3) * ((w - 0.6) / 2), pz = i < 3 ? -0.22 : 0.22; B.box(0.28, 0.07, 0.13, px, h + 0.065, pz, [0xb33a2e, 0x2f6f9a, 0xf2c640, 0x2b2f36, 0x1f9aa6, 0xe06a1a][i], K.lacquer); B.box(0.16, 0.05, 0.12, px, h + 0.12, pz, 0x3f5560, K.glass); }
      break;
    case 'tub': F('bathtub', { color: 0xf3f1ec }, w, d, h); break;
    case 'rain': F('rain', { color: 0xf3f1ec, metal }, w, d, h); break;
    case 'wc': F('toilet', { color: 0xf3f1ec }, w, d, h); break;
    case 'basin': F('vanity', { color: wood, top: t >= 6 ? 0xece4d6 : 0xf3f1ec }, w, d, h); B.box(0.6, 0.8, 0.02, 0, h + 0.6, -d / 2 + 0.02, 0xc9d6dc, K.glass); break;
    case 'plant': F('plant', { pot: t >= 5 ? 0x3b4248 : 0xb7774f, seed: Math.round(it.x0 * 13) }, w, d, h); break;
    case 'lamp': B.cyl(0.14, 0.03, 0, 0.015, 0, metal, K.metal, 10); B.cyl(0.015, h - 0.3, 0, (h - 0.3) / 2, 0, metal, K.metal, 6); B.cyl(0.2, 0.3, 0, h - 0.15, 0, 0xfff1d0, K.lamp, 12, false, 0.13); break;
    case 'coat': B.cyl(0.02, h, 0, h / 2, 0, wood, K.wood, 6); B.cyl(0.18, 0.03, 0, 0.015, 0, wood, K.wood, 8); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; B.box(0.2, 0.025, 0.025, Math.cos(a) * 0.1, h - 0.15, Math.sin(a) * 0.1, wood, K.wood, a); } B.box(0.3, 0.6, 0.15, 0.08, h - 0.5, 0, fab, K.fabric); break;
    case 'shoebench': B.box(w, h, d, 0, h / 2, 0, wood, K.wood, 0, { bottom: true }); B.box(w - 0.04, 0.06, d - 0.02, 0, h + 0.03, 0, fab, K.fabric); break;
    case 'panel': B.box(w, 0.5, 0.03, 0, 1.45, -d / 2 + 0.02, 0x22262a, K.lacquer); B.box(w - 0.06, 0.44, 0.01, 0, 1.45, -d / 2 + 0.04, 0x2f8a6a, K.lamp); break;
    case 'mat': B.box(w, 0.015, d, 0, 0.008, 0, mul(rugC, 0.8), K.fabric); break;
    case 'rug': F('rug', { color: rugC }, w, d, 0.012); break;
    case 'chairs2': for (const sx of [-0.45, 0.45]) { B.box(0.5, 0.06, 0.5, sx, 0.42, 0, 0xf3f1ec, K.lacquer); B.box(0.5, 0.45, 0.05, sx, 0.68, -0.22, 0xf3f1ec, K.lacquer); for (const lx of [-0.2, 0.2]) for (const lz of [-0.2, 0.2]) B.box(0.03, 0.42, 0.03, sx + lx, 0.21, lz, metal, K.metal); } B.cyl(0.25, 0.03, 0, 0.6, 0.35, 0xf3f1ec, K.lacquer, 12); B.cyl(0.02, 0.6, 0, 0.3, 0.35, metal, K.metal, 6); break;
    case 'turntable': B.cyl(w / 2, 0.22, 0, 0.11, 0, 0x3b4248, K.metal, 28); B.cyl(w / 2 - 0.15, 0.02, 0, 0.23, 0, 0x9aa0a4, K.metal, 28); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; B.box(0.06, 0.03, 0.2, Math.cos(a) * (w / 2 - 0.08), 0.235, Math.sin(a) * (w / 2 - 0.08), 0xf08a2c, K.lamp, a); } break;
    case 'ddesk': F('desk', { color: 0xf3f1ec }, w, d, 0.78); for (let i = 0; i < 6; i++) B.box(0.18, 0.005, 0.12, -w / 2 + 0.3 + i * 0.3, 0.79, 0, [0xb33a2e, 0x2f6f9a, 0xf2c640, 0x2b2f36, 0x1f9aa6, 0xf08a2c][i], K.fabric); break;
    case 'swatch': for (let i = 0; i < 8; i++) B.box(w / 8 - 0.02, 1.4, 0.02, -w / 2 + (i + 0.5) * (w / 8), 1.2, -d / 2 + 0.03, [0xefe4cf, 0xb98a5e, 0x9c6b46, 0xc2b8a6, 0xd9d4cb, 0xe3dccf, 0x7a4a2a, 0xefe6d4][i], K.plaster); break;
    case 'statue': B.box(0.5, 0.9, 0.5, 0, 0.45, 0, t >= 6 ? 0xf2ede4 : 0xcbbca2, K.marble); B.cyl(0.18, 0.6, 0, 1.2, 0, 0xd4af37, K.metal, 10, true, 0.06); B.cyl(0.14, 0.25, 0, 1.6, 0, 0xd4af37, K.metal, 10, true, 0.04); break;
    case 'piano': {
      B.box(w, 0.32, d * 0.75, 0, 0.82, -d * 0.12, 0x111315, K.lacquer);
      for (const [lx, lz] of [[-w / 2 + 0.12, -d / 2 + 0.15], [w / 2 - 0.12, -d / 2 + 0.15], [0, d * 0.2]]) B.cyl(0.05, 0.66, lx, 0.33, lz, 0x111315, K.lacquer, 8);
      B.box(w - 0.1, 0.03, 0.18, 0, 0.73, d * 0.3, 0xf4f1eb, K.lacquer);
      for (let i = 0; i < 18; i++) B.box(0.03, 0.02, 0.1, -w / 2 + 0.12 + i * ((w - 0.24) / 17), 0.755, d * 0.27, 0x111315, K.lacquer);
      B.box(0.7, 0.05, 0.35, 0, 0.47, d * 0.55, 0x111315, K.lacquer);
      break;
    }
    case 'chand': break; // הנברשת נבנית עם התקרה (interior8.js)
    default: B.box(w, h, d, 0, h / 2, 0, wood, K.wood, 0, { bottom: true });
  }
  B.pop();
}

// תמונת נוף על הקיר (בלי דמויות): שמיים, הרים / ים, שמש, מסגרת עץ או זהב. המקור במרכז התמונה, החזית ל-+Z
export function painting(B, w, h, frame, seed) {
  const f = 0.05;
  B.box(w, h, 0.04, 0, 0, 0, frame, K.wood);
  const W = w - 2 * f, H = h - 2 * f, z = 0.021;
  const r = (k) => { const x = Math.sin(seed * 97.1 + k * 13.7) * 43758.5; return x - Math.floor(x); };
  const sky = [0x9cc4dc, 0xe8b88a, 0xb8d0e0, 0xf0d8a8][Math.floor(r(1) * 4)];
  B.box(W, H * 0.55, 0.004, 0, H * 0.225, z, sky, K.plain);
  const kind = Math.floor(r(2) * 3);
  if (kind === 0) { // ים וחוף
    B.box(W, H * 0.25, 0.004, 0, -H * 0.175, z, 0x3f7fa0, K.plain);
    B.box(W, H * 0.2, 0.004, 0, -H * 0.4, z, 0xd8c08a, K.plain);
  } else if (kind === 1) { // הרים ושדות
    B.box(W, H * 0.45, 0.004, 0, -H * 0.275, z, 0x7f9a52, K.plain);
    for (let i = 0; i < 3; i++) { const cx = -W / 2 + W * (0.2 + i * 0.3), hw = W * 0.22; B.box(hw, H * (0.18 + r(3 + i) * 0.12), 0.006, cx, -H * 0.02, z + 0.001, [0x6a7a8a, 0x7a8a96, 0x5d6d7c][i], K.plain); }
  } else { // עיר עתיקה בשקיעה
    B.box(W, H * 0.45, 0.004, 0, -H * 0.275, z, 0xc9a874, K.plain);
    for (let i = 0; i < 6; i++) B.box(W * 0.12, H * (0.12 + r(9 + i) * 0.2), 0.006, -W / 2 + W * (0.1 + i * 0.16), -H * 0.05, z + 0.001, 0xe8d8b4, K.plain);
  }
  B.cyl(Math.min(W, H) * 0.07, 0.004, W * (r(5) - 0.5) * 0.6, H * 0.32, z + 0.002, 0xfff2c0, K.plain, 10);
}

