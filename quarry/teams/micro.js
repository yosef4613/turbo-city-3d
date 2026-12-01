/* נוצר ב-tools/quarry_check/brands_extract.py — לא לערוך ביד. הסמל הקטן של כל קבוצה — קוד הקנבס של המעצב (רשת 16×16), כמו שהוא, בלי ההערות */
/* MICRO[id](ctx, x, y, size, options) */
export const MICRO = {
  "TRB": function (ctx, x, y, size, options) {
  const ink = '#1f2326', blue = '#1f5fd1', gold = '#f2c230', white = '#f4f4f0';
  function shape(points, color) {
    ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  function shield(color) {
    ctx.beginPath(); ctx.moveTo(8, .5);
    ctx.bezierCurveTo(10.5, 1.3, 12.8, 1.9, 14.75, 3);
    ctx.lineTo(14.2, 8);
    ctx.bezierCurveTo(13.5, 11.5, 11.2, 14.4, 8, 15.5);
    ctx.bezierCurveTo(4.8, 14.4, 2.5, 11.5, 1.8, 8);
    ctx.lineTo(1.25, 3);
    ctx.bezierCurveTo(3.2, 1.9, 5.5, 1.3, 8, .5);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 16, size / 16);
  shield(ink);
  ctx.save(); ctx.translate(8, 8); ctx.scale(.88, .88); ctx.translate(-8, -8); shield(white); ctx.restore();
  ctx.save(); ctx.translate(8, 8); ctx.scale(.75, .75); ctx.translate(-8, -8); shield(blue); ctx.restore();
  shape([[7.6, 1.6], [12.4, 1.1], [8.5, 5.7], [11.6, 5.1], [5.3, 12.2], [6.6, 8.4], [4.5, 9.1], [6.7, 5.7], [4.7, 6.4]], white);
  shape([[8, 2.3], [10.8, 2], [7.3, 6.6], [9.7, 6.1], [6.6, 10.1], [7.6, 7.1], [5.9, 7.7]], gold);
  ctx.beginPath(); ctx.arc(8, 12.45, 1.58, 0, Math.PI * 2); ctx.fillStyle = ink; ctx.fill();
  ctx.beginPath(); ctx.arc(8, 12.45, 1.14, 0, Math.PI * 2); ctx.fillStyle = white; ctx.fill();
  shape([[8, 11.76], [8.63, 12.2], [8.39, 12.93], [7.61, 12.93], [7.37, 12.2]], ink);
  ctx.restore();
},
  "NML": function (ctx, x, y, size, options) {
  const ink = '#1f2326', red = '#c0392b', white = '#f4f4f0';
  function shield(color) {
    ctx.beginPath(); ctx.moveTo(8, .5); ctx.lineTo(10, 2); ctx.lineTo(14.6, 3.5); ctx.lineTo(14, 10);
    ctx.bezierCurveTo(13, 12.6, 10, 14.5, 8, 15.5);
    ctx.bezierCurveTo(6, 14.5, 3, 12.6, 2, 10);
    ctx.lineTo(1.4, 3.5); ctx.lineTo(6, 2); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  function shape(points, color) {
    ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 16, size / 16);
  shield(ink);
  ctx.save(); ctx.translate(8, 8); ctx.scale(.86, .86); ctx.translate(-8, -8); shield(white); ctx.restore();
  ctx.save(); ctx.translate(8, 8); ctx.scale(.72, .72); ctx.translate(-8, -8); shield(red); ctx.restore();
  shape([[3.25, 9.35], [6.7, 10.6], [8, 11.8], [9.3, 10.6], [12.75, 9.35], [11.2, 12.1], [8, 14], [4.8, 12.1]], ink);
  ctx.beginPath(); ctx.arc(8, 4.2, 1.5, 0, Math.PI * 2); ctx.fillStyle = white; ctx.fill();
  ctx.beginPath(); ctx.arc(8, 4.2, .62, 0, Math.PI * 2); ctx.fillStyle = red; ctx.fill();
  shape([[7.3, 5], [8.7, 5], [8.7, 6.1], [10.9, 6.1], [10.9, 7.15], [8.7, 7.15], [8.7, 12.6], [8, 13.2], [7.3, 12.6], [7.3, 7.15], [5.1, 7.15], [5.1, 6.1], [7.3, 6.1]], white);
  ctx.beginPath(); ctx.moveTo(4.3, 9.1); ctx.bezierCurveTo(4.6, 11.5, 6.1, 12.25, 8, 12.7);
  ctx.bezierCurveTo(9.9, 12.25, 11.4, 11.5, 11.7, 9.1);
  ctx.strokeStyle = white; ctx.lineWidth = 1.25; ctx.stroke();
  shape([[4.1, 8.15], [3.3, 10.7], [5.6, 9.7]], white);
  shape([[11.9, 8.15], [12.7, 10.7], [10.4, 9.7]], white);
  ctx.restore();
},
  "HOF": function (ctx, x, y, size, options) {
  const navy = '#1f3f8a', gold = '#f2c230', white = '#f4f4f0';
  function shield(color) {
    ctx.beginPath(); ctx.moveTo(8, .5); ctx.bezierCurveTo(10, 1.5, 12.5, 1.9, 14.7, 2.7);
    ctx.lineTo(14.2, 8.6); ctx.bezierCurveTo(13.8, 11.8, 11.1, 14.1, 8, 15.5);
    ctx.bezierCurveTo(4.9, 14.1, 2.2, 11.8, 1.8, 8.6); ctx.lineTo(1.3, 2.7);
    ctx.bezierCurveTo(3.5, 1.9, 6, 1.5, 8, .5); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 16, size / 16);
  shield(gold);
  ctx.save(); ctx.translate(8, 8); ctx.scale(.86, .86); ctx.translate(-8, -8); shield(navy); ctx.restore();
  ctx.save(); ctx.translate(8, 8); ctx.scale(.72, .72); ctx.translate(-8, -8); shield(gold); ctx.restore();
  ctx.beginPath(); ctx.moveTo(2.7, 9.7);
  ctx.bezierCurveTo(4.2, 6.5, 5.1, 3.5, 8.9, 3.2);
  ctx.bezierCurveTo(11.5, 3, 13.1, 4.4, 12.1, 6.5);
  ctx.bezierCurveTo(11.5, 7.6, 10.1, 7.1, 10.1, 6.1);
  ctx.bezierCurveTo(11.1, 6.4, 11.5, 5.2, 10.5, 4.9);
  ctx.bezierCurveTo(8.7, 4.2, 7.6, 6.6, 8.6, 8.2);
  ctx.bezierCurveTo(9.8, 10.2, 12.2, 10, 13.3, 9.7);
  ctx.lineTo(12.2, 12.3); ctx.lineTo(8, 14.3); ctx.lineTo(4, 12.1); ctx.closePath(); ctx.fillStyle = navy; ctx.fill();
  ctx.beginPath(); ctx.moveTo(3.5, 8.2);
  ctx.bezierCurveTo(5, 5.1, 6.4, 3.6, 8.8, 3.45);
  ctx.bezierCurveTo(11.2, 3.2, 12.6, 4.6, 11.85, 6.15);
  ctx.bezierCurveTo(11.7, 4.9, 10.8, 4.25, 9.6, 4.45);
  ctx.bezierCurveTo(8.2, 4.6, 7.3, 5.3, 6.8, 6.2);
  ctx.lineTo(6.5, 5.6); ctx.lineTo(5.2, 7.15); ctx.lineTo(5, 6.5); ctx.closePath(); ctx.fillStyle = white; ctx.fill();
  ctx.beginPath(); ctx.moveTo(4, 10.25); ctx.bezierCurveTo(6.7, 8.7, 8.4, 12.2, 12.6, 10.7);
  ctx.bezierCurveTo(8.7, 13.1, 6.9, 10.5, 4, 10.25); ctx.closePath(); ctx.fillStyle = white; ctx.fill();
  ctx.restore();
},
  "MSL": function (ctx, x, y, size, options) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 16, size / 16);
    const orange = '#e67e22', dark = '#2b2f33', light = '#f4f4f0';
    ctx.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = -Math.PI / 2 + (i - 0.5) * Math.PI / 20;
      const r = i % 4 === 0 || i % 4 === 3 ? 6.35 : 7.75;
      const px = 8 + Math.cos(a) * r, py = 8 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fillStyle = dark; ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = -Math.PI / 2 + (i - 0.5) * Math.PI / 20;
      const r = (i % 4 === 0 || i % 4 === 3 ? 6.35 : 7.75) * .88;
      const px = 8 + Math.cos(a) * r, py = 8 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fillStyle = orange; ctx.fill();
    ctx.beginPath(); ctx.arc(8, 8, 4.85, 0, Math.PI * 2);
    ctx.fillStyle = dark; ctx.fill();
    ctx.beginPath(); ctx.moveTo(6.3, 4.2); ctx.lineTo(9.7, 4.2);
    ctx.lineTo(9.35, 6); ctx.lineTo(10.6, 6.7); ctx.lineTo(10.6, 10.3);
    ctx.lineTo(12, 12); ctx.lineTo(4, 12); ctx.lineTo(5.4, 10.3);
    ctx.lineTo(5.4, 6.7); ctx.lineTo(6.65, 6); ctx.closePath();
    ctx.fillStyle = orange; ctx.fill();
    ctx.fillStyle = dark; ctx.fillRect(6.8, 4.8, 2.4, 1.2);
    ctx.beginPath(); ctx.arc(8, 8.25, 1.65, 0, Math.PI * 2);
    ctx.fillStyle = dark; ctx.fill();
    ctx.beginPath(); ctx.arc(8, 8.25, .85, 0, Math.PI * 2);
    ctx.fillStyle = light; ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = .6;
    ctx.beginPath(); ctx.moveTo(7, 10.6); ctx.lineTo(6.65, 11.6);
    ctx.moveTo(9, 10.6); ctx.lineTo(9.35, 11.6); ctx.stroke();
    ctx.restore();
  },
  "SDE": function (ctx, x, y, size, options) {
    ctx.save(); ctx.translate(x, y); ctx.scale(size / 16, size / 16);
    const purple = '#6a3fb5', silver = '#c9ced3', white = '#f4f4f0';
    ctx.beginPath(); ctx.moveTo(3.5, 4.7);
    ctx.bezierCurveTo(4.6, 1.35, 10.9, .25, 13.6, 3.1);
    ctx.lineTo(12.8, 3.45); ctx.lineTo(15, 6.1);
    ctx.lineTo(13.8, 6); ctx.lineTo(15, 9.1);
    ctx.lineTo(13.6, 8.8); ctx.lineTo(14, 12.3);
    ctx.lineTo(12.6, 11.5); ctx.lineTo(11.9, 15.3);
    ctx.lineTo(8.4, 13.2); ctx.lineTo(5.1, 14.1);
    ctx.bezierCurveTo(7.4, 10.9, 7.3, 9.5, 5.3, 8.6);
    ctx.lineTo(3.6, 9.1); ctx.lineTo(2.3, 11.1);
    ctx.bezierCurveTo(.7, 8.3, 1.15, 5.8, 3.5, 4.7);
    ctx.closePath(); ctx.fillStyle = purple; ctx.fill();
    ctx.beginPath(); ctx.moveTo(3.5, 5.8);
    ctx.bezierCurveTo(5, 2.15, 10.1, 1.6, 12.2, 3.1);
    ctx.lineTo(10.8, 3.7); ctx.lineTo(13, 5.5);
    ctx.lineTo(11.7, 5.4); ctx.lineTo(13.1, 8.1);
    ctx.lineTo(11.8, 7.7); ctx.lineTo(12.6, 11.2);
    ctx.lineTo(11.2, 10.2); ctx.lineTo(10.8, 13.4);
    ctx.lineTo(8.3, 11.8); ctx.lineTo(6.8, 12.3);
    ctx.bezierCurveTo(8.5, 9.6, 7.3, 7.7, 5.2, 7.6);
    ctx.lineTo(2.8, 8.2); ctx.lineTo(2.55, 9);
    ctx.bezierCurveTo(1.7, 7.6, 2.15, 6.7, 3.5, 5.8);
    ctx.closePath(); ctx.fillStyle = silver; ctx.fill();
    ctx.beginPath(); ctx.moveTo(4.5, 5.2);
    ctx.bezierCurveTo(6.2, 2.6, 9.5, 2.05, 11.55, 3.1);
    ctx.lineTo(9.7, 3.7); ctx.lineTo(11.5, 4.45);
    ctx.lineTo(8.9, 4.15); ctx.lineTo(6.55, 5.6);
    ctx.closePath(); ctx.fillStyle = white; ctx.fill();
    ctx.beginPath(); ctx.moveTo(4.7, 5.5); ctx.lineTo(7.4, 4.6);
    ctx.quadraticCurveTo(7.15, 6.6, 5.75, 6.3); ctx.closePath();
    ctx.fillStyle = purple; ctx.fill();
    ctx.fillStyle = white; ctx.fillRect(6, 5.3, .7, .65);
    ctx.restore();
  },
  "GVA": function (ctx, x, y, size, options) {
    ctx.save(); ctx.translate(x, y); ctx.scale(size / 16, size / 16);
    const green = '#2e8b57', white = '#f4f4f0', ink = '#123c27';
    ctx.beginPath(); ctx.moveTo(8, .35); ctx.lineTo(9.4, 1.85);
    ctx.lineTo(11.7, 1); ctx.lineTo(12.1, 3); ctx.lineTo(14.5, 3.4);
    ctx.lineTo(13.7, 5.6); ctx.lineTo(15.65, 7.4); ctx.lineTo(14.25, 9);
    ctx.lineTo(15.2, 11.4); ctx.lineTo(12.9, 12.1); ctx.lineTo(12.55, 14.5);
    ctx.lineTo(10.1, 14); ctx.lineTo(8, 15.7); ctx.lineTo(5.9, 14);
    ctx.lineTo(3.45, 14.5); ctx.lineTo(3.1, 12.1); ctx.lineTo(.8, 11.4);
    ctx.lineTo(1.75, 9); ctx.lineTo(.35, 7.4); ctx.lineTo(2.3, 5.6);
    ctx.lineTo(1.5, 3.4); ctx.lineTo(3.9, 3); ctx.lineTo(4.3, 1);
    ctx.lineTo(6.6, 1.85); ctx.closePath(); ctx.fillStyle = green; ctx.fill();
    ctx.beginPath(); ctx.arc(4.45, 4.4, 1.55, 0, Math.PI * 2); ctx.moveTo(13.1, 4.4);
    ctx.arc(11.55, 4.4, 1.55, 0, Math.PI * 2); ctx.fillStyle = white; ctx.fill();
    ctx.beginPath(); ctx.arc(4.45, 4.4, .7, 0, Math.PI * 2); ctx.moveTo(12.25, 4.4);
    ctx.arc(11.55, 4.4, .7, 0, Math.PI * 2); ctx.fillStyle = ink; ctx.fill();
    ctx.beginPath(); ctx.moveTo(5.1, 4.25); ctx.lineTo(6.1, 3.35);
    ctx.lineTo(8, 4.15); ctx.lineTo(9.9, 3.35); ctx.lineTo(10.9, 4.25);
    ctx.lineTo(11.45, 7.15); ctx.lineTo(10.5, 9.4); ctx.lineTo(10.2, 11.8);
    ctx.lineTo(8, 13.2); ctx.lineTo(5.8, 11.8); ctx.lineTo(5.5, 9.4);
    ctx.lineTo(4.55, 7.15); ctx.closePath(); ctx.fillStyle = white; ctx.fill();
    ctx.beginPath(); ctx.moveTo(4.9, 5.5); ctx.lineTo(7.1, 6.15);
    ctx.lineTo(6.55, 7.05); ctx.lineTo(5.2, 6.6); ctx.closePath();
    ctx.moveTo(11.1, 5.5); ctx.lineTo(8.9, 6.15); ctx.lineTo(9.45, 7.05);
    ctx.lineTo(10.8, 6.6); ctx.closePath(); ctx.fillStyle = ink; ctx.fill();
    ctx.beginPath(); ctx.moveTo(6.65, 8); ctx.quadraticCurveTo(8, 7.3, 9.35, 8);
    ctx.lineTo(8, 9.35); ctx.closePath(); ctx.fillStyle = green; ctx.fill();
    ctx.beginPath(); ctx.moveTo(6.4, 9.65); ctx.quadraticCurveTo(8, 10.4, 9.6, 9.65);
    ctx.lineTo(9.05, 11.55); ctx.quadraticCurveTo(8, 12.45, 6.95, 11.55);
    ctx.closePath(); ctx.fillStyle = ink; ctx.fill();
    ctx.beginPath(); ctx.moveTo(6.7, 9.9); ctx.lineTo(7.15, 10.8);
    ctx.lineTo(7.55, 10.1); ctx.moveTo(9.3, 9.9); ctx.lineTo(8.85, 10.8);
    ctx.lineTo(8.45, 10.1); ctx.closePath(); ctx.fillStyle = white; ctx.fill();
    ctx.restore();
  },
  "MRK": function (ctx, x, y, size, options) {
  const c = { dark: '#2b2f33', silver: '#c9ced3', white: '#f4f4f0' };
  const s = Number(size) > 0 ? Number(size) : 16;
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 16, s / 16);
  ctx.lineJoin = 'miter'; ctx.lineCap = 'square';
  ctx.beginPath();
  ctx.moveTo(1, 14.6); ctx.lineTo(1, 7.2); ctx.lineTo(4.5, 7.2);
  ctx.lineTo(4.5, 5.8); ctx.lineTo(6, 5.8); ctx.lineTo(6, 3.1);
  ctx.lineTo(7.5, 3.1); ctx.lineTo(8, 0.7); ctx.lineTo(8.5, 3.1);
  ctx.lineTo(10, 3.1); ctx.lineTo(10, 5.8); ctx.lineTo(11.5, 5.8);
  ctx.lineTo(11.5, 7.2); ctx.lineTo(15, 7.2); ctx.lineTo(15, 14.6);
  ctx.closePath(); ctx.fillStyle = c.dark; ctx.fill();
  ctx.strokeStyle = c.silver; ctx.lineWidth = 0.85; ctx.stroke();
  ctx.fillStyle = c.silver;
  ctx.fillRect(2.1, 8.3, 2.4, 5.3); ctx.fillRect(6.6, 4, 1.2, 9.6);
  ctx.fillRect(8.4, 6.3, 1.1, 7.3); ctx.fillRect(11.6, 8.3, 2.3, 5.3);
  ctx.fillStyle = c.dark;
  ctx.fillRect(2, 9.8, 2.6, 0.65); ctx.fillRect(2, 11.8, 2.6, 0.65);
  ctx.fillRect(11.5, 9.8, 2.6, 0.65); ctx.fillRect(11.5, 11.8, 2.6, 0.65);
  ctx.fillRect(6.3, 7, 3.5, 0.65); ctx.fillRect(6.3, 9.2, 3.5, 0.65);
  ctx.fillRect(6.3, 11.4, 3.5, 0.65);
  ctx.fillStyle = c.white; ctx.fillRect(1.1, 14.1, 13.8, 0.9);
  ctx.restore();
},
  "HVA": function (ctx, x, y, size, options) {
    ctx.save(); ctx.translate(x, y); ctx.scale(size / 16, size / 16);
    const brown = '#8b4a1f', cream = '#f4e3c1', ink = '#4b2813';
    ctx.beginPath(); ctx.moveTo(4.2, 15.4);
    ctx.bezierCurveTo(3.2, 11.3, 3, 8.7, 5, 5.15);
    ctx.lineTo(6, 1); ctx.lineTo(7.55, 3.15); ctx.lineTo(9.35, .4);
    ctx.lineTo(9.6, 4.4); ctx.lineTo(11.3, 6.25);
    ctx.lineTo(12.4, 8.15); ctx.lineTo(14.6, 10.2);
    ctx.quadraticCurveTo(15.45, 11.85, 13.65, 12.45);
    ctx.lineTo(11.55, 12.4); ctx.lineTo(9.2, 10.9);
    ctx.bezierCurveTo(9.1, 12.8, 11.65, 14.2, 12.2, 15.4);
    ctx.closePath(); ctx.fillStyle = ink; ctx.fill();
    ctx.beginPath(); ctx.moveTo(3.6, 15.4); ctx.lineTo(.9, 15.4);
    ctx.lineTo(2.4, 12.6); ctx.lineTo(1.4, 12.8); ctx.lineTo(3.2, 10);
    ctx.lineTo(2.1, 10.2); ctx.lineTo(4, 7.25); ctx.lineTo(3, 7.5);
    ctx.quadraticCurveTo(3.8, 4.8, 5.65, 3.85);
    ctx.lineTo(7.1, 4.6); ctx.bezierCurveTo(3.5, 8.5, 3.4, 11.1, 3.6, 15.4);
    ctx.closePath(); ctx.fillStyle = cream; ctx.fill();
    ctx.beginPath(); ctx.moveTo(5, 15.4);
    ctx.bezierCurveTo(4.1, 11, 4.4, 8.5, 6, 5.7);
    ctx.lineTo(6.5, 2.85); ctx.lineTo(7.65, 4.5); ctx.lineTo(8.9, 2.45);
    ctx.lineTo(8.9, 4.75); ctx.lineTo(10.7, 6.7); ctx.lineTo(11.6, 8.65);
    ctx.lineTo(13.9, 10.6); ctx.quadraticCurveTo(14.45, 11.55, 13.3, 11.7);
    ctx.lineTo(11.65, 11.55); ctx.lineTo(8.7, 9.5);
    ctx.bezierCurveTo(7.5, 11.5, 8.7, 13.65, 10.4, 15.4);
    ctx.closePath(); ctx.fillStyle = brown; ctx.fill();
    ctx.beginPath(); ctx.moveTo(8.65, 4.8); ctx.lineTo(9.6, 6.05);
    ctx.lineTo(9.9, 8.35); ctx.lineTo(11.8, 10.45); ctx.lineTo(10.75, 10.05);
    ctx.lineTo(8.8, 8.1); ctx.closePath(); ctx.fillStyle = cream; ctx.fill();
    ctx.beginPath(); ctx.arc(9.9, 7.25, .62, 0, Math.PI * 2); ctx.moveTo(13.55, 10.65);
    ctx.arc(13.05, 10.65, .5, 0, Math.PI * 2); ctx.fillStyle = ink; ctx.fill();
    ctx.restore();
  },
  "TRB-BK": function (ctx, x, y, size, options) {
  const ink = '#1f2326', blue = '#1f5fd1', gold = '#f2c230', white = '#f4f4f0';
  function shape(points, color) {
    ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  function shield(color) {
    ctx.beginPath(); ctx.moveTo(8, .5);
    ctx.bezierCurveTo(10.5, 1.3, 12.8, 1.9, 14.75, 3);
    ctx.lineTo(14.2, 8);
    ctx.bezierCurveTo(13.5, 11.5, 11.2, 14.4, 8, 15.5);
    ctx.bezierCurveTo(4.8, 14.4, 2.5, 11.5, 1.8, 8);
    ctx.lineTo(1.25, 3);
    ctx.bezierCurveTo(3.2, 1.9, 5.5, 1.3, 8, .5);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 16, size / 16);
  shield(ink);
  ctx.save(); ctx.translate(8, 8); ctx.scale(.88, .88); ctx.translate(-8, -8); shield(white); ctx.restore();
  ctx.save(); ctx.translate(8, 8); ctx.scale(.75, .75); ctx.translate(-8, -8); shield(blue); ctx.restore();
  shape([[7.6, 1.6], [12.4, 1.1], [8.5, 5.7], [11.6, 5.1], [5.3, 12.2], [6.6, 8.4], [4.5, 9.1], [6.7, 5.7], [4.7, 6.4]], white);
  shape([[8, 2.3], [10.8, 2], [7.3, 6.6], [9.7, 6.1], [6.6, 10.1], [7.6, 7.1], [5.9, 7.7]], gold);
  ctx.beginPath(); ctx.arc(8, 12.4, 1.85, 0, Math.PI * 2); ctx.fillStyle = ink; ctx.fill();
  ctx.beginPath(); ctx.arc(8, 12.4, 1.4, 0, Math.PI * 2); ctx.fillStyle = gold; ctx.fill();
  ctx.beginPath(); ctx.moveTo(6.6, 12.4); ctx.lineTo(9.4, 12.4);
  ctx.moveTo(8, 11); ctx.lineTo(8, 13.8);
  ctx.moveTo(7, 11.4); ctx.bezierCurveTo(8.1, 11.8, 8.1, 13, 7, 13.4);
  ctx.strokeStyle = ink; ctx.lineWidth = .42; ctx.stroke();
  ctx.restore();
},
  "MGD": function (ctx, x, y, size, options) {
  const c = { navy: '#1f3f8a', gold: '#f2c230', white: '#f4f4f0' };
  const s = Number(size) > 0 ? Number(size) : 16;
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 16, s / 16);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.fillStyle = c.gold;
  ctx.beginPath(); ctx.moveTo(0.6, 2.8); ctx.lineTo(7.2, 4.7);
  ctx.lineTo(0.6, 6.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(15.4, 2.8); ctx.lineTo(8.8, 4.7);
  ctx.lineTo(15.4, 6.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(6.3, 5.7); ctx.lineTo(9.7, 5.7);
  ctx.lineTo(11, 14.2); ctx.lineTo(5, 14.2); ctx.closePath();
  ctx.fillStyle = c.white; ctx.fill(); ctx.strokeStyle = c.navy;
  ctx.lineWidth = 0.8; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5.95, 8); ctx.lineTo(10.05, 8);
  ctx.lineTo(10.35, 10); ctx.lineTo(5.65, 10); ctx.closePath();
  ctx.fillStyle = c.navy; ctx.fill();
  ctx.beginPath(); ctx.moveTo(5.3, 12.2); ctx.lineTo(10.7, 12.2);
  ctx.lineTo(10.95, 13.8); ctx.lineTo(5.05, 13.8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.navy; ctx.fillRect(5.9, 3.2, 4.2, 3.1);
  ctx.fillStyle = c.gold; ctx.fillRect(6.8, 3.8, 2.4, 1.6);
  ctx.beginPath(); ctx.moveTo(5.7, 3.3); ctx.lineTo(8, 1.3);
  ctx.lineTo(10.3, 3.3); ctx.closePath(); ctx.fillStyle = c.navy; ctx.fill();
  ctx.beginPath(); ctx.moveTo(1.4, 14.5);
  ctx.bezierCurveTo(3.9, 12.9, 5.8, 15.5, 8.1, 14.2);
  ctx.bezierCurveTo(10.2, 13, 12.1, 13.5, 14.6, 14.4);
  ctx.strokeStyle = c.white; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.strokeStyle = c.navy; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();
},
  "RKB": function (ctx, x, y, size, options) {
  const c = { red: '#c0392b', dark: '#1f2326', white: '#f4f4f0' };
  const s = Number(size) > 0 ? Number(size) : 16;
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 16, s / 16);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0.8, 12.4); ctx.lineTo(5.1, 2);
  ctx.lineTo(8.8, 7); ctx.lineTo(11.8, 4); ctx.lineTo(15.2, 12.4);
  ctx.closePath(); ctx.fillStyle = c.dark; ctx.fill();
  ctx.strokeStyle = c.white; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(3.4, 6.1); ctx.lineTo(5.1, 2.2);
  ctx.lineTo(6.9, 4.9); ctx.lineTo(5.4, 4.2); ctx.lineTo(4.6, 5.7);
  ctx.closePath(); ctx.fillStyle = c.white; ctx.fill();
  ctx.beginPath(); ctx.moveTo(0.8, 7.1); ctx.lineTo(15.2, 1.3);
  ctx.strokeStyle = c.white; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = c.dark; ctx.lineWidth = 0.85; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(9.9, 3.6); ctx.lineTo(9.9, 6.8);
  ctx.strokeStyle = c.white; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = c.dark; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6.8, 6.9); ctx.lineTo(12.4, 6.9);
  ctx.quadraticCurveTo(13.6, 7, 13.9, 8.4); ctx.lineTo(13.9, 13.1);
  ctx.lineTo(12.7, 14.4); ctx.lineTo(6.6, 14.4); ctx.lineTo(5.4, 13.1);
  ctx.lineTo(5.4, 8.6); ctx.quadraticCurveTo(5.7, 7, 6.8, 6.9);
  ctx.closePath(); ctx.fillStyle = c.red; ctx.fill();
  ctx.strokeStyle = c.white; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = c.dark; ctx.fillRect(6.4, 8.1, 6.5, 3.4);
  ctx.fillStyle = c.white; ctx.fillRect(6.9, 8.6, 2.1, 2.3);
  ctx.fillRect(9.9, 8.6, 2.1, 2.3);
  ctx.fillStyle = c.dark; ctx.fillRect(6.3, 13.1, 6.7, 0.7);
  ctx.restore();
},
  "MRN": function (ctx, x, y, size, options) {
  const c = { blue: '#1f5fd1', navy: '#1f3f8a', white: '#f4f4f0' };
  const s = Number(size) > 0 ? Number(size) : 16;
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 16, s / 16);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(8.1, 1.3); ctx.lineTo(13.8, 10.3);
  ctx.quadraticCurveTo(10.4, 9.7, 8.1, 11); ctx.closePath();
  ctx.fillStyle = c.white; ctx.fill(); ctx.strokeStyle = c.navy;
  ctx.lineWidth = 0.8; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6.8, 3.6); ctx.lineTo(6.8, 11.2);
  ctx.quadraticCurveTo(4.4, 10.6, 2, 11.4); ctx.closePath();
  ctx.fillStyle = c.white; ctx.fill(); ctx.strokeStyle = c.blue; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7.6, 1); ctx.lineTo(7.6, 12.2);
  ctx.strokeStyle = c.blue; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1.3, 11.8); ctx.lineTo(14.7, 11.2);
  ctx.lineTo(12.2, 14); ctx.lineTo(4, 14); ctx.closePath();
  ctx.fillStyle = c.blue; ctx.fill(); ctx.strokeStyle = c.white;
  ctx.lineWidth = 0.7; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1, 14.8);
  ctx.bezierCurveTo(3.4, 13.5, 5.8, 15.8, 8, 14.7);
  ctx.bezierCurveTo(10.4, 13.5, 12.6, 15.1, 15, 14);
  ctx.strokeStyle = c.white; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.strokeStyle = c.navy; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();
},
  "GSR": function (ctx, x, y, size, options) {
  const orange = '#e67e22', charcoal = '#2b2f33', ivory = '#f4f4f0';
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 16, size / 16);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.fillStyle = charcoal;
  ctx.beginPath(); ctx.moveTo(0.6,5.3); ctx.lineTo(8,1.3); ctx.lineTo(15.4,5.3);
  ctx.lineTo(14.5,12.7); ctx.lineTo(8,15.2); ctx.lineTo(1.5,12.7); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = orange; ctx.lineWidth = 1.15; ctx.stroke();
  ctx.fillStyle = orange;
  ctx.beginPath(); ctx.moveTo(1.4,6.5); ctx.quadraticCurveTo(8,3.2,14.6,5.5);
  ctx.lineTo(14.5,11.5); ctx.lineTo(1.5,12.3); ctx.closePath(); ctx.fill();
  ctx.fillStyle = charcoal;
  ctx.beginPath(); ctx.moveTo(2.5,11.9); ctx.lineTo(2.5,9.6); ctx.bezierCurveTo(2.5,7.9,4.5,7.6,4.5,9.4); ctx.lineTo(4.5,11.8); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(6.1,11.7); ctx.lineTo(6.1,8.4); ctx.bezierCurveTo(6.1,6,9.4,5.8,9.4,8.2); ctx.lineTo(9.4,11.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(11,11.5); ctx.lineTo(11,8.5); ctx.bezierCurveTo(11,6.7,13.2,6.8,13.2,8.5); ctx.lineTo(13.2,11.4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = ivory; ctx.lineWidth = 0.75;
  ctx.beginPath(); ctx.moveTo(1.6,6.8); ctx.quadraticCurveTo(8,3.8,14.4,5.8); ctx.stroke();
  ctx.strokeStyle = orange; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(4.4,13.2); ctx.quadraticCurveTo(8,11.8,11.6,13.1); ctx.stroke();
  ctx.restore();
},
  "KFR": function (ctx, x, y, size, options) {
  const green = '#2e8b57', yellow = '#f2c230', ink = '#193a2c';
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 16, size / 16);
  ctx.lineJoin = 'miter'; ctx.lineCap = 'round';
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.moveTo(0.7,8); ctx.lineTo(4.3,6.3); ctx.lineTo(7.6,0.8);
  ctx.lineTo(10.2,4.3); ctx.lineTo(12.4,3.9); ctx.lineTo(15.3,8.1);
  ctx.lineTo(13.1,12.4); ctx.lineTo(8,15.3); ctx.lineTo(2.9,12.4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = yellow; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.fillStyle = green;
  ctx.beginPath(); ctx.moveTo(2,11.8); ctx.lineTo(4.2,5.3); ctx.lineTo(5.7,6.3);
  ctx.lineTo(8.2,1.6); ctx.lineTo(9.8,5.7); ctx.lineTo(11.2,5.4);
  ctx.lineTo(12.1,4.5); ctx.lineTo(14,11.6); ctx.lineTo(8,14.1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = yellow;
  ctx.beginPath(); ctx.moveTo(8.2,1.6); ctx.lineTo(5.8,7.1); ctx.lineTo(6.9,6.6);
  ctx.lineTo(5.2,11.4); ctx.lineTo(8.2,7.2); ctx.lineTo(7.4,7.6); ctx.lineTo(8.9,3.7); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(4.2,5.3); ctx.lineTo(2,11.8); ctx.lineTo(4.7,8.6); ctx.lineTo(4.1,8.5); ctx.lineTo(4.9,6.1); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(12.1,4.5); ctx.lineTo(10,10.7); ctx.lineTo(11.6,9.3); ctx.lineTo(11.5,11.9); ctx.lineTo(12.8,11.1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.moveTo(9.1,6.1); ctx.lineTo(8,12.6); ctx.lineTo(9.5,10.7); ctx.closePath(); ctx.fill();
  ctx.restore();
},
  "MNH": function (ctx, x, y, size, options) {
  const purple = '#6a3fb5', silver = '#c9ced3', ink = '#282334';
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 16, size / 16);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.fillStyle = purple;
  ctx.beginPath(); ctx.moveTo(3.4,6); ctx.lineTo(12.8,6); ctx.lineTo(14.1,11.7);
  ctx.lineTo(8.1,15.2); ctx.lineTo(2.1,11.7); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = silver; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.strokeStyle = ink; ctx.lineWidth = 2.7;
  ctx.beginPath(); ctx.moveTo(2,2.7); ctx.lineTo(14.5,2.7); ctx.stroke();
  ctx.strokeStyle = silver; ctx.lineWidth = 1.25;
  ctx.beginPath(); ctx.moveTo(1.7,2.6); ctx.lineTo(14.7,2.6); ctx.moveTo(8.5,2.9); ctx.lineTo(8.5,5.7); ctx.stroke();
  ctx.fillStyle = purple; ctx.strokeStyle = ink; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(3.1,7.6); ctx.lineTo(2.4,5.1); ctx.lineTo(1.3,5.1);
  ctx.lineTo(1.9,8.6); ctx.lineTo(6.8,9.6); ctx.bezierCurveTo(8,10.7,13.8,11,14.6,8.6);
  ctx.bezierCurveTo(14.6,6.9,12.8,5.4,10.7,5.4); ctx.lineTo(8,5.6);
  ctx.lineTo(6.4,7.7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = silver;
  ctx.beginPath(); ctx.moveTo(10,6.3); ctx.lineTo(11.7,6.3); ctx.quadraticCurveTo(13.3,6.8,13.8,8.2);
  ctx.lineTo(9.5,8.2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = ink; ctx.fillRect(11.4,6.25,0.6,2.05);
  ctx.strokeStyle = silver; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(2.2,5.7); ctx.lineTo(2.2,9.1); ctx.moveTo(0.7,7.4); ctx.lineTo(3.8,7.4); ctx.stroke();
  ctx.strokeStyle = ink; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.moveTo(6.8,10.5); ctx.lineTo(6.1,12.3); ctx.moveTo(12.1,10.3); ctx.lineTo(12.7,12.3);
  ctx.moveTo(5.1,12.5); ctx.lineTo(13.6,12.5); ctx.stroke();
  ctx.strokeStyle = silver; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(6.8,10.5); ctx.lineTo(6.1,12.3); ctx.moveTo(12.1,10.3); ctx.lineTo(12.7,12.3);
  ctx.moveTo(5.1,12.5); ctx.lineTo(13.6,12.5); ctx.stroke();
  ctx.restore();
},
  "SNT": function (ctx, x, y, size, options) {
  const turquoise = '#0e9aa7', ivory = '#f4f4f0', ink = '#07515a';
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 16, size / 16);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.fillStyle = turquoise; ctx.strokeStyle = ink; ctx.lineWidth = 0.65;
  ctx.beginPath(); ctx.moveTo(1.4,7); ctx.quadraticCurveTo(8,-0.2,14.6,7);
  ctx.lineTo(13.5,12); ctx.quadraticCurveTo(11.5,14.6,8,15.2);
  ctx.quadraticCurveTo(4.5,14.6,2.5,12); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = ivory; ctx.strokeStyle = ink; ctx.lineWidth = 0.5;
  ctx.beginPath(); ctx.moveTo(3.6,10.8);
  ctx.bezierCurveTo(4,8.1,5.5,5.3,7.3,4.2);
  ctx.quadraticCurveTo(7.2,2.9,6.1,2.1); ctx.quadraticCurveTo(8,2,8.9,3.4);
  ctx.bezierCurveTo(11.3,2.9,12.7,3.6,13,5.2);
  ctx.quadraticCurveTo(14,5.5,14.5,6); ctx.quadraticCurveTo(14.4,6.6,13,6.4);
  ctx.quadraticCurveTo(12.1,6.1,11.8,5.8);
  ctx.bezierCurveTo(10.4,6.4,9.1,6.7,8.2,7.1);
  ctx.quadraticCurveTo(8.3,8.5,7.1,9.2); ctx.lineTo(7.3,7.7);
  ctx.quadraticCurveTo(5.9,8.7,4.3,11.3);
  ctx.quadraticCurveTo(5.8,11.6,5.8,13); ctx.quadraticCurveTo(4.2,12.5,3.7,11.9);
  ctx.quadraticCurveTo(2.5,12.6,1.7,12.3); ctx.quadraticCurveTo(2.2,11.2,3.6,10.8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(12.15,4.9,0.23,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle = ivory; ctx.lineWidth = 0.85;
  ctx.beginPath(); ctx.moveTo(10.6,13.7); ctx.lineTo(11.3,11.1); ctx.moveTo(11.1,12.1); ctx.lineTo(12.4,11.8);
  ctx.moveTo(11.3,11.2); ctx.lineTo(10.6,10.5); ctx.moveTo(12.5,12.5); ctx.lineTo(13.2,10.4); ctx.stroke();
  ctx.restore();
}
};
